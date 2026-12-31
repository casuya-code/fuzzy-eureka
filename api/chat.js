import aiPrompts from '../js/ai-prompts.js';
import aiRouter from '../js/ai-router.js';
const { PROJECT_KNOWLEDGE, DIRECTOR_SYSTEM_PROMPT } = aiPrompts;
const { PROVIDERS } = aiRouter;
// Vercel Serverless Function - Flipbook Studio AI Assistant server proxy.
// Default path: Groq (GROQ_API_KEY env or Bearer key).
// Proxy path: body.proxy = { providerId, model, apiKey } forwards to a built-in
// provider (Groq, Google AI Studio, OpenRouter, Alibaba DashScope, OpenCode Zen)
// so browser clients can use providers that do not allow direct CORS calls.
// A per-request apiKey is used only for that request and is never stored/logged;
// provider env keys can be used instead when the client does not send a key.
const PROXY_ENV_KEYS = {
  groq: ['GROQ_API_KEY'],
  google: ['GOOGLE_API_KEY', 'GEMINI_API_KEY'],
  openrouter: ['OPENROUTER_API_KEY'],
  alibaba: ['ALIBABA_API_KEY', 'DASHSCOPE_API_KEY'],
  opencode: ['OPENCODE_API_KEY']
};
function envKeyForProvider(providerId){
  const names = PROXY_ENV_KEYS[providerId] || [];
  for (const name of names) {
    const v = (process.env[name] || '').trim();
    if (v) return v;
  }
  return '';
}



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

  let body;
  if (typeof req.body === 'string') {
    try { body = JSON.parse(req.body || '{}'); } catch { res.status(400).json({ error: 'Invalid JSON body' }); return; }
  } else {
    body = (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) ? req.body : {};
  }

  /* Multi-provider server proxy (browser keys sent per request, or env keys). */
  const proxyReq = (body.proxy && typeof body.proxy === 'object' && !Array.isArray(body.proxy)) ? body.proxy : null;
  if (proxyReq) {
    const providerId = String(proxyReq.providerId || proxyReq.provider || '').trim().toLowerCase();
    const meta = PROVIDERS[providerId];
    if (!meta || providerId === 'custom' || proxyReq.custom) {
      res.status(400).json({ error: 'Unknown or unsupported provider for the server proxy.' });
      return;
    }
    const sentKey = String(proxyReq.apiKey || body.apiKey || cleanHeaderKey || '').trim();
    const apiKey = (sentKey && sentKey !== 'undefined' && sentKey !== 'null' && sentKey.length <= 512) ? sentKey : envKeyForProvider(providerId);
    if (!apiKey) {
      const envNames = PROXY_ENV_KEYS[providerId] || [];
      res.status(401).json({ error: 'Missing API key for ' + meta.label + '. Add it in AI providers or set ' + (envNames[0] || 'the provider key') + ' in the server environment.' });
      return;
    }
    const model = String(proxyReq.model || body.model || '').trim().slice(0, 200);
    if (!model) { res.status(400).json({ error: 'Missing model for the server proxy request.' }); return; }
    const directorMode = body.mode === 'director_plan';
    let messages = [];
    if (Array.isArray(body.messages) && body.messages.length) {
      messages = body.messages.slice(-30)
        .filter(m => m && (m.role === 'system' || m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map(m => ({ role: m.role, content: m.content.slice(0, 12000) }));
    }
    if (!messages.length) {
      const rawMessage = (body.message == null ? '' : String(body.message));
      const message = rawMessage.slice(0, 8000).trim();
      if (!message) { res.status(400).json({ error: 'Missing message' }); return; }
      const history = directorMode ? [] : (Array.isArray(body.history) ? body.history.slice(-20) : []);
      let liveContext = '';
      if (!directorMode && body.projectContext && typeof body.projectContext === 'object') {
        try {
          const ctx = JSON.stringify(body.projectContext);
          if (ctx && ctx !== '{}') liveContext = ctx.slice(0, 3000);
        } catch (_) { liveContext = ''; }
      }
      const systemPrompt = directorMode
        ? DIRECTOR_SYSTEM_PROMPT
        : (PROJECT_KNOWLEDGE + (liveContext ? `\n\nLIVE PROJECT SNAPSHOT (from the user's current browser session; use it when answering state/project questions, never repeat raw JSON):\n${liveContext}` : ''));
      messages = [
        { role: 'system', content: systemPrompt },
        ...history
          .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
          .map(m => ({ role: m.role, content: m.content.slice(0, 4000) })),
        { role: 'user', content: message }
      ];
    }
    const targetUrl = meta.baseUrl.replace(/\/+$/, '') + '/chat/completions';
    const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` };
    if (meta.extraHeaders && typeof meta.extraHeaders === 'object') {
      Object.keys(meta.extraHeaders).forEach(h => { headers[h] = meta.extraHeaders[h]; });
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    try {
      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages,
          temperature: (typeof body.temperature === 'number') ? body.temperature : (directorMode ? 0.2 : 0.4),
          max_tokens: Number(body.max_tokens || body.maxTokens) > 0 ? Math.min(8192, Number(body.max_tokens || body.maxTokens)) : (directorMode ? 3072 : 4096),
          stream: false
        }),
        signal: controller.signal
      });
      const rawText = await upstream.text();
      let data = null;
      try { data = rawText ? JSON.parse(rawText) : null; } catch (_) { data = null; }
      if (!upstream.ok) {
        const msg = data?.error?.message || data?.error || rawText.slice(0, 300) || ('Provider HTTP ' + upstream.status);
        res.status(upstream.status).json({ error: String(msg), provider: meta.label, providerId, model });
        return;
      }
      if (!data || typeof data !== 'object') {
        res.status(502).json({ error: 'Provider returned a non-JSON response.', provider: meta.label, providerId, model });
        return;
      }
      if (data.error) {
        const msg = data.error?.message || data.error || 'Provider error';
        res.status(502).json({ error: String(msg), provider: meta.label, providerId, model });
        return;
      }
      res.status(200).json(Object.assign({}, data, { provider: meta.label, providerId, model: data.model || model }));
      return;
    } catch (err) {
      if (err?.name === 'AbortError') { res.status(504).json({ error: 'Provider request timed out.', provider: meta.label, providerId, model }); return; }
      res.status(502).json({ error: (err?.message || 'Provider request failed.'), provider: meta.label, providerId, model });
      return;
    } finally {
      clearTimeout(timeout);
    }
  }

  const apiKey = cleanHeaderKey || (process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) {
    res.status(401).json({ error: 'Missing Groq API key. Set GROQ_API_KEY in Vercel env or enter your key in the AI panel.' });
    return;
  }

  try {
    const rawMessage = (body.message == null ? '' : String(body.message));
    if (rawMessage.length > 8000) {
      res.status(413).json({ error: 'Message is too long.' });
      return;
    }
    const message = rawMessage.slice(0, 8000).trim();
    const directorMode = body.mode === 'director_plan';
    const history = directorMode ? [] : (Array.isArray(body.history) ? body.history.slice(-20) : []);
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
    // Prefer strongest instruction-following model first to reduce hallucinations.
    const ACTIVE_MODELS = envModel ? [envModel] : [
      'llama-3.3-70b-versatile',
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'llama-3.1-8b-instant'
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
            temperature: directorMode ? 0.2 : 0.4,
            max_tokens: directorMode ? 3072 : 4096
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
