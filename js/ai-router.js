/* ===== Multi-provider AI router: key registry, model discovery, free/capability scoring, rate-limit failover, SSE streaming ===== */
(function(root, factory){
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AvaAIRouter = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function(root){
  'use strict';

  const CONFIG_KEY = 'flipbook.ai.providers.v1';
  const HEALTH_KEY = 'flipbook.ai.health.v1';
  const DEFAULT_TIMEOUT_MS = 45000;

  /* Built-in provider registry. All providers expose an OpenAI-compatible chat
     endpoint; Google discovery uses the native models endpoint so model IDs and
     supported methods are accurate. */
  const PROVIDERS = {
    groq: {
      id: 'groq', label: 'Groq', kind: 'openai',
      baseUrl: 'https://api.groq.com/openai/v1',
      docs: 'https://console.groq.com/keys',
      freeTier: true, priority: 10,
      note: 'Free tier with rate limits (RPM/TPM).'
    },
    google: {
      id: 'google', label: 'Google AI Studio (Gemini)', kind: 'google',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      modelsUrl: 'https://generativelanguage.googleapis.com/v1beta/models',
      docs: 'https://aistudio.google.com/apikey',
      freeTier: true, priority: 20,
      note: 'Free tier for Flash / Flash-Lite models within quota.'
    },
    openrouter: {
      id: 'openrouter', label: 'OpenRouter', kind: 'openai',
      baseUrl: 'https://openrouter.ai/api/v1',
      docs: 'https://openrouter.ai/keys',
      freeTier: false, priority: 30,
      extraHeaders: { 'HTTP-Referer': 'https://flipbook.studio', 'X-Title': 'Flipbook Studio' },
      note: 'Free models are detected from zero pricing (ids ending :free).'
    },
    alibaba: {
      id: 'alibaba', label: 'Alibaba DashScope (Qwen)', kind: 'openai',
      baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
      docs: 'https://bailian.console.alibabacloud.com/',
      freeTier: true, priority: 40,
      note: 'Qwen models via DashScope OpenAI-compatible endpoint (free quota).'
    },
    opencode: {
      id: 'opencode', label: 'OpenCode Zen', kind: 'openai',
      baseUrl: 'https://opencode.ai/zen/v1',
      docs: 'https://opencode.ai/docs/zen/',
      freeTier: true, priority: 50,
      note: 'OpenCode Zen OpenAI-compatible endpoint.'
    }
  };

  const BUILTIN_ORDER = ['groq', 'google', 'openrouter', 'alibaba', 'opencode'];

  /* Static fallback model lists used before discovery (or when a /models call
     is blocked). Discovery replaces these with the live provider list. */
  const DEFAULT_MODELS = {
    groq: ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'llama-3.1-8b-instant'],
    google: ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash-lite'],
    openrouter: [
      'meta-llama/llama-3.3-70b-instruct:free',
      'deepseek/deepseek-chat-v3-0324:free',
      'qwen/qwen-2.5-72b-instruct:free',
      'google/gemini-2.0-flash-exp:free'
    ],
    alibaba: ['qwen-plus', 'qwen-turbo', 'qwen-max', 'qwen3-235b-a22b', 'qwen3-32b'],
    opencode: ['grok-code', 'qwen3-coder', 'kimi-k2', 'big-pickle']
  };

  const NON_CHAT_RE = /(embed|embedding|whisper|tts|speech|transcribe|realtime|moderation|rerank|guard|safety|dall-e|dalle|imagen|image-gen|flux|sdxl|sora|veo|aqa|audio-preview|text-to-audio)/i;
  const LARGE_WORDS_RE = /(pro|max|opus|sonnet|ultra|plus|large|instruct|chat|versatile|reasoning|thinking|turbo|reasoner)/i;
  const SMALL_WORDS_RE = /(mini|flash|lite|tiny|small|nano|instant|micro|scout|haiku|distill)/i;

  function storageGet(key){
    try{ if(root && root.localStorage) return root.localStorage.getItem(key); }catch(_){}
    return null;
  }
  function storageSet(key, value){
    try{ if(root && root.localStorage){ root.localStorage.setItem(key, value); return true; } }catch(_){}
    return false;
  }
  function storageRemove(key){
    try{ if(root && root.localStorage){ root.localStorage.removeItem(key); return true; } }catch(_){}
    return false;
  }

  function clone(v){ try{ return JSON.parse(JSON.stringify(v)); }catch(_){ return v; } }

  function createDefaultConfig(){
    const providers = {};
    BUILTIN_ORDER.forEach(id=>{
      providers[id] = { key: '', enabled: true, baseUrl: '', models: [], discoveredAt: 0, manualModels: [] };
    });
    return { version: 1, providers, custom: [], preferred: null };
  }

  function normalizeModelList(list){
    if(!Array.isArray(list)) return [];
    const out = [];
    const seen = {};
    list.forEach(m=>{
      const id = (typeof m === 'string' ? m : (m && (m.id || m.model || m.name))) || '';
      const s = String(id).trim();
      if(!s || seen[s] || s.length > 200) return;
      seen[s] = 1;
      out.push(s);
    });
    return out.slice(0, 200);
  }

  function normalizeConfig(raw){
    const cfg = createDefaultConfig();
    if(!raw || typeof raw !== 'object') return cfg;
    const inProviders = (raw.providers && typeof raw.providers === 'object') ? raw.providers : {};
    BUILTIN_ORDER.forEach(id=>{
      const src = inProviders[id];
      if(!src || typeof src !== 'object') return;
      const dst = cfg.providers[id];
      if(typeof src.key === 'string') dst.key = src.key.trim().slice(0, 512);
      if(src.enabled === false) dst.enabled = false; else dst.enabled = true;
      if(typeof src.baseUrl === 'string') dst.baseUrl = src.baseUrl.trim().slice(0, 300);
      if(typeof src.discoveredAt === 'number' && isFinite(src.discoveredAt)) dst.discoveredAt = src.discoveredAt;
      dst.manualModels = normalizeModelList(src.manualModels);
      dst.models = (Array.isArray(src.models) ? src.models : []).map(m=>{
        if(!m || typeof m !== 'object') return null;
        const id = String(m.id || m.model || '').trim();
        if(!id || id.length > 200) return null;
        const out = { id };
        if(typeof m.label === 'string') out.label = m.label.slice(0, 160);
        if(typeof m.free === 'boolean') out.free = m.free;
        if(typeof m.paid === 'boolean') out.paid = m.paid;
        if(typeof m.contextLength === 'number' && isFinite(m.contextLength)) out.contextLength = m.contextLength;
        if(typeof m.score === 'number' && isFinite(m.score)) out.score = m.score;
        if(typeof m.createdAt === 'number' && isFinite(m.createdAt)) out.createdAt = m.createdAt;
        return out;
      }).filter(Boolean);
    });
    const customIn = Array.isArray(raw.custom) ? raw.custom : [];
    customIn.slice(0, 12).forEach(c=>{
      if(!c || typeof c !== 'object') return;
      const id = String(c.id || '').trim().slice(0, 60);
      const baseUrl = String(c.baseUrl || '').trim().slice(0, 300);
      if(!id || !/^custom_[\w-]+$/.test(id) || !baseUrl) return;
      cfg.custom.push({
        id,
        label: String(c.label || 'Custom endpoint').trim().slice(0, 80) || 'Custom endpoint',
        baseUrl,
        key: String(c.key || '').trim().slice(0, 512),
        enabled: c.enabled !== false,
        models: (Array.isArray(c.models) ? c.models : []).map(m=>{
          if(!m || typeof m !== 'object') return null;
          const mid = String(m.id || m.model || '').trim();
          if(!mid || mid.length > 200) return null;
          const out = { id: mid };
          if(typeof m.free === 'boolean') out.free = m.free;
          if(typeof m.paid === 'boolean') out.paid = m.paid;
          if(typeof m.contextLength === 'number' && isFinite(m.contextLength)) out.contextLength = m.contextLength;
          if(typeof m.score === 'number' && isFinite(m.score)) out.score = m.score;
          return out;
        }).filter(Boolean),
        discoveredAt: (typeof c.discoveredAt === 'number' && isFinite(c.discoveredAt)) ? c.discoveredAt : 0,
        manualModels: normalizeModelList(c.manualModels)
      });
    });
    if(raw.preferred && typeof raw.preferred === 'object' && raw.preferred.providerId && raw.preferred.model){
      cfg.preferred = { providerId: String(raw.preferred.providerId).slice(0, 60), model: String(raw.preferred.model).slice(0, 200) };
    }
    return cfg;
  }

  function loadConfig(){
    const raw = storageGet(CONFIG_KEY);
    if(!raw) return createDefaultConfig();
    try{ return normalizeConfig(JSON.parse(raw)); }catch(_){ return createDefaultConfig(); }
  }
  function saveConfig(cfg){
    const clean = normalizeConfig(cfg);
    storageSet(CONFIG_KEY, JSON.stringify(clean));
    return clean;
  }

  function providerMeta(id){
    if(PROVIDERS[id]) return PROVIDERS[id];
    return { id, label: id, kind: 'openai', baseUrl: '', freeTier: false, priority: 900, docs: '', note: 'Custom OpenAI-compatible endpoint.' };
  }

  /* Returns every provider (built-in + custom) merged with its saved settings. */
  function allProviderConfigs(cfg){
    cfg = normalizeConfig(cfg);
    const out = [];
    BUILTIN_ORDER.forEach(id=>{
      const meta = PROVIDERS[id];
      const saved = cfg.providers[id] || {};
      const baseUrl = (saved.baseUrl || meta.baseUrl || '').replace(/\/+$/, '');
      out.push({
        id, label: meta.label, kind: meta.kind, baseUrl,
        modelsUrl: meta.modelsUrl || '', docs: meta.docs || '', note: meta.note || '',
        freeTier: !!meta.freeTier, priority: meta.priority || 100,
        extraHeaders: meta.extraHeaders || null,
        key: saved.key || '', enabled: saved.enabled !== false,
        models: Array.isArray(saved.models) ? saved.models : [],
        manualModels: Array.isArray(saved.manualModels) ? saved.manualModels : [],
        discoveredAt: saved.discoveredAt || 0,
        custom: false
      });
    });
    cfg.custom.forEach(c=>{
      const baseUrl = cleanBaseUrl(c.baseUrl);
      out.push({
        id: c.id, label: c.label || 'Custom endpoint', kind: 'openai', baseUrl,
        modelsUrl: '', docs: '', note: 'Custom OpenAI-compatible endpoint.',
        freeTier: true, priority: 900, extraHeaders: null,
        key: c.key || '', enabled: c.enabled !== false,
        models: Array.isArray(c.models) ? c.models : [],
        manualModels: Array.isArray(c.manualModels) ? c.manualModels : [],
        discoveredAt: c.discoveredAt || 0,
        custom: true
      });
    });
    return out;
  }

  function findProviderConfig(cfg, id){
    return allProviderConfigs(cfg).filter(p=>p.id === id)[0] || null;
  }

  function cleanBaseUrl(url){
    let u = String(url || '').trim().replace(/\/+$/, '');
    u = u.replace(/\/chat\/completions$/i, '');
    u = u.replace(/\/models$/i, '');
    return u;
  }

  function setProviderKey(cfg, id, key){
    cfg = normalizeConfig(cfg);
    if(cfg.providers[id]){ cfg.providers[id].key = String(key || '').trim().slice(0, 512); return cfg; }
    const c = cfg.custom.filter(x=>x.id === id)[0];
    if(c) c.key = String(key || '').trim().slice(0, 512);
    return cfg;
  }
  function setProviderEnabled(cfg, id, enabled){
    cfg = normalizeConfig(cfg);
    if(cfg.providers[id]){ cfg.providers[id].enabled = !!enabled; return cfg; }
    const c = cfg.custom.filter(x=>x.id === id)[0];
    if(c) c.enabled = !!enabled;
    return cfg;
  }
  function setProviderBaseUrl(cfg, id, url){
    cfg = normalizeConfig(cfg);
    if(cfg.providers[id]){ cfg.providers[id].baseUrl = String(url || '').trim().slice(0, 300); return cfg; }
    const c = cfg.custom.filter(x=>x.id === id)[0];
    if(c) c.baseUrl = String(url || '').trim().slice(0, 300);
    return cfg;
  }
  function addCustomProvider(cfg, data){
    cfg = normalizeConfig(cfg);
    data = data || {};
    const id = String(data.id || ('custom_' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36))).slice(0, 60);
    if(cfg.custom.some(c=>c.id === id) || PROVIDERS[id]) return cfg;
    const baseUrl = cleanBaseUrl(data.baseUrl || '');
    if(!/^https?:\/\//i.test(baseUrl)) throw new Error('Custom endpoint base URL must start with http:// or https://');
    cfg.custom.push({
      id, label: String(data.label || 'Custom endpoint').trim().slice(0, 80) || 'Custom endpoint',
      baseUrl, key: String(data.key || '').trim().slice(0, 512), enabled: data.enabled !== false,
      models: [], discoveredAt: 0, manualModels: normalizeModelList(data.manualModels)
    });
    return cfg;
  }
  function removeCustomProvider(cfg, id){
    cfg = normalizeConfig(cfg);
    cfg.custom = cfg.custom.filter(c=>c.id !== id);
    if(cfg.preferred && cfg.preferred.providerId === id) cfg.preferred = null;
    return cfg;
  }
  function setPreferred(cfg, providerId, model){
    cfg = normalizeConfig(cfg);
    cfg.preferred = (providerId && model) ? { providerId: String(providerId), model: String(model) } : null;
    return cfg;
  }
  function configuredProviders(cfg){
    return allProviderConfigs(cfg).filter(p=>p.enabled && !!p.key);
  }
  function hasAnyKey(cfg){
    cfg = cfg || loadConfig();
    return allProviderConfigs(cfg).some(p=>p.enabled && !!p.key);
  }

  /* ---------- capability + free-tier scoring ---------- */

  function parsePrice(v){
    if(v == null) return NaN;
    if(typeof v === 'number') return isFinite(v) ? v : NaN;
    const s = String(v).trim();
    if(!s || s === '-' || s === 'n/a') return NaN;
    const n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }

  function classifyFree(providerId, rawModel, meta){
    const m = rawModel || {};
    const id = String(m.id || m.model || m.name || '').toLowerCase();
    const pricing = m.pricing && typeof m.pricing === 'object' ? m.pricing : null;
    if(pricing){
      const p = parsePrice(pricing.prompt);
      const c = parsePrice(pricing.completion);
      const req = parsePrice(pricing.request);
      if((isFinite(p) && p > 0) || (isFinite(c) && c > 0) || (isFinite(req) && req > 0)) return false;
      if((isFinite(p) && p === 0) || (isFinite(c) && c === 0)) return true;
    }
    if(m.free === true) return true;
    if(m.free === false) return false;
    if(m.paid === true) return false;
    if(/:free$/.test(id) || /-free$/.test(id) || /\(free\)/.test(id) || /\bfree\b/.test(id)) return true;
    if(/paid/.test(id) && !/free/.test(id)) return false;
    const base = meta || providerMeta(providerId);
    return !!base.freeTier;
  }

  function scoreModel(providerId, rawModel, meta){
    const m = (typeof rawModel === 'string') ? { id: rawModel } : (rawModel || {});
    const id = String(m.id || m.model || m.name || '').trim();
    const lower = id.toLowerCase();
    const base = meta || providerMeta(providerId);
    const reasons = [];
    let score = 10;

    if(!id) return { id: '', score: -9999, free: false, reasons: ['missing id'] };
    if(NON_CHAT_RE.test(lower)){
      return { id, score: -9999, free: false, excluded: true, reasons: ['non-chat model'] };
    }

    // Parameter size (e.g. 70b, 120b, 8x7b) -> capability proxy, capped.
    let sizeB = 0;
    const sizeMatch = lower.match(/(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*b\b/) || lower.match(/(\d+(?:\.\d+)?)\s*b(?:\b|[-_/])/);
    if(sizeMatch){
      sizeB = sizeMatch[2] ? (parseFloat(sizeMatch[1]) * parseFloat(sizeMatch[2])) : parseFloat(sizeMatch[1]);
      if(isFinite(sizeB) && sizeB > 0){
        const bonus = Math.min(48, sizeB * 0.42);
        score += bonus;
        reasons.push(sizeB + 'B params');
      }
    }
    if(/(\d+)\s*x\s*(\d+(?:\.\d+)?)\s*b|moe/i.test(lower)){ score += 6; reasons.push('MoE'); }

    if(LARGE_WORDS_RE.test(lower)){ score += 14; reasons.push('high-capability class'); }
    if(SMALL_WORDS_RE.test(lower)){ score -= 10; reasons.push('lightweight class'); }
    if(/(gpt-?5|gpt-?4|claude|sonnet|opus|gemini-?2\.5|gemini-?3|deepseek|qwen3|kimi|llama-?4|grok)/i.test(lower)){ score += 4; }
    if(/(cloud|online|search-preview|browsing)/i.test(lower)){ score -= 8; reasons.push('non-general chat variant'); }
    if(/(guard|embed|whisper|tts|vision-only|rerank)/i.test(lower)){ score -= 60; }

    const hostMeta = m.architecture || {};
    if(hostMeta.modality && Array.isArray(hostMeta.modality.input) && typeNotChat(hostMeta.modality)) { score -= 50; reasons.push('non-text chat modality'); }
    const topProvider = m.top_provider || {};
    if(topProvider && typeof topProvider.max_completion_tokens === 'number' && topProvider.max_completion_tokens > 0 && topProvider.max_completion_tokens < 1200){ score -= 8; reasons.push('small completion cap'); }

    const ctx = Number(m.contextLength || m.context_length || m.context_window || m.inputTokenLimit || m.max_input_tokens || 0) || 0;
    if(ctx > 0){
      score += Math.min(10, Math.log2(Math.max(1, ctx / 4096)) * 2.2);
      reasons.push('ctx ' + ctx);
    }

    const free = classifyFree(providerId, m, base);
    if(free){ score += 28; reasons.push('free tier'); } else { score -= 14; reasons.push('paid'); }

    const created = Number(m.createdAt || m.created || 0) || 0;
    if(created > 1700000000){
      // Gentle recency bonus up to ~3 points for 2024+ models.
      const ageYears = Math.max(0, (Date.now() / 1000 - created) / (365 * 24 * 3600));
      score += Math.max(0, 3 - ageYears * 0.7);
    }

    const priority = Number(base.priority || 100);
    if(priority <= 10) score += 1.5;
    else if(priority >= 500) score -= 3;

    return {
      id,
      label: String(m.label || m.displayName || m.name || id).slice(0, 160),
      free,
      paid: !free,
      contextLength: ctx,
      createdAt: created,
      score: Math.round(score * 100) / 100,
      reasons
    };
  }

  function typeNotChat(modality){
    try{
      const inputs = (modality.input || []).map(x=>String(x).toLowerCase());
      if(!inputs.length) return false;
      return inputs.every(x=>x !== 'text');
    }catch(_){ return false; }
  }

  function normalizeModels(providerId, payload, meta){
    const base = meta || providerMeta(providerId);
    let raw = [];
    if(Array.isArray(payload)) raw = payload;
    else if(payload && Array.isArray(payload.data)) raw = payload.data;
    else if(payload && Array.isArray(payload.models)) raw = payload.models;
    else if(payload && payload.data && Array.isArray(payload.data.models)) raw = payload.data.models;
    const out = [];
    const seen = {};
    raw.forEach(item=>{
      if(!item || typeof item !== 'object') return;
      const name = String(item.id || item.model || item.name || '').trim();
      if(!name) return;
      // Google native model list: strip "models/" and keep only chat-capable models.
      let id = name;
      if(providerId === 'google' || base.kind === 'google'){
        if(Array.isArray(item.supportedGenerationMethods) && item.supportedGenerationMethods.indexOf('generateContent') < 0) return;
        id = id.replace(/^models\//, '');
      }
      if(!id || id.length > 200 || seen[id]) return;
      const rawModel = Object.assign({}, item, { id });
      const scored = scoreModel(providerId, rawModel, base);
      if(scored.excluded) return;
      seen[id] = 1;
      out.push(scored);
    });
    out.sort((a, b)=> (b.score - a.score) || a.id.localeCompare(b.id));
    return out;
  }

  /* ---------- health / rate-limit ledger ---------- */

  let health = null;

  function loadHealth(){
    if(health) return health;
    health = {};
    const raw = storageGet(HEALTH_KEY);
    if(raw){
      try{
        const parsed = JSON.parse(raw);
        if(parsed && typeof parsed === 'object') health = parsed;
      }catch(_){ health = {}; }
    }
    return health;
  }
  function saveHealth(){
    try{
      const now = Date.now();
      const trimmed = {};
      Object.keys(health || {}).forEach(k=>{
        const h = health[k];
        if(!h) return;
        if((h.cooldownUntil || 0) > now - 3600000 || (now - (h.lastOk || 0)) < 86400000) trimmed[k] = h;
      });
      health = trimmed;
      storageSet(HEALTH_KEY, JSON.stringify(trimmed));
    }catch(_){}
  }
  function resetHealth(){ health = {}; storageRemove(HEALTH_KEY); }
  function healthKey(providerId, modelId){ return providerId + '::' + modelId; }
  function isHealthy(providerId, modelId, now){
    const h = loadHealth()[healthKey(providerId, modelId)];
    now = now || Date.now();
    return !h || !h.cooldownUntil || h.cooldownUntil <= now;
  }
  function cooldownRemainingMs(providerId, modelId, now){
    const h = loadHealth()[healthKey(providerId, modelId)];
    now = now || Date.now();
    if(!h || !h.cooldownUntil) return 0;
    return Math.max(0, h.cooldownUntil - now);
  }
  function recordSuccess(providerId, modelId){
    const h = loadHealth();
    const k = healthKey(providerId, modelId);
    const prev = h[k] || {};
    h[k] = { lastOk: Date.now(), lastError: '', consecutiveFailures: 0, cooldownUntil: 0, modelId, providerId };
    if(prev.lastRateLimitedAt) h[k].lastRateLimitedAt = prev.lastRateLimitedAt;
    h[k].totalOk = (prev.totalOk || 0) + 1;
    saveHealth();
  }
  function recordFailure(providerId, modelId, kind, retryAfterMs){
    const h = loadHealth();
    const k = healthKey(providerId, modelId);
    const prev = h[k] || {};
    const now = Date.now();
    const failures = (prev.consecutiveFailures || 0) + 1;
    let cooldown = 0;
    if(kind === 'rate_limit' || kind === 'quota'){
      cooldown = Number(retryAfterMs) > 0 ? Number(retryAfterMs) : Math.min(600000, 60000 * Math.pow(1.6, Math.min(4, failures - 1)));
      cooldown = Math.max(5000, Math.min(600000, cooldown));
      prev.lastRateLimitedAt = now;
      prev.totalRateLimits = (prev.totalRateLimits || 0) + 1;
    } else if(kind === 'server' || kind === 'network' || kind === 'timeout'){
      cooldown = Math.min(120000, 15000 * failures);
    } else if(kind === 'model'){
      cooldown = 5 * 60000;
    }
    h[k] = Object.assign({}, prev, {
      providerId, modelId, lastError: kind || 'error', consecutiveFailures: failures,
      cooldownUntil: cooldown ? now + cooldown : 0, lastFailureAt: now, totalFailures: (prev.totalFailures || 0) + 1
    });
    saveHealth();
    return { cooldownMs: cooldown, consecutiveFailures: failures };
  }
  function healthSummary(providerId, modelId){
    const h = loadHealth()[healthKey(providerId, modelId)];
    if(!h) return { healthy: true, cooldownMs: 0, lastError: '', failures: 0, totalOk: 0, rateLimits: 0 };
    return {
      healthy: !h.cooldownUntil || h.cooldownUntil <= Date.now(),
      cooldownMs: Math.max(0, (h.cooldownUntil || 0) - Date.now()),
      lastError: h.lastError || '', failures: h.consecutiveFailures || 0,
      totalOk: h.totalOk || 0, rateLimits: h.totalRateLimits || 0, lastOk: h.lastOk || 0
    };
  }

  /* ---------- candidate selection ---------- */

  function buildCandidates(cfg, opts){
    cfg = normalizeConfig(cfg || loadConfig());
    opts = opts || {};
    const now = opts.now || Date.now();
    const list = [];
    allProviderConfigs(cfg).forEach(p=>{
      if(!p.enabled || !p.key) return;
      let models = [];
      if(Array.isArray(p.models) && p.models.length){
        models = p.models.map(m=> (typeof m === 'string') ? { id: m } : m);
      }
      if(p.manualModels && p.manualModels.length){
        const have = {};
        models.forEach(m=>{ have[m.id] = 1; });
        p.manualModels.forEach(id=>{ if(!have[id]) models.push({ id }); });
      }
      if(!models.length){
        models = (DEFAULT_MODELS[p.id] || []).map(id=>({ id }));
      }
      models.forEach(raw=>{
        const id = String(raw.id || raw.model || '').trim();
        if(!id) return;
        const hasSavedScore = typeof raw.score === 'number' && isFinite(raw.score);
        const scored = hasSavedScore
          ? {
              id, score: raw.score,
              free: (typeof raw.free === 'boolean') ? raw.free : classifyFree(p.id, { id }, p),
              contextLength: Number(raw.contextLength) || 0, reasons: []
            }
          : scoreModel(p.id, raw, p);
        if(scored.excluded) return;
        const healthy = isHealthy(p.id, id, now);
        list.push({
          providerId: p.id, providerLabel: p.label, model: id,
          free: !!scored.free, paid: !!scored.paid, score: scored.score,
          contextLength: scored.contextLength || 0, reasons: scored.reasons || [],
          priority: p.priority || 100, baseUrl: p.baseUrl, kind: p.kind,
          custom: !!p.custom, extraHeaders: p.extraHeaders || null, key: p.key,
          healthy, cooldownMs: cooldownRemainingMs(p.id, id, now),
          preferred: !!(cfg.preferred && cfg.preferred.providerId === p.id && cfg.preferred.model === id)
        });
      });
    });
    const onlyFree = opts.onlyFree === true;
    const pool = onlyFree ? list.filter(c=>c.free) : list;
    pool.sort((a, b)=>{
      if(a.preferred !== b.preferred) return a.preferred ? -1 : 1;
      if(a.healthy !== b.healthy) return a.healthy ? -1 : 1;
      if(a.free !== b.free) return a.free ? -1 : 1;
      if(b.score !== a.score) return b.score - a.score;
      if(a.priority !== b.priority) return a.priority - b.priority;
      return (a.providerId + a.model).localeCompare(b.providerId + b.model);
    });
    return pool;
  }

  /* ---------- errors / SSE / HTTP ---------- */

  function parseRetryAfter(value){
    if(value == null) return 0;
    const s = String(value).trim();
    if(!s) return 0;
    const n = Number(s);
    if(isFinite(n) && n >= 0) return Math.min(600000, n * 1000);
    const t = Date.parse(s);
    if(isFinite(t)) return Math.max(0, Math.min(600000, t - Date.now()));
    return 0;
  }

  function errorMessageText(errObj, fallback){
    if(!errObj) return fallback || '';
    if(typeof errObj === 'string') return errObj;
    if(typeof errObj.error === 'string') return errObj.error;
    if(errObj.error && typeof errObj.error.message === 'string') return errObj.error.message;
    if(typeof errObj.message === 'string') return errObj.message;
    if(typeof errObj.detail === 'string') return errObj.detail;
    return fallback || '';
  }

  function classifyError(status, message, headers){
    const msg = String(message || '').toLowerCase();
    const hdr = headers || {};
    const getH = (name)=>{ try{ return typeof hdr.get === 'function' ? hdr.get(name) : (hdr[name] || hdr[name.toLowerCase()]); }catch(_){ return ''; } };
    let retryAfterMs = parseRetryAfter(getH('retry-after')) || parseRetryAfter(getH('x-ratelimit-reset-requests')) || parseRetryAfter(getH('x-ratelimit-reset-tokens'));
    if(status === 429 || /rate.?limit|too many requests|tokens per minute|requests per minute|rpm|tpm/.test(msg)){
      return { kind: 'rate_limit', status: status || 429, retryAfterMs: retryAfterMs || 0, message: message || 'Rate limit reached (429).' };
    }
    if(status === 402 || /quota|billing|insufficient credits|payment required|credit balance|out of credits|exceeded your current quota/.test(msg)){
      return { kind: 'quota', status: status || 402, retryAfterMs: retryAfterMs || 0, message: message || 'Quota/credits exhausted.' };
    }
    if(status === 401 || status === 403 || /invalid api key|incorrect api key|unauthorized|authentication|permission denied|api key not valid/.test(msg)){
      return { kind: 'auth', status: status || 401, retryAfterMs: 0, message: message || 'Invalid or missing API key.' };
    }
    if(status === 404 || /model.*(not found|does not exist|not exist|decommission|not supported|unsupported|not available)|no such model/.test(msg)){
      return { kind: 'model', status: status || 404, retryAfterMs: 0, message: message || 'Model not available.' };
    }
    if(status === 400 && /model|max_tokens|context|too long/.test(msg)){
      return { kind: 'model', status: 400, retryAfterMs: 0, message: message || 'Model rejected the request.' };
    }
    if(status === 429 || (status >= 500 && status < 600)){
      return { kind: 'server', status: status || 500, retryAfterMs: retryAfterMs || 0, message: message || ('Provider error (' + status + ').') };
    }
    if(status === 0 || /failed to fetch|network|load failed|cors|fetch failed|econn|enotfound|aborted without/.test(msg)){
      return { kind: 'network', status: 0, retryAfterMs: 0, message: message || 'Network/CORS error contacting provider.' };
    }
    return { kind: status ? 'http' : 'unknown', status: status || 0, retryAfterMs: retryAfterMs || 0, message: message || 'Provider request failed.' };
  }

  function makeError(kind, message, extra){
    const e = new Error(message || kind);
    e.kind = kind;
    if(extra) Object.keys(extra).forEach(k=>{ e[k] = extra[k]; });
    return e;
  }

  /* Incremental SSE parser: feed text chunks, returns content deltas + finish reason. */
  function createSSEParser(){
    let buffer = '';
    let finishReason = null;
    let usage = null;
    let model = '';
    let errorEvent = null;
    let rawEventCount = 0;
    function handleLine(line){
      const trimmed = line.replace(/\r$/, '');
      if(!trimmed || trimmed.charAt(0) === ':') return [];
      if(trimmed.indexOf('data:') !== 0) {
        // Some compatible endpoints still emit raw JSON lines without the data: prefix.
        if(trimmed.charAt(0) === '{') return handlePayload(trimmed);
        return [];
      }
      const payload = trimmed.slice(5).trim();
      if(!payload) return [];
      if(payload === '[DONE]'){ finishReason = finishReason || 'stop'; return []; }
      return handlePayload(payload);
    }
    function handlePayload(payload){
      let obj;
      try{ obj = JSON.parse(payload); }catch(_){ return []; }
      rawEventCount++;
      if(obj && obj.error){
        errorEvent = obj.error;
        return [];
      }
      if(obj && obj.model) model = obj.model;
      if(obj && obj.usage) usage = obj.usage;
      const choices = obj && Array.isArray(obj.choices) ? obj.choices : [];
      if(!choices.length) return [];
      const c = choices[0] || {};
      if(c.finish_reason) finishReason = c.finish_reason;
      const out = [];
      const d = c.delta || c.message || {};
      let text = '';
      if(typeof d.content === 'string') text += d.content;
      if(!text && d.message && typeof d.message.content === 'string') text += d.message.content;
      if(!text && typeof c.text === 'string') text += c.text;
      if(text) out.push(text);
      return out;
    }
    return {
      push(chunkText){
        if(!chunkText) return [];
        buffer += chunkText;
        const deltas = [];
        let idx;
        while((idx = buffer.indexOf('\n')) >= 0){
          const line = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 1);
          const got = handleLine(line);
          for(let i = 0; i < got.length; i++) deltas.push(got[i]);
        }
        return deltas;
      },
      flush(){
        const deltas = [];
        if(buffer.trim()){
          const got = handleLine(buffer);
          for(let i = 0; i < got.length; i++) deltas.push(got[i]);
        }
        buffer = '';
        if(errorEvent && !finishReason && rawEventCount === 0){
          const msg = errorMessageText({ error: errorEvent }, 'Stream error');
          const cls = classifyError(0, msg, {});
          const err = makeError(cls.kind, msg, { status: cls.status, retryAfterMs: cls.retryAfterMs });
          throw err;
        }
        return deltas;
      },
      result(){
        return { finishReason: finishReason || null, usage, model, errorEvent, events: rawEventCount };
      }
    };
  }

  /* Extracts plain text from a non-streaming (or JSON) provider response body. */
  function parseJsonCompletion(data){
    if(!data || typeof data !== 'object') return { text: '', finishReason: null, usage: null, model: '' };
    if(data.error){
      const msg = errorMessageText(data, 'Provider error');
      const cls = classifyError(0, msg, {});
      throw makeError(cls.kind, msg, { status: cls.status });
    }
    const choices = Array.isArray(data.choices) ? data.choices : [];
    const c = choices[0] || {};
    const msg = c.message || {};
    const reasoning = msg.reasoning_content || msg.reasoning || '';
    let text = '';
    if(typeof msg.content === 'string') text = msg.content;
    else if(Array.isArray(msg.content)) text = msg.content.map(p=> (p && typeof p.text === 'string') ? p.text : '').join('');
    else if(typeof c.text === 'string') text = c.text;
    // Google native candidates shape (kept as fallback).
    if(!text && Array.isArray(data.candidates)){
      const cand = data.candidates[0] || {};
      const parts = (cand.content && Array.isArray(cand.content.parts)) ? cand.content.parts : [];
      text = parts.map(p=> (p && typeof p.text === 'string') ? p.text : '').join('');
    }
    if(!text && typeof reasoning === 'string') text = reasoning;
    return { text, finishReason: c.finish_reason || null, usage: data.usage || null, model: data.model || '' };
  }

  function buildChatUrl(p){
    if(p.kind === 'google') return p.baseUrl.replace(/\/+$/, '') + '/chat/completions';
    return p.baseUrl.replace(/\/+$/, '') + '/chat/completions';
  }

  async function requestChat(candidate, options){
    options = options || {};
    const fetchImpl = options.fetchImpl || (root && root.fetch ? root.fetch.bind(root) : (typeof fetch !== 'undefined' ? fetch : null));
    if(!fetchImpl) throw makeError('network', 'No fetch implementation available.');
    const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : DEFAULT_TIMEOUT_MS;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timedOut = false;
    let timer = null;
    const outer = options.signal || null;
    const onOuterAbort = ()=>{ if(controller) controller.abort(); };
    if(outer){
      if(outer.aborted){ const e = makeError('aborted', 'Stopped.'); e.userStopped = true; throw e; }
      outer.addEventListener('abort', onOuterAbort, { once: true });
    }
    if(controller) timer = setTimeout(()=>{ timedOut = true; controller.abort(); }, timeoutMs);

    const proxyTarget = options.proxyUrl || (options.proxy ? '/api/chat' : null);
    const useProxy = !!proxyTarget;
    const headers = { 'Content-Type': 'application/json' };
    if(!useProxy){
      headers['Authorization'] = 'Bearer ' + candidate.key;
      if(candidate.extraHeaders) Object.keys(candidate.extraHeaders).forEach(h=>{ headers[h] = candidate.extraHeaders[h]; });
    }
    let payload;
    if(useProxy){
      payload = {
        proxy: { providerId: candidate.providerId, provider: candidate.providerLabel, model: candidate.model, apiKey: candidate.key, custom: !!candidate.custom },
        messages: options.messages,
        temperature: (typeof options.temperature === 'number') ? options.temperature : 0.4,
        max_tokens: Number(options.maxTokens) > 0 ? Number(options.maxTokens) : 4096,
        stream: false
      };
    } else {
      payload = {
        model: candidate.model,
        messages: options.messages,
        temperature: (typeof options.temperature === 'number') ? options.temperature : 0.4,
        max_tokens: Number(options.maxTokens) > 0 ? Number(options.maxTokens) : 4096,
        stream: options.stream !== false
      };
    }
    if(options.stop) payload.stop = options.stop;

    let res;
    try{
      res = await fetchImpl(useProxy ? String(proxyTarget) : buildChatUrl(candidate), {
        method: 'POST', headers, body: JSON.stringify(payload),
        signal: controller ? controller.signal : (outer || undefined)
      });
    }catch(err){
      if(timer) clearTimeout(timer);
      if(outer) outer.removeEventListener('abort', onOuterAbort);
      if(outer && outer.aborted){ const e = makeError('aborted', 'Stopped.'); e.userStopped = true; throw e; }
      if(timedOut) throw makeError('timeout', 'Provider request timed out after ' + Math.round(timeoutMs / 1000) + 's.', { retryAfterMs: 0 });
      const cls = classifyError(0, (err && err.message) || String(err), {});
      // AbortError caused by our own timeout controller.
      if(err && err.name === 'AbortError') throw makeError('timeout', 'Provider request timed out after ' + Math.round(timeoutMs / 1000) + 's.');
      throw makeError(cls.kind, cls.message, { status: cls.status, retryAfterMs: cls.retryAfterMs });
    }

    try{
      if(!res.ok){
        let errBody = null;
        try{ errBody = await res.json(); }catch(_){ try{ errBody = await res.text(); }catch(__){ errBody = null; } }
        const msg = errorMessageText(errBody, 'Provider HTTP ' + res.status) || ('Provider HTTP ' + res.status);
        const cls = classifyError(res.status, msg, res.headers || {});
        throw makeError(cls.kind, msg, { status: res.status, retryAfterMs: cls.retryAfterMs });
      }

      const contentType = String((res.headers && typeof res.headers.get === 'function' && res.headers.get('content-type')) || '').toLowerCase();
      const wantsStream = options.stream !== false && !useProxy;
      let text = '';
      let finishReason = null;
      let usage = null;
      let model = '';

      if(wantsStream && res.body && typeof res.body.getReader === 'function'){
        const reader = res.body.getReader();
        const decoder = (typeof TextDecoder !== 'undefined') ? new TextDecoder('utf-8') : null;
        const parser = createSSEParser();
        let sawSSE = false;
        while(true){
          const read = await reader.read();
          if(read.done) break;
          const chunk = decoder ? decoder.decode(read.value, { stream: true }) : String(read.value);
          if(!chunk) continue;
          if(chunk.indexOf('data:') >= 0 || chunk.indexOf('\n') >= 0 || chunk.trim().charAt(0) === '{') sawSSE = true;
          const deltas = parser.push(chunk);
          for(let i = 0; i < deltas.length; i++){
            text += deltas[i];
            if(typeof options.onDelta === 'function'){
              try{ options.onDelta(text); }catch(_){}
            }
          }
        }
        const tail = parser.flush();
        for(let i = 0; i < tail.length; i++){
          text += tail[i];
          if(typeof options.onDelta === 'function'){ try{ options.onDelta(text); }catch(_){} }
        }
        const meta = parser.result();
        finishReason = meta.finishReason;
        usage = meta.usage;
        model = meta.model || '';
        if(!text && sawSSE && meta.errorEvent){
          const msg = errorMessageText({ error: meta.errorEvent }, 'Provider stream error');
          const cls = classifyError(0, msg, {});
          throw makeError(cls.kind, msg, { status: cls.status });
        }
        if(!text){
          // Some OpenAI-compatible servers ignore stream:true and reply with plain JSON.
          // (Handled below by re-reading text when no chunks were consumed.)
        }
        if(!finishReason && text) finishReason = 'stop';
        return { text, finishReason, usage, model: model || candidate.model, providerId: candidate.providerId, providerLabel: candidate.providerLabel };
      }

      // Non-streaming / no readable body.
      let rawText = '';
      try{ rawText = await res.text(); }catch(_){ rawText = ''; }
      const trimmed = rawText.trim();
      if(wantsStream && trimmed.indexOf('data:') === 0){
        const parser = createSSEParser();
        const deltas = parser.push(rawText + '\n').concat(parser.flush());
        text = deltas.join('');
        const meta = parser.result();
        finishReason = meta.finishReason;
        usage = meta.usage;
        model = meta.model || '';
      } else {
        let data;
        try{ data = trimmed ? JSON.parse(trimmed) : {}; }catch(_){
          throw makeError('bad_response', 'Provider returned a non-JSON response.');
        }
        const parsed = parseJsonCompletion(data);
        text = parsed.text; finishReason = parsed.finishReason; usage = parsed.usage; model = parsed.model;
      }
      if(!finishReason && text) finishReason = 'stop';
      if(typeof options.onDelta === 'function' && text){ try{ options.onDelta(text); }catch(_){} }
      return { text, finishReason, usage, model: model || candidate.model, providerId: candidate.providerId, providerLabel: candidate.providerLabel };
    }catch(err){
      if(err && err.userStopped) throw err;
      if(outer && outer.aborted){ const e = makeError('aborted', 'Stopped.'); e.userStopped = true; throw e; }
      if(timedOut && err && (err.name === 'AbortError' || /abort/i.test(String(err.message || '')))) throw makeError('timeout', 'Provider request timed out after ' + Math.round(timeoutMs / 1000) + 's.');
      throw err;
    }finally{
      if(timer) clearTimeout(timer);
      if(outer) outer.removeEventListener('abort', onOuterAbort);
    }
  }

  /* Routes a chat request through healthy provider/model candidates, streaming
     deltas, auto-continuing when a response stops for length, and failing over
     on 429/quota/auth/model/network errors. */
  async function routeChat(options){
    options = options || {};
    const cfg = normalizeConfig(options.config || loadConfig());
    const messages = Array.isArray(options.messages) ? options.messages.slice() : [];
    if(!messages.length) throw makeError('bad_request', 'No messages supplied.');
    const candidates = buildCandidates(cfg, { onlyFree: options.onlyFree === true });
    if(!candidates.length){
      throw makeError('no_key', 'No AI provider key is configured. Open AI provider settings and add a key.');
    }
    const maxAttempts = Math.max(1, Math.min(14, Number(options.maxAttempts) || 10));
    const maxContinuations = Number.isFinite(options.maxContinuations) ? Math.max(0, Math.min(3, options.maxContinuations)) : 2;
    const deadline = Date.now() + (Number(options.deadlineMs) > 0 ? Number(options.deadlineMs) : 90000);
    const onStatus = typeof options.onStatus === 'function' ? options.onStatus : null;
    const proxyUrl = options.proxyUrl || (options.proxy ? (typeof options.proxy === 'string' ? options.proxy : '/api/chat') : null);
    const attempts = [];
    let tried = 0;
    let lastErr = null;
    let sawRateLimit = false;
    let soonestCooldown = Infinity;
    const deadProviders = {};

    for(let ci = 0; ci < candidates.length && tried < maxAttempts; ci++){
      const cand = candidates[ci];
      if(deadProviders[cand.providerId]) continue;
      if(Date.now() > deadline){
        lastErr = makeError('timeout', 'AI provider timed out across all models.');
        break;
      }
      if(!cand.healthy && !options.ignoreCooldown){
        soonestCooldown = Math.min(soonestCooldown, cand.cooldownMs || 0);
        continue;
      }
      tried++;
      if(onStatus){ try{ onStatus({ phase: 'try', providerId: cand.providerId, providerLabel: cand.providerLabel, model: cand.model }); }catch(_){} }
      let result = null;
      let text = '';
      let err = null;
      try{
        // One candidate, optionally with length continuations.
        let workingMessages = messages.slice();
        let finishReason = null;
        let truncated = false;
        let modelUsed = cand.model;
        for(let cont = 0; cont <= maxContinuations; cont++){
          if(Date.now() > deadline) break;
          const remaining = deadline - Date.now();
          const reqOpts = {
            messages: workingMessages,
            temperature: options.temperature,
            maxTokens: options.maxTokens || 4096,
            stream: options.stream !== false,
            signal: options.signal,
            fetchImpl: options.fetchImpl,
            proxyUrl: proxyUrl || undefined,
            timeoutMs: Math.max(5000, Math.min(Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS, remaining)),
            onDelta: (partial)=>{
              if(typeof options.onDelta === 'function'){ try{ options.onDelta(text + partial); }catch(_){} }
            }
          };
          const r = await requestChat(cand, reqOpts);
          if(r.text) text += r.text;
          finishReason = r.finishReason;
          modelUsed = r.model || modelUsed;
          if(r.finishReason === 'length' || r.finishReason === 'max_tokens'){
            if(cont < maxContinuations && text && (Date.now() < deadline)){
              workingMessages = workingMessages.concat([
                { role: 'assistant', content: text },
                { role: 'user', content: 'Continue exactly where you left off. Do not repeat anything already written and do not restart the answer. Close any open code fence or table cleanly.' }
              ]);
              if(typeof options.onDelta === 'function'){ try{ options.onDelta(text); }catch(_){} }
              continue;
            }
            truncated = true;
          }
          break;
        }
        result = {
          ok: true, text, finishReason, truncated,
          model: modelUsed, providerId: cand.providerId, providerLabel: cand.providerLabel,
          free: cand.free, score: cand.score, attempts: attempts.slice()
        };
        recordSuccess(cand.providerId, cand.model);
        if(onStatus){ try{ onStatus({ phase: 'ok', providerId: cand.providerId, providerLabel: cand.providerLabel, model: modelUsed }); }catch(_){} }
        return result;
      }catch(e){
        err = e;
      }
      if(err && err.userStopped) throw err;
      const kind = (err && err.kind) || 'unknown';
      const status = (err && err.status) || 0;
      const retryAfterMs = (err && err.retryAfterMs) || 0;
      attempts.push({ providerId: cand.providerId, provider: cand.providerLabel, model: cand.model, kind, status, error: (err && err.message) || String(err) });
      if(kind === 'rate_limit' || kind === 'quota' || kind === 'server' || kind === 'network' || kind === 'timeout' || kind === 'model'){
        recordFailure(cand.providerId, cand.model, kind, retryAfterMs);
      } else if(kind === 'auth'){
        recordFailure(cand.providerId, cand.model, 'rate_limit', 120000);
      }
      if(kind === 'rate_limit') sawRateLimit = true;
      lastErr = err;
      if(onStatus){ try{ onStatus({ phase: 'fail', providerId: cand.providerId, providerLabel: cand.providerLabel, model: cand.model, kind, error: (err && err.message) || '' }); }catch(_){} }
      // Auth errors are provider-key specific: skip the rest of this provider's models.
      if(kind === 'auth') deadProviders[cand.providerId] = 1;
    }

    if(!tried){
      if(lastErr) throw lastErr;
      const secs = isFinite(soonestCooldown) ? Math.ceil(soonestCooldown / 1000) : 0;
      throw makeError('rate_limit', 'All configured free models are cooling down after rate limits' + (secs ? '. Try again in about ' + secs + 's.' : '.'), { status: 429, attempts });
    }
    const final = makeError(
      sawRateLimit ? 'rate_limit' : ((lastErr && lastErr.kind) || 'unknown'),
      'All AI provider attempts failed. ' + ((lastErr && lastErr.message) || 'Check your keys and network connection.'),
      { status: sawRateLimit ? 429 : ((lastErr && lastErr.status) || 502), attempts, allAttempts: attempts, cause: lastErr }
    );
    throw final;
  }
  /* ---------- model discovery ---------- */

  async function discoverModels(providerId, cfg, options){
    options = options || {};
    cfg = cfg || loadConfig();
    if(!cfg.providers || !cfg.custom) cfg = normalizeConfig(cfg);
    const p = findProviderConfig(cfg, providerId);
    if(!p) throw makeError('bad_request', 'Unknown provider: ' + providerId);
    if(!p.key) throw makeError('auth', 'Add an API key for ' + p.label + ' first.');
    const fetchImpl = options.fetchImpl || (root && root.fetch ? root.fetch.bind(root) : fetch);
    const meta = { priority: p.priority, freeTier: p.freeTier, kind: p.kind };
    let url, headers = { 'Authorization': 'Bearer ' + p.key };
    if(p.kind === 'google'){
      url = (PROVIDERS.google.modelsUrl || 'https://generativelanguage.googleapis.com/v1beta/models') + '?key=' + encodeURIComponent(p.key);
      headers = {};
    } else {
      url = p.baseUrl.replace(/\/+$/, '') + '/models';
      if(p.extraHeaders) Object.keys(p.extraHeaders).forEach(h=>{ headers[h] = p.extraHeaders[h]; });
    }
    let res;
    try{
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(()=>controller.abort(), Number(options.timeoutMs) || 15000) : null;
      try{
        res = await fetchImpl(url, { method: 'GET', headers, signal: controller ? controller.signal : undefined });
      }finally{ if(timer) clearTimeout(timer); }
    }catch(err){
      throw makeError('network', 'Could not reach ' + p.label + ' models endpoint (' + ((err && err.message) || err) + ').');
    }
    let data = null;
    try{ data = await res.json(); }catch(_){ data = null; }
    if(!res.ok){
      const msg = errorMessageText(data, 'Models endpoint HTTP ' + res.status);
      const cls = classifyError(res.status, msg, res.headers || {});
      throw makeError(cls.kind, msg, { status: res.status });
    }
    const models = normalizeModels(p.id, data, meta);
    // Keep discovery result in config for all providers.
    if(cfg.providers[p.id]){
      cfg.providers[p.id].models = models.map(m=>({ id: m.id, label: m.label, free: m.free, paid: m.paid, contextLength: m.contextLength, score: m.score, createdAt: m.createdAt }));
      cfg.providers[p.id].discoveredAt = Date.now();
    } else {
      const c = cfg.custom.filter(x=>x.id === p.id)[0];
      if(c){
        c.models = models.map(m=>({ id: m.id, label: m.label, free: m.free, paid: m.paid, contextLength: m.contextLength, score: m.score }));
        c.discoveredAt = Date.now();
      }
    }
    if(options.persist !== false) saveConfig(cfg);
    return { providerId: p.id, providerLabel: p.label, models, modelCount: models.length, freeCount: models.filter(m=>m.free).length, best: models[0] || null, config: cfg };
  }

  async function discoverAll(cfg, options){
    const working = normalizeConfig(cfg || loadConfig());
    const providers = allProviderConfigs(working).filter(p=>p.enabled && !!p.key);
    const opts = Object.assign({}, options || {}, { persist: false });
    const settled = await Promise.all(providers.map(p=> discoverModels(p.id, working, opts).then(r=>({ ok: true, providerId: p.id, providerLabel: p.label, modelCount: r.models.length, freeCount: r.models.filter(m=>m.free).length, best: r.models[0] || null })).catch(e=>({ ok: false, providerId: p.id, providerLabel: p.label, error: (e && e.message) || String(e), kind: (e && e.kind) || 'error' }))));
    const merged = saveConfig(working);
    return { results: settled, providers: providers.map(p=>p.id), config: merged };
  }

  function providerStatusSummary(cfg){
    cfg = normalizeConfig(cfg || loadConfig());
    return allProviderConfigs(cfg).map(p=>{
      const models = (p.models && p.models.length) ? p.models : (DEFAULT_MODELS[p.id] || []).map(id=>({ id, free: p.freeTier, score: 0 }));
      const freeCount = models.filter(m=>m.free !== false).length;
      const best = models.slice().sort((a, b)=> (Number(b.score) || 0) - (Number(a.score) || 0))[0] || null;
      return {
        id: p.id, label: p.label, custom: p.custom, enabled: p.enabled, hasKey: !!p.key,
        keyPreview: p.key ? (p.key.slice(0, 4) + '…' + p.key.slice(-4)) : '',
        modelCount: models.length, freeCount, best: best ? best.id : '', discoveredAt: p.discoveredAt || 0,
        healthyModels: models.filter(m=> isHealthy(p.id, m.id)).length
      };
    });
  }

  return {
    VERSION: 1,
    PROVIDERS, BUILTIN_ORDER, DEFAULT_MODELS,
    createDefaultConfig, normalizeConfig, loadConfig, saveConfig,
    providerMeta, allProviderConfigs, findProviderConfig,
    setProviderKey, setProviderEnabled, setProviderBaseUrl,
    addCustomProvider, removeCustomProvider, setPreferred,
    configuredProviders, hasAnyKey,
    classifyFree, scoreModel, normalizeModels, buildCandidates,
    parseRetryAfter, classifyError, errorMessageText,
    createSSEParser, parseJsonCompletion, requestChat, routeChat,
    discoverModels, discoverAll, providerStatusSummary,
    isHealthy, cooldownRemainingMs, recordSuccess, recordFailure, healthSummary, resetHealth,
    cleanBaseUrl
  };
});
