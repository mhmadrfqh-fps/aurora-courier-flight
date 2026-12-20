# Aurora Courier

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
![rank](https://make.fun/badge/best-flight-game-20261220-1200/mhmadrfqh-fps/aurora-courier-flight/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261220-1200/mhmadrfqh-fps/aurora-courier-flight/reward.svg)

An island mail-run flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).
Take off from Port Lumen at dusk, thread three glowing gates over the
archipelago, drop the mail by parachute over Tallow Isle, and land at
Aurora Head before the aurora fades — watching fuel, hull, wind and the
stall the whole way. Six legs, each a different job, so a sortie is a
chain of decisions: throttle discipline on the long northern legs, a
refuel stop that costs points, a rough-field arrival that costs hull.

## Play

Serve `game/` with any static server and open `index.html` in desktop
Chrome. No build step, no network requests, no libraries — plain canvas
and ES modules split by job: `world.js` (archipelago and mail route),
`flight.js` (flight model), `render.js` (chase-camera scene), `hud.js`
(cockpit instruments), `audio.js` (procedural engine and wind),
`main.js` (sortie loop and missions).

- Shift / Ctrl — throttle · S/W or ↑/↓ — pitch · A/D or ←/→ — bank
- Mouse drag — stick · Space — drop the mail · L — refuel & repair
- P — pause · R — restart the sortie

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the vendored
make.fun library. Locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Session usage

| model | input tokens | output tokens |
|---|---|---|
| muse-spark-1.3 | (recorded in the submission bundle) | (recorded in the submission bundle) |

Built in one Muse session for this bounty; the transcript bundle
carries the measured usage rows.
