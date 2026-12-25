// A move is typed text, and the opponent sees it, and may be a stranger. So only words this game knows are passed on; every other word becomes
// "…". That keeps "GIANT flaming tornado" and drops names, places, schools and handles. Numbers and single letters could spell out a phone
// number or a name, so one short number per move is all that gets through. The move itself still works exactly as typed.
const L = require('./game/lexicon.js');
const TI = require('./game/interpreter.js');

const NUMBERS = new Set('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion trillion double triple'.split(' '));
const known = new Set();
const add = (s) => { for (const w of String(s).toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9]+/)) if (w) known.add(w); };
for (const cat of ['elements', 'forms', 'subjects', 'sizes', 'counts', 'speeds', 'origins', 'effects', 'intensity', 'verbs', 'targets', 'fillers']) {
  for (const [key, v] of Object.entries(L[cat] || {})) { add(key); add(v.words || ''); add(v.adj || ''); add(v.title || ''); }
}
for (const w of Object.keys(L.stopwords)) add(w);
for (const w of Object.values(L.emojiWords)) add(w);

/** The text as the opponent may see it. */
function safeText(text) {
  const out = [];
  let numbers = 0;
  for (const t of TI.tokenize(text)) {
    const number = /\d/.test(t) || NUMBERS.has(t);
    const ok = number ? (NUMBERS.has(t) || /^\d{1,3}$/.test(t)) && ++numbers <= 1 : t.length === 1 ? /[aiu]/.test(t) : known.has(t) || TI._stems(t).some((s) => s.length > 1 && known.has(s));
    if (ok) out.push(t); else if (out[out.length - 1] !== '…') out.push('…');
  }
  return out.join(' ');
}

/** Combat.cast, with the words above in everything it will tell the players. */
function cast(Combat, duel, seat, text) {
  const recipe = Combat.cast(duel, seat, text);
  if (!recipe) return null;
  const safe = recipe.text === text || recipe.text === text.slice(0, 140) ? safeText(text) : recipe.text;   // a rude move already has a made-up text
  recipe.name = /[a-z]/.test(safe) || safe !== recipe.text ? (/[a-z]/i.test(safe) ? TI.interpret(safe).name : 'Mystery Move') : recipe.name;
  recipe.text = safe;
  recipe.unknown = [];                                             // the words it did not know: exactly the ones to keep back
  recipe.understood = (recipe.understood || []).map(safeText);
  duel.p[seat].lastText = safe;
  const told = duel.pending && duel.pending[duel.pending.length - 1];
  if (told && told.type === 'queued' && told.p === seat) { told.text = safe; told.name = recipe.name; }
  return recipe;
}
module.exports = { safeText, cast };
