# MASTER FLIPBOOK ANIMATION STUDIO
## Complete Reading Guideline (Master Reference)

Version basis: in-app manual `2026-12-24.4` (Flipbook Studio) + AI Assistant/Director UI refresh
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
- **What it does:** exports the current frame as a PNG image.
- **Alpha behavior:** if **Alpha** is checked, background is transparent.
- **How to use:**
  1. Go to the frame you want.
  2. Check or uncheck **Alpha** depending on whether you want transparency.
  3. Click **Frame PNG**.

### 4.5 Spritesheet
- **What it does:** exports the selected frame range (From/To) into one PNG spritesheet grid.
- **Alpha behavior:** if **Alpha** is checked, background is transparent.
- **How to use:**
  1. Set **From** and **To**.
  2. Set **Alpha** on/off as needed.
  3. Click **Spritesheet**.

### 4.6 PNG Seq
- **What it does:** exports the selected frame range (From/To) as individual PNG files inside a ZIP.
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
- **How to use:** select Scale (`S`), drag on canvas. Adjust Pivot X/Y first if needed.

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

### 6.9 Color swatches
- **What they do:** quick preset colors.
- **How to use:** click a swatch to select that color.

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
- **Add span:** creates an interpolation span between From and To frames (creates keys at endpoints if missing).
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
- **What the graph shows:** sampled timeline values with key diamonds, frame ticks, a playhead, and value labels.
- **How to use:**
  1. Click **Motion editor**.
  2. Pick a Property.
  3. Click a key diamond (or frame position) to jump/select a key.
  4. Drag a key diamond up/down to edit its value in one undo step (converted to radians for Rotation, clamped 0-1 for Opacity).
  5. Use Key dropdown and `â—€ Key` / `Key â–¶` to jump between keys.
  6. Edit Value and press Enter or click Add key / Update key to create or update a full transform key with that property and selected ease.
- **Easing in motion editor:** edits the key at the current frame and any explicit outgoing span starting at that key. If the frame has no key yet, chosen ease is stored when Add key creates one.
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
- **What it does:** reverses frame order inside the From/To range and remaps timeline/camera/FX/flash markers in that range.

### 7.25 Duplicate range
- **What it does:** duplicates the From/To frame range and appends the copies to the end of the scene.

### 7.26 Insert / Remove range
- **Insert range:** adds blank frames after To, matching the From/To frame count, and shifts layer timeline keys/spans, camera keys, legacy layer keys, FX clips, flashes, captions and frame range selection forward.
- **Remove range:** deletes the From/To frames (keeps at least one frame), drops keys/clips on those frames and shifts later ones back; captions are trimmed/dropped if they no longer cover a frame.

### 7.27 Copy / Paste range
- **Copy range:** stores the From/To frames.
- **Paste range:** inserts independent copies after the current frame (requires same layer count).
- **Behavior:** timeline keyframes/spans, camera keys, legacy layer keys and scene FX/flash/caption markers shift to stay attached to their frames.

### 7.28 Multi-frame selection
- **How:** click a frame then Shift+click another frame to select the contiguous range.
- **Result:** From/To fields update and selected thumbnails are outlined.
- **Also:** typing From/To highlights the selected range.

### 7.29 Tag range
- **What it does:** applies the current Label field (if non-empty) and Tag color to every frame in the From/To range.

### 7.30 Hold + / Hold -
- **What they do:** change how long current frame is held (frame exposure).
- **Display:** shown as xN on thumbnail.

### 7.31 Frame thumbnails
- **Click:** select frame.
- **Shift+click:** select a contiguous From/To range (outlined).
- **Shows:** hold count, camera-key marker, FX marker, label (when set), and layer timeline marker strip when keys/spans are present.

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
- **Opacity slider:** controls layer opacity.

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

### 9.4 Onion tint
- **What it does:** tints onion ghosts (helps distinguish previous/next).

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
- **How to use:**
  1. Click **Import** in Reference image section.
  2. Choose an image.
  3. Adjust opacity so you can trace/compare.
  4. Draw on your real layers.
  5. Click **Remove** when done.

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

### 11.2 Set camera key
- **What it does:** creates/updates a camera key at current frame.
- **How to use:**
  1. Go to a frame.
  2. Adjust Centre X/Y, Zoom %, Angle.
  3. Click **Set key**.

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
1. Click **+ Rig** in Layers section.
2. A rig layer is added above current layer and tool switches to Move for posing.

### 14.3 Posing on canvas
- Drag joints directly on canvas.
- Hand/foot drags use IK (elbow/knee auto-bend).
- Double-click a joint to pin it as pivot.
- Alt+Click a hand/foot/elbow/knee (or use Flip Bend) to switch bend direction.

### 14.4 Rig appearance controls
- **Stroke:** rig line color.
- **Width:** line thickness.
- **Head:** Solid or Hollow ring.
- **Scale %:** body scale.

### 14.5 Pivot X / Y
- Pivot point for rotate/scale transforms (also useful for non-rig transforms).

### 14.6 Rig keyframe controls
- **Keyframe pose:** saves current rig pose as an explicit key at current frame.
- **Clear pose key:** removes the explicit pose key at the current frame so the rig falls back to the previous keyed pose or the layer default pose.
- **Reset pose:** resets the rig to a default pose and stores it as the current pose/default for the layer.
- **Pose key status:** panel shows whether current frame is an explicit pose key, inherited from a previous keyframe, or using the layer default.
- **Int. Rig Poses:** interpolates rig poses between keyed poses.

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

### 15.2 Save pose
- Saves current pose as a preset.

### 15.3 Delete pose
- Deletes selected/custom pose preset.

### 15.4 Import poses
- Loads a pose-library JSON (like Gemini pose presets).
- Maps it to this app's rig joints.
- Adds buttons you can apply to a selected Rig layer.
- Auto-adds any pose names referenced by beats/keyframes that are missing from the library so referenced poses are not lost.
- Imported poses are scaled to match the app rig size.
- Older imported poses auto-rescale when you click them (or re-import).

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
- Quick background options (e.g. none/room/space/grid as available in UI).
- Use **Add/Change Backdrop**.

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
- **Text input:** the text content.
- **Font:** choose font.
- **Size:** text size.
- **Outline:** adds black stroke for readability.
- **Text tool:** then use Text tool and click canvas to place text.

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

### 17.4 Shape tween (basic)
Shape tween morphs a simple shape from one form to another.

Workflow:
1. Draw a shape.
2. Select with Lasso.
3. Click **Set Shape A**.
4. Modify/draw target shape on same layer.
5. Click **Shape Tween** to generate frames.

Tips:
- Best for simple shapes.
- Use same layer.
- Keep shapes simple for better results.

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

### 19.4 Basic track controls
- **Fx vol / Music vol:** volume sliders (saved per scene).
- **Mute dialogue / Mute music / Mute fx:** mute checkboxes.
- **Dialogue pan / Music pan / Fx pan:** stereo pan controls.
- **Scene-wide Fade in / Fade out (s):** applies to whole mix in playback and fast export.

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
Buttons: **Shut**, **Small**, **Mid**, **Wide**.

How to capture:
1. Create/select a mouth layer.
2. Draw the mouth in "Shut" shape on a frame.
3. Click **Shut** to save that shape.
4. Repeat for Small, Mid, Wide on frames showing each shape.

### 20.3 Apply lip-sync
- **Sensitivity:** controls how strongly audio maps to shapes.
- **Apply to range:** applies to From/To range (dialogue track needed).
- **Clear shapes:** resets saved mouth shapes.

How to apply:
1. Set **From** and **To** range.
2. Make sure dialogue audio is imported.
3. Adjust **Sensitivity**.
4. Click **Apply to range**.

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
- **SVG frame** exports current frame as SVG file.
- Vector paths/fills/gradients remain real SVG paths.
- Raster/rig layers and overlays are embedded as images.
- Camera transform is preserved.

### 21.5 SVG sequence export
- **SVG seq** exports selected From/To range as an SVG ZIP sequence (one SVG per frame), preserving vector paths.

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
- For selected shape with linear/radial gradient fill, Vector tool shows on-canvas handles (A/B for linear, C/R for radial).
- Drag handles to adjust gradient position/radius.
- When Snap is enabled, handle drags follow same grid/center-edge snapping as other pointer tools.

### 21.17 Vector limits (current)
This is an Animate-class foundation slice, not full parity:
- no boolean shape merge/cut
- no paint-bucket gap closing
- no pen-pressure/custom brush stroke profiles
- no full SVG import fidelity (patterns, clip/mask paths, <use> instances, text, filters, nested viewBox scaling)
- no on-canvas gradient stop/opacity handles (edit stops in panel list instead)
- no full symbol/text engine parity yet
- vector multi-select basics exist (Shift-click / shape list buttons)
- basic per-node stroke width profiles exist in Vector shapes panel

---

## CHAPTER 22: LIBRARY / SYMBOLS (ADVANCED FOUNDATION)

Symbols let you reuse animation/cycles.

### 22.1 Cycle from range / library symbol
- Captures selected frame range as a reusable library cycle (graphic symbol foundation) with its own transform/play state.

### 22.2 Update frames
- Re-captures current From/To range into selected library symbol.

### 22.3 Symbol select / Name / Rename
- Choose a library symbol, rename it, and see frame count/info.

### 22.4 Place instance
- Places selected library symbol as a symbol-instance layer (reusable instance with transform/timing).

### 22.5 Convert layer to symbol
- Captures active layer over From/To range as a new library symbol and converts that layer into a symbol instance.

### 22.6 Apply (symbol or instance)
- If a symbol-instance layer is selected, Apply updates that instance (and can retarget it to selected library symbol).
- Otherwise Apply updates selected library symbol defaults.
- Loop mode supports Loop / Play once / Single frame.

### 22.7 Select symbol instance on stage
- With Move/Rotate/Scale tool, clicking a symbol instance on canvas can select its layer (hit-tested).

### 22.8 Play/Duplicate/Remove symbol
- Play/pause, duplicate, or remove selected library symbol.

### 22.9 Edit symbol / nested timeline
- **Capture nested** for a keyframed nested cycle.
- **Edit symbol / Save symbol:** open any library symbol (including graphic symbols with source data) in an isolated edit context and save changes back.
- Saving regenerates symbol frames so placed symbol-instance layers (same symbol id) update live.
- **Retarget instance:** switches selected symbol-instance layer to currently selected library symbol (keeps instance transform).
- **Pick from layer:** selects library symbol used by current symbol-instance layer.
- **Find instance:** cycles selection to next layer instance that uses selected library symbol.
- **Remove symbol:** blocked while symbol edit is open or when instance layers still use that symbol (retarget/remove instances first).
- Placing/retargeting for instance use disables legacy overlay double-draw for that symbol.
- Use Set key / Frame/Length/Play/Loop for nested cycle animation.

### 22.10 Symbol limits (current)
Foundation step only:
- raster-frame symbols/cycles with IDs, source metadata, instance layers, and basic edit-in-place symbol save-back exist.
- Not yet full Animate-style Movie Clip/Graphic/Button authoring.
- Not yet live multi-instance stage preview semantics.
- Not yet full nested timeline parity.

---

## CHAPTER 23: AI ASSISTANT

### 23.1 Open AI
- Click **AI** button (top bar).
- The panel has a header (Clear chat `+`, Close), a scrollable chat log, quick prompt chips (including Project status), and a multiline composer with Paste and Send.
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
- Answers render as formatted chat bubbles (headings, bold, bullet/numbered lists, inline code, code blocks, links) with a timestamp and show animated thinking dots while generating.
- Hover or focus a message for **Copy** and **Forward**; the latest AI answer also has **Regenerate**.
- **Copy** writes the raw message to the clipboard (with a fallback when the Clipboard API is unavailable).
- **Forward** opens a menu: **Copy text**, **Send to Director Coach** (puts the message into the Director idea box and opens Director), and **Share...** when the browser supports Web Share.
- **Regenerate** re-asks the same prompt and replaces that answer in place. If the request is stopped, the bubble says "Stopped generating."
- A toast confirms copy, paste and clear actions.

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
- The app autosaves in browser storage (local) when possible.
- This is convenience, not a replacement for file saves.

### 25.2 Save project (.flipbook.json)
- **Best for:** full editable backup/sharing.
- **Includes:** project structure (scenes, frames, layers, rigs, camera, props, etc.).
- **How:** click **Save project**.
- **Filename:** uses the current scene name (for example `My-Scene.flipbook.json`).

### 25.3 Open project
- Loads a saved `.flipbook.json` project.
- Also accepts external **scene-script JSON** and **rig-spec JSON** files (static or animated); those open as read-only procedural previews (see 25.12).
- **How:** click **Open project** and select file.
- **Drag & drop:** you can also drag and drop a `.json` project/pose-library file onto the app window to open/import it.

### 25.3a Drag & drop / paste images
- Drop an image file (PNG/JPG/WebP/GIF/SVG) onto the app to import it as a prop/stamp.
- Paste an image from the clipboard (when not typing in a text field) to import it as a prop/stamp.

### 25.4 Frame PNG
- **What:** single frame image export.
- **Good for:** thumbnails or quick sharing.
- **Alpha:** use Alpha checkbox for transparent background.

### 25.5 Spritesheet
- **What:** one image containing a frame range in a grid.
- **Good for:** game engines/pipelines.
- **Uses:** From/To range.
- **Alpha:** supported.

### 25.6 PNG Seq (ZIP)
- **What:** one PNG per frame in a ZIP.
- **Good for:** external video editors/compositors.
- **Uses:** From/To range.
- **Alpha:** supported.

### 25.7 Export clip
- **What:** video export of current scene range.
- **Uses:** From/To.
- **Format:** tries fast MP4 when supported; otherwise browser recorder (WebM/video).
- **Audio:** includes loaded audio tracks when possible.

### 25.8 Export film
- **What:** exports all scenes in order as one video file.
- **Format:** tries fast MP4 path when supported; falls back to browser recording.

### 25.9 Alpha exports
- Use Alpha checkbox for transparent PNG/Spritesheet/PNG Seq.
- Video export does not use the same transparent-alpha workflow.

### 25.10 SVG frame / SVG seq (advanced)
- **SVG frame:** exports current frame as SVG. Vector paths/fills/gradients remain real SVG paths; raster/rig layers and overlays embedded as images; camera transform preserved.
- **SVG seq:** exports From/To range as SVG ZIP sequence.

### 25.11 Export timing and audio behavior
- Video frames are sampled continuously at scene FPS (fractional timeline interpolation included), with total duration and audio timing preserved.
- Audio support depends on browser/export path.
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
1. Click **Dialogue** and import audio.
2. Put mouth on its own layer.
3. Capture mouth shapes using Shut/Small/Mid/Wide on frames showing each shape.
4. Set From/To range.
5. Adjust Sensitivity.
6. Click **Apply to range**.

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
- No full Animate parity yet; the ordered remaining work queue is [`docs/ANIMATE_PARITY_NEXT_PLAN.md`](docs/ANIMATE_PARITY_NEXT_PLAN.md).
- No general bone/mesh IK rig with constraints/weights (stickman rig IK/pins/pole bend, pose presets and props exist).
- No full Animate-style Movie Clip/Graphic/Button symbol system with vector-preserving definitions (current symbols capture raster frames; instances, transforms, loop/speed/start/opacity/blend and edit-in-place exist).
- No 3D camera/full 3D transforms (basic per-layer Depth parallax and pan/zoom/angle camera keys exist).
- No per-layer ordered filter stacks (basic layer FX sliders/presets exist).
- No full shape tween topology remapping (same-topology morph + point hints exist).
- No node compositor and no arbitrary AI image generation.
- No interactive runtime/actions/components (Export HTML is flattened playback only).
- No PSD/AI/GIF/SWF/FLA import/export; no audio recording/DAW continuous scrub.
- Working now: shape booleans/contour fill, editable vector paths/fills/gradients, SVG import and frame/sequence export, editable text objects/text-to-vector, layer folders/masks, per-track audio mixer, and PNG/spritesheet/PNG-sequence/SVG/WebM/MP4 exports.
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
- Play/stop, play from here, scrub, frame picker, prev/next, FPS, 12/24 presets, auto-key, loop, new/duplicate/delete/copy/paste frame, hold +/-, frame labels/notes/tags, range select, reverse/duplicate/insert/remove/copy/paste/tag range.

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
- Mouth shape capture (Shut/Small/Mid/Wide), sensitivity, apply to range, clear shapes.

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

## FINAL NOTE

This guide is meant to be your master reading reference. When you need to do something specific, use the Table of Contents, then follow the matching chapter and the Recipes chapter. For the most current in-app reference, also open the **Manual** button inside Flipbook Studio.
