# Contributing

## Before making changes

- Keep `index.html` and `Flipbook Studio.html` in sync.
- Keep the project Vercel-friendly (static frontend + `api/` serverless functions).
- Do not commit secrets. Use `.env.example` as a template; keep `.env` out of git.
- When UI/behavior changes, update the in-app manual (`js/app/08-frames-manual-boot.js`), `MASTER FLIPBOOK ANIMATION STUDIO.md`, `README.md` (if user-facing), and the AI knowledge (`js/ai-assistant.js` + `api/chat.js`).

## Git practices

- Use focused commits with clear messages.
- Do not commit generated/local artifacts (see `.gitignore`, e.g. `pose-previews/`, test outputs, local caches).
- Keep screenshots/assets intentional (e.g. `assets/workspace.png` for README) and avoid committing throwaway debug captures.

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
