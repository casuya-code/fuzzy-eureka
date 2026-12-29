/* Queue 46: Interactive HTML5 export bundle.
   Builds a self-contained HTML file containing the player JS, rendered frame/audio
   assets and sanitized scene/symbol JSON. Pure builder works in Node + browser via
   window.AvaInteractiveExport; the editor integration lives in 08-frames-manual-boot.js. */
(function (root) {
  'use strict';

  var VERSION = 1;
  var UNSAFE_ACTION_FIELDS = ['code', 'script', 'eval', 'javascript', 'source', 'body', 'handler'];

  function isPlainObject(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (_) { return undefined; } }
  function clampNum(v, lo, hi, def) {
    var n = +v;
    return Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : def));
  }
  function roundNum(v, digits) {
    var p = Math.pow(10, digits == null ? 2 : digits);
    return Math.round((+v || 0) * p) / p;
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function cleanTitle(s, fallback) {
    var t = String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    return t || fallback || 'Flipbook Interactive';
  }
  function safeJsonForScript(v) {
    return JSON.stringify(v)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
  }
  function normalizePreloaderFallback(raw) {
    var r = isPlainObject(raw) ? raw : {};
    var style = String(r.style == null ? 'bar' : r.style).trim().toLowerCase();
    if (['bar', 'spinner', 'dots', 'text', 'none'].indexOf(style) < 0) style = 'bar';
    var label = String(r.label == null ? 'Loading...' : r.label).replace(/[\r\n]+/g, ' ').trim().slice(0, 80) || 'Loading...';
    var color = /^#[0-9a-fA-F]{6}$/.test(String(r.color || '')) ? String(r.color).toLowerCase() : '#3e9fe8';
    var bg = /^#[0-9a-fA-F]{6}$/.test(String(r.bg || '')) ? String(r.bg).toLowerCase() : '#0d0d0f';
    var minMs = r.minDurationMs != null ? r.minDurationMs : (r.minMs != null ? r.minMs : 300);
    return {
      enabled: (r.enabled !== false) && style !== 'none',
      style: style,
      label: label,
      color: color,
      bg: bg,
      minDurationMs: Math.round(clampNum(minMs, 0, 10000, 300)),
      showPercent: r.showPercent !== false
    };
  }
  function normalizePreloader(raw) {
    var R = root.AvaRuntimePlayer;
    if (R && typeof R.normalizePreloader === 'function') return R.normalizePreloader(raw);
    return normalizePreloaderFallback(raw);
  }
  function sanitizeActionsFallback(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (raw) {
      if (!isPlainObject(raw)) return;
      var keys = Object.keys(raw);
      for (var i = 0; i < keys.length; i++) {
        if (UNSAFE_ACTION_FIELDS.indexOf(String(keys[i]).toLowerCase()) >= 0) return;
      }
      var type = String(raw.type != null ? raw.type : (raw.action != null ? raw.action : '')).toLowerCase().replace(/[\s_-]+/g, '');
      if (!type || /(eval|script|javascript|function|code|onload|onerror)/i.test(type)) return;
      if (['goto', 'gotoframe', 'gotoandplay', 'gotoandstop', 'label', 'gotolabel', 'nextframe', 'prevframe',
        'setsymbolstate', 'symbolstate', 'setvariable', 'setvar', 'play', 'stop', 'pause'].indexOf(type) < 0) return;
      var c = clone(raw);
      if (c) { c.type = type; out.push(c); }
    });
    return out;
  }
  function sanitizeActions(list) {
    var R = root.AvaRuntimePlayer;
    if (R && typeof R.sanitizeActions === 'function') return R.sanitizeActions(list);
    return sanitizeActionsFallback(list);
  }
  function sanitizeComponents(list) {
    var R = root.AvaRuntimePlayer;
    if (R && typeof R.sanitizeComponents === 'function') return R.sanitizeComponents(list);
    if (!Array.isArray(list)) return [];
    var seen = Object.create(null), out = [];
    list.forEach(function (raw) {
      if (!isPlainObject(raw)) return;
      var keys = Object.keys(raw);
      for (var i = 0; i < keys.length; i++) {
        if (UNSAFE_ACTION_FIELDS.indexOf(String(keys[i]).toLowerCase()) >= 0) return;
      }
      var type = String(raw.type == null ? '' : raw.type).toLowerCase().trim();
      if (['button', 'slider', 'draggable'].indexOf(type) < 0) return;
      var id = String(raw.id == null ? '' : raw.id).trim().replace(/[^A-Za-z0-9_.-]+/g, '_').slice(0, 48);
      if (!id || !/^[A-Za-z_]/.test(id) || seen[id]) return;
      seen[id] = true;
      var c = clone(raw);
      c.id = id; c.type = type;
      if (!isPlainObject(c.action)) c.action = null;
      out.push(c);
    });
    return out;
  }
  function sanitizeInputTriggers(list) {
    var R = root.AvaRuntimePlayer;
    if (R && typeof R.sanitizeInputTriggers === 'function') return R.sanitizeInputTriggers(list);
    var out = [], seen = Object.create(null);
    if (!Array.isArray(list)) return out;
    list.forEach(function (raw, idx) {
      if (!isPlainObject(raw)) return;
      var keys = Object.keys(raw);
      for (var i = 0; i < keys.length; i++) {
        if (/^(code|script|eval|javascript|source|body|handler|onclick|onkeydown|onkeyup|onpointerdown|onpointerup)$/i.test(String(keys[i]))) return;
      }
      var kind = String(raw.kind == null ? '' : raw.kind).trim().toLowerCase();
      if (kind !== 'pointer' && kind !== 'key') return;
      var ev = String(raw.event == null ? (kind === 'key' ? 'keydown' : 'click') : raw.event).trim().toLowerCase();
      var allowed = kind === 'key' ? ['keydown', 'keyup'] : ['click', 'dblclick', 'pointerdown', 'pointerup', 'pointermove', 'pointerenter', 'pointerleave', 'contextmenu'];
      if (allowed.indexOf(ev) < 0) return;
      var id = String(raw.id == null ? ('inp_' + (idx + 1)) : raw.id).trim().replace(/[^A-Za-z0-9_.-]+/g, '_').slice(0, 48);
      if (!id) id = 'inp_' + (idx + 1);
      if (!/^[A-Za-z_]/.test(id)) id = 'inp_' + id;
      if (seen[id]) return;
      var actions = sanitizeActions([raw.action]);
      if (!actions.length) return;
      seen[id] = true;
      var t = { id: id, kind: kind, event: ev, enabled: raw.enabled !== false, target: (String(raw.target == null ? 'stage' : raw.target).trim().slice(0, 64) || 'stage'), action: actions[0] };
      if (kind === 'key') {
        var key = String(raw.key == null ? '' : raw.key).trim().toLowerCase();
        if (!key) return;
        t.key = key.slice(0, 40);
      }
      out.push(t);
    });
    return out.slice(0, 200);
  }
  function sanitizeSymbolLibrary(library) {
    var out = [];
    if (!Array.isArray(library)) return out;
    library.forEach(function (sym) {
      if (!isPlainObject(sym)) return;
      var id = String(sym.id != null ? sym.id : (sym.name != null ? sym.name : (sym.n != null ? sym.n : ''))).trim().slice(0, 120);
      if (!id) return;
      var type = String(sym.type || '').toLowerCase();
      if (type !== 'graphic' && type !== 'movieclip' && type !== 'button') type = sym.nested ? 'movieclip' : 'graphic';
      var frames = 1;
      if (Array.isArray(sym.frames)) frames = sym.frames.length;
      else if (Array.isArray(sym.srcFrames)) frames = sym.srcFrames.length;
      else if (sym.dur != null) frames = Math.max(1, Math.round(+sym.dur || 1));
      out.push({
        id: id,
        n: String(sym.n != null ? sym.n : (sym.name != null ? sym.name : id)).replace(/[\r\n]+/g, ' ').slice(0, 120),
        type: type,
        fps: Math.max(1, Math.min(240, Math.round(+sym.fps || 12))),
        frames: Math.max(1, frames)
      });
    });
    return out;
  }

  /* Strip editor-only/heavy data from a project while keeping everything the runtime needs. */
  function sanitizeInteractiveProject(project) {
    var p = isPlainObject(project) ? project : {};
    var scenes = [];
    (Array.isArray(p.scenes) ? p.scenes : []).forEach(function (s, si) {
      s = isPlainObject(s) ? s : {};
      var frames = [];
      (Array.isArray(s.frames) ? s.frames : []).forEach(function (f) {
        f = isPlainObject(f) ? f : {};
        frames.push({
          h: Math.max(1, Math.min(999, Math.round(+f.h || 1))),
          label: String(f.label == null ? '' : f.label).replace(/[\r\n]+/g, ' ').trim().slice(0, 80),
          actions: sanitizeActions(f.actions)
        });
      });
      if (!frames.length) frames.push({ h: 1, label: '', actions: [] });
      var bg = String(s.bg || '').trim();
      if (!/^#[0-9a-fA-F]{3,8}$/.test(bg)) bg = '#' + String(bg || 'ffffff').replace(/^#/, '').replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
      if (!/^#[0-9a-fA-F]{3,8}$/.test(bg)) bg = '#ffffff';
      scenes.push({
        n: String(s.n == null ? ('Scene ' + (si + 1)) : s.n).replace(/[\r\n\t]+/g, ' ').slice(0, 120),
        fps: Math.max(1, Math.min(240, Math.round(+s.fps || +p.fps || 12))),
        bg: bg,
        frames: frames,
        components: sanitizeComponents(s.components),
        inputs: sanitizeInputTriggers(s.inputs)
      });
    });
    if (!scenes.length) {
      scenes.push({ n: 'Scene 1', fps: Math.max(1, Math.min(240, Math.round(+p.fps || 12))), bg: '#ffffff', frames: [{ h: 1, label: '', actions: [] }], components: [], inputs: [] });
    }
    var si = Math.round(+p.si || +p.sceneIdx || 0);
    if (si < 0) si = 0;
    if (si >= scenes.length) si = scenes.length - 1;
    var width = Math.round(clampNum(p.width != null ? p.width : p.w, 16, 4096, 800));
    var height = Math.round(clampNum(p.height != null ? p.height : p.h, 16, 4096, 600));
    return {
      v: 3,
      format: 'flipbook',
      title: cleanTitle(p.title != null ? p.title : (scenes[0] && scenes[0].n), 'Flipbook Interactive'),
      width: width,
      height: height,
      fps: Math.max(1, Math.min(240, Math.round(+p.fps || 12))),
      si: si,
      preloader: normalizePreloader(p.preloader),
      library: sanitizeSymbolLibrary(p.library),
      scenes: scenes
    };
  }

  function sanitizeAssets(assets, project) {
    var srcScenes = assets && Array.isArray(assets.scenes) ? assets.scenes : [];
    var out = [];
    project.scenes.forEach(function (sc, si) {
      var as = isPlainObject(srcScenes[si]) ? srcScenes[si] : {};
      var frames = [];
      var srcFrames = Array.isArray(as.frames) ? as.frames : [];
      var count = Math.max(sc.frames.length, srcFrames.length);
      for (var i = 0; i < count; i++) {
        var src = srcFrames[i];
        frames.push(typeof src === 'string' && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(src) ? src : '');
      }
      var audio = typeof as.audio === 'string' && /^data:audio\/[a-z0-9.+-]+;base64,/i.test(as.audio) ? as.audio : '';
      out.push({ frames: frames, audio: audio });
    });
    return { scenes: out };
  }

  /* Browser-side runtime embedded into every exported bundle. Must be self-contained:
     no references to outer module variables. */
  function interactiveRuntimeFactory(PROJECT, ASSETS, CFG) {
    'use strict';
    PROJECT = PROJECT && typeof PROJECT === 'object' ? PROJECT : {};
    ASSETS = ASSETS && typeof ASSETS === 'object' ? ASSETS : {};
    CFG = CFG && typeof CFG === 'object' ? CFG : {};
    var doc = document;
    var W = Math.max(16, Math.round(+CFG.width || +PROJECT.width || 800));
    var H = Math.max(16, Math.round(+CFG.height || +PROJECT.height || 600));
    var canvas = doc.getElementById('ava-stage');
    var ctx = canvas.getContext('2d');
    var stageWrap = doc.getElementById('ava-stage-wrap');
    var compLayer = doc.getElementById('ava-components');
    var statusEl = doc.getElementById('ava-status');
    var playBtn = doc.getElementById('ava-play');
    var stopBtn = doc.getElementById('ava-stop');
    var sceneSel = doc.getElementById('ava-scene');
    var frameSlider = doc.getElementById('ava-frame');
    var frameLabel = doc.getElementById('ava-frame-label');
    var preEl = doc.getElementById('ava-preloader');
    var audioEl = doc.getElementById('ava-audio');
    canvas.width = W;
    canvas.height = H;
    canvas.style.background = (CFG.alpha ? 'transparent' : '#000');

    var scenes = Array.isArray(PROJECT.scenes) && PROJECT.scenes.length ? PROJECT.scenes : [{ n: 'Scene 1', fps: 12, bg: '#ffffff', frames: [{ h: 1, label: '', actions: [] }], components: [] }];
    var assetScenes = Array.isArray(ASSETS.scenes) ? ASSETS.scenes : [];
    var preloader = PROJECT.preloader || { enabled: true, style: 'bar', label: 'Loading...', color: '#3e9fe8', bg: '#0d0d0f', minDurationMs: 300, showPercent: true };

    function isPlain(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
    function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (_) { return undefined; } }
    function clamp(n, lo, hi) { n = +n; return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; }
    function round(n, d) { var p = Math.pow(10, d == null ? 2 : d); return Math.round((+n || 0) * p) / p; }
    function labelsFor(scene) {
      var out = Object.create(null);
      var fr = scene && Array.isArray(scene.frames) ? scene.frames : [];
      fr.forEach(function (f, i) {
        if (f && f.label != null) {
          var lbl = String(f.label).trim();
          if (lbl && !(lbl in out)) out[lbl] = i;
        }
      });
      return out;
    }
    var state = {
      sceneIdx: Math.round(clamp(PROJECT.si || 0, 0, Math.max(0, scenes.length - 1))),
      frameIdx: 0,
      playing: false,
      speed: 1,
      variables: Object.create(null),
      symbolStates: Object.create(null),
      labelsByScene: scenes.map(labelsFor),
      componentsByScene: scenes.map(function (s) { return clone(s && s.components) || []; }),
      components: [],
      componentStates: Object.create(null),
      componentLog: [],
      inputsByScene: scenes.map(function (s) { return clone(s && s.inputs) || []; }),
      inputs: [],
      inputLog: [],
      frameActionLog: [],
      history: [],
      preloader: clone(preloader),
      lastActionKey: null
    };
    (Array.isArray(PROJECT.library) ? PROJECT.library : []).forEach(function (sym) {
      if (sym && sym.id) state.symbolStates[sym.id] = { state: 'idle', frame: 0, updatedAt: 0 };
    });

    var UNSAFE_FIELDS = ['code', 'script', 'eval', 'javascript', 'source', 'body', 'handler'];
    var VAR_NAME_RE = /^[A-Za-z_$][A-Za-z0-9_$.-]*$/;
    var ACTION_TYPES = ['goto', 'gotoframe', 'gotoandplay', 'gotoandstop', 'play', 'stop', 'pause', 'label', 'gotolabel', 'nextframe', 'prevframe', 'setsymbolstate', 'symbolstate', 'setvariable', 'setvar'];
    var SYMBOL_ALIASES = { stopped: 'idle', stop: 'idle', running: 'play', playing: 'play', over: 'hover', up: 'idle', pressed: 'down', hit: 'down' };

    function looksUnsafeType(t) { return /(eval|script|javascript|function|code|onload|onerror)/i.test(String(t || '')); }
    function normalizeActionType(t) { return String(t == null ? '' : t).toLowerCase().replace(/[\s_-]+/g, ''); }
    function normalizeSymbolState(st, aliases) {
      var raw = String(st == null ? '' : st).trim().toLowerCase();
      if (!raw) return '';
      if (['idle', 'play', 'hover', 'down'].indexOf(raw) >= 0) return raw;
      if (aliases && SYMBOL_ALIASES[raw]) return SYMBOL_ALIASES[raw];
      return '';
    }
    function validateAction(raw) {
      if (!isPlain(raw)) return { ok: false, error: 'Action must be a JSON object' };
      var keys = Object.keys(raw);
      for (var i = 0; i < keys.length; i++) {
        if (UNSAFE_FIELDS.indexOf(String(keys[i]).toLowerCase()) >= 0) return { ok: false, error: 'Script/code fields are not allowed in actions' };
      }
      var rawType = raw.type != null ? raw.type : raw.action;
      var type = normalizeActionType(rawType);
      if (!type) return { ok: false, error: 'Missing action type' };
      if (looksUnsafeType(type)) return { ok: false, error: 'Unsafe action type is not allowed: ' + rawType };
      if (ACTION_TYPES.indexOf(type) < 0) return { ok: false, error: 'Unknown action type: ' + rawType };
      var out = { type: type };
      if (raw.scene != null) {
        var scn = Math.round(+raw.scene);
        if (Number.isFinite(scn) && scn >= 0) out.scene = scn;
      }
      var targetRaw = raw.target != null ? raw.target : raw.value;
      if (type === 'goto' || type === 'gotoframe' || type === 'gotoandplay' || type === 'gotoandstop') {
        if (typeof targetRaw === 'number' && Number.isFinite(targetRaw) && targetRaw >= 0) out.target = Math.trunc(targetRaw);
        else if (typeof targetRaw === 'string' && targetRaw.trim()) out.target = targetRaw.trim().slice(0, 120);
        else return { ok: false, error: 'goto requires a frame number or label target' };
        return { ok: true, action: out };
      }
      if (type === 'play' || type === 'stop' || type === 'pause' || type === 'nextframe' || type === 'prevframe') return { ok: true, action: out };
      if (type === 'label' || type === 'gotolabel') {
        if (typeof targetRaw !== 'string' || !targetRaw.trim()) return { ok: false, error: type + ' requires a label target' };
        out.target = targetRaw.trim().slice(0, 120);
        return { ok: true, action: out };
      }
      if (type === 'setsymbolstate' || type === 'symbolstate') {
        var symId = raw.symbolId != null ? raw.symbolId : raw.id;
        if (typeof symId !== 'string' || !symId.trim()) return { ok: false, error: 'setsymbolstate requires symbolId' };
        var st = normalizeSymbolState(raw.state != null ? raw.state : targetRaw, true);
        if (!st) return { ok: false, error: 'Invalid symbol state' };
        out.symbolId = symId.trim().slice(0, 120);
        out.state = st;
        if (raw.frame != null) {
          var fr = Math.round(+raw.frame);
          if (Number.isFinite(fr) && fr >= 0) out.frame = fr;
        }
        return { ok: true, action: out };
      }
      if (type === 'setvariable' || type === 'setvar') {
        var name = raw.name != null ? raw.name : raw.var;
        if (typeof name !== 'string' || !VAR_NAME_RE.test(name.trim())) return { ok: false, error: 'Invalid variable name' };
        var val = raw.value;
        if (typeof val === 'function' || typeof val === 'undefined') return { ok: false, error: 'setvariable value must be JSON data' };
        var cv = clone(val);
        if (cv === undefined) return { ok: false, error: 'setvariable value must be JSON data' };
        out.name = name.trim().slice(0, 60);
        out.value = cv;
        return { ok: true, action: out };
      }
      return { ok: false, error: 'Unknown action type: ' + rawType };
    }
    function sanitizeActionList(list) {
      var out = [];
      (Array.isArray(list) ? list : []).forEach(function (raw) {
        var v = validateAction(raw);
        if (v.ok) out.push(v.action);
      });
      return out;
    }
    function pushHistory(ev) {
      state.history.push(ev);
      if (state.history.length > 100) state.history.shift();
    }
    function logComp(ev) {
      var e = { ts: Date.now() };
      Object.keys(ev || {}).forEach(function (k) { e[k] = ev[k]; });
      state.componentLog.push(e);
      if (state.componentLog.length > 100) state.componentLog.shift();
    }
    function findComp(id) {
      var cid = String(id == null ? '' : id);
      for (var i = 0; i < state.components.length; i++) if (state.components[i].id === cid) return state.components[i];
      return null;
    }
    function currentScene() { return scenes[state.sceneIdx] || scenes[0]; }
    function frameCount() {
      var s = currentScene();
      return Math.max(1, s && Array.isArray(s.frames) && s.frames.length ? s.frames.length : 1);
    }
    function clampFrame(f) { return Math.max(0, Math.min(frameCount() - 1, Math.round(+f || 0))); }
    function frameHold(fi) {
      var s = currentScene();
      var f = s && Array.isArray(s.frames) ? s.frames[fi] : null;
      return Math.max(1, Math.round(+(f && f.h) || 1));
    }
    function emit(evName, payload) {
      var list = listeners[String(evName)] || [];
      list.slice().forEach(function (fn) { try { fn(payload); } catch (_) { } });
    }
    var listeners = Object.create(null);

    /* ---- images & preloader ---- */
    var imageAssets = [];
    assetScenes.forEach(function (sc, si) {
      var srcFrames = sc && Array.isArray(sc.frames) ? sc.frames : [];
      var arr = [];
      for (var fi = 0; fi < Math.max(srcFrames.length, frameCountFor(si)); fi++) {
        var src = srcFrames[fi];
        if (typeof src === 'string' && /^data:image\//i.test(src)) {
          var img = new Image();
          arr.push({ img: img, src: src, loaded: false });
        } else arr.push(null);
      }
      imageAssets.push(arr);
    });
    function frameCountFor(si) {
      var s = scenes[si];
      return s && Array.isArray(s.frames) && s.frames.length ? s.frames.length : 1;
    }
    var preUi = { barFill: null, pctEl: null, labelEl: null };
    function setPreloaderUI(p) {
      if (!preEl) return;
      preEl.innerHTML = '';
      preEl.style.background = p.bg || '#0d0d0f';
      preEl.style.color = p.color || '#3e9fe8';
      preEl.style.setProperty('--pre-color', p.color || '#3e9fe8');
      var inner = doc.createElement('div');
      inner.className = 'ava-pre-inner';
      if (p.style === 'spinner') {
        var sp = doc.createElement('div');
        sp.className = 'ava-pre-spin';
        sp.setAttribute('data-pre-spin', '1');
        inner.appendChild(sp);
      } else if (p.style === 'dots') {
        var dots = doc.createElement('div');
        dots.className = 'ava-pre-dots';
        for (var i = 0; i < 3; i++) dots.appendChild(doc.createElement('span'));
        inner.appendChild(dots);
      } else if (p.style === 'bar') {
        var tr = doc.createElement('div');
        tr.className = 'ava-pre-bar-track';
        var fill = doc.createElement('div');
        fill.className = 'ava-pre-bar-fill';
        tr.appendChild(fill);
        inner.appendChild(tr);
        preUi.barFill = fill;
      }
      var lbl = doc.createElement('div');
      lbl.className = 'ava-pre-label';
      lbl.textContent = p.label || '';
      inner.appendChild(lbl);
      if (p.showPercent !== false) {
        var pct = doc.createElement('div');
        pct.className = 'ava-pre-pct';
        pct.textContent = '0%';
        inner.appendChild(pct);
        preUi.pctEl = pct;
      } else preUi.pctEl = null;
      preEl.appendChild(inner);
    }
    function updatePreloader(p) {
      var clamped = Math.max(0, Math.min(1, +p || 0));
      var pct = Math.round(clamped * 100) + '%';
      if (preUi.barFill) preUi.barFill.style.width = pct;
      if (preUi.pctEl) preUi.pctEl.textContent = pct;
      if (preEl) preEl.dataset.progress = String(Math.round(clamped * 100));
    }
    function startPreloader() {
      var p = state.preloader || preloader;
      var visible = p && p.enabled !== false && p.style !== 'none' && p.style !== 'text' || (p && p.enabled !== false && p.style === 'text');
      if (p && p.enabled !== false && p.style && p.style !== 'none') visible = true; else visible = false;
      if (!visible) {
        if (preEl) { preEl.style.display = 'none'; preEl.dataset.state = 'off'; }
      } else {
        if (preEl) { preEl.style.display = 'flex'; preEl.dataset.state = 'loading'; }
        setPreloaderUI(p);
        updatePreloader(0);
      }
      var started = Date.now();
      var total = 0, done = 0, loaded = 0, failed = 0;
      var jobs = [];
      imageAssets.forEach(function (arr) {
        arr.forEach(function (entry) {
          if (!entry || !entry.img) return;
          total++;
          jobs.push(new Promise(function (resolve) {
            var img = entry.img;
            var fin = function (ok) {
              done++;
              if (ok) { loaded++; entry.loaded = true; } else failed++;
              updatePreloader(total ? done / total : 1);
              resolve();
            };
            img.onload = function () { fin(true); };
            img.onerror = function () { fin(false); };
            setTimeout(function () { if (!img.complete) fin(false); }, 12000);
            img.src = entry.src;
          }));
        });
      });
      if (!total) updatePreloader(1);
      var minMs = visible ? Math.max(0, +(p.minDurationMs) || 0) : 0;
      return Promise.all(jobs).then(function () {
        var left = minMs - (Date.now() - started);
        if (left > 0) return new Promise(function (r) { setTimeout(r, left); });
        return null;
      }).then(function () {
        var result = { success: failed === 0, total: total, loaded: loaded, failed: failed, durationMs: Date.now() - started, preloader: clone(p) };
        if (visible && preEl) {
          updatePreloader(1);
          preEl.style.display = 'none';
          preEl.dataset.state = 'done';
        }
        return result;
      });
    }

    /* ---- components ---- */
    function makeStateFor(c) {
      if (c.type === 'slider') return { type: 'slider', value: c.value, pressed: false, updatedAt: 0 };
      if (c.type === 'draggable') return { type: 'draggable', x: c.x, y: c.y, dragging: false, pressed: false, updatedAt: 0 };
      return { type: 'button', pressed: false, lastClickAt: 0, updatedAt: 0 };
    }
    function snapSlider(c, v, fallback) {
      var min = +c.min, max = +c.max, step = +c.step;
      var n = +v;
      if (!Number.isFinite(n)) n = +fallback;
      if (!Number.isFinite(n)) n = +c.value || 0;
      n = Math.max(min, Math.min(max, n));
      if (Number.isFinite(step) && step > 0) {
        n = min + Math.round((n - min) / step) * step;
        n = Math.max(min, Math.min(max, n));
      }
      return round(n, 6);
    }
    function loadSceneComponents() {
      var list = state.componentsByScene[state.sceneIdx] || [];
      var prev = state.componentStates || Object.create(null);
      state.components = clone(list) || [];
      var next = Object.create(null);
      state.components.forEach(function (c) {
        next[c.id] = prev[c.id] && prev[c.id].type === c.type ? prev[c.id] : makeStateFor(c);
      });
      state.componentStates = next;
      state.inputs = (state.inputsByScene && state.inputsByScene[state.sceneIdx]) || [];
      renderComponents();
    }
    function renderComponents() {
      if (!compLayer) return;
      compLayer.innerHTML = '';
      state.components.forEach(function (c) {
        if (c.visible === false) return;
        var st = state.componentStates[c.id] || makeStateFor(c);
        var el = doc.createElement('div');
        el.className = 'ava-comp ava-comp-' + c.type;
        el.setAttribute('data-comp-id', c.id);
        el.setAttribute('data-comp-type', c.type);
        var x = c.type === 'draggable' && st.x != null ? st.x : c.x;
        var y = c.type === 'draggable' && st.y != null ? st.y : c.y;
        el.style.left = (x / W * 100) + '%';
        el.style.top = (y / H * 100) + '%';
        el.style.width = (c.w / W * 100) + '%';
        el.style.height = (c.h / H * 100) + '%';
        if (c.type === 'button') {
          var b = doc.createElement('button');
          b.type = 'button';
          b.className = 'ava-btn';
          b.textContent = c.label || 'Button';
          b.addEventListener('click', function (e) { e.preventDefault(); api.clickComponent(c.id); });
          el.appendChild(b);
        } else if (c.type === 'slider') {
          var inp = doc.createElement('input');
          inp.type = 'range';
          inp.className = 'ava-slider';
          inp.min = String(c.min);
          inp.max = String(c.max);
          inp.step = String(c.step);
          inp.value = String(st.value != null ? st.value : c.value);
          inp.setAttribute('data-slider-id', c.id);
          inp.addEventListener('input', function () { api.setSlider(c.id, +inp.value); });
          el.appendChild(inp);
          if (c.label) {
            var lb = doc.createElement('span');
            lb.className = 'ava-comp-label';
            lb.textContent = c.label;
            el.appendChild(lb);
          }
        } else if (c.type === 'draggable') {
          var d = doc.createElement('div');
          d.className = 'ava-drag';
          d.tabIndex = 0;
          d.textContent = c.label || 'Drag';
          d.addEventListener('pointerdown', function (e) { e.preventDefault(); startDrag(c.id, e); });
          el.appendChild(d);
        }
        compLayer.appendChild(el);
      });
    }
    var activeDrag = null;
    function startDrag(id, e) {
      var st = state.componentStates[id];
      if (!st) return;
      activeDrag = { id: id, sx: e.clientX, sy: e.clientY, ox: st.x, oy: st.y };
      st.dragging = true;
      try { if (e.target && e.target.setPointerCapture) e.target.setPointerCapture(e.pointerId); } catch (_) { }
    }
    doc.addEventListener('pointermove', function (e) {
      if (!activeDrag) return;
      var rect = stageWrap.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var dx = (e.clientX - activeDrag.sx) * (W / rect.width);
      var dy = (e.clientY - activeDrag.sy) * (H / rect.height);
      api.dragComponent(activeDrag.id, activeDrag.ox + dx, activeDrag.oy + dy);
    });
    function endDrag() {
      if (!activeDrag) return;
      var id = activeDrag.id;
      activeDrag = null;
      api.releaseComponent(id);
    }
    doc.addEventListener('pointerup', endDrag);
    doc.addEventListener('pointercancel', endDrag);
    function executeComponentAction(c) {
      if (!c || !c.action) return null;
      var res = executeAction(c.action);
      pushHistory({ ts: Date.now(), type: 'component:' + c.type, success: !!res.success, error: res.error || null, target: c.id });
      return res;
    }

    /* ---- input triggers (pointer/click/key -> whitelisted actions) ---- */
    var INPUT_KEY_ALIASES = { ' ': 'space', spacebar: 'space', esc: 'escape', 'return': 'enter', del: 'delete', ins: 'insert', left: 'arrowleft', right: 'arrowright', up: 'arrowup', down: 'arrowdown', ctrl: 'control', cmd: 'meta', command: 'meta', option: 'alt' };
    var INPUT_MODIFIERS = ['control', 'alt', 'shift', 'meta'];
    function normalizeInputKeyToken(raw) {
      var t = String(raw == null ? '' : raw).trim();
      if (!t) return '';
      var low = t.toLowerCase();
      if (INPUT_KEY_ALIASES[low]) return INPUT_KEY_ALIASES[low];
      if (t === ' ') return 'space';
      if (t.length === 1) return low;
      if (/^(arrowleft|arrowright|arrowup|arrowdown|enter|escape|tab|backspace|delete|insert|home|end|pageup|pagedown|space|shift|control|alt|meta|capslock|contextmenu)$/.test(low)) return low;
      if (/^f([1-9]|1[0-2])$/.test(low)) return low;
      if (/^[a-z][a-z0-9_-]{0,19}$/.test(low)) return low;
      return '';
    }
    function normalizeInputKey(raw) {
      var rawS = String(raw == null ? '' : raw);
      if (rawS === ' ') return 'space';
      var s = rawS.trim();
      if (!s) return '';
      if (s === '+') return '+';
      if (s === ' ' || /^space(bar)?$/i.test(s)) return 'space';
      var parts = s.split(/\s*\+\s*/).filter(function (x) { return x !== ''; });
      if (!parts.length) return '';
      var mods = [], base = '';
      for (var i = 0; i < parts.length; i++) {
        var tok = normalizeInputKeyToken(parts[i]);
        if (!tok) return '';
        if (INPUT_MODIFIERS.indexOf(tok) >= 0) { if (mods.indexOf(tok) < 0) mods.push(tok); }
        else if (base) return '';
        else base = tok;
      }
      if (!base) return mods.length === 1 && parts.length === 1 ? mods[0] : '';
      mods.sort(function (a, b) { return INPUT_MODIFIERS.indexOf(a) - INPUT_MODIFIERS.indexOf(b); });
      return mods.concat(base).join('+');
    }
    function keyComboFromInput(key, mods) {
      var base = normalizeInputKey(key);
      if (!base) return '';
      if (base.indexOf('+') >= 0) return base;
      if (INPUT_MODIFIERS.indexOf(base) >= 0) return base;
      var list = [];
      mods = mods || {};
      if (mods.ctrlKey || mods.control) list.push('control');
      if (mods.altKey || mods.alt) list.push('alt');
      if (mods.shiftKey || mods.shift) list.push('shift');
      if (mods.metaKey || mods.meta) list.push('meta');
      return list.length ? normalizeInputKey(list.concat(base).join('+')) : base;
    }
    function compileInputs(list) {
      var compiled = { pointer: Object.create(null), key: Object.create(null), keydown: Object.create(null), keyup: Object.create(null), triggers: [] };
      (Array.isArray(list) ? list : []).forEach(function (t) {
        if (!isPlain(t) || !isPlain(t.action) || t.enabled === false) return;
        var vr = validateAction(t.action);
        if (!vr.ok) return;
        var act = vr.action;
        compiled.triggers.push(t);
        if (t.kind === 'pointer') {
          var ev = String(t.event || 'click').toLowerCase();
          var target = String(t.target == null ? 'stage' : t.target).trim() || 'stage';
          if (target !== 'stage' && target !== '*') compiled.pointer[target + ':' + ev] = act;
          else compiled.pointer['*:' + ev] = act;
        } else if (t.kind === 'key') {
          var key = normalizeInputKey(t.key);
          if (!key) return;
          compiled.key[key] = act;
          if (String(t.event || 'keydown').toLowerCase() === 'keyup') compiled.keyup[key] = act;
          else compiled.keydown[key] = act;
        }
      });
      return compiled;
    }
    function logInput(entry) {
      var e = { ts: Date.now() };
      Object.keys(entry || {}).forEach(function (k) { e[k] = entry[k]; });
      state.inputLog.push(e);
      if (state.inputLog.length > 100) state.inputLog.shift();
    }
    function fireInput(kind, evName, target, key, action) {
      var r = executeAction(action);
      var payload = { kind: kind, event: evName || (kind === 'key' ? 'keydown' : 'click'), target: target || 'stage', key: key || undefined, handled: true, success: !!r.success, result: r };
      logInput({ kind: kind, event: payload.event, target: payload.target, key: key || undefined, actionType: action && action.type, handled: true, success: !!r.success, error: r.error || null });
      emit('input', payload);
      emit('action', r);
      return { handled: true, result: r, event: { kind: kind, event: payload.event, target: payload.target, key: key || undefined } };
    }
    function dispatchPointer(eventType, targetId) {
      var ev = String(eventType == null ? 'click' : eventType).trim().toLowerCase();
      var target = String(targetId == null ? 'stage' : targetId).trim() || 'stage';
      var compiled = compileInputs((state.inputsByScene && state.inputsByScene[state.sceneIdx]) || state.inputs || []);
      var action = compiled.pointer[target + ':' + ev] || compiled.pointer['*:' + ev] || null;
      if (!action) return { handled: false, event: { kind: 'pointer', event: ev, target: target } };
      return fireInput('pointer', ev, target, undefined, action);
    }
    function lookupKeyAction(map, combo) {
      if (!map) return null;
      if (Object.prototype.hasOwnProperty.call(map, combo)) return map[combo];
      var names = Object.keys(map);
      for (var i = 0; i < names.length; i++) if (normalizeInputKey(names[i]) === combo) return map[names[i]];
      return null;
    }
    function dispatchKey(combo, eventType) {
      var ev = String(eventType || 'keydown').toLowerCase() === 'keyup' ? 'keyup' : 'keydown';
      var norm = normalizeInputKey(combo);
      if (!norm) return { handled: false, event: { kind: 'key', key: '', event: ev } };
      var compiled = compileInputs((state.inputsByScene && state.inputsByScene[state.sceneIdx]) || state.inputs || []);
      var map = ev === 'keyup' ? compiled.keyup : compiled.keydown;
      var action = lookupKeyAction(map, norm);
      if (!action && norm.indexOf('+') >= 0) action = lookupKeyAction(map, norm.split('+').pop());
      if (!action) return { handled: false, event: { kind: 'key', key: norm, event: ev } };
      return fireInput('key', ev, 'stage', norm, action);
    }
    function eventTargetCompId(e) {
      var el = e && e.target && e.target.closest ? e.target.closest('[data-comp-id]') : null;
      return el && el.getAttribute('data-comp-id') ? el.getAttribute('data-comp-id') : 'stage';
    }
    if (stageWrap) {
      var pointerEvents = ['click', 'dblclick', 'pointerdown', 'pointerup', 'pointermove', 'contextmenu'];
      var lastMoveTs = 0;
      pointerEvents.forEach(function (evName) {
        stageWrap.addEventListener(evName, function (e) {
          if (evName === 'pointermove') {
            var now = Date.now();
            if (now - lastMoveTs < 40) return;
            lastMoveTs = now;
          }
          var r = dispatchPointer(evName, eventTargetCompId(e));
          if (r && r.handled && evName === 'contextmenu' && e.preventDefault) e.preventDefault();
        });
      });
    }
    ['keydown', 'keyup'].forEach(function (evName) {
      doc.addEventListener(evName, function (e) {
        var t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        var combo = keyComboFromInput(e.key != null ? e.key : e.code, e);
        if (!combo) return;
        var r = dispatchKey(combo, evName);
        if (r && r.handled && e.preventDefault) e.preventDefault();
      });
    });

    /* ---- actions / timeline ---- */
    function resolveTarget(target) {
      if (typeof target === 'number' && Number.isFinite(target) && target >= 0) {
        return { success: true, frame: clampFrame(Math.trunc(target)) };
      }
      if (typeof target === 'string' && target.trim()) {
        var lbl = target.trim();
        var map = state.labelsByScene[state.sceneIdx] || {};
        if (Object.prototype.hasOwnProperty.call(map, lbl)) return { success: true, frame: clampFrame(Number(map[lbl])), label: lbl };
        return { success: false, error: 'Label not found: ' + lbl };
      }
      return { success: false, error: 'Invalid target' };
    }
    function executeAction(raw) {
      var vr = validateAction(raw);
      if (!vr.ok) return { success: false, error: vr.error, unsafe: looksUnsafeType(raw && (raw.type || raw.action)) };
      var a = vr.action, type = a.type, res = { success: false, type: type };
      if (type === 'goto' || type === 'gotoframe' || type === 'gotoandplay' || type === 'gotoandstop') {
        var rr = resolveTarget(a.target);
        if (!rr.success) res = { success: false, type: type, target: a.target, error: rr.error };
        else {
          setFrameIndex(rr.frame);
          res = { success: true, type: type, target: a.target, frame: state.frameIdx };
          if (rr.label) res.label = rr.label;
          if (type === 'gotoandplay') state.playing = true;
          else if (type === 'gotoandstop') state.playing = false;
        }
      } else if (type === 'play') {
        state.playing = true;
        res = { success: true, type: type };
      } else if (type === 'stop' || type === 'pause') {
        state.playing = false;
        res = { success: true, type: type };
      } else if (type === 'label' || type === 'gotolabel') {
        var lr = resolveTarget(a.target);
        if (!lr.success) res = { success: false, type: type, target: a.target, error: lr.error };
        else { setFrameIndex(lr.frame); res = { success: true, type: type, target: a.target, frame: state.frameIdx, label: a.target }; }
      } else if (type === 'nextframe' || type === 'prevframe') {
        var dir = type === 'nextframe' ? 1 : -1;
        var n = frameCount();
        var nf = state.frameIdx + dir;
        if (nf >= n) nf = 0;
        if (nf < 0) nf = n - 1;
        setFrameIndex(nf);
        res = { success: true, type: type, frame: state.frameIdx };
      } else if (type === 'setsymbolstate' || type === 'symbolstate') {
        var stName = normalizeSymbolState(a.state, true) || 'idle';
        if (!state.symbolStates[a.symbolId]) state.symbolStates[a.symbolId] = { state: 'idle', frame: 0, updatedAt: 0 };
        state.symbolStates[a.symbolId].state = stName;
        if (a.frame != null) state.symbolStates[a.symbolId].frame = a.frame;
        state.symbolStates[a.symbolId].updatedAt = Date.now();
        res = { success: true, type: type, symbolId: a.symbolId, state: stName };
        if (a.frame != null) res.frame = a.frame;
      } else if (type === 'setvariable' || type === 'setvar') {
        state.variables[a.name] = clone(a.value);
        res = { success: true, type: type, name: a.name, value: a.value };
      } else {
        res = { success: false, type: type, error: 'Unknown action type: ' + type };
      }
      pushHistory({ ts: Date.now(), type: type, success: !!res.success, error: res.error || null, target: a.target != null ? a.target : null });
      if (type === 'play' || type === 'stop' || type === 'pause' || type === 'gotoandplay' || type === 'gotoandstop') {
        syncAudioPlayback();
        updateControls();
      }
      return res;
    }
    var frameHoldLeft = 1;
    function setFrameIndex(f) {
      state.frameIdx = clampFrame(f);
      frameHoldLeft = frameHold(state.frameIdx);
      state.lastActionKey = null;
      renderStage();
      syncAudioTime();
      updateControls();
    }
    function runFrameActions(depth, force) {
      var fi = state.frameIdx;
      var key = state.sceneIdx + ':' + fi;
      if (!force && state.lastActionKey === key) return { frame: fi, results: [], jumped: false, stopped: false, skipped: true };
      state.lastActionKey = key;
      var scene = currentScene();
      var f = scene && Array.isArray(scene.frames) ? scene.frames[fi] : null;
      var acts = sanitizeActionList(f && f.actions);
      var results = [];
      var beforeScene = state.sceneIdx, beforeFrame = state.frameIdx, beforePlaying = state.playing;
      acts.forEach(function (act) {
        if (act.scene != null && act.scene !== state.sceneIdx) goToSceneInternal(act.scene, state.frameIdx);
        var r = executeAction(act);
        results.push(r);
        state.frameActionLog.push({ scene: beforeScene, frame: fi, type: act.type, success: !!r.success, error: r.error || null });
        if (state.frameActionLog.length > 200) state.frameActionLog.shift();
        emit('action', r);
      });
      var jumped = state.sceneIdx !== beforeScene || state.frameIdx !== beforeFrame;
      var stopLike = acts.some(function (a) { return a.type === 'stop' || a.type === 'pause' || a.type === 'gotoandstop'; });
      var stopped = stopLike && !state.playing;
      var d = depth || 0;
      if (d < 8 && state.sceneIdx === beforeScene && state.frameIdx !== fi) {
        var sub = runFrameActions(d + 1, true);
        if (sub && !sub.skipped) {
          results = results.concat(sub.results || []);
          if (sub.stopped) stopped = true;
        }
      }
      return { frame: fi, results: results, jumped: jumped, stopped: stopped, skipped: false };
    }
    function goToSceneInternal(idx, frame) {
      state.sceneIdx = Math.round(clamp(idx, 0, Math.max(0, scenes.length - 1)));
      loadSceneComponents();
      state.frameIdx = 0;
      frameHoldLeft = 1;
      state.lastActionKey = null;
      if (frame != null) {
        state.frameIdx = clampFrame(frame);
        frameHoldLeft = frameHold(state.frameIdx);
      }
      prepareAudioScene();
      if (state.playing) syncAudioPlayback(); else syncAudioTime();
      renderStage();
      updateControls();
    }

    /* ---- audio ---- */
    var currentAudioSrc = '';
    function prepareAudioScene() {
      if (!audioEl) return;
      var sc = assetScenes[state.sceneIdx];
      var src = sc && typeof sc.audio === 'string' ? sc.audio : '';
      if (src === currentAudioSrc) return;
      currentAudioSrc = src;
      if (src) {
        audioEl.src = src;
        try { audioEl.load(); } catch (_) { }
      } else {
        try { audioEl.removeAttribute('src'); audioEl.load(); } catch (_) { }
      }
    }
    function timeOfFrame(fi) {
      var s = currentScene();
      var fps = Math.max(1, +(s.fps || PROJECT.fps || 12));
      var sum = 0;
      var fr = s && Array.isArray(s.frames) ? s.frames : [];
      for (var i = 0; i < fi && i < fr.length; i++) sum += Math.max(1, +(fr[i] && fr[i].h) || 1);
      return sum / fps;
    }
    function syncAudioTime() {
      if (!audioEl || !currentAudioSrc) return;
      var t = timeOfFrame(state.frameIdx);
      try {
        if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) t = Math.min(t, Math.max(0, audioEl.duration - 0.01));
        if (Math.abs((audioEl.currentTime || 0) - t) > 0.15) audioEl.currentTime = t;
      } catch (_) { }
    }
    function syncAudioPlayback() {
      if (!audioEl || !currentAudioSrc) return;
      if (state.playing) {
        syncAudioTime();
        try { var pr = audioEl.play(); if (pr && pr.catch) pr.catch(function () { }); } catch (_) { }
      } else {
        try { audioEl.pause(); } catch (_) { }
      }
    }
    if (audioEl) audioEl.addEventListener('ended', function () {
      if (!state.playing || CFG.loop === false) return;
      try { audioEl.currentTime = 0; var pr = audioEl.play(); if (pr && pr.catch) pr.catch(function () { }); } catch (_) { }
    });

    /* ---- stage / controls ---- */
    function renderStage() {
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!CFG.alpha) {
        ctx.fillStyle = (currentScene() && currentScene().bg) || '#ffffff';
        ctx.fillRect(0, 0, W, H);
      }
      var arr = imageAssets[state.sceneIdx];
      var entry = arr && arr[state.frameIdx];
      if (entry && entry.loaded && entry.img && entry.img.naturalWidth) {
        try { ctx.drawImage(entry.img, 0, 0, W, H); } catch (_) { }
      }
    }
    function updateControls() {
      if (sceneSel) sceneSel.value = String(state.sceneIdx);
      if (frameSlider) {
        frameSlider.max = String(Math.max(0, frameCount() - 1));
        frameSlider.value = String(state.frameIdx);
      }
      if (playBtn) playBtn.textContent = state.playing ? 'Pause' : 'Play';
      var s = currentScene();
      var fname = s && s.n ? s.n : ('Scene ' + (state.sceneIdx + 1));
      if (frameLabel) frameLabel.textContent = fname + ' - frame ' + (state.frameIdx + 1) + '/' + frameCount();
      if (statusEl) {
        var vars = Object.keys(state.variables).map(function (k) { return k + '=' + JSON.stringify(state.variables[k]); }).join(' ');
        statusEl.textContent = (state.playing ? 'Playing' : 'Paused') + ' | scene ' + (state.sceneIdx + 1) + '/' + scenes.length +
          ' | frame ' + (state.frameIdx + 1) + '/' + frameCount() + (vars ? ' | ' + vars : '');
      }
    }
    if (sceneSel) {
      sceneSel.innerHTML = '';
      scenes.forEach(function (s, i) {
        var o = doc.createElement('option');
        o.value = String(i);
        o.textContent = (s && s.n) ? s.n : ('Scene ' + (i + 1));
        sceneSel.appendChild(o);
      });
    }
    if (playBtn) playBtn.addEventListener('click', function () { if (state.playing) api.pause(); else api.play(); });
    if (stopBtn) stopBtn.addEventListener('click', function () { api.stop(); });
    if (sceneSel) sceneSel.addEventListener('change', function () { api.gotoScene(+sceneSel.value); });
    if (frameSlider) frameSlider.addEventListener('input', function () { api.pause(); api.goto(+frameSlider.value); });

    /* ---- runtime API ---- */
    var HELP = [
      { name: 'play', signature: 'play()', description: 'Start playback.' },
      { name: 'pause', signature: 'pause()', description: 'Pause playback without resetting the frame.' },
      { name: 'stop', signature: 'stop()', description: 'Stop playback and keep the current frame.' },
      { name: 'goto', signature: 'goto(frameOrLabel)', description: 'Jump to a frame number or label.' },
      { name: 'gotoScene', signature: 'gotoScene(index, frame?)', description: 'Switch to another scene (optionally a frame).' },
      { name: 'nextFrame', signature: 'nextFrame()', description: 'Advance one frame (wraps at scene end).' },
      { name: 'prevFrame', signature: 'prevFrame()', description: 'Go back one frame (wraps at scene start).' },
      { name: 'getFrame', signature: 'getFrame()', description: 'Current frame index (0-based).' },
      { name: 'setVar', signature: 'setVar(name, value)', description: 'Set a JSON-safe runtime variable.' },
      { name: 'getVar', signature: 'getVar(name)', description: 'Read a runtime variable.' },
      { name: 'getVars', signature: 'getVars()', description: 'Clone all runtime variables.' },
      { name: 'setSymbolState', signature: 'setSymbolState(id, state, frame?)', description: 'Set a symbol state.' },
      { name: 'getSymbolState', signature: 'getSymbolState(id, fallback?)', description: 'Read a symbol state.' },
      { name: 'trigger', signature: 'trigger(action)', description: 'Execute one whitelisted declarative action.' },
      { name: 'getComponents', signature: 'getComponents()', description: 'Current scene component definitions.' },
      { name: 'getComponentState', signature: 'getComponentState(id)', description: 'Live component state.' },
      { name: 'clickComponent', signature: 'clickComponent(id)', description: 'Click a button component.' },
      { name: 'setSlider', signature: 'setSlider(id, value)', description: 'Set a slider value (snaps/clamps/actions).' },
      { name: 'dragComponent', signature: 'dragComponent(id, x, y)', description: 'Move a draggable component within bounds.' },
      { name: 'releaseComponent', signature: 'releaseComponent(id)', description: 'Release a draggable and run its action.' },
      { name: 'interact', signature: 'interact(id, event, payload?)', description: 'Generic component interaction.' },
      { name: 'triggerInput', signature: 'triggerInput(kind, event, targetOrKey)', description: 'Dispatch a mapped pointer/click or key trigger (or pass one spec object) to the current scene whitelisted actions.' },
      { name: 'getInputLog', signature: 'getInputLog()', description: 'Clone the recent handled input event log.' },
      { name: 'getInputTriggers', signature: 'getInputTriggers()', description: 'Clone the current scene pointer/click/key trigger definitions.' },
      { name: 'getState', signature: 'getState()', description: 'Snapshot of runtime state and logs.' },
      { name: 'getPreloader', signature: 'getPreloader()', description: 'Normalized preloader settings.' },
      { name: 'on', signature: 'on(event, handler)', description: 'Subscribe to runtime events (play/stop/frame/var/action/component/input); returns unsubscribe.' },
      { name: 'off', signature: 'off(event, handler)', description: 'Remove an event handler.' },
      { name: 'help', signature: 'help()', description: 'Return this API reference.' }
    ];
    var api = {
      version: 1,
      play: function () {
        state.playing = true;
        syncAudioPlayback();
        emit('play', { frame: state.frameIdx });
        updateControls();
        return true;
      },
      pause: function () {
        state.playing = false;
        syncAudioPlayback();
        emit('pause', { frame: state.frameIdx });
        updateControls();
        return false;
      },
      stop: function () {
        state.playing = false;
        syncAudioPlayback();
        emit('stop', { frame: state.frameIdx });
        updateControls();
        return false;
      },
      goto: function (target) {
        if (typeof target === 'number' && Number.isFinite(target)) {
          setFrameIndex(Math.max(0, Math.trunc(target)));
          emit('frame', { frame: state.frameIdx });
          return state.frameIdx;
        }
        if (typeof target === 'string' && target.trim()) {
          var s = target.trim();
          if (/^\d+$/.test(s)) return api.goto(+s);
          var map = state.labelsByScene[state.sceneIdx] || {};
          if (!Object.prototype.hasOwnProperty.call(map, s)) return null;
          setFrameIndex(Number(map[s]));
          emit('frame', { frame: state.frameIdx });
          return state.frameIdx;
        }
        return null;
      },
      gotoScene: function (idx, frame) {
        goToSceneInternal(idx, frame);
        emit('frame', { frame: state.frameIdx, sceneIdx: state.sceneIdx });
        return { sceneIdx: state.sceneIdx, frame: state.frameIdx };
      },
      nextFrame: function () {
        var n = frameCount();
        var nf = state.frameIdx + 1;
        if (nf >= n) nf = 0;
        setFrameIndex(nf);
        emit('frame', { frame: state.frameIdx });
        return state.frameIdx;
      },
      prevFrame: function () {
        var n = frameCount();
        var nf = state.frameIdx - 1;
        if (nf < 0) nf = n - 1;
        setFrameIndex(nf);
        emit('frame', { frame: state.frameIdx });
        return state.frameIdx;
      },
      getFrame: function () { return state.frameIdx; },
      setVar: function (name, value) {
        if (typeof name !== 'string' || !VAR_NAME_RE.test(name.trim())) return false;
        if (typeof value === 'function' || typeof value === 'undefined') return false;
        var cv = clone(value);
        if (cv === undefined) return false;
        var nm = name.trim().slice(0, 60);
        state.variables[nm] = cv;
        emit('var', { name: nm, value: cv });
        updateControls();
        return true;
      },
      getVar: function (name) { return name && Object.prototype.hasOwnProperty.call(state.variables, name) ? state.variables[name] : undefined; },
      getVars: function () { return clone(state.variables) || {}; },
      setSymbolState: function (symId, stateName, frame) {
        if (typeof symId !== 'string' || !symId.trim()) return false;
        var st = normalizeSymbolState(stateName, false);
        if (!st) return false;
        var id = symId.trim().slice(0, 120);
        if (!state.symbolStates[id]) state.symbolStates[id] = { state: 'idle', frame: 0, updatedAt: 0 };
        state.symbolStates[id].state = st;
        if (frame != null) {
          var fr = Math.round(+frame);
          if (Number.isFinite(fr) && fr >= 0) state.symbolStates[id].frame = fr;
        }
        state.symbolStates[id].updatedAt = Date.now();
        emit('symbol', { id: id, state: st });
        return true;
      },
      getSymbolState: function (symId, fallback) {
        return state.symbolStates[symId] ? state.symbolStates[symId].state : (fallback || 'idle');
      },
      trigger: function (action) {
        var res = executeAction(action);
        emit('action', res);
        updateControls();
        return res;
      },
      getComponents: function () { return clone(state.components) || []; },
      getComponentState: function (id) { var st = state.componentStates[id]; return st ? clone(st) : null; },
      clickComponent: function (id) {
        var c = findComp(id);
        if (!c || c.type !== 'button') return { ok: false, handled: false, error: 'Button component not found: ' + id };
        var st = state.componentStates[id] || (state.componentStates[id] = makeStateFor(c));
        st.pressed = true;
        st.updatedAt = Date.now();
        var result = executeComponentAction(c);
        st.pressed = false;
        st.lastClickAt = Date.now();
        st.updatedAt = st.lastClickAt;
        logComp({ type: 'click', id: c.id, success: result ? !!result.success : true });
        renderComponents();
        updateControls();
        if (result) emit('action', result);
        emit('component', { event: 'click', id: id, result: result });
        return { ok: true, handled: !!result, component: clone(c), result: result || null };
      },
      setSlider: function (id, value) {
        var c = findComp(id);
        if (!c || c.type !== 'slider') return undefined;
        var st = state.componentStates[id] || (state.componentStates[id] = makeStateFor(c));
        var old = st.value;
        var next = snapSlider(c, value, old);
        st.value = next;
        st.updatedAt = Date.now();
        if (c.variable) state.variables[c.variable] = next;
        var changed = next !== old;
        var result = changed ? executeComponentAction(c) : null;
        logComp({ type: 'slider', id: c.id, value: next, changed: changed });
        renderComponents();
        updateControls();
        if (result) emit('action', result);
        emit('component', { event: 'slider', id: id, value: next, result: result });
        return next;
      },
      dragComponent: function (id, x, y) {
        var c = findComp(id);
        if (!c || c.type !== 'draggable') return { ok: false, handled: false, error: 'Draggable component not found: ' + id };
        var st = state.componentStates[id] || (state.componentStates[id] = makeStateFor(c));
        var nx = round(Number.isFinite(+x) ? +x : st.x, 2);
        var ny = round(Number.isFinite(+y) ? +y : st.y, 2);
        if (c.bounds) {
          nx = round(Math.max(c.bounds.minX, Math.min(c.bounds.maxX, nx)), 2);
          ny = round(Math.max(c.bounds.minY, Math.min(c.bounds.maxY, ny)), 2);
        }
        var changed = nx !== st.x || ny !== st.y;
        st.x = nx;
        st.y = ny;
        st.dragging = true;
        st.updatedAt = Date.now();
        if (changed) logComp({ type: 'drag', id: c.id, x: nx, y: ny });
        renderComponents();
        emit('component', { event: 'drag', id: id, x: nx, y: ny, changed: changed });
        return { ok: true, handled: true, x: nx, y: ny, changed: changed };
      },
      releaseComponent: function (id) {
        var c = findComp(id);
        if (!c || c.type !== 'draggable') return { ok: false, handled: false, error: 'Draggable component not found: ' + id };
        var st = state.componentStates[id] || (state.componentStates[id] = makeStateFor(c));
        st.dragging = false;
        st.updatedAt = Date.now();
        var result = executeComponentAction(c);
        logComp({ type: 'release', id: c.id, x: st.x, y: st.y, success: result ? !!result.success : true });
        renderComponents();
        updateControls();
        if (result) emit('action', result);
        emit('component', { event: 'release', id: id, result: result });
        return { ok: true, handled: !!result, x: st.x, y: st.y, result: result || null };
      },
      interact: function (id, eventName, payload) {
        var c = findComp(id);
        if (!c) return { ok: false, handled: false, error: 'Component not found: ' + id };
        var evt = String(eventName == null ? 'click' : eventName).trim().toLowerCase();
        var p = isPlain(payload) ? payload : { value: payload };
        if (c.type === 'button') return api.clickComponent(id);
        if (c.type === 'slider') return api.setSlider(id, p.value != null ? p.value : (payload != null && !isPlain(payload) ? payload : c.value));
        if (evt === 'release' || evt === 'drop' || evt === 'pointerup' || evt === 'end' || evt === 'click') return api.releaseComponent(id);
        return api.dragComponent(id, p.x != null ? p.x : c.x, p.y != null ? p.y : c.y);
      },
      triggerInput: function (kind, eventName, targetOrKey) {
        var spec;
        if (isPlain(kind)) spec = kind;
        else spec = { kind: kind, event: eventName, target: targetOrKey, key: targetOrKey != null ? targetOrKey : eventName };
        if (String(spec.kind || '').toLowerCase() === 'key') {
          var combo = keyComboFromInput(spec.key != null ? spec.key : spec.combo, spec);
          if (!combo) return { handled: false, event: { kind: 'key', key: '', event: spec.event || 'keydown' } };
          return dispatchKey(combo, spec.event || 'keydown');
        }
        return dispatchPointer(spec.event || 'click', spec.target || 'stage');
      },
      getInputLog: function () { return clone(state.inputLog) || []; },
      getInputTriggers: function () { return clone((state.inputsByScene && state.inputsByScene[state.sceneIdx]) || state.inputs || []) || []; },
      getState: function () {
        return {
          version: 1,
          sceneIdx: state.sceneIdx,
          currentFrame: state.frameIdx,
          frameCount: frameCount(),
          isPlaying: !!state.playing,
          speed: state.speed,
          labels: clone(state.labelsByScene[state.sceneIdx] || {}) || {},
          variables: clone(state.variables) || {},
          symbolStates: clone(state.symbolStates) || {},
          components: clone(state.components) || [],
          componentStates: clone(state.componentStates) || {},
          componentLog: (state.componentLog || []).slice(-20),
          inputs: clone((state.inputsByScene && state.inputsByScene[state.sceneIdx]) || state.inputs || []) || [],
          inputLog: (state.inputLog || []).slice(-20),
          frameActionLog: (state.frameActionLog || []).slice(-20),
          preloader: clone(state.preloader)
        };
      },
      getPreloader: function () { return clone(state.preloader) || clone(preloader); },
      on: function (eventName, handler) {
        if (typeof handler !== 'function') return function () { };
        var ev = String(eventName || '');
        if (!listeners[ev]) listeners[ev] = [];
        listeners[ev].push(handler);
        return function () { api.off(ev, handler); };
      },
      off: function (eventName, handler) {
        var ev = String(eventName || '');
        var list = listeners[ev];
        if (!list) return false;
        var i = list.indexOf(handler);
        if (i >= 0) { list.splice(i, 1); return true; }
        return false;
      },
      help: function () { return HELP.map(function (d) { return { name: d.name, signature: d.signature, description: d.description }; }); }
    };

    /* ---- boot ---- */
    loadSceneComponents();
    prepareAudioScene();
    renderStage();
    updateControls();
    window.AvaInteractive = { project: PROJECT, assets: ASSETS, api: api, ready: false, preloaderResult: null };
    window.AvaRuntimeAPI = api;
    window.AvaInteractivePlayer = api;
    var preloaderPromise = startPreloader();
    var lastTs = 0, accum = 0, rafId = 0;
    function step(ts) {
      rafId = (window.requestAnimationFrame || function (fn) { return setTimeout(function () { fn(Date.now()); }, 16); })(step);
      if (!lastTs) lastTs = ts;
      var dt = Math.min(250, Math.max(0, ts - lastTs));
      lastTs = ts;
      if (!state.playing) { accum = 0; return; }
      var s = currentScene();
      var fps = Math.max(1, +(s.fps || PROJECT.fps || 12));
      var speed = Math.max(0.01, +state.speed || 1);
      var stepMs = 1000 / (fps * speed);
      accum += dt;
      var guard = 0;
      while (accum >= stepMs && state.playing && guard++ < 1000) {
        accum -= stepMs;
        frameHoldLeft--;
        if (frameHoldLeft > 0) continue;
        var n = frameCount();
        var nf = state.frameIdx + 1;
        if (nf >= n) {
          if (CFG.loop === false) {
            state.playing = false;
            syncAudioPlayback();
            emit('stop', { frame: state.frameIdx });
            updateControls();
            break;
          }
          nf = 0;
          state.lastActionKey = null;
          emit('loop', { frame: 0 });
        }
        state.frameIdx = nf;
        frameHoldLeft = frameHold(state.frameIdx);
        runFrameActions(0, true);
        emit('frame', { frame: state.frameIdx, sceneIdx: state.sceneIdx });
        renderStage();
        if (state.playing) syncAudioTime();
        updateControls();
      }
    }
    rafId = (window.requestAnimationFrame || function (fn) { return setTimeout(function () { fn(Date.now()); }, 16); })(step);
    preloaderPromise.then(function (result) {
      window.AvaInteractive.preloaderResult = result;
      window.AvaInteractive.ready = true;
      var wrap = doc.getElementById('ava-interactive');
      if (wrap) wrap.setAttribute('data-ready', 'true');
      renderStage();
      updateControls();
      if (CFG.autoplay) api.play();
    });
  }

  function buildInteractiveHTML(project, assets, options) {
    options = isPlainObject(options) ? options : {};
    var p = sanitizeInteractiveProject(project);
    if (options.title != null) p.title = cleanTitle(options.title, p.title);
    if (options.sceneIdx != null) p.si = Math.round(clampNum(options.sceneIdx, 0, Math.max(0, p.scenes.length - 1), 0));
    if (options.width != null) p.width = Math.round(clampNum(options.width, 16, 4096, p.width));
    if (options.height != null) p.height = Math.round(clampNum(options.height, 16, 4096, p.height));
    if (options.fps != null) p.fps = Math.max(1, Math.min(240, Math.round(+options.fps || p.fps)));
    var a = sanitizeAssets(assets, p);
    var cfg = {
      width: p.width,
      height: p.height,
      fps: p.fps,
      alpha: !!options.alpha,
      loop: options.loop !== false,
      autoplay: !!options.autoplay,
      title: p.title,
      sceneIdx: p.si
    };
    var title = escapeHtml(p.title);
    var projectJson = safeJsonForScript(p);
    var assetsJson = safeJsonForScript(a);
    var cfgJson = safeJsonForScript(cfg);
    var runtimeJs = '(' + interactiveRuntimeFactory.toString() + ')(' + projectJson + ',' + assetsJson + ',' + cfgJson + ');';
    var styles = [
      '*{box-sizing:border-box}',
      'html,body{margin:0;min-height:100%;background:#0d0d0f;color:#f0f0f5;font:14px system-ui,-apple-system,Segoe UI,sans-serif}',
      'body{display:flex;align-items:center;justify-content:center;padding:18px}',
      '#ava-interactive{width:100%;max-width:' + p.width + 'px}',
      '.ava-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 10px}',
      '.ava-head h1{margin:0;font-size:16px;font-weight:600;letter-spacing:.01em}',
      '.ava-head .ava-sub{color:#9aa0ae;font-size:11px}',
      '#ava-stage-wrap{position:relative;width:100%;aspect-ratio:' + p.width + '/' + p.height + ';background:#000;border-radius:10px;overflow:hidden;border:1px solid #2a2d39;touch-action:none}',
      '#ava-stage{display:block;width:100%;height:100%}',
      '#ava-components{position:absolute;inset:0;overflow:hidden;pointer-events:none}',
      '.ava-comp{position:absolute;pointer-events:auto;display:flex;align-items:center;justify-content:center}',
      '.ava-btn{width:100%;height:100%;border:0;border-radius:6px;background:#3e9fe8;color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer}',
      '.ava-btn:hover{filter:brightness(1.08)}',
      '.ava-slider{width:100%;cursor:pointer}',
      '.ava-comp-label{position:absolute;left:0;right:0;bottom:100%;font-size:11px;color:#d8dbe6;text-shadow:0 1px 2px #000;text-align:center;pointer-events:none}',
      '.ava-drag{width:100%;height:100%;border-radius:8px;background:rgba(62,159,232,.82);border:1px solid rgba(255,255,255,.45);color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;cursor:grab;user-select:none;touch-action:none;box-shadow:0 4px 14px rgba(0,0,0,.3)}',
      '.ava-drag:active{cursor:grabbing}',
      '#ava-preloader{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;color:#3e9fe8}',
      '.ava-pre-inner{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-width:42%;padding:18px;border-radius:12px;background:rgba(13,13,15,.55);backdrop-filter:blur(2px)}',
      '.ava-pre-bar-track{width:220px;max-width:72vw;height:8px;border-radius:99px;background:rgba(255,255,255,.16);overflow:hidden}',
      '.ava-pre-bar-fill{height:100%;width:0;border-radius:99px;background:var(--pre-color,#3e9fe8);transition:width .08s linear}',
      '.ava-pre-spin{width:38px;height:38px;border-radius:50%;border:4px solid rgba(255,255,255,.18);border-top-color:var(--pre-color,#3e9fe8);animation:avaSpin .8s linear infinite}',
      '@keyframes avaSpin{to{transform:rotate(360deg)}}',
      '.ava-pre-dots{display:flex;gap:8px}',
      '.ava-pre-dots span{width:10px;height:10px;border-radius:50%;background:var(--pre-color,#3e9fe8);animation:avaDot 1s ease-in-out infinite}',
      '.ava-pre-dots span:nth-child(2){animation-delay:.15s}',
      '.ava-pre-dots span:nth-child(3){animation-delay:.3s}',
      '@keyframes avaDot{0%,80%,100%{opacity:.25;transform:scale(.8)}40%{opacity:1;transform:scale(1.1)}}',
      '.ava-pre-label{font-size:13px;letter-spacing:.02em;text-align:center;max-width:78vw}',
      '.ava-pre-pct{font-size:11px;opacity:.8}',
      '.ava-controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px}',
      '.ava-controls button,.ava-controls select{padding:7px 11px;border-radius:6px;border:1px solid #363a48;background:#222531;color:#f0f0f5;font:13px system-ui,sans-serif;cursor:pointer}',
      '.ava-controls button:hover,.ava-controls select:hover{background:#2d3140}',
      '.ava-frame-wrap{display:flex;align-items:center;gap:8px;flex:1;min-width:180px}',
      '#ava-frame{flex:1}',
      '#ava-frame-label{font-size:11px;color:#9aa0ae;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px}',
      '#ava-status{margin-top:8px;font-size:11px;color:#9aa0ae;min-height:16px;white-space:pre-wrap;word-break:break-word}'
    ].join('\n');
    var body = [
      '<div id="ava-interactive" data-ready="false">',
      '  <div class="ava-head"><h1>' + title + '</h1><span class="ava-sub">Interactive HTML5 bundle</span></div>',
      '  <div id="ava-stage-wrap">',
      '    <canvas id="ava-stage" width="' + p.width + '" height="' + p.height + '"></canvas>',
      '    <div id="ava-components"></div>',
      '    <div id="ava-preloader" class="ava-pre" role="status" aria-live="polite"></div>',
      '  </div>',
      '  <div class="ava-controls">',
      '    <button id="ava-play" type="button">Play</button>',
      '    <button id="ava-stop" type="button">Stop</button>',
      '    <select id="ava-scene" aria-label="Scene"></select>',
      '    <div class="ava-frame-wrap"><input id="ava-frame" type="range" min="0" max="0" value="0" aria-label="Frame"><span id="ava-frame-label"></span></div>',
      '  </div>',
      '  <div id="ava-status"></div>',
      '  <audio id="ava-audio" preload="auto"></audio>',
      '</div>'
    ].join('\n');
    return '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="generator" content="AvaInteractiveExport/' + VERSION + '">\n<title>' + title + ' - Interactive</title>\n<style>\n' + styles + '\n</style>\n</head>\n<body>\n' + body + '\n<script>\n' + runtimeJs + '\n<\/script>\n</body>\n</html>\n';
  }

  root.AvaInteractiveExport = {
    VERSION: VERSION,
    buildInteractiveHTML: buildInteractiveHTML,
    sanitizeInteractiveProject: sanitizeInteractiveProject,
    sanitizeAssets: sanitizeAssets,
    interactiveRuntimeFactory: interactiveRuntimeFactory
  };
})(typeof window !== 'undefined' ? window : global);
