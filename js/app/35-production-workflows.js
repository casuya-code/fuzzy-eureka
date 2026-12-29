/* Production workflow integration:
   - Exposure-sheet beats, range holds and editable workspace undo/redo
   - Symbol proportion lock, non-uniform instance scale, break-link, replace-everywhere
   - Non-destructive vector stroke cleanup, side-by-side comparison, quick action beats
   - Waveform cue decoration, export/import preflight and limitation reporting
   Loaded after the timeline/symbol/vector modules so it can extend their public hooks. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  var $ = function (id) { return document.getElementById(id); };
  var cloneJSON = function (v) { try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; } };
  var procBlocked = function () { return !!(window.__procBlock && window.__procBlock()); };
  var say = function (msg) { if (typeof flash === 'function') flash(msg); else if (typeof window.flash === 'function') window.flash(msg); };

  /* ---------------------------------------------------------------------
     Beat / exposure vocabulary shared by timeline, waveform, compare & QA.
  --------------------------------------------------------------------- */
  var BEATS = {
    anticipation: { label: 'Anticipation', short: 'ANT', color: '#ffd166' },
    breakdown:    { label: 'Breakdown',    short: 'BRK', color: '#c4b5fd' },
    contact:      { label: 'Contact',      short: 'CON', color: '#60a5fa' },
    impact:       { label: 'Impact',       short: 'IMP', color: '#f87171' },
    impactHold:   { label: 'Impact hold',  short: 'HLD', color: '#fb923c' },
    recovery:     { label: 'Recovery',     short: 'REC', color: '#34d399' },
    key:          { label: 'Key pose',     short: 'KEY', color: '#f472b6' },
    clear:        { label: 'Clear beat',   short: '',    color: '#9aa0a6' }
  };
  window.__fwBeats = BEATS;
  function beatInfo(k) { return BEATS[k] || null; }
  function beatColor(f) { return (f && f.labelColor) || (f && beatInfo(f.beat) && beatInfo(f.beat).color) || '#ffd166'; }

  /* ---------------------------------------------------------------------
     Workspace snapshot undo for frame structure / exposure / metadata.
     Canvas references are intentionally shared for speed; structural edits
     create/replace canvases instead of painting the old ones in place.
  --------------------------------------------------------------------- */
  function snapFrame(fr) {
    var out = { c: (fr.c || []).slice(), v: cloneJSON(fr.v || {}), rig: cloneJSON(fr.rig || {}) };
    for (var k in fr) {
      if (!Object.prototype.hasOwnProperty.call(fr, k)) continue;
      if (k === 'c' || k === 'v' || k === 'rig') continue;
      out[k] = cloneJSON(fr[k]);
    }
    return out;
  }
  function snapLM(list) {
    return (list || []).map(function (m) {
      var o = cloneJSON(m) || {};
      // Held layers store a live canvas in m.sc; JSON cloning turns it into {} and breaks render/undo.
      if (m && m.sc && typeof m.sc.getContext === 'function') o.sc = m.sc;
      return o;
    });
  }
  function snapClipList(arr) {
    return (arr || []).map(function (c) {
      var o = cloneJSON(c);
      // AudioBuffer / decoded-media refs are non-JSON objects: keep the live reference
      // so undoing a timeline edit never silently strips clip audio.
      if (c && c.b && typeof c.b === 'object') o.b = c.b;
      if (c && c._decoded && typeof c._decoded === 'object') o._decoded = c._decoded;
      return o;
    });
  }
  var refT = { x: 0, y: 0, scale: 1, rot: 0, flip: false, show: true };
  function normRefT(t) {
    t = (t && typeof t === 'object') ? t : {};
    var num = function (v, d, lo, hi) { v = +v; if (!isFinite(v)) v = d; return Math.max(lo, Math.min(hi, v)); };
    return {
      x: num(t.x, 0, -4000, 4000),
      y: num(t.y, 0, -4000, 4000),
      scale: num(t.scale == null ? 1 : t.scale, 1, 0.1, 4),
      rot: num(t.rot, 0, -180, 180),
      flip: !!t.flip,
      show: t.show !== false
    };
  }
  function syncRefUI() {
    var set = function (id, v) { var el = document.getElementById(id); if (el == null) return; if (el.type === 'checkbox') el.checked = !!v; else el.value = v; };
    set('fwRefX', refT.x); set('fwRefY', refT.y);
    set('fwRefScale', Math.round(refT.scale * 100)); set('fwRefRot', refT.rot);
    set('fwRefFlip', refT.flip); set('fwRefShow', refT.show);
  }
  function readRefUI() {
    var v = function (id, d) { var el = document.getElementById(id); var n = el ? +el.value : NaN; return Number.isFinite(n) ? n : d; };
    refT = normRefT({
      x: v('fwRefX', refT.x), y: v('fwRefY', refT.y),
      scale: v('fwRefScale', refT.scale * 100) / 100,
      rot: v('fwRefRot', refT.rot),
      flip: !!($('fwRefFlip') && $('fwRefFlip').checked),
      show: !($('fwRefShow')) || $('fwRefShow').checked
    });
  }
  window.__fwGetRefT = function () { return normRefT(refT); };
  window.__fwSetRefT = function (t) {
    refT = normRefT(t);
    syncRefUI();
  };
  window.__fwCommitRefT = function (sc) {
    if (!sc) return;
    sc.refT = normRefT(refT);
  };
  window.__fwRefTransform = function () {
    var t = normRefT(refT);
    t.hide = !t.show;
    return t;
  };
  function commitRefInputs(label) {
    var b = wsBefore();
    readRefUI();
    var changed = wsCommit(b, label || 'Adjust reference overlay');
    var sc = (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null;
    if (sc) sc.refT = normRefT(refT);
    if (typeof save === 'function') save();
    if (typeof render === 'function') render();
    return changed;
  }
  function resetRefOverlay() {
    var b = wsBefore();
    refT = normRefT(null);
    syncRefUI();
    wsCommit(b, 'Reset reference overlay');
    var sc = (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null;
    if (sc) sc.refT = normRefT(refT);
    if (typeof save === 'function') save();
    if (typeof render === 'function') render();
  }
  function wsBefore() {
    if (typeof frames === 'undefined' || typeof LM === 'undefined' || !frames || !LM) return null;
    var s = (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null;
    return {
      f: cur.f, l: cur.l,
      frames: frames.map(snapFrame),
      LM: snapLM(LM),
      CAM: cloneJSON((typeof CAM !== 'undefined' ? CAM : []) || []),
      FX: snapClipList(typeof FX !== 'undefined' ? FX : []),
      FLASHES: snapClipList(typeof FLASHES !== 'undefined' ? FLASHES : []),
      CAPS: snapClipList(typeof CAPS !== 'undefined' ? CAPS : []),
      TK: cloneJSON((typeof TK !== 'undefined' ? TK : (s && s.tk) || {}) || {}),
      layerTimeline: cloneJSON((s && s.layerTimeline) || {}),
      components: cloneJSON((s && Array.isArray(s.components)) ? s.components : []),
      inputs: cloneJSON((s && Array.isArray(s.inputs)) ? s.inputs : []),
      preloader: cloneJSON(window.__preloaderSetting || null),
      bg: (typeof bg !== 'undefined' ? bg : (s && s.bg)),
      fps: s && s.fps ? s.fps : 12,
      refT: normRefT(refT),
      waveMarkers: cloneJSON((s && Array.isArray(s.waveMarkers)) ? s.waveMarkers : []),
      range: (function () {
        var rf = document.getElementById('rf'), rt = document.getElementById('rt');
        return { rf: rf ? rf.value : '', rt: rt ? rt.value : '' };
      })(),
      sel: (typeof window.__frameSelIndices === 'function') ? window.__frameSelIndices() : []
    };
  }
  function restoreWS(snap) {
    if (!snap) return;
    var nf = snap.frames.map(function (sf) {
      var out = {};
      for (var k in sf) {
        if (!Object.prototype.hasOwnProperty.call(sf, k)) continue;
        if (k === 'c') out.c = (sf.c || []).slice();
        else if (k === 'v' || k === 'rig') out[k] = cloneJSON(sf[k]);
        else out[k] = cloneJSON(sf[k]);
      }
      return out;
    });
    frames.length = 0;
    for (var i = 0; i < nf.length; i++) frames.push(nf[i]);
    LM.length = 0;
    snapLM(snap.LM || []).forEach(function (m) { LM.push(m); });
    CAM = cloneJSON(snap.CAM || []);
    FX = snapClipList(snap.FX || []);
    FLASHES = snapClipList(snap.FLASHES || []);
    window._flashes = FLASHES;
    CAPS = snapClipList(snap.CAPS || []);
    TK = cloneJSON(snap.TK || {});
    var sc = (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null;
    if (sc) {
      sc.LM = LM; sc.frames = frames;
      sc.cam = CAM; sc.cameraTimeline = CAM;
      sc.fx = FX; sc.flashes = FLASHES; sc.caps = CAPS;
      sc.layerTimeline = cloneJSON(snap.layerTimeline || {});
      sc.tk = cloneJSON(snap.TK || {});
      if (snap.bg != null) sc.bg = snap.bg;
      if (snap.fps) sc.fps = snap.fps;
      if (Array.isArray(snap.waveMarkers)) sc.waveMarkers = cloneJSON(snap.waveMarkers);
      if (Array.isArray(snap.components)) sc.components = cloneJSON(snap.components);
      if (Array.isArray(snap.inputs)) sc.inputs = cloneJSON(snap.inputs);
    }
    if (Object.prototype.hasOwnProperty.call(snap, 'preloader')) {
      if (typeof window.__setPreloaderSetting === 'function') window.__setPreloaderSetting(snap.preloader);
      else window.__preloaderSetting = cloneJSON(snap.preloader);
    }
    if (snap.bg != null) bg = snap.bg;
    if ($('bgc')) $('bgc').value = bg;
    if (sc && snap.fps && $('fps')) $('fps').value = snap.fps;
    cur.f = Math.max(0, Math.min(frames.length - 1, +snap.f || 0));
    cur.l = Math.max(0, Math.min(LM.length - 1, +snap.l || 0));
    if (snap.refT) { refT = normRefT(snap.refT); syncRefUI(); if (sc) sc.refT = normRefT(refT); }
    if (typeof window.__frameSelSetList === 'function') window.__frameSelSetList(snap.sel || []);
    else {
      if (typeof window.__frameSelClear === 'function') window.__frameSelClear();
      (snap.sel || []).forEach(function (ix) { if (window.__frameSel && window.__frameSel.add) window.__frameSel.add(+ix); });
    }
    window.__frameSelAnchor = cur.f;
    if (snap.range) {
      var rfEl = document.getElementById('rf'), rtEl = document.getElementById('rt');
      if (rfEl) rfEl.value = snap.range.rf || '';
      if (rtEl) rtEl.value = snap.range.rt || '';
      try { if (typeof window.__refreshFrameSel === 'function') window.__refreshFrameSel({ skipSet: true }); } catch (e) {}
    }
    if (typeof markAllThumbs === 'function') try { markAllThumbs(); } catch (e) {}
  }
  function wsCommit(before, label) {
    if (!before) return false;
    var after = wsBefore();
    if (!after) return false;
    // Canvas objects serialize as {}, so force history entries for structural frame
    // operations (where canvases move between entries without metadata changing).
    var force = /^(Move frame|New frame|Delete frame|Duplicate frame|Duplicate range|Reverse range|Hit-freeze|Insert |Paste |Remove |Reorder |Break symbol|Smear frame)/.test(String(label || ''));
    if (!force && JSON.stringify(before) === JSON.stringify(after)) return false;
    hist.push({ f: before.f, l: before.l, cmd: 'workspace', label: label || 'Timeline edit', before: before, after: after });
    if (hist.length > 24) hist.shift();
    redo = [];
    return true;
  }
  function wsRun(label, fn) {
    var before = wsBefore();
    var res = fn ? fn() : undefined;
    wsCommit(before, label);
    return res;
  }
  window.__wsBefore = wsBefore;
  window.__wsCommit = wsCommit;
  window.__wsRun = wsRun;
  window.__wsRestore = restoreWS;

  function applySymReplace(h, side) {
    var key = side === 'before' ? 'from' : 'to';
    (h.sceneEdits || []).forEach(function (e) { if (e.lm) e.lm.symId = e[key]; });
    (h.nestedEdits || []).forEach(function (e) {
      if (e.lm) e.lm.symId = e[key];
      if (!e.def) return;
      if (side === 'before') {
        if (e.hadFrames) e.def.frames = e.oldFrames;
        else delete e.def.frames;
        if (e.hadCanvas) e.def._canvas = e.oldCanvas;
        else delete e.def._canvas;
      } else {
        e.def.frames = [];
        delete e.def._canvas;
      }
    });
    if (typeof markAllThumbs === 'function') markAllThumbs();
    if (typeof render === 'function') render();
    if (typeof sync === 'function') sync();
    if (typeof save === 'function') save();
  }
  var _prevUpgradeUndo = window.__upgradeUndo;
  window.__upgradeUndo = function (h) {
    if (h && h.cmd === 'workspace') {
      restoreWS(h.before);
      redo.push(h);
      say('Undo: ' + (h.label || 'timeline edit'));
      return true;
    }
    if (h && h.cmd === 'symreplace') {
      applySymReplace(h, 'before');
      redo.push(h);
      say('Undo: ' + (h.label || 'Replace symbol'));
      return true;
    }
    return _prevUpgradeUndo ? _prevUpgradeUndo(h) : false;
  };
  var _prevUpgradeRedo = window.__upgradeRedo;
  window.__upgradeRedo = function (h) {
    if (h && h.cmd === 'workspace') {
      restoreWS(h.after);
      hist.push(h);
      say('Redo: ' + (h.label || 'timeline edit'));
      return true;
    }
    if (h && h.cmd === 'symreplace') {
      applySymReplace(h, 'after');
      hist.push(h);
      say('Redo: ' + (h.label || 'Replace symbol'));
      return true;
    }
    return _prevUpgradeRedo ? _prevUpgradeRedo(h) : false;
  };

  /* ---------------------------------------------------------------------
     Exposure sheet / beat controls.
  --------------------------------------------------------------------- */
  function selectedOrCurrent() {
    var list = (typeof window.__frameSelIndices === 'function') ? window.__frameSelIndices() : [];
    if (!list.length && typeof window.__hasFrameRange === 'function' && window.__hasFrameRange()) {
      var a = 0, b = frames.length - 1;
      if (typeof LO === 'function' && typeof HI === 'function') { a = LO(); b = HI(); }
      if (isFinite(a) && isFinite(b) && b >= a) { list = []; for (var i = a; i <= b; i++) list.push(i); }
    }
    return list.length ? list : [cur.f];
  }
  function markBeat(key, onlyCurrent) {
    if (procBlocked()) return;
    var info = beatInfo(key);
    if (!info) return;
    var list = onlyCurrent ? [cur.f] : selectedOrCurrent();
    wsRun(key === 'clear' ? 'Clear beat' : 'Mark beat: ' + info.label, function () {
      list.forEach(function (ix) {
        var f = frames[ix];
        if (!f) return;
        if (key === 'clear') {
          delete f.beat;
          if (f.label && Object.keys(BEATS).some(function (b) { return BEATS[b].label === f.label; })) { delete f.label; delete f.labelColor; }
        } else {
          f.beat = key;
          f.label = info.label;
          f.labelColor = info.color;
        }
      });
      if (typeof buildTL === 'function') buildTL();
      if (typeof save === 'function') save();
    });
    say(key === 'clear' ? 'Cleared beat on ' + list.length + ' frame(s)' : info.label + ' marked on ' + list.length + ' frame(s)');
  }
  window.__fwMarkBeat = markBeat;
  function jumpBeat(dir) {
    if (procBlocked() || !frames.length) return;
    for (var step = 1; step <= frames.length; step++) {
      var i = (cur.f + dir * step + frames.length * 8) % frames.length;
      var f = frames[i];
      if (f && (f.beat || f.label)) {
        cur.f = i;
        if (typeof sync === 'function') sync(); else { if (typeof go === 'function') go(i); }
        say((f.beat ? (beatInfo(f.beat) ? beatInfo(f.beat).label : f.beat) : f.label) + ' @ frame ' + (i + 1));
        return;
      }
    }
    say('No beat or labeled frames yet');
  }
  function applyRangeHold(n) {
    if (procBlocked()) return;
    n = Math.max(1, Math.min(12, Math.round(+n || 1)));
    var list = selectedOrCurrent();
    wsRun('Set hold x' + n + ' on ' + list.length + ' frame(s)', function () {
      list.forEach(function (ix) { if (frames[ix]) frames[ix].h = n; });
      if (typeof buildTL === 'function') buildTL();
      if (typeof save === 'function') save();
    });
    say('Hold x' + n + ' applied to ' + list.length + ' frame(s)');
  }
  window.__fwApplyRangeHold = applyRangeHold;

  function updateExposureInfo() {
    var out = $('fwExposureInfo');
    if (!out || typeof frames === 'undefined') return;
    var f = frames[cur.f];
    if (!f) { out.textContent = ''; return; }
    var bi = f.beat ? beatInfo(f.beat) : null;
    var tr = null;
    try {
      var s = (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null;
      if (window.AvaTimeline && s) tr = window.AvaTimeline.getLayerTrack(s, cur.l);
    } catch (e) {}
    var keyFrames = (tr && Array.isArray(tr.keyframes)) ? tr.keyframes.map(function (k) { return +k.f; }) : [];
    var isKey = keyFrames.indexOf(cur.f) >= 0;
    var interp = false;
    try {
      if (tr && keyFrames.length) {
        if (Array.isArray(tr.spans)) {
          interp = tr.spans.some(function (sp) { return sp && +sp.from <= cur.f && cur.f < +sp.to && sp.kind !== 'hold'; });
        } else {
          var prev = -1, next = -1;
          keyFrames.forEach(function (kf) { if (kf <= cur.f) prev = kf; else if (next < 0) next = kf; });
          interp = prev >= 0 && next >= 0;
        }
      }
    } catch (e) {}
    var parts = ['Frame ' + (cur.f + 1) + '/' + frames.length];
    parts.push('hold x' + (f.h || 1));
    if (bi) parts.push('beat: ' + bi.label);
    else if (f.label) parts.push('label: ' + f.label);
    if (isKey) parts.push('layer key');
    else if (interp) parts.push('interpolated');
    else parts.push('held drawing');
    var selN = (typeof window.__frameSelIndices === 'function') ? window.__frameSelIndices().length : 0;
    if (selN > 1) {
      parts.push(selN + ' selected');
      var selBeats = [];
      try {
        (window.__frameSelIndices ? window.__frameSelIndices() : []).forEach(function (ix) {
          var ff = frames[ix];
          if (ff && ff.beat && beatInfo(ff.beat) && selBeats.indexOf(beatInfo(ff.beat).label) < 0) selBeats.push(beatInfo(ff.beat).label);
        });
      } catch (e) {}
      if (selBeats.length) parts.push('selected beats: ' + selBeats.join(', '));
    }
    out.textContent = parts.join(' | ');
    out.style.color = bi ? bi.color : 'var(--mu)';
  }

  /* Decorate frame cards with held / interpolated / key distinctions after the
     timeline engine has drawn its own markers. */
  function decorateExposureCards() {
    var t = $('tl');
    if (!t || typeof frames === 'undefined') return;
    for (var i = 0; i < frames.length && i < t.children.length; i++) {
      var f = frames[i], d = t.children[i];
      if (!f || !d || !d.classList) continue;
      var fm = d._fm || null;
      var bi = f.beat ? beatInfo(f.beat) : null;
      var held = (+f.h || 1) > 1;
      var isKey = !!(fm && fm.ky && fm.ky.classList.contains('on'));
      var isInterp = !!(fm && fm.sp && /span/.test(fm.sp.className) && !/hold/.test(fm.sp.className));
      d.classList.toggle('held', held);
      d.classList.toggle('hasbeat', !!(bi || f.beat || f.label));
      d.classList.toggle('keyframe', isKey);
      d.classList.toggle('interp', isInterp && !isKey);
      if (bi) {
        d.style.setProperty('--beat-color', f.labelColor || bi.color);
        d.dataset.beat = bi.short;
      } else {
        d.style.removeProperty('--beat-color');
        delete d.dataset.beat;
      }
      if (fm && fm.mk) {
        var bt = fm.mk.querySelector('.fbeat');
        if (!bt) {
          bt = document.createElement('span');
          bt.className = 'fbeat';
          fm.mk.appendChild(bt);
        }
        var txt = bi ? bi.short : (f.label ? String(f.label).slice(0, 3).toUpperCase() : '');
        if (bi || f.label) {
          bt.textContent = txt;
          bt.style.display = 'inline-flex';
          bt.style.background = beatColor(f);
          bt.style.color = '#0c1117';
        } else {
          bt.style.display = 'none';
          bt.textContent = '';
        }
      }
    }
  }
  window.__fwDecorateExposure = decorateExposureCards;

  /* ---------------------------------------------------------------------
     Symbols: proportional lock, break-link for one instance, replace-all.
  --------------------------------------------------------------------- */
  function symScaleX(m, s) {
    if (m) return m.symZ == null ? 1 : Math.max(0.05, +m.symZ || 1);
    return s && s.z != null ? Math.max(0.05, +s.z || 1) : 1;
  }
  function symScaleY(m, s) {
    if (m) return m.symSY == null ? symScaleX(m, s) : Math.max(0.05, +m.symSY || 1);
    return s && s.sy != null ? Math.max(0.05, +s.sy || 1) : symScaleX(m, s);
  }
  function syncSymbolExtras() {
    if (typeof LM === 'undefined' || !LM) return;
    var m = LM[cur.l];
    var isInst = !!(m && m.type === 'symbol');
    var s = isInst ? (typeof symFind === 'function' ? (symFind(m.symId) || symCurrent()) : null) : (typeof symCurrent === 'function' ? symCurrent() : null);
    var sx = isInst ? symScaleX(m) : (s ? symScaleX(null, s) : 1);
    var sy = isInst ? symScaleY(m) : (s ? symScaleY(null, s) : 1);
    var zx = $('symZ'), zy = $('symSY'), lock = $('symProp');
    if (zx && document.activeElement !== zx) zx.value = String(Math.round(sx * 100));
    if (zy && document.activeElement !== zy) zy.value = String(Math.round(sy * 100));
    if (lock) {
      var locked = isInst ? (m.symProp !== false) : true;
      lock.checked = locked;
      lock.disabled = !s;
    }
    var bb = $('symBreak');
    if (bb) bb.disabled = !isInst;
    var ra = $('symReplaceAll');
    if (ra) ra.disabled = !isInst;
    var rt = $('symReplaceTo');
    if (rt) {
      var sig = (UP && UP.syms ? UP.syms.map(function (q) { return (q.id || '') + ':' + (q.n || ''); }).join('|') : '');
      if (rt.dataset.sig !== sig) {
        rt.dataset.sig = sig;
        var list = (UP && UP.syms) || [];
        rt.innerHTML = list.length ? list.map(function (q, i) {
          return '<option value="' + i + '">' + String(q.n || ('Symbol ' + (i + 1))).replace(/</g, '&lt;') + '</option>';
        }).join('') : '<option value="">(no symbols)</option>';
        var curIdx = s ? list.indexOf(s) : -1;
        if (curIdx >= 0) rt.value = String(curIdx);
      }
    }
  }
  window.__fwSyncSymbolExtras = syncSymbolExtras;
  if (typeof window.syncUI === 'function') {
    var _origSyncUI = window.syncUI;
    window.syncUI = function () { var r = _origSyncUI.apply(this, arguments); try { syncSymbolExtras(); } catch (e) {} return r; };
  }
  function bindSymbolScaleInputs() {
    var zx = $('symZ'), zy = $('symSY'), lock = $('symProp');
    if (!zx || !zy || zx.dataset.fwBound === '1') return;
    zx.dataset.fwBound = '1'; zy.dataset.fwBound = '1';
    var mirror = function (src, dst) {
      if (procBlocked()) return;
      if (lock && lock.checked) dst.value = src.value;
    };
    zx.addEventListener('input', function () { mirror(zx, zy); });
    zy.addEventListener('input', function () { mirror(zy, zx); });
    if (lock) lock.addEventListener('change', function () {
      if (lock.checked && zx.value !== zy.value) { zy.value = zx.value; zx.dispatchEvent(new Event('input')); }
    });
  }
  function symBreakCurrent() {
    if (procBlocked()) return;
    var m = (typeof LM !== 'undefined' && LM) ? LM[cur.l] : null;
    if (!m || m.type !== 'symbol') return say('Select a symbol instance layer first');
    if (typeof symFind !== 'function' || typeof drawSymbolLayer !== 'function') return say('Symbol renderer unavailable');
    var s = symFind(m.symId);
    if (!s) return say('This instance points to a missing symbol definition');
    var li = cur.l;
    wsRun('Break symbol link', function () {
      for (var fi = 0; fi < frames.length; fi++) {
        var fr = frames[fi];
        if (!fr) continue;
        var old = fr.c[li];
        var c = mk();
        var x = c.getContext('2d');
        try { drawSymbolLayer(x, m, li, fr, 0, 0, fi, [1, 0, 0, 1, 0, 0]); } catch (e) {}
        if (old && old._t) c._t = old._t.slice();
        fr.c[li] = c;
      }
      m.type = 'raster';
      delete m.symId; delete m.symX; delete m.symY; delete m.symZ; delete m.symSY;
      delete m.symA; delete m.symRate; delete m.symOff; delete m.symOp; delete m.symLoop;
      delete m.symBtnState; delete m.symProp;
      if (typeof markAllThumbs === 'function') markAllThumbs();
      if (typeof buildTL === 'function') buildTL();
      if (typeof save === 'function') save();
    });
    if (typeof render === 'function') render();
    if (typeof sync === 'function') sync();
    say('Broke symbol link: baked ' + frames.length + ' frame(s) into an independent raster layer');
  }
  window.__fwBreakSymbolLink = symBreakCurrent;

  function symReplaceEverywhere() {
    if (procBlocked()) return;
    var m = (typeof LM !== 'undefined' && LM) ? LM[cur.l] : null;
    if (!m || m.type !== 'symbol') return say('Select the symbol instance whose link should be replaced');
    var list = (UP && UP.syms) || [];
    var rt = $('symReplaceTo');
    var target = rt ? list[+rt.value] : null;
    if (!target) return say('Pick a target symbol to replace with');
    var fromId = m.symId;
    if (!fromId) return say('Current instance has no symbol link');
    if (target.id === fromId) return say('Pick a different target symbol');
    var count = 0, sceneEdits = [], nestedEdits = [];
    var scenes = (typeof SC !== 'undefined' && Array.isArray(SC) && SC.length) ? SC : [SC[si]];
    scenes.forEach(function (sc) {
      ((sc && sc.LM) || []).forEach(function (lm) {
        if (lm && lm.type === 'symbol' && lm.symId === fromId) {
          sceneEdits.push({ lm: lm, from: fromId, to: target.id });
          lm.symId = target.id; count++;
        }
      });
    });
    list.forEach(function (def) {
      var changed = false;
      (def.srcLM || []).forEach(function (lm) {
        if (lm && lm.type === 'symbol' && lm.symId === fromId) {
          nestedEdits.push({ def: def, lm: lm, from: fromId, to: target.id, oldFrames: Array.isArray(def.frames) ? def.frames.slice() : [], hadFrames: Array.isArray(def.frames), oldCanvas: def._canvas, hadCanvas: !!def._canvas });
          lm.symId = target.id; count++; changed = true;
        }
      });
      if (changed) { def.frames = []; delete def._canvas; }
    });
    if (count) {
      hist.push({ f: cur.f, l: cur.l, cmd: 'symreplace', label: 'Replace symbol everywhere', sceneEdits: sceneEdits, nestedEdits: nestedEdits });
      if (hist.length > 24) hist.shift();
      redo = [];
    }
    if (typeof markAllThumbs === 'function') markAllThumbs();
    if (typeof render === 'function') render();
    if (typeof sync === 'function') sync();
    if (typeof save === 'function') save();
    say('Replaced ' + count + ' instance link(s)' + (count ? ' with ' + (target.n || 'target symbol') : ''));
  }
  window.__fwReplaceSymbolEverywhere = symReplaceEverywhere;

  /* ---------------------------------------------------------------------
     Non-destructive vector stroke cleanup.
  --------------------------------------------------------------------- */
  function smoothStrokePoints(base, amount, closed) {
    var n = base.length;
    var pts = base.map(function (p) { return p.slice(0, 8); });
    var amt = Math.max(0, Math.min(1, amount / 100));
    if (amt <= 0 || n < 3) return pts;
    var iterations = Math.max(1, Math.round(amt * 5));
    for (var it = 0; it < iterations; it++) {
      var prev = pts.map(function (p) { return p.slice(); });
      for (var i = 0; i < n; i++) {
        if (!closed && (i === 0 || i === n - 1)) continue;
        var a = prev[(i - 1 + n) % n], b = prev[i], c = prev[(i + 1) % n];
        pts[i][0] = b[0] * (1 - 2 * amt) + (a[0] + c[0]) * amt;
        pts[i][1] = b[1] * (1 - 2 * amt) + (a[1] + c[1]) * amt;
      }
    }
    pts.forEach(function (p) { if (p.length > 3) { p[3] = 0; p[4] = 0; p[5] = 0; p[6] = 0; } });
    return pts;
  }
  function cleanupTargets(list) {
    var sel = (window.__PATH && Array.isArray(window.__PATH.sels)) ? window.__PATH.sels.slice() : [];
    if (!sel.length && window.__PATH && window.__PATH.sel >= 0 && list[window.__PATH.sel]) sel = [window.__PATH.sel];
    sel = sel.filter(function (ix) { return ix >= 0 && ix < list.length; });
    if (!sel.length) { for (var i = 0; i < list.length; i++) sel.push(i); }
    return sel;
  }
  function applyStrokeCleanup() {
    if (procBlocked()) return;
    if (typeof pathList !== 'function' || typeof vecPush !== 'function') return say('Vector tools unavailable');
    var list = pathList();
    if (!list.length) return say('No vector strokes on the active frame/layer');
    var scale = Math.max(0.25, Math.min(3, (+(($('fwCleanWidth') || {}).value) || 100) / 100));
    var smooth = Math.max(0, Math.min(100, +(($('fwCleanSmooth') || {}).value) || 0));
    var useColor = !!($('fwCleanUseColor') && $('fwCleanUseColor').checked);
    var color = ($('fwCleanColor') && $('fwCleanColor').value) || '#16202b';
    var targets = cleanupTargets(list);
    vecPush();
    targets.forEach(function (ix) {
      var s = list[ix];
      if (!s || !Array.isArray(s.p) || s.p.length < 2) return;
      if (!s._clean) s._clean = { p: cloneJSON(s.p), w: +s.w || 6, c: s.c || '#16202b' };
      s.cleanup = { widthScale: scale, smooth: smooth, useColor: useColor, color: color };
      s.w = Math.max(0.5, (+s._clean.w || 6) * scale);
      s.c = useColor ? color : (s._clean.c || '#16202b');
      s.p = smooth > 0 ? smoothStrokePoints(s._clean.p, smooth, !!s.closed) : cloneJSON(s._clean.p);
    });
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    var st = $('fwCleanStatus');
    if (st) st.textContent = 'Cleanup applied to ' + targets.length + ' stroke(s): width ' + Math.round(scale * 100) + '%, smooth ' + smooth + '%' + (useColor ? ', color ' + color : '');
    say('Stroke cleanup applied to ' + targets.length + ' stroke(s) (non-destructive; Reset restores base)');
  }
  function resetStrokeCleanup() {
    if (procBlocked()) return;
    if (typeof pathList !== 'function' || typeof vecPush !== 'function') return;
    var list = pathList();
    if (!list.length) return say('No vector strokes on the active frame/layer');
    var targets = cleanupTargets(list);
    vecPush();
    targets.forEach(function (ix) {
      var s = list[ix];
      if (!s || !s._clean) return;
      s.p = cloneJSON(s._clean.p);
      s.w = s._clean.w;
      s.c = s._clean.c;
      delete s._clean; delete s.cleanup;
    });
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    var st = $('fwCleanStatus');
    if (st) st.textContent = 'Cleanup reset to original stroke geometry/style on ' + targets.length + ' stroke(s)';
    say('Stroke cleanup reset to original geometry/style');
  }
  window.__fwApplyStrokeCleanup = applyStrokeCleanup;
  window.__fwResetStrokeCleanup = resetStrokeCleanup;

  /* ---------------------------------------------------------------------
     Side-by-side comparison: previous key / next key / reference image.
  --------------------------------------------------------------------- */
  function frameHasContent(f) {
    if (!f) return false;
    if (f.label || f.beat || f.poseKey) return true;
    if (f.v && Object.keys(f.v).length) return true;
    if (f.rig && Object.keys(f.rig).length) return true;
    for (var i = 0; i < (f.c || []).length; i++) {
      var c = f.c[i];
      if (!c || !c.getContext) continue;
      try {
        var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        for (var k = 3; k < d.length; k += 64) if (d[k] > 0) return true;
      } catch (e) { return true; }
    }
    return false;
  }
  function compareNeighbor(dir) {
    for (var step = 1; step < frames.length; step++) {
      var ix = ((cur.f + dir * step) % frames.length + frames.length) % frames.length;
      if (ix === cur.f) break;
      var f = frames[ix];
      if (f && (f.beat || f.poseKey || f.label)) return ix;
    }
    var simple = cur.f + dir;
    if (simple >= 0 && simple < frames.length && simple !== cur.f) return simple;
    return -1;
  }
  function drawCompare() {
    var cv = $('fwCompareCv');
    if (!cv || typeof frames === 'undefined' || !frames[cur.f]) return;
    var on = $('fwCompareOn');
    var box = $('fwCompareBody');
    if (box) box.style.display = (on && on.checked) ? 'block' : (on ? 'none' : box.style.display);
    if (on && !on.checked) return;
    var g = cv.getContext('2d');
    var w = cv.width, h = cv.height, half = Math.floor(w / 2);
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#11161c'; g.fillRect(0, 0, w, h);
    var labelL = 'Current f' + (cur.f + 1);
    try { g.drawImage(cvOwner || (typeof document !== 'undefined' ? document.getElementById('cv') : null), 0, 0, half - 2, h); } catch (e) {}
    var mode = ($('fwCompareMode') && $('fwCompareMode').value) || 'prev';
    var labelR = '';
    var srcCv = null;
    if (mode === 'ref') {
      var ref = (typeof REF !== 'undefined' ? REF : null) || window.REF || null;
      if (ref) {
        srcCv = document.createElement('canvas'); srcCv.width = half - 2; srcCv.height = h;
        var rg = srcCv.getContext('2d');
        rg.fillStyle = '#20262e'; rg.fillRect(0, 0, srcCv.width, srcCv.height);
        var sc = Math.min(srcCv.width / (ref.width || W), srcCv.height / (ref.height || H));
        rg.drawImage(ref, (srcCv.width - (ref.width || W) * sc) / 2, (srcCv.height - (ref.height || H) * sc) / 2, (ref.width || W) * sc, (ref.height || H) * sc);
        labelR = 'Reference image';
      } else labelR = 'No reference image';
    } else {
      var ix = compareNeighbor(mode === 'next' ? 1 : -1);
      if (ix >= 0) {
        var fr = frames[ix];
        srcCv = document.createElement('canvas'); srcCv.width = half - 2; srcCv.height = h;
        var cg = srcCv.getContext('2d');
        try {
          var tmp = mk(), tx = tmp.getContext('2d');
          if (typeof window.compose === 'function') window.compose(fr, tx, { tFloat: ix });
          else if (typeof compose === 'function') compose(fr, tx, { tFloat: ix });
          cg.fillStyle = (typeof bg !== 'undefined' ? bg : '#fff'); cg.fillRect(0, 0, srcCv.width, srcCv.height);
          cg.drawImage(tmp, 0, 0, srcCv.width, srcCv.height);
        } catch (e) {}
        var fb = fr.beat ? beatInfo(fr.beat) : null;
        labelR = (mode === 'next' ? 'Next' : 'Previous') + ' key f' + (ix + 1) + (fb ? ' ' + fb.short : '') + (fr.h > 1 ? ' x' + fr.h : '');
      } else labelR = mode === 'next' ? 'No next key' : 'No previous key';
    }
    if (srcCv) { try { g.drawImage(srcCv, half + 2, 0, w - half - 2, h); } catch (e) {} }
    g.strokeStyle = '#7df9ff'; g.lineWidth = 1; g.beginPath(); g.moveTo(half, 0); g.lineTo(half, h); g.stroke();
    g.font = '10px monospace';
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 0, 88, 13); g.fillRect(half + 2, 0, Math.min(w - half - 2, 140), 13);
    g.fillStyle = '#e8eef5'; g.fillText(labelL, 3, 10); g.fillText(labelR, half + 5, 10);
  }
  var cvOwner = null;
  window.__fwDrawCompare = drawCompare;

  /* ---------------------------------------------------------------------
     Action beats / quick squash, stretch, smear and reset on current frame.
  --------------------------------------------------------------------- */
  function isRigLayerActive() {
    try { return typeof isRig === 'function' && isRig(cur.l); } catch (e) { return false; }
  }
  function quickDeform(kind) {
    if (procBlocked()) return;
    if (isRigLayerActive()) {
      var btn = kind === 'squash' ? $('rigSq') : kind === 'stretch' ? $('rigSt') : kind === 'reset' ? $('rigScR') : null;
      if (btn) {
        wsRun(kind === 'reset' ? 'Reset quick deformation' : (kind === 'stretch' ? 'Quick stretch' : 'Quick squash'), function () { btn.click(); });
        return;
      }
    }
    if (kind === 'smear') {
      if (cur.f >= frames.length - 1) return say('Make a next frame first for a smear frame');
      var sm = $('smear');
      if (sm) {
        wsRun('Smear frame', function () { sm.click(); });
        say('Smear frame added after current frame');
      } else say('Smear tool unavailable');
      return;
    }
    if (typeof window.__currentLayerMatrix !== 'function' || typeof window.__setLayerMatrixKey !== 'function' || typeof window.__timelineEdit !== 'function') return say('Transform timeline unavailable');
    var m = window.__currentLayerMatrix(cur.l, cur.f) || [1, 0, 0, 1, 0, 0];
    var sx = 1.15, sy = 0.85;
    if (kind === 'stretch') { sx = 0.86; sy = 1.22; }
    else if (kind === 'reset') { sx = 1; sy = 1; }
    var nm = (kind === 'reset') ? [1, 0, 0, 1, 0, 0] : [m[0] * sx, m[1] * sx, m[2] * sy, m[3] * sy, m[4], m[5]];
    window.__timelineEdit(kind === 'reset' ? 'Reset quick deformation' : (kind === 'stretch' ? 'Quick stretch' : 'Quick squash'), function () {
      window.__setLayerMatrixKey(cur.f, cur.l, nm, 'easeinout');
    });
    if (typeof sync === 'function') sync();
    say((kind === 'reset' ? 'Reset deformation' : kind === 'stretch' ? 'Stretch' : 'Squash') + ' keyed on layer at frame ' + (cur.f + 1));
  }
  window.__fwQuickDeform = quickDeform;

  /* ---------------------------------------------------------------------
     Waveform cue decoration (beats and clip names beside tracks).
  --------------------------------------------------------------------- */
  /* ---------------------------------------------------------------------
     Waveform cue editing: drag beat/FX cues with frame snapping + cue bar.
  --------------------------------------------------------------------- */
  var cueDragBase = null;
  function cueMetrics() {
    var w = document.getElementById('wave');
    if (!w) return null;
    var s = (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null;
    if (!s) return null;
    var fr = Array.isArray(s.frames) ? s.frames : ((typeof frames !== 'undefined' && frames) ? frames : []);
    var fps = (+s.fps) || (typeof fpsValue === 'function' ? fpsValue() : 12) || 12;
    var Wc = w.width || w.clientWidth || 600, Hc = w.height || w.clientHeight || 44;
    var r = w.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    var totalDur = fr.reduce(function (a, f) { return a + Math.max(1, +((f && f.h) || 1)); }, 0) / fps;
    if (!(totalDur > 0)) totalDur = 1;
    function xForSec(t) { return (t / Math.max(0.001, totalDur)) * Wc; }
    function secAtX(x) { return (x / Wc) * totalDur; }
    function timeOfFrame(fi) {
      var t = 0;
      for (var i = 0; i < fi && i < fr.length; i++) t += Math.max(1, +((fr[i] && fr[i].h) || 1)) / fps;
      return t;
    }
    return { w: w, s: s, fr: fr, fps: fps, Wc: Wc, Hc: Hc, r: r, totalDur: totalDur, xForSec: xForSec, secAtX: secAtX, timeOfFrame: timeOfFrame };
  }
  function cueEventPos(m, e) {
    var sx = m.Wc / Math.max(1, m.r.width), sy = m.Hc / Math.max(1, m.r.height);
    return { x: Math.max(0, Math.min(m.Wc, (e.clientX - m.r.left) * sx)), y: Math.max(0, Math.min(m.Hc, (e.clientY - m.r.top) * sy)) };
  }
  function cueFrameAtX(m, x) {
    var t = m.secAtX(x), acc = 0, fr = m.fr, fps = m.fps;
    for (var i = 0; i < fr.length; i++) {
      acc += Math.max(1, +((fr[i] && fr[i].h) || 1)) / fps;
      if (t <= acc + 1e-9) return i;
    }
    return Math.max(0, fr.length - 1);
  }
  function cueBoundaryAtX(m, x) {
    var best = 0, bd = 1e9;
    for (var i = 0; i <= m.fr.length; i++) {
      var bx = m.xForSec(m.timeOfFrame(i));
      var d = Math.abs(x - bx);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function cueDurationFrames(m, start, end) {
    var dur = 0;
    for (var i = start; i < end && i < m.fr.length; i++) dur += Math.max(1, +((m.fr[i] && m.fr[i].h) || 1)) / m.fps;
    if (dur <= 0 && m.fr[start]) dur = Math.max(1, +((m.fr[start] && m.fr[start].h) || 1)) / m.fps;
    return Math.max(1 / m.fps, dur);
  }
  function cueOptions() {
    var m = cueMetrics();
    if (!m) return [];
    var opts = [];
    m.fr.forEach(function (f, i) {
      if (f && f.beat) {
        var bi = beatInfo(f.beat);
        var bn = bi ? (bi.label || bi.name || bi.short) : f.beat;
        opts.push({ value: 'beat:' + i, label: 'Beat f' + (i + 1) + ' ? ' + bn + (f.label ? (' (' + f.label + ')') : '') });
      }
    });
    var fxArr = m.s.fx || [];
    fxArr.forEach(function (c, i) {
      if (!c) return;
      opts.push({ value: 'fx:' + i, label: 'FX f' + ((+c.f || 0) + 1) + ' ? ' + (c.n || c.name || 'FX') + ' ? ' + (+c.dur || 0.4).toFixed(2) + 's' });
    });
    var wmArr = Array.isArray(m.s.waveMarkers) ? m.s.waveMarkers : [];
    wmArr.forEach(function (mk, i) {
      if (!mk) return;
      opts.push({ value: 'marker:' + i, label: 'Marker f' + ((+mk.f || 0) + 1) + ' ? ' + (mk.label || mk.n || 'Marker') });
    });
    return opts;
  }
  function fillCueInputs(force) {
    var sel = document.getElementById('fwCueSel');
    if (!sel) return;
    var bar = document.getElementById('fwCueBar');
    var ae = document.activeElement;
    if (bar && !force && ae && bar.contains(ae) && ae.tagName === 'INPUT') return;
    var nameEl = document.getElementById('fwCueName'), frEl = document.getElementById('fwCueFrame'), durEl = document.getElementById('fwCueDur');
    var fiEl = document.getElementById('fwCueFadeIn'), foEl = document.getElementById('fwCueFadeOut'), colEl = document.getElementById('fwCueColor');
    var m = cueMetrics();
    var val = sel.value;
    if (!val || !m) {
      if (nameEl) nameEl.value = '';
      if (frEl) frEl.value = '';
      if (durEl) { durEl.value = ''; durEl.disabled = true; }
      if (fiEl) { fiEl.value = ''; fiEl.disabled = true; }
      if (foEl) { foEl.value = ''; foEl.disabled = true; }
      return;
    }
    var parts = val.split(':'), kind = parts[0], idx = +parts[1];
    if (kind === 'beat') {
      var f = m.fr[idx];
      if (!f || !f.beat) { sel.value = ''; return; }
      if (nameEl) nameEl.value = f.label || '';
      if (frEl) frEl.value = String(idx + 1);
      if (durEl) { durEl.value = ''; durEl.disabled = true; }
      if (fiEl) { fiEl.value = ''; fiEl.disabled = true; }
      if (foEl) { foEl.value = ''; foEl.disabled = true; }
    } else if (kind === 'fx') {
      var c = (m.s.fx || [])[idx];
      if (!c) { sel.value = ''; return; }
      if (nameEl) nameEl.value = c.n || c.name || '';
      if (frEl) frEl.value = String((+c.f || 0) + 1);
      if (durEl) { durEl.disabled = false; durEl.value = (+c.dur || 0.4).toFixed(2); }
      if (fiEl) { fiEl.disabled = false; fiEl.value = (+c.fadeIn || 0).toFixed(2); }
      if (foEl) { foEl.disabled = false; foEl.value = (+c.fadeOut || 0).toFixed(2); }
    } else if (kind === 'marker') {
      var wmArr = Array.isArray(m.s.waveMarkers) ? m.s.waveMarkers : [];
      var mk = wmArr[idx];
      if (!mk) { sel.value = ''; return; }
      if (nameEl) nameEl.value = mk.label || mk.n || '';
      if (frEl) frEl.value = String((+mk.f || 0) + 1);
      if (durEl) { durEl.value = ''; durEl.disabled = true; }
      if (fiEl) { fiEl.value = ''; fiEl.disabled = true; }
      if (foEl) { foEl.value = ''; foEl.disabled = true; }
      if (colEl) colEl.value = /^#[0-9a-fA-F]{6}$/.test(String(mk.color || '')) ? mk.color : '#c792ea';
    }
  }
  function refreshCueBar(force) {
    var sel = document.getElementById('fwCueSel');
    if (!sel) return;
    var opts = cueOptions();
    var sig = opts.map(function (o) { return o.value + '|' + o.label; }).join(';;');
    var want = window.__fwCueSelValue || sel.value || '';
    if (force || sel.dataset.sig !== sig) {
      sel.innerHTML = '<option value="">? select cue ?</option>' + opts.map(function (o) {
        return '<option value="' + o.value + '">' + String(o.label).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</option>';
      }).join('');
      sel.dataset.sig = sig;
      if (opts.some(function (o) { return o.value === want; })) sel.value = want;
      else if (opts.some(function (o) { return o.value === window.__fwCueSelValue; })) sel.value = window.__fwCueSelValue;
      else { sel.value = ''; window.__fwCueSelValue = ''; }
    }
    fillCueInputs(force);
  }
  function selectCue(value) {
    window.__fwCueSelValue = value || '';
    var sel = document.getElementById('fwCueSel');
    if (sel) {
      refreshCueBar(true);
      if (Array.prototype.some.call(sel.options, function (o) { return o.value === value; })) sel.value = value;
      fillCueInputs(true);
    }
  }
  window.__fwWaveCuePick = function (e) {
    var m = cueMetrics();
    if (!m) return null;
    var p = cueEventPos(m, e);
    var wmArr = Array.isArray(m.s.waveMarkers) ? m.s.waveMarkers : [];
    var markerLaneTop = m.Hc >= 60 ? 52 : Math.max(0, m.Hc - 12);
    if (p.y >= markerLaneTop && wmArr.length) {
      for (var mi = wmArr.length - 1; mi >= 0; mi--) {
        var mk = wmArr[mi];
        if (!mk) continue;
        var mfi = Math.max(0, Math.min(m.fr.length - 1, Math.round(+mk.f || 0)));
        var mx = m.xForSec(m.timeOfFrame(mfi));
        var mw = Math.max(14, Math.min(76, String(mk.label || 'M').length * 5.4 + 20));
        if (p.x >= mx - 6 && p.x <= mx + mw) return { kind: 'marker', index: mi };
      }
    }
    var fxArr = m.s.fx || [];
    if (p.y >= 24 && p.y <= 46) {
      for (var ci = fxArr.length - 1; ci >= 0; ci--) {
        var c = fxArr[ci];
        if (!c || !c.d) continue;
        var start = Math.max(0, Math.min(m.fr.length - 1, +c.f || 0));
        var ts = m.timeOfFrame(start);
        var x0 = m.xForSec(ts), x1 = m.xForSec(ts + Math.max(0.02, +c.dur || 0.4));
        if (x1 - x0 < 4) x1 = x0 + 4;
        if (p.x >= x0 - 5 && p.x <= x1 + 6) {
          var mode = (p.x >= x1 - 6 && (x1 - x0) > 10) ? 'resize' : 'move';
          return { kind: 'fx', index: ci, mode: mode };
        }
      }
    }
    if (p.y <= 16) {
      var best = -1, bd = 1e9;
      for (var fi = 0; fi < m.fr.length; fi++) {
        var f = m.fr[fi];
        if (!f || !f.beat) continue;
        var bx = m.xForSec(m.timeOfFrame(fi));
        var d = Math.abs(p.x - bx);
        if (p.x >= bx - 5 && p.x <= bx + 46 && d < bd) { bd = d; best = fi; }
      }
      if (best >= 0) {
        var baseBeats = m.fr.map(function (f) { return (f && f.beat) || ''; });
        return { kind: 'beat', src: best, baseBeats: baseBeats };
      }
    }
    return null;
  };
  window.__fwWaveCueSelect = function (cue) {
    if (!cue) return;
    if (cue.kind === 'beat') selectCue('beat:' + cue.src);
    else if (cue.kind === 'fx') selectCue('fx:' + cue.index);
    else if (cue.kind === 'marker') selectCue('marker:' + cue.index);
  };
  window.__fwWaveCueBegin = function () {
    cueDragBase = (typeof window.__wsBefore === 'function') ? window.__wsBefore() : null;
  };
  window.__fwWaveCueDrag = function (e, cue) {
    var m = cueMetrics();
    if (!m || !cue) return false;
    var p = cueEventPos(m, e);
    if (cue.kind === 'marker') {
      var wmArr = Array.isArray(m.s.waveMarkers) ? m.s.waveMarkers : null;
      var mk = wmArr && wmArr[cue.index];
      if (!mk) return false;
      mk.f = Math.max(0, Math.min(m.fr.length - 1, cueFrameAtX(m, p.x)));
      return true;
    }
    if (cue.kind === 'beat') {
      if (!Array.isArray(cue.baseBeats)) return false;
      var tgt = Math.max(0, Math.min(m.fr.length - 1, cueFrameAtX(m, p.x)));
      for (var i = 0; i < m.fr.length; i++) {
        if (!m.fr[i]) continue;
        var b = cue.baseBeats[i] || '';
        if (b) m.fr[i].beat = b; else delete m.fr[i].beat;
      }
      var src = Math.max(0, Math.min(m.fr.length - 1, cue.src | 0));
      var sb = cue.baseBeats[src] || '', tb = cue.baseBeats[tgt] || '';
      if (tgt !== src) {
        if (tb) m.fr[src].beat = tb; else delete m.fr[src].beat;
        if (sb) m.fr[tgt].beat = sb; else delete m.fr[tgt].beat;
      }
      cue.lastTarget = tgt;
      return true;
    }
    if (cue.kind === 'fx') {
      var fxArr = m.s.fx || [];
      var c = fxArr[cue.index];
      if (!c) return false;
      if (cue.mode === 'resize') {
        var start = Math.max(0, Math.min(m.fr.length - 1, +c.f || 0));
        var end = cueBoundaryAtX(m, p.x);
        if (end <= start) end = start + 1;
        if (end > m.fr.length) end = m.fr.length;
        c.dur = +cueDurationFrames(m, start, end).toFixed(4);
      } else {
        c.f = Math.max(0, Math.min(m.fr.length - 1, cueFrameAtX(m, p.x)));
      }
      return true;
    }
    return false;
  };
  window.__fwWaveCueEnd = function (cue) {
    var label = 'Move cue';
    if (cue) label = cue.kind === 'beat' ? 'Move beat cue' : (cue.kind === 'marker' ? 'Move marker' : (cue.mode === 'resize' ? 'Trim FX clip' : 'Move FX clip'));
    var changed = false;
    if (typeof window.__wsCommit === 'function') changed = window.__wsCommit(cueDragBase, label);
    cueDragBase = null;
    if (cue && cue.kind === 'beat' && cue.lastTarget != null) window.__fwCueSelValue = 'beat:' + cue.lastTarget;
    if (changed) {
      try { if (typeof sync === 'function') sync(); } catch (e) {}
      try { if (typeof save === 'function') save(); } catch (e) {}
    }
    refreshCueBar(true);
    if (typeof drawWave === 'function') drawWave();
    return changed;
  };
  function applyCueBar() {
    if (typeof procBlocked === 'function' && procBlocked()) return;
    var sel = document.getElementById('fwCueSel');
    if (!sel || !sel.value) return say('Select a cue first');
    var m = cueMetrics();
    if (!m) return;
    var parts = sel.value.split(':'), kind = parts[0], idx = +parts[1];
    var nameEl = document.getElementById('fwCueName'), frEl = document.getElementById('fwCueFrame'), durEl = document.getElementById('fwCueDur');
    var fiEl = document.getElementById('fwCueFadeIn'), foEl = document.getElementById('fwCueFadeOut'), colEl = document.getElementById('fwCueColor');
    var colorIn = (colEl && colEl.value) || '#c792ea';
    var name = ((nameEl && nameEl.value) || '').trim();
    var frIn = +((frEl && frEl.value) || 0);
    var durIn = +((durEl && durEl.value) || 0);
    var fiIn = +((fiEl && fiEl.value) || 0);
    var foIn = +((foEl && foEl.value) || 0);
    var len = m.fr.length;
    if (kind === 'beat') {
      if (!m.fr[idx] || !m.fr[idx].beat) return say('Beat cue no longer exists');
      var tgt = Math.max(0, Math.min(len - 1, (frIn || idx + 1) - 1));
      wsRun('Edit beat cue', function () {
        if (tgt !== idx) {
          var sb = m.fr[idx].beat, tb = m.fr[tgt].beat || '';
          var sl = m.fr[idx].label || '', tl = m.fr[tgt].label || '';
          if (tb) m.fr[idx].beat = tb; else delete m.fr[idx].beat;
          if (sb) m.fr[tgt].beat = sb;
          if (tl) m.fr[idx].label = tl; else delete m.fr[idx].label;
          if (name) m.fr[tgt].label = name; else if (sl) m.fr[tgt].label = sl; else delete m.fr[tgt].label;
        } else {
          if (name) m.fr[tgt].label = name; else delete m.fr[tgt].label;
        }
      });
      cur.f = tgt;
      window.__fwCueSelValue = 'beat:' + tgt;
      if (typeof sync === 'function') sync();
      if (typeof save === 'function') save();
      say('Beat cue updated at frame ' + (tgt + 1));
    } else if (kind === 'fx') {
      var fxArr = m.s.fx || [];
      var c = fxArr[idx];
      if (!c) return say('FX clip no longer exists');
      var newF = Math.max(0, Math.min(len - 1, (frIn || 1) - 1));
      var newDur = Math.max(1 / m.fps, Number.isFinite(durIn) && durIn > 0 ? durIn : 0.4);
      var newFi = Math.max(0, Math.min(newDur, Number.isFinite(fiIn) ? fiIn : 0));
      var newFo = Math.max(0, Math.min(newDur - newFi, Number.isFinite(foIn) ? foIn : 0));
      wsRun('Edit FX clip', function () {
        c.n = name || 'FX';
        c.f = newF;
        c.dur = +newDur.toFixed(4);
        if (newFi > 0) c.fadeIn = +newFi.toFixed(4); else delete c.fadeIn;
        if (newFo > 0) c.fadeOut = +newFo.toFixed(4); else delete c.fadeOut;
      });
      if (typeof sync === 'function') sync();
      if (typeof save === 'function') save();
      say('FX clip updated');
    } else if (kind === 'marker') {
      var wmArr = Array.isArray(m.s.waveMarkers) ? m.s.waveMarkers : [];
      var mk = wmArr[idx];
      if (!mk) return say('Marker no longer exists');
      var mtgt = Math.max(0, Math.min(len - 1, (frIn || (+mk.f || 0) + 1) - 1));
      var mlabel = name || mk.label || ('Marker ' + (idx + 1));
      var mcolor = /^#[0-9a-fA-F]{6}$/.test(String(colorIn)) ? colorIn : '#c792ea';
      wsRun('Edit marker', function () {
        mk.f = mtgt;
        mk.label = mlabel;
        mk.color = mcolor;
      });
      cur.f = mtgt;
      window.__fwCueSelValue = 'marker:' + idx;
      if (typeof sync === 'function') sync();
      if (typeof save === 'function') save();
      say('Marker updated at frame ' + (mtgt + 1));
    }
    refreshCueBar(true);
    if (typeof drawWave === 'function') drawWave();
  }
  function deleteCueBar() {
    if (typeof procBlocked === 'function' && procBlocked()) return;
    var sel = document.getElementById('fwCueSel');
    if (!sel || !sel.value) return say('Select a cue first');
    var m = cueMetrics();
    if (!m) return;
    var parts = sel.value.split(':'), kind = parts[0], idx = +parts[1];
    if (kind === 'beat') {
      if (!m.fr[idx] || !m.fr[idx].beat) return say('Beat cue no longer exists');
      wsRun('Delete beat cue', function () { delete m.fr[idx].beat; });
      say('Deleted beat cue at frame ' + (idx + 1));
    } else if (kind === 'fx') {
      var fxArr = m.s.fx || [];
      if (!fxArr[idx]) return say('FX clip no longer exists');
      wsRun('Delete FX clip', function () { fxArr.splice(idx, 1); });
      say('Deleted FX clip');
    } else if (kind === 'marker') {
      var wmArr = Array.isArray(m.s.waveMarkers) ? m.s.waveMarkers : [];
      if (!wmArr[idx]) return say('Marker no longer exists');
      wsRun('Delete marker', function () { wmArr.splice(idx, 1); });
      say('Deleted marker');
    }
    window.__fwCueSelValue = '';
    sel.value = '';
    sel.dataset.sig = '';
    if (typeof sync === 'function') sync();
    if (typeof save === 'function') save();
    refreshCueBar(true);
    if (typeof drawWave === 'function') drawWave();
  }
  function addWaveMarker() {
    if (typeof procBlocked === 'function' && procBlocked()) return;
    var m = cueMetrics();
    if (!m) return;
    if (!Array.isArray(m.s.waveMarkers)) m.s.waveMarkers = [];
    var wm = m.s.waveMarkers;
    var f = Math.max(0, Math.min(m.fr.length - 1, (typeof cur !== 'undefined' && cur && +cur.f) || 0));
    for (var i = 0; i < wm.length; i++) {
      if (wm[i] && (+wm[i].f || 0) === f) {
        selectCue('marker:' + i);
        say('Marker already exists at frame ' + (f + 1));
        if (typeof drawWave === 'function') drawWave();
        return;
      }
    }
    var nameEl = document.getElementById('fwCueName');
    var colorEl = document.getElementById('fwCueColor');
    var label = ((nameEl && nameEl.value) || '').trim() || ('Marker ' + (wm.length + 1));
    var color = /^#[0-9a-fA-F]{6}$/.test(String((colorEl && colorEl.value) || '')) ? colorEl.value : '#c792ea';
    var idx = wm.length;
    wsRun('Add marker', function () { wm.push({ f: f, label: label, color: color }); });
    selectCue('marker:' + idx);
    if (typeof sync === 'function') sync();
    if (typeof save === 'function') save();
    if (typeof drawWave === 'function') drawWave();
    say('Added marker "' + label + '" at frame ' + (f + 1));
  }
  window.__fwWaveMarkerAdd = addWaveMarker;
  window.__fwRefreshCueBar = refreshCueBar;
  function decorateWave(g, Wc, Hc, s, fps, totalDur, xForSec) {
    if (!g || !s || !Array.isArray(s.frames)) return;
    var framesArr = s.frames;
    var t = 0;
    g.save();
    g.font = '9px monospace';
    g.textBaseline = 'top';
    var lastLabelX = -100;
    framesArr.forEach(function (f, i) {
      if (f) {
        var bi = f.beat ? beatInfo(f.beat) : null;
        if (bi || f.label) {
          var x = xForSec(t);
          var col = beatColor(f);
          g.globalAlpha = 0.9;
          g.fillStyle = col;
          g.fillRect(Math.max(0, x - 0.5), 0, 2, Hc);
          if (x - lastLabelX > 26) {
            g.globalAlpha = 0.95;
            g.fillStyle = 'rgba(9,13,18,.72)';
            var txt = bi ? bi.short : String(f.label).slice(0, 5).toUpperCase();
            g.fillRect(Math.min(Wc - 28, x + 1), 1, txt.length * 5.6 + 4, 10);
            g.fillStyle = col;
            g.fillText(txt, Math.min(Wc - 26, x + 3), 2);
            lastLabelX = x;
          }
        }
        t += ((+f.h || 1) / fps);
      }
    });
    if (Array.isArray(s.fx)) {
      s.fx.forEach(function (c) {
        if (!c || !c.d) return;
        var ts = 0;
        for (var i = 0; i < (+c.f || 0) && i < framesArr.length; i++) ts += ((+framesArr[i].h || 1) / fps);
        var x0 = xForSec(ts), x1 = xForSec(ts + (+c.dur || 0.4));
        g.globalAlpha = 0.95;
        g.strokeStyle = '#ff6b6b';
        g.strokeRect(x0, 30, Math.max(2, x1 - x0), 12);
        var nm = String(c.n || c.name || 'FX').slice(0, 6);
        if (x1 - x0 > 14) {
          g.fillStyle = 'rgba(9,13,18,.65)';
          g.fillRect(x0 + 1, 31, nm.length * 5.6 + 3, 9);
          g.fillStyle = '#ffb3b3';
          g.fillText(nm, x0 + 3, 31);
        }
      });
    }
    // queue 34 pass 2: custom editable marker lane + loop-region badge
    function frameXFor(fi) {
      var tt = 0;
      for (var k = 0; k < fi && k < framesArr.length; k++) tt += ((+framesArr[k].h || 1) / fps);
      return xForSec(tt);
    }
    var wmArr = Array.isArray(s.waveMarkers) ? s.waveMarkers : [];
    var laneTop = Hc >= 60 ? 52 : Math.max(0, Hc - 12);
    var laneH = Math.max(0, Hc - laneTop);
    var lrOn = !!window.__loopRegionMode;
    var _audSt = window.__auditionState || null;
    var audOn = !!(_audSt && _audSt.active);
    if (laneH > 0 && (wmArr.length || lrOn || audOn)) {
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(8,12,18,.76)';
      g.fillRect(0, laneTop, Wc, laneH);
      g.strokeStyle = 'rgba(125,249,255,.14)';
      g.beginPath(); g.moveTo(0, laneTop + 0.5); g.lineTo(Wc, laneTop + 0.5); g.stroke();
    }
    if (laneH > 0) {
      wmArr.forEach(function (mk, idx) {
        if (!mk) return;
        var fi = Math.max(0, Math.min(framesArr.length - 1, Math.round(+mk.f || 0)));
        var x = frameXFor(fi);
        var col = /^#[0-9a-fA-F]{6}$/.test(String(mk.color || '')) ? mk.color : '#c792ea';
        var sel = window.__fwCueSelValue === 'marker:' + idx;
        g.globalAlpha = sel ? 0.9 : 0.5;
        g.strokeStyle = col;
        g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, laneTop); g.stroke();
        g.setLineDash([]);
        g.globalAlpha = 1;
        g.fillStyle = col;
        g.beginPath(); g.moveTo(x, laneTop + 1); g.lineTo(x + 7, laneTop + 4); g.lineTo(x, laneTop + 8); g.closePath(); g.fill();
        if (sel) { g.strokeStyle = '#ffffff'; g.strokeRect(x - 1.5, laneTop + 0.5, 9, 9); }
        var lbl = String(mk.label || mk.n || ('M' + (idx + 1))).slice(0, 12);
        var tx = Math.min(Wc - (lbl.length * 5.4 + 5), x + 9);
        if (tx >= 0) {
          g.fillStyle = sel ? 'rgba(38,58,78,.95)' : 'rgba(9,13,18,.8)';
          g.fillRect(tx, laneTop + 1, lbl.length * 5.4 + 4, 9);
          g.fillStyle = col;
          g.fillText(lbl, tx + 2, laneTop + 2);
        }
      });
    }
    var _badgeLeft = Wc;
    if (laneH > 0 && lrOn) {
      var rfvEl = document.getElementById('rf'), rtvEl = document.getElementById('rt');
      var rfa = rfvEl && rfvEl.value ? Math.min(framesArr.length, Math.max(1, Math.round(+rfvEl.value))) - 1 : -1;
      var rtb = rtvEl && rtvEl.value ? Math.min(framesArr.length, Math.max(1, Math.round(+rtvEl.value))) - 1 : -1;
      var badge = (rfa >= 0 || rtb >= 0) ? ('LOOP f' + ((rfa >= 0 ? rfa : 0) + 1) + '-f' + ((rtb >= 0 ? rtb : framesArr.length - 1) + 1)) : 'LOOP REGION';
      var bw = badge.length * 5.4 + 8;
      var bx = Math.max(0, Wc - bw - 2);
      _badgeLeft = bx;
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(20,76,96,.92)';
      g.fillRect(bx, laneTop + 1.5, bw, 9.5);
      g.strokeStyle = 'rgba(125,249,255,.85)';
      g.strokeRect(bx + 0.5, laneTop + 2, bw - 1, 8.5);
      g.fillStyle = '#bff6ff';
      g.fillText(badge, bx + 4, laneTop + 2.5);
    }
    if (laneH > 0 && audOn) {
      var abadge = (_audSt.mode === 'range' ? 'AUDITION RANGE' : 'SCRUB AUDITION') + ' f' + ((+_audSt.fromFrame || 0) + 1) + '-f' + ((+_audSt.toFrame || 0) + 1) + (_audSt.loop ? ' loop' : '');
      var abw = abadge.length * 5.4 + 8;
      var abx = Math.max(2, _badgeLeft - abw - 2);
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(96,58,16,.94)';
      g.fillRect(abx, laneTop + 1.5, abw, 9.5);
      g.strokeStyle = 'rgba(255,195,110,.92)';
      g.strokeRect(abx + 0.5, laneTop + 2, abw - 1, 8.5);
      g.fillStyle = '#ffe0b0';
      g.fillText(abadge, abx + 4, laneTop + 2.5);
    }
    g.restore();
    try { refreshCueBar(); } catch (e) {}
  }
  window.__fwDecorateWave = decorateWave;

  /* ---------------------------------------------------------------------
     Export / interchange preflight + limitation reporting.
  --------------------------------------------------------------------- */
  function frameVisuallyBlank(f) {
    if (!f) return true;
    if (f.txt && f.txt.length) return false;
    if (f.v) {
      for (var vk in f.v) if (Array.isArray(f.v[vk]) && f.v[vk].length) return false;
    }
    if (f.rig) {
      for (var rk in f.rig) { var rv = f.rig[rk]; if (rv && (Array.isArray(rv) ? rv.length : (typeof rv === 'object' ? Object.keys(rv).length : true))) return false; }
    }
    for (var i = 0; i < (f.c || []).length; i++) {
      var c = f.c[i];
      if (!c || !c.getContext) continue;
      try {
        var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        for (var k = 3; k < d.length; k += 32) if (d[k] > 0) return false;
      } catch (e) { return false; }
    }
    return true;
  }
  function buildPreflight() {
    var scene = (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null;
    var fr = (scene && scene.frames) || [];
    var lm = (scene && scene.LM) || [];
    var fps = (scene && +scene.fps) || 12;
    var holds = fr.reduce(function (n, f) { return n + Math.max(1, +((f && f.h) || 1)); }, 0);
    var beats = [], labels = [];
    fr.forEach(function (f, i) { if (f && f.beat) beats.push({ f: i + 1, beat: f.beat }); if (f && f.label) labels.push({ f: i + 1, label: f.label }); });
    var symInstances = 0, missingSymbols = [], rigLayers = 0, vectorStrokes = 0, hiddenLayers = 0, guides = 0, filters = 0, masks = 0, missingSymbolSet = {};
    var firstMissingLayer = -1, firstGuideHiddenLayer = -1, firstFilteredLayer = -1, firstMaskedLayer = -1, firstRigLayer = -1, firstSymLayer = -1;
    lm.forEach(function (m, li) {
      if (!m) return;
      if (m.type === 'symbol') {
        symInstances++;
        if (firstSymLayer < 0) firstSymLayer = li;
        if (!(typeof symFind === 'function' && symFind(m.symId))) { missingSymbolSet[m.symId || '(none)'] = 1; if (firstMissingLayer < 0) firstMissingLayer = li; }
      }
      if (m.type === 'rig' || m.type === 'bone') { rigLayers++; if (firstRigLayer < 0) firstRigLayer = li; }
      if (m.v === 0) hiddenLayers++;
      if (m.guide) guides++;
      if ((m.v === 0 || m.guide) && firstGuideHiddenLayer < 0) firstGuideHiddenLayer = li;
      if (Array.isArray(m.fxStack) && m.fxStack.length) { filters += m.fxStack.length; if (firstFilteredLayer < 0) firstFilteredLayer = li; }
      else if (+m.blur || +m.chroma || +m.glow || +m.shadow || +m.tintAmt || (+m.sat !== 100 && m.sat != null) || +m.hue || (+m.bri !== 100 && m.bri != null) || (+m.con !== 100 && m.con != null) || +m.inv) { filters++; if (firstFilteredLayer < 0) firstFilteredLayer = li; }
      if ((m.mask != null) || (Array.isArray(m.masks) && m.masks.length)) { masks++; if (firstMaskedLayer < 0) firstMaskedLayer = li; }
    });
    fr.forEach(function (f) {
      if (!f || !f.v) return;
      Object.keys(f.v).forEach(function (li) { if (Array.isArray(f.v[li])) vectorStrokes += f.v[li].length; });
    });
    missingSymbols = Object.keys(missingSymbolSet);
    var audio = { dialogue: !!(scene && (scene.auD || scene.au)), music: !!(scene && (scene.au2D || scene.au2)), fxTrack: !!(scene && (scene.au3D || scene.au3)), fxClips: (scene && Array.isArray(scene.fx)) ? scene.fx.filter(function (c) { return c && (c.d || c.b); }).length : 0 };
    var issues = [];
    var firstBeatFrame = beats.length ? beats[0].f - 1 : -1;
    var firstClipFrame = -1;
    if (scene && Array.isArray(scene.fx)) { for (var ci = 0; ci < scene.fx.length; ci++) if (scene.fx[ci] && (scene.fx[ci].d || scene.fx[ci].b)) { firstClipFrame = Math.max(0, +scene.fx[ci].f || 0); break; } }
    if (!fr.length) issues.push({ level: 'error', text: 'Scene has no frames.' });
    if (!lm.length) issues.push({ level: 'error', text: 'Scene has no layers.' });
    if (missingSymbols.length) issues.push({ level: 'error', text: 'Missing symbol definition(s): ' + missingSymbols.join(', ') + '. Restore them or replace/break the instance links before export.', layer: firstMissingLayer, card: 'symbols', fix: { kind: 'breakMissing', label: 'Break missing link(s)' } });
    if (fps <= 0) issues.push({ level: 'error', text: 'FPS must be greater than zero.' });
    var blankIdx = [];
    fr.forEach(function (f, fi) { if (frameVisuallyBlank(f)) blankIdx.push(fi); });
    if (blankIdx.length) {
      var allBlank = blankIdx.length === fr.length;
      issues.push({ level: allBlank ? 'warn' : 'info', frame: blankIdx[0],
        text: (allBlank ? 'Every frame is blank; exported video will show only the background.' : blankIdx.length + ' blank frame(s): ' + blankIdx.slice(0, 10).map(function (i) { return 'f' + (i + 1); }).join(', ') + (blankIdx.length > 10 ? '...' : '') + '. Blank frames export as background-only exposures.'),
        fix: (!allBlank && blankIdx.length < fr.length) ? { kind: 'removeBlanks', label: 'Delete blank frame(s)' } : null });
    }
    if (aud.fxClips && !audio.fxTrack && !scene.au3D) issues.push({ level: 'info', frame: firstClipFrame, card: 'audio', text: 'FX clips are present; their timing is saved as frame-based clips and exported inside video/audio mix paths.' });
    if (beats.length) issues.push({ level: 'info', frame: firstBeatFrame, text: beats.length + ' beat cue(s) marked: ' + beats.slice(0, 8).map(function (b) { var bi = beatInfo(b.beat); return 'f' + b.f + ' ' + (bi ? bi.short : b.beat); }).join(', ') + (beats.length > 8 ? '...' : '') + '. Beat colors/labels are editor+PNG/HTML aids, not burned into video frames.' });
    if (guides || hiddenLayers) issues.push({ level: 'info', layer: firstGuideHiddenLayer, text: (guides + hiddenLayers) + ' guide/hidden layer(s) are omitted from exports by design.', fix: { kind: 'clearGuideHidden', label: 'Clear guide/hidden flags' } });
    if (filters) issues.push({ level: 'warn', layer: firstFilteredLayer, card: 'layerFx', text: filters + ' layer effect(s) are baked in PNG/video/HTML exports; SVG/Lottie exports may rasterize or approximate them.' });
    if (masks) issues.push({ level: 'info', layer: firstMaskedLayer, text: masks + ' masked layer(s) are baked in raster/video exports and may be flattened in Lottie/SVG.' });
    if (rigLayers) issues.push({ level: 'info', layer: firstRigLayer, text: rigLayers + ' rig layer(s): PNG/video/HTML use the shared renderer; SVG renders rig geometry but props/captions remain raster.' });
    if (symInstances) issues.push({ level: 'info', layer: firstSymLayer, card: 'symbols', text: symInstances + ' symbol instance(s) are rendered live from library definitions; breaking a link bakes frames into raster drawings.' });
    if (audio.dialogue || audio.music || audio.fxTrack || audio.fxClips) issues.push({ level: 'info', frame: firstClipFrame >= 0 ? firstClipFrame : 0, card: 'audio', text: 'Audio is preserved in project JSON and mixed into video exports; GIF/APNG have no native audio (use the WAV sidecar), and SVG/PNG export is silent.' });
    var exportsTable = [
      { format: 'Project JSON (.flipbook.json)', preserves: 'Frames, holds, layers, cameras, symbols, vectors, rigs, labels, beats, audio data', limits: 'Large embedded audio/backgrounds increase autosave size.' },
      { format: 'PNG / Spritesheet / PNG sequence', preserves: 'Current render look, timing metadata where supported', limits: 'Silent; editor overlays (onion, guides, selection) are excluded; beat labels are not burned into pixels.' },
      { format: 'WebM / MP4 video', preserves: 'Frame timing, holds, camera, layers and mixed audio', limits: 'Editor-only guides/selection excluded; codec/container support depends on browser; very large projects need time to render.' },
      { format: 'Animated GIF / APNG', preserves: 'Frame timing/holds', limits: 'No native audio; GIF limited to 256 colors (dithering used); APNG larger files.' },
      { format: 'SVG / SVG sequence', preserves: 'Vector strokes and rig geometry where possible', limits: 'Filters, masks, rig props, captions and complex effects are baked/rasterized or approximated; no audio.' },
      { format: 'Lottie JSON', preserves: 'Basic vector shapes and timeline transforms/camera', limits: 'Masks, filters, blend modes, raster/rig layers are baked as image slices; easing graphs/custom curves are approximated.' },
      { format: 'Standalone HTML playback', preserves: 'Rendered frames + timing + audio, scrubbable playback', limits: 'Flattened playback runtime, not an interactive scripted SWF/FLA runtime.' }
    ];
    return {
      scene: scene ? (scene.n || 'Scene') : 'Scene', fps: fps, frames: fr.length, exposureFrames: holds, duration: holds / Math.max(1, fps),
      layers: lm.length, hiddenLayers: hiddenLayers, guides: guides, symbols: (UP && UP.syms ? UP.syms.length : 0), symbolInstances: symInstances,
      rigLayers: rigLayers, vectorStrokes: vectorStrokes, filterEffects: filters, masks: masks, audio: audio,
      beats: beats, labels: labels, issues: issues, exports: exportsTable
    };
  }
  function preflightHTML(r) {
    var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var html = '<div style="max-width:760px;max-height:70vh;overflow:auto;font-size:12px;line-height:1.45">';
    html += '<p><b>' + esc(r.scene) + '</b> | ' + r.frames + ' frames (' + r.exposureFrames + ' exposure frames), ' + r.fps + ' fps, ' + r.duration.toFixed(2) + 's | ' + r.layers + ' layers</p>';
    html += '<p>Symbols: ' + r.symbols + ' library / ' + r.symbolInstances + ' instances | Rig layers: ' + r.rigLayers + ' | Vector strokes: ' + r.vectorStrokes + ' | Effects: ' + r.filterEffects + ' | Masks: ' + r.masks + '</p>';
    html += '<h4 style="margin:8px 0 4px">Preflight checks</h4><ul style="margin:0 0 8px 18px;padding:0">';
    if (!r.issues.length) html += '<li>No issues found. Ready for export.</li>';
    var btnCss = 'margin-left:4px;padding:1px 6px;font-size:10px;border:1px solid #4b6277;border-radius:4px;background:#152331;color:#cfe7ff;cursor:pointer';
    r.issues.forEach(function (it, ii) {
      var col = it.level === 'error' ? '#ff6b6b' : it.level === 'warn' ? '#ffd166' : '#9fd3ff';
      html += '<li style="color:' + col + ';margin-bottom:3px" data-fw-issue="' + ii + '"><b>' + it.level.toUpperCase() + ':</b> ' + esc(it.text);
      if (it.frame != null || it.layer != null) {
        var gl = 'Go to';
        if (it.frame != null) gl += ' f' + (it.frame + 1);
        if (it.layer != null) gl += (it.frame != null ? ' / ' : ' ') + 'layer ' + (it.layer + 1);
        html += ' <button type="button" data-fw-act="goto" data-fw-frame="' + (it.frame != null ? it.frame : '') + '" data-fw-layer="' + (it.layer != null ? it.layer : '') + '" data-fw-card="' + esc(it.card || '') + '" style="' + btnCss + '">' + esc(gl) + '</button>';
      }
      if (it.fix && it.fix.kind) {
        html += ' <button type="button" data-fw-act="fix" data-fw-fix="' + esc(it.fix.kind) + '" style="' + btnCss + '">' + esc(it.fix.label || 'Fix') + '</button>';
      }
      html += '</li>';
    });
    html += '</ul><h4 style="margin:8px 0 4px">Format compatibility &amp; limitations</h4><table style="width:100%;border-collapse:collapse;font-size:11px"><tr><th style="text-align:left;border-bottom:1px solid #455">Format</th><th style="text-align:left;border-bottom:1px solid #455">Preserves</th><th style="text-align:left;border-bottom:1px solid #455">Limits</th></tr>';
    r.exports.forEach(function (ex) {
      html += '<tr><td style="vertical-align:top;padding:3px 6px 3px 0;white-space:nowrap">' + esc(ex.format) + '</td><td style="vertical-align:top;padding:3px 6px 3px 0">' + esc(ex.preserves) + '</td><td style="vertical-align:top;padding:3px 0">' + esc(ex.limits) + '</td></tr>';
    });
    html += '</table><p style="margin-top:8px;color:#9aa7b5">Import limits: PSD/AI/PDF are best-effort (flattened/composite + extracted text); SWF/FLA are not executed directly (use XFL/vector scene packet or SVG/Lottie/HTML alternatives); video import is limited to Pose Capture reference.</p></div>';
    return html;
  }
  function openCardById(cardId) {
    if (!cardId) return;
    var d = document.querySelector('details.card[data-card="' + cardId + '"]');
    if (!d) return;
    var pane = d.closest ? d.closest('.phase-pane') : null;
    if (pane && pane.id) {
      var tab = document.querySelector('.phase-tabs button[data-phase="' + pane.id + '"]');
      if (tab) { try { tab.click(); } catch (e) {} }
    }
    d.open = true;
    try { d.scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }
  function preflightFixBlankFrames() {
    if (procBlocked()) return;
    var idx = [];
    (frames || []).forEach(function (f, i) { if (frameVisuallyBlank(f)) idx.push(i); });
    if (!idx.length) return say('No blank frames found');
    if (idx.length >= frames.length) return say('Cannot delete every frame; keep or draw at least one');
    if (typeof window.__removeFramesAtIndices === 'function') window.__removeFramesAtIndices(idx);
    else say('Frame delete action unavailable');
  }
  function preflightFixMissing() {
    if (procBlocked()) return;
    var n = 0;
    wsRun('Break missing symbol link(s)', function () {
      (LM || []).forEach(function (m) {
        if (m && m.type === 'symbol' && !(typeof symFind === 'function' && symFind(m.symId))) {
          m.type = 'raster';
          delete m.symId; delete m.symX; delete m.symY; delete m.symZ; delete m.symSY; delete m.symProp;
          delete m.symA; delete m.symRate; delete m.symOff; delete m.symOp; delete m.symLoop; delete m.symBlend; delete m.symBtnState;
          n++;
        }
      });
    });
    if (typeof sync === 'function') sync();
    say(n ? 'Broke ' + n + ' missing symbol link(s); layers are now editable raster layers' : 'No missing symbol links');
  }
  function preflightFixGuideHidden() {
    if (procBlocked()) return;
    var n = 0;
    wsRun('Clear guide/hidden layer flags', function () {
      (LM || []).forEach(function (m) {
        if (!m) return;
        if (m.guide) { delete m.guide; n++; }
        if (m.v === 0) { m.v = 1; n++; }
      });
    });
    if (typeof sync === 'function') sync();
    say(n ? 'Cleared ' + n + ' guide/hidden flag(s)' : 'No guide/hidden flags');
  }
  function runPreflightAction(el) {
    if (!el) return;
    var act = el.getAttribute('data-fw-act');
    if (act === 'goto') {
      var fsAttr = el.getAttribute('data-fw-frame') || '', lsAttr = el.getAttribute('data-fw-layer') || '';
      if (fsAttr !== '') { var fi = +fsAttr; if (isFinite(fi)) cur.f = Math.max(0, Math.min(frames.length - 1, fi)); }
      if (lsAttr !== '') { var li = +lsAttr; if (isFinite(li)) cur.l = Math.max(0, Math.min(LM.length - 1, li)); }
      openCardById(el.getAttribute('data-fw-card') || '');
      if (typeof sync === 'function') sync();
      say('Preflight jump: frame ' + (cur.f + 1) + ', layer ' + (cur.l + 1));
    } else if (act === 'fix') {
      var kind = el.getAttribute('data-fw-fix');
      if (kind === 'removeBlanks') preflightFixBlankFrames();
      else if (kind === 'breakMissing') preflightFixMissing();
      else if (kind === 'clearGuideHidden') preflightFixGuideHidden();
      refreshPreflightInline();
    }
  }
  window.__fwRunPreflightAction = runPreflightAction;
  window.__fwPreflight = buildPreflight;
  function showPreflight() {
    var rep = buildPreflight();
    var box = document.createElement('div');
    box.innerHTML = preflightHTML(rep);
    var host = $('fwPreflightOut');
    if (host) {
      host.innerHTML = '';
      host.appendChild(box);
      host.style.maxHeight = '220px';
      host.style.overflow = 'auto';
      host.style.fontSize = '11px';
      try { host.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    } else if (typeof show === 'function') {
      if (box.dataset.fwBound !== '1') { box.dataset.fwBound = '1'; box.addEventListener('click', function (ev) { var b = ev.target && ev.target.closest ? ev.target.closest('[data-fw-act]') : null; if (b) { ev.preventDefault(); runPreflightAction(b); } }); }
      show(box, 'Export & interchange preflight (current scene)', null);
    }
    if (typeof flash === 'function') flash('Preflight: ' + rep.issues.length + ' note(s) - ' + rep.exports.length + ' formats listed');
    return rep;
  }
  window.__fwShowPreflight = showPreflight;
  function refreshPreflightInline() {
    var host = $('fwPreflightOut');
    if (!host) return;
    var rep = buildPreflight();
    host.innerHTML = preflightHTML(rep);
    host.style.maxHeight = '220px'; host.style.overflow = 'auto'; host.style.fontSize = '11px';
  }

  /* ---------------------------------------------------------------------
     Span easing + key pose transfer (exposure sheet timing controls).
  --------------------------------------------------------------------- */
  var keyPoseClip = null;
  function contiguousSelection() {
    var list = selectedOrCurrent().slice().sort(function (a, b) { return a - b; });
    for (var i = 1; i < list.length; i++) if (list[i] !== list[i - 1] + 1) return null;
    return list;
  }
  function activeTimelineScene() { return (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null; }
  function applySpanEase() {
    if (procBlocked()) return;
    var list = contiguousSelection();
    if (!list || list.length < 2) return say('Select a contiguous frame range first');
    var a = list[0], b = list[list.length - 1];
    var sc = activeTimelineScene(), TL = window.AvaTimeline;
    if (!sc || !TL) return say('Timeline engine unavailable');
    var tr = TL.getLayerTrack(sc, cur.l);
    var keys = tr && Array.isArray(tr.keyframes) ? tr.keyframes.map(function (k) { return +k.f; }) : [];
    if (!keys.some(function (f) { return f >= a && f <= b; })) return say('Active layer has no transform keys in this range');
    var ease = ($('fwSpanEase') && $('fwSpanEase').value) || 'easeinout';
    wsRun('Apply span ease: ' + ease, function () {
      if (!TL.layerKeyAt(sc, cur.l, a)) window.__setLayerMatrixKey(a, cur.l, window.__currentLayerMatrix(cur.l, a), ease);
      if (!TL.layerKeyAt(sc, cur.l, b)) window.__setLayerMatrixKey(b, cur.l, window.__currentLayerMatrix(cur.l, b), ease);
      if (TL.setLayerEase) TL.setLayerEase(sc, cur.l, a, ease);
      TL.setLayerSpan(sc, cur.l, a, b, 'motion', ease);
    });
    if (typeof sync === 'function') sync();
    say('Span ease ' + ease + ' applied to layer on frames ' + (a + 1) + '-' + (b + 1));
  }
  function clearSpanEase() {
    if (procBlocked()) return;
    var list = contiguousSelection();
    if (!list || list.length < 2) return say('Select a contiguous frame range first');
    var a = list[0], b = list[list.length - 1];
    var sc = activeTimelineScene(), TL = window.AvaTimeline;
    if (!sc || !TL) return;
    var tr = TL.getLayerTrack(sc, cur.l);
    if (!tr || !Array.isArray(tr.spans) || !tr.spans.length) return say('No explicit spans in this range');
    wsRun('Clear span ease', function () {
      tr.spans = tr.spans.filter(function (sp) { return !sp || (+sp.to <= a || +sp.from >= b); });
      if (!tr.spans.length) delete tr.spans;
    });
    if (typeof sync === 'function') sync();
    say('Cleared explicit span on frames ' + (a + 1) + '-' + (b + 1) + ' (adjacent keys interpolate again)');
  }
  function copyPoseKey() {
    if (procBlocked()) return;
    var sc = activeTimelineScene(), TL = window.AvaTimeline;
    if (!sc || !TL) return;
    var tr = TL.getLayerTrack(sc, cur.l);
    var key = TL.layerKeyAt(sc, cur.l, cur.f);
    var props = key ? cloneJSON(key.props) : TL.fullPropsFromMatrix(window.__currentLayerMatrix(cur.l, cur.f) || [1, 0, 0, 1, 0, 0]);
    keyPoseClip = { layer: cur.l, props: props, ease: key && key.ease != null ? cloneJSON(key.ease) : 'easeinout' };
    try { localStorage.setItem('fw.keyPoseClip', JSON.stringify(keyPoseClip)); } catch (e) {}
    say('Copied pose key from ' + ((LM[cur.l] && LM[cur.l].n) || ('layer ' + (cur.l + 1))) + ' frame ' + (cur.f + 1));
  }
  function pastePoseKey() {
    if (procBlocked()) return;
    if (!keyPoseClip) { try { keyPoseClip = JSON.parse(localStorage.getItem('fw.keyPoseClip') || 'null'); } catch (e) { keyPoseClip = null; } }
    if (!keyPoseClip || !keyPoseClip.props) return say('Copy a pose key first');
    if (typeof window.__setLayerMatrixKey !== 'function' || !window.AvaTimeline) return say('Timeline engine unavailable');
    var list = selectedOrCurrent();
    var mat = window.AvaTimeline.propsToMatrix(keyPoseClip.props);
    wsRun('Paste pose key on ' + list.length + ' frame(s)', function () {
      list.forEach(function (fi) { window.__setLayerMatrixKey(fi, cur.l, mat, keyPoseClip.ease || 'easeinout'); });
    });
    if (typeof sync === 'function') sync();
    say('Pasted pose key to ' + list.length + ' selected frame(s) on active layer');
  }
  function moveKeyNext() {
    if (procBlocked()) return;
    if (cur.f >= frames.length - 1) return say('No next frame to move the key to');
    var sc = activeTimelineScene(), TL = window.AvaTimeline;
    if (!sc || !TL) return;
    var key = TL.layerKeyAt(sc, cur.l, cur.f);
    if (!key) return say('No transform key on active layer at this frame');
    var from = cur.f, to = cur.f + 1, next = cloneJSON(key.props), ease = key.ease != null ? cloneJSON(key.ease) : undefined;
    wsRun('Move pose key to next frame', function () {
      TL.removeLayerKey(sc, cur.l, from);
      window.__setLayerMatrixKey(to, cur.l, TL.propsToMatrix(next), ease);
    });
    cur.f = to;
    if (typeof sync === 'function') sync();
    say('Moved pose key from frame ' + (from + 1) + ' to ' + (to + 1));
  }
  window.__fwApplySpanEase = applySpanEase;
  window.__fwCopyPoseKey = copyPoseKey;
  window.__fwPastePoseKey = pastePoseKey;
  window.__fwMoveKeyNext = moveKeyNext;

  /* ---------------------------------------------------------------------
     On-stage action overlay: neighbor key ghost + motion arc for active layer.
  --------------------------------------------------------------------- */
  function ensureStageOverlay() {
    var wrap = document.getElementById('wrap');
    if (!wrap) return null;
    var oc = document.getElementById('fwStageOverlay');
    if (!oc) {
      oc = document.createElement('canvas');
      oc.id = 'fwStageOverlay';
      oc.setAttribute('aria-hidden', 'true');
      wrap.appendChild(oc);
    }
    if (oc.width !== W || oc.height !== H) { oc.width = W; oc.height = H; }
    return oc;
  }
  function activeKeyNeighbor(dir) {
    var sc = activeTimelineScene(), TL = window.AvaTimeline;
    var tr = sc && TL ? TL.getLayerTrack(sc, cur.l) : null;
    var keys = tr && Array.isArray(tr.keyframes) ? tr.keyframes.map(function (k) { return +k.f; }) : [];
    for (var step = 1; step < frames.length; step++) {
      var ix = cur.f + dir * step;
      if (ix < 0 || ix >= frames.length) break;
      if (keys.indexOf(ix) >= 0) return ix;
    }
    // Fallback to the frame-level beat/key neighbor used by side-by-side compare.
    for (var s2 = 1; s2 < frames.length; s2++) {
      var ix2 = ((cur.f + dir * s2) % frames.length + frames.length) % frames.length;
      if (ix2 === cur.f) break;
      var f = frames[ix2];
      if (f && (f.beat || f.poseKey || f.label)) return ix2;
    }
    var simple = cur.f + dir;
    return (simple >= 0 && simple < frames.length) ? simple : -1;
  }
  function drawActionOverlay() {
    if (typeof frames === 'undefined' || !frames || !frames.length) return;
    var oc = ensureStageOverlay();
    if (!oc) return;
    var ghost = $('fwOverlayGhost'), arc = $('fwOverlayArc');
    var showGhost = !!(ghost && ghost.checked), showArc = !!(arc && arc.checked);
    var g = oc.getContext('2d');
    g.clearRect(0, 0, W, H);
    oc.style.display = (showGhost || showArc) ? 'block' : 'none';
    if (!showGhost && !showArc) return;
    var sc = activeTimelineScene(), TL = window.AvaTimeline;
    if (showGhost) {
      var dir = ($('fwOverlayGhostDir') && +$('fwOverlayGhostDir').value) || -1;
      var ix = activeKeyNeighbor(dir);
      if (ix >= 0 && ix !== cur.f) {
        var tmp = mk(), tx = tmp.getContext('2d');
        try { compose(frames[ix], tx, { tFloat: ix, layerOnly: cur.l }); } catch (e) {}
        // Tint the ghost so it reads as an overlay, not as part of the current drawing.
        try {
          tx.save();
          tx.globalCompositeOperation = 'source-atop';
          tx.fillStyle = dir < 0 ? 'rgba(70,170,255,0.55)' : 'rgba(255,160,50,0.55)';
          tx.fillRect(0, 0, W, H);
          tx.restore();
        } catch (e) {}
        g.save();
        g.globalAlpha = 0.62;
        g.drawImage(tmp, 0, 0);
        g.restore();
        g.save();
        g.font = '11px monospace';
        var txt = (dir < 0 ? 'PREV KEY f' : 'NEXT KEY f') + (ix + 1);
        var tw = g.measureText(txt).width + 10;
        g.fillStyle = 'rgba(9,13,18,.78)';
        g.fillRect(8, 8, tw, 18);
        g.fillStyle = dir < 0 ? '#7dc8ff' : '#ffb45c';
        g.fillText(txt, 13, 21);
        g.restore();
      }
    }
    if (showArc && sc && TL) {
      var tr = TL.getLayerTrack(sc, cur.l);
      var keys = tr && Array.isArray(tr.keyframes) ? tr.keyframes.map(function (k) { return +k.f; }) : [];
      if (keys.length >= 2) {
        var pts = [];
        var f0 = Math.max(0, Math.min.apply(null, keys)), f1 = Math.min(frames.length - 1, Math.max.apply(null, keys));
        for (var fi = f0; fi <= f1; fi++) {
          var mat = (typeof window.__currentLayerMatrix === 'function') ? window.__currentLayerMatrix(cur.l, fi) : TL.layerMatrixAt(sc, cur.l, fi, [1, 0, 0, 1, 0, 0]);
          mat = mat || [1, 0, 0, 1, 0, 0];
          pts.push({ f: fi, x: mat[0] * (W / 2) + mat[2] * (H / 2) + mat[4], y: mat[1] * (W / 2) + mat[3] * (H / 2) + mat[5] });
        }
        if (pts.length >= 2) {
          g.save();
          g.lineWidth = 2;
          g.setLineDash([6, 4]);
          g.strokeStyle = 'rgba(125,249,255,.9)';
          g.beginPath();
          pts.forEach(function (p, i) { if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
          g.stroke();
          g.setLineDash([]);
          pts.forEach(function (p) {
            var isKey = keys.indexOf(p.f) >= 0, isCur = p.f === cur.f;
            g.beginPath();
            g.arc(p.x, p.y, isCur ? 5.5 : (isKey ? 4 : 2), 0, Math.PI * 2);
            g.fillStyle = isCur ? '#ff5c8a' : (isKey ? '#ffd166' : 'rgba(125,249,255,.85)');
            g.fill();
            if (isKey && !isCur) { g.strokeStyle = 'rgba(9,13,18,.8)'; g.lineWidth = 1; g.stroke(); }
          });
          g.font = '11px monospace';
          var at = 'ARC ' + ((LM[cur.l] && LM[cur.l].n) || ('L' + (cur.l + 1))) + '  keys ' + keys.join(',');
          var aw = g.measureText(at).width + 10;
          g.fillStyle = 'rgba(9,13,18,.78)';
          g.fillRect(8, 30, aw, 17);
          g.fillStyle = '#7df9ff';
          g.fillText(at, 13, 42);
          g.restore();
        }
      }
    }
  }
  window.__fwDrawActionOverlay = drawActionOverlay;

  /* ---------------------------------------------------------------------
     UI binding + hooks.
  --------------------------------------------------------------------- */
  function bindUI() {
    var beatSel = $('fwBeat');
    if (beatSel && beatSel.dataset.fwBound !== '1') {
      beatSel.dataset.fwBound = '1';
      beatSel.innerHTML = Object.keys(BEATS).map(function (k) {
        var b = BEATS[k];
        return '<option value="' + k + '">' + b.label + (b.short ? ' (' + b.short + ')' : '') + '</option>';
      }).join('');
      beatSel.value = 'anticipation';
    }
    var bindClick = function (id, fn) {
      var b = $(id);
      if (!b || b.dataset.fwBound === '1') return;
      b.dataset.fwBound = '1';
      b.addEventListener('click', function (ev) { if (ev) ev.preventDefault(); fn(ev); });
    };
    bindClick('fwBeatSet', function () {
      var sel = $('fwBeat');
      var key = sel ? sel.value : 'anticipation';
      var list = selectedOrCurrent();
      markBeat(key, false);
      if (key === 'impactHold' && !procBlocked()) {
        var hEl = $('fwHoldN'); var n = Math.max(2, Math.min(12, +(hEl ? hEl.value : 3) || 3));
        applyRangeHold(n);
      }
      var b = $('fwBeatPrev'); // keep focus where expected
      if (list.length > 1) say((beatInfo(key) ? beatInfo(key).label : key) + ' applied to selected frames');
    });
    bindClick('fwBeatPrev', function () { jumpBeat(-1); });
    bindClick('fwBeatNext', function () { jumpBeat(1); });
    bindClick('fwHoldApply', function () { applyRangeHold($('fwHoldN') ? $('fwHoldN').value : 2); });
    ['fwBeatAnt', 'fwBeatBreak', 'fwBeatContact', 'fwBeatImpact', 'fwBeatHold', 'fwBeatRec', 'fwBeatKey'].forEach(function (id) {
      var map = { fwBeatAnt: 'anticipation', fwBeatBreak: 'breakdown', fwBeatContact: 'contact', fwBeatImpact: 'impact', fwBeatHold: 'impactHold', fwBeatRec: 'recovery', fwBeatKey: 'key' };
      bindClick(id, function () {
        markBeat(map[id], false);
        if (map[id] === 'impactHold' && !procBlocked()) applyRangeHold($('fwHoldN') ? $('fwHoldN').value : 3);
      });
    });
    bindClick('fwBeatClear', function () {
      var sel = $('fwBeat'); if (sel) sel.value = 'clear';
      markBeat('clear', false);
    });
    bindClick('fwQuickSquash', function () { quickDeform('squash'); });
    bindClick('fwQuickStretch', function () { quickDeform('stretch'); });
    bindClick('fwQuickSmear', function () { quickDeform('smear'); });
    bindClick('fwQuickReset', function () { quickDeform('reset'); });
    bindClick('fwCleanApply', applyStrokeCleanup);
    bindClick('fwCleanReset', resetStrokeCleanup);
    bindClick('symBreak', symBreakCurrent);
    bindClick('symReplaceAll', symReplaceEverywhere);
    bindClick('fwSpanApply', applySpanEase);
    bindClick('fwSpanClear', clearSpanEase);
    bindClick('fwKeyCopy', copyPoseKey);
    bindClick('fwKeyPaste', pastePoseKey);
    bindClick('fwKeyMoveNext', moveKeyNext);
    bindClick('fwPreflightBtn', showPreflight);
    bindClick('fwPreflightRefresh', refreshPreflightInline);
    ['fwOverlayGhost', 'fwOverlayArc', 'fwOverlayGhostDir'].forEach(function (id) {
      var el = $(id);
      if (el && el.dataset.fwBound !== '1') { el.dataset.fwBound = '1'; el.addEventListener('change', drawActionOverlay); }
    });
    var cueSel = $('fwCueSel');
    if (cueSel && cueSel.dataset.fwBound !== '1') {
      cueSel.dataset.fwBound = '1';
      cueSel.addEventListener('change', function () {
        window.__fwCueSelValue = cueSel.value;
        fillCueInputs(true);
        var v = cueSel.value;
        if (v.indexOf('beat:') === 0) {
          var bi = +v.slice(5);
          if (isFinite(bi) && frames[bi]) { cur.f = Math.max(0, Math.min(frames.length - 1, bi)); if (typeof sync === 'function') sync(); }
        }
      });
    }
    bindClick('fwCueApply', applyCueBar);
    bindClick('fwCueDel', deleteCueBar);
    bindClick('fwWaveMarkerAdd', addWaveMarker);
    ['fwRefX', 'fwRefY', 'fwRefScale', 'fwRefRot', 'fwRefFlip', 'fwRefShow'].forEach(function (id) {
      var el = $(id);
      if (el && el.dataset.fwBound !== '1') {
        el.dataset.fwBound = '1';
        el.addEventListener('change', function () { commitRefInputs('Adjust reference overlay'); });
      }
    });
    bindClick('fwRefReset', resetRefOverlay);
    syncRefUI();
    var pfHost = $('fwPreflightOut');
    if (pfHost && pfHost.dataset.fwBound !== '1') {
      pfHost.dataset.fwBound = '1';
      pfHost.addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-fw-act]') : null;
        if (!b || !pfHost.contains(b)) return;
        ev.preventDefault();
        runPreflightAction(b);
      });
    }
    var cpOn = $('fwCompareOn');
    if (cpOn && cpOn.dataset.fwBound !== '1') {
      cpOn.dataset.fwBound = '1';
      cpOn.addEventListener('change', function () {
        var body = $('fwCompareBody'); if (body) body.style.display = cpOn.checked ? 'block' : 'none';
        if (cpOn.checked) drawCompare();
      });
    }
    ['fwCompareMode', 'fwCompareRefresh'].forEach(function (id) {
      var el = $(id);
      if (el && el.dataset.fwBound !== '1') { el.dataset.fwBound = '1'; el.addEventListener(id === 'fwCompareRefresh' ? 'click' : 'change', drawCompare); }
    });
    bindSymbolScaleInputs();
  }

  // Wrap the timeline after-build + render paths to refresh our widgets.
  if (typeof window.__timelineAfterBuild === 'function') {
    var _origAfterBuild = window.__timelineAfterBuild;
    window.__timelineAfterBuild = function () {
      var r = _origAfterBuild.apply(this, arguments);
      try { decorateExposureCards(); } catch (e) {}
      try { updateExposureInfo(); } catch (e) {}
      try { syncSymbolExtras(); } catch (e) {}
      try { if ($('fwCompareOn') && $('fwCompareOn').checked) drawCompare(); } catch (e) {}
      try { drawActionOverlay(); } catch (e) {}
      return r;
    };
  }
  if (typeof window.render === 'function') {
    var _origRender = window.render;
    window.render = function () {
      var r = _origRender.apply(this, arguments);
      try { if (cv && !cvOwner) cvOwner = cv; } catch (e) {}
      try { if ($('fwCompareOn') && $('fwCompareOn').checked) drawCompare(); } catch (e) {}
      try { drawActionOverlay(); } catch (e) {}
      return r;
    };
  }
  if (typeof window.save === 'function') {
    // keep save untouched; preflight is explicit/on demand and refreshed after sync.
  }

  function init() {
    bindUI();
    try { cvOwner = document.getElementById('cv'); } catch (e) {}
    try { decorateExposureCards(); } catch (e) {}
    try { updateExposureInfo(); } catch (e) {}
    try { if (typeof window.syncUI === 'function') syncSymbolExtras(); } catch (e) {}
    try { refreshPreflightInline(); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  // Also run after the app's deferred boot (capture listeners on load).
  window.addEventListener('load', function () { setTimeout(init, 0); });
})();
