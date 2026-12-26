// node --test   (starts the server in-process on a random port and plays it with real ws clients)
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const WebSocket = require('ws');
const { start, BOT_NAME } = require('../server');

const SECRET = 'test-secret';
const servers = [];
after(async () => { for (const s of servers) await s.close(); });

async function boot(extra = {}) {
  const env = { GAME_PASS_SECRET: SECRET, TICK_SCALE: '6', ROUND_GAP_MS: '50', BOT_WAIT_MS: '60000', ...extra };
  const s = await start({ port: 0, env, quiet: true });
  servers.push(s);
  return s;
}

// Same scheme as pass.js / site signPass.
function sign(claims, secret = SECRET) {
  const body = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

function client(port, pass) {
  const url = `ws://127.0.0.1:${port}/` + (pass ? `?pass=${encodeURIComponent(pass)}` : '');
  const ws = new WebSocket(url);
  const c = { ws, msgs: [], closed: null, waiters: [] };
  ws.on('message', (d) => {
    const m = JSON.parse(d.toString());
    c.msgs.push(m);
    c.waiters = c.waiters.filter((w) => !w.check());
  });
  ws.on('close', (code) => { c.closed = code; c.waiters = c.waiters.filter((w) => !w.check()); });
  c.send = (o) => ws.send(typeof o === 'string' ? o : JSON.stringify(o));
  c.open = () => new Promise((res, rej) => { ws.once('open', res); ws.once('error', rej); });
  // resolve with the first message matching pred (already received or future)
  c.waitFor = (pred, ms = 8000, label = '') => new Promise((res, rej) => {
    const w = {
      check() { const m = c.msgs.find(pred); if (m) { clearTimeout(w.to); res(m); return true; } return false; },
    };
    if (w.check()) return;
    w.to = setTimeout(() => { c.waiters = c.waiters.filter((x) => x !== w); rej(new Error(`timeout waiting for ${label}; got ${c.msgs.map((m) => m.type).join(',')}`)); }, ms);
    c.waiters.push(w);
  });
  c.type = (t, ms) => c.waitFor((m) => m.type === t, ms, t);
  c.close = () => ws.close();
  return c;
}
async function connect(port, pass) { const c = client(port, pass); await c.open(); return c; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const evs = (c, type) => c.msgs.filter((m) => m.type === 'ev').flatMap((m) => m.events).filter((e) => !type || e.type === type);

test('health and status endpoints', async () => {
  const s = await boot();
  const h = await (await fetch(`http://127.0.0.1:${s.port}/health`)).json();
  assert.equal(h.ok, true); assert.equal(h.players, 0);
  const r = await (await fetch(`http://127.0.0.1:${s.port}/`)).json();
  assert.deepEqual(r, { ok: true, rooms: 0, players: 0 });
});

test('(1) quick match pairs two clients with different seats', async () => {
  const s = await boot();
  const a = await connect(s.port), b = await connect(s.port);
  a.send({ type: 'hello', name: 'Ellis!!', mode: 'quick' });
  const w = await a.type('waiting');
  assert.equal(w.mode, 'quick');
  b.send({ type: 'hello', name: 'Marshall', mode: 'quick' });
  const [ma, mb] = await Promise.all([a.type('match'), b.type('match')]);
  assert.notEqual(ma.you, mb.you);
  for (const n of ma.names) assert.match(n, /^Guest-\d{4}$/);   // never what somebody typed
  assert.equal(ma.bestOf, 5);
  assert.deepEqual(ma.score, [0, 0]);
  const r = await a.type('round');
  assert.equal(r.floor, 1); assert.equal(r.round, 1); assert.equal(r.startIn, 3);
  a.close(); b.close();
});

test('(2) moves produce cast/release/impact events, identical for both players', async () => {
  const s = await boot({ TICK_SCALE: '2' });
  const a = await connect(s.port), b = await connect(s.port);
  a.send({ type: 'hello', name: 'A', mode: 'quick' });
  await a.type('waiting');
  b.send({ type: 'hello', name: 'B', mode: 'quick' });
  const ma = await a.type('match');
  await a.type('round');
  a.send({ type: 'move', text: 'giant fireball' });
  const impact = await a.waitFor((m) => m.type === 'ev' && m.events.some((e) => e.type === 'impact'), 8000, 'impact');
  await b.waitFor((m) => m === m && m.type === 'ev' && m.events.some((e) => e.type === 'impact'), 8000, 'impact on b');
  const cast = evs(a, 'cast')[0];
  assert.equal(cast.p, ma.you);
  assert.equal(cast.recipe.text, 'giant fireball');
  assert.ok(cast.recipe.role && cast.recipe.colors && cast.recipe.element, 'cast carries the full recipe');
  assert.ok(evs(a, 'release').length >= 1);
  assert.ok(impact.events.find((e) => e.type === 'impact').dmg > 0);
  await sleep(100);
  // same event stream on both sides
  const upTo = (c) => evs(c).filter((e) => e.t <= impact.events[0].t);
  assert.deepEqual(upTo(a), upTo(b));
  assert.ok(a.msgs.some((m) => m.type === 'snap' && m.s.p.length === 2));
  a.close(); b.close();
});

test('(2b) rate limit: at most 3 moves per second; moves outside a round are ignored', async () => {
  const s = await boot({ TICK_SCALE: '4' });
  const a = await connect(s.port), b = await connect(s.port);
  a.send({ type: 'move', text: 'punch' }); // no duel yet: ignored, no crash
  a.send({ type: 'hello', name: 'A', mode: 'quick' });
  await a.type('waiting');
  b.send({ type: 'hello', name: 'B', mode: 'quick' });
  const ma = await a.type('match');
  // during the 3 s start delay moves queue (a later one replaces an earlier one), so the move that
  // fires first is the last one the server accepted: the 3rd of this burst of 10.
  for (let i = 0; i < 10; i++) a.send({ type: 'move', text: `fire ${['punch', 'kick', 'dragon', 'beam', 'wall', 'wave', 'arrow', 'bomb', 'sword', 'storm'][i]}` });
  const first = await a.waitFor((m) => m.type === 'ev' && m.events.some((e) => e.type === 'cast'), 8000, 'cast');
  assert.equal(first.events.find((e) => e.type === 'cast' && e.p === ma.you).recipe.text, 'fire dragon');
  a.close(); b.close();
});

test('(3) a full match runs to match-over, climbing a floor per round', async () => {
  const s = await boot({ TICK_SCALE: '8' });
  const a = await connect(s.port), b = await connect(s.port);
  a.send({ type: 'hello', name: 'Striker', mode: 'quick' });
  await a.type('waiting');
  b.send({ type: 'hello', name: 'Idle', mode: 'quick' });
  const ma = await a.type('match');
  const spam = setInterval(() => a.send({ type: 'move', text: 'supernova' }), 400);
  try {
    const over = await a.type('match-over', 30000);
    assert.equal(over.winner, ma.you);
    assert.equal(over.score[ma.you], 3);
    assert.equal(over.score[1 - ma.you], 0);
  } finally { clearInterval(spam); }
  const rounds = a.msgs.filter((m) => m.type === 'round');
  assert.deepEqual(rounds.map((r) => r.floor), [1, 2, 3]);
  const ro = a.msgs.filter((m) => m.type === 'round-over');
  assert.deepEqual(ro.map((r) => r.nextFloor), [2, 3]);
  assert.ok(evs(a, 'ko').length === 3);
  const bo = await b.type('match-over');
  assert.equal(bo.winner, ma.you);
  // rematch needs both
  a.send({ type: 'rematch' });
  await sleep(100);
  assert.equal(a.msgs.filter((m) => m.type === 'match').length, 1);
  b.send({ type: 'rematch' });
  await a.waitFor((m) => m.type === 'match' && m !== ma, 3000, 'second match');
  a.close(); b.close();
});

test('(4) create/join by code; a wrong code gets an error', async () => {
  const s = await boot();
  const a = await connect(s.port), b = await connect(s.port), c = await connect(s.port);
  a.send({ type: 'hello', name: 'Host', mode: 'create' });
  const w = await a.type('waiting');
  assert.equal(w.mode, 'create');
  assert.match(w.code, /^[CDFGHJKMNPQRTVWXY]{4}$/);
  c.send({ type: 'hello', name: 'Lost', mode: 'join', code: w.code === 'CCCC' ? 'DDDD' : 'CCCC' });
  const err = await c.type('error');
  assert.match(err.message, /code/i);
  b.send({ type: 'hello', name: 'Friend', mode: 'join', code: w.code.toLowerCase() });
  const [ma, mb] = await Promise.all([a.type('match'), b.type('match')]);
  assert.equal(ma.you, 0); assert.equal(mb.you, 1);
  for (const n of mb.names) assert.match(n, /^Guest-\d{4}$/);
  // the code is used up once the match starts
  c.msgs.length = 0;
  c.send({ type: 'hello', name: 'Late', mode: 'join', code: w.code });
  await c.type('error');
  a.close(); b.close(); c.close();
});

test('(5) a disconnect gives opponent-left and the room is cleaned up', async () => {
  const s = await boot();
  const a = await connect(s.port), b = await connect(s.port);
  a.send({ type: 'hello', name: 'A', mode: 'quick' });
  await a.type('waiting');
  b.send({ type: 'hello', name: 'B', mode: 'quick' });
  const mb = await b.type('match');
  await a.type('match');
  a.ws.terminate();
  const left = await b.type('opponent-left');
  assert.equal(left.winner, mb.you);
  await sleep(50);
  assert.equal(s.stats().rooms, 0);
  // the survivor can play again
  b.send({ type: 'hello', name: 'B', mode: 'create' });
  await b.type('waiting');
  b.close();
});

test('(6) the bot fills in after the wait; a later real player is paired normally', async () => {
  const s = await boot({ BOT_WAIT_MS: '200', TICK_SCALE: '4' });
  const a = await connect(s.port);
  a.send({ type: 'hello', name: 'Lonely', mode: 'quick' });
  await a.type('waiting');
  const m = await a.type('match', 3000);
  assert.equal(m.you, 0);
  assert.match(m.names[0], /^Guest-\d{4}$/); assert.equal(m.names[1], BOT_NAME);
  await a.type('round');
  // the bot acts on its own
  await a.waitFor((x) => x.type === 'ev' && x.events.some((e) => e.type === 'cast' && e.p === 1), 15000, 'bot cast');
  // two new players arriving inside the wait are paired with each other, not the bot
  const b = await connect(s.port), c = await connect(s.port);
  b.send({ type: 'hello', name: 'B', mode: 'quick' });
  await b.type('waiting');
  c.send({ type: 'hello', name: 'C', mode: 'quick' });
  const mb = await b.type('match');
  for (const n of mb.names) assert.match(n, /^Guest-\d{4}$/);
  a.close(); b.close(); c.close();
});

test('(7) malformed and oversized messages do not crash the server', async () => {
  const s = await boot();
  const a = await connect(s.port);
  a.send('{not json');
  a.send('null');
  a.send('42');
  a.send(JSON.stringify({ type: 'move' }));
  a.send(JSON.stringify({ type: 'hello', mode: 'join' }));
  a.send(JSON.stringify({ type: 'nope' }));
  a.ws.send(Buffer.from([0, 1, 2, 3]));
  a.send(JSON.stringify({ type: 'hello', name: 'x'.repeat(3000), mode: 'quick' })); // > 2 KB
  await a.waitFor((m) => m.type === 'error' && /big/i.test(m.message), 3000, 'too big');
  a.ws.send('y'.repeat(100 * 1024)); // beyond the hard cap: that socket is dropped, server lives
  await sleep(200);
  const h = await (await fetch(`http://127.0.0.1:${s.port}/health`)).json();
  assert.equal(h.ok, true); assert.equal(h.players, 0);
  const b = await connect(s.port);
  b.send({ type: 'hello', name: 'Still Here', mode: 'create' });
  await b.type('waiting');
  b.close();
});

test('(8) a valid pass gives the pass name; a tampered pass is a guest', async () => {
  const s = await boot();
  const exp = Math.floor(Date.now() / 1000) + 900;
  const good = sign({ u: 'marshall', a: 'x', c: '#fff', room: 'tower-of-anything', exp, lb: true });
  const [body, sig] = good.split('.');
  const forgedBody = Buffer.from(JSON.stringify({ u: 'ellis', room: 'tower-of-anything', exp })).toString('base64url');
  const otherRoom = sign({ u: 'ellis', room: 'nexus', exp });
  const a = await connect(s.port, good), b = await connect(s.port, `${forgedBody}.${sig}`);
  a.send({ type: 'hello', name: 'Fake Name', mode: 'create' });
  const w = await a.type('waiting');
  b.send({ type: 'hello', mode: 'join', code: w.code });   // no name given: Guest-NNNN
  const m = await b.type('match');
  assert.equal(m.names[0], 'marshall');
  assert.match(m.names[1], /^Guest-\d{4}$/);
  void body;
  // a pass for another room is also a guest, and a given name is used (sanitized)
  const c = await connect(s.port, otherRoom);
  c.send({ type: 'hello', name: '  <Ellis> the  Great!!! ', mode: 'create' });
  await c.type('waiting');
  const d = await connect(s.port);
  const code = c.msgs.find((x) => x.type === 'waiting').code;
  d.send({ type: 'hello', name: 'D', mode: 'join', code });
  const md = await d.type('match');
  assert.match(md.names[0], /^Guest-\d{4}$/);
  // renew with a fresh pass for the same user works
  a.send({ type: 'renew', pass: sign({ u: 'marshall', room: 'tower-of-anything', exp: exp + 600 }) });
  const rn = await a.type('renewed');
  assert.equal(rn.exp, exp + 600);
  a.close(); b.close(); c.close(); d.close();
});

test('timeup: an expiring pass gets timeup + close 4003 and the opponent wins', async () => {
  const s = await boot();
  const exp = Math.floor(Date.now() / 1000) + 2;
  const a = await connect(s.port, sign({ u: 'ava', room: 'tower-of-anything', exp })), b = await connect(s.port);
  a.send({ type: 'hello', mode: 'quick' });
  await a.type('waiting');
  b.send({ type: 'hello', name: 'B', mode: 'quick' });
  await b.type('match');
  await a.type('timeup', 5000);
  await b.type('opponent-left', 5000);
  await sleep(50);
  assert.equal(a.closed, 4003);
  b.close();
});

test('connection cap', async () => {
  const s = await boot({ MAX_CONNECTIONS: '2' });
  const a = await connect(s.port), b = await connect(s.port);
  const c = client(s.port);
  await new Promise((r) => c.ws.once('close', r));
  assert.equal(c.closed, 1013);
  a.close(); b.close();
});
