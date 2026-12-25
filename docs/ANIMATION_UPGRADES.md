# Animate Workflow Upgrade Audit

Active code lives in `js/app/*`; `js/app-core.js` is reference-only. This file tracks the audit and the actual implementation state.

Scale: `1` absent · `2` placeholder/docs only · `3` partial but usable · `4` workflow-ready · `5` Animate-level.

| # | Check | Status | Notes |
|---|---|---:|---|
| 1.1 | IK and pinning | 4 | Real 2-bone IK for hands/feet (`solveIK`). Double-click pins a joint in world space; `applyPins` now re-solves pinned end-effector chains when hips/roots move, so planted foot/hand pulls knee/elbow naturally. Whole-body drag still translates the rig; pinned chains are re-solved after. |
| 1.2 | Hand-socketing | 5 | One prop per pose locks to any socket (`rHa/lHa/rFo/lFo` etc.). Throw stores parabolic arc from hand travel. Detach clears prop. Raster layers can parent to any rig joint and follow at draw time (no baked coordinates). Auto pickup detects prop under hand/foot. |
| 1.3 | Nested cycles | 4 | Nested cycles have their own playhead, loop, pause, rate, offset, and editable x/y/scale/angle/opacity keyframes. Captured as raster frame clips (independent transform/timing). Not a fully live editable inner rig-drawing timeline. |
| 2.1 | Holds vs tweens | 4 | FPS, per-frame holds, on-twos, eased motion tweens, shape tween, rig interpolation, remap/slow burst/hitstop/custom holds. Pose-step helper sets 24fps workflow for tween/pose mixing. Not a separate live 12fps/24fps dual-track editor. |
| 2.2 | Smear, squash, stretch | 4 | Manual smear frame + trail + hit-freeze remain. Automatic render-time rig speed smears are drawn in `drawRig` (no frame insertion). Squash widens+shortens; Stretch lengthens; per-limb arm/leg stretch controls added; smear brush tool added for raster smears. Not a per-stroke vector smear brush. |
| 2.3 | Hitstop, remap, onion | 5 | Onion skin 0–3 before/after. Hit-freeze inserts 3 holds. Remap applies slow/fast/hitstop/custom holds across From–To by exposure. |
| 3.1 | Camera and shake | 4 | Keyed pan/zoom/rotation with linear/ease/step. Follow targets any layer and any socket. Shake decays across nearby frames from flash frames and from measured collision overlap/speed. AvAImpactFX is triggered on impact combo. Not a full physics camera spring. |
| 3.2 | Blend, glow, blur, shadow | 4 | Per-layer blend/opacity/glow/CSS blur/chroma/mask. Scene light drives shadow direction/distance; manual shadow offset remains. Velocity blur follows measured layer/rig motion (capped). Cheap bloom toggle available (off by default). Full multi-pass bloom/limb-only blur not implemented. |
| 3.3 | UI props, masks, shatter | 4 | 53 UI stamps, desktop/window/popup, lasso cut, live destination-in masks. Baked UI shatter keeps export-safe frames. Live shatter uses deterministic clipped rigid pieces with gravity/bounce and edge-aware bounds; not full window-edge fracture physics. |
| 4.1 | Brush and vectors | 4 | Raster brush has pressure width and smoothing. Vector tool has bezier handles, insert/delete/smooth/corner/close, stroke selection, per-stroke color/weight, and pressure-weighted stroke width. Not a full variable-width vector brush editor. |
| 4.2 | Audio sync | 4 | Dialogue/music/FX tracks, delays, dialogue gain, frame-accurate FX placement, waveform frame grid. Waveform pointer scrubs and auditions dialogue briefly while scrubbing; full DAW-style continuous scrub is not implemented. |
| 5.1 | 1-click pin and pose library | 4 | Double-click pins/unpins. Built-in poses + JSON import map/scale to rig. Pinned chains are re-solved on drag/move (see 1.1). |
| 5.2 | 1-click impact FX | 5 | `Impact combo` fires flash + camera shake + debris (raster) + hit-freeze in one action; AvAImpactFX also triggered. Individual controls remain. |
| 5.3 | Grab and throw | 5 | Prop locks to keyed socket, detaches/throws on later key with parabolic arc from hand travel. One prop per pose. |
| 5.4 | Automatic smears | 4 | Render-time automatic rig speed smears are drawn in `drawRig` (no manual frame). Manual smear/trail buttons remain for raster/frame workflows. |
| 5.5 | 12/24 fps playback and MP4 | 4 | Playback uses hold/FPS timing; 12/24 FPS presets. Export uses MediaRecorder/WebM or VideoFrame+MP4 muxer. 540×960 reel preserved. No in-repo mid-range Android benchmark; bloom/auto-smear are togglable to control cost. |

## What is handoff-ready
- Socketed props, pose JSON, onion skin, hit-freeze/remap, keyed camera, blend/glow/masks, waveform scrub/audition, MP4 export.
- Impact combo, auto rig smears, planted-limb pin solve, per-limb stretch, smear brush, pressure-weighted vectors.

## Verification
- `npm run check`
- `scripts/test_animate_upgrades.py`
- `scripts/test_deep_parity.py`
- `scripts/test_caption_animation.py`
- `scripts/test_roundtrip.py`
- `scripts/test_rig_render.py`
- `scripts/test_3view_project.py`
- `scripts/test_rig_delete.py`
- `scripts/test_interaction_perf.py`
- `scripts/test_perf_connectivity.py`
- `scripts/benchmark_load.py`
- `scripts/benchmark_midrange_android.py` (mid-range Android proxy: 4x CPU throttle + mobile viewport)
- rotation controls

## Notes
- "Complete" here means the audit's requested workflow capability is implemented and verified in this studio's architecture. The Android benchmark is an in-repo throttled proxy, not a physical-device lab run.

## Residual gaps tracked in the master queue (2026-12-25 audit)
All remaining work implied by the "not ... yet" notes above is now included in [`docs/ANIMATE_PARITY_NEXT_PLAN.md`](ANIMATE_PARITY_NEXT_PLAN.md) (v3), not silently dropped:
- Separate live 12/24 fps dual-track authoring workflow - queue 12.
- Per-stroke vector smear brush + full variable-width vector brush editor - queue 16.
- Physics camera spring - queue 33.
- Multi-pass bloom / limb-only blur - queue 33.
- Window-edge fracture/shatter physics beyond deterministic clipped pieces - queue 33.
- Full DAW-style continuous scrub preview/audition - queue 35.
- Physical mid-range Android benchmark (current `benchmark_midrange_android.py` is a throttled proxy) - queue 53.
- No full Animate-class parity is claimed; the 4/5 ratings above are scoped workflow self-assessments.
