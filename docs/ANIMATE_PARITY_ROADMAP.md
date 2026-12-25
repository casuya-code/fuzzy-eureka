# Flipbook Studio → Animate-Class Roadmap

**Goal:** evolve Flipbook Studio from a focused browser 2D flipbook/rig studio into a top-level, Animate-class 2D animation authoring system: a real vector/symbol document model, production timeline and rigging, reliable audio and publishing, and an interactive HTML5 runtime.

**Status:** active. This is a living implementation plan, not a marketing claim.

> **Naming and claims:** "Adobe Animate" and "Flash" are Adobe trademarks. The product target is an **Animate-class** studio; we do not ship Adobe branding, copied UI trade dress, or unsupported "better than Adobe Animate" claims. Compatibility work (for example importing `.fla`/`.xfl` or exporting `.swf`) must be described honestly as partial compatibility until verified.

> **Scope freeze superseded (2026-12-25):** The 2026-12-22 freeze below is no longer active. The owner expanded scope to the full Animate-class plan; all remaining work from this roadmap is consolidated in dependency order in [`docs/ANIMATE_PARITY_NEXT_PLAN.md`](ANIMATE_PARITY_NEXT_PLAN.md) (v3, queue 1-57). Phase headings below are historical labels; see the next-plan for the verified done catalog and ordered remaining queue.
>
> _Historical freeze (superseded):_ dedicated tag filter/search panels and comment threading; full label track lanes (simple inline tag chips and colored strips are accepted); vector boolean/contour/advanced pen tools; mesh rigging and multi-track motion graphs; interactive runtime export/interop beyond MP4, GIF, PNG sequence, and JSON project save/load; symbols/library depth; editable text objects; filter stacks.

---

## 1. Ground rules

1. **Honest status.** Every capability in this document is marked `Planned`, `In progress`, `Partial`, or `Done` with a test reference. "Animate-level" ratings in `docs/ANIMATION_UPGRADES.md` are historical self-assessments, not external benchmarks.
2. **Small verified milestones.** Each milestone ships with pure-function Node tests where possible and a Playwright browser test for UI/persistence/render paths.
3. **Documentation is part of the feature.** UI/feature changes update `USER_MANUAL_SECTIONS` and `USER_MANUAL_VERSION` in `js/app/08-frames-manual-boot.js`.
4. **HTML entry files stay identical.** `index.html` and `Flipbook Studio.html` must stay byte-for-byte synchronized (`npm run check`).
5. **Backward compatibility.** Opening existing `.flipbook.json` projects must keep working. New format fields are optional and migrated on load.
6. **Deterministic rendering.** Preview, thumbnails, video export, SVG export, and future runtime must sample the same scene/timeline state for the same frame/time.
7. **No dependency on a single browser codec.** Video export needs a deterministic offline path and explicit fallbacks; features must not silently disappear based on `MediaRecorder` support.

---

## 2. Verified baseline (start of roadmap)

### What exists and is useful

- Raster frame-by-frame drawing, onion skin, layers, holds, frame copy/paste, FPS, scene management.
- Camera keys, motion paths, basic motion/classic/shape spans, timeline engine (`js/app/15-timeline-engine.js`).
- Stickman rig with 2-bone IK, pins, sockets, pose library, prop attach/throw, squash/stretch.
- Partial vector tooling: stroked Bezier paths, path node editing (`js/app/13-vector-path-editor.js`), pressure-weighted strokes.
- Nested cycles captured as raster clips (`UP.syms`) with transform/timing keys.
- Layer blend/opacity/glow/blur/chroma, live destination-in masks, shadow, live shatter.
- Three audio tracks (dialogue/music/SFX), effect clips, waveform scrub/audition, basic lip-sync.
- Exports: `.flipbook.json`, PNG, spritesheet, PNG sequence ZIP, WebM/MP4 via browser support, MP4 offline WebCodecs path when available.
- AI assistant with safe predefined actions and optional visitor Groq key; local Director Coach.

### Verified gaps (source of truth: manual line 288, upgrade audit, README)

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

## 3. Target architecture

### 3.1 Document model v3 (planned)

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

### 3.2 Engine modules

| Module | Responsibility | Status |
|---|---|---|
| `js/app/15-timeline-engine.js` | Sampling, easing, key/span edits, frame remapping | Done (browser + Node) |
| `js/app/16-shape-engine.js` | Vector shape model, fills/gradients, hit testing, SVG path output | **In progress (Phase 1A)** |
| future `17-symbol-engine.js` | Symbol definitions, instances, nested playheads, library | Planned |
| future `18-rig-engine.js` | Skeleton hierarchy, constraints, mesh/skin deformation | Planned |
| future `19-audio-engine.js` | Sync modes, gain envelopes, offline mixdown | Planned |
| future `20-runtime.js` | Timeline scripts, events, components, HTML5 publish | Planned |

Each engine is DOM-light and unit-testable in Node; browser integration lives in the same file or an adapter module.

### 3.3 Rendering contract

A layer renders through one ordered pipeline for preview and export:

1. Resolve layer transform (timeline sample → fallback frame matrix) and parent offset.
2. Build layer content: raster canvas, vector shape list, rig pose, or symbol instance frame.
3. Apply layer effects (mask, blur, shadow, chroma, filters).
4. Composite with blend/opacity in scene order.
5. Apply camera, captions/flashes/overlays.

Vector layers must use the same transform/timeline path as raster layers. New features should extend this pipeline instead of bypassing it with a special case in `compose()`.

---

## 4. Phased plan

### Phase 0 - Foundation and migration (Partial; queue 1-2)

- Project format v3 with explicit schema/version, migration from v1/v2, validation on open, and clear error messages.
- Separate project-level library/assets from scene-level data in `pack`/`packAsync`/`unpack`.
- Shared renderer contract helpers so vector/raster/rig/symbol layers share transform/timeline sampling.
- Export abstraction: render any frame at any `tFloat` deterministically (used by PNG, SVG, video, future runtime).
- Regression test suite in `npm run check` (Node unit tests) plus browser smoke tests documented in `CONTRIBUTING.md`.

**Acceptance:** old demo projects open and round-trip with no data loss; new fields survive save/open; existing Playwright checks pass.

### Phase 1 - Vector and shape core (Partial; queue 15-21)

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

### Phase 2 - Symbols, library, and nested timelines (Partial; queue 3-7)

- Real `SymbolDefinition` model and project library panel: folders, rename, duplicate, delete, instance counts.
- Symbol types: Graphic, Movie Clip, Button (button behaviors arrive with runtime).
- Create symbol from selection/frame range **without rasterizing vector content**.
- Symbol instance as a layer/object referencing library symbol ID; per-instance transform, color/alpha effects, playback mode (loop/play once/single frame), start frame, rate.
- Live edit-in-place nested timeline; edits propagate to every instance.
- Replace existing nested-cycle capture path with the new symbol system while keeping old projects loading.

**Acceptance:** editing a symbol updates multiple instances in preview/export; nested vector content remains editable; library round-trips through save/open; old nested-cycle projects load.

### Phase 3 - Timeline and animation workstations (Partial; queue 8-14)

- Animate-style layer model: normal, folder, mask, guide, motion-guide layers; layer locking/visibility, nested layer groups.
- Frame model: keyframe/blank keyframe, frame labels/comments, frame picker, multi-frame selection, edit-multiple-frames mode.
- Tween system: proper motion tween objects, classic tween controls, editable on-stage motion path, custom cubic easing editor per span/property, shape hints, robust shape tween.
- Timeline UX: per-layer tracks rather than single active-layer strip, expand/collapse folders, drag-select frames, add/remove keyframes via context actions.
- Sound layers tied to timeline frames with sync modes.

**Acceptance:** a multi-layer character/shot can be authored using folders, labels, masks, motion/shape tweens and editable paths; timeline operations preserve timing and undo/redo.

### Phase 4 - Rigging and deformation (Partial; queue 22-27)

- General bone tool: arbitrary skeleton hierarchy, parent/child chains, length/rotation limits, IK/FK modes.
- Mesh deform and envelope deformation, weighted binding of vector/raster assets to bones.
- Pose library upgrade to full rig/pose/symbol references; copy/paste pose; animation sharing.
- Rig renderer/export parity across preview, PNG, SVG and video.

**Acceptance:** a multi-bone character with a weighted vector/raster mesh animates via IK/FK; pose keys interpolate and export correctly.

### Phase 5 - Compositing, text, camera and 3D (Partial; queue 28-33)

- Filter stack: drop shadow, blur, glow, bevel, gradient glow, adjust color; vector/raster parity.
- Color effects: brightness, tint, alpha, advanced color transforms; blend modes parity.
- Camera tool + 3D layer transforms (X/Y/Z rotation/translation, perspective, parallax depth), keyed camera layer.
- Real text engine: static/dynamic/input text, font embedding, kerning/leading, text-on-path, editable text objects.
- Node compositor is an optional stretch goal (After Effects-adjacent), not required for Animate-class parity.

**Acceptance:** filters/color effects and 3D/camera settings reproduce in export; text objects remain editable and embed fonts.

### Phase 6 - Audio production (Partial; queue 14, 34-37)

- Event/Start/Stop/Stream sync modes on timeline sound layers.
- Waveform timeline display per layer, gain envelopes/fades, trim/offset, per-clip properties.
- Continuous scrub preview, audition, loop/range playback.
- Sample-accurate offline mixdown shared by MP4/WebM export and runtime.
- Audio asset management and formats; recording if feasible.

**Acceptance:** audio stays in sync with holds/tweens on export; waveform and envelope edits round-trip.

### Phase 7 - Import, export, publishing, and interactive runtime (Partial; queue 43-52)

- Import: SVG (editable), PSD/AI layered handoff where feasible, audio/video/fonts; keep imported assets in library.
- Export: SVG/sequence, animated GIF, alpha video, WebM/MP4, image sequences, spritesheets, HTML5 Canvas/WebGL interactive package.
- Runtime: timeline scripts (`stop`, `play`, `gotoAndPlay`, labels), event handlers, button/component model, preloaders, simple JS API.
- Compatibility formats (FLA/XFL/SWF) as a separately tested adapter; avoid claiming full compatibility until verified.

**Acceptance:** a scene can be published as a self-contained interactive HTML5 package with buttons, timeline control, and synced audio; SVG/GIF/video exports verified in browser tests.

### Phase 8 - Desktop shell, UX, extensibility, performance (Partial groundwork; queue 42, 53-57)

- Optional desktop shell (Tauri/Electron) with native file associations, multi-document workflow, automatic backup, crash recovery.
- Professional panels: library, color/gradients, align/distribute, transform, properties, publish settings, workspace layouts.
- Extensibility: plugin/command API, script macros (JSFL-like), reusable components.
- Performance: GPU/canvas optimization, large scene/timeline benchmarks, memory budgets, mobile/tablet ergonomics.
- Accessibility, localization, onboarding, comprehensive reference manual and tutorials.

**Acceptance:** documented performance budgets pass on benchmark projects; plugin API has examples and tests; desktop build opens/saves/publishes without data loss.

---

## 5. Gap coverage matrix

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

## 6. Definition of top-level / Animate-class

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

## 7. Phase 1A implementation checklist (current)

- [x] `js/app/16-shape-engine.js`: pure shape model + browser rendering/SVG integration.
- [x] `js/app/13-vector-path-editor.js` / renderer: filled Bezier shapes with solid and gradient fills.
- [x] Fill tool fills closed vector shapes before falling back to raster fill.
- [x] Vector layers respect layer transform/timeline matrix and preserve co-located raster pixels.
- [x] Side panel controls for fill type/colors/apply/clear and SVG frame/sequence export.
- [x] `scripts/test_shape_engine.js` Node tests.
- [ ] `scripts/test_vector_shapes.py` Playwright tests (render, fill tool, undo, transform, SVG, round-trip). *(smoke done inline; dedicated script still to add - tracked as queue item 21 in `docs/ANIMATE_PARITY_NEXT_PLAN.md`)*
- [x] Manual entries updated; `index.html` / `Flipbook Studio.html` kept in sync.

---

## 8. Progress log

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
| 2026-12-25 | All-MD plan reconciliation (docs audit) | Done | Audited `docs/ANIMATE_PARITY_NEXT_PLAN.md`, this roadmap, `FUTURE_PLAN_NOT_NOW.md`, `docs/ANIMATION_UPGRADES.md`, `MASTER FLIPBOOK ANIMATION STUDIO.md`, `README.md`, `CONTRIBUTING.md`, `SECURITY.md` against code/manual. Rewrote the next-plan as v3 with verified shipped catalog, source reconciliation, OSS inspiration coverage, and one ordered remaining queue (1-57) covering every unimplemented item (incl. roadmap extras, pose-capture leftovers, background removal, upgrade-audit limits). Superseded the old scope freeze; updated phase status labels/checklist pointer; manual current-limits text refreshed. No app behavior changed; no parity claim. Tests: `npm run check`. |
