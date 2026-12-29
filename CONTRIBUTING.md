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
npm run check   # syntax, HTML sync, UTF-8/mojibake, relative Markdown links
npm test        # Node regression tests (scripts/test_*.js)
npm run audit   # feature -> manual -> test coverage audit
```

`npm run audit` runs the Queue 57 closure audit (feature -> manual -> test coverage matrix, plus the honest Definition/limits check). It should stay green when features, manual entries or tests change; regenerate `docs/QUEUE57_CLOSURE_REPORT.md` with `node scripts/closure_audit.js --write-report` when the matrix or status notes change.

The full closure pass additionally runs all Node tests, all Python `test_*.py` suites and all Playwright `smoke_*.py` scripts. The two HTTP performance tests (`test_interaction_perf.py`, `test_perf_connectivity.py`) expect an app server at `http://127.0.0.1:8123/index.html` unless `FLIPBOOK_URL` is set; the closure run starts a local static server on that port.

## Procedural Asset Development

- When adding FX, follow the guide in `docs/procedural-integration.md`.
- Ensure new modules are registered in `procedural-suite.html`.
- Use the `RigBridge` for joint-attachment functionality.
