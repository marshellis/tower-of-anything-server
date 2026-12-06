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
  function titleCase(s) { return s.replace(/(^|[\s(\-"])([a-z])/g, (m, a, c) => a + c.toUpperCase()); }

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
  // Every entry: { cat, key, data }. Phrases (multi-word) are matched before single words, longest first.
  const single = Object.create(null);   // word -> [entry]
  const phraseMap = Object.create(null); // "a b c" -> { words, entries }
  function addEntry(list, entry) { if (!list.some((e) => e.cat === entry.cat && e.key === entry.key)) list.push(entry); }
  function addTerm(term, entry) {
    term = term.trim().toLowerCase();
    if (!term) return;
    const parts = term.split(/\s+/);
    if (parts.length === 1) addEntry(single[term] || (single[term] = []), entry);
    else {
      const k = parts.join(' ');
      const p = phraseMap[k] || (phraseMap[k] = { words: parts, entries: [] });
      addEntry(p.entries, entry);
    }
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
  // phrases indexed by their first word, longest first
  const phraseIdx = Object.create(null);
  let phraseCount = 0;
  for (const k in phraseMap) {
    const p = phraseMap[k];
    (phraseIdx[p.words[0]] || (phraseIdx[p.words[0]] = [])).push(p);
    phraseCount++;
  }
  for (const k in phraseIdx) phraseIdx[k].sort((a, b) => b.words.length - a.words.length);

  // typo index: every word >= 4 letters and its one-letter deletions (a small "symspell")
  const delIdx = Object.create(null);
  function addDel(s, w) { const l = delIdx[s] || (delIdx[s] = []); if (l[l.length - 1] !== w) l.push(w); }
  for (const w of Object.keys(single)) {
    if (w.length < 4 || !/^[a-z]+$/.test(w)) continue;
    addDel(w, w);
    for (let i = 0; i < w.length; i++) addDel(w.slice(0, i) + w.slice(i + 1), w);
  }
  function deletions(w) { const out = []; for (let i = 0; i < w.length; i++) { const d = w.slice(0, i) + w.slice(i + 1); if (out.indexOf(d) < 0) out.push(d); } return out; }

  // emoji typed in the text read as words ("🔥🐉" = "fire dragon")
  const EMOJI = Object.create(null);
  const stripVS = (e) => String(e).replace(/️/g, '');
  for (const e in (LEX.emojiWords || {})) EMOJI[stripVS(e)] = LEX.emojiWords[e];
  for (const k in LEX.subjects) { const e = LEX.subjects[k].emoji; if (e && !EMOJI[stripVS(e)]) EMOJI[stripVS(e)] = k.replace(/_/g, ' '); }
  const emojiKeys = Object.keys(EMOJI).filter(Boolean).sort((a, b) => b.length - a.length);
  const EMOJI_RE = new RegExp(emojiKeys.map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');

  // creatures that can answer a summon nobody could name
  const LIVING = Object.keys(LEX.subjects).filter((k) => ['flyer', 'walker', 'swimmer', 'serpent', 'swarm', 'giant', 'humanoid'].indexOf(LEX.subjects[k].arch) >= 0);

  // kid safety: blocked words are never echoed back (see lexicon.js `blocked`)
  const BLOCKED = Object.create(null);
  for (const w of LEX.blocked || []) BLOCKED[w] = 1;
  const BLOCKED_PREFIX = LEX.blockedPrefixes || [];
  const BLOCKED_PHRASES = (LEX.blockedPhrases || []).map((p) => p.split(' '));
  const SAFE_NAMES = ['Mystery Move', 'Secret Technique', 'Super Secret Move', 'Mystery Mash', 'Banana Mystery Move', 'Unknown Power'];
  function isBlockedWord(t) {
    if (BLOCKED[t] || (t.length > 3 && t[t.length - 1] === 's' && BLOCKED[t.slice(0, -1)])) return true;
    for (const s of stems(t)) if (BLOCKED[s]) return true;
    for (const p of BLOCKED_PREFIX) if (t.indexOf(p) === 0) return true;
    return false;
  }

  const NUMBER_WORDS = { a: 1, an: 1, one: 1, two: 2, double: 2, twin: 2, pair: 2, three: 3, triple: 3, four: 4, five: 5, six: 6,
    seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12, twenty: 20, fifty: 50, hundred: 100, hundreds: 100,
    thousand: 1000, thousands: 1000, million: 1e6, millions: 1e6, billion: 1e9, billions: 1e9, trillion: 1e12, infinite: 1e15, infinity: 1e15 };

  const stemCache = Object.create(null);
  function stemsOf(w) { return stemCache[w] || (stemCache[w] = stems(w)); }
  function lookupWord(w) {
    for (const s of stemsOf(w)) if (single[s]) return { hits: single[s], via: s === w ? 'exact' : 'stem' };
    // stretched words: "kamehamehaaaa", "punnnch", "biiiig"
    if (/(.)\1\1/.test(w)) {
      for (const v of [w.replace(/(.)\1{2,}/g, '$1'), w.replace(/(.)\1{2,}/g, '$1$1')]) {
        for (const s of stems(v)) if (single[s]) return { hits: single[s], via: 'stretch' };
      }
    }
    return null;
  }
  const fuzzyCache = Object.create(null);
  let fuzzyCacheSize = 0;
  function fuzzyWord(w) {
    if (w in fuzzyCache) return fuzzyCache[w];
    let best = null, bestD = 9;
    if (w.length >= 5 && w.length <= 24 && /^[a-z]+$/.test(w)) {
      const max = w.length >= 8 ? 2 : 1;
      const keys = [w].concat(deletions(w));
      if (max === 2) for (const d of keys.slice(1)) for (const d2 of deletions(d)) if (keys.indexOf(d2) < 0) keys.push(d2);
      for (const k of keys) {
        const cands = delIdx[k];
        if (!cands) continue;
        for (const v of cands) {
          if (Math.abs(v.length - w.length) > max) continue;
          if (w.length === 5 && v[0] !== w[0]) continue;
          const d = lev(w, v, max) + (v[0] === w[0] ? 0 : 0.5) + Math.abs(v.length - w.length) * 0.01;
          if (d < bestD || (d === bestD && v < best)) { bestD = d; best = v; }
        }
      }
      if (bestD > max) best = null;
    }
    const res = best ? { hits: single[best], via: 'fuzzy:' + best } : null;
    if (fuzzyCacheSize > 20000) { for (const k in fuzzyCache) delete fuzzyCache[k]; fuzzyCacheSize = 0; }
    fuzzyCache[w] = res; fuzzyCacheSize++;
    return res;
  }

  const LENDS = { beam: 1, ground: 1, area: 1, rain: 1, vortex: 1, wave: 1, summon: 1, throw: 1, charge: 1 };
  const PRONOUN = { him: 1, her: 1, them: 1, it: 1, em: 1, me: 1, you: 1, his: 1, their: 1, its: 1, my: 1, your: 1, everyone: 1, everybody: 1 };
  const NOT_POSS = { it: 1, that: 1, he: 1, she: 1, what: 1, there: 1, here: 1, who: 1, where: 1, how: 1, let: 1, when: 1, why: 1 };
  // Returns { toks, poss } — poss[i] is true when the word was written "X's" (my brother's homework).
  function tokenizeFull(text) {
    let s = String(text || '');
    if (/[^\x00-\x7f]/.test(s)) s = s.replace(/️/g, '').replace(EMOJI_RE, (m) => ' ' + EMOJI[m] + ' ');
    s = s.toLowerCase().replace(/([a-z]+)[’']s\b/g, (m, w) => (NOT_POSS[w] ? w + 's' : w + ' __poss ')).replace(/[’']/g, '')
      .replace(/[^a-z0-9_\s-]/g, ' ').replace(/-/g, ' ');
    const raw = s.split(/\s+/).filter(Boolean);
    const toks = [], poss = [];
    for (const t of raw) {
      if (t === '__poss') { if (toks.length) poss[toks.length - 1] = true; continue; }
      if (t.indexOf('_') >= 0) { const c = t.replace(/_/g, ''); if (c) { toks.push(c); poss.push(false); } continue; }
      toks.push(t); poss.push(false);
      if (toks.length >= 40) break;
    }
    return { toks, poss };
  }
  function tokenize(text) { return tokenizeFull(text).toks; }

  // ---------- the reader ----------
  function interpret(text, opts) {
    opts = opts || {};
    const raw = String(text == null ? '' : text).slice(0, 140);
    const tk = tokenizeFull(raw);
    const toks = tk.toks;
    const seed = hash(raw.toLowerCase().trim() || 'nothing');
    const found = { elements: [], forms: [], subjects: [], sizes: [], counts: [], speeds: [], origins: [], effects: [], intensity: [], verbs: [], targets: [] };
    const understood = [];
    const unknown = [];
    const wordCats = Object.create(null); // matched word -> categories it hit
    let numberCount = 0;

    // kid safety first: mark blocked words / phrases so they are never matched or echoed
    const bad = new Array(toks.length).fill(false);
    let blocked = false;
    for (let i = 0; i < toks.length; i++) if (isBlockedWord(toks[i])) { bad[i] = true; blocked = true; }
    for (const p of BLOCKED_PHRASES) {
      for (let i = 0; i + p.length <= toks.length; i++) {
        let ok = true;
        for (let k = 0; k < p.length && ok; k++) ok = /^\d+$/.test(p[k]) ? toks[i + k] === p[k] : toks[i + k].indexOf(p[k]) === 0;
        if (ok) { for (let k = 0; k < p.length; k++) bad[i + k] = true; blocked = true; }
      }
    }

    function push(entry, word, idx, how) {
      if (entry.cat === 'fillers') return;
      const list = found[entry.cat];
      if (!list) return;
      (wordCats[word] || (wordCats[word] = [])).push(entry.cat);
      if (!list.some((x) => x.key === entry.key)) {
        list.push({ key: entry.key, data: entry.data, word, idx, poss: !!tk.poss[idx], fuzzy: how === 'fuzzy', donated: how === 'part',
          plural: entry.cat === 'subjects' && how === 'stem' && /[^s]s$/.test(toks[idx] || '') });
      }
      if (understood.indexOf(word) < 0) understood.push(word);
    }
    // the words inside a matched phrase still lend their element / status effect / creature
    // ("FIRE tornado", "SHRINK ray", "DRAGON breath", "drop the MOON")
    function donate(p, from, to) {
      const cats = {};
      for (const e of p.entries) cats[e.cat] = 1;
      if (cats.subjects) return;
      // only shapes that can be "made of" a creature lend it: DRAGON breath, ZOMBIE hands, drop the MOON (not NINJA star)
      const lends = p.entries.some((e) => e.cat === 'forms' && LENDS[e.data.delivery]);
      // a named special move's own name doesn't make it bigger or faster ("RAPID knife hands", "GIANT hand from the sky")
      const named = p.entries.some((e) => e.cat === 'forms' && e.data.pri);
      for (let k = from; k <= to; k++) {
        const t = toks[k];
        if (PRONOUN[t] || t.length <= 2 || (LEX.stopwords && LEX.stopwords[t])) continue;
        const hit = lookupWord(t);
        if (!hit) continue;
        for (const e of hit.hits) {
          if (e.cat === 'elements' || e.cat === 'effects' || (!named && (e.cat === 'sizes' || e.cat === 'speeds')) || (e.cat === 'subjects' && lends)) push(e, t, k, 'part');
        }
      }
    }
    // "FIREball", "ICEberg wall", "THUNDERbolt": a known element word glued to the front/back of a move word
    const compoundCache = Object.create(null);
    function compoundElement(w) {
      if (w in compoundCache) return compoundCache[w];
      let res = null;
      for (let n = 3; n <= w.length - 3 && !res; n++) {
        for (const part of [w.slice(0, n), w.slice(w.length - n)]) {
          const hs = single[part];
          const e = hs && hs.find((x) => x.cat === 'elements' && !x.data.colorOnly);
          if (e) { res = e; break; }
        }
      }
      compoundCache[w] = res;
      return res;
    }

    for (let i = 0; i < toks.length;) {
      if (bad[i]) { i++; continue; }
      // multi-word phrases first (longest first). Object pronouns inside a phrase may be skipped:
      // "push HIM away" = "push away", "send THEM flying" = "send flying".
      let bestP = null, bestEnd = -1;
      for (const first of stemsOf(toks[i])) {
        const list = phraseIdx[first];
        if (!list) continue;
        for (const p of list) {
          const n = p.words.length;
          if (bestP && n <= bestP.words.length) break;
          let j = i + 1, ok = true, skips = 0;
          for (let k = 1; k < n; k++) {
            while (j < toks.length && toks[j] !== p.words[k] && PRONOUN[toks[j]] && skips < 2 && !bad[j]) { j++; skips++; }
            if (j >= toks.length) { ok = false; break; }
            const t = toks[j], pw = p.words[k];
            if (bad[j] || (t !== pw && stemsOf(t).indexOf(pw) < 0)) { ok = false; break; }
            j++;
          }
          if (ok) { bestP = p; bestEnd = j - 1; break; }
        }
      }
      if (bestP) {
        const word = bestP.words.join(' ');
        for (const e of bestP.entries) push(e, word, bestEnd);
        donate(bestP, i, bestEnd);
        i = bestEnd + 1;
        continue;
      }
      const w = toks[i];
      const idx = i;
      i++;
      if (/^\d+$/.test(w)) { numberCount = Math.max(numberCount, Math.min(1e15, parseInt(w.slice(0, 16), 10))); understood.push(w); continue; }
      if (w in NUMBER_WORDS && w !== 'a' && w !== 'an') { numberCount = Math.max(numberCount, NUMBER_WORDS[w]); understood.push(w); continue; }
      if (w === 'not' || w === 'dont' || w === 'no' || w === 'never' || w === 'anti') continue; // flavour; the move still happens
      if (LEX.stopwords && LEX.stopwords[w]) continue;
      if (w.length <= 2) { if (single[w]) for (const e of single[w]) push(e, w, idx, 'exact'); continue; } // "c4", "ki", "op"
      const hit = lookupWord(w) || fuzzyWord(w);
      if (hit) {
        const how = hit.via.indexOf('fuzzy') === 0 ? 'fuzzy' : hit.via;
        for (const e of hit.hits) push(e, w, idx, how);
        if (!hit.hits.some((e) => e.cat === 'elements') && hit.hits.some((e) => e.cat === 'forms')) {
          const ce = compoundElement(w);
          if (ce) push(ce, w, idx, 'part');
        }
      } else unknown.push(w.slice(0, 24));
    }
    // words read exactly beat typo guesses; words typed outright beat words borrowed from inside a phrase
    for (const c in found) {
      const l = found[c];
      if (l.length < 2) continue;
      const rank = (x) => (x.fuzzy ? 2 : x.donated ? 1 : 0);
      const sorted = l.map((x, n) => ({ x, n })).sort((a, b) => (rank(a.x) - rank(b.x)) || (a.n - b.n)).map((o) => o.x);
      for (let n = 0; n < l.length; n++) l[n] = sorted[n];
    }

    return build(raw, seed, found, understood, unknown, numberCount, opts, wordCats, blocked);
  }

  function build(raw, seed, f, understood, unknown, numberCount, opts, wordCats, blocked) {
    const h = (salt) => hash(seed + ':' + salt);
    wordCats = wordCats || {};
    const otherCats = (word) => (wordCats[word] || []).filter((c) => c !== 'subjects');
    const verb = f.verbs.find((v) => v.data.form === 'transform') || f.verbs.find((v) => v.data.form || v.data.delivery) || f.verbs[0] || null;
    const becoming = !!(verb && verb.data.form === 'transform') || f.forms.some((x) => x.key === 'transform');

    // ---- subject: the creature/object the move is made of ----
    // Prefer a word that is ONLY a subject ("giant chicken ARMY": chicken, not army), and never the owner in
    // "my brother's homework" (homework).
    const subs = f.subjects;
    const pureSub = (x) => otherCats(x.word).length === 0;
    let subject = subs.find((x) => !x.poss && pureSub(x)) || subs.find((x) => !x.poss) || subs[0] || null;
    let lostSubject = null; // a subject word that turned out to be a move word; it still lends its element

    // ---- form: the shape of the move ----
    let forms = f.forms.slice();
    if (subject) {
      const slot = forms.find((x) => x.data.subjectSlot && x.word !== subject.word);
      const same = forms.filter((x) => x.word === subject.word);
      if (same.length && (slot || becoming)) forms = forms.filter((x) => x.word !== subject.word); // "throw a duck": duck is the thing thrown
      else if (same.length && !same.some((x) => x.data.subjectSlot)) { lostSubject = subject; subject = null; } // "duck!": a dodge
    }
    if (subject && !becoming && otherCats(subject.word).length) {
      // a word that is also a modifier/target ("ROCK punch", "punch my BROTHER") is not the move's subject when another shape was named
      const shaped = forms.find((x) => !x.data.subjectSlot && x.word !== subject.word);
      if (shaped) { lostSubject = subject; subject = subs.find((x) => x !== lostSubject && !x.poss && pureSub(x)) || null; }
    }

    let form = forms[0] || null;
    if (forms.length > 1) {
      const notAtk = (x) => x.data.role && x.data.role !== 'attack';
      const def = forms.find((x) => notAtk(x) && x.data.pri) || forms.find(notAtk);
      const atk = forms.filter((x) => (x.data.role || 'attack') === 'attack');
      const slot = subject && atk.find((x) => x.data.subjectSlot);
      const priAtk = atk.find((x) => x.data.pri);
      const lastAtk = atk.reduce((a, b) => (b.idx > a.idx ? b : a), atk[0] || def);
      if (def && verb && verb.data.role && verb.data.role !== 'attack') form = def;
      else if (def && !atk.length) form = def;
      // both a defence and an attack: the one named last is the head word ("bubble BEAM", "spiked SHIELD")
      else if (def && def.data.role === 'defend' && def.idx > lastAtk.idx && !(verb && verb.data.role === 'attack')) form = def;
      // a named special move beats a generic shape word ("summon an ARMY OF SKELETONS", "fire DRAGON FIST punch")
      else if (priAtk) form = priAtk;
      else if (slot) form = slot;
      else form = atk.slice().sort((a, b) => (b.data.power || 0) - (a.data.power || 0))[0] || form;
    }
    // summon / throw / crash need a thing to summon, throw or crash: without one, use the other shape or the element's own
    if (form && !subject && form.data.subjectSlot && form.key !== 'rain' && form.key !== 'transform') {
      const other = forms.filter((x) => x !== form && !x.data.subjectSlot);
      const hasEl = f.elements.some((x) => !x.data.colorOnly);
      if (other.length) form = other.slice().sort((a, b) => (b.data.power || 0) - (a.data.power || 0))[0];
      else if (form.key === 'summon' && !hasEl && !f.effects.length) {
        // "summon a mariachi band": we don't know a mariachi band, so something from the letters answers the call
        subject = { key: pick(LIVING, h('s')), word: '', idx: -1 };
        subject.data = LEX.subjects[subject.key];
      } else form = null;
    }
    // a verb can imply a form ("freeze him" -> ice trap, "teleport behind" -> teleport); "fly a jet" is a ride, not a dodge
    if (!form && verb && verb.data.form && LEX.forms[verb.data.form] && !(subject && verb.key === 'flyv')) form = { key: verb.data.form, data: LEX.forms[verb.data.form] };
    // only a status / power word ("confuse him", "dance", "sigma", "i win"): its usual shape
    if (!form && !subject) {
      const elOnly = f.elements.some((x) => !x.data.colorOnly);
      const hint = elOnly ? null : (f.effects.find((x) => x.data.form) || (!verb && f.intensity.find((x) => x.data.form)));
      if (hint && LEX.forms[hint.data.form]) form = { key: hint.data.form, data: LEX.forms[hint.data.form] };
      else if (verb && verb.data.fallbackForm && !elOnly) form = { key: verb.data.fallbackForm, data: LEX.forms[verb.data.fallbackForm] };
    }

    // a creature borrowed from inside a special move's own name ("army of SKELETONS", "WOLF pack") is not its subject: the move draws its own
    if (form && form.data.pri && subject && subject.donated) subject = null;

    // ---- element ----
    let element = f.elements.find((x) => !x.data.colorOnly) || null;
    const elFrom = (k) => (k && LEX.elements[k] ? { key: k, data: LEX.elements[k] } : null);
    // a named special move keeps its own element over one borrowed from inside its name ("SPIRIT bomb" is energy, not ghost)
    const own = form && form.data.pri && form.data.element ? elFrom(form.data.element) : null;
    if (own && element && f.elements.every((x) => x.donated || x.data.colorOnly)) element = own;
    if (!element && subject && !(own && subject.donated)) element = elFrom(subject.data.element);
    if (!element && lostSubject) element = elFrom(lostSubject.data.element);
    if (!element && form) element = elFrom(form.data.element);
    if (!element && verb) element = elFrom(verb.data.element);
    if (!element) { const fx = f.effects.find((x) => x.data.element); if (fx) element = elFrom(fx.data.element); }
    if (!element && f.elements.length) element = f.elements[0]; // only a colour word: still use it

    // Subject with no form: decide from the verb / archetype.
    let delivery = null, role = null, formKey = form ? form.key : null;
    if (subject) {
      const arch = subject.data.arch || 'object';
      const vDel = verb && verb.data.delivery;
      if (becoming) formKey = 'transform';
      else if (!form || (form && form.data.subjectSlot)) {
        if (form && form.data.subjectSlot) formKey = form.key;
        else if (vDel === 'throw' || vDel === 'rain') formKey = vDel === 'rain' ? 'rain' : 'throw';
        else if (arch === 'object' || arch === 'food' || arch === 'vehicle' || arch === 'building' || arch === 'planet') formKey = arch === 'planet' ? 'meteor' : (arch === 'vehicle' ? 'charge' : arch === 'building' ? 'rain' : 'throw');
        else formKey = 'summon';
      }
    } else if (form && form.key === 'transform' && !becoming) formKey = 'transform';

    // Nothing recognised at all -> deterministic guess from the letters (never refuse).
    let mystery = false;
    if (!formKey && !element && understood.length) {
      // only modifiers ("giant", "sneak attack", "from the sky"): a plain hit, made bigger/faster/...
      formKey = 'punch';
    }
    if (!formKey && !element) {
      mystery = true;
      const ekeys = Object.keys(LEX.elements).filter((k) => !LEX.elements[k].colorOnly);
      const fkeys = Object.keys(LEX.forms).filter((k) => (LEX.forms[k].role || 'attack') === 'attack' && !LEX.forms[k].subjectSlot && LEX.forms[k].delivery !== 'melee' && !LEX.forms[k].pri); // (named specials stay out, so old guesses don't change)
      element = { key: pick(ekeys, h('e')), data: null };
      element.data = LEX.elements[element.key];
      formKey = pick(fkeys, h('f'));
    }
    if (!element || element.data.colorOnly) {
      const fd0 = LEX.forms[formKey] || {};
      const ek = fd0.element || (fd0.delivery === 'melee' ? 'force' : (formKey ? pick(['force', 'energy', 'force', 'light'], h('e2')) : null));
      // (a colour word alone still tints the move: see colours below)
      element = ek ? { key: ek, data: LEX.elements[ek] || LEX.elements.force } : { key: 'energy', data: LEX.elements.energy };
    }
    if (!formKey) formKey = (element.data && element.data.defaultForm) || 'orb';
    if (!LEX.forms[formKey]) formKey = 'orb';
    // ---- defence intent: protecting yourself turns whatever you named into a defence made of it ----
    const dk = defenceForm(raw.toLowerCase(), formKey, subject || lostSubject, element);
    if (dk) { formKey = dk; if (dk === 'guardian' && !subject) subject = lostSubject; }
    const fd = LEX.forms[formKey];
    role = (verb && verb.data.role && !form && !subject) ? verb.data.role : (fd.role || 'attack');
    if (formKey === 'transform') role = 'buff';
    if (dk) role = fd.role || 'defend';
    delivery = fd.delivery || 'projectile';

    // ---- modifiers ----
    let size = 1;
    for (const s of f.sizes) size *= s.data.mult || 1;
    size = clamp(size, 0.35, 4);
    let count = 1;
    for (const c of f.counts) count = Math.max(count, c.data.count || 1);
    if (numberCount > 1) count = Math.max(count, numberCount);
    if (subject && subject.plural && count < 3 && (formKey === 'summon' || formKey === 'throw' || formKey === 'rain')) count = 3; // "summon wolves" = a few wolves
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
    // defences come up fast so you can react to a big move you see coming
    const charge = role === 'defend'
      ? +(clamp((fd.charge != null ? fd.charge : 0.12) + power * 0.025 / speed, 0.05, 0.4)).toFixed(2)
      : +(clamp((fd.charge != null ? fd.charge : 0.4) + power * 0.11 / speed, 0.15, 2.4)).toFixed(2);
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
    const name = blocked ? SAFE_NAMES[h('n') % SAFE_NAMES.length] : makeName(raw, f, element, formKey, subject, size, shownCount, mystery);

    return {
      v: 1, text: blocked ? name : raw, name, seed,
      role, delivery, form: formKey, element: element.key,
      particle: ed.particle || 'spark', colors,
      subject: subject ? { key: subject.key, emoji: subject.data.emoji || '❓', arch: subject.data.arch || 'object', label: subject.key.replace(/_/g, ' ') } : null,
      size: +size.toFixed(2), count: shownCount, realCount: count, speed: +speed.toFixed(2), origin,
      effects, power, cosmic, charge, cost, travel, damage, heal, block, duration,
      reflect: fd.reflect ? 0.6 : 0, evade: !!fd.evade, counter: !!fd.counter, counters: ed.counters || [],
      understood: understood.slice(0, 12), unknown: unknown.slice(0, 6), mystery,
    };
  }

  // Defence intent. Returns a defence form key, or null to leave the move as it is.
  //   "counter punch", "catch it and throw it back", "dodge and punch back" -> counter
  //   "eat the black hole", "freeze the attack", "cancel his move"           -> absorb
  //   "block with a frying pan", "summon sharks to protect me"                -> guardian (the thing takes the hit)
  //   "wrap myself in vines", "raise a mountain in front of me"               -> wall made of it
  const COUNTER_RE = /\b(counter|counters|countering|counterattack|parry|parries|riposte|(punch|hit|kick|strike|smack|slap|fight|slash|throw|send|toss|bounce)(es|s|ing)? (it |that |him |her |them |em |this )?back|catch(es|ing)?\b|(dodge|duck|block|parry|jump|sidestep)s? and (then )?(punch|kick|hit|strike|slash|smack|counter|uppercut|attack))\b/;
  const ABSORB_RE = /\b(eat|eats|swallow|swallows|drink|drinks|devour|devours|absorb|absorbs|freeze|freezes|cancel|cancels|stop|stops|erase|erases|delete|deletes|nullify|nullifies|suck up|sucks up|vacuum up|break|breaks|destroy|destroys|pop|pops|cut|cuts|slice|slices) (the |that |his |her |their |this |its |your |an |a )?(incoming )?(attack|move|hit|black ?hole|fireball|beam|laser|blast|spell|bullet|bullets|missile|missiles|projectile|meteor|tornado|wave|punch|it)\b/;
  const PROTECT_RE = /\b(protect|protects|protecting|protection|block|blocks|blocking|guard|guards|guarding|defend|defends|defending|shield me|shields me|save me|saves me|hide|hides|hiding|take cover|cover me|covers me|in front of me|myself|around me|take the hit|takes the hit|tank|tanks|blocker|safe)\b/;
  const SOLID_WALL = ['pillar', 'quake', 'vines', 'wave', 'rain', 'meteor', 'tornado', 'storm', 'explosion', 'cage'];
  function defenceForm(text, formKey, subject, element) {
    const cur = LEX.forms[formKey] || {};
    const role = cur.role || 'attack';
    if (role === 'heal' || /\bheal|potion|medkit|bandage|regenerat/.test(text)) return null;
    if (COUNTER_RE.test(text)) return 'counter';
    // "hide behind a cow", "shield myself with a car": the thing you named does the blocking
    if (role === 'defend' && subject && subject.data && ['wall', 'shield', 'dome'].indexOf(formKey) >= 0) return 'guardian';
    if (role === 'defend') return null;                   // already a defence: keep the one they named
    if (ABSORB_RE.test(text)) return 'absorb';
    if (role === 'buff' || formKey === 'transform' || formKey === 'powerup' || formKey === 'grow') return null; // "become a turtle" stays a transform
    if (!PROTECT_RE.test(text)) return null;
    if (subject && subject.data) return 'guardian';
    if (SOLID_WALL.indexOf(formKey) >= 0) return 'wall';
    return element && element.key === 'force' && cur.delivery === 'melee' ? 'shield' : (cur.delivery === 'ground' ? 'wall' : 'shield');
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
    const words = Object.keys(single).length;
    return { words, phrases: phraseCount, total: words + phraseCount, subjects: counts.subjects, categories: counts };
  }

  return { interpret, matchup, stats, hash, tokenize, _stems: stems };
});
