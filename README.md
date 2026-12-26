# tower-of-anything-server

Online room server for **Tower of Anything** (games.marshellis.com/arcade/tower-of-anything). Two players type any
text; the shared move reader turns it into a move; the shared rules (`game/combat.js`) run the duel. **The server is
the referee**: it runs combat.js for every room at 20 Hz and sends the events; the browsers only draw.

Plain Node 22 + `ws`. Rooms live in memory on ONE Fly machine (`tower-of-anything-server`, region iad, sleeps when
idle). `GET /health` -> `{"ok":true}`, `GET /` -> `{ok, rooms, players}`.

## Files
- `server.js` - matchmaking, private rooms, the round/match loop, the bot fill.
- `kit/` - the game pass and what all room servers share, from `marshellis/room-kit`. Change it there.
- `game/` - copies of `interpreter.js`, `lexicon.js`, `combat.js` from `game-generator/site/public/arcade/tower-of-anything/`
  (the source of truth). Re-copy with `scripts/sync-game.sh <path to that folder>`, run the tests, commit, push.
  Server and clients must run the same version or they can disagree about a move.

## Protocol
Connect to `wss://tower-of-anything-server.fly.dev/?pass=<token>` (pass from `mg.getPass('tower-of-anything')`;
without one you play as a guest). JSON messages, max 2 KB each.

Client -> server
- `{type:'hello', name, mode:'quick'|'create'|'join', code?}` - quick = matchmaking queue; create = private room (you
  get a 4-letter code); join = join by code. With a valid pass your name is the pass name; otherwise "Guest-1234" (`name` is ignored).
- `{type:'move', text}` - (the opponent is told only the words the game knows, `safe-words.js`) up to 140 characters, max 3 per second (extras are dropped), ignored when no round is running.
  Moves sent during the 3 s countdown queue up (a later one replaces an earlier one).
- `{type:'renew', pass}` (answered with `{type:'renewed', exp}`), `{type:'rematch'}` (both must), `{type:'leave'}`.

Server -> client
- `{type:'waiting', mode, code?, queue?}`
- `{type:'match', you:0|1, names:[a,b], bestOf:5, score:[0,0]}`
- `{type:'round', floor, round, startIn:3, score}` - round N is fought on floor N; first to 3 round wins.
- `{type:'ev', events:[...]}` - combat.js events of one tick (cast/release/defend/heal/buff/impact/dot/interrupt/
  defense-end/buff-end/ko), the same for both players. cast/release/impact carry the full recipe.
- `{type:'snap', s}` - `snapshot(duel)` about 10 times a second.
- `{type:'round-over', winner, score, nextFloor}` - the next round starts about 6 s later.
- `{type:'match-over', winner, score}` - then `rematch` (both) or `leave`.
- `{type:'opponent-left', winner, score}` - the remaining player wins; you can send `hello` again.
- `{type:'timeup'}` then close 4003 (pass ran out; do not reconnect without a fresh pass). `{type:'error', message}`.

Quick match: after 25 s alone in the queue you get **Tower Bot 🤖** (combat.js `botThink`, level 4 on floor 1, +1 per
floor). Close codes: 1013 server full (200 connections), 4001 pass required (only with `GAME_PASS_REQUIRED=1`), 4003 time up.

## Run and test
```
npm install
npm start                # PORT=8080
npm test                 # node --test: starts the server on a random port and plays it with ws clients
```
Env (tests only; production uses the defaults): `TICK_SCALE` (game seconds per real second, 1), `TICK_HZ` (20),
`BOT_WAIT_MS` (25000), `ROUND_GAP_MS` (6000), `MAX_CONNECTIONS` (200), `MAX_MESSAGE_BYTES` (2048).
Secrets: `GAME_PASS_SECRET` (Fly secret, same value as the site's), optional `GAME_PASS_REQUIRED=1`.

## Deploy
Merging to `main` tests, deploys to Fly when nobody is playing, and plays `flow.js` against the live server; if that fails the previous
version comes back. By hand: `node <room-kit>/bin/deploy.mjs <this checkout>`. Never a bare `flyctl deploy`.
`kit/` (the game pass and what all room servers share) comes from [marshellis/room-kit](https://github.com/marshellis/room-kit): change it there, not here.
The Dockerfile names what it copies: anything new that server.js requires must be added there.
