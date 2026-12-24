# Contributing

## Before making changes

- Keep `index.html` and `Flipbook Studio.html` in sync.
- Keep the project Vercel-friendly (static frontend + `api/` serverless functions).
- Do not commit secrets. Use `.env.example` as a template.
- When UI/behavior changes, update the in-app manual (`js/app/08-frames-manual-boot.js`), `MASTER FLIPBOOK ANIMATION STUDIO.md`, and the AI knowledge (`js/ai-assistant.js` + `api/chat.js`).

## Local checks

Run the repository checks before committing:

```bash
npm run check
```

## Manual smoke test (recommended)

- Open the app and draw on canvas
- Test text/eraser/shape tween/layer FX
- Test rig preset actions and motion path apply
- Play timeline and export
- Save and reopen a `.flipbook.json` project
