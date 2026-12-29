/* Queue 44 pass 2: Runtime Action Editor UI.
   Declarative, safe frame-action authoring (no arbitrary scripts/eval), frame
   label binding, validation, and an in-editor playback preview driven by
   AvaRuntimePlayer.createPlayer. Loaded after the runtime player and timeline
   modules so it can refresh on timeline rebuild and drive the editor preview. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var $ = function (id) { return document.getElementById(id); };
  var RP = function () { return window.AvaRuntimePlayer || null; };
  var GOTO_TYPES = ['goto', 'gotoframe', 'gotoandplay', 'gotoandstop'];
  var LABEL_TYPES = ['label', 'gotolabel'];
  var ACTION_LABELS = {
    play: 'Play', stop: 'Stop', pause: 'Pause',
    goto: 'Go to frame / label', gotoframe: 'Go to frame', gotoandplay: 'Go to and play', gotoandstop: 'Go to and stop',
    label: 'Label jump (goto label)', gotolabel: 'Go to label',
    nextframe: 'Next frame', prevframe: 'Previous frame',
    setsymbolstate: 'Set symbol state', symbolstate: 'Symbol state (alias)',
    setvariable: 'Set variable', setvar: 'Set variable (alias)'
  };

  var preview = {
    player: null,
    raf: 0,
    running: false,
    lastTs: 0,
    drive: true,
    sceneIdx: 0,
    framesRef: null,
    lastEvents: []
  };

  function say(msg) {
    try { if (typeof flash === 'function') flash(msg); } catch (_) { }
  }
  function currentScene() {
    try {
      if (typeof SC !== 'undefined' && Array.isArray(SC) && SC[si]) return SC[si];
    } catch (_) { }
    return null;
  }
  function currentFrame() {
    try {
      if (typeof frames !== 'undefined' && Array.isArray(frames)) return frames[cur.f] || null;
    } catch (_) { }
    return null;
  }
  function sceneFrames(scene) {
    try {
      if (scene && scene === currentScene() && typeof frames !== 'undefined' && Array.isArray(frames)) return frames;
      if (scene && Array.isArray(scene.frames)) return scene.frames;
    } catch (_) { }
    return [];
  }
  function setStatus(msg, err) {
    var el = $('actStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = err ? '#ffb4a8' : '#9fd3ff';
    el.dataset.state = err ? 'err' : 'ok';
  }
  function pushUndo(before, label) {
    try {
      if (before && typeof window.__wsCommit === 'function') window.__wsCommit(before, label);
    } catch (_) { }
  }
  function beginEdit() {
    try { return (typeof window.__wsBefore === 'function') ? window.__wsBefore() : null; } catch (_) { return null; }
  }
  function afterEdit() {
    try { if (typeof buildTL === 'function') buildTL(); } catch (_) { }
    try { if (typeof save === 'function') save(); } catch (_) { }
    refresh();
  }
  function invalidatePreview(msg) {
    stopPreviewLoop();
    if (preview.player) preview.player.stop();
    preview.player = null;
    preview.framesRef = null;
    preview.lastEvents = [];
    renderPreviewOutput(msg || 'Preview reset (actions edited)');
    updatePreviewButtons();
  }

  /* ---------------- Model helpers (exposed for tests + UI) ---------------- */
  function validateAction(raw) {
    var r = RP();
    if (!r || typeof r.validateAction !== 'function') return { ok: false, error: 'Runtime player model unavailable' };
    return r.validateAction(raw);
  }
  function getFrameActions(frameIdx) {
    var sc = currentScene();
    var frs = sceneFrames(sc);
    var fi = frameIdx == null ? ((typeof cur !== 'undefined' && cur) ? cur.f : 0) : Math.round(+frameIdx);
    var f = frs[fi];
    if (!f) return [];
    return Array.isArray(f.actions) ? f.actions : [];
  }
  function addAction(raw, frameIdx) {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var frs = sceneFrames(sc);
    var fi = frameIdx == null ? ((typeof cur !== 'undefined' && cur) ? cur.f : 0) : Math.round(+frameIdx);
    if (!frs[fi]) return { ok: false, error: 'Frame not found' };
    var r = RP();
    if (!r || typeof r.validateAction !== 'function') return { ok: false, error: 'Runtime player model unavailable' };
    var v = r.validateAction(raw);
    if (!v.ok) return { ok: false, error: v.error };
    invalidatePreview();
    var before = beginEdit();
    if (!Array.isArray(frs[fi].actions)) frs[fi].actions = [];
    frs[fi].actions.push(v.action);
    pushUndo(before, 'Add frame action (' + v.action.type + ')');
    afterEdit();
    return { ok: true, action: v.action, frame: fi, index: frs[fi].actions.length - 1 };
  }
  function removeAction(actionIdx, frameIdx) {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var frs = sceneFrames(sc);
    var fi = frameIdx == null ? ((typeof cur !== 'undefined' && cur) ? cur.f : 0) : Math.round(+frameIdx);
    var f = frs[fi];
    if (!f || !Array.isArray(f.actions)) return { ok: false, error: 'No actions on frame' };
    var ai = Math.round(+actionIdx);
    if (!(ai >= 0 && ai < f.actions.length)) return { ok: false, error: 'Action index out of range' };
    invalidatePreview();
    var before = beginEdit();
    var removed = f.actions.splice(ai, 1)[0];
    if (!f.actions.length) delete f.actions;
    pushUndo(before, 'Remove frame action');
    afterEdit();
    return { ok: true, removed: removed, frame: fi };
  }
  function moveAction(actionIdx, dir, frameIdx) {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var frs = sceneFrames(sc);
    var fi = frameIdx == null ? ((typeof cur !== 'undefined' && cur) ? cur.f : 0) : Math.round(+frameIdx);
    var f = frs[fi];
    if (!f || !Array.isArray(f.actions)) return { ok: false, error: 'No actions on frame' };
    var ai = Math.round(+actionIdx);
    var ni = ai + (dir < 0 ? -1 : 1);
    if (!(ai >= 0 && ai < f.actions.length) || !(ni >= 0 && ni < f.actions.length)) return { ok: false, error: 'Cannot move action' };
    invalidatePreview();
    var before = beginEdit();
    var tmp = f.actions[ai];
    f.actions[ai] = f.actions[ni];
    f.actions[ni] = tmp;
    pushUndo(before, 'Reorder frame action');
    afterEdit();
    return { ok: true, frame: fi, from: ai, to: ni };
  }
  function clearFrameActions(frameIdx) {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var frs = sceneFrames(sc);
    var fi = frameIdx == null ? ((typeof cur !== 'undefined' && cur) ? cur.f : 0) : Math.round(+frameIdx);
    var f = frs[fi];
    if (!f || !Array.isArray(f.actions) || !f.actions.length) return { ok: false, error: 'No actions to clear' };
    invalidatePreview();
    var before = beginEdit();
    var count = f.actions.length;
    delete f.actions;
    pushUndo(before, 'Clear frame actions');
    afterEdit();
    return { ok: true, frame: fi, removed: count };
  }
  function setFrameLabel(frameIdx, label) {
    var sc = currentScene();
    if (!sc) return { ok: false, error: 'No scene' };
    var frs = sceneFrames(sc);
    var fi = frameIdx == null ? ((typeof cur !== 'undefined' && cur) ? cur.f : 0) : Math.round(+frameIdx);
    var f = frs[fi];
    if (!f) return { ok: false, error: 'Frame not found' };
    var next = String(label == null ? '' : label).replace(/[\r\n]+/g, ' ').trim().slice(0, 24);
    var prev = f.label || '';
    if (next === prev) { return { ok: true, label: next, frame: fi, unchanged: true }; }
    invalidatePreview();
    var before = beginEdit();
    if (next) f.label = next; else delete f.label;
    // Keep the classic timeline label input in sync for the same frame.
    try {
      var fl = $('frLabel');
      if (fl && typeof cur !== 'undefined' && cur.f === fi) fl.value = next;
    } catch (_) { }
    pushUndo(before, next ? ('Set frame label: ' + next) : 'Clear frame label');
    afterEdit();
    return { ok: true, label: next, frame: fi };
  }
  function duplicateLabels() {
    var sc = currentScene();
    var frs = sceneFrames(sc);
    var seen = Object.create(null), dups = [];
    for (var i = 0; i < frs.length; i++) {
      var f = frs[i];
      if (!f || f.label == null) continue;
      var lbl = String(f.label).trim();
      if (!lbl) continue;
      if (seen[lbl] != null) dups.push({ label: lbl, first: seen[lbl], duplicate: i });
      else seen[lbl] = i;
    }
    return dups;
  }
  function validateScene(sceneIdx) {
    var r = RP();
    var scenes = (typeof SC !== 'undefined' && Array.isArray(SC)) ? SC : [];
    var siNow = (typeof si !== 'undefined') ? si : 0;
    var idx = sceneIdx == null ? siNow : Math.round(+sceneIdx);
    var sc = scenes[idx];
    if (!r || !sc) return { ok: false, checkedActions: 0, invalid: 1, errors: [{ error: 'Scene/runtime unavailable' }] };
    var frs = sceneFrames(sc);
    var checked = 0, errors = [], invalidFrames = [];
    for (var i = 0; i < frs.length; i++) {
      var f = frs[i];
      if (!f || !Array.isArray(f.actions) || !f.actions.length) continue;
      var v = r.validateActions(f.actions);
      checked += f.actions.length;
      if (!v.ok) {
        invalidFrames.push(i);
        v.errors.forEach(function (e) {
          errors.push({ scene: idx, frame: i, index: e.index, type: e.type, error: e.error });
        });
      }
    }
    var dups = (idx === siNow) ? duplicateLabels() : [];
    return { ok: errors.length === 0, scene: idx, checkedActions: checked, invalid: errors.length, invalidFrames: invalidFrames, errors: errors, duplicateLabels: dups };
  }
  function validateAllScenes() {
    var scenes = (typeof SC !== 'undefined' && Array.isArray(SC)) ? SC : [];
    var all = { ok: true, scenes: scenes.length, checkedActions: 0, invalid: 0, errors: [] };
    for (var i = 0; i < scenes.length; i++) {
      var r = validateScene(i);
      all.checkedActions += r.checkedActions;
      all.invalid += r.invalid;
      if (r.errors && r.errors.length) all.errors = all.errors.concat(r.errors);
      if (!r.ok) all.ok = false;
    }
    return all;
  }
  function sanitizeScene(sceneIdx) {
    var r = RP();
    var scenes = (typeof SC !== 'undefined' && Array.isArray(SC)) ? SC : [];
    var siNow = (typeof si !== 'undefined') ? si : 0;
    var idx = sceneIdx == null ? siNow : Math.round(+sceneIdx);
    var sc = scenes[idx];
    if (!r || !sc) return { ok: false, removed: 0, error: 'Scene/runtime unavailable' };
    var frs = sceneFrames(sc);
    var removed = 0, changed = false;
    var before = beginEdit();
    for (var i = 0; i < frs.length; i++) {
      var f = frs[i];
      if (!f || !Array.isArray(f.actions) || !f.actions.length) continue;
      var v = r.validateActions(f.actions);
      if (!v.ok) {
        removed += f.actions.length - v.actions.length;
        changed = true;
        if (v.actions.length) f.actions = v.actions; else delete f.actions;
      }
    }
    if (changed) {
      invalidatePreview();
      pushUndo(before, 'Remove invalid frame actions');
      afterEdit();
    } else if (before) {
      // nothing changed; drop no-op
    }
    return { ok: true, removed: removed, changed: changed, scene: idx };
  }

  /* ---------------- Preview player ---------------- */
  function liveProjectSnapshot() {
    var scenes = (typeof SC !== 'undefined' && Array.isArray(SC)) ? SC : [];
    var siNow = (typeof si !== 'undefined') ? si : 0;
    var out = { library: [], scenes: [] };
    for (var i = 0; i < scenes.length; i++) {
      var s = scenes[i] || {};
      var frs = (i === siNow && typeof frames !== 'undefined' && Array.isArray(frames)) ? frames : (Array.isArray(s.frames) ? s.frames : []);
      var sceneOut = { n: s.n || ('Scene ' + (i + 1)), fps: +(s.fps || 12) || 12, frames: [] };
      if (s.up) sceneOut.up = s.up;
      if (Array.isArray(s.symbols)) sceneOut.symbols = s.symbols;
      if (Array.isArray(s.syms)) sceneOut.syms = s.syms;
      for (var k = 0; k < frs.length; k++) {
        var f = frs[k] || {};
        var fo = {};
        if (f.label != null) fo.label = String(f.label);
        if (Array.isArray(f.actions) && f.actions.length) {
          try { fo.actions = JSON.parse(JSON.stringify(f.actions)); } catch (_) { fo.actions = f.actions.slice(); }
        }
        sceneOut.frames.push(fo);
      }
      out.scenes.push(sceneOut);
    }
    return out;
  }
  function updatePreviewButtons() {
    var play = $('actPrevPlay'), stop = $('actPrevStop');
    if (play) {
      play.disabled = preview.running;
      play.textContent = preview.running ? 'Previewing...' : '\u25B6 Preview';
      play.setAttribute('aria-pressed', preview.running ? 'true' : 'false');
    }
    if (stop) stop.disabled = !preview.running && !preview.player;
  }
  function renderPreviewOutput(prefix) {
    var out = $('actPreviewOut');
    if (!out) return;
    if (!preview.player) {
      out.textContent = (prefix ? prefix + ' \u00B7 ' : '') + 'Preview idle';
      out.dataset.state = 'idle';
      return;
    }
    var s = preview.player.snapshot();
    var scenes = (typeof SC !== 'undefined' && Array.isArray(SC)) ? SC : [];
    var sceneName = (scenes[s.sceneIdx] && scenes[s.sceneIdx].n) || ('Scene ' + (s.sceneIdx + 1));
    var vkeys = Object.keys(s.variables || {});
    var vars = vkeys.length ? vkeys.map(function (k) { return k + '=' + JSON.stringify(s.variables[k]); }).join(', ') : '(none)';
    var skeys = Object.keys(s.symbolStates || {});
    var syms = skeys.length ? skeys.map(function (id) { var st = s.symbolStates[id]; return id + ':' + st.state + '@' + Math.round(st.frame || 0); }).join(', ') : '(none)';
    var log = (s.frameActionLog || []).slice(-4).map(function (x) { return 'f' + (x.frame + 1) + ' ' + x.type + (x.success ? '' : ' (!)'); }).join(' \u00B7 ') || 'none';
    var errs = (s.frameActionLog || []).filter(function (x) { return !x.success; }).length;
    out.textContent = (prefix ? prefix + ' \u00B7 ' : '') + 'Scene ' + (s.sceneIdx + 1) + ' (' + sceneName + ') \u00B7 Frame ' + (s.currentFrame + 1) + '/' + s.frameCount + ' \u00B7 ' + (s.isPlaying ? 'playing' : 'stopped') + ' \u00B7 vars: ' + vars + ' \u00B7 symbols: ' + syms + ' \u00B7 actions: ' + log + (errs ? ' \u00B7 action errors: ' + errs : '');
    out.dataset.state = s.isPlaying ? 'playing' : 'stopped';
  }
  function applyPreviewState(force) {
    if (!preview.player) return;
    var runtime = preview.player.runtime;
    var siNow = (typeof si !== 'undefined') ? si : 0;
    var drive = preview.drive && !!(preview.driveInput ? preview.driveInput.checked : true);
    if (drive && runtime.sceneIdx === siNow && typeof frames !== 'undefined' && Array.isArray(frames) && frames.length) {
      var nf = Math.max(0, Math.min(frames.length - 1, Math.round(+runtime.currentFrame || 0)));
      var changed = force || (typeof cur !== 'undefined' && cur && cur.f !== nf);
      if (typeof cur !== 'undefined' && cur) cur.f = nf;
      try { if (typeof render === 'function') render(); } catch (_) { }
      try {
        var cards = document.querySelectorAll('#tl .fr');
        for (var i = 0; i < cards.length; i++) cards[i].classList.toggle('cur', i === nf);
      } catch (_) { }
      try { var sc = $('scrub'); if (sc) sc.value = String(nf + 1); } catch (_) { }
      try { var fl = $('frLabel'); if (fl && document.activeElement !== fl) { var fr = frames[nf]; fl.value = (fr && fr.label) || ''; } } catch (_) { }
      try { if (typeof window.__timelineOnPlaybackTick === 'function') window.__timelineOnPlaybackTick(); } catch (_) { }
      if (changed) {
        try { if (typeof renderFrameTags === 'function') renderFrameTags(); } catch (_) { }
      }
    }
  }
  function ensurePreviewPlayer() {
    var r = RP();
    if (!r || typeof r.createPlayer !== 'function') return null;
    var siNow = (typeof si !== 'undefined') ? si : 0;
    var loopEl = $('actPrevLoop');
    var loop = loopEl ? !!loopEl.checked : true;
    if (preview.player && (preview.sceneIdx !== siNow || preview.framesRef !== frames)) {
      stopPreviewLoop();
      try { preview.player.stop(); } catch (_) { }
      preview.player = null;
    }
    if (!preview.player) {
      preview.player = r.createPlayer(liveProjectSnapshot(), { sceneIdx: siNow, initialSceneIdx: siNow, loop: loop });
      preview.sceneIdx = siNow;
      preview.framesRef = (typeof frames !== 'undefined') ? frames : null;
      preview.player.options.loop = loop;
      var start = (typeof cur !== 'undefined' && cur && isFinite(cur.f)) ? cur.f : 0;
      preview.player.seek(start);
    }
    var loopEl2 = $('actPrevLoop');
    if (preview.player.options) preview.player.options.loop = loopEl2 ? !!loopEl2.checked : true;
    return preview.player;
  }
  function stopPreviewLoop() {
    if (preview.raf) {
      try { cancelAnimationFrame(preview.raf); } catch (_) { }
      preview.raf = 0;
    }
    preview.running = false;
  }
  function previewTick(ts) {
    if (!preview.running || !preview.player) return;
    var now = (typeof ts === 'number') ? ts : performance.now();
    if (!preview.lastTs) preview.lastTs = now;
    var dt = now - preview.lastTs;
    preview.lastTs = now;
    if (dt < 0) dt = 0;
    if (dt > 250) dt = 250;
    var res = null;
    try { res = preview.player.tick(dt); } catch (e) { preview.lastEvents = []; stopPreviewLoop(); renderPreviewOutput('Preview error: ' + ((e && e.message) || e)); updatePreviewButtons(); return; }
    if (res && res.events && res.events.length) preview.lastEvents = res.events.slice(-8);
    applyPreviewState(false);
    if (preview.player.runtime.isPlaying && preview.running) {
      preview.raf = requestAnimationFrame(previewTick);
      renderPreviewOutput('Preview');
    } else {
      stopPreviewLoop();
      renderPreviewOutput('Preview stopped');
      updatePreviewButtons();
      refreshPreviewButtonsOnlyNoop();
    }
  }
  function refreshPreviewButtonsOnlyNoop() { /* keep hook name for future */ }
  function previewPlay() {
    var r = RP();
    if (!r || typeof r.createPlayer !== 'function') {
      setStatus('Runtime player model unavailable', true);
      return { ok: false, error: 'Runtime player model unavailable' };
    }
    stopPreviewLoop();
    try { if (typeof playing !== 'undefined' && playing && typeof stop === 'function') stop(); } catch (_) { }
    var siNow = (typeof si !== 'undefined') ? si : 0;
    var loopEl = $('actPrevLoop');
    var loop = loopEl ? !!loopEl.checked : true;
    // Always start from a fresh snapshot of live actions/labels.
    preview.player = r.createPlayer(liveProjectSnapshot(), { sceneIdx: siNow, initialSceneIdx: siNow, loop: loop });
    preview.sceneIdx = siNow;
    preview.framesRef = (typeof frames !== 'undefined') ? frames : null;
    preview.drive = true;
    preview.lastTs = 0;
    preview.lastEvents = [];
    var start = (typeof cur !== 'undefined' && cur && isFinite(cur.f)) ? Math.round(+cur.f) : 0;
    preview.player.seek(start);
    preview.player.play();
    var first = preview.player.runFrameActions(start, { force: true });
    preview.running = !!preview.player.runtime.isPlaying;
    applyPreviewState(true);
    updatePreviewButtons();
    renderPreviewOutput(first && first.errors && first.errors.length ? 'Preview (action errors)' : 'Preview');
    if (preview.running) {
      try { preview.raf = requestAnimationFrame(previewTick); } catch (_) { preview.running = false; }
    } else {
      preview.running = false;
      updatePreviewButtons();
      renderPreviewOutput('Preview stopped at f' + ((preview.player.snapshot().currentFrame || 0) + 1));
    }
    return { ok: true, started: true, first: first, snapshot: preview.player.snapshot() };
  }
  function previewStep() {
    var r = RP();
    if (!r || typeof r.createPlayer !== 'function') return { ok: false, error: 'Runtime player model unavailable' };
    if (preview.running) stopPreviewLoop();
    var player = ensurePreviewPlayer();
    if (!player) return { ok: false, error: 'Could not create preview player' };
    // If preview was edited mid-way or stopped, step from the editor frame when runtime is not tracking it.
    try {
      if (typeof cur !== 'undefined' && cur && !preview.running && preview.sceneIdx === ((typeof si !== 'undefined') ? si : 0)) {
        // keep runtime where it is if the user hasn't navigated; ensure seek if it matches stopped state
      }
    } catch (_) { }
    player.stop();
    var nf = player.step(1);
    var res = player.runFrameActions(nf, { force: true });
    preview.lastEvents = [];
    applyPreviewState(true);
    updatePreviewButtons();
    renderPreviewOutput(res && res.errors && res.errors.length ? 'Step (action errors)' : 'Step');
    return { ok: true, frame: nf, result: res, snapshot: player.snapshot() };
  }
  function previewStop() {
    stopPreviewLoop();
    if (preview.player) {
      try { preview.player.stop(); } catch (_) { }
    }
    updatePreviewButtons();
    renderPreviewOutput('Preview stopped');
    refresh();
    return { ok: true, snapshot: preview.player ? preview.player.snapshot() : null };
  }
  function previewReset() {
    stopPreviewLoop();
    if (preview.player) preview.player.stop();
    preview.player = null;
    preview.framesRef = null;
    preview.lastEvents = [];
    updatePreviewButtons();
    renderPreviewOutput('Preview reset');
    return { ok: true };
  }
  function previewState() {
    return {
      running: preview.running,
      player: !!preview.player,
      snapshot: preview.player ? preview.player.snapshot() : null,
      events: preview.lastEvents.slice()
    };
  }

  /* ---------------- Rendering / UI ---------------- */
  function actionSummary(a) {
    if (!a || typeof a !== 'object') return 'invalid action';
    var t = String(a.type || a.action || '');
    var s = ACTION_LABELS[t] || t;
    if (a.target != null) s += ' \u2192 ' + a.target;
    if (a.symbolId != null) s += ' \u2192 ' + a.symbolId + ':' + (a.state || '');
    if (a.frame != null && t.indexOf('symbol') >= 0) s += ' @' + a.frame;
    if (a.name != null) s += ' \u2192 ' + a.name + '=' + JSON.stringify(a.value);
    return s;
  }
  function syncParamVisibility() {
    var sel = $('actType');
    var type = sel ? sel.value : 'play';
    var showTarget = GOTO_TYPES.indexOf(type) >= 0 || LABEL_TYPES.indexOf(type) >= 0;
    var showSym = type === 'setsymbolstate' || type === 'symbolstate';
    var showVar = type === 'setvariable' || type === 'setvar';
    var set = function (id, on) { var el = $(id); if (el) el.style.display = on ? '' : 'none'; };
    set('actTargetWrap', showTarget);
    set('actSymWrap', showSym);
    set('actVarWrap', showVar);
    var lbl = $('actTargetLabel');
    if (lbl) lbl.textContent = (LABEL_TYPES.indexOf(type) >= 0) ? 'Label' : 'Frame # or label';
    var t = $('actTarget');
    if (t) t.placeholder = (LABEL_TYPES.indexOf(type) >= 0) ? 'label name' : 'frame # or label';
  }
  function renderActionList() {
    var list = $('actList');
    if (!list) return;
    list.innerHTML = '';
    var fi = (typeof cur !== 'undefined' && cur) ? cur.f : 0;
    var raw = getFrameActions(fi);
    var title = $('actFrameTitle');
    if (title) title.textContent = 'f' + (fi + 1);
    if (!raw.length) {
      var empty = document.createElement('div');
      empty.style.cssText = 'font-size:11px;color:var(--mu);padding:2px 0';
      empty.textContent = 'No actions on this frame.';
      list.appendChild(empty);
      return;
    }
    raw.forEach(function (item, idx) {
      var v = validateAction(item);
      var row = document.createElement('div');
      row.className = 'actRow' + (v.ok ? '' : ' actRowInvalid');
      row.dataset.index = String(idx);
      row.style.cssText = 'display:flex;align-items:center;gap:4px;margin:2px 0;padding:3px 4px;border:1px solid ' + (v.ok ? 'var(--line)' : '#a33') + ';border-radius:5px;background:var(--panel2)';
      var txt = document.createElement('span');
      txt.style.cssText = 'flex:1;min-width:0;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' + (v.ok ? '' : ';color:#ffb4a8');
      txt.textContent = (idx + 1) + '. ' + (v.ok ? actionSummary(v.action) : ('Invalid: ' + v.error + ' (' + actionSummary(item) + ')'));
      txt.title = v.ok ? JSON.stringify(v.action) : v.error;
      row.appendChild(txt);
      var mkBtn = function (label, act, title, disabled) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = label; b.title = title || label;
        b.dataset.act = act; b.dataset.index = String(idx);
        b.style.cssText = 'padding:1px 5px;font-size:10px;flex:0 0 auto';
        b.disabled = !!disabled;
        row.appendChild(b);
      };
      mkBtn('\u2191', 'up', 'Move action up', idx === 0);
      mkBtn('\u2193', 'down', 'Move action down', idx === raw.length - 1);
      mkBtn('\u2715', 'remove', 'Remove action');
      list.appendChild(row);
    });
  }
  function renderLabels() {
    var datalist = $('actLabelsDatalist');
    var box = $('actLabels');
    var sc = currentScene();
    var frs = sceneFrames(sc);
    var labels = [];
    if (datalist) datalist.innerHTML = '';
    if (box) box.innerHTML = '';
    for (var i = 0; i < frs.length; i++) {
      var f = frs[i];
      if (!f || f.label == null) continue;
      var lbl = String(f.label).trim();
      if (!lbl) continue;
      labels.push({ f: i, label: lbl });
      if (datalist) {
        var opt = document.createElement('option');
        opt.value = lbl;
        datalist.appendChild(opt);
      }
      if (box) {
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'actLabelChip';
        chip.dataset.frame = String(i);
        chip.textContent = 'f' + (i + 1) + ': ' + lbl;
        chip.title = 'Jump to labeled frame ' + (i + 1);
        chip.style.cssText = 'font-size:10px;padding:1px 6px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--ink);cursor:pointer;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        box.appendChild(chip);
      }
    }
    if (box && !labels.length) {
      var e = document.createElement('span');
      e.style.cssText = 'font-size:11px;color:var(--mu)';
      e.textContent = 'No frame labels in this scene.';
      box.appendChild(e);
    }
    var symList = $('actSymbolsDatalist');
    if (symList) {
      symList.innerHTML = '';
      var r = RP();
      var project = liveProjectSnapshot();
      var syms = (r && typeof r.collectSymbols === 'function') ? r.collectSymbols(project) : {};
      Object.keys(syms).forEach(function (id) {
        var o = document.createElement('option');
        o.value = id;
        symList.appendChild(o);
      });
    }
  }
  function refresh() {
    if (!$('actType')) return;
    syncParamVisibility();
    renderActionList();
    renderLabels();
    var fi = (typeof cur !== 'undefined' && cur) ? cur.f : 0;
    var fr = currentFrame();
    var labelInput = $('actFrameLabel');
    if (labelInput && document.activeElement !== labelInput) labelInput.value = (fr && fr.label) || '';
    var title = $('actFrameTitle');
    if (title) title.textContent = 'f' + (fi + 1);
    updatePreviewButtons();
    if (!preview.running) renderPreviewOutput();
  }

  /* ---------------- Event handlers ---------------- */
  function parseVarValue(txt) {
    var t = String(txt == null ? '' : txt).trim();
    if (t === '') return '';
    try { return JSON.parse(t); } catch (_) { return String(txt); }
  }
  function buildActionFromUI() {
    var typeSel = $('actType');
    if (!typeSel) return { ok: false, error: 'Action type control missing' };
    var type = typeSel.value;
    var raw = { type: type };
    if (GOTO_TYPES.indexOf(type) >= 0 || LABEL_TYPES.indexOf(type) >= 0) {
      var tEl = $('actTarget');
      var tv = tEl ? tEl.value.trim() : '';
      if (!tv) return { ok: false, error: 'Enter a frame number or label target' };
      if (GOTO_TYPES.indexOf(type) >= 0 && /^-?\d+$/.test(tv)) {
        var n = parseInt(tv, 10);
        if (!(n >= 0)) return { ok: false, error: 'Frame target must be 0 or greater' };
        raw.target = n;
      } else if (LABEL_TYPES.indexOf(type) >= 0) {
        raw.target = tv;
      } else {
        // goto with non-numeric target = label name
        raw.target = tv;
      }
    } else if (type === 'setsymbolstate' || type === 'symbolstate') {
      var sidEl = $('actSymbolId');
      var sid = sidEl ? sidEl.value.trim() : '';
      if (!sid) return { ok: false, error: 'Enter or pick a symbol id' };
      raw.symbolId = sid;
      var stEl = $('actSymbolState');
      raw.state = stEl ? stEl.value : 'idle';
      var sfEl = $('actSymFrame');
      var sfv = sfEl ? sfEl.value.trim() : '';
      if (sfv !== '') {
        if (!/^\d+$/.test(sfv)) return { ok: false, error: 'Symbol frame must be a whole number' };
        raw.frame = parseInt(sfv, 10);
      }
    } else if (type === 'setvariable' || type === 'setvar') {
      var nameEl = $('actVarName');
      var nm = nameEl ? nameEl.value.trim() : '';
      if (!nm) return { ok: false, error: 'Enter a variable name' };
      raw.name = nm;
      var valEl = $('actVarValue');
      raw.value = parseVarValue(valEl ? valEl.value : '');
    }
    return { ok: true, action: raw };
  }
  function onAddClick() {
    var b = buildActionFromUI();
    if (!b.ok) { setStatus(b.error, true); return; }
    var res = addAction(b.action);
    if (!res.ok) { setStatus('Rejected: ' + res.error, true); return; }
    setStatus('Added ' + actionSummary(res.action) + ' to frame ' + (res.frame + 1), false);
    try {
      var t = $('actTarget'); if (t && (GOTO_TYPES.indexOf(res.action.type) >= 0 || LABEL_TYPES.indexOf(res.action.type) >= 0)) { /* keep value for repeated adds */ }
    } catch (_) { }
  }
  function onListClick(ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('button[data-act]') : null;
    if (!b) return;
    var idx = parseInt(b.dataset.index, 10);
    var act = b.dataset.act;
    var res;
    if (act === 'remove') res = removeAction(idx);
    else if (act === 'up') res = moveAction(idx, -1);
    else if (act === 'down') res = moveAction(idx, 1);
    if (res && res.ok) setStatus(act === 'remove' ? 'Action removed' : 'Action reordered', false);
    else if (res) setStatus(res.error || 'Action update failed', true);
  }
  function onValidateClick() {
    var r = validateScene();
    var msg = 'Validation: ' + r.checkedActions + ' action' + (r.checkedActions === 1 ? '' : 's') + ' checked, ' + r.invalid + ' invalid';
    if (r.duplicateLabels && r.duplicateLabels.length) msg += ' \u00B7 ' + r.duplicateLabels.length + ' duplicate label' + (r.duplicateLabels.length === 1 ? '' : 's') + ' (first label wins)';
    if (r.errors && r.errors.length) msg += ' \u00B7 ' + r.errors.slice(0, 3).map(function (e) { return 'f' + (e.frame + 1) + ': ' + e.error; }).join('; ');
    setStatus(msg, !r.ok || (r.duplicateLabels && r.duplicateLabels.length > 0));
    r.duplicateLabels = r.duplicateLabels || [];
    return r;
  }
  function onSanitizeClick() {
    var res = sanitizeScene();
    if (!res.ok) { setStatus(res.error || 'Clean failed', true); return; }
    setStatus(res.removed ? ('Removed ' + res.removed + ' invalid action' + (res.removed === 1 ? '' : 's')) : 'No invalid actions to remove', false);
  }
  function onLabelChange() {
    var inp = $('actFrameLabel');
    if (!inp) return;
    var res = setFrameLabel(null, inp.value);
    if (!res.ok) setStatus(res.error || 'Label update failed', true);
    else setStatus(res.label ? ('Frame ' + (res.frame + 1) + ' label: ' + res.label) : ('Frame ' + (res.frame + 1) + ' label cleared'), false);
  }
  function jumpToLabelChip(chip) {
    if (!chip) return;
    var f = parseInt(chip.dataset.frame, 10);
    if (!(f >= 0)) return;
    try { if (typeof stop === 'function' && typeof playing !== 'undefined' && playing) stop(); } catch (_) { }
    try { if (typeof go === 'function') go(f); else if (typeof cur !== 'undefined' && cur) { cur.f = f; if (typeof sync === 'function') sync(); } } catch (_) { if (typeof cur !== 'undefined' && cur) cur.f = f; }
    setStatus('Jumped to labeled frame ' + (f + 1), false);
  }
  function onLabelsClick(ev) {
    var chip = ev.target && ev.target.closest ? ev.target.closest('.actLabelChip') : null;
    if (!chip) return;
    jumpToLabelChip(chip);
  }
  function onLabelsPointerDown(ev) {
    // Navigate before the focused label input can blur/change and re-render the chips.
    var chip = ev.target && ev.target.closest ? ev.target.closest('.actLabelChip') : null;
    if (!chip) return;
    ev.preventDefault();
    jumpToLabelChip(chip);
  }

  function bindUI() {
    var typeSel = $('actType');
    if (typeSel && !typeSel.dataset.bound) {
      typeSel.dataset.bound = '1';
      var r = RP();
      var types = (r && Array.isArray(r.ACTION_TYPES)) ? r.ACTION_TYPES.slice() : Object.keys(ACTION_LABELS);
      typeSel.innerHTML = '';
      types.forEach(function (t) {
        var o = document.createElement('option');
        o.value = t;
        o.textContent = (ACTION_LABELS[t] || t) + ' (' + t + ')';
        typeSel.appendChild(o);
      });
      typeSel.value = 'play';
      typeSel.addEventListener('change', function () { syncParamVisibility(); setStatus('', false); });
    }
    var bind = function (id, evName, fn) {
      var el = $(id);
      if (!el || el.dataset.boundAct === '1') return;
      el.dataset.boundAct = '1';
      el.addEventListener(evName, fn);
    };
    bind('actAdd', 'click', onAddClick);
    bind('actList', 'click', onListClick);
    bind('actClear', 'click', function () {
      var res = clearFrameActions();
      setStatus(res.ok ? ('Cleared ' + res.removed + ' action' + (res.removed === 1 ? '' : 's')) : (res.error || 'Nothing to clear'), !res.ok);
    });
    bind('actValidate', 'click', onValidateClick);
    bind('actSanitize', 'click', onSanitizeClick);
    bind('actFrameLabel', 'change', onLabelChange);
    bind('actFrameLabel', 'keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); onLabelChange(); } });
    bind('actLabels', 'click', onLabelsClick);
    bind('actLabels', 'pointerdown', onLabelsPointerDown);
    bind('actPrevPlay', 'click', function () { previewPlay(); });
    bind('actPrevStep', 'click', function () { previewStep(); });
    bind('actPrevStop', 'click', function () { previewStop(); });
    bind('actPrevReset', 'click', function () { previewReset(); setStatus('Preview reset', false); });
    bind('actPrevDrive', 'change', function () { preview.drive = !!this.checked; });
    bind('actPrevLoop', 'change', function () {
      if (preview.player && preview.player.options) preview.player.options.loop = !!this.checked;
    });
    syncParamVisibility();
  }

  function installTimelineHook() {
    if (typeof window.__timelineAfterBuild === 'function' && !window.__timelineAfterBuild.__actWrapped) {
      var orig = window.__timelineAfterBuild;
      var wrapped = function () {
        var res = orig.apply(this, arguments);
        try { refresh(); } catch (_) { }
        return res;
      };
      wrapped.__actWrapped = true;
      window.__timelineAfterBuild = wrapped;
    }
  }

  var api = {
    version: 1,
    refresh: refresh,
    getFrameActions: getFrameActions,
    addAction: addAction,
    removeAction: removeAction,
    moveAction: moveAction,
    clearFrameActions: clearFrameActions,
    setFrameLabel: setFrameLabel,
    duplicateLabels: duplicateLabels,
    validateScene: validateScene,
    validateAll: validateAllScenes,
    sanitizeScene: sanitizeScene,
    previewPlay: previewPlay,
    previewStep: previewStep,
    previewStop: previewStop,
    previewReset: previewReset,
    previewState: previewState,
    liveProjectSnapshot: liveProjectSnapshot
  };
  window.__actionEditor = api;

  function init() {
    bindUI();
    installTimelineHook();
    refresh();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  // Also run after the app's deferred boot (capture listeners on load).
  window.addEventListener('load', function () { setTimeout(init, 0); });
})();
