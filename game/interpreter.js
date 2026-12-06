/* Tower of Anything — the move reader.
 *
 * Turns ANY text into a "move recipe". It never refuses: unknown words still become a move
 * (a deterministic guess from the letters), typos are matched to the closest known word, and
 * words combine (size x element x shape x creature/object x where-from x status effects), so the
 * number of different moves is in the millions.
 *
 * Runs in the browser (window.TowerInterpreter) and in Node (require) — the room server uses the
 * same file so both players always see the same move.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./lexicon.js'));
  else root.TowerInterpreter = factory(root.TowerLexicon);
})(typeof self !== 'undefined' ? self : this, function (LEX) {
  'use strict';

  // ---------- small helpers ----------
  function hash(str) { // FNV-1a, deterministic on both client and server
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function pick(arr, h) { return arr[h % arr.length]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function titleCase(s) { return s.replace(/\b[a-z]/g, (c) => c.toUpperCase()); }

  function lev(a, b, max) { // bounded Levenshtein
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let best = i;
      for (let j = 1; j <= b.length; j++) {
        const c = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev[j - 2] === undefined ? v : prev[j - 2] + 1);
        cur[j] = v;
        if (v < best) best = v;
      }
      if (best > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }

  // Light stemming so "punches", "punching", "punched", "flaming", "frozen"... find their root.
  const IRREGULAR = { frozen: 'freeze', froze: 'freeze', threw: 'throw', thrown: 'throw', flew: 'fly', flying: 'fly',
    became: 'become', ate: 'eat', bit: 'bite', bitten: 'bite', shot: 'shoot', struck: 'strike', swung: 'swing',
    blew: 'blow', blown: 'blow', drew: 'draw', grew: 'grow', fell: 'fall', knives: 'knife', wolves: 'wolf',
    leaves: 'leaf', mice: 'mouse', geese: 'goose', teeth: 'tooth', feet: 'foot', men: 'man', children: 'child',
    lives: 'life', thieves: 'thief', loaves: 'loaf', halves: 'half', elves: 'elf', dwarves: 'dwarf', octopi: 'octopus',
    cacti: 'cactus', fungi: 'fungus', dice: 'die', stole: 'steal', stolen: 'steal', broke: 'break', broken: 'break',
    hid: 'hide', hidden: 'hide', rode: 'ride', ridden: 'ride', spun: 'spin', woke: 'wake', summoned: 'summon' };
  function stems(w) {
    const out = [w];
    if (IRREGULAR[w]) out.push(IRREGULAR[w]);
    const add = (s) => { if (s.length >= 2 && out.indexOf(s) < 0) out.push(s); };
    if (w.endsWith('ies')) add(w.slice(0, -3) + 'y');
    if (w.endsWith('es')) add(w.slice(0, -2));
    if (w.endsWith('s') && !w.endsWith('ss')) add(w.slice(0, -1));
    if (w.endsWith('ing')) { const b = w.slice(0, -3); add(b); add(b + 'e'); if (b.length > 2 && b[b.length - 1] === b[b.length - 2]) add(b.slice(0, -1)); }
    if (w.endsWith('ed')) { const b = w.slice(0, -2); add(b); add(b + 'e'); add(w.slice(0, -1)); if (b.length > 2 && b[b.length - 1] === b[b.length - 2]) add(b.slice(0, -1)); }
    if (w.endsWith('ied')) add(w.slice(0, -3) + 'y');
    if (w.endsWith('er') && w.length > 4) { add(w.slice(0, -2)); add(w.slice(0, -1)); }
    if (w.endsWith('est') && w.length > 5) add(w.slice(0, -3));
    if (w.endsWith('ly') && w.length > 4) add(w.slice(0, -2));
    if (w.endsWith('y') && w.length > 3) add(w.slice(0, -1));
    if (w.endsWith('ful') && w.length > 5) add(w.slice(0, -3));
    if (w.endsWith('ish') && w.length > 5) add(w.slice(0, -3));
    if (w.endsWith('en') && w.length > 4) add(w.slice(0, -2));
    if (w.endsWith('ic') && w.length > 5) add(w.slice(0, -2));
    return out;
  }

  // ---------- build the dictionary once ----------
  // Every entry: { cat, key, data }. Phrases (multi-word) are matched before single words.
  const single = Object.create(null);  // word -> [entry]
  const phrases = [];                   // { words: [..], entry }
  let maxPhrase = 1;
  function addTerm(term, entry) {
    term = term.trim().toLowerCase();
    if (!term) return;
    const parts = term.split(/\s+/);
    if (parts.length === 1) (single[term] || (single[term] = [])).push(entry);
    else { phrases.push({ words: parts, entry }); if (parts.length > maxPhrase) maxPhrase = parts.length; }
  }
  function splitWords(w) { return Array.isArray(w) ? w : String(w || '').split('|'); }

  const CATS = ['elements', 'forms', 'subjects', 'sizes', 'counts', 'speeds', 'origins', 'effects', 'intensity', 'verbs', 'targets', 'fillers'];
  for (const cat of CATS) {
    const table = LEX[cat] || {};
    for (const key of Object.keys(table)) {
      const data = table[key];
      const entry = { cat, key, data };
      addTerm(key.replace(/_/g, ' '), entry);
      for (const w of splitWords(data.words)) addTerm(w, entry);
    }
  }
  phrases.sort((a, b) => b.words.length - a.words.length);
  const vocab = Object.keys(single).filter((w) => w.length >= 3);
  const byFirst = Object.create(null);
  for (const w of vocab) (byFirst[w[0]] || (byFirst[w[0]] = [])).push(w);

  const NUMBER_WORDS = { a: 1, an: 1, one: 1, two: 2, double: 2, twin: 2, pair: 2, three: 3, triple: 3, four: 4, five: 5, six: 6,
    seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12, twenty: 20, hundred: 100, hundreds: 100,
    thousand: 1000, thousands: 1000, million: 1e6, millions: 1e6, billion: 1e9, billions: 1e9, trillion: 1e12, infinite: 1e15, infinity: 1e15 };

  function lookupWord(w) {
    for (const s of stems(w)) if (single[s]) return { hits: single[s], via: s === w ? 'exact' : 'stem' };
    // stretched words: "kamehamehaaaa", "punnnch", "biiiig"
    if (/(.)\1\1/.test(w)) {
      for (const v of [w.replace(/(.)\1{2,}/g, '$1'), w.replace(/(.)\1{2,}/g, '$1$1')]) {
        for (const s of stems(v)) if (single[s]) return { hits: single[s], via: 'stretch' };
      }
    }
    return null;
  }
  const fuzzyCache = Object.create(null);
  function fuzzyWord(w) {
    if (w in fuzzyCache) return fuzzyCache[w];
    let best = null, bestD = 9;
    if (w.length >= 4) {
      const max = w.length >= 8 ? 2 : 1;
      const sameLenOnly = w.length === 4;
      const pools = [byFirst[w[0]] || []];
      // allow a wrong first letter too, but only for longer words
      if (w.length >= 6) for (const k in byFirst) if (k !== w[0]) pools.push(byFirst[k]);
      for (const pool of pools) {
        for (const v of pool) {
          if (Math.abs(v.length - w.length) > max || v.length < 4) continue;
          if (sameLenOnly && v.length !== 4) continue;
          const d = lev(w, v, max) + (v[0] === w[0] ? 0 : 0.5);
          if (d < bestD) { bestD = d; best = v; }
        }
        if (bestD <= 1) break;
      }
      if (bestD > max) best = null;
    }
    const res = best ? { hits: single[best], via: 'fuzzy:' + best } : null;
    fuzzyCache[w] = res;
    return res;
  }

  function tokenize(text) {
    return String(text || '').toLowerCase()
      .replace(/[’']/g, '')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .replace(/-/g, ' ')
      .split(/\s+/).filter(Boolean).slice(0, 40);
  }

  // ---------- the reader ----------
  function interpret(text, opts) {
    opts = opts || {};
    const raw = String(text || '').slice(0, 140);
    const toks = tokenize(raw);
    const seed = hash(raw.toLowerCase().trim() || 'nothing');
    const found = { elements: [], forms: [], subjects: [], sizes: [], counts: [], speeds: [], origins: [], effects: [], intensity: [], verbs: [], targets: [] };
    const understood = [];
    const unknown = [];
    let numberCount = 0, negate = false;

    for (let i = 0; i < toks.length;) {
      // multi-word phrases first (longest first)
      let matched = false;
      for (const p of phrases) {
        const n = p.words.length;
        if (i + n > toks.length) continue;
        let ok = true;
        for (let k = 0; k < n; k++) {
          const t = toks[i + k], pw = p.words[k];
          if (t !== pw && stems(t).indexOf(pw) < 0) { ok = false; break; }
        }
        if (ok) {
          push(p.entry, p.words.join(' '));
          i += n; matched = true; break;
        }
      }
      if (matched) continue;
      const w = toks[i];
      i++;
      if (/^\d+$/.test(w)) { numberCount = Math.max(numberCount, Math.min(1e15, parseInt(w, 10))); understood.push(w); continue; }
      if (w in NUMBER_WORDS && w !== 'a' && w !== 'an') { numberCount = Math.max(numberCount, NUMBER_WORDS[w]); understood.push(w); continue; }
      if (w === 'not' || w === 'dont' || w === 'no' || w === 'never' || w === 'anti') { negate = true; continue; }
      if (w.length <= 2 || (LEX.stopwords && LEX.stopwords[w])) continue;
      const hit = lookupWord(w) || fuzzyWord(w);
      if (hit) {
        for (const e of hit.hits) push(e, w);
      } else unknown.push(w);
    }
    void negate; // "never" etc. read as flavour; the move still happens

    function push(entry, word) {
      if (entry.cat === 'fillers') return;
      const list = found[entry.cat];
      if (!list) return;
      if (!list.some((x) => x.key === entry.key)) list.push({ key: entry.key, data: entry.data, word });
      if (understood.indexOf(word) < 0) understood.push(word);
    }

    return build(raw, seed, found, understood, unknown, numberCount, opts);
  }

  function build(raw, seed, f, understood, unknown, numberCount, opts) {
    const h = (salt) => hash(seed + ':' + salt);
    // ---- element ----
    let element = f.elements[0] || null;
    // creatures/objects may carry an element ("dragon" -> fire)
    const subject = f.subjects[0] || null;
    if (!element && subject && subject.data.element) element = { key: subject.data.element, data: LEX.elements[subject.data.element] };
    let form = f.forms[0] || null;
    if (!element && form && form.data.element) element = { key: form.data.element, data: LEX.elements[form.data.element] };
    // a verb can imply a form ("freeze" -> ice blast, "teleport" -> teleport)
    const verb = f.verbs[0] || null;
    if (!form && verb && verb.data.form && LEX.forms[verb.data.form]) form = { key: verb.data.form, data: LEX.forms[verb.data.form] };
    if (!element && verb && verb.data.element) element = { key: verb.data.element, data: LEX.elements[verb.data.element] };

    // Pick the strongest "attack" form when several are named, but keep a defence if one was named.
    if (f.forms.length > 1) {
      const def = f.forms.find((x) => x.data.role && x.data.role !== 'attack');
      const atk = f.forms.filter((x) => (x.data.role || 'attack') === 'attack');
      if (def && verb && verb.data.role && verb.data.role !== 'attack') form = def;
      else if (def && !atk.length) form = def;
      else if (def && f.forms.indexOf(def) === 0) form = def;
      else form = atk.sort((a, b) => (b.data.power || 0) - (a.data.power || 0))[0] || form;
    }

    // Subject with no form: decide from the verb / archetype.
    let delivery = null, role = null, formKey = form ? form.key : null;
    if (subject) {
      const arch = subject.data.arch || 'object';
      const vDel = verb && verb.data.delivery;
      if (verb && verb.data.form === 'transform') formKey = 'transform';
      else if (!form || (form && form.data.subjectSlot)) {
        if (vDel === 'throw' || vDel === 'rain') formKey = vDel === 'rain' ? 'rain' : 'throw';
        else if (form && form.data.subjectSlot) formKey = form.key;
        else if (arch === 'object' || arch === 'food' || arch === 'vehicle' || arch === 'building' || arch === 'planet') formKey = arch === 'planet' ? 'meteor' : (arch === 'vehicle' ? 'charge' : 'throw');
        else formKey = 'summon';
      }
    }

    // Nothing recognised at all -> deterministic guess from the letters (never refuse).
    let mystery = false;
    if (!formKey && !element) {
      mystery = true;
      const ekeys = Object.keys(LEX.elements);
      const fkeys = Object.keys(LEX.forms).filter((k) => (LEX.forms[k].role || 'attack') === 'attack' && !LEX.forms[k].subjectSlot && LEX.forms[k].delivery !== 'melee');
      element = { key: pick(ekeys, h('e')), data: null };
      element.data = LEX.elements[element.key];
      formKey = pick(fkeys, h('f'));
    }
    if (!element) {
      const fd = LEX.forms[formKey] || {};
      const ek = fd.element || (fd.delivery === 'melee' ? 'force' : pick(['force', 'energy', 'force', 'light'], h('e2')));
      element = { key: ek, data: LEX.elements[ek] || LEX.elements.force };
    }
    if (!formKey) formKey = (element.data && element.data.defaultForm) || 'orb';
    const fd = LEX.forms[formKey] || LEX.forms.orb;
    role = (verb && verb.data.role && !form && !subject) ? verb.data.role : (fd.role || 'attack');
    if (formKey === 'transform') role = 'buff';
    delivery = fd.delivery || 'projectile';

    // ---- modifiers ----
    let size = 1;
    for (const s of f.sizes) size *= s.data.mult || 1;
    size = clamp(size, 0.35, 4);
    let count = 1;
    for (const c of f.counts) count = Math.max(count, c.data.count || 1);
    if (numberCount > 1) count = Math.max(count, numberCount);
    const shownCount = clamp(Math.round(count > 12 ? 12 : count), 1, fd.maxCount || 12);
    let speed = 1;
    for (const s of f.speeds) speed *= s.data.mult || 1;
    speed = clamp(speed, 0.4, 2.5);
    let origin = (f.origins[0] && f.origins[0].key) || fd.origin || 'hand';
    if (delivery === 'rain') origin = 'sky';
    let intensity = 0;
    for (const x of f.intensity) intensity += x.data.add || 1;
    if (numberCount >= 1000) intensity += 1;

    // ---- status effects ----
    const effects = [];
    const addFx = (e) => { if (e && effects.indexOf(e) < 0 && LEX.statusList.indexOf(e) >= 0) effects.push(e); };
    for (const e of f.effects) addFx(e.data.effect || e.key);
    for (const e of fd.effects || []) addFx(e);
    if (element.data && element.data.effect && role === 'attack') addFx(element.data.effect);
    if (subject && subject.data.effect) addFx(subject.data.effect);
    if (verb && verb.data.effect) addFx(verb.data.effect);
    while (effects.length > 3) effects.pop();

    // ---- power / cost / timing (fairness: big moves are slow and expensive) ----
    let power = (fd.power || 4) + (subject ? (subject.data.power || 0) * 0.4 : 0) + intensity * 1.2
      + Math.log2(size) * 1.5 + (shownCount > 1 ? Math.log2(Math.min(count, 1e6)) * 0.35 : 0)
      + effects.length * 0.4 + (element.data && element.data.power || 0);
    if (mystery) power += (h('p') % 3) - 1;
    power = clamp(Math.round(power * 10) / 10, 1, 10);
    const cosmic = intensity >= 3 || power >= 9.5;
    const charge = +(clamp((fd.charge != null ? fd.charge : 0.4) + power * 0.11 / speed, 0.15, 2.4)).toFixed(2);
    const cost = Math.round(clamp(5 + power * 6.2 * (role === 'attack' ? 1 : 0.75), 5, 70));
    const travel = delivery === 'beam' || delivery === 'melee' || delivery === 'area' || delivery === 'ground' || delivery === 'self'
      ? 0.15 : +(clamp(0.55 / speed, 0.2, 1.2)).toFixed(2);
    const dmgMult = fd.dmg != null ? fd.dmg : 1;
    const damage = role === 'attack' ? Math.round(clamp((4 + power * 3) * dmgMult, 2, 36)) : 0;
    const heal = role === 'heal' ? Math.round(8 + power * 2.4) : (effects.indexOf('drain') >= 0 ? Math.round(damage * 0.4) : 0);
    const block = role === 'defend' ? +(clamp(0.45 + power * 0.05, 0.45, 0.95)).toFixed(2) : 0;
    const duration = role === 'defend' ? +(clamp((fd.duration || 2.2) + power * 0.08, 0.6, 4)).toFixed(2)
      : role === 'buff' ? +(clamp(4 + power * 0.4, 4, 9)).toFixed(1) : 0;

    // ---- colours ----
    const ed = element.data || LEX.elements.force;
    let colors = (ed.colors || ['#ffffff']).slice();
    if (subject && subject.data.colors) colors = subject.data.colors.concat(colors).slice(0, 3);
    const colorWords = f.elements.filter((x) => x.data.colorOnly);
    if (colorWords.length) colors = colorWords.map((x) => x.data.colors[0]).concat(colors).slice(0, 3);

    // ---- name ----
    const name = makeName(raw, f, element, formKey, subject, size, shownCount, mystery);

    return {
      v: 1, text: raw, name, seed,
      role, delivery, form: formKey, element: element.key,
      particle: ed.particle || 'spark', colors,
      subject: subject ? { key: subject.key, emoji: subject.data.emoji || '❓', arch: subject.data.arch || 'object', label: subject.key.replace(/_/g, ' ') } : null,
      size: +size.toFixed(2), count: shownCount, realCount: count, speed: +speed.toFixed(2), origin,
      effects, power, cosmic, charge, cost, travel, damage, heal, block, duration,
      reflect: fd.reflect ? 0.6 : 0, evade: !!fd.evade, counters: ed.counters || [],
      understood: understood.slice(0, 12), unknown: unknown.slice(0, 6), mystery,
    };
  }

  function makeName(raw, f, element, formKey, subject, size, count, mystery) {
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (cleaned && cleaned.length <= 34) return titleCase(cleaned.toLowerCase());
    const parts = [];
    if (size >= 2.5) parts.push('Giant'); else if (size <= 0.5) parts.push('Tiny');
    if (count > 1) parts.push(count >= 12 ? 'Swarm of' : count + 'x');
    if (element && element.data && element.data.adj) parts.push(element.data.adj);
    if (subject) parts.push(subject.key.replace(/_/g, ' '));
    const fd = LEX.forms[formKey];
    if (fd && fd.title) parts.push(fd.title);
    let n = titleCase(parts.join(' '));
    if (mystery) n = 'Mystery ' + titleCase((cleaned.split(' ')[0] || 'Move').toLowerCase());
    return n.slice(0, 40) || 'Mystery Move';
  }

  // Element matchups: attacker element vs a defence's element.
  function matchup(attackEl, defendEl) {
    const d = LEX.elements[defendEl];
    if (d && d.counters && d.counters.indexOf(attackEl) >= 0) return 1.5;  // defence counters the attack
    const a = LEX.elements[attackEl];
    if (a && a.counters && a.counters.indexOf(defendEl) >= 0) return 0.6;  // attack counters the defence
    return 1;
  }

  function stats() {
    const counts = {};
    for (const c of CATS) counts[c] = Object.keys(LEX[c] || {}).length;
    return { words: Object.keys(single).length, phrases: phrases.length, categories: counts };
  }

  return { interpret, matchup, stats, hash, tokenize, _stems: stems };
});
