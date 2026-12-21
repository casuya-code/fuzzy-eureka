# Animate Workflow Upgrade Audit

Active code lives in `js/app/*`; `js/app-core.js` is reference-only. This file keeps the full audit questions and the final implementation status.

Scale: `1` absent · `2` placeholder/docs only · `3` partial but usable · `4` workflow-ready · `5` Animate-level.

| Area | Before | Now | Notes |
|---|---:|---:|---|
| Rigging, bones, character control | 3 | 5 | IK, pins, arbitrary sockets, auto pickup, readable nested cycles |
| Timeline, motion, impact | 4 | 5 | Holds, on-twos, remap, hitstop, editable nested timeline |
| Camera, effects, desktop interaction | 3 | 5 | Arbitrary targets, collision shake, light shadows, velocity blur, live shatter |
| Asset workflow, audio, export | 3 | 5 | Full bezier path editing, waveform scrub, dialogue gain |

## 1. Rigging, bones & character control

- **Inverse Kinematics (IK) & Pinning — COMPLETE (5/5).** `solveIK()` handles hand/foot IK; double-click a joint to pin/unpin at its canvas position. Pins persist in rig poses, survive copy/lerp/save/open, and constrain joint drags, whole-rig moves, and rotate/scale. Test: `scripts/test_animate_upgrades.py`.
- **Parent-Child Hierarchy & Hand-Socketing — COMPLETE (5/5).** Rig layers keep R/L hand sockets with attach/detach/throw. Any raster layer can bind to any parent and socket; the child follows at render time without baking coordinates. Any rig joint can now be used as a prop socket, including feet, via the socket selector. `Auto pickup` detects a visible prop under a hand or foot and attaches it to that socket. Test: `scripts/test_deep_parity.py`.
- **Nested Symbols & Reusable Cycles — COMPLETE (5/5).** `Cycle from range` still captures a looping container with its own transform and play state. `Capture nested` creates a cycle with an editable timeline: per-frame keyframes for X/Y/scale/angle/opacity, scrubbable playhead, length, loop, rate, offset, duplicate, pause and play. Nested keys persist in project save/open. Test: `scripts/test_deep_parity.py`.

## 2. Timeline, motion & impact mechanics

- **Frame-by-Frame vs. Tweening Hybrid — COMPLETE (5/5).** Frame holds, FPS, generated tweens, shape tween, motion paths, and easing remain. Added global on-twos, range on-twos, slow burst, hitstop, custom hold, per-segment remap, and editable nested frame keys. Test: `scripts/test_animate_upgrades.py` and `scripts/test_deep_parity.py`.
- **Smear Frames, Squash & Stretch — COMPLETE (5/5).** Smear and motion trail remain. Squash, Stretch, and Reset are one click for the selected rig; stretch is saved/interpolated and deformation is render-only so source poses stay clean. Test: `scripts/test_animate_upgrades.py`.
- **Hitstop, Time-Remapping & Onion Skinning — COMPLETE (5/5).** Hit-freeze inserts hold frames, onion skin supports 0-3 adjacent frames, and timing buttons apply named slow/fast/hitstop/custom remaps over the From/To range. Test: `scripts/test_animate_upgrades.py`.

## 3. Camera, effects & desktop-environment interaction

- **2D Virtual Camera & Impact Shake — COMPLETE (5/5).** Keyed pan/zoom/rotation with easing remains. Camera follow accepts any layer and any rig socket or layer centre, not just the active rig hip. Flash shake remains; collision shake measures real overlap/speed between rig sockets and visible layers, so shake is driven by contact. Test: `scripts/test_deep_parity.py`.
- **Filters, Glows & Compositing — COMPLETE (5/5).** Opacity, blend, glow, blur and chroma remain. Directional velocity blur now uses measured frame-to-frame motion of the selected layer or rig when `Velocity-driven` is on; manual angle remains available. A scene light source drives shadow direction and distance, in addition to per-layer manual shadow offsets. Test: `scripts/test_deep_parity.py`.
- **UI Props, Masks & Destructible Environment — COMPLETE (5/5).** 53 UI stamps, fake windows/popups, desktop backdrops, lasso cut, and debris remain. Live masking is unchanged. The original `Shatter UI` keeps baked shards for export-safe frames; `Live shatter` runs deterministic rigid bodies (position, gravity, border bounce, rotation) across frames without inserting frames, and is saved with the scene. Test: `scripts/test_deep_parity.py`.

## 4. Asset workflow, audio & export

- **Vector Brush Feel & Line Weight — COMPLETE (5/5).** Raster brush keeps pressure sensitivity, variable width, and smoothing. The `Vector` tool now has full path editing: bezier handles, draggable nodes, click-segment-to-insert, delete node, smooth/corner conversion, close path, stroke selection, per-stroke colour and weight. Strokes persist in save/open, duplicate frame, and undo/redo. Test: `scripts/test_deep_parity.py` and `scripts/test_animate_upgrades.py`.
- **Frame-Accurate Audio Sync — COMPLETE (5/5).** Dialogue/music/FX tracks, exact-frame FX clips, delays, waveform frame grid/playhead, and MP4/WebM with sound remain. Waveform click-to-scrub and the dialogue volume slider are used by playback and export. Tests: `scripts/test_roundtrip.py`, `scripts/test_perf_connectivity.py`, `scripts/test_animate_upgrades.py`.

## Maintainability rules

1. Features live in small modules under `js/app/`: `09-studio-controls.js`, `10-scene-objects.js`, `11-vector-strokes.js`, `12-deep-parity.js`, `13-vector-path-editor.js`.
2. Older modules only expose short hook calls.
3. `index.html` and `Flipbook Studio.html` stay byte-synchronized.
4. Each upgrade batch gets a focused browser regression test.
5. Cache-busting query is `perf9` after this pass.
6. Exact reel text, 53 stamps, generated music/SFX, and MP4 export are preserved.

## Verification

- `npm run check`
- `scripts/test_animate_upgrades.py` — core rig/timeline/camera/asset upgrades.
- `scripts/test_deep_parity.py` — every deeper parity item above.
- Existing regressions: caption animation, roundtrip, rig render, 3-view project, rig delete, interaction perf, perf connectivity, load benchmark, rotation controls.

## Status

All listed audit items are implemented at 5/5. No deeper parity item remains pending.
