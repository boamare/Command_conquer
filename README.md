# Saltfront

An original real-time strategy game for Android tablets: gather saltbloom, raise a base, train an army and
destroy every rival yard. It is in the tradition of 1990s base-building strategy games, with its own world,
units, art, maps and sound. The artwork is rendered from the 3D models in `art/`; the sound is synthesised in code.

## Install
Copy `dist/saltfront.apk` to the tablet, open it, and allow installs from that app when Android asks.
Needs Android 7.0 or newer with an up-to-date Android System WebView. Works offline; it has no internet permission.

## Layout
- `game/` - the game (plain JavaScript and canvas). `game/index.html` also runs in a desktop browser.
  `data.js` holds all unit and structure numbers, so it is the place to tune balance.
- `art/` - 3D source models (three.js) and the renderer that turns them into `game/sprites/`. To change the art, run
  `npm install` in `art/`, then `node art/render.js [name ...]` and `node android/icon.js`. three.js is not shipped in the app.
- `android/` - fullscreen WebView host and `build.sh`, which produces `dist/saltfront.apk`.
- `tests/run.sh` - headless simulation checks, including full computer-versus-computer matches.
- `tests/ui.test.js` - touch-input run of the real page (needs Playwright).

## Signing
`build.sh` signs with `~/.saltfront/debug.keystore`, creating it if missing. Android only installs an update over
an existing copy when both use the same key. Point `SALTFRONT_KEYSTORE` and `SALTFRONT_KEYPASS` at your own key to keep one.
