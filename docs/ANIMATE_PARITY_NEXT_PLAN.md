# Animate-Class Remaining Work Plan (v3 - all-MD reconciled)

Date: 2026-12-25
Status: execution-ready. This plan does **not** claim Animate parity is complete.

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
| `docs/ANIMATE_PARITY_NEXT_PLAN.md` | Original 11 workstreams (symbols, brush, vector, timeline, rigging, text/filters/camera, audio, runtime, workflow polish, interop, desktop/perf) + OSS inspiration map | All done items in shipped catalog; all remaining items in queue below (superseded by this v3 list). |
| `docs/ANIMATE_PARITY_ROADMAP.md` | Phase 0 schema/deterministic export/renderer contract; Phase 1B ink bottle/merge/snap/guides; Phase 1C SVG fidelity + animated SVG + vector optimization + pending `scripts/test_vector_shapes.py`; Phase 2 symbol library mgmt/types/vector-preserving/nested replacement; Phase 3 motion tween objects/classic controls/on-stage path/edit-multiple-frames/sound sync modes; Phase 4 arbitrary skeleton/mesh/weights/pose refs/export parity; Phase 5 filter stack/color effects/3D/dynamic text/font embedding/text-on-path; Phase 6 sync modes/continuous scrub/shared sample-accurate mixdown/audio mgmt+recording; Phase 7 PSD/AI, GIF/alpha, runtime scripts/components/preloaders/JS API, FLA/XFL/SWF; Phase 8 desktop shell, pro panels, plugin/macros, performance/memory/mobile, accessibility/localization/onboarding; progress log limits | Queue items 1-57 (see source tags). Its 2026-12-22 scope freeze is superseded by this plan. |
| `FUTURE_PLAN_NOT_NOW.md` | Pose Capture remaining QA/tuning/framing/deterministic sampling/offline assets/UX/tests; Phase 3 Background Removal | Queue items 48-49. Its Phase 0/1/2 pose capture + reference video/image pose extraction is in shipped catalog. |
| `docs/ANIMATION_UPGRADES.md` | Notes call out non-level-5 gaps: no full physics camera spring, no multi-pass bloom/limb-only blur, no window-edge fracture physics, no full variable-width vector brush editor/per-stroke vector smear brush, no full DAW continuous scrub, no 12/24 dual-track editor, no physical Android benchmark | Queue items 12, 16, 33, 35, 53. |
| `MASTER FLIPBOOK ANIMATION STUDIO.md` | Master user manual; feature truth + "Current limits" | Limits updated 2026-12-25 to match verified state; remaining work covered by queue. Keep mirrored with `USER_MANUAL_SECTIONS`. |
| `README.md` | Feature overview/usage; no separate plan backlog | Points readers to this plan; feature list not a backlog. |
| `CONTRIBUTING.md` / `SECURITY.md` / `js/vendor/mediapipe/README.md` | Process/security/vendor notes only | No plan items; manual/AI-KB sync rule is part of Definition of done. |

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
- Audited every markdown plan (`docs/ANIMATE_PARITY_NEXT_PLAN.md`, `docs/ANIMATE_PARITY_ROADMAP.md`, `FUTURE_PLAN_NOT_NOW.md`, `docs/ANIMATION_UPGRADES.md`, `MASTER FLIPBOOK ANIMATION STUDIO.md`, `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, vendor README) against code/manual.
- Consolidated every unimplemented item from those files into the ordered queue 1-57 above, mapped open-source inspiration ideas to queue items, moved already-shipped features into the verified catalog so slices are not re-implemented, and recorded roadmap scope-freeze supersession.
- No app behavior changed in this audit; no parity claims added.
