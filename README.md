# Saltfront

An original real-time strategy game for Android tablets: gather saltbloom, raise a base, train an army and
destroy every rival yard. It is in the tradition of 1990s base-building strategy games, with its own world,
units, art, maps and sound. The artwork is rendered from the 3D models in `art/`; the sound is synthesised in code.

## Install
Copy `dist/saltfront.apk` to the tablet, open it, and allow installs from that app when Android asks.
Needs Android 7.0 or newer with an up-to-date Android System WebView. Solo play works offline; online matches need
an internet connection.

## Factions
| | Tidewardens | Kiln Company | Drift Guild |
|---|---|---|---|
| Strength | defence | tanks | aircraft |
| Look | pale concrete, painted steel, sheet-metal roofs | black iron, brick, glowing furnaces | aluminium, dark tarmac, jet engines |
| Trait | structures mend themselves; a third tower type (Mole) | vehicles mend themselves out of battle | builds two tiles farther out; sees farther |
| Only here | Longeye, Cairn, Mole | Slagger, Breaker, Leviathan | Glider, Kestrel, Nimbus |
| Special power | Tide Shield | Barrage | Air Strike |
| Weakness | plain tanks, few aircraft | slow, one light aircraft, no mender | fragile structures and vehicles |

Every faction fills the same roles (`role` in `game/data.js`) with its own structures and units; the rules and the computer
commander only know roles. `node tests/balance.js` lets computer commanders fight each other and prints win rates.

## Units, goldbloom and treasure
Every unit has a `job` (`SF.JOB` in `game/data.js`), shown as a coloured badge on its card, in the guide (Units in the menus) and above
it on the map. The guide's verdicts are computed from the damage table `SF.MUL`, so they cannot drift from the rules. A few goldbloom fields on
the mirror lines of the map are worth `SF.RICH` times as much salt, and hidden chests give `SF.CHEST` salt to whoever reaches them first.

A group sent somewhere lines up by `SF.ROW`: tanks and infantry on the tapped point, anti-air, support, snipers and artillery behind them
(`form` in `game/sim.js`). The four buttons above the commands select the whole army, crews, vehicles or aircraft (keys Q, W, E, R).

## Landscapes, special powers and levels
- Landscapes (`SF.LANDS`): Salt Flats, Frostlands (river with bridges), Ember Fields (rock walls with passes) and Old Harbour (ruined city). Every map is
  mirrored four ways. Hills give ground units range, sight and cover (`SF.HILL`); nothing can be built on hills and bridges.
- Special powers (`SF.POWER`) charge while a Signal Loft, Watchtower or Skywatch stands.
- Units gain ranks (`SF.RANKS`), structures can be upgraded to level 3 (`SF.LEVEL`).
- `game/report.js` draws the report after a match from samples the simulation takes every ten seconds.
- The announcer in `game/voice.js` is synthetic speech made with SVOX Pico (Apache 2.0) by `android/voice.sh`; the music is played live by `game/audio.js`.

## Wildlife and power
`SF.WILD` holds one animal per landscape and the trapper. Away from structures, trappers open fire on armed troops on the ground and herds charge them (`temper`, `bite`);
harvesters, base vehicles, spies and aircraft are left alone. Each pays a bounty. They live in `S.wild`, apart from everyone's units,
belong to owner -1 and never affect victory or statistics. Power plants supply little more than one opening needs, so power is a real constraint.

## Defence points and the characters of computer commanders
`owner.posts` holds up to three defence points (order `post`). `defend` sends the whole army there, every kind of unit shared out evenly (`Sim.defend`).

Every computer commander gets a character from `SF.STYLE` (`owner.ai.style`), never the same twice in a match: Aggressor, Fortress, Tycoon or Raider.
`PLAN` in `game/ai.js` lists what each one builds and when. The match menu shows who is who.

## Rally points, ruins and the dragon
Every player has up to three rally points in `owner.rally`: `i` crews on foot, `v` vehicles, `a` aircraft (`SF.sort` tells which one a unit uses). They hold for all
buildings of that player; harvesters and base vehicles ignore them. The buttons appear when a building that makes such troops is selected.

`SF.makeMap` scatters burnt-out houses and vehicles (`wrecks`, terrain 6), the same in all four corners and at least one free tile away from anything solid, so
no passage is ever closed. `f` marks the burning ones; those flames are only drawn.

The dragon is a match option (`dragon`, off by default; online the host decides). It lives in `S.wild` with its own rules in `Sim.stepDragon`; numbers are in
`SF.U.dragon` and `SF.DRAGON`, and its armour is the column `scale` in `SF.MUL`. Its fires are in `S.fires` and hurt everything on the ground.

## New maps and spies
`SF.wildMap` in `game/map.js` draws a new map from every seed: one of nine shapes (`SHAPE`), one of six symmetries (`TURN`), its own places for bases,
saltbloom, goldbloom, hills, ruins and treasure, and a name. Symmetry keeps it fair. Maps that cut somebody off, leave no room for a base or lack
goldbloom are drawn again. `SF.makeMap` still makes the familiar maps of the four landscapes (New map switched off).

Each faction has one spy (`spy: true` in `SF.U`, rules in `SF.SPY`). It enters an enemy structure (`stepSneak`), works inside (`stepInside`) and turns it
(`take`), unless armed crews of the owner stand beside it. `Sim.loot` lets a captured factory build the fighting units of its faction.

The dragon's nest (`S.nest`) is placed by `Sim.hide`: walkable, far from every base. `SF.DRAGON.nest` is the share of its time the dragon sleeps there; a spy with the order
`tame` takes it over (`stepNest`), and it becomes a unit of type `dragon`. Structures with the role `silo` (one per player) build a missile, `b.load` from 0 to 1; numbers are in
`SF.NUKE`, the flight is an entry in `S.powers`, the blast is `Sim.detonate`.

## Storms and replays
`SF.SKY` in `game/data.js` holds kinds, timing and effects of the storms; `stepSky` in `game/sim.js` runs them from the match's own random numbers,
so every device in an online match sees the same weather.

`Sim.log` keeps how a match began and every order given. `game/replay.js` works the match out again from that, exactly, and copies the state every
90 seconds to jump back quickly. The last eight matches stay in the browser's storage (`sf.reps`, `sf.rep.<id>`); older ones give way when it is full.
A replay only plays with the `SF.VERSION` it was recorded with, so raise that number whenever a change alters the simulation.

## Names, victory and high scores
A player's name is kept on the device, travels with the lobby messages (`SF.cleanName` filters whatever arrives) and stands in lobby, messages and report.
`SF.score` in `game/data.js` turns the figures of a victory into points. `game/score.js` draws the victory screen and the list.

`game/api/scores.js` is the only server code: a Vercel function that keeps the best 100 victories, at most ten per device, in a single private file in Vercel Blob
(store `saltfront-scores`, access through the environment variable `BLOB_READ_WRITE_TOKEN` that Vercel sets). It works the points out itself and refuses
impossible figures, but the battle runs on the player's device, so a determined cheat can still invent a plausible victory. A player can take their own entry out again on the title page. To remove others, edit or delete
`scores.json` in the store. The app calls the same service through https://saltfront.world.

The small map only shows while the player owns the structure with the role `loft` (Signal Loft, Watchtower, Skywatch).

## Website
`game/` is also the website, https://saltfront.world/ (also https://saltfront.vercel.app/; Vercel project `saltfront`, root directory `game`). Automatic
deployments are off in `game/vercel.json`, so a release is a deliberate production deployment. Browser and app players meet in
the same rooms; `#CODE` at the end of the address joins one directly. The title page (`game/home.js`, its moving pictures, ten in a shuffled order, in `game/hero.js`, rendered by `art/title-run.js`: story, factions, gallery with figures from `data.js`) links to `game/saltfront.apk`, a copy that
`android/build.sh` puts there; `sh tests/apk.test.sh` fails if it is older than the game. So: build, test, commit, then deploy.

Every release gets a new `SF.RELEASE` (`game/data.js`), a higher `versionCode` (`android/AndroidManifest.xml`) and an entry at the top of `game/changes.js`, the version log on the title page.
`build.sh` carries the version into the app and the name of the download; `tests/apk.test.sh` fails if one of them is missing.

## Online play
Two to four players choose Play online and enter the same code. Everyone picks a faction, player 1 picks the map and starts. Everyone needs the
same version (`SF.VERSION` in `game/data.js`).
There is no server of our own: messages go through the public MQTT relays listed at the top of `game/net.js`, which are
free test services without any guarantee. Messages are encrypted with a key derived from the code, so the relays see
only IP addresses and unreadable data. Where the networks allow it, players also link up directly (WebRTC); every message takes
all ways at once and the first copy counts. For that, players' devices learn each other's IP address, and the STUN servers in `SF.STUN` see it too.
Each device measures how early turns arrive: orders get more lead on a poor connection and less on a good one, and devices ease into step
instead of stopping. The match menu shows the kind of connection and its delay. Short or obvious codes can be guessed. Every device computes the whole match
(lockstep), so a modified app could reveal the map to a cheater. To use your own relay, change `SF.RELAYS`.

## Layout
- `game/` - the game (plain JavaScript and canvas). `game/index.html` also runs in a desktop browser.
  `data.js` holds all unit and structure numbers, so it is the place to tune balance.
- `art/` - 3D source models (three.js; `models.js` Tidewardens and nature, `factions.js` Kiln Company, `drift.js` Drift Guild, `lands.js` scenery of the other landscapes, `wild.js` animals and trapper, `ruins.js` burnt-out houses and vehicles and the dragon, `silo.js` missile, its three structures and the nest, `scenes.js` title pictures and gallery portraits in `game/pics/`) and the renderer that turns them into `game/sprites/`. To change the art, run
  `npm install` in `art/`, then `node art/render.js [name ...]` and `node android/icon.js`. three.js is not shipped in the app.
- `android/` - fullscreen WebView host and `build.sh`, which produces `dist/saltfront.apk`.
- `tests/run.sh` - headless simulation checks, including full computer-versus-computer matches.
- `tests/balance.js` - win rates between factions, for tuning.
- `tests/ui.test.js` - touch-input run of the real page (needs Playwright; `FAC=0|1|2` picks the faction).
- `tests/guide.test.js` - unit guide, badges, goldbloom and treasure in the real page.
- `tests/replay.test.js` - storms, exact playback and jumps; with a directory, the replay page.
- `tests/spy.test.js` - hundreds of new maps (fair, connected, no two alike) and the spies; with a directory, the page.
- `tests/scores.test.js` - high-score service against a make-believe store, small map, victory screen and list in the real page.
- `tests/home.test.js` - title page, gallery, touch scrolling, full screen and wildlife in the real page.
- `tests/more.test.js` - landscapes, special powers, upgrades, announcer and report in the real page.
- `tests/net.test.js`, `tests/online.test.js`, `tests/web.test.js` - online play and the website against a local relay; run `npm install` in `tests/` first.

## Licences
The headline font `game/fonts/stencil.woff2` is Big Shoulders Stencil, SIL Open Font License (`game/fonts/LICENSE.txt`).

## Signing
`build.sh` signs with `~/.saltfront/debug.keystore`, creating it if missing. Android only installs an update over
an existing copy when both use the same key. Point `SALTFRONT_KEYSTORE` and `SALTFRONT_KEYPASS` at your own key to keep one.
