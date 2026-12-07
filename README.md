# Micro-Habit — Desk Companion

A zero-backend, zero-build-step productivity companion. Finish focus
sprints and daily rituals to grow a small creature and decorate its
isometric room. Everything is pure HTML5 + CSS3 + vanilla ES6+;
there is no bundler, no npm install, and no server required beyond
whatever you use to serve static files.

## Phase 1 — this build

**What's here:** the full, runnable web app described in the brief.

### Run it

Any of these work:

- **Double-click `index.html`** — works, but some browsers restrict
  `localStorage`/`Notification` on the `file://` origin. If habits
  don't persist across reloads, use one of the options below instead.
- **Local static server (recommended):**
  ```bash
  cd micro-habit-companion
  python3 -m http.server 8080
  # then open http://localhost:8080
  ```
  or `npx serve .` if you have Node available.
- Any other static file server (VS Code "Live Server", `caddy file-server`, etc.) works identically — there's nothing to build.

### What to try

- **Habits** (left panel) — check off a daily ritual for instant XP/coins and a happy bounce.
- **Focus timer** (bottom dock) — Start a 25-minute focus sprint. The countdown is drift-free (it targets an absolute end-time, not a decrementing counter), so it stays accurate even if the tab is backgrounded. Completing a focus session grows your companion and updates the tab title live.
- **Shop** (🛍️ button) — spend coins on furniture, then drag it from the drawer onto the isometric floor. Click a placed item to pick it up again.
- **Sound** — a small procedural Web Audio engine provides event chimes and an optional looping rain bed; nothing is loaded from disk.
- **Snapshot** (📸) — renders the current pet + stats to a canvas and downloads it as a PNG, for sharing progress.
- **Debug panel** (🛠️) — add XP/coins, force-finish the timer, jump to the next day (to test streaks/resets), export your save as JSON, or hard-reset.

### Architecture

```
micro-habit-companion/
├── index.html        # DOM shell: HUD, iso-stage, timer dock, shop drawer, debug panel
├── style.css         # Design tokens (CSS variables), isometric tile math, animations
├── js/
│   ├── state.js      # Single StateStore class — localStorage save, daily reset,
│   │                 #   evolution stages, currency, habits, inventory, settings.
│   │                 #   Everything else reads/writes through this; it's the only
│   │                 #   module that touches localStorage.
│   ├── petEngine.js  # Builds the companion's inline SVG per evolution stage/mood
│   │                 #   and manages a tiny animation state machine (idle/happy/
│   │                 #   focus/sleepy) via CSS classes + rAF-driven blinking.
│   ├── roomEngine.js # Builds the isometric floor grid (diamond tiles via CSS
│   │                 #   clip-path), and handles native HTML5 drag-and-drop of
│   │                 #   furniture from the shop onto grid cells.
│   ├── timer.js       # FocusTimer — a small EventTarget. Stores an absolute
│   │                 #   `endAt` timestamp rather than ticking a counter down,
│   │                 #   so background-tab throttling never causes drift. Syncs
│   │                 #   document.title and fires a Web Notification on finish.
│   ├── audio.js      # AudioEngine — procedural Web Audio API sounds only
│   │                 #   (oscillator chimes + filtered-noise rain loop). No
│   │                 #   audio files are loaded.
│   └── shareCard.js  # Draws room/pet/stats onto an offscreen canvas and
│   │                 #   downloads it as a PNG. No external libraries.
│   └── app.js        # Thin wiring layer: DOM lookups + event listeners that
│                      #   connect the modules above. Owns no game logic itself.
└── README.md
```

**Data flow:** `state.js` is the only module with persistence logic.
Every other module reads `window.MHC.store.data` and calls mutator
methods (`addXP`, `completeHabit`, `recordFocusSession`, `buyItem`,
`placeItem`, …); `app.js` subscribes once via `store.onChange(...)`
and re-renders the whole UI on every state change. This keeps the
render path simple and makes the save format easy to inspect/export
(see the Debug panel's "Export save" button).

**Evolution stages** are defined as an XP ladder in `state.js`
(`EVOLUTION_STAGES`) — edit thresholds or add new stages there, and
add a matching entry to `BODY_COLORS` in `petEngine.js` (and
`drawPet` in `shareCard.js`, so snapshots stay in sync).

**Shop/furniture catalog** lives in `roomEngine.js` (`CATALOG`).
Add an item there and add its id to `shopUnlocked` in `state.js`'s
`DEFAULT_SAVE` to make it available from day one, or unlock it later
via a gameplay hook (e.g. reaching a streak milestone).

### Known trade-offs in this pass

- Furniture is drawn as emoji glyphs rather than bespoke pixel art —
  keeps the project dependency-free and easy to re-skin; swap
  `CATALOG[...].emoji` for an inline SVG string if you want custom art.
- Placement is grid-snapped (no free placement/rotation) to keep the
  isometric math simple and collision-free.
- The daily reset / streak logic trusts the device clock (no server
  time source), which is consistent with the "zero-backend" brief.

## Phase 2 — desktop/mobile packaging (on hold)

Per the brief, no Electron/Tauri/Capacitor files are included yet.
Once Phase 1 is approved, this exact `index.html` / `style.css` / `js/`
tree is meant to be wrapped as-is:

- **Desktop (Tauri or Electron):** load `index.html` as the webview
  entry point; `localStorage` continues to work unchanged. A
  system-tray "mini-mode" would most naturally show just the pet
  (`#pet-mount`) and timer dock in a small always-on-top window —
  both are already isolated DOM regions, so no app logic changes
  should be required, only a secondary minimal HTML entry point and
  native tray/window configuration.
- **Mobile (Capacitor):** the responsive breakpoint in `style.css`
  (`@media (max-width: 760px)`) already stacks the HUD above the
  stage for narrow viewports; Capacitor's local Notifications plugin
  would replace the browser `Notification` call in `timer.js` behind
  the same `settings.notifications` flag.

No action needed here until Phase 1 is reviewed and signed off.
