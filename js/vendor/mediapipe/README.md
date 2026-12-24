# MediaPipe local vendor (optional)

The Pose Capture MVP loads MediaPipe from CDN by default (only when you click **Load AI**).

This folder now contains a self-hosted fallback copy (downloaded) so Pose Capture can work without CDN when served over HTTP/localhost.

Files expected/used:
- `vision_bundle.mjs`
- `wasm/vision_wasm_internal.js`
- `wasm/vision_wasm_internal.wasm`
- `wasm/vision_wasm_nosimd_internal.js`
- `wasm/vision_wasm_nosimd_internal.wasm`
- `pose_landmarker_lite.task`

Notes:
- Keep this lazy-loaded (no startup preload).
- If you open the HTML as `file://`, browsers may block ES module/WASM loading. Run a local server instead (example: `npx serve .` or `python -m http.server 8080`) and open via `http://localhost:...`.
- Validate MediaPipe/model license terms before redistributing.
- CDN is still tried first; local vendor is fallback.
