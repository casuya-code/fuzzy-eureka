/* Mesh / envelope warp pass 2 (Queue item 24, post-57 C14):
   - Pure helpers (Node + browser) exposed on window.AvaWarp / module.exports:
     warp normalize/serialize, grid creation + resampling (bilinear offsets, pin
     carry-over), hit-test/drag with pinned points, pin toggles, Laplacian mesh
     smooth, validation, and bone-delta envelope binding with strength + pins.
   - Browser integration: "Warp mesh" card under the layer warp controls
     (Cols/Rows + Resample, Pin point/Unpin all, Smooth, Validate), pinned and
     selected point overlay, drag wiring, project pack/unpack persistence.
   Limits (honest): raster/image layer mesh warp only (no mesh skinning for
   vector/rig layers), affine textured triangles, no per-frame mesh tween tracks. */
(function (root) {
  'use strict';
  var VERSION = 1;
  var MAX_GRID = 12;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function finiteOr(v, d) { return (v != null && Number.isFinite(+v)) ? +v : d; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function clampInt(v, lo, hi) { return clamp(Math.round(finiteOr(v, lo)), lo, hi); }
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (_) { return v; } }
  function dim(v, d) { var n = +v; return Number.isFinite(n) && n > 0 ? n : d; }
  function pair(v, d) {
    if (!Array.isArray(v)) return [d[0], d[1]];
    return [finiteOr(v[0], d[0]), finiteOr(v[1], d[1])];
  }
  function rawGrid(warp) {
    if (!isObj(warp) || !Array.isArray(warp.pts)) return false;
    var cols = Math.round(finiteOr(warp.cols, 0)), rows = Math.round(finiteOr(warp.rows, 0));
    return cols >= 1 && rows >= 1 && cols <= MAX_GRID && rows <= MAX_GRID && warp.pts.length === (cols + 1) * (rows + 1);
  }
  function isGrid(warp) { return rawGrid(warp); }

  function normalizeWarp(warp, W, H) {
    if (!isObj(warp)) return null;
    var w = dim(W, 960), h = dim(H, 540);
    if (Array.isArray(warp.pts)) {
      if (!rawGrid(warp)) return null;
      var cols = Math.round(+warp.cols), rows = Math.round(+warp.rows);
      var pts = [];
      for (var ry = 0; ry <= rows; ry++) {
        for (var cx = 0; cx <= cols; cx++) {
          var idx = ry * (cols + 1) + cx;
          var q = isObj(warp.pts[idx]) ? warp.pts[idx] : {};
          pts.push({
            sx: finiteOr(q.sx, (cx / cols) * w),
            sy: finiteOr(q.sy, (ry / rows) * h),
            dx: finiteOr(q.dx, 0),
            dy: finiteOr(q.dy, 0),
            pinned: !!q.pinned
          });
        }
      }
      return { on: warp.on !== false, cols: cols, rows: rows, pts: pts, showGrid: !!warp.showGrid };
    }
    var hasCorners = ['tl', 'tr', 'bl', 'br'].some(function (k) { return Array.isArray(warp[k]); });
    if (!hasCorners) return null;
    return {
      on: warp.on !== false,
      tl: pair(warp.tl, [0, 0]),
      tr: pair(warp.tr, [0, 0]),
      bl: pair(warp.bl, [0, 0]),
      br: pair(warp.br, [0, 0]),
      showGrid: !!warp.showGrid
    };
  }

  function serialize(warp, W, H) {
    var n = normalizeWarp(warp, W, H);
    return n ? clone(n) : null;
  }

  function createGrid(cols, rows, W, H) {
    cols = clampInt(cols, 1, MAX_GRID);
    rows = clampInt(rows, 1, MAX_GRID);
    var w = dim(W, 960), h = dim(H, 540);
    var pts = [];
    for (var ry = 0; ry <= rows; ry++) {
      for (var cx = 0; cx <= cols; cx++) {
        pts.push({ sx: (cx / cols) * w, sy: (ry / rows) * h, dx: 0, dy: 0, pinned: false });
      }
    }
    return { on: true, cols: cols, rows: rows, pts: pts, showGrid: true };
  }

  function sourceAt(warp, idx, W, H) {
    var cols = Math.round(+warp.cols), rows = Math.round(+warp.rows);
    var cx = idx % (cols + 1), ry = Math.floor(idx / (cols + 1));
    var w = dim(W, 960), h = dim(H, 540);
    var q = isObj(warp.pts[idx]) ? warp.pts[idx] : {};
    return {
      sx: finiteOr(q.sx, (cx / cols) * w),
      sy: finiteOr(q.sy, (ry / rows) * h),
      dx: finiteOr(q.dx, 0),
      dy: finiteOr(q.dy, 0),
      pinned: !!q.pinned
    };
  }

  function listPoints(warp, W, H) {
    if (!rawGrid(warp)) return [];
    var cols = Math.round(+warp.cols);
    return warp.pts.map(function (q, idx) {
      var p = sourceAt(warp, idx, W, H);
      var cx = idx % (cols + 1), ry = Math.floor(idx / (cols + 1));
      return { idx: idx, col: cx, row: ry, sx: p.sx, sy: p.sy, dx: p.dx, dy: p.dy, x: p.sx + p.dx, y: p.sy + p.dy, pinned: p.pinned };
    });
  }

  function hitPoint(warp, x, y, W, H, tol) {
    if (!rawGrid(warp) || !Number.isFinite(+x) || !Number.isFinite(+y)) return -1;
    tol = Math.max(1, finiteOr(tol, 12));
    var best = -1, bd = tol;
    var list = listPoints(warp, W, H);
    for (var i = 0; i < list.length; i++) {
      var d = Math.hypot(list[i].x - x, list[i].y - y);
      if (d <= bd) { bd = d; best = i; }
    }
    return best;
  }

  function dragPoint(warp, idx, start, base, cur) {
    if (!rawGrid(warp) || idx < 0 || idx >= warp.pts.length || !isObj(warp.pts[idx])) return { ok: false, error: 'bad-point' };
    var p = warp.pts[idx];
    if (p.pinned) return { ok: false, pinned: true, error: 'pinned' };
    if (!isObj(start) || !isObj(cur)) return { ok: false, error: 'bad-drag' };
    if (![start.x, start.y, cur.x, cur.y].every(function (v) { return Number.isFinite(+v); })) return { ok: false, error: 'bad-drag' };
    var bx = isObj(base) ? finiteOr(base.dx != null ? base.dx : base.x, 0) : 0;
    var by = isObj(base) ? finiteOr(base.dy != null ? base.dy : base.y, 0) : 0;
    p.dx = bx + (+cur.x - +start.x);
    p.dy = by + (+cur.y - +start.y);
    warp.on = true;
    warp.showGrid = true;
    return { ok: true, dx: p.dx, dy: p.dy };
  }

  function setPin(warp, idx, pinned) {
    if (!rawGrid(warp) || idx < 0 || idx >= warp.pts.length || !isObj(warp.pts[idx])) return { ok: false, error: 'bad-point' };
    var p = warp.pts[idx];
    p.pinned = (pinned === undefined) ? !p.pinned : !!pinned;
    return { ok: true, pinned: p.pinned };
  }

  function clearPins(warp) {
    if (!rawGrid(warp)) return 0;
    var n = 0;
    warp.pts.forEach(function (p) {
      if (isObj(p)) { if (p.pinned) n++; p.pinned = false; }
    });
    return n;
  }

  function resampleGrid(warp, cols, rows, W, H) {
    cols = clampInt(cols, 1, MAX_GRID);
    rows = clampInt(rows, 1, MAX_GRID);
    var w = dim(W, 960), h = dim(H, 540);
    var out = createGrid(cols, rows, w, h);
    var old = isObj(warp) ? warp : null;
    if (old && rawGrid(old)) {
      var ocols = Math.round(+old.cols), orows = Math.round(+old.rows);
      var seeds = [];
      old.pts.forEach(function (q, idx) {
        if (isObj(q) && q.pinned) seeds.push({ u: (idx % (ocols + 1)) / ocols, v: Math.floor(idx / (ocols + 1)) / orows });
      });
      function offAt(gx, gy) {
        gx = clamp(gx, 0, ocols); gy = clamp(gy, 0, orows);
        var x0 = Math.floor(gx), y0 = Math.floor(gy), x1 = Math.min(ocols, x0 + 1), y1 = Math.min(orows, y0 + 1);
        var tx = gx - x0, ty = gy - y0;
        function at(cx, ry) { return sourceAt(old, ry * (ocols + 1) + cx, w, h); }
        var a = at(x0, y0), b = at(x1, y0), c = at(x0, y1), d = at(x1, y1);
        var dx = (a.dx * (1 - tx) + b.dx * tx) * (1 - ty) + (c.dx * (1 - tx) + d.dx * tx) * ty;
        var dy = (a.dy * (1 - tx) + b.dy * tx) * (1 - ty) + (c.dy * (1 - tx) + d.dy * tx) * ty;
        return { dx: dx, dy: dy };
      }
      out.pts.forEach(function (p, idx) {
        var cx = idx % (cols + 1), ry = Math.floor(idx / (cols + 1));
        var o = offAt((cx / cols) * ocols, (ry / rows) * orows);
        p.dx = o.dx; p.dy = o.dy;
      });
      seeds.forEach(function (seed) {
        var nx = Math.round(seed.u * cols), ny = Math.round(seed.v * rows);
        out.pts[clamp(ny, 0, rows) * (cols + 1) + clamp(nx, 0, cols)].pinned = true;
      });
    } else if (old && ['tl', 'tr', 'bl', 'br'].some(function (k) { return Array.isArray(old[k]); })) {
      var tl = pair(old.tl, [0, 0]), tr = pair(old.tr, [0, 0]), bl = pair(old.bl, [0, 0]), br = pair(old.br, [0, 0]);
      out.pts.forEach(function (p, idx) {
        var cx = idx % (cols + 1), ry = Math.floor(idx / (cols + 1));
        var u = cx / cols, v = ry / rows;
        p.dx = (1 - u) * (1 - v) * tl[0] + u * (1 - v) * tr[0] + (1 - u) * v * bl[0] + u * v * br[0];
        p.dy = (1 - u) * (1 - v) * tl[1] + u * (1 - v) * tr[1] + (1 - u) * v * bl[1] + u * v * br[1];
      });
    }
    return out;
  }

  function smoothMesh(warp, iterations, opts) {
    if (!rawGrid(warp)) return { ok: false, moved: 0, maxDelta: 0, iterations: 0 };
    opts = isObj(opts) ? opts : {};
    iterations = clampInt(iterations == null ? 1 : iterations, 1, 20);
    var strength = clamp(finiteOr(opts.strength, 1), 0, 1);
    var cols = Math.round(+warp.cols), rows = Math.round(+warp.rows);
    var n = warp.pts.length;
    var dx = [], dy = [], pin = [];
    for (var i = 0; i < n; i++) {
      var p = isObj(warp.pts[i]) ? warp.pts[i] : {};
      dx.push(finiteOr(p.dx, 0)); dy.push(finiteOr(p.dy, 0)); pin.push(!!p.pinned);
    }
    for (var it = 0; it < iterations; it++) {
      var nx = dx.slice(), ny = dy.slice();
      for (var ry = 0; ry <= rows; ry++) {
        for (var cx = 0; cx <= cols; cx++) {
          var idx = ry * (cols + 1) + cx;
          if (pin[idx]) continue;
          var sx = 0, sy = 0, c = 0;
          if (cx > 0) { sx += dx[idx - 1]; sy += dy[idx - 1]; c++; }
          if (cx < cols) { sx += dx[idx + 1]; sy += dy[idx + 1]; c++; }
          if (ry > 0) { sx += dx[idx - (cols + 1)]; sy += dy[idx - (cols + 1)]; c++; }
          if (ry < rows) { sx += dx[idx + (cols + 1)]; sy += dy[idx + (cols + 1)]; c++; }
          if (!c) continue;
          var ax = sx / c, ay = sy / c;
          nx[idx] = dx[idx] + (ax - dx[idx]) * strength;
          ny[idx] = dy[idx] + (ay - dy[idx]) * strength;
        }
      }
      dx = nx; dy = ny;
    }
    var moved = 0, maxDelta = 0;
    for (var k = 0; k < n; k++) {
      var q = warp.pts[k];
      if (!isObj(q)) { q = warp.pts[k] = { dx: 0, dy: 0, pinned: false }; }
      if (pin[k]) continue;
      var ddx = dx[k] - finiteOr(q.dx, 0), ddy = dy[k] - finiteOr(q.dy, 0);
      var d = Math.hypot(ddx, ddy);
      if (d > 1e-9) moved++;
      if (d > maxDelta) maxDelta = d;
      q.dx = dx[k]; q.dy = dy[k];
    }
    return { ok: true, moved: moved, maxDelta: maxDelta, iterations: iterations };
  }

  function validateWarp(warp, W, H) {
    var out = { ok: false, issues: [], points: 0, cols: 0, rows: 0, triangles: 0, pinned: 0, degenerate: 0 };
    if (!isObj(warp)) { out.issues.push({ type: 'invalid-warp' }); return out; }
    if (Array.isArray(warp.pts)) {
      var cols = Math.round(finiteOr(warp.cols, 0)), rows = Math.round(finiteOr(warp.rows, 0));
      out.cols = cols; out.rows = rows;
      if (cols < 1 || rows < 1 || cols > MAX_GRID || rows > MAX_GRID) out.issues.push({ type: 'bad-grid-size', cols: cols, rows: rows });
      var expected = (cols + 1) * (rows + 1);
      if (cols >= 1 && rows >= 1 && warp.pts.length !== expected) out.issues.push({ type: 'point-count', expected: expected, actual: warp.pts.length });
      out.points = warp.pts.length;
      var pointsOk = true;
      warp.pts.forEach(function (q, idx) {
        if (!isObj(q)) { pointsOk = false; out.issues.push({ type: 'bad-point', index: idx }); return; }
        if ((q.dx != null && !Number.isFinite(+q.dx)) || (q.dy != null && !Number.isFinite(+q.dy))
          || (q.sx != null && !Number.isFinite(+q.sx)) || (q.sy != null && !Number.isFinite(+q.sy))) {
          pointsOk = false; out.issues.push({ type: 'bad-point', index: idx });
        }
        if (q.pinned) out.pinned++;
      });
      if (cols >= 1 && rows >= 1 && cols <= MAX_GRID && rows <= MAX_GRID && warp.pts.length === expected) {
        out.triangles = cols * rows * 2;
        if (pointsOk && out.issues.length === 0) {
          var w = dim(W, 960), h = dim(H, 540);
          function dest(idx) { var p = sourceAt(warp, idx, w, h); return [p.sx + p.dx, p.sy + p.dy]; }
          function area(a, b, c) { return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * 0.5; }
          for (var ry = 0; ry < rows; ry++) {
            for (var cx = 0; cx < cols; cx++) {
              var i0 = ry * (cols + 1) + cx, i1 = i0 + 1, i2 = i0 + (cols + 1), i3 = i2 + 1;
              var a0 = dest(i0), a1 = dest(i1), a2 = dest(i2), a3 = dest(i3);
              if (area(a0, a1, a2) <= 1e-6) { out.degenerate++; out.issues.push({ type: 'degenerate-triangle', index: (ry * cols + cx) * 2 }); }
              if (area(a1, a3, a2) <= 1e-6) { out.degenerate++; out.issues.push({ type: 'degenerate-triangle', index: (ry * cols + cx) * 2 + 1 }); }
            }
          }
        }
      }
    } else {
      var keys = ['tl', 'tr', 'bl', 'br'], cornersOk = true;
      keys.forEach(function (k) {
        var v = warp[k];
        if (!Array.isArray(v) || v.length < 2 || !Number.isFinite(+v[0]) || !Number.isFinite(+v[1])) {
          cornersOk = false; out.issues.push({ type: 'bad-corner', corner: k });
        }
      });
      if (cornersOk) { out.triangles = 8; out.ok = out.issues.length === 0; return out; }
    }
    out.ok = out.issues.length === 0;
    return out;
  }

  function bindToBones(warp, before, after, opts) {
    opts = isObj(opts) ? opts : {};
    var w = dim(opts.W, 960), h = dim(opts.H, 540);
    var n = normalizeWarp(warp, w, h);
    if (!n || !Array.isArray(n.pts)) return { ok: false, error: 'Create a mesh grid first', moved: 0 };
    var deform = opts.deformFn || root.__boneEnvelopeDeform;
    if (typeof deform !== 'function') return { ok: false, error: 'Bone envelope deform helper is unavailable', moved: 0 };
    if (!before || !after) return { ok: false, error: 'Need a bone pose delta', moved: 0 };
    var strength = clamp(finiteOr(opts.strength, 1), 0, 1);
    var inputs = n.pts.map(function (p) {
      return [p.sx + p.dx, p.sy + p.dy, 1, 0, 0, 0, 0, p.pinned ? 'pinned' : 'smooth'];
    });
    var out;
    try { out = deform(inputs, before, after, opts.deformOpts || {}); } catch (_) { return { ok: false, error: 'Bone envelope deform failed', moved: 0 }; }
    if (!Array.isArray(out)) return { ok: false, error: 'Bone envelope deform failed', moved: 0 };
    var moved = 0, pinned = 0;
    n.pts.forEach(function (p, i) {
      if (p.pinned) { pinned++; return; }
      var q = out[i];
      if (!Array.isArray(q) || !Number.isFinite(+q[0]) || !Number.isFinite(+q[1])) return;
      var targetDx = +q[0] - p.sx, targetDy = +q[1] - p.sy;
      var ndx = p.dx + (targetDx - p.dx) * strength;
      var ndy = p.dy + (targetDy - p.dy) * strength;
      if (Math.abs(ndx - p.dx) > 1e-9 || Math.abs(ndy - p.dy) > 1e-9) moved++;
      p.dx = ndx; p.dy = ndy;
    });
    n.on = true;
    return { ok: true, warp: n, moved: moved, pinned: pinned };
  }

  var API = {
    VERSION: VERSION, MAX_GRID: MAX_GRID,
    isGrid: isGrid, normalizeWarp: normalizeWarp, serialize: serialize,
    createGrid: createGrid, listPoints: listPoints, hitPoint: hitPoint,
    dragPoint: dragPoint, setPin: setPin, clearPins: clearPins,
    resampleGrid: resampleGrid, smoothMesh: smoothMesh,
    validateWarp: validateWarp, bindToBones: bindToBones
  };

  /* ------------------------------ browser UI ------------------------------ */
  function $(id) { return document.getElementById(id); }
  function activeLayer() {
    try { if (typeof LM !== 'undefined' && typeof cur !== 'undefined' && LM[cur.l]) return LM[cur.l]; } catch (_) { }
    return null;
  }
  function activeDims() {
    var w = 960, h = 540;
    try { if (typeof W === 'number' && W > 0) w = W; if (typeof H === 'number' && H > 0) h = H; } catch (_) { }
    return { W: w, H: h };
  }
  function doSaveRender(saveIt) {
    try { if (saveIt !== false && typeof save === 'function') save(); } catch (_) { }
    try { if (typeof render === 'function') render(); } catch (_) { }
    try { if (typeof sync1 === 'function') sync1(); } catch (_) { }
  }
  function flashMsg(msg) { try { if (typeof flash === 'function') flash(msg); } catch (_) { } }
  function record(name, data) { try { if (typeof root.__recordCommand === 'function') root.__recordCommand(name, data); } catch (_) { } }
  function setStatus(msg) { var el = $('warpMeshStatus'); if (el) el.textContent = String(msg || ''); }
  function readSizeInputs() {
    var colsEl = $('warpCols'), rowsEl = $('warpRows');
    return {
      cols: clampInt(colsEl ? colsEl.value : 3, 1, MAX_GRID),
      rows: clampInt(rowsEl ? rowsEl.value : 3, 1, MAX_GRID)
    };
  }
  function refreshUI(opts) {
    opts = isObj(opts) ? opts : {};
    var card = $('warpMeshCard');
    if (!card) return;
    var d = activeDims();
    var layer = activeLayer(), warp = layer && layer.warp;
    if (opts.syncSize && warp && rawGrid(warp)) {
      if ($('warpCols')) $('warpCols').value = Math.round(+warp.cols);
      if ($('warpRows')) $('warpRows').value = Math.round(+warp.rows);
    }
    if (opts.clearStatus) setStatus('');
    var sel = Number.isFinite(+root.__warpSelIdx) ? Math.round(+root.__warpSelIdx) : -1;
    if (!rawGrid(warp) || sel < 0 || sel >= warp.pts.length) sel = -1;
    root.__warpSelIdx = sel;
    var info = $('warpMeshInfo');
    var pinBtn = $('warpPin'), unpinBtn = $('warpUnpin'), smoothBtn = $('warpSmooth'), validateBtn = $('warpValidate'), resampleBtn = $('warpResample');
    var grid = rawGrid(warp);
    var pinned = grid ? warp.pts.filter(function (p) { return isObj(p) && p.pinned; }).length : 0;
    if (info) {
      if (!warp) info.textContent = 'No warp mesh on active layer (click Mesh).';
      else if (!grid) info.textContent = '4-corner warp active (Mesh/Resample converts to grid).';
      else {
        var ps = listPoints(warp, d.W, d.H);
        var txt = 'Grid ' + ps.length + ' pts (' + Math.round(+warp.cols) + 'x' + Math.round(+warp.rows) + ') - ' + pinned + ' pinned';
        if (sel >= 0 && ps[sel]) txt += ' - selected #' + sel + ' (' + ps[sel].col + ',' + ps[sel].row + ') dx ' + ps[sel].dx.toFixed(1) + ' dy ' + ps[sel].dy.toFixed(1) + (ps[sel].pinned ? ' [pinned]' : '');
        info.textContent = txt;
      }
    }
    var selP = (grid && sel >= 0 && isObj(warp.pts[sel])) ? warp.pts[sel] : null;
    if (pinBtn) { pinBtn.disabled = !selP; pinBtn.textContent = selP && selP.pinned ? 'Unpin point' : 'Pin point'; }
    if (unpinBtn) unpinBtn.disabled = !grid || pinned === 0;
    if (smoothBtn) smoothBtn.disabled = !grid;
    if (resampleBtn) resampleBtn.disabled = !layer;
    if (validateBtn) validateBtn.disabled = !layer;
  }

  function resampleAction() {
    var layer = activeLayer(); if (!layer) return;
    var d = activeDims(), sz = readSizeInputs();
    layer.warp = resampleGrid(layer.warp, sz.cols, sz.rows, d.W, d.H);
    root.__warpSelIdx = -1;
    doSaveRender();
    record('layer_warp_resample', { layer: (typeof cur !== 'undefined' ? cur.l : -1), cols: sz.cols, rows: sz.rows });
    setStatus('Resampled mesh to ' + sz.cols + 'x' + sz.rows + ' (' + layer.warp.pts.length + ' pts).');
    flashMsg('Warp mesh resampled (' + sz.cols + 'x' + sz.rows + ')');
    refreshUI({ syncSize: true });
  }
  function pinAction() {
    var layer = activeLayer(); if (!layer || !rawGrid(layer.warp)) return;
    var idx = Math.round(finiteOr(root.__warpSelIdx, -1));
    if (idx < 0) { setStatus('Click a mesh point first.'); return; }
    var r = setPin(layer.warp, idx);
    if (!r.ok) return;
    doSaveRender();
    record('layer_warp_pin', { layer: cur.l, index: idx, pinned: r.pinned });
    setStatus((r.pinned ? 'Pinned' : 'Unpinned') + ' point #' + idx + '.');
    flashMsg((r.pinned ? 'Pinned' : 'Unpinned') + ' warp point #' + idx);
    refreshUI();
  }
  function unpinAllAction() {
    var layer = activeLayer(); if (!layer || !rawGrid(layer.warp)) return;
    var n = clearPins(layer.warp);
    if (!n) { setStatus('No pinned points.'); return; }
    doSaveRender();
    record('layer_warp_unpin_all', { layer: cur.l, count: n });
    setStatus('Unpinned ' + n + ' point' + (n === 1 ? '' : 's') + '.');
    flashMsg('Unpinned ' + n + ' warp point' + (n === 1 ? '' : 's'));
    refreshUI();
  }
  function smoothAction() {
    var layer = activeLayer(); if (!layer || !rawGrid(layer.warp)) { setStatus('Create a mesh grid first.'); return; }
    var r = smoothMesh(layer.warp, 1, {});
    doSaveRender();
    record('layer_warp_smooth', { layer: cur.l, moved: r.moved, maxDelta: r.maxDelta });
    setStatus('Smoothed mesh: ' + r.moved + ' point' + (r.moved === 1 ? '' : 's') + ' moved (max ' + r.maxDelta.toFixed(2) + ' px). Pinned points fixed.');
    flashMsg('Warp mesh smoothed (' + r.moved + ' moved)');
    refreshUI();
  }
  function validateAction() {
    var layer = activeLayer();
    if (!layer || !layer.warp) { setStatus('No warp mesh on active layer.'); return; }
    var d = activeDims();
    var r = validateWarp(layer.warp, d.W, d.H);
    if (r.ok) {
      var desc = r.points ? (r.cols + 'x' + r.rows + ' grid, ' + r.points + ' points, ' + r.triangles + ' triangles, ' + r.pinned + ' pinned') : ('4-corner warp, ' + r.triangles + ' triangles');
      setStatus('Mesh OK: ' + desc + '.');
      flashMsg('Warp mesh OK');
    } else {
      var counts = {};
      r.issues.forEach(function (it) { counts[it.type] = (counts[it.type] || 0) + 1; });
      var parts = Object.keys(counts).map(function (k) { return k + (counts[k] > 1 ? ' x' + counts[k] : ''); });
      setStatus('Mesh issues: ' + parts.join(', ') + '.');
      flashMsg('Warp mesh has issues - see panel status');
    }
    refreshUI();
  }

  function bindPanel() {
    var edit = $('warpEdit');
    if (edit && !edit.__warpBound) {
      edit.__warpBound = true;
      root.__warpEditOn = !!edit.checked;
      edit.addEventListener('change', function () {
        root.__warpEditOn = !!edit.checked;
        var layer = activeLayer();
        if (edit.checked && layer && layer.warp && Array.isArray(layer.warp.pts) && !layer.warp.showGrid) {
          layer.warp.showGrid = true;
          doSaveRender();
        } else {
          try { if (typeof render === 'function') render(); } catch (_) { }
        }
        refreshUI();
      });
    }
    var bind = function (id, fn) { var el = $(id); if (el && !el.__warpBound) { el.__warpBound = true; el.addEventListener('click', fn); } };
    bind('warpResample', resampleAction);
    bind('warpPin', pinAction);
    bind('warpUnpin', unpinAllAction);
    bind('warpSmooth', smoothAction);
    bind('warpValidate', validateAction);
    var lys = $('lys');
    if (lys && !lys.__warpBound) {
      lys.__warpBound = true;
      lys.addEventListener('click', function () {
        setTimeout(function () {
          root.__warpSelIdx = -1;
          refreshUI({ syncSize: true, clearStatus: true });
        }, 0);
      });
    }
    refreshUI({ syncSize: true, clearStatus: true });
  }

  function buildPanel() {
    if ($('warpMeshCard')) return;
    var edit = $('warpEdit');
    if (!edit) return;
    var anchor = edit.closest ? (edit.closest('label') || edit) : edit;
    if (!anchor || !anchor.parentNode) return;
    var card = document.createElement('div');
    card.id = 'warpMeshCard';
    card.style.cssText = 'margin:6px 0 0;padding:6px 8px;border:1px solid rgba(127,127,127,.28);border-radius:8px;font-size:11px;line-height:1.35';
    card.innerHTML = ''
      + '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;margin-bottom:4px"><b>Warp mesh</b><span id="warpMeshInfo" style="color:var(--mu);font-size:10px;text-align:right"></span></div>'
      + '<div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;margin-bottom:4px">'
      + '<label style="display:flex;flex-direction:row;align-items:center;gap:3px">Cols <input id="warpCols" type="number" min="1" max="12" step="1" value="3" style="width:44px"></label>'
      + '<label style="display:flex;flex-direction:row;align-items:center;gap:3px">Rows <input id="warpRows" type="number" min="1" max="12" step="1" value="3" style="width:44px"></label>'
      + '<button id="warpResample" type="button" title="Resample current warp to the chosen grid size (bilinear offsets, pins carried to nearest nodes)">Resample</button>'
      + '</div>'
      + '<div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;margin-bottom:4px">'
      + '<button id="warpPin" type="button" title="Pin or unpin the selected mesh point (click a point with Edit warp mesh on)">Pin point</button>'
      + '<button id="warpUnpin" type="button" title="Unpin all mesh points">Unpin all</button>'
      + '<button id="warpSmooth" type="button" title="Relax mesh offsets one pass; pinned points stay fixed">Smooth</button>'
      + '<button id="warpValidate" type="button" title="Validate current warp mesh">Validate</button>'
      + '</div>'
      + '<div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap">'
      + '<label style="display:flex;flex-direction:row;align-items:center;gap:3px">Bind strength <input id="warpBindStrength" type="number" min="0" max="1" step="0.1" value="1" style="width:48px"></label>'
      + '<span id="warpMeshStatus" style="color:var(--mu);font-size:10px"></span>'
      + '</div>';
    anchor.insertAdjacentElement('afterend', card);
    bindPanel();
  }

  function initUI() {
    if (typeof document === 'undefined' || typeof LM === 'undefined') return;
    buildPanel();
    bindPanel();
  }

  root.AvaWarp = API;
  root.__warpRefresh = refreshUI;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI);
    else initUI();
    root.addEventListener('load', function () { setTimeout(function () { try { initUI(); refreshUI(); } catch (_) { } }, 0); });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
