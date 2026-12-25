const test = require('node:test'), assert = require('node:assert/strict');
const { safeText, cast } = require('../safe-words'), Combat = require('../game/combat.js');
test('moves read as they were typed', () => {
  for (const s of ['giant flaming tornado', 'throw 100 arrows at them', 'ice dragon', 'punch', 'triple laser beam from the sky', 'shield']) assert.equal(safeText(s), s);
  assert.match(safeText('🔥🐉'), /^fire dragon$/);
});
test('names, places, numbers and other alphabets do not get through', () => {
  assert.doesNotMatch(safeText('my name is Zebulon Quimby from Springfield'), /zebulon|quimby|springfield/i);
  assert.doesNotMatch(safeText('call 555 123 4567 or 5551234567'), /123|4567|5551/);
  assert.equal((safeText('five five five one two three four').match(/five|one|two|three|four/g) || []).length, 1);
  assert.equal(safeText('z e b'), '…');
  assert.equal(safeText('Привет'), '');
  assert.doesNotMatch(safeText('add me zeb_quimby99 zebq@mail.example insta zebq'), /zeb|quimby|@|99/i);
});
test('nothing the players are told holds a hidden word, and the move is the same', () => {
  const said = 'zebulon throws a fire dragon', a = Combat.createDuel({ seed: 5 }), b = Combat.createDuel({ seed: 5 });
  const r = cast(Combat, a, 0, said), plain = Combat.cast(b, 0, said);
  assert.deepEqual([r.damage, r.element, r.form, r.cost], [plain.damage, plain.element, plain.form, plain.cost]);
  const out = [];
  for (let i = 0; i < 200; i++) { out.push(...Combat.tick(a, 0.05)); out.push(Combat.snapshot(a)); }
  assert.ok(out.some((e) => e.type === 'cast'));
  assert.ok(!/zebulon/i.test(JSON.stringify(out)));
  const only = cast(Combat, Combat.createDuel({ seed: 5 }), 1, 'Zebulon'); assert.deepEqual([only.text, only.name], ['…', 'Mystery Move']);
});
