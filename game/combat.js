/* Tower of Anything — the fight rules (one duel on one floor).
 *
 * Pure logic, no drawing: the browser runs it for solo play, the room server runs it for online
 * play (the server is the referee; clients only draw the events it sends).
 *
 *   const duel = TowerCombat.createDuel({ floor, names: ['Marshall', 'Bot'] });
 *   TowerCombat.cast(duel, 0, 'open a black hole');   // queue a typed move for player 0
 *   const events = TowerCombat.tick(duel, dt);         // advance time, get what happened
 *
 * Timeline of a move: cast -> (charge) -> release -> (travel) -> impact.
 * Defences switch on at release and last `duration`. Fairness: big moves charge longer and cost
 * more energy; with too little energy the move still happens, just weaker (never refused).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./interpreter.js'));
  else root.TowerCombat = factory(root.TowerInterpreter);
})(typeof self !== 'undefined' ? self : this, function (TI) {
  'use strict';

  const MAX_HP = 100, MAX_EN = 100, EN_REGEN = 15, ROUND_LIMIT = 90; // seconds; then higher HP wins
  const STATUS_TIME = { burn: 3, poison: 5, freeze: 1.1, stun: 0.8, slow: 4, blind: 2.5, shrink: 4, confuse: 3, weaken: 5, lift: 0.9, pull: 0.7, push: 0.6, drain: 0 };
  const DISABLING = ['freeze', 'stun', 'lift'];

  function mulberry(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function newPlayer(name) {
    return { name, hp: MAX_HP, energy: MAX_EN, status: {}, defense: null, buff: null, casting: null, queued: null, moves: 0, lastText: '' };
  }

  function createDuel(opts) {
    opts = opts || {};
    const floor = opts.floor || 1;
    const p = [newPlayer((opts.names && opts.names[0]) || 'Player 1'), newPlayer((opts.names && opts.names[1]) || 'Player 2')];
    if (opts.hp) { p[1].hp = opts.hp[1] || MAX_HP; p[0].hp = opts.hp[0] || MAX_HP; }
    return { t: 0, floor, p, inFlight: [], over: false, winner: -1, seq: 0, limit: opts.limit || ROUND_LIMIT, rng: mulberry(opts.seed || 12345), startDelay: opts.startDelay != null ? opts.startDelay : 0 };
  }

  function has(pl, s, t) { return pl.status[s] && pl.status[s] > t; }
  function disabled(pl, t) { return DISABLING.some((s) => has(pl, s, t)); }

  // Queue (or start) a typed move. Returns the recipe so the UI can show what was understood.
  function cast(duel, i, text) {
    if (duel.over) return null;
    const recipe = TI.interpret(text);
    const pl = duel.p[i];
    const replaced = !!pl.queued;
    pl.queued = { recipe, text };
    (duel.pending || (duel.pending = [])).push({ type: 'queued', p: i, text: recipe.text, name: recipe.name, replaced, t: duel.t });
    pl.lastText = text;
    return recipe;
  }

  function startCast(duel, i, recipe, ev) {
    const pl = duel.p[i];
    const t = duel.t;
    const r = Object.assign({}, recipe);
    // energy: never refuse — scale the move down to what you can afford (min 25% strength)
    let strength = 1;
    if (pl.energy < r.cost) strength = Math.max(0.25, pl.energy / r.cost);
    pl.energy = Math.max(0, pl.energy - r.cost * strength);
    if (has(pl, 'confuse', t)) strength *= 0.75;
    if (pl.buff && pl.buff.until > t) strength *= pl.buff.mult;
    if (has(pl, 'shrink', t)) strength *= 0.7;
    r.strength = +strength.toFixed(2);
    r.tired = strength < 0.75 && pl.energy < 1;
    let charge = r.charge * (has(pl, 'slow', t) ? 1.5 : 1);
    const id = ++duel.seq;
    pl.casting = { id, recipe: r, releaseAt: t + charge, startAt: t };
    pl.moves++;
    ev.push({ type: 'cast', p: i, id, recipe: r, charge, t });
  }

  function release(duel, i, ev) {
    const pl = duel.p[i];
    const c = pl.casting; pl.casting = null;
    const r = c.recipe, t = duel.t;
    const foe = 1 - i;
    if (r.role === 'attack') {
      duel.inFlight.push({ id: c.id, from: i, to: foe, recipe: r, hitAt: t + r.travel, reflected: false });
      ev.push({ type: 'release', p: i, id: c.id, recipe: r, travel: r.travel, t });
    } else if (r.role === 'defend') {
      // tired shields: defending again and again (within 2.5 s of the last one) gets weaker each time
      const chained = pl.lastDefEnd != null && t - pl.lastDefEnd < 2.5;
      pl.defStreak = chained ? (pl.defStreak || 0) + 1 : 0;
      const tired = Math.max(0.4, Math.pow(0.8, pl.defStreak));
      const dur = r.duration * Math.max(0.6, r.strength) * (pl.defStreak ? Math.max(0.6, tired) : 1);
      pl.defense = { id: c.id, start: t, until: t + dur, block: Math.min(0.97, r.block * Math.min(1.15, 0.75 + r.strength * 0.25)) * tired,
        element: r.element, colors: r.colors, reflect: r.reflect, evade: r.evade && pl.defStreak < 2, counter: !!r.counter && pl.defStreak < 2,
        absorb: r.form === 'absorb', form: r.form, tired: pl.defStreak };
      pl.lastDefEnd = pl.defense.until;
      ev.push({ type: 'defend', p: i, id: c.id, recipe: r, until: pl.defense.until, duration: +dur.toFixed(2), tired: pl.defStreak, t });
    } else if (r.role === 'heal') {
      let amt = Math.round(r.heal * r.strength);
      // TIME REWIND: gives back most of the damage taken in the last 5 seconds (if that beats a normal heal)
      if (r.form === 'timerewind') { let back = 0; for (const h of pl.hurt || []) if (t - h[0] <= 5) back += h[1]; amt = Math.max(amt, Math.round(Math.min(40, back * 0.8) * r.strength)); pl.hurt = []; }
      pl.hp = Math.min(MAX_HP, pl.hp + amt);
      // cleanse one bad status
      for (const s of ['burn', 'poison', 'weaken', 'slow', 'confuse']) if (has(pl, s, t)) { delete pl.status[s]; break; }
      ev.push({ type: 'heal', p: i, id: c.id, recipe: r, amount: amt, hp: pl.hp, t });
    } else { // buff / transform / grow
      const mult = 1.2 + Math.min(0.35, r.power * 0.03) * r.strength;
      pl.buff = { until: t + r.duration, mult: +mult.toFixed(2), form: r.form, subject: r.subject, element: r.element, armor: r.form === 'transform' ? 0.15 : 0 };
      pl.energy = Math.min(MAX_EN, pl.energy + 10);
      ev.push({ type: 'buff', p: i, id: c.id, recipe: r, until: pl.buff.until, mult: pl.buff.mult, t });
    }
  }

  function impact(duel, f, ev) {
    const t = duel.t;
    const tgt = duel.p[f.to], src = duel.p[f.from];
    const r = f.recipe;
    let dmg = r.damage * r.strength;
    const d = tgt.defense && tgt.defense.until >= t ? tgt.defense : null;
    let result = 'hit', blocked = 0, perfect = false, superBlock = false, counterHit = null;
    // PERFECT: a defence that came up just before the hit (within 0.35 s) stops all of it and refunds energy
    if (d && !f.reflected && t - d.start <= 0.35) perfect = true;
    if (d && d.counter && !f.reflected) {
      const tooBig = r.delivery === 'vortex' || r.delivery === 'rain' || (r.delivery === 'area' && r.size >= 2.4);
      if (tooBig && !perfect) { dmg *= 0.5; result = 'graze'; }
      else {
        // dodge it and hit back: half the attack's power comes back as a punch
        result = 'countered'; blocked = dmg; dmg = 0;
        counterHit = Math.round((5 + r.damage * r.strength * 0.5 * (perfect ? 1.5 : 1)) * 10) / 10;
      }
    } else if (d && d.evade) {
      const partial = !perfect && (r.delivery === 'vortex' || (r.delivery === 'area' && r.size >= 2.4) || r.delivery === 'wave');
      if (partial) { dmg *= 0.5; result = 'graze'; } else { dmg = 0; result = 'evaded'; }
    } else if (d) {
      const m = TI.matchup(r.element, d.element);
      superBlock = m > 1;
      const blockFrac = perfect ? 1 : Math.max(0, Math.min(1, d.block * m));
      blocked = dmg * blockFrac;
      dmg -= blocked;
      result = blockFrac >= 0.99 ? 'blocked' : 'reduced';
      if (d.absorb) tgt.energy = Math.min(MAX_EN, tgt.energy + blocked * 1.5);
      if (perfect) tgt.energy = Math.min(MAX_EN, tgt.energy + 20);
      if (d.reflect && !f.reflected) {
        result = 'reflected';
        duel.inFlight.push({ id: ++duel.seq, from: f.to, to: f.from, recipe: Object.assign({}, r, { strength: r.strength * 0.6, travel: 0.35 }), hitAt: t + 0.35, reflected: true });
      }
    }
    if (tgt.buff && tgt.buff.until > t && tgt.buff.armor) dmg *= 1 - tgt.buff.armor;
    if (has(tgt, 'weaken', t)) dmg *= 1.25;
    // push / pull / lift = you get knocked around: a little extra
    if (dmg > 0 && r.effects.some((e) => e === 'push' || e === 'pull' || e === 'lift')) dmg += 1.5 * r.strength;
    dmg = Math.round(dmg * 10) / 10;
    tgt.hp = Math.max(0, +(tgt.hp - dmg).toFixed(1));
    if (dmg > 0) { tgt.hurt = (tgt.hurt || []).filter((h) => t - h[0] <= 5); tgt.hurt.push([t, dmg]); } // remembered for TIME REWIND
    const applied = [];
    if (dmg > 0 && result !== 'evaded') {
      for (const e of r.effects) {
        if (e === 'drain') { src.hp = Math.min(MAX_HP, src.hp + Math.round(dmg * 0.45)); applied.push(e); continue; }
        const dur = STATUS_TIME[e] || 1;
        tgt.status[e] = Math.max(tgt.status[e] || 0, t + dur * (result === 'reduced' ? 0.5 : 1));
        applied.push(e);
      }
      // a disabled player loses their charge-up
      if (tgt.casting && applied.some((e) => DISABLING.indexOf(e) >= 0) && tgt.casting.recipe.role === 'attack' && r.power >= tgt.casting.recipe.power) {
        ev.push({ type: 'interrupt', p: f.to, id: tgt.casting.id, t });
        tgt.casting = null;
      }
    }
    if (perfect && result !== 'hit' && result !== 'graze' && result !== 'reduced') tgt.energy = Math.min(MAX_EN, tgt.energy + (d.evade || d.counter ? 15 : 0));
    ev.push({ type: 'impact', p: f.from, target: f.to, id: f.id, recipe: r, dmg, blocked: Math.round(blocked), result, effects: applied, hp: tgt.hp, reflected: f.reflected,
      perfect: perfect && result !== 'hit', super: superBlock, t });
    if (counterHit != null && !duel.over) {
      // the defender's punch back (its own impact, flagged counter, no cast/release before it)
      const punch = Object.assign(TI.interpret('punch'), { element: d.element, colors: d.colors || ['#ffffff', '#cfd8ff', '#9fb4ff'], name: 'Counter!', text: 'counter', strength: 1 });
      src.hp = Math.max(0, +(src.hp - counterHit).toFixed(1));
      ev.push({ type: 'impact', p: f.to, target: f.from, id: ++duel.seq, recipe: punch, dmg: counterHit, blocked: 0, result: 'hit', effects: [], hp: src.hp, counter: true, perfect, t });
      if (src.casting && src.casting.recipe.role === 'attack' && perfect) { ev.push({ type: 'interrupt', p: f.from, id: src.casting.id, t }); src.casting = null; }
      if (src.hp <= 0) { duel.over = true; duel.winner = f.to; ev.push({ type: 'ko', winner: f.to, loser: f.from, t }); return; }
    }
    if (tgt.hp <= 0 && !duel.over) {
      duel.over = true; duel.winner = f.from;
      ev.push({ type: 'ko', winner: f.from, loser: f.to, t });
    }
  }

  function tick(duel, dt) {
    const ev = duel.pending && duel.pending.length ? duel.pending.splice(0) : [];
    if (duel.over) return ev;
    duel.t += dt;
    const t = duel.t;
    if (t < duel.startDelay) return ev;
    for (let i = 0; i < 2; i++) {
      const pl = duel.p[i];
      pl.energy = Math.min(MAX_EN, pl.energy + EN_REGEN * dt * (has(pl, 'slow', t) ? 0.6 : 1));
      // damage over time
      for (const s of ['burn', 'poison']) {
        if (has(pl, s, t)) {
          const k = s === 'burn' ? 2.4 : 1.8;
          pl._dot = (pl._dot || 0) + k * dt;
          if (pl._dot >= 1) {
            const n = Math.floor(pl._dot); pl._dot -= n;
            pl.hp = Math.max(0, pl.hp - n);
            ev.push({ type: 'dot', target: i, status: s, dmg: n, hp: pl.hp, t });
            if (pl.hp <= 0 && !duel.over) { duel.over = true; duel.winner = 1 - i; ev.push({ type: 'ko', winner: 1 - i, loser: i, t }); return ev; }
          }
        }
      }
      if (pl.defense && pl.defense.until < t) { ev.push({ type: 'defense-end', p: i, id: pl.defense.id, t }); pl.defense = null; }
      if (pl.buff && pl.buff.until < t) { ev.push({ type: 'buff-end', p: i, t }); pl.buff = null; }
      if (pl.casting && t >= pl.casting.releaseAt) release(duel, i, ev);
      if (!pl.casting && pl.queued && !disabled(pl, t)) {
        const q = pl.queued; pl.queued = null;
        startCast(duel, i, q.recipe, ev);
      }
    }
    duel.inFlight.sort((a, b) => a.hitAt - b.hitAt);
    while (duel.inFlight.length && duel.inFlight[0].hitAt <= t && !duel.over) impact(duel, duel.inFlight.shift(), ev);
    if (!duel.over && t >= duel.startDelay + (duel.limit || ROUND_LIMIT)) {
      const a = duel.p[0], b = duel.p[1];
      const w = a.hp !== b.hp ? (a.hp > b.hp ? 0 : 1) : (a.energy >= b.energy ? 0 : 1);
      duel.over = true; duel.winner = w;
      ev.push({ type: 'ko', winner: w, loser: 1 - w, timeout: true, t });
    }
    return ev;
  }

  // Small, serialisable view for the network / HUD.
  function snapshot(duel) {
    const t = duel.t;
    return {
      t: +t.toFixed(2), floor: duel.floor, over: duel.over, winner: duel.winner,
      p: duel.p.map((pl) => ({
        name: pl.name, hp: Math.round(pl.hp), energy: Math.round(pl.energy),
        status: Object.keys(pl.status).filter((s) => pl.status[s] > t),
        casting: pl.casting ? { id: pl.casting.id, left: +(pl.casting.releaseAt - t).toFixed(2) } : null,
        defense: pl.defense ? pl.defense.form : null, buff: pl.buff ? pl.buff.form : null, queued: !!pl.queued,
      })),
    };
  }

  // ---------------- the computer opponent ----------------
  const BOT_MOVES = {
    attack: ['fireball', 'punch', 'ice shards', 'lightning strike', 'giant boulder from the sky', 'poison dart', 'tornado', 'laser beam', 'summon wolves',
      'water wave', 'throw a car', 'meteor shower', 'shadow orb', 'thunder kick', 'flaming uppercut', 'crystal spikes from the ground', 'sonic scream',
      'rain of swords', 'acid blob', 'ghost army', 'plasma cannon', 'earthquake', 'swarm of bees', 'dragon breath', 'black hole', 'time stop',
      'triple missile', 'magnet pull', 'volcano eruption', 'throw a piano', 'banana barrage', 'cosmic beam from space', 'kraken tentacles from the ground',
      'sandstorm', 'vine whip', 'hammer smash', 'katana slash', 'snowball', 'rocket punch', 'glitch beam', 'supernova', 'stampede of cows',
      // named special moves
      'dragon fist', 'spinning tornado kick', 'drill punch', 'hundred hand slap', 'spirit bomb', 'chain lightning', 'homing hearts', 'fire serpent', 'shuriken spiral',
      'prism beam', 'rainbow beam', 'death stare', 'sakura storm', 'lava geysers', 'disco ball', 'starfall', 'army of skeletons', 'phoenix dive', 'wolf pack',
      'robot drones', 'giant hand from the sky', 'galaxy spiral', 'bear hug', 'snowball gatling', 'poison fog', 'firework show'],
    defend: ['shield', 'dodge', 'ice wall', 'teleport', 'reflect', 'stone armor', 'bubble dome', 'shadow clone decoy', 'absorb', 'fire wall', 'counter punch', 'parry', 'hide behind a giant turtle', 'eat the attack', 'water shield', 'catch it and throw it back',
      'crystal fortress', 'giant umbrella', 'smoke bomb', 'spinning blade wall', 'angel wings', 'trampoline', 'lava moat', 'mirror clone'],
    other: ['heal', 'power up', 'become a dragon', 'rage mode', 'drink a health potion', 'grow giant', 'time rewind', 'healing rain', 'meditate', 'battle cry',
      'energy drink', 'rage aura', 'pizza party'],
  };
  // level 1 (floor 1) .. 10 (the top). Returns text to type, or null to wait this tick.
  // dt = seconds since the bot last thought (default 0.05 = the server's 20 Hz), so a 60 fps client and the
  // server get an equally fast bot.
  function botThink(duel, i, level, rng, dt) {
    rng = rng || duel.rng;
    const k = (dt || 0.05) / 0.05;
    const chance = (p) => rng() < 1 - Math.pow(1 - Math.min(0.99, p), k);
    const me = duel.p[i], foe = duel.p[1 - i], t = duel.t;
    if (duel.over || me.casting || me.queued || disabled(me, t)) return null;
    // react to a big incoming move
    const incoming = (foe.casting && foe.casting.recipe.role === 'attack') ? foe.casting : null;
    if (incoming) {
      const timeLeft = incoming.releaseAt - t;
      const reactChance = 0.12 + level * 0.07;
      if (timeLeft < 1.2 && timeLeft > 0.15 && incoming.recipe.power >= 5 && chance(reactChance * 0.25)) return pickFrom(BOT_MOVES.defend, rng);
    }
    if (me.hp < 40 && chance(0.004 * level)) return pickFrom(['heal', 'drink a health potion', 'regenerate'], rng);
    const think = 0.006 + level * 0.0035;   // per tick chance to act
    if (!chance(think)) return null;
    if (me.energy < 25 && rng() < 0.7) return null;
    if (rng() < 0.08) return pickFrom(BOT_MOVES.other, rng);
    // stronger bots pick bigger moves
    const pool = BOT_MOVES.attack;
    let best = null;
    for (let k = 0; k < 1 + Math.floor(level / 3); k++) {
      const m = pickFrom(pool, rng);
      const r = TI.interpret(m);
      if (r.cost > me.energy + 10) continue;
      if (!best || r.power > best.p) best = { m, p: r.power };
    }
    return best ? best.m : pickFrom(['punch', 'kick', 'fireball'], rng);
  }
  function pickFrom(a, rng) { return a[Math.floor(rng() * a.length)]; }

  return { createDuel, cast, tick, snapshot, botThink, BOT_MOVES, MAX_HP, MAX_EN, ROUND_LIMIT, mulberry };
});
