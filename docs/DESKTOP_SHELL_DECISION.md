# Desktop shell decision (Queue 56)

## Decision

**Ship the PWA first; provide an optional Electron shell for native desktop packaging.**

- The web app is already fully local (file projects, IndexedDB autosave, browser workspace) and
  works from `file://`, so the installable PWA is the primary packaging path today:
  `manifest.webmanifest` + `sw.js` + `js/app/48-pwa-shell.js` (install prompt/guidance,
  offline shell cache, file handlers, shortcuts, workspace docs, backup/crash recovery).
- The optional desktop wrapper is **Electron** (not Tauri) for the first desktop release:
  it reuses the tested Chromium engine, has zero Rust toolchain requirement, supports the
  existing `file://` loading model, and gives native `.flipbook.json` file associations,
  multi-window documents, and menu-driven Open/New Window with a small code surface.
- **Tauri remains a future option** if installer size / memory footprint becomes the priority.
  The wrapper contract is deliberately small: `desktop/electron/main.cjs` only loads
  `web/index.html` and sends `shell:open-project` payloads over the preload bridge
  (`window.__desktopShell.onOpenProject`), which `js/app/48-pwa-shell.js` consumes via
  `openProjectText`. Moving that contract to Tauri would not change the web app.

## Electron shell contents

- `desktop/electron/package.json` — scripts `stage`, `start`, `dist`, `dist:win|mac|linux`;
  electron-builder config with `fileAssociations` for `*.flipbook.json`.
- `desktop/electron/main.cjs` — single-instance lock, argv/open-file/second-instance
  forwarding, File > New Window / Open Project, local-only navigation policy, external links
  opened in the system browser, context isolation + sandbox enabled.
- `desktop/electron/preload.cjs` — exposes only `isDesktop`, `platform` and `onOpenProject`.
- `scripts/stage_desktop.js` — copies runtime web assets into `desktop/electron/web/`
  (generated, gitignored) so the same offline app is packaged.
- `desktop/README.md` — run/package instructions and limits.

## What was verified here / limits

- Node syntax checks for `main.cjs`, `preload.cjs`, `stage_desktop.js`; staging script copies
  the current offline app; pure shell tests cover the `__desktopShell` integration hook.
- The Electron runtime and installers (`.exe`/`.dmg`/AppImage) are **not built in this
  environment** (Electron/electron-builder are devDependencies and are not installed in CI).
  Code signing, notarization, auto-update, protocol handlers and OS-level association testing
  remain packaging work outside this queue.
- PWA install prompts are browser-controlled; Chromium/Edge show the native prompt via
  `beforeinstallprompt`, while other browsers rely on their own Install / Add to Home Screen
  menu (the panel shows guidance). Service worker/offline cache requires HTTPS or localhost;
  `file://` intentionally runs local-only without service worker registration.
- Workspace docs/backups live in the browser's IndexedDB (`flipbook-shell`) on that origin and
  can be exported/imported as a `flipbook-workspace` JSON archive. They are separate from
  `.flipbook.json` project files; clearing site data removes them.
