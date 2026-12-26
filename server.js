// Tower of Anything - online room server (plain ws).
//
// The server is the referee: it runs the shared rules (game/combat.js) for every room and sends the
// events; browsers only draw. Protocol: README.md. Rooms live in this one machine's memory.
'use strict';
const http = require('http');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { identify, watchPass } = require('./kit/pass');
const { health, queryOf, send: sendTo, protect, TOO_FAST_CLOSE_CODE } = require('./kit/server');
const Combat = require('./game/combat.js');
const safe = require('./safe-words');

const ROOM = 'tower-of-anything';            // the room name clients pass to mg.getPass()
const BOT_NAME = 'Tower Bot \u{1F916}';
const WINS_NEEDED = 3;                        // best of 5
const BEST_OF = 5;
const MAX_TEXT = 140;
const MOVES_PER_SEC = 3;
const MSGS_PER_SEC = 200;                     // of any kind; the game sends a few
// No lookalikes (no B/8, I/L/1, O/0, S/5, Z/2) and no vowels, so codes can't spell words.
const CODE_LETTERS = 'CDFGHJKMNPQRTVWXY';
const CODE_BLOCK = ['FCK', 'FK', 'FKN', 'KKK', 'WTF', 'DCK', 'CNT', 'FGT', 'NGR', 'XXX', 'KYS', 'PNS', 'TWT', 'DMN', 'HTL'];

function num(v, d) { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : d; }

function start(opts = {}) {
  const env = opts.env || process.env;
  const cfg = {
    port: opts.port != null ? opts.port : num(env.PORT, 8080),
    tickHz: num(env.TICK_HZ, 20),
    tickScale: num(env.TICK_SCALE, 1),        // game seconds per real second (tests speed time up)
    botWaitMs: num(env.BOT_WAIT_MS, 25000),
    roundGapMs: num(env.ROUND_GAP_MS, 6000),
    maxConn: num(env.MAX_CONNECTIONS, 200),
    maxMsg: num(env.MAX_MESSAGE_BYTES, 2048),
    quiet: !!opts.quiet,
  };
  const log = (...a) => { if (!cfg.quiet) console.log(...a); };

  const players = new Set();    // every connected client
  const rooms = new Map();      // id -> room
  const codes = new Map();      // private code -> room
  let queue = [];               // quick-match waiters
  let nextRoomId = 1;

  const send = (p, o) => {
    if (p && !p.bot) sendTo(p.ws, o);
  };
  const broadcast = (room, o) => {
    const s = JSON.stringify(o);
    for (const p of room.players) if (p && !p.bot) sendTo(p.ws, s);
  };

  // ---------- names / codes ----------
  function guestName() { return `Guest-${1000 + crypto.randomInt(9000)}`; }
  function newCode() {
    for (let k = 0; k < 1000; k++) {
      let c = '';
      for (let i = 0; i < 4; i++) c += CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)];
      if (codes.has(c) || CODE_BLOCK.some((w) => c.includes(w))) continue;
      return c;
    }
    return null;
  }

  // ---------- rooms ----------
  function makeRoom(kind) {
    const room = { id: nextRoomId++, kind, code: null, players: [null, null], score: [0, 0], round: 0, duel: null,
      phase: 'waiting', interval: null, timer: null, rematch: [false, false], ticks: 0 };
    rooms.set(room.id, room);
    return room;
  }
  function seat(room, i, p) { room.players[i] = p; if (!p.bot) { p.room = room; p.seat = i; } }
  function makeBot() { return { bot: true, name: BOT_NAME, rng: Combat.mulberry(crypto.randomInt(2 ** 31)) }; }
  function names(room) { return room.players.map((p) => p.name); }

  function startMatch(room) {
    if (room.code) codes.delete(room.code);
    room.score = [0, 0]; room.round = 0; room.rematch = [false, false];
    room.players.forEach((p, i) => send(p, { type: 'match', you: i, names: names(room), bestOf: BEST_OF, score: room.score.slice() }));
    log(`room ${room.id}: match starts`);
    startRound(room);
  }

  function startRound(room) {
    clearTimeout(room.timer); room.timer = null;
    room.round++;
    const floor = room.round;                 // round N is fought on floor N
    room.duel = Combat.createDuel({ floor, names: names(room), seed: crypto.randomInt(1, 2 ** 31), startDelay: 3 });
    room.phase = 'round';
    room.ticks = 0;
    broadcast(room, { type: 'round', floor, round: room.round, startIn: 3, score: room.score.slice() });
    const dt = cfg.tickScale / cfg.tickHz;
    const snapEvery = Math.max(1, Math.round(cfg.tickHz / 10));
    clearInterval(room.interval);
    room.interval = setInterval(() => step(room, dt, snapEvery), 1000 / cfg.tickHz);
  }

  function step(room, dt, snapEvery) {
    const duel = room.duel;
    if (!duel || room.phase !== 'round') return;
    room.players.forEach((p, i) => {
      if (!p.bot) return;
      const text = Combat.botThink(duel, i, Math.min(10, 4 + duel.floor - 1), p.rng);
      if (text) Combat.cast(duel, i, text);
    });
    const events = Combat.tick(duel, dt);
    if (events.length) broadcast(room, { type: 'ev', events });
    room.ticks++;
    if (duel.over || room.ticks % snapEvery === 0) broadcast(room, { type: 'snap', s: Combat.snapshot(duel) });
    if (duel.over) endRound(room, duel.winner);
  }

  function stopTicking(room) { clearInterval(room.interval); room.interval = null; }

  function endRound(room, winner) {
    stopTicking(room);
    if (winner === 0 || winner === 1) room.score[winner]++;
    if (room.score[winner] >= WINS_NEEDED) {
      room.phase = 'over';
      broadcast(room, { type: 'match-over', winner, score: room.score.slice() });
      log(`room ${room.id}: match over, ${room.score.join('-')}`);
      return;
    }
    room.phase = 'intermission';
    broadcast(room, { type: 'round-over', winner, score: room.score.slice(), nextFloor: room.round + 1 });
    room.timer = setTimeout(() => startRound(room), cfg.roundGapMs);
  }

  function closeRoom(room) {
    stopTicking(room);
    clearTimeout(room.timer);
    if (room.code) codes.delete(room.code);
    rooms.delete(room.id);
    for (const p of room.players) if (p && !p.bot && p.room === room) { p.room = null; p.seat = -1; p.mode = null; }
    room.phase = 'closed';
  }

  // A player leaves (leave message, disconnect or time up). The other player wins and the room ends.
  function leaveAll(p) {
    clearTimeout(p.botTimer); p.botTimer = null;
    queue = queue.filter((q) => q !== p);
    p.mode = null;
    const room = p.room;
    if (!room) return;
    const other = room.players[1 - p.seat];
    if (other && !other.bot) {
      const winner = other.seat;
      if (room.phase === 'round' || room.phase === 'intermission') room.score[winner] = Math.max(room.score[winner], WINS_NEEDED);
      send(other, { type: 'opponent-left', winner, score: room.score.slice() });
    }
    closeRoom(room);
  }

  // ---------- matchmaking ----------
  function quick(p) {
    queue = queue.filter((q) => q.ws.readyState === 1 && !q.room);
    const foe = queue.shift();
    if (foe) {
      clearTimeout(foe.botTimer); foe.botTimer = null;
      const room = makeRoom('quick');
      seat(room, 0, foe); seat(room, 1, p);
      return startMatch(room);
    }
    queue.push(p);
    send(p, { type: 'waiting', mode: 'quick', queue: queue.length });
    p.botTimer = setTimeout(() => {
      p.botTimer = null;
      if (p.room || !queue.includes(p) || p.ws.readyState !== 1) return;
      queue = queue.filter((q) => q !== p);
      const room = makeRoom('bot');
      seat(room, 0, p); seat(room, 1, makeBot());
      startMatch(room);
    }, cfg.botWaitMs);
  }

  function create(p) {
    const code = newCode();
    if (!code) return send(p, { type: 'error', message: 'No free room codes right now, try again.' });
    const room = makeRoom('private');
    room.code = code;
    codes.set(code, room);
    seat(room, 0, p);
    send(p, { type: 'waiting', mode: 'create', code });
  }

  function join(p, code) {
    const c = typeof code === 'string' ? code.trim().toUpperCase() : '';
    const room = codes.get(c);
    if (!room || room.players[1] || room.phase !== 'waiting') {
      p.mode = null;
      return send(p, { type: 'error', message: 'No room with that code.' });
    }
    seat(room, 1, p);
    startMatch(room);
  }

  // ---------- messages ----------
  function onMessage(p, raw, isBinary) {
    if (isBinary || raw.length > cfg.maxMsg) return send(p, { type: 'error', message: 'Message too big.' });
    let m;
    try { m = JSON.parse(raw.toString()); } catch { return; }
    if (!m || typeof m !== 'object' || typeof m.type !== 'string') return;
    switch (m.type) {
      case 'renew': p.watch.renew(m.pass); return;
      case 'hello': {
        if (p.room || p.mode) return send(p, { type: 'error', message: 'Already in a game. Send leave first.' });
        // m.name is ignored: a guest may meet a stranger and stays "Guest-1234"; a player with a pass has the name in it.
        const mode = m.mode;
        if (mode === 'quick') { p.mode = mode; return quick(p); }
        if (mode === 'create') { p.mode = mode; return create(p); }
        if (mode === 'join') { p.mode = mode; return join(p, m.code); }
        return send(p, { type: 'error', message: 'Unknown mode.' });
      }
      case 'move': {
        const room = p.room;
        if (!room || room.phase !== 'round' || !room.duel || room.duel.over) return;
        if (typeof m.text !== 'string') return;
        const text = m.text.slice(0, MAX_TEXT).trim();
        if (!text) return;
        const now = Date.now();
        p.moveTimes = p.moveTimes.filter((t) => now - t < 1000);
        if (p.moveTimes.length >= MOVES_PER_SEC) return;      // drop extras silently
        p.moveTimes.push(now);
        safe.cast(Combat, room.duel, p.seat, text);           // the opponent sees only words the game knows
        return;
      }
      case 'rematch': {
        const room = p.room;
        if (!room || room.phase !== 'over') return;
        room.rematch[p.seat] = true;
        room.players.forEach((q, i) => { if (q.bot) room.rematch[i] = true; });
        if (room.rematch[0] && room.rematch[1]) startMatch(room);
        return;
      }
      case 'leave': leaveAll(p); return;
      default: send(p, { type: 'error', message: 'Unknown message.' });
    }
  }

  // ---------- http + ws ----------
  const server = http.createServer((req, res) => {
    const path = (req.url || '/').split('?')[0];
    const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(o)); };
    if (path === '/health') return json(200, health(players.size));
    if (path === '/') return json(200, { ok: true, rooms: rooms.size, players: players.size });
    json(404, { ok: false });
  });

  // ws's hard cap is above the 2 KB rule so a too-big message gets an error instead of a dropped socket.
  const wss = new WebSocketServer({ server, maxPayload: Math.max(16 * 1024, cfg.maxMsg * 4) });
  protect(wss);
  wss.on('connection', (ws, req) => {
    if (players.size >= cfg.maxConn) return ws.close(1013, 'server full');
    const who = identify(queryOf(req).get('pass'), env, undefined, { room: ROOM });
    if (!who) return ws.close(4001, 'pass required');
    const p = { ws, who, name: who.verified ? who.name : guestName(), room: null, seat: -1, mode: null, moveTimes: [], botTimer: null, msgs: 0, since: 0 };
    p.watch = watchPass(ws, who, { room: ROOM, secret: env.GAME_PASS_SECRET, onTimeUp: () => leaveAll(p) });
    players.add(p);
    ws.on('message', (raw, isBinary) => {
      const now = Date.now();
      if (now - p.since >= 1000) { p.since = now; p.msgs = 0; }
      if (++p.msgs > MSGS_PER_SEC) { ws.close(TOO_FAST_CLOSE_CODE, 'too fast'); return; }
      try { onMessage(p, raw, isBinary); } catch (e) { console.error('message error', e); }
    });
    ws.on('close', () => { players.delete(p); leaveAll(p); });
  });

  return new Promise((resolve) => {
    server.listen(cfg.port, () => {
      const port = server.address().port;
      log(`tower-of-anything-server listening on ${port}`);
      resolve({
        port, server, wss, cfg,
        stats: () => ({ rooms: rooms.size, players: players.size, queue: queue.length }),
        close: () => new Promise((r) => {
          for (const room of [...rooms.values()]) closeRoom(room);
          for (const p of players) { clearTimeout(p.botTimer); p.watch.stop(); try { p.ws.terminate(); } catch { /* */ } }
          wss.close(); server.close(() => r());
        }),
      });
    });
  });
}

if (require.main === module) start();
module.exports = { start, ROOM, BOT_NAME };
