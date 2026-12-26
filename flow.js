// What the published game does, played by two pretend players: a private room with a code, a match starts, a spell, leave.
// Part of the tests, and played against the live server after every deploy: node flow.js wss://tower-of-anything-server.fly.dev/
const { player, live, assert } = require('./kit/try');

async function flow(url) {
  const a = await player(url), b = await player(url);
  a.say({ type: 'hello', name: 'Typed', mode: 'create' });
  const { code } = await a.next((m) => m.type === 'waiting'); assert.match(code, /^[A-Z]{4}$/);
  b.say({ type: 'hello', mode: 'join', code: 'AAAA' }); assert.equal((await b.next((m) => m.type === 'error')).message, 'No room with that code.');
  b.say({ type: 'hello', mode: 'join', code: code.toLowerCase() });
  const [ma, mb] = await Promise.all([a, b].map((p) => p.next((m) => m.type === 'match')));
  assert.deepEqual([ma.you, mb.you, ma.bestOf], [0, 1, 5]); for (const n of ma.names) assert.match(n, /^Guest-\d{4}$/);
  for (const p of [a, b]) { assert.equal((await p.next((m) => m.type === 'round')).round, 1); await p.next((m) => m.type === 'snap'); }
  a.say({ type: 'move', text: 'fireball' });
  a.ws.close(); assert.equal((await b.next((m) => m.type === 'opponent-left')).winner, 1);
  b.ws.close(); await b.closed();
}

module.exports = { flow };
if (require.main === module) live(flow);
