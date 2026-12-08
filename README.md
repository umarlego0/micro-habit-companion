# Micro-Habit — Desk Companion (3D)

A zero-backend, zero-build-step productivity companion. Finish focus
sprints and daily rituals to grow a small creature and decorate its
isometric room — now rendered in real-time WebGL via Three.js, loaded
straight from a CDN with no `npm install` and no bundler.

## Run it

```bash
cd micro-habit-companion
python3 -m http.server 8080
# then open http://localhost:8080
```

A static server is required this time (not optional, as the old 2D
build's `file://` fallback was) — browsers block ES module `import`
statements from `file://` URLs, and `js/app.js`, `js/scene3d.js`, and
`js/assets3d.js` are all loaded as modules. Any static file server
works identically: `npx serve .`, VS Code "Live Server", GitHub Pages,
etc. There's nothing to build.

## What changed from the 2D build

The CSS/SVG isometric stage (`petEngine.js` + `roomEngine.js`) has
been replaced by a real WebGL scene. `state.js`, `timer.js`, and
`audio.js` are **untouched** — same `localStorage` key
(`mhc.save.v1`), same mutator methods, same drift-free timer, same
procedural Web Audio chimes/rain. Old saves load exactly as before.

### Architecture

```
micro-habit-companion/
├── index.html         # Fullscreen <canvas id="webgl-canvas">, with a glass
│                       #   HUD/dock/drawer/debug-panel floating on top
├── style.css          # Glassmorphic dark-indigo overlay panels
│                       #   (backdrop-filter blur) over the canvas
├── js/
│   ├── state.js       # UNCHANGED — StateStore, localStorage, daily reset,
│   │                   #   evolution ladder, economy, habits, settings
│   ├── timer.js       # UNCHANGED — drift-free FocusTimer (absolute endAt,
│   │                   #   not a decrementing counter)
│   ├── audio.js       # UNCHANGED — procedural Web Audio chimes + rain bed
│   ├── assets3d.js    # NEW — pure mesh-builder factory (ES module). Every
│   │                   #   builder (createCompanionMesh, createItemMesh,
│   │                   #   createFloorTile, createRoomShell,
│   │                   #   createRainParticles) returns a THREE.Group
│   │                   #   pivoted at y=0 (bottom-center), so swapping a
│   │                   #   builder's body for an imported .glb later is a
│   │                   #   one-function change — scene3d.js never needs to
│   │                   #   know whether it's holding primitives or a model.
│   ├── scene3d.js      # NEW — SceneEngine: WebGLRenderer, orthographic
│   │                   #   "isometric" camera + OrbitControls (rotate/zoom
│   │                   #   only, no pan, clamped angles so the room stays
│   │                   #   framed), the lighting rig (hemisphere + ambient +
│   │                   #   a warm point "lamp" light + a cool directional
│   │                   #   "moon" light), raycasting for both drag-and-drop
│   │                   #   furniture placement and click-to-pick-up, the
│   │                   #   rain particle system, and the pet's small
│   │                   #   animation state machine (idle/happy/focus/
│   │                   #   sleepy/celebrate — bob, sway, blink, bounce).
│   ├── shareCard.js    # UPDATED — captures the *live* WebGL canvas
│   │                   #   (renderer created with preserveDrawingBuffer:
│   │                   #   true) via canvas.toDataURL-compatible drawImage,
│   │                   #   composites it with a stats overlay on an
│   │                   #   offscreen 2D canvas, downloads as PNG.
│   └── app.js          # UPDATED — thin DOM/3D glue layer (ES module).
│                        #   Same responsibilities as before: wires habit
│                        #   checkboxes, the shop drawer, the timer buttons,
│                        #   and the debug panel to store mutators and to
│                        #   SceneEngine methods (setPetState, celebrate,
│                        #   setRain, setDragItem).
└── README.md
```

**Load order in `index.html`:** `state.js` → `timer.js` → `audio.js` →
`shareCard.js` run as classic scripts, synchronously, in that order,
and populate `window.MHC`. `app.js` runs as an ES module (deferred by
spec, so it executes after those), and its first lines `import` the
scene engine and furniture catalog straight from `scene3d.js` /
`assets3d.js`. `shareCard.js` only *reaches into* `window.MHC.scene`
when the snapshot button is actually clicked, by which point `app.js`
has long since run — so the classic/module split never causes a race.

**Import map, not a bundler:** the `<script type="importmap">` block
in `index.html`'s `<head>` maps the bare specifiers `three` and
`three/addons/` to a pinned CDN build
(`https://unpkg.com/three@0.160.0/...`). `assets3d.js` and
`scene3d.js` then write ordinary `import * as THREE from 'three'`
exactly as they would in a bundled project — the browser resolves it
natively. This is why the app still needs zero `npm install` and zero
Webpack/Vite step, and still deploys as-is to GitHub Pages.

**Furniture catalog** lives in `assets3d.js` now (`CATALOG`), paired
directly with its own `createItemMesh` switch case, so a furniture
item's shop metadata (label/price/emoji) and its mesh builder can
never drift out of sync the way two separate files could.

**Companion pivoting:** every stage's mesh is built so the group's
local origin sits at the creature's feet (`y = 0`), and `scene3d.js`
positions the whole group by setting `.position` once — it never
reaches inside to offset individual meshes. That's the contract a
future hand-authored `.glb` export needs to satisfy to drop in as a
replacement for `createCompanionMesh`.

### Controls

- **Drag to orbit, scroll/pinch to zoom** — `OrbitControls` is
  active but clamped (no panning, limited polar/azimuth range) so the
  room always stays readably framed; it can't be spun upside-down or
  flown outside the walls.
- **Shop → drag a furniture icon onto the floor** — this is still
  native HTML5 drag-and-drop (`dragstart` on the shop item,
  `dragover`/`drop` on the canvas); `scene3d.js` resolves the drop
  point to a grid cell with a raycast against the floor tiles.
- **Click a placed item** to pick it up again (raycast against placed
  meshes instead of the floor).
- **Rain toggle** now drives two things at once: the existing
  procedural rain bed in `audio.js`, and a looping rain-drop particle
  system (`createRainParticles`) added to the 3D scene.

### Known trade-offs in this pass

- Furniture and the companion are still low-poly primitive blockouts
  (spheres/cones/boxes), per the brief — swap a `case` in
  `createItemMesh`/`createCompanionMesh` for a `GLTFLoader` call to
  bring in real models without touching `scene3d.js`.
- The window's starfield is a static `THREE.Points` cloud (no
  procedural night sky); a weather-shader skybox would be a natural
  Phase 1.5 addition.
- Shadows are on for the lamp light and the floor/furniture, but kept
  to a single 1024×1024 shadow map for performance; bump
  `lampLight.shadow.mapSize` in `scene3d.js` if you want crisper
  shadows and don't mind the cost.

## Phase 2 — desktop/mobile packaging (on hold)

Still on hold, per the brief. One note specific to this 3D pass: a
Tauri/Electron wrapper should load `index.html` unchanged — the
import map resolves over the network the same way inside a webview,
so no bundling step is introduced by packaging either. If an offline
build is ever wanted, the only change needed is vendoring the pinned
`three@0.160.0` files locally and pointing the import map at them
instead of `unpkg`.
