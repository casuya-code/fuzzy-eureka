# Flipbook Studio

Browser-based 2D flipbook/animation studio (vanilla HTML/CSS/JS + canvas) with a Vercel serverless API for the AI assistant.

![Flipbook Studio workspace](assets/workspace.png)

## Features

- Frame-by-frame drawing (brush, eraser, fill, line/box/ellipse, lasso, stamp, beam, text)
- Layers (visibility, opacity, hold/static layers, blend modes, motion blur/chroma FX)
- Onion skin, FPS, playback, frame holds/copy/paste
- Stickman rig layer (pose, keyframe, interpolate, IK drag, prop attach/throw)
- Camera keys (pan/zoom/angle) and layer transform keyframes
- Motion presets and AvA motion paths (jump/arc/bounce/dash/ricochet/orbit/etc.)
- Shape tween (basic raster/point morph), impact shake/flash/debris
- Captions, reference image, audio tracks (dialogue/music/SFX) + basic lip-sync helper
- Per-frame background image import (**BG Img**) on a bottom BG raster layer (cover-fit, copy across frames with Multi-frame Edit)
- Import: Open project JSON, image-sequence frames, drag/drop or paste images as props/stamps, palette/pose/font/audio imports, and top-bar Import file (images/audio/fonts/PSD-AI placeholder previews)
- Web Tools panel with quick external helper links (video-to-PNG and audio cutters/trimmers)
- Export: WebM/MP4 (browser support dependent), PNG frame
- Save/Open project JSON (`.flipbook.json`)
- Import external scene-script JSON and rig-spec JSON (static or animated) with **Open project** as read-only procedural previews rendered on demand; scene scripts get an Act/Restart/Speed/PRINT SPEED dock under the timeline and fixed FPS. Editing tools are blocked on procedural scenes; Copy scene, Save project (stores the spec as `sceneScript`), playback and export work.
- Built-in AI panel with rich chat answers (markdown-style formatting), timestamps, Copy / Forward / Regenerate message actions (Forward to Director Coach / clipboard / Web Share), clipboard Paste, multiline composer, Stop while generating, Clear chat and saved chat history, project-aware answers (live snapshot + instant local Project status + Project review/QA), one-sentence scene recipes (popup/window smash, dramatic impact), local actions + optional Groq-backed `/api/chat` (client timeout aligned with the server fallback deadline)
- Installable PWA/offline shell (`manifest.webmanifest`, `sw.js`, `js/app/48-pwa-shell.js`): Install app/Add to Home Screen guidance, offline app-shell cache, `.flipbook.json` file handlers and shortcuts; Side panel **App, Workspace & Recovery** adds browser-local multi-document workspace docs, automatic crash backups (last 3), restore, crash-session reporting and workspace archive export/import. See `docs/DESKTOP_SHELL_DECISION.md` and the optional Electron wrapper in `desktop/`.
- **Coverage audit** (`npm run audit`, `scripts/closure_audit.js`): maps shipped feature areas to modules, manual markers, AI KB and Node/Playwright tests, and generates `docs/QUEUE57_CLOSURE_REPORT.md` with the honest Definition checklist and residual-limits backlog. See `docs/ANIMATE_PARITY_NEXT_PLAN.md` (roadmap closed at queue 57; partial queues remain tracked; no full Animate parity claimed).
- **Manual** button (top bar): master in-app user manual explaining every UI control/action; update it whenever UI/features change (also mirror changes in `MASTER FLIPBOOK ANIMATION STUDIO.md`)
- AI Pose Capture (MVP): lazy-loaded on-device pose capture in Rig panel (MediaPipe on click; webcam/video/image -> rig pose preview/apply/record). Prototype: `pose-lab.html`.
- AI Director Coach: generates a structured scene checklist and a non-exported canvas guide overlay, with progress bar, scene score pill, suggestion cards, quick scene-idea starters, Ctrl/Cmd+Enter generate, step time/tool/pose/motion chips and click-to-jump, Prep Step (time + tool/preset setup), Previous / Skip / Restart, detailed mismatch feedback, reset selections per step, saved plan progress, and online plans using the visitor's Groq API key plus a sample plan and keyword-based local quick-plan fallback when offline

## Project structure

```text
.
+-- index.html                # Main entry point
+-- Flipbook Studio.html      # Synced copy of index.html
+-- favicon.svg
+-- favicon.ico               # browser tab fallback icon
+-- vercel.json               # Vercel config (cache headers)
+-- README.md
+-- css/app.css               # Styles
+-- js/
|   +-- app/                  # app-core split into ordered modules (01..34, loaded by index.html)
|   +-- app-core.js           # original monolith (kept as reference, not loaded)
|   +-- ai-assistant.js       # AI panel, local actions, Groq chat client
|   +-- ava-engine.js         # AvA motion paths / impact FX / rig engine module
|   +-- procedural/           # Procedural asset generator engine and effect library
|   +-- vendor-mp4muxer.js    # MP4 muxer vendor script
+-- api/
|   +-- chat.js               # Vercel serverless Groq proxy
+-- assets/
|   +-- workspace.png         # workspace screenshot used in README
|   +-- audio/                # demo audio assets
+-- docs/                     # internal notes/checklists
+-- scripts/                  # build/maintenance/test helper scripts
+-- MASTER FLIPBOOK ANIMATION STUDIO.md
+-- CONTRIBUTING.md
+-- SECURITY.md
```

## Bundled demo reel — "The 3-View Club"

## Procedural Asset Suite

Open `procedural-suite.html` to access the integrated procedural generation engine.

![Procedural Suite UI](assets/procedural-suite.png)

The suite allows real-time tuning and export of high-quality, transparent PNG sequences (Shockwaves, Sparks, Lightning, Smoke, Rain, etc.) for direct import into your Flipbook Studio projects.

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

## Development checks

Run the local checks before committing:

```bash
npm run check
```

This runs JavaScript syntax checks and verifies `index.html` and `Flipbook Studio.html` stay synchronized.

