/* Flipbook Studio PWA service worker (Queue item 56).
   Precaches the app shell discovered from index.html, serves navigations network-first with
   an offline shell fallback, and static assets stale-while-revalidate. API and non-GET
   requests stay network-only. Cache version lives in js/shell-cache-policy.js. */
'use strict';
importScripts('./js/shell-cache-policy.js');
var Policy = self.AvaShellCachePolicy;
var CACHE = Policy.CACHE_NAME;
var CACHE_PREFIX = Policy.CACHE_PREFIX;
var MAX_RUNTIME = Policy.MAX_RUNTIME_ENTRIES;

self.AVA_SHELL_SW_VERSION = Policy.SW_VERSION;

function scopeUrl(rel) {
  try { return new URL(rel, self.registration.scope).href; } catch (_) { return null; }
}

function offlineResponse(message) {
  return new Response(
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Flipbook Studio offline</title>' +
    '<style>body{font:15px -apple-system,BlinkMacSystemFont,sans-serif;background:#16202b;color:#c5c6c7;padding:32px;line-height:1.5}code{color:#7cc4ff}</style></head>' +
    '<body><h1>Flipbook Studio is offline</h1><p>' + String(message || 'This part of the app has not been cached yet. Reconnect once, then use Prepare offline cache in the App &amp; Workspace panel.') + '</p></body></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  );
}

async function discoverCoreAssets() {
  var base = self.registration.scope;
  var core = (Policy.CORE_FILES || []).map(function (r) { return scopeUrl(r); }).filter(Boolean);
  try {
    var res = await fetch(scopeUrl('./index.html'), { cache: 'reload' });
    if (res && res.ok) {
      var html = await res.text();
      return Policy.parseAssetUrls(html, scopeUrl('./index.html'), core);
    }
  } catch (_) { /* use the static core below */ }
  return core;
}

async function cacheOne(cache, url) {
  try {
    var req = new Request(url, { cache: 'reload', credentials: 'same-origin' });
    var res = await fetch(req);
    if (Policy.isCacheableResponse(res)) {
      await cache.put(url, res.clone());
      return true;
    }
  } catch (_) { /* optional asset failed while offline; keep installing the rest */ }
  return false;
}

async function precacheUrls(urls) {
  var cache = await caches.open(CACHE);
  var added = 0;
  for (var i = 0; i < urls.length; i++) {
    if (await cacheOne(cache, urls[i])) added++;
  }
  return added;
}

self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    var urls = await discoverCoreAssets();
    await precacheUrls(urls);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (key) {
      if (Policy.isShellCacheName(key) && key !== CACHE) return caches.delete(key);
      return Promise.resolve(false);
    }));
    await self.clients.claim();
  })());
});

async function trimRuntimeCache(cache) {
  try {
    var keys = await cache.keys();
    var excess = keys.length - MAX_RUNTIME;
    for (var i = 0; i < excess; i++) await cache.delete(keys[i]);
  } catch (_) { /* best effort */ }
}

async function networkFirst(request) {
  var cache = await caches.open(CACHE);
  try {
    var res = await fetch(request);
    if (Policy.isCacheableResponse(res)) {
      try { await cache.put(request, res.clone()); } catch (_) {}
    }
    return res;
  } catch (_) {
    var exact = await cache.match(request, { ignoreSearch: true });
    if (exact) return exact;
    var shell = scopeUrl('./index.html');
    var fallback = shell ? await cache.match(shell) : null;
    if (fallback) return fallback;
    return offlineResponse('Open Flipbook Studio once while online to cache the app shell.');
  }
}

async function staleWhileRevalidate(event, request) {
  var cache = await caches.open(CACHE);
  var cached = await cache.match(request);
  var network = fetch(request).then(async function (res) {
    if (Policy.isCacheableResponse(res)) {
      try {
        await cache.put(request, res.clone());
        trimRuntimeCache(cache);
      } catch (_) {}
    }
    return res;
  }).catch(function () { return null; });
  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  var fresh = await network;
  if (fresh) return fresh;
  return new Response('', { status: 504, statusText: 'Offline and not cached' });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (!req) return;
  var url;
  try { url = new URL(req.url); } catch (_) { return; }
  var sameOrigin = (url.origin === self.location.origin);
  var policy = Policy.classifyRequest({
    url: req.url,
    method: req.method,
    mode: req.mode,
    destination: req.destination,
    sameOrigin: sameOrigin,
    pathname: url.pathname,
    hasRange: !!(req.headers && req.headers.get && req.headers.get('range'))
  });
  if (policy.strategy === 'network-only' || !sameOrigin) return;
  if (policy.strategy === 'network-first') {
    event.respondWith(networkFirst(req));
  } else {
    event.respondWith(staleWhileRevalidate(event, req));
  }
});

async function cacheStatus() {
  var keys = await caches.keys();
  var shell = keys.filter(Policy.isShellCacheName);
  var entries = 0;
  for (var i = 0; i < shell.length; i++) {
    try { entries += (await (await caches.open(shell[i])).keys()).length; } catch (_) {}
  }
  return { version: Policy.SW_VERSION, cache: CACHE, caches: shell, entries: entries };
}

self.addEventListener('message', function (event) {
  var data = event.data || {};
  var port = event.ports && event.ports[0];
  function reply(payload) { if (port) { try { port.postMessage(payload); } catch (_) {} } }
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    reply({ ok: true });
    return;
  }
  if (data.type === 'CACHE_STATUS') {
    event.waitUntil(cacheStatus().then(function (s) { reply({ ok: true, status: s }); }).catch(function (e) { reply({ ok: false, error: String(e && e.message || e) }); }));
    return;
  }
  if (data.type === 'CACHE_URLS') {
    event.waitUntil((async function () {
      try {
        var urls = (Array.isArray(data.urls) ? data.urls : []).map(function (u) { return Policy.absoluteNoHash(u); }).filter(Boolean);
        var added = await precacheUrls(urls);
        var s = await cacheStatus();
        reply({ ok: added > 0, added: added, requested: urls.length, status: s });
      } catch (e) { reply({ ok: false, error: String(e && e.message || e) }); }
    })());
    return;
  }
  if (data.type === 'CLEAR_CACHE') {
    event.waitUntil((async function () {
      try {
        var keys = await caches.keys();
        await Promise.all(keys.filter(Policy.isShellCacheName).map(function (k) { return caches.delete(k); }));
        reply({ ok: true });
      } catch (e) { reply({ ok: false, error: String(e && e.message || e) }); }
    })());
  }
});
