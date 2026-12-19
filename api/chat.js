// Vercel Serverless Function - Groq proxy for Flipbook Studio AI Assistant.

const PROJECT_KNOWLEDGE = `
You are the built-in AI assistant for "Flipbook Studio" (single-file HTML app: Flipbook Studio.html).
You must NOT hide information about this project or its code. Be transparent and specific.
You also act as a Quality Assurance (QA) reviewer: when relevant, point out bugs, risks, UX issues, missing validation, and suggest fixes.

PROJECT OVERVIEW
- Browser-based 2D animation studio in one HTML file (canvas + vanilla JS).
- Features: frame-by-frame drawing, layers, onion skin, timeline, playback, camera, rig/stickman, props/stamps, VFX, audio/lip-sync, captions, scene management, export/save.
- AI panel can execute safe predefined actions in the app (no arbitrary JS execution).

MAIN UI AREAS (where to click)
- Top header: Undo, Redo, Export clip, Frame PNG, scene controls (+Scene/Copy scene/Scene prev/next/Delete), Preview film, Export film, Fit, Canvas size/New at size, Save project, Open project, New, Theme, AI.
- Left toolbar: Brush (B), Eraser (E), Fill (G), Line (L), Box (R), Ellipse (O), Move (M), Rotate (T), Scale (S), Lasso (A), Stamp (P), Beam (Y). Also Colour/Size/Smoothing/Beam length.
- Center: canvas stage.
- Right sidebar: Layers, Light table (Onion frames), Paper color, Reference image, Captions, Camera (Centre X/Y, Zoom %, Angle °, Set key/Remove key/Clear, Easing), Layer Transform Keyframes, Sound delay, Stickman Rig controls, Pose Presets, VFX/Camera FX, Glow, Backdrop/UI Stamps, Prop/Stamp controls.
- Bottom: timeline frames / scrub / playback.

KEY FEATURES / HOW TO
- Draw: select Brush/Eraser/Fill/Shape tool, choose color/size, draw on canvas.
- Animate: draw frame 1, add/duplicate frames, enable onion skin, change next frames, play.
- Layers: Add/+Rig/Delete/Up/Down/Merge down/Copy to range/Reset transform; visibility/hold/opacity.
- Rig: Add +Rig layer, drag joints on canvas. Keyframe pose, Reset pose, Int. Rig Poses, Flip pose, Duplicate rig, Attach prop to R/L hand, Detach prop, Throw Prop. Mid-spine control handle bends torso (quadratic curve). Stretch/squash supported in rig pose.
- Camera: set Centre X/Y/Zoom/Angle, Set key, easing (Linear/Ease in/Ease out/Snap). Keyframes stored in CAM.
- Transform keyframes: per-layer keyframes (TK), Set/Remove/Clear, tween/generate frames.
- Props: import image/prop, stamp tool places it, attach to rig hand, pivot X/Y controls rotation anchor, Throw Prop releases with basic velocity/gravity.
- VFX: Impact shake, Impact flash, Debris burst (Angle/Spread controls), Beam tool with glow.
- Audio: dialogue/music/effects tracks, delays, lip-sync mouth shapes.
- Export/save: Export clip, Frame PNG, Preview/Export film, Save/Open project JSON, autosave.

CODE MAP (important functions/areas)
- State: W,H,cv,cx, LM (layers), frames, cur, CAM, SC/scenes, PROPS, FLASHES, TK.
- Rig: defRig(), rigCopy(), rigLerp(), drawRig(), rigPoseFor(), rigHit(), moveRigJoint(), drawRigProp().
- Rendering: render(), compose(), camAt(), camDraw(), drawFlash(), ghost().
- Timeline/project: newFrame(), clone(), buildTL(), sync(), save()/load(), pack()/unpack().
- Interaction: pointer handlers on canvas (draw/move/rotate/scale/rig/beam/stamp/lasso/fill).
- Tweening: $('tg') handler (transform tween / rig tween), $('rgi') rig pose interpolation.
- Camera keys: cks/ckr/ckc handlers.
- VFX: shake/flashBtn/debris/beam.

KNOWN ISSUES / QA NOTES (be honest)
- Throw-prop physics is basic and was partially patched; physics integration is limited (mainly during playback tick) and may not be fully realistic across all frames.
- Beam tool is simple (drag start/end, uses beam length setting on release) and stores beam in flashes; preview exists while dragging.
- Some features are implemented in a compact single-file style; there may be edge cases when switching scenes/layers/frames.
- Browser-only app; no real backend except this AI proxy endpoint.
- Security: the visitor supplies their own Groq API key; it is sent in the request authorization header and is never stored by this app. User messages/project context are sent to Groq when AI is used.

ACTION MODE (important)
When the user asks to create/generate/perform an animation or app action, return a JSON object ONLY (no markdown fences) with this shape:
{
  "reply": "short explanation of what will be done",
  "actions": [
    {"type":"preset_animation","name":"punch","frames":16}
  ]
}
If no actions are needed, return JSON: {"reply":"...","actions":[]}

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
- caption {text:"...", frames:24}
- play
- stop

Rules for actions:
- Use only supported actions.
- Prefer preset_animation for rig character animation requests.
- For "make a stickman punch animation" use create_rig_layer + preset_animation punch (+ optional camera/shake/flash) then play.
- For "jump" use preset_animation jump (uses parabolic arc path). For dash use dash (anticipation+snap). For bounce use bounce (damped bounce). For float/orbit/vibrate/ricochet/whip/settle use matching preset names. For moving a drawing/layer along a path use motion_path.
- Keep actions safe and minimal.
- Still be transparent in reply about limitations.

RESPONSE STYLE
- Be practical and step-by-step.
- If user asks "where is X", give exact button/section name.
- If feature does not exist, say clearly "Not built in" and give closest workaround.
- If user asks about code, explain honestly (file is Flipbook Studio.html unless asked otherwise).
- Include QA warnings/fixes when relevant.
`;

const DIRECTOR_SYSTEM_PROMPT = `You are an Animator vs. Animation choreography director coaching a user inside a 960x540 2D animation studio. The user will paste a scene idea. Do NOT write code or prose. Output ONLY valid JSON containing a title and a steps array of 4 to 8 sequential actions that guide the user to build the scene themselves.

Rules:
- Stage dimensions are width: 960, height: 540. Keep all x in [80, 880] and y in [80, 460].
- Allowed requiredTool: addStickman, addWindow, addToolbarProp, selectMove, addImpact.
- Allowed requiredMotion: dampedBounce, parabolicArc, anticipationSnap, overshootSettle, sCurveWhip, zigZagRicochet, spiralVortex, figureEightLoop, jitterVibration.
- Allowed requiredPose: neutral, tuckedFlip, flyingKick, landingCrouch, hoverGuard.
- Every step must include step, instruction, shortHint, exact numeric atTime in seconds, requiredTool, requiredMotion, requiredPose, starting point from {x,y}, target {x,y}, and tolerance in pixels.
- Output JSON only, in the form {"title":"...","steps":[...]}.
`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const authorization = req.headers?.authorization || req.headers?.Authorization || '';
  const headerKey = /^Bearer\s+(\S+)$/i.exec(authorization)?.[1];
  const apiKey = (headerKey && headerKey.length <= 512) ? headerKey : (process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) {
    res.status(401).json({ error: 'Missing Groq API key. Set GROQ_API_KEY in Vercel env or enter your key in the AI panel.' });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const rawMessage = (body.message || '').toString();
    if (rawMessage.length > 8000) {
      res.status(413).json({ error: 'Message is too long.' });
      return;
    }
    const message = rawMessage.slice(0, 8000);
    const directorMode = body.mode === 'director_plan';
    const history = directorMode ? [] : (Array.isArray(body.history) ? body.history.slice(-12) : []);
    if (!message.trim()) {
      res.status(400).json({ error: 'Missing message' });
      return;
    }
    // Active model fallback chain (Groq). Override with GROQ_MODEL env var (single model) if needed.
    const envModel = (process.env.GROQ_MODEL || '').trim();
    const ACTIVE_MODELS = envModel ? [envModel] : [
      'openai/gpt-oss-20b',
      'qwen/qwen3-32b',
      'llama-3.3-70b-versatile',
      'gemma2-9b-it'
    ];
    const model = ACTIVE_MODELS[0];
    const messages = [
      { role: 'system', content: directorMode ? DIRECTOR_SYSTEM_PROMPT : PROJECT_KNOWLEDGE },
      ...history
        .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map(m => ({ role: m.role, content: m.content.slice(0, 4000) })),
      { role: 'user', content: message }
    ];

    let lastErr = null;
    let data = null;
    let usedModel = model;
    for (const tryModel of ACTIVE_MODELS) {
      usedModel = tryModel;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000);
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
            temperature: 0.2,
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
      res.status(502).json({ error: lastErr.message || 'All AI models failed. Please check your Groq API key and model access.', modelsTried: ACTIVE_MODELS });
      return;
    }

    const content = data?.choices?.[0]?.message?.content?.trim() || 'No response.';
    if (directorMode) {
      try {
        const plan = JSON.parse(content);
        if (!plan || typeof plan !== 'object' || !Array.isArray(plan.steps)) throw new Error('Invalid plan shape.');
        res.status(200).json({ plan, model: usedModel });
      } catch (_) {
        res.status(502).json({ error: 'AI returned an invalid director plan. Please try again.', raw: content.slice(0, 500) });
      }
      return;
    }
    let reply = content;
    let actions = [];
    try {
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.reply === 'string') reply = parsed.reply;
        if (Array.isArray(parsed.actions)) actions = parsed.actions;
      }
    } catch (_) {
      // not JSON; return plain text
    }

    res.status(200).json({ reply, actions, model: usedModel });
  } catch (err) {
    if (err?.name === 'AbortError') {
      res.status(504).json({ error: 'AI provider timed out.' });
      return;
    }
    res.status(500).json({ error: err?.message || 'Server error' });
  }
}
