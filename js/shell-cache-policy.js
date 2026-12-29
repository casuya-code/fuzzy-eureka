/* Shared PWA shell cache policy (Queue item 56).
   Loaded by sw.js through importScripts() and by js/app/48-pwa-shell.js in the page.
   Pure helpers only so the same rules are unit-testable in Node. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AvaShellCachePolicy = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var VERSION = 1;
  var CACHE_PREFIX = 'flipbook-shell-';
  var SW_VERSION = 'v1.0.0';
  var CACHE_NAME = CACHE_PREFIX + SW_VERSION;
  var MAX_RUNTIME_ENTRIES = 450;
  var CORE_FILES = [
    './',
    './index.html',
    './manifest.webmanifest',
    './favicon.svg',
    './favicon.ico',
    './assets/icons/icon-192.png',
    './assets/icons/icon-512.png',
    './assets/icons/icon-maskable-512.png',
    './assets/icons/apple-touch-icon.png',
    './css/app.css',
    './css/shell.css',
    './js/shell-cache-policy.js',
    './js/app/48-pwa-shell.js'
  ];

  function toUrl(input, base) {
    try { return new URL(input, base); } catch (_) { return null; }
  }

  function absoluteNoHash(href) {
    var u = toUrl(href, href);
    if (!u) return '';
    u.hash = '';
    return u.href;
  }

  /* Parse local script/stylesheet/icon references out of the entry HTML. */
  function parseAssetUrls(html, baseUrl, extra) {
    var base = toUrl(baseUrl || './', 'http://localhost/');
    if (!base) return [];
    var seen = Object.create(null);
    var out = [];
    function add(raw) {
      if (!raw || typeof raw !== 'string') return;
      var s = raw.trim();
      if (!s || /^(?:data:|blob:|javascript:|mailto:|tel:|#)/i.test(s)) return;
      if (/^(?:https?:)?\/\//i.test(s)) {
        if (s.indexOf('//') === 0) s = base.protocol + s;
        var ext = toUrl(s, base);
        if (!ext || ext.origin !== base.origin) return;
        s = ext.href;
      }
      var u = toUrl(s, base);
      if (!u || u.origin !== base.origin) return;
      if (/\/api\//.test(u.pathname) || /\/sw\.js$/.test(u.pathname)) return;
      u.hash = '';
      var key = u.href;
      if (!seen[key]) { seen[key] = 1; out.push(key); }
    }
    var re = /(?:src|href)\s*=\s*["']([^"']+)["']/gi;
    var m;
    var text = String(html || '');
    while ((m = re.exec(text))) add(m[1]);
    (extra || []).forEach(add);
    return out;
  }

  /* Decide how the service worker should treat one request.
     Strategies: network-first (documents), stale-while-revalidate (static assets),
     network-only (API, non-GET, cross-origin, range, sw.js). */
  function classifyRequest(opts) {
    opts = opts || {};
    var method = String(opts.method || 'GET').toUpperCase();
    if (method !== 'GET') return { strategy: 'network-only', reason: 'method' };
    if (opts.sameOrigin === false) return { strategy: 'network-only', reason: 'cross-origin' };
    var u = toUrl(opts.url, opts.scope || 'http://localhost/');
    var path = opts.pathname || (u ? u.pathname : '');
    if (/\/(?:api)(?:\/|$)/.test(path)) return { strategy: 'network-only', reason: 'api' };
    if (/\/sw\.js$/.test(path)) return { strategy: 'network-only', reason: 'service-worker' };
    if (opts.hasRange) return { strategy: 'network-only', reason: 'range-request' };
    var mode = String(opts.mode || '');
    if (mode === 'navigate' || opts.destination === 'document') return { strategy: 'network-first', reason: 'navigation' };
    return { strategy: 'stale-while-revalidate', reason: 'asset' };
  }

  function isCacheableResponse(response) {
    if (!response) return false;
    if (response.status !== 200) return false;
    if (response.type && response.type !== 'basic' && response.type !== 'default') return false;
    return true;
  }

  function isShellCacheName(name) {
    return typeof name === 'string' && name.indexOf(CACHE_PREFIX) === 0;
  }

  function cacheName(version) {
    return CACHE_PREFIX + (version || SW_VERSION);
  }

  function formatBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function uniqueName(base, existing, maxLen) {
    var lim = maxLen || 80;
    var b = String(base == null ? '' : base).replace(/[\u0000-\u001f<>:"/\\|?*]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, lim) || 'Untitled';
    var used = Object.create(null);
    (existing || []).forEach(function (n) { used[String(n).toLowerCase()] = 1; });
    if (!used[b.toLowerCase()]) return b;
    for (var i = 2; i < 10000; i++) {
      var suffix = ' (' + i + ')';
      var cand = b.slice(0, Math.max(1, lim - suffix.length)) + suffix;
      if (!used[cand.toLowerCase()]) return cand;
    }
    return b + ' ' + Date.now();
  }

  function sortDocs(docs) {
    return (Array.isArray(docs) ? docs.slice() : []).sort(function (a, b) {
      return (Number(b && b.updatedAt) || 0) - (Number(a && a.updatedAt) || 0);
    });
  }

  function pruneBackups(backups, max) {
    var lim = Math.max(1, Number(max) || 3);
    var sorted = (Array.isArray(backups) ? backups.slice() : []).sort(function (a, b) {
      return (Number(b && b.ts) || 0) - (Number(a && a.ts) || 0);
    });
    return { keep: sorted.slice(0, lim), remove: sorted.slice(lim) };
  }

  return {
    VERSION: VERSION,
    CACHE_PREFIX: CACHE_PREFIX,
    SW_VERSION: SW_VERSION,
    CACHE_NAME: CACHE_NAME,
    MAX_RUNTIME_ENTRIES: MAX_RUNTIME_ENTRIES,
    CORE_FILES: CORE_FILES,
    absoluteNoHash: absoluteNoHash,
    parseAssetUrls: parseAssetUrls,
    classifyRequest: classifyRequest,
    isCacheableResponse: isCacheableResponse,
    isShellCacheName: isShellCacheName,
    cacheName: cacheName,
    formatBytes: formatBytes,
    uniqueName: uniqueName,
    sortDocs: sortDocs,
    pruneBackups: pruneBackups
  };
});
