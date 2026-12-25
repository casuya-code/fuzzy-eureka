# Animate-Class Master Plan (v4 - single source of truth)

Date: 2026-12-25
Status: execution-ready. This is the **one master plan MD** for the repo; the former roadmap, upgrade-audit, and pose-capture plan files are merged below as appendices and removed as separate files. This plan does **not** claim Animate parity is complete.

## How to use this plan
- Work straight down **Direct execution order (all remaining work)** below, one verified slice per step. Do not pause to re-summarize partial status.
- Every item is either marked **DONE (verified in code)** in the shipped catalog, or listed in the execution order below. Items from every `.md` plan in the repo are included (see source reconciliation).
- After every slice: update manual (`USER_MANUAL_SECTIONS` + `USER_MANUAL_VERSION` + `MASTER FLIPBOOK ANIMATION STUDIO.md` + AI KB when UI/features change), keep `index.html` and `Flipbook Studio.html` identical, run `npm run check` and relevant tests/smokes.
- Do not touch unrelated untracked fixture files (`great-mb-heist-*.json`, `_ids.txt`, `_used_ids.txt`, screenshots/output files).
- Goal is **Animate-class workflow parity** in stages (not Adobe branding/trademark claims).

## Verification baseline (run after relevant slices)
- `npm run check` (JS syntax + HTML sync)
- `node scripts/test_shape_engine.js`
- `node scripts/test_audio_mix.js`
- `node scripts/test_timeline_engine.js`
- `python scripts/test_deep_parity.py`
- `python scripts/test_animate_upgrades.py`
- `python scripts/test_roundtrip.py`
- Targeted Playwright smoke for the changed UI/behavior (Chrome: `C:\Program Files\Google\Chrome\Application\chrome.exe`)

## Verified shipped foundations (do not re-implement)
These are present in code and manual; they are listed so the queue only contains real remaining work. Each still has scoped limits noted in the queue where applicable.

- **Project/save model:** `.flipbook.json` v2/tlv1 pack/unpack, legacy/scene-script/rig-spec load, autosave; frames include per-frame canvases, layer transforms, vector paths, text objects, rig keys, labels/comments/tags, captions, FX clips, audio data.
- **Symbols foundation:** `UP.syms` library objects (`id`, `type:'graphic'`, frames, `srcFrames`/`srcLM`, default transform), `project.symbols`/`syms` alias round-trip; instance layers referencing `symId` rendered live from definition (`drawSymbolLayer`) with X/Y/scale/angle/speed/start/opacity/loop(loop/once/single)/blend; edit-in-place breadcrumb (Edit/Save/Exit, source guard, nested edit guard, scene/export blocked while editing); Place instance / Convert layer to symbol / Retarget / Pick from layer / Find instance / rename / duplicate / delete usage-guard / instance counts; legacy nested-cycle timeline editing (capture/open/save/play/pause/rate/offset/key).
- **Drawing/brush:** smooth rope stabilizer via Smoothing slider; pointer pressure, taper presets, brush presets (ink/pencil/marker/soft-style defaults saved in localStorage); brush size/opacity, smear brush, motion trail, hit-freeze, 12/24 step presets.
- **Vector:** closed shapes with solid/linear/radial fills, gradient stops editor (offset/color/alpha, add/remove, swap, sorted stops), fill tool on vectors + raster fallback; contour fill with gap close; boolean Union/Subtract/Intersect (`polygon-clipping`, holes preserved); editable Bezier paths (insert/delete/smooth/corner/close/simplify/reverse/duplicate/delete); stroke style/caps/joins basic; variable stroke width profiles (presets + per-node widths, pressure/taper approximation, SVG per-segment approximation); basic multi-select basics; shape move/scale/rotate handles; center/flip H/V; gradient on-canvas handles (linear/radial endpoints + radius; stops still panel-edited); grid/center/edge/vector-node/shape-bounds/text-anchor/layer-bounds snapping; SVG import (paths incl. arcs, rect/circle/ellipse/line/polygon/polyline, styles/inheritance/opacity/display-none, gradients with units/transform/href, transforms/groups) and SVG frame/sequence export; vector shape tween scoped v2 (same-topology morph, ease, point-pair hints, width-profile interpolation).
- **Timeline:** layer transform keys/spans, camera keys/custom cubic easing, ease graph preview, timeline Node engine + undo; motion editor panel (property graph, key add/update/delete, jump, value drag, retime drag, Shift/box multi-key select, bulk delete, single/range key copy/paste incl. spans, draggable bezier tangent handles for segment ease); multi-frame selection (Shift range), frame copy/paste, insert/remove/duplicate/reverse range with key/camera/FX/caption remap; labels/comments/color tags, tag-range, tag panel + colored strips, label navigation; range highlight; layer timeline rows + saved spans; folder parent/child nesting (depth indent, collapse hides descendants, recursive lock propagation, cycle guard, drag onto folder, solo propagation to descendants); mask layers (type flag, mask-role badge, mask stack add/remove/reorder, drag-source linking, ML, guide/mask badges, multi-mask render); motion path from preset or selected vector path with tangent Orient (+offset); shape tween raster basic; per-layer guides/wireframe/onion (prev/next, mode, alpha, tint, keyframes-only, onion saved settings).
- **Audio:** dialogue/music/FX tracks + frame FX clips, sound delay, scene fade in/out, mute, pan, volumes persisted; per-track mixer model (`js/app/17-audio-mix.js`) with Solo/Fade/Trim, live playback scheduling, fast/offline export envelopes (linear ramps, FX fade/trim planning), waveform scrub + Alt/Shift range + edge drag, trim/fade handle markers basic; lip-sync 4-shape Apply-to-range with normalized amplitude, hysteresis, attack pop, chatter suppression.
- **Rigging/pose:** 14-joint stickman rig, IK drag, double-click pins + planted chain re-solve (`applyPins`), Flip Bend/pole, per-limb stretch, pose keys/clear/reset/interpolate, pose presets save/delete/import, prop socket/throw/detach/auto-pickup, auto speed smears, rig render in preview/export, rig pose markers on frame strip, camera follow rig/target/socket.
- **Text/captions/FX/camera:** editable text objects (font/size/align/outline/LH/opacity/fill/stroke, select/drag/nudge/edit/apply/delete/duplicate/front/back, rasterize, bitmap text-to-vector trace, glyph outline vectors from loaded font, Text SVG, center X/Y, persisted/exported); captions with animation; layer blend modes + opacity/blur/chroma/sat/hue/brightness/contrast/invert/glow, quick FX presets, Reset/Copy/Paste FX, flip H/V, reset transform; layer Depth parallax; camera keys pan/zoom/angle with follow/shake/collision/box overlay + on-stage key dots drag; 53 UI stamps, backdrops, windows/popups, shatter, debris styles, impact combo; starter templates Desktop fight (AvA), Popup smash, Dialogue scene; swatches with +Color/Clear persistence.
- **Export/interop:** PNG frame, spritesheet, PNG sequence ZIP + import sequence, alpha toggle, WebM/MP4 fast + offline film export with mix, standalone HTML playback (flattened frames, play/pause/scrub - not interactive runtime), SVG frame/ZIP sequence, project JSON save/open, text SVG.
- **AI:** lazy AI panel + Groq proxy + local assistant actions, Director Coach plan/steps/guide overlay/progress/mismatch/local fallback, Project QA review; **Pose Capture AI MVP** (`18-pose-capture.js`, `pose-lab.html`): lazy MediaPipe Pose Landmarker load on click, CDN + local vendor fallback, GPU->CPU, webcam/uploaded video/uploaded image sources, uploaded-video deterministic seek sampling, 33->14 mapping, smoothing/confidence, mirror/preview, Apply frame / Apply + Next, countdown/record keyframes, auto-create rig, Reset/Recenter/Copy/Download pose JSON, busy/playback/procedural guards, on-device only.
- **Perf groundwork:** lazy MP4 muxer/AI/MediaPipe loads, deferred audio decode, idle waveform draw, debounced heavy autosave, benchmark scripts (`benchmark_load.py`, `benchmark_midrange_android.py`).

## Source reconciliation (all `.md` plans audited)
| Markdown file | Plan content found | Where it lives in this plan |
|---|---|---|
| This file (original next-plan v1/v2) | Original 11 workstreams (symbols, brush, vector, timeline, rigging, text/filters/camera, audio, runtime, workflow polish, interop, desktop/perf) + OSS inspiration map | All done items in shipped catalog; all remaining items in queue below. |
| Roadmap (merged into Appendix C below) | Phase 0 schema/deterministic export/renderer contract; Phase 1B ink bottle/merge/snap/guides; Phase 1C SVG fidelity + animated SVG + vector optimization + pending `scripts/test_vector_shapes.py`; Phase 2 symbol library mgmt/types/vector-preserving/nested replacement; Phase 3 motion tween objects/classic controls/on-stage path/edit-multiple-frames/sound sync modes; Phase 4 arbitrary skeleton/mesh/weights/pose refs/export parity; Phase 5 filter stack/color effects/3D/dynamic text/font embedding/text-on-path; Phase 6 sync modes/continuous scrub/shared sample-accurate mixdown/audio mgmt+recording; Phase 7 PSD/AI, GIF/alpha, runtime scripts/components/preloaders/JS API, FLA/XFL/SWF; Phase 8 desktop shell, pro panels, plugin/macros, performance/memory/mobile, accessibility/localization/onboarding; progress log limits | Queue items 1-57 (see source tags). Its 2026-12-22 scope freeze is superseded by this plan. |
| Pose Capture plan (merged into Appendix B below) | Pose Capture remaining QA/tuning/framing/deterministic sampling/offline assets/UX/tests; Phase 3 Background Removal | Queue items 48-49. Its Phase 0/1/2 pose capture + reference video/image pose extraction is in shipped catalog. |
| Workflow upgrade audit (merged into Appendix A below) | Notes call out non-level-5 gaps: no full physics camera spring, no multi-pass bloom/limb-only blur, no window-edge fracture physics, no full variable-width vector brush editor/per-stroke vector smear brush, no full DAW continuous scrub, no 12/24 dual-track editor, no physical Android benchmark | Queue items 12, 16, 33, 35, 53. |
| `MASTER FLIPBOOK ANIMATION STUDIO.md` / `README.md` / `CONTRIBUTING.md` / `SECURITY.md` / vendor README | No separate plan backlog; user manual/usage/process/security only | Not plan docs; not merged here (manual update is part of each future slice's Definition of done). |

## Open-source inspiration coverage (ideas, not clones)
| Source | Borrowed idea | Covered by |
|---|---|---|
| Wick Editor | Reusable symbol clips, live instance editing, simple library UX, timeline-friendly sound/actions | Shipped catalog (instances/edit-in-place) + queue 3-7, 14, 43-47 |
| Synfig Studio | Parameter tweening, motion graph/value control, deformation later | Shipped motion editor baseline + queue 11, 24-25 |
| Tahoma2D / OpenToonz | Palette/style discipline, camera/parallax depth, gap-close/fill discipline | Shipped contour fill/layer depth/swatches + queue 18, 31, 38 |
| Pencil2D | Fast frame-by-frame ergonomics, simple defaults | Shipped onion/starter templates + queue 39-41, 42, 53 |
| Krita | Brush feel: stabilizer, pressure/size dynamics, presets | Shipped brush stabilizer/pressure/taper/presets + queue 16, 38 |
| Glaxnimate | Vector keyframe/transform UX, portable motion | Shipped vector path/fill/SVG basics + queue 1, 15, 17, 19, 50 |
| Friction / enve | Small motion-graph and transform-handle UX | Shipped graph keys/tangent handles + queue 11, 15, 39 |
| TupiTube | Beginner templates/starters and approachable onboarding | Shipped 3 starter templates + queue 7, 40, 42 |

## Direct execution order (all remaining work)
Each numbered item is one slice in order. Source tags: `NP` = original next-plan section, `RM` = roadmap phase, `FU` = FUTURE_PLAN, `AU` = upgrade-audit note, `OSS` = open-source idea.

### A. Project foundation
1. **Project schema v3 + interchange validation/migrations** - versioned pack/unpack (fix Save forcing `v:1` over v2 output), open-time validation with plain-language errors, migration chain for v1/v2/tlv1 + old nested-cycle projects, round-trip tests. `[NP 10.4, RM Phase 0]`
2. **Deterministic render/export contract** - a single frame-at-`tFloat` sampling/render path shared by preview, PNG, SVG, video and future runtime; document export parity and add tests for frame/time sampling. `[RM Phase 0]`

### B. Symbols and library
3. **Vector-preserving symbol capture/definitions** - create symbol from selection/frame range without rasterizing vector content; definitions keep editable vector/layer/timeline data and render live in instances; old raster symbol/nested-cycle projects still load. `[RM Phase 2, NP 1.1]`
4. **Symbol types: Graphic / Movie Clip / Button foundations** - type field/UI + playback semantics for Graphic vs Movie Clip; Button state model (`idle/play/hover/down`) ready for runtime (queue 43). `[RM Phase 2, NP 1.1]`
5. **Symbol library management panel** - folders, rename, duplicate, delete, instance counts/usage list, library organization (reuse existing usage guard). `[RM Phase 2]`
6. **Retire legacy nested-cycle capture path onto symbol system** - new captures use symbol definitions/timelines; existing nested-cycle data keeps loading and editing. `[RM Phase 2]`
7. **Unified library/assets panel** - one place for symbols, stamps/props, imported images/audio/fonts, reusable poses/rig presets, with insert/replace/remove. `[NP 9.2, OSS Wick/TupiTube]`

### C. Timeline and motion depth
8. **Folder block reorder + multi-select layer drag** - moving a folder moves its descendants as a block; multi-select layers/folders drag together; nesting/ungroup polish. `[NP 4.1]`
9. **Mask-layer semantics/UI completion** - full mask-layer object/relationship model, nested/multi-mask compositing rules, layer-type parity beyond the current lightweight mask flag/role stack. `[NP 4.2]`
10. **Shape tween v2 completion** - automatic point-topology remap/insertion, multi-shape correspondence, full shape-hint editor UI beyond paired selectors, live preview/scrub of vector shape tweens. `[NP 4.4, OSS Synfig]`
11. **Motion editor completion** - independent per-property value bezier curves separate from time easing, graph-side span editing, full multi-key box-transform tools (current keys/tangent handles/copy-paste stay). `[NP 4.5, OSS Synfig/Friction/enve]`
12. **Timeline operations completion** - drag-box and discontinuous multi-frame selection, thumbnail drag-reorder, edit-multiple-frames mode, 12/24 dual-track authoring workflow; preserve key/FX/camera/caption remapping. `[NP 4.6, RM Phase 3, AU 2.1]`
13. **Motion tween objects + classic tween controls + on-stage editable motion path** - proper tween objects on timeline, classic tween controls, draggable on-stage path with per-segment handles/ease (current preset/vector-path motion + Orient stays). `[RM Phase 3]`
14. **Timeline sound layers with sync modes** - Event / Start / Stop / Stream sync behavior tied to timeline frames/playback/export. `[RM Phase 3/6, OSS Wick]`

### D. Drawing and vector workflow
15. **Vector transform box + multi-select hardening** - on-canvas bounding box for multi-shape selections, node/handle drags across selection, selection list, pivot/anchors; align/distribute basics (shared with queue 18). `[NP 3.1, OSS Glaxnimate/Friction]`
16. **Stroke width tool/profile completion + vector brush** - interactive width tool, cap/join controls in UI, profile editor beyond presets, variable-width vector brush editing and per-stroke vector smear brush (raster smear stays). `[NP 3.2, RM Phase 1B, AU 4.1/2.2]`
17. **Gradient handles polish** - on-canvas draggable stop markers/reorder, handle snapping/grid awareness, gradient radius/endpoint edge cases; keep stops editor + SVG stop-opacity output. `[NP 3.3]`
18. **Guides/smart guides + snap completion + align/distribute** - user guide lines, smart object-to-object guides, richer snap targets, align/distribute actions for selection/text/layers; keep grid/center/node/bounds snapping. `[NP 3.6, RM Phase 1B, OSS Tahoma2D]`
19. **SVG fidelity completion + animated SVG export** - import text/filters/patterns/clip-mask paths/`<use>`/nested viewBox; export fidelity polish; animated SVG (SMIL/CSS/runtime) and vector optimization; keep content editable where feasible. `[NP 3.7, RM Phase 1C, OSS Glaxnimate]`
20. **Ink bottle + merge/object drawing modes** - ink bottle style transfer and merge/object draw modes; gap-close contour fill/booleans remain. `[RM Phase 1B]`
21. **Dedicated vector Playwright regression script** - add `scripts/test_vector_shapes.py` promised by roadmap Phase 1A checklist (render, fill, undo, transform, SVG, round-trip) plus browser coverage for new vector slices. `[RM Phase 1A checklist]`

### E. Rigging and deformation
22. **General bone layer tool + rig UX hardening** - arbitrary skeleton hierarchy, parent/child chains, length/rotation limits, IK/FK modes, bone creation/selection UI; keep existing stickman rig. `[NP 5.1, RM Phase 4]`
23. **IK constraints + pole targets** - explicit constraints and pole targets for arm/leg chains beyond current 2-bone IK + Flip Bend/pins. `[NP 5.2]`
24. **Mesh/envelope warp** - lightweight pinned mesh/grid deformation with handles, bindable to bones; optional/lazy-evaluated for performance. `[NP 5.3, RM Phase 4]`
25. **Weight painting + weighted binding** - vertex/handle weight editing and weighted vector/raster binding to bones/mesh. `[NP 5.4, RM Phase 4]`
26. **Rig presets/templates + full pose library refs** - humanoid/quadruped rig presets; pose library references full rig/pose/symbol assets, copy/paste pose, animation sharing. `[NP 5.5, RM Phase 4]`
27. **Rig renderer/export parity** - rig visuals consistent across preview, PNG, SVG (vector output where feasible) and video. `[RM Phase 4]`

### F. Text, filters, compositing and camera
28. **Text engine completion** - static/dynamic/input text, font embedding, kerning/leading polish, text-on-path, glyph outline hole/accuracy polish; keep current editable text objects/bitmap trace/glyph outlines/Text SVG. `[NP 6.1/6.2, RM Phase 5]`
29. **Filter stack UI per layer** - ordered stack with reorder for drop shadow, blur, glow, bevel, gradient glow, color adjust; keep existing flat layer FX fields compatible. `[NP 6.3, RM Phase 5]`
30. **Advanced color effects + blend parity** - tint/brightness/alpha/advanced color transforms and full blend-mode parity across preview/export. `[RM Phase 5]`
31. **3D / 2.5D camera + layer transforms** - X/Y/Z rotation/translation, perspective, keyed camera layer, parallax depth polish (existing layer Depth + pan/zoom/angle camera stays). `[NP 6.4, RM Phase 5, OSS Tahoma2D]`
32. **Custom/saved blend + effect presets** - save/reuse/stack presets on top of existing quick FX presets. `[NP 6.5]`
33. **Camera/VFX physics polish (optional stretch)** - physics camera spring follow, multi-pass bloom / limb-only blur options, window-edge fracture/shatter physics beyond current deterministic pieces. `[AU 3.1/3.2/3.3]`

### G. Audio production
34. **Waveform region selection/markers UX** - drag-select region, loop-range playback, richer read-only/editable markers; keep scrub/Alt-Shift/edge drag + trim/fade markers. `[NP 7.3]`
35. **Continuous scrub preview + audition + range playback** - full DAW-like dual-mode scrub/audition and loop/range playback; existing brief audition stays. `[RM Phase 6, AU 4.2]`
36. **Sample-accurate offline mixdown + alignment polish** - shared MP4/WebM/runtime mix path, sample-accurate placement of trims/fades/envelopes/FX clips/scene Fade; keep linear-ramp envelope planning. `[NP 7.4, RM Phase 6]`
37. **Audio asset management + recording + advanced lip-sync** - import/manage formats in library, recording if feasible, per-clip properties; viseme/phoneme lip-sync mapping beyond 4 mouth shapes. `[RM Phase 6, NP 7.5, FU]`

### H. Workflow polish
38. **Palette/swatches + saved styles** - recent colors, named/saved character palettes and styles, shared across tools; keep +Color/Clear swatches. `[NP 9.1, OSS Tahoma2D/Krita]`
39. **Transform/onion ergonomics completion** - align/distribute, selection pivot/transform handles, any remaining onion-skin polish; keep onion prev/next/tint/alpha/keys. `[NP 9.3, OSS Pencil2D/Friction]`
40. **Starter templates completion + recovery snapshots** - add walk-cycle and stickman-fight starters (Desktop fight, Popup smash, Dialogue exist); explicit recovery snapshot/version history UI beyond autosave. `[NP 9.4, OSS TupiTube/Pencil2D]`
41. **Keyboard shortcut map + customization** - visible shortcut overlay/map and user-configurable bindings persisted locally with safe defaults. `[NP 9.5]`
42. **Professional panels + workspace layouts + accessibility/localization/onboarding/tutorials** - library/color/align-transform/properties/publish panels, workspace layouts, accessibility, localization, onboarding/tutorials. `[RM Phase 8]`

### I. Runtime, export and interop
43. **Runtime player model** - safe JSON timeline actions (goto/stop/play/label), symbol states (`idle/play/hover/down`), no arbitrary JS/eval. `[NP 8.1, OSS Wick]`
44. **Action editor UI** - safe command list, frame actions/labels binding, validation, playback preview; no arbitrary script execution. `[NP 8.2, OSS Wick]`
45. **Components + preloaders + simple JS API** - button, simple slider, draggable object, preloaders, documented runtime JS API. `[NP 8.3, RM Phase 7]`
46. **Interactive HTML5 export bundle** - player JS + assets + scene/symbol JSON (upgrade current flattened HTML playback); existing standalone playback stays. `[NP 8.4, RM Phase 7]`
47. **Input events** - pointer/click/key triggers mapped to whitelisted runtime actions. `[NP 8.5, RM Phase 7]`
48. **Pose Capture remaining QA/polish** - real-device validation + QA checklist, mapping tuning on real full-body/occluded clips, framing/placement controls (auto-fit/recenter/anchors), deterministic video sampling polish (frame-step/range/preview-seek), optional self-hosted offline MediaPipe assets, progress bar/max-duration guardrails/confidence warnings/undo-label polish, automated browser tests; keep MVP lazy on-device behavior. `[FU]`
49. **Background removal (Phase 3)** - separate lazy MediaPipe Image Segmenter module on click only; apply alpha mask to imported prop/reference or output to own raster layer (PNG/dataURL); on-device, graceful failure. `[FU Phase 3]`
50. **Export extras** - animated GIF export, JSON metadata for spritesheet/PNG sequence, alpha video path; Lottie export only if vector/timeline data maps cleanly; keep PNG/spritesheet/PNG-ZIP/WebM/MP4/alpha/SVG exports. `[NP 10.2, RM Phase 7, OSS Glaxnimate]`
51. **Import extras** - PSD/AI best-effort rasterized/layered import with warning; audio/video/fonts into unified library. `[NP 10.1, RM Phase 7]`
52. **SWF/FLA honest guidance or verified adapter** - clear in-app/manual guidance + export alternatives; add real converter adapter only if a verified pipeline is available (no fake compatibility). `[NP 10.3, RM Phase 7]`

### J. Desktop, extensibility and performance
53. **Performance pass** - dirty-rect rendering, thumbnail cache invalidation, avoid full recomposes, GPU/canvas optimization, mobile/tablet ergonomics; extend benchmarks including physical Android run (current mid-range script is a throttled proxy). `[NP 11.1, RM Phase 8, AU]`
54. **Large-project memory handling** - offscreen/cache limits, lazy decode, memory budgets and large-project benchmark targets. `[NP 11.2, RM Phase 8]`
55. **Plugin/extension hooks + command registry** - documented extension points (`window.__*`/command registry), macros (JSFL-like safe actions), reusable components. `[NP 11.3, RM Phase 8]`
56. **PWA/desktop packaging + desktop shell** - PWA manifest/service worker install path, then Tauri/Electron decision; native file associations, multi-document workflow, automatic backup/crash recovery. `[NP 11.4, RM Phase 8]`
57. **Test/manual closure** - every shipped feature covered in manual + Node/Playwright tests; final "Definition of top-level / Animate-class" checklist verified item by item; no unsupported parity claims. `[RM Phase 6/8]`

## Definition of done for a slice
- Feature works in UI and in playback/render/export where applicable.
- Project save/load round-trips new fields (or JSON/model update is versioned).
- Export path does not ignore the feature (or the limitation is explicitly documented).
- Manual updated (`USER_MANUAL_SECTIONS` + version bump + `MASTER FLIPBOOK ANIMATION STUDIO.md`) and AI KB refreshed when UI/features change.
- `index.html` and `Flipbook Studio.html` remain identical.
- `npm run check` passes; relevant Node/Python/Playwright tests or smokes pass.
- Roadmap/progress log updated with what is done and what remains; no "full Animate parity" claim.

## Status note (2026-12-25 all-MD audit)
- Audited all git-tracked plan Markdown against code/manual; non-plan docs (manual/README/contributing/security/vendor) were checked for plan content only and are not edited here (only the manual link path to the merged master plan is updated).
- Consolidated every unimplemented item from those plan files into the ordered queue 1-57 above, mapped open-source inspiration ideas to queue items, moved already-shipped features into the verified catalog so slices are not re-implemented, and recorded roadmap scope-freeze supersession.
- Consolidated the four plan MDs into this single master MD (appendices A-C); the former roadmap/upgrade-audit/pose-plan files are removed. No app behavior changed; only manual link-path/version text + plan MD changed; no parity claims added.

---

## Appendix A: Workflow upgrade audit (formerly `docs/ANIMATION_UPGRADES.md`)

## Animate Workflow Upgrade Audit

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

### What is handoff-ready
- Socketed props, pose JSON, onion skin, hit-freeze/remap, keyed camera, blend/glow/masks, waveform scrub/audition, MP4 export.
- Impact combo, auto rig smears, planted-limb pin solve, per-limb stretch, smear brush, pressure-weighted vectors.

### Verification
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

### Notes
- "Complete" here means the audit's requested workflow capability is implemented and verified in this studio's architecture. The Android benchmark is an in-repo throttled proxy, not a physical-device lab run.

### Residual gaps tracked in the master queue (2026-12-25 audit)
All remaining work implied by the "not ... yet" notes above is now included in [`docs/ANIMATE_PARITY_NEXT_PLAN.md`](ANIMATE_PARITY_NEXT_PLAN.md) (v3), not silently dropped:
- Separate live 12/24 fps dual-track authoring workflow - queue 12.
- Per-stroke vector smear brush + full variable-width vector brush editor - queue 16.
- Physics camera spring - queue 33.
- Multi-pass bloom / limb-only blur - queue 33.
- Window-edge fracture/shatter physics beyond deterministic clipped pieces - queue 33.
- Full DAW-style continuous scrub preview/audition - queue 35.
- Physical mid-range Android benchmark (current `benchmark_midrange_android.py` is a throttled proxy) - queue 53.
- No full Animate-class parity is claimed; the 4/5 ratings above are scoped workflow self-assessments.


---

## Appendix B: AI Pose Capture / Background Removal plan (formerly `FUTURE_PLAN_NOT_NOW.md`)

## FUTURE PLAN ? AI Pose Capture / Background Removal

> **STATUS: OWNER ALLOWED START. MVP STARTED (2026-12-24).**
>
> This file is the working plan/status note. It was originally "do not implement now"; owner explicitly asked to start and to update this file.
>
> ## Status update (MVP started)
> **Ready now (MVP slice in app):**
> - `js/app/18-pose-capture.js` lazy-loaded pose capture module (no MediaPipe model load until **Load AI** click).
> - Rig panel **Capture Pose (AI)** button + modal UI in both `index.html` and `Flipbook Studio.html` (kept in sync).
> - Webcam / uploaded video / uploaded image source support.
> - MediaPipe Pose Landmarker Lite load (CDN first, optional local fallback path `./js/vendor/mediapipe/...`), GPU->CPU fallback.
> - 33-landmark -> 14-joint rig mapping + smoothing/confidence controls + rig preview.
> - **Apply frame** to current rig pose.
> - **Record** sampled keyframes into current scene/rig timeline (countdown, stop/cancel, busy/playback guard, auto-create rig if missing).
> - Uploaded video recording uses deterministic seek-per-sample timestamps (MVP).
> - On-device processing only (camera/video frames not sent to Groq/server). Model download requires network unless local vendor files are added.
> - `pose-lab.html` prototype page for tuning/mapping tests.
> - Docs/manual/AI KB updated; `npm run check` passes.
> - Mirror/preview alignment fixed (CSS mirror + raw overlay coords), auto-rig creation, stop/cancel countdown, busy UI disable, and Reset smoothing, Fit/Recenter, and Copy/Download pose JSON buttons.
> - Collapsed/degenerate pose guard added (rejects tiny/unreliable mapped poses instead of exporting/applying them).
> - Local MediaPipe vendor fallback added under `js/vendor/mediapipe/` (CDN first, then local) + file:// local-server hint in UI.
> - "Apply + Next" frame action added for manual step capture.
>
> **Not ready yet / still to do:**
> - Real Android/Chrome device validation (camera permissions, FPS/perf, memory, orientation, long takes).
> - Tune landmark->rig mapping on real full-body clips (occlusion, feet/heels, side poses, scale/offset).
> - Better framing/placement controls (auto-fit body to stage, recenter, anchor options).
> - Deterministic video sampling polish (frame-step mode, range selection, better preview while seeking).
> - Optional self-hosted MediaPipe assets packaged under `js/vendor/mediapipe/` for offline/restricted networks.
> - Capture UX polish (progress bar, max duration guardrails, clearer low-confidence warnings, undo label polish).
> - Background removal feature (Phase 3) not started.
> - Automated/browser tests for capture flow (where possible) + real-device QA checklist.
> - **Tracking (2026-12-25):** items above are queue 48 and background removal is queue 49 in [`docs/ANIMATE_PARITY_NEXT_PLAN.md`](ANIMATE_PARITY_NEXT_PLAN.md). Phase 2 reference video/image pose extraction works through the uploaded video/image sources; general manual rotoscoping overlay is not part of this MVP.

---

### Copy-paste brief (from owner)

**Questions: Adding AI Pose Capture to Stickman 2D Studio**

Hi, I want to add AI pose capture as an **optional, lazy-loaded** feature only. Not in core app. Please answer these before coding:

**1. Rig mapping**
1. What is exact rig pose data format returned by `rigPoseFor()`? Joint names, angles or x/y positions?
2. Can external code set a full pose in one call, or must we call `moveRigJoint()` joint by joint?
3. Which joints does rig have? Head, neck, shoulder, elbow, wrist, hip, knee, ankle, foot? Left + right?
4. How are pose keyframes saved/interpolated? Can we insert keyframe every 0.1s (10 FPS) during recording?

**2. AI model choice**
5. Do you agree MediaPipe Pose Landmarker (33 points, TensorFlow Lite) is better than TF.js MoveNet (17 points) for our rig?
6. Can we load it from CDN on button click only, no build step, like `vendor-mp4muxer.js` pattern?
7. Model size + load time on mid-range Android? WebGL / WASM / CPU fallback?

**3. Capture workflow**
8. Live webcam capture: can we show camera preview + stickman preview side by side?
9. Reference video/image rotoscope: can user upload video and AI extracts pose per 0.1s?
10. Recording: Start / Stop, countdown 3-2-1, then auto-create frames/keyframes in timeline? Which scene/layer?
11. Smoothing: how to stop jitter/shaking points? Smoothing filter before saving pose?
12. If body part not visible / confidence low, what happens? Hold last pose?

**4. Performance + privacy**
13. Confirm AI loads ONLY when user clicks `Capture Pose`, never on first paint.
14. Confirm webcam frames stay on-device, never sent to server / Groq.
15. If camera denied / model fails to load, graceful error message, studio still works?

**5. Second feature (later)**
16. Background removal on prop/reference import: BodyPix / MediaPipe Selfie Segmentation, lazy-loaded same way? Output to own layer with alpha?

**6. Plan + cost**
17. Which file will you create? e.g. `js/app/pose-capture.js` — separate module, no breaking core?
18. Prototype first in separate test page before integrating into main studio: yes/no?
19. Time estimate: prototype, rig converter, recording to timeline, testing on Android?
20. What do you need from me: test video, rig pose sample JSON, target phone model?

---

### Answers (from code inspection, commit 85d7c43)

Checked actual code (`js/app/01-state-render-timeline.js`, `05-rig-poses.js`, `06-pose-import-director.js`, `02-project-audio-export.js`, `14-gap-fixes.js`, `15-timeline-engine.js`, `index.html`). No code changed.

#### 1. Rig mapping

**1. Format returned by `rigPoseFor(fi, li)`** — an object of **x/y pixel positions on the stage canvas**, not angles. Joints live in `pose.j`, using stage coordinates (`W×H`, default 960×540). Default rig at 960×540:

```json
{
  "stroke": "#16202b", "width": 6, "head": "solid",
  "scale": 1, "stretch": 1, "pins": null,
  "pole": { "lEl": 1, "rEl": 1, "lKn": 1, "rKn": 1 },
  "j": {
    "head":      { "x": 480,    "y": 119.34 },
    "neck":      { "x": 480,    "y": 167.94 },
    "spineCtrl": { "x": 480,    "y": 216.54 },
    "hip":       { "x": 480,    "y": 260.28 },
    "lSh": { "x": 445.98, "y": 167.94 }, "rSh": { "x": 514.02, "y": 167.94 },
    "lEl": { "x": 407.1,  "y": 226.26 }, "rEl": { "x": 552.9,  "y": 226.26 },
    "lHa": { "x": 387.66, "y": 274.86 }, "rHa": { "x": 572.34, "y": 274.86 },
    "lKn": { "x": 455.7,  "y": 333.18 }, "rKn": { "x": 504.3,  "y": 333.18 },
    "lFo": { "x": 445.98, "y": 401.22 }, "rFo": { "x": 514.02, "y": 401.22 }
  },
  "prop": null
}
```

`rigPoseFor` returns the explicit key at that frame, otherwise the nearest previous key, otherwise the layer default `LM[li].rig`. It **floors** fractional frames, so there is no live interpolation between keys — unkeyed frames hold the previous key. It returns the stored object by reference, so always `rigCopy()` before mutating.

**2. Setting a full pose in one call** — yes: `setRigPose(fi, li, pose)` writes a complete pose key at frame `fi` (it runs `rigCopy` internally). `moveRigJoint(pose, name, to)` is only for dragging one joint (with IK and pin handling). For a capture we'd use `setRigPose` per frame, then `sync(); save()`. Layer `li` must have `type:'rig'`; `setRigPose` does not push undo by itself, so the capture should wrap the batch the same way `Int. Rig Poses` (`$('rgi')` handler) does: `__captureTimeline()` → changes → `__commitTimelineScene()` → `__pushTimelineHistory(...)`.

**3. Joints** — 14 joints: `head`, `neck`, `spineCtrl`, `hip`, plus left/right pairs for shoulders (`lSh`/`rSh`), elbows (`lEl`/`rEl`), hands/wrists (`lHa`/`rHa`), knees (`lKn`/`rKn`), feet/ankles (`lFo`/`rFo`). There is **no** separate ankle/toe, no finger joints, no head rotation; the shoe graphic is drawn from `lFo`/`rFo` automatically. So MediaPipe maps cleanly: nose/ears → `head`, shoulder midpoint → `neck`, shoulder midpoint/hip midpoint → `spineCtrl`, hip midpoint (or a hip) → `hip`, wrist → `lHa`/`rHa`, ankle → `lFo`/`rFo`. One quirk: `rigCopy` currently does not preserve `pose.facing`, so foot direction falls back to head-vs-hip geometry.

**4. Keyframe save/interpolation** — keys are stored as `frames[fi].rig[li]` (one explicit key per frame per rig layer). FPS is per scene (`SC[si].fps`, `$('fps')`), and each frame also has a hold count `h`. There is no sparse key list or auto-tween; intermediate poses are baked in by writing keys on the in-between frames (`rigLerp` inside "Int. Rig Poses" and the 3-step tween). **10 FPS capture is fine**, but pick the scene FPS deliberately:
- Scene FPS 10 → key every frame.
- Scene FPS 30 → key every 3rd frame (unkeyed frames hold the pose naturally).
- Scene FPS 24 does **not** divide 10 evenly (every 2 frames = 12 fps, every 3 = 8 fps). Either resample to 12 fps, or switch the scene to 20/30/10 for the take.
The existing `GF.poseStep` ("pose 12fps / render 24fps") is the same idea: keys on 2s in a 24 fps timeline.

#### 2. AI model choice

**5. MediaPipe Pose Landmarker vs MoveNet** — agreed, for this rig MediaPipe is the better choice. It gives 33 landmarks including visible feet/heels, plus per-landmark `visibility`/`presence` and world landmarks, which is exactly what we need for the "low confidence → hold last pose" rule. MoveNet (17 points, TF.js) is smaller but gives only a score per keypoint, has no visibility/presence split, and adds the TF.js runtime on top. Since the rig uses only ~14 joints, MoveNet is technically sufficient; MediaPipe wins on occlusion handling and cleaner confidence logic. Use the **Lite** model first, offer Full as fallback for quality.

**6. CDN on button click only** — yes. `vercel.json` sets no CSP, the app already uses Google Fonts from a CDN, and `ensureMp4Muxer()` in `02-project-audio-export.js` is the existing lazy-load precedent (dynamic `<script>`, cached promise, quiet fallback). One difference: `@mediapipe/tasks-vision` is an **ES module + WASM** package, so the loader will use dynamic `import()` plus `FilesetResolver.forVisionTasks(<wasmBase>)` instead of a `<script>` tag, and the model `.task` file is fetched by the landmarker itself. All of that can still be triggered only inside the click handler and cached in a module-level promise. I'd also plan a self-hosted fallback under `js/vendor/mediapipe/` in case the CDN is blocked or slow on the user's network — that's ~7 MB of static files fetched on first use only, no build step.

**7. Model size + Android** — approximate, to be measured on target phone: Lite `.task` ≈ 5–6 MB (Full ≈ 9 MB, Heavy ≈ 30 MB), plus roughly 2–3 MB for tasks-vision JS/WASM, cached by the browser after first load. First load on 4G is network-bound (a few seconds); inference on a mid-range Android with the GPU (WebGL) delegate is typically ~15–35 ms for Lite, CPU/WASM fallback roughly 2–3× slower. Plan: try `delegate:'GPU'`, catch and fall back to `'CPU'`, run detection at 10–15 Hz rather than every display frame, and downscale the camera input (e.g. 480p) before detection. Numbers must be measured on the actual device.

#### 3. Capture workflow

**8. Side-by-side preview** — yes. The capture panel shows a webcam preview (mirrored) beside a small canvas where the mapped rig is drawn with the existing `drawRig()` — so the stickman preview is pixel-identical to what will be saved. On mobile portrait, a full-screen overlay with a responsive stacked layout is better than squeezing the main stage and timeline.

**9. Reference video/image rotoscope** — yes, same detection loop, just fed from an uploaded `<video>` or `<img>` instead of the camera. For video, seek to each 0.1 s timestamp and detect (deterministic, slower) rather than sampling during playback (faster, timing jitter). Everything stays on-device. Downscale frames before detection and cap clip length for mobile.

**10. Recording flow** — Start → 3-2-1 countdown → record at 10 Hz → Stop. Target: **current scene, current Rig layer**; if the current layer isn't a rig, use the topmost visible Rig layer or prompt to add one. Insert starting at the current frame or at the end (ask once, remember the choice), with a confirmation if frames in the range already have rig keys. New frames must go through the same path `Int. Rig Poses` uses (`frames.splice` plus `window.__timelineFramesInsert`) so layer/camera keys and scene FX stay aligned. Also gate it with `window.__procBlock` / `window.__nestEditing` like other edit handlers, so scene-script scenes are refused gracefully. Memory note: every frame carries a full canvas per layer, so cap takes (e.g. 10–15 s) and be clear whether new frames are cloned from the current frame (keeps other layers, heavier) or the take goes into a fresh scene.

**11. Smoothing** — One-Euro filter per joint (in normalized camera coordinates, so it's resolution-independent), with the smoothing slider mapped to `minCutoff`/`beta`, plus an optional confidence-weighted blend toward the previous joint. That's the standard fix for landmark jitter and it's cheap. Optional extra: a light post-pass over the captured array before writing keys.

**12. Low confidence / body part out of frame** — per joint: if visibility/presence is below threshold, hold the last valid position (optionally blend back in when it returns); if MediaPipe returns no pose at all, hold the last full pose for a short grace period (e.g. 5 samples) and skip the sample after that (don't invent a pose). Show a small "low confidence / step back" hint in the preview. Default behaviour "Hold last pose", with "Skip frame" as an option; feet are the usual casualty, so the preview should include a full-body framing guide.

#### 4. Performance + privacy

**13. Confirmed** — no script tag, preload or prefetch for MediaPipe in `index.html`; the module and model are only requested inside the `Capture Pose` click handler. After the first success the promise is cached in memory and the browser caches the files. The other AI features (chat/director → `/api/chat` → Groq) are untouched and not involved.

**14. Confirmed** — camera frames are processed in-page via `getUserMedia` + canvas/WebGL and never sent anywhere: no `fetch`, WebSocket, `sendBeacon`, or Groq call carries video, frames, or landmarks. The only outbound requests are downloading the model/runtime from the CDN (or our own server if self-hosted — better still for privacy and reliability). Camera tracks are stopped when the panel closes or recording ends. Requires HTTPS (Vercel is HTTPS; localhost is fine).

**15. Confirmed** — the module is fully wrapped in try/catch and cannot throw into core. Cases handled with plain-language messages and a "Try again" button: no `mediaDevices` (insecure origin/old browser), permission denied (`NotAllowedError`, with hint to browser settings or upload a video), no camera / camera busy, model load failure (retry other CDN / self-host), tab backgrounded (stop capture). The studio's state is never touched on failure, so drawing/playback/export keep working exactly as before.

#### 5. Second feature (later)

**16. Background removal** — yes, separate lazy module with the same click-only loading and the same MediaPipe tasks-vision runtime. Use the MediaPipe Image Segmenter with a selfie model (or the older Selfie Segmentation, which is legacy) — not BodyPix/TF.js, for the same reason as #5. The mask is applied to the imported image's alpha and the result becomes its own raster layer (for props: a PNG/dataURL prop with alpha; for reference: a layer, not `REF`, since reference images aren't layered). Plan it as its own phase, not part of the pose-capture MVP.

#### 6. Plan + cost

**17. Files** — one new classic script `js/app/18-pose-capture.js` (lazy-injected on click, same idea as `vendor-mp4muxer.js`, so it can still read the studio's shared globals `frames`, `LM`, `cur`, `setRigPose`, `drawRig`, `sync`, `save`), plus a tiny loader/button hook. The capture panel's DOM and styles can be injected by the module itself, so HTML changes stay minimal. If a loader script tag is added, it must go into **both** `index.html` and `Flipbook Studio.html` (the repo enforces they are byte-identical via `npm run check:html-sync`). No existing core function needs to change, with one optional 1-line improvement later: preserve `pose.facing` in `rigCopy` for foot direction. Converted poses can also reuse the mapping conventions from `mapImportedPosePreset` (same source joint names, `meta.standingHeight` scaling).

**18. Prototype on a separate page first** — yes, strongly recommended. `pose-lab.html` (not linked from the studio): webcam/video input → MediaPipe → 33→14 mapping → `drawRig` preview → smoothing and confidence controls → "Export captured poses JSON". Only after that looks right on desktop and the target phone do we wire it into the studio. It also gives you a sample JSON and a way to test without risking the main app.

**19. Time estimate** (developer-days, on-device capture MVP; no paid APIs involved):

| Step | Estimate |
|---|---|
| Prototype `pose-lab.html`: model load, 33→14 mapping, placement/scale, GPU→CPU fallback | 1.5–2 days |
| Pose converter + smoothing/confidence + tuning against a real test video | 1–1.5 days (partly overlaps prototype) |
| Recording into timeline: button, countdown, Start/Stop, 10 Hz keys, scene/layer choice, undo, playback check | 1.5–2 days |
| Reference video/image upload & sampling | 0.5–1 day (optional for MVP) |
| Android testing: permissions, performance, memory, orientation, edge cases | 1–1.5 days |
| Buffer / fixes | 1 day |
| **Total (webcam capture MVP)** | **~5–8 days** |
| Background removal (later) | ~1.5–2 days extra |

**20. What I need from you** — (a) one or two test videos: full body, one person, ~10–20 s, landscape + portrait, ideally shot on the target phone; (b) the exact target Android model and Chrome version; (c) target pose rate and destination: 10 fps into a 10/30 fps scene, insert at current frame or new scene, current rig layer or auto-pick; (d) whether users may be offline / behind restricted networks — i.e. is CDN OK or must the ~7 MB of model/WASM be self-hosted; (e) a sample of the pose JSON you expect out (optional; otherwise I'll produce it from the prototype); (f) confirmation that max take length ~10–15 s is acceptable.

---

### Recommended plan

1. **Phase 0 – Prototype (separate page).** `pose-lab.html` with MediaPipe Pose Landmarker Lite, webcam + uploaded video, 33→14 mapping, scale/placement, One-Euro smoothing, confidence handling, live `drawRig` preview, export poses JSON. Test on desktop and the target Android.
2. **Phase 1 – Capture MVP in studio.** `js/app/18-pose-capture.js` lazy-loaded on `Capture Pose`; side-by-side preview; 3-2-1 countdown; 10 Hz capture into the current scene's current Rig layer; keys via `setRigPose`; frames added through `__timelineFramesInsert`; timeline undo via `__captureTimeline`/`__pushTimelineHistory`; full error handling. No core function changes.
3. **Phase 2 – Reference video/image rotoscope** (same engine, file input).
4. **Phase 3 – Background removal** as a separate lazy module, output to its own layer.

**Decisions needed before Phase 1:** scene FPS for captures (recommend 10 fps scene, one key per frame) and CDN vs self-hosted model files.

---

### Short version (WhatsApp-ready)

> Hi — 5 quick questions before I start on the AI pose capture (lazy-loaded, separate module, no core changes):
> 1. Rig poses: `rigPoseFor()` returns `{j:{head,neck,spineCtrl,hip,lSh,rSh,lEl,rEl,lHa,rHa,lKn,rKn,lFo,rFo:{x,y}}, pole, stroke,width,head,scale,...}` in stage pixels. OK if I write one full pose per frame with `setRigPose(fi,li,pose)` + `sync(); save()`, and reuse the `__captureTimeline` / `__pushTimelineHistory` undo pattern from Int. Rig Poses?
> 2. 10 fps capture: scene FPS 24 doesn't divide by 10. OK to set capture scenes to 10 fps (or 30 fps, key every 3rd frame) and add frames via `window.__timelineFramesInsert`? Which scene/layer should it write to — current scene + current Rig layer, inserted at current frame?
> 3. Lazy load: MediaPipe tasks-vision is ESM + WASM, so I'd use dynamic `import()` + model `.task` (~5–6 MB Lite) only inside the Capture Pose click handler, not a `<script>` tag. Is CDN OK for users, or should I self-host the files under `js/vendor/` (~7 MB, fetched on click only)?
> 4. I'd like to prototype on a separate `pose-lab.html` first (webcam/video → 33→14 mapping → rig preview → export pose JSON), then wire it in as `js/app/18-pose-capture.js` (lazy-injected) with minimal HTML changes in **both** `index.html` and `Flipbook Studio.html`. OK?
> 5. For testing: can you send a 10–20 s full-body test video (landscape + portrait) and tell me the target Android phone + Chrome version? Any max take length I should assume (I'd suggest 10–15 s)?

---

## Appendix C: Animate-Class Roadmap detail & progress log (formerly `docs/ANIMATE_PARITY_ROADMAP.md`)

> Queue items 1-57 above are authoritative for remaining work; this appendix preserves the phase reference and historical progress log.

## Flipbook Studio → Animate-Class Roadmap

**Goal:** evolve Flipbook Studio from a focused browser 2D flipbook/rig studio into a top-level, Animate-class 2D animation authoring system: a real vector/symbol document model, production timeline and rigging, reliable audio and publishing, and an interactive HTML5 runtime.

**Status:** active. This is a living implementation plan, not a marketing claim.

> **Naming and claims:** "Adobe Animate" and "Flash" are Adobe trademarks. The product target is an **Animate-class** studio; we do not ship Adobe branding, copied UI trade dress, or unsupported "better than Adobe Animate" claims. Compatibility work (for example importing `.fla`/`.xfl` or exporting `.swf`) must be described honestly as partial compatibility until verified.

> **Scope freeze superseded (2026-12-25):** The 2026-12-22 freeze below is no longer active. The owner expanded scope to the full Animate-class plan; all remaining work from this roadmap is consolidated in dependency order in [`docs/ANIMATE_PARITY_NEXT_PLAN.md`](ANIMATE_PARITY_NEXT_PLAN.md) (v3, queue 1-57). Phase headings below are historical labels; see the next-plan for the verified done catalog and ordered remaining queue.
>
> _Historical freeze (superseded):_ dedicated tag filter/search panels and comment threading; full label track lanes (simple inline tag chips and colored strips are accepted); vector boolean/contour/advanced pen tools; mesh rigging and multi-track motion graphs; interactive runtime export/interop beyond MP4, GIF, PNG sequence, and JSON project save/load; symbols/library depth; editable text objects; filter stacks.

---

### 1. Ground rules

1. **Honest status.** Every capability in this document is marked `Planned`, `In progress`, `Partial`, or `Done` with a test reference. "Animate-level" ratings in `docs/ANIMATION_UPGRADES.md` are historical self-assessments, not external benchmarks.
2. **Small verified milestones.** Each milestone ships with pure-function Node tests where possible and a Playwright browser test for UI/persistence/render paths.
3. **Documentation is part of the feature.** UI/feature changes update `USER_MANUAL_SECTIONS` and `USER_MANUAL_VERSION` in `js/app/08-frames-manual-boot.js`.
4. **HTML entry files stay identical.** `index.html` and `Flipbook Studio.html` must stay byte-for-byte synchronized (`npm run check`).
5. **Backward compatibility.** Opening existing `.flipbook.json` projects must keep working. New format fields are optional and migrated on load.
6. **Deterministic rendering.** Preview, thumbnails, video export, SVG export, and future runtime must sample the same scene/timeline state for the same frame/time.
7. **No dependency on a single browser codec.** Video export needs a deterministic offline path and explicit fallbacks; features must not silently disappear based on `MediaRecorder` support.

---

### 2. Verified baseline (start of roadmap)

#### What exists and is useful

- Raster frame-by-frame drawing, onion skin, layers, holds, frame copy/paste, FPS, scene management.
- Camera keys, motion paths, basic motion/classic/shape spans, timeline engine (`js/app/15-timeline-engine.js`).
- Stickman rig with 2-bone IK, pins, sockets, pose library, prop attach/throw, squash/stretch.
- Partial vector tooling: stroked Bezier paths, path node editing (`js/app/13-vector-path-editor.js`), pressure-weighted strokes.
- Nested cycles captured as raster clips (`UP.syms`) with transform/timing keys.
- Layer blend/opacity/glow/blur/chroma, live destination-in masks, shadow, live shatter.
- Three audio tracks (dialogue/music/SFX), effect clips, waveform scrub/audition, basic lip-sync.
- Exports: `.flipbook.json`, PNG, spritesheet, PNG sequence ZIP, WebM/MP4 via browser support, MP4 offline WebCodecs path when available.
- AI assistant with safe predefined actions and optional visitor Groq key; local Director Coach.

#### Verified gaps (source of truth: manual line 288, upgrade audit, README)

- No complete vector shape model: fills, gradients, boolean/merge operations, paint bucket/ink bottle, variable-width profiles, vector fills/eraser, snapping.
- No real symbol/library system: Movie Clip/Graphic/Button symbols, instances, shared library, live nested editable timelines.
- Timeline lacks Animate layer types (folder, guide, motion guide, mask layer), frame labels/comments, robust shape tween/shape hints, edit-multiple-frames, custom easing editor, and full tween-object editing.
- Rigging is a stickman rig, not a general bone hierarchy + mesh deform/envelopes/skinning.
- Rendering is raster canvas first; no resolution-independent vector renderer, full filters/color-effect stack, 3D layer transforms/virtual camera, or real text engine.
- Audio is basic three-track playback/export, not timeline sync modes/envelopes/sample-accurate DAW-style workflows.
- No interactive runtime or scripting (ActionScript/JavaScript timeline scripts, events, components, preloaders).
- No desktop authoring shell, extensions/plugin API, PSD/AI/FLA/XFL/SWF pipeline, or Adobe ecosystem compatibility.
- Export missing SVG vector, animated GIF, alpha video, HTML5/WebGL interactive, AIR/SWF, OAM, etc.
- Video export depends on browser media support; no large-production performance benchmarks.

---

### 3. Target architecture

#### 3.1 Document model v3 (planned)

```text
Project
  format/version, stage settings, fps defaults
  assets: bitmaps, audio, fonts, gradients
  library: SymbolDefinition[]
    id, name, kind (graphic | movieclip | button), stage bounds, timeline
  scenes: Scene[]
    name, background, fps
    layers: Layer[]
      id, name, type (normal | mask | guide | motionGuide | folder | rig | symbolInstance)
      visible, locked, opacity, blend, effects
      frames/timeline: keyframes, spans, labels, comments, sound
    cameraTimeline
  publishSettings
```

Current project files store scenes/frames directly (`{v:2, tlv:1, scenes:[...]}`). Upgrade path: `v:3` adds optional `library`, `assets`, `layer.type`, `layer.labels`, `vectorShapes`, while loading v1/v2 unchanged.

#### 3.2 Engine modules

| Module | Responsibility | Status |
|---|---|---|
| `js/app/15-timeline-engine.js` | Sampling, easing, key/span edits, frame remapping | Done (browser + Node) |
| `js/app/16-shape-engine.js` | Vector shape model, fills/gradients, hit testing, SVG path output | **In progress (Phase 1A)** |
| future `17-symbol-engine.js` | Symbol definitions, instances, nested playheads, library | Planned |
| future `18-rig-engine.js` | Skeleton hierarchy, constraints, mesh/skin deformation | Planned |
| future `19-audio-engine.js` | Sync modes, gain envelopes, offline mixdown | Planned |
| future `20-runtime.js` | Timeline scripts, events, components, HTML5 publish | Planned |

Each engine is DOM-light and unit-testable in Node; browser integration lives in the same file or an adapter module.

#### 3.3 Rendering contract

A layer renders through one ordered pipeline for preview and export:

1. Resolve layer transform (timeline sample → fallback frame matrix) and parent offset.
2. Build layer content: raster canvas, vector shape list, rig pose, or symbol instance frame.
3. Apply layer effects (mask, blur, shadow, chroma, filters).
4. Composite with blend/opacity in scene order.
5. Apply camera, captions/flashes/overlays.

Vector layers must use the same transform/timeline path as raster layers. New features should extend this pipeline instead of bypassing it with a special case in `compose()`.

---

### 4. Phased plan

#### Phase 0 - Foundation and migration (Partial; queue 1-2)

- Project format v3 with explicit schema/version, migration from v1/v2, validation on open, and clear error messages.
- Separate project-level library/assets from scene-level data in `pack`/`packAsync`/`unpack`.
- Shared renderer contract helpers so vector/raster/rig/symbol layers share transform/timeline sampling.
- Export abstraction: render any frame at any `tFloat` deterministically (used by PNG, SVG, video, future runtime).
- Regression test suite in `npm run check` (Node unit tests) plus browser smoke tests documented in `CONTRIBUTING.md`.

**Acceptance:** old demo projects open and round-trip with no data loss; new fields survive save/open; existing Playwright checks pass.

#### Phase 1 - Vector and shape core (Partial; queue 15-21)

**1A - Filled vector shapes, gradients, fill tool, transform-aware vectors, SVG export (Mostly done; pending vector Playwright script = queue 21)**
- Shape data: optional `closed`, `fill` (solid or linear/radial gradient), `fillOpacity`, `strokeOpacity`.
- Vector renderer supports fill + stroke, preserves existing stroke-only paths.
- Fill tool fills topmost closed vector shape under pointer; falls back to raster fill when no vector shape is hit.
- Vector layer rendering respects layer transform (`_t` / timeline matrix) and still draws raster content on the same layer.
- Vector path panel: fill type (solid/linear/radial/none), colors, apply/clear fill.
- Export: static SVG for current frame and SVG sequence ZIP for a frame range; vector paths remain real `<path>` elements, raster/rig layers embedded, camera transform and current captions/flashes preserved.
- Tests: `scripts/test_shape_engine.js` (Node), `scripts/test_vector_shapes.py` (Playwright), round-trip persistence.

**1B — Shape editing operations (Planned)**
- Shape/fill selection, paint bucket with gap closing, ink bottle, merge/object drawing modes.
- Boolean operations (union, subtract, intersect) with pure-geometry tests.
- Variable-width stroke profiles, stroke caps/joins, radial/linear gradient editor with on-canvas handles.
- Snapping: grid, guides, object/pixel snapping, rulers, align/distribute.

**1C — SVG vector pipeline (Planned)**
- SVG import as editable vector shapes (paths, fills, strokes, text outlines where feasible).
- Animated SVG export (SMIL/CSS or script runtime) and vector asset optimization.

**Acceptance:** filled/gradient shapes render identically in preview, thumbnails, SVG and video; vector transforms follow timeline; boolean edits are undoable and lossless; round-trip tests pass.

#### Phase 2 - Symbols, library, and nested timelines (Partial; queue 3-7)

- Real `SymbolDefinition` model and project library panel: folders, rename, duplicate, delete, instance counts.
- Symbol types: Graphic, Movie Clip, Button (button behaviors arrive with runtime).
- Create symbol from selection/frame range **without rasterizing vector content**.
- Symbol instance as a layer/object referencing library symbol ID; per-instance transform, color/alpha effects, playback mode (loop/play once/single frame), start frame, rate.
- Live edit-in-place nested timeline; edits propagate to every instance.
- Replace existing nested-cycle capture path with the new symbol system while keeping old projects loading.

**Acceptance:** editing a symbol updates multiple instances in preview/export; nested vector content remains editable; library round-trips through save/open; old nested-cycle projects load.

#### Phase 3 - Timeline and animation workstations (Partial; queue 8-14)

- Animate-style layer model: normal, folder, mask, guide, motion-guide layers; layer locking/visibility, nested layer groups.
- Frame model: keyframe/blank keyframe, frame labels/comments, frame picker, multi-frame selection, edit-multiple-frames mode.
- Tween system: proper motion tween objects, classic tween controls, editable on-stage motion path, custom cubic easing editor per span/property, shape hints, robust shape tween.
- Timeline UX: per-layer tracks rather than single active-layer strip, expand/collapse folders, drag-select frames, add/remove keyframes via context actions.
- Sound layers tied to timeline frames with sync modes.

**Acceptance:** a multi-layer character/shot can be authored using folders, labels, masks, motion/shape tweens and editable paths; timeline operations preserve timing and undo/redo.

#### Phase 4 - Rigging and deformation (Partial; queue 22-27)

- General bone tool: arbitrary skeleton hierarchy, parent/child chains, length/rotation limits, IK/FK modes.
- Mesh deform and envelope deformation, weighted binding of vector/raster assets to bones.
- Pose library upgrade to full rig/pose/symbol references; copy/paste pose; animation sharing.
- Rig renderer/export parity across preview, PNG, SVG and video.

**Acceptance:** a multi-bone character with a weighted vector/raster mesh animates via IK/FK; pose keys interpolate and export correctly.

#### Phase 5 - Compositing, text, camera and 3D (Partial; queue 28-33)

- Filter stack: drop shadow, blur, glow, bevel, gradient glow, adjust color; vector/raster parity.
- Color effects: brightness, tint, alpha, advanced color transforms; blend modes parity.
- Camera tool + 3D layer transforms (X/Y/Z rotation/translation, perspective, parallax depth), keyed camera layer.
- Real text engine: static/dynamic/input text, font embedding, kerning/leading, text-on-path, editable text objects.
- Node compositor is an optional stretch goal (After Effects-adjacent), not required for Animate-class parity.

**Acceptance:** filters/color effects and 3D/camera settings reproduce in export; text objects remain editable and embed fonts.

#### Phase 6 - Audio production (Partial; queue 14, 34-37)

- Event/Start/Stop/Stream sync modes on timeline sound layers.
- Waveform timeline display per layer, gain envelopes/fades, trim/offset, per-clip properties.
- Continuous scrub preview, audition, loop/range playback.
- Sample-accurate offline mixdown shared by MP4/WebM export and runtime.
- Audio asset management and formats; recording if feasible.

**Acceptance:** audio stays in sync with holds/tweens on export; waveform and envelope edits round-trip.

#### Phase 7 - Import, export, publishing, and interactive runtime (Partial; queue 43-52)

- Import: SVG (editable), PSD/AI layered handoff where feasible, audio/video/fonts; keep imported assets in library.
- Export: SVG/sequence, animated GIF, alpha video, WebM/MP4, image sequences, spritesheets, HTML5 Canvas/WebGL interactive package.
- Runtime: timeline scripts (`stop`, `play`, `gotoAndPlay`, labels), event handlers, button/component model, preloaders, simple JS API.
- Compatibility formats (FLA/XFL/SWF) as a separately tested adapter; avoid claiming full compatibility until verified.

**Acceptance:** a scene can be published as a self-contained interactive HTML5 package with buttons, timeline control, and synced audio; SVG/GIF/video exports verified in browser tests.

#### Phase 8 - Desktop shell, UX, extensibility, performance (Partial groundwork; queue 42, 53-57)

- Optional desktop shell (Tauri/Electron) with native file associations, multi-document workflow, automatic backup, crash recovery.
- Professional panels: library, color/gradients, align/distribute, transform, properties, publish settings, workspace layouts.
- Extensibility: plugin/command API, script macros (JSFL-like), reusable components.
- Performance: GPU/canvas optimization, large scene/timeline benchmarks, memory budgets, mobile/tablet ergonomics.
- Accessibility, localization, onboarding, comprehensive reference manual and tutorials.

**Acceptance:** documented performance budgets pass on benchmark projects; plugin API has examples and tests; desktop build opens/saves/publishes without data loss.

---

### 5. Gap coverage matrix

| Missing area | Phase |
|---|---|
| Real vector fills, gradients, shape boolean ops, paint bucket/ink bottle, variable-width strokes, snapping | 1A–1B |
| SVG import/export (vector) | 1A–1C |
| Symbols, library, instances, live nested editable timelines | 2 |
| Layer types/folders/labels/comments, robust motion/shape tweens, easing editor | 3 |
| General bone rig, mesh/skin deformation, constraints | 4 |
| Filter stack, color effects, 3D/camera, text engine | 5 |
| Audio sync modes, envelopes, sample-accurate mixdown, scrub | 6 |
| PSD/AI/FLA/SWF import, GIF/alpha video/HTML5 runtime, scripting/components | 7 |
| Desktop shell, multi-document UX, plugin API, performance/accessibility | 8 |
| Project format v3 and deterministic export core | 0 |

---

### 6. Definition of top-level / Animate-class

A release is "Animate-class" only when all of these are true and verified:

- [ ] Vector shapes with fills/gradients/booleans edit losslessly and export as vectors.
- [ ] Symbols/library and live nested timelines drive multiple instances.
- [ ] Timeline supports folders, guides, masks, labels, motion/shape tweens, custom easing, editable paths.
- [ ] General skeletal/mesh rigging with weighted deformation.
- [ ] Filters/color effects, text engine, camera/3D transforms export with parity.
- [ ] Audio sync modes, envelopes, waveform editing, and sample-accurate export.
- [ ] Self-contained interactive HTML5 publishing/runtime with scripts/components.
- [ ] SVG/GIF/alpha video/interactive exports and PSD/AI/SVG import tested.
- [ ] Large-project performance benchmarks and desktop/plugin workflows documented.
- [ ] Manual and test suite cover every shipped feature; no unsupported parity claims.

---

### 7. Phase 1A implementation checklist (current)

- [x] `js/app/16-shape-engine.js`: pure shape model + browser rendering/SVG integration.
- [x] `js/app/13-vector-path-editor.js` / renderer: filled Bezier shapes with solid and gradient fills.
- [x] Fill tool fills closed vector shapes before falling back to raster fill.
- [x] Vector layers respect layer transform/timeline matrix and preserve co-located raster pixels.
- [x] Side panel controls for fill type/colors/apply/clear and SVG frame/sequence export.
- [x] `scripts/test_shape_engine.js` Node tests.
- [ ] `scripts/test_vector_shapes.py` Playwright tests (render, fill tool, undo, transform, SVG, round-trip). *(smoke done inline; dedicated script still to add - tracked as queue item 21 in `docs/ANIMATE_PARITY_NEXT_PLAN.md`)*
- [x] Manual entries updated; `index.html` / `Flipbook Studio.html` kept in sync.

---

### 8. Progress log

| Date | Milestone | Status | Notes |
|---|---|---|---|
| 2026-12-22 | Roadmap created | Done | Baseline inventoried from manual/README/audit; phases and acceptance criteria defined. |
| 2026-12-22 | Phase 1A vector shape foundation (first slice) | Done | Added `js/app/16-shape-engine.js`: solid/linear/radial shape fills, vector fill-tool hit test, transform-aware vector rendering, SVG frame + SVG sequence ZIP export, side-panel controls, manual update. Tests: `node scripts/test_shape_engine.js`, `npm run check`, `node scripts/test_timeline_engine.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, Playwright smoke (render/fill/SVG/pack). |
| 2026-12-22 | Phase 1C SVG import (basic) | In progress | Added basic SVG import (`Import SVG`) for path/rect/circle/ellipse/line/polygon/polyline and M/L/H/V/C/S/Q/T/Z commands into editable vector shapes. Full fidelity (arcs/gradients/transforms/text) remains. |
| 2026-12-22 | Phase 3 frame labels/comments (slice) | Done | Added per-frame `label`/`comment` fields (UI inputs, timeline thumbnail label/tooltip, clone/pack/unpack persistence). Tests: `npm run check`, Playwright smoke (label persists in pack/clone). |
| 2026-12-22 | Phase 3 custom cubic easing (slice) | Done | Added `Custom cubic` easing for layer spans and camera keys (P1/P2 bezier controls), custom easing object support in camera sampling/eval, easing preview support. Tests: `npm run check`, `node scripts/test_timeline_engine.js`, inline Node easing/camera smoke. |
| 2026-12-22 | Phase 3 folder layer type (basic slice) | Done | Added `+ Folder` layer type (organizational marker), folder render skip, layer-panel folder indicator, pack/unpack/open persistence, manual update. Tests: `npm run check`, Playwright smoke (create/persist/compose). Note: full Animate-style nested folder collapse/depth semantics still pending. |
| 2026-12-22 | Phase 2 symbol/library foundation (slice) | In progress | Upgraded nested cycles to a library-oriented symbol foundation: symbols get `type:'graphic'`, library naming/rename UI, library info display, manual section. Existing capture/play/transform behavior preserved. Full editable Movie Clip/Graphic/Button symbol definitions, instances, and live nested timelines still pending. |
| 2026-12-22 | Phase 1B/UX grid & snap (slice) | Done | Added stage grid overlay, grid size, and snap-to-grid pointer option; manual updated. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3 frame label navigation (slice) | Done | Added Prev/Next labeled-frame navigation buttons and handlers. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 1B vector shape transform (slice) | Done | Added Center/Flip H/Flip V actions for selected vector shape in shape panel. Tests: `npm run check`, `node scripts/test_shape_engine.js`, Playwright smoke. |
| 2026-12-22 | Phase 3/UX layer lock (slice) | Done | Added per-layer lock toggle, edit blocking for locked active layer, and persistence. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3/UX layer solo (slice) | Done | Added per-layer solo toggle; when any layer is soloed, compose renders only soloed layers; persisted in project data. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3/UX duplicate layer (slice) | Done | Added Duplicate layer action (copies layer meta, frame canvases, vector/rig data, timeline track; remaps indices). Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3/UX show/hide all layers (slice) | Done | Added Show all / Hide all layer visibility controls. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3 guide layer flag (slice) | Done | Added per-layer Guide toggle (preview visible, skipped in export/camDraw compose). Persisted in project data. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3 reverse range (slice) | Done | Added Reverse range action for From/To frame range; reverses frame order and remaps timeline/camera/FX/flash/caption markers in range. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3 duplicate range (slice) | Done | Added Duplicate range action (copies From/To frames and appends to end). Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 1B/UX wireframe preview (slice) | Done | Added Wireframe toggle for vector-shape preview (outline-only rendering mode). Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3/UX onion mode (slice) | Done | Added onion-skin mode (All layers / Active layer only) via compose `layerOnly` option. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 1B vector delete stroke (slice) | Done | Added Delete stroke action for selected vector path. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 2 symbol instance layer (slice) | Done | Added symbol IDs, "Place instance" action, `symbol` layer type rendering hook, and persistence for symbol-instance layer fields. Tests: `npm run check`, Playwright smoke (create/place/render/pack). Full editable nested timelines still pending. |
| 2026-12-22 | Phase 2 symbol instance editing (slice) | Done | Added library symbol selector, Update frames (re-capture range), instance-property Apply when symbol layer selected (including retarget to selected symbol), unique IDs on duplicate symbol. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 2 convert-layer-to-symbol (slice) | Done | Added Convert layer to symbol (captures active layer range into library symbol and converts layer to symbol instance). Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 2 nested timeline discoverability (slice) | Done | Documented existing nested-cycle editor (Capture/Open/Save/Set key/play/loop) in manual; added nested symbol ID; clarified limits. Tests: `npm run check`, Playwright smoke (open/save). |
| 2026-12-22 | Phase 3 tween custom cubic (slice) | Done | Added Custom cubic easing option to Generate frames tween panel (uses AvaTimeline.evalEase for span easing). Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 4 text outline option (slice) | Done | Added optional outline stroke for text tool placement. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 1B/UX stage guides (slice) | Done | Added Guides toggle (center crosshair + safe-area rectangles) on stage. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3/UX scene rename (slice) | Done | Added Rename scene control. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 5 audio volume persistence (slice) | Done | Persisted/restored per-scene music/effects volume (mv/fv) in commit/pack/unpack-enter/duplicate flows. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3/UX onion opacity (slice) | Done | Added Onion % opacity control for onion-skin previews. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 6 import image sequence (slice) | Done | Added Import seq (multi-image) to insert image frames after current frame on active layer. Tests: `npm run check`, Playwright smoke (UI/handler presence). |
| 2026-12-22 | Phase 1B path simplify (slice) | Done | Added Simplify action for selected vector path (removes near-collinear/redundant points). Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 1B duplicate stroke (slice) | Done | Added Duplicate stroke action for selected vector path. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 2 symbol definition model (slice 1) | Done (foundation) | Normalized symbol schema (id/name/type) on load/create; symbol capture/update/convert now store srcFrames/srcLM source metadata for future edit-in-place; instance references remain by symbol ID. Tests: `npm run check`, Playwright smoke. Full editable symbol-definition editing + live multi-instance stage authoring still pending. |
| 2026-12-22 | Phase 2 edit-in-place symbol save-back (slice 2) | Done (foundation) | Generalized nested symbol editor to Edit symbol/Save symbol for library symbols with source data; save rebuilds symbol frame cache and returns to scene. Tests: `npm run check`, Playwright smoke. Still pending: full Movie Clip/Graphic/Button semantics, live multi-instance stage preview, instance property panel (loop/first frame), symbol timeline authoring parity. |
| 2026-12-22 | Phase 2 instance loop/offset properties (slice 3) | Done (foundation) | Added symbol-instance Loop mode (Loop/Play once/Single frame) + offset/rate persistence and render support. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3 folder grouping (slice) | Done (basic) | Added layer-to-folder grouping (group field), folder visibility/lock propagation, UI assign/clear, and persistence/remap handling. Tests: `npm run check`, Playwright smoke. True multi-level folder semantics still pending. |
| 2026-12-22 | Phase 3 motion-path easing (slice) | Done | Motion path apply now uses selected tween easing (including custom cubic) for path timing. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3 mask-role layer (slice) | Done | Added Mask (M) layer role toggle (mask-source layer not drawn directly) + persistence; works with existing mask binding. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 1B stroke cap/join/taper (slice) | Done (basic) | Added per-vector-stroke cap/join/taper start/end controls and render/SVG cap+join support. Taper is basic segment-width preview (not full variable-width profile). Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 1B whole-shape move/bbox (slice) | Done (basic) | Vector tool can drag selected shape body to move whole path; selected shape shows bounding-box overlay. Tests: `npm run check`, Playwright smoke. Full transform handles/scale/rotate/multi-select still pending. |
| 2026-12-22 | Phase 1B gradient on-canvas handles (slice) | Done (basic) | Linear/radial gradient fills show draggable on-canvas handles in Vector tool; moving shape also moves its gradient. Tests: `npm run check`, Playwright smoke. Full gradient stop/opacity editor still pending. |
| 2026-12-22 | Phase 6 audio mute controls (slice) | Done (basic) | Added per-scene mute toggles for Dialogue/Music/FX (UI + playback + export + persistence). Tests: `npm run check`, Playwright smoke. Fade/trim/pan/waveform editing/sample-accurate envelopes still pending. |
| 2026-12-22 | Phase 1B vector bbox scale handles (slice) | Done (basic) | Added corner scale handles for selected vector shape (scales points and gradient). Tests: `npm run check`, Playwright smoke. Rotate handle/multi-select still pending. |
| 2026-12-22 | Phase 1B vector rotate handle (slice) | Done (basic) | Added rotate handle for selected vector shape (rotates points and gradient around center). Tests: `npm run check`, Playwright smoke. Multi-select still pending. |
| 2026-12-22 | Phase 6 audio fade in/out (slice) | Done (basic) | Added per-scene Fade in/out (s) controls persisted and applied in fast export audio mix (tracks + FX). Live playback applies basic fade-in at scene start. Tests: `npm run check`, Playwright smoke. Full live fade-out/envelopes still pending. |
| 2026-12-22 | Phase 6 audio pan (slice) | Done (basic) | Added Dialogue/Music/FX pan controls (persisted, WebAudio playback, fast export mix). Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 1B snap to center/edges (slice) | Done (basic) | When snap is enabled, pointer coordinates also snap to stage center and edges. Tests: `npm run check`. |
| 2026-12-22 | Phase 2 symbol instance hit-select (slice) | Done (basic) | Move/Rotate/Scale tool can hit-test and select symbol-instance layers on stage. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3 motion path from vector path (slice) | Done (basic) | Motion path Apply can follow the selected vector stroke as a path (sampled by polyline). Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3 shape tween (basic, same-topology) | Done (limited) | Added Shape tween range for vector shapes on active layer: interpolates points/width/color/alpha across From/To when shape/point counts match. Tests: `npm run check`, Playwright smoke. No shape hints/contour morphing/auto-topology yet. |
| 2026-12-22 | Phase 1B/8 SVG arc import (slice) | Done (basic) | Added basic SVG arc (A/a) path command support (approximated to cubic beziers) in SVG path import. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 1B/8 SVG transform import (slice) | Done (basic) | Added basic SVG transform import (translate/scale/rotate/matrix/skew, incl. parent group transforms) when importing SVG shapes. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3 frame label color tag (slice) | Done (basic) | Added frame label color tag (UI + thumbnail indicator + persistence/clone). Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 1B pick vector style (slice) | Done | Added “Pick from shape” to copy selected vector shape style into fill/stroke controls. Tests: `npm run check`. |
| 2026-12-22 | Phase 3 keyframe jump nav (slice) | Done | Added ◀ Key / Key ▶ buttons to jump to previous/next transform keyframe on active layer. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 3 onion tint toggle (slice) | Done | Added onion tint toggle (colored prev/next or neutral). Tests: `npm run check`. |
| 2026-12-22 | Phase 6 audio live fade-out (slice) | Done (basic) | Live playback now schedules basic fade-out toward scene end for dialogue/music/fx when Fade out is set (immediate-start tracks; delayed-start basic). Export fade already existed. Tests: `npm run check`. |
| 2026-12-22 | Phase 5/UX layer opacity slider (slice) | Done | Added active-layer opacity slider (UI + sync + render/save). Opacity was already in model/export; now user-editable. Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 5/UX layer blur/chroma sliders (slice) | Done | Exposed existing layer blur/chroma model+render as active-layer UI sliders (sync/save/render). Tests: `npm run check`, Playwright smoke. |
| 2026-12-22 | Phase 1B vector multi-select basics (slice) | Done (basic) | Shift-click on stage (or shape buttons in Vector shapes panel) toggles multi-selection of vector paths (`PATH.sels`); basic ops (Apply fill, Clear fill, Apply stroke, Center, Flip H/V, Pick from shape) now apply to all selected shapes; selection list UI in `#vecShapePanel`. Tests: `npm run check`, Node shape/timeline/deep-parity/upgrades suites, Playwright smoke. Node/handle drags and bbox handles remain single-shape (documented limit). |
| 2026-12-22 | Phase 3 true folder nesting (slice) | Done (basic) | Nested folders now behave as a parent/child stack: layer rows indent by ancestor depth (14px per level), folder ▸/▾ collapse hides all descendants from the layer list, folder lock propagates recursively to descendants in the input dispatch, and assigning a folder into its own descendant is blocked (cycle guard). Also fixed a pre-existing index-remap bug: add-layer actions (`la`/`lr`/`lf`/`ldup`) did not remap `parent`/`mask`/`group` references on insert (delete already did), and `remapLayers` now shifts references on insert instead of nulling them. Tests: `npm run check`, `node scripts/test_shape_engine.js`, `node scripts/test_timeline_engine.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (15 checks: depth indent, recursive collapse hide, recursive lock flash + unlock, cycle guard, no console errors). |
| 2026-12-22 | Phase 1A stroke width profile / width tool (slice) | Done (basic) | Per-node stroke width multipliers (`s.widths`). Renderer samples cubic segments and strokes variable-width sub-segments (`variableStrokeSegments`), combining widths with the existing linear taper envelope (taper stays open-path only). New controls in `#vecShapePanel`: Width profile presets (Uniform, Start thin, End thin, Both thin, Pressure) + Apply profile; Node list + Width slider (0.05–3×) that live-edits the selected node's width on all selected shapes; Reset widths. Node dropdown/slider sync when a node is clicked on canvas or shape selection changes. Shape tween interpolates `widths` when both key shapes have matching-length profiles. SVG export approximates variable-width strokes with grouped per-sub-segment `<path>` elements (uniform strokes unchanged). Manual updated to `2026-12-22.25`. Tests: `npm run check`, `node scripts/test_shape_engine.js` (width helpers, segment output, variable draw, SVG approx), `node scripts/test_timeline_engine.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (17 checks). Limits: no pen-pressure input or custom brush profile library; SVG variable width is an approximation. |
| 2026-12-22 | Phase 3 shape tween v2 (slice) | Done (basic v2) | Added shape ease presets (Linear / Ease in / Ease out / Ease in-out) for Shape tween range, and point-pairing hints: on the From frame select the start shape, pair start/end node indices with the Hint dropdowns + Add hint (stored on the start shape as `hints: [[startIdx,endIdx],...]`, conflicts replace earlier pins, Clear hints removes them, editable only on the From frame, undoable). Tween pairing uses `AvaShapes.shapeHintMap` (hints first, remaining points pair in order) so rotated/reversed end point orders can be matched; invalid/out-of-range hints are ignored. Manual updated to `2026-12-22.26`. Tests: `npm run check`, `node scripts/test_shape_engine.js` (hint map permutations/conflicts/invalid, easing), `node scripts/test_timeline_engine.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (20 checks: hint UI add/conflict/clear/info, easeIn vs linear midpoint coordinates with hint pairing, From-frame guard, undo, no console errors). Limits: still same-topology only (equal shape and point counts) — no shape hints for differing topologies, no stroke-shape morphing or contour auto-matching. |
| 2026-12-22 | Phase 6 audio per-track mixer (slice) | Done (basic) | Added per-track mixer for Dialogue/Music/FX (legacy preset `amix` per scene): Solo (any solo silences non-soloed tracks; mute still wins), per-track Fade in/out (seconds) and Trim in/out (seconds). New pure engine `js/app/17-audio-mix.js` (`AvaAudioMix`: normalize, solo/mute audibility, trim/fade/envelope plans, gainAt, breakpoints, slice). Live playback (`playAud`) now schedules WebAudio gain envelopes with trim offset/end stop; FX-only playback gets a dedicated `G3V` voice gain so trimmed/faded FX-track audio does not cut scene FX clips. Fast export offline mix applies the same plans (solo/mute/trim/fade/scene fade) and gates FX clips by FX solo/mute/volume. Mixer fields persist through commit/pack/packAsync/unpack/enter, reset, and Duplicate scene (also fixed packAsync/unpack/duplicate dropping mute, scene fade, and pan fields). Manual updated to `2026-12-22.27`. Tests: `npm run check`, `node scripts/test_audio_mix.js`, `node scripts/test_shape_engine.js`, `node scripts/test_timeline_engine.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_audio_mix.py`, 22 checks: UI write/info, engine solo/trim/fade math, pack + packAsync fields, live gains, playback starts trimmed clip and suppresses soloed-out tracks, duplicate isolation, unpack round-trip, reset, no console errors). Limits: trim/fade apply to each track's audio file (FX clips remain timeline clips gated by FX solo/mute/volume and scene fades); live FX clip fades are not per-clip envelopes; trim/fade changes take effect on next play/export, not mid-playback; no waveform drag-handle trim editing yet. |
| 2026-12-22 | Phase 1B/8 SVG import fidelity (gradients/styles/inheritance slice) | Done (basic) | Expanded SVG import: reads presentation attributes and `style="..."` declarations (fill, stroke, stroke-width, stroke-linecap, stroke-linejoin, opacity, fill/stroke-opacity), inherits presentation props through ancestor groups, multiplies group opacity into fill/stroke alpha, skips `display:none`/`visibility:hidden`, and no longer adds a matching fill-color stroke when no stroke is specified (explicit defaults: fill black unless none, stroke none unless set). Linear/radial gradients are resolved from `<defs>` into editable vector gradient fills: `href`/`xlink:href` inheritance, `gradientUnits` (objectBoundingBox mapped through shape bbox vs userSpaceOnUse), `gradientTransform` + element transforms, percentage/number coordinates, `stop-color`/`stop-opacity`/style, and `url(#id)` fill/stroke fallback colors. Gradient strokes fall back to their fallback color. New pure helpers exported on `AvaShapes`: `parseSVGStyle`, `svgParseColorAlpha`, `resolveSVGGradient` (unit-tested in `scripts/test_shape_engine.js`). Manual updated to `2026-12-22.28`. Tests: `npm run check`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `node scripts/test_timeline_engine.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_svg_fidelity.py`, 18 checks: gradient defs/units/transform/stop opacity, href inheritance, style+group inheritance, opacity multiplication, line/path defaults, fallback colors, drawShape no error, SVG export defs, no console errors). Limits: not yet imported: text, filters, clip/mask paths, patterns, `<use>` instances, nested viewBox scaling; gradient strokes approximated by fallback color; radial radius under non-uniform transforms approximated by `sqrt(|det|)`; `gradientToSVG` emits rgba stop colors rather than separate stop-opacity. |
| 2026-12-22 | Phase 1B gradient stops editor (slice) | Done (basic) | Gradient fills now carry per-stop opacity (`stops[].a`, aliases `opacity`, normalized 0-1). Renderer builds `rgba()` stop colors; SVG export emits `stop-opacity` when a stop is translucent. `AvaShapes` exports pure helpers `normalizeStops`, `sortGradientStops`, `addGradientStop` (inserts midpoint of widest gap with interpolated hex color/alpha), and `removeGradientStop` (min 2 stops). New "Gradient stops" editor in `#vecShapePanel`: per-stop offset %, color, opacity %, remove (×), Add stop, Reset to 2 stops from Color A/B; live edits apply to all selected gradient shapes with one undo entry per edit burst, commit re-sorts by offset and saves/syncs; editor and info line resync on selection/fill changes/undo list refresh/unpack. New `scripts/test_shape_engine.js` coverage for stop opacity, add/remove/sort, renderer `rgba`, SVG `stop-opacity`. Manual updated to `2026-12-22.29`. Tests: `npm run check`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `node scripts/test_timeline_engine.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smokes (`smoke_gradient_stops.py`, 20 checks: UI/edit/re-sort/add/remove-min-2/reset/SVG stop-opacity/radial geometry preservation/multi-select edits/save-load restore/UI resync/no console errors; `smoke_svg_fidelity.py` still 18/18). Limits: stops edited from the side panel list (no draggable on-canvas stop handles or drag-reorder yet); Add stop color interpolation is hex-only (non-hex rgba colors keep the left neighbor color while alpha interpolates); no spread-method/repeat controls. |
| 2026-12-22 | Phase 3 timeline operations (frame range insert/remove/copy/paste + multi-select slice) | Done (basic) | Timeline operations for frame ranges: multi-frame selection in frame strip (click sets anchor, Shift+click selects contiguous From/To range, outlined thumbnails; typing From/To highlights range), Insert range (adds blank frames after To with count = From/To length), Remove range (deletes From/To frames, keeps at least one frame, moves current frame sensibly), Copy range / Paste range (independent frame clones inserted after current frame, same layer-count guard as single paste), Tag range (applies current Label and Tag color to From/To frames). New pure engine helpers `AvaTimeline.insertFrameRange(scene, at, count)` (allows at=0) and `AvaTimeline.deleteFrameRange(scene, from, to)` plus runtime wrappers `__timelineFramesInsertRange` / `__timelineFramesDeleteRange` that remap layer-timeline keys/spans, camera keys, legacy TK keys, scene FX clips, impact flashes and caption spans on insert/delete; captions overlapping a removed range are trimmed or dropped. Manual updated to `2026-12-22.30`. Tests: `npm run check`, `node scripts/test_timeline_engine.js` (new range insert at 0, range delete keys/spans/camera identity, interior span shrink, invalid range guards), `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_timeline_ops.py`, 27 checks: controls, range highlight, copy, insert + remap, remove + remap, remove-all guard, paste + remap + clone independence, Shift+click selection, tag range, pack/unpack restore, no console errors; `smoke_gradient_stops.py` and `smoke_svg_fidelity.py` still 0 failures). Limits: frame structure operations clear the edit undo/redo history rather than creating undo entries (consistent with existing New/Duplicate/Delete/Move frame buttons); no drag-select or non-contiguous multi-select; insert range always appends blank frames after To (no insert-before-From or per-frame hold duplication); range clipboard is internal only; caption spans only adjust by endpoint rules in this slice. |
| 2026-12-22 | Motion editor panel (graph for selected property with key values/easing) | `js/app/15-timeline-engine.js`, `index.html`, `Flipbook Studio.html`, `css/app.css`, `js/app/08-frames-manual-boot.js`, `scripts/test_timeline_engine.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smokes (`smoke_motion_editor.py` 46 checks: toggle/graph geometry, property switch, key list/nav, interpolated value display, Add/Update key with full-transform props + sampled opacity, Enter/click apply, undo/redo, ease/key+outgoing-span update + custom cubic, key-diamond click/drag edit with single undo step, hold-spans value/graph behavior, rig-layer hint/disabled state, no console errors; `smoke_timeline_ops.py` 27 checks; `smoke_gradient_stops.py` 20 checks; `smoke_svg_fidelity.py` 18 checks all 0 failures). Limits: motion editor edits one selected layer/property at a time (no multi-property curves, no bezier-handle graph editing, no box/lasso key selection); graph uses sampled track values and supports direct drag/edit for existing key diamonds only (no draggable curve segments, no span/kind editing in graph); Add/Update creates a full transform key at the current frame preserving sampled opacity (no partial-property-only key authoring UI); rig layers and nested-edit mode are intentionally read-only/disabled for scene timeline editing; no full Animate-class parity claimed. |
| 2026-12-22 | Paint bucket gap-close / tolerance controls (bitmap fill) | `js/app/04-input-history-tools.js`, `index.html`, `Flipbook Studio.html`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_fill_gap.py` 7 checks: controls/defaults present, gap=0 leaks through 2px gap, gap=2 bridges 2px gap and contains fill, tolerance=0 respects different-color patch, no console errors). Limits: bitmap flood-fill only (not vector contour detection / not a new vector paint-bucket engine); gap close uses a simple barrier-dilation prepass so it helps small gaps but is not a full geometric contour closer; defaults preserved (tol 60, gap 2) with a small behavior change (gap now bridges barriers before flood instead of only post-expanding the filled mask, plus fixed 2px edge expansion remains); no full Animate-class parity claimed. |
| 2026-12-22 | Snapping toggles (grid / center-edge / vector nodes) | `js/app/04-input-history-tools.js`, `index.html`, `Flipbook Studio.html`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_snap_points.py` 5 checks: controls/defaults, grid snap, center-edge snap independent of grid, node-point snap to nearby vector node, no console errors). Limits: "Snap nodes" snaps to vector shape/path node points from frame `v` data (current layer first, then other visible layers) only — not to raster content, shape bounds/centers, bezier handles, guides, or intersection points; center/edge snap uses a fixed proximity threshold; no persistent per-project snap settings beyond the live UI controls; no full Animate-class parity claimed. |
| 2026-12-22 | Rig pose-key UX hardening (status + clear key) | `js/app/05-rig-poses.js`, `index.html`, `Flipbook Studio.html`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_rig_pose_ux.py` 12 checks: controls present, explicit-key status, clear-pose-key removes key and falls back to previous keyframe, no-op clear message, reset pose still keys, no console errors). Limits: rig onion already worked via existing compose/ghost rendering (no new onion renderer added); this slice adds status/clear-key UX only (not IK/pole targets, mesh warp, weight paint, or a new pose-timeline panel); clear-key/reset follow existing rig save/sync behavior (not a dedicated undo command beyond normal app behavior); no full Animate-class parity claimed. |
| 2026-12-22 | Camera key navigation + status UX | `js/app/02-project-audio-export.js`, `js/app/01-state-render-timeline.js`, `index.html`, `Flipbook Studio.html`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_camera_nav.py` 7 checks: controls present, key count/status, prev/next key jump, remove-key status update, no console errors). Limits: camera nav/status only (no camera graph editor, no camera path preview, no separate camera track UI beyond existing controls); uses existing `CAM` key array and timeline-go-frame behavior; no full Animate-class parity claimed. |
| 2026-12-22 | Rig pose-key frame-strip marker | `js/app/01-state-render-timeline.js`, `js/app/15-timeline-engine.js`, `css/app.css`, `js/app/08-frames-manual-boot.js`, `index.html`, `Flipbook Studio.html` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_rig_marker.py` 5 checks: rig frame shows green marker, cleared key removes marker, keyed frame title includes rig pose key, non-rig active layer hides marker, no console errors). Limits: marker shows explicit per-frame rig pose keys for the active rig layer only (not inherited keys, not all rig layers at once); no pose-timeline panel or key editing from the strip; no full Animate-class parity claimed. |
| 2026-12-22 | Symbols minimal real: live instance update on symbol save | `js/app/12-deep-parity.js`, `js/app/10-scene-objects.js`, `index.html`, `Flipbook Studio.html`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_symbol_live.py` 7 checks: capture symbol, place symbol-instance layer, original render red, Edit/Save symbol regenerates frames, instance renders updated blue content, back to host, no page errors). Fixes: saveNested refreshes UI/selection and flashes "instances updated"; symUpdate sets dur and keeps selection; symDup copies srcFrames/srcLM for editable duplicates. Limits: proves live update for placed symbol-instance layers sharing symbol id (rendered from regenerated symbol frames); not full Animate symbol library/timeline parity (no movie-clip runtime semantics, no symbol overrides/tweening inside instance, no multi-symbol library management depth, no nested editable instance timelines beyond existing flow); no full Animate-class parity claimed. |
| 2026-12-22 | Symbol library info status (selected/instance count/editing) | `js/app/10-scene-objects.js` | PASS: `npm run check`, `node --check` for touched JS. Small UI status follow-up: symbol info now shows selected symbol frame count, instance-layer count, and editing-source indicator. Limits: status only (no library manager panel, no rename/replace workflows beyond existing controls). |
| 2026-12-22 | Symbol instance retarget/pick + overlay double-draw guard | `js/app/10-scene-objects.js`, `index.html`, `Flipbook Studio.html`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_symbol_retarget.py` 5 checks: place instance of selected symbol renders expected symbol, retarget switches instance to another symbol and renders it, pick-from-layer selects instance's symbol, symInfo shows instance count, no page errors). Fixes/UX: added Retarget instance and Pick from layer controls; symDraw skips overlay draw for symbols marked overlay=false or referenced by a symbol-instance layer to avoid double-draw when using instance workflow. Limits: minimal symbol-instance workflow only (no full library manager, no multi-select retarget, no instance timeline/override properties beyond existing transform/rate/offset/opacity/loop, old overlay symbols not referenced by instance layers can still overlay-render by design of legacy cycle model, no movie-clip/runtime semantics); no full Animate-class parity claimed. |
| 2026-12-22 | Symbol instance Find-instance navigation | `js/app/10-scene-objects.js`, `index.html`, `Flipbook Studio.html`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_symbol_findinst.py` 5 checks: find selects first matching instance, cycles to next, wraps, flash shows total, no page errors). Limits: cycles layer selection only (no instance list panel, no multi-scene/global search, no symbol usage report beyond existing count); no full Animate-class parity claimed. |
| 2026-12-22 | Camera key path/stage preview | `js/app/01-state-render-timeline.js`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_camera_path.py` 5 checks: yellow key dots rendered at 3 camera key positions, 3 keys exist, no page errors). Limits: simple edit-view overlay only (dots + straight segment path through key centers, current-frame dot emphasized); no draggable camera path handles, no bezier camera path, no on-stage key editing, no export overlay change; no full Animate-class parity claimed. |
| 2026-12-22 | Symbol delete usage-guard (safe remove) | `js/app/10-scene-objects.js`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_symbol_delete.py` 6 checks: delete blocked when symbol used by instance, symbol/instance preserved, unused symbol deleted, success message, no page errors). Limits: blocks delete when instance layers reference symbol (user must retarget/remove instances first); no usage list UI, no force-delete/bake option, no library manager panel; no full Animate-class parity claimed. |
| 2026-12-22 | Snap nodes: shape-bounds corner/center targets | `js/app/04-input-history-tools.js`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_snap_bounds.py` 3 checks: snap to bounds corner, snap to bounds center, no page errors). Limits: extends existing Snap nodes only (vector shape node/bounds targets on current frame; current layer first then visible layers); no edge/intersection/guide snapping, no object-transform snap UI, no magnetic smart guides; no full Animate-class parity claimed. |
| 2026-12-22 | Vector path reverse (basic) | `js/app/13-vector-path-editor.js`, `index.html`, `Flipbook Studio.html`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_vector_reverse.py` 8 checks: points reversed, handles swapped, middle-point handles swapped, widthProfile reversed, hints remapped, selected node mirrored, flash, no page errors). Limits: reverses point order and swaps in/out handles; reverses widthProfile/hints when present; no full pen/bezier workflow, no boolean/contour tools, no topology repair; no full Animate-class parity claimed. |
| 2026-12-22 | Camera key on-stage drag (Move tool, limited) | `js/app/04-input-history-tools.js`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_camera_drag.py` 3 checks: drag camera key dot to new position, undo restores position, no page errors). Limits: only when Move tool active on a non-rig layer and pointer is within 10px of a camera key dot; no dedicated camera tool, no drag of camera frame box/zoom/rotation, no multi-key selection; can take precedence over layer move when clicking directly on a key dot; no full Animate-class parity claimed. |
| 2026-12-22 | Frame label/note UI surfaced (existing model) | `index.html`, `Flipbook Studio.html`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_frame_label.py` 7 checks: label/comment stored per frame, unlabeled frame empty, jump to next/prev labeled frame wraps, input reflects jumped frame, no page errors). Notes: JS model/sync/setupFrameMeta already existed; this slice added missing timeline-bar controls (Label, color, ◀L/L▶, Note) and manual entry. Limits: basic label/comment/color only; no frame-tag panel, no label-colored timeline strips, no search/filter; no full Animate-class parity claimed. |
| 2026-12-22 | Frame tags panel + label-colored timeline strips | `index.html`, `Flipbook Studio.html`, `js/app/01-state-render-timeline.js`, `css/app.css`, `js/app/08-frames-manual-boot.js` | PASS: `npm run check` (28 JS files, HTML sync OK), `node scripts/test_timeline_engine.js`, `node scripts/test_shape_engine.js`, `node scripts/test_audio_mix.js`, `python scripts/test_deep_parity.py`, `python scripts/test_animate_upgrades.py`, `python scripts/test_roundtrip.py`, Playwright smoke (`smoke_frame_tags.py` 7 checks: labeled class, colored border strip, label chip text/color, tag panel shows labeled frames, clicking tag jumps, no page errors). Notes: built on existing frame label/comment/color model and setupFrameMeta/sync support. Limits: inline tag chip list (no dedicated filter/search/management panel), simple colored border+chip strip (not full label track lanes); no full Animate-class parity claimed. |
| 2026-12-25 | All-MD plan reconciliation (docs audit) | Done | Audited the git-tracked plan Markdown (`docs/ANIMATE_PARITY_NEXT_PLAN.md`, this roadmap, `FUTURE_PLAN_NOT_NOW.md`, `docs/ANIMATION_UPGRADES.md`) against code/manual. Rewrote the next-plan as v3 with verified shipped catalog, source reconciliation, OSS inspiration coverage, and one ordered remaining queue (1-57) covering every unimplemented item (incl. roadmap extras, pose-capture leftovers, background removal, upgrade-audit limits). Superseded the old scope freeze; updated phase status labels/checklist pointer. No app/manual behavior changed; only plan Markdown changed; no parity claim. Tests: `npm run check`. |

## Consolidation note (2026-12-25)
- `docs/ANIMATE_PARITY_ROADMAP.md`, `docs/ANIMATION_UPGRADES.md`, and `FUTURE_PLAN_NOT_NOW.md` were merged into this file (Appendices C, A, B) and deleted as separate files.
- Future plan updates happen in this single MD only.
