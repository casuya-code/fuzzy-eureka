# MASTER FLIPBOOK ANIMATION STUDIO
## Complete Reading Guideline (Master Reference)

Version basis: in-app manual `2026-12-31.233` (Flipbook Studio) + multi-provider AI routing, table/diagram formatting and AI Assistant/Director UI refresh
Purpose of this document: give you EVERYTHING the web app has, what each part does, and exactly how to use it to get different features/results.
Format note: this is written as a phone-friendly reading guide with chapters. Read in order the first time, then jump by chapter when you need a specific feature.

---

## HOW TO USE THIS GUIDE

- If you are new: read Chapters 1 to 7 first, then Chapter 27 (Recipes).
- If you want to find one button: go to Chapter 4 (Top bar), Chapter 5 (Tools), or Chapter 7 (Timeline).
- If you want to animate something: read Chapters 7, 11, 12, 13, 14, and 27.
- If you want to export: read Chapter 25.
- If something is not working: read Chapter 28.
- Important words used in this guide:
  - **Active layer** = the layer currently selected in the Layers list. Most drawing and transform actions happen on the active layer.
  - **Current frame** = the frame you are on right now in the timeline.
  - **Range (From/To)** = the frame numbers you set in From and To. Many actions and exports use this range.
  - **Hold** = how long one frame stays on screen (exposure). Example: x2 means the frame shows twice as long.
  - **Key / Keyframe** = a saved value at a frame (pose, camera, transform). The app interpolates between keys.
  - **Raster layer** = normal pixel drawing layer.
  - **Rig layer** = stickman/pose layer you control by joints.
  - **Vector shape/path** = editable shape/path object (advanced vector tools).

---

## TABLE OF CONTENTS

- Chapter 1: What Flipbook Studio Is
- Chapter 2: Getting Started (Open, New Project, Canvas Size, Save/Open)
- Chapter 3: Workspace Map (Where Everything Is)
- Chapter 4: Top Bar - Every Button and Control Explained
- Chapter 5: Left Tools Panel - Every Drawing/Transform Tool Explained
- Chapter 6: Tool Options Bar (Color, Brush, Smooth, Fill, Rotate/Spin, Swatches)
- Chapter 7: Timeline and Playback - Every Control Explained
- Chapter 8: Layers System - Every Control Explained
- Chapter 9: Light Table, Onion Skin, Grid, Guides, Reference, Paper
- Chapter 10: Captions
- Chapter 11: Camera (Pan, Zoom, Angle, Keys, Follow)
- Chapter 12: Layer Transform Keyframes and Motion Paths
- Chapter 13: Tween Active Layer
- Chapter 14: Stickman Rig (Posing and Animation)
- Chapter 15: Pose Presets (Save, Import, Reuse)
- Chapter 16: VFX, Camera FX, Action Polish, Backdrops, UI Stamps, Starter Template
- Chapter 17: Eraser Modes, Text, Motion Blur/Chroma, Shape Tween
- Chapter 18: Props and Stamp Workflow
- Chapter 19: Audio (Dialogue, Music, FX, Waveform, Mixer)
- Chapter 20: Lip-Sync
- Chapter 21: Vector Shapes and SVG (Advanced)
- Chapter 22: Library / Symbols (Advanced Foundation)
- Chapter 23: AI Assistant
- Chapter 24: Director Coach
- Chapter 25: Saving, Exporting, and File Formats (includes scene-script / rig-spec imports)
- Chapter 26: Keyboard Shortcuts Quick Reference
- Chapter 27: Recipes - How to Get Specific Results (Step by Step)
- Chapter 28: Troubleshooting, Known Limits, and Important Notes
- Appendix A: Quick Glossary

---

## CHAPTER 1: WHAT FLIPBOOK STUDIO IS

Flipbook Studio is a browser-based 2D flipbook/animation studio. It runs in the web browser and uses a canvas for drawing. You can draw frame by frame, animate with keyframes, use a stickman rig, add camera moves, add audio, and export video or image sequences.

### What you can make with it
- Hand-drawn frame-by-frame animation.
- Simple character animation using the built-in stickman rig.
- Motion graphics style movement (move/rotate/scale/tween/motion paths).
- Short scenes with captions, camera pan/zoom, shake, flash, and debris effects.
- Animations with dialogue/music/sound effects and basic lip-sync.
- Exports for sharing or editing elsewhere: MP4/WebM clip/film, PNG frame, spritesheet, PNG sequence ZIP, SVG frame/sequence.

### Main strengths of this app
- Frame-by-frame drawing tools (brush, eraser, fill, shapes, text, stamp, beam).
- Layers with opacity, blend modes, blur/chroma, hold/static behavior.
- Onion skin for seeing previous/next frames while drawing.
- Timeline controls with frame holds, copy/paste, range operations, labels/notes.
- Camera key animation (pan/zoom/angle) with easing.
- Layer transform keyframes and motion paths.
- Stickman rig with pose keyframes, IK drag, flip, attach/throw prop.
- Audio tracks (dialogue/music/FX) plus per-track mixer.
- Built-in AI Assistant and Director Coach.
- Built-in Manual button (master in-app reference).

### Important limits (so you know what to expect)
- It is not a full bone/mesh IK rig system.
- It is not full Adobe Animate symbol/movie-clip/button parity (there are foundation symbol features).
- No 3D/parallax camera.
- No full shape boolean/paint-bucket workflow.
- No node compositor.
- No arbitrary AI image generation from text.
- Shape tween/physics are basic.
- Vector path support exists (Bezier nodes, fills/gradients, SVG export) but not full pen/bezier professional parity.

---

## CHAPTER 2: GETTING STARTED (OPEN, NEW PROJECT, CANVAS SIZE, SAVE/OPEN)

### 2.1 Open the app
- Open `index.html` in a browser (static mode).
- For full local development with the AI `/api/chat` endpoint, use Vercel dev (`vercel dev`) as described in the project README.
- The AI panel can still do local commands/actions in some cases without the server endpoint, but Groq-backed online responses need `/api/chat`.

### 2.2 Start a new project at a chosen size
Use this when you want a fresh project with a specific canvas size.

1. In the top bar, find the **Canvas size** dropdown.
2. Choose a size:
   - 960 x 540 (16:9)
   - 1280 x 720 HD
   - 1920 x 1080 Full HD (heavy)
   - 540 x 960 vertical 9:16
   - 720 x 1280 vertical HD
   - 1080 x 1920 vertical (heavy)
   - 1080 x 1080 square
3. Click **New at size**.
4. Confirm by double-click (it clears the current project).

Important: the Canvas size dropdown chooses size for a NEW project. It does not resize your current drawings.

### 2.3 Start a new blank project at current size
1. Click **New** in the top bar.
2. Double-click/confirm because it clears the current project.

### 2.4 Open an existing project
1. Click **Open project**.
2. Select a `.flipbook.json` file from your device.
3. The project loads with its saved structure (scenes, frames, layers, rigs, camera, props, audio data where available).

### 2.5 Save your project (do this often)
1. Click **Save project**.
2. A `.flipbook.json` file downloads.
3. This is the best editable backup.

Tip: Autosave exists in browser storage when possible, but autosave is convenience only. Always save a project file for real backup/sharing.

### 2.6 Quick first workflow (recommended)
1. Set canvas / project.
2. Pick a tool and draw.
3. Animate frame by frame (New frame or Duplicate, Onion on).
4. Add motion/polish (camera, tween, motion path, VFX, captions, audio).
5. Save project and export.

---

## CHAPTER 3: WORKSPACE MAP (WHERE EVERYTHING IS)

### 3.1 Top bar (header)
Location: very top of the app.
What it contains: project/file actions, scene controls, export buttons, canvas size controls, theme, panel toggle, manual, and AI.
Phone note: on small screens it scrolls horizontally.

### 3.2 Left tool panel
Location: left side.
What it contains: drawing and transform tools.
Use it to choose how you interact with the canvas (Brush, Move, Lasso, etc.).

### 3.3 Tool options bar
Location: under the header/top area.
What it contains: Color, Brush size, Smoothing, Beam length, Fill tol, Gap close, rotate/spin controls, and color swatches.

### 3.4 Center stage (canvas)
Location: middle.
What it contains: the main drawing area where you draw and pose.
Input support: mouse, touch, stylus.
View controls: mouse wheel zooms; Fit resets view.

### 3.5 Right side panel
Location: right side.
What it contains: Layers, light table/onion settings, reference, captions, camera, layer transform keyframes, motion paths, sound delay, rig controls, pose presets, VFX, backdrops/UI stamps, eraser/text/shape FX, props, audio mixer, lip-sync, tween.
Phone note: can be hidden with **Panel** button. Sections can collapse on mobile.

### 3.6 Bottom timeline
Location: bottom.
What it contains: playback controls, FPS/range, frame actions, audio import buttons, frame thumbnails, layer timeline row, motion editor.

### 3.7 AI panel and Director Coach panel
- **AI** button opens the AI Assistant panel.
- **Director Coach** button opens a separate planning/checklist panel for scene plans.

---

## CHAPTER 4: TOP BAR - EVERY BUTTON AND CONTROL EXPLAINED

This chapter explains every top bar control and what it does.

### 4.1 Undo
- **What it does:** undoes the last change (drawing, frame, layer, camera, etc.).
- **How to use:** click **Undo** or press `Ctrl/Cmd+Z`.
- **Use it when:** you made a mistake, or a lasso cut grabbed too much.

### 4.2 Redo
- **What it does:** redoes an undone change.
- **How to use:** click **Redo** or press `Ctrl/Cmd+Y` or `Ctrl/Cmd+Shift+Z`.

### 4.3 Export clip
- **What it does:** exports the current scene only. It respects the From/To range.
- **Format behavior:** tries fast MP4 export when supported; otherwise records WebM/video via browser recorder.
- **Audio:** includes loaded audio tracks when possible.
- **How to use:**
  1. Set **From/To** if you want only part of the scene.
  2. Click **Export clip**.
  3. Wait for export to finish and save/download the file.

### 4.4 Frame PNG
- **What it does:** exports the current frame as a PNG image using the shared deterministic frame-at-time render contract (same frame/camera/layer/caption/flash sampling as playback/video).
- **Alpha behavior:** if **Alpha** is checked, background is transparent.
- **How to use:**
  1. Go to the frame you want.
  2. Check or uncheck **Alpha** depending on whether you want transparency.
  3. Click **Frame PNG**.

### 4.5 Spritesheet
- **What it does:** exports the selected frame range (From/To) into one PNG spritesheet grid, rendering each frame through the same shared contract.
- **Alpha behavior:** if **Alpha** is checked, background is transparent.
- **How to use:**
  1. Set **From** and **To**.
  2. Set **Alpha** on/off as needed.
  3. Click **Spritesheet**.

### 4.6 PNG Seq
- **What it does:** exports the selected frame range (From/To) as individual PNG files inside a ZIP, rendering each frame through the same shared contract.
- **Alpha behavior:** if **Alpha** is checked, frames are transparent.
- **How to use:**
  1. Set **From** and **To**.
  2. Set **Alpha** on/off.
  3. Click **PNG Seq**.

### 4.7 Import seq
- **What it does:** imports an image sequence (multiple image files).
- **How to use:**
  1. Click **Import seq**.
  2. Select multiple image files.
  3. The app imports them as sequence frames (use this when you have frame images to bring in).

### 4.8 Alpha checkbox
- **What it affects:** Frame PNG, Spritesheet, and PNG Seq only.
- **ON:** transparent background (no paper fill).
- **OFF:** normal paper/background color.
- **Does not apply the same way to video export.**

### 4.9 Scene dropdown
- **What it does:** selects the active scene.
- **Behavior:** switching scenes saves current scene state in memory.

### 4.10 + Scene
- **What it does:** creates a new blank scene (default Color/Lines layers, one frame).
- **How to use:** click **+ Scene**, then start drawing/animating in the new scene.

### 4.11 Copy scene
- **What it does:** duplicates the current scene (layers, frames, camera, audio refs, props/settings tied to scene) and switches to the copy.
- **Use it when:** you want a variation without rebuilding everything.

### 4.12 Rename scene
- **What it does:** renames the current scene.
- **How to use:** click **Rename scene**, type the new name, confirm.

### 4.13 Scene <- and Scene ->
- **What they do:** move the current scene earlier/later in film order.
- **Use it when:** arranging scenes for **Preview film** or **Export film**.

### 4.14 Delete scene
- **What it does:** deletes current scene.
- **Safety:** needs a second click to confirm. At least one scene remains.

### 4.15 Preview film
- **What it does:** plays all scenes in order inside the app (no file export).
- **How to use:** click **Preview film** to start; press again to stop while previewing.

### 4.16 Export film
- **What it does:** exports all scenes in order as one video file.
- **Format behavior:** tries fast MP4 path when supported; falls back to browser recording.
- **How to use:** arrange scenes in order, then click **Export film**.

### 4.17 Fit
- **What it does:** resets canvas zoom/pan to fit the stage view.
- **Shortcut:** `0`.
- **Use it when:** you zoomed too far or lost the canvas position.

### 4.18 Canvas size dropdown
- **What it does:** chooses size for a NEW project (does not resize current drawings).
- **Options:** 960x540 (16:9), 1280x720 HD, 1920x1080 Full HD (heavy), 540x960 vertical 9:16, 720x1280 vertical HD, 1080x1920 vertical (heavy), 1080x1080 square.

### 4.19 New at size
- **What it does:** starts a new blank project at selected canvas size.
- **Safety:** double-click confirm because it clears the current project.

### 4.20 Canvas label (e.g. 960x540)
- **What it does:** shows current active canvas size.

### 4.21 Save project
- **What it does:** downloads a full project JSON file (`.flipbook.json`) including scenes/frames/layers/rigs/camera/props/audio data where available.

### 4.22 Open project
- **What it does:** loads a `.flipbook.json` project file from your device.

### 4.23 New
- **What it does:** starts a new blank project at current size.
- **Safety:** double-click confirm because it clears current project.

### 4.24 Theme
- **What it does:** toggles light/dark theme.

### 4.25 Panel
- **What it does:** shows/hides the right side panel.
- **Use it when:** you need more canvas space on phone/tablet.

### 4.26 Manual
- **What it does:** opens the in-app master manual.
- **Use it when:** you need quick reference inside the app.

### 4.26a Web Tools
- **What it does:** opens a small panel with helpful external links for preparing assets before import.
- **Video to PNG frames:** AI Frame Grabber (https://aiframegrabber.com/video-to-png), Ezgif Video to PNG (https://ezgif.com/video-to-png).
- **Audio cutters / trimmers:** VocalRemover Audio Cutter (https://vocalremover.org), Ezgif Audio Cutter (https://ezgif.com), Rendley Audio Trimmer (https://rendley.com).
- **Audio extractors:** NAH.Tools Extract Audio (https://nah.tools/media/extract-audio), Rendi Extract Audio from Video (https://www.rendi.dev/ffmpeg-online/extract-audio-from-video).
- **Tip:** after converting, use **Import seq** / **Import file** / audio import / BG Img as appropriate. Manual `2026-12-31.233`.

### 4.27 AI
- **What it does:** opens/closes AI Assistant panel.

---
## CHAPTER 5: LEFT TOOLS PANEL - EVERY DRAWING/TRANSFORM TOOL EXPLAINED

This chapter explains every tool in the left tools panel.

### 5.1 Brush (B)
- **What it does:** freehand drawing on the active raster layer.
- **Uses:** current Color, Size, and Smoothing.
- **How to use:**
  1. Click **Brush** (or press `B`).
  2. Choose Color, Size, Smoothing in the tool options bar.
  3. Draw on the canvas.
- **Tips:** higher Smoothing = smoother but slower response. Lower Smoothing = more direct/raw strokes.

### 5.2 Eraser (E)
- **What it does:** erases pixels on raster layers.
- **Mode control:** Eraser mode is controlled in side panel (Normal / Fills only rough / Lines only rough).
- **How to use:**
  1. Select **Eraser** (or press `E`).
  2. Choose eraser mode in the side panel if needed.
  3. Drag over pixels to erase.

### 5.3 Fill (G)
- **What it does:** flood-fills a clicked area on the active raster layer with current Color.
- **Controls:**
  - **Fill tol (0-255):** how similar neighboring colors must be to fill. Higher = fills more similar colors.
  - **Gap close (0-12 px):** expands fill into small gaps/edges to help close imperfect linework. Default is 2.
- **Vector behavior:** on a vector layer, if you click inside a closed vector shape it fills that editable vector shape (solid/gradient can be set in "Vector shapes & SVG") instead of raster flood-fill.
- **How to use (raster):**
  1. Select **Fill** (or press `G`).
  2. Set Color.
  3. Adjust Fill tol and Gap close if needed.
  4. Click the area to fill.
- **If fill leaks:** lower tolerance, increase gap close slightly, or close the line gap manually.

### 5.4 Line (L)
- **What it does:** draws a straight line.
- **How to use:** select Line (`L`), then click-drag from start point to end point.

### 5.5 Box (R)
- **What it does:** draws a rectangle outline.
- **How to use:** select Box (`R`), then click-drag to define the rectangle.

### 5.6 Ellipse (O)
- **What it does:** draws an ellipse outline.
- **How to use:** select Ellipse (`O`), then click-drag to define the ellipse.

### 5.7 Text (X)
- **What it does:** places text on the canvas.
- **Before using:** set text content/font/size/outline in side panel (Eraser/Text/Shape FX section).
- **How to use:**
  1. In side panel, type your text and choose Font, Size, Outline.
  2. Select **Text** tool (`X`).
  3. Click canvas where you want the text.

### 5.8 Move (M)
- **What it does:** moves/transforms active layer content for the current frame (raster transform).
- **Best use:** move only one object by putting it on its own layer first.
- **How to use:**
  1. Select the layer that contains the object you want to move.
  2. Select **Move** (`M`).
  3. Drag on the canvas.
- **How to animate only one object:** separate it to its own layer (use Lasso cut or draw on a separate layer), select that layer, then use Move/Tween/Motion Path/Transform keyframes.
- **Undo transform:** use **Reset transform**.

### 5.9 Rotate (T)
- **What it does:** rotates the active layer around the pivot by dragging on canvas.
- **Also works with:** exact rotation controls in tool options bar (Rotate deg, CW, CCW).
- **X-Spin / Y-Spin:** in tool options bar do full 360-degree plane spin (2D projection).
- **Works on:** raster and rig layers.
- **Reset:** Reset transform removes it.
- **How to use (drag):** select Rotate (`T`), drag on canvas.
- **How to use (exact):** set Rotate deg value, click CW or CCW.

### 5.10 Scale (S)
- **What it does:** scales active layer content around pivot.
- **Pivot:** uses Pivot X/Y controls in the side panel.
- **How to use:** select Scale (`S`), drag on canvas. Adjust Pivot X/Y first if needed, or drag the pivot crosshair directly.
- **Transform box (queue 39 pass 2):** Move/Rotate/Scale also show a selection transform box around the active layer content with 8 resize handles (corners scale uniformly, edge handles scale one axis) and a rotation handle above the box. Shift snaps rotation to 15-degree steps. Handle drags are undoable via `ergo` history.

### 5.11 Lasso (A)
- **What it does:** draw a freeform selection around an object.
- **Important behavior:** when you release, the selected pixels are CUT from the active layer and moved onto a new layer, then tool switches to Move.
- **Why this is powerful:** use it to separate one object so you can animate it independently.
- **Also used for:** Shape Tween source selection (Set Shape A).
- **How to use to separate an object:**
  1. Select the layer that has the object.
  2. Choose **Lasso** (`A`).
  3. Draw around the object carefully.
  4. Release mouse/stylus.
  5. The selection becomes a new layer and Move tool is selected.
  6. Move/animate that new layer only.
- **If cut picks extra background:** Undo (`Ctrl/Cmd+Z`), then try a tighter lasso, or manually erase/fix on the new/original layer. For clean animation, draw moving objects on separate layers from the start.

### 5.12 Stamp (P)
- **What it does:** stamps selected prop/UI stamp onto active layer.
- **How to use:** click to place, or drag to place while moving.
- **Uses settings:** prop size/rotate/flip/silhouette settings.
- **How to use:**
  1. Import or select a prop/stamp.
  2. Adjust Size / Rotate / Flip / Silhouette as needed.
  3. Select **Stamp** (`P`).
  4. Click or drag on canvas.

### 5.13 Beam (Y)
- **What it does:** draws a glowing beam line between two points.
- **Control:** Beam length slider affects beam behavior/length setting.
- **How to use:**
  1. Select **Beam** (`Y`).
  2. Set Beam length.
  3. Click-drag to draw the beam.

---

## CHAPTER 6: TOOL OPTIONS BAR (COLOR, BRUSH, SMOOTH, FILL, ROTATE/SPIN, SWATCHES)

The tool options bar is under the header. It gives quick settings for the selected tool.

### 6.1 Color
- **What it does:** sets current drawing/stamp silhouette color.
- **How to use:** click the color box and pick a color.

### 6.2 Brush size
- **What it does:** sets brush/stroke size (also shown as number).
- **How to use:** drag the slider or use `[` and `]` keys.

### 6.3 Smoothing
- **What it does:** smooths brush strokes.
- **Higher value:** smoother but slower response.
- **Lower value:** more direct.

### 6.4 Beam length
- **What it does:** controls beam tool length setting.

### 6.5 Fill tol
- **What it does:** fill tool color tolerance (0-255). Higher fills more similar colors.
- **Use it when:** fill does not cover enough area (increase) or leaks into unwanted area (decrease).

### 6.6 Gap close
- **What it does:** fill tool gap-closing expansion in pixels (0-12). Helps close small line gaps.
- **Default:** 2.
- **Use it when:** your line art has tiny gaps and fill leaks out.

### 6.7 Rotate deg / CW / CCW
- **Rotate deg:** set exact rotation angle.
- **CW:** rotate clockwise by the angle above.
- **CCW:** rotate anticlockwise by the angle above.
- **Applies to:** active layer on the current frame (raster or rig).

### 6.8 X-Spin / Y-Spin / Apply spin
- **X-Spin:** horizontal plane spin angle.
- **Y-Spin:** vertical plane spin angle.
- **Apply spin:** applies X/Y plane spin to the active layer.
- **Note:** does a full 360-degree plane spin (2D projection).

### 6.9 Color swatches, recent colors, palettes and saved styles (queue 38 pass 1)
- **Quick swatches:** click a base or saved swatch to select that color. **+Color** saves the current color, **Clear** removes all saved swatches, and right-clicking a saved swatch removes just that color (base presets stay).
- **Recent colors:** the Recent row updates from the color picker, Text Fill/Stroke inputs and swatch clicks; stored in browser localStorage.
- **Named palettes:** the Palette select loads a saved palette's colors into the swatch strip. **Save palette** stores the current saved + recent colors as a named palette; **Del palette** deletes the selected one. Palettes live in project JSON (`colorPalettes`) and travel with Save/Open project.
- **Export / Import:** Export downloads `flipbook-palettes.json` containing palettes, recent colors, swatches and styles; Import merges palettes, swatches, recent colors and styles into the project (invalid entries are skipped/sanitised).
- **Saved styles:** the Style select applies a named style snapshot; **Save style** captures the current color, brush size/smoothing/pressure/taper, draw/erase mode, and Text settings (font, size, outline, align, line height, opacity, dynamic, spacing, fill, stroke); **Del style** removes the selected style. Saving with an existing name overwrites it. Styles are stored in project JSON (`styles`), validated/normalised by the schema, and round-trip through `pack()`/`packAsync()`/`unpack()`.
- **Limits:** styles capture the listed tool/text options only (not layer FX, rig poses or timeline settings); palettes/styles are project-level, not per-character presets; Recent is browser-local.

---

## CHAPTER 7: TIMELINE AND PLAYBACK - EVERY CONTROL EXPLAINED

The timeline is at the bottom. This is where you control frames, playback, timing, and animation tracks.

### 7.1 Play / Stop
- **What it does:** plays animation preview using a continuous clock.
- **Important:** timeline spans/interpolation are sampled at fractional frame positions, so motion is smooth even on long holds.
- **During playback:** button becomes Stop.
- **Shortcut:** Space (when not typing in an input).

### 7.2 Play from here
- **What it does:** starts playback from the current frame instead of the range start.
- **Audio behavior:** audio starts at that frame's absolute time.

### 7.3 Onion checkbox (timeline bar)
- **What it does:** quick on/off for onion skin.
- **Special behavior:** if turned on and onion frames were 0, it switches to 1.

### 7.4 Scrub slider
- **What it does:** drag to jump quickly between frames.

### 7.5 Frame picker and frame total
- **Frame picker:** type a frame number and press Enter to jump straight to that frame.
- **Frame total:** shows total frame count (e.g. `/ 24`).

### 7.6 Prev / Next frame buttons
- **What they do:** move one frame backward/forward.
- **Keyboard:** Left/Right arrows.

### 7.7 Frame label / note / tags
- **Label:** name for the current frame (example: "intro", "impact").
- **Label color:** color for the label.
- **Note/Comment:** a note saved per frame.
- **How they show:** labeled frames show a colored top strip and label chip in the timeline; notes appear in frame tooltip.
- **Jumping:** use `?L` / `L?` to jump between labeled frames, or click a tag chip in the timeline bar tag list to jump directly.
- **Saved:** labels/notes are saved per frame and copied/kept with frame operations where frame data is preserved.

### 7.8 FPS input
- **What it does:** playback speed in frames per second.
- **Higher:** faster playback.

### 7.9 12 FPS / 24 FPS
- **What they do:** quick FPS presets.
- **12/24 dual:** click `12/24 dual` in the timeline bar to switch to a 24 fps render timeline with a 12 fps pose lane strip under the thumbnails. Slots P1, P2, ... group frame pairs (1-2, 3-4, ...); click the numbered frame buttons to jump to either 24 fps frame.
- **Pose key 12:** snaps to the even frame of the current slot, marks it as a pose frame and sets the active-layer transform key.
- **Render key 24:** sets a transform key on the exact current 24 fps frame.
- **Sync slots:** marks even frames as 12 fps pose frames and clears stale pose marks on odd frames.
- **Turning it off:** restores the previous FPS, on-twos setting and pose-step flag.
- **Limit:** the lane is an authoring view over the same frame list, not a second stored animation track; rig poses still use pose keys.

### 7.10 Auto-key
- **What it does:** when on, Move/Rotate/Scale drags and toolbar Spin buttons create or update a transform keyframe on the active raster layer at the current frame instead of only changing that frame.
- **Undo:** transform and camera edits are undoable with Ctrl/Cmd+Z.
- **Use it when:** you want to animate by posing/moving and automatically record keys.

### 7.11 Layer timeline row (keys, spans, easing)
This row controls timeline animation for the active layer.

- **Set key:** adds/updates a full transform key at the current frame.
- **Delete key:** removes the active layer keyframe at the current frame.
- **? Key / Key ?:** jump to previous/next transform keyframe.
- **From / To:** frame range for spans.
- **Type:** Motion / Classic / Shape.
- **Ease:** Linear, Ease in-out, Ease out, Ease in, Hold, Custom cubic.
- **Custom cubic:** P1x,P1y,P2x,P2y bezier control points.
- **Rot:** classic tween rotation mode for the span (Auto/CW/CCW/None).
- **Orient path:** rotates the layer to follow the motion path tangent.
- **Create/Edit path / Clear path:** creates or edits an on-stage motion path for the selected Motion/Classic span. Drag middle points to reshape, drag handles to curve a segment, click the path to add a point, double-click a middle point to delete it. Endpoints follow the span start/end key positions. Clear path removes the custom path.
- **Add span:** creates an interpolation span between From and To frames (creates keys at endpoints if missing) and stores the selected tween controls/path as a span tween object.
- **Remove span:** removes explicit span(s) covering the current frame.
- **Auto spans:** removes explicit span list so adjacent keys interpolate automatically.
- **Hold only:** keeps keys as holds with no interpolation.
- **Clear track:** removes all timeline keys and spans for the active layer.

Important notes:
- Rig layers use pose keyframes instead.
- An explicit span interpolates only inside its From/To range and holds outside it, so a long hold frame no longer freezes your tween.

### 7.12 Motion editor
- **What it does:** opens/closes a graph panel for the active layer.
- **Property options:** X, Y, Rotation (degrees), Scale X, Scale Y, Opacity (0-1).
- **What the graph shows:** sampled timeline values with key diamonds, frame ticks, a playhead, value labels, bezier tangent handles, and orange span-boundary handles.
- **How to use:**
  1. Click **Motion editor**.
  2. Pick a Property.
  3. Click/drag a key diamond to select and edit value (Alt for finer control).
  4. Drag horizontally to retime key(s). Alt+drag a multi-key selection to scale values/retime around the selection.
  5. Box-select with Shift/Alt drag. Drag selected box handles to scale/retime. Ctrl-drag on empty graph area creates a span range.
  6. Click a segment to select that span and sync From/To/Ease controls; drag orange span-edge/body handles to edit/move explicit spans (span-body drag also moves keys inside the span).
  7. Use Key dropdown and jump buttons to move between keys.
  8. Edit Value and press Enter or Add key / Update key to create/update a full transform key.
- **Easing in motion editor:** tangent-handle edits update segment easing; per-property curve edits are stored as per-key `propEase` for that property (separate from shared key/span ease where set). Use **Prop curves** to see/select per-property curves on the current segment key, **Apply ease to all props** to copy the selected property ease/curve to every property, **Clear prop curve** to remove the selected property's curve, or **Clear all prop curves** to reset all. **All props** overlays normalized curves for all properties; click an overlay curve to select/edit that property. Span controls still edit shared span/key ease. **Key mode** (queue 11 pass 14) sets the current key's interpolation: Auto uses ease, Linear forces linear interpolation for its outgoing segment, Hold keeps the key value until the next key; choosing an ease resets Linear/Hold to Auto. **Curve** applies a preset (Linear/Ease in-out/Ease out/Ease in/Hold) to the selected property only; Copy prop curve / Paste prop curve move a per-property curve between properties/keys. **Graph** switches Value/time (editable) and Speed/time (read-only value-change-per-frame graph; clicking keys still selects/jumps, value editing and double-click add disabled). Manual `2026-12-29.209`.
- **Undo:** motion editor edits use timeline undo snapshots (Ctrl/Cmd+Z).
- **Rig layers:** use pose keyframes and show a graph hint instead of editable keys.
- **Nested edit mode:** disables scene timeline editing.

### 7.13 Frame marker strip (on thumbnails)
Each frame thumbnail can show markers:
- colored span bar (blue Motion, purple Classic, green Shape)
- orange diamond for an active-layer key
- red dot for a camera key
- small blue square for legacy Layer Transform Keyframes
- green dot for an explicit rig pose key when a rig layer is active

### 7.14 Loop checkbox
- **What it does:** when enabled, playback loops back to range start.

### 7.15 New frame
- **What it does:** inserts a blank frame after current frame.
- **Key behavior:** layer timeline keys/spans, camera keys and legacy layer keys at later frames shift forward so animation stays attached to its frames.

### 7.16 Duplicate
- **What it does:** duplicates current frame (including drawing/layer content and rig data) after current frame.
- **Key behavior:** timeline and camera keys at the duplicated frame are copied to the new frame; later keys shift forward.

### 7.17 Delete frame
- **What it does:** deletes current frame (keeps at least one frame).
- **Key behavior:** timeline and camera keys on deleted frame are removed; later keys shift back.

### 7.18 Copy / Paste (frame)
- **What they do:** Copy current frame to clipboard buffer, then Paste as new frame after current frame.
- **Important:** frame paste requires same layer count.

### 7.19 Audio import buttons
- **Dialogue / Music / Fx track:** import audio files for dialogue, music, and persistent FX track.

### 7.20 + Effect here / - Effect
- **+ Effect here:** adds a sound-effect clip starting at current frame (can add multiple).
- **- Effect:** removes effect clips that start at current frame.

### 7.21 Fx vol / Music vol
- **What they do:** volume sliders for FX and music tracks (saved per scene).

### 7.22 From / To
- **What they do:** frame range used by playback-from-range logic and exports (clip/spritesheet/PNG seq/film uses scene ranges as applicable).
- **Tip:** leave To empty to use end.

### 7.23 Frame reorder: Move <- / Move ->
- **What they do:** move current frame earlier/later in timeline, swapping layer timeline keys, camera keys and legacy layer keys between the two frames.

### 7.24 Reverse range
- **What it does:** reverses frame order inside the contiguous From/To range and remaps timeline/camera/FX/flash/caption markers in that range.
- **Needs:** a contiguous From/To range or contiguous selection; non-contiguous selections are rejected.

### 7.25 Duplicate range
- **What it does:** duplicates the selected frames (discontinuous multi-selection or From/To range) and appends the copies to the end of the scene.
- **Remap:** timeline/camera/FX/flash/caption markers shift to stay attached to their frames.

### 7.26 Insert / Remove range
- **Insert range:** adds blank frames after To, matching the contiguous From/To frame count (non-contiguous selections are rejected), and shifts layer timeline keys/spans, camera keys, legacy layer keys, FX clips, flashes, captions and frame range selection forward.
- **Remove range:** deletes the From/To frames or the selected multi-frame set (keeps at least one frame), drops keys/clips on those frames and shifts later ones back; captions are trimmed/dropped if they no longer cover a frame.

### 7.27 Copy / Paste range
- **Copy range:** stores the selected frames (discontinuous multi-selection or From/To range).
- **Paste range:** inserts independent copies after the current frame (requires same layer count).
- **Behavior:** timeline keyframes/spans, camera keys, legacy layer keys, scene FX/flash/caption markers and frame selection shift to stay attached to their frames. Normal Copy/Paste buttons also act on the selected frames when a range or frame selection is active.

### 7.28 Multi-frame selection
- **Click:** selects that frame on its own; a single selection updates From/To to that frame and clears other selected frames.
- **Shift+click:** selects a contiguous range; the From/To fields update and selected thumbnails are outlined.
- **Ctrl/Cmd+click:** toggles individual frames for a discontinuous selection.
- **Drag-box:** Alt+drag on thumbnails, or drag on an empty timeline area, draws a dashed selection box; hold Ctrl/Cmd while dragging to add hits to the existing selection.
- **Result:** contiguous selections update From/To; discontinuous selections clear From/To and the info line shows the selected count. Delete, Copy, Duplicate, Remove range, Tag range and drag-reorder act on the selected frames.
- **Also:** typing From/To highlights the selected range. Set In / Set Out or Alt/Shift+click on the waveform set range endpoints.

### 7.29 Tag range
- **What it does:** applies the current Label field (if non-empty) and Tag color to the selected frames (or the From/To range when nothing is selected). If the Label field is empty, Tag range clears labels/colors on those frames.

### 7.30 Hold + / Hold -
- **What they do:** change how long current frame is held (frame exposure).
- **Display:** shown as xN on thumbnail.

### 7.31 Frame thumbnails
- **Click:** select frame.
- **Shift+click:** select a contiguous From/To range (outlined).
- **Ctrl/Cmd+click:** toggle discontinuous selection.
- **Alt+drag:** draw a selection box; drag on an empty timeline area also draws one (Ctrl/Cmd adds to the selection).
- **Drag reorder:** drag a thumbnail (or the selected thumbnails as a block) left/right; a cyan drop line marks the insertion point. On drop, frame order changes and timeline keys/spans, camera keys, FX/flash markers, captions and legacy layer keys are remapped to the new positions; the moved frames stay selected.
- **Shows:** hold count, camera-key marker, FX marker, label (when set), and layer timeline marker strip when keys/spans are present.

### 7.32 Multi-frame edit
- **How:** select one or more other frames (Ctrl/Cmd-click, Shift-click or drag-box), then turn on `Multi-frame edit` in the timeline bar.
- **Stage feedback:** selected target frames appear as alternating cyan/pink ghosts on the stage while you stay on the current frame. Ghosts are editor-only and never exported.
- **What copies:** canvas edits that commit through the active layer (brush, eraser, line, box, ellipse, fill, stamp, move/rotate/scale, text, lasso cut, rig pose) copy the active layer content from the current frame to each selected target frame.
- **Apply to selected:** copies the active layer's current-frame content to the selected frames on demand without turning the mode on.
- **Limit:** only the active layer is copied; other layers are untouched and non-canvas operations are not replayed.

### 7.33 12/24 dual track
- **How:** click `12/24 dual` in the timeline bar. See 7.9 for the slot strip and Pose key 12 / Render key 24 / Sync slots actions.
- **Pose marks:** even frames can carry a pose mark shown as `*` on the slot and saved with the project; clicking a numbered frame button jumps to that 24 fps frame.
- **Limit:** one shared frame list is authored through two views; there is no separate stored pose track.

---

## CHAPTER 8: LAYERS SYSTEM - EVERY CONTROL EXPLAINED

Layers are in the right side panel. Good layer use is the key to clean animation.

### 8.1 Layers list (row controls)
Each row selects a layer and gives controls:
- **Circle button:** toggles visibility.
- **Layer name field:** click and type to rename.
- **H/R button:** toggles hold/static for raster layers (R is shown for rig layers).
- **Lock (padlock):** prevents edits.
- **Solo (S):** isolates layer(s).
- **Guide (G):** marks guide (hidden in export).
- **Mask (M):** marks a mask-source layer (not drawn directly, used as mask).
- **Mask mode:** Alpha / Luma / Alpha inverted / Luma inverted controls how mask pixels clip (alpha uses opacity, luma uses brightness; inverted flips mask). Mask stacks support multiple masks and nested mask sources (cycle-safe).
- **Opacity slider:** controls layer opacity.
- **Multi-select:** Ctrl/Cmd-click toggles a layer in selection; Shift-click selects a range.
- **Drag reorder:** drag selected layer(s) to reorder. Dragging a folder moves the folder and its descendants as a block. Drop on a folder middle area to nest/unnest (mask-source drag assignment still works).

### 8.2 Add
- **What it does:** adds a new raster layer above current layer.

### 8.3 + Rig
- **What it does:** adds a rig (stickman) layer above current layer and switches to Move tool for posing.

### 8.4 + Folder
- **What it does:** adds a folder layer (organizational/group marker). Folder layers do not render pixels.
- **Assign layers:** use Folder select (Set/Clear).
- **Nesting:** children indent in layer stack by nesting depth, collapse with folder's arrow button (hides descendants from list), and inherit visibility/lock from ancestor folders.
- **Folders can be nested inside folders** (cycles are blocked).

### 8.5 Duplicate layer
- **What it does:** duplicates the active layer (including frame canvases, vector shapes, rig/transform data, and timeline track) as a new layer above it.

### 8.6 Delete (layer) / Delete key
- **What it does:** deletes the active layer or selected Rig figure (at least one layer remains).

### 8.7 Up / Down
- **What they do:** reorder active layer.

### 8.8 Merge down
- **What it does:** merges active raster layer into the one below it (raster workflow).

### 8.9 Copy to range
- **What it does:** copies active layer content/settings across a frame range (useful for repeated elements).

### 8.10 Show all / Hide all
- **Show all:** shows all layers.
- **Hide all:** hides others while keeping the active layer visible.

### 8.10b Align / Distribute layers (queue 39 pass 2)
- **Location:** Layers panel Align/Distribute row (`Align to`: Canvas or Selection).
- **Align:** Left, H Center, Right, Top, V Middle, Bottom align bounds of selected layers (Ctrl/Shift-click layers, or active layer only) to the canvas bounds or to the combined selection bounds.
- **Distribute:** Even H / Even V evenly spaces 3+ selected layers by their bounds centers between the outermost two.
- **Scope:** raster (including transformed), vector (moves through layer matrix only), rig pose and text objects on the current frame; hidden/folder/locked layers are skipped. All edits are undoable and align edits persist in project pack/unpack.
- **Limits:** current frame only (no range-wide align); text objects translate/scale but rotation handles do not rotate text glyphs; no numeric transform box fields.

### 8.11 Reset transform
- **What it does:** clears move/rotate/scale transform for active layer on current frame.

### 8.12 Layer opacity
- **What it does:** adjusts active layer opacity (0-100%).
- **Applied in:** stage preview and export rendering.

### 8.13 Layer blur / chroma
- **What they do:** adjust active layer blur and chromatic aberration amount.

### 8.14 Blend
- **What it does:** sets blend mode for active layer.
- **Options:** Normal, Multiply, Screen, Add/Glow, Overlay, Darken, Lighten.

### 8.15 Parent / Socket / Bind / Clear (rig attachment)
- **What it does:** attaches a layer to a parent rig/socket.
- **Socket examples:** hip, head, neck, spineCtrl, lHa, rHa, lFo, rFo.
- **Bind:** binds with chosen settings.
- **Clear:** clears parent binding.

### 8.16 Live mask (Mask / Unmask)
- **What it does:** set a mask layer for the active layer.
- **Mask:** apply selected mask.
- **Unmask:** remove mask.

### 8.17 Folder set/clear (group assignment)
- **Folder select:** choose a folder.
- **Set:** assign active layer to that folder.
- **Clear:** remove folder assignment.

### 8.18 Motion blur direction/amount and shadow
- **Blur dir deg:** direction of motion blur.
- **Blur px:** blur amount.
- **Shadow:** shadow amount.
- **X/Y:** shadow offset.

---

## CHAPTER 9: LIGHT TABLE, ONION SKIN, GRID, GUIDES, REFERENCE, PAPER

### 9.1 Onion frames
- **What it does:** how many previous/next frames to show as onion ghosts (0-3).
- **How to use:** set to 1, 2, or 3 for more ghost frames.

### 9.2 Onion mode
- **Options:** All layers / Active layer only.
- **All layers:** see ghosts from all layers.
- **Active layer:** see ghosts only for the active layer (less clutter).

### 9.3 Onion %
- **What it does:** controls onion-skin opacity.

### 9.4 Onion tint + prev/next colors (queue 39 pass 2)
- **What it does:** tints onion ghosts (helps distinguish previous/next).
- **Prev / Next color pickers:** choose separate tint colors for previous (default blue `#2b8cff`) and next (default red `#ff4d4d`) ghosts.
- **Tint off:** ghosts render in neutral grey instead of tinted colors.
- **Persistence:** prev count, next count, mode, %, tint, keys-only and both custom colors are saved together in browser localStorage (`fb.onion`).
- **Keys only:** filters ghosts to rig pose keys / active layer timeline keyframes; prev/next/tint/alpha controls all remain available.

### 9.5 Onion quick toggle (timeline)
- **Onion checkbox in timeline bar:** quick on/off. If turned on and onion frames were 0, it switches to 1.

### 9.6 Grid / Snap grid / Snap center / Snap nodes / Grid px
- **Grid:** shows a grid overlay on the stage.
- **Snap grid:** snaps pointer/tool coordinates to grid size.
- **Snap center:** pulls to canvas center/edges when close (works with grid snap, or on its own).
- **Snap nodes:** snaps to nearby vector shape node points and shape bounds corners/center (current layer first, then other visible layers) - useful for aligning paths/shapes.
- **Grid px:** sets grid spacing.

How to use:
1. Turn **Grid** on to see it.
2. Turn **Snap grid** on if you want snapping to grid.
3. Adjust **Grid px** for spacing.
4. Use **Snap center** / **Snap nodes** for alignment help.

### 9.7 Wireframe
- **What it does:** toggles wireframe preview for vector shapes (outlines only, no fills) while editing.

### 9.8 Guides
- **What it does:** shows center crosshair and safe-area guide rectangles on the stage.

### 9.9 Paper
- **What it does:** sets background/paper color.
- **Also used by:** non-alpha exports.

### 9.10 Reference image
- **Import:** loads an image as tracing reference (not a drawing layer).
- **Remove:** clears it.
- **Opacity:** controls visibility of reference image overlay.
- **Off X / Off Y:** shifts the overlay in stage pixels from the stage center.
- **Scale %:** scales the overlay from 10% to 400%.
- **Rot°:** rotates the overlay from -180 to 180 degrees.
- **Flip H:** mirrors the overlay horizontally.
- **Show:** temporarily hides or shows the overlay without clearing the imported image.
- **Reset:** restores centered, 100% scale, no rotation, no flip and visible.
- **Persistence and undo:** the transform is saved per scene in project save/pack and restored on unpack; each control change and Reset is undoable/redoable.
- **Editor-only:** the reference overlay is never included in preview playback or exports.
- **How to use:**
  1. Click **Import** in Reference image section.
  2. Choose an image.
  3. Adjust opacity so you can trace/compare.
  4. Use Off X, Off Y, Scale %, Rot°, Flip H and Show to line the reference up with your drawing; use Reset to start over.
  5. Draw on your real layers.
  6. Click **Remove** when done.

---

## CHAPTER 10: CAPTIONS

Captions let you add text overlays over frames.

### 10.1 Caption controls
- **Text:** caption content.
- **Length in frames:** how many frames the caption stays.
- **Align:** Left margin or Center.
- **Style:** Ghost (web) or Solid.
- **Animation:** None, Fade in, Fade out, Fade in + out, Slide up, Scale pop.
- **Anim frames:** number of frames for the animation effect.

### 10.2 Add caption
1. Go to the frame where the caption should start.
2. Type the caption text.
3. Set Length in frames.
4. Choose Align, Style, Animation, Anim frames.
5. Click **Add at this frame**.

### 10.3 Remove caption
- Go to the frame with the caption and click **Remove here**.

---

## CHAPTER 11: CAMERA (PAN, ZOOM, ANGLE, KEYS, FOLLOW)

The camera lets you create cinematic movement (pan, zoom, rotate view) without redrawing.

### 11.1 Camera values
- **Centre X / Centre Y:** camera center position.
- **Zoom %:** zoom level.
- **Angle deg:** camera rotation.
- **RotX / RotY (pass 3):** 3D camera plane tilt (degrees) around the screen centre.
- **Persp (pass 3):** perspective distance in px (default 800, min 120).
- **Camera layer row (pass 3):** the Layers list starts with a Camera row; click it to select the keyed camera and highlight it.

### 11.2 Set camera key
- **What it does:** creates/updates a camera key at current frame.
- **How to use:**
  1. Go to a frame.
  2. Adjust Centre X/Y, Zoom %, Angle, RotX/RotY and Persp.
  3. Click **Set key**. With Auto-key on (or when the frame already has a camera key), editing any camera field also updates/creates that frame's key.

### 11.3 Remove key / Clear
- **Remove key:** removes camera key at current frame.
- **Clear:** clears camera keys (camera animation).

### 11.4 Jump between camera keys
- **? Cam / Cam ?:** jump to previous/next camera keyframe.
- **Camera status line:** shows key count and whether the current frame has a camera key.

### 11.5 Camera easing
- **Options:** Linear, Ease in-out, Ease out, Step, Custom cubic.
- **Custom cubic:** uses P1/P2 bezier control points for Animate-style easing curves.
- **Easing preview:** small graph showing selected camera easing curve.

### 11.6 Follow rig / follow target
- **Follow rig:** camera follows a rig.
- **Follow target:** choose active rig or specific target.
- **Socket:** choose socket (e.g. hip).

### 11.7 Camera FX toggles
- **Shake on flashes:** camera shake when flashes happen.
- **Collision shake:** camera shake on collisions.
- **Show Cam Box:** shows camera box.

### 11.8 Camera path preview and drag
- In normal edit view (not playing/export), camera keys show as a subtle path/dot preview on stage and current camera box remains visible.
- With Move tool (non-rig layer), drag a camera key dot to reposition that key on stage (undoable).

### 11.9 How to make a smooth camera pan/zoom
1. Go to start frame.
2. Set camera position/zoom/angle.
3. Click **Set key**.
4. Go to end frame.
5. Change camera position/zoom/angle.
6. Click **Set key**.
7. Choose Camera easing (Ease in-out is a good default).
8. Scrub or play to preview.

---

## CHAPTER 12: LAYER TRANSFORM KEYFRAMES AND MOTION PATHS

### 12.1 Layer Transform Keyframes (legacy/explicit controls)
- **What it does:** stores transform keyframes for a layer so motion can be interpolated.
- **Controls:**
  - **Layer:** which layer number.
  - **Frames:** frames used for interpolation/generation.
  - **Easing:** Linear, Ease in-out, Ease out.
  - **Set Key:** add/update key.
  - **Remove Key:** remove key.
  - **Clear All:** clear all keys.
  - **? Key / Key ?:** jump between transform keyframes on active layer.

### 12.2 Motion path
- **What it does:** applies a preset motion path to active raster layer (creates a timeline motion span with keys).
- **Path options:** Parabolic arc, Damped bounce, Anticipation snap, Overshoot settle, S-curve whip, Zig-zag ricochet, Spiral vortex, Figure-8 loop, Jitter vibration, Selected vector path.
- **Frames:** number of frames used when applying a motion path.
- **Apply Path:** applies selected motion path.
- **Easing:** uses selected tween easing for timing.
- **Best practice:** position the layer/object first, then apply path.

### 12.3 How to animate an object with a motion path (no drawing every frame)
1. Put the object on its own layer (draw on separate layer, or use Lasso to separate it).
2. Select that layer.
3. Position it at the start.
4. Choose Motion path (e.g. Parabolic arc).
5. Set Frames.
6. Click **Apply Path**.
7. Play to preview.

---

## CHAPTER 13: TWEEN ACTIVE LAYER

Tween creates movement between positions/rotation/scale over frames.

### 13.1 Tween controls
- **Frames:** how many frames to generate.
- **Easing:** Linear, Ease in-out, Ease out, Custom cubic.
- **Custom cubic:** `P1x,P1y,P2x,P2y` (e.g. `0.42,0,0.58,1`).
- **Move X / Move Y:** movement distance.
- **Rotate deg (Z):** rotation amount.
- **Scale %:** scale amount.
- **H-Spin deg (X plane) / V-Spin deg:** plane spins.
- **Rotate CW / Rotate CCW:** quick rotation direction buttons.
- **Generate frames:** creates the tween.

### 13.2 What tween does
- Creates an eased timeline motion span (Move X/Y, Rotate, Scale) over N frames for the active raster layer.
- Rig layers get pose keys.
- Good for simple motion.

### 13.3 How to use tween
1. Select the layer to animate (object's own layer).
2. Go to the start frame.
3. Set tween values (Move X/Y, Rotate, Scale, Frames, Easing).
4. Click **Generate frames**.
5. Play and adjust if needed.

---

## CHAPTER 14: STICKMAN RIG (POSING AND ANIMATION)

The rig is a stickman layer you can pose. Use it for character action without redrawing every limb.

### 14.1 Basic rule
Rig tools work on a Rig layer. Select rig layer first.

### 14.2 How to add a rig
1. Click **+ Rig** in Layers section (or **+ Humanoid** / **+ Quadruped** to add a rig template).
2. A rig layer is added above current layer and tool switches to Move for posing.
3. **+ Humanoid** uses the standard stickman template. **+ Quadruped** creates a side-view four-legged rig with a custom bone chain (four legs and tail) that can be posed/IK-ed and keyframed like any rig; Reset pose keeps the template.

### 14.3 Posing on canvas
- Drag joints directly on canvas.
- Hand/foot drags use IK (elbow/knee auto-bend).
- Double-click a joint to pin it as pivot.
- Alt+Click a hand/foot/elbow/knee (or use Flip Bend) to switch bend direction.
- Drag the red spine handle to bend the spine curve; the hip stays planted while the upper body follows.
- Bend flags stored with the pose follow the visible geometry, so the next IK drag keeps the same elbow/knee direction instead of snapping across the body.

### 14.4 Rig appearance controls
- **Stroke:** rig fill/line color.
- **Width:** limb and silhouette thickness (drives limb taper, hands and feet proportions).
- **Head:** Solid or Hollow ring.
- **Scale %:** body scale (head size follows it).
- **Humanoid silhouette:** humanoid rigs render as a filled character silhouette — legs under the torso, crisp two-segment tapered limbs (straight thigh/shin and upper-arm/forearm bones meeting at a distinct knee/elbow angle, thicker at hip/shoulder and thinner at ankle/wrist), a torso shape from shoulders to hips whose width follows the shoulder span, curved spine, detailed hands and feet. SVGs exported through `rigPoseToSVG` use the same geometry; quadruped/custom bone rigs keep their bone-chain rendering. Rig props stay raster in SVG export.

### 14.5 Pivot X / Y (queue 39 pass 2)
- Pivot point for rotate/scale transforms and selection transform handles (normalized 0-1 of canvas width/height, stored per layer as `px/py` in project JSON and used by Rotate/Scale tool actions).
- **Draggable crosshair:** with Move, Rotate or Scale active, drag the pivot crosshair directly on the canvas; it snaps near 0/25/50/75/100% anchors within 7 px (hold Shift for free placement) and updates the Pivot X/Y inputs.
- **Center:** resets the active layer pivot to 0.5 / 0.5.
- **Undo:** pivot drags and Center use an `ergoPivot` history command.

### 14.6 Rig keyframe controls
- **Keyframe pose:** saves current rig pose as an explicit key at current frame.
- **Clear pose key:** removes the explicit pose key at the current frame so the rig falls back to the previous keyed pose or the layer default pose.
- **Reset pose:** resets the rig to a default pose and stores it as the current pose/default for the layer.
- **Pose key status:** panel shows whether current frame is an explicit pose key, inherited from a previous keyframe, or using the layer default.
- **Int. Rig Poses:** interpolates rig poses between keyed poses. Interpolation preserves bone lengths and sweeps limbs along rotational arcs (shortest-angle, so limbs never shrink/stretch mid-tween), keeps elbow/knee bend flags consistent with the interpolated pose, and carries rig props through the tween. Quadruped/custom bone chains also keep their bone lengths; only unknown extra joints fall back to linear interpolation.

### 14.7 Pose editing helpers
- **Flip pose:** mirrors pose.
- **Flip Bend:** flips elbow/knee bend direction.
- **Duplicate rig:** duplicates rig setup.

### 14.8 Stretch/squash and limb stretch
- **Squash / Stretch / Reset stretch:** quick body squash/stretch controls.
- **Arm stretch + / - / reset**
- **Leg stretch + / - / reset**

### 14.9 Attach and throw props (rig hands/sockets)
- **Attach prop to R hand / L hand:** attach selected prop to a rig hand.
- **Detach prop:** detach it.
- **Throw Prop:** throw it (basic throw/arc behavior).
- **Socket select + Attach to socket:** attach to chosen socket (rHa, lHa, lFo, rFo).
- **Auto pickup:** auto pickup behavior.

### 14.10 Simple rig animation workflow
1. Add/select a Rig layer.
2. Pose at frame 1.
3. Click **Keyframe pose**.
4. Go to a later frame.
5. Change pose.
6. Click **Keyframe pose**.
7. Use **Int. Rig Poses** if needed.
8. Play.

---

## CHAPTER 15: POSE PRESETS (SAVE, IMPORT, REUSE)

### 15.1 Pose presets grid
- Shows saved/available poses as buttons.
- Built-in presets: Idle, Walk Contact, Walk Pass, Walk Contact B, Walk Pass B, Run, Run Pass, Guard, Crouch, Wind-Up, Punch, Uppercut, Flying Kick, Knockback, Neutral, Tucked Flip, Landing Crouch, Hover Guard. Presets are authored as dynamic side / three-quarter profile poses facing right, with shoulders oriented perpendicular to the spine, a planted weight-bearing leg plus an angled contrapposto leg, sharp straight two-bone limbs with distinct knee/elbow angles, and limbs pushed into negative space so silhouettes read cleanly. Every preset is solved to the default humanoid spine, arm and leg bone lengths (no stretched limbs); the shoulder span is narrowed for profile foreshortening. Wind-Up coils back with a dropped lead shoulder and bent guard arm (no early jab), Punch drives the chest and shoulder forward with full arm extension, Flying Kick leads with a clean diagonal leg plus counter-balanced arms, Tucked Flip is a compact ball lifted high off the ground line with the head circle kept clear of the limbs so it pops cleanly during spins, Hover Guard hovers in a side-profile guard with knees angled forward, and Walk Pass / Walk Pass B swing the arms naturally along the side plane (one slightly forward, one slightly back), and Neutral relaxes the arms the same way (back arm slightly behind the hip, front arm slightly forward) like Idle.
- **Walk cycle presets:** Walk Contact â†’ Walk Pass â†’ Walk Contact B â†’ Walk Pass B is a four-key side-view walk facing right (opposite arm/leg forward at contact, legs passing at pass). Key or interpolate these four in order for a looping walk; flip pose or use the B variants for the mirrored step. They keep exact default humanoid limb and torso bone lengths.

### 15.2 Save pose
- Saves current pose as a preset.

### 15.3 Delete pose
- Deletes selected/custom pose preset.

### 15.4 Import poses
- Loads a pose-library JSON (like Gemini pose presets or a library exported here).
- Maps flat source presets to this app's rig joints; full exported poses keep their template, custom bones, and pole targets.
- Adds buttons you can apply to a selected Rig layer.
- Auto-adds any pose names referenced by beats/keyframes that are missing from the library so referenced poses are not lost.
- Imported poses are scaled to match the app rig size.
- Older imported poses auto-rescale when you click them (or re-import).

### 15.4a Copy / Paste / Export poses (queue 26)
- **Copy pose:** copies the current rig pose (including rig template and custom bones) to the session/local clipboard.
- **Paste pose:** applies the copied pose to the currently selected rig layer, keeping current style and hip position.
- **Export poses:** downloads `pose-library.json` containing all presets with full pose data (`poseLibrary.presets` + `meta.templateRefs`) for sharing/importing on another project.
- Limits: export/import is file-based (no live cloud link); fixed built-in rig templates only (no template editor).

### 15.5 How to use imported poses
1. Select a Rig layer.
2. Click **Import poses**.
3. Choose the pose JSON file.
4. Click a pose button to apply it.
5. Keyframe the pose if animating.

---

## CHAPTER 16: VFX, CAMERA FX, ACTION POLISH, BACKDROPS, UI STAMPS, STARTER TEMPLATE

### 16.1 VFX / Camera FX buttons
- **Impact shake:** adds shake effect.
- **Impact flash:** adds flash effect.
- **Debris burst:** adds debris particles.
- **Add window:** adds window UI element.
- **Add popup:** adds popup UI element.

Some effects are frame-based and preview in canvas.

### 16.2 Angle / Spread
- Controls debris burst direction/spread.

### 16.3 Glow intensity / Glow color
- Adds glow styling (especially useful on rigs/layers that support glow settings).

### 16.4 Backdrop
- **Desktop / Box / Grid:** draw preset backdrops on a bottom **BG** raster layer on the **current frame** (creates a bottom BG layer if none exists).
- **BG Img:** imports an image file (PNG/JPG/WebP/GIF/SVG) scaled to **cover** the frame onto that bottom BG layer, replacing the current frame's BG so all character layers draw on top. Each frame has its own BG canvas: import a different image per frame, or use Multi-frame Edit > Apply to selected to copy the same background to other frames. Background images are saved in the project.
- The Canvas **Paper color** is a single flat color per scene; a background image lives on the BG layer instead.

### 16.5 UI Stamps
- Built-in UI stamp selection and placement.
- Use **Stamp UI** to stamp selected UI element.

### 16.6 Starter template: Desktop fight (AvA)
- **What it does:** creates a ready-made desktop fight starter scene (replaces current project).
- **Use it for:** quick AvA-style tests.

### 16.7 Action polish
- **Smear frame:** blends toward next frame for fast motion feel.
- **Motion trail (3f):** adds fading ghost frames.
- **Hit-freeze (3f):** inserts hold frames for impact timing.

How to use action polish:
1. Go to the impact or fast-motion frame.
2. Click Smear frame, Motion trail, or Hit-freeze as needed.
3. Play and adjust.

---

## CHAPTER 17: ERASER MODES, TEXT, MOTION BLUR/CHROMA, SHAPE TWEEN

### 17.1 Eraser mode
- **Options:** Normal / Fills only (rough) / Lines only (rough).
- **Note:** this is a rough mode selector; true vector fill/line erase is limited.

### 17.2 Text (side panel settings)
- **Text input:** the text content (supports line breaks).
- **Font:** choose font. **Load font** loads a `.ttf/.otf/.woff` for glyph outlines, registers/embeds a FontFace for canvas/SVG, and adds an `Embedded:` option to the Font dropdown.
- **Size / LH:** text size and line height multiplier.
- **Outline / Fill / Stroke / Opacity / Align:** text styling.
- **Dynamic:** resolves tokens per rendered frame: `{frame}` (0-based), `{frameNo}`/`{frame1}` (1-based), `{total}`/`{frames}`, `{fps}`, `{scene}`, `{time}` (seconds), `{timecode}` (`mm:ss.ss`). Static (unticked) text leaves braces untouched.
- **Spacing:** letter spacing in pixels (negative tightens; clamped to font size). Canvas kerning and OpenType glyph advances are used.
- **Path:** `None` / `Arc up` / `Arc down` / `Wave` lays each line along a generated path (multi-line offsets use LH).
- **Text tool:** then use Text tool and click canvas to place text.
- **Apply text:** saves edited fields (including Dynamic/Spacing/Path) to the selected text object.
- **Text SVG:** exports the selected text as vector SVG text; path mode uses per-character transforms, spacing emits `letter-spacing`, dynamic values resolve at the current frame, and the loaded font is embedded via `@font-face` data URL when used.
- **Glyph outlines:** uses the loaded font via OpenType.js; honors Dynamic/Spacing/Path and converts counters to true transparent hole rings (even-odd) on outer shapes.
- **Limits:** dynamic text is token-based only (no interactive runtime input/fields or per-character animation); text-on-path is generated arc/wave presets, not arbitrary vector-stroke attachment; no full OpenType ligature/contextual/bidi shaping; embedded font binaries are session/SVG-export only (not saved in project JSON, reload after reopening); bitmap **Text to vectors** keeps its background-fill hole heuristic.

How to place text:
1. Type text in Text input.
2. Choose Font and Size.
3. Turn Outline on/off as desired.
4. Select Text tool (X).
5. Click on canvas.

### 17.3 Motion blur / Chroma (per-layer visual effects)
- **Motion blur:** blurs layer motion/look.
- **Chroma:** chromatic offset effect.
- **Scope:** per active layer visual effects.

### 17.3b Filter stack (per layer, queue 29/30 pass 1 + 2 + 3)
- **What it is:** an ordered per-layer filter stack (top to bottom) for Drop shadow, Blur, Glow, Bevel, Gradient glow, Color adjust (plus Chroma), Tint, and Advanced color (RGBA multiply/offset). Add filters from the Layer panel, reorder rows by drag-and-drop or arrows, toggle on/off, edit params, or Clear stack. Motion blur is also an optional stack item (Amount + Angle) separate from the legacy M.blur/Velocity controls.
- **Order matters:** filters apply in stack order (e.g. shadow before blur vs blur before shadow looks different).
- **Compatibility:** existing flat layer FX controls still work and stay synced (including Tint color/amount). Layers with no explicit stack keep legacy flat FX behavior. Stack is saved/loaded and copied/pasted with layer FX.
- **Filter animation (pass 2):** numeric filter params (radius, shift, sat/hue/bri/con, shadow dx/dy/blur/alpha, tint amount, advanced color multipliers/offsets, etc.) can be keyframed per layer as timeline props `fx.<stackItemId>.<param>` and interpolate/ease like transform props (shared key ease, spans, per-property ease). Click the diamond next to a numeric filter param to add/remove a key at the current frame; with Auto-key on (or on an already-keyed frame) editing a param updates/creates that frame's key. Legacy flat-FX layers can be animated through their derived stack ids (`fx_blur`, `fx_chroma`, `fx_adjust`, `fx_glow`, `fx_shadow`, `fx_tint`). Preview, thumbnails and export all apply the sampled stack because they share `compose`.
- **Pass 3 (queue 29/30 completion):** drag-and-drop reorder on `.fxStackRow` (HTML5 drag events; arrows remain); optional Motion blur stack item (`mblur`, `amt`/`angle`) rendered as directional smear in stack order; keyframeable color params (`tint.color`, `glow.color`, `shadow.color`, `bevel.hi/lo`, `gglow.c1/c2`) with RGB(A) linear interpolation via shared color helpers and diamond keys in the filter panel; named color/animation preset library (`window.AvaFxParity` + `#fxColorPreset`, `#fxColorPresetSave`, `#fxColorPresetDel`, `#fxColorPresetExport`, `#fxColorPresetImport`) with built-ins (Warm Film, Cool Teal, Noir, Faded Vintage, Cyberpunk, Golden Hour, Cold Steel, VHS Drift, Action Blur, Dream Glow), custom save/delete, `flipbook-color-presets.json` export/import, project persistence via `fxColorPresets`; frame SVG export builds `<filter>` defs via `buildLayerFilter` for blur, motion blur (approximation), adjust (saturate/hueRotate/brightness/contrast/invert), tint, advanced color, drop shadow and glow, and rasterizes layers with chroma/bevel/gradient glow when a cached layer canvas exists (`data-fx-raster="1"`, `data-fx-raster-stack`), otherwise falls back to the supported SVG filter with `data-fx-raster-fallback="partial"` and `data-fx-svg-unsupported`.
- **Limits (pass 3):** booleans (e.g. invert) are not keyframed; color interpolation is RGB(A) linear (no HSL hue path); SVG glow, motion blur and contrast mapping are approximations that can differ across browsers and unsupported filters on vector-only layers are partial metadata rather than a full offscreen raster; named color/animation presets capture the filter stack only (not blend/2.5D/timeline animation); the filter stack still has no dedicated motion-editor curve rows (keys are managed from the filter panel and participate in timeline spans/eases).

### 17.3c Blend modes + color effects (queue 30 pass 1)
- **Blend modes:** Layer blend select includes Normal, Multiply, Screen, Add/Glow, Overlay, Darken, Lighten, Color Dodge, Color Burn, Hard Light, Soft Light, Difference, Exclusion, Hue, Saturation, Color, Luminosity (canvas blend modes; preview/export share the same compose path).
- **Tint:** Tint color + amount (0-100%) tints layer pixels while preserving alpha.
- **Advanced color:** stack-only RGBA multiplier/offset transform (R*/G*/B*/A* and R+/G+/B+/A+).
- **Pass 3:** named color-effect/animation preset library with built-ins and export/import (`flipbook-color-presets.json`), RGB-interpolated keyframed color params, motion-blur stack item and frame-SVG `<filter>` mapping/raster fallback are covered in 21.15n.
- **Limits (pass 3):** advanced color remains CPU pixel-processed (not GPU-accelerated); SVG filter mapping is approximate for glow/motion blur/contrast and chroma/bevel/gradient glow rely on raster fallback on layers with cached canvases (partial metadata on vector-only layers); blend modes remain canvas-only.

### 17.3d Saved FX presets - animation, symbol parameters and captured thumbnails (queue 32 pass 3, post-57 C20)
- **Optional capture:** Save FX preset now reads the Anim and Symbol checkboxes. Anim captures the active layer's timeline track from `scene.layerTimeline` (keyframes with transform/3D/fx props + ease fields and motion/classic/shape spans); Symbol captures symbol-instance linked parameters (`symId`, `symX/Y`, `symZ`, `symSY`, `symA`, `symRate`, `symOff`, `symOp`, `symProp`, `symLoop`, `symBlend`, `symBtnState`).
- **Captured layer thumbnail:** saving also composes the active layer at the current frame into a 128x76 PNG data URL stored on the preset as `thumb`; the saved-preset grid draws that captured image when present and falls back to the generated effect sample otherwise.
- **Apply mode `anim`:** the Apply dropdown adds Apply: Animation, which restores the captured timeline track (replacing the active layer track) and symbol-linked parameters without touching FX/blend/3D/stack fields. Apply: All also applies the captured track and symbol state after restoring the look.
- **Persistence:** project pack/unpack, project schema validation, export/import JSON and the browser-local shared library all preserve the captured `anim` track, `symbol` parameter block and `thumb`; schema validation rejects malformed `fxPresets` sections and preserves valid preset payloads.
- **Limits:** one active layer track per preset, no camera-timeline capture, still thumbnail only, symbol parameters apply only to symbol-instance layers, and sanitization caps tracks at 500 keys / 200 spans.
- **Tests:** extended `scripts/smoke_fx_presets_pass2.py` (capture checkboxes, timeline/symbol capture, captured thumbnails, anim/all apply, pack/unpack round-trip) and `scripts/test_project_schema.js` (preset anim/symbol/thumb schema round-trip + invalid section error); `scripts/smoke_fx_presets.py`, `scripts/test_fx_svg_export.js`, `npm run check`, closure audit + closure manual/AI smoke.
- **Manual:** `2026-12-30.228`.

### 17.4 2.5D layer transforms (queue 31 pass 1 + 2)
- **Controls:** Layer panel RotX/RotY/RotZ3D (degrees), Z-pos (px), Persp (perspective px).
- **Render:** when active, compose projects the rendered layer as a 2.5D quad (perspective) for preview/export.
- **Keyframing (pass 2):** `rotX`, `rotY`, `rotZ3d`, `zPos`, `persp3d` are timeline-animatable props stored beside transform props on layer keys. Each 3D control has a diamond key button (add/remove key at the current frame); with Auto-key on or on an already-keyed frame, editing the control writes/updates that frame key. Keys store a complete 3D set, interpolate with spans/eases, and are editable from the Motion editor Property list/graph. Compose samples animated 3D values for preview, thumbnails, and export.
- **Camera (pass 3):** camAt/sampleCameraKeys interpolate/carry `rx/ry/persp`; camera plane tilt is rendered in camDraw and the render contract, with a virtual Camera layer row selecting the keyed camera UI.
- **Depth sorting (pass 3):** compose orders visible layers by sampled Z-pos descending (larger/farther first, smaller/nearer last; stable ties keep layer order); SVG export uses the same order.
- **Limits (pass 3):** 3D active layers are projected as bitmaps; camera plane projection is a flat screen-space perspective plane (no multi-plane layers/frustum extrusion); SVG camera 3D uses an affine approximation.

### 17.5 Saved FX presets (queue 32 pass 1 + pass 2)
- **Save FX preset / Saved FX / Del FX preset:** save active layer FX+blend+tint+filter stack+2.5D+depth as named project preset, apply to active layer, or delete.
- **Apply modes (pass 2):** `Apply: All` (full look, replaces stack), `FX only` (color/FX/tint fields; updates matching stack types when a stack is active), `Blend only`, `3D + depth`, and `Merge stack` (appends preset filters, updates same-type filters in place, preserves existing stack order/ids).
- **Thumbnails (pass 2):** each saved preset renders a generated sample thumbnail through the same filter-stack pipeline; clicking a thumbnail applies the preset.
- **Import/export (pass 2):** Export downloads `flipbook-fx-presets.json` (`{version:1,type:'flipbook-fx-presets',presets:[...]}` sanitized/normalized); Import reads JSON (array or `{presets:...}`), merges same-name presets, skips invalid/nameless entries, clamps numeric fields, drops unknown stack filters.
- **Shared library (pass 2):** `To shared` / `Del shared` keep a browser-local preset library (`localStorage fb.fxPresetsLib`, up to 60) reused across projects; the `Shared FX?` dropdown applies a shared preset with the selected apply mode.
- **Persistence:** project presets round-trip in project JSON (`fxPresets`); shared library persists locally in the browser.
- **Limits (pass 2):** shared library is local to the browser (move presets with Export/Import), thumbnails are generated sample previews (not per-layer captures), and presets do not include layer timeline animation/symbols.

### 17.6 VFX physics polish (queue 33 pass 1 + pass 2 + pass 3)
- **Camera spring follow (pass 2):** camera Follow has a Spring checkbox plus Stiffness (0.02-1) and Damping (0.05-0.99); deterministic spring integration follows the selected target/socket from frame 0 so the camera lags/settles smoothly. Persists in scene `up`.
- **Limb-only velocity blur (pass 2):** per-layer `Limbs` checkbox restricts rig velocity blur to arm/leg segments (skips `neck-hip` torso segment). Persists via layer `velblurLimbs`.
- **Bloom threshold/quality (pass 2):** bloom toggle plus Threshold (0-90%, removes lower-luminance pixels before blur) and Quality (Low/Med/High pass sets). Persists in scene `up.gap`.
- **Live shatter material/physics (pass 2):** material presets Glass/Wood/Stone, Gravity, Bounce, Spin and Shards count produce different fracture geometry and deterministic 2D motion with floor/side bounce. Persists in scene `up.shatter`.
- **Pass 1 retained:** Glow stack filter Passes (1-3); 8-frame UI Shatter deterministic gravity/bounce/rotation.
- **Limits (pass 2):** spring follow affects camera position only (no rotation/zoom spring), limb-only blur is all-limbs (no per-bone mask), bloom is screen-space downsample threshold/quality (no HDR/glow mask), live shatter has no inter-shard collision/material texture editor.
- **Camera spring zoom/rotation (pass 3, post-57 C21):** `upgradeCamSpringAt` now integrates `z` (zoom) and `a` (angle) toward the sampled keyed camera values in addition to x/y spring follow, using the same Stiffness/Damping from frame 0; `upgradeCam` writes the sprung z/a back (clamped z 0.05-12).
- **Per-bone limb blur masks (pass 3):** layer `velblurMask` maps limb groups (`lArm`, `rArm`, `lLeg`, `rLeg`, `torso`) to booleans; UI Blur mask checkboxes toggle groups, `drawRigSmear` skips disabled segments, and the mask persists via pack/unpack and schema LM pass-through.
- **HDR/glow-channel bloom mask (pass 3):** Bloom `Glow mask` checkbox (`GF.bloomGlowMask`) switches the bloom threshold gate from luminance to a boosted max-RGB glow channel so saturated colors (for example pure red) bloom; persists in scene `up.gap.bloomGlowMask` and UI.
- **Shard-shard collision (pass 3):** `Live Shatter` `Collide` checkbox (default on) routes `drawLive` through `window.__gapShatterCollide`, a deterministic spatial-grid (64px cells) circle-proxy collision integrator applied per simulated step with bounce impulses and floor/side bounds rechecks; `window.__gapShatterStep` single-shard physics remains for collide-off and tests.
- **Material texture editing (pass 3):** Live Shatter adds `Tex` (None/Veins/Grain/Speckle), `Str` (0-1) and `Tint` controls with per-material defaults; `drawShardTexture` paints procedural tint/vein/grain/speckle clipped to each shard (`source-atop`). Shatter material/physics/texture/collide all persist in scene `up.shatter` and sync UI on load.
- **Limits (pass 3):** spring uses frame-sampled targets; blur masks are limb-group level (not individual joints); glow mask is a single-channel HDR proxy rather than a floating-point HDR target; shard collision uses screen-space circle proxies (no friction/torque/debris coupling); textures are procedural patterns, not imported maps.
- **Tests (pass 3):** extended `scripts/test_vfx_physics_pass2.py` (spring z/a lag, blur mask counts + UI, red glow-mask halo vs luminance, deterministic grid collision velocities, texture render diff/UI, pack/unpack UI sync) and `scripts/test_animate_upgrades.py` (mask/glow/shatter texture+collide persistence); `scripts/test_project_schema.js` (velblurMask sanitization), `npm run check`, closure audit + closure manual/AI smoke. Manual `2026-12-30.229`.

### 17.7 Waveform region/loop (queue 34 pass 2)
- **Drag-select:** drag waveform to select From/To frame range; click still scrubs; Alt/Shift set In/Out; edge/handle drags preserved.
- **Region body drag (pass 2):** drag inside an existing From/To region to shift both endpoints together with frame snapping and timeline clamping while preserving duration; dragging commits an undoable workspace snapshot that includes the range.
- **Loop-region mode (pass 2):** Loop range toggles a dedicated mode (`#loopRangeBtn` active/aria-pressed, waveform shading + range badge + `waveTime` indicator); enabling forces Loop on and remembers the previous Loop state, disabling restores it, clearing the range exits the mode. Range play jumps to range start and wraps playback inside From/To.
- **Editable custom markers (pass 2):** per-scene `waveMarkers:[{f,label,color}]` (default `#c792ea`) render as pins/labels/dashed lines in a dedicated bottom waveform lane; add at the current frame (+ Marker), drag with frame snapping, edit Name/Frame/Color in the Cue bar, delete, all undoable, persisted in project pack/unpack and sanitized by schema normalization.
- **Limits:** loop-region mode is a transport shortcut over Loop+From/To rather than a separate playback engine; markers are point markers only (no marker ranges, beat-snapping, or keyframes).

### 17.8 Palette/swatches + saved styles (queue 38 pass 1)
- **Recent colors:** color picker, Text Fill/Stroke and swatch clicks update the Recent row (localStorage); clicking a Recent color applies it.
- **Swatches:** base presets plus +Color/Clear; right-click removes an individual saved swatch; saved swatches are browser-local.
- **Named palettes:** Classic / Skin tones / Nature defaults; Save palette stores a named palette (current saved + recent colors), loading applies it, Del palette removes it; palettes persist in project JSON (`colorPalettes`).
- **Saved styles:** named tool-style snapshots capture color, brush size/smoothing/pressure/taper, draw/erase mode and Text tool settings (font, size, outline, align, line height, opacity, dynamic, spacing, fill, stroke); applying restores them across tools; overwrite by reusing a name; Del style removes; stored in project JSON (`styles`) with schema sanitisation and pack/packAsync/unpack round-trip.
- **Bundle import/export:** Export downloads `flipbook-palettes.json` with palettes, recent, swatches and styles; Import merges and sanitises them.
- **Limits:** style snapshots cover the listed tool/text options only (no layer FX/rig/timeline state); palettes/styles are project-level rather than per-character; recent colors and saved swatches are browser-local, not project JSON.

### 17.9 Transform/onion ergonomics (queue 39 pass 1 + pass 2)
- **Pivot (pass 1 + 2):** per-layer `px/py` saved in project JSON, used by Rotate/Scale and drawn as a draggable crosshair for Move/Rotate/Scale with anchor snapping (Shift disables snap) and a Center button; `ergoPivot` undo/redo.
- **Selection transform box (pass 2):** on-canvas bounding box for active layer raster/vector/rig/text content with 8 resize handles plus rotation handle; corner handles scale uniformly, edge handles scale one axis, rotation snaps with Shift. Backed by new `js/app/37-transform-ergonomics.js` (`window.__ergo`), captured/restored as an `ergo` undo command together with layer transforms, timeline keys, rig poses and text anchors.
- **Layer align/distribute (pass 2):** Layers panel Align/Distribute row (Left/H Center/Right/Top/V Middle/Bottom to Canvas or Selection; Even H/Even V for 3+ selected layers). Uses canvas alpha bounds, transformed vector bounds, rig extents and text bounds; vector layers move only through their layer matrix (no double transform).
- **Onion polish (pass 2):** separate Prev/Next tint color pickers (`#onPrevC`/`#onNextC`) used by ghost rendering, persisted in `fb.onion` with prev/next/mode/%/tint/keys; tint off gives neutral grey; Keys filter still hides ghosts on unkeyed frames while keeping prev/next/tint/alpha/keys controls.
- **Limits:** align/distribute and handle edits apply to the current frame only; rotation handles move text anchors but do not rotate text glyphs; no numeric transform entry fields; no hackable per-frame pivot keys.

### 17.10 Starter templates + recovery snapshots (queue 40 pass 1 + pass 2)
- **Starter templates (pass 1 + 2):** Templates card has Desktop fight (AvA), Popup smash, Dialogue scene, Walk Cycle and Stickman Fight. Every starter replaces the current project after a two-click "Replace project?" confirmation. Walk Cycle (`js/app/38-starter-templates.js`) builds 8 frames at 12 FPS on a held sky/path backdrop with a rig Walker cycling the four built-in walk poses twice (feet planted on the path). Stickman Fight builds 16 frames at 12 FPS on a held rooftop-night backdrop with Fighter Blue and Fighter Red rigs exchanging guard, wind-up, punch, knockback, crouch and flying kick, plus an Impact FX layer on contact frames 4, 9 and 14. Starters reset stale captions/FX/audio/selection and expose `window.__starterTemplates` (`list`, `build(name)`, `walk()`, `stickFight()`). Both pack/unpack with poses and held backdrops intact.
- **Version history / recovery snapshots (pass 1 + 2):** Save project stores a recovery snapshot (last 10 kept). The Versions panel adds Snapshot now, per-item metadata (scene, time, frames, scenes, size, note), per-item delete, Clear all and a note field: select a row, type a description and click Save note (or press Enter); notes update both `fb.vmN` metadata and the snapshot payload. Recover first saves the current project as a labeled pre-recover safety snapshot so recovery can be undone by recovering that snapshot. Export selected downloads `flipbook-snapshot-vN.json` (`format: "flipbook-snapshots"`, project data + note); Import loads single- or multi-snapshot archives as fresh version numbers with notes preserved, and reports invalid JSON, non-archives or skipped entries. Listings use lightweight `fb.vmN` metadata keys with backward-compatible fallback for older `fb.vN` snapshots; imported snapshots take metadata from the archive, not the current project. Quota failures prune oldest snapshots and retry; if the new snapshot still cannot fit, pruned snapshots are restored and the error is reported. Snapshots remain browser-local localStorage only, not embedded in project JSON.
- **Limits:** no custom/user-saved template editor; starter frames are pre-posed keys rather than tweened tracks; snapshot archives are JSON files only (no cloud sync), and snapshots stay browser-local unless exported.

### 17.11 Keyboard shortcuts (queue 41 pass 1 + pass 2)
- **Shortcuts panel (pass 1 + 2):** Shortcuts button opens the map; all action shortcuts (play/prev/next/new/dup/onion/undo/redo/copy/paste/delete) and every tool shortcut (Vector through Beam, `tool:<id>` bindings persisted in `fb.shortcuts`) are rebindable by clicking the row and pressing a key or modifier combo; Esc cancels. Tool-rail `i` labels and titles update to the bound keys. Reset defaults restores all actions + tools.
- **Conflict warnings (pass 2):** `window.__shortcutConflicts()` detects duplicate key/ctrl/shift combinations across actions and tools; the panel shows a warning banner, marks affected rows, reports conflict counts after rebind/import and after reset none remain.
- **Profiles (pass 2):** Export downloads `flipbook-shortcuts.json` (`format:'flipbook-shortcuts'`, `version:1`, `actions`, `tools`, `shortcuts`, `overrides`). Import reads that file via the panel (or `window.__importShortcutProfile`), accepts valid action/tool bindings, skips invalid ones (reserved Escape, malformed keys), rejects invalid JSON/non-profiles/unsupported versions/only-invalid profiles, reports changed/skipped counts, and reapplies bindings + tool labels.
- **Limits:** no sequential multi-key chords (e.g. G then X), no named per-app/profile slots beyond one exported JSON file, and Escape stays reserved for cancelling a rebind.

### 17.12 Workspace layouts, tour, localization & accessibility (queue 42 pass 1 + pass 2)
- **Layout presets (pass 2):** `Workspace` top-bar button opens a panel with built-in presets (Default, Animation, Assets, FX / Publish, Canvas Focus) plus Save current (captures panel visibility, active phase tab and card open/closed state into `fb.layout.presets`), Apply, Delete (user presets only; built-ins refused), Reset to Default and Reset layout. Active preset is `fb.layout.active`; the last layout is restored on reload from `fb.layout.state` (panel visibility remains in `fb.layout.panelHidden`). API: `window.__workspaceLayouts` (`list`, `capture`, `apply`, `save`, `remove`, `reset`).
- **Guided tour (pass 2):** first-run tip has **Take tour** and the top bar has **Tour**; a 6-step dialog walks Canvas & stage, Tools, Layers, Timeline, Phase tabs and Help/layouts/shortcuts with a highlight ring, Back/Next/Skip and `fb.tour.done` persistence. API: `window.__tour` (`steps`, `start`, `next`, `prev`, `goto`, `stop`, `state`).
- **Localization (pass 2):** Workspace language selector switches core chrome labels (top-bar buttons, phase tabs), workspace/tour controls and tour step text between English and Español; stored in `fb.locale` and on `<html lang>`. API: `window.__i18n` (`available`, `getLocale`, `setLocale`, `t`, `strings`).
- **Accessibility (pass 2):** skip-to-canvas link, `:focus-visible` outlines, tool-rail aria-labels/titles, tablist/tab/tabpanel roles + `aria-controls`, status-bar `aria-live`, labelled landmarks, file-input labels. **Run accessibility check** (`window.__a11yAudit`) audits curated controls and landmarks, returning `{ok, checked, issues, passes}` and displaying the result in Workspace.
- **Limits:** layout presets store panel/phase/card open state only (not canvas zoom or panel widths); localization covers core chrome and tour only (manual/AI/panels remain English); accessibility check is a targeted label/landmark audit rather than a full WCAG audit; tour is a 6-step highlight walkthrough.

### 17.13 Runtime player model (queue 43 pass 2)
- **Safe actions:** `js/app/22-runtime-player.js` (`AvaRuntimePlayer`, version 2) validates declarative JSON actions against whitelist (`goto`, `gotoframe`, `gotoandplay`, `gotoandstop`, `play`, `stop`, `pause`, `label`, `gotolabel`, `nextframe`, `prevframe`, `setsymbolstate`, `symbolstate`, `setvariable`, `setvar`). Unknown types plus `eval`/script/javascript/function types and actions with `code`/`script`/`eval` fields are rejected; no `eval`/`new Function` is used. `validateAction(s)` / `sanitizeAction(s)` return clean actions + errors.
- **Frame actions + persistence:** frame `actions` arrays are added/set/removed via helpers, preserved by frame clone and by `pack`/`packAsync`/`unpack`, and sanitized by `AvaProjectSchema.prepare` (frame frames and symbol actions).
- **Labels + symbol states:** `createRuntimeState` builds `labelsByScene` from frame labels and seeds symbol states; canonical states are `idle`/`play`/`hover`/`down` (aliases map from running/over/up/hit in actions; direct legacy custom state labels remain accepted). `advanceSymbols` advances only `play` states modulo symbol frame count.
- **Player model:** `createPlayer(project,{loop,sceneIdx})` offers `seek/seekLabel/goToFrame/goToScene`, `play/stop/pause/toggle/step`, immediate `triggerAction`, `runFrameActions` (fires once per frame entry unless `force`, reports jump/stop), deterministic `tick(dtMs)` with FPS/speed/loop handling, symbol clocks, runtime variables/history and serializable `snapshot()`.
- **Limits:** model/API only in this pass; action editor UI is queue 44 and interactive HTML export wiring is queue 46; no async/wait actions.

### 17.14 Runtime action editor UI (queue 44 pass 2)
- **Where:** Motion phase -> **Runtime Actions** card (`js/app/40-action-editor.js`; markup in `index.html` / `Flipbook Studio.html`).
- **Safe command list:** type selector is built from `AvaRuntimePlayer.ACTION_TYPES` (Play, Stop, Pause, Go to frame/label, Go to and play/stop, Label jump, Next/Previous frame, Set symbol state, Set variable) with contextual target, symbol/state/frame and variable name/value inputs. There is no arbitrary script/JSON editor; invalid/unsafe values are rejected by `validateAction` before insertion.
- **Frame actions:** `+ Add action` appends the validated action to the current frame (`f.actions`); rows show a summary with Up/Down reorder and Remove; `Clear frame` removes all actions from the current frame. Edits are undoable via workspace history and persist through `pack`/`packAsync`/`unpack`.
- **Labels:** Current frame label edits/syncs `f.label` with the timeline label field and tags; label chips jump to labeled frames; labels populate target suggestions. Duplicate labels are reported by validation (first label wins in runtime label maps).
- **Validation / repair:** `Validate scene` checks all frame actions and duplicate labels, lists invalid entries and errors in the status line, and `Clean invalid` removes only invalid actions from the current scene.
- **Playback preview:** `Preview` builds a fresh `AvaRuntimePlayer.createPlayer` from live scenes/labels/actions and plays from the current frame (running current-frame actions immediately; a same-scene goto jump also runs the target frame's actions on entry, depth-limited to avoid goto loops), `Step` advances one frame and runs its actions, `Stop`/`Reset` control the preview. With `Drive timeline` enabled the editor canvas/frame highlight follows the runtime frame; the diagnostics line shows scene/frame/playing state, variables, symbol states and recent action log. Preview options: Loop.
- **API:** `window.__actionEditor` (`refresh`, `getFrameActions`, `addAction`, `removeAction`, `moveAction`, `clearFrameActions`, `setFrameLabel`, `duplicateLabels`, `validateScene`, `validateAll`, `sanitizeScene`, `previewPlay`, `previewStep`, `previewStop`, `previewReset`, `previewState`, `liveProjectSnapshot`).
- **Limits:** command-list UI only (no raw script/JSON action editor), per-action `scene` property is not exposed in the UI, preview drives the editor canvas only while runtime stays in the current scene, and interactive Export HTML runtime wiring remains queue 46.

### 17.15 Runtime components, preloader and JS API (queue 45 pass 2)
- **Where:** Motion phase -> **Components & Preloader** card (`js/app/41-components-preloader.js`; markup in `index.html` / `Flipbook Studio.html`). Uses `AvaRuntimePlayer` component/preloader/API helpers; no arbitrary JS/eval.
- **Components:** declarative per-scene `components` list with three types: **button** (id, label, x/y/w/h, optional on-click whitelisted action), **slider** (min/max/step/value, optional bound runtime variable and optional on-change action), and **draggable** (id, label, x/y/w/h, optional bounds `{minX,maxX,minY,maxY}`, optional on-release action). The form adds/updates components, list rows Edit/Remove, `Validate` checks all components, and `Clean invalid` removes only invalid entries. Unsafe fields (`code/script/eval/...`), unknown types, invalid action types and duplicate ids are rejected; numeric values are clamped and slider values snap to step. All edits are undoable via workspace history.
- **Interaction preview:** renders live controls for the current scene on the preview stage. Clicking a button runs its action; moving a slider updates its snapped value, bound variable (`runtime.variables[name]`) and on-change action; dragging a draggable clamps to bounds and release runs its action. The diagnostics line reports runtime playing state, frame, variables, component values/positions and recent events. Preview is backed by a fresh `AvaRuntimePlayer.createPlayer` and resets automatically when scene/components change.
- **Preloader:** project-level enabled/style (`bar`, `spinner`, `dots`, `text`, `none`), label, progress color, background color and minimum duration. `Apply preloader` saves normalized settings to `window.__preloaderSetting` and `project.preloader`; `Preview preloader` calls `AvaRuntimePlayer.preloadProjectAssets` with the live project's props/frames/audio/library assets, rendering progress in the overlay with monotonic callbacks and minimum display duration; `Reset` restores defaults.
- **Runtime JS API:** `AvaRuntimePlayer.createRuntimeAPI(runtimeState, timelineController)` returns play/pause/stop, goto(frame or label), nextFrame/prevFrame, getFrame, setVar/getVar/getVars, setSymbolState/getSymbolState, trigger(action), getComponents/getComponentState, clickComponent/setSlider/dragComponent/releaseComponent/interact, getState, getPreloader, on/off event subscriptions and help. The documented method list is shown in the card (`AvaRuntimePlayer.RUNTIME_API_DOC`). A ready instance bound to the interaction preview is exposed as `window.AvaRuntimePreviewAPI` and via `window.__componentsUI.getRuntimeAPI()`, and is cleared on preview reset.
- **Persistence:** scene `components` and project `preloader` round-trip through `pack`/`packAsync`/`unpack`; `AvaProjectSchema` normalizes/sanitizes them during prepare/finalize. `workspace undo` snapshots include current scene components and preloader setting.
- **API:** `window.__componentsUI` / `window.__componentsPreloader` (`refresh`, `getComponents`, `addComponent`, `updateComponent`, `saveComponent`, `removeComponent`, `clearComponents`, `validateComponents`, `sanitizeComponents`, `getPreloader`, `setPreloader`, `resetPreloader`, `previewPreloader`, `previewClick`, `previewSlider`, `previewDrag`, `previewRelease`, `previewInteract`, `previewReset`, `previewState`, `getRuntimeAPI`, `liveProjectSnapshot`, `liveAssetProject`, `runtimeApiHelp`).
- **Limits:** component controls are runtime/preview overlays only (not baked into canvas frames, raster exports or exported HTML yet; interactive export wiring remains queue 46); preloader is editor-preview only and not injected into exported HTML yet; basic built-in control widgets only (no custom skins/layout engine), JSON-safe variables only, no arbitrary scripts; queue 47 pointer/key input mapping remains separate.

### 17.16 Interactive HTML5 export bundle (queue 46 pass 2)
- **Where:** Export menu -> **Interactive HTML** (`#exinteractive`, `window.__exportInteractiveHTML`) in `js/app/08-frames-manual-boot.js`; pure builder in `js/app/42-interactive-export.js` (`window.AvaInteractiveExport`). The existing **Export HTML** standalone flattened playback is preserved unchanged.
- **Bundle contents:** a self-contained `.html` file containing the embedded player JS runtime, rendered frame image assets for every scene, optional per-scene rendered audio mix data URI, and sanitized project scene/symbol JSON (frame holds/labels/whitelisted actions, components, preloader, symbol metadata). No external script/asset files are required.
- **Sanitization:** `sanitizeInteractiveProject` strips raw layer canvases and editor-only data, validates frame actions through `AvaRuntimePlayer.sanitizeActions`, sanitizes components through `AvaRuntimePlayer.sanitizeComponents`, normalizes the preloader and reduces library entries to `{id,n,type,fps,frames}` metadata. `sanitizeAssets` accepts only `data:image/...;base64,` and `data:audio/...;base64,` URIs. Title text is HTML-escaped and inline JSON escapes `<`/`>`/`&`/line separators so project text cannot break out of the script tag. The builder and embedded runtime use no `eval`/`new Function`.
- **Exported page:** shows the project preloader (bar/spinner/dots/text/none, colors, label, percent, min duration) while assets load, then reveals the stage with Play/Pause, Stop, scene dropdown, frame scrubber and live component controls (button click, slider input, draggable pointer drag with optional bounds). Frame holds are respected, frame actions run on entry (including goto/gotoAndPlay/gotoAndStop chaining bounded in depth), runtime variables/symbol states update, and `window.AvaInteractive` reports `{ready, preloaderResult, project, assets, api}` once loaded.
- **Runtime JS API in the bundle:** `window.AvaRuntimeAPI` (alias `window.AvaInteractivePlayer`, also `window.AvaInteractive.api`) exposes play, pause, stop, goto(frame or label), gotoScene(index, frame?), nextFrame, prevFrame, getFrame, setVar/getVar/getVars, setSymbolState/getSymbolState, trigger (whitelisted actions only, unsafe rejected), getComponents/getComponentState, clickComponent/setSlider/dragComponent/releaseComponent/interact, getState, getPreloader, on/off and help (26 documented methods).
- **Editor flow:** `Interactive HTML` renders each scene's frames through the shared `AvaRender` contract (Alpha checkbox -> PNG else JPEG), includes scene audio mixes when available, builds the bundle and opens the save modal (`interactive-<scene>.html`). `window.__lastInteractiveExport` holds the last `{html, filename, project, sceneCount, frameCount, bytes}` result. Passing `{download:false}` returns the result without showing the modal.
- **Tests:** `scripts/test_interactive_html_export.js` (Node builder/sanitization) and `scripts/smoke_interactive_export_pass2.py` (editor export + real exported file loaded in Chrome, preloader, components, playback, API, page errors).
- **Limits:** exported visuals are pre-rendered flattened frame images (not live editable layer rendering; raw frame layer canvases are stripped from project JSON); bundles are self-contained (no external asset files); audio uses a single scene mix; preloader progress counts rendered frame image assets; pointer/key mapping beyond built-in component controls remains queue 47.

### 17.17 Input events (queue 47 pass 2)
- **Where:** Motion phase -> **Input Events** card (`js/app/43-input-events.js`; markup in `index.html` / `Flipbook Studio.html`; script loaded after `42-interactive-export.js`). Runtime validation/dispatch helpers live in `js/app/22-runtime-player.js`. No arbitrary JS/`eval`/`new Function`.
- **Trigger model:** per-scene `scene.inputs` array of declarative JSON triggers `{id, kind:'pointer'|'key', event, target, key, enabled, action}`. Pointer events: click, dblclick, pointerdown, pointerup, pointermove, pointerenter, pointerleave, contextmenu with optional target id (default `stage`, wildcard when stage). Key events: keydown/keyup with canonical key names/aliases (`space`, `enter`, `escape`, `arrowleft`, `f1`–`f12`, letters/digits) and normalized modifier combos (`control+shift+k`, `meta+enter`). Actions are validated through the existing whitelist (`play`, `stop`, `pause`, `goto`/`gotoframe`/`gotoandplay`/`gotoandstop`, `label`/`gotolabel`, `nextframe`, `prevframe`, `setsymbolstate`, `setvariable`); unsafe fields (`code`, `script`, `eval`, `onclick`, `onkeydown`, `listener`, ...), unsafe types, unknown events/keys and duplicate ids are rejected, and definitions are capped at 200 per scene.
- **Runtime helpers:** `validateInputTrigger`, `sanitizeInputTriggers`, `compileInputTriggers` (pointer/keydown/keyup maps), `normalizeKeyName`, `keyComboFromSpec`, `handlePointerEvent`, `handleKeyEvent`, `handleInputEvent`, `handleRuntimeInput`, `getSceneInputTriggers`. `handlePointerEvent(eventMap, eventType, targetId, context)` and `handleKeyEvent(keyMap, keyName, context)` keep legacy event-map compatibility while also accepting trigger arrays/compiled maps; every dispatched action goes through `executeAction` validation and handled events are recorded in `runtime.inputLog`. `createRuntimeState` tracks `inputsByScene`/`inputs`/`inputLog` and scene switching refreshes `runtime.inputs`; `createRuntimeAPI` adds `triggerInput(kindOrSpec, event, targetOrKey)`, `getInputLog()`, `getInputTriggers()`, `on('input'|'action')` dispatch and state snapshot fields (`inputs`, `inputLog`).
- **Editor UI:** kind/event/id/enabled/target or key fields plus a whitelisted action selector with contextual target/symbol/variable inputs. `Add trigger`/`Update trigger` validates and writes `scene.inputs`; rows show summaries with Edit/Remove; `Validate` lists invalid entries and `Clean invalid` removes only invalid triggers. All edits use workspace undo history (`__wsBefore`/`__wsCommit`) and persist through `pack`/`packAsync`/`unpack`, `AvaProjectSchema` normalization/finalize and workspace snapshots. Trigger preview creates a fresh runtime player/API for the live scene and dispatches pointer or key specs through it, reporting variables/input log.
- **Interactive export:** `42-interactive-export.js` sanitizes and includes `scene.inputs` in project JSON; the embedded runtime compiles triggers per scene, wires real DOM pointer listeners on the stage/component controls plus document keydown/keyup listeners (ignoring form fields), and adds `triggerInput`, `getInputLog`, `getInputTriggers`, `input` events and state snapshot fields to `window.AvaRuntimeAPI`. `08-frames-manual-boot.js` passes current scene inputs into the export project.
- **Tests:** `scripts/test_runtime_inputs.js` (legacy maps, key normalization, validation/rejection, sanitization, compile, pointer/key/combo dispatch, API/log/events, no eval/new Function) and `scripts/smoke_input_events_pass2.py` (editor card CRUD/update/validation/clean/undo/preview/persistence/schema sanitization/export + exported file real DOM pointer/key behavior).
- **Limits:** declarative whitelisted actions only (no scripts), no touch gesture recognition beyond pointer events, no key-code layout remapping, no trigger guards/sequences/macros, `pointermove` in exported pages is throttled, and editor preview uses synthetic dispatch rather than capturing global OS hotkeys.

### 17.18 Pose Capture QA/polish (queue 48 pass 2)
- **Where:** Rig panel -> **Capture Pose (AI)** modal (`js/app/18-pose-capture.js`), with pure helpers in new `js/app/44-pose-capture-qa.js` (`window.AvaPoseCaptureQA`; loaded before the capture script). Keep lazy behavior: no MediaPipe/model request until **Load AI**; processing stays on-device.
- **Mapping:** 33 landmarks -> 14 rig joints in `QA.mapLandmarksToPose`, returning `{pose, metrics}` (confidence, good/missing joints, warnings, held count, scale/mirror). Core neck/hip loss rejects the frame; occluded limbs hold the previous mapped joint and add a low-confidence warning; ankle falls back to heel/toe points; collapsed/degenerate poses are rejected (fixes the old undefined `poseLooksCollapsed` runtime error). Mirror, smoothing and confidence controls feed the mapping.
- **Framing:** `QA.fitPoseToStage` supports presets Full body (62% stage height), Upper body, Head & shoulders, Recenter, anchors Center/Feet/Top/Left/Right, and Scale % with optional offsets; **Apply fit / recenter** updates the preview/base pose and reports preset/anchor/scale.
- **Deterministic sampling:** `QA.buildSamplePlan` computes range start/end, frame step (`effectiveFps = fps/step`), max duration (clamped to 20 s), sample guardrail (300) and warnings for video/uploaded clips; live **Plan** estimate shows sample count/fps/step/range/warnings. Video recording seeks exact per-plan timestamps; preview seek clamps to duration and refreshes the pose preview when the landmarker is loaded.
- **Assets & QA:** AI assets selector **Auto (CDN -> local)** / **Local vendor only (offline)** / **CDN only** uses bundled `js/vendor/mediapipe/` files for offline runs; QA panel runs runtime checks (lazy, offline assets, protocol/secure context, source, confidence, plan warnings) plus a persistent manual real-device checklist. **Key every sample** off now keys only the final sample. Apply and recorded captures commit workspace undo history with labels like `AI pose capture (4 keys, 10 fps, video)` and `AI pose apply (frame 3)` so Undo restores prior rig keyframes.
- **Tests:** `scripts/test_pose_capture_qa.js` (14/14 Node: mapping/mirror/occlusion/fallback/collapse, framing, plan guardrails, asset modes, QA checklist, labels/progress/seek), `scripts/smoke_pose_capture_pass2.py` (22/22 Playwright: lazy modal/controls, QA panel, offline asset mode, injected landmarks, fit presets/anchors, Apply, sample recording/undo/labels, auto-key off, seek guard, no page errors).
- **Limits:** real Android/Chrome devices still need the manual real-device checklist (camera permission, long takes, low light, orientation/FPS/memory); mapping tuning uses synthetic landmark tests, not a labelled real-clip dataset; MediaPipe model load needs network (CDN) or an http/localhost local server (bundled files); no background removal in this slice.

### 17.19 Import extras pass 3 (queue 51)
- **Where:** Top-bar **Import file** (`index.html` / `Flipbook Studio.html`, input accepts `.psd,.psb,.ai,.eps,.pdf,.mp3,.wav,.ogg,.m4a,.aac,.flac,.mp4,.webm,.mov,.avi,.mkv,.ttf,.otf,.woff,.woff2,.png,.jpg,.jpeg,.webp,.svg`) wired by `js/app/25-import-extras.js` (`window.AvaImportExtras` v2, Node export); video routing hook `__poseCapture.loadVideoFile` in `js/app/18-pose-capture.js`.
- **PSD/PSB decoder:** `parsePSDHeader`, `decodePackBits`, `parsePSD` read the 8BPS header (PSD v1 and PSB v2 with 8-byte section/layer-info/channel lengths and 4-byte PSB RLE row tables), image resources, layer records (bounds, opacity, visibility/clipping flags, blend mapping, clipping value, mask info block, Pascal + `luni` Unicode names, smart-object/adjustment block detection), and raw (`0`) / RLE PackBits (`1`) channels at **8, 16 and 32-bit float** depths; 16-bit and 32-bit samples are downsampled to 8-bit. Colour modes: **RGB, grayscale, CMYK and Lab** (Lab -> D50 XYZ -> sRGB conversion). Layer masks (`-2` channel, matching bounds) multiply alpha; clipping groups (`clipping != 0`) take alpha/coverage from the nearest non-clipped base layer below with bounds mapping; hidden layers are skipped; merged composite raw/RLE is decoded as fallback. Non-pixel adjustment/fill layers and smart-object linked sources add explicit warnings (not silently faked). `renderPSDLayers` converts channels to PNG canvases; `importLayeredFile` returns `{width,height,layers,psd,textObjects,vectorPaths,warning}` and falls back to a labelled preview only when no pixels can be decoded.
- **AI/EPS/PDF parser:** `parseAIOrPDFText` tokenizes literal strings (escape/octal handling), hex strings (UTF-16BE BOM), `Tj`/`TJ`/`'`/`"`, `Tf` font/size, `Td`/`TD`/`Tm`/`BT` positions, image `Do`/`BI` counts, `/Title`/`/MediaBox`, and extracts **vector paths** from `m/l/c/v/y/re/h` geometry with `S/s/f/F/f*/B/B*/b/b*` paint ops, fill/stroke colors (`rg/RG/g/G/k/K`), line width (`w`) and `q/Q` state stack; cubic curves are flattened into editable polyline points. `parseToUnicodeCMap` parses PDF `bfchar`/`bfrange` maps; `extractPDFText` inflates `/FlateDecode` streams (bounded 80 streams / 8 MB), strips compressed bodies, collects ToUnicode CMaps from inflated streams and maps text strings to Unicode. Imported text becomes positioned scene text objects; vector paths become editable vector shapes (fill/stroke/closed/color/width) on the new layer, with a rendered preview canvas.
- **Scene/library integration:** PSD/PSB/AI layers are appended as timeline layers with per-frame canvases, document-fit placement, opacity/blend/visibility; AI/EPS `vectorSource` layers attach converted shapes to `frames[cur.f].v[layerIdx]` (vector engine draws them, raster preview blanked to avoid double draw). Audio adds an FX clip + audio asset library entry (`__audioLibAuto`) with decoded duration/size warning; video opens Pose Capture; fonts load glyph loader + `txtFont`; images become serializable canvas props. Unsupported layered extensions raise a clear error.
- **Solutions for remaining non-pixel limits:** PSD adjustment/fill layers contain no raster pixels and linked smart-object sources live outside the file: flatten those layers (or rasterize/copy merged pixels) in Photoshop before import; masks with offset rectangles are reported and can be applied/cropped in Photoshop first; embedded PDF font programs are not installed as editor fonts, but ToUnicode maps decode their text (and standalone `.ttf/.otf/.woff` can be imported via the same Import file picker).
- **Tests:** `scripts/test_import_extras.js` (14/14 Node: exports, header validation, PackBits, synthetic raw+RLE+hidden+Unicode PSD, RLE composite/truncated, rich AI/EPS tokens/positions/fonts/counters, PSB v2 16-bit layer+composite, 32-bit float, CMYK+Lab conversions, mask alpha + clipping groups, ToUnicode CMap parser/mapping, PDF vector path fills/strokes/colors/widths/cubic flatten, FlateDecode PDF, compressed ToUnicode PDF), `scripts/smoke_import_extras.py` 6/6, `scripts/smoke_import_extras_pass2.py` 25/25 (real PSD decode/pixels, scene layers/canvas/opacity/blend, PDF text, AI/EPS metadata, PSB16 pixel decode, EPS editable vector shapes, ToUnicode PDF text, audio library clip, Pose Capture video routing, image prop, unsupported error, no page errors).
- **Limits:** still no real-world Photoshop/Illustrator corpus (synthetic fixtures only); PSD adjustment/fill layers are skipped with warnings (no pixel data), smart objects only use embedded pixel previews (linked sources unresolved), masks with offset bounds are ignored with warning, and PSB layer-record bounds remain 32-bit; caps 12000 px dimension / 16M pixels per layer / 200 layers, composite inflate/stream caps; AI/EPS vector paths are flattened polylines (no gradient/pattern fills, clipping paths, text-as-outlines, or group hierarchy); PDF embedded font programs are not installed (ToUnicode text mapping only); imported PSD/AI layers are baked per-frame rasters + editable vector shapes (not live linked artwork); advanced DAW editing stays in the audio mix engine.

### 17.20 Performance pass (queue 53 pass 2)
- **Where:** new pure UMD module `js/app/45-performance.js` (`window.AvaPerf` v1, Node export), loaded before `01-state-render-timeline.js`; integration in `js/app/01-state-render-timeline.js` (thumbnail cache/dirty tracker/render metrics); CSS hooks in `css/app.css`; benchmark scripts updated (`scripts/benchmark_load.py`, `scripts/benchmark_midrange_android.py`).
- **Device profile / mobile ergonomics:** `AvaPerf.profileDevice(env)` computes tier `low` (Save-Data, ≤2 cores or ≤2 GB memory), `mid`, or `high` (non-touch, ≥8 cores & ≥8 GB), with touch/compact/reduced-motion flags and adaptive limits: thumbnail batch budget 3/7/10 ms, cache entries 24/60/120, cache pixel budget 1.2M/4M/8M, dirty-rect cap 4/8/12. Browser wiring tags `<html>` with `perf-tier-*`, `perf-touch`, `perf-compact`, `perf-reduced-motion`, refreshes compact/tier on resize, and CSS disables animations/transitions under `prefers-reduced-motion`.
- **Thumbnail cache & invalidation:** `AvaPerf.createThumbCache({maxEntries,maxPixels})` is an LRU snapshot cache with signature check + pixel budget eviction. `thumb(i)` composes into an offscreen snapshot canvas only on miss, caches it (signature includes W/H, bg, frame hold, layer visibility/opacity/blend/fx) and blits cached snapshots on hit; `markThumb(i)` invalidates exactly that frame, `markAllThumbs()` clears all, and cache stats/control are exposed via `window.__thumbCacheStats()`, `__thumbCacheInvalidate(i)`, `__thumbCacheResetStats()`. Thumbnail paint queues flush in profile-budget slices, pause while `document.visibilityState === 'hidden'` and resume on visibility change.
- **Dirty-rect foundation:** `AvaPerf.normalizeRect/unionRect/intersectRect/rectsOverlap/rectArea` and `createDirtyTracker(width,height,{maxRects})` coalesce overlapping/adjacent dirty rects, clamp to canvas, promote to full when rect count or coverage (≥85%) grows too large, and `consume()` returns dirty rects for a redraw pass. Browser exposes `window.__perfDirty`; thumbnails mark their display rect on cache misses as a consumer. Main stage composition still uses full-frame compose (safe path), with the tracker ready for future partial overlay/stage redraws.
- **Metrics/benchmarks:** `AvaPerf.createMetrics()` tracks render count/avg/p95/last, thumbnail count/hits/misses/hit-rate and timing; `AvaPerf.benchmark(fn, n)` returns iterations/total/avg/min/max/p95. Browser exposes `window.__perfMetrics`, `window.__perfReport()` (profile + metrics + thumb cache + dirty stats + JS heap when available), `window.__perfBenchmarkRender(n)`, `window.__perfReset()`. `benchmark_load.py` includes `perf` in its report; `benchmark_midrange_android.py` resets metrics before its frame loop and computes `perf` + a 7-iteration render benchmark.
- **Tests:** `scripts/test_performance.js` (10/10 Node: exports, rect helpers, coalescing/clamping/full fallback, cache hit/LRU/signature/pixel budget/invalidation, profile tiers/flags, metrics, benchmark) and new `scripts/smoke_performance_pass2.py` (15/15 Playwright: module/profile classes, render timing, thumbnail miss→put→hit→markThumb invalidation, dirty coalescing, perf report, benchmark helper, stage pixels, mobile/touch compact profile, no page errors).
- **Limits:** main stage still does full-frame recomposition (dirty-rect tracker is wired/instrumented for thumbnails and exposed for future partial stage draws; not yet a partial stage renderer); GPU/canvas tuning beyond offscreen thumbnail snapshots is not implemented; physical mid-range Android device run remains manual (existing script is a throttled proxy); OffscreenCanvas/worker composition not used.

### 17.21 Large-project memory handling (queue 54 pass 2)
- **Where:** new pure UMD module `js/app/46-memory-guard.js` (`window.AvaMemoryGuard` v1, Node export), loaded after `45-performance.js`; bounded audio decode cache wiring in `js/app/02-project-audio-export.js`; tests `scripts/test_memory_guard.js` and `scripts/smoke_memory_guard_pass2.py`.
- **Estimation:** `AvaMemoryGuard.estimateProjectMemory(input, opts)` walks live state or packed project JSON cycle-safely (shared refs counted once; non-canvas DOM skipped; node cap with `stats.truncated`) and buckets memory into canvases (`w*h*4`), image data URLs (decoded base64 bytes), audio, fonts, buffers (`ArrayBuffer`/views) and other long strings. `dataUrlBytes`, `canvasBytes`, `formatBytes` are exposed helpers; resulting estimate includes totals, buckets, stats, formatted size and optional budget flags (`budgetBytes`, `usagePct`, `overBudget`, `nearBudget`).
- **Budgets and plans:** `budgetForProfile(profile, env)` derives tier budgets from the device profile (`low` 150 MB / 24 MB audio, `mid` 300 MB / 48 MB, 400 MB / 64 MB on 6 GB+ devices, `high` 600 MB / 96 MB) with warn thresholds, thumbnail pixel caps, audio cache entries and frame warning caps. `planMemoryActions(estimate, budget)` returns targeted advice (compress images/audio, reduce canvas/frame pixels, subset fonts, release caches, split project) with severities when over/near budget. `BENCHMARK_TARGETS` and `evaluateBenchmarkTargets(result, targets)` score large-project benchmarks (`renderAvgMs`, `renderP95Ms`, `thumbHitRate`, `openMs`, `projectMB`).
- **Caches and lazy decoding:** `createByteCache({maxBytes,maxEntries,costOf,onEvict})` is a byte-budget LRU with eviction/invalidation/clear stats, hit rate and oversized-value rejection. `createLazyDecoder({decode,cache,maxBytes,maxEntries})` dedupes concurrent in-flight decodes, caches resolved values within the byte budget, tracks decodes/joins/cache hits/errors and clears safely. `02-project-audio-export.js` now caches decoded `AudioBuffer`s in a bounded cache sized from `window.__memoryBudget` and exposes `__audioDecodeCacheStats`, `__audioDecodeCacheClear` and `__audioDecodeCacheTrim(ratio)`.
- **Browser wiring:** `window.__memoryBudget` (profile budget), `window.__memoryLiveState()`, `window.__memoryEstimate(target)`, `window.__memoryReport(target)` (estimate + budget + plan + profile + JS heap + thumb/audio cache stats) and `window.__memoryGuardApply({force,keepRatio})` (invalidates thumbnail cache and trims audio decode cache; emits a warning flash when compress/reduce actions are present).
- **Tests:** `scripts/test_memory_guard.js` (11/11 Node: exports/targets, size helpers, bucket estimation with shared refs/cycles, budget flags/node cap, profile budgets, action plans, benchmark evaluation, byte cache LRU/stats, lazy decoder dedupe/cache/errors, format units) and `scripts/smoke_memory_guard_pass2.py` (13/13 Playwright: module load, budget/report/apply/cache hooks, live estimate buckets, synthetic estimate/plan/targets, bounded audio decode cache hit, lazy decoder dedupe, safe cache trim, no page errors).
- **Limits:** estimates are heuristics over JS heap/data URLs (not browser-exact memory); cache trimming is on-demand via `__memoryGuardApply` (no automatic pressure threshold trigger beyond plan actions); only thumbnail and audio decode caches are wired to bounded policy so far; benchmark targets are thresholds for external scripts, not an in-app physical-device benchmark runner.

### 17.22 Plugin/extension hooks + command registry (queue 55 pass 2)
- **Where:** new UMD module `js/app/47-plugin-registry.js` (`window.AvaPlugins` / `window.AvaCommandRegistry` v1, Node export), loaded after the studio scripts; side panel `Extensions & Macros` built by the module; tests `scripts/test_plugin_registry.js` and `scripts/smoke_plugin_registry_pass2.py`.
- **Command registry:** `registerCommand(id, def, opts)` accepts a handler function or declarative `macro` steps, parameter schemas (`number`, `string`, `boolean`, `json`, `enum` with `required`, `default`, `min`, `max`, bounded string/JSON arrays), titles/categories/keywords, aliases and `override`. `unregisterCommand`, `hasCommand`, `resolveCommandId`, `getCommand`, `listCommands({category,source,pluginId})`, `dispatch(id,args,{dryRun})`, `getStats`/`resetStats`, and `on`/`off` events (`ava:command-registered`, `ava:command-unregistered`, `ava:macro-registered`, `ava:macro-unregistered`, `ava:macro-run-start`, `ava:macro-run-end`, `ava:preset-registered`, `ava:preset-unregistered`, `ava:plugin-registered`, `ava:plugin-unregistered`) cover extension discovery and management. Invalid ids/aliases, duplicate commands, unsafe fields, non-finite numbers and wrong argument types return structured `{ok:false,error}` results.
- **Macros (JSFL-like safe actions):** `normalizeMacro`/`parseMacro`/`serializeMacro` implement `format:"flipbook-macro"` JSON with steps `{action:"command",command,args}`, `{action:"wait",ms}` and `{action:"repeat",count,steps}` (`{{param}}` substitution for parameterised commands). Legacy `{action,payload}` actions from `AvaMacroSuite` are accepted. Caps: 200 expanded steps, repeat nesting depth 2, repeat count 50, wait 10 s per step / 30 s total; no `eval` or `new Function` in the JSON macro/plugin path. `registerMacro`/`unregisterMacro`/`listMacros`/`getMacro` plus `runMacro(nameOrSteps,{dryRun,stopOnError})` execute sequentially with per-step results/errors. `window.__runMacro` is the global entry point; legacy `window.AvaMacroSuite` recording writes to the registry automatically via `onDispatch` and `play()` now drives `window.__dispatchCommand`.
- **Plugins:** `registerPlugin(manifest)` accepts declarative JSON (`format:"flipbook-plugin"`, `formatVersion:1`, `id`, `name`, `version`, `description`, `author`, `commands` with params + macro, `macros`, `componentPresets`). Short command ids are namespaced under the plugin id; multiple parts register atomically and roll back on any error. `unregisterPlugin`, `listPlugins`, `exportPlugin`/`exportPluginJSON`, `importPluginJSON` round-trip declarative manifests; runtime function handler commands are supported in-process but never serialized/exported, so imported JSON never carries executable code. `exportState` persists plugins, user macros and user presets to browser `localStorage` (`fb.plugins.v1`) and reloads them at startup. This extension state is browser-local and separate from `.flipbook.json` project files.
- **Reusable components:** `registerComponentPreset`/`unregisterComponentPreset`/`listComponentPresets`/`instantiateComponent` store validated data templates using the runtime player's `validateComponent` rules. Built-ins: Play/Stop/Next buttons, value slider and draggable target. `components.addPreset` (and `components.add`) validate and add a component to the current scene through the components UI, so newly added components save/load with the project as normal `scene.components`.
- **Built-in commands + UI:** `studio.playPause`, `studio.stop`, `studio.prevFrame`, `studio.nextFrame`, `studio.newFrame`, `studio.duplicateFrame`, `studio.deleteFrame`, `studio.addLayer`, `studio.deleteLayer`, `studio.layerUp`, `studio.layerDown`, `studio.gotoFrame({frame})`, `studio.setTool({tool})`, `studio.setFps({fps})`, `studio.flash({message})`, `studio.save`, `studio.render`, `studio.undo`, `studio.redo`, plus `components.addPreset`/`components.add`. The Side panel `Extensions & Macros` section offers command picker + JSON args + Run/Refresh/Copy API help/Sample plugin JSON, reusable component preset picker + Add preset to scene, macro Record/Stop & Save/Run/Delete/Export, and plugin/macro JSON register + export saved state. The existing Commands / JS runner remains a separate developer tool (it can run raw JS; imported JSON macros/plugins cannot).
- **Tests:** `node scripts/test_plugin_registry.js` (30 assertions) and `scripts/smoke_plugin_registry_pass2.py` (19 checks: module/builtins/panel, command validation/alias/dry-run, studio frame commands, macro dry-run/wait clamp/repeat/errors, `AvaMacroSuite` bridge, preset add, panel preset add, UI plugin registration/execution/export, unsafe rollback, UI command run, macro export/re-import, localStorage reload persistence, unregister cleanup, no page errors).
- **Limits:** declarative macros/plugins cannot call arbitrary JavaScript (handlers are runtime-only); macro waits/repeats are sequential and capped (no branching/loops over data); extension registrations/macros/presets live in browser localStorage, not inside project files (only resulting scene components are saved in the project); no plugin dependency resolution or remote marketplace.

### 17.23 PWA/desktop packaging + shell (queue 56 pass 2)
- **Where:** new UMD module `js/app/48-pwa-shell.js` (`window.AvaShell` v1; pure helpers + Node export), shared cache policy `js/shell-cache-policy.js`, root `sw.js`, `manifest.webmanifest`, generated icons under `assets/icons/`; optional Electron wrapper in `desktop/electron/` staged by `scripts/stage_desktop.js`; decision in `docs/DESKTOP_SHELL_DECISION.md`. Loaded in both HTML entry files (`shell-cache-policy.js?v=shell1` then `48-pwa-shell.js?v=shell1`) with `<link rel="manifest" href="./manifest.webmanifest">` and apple-touch-icon.
- **PWA install + service worker:** manifest `display: standalone`, window-controls-overlay override, 192/512 + maskable icons, shortcuts (`?shellAction=new|open|workspace`), and `.flipbook.json` (`.json`) `file_handlers`. `sw.js` imports the shared policy, precaches the app shell discovered from `index.html` (all `src`/`href` local assets + core icons/CSS/policy/module), uses cache `flipbook-shell-v1.0.0`, handles navigations network-first with cached shell fallback, static assets stale-while-revalidate with a bounded runtime cache, and leaves API, non-GET, cross-origin, range and `sw.js` requests network-only. Messages: `SKIP_WAITING`, `CACHE_STATUS`, `CACHE_URLS`, `CLEAR_CACHE`. `AvaShell` captures `beforeinstallprompt`/`appinstalled`, registers `./sw.js` only on secure http(s) (HTTPS or localhost), watches updates (`Reload for update`), and exposes `__shellStatus()`, `__shellInstall()`, `__shellPrepareOffline()`, `__shellCacheStatus()`, `__shellApplyUpdate()`. On `file://` it reports the limitation cleanly and leaves the app local-only without a worker.
- **Launch/file association:** `launchQueue.setConsumer` reads files from PWA file handlers and opens them through the normal project loader (`window.__openProjectFile` exposed from `02-project-audio-export.js`). `?shellAction=new|open|workspace` shortcuts are consumed once and stripped from the URL. Electron's preload exposes only `__desktopShell.isDesktop/platform/onOpenProject`; the shell detects desktop mode and opens forwarded project text.
- **Multi-document workspace:** separate IndexedDB `flipbook-shell` stores `docs` and `backups`. Side panel **App, Workspace & Recovery** offers document select, Save current, Save copy, New doc (keeps outgoing project as a document first, then creates a blank active document), Open (auto-saves dirty current edits first), Delete, and a document selector showing active badge/time/frames/scenes/size. Dirty active docs auto-sync every ~15 s and on tab hide. APIs: `__shellWorkspace`, `__shellSaveDoc`, `__shellNewDoc`, `__shellSwitchDoc`, `__shellDeleteDoc`. Workspace archive export/import uses format `flipbook-workspace` v1 (`docs` + `backups` + `currentId`; validated before writes, renames id/name collisions, cap 40 docs): `__shellExportWorkspace`, `__shellImportWorkspace`; the panel exports a JSON download and imports through a hidden file input.
- **Automatic backup + crash recovery:** `backupNow` snapshots the packed project to IndexedDB with note/time/frame metadata, prunes to newest 3 (`MAX_BACKUPS`), and runs automatically about every 30 s while autosave reports dirty edits (plus manual Backup now). Restore backup reloads the selected snapshot. A localStorage marker `fb.shell.session.v1` is updated by the 15 s tick (`clean = !dirty`) and marked clean on `pagehide`/`beforeunload`; if the prior marker was left `clean:false` (crash/kill), the next launch reports `crashed:true` in `__shellRecoveryInfo()` and the panel line. Existing IndexedDB autosave and Versions snapshots remain independent. APIs: `__shellBackupNow`, `__shellBackups`, `__shellRestoreBackup`, `__shellRecoveryInfo`, `__shellAutoTick`, `__shellRefresh`.
- **Desktop shell decision:** ship PWA first; optional **Electron** wrapper for the first native release (reuses Chromium/offline file app, no Rust toolchain, small bridge, native `.flipbook.json` association and multi-window). Tauri remains a future size-oriented option; the web bridge is wrapper-agnostic. Electron `main.cjs` enforces single-instance, forwards argv/`open-file`/second-instance files, provides File > New Window / Open Project, denies remote navigation, contextIsolation + sandbox + no nodeIntegration; `package.json` contains electron-builder `fileAssociations` for `flipbook.json`. `scripts/stage_desktop.js` copies runtime web assets into gitignored `desktop/electron/web/`. Installers are not built/signed in this environment.
- **Tests:** `node scripts/test_pwa_shell.js` (13 assertions: module/API, display modes, manifest + real PNG dimensions + file handlers, invalid manifest, HTML includes, SW precache/policy, cache request classification, naming/summaries, doc/backup/workspace validation, pruning/sorting, crash session detection, Electron files/config, browser hook integration, no eval/new Function). `python scripts/smoke_pwa_shell_pass2.py` (28 checks over a localhost HTTP server: manifest fetch, shell/panel/hooks, real service worker registration/precache, offline reload, document save/update/copy/new/switch/delete, panel Save copy/Open, backup prune/restore/UI, workspace export/import/rejections, unclean marker crash reporting on a second page, no page errors; plus file:// local fallback workflow, offline/install guidance, workspace persistence, simulated preload bridge opening forwarded project text, no errors).
- **Limits:** install prompt is browser-controlled (guidance fallback elsewhere); service worker/offline cache need HTTPS or localhost; workspace docs/backups are browser-origin IndexedDB localStorage, not part of `.flipbook.json` (export workspace or save project files for portability; clearing site data removes them); session crash marker is best-effort and not multi-tab coordinated; workspace archives cap at 40 docs/3 backups per target; Electron runtime/installers, signing, notarization, auto-update and OS association registration are unverified manual packaging steps.

### 17.24 Test/manual closure and coverage audit (queue 57 pass 1)
- **Where:** `scripts/closure_audit.js` (Node, dependency-free; `--run-node`, `--write-report`), generated `docs/QUEUE57_CLOSURE_REPORT.md`, and `scripts/smoke_closure_manual_ai.py`. Manual version `2026-12-29.208`; AI KB entry added; plan queue 57 marked PASS with a Post-57 residual-limits backlog.
- **What the closure audit verifies:** 29 feature areas (project schema, render contract, symbols, timeline, vectors, rigging, text, filters, camera/2.5D, audio, palette, transform/onion, templates/autosave/versions, shortcuts, workspace UX, runtime/export/input, pose capture/background removal, export extras, import extras/Flash adapter, production workflows, performance, memory, plugins, PWA/desktop, AI/Director/procedural closure, and baseline workflows) are each mapped to existing modules, exact `USER_MANUAL_SECTIONS` markers, AI KB/master keywords where expected, Node tests and Playwright/Python tests. It also checks that every active `js/app` module is loaded by `index.html` (the single dormant legacy file `34-pipeline-nav.js` is reported separately), every manifest icon exists, every `scripts/test_*.js`, `scripts/test_*.py` and `scripts/smoke_*.py` script is mapped, and the closure docs/version markers are present. The generated report contains the feature matrix, Definition checklist and residual backlog.
- **Closure smoke (`smoke_closure_manual_ai.py`, 7 checks):** Manual opens at version `2026-12-29.208` with 322 items and searches the queue 57 section; the AI panel answers a PWA/workspace/offline/desktop-shell question through its local fallback using the refreshed KB; Director Coach loads the offline sample plan (steps/status/progress/scene score); a minimal procedural scene-script JSON opens through the project loader as a read-only preview with `#viralDock` and print-speed strip, and New clears the procedural guard and hides the dock; no page errors.
- **Definition of top-level / Animate-class checklist, verified item by item (honest result):** `[x]` interactive HTML5 runtime/export with safe declarative scripts/components and input events (scoped); `[x]` SVG/GIF/alpha-video/interactive exports and PSD/AI/SVG imports tested (scoped, not full Adobe fidelity); `[x]` manual and test suite cover every shipped feature in grouped form with no unsupported parity claims; `[~]` vector lossless editing/booleans, symbols/live nested timelines, full timeline tweens/editable paths, general skeletal/mesh rigging, full text/camera/3D/filter parity, full audio sync/alignment and native/benchmark workflows remain partial with limits in the plan backlog. **3 verified (scoped), 7 partial, 0 full-parity claims** — the roadmap is closed as a work queue, not as an Animate parity claim.
- **Residual limits after closure:** partial queue items 11, 13, 14, 15-20, 22-33, 35-36, 50, 53 remain tracked group-by-group in `docs/ANIMATE_PARITY_NEXT_PLAN.md` (Post-57 residual-limits backlog) and `docs/QUEUE57_CLOSURE_REPORT.md`; queue 14 pass 2 now has dedicated Node/Playwright sync-mode coverage and shared preview/offline scheduling, but remains partial for single-clip Stop-marker semantics, keyed sound layers and DAW-style scrub/per-clip editing. Out-of-repo/uncertain items: physical mid-range Android benchmark, Electron installers/signing/notarization/auto-update/OS association registration, live online AI calls, real camera/mic/MediaPipe device flows. Automated coverage is grouped (not exhaustive UI permutations); external paths are offline/mocked.
- **Closure verification:** `npm run check`; all 20 Node `test_*.js` scripts; all 12 Python `test_*.py` scripts; all 43 `smoke_*.py` Playwright smokes (the two HTTP performance tests run against a local server on port 8123 during the closure run); `node scripts/closure_audit.js --run-node`.

### 17.24a Motion editor curve completion (queue 11 pass 14)
- **Where:** `js/app/15-timeline-engine.js` (`setLayerKeyMode`, key `mode` in `sortedKeys`/sampling/`setLayerKey`, `meGraphMode` Speed graph, `mePropPreset`/`meCurveCopy`/`meCurvePaste`, `window.__motionGraphInfo`), Motion editor controls in `index.html`/`Flipbook Studio.html`. Manual `2026-12-29.209`.
- **Behavior:** Key interpolation modes: `auto` (existing ease/span behavior), `linear` (forces linear interpolation for the outgoing segment, ignoring ease and per-property curves), `hold` (keeps the key value until the next key). Mode applies in both explicit-span and implicit-interpolation sampling, survives `setLayerKey` rewrites and pack/unpack, and is cleared when an ease is set. Curve presets apply to the selected property only (`propEase[prop]`) with Copy/Paste prop curve between properties; speed graph plots display-unit change per frame and is read-only.
- **Tests:** `node scripts/test_timeline_engine.js` (key modes with implicit/explicit spans, ease override, prop curve, setLayerKey preservation, setLayerEase reset), `python scripts/smoke_motion_curves.py` (13 checks: controls, key mode linear/hold/auto sampling, per-property preset/copy/paste/clear, speed graph read-only, pack/unpack round-trip, no page errors).

### 17.24b Motion tween objects, guide motion paths and path segment eases (queue 13)
- **Where:** `js/app/15-timeline-engine.js` (`cleanTweenConfig` `guideLayer`, `tweenPathFromVectorShape`, `findGuideLayerForSpan`/`applyGuidePathToSpan`, `tlOrientOff`, `tlGuideUse`, `tlPathEase`, `syncTweenControlsFromSpan` info line, `window.__applyGuideToSpan`/`__tweenPathEditSetSelected`/`__tweenDebugInfo`), timeline toolbar in `index.html`/`Flipbook Studio.html`. Manual `2026-12-29.210`.
- **Behavior:** Tween config stores rotate direction, orient-to-path, orient offset degrees and per-path-point outgoing segment ease (`pt.ease`), plus `guideLayer` when created from a guide. `Guide → path` reads the guide layer's first vector shape (bezier nodes/handles → path points), stores it as the span's motion path and anchors endpoint keys to path ends. Guide layers are excluded from export composition (`guide` flag) while remaining visible on the editor stage. `Path seg` edits the selected path point's outgoing segment ease in Edit-path mode.
- **Tests:** `node scripts/test_timeline_engine.js` (tween path sampling per-segment ease, guideLayer cleaning, vector shape → tween path, guide exclusion in export), `python scripts/smoke_motion_tween_path.py` (8 checks: controls, orient+offset, guide→path, endpoint anchoring, path segment hold, path edit mode, pack/unpack round-trip, no page errors).

### 17.24c Multi-clip keyed sound layers and Stop targets (queue 14 pass 3)
- **Where:** `js/app/17-audio-mix.js` (`normCueList`/`normCueBank`, `legacyCue`/`sceneCues`, `resolveCues`, `cuePlan`/`planCues`, keyed `gainAt`/`panAt`/`panPoints`, multi-clip cue scheduling in `renderOfflineMix`), `js/app/03-motion-tween.js` (`playAud` cue preview scheduling, `window.__stopCuePreview`), `js/app/02-project-audio-export.js` pack/unpack, `js/app/19-project-schema.js` sanitization. Manual `2026-12-29.211`.
- **Behavior:** A track owns a list of cues (`scene.audioCues[key]`) with start, source offset, duration, gain, fades, pan, mute, optional per-cue sync, keyed gain (`keys`) / pan (`panKeys`) automation and a `stop` sync mode acting as a Stop marker. A Stop marker targets a named cue id (or every earlier cue on the track when untargeted) and truncates that cue's planned end; it emits no audio. Legacy single-clip scene fields migrate to a one-cue list. Preview and offline export share `planCues` planning; the bank persists through pack/unpack and schema normalization. No full DAW cue-list editor UI yet (planned in the following slice).
- **Tests:** `node scripts/test_audio_mix.js` (cue normalization, legacy migration, keyed gain/pan sampling, breakpoints, stop targets, per-cue sync and sourceDurFor), `python scripts/smoke_audio_mixdown_pass2.py` (30 checks: keyed-gain cue mixdown, Stop-target truncation, pack/unpack persistence of cues/stop target/keys).

### 17.24d Multi-clip clip editor, keyed gain lane and DAW audition options (queue 14 pass 4 / queue 35)
- **Where:** `js/app/17-audio-mix.js` (`patchCueList`/`removeCueFromList`, clip properties + `Clips` panel UI, `__cueHandleDrag`/`__cueBodyPick`/`__cueSelect`/`__syncCuePanel`, `audFollowTimeline` + `audExclude` bindings), waveform clip lane/keyed gain lane in `js/app/02-project-audio-export.js` (`drawWave`), cue pointer handling in `js/app/09-studio-controls.js`, audition follow + per-track exclusion in `js/app/03-motion-tween.js`, pack/unpack/commit/enter fields + schema sanitization. Manual `2026-12-29.212`.
- **Behavior:** Explicit cue banks draw editable clip bars on the waveform (color per clip or track default, selected outline, Stop markers as red triangles/lines, trim edge handles, fade diamonds, yellow keyed gain polyline and draggable gain key dots, plus looping clips drawn to scene end). Clips panel supports track/cue selection, property editing (Name, Start, Offset, Dur, Gain, Fade in/out, Pan, Sync, Loop, Mute, Color), add/dup/delete clip, add Stop marker targeting the selected clip (or all earlier clips when none selected), and Key gain/Del key at the playhead. Drag clip body to move, trim edges to trim, fade diamonds to set fades, gain key dots to shape automation. Audition adds optional "Audition follows timeline" (interval-driven playhead advance during audio-only scrub/range audition) and per-track `Aud` exclusion checkboxes stored as `scene.audExclude` that remove tracks from scripted audition playback only (normal playback unchanged), plus `scene.audFollow`; both round-trip pack/unpack. Legacy single-clip tracks keep existing waveform trim/fade handles until edited.
- **Tests:** `node scripts/test_audio_mix.js` (loop plan expansion, color/loop normalization, `patchCueList`/`removeCueFromList`), `python scripts/smoke_audio_clips_daw.py` (12 checks: panel/property edits, keyed gain add/delete, waveform trim/body drag, Stop target, add/dup/delete, loop offline mix, audition option persistence and pack/unpack round-trip), `python scripts/smoke_audition_transport_pass2.py` (18 checks: follows-timeline advance and per-track audition exclusion).

### 17.24e Compact HTML audio payload + mixdown parity and MediaRecorder offset diagnostics (queue 36 pass 3)
- **Where:** `js/app/17-audio-mix.js` (`encodeCompactWav`, `audioBufferToCompactWav`, `audioPayloadWarning`, `formatAudioBytes`), `js/app/08-frames-manual-boot.js` (`#expCompactAudio` Export menu checkbox, interactive + simple standalone HTML exports report `audio` stats/warning), `js/app/02-project-audio-export.js` (real-time MediaRecorder `window.__lastRecordAlignment` anchor offset report). Manual `2026-12-29.213`.
- **Behavior:** HTML exports can embed an optional compact PCM WAV payload (default 16 kHz mono 8-bit unsigned, about 16 KB/s vs 192 KB/s for 48 kHz stereo 16-bit, ~12x smaller; `audioBufferToCompactWav` also accepts `{sampleRate, bits, channels}`). Full uncompressed audio payloads over 512 KB trigger a size warning in the export dialog/status line with the estimated compact size and a pointer to Compact audio; compact payloads still over 4 MB warn to trim the range. Interactive export records `{compact, rawBytes, bytes, scenes, warning}` on `result.audio` / `window.__lastInteractiveExport`; simple playback records `window.__lastHtmlPlaybackExport.audio`. Offline mixdown parity is directly checked against preview plans: hold-aware scene ranges, cue placement/offset, keyed gain, trims and Stop-target truncation land on the expected WAV sample indices (within 3 samples) and match `AM.gainAt` levels. Real-time MediaRecorder film export still captures the live graph (not offline WebM muxing) and now records per-scene audio-vs-frame anchor offsets in `window.__lastRecordAlignment` (`toleranceMs: 50`, `maxAbsOffsetMs`, `ok`) and mentions the offset in the film export note.
- **Tests:** `node scripts/test_audio_mix.js` (compact WAV header/size/quantisation/mono downmix, warning thresholds, cue plan quantisation), `python scripts/smoke_audio_export_alignment.py` (36 checks: preview-plan vs WAV sample placement, keyed-gain level parity, hold-aware sub-range parity), `python scripts/smoke_audio_mixdown_pass2.py` (37 checks: compact HTML export decode/playback, size warning, Interactive HTML compact option, real-time MediaRecorder alignment offset).
- **Limits:** compact payload uses linear/box-resampled PCM (no MP3/Opus encode), so fidelity is intentionally lower; MediaRecorder capture remains real-time and the offset report measures audio scheduling vs video frame anchor (not encoded track timestamps); per-track Event/Start/Stop/Stream edge cases still follow queue 14 notes.

### 17.25 Per-track audio sync modes (queue 14 pass 2)
- **Where:** `js/app/17-audio-mix.js` (`SYNC_MODES`, `normSync`, mode-aware `slice`), `js/app/03-motion-tween.js` (`playAud` / `playFx` live scheduling), `js/app/17-audio-mix.js` `renderOfflineMix`, and the shared WAV/HTML/fast-export callers. UI selects `dSync`/`mSync`/`fSync` in both HTML entries; manual version `2026-12-29.208` adds the "Per-track sync modes (queue 14 pass 2)" entry.
- **Behavior:** Stream is timeline-locked - playback/export starting inside a clip picks up at the matching source offset and is clamped to scene/range end. Event and Start are trigger-only one-shots: they sound only when playback/export reaches the clip start (no mid-clip pickup); Start restarts from the trimmed clip head on replay/loop. Stop is a stop marker and emits no audio in the current one-clip-per-track model. The same rules apply to FX clips through FX Sync, both in preview and offline mixdown; sync fields round-trip through `commit`/`pack`/`unpack`/`enter`.
- **Tests:** `node scripts/test_audio_mix.js` (mode normalization, stream offset pickup, event/start trigger-only windows, stop silence, FX clip plans); `python scripts/smoke_audio_mixdown_pass2.py` (26 checks, adding UI select persistence into scene/pack plus offline full-range and mid-clip range renders for all four modes).
- **Limits:** one clip per track means Stop cannot stop an earlier separate cue on the same track; Event/Start share the same deterministic one-shot window in single-pass export; no keyed timeline sound layers, continuous DAW drag-scrub engine, or per-clip waveform/properties editor. Queue 14 stays PARTIAL rather than claiming full Animate sound-layer parity.

### 17.4 Shape tween (vector v2)
Shape tween morphs vector shapes across a frame range.

Workflow:
1. Draw/select vector shape(s) on a layer at the From frame.
2. Set Shape A / prepare start shape (and use hints if needed).
3. Draw/edit target shape(s) on the same layer at the To frame.
4. Use **Check compat** (optional), then **Preview frame** (move playhead inside range), then **Shape tween range** to generate frames.

V2 improvements:
- Auto-remaps point topology when point counts differ (linear resample).
- Auto-corresponds same-count shapes by centroid when order differs.
- Preview frame shows a non-destructive morph preview at current frame.

Limits:
- Hint editor is still basic pair selectors (not a draggable hint map).
- Correspondence is centroid-based (not semantic).
- Preview is per-frame (not continuous scrub overlay mode).

---

## CHAPTER 18: PROPS AND STAMP WORKFLOW

Props are imported images (PNG/JPG/SVG) you can stamp onto the canvas.

### 18.1 Import / Remove / Stamp tool
- **Import:** import images as props (PNG/JPG/SVG).
- **Remove:** deletes selected prop.
- **Stamp tool:** use stamp tool to place selected prop.

### 18.2 Prop placement settings
- **Size (% of canvas height):** controls stamp size.
- **Rotate deg:** rotation of stamp.
- **Flip:** flips stamp.
- **Fill with current colour (silhouette):** fills prop with current color.

### 18.3 How to use a prop
1. Click **Import** in Props section.
2. Choose an image file (PNG/JPG/SVG).
3. Select the prop in the grid.
4. Set Size / Rotate / Flip / Silhouette.
5. Click **Stamp tool** (or press `P`).
6. Click or drag on canvas to place it.

---

## CHAPTER 19: AUDIO (DIALOGUE, MUSIC, FX, WAVEFORM, MIXER)

Flipbook Studio supports audio for dialogue, music, and effects.

### 19.1 Audio tracks
- **Dialogue:** import via Dialogue button.
- **Music:** import via Music button.
- **Fx track:** import persistent FX track via Fx track button.
- **Effect clips:** add sound effects at specific frames with **+ Effect here**.

### 19.2 Sound delay (s)
- Set delay for Dialogue, Music, Effects (seconds).
- Use this to shift when a track starts.

### 19.3 Audio Waveform
- Visual reference of dialogue/music/fx timing and current playhead.
- Click to scrub; drag to select a From/To region; drag inside the highlighted region to move the whole range; drag its edges to resize; Alt+click sets From, Shift+click sets To.
- Bottom marker lane shows editable custom markers (add with + Marker, drag to move, select/edit name/frame/color or delete in the Cue bar). Loop range toggles loop-region mode and the Range button plays the From/To range.
- **Dual-mode transport (queue 35 pass 2):** the timeline **Mode** button toggles **Play** (`Mode: Play`) and **Scrub** (`Mode: Scrub`). In Play mode Play runs normal timeline playback. In Scrub mode the main button reads **Audition** and runs an audio-only audition loop (timeline frames do not advance).
- **All-track audition:** audition plays dialogue, music and FX clips together. With a From/To range set, Scrub-mode Audition loops that range; with no range it auditions from the current frame to the end of the scene. The **Audition range** button in More timeline controls starts/stops range-only audition, and **Loop audition** toggles looping. Waveform scrubbing previews all tracks continuously and stops any active audition on pointer down.
- **Audition indicator:** while auditioning, the waveform range is highlighted amber, the waveform time line shows `AUDITION fN-fM [loop]`, and the waveform bottom lane draws an `AUDITION RANGE` or `SCRUB AUDITION` badge.

### 19.4 Basic track controls
- **Fx vol / Music vol:** volume sliders (saved per scene).
- **Mute dialogue / Mute music / Mute fx:** mute checkboxes.
- **Dialogue pan / Music pan / Fx pan:** stereo pan controls.
- **Scene-wide Fade in / Fade out (s):** applies to whole mix in playback and export (fast MP4, WAV range sidecar and HTML playback audio).

### 19.5 Per-track mixer (detailed)
The mixer has rows for D (Dialogue), M (Music), FX.

Per row controls:
- **Solo:** plays only soloed tracks. When any Solo is on, non-soloed tracks are silent. A Mute checkbox on a track still silences it.
- **Fade in / Fade out (seconds):** ramps that track clip up from silence at its start and down at its end.
- **Trim in / Trim out (seconds):** cuts that much audio from the start/end of the track file.

Important behavior:
- Values are saved per scene.
- Copied with Duplicate scene.
- Applied in live playback and fast export.
- Fade/Trim apply to each track audio file.
- FX timeline clips follow FX Solo/Mute/volume and scene-wide Fade in/out.
- Delays still shift the trimmed clip in the scene.

### 19.5a Shared offline mixdown and export alignment (queue 36 pass 2)
- **One mix engine:** fast MP4 export, the **Save audio WAV (range)** sidecar (used by GIF/APNG/alpha-video bundles) and **Export HTML** playback all render audio through `AvaAudioMix.renderOfflineMix`.
- **What it honors:** per-track Solo/Mute/volume/pan/delay/trim/fade, scene Fade in/out, FX clip trim/gain/fade (via `clipPlan`), FX track Solo/Mute/fader/pan, and procedural scene-script `audio_cues` through the FX bus.
- **Alignment:** FX clip starts and frame ranges are **hold-aware** (`AvaAudioMix.frameTime` / `frameRange` count frame holds, so an FX clip at frame 4 after held frames starts at its real scene time, matching preview). Source start/stop/offset are quantized to the 48 kHz output sample grid, and multiple scenes/ranges concatenate precisely.
- **Limits:** real-time MediaRecorder film recording still uses the live audio graph; alpha WebM uses the shared WAV sidecar through the bundled ffmpeg script; Export HTML embeds uncompressed WAV (larger files for long ranges). Per-track Event/Start/Stop/Stream sync modes are shared with offline export as of queue 14 pass 2 (see section 17.25); Stop is a silent stop marker in the one-clip-per-track model.

### 19.5b Audio asset library and microphone recording (queue 37 pass 2)
- **Audio asset library:** the Assets / Library panel **Audio** tab lists reusable project audio assets (imported files and recordings) with name, kind, duration, size and usage count. Import accepts browser-decodable formats (`.wav`, `.mp3`, `.ogg`, `.m4a`, `.webm`, `.flac`, `.aac`) and stores each clip as a data URI with metadata in project JSON (`audioAssets`), including autosave and Open project.
- **Use / Replace / Rename / Del:** select a library item, choose a target in **Use library audio for** (Dialogue, Music, Fx track, or Effect clip at the current frame), then **Use**. Replacing an asset updates every scene/FX copy that references it; Rename updates asset and scene/FX names; Del removes the asset from the library while scene audio copies remain. Dialogue/music/FX imports automatically join the library.
- **Recording:** the audio panel has a **Record** row with a target selector. Record captures the microphone via browser `getUserMedia` + `MediaRecorder`; Stop decodes the clip, normalises it to WAV when possible, adds it to the library and places it into the selected target. If recording is unsupported or permission is denied, a clear status message is shown.
- **Limits:** formats depend on browser codec support; recordings are stored inline (large recordings make projects large); a 120 s recording auto-stop guard exists.

### 19.6 Effect clips list
- Shows frame-placed sound effects.
- Use **+ Effect here** to add at current frame.
- Use **- Effect** to remove effects that start at current frame.

### 19.7 How to add music
1. Click **Music**.
2. Choose an audio file.
3. Adjust Music vol, pan, delay, mixer settings.
4. Play to test.

### 19.8 How to add a sound effect at an exact frame
1. Go to the frame where the effect should start.
2. Click **+ Effect here**.
3. Choose the sound file.
4. Check the effect clip list and play.

---

## CHAPTER 20: LIP-SYNC

Lip-sync helps mouth shapes follow dialogue.

### 20.1 What you need
- Draw a mouth on its own layer.
- Have a dialogue track imported.

### 20.2 Capture mouth shapes
Buttons (8 slots): **Shut**, **Small**, **Mid**, **Wide**, **Round**, **Teeth**, **Frown**, **Smile**.

How to capture:
1. Create/select a mouth layer.
2. Draw the mouth in a slot shape on a frame.
3. Click that slot button (Shut/Small/Mid/Wide/Round/Teeth/Frown/Smile) to save the shape; click again within the confirm window to overwrite that slot.
4. Repeat for any other slots you want (you do not need all 8; missing slots use a fallback order).

### 20.3 Apply lip-sync
- **Sensitivity:** scales the analysed loudness before viseme scoring.
- **Apply to range:** applies to the From/To range (dialogue track needed), frame timing is hold-aware (held frames occupy their real time).
- **Analyzer (viseme-v2):** each frame is scored from loudness, low/mid/high spectral balance, zero-crossing rate and energy slope into one of the 8 acoustic viseme classes, then mapped to your saved slots with previous-viseme hysteresis.
- **Clear shapes:** resets saved mouth shapes.

How to apply:
1. Set **From** and **To** range.
2. Make sure dialogue audio is imported and Hold is off on the mouth layer.
3. Adjust **Sensitivity**.
4. Click **Apply to range**, then confirm the overwrite prompt.

### 20.4 Persistence and limits
- Saved mouth shapes and the last `lipSync` metadata (range, fps, visemes, slots) are saved in project JSON and restored on open.
- This is an acoustic viseme heuristic, not speech recognition or phoneme alignment; complex dialogue may need manual cleanup.

---

## CHAPTER 21: VECTOR SHAPES AND SVG (ADVANCED)

This is an advanced area. It gives editable vector shapes, gradients, and SVG export/import.

### 21.1 Vector shape fills
- Vector paths can carry solid, linear-gradient, or radial-gradient fills.
- Select a vector stroke (Vector tool, or Prev/Next stroke), choose Fill type + Color A/B + Angle in "Vector shapes & SVG", then press **Apply fill**.
- **Clear fill** removes the fill.

Gradient stops editor:
- Each stop lists offset %, color, and opacity %.
- Edit values live.
- **Add stop** inserts midpoint in widest gap with interpolated color/opacity.
- Remove a stop (minimum 2 stops required).
- **Reset to 2 stops** from Color A/B.
- Edits apply to all selected gradient shapes and are saved, undoable, rendered, and exported to SVG with stop-opacity.

### 21.2 Fill tool on vector shapes
- When Fill tool (G) is used on a vector layer and click lands inside a closed vector shape, it fills that vector shape (editable, saved in project JSON) instead of raster flood-fill.
- If no vector shape is hit, normal raster fill is used.

### 21.3 Vector transforms
- Vector layers follow the same layer transform / timeline interpolation matrix as raster layers.
- Move/Rotate/Scale and motion spans affect vector strokes consistently.

### 21.4 SVG frame export
- **SVG frame** exports the current frame as an SVG file using the same frame/camera/layer timeline sample (`AvaRender` tFloat contract) as canvas exports.
- Vector paths/fills/gradients remain real SVG paths; editable text objects export as SVG text.
- Rig/Stickman layers (humanoid, quadruped template, bone layers) export as vector SVG geometry via `rigPoseToSVG` — humanoid silhouettes with tapered limb outlines, torso shape, spine curve, hands/feet, head; quadruped/bone layers with custom-bone chains; stretched joints are reflected. Rig props are embedded as a separate transparent PNG image on top of the vector rig.
- Raster layers and caption/flash overlays are embedded as PNG images.
- Limits: SVG rig geometry mirrors the canvas rig but does not include canvas glow/shadow/blur filters or live smear overlays; props remain raster.
- Camera transform and depth-parallax layer offset are preserved.

### 21.5 SVG sequence export
- **SVG seq** exports the selected From/To range as an SVG ZIP sequence (one SVG per frame), using the same per-frame sample contract and preserving vector paths.

### 21.6 SVG import (expanded)
- **Import SVG** imports supported SVG shapes (path/rect/circle/ellipse/line/polygon/polyline; basic M/L/H/V/C/S/Q/T/Z/A path commands, arcs approximated) as editable vector shapes.
- Basic transforms (translate/scale/rotate/matrix/skew, including parent group transforms) are applied.
- Presentation attributes and style declarations are read (fill, stroke, stroke-width, stroke-linecap, stroke-linejoin, opacity, fill/stroke-opacity), inherited from parent groups.
- display:none/hidden shapes are skipped.
- Linear/radial gradient fills (including href inheritance, gradientUnits, gradientTransform, stop-color/stop-opacity and percentage offsets) are converted to editable vector gradient fills.

Not yet imported:
- text, filters, clip/mask paths, patterns, <use> instances, nested viewBox scaling, or gradient strokes (falls back to fallback color).

### 21.7 Center / Flip shape
- Use **Center shape**, **Flip H**, or **Flip V** to transform selected vector path.
- With multiple vector paths selected they all center/flip.

### 21.8 Vector multi-select basics
- Shift-click vector shapes on canvas (or click shape buttons in "Vector shapes & SVG" panel) to select several vector paths.
- Basic ops (Apply fill, Clear fill, Apply stroke, Center shape, Flip H/V, Pick from shape) apply to all selected shapes.
- Without Shift, clicking a shape selects only that shape.

### 21.9 Stroke style (basic)
- Set Cap/Join and Taper start/end for selected vector stroke, then press **Apply stroke**.
- Taper is a linear start/end width envelope for open paths.

### 21.10 Stroke width profile / width tool (basic)
- Choose Width profile (Uniform, Start thin, End thin, Both thin, Pressure) and press **Apply profile**.
- To tweak one node: select node with Vector tool (or Node list), then drag Width slider (0.05-3) to change that node's stroke width live.
- **Reset widths** clears profile.
- Widths combine with Taper and interpolate along curves.
- Shape tween interpolates widths when both key shapes have the profile.
- SVG export approximates variable widths with segmented sub-strokes.

### 21.11 Move whole vector shape
- In Vector tool, drag inside a selected shape's bounds (not on a node/handle) to move the whole shape.
- A bounding box overlay shows the selected shape.
- Moving a shape also moves its linear/radial gradient fill.

### 21.12 Scale / rotate vector shape
- Drag a corner handle on selected vector shape bounding box to scale from opposite corner.
- Drag top rotate handle to rotate around shape center.
- Gradient fills transform with the shape.

### 21.13 Shape tween range (vector, basic + hints)
- Interpolates vector shapes across From/To range on active layer (same number of shapes and same point counts/topology).
- Interpolates points, width, stroke/fill alpha, widths profiles, and solid colors.
- Shape ease picks Linear, Ease in, Ease out, or Ease in-out.

Shape hints (v2):
1. Go to From frame.
2. Select start shape with Vector tool.
3. Choose a start node and an end node in Hint dropdowns.
4. Click **Add hint** to pin pairing (e.g. node 1 -> node 4 when end shape point order is rotated/reversed).
5. Add hints one by one.
6. **Clear hints** removes them.
- Unhinted nodes pair in remaining order.
- Hints are stored on start shape and ignored if point counts differ.

### 21.14 Pick from shape
- Copies selected vector shape fill/stroke/cap/join/taper settings into the Vector shapes & SVG controls.

### 21.15b Vector multi-selection transform box (queue 15 pass 2, post-57 C6)
- **Where:** `js/app/16-shape-engine.js` (`transformShapeGeometry` pure affine transform: anchors, relative bezier handles, linear/radial gradient coords, variable-width profile); `js/app/13-vector-path-editor.js` (multi-selection transform box with 8 scale handles, rotation handle, draggable pivot, interior move, snapshot/restore per drag, single `vecPush` history entry); Manual `2026-12-29.214`.
- **Behavior:** When more than one vector shape is selected in Vector tool (Shift-click or shape list buttons), the selection draws a shared box with 8 scale handles, a rotation handle and a pivot marker (dashed outline + pivot cross). Corner/edge drags transform every selected shape together around the opposite anchor (edges scale one axis), scaling points, relative bezier handle deltas, linear/radial gradient coordinates and `widths` profiles (geometric-mean scale). Rotation rotates anchors/handles/gradients around the box pivot (or a custom pivot dragged with the pivot marker) and leaves widths intact. Interior drag moves all selected shapes and gradients. Each box transform is a single undo step; the custom pivot is transient and not saved. Box transform is explicitly scoped: individual node/handle edits still use a single selection; Shift-click still toggles selection.
- **Tests:** `node scripts/test_shape_engine.js` (affine transform anchors/handles/gradients/widths/rotation/translation/scaleWidths), `python scripts/smoke_vector_multiselect.py` (18 checks: overlay handles, corner/edge scaling with history, single undo, rotation, custom pivot, interior move, shift toggling), `python scripts/test_vector_shapes.py` regression (10/10).

### 21.15c Stroke width tool, width graph and vector brush library (queue 16 pass 2, post-57 C7)
- **Where:** `js/app/01-state-render-timeline.js` (`TOOLS` adds `width` / Width / W); `js/app/04-input-history-tools.js` and `js/app/11-vector-strokes.js` (route `width` tool through vector pointer/overlay handlers); `js/app/13-vector-path-editor.js` (dedicated Width tool hit-testing, per-node rings and draggable width handles, width-tool overlay label); `js/app/16-shape-engine.js` (pure width helpers `widthProfilePreset`, `taperFactorAt`, `effectiveWidthAt`, `effectiveWidthProfile`; brush library `defaultVectorBrushes`, `sanitizeVectorBrush`, `normalizeVectorBrushes`, `vectorBrushLibrary`, `vectorBrushByName`, `applyVectorBrush`; `#vsWidthGraph` interactive graph, `#vsWidthPreview` pressure/taper preview, `#vsBrushSel`/`#vsBrushName` and Apply/Save/Delete brush controls, `localStorage` key `fb.vectorBrushes`, `window.__getVectorBrushCustom`/`__setVectorBrushCustom`/`__mergeVectorBrushCustom`/`__applyVectorBrush`/`__saveVecBrush`/`__deleteVecBrush`); `js/app/02-project-audio-export.js` (`pack`/`packAsync` emit `vectorBrushes`, `unpack` merges saved brushes); `js/app/19-project-schema.js` (`vectorBrushes` normalization, validation and finalize); Manual `2026-12-29.215`.
- **Behavior:** Width (W) is a dedicated toolbar sub-tool; selecting a vector shape shows every node's width ring plus a right-hand width handle, clicking a node/stroke picks it, and dragging a handle adjusts that node's width multiplier (0.05x–3x) live with one undo step. In the Vector panel, the width graph plots per-node widths (cyan) and effective widths with taper/profile (dashed amber), with click/drag node editing and a live readout; the pressure/taper preview redraws from Cap/Join/Taper/Profile controls. Six built-in named brushes plus custom brushes saved from current settings apply to selection and new-stroke defaults; built-in names are reserved, custom names overwrite, delete only removes saved brushes, and custom brushes persist in localStorage and project files.
- **Tests:** `node scripts/test_shape_engine.js` (width presets/taper/effective widths/brush sanitize/library/apply), `node scripts/test_project_schema.js` (`vectorBrushes` normalization/validation), `python scripts/smoke_vector_width_brush.py` (13 checks: Width tool overlay, handle drag + single undo, graph render/edit, preview redraw, built-in apply, custom save/reserved-name guard, project round-trip, delete/guard, no page errors), `python scripts/smoke_vector_multiselect.py` (18/18) and `python scripts/test_vector_shapes.py` (10/10) regressions.
- **Limits:** Width editing is per-node multipliers and presets (not a full pressure-sensitive art-brush engine or textured brush simulation); the width graph edits node multipliers while taper start/end stay on the shape controls; the pressure/taper preview is a representative sample stroke, not a live copy of the selected shape.

### 21.15d Gradient handles polish (queue 17 pass 2, post-57 C8)
- **Where:** `js/app/16-shape-engine.js` (`gradientAxis`, `gradientPointAt`, `gradientOffsetAt`, `gradientStopColorAt`, `addGradientStopAt`, `moveGradientStop`, `clampRadialFocus`, `clampGradientFill`, `gradientStopBarRect`; radial canvas fill and SVG `fx`/`fy` now use the clamped focus); `js/app/13-vector-path-editor.js` (on-canvas gradient stop bar overlay, click-to-add marker, drag-marker offset/reorder, Delete stop, `snapGradientHandlePoint` grid/center/node snapping, radial radius/focus clamping, `window.__vecGradKey` keyboard nudge/delete hooked from the global keydown handler in `js/app/08-frames-manual-boot.js`); Manual `2026-12-29.216`.
- **Behavior:** Linear/radial gradient shapes show a stop bar below their bounds with colored stop markers. Clicking the bar inserts a stop at that offset with interpolated color/alpha; dragging a marker updates its offset and sorts stops live; Delete/Backspace removes the selected stop (minimum 2 guard). Selected stops nudge offsets with Left/Right (Shift = 0.05 step); selected gradient handles nudge with arrows (Shift = 10 px). A/B, C/R and F handle drags and nudge respect grid/center/node snapping and clamp radial focus inside the radius circle with a minimum radius of 1; clamping is reflected in both canvas and SVG output.
- **Tests:** `node scripts/test_shape_engine.js` (gradient axis/offset/color interpolation/add/move/reorder, focus/radius clamp, stop bar geometry, radial canvas/SVG focus), `python scripts/smoke_gradient_handles.py` (17 checks: overlay bar/markers, click-add + undo, marker drag/reorder + undo, keyboard offset nudge/delete/minimum guard, grid/node snapping, handle arrow nudge, radial radius/focus clamp + SVG/applyFillStyle, no page errors), regressions `python scripts/test_vector_shapes.py` (10/10), `python scripts/smoke_vector_multiselect.py` (18/18), `python scripts/smoke_vector_width_brush.py` (13/13), `node scripts/test_project_schema.js`, `python scripts/test_roundtrip.py`.
- **Limits:** Stop color/alpha editing remains in the panel stop list; radial focus is a single point inside the circle (no separate focal radius); each keyboard nudge press is its own undo entry.

### 21.15e User guides, smart guides, measurement and stage align (queue 18 pass 2, post-57 C9)
- **Where:** `js/app/37-transform-ergonomics.js` (scene `guides` add/move/delete/clear/lock/hide API, overlay drawing, guide pointer/keyboard editing, `smartGuideTargets`/`smartGuideBoxes`/`smartGuideSnap`/`smartGuideDraw`, `text` and `stage` align/distribute scopes, `__ergo.guides`/`alignText`/`alignStage`/`distributeText`/`distributeStage` and `__alignTextObjects`/`__distributeTextObjects`/`__alignStageSelection`/`__distributeStageSelection`); `js/app/01-state-render-timeline.js` (editor-only guide/smart-guide overlay hooks at the end of `render`); `js/app/04-input-history-tools.js` (guide snapping in `pt`, smart-guide snapping during layer move drags, snap state cleared on pointerup); `js/app/08-frames-manual-boot.js` (`__guideKey` hooked into global keydown); `js/app/02-project-audio-export.js` (`pack`/`packAsync`/`unpack` persist per-scene `guides`, `guidesHidden`, `guidesLocked`); `js/app/19-project-schema.js` (`safeGuides` sanitization + finalize/validate); `index.html` and `Flipbook Studio.html` (User guides checkbox, Lock, Clear guides; Scope selector for align/distribute); Manual `2026-12-29.217`.
- **Behavior:** User guides are per-scene straight vertical/horizontal lines stored as `{axis:'v'|'h', pos, locked?}`. Drag out of the top or left ruler (Rulers on) to create one, drag a guide line to move it, Alt+click or select + Delete to remove, and use Clear guides to remove all. Locked guides cannot be edited; User guides toggles visibility (saved with the scene). Guide lines render only as editor overlays on the display canvas and never enter layer images or exported composition. Guides are snap targets for pointer tools and are included as smart-guide targets. With Snap objects on, moving a layer snaps bounds/centers to canvas edges/center, other visible layer bounds, individual vector shape bounds and user guides, drawing alignment lines and spacing distance measurements while dragging; disabling Snap objects disables smart snapping. Align/Distribute now supports Layers, Text objects and Stage (active-layer vector shapes + text), using the same selection/canvas references and ergo undo/redo capture.
- **Tests:** `node scripts/test_project_schema.js` (C9 guides sanitize/clamp/lock/flags/limit), `python scripts/smoke_guides_snap.py` (22 checks: controls/API, add/clamp, overlay + hidden + pixels, snap helper, ruler-create/move/lock/keyboard-delete/Alt-delete/clear, smart-guide snap + measurements + toggle + release clear, guide smart targets, text align/distribute undo/redo, UI scope, stage align shapes+text undo, pack/unpack round-trip, no page errors), regression `python scripts/smoke_transform_onion_pass2.py` (42/42), `node scripts/test_shape_engine.js`, `python scripts/smoke_gradient_handles.py` (17/17).
- **Limits:** Guides are straight horizontal/vertical lines only (no angled guides, guide groups or ruler-origin offset), snapping is threshold based, user guides are per scene rather than global across scenes, smart-guide measurements are nearest-box spacing readouts while dragging (not persistent measurement annotations), and stage/text align operates on the active layer text/shapes rather than all layers at once.

### 21.15f SVG fidelity, optimizer and tweened animated SVG (queue 19 pass 2, post-57 C10)
- **Where:** `js/app/16-shape-engine.js` (`optimizeSVG`, `parseSVGPatternDefs`, `parseSVGFilterEffects`, `importSVGText` `<text>`/`<tspan>` editable text objects + `<pattern>` tile clipping + `clipPath`/`mask` geometric clipping + `<use>` own-transform fix + nested `<svg>` `viewBox` + filter-to-layer-FX mapping, `importSVGDialog` shapes/text/layer-FX integration, `exportAnimatedSVG` hybrid SMIL transform/opacity tweens + per-layer flipbook fallback, `vsSvgOutline` / `vsSvgOpt` / `vsSvgPrec` UI controls); Manual `2026-12-29.218`.
- **Behavior:** `Import SVG` now imports `<text>`/`<tspan>` elements as editable text objects (or vector outlines when `Outline SVG text` is checked and a glyph font is loaded), approximates `<pattern>` fills by tiling and intersecting with the target shape (capped at 600 tiles), clips with `clipPath` and `mask` geometry, applies referenced `<use>` element transforms, maps nested `<svg>` `viewBox` coordinates, and maps `feGaussianBlur`/`feDropShadow`/`feFlood`+`feOffset`+`feMerge` filter primitives to layer Blur/Drop shadow FX. Enabling `Optimize SVG` (with Precision 0–8, default 2) runs `AvaShapes.optimizeSVG` on frame, sequence, and animated SVG exports to round coordinates, strip metadata/comments/empty groups, and dedupe `<defs>` while rewriting `url()`/`href` references (off by default). `SVG anim` emits hybrid SMIL `<animateTransform>` (translate/rotate/skewX/scale) and `<animate attributeName="opacity">` for keyed static-geometry vector layers, keeping per-layer SMIL frame-flipbook fallback for other layers, text, and overlays.
- **Tests:** `node scripts/test_shape_engine.js` (`optimizeSVG` unit cases), `python scripts/smoke_svg_fidelity_pass2.py` (17/17: pattern tiling, clipPath, mask, `<use>` transform, nested `<svg>`, rotate-about-point, editable `<text>`/`<tspan>`, outline mode, filter FX mapping, import dialog, opt-in frame optimizer, flipbook fallback, hybrid SMIL tweens + optimizer), plus `python scripts/smoke_rig_svg_export.py` (6/6), `python scripts/smoke_render_contract.py` (31/31), `python scripts/smoke_text_engine.py` (18/18), `python scripts/test_vector_shapes.py` (10/10).
- **Limits:** Pattern/clip/mask import uses geometric boolean approximations (no luminance/alpha mask evaluation or pixel-exact pattern shaders); rotated/skewed `<text>` imports unrotated; unsupported SVG filter primitives are skipped with a warning; SMIL tweens are linear between keyframes without color/gradient-stop animation, and animated cameras or changing vector geometry fall back to frame-flipbook.

### 21.15g Ink bottle panel and merge-shape/object draw modes (queue 20 pass 2, post-57 C11)
- **Where:** `js/app/16-shape-engine.js` (pure helpers `strokeRibbonShape`, `mergeRegionShape`, `pointNearShape`, `findMergeTargets`, `mergeStrokeIntoShapes`, `inkStyleFromShape`, `applyInkStyle`, `applyInkBottleToShapes`, `inkBottleHitTest`; panel/workflow `_inkPickedStops`, `inkVecSelectedIdxs`, `readInkStyleFromUI`, `_inkApplyToIdxs`, `applyInkBottleAt`, `applyInkFromPanel`, `pickInkStyleFromSelected`, `syncInkUI`, `#inkMode/#inkTarget/#inkApply/#inkClearFill/#inkPick/#inkTool/#inkInfo` markup and bindings); `js/app/04-input-history-tools.js` (Ink tool click delegates to `window.__applyInkBottleAt`); `js/app/11-vector-strokes.js` (`vecDown` merge-mode bypass of path/node editing, `vecUp` merge-shape boolean union via `AvaShapes.mergeStrokeIntoShapes`); `js/app/14-gap-fixes.js` (`vecUp` delegates to the vector-stroke handler so draw modes run); `js/app/13-vector-path-editor.js` (`updateVecSelList` syncs ink panel); Manual `2026-12-29.219`.
- **Behavior:** The Vector shapes & SVG panel has a dedicated Ink bottle section: Ink mode (Stroke / Fill / Both / Clear fill), Target (Selected / All), Apply ink, Clear fill, Pick style, and the Ink tool (K). The panel reads current Color/Size, stroke Cap/Join/Taper, and Fill type/Color A/Color B/Angle. Pick style copies the selected shape stroke plus solid or gradient fill (stops and angle) into the panel controls. Apply ink applies Stroke, Fill, Both, or Clear fill to the selected shapes or all shapes on the layer in one undo step; Fill/Stroke render strokes and solid/gradient fills, and Clear fill removes the fill and returns to stroke mode. Clicking with the Ink tool applies to the clicked shape, or to all shapes when the clicked shape belongs to a multi-selection. In merge-shape draw mode freehand strokes become closed stroke ribbons (respecting width, cap, join, taper) and boolean-union into the shapes under the stroke, or into explicit selected shapes, preserving the target's style; strokes that hit no target remain standalone ribbons, and empty/intersect results fall back safely. Merge raster still bakes strokes into raster pixels, and Object mode still creates editable vector strokes with pressure/width profiles.
- **Tests:** `node scripts/test_shape_engine.js` (ribbon geometry/caps, style pick from stroke and gradient fill, all ink apply modes and counts, hit testing, merge targets/selected/disjoint/open strokes/no mutation), `python scripts/smoke_ink_bottle_merge.py` (17/17: panel controls, mode/Ink fill sync, Pick style, Apply Both + undo, Fill/Clear, Target All, pack/unpack round-trip, Ink tool multi-select and Both click, merge-shape closed/open/selected cases, merge-raster pixels, object mode, no page errors), `python scripts/test_vector_shapes.py` (10/10), `python scripts/smoke_vector_multiselect.py`, `python scripts/smoke_vector_width_brush.py`, `python scripts/smoke_gradient_handles.py`, `python scripts/smoke_svg_fidelity_pass2.py`, `python scripts/smoke_closure_manual_ai.py`.
- **Limits:** Full Animate merge/object semantics are not replicated for every drawing tool; raster brush and raster shape tools remain raster tools and are not converted into vector objects. Merge-shape only merges vector shapes on the current layer, and the cleaned union result may split into multiple shapes when the boolean geometry fragments. Width profiles on strokes are approximated by the ribbon geometry when merged. The Ink panel targets vector shapes only.

### 21.15h Bone Rig Editor and weight-map tools (queue 22/25 pass 2, post-57 C12)
- **Where:** `js/app/49-rig-editor.js` (new `window.AvaRigEditor` + Node export, pure helpers `listBones`, `parentOf`, `buildHierarchy`, `wouldCreateCycle`, `validateHierarchy`, `setBoneParent`, `renameBone`, `renameBoneWeightsInShapes`, `renameBoneWeightsInFrames`, `descendantsOf`, `deleteBoneSubtree`, `deleteBoneWeightsFromShapes`, `paintWeights` with `falloffValue`, `normalizeWeights`, `limitInfluences`, `smoothWeights`, `autoWeights`, `weightStats`, `weightColor`, `drawWeightOverlay`; side-panel card `#rigEditorCard` auto-injected into the Rig phase with bindings; limit constants); `js/app/04-input-history-tools.js` (pointer weight paint routes through `AvaRigEditor.paintWeights` with panel falloff/mode/radius; delete selected bone uses subtree removal, bind-pose and shape weight cleanup); `js/app/05-rig-poses.js` (`paintBoneWeightsRadial` now reads vector shape point arrays `shape.p` and delegates to `AvaRigEditor.paintWeights`); `js/app/01-state-render-timeline.js` (`render()` calls `window.__drawBoneWeightOverlay`); `js/app/02-project-audio-export.js` and `js/app/19-project-schema.js` (persist/sanitize `bindPose` and `boneLayer` layer flags in pack/packAsync/unpack and scene normalization); `index.html`/`Flipbook Studio.html` load `49-rig-editor.js`; Manual `2026-12-29.220`.
- **Behavior:** With a rig/bone layer active, the Rig phase side panel shows the Bone Rig Editor card: bone dropdown in hierarchy order, selected-bone info, Rename (remaps joint key, metadata, child parent links, pole targets, pins and shape weight maps across frames), Parent dropdown with base rig joints and custom bones (self and cycle-creating candidates filtered out) + Set parent (recomputes bone length), Validate rig (missing joint/parent/self/cycle report in the status line), Dup bone, and Del bone (removes descendants, pole targets, bind-pose copies and shape weight maps). The Weight map editor section edits per-point `shape.boneWeights[boneName]` on the active vector layer/frame: Falloff (Smooth/Soft/Linear/Sharp/Constant), Mode (Replace/Add/Subtract/Max), Radius and Display radius scale feed both panel tools and canvas pointer Weight paint; Smooth averages point neighbors (closed paths wrap), Limit N keeps strongest influences and renormalizes, Normalize sums each point to 1, Auto computes distance-to-bone-segment weights for all custom bones, Clear bone removes only the selected bone map, and the stats line shows weighted points, average/max and max bone count. Show weights draws a blue-yellow-red node heatmap with white rims on the canvas (editor overlay only). Bind pose storage and the `boneLayer` flag now round-trip through project save/load.
- **Tests:** `node scripts/test_rig_editor.js` (11/11 Node: hierarchy order/depth, self/missing/cycle rejection and valid reparent length, validation issue types, rename remap of joint/meta/child/pole/weights, subtree delete + weight cleanup, paint falloffs and add/subtract/max/replace modes on `shape.p`, limit/normalize sums and influence caps, closed/open smoothing, auto weights + legacy points fallback, stats/color/overlay draw calls); `python scripts/smoke_rig_editor_pass2.py` (22/22 Playwright: panel injection/controls, bone listing, rename updates child/pole/weights, parent dropdown filtering + reparent + validate, panel auto/limit/smooth/normalize/clear/stats, falloff/mode/radius wiring, add-mode linear paint, fixed radial helper on `shape.p`, heatmap overlay toggle, duplicate/delete subtree weight cleanup, bindPose/boneLayer/weights pack and unpack round-trip); `python scripts/smoke_bone_rig.py` regression and closure audit updated.
- **Limits:** Weight editing covers per-point vector-shape maps only (no mesh-skin vertex-weight editor or raster weight painting); the heatmap is a selected-bone editor overlay and is not part of export output; no pose-aware weight mirroring across skeletons; tree operations edit the rigid/simple custom-bone hierarchy rather than a full constraint graph; CCD IK remains generic/scoped.

### 21.15i IK constraints and pole targets (queue 23 pass 2, post-57 C13)
- **Where:** `js/app/50-rig-ik.js` (new `window.AvaRigIK` + Node export: defaults/meta keys, `getConstraint`/`setConstraint`/`clearConstraint`/`validateConstraints`, `chainFor`/`ancestors`, `hitPoleTarget`, `solve`/`solvePose`; analytic two-bone pole-vector solver for unlimited 3-joint chains and CCD fallback for limited/locked/longer chains; Rig phase side-panel card `#rigIkCard` with end-bone/root/solver/enable/lock/stiffness/pole-weight/pole-angle/iterations/tolerance controls and Apply/Clear/Place pole/Clear pole/Solve now/Validate actions); `js/app/05-rig-poses.js` (`solveBoneIK` delegates to `AvaRigIK.solve` with legacy CCD fallback kept as `solveBoneIKLegacy`); `js/app/04-input-history-tools.js` (draggable pole handle hit-test/drag updates `pose.poleTargets` and re-solves the chain; bone drag uses stored IK constraint or global IK toggle and passes full options to solver; pointer-up history includes pole drags); `index.html`/`Flipbook Studio.html` load `50-rig-ik.js`; Manual `2026-12-29.221`.
- **Behavior:** Selecting a custom bone shows its IK chain, root choices (ancestors only), and stored constraint values. Apply IK persists per-bone metadata (`ikEnabled/ikLocked/ikRoot/ikStiffness/ikPoleWeight/ikPoleAngle/ikIterations/ikTolerance/ikSolver`); Clear IK removes IK metadata but keeps the pole target. Place pole arms the next canvas click (existing pole placement path) and canvas pole handles can be dragged directly; dragging updates `pose.poleTargets[name]` and re-solves the active chain when IK is enabled/global IK is on. Solve now applies visible panel settings then solves the chain in place. Validate IK reports missing/invalid roots, bad numeric ranges, bad solver values, and invalid/orphan pole targets. Analytic mode computes the two-bone pole-vector solution (with pole side/weight/angle and stiffness-as-target-damping) and preserves segment lengths; CCD fallback enforces local rotation limits/locked joints and uses scoped pole bias for longer/limited chains.
- **Tests:** `node scripts/test_rig_ik.js` (12/12: chain/root selection, analytic reach/length clamp, pole side + poleWeight 0 + poleAngle offset, stiffness damping/freeze, root-bounded solve leaves upper chain fixed, locked pivot forces CCD, limited two-bone enforces local rotation limit, constraint validation/clamp/clear, pole hit-test, solvePose respectEnabled/invalid input); `python scripts/smoke_rig_ik_pass2.py` (19/19 Playwright: API/panel/controls, bone/root/chain info, Apply metadata persistence, Solve now analytic + pole-side/length checks, pole angle flip, stiffness freeze, lock->CCD fallback, long-chain root bound, canvas pole-handle drag + re-solve, Clear/Place pole arm+click, Validate OK/error, pack/unpack round-trip of IK metadata + pole target); `python scripts/smoke_bone_rig.py` regression (11/11). `npm run check` and closure audit pass.
- **Limits:** 2D rig solver only (no 3D pole axis). Analytic path is used for unlimited two-bone (3-joint) chains; limited, locked, longer, or explicitly CCD chains use the generalized CCD fallback. No IK/FK blend layers, no multi-effector priority/constraint graph, and stiffness is target damping (not a physics spring).

### 21.15j Warp mesh pass 2: pins, resampling, smoothing, persistence (queue 24 pass 2, post-57 C14)
- **Where:** `js/app/51-warp-mesh.js` (new `window.AvaWarp` + Node export: `normalizeWarp`/`serialize`, `createGrid`/`listPoints`/`hitPoint`, `dragPoint` with pin rejection, `setPin`/`clearPins`, `resampleGrid` bilinear offset resampling with pin carry-over and 4-corner conversion, `smoothMesh` Laplacian smoothing respecting pins, `validateWarp` point/count/degenerate-triangle checks, `bindToBones` bone-envelope bind with strength + pins; layer panel card `#warpMeshCard` inserted under the existing Warp controls); `js/app/01-state-render-timeline.js` (mesh overlay draws pinned points cyan with white outline and selected point halo when edit mode is active); `js/app/04-input-history-tools.js` (warp point hit-test uses `AvaWarp.hitPoint`, selects the point, refuses dragging pinned points, drag uses `AvaWarp.dragPoint`); `js/app/21-commands.js` (Mesh grid uses chosen Cols/Rows and `AvaWarp.createGrid`, Bind mesh uses `bindToBones` with Bind strength and pins, globals `__setLayerWarp`/`__createLayerWarpGrid`/`__bindLayerWarpToBones` updated); `js/app/02-project-audio-export.js` (pack, packAsync, unpack persist/normalize `layer.warp`); `index.html`/`Flipbook Studio.html` load `51-warp-mesh.js`; Manual `2026-12-29.222`.
- **Behavior:** Warp mesh card shows grid info and selection, Cols/Rows + Resample, Pin point/Unpin all, Smooth, Validate, Bind strength (0-1), and status line. With Warp edit on, clicking a mesh point selects it; unpinned points drag on canvas, pinned points stay fixed and report their pin. Pins survive resampling (carried to nearest nodes) and smoothing/binding. Bind mesh applies the bone pose delta proportionally to Bind strength and skips pinned points. Validate flags degenerate triangles. Warp grid size, offsets, pins, on, and showGrid round-trip through project JSON.
- **Tests:** `node scripts/test_warp_mesh.js` (12/12: grid creation/clamping, normalization/corner warps, bilinear resample, pinned carry-over, hit-test, pin-aware drag, pin toggles/clear, Laplacian smoothing with pins, validation acceptance/errors including degenerate triangles, bind strength/pins/errors); `python scripts/smoke_warp_mesh_pass2.py` (21/21 Playwright: API/card/controls, chosen grid creation, info readout, edit overlay, canvas drag/selection, pin + refused drag, bind strength 0/1 with pinned point, unpin all, resample carry-over, smooth with pin, validate OK/degenerate, pack/unpack round-trip); `python scripts/smoke_warp_mesh.py` (3/3 legacy regression). `npm run check` and closure audit pass.
- **Limits:** Raster/image layer mesh warp only (no mesh skinning for vector/rig layers), affine textured triangles (no FFD/cage), no per-frame mesh animation/tween tracks.

### 21.15k Rig templates library and pose template references (queue 26 pass 2, post-57 C15)
- **Where:** `js/app/52-rig-templates.js` (new `window.AvaRigTemplates` + Node export: built-in catalog Humanoid/Quadruped/Bird/Spider, `poseFor`, `captureTemplate`, `instantiateTemplate`, `applyTemplateToPose`, `validateTemplate`/`sanitizeTemplate`, `exportPack`/`parseImport`/`mergeTemplates`; Rig phase **Rig Templates** card `#rigTemplatesCard` with template select, + Add layer, Apply, Save pose, Rename, Del, Export, Import, status line); `js/app/05-rig-poses.js` (add/reset delegate to the library, layer `rigTemplate` metadata preserved through pack/unpack, pose save/apply records `templateRef`, pose library export carries `templates` + `meta.templateIds`); `js/app/06-pose-import-director.js` (merges templates on pose import); `js/app/02-project-audio-export.js` and `js/app/19-project-schema.js` (persist/sanitize `rigTemplates` + layer `rigTemplate`); `js/app/01-state-render-timeline.js` (renders `bones` templates: skips humanoid parts and draws custom bone chains in canvas and SVG); `js/app/14-gap-fixes.js` (squash loop skips missing humanoid joints); `index.html`/`Flipbook Studio.html` load `52-rig-templates.js`; Manual `2026-12-29.223`.
- **Behavior:** The Rig Templates card lists built-ins plus saved custom templates. + Add layer inserts a rig layer from the selected template at the standard horizontal offset; Apply replaces the selected rig layer's pose with the template while keeping its hip position, stroke/width/head style and scale; Save pose captures the current rig as a normalized custom template (name prompt, overwrite confirmation for existing names); Rename and Del manage custom templates only; Export writes `rig-templates.json` (`flipbook-rig-templates` v1); Import merges packs or arrays (duplicate names skipped, invalid entries reported). Bird and Spider are fixed built-in bone-chain templates rendered as stick bones. Saved poses store `templateRef` when the layer uses a template and show it in the pose button tooltip; pose library export/import includes custom templates and `templateIds`, restoring refs on import. Project files round-trip custom templates and layer template ids through pack/packAsync/unpack and the project schema.
- **Tests:** `node scripts/test_rig_templates.js` (9/9: built-in catalog/specs, instantiation scaling, capture normalization/round-trip, base type preservation, validation/clamping/cycle rejection, apply anchoring + style/scale, export/import pack parsing, merge/overwrite/id collisions, `poseFor`); `python scripts/smoke_rig_templates_pass2.py` (18/18 Playwright: card/catalog, Bird/Spider add + render + SVG, Apply style/hip/scale, Save/Rename/Add custom layer, pose templateRef, pack/packAsync/unpack round-trip, export/import/expand, pose library refs + apply, reset, delete/duplicate guards, schema normalization); `python scripts/smoke_rig_presets.py` (10/10) and `node scripts/test_project_schema.js` regressions.
- **Limits:** Templates capture one static pose/skeleton, not animated template clips; custom bone-chain templates render as stick bones (no per-template torso/silhouette art); pose/template sharing is file export/import plus project persistence (no cloud/live link).

### 21.15l Rig SVG effects and motion smear (queue 27 pass 2, post-57 C16)
- **Where:** `js/app/53-rig-export-parity.js` (new `window.AvaRigSVG` + Node export: `layerEffects` mirrors legacy layer FX fields / explicit `fxStack` precedence, `buildFilterXml` / `buildRigLayerFilter` emit SVG filter primitives for blur, adjust, glow, drop shadow, tint and advanced color plus supported/unsupported metadata, `smearTrails` computes auto/velocity trail geometry from consecutive poses, `trailsToSVG` serializes escaped `<line>` trails); `js/app/16-shape-engine.js` (`exportFrameSVG` wraps rig geometry with `data-rig-fx` filter groups, pushes filter defs, prepends `data-rig-smear` trail groups, and respects Auto smear off / busy / limb-only velocity settings); `index.html` and `Flipbook Studio.html` load `53-rig-export-parity.js`.
- **Behavior:** SVG frame/sequence export now vectorizes supported rig layer FX instead of only drawing unfiltered rig geometry. Blur uses feGaussianBlur, adjust uses saturate/hueRotate/component transfer/invert, glow uses multi-pass blur + flood + composite + merge, shadow uses feDropShadow, and tint/advcolor use flood/composite/merge or component transfer. Unsupported effects (chroma, bevel, gglow) are listed on `data-rig-fx-unsupported`; if a stack has only unsupported effects the rig exports as plain vector without an empty filter. Frame 2+ rig poses that moved from the previous frame emit vector motion-smear trails matching the canvas `drawRigSmear` math; velocity trails emit `data-kind="vel"` lines and auto trails emit `data-kind="auto"` lines. Preview/PNG/spritesheet/sequence/video still share the canvas `drawRig` path.
- **Tests:** `node scripts/test_rig_export_parity.js` (5/5: layer FX normalization/precedence, filter XML emission + supported/unsupported reporting, unsupported-only fallback + alpha colors, smear trail geometry/gating, trail SVG escaping); `python scripts/smoke_rig_export_parity_pass2.py` (9/9: API loading, SVG filter primitives, rig wrapper metadata, unsupported reporting, auto-smear vector trails, first-frame no-smear, Auto smear off gating, velocity-only trails, unsupported-only fallback); existing `smoke_rig_svg_export.py` stays 6/6.
- **Limits:** SVG filters can render slightly differently from canvas across browsers; chroma, bevel, gradient glow (`gglow`) and 3D layer projection remain canvas-only; rig prop images and caption/flash overlays remain raster; general layer velocity raster smear (`fxStackSmear`) stays canvas-only while rig auto/limb motion trails are vectorized.
- **Manual:** `2026-12-29.224`.

### 21.15m Per-character text animation, custom stroke paths and persisted fonts (queue 28 pass 2, post-57 C17)
- **Where:** `js/app/54-text-anim.js` (new `window.AvaTextAnim` + Node export: `animSettings`, `charState` typewriter/fade/pop/wave easing, `sampleShapePath`/`attachPathFromShape`/`pathPoint`/`pathBrushMarkup` custom vector path sampling with bezier handles and a 300-point cap, `sanitizeFontRecord`/`sanitizeFonts`/`fontCss` embedded font validation and @font-face generation); `js/app/01-state-render-timeline.js` (`avaTextPathKind` custom path support, `avaTextPathPoint` custom path sampling, `avaDrawTextObject` per-character animation for plain and path text); `js/app/16-shape-engine.js` (`textObjectToSVG` emits per-character transforms/opacity/scale and custom path groups, `__embeddedFontPack`/`__embeddedFontLoad` persist and re-register font binaries); `js/app/03-motion-tween.js`, `js/app/04-input-history-tools.js`, `js/app/02-project-audio-export.js`, `js/app/19-project-schema.js`, `index.html` and `Flipbook Studio.html` (Char Anim / Stagger / Dur / Amp controls, Path from stroke button, pack/unpack `embeddedFonts`, schema sanitization).
- **Behavior:** Text objects can animate glyph-by-glyph with Typewriter (staggered reveal), Fade in (opacity), Pop (opacity + scale + rise) and Wave (sine bob + rotation); timing fields are clamped and saved with the text object. Path from stroke converts the currently selected vector stroke shape into a centered custom text path with tangent rotation and width fit, then canvas preview/render, rasterize, frame/single Text SVG and glyph outline conversion follow the path. Text SVG output writes `<text>` per character with translate/rotate/scale/opacity when character animation is active and records `data-text-char-mode`; custom paths record `data-text-path="custom"`. Loaded font binaries are packed into project JSON as data URLs (sanitized, deduplicated, max 8 fonts / 16 MB each) and restored on open into the font registry and Font dropdown.
- **Tests:** `node scripts/test_text_anim.js` (5/5: animation settings/state schedules, path sampling/custom attach/path points/markup, font record sanitization/dedupe/caps/CSS); `python scripts/smoke_text_anim_pass2.py` (11/11: API + controls, canvas per-character animation over time, panel apply/clear, Path from stroke attach, bent custom path layout, text/frame SVG custom path + char animation, project pack/unpack font restore, schema invalid-font rejection); existing `scripts/smoke_text_engine.py` stays 18/18.
- **Limits:** Per-character animation is preset and time-driven (no keyed per-glyph editor or expressions); custom paths snapshot the attached stroke geometry and do not live-update when the source stroke is later edited; RTL/bidi reordering and full contextual ligature substitution are not implemented (spacing still uses canvas/OpenType advances and kerning); Glyph outlines honor custom paths/spacing but bake layout without per-character time transforms; bitmap Text to vectors keeps its background-fill hole heuristic. Dynamic text remains token-based with no interactive runtime input forms.
- **Manual:** `2026-12-30.225`.


### 21.15n Filter stack / color effects completion (queue 29/30 pass 3, post-57 C18)
- **Where:** `js/app/55-fx-stack-parity.js` (new `window.AvaFxParity`, Node export: `parseColor`/`lerpColor`/`isColorValue`/`isColorParam`/`isColorFxParamKey`, color-aware `normalizeItem`/`normalizeStack` for motion blur + all filter types, `buildLayerFilter` SVG `<filter>` XML builder with supported/unsupported metadata and raster-fallback flag, named preset catalog `builtinPresets`/`sanitizePreset`/`sanitizeLibrary`/`exportLibrary`/`importLibrary`/`applyPresetToStack`, browser color preset library UI and project APIs `__getFxColorPresets`/`__setFxColorPresets`/`__applyFxColorPreset`); `js/app/01-state-render-timeline.js` (motion blur stack type/default/label/params/canvas smear, drag-and-drop reorder on filter rows, color key diamonds and auto-key edits, color values preserved in filter key UI, `fxStackApplyStack` mblur pass); `js/app/15-timeline-engine.js` (color-aware `cleanProps`/`lerpProps`/`lerpPropsWithPropEase`, color `parseColor`/`colorCss`/`isColorValue`, `fxPropsMatchStack`/`applyFxPropsToStack` accept color values, browser `setLayerFxParamKey`/`layerFxParamKeyAt` accept colors); `js/app/16-shape-engine.js` (`exportFrameSVG` layer filter groups, supported SVG `<filter>` defs, raster fallback embedding `<image data-fx-raster="1">`, partial fallback metadata); `js/app/02-project-audio-export.js` (`fxColorPresets` in pack/packAsync/unpack); `index.html`/`Flipbook Studio.html` (motion blur option, color/animation preset controls, `55-fx-stack-parity.js` script).
- **Behavior:** Drag a filter row onto another row to reorder the stack (order persists and changes rendering); Add filter > Motion blur adds amount/angle parameters applied as a directional smear in stack order while the legacy M.blur/Velocity controls stay independent. Color params show a diamond key button: clicking keys `fx.<itemId>.<param>` at the current frame, auto-key editing updates the current key, and keys interpolate in RGB(A) so rendered tint/glow/shadow colors animate across frames (e.g. red to blue mid-key is `#800080`). The Color/anim preset selector applies built-in or custom filter-stack looks (Warm Film/Cool Teal/Noir/Faded Vintage/Cyberpunk/Golden Hour/Cold Steel/VHS Drift/Action Blur/Dream Glow), Save preset captures the active enabled stack under a name, Del removes custom presets, Export downloads `flipbook-color-presets.json`, and Import merges sanitized presets; custom presets round-trip in project JSON. Frame SVG export emits `<filter>` primitives for supported filters (`data-fx-svg`), rasterizes layers with cached canvases when chroma/bevel/gradient glow are present (`data-fx-raster="1"`, `data-fx-raster-stack`, `data-fx-svg-unsupported`), and marks vector-only layers with `data-fx-raster-fallback="partial"`.
- **Tests:** `node scripts/test_fx_svg_export.js` (6/6: color parse/lerp/RGB midpoint, color param metadata, motion blur normalization, SVG filter primitive mapping, unsupported raster fallback metadata, named preset sanitize/export/import/apply); `python scripts/smoke_fx_pass3.py` (23/23: drag-drop reorder, mblur stack item render + legacy separation, built-in apply/save/export/import presets, color diamond keys + RGB interpolation + rendered frames, SVG filter export, raster + partial fallback metadata, pack/unpack color keys, mblur and preset library); existing `smoke_filter_stack.py` 18/18, `smoke_filter_anim.py` 10/10, `smoke_color_blend.py` 39/39, `smoke_fx_presets.py` 12/12, `smoke_fx_presets_pass2.py` 26/26 stay green.
- **Limits:** RGB(A) linear interpolation only (no HSL hue-path interpolation); booleans (invert) are not keyframed; SVG glow/motion blur/contrast are approximations; chroma/bevel/gradient glow raster fallback requires a cached layer canvas (vector-only layers keep supported SVG filters + partial warning metadata); named presets capture only the filter stack (no blend/2.5D/timeline animation); advanced color remains CPU pixel-processed.
- **Manual:** `2026-12-30.226`.

### 21.15o True 3D camera plane + depth sorting (queue 31 pass 3, post-57 C19)
- **Where:** `js/app/20-render-contract.js` (`cameraNormalize`, `cameraIs3D`, `projectCameraPoint`, `cameraPlaneAffine`, `sortLayersByZ`; `cameraAt` and render contract report carry `rx/ry/persp`); `js/app/15-timeline-engine.js` (`sampleCameraKeys` interpolates/returns `rx/ry/persp`); `js/app/02-project-audio-export.js` (`camDraw` true 3D camera plane via offscreen 8x8 textured-grid projection, `camUI` + camera key capture of RotX/RotY/Persp, camera field Auto-key updates); `js/app/01-state-render-timeline.js` (compose z-depth sorting with stable ties, virtual Camera layer row `#camLayerRow` selection); `js/app/16-shape-engine.js` (SVG layer z-sort, camera affine 3D transform + `data-camera-3d`, animated-camera key includes rx/ry/persp); `index.html`/`Flipbook Studio.html` (`#cmrx`, `#cmry`, `#cmpersp` camera fields).
- **Behavior:** Click the Camera row at the top of Layers to select the keyed camera (highlighted), then edit Camera X/Y/Zoom/Angle/RotX/RotY/Persp. Set key stores all fields (`x,y,z,a,rx,ry,persp`); touching any camera input with Auto-key on (or on a frame that already has a key) updates/creates the key. During playback and render-contract exports (PNG, PNG sequence, spritesheet, HTML playback, video), the 2D cammed stage is rendered to an offscreen buffer and projected through the camera perspective plane with a textured triangle grid; caps/flashes/VFX draw after the restored camera. Layers depth-sort by sampled Z-pos far-to-near with stable ties in compose and SVG. SVG exports get a planar affine camera matrix plus `data-camera-3d` metadata.
- **Tests:** extended `scripts/test_render_contract.js` (3D camera interpolation/defaults, identity/non-identity projection, plane affine, stable z-order sort); extended `scripts/smoke_3d_layer.py` (camera layer row selection, 3D controls, Set key stores rx/ry/persp, projected render differs, SVG metadata/matrix, zPos depth-sort pixels); `scripts/smoke_3d_keyframes.py` remains green; `scripts/smoke_render_contract.py` 31/31; `npm run check`; closure Node run + closure manual/AI smoke.
- **Limits:** cursor/frustum clipping and multi-plane 3D layers are not implemented; camera plane projection is a flat screen-space perspective plane; 3D active vector/rig layers rasterize for projection; SVG camera 3D is an affine approximation and SVG paths are not perspective-warped individually.
- **Manual:** `2026-12-30.227`.

### 21.15 Vector path editing (basic)
In Vector tool:
- **Prev/Next stroke:** select a stroke.
- Edit nodes/handles.
- **Add/Delete node**
- **Smooth/Corner**
- **Close path**
- **Simplify** (reduces near-straight/tiny points)
- **Reverse path** (reverses point order and swaps handles; also reverses width profile when present)
- **Duplicate/Delete stroke**
- **Apply style** updates selected stroke.

Limited path-editing parity (no full pen/bezier workflow).

### 21.16 Gradient handles (basic)
- For selected shape with linear/radial gradient fill, Vector tool shows on-canvas handles (A/B for linear, C/R for radial, F focus for radial) plus the on-canvas gradient stop bar (queue 17 pass 2, see 21.15d).
- Drag handles to adjust gradient position/radius/focus; click the stop bar to add a stop, drag markers to change offset/reorder, Delete removes the selected stop.
- When Snap is enabled, handle drags snap to grid/center/node options; radial focus clamps inside the radius circle and radius clamps to at least 1.
- Arrow keys nudge the selected gradient handle (Shift = 10 px) or stop offset (Left/Right; Shift = 0.05).

### 21.17 Vector limits (current)
This is an Animate-class foundation slice, not full parity:
- no boolean shape merge/cut
- no paint-bucket gap closing
- no full pressure-sensitive art-brush engine beyond per-node width profiles, taper and saved brush presets
- SVG import covers editable text, pattern tiles, clipPath/mask geometry, <use> transforms, nested viewBox and basic filter primitives, but remains approximate (no luminance/alpha mask evaluation, pixel-exact pattern rendering, rotated text import, or full SVG filter parity); see 21.15f for limits
- gradient stop colors/alpha are edited in the panel stop list (on-canvas stop markers handle add/offset/reorder/delete); radial focus is a single clamped point (no separate focal radius)
- no full symbol/text engine parity yet
- vector multi-select + transform box exist (Shift-click / shape list buttons; 8 scale handles, rotation, pivot, single undo; box transform scoped to multi-selection)
- basic per-node stroke width profiles exist in Vector shapes panel

---

## CHAPTER 22: LIBRARY / SYMBOLS (ADVANCED FOUNDATION)

Symbols let you reuse animation/cycles.

### 22.1 Cycle from range / Capture as symbol
- **Cycle from range** captures the selected frame range as a reusable library symbol definition.
- **Capture as symbol** (same capture path) also captures the selected frame range as a normal library symbol definition/timeline.
- New captures use the normal symbol-definition/timeline system (source frames/layers/layerTimeline preserved; raster frames kept as fallback/compatibility cache). Legacy nested-overlay capture behavior is retired for new captures; old nested-overlay projects still load/edit/render.

### 22.2 Update frames
- Re-captures current From/To range into selected library symbol (updates source frames/layers/layerTimeline and fallback frames).

### 22.3 Symbol select / Name / Rename / Type
- Choose a library symbol, rename it, set type, and see frame count/type/info.
- Types (foundation): **Graphic** (syncs to main timeline time), **Movie Clip** (independent-loop foundation; deterministic tFloat timebase now, runtime independence/actions later), **Button** (state-frame foundation).

### 22.4 Library management panel
- The symbol list shows symbols grouped by folder with type, frame count, and instance-use count.
- Click a symbol in the list to select it.
- **Set folder** assigns the selected symbol to a folder (blank = root).
- **Move up / Move down** reorders symbols in the library.
- **Usage** shows where the selected symbol is used (scene/layer instance list in the status bar).
- **Delete** remains blocked while instance layers still use the symbol (retarget/remove instances first).

### 22.5 Button state (instance)
- For a selected button-symbol instance, choose Up/Over/Down/Hit state.
- Button instances render the mapped state frame (Up/Over/Down/Hit = frames 0-3 by default, or `buttonMap` when present) instead of auto-playing timeline frames.

### 22.6 Place instance
- Places selected library symbol as a symbol-instance layer (reusable instance with transform/timing/state).

### 22.7 Convert layer to symbol
- Captures active layer over From/To range as a new library symbol (single-layer source definition) and converts that layer into a symbol instance.

### 22.8 Apply (symbol or instance)
- If a symbol-instance layer is selected, Apply updates that instance (transform/timing/loop/blend/button state and can retarget it to selected library symbol).
- Otherwise Apply updates selected library symbol defaults.
- Loop mode supports Loop / Play once / Single frame.

### 22.9 Select symbol instance on stage
- With Move/Rotate/Scale tool, clicking a symbol instance on canvas can select its layer (hit-tested).

### 22.10 Play/Duplicate/Remove symbol
- Play/pause, duplicate, or remove selected library symbol.

### 22.11 Edit symbol / nested timeline
- **Edit symbol / Save symbol:** open any library symbol (including graphic symbols with source data) in an isolated edit context and save changes back.
- Saving stores source frames/layers/layerTimeline and regenerates fallback frames so placed symbol-instance layers (same symbol id) update live.
- **Retarget instance:** switches selected symbol-instance layer to currently selected library symbol (keeps instance transform).
- **Pick from layer:** selects library symbol used by current symbol-instance layer.
- **Find instance:** cycles selection to next layer instance that uses selected library symbol.
- **Remove symbol:** blocked while symbol edit is open or when instance layers still use that symbol (retarget/remove instances first).
- Placing/retargeting for instance use disables legacy overlay double-draw for that symbol.
- **Legacy nested overlay (old projects only):** existing nested-overlay symbols still load and render, and the nested controls (Frame/Length/Set key/Play/Loop) still edit that legacy overlay data. New captures no longer create legacy nested-overlay symbols; use normal symbol capture + symbol-instance layers/timeline instead.

### 22.12 Assets / Library panel (unified hub)
- One place to browse/manage Symbols, Props, Audio, Fonts, and Poses.
- Select a category tab to list assets in that category.
- **Insert / Use:** place/select/apply the selected asset (symbol instance, prop stamp selection, audio: library items use the **Use library audio for** target selector to place into Dialogue/Music/Fx track/Effect clip; existing track rows open import, font selection, pose apply).
- **Import / Add:** import/create an asset in the selected category (Audio imports reusable audio assets).
- **Replace:** update selected asset (symbol frames from range, prop image replace, pose replaced from current rig pose, fonts/audio import flow; library audio replaces content and updates all scene/FX copies referencing it).
- **Rename (Audio tab):** rename a library audio asset and update its scene/FX labels.
- **Remove:** remove/clear selected asset (symbol delete remains blocked while instances use it; built-in fonts are not removed; library audio removal leaves scene audio copies intact).
- Existing detailed controls (symbol transform, prop stamp settings, pose preset grid, audio mixer/waveform, font/text controls) remain available.

### 22.13 Symbol limits (current)
Foundation step only:
- vector-preserving symbol source definitions (source frames/layers/layerTimeline) with raster fallback, symbol IDs, instance layers, Graphic/Movie Clip/Button type field, button-state instance model, and basic edit-in-place symbol save-back exist.
- New captures use normal symbol definitions/timelines; legacy nested-overlay capture path is retired for new captures (old nested-overlay data still loads/edits/renders).
- Not yet full Animate-style Movie Clip runtime independence/actions or Button runtime hit-testing/events.
- Library management panel is compact (grouped list/folder/reorder/usage), not a full Animate-style library with drag-drop tree or cross-project transfer.
- Not yet live multi-instance stage preview semantics or full nested timeline parity.

---

## CHAPTER 23: AI ASSISTANT

### 23.1 Open AI
- Click **AI** button (top bar).
- The panel has a header (AI providers key button, Clear chat `+`, Close), a scrollable chat log, quick prompt chips (including Project status), a footer mode pill, and a multiline composer with Paste and Send.
- **Panel UI refresh:** AI Assistant and Director Coach share a polished theme — rounded gradient-accent glass panels, glowing brand orbs, grouped header actions, elevated chat bubbles/avatars, pill quick chips, focus-ring composer with gradient Send, gradient progress bar, card-style Director steps/suggestions and a sticky Director action bar. Layout adapts on mobile (edge-to-edge panels, scrollable body) and honors reduced-motion preferences.
- Enter sends; Shift+Enter inserts a new line. The composer grows up to 120px.
- Paste appends clipboard text (Clipboard API where permitted; otherwise use Ctrl/Cmd+V).
- While an answer is generating, the Send button becomes **Stop**; click it to cancel.
- The chat is saved in this browser (`localStorage`) and restored when the panel reopens.
- Clear chat starts a new conversation, erases saved history and restores the welcome message.

### 23.2 What AI can do
- Explains features.
- Tells you where to click.
- Gives QA/review feedback.
- Runs safe predefined actions (rig presets, camera shake/flash, FPS, playback, motion paths, etc.).
- Explains scene-script / rig-spec procedural previews, their dock, and the read-only guard (but cannot import a file for you — use **Open project**).

### 23.2a Message display, Copy, Forward and Regenerate
- Answers render as formatted chat bubbles (headings, bold, bullet/numbered lists, inline code, code blocks, links, scrollable Markdown tables and responsive Mermaid/ASCII/SVG diagram containers) with a timestamp and show animated thinking dots while generating.
- Hover or focus a message for **Copy** and **Forward**; the latest AI answer also has **Regenerate**.
- **Copy** writes the raw message to the clipboard (with a fallback when the Clipboard API is unavailable).
- **Forward** opens a menu: **Copy text**, **Send to Director Coach** (puts the message into the Director idea box and opens Director), and **Share...** when the browser supports Web Share.
- **Regenerate** re-asks the same prompt and replaces that answer in place. If the request is stopped, the bubble says "Stopped generating."
- A toast confirms copy, paste and clear actions.

### 23.2d Multi-provider AI routers, keys and response formatting
- **AI providers panel:** click the key button in the AI panel header. It lists Groq, Google AI Studio (Gemini), OpenRouter, Alibaba DashScope (Qwen), OpenCode Zen plus any custom OpenAI-compatible endpoint (label, base URL, optional key, manual model ids). Each provider has an enable checkbox, key field, **Save & discover** button, model summary (models / free / healthy / discovered age / best model) and a **Get key** link.
- **Key storage:** all provider keys are kept in this browser only (`localStorage` key `flipbook.ai.providers.v1`) and are never written into project files. Keys are sent to the provider's own API, or (only when direct browser access fails with a CORS/network error on an http(s) page) to the same-origin `/api/chat` server proxy for that one request; the server does not store or log them and can use provider env keys instead. **Clear all keys** removes every key, custom endpoint and health ledger.
- **Model discovery:** **Save & discover** (per provider) or **Discover all models** queries the provider's models endpoint (`/models`, or Google's native `v1beta/models`), drops non-chat models (embeddings, audio, image/video, moderation), detects free models (OpenRouter zero pricing / `:free` ids, provider free tiers) and scores capability (parameter size, model class, context length, recency). Discovered models persist per provider. A static fallback list is used before the first discovery.
- **Auto routing and failover:** candidates are ordered Preferred (pinned in the **Preferred model** select) > healthy > free > capability; paid models are only fallback. On HTTP 429/rate-limit or quota/billing errors the model is cooled down (Retry-After header or exponential backoff, stored in `flipbook.ai.health.v1`) and the router moves to the next free model or provider. 401/403 skips the rest of that provider's models; 404/model errors skip that model. The footer pill shows the active provider/model and failover attempts.
- **Streaming and no truncation:** direct provider requests stream SSE deltas into the bubble (DOM repaints throttled), use 4096 `max_tokens` for chat (3072 for Director plans), and auto-continue when a provider stops with `finish_reason: length` (up to 2 continuations). The server fallback `/api/chat` uses the same prompt constants from `js/ai-prompts.js` and 4096/3072 token limits.
- **Fallback order:** browser provider router (when a key exists); if direct calls fail with a CORS/network error on http(s), retry built-in providers through the same-origin `/api/chat` server proxy (browser-sent per-request key or provider env key; custom endpoints remain browser-direct); then `/api/chat` server Groq fallback; then built-in local assistant. A 401/auth/no-key error opens the AI providers panel instead of a browser `prompt()`. On `file://` or a plain static localhost server the proxy is unavailable and the error reports direct network failures plus server-proxy guidance.
- **Response formatting:** Markdown pipe tables render in horizontally scrollable `.ai-table-wrap` containers with padded, wrapping cells; Mermaid/flowchart/graph/dot fences, ASCII/flow diagrams and sanitized inline/fenced SVG render in responsive `.ai-diagram` containers that scale to the viewport width without clipping; code blocks scroll horizontally; action and suggestion buttons wrap in responsive flex rows with ellipsis where needed.
- **Limits:** live provider calls and free-tier quotas depend on each provider's CORS/network behavior and the visitor's keys; the `/api/chat` proxy only forwards built-in providers (custom endpoints stay browser-direct) and does not stream token-by-token through the proxy (it returns the completed reply); proxy env keys are read from OPENCODE_API_KEY, GROQ_API_KEY, GOOGLE_API_KEY/GEMINI_API_KEY, OPENROUTER_API_KEY and ALIBABA_API_KEY/DASHSCOPE_API_KEY. Discovery, routing and the proxy handler are verified with mocked provider responses in `scripts/test_ai_router.js`. Mermaid diagrams are shown as labeled diagram source blocks (not rendered to SVG); raw SVG is sanitized (scripts/handlers/foreignObject/iframes removed).

### 23.2b Project-aware answers and Project review
- Each request sends a live project snapshot (canvas size, FPS, frame count and current frame, current scene, tool, layers, procedural-scene flag) so online AI can answer state questions; the server injects it into the system context.
- Try the **Project status** chip or ask "What's in my current project?" for an instant local snapshot without needing online AI.
- Ask "Review my project", click the **QA review** chip, or say "audit my project" for an instant local Project review: snapshot, what looks good, issues to fix (short timeline, FPS extremes, missing/unkeyed rig, hidden/locked layers, missing camera keys/impact FX, playback running, read-only procedural scene) and tailored next steps.

### 23.2c Scene recipes (safe compound actions)
- Say "smash a popup", "kick the desktop window", "punch a popup" or similar: the assistant adds the popup/window target at (640, 270), plays a 16-frame rig kick/punch preset, and adds camera shake + impact flash (+ debris burst when the active layer is an unlocked raster).
- Say "make it more dramatic", "add drama" or "impact fx": adds camera shake + impact flash (+ debris burst on a raster layer).
- Recipes use only safe predefined actions and are refused on read-only procedural preview scenes.

### 23.3 What AI cannot do
- Cannot generate arbitrary drawings/images from text.
- Cannot run arbitrary code.
- Uses safe predefined app actions only.

### 23.4 AI key (Groq)
- Online AI asks for your Groq API key per visitor/tab.
- Key is used for the request and cleared on API errors.
- If deployment has server-side GROQ_API_KEY, that may be used as fallback.

### 23.5 AI troubleshooting
- If opened as file://, online AI will fail; use `vercel dev` or deployed HTTPS URL.
- If model/key fails, re-enter key.

### 23.6 How to use AI effectively
- Ask specific questions like "how do I move only one object?" or "how do I export transparent PNG?"
- Use quick chips if available.
- For scene planning (step-by-step checklist), use Director Coach instead.

---

## CHAPTER 24: DIRECTOR COACH

Director Coach helps plan a scene as a checklist/overlay.

### 24.1 Open Director Coach
- Click **Director Coach** button.

### 24.2 Director workflow
1. Write a scene idea (action/shot) in the text box.
2. Click **Generate Director Plan**.
3. Follow steps; use **Prep Step** to jump to the step time, select the Move tool when required, preset the required pose/motion and motion-path dropdown, then click the highlighted action button (+Rig / Desktop window / Impact FX / Stamp prop) if the step has one and click the red target.
4. Use **Previous**, **Skip Step**, **Restart** or **Hide Guide Overlay** as needed.
5. **Load Sample Plan** gives an offline example. If online generation fails (offline, no key, invalid reply), a labelled local quick plan is built from the idea keywords so you can keep working; retry Generate when online.

### 24.3 Director input rule
- Director expects a scene idea, not a question.
- Question-like input is redirected to AI chat.

### 24.4 Director panel parts
- Branded header with plan status line and Close icon.
- Scene idea text area with quick starter chips (Jump + popup smash, Toolbar bounce, Desktop dash) that fill the idea box; Ctrl/Cmd+Enter in the idea box generates the plan.
- Action row: Generate Director Plan / Load Sample Plan.
- Progress bar with completed-step count/percent.
- Scene score pill (plus QA warnings when present).
- Suggestions cards with Add buttons.
- Step checklist cards: each shows the step title plus time/tool/pose/motion chips; click (or focus and press Enter) to jump the playhead to that step time. Active/completed/skipped states are highlighted.
- Actions: Prep Step (jumps to the step time, selects Move for Move steps, presets required pose/motion and motion-path dropdown without mutating art; action-button steps still require clicking the highlighted +Rig / window / impact / stamp button), Previous, Skip Step, Restart (clears progress), Hide/Show Guide Overlay.
- A mismatched click explains what is missing (tool button, pose, motion, playhead time, distance to target, or clicking +Rig first for hero steps). Selections reset after each step. Completed steps flash a green confirmation ring.
- Plan + progress (current step, completed/skipped flags, sample/local labels) are saved in this browser (localStorage `flipbook.director.plan.v1`) and restored on reload.

---

## CHAPTER 25: SAVING, EXPORTING, AND FILE FORMATS

### 25.1 Autosave
- Edits are autosaved to browser-local IndexedDB about 1.5 seconds after the last change; large canvases can wait up to 6 seconds and heavy audio projects up to 8 seconds.
- The Project menu shows live Autosave status: pending, saving, saved with the save time, restored after reload, or failed.
- Switching tabs/apps (visibility hidden) or closing the page flushes a pending autosave immediately. On the next launch the latest autosave is restored automatically.
- If status reports a failure (for example storage is full or blocked), use **Save project** to write a file backup. **Versions** keeps recovery snapshots separately (Save project or Snapshot now; last 10; Recover saves a pre-recover snapshot first; Save note labels a selected snapshot; Export selected / Import move snapshots as `flipbook-snapshot-vN.json` / `flipbook-snapshots` archives; quota failures prune and retry or report an error without wiping existing history).
- This is convenience, not a replacement for file saves.

### 25.2 Save project (.flipbook.json)
- **Best for:** full editable backup/sharing.
- **Includes:** project structure (scenes, frames, layers, rigs, camera, props, etc.) in project format **v3** (`v: 3`, `format: "flipbook"`, `tlv: 1`), plus a project-level symbol `library`.
- **How:** click **Save project**.
- **Filename:** uses the current scene name (for example `My-Scene.flipbook.json`).

### 25.3 Open project
- Loads a saved `.flipbook.json` project.
- **Automatic migrations:** flat legacy projects (frames at top level), v1 projects without a version, v2 / timeline-v1 (`tlv: 1`) projects, and old nested-cycle projects (project-level symbols or layer `nest` data) are upgraded to v3 on open. Legacy `syms` lists are normalized to `symbols`; project-level symbols seed the v3 symbol library when a scene has none.
- **Validation:** malformed files show a plain-language reason in the status bar (invalid JSON, unrecognized file, no scenes, invalid canvas size, damaged symbol library/assets, or a project from a newer app version) instead of a generic failure.
- Also accepts external **scene-script JSON** and **rig-spec JSON** files (static or animated); those open as read-only procedural previews (see 25.12).
- **How:** click **Open project** and select file.
- **Drag & drop:** you can also drag and drop a `.json` project/pose-library file onto the app window to open/import it.

### 25.3a Drag & drop / paste images
- Drop an image file (PNG/JPG/WebP/GIF/SVG) onto the app to import it as a prop/stamp (scaled down to max 1024 px, stored as a canvas so it saves with the project).
- Paste an image from the clipboard (when not typing in a text field) to import it as a prop/stamp.
- **Other import routes:** **Import seq** turns multiple images into new frames on the active layer (sorted by filename); **BG Img** (Props & Stamps card) puts an image scaled to cover the frame on the bottom BG layer of the current frame; **Import file** (top bar) adds images to Props/Stamps as canvases, adds audio as an FX clip + audio asset library entry (with decoded duration), loads/selects fonts, routes video into Pose Capture as a reference clip, decodes 8/16/32-bit PSD/PSB layers in RGB/grayscale/CMYK/Lab modes (raw/RLE channels, bounds, opacity, visibility, blend, Unicode names, masks, clipping groups, hidden layers skipped, composite fallback) into scene layers, extracts AI/EPS/PDF text/fonts/path counts (including FlateDecode streams + ToUnicode CMaps) into text objects, and imports AI/EPS vector paths as editable vector shapes (flatten PSD adjustment/fill or linked smart-object layers in Photoshop first; see section 17.19). **Reference Image** is a tracing overlay only and is not exported. Project, pose-library, palette and font imports validate/parse JSON/data and show plain-language errors on failure.

### 25.4 Frame PNG
- **What:** single frame image export.
- **Good for:** thumbnails or quick sharing.
- **Alpha:** use Alpha checkbox for transparent background.
- **Parity:** uses the same deterministic frame-at-`tFloat` render contract as playback/video (`AvaRender`).

### 25.5 Spritesheet
- **What:** one image containing a frame range in a grid.
- **Good for:** game engines/pipelines.
- **Uses:** From/To range.
- **Alpha:** supported.
- **Parity:** each cell is rendered through the same per-frame contract.

### 25.6 PNG Seq (ZIP)
- **What:** one PNG per frame in a ZIP.
- **Good for:** external video editors/compositors.
- **Uses:** From/To range.
- **Alpha:** supported.
- **Parity:** each frame is rendered through the same per-frame contract.

### 25.7 Export clip
- **What:** video export of current scene range.
- **Uses:** From/To.
- **Format:** tries fast MP4 when supported; otherwise browser recorder (WebM/video).
- **Audio:** includes loaded audio tracks when possible.
- **Parity:** video frames are sampled by the same frame-at-time contract used by preview playback.

### 25.8 Export film
- **What:** exports all scenes in order as one video file.
- **Format:** tries fast MP4 path when supported; falls back to browser recording.
- **Parity:** film frames are sampled by the same frame-at-time contract.

### 25.9 Alpha exports
- Use Alpha checkbox for transparent PNG/Spritesheet/PNG Seq/Export HTML.
- Video export does not use the same transparent-alpha workflow.
- **Queue 50 (new):** Animated GIF supports 1-bit transparency; APNG supports full 8-bit alpha; the **Alpha video** button exports the robust transparent-video path (see 25.9a).

### 25.9a Animated GIF / APNG / Alpha video / Lottie (Queue 50 export extras)
- **Animated GIF:** exports the From/To range as an animated GIF89a (per-frame local palettes via median-cut quantization, LZW compression, Netscape loop extension). Frame holds map to GIF delays (centisecond resolution, minimum 20 ms). With **Alpha** checked, frames get 1-bit transparency (pixels below ~50% alpha become the transparent index). Uses the shared render contract (camera/layer timeline/captions sampled per frame). Good for short loops and platform sharing; large canvases or long ranges produce big files (256 colors per frame max).
- **APNG:** exports the From/To range as an animated PNG (`acTL` + per-frame `fcTL`/`fdAT`, dispose-op none, loop forever). Full 8-bit alpha per frame (no 256-color limit), hold timing preserved as delay fractions at scene FPS. Larger files than GIF; best for high-quality alpha loops. APNG has no audio track; export modal offers **Save audio WAV (range)** sidecar.
- **Alpha video:** exports a ZIP containing transparent PNG frames, **meta.json** (`flipbook-media-meta/1`, frame files/holds/labels/timings), optional **audio.wav** sidecar (range mix), and **encode-alpha.cmd/.sh** helper scripts. FFmpeg commands included:
  - `ffmpeg ... -c:v libvpx-vp9 -pix_fmt yuva420p` â†’ transparent WebM (+ audio when present)
  - `ffmpeg ... -c:v prores_ks -profile:v 4 -pix_fmt yuva444p10le` â†’ ProRes 4444 MOV (+ audio when present)
  - This is the one-command alpha+audio handoff path: browser clip/film recording stays opaque.
- **Lottie JSON (basic):** exports a Lottie 5.x document. Pure vector layers (vector shapes with a blank raster canvas, no FX/blend/mask/3D) become real Lottie shape layers (bezier path, solid/gradient fill, stroke, opacity, even-odd holes, variable-width stroke approximation) with basic timeline transform keyframes/camera mapping where available. Layers with raster content, rigs, symbols, text, masks, filter stacks, or blend modes are baked per frame through the shared contract as embedded PNG image slices with hold-accurate `ip`/`op` ticks; identical adjacent slices are merged. Complex tween easing graphs/non-linear camera and editable effect stacks are not native Lottie mappings (baked into pixels when needed).
- **Metadata for game engines (one-click):** PNG Seq ZIP now includes `meta.json` automatically; Spritesheet export shows a **Save JSON metadata** button; Alpha video ZIP includes `meta.json` + encode scripts. `AvaExportExtras.buildSpritesheetMeta` / `buildSequenceMeta` (window API) still produce `flipbook-media-meta/1` for tooling.

### 25.10 SVG frame / SVG seq (advanced)
- **SVG frame:** exports current frame as SVG using the same tFloat/camera/layer timeline sample as canvas exports. Vector paths/fills/gradients remain real SVG paths; editable text objects export as SVG text; raster/rig layers and caption/flash overlays are embedded as PNG images; camera transform and depth parallax are preserved.
- **SVG seq:** exports From/To range as SVG ZIP sequence with the same per-frame sample contract.

### 25.11 Export HTML (playback runtime)
- **What:** standalone HTML playback file for the selected frame range.
- **How:** frames are rendered through the shared deterministic contract (same as PNG/video sampling), then embedded as flattened images with simple play/pause/scrub.
- **Audio (queue 36 pass 2):** when the scene has audio, the range mix is rendered offline with the shared mixdown engine and embedded as a WAV data URI in a hidden `<audio id="au">` element. The runtime starts/pauses audio with playback, seeks it on frame scrub, and restarts it on loop wrap; the footer notes "Audio mix included."
- **Limit:** not a full interactive/actions runtime; embedded WAV makes longer ranges larger.

### 25.11 Export timing and audio behavior
- Video frames are sampled continuously at scene FPS (fractional timeline interpolation included), with total duration and audio timing preserved.
- Audio support depends on browser/export path. Fast MP4, WAV range sidecar and HTML playback share the offline mixdown engine; live MediaRecorder film recording captures the live audio graph.
- Procedural scene-script scenes render from their script on playback/export and mix their `audio_cues` through the FX bus (honors FX volume, mute and pan).

### 25.12 Importing scene scripts and rig specs (procedural previews)
These are JSON descriptions rendered on demand, not editable frame data. Open them with **Open project**.

**Scene-script film spec**
- Recognized keys (examples): `project_id` / `animation_id`, `total_steps` (or `total_frames` / `duration_seconds` / `duration_sec` / `duration`), `fps` / `frame_rate` / `step_sec`, `acts`, `captions`, `follower_keyframes`, `comments`, `flash_times_sec`, `playback_speeds`, `audio_cues`, `stage`/`canvas`, `style`.
- Opens as one scene named after the project, a single **Scene Script** layer, and one frame per step.
- Playback/export draw the procedural film: hero rig beats, HUD follower pill, acts/backgrounds, captions, comments, flash frames, camera shake, stairs/props and title cards. FPS is fixed by the script.
- **Scene-script dock** (appears under the timeline only while a script scene is active):
  - **Act buttons:** jump to each act's start frame.
  - **Restart:** jumps to step 0.
  - **Speed buttons:** default 0.5× / 1× / 2× / 4× (from `playback_speeds`); changing speed mid-playback keeps the clock continuous (no jump).
  - **PRINT SPEED strip:** one thumbnail per second of film time with follower count; thumbnails draw lazily and refresh after fonts load. Click a thumbnail or use the mouse wheel over the strip to jump to that second.
  - **Readout:** step/total, time/duration, current second, live follower count; active second and act auto-highlight and auto-scroll.
- **Audio cues:** `audio_cues` entries accept `time_sec` / `time` / `sec` / `step`, or a `step_range` with `every_steps_before_55s` / `every_steps_after_55s`, plus `type` and `freq_hz`. Cues fire in playback and are included in exports through the FX bus.
- **Save project** writes the original spec back as the scene's `sceneScript` (frames are not baked) so reopening restores the procedural preview and dock. **Copy scene** keeps the script live. Autosave pauses for procedural scenes so it does not overwrite a working project.

**Rig-spec JSON**
- Static rig spec (`canvas` + `joints` + `render_order`): opens as one static art frame in a single **Stickman** layer.
- Animated rig spec (`canvas` + `local_walk_cycle_keyframes_24f` or `timeline_keyframes`, plus `fps`, optional `environment`, `walk_mechanics`, `canvas.camera`, props, `interpolation`): opens as a procedural scene with one frame per timeline frame at the spec FPS, rendered with layered environment, camera, birds, particles, props/phone/stand, outlines and bezier easing.

**Read-only guard on procedural scenes**
- Drawing/editing, frame/layer/camera/timeline/range operations, rig/pose edits, stamps, debris, shatter, smear, trail, backdrops, paste, rotation/spin, FPS changes/presets and similar mutations are blocked with a notice ("This is a procedural scene preview (read-only)...").
- Playback/scrubbing, Copy scene, Save project, and Export clip/film/PNG/Spritesheet still work.
- To change a procedural scene, edit its JSON and reopen it; click **New** or **New at size** to start a drawable project.

---

## CHAPTER 26: KEYBOARD SHORTCUTS QUICK REFERENCE

### 26.1 Playback and navigation
- **Space:** Play/Stop.
- **Left Arrow:** Previous frame.
- **Right Arrow:** Next frame.
- **Home:** First frame.
- **End:** Last frame.
- **N:** New frame.
- **D:** Duplicate current frame.
- **I:** Toggle onion skin.

### 26.2 Tool shortcuts
- **B:** Brush
- **E:** Eraser
- **G:** Fill
- **L:** Line
- **R:** Box
- **O:** Ellipse
- **X:** Text
- **M:** Move
- **T:** Rotate
- **S:** Scale
- **A:** Lasso
- **P:** Stamp
- **Y:** Beam

### 26.3 Brush size
- **[** : decrease brush size
- **]** : increase brush size

### 26.4 Edit/history
- **Ctrl/Cmd+Z:** Undo
- **Ctrl/Cmd+Y** or **Ctrl/Cmd+Shift+Z:** Redo
- **Ctrl/Cmd+C:** Copy frame
- **Ctrl/Cmd+V:** Paste frame
- **Paste image (clipboard):** when not typing in a text field, pasting an image imports it as a prop/stamp.

### 26.5 View
- **0:** Fit canvas to view
- **Mouse wheel over stage:** Zoom in/out

### 26.6 Practical shortcut habit
For smooth action: use Duplicate frame, Onion skin, small pose changes, camera easing, and Action Polish (smear/trail/hit-freeze).

---

## CHAPTER 27: RECIPES - HOW TO GET SPECIFIC RESULTS (STEP BY STEP)

This chapter gives practical "do this to get that" workflows.

### 27.1 Move only one object (when many objects are on screen)
Goal: move one object without moving the whole drawing.

Best method (cleanest):
1. Put that object on its own layer before animating.
2. Select that object's layer in Layers list.
3. Use Move/Rotate/Scale, Tween active layer, Layer Transform Keyframes, or Motion path -> Apply Path.
4. Other layers stay in place.

If object is already drawn with others on same layer:
1. Choose **Lasso (A)**.
2. Draw around the object.
3. Release. The app cuts selection into a new layer and switches to Move.
4. Select that new layer.
5. Animate it.
6. If cut picked extra background: Undo (Ctrl/Cmd+Z), try tighter lasso, or manually erase/fix.

### 27.2 Make a simple frame-by-frame animation
1. Draw frame 1 with Brush.
2. Click **Duplicate** (or New frame).
3. Turn **Onion** on.
4. Make a small change.
5. Repeat.
6. Press **Play** (or Space).

### 27.3 Make an object bounce across the screen (no redrawing every frame)
1. Put object on its own layer.
2. Select that layer.
3. Position object at start.
4. Choose Motion path = **Damped bounce** (or Parabolic arc).
5. Set Frames (e.g. 16).
6. Click **Apply Path**.
7. Play.

### 27.4 Make a smooth camera pan and zoom
1. Go to start frame.
2. Set Camera Centre X/Y, Zoom %, Angle.
3. Click **Set key** (camera).
4. Go to later frame.
5. Adjust camera values.
6. Click **Set key**.
7. Set Camera easing to **Ease in-out** (or custom cubic).
8. Scrub/play.

### 27.5 Make a camera follow a rig
1. Add/select a rig.
2. In Camera section, enable **Follow rig**.
3. Choose Follow target and Socket (e.g. hip).
4. Play and adjust.

### 27.6 Animate a stickman punch/kick quickly
1. Click **+ Rig**.
2. Pose frame 1 and click **Keyframe pose**.
3. Move to a later frame.
4. Change pose (drag joints; use IK on hands/feet).
5. Click **Keyframe pose**.
6. Use **Int. Rig Poses** if needed.
7. Add **Impact shake** / **Impact flash** / **Hit-freeze** at impact frame.
8. Play.

### 27.7 Attach a prop to a rig hand and throw it
1. Import/select a prop.
2. Select rig layer.
3. Click **Attach prop to R hand** (or L hand) or use socket attach.
4. Animate pose.
5. Click **Throw Prop** when needed.

### 27.8 Add text/caption to a shot
1. Go to frame where caption should appear.
2. In Captions, type text.
3. Set Length in frames, Align, Style, Animation, Anim frames.
4. Click **Add at this frame**.

### 27.9 Add dialogue and lip-sync
1. Click **Dialogue** and import audio (or use a library item from the Assets > Audio tab, or Record from the microphone).
2. Put mouth on its own layer.
3. Capture mouth shapes using the 8 slots (Shut/Small/Mid/Wide/Round/Teeth/Frown/Smile) on frames showing each shape.
4. Set From/To range (frames with holds use their real scene timing).
5. Adjust Sensitivity.
6. Click **Apply to range** (confirm overwrite). The viseme-v2 analyzer maps acoustic features to your saved shapes; shapes and metadata are saved in the project.

### 27.10 Add music and sound effects
Music:
1. Click **Music** and import audio.
2. Adjust Music vol/pan/delay/mixer.

Effect at specific frame:
1. Go to frame.
2. Click **+ Effect here**.
3. Choose sound file.

### 27.11 Export a transparent PNG frame
1. Go to desired frame.
2. Check **Alpha**.
3. Click **Frame PNG**.

### 27.12 Export a transparent PNG sequence for editing in another app
1. Set From/To range.
2. Check **Alpha**.
3. Click **PNG Seq**.
4. Unzip the downloaded ZIP in your editor pipeline.

### 27.13 Export a spritesheet for a game
1. Set From/To range.
2. Decide if you need transparency (Alpha).
3. Click **Spritesheet**.

### 27.14 Export a video clip of one scene
1. Set From/To if needed.
2. Make sure audio is loaded if you want sound.
3. Click **Export clip**.

### 27.15 Export a full film of all scenes
1. Arrange scenes with Scene arrows and scene dropdown.
2. Use **Preview film** to check.
3. Click **Export film**.

### 27.16 Create a loop animation
1. Make your frames.
2. Make last frame match first frame for seamless loop (or plan the cycle).
3. Enable **Loop**.
4. Play to test.
5. Export clip/film as needed.

### 27.17 Use onion skin for clean frame-by-frame
1. Turn Onion on (timeline checkbox or onion settings).
2. Set Onion frames (1-3).
3. Choose Onion mode (Active layer is less cluttered).
4. Duplicate frame and make small changes.

### 27.18 Make fast action feel stronger
At impact/fast frame, use:
- **Smear frame** for speed smear.
- **Motion trail (3f)** for ghost trail.
- **Hit-freeze (3f)** for impact pause.
- **Impact shake / Impact flash / Debris burst** for impact energy.

### 27.19 Use the starter AvA template
1. Click **Starter template: Desktop fight (AvA)**.
2. Confirm/understand it replaces current project (save first if needed).
3. Modify poses, frames, camera, and effects.

### 27.20 Use AI to help you do a task
1. Click **AI**.
2. Ask a specific question (example: "How do I make camera zoom slowly?").
3. Follow the steps.
4. If it can run a safe action, confirm you want that action.

### 27.21 Use Director Coach for a scene plan
1. Click **Director Coach**.
2. Write a scene idea (not a question).
3. Click **Generate Director Plan** (if offline a local quick plan loads).
4. Use **Prep Step** for each step (it sets the step time, Move tool when needed, pose/motion check preset and dropdown), click the highlighted action button if required, then click the red target; or click a step to jump to its time.
5. Use Previous / Skip Step / Restart or Hide Guide Overlay as needed. Progress is saved in the browser.

---

## CHAPTER 28: TROUBLESHOOTING, KNOWN LIMITS, AND IMPORTANT NOTES

### 28.1 AI says local file / CORS / 404
- Cause: app opened in a way that cannot reach `/api/chat`.
- Fix: open via deployed URL or run locally with `vercel dev` so `/api/chat` exists.

### 28.2 Director returns invalid plan / 502
- Retry with a clear scene idea (not a question).
- Check Groq key/model availability.
- If needed, use AI chat for guidance.

### 28.3 Video export fails
- Browser codec support varies.
- Try another browser.
- Try shorter range.
- Use PNG Seq/Spritesheet as fallback.

### 28.4 No sound in export/playback
- Make sure audio files are imported.
- Make sure browser allows playback.
- Some exports depend on supported recorder/encoder paths.

### 28.5 Saved project missing some media
- Use **Save project** for full project JSON.
- Also keep original imported media files when possible.

### 28.6 Lasso cut grabbed too much
- Undo (Ctrl/Cmd+Z).
- Try a tighter lasso.
- Or manually erase/fix on the new/original layer.
- Best practice: draw moving objects on separate layers from the start.

### 28.7 Motion moved the whole drawing
- You probably animated the shared layer.
- Fix: select only the object's layer (or rig layer) before applying Move/Tween/Motion Path/Transform keyframes.

### 28.8 Fill leaks out of lines
- Lower **Fill tol**.
- Increase **Gap close** slightly.
- Close gaps manually.

### 28.9 I can't find the side panel
- Click **Panel** in top bar (especially on mobile).
- Scroll inside the side panel.

### 28.10 Current limits (important)
- No full bone/mesh IK rig.
- No full Animate-style Movie Clip/Graphic/Button symbol authoring system (vector-preserving symbol definitions, type field, and button-state foundations exist; runtime actions/hit-testing/library management still limited).
- No 3D/parallax camera.
- No full shape boolean/paint-bucket workflow.
- No node compositor.
- No arbitrary AI image generation.
- Shape tween/physics are still basic.
- Vector paths support editable Bezier nodes, fills/gradients, and SVG frame/sequence export (see roadmap), but not full parity.
- Deterministic render/export contract is in place for preview playback, Frame PNG, Spritesheet, PNG Seq, Export HTML playback, SVG frame/sequence sampling, and video/film export (`AvaRender` frame-at-`tFloat`). The editor canvas remains an un-cammed workspace view (camera box guide); playback/export render the camera result. SVG still embeds raster/rig layers and caption/flash overlays as PNG images and does not vectorize every editor overlay/effect.
- Imported scene-script and rig-spec scenes are read-only procedural previews with one render layer; edit the JSON and reopen rather than editing frames in the studio.

### 28.11 Master reference note
Whenever any UI/feature changes in the app, the in-app manual source (`USER_MANUAL_SECTIONS` in `js/app/08-frames-manual-boot.js`) should be updated and its `USER_MANUAL_VERSION` bumped, this `MASTER FLIPBOOK ANIMATION STUDIO.md` guide should be updated, the AI knowledge in `js/ai-assistant.js` (local KB) and `api/chat.js` (online prompt) should be refreshed, and `index.html` and `Flipbook Studio.html` must stay synced.

---

## APPENDIX A: QUICK GLOSSARY

- **Alpha:** transparency (no background).
- **Autosave:** automatic browser-local save.
- **Blend mode:** how a layer mixes with layers below (Multiply, Screen, etc.).
- **Camera key:** saved camera position/zoom/angle at a frame.
- **Caption:** on-screen text overlay.
- **Chroma:** color fringe/chromatic aberration effect.
- **Easing:** how motion accelerates/decelerates (linear, ease in-out, custom cubic).
- **Exposure/Hold:** how long a frame is shown.
- **FPS:** frames per second.
- **Frame:** one step/image in the animation timeline.
- **From/To:** selected frame range.
- **IK:** inverse kinematics (drag hand/foot and elbow/knee bends automatically).
- **Keyframe:** saved value at a frame.
- **Lasso cut:** selects pixels and cuts them to a new layer.
- **Layer:** separate drawing stack level.
- **Motion path:** preset path used to move a layer over frames.
- **Onion skin:** ghost view of previous/next frames.
- **Raster:** pixel-based drawing.
- **Rig:** stickman poseable character layer.
- **Scene:** a separate sequence inside the project/film.
- **Span:** timeline interpolation range between keys.
- **Spritesheet:** many frames placed in one image grid.
- **SVG:** vector image format.
- **Timeline:** bottom area controlling frames and playback.
- **Tween:** generated in-between motion.
- **Vector path:** editable shape made of points/curves.

---

## APPENDIX B: QUICK "WHAT THIS WEB APP HAS" INVENTORY

This is a compact inventory checklist of everything the app includes.

### Project and file
- New project, New at size, Open project, Save project (.flipbook.json), autosave; Open project also imports scene-script JSON and rig-spec JSON as read-only procedural previews.

### Scenes
- Add scene, copy scene, rename scene, reorder scenes, delete scene, preview film, export film.

### Drawing/transform tools
- Brush, Eraser, Fill, Line, Box, Ellipse, Text, Move, Rotate, Scale, Lasso, Stamp, Beam.

### Tool options
- Color, brush size, smoothing, beam length, fill tolerance, gap close, rotate CW/CCW, X-spin/Y-spin, swatches.

### Timeline/frame
- Play/stop, play from here, scrub, frame picker, prev/next, FPS, 12/24 presets, 12/24 dual track, auto-key, multi-frame edit/Apply to selected, loop, new/duplicate/delete/copy/paste frame, hold +/-, frame labels/notes/tags, multi-frame click/Shift/Ctrl selection and drag-box selection, thumbnail drag-reorder, reverse/duplicate/insert/remove/copy/paste/tag range.

### Layer/timeline animation
- Layer transform keys, spans (Motion/Classic/Shape), easing/custom cubic, auto spans, hold only, clear track, motion editor graph.

### Layers
- Raster/rig/folder layers, rename, visibility, hold/static, lock, solo, guide, mask, opacity, blur, chroma, blend modes, reorder, merge down, duplicate layer, copy to range, reset transform, show/hide all, parent/socket bind, live mask, folder grouping.

### Stage/view helpers
- Onion skin, grid, snap grid/center/nodes, guides, wireframe, paper color, reference image, fit/zoom.

### Camera
- Camera X/Y/zoom/angle, set/remove/clear key, jump camera keys, easing/custom cubic, follow rig/target/socket, camera shake options, show cam box.

### Motion
- Motion path presets, apply path, tween active layer, layer transform keyframes.

### Rigging
- Stickman rig, IK drag, pivot pin, pose keyframe/clear/reset/interpolate, flip pose/bend, duplicate rig, squash/stretch, limb stretch, prop attach/detach/throw/auto pickup, pose presets import/save/delete.

### VFX and polish
- Impact shake, impact flash, debris burst, add window/popup, glow, backdrops, UI stamps, smear frame, motion trail, hit-freeze, starter AvA template.

### Text/captions/shape FX
- Captions with animation, text tool settings, motion blur/chroma, shape tween (basic).

### Props
- Import/remove/stamp props, size/rotate/flip/silhouette.

### Audio
- Dialogue/music/fx track import, effect clips at frames, waveform, volumes, mute, pan, scene fade, per-track solo/fade/trim, sound delay.

### Lip-sync
- 8-slot mouth/viseme capture (Shut/Small/Mid/Wide/Round/Teeth/Frown/Smile), sensitivity, hold-aware viseme-v2 apply to range, clear shapes; saved shapes and metadata persist in project JSON.

### Audio library and recording (queue 37 pass 2)
- Assets > Audio tab: reusable audio asset library (name/kind/duration/size/usage), Use to Dialogue/Music/Fx track/Effect clip, Replace, Rename, Del; persisted in project JSON. Microphone Record row with target selector (WAV-normalised recordings join the library).

### Vector/SVG (advanced)
- Vector fills/gradients, stroke style/width profiles, node/path editing, shape transform, SVG import/frame/sequence export.

### Library/symbols (foundation)
- Capture range as symbol, place instance, convert layer to symbol, edit/save symbol, nested cycle basics.

### AI/help
- AI assistant panel, safe actions, Director Coach planning panel, in-app Manual.

### Procedural previews
- Scene-script films (acts, captions, follower HUD, audio cues, speed/PRINT SPEED dock), static and animated rig specs; read-only edit guard, fixed script FPS, script preserved by Copy scene and Save project.

### Export
- Frame PNG, spritesheet, PNG seq ZIP, export clip, export film, SVG frame/seq, alpha for image exports.

---

## APPENDIX C: BUNDLED DEMO (GOOD FOR PRACTICE)

The project includes a demo reel file: `3-view-club.flipbook.json`.

How to use it for learning:
1. Click **Open project**.
2. Open `3-view-club.flipbook.json`.
3. Play it.
4. Inspect layers, frame labels, camera keys, rig poses, audio clips, and effects.
5. Try changing one thing (for example camera, caption, or a prop) and export a clip.

This is a good way to learn how a complete project is structured.


---

## PRODUCTION WORKFLOW ADDITIONS (2026-12-28)

- **Exposure sheet bar (above frame cards when Tracks is expanded):** structured beat select + Mark beat + ANT/BRK/CON/IMP/HLD/REC/KEY preset buttons + Clear, previous/next beat jump, Hold field + Set hold for the selected frames or From/To range, and an exposure info readout. Frame cards distinguish held frames (amber underline), layer keys (pink outline), interpolated spans (hatched) and beat badges. Beat/label cues are also drawn on the audio waveform alongside FX clip markers.
- **Workspace undo/redo:** hold changes, beats/labels/comments/colors, frame insert/duplicate/delete/move/reorder, range insert/paste/remove/tag, hit-freeze and smear frame inserts push a workspace snapshot onto the normal Undo/Redo stack.
- **Symbols:** Scale X / Scale Y fields with Keep proportions, Break link (this instance) which bakes the symbol animation into independent raster frames on the layer, and Replace everywhere which repoints all matching instances across scenes and nested symbol sources. New fields persist in project JSON.
- **Vector cleanup:** Vector Path > Stroke cleanup applies non-destructive thickness %, smoothing % and optional recolor to selected strokes (or all active frame/layer strokes); Reset to original restores stored original geometry/style. Originals are saved with vector data.
- **Waveform cue editing:** in the Audio card, drag beat markers, red FX clips, or custom marker pins (bottom lane) on the waveform to move them with frame snapping; drag an FX clip's right edge to trim duration to a frame boundary; drag inside a From/To region to move the whole range (undoable). Use the Cue bar under the waveform to select a beat/FX/marker cue and edit its Name (beat label, FX clip name or marker label), Frame, marker Color, FX Dur, Fade in and Fade out, apply, or delete it (all undoable). + Marker adds a custom marker at the current frame using the Name/Color fields; markers persist in project JSON (`waveMarkers`) and round-trip through pack/unpack. FX clip trim, clip volume and linear fades (clamped to the clip, non-overlapping) are applied by the shared `AvaAudioMix.clipPlan` path in preview, WAV range/sidecar export and MP4/WebM export, with the FX track fader, mute/solo and scene fades applied around them; clip fades persist in project JSON. Scene audio cues route through the FX track fader, mute/solo, pan and scene fades in preview, video export and WAV range/sidecar export (video export no longer applies FX volume twice and WAV no longer bypasses the FX track). WAV range/sidecar export schedules scene audio cues at their exact scene time (fixed 20 ms drift) and slices sub-ranges at the selected start frame. Limits: clip fades are linear only, trim is from the clip start only, and there is no waveform-level fade handle.
- **Exposure timing and key transfer:** the Exposure strip adds a Span easing selector (Linear / Ease in / Ease out / Ease in/out) with Apply ease and Clear span for a contiguous selected range on the active layer, plus Copy key, Paste key over selected frames, and Move key right for the active layer's transform key.
- **Action helpers, compare and stage overlays:** FX > Action Beats, Compare & Preflight provides Squash, Stretch, Smear and Reset (editable transform keys on non-rig layers; rig layers use rig squash/stretch), side-by-side compare against previous/next beat key or the imported reference image, and editor-only on-canvas overlays: Key ghost (tinted previous/next active-layer key pose) and Motion arc (sampled path with key dots).
- **Actionable preflight:** preflight issues that point at a frame/layer include a Go to button (jumps to that frame and layer and opens the relevant card), and fixable issues include a shortcut: Delete blank frame(s) (removes visually blank exposures, undoable), Break missing link(s) (turns missing symbol instances into editable raster layers, undoable), and Clear guide/hidden flags (unhides/un-guides layers, undoable). Preflight remains advisory and reports format limitations.
- **Preflight:** reports scene stats, missing symbol links, blank frames, guides/hidden layers, baked effects/masks, rig/vector counts, audio presence, beat cues and per-format preservation/limitation notes (Project JSON, PNG/spritesheet, WebM/MP4, GIF/APNG, SVG, Lottie, standalone HTML) plus import limits.

---

## FINAL NOTE

This guide is meant to be your master reading reference. When you need to do something specific, use the Table of Contents, then follow the matching chapter and the Recipes chapter. For the most current in-app reference, also open the **Manual** button inside Flipbook Studio.
