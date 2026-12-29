# Optional Electron desktop shell

The installable PWA (`manifest.webmanifest` + `sw.js`) is the primary packaging path. This
folder contains the optional native desktop wrapper chosen in
[`docs/DESKTOP_SHELL_DECISION.md`](../docs/DESKTOP_SHELL_DECISION.md).

## Run locally

```powershell
cd desktop/electron
npm install
npm start
```

`npm start` runs `node ../../scripts/stage_desktop.js` first, which copies the runtime web app
into `desktop/electron/web/` (generated, not committed). The window loads that offline copy.

## Package installers

```powershell
npm run dist:win     # NSIS installer
npm run dist:mac     # DMG (run on macOS)
npm run dist:linux   # AppImage
```

electron-builder registers `*.flipbook.json` as a "Flipbook Studio Project". Opening a project
from Explorer/Finder, passing its path on the command line, or using **File > Open Project…**
forwards the file to the running window through the preload bridge. **File > New Window**
opens an independent editor window; each window keeps its own browser-local workspace and
autosave.

## Limits

- Electron and electron-builder are not installed in the repo/CI check; building installers and
  OS file-association registration are manual packaging steps.
- No code signing, notarization, or auto-update is configured.
- The wrapper does not add native menus for every studio action; it deliberately stays a thin
  local shell around the same offline web app.
