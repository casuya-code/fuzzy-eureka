# FUTURE PLAN ? AI Pose Capture / Background Removal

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
> - **Tracking (2026-12-25):** items above are queue 48 and background removal is queue 49 in [`docs/ANIMATE_PARITY_NEXT_PLAN.md`](docs/ANIMATE_PARITY_NEXT_PLAN.md). Phase 2 reference video/image pose extraction works through the uploaded video/image sources; general manual rotoscoping overlay is not part of this MVP.

---

## Copy-paste brief (from owner)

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

## Answers (from code inspection, commit 85d7c43)

Checked actual code (`js/app/01-state-render-timeline.js`, `05-rig-poses.js`, `06-pose-import-director.js`, `02-project-audio-export.js`, `14-gap-fixes.js`, `15-timeline-engine.js`, `index.html`). No code changed.

### 1. Rig mapping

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

### 2. AI model choice

**5. MediaPipe Pose Landmarker vs MoveNet** — agreed, for this rig MediaPipe is the better choice. It gives 33 landmarks including visible feet/heels, plus per-landmark `visibility`/`presence` and world landmarks, which is exactly what we need for the "low confidence → hold last pose" rule. MoveNet (17 points, TF.js) is smaller but gives only a score per keypoint, has no visibility/presence split, and adds the TF.js runtime on top. Since the rig uses only ~14 joints, MoveNet is technically sufficient; MediaPipe wins on occlusion handling and cleaner confidence logic. Use the **Lite** model first, offer Full as fallback for quality.

**6. CDN on button click only** — yes. `vercel.json` sets no CSP, the app already uses Google Fonts from a CDN, and `ensureMp4Muxer()` in `02-project-audio-export.js` is the existing lazy-load precedent (dynamic `<script>`, cached promise, quiet fallback). One difference: `@mediapipe/tasks-vision` is an **ES module + WASM** package, so the loader will use dynamic `import()` plus `FilesetResolver.forVisionTasks(<wasmBase>)` instead of a `<script>` tag, and the model `.task` file is fetched by the landmarker itself. All of that can still be triggered only inside the click handler and cached in a module-level promise. I'd also plan a self-hosted fallback under `js/vendor/mediapipe/` in case the CDN is blocked or slow on the user's network — that's ~7 MB of static files fetched on first use only, no build step.

**7. Model size + Android** — approximate, to be measured on target phone: Lite `.task` ≈ 5–6 MB (Full ≈ 9 MB, Heavy ≈ 30 MB), plus roughly 2–3 MB for tasks-vision JS/WASM, cached by the browser after first load. First load on 4G is network-bound (a few seconds); inference on a mid-range Android with the GPU (WebGL) delegate is typically ~15–35 ms for Lite, CPU/WASM fallback roughly 2–3× slower. Plan: try `delegate:'GPU'`, catch and fall back to `'CPU'`, run detection at 10–15 Hz rather than every display frame, and downscale the camera input (e.g. 480p) before detection. Numbers must be measured on the actual device.

### 3. Capture workflow

**8. Side-by-side preview** — yes. The capture panel shows a webcam preview (mirrored) beside a small canvas where the mapped rig is drawn with the existing `drawRig()` — so the stickman preview is pixel-identical to what will be saved. On mobile portrait, a full-screen overlay with a responsive stacked layout is better than squeezing the main stage and timeline.

**9. Reference video/image rotoscope** — yes, same detection loop, just fed from an uploaded `<video>` or `<img>` instead of the camera. For video, seek to each 0.1 s timestamp and detect (deterministic, slower) rather than sampling during playback (faster, timing jitter). Everything stays on-device. Downscale frames before detection and cap clip length for mobile.

**10. Recording flow** — Start → 3-2-1 countdown → record at 10 Hz → Stop. Target: **current scene, current Rig layer**; if the current layer isn't a rig, use the topmost visible Rig layer or prompt to add one. Insert starting at the current frame or at the end (ask once, remember the choice), with a confirmation if frames in the range already have rig keys. New frames must go through the same path `Int. Rig Poses` uses (`frames.splice` plus `window.__timelineFramesInsert`) so layer/camera keys and scene FX stay aligned. Also gate it with `window.__procBlock` / `window.__nestEditing` like other edit handlers, so scene-script scenes are refused gracefully. Memory note: every frame carries a full canvas per layer, so cap takes (e.g. 10–15 s) and be clear whether new frames are cloned from the current frame (keeps other layers, heavier) or the take goes into a fresh scene.

**11. Smoothing** — One-Euro filter per joint (in normalized camera coordinates, so it's resolution-independent), with the smoothing slider mapped to `minCutoff`/`beta`, plus an optional confidence-weighted blend toward the previous joint. That's the standard fix for landmark jitter and it's cheap. Optional extra: a light post-pass over the captured array before writing keys.

**12. Low confidence / body part out of frame** — per joint: if visibility/presence is below threshold, hold the last valid position (optionally blend back in when it returns); if MediaPipe returns no pose at all, hold the last full pose for a short grace period (e.g. 5 samples) and skip the sample after that (don't invent a pose). Show a small "low confidence / step back" hint in the preview. Default behaviour "Hold last pose", with "Skip frame" as an option; feet are the usual casualty, so the preview should include a full-body framing guide.

### 4. Performance + privacy

**13. Confirmed** — no script tag, preload or prefetch for MediaPipe in `index.html`; the module and model are only requested inside the `Capture Pose` click handler. After the first success the promise is cached in memory and the browser caches the files. The other AI features (chat/director → `/api/chat` → Groq) are untouched and not involved.

**14. Confirmed** — camera frames are processed in-page via `getUserMedia` + canvas/WebGL and never sent anywhere: no `fetch`, WebSocket, `sendBeacon`, or Groq call carries video, frames, or landmarks. The only outbound requests are downloading the model/runtime from the CDN (or our own server if self-hosted — better still for privacy and reliability). Camera tracks are stopped when the panel closes or recording ends. Requires HTTPS (Vercel is HTTPS; localhost is fine).

**15. Confirmed** — the module is fully wrapped in try/catch and cannot throw into core. Cases handled with plain-language messages and a "Try again" button: no `mediaDevices` (insecure origin/old browser), permission denied (`NotAllowedError`, with hint to browser settings or upload a video), no camera / camera busy, model load failure (retry other CDN / self-host), tab backgrounded (stop capture). The studio's state is never touched on failure, so drawing/playback/export keep working exactly as before.

### 5. Second feature (later)

**16. Background removal** — yes, separate lazy module with the same click-only loading and the same MediaPipe tasks-vision runtime. Use the MediaPipe Image Segmenter with a selfie model (or the older Selfie Segmentation, which is legacy) — not BodyPix/TF.js, for the same reason as #5. The mask is applied to the imported image's alpha and the result becomes its own raster layer (for props: a PNG/dataURL prop with alpha; for reference: a layer, not `REF`, since reference images aren't layered). Plan it as its own phase, not part of the pose-capture MVP.

### 6. Plan + cost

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

## Recommended plan

1. **Phase 0 – Prototype (separate page).** `pose-lab.html` with MediaPipe Pose Landmarker Lite, webcam + uploaded video, 33→14 mapping, scale/placement, One-Euro smoothing, confidence handling, live `drawRig` preview, export poses JSON. Test on desktop and the target Android.
2. **Phase 1 – Capture MVP in studio.** `js/app/18-pose-capture.js` lazy-loaded on `Capture Pose`; side-by-side preview; 3-2-1 countdown; 10 Hz capture into the current scene's current Rig layer; keys via `setRigPose`; frames added through `__timelineFramesInsert`; timeline undo via `__captureTimeline`/`__pushTimelineHistory`; full error handling. No core function changes.
3. **Phase 2 – Reference video/image rotoscope** (same engine, file input).
4. **Phase 3 – Background removal** as a separate lazy module, output to its own layer.

**Decisions needed before Phase 1:** scene FPS for captures (recommend 10 fps scene, one key per frame) and CDN vs self-hosted model files.

---

## Short version (WhatsApp-ready)

> Hi — 5 quick questions before I start on the AI pose capture (lazy-loaded, separate module, no core changes):
> 1. Rig poses: `rigPoseFor()` returns `{j:{head,neck,spineCtrl,hip,lSh,rSh,lEl,rEl,lHa,rHa,lKn,rKn,lFo,rFo:{x,y}}, pole, stroke,width,head,scale,...}` in stage pixels. OK if I write one full pose per frame with `setRigPose(fi,li,pose)` + `sync(); save()`, and reuse the `__captureTimeline` / `__pushTimelineHistory` undo pattern from Int. Rig Poses?
> 2. 10 fps capture: scene FPS 24 doesn't divide by 10. OK to set capture scenes to 10 fps (or 30 fps, key every 3rd frame) and add frames via `window.__timelineFramesInsert`? Which scene/layer should it write to — current scene + current Rig layer, inserted at current frame?
> 3. Lazy load: MediaPipe tasks-vision is ESM + WASM, so I'd use dynamic `import()` + model `.task` (~5–6 MB Lite) only inside the Capture Pose click handler, not a `<script>` tag. Is CDN OK for users, or should I self-host the files under `js/vendor/` (~7 MB, fetched on click only)?
> 4. I'd like to prototype on a separate `pose-lab.html` first (webcam/video → 33→14 mapping → rig preview → export pose JSON), then wire it in as `js/app/18-pose-capture.js` (lazy-injected) with minimal HTML changes in **both** `index.html` and `Flipbook Studio.html`. OK?
> 5. For testing: can you send a 10–20 s full-body test video (landscape + portrait) and tell me the target Android phone + Chrome version? Any max take length I should assume (I'd suggest 10–15 s)?