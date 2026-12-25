# Animate-Class Remaining Work Plan (v2)

Date: 2026-12-24
Status: Planning (execution-ready slices). This plan does **not** claim Animate parity is complete.

## How to use this plan
- Implement in **small verified slices**. Each slice must preserve existing behavior, keep `index.html` and `Flipbook Studio.html` identical, update `USER_MANUAL_SECTIONS` / `USER_MANUAL_VERSION` when UI/features change, and pass verification.
- After every slice: `npm run check` + relevant Node/Playwright smokes/tests. Do not claim full parity.
- Do not touch pre-existing untracked files `_ids.txt` and `_used_ids.txt`.
- Goal is **Animate-class** workflow parity in stages (not Adobe branding/trademark claims).

## Verification baseline (run after relevant slices)
- `npm run check` (JS syntax + HTML sync)
- `node scripts/test_shape_engine.js`
- `node scripts/test_timeline_engine.js`
- `python scripts/test_deep_parity.py`
- `python scripts/test_animate_upgrades.py`
- Targeted Playwright smoke for the changed UI/behavior (Chrome: `C:\Program Files\Google\Chrome\Application\chrome.exe`)

## Current foundations (do not regress)
- Project/scene/layer/frame model with `.flipbook.json` v2/tlv1 compatibility (`js/app/02-project-audio-export.js`).
- Vector shape foundation/fills/SVG frame+sequence export/basic SVG import (`js/app/16-shape-engine.js`).
- Timeline engine for layer transform keys/spans + camera keys/custom cubic (`js/app/15-timeline-engine.js`).
- Nested-cycle editing (capture/open/save/keyframe) (`js/app/12-deep-parity.js`) and symbol library/instance layer foundation (`js/app/10-scene-objects.js`).
- Layer controls: visibility/lock/solo/guide/folder/duplicate/reorder/merge/copy-range.
- Motion tween generation and custom cubic easing.
- Stickman rig (pose/keyframe/interpolate/IK/props), camera keys, AvA motion paths/presets, captions/reference image/audio tracks + basic lip-sync, WebM/MP4/PNG export.
- Procedural scene-script/rig-spec preview import (read-only), AI assistant + Director Coach, AI pose capture MVP (`pose-lab.html`).

## GitHub inspiration map (use ideas, not clones)

| Source | Borrow | Do not copy |
| --- | --- | --- |
| **Wick Editor** (closest Flash/Animate-like, browser) | Reusable symbol clips, live instance editing, simple library UX, timeline-friendly sound/actions | Full codebase/UI clone |
| **Synfig Studio** | Parameter tweening mindset, motion graph/value control, deformation later | Heavy node-graph complexity |
| **Tahoma2D / OpenToonz** | Palette/style discipline, camera/parallax depth, gap-close/fill discipline | Full Xsheet/production complexity |
| **Pencil2D** | Fast frame-by-frame ergonomics, simple defaults | Over-simplifying advanced features away |
| **Krita** | Brush feel: stabilizer, pressure/size dynamics, presets | Full painting app scope |
| **Glaxnimate** | Vector keyframe/transform UX, portable motion mindset | Lottie-only pipeline assumptions |
| **Friction / enve** | Small motion-graph/transform-handle UX | Full motion-graphics editor scope |
| **TupiTube** | Beginner templates/starters | Toy-only limits |

## Missing gaps (deduped)

### Already planned (core parity path)
- Live symbol definitions + instances (edit once, update everywhere), edit-in-place, instance properties.
- Timeline depth: true folder nesting, mask semantics, motion guide path, shape tween v2, motion editor, timeline operations.
- Vector workflow: transform box/multi-select, gradient handles, stroke profiles/width, gap-close contour fill, snapping/guides, SVG fidelity.
- Rigging/deformation: IK constraints/pole targets, mesh warp, weight painting, presets/templates.
- Text/filters/camera depth: editable text object, text-to-vector, filter stack, 2.5D camera/parallax.
- Audio production: per-track mute/solo/volume/pan, fade/trim, waveform interaction, sample-accurate export mix.
- Safe interactive runtime/components/HTML5 bundle (no `eval`).
- Interop/performance/desktop packaging/extensibility.

### New gaps to add (from GitHub inspiration)
- **Brush engine quality pass:** stabilizer/smoothing, pointer-pressure size/opacity, taper, small brush preset set (high value for stickman frame-by-frame).
- **Color palette/swatches + saved styles:** reusable character colors/styles.
- **Unified library/assets panel:** symbols, stamps, imported images/audio, reusable poses/rig presets in one place.
- **Onion-skin controls upgrade:** previous/next counts, tint, opacity range, keyframe-only mode.
- **Transform ergonomics:** visible handles/pivot, flip horizontal/vertical, basic align/distribute (for selection/vector/object where applicable).
- **Export extras:** GIF, PNG sequence/spritesheet + JSON metadata; Lottie only when vector/timeline data maps cleanly.
- **Starter templates/sample packs:** stickman fight, walk cycle, dialogue, popup smash (reusing existing project JSON/presets).
- **Keyboard shortcut map/customization:** power-user speed, simple defaults.
- **Autosave/version snapshots:** explicit recovery snapshots/versions (beyond current autosave hardening).

## Remaining work (planned slices)

> **Execution mode:** go straight down `Direct execution order (all remaining work)` below. One verified slice per step; keep moving forward instead of re-listing partial status.

### 1) Symbols/library: live symbol definitions + instances (highest value)
**Goal:** move from raster-cycle/nested-cycle foundations to reusable symbol definitions with live instance editing.

**Slices**
1. **Symbol definition model (data-only, backward compatible)**
   - Add `project.symbols`/scene-safe symbol table with IDs, type (`graphic|movieclip|button` placeholder), source frames/layers/timeline metadata.
   - Keep existing `UP.syms` cycles/nested cycles working; migrate lazily.
   - Touch: `js/app/02-project-audio-export.js`, `js/app/10-scene-objects.js`, `js/app/12-deep-parity.js`.
   - Accept: old projects load; new fields round-trip; no behavior change.

2. **Instance layer references definition (not copied pixels)**
   - Symbol layer stores `symbolId` + instance props (transform/opacity/blend/rate/loop/start/frame offset).
   - Render resolves definition at draw time (preview + export/camDraw paths).
   - Touch: `js/app/01-state-render-timeline.js`, `js/app/10-scene-objects.js`, `js/app/02-project-audio-export.js`.
   - Accept: editing symbol definition updates all instances after refresh/render.

3. **Edit-in-place symbol mode (real nested editing)**
   - Enter symbol from instance/library; show breadcrumb/exit; edits apply to symbol definition timeline/layers.
   - Reuse existing nested edit guard (`__nestEditing`) pattern; prevent scene switching/export conflicts.
   - Touch: `js/app/12-deep-parity.js`, `js/app/08-frames-manual-boot.js`, `index.html`.
   - Accept: edit symbol contents, exit, instances update; save/load preserves.

4. **Instance properties panel**
   - UI for loop mode (loop/play once/single frame), first frame, speed, transform, opacity, blend.
   - Touch: `index.html`, `js/app/10-scene-objects.js`, `js/app/08-frames-manual-boot.js` manual.
   - Accept: properties persist and affect playback/export.

**Risks:** state confusion between scene edit and symbol edit; timeline remap/indexing. Mitigate with explicit edit context and existing pre/busy guards.

### 2) Drawing feel + brush engine (new, high value)
**Goal:** make hand-drawn stickman/frame-by-frame drawing feel solid.

**Slices**
1. **Brush stabilizer/smoothing**
   - Add adjustable smoothing/stabilizer for pen/brush/eraser strokes; keep low-latency default.
   - Touch: `js/app/04-input-history-tools.js`, `js/app/08-frames-manual-boot.js`, `index.html`.

2. **Pointer pressure + taper presets**
   - Use PointerEvent pressure where available; size/opacity curves; taper presets for brush/pen.
   - Touch: `js/app/04-input-history-tools.js`, `js/app/11-vector-strokes.js`, `index.html`.

3. **Brush presets**
   - Small preset set (ink, pencil, marker, soft) with size/opacity/stabilizer defaults; persist in project/UI state as appropriate.
   - Touch: `js/app/04-input-history-tools.js`, `js/app/02-project-audio-export.js` (only if persisted), `js/app/08-frames-manual-boot.js`.

**Acceptance:** strokes feel smoother, pressure works on supported devices, presets apply without regressing existing tools/undo.

### 3) Vector workflow (Animate-class drawing depth)
**Goal:** move from basic shapes to practical vector animation workflow.

**Slices**
1. **Selection/transform box for vectors**
   - Bounding box handles (move/scale/rotate) for selected shape(s); multi-select list basics.
   - Touch: `js/app/16-shape-engine.js` (or new `js/app/16a-vector-ui.js`), `js/app/04-input-history-tools.js`.

2. **Stroke profiles & width tool**
   - Per-stroke width profile (uniform + simple taper/pressure-like profile), cap/join controls.
   - Touch: `js/app/16-shape-engine.js`, `js/app/11-vector-strokes.js`, render + SVG export.

3. **Gradient on-canvas handles**
   - Drag linear/radial endpoints/radius on stage; snap/grid aware.
   - Touch: `js/app/16-shape-engine.js`, `js/app/04-input-history-tools.js`.

4. **Shape boolean/merge (basic)** - DONE (2026-12-25, scoped)
   - Implemented Union / Subtract / Intersect in the Vector shapes panel using vendored `js/vendor-polygon-clipping.js` (polygon-clipping) on flattened closed paths; pure helper `AvaShapes.booleanShapes` + `booleanSelectedShapes` browser action.
   - Results replace the selected shapes (lowest selected = style base and Subtract base), curves are flattened to straight-segment corner nodes (small RDP tolerance), holes are preserved via `s.holes` and rendered/SVG-exported with even-odd fill, excluded from hit-testing and vector Fill. Undo restores originals. Empty results remove the selected shapes.
   - Limits: not bezier-accurate boolean geometry; holes are straight-segment rings not individually node-editable yet; no SVG compound-path import to holes.

5. **Paint bucket gap closing + contour fill** - DONE (2026-12-25, scoped)
   - Raster Fill gap close already existed (Fill tool Gap close 0-12 px). Added vector closed-region detection + contour fill: vector strokes are rasterized at canvas resolution, gaps are bridged with the same Gap close value (`dilateMask`), the enclosed region is flood-filled from the click (`floodRegionMask`), traced to a simplified polygon contour with holes (`maskToContourShapes`), and inserted as an editable filled vector shape beneath the linework. Regions open to the canvas edge are rejected and fall back to raster fill.
   - Touch: `js/app/16-shape-engine.js` (pure mask helpers + `tryContourFillAt` called from `shapeFillAt`; `04-input-history-tools.js` fill path unchanged).
   - Limits: contour fill traces a simplified pixel mask (not an exact live-stroke geometric arrangement); it uses base stroke width (ignores per-node width profiles) and fills with the solid current Color; no interactive gap-size preview.

6. **Snapping/guides**
   - Snap to grid (done), add snap to point/center/edges and toggle UI.
   - Touch: `js/app/04-input-history-tools.js`, `js/app/01-state-render-timeline.js`.

7. **SVG fidelity**
   - Import: transforms, groups, basic arcs, gradients, text-to-outline warning/fallback.
   - Export: preserve fills/strokes/gradients more accurately.
   - Touch: `js/app/16-shape-engine.js`.

**Acceptance:** each feature has UI + manual entry + save/load + export behavior test/smoke.

### 4) Timeline depth (animation workflow)
**Goal:** real timeline semantics for production animation.

**Slices**
1. **True folder nesting (parent/child layer stack)** - PARTIAL (deepened 2026-12-25, scoped)
   - Folder open/collapse, child indent, visibility/lock propagation (render + shared lock helper), inherited-lock indicator, and drag-to-nest/ungroup layer rows onto folders (cycle guard). Solo mode now propagates folder solo to descendants (soloing a folder reveals its contents).
   - Touch: `js/app/01-state-render-timeline.js`, `js/app/04-input-history-tools.js`, `js/app/08-frames-manual-boot.js`.
   - Limits: no full folder reorder block semantics, no multi-select drag, not every tool path audited for lock inheritance beyond common guards, no full folder color/solo UI parity beyond basic propagation.

2. **Guide/mask layer semantics** - PARTIAL (2026-12-25, scoped)
   - Guide exists (export-hidden). Added explicit mask relationship UI: +Mask layer button (type 'mask' + maskRole), layer-list badges (GUIDE / MASK* / CLIP:Lx), mask relationship status line, ML quick-link button, drag-drop mask linking (drag mask source onto target), and basic mask stack (add/remove/reorder, multi-mask render).
   - Touch: `js/app/01-state-render-timeline.js`, `js/app/10-scene-objects.js`, `js/app/08-frames-manual-boot.js`, `index.html` / `Flipbook Studio.html`.
   - Limits: mask type is lightweight (flag+type label), not a fully separate Animate mask-layer object model; nesting is basic (mask sources can be masked / opacity+filters respected) but no full Animate compositing rule parity.

3. **Motion guide path (basic)** - DONE (2026-12-25, scoped)
   - Motion path Apply can follow the selected vector stroke as a guide path (existing) and now has an **Orient** option (+ Angle? offset) to rotate the layer to the path tangent while moving (basic). Works for preset paths and selected-vector guide paths; creates timeline transform keys/spans.
   - Touch: `js/app/03-motion-tween.js`, `index.html` / `Flipbook Studio.html`.
   - Limits: orientation uses tangent sampling (not full Animate motion-guide layer parenting), no per-segment ease along path, no auto-orient constraint UI beyond checkbox/offset.

4. **Shape tween v2 (limited but real)** - PARTIAL (2026-12-25, scoped)
   - Vector range shape tween uses same-topology point morph with explicit compatibility checks/messages (shape count/point count/open-closed), optional shape hints (paired points), basic easing, and timeline shape-span metadata.
   - Touch: `js/app/03-motion-tween.js` (legacy raster shape tween kept), `js/app/16-shape-engine.js`, `js/app/08-frames-manual-boot.js`.
   - Limits: no automatic point-topology remapping/insertion, no multi-shape correspondence solver, no shape hint editor beyond pair selectors, no live preview/tween scrub, raster lasso shape tween remains basic.

5. **Motion editor panel** - PARTIAL (deepened 2026-12-25)
   - Graph editor exists for selected property (x/y/rotation/scale/opacity) with key values and easing. Added deeper key editing: double-click graph to add/update a key at clicked frame/value, drag key horizontally to retime key(s) (when target frames are free), vertical drag for value (selected keys move together by delta). Added single-key copy/paste and range-key copy/paste (From/To range keys + overlapping spans for active layer, pasted at current frame with relative offsets). Added basic multi-key selection (Shift+click / box select) and bulk delete of selected keys. Added visible draggable bezier tangent handles for the current segment's value curve (scoped: edits cubic-bezier ease for that segment/span; interpolation remains ease-driven).
   - Touch: `js/app/15-timeline-engine.js`, `js/app/08-frames-manual-boot.js`, `index.html` / `Flipbook Studio.html`.
   - Still missing: independent per-property value bezier curves separate from time-easing model, full multi-key box transform tools, graph-side span editing.

6. **Timeline operations** - PARTIAL (2026-12-25, scoped)
   - Multi-frame selection (shift-click range, range highlight), copy/paste frames (single or selected range), insert/remove/duplicate/reverse frame range, label-color tags (tag range / clear tags when label empty).
   - Touch: `js/app/01-state-render-timeline.js`, `js/app/08-frames-manual-boot.js`.
   - Limits: no drag-box multi-select, no discontinuous selection, no frame-range drag-reorder on timeline thumbnails, range ops are From/To driven (not full Animate timeline panel parity).

### 5) Rigging/deformation
**Goal:** practical character rig beyond current basic rig.

**Slices**
1. **Bone layer UX hardening** (existing rig): clearer pose keys, reset/bind, onion for rig.
2. **IK constraints/pole targets (basic)** for arm/leg chains.
3. **Mesh warp (image deformation)**: lightweight mesh/grid with pinned handles; bind to bone.
4. **Weight painting (basic)**: vertex/handle weights.
5. **Rig presets/templates**: humanoid/quadruped reuse.

Touch: `js/app/05-rig.js`, `js/app/03-motion-tween.js`, render path in `js/app/01-state-render-timeline.js`.
Risk: performance; keep optional and lazy-evaluated.

### 6) Text / filters / camera depth
**Slices**
1. **Text object model** (editable object, not only raster stamp): font/size/align/line-height/fill/stroke.
2. **Text-to-vector** (basic path outline where available; fallback rasterize with warning).
3. **Filter stack UI** per layer (blur/glow/drop shadow/color adjust) with reorder.
4. **3D camera/parallax (2D.5D)**: camera z/depth or layer depth multiplier, parallax preview, export-safe.
5. **Blend/effect presets**.

Touch: `js/app/01-state-render-timeline.js`, `js/app/04-input-history-tools.js`, `js/app/08-frames-manual-boot.js`, `js/app/16-shape-engine.js`.

### 7) Audio production
**Slices**
1. **Per-track mute/solo/volume/pan** (persisted). - PARTIAL (2026-12-25, scoped)
   - Mixer panel already supports solo/fade/trim with persistence/export mix; main volume/mute/pan controls now also refresh live mix gains and persist consistently with solo state.
2. **Fade in/out + trim handles** (scene model + playback + export mix). - PARTIAL (2026-12-25, scoped)
   - Waveform shows basic per-track trim/fade handle markers (D/M/FX) and supports dragging them to adjust amix trim/fade values (basic UX; source-duration edge cases are approximate).
3. **Waveform interaction** (scrub/select region/markers) - PARTIAL (2026-12-25, scoped)
   - Existing scrub + Alt/Shift range set + range-end drag remain; added draggable trim/fade handle interaction on waveform markers.
4. **Sample-accurate export mix** alignment and per-track envelopes in offline render. - PARTIAL (2026-12-25, scoped)
   - Fast/offline export now ramps mixer envelope breakpoints (linear ramps) instead of stepped setValueAtTime points, and applies FX track fade/trim envelope planning to FX clips/scene-script cues during offline render.
5. **Basic lip-sync cue mapping** refinement. - PARTIAL (2026-12-25, scoped)
   - Mouth Apply-to-range now uses normalized amplitude with hysteresis, attack pop-to-wide, and 1-frame chatter suppression (still 4 mouth shapes, no phoneme/viseme engine).

Touch: `js/app/02-project-audio-export.js`, `js/app/03-motion-tween.js`, `js/app/08-frames-manual-boot.js`, `index.html`.

### 8) Interactive runtime / scripting / components
**Goal:** a small playable runtime, not full Flash/ActionScript parity.

**Slices**
1. **Runtime player model**: symbols with states (`idle/play/hover/down` for button-like clips), frame scripts as safe JSON actions (goto/stop/play/label).
2. **Action editor UI** (no arbitrary JS eval by default; safe command list).
3. **Components**: button, simple slider, draggable object.
4. **HTML5 export bundle**: player JS + assets + scene/symbol JSON.
5. **Input events**: pointer/click/key triggers mapped to actions.

Touch: new `js/app/18-runtime.js`, export code in `js/app/02-project-audio-export.js`, UI/manual.
Safety: no `eval` for user scripts; whitelist actions.

### 9) Workflow polish / asset UX (new, deduped)
**Goal:** make the studio faster to use without adding editor bloat.

**Slices**
1. **Color palette/swatches + saved styles**
   - Swatch panel, recent colors, saved character palettes/styles.
   - Touch: `js/app/08-frames-manual-boot.js`, `js/app/04-input-history-tools.js`, `index.html`, project state only if persisted.

2. **Unified library/assets panel**
   - One place for symbols, stamps, imported images/audio, reusable poses/rig presets.
   - Touch: `js/app/10-scene-objects.js`, `js/app/12-deep-parity.js`, `js/app/08-frames-manual-boot.js`, `index.html`.

3. **Onion-skin + transform ergonomics**
   - Onion prev/next counts, tint, opacity range, keyframe-only mode; selection pivot/flip/align basics.
   - Touch: `js/app/01-state-render-timeline.js`, `js/app/04-input-history-tools.js`, `js/app/16-shape-engine.js`, `index.html`.

4. **Starter templates + recovery snapshots**
   - Template picker (stickman fight, walk cycle, dialogue, popup smash) and explicit version snapshots/recovery UI.
   - Touch: `js/app/02-project-audio-export.js`, `js/app/08-frames-manual-boot.js`, `index.html`, sample JSON assets/templates.

5. **Keyboard shortcut map/customization**
   - Visible shortcut map; configurable bindings stored locally; keep safe defaults.
   - Touch: `js/app/08-frames-manual-boot.js`, `js/app/04-input-history-tools.js`, `index.html`.

### 10) Interop / compatibility
**Slices**
1. **PSD/AI import (best-effort)**: rasterized flatten import + layer warning; optional external parser later.
2. **GIF/PNG sequence/spritesheet export**: web-friendly frame export options plus JSON metadata; clear limits.
3. **SWF/FLA**: do not fake support. Provide import guidance/export alternatives; only add if a real converter pipeline is available.
4. **Project interchange**: stable JSON schema versioning/migrations.

### 11) Desktop / extensibility / performance
**Slices**
1. **Performance pass**: dirty-rect render, thumbnail cache invalidation, avoid full recomposes.
2. **Large project memory**: offscreen/cache limits, lazy decode.
3. **Plugin/extension hooks**: documented `window.__*` extension points + command registry.
4. **Desktop packaging**: PWA install/desktop wrapper (Tauri/Electron decision) after web parity stabilizes.

## Direct execution order (all remaining work)
Execution rule: work straight down this list, one verified slice per step; do not pause to re-summarize partial status. Update only the item you finish.

1. Symbols: symbol definition model + instance references (1.1, 1.2).
2. Symbols: finish edit-in-place symbol mode (1.3).
3. Symbols: finish instance properties panel (1.4).
4. Brush: finish stabilizer/smoothing polish (2.1).
5. Brush: finish pointer pressure + taper presets (2.2).
6. Brush: finish brush presets persistence (2.3).
7. Vector: finish selection/transform box + multi-select workflow (3.1).
8. Vector: finish stroke profiles & width tool (3.2).
9. Vector: finish gradient on-canvas handles (3.3).
10. Vector: finish snapping/guides snap targets + smart guides (3.6).
11. Vector: finish SVG import/export fidelity gaps (3.7).
12. Timeline: folder reorder/block semantics + multi-select drag (4.1).
13. Timeline: finish mask-layer semantics/UI (4.2).
14. Timeline: shape tween v2 topology remap / preview / hint editor (4.4).
15. Timeline: motion editor independent value curves, graph span editing, box-transform tools (4.5).
16. Timeline: drag-box/discontinuous selection + thumbnail reorder (4.6).
17. Audio: finish per-track controls consistency (7.1).
18. Audio: finish fade/trim handles UX (7.2).
19. Audio: waveform region selection/markers UX (7.3).
20. Audio: finish export mix alignment + per-track envelopes (7.4).
21. Audio: finish lip-sync cue mapping / viseme mapping (7.5).
22. Rigging: bone layer UX hardening (5.1).
23. Rigging: IK constraints / pole targets (5.2).
24. Rigging: mesh warp (5.3).
25. Rigging: weight painting (5.4).
26. Rigging: rig presets/templates (5.5).
27. Text/filters/camera: finish text object + text-to-vector parity (6.1, 6.2).
28. Text/filters/camera: filter stack UI (6.3).
29. Text/filters/camera: 3D camera / parallax (6.4).
30. Text/filters/camera: blend/effect presets (6.5).
31. Workflow polish: color palette/swatches + saved styles (9.1).
32. Workflow polish: unified library/assets panel (9.2).
33. Workflow polish: onion-skin + transform ergonomics (9.3).
34. Workflow polish: recovery snapshots / versions (9.4).
35. Workflow polish: keyboard shortcut map/customization (9.5).
36. Runtime/export: runtime player model (8.1).
37. Runtime/export: action editor UI (8.2).
38. Runtime/export: components (8.3).
39. Runtime/export: HTML5 export bundle (8.4).
40. Runtime/export: input events (8.5).
41. Interop: PSD/AI best-effort import (10.1).
42. Interop: GIF export + metadata (10.2).
43. Interop: SWF/FLA real converter path or guidance only (10.3).
44. Interop: project interchange schema versioning/migrations (10.4).
45. Desktop/perf: performance pass (11.1).
46. Desktop/perf: large project memory handling (11.2).
47. Desktop/perf: plugin/extension hooks + command registry (11.3).
48. Desktop/perf: PWA/desktop packaging (11.4).

## Definition of done for a slice
- Feature works in UI and in playback/render where applicable.
- Project save/load round-trips new fields.
- Export path does not ignore the feature (or limitation is explicitly documented).
- Manual updated and version bumped.
- `npm run check` passes; relevant tests/smokes pass.
- Roadmap/progress log updated with what is done and what remains.


## Status note (2026-12-24 pass)
- Implemented/verified this pass: 1.1 symbol model normalization + symbols alias round-trip; 1.3 symbol edit-in-place breadcrumb/Exit/cancel + open-from-instance + save guard; 1.4 instance property panel polish (Speed/Start frame/Blend wiring); 2.2 pressure/taper-in brush dynamics; 2.3 brush presets; 9.1 palette save/clear; 9.3 onion prev/next + keyframes-only; 4.2 mask-relationship UI hardening; raster Flip H/V; waveform From/To range highlight; Popup smash + Dialogue starter templates; basic shape-tween point-order/reverse alignment heuristic.
- Already present in codebase (verify before re-implementing): smoothing slider/rope stabilizer, symbol-instance render-by-reference + nested save update, folder group/collapse/visibility-lock propagation basics, mask role/binding, motion editor panel, spritesheet/PNG-sequence export + import sequence, onion mode/alpha/tint, vector multi-select and vector path/transform/gradient handle editing (js/app/13-vector-path-editor.js), audio mixer panel (solo/fade/trim) UI presence.
- Update (2026-12-25): basic vector boolean ops implemented (Union/Subtract/Intersect with flattened edges and hole support in render/hit-test/SVG export) - see item 4 above; paint-bucket gap closing for vector strokes + contour fill implemented - see item 5 above. Also earlier pass added true glyph-outline text-to-vector, waveform trim/marker editing, deeper vector/SVG export helpers, and flattened HTML runtime export.
- Update (2026-12-25): SVG import improved (scoped): local <use href="#id"> resolution (shape/group/symbol defs, basic use style override), root/nested viewBox + preserveAspectRatio (align/meet/slice/none, basic), SVG <text> to outline conversion when a glyph font is loaded (warns with actionable message when no font is loaded), and basic clipPath import for simple local clipPaths (userSpaceOnUse/objectBoundingBox, inherited from parent groups, multiple clip shapes unioned basic) via boolean intersection (flattened). Unsupported image/mask/pattern/filter and complex clipPaths still warned/not fully rendered. Snapping/guides 3.6 improved (scoped): Snap nodes now includes bounds corners/edge-midpoints/nearest box edge, text anchors, and transformed visible-layer bounds (basic object-to-object). Still not full: automatic SVG font matching, external <use>, full clipPath/mask/pattern/filter rendering, and smart alignment guides/UI.- Still open (real gaps): deeper symbol timeline/override parity, bezier-accurate/compound-import vector booleans, exact vector contour-fill geometry, general SVG import fidelity (text-to-outline conversion, use/clipPath/mask/pattern), shape tween v2, filter stack, interactive runtime/actions export, GIF export, richer audio waveform interaction/export envelopes, perf/desktop packaging.
