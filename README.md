# Flipbook Studio

Browser-based 2D flipbook/animation studio (vanilla HTML/CSS/JS + canvas) with a Vercel serverless API for the AI assistant.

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
- Built-in AI panel (local actions + optional Groq-backed `/api/chat`)

## Project structure

```text
.
├── index.html              # Main app entry
├── Flipbook Studio.html    # Synced copy of the app entry
├── css/app.css             # Styles
├── js/
│   ├── app-core.js         # Main app logic
│   ├── ai-assistant.js     # AI panel, local actions, Groq chat client
│   ├── ava-engine.js       # AvA motion paths / impact FX / rig engine module
│   └── vendor-mp4muxer.js  # MP4 muxer vendor script
├── api/
│   └── chat.js             # Vercel serverless Groq proxy
└── favicon.svg
```

## Run locally

This is a static app, but the AI endpoint (`/api/chat`) is a Vercel serverless function.

### Option A: Static only (no Groq AI)
Open `index.html` in a browser (or serve the folder with any static server).  
The AI panel will still work for local commands/actions when possible, but Groq-backed responses require `/api/chat`.

### Option B: Full local dev with Vercel (recommended)
1. Install Vercel CLI.
2. Create a `.env` file from `.env.example`.
3. Set `GROQ_API_KEY`.
4. Run:

```bash
vercel dev
```

## Environment variables

Set these in Vercel Project Settings (or local `.env` for `vercel dev`):

- `GROQ_API_KEY` (required for Groq AI responses)
- `GROQ_MODEL` (optional, defaults to `llama-3.3-70b-versatile`)

**Security:** never put API keys in frontend JS/HTML. The browser calls `/api/chat`; the serverless function calls Groq.

## Deploy (Vercel)

1. Push this repo to GitHub.
2. Import the repo in Vercel.
3. Add `GROQ_API_KEY` (and optional `GROQ_MODEL`) in Environment Variables.
4. Deploy.

No build step is required.

## AI assistant notes

- The assistant can execute **safe predefined actions** (presets, camera shake/flash, FPS, playback, motion paths, etc.).
- It does **not** execute arbitrary JavaScript.
- It cannot generate arbitrary drawings/images from text; it can create rig/motion actions and guide manual drawing.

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

No license file is currently included. Add a `LICENSE` file before public reuse/distribution.
