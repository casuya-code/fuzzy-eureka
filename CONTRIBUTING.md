# Contributing

## Before making changes

- Keep `index.html` and `Flipbook Studio.html` in sync.
- Keep the project Vercel-friendly (static frontend + `api/` serverless functions).
- Do not commit secrets. Use `.env.example` as a template.

## Local checks

Run syntax checks before committing:

```bash
node --check js/app-core.js
node --check js/ai-assistant.js
node --check js/ava-engine.js
node --check api/chat.js
```

## Manual smoke test (recommended)

- Open the app and draw on canvas
- Test text/eraser/shape tween/layer FX
- Test rig preset actions and motion path apply
- Play timeline and export
- Save and reopen a `.flipbook.json` project
