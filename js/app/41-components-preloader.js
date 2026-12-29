/* Queue 45 pass 2: Runtime Components, Preloader & Simple JS API UI.
   Adds the Motion > Components & Preloader card, persists scene components and
   project preloader settings, runs a live interaction preview backed by
   AvaRuntimePlayer component helpers, previews preloader progress using real
   project assets, and documents the simple runtime JS API. No eval/scripts. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var $ = function (id) { return document.getElementById(id); };
  function RP() { return window.AvaRuntimePlayer || null; }
  var GOTO_TYPES = ['goto', 'gotoframe', 'gotoandplay', 'gotoandstop'];
  var LABEL_TYPES = ['label', 'gotolabel'];
  var ACTION_LABELS = {
    play: 'Play', stop: 'Stop', pause: 'Pause',
    goto: 'Go to frame / label', gotoframe: 'Go to frame', gotoandplay: 'Go to and play', gotoandstop: 'Go to and stop',
    label: 'Label jump', gotolabel: 'Go to label', nextframe: 'Next frame', prevframe: 'Previous frame',
    setsymbolstate: 'Set symbol state', symbolstate: 'Symbol state (alias)', setvariable: 'Set variable', setvar: 'Set variable (alias)'
  };
  var TYPE_DEFAULTS = {
    button: { idp: 'btn_', w: 120, h: 36, label: 'Button' },
    slider: { idp: 'sld_', w: 160, h: 24, label: '' },
    draggable: { idp: 'drag_', w: 80, h: 80, label: 'Drag' }
  };
  var preview = { player: null, api: null, sceneIdx: -1, signature: '', lastEvent: '', log: [] };
  var preloaderPreview = { running: false, lastResult: null };
  var dragState = null;

  function say(msg) { try { if (typeof flash === 'function') flash(msg); } catch (_) { } }
  function currentScene() {
    try { if (typeof SC !== 'undefined' && Array.isArray(SC) && SC[si]) return SC[si]; } catch (_) { }
    return null;
  }
  function sceneIdxNow() { try { return (typeof si !== 'undefined') ? Math.round(+si) || 0 : 0; } catch (_) { return 0; } }
  function sceneAt(idx) {
    try { return (typeof SC !== 'undefined' && Array.isArray(SC)) ? SC[Math.round(+idx) || 0] || null : null; } catch (_) { return null; }
  }
  function rawComponents(scene) { return (scene && Array.isArray(scene.components)) ? scene.components : []; }
  function cleanComponents(raw) {
    var r = RP();
    if (r && typeof r.sanitizeComponents === 'function') return r.sanitizeComponents(raw);
    return Array.isArray(raw) ? raw.filter(function (c) { return c && typeof c === 'object'; }) : [];
  }
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (_) { return v; } }
  function beginEdit() {
    try { return (typeof window.__wsBefore === 'function') ? window.__wsBefore() : null; } catch (_) { return null; }
  }
  function commitEdit(before, label) {
    try { if (before && typeof window.__wsCommit === 'function') window.__wsCommit(before, label); } catch (_) { }
  }
  function afterEdit() {
    try { if (typeof save === 'function') save(); } catch (_) { }
    refresh();
  }
  function setStatus(id, msg, err) {
    var el = $(id);
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = err ? '#ffb4a8' : '#9fd3ff';
    el.dataset.state = err ? 'err' : 'ok';
  }
  function blankId(prefix) { return prefix + Math.random().toString(36).slice(2, 7); }

  /* ---------------- Preloader setting ---------------- */
  function normalizePreloader(raw) {
    var r = RP();
    if (r && typeof r.normalizePreloader === 'function') return r.normalizePreloader(raw);
    return raw && typeof raw === 'object' ? raw : {};
  }
  function getPreloader() {
    var r = RP();
    var normalized = normalizePreloader(window.__preloaderSetting);
    if (!window.__preloaderSetting) window.__preloaderSetting = normalized;
    return normalized;
  }
  function setPreloader(raw, opts) {
    opts = opts || {};
    var before = opts.undo === false ? null : beginEdit();
    window.__preloaderSetting = normalizePreloader(raw);
    if (opts.undo !== false) commitEdit(before, 'Set preloader');
    if (!opts.silent) afterEdit();
    renderPreloaderUI();
    return { ok: true, preloader: clone(window.__preloaderSetting) };
  }
  function resetPreloader() {
    var r = RP();
    var def = (r && r.DEFAULT_PRELOADER) ? r.DEFAULT_PRELOADER : { enabled: true, style: 'bar', label: 'Loading...', color: '#3e9fe8', bg: '#0d0d0f', minDurationMs: 300 };
    return setPreloader(clone(def));
  }
  function readPreloaderForm() {
    return {
      enabled: $('preOn') ? !!$('preOn').checked : true,
      style: $('preStyle') ? $('preStyle').value : 'bar',
      label: $('preLabel') ? $('preLabel').value : 'Loading...',
      color: $('preColor') ? $('preColor').value : '#3e9fe8',
      bg: $('preBg') ? $('preBg').value : '#0d0d0f',
      minDurationMs: $('preMinMs') ? +$('preMinMs').value : 300
    };
  }
  function renderPreloaderUI() {
    var pre = getPreloader();
    if ($('preOn')) $('preOn').checked = !!pre.enabled;
    if ($('preStyle') && document.activeElement !== $('preStyle')) $('preStyle').value = pre.style || 'bar';
    if ($('preLabel') && document.activeElement !== $('preLabel')) $('preLabel').value = pre.label || '';
    if ($('preColor')) $('preColor').value = pre.color || '#3e9fe8';
    if ($('preBg')) $('preBg').value = pre.bg || '#0d0d0f';
    if ($('preMinMs') && document.activeElement !== $('preMinMs')) $('preMinMs').value = pre.minDurationMs == null ? 300 : pre.minDurationMs;
  }
  function preloaderOverlayHtml(pre, pct, detail) {
    var p = Math.max(0, Math.min(1, +pct || 0));
    var pctText = pre.showPercent ? (' ' + Math.round(p * 100) + '%') : '';
    var visual = '';
    if (pre.style === 'bar') visual = '<div style="width:100%;height:8px;background:rgba(255,255,255,.14);border-radius:99px;overflow:hidden;margin-top:6px"><div data-pre-bar="1" style="height:100%;width:' + Math.round(p * 100) + '%;background:' + pre.color + ';transition:width .08s linear"></div></div>';
    else if (pre.style === 'spinner') visual = '<div data-pre-spin="1" style="width:22px;height:22px;margin:8px auto 0;border:3px solid rgba(255,255,255,.18);border-top-color:' + pre.color + ';border-radius:50%;animation:preSpin 0.8s linear infinite"></div>';
    else if (pre.style === 'dots') visual = '<div data-pre-dots="1" style="margin-top:8px;letter-spacing:3px;color:' + pre.color + ';font-weight:700">' + (p < 0.34 ? '&#9679; &#9675; &#9675;' : (p < 0.67 ? '&#9679; &#9679; &#9675;' : '&#9679; &#9679; &#9679;')) + '</div>';
    return '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:72px;padding:8px;text-align:center;color:#fff">' +
      '<div style="font-size:13px;font-weight:600">' + escapeHtml(pre.label || 'Loading...') + pctText + '</div>' + visual +
      '<div style="font-size:10px;opacity:.75;margin-top:4px">' + escapeHtml(detail || 'Preparing assets') + '</div></div>';
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function liveAssetProject() {
    var props = [];
    try { if (typeof PROPS !== 'undefined' && Array.isArray(PROPS)) props = PROPS.map(function (p) { return { n: p.n, u: (p.c && p.c.toDataURL) ? p.c.toDataURL() : '' }; }); } catch (_) { }
    var scenes = [];
    try {
      if (typeof SC !== 'undefined' && Array.isArray(SC)) {
        scenes = SC.map(function (s) {
          var sc = { n: s.n || 'Scene', frames: [], components: cleanComponents(s.components) };
          if (s.frames && Array.isArray(s.frames)) {
            sc.frames = s.frames.map(function (f) {
              var c = [];
              if (Array.isArray(f.c)) f.c.forEach(function (cv) { c.push((cv && cv.toDataURL) ? cv.toDataURL() : ''); });
              return { c: c };
            });
          }
          return sc;
        });
      }
    } catch (_) { }
    var audioAssets = [];
    try { if (typeof window.__audioLibPack === 'function') audioAssets = window.__audioLibPack() || []; } catch (_) { }
    var library = [];
    try { if (window.UP && Array.isArray(window.UP.syms)) library = window.UP.syms; } catch (_) { }
    return { props: props, scenes: scenes, audioAssets: audioAssets, library: library, preloader: getPreloader() };
  }
  function renderPreloaderProgress(p, detail) {
    var pre = getPreloader();
    var ov = $('preOverlay');
    if (!ov) return;
    ov.style.display = '';
    ov.style.background = pre.bg || '#0d0d0f';
    ov.innerHTML = preloaderOverlayHtml(pre, p, detail);
    ov.dataset.state = 'loading';
  }
  function hidePreloaderOverlay() {
    var ov = $('preOverlay');
    if (!ov) return;
    ov.style.display = 'none';
    ov.innerHTML = '';
    ov.dataset.state = 'idle';
  }
  function previewPreloader(opts) {
    opts = opts || {};
    var r = RP();
    var pre = getPreloader();
    if (preloaderPreview.running) return Promise.resolve({ ok: false, error: 'Preloader preview already running' });
    if (!r || typeof r.preloadProjectAssets !== 'function') return Promise.resolve({ ok: false, error: 'Runtime preloader unavailable' });
    preloaderPreview.running = true;
    var project = opts.project || liveAssetProject();
    var minMs = opts.minDurationMs != null ? opts.minDurationMs : (opts.respectMin === false ? 0 : pre.minDurationMs);
    var ov = $('preOverlay');
    if (ov) { ov.style.display = ''; ov.style.background = pre.bg || '#0d0d0f'; ov.dataset.state = 'loading'; ov.innerHTML = preloaderOverlayHtml(pre, 0, 'Preparing assets'); }
    setStatus('preStatus', 'Preloader preview running...', false);
    return r.preloadProjectAssets(project, function (p, loaded, total, detail) {
      var phase = (detail && detail.phase) || '';
      if (phase === 'start') renderPreloaderProgress(0, 'Preparing assets');
      else if (phase === 'done') renderPreloaderProgress(1, 'Loaded ' + total + ' asset' + (total === 1 ? '' : 's'));
      else renderPreloaderProgress(p, 'Loading ' + (detail && detail.item ? detail.item.name : 'asset') + ' (' + loaded + '/' + total + ')');
    }, { minDurationMs: minMs }).then(function (res) {
      preloaderPreview.running = false;
      preloaderPreview.lastResult = res;
      if (ov) ov.dataset.state = res && res.success ? 'done' : 'error';
      var msg = 'Preloader preview ' + (res && res.success ? 'complete' : 'finished with warnings') + ': ' + (res ? res.loaded : 0) + '/' + (res ? res.total : 0) + ' asset' + ((res && res.total === 1) ? '' : 's') + (res && res.failed ? ' (' + res.failed + ' failed)' : '');
      setStatus('preStatus', msg, !!(res && res.failed));
      setTimeout(hidePreloaderOverlay, opts.hideDelayMs != null ? opts.hideDelayMs : 500);
      return res;
    }, function (err) {
      preloaderPreview.running = false;
      setStatus('preStatus', 'Preloader preview failed: ' + ((err && err.message) || err), true);
      hidePreloaderOverlay();
      return { ok: false, error: (err && err.message) || String(err) };
    });
  }

  /* ---------------- Component model operations ---------------- */
  function validateComponent(raw) {
    var r = RP();
    if (!r || typeof r.validateComponent !== 'function') return { ok: false, error: 'Runtime component model unavailable' };
    return r.validateComponent(raw);
  }
  function getComponents(sceneIdx) {
    var sc = sceneIdx == null ? currentScene() : sceneAt(sceneIdx);
    return clone(rawComponents(sc));
  }
  function findIndexById(scene, id) {
    var list = rawComponents(scene);
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return i;
    return -1;
  }
  function addComponent(raw) {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var v = validateComponent(raw);
    if (!v.ok) return { ok: false, error: v.error };
    var list = rawComponents(sc);
    if (findIndexById(sc, v.component.id) >= 0) return { ok: false, error: 'Component id already exists: ' + v.component.id };
    var before = beginEdit();
    if (!Array.isArray(sc.components)) sc.components = [];
    sc.components.push(v.component);
    commitEdit(before, 'Add component');
    afterEdit();
    return { ok: true, component: clone(v.component), index: sc.components.length - 1 };
  }
  function updateComponent(id, raw) {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var list = rawComponents(sc);
    var idx = -1;
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) { idx = i; break; }
    if (idx < 0) return { ok: false, error: 'Component not found: ' + id };
    var source = Object.assign({}, raw);
    if (source.id == null || source.id === '') source.id = id;
    var v = validateComponent(source);
    if (!v.ok) return { ok: false, error: v.error };
    if (v.component.id !== id && findIndexById(sc, v.component.id) >= 0) return { ok: false, error: 'Component id already exists: ' + v.component.id };
    var before = beginEdit();
    sc.components = Array.isArray(sc.components) ? sc.components : list;
    sc.components[idx] = v.component;
    commitEdit(before, 'Update component');
    afterEdit();
    return { ok: true, component: clone(v.component), index: idx };
  }
  function saveComponent(raw, editingId) {
    var targetId = editingId || (raw && raw.id);
    if (targetId && findIndexById(currentScene(), targetId) >= 0) return updateComponent(targetId, raw);
    return addComponent(raw);
  }
  function removeComponent(id) {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var idx = findIndexById(sc, id);
    if (idx < 0) return { ok: false, error: 'Component not found: ' + id };
    var before = beginEdit();
    var removed = sc.components.splice(idx, 1)[0];
    if (!sc.components.length) delete sc.components;
    commitEdit(before, 'Remove component');
    afterEdit();
    return { ok: true, removed: clone(removed), index: idx };
  }
  function clearComponents() {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var list = rawComponents(sc);
    if (!list.length) return { ok: true, removed: 0 };
    var before = beginEdit();
    var count = list.length;
    delete sc.components;
    commitEdit(before, 'Clear components');
    afterEdit();
    return { ok: true, removed: count };
  }
  function validateComponents(sceneIdx) {
    var sc = sceneIdx == null ? currentScene() : sceneAt(sceneIdx);
    var list = rawComponents(sc);
    var errors = [], total = 0;
    list.forEach(function (c, i) {
      total++;
      var v = validateComponent(c);
      if (!v.ok) errors.push({ index: i, id: (c && c.id) || '', error: v.error });
    });
    return { ok: errors.length === 0, total: total, invalid: errors.length, errors: errors, scene: sceneIdx == null ? sceneIdxNow() : Math.round(+sceneIdx) };
  }
  function sanitizeComponents(sceneIdx) {
    var sc = sceneIdx == null ? currentScene() : sceneAt(sceneIdx);
    if (!sc) return { ok: false, error: 'No scene', removed: 0 };
    var raw = rawComponents(sc);
    var clean = cleanComponents(raw);
    var removed = raw.length - clean.length;
    if (!removed) return { ok: true, removed: 0, changed: false };
    var before = beginEdit();
    if (clean.length) sc.components = clean; else delete sc.components;
    commitEdit(before, 'Clean invalid components');
    afterEdit();
    return { ok: true, removed: removed, changed: true, components: clone(clean) };
  }

  /* ---------------- Live preview player ---------------- */
  function liveProjectSnapshot() {
    var scenes = [];
    try {
      if (typeof SC !== 'undefined' && Array.isArray(SC)) {
        scenes = SC.map(function (s, idx) {
          var sc = { n: (s && s.n) || ('Scene ' + (idx + 1)), fps: (s && s.fps) || 12, frames: [], components: cleanComponents(s && s.components) };
          var frs = (idx === sceneIdxNow() && typeof frames !== 'undefined' && Array.isArray(frames)) ? frames : ((s && Array.isArray(s.frames)) ? s.frames : []);
          sc.frames = frs.map(function (f) {
            var o = {};
            if (f && f.label != null) o.label = String(f.label);
            if (f && Array.isArray(f.actions) && f.actions.length) o.actions = clone(f.actions);
            return o;
          });
          return sc;
        });
      }
    } catch (_) { }
    return { library: [], scenes: scenes, preloader: getPreloader() };
  }
  function sceneSignature(sceneIdx) {
    var sc = sceneAt(sceneIdx == null ? sceneIdxNow() : sceneIdx);
    try { return JSON.stringify(rawComponents(sc)); } catch (_) { return ''; }
  }
  function ensurePreviewPlayer() {
    var r = RP();
    if (!r || typeof r.createPlayer !== 'function') return null;
    var idx = sceneIdxNow();
    var sig = sceneSignature(idx);
    if (preview.player && (preview.sceneIdx !== idx || preview.signature !== sig)) resetPreview('Components changed - preview reset');
    if (!preview.player) {
      preview.player = r.createPlayer(liveProjectSnapshot(), { sceneIdx: idx, loop: false });
      preview.api = (typeof r.createRuntimeAPI === 'function')
        ? r.createRuntimeAPI(preview.player.runtime, preview.player.timeline, { preloader: getPreloader() })
        : null;
      window.AvaRuntimePreviewAPI = preview.api;
      preview.sceneIdx = idx;
      preview.signature = sig;
      preview.lastEvent = '';
      preview.log = [];
    }
    return preview.player;
  }
  function previewContext(player) { return { runtime: player.runtime, timeline: player.timeline }; }
  function previewState() {
    return {
      active: !!preview.player,
      sceneIdx: preview.sceneIdx,
      signature: preview.signature,
      lastEvent: preview.lastEvent,
      log: preview.log.slice(),
      snapshot: preview.player ? preview.player.snapshot() : null
    };
  }
  function resetPreview(msg) {
    preview.player = null;
    preview.api = null;
    if (window.AvaRuntimePreviewAPI) { try { delete window.AvaRuntimePreviewAPI; } catch (_) { window.AvaRuntimePreviewAPI = null; } }
    preview.sceneIdx = -1;
    preview.signature = '';
    preview.lastEvent = msg || '';
    preview.log = [];
    dragState = null;
    renderStage();
    renderPreviewOut();
    return { ok: true };
  }
  function compActionSummary(a) {
    if (!a) return 'no action';
    var t = a.type || '';
    var s = ACTION_LABELS[t] || t;
    if (a.target != null) s += ' -> ' + a.target;
    if (a.symbolId != null) s += ' -> ' + a.symbolId + ':' + (a.state || '');
    if (a.name != null) s += ' -> ' + a.name + '=' + JSON.stringify(a.value);
    return s;
  }
  function logPreview(msg) {
    preview.lastEvent = msg;
    preview.log.push({ ts: Date.now(), msg: msg });
    if (preview.log.length > 12) preview.log.shift();
  }
  function renderPreviewOut() {
    var out = $('cmpPreviewOut');
    if (!out) return;
    if (!preview.player) {
      var sc = currentScene();
      var list = rawComponents(sc);
      out.textContent = 'Preview idle \u00B7 ' + list.length + ' component' + (list.length === 1 ? '' : 's') + ' on ' + ((sc && sc.n) || 'scene') + (preview.lastEvent ? ' \u00B7 ' + preview.lastEvent : '');
      out.dataset.state = 'idle';
      return;
    }
    var snap = preview.player.snapshot();
    var vars = snap.variables || {};
    var vk = Object.keys(vars);
    var vtxt = vk.length ? vk.map(function (k) { return k + '=' + JSON.stringify(vars[k]); }).join(', ') : '(none)';
    var st = snap.componentStates || {};
    var compTxt = (snap.components || []).map(function (c) {
      var s = st[c.id] || {};
      if (c.type === 'slider') return c.id + '=' + s.value;
      if (c.type === 'draggable') return c.id + '@' + s.x + ',' + s.y;
      return c.id + (s.lastClickAt ? ' clicked' : '');
    }).join(' ') || '(none)';
    out.textContent = 'Runtime ' + (snap.isPlaying ? 'playing' : 'stopped') + ' \u00B7 frame ' + ((snap.currentFrame || 0) + 1) + '/' + snap.frameCount +
      ' \u00B7 vars: ' + vtxt + ' \u00B7 components: ' + compTxt +
      (preview.lastEvent ? ' \u00B7 last: ' + preview.lastEvent : '');
    out.dataset.state = snap.isPlaying ? 'playing' : 'ready';
  }
  function renderStage() {
    var stage = $('cmpStage');
    if (!stage) return;
    stage.innerHTML = '';
    var sc = currentScene();
    var list = cleanComponents(rawComponents(sc));
    if (!list.length) {
      var ph = document.createElement('div');
      ph.style.cssText = 'padding:12px;font-size:11px;color:var(--mu)';
      ph.textContent = 'No components on this scene. Add a button, slider or draggable above.';
      stage.appendChild(ph);
      stage.style.height = '44px';
      return;
    }
    var maxX = 0, maxY = 0;
    var states = preview.player ? preview.player.runtime.componentStates : null;
    list.forEach(function (c) {
      var st = states && states[c.id] ? states[c.id] : null;
      var x = st && c.type === 'draggable' ? st.x : c.x;
      var y = st && c.type === 'draggable' ? st.y : c.y;
      maxX = Math.max(maxX, x + c.w + 12);
      maxY = Math.max(maxY, y + c.h + 12);
      var el;
      if (c.type === 'slider') {
        var wrap = document.createElement('label');
        wrap.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:' + c.w + 'px;height:' + c.h + 'px;display:flex;flex-direction:column;justify-content:center;gap:2px;font-size:10px;color:var(--mu)';
        if (c.label) { var cap = document.createElement('span'); cap.textContent = c.label; cap.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis'; wrap.appendChild(cap); }
        var rng = document.createElement('input');
        rng.type = 'range'; rng.min = String(c.min); rng.max = String(c.max); rng.step = String(c.step);
        rng.value = String(st && st.value != null ? st.value : c.value);
        rng.dataset.cmpLive = c.id; rng.dataset.cmpKind = 'slider';
        rng.style.cssText = 'width:100%;height:' + Math.max(14, c.h - (c.label ? 16 : 0)) + 'px;accent-color:#3e9fe8;cursor:pointer';
        wrap.appendChild(rng);
        stage.appendChild(wrap);
      } else if (c.type === 'draggable') {
        el = document.createElement('div');
        el.dataset.cmpLive = c.id; el.dataset.cmpKind = 'draggable';
        el.textContent = c.label || c.id;
        el.title = 'Drag me (release runs action: ' + compActionSummary(c.action) + ')';
        el.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:' + c.w + 'px;height:' + c.h + 'px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:10px;color:#e8eefc;background:rgba(62,159,232,.24);border:1px solid #3e9fe8;border-radius:8px;cursor:grab;user-select:none;touch-action:none;overflow:hidden;padding:2px;box-sizing:border-box';
        stage.appendChild(el);
      } else {
        el = document.createElement('button');
        el.type = 'button';
        el.dataset.cmpLive = c.id; el.dataset.cmpKind = 'button';
        el.textContent = c.label || c.id;
        el.title = 'Click runs action: ' + compActionSummary(c.action);
        el.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:' + c.w + 'px;height:' + c.h + 'px;padding:2px 8px;border-radius:6px;border:1px solid #3e9fe8;background:#243447;color:#fff;font-size:12px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        stage.appendChild(el);
      }
    });
    stage.style.height = Math.max(120, maxY) + 'px';
  }
  function updateStageElement(id) {
    var stage = $('cmpStage');
    if (!stage || !preview.player) return;
    var snap = preview.player.runtime.componentStates[id];
    if (!snap) return;
    var el = stage.querySelector('[data-cmp-live="' + id + '"]');
    if (!el) return;
    if (el.dataset.cmpKind === 'draggable') {
      el.style.left = snap.x + 'px';
      el.style.top = snap.y + 'px';
    } else if (el.dataset.cmpKind === 'slider') {
      if (document.activeElement !== el) el.value = String(snap.value);
    }
  }
  function previewClick(id) {
    var player = ensurePreviewPlayer();
    if (!player) return { ok: false, error: 'Runtime player unavailable' };
    var res = RP().Components.clickButton(player.runtime, id, previewContext(player));
    if (!res.ok) { setStatus('cmpStatus', res.error, true); return res; }
    logPreview('button ' + id + ' -> ' + (res.result ? compActionSummary(res.result.type ? res.result : { type: res.result.type, target: res.result.target, name: res.result.name, value: res.result.value }) : 'no action'));
    renderPreviewOut();
    return res;
  }
  function previewSlider(id, value) {
    var player = ensurePreviewPlayer();
    if (!player) return { ok: false, error: 'Runtime player unavailable' };
    var res = RP().Components.setSliderValue(player.runtime, id, value, previewContext(player));
    if (!res.ok) { setStatus('cmpStatus', res.error, true); return res; }
    updateStageElement(id);
    logPreview('slider ' + id + ' = ' + res.value + (res.changed ? ' (changed)' : ''));
    renderPreviewOut();
    return res;
  }
  function previewDrag(id, x, y) {
    var player = ensurePreviewPlayer();
    if (!player) return { ok: false, error: 'Runtime player unavailable' };
    var res = RP().Components.moveDraggable(player.runtime, id, x, y);
    if (!res.ok) return res;
    updateStageElement(id);
    logPreview('drag ' + id + ' -> ' + res.x + ',' + res.y);
    renderPreviewOut();
    return res;
  }
  function previewRelease(id) {
    var player = ensurePreviewPlayer();
    if (!player) return { ok: false, error: 'Runtime player unavailable' };
    var res = RP().Components.releaseDraggable(player.runtime, id, previewContext(player));
    if (!res.ok) { setStatus('cmpStatus', res.error, true); return res; }
    updateStageElement(id);
    logPreview('release ' + id + (res.result ? ' -> ' + compActionSummary(res.result) : ''));
    renderPreviewOut();
    return res;
  }
  function previewInteract(id, eventName, payload) {
    var player = ensurePreviewPlayer();
    if (!player) return { ok: false, error: 'Runtime player unavailable' };
    var res = RP().Components.interactComponent(player.runtime, id, eventName, payload, previewContext(player));
    if (!res.ok) { setStatus('cmpStatus', res.error, true); return res; }
    updateStageElement(id);
    logPreview(String(eventName || 'click') + ' ' + id);
    renderPreviewOut();
    return res;
  }

  /* ---------------- Form + UI ---------------- */
  function syncActionParams() {
    var sel = $('cmpActionType');
    var type = sel ? sel.value : '';
    var isTarget = GOTO_TYPES.indexOf(type) >= 0 || LABEL_TYPES.indexOf(type) >= 0;
    var isSym = type === 'setsymbolstate' || type === 'symbolstate';
    var isVar = type === 'setvariable' || type === 'setvar';
    var set = function (id, on) { var el = $(id); if (el) el.style.display = on ? '' : 'none'; };
    set('cmpActionTargetWrap', isTarget);
    set('cmpActionSymWrap', isSym);
    set('cmpActionVarWrap', isVar);
    var tl = $('cmpActionTargetLabel');
    if (tl) tl.textContent = LABEL_TYPES.indexOf(type) >= 0 ? 'Label' : 'Frame # or label';
  }
  function syncComponentForm() {
    var type = $('cmpType') ? $('cmpType').value : 'button';
    var defs = TYPE_DEFAULTS[type] || TYPE_DEFAULTS.button;
    if ($('cmpTypeWrap')) $('cmpTypeWrap').style.display = type ? '' : 'none';
    if ($('cmpSliderWrap')) $('cmpSliderWrap').style.display = type === 'slider' ? '' : 'none';
    if ($('cmpActionType')) {
      var label = type === 'slider' ? 'On change action (optional)' : (type === 'draggable' ? 'On release action (optional)' : 'On click action (optional)');
      var lab = $('cmpActionLabel');
      if (lab) lab.textContent = label;
    }
    if ($('cmpW')) $('cmpW').placeholder = 'auto (' + defs.w + ')';
    if ($('cmpH')) $('cmpH').placeholder = 'auto (' + defs.h + ')';
    if ($('cmpLabel') && document.activeElement !== $('cmpLabel')) $('cmpLabel').placeholder = defs.label || 'label (optional)';
    syncActionParams();
  }
  function buildActionFromForm() {
    var sel = $('cmpActionType');
    var type = sel ? sel.value : '';
    if (!type) return { ok: true, action: null };
    var raw = { type: type };
    if (GOTO_TYPES.indexOf(type) >= 0 || LABEL_TYPES.indexOf(type) >= 0) {
      var tv = $('cmpActionTarget') ? $('cmpActionTarget').value.trim() : '';
      if (!tv) return { ok: false, error: 'Enter an action target frame or label' };
      if (GOTO_TYPES.indexOf(type) >= 0 && /^-?\d+$/.test(tv)) {
        var n = parseInt(tv, 10);
        if (n < 0) return { ok: false, error: 'Action frame target must be 0 or greater' };
        raw.target = n;
      } else raw.target = tv;
    } else if (type === 'setsymbolstate' || type === 'symbolstate') {
      var sid = $('cmpActionSymbol') ? $('cmpActionSymbol').value.trim() : '';
      if (!sid) return { ok: false, error: 'Enter a symbol id for the action' };
      raw.symbolId = sid;
      raw.state = $('cmpActionState') ? $('cmpActionState').value : 'idle';
      var frv = $('cmpActionSymFrame') ? $('cmpActionSymFrame').value.trim() : '';
      if (frv !== '') {
        if (!/^\d+$/.test(frv)) return { ok: false, error: 'Action symbol frame must be a whole number' };
        raw.frame = parseInt(frv, 10);
      }
    } else if (type === 'setvariable' || type === 'setvar') {
      var nm = $('cmpActionVarName') ? $('cmpActionVarName').value.trim() : '';
      if (!nm) return { ok: false, error: 'Enter a variable name for the action' };
      raw.name = nm;
      var vt = $('cmpActionVarValue') ? $('cmpActionVarValue').value.trim() : '';
      raw.value = vt === '' ? '' : parseLooseValue(vt);
    }
    return { ok: true, action: raw };
  }
  function parseLooseValue(txt) {
    var t = String(txt == null ? '' : txt).trim();
    if (t === '') return '';
    try { return JSON.parse(t); } catch (_) { return String(txt); }
  }
  function fillActionForm(a) {
    var sel = $('cmpActionType');
    if (!sel) return;
    if (!a || typeof a !== 'object') { sel.value = ''; syncActionParams(); return; }
    sel.value = a.type || '';
    if (sel.value !== (a.type || '')) sel.value = '';
    if ($('cmpActionTarget')) $('cmpActionTarget').value = a.target != null ? String(a.target) : '';
    if ($('cmpActionSymbol')) $('cmpActionSymbol').value = a.symbolId || '';
    if ($('cmpActionState')) $('cmpActionState').value = a.state || 'idle';
    if ($('cmpActionSymFrame')) $('cmpActionSymFrame').value = a.frame != null ? String(a.frame) : '';
    if ($('cmpActionVarName')) $('cmpActionVarName').value = a.name || '';
    if ($('cmpActionVarValue')) $('cmpActionVarValue').value = a.value === undefined ? '' : (typeof a.value === 'string' ? a.value : JSON.stringify(a.value));
    syncActionParams();
  }
  function readComponentForm() {
    var type = $('cmpType') ? $('cmpType').value : 'button';
    var defs = TYPE_DEFAULTS[type] || TYPE_DEFAULTS.button;
    var idVal = $('cmpId') ? $('cmpId').value.trim() : '';
    if (!idVal) idVal = blankId(defs.idp);
    var raw = {
      type: type,
      id: idVal,
      label: $('cmpLabel') ? $('cmpLabel').value : '',
      x: $('cmpX') ? +$('cmpX').value || 0 : 0,
      y: $('cmpY') ? +$('cmpY').value || 0 : 0
    };
    if ($('cmpW') && $('cmpW').value !== '') raw.w = +$('cmpW').value;
    if ($('cmpH') && $('cmpH').value !== '') raw.h = +$('cmpH').value;
    var act = buildActionFromForm();
    if (!act.ok) return act;
    if (type === 'slider') {
      raw.min = $('cmpMin') ? +$('cmpMin').value : 0;
      raw.max = $('cmpMax') ? +$('cmpMax').value : 100;
      raw.step = $('cmpStep') ? +$('cmpStep').value : 1;
      raw.value = $('cmpValue') ? +$('cmpValue').value : 0;
      raw.variable = $('cmpVariable') ? $('cmpVariable').value.trim() : '';
    }
    if (act.action) raw.action = act.action;
    return { ok: true, component: raw };
  }
  function resetComponentForm() {
    if ($('cmpId')) $('cmpId').value = '';
    if ($('cmpLabel')) $('cmpLabel').value = '';
    if ($('cmpX')) $('cmpX').value = '40';
    if ($('cmpY')) $('cmpY').value = '40';
    if ($('cmpW')) $('cmpW').value = '';
    if ($('cmpH')) $('cmpH').value = '';
    if ($('cmpMin')) $('cmpMin').value = '0';
    if ($('cmpMax')) $('cmpMax').value = '100';
    if ($('cmpStep')) $('cmpStep').value = '1';
    if ($('cmpValue')) $('cmpValue').value = '50';
    if ($('cmpVariable')) $('cmpVariable').value = '';
    if ($('cmpActionVarValue')) $('cmpActionVarValue').value = '';
    if ($('cmpActionVarName')) $('cmpActionVarName').value = '';
    if ($('cmpActionTarget')) $('cmpActionTarget').value = '';
    if ($('cmpActionSymbol')) $('cmpActionSymbol').value = '';
    if ($('cmpActionSymFrame')) $('cmpActionSymFrame').value = '';
    fillActionForm(null);
    syncComponentForm();
  }
  function fillComponentForm(c) {
    if (!c) return;
    if ($('cmpType')) $('cmpType').value = c.type || 'button';
    syncComponentForm();
    if ($('cmpId')) $('cmpId').value = c.id || '';
    if ($('cmpLabel')) $('cmpLabel').value = c.label || '';
    if ($('cmpX')) $('cmpX').value = c.x != null ? c.x : 0;
    if ($('cmpY')) $('cmpY').value = c.y != null ? c.y : 0;
    if ($('cmpW')) $('cmpW').value = c.w != null ? c.w : '';
    if ($('cmpH')) $('cmpH').value = c.h != null ? c.h : '';
    if (c.type === 'slider') {
      if ($('cmpMin')) $('cmpMin').value = c.min;
      if ($('cmpMax')) $('cmpMax').value = c.max;
      if ($('cmpStep')) $('cmpStep').value = c.step;
      if ($('cmpValue')) $('cmpValue').value = c.value;
      if ($('cmpVariable')) $('cmpVariable').value = c.variable || '';
    }
    fillActionForm(c.action || null);
    syncComponentForm();
  }
  function componentSummary(c) {
    var bits = [c.type, c.id];
    if (c.type === 'button') bits.push('"' + (c.label || 'Button') + '"');
    if (c.type === 'slider') bits.push(c.value + ' [' + c.min + '..' + c.max + ' step ' + c.step + ']' + (c.variable ? ' -> ' + c.variable : ''));
    if (c.type === 'draggable') bits.push('@' + c.x + ',' + c.y + (c.w && c.h ? ' ' + c.w + 'x' + c.h : ''));
    if (c.action) bits.push(compActionSummary(c.action));
    return bits.join(' \u00B7 ');
  }
  function renderComponentList() {
    var list = $('cmpList');
    if (!list) return;
    list.innerHTML = '';
    var sc = currentScene();
    var raw = rawComponents(sc);
    if (!raw.length) {
      var empty = document.createElement('div');
      empty.style.cssText = 'font-size:11px;color:var(--mu);padding:2px 0';
      empty.textContent = 'No components on this scene.';
      list.appendChild(empty);
      return;
    }
    raw.forEach(function (c, idx) {
      var v = validateComponent(c);
      var row = document.createElement('div');
      row.className = 'cmpRow' + (v.ok ? '' : ' cmpRowInvalid');
      row.dataset.cmpId = (c && c.id) || '';
      row.dataset.index = String(idx);
      row.style.cssText = 'display:flex;align-items:center;gap:4px;margin:2px 0;padding:3px 4px;border:1px solid ' + (v.ok ? 'var(--line)' : '#a33') + ';border-radius:5px;background:var(--panel2)';
      var txt = document.createElement('span');
      txt.style.cssText = 'flex:1;min-width:0;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' + (v.ok ? '' : ';color:#ffb4a8');
      txt.textContent = (idx + 1) + '. ' + (v.ok ? componentSummary(v.component) : ('Invalid: ' + v.error + ' (' + ((c && c.id) || '?') + ')'));
      txt.title = v.ok ? JSON.stringify(v.component) : v.error;
      row.appendChild(txt);
      var mk = function (label, act, title) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = label; b.title = title || label;
        b.dataset.cmpAct = act; b.dataset.cmpId = (c && c.id) || '';
        b.style.cssText = 'padding:1px 5px;font-size:10px;flex:0 0 auto';
        row.appendChild(b);
      };
      mk('Edit', 'edit', 'Load this component into the form');
      mk('\u2715', 'remove', 'Remove this component');
      list.appendChild(row);
    });
  }
  function renderApiDocs() {
    var box = $('cmpApiDocs');
    if (!box) return;
    var r = RP();
    var docs = (r && Array.isArray(r.RUNTIME_API_DOC)) ? r.RUNTIME_API_DOC : [];
    box.innerHTML = '';
    if (!docs.length) { box.textContent = 'Runtime API reference unavailable.'; return; }
    docs.forEach(function (d) {
      var row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:6px;font-size:10px;padding:1px 0;border-bottom:1px solid rgba(255,255,255,.04)';
      var code = document.createElement('code');
      code.style.cssText = 'flex:0 0 auto;color:#9fd3ff;white-space:nowrap';
      code.textContent = d.signature;
      var desc = document.createElement('span');
      desc.style.cssText = 'color:var(--mu);min-width:0';
      desc.textContent = d.description;
      row.appendChild(code); row.appendChild(desc);
      box.appendChild(row);
    });
  }
  function renderPreloaderPreviewSummary() {
    var pre = getPreloader();
    var summary = $('preSummary');
    if (summary) summary.textContent = 'Project preloader: ' + (pre.enabled ? pre.style : 'off') + ' \u00B7 "' + pre.label + '" \u00B7 min ' + pre.minDurationMs + 'ms';
  }
  function refresh() {
    if (!$('cmpType')) return;
    syncComponentForm();
    renderComponentList();
    renderPreloaderUI();
    renderPreloaderPreviewSummary();
    renderApiDocs();
    if (preview.player) {
      var idx = sceneIdxNow();
      var sig = sceneSignature(idx);
      if (preview.sceneIdx !== idx || preview.signature !== sig) resetPreview('Scene/components changed - preview reset');
      else { renderStage(); renderPreviewOut(); }
    } else {
      renderStage();
      renderPreviewOut();
    }
  }

  /* ---------------- Event handlers ---------------- */
  function onSaveClick() {
    var b = readComponentForm();
    if (!b.ok) { setStatus('cmpStatus', b.error, true); return; }
    var raw = b.component;
    var sc = currentScene();
    var exists = sc && findIndexById(sc, raw.id) >= 0;
    var res = exists ? updateComponent(raw.id, raw) : addComponent(raw);
    if (!res.ok) { setStatus('cmpStatus', 'Rejected: ' + res.error, true); return; }
    setStatus('cmpStatus', (exists ? 'Updated ' : 'Added ') + res.component.type + ' "' + res.component.id + '"', false);
    say((exists ? 'Updated ' : 'Added ') + ' component ' + res.component.id);
  }
  function onListClick(ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('button[data-cmp-act]') : null;
    if (!b) return;
    var id = b.dataset.cmpId;
    var act = b.dataset.cmpAct;
    if (act === 'edit') {
      var list = getComponents();
      var found = null;
      list.forEach(function (c) { if (c && c.id === id) found = c; });
      if (found) { fillComponentForm(found); setStatus('cmpStatus', 'Editing component "' + id + '"', false); }
      return;
    }
    if (act === 'remove') {
      var res = removeComponent(id);
      setStatus('cmpStatus', res.ok ? ('Removed component "' + id + '"') : (res.error || 'Remove failed'), !res.ok);
    }
  }
  function onStageClick(ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest('[data-cmp-kind="button"]') : null;
    if (!el) return;
    previewClick(el.dataset.cmpLive);
  }
  function onStageInput(ev) {
    var el = ev.target;
    if (!el || !el.dataset || el.dataset.cmpKind !== 'slider') return;
    previewSlider(el.dataset.cmpLive, +el.value);
  }
  function onStagePointerDown(ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest('[data-cmp-kind="draggable"]') : null;
    if (!el) return;
    var id = el.dataset.cmpLive;
    var player = ensurePreviewPlayer();
    if (!player) return;
    var sc = currentScene();
    var comp = null;
    rawComponents(sc).forEach(function (c) { if (c && c.id === id) comp = c; });
    if (!comp) return;
    var st = player.runtime.componentStates[id] || { x: comp.x, y: comp.y };
    var stageRect = $('cmpStage').getBoundingClientRect();
    dragState = { id: id, dx: ev.clientX - stageRect.left - st.x, dy: ev.clientY - stageRect.top - st.y };
    if (el.setPointerCapture) { try { el.setPointerCapture(ev.pointerId); } catch (_) { } }
    ev.preventDefault();
  }
  function onStagePointerMove(ev) {
    if (!dragState) return;
    var stage = $('cmpStage');
    if (!stage) return;
    var rect = stage.getBoundingClientRect();
    previewDrag(dragState.id, Math.round(ev.clientX - rect.left - dragState.dx), Math.round(ev.clientY - rect.top - dragState.dy));
  }
  function onStagePointerUp() {
    if (!dragState) return;
    var id = dragState.id;
    dragState = null;
    previewRelease(id);
  }

  function bindUI() {
    if (!$('cmpType')) return;
    // Populate whitelisted action types for component action bindings.
    var actSel = $('cmpActionType');
    if (actSel && !actSel.dataset.boundCmp) {
      actSel.dataset.boundCmp = '1';
      var r = RP();
      var types = (r && Array.isArray(r.ACTION_TYPES)) ? r.ACTION_TYPES : Object.keys(ACTION_LABELS);
      actSel.innerHTML = '<option value="">(none)</option>';
      types.forEach(function (t) {
        var o = document.createElement('option');
        o.value = t;
        o.textContent = (ACTION_LABELS[t] || t) + ' (' + t + ')';
        actSel.appendChild(o);
      });
      actSel.addEventListener('change', function () { syncActionParams(); });
    }
    var bind = function (id, evName, fn) {
      var el = $(id);
      var key = 'boundCmp' + evName;
      if (!el || el.dataset[key] === '1') return;
      el.dataset[key] = '1';
      el.addEventListener(evName, fn);
    };
    bind('cmpType', 'change', function () { syncComponentForm(); });
    bind('cmpSave', 'click', onSaveClick);
    bind('cmpResetForm', 'click', function () { resetComponentForm(); setStatus('cmpStatus', 'Form cleared', false); });
    bind('cmpList', 'click', onListClick);
    bind('cmpClean', 'click', function () {
      var res = sanitizeComponents();
      setStatus('cmpStatus', res.ok ? (res.removed ? ('Removed ' + res.removed + ' invalid component' + (res.removed === 1 ? '' : 's')) : 'No invalid components to remove') : (res.error || 'Clean failed'), !res.ok);
    });
    bind('cmpValidate', 'click', function () {
      var res = validateComponents();
      setStatus('cmpStatus', res.ok ? ('Components: ' + res.total + ' checked, 0 invalid') : ('Components: ' + res.total + ' checked, ' + res.invalid + ' invalid \u00B7 ' + res.errors.map(function (e) { return (e.id || ('#' + (e.index + 1))) + ': ' + e.error; }).join('; ')), !res.ok);
    });
    bind('cmpStage', 'click', onStageClick);
    bind('cmpStage', 'input', onStageInput);
    bind('cmpStage', 'pointerdown', onStagePointerDown);
    bind('cmpPreviewReset', 'click', function () { resetPreview('Preview reset'); setStatus('cmpStatus', 'Interaction preview reset', false); });
    if (!window.__cmpDragBound) {
      window.__cmpDragBound = true;
      window.addEventListener('pointermove', onStagePointerMove);
      window.addEventListener('pointerup', onStagePointerUp);
      window.addEventListener('pointercancel', onStagePointerUp);
    }
    bind('preApply', 'click', function () {
      var res = setPreloader(readPreloaderForm());
      setStatus('preStatus', res.ok ? 'Preloader settings applied' : 'Preloader update failed', !res.ok);
    });
    bind('prePreview', 'click', function () { previewPreloader(); });
    bind('preReset', 'click', function () {
      var res = resetPreloader();
      setStatus('preStatus', res.ok ? 'Preloader reset to defaults' : 'Reset failed', !res.ok);
    });
    bind('preOn', 'change', function () { /* applied explicitly via Apply; keep UI non-destructive */ });
    // Keep preloader in sync after a project unpack.
    window.__getPreloaderSetting = function () { return getPreloader(); };
    window.__setPreloaderSetting = function (raw) {
      window.__preloaderSetting = normalizePreloader(raw);
      renderPreloaderUI();
      renderPreloaderPreviewSummary();
    };
  }
  function installTimelineHook() {
    if (typeof window.__timelineAfterBuild === 'function' && !window.__timelineAfterBuild.__cmpWrapped) {
      var orig = window.__timelineAfterBuild;
      var wrapped = function () {
        var res = orig.apply(this, arguments);
        try { refresh(); } catch (_) { }
        return res;
      };
      wrapped.__cmpWrapped = true;
      window.__timelineAfterBuild = wrapped;
    }
  }
  function init() {
    if (!$('cmpType')) return;
    bindUI();
    installTimelineHook();
    refresh();
  }

  var api = {
    version: 1,
    refresh: refresh,
    getComponents: getComponents,
    addComponent: addComponent,
    updateComponent: updateComponent,
    saveComponent: saveComponent,
    removeComponent: removeComponent,
    clearComponents: clearComponents,
    validateComponents: validateComponents,
    sanitizeComponents: sanitizeComponents,
    getPreloader: getPreloader,
    setPreloader: setPreloader,
    resetPreloader: resetPreloader,
    readPreloaderForm: readPreloaderForm,
    previewPreloader: previewPreloader,
    previewClick: previewClick,
    previewSlider: previewSlider,
    previewDrag: previewDrag,
    previewRelease: previewRelease,
    previewInteract: previewInteract,
    previewReset: resetPreview,
    previewState: previewState,
    getRuntimeAPI: function () { ensurePreviewPlayer(); return preview.api; },
    liveProjectSnapshot: liveProjectSnapshot,
    liveAssetProject: liveAssetProject,
    runtimeApiHelp: function () { var r = RP(); return (r && Array.isArray(r.RUNTIME_API_DOC)) ? clone(r.RUNTIME_API_DOC) : []; }
  };
  window.__componentsUI = api;
  // Alias for discoverability alongside __actionEditor.
  window.__componentsPreloader = api;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', function () { setTimeout(init, 0); });
})();
