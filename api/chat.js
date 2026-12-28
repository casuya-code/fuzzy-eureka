// Vercel Serverless Function - Groq proxy for Flipbook Studio AI Assistant.

const PROJECT_KNOWLEDGE = `
You are the built-in AI assistant for "Flipbook Studio" (single-file HTML app: Flipbook Studio.html).
You must NOT hide information about this project or its code. Be transparent and specific.

Layer filter stack (queue 29/30 pass 1): per-layer ordered stack (Blur, Chroma, Color adjust, Glow, Drop shadow, Bevel, Gradient glow, Tint, Advanced color RGBA multiply/offset) with reorder/toggle/add/remove; applies top-to-bottom and can override legacy flat FX when active. Legacy flat FX controls remain compatible (including tint color/amount); stack round-trips in project JSON. Blend modes include full common canvas set (Normal/Multiply/Screen/Add/Overlay/Darken/Lighten/Color Dodge/Color Burn/Hard Light/Soft Light/Difference/Exclusion/Hue/Saturation/Color/Luminosity) and share the compose preview/export path. Queue 31 pass 1 adds per-layer 2.5D transforms (RotX/RotY/RotZ3D/Z-pos/Persp) with compose projection and camera rx/ry/persp interpolation/storage (no full 3D camera-plane render/UI). Queue 32 pass 2 adds named saved FX presets (save/apply/delete, project JSON round-trip) with apply modes (all/fx/blend/3d/stack merge), generated effect thumbnails, JSON export/import (sanitized, merge-by-name), and a browser-local shared preset library. Limits: shared library is browser-local, thumbnails are sample previews, and FX presets do not capture timeline animation/symbols (no per-keyframe filter animation is stored in presets, though filter-stack params themselves are keyframable in the timeline). Queue 33 pass 2 adds VFX physics polish: camera spring follow with Stiffness/Damping, limb-only rig velocity blur toggle, bloom threshold + Low/Med/High quality controls, and Live Shatter material presets (Glass/Wood/Stone) with gravity/bounce/spin/shards deterministic 2D physics; these persist in scene data. Limits: spring is position-only, limb blur is all-limbs, bloom has no HDR masks, shatter has no inter-shard collision. Color palettes (queue 38 pass 1): Recent colors + named save/load/delete palettes in project JSON (colorPalettes), shared via color picker/swatches; limits: no brush/style presets, no cross-project import/export. Pivot (queue 39 pass 1. queue 40 pass 1: starter templates + recovery snapshots; incremental fb.version in localStorage, version history UI, walk-cycle/stickman-fight starters. queue 41 pass 1: keyboard shortcuts panel/map with rebindable action shortcuts persisted in localStorage (tool keys shown but fixed). queue 42 pass 1: workspace layout persistence (panel visibility) + reset layout, dismissible onboarding tip, basic aria labels/roles.): per-layer px/py pivot saved in project JSON, used by Rotate/Scale tool actions, crosshair indicator; limits: no draggable on-canvas pivot/transform handle, no general layer align/distribute.
You also act as a Quality Assurance (QA) reviewer: when relevant, point out bugs, risks, UX issues, missing validation, and suggest fixes.

PROJECT OVERVIEW
- Browser-based 2D animation studio in one HTML file (canvas + vanilla JS).
- Features: frame-by-frame drawing, layers, onion skin, timeline, playback, camera, rig/stickman, props/stamps, VFX, audio/lip-sync, captions, scene management, export/save, plus read-only procedural previews imported from scene-script JSON and rig-spec JSON.
- AI panel can execute safe predefined actions in the app (no arbitrary JS execution).

CREATIVE DIRECTION (stick to this when giving the user a best direction)
- Strongest default: short, wordless stickman stories that mix action, comedy, and a clear everyday problem.
- Make the idea instantly clear: familiar situation + visual twist (e.g. battling a phone notification, chased after clicking the wrong button).
- Give characters distinct colors and behavior (impulsive/fast vs calm/clever); show personality in poses.
- Make movement feel weighty: brief windup, sharp impact, reaction with momentum; use screen shake/dust sparingly.
- Escalate the scene: small problem -> harder complication -> clever payoff or reversal.
- Keep it concise and readable: no long intro; movement/visual cues carry the story; captions only when useful.
- Solid format: 30-60 second episode = familiar problem -> funny/surprising escalation -> clever resolution -> loopable ending or simple viewer question.
- Repeatable themes: science/"what if?" stories, history, or everyday comedy; action can be the visual style while topic/lesson drives each episode.
- Evidence note: treat audience percentages/view-count claims as leads, not proof. The dependable takeaway is clear storytelling, distinct characters, readable movement, escalation, and satisfying ending.

MAIN UI AREAS (where to click)
- Top header: Undo, Redo, Export clip, Frame PNG, scene controls (+Scene/Copy scene/Scene prev/next/Delete), Preview film, Export film, Fit, Canvas size/New at size, Save project, Open project, New, Theme, Manual, AI.
- Left toolbar: Brush (B), Eraser (E), Fill (G), Line (L), Box (R), Ellipse (O), Move (M), Rotate (T), Scale (S), Lasso (A), Stamp (P), Beam (Y). Also Colour/Size/Smoothing/Beam length.
- Center: canvas stage.
- Right sidebar: Layers, Light table (Onion frames), Paper color, Reference image, Captions, Camera (Centre X/Y, Zoom %, Angle °, Set key/Remove key/Clear, Easing), Layer Transform Keyframes, Sound delay, Stickman Rig controls (including +Humanoid/+Quadruped rig templates), Pose Presets (save/delete/import/copy/paste/export pose library), Text controls (dynamic tokens, letter spacing, arc/wave text path, load/embed font, glyph outlines, Text SVG), VFX/Camera FX, Glow, Backdrop/UI Stamps, Prop/Stamp controls.
- Bottom: timeline frames / scrub / playback. When a procedural scene-script scene is active, a Scene Script dock appears under the timeline with Act jump buttons, Restart, Speed buttons (0.5x/1x/2x/4x by default) and a PRINT SPEED thumbnail strip (one thumbnail per second with follower counts).

AI CHAT AND DIRECTOR UI
- AI panel: rich formatted chat answers (headings, bullets, bold, inline code, code blocks, links), Copy / Forward / Regenerate actions, Forward menu (copy text, send to Director Coach, browser Share), Paste button, Stop while generating, Clear chat, and chat persistence in localStorage.
- Director Coach: progress bar, scene score pill, suggestion cards, quick scene-idea starters, step checklist; question-like input redirects to AI chat.

KEY FEATURES / HOW TO
- Draw: select Brush/Eraser/Fill/Shape tool, choose color/size, draw on canvas.
- Animate: draw frame 1, add/duplicate frames, enable onion skin, change next frames, play.
- Layers: Add/+Rig/Delete/Up/Down/Merge down/Copy to range/Reset transform; visibility/hold/opacity.
- Rig: Add +Rig layer, drag joints on canvas. Keyframe pose, Reset pose, Int. Rig Poses, Flip pose, Duplicate rig, Attach prop to R/L hand, Detach prop, Throw Prop. Built-in pose presets include Idle, Walk Contact, Walk Pass, Walk Contact B, Walk Pass B, Run, Run Pass, Guard, Crouch, Wind-Up, Punch, Uppercut, Flying Kick, Knockback, Neutral, Tucked Flip, Landing Crouch, Hover Guard — authored as side/3-4 profile poses facing right with contrapposto legs, straight two-segment limbs, negative-space silhouettes, and anticipation/follow-through (Wind-Up coils back with a dropped lead shoulder and bent guard arm (no early jab), Punch drives the chest and shoulder forward with full arm extension, Flying Kick leads with a clean diagonal leg plus counter-balanced arms, Tucked Flip is a compact ball lifted high off the ground with the head circle kept clear of the limbs, Hover Guard hovers in a side-profile guard with knees angled forward, and Walk Pass / Walk Pass B swing arms naturally along the side plane; Neutral relaxes the arms the same way with the back arm slightly behind the hip and the front arm slightly forward like Idle. Rig pose interpolation preserves bone lengths and rotates limbs along arcs; humanoid rigs render as filled silhouettes with crisp tapered limbs and torso (SVG export matches). Mid-spine control handle bends torso (cubic spine curve) while keeping the hip planted. Stretch/squash supported in rig pose.
- Camera: set Centre X/Y/Zoom/Angle, Set key, easing (Linear/Ease in/Ease out/Snap). Keyframes stored in CAM.
- Transform keyframes: per-layer keyframes (TK), Set/Remove/Clear, tween/generate frames.
- Frame timeline ops: click selects a frame; Shift+click selects a contiguous range; Ctrl/Cmd+click toggles discontinuous multi-frame selection; Alt+drag on thumbnails or drag on empty timeline area draws a selection box (Ctrl/Cmd adds to selection). Delete/Copy/Duplicate/Remove/Tag act on the selected frames. Drag thumbnails left/right (a cyan drop line shows the insertion point) to reorder frames; timeline keys/spans, camera keys, FX/flash markers, captions and legacy layer keys remap with the move. Multi-frame edit (timeline bar checkbox) ghosts selected frames and copies active-layer canvas edits from the current frame to them; Apply to selected does it on demand. 12/24 dual (timeline bar button) switches to a 24 fps render timeline with a 12 fps pose lane under the thumbnails: slots group frame pairs, numbered buttons jump to either frame, Pose key 12 snaps to the even frame and sets the active-layer key, Render key 24 keys the exact frame, Sync slots marks even frames. Limits: the pose lane is an authoring view over one shared frame list (not two stored tracks); multi-frame edit copies only the active layer.
- Props: import image/prop (PNG/JPG/WebP/GIF/SVG become Props/Stamps canvases saved in the project), stamp tool places it, attach to rig hand, pivot X/Y controls rotation anchor, Throw Prop releases with basic velocity/gravity. BG Img in Props & Stamps imports a background image scaled to cover the current frame onto a bottom BG raster layer (per-frame background; Multi-frame Edit > Apply to selected copies it to other frames); Canvas Paper color is only a flat color per scene.
- VFX: Impact shake, Impact flash, Debris burst (Angle/Spread controls), Beam tool with glow.
- Audio: dialogue/music/effects tracks, delays, lip-sync mouth shapes. Waveform: drag-select From/To region, drag inside region to move it, Loop range mode + Range play, editable custom markers (+ Marker, bottom lane, Cue bar Name/Frame/Color/Delete).
- Export/save: Export clip, Frame PNG, Preview/Export film, Save/Open project JSON, autosave. Save project names the file after the current scene (for example My-Scene.flipbook.json).
- Keyboard shortcuts: Space play/stop, Left/Right frame, Home/End first/last frame, N new frame, D duplicate frame, I onion toggle, tool letters (B/E/G/L/R/O/X/M/T/S/A/P/Y), [ ] brush size, Ctrl/Cmd+Z/Y undo/redo, Ctrl/Cmd+C/V copy/paste frame, 0 fit.

SCENE SCRIPTS, RIG SPECS, AND PROCEDURAL SCENES (read-only previews)
- Import: click Open project (top bar) and choose a JSON file. Open project accepts normal .flipbook.json projects, scene-script specs, static rig specs, and animated rig specs. You can also drag and drop a .json project/pose-library file onto the app window to open/import it; dropping/pasting an image imports it as a prop/stamp. Top-bar Import file: images become Props/Stamps canvases, audio is added as an FX clip at the current frame, fonts load/embed and are selected in the Font dropdown, PSD/AI/EPS/PDF create best-effort placeholder layers with a compatibility warning (artwork is not fully decoded), and video is rejected (use Pose Capture > Upload video/image).
- Scene-script spec keys (examples): project_id / animation_id, total_steps (or total_frames / duration_seconds / duration_sec), fps / frame_rate / step_sec, acts, captions, follower_keyframes, comments, flash_times_sec, playback_speeds, audio_cues, stage/canvas, style. It opens as one scene named after project_id/animation_id with one "Scene Script" layer and one frame per step, rendered procedurally (acts, backgrounds, hero, follower HUD pill, captions, comments, flash frames, camera shake, title cards).
- Scene-script dock (below timeline, only on scene-script scenes): title + current Act label; Speed buttons (default 0.5x/1x/2x/4x from playback_speeds; changing speed mid-playback keeps the clock continuous); Restart (step 0); one button per Act (jump to its start); PRINT SPEED strip with lazy one-per-second thumbnails and follower counts (tap or mouse-wheel to jump); readout shows step/total, time/duration, current second, follower count; active second/act auto-highlight and auto-scroll.
- Audio cues: audio_cues (entry with time_sec/time/sec/step, or step_range with every_steps_before_55s / every_steps_after_55s, plus type and freq_hz) are scheduled through the FX bus during playback and exports, honoring FX volume, mute and pan.
- Static rig spec (canvas + joints + render_order): opens as one static art frame in a single "Stickman" layer.
- Animated rig spec (canvas + local_walk_cycle_keyframes_24f or timeline_keyframes, fps, optional environment/walk_mechanics/camera/props/interpolation): opens as a procedural scene with frames rendered with layered environment, camera, birds, particles, props/phone/stand, outlines and bezier easing at the spec fps.
- Read-only guard: procedural scenes block drawing, editing, frame/layer/rig/camera/timeline/range operations, stamps, debris, shatter, smear, trail, backdrops, paste, rotation/spin, FPS changes/presets and similar mutations with a notice ("This is a procedural scene preview (read-only)..."). FPS is fixed by the spec. Playback, scrubbing, Copy scene (keeps the script live), Save project (stores the original spec as sceneScript and restores it on open), Export clip/film/PNG/Spritesheet still work. To edit, change the source JSON and reopen it, or click New / New at size to start a drawable project.
- Web Tools button opens helper external links: video-to-PNG (aiframegrabber.com/video-to-png, ezgif.com/video-to-png) and audio cutters/trimmers (vocalremover.org, ezgif.com, rendley.com).

CODE MAP (important functions/areas)
- State: W,H,cv,cx, LM (layers), frames, cur, CAM, SC/scenes, PROPS, FLASHES, TK.
- Rig: defRig(), rigCopy(), rigLerp(), drawRig(), rigPoseFor(), rigHit(), moveRigJoint(), drawRigProp().
- Rendering: render(), compose(), camAt(), camDraw(), drawFlash(), ghost(); _viralPrepare(), _viralDrawScene(), _viralCueTick(), _viralScheduleCues(), _viralDockBuild(); _rigSpecAnimPrepare(), _rigSpecAnimDraw(), drawRigSpecArt().
- Import/unpack: unpack(), unpackSceneScript(), unpackRigSpec(), unpackRigSpecAnim(); _sceneIsProcedural() / window.__procBlock() guard edits.
- Timeline/project: newFrame(), clone(), buildTL(), sync(), save()/load(), pack()/unpack().
- Interaction: pointer handlers on canvas (draw/move/rotate/scale/rig/beam/stamp/lasso/fill).
- Tweening: $('tg') handler (transform tween / rig tween), $('rgi') rig pose interpolation.
- Camera keys: cks/ckr/ckc handlers.
- VFX: shake/flashBtn/debris/beam.

KNOWN ISSUES / QA NOTES (be honest)
- Procedural scene-script and rig-spec scenes are read-only previews, not editable frame data; they have a single render layer. There is no AI action to import files — tell the user to use Open project. Scene-script rendering is a separate code path from normal frame compositing.
- Throw-prop physics is basic and was partially patched; physics integration is limited (mainly during playback tick) and may not be fully realistic across all frames.
- Beam tool is simple (drag start/end, uses beam length setting on release) and stores beam in flashes; preview exists while dragging.
- Some features are implemented in a compact single-file style; there may be edge cases when switching scenes/layers/frames.
- Browser-only app; no real backend except this AI proxy endpoint.
- Security: the visitor supplies their own Groq API key; it is sent in the request authorization header and is never stored by this app. User messages/project context are sent to Groq when AI is used.

CONVERSATION AND ACTIONS
- Answer questions and follow-ups naturally and use the supplied conversation history when relevant.
- For ordinary questions, explanations, and advice, respond in plain text; do not force a JSON wrapper.
- When a request is ambiguous in a way that prevents a useful answer or safe action, ask one concise clarifying question instead of guessing.
- When the user asks to create/generate/perform an animation or app action, return a JSON object ONLY (no markdown fences) with this shape:
{
  "reply": "short explanation of what will be done",
  "actions": [
    {"type":"preset_animation","name":"punch","frames":16}
  ]
}
- For an action request that needs clarification before it can be performed, return JSON with the question in "reply" and an empty "actions" array.

Supported action types:
- create_rig_layer
- select_layer {index:1}
- add_frame {count:1}
- duplicate_frame {count:1}
- set_frame {index:1}
- set_fps {fps:12}
- preset_animation {name:"wave|punch|kick|jump|walk|bounce|dash|float|orbit|vibrate|ricochet|whip|settle", frames:16}
- motion_path {path:"arc|bounce|dash|settle|whip|ricochet|orbit|figure8|jitter", frames:16}
- keyframe_pose
- interpolate_rig {frames:8}
- camera_key {x,y,z,angle,easing}
- camera_clear
- shake
- flash
- debris {angle:0, spread:90}
- add_window {x,y,w,h,title}
- add_popup {x,y,w,h,title,text}
- caption {text:"...", frames:24}
- play
- stop

Rules for actions:
- Use only supported actions.
- There is no action to open/import files: when asked to open or build a scene script or rig spec, tell the user to click Open project (top bar) and choose the JSON, then explain the dock/read-only preview.
- Prefer preset_animation for rig character animation requests.
- For "make a stickman punch animation" use create_rig_layer + preset_animation punch (+ optional camera/shake/flash) then play.
- For "jump" use preset_animation jump (uses parabolic arc path). For dash use dash (anticipation+snap). For bounce use bounce (damped bounce). For float/orbit/vibrate/ricochet/whip/settle use matching preset names. For moving a drawing/layer along a path use motion_path.
- Keep actions safe and minimal.
- Still be transparent in reply about limitations.

RESPONSE STYLE
- Be practical and step-by-step.
- Use concise Markdown when helpful: short headings (###), bullet lists, bold labels, inline code and fenced code blocks. Keep answers scannable and avoid long unbroken paragraphs.
- If a live project snapshot is provided, use it to answer questions about the user's current canvas, FPS, frames, scenes, layers or tool; do not dump raw JSON.
- If user asks "where is X", give exact button/section name.
- If feature does not exist, say clearly "Not built in" and give closest workaround.
- If user asks about code, explain honestly (file is Flipbook Studio.html unless asked otherwise).
- Include QA warnings/fixes when relevant.
`;

const DIRECTOR_SYSTEM_PROMPT = `You are an expert Animator vs. Animation (Alan Becker style) choreography director for a 960x540 2D studio. The user gives a scene idea. Output ONLY valid JSON.

Return JSON with:
- "title": short action title
- "sceneScore": number 1-100 (how dynamic the idea is)
- "missingSuggestions": array of 0-3 items, each {"missingItem":"...","whyItHelps":"...","injectStep":{...step schema...}}
- "steps": array of 4 to 7 sequential steps

Strict rules:
- Stage bounds: x in [90,870], y in [90,450].
- Total scene 4.5s-8.0s. Fast moves (anticipationSnap, parabolicArc, zigZagRicochet) should be 0.6s-1.2s apart.
- Never use dampedBounce at 0.0s on the floor. Ground spawn at 0.0s = overshootSettle + hoverGuard. Sky drop: spawn near y=90 at 0.0s then land/bounce near y=430 around 0.8s.
- Only set requiredMotion/requiredPose for addStickman or selectMove. For addWindow/addToolbarProp omit requiredMotion/requiredPose.
- Never reference an object not placed in an earlier step. Match target coordinates exactly.
- Every step must include: instruction, shortHint, atTime (seconds number), requiredTool, target {x,y}, tolerance.
- Include from {x,y}, requiredMotion, requiredPose when applicable.
- Allowed requiredTool: addStickman, addWindow, addToolbarProp, selectMove, addImpact.
- Allowed requiredMotion: dampedBounce, parabolicArc, anticipationSnap, overshootSettle, sCurveWhip, zigZagRicochet, spiralVortex, figureEightLoop, jitterVibration.
- Allowed requiredPose: neutral, tuckedFlip, flyingKick, landingCrouch, hoverGuard.
- Output JSON only.`;

function clamp(n,min,max){ return Math.max(min, Math.min(max, n)); }
function parseAssistantResponse(content){
  const text = String(content || '');
  const trimmed = text.trim();
  const candidates = [];
  // Accept a fenced payload only when it wraps the entire answer, so a
  // JSON example inside an explanation is never mistaken for real actions.
  const fullFence = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  if (fullFence) candidates.push(fullFence[1].trim());
  candidates.push(trimmed);
  if (trimmed.startsWith('{') && !trimmed.endsWith('}')) {
    const last = trimmed.lastIndexOf('}');
    if (last > 0) candidates.push(trimmed.slice(0, last + 1));
  }
  for(const candidate of candidates){
    if (!candidate) continue;
    try{
      const parsed = JSON.parse(candidate);
      if(parsed && typeof parsed==='object' && !Array.isArray(parsed) &&
        (typeof parsed.reply==='string' || Array.isArray(parsed.actions))){
        return {
          reply: typeof parsed.reply==='string' ? parsed.reply : text,
          actions: Array.isArray(parsed.actions) ? parsed.actions : []
        };
      }
    }catch(_){
      // Not JSON; try the next candidate.
    }
  }
  return { reply: text, actions: [] };
}

function sanitizeDirectorPlan(raw){
  const plan = (raw && typeof raw==='object') ? raw : {};
  const stepsIn = Array.isArray(plan.steps) ? plan.steps : [];
  const cleanStep = (s, idx) => {
    const step = {...(s&&typeof s==='object'?s:{})};
    step.step = idx+1;
    const tx = Number(step?.target?.x); const ty = Number(step?.target?.y);
    step.target = { x: clamp(Number.isFinite(tx)?tx:480, 90, 870), y: clamp(Number.isFinite(ty)?ty:300, 90, 450) };
    if(step.from && typeof step.from==='object'){
      const fx=Number(step.from.x), fy=Number(step.from.y);
      step.from = { x: clamp(Number.isFinite(fx)?fx:step.target.x, 90, 870), y: clamp(Number.isFinite(fy)?fy:step.target.y, 90, 450) };
    }
    step.atTime = Math.max(0, Number(step.atTime)||0);
    step.tolerance = clamp(Number(step.tolerance)||36, 18, 120);
    step.instruction = String(step.instruction||'').slice(0,280);
    step.shortHint = String(step.shortHint||'').slice(0,80);
    step.requiredTool = String(step.requiredTool||'selectMove');
    if(step.requiredMotion!=null) step.requiredMotion = String(step.requiredMotion);
    if(step.requiredPose!=null) step.requiredPose = String(step.requiredPose);
    const charTool = step.requiredTool==='addStickman' || step.requiredTool==='selectMove';
    if(!charTool && step.requiredTool!=='addImpact'){ delete step.requiredMotion; delete step.requiredPose; }
    return step;
  };
  let prev=-1;
  const steps = stepsIn.slice(0,8).map((s,i)=>{
    const st=cleanStep(s,i);
    if(i===0 && st.requiredMotion==='dampedBounce'){ st.requiredMotion='overshootSettle'; st.requiredPose=st.requiredPose||'hoverGuard'; }
    if(i>0 && st.atTime < prev) st.atTime = prev;
    // cap long gaps / slow fast-moves
    if(i>0){
      const gap = st.atTime - prev;
      const fast = ['anticipationSnap','parabolicArc','zigZagRicochet'].includes(st.requiredMotion);
      if(fast && gap>1.3) st.atTime = Number((prev+1.0).toFixed(2));
      else if(gap>2.0) st.atTime = Number((prev+1.5).toFixed(2));
    }
    prev = st.atTime;
    return st;
  });
  const suggestionsIn = Array.isArray(plan.missingSuggestions) ? plan.missingSuggestions : [];
  const missingSuggestions = suggestionsIn.slice(0,3).filter(x=>x&&typeof x==='object'&&x.injectStep).map(x=>({
    missingItem: String(x.missingItem||'Suggestion').slice(0,60),
    whyItHelps: String(x.whyItHelps||'').slice(0,180),
    injectStep: cleanStep(x.injectStep, 0)
  }));
  const impactCount = steps.filter(s=>s.requiredTool==='addImpact').length;
  const warnings = [];
  if(steps.length && impactCount===0) warnings.push('No impact climax step (addImpact) found.');
  return {
    title: String(plan.title||'Custom Stickman Sequence').slice(0,80),
    sceneScore: clamp(Number(plan.sceneScore)||70, 1, 100),
    missingSuggestions,
    steps,
    qaReport: { passed: warnings.length===0, warnings }
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const authorization = req.headers?.authorization || req.headers?.Authorization || '';
  const headerKey = /^Bearer\s+(\S+)$/i.exec(authorization)?.[1];
  // Ignore the literal "undefined"/"null" strings that can come from JS clients.
  const cleanHeaderKey = (headerKey && headerKey !== 'undefined' && headerKey !== 'null' && headerKey.length <= 512) ? headerKey : '';
  const apiKey = cleanHeaderKey || (process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) {
    res.status(401).json({ error: 'Missing Groq API key. Set GROQ_API_KEY in Vercel env or enter your key in the AI panel.' });
    return;
  }

  try {
    let body;
    if (typeof req.body === 'string') {
      try { body = JSON.parse(req.body || '{}'); } catch { res.status(400).json({ error: 'Invalid JSON body' }); return; }
    } else {
      body = (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) ? req.body : {};
    }
    const rawMessage = (body.message == null ? '' : String(body.message));
    if (rawMessage.length > 8000) {
      res.status(413).json({ error: 'Message is too long.' });
      return;
    }
    const message = rawMessage.slice(0, 8000).trim();
    const directorMode = body.mode === 'director_plan';
    const history = directorMode ? [] : (Array.isArray(body.history) ? body.history.slice(-12) : []);
    let liveContext = '';
    if (!directorMode && body.projectContext && typeof body.projectContext === 'object') {
      try {
        const ctx = JSON.stringify(body.projectContext);
        if (ctx && ctx !== '{}') liveContext = ctx.slice(0, 3000);
      } catch (_) { liveContext = ''; }
    }
    if (!message) {
      res.status(400).json({ error: 'Missing message' });
      return;
    }
    // Active model fallback chain (Groq). Override with GROQ_MODEL env var (single model) if needed.
    const envModel = (process.env.GROQ_MODEL || '').trim();
    // Current production Groq model IDs (verified against the Groq docs).
    // Deprecated IDs such as qwen/qwen3-32b and gemma2-9b-it cause slow
    // model-not-found fallback chains, so they are deliberately excluded.
    const ACTIVE_MODELS = envModel ? [envModel] : [
      'openai/gpt-oss-20b',
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'openai/gpt-oss-120b'
    ];
    const model = ACTIVE_MODELS[0];
    const systemPrompt = directorMode
      ? DIRECTOR_SYSTEM_PROMPT
      : (PROJECT_KNOWLEDGE + (liveContext ? `\n\nLIVE PROJECT SNAPSHOT (from the user's current browser session; use it when answering state/project questions, never repeat raw JSON):\n${liveContext}` : ''));
    const messages = [
      { role: 'system', content: systemPrompt },
      ...history
        .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map(m => ({ role: m.role, content: m.content.slice(0, 4000) })),
      { role: 'user', content: message }
    ];

    let lastErr = null;
    let data = null;
    let usedModel = model;
    // Cap the whole fallback chain so one request can never hang for minutes.
    const deadline = Date.now() + 45000;
    for (const tryModel of ACTIVE_MODELS) {
      if (Date.now() > deadline) {
        lastErr = new Error('AI provider timed out across all models.');
        break;
      }
      usedModel = tryModel;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      let r;
      try {
        r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: tryModel,
            messages,
            temperature: directorMode ? 0.2 : 0.5,
            max_tokens: directorMode ? 1800 : 900
          }),
          signal: controller.signal
        });
      } catch (err) {
        clearTimeout(timeout);
        lastErr = err;
        continue;
      }
      clearTimeout(timeout);
      data = await r.json().catch(() => ({}));
      if (!r.ok) {
        const errMsg = data?.error?.message || data?.error || `Groq API error (${r.status})`;
        lastErr = new Error(errMsg);
        // try next model on model-not-found/decommissioned errors; otherwise stop
        const msg = String(errMsg).toLowerCase();
        if (msg.includes('model') && (msg.includes('not exist') || msg.includes('decommission') || msg.includes('not found') || msg.includes('does not exist') || msg.includes('not supported'))) {
          continue;
        }
        res.status(r.status).json({ error: errMsg, model: tryModel });
        return;
      }
      lastErr = null;
      break;
    }
    if (lastErr) {
      const timedOut = /timed out|abort/i.test(lastErr.message || '');
      res.status(timedOut ? 504 : 502).json({
        error: lastErr.message || 'All AI models failed. Please check your Groq API key and model access.',
        modelsTried: ACTIVE_MODELS
      });
      return;
    }

    const content = data?.choices?.[0]?.message?.content?.trim() || 'No response.';
    if (directorMode) {
      try {
        let rawText = content;
        const fence = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
        if (fence) rawText = fence[1].trim();
        // try to extract first JSON object if there's surrounding text
        if (!rawText.startsWith('{')) {
          const first = rawText.indexOf('{');
          const last = rawText.lastIndexOf('}');
          if (first >= 0 && last > first) rawText = rawText.slice(first, last + 1);
        }
        const rawPlan = JSON.parse(rawText);
        if (!rawPlan || typeof rawPlan !== 'object' || !Array.isArray(rawPlan.steps)) throw new Error('Invalid plan shape.');
        const plan = sanitizeDirectorPlan(rawPlan);
        res.status(200).json({ plan, model: usedModel });
      } catch (_) {
        res.status(502).json({ error: 'AI returned an invalid director plan. Please try again.', raw: content.slice(0, 500) });
      }
      return;
    }
    const { reply, actions } = parseAssistantResponse(content);
    res.status(200).json({ reply, actions, model: usedModel });
  } catch (err) {
    if (err?.name === 'AbortError') {
      res.status(504).json({ error: 'AI provider timed out.' });
      return;
    }
    res.status(500).json({ error: err?.message || 'Server error' });
  }
}
