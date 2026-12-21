# Animate Workflow Upgrade Audit

Active code lives in `js/app/*`; `js/app-core.js` is reference-only. This file keeps the full audit questions and the implementation status after the upgrade pass.

Scale: `1` absent · `2` placeholder/docs only · `3` partial but usable · `4` workflow-ready · `5` Animate-level.

| Area | Before | Now | Notes |
|---|---:|---:|---|
| Rigging, bones, character control | 3 | 4 | IK, pins, sockets, parent-child follow |
| Timeline, motion, impact | 4 | 4 | Holds, on-twos, remap, hit-freeze, onion |
| Camera, effects, desktop interaction | 3 | 4 | Follow, flash shake, masks, shatter, directional blur |
| Asset workflow, audio, export | 3 | 4 | Editable vector strokes, waveform scrub, dialogue gain |

## 1. Rigging, bones & character control

- **Inverse Kinematics (IK) & Pinning — IMPLEMENTED (4/5).** `solveIK()` handles hand/foot IK; double-click a joint to pin/unpin at its canvas position. Pins persist in rig poses, survive copy/lerp/save/open, and constrain joint drags, whole-rig moves, and rotate/scale. Test: `scripts/test_animate_upgrades.py`.
- **Parent-Child Hierarchy & Hand-Socketing — IMPLEMENTED (4/5).** Rig layers still have R/L hand sockets with attach/detach/throw. Any raster layer can now bind to any parent layer and socket; the child follows the parent socket at render time without baking coordinates. No automatic pickup collision or foot sockets yet.
- **Nested Symbols & Reusable Cycles — IMPLEMENTED (3/5).** `Cycle from range` captures a frame range into an independent looping container with its own transform, rate, offset, opacity, play/pause, and duplicate. It is render-time, not an editable nested timeline.

## 2. Timeline, motion & impact mechanics

- **Frame-by-Frame vs. Tweening Hybrid — IMPLEMENTED (4/5).** Frame holds, FPS, generated tweens, shape tween, motion paths, and easing remain. Added global on-twos, range on-twos, slow burst, hitstop, custom hold, and per-segment remap. In-betweens are still baked.
- **Smear Frames, Squash & Stretch — IMPLEMENTED (4/5).** Smear and motion trail remain. Added one-click Squash, Stretch, and Reset for the selected rig; stretch is saved and interpolated, deformation is render-only so source poses stay clean.
- **Hitstop, Time-Remapping & Onion Skinning — IMPLEMENTED (4/5).** Hit-freeze inserts 3 hold frames, onion skin supports 0-3 adjacent frames. New timing buttons apply named slow/fast/hitstop/custom remaps over the From/To range.

## 3. Camera, effects & desktop-environment interaction

- **2D Virtual Camera & Impact Shake — IMPLEMENTED (4/5).** Keyed pan/zoom/rotation with easing remains. Added `Follow rig` (tracks the active rig hip) and `Shake on flashes` (deterministic shake on flash frames). Track target is fixed to the rig hip, not arbitrary objects.
- **Filters, Glows & Compositing — IMPLEMENTED (4/5).** Existing opacity, blend, glow, blur, and chroma remain. Added directional velocity blur, per-layer shadow amount/offset, and live alpha masks. Full light-source shadows are not present.
- **UI Props, Masks & Destructible Environment — IMPLEMENTED (4/5).** 53 UI stamps, fake windows/popups, desktop backdrops, lasso cut, and debris remain. Added live masking and `Shatter UI`, which draws 8 frames of shards with border bounce. Shards are baked, not a live rigid-body system.

## 4. Asset workflow, audio & export

- **Vector Brush Feel & Line Weight — IMPLEMENTED (4/5).** Raster brush keeps pressure sensitivity, variable width, and smoothing. Added a `Vector` tool with editable bezier-style nodes, saved per frame/layer, and included in save/open, duplicate frame, and undo/redo. It is not a full Animate brush/path editor.
- **Frame-Accurate Audio Sync — IMPLEMENTED (4/5).** Dialogue/music/FX tracks, exact-frame FX clips, delays, waveform frame grid/playhead, and MP4/WebM with sound remain. Added waveform click-to-scrub and a dialogue volume slider used by playback and export.

## Maintainability rules

1. Features live in small modules under `js/app/` (`09-studio-controls.js`, `10-scene-objects.js`, `11-vector-strokes.js`), not long additions to older files.
2. Older modules only expose short hook calls.
3. `index.html` and `Flipbook Studio.html` stay synchronized.
4. Each upgrade batch gets a focused browser regression test.
5. Cache-busting query is bumped when loaded JS/CSS changes.
6. Exact reel text, 53 stamps, generated music/SFX, and MP4 export are preserved.

## Remaining deeper parity

- Editable nested timelines inside a cycle.
- Arbitrary camera follow targets and true collision-driven shake.
- Automatic prop pickup and foot/arbitrary sockets.
- Full light-source shadows and true velocity-based motion blur.
- Live rigid-body shatter instead of baked shards.
- Full Animate-style brush node/path editing.
