/* Performance pass (Queue item 53):
   - Device profile (low/mid/high tier, touch/compact, adaptive thumbnail budget/cache caps).
   - Dirty-rect tracker with coalescing/intersection helpers (dirty-rect rendering foundation).
   - LRU thumbnail snapshot cache with signature checks + explicit invalidation.
   - Render/thumbnail timing metrics + benchmark helper.
   Pure helpers (Node + browser) exposed on window.AvaPerf. */
(function (root) {
  'use strict';
  var VERSION = 1;

  function num(v, d) { var n = +v; return Number.isFinite(n) ? n : d; }

  /* ---------------- Rect / dirty regions ---------------- */
  function normalizeRect(r) {
    if (!r) return null;
    var x = num(r.x != null ? r.x : r.left, 0);
    var y = num(r.y != null ? r.y : r.top, 0);
    var w = num(r.w != null ? r.w : r.width, 0);
    var h = num(r.h != null ? r.h : r.height, 0);
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    return { x: x, y: y, w: w, h: h };
  }
  function isEmptyRect(r) { return !r || !(r.w > 0) || !(r.h > 0); }
  function unionRect(a, b) {
    if (!a) return b ? { x: b.x, y: b.y, w: b.w, h: b.h } : null;
    if (!b) return { x: a.x, y: a.y, w: a.w, h: a.h };
    var x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y);
    var x1 = Math.max(a.x + a.w, b.x + b.w), y1 = Math.max(a.y + a.h, b.y + b.h);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function intersectRect(a, b) {
    if (!a || !b) return null;
    var x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y);
    var x1 = Math.min(a.x + a.w, b.x + b.w), y1 = Math.min(a.y + a.h, b.y + b.h);
    if (x1 <= x0 || y1 <= y0) return null;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function rectsOverlap(a, b) { return !!intersectRect(a, b); }
  function rectArea(r) { return r ? Math.max(0, r.w) * Math.max(0, r.h) : 0; }

  function createDirtyTracker(width, height, opts) {
    opts = opts || {};
    width = Math.max(0, num(width, 0)); height = Math.max(0, num(height, 0));
    var maxRects = Math.max(1, Math.round(num(opts.maxRects, 8)));
    var full = false, rects = [], marks = 0, fullMarks = 0, consumedFrames = 0, lastRects = 0;
    function clamp(r) {
      var n = normalizeRect(r);
      if (!n) return null;
      if (width > 0) {
        var x0 = Math.max(0, Math.min(width, n.x)), x1 = Math.max(0, Math.min(width, n.x + n.w));
        n = { x: x0, y: n.y, w: x1 - x0, h: n.h };
      }
      if (height > 0) {
        var y0 = Math.max(0, Math.min(height, n.y)), y1 = Math.max(0, Math.min(height, n.y + n.h));
        n = { x: n.x, y: y0, w: n.w, h: y1 - y0 };
      }
      return isEmptyRect(n) ? null : n;
    }
    function mark(rect) {
      marks++;
      if (rect === true || rect === 'all' || full) { if (!full) { full = true; rects = []; } fullMarks++; return; }
      var r = clamp(rect);
      if (!r) return;
      // Grow/merge any overlapping or adjacent regions (coalescing avoids too many passes).
      var merged = [];
      var cur = r;
      for (var i = 0; i < rects.length; i++) {
        var o = rects[i];
        if (rectsOverlap(cur, o) || (cur.x <= o.x + o.w && cur.x + cur.w >= o.x && cur.y <= o.y + o.h && cur.y + cur.h >= o.y)) {
          cur = unionRect(cur, o);
        } else merged.push(o);
      }
      merged.push(cur);
      rects = merged;
      if (rects.length > maxRects) { full = true; rects = []; fullMarks++; }
      // If dirty area covers (almost) the whole canvas treat as full.
      if (width > 0 && height > 0) {
        var covered = 0;
        for (var j = 0; j < rects.length; j++) covered += rectArea(rects[j]);
        if (covered >= width * height * 0.85) { full = true; rects = []; fullMarks++; }
      }
    }
    function markAll() { marks++; full = true; rects = []; fullMarks++; }
    function consume() {
      consumedFrames++;
      if (full) {
        full = false; rects = [];
        lastRects = 1;
        return [{ x: 0, y: 0, w: width, h: height }];
      }
      var out = rects;
      rects = [];
      lastRects = out.length;
      return out;
    }
    function peek() { return full ? [{ x: 0, y: 0, w: width, h: height }] : rects.map(function (r) { return { x: r.x, y: r.y, w: r.w, h: r.h }; }); }
    function stats() {
      return { marks: marks, fullMarks: fullMarks, pendingRects: full ? 1 : rects.length, isFull: full, consumedFrames: consumedFrames, lastRects: lastRects, width: width, height: height, maxRects: maxRects };
    }
    return { mark: mark, markAll: markAll, consume: consume, peek: peek, stats: stats, isFull: function () { return full; }, width: width, height: height };
  }

  /* ---------------- Thumbnail snapshot cache ---------------- */
  function createThumbCache(opts) {
    opts = opts || {};
    var maxEntries = Math.max(1, Math.round(num(opts.maxEntries, 60)));
    var maxPixels = Math.max(1, Math.round(num(opts.maxPixels, 4000000)));
    var map = new Map();
    var totalPixels = 0;
    var stats = { hits: 0, misses: 0, puts: 0, evictions: 0, invalidations: 0, allInvalidations: 0 };
    function pixelsOf(item, explicit) {
      if (explicit != null) return Math.max(1, Math.round(num(explicit, 1)));
      if (item && item.pixels != null) return Math.max(1, Math.round(num(item.pixels, 1)));
      if (item && item.width && item.height) return Math.max(1, Math.round(num(item.width, 1) * num(item.height, 1)));
      return 1;
    }
    function touch(key, entry) { map.delete(key); map.set(key, entry); }
    function evict() {
      while (map.size > maxEntries || totalPixels > maxPixels) {
        var oldest = map.keys().next().value;
        if (oldest === undefined) break;
        var e = map.get(oldest);
        map.delete(oldest);
        totalPixels -= e.pixels;
        stats.evictions++;
        if (typeof opts.onEvict === 'function') { try { opts.onEvict(oldest, e.item); } catch (_) {} }
      }
    }
    function get(key, sig) {
      var e = map.get(key);
      if (!e) { stats.misses++; return null; }
      if (sig !== undefined && e.sig !== sig) {
        map.delete(key); totalPixels -= e.pixels; stats.invalidations++; stats.misses++;
        return null;
      }
      stats.hits++; touch(key, e);
      return e.item;
    }
    function put(key, sig, item, explicitPixels) {
      var old = map.get(key);
      if (old) { totalPixels -= old.pixels; map.delete(key); }
      var px = pixelsOf(item, explicitPixels);
      if (px > maxPixels && map.size > 0) { evict(); }
      map.set(key, { sig: sig, item: item, pixels: px });
      totalPixels += px;
      stats.puts++;
      evict();
      return item;
    }
    function invalidate(key) {
      var e = map.get(key);
      if (e) { map.delete(key); totalPixels -= e.pixels; stats.invalidations++; return true; }
      return false;
    }
    function invalidateAll() {
      var n = map.size;
      map.clear(); totalPixels = 0; stats.allInvalidations++;
      if (n && typeof opts.onEvict === 'function') {
        // Clear without calling onEvict repeatedly is fine; release is caller's job.
      }
      return n;
    }
    function statsSnapshot() {
      return {
        size: map.size, maxEntries: maxEntries, maxPixels: maxPixels, totalPixels: totalPixels,
        hits: stats.hits, misses: stats.misses, puts: stats.puts, evictions: stats.evictions,
        invalidations: stats.invalidations, allInvalidations: stats.allInvalidations,
        hitRate: (stats.hits + stats.misses) > 0 ? stats.hits / (stats.hits + stats.misses) : 0,
        keys: Array.from(map.keys())
      };
    }
    function resetStats() {
      stats.hits = stats.misses = stats.puts = stats.evictions = stats.invalidations = stats.allInvalidations = 0;
    }
    return { get: get, put: put, invalidate: invalidate, invalidateAll: invalidateAll, stats: statsSnapshot, resetStats: resetStats, size: function () { return map.size; } };
  }

  /* ---------------- Device profile / mobile ergonomics ---------------- */
  function profileDevice(env) {
    env = env || {};
    var cores = num(env.hardwareConcurrency, 4);
    var mem = num(env.deviceMemory, 4);
    var touch = !!env.touch;
    var saveData = !!env.saveData;
    var width = num(env.width, 1280);
    var reducedMotion = !!env.reducedMotion;
    var low = saveData || mem <= 2 || cores <= 2;
    var high = !low && !touch && mem >= 8 && cores >= 8;
    var tier = low ? 'low' : (high ? 'high' : 'mid');
    var preset = tier === 'low'
      ? { thumbBudgetMs: 3, thumbMaxEntries: 24, thumbMaxPixels: 1200000, batchFrames: 2 }
      : tier === 'high'
        ? { thumbBudgetMs: 10, thumbMaxEntries: 120, thumbMaxPixels: 8000000, batchFrames: 8 }
        : { thumbBudgetMs: 7, thumbMaxEntries: 60, thumbMaxPixels: 4000000, batchFrames: 4 };
    var compact = width > 0 && width <= 900 || touch;
    return {
      tier: tier, cores: cores, memory: mem, touch: touch, compact: compact, saveData: saveData,
      reducedMotion: reducedMotion, width: width,
      thumbBudgetMs: preset.thumbBudgetMs, thumbMaxEntries: preset.thumbMaxEntries,
      thumbMaxPixels: preset.thumbMaxPixels, batchFrames: preset.batchFrames,
      maxDirtyRects: tier === 'low' ? 4 : tier === 'high' ? 12 : 8,
      notes: ['tier=' + tier, 'touch=' + touch, 'compact=' + compact, 'reducedMotion=' + reducedMotion]
    };
  }

  function browserEnv() {
    if (typeof navigator === 'undefined') return {};
    var mm = (typeof matchMedia === 'function') ? matchMedia : null;
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
    return {
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: navigator.deviceMemory,
      width: typeof innerWidth === 'number' ? innerWidth : 1280,
      touch: mm ? mm('(pointer: coarse)').matches : false,
      saveData: !!(conn && conn.saveData),
      reducedMotion: mm ? mm('(prefers-reduced-motion: reduce)').matches : false
    };
  }

  /* ---------------- Metrics / benchmark helpers ---------------- */
  function createMetrics() {
    var renders = 0, totalRenderMs = 0, renderSamples = [];
    var thumbs = 0, thumbTotalMs = 0, thumbHits = 0, thumbMisses = 0, thumbSamples = [];
    var maxSamples = 240;
    function pushSample(arr, v) { arr.push(v); if (arr.length > maxSamples) arr.shift(); }
    function percentile(arr, p) {
      if (!arr.length) return 0;
      var s = arr.slice().sort(function (a, b) { return a - b; });
      var idx = Math.max(0, Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1));
      return s[idx];
    }
    function recordRender(ms, opts) {
      ms = Math.max(0, num(ms, 0)); renders++; totalRenderMs += ms;
      pushSample(renderSamples, ms);
      if (opts && opts.skipped) stats.skippedRenders = (stats.skippedRenders || 0) + 1;
    }
    function recordThumb(ms, hit) {
      ms = Math.max(0, num(ms, 0)); thumbs++; thumbTotalMs += ms;
      if (hit) thumbHits++; else thumbMisses++;
      pushSample(thumbSamples, ms);
    }
    var stats = { skippedRenders: 0 };
    function snapshot() {
      return {
        renders: renders, avgRenderMs: renders ? totalRenderMs / renders : 0,
        p95RenderMs: percentile(renderSamples, 95), lastRenderMs: renderSamples.length ? renderSamples[renderSamples.length - 1] : 0,
        skippedRenders: stats.skippedRenders,
        thumbs: thumbs, avgThumbMs: thumbs ? thumbTotalMs / thumbs : 0, p95ThumbMs: percentile(thumbSamples, 95),
        thumbHits: thumbHits, thumbMisses: thumbMisses,
        thumbHitRate: (thumbs > 0) ? thumbHits / thumbs : 0
      };
    }
    function reset() { renders = 0; totalRenderMs = 0; renderSamples = []; thumbs = 0; thumbTotalMs = 0; thumbHits = 0; thumbMisses = 0; thumbSamples = []; stats.skippedRenders = 0; }
    return { recordRender: recordRender, recordThumb: recordThumb, stats: snapshot, reset: reset };
  }

  function benchmark(fn, iterations) {
    var n = Math.max(1, Math.round(num(iterations, 20)));
    var samples = [];
    var t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    for (var i = 0; i < n; i++) {
      var s0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      try { fn(i); } catch (e) { /* measured caller responsibility */ }
      var s1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      samples.push(s1 - s0);
    }
    var t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    var sorted = samples.slice().sort(function (a, b) { return a - b; });
    var p95 = sorted[Math.max(0, Math.min(sorted.length - 1, Math.ceil(0.95 * sorted.length) - 1))];
    var total = t1 - t0;
    return {
      iterations: n, totalMs: total, avgMs: total / n, minMs: sorted[0], maxMs: sorted[sorted.length - 1], p95Ms: p95
    };
  }

  var api = {
    VERSION: VERSION,
    normalizeRect: normalizeRect, isEmptyRect: isEmptyRect, unionRect: unionRect,
    intersectRect: intersectRect, rectsOverlap: rectsOverlap, rectArea: rectArea,
    createDirtyTracker: createDirtyTracker,
    createThumbCache: createThumbCache,
    profileDevice: profileDevice,
    createMetrics: createMetrics,
    benchmark: benchmark
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AvaPerf = api;

  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  /* Browser wiring: compute device profile, tag html for CSS, expose perf report/benchmark. */
  var profile = profileDevice(browserEnv());
  window.__perfProfile = profile;
  try {
    var h = document.documentElement;
    if (h && h.classList) {
      h.classList.add('perf-tier-' + profile.tier);
      if (profile.touch) h.classList.add('perf-touch');
      if (profile.compact) h.classList.add('perf-compact');
      if (profile.reducedMotion) h.classList.add('perf-reduced-motion');
    }
  } catch (e) {}
  window.__perfReport = function () {
    var out = { profile: profile, module: VERSION };
    try { if (window.__perfMetrics && window.__perfMetrics.stats) out.metrics = window.__perfMetrics.stats(); } catch (e) {}
    try { if (typeof window.__thumbCacheStats === 'function') out.thumbCache = window.__thumbCacheStats(); } catch (e) {}
    try { if (window.__perfDirty && window.__perfDirty.stats) out.dirty = window.__perfDirty.stats(); } catch (e) {}
    try { if (performance && performance.memory) out.jsHeapMB = Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10; } catch (e) {}
    return out;
  };
  window.__perfBenchmarkRender = function (iterations) {
    return benchmark(function () { if (typeof window.render === 'function') window.render(1); }, iterations || 20);
  };
  window.__perfReset = function () {
    try { if (window.__perfMetrics && window.__perfMetrics.reset) window.__perfMetrics.reset(); } catch (e) {}
    try { if (typeof window.__thumbCacheResetStats === 'function') window.__thumbCacheResetStats(); } catch (e) {}
  };
  window.addEventListener('resize', function () {
    // Recompute compact/touch profile on viewport changes without discarding cache.
    var next = profileDevice(browserEnv());
    var changed = next.compact !== window.__perfProfile.compact || next.tier !== window.__perfProfile.tier;
    window.__perfProfile = next;
    if (changed && document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.remove('perf-tier-low', 'perf-tier-mid', 'perf-tier-high', 'perf-compact');
      document.documentElement.classList.add('perf-tier-' + next.tier);
      if (next.compact) document.documentElement.classList.add('perf-compact');
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);