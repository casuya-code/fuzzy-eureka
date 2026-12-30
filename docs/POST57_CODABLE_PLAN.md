# Post-57 Codable Plan (everything that can be built in this repo/environment)

Date: 2026-12-29
Baseline: roadmap queues 1-57 closed, `docs/QUEUE57_CLOSURE_REPORT.md` verdict (3 scoped-verified, 7 partial).
Scope: every open residual-backlog item that can actually be implemented, wired into UI, persisted by the project schema, exported, documented and tested from this workstation (Node + Playwright + Chrome, file:// and local HTTP). Items that need real hardware, external network accounts, or signing certificates are listed in "Not codable here" with the closest verifiable substitute.

## Standing rules for every slice (definition of done)

- Works in UI + playback/render/export where applicable; round-trips through `pack`/`packAsync`/`unpack` with schema normalisation.
- `index.html` and `Flipbook Studio.html` stay byte-identical (`npm run check`).
- Manual updated (`USER_MANUAL_SECTIONS` + version bump + `MASTER FLIPBOOK ANIMATION STUDIO.md`) and AI KB refreshed when UI/features change.
- New/changed behaviour covered by a Node test in `scripts/test_*.js` and/or a Playwright smoke `scripts/smoke_*.py`; add new scripts to `scripts/closure_audit.js` feature-area mapping so the audit stays green.
- Plan queue note updated with what landed, verification and residual limits; no full-parity claim.
- Verification baseline: `npm run check`, `node scripts/closure_audit.js --run-node`, relevant `node scripts/test_*.js`, `python scripts/test_*.py`, targeted `python scripts/smoke_*.py`.

## Ordering principle

Highest leverage first: shared data models that later slices depend on (multi-clip audio model, rich motion/tween model, vector multi-select transform, mesh rig, 3D camera, offline/vector export) come before UI polish. Each numbered item below is one shippable slice.

---

## Wave 1 - Timeline, motion and sound layers (queues 11, 13, 14)

**C1. Motion editor curve completion (q11)**
- Add value-graph mode (value vs value) beside time-graph mode; per-property independent bezier curves editable directly in graph (drag handles), not only through shared `propEase`.
- Curve presets per property/segment (Linear, Ease, Ease In, Ease Out, Ease In-Out, Hold/stepped) and copy/paste of curve between properties/keys.
- Keyframe interpolation modes (hold/linear/bezier) on timeline keys, sampled in `AvaTimeline` so preview = export.
- Files: `js/app/15-timeline-engine.js`, `js/app/01-state-render-timeline.js`, `index.html`/`Flipbook Studio.html`.
- Tests: extend `scripts/test_timeline_engine.js`; new `scripts/smoke_motion_curves.py` (graph mode switch, handle drag changes sampled value, hold key holds value, presets, round-trip, no page errors).

**C2. Tween objects, classic controls, motion guide (q13)**
- Promote a motion/classic span's `tween` object to a visible timeline row/type with inspector (rotateDir, orient, per-segment path ease, keyed path points).
- Per-segment path ease sampled by `AvaTimeline.sampleTweenPath`/`applyTweenToSample` (model already has the field).
- On-stage editable motion path: Playwright smoke for existing drag-middle/add/delete/endpoint behaviour, plus snapping to grid/objects.
- Motion-guide layer workflow: guide layer whose vector path feeds a tweened layer's motion path; guide layers excluded from render/export (like `guide` flag) and persisted.
- Files: `js/app/15-timeline-engine.js`, `js/app/03-motion-tween.js`, `js/app/01-state-render-timeline.js`, `js/app/10-scene-objects.js`, `js/app/04-input-history-tools.js`, HTMLs, schema (`js/app/19-project-schema.js`), `js/app/02-project-audio-export.js`.
- Tests: `scripts/test_timeline_engine.js` (tween path sampling with per-segment ease, guide exclusion), `scripts/smoke_motion_tween_path.py` (new).

**C3. Multi-clip keyed sound layers + Stop-target semantics (q14 model)**
- Replace "one clip per track" with a cue/clip list per audio track in the scene model (migrate legacy single-clip fields with back-compat normalisation).
- Stop markers reference a target cue id (or "all earlier cues on track") so a Stop can end an earlier separate cue; Event/Start remain one-shot, Stream timeline-locked; same scheduling used by live preview, `renderOfflineMix`, WAV/HTML/fast export.
- Keyable per-clip gain/pan (or fade) keys sampled on the 48 kHz grid.
- Files: `js/app/17-audio-mix.js` (pure planner), `js/app/07-stamps-fx-backdrops.js` / `24-export-extras.js` / `02-project-audio-export.js` wiring, schema.
- Tests: extend `scripts/test_audio_mix.js` (multi-cue windows, Stop target, keyed gain); extend `scripts/smoke_audio_mixdown_pass2.py`.

**C4. Per-clip waveform / properties editor + DAW transport polish (q14 UI, q35)**
- Multi-cue waveform lane: select cue, drag start/end, trim/fade handles, per-clip gain/sync/loop/name/color; keyed gain lane.
- Continuous audition transport remains audio-only; add optional "audition follows timeline" and per-track audition exclusion beyond Solo/Mute.
- Files: `js/app/17-audio-mix.js`, `js/app/36-audio-assets.js`, waveform renderer in `01-state-render-timeline.js`/HTMLs.
- Tests: new `scripts/smoke_audio_clips_daw.py`, extend `smoke_audition_transport_pass2.py`.

**C5. Offline mixdown / alignment parity polish (q36)**
- Export HTML: optional compact audio payload (e.g. resampled/quantised or compressed where browser can decode) with size warning instead of always huge uncompressed WAV.
- Fast-export and WAV alignment regression: hold-aware cue offsets, keyed gain, multi-clip trims/fades into `renderOfflineMix` (covered by C3 tests) and add a direct parity test comparing preview scheduling plan vs offline sample placement.
- Real-time MediaRecorder path: capture live audio graph is inherently real-time; documented limit stays, add alignment offset check where browser supports it.
- Files: `js/app/17-audio-mix.js`, `js/app/24-export-extras.js`, `js/app/08-frames-manual-boot.js`.
- Tests: `node scripts/test_audio_mix.js`, `scripts/smoke_audio_export_alignment.py`, `smoke_audio_mixdown_pass2.py`.

---

## Wave 2 - Vector, SVG and guides (queues 15-20)

**C6. Vector multi-selection transform box (q15)**
- Bbox transform box with 8 handles + rotation handle + pivot for multi-selected shapes; drag applies proportional transform to all selected shapes' points, handles, gradient coords, width profiles; undoable single history entry.
- Cross-selection node/handle dragging (drag node moves that node across selected/neighbouring shapes where applicable) or explicitly scope box transform only.
- Files: `js/app/13-vector-path-editor.js`, `js/app/16-shape-engine.js`, `js/app/04-input-history-tools.js`, HTMLs.
- Tests: new `scripts/smoke_vector_multiselect.py`; extend `scripts/test_vector_shapes.py`/`test_shape_engine.js`.

**C7. Stroke width tool + width graph + brush library (q16)**
- Dedicated Width sub-tool: on-canvas per-node width handles/slider, stroke width graph editor in Vector panel, pressure/taper preview.
- Named vector brush library (built-ins + save/delete in localStorage/project) capturing cap/join/taper/profile.
- Files: `js/app/11-vector-strokes.js`, `js/app/13-vector-path-editor.js`, `js/app/16-shape-engine.js`, HTMLs, schema for saved brushes.
- Tests: extend `scripts/test_shape_engine.js`; new `scripts/smoke_vector_width_brush.py`.

**C8. Gradient handles polish (q17)**
- On-canvas gradient stop markers (add at click position, drag stop/offset, delete, reorder), handle snapping to grid/shape nodes.
- Radius/focus clamping edge cases; gradient handles keyboard nudge.
- Files: `js/app/13-vector-path-editor.js`, `js/app/16-shape-engine.js`.
- Tests: new `scripts/smoke_gradient_handles.py`; extend `test_shape_engine.js`.

**C9. User guides, smart guides, measurement, align all (q18)**
- Draggable horizontal/vertical ruler guides stored in project/scene (snap targets, lock/hide/clear), persisted and excluded from render/export.
- Smart guides while moving: alignment to canvas center/edges, other layers/shapes bounds, with on-canvas guide lines and distance/spacing measurements; toggle with Snap objects.
- Extend align/distribute to text objects and general stage selections (reuse `__alignLayers` ergonomics where possible).
- Files: `js/app/01-state-render-timeline.js` (ruler/guides render), `js/app/04-input-history-tools.js` (snap engine), `js/app/37-transform-ergonomics.js`, HTMLs, schema.
- Tests: new `scripts/smoke_guides_snap.py`; extend `test_project_schema.js`.

**C10. SVG import fidelity completion + SVG optimizer + animated SVG export (q19)**
- Import: `<text>`/`<tspan>` to text objects (or glyph outlines), `<pattern>`, `<clipPath>`/`<mask>`, `<use>` instances, nested `viewBox`, basic filter primitives (feGaussianBlur/feOffset/feDropShadow/feFlood/feMerge mapped to layer filters or raster fallback), `transform` edge cases.
- Export: optional SVG optimizer (round coordinates, strip empty groups/metadata, dedupe defs), tweened animated SVG (CSS/SMIL interpolation of transforms/opacity/colors for keyed vector layers, frame-flip fallback for others).
- Files: `js/app/16-shape-engine.js`, `js/app/10-scene-objects.js` / `25-import-extras.js`, `js/app/24-export-extras.js`, HTMLs.
- Tests: extend `scripts/test_shape_engine.js`; new `scripts/smoke_svg_fidelity_pass2.py`, extend `smoke_svg_fidelity.py`.

**C11. Ink bottle / merge drawing completion (q20)**
- Ink bottle options panel: apply stroke / fill / both to click or selection, option to apply to all matching-stroke shapes.
- Merge-shape behavior extended to vector brush strokes and shape tools where geometry is vector (union with selected shape, preserve holes); clear fallback when raster layer.
- Files: `js/app/01-state-render-timeline.js`, `js/app/04-input-history-tools.js`, `js/app/11-vector-strokes.js`, `js/app/30-vector-pathfinder.js`.
- Tests: new `scripts/smoke_ink_merge.py`.

---

## Wave 3 - Rigging and deformation (queues 22-27)

**C12. Weight paint visualization + falloff + mesh-skin vertices (q22, q25)**
- Weight overlay heatmap on selected bone for vector shapes and mesh grid; brush falloff/strength/radius; normalize-on-exit.
- Mesh-skin binding: grid mesh vertices weighted to bones (paint or auto-by-distance), LBS deform mesh; vector shapes can be bound to a mesh for envelope deformation.
- Files: `js/app/05-rig-poses.js`, `js/app/04-input-history-tools.js`, `js/app/01-state-render-timeline.js`, `js/app/21-commands.js`, HTMLs, schema (`boneWeights`, mesh weight map persistence).
- Tests: extend `scripts/test_rig_render.py`? No - extend `scripts/smoke_bone_rig.py`, `smoke_warp_mesh.py`; new `scripts/test_rig_weights.js` for pure deform math if extracted.

**C13. IK constraint polish: pole gizmo, stiffness, chain root/lock (q23)**
- Draggable on-canvas pole target gizmo; multi-iteration pole-vector solve (or 2-bone analytic fallback for 2-bone chains); per-bone stiffness/rotation weight, chain root, lock flags; UI controls.
- Files: `js/app/05-rig-poses.js`, `js/app/04-input-history-tools.js`, HTMLs, schema for constraint fields.
- Tests: extend `scripts/smoke_bone_rig.py`.

**C14. Mesh warp completion: vector/rig mesh, pins, per-frame mesh keys (q24)**
- Cage/FFD warp on vector/rig layers (not only raster), pinned vertices, mesh deformation keyframes per frame with tweening, copy/paste mesh pose.
- Files: `js/app/01-state-render-timeline.js`, `js/app/21-commands.js`, `js/app/04-input-history-tools.js`, schema/timeline keys.
- Tests: extend `scripts/smoke_warp_mesh.py`, `scripts/test_timeline_engine.js`.

**C15. Rig templates editor + library + quadruped polish (q26)**
- User-defined rig templates (save current custom bone config as template, rename/delete, import/export), template picker; optional alternate quadruped silhouette params; poses reference template by id/name with fallback.
- Files: `js/app/06-pose-import-director.js`, `js/app/05-rig-poses.js`, HTMLs, schema.
- Tests: extend `scripts/smoke_rig_presets.py`.

**C16. Rig export parity: SVG filters for rig visuals, vector props option (q27)**
- Document/implement SVG approximations for glow/shadow on rigs (feGaussianBlur/feDropShadow) and optional vectorization of simple rig props where geometry is vector; smear still documented raster/excluded.
- Files: `js/app/01-state-render-timeline.js` (`rigPoseToSVG`), `js/app/16-shape-engine.js`.
- Tests: extend `scripts/smoke_rig_svg_export.py`.

---

## Wave 4 - Text, filters, 3D camera, VFX (queues 28-33)

**C17. Text engine completion (q28)**
- Persist embedded font binaries in project JSON (base64, size cap + warning, round-trip on open); arbitrary vector path attachment for text-on-path; basic shaping improvements (kerning/ligatures where canvas supports, RTL/bidi via direction setting); per-character animation (text animator: per-glyph stagger reveal/offset/opacity keyed or preset).
- Files: `js/app/01-state-render-timeline.js`, `js/app/03-motion-tween.js`, `js/app/19-project-schema.js`, `js/app/02-project-audio-export.js`, `js/app/16-shape-engine.js`.
- Tests: new `scripts/test_text_engine.js` (pure layout/token/shaping helpers), new `scripts/smoke_text_pass2.py`.

**C18. Filter stack + color effects completion (q29, q30)**
- Drag-drop reorder of filter stack items; motion blur as optional stack item (amount/angle); named color-effect/animation presets library with export/import; color effect params (tint/advanced color) keyframeable (color interpolation for tint color, not just numeric).
- SVG export: map stack to SVG `<filter>` where possible (blur, drop shadow, glow, color matrix adjust/tint, bevel/advanced approximated or documented raster fallback), with raster fallback when unsupported.
- Files: `js/app/12-deep-parity.js`, `js/app/07-stamps-fx-backdrops.js`, `js/app/29-ava-action-fx.js`, `js/app/16-shape-engine.js`, HTMLs, schema.
- Tests: extend `scripts/smoke_filter_stack.py`, `smoke_filter_anim.py`, `smoke_color_blend.py`, `smoke_fx_presets_pass2.py`; new `scripts/test_fx_svg_export.js`/smoke.

**C19. True 3D camera + depth sorting (q31)**
- Apply camera rx/ry/persp as a real projected camera plane in `camDraw`/render contract; z-sort layers by `zPos` (stable ties); keyed camera-layer UI (select camera layer, key pan/zoom/angle/rx/ry/persp).
- Preserve vectors in 3D where feasible or keep documented rasterization limit; parity preview/export through shared render path.
- Files: `js/app/03-motion-tween.js`, `js/app/12-deep-parity.js`, `js/app/20-render-contract.js`, `js/app/01-state-render-timeline.js`, HTMLs.
- Tests: extend `scripts/smoke_3d_keyframes.py`, `smoke_3d_layer.py`; new `scripts/test_render_contract.js` cases for 3D camera sampling.

**C20. FX preset capture completeness (q32)**
- Presets optionally capture layer timeline animation (keys/spans) and symbol-linked parameters; per-layer captured thumbnails stored with preset; apply modes extended (`anim`).
- Files: `js/app/12-deep-parity.js` / fx preset module, schema, HTMLs.
- Tests: extend `scripts/smoke_fx_presets_pass2.py`, `test_project_schema.js`.

**C21. VFX optional stretch items (q33)**
- Camera spring for zoom/rotation in addition to x/y; per-bone limb blur masks; HDR/glow-channel mask bloom option; shard-shard collision (spatial grid, deterministic) and material texture editing in live shatter.
- Files: `js/app/29-ava-action-fx.js`, `js/app/03-motion-tween.js`, rig smear code in `01-state-render-timeline.js`, HTMLs, schema.
- Tests: extend `scripts/test_vfx_physics_pass2.py`, `test_animate_upgrades.py`.

---

## Wave 5 - Export extras, performance, desktop (queues 50, 53, 56)

**C22. Export extras completion (q50)**
- GIF: stronger quantization (median-cut/octree per-frame or global palette with dithering), configurable fps/palette; keep delay accumulation.
- Lottie: native easing curves (keyframe in/out tangents), native effect-stack mapping for simple filters, non-linear camera mapping, fewer baked slices.
- Alpha video: in-browser WebCodecs alpha encode (VP9/VP8+alpha in WebM) with ffmpeg script retained as fallback when unsupported; tests skip gracefully where codec unavailable.
- Files: `js/app/24-export-extras.js`, `js/app/17-audio-mix.js`, HTMLs.
- Tests: extend `scripts/test_export_extras.js`, `scripts/smoke_export_extras.py`; new `scripts/smoke_export_extras_pass2.py`.

**C23. Performance: partial stage redraw + worker/offscreen evaluation (q53)**
- Route stage redraw through dirty-rect tracker for overlay-only changes (selection handles, cursor, fields) where full compose is not needed; expose stats and correctness fallback.
- Prototype OffscreenCanvas/worker thumbnail composition guarded by feature detection with parity fallback; keep main-thread default if worker init fails.
- Playwright mobile device-profile emulation (viewport, touch, DPR, CPU throttling) benchmark; physical Android device remains manual.
- Files: `js/app/45-performance.js`, `js/app/01-state-render-timeline.js`, `scripts/benchmark_midrange_android.py`, `css/app.css`.
- Tests: extend `node scripts/test_performance.js`, `scripts/smoke_performance_pass2.py`.

**C24. Desktop shell packaging code (q56)**
- Add electron-builder config and npm scripts in `desktop/electron/package.json` (Windows nsis/portable, mac dmg/zip, linux AppImage/deb), icon resources, file-association declarations + `open-file` handling in `main.cjs`, auto-update wiring (electron-updater, disabled by default / env-gated), code-sign env wiring (no certificates here).
- Produce an unsigned local build only if npm/electron download works; otherwise verify config via dry-run/lint and document the exact manual publish/sign steps.
- Files: `desktop/electron/*`, `desktop/README.md`, maybe `.github/workflows`.
- Tests: Node config validation test `scripts/test_desktop_packaging.js` (config shape, file associations, preload/main syntax, updater gating); smoke that shell opens HTML and PWA/service-worker still passes.
- Not verifiable here: code signing/notarization, auto-update server, installer run on clean OS, real OS association registration (documented manual checklist).

---

## Wave 6 - External services and devices (codable parts)

**C25. Pose Capture offline/real-model flow (q48/49 residual)**
- Vendored MediaPipe assets already exist in `js/vendor/mediapipe` (`pose_landmarker_lite.task`, wasm). Add Playwright smoke driving local asset mode end-to-end with a synthetic/fake camera (`--use-fake-device-for-media-stream`, fake capture file) or an uploaded test video, validating inference, framing, QA plan, rig key creation, undo. Add graceful timeout/retry and model-load error UI.
- Real human clips / mobile device quality tuning remain manual (checklist).
- Files: `js/app/18-pose-capture.js`, `js/app/44-pose-capture-qa.js`, tests.
- Tests: new `scripts/smoke_pose_capture_offline.py` (skip model inference only if browser cannot run wasm inference headlessly; assert asset probe + fallback paths at minimum).

**C26. Microphone recording + audio permission flow tests**
- Playwright with fake media stream flags: Record/Stop produces a `recording` asset and places it; denied-permission path via stubbed `getUserMedia` rejection shows fallback message. Browser codec matrix fallback handling.
- Files: `js/app/36-audio-assets.js`.
- Tests: extend `scripts/smoke_audio_lib_pass2.py` or new `scripts/smoke_audio_record_fake.py`.

**C27. AI assistant / Director offline contract hardening**
- Mocked-fetch tests for Groq/AI-Director request/response parsing, timeout/retry/error UI, script-safety validation of returned scene JSON; prompt/version metadata. Live calls stay untestable without API keys.
- Files: `js/app/06-pose-import-director.js`, `js/ai-assistant.js`, `api/*`.
- Tests: new `scripts/test_ai_director_contract.js` (pure request/response parser + mocked fetch), extend closure smoke.

---

## Wave 7 - Closure refresh

**C28. Re-run closure and documentation**
- Update `scripts/closure_audit.js` mappings for all new modules/tests/smokes, regenerate `docs/QUEUE57_CLOSURE_REPORT.md` (or a post-57 report referencing this plan), update plan queue notes and residual backlog with new limits, refresh manual/master/AI KB versions, verify HTML sync.
- Full suite: `npm run check`, closure audit, all Node/Python/Playwright tests.

---

## Not codable here (needs hardware, accounts, certificates or external services)

| Item | Why | Closest verifiable substitute |
|---|---|---|
| Physical mid-range Android benchmark | no physical device | Playwright mobile emulation + existing throttled proxy script |
| Live Groq/AI-Director network calls | no API key/network guarantee | mocked fetch contract tests (C27) |
| Real camera/mic/MediaPipe on a physical device | permissions/hardware | vendored local assets + Chrome fake media stream (C25/C26) + manual device checklist |
| Code signing/notarization, auto-update server | certificates/accounts | builder config + env-gated updater code + manual publish checklist (C24) |
| Clean-OS installer verification, real OS file-association registration | clean machines unavailable | config/unit validation + manual checklist (C24) |
| Real-world PSD/AI corpus fidelity | proprietary fixtures unavailable | synthetic fixtures already covered; document solutions |
| Full Adobe Animate behavioral parity (e.g. arbitrary ActionScript, proprietary brush engine) | out of project scope by design | keep explicit scoped limits; no parity claim |

## Suggested execution order

C1 -> C2 -> C3 -> C4 -> C5 -> C6 -> C7 -> C8 -> C9 -> C10 -> C11 -> C12 -> C13 -> C14 -> C15 -> C16 -> C17 -> C18 -> C19 -> C20 -> C21 -> C22 -> C23 -> C24 -> C25 -> C26 -> C27 -> C28.
C1/C2/C3/C6/C12/C19/C22 can be parallelized if separate branches are used, but C3 precedes C4/C5 and C12 precedes C13/C14.
