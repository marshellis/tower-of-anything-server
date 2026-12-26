// The tests every room server has. The game's own rules are in server.test.js.
const { standardTests, player } = require('../kit/try');
const { flow } = require('../flow');

// The name this player's opponent is shown.
standardTests({
  room: 'tower-of-anything', guest: /^Guest-\d{4}$/, flow, tooBig: 20000,
  hello: async (p) => {
    p.say({ type: 'hello', mode: 'create' }); const { code } = await p.next((m) => m.type === 'waiting');
    const o = await player(p.ws.url.split('?')[0]); o.say({ type: 'hello', mode: 'join', code });
    const { names } = await o.next((m) => m.type === 'match'); o.ws.close(); await o.closed(); return names[0];
  },
});
