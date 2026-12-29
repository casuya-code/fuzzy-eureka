# Flipbook Studio

**Browser-based 2D flipbook & animation studio** — frame-by-frame drawing, rigging, motion paths, audio, and MP4/GIF/HTML export, built with vanilla HTML/CSS/JS and Canvas. Includes an optional Vercel serverless endpoint for AI-assisted scene planning.

[![CI](https://github.com/casuya-code/fuzzy-eureka/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/casuya-code/fuzzy-eureka/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](.nvmrc)

![Flipbook Studio workspace](assets/workspace.png)

## Contents

- [Quick start](#quick-start)
- [Features](#features)
- [Demo reel](#demo-reel)
- [Procedural asset suite](#procedural-asset-suite)
- [Online AI](#online-ai)
- [Project structure](#project-structure)
- [Development checks](#development-checks)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

## Quick start

No build step is required — the app is static HTML/CSS/JS.

**Option A — plain static server (no Groq AI):**

```bash
# any static server works, e.g.:
npx serve .
# then open http://localhost:3000/index.html
```

You can also open `index.html` directly. The AI panel still handles local commands; online answers need `/api/chat` (see [Online AI](#online-ai)).

**Option B — full local dev with Vercel (recommended):**

```bash
npm install -g vercel
cp .env.example .env
vercel dev
```

Requirements: a modern browser (Chrome, Edge, Firefox, or Safari) and Node.js 20+ for the check/test scripts. Python 3 with Playwright is only needed for the browser smoke scripts.

## Features

- **Drawing & frames** — brush, eraser, fill, line/box/ellipse, lasso, stamp, beam, text; onion skin, FPS, playback, frame holds, copy/paste.
- **Layers & compositing** — visibility, opacity, hold/static layers, blend modes, motion blur/chroma FX, per-frame background image import.
- **Rigging & animation** — stickman rig layer (pose, keyframes, interpolation, IK drag, prop attach/throw), camera keys, motion presets, AvA motion paths, shape tween, impact FX.
- **Text, audio & captions** — text objects with fonts, animated captions, dialogue/music/SFX tracks, waveform regions, lip-sync helper, offline WAV mixdown.
- **Timeline & import** — scenes, timeline/layers/folders/masks, keyframed filters, image sequences, PSD/AI/PDF previews, audio/video/font/image imports, palette/pose libraries.
- **Export** — WebM/MP4 with sound, PNG frame, spritesheet, PNG sequence, animated GIF/APNG, Lottie JSON, standalone HTML, interactive HTML bundle, alpha-video package, rig SVG.
- **AI assistance** — built-in chat panel with local commands, project-aware answers, Director Coach scene checklists, and optional Groq-backed replies via `/api/chat` (visitor-supplied API key).
- **PWA & offline shell** — installable app, offline app-shell cache, `.flipbook.json` file handlers, multi-document workspace, crash backups/restore, and an optional Electron wrapper in `desktop/`.
- **Procedural FX & pose capture** — separate `procedural-suite.html` generator (shockwaves, sparks, lightning, smoke, rain, …) and on-device MediaPipe pose capture.

The in-app **Manual** button is the authoritative guide to every control. Detailed docs: [MASTER FLIPBOOK ANIMATION STUDIO.md](MASTER%20FLIPBOOK%20ANIMATION%20STUDIO.md), [docs/procedural-integration.md](docs/procedural-integration.md), [docs/DESKTOP_SHELL_DECISION.md](docs/DESKTOP_SHELL_DECISION.md).

## Demo reel

Demo media (`*.flipbook.json`, `*.mp4`, audio `*.wav`) is stored with **Git LFS**. Install [Git LFS](https://git-lfs.com/) and run `git lfs pull` after cloning.

`3-view-club.flipbook.json` loads a finished 12-second reel via **Open project** (540×960, 24 fps, 24 timeline frames held ×12 = 288 exposure frames; 53 UI stamps, 24 rig poses, 120 BPM music loop, 7 frame-placed SFX). `3-view-club.mp4` is the exported version with sound. Rebuild both with:

```bash
python scripts/build_3view_club.py
python scripts/render_3view_mp4.py
```

## Procedural asset suite

Open `procedural-suite.html` for real-time procedural effect generation and transparent PNG-sequence export (shockwaves, sparks, lightning, smoke, rain, etc.) for import into Flipbook Studio projects.

![Procedural Suite UI](assets/procedural-suite.png)

## Online AI

Online AI asks each visitor for their own Groq API key. The key stays in memory for the current tab, is sent to `/api/chat` over HTTPS in an authorization header, and is forwarded to Groq without being stored. No shared server-side Groq key is used. Use HTTPS in production.

`GROQ_MODEL` is optional. Without it, the API tries its built-in Groq model fallback chain; setting it selects only that model. See `.env.example`.

## Project structure

```text
.
+-- index.html                  # Main entry point (canonical)
+-- Flipbook Studio.html        # Synced copy of index.html (same bytes; verified by check:html-sync)
+-- favicon.svg / favicon.ico
+-- manifest.webmanifest        # PWA manifest
+-- sw.js                       # Service worker (offline app-shell cache)
+-- vercel.json                 # Vercel config (cache headers, /api routing)
+-- package.json                # Check/test/audit npm scripts (no runtime dependencies)
+-- css/
|   +-- app.css                 # Main styles
|   +-- shell.css               # App shell styles
+-- js/
|   +-- app/                    # Ordered app modules 01..48, loaded by index.html
|   +-- app-core.js             # Original monolith (reference only, not loaded)
|   +-- ai-assistant.js         # AI panel, local actions, Groq client
|   +-- ava-engine.js           # AvA motion paths / impact FX / rig engine
|   +-- studio-bridge.js        # Studio bridge helpers
|   +-- shell-cache-policy.js   # PWA cache policy
|   +-- procedural/             # Procedural asset generator engine + FX library
|   +-- vendor-*.js             # Bundled MP4 muxer, OpenType, polygon clipping
|   +-- vendor/mediapipe/       # Optional local MediaPipe binaries (ignored by git)
+-- api/
|   +-- chat.js                 # Vercel serverless Groq proxy
+-- assets/
|   +-- workspace.png           # README screenshot
|   +-- procedural-suite.png    # Procedural suite screenshot
|   +-- audio/                  # Demo audio assets
|   +-- fx/                     # FX manifest
|   +-- icons/                  # PWA icons
+-- desktop/                    # Optional Electron wrapper
+-- docs/                       # Integration notes, shell decision, roadmap, closure report
+-- scripts/                    # Build/maintenance helpers, Node tests, Python Playwright tests/smokes
+-- pose-lab.html               # Pose capture prototype page
+-- procedural-suite.html       # Procedural FX generator page
+-- procedural-tool.html        # Standalone procedural tool page
+-- CONTRIBUTING.md
+-- SECURITY.md
+-- LICENSE                     # MIT
```

## Development checks

Run these before committing (Node.js 20+):

```bash
npm run check      # JS syntax check + index.html / Flipbook Studio.html sync
npm test           # Node regression tests (scripts/test_*.js)
npm run audit      # Queue 57 feature → manual → test coverage audit
```

`npm run check` also runs `check:mojibake` (UTF-8 text sanity) and `check:links` (relative Markdown/file links). `npm run audit` checks that every feature area maps to manual markers and tests; regenerate `docs/QUEUE57_CLOSURE_REPORT.md` with `node scripts/closure_audit.js --write-report` when the matrix changes.

Python Playwright tests (`scripts/test_*.py`) and smokes (`scripts/smoke_*.py`) are run locally against Chrome; `test_interaction_perf.py` and `test_perf_connectivity.py` expect `http://127.0.0.1:8123/index.html` unless `FLIPBOOK_URL` is set. Measure load time with `python scripts/benchmark_load.py`.

## Deployment

Deploy with [Vercel](https://vercel.com/): static frontend at the repository root plus `api/chat.js`. `vercel.json` sets cache headers for static assets, keeps `/api/chat` uncached, and serves `sw.js` with `no-cache` + root scope.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for workflow, sync rules, manual/AI-knowledge update requirements, and checks. Use focused commits with clear messages.

## Security

Please report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Never commit API keys or `.env` files.

## License

[MIT](LICENSE) © 2026 casuya-code
