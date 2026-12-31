const assert = require('assert');

// Minimal localStorage shim before requiring the router (it reads lazily anyway).
const mem = {};
globalThis.localStorage = {
  getItem: k => (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: k => { delete mem[k]; }
};

const R = require('../js/ai-router.js');
let passed = 0;
function ok(name){ passed++; console.log('  ok ' + passed + ' - ' + name); }
function clearStorage(){ Object.keys(mem).forEach(k => delete mem[k]); R.resetHealth(); }

function sseResponse(chunks, opts={}){
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    start(controller){
      chunks.forEach(c => controller.enqueue(enc.encode(c)));
      controller.close();
    }
  });
  return new Response(stream, { status: opts.status || 200, headers: { 'content-type': opts.contentType || 'text/event-stream' } });
}
function jsonResponse(obj, opts={}){
  return new Response(JSON.stringify(obj), { status: opts.status || 200, headers: Object.assign({ 'content-type': 'application/json' }, opts.headers || {}) });
}
function sseText(text, finish='stop', model='m'){
  const pieces = [];
  if(text) pieces.push('data: ' + JSON.stringify({ model, choices: [{ delta: { content: text }, finish_reason: null }] }) + '\n\n');
  pieces.push('data: ' + JSON.stringify({ model, choices: [{ delta: {}, finish_reason: finish }] }) + '\n\n');
  pieces.push('data: [DONE]\n\n');
  return pieces;
}

(async function(){
  /* ---- config registry: multi-provider keys, custom endpoints, round-trip ---- */
  clearStorage();
  let cfg = R.createDefaultConfig();
  assert.deepStrictEqual(R.BUILTIN_ORDER, ['groq', 'google', 'openrouter', 'alibaba', 'opencode']);
  cfg = R.setProviderKey(cfg, 'groq', 'gsk_test_123456');
  cfg = R.setProviderKey(cfg, 'google', 'AIza-test-abcdef');
  cfg = R.setProviderKey(cfg, 'openrouter', 'sk-or-test-9876');
  cfg = R.setProviderKey(cfg, 'alibaba', 'sk-dash-0000');
  cfg = R.setProviderKey(cfg, 'opencode', 'oc-zen-1111');
  cfg = R.addCustomProvider(cfg, { id: 'custom_local', label: 'Local vLLM', baseUrl: 'http://localhost:8000/v1/chat/completions', key: 'local-key', manualModels: ['my-model', 'my-model', ''] });
  assert.strictEqual(cfg.custom.length, 1);
  assert.strictEqual(cfg.custom[0].baseUrl, 'http://localhost:8000/v1');
  assert.deepStrictEqual(cfg.custom[0].manualModels, ['my-model']);
  assert.throws(() => R.addCustomProvider(cfg, { baseUrl: 'ftp://bad' }), /http/i);
  R.saveConfig(cfg);
  clearStorage();
  R.saveConfig(cfg);
  const loaded = R.loadConfig();
  assert.strictEqual(loaded.providers.groq.key, 'gsk_test_123456');
  assert.strictEqual(loaded.providers.google.key, 'AIza-test-abcdef');
  assert.strictEqual(loaded.providers.openrouter.key, 'sk-or-test-9876');
  assert.strictEqual(loaded.providers.alibaba.key, 'sk-dash-0000');
  assert.strictEqual(loaded.providers.opencode.key, 'oc-zen-1111');
  assert.strictEqual(loaded.custom[0].label, 'Local vLLM');
  assert.strictEqual(loaded.providers.groq.key.length <= 512, true);
  assert.strictEqual(R.hasAnyKey(loaded), true);
  assert.strictEqual(R.hasAnyKey(R.createDefaultConfig()), false);
  const cfgs = R.allProviderConfigs(loaded);
  assert.strictEqual(cfgs.length, 6);
  assert.strictEqual(cfgs.filter(p => p.custom).length, 1);
  ok('multi-provider key registry stores 5 built-in keys + custom OpenAI-compatible endpoint');

  /* ---- free + capability scoring and model normalization ---- */
  const orPayload = { data: [
    { id: 'meta-llama/llama-3.3-70b-instruct:free', context_length: 131072, pricing: { prompt: '0', completion: '0' }, created: 1730000000 },
    { id: 'openai/gpt-4o', context_length: 128000, pricing: { prompt: '0.0000025', completion: '0.00001' }, created: 1730000000 },
    { id: 'text-embedding-3-large', pricing: { prompt: '0', completion: '0' } },
    { id: 'deepseek/deepseek-r1:free', context_length: 64000, pricing: { prompt: '0', completion: '0' }, created: 1730000000 }
  ] };
  const orModels = R.normalizeModels('openrouter', orPayload, R.providerMeta('openrouter'));
  assert.strictEqual(orModels.some(m => m.id === 'text-embedding-3-large'), false);
  const freeOr = orModels.filter(m => m.free).map(m => m.id);
  const paidOr = orModels.filter(m => !m.free).map(m => m.id);
  assert.ok(freeOr.includes('meta-llama/llama-3.3-70b-instruct:free'));
  assert.ok(freeOr.includes('deepseek/deepseek-r1:free'));
  assert.deepStrictEqual(paidOr, ['openai/gpt-4o']);
  const score70 = R.scoreModel('groq', { id: 'llama-3.3-70b-versatile' }, R.providerMeta('groq'));
  const score8 = R.scoreModel('groq', { id: 'llama-3.1-8b-instant' }, R.providerMeta('groq'));
  assert.ok(score70.score > score8.score, '70b model outranks 8b');
  const embed = R.scoreModel('groq', { id: 'whisper-large-v3' }, R.providerMeta('groq'));
  assert.strictEqual(embed.excluded, true);
  const paid = R.scoreModel('openrouter', { id: 'openai/gpt-4o', pricing: { prompt: '0.0001', completion: '0.0002' } }, R.providerMeta('openrouter'));
  assert.strictEqual(paid.free, false);
  assert.ok(score70.score > paid.score, 'free high-capability model outranks paid model');

  const googlePayload = { models: [
    { name: 'models/gemini-2.5-pro', displayName: 'Gemini 2.5 Pro', supportedGenerationMethods: ['generateContent'], inputTokenLimit: 1048576 },
    { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'], inputTokenLimit: 1048576 },
    { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] }
  ] };
  const gModels = R.normalizeModels('google', googlePayload, R.providerMeta('google'));
  assert.deepStrictEqual(gModels.map(m => m.id).sort(), ['gemini-2.5-flash', 'gemini-2.5-pro']);
  assert.ok(gModels.every(m => m.free), 'Google free tier flagged');
  ok('free-tier detection and capability scoring prefer capable free chat models and skip embeddings/audio');

  /* ---- candidate ordering: preferred > healthy > free > score ---- */
  clearStorage();
  let c2 = R.createDefaultConfig();
  c2 = R.setProviderKey(c2, 'groq', 'k1');
  c2 = R.setProviderKey(c2, 'openrouter', 'k2');
  c2 = R.setProviderKey(c2, 'opencode', 'k3');
  c2.providers.groq.models = [
    { id: 'llama-3.1-8b-instant', free: true, score: 20 },
    { id: 'llama-3.3-70b-versatile', free: true, score: 60 }
  ];
  c2.providers.openrouter.models = [
    { id: 'deepseek/deepseek-r1:free', free: true, score: 80 },
    { id: 'openai/gpt-4o', free: false, score: 90 }
  ];
  c2.providers.opencode.models = [];
  let cands = R.buildCandidates(c2, { now: 1000 });
  assert.strictEqual(cands[0].model, 'deepseek/deepseek-r1:free', 'best free model first');
  assert.ok(cands.some(c => c.model === 'llama-3.3-70b-versatile'));
  // Paid model comes after all free candidates.
  const firstPaid = cands.findIndex(c => !c.free);
  const lastFree = cands.map(c => c.free).lastIndexOf(true);
  assert.ok(firstPaid > lastFree, 'paid models are fallback only');
  // Preferred model pinned first.
  c2 = R.setPreferred(c2, 'groq', 'llama-3.3-70b-versatile');
  cands = R.buildCandidates(c2, { now: 1000 });
  assert.strictEqual(cands[0].model, 'llama-3.3-70b-versatile');
  assert.strictEqual(cands[0].preferred, true);
  // Cooling-down models sort after healthy ones.
  c2 = R.setPreferred(c2, null, null);
  R.recordFailure('openrouter', 'deepseek/deepseek-r1:free', 'rate_limit', 60000);
  cands = R.buildCandidates(c2, { now: Date.now() });
  assert.strictEqual(cands[0].healthy, true);
  assert.notStrictEqual(cands[0].model, 'deepseek/deepseek-r1:free');
  const cooling = cands.find(c => c.model === 'deepseek/deepseek-r1:free');
  assert.strictEqual(cooling.healthy, false);
  assert.ok(cooling.cooldownMs > 0);
  assert.strictEqual(R.healthSummary('openrouter', 'deepseek/deepseek-r1:free').healthy, false);
  ok('candidate ordering: preferred > healthy > free > capability, paid only as fallback');

  /* ---- SSE parser handles split chunks ---- */
  const parser = R.createSSEParser();
  const streamParts = [
    'data: {"choices":[{"delta":{"content":"Hel"}}]}\n',
    '\ndata: {"choices":[{"delta":{"content":"lo "}}]}\n\ndata: {"choices":[{"delta":{"content":"wor',
    'ld"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n'
  ];
  let joined = '';
  streamParts.forEach(p => { joined += parser.push(p).join(''); });
  joined += parser.flush().join('');
  assert.strictEqual(joined, 'Hello world');
  assert.strictEqual(parser.result().finishReason, 'stop');
  ok('SSE parser accumulates split chunks and finish_reason');

  /* ---- requestChat streams deltas through onDelta ---- */
  clearStorage();
  const streamed = [];
  const fakeFetchStream = async () => sseResponse(sseText('Streamed answer', 'stop', 'llama-3.3-70b-versatile'));
  let reqOpts = null;
  const wrappedFetch = async (url, init) => { reqOpts = { url, body: JSON.parse(init.body), headers: init.headers }; return fakeFetchStream(); };
  const cand = { providerId: 'groq', providerLabel: 'Groq', model: 'llama-3.3-70b-versatile', key: 'k', baseUrl: 'https://api.groq.com/openai/v1', kind: 'openai' };
  const res = await R.requestChat(cand, { messages: [{ role: 'user', content: 'hi' }], fetchImpl: wrappedFetch, onDelta: t => streamed.push(t), maxTokens: 4096 });
  assert.strictEqual(res.text, 'Streamed answer');
  assert.deepStrictEqual(streamed, ['Streamed answer']);
  assert.strictEqual(reqOpts.url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.strictEqual(reqOpts.body.stream, true);
  assert.strictEqual(reqOpts.body.max_tokens, 4096);
  assert.strictEqual(reqOpts.headers.Authorization, 'Bearer k');
  ok('requestChat sends stream:true with high max_tokens and emits streamed text');

  /* ---- routeChat fails over on 429 and records cooldown ---- */
  clearStorage();
  let c3 = R.createDefaultConfig();
  c3 = R.setProviderKey(c3, 'groq', 'k-groq');
  c3 = R.setProviderKey(c3, 'google', 'k-google');
  c3.providers.groq.models = [{ id: 'llama-3.3-70b-versatile', free: true, score: 90 }];
  c3.providers.google.models = [{ id: 'gemini-2.5-flash', free: true, score: 50 }];
  let groqCalls = 0, googleCalls = 0;
  const failoverFetch = async (url) => {
    if (/api\.groq\.com/.test(url)){
      groqCalls++;
      return jsonResponse({ error: { message: 'Rate limit reached for model (429): tokens per minute' } }, { status: 429, headers: { 'retry-after': '30' } });
    }
    googleCalls++;
    return sseResponse(sseText('Google fallback answer', 'stop', 'gemini-2.5-flash'));
  };
  const routed = await R.routeChat({
    config: c3, fetchImpl: failoverFetch, messages: [{ role: 'user', content: 'hello' }],
    maxTokens: 4096, temperature: 0.3
  });
  assert.strictEqual(routed.providerId, 'google');
  assert.strictEqual(routed.text, 'Google fallback answer');
  assert.strictEqual(groqCalls, 1);
  assert.strictEqual(googleCalls, 1);
  assert.strictEqual(routed.attempts.length, 1);
  assert.strictEqual(routed.attempts[0].providerId, 'groq');
  assert.strictEqual(routed.attempts[0].kind, 'rate_limit');
  assert.strictEqual(R.healthSummary('groq', 'llama-3.3-70b-versatile').healthy, false);
  assert.ok(R.cooldownRemainingMs('groq', 'llama-3.3-70b-versatile') > 1000);
  // Next call should skip the cooling Groq model and go straight to Google.
  const routed2 = await R.routeChat({ config: c3, fetchImpl: failoverFetch, messages: [{ role: 'user', content: 'again' }] });
  assert.strictEqual(routed2.providerId, 'google');
  assert.strictEqual(groqCalls, 1, 'cooling model not retried');
  ok('routeChat fails over on 429/quota and cools down the rate-limited model');

  /* ---- quota/auth/model errors also fail over; auth skips that provider ---- */
  clearStorage();
  let c4 = R.createDefaultConfig();
  c4 = R.setProviderKey(c4, 'groq', 'bad-key');
  c4 = R.setProviderKey(c4, 'openrouter', 'k-or');
  c4.providers.groq.models = [{ id: 'llama-3.3-70b-versatile', free: true, score: 90 }, { id: 'openai/gpt-oss-120b', free: true, score: 70 }];
  c4.providers.openrouter.models = [{ id: 'deepseek/deepseek-chat:free', free: true, score: 40 }];
  let triedUrls = [];
  const authFetch = async (url) => {
    triedUrls.push(url);
    if (/api\.groq\.com/.test(url)) return jsonResponse({ error: { message: 'Invalid API Key' } }, { status: 401 });
    return sseResponse(sseText('OpenRouter answer', 'stop', 'deepseek/deepseek-chat:free'));
  };
  const routed3 = await R.routeChat({ config: c4, fetchImpl: authFetch, messages: [{ role: 'user', content: 'hi' }] });
  assert.strictEqual(routed3.providerId, 'openrouter');
  assert.strictEqual(routed3.text, 'OpenRouter answer');
  assert.strictEqual(triedUrls.filter(u => /api\.groq\.com/.test(u)).length, 1, 'bad provider key not retried for every model');
  ok('401 invalid key skips the provider and falls through to the next provider');

  // Quota (402) on first provider, model-not-found (404) on second, success on third.
  clearStorage();
  let c5 = R.createDefaultConfig();
  ['groq', 'google', 'openrouter'].forEach((p, i) => { c5 = R.setProviderKey(c5, p, 'k' + i); });
  c5.providers.groq.models = [{ id: 'llama-3.3-70b-versatile', free: true, score: 90 }];
  c5.providers.google.models = [{ id: 'gemini-2.5-flash', free: true, score: 80 }];
  c5.providers.openrouter.models = [{ id: 'qwen/qwen-2.5-72b-instruct:free', free: true, score: 70 }];
  const quotaFetch = async (url) => {
    if (/api\.groq\.com/.test(url)) return jsonResponse({ error: { message: 'You exceeded your current quota' } }, { status: 402 });
    if (/generativelanguage/.test(url)) return jsonResponse({ error: { message: 'models/gemini-2.5-flash is not found' } }, { status: 404 });
    return sseResponse(sseText('Third provider works', 'stop'));
  };
  const routed4 = await R.routeChat({ config: c5, fetchImpl: quotaFetch, messages: [{ role: 'user', content: 'hi' }] });
  assert.strictEqual(routed4.providerId, 'openrouter');
  assert.deepStrictEqual(routed4.attempts.map(a => a.kind), ['quota', 'model']);
  ok('quota (402) and model-not-found (404) fail over across providers');

  /* ---- auto-continue when finish_reason is length ---- */
  clearStorage();
  let c6 = R.createDefaultConfig();
  c6 = R.setProviderKey(c6, 'google', 'k');
  c6.providers.google.models = [{ id: 'gemini-2.5-flash', free: true, score: 50 }];
  let contCalls = 0;
  const contFetch = async (url, init) => {
    contCalls++;
    const body = JSON.parse(init.body);
    if (contCalls === 1){
      assert.strictEqual(body.messages.length, 1);
      return sseResponse(sseText('Part one. ', 'length'));
    }
    const roles = body.messages.map(m => m.role);
    assert.deepStrictEqual(roles, ['user', 'assistant', 'user']);
    assert.strictEqual(body.messages[1].content, 'Part one. ');
    assert.ok(/Continue exactly where you left off/i.test(body.messages[2].content));
    return sseResponse(sseText('Part two.', 'stop'));
  };
  const contDeltas = [];
  const routed5 = await R.routeChat({ config: c6, fetchImpl: contFetch, maxContinuations: 2, maxTokens: 4096, messages: [{ role: 'user', content: 'write a long answer' }], onDelta: t => contDeltas.push(t) });
  assert.strictEqual(contCalls, 2);
  assert.strictEqual(routed5.text, 'Part one. Part two.');
  assert.strictEqual(routed5.truncated, false);
  assert.strictEqual(contDeltas[contDeltas.length - 1], 'Part one. Part two.');
  ok('routeChat auto-continues a length-truncated response and streams the combined text');

  /* ---- streaming error event + all-fail path ---- */
  clearStorage();
  let c7 = R.createDefaultConfig();
  c7 = R.setProviderKey(c7, 'groq', 'k');
  c7.providers.groq.models = [{ id: 'llama-3.3-70b-versatile', free: true, score: 90 }];
  await assert.rejects(
    () => R.routeChat({ config: c7, fetchImpl: async () => jsonResponse({ error: { message: 'Rate limit exceeded' } }, { status: 429 }), messages: [{ role: 'user', content: 'x' }] }),
    (e) => e.kind === 'rate_limit' && /failed/i.test(e.message) && Array.isArray(e.attempts) && e.attempts.length === 1
  );
  await assert.rejects(
    () => R.routeChat({ config: R.createDefaultConfig(), fetchImpl: async () => sseResponse(sseText('')), messages: [{ role: 'user', content: 'x' }] }),
    (e) => e.kind === 'no_key'
  );
  // Server fallback JSON (plain JSON even though stream:true was requested) is parsed.
  const plain = await R.requestChat(cand, { messages: [{ role: 'user', content: 'hi' }], fetchImpl: async () => new Response(JSON.stringify({ model: 'm', choices: [{ message: { content: 'Plain JSON reply' }, finish_reason: 'stop' }] }), { status: 200, headers: { 'content-type': 'application/json' } }) });
  assert.strictEqual(plain.text, 'Plain JSON reply');
  ok('clear error reporting when all candidates fail, no_key error, and plain JSON fallback parsing');

  /* ---- discovery normalization through provider-specific endpoints ---- */
  clearStorage();
  let c8 = R.createDefaultConfig();
  c8 = R.setProviderKey(c8, 'google', 'AIza-key');
  c8 = R.setProviderKey(c8, 'openrouter', 'or-key');
  const discoverFetch = async (url) => {
    if (/generativelanguage\.googleapis\.com\/v1beta\/models\?key=AIza-key/.test(url)){
      return jsonResponse({ models: [
        { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'], inputTokenLimit: 1048576 },
        { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'], inputTokenLimit: 1048576 },
        { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] }
      ] });
    }
    if (/openrouter\.ai\/api\/v1\/models/.test(url)){
      return jsonResponse({ data: [
        { id: 'meta-llama/llama-3.3-70b-instruct:free', context_length: 131072, pricing: { prompt: '0', completion: '0' } },
        { id: 'openai/gpt-4o', context_length: 128000, pricing: { prompt: '0.0000025', completion: '0.00001' } }
      ] });
    }
    return jsonResponse({ error: 'unexpected url' }, { status: 500 });
  };
  const disc = await R.discoverAll(c8, { fetchImpl: discoverFetch });
  assert.strictEqual(disc.results.length, 2);
  assert.ok(disc.results.every(r => r.ok), JSON.stringify(disc.results));
  const saved = R.loadConfig();
  assert.strictEqual(saved.providers.google.models.length, 2);
  assert.ok(saved.providers.google.models.every(m => m.free));
  assert.strictEqual(saved.providers.openrouter.models.length, 2);
  assert.strictEqual(saved.providers.openrouter.models.filter(m => m.free).length, 1);
  assert.ok(saved.providers.google.discoveredAt > 0);
  const summary = R.providerStatusSummary(saved);
  assert.strictEqual(summary.find(s => s.id === 'google').modelCount, 2);
  assert.strictEqual(summary.find(s => s.id === 'openrouter').freeCount, 1);
  ok('discoverAll queries per-provider model endpoints, normalizes, scores and persists merged results');

  /* ---- server proxy transport (for providers that block browser CORS) ---- */
  clearStorage();
  let c9 = R.createDefaultConfig();
  c9 = R.setProviderKey(c9, 'opencode', 'oc-zen-proxy-key');
  c9.providers.opencode.models = [{ id: 'kimi-k2', free: true, score: 80 }];
  let proxyCall = null;
  const proxyFetch = async (url, init) => {
    proxyCall = { url, body: JSON.parse(init.body), headers: init.headers };
    return jsonResponse({ model: 'kimi-k2', choices: [{ message: { content: 'Proxied reply' }, finish_reason: 'stop' }] });
  };
  const proxied = await R.routeChat({ config: c9, fetchImpl: proxyFetch, proxyUrl: '/api/chat', messages: [{ role: 'user', content: 'hi' }] });
  assert.strictEqual(proxyCall.url, '/api/chat');
  assert.strictEqual(proxyCall.body.proxy.providerId, 'opencode');
  assert.strictEqual(proxyCall.body.proxy.model, 'kimi-k2');
  assert.strictEqual(proxyCall.body.proxy.apiKey, 'oc-zen-proxy-key');
  assert.strictEqual(proxyCall.headers.Authorization, undefined, 'proxy payload carries key, not direct auth header');
  assert.strictEqual(proxyCall.body.stream, false);
  assert.strictEqual(proxied.text, 'Proxied reply');
  assert.strictEqual(proxied.providerId, 'opencode');
  ok('proxyUrl routes chat through /api/chat with provider/key payload and parses the JSON reply');

  // The serverless handler forwards proxy requests to built-in providers and rejects unknown/custom ones.
  const apiMod = await import('../api/chat.js');
  const origFetch = globalThis.fetch;
  let upstreamCall = null;
  globalThis.fetch = async (url, init) => {
    upstreamCall = { url: String(url), headers: init.headers, body: JSON.parse(init.body) };
    return jsonResponse({ model: 'kimi-k2', choices: [{ message: { content: 'Server proxied' }, finish_reason: 'stop' }] });
  };
  const mkRes = () => ({
    statusCode: 0, body: null, headers: {},
    setHeader(k, v){ this.headers[k] = v; },
    status(c){ this.statusCode = c; return this; },
    json(o){ this.body = o; return this; }
  });
  try {
    const resOk = mkRes();
    await apiMod.default({ method: 'POST', headers: {}, body: { proxy: { providerId: 'opencode', model: 'kimi-k2', apiKey: 'oc-secret' }, messages: [{ role: 'user', content: 'hello' }] } }, resOk);
    assert.strictEqual(resOk.statusCode, 200);
    assert.strictEqual(resOk.body.choices[0].message.content, 'Server proxied');
    assert.strictEqual(resOk.body.provider, 'OpenCode Zen');
    assert.strictEqual(upstreamCall.url, 'https://opencode.ai/zen/v1/chat/completions');
    assert.strictEqual(upstreamCall.headers.Authorization, 'Bearer oc-secret');
    assert.strictEqual(upstreamCall.body.model, 'kimi-k2');
    const resBad = mkRes();
    upstreamCall = null;
    await apiMod.default({ method: 'POST', headers: {}, body: { proxy: { providerId: 'custom_evil', model: 'x', apiKey: 'k' }, message: 'hi' } }, resBad);
    assert.strictEqual(resBad.statusCode, 400);
    assert.strictEqual(upstreamCall, null, 'unknown/custom proxy provider never triggers an upstream fetch');
  } finally {
    globalThis.fetch = origFetch;
  }
  ok('api/chat server proxy forwards built-in provider requests and rejects unknown/custom endpoints');

  console.log('\nPASS: ' + passed + ' AI router checks passed.');
})().catch(err => { console.error('FAIL:', err && err.stack || err); process.exit(1); });
