# Animate-Class Remaining Work Plan (Execution Plan)

Date: 2026-12-22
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

## Current foundations already in place (do not regress)
- Project/scene/layer/frame model with `.flipbook.json` v2/tlv1 compatibility (`js/app/02-project-audio-export.js`).
- Vector shape foundation/fills/SVG frame+sequence export/basic SVG import (`js/app/16-shape-engine.js`).
- Timeline engine for layer transform keys/spans + camera keys/custom cubic (`js/app/15-timeline-engine.js`).
- Nested-cycle editing (capture/open/save/keyframe) (`js/app/12-deep-parity.js`) and symbol library/instance layer foundation (`js/app/10-scene-objects.js`).
- Layer controls: visibility/lock/solo/guide/folder/duplicate/reorder/merge/copy-range.
- Motion tween generation and custom cubic easing.

## Remaining work (planned slices)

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

### 2) Vector workflow (Animate-class drawing depth)
**Goal:** move from basic shapes to practical vector animation workflow.

**Slices**
1. **Selection/transform box for vectors**
   - Bounding box handles (move/scale/rotate) for selected shape(s); multi-select list basics.
   - Touch: `js/app/16-shape-engine.js` (or new `js/app/16a-vector-ui.js`), `js/app/04-input-history-tools.js`.

2. **Stroke profiles & width tool**
   - Per-stroke width profile (uniform + simple taper/pressure-like profile), cap/join controls.
   - Touch: `js/app/16-shape-engine.js`, render + SVG export.

3. **Gradient on-canvas handles**
   - Drag linear/radial endpoints/radius on stage; snap/grid aware.
   - Touch: `js/app/16-shape-engine.js`, `js/app/04-input-history-tools.js`.

4. **Shape boolean/merge (basic)**
   - Start with raster-independent vector union/subtract/intersect for simple closed paths (limited cases) or tessellated fallback with explicit "basic" labeling.
   - Prefer robust limited-scope implementation over broken general boolean.
   - Touch: new `js/app/17-vector-boolean.js`, UI in shape panel.

5. **Paint bucket gap closing + contour fill**
   - Gap-size option and closed-region detection for vector strokes.
   - Touch: `js/app/16-shape-engine.js`, fill tool path in `js/app/04-input-history-tools.js`.

6. **Snapping/guides**
   - Snap to grid (done), add snap to point/center/edges and toggle UI.
   - Touch: `js/app/04-input-history-tools.js`, `js/app/01-state-render-timeline.js`.

7. **SVG fidelity**
   - Import: transforms, groups, basic arcs, gradients, text-to-outline warning/fallback.
   - Export: preserve fills/strokes/gradients more accurately.
   - Touch: `js/app/16-shape-engine.js`.

**Acceptance:** each feature has UI + manual entry + save/load + export behavior test/smoke.

### 3) Timeline depth (animation workflow)
**Goal:** real timeline semantics for production animation.

**Slices**
1. **True folder nesting (parent/child layer stack)**
   - Folder open/collapse, child indent, visibility/lock propagation.
   - Touch: `js/app/01-state-render-timeline.js`, `js/app/08-frames-manual-boot.js`, `js/app/02-project-audio-export.js`.

2. **Guide/mask layer semantics**
   - Guide exists (export-hidden). Add mask-layer type and explicit masked layer relationship UI.
   - Touch: `js/app/01-state-render-timeline.js`, `js/app/10-scene-objects.js`.

3. **Motion guide path (basic)**
   - Attach layer motion to guide path; convert path to motion span.
   - Touch: `js/app/03-motion-tween.js`, `js/app/15-timeline-engine.js`.

4. **Shape tween v2 (limited but real)**
   - Same-topology point morph; explicit "compatible shapes" rule; optional shape hints (paired points).
   - Touch: `js/app/03-motion-tween.js`, `js/app/16-shape-engine.js`, timeline metadata.

5. **Motion editor panel**
   - Graph editor for selected property (x/y/rotation/scale/opacity) with key values and easing.
   - Touch: `js/app/15-timeline-engine.js`, `js/app/08-frames-manual-boot.js`, `index.html`.

6. **Timeline operations**
   - Multi-frame selection, copy/paste frames, insert/remove frame range, label-color tags.
   - Touch: `js/app/01-state-render-timeline.js`, `js/app/02-project-audio-export.js`.

### 4) Rigging/deformation
**Goal:** practical character rig beyond current basic rig.

**Slices**
1. **Bone layer UX hardening** (existing rig): clearer pose keys, reset/bind, onion for rig.
2. **IK constraints/pole targets (basic)** for arm/leg chains.
3. **Mesh warp (image deformation)**: lightweight mesh/grid with pinned handles; bind to bone.
4. **Weight painting (basic)**: vertex/handle weights.
5. **Rig presets/templates**: humanoid/quadruped reuse.

Touch: `js/app/05-rig.js`, `js/app/03-motion-tween.js`, render path in `js/app/01-state-render-timeline.js`.
Risk: performance; keep optional and lazy-evaluated.

### 5) Text / filters / camera depth
**Slices**
1. **Text object model** (editable object, not only raster stamp): font/size/align/line-height/fill/stroke.
2. **Text-to-vector** (basic path outline via canvas measure + glyph path where available; fallback rasterize with warning).
3. **Filter stack UI** per layer (blur/glow/drop shadow/color adjust) with reorder.
4. **3D camera/parallax (2D.5D)**: camera z/depth or layer depth multiplier, parallax preview, export-safe.
5. **Blend/effect presets**.

Touch: `js/app/01-state-render-timeline.js`, `js/app/04-input-history-tools.js`, `js/app/08-frames-manual-boot.js`, `js/app/16-shape-engine.js`.

### 6) Audio production
**Slices**
1. **Per-track mute/solo/volume/pan** (persisted).
2. **Fade in/out + trim handles** (scene model + playback + export mix).
3. **Waveform interaction** (scrub/select region/markers) — build on existing waveform.
4. **Sample-accurate export mix** alignment and per-track envelopes in offline render.
5. **Basic lip-sync cue mapping** refinement.

Touch: `js/app/02-project-audio-export.js`, `js/app/03-motion-tween.js`, `js/app/08-frames-manual-boot.js`, `index.html`.

### 7) Interactive runtime / scripting / components
**Goal:** a small playable runtime, not full Flash/ActionScript parity.

**Slices**
1. **Runtime player model**: symbols with states (`idle/play/hover/down` for button-like clips), frame scripts as safe JSON actions (goto/stop/play/label).
2. **Action editor UI** (no arbitrary JS eval by default; safe command list).
3. **Components**: button, simple slider, draggable object.
4. **HTML5 export bundle**: player JS + assets + scene/symbol JSON.
5. **Input events**: pointer/click/key triggers mapped to actions.

Touch: new `js/app/18-runtime.js`, export code in `js/app/02-project-audio-export.js`, UI/manual.
Safety: no `eval` for user scripts; whitelist actions.

### 8) Interop / compatibility
**Slices**
1. **SVG import fidelity improvements** (from vector section).
2. **PSD/AI import (best-effort)**: rasterized flatten import + layer warning; optional external parser later.
3. **Spritemap/atlas export** and JSON metadata.
4. **SWF/FLA**: do not fake support. Provide import guidance/export alternatives; only add if a real converter pipeline is available.
5. **Project interchange**: stable JSON schema versioning/migrations.

### 9) Desktop / extensibility / performance
**Slices**
1. **Performance pass**: dirty-rect render, thumbnail cache invalidation, avoid full recomposes.
2. **Large project memory**: offscreen/cache limits, lazy decode.
3. **Plugin/extension hooks**: documented `window.__*` extension points + command registry.
4. **Desktop packaging**: PWA install/desktop wrapper (Tauri/Electron decision) after web parity stabilizes.
5. **Autosave/recovery hardening**.

## Recommended execution order (next 10 slices)
1. Symbol definition model + instance references definition (data/render). 
2. Edit-in-place symbol mode (open/save/exit breadcrumb).
3. Instance properties panel (loop/start/speed). 
4. Folder nesting semantics (true parent/child). 
5. Mask-layer type semantics/UI. 
6. Vector transform box + multi-select basics. 
7. Gradient on-canvas handles. 
8. Stroke profile/width tool (basic). 
9. Shape tween v2 (same-topology + hints). 
10. Audio per-track mute/solo/fade/trim (playback + export).

## Definition of done for a slice
- Feature works in UI and in playback/render where applicable.
- Project save/load round-trips new fields.
- Export path does not ignore the feature (or limitation is explicitly documented).
- Manual updated and version bumped.
- `npm run check` passes; relevant tests/smokes pass.
- Roadmap progress log updated with what is done and what remains.
