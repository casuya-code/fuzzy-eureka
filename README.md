# Flipbook Studio

Browser-based 2D flipbook/animation studio (vanilla HTML/CSS/JS + canvas) with a Vercel serverless API for the AI assistant.

## Planning docs

Remaining Animate-class work, verified shipped foundations, and the ordered execution queue live in [`docs/ANIMATE_PARITY_NEXT_PLAN.md`](docs/ANIMATE_PARITY_NEXT_PLAN.md). Long-range phase detail is in [`docs/ANIMATE_PARITY_ROADMAP.md`](docs/ANIMATE_PARITY_ROADMAP.md); the pose-capture/background-removal plan is in [`FUTURE_PLAN_NOT_NOW.md`](FUTURE_PLAN_NOT_NOW.md).

## Features

- Frame-by-frame drawing (brush, eraser, fill, line/box/ellipse, lasso, stamp, beam, text)
- Layers (visibility, opacity, hold/static layers, blend modes, motion blur/chroma FX)
- Onion skin, FPS, playback, frame holds/copy/paste
- Stickman rig layer (pose, keyframe, interpolate, IK drag, prop attach/throw)
- Camera keys (pan/zoom/angle) and layer transform keyframes
- Motion presets and AvA motion paths (jump/arc/bounce/dash/ricochet/orbit/etc.)
- Shape tween (basic raster/point morph), impact shake/flash/debris
- Captions, reference image, audio tracks (dialogue/music/SFX) + basic lip-sync helper
- Export: WebM/MP4 (browser support dependent), PNG frame
- Save/Open project JSON (`.flipbook.json`)
- Import external scene-script JSON and rig-spec JSON (static or animated) with **Open project** as read-only procedural previews rendered on demand; scene scripts get an Act/Restart/Speed/PRINT SPEED dock under the timeline and fixed FPS. Editing tools are blocked on procedural scenes; Copy scene, Save project (stores the spec as `sceneScript`), playback and export work.
- Built-in AI panel with rich chat answers (markdown-style formatting), timestamps, Copy / Forward / Regenerate message actions (Forward to Director Coach / clipboard / Web Share), clipboard Paste, multiline composer, Stop while generating, Clear chat and saved chat history, project-aware answers (live snapshot + instant local Project status + Project review/QA), one-sentence scene recipes (popup/window smash, dramatic impact), local actions + optional Groq-backed `/api/chat` (client timeout aligned with the server fallback deadline)
- **Manual** button (top bar): master in-app user manual explaining every UI control/action; update it whenever UI/features change (also mirror changes in `MASTER FLIPBOOK ANIMATION STUDIO.md`)
- AI Pose Capture (MVP): lazy-loaded on-device pose capture in Rig panel (MediaPipe on click; webcam/video/image -> rig pose preview/apply/record). Prototype: `pose-lab.html`.
- AI Director Coach: generates a structured scene checklist and a non-exported canvas guide overlay, with progress bar, scene score pill, suggestion cards, quick scene-idea starters, Ctrl/Cmd+Enter generate, step time/tool/pose/motion chips and click-to-jump, Prep Step (time + tool/preset setup), Previous / Skip / Restart, detailed mismatch feedback, reset selections per step, saved plan progress, and online plans using the visitor's Groq API key plus a sample plan and keyword-based local quick-plan fallback when offline

## Project structure

```
.
+-- index.html                # Main entry point
+-- Flipbook Studio.html      # Synced copy of index.html
+-- favicon.svg
+-- favicon.ico               # browser tab fallback icon
+-- vercel.json               # Vercel config (cache headers)
+-- README.md
+-- css/app.css               # Styles
+-- js/
|   +-- app/                  # app-core split into smaller modules (loaded in order)
|   |   +-- 01-state-render-timeline.js
|   |   +-- 02-project-audio-export.js
|   |   +-- 03-motion-tween.js
|   |   +-- 04-input-history-tools.js
|   |   +-- 05-rig-poses.js
|   |   +-- 06-pose-import-director.js
|   |   +-- 07-stamps-fx-backdrops.js
|   |   +-- 08-frames-manual-boot.js
|   |   +-- 09-studio-controls.js
|   |   +-- 10-scene-objects.js
|   |   +-- 11-vector-strokes.js
|   |   +-- 12-deep-parity.js
|   |   +-- 13-vector-path-editor.js
|   |   +-- 14-gap-fixes.js
|   |   +-- 15-timeline-engine.js
|   |   +-- 16-shape-engine.js
|   |   +-- 17-audio-mix.js
|   +-- app-core.js           # original monolith (kept as reference, not loaded)
|   +-- ai-assistant.js       # AI panel, local actions, Groq chat client
|   +-- ava-engine.js         # AvA motion paths / impact FX / rig engine module
|   +-- vendor-mp4muxer.js    # MP4 muxer vendor script
+-- api/
|   +-- chat.js               # Vercel serverless Groq proxy
+-- assets/audio/             # generated music, 7 SFX and final mix for the demo reel
+-- 3-view-club.flipbook.json # finished 12 s demo project (audio included)
+-- 3-view-club.mp4           # rendered reel with sound (540x960, 24 fps)
+-- zero-followers-reel.flipbook.json
+-- scripts/                  # build/maintenance helper scripts
```

## Bundled demo reel — "The 3-View Club"

Open `3-view-club.flipbook.json` with **Open project** to load the finished 12-second reel:
540×960, 24 fps, 24 timeline frames held ×12 (= 288 exposure frames). It includes
all 53 UI stamps, exact on-screen text with emoji, 24 polished rig poses, a seamless
120 BPM music loop, and 7 frame-placed SFX (frames 1, 4, 7, 11, 15, 15, 24).
Frame 24 is identical to frame 1 so playback loops without a visible cut.

`3-view-club.mp4` is the exported version with sound: a 24 fps encode with all
288 exposure frames. The app's own **Export film** button also works and produces
an MP4 directly from the project (`scripts/export_3view_from_app.py`). Rebuild everything with:

```bash
python scripts/build_3view_club.py
python scripts/render_3view_mp4.py
```

## Run locally

This is a static app, but the AI endpoint (`/api/chat`) is a Vercel serverless function.

### Option A: Static only (no Groq AI)
Open `index.html` in a browser (or serve the folder with any static server).  
The AI panel will still work for local commands/actions when possible, but Groq-backed responses require `/api/chat`.

### Option B: Full local dev with Vercel (recommended)
1. Install Vercel CLI.
2. Create a `.env` file from `.env.example`.
3. Run:

```bash
vercel dev
```

## Online AI

Online AI asks each visitor for their own Groq API key. The key is held in memory for the current tab only and sent to `/api/chat` in an authorization header; the serverless function forwards it to Groq and does not store it. The app does not use a shared server-side Groq key, so visitors use their own Groq account and are responsible for its usage. Use HTTPS when deploying.

`GROQ_MODEL` is optional. Without it, the API tries its built-in Groq model fallback chain; setting it selects only that model.

## Loading and connectivity

- The landing/app shell keeps the stylesheet in `<head>` so first paint does not wait for the rest of the 22 KB document.
- App scripts use `defer` with a cache-busted `?v=` query; both HTML entry files stay identical.
- The 75 KB MP4 muxer and the 40 KB AI panel module are loaded only when **Export film** or **AI** is first used.
- Opening a project no longer decodes all audio up front. Music/SFX buffers are decoded on first play or export, and the waveform is drawn during browser idle time.
- Autosave is debounced longer for audio-heavy projects so typing/drawing stays responsive.
- The AI client detects offline mode, uses a 15 s timeout, retries once only for transient failures, and falls back to the built-in local assistant immediately for 401/404/501. The server uses current Groq model IDs with a hard 45 s ceiling across the fallback chain.
- `vercel.json` serves static assets with cache headers and keeps `/api/chat` uncached.

Measure local load/open time with:

```bash
python scripts/benchmark_load.py
```

## Deploy (Vercel)

1. Push this repo to GitHub.
2. Import the repo in Vercel.
3. Optionally add `GROQ_MODEL` in Environment Variables.
4. Deploy.

No build step is required.

## AI assistant notes

- The assistant can execute **safe predefined actions** (presets, camera shake/flash, FPS, playback, motion paths, etc.).
- It does **not** execute arbitrary JavaScript.
- It cannot generate arbitrary drawings/images from text; it can create rig/motion actions and guide manual drawing.
- Both the local assistant knowledge base (`js/ai-assistant.js`) and the online prompt (`api/chat.js`) document scene-script / rig-spec procedural previews, the scene-script dock, and the read-only edit guard. There is no AI action to import files; the assistant directs users to **Open project**.
- Chat answers render rich text with timestamps, stop/regenerate controls, saved local history and Copy/Forward actions; Forward can send a message into the Director Coach idea box.
- The local assistant answers "Project status" and "Review my project" instantly (QA report: snapshot, wins, issues, next steps) and supports compound recipes such as "smash a popup", "kick the desktop window" and "make it more dramatic" using only safe actions. Online requests use a 50s client timeout matching the server's 45s model-fallback deadline, with one retry only on network failures.
- Director shows progress, scene score, detailed step cards and mismatch hints; Prep Step sets the step time, Move tool when needed, pose/motion check preset and motion dropdown while action-button steps still require clicking the highlighted +Rig / window / impact button, then the red target. Previous / Skip / Restart control progress and selections reset after each step. Plan progress persists in localStorage. If online planning fails, a labelled local quick plan is built from the idea keywords instead of replacing nothing.
- Online AI requests include a compact live project snapshot so answers can reference the current canvas, FPS, frames, scenes, layers and tool.
- When UI/features change, update the in-app manual (`USER_MANUAL_SECTIONS` + version in `js/app/08-frames-manual-boot.js`), `MASTER FLIPBOOK ANIMATION STUDIO.md`, the local assistant KB, and the API prompt together.

## Development notes
- `index.html` and `Flipbook Studio.html` are kept in sync intentionally.
- Keep the app Vercel-friendly (static frontend + `api/` serverless functions).
- Before committing, run:

```bash
npm run check
```

CI checks JavaScript syntax and confirms that both HTML entry files are identical.
For contribution workflow and smoke-test guidance, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [`LICENSE`](./LICENSE).
