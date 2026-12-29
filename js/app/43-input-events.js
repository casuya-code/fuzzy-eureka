/* Queue 47 pass 2: Input Events editor UI.
   Motion > Input Events card maps pointer/click and keyboard triggers to
   whitelisted runtime actions. Trigger definitions are sanitized by
   AvaRuntimePlayer (no scripts/eval), stored per scene in scene.inputs, are
   undoable via workspace history, and can be previewed through the runtime
   API. */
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
  var POINTER_EVENTS = ['click', 'dblclick', 'pointerdown', 'pointerup', 'pointermove', 'pointerenter', 'pointerleave', 'contextmenu'];
  var KEY_EVENTS = ['keydown', 'keyup'];

  var preview = { player: null, api: null, sceneIdx: -1, signature: '', lastEvent: '', log: [], events: [] };
  var editingId = '';

  function say(msg) { try { if (typeof flash === 'function') flash(msg); } catch (_) { } }
  function currentScene() {
    try { if (typeof SC !== 'undefined' && Array.isArray(SC) && SC[si]) return SC[si]; } catch (_) { }
    return null;
  }
  function sceneIdxNow() { try { return (typeof si !== 'undefined') ? Math.round(+si) || 0 : 0; } catch (_) { return 0; } }
  function sceneAt(idx) {
    try { return (typeof SC !== 'undefined' && Array.isArray(SC)) ? SC[Math.round(+idx) || 0] || null : null; } catch (_) { return null; }
  }
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (_) { return v; } }
  function rawTriggers(scene) { return (scene && Array.isArray(scene.inputs)) ? scene.inputs : []; }
  function cleanTriggers(raw) {
    var r = RP();
    if (r && typeof r.sanitizeInputTriggers === 'function') return r.sanitizeInputTriggers(raw);
    return Array.isArray(raw) ? raw.filter(function (t) { return t && typeof t === 'object'; }) : [];
  }
  function validateTrigger(raw) {
    var r = RP();
    if (r && typeof r.validateInputTrigger === 'function') return r.validateInputTrigger(raw);
    if (!raw || typeof raw !== 'object') return { ok: false, error: 'Input trigger must be a JSON object' };
    return { ok: true, trigger: clone(raw) };
  }
  function normalizeKey(raw) {
    var r = RP();
    if (r && typeof r.normalizeKeyName === 'function') return r.normalizeKeyName(raw);
    return String(raw == null ? '' : raw).trim().toLowerCase();
  }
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
  function blankId() { return 'inp_' + Math.random().toString(36).slice(2, 7); }

  /* ---------------- CRUD ---------------- */
  function getTriggers(sceneIdx) {
    var sc = sceneIdx == null ? currentScene() : sceneAt(sceneIdx);
    return clone(rawTriggers(sc)) || [];
  }
  function findIndexById(sc, id) {
    var list = rawTriggers(sc);
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return i;
    return -1;
  }
  function addTrigger(raw) {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var v = validateTrigger(raw);
    if (!v.ok) return { ok: false, error: v.error || 'Invalid trigger' };
    if (findIndexById(sc, v.trigger.id) >= 0) return { ok: false, error: 'Trigger id already exists: ' + v.trigger.id };
    var before = beginEdit();
    if (!Array.isArray(sc.inputs)) sc.inputs = [];
    sc.inputs.push(v.trigger);
    commitEdit(before, 'Add input trigger');
    afterEdit();
    return { ok: true, trigger: clone(v.trigger), index: sc.inputs.length - 1 };
  }
  function updateTrigger(id, raw) {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var list = rawTriggers(sc);
    var idx = findIndexById(sc, id);
    if (idx < 0) return { ok: false, error: 'Trigger not found: ' + id };
    var source = Object.assign({}, raw);
    if (source.id == null || source.id === '') source.id = id;
    var v = validateTrigger(source);
    if (!v.ok) return { ok: false, error: v.error || 'Invalid trigger' };
    if (v.trigger.id !== id && findIndexById(sc, v.trigger.id) >= 0) return { ok: false, error: 'Trigger id already exists: ' + v.trigger.id };
    var before = beginEdit();
    sc.inputs = Array.isArray(sc.inputs) ? sc.inputs : list;
    sc.inputs[idx] = v.trigger;
    commitEdit(before, 'Update input trigger');
    afterEdit();
    return { ok: true, trigger: clone(v.trigger), index: idx };
  }
  function saveTrigger(raw, id) {
    var targetId = id || (raw && raw.id);
    if (targetId && findIndexById(currentScene(), targetId) >= 0) return updateTrigger(targetId, raw);
    return addTrigger(raw);
  }
  function removeTrigger(id) {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var idx = findIndexById(sc, id);
    if (idx < 0) return { ok: false, error: 'Trigger not found: ' + id };
    var before = beginEdit();
    var removed = sc.inputs.splice(idx, 1)[0];
    if (!sc.inputs.length) delete sc.inputs;
    commitEdit(before, 'Remove input trigger');
    afterEdit();
    return { ok: true, removed: clone(removed), index: idx };
  }
  function clearTriggers() {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var list = rawTriggers(sc);
    if (!list.length) return { ok: true, removed: 0 };
    var before = beginEdit();
    delete sc.inputs;
    commitEdit(before, 'Clear input triggers');
    afterEdit();
    return { ok: true, removed: list.length };
  }
  function validateTriggers(sceneIdx) {
    var sc = sceneIdx == null ? currentScene() : sceneAt(sceneIdx);
    var list = rawTriggers(sc);
    var errors = [], seen = Object.create(null);
    list.forEach(function (t, i) {
      var v = validateTrigger(t);
      if (!v.ok) { errors.push({ index: i, id: (t && t.id) || '', error: v.error || 'Invalid trigger' }); return; }
      if (seen[v.trigger.id]) errors.push({ index: i, id: v.trigger.id, error: 'Duplicate trigger id: ' + v.trigger.id });
      seen[v.trigger.id] = true;
    });
    return { ok: errors.length === 0, total: list.length, invalid: errors.length, errors: errors, scene: sceneIdx == null ? sceneIdxNow() : Math.round(+sceneIdx) };
  }
  function sanitizeTriggers(sceneIdx) {
    var sc = sceneIdx == null ? currentScene() : sceneAt(sceneIdx);
    if (!sc) return { ok: false, error: 'No scene', removed: 0 };
    var raw = rawTriggers(sc);
    var clean = cleanTriggers(raw);
    var removed = raw.length - clean.length;
    if (!removed) return { ok: true, removed: 0, changed: false };
    var before = beginEdit();
    if (clean.length) sc.inputs = clean; else delete sc.inputs;
    commitEdit(before, 'Clean invalid input triggers');
    afterEdit();
    return { ok: true, removed: removed, changed: true, triggers: clone(clean) };
  }

  /* ---------------- Live preview ---------------- */
  function liveProjectSnapshot() {
    var scenes = [];
    try {
      if (typeof SC !== 'undefined' && Array.isArray(SC)) {
        scenes = SC.map(function (s, idx) {
          var sc = { n: (s && s.n) || ('Scene ' + (idx + 1)), fps: (s && s.fps) || 12, frames: [], inputs: cleanTriggers(s && s.inputs) };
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
    return { library: [], scenes: scenes, preloader: (window.__getPreloaderSetting ? window.__getPreloaderSetting() : null) };
  }
  function previewSignature(idx) {
    var sc = sceneAt(idx);
    try { return JSON.stringify(rawTriggers(sc)); } catch (_) { return ''; }
  }
  function ensurePreviewPlayer() {
    var r = RP();
    if (!r || typeof r.createPlayer !== 'function') return null;
    var idx = sceneIdxNow();
    var sig = previewSignature(idx);
    if (preview.player && (preview.sceneIdx !== idx || preview.signature !== sig)) resetPreview('Inputs changed - preview reset');
    if (!preview.player) {
      preview.player = r.createPlayer(liveProjectSnapshot(), { sceneIdx: idx, loop: false });
      preview.api = (typeof r.createRuntimeAPI === 'function')
        ? r.createRuntimeAPI(preview.player.runtime, preview.player.timeline, { preloader: (window.__getPreloaderSetting ? window.__getPreloaderSetting() : null) })
        : null;
      window.AvaInputPreviewAPI = preview.api;
      preview.sceneIdx = idx;
      preview.signature = sig;
      preview.lastEvent = '';
      preview.log = [];
      preview.events = [];
      if (preview.api && typeof preview.api.on === 'function') {
        preview.api.on('input', function (ev) {
          preview.lastEvent = 'input ' + (ev.kind || '') + ' ' + (ev.event || '') + (ev.key ? ' [' + ev.key + ']' : '') + (ev.target ? ' @' + ev.target : '') + ' -> ' + (ev.success ? 'ok' : 'error');
        });
      }
    }
    return preview.player;
  }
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
    if (window.AvaInputPreviewAPI) { try { delete window.AvaInputPreviewAPI; } catch (_) { window.AvaInputPreviewAPI = null; } }
    preview.sceneIdx = -1;
    preview.signature = '';
    preview.lastEvent = msg || '';
    preview.log = [];
    preview.events = [];
    renderPreviewOut();
    return { ok: true };
  }
  function logPreview(msg) {
    preview.lastEvent = msg;
    preview.log.push({ ts: Date.now(), msg: msg });
    if (preview.log.length > 12) preview.log.shift();
  }
  function triggerSummary(t) {
    if (!t) return '';
    var bits = [(t.kind || 'pointer'), (t.event || '')];
    if (t.kind === 'key') bits.push('key=' + (t.key || ''));
    if (t.kind === 'pointer') bits.push('target=' + (t.target || 'stage'));
    bits.push('-> ' + actionSummary(t.action));
    if (t.enabled === false) bits.push('(disabled)');
    return bits.join(' ');
  }
  function actionSummary(a) {
    if (!a) return 'no action';
    var t = a.type || '';
    var s = ACTION_LABELS[t] || t;
    if (a.target != null) s += ' -> ' + a.target;
    if (a.symbolId != null) s += ' -> ' + a.symbolId + ':' + (a.state || '');
    if (a.name != null) s += ' -> ' + a.name + '=' + JSON.stringify(a.value);
    return s;
  }
  function renderPreviewOut() {
    var out = $('inpPreviewOut');
    if (!out) return;
    var sc = currentScene();
    var list = rawTriggers(sc);
    if (!preview.player) {
      out.textContent = 'Preview idle \u00B7 ' + list.length + ' trigger' + (list.length === 1 ? '' : 's') + ' on ' + ((sc && sc.n) || 'scene') + (preview.lastEvent ? ' \u00B7 ' + preview.lastEvent : '');
      out.dataset.state = 'idle';
      return;
    }
    var snap = preview.player.snapshot();
    var vars = snap.variables || {};
    var vk = Object.keys(vars);
    var vtxt = vk.length ? vk.map(function (k) { return k + '=' + JSON.stringify(vars[k]); }).join(', ') : '(none)';
    var recent = (snap.inputLog || []).slice(-4).map(function (e) {
      return (e.kind || '') + ':' + (e.event || '') + (e.key ? '[' + e.key + ']' : '') + (e.success ? '' : '!');
    }).join(' ');
    out.textContent = 'Runtime frame ' + ((snap.currentFrame || 0) + 1) + '/' + snap.frameCount +
      ' \u00B7 vars: ' + vtxt + ' \u00B7 triggers: ' + (snap.inputs || []).length +
      (recent ? ' \u00B7 log: ' + recent : '') + (preview.lastEvent ? ' \u00B7 last: ' + preview.lastEvent : '');
    out.dataset.state = 'ready';
  }
  function previewPointer(eventName, target) {
    var player = ensurePreviewPlayer();
    if (!player || !preview.api) return { ok: false, error: 'Runtime player unavailable' };
    var ev = String(eventName || 'click').trim().toLowerCase();
    var tgt = String(target == null ? 'stage' : target).trim() || 'stage';
    var r = preview.api.triggerInput({ kind: 'pointer', event: ev, target: tgt });
    var handled = !!(r && r.handled);
    var ok = handled && !!(r.result && r.result.success);
    logPreview('pointer ' + ev + ' @' + tgt + ' -> ' + (handled ? (ok ? 'handled' : 'action error') : 'no matching trigger'));
    renderPreviewOut();
    return { ok: ok || handled, handled: handled, event: (r && r.event) || { kind: 'pointer', event: ev, target: tgt }, result: (r && r.result) || null };
  }
  function previewKey(keyName, eventName) {
    var player = ensurePreviewPlayer();
    if (!player || !preview.api) return { ok: false, error: 'Runtime player unavailable' };
    var combo = normalizeKey(keyName);
    if (!combo) return { ok: false, error: 'Enter a valid key or combo (e.g. space, enter, ctrl+k)' };
    var ev = String(eventName || 'keydown').trim().toLowerCase() === 'keyup' ? 'keyup' : 'keydown';
    var r = preview.api.triggerInput({ kind: 'key', event: ev, key: combo });
    var handled = !!(r && r.handled);
    var ok = handled && !!(r.result && r.result.success);
    logPreview('key ' + ev + ' [' + combo + '] -> ' + (handled ? (ok ? 'handled' : 'action error') : 'no matching trigger'));
    renderPreviewOut();
    return { ok: ok || handled, handled: handled, event: (r && r.event) || { kind: 'key', event: ev, key: combo }, result: (r && r.result) || null };
  }
  function previewDispatch(spec) {
    spec = spec && typeof spec === 'object' ? spec : {};
    if (String(spec.kind || '').toLowerCase() === 'key') return previewKey(spec.key != null ? spec.key : spec.combo, spec.event);
    return previewPointer(spec.event || 'click', spec.target || 'stage');
  }

  /* ---------------- Form + UI ---------------- */
  function pointerEventOptions() {
    return POINTER_EVENTS.map(function (e) { return '<option value="' + e + '">' + e + '</option>'; }).join('');
  }
  function keyEventOptions() {
    return KEY_EVENTS.map(function (e) { return '<option value="' + e + '">' + e + '</option>'; }).join('');
  }
  function syncKindFields() {
    var kind = $('inpKind') ? $('inpKind').value : 'pointer';
    var evSel = $('inpEvent');
    if (evSel) {
      var want = kind === 'key' ? keyEventOptions() : pointerEventOptions();
      if (evSel.dataset.kind !== kind) {
        var prev = evSel.value;
        evSel.innerHTML = want;
        evSel.dataset.kind = kind;
        if (prev && Array.prototype.some.call(evSel.options, function (o) { return o.value === prev; })) evSel.value = prev;
        else evSel.value = kind === 'key' ? 'keydown' : 'click';
      }
    }
    var set = function (id, on) { var el = $(id); if (el) el.style.display = on ? '' : 'none'; };
    set('inpTargetWrap', kind === 'pointer');
    set('inpKeyWrap', kind === 'key');
  }
  function syncActionParams() {
    var sel = $('inpActionType');
    var type = sel ? sel.value : '';
    var isTarget = GOTO_TYPES.indexOf(type) >= 0 || LABEL_TYPES.indexOf(type) >= 0;
    var isSym = type === 'setsymbolstate' || type === 'symbolstate';
    var isVar = type === 'setvariable' || type === 'setvar';
    var set = function (id, on) { var el = $(id); if (el) el.style.display = on ? '' : 'none'; };
    set('inpActionTargetWrap', isTarget);
    set('inpActionSymWrap', isSym);
    set('inpActionVarWrap', isVar);
    var tl = $('inpActionTargetLabel');
    if (tl) tl.textContent = LABEL_TYPES.indexOf(type) >= 0 ? 'Label' : 'Frame # or label';
  }
  function parseLooseValue(txt) {
    var t = String(txt == null ? '' : txt).trim();
    if (t === '') return '';
    try { return JSON.parse(t); } catch (_) { return String(txt); }
  }
  function buildActionFromForm() {
    var sel = $('inpActionType');
    var type = sel ? sel.value : '';
    if (!type) return { ok: false, error: 'Choose a whitelisted action' };
    var raw = { type: type };
    if (GOTO_TYPES.indexOf(type) >= 0 || LABEL_TYPES.indexOf(type) >= 0) {
      var tv = $('inpActionTarget') ? $('inpActionTarget').value.trim() : '';
      if (!tv) return { ok: false, error: 'Enter an action target frame or label' };
      if (GOTO_TYPES.indexOf(type) >= 0 && /^-?\d+$/.test(tv)) {
        var n = parseInt(tv, 10);
        if (n < 0) return { ok: false, error: 'Action frame target must be 0 or greater' };
        raw.target = n;
      } else raw.target = tv;
    } else if (type === 'setsymbolstate' || type === 'symbolstate') {
      var sid = $('inpActionSymbol') ? $('inpActionSymbol').value.trim() : '';
      if (!sid) return { ok: false, error: 'Enter a symbol id for the action' };
      raw.symbolId = sid;
      raw.state = $('inpActionState') ? $('inpActionState').value : 'idle';
      var frv = $('inpActionSymFrame') ? $('inpActionSymFrame').value.trim() : '';
      if (frv !== '') {
        if (!/^\d+$/.test(frv)) return { ok: false, error: 'Action symbol frame must be a whole number' };
        raw.frame = parseInt(frv, 10);
      }
    } else if (type === 'setvariable' || type === 'setvar') {
      var nm = $('inpActionVarName') ? $('inpActionVarName').value.trim() : '';
      if (!nm) return { ok: false, error: 'Enter a variable name for the action' };
      raw.name = nm;
      var vt = $('inpActionVarValue') ? $('inpActionVarValue').value.trim() : '';
      raw.value = vt === '' ? '' : parseLooseValue(vt);
    }
    return { ok: true, action: raw };
  }
  function fillActionForm(a) {
    var sel = $('inpActionType');
    if (!sel) return;
    if (!a || typeof a !== 'object') { sel.value = 'play'; syncActionParams(); return; }
    sel.value = a.type || '';
    if (sel.value !== (a.type || '')) sel.value = 'play';
    if ($('inpActionTarget')) $('inpActionTarget').value = a.target != null ? String(a.target) : '';
    if ($('inpActionSymbol')) $('inpActionSymbol').value = a.symbolId || '';
    if ($('inpActionState')) $('inpActionState').value = a.state || 'idle';
    if ($('inpActionSymFrame')) $('inpActionSymFrame').value = a.frame != null ? String(a.frame) : '';
    if ($('inpActionVarName')) $('inpActionVarName').value = a.name || '';
    if ($('inpActionVarValue')) $('inpActionVarValue').value = a.value === undefined ? '' : (typeof a.value === 'string' ? a.value : JSON.stringify(a.value));
    syncActionParams();
  }
  function readForm() {
    var kind = $('inpKind') ? $('inpKind').value : 'pointer';
    var raw = {
      kind: kind,
      event: $('inpEvent') ? $('inpEvent').value : (kind === 'key' ? 'keydown' : 'click'),
      enabled: $('inpEnabled') ? !!$('inpEnabled').checked : true,
      target: $('inpTarget') ? $('inpTarget').value.trim() : 'stage'
    };
    var idv = $('inpId') ? $('inpId').value.trim() : '';
    if (idv) raw.id = idv; else if (editingId) raw.id = editingId;
    if (kind === 'key') raw.key = $('inpKey') ? $('inpKey').value.trim() : '';
    var act = buildActionFromForm();
    if (!act.ok) return act;
    raw.action = act.action;
    return { ok: true, trigger: raw };
  }
  function fillForm(t) {
    if (!t) { resetForm(); return; }
    editingId = t.id || '';
    if ($('inpId')) $('inpId').value = t.id || '';
    if ($('inpKind')) $('inpKind').value = t.kind === 'key' ? 'key' : 'pointer';
    syncKindFields();
    if ($('inpEvent')) $('inpEvent').value = t.event || (t.kind === 'key' ? 'keydown' : 'click');
    if ($('inpTarget')) $('inpTarget').value = t.target || 'stage';
    if ($('inpKey')) $('inpKey').value = t.key || '';
    if ($('inpEnabled')) $('inpEnabled').checked = t.enabled !== false;
    fillActionForm(t.action || null);
    syncKindFields();
  }
  function resetForm() {
    editingId = '';
    if ($('inpId')) $('inpId').value = '';
    if ($('inpKind')) $('inpKind').value = 'pointer';
    if ($('inpEvent')) { $('inpEvent').dataset.kind = ''; }
    syncKindFields();
    if ($('inpEvent')) $('inpEvent').value = 'click';
    if ($('inpTarget')) $('inpTarget').value = 'stage';
    if ($('inpKey')) $('inpKey').value = '';
    if ($('inpEnabled')) $('inpEnabled').checked = true;
    if ($('inpActionTarget')) $('inpActionTarget').value = '';
    if ($('inpActionSymbol')) $('inpActionSymbol').value = '';
    if ($('inpActionState')) $('inpActionState').value = 'idle';
    if ($('inpActionSymFrame')) $('inpActionSymFrame').value = '';
    if ($('inpActionVarName')) $('inpActionVarName').value = '';
    if ($('inpActionVarValue')) $('inpActionVarValue').value = '';
    fillActionForm({ type: 'play' });
    syncKindFields();
    if ($('inpSave')) $('inpSave').textContent = 'Add trigger';
  }
  function renderList() {
    var list = $('inpList');
    if (!list) return;
    list.innerHTML = '';
    var raw = rawTriggers(currentScene());
    if (!raw.length) {
      var empty = document.createElement('div');
      empty.style.cssText = 'font-size:11px;color:var(--mu);padding:2px 0';
      empty.textContent = 'No input triggers on this scene.';
      list.appendChild(empty);
      return;
    }
    raw.forEach(function (t, idx) {
      var v = validateTrigger(t);
      var row = document.createElement('div');
      row.className = 'inpRow' + (v.ok ? '' : ' inpRowInvalid');
      row.dataset.inpId = (t && t.id) || '';
      row.dataset.index = String(idx);
      row.style.cssText = 'display:flex;align-items:center;gap:4px;margin:2px 0;padding:3px 4px;border:1px solid ' + (v.ok ? 'var(--line)' : '#a33') + ';border-radius:5px;background:var(--panel2)';
      var txt = document.createElement('span');
      txt.style.cssText = 'flex:1;min-width:0;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' + (v.ok ? '' : ';color:#ffb4a8');
      txt.textContent = (idx + 1) + '. ' + (v.ok ? triggerSummary(v.trigger) : ('Invalid: ' + (v.error || 'invalid trigger') + ' (' + ((t && t.id) || '?') + ')'));
      txt.title = v.ok ? JSON.stringify(v.trigger) : (v.error || 'Invalid trigger');
      row.appendChild(txt);
      var mk = function (label, act, title) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = label; b.title = title || label;
        b.dataset.inpAct = act; b.dataset.inpId = (t && t.id) || '';
        b.style.cssText = 'padding:1px 5px;font-size:10px;flex:0 0 auto';
        row.appendChild(b);
      };
      mk('Edit', 'edit', 'Load this trigger into the form');
      mk('\u2715', 'remove', 'Remove this trigger');
      list.appendChild(row);
    });
  }
  function refresh() {
    if (!$('inpKind')) return;
    syncKindFields();
    syncActionParams();
    renderList();
    if (preview.player) {
      var idx = sceneIdxNow();
      if (preview.sceneIdx !== idx || preview.signature !== previewSignature(idx)) resetPreview('Scene/inputs changed - preview reset');
      else renderPreviewOut();
    } else renderPreviewOut();
  }

  /* ---------------- Event handlers ---------------- */
  function onSaveClick() {
    var read = readForm();
    if (!read.ok) { setStatus('inpStatus', read.error, true); return; }
    var raw = read.trigger;
    var sc = currentScene();
    var exists = !!(editingId && sc && findIndexById(sc, editingId) >= 0);
    var res = exists ? updateTrigger(editingId, raw) : addTrigger(raw);
    if (!res.ok) { setStatus('inpStatus', 'Rejected: ' + (res.error || 'invalid trigger'), true); return; }
    editingId = '';
    if ($('inpSave')) $('inpSave').textContent = 'Add trigger';
    setStatus('inpStatus', (exists ? 'Updated ' : 'Added ') + res.trigger.kind + ' ' + res.trigger.event + ' trigger "' + res.trigger.id + '" -> ' + actionSummary(res.trigger.action), false);
    say((exists ? 'Updated ' : 'Added ') + ' input trigger ' + res.trigger.id);
    fillForm(null);
  }
  function onListClick(ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('button[data-inp-act]') : null;
    if (!b) return;
    var id = b.dataset.inpId;
    var act = b.dataset.inpAct;
    if (act === 'edit') {
      var list = getTriggers();
      var found = null;
      list.forEach(function (t) { if (t && t.id === id) found = t; });
      if (found) {
        fillForm(found);
        if ($('inpSave')) $('inpSave').textContent = 'Update trigger';
        setStatus('inpStatus', 'Editing trigger "' + id + '"', false);
      }
      return;
    }
    if (act === 'remove') {
      var res = removeTrigger(id);
      setStatus('inpStatus', res.ok ? ('Removed trigger "' + id + '"') : (res.error || 'Remove failed'), !res.ok);
    }
  }
  function bindUI() {
    if (!$('inpKind')) return;
    var actSel = $('inpActionType');
    if (actSel && !actSel.dataset.boundInputs) {
      actSel.dataset.boundInputs = '1';
      var r = RP();
      var types = (r && Array.isArray(r.ACTION_TYPES)) ? r.ACTION_TYPES : Object.keys(ACTION_LABELS);
      actSel.innerHTML = '';
      types.forEach(function (t) {
        var o = document.createElement('option');
        o.value = t;
        o.textContent = (ACTION_LABELS[t] || t) + ' (' + t + ')';
        actSel.appendChild(o);
      });
      actSel.value = 'play';
      actSel.addEventListener('change', syncActionParams);
    }
    var kindSel = $('inpKind');
    if (kindSel) {
      kindSel.innerHTML = '<option value="pointer">Pointer / click</option><option value="key">Keyboard</option>';
    }
    var bind = function (id, evName, fn) {
      var el = $(id);
      var key = 'boundInp' + evName;
      if (!el || el.dataset[key] === '1') return;
      el.dataset[key] = '1';
      el.addEventListener(evName, fn);
    };
    bind('inpKind', 'change', function () { syncKindFields(); });
    bind('inpSave', 'click', onSaveClick);
    bind('inpResetForm', 'click', function () { resetForm(); setStatus('inpStatus', 'Form cleared', false); });
    bind('inpList', 'click', onListClick);
    bind('inpClean', 'click', function () {
      var res = sanitizeTriggers();
      setStatus('inpStatus', res.ok ? (res.removed ? ('Removed ' + res.removed + ' invalid trigger' + (res.removed === 1 ? '' : 's')) : 'No invalid triggers to remove') : (res.error || 'Clean failed'), !res.ok);
    });
    bind('inpValidate', 'click', function () {
      var res = validateTriggers();
      setStatus('inpStatus', res.ok ? ('Triggers: ' + res.total + ' checked, 0 invalid') : ('Triggers: ' + res.total + ' checked, ' + res.invalid + ' invalid \u00B7 ' + res.errors.map(function (e) { return (e.id || ('#' + (e.index + 1))) + ': ' + e.error; }).join('; ')), !res.ok);
    });
    bind('inpPreviewPointer', 'click', function () {
      var evName = $('inpPreviewEvent') ? $('inpPreviewEvent').value : 'click';
      var tgt = $('inpPreviewTarget') ? $('inpPreviewTarget').value.trim() : 'stage';
      var res = previewPointer(evName, tgt || 'stage');
      if (res.error) setStatus('inpStatus', res.error, true);
    });
    bind('inpPreviewKeyBtn', 'click', function () {
      var keyv = $('inpPreviewKey') ? $('inpPreviewKey').value : '';
      var evName = $('inpPreviewKeyEvent') ? $('inpPreviewKeyEvent').value : 'keydown';
      var res = previewKey(keyv, evName);
      if (res.error) setStatus('inpStatus', res.error, true);
    });
    bind('inpPreviewReset', 'click', function () { resetPreview('Preview reset'); setStatus('inpStatus', 'Input preview reset', false); });
  }
  function installTimelineHook() {
    if (typeof window.__timelineAfterBuild === 'function' && !window.__timelineAfterBuild.__inpWrapped) {
      var orig = window.__timelineAfterBuild;
      var wrapped = function () {
        var res = orig.apply(this, arguments);
        try { refresh(); } catch (_) { }
        return res;
      };
      wrapped.__inpWrapped = true;
      window.__timelineAfterBuild = wrapped;
    }
  }
  function init() {
    if (!$('inpKind')) return;
    bindUI();
    if ($('inpPreviewEvent')) $('inpPreviewEvent').innerHTML = pointerEventOptions();
    if ($('inpPreviewKeyEvent')) $('inpPreviewKeyEvent').innerHTML = keyEventOptions();
    if (!editingId && $('inpSave')) $('inpSave').textContent = 'Add trigger';
    syncKindFields();
    syncActionParams();
    installTimelineHook();
    refresh();
  }

  var api = {
    version: 1,
    refresh: refresh,
    getTriggers: getTriggers,
    addTrigger: addTrigger,
    updateTrigger: updateTrigger,
    saveTrigger: saveTrigger,
    removeTrigger: removeTrigger,
    clearTriggers: clearTriggers,
    validateTriggers: validateTriggers,
    sanitizeTriggers: sanitizeTriggers,
    readForm: readForm,
    fillForm: fillForm,
    resetForm: resetForm,
    previewPointer: previewPointer,
    previewKey: previewKey,
    previewDispatch: previewDispatch,
    previewReset: resetPreview,
    previewState: previewState,
    getRuntimeAPI: function () { ensurePreviewPlayer(); return preview.api; },
    liveProjectSnapshot: liveProjectSnapshot,
    runtimeApiHelp: function () { var r = RP(); return (r && Array.isArray(r.RUNTIME_API_DOC)) ? clone(r.RUNTIME_API_DOC) : []; }
  };
  window.__inputEventsUI = api;
  window.__inputsUI = api;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('load', function () { setTimeout(init, 0); });
})();
