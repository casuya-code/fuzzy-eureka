/* Large-project memory handling (Queue item 54):
   - Project memory estimation (canvas pixels, data URLs, audio, fonts, buffers) with cycle-safe walk.
   - Profile-based memory budgets (low/mid/high) + action planning + benchmark target evaluation.
   - Bounded byte-budget LRU cache + lazy async decoder (dedupe in-flight, bounded cache).
   - Browser memory report / safe cache trim hooks; audio decode cache lives in 02-project-audio-export.js.
   Pure helpers (Node + browser) exposed on window.AvaMemoryGuard. */
(function (root) {
  'use strict';
  var VERSION = 1;

  function num(v, d) { var n = +v; return Number.isFinite(n) ? n : d; }

  /* ---------------- Size estimation ---------------- */
  function dataUrlBytes(s) {
    if (typeof s !== 'string' || s.slice(0, 5) !== 'data:') return 0;
    var comma = s.indexOf(',');
    if (comma < 0) return 0;
    var meta = s.slice(0, comma), payload = s.slice(comma + 1);
    if (/;base64/i.test(meta)) {
      var pad = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
      return Math.max(0, Math.floor(payload.length * 3 / 4) - pad);
    }
    return payload.length;
  }

  function canvasBytes(v) {
    if (!v || typeof v !== 'object') return 0;
    var w = num(v.width, 0), h = num(v.height, 0);
    if (!(w > 0 && h > 0)) return 0;
    var isCanvas = (typeof v.getContext === 'function') || v.tagName === 'CANVAS' || String(Object.prototype.toString.call(v)) === '[object OffscreenCanvas]' || String(Object.prototype.toString.call(v)) === '[object HTMLCanvasElement]';
    return isCanvas ? Math.round(w * h * 4) : 0;
  }

  function formatBytes(n) {
    n = Math.max(0, num(n, 0));
    if (n < 1024) return Math.round(n) + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' MB';
    return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }

  /* Walk an object graph (live state or packed project JSON) and estimate memory.
     Cycle-safe; canvases counted at w*h*4 once per object; data URLs counted by decoded bytes. */
  function estimateProjectMemory(input, opts) {
    opts = opts || {};
    var buckets = { canvases: 0, imageDataUrls: 0, audio: 0, fonts: 0, buffers: 0, vectorsJson: 0, other: 0 };
    var seen = new WeakSet();
    var stats = { nodes: 0, canvases: 0, dataUrls: 0, truncated: false };
    var maxNodes = Math.max(1000, num(opts.maxNodes, 200000));
    var stack = [{ v: input, key: '', depth: 0 }];
    while (stack.length) {
      var cur = stack.pop();
      var v = cur.v;
      if (v == null) continue;
      var t = typeof v;
      if (t === 'string') {
        if (v.slice(0, 5) === 'data:') {
          var isAudio = /^data:audio\//i.test(v);
          var isFont = /^data:(font|application\/(x-)?font|application\/vnd\.ms-opentype)/i.test(v);
          var bytes = dataUrlBytes(v);
          if (isAudio) buckets.audio += bytes;
          else if (isFont) buckets.fonts += bytes;
          else buckets.imageDataUrls += bytes;
          stats.dataUrls++;
        } else if (v.length > 64) {
          buckets.other += Math.min(v.length * 2, 4 * 1024 * 1024);
        }
        continue;
      }
      if (t === 'number' || t === 'boolean' || t === 'bigint') continue;
      if (t === 'function') continue;
      if (t !== 'object') continue;
      if (seen.has(v)) continue;
      seen.add(v);
      stats.nodes++;
      if (stats.nodes > maxNodes) { stats.truncated = true; break; }
      if (Object.prototype.toString.call(v) === '[object HTMLCanvasElement]' || (typeof v.getContext === 'function' && num(v.width, 0) > 0 && num(v.height, 0) > 0)) {
        var cb = canvasBytes(v);
        if (cb > 0) { buckets.canvases += cb; stats.canvases++; continue; }
      }
      if (Object.prototype.toString.call(v) === '[object OffscreenCanvas]') {
        buckets.canvases += Math.round(num(v.width, 0) * num(v.height, 0) * 4); stats.canvases++; continue;
      }
      // Other DOM nodes must not be traversed (canvases were handled above).
      if (typeof v === 'object' && v.nodeType && typeof v.nodeType === 'number') continue;
      if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) {
        buckets.buffers += num(v.byteLength, 0); continue;
      }
      var keyLower = String(cur.key || '').toLowerCase();
      if (Array.isArray(v)) {
        for (var i = 0; i < v.length; i++) stack.push({ v: v[i], key: cur.key, depth: cur.depth + 1 });
      } else if (v instanceof Map) {
        v.forEach(function (val, k) { stack.push({ v: val, key: String(k), depth: cur.depth + 1 }); });
      } else if (v instanceof Set) {
        v.forEach(function (val) { stack.push({ v: val, key: cur.key, depth: cur.depth + 1 }); });
      } else {
        for (var k in v) {
          if (!Object.prototype.hasOwnProperty.call(v, k)) continue;
          stack.push({ v: v[k], key: k, depth: cur.depth + 1 });
        }
      }
    }
    var total = buckets.canvases + buckets.imageDataUrls + buckets.audio + buckets.fonts + buckets.buffers + buckets.vectorsJson + buckets.other;
    var out = {
      totalBytes: total, totalMB: total / (1024 * 1024), buckets: buckets, stats: stats,
      formatted: formatBytes(total)
    };
    var budget = opts.budget;
    if (budget && budget.projectBytes) {
      out.budgetBytes = budget.projectBytes;
      out.usagePct = budget.projectBytes > 0 ? (total / budget.projectBytes) * 100 : 0;
      out.overBudget = total > budget.projectBytes;
      out.nearBudget = !out.overBudget && out.usagePct >= (budget.warnPct || 80);
    }
    return out;
  }

  /* ---------------- Budgets / plans / benchmark targets ---------------- */
  function budgetForProfile(profile, env) {
    env = env || {};
    var tier = (profile && profile.tier) || 'mid';
    var mem = num(env.deviceMemory, 0);
    var preset = tier === 'low'
      ? { projectMB: 150, warnPct: 75, audioDecodeMB: 24, audioCacheEntries: 24, thumbPixels: 1200000, maxFramesWarning: 120 }
      : tier === 'high'
        ? { projectMB: 600, warnPct: 85, audioDecodeMB: 96, audioCacheEntries: 96, thumbPixels: 8000000, maxFramesWarning: 600 }
        : { projectMB: 300, warnPct: 80, audioDecodeMB: 48, audioCacheEntries: 48, thumbPixels: 4000000, maxFramesWarning: 300 };
    if (mem > 0 && tier === 'mid' && mem >= 6) {
      preset.projectMB = 400; preset.audioDecodeMB = 64; preset.audioCacheEntries = 64;
    }
    return {
      tier: tier, warnPct: preset.warnPct,
      projectBytes: Math.round(preset.projectMB * 1024 * 1024), projectMB: preset.projectMB,
      audioDecodeBytes: Math.round(preset.audioDecodeMB * 1024 * 1024), audioDecodeMB: preset.audioDecodeMB,
      audioCacheEntries: preset.audioCacheEntries,
      thumbPixels: preset.thumbPixels,
      maxFramesWarning: preset.maxFramesWarning
    };
  }

  function planMemoryActions(estimate, budget) {
    budget = budget || {};
    estimate = estimate || { totalBytes: 0, buckets: {} };
    var actions = [];
    var usagePct = budget.projectBytes ? (estimate.totalBytes / budget.projectBytes) * 100 : 0;
    var warnPct = budget.warnPct || 80;
    var b = estimate.buckets || {};
    var hard = usagePct > 100;
    if (hard || usagePct >= warnPct) {
      if ((b.imageDataUrls || 0) > (b.canvases || 0) * 0.5 && (b.imageDataUrls || 0) > 8 * 1024 * 1024) {
        actions.push({ id: 'compress-images', severity: hard ? 'high' : 'medium', title: 'Reduce/save images as lower-size PNG/JPEG', detail: 'Image data URLs are the largest stored payload (' + formatBytes(b.imageDataUrls || 0) + ').' });
      }
      if ((b.canvases || 0) > 32 * 1024 * 1024) {
        actions.push({ id: 'reduce-frame-pixels', severity: hard ? 'high' : 'medium', title: 'Reduce canvas/frame count or resolution', detail: 'Live frame canvases use about ' + formatBytes(b.canvases || 0) + ' of RAM.' });
      }
      if ((b.audio || 0) > 8 * 1024 * 1024) {
        actions.push({ id: 'compress-audio', severity: hard ? 'high' : 'medium', title: 'Trim or compress large audio assets', detail: 'Audio data URLs use ' + formatBytes(b.audio || 0) + '; trim clips or use shorter recordings.' });
      }
      if ((b.fonts || 0) > 1 * 1024 * 1024) {
        actions.push({ id: 'subset-fonts', severity: 'low', title: 'Remove unused embedded fonts', detail: 'Embedded fonts use ' + formatBytes(b.fonts || 0) + '.' });
      }
      actions.push({ id: 'release-caches', severity: hard ? 'high' : 'low', title: 'Release thumbnail/audio decode caches', detail: 'Caches rebuild lazily on demand; safe to clear before large exports/loads.' });
    }
    if (hard) {
      actions.push({ id: 'split-project', severity: 'high', title: 'Split into smaller scenes/projects or export PNG sequence first', detail: 'Estimated ' + formatBytes(estimate.totalBytes) + ' exceeds budget ' + formatBytes(budget.projectBytes || 0) + ' (' + usagePct.toFixed(0) + '%).' });
    }
    return {
      usagePct: usagePct, overBudget: hard, nearBudget: !hard && usagePct >= warnPct,
      actions: actions
    };
  }

  /* Default benchmark targets for large-project checks (see scripts/benchmark_large_project.py). */
  var BENCHMARK_TARGETS = {
    renderAvgMs: 16.6, renderP95Ms: 33.3, thumbHitRateMin: 0.8, openMs: 2500,
    estimateMaxNodes: 200000, maxProjectMB: 400
  };

  function evaluateBenchmarkTargets(result, targets) {
    var t = Object.assign({}, BENCHMARK_TARGETS, targets || {});
    var r = result || {};
    var checks = [];
    function add(name, val, limit, pass, cmp) { checks.push({ name: name, value: val, limit: limit, pass: !!pass, cmp: cmp }); }
    if (r.renderAvgMs != null) add('renderAvgMs', r.renderAvgMs, t.renderAvgMs, r.renderAvgMs <= t.renderAvgMs, '<=');
    if (r.renderP95Ms != null) add('renderP95Ms', r.renderP95Ms, t.renderP95Ms, r.renderP95Ms <= t.renderP95Ms, '<=');
    if (r.thumbHitRate != null) add('thumbHitRate', r.thumbHitRate, t.thumbHitRateMin, r.thumbHitRate >= t.thumbHitRateMin, '>=');
    if (r.openMs != null) add('openMs', r.openMs, t.openMs, r.openMs <= t.openMs, '<=');
    if (r.projectMB != null) add('projectMB', r.projectMB, t.maxProjectMB, r.projectMB <= t.maxProjectMB, '<=');
    return { pass: checks.every(function (c) { return c.pass; }), checks: checks, targets: t };
  }

  /* ---------------- Bounded byte-budget LRU cache ---------------- */
  function createByteCache(opts) {
    opts = opts || {};
    var maxBytes = Math.max(1, Math.round(num(opts.maxBytes, 48 * 1024 * 1024)));
    var maxEntries = Math.max(1, Math.round(num(opts.maxEntries, 64)));
    var costOf = typeof opts.costOf === 'function' ? opts.costOf : function (item) {
      if (item && Number.isFinite(+item.byteLength)) return Math.max(1, +item.byteLength);
      if (item && Number.isFinite(+item.length)) return Math.max(1, +item.length);
      return 1;
    };
    var map = new Map();
    var totalBytes = 0;
    var st = { hits: 0, misses: 0, sets: 0, evictions: 0, invalidations: 0, clears: 0 };
    function touch(k, e) { map.delete(k); map.set(k, e); }
    function trim() {
      while ((map.size > maxEntries || totalBytes > maxBytes) && map.size) {
        var oldest = map.keys().next().value;
        var e = map.get(oldest);
        map.delete(oldest); totalBytes -= e.bytes; st.evictions++;
        if (typeof opts.onEvict === 'function') { try { opts.onEvict(oldest, e.value); } catch (_) {} }
      }
      return map.size;
    }
    function get(key) {
      var e = map.get(key);
      if (!e) { st.misses++; return undefined; }
      st.hits++; touch(key, e); return e.value;
    }
    function peek(key) { var e = map.get(key); return e ? e.value : undefined; }
    function has(key) { return map.has(key); }
    function set(key, value, explicitBytes) {
      var old = map.get(key);
      if (old) { totalBytes -= old.bytes; map.delete(key); }
      var bytes = explicitBytes != null ? Math.max(1, Math.round(num(explicitBytes, 1))) : Math.max(1, Math.round(num(costOf(value), 1)));
      if (bytes > maxBytes) { trim(); if (typeof opts.onEvict === 'function') { try { opts.onEvict(key, value); } catch (_) {} } return value; }
      map.set(key, { value: value, bytes: bytes }); totalBytes += bytes; st.sets++;
      trim();
      return value;
    }
    function del(key) { var e = map.get(key); if (!e) return false; map.delete(key); totalBytes -= e.bytes; st.invalidations++; return true; }
    function clear() { var n = map.size; map.clear(); totalBytes = 0; st.clears++; if (n && typeof opts.onEvict === 'function') { try { opts.onEvict(null, null); } catch (_) {} } return n; }
    function stats() {
      return {
        size: map.size, maxEntries: maxEntries, maxBytes: maxBytes, totalBytes: totalBytes,
        hits: st.hits, misses: st.misses, sets: st.sets, evictions: st.evictions,
        invalidations: st.invalidations, clears: st.clears,
        hitRate: (st.hits + st.misses) > 0 ? st.hits / (st.hits + st.misses) : 0,
        keys: Array.from(map.keys())
      };
    }
    function resetStats() { st.hits = st.misses = st.sets = st.evictions = st.invalidations = st.clears = 0; }
    return { get: get, peek: peek, has: has, set: set, delete: del, clear: clear, trim: trim, stats: stats, resetStats: resetStats, size: function () { return map.size; } };
  }

  /* ---------------- Lazy decoder with bounded cache ---------------- */
  function createLazyDecoder(opts) {
    opts = opts || {};
    if (typeof opts.decode !== 'function') throw new Error('createLazyDecoder requires decode(key, source)');
    var cache = opts.cache || createByteCache({ maxBytes: opts.maxBytes, maxEntries: opts.maxEntries });
    var inflight = new Map();
    var st = { decodes: 0, joins: 0, cacheHits: 0, errors: 0 };
    function get(key, source) {
      var cached = cache.get(key);
      if (cached !== undefined) { st.cacheHits++; return Promise.resolve(cached); }
      if (inflight.has(key)) { st.joins++; return inflight.get(key); }
      st.decodes++;
      var p = Promise.resolve().then(function () { return opts.decode(key, source); }).then(function (val) {
        inflight.delete(key);
        if (val !== undefined && val !== null) cache.set(key, val);
        return val;
      }, function (err) {
        inflight.delete(key); st.errors++;
        throw err;
      });
      inflight.set(key, p);
      return p;
    }
    return {
      get: get,
      peek: function (key) { return cache.peek(key); },
      warm: function (key, source) { return get(key, source); },
      clear: function () { cache.clear(); return inflight.size; },
      stats: function () { return Object.assign({ inflight: inflight.size, decodes: st.decodes, joins: st.joins, cacheHits: st.cacheHits, errors: st.errors }, cache.stats ? { cache: cache.stats() } : {}); }
    };
  }

  var api = {
    VERSION: VERSION,
    dataUrlBytes: dataUrlBytes, canvasBytes: canvasBytes, formatBytes: formatBytes,
    estimateProjectMemory: estimateProjectMemory,
    budgetForProfile: budgetForProfile,
    planMemoryActions: planMemoryActions,
    BENCHMARK_TARGETS: BENCHMARK_TARGETS,
    evaluateBenchmarkTargets: evaluateBenchmarkTargets,
    createByteCache: createByteCache,
    createLazyDecoder: createLazyDecoder
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AvaMemoryGuard = api;

  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  /* Browser wiring: memory budget, live state report, safe trim. */
  function browserProfile() {
    if (window.__perfProfile) return window.__perfProfile;
    if (window.AvaPerf && window.AvaPerf.profileDevice) {
      return window.AvaPerf.profileDevice({
        hardwareConcurrency: navigator.hardwareConcurrency, deviceMemory: navigator.deviceMemory,
        width: innerWidth, touch: (typeof matchMedia === 'function') && matchMedia('(pointer: coarse)').matches
      });
    }
    return { tier: 'mid' };
  }
  window.__memoryBudget = budgetForProfile(browserProfile(), { deviceMemory: navigator.deviceMemory });
  window.__memoryLiveState = function () {
    var state = { width: (typeof W !== 'undefined' ? W : 0), height: (typeof H !== 'undefined' ? H : 0) };
    try { if (typeof frames !== 'undefined') state.frames = frames; } catch (e) {}
    try { if (typeof SC !== 'undefined') state.scenes = SC; } catch (e) {}
    try { if (typeof PROPS !== 'undefined') state.props = PROPS; } catch (e) {}
    try { if (typeof FX !== 'undefined') state.fx = FX; } catch (e) {}
    try { if (typeof POSES !== 'undefined') state.poses = POSES; } catch (e) {}
    try { if (typeof UP !== 'undefined') state.up = UP; } catch (e) {}
    try { if (typeof LIB !== 'undefined') state.audioLibrary = LIB; } catch (e) {}
    try { if (typeof window.__audioLibList === 'function') state.audioAssets = window.__audioLibList(); } catch (e) {}
    return state;
  };
  window.__memoryEstimate = function (target) {
    return estimateProjectMemory(target || window.__memoryLiveState(), { budget: window.__memoryBudget });
  };
  window.__memoryReport = function (target) {
    var est = window.__memoryEstimate(target);
    var plan = planMemoryActions(est, window.__memoryBudget);
    var out = { estimate: est, budget: window.__memoryBudget, plan: plan, profile: browserProfile(), module: VERSION };
    try { if (performance && performance.memory) { out.jsHeapMB = Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10; out.jsHeapLimitMB = Math.round(performance.memory.jsHeapSizeLimit / 1048576 * 10) / 10; } } catch (e) {}
    try { if (typeof window.__thumbCacheStats === 'function') out.thumbCache = window.__thumbCacheStats(); } catch (e) {}
    try { if (typeof window.__audioDecodeCacheStats === 'function') out.audioDecodeCache = window.__audioDecodeCacheStats(); } catch (e) {}
    return out;
  };
  window.__memoryGuardApply = function (opts) {
    opts = opts || {};
    var report = window.__memoryReport();
    var actions = report.plan.actions.map(function (a) { return a.id; });
    var trimmed = { thumbCache: false, audioDecodeCache: false };
    if (actions.indexOf('release-caches') >= 0 || opts.force) {
      try { if (typeof window.__thumbCacheInvalidateAll === 'function') { window.__thumbCacheInvalidateAll(); trimmed.thumbCache = true; } } catch (e) {}
      try { if (typeof window.__audioDecodeCacheTrim === 'function') { window.__audioDecodeCacheTrim(opts.keepRatio || 0.5); trimmed.audioDecodeCache = true; } } catch (e) {}
    }
    if (actions.indexOf('compress-audio') >= 0 || actions.indexOf('compress-images') >= 0 || actions.indexOf('reduce-frame-pixels') >= 0) {
      try { if (typeof flash === 'function') flash('Memory warning: ' + report.estimate.formatted + ' used (' + report.plan.usagePct.toFixed(0) + '% of budget). ' + report.plan.actions[0].title); } catch (e) {}
    }
    return { actions: actions, trimmed: trimmed, report: report };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);