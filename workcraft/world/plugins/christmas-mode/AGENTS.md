# Christmas Mode (`christmas-mode`) — Agent Guide

Seasonal winter mode plugin for Homecraft (`mode: "standard"`, `PLUGIN_API = 1`). Runs fully client-side with an on-demand bundled CC BY 3.0 Christmas soundtrack (`preload="none"`) and no backend service. Read this file before installing, configuring, customizing, or removing `christmas-mode` in a Homecraft site.

## 1. Preflight

- Target site must include `engine/plugins.js` and `engine/manifest.json` version `>= 0.3.0`.
- If the site is an older fork without `engine/plugins.js`, upgrade `engine/` first following `engine/UPDATING.md` (`npm run update`). Do not overwrite `world/`, `index.html`, `home.config.js`, or `tools/build.sh`.
- Review `world/layout.js` in the target site to decide whether automatic placement is sufficient or explicit coordinates fit the house and yard better.

## 2. Install

Run from the target Homecraft site root:

```sh
npx --yes github:terryHu7/homecraft-plugins add christmas-mode --json
```

Files install into `world/plugins/christmas-mode/`.

## 3. Configure `home.config.js`

Minimal zero-config setup (opens directly in Christmas mode with instant snow cover preserving automatic day/night, a glowing red top-right countdown toggle to exit/re-enter, warm-lit trees, snowman, Santa hats & built-in pet accessories when present, bundled *We Wish You a Merry Christmas* music unified with the native `#soundButton` switch, walk-friendly snowball throwing, and a Christmas-tree camera angle inside Photo Studio):

```js
plugins: ['christmas-mode'],
```

Custom layout coordinates and optional audio settings:

```js
plugins: [
  {
    id: 'christmas-mode',
    startActive: true,
    aurora: true,
    snowball: true,
    playbackRate: 0.95,
    trees: [
      { x: 15, z: 23.8, scale: 1.32, outdoor: true },
      { x: 7.2, z: 1.5, scale: 0.72, outdoor: false },
    ],
    snowman: { x: -6.5, z: 19.2, yaw: 0.35 },
  },
],
```

- Keep all placed trees and snowmen clear of `POOL`, `MAILBOX`, `SPAWN`, doorways, and the 3 m clear arrival lane in front of `PORTAL`.
- Do not modify `engine/` or `world/build.js` for standard installation.
- Keep site-specific private easter eggs (such as custom props) in site-local modules, not inside shared plugin files.

## 4. Common Follow-up Customizations

- **Wait for a click instead of opening in Christmas mode**: set `startActive: false` in `home.config.js`.
- **Replace soundtrack or adjust tempo**: set `tracks: ['assets/song1.mp3']` (or `{ title, artist?, src }[]`), optional `volume` (`0.05`–`1.0`), and `playbackRate` (`0.5`–`1.5`, pitch preserved).
- **Disable snowball throws or aurora**: pass `snowball: false` or `aurora: false`.
- **Seasonal turn-off**: set `enabled: false` on the `christmas-mode` entry in `home.config.js` to deactivate cleanly without deleting files.
- **Register custom snowball bonus targets or attached stars**: site code may access `__home.plugins.get('christmas-mode')?.addBonusTarget({ box, kind, onHit })` and `addAttachedStar(object, x, y, z, size)` after startup.

## 5. Verification

1. Start local preview (`python3 tools/serve.py`) and run `npm run check`.
2. Verify desktop (`1280×800`) and mobile (`390×844` and `430×932`) in each enabled language (`/?lang=en`, `/?lang=zh`):
   - `__home.plugins.status()` reports `{ id: 'christmas-mode', state: 'active' }`.
   - On load (`startActive: true`), full snow (`uSnow === 1.0`), Christmas trees, snowman, Santa hat, and the unified `#soundButton` active state are enabled; tapping the ground still walks normally, tapping a tree/snowman or clicking the snowball button throws a snowball, and clicking `#soundButton` mutes/unmutes both site sound and Christmas music together.
   - `#corner button[data-plugin="christmas-mode"][data-plugin-control="toggle"]` aligns flush with adjacent `#corner` buttons on desktop and mobile.
   - Clicking the toggle exits Christmas mode cleanly, stops playback, hides the snowball button, and restores the previous weather.
   - Zero console/page errors; draw calls `<= 60` and triangles `<= 200,000`.
3. Remind the user to commit and redeploy through their hosting setup.

## 6. Remove

```sh
npx --yes github:terryHu7/homecraft-plugins remove christmas-mode --json
```

Then remove `'christmas-mode'` (or `{ id: 'christmas-mode', ... }`) from `plugins` in `home.config.js`.
