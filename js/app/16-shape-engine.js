/* Animate-class Phase 1A: vector shape engine.
   Pure helpers (Node + browser) for filled Bezier shapes, solid/linear/radial fills,
   point hit testing, matrix inversion and SVG path/gradient output.
   Browser integration upgrades the existing vector renderer, Fill tool and SVG export. */
(function (root) {
  'use strict';

  function num(v, d) { const n = +v; return Number.isFinite(n) ? n : d; }
  function clamp01(v) { v = +v; return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0; }
  function fmt(v) {
    const n = +v;
    if (!Number.isFinite(n)) return '0';
    const r = Math.round(n * 1000) / 1000;
    return String(r === 0 ? 0 : r);
  }
  function escapeXml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch];
    });
  }
  function shapePoints(s) { return (s && Array.isArray(s.p)) ? s.p : []; }

  /* Optional hole rings for compound/boolean shapes: s.holes = [[[x,y],...], ...].
     Holes are flattened straight-segment rings cut out of the outer path (even-odd fill). */
  function shapeHoleRings(s) {
    if (!s || !Array.isArray(s.holes) || !s.holes.length) return [];
    const out = [];
    for (let i = 0; i < s.holes.length; i++) {
      const ring = s.holes[i];
      if (Array.isArray(ring) && ring.length >= 3) out.push(ring);
    }
    return out;
  }

  /* Per-node stroke width multipliers: s.widths[i] scales the base stroke width at node i.
     Missing/invalid entries fall back to 1 (uniform). Clamped to 0.05..3. */
  function widthAtNode(s, i) {
    const n = shapePoints(s).length;
    if (i < 0 || i >= n) return 1;
    const ws = (s && Array.isArray(s.widths)) ? s.widths : null;
    let v = (ws && ws[i] != null) ? +ws[i] : 1;
    if (!Number.isFinite(v) || v <= 0) v = 1;
    return Math.max(0.05, Math.min(3, v));
  }
  function shapeWidthProfile(s) {
    const n = shapePoints(s).length;
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = widthAtNode(s, i);
    return out;
  }
  function hasWidthProfile(s) {
    if (!s || !Array.isArray(s.widths) || shapePoints(s).length < 2) return false;
    const n = shapePoints(s).length;
    for (let i = 0; i < n; i++) { if (Math.abs(widthAtNode(s, i) - 1) > 0.01) return true; }
    return false;
  }
  /* Flattened variable-width stroke segments: [[x0,y0,x1,y1,width], ...] or null when uniform.
     Combines per-node widths with the linear taper envelope (taper applies to open paths only). */
  function variableStrokeSegments(s, baseW, steps) {
    const p = shapePoints(s);
    const n = p.length;
    if (n < 2 || !(+baseW > 0)) return null;
    const t0 = (s.taperStart == null ? 1 : Math.max(0.05, Math.min(2, +s.taperStart || 1)));
    const t1 = (s.taperEnd == null ? 1 : Math.max(0.05, Math.min(2, +s.taperEnd || 1)));
    const closed = !!s.closed && n > 2;
    const hasTaper = !s.closed && n > 2 && (Math.abs(t0 - 1) > 0.01 || Math.abs(t1 - 1) > 0.01);
    if (!hasTaper && !hasWidthProfile(s)) return null;
    const widths = shapeWidthProfile(s);
    const prof = new Array(n);
    for (let i = 0; i < n; i++) {
      const env = hasTaper ? (t0 + (t1 - t0) * (i / (n - 1))) : 1;
      prof[i] = widths[i] * env;
    }
    const SUB = Math.max(2, Math.min(24, Math.round(+steps || 8)));
    const segCount = closed ? n : n - 1;
    const out = [];
    for (let k = 0; k < segCount; k++) {
      const i0 = k, i1 = (k + 1) % n;
      const a = p[i0], b = p[i1];
      const h1 = handleOut(a, b), h2 = handleIn(b, a);
      let px = +a[0], py = +a[1];
      for (let j = 1; j <= SUB; j++) {
        const t = j / SUB, u = 1 - t;
        const x = u * u * u * a[0] + 3 * u * u * t * (a[0] + h1.x) + 3 * u * t * t * (b[0] + h2.x) + t * t * t * b[0];
        const y = u * u * u * a[1] + 3 * u * u * t * (a[1] + h1.y) + 3 * u * t * t * (b[1] + h2.y) + t * t * t * b[1];
        const wm = prof[i0] + (prof[i1] - prof[i0]) * ((j - 0.5) / SUB);
        out.push([px, py, x, y, Math.max(0.25, baseW * wm)]);
        px = x; py = y;
      }
    }
    return out;
  }

  /* Match js/app/13-vector-path-editor.js handle rules so existing paths render/edit identically. */
  function handleIn(n, prev) {
    if (!n) return { x: 0, y: 0 };
    if (n[7] === 'corner') return { x: 0, y: 0 };
    if (n.length > 4 && (n[3] || n[4])) return { x: n[3], y: n[4] };
    const p = prev || n;
    return { x: -(p[0] - n[0]) / 6, y: -(p[1] - n[1]) / 6 };
  }
  function handleOut(n, next) {
    if (!n) return { x: 0, y: 0 };
    if (n[7] === 'corner') return { x: 0, y: 0 };
    if (n.length > 6 && (n[5] || n[6])) return { x: n[5], y: n[6] };
    const q = next || n;
    return { x: (q[0] - n[0]) / 6, y: (q[1] - n[1]) / 6 };
  }

  function traceShape(ctx, s, forceClosed) {
    const p = shapePoints(s);
    if (!p.length) return;
    const closed = forceClosed != null ? !!forceClosed : !!s.closed;
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]);
    if (p.length === 1) return;
    for (let k = 0; k < p.length - 1; k++) {
      const a = p[k], b = p[k + 1];
      const h1 = handleOut(a, b), h2 = handleIn(b, a);
      ctx.bezierCurveTo(a[0] + h1.x, a[1] + h1.y, b[0] + h2.x, b[1] + h2.y, b[0], b[1]);
    }
    if (closed && p.length > 2) {
      const a = p[p.length - 1], b = p[0];
      const h1 = handleOut(a, b), h2 = handleIn(b, a);
      ctx.bezierCurveTo(a[0] + h1.x, a[1] + h1.y, b[0] + h2.x, b[1] + h2.y, b[0], b[1]);
      ctx.closePath();
    }
    if (closed) {
      const holes = shapeHoleRings(s);
      for (let h = 0; h < holes.length; h++) {
        const r = holes[h];
        ctx.moveTo(+r[0][0], +r[0][1]);
        for (let j = 1; j < r.length; j++) ctx.lineTo(+r[j][0], +r[j][1]);
        ctx.closePath();
      }
    }
  }

  /* Flatten cubic segments into a polygon (nodes + sampled curve points). */
  function flattenShape(s, steps) {
    const p = shapePoints(s);
    if (!p.length) return [];
    if (p.length === 1) return [[+p[0][0], +p[0][1]]];
    steps = Math.max(2, Math.min(64, Math.round(+steps || 12)));
    const n = p.length;
    const closed = !!s.closed && n > 2;
    const segCount = closed ? n : n - 1;
    const out = [];
    for (let k = 0; k < segCount; k++) {
      const a = p[k], b = p[(k + 1) % n];
      const h1 = handleOut(a, b), h2 = handleIn(b, a);
      for (let j = 0; j < steps; j++) {
        const t = j / steps, u = 1 - t;
        const x = u * u * u * a[0] + 3 * u * u * t * (a[0] + h1.x) + 3 * u * t * t * (b[0] + h2.x) + t * t * t * b[0];
        const y = u * u * u * a[1] + 3 * u * u * t * (a[1] + h1.y) + 3 * u * t * t * (b[1] + h2.y) + t * t * t * b[1];
        out.push([x, y]);
      }
    }
    if (!closed) {
      const last = p[n - 1];
      out.push([+last[0], +last[1]]);
    }
    return out;
  }

  function shapeBounds(s) {
    const p = shapePoints(s);
    if (!p.length) return { x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < p.length; i++) {
      const x = +p[i][0], y = +p[i][1];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    const poly = flattenShape(s, 10);
    for (let j = 0; j < poly.length; j++) {
      const x = poly[j][0], y = poly[j][1];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    return { x: minX, y: minY, w: Math.max(0, maxX - minX), h: Math.max(0, maxY - minY), cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }

  /* Apply an affine transform to a shape's geometry in place: anchors, bezier
     handles (relative vectors), gradient coordinates and variable-width
     profiles. Used by the multi-selection transform box (post-57 C6). */
  function transformShapeGeometry(s, xf) {
    if (!s || typeof s !== 'object') return s;
    xf = xf || {};
    const sx = Number.isFinite(+xf.scaleX) ? +xf.scaleX : 1;
    const sy = Number.isFinite(+xf.scaleY) ? +xf.scaleY : 1;
    const ox = Number.isFinite(+xf.originX) ? +xf.originX : 0;
    const oy = Number.isFinite(+xf.originY) ? +xf.originY : 0;
    const rot = Number.isFinite(+xf.rotate) ? +xf.rotate : 0;
    const tx = Number.isFinite(+xf.translateX) ? +xf.translateX : 0;
    const ty = Number.isFinite(+xf.translateY) ? +xf.translateY : 0;
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const lx = function (dx, dy) {
      const a = dx * sx, b = dy * sy;
      return [a * cos - b * sin, a * sin + b * cos];
    };
    const mapPt = function (x, y) {
      const r = lx((+x || 0) - ox, (+y || 0) - oy);
      return [ox + r[0] + tx, oy + r[1] + ty];
    };
    if (Array.isArray(s.p)) {
      for (let i = 0; i < s.p.length; i++) {
        const n = s.p[i];
        if (!Array.isArray(n)) continue;
        const np = mapPt(n[0], n[1]);
        n[0] = np[0]; n[1] = np[1];
        if (n.length > 4) {
          const hi = lx(+n[3] || 0, +n[4] || 0);
          n[3] = hi[0]; n[4] = hi[1];
        }
        if (n.length > 6) {
          const ho = lx(+n[5] || 0, +n[6] || 0);
          n[5] = ho[0]; n[6] = ho[1];
        }
      }
    }
    const wScale = Math.sqrt(Math.max(1e-9, Math.abs(sx * sy)));
    if (xf.scaleWidths !== false && Array.isArray(s.widths)) {
      for (let i = 0; i < s.widths.length; i++) {
        const w = +s.widths[i];
        if (Number.isFinite(w)) s.widths[i] = Math.max(0.05, Math.round(w * wScale * 10000) / 10000);
      }
    }
    if (s.fill && typeof s.fill === 'object') {
      const f = s.fill;
      if (f.type === 'linear') {
        if ([f.x0, f.y0].every(Number.isFinite)) { const a = mapPt(f.x0, f.y0); f.x0 = a[0]; f.y0 = a[1]; }
        if ([f.x1, f.y1].every(Number.isFinite)) { const b = mapPt(f.x1, f.y1); f.x1 = b[0]; f.y1 = b[1]; }
      } else if (f.type === 'radial') {
        if ([f.cx, f.cy].every(Number.isFinite)) { const c = mapPt(f.cx, f.cy); f.cx = c[0]; f.cy = c[1]; }
        if (Number.isFinite(+f.fx) && Number.isFinite(+f.fy)) { const q = mapPt(+f.fx, +f.fy); f.fx = q[0]; f.fy = q[1]; }
        if (Number.isFinite(+f.r1)) f.r1 = Math.max(1, +f.r1 * wScale);
        if (Number.isFinite(+f.r2)) f.r2 = Math.max(1, +f.r2 * wScale);
      }
    }
    return s;
  }

  function normalizeStops(stops, colorA, colorB) {
    if (Array.isArray(stops) && stops.length) {
      return stops.map(function (st, i) {
        const o = st && st.o != null ? st.o : (st && st.offset != null ? st.offset : (stops.length > 1 ? i / (stops.length - 1) : 0));
        const aRaw = st && st.a != null ? st.a : (st && st.opacity != null ? st.opacity : 1);
        return { o: clamp01(o), c: String((st && (st.c || st.color)) || '#000000'), a: clamp01(num(aRaw, 1)) };
      }).sort(function (a, b) { return a.o - b.o; });
    }
    const a = colorA || '#3e9fe8';
    const b = colorB || colorA || '#6e56cf';
    return [{ o: 0, c: String(a), a: 1 }, { o: 1, c: String(b), a: 1 }];
  }

  function sortGradientStops(stops) {
    return normalizeStops(stops);
  }

  function stopHexRgb(color) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color || '').trim());
    if (!m) return null;
    let h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function mixHexColor(c1, c2, t) {
    const a = stopHexRgb(c1), b = stopHexRgb(c2);
    if (!a || !b) return c1;
    const k = clamp01(t);
    function h2(n) { const str = Math.round(n).toString(16); return str.length < 2 ? '0' + str : str; }
    return '#' + h2(a[0] + (b[0] - a[0]) * k) + h2(a[1] + (b[1] - a[1]) * k) + h2(a[2] + (b[2] - a[2]) * k);
  }

  function addGradientStop(stops) {
    const list = normalizeStops(stops);
    if (!list.length) return list;
    if (list.length === 1) return normalizeStops([list[0], { o: 1, c: list[0].c, a: list[0].a }]);
    let best = 0, bestGap = -Infinity;
    for (let i = 0; i < list.length - 1; i++) {
      const gap = list[i + 1].o - list[i].o;
      if (gap > bestGap) { bestGap = gap; best = i; }
    }
    const A = list[best], B = list[best + 1];
    const mid = { o: (A.o + B.o) / 2, c: mixHexColor(A.c, B.c, 0.5), a: A.a + (B.a - A.a) * 0.5 };
    const out = list.slice();
    out.splice(best + 1, 0, mid);
    return normalizeStops(out);
  }

  function removeGradientStop(stops, idx) {
    const list = normalizeStops(stops);
    if (list.length <= 2 || idx < 0 || idx >= list.length) return list;
    const out = list.slice();
    out.splice(idx, 1);
    return normalizeStops(out);
  }

  /* post-57 C8: gradient axis/stop helpers shared by on-canvas handles and tests. */
  function gradientAxis(fill) {
    if (!fill || typeof fill !== 'object') return null;
    const type = String(fill.type || '').toLowerCase();
    if (type === 'linear' && [fill.x0, fill.y0, fill.x1, fill.y1].every(function (v) { return Number.isFinite(+v); })) {
      return { type: 'linear', ax: +fill.x0, ay: +fill.y0, bx: +fill.x1, by: +fill.y1,
        dx: +fill.x1 - +fill.x0, dy: +fill.y1 - +fill.y0, len: Math.hypot(+fill.x1 - +fill.x0, +fill.y1 - +fill.y0) };
    }
    if (type === 'radial' && [fill.cx, fill.cy, fill.r1].every(function (v) { return Number.isFinite(+v); })) {
      const r = Math.max(0.001, +fill.r1);
      return { type: 'radial', ax: +fill.cx, ay: +fill.cy, bx: +fill.cx + r, by: +fill.cy, dx: r, dy: 0, len: r };
    }
    return null;
  }
  function gradientPointAt(fill, offset) {
    const ax = gradientAxis(fill);
    if (!ax) return null;
    const t = clamp01(offset);
    return { x: ax.ax + ax.dx * t, y: ax.ay + ax.dy * t };
  }
  function gradientOffsetAt(fill, x, y) {
    const ax = gradientAxis(fill);
    if (!ax) return 0;
    const l2 = ax.dx * ax.dx + ax.dy * ax.dy || 1;
    return clamp01((((+x || 0) - ax.ax) * ax.dx + ((+y || 0) - ax.ay) * ax.dy) / l2);
  }
  function gradientStopColorAt(fill, offset) {
    const stops = normalizeStops(fill && fill.stops);
    const t = clamp01(offset);
    if (!stops.length) return { c: '#000000', a: 1 };
    if (t <= stops[0].o) return { c: stops[0].c, a: stops[0].a };
    const last = stops[stops.length - 1];
    if (t >= last.o) return { c: last.c, a: last.a };
    for (let i = 0; i < stops.length - 1; i++) {
      const A = stops[i], B = stops[i + 1];
      if (t >= A.o && t <= B.o) {
        const span = B.o - A.o;
        const k = span > 1e-9 ? (t - A.o) / span : 0;
        return { c: mixHexColor(A.c, B.c, k), a: A.a + (B.a - A.a) * k };
      }
    }
    return { c: last.c, a: last.a };
  }
  function addGradientStopAt(stops, offset) {
    const list = normalizeStops(stops);
    const o = clamp01(offset);
    const col = gradientStopColorAt({ type: 'linear', x0: 0, y0: 0, x1: 1, y1: 0, stops: list }, o);
    let at = list.length;
    for (let i = 0; i < list.length; i++) { if (list[i].o > o + 1e-9) { at = i; break; } }
    const out = list.slice();
    out.splice(at, 0, { o: o, c: col.c, a: col.a });
    return { stops: normalizeStops(out), index: at };
  }
  function moveGradientStop(stops, idx, offset) {
    const list = normalizeStops(stops);
    if (idx < 0 || idx >= list.length) return { stops: list, index: Math.max(0, Math.min(list.length - 1, idx || 0)) };
    const moved = list[idx];
    moved.o = clamp01(offset);
    list.sort(function (a, b) { return a.o - b.o; });
    return { stops: list.map(function (st) { return { o: st.o, c: st.c, a: st.a }; }), index: list.indexOf(moved) };
  }
  function clampRadialFocus(fill) {
    if (!fill || String(fill.type || '').toLowerCase() !== 'radial') return fill;
    const cx = num(fill.cx, 0), cy = num(fill.cy, 0);
    const r1 = Math.max(1, Math.min(100000, num(fill.r1, 1)));
    fill.cx = cx; fill.cy = cy; fill.r1 = r1;
    let fx = (fill.fx == null || fill.fx === '') ? cx : +fill.fx;
    let fy = (fill.fy == null || fill.fy === '') ? cy : +fill.fy;
    if (!Number.isFinite(fx)) fx = cx;
    if (!Number.isFinite(fy)) fy = cy;
    const dx = fx - cx, dy = fy - cy, d = Math.hypot(dx, dy), lim = Math.max(0, r1 - 0.001);
    if (d > lim) {
      if (d > 1e-9) { fx = cx + dx / d * lim; fy = cy + dy / d * lim; }
      else { fx = cx; fy = cy; }
    }
    fill.fx = Math.round(fx * 1000) / 1000;
    fill.fy = Math.round(fy * 1000) / 1000;
    return fill;
  }
  function clampGradientFill(fill) {
    if (!fill || typeof fill !== 'object') return fill;
    const type = String(fill.type || '').toLowerCase();
    if (type === 'radial') { clampRadialFocus(fill); if (fill.r0 != null) fill.r0 = Math.max(0, Math.min(fill.r1 * 0.99, +fill.r0 || 0)); }
    else if (type === 'linear') {
      ['x0', 'y0', 'x1', 'y1'].forEach(function (k) { if (!Number.isFinite(+fill[k])) fill[k] = 0; });
    }
    return fill;
  }
  function gradientStopBarRect(shape, cw, ch) {
    const pts = shapePoints(shape);
    if (!pts.length) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const n = pts[i]; if (!Array.isArray(n)) continue;
      const x = +n[0] || 0, y = +n[1] || 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    if (!isFinite(minX)) return null;
    const Wc = Math.max(40, +cw || 540), Hc = Math.max(40, +ch || 540);
    const w = Math.max(40, Math.min(240, Math.max(96, maxX - minX + 24), Wc - 8));
    const x = Math.max(4, Math.min(Wc - 4 - w, (minX + maxX) / 2 - w / 2));
    const y = Math.max(4, Math.min(Hc - 28, maxY + 22));
    return { x: x, y: y, w: w, h: 6 };
  }

  function normalizeFill(fill) {
    if (fill == null || fill === '' || fill === 'none') return null;
    if (typeof fill === 'string') return { type: 'solid', color: fill };
    if (typeof fill !== 'object') return null;
    const type = String(fill.type || '').toLowerCase();
    if (type === 'solid' || !type) {
      const c = fill.color || fill.c;
      return c ? { type: 'solid', color: String(c) } : null;
    }
    if (type === 'linear') {
      return {
        type: 'linear',
        x0: num(fill.x0, 0), y0: num(fill.y0, 0), x1: num(fill.x1, 1), y1: num(fill.y1, 0),
        stops: normalizeStops(fill.stops, fill.colorA || fill.c1, fill.colorB || fill.c2)
      };
    }
    if (type === 'radial') {
      const out = {
        type: 'radial',
        cx: num(fill.cx, 0), cy: num(fill.cy, 0),
        r0: Math.max(0, num(fill.r0, 0)), r1: Math.max(1, Math.min(100000, num(fill.r1, 1))),
        stops: normalizeStops(fill.stops, fill.colorA || fill.c1, fill.colorB || fill.c2)
      };
      if (fill.fx != null && fill.fx !== '' && Number.isFinite(+fill.fx)) out.fx = +fill.fx;
      if (fill.fy != null && fill.fy !== '' && Number.isFinite(+fill.fy)) out.fy = +fill.fy;
      clampRadialFocus(out);
      return out;
    }
    return null;
  }

  function makeFill(kind, colorA, colorB, bounds, angleDeg) {
    kind = String(kind || 'solid').toLowerCase();
    const a = colorA || '#3e9fe8';
    const b = colorB || a;
    if (kind === 'none') return null;
    if (kind === 'solid') return { type: 'solid', color: a };
    const bx = bounds && Number.isFinite(+bounds.x) ? +bounds.x : 0;
    const by = bounds && Number.isFinite(+bounds.y) ? +bounds.y : 0;
    const bw = bounds && Number.isFinite(+bounds.w) ? +bounds.w : 100;
    const bh = bounds && Number.isFinite(+bounds.h) ? +bounds.h : 100;
    const cx = bx + bw / 2, cy = by + bh / 2;
    const stops = [{ o: 0, c: a, a: 1 }, { o: 1, c: b, a: 1 }];
    if (kind === 'radial') {
      return { type: 'radial', cx: cx, cy: cy, r0: 0, r1: Math.max(1, Math.max(bw, bh) / 2), stops: stops };
    }
    const ang = (num(angleDeg, 0) * Math.PI) / 180;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const half = Math.max(1, (Math.abs(bw * dx) + Math.abs(bh * dy)) / 2);
    return {
      type: 'linear',
      x0: cx - dx * half, y0: cy - dy * half, x1: cx + dx * half, y1: cy + dy * half,
      stops: stops
    };
  }

  function applyFillStyle(ctx, fill) {
    const f = normalizeFill(fill);
    if (!f) return false;
    if (f.type === 'solid') { ctx.fillStyle = f.color; return true; }
    if (f.type === 'linear' && ctx.createLinearGradient) {
      const g = ctx.createLinearGradient(f.x0, f.y0, f.x1, f.y1);
      for (let i = 0; i < f.stops.length; i++) { try { g.addColorStop(f.stops[i].o, svgParseColorAlpha(f.stops[i].c, f.stops[i].a == null ? 1 : f.stops[i].a)); } catch (e) {} }
      ctx.fillStyle = g; return true;
    }
    if (f.type === 'radial' && ctx.createRadialGradient) {
      const fx = (f.fx == null ? f.cx : f.fx), fy = (f.fy == null ? f.cy : f.fy);
      const g = ctx.createRadialGradient(fx, fy, f.r0, f.cx, f.cy, f.r1);
      for (let i = 0; i < f.stops.length; i++) { try { g.addColorStop(f.stops[i].o, svgParseColorAlpha(f.stops[i].c, f.stops[i].a == null ? 1 : f.stops[i].a)); } catch (e) {} }
      ctx.fillStyle = g; return true;
    }
    return false;
  }

  function drawShape(ctx, s) {
    const p = shapePoints(s);
    if (!p.length) return;
    const fill = normalizeFill(s.fill);
    const hasStroke = (+s.w || 0) > 0 && s.c && s.c !== 'none';
    if (!fill && !hasStroke) return;
    const wire = !!(typeof window !== 'undefined' && window.__wireframeMode);
    const baseAlpha = Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;
    ctx.save();
    ctx.lineCap = (['butt','round','square'].includes(s.cap) ? s.cap : 'round');
    ctx.lineJoin = (['miter','round','bevel'].includes(s.join) ? s.join : 'round');
    if (fill && p.length > 1 && !wire) {
      ctx.save();
      ctx.globalAlpha = baseAlpha * clamp01(s.fillA == null ? 1 : s.fillA);
      if (applyFillStyle(ctx, fill)) { traceShape(ctx, s, true); if (shapeHoleRings(s).length) ctx.fill('evenodd'); else ctx.fill(); }
      ctx.restore();
    }
    if (hasStroke || wire) {
      ctx.save();
      ctx.globalAlpha = baseAlpha * clamp01(s.sA == null ? 1 : s.sA);
      ctx.strokeStyle = wire ? '#00c8ff' : s.c;
      const baseW = wire ? 1 : (+s.w);
      const segs = wire ? null : variableStrokeSegments(s, baseW, 8);
      if (segs && segs.length) {
        // Variable-width stroke (per-node width profile and/or taper): draw sampled sub-segments.
        for (let i = 0; i < segs.length; i++) {
          const g = segs[i];
          ctx.lineWidth = Math.max(0.5, g[4]);
          ctx.beginPath();
          ctx.moveTo(g[0], g[1]);
          ctx.lineTo(g[2], g[3]);
          ctx.stroke();
        }
      } else {
        ctx.lineWidth = baseW;
        traceShape(ctx, s);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /* Pair start-frame points with end-frame points for shape tweening.
     Hints ([startIdx, endIdx] pairs) take priority; remaining points pair in order.
     Returns an array map where map[i] = end-frame point index paired with start-frame point i. */
  function shapeHintMap(pa, pb, hints) {
    const n = Math.min(pa ? pa.length : 0, pb ? pb.length : 0);
    const map = new Array(n);
    const usedB = new Array(n);
    for (let i = 0; i < n; i++) { map[i] = -1; usedB[i] = false; }
    if (Array.isArray(hints)) {
      for (let h = 0; h < hints.length; h++) {
        const pair = hints[h];
        if (!Array.isArray(pair) || pair.length < 2) continue;
        const ai = Math.floor(+pair[0]), bi = Math.floor(+pair[1]);
        if (!(ai >= 0 && ai < n && bi >= 0 && bi < n)) continue;
        if (map[ai] !== -1 || usedB[bi]) continue;
        map[ai] = bi; usedB[bi] = true;
      }
    }
    let nextB = 0;
    for (let i = 0; i < n; i++) {
      if (map[i] !== -1) continue;
      while (nextB < n && usedB[nextB]) nextB++;
      if (nextB < n) { map[i] = nextB; usedB[nextB] = true; nextB++; }
      else map[i] = i;
    }
    return map;
  }
  /* Shape tween easing presets: kind in linear|easeIn|easeOut|easeInOut. */
  function shapeEase(kind, t) {
    t = Math.max(0, Math.min(1, +t || 0));
    if (kind === 'easeIn') return t * t;
    if (kind === 'easeOut') return 1 - (1 - t) * (1 - t);
    if (kind === 'easeInOut') return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    return t;
  }
  function drawShapes(ctx, list) {
    if (!Array.isArray(list) || !list.length) return false;
    for (let i = 0; i < list.length; i++) drawShape(ctx, list[i]);
    return true;
  }

  function pointInPolygon(poly, x, y) {
    if (!poly || poly.length < 3) return false;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      const cross = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-12) + xi);
      if (cross) inside = !inside;
    }
    return inside;
  }

  /* Topmost closed/fillable shape whose interior contains the point, or -1. */
  function hitTestShapes(list, x, y) {
    if (!Array.isArray(list) || !list.length) return -1;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      if (!s) continue;
      const fill = normalizeFill(s.fill);
      if (!s.closed && !fill) continue;
      const poly = flattenShape(s, 10);
      if (poly.length >= 3 && pointInPolygon(poly, x, y)) {
        const holes = shapeHoleRings(s);
        let inHole = false;
        for (let h = 0; h < holes.length; h++) { if (pointInPolygon(holes[h], x, y)) { inHole = true; break; } }
        if (!inHole) return i;
      }
    }
    return -1;
  }

  function shapeToSVGPath(s) {
    const p = shapePoints(s);
    if (!p.length) return '';
    let d = 'M' + fmt(p[0][0]) + ' ' + fmt(p[0][1]);
    if (p.length === 1) return d;
    for (let k = 0; k < p.length - 1; k++) {
      const a = p[k], b = p[k + 1];
      const h1 = handleOut(a, b), h2 = handleIn(b, a);
      d += ' C' + fmt(a[0] + h1.x) + ' ' + fmt(a[1] + h1.y) + ' ' + fmt(b[0] + h2.x) + ' ' + fmt(b[1] + h2.y) + ' ' + fmt(b[0]) + ' ' + fmt(b[1]);
    }
    if (s.closed && p.length > 2) {
      const a = p[p.length - 1], b = p[0];
      const h1 = handleOut(a, b), h2 = handleIn(b, a);
      d += ' C' + fmt(a[0] + h1.x) + ' ' + fmt(a[1] + h1.y) + ' ' + fmt(b[0] + h2.x) + ' ' + fmt(b[1] + h2.y) + ' ' + fmt(b[0]) + ' ' + fmt(b[1]) + ' Z';
    }
    if (s.closed) {
      const holes = shapeHoleRings(s);
      for (let h = 0; h < holes.length; h++) {
        const r = holes[h];
        d += ' M' + fmt(r[0][0]) + ' ' + fmt(r[0][1]);
        for (let j = 1; j < r.length; j++) d += ' L' + fmt(r[j][0]) + ' ' + fmt(r[j][1]);
        d += ' Z';
      }
    }
    return d;
  }

  function gradientToSVG(fill, id) {
    const f = normalizeFill(fill);
    if (!f || f.type === 'solid') return '';
    const stops = (f.stops || []).map(function (st) {
      const sa = st.a == null ? 1 : clamp01(st.a);
      return '<stop offset="' + fmt(clamp01(st.o)) + '" stop-color="' + escapeXml(st.c) + '"' + (sa < 1 ? ' stop-opacity="' + fmt(sa) + '"' : '') + '/>';
    }).join('');
    const gid = escapeXml(id);
    if (f.type === 'linear') {
      return '<linearGradient id="' + gid + '" gradientUnits="userSpaceOnUse" x1="' + fmt(f.x0) + '" y1="' + fmt(f.y0) + '" x2="' + fmt(f.x1) + '" y2="' + fmt(f.y1) + '">' + stops + '</linearGradient>';
    }
    return '<radialGradient id="' + gid + '" gradientUnits="userSpaceOnUse" cx="' + fmt(f.cx) + '" cy="' + fmt(f.cy) + '" r="' + fmt(f.r1) + '" fx="' + fmt(f.fx == null ? f.cx : f.fx) + '" fy="' + fmt(f.fy == null ? f.cy : f.fy) + '">' + stops + '</radialGradient>';
  }

  function shapeToSVG(s, opts) {
    const p = shapePoints(s);
    if (!p.length) return '';
    opts = opts || {};
    const fill = normalizeFill(s.fill);
    const attrs = [];
    if (fill && p.length > 1) {
      if (fill.type === 'solid') attrs.push('fill="' + escapeXml(fill.color) + '"');
      else if (typeof opts.registerGradient === 'function') attrs.push('fill="url(#' + escapeXml(opts.registerGradient(fill)) + ')"');
      else attrs.push('fill="#3e9fe8"');
      if (s.fillA != null && clamp01(s.fillA) < 1) attrs.push('fill-opacity="' + fmt(clamp01(s.fillA)) + '"');
      if (shapeHoleRings(s).length) attrs.push('fill-rule="evenodd"');
    } else {
      attrs.push('fill="none"');
    }
    const hasStroke = (+s.w || 0) > 0 && s.c && s.c !== 'none';
    const varSegs = hasStroke ? variableStrokeSegments(s, +s.w, 6) : null;
    if (varSegs && varSegs.length) {
      /* Variable-width stroke: emit sampled sub-segments with per-segment stroke-width.
         SVG has no native variable-width stroke, so the visual result is approximated. */
      const parts = [];
      if (fill && p.length > 1) {
        const fAttrs = attrs.slice();
        fAttrs.push('stroke="none"');
        parts.push('<path d="' + shapeToSVGPath(s) + '" ' + fAttrs.join(' ') + '/>');
      }
      const cap = (['butt','round','square'].includes(s.cap) ? s.cap : 'round');
      const join = (['miter','round','bevel'].includes(s.join) ? s.join : 'round');
      const gAttrs = ['fill="none"', 'stroke="' + escapeXml(s.c) + '"', 'stroke-linecap="' + cap + '"', 'stroke-linejoin="' + join + '"'];
      if (s.sA != null && clamp01(s.sA) < 1) gAttrs.push('stroke-opacity="' + fmt(clamp01(s.sA)) + '"');
      let inner = '';
      for (let k = 0; k < varSegs.length; k++) {
        const g = varSegs[k];
        inner += '<path d="M' + fmt(g[0]) + ' ' + fmt(g[1]) + ' L' + fmt(g[2]) + ' ' + fmt(g[3]) + '" stroke-width="' + fmt(g[4]) + '"/>';
      }
      parts.push('<g ' + gAttrs.join(' ') + '>' + inner + '</g>');
      return parts.join('');
    }
    if (hasStroke) {
      const cap=(['butt','round','square'].includes(s.cap)?s.cap:'round');
    const join=(['miter','round','bevel'].includes(s.join)?s.join:'round');
    attrs.push('stroke="' + escapeXml(s.c) + '"', 'stroke-width="' + fmt(s.w) + '"', 'stroke-linecap="'+cap+'"', 'stroke-linejoin="'+join+'"');
      if (s.sA != null && clamp01(s.sA) < 1) attrs.push('stroke-opacity="' + fmt(clamp01(s.sA)) + '"');
    }
    return '<path d="' + shapeToSVGPath(s) + '" ' + attrs.join(' ') + '/>';
  }

  function invertMatrix(m) {
    if (!m) return null;
    const a = +m[0], b = +m[1], c = +m[2], d = +m[3], e = +m[4], f = +m[5];
    const det = a * d - b * c;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
    return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
  }
  function applyMatrix(m, x, y) {
    if (!m) return [x, y];
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  }


  function parsePathD(d) {
    // Minimal SVG path parser: M/m L/l H/h V/v C/c Q/q Z/z. Curves become cubic points.
    const tokens = String(d || '').match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+)(?:e[-+]?\d+)?/g) || [];
    let i = 0, cmd = null, x = 0, y = 0, sx = 0, sy = 0, prevC = null, prevQ = null;
    const shapes = [];
    let cur = null;
    function numTok() { return i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]) ? +tokens[i++] : NaN; }
    function hasNum() { return i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]); }
    function pushPt(px, py, inHx, inHy, outHx, outHy) {
      if (!cur) { cur = { p: [], c: '#16202b', w: 2, closed: false }; shapes.push(cur); }
      const pt = [px, py, 0.6, inHx || 0, inHy || 0, outHx || 0, outHy || 0, (inHx || inHy || outHx || outHy) ? 'smooth' : 'corner'];
      cur.p.push(pt);
      return pt;
    }
    function finish(close) { if (cur && cur.p.length) { cur.closed = !!close; } cur = null; prevC = prevQ = null; }
    while (i < tokens.length) {
      if (/^[a-zA-Z]$/.test(tokens[i])) cmd = tokens[i++];
      if (!cmd) break;
      const rel = (cmd === cmd.toLowerCase());
      const C = cmd.toUpperCase();
      if (C === 'M') {
        const nx = numTok(), ny = numTok(); if (!Number.isFinite(nx) || !Number.isFinite(ny)) break;
        x = rel ? x + nx : nx; y = rel ? y + ny : ny; finish(false);
        pushPt(x, y, 0, 0, 0, 0); sx = x; sy = y; cmd = rel ? 'l' : 'L'; prevC = prevQ = null;
      } else if (C === 'L') {
        while (hasNum()) { const nx = numTok(), ny = numTok(); if (!Number.isFinite(ny)) break; x = rel ? x + nx : nx; y = rel ? y + ny : ny; pushPt(x, y, 0, 0, 0, 0); prevC = prevQ = null; }
      } else if (C === 'H') {
        while (hasNum()) { const nx = numTok(); if (!Number.isFinite(nx)) break; x = rel ? x + nx : nx; pushPt(x, y, 0, 0, 0, 0); prevC = prevQ = null; }
      } else if (C === 'V') {
        while (hasNum()) { const ny = numTok(); if (!Number.isFinite(ny)) break; y = rel ? y + ny : ny; pushPt(x, y, 0, 0, 0, 0); prevC = prevQ = null; }
      } else if (C === 'C') {
        while (hasNum()) {
          let x1=numTok(), y1=numTok(), x2=numTok(), y2=numTok(), nx=numTok(), ny=numTok();
          if (![x1,y1,x2,y2,nx,ny].every(Number.isFinite)) break;
          if (rel) { x1+=x; y1+=y; x2+=x; y2+=y; nx+=x; ny+=y; }
          if (cur && cur.p.length) { const prev = cur.p[cur.p.length-1]; prev[5] = x1 - prev[0]; prev[6] = y1 - prev[1]; if (prev[5]||prev[6]||prev[3]||prev[4]) prev[7]='smooth'; }
          pushPt(nx, ny, x2 - nx, y2 - ny, 0, 0); x = nx; y = ny; prevC = {x:x2,y:y2}; prevQ = null;
        }
      } else if (C === 'S') {
        while (hasNum()) {
          let x2=numTok(), y2=numTok(), nx=numTok(), ny=numTok();
          if (![x2,y2,nx,ny].every(Number.isFinite)) break;
          if (rel) { x2+=x; y2+=y; nx+=x; ny+=y; }
          let x1=x, y1=y;
          if (prevC) { x1 = x*2 - prevC.x; y1 = y*2 - prevC.y; }
          if (cur && cur.p.length) { const prev = cur.p[cur.p.length-1]; prev[5] = x1 - prev[0]; prev[6] = y1 - prev[1]; if (prev[5]||prev[6]||prev[3]||prev[4]) prev[7]='smooth'; }
          pushPt(nx, ny, x2 - nx, y2 - ny, 0, 0); x = nx; y = ny; prevC = {x:x2,y:y2}; prevQ = null;
        }
      } else if (C === 'Q') {
        while (hasNum()) {
          let qx=numTok(), qy=numTok(), nx=numTok(), ny=numTok();
          if (![qx,qy,nx,ny].every(Number.isFinite)) break;
          if (rel) { qx+=x; qy+=y; nx+=x; ny+=y; }
          const c1x = x + 2/3*(qx-x), c1y = y + 2/3*(qy-y);
          const c2x = nx + 2/3*(qx-nx), c2y = ny + 2/3*(qy-ny);
          if (cur && cur.p.length) { const prev = cur.p[cur.p.length-1]; prev[5]=c1x-prev[0]; prev[6]=c1y-prev[1]; if (prev[5]||prev[6]||prev[3]||prev[4]) prev[7]='smooth'; }
          pushPt(nx, ny, c2x-nx, c2y-ny, 0, 0); x=nx; y=ny; prevQ={x:qx,y:qy}; prevC=null;
        }
      } else if (C === 'T') {
        while (hasNum()) {
          let nx=numTok(), ny=numTok(); if (![nx,ny].every(Number.isFinite)) break;
          if (rel) { nx+=x; ny+=y; }
          let qx=x, qy=y; if (prevQ) { qx = x*2-prevQ.x; qy = y*2-prevQ.y; }
          const c1x = x + 2/3*(qx-x), c1y = y + 2/3*(qy-y);
          const c2x = nx + 2/3*(qx-nx), c2y = ny + 2/3*(qy-ny);
          if (cur && cur.p.length) { const prev = cur.p[cur.p.length-1]; prev[5]=c1x-prev[0]; prev[6]=c1y-prev[1]; if (prev[5]||prev[6]||prev[3]||prev[4]) prev[7]='smooth'; }
          pushPt(nx, ny, c2x-nx, c2y-ny, 0, 0); x=nx; y=ny; prevQ={x:qx,y:qy}; prevC=null;
        }
      } else if (C === 'A') {
        while (hasNum()) {
          let rx=numTok(), ry=numTok(), rot=numTok(), laf=numTok(), sf=numTok(), nx=numTok(), ny=numTok();
          if (![rx,ry,rot,laf,sf,nx,ny].every(Number.isFinite)) break;
          if (rel) { nx+=x; ny+=y; }
          // Approximate arc as one or more cubic beziers (basic)
          const arcToCubics=(x0,y0,x1,y1,rx0,ry0,phiDeg,fa,fs)=>{
            const phi=phiDeg*Math.PI/180; const cosP=Math.cos(phi), sinP=Math.sin(phi);
            const dx=(x0-x1)/2, dy=(y0-y1)/2;
            const x1p=cosP*dx+sinP*dy, y1p=-sinP*dx+cosP*dy;
            let rxA=Math.abs(rx0), ryA=Math.abs(ry0);
            if(!rxA||!ryA){ return [[x0,y0,x1,y1,x1,y1]]; }
            const lam=(x1p*x1p)/(rxA*rxA)+(y1p*y1p)/(ryA*ryA);
            if(lam>1){ const s=Math.sqrt(lam); rxA*=s; ryA*=s; }
            const sign=(fa===fs)?-1:1;
            const num=Math.max(0,(rxA*rxA*ryA*ryA - rxA*rxA*y1p*y1p - ryA*ryA*x1p*x1p));
            const den=(rxA*rxA*y1p*y1p + ryA*ryA*x1p*x1p) || 1;
            const co=sign*Math.sqrt(num/den);
            const cxp=co*(rxA*y1p/ryA), cyp=co*(-ryA*x1p/rxA);
            const cx0=cosP*cxp - sinP*cyp + (x0+x1)/2;
            const cy0=sinP*cxp + cosP*cyp + (y0+y1)/2;
            const ang=(ux,uy,vx,vy)=>{ const dot=ux*vx+uy*vy; const len=Math.sqrt((ux*ux+uy*uy)*(vx*vx+vy*vy))||1; let a=Math.acos(Math.max(-1,Math.min(1,dot/len))); if(ux*vy-uy*vx<0) a=-a; return a; };
            const ux=(x1p-cxp)/rxA, uy=(y1p-cyp)/ryA;
            const vx=(-x1p-cxp)/rxA, vy=(-y1p-cyp)/ryA;
            let theta1=ang(1,0,ux,uy); let dtheta=ang(ux,uy,vx,vy);
            if(!fs && dtheta>0) dtheta-=Math.PI*2;
            if(fs && dtheta<0) dtheta+=Math.PI*2;
            const segs=Math.max(1, Math.ceil(Math.abs(dtheta)/(Math.PI/2)));
            const out=[];
            for(let k=0;k<segs;k++){
              const t1=theta1 + dtheta*k/segs;
              const t2=theta1 + dtheta*(k+1)/segs;
              const dt=t2-t1;
              const kf=4/3*Math.tan(dt/4);
              const c1x=Math.cos(t1)-kf*Math.sin(t1), c1y=Math.sin(t1)+kf*Math.cos(t1);
              const c2x=Math.cos(t2)+kf*Math.sin(t2), c2y=Math.sin(t2)-kf*Math.cos(t2);
              const p1=[cx0 + cosP*rxA*c1x - sinP*ryA*c1y, cy0 + sinP*rxA*c1x + cosP*ryA*c1y];
              const p2=[cx0 + cosP*rxA*c2x - sinP*ryA*c2y, cy0 + sinP*rxA*c2x + cosP*ryA*c2y];
              const p3=[cx0 + cosP*rxA*Math.cos(t2) - sinP*ryA*Math.sin(t2), cy0 + sinP*rxA*Math.cos(t2) + cosP*ryA*Math.sin(t2)];
              const p0k = k===0 ? [x0,y0] : out[out.length-1].slice(4,6);
              out.push([p0k[0],p0k[1],p1[0],p1[1],p2[0],p2[1],p3[0],p3[1]]);
            }
            return out;
          };
          const cubics = arcToCubics(x,y,nx,ny,rx,ry,rot,!!laf,!!sf);
          for(const seg of cubics){
            const c1x=seg[2], c1y=seg[3], c2x=seg[4], c2y=seg[5], ex=seg[6], ey=seg[7];
            if (cur && cur.p.length) { const prev = cur.p[cur.p.length-1]; prev[5]=c1x-prev[0]; prev[6]=c1y-prev[1]; if (prev[5]||prev[6]||prev[3]||prev[4]) prev[7]='smooth'; }
            pushPt(ex, ey, c2x-ex, c2y-ey, 0, 0); x=ex; y=ey; prevC={x:c2x,y:c2y}; prevQ=null;
          }
        }
      } else if (C === 'Z') {
        x = sx; y = sy; finish(true);
      } else {
        if (hasNum()) numTok(); else i++;
      }
    }
    finish(false);
    return shapes.filter(s => s.p && s.p.length > 1);
  }
  function parseSVGStyle(str) {
    const out = {};
    String(str || '').split(';').forEach(function (part) {
      const k = part.indexOf(':');
      if (k < 0) return;
      const key = part.slice(0, k).trim().toLowerCase();
      const val = part.slice(k + 1).trim();
      if (key && val) out[key] = val;
    });
    return out;
  }

  function svgParseColorAlpha(color, alpha) {
    const a = clamp01(num(alpha, 1));
    const c = String(color || '').trim();
    if (!c) return c;
    if (a >= 0.999) return c;
    let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c);
    if (m) {
      let h = m[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + fmt(a) + ')';
    }
    m = /^rgba?\(([^)]+)\)$/i.exec(c);
    if (m) {
      const p = m[1].split(/[\s,\/]+/).filter(Boolean);
      if (p.length >= 3) {
        const baseA = p.length >= 4 ? num(p[3], 1) : 1;
        return 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + fmt(clamp01(baseA * a)) + ')';
      }
    }
    return c;
  }

  function svgGradCoord(v, pctBase, fallback) {
    if (v == null || v === '') return fallback;
    const str = String(v).trim();
    if (/%$/.test(str)) {
      const p = parseFloat(str);
      return Number.isFinite(p) ? (p / 100) * pctBase : fallback;
    }
    const n = parseFloat(str);
    return Number.isFinite(n) ? n : fallback;
  }

  function svgMatScale(m) {
    if (!m) return 1;
    const det = Math.abs((+m[0] || 0) * (+m[3] || 0) - (+m[1] || 0) * (+m[2] || 0));
    return det > 1e-12 ? Math.sqrt(det) : 1;
  }

  function resolveSVGGradient(def, opts) {
    if (!def || !def.stops || !def.stops.length) return null;
    opts = opts || {};
    const type = String(def.type || 'linear').toLowerCase() === 'radial' ? 'radial' : 'linear';
    const obb = (def.units || 'objectBoundingBox') !== 'userSpaceOnUse';
    const bbox = opts.bbox || { x: 0, y: 0, w: 1, h: 1 };
    const bw = Math.max(0, num(bbox.w, 1)), bh = Math.max(0, num(bbox.h, 1));
    const bx = num(bbox.x, 0), by = num(bbox.y, 0);
    const vw = Math.max(1e-6, num(opts.viewport && opts.viewport.w, 100));
    const vh = Math.max(1e-6, num(opts.viewport && opts.viewport.h, 100));
    const diag = Math.sqrt((vw * vw + vh * vh) / 2);
    const bdiag = Math.sqrt((bw * bw + bh * bh) / 2);
    const gm = Array.isArray(def.matrix) ? def.matrix : null;
    const em = Array.isArray(opts.matrix) ? opts.matrix : null;
    const xBase = obb ? 1 : vw, yBase = obb ? 1 : vh, rBase = obb ? 1 : diag;
    const stops = def.stops.map(function (st, i) {
      let o = st && st.offset != null ? st.offset : (def.stops.length > 1 ? i / (def.stops.length - 1) : 0);
      if (typeof o === 'string' && /%$/.test(o.trim())) o = parseFloat(o) / 100;
      return { o: clamp01(num(o, 0)), c: svgParseColorAlpha(st && st.color || '#000000', st && st.opacity == null ? 1 : st.opacity) };
    });
    const xMap = obb ? function (x) { return bx + x * bw; } : function (x) { return x; };
    const yMap = obb ? function (y) { return by + y * bh; } : function (y) { return y; };
    const rMap = obb ? function (r) { return r * bdiag; } : function (r) { return r; };
    if (type === 'linear') {
      let x1 = svgGradCoord(def.x1, xBase, obb ? 0 : 0);
      let y1 = svgGradCoord(def.y1, yBase, obb ? 0 : 0);
      let x2 = svgGradCoord(def.x2, xBase, obb ? 1 : vw);
      let y2 = svgGradCoord(def.y2, yBase, obb ? 0 : 0);
      if (gm) { const p1 = applyMatrix(gm, x1, y1), p2 = applyMatrix(gm, x2, y2); x1 = p1[0]; y1 = p1[1]; x2 = p2[0]; y2 = p2[1]; }
      let ax = xMap(x1), ay = yMap(y1), bx2 = xMap(x2), by2 = yMap(y2);
      if (em) { const p1 = applyMatrix(em, ax, ay), p2 = applyMatrix(em, bx2, by2); ax = p1[0]; ay = p1[1]; bx2 = p2[0]; by2 = p2[1]; }
      return normalizeFill({ type: 'linear', x0: ax, y0: ay, x1: bx2, y1: by2, stops: stops });
    }
    let cx = svgGradCoord(def.cx, xBase, obb ? 0.5 : vw / 2);
    let cy = svgGradCoord(def.cy, yBase, obb ? 0.5 : vh / 2);
    let r = svgGradCoord(def.r, rBase, obb ? 0.5 : diag / 2);
    if (gm) {
      const pc = applyMatrix(gm, cx, cy); cx = pc[0]; cy = pc[1];
      r = r * svgMatScale(gm);
    }
    let ux = xMap(cx), uy = yMap(cy), ur = Math.max(0.001, rMap(r));
    if (em) {
      const pc = applyMatrix(em, ux, uy); ux = pc[0]; uy = pc[1];
      ur = Math.max(0.001, ur * svgMatScale(em));
    }
    return normalizeFill({ type: 'radial', cx: ux, cy: uy, r0: 0, r1: ur, stops: stops });
  }

  /* ---------------- Vector boolean ops (basic) ----------------
     Uses vendored polygon-clipping on flattened closed paths (curves become straight segments).
     Result shapes keep the fill/stroke of the base (first) shape and support holes via s.holes. */
  function getBooleanClipper() {
    if (root && root.polygonClipping) return root.polygonClipping;
    if (typeof require === 'function') {
      try { return require('../vendor-polygon-clipping.js'); } catch (_) {}
    }
    return null;
  }
  function cleanRing(ring) {
    const out = [];
    if (!Array.isArray(ring)) return out;
    for (let i = 0; i < ring.length; i++) {
      const pt = ring[i];
      if (!pt) continue;
      const x = +pt[0], y = +pt[1];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (out.length) {
        const prev = out[out.length - 1];
        if (Math.abs(prev[0] - x) < 1e-9 && Math.abs(prev[1] - y) < 1e-9) continue;
      }
      out.push([x, y]);
    }
    if (out.length > 1) {
      const a = out[0], b = out[out.length - 1];
      if (Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9) out.pop();
    }
    return out;
  }
  function simplifyRingRDP(ring, eps) {
    const n = ring ? ring.length : 0;
    if (n <= 4 || !(eps > 0)) return ring;
    const pts = ring.concat([ring[0]]);
    const keep = new Array(pts.length);
    keep[0] = true; keep[pts.length - 1] = true;
    const stack = [[0, pts.length - 1]];
    const eps2 = eps * eps;
    while (stack.length) {
      const seg = stack.pop();
      const a = seg[0], b = seg[1];
      if (b - a < 2) continue;
      const ax = pts[a][0], ay = pts[a][1], bx = pts[b][0], by = pts[b][1];
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      let best = -1, bestD = -1;
      for (let i = a + 1; i < b; i++) {
        const px = pts[i][0], py = pts[i][1];
        let d;
        if (len2 < 1e-12) d = (px - ax) * (px - ax) + (py - ay) * (py - ay);
        else {
          let t = ((px - ax) * dx + (py - ay) * dy) / len2;
          t = Math.max(0, Math.min(1, t));
          const qx = ax + dx * t, qy = ay + dy * t;
          d = (px - qx) * (px - qx) + (py - qy) * (py - qy);
        }
        if (d > bestD) { bestD = d; best = i; }
      }
      if (best > 0 && bestD > eps2) {
        keep[best] = true;
        stack.push([a, best]);
        stack.push([best, b]);
      }
    }
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) { if (keep[i]) out.push(ring[i]); }
    return out;
  }
  function boolGeometryForShape(s, steps) {
    const p = shapePoints(s);
    if (!s || !s.closed || p.length < 3) return null;
    const outer = cleanRing(flattenShape(s, steps));
    if (outer.length < 3) return null;
    const geom = [outer];
    const holes = shapeHoleRings(s);
    for (let h = 0; h < holes.length; h++) {
      const hr = cleanRing(holes[h]);
      if (hr.length >= 3) geom.push(hr);
    }
    return geom;
  }
  function ringToCornerNodes(ring) {
    const nodes = [];
    for (let i = 0; i < ring.length; i++) nodes.push([ring[i][0], ring[i][1], 0.6, 0, 0, 0, 0, 'corner']);
    return nodes;
  }
  function cloneStyleValue(v) {
    if (v == null || typeof v !== 'object') return v;
    try { return JSON.parse(JSON.stringify(v)); } catch (_) { return v; }
  }
  function booleanShapes(shapes, op, opts) {
    const clip = getBooleanClipper();
    if (!clip) return { ok: false, shapes: [], error: 'Boolean library not loaded' };
    op = String(op || '').toLowerCase();
    if (op === 'intersection') op = 'intersect';
    if (op === 'difference') op = 'subtract';
    if (op !== 'union' && op !== 'subtract' && op !== 'intersect') return { ok: false, shapes: [], error: 'Unknown boolean operation' };
    const list = Array.isArray(shapes) ? shapes.filter(Boolean) : [];
    if (list.length < 2) return { ok: false, shapes: [], error: 'Select at least two closed vector shapes' };
    const steps = Math.max(4, Math.min(64, Math.round(+(opts && opts.steps) || 20)));
    const geoms = [];
    for (let i = 0; i < list.length; i++) {
      const g = boolGeometryForShape(list[i], steps);
      if (!g) return { ok: false, shapes: [], error: 'Boolean needs closed vector shapes with 3+ points' };
      geoms.push(g);
    }
    let res;
    try {
      if (op === 'union') res = clip.union.apply(clip, geoms);
      else if (op === 'intersect') res = clip.intersection.apply(clip, geoms);
      else res = clip.difference.apply(clip, geoms);
    } catch (e) {
      return { ok: false, shapes: [], error: 'Boolean failed: ' + (e && e.message ? e.message : 'geometry error') };
    }
    const base = list[0];
    const out = [];
    try {
      if (Array.isArray(res)) {
        for (let pi = 0; pi < res.length; pi++) {
          const rings = res[pi];
          if (!Array.isArray(rings) || !rings.length) continue;
          const outer = cleanRing(simplifyRingRDP(cleanRing(rings[0]), 0.02));
          if (outer.length < 3) continue;
          const holes = [];
          for (let ri = 1; ri < rings.length; ri++) {
            const hr = cleanRing(simplifyRingRDP(cleanRing(rings[ri]), 0.02));
            if (hr.length >= 3) holes.push(hr);
          }
          const ns = { p: ringToCornerNodes(outer), closed: true };
          if (holes.length) ns.holes = holes;
          if (base.fill != null) ns.fill = cloneStyleValue(base.fill);
          if (base.fillA != null) ns.fillA = base.fillA;
          if (base.c != null) ns.c = base.c;
          if (base.w != null) ns.w = base.w;
          if (base.sA != null) ns.sA = base.sA;
          if (base.cap != null) ns.cap = base.cap;
          if (base.join != null) ns.join = base.join;
          out.push(ns);
        }
      }
    } catch (e) {
      return { ok: false, shapes: [], error: 'Boolean result parse failed' };
    }
    if (!out.length) return { ok: true, shapes: [], empty: true };
    return { ok: true, shapes: out };
  }

  /* ---------------- post-57 C11: ink bottle + merge-shape union painting helpers ----------------
     Pure helpers shared by the Ink bottle panel/tool and Vector Merge shape freehand mode. */
  function strokeRibbonShape(stroke, opts) {
    if (!stroke || !Array.isArray(stroke.p) || stroke.p.length < 2) return null;
    opts = opts || {};
    const p = stroke.p;
    const n = p.length;
    const baseW = (+stroke.w > 0) ? +stroke.w : ((+opts.width > 0) ? +opts.width : 4);
    const t0 = (stroke.taperStart == null) ? 1 : Math.max(0.05, Math.min(2, +stroke.taperStart || 1));
    const t1 = (stroke.taperEnd == null) ? 1 : Math.max(0.05, Math.min(2, +stroke.taperEnd || 1));
    const hasTaper = !!(stroke.taperStart != null || stroke.taperEnd != null) && (Math.abs(t0 - 1) > 0.01 || Math.abs(t1 - 1) > 0.01);
    const prof = new Array(n);
    for (let i = 0; i < n; i++) {
      const env = hasTaper ? (t0 + (t1 - t0) * (i / Math.max(1, n - 1))) : 1;
      prof[i] = Math.max(0.05, widthAtNode(stroke, i) * env);
    }
    const reqSteps = Math.round(+opts.steps || 0);
    const autoSteps = Math.max(2, Math.min(8, Math.round(64 / Math.max(1, n))));
    const SUB = Math.max(2, Math.min(24, reqSteps || autoSteps));
    const samples = [];
    for (let k = 0; k < n - 1; k++) {
      const a = p[k], b = p[k + 1];
      if (!a || !b) continue;
      const h1 = handleOut(a, b), h2 = handleIn(b, a);
      const j0 = (k === 0) ? 0 : 1;
      for (let j = j0; j <= SUB; j++) {
        const t = j / SUB, u = 1 - t;
        const x = u * u * u * a[0] + 3 * u * u * t * (a[0] + h1.x) + 3 * u * t * t * (b[0] + h2.x) + t * t * t * b[0];
        const y = u * u * u * a[1] + 3 * u * u * t * (a[1] + h1.y) + 3 * u * t * t * (b[1] + h2.y) + t * t * t * b[1];
        const w = baseW * (prof[k] + (prof[k + 1] - prof[k]) * t);
        samples.push([x, y, Math.max(0.5, w)]);
      }
    }
    const pts = [];
    for (let i = 0; i < samples.length; i++) {
      const q = samples[i];
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) > 0.01) pts.push(q);
    }
    if (pts.length < 2) return null;
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next[0] - prev[0], ty = next[1] - prev[1];
      const len = Math.hypot(tx, ty);
      if (len < 1e-9) { tx = 1; ty = 0; } else { tx /= len; ty /= len; }
      const nx = -ty, ny = tx, r = pts[i][2] / 2;
      left.push([pts[i][0] + nx * r, pts[i][1] + ny * r]);
      right.push([pts[i][0] - nx * r, pts[i][1] - ny * r]);
    }
    const cap = String(opts.cap || stroke.cap || 'round').toLowerCase();
    if (cap === 'square') {
      const ext = function (a, b, atEnd) {
        let dx = b[0] - a[0], dy = b[1] - a[1];
        const len = Math.hypot(dx, dy);
        if (len < 1e-9) return;
        dx /= len; dy /= len;
        const i = atEnd ? pts.length - 1 : 0;
        const r = pts[i][2] / 2;
        const s = atEnd ? 1 : -1;
        for (let side = 0; side < 2; side++) {
          const arr = side === 0 ? left : right;
          arr[i][0] += dx * r * s; arr[i][1] += dy * r * s;
        }
      };
      ext(pts[0], pts[1], false);
      ext(pts[pts.length - 2], pts[pts.length - 1], true);
    }
    const poly = left.slice();
    const CAPSTEPS = Math.max(2, Math.min(12, Math.round(+opts.capSteps || 5)));
    if (cap === 'round') {
      const ex = pts[pts.length - 1], prev = pts[pts.length - 2];
      const ang = Math.atan2(ex[1] - prev[1], ex[0] - prev[0]) + Math.PI / 2;
      const r = ex[2] / 2;
      for (let i = 1; i < CAPSTEPS; i++) {
        const a = ang - Math.PI * (i / CAPSTEPS);
        poly.push([ex[0] + Math.cos(a) * r, ex[1] + Math.sin(a) * r]);
      }
    }
    for (let i = right.length - 1; i >= 0; i--) poly.push(right[i]);
    if (cap === 'round') {
      const st = pts[0], nxt = pts[1];
      const ang = Math.atan2(nxt[1] - st[1], nxt[0] - st[0]) + Math.PI / 2;
      const r = st[2] / 2;
      for (let i = 1; i < CAPSTEPS; i++) {
        const a = ang - Math.PI - Math.PI * (i / CAPSTEPS);
        poly.push([st[0] + Math.cos(a) * r, st[1] + Math.sin(a) * r]);
      }
    }
    if (poly.length < 3) return null;
    const color = stroke.c || '#16202b';
    const fillIn = normalizeFill(stroke.fill);
    const out = {
      p: poly.map(function (q) { return [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000, 0.6, 0, 0, 0, 0, 'corner']; }),
      closed: true,
      c: color,
      w: 0,
      cap: 'round',
      join: 'round',
      fill: fillIn ? cloneStyleValue(fillIn) : { type: 'solid', color: color }
    };
    if (stroke.fillA != null) out.fillA = stroke.fillA;
    if (stroke.sA != null) out.sA = stroke.sA;
    return out;
  }

  /* Closed boolean region for any shape: closed shapes stay as-is; open brush
     strokes become filled ribbon outlines so they participate in unions. */
  function mergeRegionShape(s) {
    if (!s || !Array.isArray(s.p) || s.p.length < 2) return null;
    if (s.closed && s.p.length >= 3) return s;
    return strokeRibbonShape(s);
  }

  function pointNearShape(shape, x, y, pad) {
    if (!shape || !Array.isArray(shape.p) || !shape.p.length) return false;
    const poly = flattenShape(shape, 8);
    if (!poly.length) return false;
    if (shape.closed && poly.length >= 3 && pointInPolygon(poly, x, y)) return true;
    let half = (+shape.w || 0) / 2;
    if (Array.isArray(shape.widths) && shape.widths.length) {
      let mx = 1;
      for (let i = 0; i < shape.widths.length; i++) mx = Math.max(mx, +shape.widths[i] || 1);
      half *= mx;
    }
    const lim = Math.max(1.5, (+pad || 0) + half);
    const lim2 = lim * lim;
    if (poly.length === 1) return Math.pow(poly[0][0] - x, 2) + Math.pow(poly[0][1] - y, 2) <= lim2;
    for (let i = 1; i < poly.length; i++) {
      const ax = poly[i - 1][0], ay = poly[i - 1][1], bx = poly[i][0], by = poly[i][1];
      const dx = bx - ax, dy = by - ay;
      const l2 = dx * dx + dy * dy;
      let t = l2 > 1e-12 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0;
      t = Math.max(0, Math.min(1, t));
      const px = ax + dx * t, py = ay + dy * t;
      if (Math.pow(px - x, 2) + Math.pow(py - y, 2) <= lim2) return true;
    }
    return false;
  }

  function findMergeTargets(list, points, width, maxSamples) {
    if (!Array.isArray(list) || !list.length) return [];
    const src = Array.isArray(points) ? points : [];
    if (!src.length) return [];
    const capN = Math.max(2, Math.min(64, Math.round(+maxSamples || 24)));
    const dense = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i];
      if (!a) continue;
      dense.push(a);
      const b = src[i + 1];
      if (b) {
        const ax = +a[0], ay = +a[1], bx = +b[0], by = +b[1];
        if ([ax, ay, bx, by].every(Number.isFinite)) {
          dense.push([ax + (bx - ax) * 0.25, ay + (by - ay) * 0.25]);
          dense.push([ax + (bx - ax) * 0.5, ay + (by - ay) * 0.5]);
          dense.push([ax + (bx - ax) * 0.75, ay + (by - ay) * 0.75]);
        }
      }
    }
    if (!dense.length) return [];
    const step = Math.max(1, Math.ceil(dense.length / capN));
    const samples = [];
    for (let i = 0; i < dense.length; i += step) samples.push(dense[i]);
    if ((dense.length - 1) % step !== 0 && dense[dense.length - 1] !== samples[samples.length - 1]) samples.push(dense[dense.length - 1]);
    const pad = Math.max(2, (+width || 0) / 2);
    const hits = new Set();
    for (let s = 0; s < samples.length; s++) {
      const q = samples[s];
      const x = +q[0], y = +q[1];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      for (let i = list.length - 1; i >= 0; i--) {
        if (pointNearShape(list[i], x, y, pad)) hits.add(i);
      }
      if (hits.size >= 12) break;
    }
    return Array.from(hits).sort(function (a, b) { return a - b; });
  }

  /* Union a new freehand stroke into selected shapes or shapes under the stroke.
     Returns { ok, merged, replaced:[idx...], shapes:[...], error? }. Mutates no input. */
  function mergeStrokeIntoShapes(list, selectionIdxs, strokeShape, opts) {
    opts = opts || {};
    if (!Array.isArray(list) || !strokeShape) return { ok: false, merged: false, replaced: [], shapes: [], error: 'No stroke geometry' };
    const ribbon = strokeRibbonShape(strokeShape, { steps: opts.ribbonSteps, cap: opts.cap || strokeShape.cap });
    if (!ribbon) return { ok: false, merged: false, replaced: [], shapes: [], error: 'Stroke has no geometry' };
    const valid = [];
    if (Array.isArray(selectionIdxs) && selectionIdxs.length) {
      const seen = new Set();
      for (let i = 0; i < selectionIdxs.length; i++) {
        const raw = selectionIdxs[i];
        const idx = Number.isInteger(raw) ? raw : Math.floor(+raw);
        if (idx >= 0 && idx < list.length && !seen.has(idx)) { seen.add(idx); valid.push(idx); }
      }
      valid.sort(function (a, b) { return a - b; });
    }
    let targets = valid;
    if (!targets.length) {
      const pts = (Array.isArray(opts.points) && opts.points.length) ? opts.points : strokeShape.p;
      targets = findMergeTargets(list, pts, strokeShape.w, opts.maxSamples);
    }
    if (!targets.length) return { ok: true, merged: false, replaced: [], shapes: [ribbon] };
    const regions = [];
    for (let i = 0; i < targets.length; i++) {
      const reg = mergeRegionShape(list[targets[i]]);
      if (reg) regions.push(reg);
    }
    if (!regions.length) return { ok: true, merged: false, replaced: [], shapes: [ribbon] };
    const res = booleanShapes(regions.concat([ribbon]), 'union', { steps: opts.steps || 12 });
    if (!res.ok || !res.shapes.length) {
      return { ok: false, merged: false, replaced: [], shapes: [], error: res.error || 'Union failed' };
    }
    // Boolean ops can emit numerically degenerate zero-area slivers along near-collinear
    // ribbon edges; drop those so a merged stroke stays a clean single/few-part shape.
    const cleaned = res.shapes.filter(function (s) {
      const b = shapeBounds(s);
      return b.w >= 0.05 && b.h >= 0.05;
    });
    if (!cleaned.length) {
      return { ok: true, merged: false, replaced: [], shapes: [ribbon] };
    }
    return { ok: true, merged: true, replaced: targets, shapes: cleaned };
  }

  /* ---- Ink bottle style pick / transfer / apply ---- */
  function inkStyleFromShape(s) {
    if (!s || typeof s !== 'object') return null;
    const f = normalizeFill(s.fill);
    const style = {
      c: s.c || '#16202b',
      w: (+s.w > 0) ? +s.w : 6,
      cap: s.cap || 'round',
      join: s.join || 'round',
      taperStart: (s.taperStart == null) ? 1 : Math.max(0.05, Math.min(2, +s.taperStart || 1)),
      taperEnd: (s.taperEnd == null) ? 1 : Math.max(0.05, Math.min(2, +s.taperEnd || 1)),
      fillType: f ? f.type : 'none',
      colorA: s.c || '#3e9fe8',
      colorB: s.c || '#3e9fe8',
      angle: 0
    };
    if (f) {
      if (f.type === 'solid') {
        style.colorA = f.color;
        style.colorB = f.color;
      } else if (Array.isArray(f.stops) && f.stops.length) {
        style.colorA = f.stops[0].c;
        style.colorB = f.stops[f.stops.length - 1].c;
        style.stops = f.stops.map(function (st) { return { o: st.o, c: st.c, a: st.a == null ? 1 : st.a }; });
      }
      if (f.type === 'linear' && [f.x0, f.y0, f.x1, f.y1].every(function (v) { return Number.isFinite(+v); })) {
        const ang = Math.atan2(+f.y1 - +f.y0, +f.x1 - +f.x0) * 180 / Math.PI;
        style.angle = Math.round(ang * 100) / 100;
      }
    }
    return style;
  }

  function applyInkStyle(s, style, opts) {
    if (!s || typeof s !== 'object' || !style) return false;
    opts = opts || {};
    const mode = String(opts.mode || style.mode || 'stroke').toLowerCase();
    let changed = false;
    if (mode === 'stroke' || mode === 'both') {
      const before = JSON.stringify([s.c, s.w, s.cap, s.join, s.taperStart, s.taperEnd]);
      if (typeof style.c === 'string' && style.c) s.c = style.c;
      if (Number.isFinite(+style.w) && +style.w > 0) s.w = +style.w;
      if (style.cap && ['round', 'butt', 'square'].indexOf(style.cap) >= 0) s.cap = style.cap;
      if (style.join && ['round', 'miter', 'bevel'].indexOf(style.join) >= 0) s.join = style.join;
      if (style.taperStart != null && Number.isFinite(+style.taperStart)) s.taperStart = Math.max(0.05, Math.min(2, +style.taperStart));
      if (style.taperEnd != null && Number.isFinite(+style.taperEnd)) s.taperEnd = Math.max(0.05, Math.min(2, +style.taperEnd));
      if (JSON.stringify([s.c, s.w, s.cap, s.join, s.taperStart, s.taperEnd]) !== before) changed = true;
    }
    if (mode === 'clear') {
      if (Object.prototype.hasOwnProperty.call(s, 'fill')) { delete s.fill; changed = true; }
    }
    if (mode === 'fill' || mode === 'both') {
      let kind = style.fillType ? String(style.fillType).toLowerCase() : '';
      let srcFill = null;
      if (!kind && style.fill) { srcFill = normalizeFill(style.fill); kind = srcFill ? srcFill.type : 'none'; }
      if (!kind) kind = 'none';
      if (kind === 'none' || style.hasFill === false) {
        if (Object.prototype.hasOwnProperty.call(s, 'fill')) { delete s.fill; changed = true; }
      } else if (kind === 'solid' || kind === 'linear' || kind === 'radial') {
        const b = shapeBounds(s);
        const bounds = (b && Number.isFinite(b.x)) ? b : { x: 0, y: 0, w: 100, h: 100, cx: 50, cy: 50 };
        let a = style.colorA || (srcFill && srcFill.color) || style.c || '#3e9fe8';
        let c2 = style.colorB || a;
        let stops = Array.isArray(style.stops) && style.stops.length ? style.stops : null;
        if (srcFill && srcFill.type !== 'solid') {
          if (Array.isArray(srcFill.stops) && srcFill.stops.length) stops = srcFill.stops;
          if (srcFill.stops && srcFill.stops.length) { a = srcFill.stops[0].c; c2 = srcFill.stops[srcFill.stops.length - 1].c; }
        }
        let fill = makeFill(kind, a, c2, bounds, +style.angle || 0);
        if (fill && (kind === 'linear' || kind === 'radial') && stops && stops.length) fill.stops = normalizeStops(stops, a, c2);
        if (fill) { s.fill = fill; s.closed = true; changed = true; }
      }
    }
    return changed;
  }

  function applyInkBottleToShapes(shapes, indices, style, opts) {
    const list = Array.isArray(shapes) ? shapes : [];
    let rawIdxs;
    if (indices == null || indices === 'all') rawIdxs = list.map(function (_, i) { return i; });
    else if (Array.isArray(indices)) rawIdxs = indices;
    else rawIdxs = [indices];
    const seen = new Set();
    const valid = [];
    let changed = 0;
    for (let k = 0; k < rawIdxs.length; k++) {
      const idx = Math.floor(+rawIdxs[k]);
      if (!(idx >= 0 && idx < list.length) || seen.has(idx)) continue;
      seen.add(idx);
      valid.push(idx);
      if (applyInkStyle(list[idx], style, opts)) changed++;
    }
    return { count: valid.length, changed: changed, indices: valid };
  }

  function inkBottleHitTest(list, x, y) {
    if (!Array.isArray(list) || !list.length) return -1;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      if (!s || !Array.isArray(s.p) || !s.p.length) continue;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let k = 0; k < s.p.length; k++) {
        const n = s.p[k];
        if (!n) continue;
        const nx = +n[0] || 0, ny = +n[1] || 0;
        if (nx < minX) minX = nx; if (nx > maxX) maxX = nx;
        if (ny < minY) minY = ny; if (ny > maxY) maxY = ny;
      }
      let wMax = 1;
      if (Array.isArray(s.widths) && s.widths.length) {
        for (let k = 0; k < s.widths.length; k++) wMax = Math.max(wMax, +s.widths[k] || 1);
      }
      const pad = Math.max(6, ((+s.w || 2) * wMax) / 2 + 4);
      if (x >= minX - pad && x <= maxX + pad && y >= minY - pad && y <= maxY + pad) return i;
    }
    return -1;
  }

  /* ---------------- Paint-bucket region helpers (gap closing + contour fill) ---------------- */
  function dilateMask(mask, w, h, radius) {
    const r = Math.max(0, Math.round(+radius || 0));
    const out = new Uint8Array(w * h);
    if (!mask || w <= 0 || h <= 0) return out;
    if (!r) { out.set(mask); return out; }
    const tmp = new Uint8Array(w * h);
    // horizontal max within +-r (sliding count)
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let cnt = 0;
      const end0 = Math.min(w - 1, r);
      for (let x = 0; x <= end0; x++) if (mask[row + x]) cnt++;
      for (let x = 0; x < w; x++) {
        tmp[row + x] = cnt > 0 ? 1 : 0;
        const add = x + r + 1, rem = x - r;
        if (add < w && mask[row + add]) cnt++;
        if (rem >= 0 && mask[row + rem]) cnt--;
      }
    }
    // vertical max within +-r
    for (let x = 0; x < w; x++) {
      let cnt = 0;
      const end0 = Math.min(h - 1, r);
      for (let y = 0; y <= end0; y++) if (tmp[y * w + x]) cnt++;
      for (let y = 0; y < h; y++) {
        out[y * w + x] = cnt > 0 ? 1 : 0;
        const add = y + r + 1, rem = y - r;
        if (add < h && tmp[add * w + x]) cnt++;
        if (rem >= 0 && tmp[rem * w + x]) cnt--;
      }
    }
    return out;
  }
  function floodRegionMask(barrier, w, h, sx, sy) {
    if (!barrier || w <= 0 || h <= 0) return null;
    sx = Math.floor(+sx); sy = Math.floor(+sy);
    if (!(sx >= 0 && sx < w && sy >= 0 && sy < h)) return null;
    const si = sy * w + sx;
    if (barrier[si]) return null;
    const out = new Uint8Array(w * h);
    const stack = new Int32Array(w * h);
    let sp = 0, count = 0, touches = false;
    out[si] = 1; stack[sp++] = si;
    while (sp > 0) {
      const i = stack[--sp]; count++;
      const x = i % w, y = (i / w) | 0;
      if (x === 0 || x === w - 1 || y === 0 || y === h - 1) touches = true;
      if (x > 0 && !out[i - 1] && !barrier[i - 1]) { out[i - 1] = 1; stack[sp++] = i - 1; }
      if (x < w - 1 && !out[i + 1] && !barrier[i + 1]) { out[i + 1] = 1; stack[sp++] = i + 1; }
      if (y > 0 && !out[i - w] && !barrier[i - w]) { out[i - w] = 1; stack[sp++] = i - w; }
      if (y < h - 1 && !out[i + w] && !barrier[i + w]) { out[i + w] = 1; stack[sp++] = i + w; }
    }
    return { mask: out, count: count, touchesBorder: touches };
  }
  function maskToContourShapes(mask, w, h, opts) {
    opts = opts || {};
    const unsimplified = [];
    // directed lattice edges around filled cells (clockwise around the filled region)
    const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h) ? (mask[y * w + x] ? 1 : 0) : 0;
    const edges = new Map();
    function addEdge(x1, y1, x2, y2, dir) {
      const key = x1 + ',' + y1;
      let arr = edges.get(key);
      if (!arr) { arr = []; edges.set(key, arr); }
      arr.push({ x1: x1, y1: y1, x2: x2, y2: y2, dir: dir, used: false });
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!mask[y * w + x]) continue;
        if (!at(x, y - 1)) addEdge(x, y, x + 1, y, 0);
        if (!at(x + 1, y)) addEdge(x + 1, y, x + 1, y + 1, 1);
        if (!at(x, y + 1)) addEdge(x + 1, y + 1, x, y + 1, 2);
        if (!at(x - 1, y)) addEdge(x, y + 1, x, y, 3);
      }
    }
    const starts = [];
    edges.forEach(function (arr) { for (let i = 0; i < arr.length; i++) starts.push(arr[i]); });
    const turns = [1, 0, 3, 2]; // right, straight, left, back: hug the filled region on the right
    for (let si = 0; si < starts.length; si++) {
      let e = starts[si];
      if (e.used) continue;
      const ring = [];
      let guard = 0;
      const sx = e.x1, sy = e.y1;
      while (e && !e.used && guard++ < 8000000) {
        e.used = true;
        ring.push([e.x1, e.y1]);
        const vx = e.x2, vy = e.y2;
        if (vx === sx && vy === sy) break;
        const cands = edges.get(vx + ',' + vy) || [];
        let pick = null;
        for (let t = 0; t < turns.length && !pick; t++) {
          const want = (e.dir + turns[t]) % 4;
          for (let ci = 0; ci < cands.length; ci++) {
            if (!cands[ci].used && cands[ci].dir === want) { pick = cands[ci]; break; }
          }
        }
        e = pick;
      }
      if (ring.length < 4) continue;
      // keep only corner vertices (drop collinear unit-step points)
      const corners = [];
      for (let i = 0; i < ring.length; i++) {
        const a = ring[(i - 1 + ring.length) % ring.length], b = ring[i], c = ring[(i + 1) % ring.length];
        const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
        if (cross !== 0) corners.push(b);
      }
      if (corners.length < 3) continue;
      let area2 = 0;
      for (let i = 0; i < corners.length; i++) {
        const a = corners[i], b = corners[(i + 1) % corners.length];
        area2 += a[0] * b[1] - b[0] * a[1];
      }
      if (Math.abs(area2) / 2 < Math.max(0.5, +(opts.minArea) || 1)) continue;
      const eps = (+opts.simplify != null) ? Math.max(0, +opts.simplify) : 0.8;
      const simp = eps > 0 ? simplifyRingRDP(corners, eps) : corners;
      if (simp.length < 3) continue;
      unsimplified.push({ pts: simp, signed: area2, area: Math.abs(area2) / 2 });
    }
    const outers = [];
    const holes = [];
    for (let i = 0; i < unsimplified.length; i++) {
      if (unsimplified[i].signed > 0) outers.push({ pts: unsimplified[i].pts, area: unsimplified[i].area, holes: [] });
      else holes.push(unsimplified[i]);
    }
    for (let hi = 0; hi < holes.length; hi++) {
      const hring = holes[hi].pts;
      let hx = 0, hy = 0;
      for (let k = 0; k < hring.length; k++) { hx += hring[k][0]; hy += hring[k][1]; }
      hx /= hring.length; hy /= hring.length;
      let best = -1, bestArea = Infinity;
      for (let oi = 0; oi < outers.length; oi++) {
        if (outers[oi].area < holes[hi].area) continue;
        if (outers[oi].area >= bestArea) continue;
        if (pointInPolygon(outers[oi].pts, hx, hy)) { best = oi; bestArea = outers[oi].area; }
      }
      if (best >= 0) outers[best].holes.push(hring);
    }
    const ox = +opts.ox || 0, oy = +opts.oy || 0;
    const fill = normalizeFill(opts.fill != null ? opts.fill : (opts.fillColor || opts.color || '#3e9fe8')) || { type: 'solid', color: (opts.fillColor || opts.color || '#3e9fe8') };
    const strokeW = Math.max(0, +opts.strokeW || 0);
    const strokeColor = opts.color != null ? opts.color : 'none';
    const shapes = [];
    for (let oi = 0; oi < outers.length; oi++) {
      const o = outers[oi];
      const p = [];
      for (let k = 0; k < o.pts.length; k++) p.push([o.pts[k][0] + ox, o.pts[k][1] + oy, 0.6, 0, 0, 0, 0, 'corner']);
      const ns = { p: p, closed: true, fill: cloneStyleValue(fill), c: strokeColor, w: strokeW };
      if (o.holes.length) {
        ns.holes = o.holes.map(function (hr) {
          const arr = [];
          for (let k = 0; k < hr.length; k++) arr.push([hr[k][0] + ox, hr[k][1] + oy]);
          return arr;
        });
      }
      shapes.push(ns);
    }
    return shapes;
  }

  /* ---------------- post-57 C7: width graph helpers + vector brush library ---------------- */
  function widthProfilePreset(n, kind) {
    const count = Math.max(0, Math.floor(+n || 0));
    const out = new Array(count);
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0;
      let v = 1;
      if (kind === 'startThin') v = 0.25 + 0.75 * t;
      else if (kind === 'endThin') v = 1 - 0.75 * t;
      else if (kind === 'bothThin') v = 0.25 + 0.75 * Math.sin(Math.PI * t);
      else if (kind === 'pressure') v = 0.5 + 0.5 * Math.sin(Math.PI * t);
      out[i] = Math.max(0.05, Math.min(3, Math.round(v * 100) / 100));
    }
    return out;
  }
  function taperFactorAt(s, i) {
    const n = shapePoints(s).length;
    if (!s || !n || s.closed || n <= 2) return 1;
    const t0 = (s.taperStart == null ? 1 : Math.max(0.05, Math.min(2, +s.taperStart || 1)));
    const t1 = (s.taperEnd == null ? 1 : Math.max(0.05, Math.min(2, +s.taperEnd || 1)));
    if (Math.abs(t0 - 1) <= 0.01 && Math.abs(t1 - 1) <= 0.01) return 1;
    if (i < 0 || i >= n) return 1;
    const t = n > 1 ? i / (n - 1) : 0;
    return t0 + (t1 - t0) * t;
  }
  function effectiveWidthAt(s, i) {
    return widthAtNode(s, i) * taperFactorAt(s, i);
  }
  function effectiveWidthProfile(s) {
    const n = shapePoints(s).length;
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = effectiveWidthAt(s, i);
    return out;
  }

  function defaultVectorBrushes() {
    return [
      { name: 'Ink Round', cap: 'round', join: 'round', taperStart: 1, taperEnd: 1, widthProfile: 'uniform', builtin: true },
      { name: 'Ink Pen', cap: 'round', join: 'round', taperStart: 0.35, taperEnd: 0.35, widthProfile: 'bothThin', builtin: true },
      { name: 'Marker', cap: 'square', join: 'round', taperStart: 1, taperEnd: 1, widthProfile: 'uniform', builtin: true },
      { name: 'Soft Brush', cap: 'round', join: 'round', taperStart: 0.45, taperEnd: 0.45, widthProfile: 'pressure', builtin: true },
      { name: 'Chalk', cap: 'butt', join: 'bevel', taperStart: 0.6, taperEnd: 0.85, widthProfile: 'startThin', builtin: true },
      { name: 'Calligraphy', cap: 'butt', join: 'miter', taperStart: 0.4, taperEnd: 1, widthProfile: 'endThin', builtin: true }
    ];
  }
  function sanitizeVectorBrush(raw, i) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const name = String(raw.name == null ? '' : raw.name).trim().slice(0, 40);
    if (!name) return null;
    const cap = (raw.cap === 'butt' || raw.cap === 'square') ? raw.cap : 'round';
    const join = (raw.join === 'miter' || raw.join === 'bevel') ? raw.join : 'round';
    const clampTaper = function (v) {
      if (v == null || v === '') return 1;
      const n = +v;
      return Number.isFinite(n) ? Math.max(0.05, Math.min(2, Math.round(n * 100) / 100)) : 1;
    };
    const widthProfile = (raw.widthProfile === 'startThin' || raw.widthProfile === 'endThin' || raw.widthProfile === 'bothThin' || raw.widthProfile === 'pressure') ? raw.widthProfile : 'uniform';
    return { name: name, cap: cap, join: join, taperStart: clampTaper(raw.taperStart), taperEnd: clampTaper(raw.taperEnd), widthProfile: widthProfile, builtin: !!raw.builtin };
  }
  function normalizeVectorBrushes(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    const seen = Object.create(null);
    for (let i = 0; i < list.length && out.length < 80; i++) {
      const b = sanitizeVectorBrush(list[i], i);
      if (!b) continue;
      const key = b.name.toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      b.builtin = false;
      out.push(b);
    }
    return out;
  }
  function vectorBrushLibrary(custom) {
    const builtins = defaultVectorBrushes();
    const reserved = Object.create(null);
    for (let i = 0; i < builtins.length; i++) reserved[builtins[i].name.toLowerCase()] = true;
    const customClean = normalizeVectorBrushes(custom).filter(function (b) { return !reserved[b.name.toLowerCase()]; });
    return builtins.concat(customClean);
  }
  function vectorBrushByName(list, name) {
    const key = String(name == null ? '' : name).trim().toLowerCase();
    if (!key) return null;
    if (Array.isArray(list)) {
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i] && String(list[i].name || '').trim().toLowerCase() === key) return list[i];
      }
      return null;
    }
    return vectorBrushLibrary(list).find(function (b) { return b.name.toLowerCase() === key; }) || null;
  }
  function applyVectorBrush(shape, brush) {
    if (!shape || !brush) return shape;
    const b = sanitizeVectorBrush(brush, 0);
    if (!b) return shape;
    shape.cap = b.cap;
    shape.join = b.join;
    shape.taperStart = b.taperStart;
    shape.taperEnd = b.taperEnd;
    const n = shapePoints(shape).length;
    if (n >= 2) {
      if (b.widthProfile === 'uniform') delete shape.widths;
      else shape.widths = widthProfilePreset(n, b.widthProfile);
    }
    return shape;
  }

  /* SVG optimizer: optional coordinate rounding, metadata/comment stripping, empty group
     removal, and dedupe of identical <defs> entries (rewriting url()/href references). */
  function _optRoundNumber(tok, prec) {
    const n = +tok;
    if (!Number.isFinite(n)) return tok;
    const f = Math.pow(10, Math.max(0, Math.min(8, prec)));
    let r = Math.round((n + (n >= 0 ? 1e-12 : -1e-12)) * f) / f;
    if (Object.is(r, -0)) r = 0;
    let out = r.toFixed(Math.max(0, Math.min(8, prec)));
    if (out.indexOf('.') >= 0) out = out.replace(/0+$/, '').replace(/\.$/, '');
    if (out === '-0') out = '0';
    return out;
  }
  function _optSplitDefChildren(str) {
    const out = [];
    let i = 0;
    while (i < str.length) {
      while (i < str.length && /\s/.test(str[i])) i++;
      if (i >= str.length) break;
      if (str.slice(i, i + 4) === '<!--') {
        const ce = str.indexOf('-->', i);
        if (ce < 0) { out.push(str.slice(i)); break; }
        out.push(str.slice(i, ce + 3)); i = ce + 3; continue;
      }
      const rest = str.slice(i);
      const m = /^<([A-Za-z][\w:-]*)\b[^>]*?(\/?)>/.exec(rest);
      if (!m) { out.push(rest); break; }
      const tag = m[1], selfClose = !!m[2], start = i;
      i += m[0].length;
      if (!selfClose) {
        const re = new RegExp('<\\/?' + tag + '\\b[^>]*?(\\/?)>', 'g');
        re.lastIndex = i;
        let depth = 1, mm;
        while ((mm = re.exec(str))) {
          const isClose = mm[0].charAt(1) === '/';
          const isSelf = !!mm[1];
          if (isClose) depth--;
          else if (!isSelf) depth++;
          if (depth === 0) { i = re.lastIndex; break; }
        }
        if (depth !== 0) i = str.length;
      }
      out.push(str.slice(start, i));
    }
    return out;
  }
  function optimizeSVG(svg, opts) {
    if (typeof svg !== 'string' || !svg) return svg || '';
    opts = opts || {};
    const precision = (opts.precision == null) ? 2 : Math.max(0, Math.min(8, +opts.precision || 0));
    const doRound = opts.round !== false;
    const doStripMeta = opts.stripMetadata !== false;
    const doStripGroups = opts.stripEmptyGroups !== false;
    const doDedupe = opts.dedupeDefs !== false;
    let out = String(svg);
    // Combine/rewrite <defs> blocks first so reference rewrites also hit defs content.
    if (doDedupe) {
      const blocks = [];
      out = out.replace(/<defs\b[^>]*>([\s\S]*?)<\/defs>/gi, function (m, inner) {
        blocks.push(inner || '');
        return blocks.length === 1 ? '\u0000FBDEFS\u0000' : '';
      });
      if (blocks.length) {
        const children = _optSplitDefChildren(blocks.join(''));
        const uniq = [], canonByNorm = Object.create(null), seenStyle = Object.create(null);
        const remap = Object.create(null);
        for (let ci = 0; ci < children.length; ci++) {
          let ch = children[ci];
          const trimmed = ch.replace(/^\s+|\s+$/g, '');
          if (!trimmed) continue;
          if (trimmed.slice(0, 4) === '<!--') continue;
          const tagM = /^<([A-Za-z][\w:-]*)\b/.exec(trimmed);
          const idM = tagM ? (new RegExp('^<' + tagM[1] + '\\b[^>]*?\\sid="([^"]+)"').exec(trimmed)) : null;
          if (idM) {
            const id = idM[1];
            const norm = trimmed.replace(/(<[A-Za-z][\w:-]*\b[^>]*?)\sid="[^"]*"/, '$1').replace(/\s+/g, ' ');
            if (canonByNorm[norm]) {
              if (canonByNorm[norm] !== id) remap[id] = canonByNorm[norm];
              continue;
            }
            canonByNorm[norm] = id;
          }
          if (tagM && tagM[1].toLowerCase() === 'style') {
            const normS = trimmed.replace(/\s+/g, ' ');
            if (seenStyle[normS]) continue;
            seenStyle[normS] = 1;
          }
          uniq.push(trimmed);
        }
        let defsOut = uniq.length ? '<defs>' + uniq.join('') + '</defs>' : '';
        out = out.replace('\u0000FBDEFS\u0000', defsOut);
        const remapIds = Object.keys(remap);
        if (remapIds.length && defsOut) {
          out = out.replace(/url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g, function (m, q, id) {
            return remap[id] ? 'url(#' + remap[id] + ')' : m;
          });
          out = out.replace(/\b(xlink:href|href)="#([^"]+)"/g, function (m, attr, id) {
            return remap[id] ? (attr + '="#' + remap[id] + '"') : m;
          });
        }
      }
    }
    if (doStripMeta) {
      out = out.replace(/<metadata\b[^>]*>[\s\S]*?<\/metadata>/gi, '');
      out = out.replace(/<!--[\s\S]*?-->/g, '');
      out = out.replace(/<(title|desc)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    }
    if (doRound) {
      const numTok = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;
      out = out.replace(/(\s(?:x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|fx|fy|width|height|offset|stroke-width|opacity|fill-opacity|stroke-opacity|stop-opacity|points|viewBox|d|transform)=")([^"]*)(")/g,
        function (m, pre, val, post) {
          if (val.indexOf('url(') >= 0 || val.indexOf('data:') >= 0) return m;
          return pre + val.replace(numTok, function (t) { return _optRoundNumber(t, precision); }) + post;
        });
    }
    if (doStripGroups) {
      out = out.replace(/<defs\b[^>]*>\s*<\/defs>/gi, '');
      for (let guard = 0; guard < 8; guard++) {
        const next = out.replace(/<g\b[^>]*>\s*<\/g>/gi, '').replace(/<g\b[^>]*\/>/gi, '');
        if (next === out) break;
        out = next;
      }
    }
    out = out.replace(/>\s+</g, '><').replace(/^\s+|\s+$/g, '');
    return out;
  }

  const api = {
    optimizeSVG: optimizeSVG,
    clamp01: clamp01,
    fmt: fmt,
    escapeXml: escapeXml,
    handleIn: handleIn,
    handleOut: handleOut,
    traceShape: traceShape,
    flattenShape: flattenShape,
    shapeHoleRings: shapeHoleRings,
    booleanShapes: booleanShapes,
    strokeRibbonShape: strokeRibbonShape,
    mergeRegionShape: mergeRegionShape,
    pointNearShape: pointNearShape,
    findMergeTargets: findMergeTargets,
    mergeStrokeIntoShapes: mergeStrokeIntoShapes,
    inkStyleFromShape: inkStyleFromShape,
    applyInkStyle: applyInkStyle,
    applyInkBottleToShapes: applyInkBottleToShapes,
    inkBottleHitTest: inkBottleHitTest,
    dilateMask: dilateMask,
    floodRegionMask: floodRegionMask,
    maskToContourShapes: maskToContourShapes,
    widthAtNode: widthAtNode,
    shapeWidthProfile: shapeWidthProfile,
    hasWidthProfile: hasWidthProfile,
    widthProfilePreset: widthProfilePreset,
    taperFactorAt: taperFactorAt,
    effectiveWidthAt: effectiveWidthAt,
    effectiveWidthProfile: effectiveWidthProfile,
    defaultVectorBrushes: defaultVectorBrushes,
    sanitizeVectorBrush: sanitizeVectorBrush,
    normalizeVectorBrushes: normalizeVectorBrushes,
    vectorBrushLibrary: vectorBrushLibrary,
    vectorBrushByName: vectorBrushByName,
    applyVectorBrush: applyVectorBrush,
    variableStrokeSegments: variableStrokeSegments,
    shapeHintMap: shapeHintMap,
    shapeEase: shapeEase,
    shapeBounds: shapeBounds,
    transformShapeGeometry: transformShapeGeometry,
    normalizeFill: normalizeFill,
    normalizeStops: normalizeStops,
    sortGradientStops: sortGradientStops,
    addGradientStop: addGradientStop,
    removeGradientStop: removeGradientStop,
    gradientAxis: gradientAxis,
    gradientPointAt: gradientPointAt,
    gradientOffsetAt: gradientOffsetAt,
    gradientStopColorAt: gradientStopColorAt,
    addGradientStopAt: addGradientStopAt,
    moveGradientStop: moveGradientStop,
    clampRadialFocus: clampRadialFocus,
    clampGradientFill: clampGradientFill,
    gradientStopBarRect: gradientStopBarRect,
    makeFill: makeFill,
    applyFillStyle: applyFillStyle,
    drawShape: drawShape,
    drawShapes: drawShapes,
    pointInPolygon: pointInPolygon,
    hitTestShapes: hitTestShapes,
    shapeToSVGPath: shapeToSVGPath,
    gradientToSVG: gradientToSVG,
    shapeToSVG: shapeToSVG,
    invertMatrix: invertMatrix,
    applyMatrix: applyMatrix,
    parsePathD: parsePathD,
    parseSVGStyle: parseSVGStyle,
    svgParseColorAlpha: svgParseColorAlpha,
    resolveSVGGradient: resolveSVGGradient
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AvaShapes = api;

})(typeof globalThis !== 'undefined' ? globalThis : this);

/* ---------------------------------------------------------------------------
   Browser integration (Phase 1A)
   - upgrades vector path rendering to filled/gradient shapes
   - applies layer transforms/timeline matrices to vector layers
   - Fill tool fills closed vector shapes before raster fallback
   - side-panel fill controls + SVG frame / SVG sequence export
--------------------------------------------------------------------------- */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const SH = window.AvaShapes;
  if (!SH) return;

  function $(id) { return document.getElementById(id); }
  function vlistFor(fi, li, make) {
    if (typeof vlist === 'function') return vlist(fi, li, make);
    return [];
  }
  function flashMsg(msg) {
    if (typeof flash === 'function') flash(msg);
  }

  /* Vector shapes keep using the existing pathRender hook, now with fills and gradients. */
  function shapePathRender(target, m, fr, i, ox, oy) {
    const list = fr && fr.v && fr.v[i];
    if (!list || !list.length) return false;
    target.save();
    if (ox || oy) target.translate(ox, oy);
    SH.drawShapes(target, list);
    target.restore();
    return true;
  }
  window.__pathRender = shapePathRender;

  /* Apply the same layer transform timeline/raster layers use. Also draw co-located raster pixels. */
  function shapeVecDrawLayer(target, c, m, i, fr, ox, oy, tFloat) {
    const list = fr && fr.v && fr.v[i];
    if (!list || !list.length) return false;
    if (m && (m.type==='rig'||m.type==='bone')) return false;
    let mat = null;
    let tf = (typeof tFloat === 'number' && Number.isFinite(tFloat)) ? tFloat : null;
    if (tf == null) {
      try { tf = (typeof cur !== 'undefined' && frames && typeof frames.indexOf === 'function' && frames.indexOf(fr) >= 0) ? frames.indexOf(fr) : 0; } catch (e) { tf = 0; }
    }
    try {
      const activeScene = (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null;
      const tl = activeScene && activeScene.layerTimeline;
      const sample = (tl && window.AvaTimeline && window.AvaTimeline.sampleLayer) ? window.AvaTimeline.sampleLayer(tl, i, tf) : null;
      if (sample && window.AvaTimeline && window.AvaTimeline.hasTransformProps(sample.props)) {
        mat = window.AvaTimeline.propsToMatrix(sample.props);
      }
    } catch (e) {}
    if (!mat) {
      const q = fr.c && fr.c[i];
      mat = (q && q._t) ? q._t : null;
    }
    const q = (m && m.s && m.sc) ? m.sc : (fr.c && fr.c[i]);
    target.save();
    if (mat) target.transform(mat[0], mat[1], mat[2], mat[3], mat[4] + (ox || 0), mat[5] + (oy || 0));
    else if (ox || oy) target.translate(ox, oy);
    if (q) target.drawImage(q, 0, 0);
    SH.drawShapes(target, list);
    target.restore();
    return true;
  }
  window.__upgradeVecDrawLayer = shapeVecDrawLayer;

  /* Scene effects (mask/shadow/motion blur) draw raster through drawBase, then call
     __upgradeVecBase for vectors. Draw shapes only (raster is already painted) using
     the legacy frame transform and parent offset so vectors stay aligned. */
  function shapeVecBase(target, m, fr, i, ox, oy) {
    const list = fr && fr.v && fr.v[i];
    if (!list || !list.length) return false;
    const q = (m && m.s && m.sc) ? m.sc : (fr.c && fr.c[i]);
    const mat = (q && q._t) ? q._t : null;
    target.save();
    if (mat) target.transform(mat[0], mat[1], mat[2], mat[3], mat[4] + (ox || 0), mat[5] + (oy || 0));
    else if (ox || oy) target.translate(ox, oy);
    SH.drawShapes(target, list);
    target.restore();
    return true;
  }
  window.__upgradeVecBase = shapeVecBase;

  /* Fill tool integration (contour fill): when the click is not inside an existing closed
     shape, flood-fill the area bounded by vector strokes (Gap close bridges small gaps in the
     linework), trace the closed region contour, and add an editable filled vector shape.
     Returns false when no closed region is found so the raster fill fallback can run. */
  function tryContourFillAt(list, x, y) {
    const Wc = (typeof W !== 'undefined' && +W > 0) ? Math.round(+W) : 0;
    const Hc = (typeof H !== 'undefined' && +H > 0) ? Math.round(+H) : 0;
    if (!Wc || !Hc) return false;
    if (!(x >= 0 && y >= 0 && x < Wc && y < Hc)) return false;
    let strokeCount = 0;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (s && (+s.w || 0) > 0 && s.c && s.c !== 'none') strokeCount++;
    }
    if (!strokeCount) return false;
    const c = document.createElement('canvas');
    c.width = Wc; c.height = Hc;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return false;
    g.clearRect(0, 0, Wc, Hc);
    g.strokeStyle = '#000';
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.globalAlpha = 1;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (!s || !((+s.w || 0) > 0) || !s.c || s.c === 'none') continue;
      g.lineWidth = Math.max(1, +s.w || 1);
      SH.traceShape(g, s, false);
      g.stroke();
    }
    let img;
    try { img = g.getImageData(0, 0, Wc, Hc).data; } catch (e) { return false; }
    const barrier = new Uint8Array(Wc * Hc);
    let any = 0;
    for (let i = 0, p = 3; i < barrier.length; i++, p += 4) { if (img[p] > 24) { barrier[i] = 1; any++; } }
    if (!any) return false;
    const gapEl = document.getElementById('fillGap');
    const gap = Math.max(0, Math.min(12, Math.round(+(gapEl ? gapEl.value : 2) || 0)));
    const closed = gap > 0 ? SH.dilateMask(barrier, Wc, Hc, gap) : barrier;
    const region = SH.floodRegionMask(closed, Wc, Hc, Math.floor(x), Math.floor(y));
    if (!region || !region.count) return false;
    if (region.touchesBorder) {
      flashMsg('No closed vector region here (open to canvas edge); using raster fill');
      return false;
    }
    const grown = gap > 0 ? SH.dilateMask(region.mask, Wc, Hc, gap) : region.mask;
    const shapes = SH.maskToContourShapes(grown, Wc, Hc, {
      fillColor: (typeof color !== 'undefined' ? color : '#3e9fe8'),
      color: 'none', strokeW: 0, simplify: 1.4
    });
    if (!shapes.length) return false;
    if (typeof vecPush === 'function') vecPush();
    // Insert beneath existing vector shapes so the new fill tucks under the linework.
    for (let k = shapes.length - 1; k >= 0; k--) list.unshift(shapes[k]);
    if (typeof PATH !== 'undefined') { PATH.sels = []; PATH.sel = 0; PATH.node = -1; }
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof window.__updateVecSelList === 'function') window.__updateVecSelList();
    if (typeof window.__syncVecStopsUI === 'function') window.__syncVecStopsUI();
    syncVecWidthUI();
    if (typeof render === 'function') render();
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    flashMsg('Closed region filled with vector shape' + (gap > 0 ? ' (gap close ' + gap + 'px)' : ''));
    return true;
  }
  window.__tryContourFillAt = tryContourFillAt;

  /* Fill tool integration: fill topmost closed vector shape under the pointer, otherwise try contour fill. */
  function shapeFillAt(p) {
    if (typeof cur === 'undefined' || typeof frames === 'undefined' || typeof LM === 'undefined') return false;
    if (!LM[cur.l] || LM[cur.l].v === 0 || isRig(cur.l)) return false;
    const list = vlistFor(cur.f, cur.l, false);
    if (!list.length) return false;
    const fr = frames[cur.f];
    let x = p.x, y = p.y;
    let ox = 0, oy = 0;
    try { if (typeof window.__upgradeParentOffset === 'function') { const off = window.__upgradeParentOffset(cur.l, fr, LM[cur.l]) || [0, 0]; ox = off[0] || 0; oy = off[1] || 0; } } catch (e) {}
    x -= ox; y -= oy;
    let mat = null;
    try { if (typeof window.__currentLayerMatrix === 'function') mat = window.__currentLayerMatrix(cur.l, cur.f); } catch (e) {}
    if (!mat) { const q = fr && fr.c && fr.c[cur.l]; mat = q && q._t ? q._t : null; }
    if (mat) {
      const inv = SH.invertMatrix(mat);
      if (!inv) return false;
      const lp = SH.applyMatrix(inv, x, y);
      x = lp[0]; y = lp[1];
    }
    const idx = SH.hitTestShapes(list, x, y);
    if (idx < 0) return tryContourFillAt(list, x, y);
    if (typeof vecPush === 'function') vecPush();
    const s = list[idx];
    s.closed = true;
    s.fill = SH.makeFill('solid', typeof color !== 'undefined' ? color : '#3e9fe8');
    if (typeof PATH !== 'undefined') { PATH.sel = idx; PATH.node = -1; }
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof sync === 'function') sync();
    else if (typeof render === 'function') render();
    if (typeof save === 'function') save();
    flashMsg('Vector shape filled (' + (idx + 1) + ')');
    return true;
  }
  window.__shapeFillAt = shapeFillAt;

  function selectedVectorShape() {
    if (typeof cur === 'undefined' || typeof frames === 'undefined') return null;
    const list = vlistFor(cur.f, cur.l, false);
    if (!list.length) return null;
    if (typeof PATH === 'undefined') return null;
    if (PATH.sel < 0 || PATH.sel >= list.length) { PATH.sel = 0; PATH.node = -1; }
    return list[PATH.sel] || null;
  }
  /* All currently selected vector shapes (multi-select set PATH.sels, or the single PATH.sel). */
  function selectedVectorShapeList() {
    if (typeof cur === 'undefined' || typeof frames === 'undefined') return [];
    const list = vlistFor(cur.f, cur.l, false);
    if (!list.length) return [];
    if (typeof PATH === 'undefined') return [];
    let idxs = [];
    if (PATH.sels && PATH.sels.length) {
      for (let i = 0; i < PATH.sels.length; i++) { if (PATH.sels[i] >= 0 && PATH.sels[i] < list.length) idxs.push(PATH.sels[i]); }
    } else {
      if (PATH.sel < 0 || PATH.sel >= list.length) { PATH.sel = 0; PATH.node = -1; }
      idxs.push(PATH.sel);
    }
    return idxs.map(function (i) { return list[i]; }).filter(Boolean);
  }

  function applyFillToSelected() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    const kind = ($('vsFillType') && $('vsFillType').value) || 'solid';
    const a = ($('vsColorA') && $('vsColorA').value) || '#3e9fe8';
    const b = ($('vsColorB') && $('vsColorB').value) || a;
    const ang = ($('vsAngle') && +$('vsAngle').value) || 0;
    for (let i = 0; i < ss.length; i++) {
      const s = ss[i];
      if (kind === 'none') {
        delete s.fill;
      } else {
        s.closed = true;
        s.fill = SH.makeFill(kind, a, b, SH.shapeBounds(s), ang);
      }
    }
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    const suf = ss.length > 1 ? ', ' + ss.length + ' shapes' : '';
    syncVecStopsUI();
    flashMsg(kind === 'none' ? 'Vector fill cleared' + (ss.length > 1 ? ' (' + ss.length + ' shapes)' : '') : 'Vector fill applied (' + kind + suf + ')');
    return true;
  }
  function clearFillSelected() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    for (let i = 0; i < ss.length; i++) delete ss[i].fill;
    syncVecStopsUI();
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    flashMsg('Vector fill cleared' + (ss.length > 1 ? ' (' + ss.length + ' shapes)' : ''));
    return true;
  }
  function __shapeCentroid(pts){
    const p=Array.isArray(pts)?pts:[]; if(!p.length) return {x:0,y:0};
    let x=0,y=0,n=0; for(let i=0;i<p.length;i++){ const pt=p[i]; if(!pt) continue; x+=+pt[0]||0; y+=+pt[1]||0; n++; }
    return n?{x:x/n,y:y/n}:{x:0,y:0};
  }
  function __shapeBBox(pts){
    const p=Array.isArray(pts)?pts:[]; let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    p.forEach(pt=>{ if(!pt) return; const x=+pt[0]||0,y=+pt[1]||0; if(x<minX)minX=x; if(y<minY)minY=y; if(x>maxX)maxX=x; if(y>maxY)maxY=y; });
    if(!Number.isFinite(minX)) return {x:0,y:0,w:0,h:0,cx:0,cy:0};
    return {x:minX,y:minY,w:maxX-minX,h:maxY-minY,cx:(minX+maxX)/2,cy:(minY+maxY)/2};
  }
  function __resamplePtsLinear(pts, targetN, closed){
    const src=Array.isArray(pts)?pts.map(p=>Array.isArray(p)?p.slice():p).filter(Boolean):[];
    const n=src.length; const m=Math.max(2, targetN|0);
    if(n===0) return [];
    if(n===1){ const out=[]; for(let i=0;i<m;i++) out.push(src[0].slice()); return out; }
    // build cumulative lengths
    const segCount = closed ? n : (n-1);
    const lens=[]; let total=0;
    for(let i=0;i<segCount;i++){
      const a=src[i], b=src[(i+1)%n];
      const d=Math.hypot((+b[0]||0)-(+a[0]||0),(+b[1]||0)-(+a[1]||0));
      lens.push(d); total+=d;
    }
    if(total<=1e-6){ const out=[]; for(let i=0;i<m;i++) out.push(src[Math.min(n-1,Math.floor(i*m/n))].slice()); return out; }
    const out=[];
    for(let i=0;i<m;i++){
      const t = closed ? (i/m)*total : (i/(m-1))*total;
      let acc=0, si=0;
      while(si<lens.length-1 && acc+lens[si] < t-1e-6){ acc+=lens[si]; si++; }
      const segLen=lens[si]||1e-6;
      const local=Math.max(0,Math.min(1,(t-acc)/segLen));
      const a=src[si], b=src[(si+1)%n];
      const p0=a.slice(), p1=b.slice();
      // interpolate numeric entries (x,y and any handles)
      const maxLen=Math.max(p0.length,p1.length);
      const np=new Array(maxLen);
      for(let k=0;k<maxLen;k++){
        const v0=p0[k], v1=p1[k];
        if(Number.isFinite(+v0) && Number.isFinite(+v1)) np[k]=(+v0)+((+v1)-(+v0))*local;
        else np[k]=(v1!=null?v1:v0);
      }
      // preserve kind marker if present at end as string
      const kind = (typeof p0[p0.length-1]==='string')?p0[p0.length-1] : (typeof p1[p1.length-1]==='string'?p1[p1.length-1]:null);
      if(kind!=null) np[np.length-1]=kind;
      out.push(np);
    }
    return out;
  }
  function __matchShapes(A,B){
    const used=new Set(); const map=new Array(A.length).fill(-1);
    for(let i=0;i<A.length;i++){
      const ca=__shapeCentroid((A[i]&&A[i].p)||[]);
      let best=-1, bestD=Infinity;
      for(let j=0;j<B.length;j++){
        if(used.has(j)) continue;
        const cb=__shapeCentroid((B[j]&&B[j].p)||[]);
        const d=Math.hypot(ca.x-cb.x, ca.y-cb.y);
        if(d<bestD){ bestD=d; best=j; }
      }
      if(best>=0){ map[i]=best; used.add(best); }
    }
    // fill any missing
    for(let i=0;i<map.length;i++) if(map[i]<0){ for(let j=0;j<B.length;j++){ if(!used.has(j)){ map[i]=j; used.add(j); break; } } }
    return map;
  }
  function shapeTweenCompat(a,b,L){
    const A = (typeof vlist==='function') ? (vlist(a,L,false)||[]) : [];
    const Braw = (typeof vlist==='function') ? (vlist(b,L,false)||[]) : [];
    const out = {ok:true, a:a,b:b,L:L,A:A,B:Braw, issues:[], hintsUsed:0, autoRemap:false, shapeMap:null};
    if(b<=a){ out.ok=false; out.issues.push('Set From/To to a frame range (at least 2 frames).'); return out; }
    if(!A.length || !Braw.length){ out.ok=false; out.issues.push('Need vector shapes on both start (frame '+(a+1)+') and end (frame '+(b+1)+') on the active layer.'); return out; }
    // auto-correspond shapes by centroid when counts/order differ
    let B = Braw;
    if(A.length===Braw.length){
      out.shapeMap = __matchShapes(A,Braw);
      B = out.shapeMap.map(j=>Braw[j]||Braw[0]);
      if(out.shapeMap.some((v,i)=>v!==i)) out.autoRemap=true;
    } else {
      out.ok=false; out.issues.push('Shape count mismatch: start has '+A.length+', end has '+Braw.length+' (must match).');
      // still allow partial preview/check info
      const n=Math.min(A.length,Braw.length);
      out.shapeMap = __matchShapes(A.slice(0,n), Braw.slice(0,n));
      B = out.shapeMap.map(j=>Braw[j]||Braw[0]);
    }
    out.B=B;
    const n=Math.min(A.length,B.length);
    for(let i=0;i<n;i++){
      const pa=(A[i]&&A[i].p)||[], pb=(B[i]&&B[i].p)||[];
      if(pa.length<2 || pb.length<2) { out.ok=false; out.issues.push('Shape '+(i+1)+' needs at least 2 points.'); continue; }
      if(pa.length!==pb.length){ out.autoRemap=true; /* auto-resample in range */ }
      if(!!A[i].closed !== !!B[i].closed) out.issues.push('Shape '+(i+1)+' open/closed differs (will use start shape setting).');
      if(Array.isArray(A[i].hints) && A[i].hints.length) out.hintsUsed += A[i].hints.length;
    }
    return out;
  }
  function shapeTweenCheck(){
    if (typeof LO !== 'function' || typeof HI !== 'function') { flashMsg('Range controls unavailable'); return false; }
    const a=LO(), b=HI(); const L=(typeof cur!=='undefined' && cur.l!=null)?cur.l:0;
    const c=shapeTweenCompat(a,b,L);
    if(c.ok){
      flashMsg('Shape tween compatible: '+c.A.length+' shape(s)'+(c.autoRemap?' (auto-remap points/shapes)':' (same topology)')+(c.hintsUsed?(', '+c.hintsUsed+' hint(s)'):'')+'.');
    } else {
      flashMsg('Shape tween not compatible: '+c.issues[0]);
      console.info('[ShapeTween] compatibility issues', c.issues);
    }
    syncShapeHintUI();
    return c.ok;
  }
  function shapeTweenRange(){
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof pre === 'function' && pre()) return false;
    if (typeof LO !== 'function' || typeof HI !== 'function') { flashMsg('Range controls unavailable'); return false; }
    const a=LO(), b=HI();
    const L = (typeof cur!=='undefined' && cur.l!=null) ? cur.l : 0;
    const compat = shapeTweenCompat(a,b,L);
    if(!compat.ok){ flashMsg('Shape tween not compatible: '+compat.issues[0]); console.info('[ShapeTween] issues', compat.issues); return false; }
    const A=compat.A, B=compat.B;
    if(typeof vecPush==='function') vecPush();
    const easeSel = $('vsShapeEase');
    const easeKind = (easeSel && easeSel.value) || 'linear';
    // Auto-remap topology when point counts differ (v2). Hints are used only when topology already matches.
    const remapInfo = [];
    const Ap = A.map((s0, si)=>{
      const s1=B[si]||{};
      const pa=(s0&&s0.p)||[]; const pb=(s1&&s1.p)||[];
      if(pa.length===pb.length) return {s0, s1, pa, pb, remapped:false};
      const targetN = Math.max(pa.length, pb.length, 2);
      const closed = !!(s0&&s0.closed);
      const pa2 = __resamplePtsLinear(pa, targetN, closed);
      const pb2 = __resamplePtsLinear(pb, targetN, closed);
      remapInfo.push('shape '+(si+1)+': '+pa.length+'->'+pa2.length);
      return {s0, s1, pa:pa2, pb:pb2, remapped:true};
    });
    // Shape hints: s0.hints = [[startIdx,endIdx],...] pins point pairings; rest pair in order.
    const hintMaps = A.map(function(s0, si){
      const r=Ap[si];
      if(r && r.remapped) return r.pa.map((_,i)=>i); // hints invalid after resample
      return SH.shapeHintMap((r?r.pa:(s0&&s0.p)||[]), (r?r.pb:(B[si]&&B[si].p)||[]), s0&&s0.hints);
    });
    const lerp=(x,y,t)=>x+(y-x)*t;
    const lerpPt=(p0,p1,t)=>{
      const n=p0.slice();
      for(let k=0;k<Math.max(p0.length,p1.length);k++){
        const v0=+p0[k], v1=+p1[k];
        if(Number.isFinite(v0) && Number.isFinite(v1)) n[k]=lerp(v0,v1,t);
        else if(p1[k]!=null && !Number.isFinite(v0)) n[k]=p1[k];
      }
      // preserve kind string if present
      if(typeof p0[p0.length-1]==='string') n[p0.length-1]=p0[p0.length-1];
      if(typeof p1[p1.length-1]==='string') n[p1.length-1]=p1[p1.length-1];
      return n;
    };
    const lerpColor=(c0,c1,t)=>{
      try{
        const p=(c)=>{ if(!c||typeof c!=='string') return null; const m=c.trim().match(/^#([0-9a-f]{6})$/i); if(!m) return null; const v=m[1]; return [parseInt(v.slice(0,2),16),parseInt(v.slice(2,4),16),parseInt(v.slice(4,6),16)]; };
        const a0=p(c0), a1=p(c1); if(!a0||!a1) return t<0.5?c0:c1;
        const r=Math.round(lerp(a0[0],a1[0],t)), g=Math.round(lerp(a0[1],a1[1],t)), b=Math.round(lerp(a0[2],a1[2],t));
        return '#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');
      }catch(e){ return t<0.5?c0:c1; }
    };
    for(let fi=a+1; fi<b; fi++){
      const t=SH.shapeEase(easeKind, (fi-a)/(b-a));
      const list = vlist(fi,L,true);
      // replace with morphed shapes
      const morphed = A.map((s0,si)=>{
        const s1=B[si];
        const hmap = hintMaps[si];
        const rp = Ap[si];
        const pa = rp ? rp.pa : (s0.p||[]);
        const pb = rp ? rp.pb : ((s1&&s1.p)||[]);
        const out = JSON.parse(JSON.stringify(s0));
        out.p = pa.map((pt,pi)=>lerpPt(pt, pb[hmap[pi]]||pt, t));
        if(Number.isFinite(+s0.w) && Number.isFinite(+s1.w)) out.w = lerp(+s0.w,+s1.w,t);
        if(Number.isFinite(+s0.sA) && Number.isFinite(+s1.sA)) out.sA = lerp(+s0.sA,+s1.sA,t);
        if(Number.isFinite(+s0.fillA) && Number.isFinite(+s1.fillA)) out.fillA = lerp(+s0.fillA,+s1.fillA,t);
        if(typeof s0.c==='string' && typeof s1.c==='string') out.c = lerpColor(s0.c,s1.c,t);
        if(Array.isArray(s0.widths) && Array.isArray(s1.widths) && s0.widths.length===s1.widths.length && !rp.remapped){
          out.widths = s0.widths.map((w0,wi)=>lerp(+w0||1, +s1.widths[wi]||1, t));
        } else if(Array.isArray(s0.widths) && Array.isArray(s1.widths) && (s0.widths.length!==s1.widths.length || rp.remapped)){
          // resample widths to match remapped point count
          const wa = __resamplePtsLinear(s0.widths.map(v=>[+v||1,0]), pa.length, !!s0.closed).map(p=>Math.max(0.05,+p[0]||1));
          const wb = __resamplePtsLinear(s1.widths.map(v=>[+v||1,0]), pb.length, !!s0.closed).map(p=>Math.max(0.05,+p[0]||1));
          out.widths = wa.map((v,i)=>lerp(v, wb[i]||v, t));
        }
        // keep fill structure from s0; if both solid colors, interpolate
        if(s0.fill && s1.fill && s0.fill.type==='solid' && s1.fill.type==='solid'){
          out.fill = {type:'solid', color: lerpColor(s0.fill.color||s0.c, s1.fill.color||s1.c, t)};
        } else {
          out.fill = t<0.5 ? (s0.fill?JSON.parse(JSON.stringify(s0.fill)):null) : (s1.fill?JSON.parse(JSON.stringify(s1.fill)):null);
        }
        out.closed = !!s0.closed;
        return out;
      });
      list.length=0; morphed.forEach(x=>list.push(x));
    }
    // mark timeline span metadata (vector shape morph is baked per frame)
    try{
      const s=(typeof SC!=='undefined'&&typeof si!=='undefined'&&SC&&SC[si])?SC[si]:null;
      if(s && window.AvaTimeline && !(typeof isRig==='function' && isRig(L))){
        if(!s.layerTimeline||typeof s.layerTimeline!=='object') s.layerTimeline={};
        const m0 = (frames[a]&&frames[a].c&&frames[a].c[L]&&frames[a].c[L]._t) ? frames[a].c[L]._t : [1,0,0,1,0,0];
        window.AvaTimeline.setLayerTransformKey(s,L,a,m0,'linear');
        window.AvaTimeline.setLayerTransformKey(s,L,b,m0,'linear');
        const _sp = window.AvaTimeline.setLayerSpan(s,L,a,b,'shape',easeKind);
        if(_sp){ _sp.shapeTween='vector'; _sp.hintsUsed=(compat.hintsUsed||0); }
      }
      if(window.__commitTimelineScene) window.__commitTimelineScene();
    }catch(e){ console.warn('shape tween timeline meta failed', e); }
    if(typeof markAllThumbs==='function') markAllThumbs();
    if(typeof save==='function') save();
    if(typeof sync==='function') sync();
    if(typeof render==='function') render();
    syncShapeHintUI();
    flashMsg('Shape tween applied ('+(b-a-1)+' frame(s)'+(compat.autoRemap||remapInfo.length?' , auto-remap points/shapes':' , same topology')+(easeKind!=='linear'?', '+easeKind:'')+(compat.hintsUsed?(', '+compat.hintsUsed+' hint(s)'):'')+').');
    return true;
  }
  function shapeTweenPreview(){
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof LO !== 'function' || typeof HI !== 'function') return false;
    const a=LO(), b=HI(); const L=(typeof cur!=='undefined'&&cur.l!=null)?cur.l:0;
    const fi=(typeof cur!=='undefined'&&cur.f!=null)?cur.f:a;
    if(fi<=a||fi>=b){ flashMsg('Move playhead inside the From/To range to preview a tween frame.'); return false; }
    const compat=shapeTweenCompat(a,b,L);
    if(!compat.ok){ flashMsg('Shape tween not compatible: '+compat.issues[0]); return false; }
    const A=compat.A,Bs=compat.B; const easeSel=$('vsShapeEase'); const easeKind=(easeSel&&easeSel.value)||'linear';
    const Ap = A.map((s0, si)=>{ const s1=Bs[si]||{}; const pa=(s0&&s0.p)||[]; const pb=(s1&&s1.p)||[]; if(pa.length===pb.length) return {s0,s1,pa,pb,remapped:false}; const targetN=Math.max(pa.length,pb.length,2); const closed=!!(s0&&s0.closed); return {s0,s1,pa:__resamplePtsLinear(pa,targetN,closed),pb:__resamplePtsLinear(pb,targetN,closed),remapped:true}; });
    const hintMaps = A.map(function(s0, si){ const r=Ap[si]; if(r && r.remapped) return r.pa.map((_,i)=>i); return SH.shapeHintMap((r?r.pa:(s0&&s0.p)||[]), (r?r.pb:(Bs[si]&&Bs[si].p)||[]), s0&&s0.hints); });
    const lerp=(x,y,t)=>x+(y-x)*t; const lerpPt=(p0,p1,t)=>{ const n=p0.slice(); for(let k=0;k<Math.max(p0.length,p1.length);k++){ const v0=+p0[k], v1=+p1[k]; if(Number.isFinite(v0)&&Number.isFinite(v1)) n[k]=lerp(v0,v1,t); else if(p1[k]!=null&&!Number.isFinite(v0)) n[k]=p1[k]; } if(typeof p0[p0.length-1]==='string') n[p0.length-1]=p0[p0.length-1]; if(typeof p1[p1.length-1]==='string') n[p1.length-1]=p1[p1.length-1]; return n; };
    const lerpColor=(c0,c1,t)=>{ try{ const p=(c)=>{ if(!c||typeof c!=='string') return null; const m=c.trim().match(/^#([0-9a-f]{6})$/i); if(!m) return null; const v=m[1]; return [parseInt(v.slice(0,2),16),parseInt(v.slice(2,4),16),parseInt(v.slice(4,6),16)]; }; const a0=p(c0), a1=p(c1); if(!a0||!a1) return t<0.5?c0:c1; const r=Math.round(lerp(a0[0],a1[0],t)), g=Math.round(lerp(a0[1],a1[1],t)), b2=Math.round(lerp(a0[2],a1[2],t)); return '#'+[r,g,b2].map(v=>v.toString(16).padStart(2,'0')).join(''); }catch(e){ return t<0.5?c0:c1; } };
    const t=SH.shapeEase(easeKind,(fi-a)/(b-a));
    const morphed=A.map((s0,si)=>{ const s1=Bs[si]; const hmap=hintMaps[si]; const rp=Ap[si]; const pa=rp?rp.pa:(s0.p||[]); const pb=rp?rp.pb:((s1&&s1.p)||[]); const out=JSON.parse(JSON.stringify(s0)); out.p=pa.map((pt,pi)=>lerpPt(pt,pb[hmap[pi]]||pt,t)); if(typeof s0.c==='string'&&typeof s1.c==='string') out.c=lerpColor(s0.c,s1.c,t); return out; });
    if(typeof render==='function') render();
    try{ const c=(typeof ctx!=='undefined'?ctx:null); if(c){ c.save(); c.globalAlpha=0.9; morphed.forEach(s=>{ try{ if(typeof drawPathShape==='function') drawPathShape(c,s,true); }catch(_){} }); c.restore(); } }catch(e){ console.warn(e); }
    flashMsg('Shape tween preview at frame '+(fi+1)+' ('+Math.round(t*100)+'%)'+(compat.autoRemap?' [auto-remap]':'')+'.');
    return true;
  }
  function applyStrokeToSelected() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    const cap = ($('vsCap') && $('vsCap').value) || 'round';
    const join = ($('vsJoin') && $('vsJoin').value) || 'round';
    const ts = Math.max(0.05, Math.min(2, +(($('vsTaperStart')||{}).value) || 1));
    const te = Math.max(0.05, Math.min(2, +(($('vsTaperEnd')||{}).value) || 1));
    for (let i = 0; i < ss.length; i++) {
      const s = ss[i];
      s.cap = cap; s.join = join; s.taperStart = ts; s.taperEnd = te;
    }
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    flashMsg('Stroke style applied' + (ss.length > 1 ? ' (' + ss.length + ' shapes)' : ''));
    return true;
  }

  /* Shape tween v2 helpers: hints UI + easing */
  function shapeHintCtx() {
    if (typeof cur === 'undefined' || typeof LO !== 'function') return null;
    const a = LO(), b = (typeof HI === 'function') ? HI() : a + 1;
    const L = cur.l;
    const A = (typeof vlistFor === 'function') ? vlistFor(a, L, false) : [];
    const B = (typeof vlistFor === 'function') ? vlistFor(b, L, false) : [];
    const P = (typeof PATH !== 'undefined') ? PATH : null;
    let si = (P && P.sel >= 0 && P.sel < A.length) ? P.sel : 0;
    return { a: a, b: b, si: si, A: A, B: B, s0: A[si] || null, s1: B[si] || null };
  }
  function syncShapeHintUI() {
    const hF = $('vsHintFrom'), hT = $('vsHintTo'), info = $('vsHintInfo'), addBtn = $('vsHintAdd'), clrBtn = $('vsHintClear');
    const ctx = shapeHintCtx();
    const n0 = (ctx && ctx.s0 && Array.isArray(ctx.s0.p)) ? ctx.s0.p.length : 0;
    const n1 = (ctx && ctx.s1 && Array.isArray(ctx.s1.p)) ? ctx.s1.p.length : 0;
    const rebuild = function (sel, n) {
      if (!sel) return;
      const key = String(n);
      if (sel.dataset.n !== key) {
        let opts = '';
        for (let i = 0; i < n; i++) opts += '<option value="' + i + '">' + (i + 1) + '</option>';
        sel.innerHTML = opts || '<option value="0">-</option>';
        sel.dataset.n = key;
      }
    };
    rebuild(hF, n0); rebuild(hT, n1);
    const hints = (ctx && ctx.s0 && Array.isArray(ctx.s0.hints)) ? ctx.s0.hints : [];
    const hintTxt = hints.length ? hints.map(function (pair) { return (Math.floor(+pair[0]) + 1) + '→' + (Math.floor(+pair[1]) + 1); }).join(', ') : 'none';
    if (info) {
      if (!ctx || !ctx.s0 || !ctx.s1) info.textContent = 'Hints: set From/To frames with shapes on the active layer';
      else if (n0 !== n1 || n0 < 2) info.textContent = 'Hints: shape ' + (ctx.si + 1) + ' / end shape needs same point count (have ' + n0 + ' and ' + n1 + ')';
      else info.textContent = 'Hints (shape ' + (ctx.si + 1) + ', ' + n0 + ' nodes): ' + hintTxt + (typeof cur !== 'undefined' && cur.f !== ctx.a ? ' — go to From frame ' + (ctx.a + 1) + ' to edit hints' : '');
    }
    if (addBtn) addBtn.disabled = !(ctx && ctx.s0 && ctx.s1 && n0 === n1 && n0 >= 2);
    if (clrBtn) clrBtn.disabled = !(ctx && ctx.s0 && hints.length);
  }
  function addShapeHint() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ctx = shapeHintCtx();
    if (!ctx || !ctx.s0 || !ctx.s1) { flashMsg('Set From/To frames with shapes on the active layer'); return false; }
    const n = (ctx.s0.p || []).length;
    if (n !== ((ctx.s1.p || []).length) || n < 2) { flashMsg('Hints need same point counts on start/end shapes'); return false; }
    if (cur.f !== ctx.a) { flashMsg('Go to the From frame (' + (ctx.a + 1) + ') to edit shape hints'); return false; }
    const fi = Math.max(0, Math.min(n - 1, Math.floor(+($('vsHintFrom') || {}).value || 0)));
    const ti = Math.max(0, Math.min(n - 1, Math.floor(+($('vsHintTo') || {}).value || 0)));
    if (typeof vecPush === 'function') vecPush();
    const pairs = (Array.isArray(ctx.s0.hints) ? ctx.s0.hints : []).map(function (p) { return [Math.floor(+p[0]), Math.floor(+p[1])]; });
    const next = pairs.filter(function (p) { return p[0] !== fi && p[1] !== ti; });
    next.push([fi, ti]);
    ctx.s0.hints = next;
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof render === 'function') render();
    syncShapeHintUI();
    flashMsg('Shape hint: node ' + (fi + 1) + ' → ' + (ti + 1));
    return true;
  }
  function clearShapeHints() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ctx = shapeHintCtx();
    if (!ctx || !ctx.s0) { flashMsg('No start shape selected'); return false; }
    if (cur.f !== ctx.a) { flashMsg('Go to the From frame (' + (ctx.a + 1) + ') to edit shape hints'); return false; }
    if (typeof vecPush === 'function') vecPush();
    delete ctx.s0.hints;
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof render === 'function') render();
    syncShapeHintUI();
    flashMsg('Shape hints cleared');
    return true;
  }
  window.__syncShapeHintUI = syncShapeHintUI;

  /* ------------------------- Stroke width profile tool ------------------------- */
  let _vecWidthDrag = false;
  let _copiedWidths = null;
  function vecWidthProfilePreset(n, kind) {
    return SH.widthProfilePreset(n, kind);
  }
  window.__buildWidthProfile = vecWidthProfilePreset;
  function syncVecWidthUI() {
    const sel = $('vsWidthNode'), mul = $('vsWidthMul'), val = $('vsWidthVal');
    if (!sel || !mul) return;
    let list = [];
    try { list = vlistFor(cur.f, cur.l, false); } catch (e) {}
    let s = null;
    const P = (typeof PATH !== 'undefined') ? PATH : null;
    if (P && list.length) {
      if (P.sel < 0 || P.sel >= list.length) {
        if (P.sels && P.sels.length) s = list[P.sels[0]] || null; else P.sel = 0;
      }
      if (!s) s = list[P.sel] || null;
    }
    const n = s && Array.isArray(s.p) ? s.p.length : 0;
    let node = (P && P.node >= 0 && P.node < n) ? P.node : 0;
    let opts = '';
    for (let i = 0; i < n; i++) {
      const wi = n && s ? SH.widthAtNode(s, i) : 1;
      opts += '<option value="' + i + '">' + (i + 1) + ' (' + wi.toFixed(2) + 'x)</option>';
    }
    if (!n) opts = '<option value="0">-</option>';
    const sig = String(n) + '|' + opts;
    if (sel.dataset.sig !== sig) { sel.innerHTML = opts; sel.dataset.sig = sig; sel.dataset.n = String(n); }
    sel.value = String(node);
    const w = n && s ? SH.widthAtNode(s, node) : 1;
    mul.value = String(Math.round(w * 20) / 20);
    if (val) val.textContent = w.toFixed(2) + 'x';
    if (typeof syncShapeHintUI === 'function') syncShapeHintUI();
    syncVecStopsUI();
    drawVecWidthGraph();
    drawVecStrokePreview();
  }
  function _primaryVecShape() {
    if (typeof cur === 'undefined' || typeof frames === 'undefined') return null;
    let list = []; try { list = vlistFor(cur.f, cur.l, false); } catch (_) { return null; }
    const P = (typeof PATH !== 'undefined') ? PATH : null;
    if (!list.length || !P) return null;
    let idx = -1;
    if (P.sel >= 0 && P.sel < list.length) idx = P.sel;
    else if (P.sels && P.sels.length && P.sels[0] >= 0 && P.sels[0] < list.length) idx = P.sels[0];
    return idx >= 0 ? list[idx] : null;
  }
  function _vecGraphLayout(c) {
    return { w: c.width, h: c.height, left: 26, right: 10, top: 10, bottom: 18,
      plotW: Math.max(1, c.width - 36), plotH: Math.max(1, c.height - 28) };
  }
  function _vecGraphY(L, v) {
    return L.top + L.plotH * (1 - Math.max(0, Math.min(3, +v || 0)) / 3);
  }
  function drawVecWidthGraph() {
    const c = $('vsWidthGraph');
    if (!c || !c.getContext) return;
    const g = c.getContext('2d');
    if (!g) return;
    const L = _vecGraphLayout(c);
    g.clearRect(0, 0, L.w, L.h);
    g.fillStyle = '#10161d'; g.fillRect(0, 0, L.w, L.h);
    const s = _primaryVecShape();
    const info = $('vsWidthGraphInfo');
    const pts = (s && Array.isArray(s.p)) ? s.p : [];
    if (!pts.length) {
      g.fillStyle = '#8d99a6'; g.font = '11px sans-serif';
      g.fillText('Select a vector shape', 12, L.h / 2 + 4);
      if (info) info.textContent = 'Width graph: select a vector shape';
      return;
    }
    // Grid lines at 0x, 1x, 2x, 3x.
    g.strokeStyle = '#263341'; g.lineWidth = 1;
    for (let k = 0; k <= 3; k++) {
      const y = _vecGraphY(L, k);
      g.beginPath(); g.moveTo(L.left, y); g.lineTo(L.left + L.plotW, y); g.stroke();
      g.fillStyle = '#5f6f80'; g.font = '9px sans-serif';
      g.fillText(k + 'x', 4, y + 3);
    }
    const n = pts.length;
    const base = pts.map(function (_, i) { return SH.widthAtNode(s, i); });
    const eff = pts.map(function (_, i) { return SH.effectiveWidthAt(s, i); });
    const xAt = function (i) { return L.left + (n > 1 ? (i / (n - 1)) * L.plotW : L.plotW / 2); };
    // Effective width area (includes pressure profile + taper envelope).
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const x = xAt(i), y = _vecGraphY(L, eff[i]);
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.lineTo(xAt(n - 1), _vecGraphY(L, 0)); g.lineTo(xAt(0), _vecGraphY(L, 0)); g.closePath();
    g.fillStyle = 'rgba(255,209,102,.12)'; g.fill();
    // Base node width profile.
    g.beginPath();
    for (let i = 0; i < n; i++) { const x = xAt(i), y = _vecGraphY(L, base[i]); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.strokeStyle = '#7df9ff'; g.lineWidth = 2; g.stroke();
    // Effective width (base * taper), dashed amber.
    g.save(); g.setLineDash([4, 3]);
    g.beginPath();
    for (let i = 0; i < n; i++) { const x = xAt(i), y = _vecGraphY(L, eff[i]); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.strokeStyle = '#ffd166'; g.lineWidth = 1.5; g.stroke(); g.restore();
    // Node dots + selected node highlight.
    const selNode = (typeof PATH !== 'undefined' && PATH.node >= 0 && PATH.node < n) ? PATH.node : -1;
    for (let i = 0; i < n; i++) {
      const x = xAt(i), y = _vecGraphY(L, base[i]);
      g.beginPath(); g.arc(x, y, i === selNode ? 4 : 3, 0, Math.PI * 2);
      g.fillStyle = i === selNode ? '#ffffff' : '#7df9ff'; g.fill();
      if (i === selNode) { g.strokeStyle = '#ffd166'; g.lineWidth = 1.5; g.stroke(); }
    }
    const lo = Math.min.apply(null, eff), hi = Math.max.apply(null, eff);
    const t0 = pts.length > 1 && !s.closed ? (s.taperStart == null ? 1 : +s.taperStart) : 1;
    const t1 = pts.length > 1 && !s.closed ? (s.taperEnd == null ? 1 : +s.taperEnd) : 1;
    if (info) info.textContent = 'Nodes: ' + n + ' | effective ' + lo.toFixed(2) + 'x-' + hi.toFixed(2) + 'x | taper ' + t0.toFixed(2) + ' -> ' + t1.toFixed(2) + ' | click/drag graph to edit';
  }
  function _vecGraphPoint(e) {
    const c = $('vsWidthGraph');
    const s = _primaryVecShape();
    if (!c || !s || !Array.isArray(s.p) || !s.p.length) return null;
    const r = c.getBoundingClientRect();
    const x = (e.clientX - r.left) * (c.width / Math.max(1, r.width));
    const y = (e.clientY - r.top) * (c.height / Math.max(1, r.height));
    const L = _vecGraphLayout(c);
    const n = s.p.length;
    let idx = n <= 1 ? 0 : Math.round(((x - L.left) / L.plotW) * (n - 1));
    idx = Math.max(0, Math.min(n - 1, idx));
    let val = 3 * (1 - (y - L.top) / L.plotH);
    val = Math.max(0.05, Math.min(3, Math.round(val * 20) / 20));
    return { idx: idx, val: val };
  }
  function _vecGraphApply(e) {
    const hit = _vecGraphPoint(e);
    if (!hit) return false;
    if (typeof PATH !== 'undefined') PATH.node = hit.idx;
    const sel = $('vsWidthNode');
    if (sel) sel.value = String(hit.idx);
    applyNodeWidthLive(hit.val);
    drawVecWidthGraph();
    drawVecStrokePreview();
    return true;
  }
  window.__vecWidthGraphSet = function (idx, val) {
    const s = _primaryVecShape();
    if (!s || !Array.isArray(s.p) || !s.p.length) return false;
    idx = Math.max(0, Math.min(s.p.length - 1, Math.floor(+idx || 0)));
    val = Math.max(0.05, Math.min(3, Math.round((+val || 1) * 20) / 20));
    if (typeof PATH !== 'undefined') PATH.node = idx;
    const sel = $('vsWidthNode');
    if (sel) sel.value = String(idx);
    const ok = applyNodeWidthLive(val);
    drawVecWidthGraph();
    drawVecStrokePreview();
    return ok;
  };
  window.__vecWidthGraphCommit = function () {
    _vecWidthDrag = false;
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    drawVecWidthGraph();
    drawVecStrokePreview();
    return true;
  };
  window.__drawVecWidthGraph = drawVecWidthGraph;
  function drawVecStrokePreview() {
    const c = $('vsWidthPreview');
    if (!c || !c.getContext) return;
    const g = c.getContext('2d');
    if (!g) return;
    const w = c.width, h = c.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#10161d'; g.fillRect(0, 0, w, h);
    const cap = ($('vsCap') && $('vsCap').value) || 'round';
    const join = ($('vsJoin') && $('vsJoin').value) || 'round';
    const ts = Math.max(0.05, Math.min(2, +(($('vsTaperStart') || {}).value) || 1));
    const te = Math.max(0.05, Math.min(2, +(($('vsTaperEnd') || {}).value) || 1));
    const prof = ($('vsWidthProfile') && $('vsWidthProfile').value) || 'uniform';
    const n = 9, pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      pts.push([18 + t * (w - 36), h / 2 + Math.sin(t * Math.PI * 2) * 11, 0.6, 0, 0, 0, 0, 'smooth']);
    }
    const sample = { p: pts, c: (typeof color !== 'undefined' ? color : '#7df9ff') || '#7df9ff',
      w: Math.max(4, Math.min(20, (typeof size !== 'undefined' ? +size : 6) || 6)),
      cap: cap, join: join, taperStart: ts, taperEnd: te };
    if (prof !== 'uniform') sample.widths = SH.widthProfilePreset(n, prof);
    if (!SH.hasWidthProfile(sample) && ts === 1 && te === 1) {
      g.strokeStyle = sample.c; g.lineWidth = sample.w; g.lineCap = cap; g.lineJoin = join;
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      for (let k = 0; k < n - 1; k++) {
        const a = pts[k], b = pts[k + 1], h1 = SH.handleOut(a, b), h2 = SH.handleIn(b, a);
        g.bezierCurveTo(a[0] + h1.x, a[1] + h1.y, b[0] + h2.x, b[1] + h2.y, b[0], b[1]);
      }
      g.stroke();
    } else {
      const segs = SH.variableStrokeSegments(sample, sample.w, 12);
      if (segs && segs.length) {
        g.strokeStyle = sample.c; g.lineCap = 'round'; g.lineJoin = join;
        for (let i = 0; i < segs.length; i++) {
          const q = segs[i];
          g.lineWidth = q[4];
          g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); g.stroke();
        }
      }
    }
    g.fillStyle = '#8d99a6'; g.font = '9px sans-serif';
    g.fillText('cap ' + cap + ' | join ' + join + ' | taper ' + ts.toFixed(2) + '->' + te.toFixed(2) + ' | ' + prof, 6, h - 4);
  }
  window.__drawVecStrokePreview = drawVecStrokePreview;

  /* Named vector brush library (built-ins + localStorage/project custom brushes). */
  let _vecBrushCustom = null;
  function vecBrushCustom() {
    if (_vecBrushCustom) return _vecBrushCustom;
    try {
      const raw = JSON.parse(localStorage.getItem('fb.vectorBrushes') || '[]');
      _vecBrushCustom = SH.normalizeVectorBrushes(raw);
    } catch (_) { _vecBrushCustom = []; }
    return _vecBrushCustom;
  }
  function vecBrushAll() { return SH.vectorBrushLibrary(vecBrushCustom()); }
  window.__getVectorBrushCustom = function () {
    try { return JSON.parse(JSON.stringify(vecBrushCustom())); } catch (_) { return []; }
  };
  window.__setVectorBrushCustom = function (list) {
    const reserved = SH.defaultVectorBrushes().map(function (b) { return b.name.toLowerCase(); });
    _vecBrushCustom = SH.normalizeVectorBrushes(list).filter(function (b) { return reserved.indexOf(b.name.toLowerCase()) < 0; });
    try { localStorage.setItem('fb.vectorBrushes', JSON.stringify(_vecBrushCustom)); } catch (_) {}
    renderVecBrushUI();
    return window.__getVectorBrushCustom();
  };
  window.__mergeVectorBrushCustom = function (list) {
    const cur = vecBrushCustom().slice();
    const incoming = SH.normalizeVectorBrushes(list);
    for (let i = 0; i < incoming.length; i++) {
      const b = incoming[i];
      const at = cur.findIndex(function (x) { return x.name.toLowerCase() === b.name.toLowerCase(); });
      if (at >= 0) cur[at] = b; else cur.push(b);
    }
    return window.__setVectorBrushCustom(cur);
  };
  window.__getVectorBrushes = function () {
    try { return JSON.parse(JSON.stringify(vecBrushAll())); } catch (_) { return []; }
  };
  function renderVecBrushUI() {
    const sel = $('vsBrushSel');
    if (!sel) return;
    const cur = sel.value;
    const list = vecBrushAll();
    sel.textContent = '';
    const o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'Choose brush...'; sel.appendChild(o0);
    for (let i = 0; i < list.length; i++) {
      const b = list[i], o = document.createElement('option');
      o.value = b.name; o.textContent = b.name + (b.builtin ? ' (built-in)' : ' (saved)');
      sel.appendChild(o);
    }
    if (cur && list.some(function (b) { return b.name === cur; })) sel.value = cur;
  }
  function vecBrushReadControls() {
    const val = function (id, d) { const el = $(id); return el ? el.value : d; };
    return {
      name: String(val('vsBrushName', '')).trim(),
      cap: val('vsCap', 'round'),
      join: val('vsJoin', 'round'),
      taperStart: +val('vsTaperStart', 1) || 1,
      taperEnd: +val('vsTaperEnd', 1) || 1,
      widthProfile: val('vsWidthProfile', 'uniform')
    };
  }
  function vecBrushWriteControls(b) {
    const set = function (id, v) { const el = $(id); if (el && v != null) el.value = String(v); };
    set('vsCap', b.cap); set('vsJoin', b.join); set('vsTaperStart', b.taperStart);
    set('vsTaperEnd', b.taperEnd); set('vsWidthProfile', b.widthProfile);
    const nameEl = $('vsBrushName'); if (nameEl) nameEl.value = b.name || '';
    drawVecStrokePreview();
  }
  function applyVecBrushToSelected(rawBrush) {
    if (window.__procBlock && window.__procBlock()) return false;
    const b = SH.sanitizeVectorBrush(rawBrush, 0);
    if (!b) return false;
    vecBrushWriteControls(b);
    window.__vecBrushDefaults = { cap: b.cap, join: b.join, taperStart: b.taperStart, taperEnd: b.taperEnd, widthProfile: b.widthProfile };
    const ss = selectedVectorShapeList();
    if (!ss.length) {
      flashMsg('Brush "' + b.name + '" set as default for new vector strokes');
      return true;
    }
    if (typeof vecPush === 'function') vecPush();
    for (let i = 0; i < ss.length; i++) SH.applyVectorBrush(ss[i], b);
    _vecWidthDrag = false;
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    syncVecWidthUI();
    flashMsg('Brush "' + b.name + '" applied' + (ss.length > 1 ? ' (' + ss.length + ' shapes)' : ''));
    return true;
  }
  window.__applyVectorBrush = applyVecBrushToSelected;
  function saveVecBrushFromUI() {
    const b = SH.sanitizeVectorBrush(vecBrushReadControls(), 0);
    if (!b) { flashMsg('Enter a brush name first'); return false; }
    const reserved = SH.defaultVectorBrushes().some(function (x) { return x.name.toLowerCase() === b.name.toLowerCase(); });
    if (reserved) { flashMsg('Built-in brush names are reserved; choose another name'); return false; }
    const list = vecBrushCustom().filter(function (x) { return x.name.toLowerCase() !== b.name.toLowerCase(); });
    list.unshift({ name: b.name, cap: b.cap, join: b.join, taperStart: b.taperStart, taperEnd: b.taperEnd, widthProfile: b.widthProfile });
    window.__setVectorBrushCustom(list);
    const sel = $('vsBrushSel'); if (sel) sel.value = b.name;
    flashMsg('Saved vector brush "' + b.name + '"');
    return true;
  }
  window.__saveVecBrush = saveVecBrushFromUI;
  function deleteVecBrushFromUI() {
    const sel = $('vsBrushSel');
    const name = sel ? sel.value : '';
    if (!name) { flashMsg('Choose a saved brush first'); return false; }
    const custom = vecBrushCustom();
    const found = SH.vectorBrushByName(custom, name);
    if (!found) {
      flashMsg('Built-in brushes cannot be deleted');
      return false;
    }
    window.__setVectorBrushCustom(custom.filter(function (x) { return x.name.toLowerCase() !== name.toLowerCase(); }));
    if (sel) sel.value = '';
    flashMsg('Deleted saved vector brush "' + name + '"');
    return true;
  }
  window.__deleteVecBrush = deleteVecBrushFromUI;
  function applyNodeWidthLive(v) {
    if (typeof cur === 'undefined' || typeof frames === 'undefined') return false;
    if (window.__procBlock && window.__procBlock()) return false;
    const sel = $('vsWidthNode');
    const node = sel ? Math.max(0, Math.floor(+sel.value || 0)) : 0;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (!_vecWidthDrag) { if (typeof vecPush === 'function') vecPush(); _vecWidthDrag = true; }
    let changed = false;
    for (let k = 0; k < ss.length; k++) {
      const s = ss[k];
      const n = (s.p || []).length;
      if (node < 0 || node >= n) continue;
      const ws = SH.shapeWidthProfile(s);
      ws[node] = Math.max(0.05, Math.min(3, +v || 1));
      s.widths = ws;
      changed = true;
    }
    if (changed) {
      if (typeof markThumb === 'function') markThumb(cur.f);
      if (typeof render === 'function') render();
    }
    return changed;
  }
  function applyWidthProfileToSelected() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    const kind = ($('vsWidthProfile') && $('vsWidthProfile').value) || 'uniform';
    if (typeof vecPush === 'function') vecPush();
    for (let k = 0; k < ss.length; k++) {
      const s = ss[k];
      const n = (s.p || []).length;
      if (kind === 'uniform' || n < 2) delete s.widths;
      else s.widths = vecWidthProfilePreset(n, kind);
    }
    _vecWidthDrag = false;
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    syncVecWidthUI();
    flashMsg('Width profile "' + kind + '" applied' + (ss.length > 1 ? ' (' + ss.length + ' shapes)' : ''));
    return true;
  }
  function resetSelectedWidths() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    for (let k = 0; k < ss.length; k++) { delete ss[k].widths; }
    _vecWidthDrag = false;
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    syncVecWidthUI();
    flashMsg('Stroke widths reset' + (ss.length > 1 ? ' (' + ss.length + ' shapes)' : ''));
    return true;
  }
  function reverseSelectedWidths() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    let n = 0;
    for (let k = 0; k < ss.length; k++) {
      const s = ss[k]; const pts = shapePoints(s); if (!pts || pts.length < 2) continue;
      if (!Array.isArray(s.widths) || s.widths.length !== pts.length) s.widths = pts.map(() => 1);
      s.widths.reverse(); n++;
    }
    _vecWidthDrag = false;
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    syncVecWidthUI();
    flashMsg(n ? ('Stroke widths reversed' + (n > 1 ? ' (' + n + ' shapes)' : '')) : 'No vector shape to reverse');
    return !!n;
  }
  function smoothSelectedWidths() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    let n = 0;
    for (let k = 0; k < ss.length; k++) {
      const s = ss[k]; const pts = shapePoints(s); if (!pts || pts.length < 2) continue;
      if (!Array.isArray(s.widths) || s.widths.length !== pts.length) s.widths = pts.map(() => 1);
      const src = s.widths.slice();
      for (let i = 0; i < src.length; i++) {
        const a = src[Math.max(0, i - 1)], b = src[i], c = src[Math.min(src.length - 1, i + 1)];
        s.widths[i] = Math.round(((a + b * 2 + c) / 4) * 100) / 100;
      }
      n++;
    }
    _vecWidthDrag = false;
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    syncVecWidthUI();
    flashMsg(n ? ('Stroke widths smoothed' + (n > 1 ? ' (' + n + ' shapes)' : '')) : 'No vector shape to smooth');
    return !!n;
  }
  function _selectedShapeIdxs(){
    const list=pathList(); const P=window.__PATH||{};
    if(Array.isArray(P.sels)&&P.sels.length) return P.sels.filter(i=>Number.isInteger(i)&&i>=0&&i<list.length);
    if(Number.isInteger(P.sel)&&P.sel>=0&&P.sel<list.length) return [P.sel];
    return [];
  }
  function _shapeBBox(shape){
    let b=null;
    if(typeof shapeBounds==='function') b=shapeBounds(shape);
    else if(SH && typeof SH.shapeBounds==='function') b=SH.shapeBounds(shape);
    if(!b) return null;
    // normalize shapeBounds() {x,y,w,h,cx,cy} -> {minX,minY,maxX,maxY,cx,cy,w,h}
    if(!Number.isFinite(b.minX) && Number.isFinite(b.x)){
      b = {minX:+b.x, minY:+b.y, maxX:(+b.x)+(+b.w||0), maxY:(+b.y)+(+b.h||0), cx:+b.cx||((+b.x)+(+b.w||0)/2), cy:+b.cy||((+b.y)+(+b.h||0)/2), w:+b.w||0, h:+b.h||0};
    }
    return b;
  }
  function _moveShapeBy(shape, dx, dy){
    if(!shape||!Array.isArray(shape.p)) return;
    shape.p = shape.p.map(pt=>{ const n=pt.slice(); n[0]=(+n[0]||0)+dx; n[1]=(+n[1]||0)+dy; if(n.length>4){ n[4]=(+n[4]||0)+dx; n[5]=(+n[5]||0)+dy; n[6]=(+n[6]||0)+dx; n[7]=(+n[7]||0)+dy; } return n; });
    if(shape.fill && shape.fill.type==='linear'){ ['x0','x1'].forEach((k)=>{ if(Number.isFinite(+shape.fill[k])) shape.fill[k]=+shape.fill[k]+dx; }); ['y0','y1'].forEach((k)=>{ if(Number.isFinite(+shape.fill[k])) shape.fill[k]=+shape.fill[k]+dy; }); }
    if(shape.fill && shape.fill.type==='radial'){ ['cx','fx'].forEach(k=>{ if(Number.isFinite(+shape.fill[k])) shape.fill[k]=+shape.fill[k]+dx; }); ['cy','fy'].forEach(k=>{ if(Number.isFinite(+shape.fill[k])) shape.fill[k]=+shape.fill[k]+dy; }); }
  }
  function alignSelectedShapes(mode){
    const list=pathList(); const idxs=_selectedShapeIdxs(); if(idxs.length<2){ flashMsg('Select 2+ vector shapes to align (Shift+click shapes)'); return; }
    const items=idxs.map(i=>({i,s:list[i],b:_shapeBBox(list[i])})).filter(x=>x.b && Number.isFinite(x.b.minX));
    if(items.length<2){ flashMsg('No shape bounds to align'); return; }
    const L=Math.min(...items.map(x=>x.b.minX)), R=Math.max(...items.map(x=>x.b.maxX));
    const T=Math.min(...items.map(x=>x.b.minY)), B=Math.max(...items.map(x=>x.b.maxY));
    const CX=(L+R)/2, CY=(T+B)/2;
    if(typeof pushH==='function') pushH();
    for(const it of items){
      const b=it.b; let dx=0,dy=0;
      if(mode==='left') dx=L-b.minX;
      else if(mode==='hcenter') dx=CX-((b.minX+b.maxX)/2);
      else if(mode==='right') dx=R-b.maxX;
      else if(mode==='top') dy=T-b.minY;
      else if(mode==='vcenter') dy=CY-((b.minY+b.maxY)/2);
      else if(mode==='bottom') dy=B-b.maxY;
      if(Math.abs(dx)>1e-6||Math.abs(dy)>1e-6) _moveShapeBy(it.s,dx,dy);
    }
    render(); if(typeof thumb==='function') thumb(cur.f); if(typeof save==='function') save();
    flashMsg('Aligned '+items.length+' shapes ('+mode+')');
  }
  function distributeSelectedShapes(axis){
    const list=pathList(); const idxs=_selectedShapeIdxs(); if(idxs.length<3){ flashMsg('Select 3+ vector shapes to distribute'); return; }
    const items=idxs.map(i=>({i,s:list[i],b:_shapeBBox(list[i])})).filter(x=>x.b && Number.isFinite(x.b.minX));
    if(items.length<3){ flashMsg('Need 3+ shapes with bounds'); return; }
    if(typeof pushH==='function') pushH();
    if(axis==='h'){
      items.sort((a,c)=> (a.b.minX+a.b.maxX)-(c.b.minX+c.b.maxX));
      const first=items[0], last=items[items.length-1];
      const left=first.b.minX, right=last.b.maxX;
      const totalW=items.reduce((n,it)=>n+(it.b.maxX-it.b.minX),0);
      const gap=(right-left-totalW)/Math.max(1,items.length-1);
      let x=left;
      for(const it of items){ const dx=x-it.b.minX; if(Math.abs(dx)>1e-6) _moveShapeBy(it.s,dx,0); x += (it.b.maxX-it.b.minX)+gap; }
    } else {
      items.sort((a,c)=> (a.b.minY+a.b.maxY)-(c.b.minY+c.b.maxY));
      const first=items[0], last=items[items.length-1];
      const top=first.b.minY, bottom=last.b.maxY;
      const totalH=items.reduce((n,it)=>n+(it.b.maxY-it.b.minY),0);
      const gap=(bottom-top-totalH)/Math.max(1,items.length-1);
      let y=top;
      for(const it of items){ const dy=y-it.b.minY; if(Math.abs(dy)>1e-6) _moveShapeBy(it.s,0,dy); y += (it.b.maxY-it.b.minY)+gap; }
    }
    render(); if(typeof thumb==='function') thumb(cur.f); if(typeof save==='function') save();
    flashMsg('Distributed '+items.length+' shapes ('+axis+')');
  }
  window.__alignSelectedShapes=alignSelectedShapes;
  window.__distributeSelectedShapes=distributeSelectedShapes;

  async function copySelectedShapePath() {
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    const d = ss.map(s => shapeToSVGPath(s)).filter(Boolean).join(' ');
    if (!d) { flashMsg('Selected shape has no path'); return false; }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(d);
      else { const ta=document.createElement('textarea'); ta.value=d; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
      flashMsg('SVG path copied' + (ss.length>1? ( shapes):'')); 
    } catch (e) { console.error(e); flashMsg('Could not copy path'); return false; }
    return true;
  }
  function booleanSelectedShapes(op) {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const list = vlistFor(cur.f, cur.l, false);
    const ss = selectedVectorShapeList();
    if (!list.length || !ss.length) { flashMsg('Select at least two closed vector shapes (Shift-click shapes)'); return false; }
    const idxs = [];
    for (let i = 0; i < list.length; i++) { if (ss.indexOf(list[i]) >= 0) idxs.push(i); }
    idxs.sort(function (a, b) { return a - b; });
    if (idxs.length < 2) { flashMsg('Select at least two closed vector shapes (Shift-click shapes)'); return false; }
    const picked = idxs.map(function (i) { return list[i]; });
    const res = SH.booleanShapes(picked, op, { steps: 20 });
    if (!res.ok) { flashMsg(res.error || 'Boolean failed'); return false; }
    if (typeof vecPush === 'function') vecPush();
    const insAt = idxs[0];
    for (let k = idxs.length - 1; k >= 0; k--) list.splice(idxs[k], 1);
    for (let r = 0; r < res.shapes.length; r++) list.splice(insAt + r, 0, res.shapes[r]);
    if (typeof PATH !== 'undefined') {
      PATH.sels = [];
      PATH.node = -1;
      PATH.sel = res.shapes.length ? insAt : Math.min(insAt, list.length - 1);
    }
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof window.__updateVecSelList === 'function') window.__updateVecSelList();
    if (typeof window.__syncVecStopsUI === 'function') window.__syncVecStopsUI();
    syncVecWidthUI();
    if (typeof render === 'function') render();
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    const label = op === 'union' ? 'Union' : (op === 'subtract' ? 'Subtract' : 'Intersect');
    if (!res.shapes.length) flashMsg(label + ': result is empty (selected shapes removed)');
    else flashMsg(label + ': ' + res.shapes.length + ' shape' + (res.shapes.length > 1 ? 's' : '') + ' created');
    return true;
  }
  window.__booleanSelectedShapes = booleanSelectedShapes;
  function simplifySelectedShape() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    let n = 0, removed = 0;
    for (let k = 0; k < ss.length; k++) {
      const s = ss[k]; const pts = shapePoints(s); if (!pts || pts.length < 4) continue;
      const eps = Math.max(0.5, Math.min(8, (+s.w || 2) * 0.6));
      const simp = simplifyShapePointsRDP(pts, eps);
      if (simp.length >= 3 && simp.length < pts.length) {
        if (Array.isArray(s.widths) && s.widths.length === pts.length) {
          const ws = [];
          for (let i = 0; i < simp.length; i++) {
            const t = simp.length === 1 ? 0 : i / (simp.length - 1);
            const src = t * (s.widths.length - 1);
            const i0 = Math.floor(src), i1 = Math.min(s.widths.length - 1, i0 + 1), f = src - i0;
            ws.push((+(s.widths[i0] || 1)) * (1 - f) + (+(s.widths[i1] || 1)) * f);
          }
          s.widths = ws;
        }
        removed += (pts.length - simp.length);
        s.p = simp;
        n++;
      }
    }
    _vecWidthDrag = false;
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    syncVecWidthUI();
    flashMsg(n ? ('Simplified ' + n + ' shape(s), removed ' + removed + ' point(s)') : 'No points to simplify');
    return !!n;
  }
  function copySelectedWidths() {
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    const s = ss[0]; const pts = shapePoints(s); if (!pts || pts.length < 1) { flashMsg('No vector shape points'); return false; }
    _copiedWidths = (Array.isArray(s.widths) && s.widths.length === pts.length) ? s.widths.slice() : pts.map(() => 1);
    flashMsg('Stroke widths copied');
    return true;
  }
  function pasteSelectedWidths() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    if (!_copiedWidths || !_copiedWidths.length) { flashMsg('Copy stroke widths first'); return false; }
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    let n = 0;
    for (let k = 0; k < ss.length; k++) {
      const s = ss[k]; const pts = shapePoints(s); if (!pts || pts.length < 1) continue;
      if (_copiedWidths.length === pts.length) s.widths = _copiedWidths.slice();
      else {
        // resample copied widths to target node count
        const src = _copiedWidths; const out = [];
        for (let i = 0; i < pts.length; i++) {
          const t = pts.length === 1 ? 0 : i / (pts.length - 1);
          const p = t * (src.length - 1);
          const i0 = Math.floor(p), i1 = Math.min(src.length - 1, i0 + 1), f = p - i0;
          out.push(Math.round((((+src[i0] || 1) * (1 - f)) + ((+src[i1] || 1) * f)) * 100) / 100);
        }
        s.widths = out;
      }
      n++;
    }
    _vecWidthDrag = false;
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    syncVecWidthUI();
    flashMsg(n ? ('Stroke widths pasted' + (n > 1 ? ' (' + n + ' shapes)' : '')) : 'No vector shape to paste widths');
    return !!n;
  }
  function setAllWidthsFromSelectedNode() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    const sel = $('vsWidthNode');
    const node = sel ? Math.max(0, Math.floor(+sel.value || 0)) : 0;
    if (typeof vecPush === 'function') vecPush();
    let n = 0;
    for (let k = 0; k < ss.length; k++) {
      const s = ss[k]; const pts = shapePoints(s); if (!pts || pts.length < 1) continue;
      const w = SH.widthAtNode(s, Math.min(node, pts.length - 1));
      s.widths = pts.map(() => Math.round(w * 100) / 100);
      n++;
    }
    _vecWidthDrag = false;
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    syncVecWidthUI();
    flashMsg(n ? 'All node widths set to selected node value' : 'No vector shape');
    return !!n;
  }
  window.__syncVecWidthUI = syncVecWidthUI;

  /* ---------------------------- Gradient stops editor ---------------------------- */
  let _vecStopDrag = false;
  function parseCssColorParts(str) {
    const base = String(str || '#000000').trim();
    let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(base);
    if (m) {
      let h = m[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return { hex: '#' + h.toLowerCase(), a: 1 };
    }
    m = /^rgba?\(([^)]+)\)$/i.exec(base);
    if (m) {
      const p = m[1].split(/[\s,\/]+/).filter(Boolean);
      if (p.length >= 3) {
        function h2(v) { const n = Math.max(0, Math.min(255, Math.round(parseFloat(v) || 0))); const t = n.toString(16); return t.length < 2 ? '0' + t : t; }
        const pa = p.length >= 4 ? parseFloat(p[3]) : 1;
        return { hex: '#' + h2(p[0]) + h2(p[1]) + h2(p[2]), a: Number.isFinite(pa) ? Math.max(0, Math.min(1, pa)) : 1 };
      }
    }
    try {
      const cv = document.createElement('canvas'); const cx = cv.getContext('2d');
      cx.fillStyle = '#000000'; cx.fillStyle = base;
      const norm = String(cx.fillStyle || '');
      if (norm && norm !== base) return parseCssColorParts(norm);
    } catch (e) {}
    return { hex: '#000000', a: 1 };
  }
  function stopColorForUI(st) {
    const parts = parseCssColorParts(st && st.c);
    const sa = st && st.a != null && Number.isFinite(+st.a) ? Math.max(0, Math.min(1, +st.a)) : 1;
    return { hex: parts.hex, a: Math.max(0, Math.min(1, parts.a * sa)) };
  }
  function selectedGradientShapes() {
    return selectedVectorShapeList().filter(function (s) {
      const t = s && s.fill ? String(s.fill.type || '').toLowerCase() : '';
      return t === 'linear' || t === 'radial';
    });
  }
  function renderStopRows(stops) {
    const listEl = $('vsStopsList');
    if (!listEl) return;
    listEl.innerHTML = stops.map(function (st, i) {
      const ci = stopColorForUI(st);
      const o = Math.round(Math.max(0, Math.min(1, +st.o || 0)) * 100);
      const a = Math.round(ci.a * 100);
      return '<div class="rigRow" data-stop-row="' + i + '">' +
        '<span style="font-size:11px;color:var(--mu)">#' + (i + 1) + '</span>' +
        '<input type="number" data-stop-o="' + i + '" value="' + o + '" min="0" max="100" step="1" title="Stop offset %" style="width:50px">%' +
        '<input type="color" data-stop-c="' + i + '" value="' + ci.hex + '" title="Stop color">' +
        '<input type="number" data-stop-a="' + i + '" value="' + a + '" min="0" max="100" step="1" title="Stop opacity %" style="width:50px">%' +
        '<button data-stop-del="' + i + '" title="Remove stop">×</button></div>';
    }).join('');
  }
  function readStopsFromRows() {
    const listEl = $('vsStopsList');
    if (!listEl) return [];
    return Array.from(listEl.querySelectorAll('[data-stop-row]')).map(function (row) {
      const oEl = row.querySelector('[data-stop-o]'), cEl = row.querySelector('[data-stop-c]'), aEl = row.querySelector('[data-stop-a]');
      const o = Math.max(0, Math.min(100, parseFloat(oEl && oEl.value) || 0)) / 100;
      const a = Math.max(0, Math.min(100, parseFloat(aEl && aEl.value) || 0)) / 100;
      return { o: o, c: (cEl && cEl.value) || '#000000', a: a };
    });
  }
  function syncVecStopsUI() {
    const listEl = $('vsStopsList'), info = $('vsStopsInfo');
    if (!listEl) return;
    const gs = selectedGradientShapes();
    if (!gs.length) {
      listEl.innerHTML = '<div style="color:var(--mu);font-size:11px">Select a gradient-filled shape to edit stops.</div>';
      if (info) info.textContent = '';
      return;
    }
    const fill = SH.normalizeFill(gs[0].fill);
    const stops = fill ? fill.stops : [];
    renderStopRows(stops);
    if (info) info.textContent = stops.length + ' stop' + (stops.length === 1 ? '' : 's') + ' · ' + fill.type + ' · ' + gs.length + ' shape' + (gs.length > 1 ? 's' : '');
  }
  function applyStopsFromRowsLive() {
    if (window.__procBlock && window.__procBlock()) { syncVecStopsUI(); return false; }
    const rows = readStopsFromRows();
    const gs = selectedGradientShapes();
    if (!rows.length || !gs.length) return false;
    if (!_vecStopDrag) { if (typeof vecPush === 'function') vecPush(); _vecStopDrag = true; }
    const stops = SH.normalizeStops(rows);
    for (let i = 0; i < gs.length; i++) gs[i].fill.stops = stops.map(function (st) { return { o: st.o, c: st.c, a: st.a }; });
    if (typeof render === 'function') render();
    return true;
  }
  function commitStopsFromRows() {
    if (window.__procBlock && window.__procBlock()) { _vecStopDrag = false; syncVecStopsUI(); return; }
    _vecStopDrag = false;
    const rows = readStopsFromRows();
    const gs = selectedGradientShapes();
    if (rows.length && gs.length) {
      const stops = SH.normalizeStops(rows);
      for (let i = 0; i < gs.length; i++) gs[i].fill.stops = stops.map(function (st) { return { o: st.o, c: st.c, a: st.a }; });
    }
    syncVecStopsUI();
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof render === 'function') render();
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
  }
  function addStopToSelected() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof pre === 'function' && pre()) return false;
    const gs = selectedGradientShapes();
    if (!gs.length) { flashMsg('Select a gradient-filled shape first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    for (let i = 0; i < gs.length; i++) gs[i].fill.stops = SH.addGradientStop(gs[i].fill.stops);
    syncVecStopsUI();
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof render === 'function') render();
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    flashMsg('Gradient stop added (' + gs.length + ' shape' + (gs.length > 1 ? 's' : '') + ')');
    return true;
  }
  function resetStopsToSelected() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof pre === 'function' && pre()) return false;
    const gs = selectedGradientShapes();
    if (!gs.length) { flashMsg('Select a gradient-filled shape first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    const a = ($('vsColorA') && $('vsColorA').value) || '#3e9fe8';
    const b = ($('vsColorB') && $('vsColorB').value) || a;
    for (let i = 0; i < gs.length; i++) gs[i].fill.stops = SH.normalizeStops(null, a, b);
    syncVecStopsUI();
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof render === 'function') render();
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    flashMsg('Gradient stops reset to 2 colors');
    return true;
  }
  function removeStopAt(idx) {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof pre === 'function' && pre()) return false;
    const gs = selectedGradientShapes();
    if (!gs.length) { flashMsg('Select a gradient-filled shape first'); return false; }
    const first = SH.normalizeStops(gs[0].fill.stops);
    if (first.length <= 2) { flashMsg('A gradient needs at least 2 stops'); return false; }
    if (typeof vecPush === 'function') vecPush();
    for (let i = 0; i < gs.length; i++) gs[i].fill.stops = SH.removeGradientStop(gs[i].fill.stops, idx);
    syncVecStopsUI();
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof render === 'function') render();
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    flashMsg('Gradient stop removed');
    return true;
  }
  window.__syncVecStopsUI = syncVecStopsUI;

  /* ------------------------- Text to vector outline trace (bitmap trace) ------------------------- */
  function simplifyRDP(points, eps) {
    if (points.length <= 2) return points.slice();
    let maxD = 0, idx = 0;
    const a = points[0], b = points[points.length - 1];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy || 1;
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
      const px = a[0] + dx * t, py = a[1] + dy * t;
      const d = Math.hypot(p[0] - px, p[1] - py);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps) {
      const left = simplifyRDP(points.slice(0, idx + 1), eps);
      const right = simplifyRDP(points.slice(idx), eps);
      return left.slice(0, -1).concat(right);
    }
    return [a, b];
  }
  function simplifyShapePointsRDP(points, eps) {
    if (!Array.isArray(points) || points.length <= 3) return Array.isArray(points) ? points.slice() : [];
    const flat = points.map(p => [p[0], p[1], p]);
    function rec(arr) {
      if (arr.length <= 2) return arr.slice();
      let maxD = 0, idx = 0;
      const a = arr[0], b = arr[arr.length - 1];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len2 = dx * dx + dy * dy || 1;
      for (let i = 1; i < arr.length - 1; i++) {
        const p = arr[i];
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
        const px = a[0] + dx * t, py = a[1] + dy * t;
        const d = Math.hypot(p[0] - px, p[1] - py);
        if (d > maxD) { maxD = d; idx = i; }
      }
      if (maxD > eps) {
        const left = rec(arr.slice(0, idx + 1));
        const right = rec(arr.slice(idx));
        return left.slice(0, -1).concat(right);
      }
      return [a, b];
    }
    const out = rec(flat).map(x => Array.isArray(x[2]) ? x[2].slice() : x[2]);
    return out.length >= 3 ? out : points.slice();
  }
  function traceContour(mask, w, h, sx, sy, visited) {
    const dirs = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
    const at = (x,y)=> (x>=0&&y>=0&&x<w&&y<h) ? mask[y*w+x] : 0;
    let x=sx, y=sy, dir=6;
    const pts=[]; let guard=0; const maxGuard=w*h*4;
    const startX=sx, startY=sy;
    do {
      pts.push([x,y]);
      visited[y*w+x]=1;
      let found=false;
      let startDir = (dir + 5) % 8;
      for(let k=0;k<8;k++){
        const nd=(startDir+k)%8;
        const nx=x+dirs[nd][0], ny=y+dirs[nd][1];
        if(at(nx,ny)){
          dir = nd;
          x=nx; y=ny; found=true; break;
        }
      }
      if(!found) break;
      guard++;
      if(guard>maxGuard) break;
    } while(!(x===startX && y===startY) || pts.length<2);
    return pts;
  }
  function smoothTracePoints(pts) {
    if (pts.length < 3) return pts.map(p => [p[0], p[1], 0.6, 0, 0, 0, 0, 'corner']);
    const n = pts.length;
    const out = [];
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      const dx = p2[0] - p0[0], dy = p2[1] - p0[1];
      const len = Math.hypot(dx, dy) || 1;
      const t = Math.min(12, len * 0.18);
      const ux = dx / len, uy = dy / len;
      out.push([p1[0], p1[1], 0.6, -ux * t, -uy * t, ux * t, uy * t, 'smooth']);
    }
    return out;
  }
  function pointInPoly(pt, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      const hit = ((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (((yj - yi) || 1e-9)) + xi);
      if (hit) inside = !inside;
    }
    return inside;
  }
  function traceMaskToShapes(mask, w, h, opts) {
    opts = opts || {};
    const step = Math.max(1, Math.round(opts.step || 1));
    const eps = Math.max(0.4, +opts.simplify || 1.4);
    const minArea = Math.max(4, +opts.minArea || 12);
    const visited = new Uint8Array(w * h);
    const shapes = [];
    const contours = [];
    for (let y = 1; y < h - 1; y += step) {
      for (let x0 = 1; x0 < w - 1; x0 += step) {
        const i = y * w + x0;
        if (!mask[i] || visited[i]) continue;
        if (mask[i - 1] && mask[i + 1] && mask[i - w] && mask[i + w]) continue;
        const contour = traceContour(mask, w, h, x0, y, visited);
        if (contour.length < 8) continue;
        let signed = 0; for (let k = 0; k < contour.length; k++) { const a = contour[k], b = contour[(k + 1) % contour.length]; signed += a[0] * b[1] - b[0] * a[1]; }
        const area = Math.abs(signed) / 2;
        if (area < minArea) continue;
        const simp = simplifyRDP(contour, eps);
        if (simp.length < 3) continue;
        contours.push({ pts: simp, area: area, signed: signed });
      }
    }
    // determine holes: a contour whose centroid is inside another larger contour is treated as hole
    contours.sort((a,b)=>b.area-a.area);
    for (let i = 0; i < contours.length; i++) {
      const c = contours[i];
      let depth = 0;
      const cxp = c.pts.reduce((s,p)=>s+p[0],0)/c.pts.length;
      const cyp = c.pts.reduce((s,p)=>s+p[1],0)/c.pts.length;
      for (let j = 0; j < i; j++) { if (pointInPoly([cxp,cyp], contours[j].pts)) depth++; }
      const isHole = depth % 2 === 1;
      const fill = isHole ? (opts.bg || '#ffffff') : (opts.fill || opts.color || '#16202b');
      const stroke = opts.color || '#16202b';
      const pts = smoothTracePoints(c.pts).map(p => [p[0] + (opts.ox || 0), p[1] + (opts.oy || 0), p[2], p[3], p[4], p[5], p[6], p[7]]);
      shapes.push({ p: pts, c: stroke, w: Math.max(1, +(opts.strokeW || 1)), closed: true, fill: fill });
    }
    return shapes;
  }
  function traceTextToVectorShapes() {
    if (typeof cur === 'undefined' || typeof frames === 'undefined') return false;
    const fr = frames[cur.f]; if (!fr || !Array.isArray(fr.txt)) { flashMsg('No text object selected'); return false; }
    const t = fr.txt.find(x => x && x.id === window.__selTextId);
    if (!t) { flashMsg('Select a text object first'); return false; }
    if (typeof pre === 'function' && pre()) return false;
    if (typeof isRig === 'function' && isRig(cur.l)) { flashMsg('Select a raster/vector layer'); return false; }
    const Wc = (typeof W !== 'undefined' && +W) ? +W : 960;
    const Hc = (typeof H !== 'undefined' && +H) ? +H : 540;
    const c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
    const x = c.getContext('2d');
    const fs = Math.max(8, Math.min(300, +t.size || 48));
    const lh = (+t.lineHeight || 1.2) * fs;
    x.clearRect(0,0,Wc,Hc);
    x.fillStyle = '#fff'; x.strokeStyle = '#fff';
    x.lineWidth = Math.max(1, fs * (t.outline ? 0.08 : 0.05));
    x.font = fs + 'px ' + (t.font || 'Impact, Arial Black, sans-serif');
    x.textBaseline = 'top'; x.textAlign = t.align || 'left';
    const lines = String(t.text || '').split(/\n/);
    lines.forEach((ln, li) => { const yy = (+t.y || 0) + li * lh; if (t.outline) x.strokeText(ln, +t.x || 0, yy); x.fillText(ln, +t.x || 0, yy); });
    const img = x.getImageData(0,0,Wc,Hc).data;
    const mask = new Uint8Array(Wc*Hc);
    for (let i=0, p=0; i<mask.length; i++, p+=4) { if (img[p+3] > 40) mask[i]=1; }
    const bgCol = (typeof bg !== 'undefined' && bg) ? bg : '#ffffff';
    const shapes = traceMaskToShapes(mask, Wc, Hc, {step:1, simplify:1.6, minArea:18, color:t.color||'#16202b', fill:t.color||'#16202b', bg:bgCol, strokeW:1});
    if (!shapes.length) { flashMsg('Could not trace text outlines (try larger/bolder text)'); return false; }
    if (!fr.v) fr.v = {};
    if (!Array.isArray(fr.v[cur.l])) fr.v[cur.l] = [];
    if (typeof vecPush === 'function') vecPush();
    shapes.forEach(s => fr.v[cur.l].push(s));
    const idx = fr.txt.findIndex(o => o && o.id === t.id);
    if (idx >= 0) fr.txt.splice(idx, 1);
    window.__selTextId = null;
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    flashMsg('Text traced to ' + shapes.length + ' vector shape(s) (bitmap outline trace)');
    return true;
  }
  window.__traceTextToVectorShapes = traceTextToVectorShapes;

  /* ------------------------- True font glyph outline conversion (opentype.js) ------------------------- */
  let _glyphFont = null;
  let _glyphFontName = '';
  let _glyphFontFamily = '';
  const _embeddedFonts = (window.__embeddedFonts = window.__embeddedFonts || {});
  function _fontMimeFromName(name) {
    const n = String(name || '').toLowerCase();
    if (n.endsWith('.woff')) return 'font/woff';
    if (n.endsWith('.otf')) return 'font/otf';
    return 'font/ttf';
  }
  function _bufferToDataUrl(buf, mime) {
    return new Promise((resolve, reject) => {
      try {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result || ''));
        fr.onerror = () => reject(fr.error || new Error('read failed'));
        fr.readAsDataURL(new Blob([buf], { type: mime || 'application/octet-stream' }));
      } catch (e) { reject(e); }
    });
  }
  async function _embedFontBuffer(buf, name, mime) {
    const clean = String(name || 'font').replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/gi, '_').slice(0, 22) || 'font';
    const fam = 'AvaEmbedded_' + clean + '_' + (((buf && buf.byteLength) || 0) % 9973).toString(36);
    let dataUrl = '';
    try { dataUrl = await _bufferToDataUrl(buf, mime); } catch (e) { }
    if (!dataUrl) return '';
    _embeddedFonts[fam] = { name: String(name || fam), family: fam, mime: mime || 'font/ttf', dataUrl: dataUrl, bytes: (buf && buf.byteLength) || 0 };
    _glyphFontFamily = fam;
    try {
      if (typeof FontFace !== 'undefined' && document.fonts && document.fonts.add) {
        const ff = new FontFace(fam, buf.slice ? buf.slice(0) : buf);
        await ff.load(); document.fonts.add(ff);
      }
    } catch (e) { console.warn('Embedded font registration failed (glyph outlines still work):', e); }
    return fam;
  }
  window.__embeddedFontCss = function (family) {
    const f = _embeddedFonts[family]; if (!f) return '';
    const fmt = f.mime === 'font/woff' ? 'woff' : (f.mime === 'font/otf' ? 'opentype' : 'truetype');
    return '@font-face{font-family:"' + String(family).replace(/["\\]/g, '\\$&') + '";src:url("' + f.dataUrl + '") format("' + fmt + '");font-display:block;}';
  };
  window.__embeddedFontList = () => Object.keys(_embeddedFonts);
  window.__embeddedFontPack = function () {
    const list = Object.keys(_embeddedFonts).map(function (k) {
      const f = _embeddedFonts[k] || {};
      return { family: f.family || k, name: f.name || f.family || k, mime: f.mime || 'font/ttf', bytes: +f.bytes || 0, dataUrl: f.dataUrl || '' };
    });
    const TA = window.AvaTextAnim;
    return (TA && typeof TA.sanitizeFonts === 'function') ? TA.sanitizeFonts(list) : list.filter(function (f) { return !!f.family && !!f.dataUrl; });
  };
  window.__embeddedFontLoad = async function (list) {
    const TA = window.AvaTextAnim;
    const clean = (TA && typeof TA.sanitizeFonts === 'function') ? TA.sanitizeFonts(list) : (Array.isArray(list) ? list.slice() : []);
    Object.keys(_embeddedFonts).forEach(function (k) { delete _embeddedFonts[k]; });
    for (let i = 0; i < clean.length; i++) {
      const r = clean[i];
      _embeddedFonts[r.family] = { name: r.name, family: r.family, mime: r.mime, dataUrl: r.dataUrl, bytes: r.bytes };
      try {
        if (typeof FontFace !== 'undefined' && document.fonts && document.fonts.add) {
          const ff = new FontFace(r.family, 'url("' + r.dataUrl + '")');
          await ff.load();
          document.fonts.add(ff);
        }
      } catch (e) { console.warn('Embedded font reload failed:', r.family, e); }
    }
    try {
      const sel = document.getElementById('txtFont');
      if (sel) {
        for (let oi = sel.options.length - 1; oi >= 0; oi--) {
          if (String(sel.options[oi].value).indexOf('AvaEmbedded_') === 0) sel.remove(oi);
        }
        clean.forEach(function (r) {
          const opt = document.createElement('option');
          opt.value = r.family;
          const nm = String(r.name || r.family);
          opt.textContent = 'Embedded: ' + (nm.length > 16 ? nm.slice(0, 13) + '...' : nm);
          sel.appendChild(opt);
        });
      }
    } catch (_) { }
    return clean.length;
  };
  window.__glyphFontFamily = () => _glyphFontFamily;
  function ensureOpenType() {
    if (window.opentype) return Promise.resolve(window.opentype);
    if (window.__opentypeLoading) return window.__opentypeLoading;
    window.__opentypeLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = './js/vendor-opentype.js';
      s.onload = () => resolve(window.opentype);
      s.onerror = () => reject(new Error('Could not load vendor-opentype.js'));
      document.head.appendChild(s);
    });
    return window.__opentypeLoading;
  }
  async function loadGlyphFontFromFile(file) {
    await ensureOpenType();
    const buf = await file.arrayBuffer();
    _glyphFont = window.opentype.parse(buf.slice(0));
    _glyphFontName = file.name || 'font';
    try { await _embedFontBuffer(buf, _glyphFontName, _fontMimeFromName(_glyphFontName)); } catch (e) { console.warn('Font embed failed:', e); }
    return _glyphFont;
  }
  async function loadGlyphFontFromUrl(url, name) {
    await ensureOpenType();
    const res = await fetch(url);
    if (!res.ok) throw new Error('Font fetch failed: ' + res.status);
    const nm = name || url.split('/').pop() || 'font';
    const buf = await res.arrayBuffer();
    _glyphFont = window.opentype.parse(buf.slice(0));
    _glyphFontName = nm;
    try { await _embedFontBuffer(buf, _glyphFontName, _fontMimeFromName(_glyphFontName)); } catch (e) { console.warn('Font embed failed:', e); }
    return _glyphFont;
  }
  window.__loadGlyphFontFromUrl = loadGlyphFontFromUrl;
  function glyphPathToShapes(pathObj, opts) {
    opts = opts || {};
    const shapes = [];
    let cur = null;
    const ox = +opts.ox || 0, oy = +opts.oy || 0;
    function newShape() { cur = { p: [], c: opts.color || '#16202b', w: Math.max(1, +(opts.strokeW || 1)), closed: false, fill: opts.fill || opts.color || '#16202b' }; shapes.push(cur); return cur; }
    function pt(x, y, inHx, inHy, outHx, outHy, kind) { return [x + ox, y + oy, 0.6, inHx || 0, inHy || 0, outHx || 0, outHy || 0, kind || ((inHx || inHy || outHx || outHy) ? 'smooth' : 'corner')]; }
    function ensure() { return cur || newShape(); }
    const cmds = (pathObj && pathObj.commands) || [];
    for (let i = 0; i < cmds.length; i++) {
      const c = cmds[i];
      if (c.type === 'M') {
        if (cur && cur.p.length) { /* previous open */ }
        newShape();
        cur.p.push(pt(c.x, c.y, 0, 0, 0, 0, 'corner'));
      } else if (c.type === 'L') {
        ensure();
        cur.p.push(pt(c.x, c.y, 0, 0, 0, 0, 'corner'));
      } else if (c.type === 'C') {
        ensure();
        const prev = cur.p[cur.p.length - 1];
        if (prev) { prev[5] = (c.x1 - (prev[0] - ox)); prev[6] = (c.y1 - (prev[1] - oy)); }
        cur.p.push(pt(c.x, c.y, (c.x2 - c.x), (c.y2 - c.y), 0, 0, 'smooth'));
      } else if (c.type === 'Q') {
        ensure();
        const prev = cur.p[cur.p.length - 1];
        // convert quadratic to cubic control offsets
        const p0 = prev ? [prev[0]-ox, prev[1]-oy] : [c.x, c.y];
        const cp1x = p0[0] + 2/3 * (c.x1 - p0[0]);
        const cp1y = p0[1] + 2/3 * (c.y1 - p0[1]);
        const cp2x = c.x + 2/3 * (c.x1 - c.x);
        const cp2y = c.y + 2/3 * (c.y1 - c.y);
        if (prev) { prev[5] = cp1x - p0[0]; prev[6] = cp1y - p0[1]; }
        cur.p.push(pt(c.x, c.y, cp2x - c.x, cp2y - c.y, 0, 0, 'smooth'));
      } else if (c.type === 'Z') {
        if (cur && cur.p.length > 1) {
          // remove duplicate closing point if same as start
          const a = cur.p[0], b = cur.p[cur.p.length - 1];
          if (Math.hypot(a[0]-b[0], a[1]-b[1]) < 0.5) cur.p.pop();
          cur.closed = true;
        }
        cur = null;
      }
    }
    // drop empty shapes
    return shapes.filter(s => s.p && s.p.length > 1);
  }
  function _glyphFlattenShape(s, steps) {
    const p = (s && s.p) || [], n = p.length;
    if (n < 2) return [];
    const closed = !!(s && s.closed), segs = closed ? n : n - 1, out = [], subSteps = Math.max(2, steps || 8);
    for (let i = 0; i < segs; i++) {
      const a = p[i], b = p[(i + 1) % n];
      const ax = +a[0], ay = +a[1], bx = +b[0], by = +b[1];
      const ca = a[7] === 'corner', cb = b[7] === 'corner';
      const c1x = ax + (ca ? 0 : (+a[5] || 0)), c1y = ay + (ca ? 0 : (+a[6] || 0));
      const c2x = bx + (cb ? 0 : (+b[3] || 0)), c2y = by + (cb ? 0 : (+b[4] || 0));
      const linear = (c1x === ax && c1y === ay && c2x === bx && c2y === by);
      const sub = linear ? 1 : subSteps;
      for (let k = 0; k < sub; k++) {
        const t = k / sub, mt = 1 - t, mt2 = mt * mt, t2 = t * t;
        out.push([mt2 * mt * ax + 3 * mt2 * t * c1x + 3 * mt * t2 * c2x + t2 * t * bx, mt2 * mt * ay + 3 * mt2 * t * c1y + 3 * mt * t2 * c2y + t2 * t * by]);
      }
    }
    if (!closed && n) out.push([+p[n - 1][0], +p[n - 1][1]]);
    return out;
  }
  function _glyphPolyArea(poly) {
    let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return a / 2;
  }
  function _glyphPointInPoly(pt, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / ((yj - yi) || 1e-9) + xi)) inside = !inside;
    }
    return inside;
  }
  /* Group glyph contours into outer shapes + hole rings (even-odd nesting) so counters cut true transparent holes. */
  function _groupGlyphContours(shapes) {
    const out = [], items = [];
    for (let k = 0; k < shapes.length; k++) {
      const s = shapes[k];
      if (!s || !s.p || s.p.length < 3) { if (s) out.push(s); continue; }
      const poly = _glyphFlattenShape(s, 8);
      if (poly.length < 3) { out.push(s); continue; }
      items.push({ s: s, poly: poly, area: Math.abs(_glyphPolyArea(poly)), depth: 0, parent: -1 });
    }
    items.sort((a, b) => b.area - a.area);
    for (let i = 0; i < items.length; i++) {
      const it = items[i], probe = it.poly[0] || [0, 0];
      let parent = -1;
      for (let j = 0; j < i; j++) { if (_glyphPointInPoly(probe, items[j].poly)) parent = j; }
      it.parent = parent; it.depth = parent >= 0 ? items[parent].depth + 1 : 0;
      if (it.depth % 2 === 1) {
        let p = parent; while (p >= 0 && items[p].depth % 2 === 1) p = items[p].parent;
        if (p >= 0) { const host = items[p].s; if (!Array.isArray(host.holes)) host.holes = []; host.holes.push(it.poly); }
      } else out.push(it.s);
    }
    return out;
  }
  function _glyphTransformShapes(shapes, info) {
    const rot = info.rot || 0, cos = Math.cos(rot), sin = Math.sin(rot), tx = info.tx || 0, ty = info.ty || 0, oy = info.oy || 0;
    const rv = (x, y) => [x * cos - y * sin, x * sin + y * cos];
    for (let k = 0; k < shapes.length; k++) {
      const s = shapes[k];
      if (Array.isArray(s.holes)) for (let h = 0; h < s.holes.length; h++) {
        const ring = s.holes[h];
        for (let i = 0; i < ring.length; i++) {
          const x = +ring[i][0], y = +ring[i][1];
          ring[i] = [x * cos - y * sin + tx, x * sin + y * cos + ty];
        }
      }
      for (let i = 0; i < (s.p || []).length; i++) {
        const p = s.p[i], x = +p[0], y = +p[1] + oy;
        p[0] = x * cos - y * sin + tx; p[1] = x * sin + y * cos + ty;
        const iv = rv(+p[3] || 0, +p[4] || 0); p[3] = iv[0]; p[4] = iv[1];
        const ov = rv(+p[5] || 0, +p[6] || 0); p[5] = ov[0]; p[6] = ov[1];
      }
      if (info.mark) s._glyph = info.mark;
    }
    return shapes;
  }
  async function textToGlyphOutlines() {
    if (typeof cur === 'undefined' || typeof frames === 'undefined') return false;
    const fr = frames[cur.f]; if (!fr || !Array.isArray(fr.txt)) { flashMsg('No text object selected'); return false; }
    const t = fr.txt.find(x => x && x.id === window.__selTextId);
    if (!t) { flashMsg('Select a text object first'); return false; }
    if (typeof pre === 'function' && pre()) return false;
    if (typeof isRig === 'function' && isRig(cur.l)) { flashMsg('Select a raster/vector layer'); return false; }
    if (!_glyphFont) { flashMsg('Load a font file (.ttf/.otf/.woff) first (Glyph outlines button)'); const inp = document.getElementById('fontFile'); if (inp) inp.click(); return false; }
    try {
      const fs = Math.max(8, Math.min(300, +t.size || 48));
      const lh = (+t.lineHeight || 1.2) * fs;
      const spacing = (typeof avaTextSpacing === 'function') ? avaTextSpacing(t) : 0;
      const kind = (typeof avaTextPathKind === 'function') ? avaTextPathKind(t) : '';
      const content = (typeof avaTextResolve === 'function') ? avaTextResolve(t, cur.f, cur.f) : String(t.text || '');
      const lines = content.split(/\n/);
      const allShapes = [];
      const strokeCol = t.outline ? (t.stroke || '#000') : (t.color || '#16202b');
      const strokeW = t.outline ? Math.max(1, fs * 0.06) : 1;
      const advW = (s) => _glyphFont.getAdvanceWidth(s || '', fs);
      const glyphShapesFor = (pathObj) => _groupGlyphContours(glyphPathToShapes(pathObj, { color: strokeCol, fill: t.color || '#16202b', strokeW: strokeW }));
      for (let li = 0; li < lines.length; li++) {
        const line = lines[li]; if (!line) continue;
        const y = (+t.y || 0) + li * lh + fs; // opentype uses baseline y
        const total = advW(line) + spacing * Math.max(0, line.length - 1);
        let x = +t.x || 0;
        if (t.align === 'center') x -= total / 2; else if (t.align === 'right') x -= total;
        if (kind && typeof avaTextPathPoint === 'function') {
          let prefix = '';
          for (let i = 0; i < line.length; i++) {
            const ch = line[i], prevW = advW(prefix), adv = advW(prefix + ch) - prevW;
            if (ch.trim()) {
              const center = prevW + spacing * i + adv / 2 - total / 2;
              const pt = avaTextPathPoint(kind, t, center, total, li);
              const shapes = glyphShapesFor(_glyphFont.getPath(ch, 0, 0, fs));
              _glyphTransformShapes(shapes, { tx: pt.x, ty: pt.y, rot: pt.rot, oy: fs * 0.32, mark: kind });
              allShapes.push(...shapes);
            }
            prefix += ch;
          }
        } else if (Math.abs(spacing) > 0.001) {
          let prefix = '', cx = x;
          for (let i = 0; i < line.length; i++) {
            const ch = line[i], prevW = advW(prefix), adv = advW(prefix + ch) - prevW;
            if (ch.trim()) {
              const shapes = glyphShapesFor(_glyphFont.getPath(ch, cx, y, fs));
              allShapes.push(...shapes);
            }
            cx += adv + spacing; prefix += ch;
          }
        } else {
          const pathObj = _glyphFont.getPath(line, x, y, fs);
          allShapes.push(...glyphShapesFor(pathObj));
        }
      }
      if (!allShapes.length) { flashMsg('No glyph outlines produced (check font/text)'); return false; }
      if (!fr.v) fr.v = {};
      if (!Array.isArray(fr.v[cur.l])) fr.v[cur.l] = [];
      if (typeof vecPush === 'function') vecPush();
      allShapes.forEach(s => fr.v[cur.l].push(s));
      const idx = fr.txt.findIndex(o => o && o.id === t.id);
      if (idx >= 0) fr.txt.splice(idx, 1);
      window.__selTextId = null;
      if (typeof markThumb === 'function') markThumb(cur.f);
      if (typeof save === 'function') save();
      if (typeof sync === 'function') sync();
      if (typeof render === 'function') render();
      const holes = allShapes.reduce((n, s) => n + ((s.holes && s.holes.length) || 0), 0);
      flashMsg('Text converted to ' + allShapes.length + ' glyph outline shape(s)' + (holes ? ' with ' + holes + ' true hole(s)' : '') + ' using ' + (_glyphFontName || 'font'));
      return true;
    } catch (e) {
      console.error(e);
      flashMsg('Glyph outline conversion failed: ' + (e && e.message ? e.message : e));
      return false;
    }
  }
  window.__textToGlyphOutlines = textToGlyphOutlines;
  window.__loadGlyphFontFromFile = loadGlyphFontFromFile;
  window.__glyphFontName = () => _glyphFontName;
  /* ------------------------------ SVG export ------------------------------ */
  function textObjectToSVG(t, opts) {
    opts = opts || {};
    const fi = (opts.fi != null) ? +opts.fi : ((typeof cur !== 'undefined' && cur && typeof cur.f === 'number') ? cur.f : 0);
    const tf = (opts.tf != null) ? +opts.tf : fi;
    const content = (typeof avaTextResolve === 'function') ? avaTextResolve(t, fi, tf) : String((t && t.text) || '');
    const lines = content.split(/\n/);
    const fs = Math.max(8, Math.min(300, +(t.size || 48)));
    const lh = (+t.lineHeight || 1.2) * fs;
    const spacing = (typeof avaTextSpacing === 'function') ? avaTextSpacing(t) : 0;
    const kind = (typeof avaTextPathKind === 'function') ? avaTextPathKind(t) : '';
    const tx = (+t.x || 0), ty = (+t.y || 0), op = (t.opacity == null ? 1 : +t.opacity);
    const fmt = SH.fmt;
    const esc = SH.escapeXml;
    const font = esc(t.font || 'Impact, Arial Black, sans-serif');
    const fill = esc(t.color || '#16202b');
    const stroke = t.outline ? ' stroke="' + esc(t.stroke || '#000') + '" stroke-width="' + fmt(Math.max(1, fs * 0.08)) + '" paint-order="stroke fill"' : '';
    const TA = (typeof window !== 'undefined') ? window.AvaTextAnim : null;
    const anim = (TA && typeof TA.animSettings === 'function') ? TA.animSettings(t) : { mode: '' };
    const animOn = !!anim.mode;
    const totalChars = lines.reduce(function (n, ln) { return n + ln.length + 1; }, 0);
    const stateFor = function (g) {
      if (!animOn || !TA || typeof TA.charState !== 'function') return null;
      try { return TA.charState(t, tf, g, totalChars); } catch (_) { return null; }
    };
    const charAttrs = function (r) {
      let a = ' transform="translate(' + fmt(r.x) + ' ' + fmt(r.y) + ')' + (Math.abs(r.rot) > 1e-4 ? ' rotate(' + fmt(r.rot * 180 / Math.PI) + ')' : '') + (Math.abs((r.scale || 1) - 1) > 1e-4 ? ' scale(' + fmt(r.scale) + ')' : '') + '"';
      const ao = Math.max(0, Math.min(1, r.alpha));
      if (ao < 0.9999) a += ' opacity="' + fmt(ao) + '"';
      return a;
    };
    const attrs = ' font-family="' + font + '" font-size="' + fmt(fs) + '" fill="' + fill + '"';
    if (kind && typeof avaTextCharLayout === 'function') {
      let inner = '', gi = 0;
      for (let li = 0; li < lines.length; li++) {
        const lay = avaTextCharLayout(t, lines[li], li);
        for (let ci = 0; ci < lay.chars.length; ci++) {
          const ch = lay.chars[ci], g = gi++;
          if (!ch.ch || !ch.ch.trim()) continue;
          const st = stateFor(g);
          if (st && (!st.visible || st.alpha <= 0.001)) continue;
          const r = st ? { x: ch.x + (st.dx || 0), y: ch.y + (st.dy || 0), rot: ch.rot + (st.rot || 0), scale: st.scale || 1, alpha: op * st.alpha } : { x: ch.x, y: ch.y, rot: ch.rot, scale: 1, alpha: op };
          if (r.alpha <= 0.001) continue;
          inner += '<text x="0" y="0"' + charAttrs(r) + attrs + ' text-anchor="middle" dominant-baseline="central"' + stroke + '>' + esc(ch.ch) + '</text>';
        }
        gi++;
      }
      return '<g data-text-object="1" data-text-path="' + esc(kind) + '"' + (animOn ? ' data-text-char-mode="' + esc(anim.mode) + '"' : '') + (t.dynamic ? ' data-text-dynamic="1"' : '') + '>' + inner + '</g>';
    }
    if (animOn && typeof avaTextCharLayout === 'function') {
      let inner = '', gi = 0;
      const al = t.align || 'left';
      for (let li = 0; li < lines.length; li++) {
        const lay = avaTextCharLayout(t, lines[li], li);
        const sx = al === 'center' ? tx - lay.total / 2 : (al === 'right' ? tx - lay.total : tx);
        const cy = ty + li * lh + fs * 0.5;
        for (let ci = 0; ci < lay.chars.length; ci++) {
          const ch = lay.chars[ci], g = gi++;
          if (!ch.ch || !ch.ch.trim()) continue;
          const st = stateFor(g);
          if (st && (!st.visible || st.alpha <= 0.001)) continue;
          const r = st ? { x: sx + ch.cx + lay.total / 2 + (st.dx || 0), y: cy + (st.dy || 0), rot: st.rot || 0, scale: st.scale || 1, alpha: op * st.alpha } : { x: sx + ch.cx + lay.total / 2, y: cy, rot: 0, scale: 1, alpha: op };
          if (r.alpha <= 0.001) continue;
          inner += '<text x="0" y="0"' + charAttrs(r) + attrs + ' text-anchor="middle" dominant-baseline="central"' + stroke + '>' + esc(ch.ch) + '</text>';
        }
        gi++;
      }
      return '<g data-text-object="1" data-text-char-mode="' + esc(anim.mode) + '"' + (t.dynamic ? ' data-text-dynamic="1"' : '') + '>' + inner + '</g>';
    }
    const anchor = t.align === 'center' ? 'middle' : (t.align === 'right' ? 'end' : 'start');
    const spans = lines.map((ln, i) => '<tspan x="' + fmt(tx) + '" y="' + fmt(ty + fs + i * lh) + '">' + esc(ln) + '</tspan>').join('');
    return '<text data-text-object="1" data-text-baseline="top"' + (t.dynamic ? ' data-text-dynamic="1"' : '') + attrs + ' text-anchor="' + anchor + '"' + (Math.abs(spacing) > 0.001 ? ' letter-spacing="' + fmt(spacing) + '"' : '') + (op < 1 ? ' opacity="' + fmt(op) + '"' : '') + stroke + '>' + spans + '</text>';
  }
  window.__textObjectToSVG = textObjectToSVG;
  function _svgOptimizeRequested(opts) {
    if (opts && opts.optimize != null) return !!opts.optimize;
    try { const el = $('vsSvgOpt'); return !!(el && el.checked); } catch (_) { return false; }
  }
  function _svgMaybeOptimize(svg, opts) {
    if (!_svgOptimizeRequested(opts)) return svg;
    let prec = (opts && opts.optimizePrecision != null) ? +opts.optimizePrecision : null;
    if (prec == null) {
      try { const pe = $('vsSvgPrec'); prec = (pe && pe.value !== '') ? +pe.value : 2; } catch (_) { prec = 2; }
    }
    if (!Number.isFinite(prec)) prec = 2;
    return SH.optimizeSVG(svg, { precision: Math.max(0, Math.min(8, prec)) });
  }
  function exportFrameSVG(fi, opts) {
    opts = opts || {};
    if (typeof frames === 'undefined' || !frames || !frames.length) return '';
    const R = (typeof window !== 'undefined') ? window.AvaRender : null;
    const _smp = R && R.resolveSample ? R.resolveSample(frames, (opts.tFloat != null) ? { tFloat: opts.tFloat } : { frame: fi }) : { index: Math.max(0, Math.min(frames.length - 1, fi | 0)), tFloat: fi };
    fi = _smp.index;
    if (!frames[fi]) return '';
    const tf = +_smp.tFloat;
    const fr = frames[fi];
    const alpha = !!opts.alpha;
    const scene = (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : {};
    const tl = scene.layerTimeline || {};
    const lm = (typeof LM !== 'undefined' && scene.LM === LM) ? LM : (scene.LM || (typeof LM !== 'undefined' ? LM : []));
    const Wc = (typeof W !== 'undefined' && +W) ? +W : 960;
    const Hc = (typeof H !== 'undefined' && +H) ? +H : 540;
    const bgCol = (typeof bg !== 'undefined') ? bg : '#ffffff';
    const _svCam = (Array.isArray(scene.cameraTimeline) && scene.cameraTimeline.length) ? scene.cameraTimeline : ((scene.cam && scene.cam.length) ? scene.cam : (typeof CAM !== 'undefined' ? CAM : []));
    const cam = opts.cam !== undefined ? opts.cam : ((R && R.cameraAt) ? R.cameraAt(scene, tf, { cameras: _svCam }) : ((typeof camAt === 'function') ? camAt(tf, _svCam) : null));
    const _anySolo = lm.some(function (m) { return m && m.solo; });
    const _groupHidden = function (idx, depth) {
      if (depth > 8) return false;
      const mm = lm[idx]; if (!mm || mm.group == null) return false;
      const gf = lm[mm.group]; if (!gf || gf.type !== 'folder') return false;
      if (!gf.v) return true;
      return _groupHidden(mm.group, depth + 1);
    };
    const _soloVisible = function (idx, depth) {
      if (depth > 8) return false;
      const mm = lm[idx]; if (!mm) return false;
      if (mm.solo) return true;
      if (mm.group == null) return false;
      return _soloVisible(mm.group, depth + 1);
    };
    const defs = [];
    let gid = 0;
    function registerGradient(fill) {
      const id = 'fbgrad' + (++gid);
      defs.push(SH.gradientToSVG(fill, id));
      return id;
    }
    const out = [];
    const _excludeLayers = (opts.excludeLayers && opts.excludeLayers.length) ? new Set(Array.from(opts.excludeLayers).map(Number)) : null;
    const _onlyLayers = (opts.onlyLayers && opts.onlyLayers.length) ? new Set(Array.from(opts.onlyLayers).map(Number)) : null;
    if (!alpha && !opts.skipBackground && bgCol && bgCol !== 'transparent') out.push('<rect width="' + Wc + '" height="' + Hc + '" fill="' + SH.escapeXml(bgCol) + '"/>');
    const layers = [];
    if (!opts.skipLayers) {
      const _zAtS = (i) => {
        const mm = lm[i];
        let z = (mm && mm.zPos != null && Number.isFinite(+mm.zPos)) ? +mm.zPos : 0;
        try {
          const sp = (R && R.layerSample) ? R.layerSample(scene, i, tf) : ((window.AvaTimeline && window.AvaTimeline.sampleLayer) ? window.AvaTimeline.sampleLayer(tl, i, tf) : null);
          if (sp && sp.props && sp.props.zPos != null && Number.isFinite(+sp.props.zPos)) z = +sp.props.zPos;
        } catch (_) {}
        return z;
      };
      const _zValsS = lm.map((_, i) => _zAtS(i));
      const _orderS = (_zValsS.some(z => Math.abs(z) > 1e-9) && R && R.sortLayersByZ) ? R.sortLayersByZ(lm, _zValsS) : lm.map((_, i) => i);
      for (let _oi = 0; _oi < _orderS.length; _oi++) {
      const i = _orderS[_oi];
      const m = lm[i];
      if (!m || !m.v || m.type === 'folder' || m.maskRole || m.guide) continue;
      if (_excludeLayers && _excludeLayers.has(i)) continue;
      if (_onlyLayers && !_onlyLayers.has(i)) continue;
      if (_anySolo && !_soloVisible(i, 0)) continue;
      if (_groupHidden(i, 0)) continue;
      let sample = null;
      try { sample = (R && R.layerSample) ? R.layerSample(scene, i, tf) : ((window.AvaTimeline && window.AvaTimeline.sampleLayer) ? window.AvaTimeline.sampleLayer(tl, i, tf) : null); } catch (e) {}
      const q = (m.s && m.sc) ? m.sc : (fr.c && fr.c[i]);
      let mat = null;
      if (m.type !== 'rig' && sample && window.AvaTimeline && window.AvaTimeline.hasTransformProps(sample.props)) {
        mat = window.AvaTimeline.propsToMatrix(sample.props);
      } else if (q && q._t) {
        mat = q._t;
      }
      const alphaMul = (sample && sample.props && typeof sample.props.opacity === 'number') ? sample.props.opacity : 1;
      const layerA = SH.clamp01((m.o == null ? 1 : +m.o) * alphaMul);
      let off = [0, 0];
      try { if (typeof window.__upgradeParentOffset === 'function') off = window.__upgradeParentOffset(i, fr, m) || [0, 0]; } catch (e) {}
      if (cam) {
        const depth = (m.depth == null ? 1 : +m.depth);
        off = [off[0] + ((+cam.x || Wc / 2) - Wc / 2) * (1 - depth), off[1] + ((+cam.y || Hc / 2) - Hc / 2) * (1 - depth)];
      }
      let inner = '';
      if ((m.type==='rig'||m.type==='bone')) {
        const pose = (fr.rig && fr.rig[i]) || m.rig;
        if (pose && typeof window.rigPoseToSVG === 'function') {
          let _rigMain = window.rigPoseToSVG(pose, {});
          let _rigSmear = '', _rigFx = null;
          if (window.AvaRigSVG) {
            try {
              const _prev = (typeof rigPoseFor === 'function' && fi > 0) ? rigPoseFor(fi - 1, i) : null;
              const _trails = window.AvaRigSVG.smearTrails(pose, _prev, {
                stretch: (typeof stretchedJoints === 'function') ? stretchedJoints : null,
                autoSmear: (typeof GF !== 'undefined') ? GF.autoSmear : true,
                enabled: !((typeof playing !== 'undefined' && playing) || (typeof busy !== 'undefined' && busy)),
                limB: (m.velblur ? Math.max(0, +m.vblur || 0) : 0),
                limbOnly: !!m.velblurLimbs,
                width: pose.width || 6,
                color: pose.stroke || '#16202b'
              });
              _rigSmear = window.AvaRigSVG.trailsToSVG(_trails);
              _rigFx = window.AvaRigSVG.buildRigLayerFilter(m, 'rigfx' + (++gid));
              if (_rigFx && _rigFx.xml) defs.push(_rigFx.xml);
            } catch (e) {}
          }
          if (_rigSmear) inner += _rigSmear;
          if (_rigFx && _rigFx.hasFilter) {
            inner += '<g data-rig-fx="' + SH.escapeXml((_rigFx.supported || []).join(',')) + '"' +
              ((_rigFx.unsupported && _rigFx.unsupported.length) ? ' data-rig-fx-unsupported="' + SH.escapeXml(_rigFx.unsupported.join(',')) + '"' : '') +
              ' filter="url(#' + _rigFx.id + ')">' + _rigMain + '</g>';
          } else {
            inner += _rigMain;
          }
          if (pose.prop && typeof drawRigProp === 'function' && typeof mk === 'function') {
            const pc = mk(), px = pc.getContext('2d');
            try { drawRigProp(px, pose); inner += '<image data-rig-prop="1" href="' + pc.toDataURL('image/png') + '" x="0" y="0" width="' + Wc + '" height="' + Hc + '"/>'; } catch (e) {}
          }
        } else if (pose && typeof drawRig === 'function' && typeof mk === 'function') {
          const c = mk(), x = c.getContext('2d');
          drawRig(x, pose, {});
          if (typeof drawRigProp === 'function') drawRigProp(x, pose);
          inner += '<image href="' + c.toDataURL('image/png') + '" x="0" y="0" width="' + Wc + '" height="' + Hc + '"/>';
        }
      } else {
        if (q && q.toDataURL) {
          inner += '<image href="' + q.toDataURL('image/png') + '" x="0" y="0" width="' + Wc + '" height="' + Hc + '" preserveAspectRatio="none"/>';
        }
        const list = fr.v && fr.v[i];
        if (list && list.length) {
          for (let k = 0; k < list.length; k++) inner += SH.shapeToSVG(list[k], { registerGradient: registerGradient });
        }
      }
      if (!inner) continue;
      let _fxAttr = '';
      let _fxInfo = null, _fxStack = [];
      try {
        _fxStack = (typeof window.__layerFxStackGet === 'function') ? (window.__layerFxStackGet(m) || []) : (Array.isArray(m.fxStack) ? m.fxStack : []);
        if (_fxStack.length && sample && sample.props && window.AvaTimeline && window.AvaTimeline.fxPropsMatchStack && window.AvaTimeline.applyFxPropsToStack && window.AvaTimeline.fxPropsMatchStack(_fxStack, sample.props)) {
          _fxStack = window.AvaTimeline.applyFxPropsToStack(_fxStack, sample.props);
        }
        _fxStack = Array.isArray(_fxStack) ? _fxStack.filter(function (it) { return it && it.on !== false; }) : [];
        if (_fxStack.length && window.AvaFxParity && window.AvaFxParity.buildLayerFilter) {
          _fxInfo = window.AvaFxParity.buildLayerFilter(_fxStack, 'lxfx' + (++gid));
        }
      } catch (e) { _fxInfo = null; _fxStack = []; }
      if (_fxInfo && (_fxInfo.hasFilter || (_fxInfo.unsupported && _fxInfo.unsupported.length) || (_fxInfo.supported && _fxInfo.supported.length))) {
        const _uns = _fxInfo.unsupported || [];
        let _didRaster = false;
        if (_uns.length && q && typeof q.toDataURL === 'function' && typeof window.__fxStackApplyToCanvas === 'function') {
          try {
            const _rc = document.createElement('canvas'); _rc.width = Wc; _rc.height = Hc;
            const _rx = _rc.getContext('2d'); _rx.drawImage(q, 0, 0, Wc, Hc);
            const _applied = window.__fxStackApplyToCanvas(m, _rc, _fxStack);
            const _href = (_applied && typeof _applied.toDataURL === 'function') ? _applied.toDataURL('image/png') : _rc.toDataURL('image/png');
            inner = '<image data-fx-raster="1" href="' + _href + '" x="0" y="0" width="' + Wc + '" height="' + Hc + '" preserveAspectRatio="none"/>';
            _fxAttr = ' data-fx-raster-stack="' + SH.escapeXml((_fxInfo.stack || []).map(function (x) { return x.type; }).join(',')) + '" data-fx-svg-unsupported="' + SH.escapeXml(_uns.join(',')) + '"';
            _didRaster = true;
          } catch (e) { _didRaster = false; }
        }
        if (!_didRaster) {
          if (_fxInfo.hasFilter && _fxInfo.xml) { defs.push(_fxInfo.xml); _fxAttr += ' filter="url(#' + _fxInfo.id + ')"'; }
          _fxAttr += ' data-fx-svg="' + SH.escapeXml((_fxInfo.supported || []).join(',')) + '"';
          if (_uns.length) _fxAttr += ' data-fx-raster="1" data-fx-raster-fallback="partial" data-fx-svg-unsupported="' + SH.escapeXml(_uns.join(',')) + '"';
        }
      }
      const t = mat ? 'matrix(' + SH.fmt(mat[0]) + ' ' + SH.fmt(mat[1]) + ' ' + SH.fmt(mat[2]) + ' ' + SH.fmt(mat[3]) + ' ' + SH.fmt(mat[4] + (off[0] || 0)) + ' ' + SH.fmt(mat[5] + (off[1] || 0)) + ')' : ((off[0] || off[1]) ? 'translate(' + SH.fmt(off[0]) + ' ' + SH.fmt(off[1]) + ')' : '');
      const ex = [];
      if (t) ex.push('transform="' + t + '"');
      if (layerA < 1) ex.push('opacity="' + SH.fmt(layerA) + '"');
      if (m.blend && m.blend !== 'source-over') ex.push('style="mix-blend-mode:' + SH.escapeXml(m.blend === 'lighter' ? 'plus-lighter' : m.blend) + '"');
      if (_fxAttr) ex.push(_fxAttr.trim());
      layers.push('<g data-layer="' + SH.escapeXml(m.n || ('Layer ' + (i + 1))) + '"' + (ex.length ? ' ' + ex.join(' ') : '') + '>' + inner + '</g>');
      }
    }
    // Text objects (editable text objects rendered as SVG text; dynamic/spacing/path aware + embedded font CSS)
    if (!opts.skipText && Array.isArray(fr.txt) && fr.txt.length) {
      const tparts = [], usedFonts = {};
      for (let ti = 0; ti < fr.txt.length; ti++) {
        const t = fr.txt[ti]; if (!t || t.hidden) continue;
        if (t.layer != null && _excludeLayers && _excludeLayers.has(t.layer)) continue;
        if (t.layer != null && lm[t.layer] && (!lm[t.layer].v || lm[t.layer].type === 'folder')) continue;
        tparts.push(textObjectToSVG(t, { fi: fi, tf: tf }));
        if (t.font) usedFonts[t.font] = 1;
      }
      if (tparts.length) layers.push('<g id="text-objects">' + tparts.join('') + '</g>');
      const seenCss = {};
      for (const f in usedFonts) {
        if (seenCss[f]) continue; seenCss[f] = 1;
        const css = (typeof window.__embeddedFontCss === 'function') ? window.__embeddedFontCss(f) : '';
        if (css) defs.push('<style>' + css + '</style>');
      }
    }
    const _cam3d = !!(cam && R && R.cameraIs3D && R.cameraIs3D(cam));
    const camActive = cam && (_cam3d || Math.abs((+cam.z || 1) - 1) > 1e-6 || Math.abs((+cam.x || 0) - Wc / 2) > 1e-6 || Math.abs((+cam.y || 0) - Hc / 2) > 1e-6 || Math.abs(+cam.a || 0) > 1e-6);
    let _cam3dMat = '';
    if (_cam3d && R && R.cameraPlaneAffine) {
      const _af = R.cameraPlaneAffine(cam, Wc, Hc);
      _cam3dMat = 'matrix(' + SH.fmt(_af.a) + ' ' + SH.fmt(_af.b) + ' ' + SH.fmt(_af.c) + ' ' + SH.fmt(_af.d) + ' ' + SH.fmt(_af.e) + ' ' + SH.fmt(_af.f) + ') ';
    }
    const camT = camActive ? ' transform="' + _cam3dMat + 'translate(' + SH.fmt(Wc / 2) + ' ' + SH.fmt(Hc / 2) + ') rotate(' + SH.fmt(cam.a || 0) + ') scale(' + SH.fmt(cam.z || 1) + ') translate(' + SH.fmt(-cam.x) + ' ' + SH.fmt(-cam.y) + ')"' : '';
    const cam3dAttr = _cam3d ? ' data-camera-3d="' + SH.fmt(+cam.rx || 0) + ',' + SH.fmt(+cam.ry || 0) + ',' + SH.fmt(cam.persp == null ? 800 : +cam.persp) + '"' : '';
    out.push('<g id="camera"' + cam3dAttr + camT + '>' + layers.join('') + '</g>');

    /* Captions and flash frames are post-camera overlays; embed as one transparent PNG when active. */
    const caps = Array.isArray(scene.caps) ? scene.caps : ((typeof CAPS !== 'undefined') ? CAPS : []);
    const flashes = Array.isArray(scene.flashes) ? scene.flashes : ((typeof FLASHES !== 'undefined') ? FLASHES : []);
    const hasCap = Array.isArray(caps) && caps.some(function (k) { return k && tf >= k.a && tf < k.b + 1; });
    const hasFlash = Array.isArray(flashes) && flashes.some(function (f) {
      if (!f) return false;
      const xf = +f.f;
      if (!Number.isFinite(xf)) return false;
      if (Math.abs(xf - tf) < 0.0001) return true;
      return tf >= xf && tf < xf + 0.999999 && Math.floor(tf) === Math.floor(xf);
    });
    if (!opts.skipOverlays && (hasCap || hasFlash)) {
      if (typeof mk === 'function') {
        const oc = mk(), ox = oc.getContext('2d');
        try { if (hasCap && typeof capDraw === 'function') capDraw(ox, caps, tf); } catch (e) {}
        try { if (hasFlash && typeof drawFlash === 'function') drawFlash(ox, tf, flashes); } catch (e) {}
        out.push('<image id="overlay" href="' + oc.toDataURL('image/png') + '" x="0" y="0" width="' + Wc + '" height="' + Hc + '"/>');
      }
    }
    if (R && R.noteRender) R.noteRender('svg-frame', {
      tFloat: tf, frameIndex: fi, scene: scene.n || null,
      camera: cam ? { x: +cam.x, y: +cam.y, z: +cam.z, a: +cam.a || 0 } : null,
      alpha: alpha, source: _smp.source || 'frame'
    });
    const svgRaw = '<svg xmlns="http://www.w3.org/2000/svg" width="' + Wc + '" height="' + Hc + '" viewBox="0 0 ' + Wc + ' ' + Hc + '" data-render-contract="' + (R ? R.CONTRACT : 'legacy') + '" data-tfloat="' + tf + '" data-frame-index="' + fi + '">' +
      (defs.length ? '<defs>' + defs.join('') + '</defs>' : '') + out.join('') + '</svg>';
    return _svgMaybeOptimize(svgRaw, opts);
  }
  window.__exportFrameSVG = exportFrameSVG;

  function exportSVGSequence() {
    if (typeof busy !== 'undefined' && busy) return;
    if (typeof playing !== 'undefined' && playing && typeof stop === 'function') stop();
    if (typeof commit === 'function') commit();
    if (typeof LO !== 'function' || typeof HI !== 'function') return;
    const a = LO(), b = HI();
    const files = [];
    const pad = Math.max(3, String(b + 1).length);
    for (let fi = a; fi <= b; fi++) {
      if (!frames[fi]) continue;
      const svg = exportFrameSVG(fi);
      files.push({ name: 'frame_' + String(fi + 1).padStart(pad, '0') + '.svg', data: new TextEncoder().encode(svg) });
    }
    if (!files.length) { flashMsg('No frames to export'); return; }
    const zip = (typeof makeZip === 'function') ? makeZip(files) : null;
    if (!zip) { flashMsg('ZIP writer unavailable'); return; }
    const div = document.createElement('div');
    div.textContent = 'SVG sequence ZIP ready (' + files.length + ' frames).';
    if (typeof show === 'function') show(div, 'SVG sequence exported (' + files.length + ' frames, vector paths preserved).', { b: zip, n: 'svg-seq-' + ((typeof si !== 'undefined' ? si : 0) + 1) + '.zip' });
    flashMsg('SVG sequence exported (' + files.length + ' frames)');
  }
  window.__exportSVGSequence = exportSVGSequence;

  function _svgNamespaceIds(svg, prefix) {
    if (!svg) return svg;
    const ids = Object.create(null);
    let out = String(svg).replace(/\bid="([^"]+)"/g, function (m, id) { ids[id] = 1; return 'id="' + prefix + id + '"'; });
    out = out.replace(/url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g, function (m, q, id) {
      return ids[id] ? 'url(#' + prefix + id + ')' : m;
    });
    out = out.replace(/\b(xlink:href|href)="#([^"]+)"/g, function (m, attr, id) {
      return ids[id] ? (attr + '="#' + prefix + id + '"') : m;
    });
    return out;
  }
  function _svgStripDefs(svg, defsOut) {
    return String(svg).replace(/<defs>([\s\S]*?)<\/defs>/i, function (m, inner) {
      if (defsOut && inner) defsOut.push(inner);
      return '';
    });
  }
  function exportAnimatedSVG() {
    if (typeof busy !== 'undefined' && busy) return;
    if (typeof playing !== 'undefined' && playing && typeof stop === 'function') stop();
    if (typeof commit === 'function') commit();
    if (typeof LO !== 'function' || typeof HI !== 'function') return;
    const a = LO(), b = HI();
    const scene = (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : {};
    const fps = Math.max(1, (SC && SC[si] && +SC[si].fps) || +((typeof $ === 'function' && $('fps') && $('fps').value) || 12) || 12);
    const Wc = (typeof W !== 'undefined') ? W : 960;
    const Hc = (typeof H !== 'undefined') ? H : 540;
    const bgc = (SC && SC[si] && SC[si].bg) ? SC[si].bg : ((typeof bg !== 'undefined' && bg) ? bg : '#ffffff');
    const frameIdx = [];
    const holds = [];
    const starts = [];
    let total = 0;
    for (let fi = a; fi <= b; fi++) {
      if (!frames[fi]) continue;
      const hold = Math.max(1, +((frames[fi] && frames[fi].h) || 1));
      frameIdx.push(fi); holds.push(hold); starts.push(total); total += hold;
    }
    if (!frameIdx.length) { flashMsg('No frames to export'); return; }
    total = Math.max(1, total);
    const dur = total / fps;
    // Sample timeline time at a frame number (fills across held frames linearly).
    function timeNormAtFrame(f) {
      f = Math.max(a, Math.min(b, +f));
      let idx = 0;
      for (let k = 0; k < frameIdx.length; k++) if (frameIdx[k] <= f) idx = k;
      const frac = Math.max(0, Math.min(1, f - frameIdx[idx]));
      const t = starts[idx] + frac * Math.min(holds[idx], idx + 1 < frameIdx.length ? (frameIdx[idx + 1] - frameIdx[idx]) : 1);
      return Math.max(0, Math.min(1, t / total));
    }
    const R = (typeof window !== 'undefined') ? window.AvaRender : null;
    const camOpts = (Array.isArray(scene.cameraTimeline) && scene.cameraTimeline.length) ? scene.cameraTimeline : ((scene.cam && scene.cam.length) ? scene.cam : (typeof CAM !== 'undefined' ? CAM : []));
    function camAtFrame(fi) {
      try { return (R && R.cameraAt) ? R.cameraAt(scene, fi, { cameras: camOpts }) : ((typeof camAt === 'function') ? camAt(fi, camOpts) : null); } catch (_) { return null; }
    }
    function camKey(c) { return c ? [Math.round((+c.x || 0) * 1000) / 1000, Math.round((+c.y || 0) * 1000) / 1000, Math.round((+c.z || 1) * 1000) / 1000, Math.round((+c.a || 0) * 1000) / 1000, Math.round((+c.rx || 0) * 1000) / 1000, Math.round((+c.ry || 0) * 1000) / 1000, Math.round((c.persp == null ? 800 : +c.persp) * 1000) / 1000].join(',') : 'none'; }
    let camConstant = true;
    const c0 = camAtFrame(frameIdx[0]);
    for (let k = 1; k < frameIdx.length; k++) {
      if (camKey(camAtFrame(frameIdx[k])) !== camKey(c0)) { camConstant = false; break; }
    }
    const lm = (typeof LM !== 'undefined' && scene.LM === LM) ? LM : (scene.LM || (typeof LM !== 'undefined' ? LM : []));
    const tl = scene.layerTimeline || {};
    const anySolo = lm.some(function (m) { return m && m.solo; });
    function groupHidden(idx, depth) {
      if (depth > 8) return false;
      const mm = lm[idx]; if (!mm || mm.group == null) return false;
      const gf = lm[mm.group]; if (!gf || gf.type !== 'folder') return false;
      if (!gf.v) return true;
      return groupHidden(mm.group, depth + 1);
    }
    function soloVisible(idx, depth) {
      if (depth > 8) return false;
      const mm = lm[idx]; if (!mm) return false;
      if (mm.solo) return true;
      if (mm.group == null) return false;
      return soloVisible(mm.group, depth + 1);
    }
    function visibleLayerIdx(i) {
      const m = lm[i];
      if (!m || !m.v || m.type === 'folder' || m.maskRole || m.guide) return false;
      if (anySolo && !soloVisible(i, 0)) return false;
      if (groupHidden(i, 0)) return false;
      return true;
    }
    function layerOffsetAt(i, fi) {
      const m = lm[i];
      let off = [0, 0];
      try { if (typeof window.__upgradeParentOffset === 'function') off = window.__upgradeParentOffset(i, frames[fi], m) || [0, 0]; } catch (_) {}
      const cam = camAtFrame(fi);
      if (cam) {
        const depth = (m.depth == null ? 1 : +m.depth);
        off = [off[0] + ((+cam.x || Wc / 2) - Wc / 2) * (1 - depth), off[1] + ((+cam.y || Hc / 2) - Hc / 2) * (1 - depth)];
      }
      return off;
    }
    // Find keyed vector layers with stable geometry across the exported range.
    const tweenLayers = [];
    if (camConstant) {
      const textLayers = {};
      for (let k = 0; k < frameIdx.length; k++) {
        const txt = frames[frameIdx[k]] && frames[frameIdx[k]].txt;
        if (Array.isArray(txt)) for (let ti = 0; ti < txt.length; ti++) {
          const t = txt[ti]; if (t && !t.hidden && t.layer != null) textLayers[t.layer] = 1;
        }
      }
      for (let i = 0; i < lm.length; i++) {
        if (!visibleLayerIdx(i)) continue;
        const m = lm[i];
        if (m.type === 'rig' || m.type === 'bone') continue;
        if (textLayers[i]) continue;
        const tr = tl[i] || tl[String(i)];
        if (!tr || !Array.isArray(tr.keyframes) || !tr.keyframes.length) continue;
        let firstJson = null, ok = true;
        for (let k = 0; k < frameIdx.length; k++) {
          const list = frames[frameIdx[k]].v && frames[frameIdx[k]].v[i];
          if (!Array.isArray(list) || !list.length) { ok = false; break; }
          let js = '';
          try { js = JSON.stringify(list); } catch (_) { ok = false; break; }
          if (firstJson == null) firstJson = js;
          else if (js !== firstJson) { ok = false; break; }
        }
        if (!ok) continue;
        const off0 = layerOffsetAt(i, frameIdx[0]);
        let offOk = true;
        for (let k = 1; k < frameIdx.length; k++) {
          const ok2 = layerOffsetAt(i, frameIdx[k]);
          if (Math.abs(ok2[0] - off0[0]) > 1e-6 || Math.abs(ok2[1] - off0[1]) > 1e-6) { offOk = false; break; }
        }
        if (!offOk) continue;
        tweenLayers.push({ i: i, tr: tr, off: off0, shapes: frames[frameIdx[0]].v[i] });
      }
    }
    function emitAnimated(svgRaw) {
      const outSvg = _svgMaybeOptimize(svgRaw);
      try {
        window.__lastAnimatedSVG = outSvg;
        window.__lastAnimatedSVGFrames = { frames: frameIdx.length, tweenLayers: tweenLayers.length, fps: fps, duration: dur };
      } catch (_) {}
      const blob = new Blob([outSvg], { type: 'image/svg+xml' });
      const img = document.createElement('img');
      img.alt = 'Animated SVG preview';
      img.src = URL.createObjectURL(blob);
      const modeDesc = tweenLayers.length ? ('SMIL tweens for ' + tweenLayers.length + ' vector layer(s), frame-flip fallback for other content') : 'SMIL frame flipbook';
      if (typeof show === 'function') show(img, 'Animated SVG exported (' + modeDesc + ', selected range).', { b: blob, n: 'anim-' + ((typeof si !== 'undefined' ? si : 0) + 1) + '.svg' });
      flashMsg('Animated SVG exported (' + frameIdx.length + ' frames, ' + (tweenLayers.length ? 'SMIL tweens + fallback' : 'SMIL') + ')');
      return outSvg;
    }
    // No tweenable keyed vector layers (or camera animates): frame-flip slide show.
    if (!tweenLayers.length) {
      const defs = [];
      const groups = [];
      let acc = 0;
      for (let fi = a; fi <= b; fi++) {
        if (!frames[fi]) continue;
        const hold = Math.max(1, +((frames[fi] && frames[fi].h) || 1));
        const begin = acc / fps;
        const end = (acc + hold) / fps;
        const raw = exportFrameSVG(fi);
        const inner = _svgStripDefs(String(raw)
          .replace(/^<svg[^>]*>/i, '')
          .replace(/<\/svg>\s*$/i, ''), defs);
        const beginList = (fi === a ? ('0s;' + dur.toFixed(4) + 's') : begin.toFixed(4) + 's');
        groups.push(
          '<g opacity="0" data-frame="' + (fi + 1) + '">' +
          '<set attributeName="opacity" to="1" begin="' + beginList + '" end="' + (fi === b ? dur.toFixed(4) + 's' : end.toFixed(4) + 's') + '" />' +
          inner +
          '</g>'
        );
        acc += hold;
      }
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + Wc + '" height="' + Hc + '" viewBox="0 0 ' + Wc + ' ' + Hc + '" data-animated-svg="smil-flipbook" data-fps="' + fps + '" data-duration="' + dur.toFixed(4) + '">' +
        (defs.length ? '<defs>' + defs.join('') + '</defs>' : '') +
        '<rect width="100%" height="100%" fill="' + SH.escapeXml(bgc) + '"/>' +
        groups.join('') +
        '</svg>';
      return emitAnimated(svg);
    }
    // Hybrid: keyed vector layers become SMIL-transformed static vector groups; other content
    // stays a per-frame flipbook at the same z-order positions.
    const defs = [];
    let gid = 0;
    const durStr = dur.toFixed(4) + 's';
    const fmtN = function (n) { return SH.fmt(Number.isFinite(+n) ? +n : 0); };
    const fmtT = function (t) { return (Math.round(t * 10000) / 10000).toString(); };
    function animTransform(type, values, times) {
      return '<animateTransform attributeName="transform" type="' + type + '" dur="' + durStr + '" repeatCount="indefinite" calcMode="linear" keyTimes="' + times.map(fmtT).join(';') + '" values="' + values.join(';') + '"/>';
    }
    function animOpacity(values, times) {
      return '<animate attributeName="opacity" dur="' + durStr + '" repeatCount="indefinite" calcMode="linear" keyTimes="' + times.map(fmtT).join(';') + '" values="' + values.join(';') + '"/>';
    }
    function vary(vals) {
      if (!vals.length) return false;
      for (let k = 1; k < vals.length; k++) if (vals[k] !== vals[0]) return true;
      return false;
    }
    function flipbookFrames(getFrameMarkup, layerAttr) {
      const parts = [];
      let acc = 0;
      for (let k = 0; k < frameIdx.length; k++) {
        const fi = frameIdx[k];
        const hold = holds[k];
        const begin = acc / fps;
        const end = (acc + hold) / fps;
        const markup = getFrameMarkup(fi, k);
        if (!markup) { acc += hold; continue; }
        const isFirst = parts.length === 0;
        const beginList = isFirst ? ('0s;' + dur.toFixed(4) + 's') : begin.toFixed(4) + 's';
        parts.push('<g opacity="0" data-frame="' + (fi + 1) + '">' +
          '<set attributeName="opacity" to="1" begin="' + beginList + '" end="' + (fi === b ? dur.toFixed(4) + 's' : end.toFixed(4) + 's') + '" />' +
          markup + '</g>');
        acc += hold;
      }
      if (!parts.length) return '';
      return '<g' + (layerAttr ? ' ' + layerAttr : '') + ' data-anim="flipbook">' + parts.join('') + '</g>';
    }
    const layerMarkup = [];
    const tweenByIndex = {};
    for (const T of tweenLayers) tweenByIndex[T.i] = T;
    for (let i = 0; i < lm.length; i++) {
      if (!visibleLayerIdx(i)) continue;
      const m = lm[i];
      const T = tweenByIndex[i];
      if (T) {
        // Build static vector inner markup with namespaced gradient defs.
        const gprefix = 'tw' + i + '_';
        let inner = '';
        for (let si2 = 0; si2 < T.shapes.length; si2++) {
          inner += SH.shapeToSVG(T.shapes[si2], { registerGradient: function (fill) {
            const id = gprefix + 'grad' + (++gid);
            defs.push(SH.gradientToSVG(fill, id));
            return id;
          } });
        }
        // Key times: range start, internal layer keyframes, range end (held to 100%).
        const kf = T.tr.keyframes
          .map(function (k) { return k && Number.isFinite(+k.f) ? { f: +k.f } : null; })
          .filter(function (k) { return k && k.f > a && k.f < b; })
          .sort(function (p, q) { return p.f - q.f; });
        const keyFrames = [a];
        for (let ki = 0; ki < kf.length; ki++) if (Math.abs(kf[ki].f - keyFrames[keyFrames.length - 1]) > 1e-6) keyFrames.push(kf[ki].f);
        if (b - keyFrames[keyFrames.length - 1] > 1e-6) keyFrames.push(b);
        const times = [], samples = [];
        const TL = window.AvaTimeline;
        for (let ki = 0; ki < keyFrames.length; ki++) {
          let smp = null;
          try { smp = (TL && TL.sampleLayerTrack) ? TL.sampleLayerTrack(T.tr, keyFrames[ki]) : null; } catch (_) {}
          const p = (smp && smp.props) ? smp.props : {};
          times.push(timeNormAtFrame(keyFrames[ki]));
          samples.push({
            x: +p.x || 0, y: +p.y || 0, rot: +p.rot || 0,
            sx: p.scaleX == null ? 1 : (+p.scaleX || 0), sy: p.scaleY == null ? 1 : (+p.scaleY || 0),
            skew: +p.skewX || 0,
            op: SH.clamp01((m.o == null ? 1 : +m.o) * (p.opacity == null ? 1 : +p.opacity))
          });
        }
        // Append held end sample at t=1 if range spans more than one frame start.
        if (times.length && times[times.length - 1] < 1 - 1e-6) {
          times.push(1);
          samples.push(Object.assign({}, samples[samples.length - 1]));
        }
        if (!times.length) { times.push(0); samples.push({ x: 0, y: 0, rot: 0, sx: 1, sy: 1, skew: 0, op: 1 }); }
        // Normalize keyTimes strictly increasing 0..1.
        for (let ki = 0; ki < times.length; ki++) {
          times[ki] = Math.max(0, Math.min(1, times[ki]));
          if (ki === 0) times[ki] = 0;
          else if (times[ki] <= times[ki - 1] + 1e-6) times[ki] = Math.min(1, times[ki - 1] + 1e-6);
        }
        if (times.length) times[times.length - 1] = 1;
        const tx = samples.map(function (s) { return fmtN(s.x + T.off[0]) + ' ' + fmtN(s.y + T.off[1]); });
        const rots = samples.map(function (s) { return fmtN(s.rot * 180 / Math.PI); });
        const skews = samples.map(function (s) { return fmtN(Math.atan(s.skew) * 180 / Math.PI); });
        const scales = samples.map(function (s) { return fmtN(s.sx) + ' ' + fmtN(s.sy); });
        const ops = samples.map(function (s) { return fmtN(s.op); });
        let node = inner;
        if (vary(ops)) node = '<g opacity="' + ops[0] + '">' + animOpacity(ops, times) + node + '</g>';
        else if (+ops[0] < 1) node = '<g opacity="' + ops[0] + '">' + node + '</g>';
        node = '<g transform="scale(' + scales[0] + ')">' + (vary(scales) ? animTransform('scale', scales, times) : '') + node + '</g>';
        node = '<g transform="skewX(' + skews[0] + ')">' + (vary(skews) ? animTransform('skewX', skews, times) : '') + node + '</g>';
        node = '<g transform="rotate(' + rots[0] + ')">' + (vary(rots) ? animTransform('rotate', rots, times) : '') + node + '</g>';
        node = '<g data-layer="' + SH.escapeXml(m.n || ('Layer ' + (i + 1))) + '" data-tween="vector" transform="translate(' + tx[0] + ')">' +
          (vary(tx) ? animTransform('translate', tx, times) : '') + node + '</g>';
        layerMarkup.push(node);
        continue;
      }
      // Per-layer flipbook fallback.
      const fallback = flipbookFrames(function (fi, k) {
        const raw = exportFrameSVG(fi, { onlyLayers: [i], skipBackground: true, skipOverlays: true, skipText: true });
        const prefix = 'f' + fi + 'l' + i + '_';
        let cleaned = _svgStripDefs(raw, null);
        const dm = String(raw).match(/<defs>([\s\S]*?)<\/defs>/i);
        if (dm && dm[1]) defs.push(_svgNamespaceIds(dm[1], prefix));
        cleaned = _svgNamespaceIds(cleaned, prefix);
        const gm = cleaned.match(/<g data-layer="[^"]*"[^>]*>[\s\S]*?<\/g>/);
        return gm ? gm[0] : '';
      }, 'data-layer="' + SH.escapeXml(m.n || ('Layer ' + (i + 1))) + '"');
      if (fallback) layerMarkup.push(fallback);
    }
    // Text objects per-frame fallback (kept in camera space, above vector layers).
    const textFlip = flipbookFrames(function (fi) {
      const raw = exportFrameSVG(fi, { skipLayers: true, skipBackground: true, skipOverlays: true });
      const prefix = 'f' + fi + 'txt_';
      const dm = String(raw).match(/<defs>([\s\S]*?)<\/defs>/i);
      if (dm && dm[1]) defs.push(_svgNamespaceIds(dm[1], prefix));
      const cleaned = _svgNamespaceIds(_svgStripDefs(raw, null), prefix);
      const tm = cleaned.match(/<g id="text-objects">[\s\S]*?<\/g>/);
      return tm ? tm[0] : '';
    }, 'id="text-objects-anim"');
    // Captions and flash overlays are post-camera; keep one flipbook layer when active.
    const overlayFlip = flipbookFrames(function (fi) {
      const raw = exportFrameSVG(fi, { skipLayers: true, skipText: true, skipBackground: true });
      const prefix = 'f' + fi + 'ov_';
      const cleaned = _svgNamespaceIds(_svgStripDefs(raw, null), prefix);
      const om = cleaned.match(/<image id="overlay"[^>]*\/>/);
      return om ? om[0] : '';
    }, 'id="overlays-anim"');
    // Camera wrapper from frame a (constant across range).
    const camRaw = exportFrameSVG(frameIdx[0], { skipLayers: true, skipText: true, skipBackground: true, skipOverlays: true });
    const camOpenM = String(camRaw).match(/<g id="camera"[^>]*>/);
    const camOpen = camOpenM ? camOpenM[0] : '<g id="camera">';
    defs.push('<linearGradient id="__never__"/>'); defs.pop();
    const uniqDefs = [];
    const seenDef = Object.create(null);
    for (let di = 0; di < defs.length; di++) {
      const s = String(defs[di]).trim();
      if (!s || seenDef[s]) continue;
      seenDef[s] = 1; uniqDefs.push(s);
    }
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + Wc + '" height="' + Hc + '" viewBox="0 0 ' + Wc + ' ' + Hc + '" data-animated-svg="smil-tween" data-tween-layers="' + tweenLayers.length + '" data-fps="' + fps + '" data-duration="' + dur.toFixed(4) + '">' +
      (uniqDefs.length ? '<defs>' + uniqDefs.join('') + '</defs>' : '') +
      '<rect width="100%" height="100%" fill="' + SH.escapeXml(bgc) + '"/>' +
      camOpen + layerMarkup.join('') + textFlip + '</g>' +
      overlayFlip +
      '</svg>';
    return emitAnimated(svg);
  }
  window.__exportAnimatedSVG = exportAnimatedSVG;

  function exportSVGFrameShow() {
    if (typeof cur === 'undefined') return '';
    const svg = exportFrameSVG(cur.f);
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const img = document.createElement('img');
    img.alt = 'SVG preview';
    img.src = URL.createObjectURL(blob);
    if (typeof show === 'function') show(img, 'SVG frame exported with vector paths preserved. Use Save file, or right-click/long-press the preview.', { b: blob, n: 'frame-' + (cur.f + 1) + '.svg' });
    flashMsg('SVG frame exported');
    return svg;
  }
  window.__exportSVGFrameShow = exportSVGFrameShow;

  function parseStyleNum(v, d) { const n=parseFloat(v); return Number.isFinite(n)?n:d; }
  function parseSVGTransform(str){
    const m=[1,0,0,1,0,0];
    const mul=(A,B)=>[A[0]*B[0]+A[2]*B[1], A[1]*B[0]+A[3]*B[1], A[0]*B[2]+A[2]*B[3], A[1]*B[2]+A[3]*B[3], A[0]*B[4]+A[2]*B[5]+A[4], A[1]*B[4]+A[3]*B[5]+A[5]];
    const apply=(t)=>{ for(let i=0;i<6;i++) m[i]=t[i]; };
    // apply in order of appearance
    let out=[1,0,0,1,0,0];
    const re=/([a-zA-Z]+)\(([^)]*)\)/g; let mm;
    while((mm=re.exec(String(str||'')))){
      const name=mm[1].toLowerCase();
      const nums=(mm[2].match(/-?(?:\d*\.\d+|\d+)(?:e[-+]?\d+)?/g)||[]).map(Number);
      let t=[1,0,0,1,0,0];
      if(name==='matrix' && nums.length>=6){ t=[nums[0],nums[1],nums[2],nums[3],nums[4],nums[5]]; }
      else if(name==='translate'){ t=[1,0,0,1,nums[0]||0,nums[1]||0]; }
      else if(name==='scale'){ const sx=nums[0]==null?1:nums[0]; const sy=nums[1]==null?sx:nums[1]; t=[sx,0,0,sy,0,0]; }
      else if(name==='rotate'){ const a=(nums[0]||0)*Math.PI/180; const cos=Math.cos(a), sin=Math.sin(a); const cx=nums[1]||0, cy=nums[2]||0; t=mul([1,0,0,1,cx,cy], mul([cos,sin,-sin,cos,0,0],[1,0,0,1,-cx,-cy])); }
      else if(name==='skewx'){ const a=(nums[0]||0)*Math.PI/180; t=[1,0,Math.tan(a),1,0,0]; }
      else if(name==='skewy'){ const a=(nums[0]||0)*Math.PI/180; t=[1,Math.tan(a),0,1,0,0]; }
      out = mul(out,t);
    }
    return out;
  }
  function applyMatrixToPoint(m,x,y){ return [m[0]*x+m[2]*y+m[4], m[1]*x+m[3]*y+m[5]]; }
  function applyMatrixToShape(shape, m){
    if(!shape||!Array.isArray(shape.p)) return shape;
    const isIdentity = Math.abs(m[0]-1)<1e-9 && Math.abs(m[1])<1e-9 && Math.abs(m[2])<1e-9 && Math.abs(m[3]-1)<1e-9 && Math.abs(m[4])<1e-9 && Math.abs(m[5])<1e-9;
    if(isIdentity) return shape;
    shape.p = shape.p.map(pt=>{
      const n=pt.slice();
      const x=n[0]||0, y=n[1]||0;
      const inAbs=[x+(n[3]||0), y+(n[4]||0)];
      const outAbs=[x+(n[5]||0), y+(n[6]||0)];
      const p0=applyMatrixToPoint(m,x,y);
      const pIn=applyMatrixToPoint(m,inAbs[0],inAbs[1]);
      const pOut=applyMatrixToPoint(m,outAbs[0],outAbs[1]);
      n[0]=p0[0]; n[1]=p0[1];
      n[3]=pIn[0]-p0[0]; n[4]=pIn[1]-p0[1];
      n[5]=pOut[0]-p0[0]; n[6]=pOut[1]-p0[1];
      return n;
    });
    return shape;
  }
  function parseSVGGradientDefs(doc) {
    const map = {};
    const nodes = Array.from(doc.querySelectorAll('linearGradient, radialGradient'));
    for (const el of nodes) {
      const id = el.getAttribute('id');
      if (id) map[id] = el;
    }
    return map;
  }

  function readSVGGradStops(el) {
    return Array.from(el.querySelectorAll('stop')).map(function (st) {
      const style = SH.parseSVGStyle(st.getAttribute('style'));
      const off = style['offset'] != null ? style['offset'] : st.getAttribute('offset');
      const col = style['stop-color'] != null ? style['stop-color'] : st.getAttribute('stop-color');
      const op = style['stop-opacity'] != null ? style['stop-opacity'] : st.getAttribute('stop-opacity');
      return { offset: off == null ? undefined : off, color: col || '#000000', opacity: op == null ? 1 : op };
    });
  }

  function buildSVGGradient(defs, id, seen) {
    const el = defs[id];
    if (!el) return null;
    seen = seen || {};
    if (seen[id]) return null;
    seen[id] = true;
    const style = SH.parseSVGStyle(el.getAttribute('style'));
    function pick(name) { return style[name] != null ? style[name] : el.getAttribute(name); }
    const tag = String(el.tagName || '').toLowerCase();
    const href = pick('href') || el.getAttribute('xlink:href') || '';
    const ownStops = readSVGGradStops(el);
    let base = null;
    if (href) base = buildSVGGradient(defs, String(href).replace(/^#/, ''), seen);
    function val(name, dflt) {
      const v = pick(name);
      if (v != null && v !== '') return v;
      return base && base[name] != null && base[name] !== '' ? base[name] : dflt;
    }
    return {
      type: tag === 'radialgradient' ? 'radial' : 'linear',
      units: val('gradientUnits', 'objectBoundingBox'),
      x1: val('x1', ''), y1: val('y1', ''), x2: val('x2', ''), y2: val('y2', ''),
      cx: val('cx', ''), cy: val('cy', ''), r: val('r', ''), fx: val('fx', ''), fy: val('fy', ''),
      transform: val('gradientTransform', ''),
      stops: ownStops.length ? ownStops : (base ? base.stops : [])
    };
  }

  function parseSVGPatternDefs(doc) {
    const map = {};
    const nodes = Array.from(doc.querySelectorAll('pattern'));
    for (const el of nodes) {
      const id = el.getAttribute('id');
      if (id) map[id] = el;
    }
    return map;
  }
  function _svgFilterNumList(v) {
    return String(v == null ? '' : v).trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
  }
  function _svgFilterColorAlpha(v, a) {
    const s = String(v == null ? '' : v).trim();
    let op = a;
    if (s.charAt(0) === '#' && (s.length === 9 || s.length === 5)) {
      const al = parseInt(s.length === 9 ? s.slice(7, 9) : (s[4] + s[4]), 16) / 255;
      if (op == null || !Number.isFinite(+op)) op = al;
    }
    return { color: s.slice(0, s.length === 9 ? 7 : (s.length === 5 ? 4 : s.length)) || '#000000', alpha: op };
  }
  /* Best-effort mapping of SVG filter primitives to layer FX values: blur radius, drop shadow.
     Unsupported primitives are flagged so the caller can warn about fidelity limits. */
  function parseSVGFilterEffects(el) {
    const fx = { blur: 0, shadow: null, unsupported: [] };
    if (!el) return fx;
    const kids = Array.from(el.children || []);
    const tagOf = function (n) { return String((n && n.tagName) || '').toLowerCase(); };
    const attr = function (n, name, dflt) { return n && n.getAttribute(name) != null ? n.getAttribute(name) : dflt; };
    const styleOf = function (n) { return SH.parseSVGStyle(n && n.getAttribute('style')); };
    let blur = 0, shadow = null, flood = null, offset = null, sawMerge = false, sawSource = false;
    for (const ch of kids) {
      const t = tagOf(ch);
      if (t === 'fegaussianblur') {
        const sd = _svgFilterNumList(attr(ch, 'stdDeviation', '0'));
        const b = sd.length ? Math.max(sd[0] || 0, sd[1] == null ? sd[0] : sd[1]) : 0;
        if (b > blur) blur = b;
      } else if (t === 'fedropshadow') {
        const st = styleOf(ch);
        const dx = parseStyleNum(attr(ch, 'dx', '2'), 2), dy = parseStyleNum(attr(ch, 'dy', '2'), 2);
        const sd = _svgFilterNumList(attr(ch, 'stdDeviation', '2'));
        const shb = sd.length ? Math.max(sd[0] || 0, sd[1] == null ? sd[0] : sd[1]) : 2;
        const ca = _svgFilterColorAlpha(st['flood-color'] != null ? st['flood-color'] : attr(ch, 'flood-color', '#000000'),
          st['flood-opacity'] != null ? parseStyleNum(st['flood-opacity'], 1) : parseStyleNum(attr(ch, 'flood-opacity', '1'), 1));
        shadow = { dx: dx, dy: dy, blur: shb, color: ca.color, alpha: ca.alpha };
      } else if (t === 'feflood') {
        const st = styleOf(ch);
        const ca = _svgFilterColorAlpha(st['flood-color'] != null ? st['flood-color'] : attr(ch, 'flood-color', '#000000'),
          st['flood-opacity'] != null ? parseStyleNum(st['flood-opacity'], 1) : parseStyleNum(attr(ch, 'flood-opacity', '1'), 1));
        flood = ca;
      } else if (t === 'feoffset') {
        offset = { dx: parseStyleNum(attr(ch, 'dx', '0'), 0), dy: parseStyleNum(attr(ch, 'dy', '0'), 0) };
      } else if (t === 'fegaussianblur') {
        // handled above
      } else if (t === 'femergenode') {
        sawMerge = true;
        const inp = String(attr(ch, 'in', '')).trim();
        if (/^sources?graphic$/i.test(inp) || inp === '') sawSource = true;
      } else if (t === 'fecolormatrix' || t === 'fecomponenttransfer' || t === 'fecomposite' || t === 'feblend' || t === 'feconvolvematrix' || t === 'feturbulence' || t === 'fedisplacementmap' || t === 'femorphology' || t === 'fediffuselighting' || t === 'fespecularlighting' || t === 'feimage') {
        fx.unsupported.push(t);
      }
    }
    if (!shadow && (flood || offset) && (sawMerge || sawSource || kids.length <= 3)) {
      shadow = { dx: offset ? offset.dx : 0, dy: offset ? offset.dy : 0, blur: blur, color: flood ? flood.color : '#000000', alpha: flood ? flood.alpha : 1 };
    }
    fx.blur = blur > 80 ? 80 : blur;
    fx.shadow = shadow;
    fx.unsupported = Array.from(new Set(fx.unsupported));
    return fx;
  }

  function importSVGText(text, opts) {
    opts = opts || {};
    const parser = new DOMParser();
    const doc = parser.parseFromString(String(text||''), 'image/svg+xml');
    const out = [];
    const defs = parseSVGGradientDefs(doc);
    const patternDefs = parseSVGPatternDefs(doc);
    const svgRoot = doc.documentElement;
    const vbRaw = String((svgRoot && svgRoot.getAttribute('viewBox')) || '').trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
    const hasVB = vbRaw.length === 4 && vbRaw[2] > 0 && vbRaw[3] > 0;
    const vb = hasVB ? { x: vbRaw[0], y: vbRaw[1], w: vbRaw[2], h: vbRaw[3] } : null;
    const rootW = parseStyleNum(svgRoot && svgRoot.getAttribute('width'), 0) || (vb ? vb.w : 0);
    const rootH = parseStyleNum(svgRoot && svgRoot.getAttribute('height'), 0) || (vb ? vb.h : 0);
    const viewport = { w: rootW || (vb ? vb.w : 100), h: rootH || (vb ? vb.h : 100) };
    function parsePreserveAspectRatio(val) {
      const raw = String(val || '').trim().replace(/\s+/g, ' ');
      if (!raw) return { align: 'xMidYMid', meetOrSlice: 'meet' };
      const parts = raw.split(' ');
      if (parts[0] === 'none') return { align: 'none', meetOrSlice: 'meet' };
      let align = parts[0] || 'xMidYMid';
      let meetOrSlice = (parts[1] || parts[2] || 'meet').toLowerCase();
      if (parts[1] === 'defer') { align = parts[2] || align; meetOrSlice = (parts[3] || 'meet').toLowerCase(); }
      if (meetOrSlice !== 'slice' && meetOrSlice !== 'meet') meetOrSlice = 'meet';
      return { align, meetOrSlice };
    }
    function viewBoxToViewportMat(vbBox, outX, outY, outW, outH, par) {
      if (!vbBox || !(vbBox.w > 0) || !(vbBox.h > 0) || !(outW > 0) || !(outH > 0)) return [1,0,0,1,outX||0,outY||0];
      const p = parsePreserveAspectRatio(par);
      if (p.align === 'none') {
        const sx = outW / vbBox.w, sy = outH / vbBox.h;
        return [sx,0,0,sy, outX - vbBox.x * sx, outY - vbBox.y * sy];
      }
      const sx = outW / vbBox.w, sy = outH / vbBox.h;
      const s = (p.meetOrSlice === 'slice') ? Math.max(sx, sy) : Math.min(sx, sy);
      const extraW = outW - vbBox.w * s;
      const extraH = outH - vbBox.h * s;
      const ax = /xMin/.test(p.align) ? 0 : (/xMax/.test(p.align) ? 1 : 0.5);
      const ay = /yMin/.test(p.align) ? 0 : (/yMax/.test(p.align) ? 1 : 0.5);
      return [s,0,0,s, outX + extraW * ax - vbBox.x * s, outY + extraH * ay - vbBox.y * s];
    }
    const svgRootMat = (function(){
      let m=[1,0,0,1,0,0];
      if (vb) m = viewBoxToViewportMat(vb, 0, 0, viewport.w, viewport.h, svgRoot && svgRoot.getAttribute('preserveAspectRatio'));
      return m;
    })();
    const warnings = [];
    const textJobs = [];
    const outlineTextMode = !!opts.outlineText;
    const textObjectEls = [];
    try {
      const textEls = Array.from(doc.querySelectorAll('text'));
      const imageCount = doc.querySelectorAll('image').length;
      const unsupported = [];
      if (imageCount) unsupported.push('images (' + imageCount + ')');
      if (unsupported.length) warnings.push('SVG import skipped unsupported elements: ' + unsupported.join(', ') + '.');
      const clipCount = doc.querySelectorAll('clipPath').length;
      const maskCount = doc.querySelectorAll('mask').length;
      const filterCount = doc.querySelectorAll('filter').length;
      if (clipCount) warnings.push('SVG clipPath (' + clipCount + ') is applied as boolean-intersection clipping; curved/filtered clip edges are approximated.');
      if (maskCount) warnings.push('SVG mask (' + maskCount + ') is approximated as geometric clipping from mask shapes (luminance/alpha not evaluated).');
      if (filterCount) warnings.push('SVG filter (' + filterCount + ') mapped to layer Blur/Drop shadow where possible; unsupported primitives are skipped.');
      // collect text for outline or editable text object conversion
      for (const te of textEls) {
        let anc = te.parentNode, skip = false;
        while (anc && anc.getAttribute) {
          const at = String(anc.tagName || '').toLowerCase();
          if (['defs', 'clippath', 'mask', 'pattern', 'symbol', 'marker'].includes(at)) { skip = true; break; }
          if (anc === svgRoot) break;
          anc = anc.parentNode;
        }
        if (skip) continue;
        if (outlineTextMode) textJobs.push(te); else textObjectEls.push(te);
      }
    } catch (_) {}
    out.__warnings = warnings;
    out.__textJobs = textJobs;
    out.__textObjectEls = textObjectEls;
    const INHERIT = ['fill', 'stroke', 'stroke-width', 'fill-opacity', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'display', 'visibility'];

    function getById(id){ try { return doc.getElementById(id) || doc.querySelector('[id="'+CSS.escape(id)+'"]'); } catch(_) { return doc.getElementById(id); } }
    function isShapeTag(tag){ return ['path','rect','circle','ellipse','polygon','polyline','line'].includes(tag); }
    function parseHref(el){
      if (!el || !el.getAttribute) return '';
      return String(el.getAttribute('href') || el.getAttribute('xlink:href') || '').trim();
    }
    function nodeTransform(node){
      const t = node && node.getAttribute && node.getAttribute('transform');
      return t ? parseSVGTransform(t) : [1,0,0,1,0,0];
    }
    function matMul(A,B){ return [A[0]*B[0]+A[2]*B[1], A[1]*B[0]+A[3]*B[1], A[0]*B[2]+A[2]*B[3], A[1]*B[2]+A[3]*B[3], A[0]*B[4]+A[2]*B[5]+A[4], A[1]*B[4]+A[3]*B[5]+A[5]]; }

    const nodes = [];
    function pushShapeNode(el, inheritedMat, extraStyle){ nodes.push({el:el, mat:inheritedMat, extraStyle:extraStyle||null}); }
    function walk(node, inheritedMat, depth, extraStyle){
      if (!node || !node.tagName || depth > 20) return;
      const tag = String(node.tagName||'').toLowerCase();
      if (tag === 'defs' || tag === 'clippath' || tag === 'mask' || tag === 'pattern') return;
      if (tag === 'symbol' && !extraStyle) return; // symbols only rendered via <use>
      const local = matMul(inheritedMat, nodeTransform(node));
      if (tag === 'use') {
        const href = parseHref(node);
        const refId = href.startsWith('#') ? href.slice(1) : '';
        const ref = refId ? getById(refId) : null;
        const x = parseStyleNum(node.getAttribute('x'), 0);
        const y = parseStyleNum(node.getAttribute('y'), 0);
        const useMat = (x || y) ? matMul(local, [1,0,0,1,x,y]) : local;
        if (ref) {
          const rtag = String(ref.tagName||'').toLowerCase();
          if (isShapeTag(rtag)) {
            // apply the referenced shape's own transform, then <use> presentation overrides
            pushShapeNode(ref, matMul(useMat, nodeTransform(ref)), node);
          } else if (rtag === 'symbol' || rtag === 'g' || rtag === 'svg' || rtag === 'a') {
            let refMat = matMul(useMat, nodeTransform(ref));
            if (rtag === 'symbol' || rtag === 'svg') {
              const refVBraw = String(ref.getAttribute('viewBox')||'').trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
              const refVB = (refVBraw.length===4 && refVBraw[2]>0 && refVBraw[3]>0) ? {x:refVBraw[0],y:refVBraw[1],w:refVBraw[2],h:refVBraw[3]} : null;
              const uw = parseStyleNum(node.getAttribute('width'), 0) || (refVB ? refVB.w : 0);
              const uh = parseStyleNum(node.getAttribute('height'), 0) || (refVB ? refVB.h : 0);
              if (refVB && uw > 0 && uh > 0) {
                const par = node.getAttribute('preserveAspectRatio') || ref.getAttribute('preserveAspectRatio') || '';
                refMat = matMul(refMat, viewBoxToViewportMat(refVB, 0, 0, uw, uh, par));
              } else if (refVB) {
                // no explicit use size: map viewBox origin
                refMat = matMul(refMat, [1,0,0,1,-refVB.x,-refVB.y]);
              }
            }
            const kids = Array.from(ref.children || []);
            for (let i=0;i<kids.length;i++) walk(kids[i], refMat, depth + 1, node); // pass use as style override context
          } else {
            walk(ref, useMat, depth + 1, node);
          }
        } else if (href) {
          out.__warnings.push('SVG import could not resolve <use> reference ' + href + ' (local defs/symbols only).');
        }
        return;
      }
      if (isShapeTag(tag)) { pushShapeNode(node, local, extraStyle || null); return; }
      if (tag === 'g' || tag === 'svg' || tag === 'a' || tag === 'symbol') {
        // nested svg viewBox (preserveAspectRatio aware)
        let childMat = local;
        if (tag === 'svg' && node !== svgRoot) {
          const vb2raw = String(node.getAttribute('viewBox')||'').trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
          const vb2 = (vb2raw.length===4 && vb2raw[2]>0 && vb2raw[3]>0) ? {x:vb2raw[0],y:vb2raw[1],w:vb2raw[2],h:vb2raw[3]} : null;
          const w2 = parseStyleNum(node.getAttribute('width'), 0) || (vb2 ? vb2.w : 0);
          const h2 = parseStyleNum(node.getAttribute('height'), 0) || (vb2 ? vb2.h : 0);
          const x2 = parseStyleNum(node.getAttribute('x'), 0);
          const y2 = parseStyleNum(node.getAttribute('y'), 0);
          if (x2 || y2) childMat = matMul(childMat, [1,0,0,1,x2,y2]);
          if (vb2 && w2>0 && h2>0) {
            childMat = matMul(childMat, viewBoxToViewportMat(vb2, 0, 0, w2, h2, node.getAttribute('preserveAspectRatio')));
          }
        }
        const kids = Array.from(node.children || []);
        for (let i=0;i<kids.length;i++) walk(kids[i], childMat, depth+1, extraStyle || null);
      }
    }
    const roots = Array.from((svgRoot && svgRoot.children) ? svgRoot.children : []);
    for (let i=0;i<roots.length;i++) walk(roots[i], svgRootMat, 0, null);

    function computedProps(el) {
      const chain = [];
      let cur = el;
      while (cur && cur.getAttribute) {
        chain.push(cur);
        if (String(cur.tagName || '').toLowerCase() === 'svg') break;
        cur = cur.parentNode;
      }
      chain.reverse();
      const props = {};
      let opacity = 1;
      for (const node of chain) {
        const decl = SH.parseSVGStyle(node.getAttribute('style'));
        for (const key of INHERIT) {
          const v = decl[key] != null ? decl[key] : node.getAttribute(key);
          if (v != null && v !== '') props[key] = String(v).trim();
        }
        const op = decl['opacity'] != null ? decl['opacity'] : node.getAttribute('opacity');
        if (op != null && op !== '') {
          const ov = parseFloat(op);
          opacity *= Number.isFinite(ov) ? Math.max(0, Math.min(1, ov)) : 1;
        }
      }
      props.opacity = opacity;
      return props;
    }

    function parsePaint(val) {
      if (val == null) return null;
      const str = String(val).trim();
      if (!str) return null;
      const m = /^url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)\s*(.*)$/i.exec(str);
      if (m) return { type: 'url', id: m[1], fallback: m[2] ? m[2].trim() : '' };
      if (str.toLowerCase() === 'none' || str.toLowerCase() === 'transparent') return { type: 'none' };
      return { type: 'color', color: str };
    }

    function gradientFill(paintId, shape, mat) {
      const def = buildSVGGradient(defs, paintId);
      if (!def || !def.stops.length) return null;
      def.matrix = def.transform ? parseSVGTransform(def.transform) : [1, 0, 0, 1, 0, 0];
      return SH.resolveSVGGradient(def, { bbox: SH.shapeBounds(shape), matrix: mat, viewport: viewport });
    }

    function resolveFillPaint(paint, shape, mat) {
      if (!paint || paint.type === 'none') return null;
      if (paint.type === 'color') return { type: 'solid', color: paint.color };
      const gf = gradientFill(paint.id, shape, mat);
      if (gf) return gf;
      if (paint.fallback) {
        const fb = parsePaint(paint.fallback);
        if (fb && fb.type === 'color') return { type: 'solid', color: fb.color };
        if (fb && fb.type === 'url') {
          const gf2 = gradientFill(fb.id, shape, mat);
          if (gf2) return gf2;
        }
      }
      return null;
    }

    function strokeColor(paint) {
      if (!paint || paint.type === 'none') return '';
      if (paint.type === 'color') return paint.color;
      if (paint.fallback) {
        const fb = parsePaint(paint.fallback);
        if (fb && fb.type === 'color') return fb.color;
      }
      return '';
    }

    const TEXT_INHERIT = ['font-size', 'font-family', 'font-weight', 'font-style', 'text-anchor', 'letter-spacing', 'display', 'visibility'];
    function computedTextProps(el) {
      const chain = [];
      let cur = el;
      while (cur && cur.getAttribute) {
        chain.push(cur);
        if (String(cur.tagName || '').toLowerCase() === 'svg') break;
        cur = cur.parentNode;
      }
      chain.reverse();
      const props = {};
      let opacity = 1;
      for (const node of chain) {
        const decl = SH.parseSVGStyle(node.getAttribute('style'));
        for (const key of TEXT_INHERIT) {
          const v = decl[key] != null ? decl[key] : node.getAttribute(key);
          if (v != null && String(v).trim() !== '') props[key] = String(v).trim();
        }
        const op = decl['opacity'] != null ? decl['opacity'] : node.getAttribute('opacity');
        if (op != null && op !== '') {
          const ov = parseFloat(op);
          opacity *= Number.isFinite(ov) ? Math.max(0, Math.min(1, ov)) : 1;
        }
      }
      props.opacity = opacity;
      return props;
    }
    function svgTextPaintColor(raw, fallback) {
      const p = parsePaint(raw);
      if (!p || p.type === 'none') return null;
      if (p.type === 'color') return p.color;
      const def = buildSVGGradient(defs, p.id);
      if (def && def.stops && def.stops.length) return def.stops[0].color || fallback;
      if (p.fallback) return svgTextPaintColor(p.fallback, fallback);
      return fallback;
    }
    function collectSVGTextObjects() {
      const arr = [];
      let skippedRotated = 0;
      for (const te of textObjectEls) {
        try {
          const props = Object.assign({}, computedProps(te), computedTextProps(te));
          if (props.display === 'none' || props.visibility === 'hidden') continue;
          const baseFs = Math.max(8, Math.min(300, parseStyleNum(props['font-size'], 16) || 16));
          const anchor = String(props['text-anchor'] || 'start').trim().toLowerCase();
          const align = anchor === 'middle' ? 'center' : (anchor === 'end' ? 'right' : 'left');
          const px0 = parseStyleNum(te.getAttribute('x'), 0), py0 = parseStyleNum(te.getAttribute('y'), 0);
          let curX = px0, curY = py0;
          const lines = [];
          function appendText(txt, ownX, ownY, ownFs) {
            const s = String(txt == null ? '' : txt).replace(/\s+/g, ' ');
            if (!s.trim()) return;
            const last = lines.length ? lines[lines.length - 1] : null;
            if (last && Math.abs(ownY - last.y) < 1e-6 && Math.abs(ownX - last.x) < 1e-6 && Math.abs(ownFs - last.fs) < 0.01) last.text += s;
            else lines.push({ text: s, x: ownX, y: ownY, fs: ownFs });
          }
          const flow = [];
          for (const ch of Array.from(te.childNodes || [])) {
            const nt = ch.nodeType;
            if (nt === 3) { flow.push({ text: ch.nodeValue || '', x: curX, y: curY, fs: baseFs }); }
            else if (nt === 1 && String(ch.tagName || '').toLowerCase() === 'tspan') {
              const dx = parseStyleNum(ch.getAttribute('dx'), 0), dy = parseStyleNum(ch.getAttribute('dy'), 0);
              const hasX = ch.getAttribute('x') != null, hasY = ch.getAttribute('y') != null;
              if (hasX) curX = parseStyleNum(ch.getAttribute('x'), curX);
              if (hasY) curY = parseStyleNum(ch.getAttribute('y'), curY);
              else if (dy) curY += dy;
              if (ch.getAttribute('dx') != null) curX += dx;
              const tp = computedTextProps(ch);
              const fsT = Math.max(8, Math.min(300, parseStyleNum(tp['font-size'], baseFs) || baseFs));
              flow.push({ text: ch.textContent || '', x: curX, y: curY, fs: fsT });
            }
          }
          for (const seg of flow) appendText(seg.text, seg.x, seg.y, seg.fs);
          const cleaned = [];
          for (const ln of lines) {
            const tx = String(ln.text || '').replace(/^\s+|\s+$/g, '');
            if (tx) cleaned.push({ text: tx, x: ln.x, y: ln.y, fs: ln.fs });
          }
          if (!cleaned.length) continue;
          const first = cleaned[0];
          let lineHeight = 1.2;
          if (cleaned.length > 1) {
            for (let i = 1; i < cleaned.length; i++) {
              const dyL = cleaned[i].y - cleaned[i - 1].y;
              if (dyL > 0.5) { lineHeight = Math.max(0.6, Math.min(3, dyL / first.fs)); break; }
            }
          }
          const m = cumulativeMat(te);
          if (Math.abs(m[1]) > 1e-3 || Math.abs(m[2]) > 1e-3) skippedRotated++;
          const p = SH.applyMatrix(m, first.x, first.y);
          const sc = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
          const fs = Math.max(8, Math.min(300, first.fs * sc));
          const fillCol = svgTextPaintColor(props.fill != null ? props.fill : '#16202b', '#16202b') || '#16202b';
          const strokeCol = svgTextPaintColor(props.stroke != null ? props.stroke : 'none', null);
          const fstyle = /italic|oblique/i.test(props['font-style'] || '') ? (props['font-style'] + ' ') : '';
          const fweight = (props['font-weight'] && !/^(normal|400)$/i.test(String(props['font-weight']).trim())) ? (props['font-weight'] + ' ') : '';
          const ffamily = String(props['font-family'] || 'sans-serif').trim();
          const spacingRaw = props['letter-spacing'];
          const spacing = (spacingRaw && spacingRaw !== 'normal' && Number.isFinite(parseFloat(spacingRaw))) ? parseFloat(spacingRaw) * sc : 0;
          const obj = {
            text: cleaned.map(function (l) { return l.text; }).join('\n'),
            x: p[0], y: p[1] - fs * 0.8, size: fs,
            font: fstyle + fweight + ffamily,
            color: fillCol, stroke: strokeCol || '#000000', outline: !!strokeCol,
            align: align, lineHeight: lineHeight, opacity: Math.max(0, Math.min(1, props.opacity == null ? 1 : props.opacity)),
            spacing: spacing
          };
          arr.push(obj);
        } catch (_) {}
      }
      if (arr.length) warnings.push('Imported ' + arr.length + ' SVG text object(s) as editable text (baseline/anchor approximated); load a glyph font and re-import with outline mode for exact glyph shapes.');
      if (skippedRotated) warnings.push('SVG text with rotation/skew transforms was imported unrotated (' + skippedRotated + ' element(s)); text objects store position and scale only.');
      return arr;
    }

    function cloneShapeBasic(sh) {
      return Object.assign({}, sh, { p: Array.isArray(sh.p) ? sh.p.map(function (n) { return Array.isArray(n) ? n.slice() : n; }) : [] });
    }
    function patternLength(val, base, dflt) {
      if (val == null || val === '') return dflt;
      const str = String(val).trim();
      if (str.endsWith('%')) {
        const n = parseFloat(str);
        return Number.isFinite(n) ? (n / 100) * base : dflt;
      }
      const n = parseFloat(str);
      return Number.isFinite(n) ? n : dflt;
    }
    function shapeDForPattern(el) {
      if (!el || !el.tagName) return '';
      const tag = String(el.tagName).toLowerCase();
      if (tag === 'path') return el.getAttribute('d') || '';
      if (tag === 'rect') { const x = parseStyleNum(el.getAttribute('x'), 0), y = parseStyleNum(el.getAttribute('y'), 0), w = parseStyleNum(el.getAttribute('width'), 0), h = parseStyleNum(el.getAttribute('height'), 0); return `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z`; }
      if (tag === 'circle') { const cxp = parseStyleNum(el.getAttribute('cx'), 0), cy = parseStyleNum(el.getAttribute('cy'), 0), r = parseStyleNum(el.getAttribute('r'), 0); const kk = 0.5522847498 * r; return `M ${cxp - r} ${cy} C ${cxp - r} ${cy - kk} ${cxp - kk} ${cy - r} ${cxp} ${cy - r} C ${cxp + kk} ${cy - r} ${cxp + r} ${cy - kk} ${cxp + r} ${cy} C ${cxp + r} ${cy + kk} ${cxp + kk} ${cy + r} ${cxp} ${cy + r} C ${cxp - kk} ${cy + r} ${cxp - r} ${cy + kk} ${cxp - r} ${cy} Z`; }
      if (tag === 'ellipse') { const cxp = parseStyleNum(el.getAttribute('cx'), 0), cy = parseStyleNum(el.getAttribute('cy'), 0), rx = parseStyleNum(el.getAttribute('rx'), 0), ry = parseStyleNum(el.getAttribute('ry'), 0); const kx = 0.5522847498 * rx, ky = 0.5522847498 * ry; return `M ${cxp - rx} ${cy} C ${cxp - rx} ${cy - ky} ${cxp - kx} ${cy - ry} ${cxp} ${cy - ry} C ${cxp + kx} ${cy - ry} ${cxp + rx} ${cy - ky} ${cxp + rx} ${cy} C ${cxp + rx} ${cy + ky} ${cxp + kx} ${cy + ry} ${cxp} ${cy + ry} C ${cxp - kx} ${cy + ry} ${cxp - rx} ${cy + ky} ${cxp - rx} ${cy} Z`; }
      if (tag === 'line') { return `M ${parseStyleNum(el.getAttribute('x1'), 0)} ${parseStyleNum(el.getAttribute('y1'), 0)} L ${parseStyleNum(el.getAttribute('x2'), 0)} ${parseStyleNum(el.getAttribute('y2'), 0)}`; }
      if (tag === 'polygon' || tag === 'polyline') {
        const pts = String(el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
        if (pts.length < 4) return '';
        let d = `M ${pts[0]} ${pts[1]}`;
        for (let k = 2; k < pts.length; k += 2) d += ` L ${pts[k]} ${pts[k + 1]}`;
        return tag === 'polygon' ? d + ' Z' : d;
      }
      return '';
    }
    /* Tiled SVG <pattern> fill approximation: build tile children, map through the pattern
       transform into final coordinates, and boolean-intersect each tile with the target shape. */
    function getPatternTileShapes(paintId, targetFinal, mat, targetFillOpacity) {
      const pat = patternDefs[paintId];
      if (!pat) return null;
      const bbox = SH.shapeBounds(targetFinal);
      if (!bbox || !(bbox.w > 0) || !(bbox.h > 0)) return null;
      const units = String(pat.getAttribute('patternUnits') || 'objectBoundingBox').trim();
      const cunits = String(pat.getAttribute('patternContentUnits') || 'userSpaceOnUse').trim();
      const obb = units === 'objectBoundingBox';
      const tw = patternLength(pat.getAttribute('width'), obb ? 1 : viewport.w, 0);
      const th = patternLength(pat.getAttribute('height'), obb ? 1 : viewport.h, 0);
      if (!(tw > 0) || !(th > 0)) return null;
      const px = patternLength(pat.getAttribute('x'), obb ? 1 : 1, 0);
      const py = patternLength(pat.getAttribute('y'), obb ? 1 : 1, 0);
      const originSpace = obb ? [bbox.w, 0, 0, bbox.h, bbox.x, bbox.y] : [1, 0, 0, 1, 0, 0];
      const base = matMul(mat, originSpace);
      const patT = pat.getAttribute('patternTransform') ? parseSVGTransform(pat.getAttribute('patternTransform')) : [1, 0, 0, 1, 0, 0];
      const items = [];
      function col(node, m, depth) {
        if (!node || !node.tagName || depth > 10) return;
        const tag = String(node.tagName).toLowerCase();
        const local = matMul(m, nodeTransform(node));
        if (isShapeTag(tag)) { items.push({ el: node, mat: local }); return; }
        if (tag === 'g' || tag === 'a' || tag === 'svg') {
          const ks = Array.from(node.children || []);
          for (let ki = 0; ki < ks.length; ki++) col(ks[ki], local, depth + 1);
        }
      }
      const patKids = Array.from(pat.children || []);
      for (let ki = 0; ki < patKids.length; ki++) col(patKids[ki], [1, 0, 0, 1, 0, 0], 0);
      if (!items.length) return null;
      const pre = matMul(base, patT);
      const inv = SH.invertMatrix(pre) || [1, 0, 0, 1, 0, 0];
      const corners = [[bbox.x, bbox.y], [bbox.x + bbox.w, bbox.y], [bbox.x, bbox.y + bbox.h], [bbox.x + bbox.w, bbox.y + bbox.h]];
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let ci = 0; ci < corners.length; ci++) {
        const q = SH.applyMatrix(inv, corners[ci][0], corners[ci][1]);
        minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]);
      }
      const k0 = Math.floor((minX - px) / tw), k1 = Math.ceil((maxX - px) / tw);
      const j0 = Math.floor((minY - py) / th), j1 = Math.ceil((maxY - py) / th);
      if (!Number.isFinite(k0) || !Number.isFinite(k1) || !Number.isFinite(j0) || !Number.isFinite(j1)) return null;
      if ((k1 - k0 + 1) * (j1 - j0 + 1) > 600) { out.__warnings.push('SVG pattern #' + paintId + ' tile grid too large (skipped).'); return []; }
      const contentBase = cunits === 'objectBoundingBox' ? [bbox.w, 0, 0, bbox.h, bbox.x, bbox.y] : [1, 0, 0, 1, 0, 0];
      const targetClosed = !!targetFinal.closed;
      const boolFn = (typeof booleanShapes === 'function') ? booleanShapes : (SH && SH.booleanShapes);
      const res = [];
      for (let j = j0; j <= j1; j++) {
        for (let k = k0; k <= k1; k++) {
          const tileM = matMul(matMul(base, [1, 0, 0, 1, px + k * tw, py + j * th]), matMul(patT, contentBase));
          for (let ii = 0; ii < items.length; ii++) {
            const it = items[ii];
            const props = computedProps(it.el);
            if (props.display === 'none' || props.visibility === 'hidden') continue;
            const tag = String(it.el.tagName || '').toLowerCase();
            const d = shapeDForPattern(it.el);
            if (!d) continue;
            const parts = (SH.parsePathD || parsePathD)(d);
            const fillPaint = parsePaint(props.fill != null ? props.fill : '#000000');
            const strokePaint = parsePaint(props.stroke != null ? props.stroke : 'none');
            const strokeW = Math.max(0, parseStyleNum(props['stroke-width'], 1));
            const cap = (props['stroke-linecap'] || '').toLowerCase();
            const join = (props['stroke-linejoin'] || '').toLowerCase();
            const opacity = Math.max(0, Math.min(1, props.opacity == null ? 1 : props.opacity));
            const fillOpacity = Math.max(0, Math.min(1, parseStyleNum(props['fill-opacity'], 1) * opacity * (targetFillOpacity == null ? 1 : targetFillOpacity)));
            const strokeOpacity = Math.max(0, Math.min(1, parseStyleNum(props['stroke-opacity'], 1) * opacity));
            const sc = strokeColor(strokePaint);
            const localMat = matMul(it.mat, tileM);
            for (let pi = 0; pi < parts.length; pi++) {
              const s = parts[pi];
              const f = resolveFillPaint(fillPaint, s, localMat);
              s.fill = f || null; s.closed = true; s.c = 'none'; s.w = 0;
              if (sc && strokeW > 0) {
                s.c = sc; s.w = strokeW;
                if (['butt', 'round', 'square'].includes(cap)) s.cap = cap;
                if (['miter', 'round', 'bevel'].includes(join)) s.join = join;
              }
              applyMatrixToShape(s, localMat);
              let shards = [s];
              if (targetClosed && s.closed && s.w === 0 && boolFn) {
                try {
                  const r = boolFn([targetFinal, s], 'intersect', { steps: 12 });
                  if (r && r.ok) shards = (r.shapes || []).filter(function (sh) { const bb = SH.shapeBounds(sh); return bb.w > 0.01 && bb.h > 0.01; });
                } catch (_) {}
              }
              for (let si = 0; si < shards.length; si++) {
                const sh = shards[si];
                if (f) { sh.fill = f; if (fillOpacity < 1) sh.fillA = fillOpacity; else delete sh.fillA; }
                if (sc && strokeW > 0) {
                  sh.c = sc; sh.w = strokeW;
                  if (['butt', 'round', 'square'].includes(cap)) sh.cap = cap;
                  if (['miter', 'round', 'bevel'].includes(join)) sh.join = join;
                  if (strokeOpacity < 1) sh.sA = strokeOpacity;
                }
                res.push(sh);
                if (res.length >= 1200) return res;
              }
            }
          }
        }
      }
      return res;
    }

    function addShape(d, el, mat, props) {
      if (!d) return;
      if (props.display === 'none' || props.visibility === 'hidden') return;
      const parts = (SH.parsePathD || parsePathD)(d);
      const fillPaint = parsePaint(props.fill != null ? props.fill : '#000000');
      const strokePaint = parsePaint(props.stroke != null ? props.stroke : 'none');
      const strokeW = Math.max(0, parseStyleNum(props['stroke-width'], 1));
      const cap = (props['stroke-linecap'] || '').toLowerCase();
      const join = (props['stroke-linejoin'] || '').toLowerCase();
      const opacity = Math.max(0, Math.min(1, props.opacity == null ? 1 : props.opacity));
      const fillOpacity = Math.max(0, Math.min(1, parseStyleNum(props['fill-opacity'], 1) * opacity));
      const strokeOpacity = Math.max(0, Math.min(1, parseStyleNum(props['stroke-opacity'], 1) * opacity));
      const sc = strokeColor(strokePaint);
      const boolFn = (typeof booleanShapes === 'function') ? booleanShapes : (SH && SH.booleanShapes);
      const isPattern = !!(fillPaint && fillPaint.type === 'url' && patternDefs[fillPaint.id]);
      for (const s of parts) {
        let toPush = [];
        const probe = cloneShapeBasic(s);
        applyMatrixToShape(probe, mat);
        const hintBounds = SH.shapeBounds(probe);
        if (isPattern) {
          const patShapes = getPatternTileShapes(fillPaint.id, probe, mat, fillOpacity);
          if (patShapes && patShapes.length) {
            toPush = patShapes;
            if (sc && strokeW > 0) {
              const outline = cloneShapeBasic(probe);
              outline.fill = null; outline.c = sc; outline.w = strokeW;
              if (['butt', 'round', 'square'].includes(cap)) outline.cap = cap;
              if (['miter', 'round', 'bevel'].includes(join)) outline.join = join;
              if (strokeOpacity < 1) outline.sA = strokeOpacity;
              toPush.push(outline);
            }
          }
        }
        if (!toPush.length) {
          const f = resolveFillPaint(fillPaint, s, mat);
          if (f) { s.fill = f; s.closed = true; }
          s.c = 'none'; s.w = 0;
          if (sc && strokeW > 0) {
            s.c = sc; s.w = strokeW;
            if (['butt', 'round', 'square'].includes(cap)) s.cap = cap;
            if (['miter', 'round', 'bevel'].includes(join)) s.join = join;
          }
          if (f && fillOpacity < 1) s.fillA = fillOpacity;
          if (s.w > 0 && strokeOpacity < 1) s.sA = strokeOpacity;
          if (mat) applyMatrixToShape(s, mat);
          toPush = [s];
        }
        // Clip path and mask: boolean-intersect each produced shape with the clipping geometry.
        const clipShapes = resolveClipShapes(el, hintBounds, false);
        const maskShapes = resolveClipShapes(el, hintBounds, true);
        for (const [defShapes, isMask] of [[clipShapes, false], [maskShapes, true]]) {
          if (!defShapes || !defShapes.length) continue;
          const next = [];
          for (const sh of toPush) {
            if (boolFn && sh.closed) {
              try {
                let pieces = [sh];
                for (const cs of defShapes) {
                  const after = [];
                  for (const piece of pieces) {
                    const res = boolFn([piece, cs], 'intersect', { steps: 20 });
                    if (res && res.ok) {
                      for (const r of (res.shapes || [])) {
                        const rb = SH.shapeBounds(r);
                        if (!(rb.w > 0.01 && rb.h > 0.01)) continue;
                        r.c = piece.c; r.w = piece.w; r.fill = piece.fill; r.fillA = piece.fillA; r.sA = piece.sA;
                        r.cap = piece.cap; r.join = piece.join; r.closed = piece.closed;
                        after.push(r);
                      }
                    } else {
                      after.push(piece);
                    }
                  }
                  pieces = after;
                  if (!pieces.length) break;
                }
                for (const piece of pieces) next.push(piece);
              } catch (_) { next.push(sh); }
            } else next.push(sh);
          }
          if (next.length) toPush = next;
          else {
            out.__warnings.push('SVG ' + (isMask ? 'mask' : 'clipPath') + ' produced no visible result for a shape (skipped).');
            toPush = [];
          }
        }
        for (const ps of toPush) out.push(ps);
      }
    }

    function mergeProps(base, over) {
      if (!over) return base;
      const m = Object.assign({}, base);
      for (const k of INHERIT) {
        const v = over[k];
        if (v !== undefined && String(v).trim() !== '') m[k] = v;
      }
      return m;
    }

    function shapeFromElementSimple(el) {
      if (!el || !el.tagName) return null;
      const tag = String(el.tagName).toLowerCase();
      let d = '';
      if (tag === 'path') d = el.getAttribute('d') || '';
      else if (tag === 'rect') { const x=parseStyleNum(el.getAttribute('x'),0), y=parseStyleNum(el.getAttribute('y'),0), w=parseStyleNum(el.getAttribute('width'),0), h=parseStyleNum(el.getAttribute('height'),0); d=`M ${x} ${y} H ${x+w} V ${y+h} H ${x} Z`; }
      else if (tag === 'circle') { const cxp=parseStyleNum(el.getAttribute('cx'),0), cy=parseStyleNum(el.getAttribute('cy'),0), r=parseStyleNum(el.getAttribute('r'),0); const k=0.5522847498*r; d=`M ${cxp-r} ${cy} C ${cxp-r} ${cy-k} ${cxp-k} ${cy-r} ${cxp} ${cy-r} C ${cxp+k} ${cy-r} ${cxp+r} ${cy-k} ${cxp+r} ${cy} C ${cxp+r} ${cy+k} ${cxp+k} ${cy+r} ${cxp} ${cy+r} C ${cxp-k} ${cy+r} ${cxp-r} ${cy+k} ${cxp-r} ${cy} Z`; }
      else if (tag === 'ellipse') { const cxp=parseStyleNum(el.getAttribute('cx'),0), cy=parseStyleNum(el.getAttribute('cy'),0), rx=parseStyleNum(el.getAttribute('rx'),0), ry=parseStyleNum(el.getAttribute('ry'),0); const kx=0.5522847498*rx, ky=0.5522847498*ry; d=`M ${cxp-rx} ${cy} C ${cxp-rx} ${cy-ky} ${cxp-kx} ${cy-ry} ${cxp} ${cy-ry} C ${cxp+kx} ${cy-ry} ${cxp+rx} ${cy-ky} ${cxp+rx} ${cy} C ${cxp+rx} ${cy+ky} ${cxp+kx} ${cy+ry} ${cxp} ${cy+ry} C ${cxp-kx} ${cy+ry} ${cxp-rx} ${cy+ky} ${cxp-rx} ${cy} Z`; }
      else if (tag === 'polygon' || tag === 'polyline') { const pts = String(el.getAttribute('points')||'').trim().split(/[\s,]+/).map(Number).filter(Number.isFinite); if (pts.length>=4){ d=`M ${pts[0]} ${pts[1]}`; for(let k=2;k<pts.length;k+=2) d+=` L ${pts[k]} ${pts[k+1]}`; if(tag==='polygon') d+=' Z'; } }
      if (!d) return null;
      const subs = (SH.parsePathD || parsePathD)(d);
      return subs && subs[0] ? subs[0] : null;
    }
    function resolveClipShapes(el, shapeBoundsHint, maskMode) {
      try {
        const what = maskMode ? 'mask' : 'clipPath';
        const propName = maskMode ? 'mask' : 'clip-path';
        function findRef(node) {
          let cur = node;
          const styleRe = maskMode
            ? /(?:^|[;\s])mask\s*:\s*url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)/i
            : /(?:^|[;\s])clip-path\s*:\s*url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)/i;
          while (cur && cur.getAttribute) {
            const styleRaw = String(cur.getAttribute('style') || '');
            const raw = String(cur.getAttribute(propName) || (maskMode ? cur.getAttribute('mask') : cur.getAttribute('clipPath')) || '').trim();
            const m = raw.match(/url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)/i) || styleRaw.match(styleRe);
            if (m) return m[1];
            if (cur === svgRoot) break;
            cur = cur.parentNode;
          }
          return '';
        }
        const refId = findRef(el);
        if (!refId) return null;
        const cp = getById(refId);
        if (!cp) { out.__warnings.push('SVG ' + what + ' #' + refId + ' not found.'); return null; }
        const units = String(cp.getAttribute(maskMode ? 'maskContentUnits' : 'clipPathUnits') || 'userSpaceOnUse').trim();
        const clipParts = [];
        function collect(node, mat, depth) {
          if (!node || !node.tagName || depth > 12) return;
          const tag = String(node.tagName).toLowerCase();
          const local = matMul(mat, nodeTransform(node));
          if (isShapeTag(tag)) {
            const cs = shapeFromElementSimple(node);
            if (!cs) return;
            if (maskMode) {
              const pr = computedProps(node);
              if (pr.display === 'none' || pr.visibility === 'hidden') return;
              if (pr.opacity != null && +pr.opacity <= 0) return;
              const fp = parsePaint(pr.fill != null ? pr.fill : '#000000');
              if (!fp || fp.type === 'none') return;
              if (fp.type === 'color' && /^(#000(?:000)?|#000000ff|black|rgb\(\s*0\s*,\s*0\s*,\s*0\s*\))$/i.test(String(fp.color || '').trim())) return;
            }
            applyMatrixToShape(cs, local);
            cs.closed = true;
            if (!cs.fill) cs.fill = { type: 'solid', color: '#000' };
            clipParts.push(cs);
          } else if (tag === 'use') {
            const href = parseHref(node);
            const ref = href.startsWith('#') ? getById(href.slice(1)) : null;
            if (ref) {
              const rx = parseStyleNum(node.getAttribute('x'), 0), ry = parseStyleNum(node.getAttribute('y'), 0);
              const um = (rx || ry) ? matMul(local, [1, 0, 0, 1, rx, ry]) : local;
              collect(ref, um, depth + 1);
            }
          } else if (tag === 'g' || tag === 'svg' || tag === 'symbol' || tag === 'a') {
            const kids = Array.from(node.children || []);
            for (let ki = 0; ki < kids.length; ki++) collect(kids[ki], local, depth + 1);
          }
        }
        let baseMat = [1, 0, 0, 1, 0, 0];
        if (units === 'objectBoundingBox') {
          const bb = shapeBoundsHint;
          if (!bb || !(bb.w > 0) || !(bb.h > 0)) { out.__warnings.push('SVG ' + what + ' objectBoundingBox needs shape bounds (skipped).'); return null; }
          baseMat = [bb.w, 0, 0, bb.h, bb.x, bb.y];
        } else if (units !== 'userSpaceOnUse') {
          out.__warnings.push('SVG ' + what + ' units "' + units + '" not supported (skipped).');
          return null;
        }
        const kids = Array.from(cp.children || []).filter(function (n) { return n && n.tagName; });
        if (!kids.length) { out.__warnings.push('SVG ' + what + ' was empty (skipped).'); return null; }
        for (let ki = 0; ki < kids.length; ki++) collect(kids[ki], baseMat, 0);
        if (!clipParts.length) return null;
        if (clipParts.length === 1) return [clipParts[0]];
        // SVG clipPath/mask geometry is the union of its children (basic).
        const _boolFn2 = (typeof booleanShapes === 'function') ? booleanShapes : (SH && typeof SH.booleanShapes === 'function' ? SH.booleanShapes : null);
        if (_boolFn2) {
          try {
            let unioned = [clipParts[0]];
            for (let i = 1; i < clipParts.length; i++) {
              const res = _boolFn2(unioned.concat([clipParts[i]]), 'union', { steps: 20 });
              if (res && res.ok && Array.isArray(res.shapes) && res.shapes.length) unioned = res.shapes;
              else unioned.push(clipParts[i]);
            }
            return unioned;
          } catch (_) { return clipParts; }
        }
        return clipParts;
      } catch (_) { return null; }
    }

    function cumulativeMat(el) {
      const mats = [];
      let curEl = el;
      while (curEl && curEl.getAttribute) {
        const t = curEl.getAttribute('transform');
        if (t) mats.push(parseSVGTransform(t));
        if (curEl === svgRoot) break;
        curEl = curEl.parentNode;
        if (!curEl || curEl.nodeType === 9) break;
      }
      let m = svgRootMat.slice ? svgRootMat.slice() : [1,0,0,1,0,0];
      for (let i = mats.length - 1; i >= 0; i--) m = matMul(m, mats[i]);
      // include nested svg viewBox for ancestors between el and root
      // (best-effort: if an ancestor svg has viewBox and size, apply it)
      return m;
    }

    // Editable text objects for <text>/<tspan> (unless callers explicitly request glyph outlines).
    if (!outlineTextMode) {
      try {
        const txtObjs = collectSVGTextObjects();
        if (txtObjs.length) out.__textObjects = txtObjs;
      } catch (_) {}
    }
    // Basic SVG filter primitive collection (mapped to layer FX by the import dialog).
    try {
      const seenFilters = {};
      const agg = { blur: 0, shadow: null, unsupported: [] };
      const fEls = Array.from(doc.querySelectorAll('*'));
      for (const fe of fEls) {
        let ref = '';
        const attr = String(fe.getAttribute('filter') || '');
        const m1 = attr.match(/url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)/i);
        if (m1) ref = m1[1];
        if (!ref) {
          const st = String(fe.getAttribute('style') || '');
          const m2 = st.match(/(?:^|[;\s])filter\s*:\s*url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)/i);
          if (m2) ref = m2[1];
        }
        if (!ref || seenFilters[ref]) continue;
        seenFilters[ref] = 1;
        const fdef = getById(ref);
        if (!fdef) { warnings.push('SVG filter #' + ref + ' not found.'); continue; }
        const fx = parseSVGFilterEffects(fdef);
        if (fx.blur > agg.blur) agg.blur = fx.blur;
        if (fx.shadow && !agg.shadow) agg.shadow = fx.shadow;
        for (const u of fx.unsupported) if (agg.unsupported.indexOf(u) < 0) agg.unsupported.push(u);
      }
      if (Object.keys(seenFilters).length) {
        out.__layerFilters = agg;
        if (agg.unsupported.length) warnings.push('SVG filter primitives without a layer-FX mapping were skipped: ' + agg.unsupported.join(', ') + '.');
      }
    } catch (_) {}

    for (const item of nodes) {
      const el = item.el;
      const tag = el.tagName.toLowerCase();
      const mat = item.mat || [1,0,0,1,0,0];
      let props = computedProps(el);
      if (item.extraStyle) props = mergeProps(props, computedProps(item.extraStyle));
      if (tag === 'path') addShape(el.getAttribute('d'), el, mat, props);
      else if (tag === 'rect') {
        const x=parseStyleNum(el.getAttribute('x'),0), y=parseStyleNum(el.getAttribute('y'),0), w=parseStyleNum(el.getAttribute('width'),0), h=parseStyleNum(el.getAttribute('height'),0);
        addShape(`M ${x} ${y} H ${x+w} V ${y+h} H ${x} Z`, el, mat, props);
      } else if (tag === 'circle') {
        const cxp=parseStyleNum(el.getAttribute('cx'),0), cy=parseStyleNum(el.getAttribute('cy'),0), r=parseStyleNum(el.getAttribute('r'),0);
        const k=0.5522847498*r;
        addShape(`M ${cxp-r} ${cy} C ${cxp-r} ${cy-k} ${cxp-k} ${cy-r} ${cxp} ${cy-r} C ${cxp+k} ${cy-r} ${cxp+r} ${cy-k} ${cxp+r} ${cy} C ${cxp+r} ${cy+k} ${cxp+k} ${cy+r} ${cxp} ${cy+r} C ${cxp-k} ${cy+r} ${cxp-r} ${cy+k} ${cxp-r} ${cy} Z`, el, mat, props);
      } else if (tag === 'ellipse') {
        const cxp=parseStyleNum(el.getAttribute('cx'),0), cy=parseStyleNum(el.getAttribute('cy'),0), rx=parseStyleNum(el.getAttribute('rx'),0), ry=parseStyleNum(el.getAttribute('ry'),0);
        const kx=0.5522847498*rx, ky=0.5522847498*ry;
        addShape(`M ${cxp-rx} ${cy} C ${cxp-rx} ${cy-ky} ${cxp-kx} ${cy-ry} ${cxp} ${cy-ry} C ${cxp+kx} ${cy-ry} ${cxp+rx} ${cy-ky} ${cxp+rx} ${cy} C ${cxp+rx} ${cy+ky} ${cxp+kx} ${cy+ry} ${cxp} ${cy+ry} C ${cxp-kx} ${cy+ry} ${cxp-rx} ${cy+ky} ${cxp-rx} ${cy} Z`, el, mat, props);
      } else if (tag === 'line') {
        const x1=parseStyleNum(el.getAttribute('x1'),0), y1=parseStyleNum(el.getAttribute('y1'),0), x2=parseStyleNum(el.getAttribute('x2'),0), y2=parseStyleNum(el.getAttribute('y2'),0);
        const lineProps = Object.assign({}, props, { fill: 'none' });
        addShape(`M ${x1} ${y1} L ${x2} ${y2}`, el, mat, lineProps);
      } else if (tag === 'polyline' || tag === 'polygon') {
        const pts = String(el.getAttribute('points')||'').trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
        if (pts.length >= 4) {
          let d = `M ${pts[0]} ${pts[1]}`; for (let k=2;k<pts.length;k+=2) d += ` L ${pts[k]} ${pts[k+1]}`; if (tag==='polygon') d += ' Z';
          addShape(d, el, mat, props);
        }
      }
    }
    // Best-effort SVG <text> to outline conversion (requires a loaded glyph font).
    try {
      const textEls = Array.isArray(out.__textJobs) ? out.__textJobs : [];
      if (textEls.length) {
        if (!_glyphFont) {
          out.__warnings.push('SVG text (' + textEls.length + ') needs a loaded glyph font for outline conversion. Load a font (Text to outlines / Load font) then import again, or convert text to outlines in your SVG editor.');
        } else {
          let converted = 0;
          for (const te of textEls) {
            try {
              const mat = cumulativeMat(te);
              const props = computedProps(te);
              const fill = (props.fill === 'none') ? null : (props.fill || '#16202b');
              const stroke = (props.stroke && props.stroke !== 'none') ? props.stroke : (fill ? fill : '#16202b');
              const fontSize = parseStyleNum(props['font-size'], 0) || parseStyleNum(te.getAttribute('font-size'), 16) || 16;
              const xAttr = parseStyleNum(te.getAttribute('x'), 0);
              const yAttr = parseStyleNum(te.getAttribute('y'), 0);
              const anchor = (props['text-anchor'] || te.getAttribute('text-anchor') || 'start').trim();
              // gather tspans or direct text
              let items = [];
              const tspans = Array.from(te.querySelectorAll('tspan'));
              if (tspans.length) {
                for (const ts of tspans) {
                  const tx = ts.getAttribute('x') != null ? parseStyleNum(ts.getAttribute('x'), xAttr) : xAttr;
                  const ty = ts.getAttribute('y') != null ? parseStyleNum(ts.getAttribute('y'), yAttr) : yAttr;
                  const dx = parseStyleNum(ts.getAttribute('dx'), 0);
                  const dy = parseStyleNum(ts.getAttribute('dy'), 0);
                  items.push({ text: String(ts.textContent || ''), x: tx + dx, y: ty + dy, fs: parseStyleNum(ts.getAttribute('font-size'), fontSize) || fontSize });
                }
              } else {
                items.push({ text: String(te.textContent || ''), x: xAttr, y: yAttr, fs: fontSize });
              }
              for (const it of items) {
                const line = String(it.text || '').replace(/\s+/g, ' ').trim();
                if (!line) continue;
                let x = +it.x || 0;
                const y = +it.y || 0; // SVG text y is baseline
                if (anchor === 'middle' || anchor === 'end') {
                  const w = _glyphFont.getAdvanceWidth(line, it.fs);
                  if (anchor === 'middle') x -= w / 2; else x -= w;
                }
                const pathObj = _glyphFont.getPath(line, x, y, it.fs);
                const shapes = glyphPathToShapes(pathObj, { color: stroke, fill: fill || stroke, strokeW: Math.max(0.5, it.fs * 0.03) });
                for (const s of shapes) {
                  // apply text opacity/fill/stroke from props
                  if (fill) s.fill = fill; else { s.fill = null; s.closed = false; }
                  if (props.stroke && props.stroke !== 'none') { s.c = props.stroke; s.w = parseStyleNum(props['stroke-width'], Math.max(0.5, it.fs * 0.03)); }
                  else { s.c = fill || stroke; s.w = Math.max(0.5, it.fs * 0.03); }
                  if (mat) applyMatrixToShape(s, mat);
                  out.push(s);
                  converted++;
                }
              }
            } catch (e) { out.__warnings.push('SVG text outline conversion failed for one text element.'); }
          }
          if (converted) out.__warnings.push('Converted SVG text to outlines using loaded font "' + (_glyphFontName || 'font') + '" (' + converted + ' shapes). Verify font match.');
          else out.__warnings.push('SVG text was found but no outline shapes were produced (load a matching font first).');
        }
      }
    } catch (_) {}
    try { delete out.__textJobs; } catch (_) {}

    if (out.__warnings && out.__warnings.length > 4) out.__warnings = out.__warnings.slice(0, 4);
    return out;
  }
  window.__importSVGText = importSVGText;

  function importSVGDialog() {
    if (window.__procBlock && window.__procBlock()) return;
    if (typeof pre === 'function' && pre()) return;
    const inp = document.createElement('input'); inp.type='file'; inp.accept='.svg,image/svg+xml';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      try {
        const text = await f.text();
        const outlineEl = document.getElementById('vsSvgOutline');
        const shapes = importSVGText(text, { outlineText: !!(outlineEl && outlineEl.checked) });
        const warnings = (shapes && shapes.__warnings) ? shapes.__warnings : [];
        const textObjs = (shapes && Array.isArray(shapes.__textObjects)) ? shapes.__textObjects : [];
        const layerFilters = (shapes && shapes.__layerFilters) ? shapes.__layerFilters : null;
        if (!shapes.length && !textObjs.length) {
          flashMsg(warnings.length ? warnings[0] : 'No supported SVG vector paths found');
          if (warnings.length > 1) console.warn('[SVG import]', warnings.join(' | '));
          return;
        }
        let changed = false;
        if (shapes.length) {
          if (typeof vecPush === 'function') vecPush();
          const list = vlistFor(cur.f, cur.l, true);
          for (const s of shapes) list.push(s);
          if (typeof PATH !== 'undefined') { PATH.sel = Math.max(0, list.length - shapes.length); PATH.node = -1; }
          if (typeof window.__updateVecSelList === 'function') window.__updateVecSelList();
          changed = true;
        }
        if (textObjs.length) {
          if (!frames[cur.f].txt) frames[cur.f].txt = [];
          for (const to of textObjs) {
            const obj = Object.assign({}, to, {
              id: 'txt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
              layer: cur.l, dynamic: false
            });
            frames[cur.f].txt.push(obj);
            window.__selTextId = obj.id;
          }
          if (typeof thumb === 'function') thumb(cur.f);
          changed = true;
        }
        if (layerFilters) {
          const lm = (typeof LM !== 'undefined' && LM && LM[cur.l]) ? LM[cur.l] : null;
          if (lm && lm.type !== 'folder' && !lm.guide) {
            if (layerFilters.blur > 0) lm.blur = Math.max(+lm.blur || 0, Math.min(80, +layerFilters.blur));
            if (layerFilters.shadow) {
              lm.shadow = Math.max(+lm.shadow || 0, Math.max(0.05, Math.min(1, +layerFilters.shadow.alpha || 1)));
              lm.sx = +layerFilters.shadow.dx || 0;
              lm.sy = +layerFilters.shadow.dy || 0;
              if (layerFilters.shadow.color) lm.shadowColor = layerFilters.shadow.color;
            }
            if (window.__fxStackSyncLegacy) {
              if (layerFilters.blur > 0) window.__fxStackSyncLegacy(lm, 'blur');
              if (layerFilters.shadow) window.__fxStackSyncLegacy(lm, 'shadow');
            }
            if (window.__renderFilterStackUI) window.__renderFilterStackUI();
          }
        }
        if (typeof save === 'function') save();
        if (typeof sync === 'function') sync();
        const parts = [];
        if (shapes.length) parts.push(shapes.length + ' shape(s)');
        if (textObjs.length) parts.push(textObjs.length + ' text object(s)');
        if (layerFilters && (layerFilters.blur > 0 || layerFilters.shadow)) parts.push('layer filter(s)');
        const msg = 'Imported ' + parts.join(' + ') + ' from SVG' + (warnings.length ? ' (warning: ' + warnings[0] + ')' : '');
        flashMsg(msg);
        if (warnings.length) console.warn('[SVG import]', warnings.join(' | '));
      } catch (e) { console.error(e); flashMsg('SVG import failed'); }
    };
    inp.click();
  }
  window.__importSVGDialog = importSVGDialog;

  /* ------------------------- post-57 C11: Ink bottle panel/workflow ------------------------- */
  let _inkPickedStops = null;
  function inkVecSelectedIdxs(list) {
    if (!Array.isArray(list) || !list.length) return [];
    const P = (typeof PATH !== 'undefined') ? PATH : (window.__PATH || null);
    if (!P) return [];
    let arr = [];
    if (Array.isArray(P.sels) && P.sels.length) arr = P.sels.slice();
    else if (Number.isInteger(P.sel) && P.sel >= 0 && P.sel < list.length) arr = [P.sel];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const idx = Math.floor(+arr[i]);
      if (idx >= 0 && idx < list.length && !seen.has(idx)) { seen.add(idx); out.push(idx); }
    }
    return out;
  }
  function _setInkMode(mode) {
    const sel = $('inkMode'); if (sel) sel.value = mode;
    const chk = $('inkFill'); if (chk) chk.checked = (mode === 'both' || mode === 'fill');
  }
  function readInkStyleFromUI() {
    const colEl = $('col');
    const szEl = $('sz');
    const col = (colEl && colEl.value) || ((typeof color === 'string' && color) ? color : '#16202b');
    const strokeW = (szEl && +szEl.value > 0) ? +szEl.value : ((typeof size === 'number' && size > 0) ? size : 6);
    const cap = ($('vsCap') && $('vsCap').value) || 'round';
    const join = ($('vsJoin') && $('vsJoin').value) || 'round';
    const ts = $('vsTaperStart'), te = $('vsTaperEnd');
    const modeEl = $('inkMode');
    let mode = (modeEl && modeEl.value) || (($('inkFill') && $('inkFill').checked) ? 'both' : 'stroke');
    const kind = ($('vsFillType') && $('vsFillType').value) || 'solid';
    const a = ($('vsColorA') && $('vsColorA').value) || col;
    const b = ($('vsColorB') && $('vsColorB').value) || a;
    const ang = Number.isFinite(+($('vsAngle') && $('vsAngle').value)) ? +$('vsAngle').value : 0;
    const style = {
      mode: mode, c: col, w: strokeW, cap: cap, join: join,
      taperStart: ts ? (+ts.value || 1) : 1,
      taperEnd: te ? (+te.value || 1) : 1,
      fillType: kind, colorA: a, colorB: b, angle: ang
    };
    if (kind === 'linear' || kind === 'radial') {
      if (_inkPickedStops && _inkPickedStops.length) {
        style.stops = JSON.parse(JSON.stringify(_inkPickedStops));
      } else {
        const ss = selectedVectorShapeList();
        for (let i = 0; i < ss.length; i++) {
          const f = ss[i] && ss[i].fill;
          if (f && f.type === kind && Array.isArray(f.stops) && f.stops.length) {
            style.stops = JSON.parse(JSON.stringify(f.stops));
            break;
          }
        }
      }
    }
    return style;
  }
  function _inkApplyToIdxs(idxs, style, labelPrefix) {
    if (window.__procBlock && window.__procBlock()) return { ok: false, applied: 0 };
    if (typeof cur === 'undefined' || typeof frames === 'undefined') return { ok: false, applied: 0 };
    if (typeof pre === 'function' && pre()) return { ok: false, applied: 0 };
    const list = vlistFor(cur.f, cur.l, false);
    if (!list.length) { flashMsg('Ink bottle: draw a vector shape first'); return { ok: false, applied: 0 }; }
    if (typeof vecPush === 'function') vecPush();
    const res = SH.applyInkBottleToShapes(list, idxs, style, { mode: style.mode });
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof window.__updateVecSelList === 'function') window.__updateVecSelList();
    if (typeof window.__syncVecStopsUI === 'function') window.__syncVecStopsUI();
    if (typeof render === 'function') render();
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    const label = style.mode === 'clear' ? 'fill cleared' : (style.mode === 'fill' ? 'fill applied' : (style.mode === 'both' ? 'stroke+fill applied' : 'stroke applied'));
    flashMsg((labelPrefix || 'Ink bottle') + ': ' + label + ' on ' + res.count + ' shape' + (res.count === 1 ? '' : 's'));
    syncInkUI();
    return { ok: true, applied: res.count, changed: res.changed, indices: res.indices, mode: style.mode };
  }
  function applyInkBottleAt(p) {
    if (typeof cur === 'undefined' || typeof frames === 'undefined') return { ok: false, applied: 0 };
    if (typeof isRig === 'function' && isRig(cur.l)) { flashMsg('Ink bottle: select a vector/raster drawing layer (not rig)'); return { ok: false, applied: 0 }; }
    const list = vlistFor(cur.f, cur.l, false);
    const hit = SH.inkBottleHitTest(list, p.x, p.y);
    if (hit < 0) { flashMsg('Ink bottle: click a vector shape (use Vector tool to draw one)'); return { ok: false, applied: 0 }; }
    const P = (typeof PATH !== 'undefined') ? PATH : (window.__PATH || null);
    let idxs = [hit];
    if (P && Array.isArray(P.sels) && P.sels.indexOf(hit) >= 0 && P.sels.length > 1) idxs = P.sels.slice();
    const style = readInkStyleFromUI();
    return _inkApplyToIdxs(idxs, style, 'Ink bottle');
  }
  function applyInkFromPanel() {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof frames === 'undefined') return false;
    if (typeof pre === 'function' && pre()) return false;
    const list = vlistFor(cur.f, cur.l, false);
    if (!list.length) { flashMsg('Ink bottle: draw a vector shape first'); return false; }
    const target = ($('inkTarget') && $('inkTarget').value) || 'selected';
    const idxs = target === 'all' ? list.map(function (_, i) { return i; }) : inkVecSelectedIdxs(list);
    if (!idxs.length) { flashMsg('Ink bottle: select a vector shape (or set Target to All shapes)'); return false; }
    const style = readInkStyleFromUI();
    const res = _inkApplyToIdxs(idxs, style, 'Ink bottle');
    return !!res.ok;
  }
  function pickInkStyleFromSelected() {
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Ink bottle: select a vector shape to pick its style'); return false; }
    const style = SH.inkStyleFromShape(ss[0]);
    if (!style) return false;
    const set = function (id, val) { const el = $(id); if (el && val != null) el.value = String(val); };
    if ($('col')) { $('col').value = style.c; try { color = style.c; } catch (_) {} }
    if ($('sz')) {
      $('sz').value = String(style.w);
      const szv = $('szv'); if (szv) szv.textContent = String(style.w);
      try { size = +style.w; } catch (_) {}
    }
    set('vsCap', style.cap); set('vsJoin', style.join);
    set('vsTaperStart', style.taperStart); set('vsTaperEnd', style.taperEnd);
    set('vsFillType', style.fillType); set('vsColorA', style.colorA); set('vsColorB', style.colorB); set('vsAngle', style.angle);
    _inkPickedStops = (style.stops && style.stops.length) ? JSON.parse(JSON.stringify(style.stops)) : null;
    _setInkMode(style.fillType !== 'none' ? 'both' : 'stroke');
    if (typeof window.__syncVecStopsUI === 'function') window.__syncVecStopsUI();
    syncInkUI();
    flashMsg('Ink bottle: picked style from shape' + (style.fillType !== 'none' ? ' (stroke+fill)' : ' (stroke)'));
    return true;
  }
  function syncInkUI() {
    const info = $('inkInfo');
    if (!info) return;
    let n = 0, selN = 0;
    try {
      const list = vlistFor(cur.f, cur.l, false);
      n = list.length;
      selN = inkVecSelectedIdxs(list).length;
    } catch (_) {}
    const mode = ($('inkMode') && $('inkMode').value) || 'stroke';
    const target = ($('inkTarget') && $('inkTarget').value) || 'selected';
    info.textContent = 'Ink bottle: mode ' + mode + ', target ' + target + ' - ' + selN + ' selected / ' + n + ' shape(s)';
  }
  window.__applyInkBottleAt = applyInkBottleAt;
  window.__inkBottleApply = applyInkFromPanel;
  window.__inkBottlePick = pickInkStyleFromSelected;
  window.__inkBottleStyle = readInkStyleFromUI;
  window.__syncInkUI = syncInkUI;

  /* ------------------------------ side panel UI ------------------------------ */
  function injectUI() {
    const side = document.getElementById('side');
    if (!side || document.getElementById('vecShapePanel')) return;
    const wrap = document.createElement('div');
    wrap.id = 'vecShapePanel';
    wrap.innerHTML =
      '<h4>Vector shapes &amp; SVG</h4>' +
      '<div id="vecShapeSelBox" style="margin-top:4px"></div>' +
      '<div class="rigRow"><label style="flex:1">Fill type<select id="vsFillType"><option value="solid">Solid</option><option value="linear">Linear gradient</option><option value="radial">Radial gradient</option><option value="none">None</option></select></label></div>' +
      '<div class="rigRow"><label>Color A<input type="color" id="vsColorA" value="#3e9fe8"></label><label>Color B<input type="color" id="vsColorB" value="#6e56cf"></label><label>Angle<input type="number" id="vsAngle" value="0" min="-360" max="360" style="width:56px"></label></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-top:4px"><button id="vsFillApply">Apply fill</button><button id="vsFillClear">Clear fill</button><button id="vsSvgFrame">SVG frame</button><button id="vsSvgSeq">SVG seq</button></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-top:4px"><button id="vsSvgAnim" title="Export animated SVG (SMIL tweens for keyed vector layers, frame-flip fallback) for selected frame range">SVG anim</button><button id="vsSvgImport">Import SVG</button><button id="vsCopyPath" title="Copy selected vector shape as SVG path d">Copy path</button><button id="vsAlignL" title="Align selected shapes left">Align L</button></div>' +
      '<div class="rigRow" style="margin-top:4px"><label title="Convert incoming SVG text to vector outlines when a glyph font is loaded; otherwise text imports as editable text objects"><input type="checkbox" id="vsSvgOutline"> Outline SVG text</label><label title="Round coordinates, strip metadata/comments/empty groups and dedupe defs for SVG frame, sequence and animated export"><input type="checkbox" id="vsSvgOpt"> Optimize SVG</label><label>Precision<input type="number" id="vsSvgPrec" value="2" min="0" max="8" step="1" style="width:56px"></label></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-top:4px"><button id="vsAlignHC" title="Align selected shapes horizontal center">Align HC</button><button id="vsAlignR" title="Align selected shapes right">Align R</button><button id="vsAlignT" title="Align selected shapes top">Align T</button><button id="vsAlignVC" title="Align selected shapes vertical center">Align VC</button></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:4px"><button id="vsAlignB" title="Align selected shapes bottom">Align B</button><button id="vsDistH" title="Distribute selected shapes horizontally">Dist H</button><button id="vsDistV" title="Distribute selected shapes vertically">Dist V</button></div>' +
      '<div id="vsStopsBox" style="margin-top:4px"><div style="color:var(--mu);font-size:11px">Gradient stops</div><div id="vsStopsList"></div><div class="btn-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:2px"><button id="vsStopAdd">Add stop</button><button id="vsStopReset">Reset to 2 stops</button></div><span id="vsStopsInfo" style="color:var(--mu);font-size:11px"></span></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-top:4px"><button id="vsCenter">Center</button><button id="vsFlipH">Flip H</button><button id="vsFlipV">Flip V</button><button id="vsSwap">Swap</button></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:4px"><button id="vsPick">Pick</button><button id="vsFitFill" title="Fit gradient fill to selected shape bounds">Fit fill</button><button id="vsResetFill" title="Reset gradient fill to shape defaults">Reset fill</button></div>' +
      '<div class="rigRow" style="margin-top:4px"><label>Cap<select id="vsCap" style="width:72px"><option value="round">Round</option><option value="butt">Butt</option><option value="square">Square</option></select></label><label>Join<select id="vsJoin" style="width:72px"><option value="round">Round</option><option value="miter">Miter</option><option value="bevel">Bevel</option></select></label></div>' +
      '<div class="rigRow" style="margin-top:4px"><label>Taper start<input type="number" id="vsTaperStart" value="1" min="0.05" max="2" step="0.05" style="width:58px"></label><label>Taper end<input type="number" id="vsTaperEnd" value="1" min="0.05" max="2" step="0.05" style="width:58px"></label></div>' +
      '<div class="btn-grid" style="grid-template-columns:1fr;margin-top:4px"><button id="vsStrokeApply">Apply stroke</button></div>' +
      '<div class="rigRow" style="margin-top:4px"><label>Width profile<select id="vsWidthProfile" style="width:96px"><option value="uniform">Uniform</option><option value="startThin">Start thin</option><option value="endThin">End thin</option><option value="bothThin">Both thin</option><option value="pressure">Pressure</option></select></label></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:4px"><button id="vsWidthApply">Apply profile</button><button id="vsWidthTool" title="Switch to dedicated Width tool: click nodes/width handles on the canvas or drag the graph">Width tool (W)</button></div>' +
      '<div class="rigRow" style="margin-top:4px"><label>Node<select id="vsWidthNode" style="width:54px"></select></label><label>Width<input type="range" id="vsWidthMul" min="0.05" max="3" step="0.05" value="1" style="width:106px"><span id="vsWidthVal" style="display:inline-block;min-width:30px">1.00</span></label></div>' +
      '<canvas id="vsWidthGraph" width="240" height="90" style="width:100%;height:90px;background:#10161d;border:1px solid #263341;border-radius:6px;margin-top:4px;cursor:crosshair" title="Width graph: click or drag to set per-node width (0.05x-3x); cyan = node widths, amber = effective width with taper"></canvas>' +
      '<div id="vsWidthGraphInfo" style="color:var(--mu);font-size:11px;margin-top:2px">Width graph: select a vector shape</div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:4px"><button id="vsWidthReset">Reset widths</button><button id="vsWidthRev">Reverse</button><button id="vsWidthSmooth">Smooth</button></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:4px"><button id="vsWidthCopy">Copy widths</button><button id="vsWidthPaste">Paste widths</button><button id="vsWidthAll">All = node</button></div>' +
      '<canvas id="vsWidthPreview" width="240" height="46" style="width:100%;height:46px;background:#10161d;border:1px solid #263341;border-radius:6px;margin-top:4px" title="Pressure/taper preview: current cap, join, taper and width profile"></canvas>' +
      '<div style="font-weight:600;font-size:11px;margin-top:6px">Vector brush library</div>' +
      '<div class="rigRow" style="margin-top:2px"><label style="flex:1">Brush<select id="vsBrushSel" style="width:100%"></select></label></div>' +
      '<div class="rigRow" style="margin-top:2px"><label style="flex:1">Name<input type="text" id="vsBrushName" maxlength="40" placeholder="My brush" style="width:100%"/></label></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:4px"><button id="vsBrushApply" title="Apply the selected library brush to selected vector shapes and new strokes">Apply brush</button><button id="vsBrushSave" title="Save current cap/join/taper/profile as a named brush (localStorage + project)">Save brush</button><button id="vsBrushDelete" title="Delete the selected saved brush">Delete brush</button></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:4px"><button id="vsSimplify" title="Simplify selected vector path points (keeps shape, removes small jitters)">Simplify</button><button id="vsBrushDefaults" title="Save current cap/join/taper/profile as defaults for new vector brush strokes">Set brush defaults</button></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:4px"><button id="vsUnion" title="Union of selected closed vector shapes">Union</button><button id="vsSubtract" title="Subtract the other selected shapes from the lowest selected shape">Subtract</button><button id="vsIntersect" title="Intersect selected closed vector shapes">Intersect</button></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:4px"><button id="vsShapeTween">Tween range</button><button id="vsShapeCheck">Check compat</button><button id="vsShapePreview">Preview frame</button></div>' +
      '<div class="rigRow" style="margin-top:4px"><label>Shape ease<select id="vsShapeEase" style="width:88px"><option value="linear">Linear</option><option value="easeIn">Ease in</option><option value="easeOut">Ease out</option><option value="easeInOut">Ease in-out</option></select></label><label>Hint<select id="vsHintFrom" style="width:52px"></select>→<select id="vsHintTo" style="width:52px"></select></label></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:4px"><button id="vsHintAdd">Add hint</button><button id="vsHintClear">Clear hints</button></div>' +
      '<div id="vsHintInfo" style="color:var(--mu);font-size:11px;margin-top:4px">Hints: none</div>' +
      '<div style="font-weight:600;font-size:11px;margin-top:8px;border-top:1px solid #263341;padding-top:6px">Ink bottle</div>' +
      '<div class="rigRow" style="margin-top:2px"><label>Mode<select id="inkMode" style="width:96px"><option value="stroke">Stroke</option><option value="fill">Fill</option><option value="both">Stroke + fill</option><option value="clear">Clear fill</option></select></label><label>Target<select id="inkTarget" style="width:112px"><option value="selected">Selected shapes</option><option value="all">All shapes</option></select></label></div>' +
      '<div class="btn-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:4px"><button id="inkApply" title="Apply the current stroke/fill ink style to target shapes">Apply ink</button><button id="inkClearFill" title="Clear fill on target shapes">Clear fill</button><button id="inkPick" title="Pick stroke/fill style from the selected vector shape into the panel controls">Pick style</button><button id="inkTool" title="Activate Ink bottle tool (K): click a vector shape on canvas">Ink tool (K)</button></div>' +
      '<div id="inkInfo" style="color:var(--mu);font-size:11px;margin-top:2px">Ink bottle: mode stroke, target selected</div>';
    const h4s = Array.from(side.children).filter(function (el) { return el.tagName === 'H4'; });
    const anchor = h4s.find(function (h) { return /Audio Waveform/i.test(h.textContent || ''); });
    if (anchor) side.insertBefore(wrap, anchor); else side.appendChild(wrap);
    const bind = function (id, fn) { const el = $(id); if (el) el.onclick = fn; };
    bind('vsFillApply', applyFillToSelected);
    bind('vsFillClear', clearFillSelected);
    bind('vsSvgFrame', exportSVGFrameShow);
    bind('vsSvgSeq', exportSVGSequence);
    bind('vsSvgAnim', exportAnimatedSVG);
    bind('vsSvgImport', importSVGDialog);
    bind('vsCopyPath', copySelectedShapePath);
    bind('vsAlignL', ()=>alignSelectedShapes('left'));
    bind('vsAlignHC', ()=>alignSelectedShapes('hcenter'));
    bind('vsAlignR', ()=>alignSelectedShapes('right'));
    bind('vsAlignT', ()=>alignSelectedShapes('top'));
    bind('vsAlignVC', ()=>alignSelectedShapes('vcenter'));
    bind('vsAlignB', ()=>alignSelectedShapes('bottom'));
    bind('vsDistH', ()=>distributeSelectedShapes('h'));
    bind('vsDistV', ()=>distributeSelectedShapes('v'));
    bind('vsCenter', centerSelectedShape);
    bind('vsFlipH', function(){ flipSelectedShape('x'); });
    bind('vsFlipV', function(){ flipSelectedShape('y'); });
    bind('vsSwap', function(){
      const a=$('vsColorA'), b=$('vsColorB'); if(!a||!b) return; const t=a.value; a.value=b.value; b.value=t; flashMsg('Vector colors swapped');
    });
    bind('vsStrokeApply', applyStrokeToSelected);
    bind('vsShapeTween', shapeTweenRange);
    bind('vsShapeCheck', shapeTweenCheck);
    bind('vsShapePreview', shapeTweenPreview);
    bind('vsHintAdd', addShapeHint);
    bind('vsHintClear', clearShapeHints);
    if ($('vsHintFrom')) $('vsHintFrom').addEventListener('focus', syncShapeHintUI);
    if ($('vsHintTo')) $('vsHintTo').addEventListener('focus', syncShapeHintUI);
    if ($('rf')) $('rf').addEventListener('change', syncShapeHintUI);
    if ($('rt')) $('rt').addEventListener('change', syncShapeHintUI);
    bind('vsWidthApply', applyWidthProfileToSelected);
    bind('vsWidthTool', function(){
      if(typeof setTool==='function') setTool('width');
      flashMsg('Width tool: click a vector node, drag its on-canvas width handle, or drag the width graph.');
      syncVecWidthUI();
    });
    bind('vsWidthReset', resetSelectedWidths);
    bind('vsWidthRev', reverseSelectedWidths);
    bind('vsWidthSmooth', smoothSelectedWidths);
    bind('vsWidthCopy', copySelectedWidths);
    bind('vsWidthPaste', pasteSelectedWidths);
    bind('vsWidthAll', setAllWidthsFromSelectedNode);
    let _vecGraphDrag = false;
    const _gcv = $('vsWidthGraph');
    if (_gcv) {
      _gcv.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        e.preventDefault();
        _vecWidthDrag = false;
        if (_vecGraphApply(e)) {
          _vecGraphDrag = true;
          try { _gcv.setPointerCapture(e.pointerId); } catch (_) {}
        }
      });
      _gcv.addEventListener('pointermove', function (e) {
        if (!_vecGraphDrag) return;
        _vecGraphApply(e);
      });
      const graphUp = function () {
        if (!_vecGraphDrag) return;
        _vecGraphDrag = false;
        _vecWidthDrag = false;
        if (typeof save === 'function') save();
        if (typeof sync === 'function') sync();
        syncVecWidthUI();
        flashMsg('Width graph updated');
      };
      _gcv.addEventListener('pointerup', graphUp);
      _gcv.addEventListener('pointercancel', graphUp);
    }
    ['vsCap','vsJoin','vsTaperStart','vsTaperEnd','vsWidthProfile'].forEach(function (id) {
      const el = $(id);
      if (el) el.addEventListener('input', drawVecStrokePreview);
      if (el) el.addEventListener('change', function () { drawVecStrokePreview(); drawVecWidthGraph(); });
    });
    renderVecBrushUI();
    if ($('vsBrushSel')) {
      $('vsBrushSel').addEventListener('change', function () {
        const b = SH.vectorBrushByName(vecBrushAll(), $('vsBrushSel').value);
        if (b) vecBrushWriteControls(b);
      });
    }
    bind('vsBrushApply', function () {
      const b = SH.vectorBrushByName(vecBrushAll(), $('vsBrushSel') ? $('vsBrushSel').value : '');
      if (!b) { flashMsg('Choose a brush first'); return; }
      applyVecBrushToSelected(b);
    });
    bind('vsBrushSave', saveVecBrushFromUI);
    bind('vsBrushDelete', deleteVecBrushFromUI);
    bind('vsBrushDefaults', function(){
      const b = vecBrushReadControls();
      window.__vecBrushDefaults={cap:b.cap,join:b.join,taperStart:b.taperStart,taperEnd:b.taperEnd,widthProfile:b.widthProfile};
      flashMsg('Vector brush defaults saved ('+b.widthProfile+', cap '+b.cap+', join '+b.join+')');
    });
    bind('vsSimplify', simplifySelectedShape);
    bind('vsUnion', function () { booleanSelectedShapes('union'); });
    bind('vsSubtract', function () { booleanSelectedShapes('subtract'); });
    bind('vsIntersect', function () { booleanSelectedShapes('intersect'); });
    if ($('vsWidthNode')) {
      $('vsWidthNode').onchange = function () {
        const node = Math.max(0, Math.floor(+$('vsWidthNode').value || 0));
        if (typeof PATH !== 'undefined') PATH.node = node;
        if (typeof render === 'function') render();
        syncVecWidthUI();
      };
    }
    if ($('vsWidthMul')) {
      $('vsWidthMul').oninput = function () {
        if (window.__procBlock && window.__procBlock()) { syncVecWidthUI(); return; }
        const v = Math.max(0.05, Math.min(3, +$('vsWidthMul').value || 1));
        const val = $('vsWidthVal'); if (val) val.textContent = v.toFixed(2);
        applyNodeWidthLive(v);
      };
      $('vsWidthMul').onchange = function () {
        if (window.__procBlock && window.__procBlock()) { syncVecWidthUI(); return; }
        _vecWidthDrag = false;
        if (typeof save === 'function') save();
        if (typeof sync === 'function') sync();
        flashMsg('Node width: ' + (+$('vsWidthMul').value || 1).toFixed(2));
      };
    }
    const vsStopsList = $('vsStopsList');
    if (vsStopsList) {
      vsStopsList.oninput = function (e) {
        const t = e.target;
        if (t && t.matches && t.matches('input')) applyStopsFromRowsLive();
      };
      vsStopsList.onchange = function (e) {
        const t = e.target;
        if (t && t.matches && t.matches('input')) commitStopsFromRows();
      };
      vsStopsList.onclick = function (e) {
        const b = e.target && e.target.closest ? e.target.closest('[data-stop-del]') : null;
        if (b) removeStopAt(+b.dataset.stopDel);
      };
    }
    if ($('vsStopAdd')) $('vsStopAdd').onclick = addStopToSelected;
    if ($('vsStopReset')) $('vsStopReset').onclick = resetStopsToSelected;
    syncVecWidthUI();
    syncShapeHintUI();
    syncVecStopsUI();
    bind('vsFitFill', fitFillToSelectedShape);
    bind('vsResetFill', resetFillToSelectedShape);
    bind('vsPick', ()=>{
      const ss=selectedVectorShapeList();
      if(!ss.length){ flashMsg('Select a vector shape first'); return; }
      const set=(id,val)=>{ const el=$(id); if(el && val!=null) el.value=String(val); };
      for (let k=0;k<ss.length;k++){
        const s=ss[k];
        if(s.c) set('vsColorA', s.c);
        if(s.fill && s.fill.type==='solid' && s.fill.color) set('vsColorA', s.fill.color);
        if(s.fill && (s.fill.type==='linear'||s.fill.type==='radial')){
          set('vsFillType', s.fill.type);
          const st=s.fill.stops||[]; if(st[0]&&st[0].c) set('vsColorA', st[0].c); if(st[1]&&st[1].c) set('vsColorB', st[1].c);
        } else if(s.fill && s.fill.type==='solid'){
          set('vsFillType','solid'); if(s.fill.color) set('vsColorA', s.fill.color);
        } else {
          set('vsFillType','none');
        }
        if(s.cap) set('vsCap', s.cap);
        if(s.join) set('vsJoin', s.join);
        if(s.taperStart!=null) set('vsTaperStart', s.taperStart);
        if(s.taperEnd!=null) set('vsTaperEnd', s.taperEnd);
      }
      syncVecStopsUI();
      flashMsg('Picked style from '+ss.length+' shape(s)');
    });
    bind('inkApply', applyInkFromPanel);
    bind('inkClearFill', function () {
      const modeEl = $('inkMode');
      const prev = modeEl ? modeEl.value : null;
      if (modeEl) modeEl.value = 'clear';
      const ok = applyInkFromPanel();
      if (modeEl && prev) modeEl.value = prev;
      syncInkUI();
      return ok;
    });
    bind('inkPick', pickInkStyleFromSelected);
    bind('inkTool', function () {
      if (typeof setTool === 'function') setTool('ink');
      const st = readInkStyleFromUI();
      flashMsg('Ink bottle: click a vector shape to apply ' + st.mode);
      syncInkUI();
    });
    const inkModeEl = $('inkMode');
    if (inkModeEl) inkModeEl.addEventListener('change', function () {
      _setInkMode(inkModeEl.value || 'stroke');
      syncInkUI();
    });
    const inkFillEl = $('inkFill');
    if (inkFillEl) inkFillEl.addEventListener('change', function () {
      const modeEl = $('inkMode');
      if (modeEl) modeEl.value = inkFillEl.checked ? 'both' : 'stroke';
      syncInkUI();
    });
    const inkTargetEl = $('inkTarget');
    if (inkTargetEl) inkTargetEl.addEventListener('change', syncInkUI);
    ['vsFillType', 'vsColorA', 'vsColorB', 'vsAngle'].forEach(function (id) {
      const el = $(id);
      if (!el) return;
      const clearPicked = function () { _inkPickedStops = null; };
      el.addEventListener('input', clearPicked);
      el.addEventListener('change', clearPicked);
    });
    _setInkMode(($('inkMode') && $('inkMode').value) || 'stroke');
    if (typeof window.__updateVecSelList === 'function') window.__updateVecSelList();
    syncInkUI();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectUI);
  injectUI();

  window.__shapeApplyFill = applyFillToSelected;
  function transformSelectedShape(fn, msg) {
    if (window.__procBlock && window.__procBlock()) return false;
    if (typeof cur === 'undefined' || typeof pre === 'function' && pre()) return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    for (let i = 0; i < ss.length; i++) fn(ss[i]);
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof sync === 'function') sync();
    flashMsg(ss.length > 1 ? msg + ' (' + ss.length + ' shapes)' : msg);
    return true;
  }
  function centerSelectedShape() {
    return transformSelectedShape((s) => {
      const b = SH.shapeBounds(s);
      const cxp = (typeof W !== 'undefined' ? W : 960) / 2;
      const cyp = (typeof H !== 'undefined' ? H : 540) / 2;
      const dx = cxp - b.cx, dy = cyp - b.cy;
      (s.p||[]).forEach(pt => { pt[0]+=dx; pt[1]+=dy; });
      if (s.fill && s.fill.type==='linear'){ ['x0','x1'].forEach(k=>{ if(Number.isFinite(+s.fill[k])) s.fill[k]+=dx; }); ['y0','y1'].forEach(k=>{ if(Number.isFinite(+s.fill[k])) s.fill[k]+=dy; }); }
      if (s.fill && s.fill.type==='radial'){ ['cx','fx'].forEach(k=>{ if(Number.isFinite(+s.fill[k])) s.fill[k]+=dx; }); ['cy','fy'].forEach(k=>{ if(Number.isFinite(+s.fill[k])) s.fill[k]+=dy; }); }
    }, 'Vector shape centered');
  }
  function flipSelectedShape(axis) {
    return transformSelectedShape((s) => {
      const b = SH.shapeBounds(s);
      const cxp = b.cx, cyp = b.cy;
      (s.p||[]).forEach(pt => {
        if (axis==='x') { pt[0] = cxp - (pt[0]-cxp); if(pt.length>4){ pt[3]=-(pt[3]||0); pt[5]=-(pt[5]||0);} }
        else { pt[1] = cyp - (pt[1]-cyp); if(pt.length>4){ pt[4]=-(pt[4]||0); pt[6]=-(pt[6]||0);} }
      });
      if (s.fill && s.fill.type==='linear'){
        const flipX=v=>cxp-(v-cxp), flipY=v=>cyp-(v-cyp);
        if(axis==='x'){ if(Number.isFinite(+s.fill.x0)) s.fill.x0=flipX(+s.fill.x0); if(Number.isFinite(+s.fill.x1)) s.fill.x1=flipX(+s.fill.x1); }
        else { if(Number.isFinite(+s.fill.y0)) s.fill.y0=flipY(+s.fill.y0); if(Number.isFinite(+s.fill.y1)) s.fill.y1=flipY(+s.fill.y1); }
      }
      if (s.fill && s.fill.type==='radial'){
        const flipX=v=>cxp-(v-cxp), flipY=v=>cyp-(v-cyp);
        if(axis==='x'){ if(Number.isFinite(+s.fill.cx)) s.fill.cx=flipX(+s.fill.cx); if(Number.isFinite(+s.fill.fx)) s.fill.fx=flipX(+s.fill.fx); }
        else { if(Number.isFinite(+s.fill.cy)) s.fill.cy=flipY(+s.fill.cy); if(Number.isFinite(+s.fill.fy)) s.fill.fy=flipY(+s.fill.fy); }
      }
    }, axis==='x' ? 'Vector shape flipped horizontally' : 'Vector shape flipped vertically');
  }

  function fitFillToSelectedShape(){
    if (typeof cur === 'undefined' || typeof frames === 'undefined') return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    let n=0;
    for (const s of ss){
      const b = SH.shapeBounds(s); if(!b || !s.fill) continue;
      if(s.fill.type==='linear'){
        const ang = ((+s.fill.angle||0) * Math.PI) / 180;
        const cx=(b.minX+b.maxX)/2, cy=(b.minY+b.maxY)/2;
        const dx=Math.cos(ang), dy=Math.sin(ang);
        const corners=[[b.minX,b.minY],[b.maxX,b.minY],[b.maxX,b.maxY],[b.minX,b.maxY]];
        let min=Infinity,max=-Infinity;
        for(const [x,y] of corners){ const p= (x-cx)*dx + (y-cy)*dy; if(p<min)min=p; if(p>max)max=p; }
        s.fill.x0=cx+dx*min; s.fill.y0=cy+dy*min; s.fill.x1=cx+dx*max; s.fill.y1=cy+dy*max; n++;
      } else if(s.fill.type==='radial'){
        const cx=(b.minX+b.maxX)/2, cy=(b.minY+b.maxY)/2;
        s.fill.cx=cx; s.fill.cy=cy; s.fill.fx=cx; s.fill.fy=cy;
        s.fill.r1=Math.max(1, Math.hypot(b.maxX-b.minX,b.maxY-b.minY)/2); n++;
      }
    }
    if(!n){ flashMsg('Select a gradient-filled shape first'); return false; }
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof render === 'function') render();
    flashMsg('Gradient fill fitted to shape');
    return true;
  }

  function resetFillToSelectedShape(){
    if (typeof cur === 'undefined' || typeof frames === 'undefined') return false;
    const ss = selectedVectorShapeList();
    if (!ss.length) { flashMsg('Draw or select a vector path first'); return false; }
    if (typeof vecPush === 'function') vecPush();
    let n=0;
    for (const s of ss){
      const b = SH.shapeBounds(s); if(!b) continue;
      const kind = (s.fill && s.fill.type) || (($('vsFillType') && $('vsFillType').value) || 'solid');
      const a = ($('vsColorA') && $('vsColorA').value) || '#3e9fe8';
      const c = ($('vsColorB') && $('vsColorB').value) || '#6e56cf';
      const angle = +(($('vsAngle') && $('vsAngle').value) || 0);
      if(kind==='none'){ s.fill=null; n++; continue; }
      const prevStops = (s.fill && Array.isArray(s.fill.stops)) ? JSON.parse(JSON.stringify(s.fill.stops)) : null;
      s.fill = SH.makeFill(kind, a, c, b, angle);
      if(prevStops && s.fill && (s.fill.type==='linear'||s.fill.type==='radial')) s.fill.stops = prevStops;
      n++;
    }
    if (typeof markThumb === 'function') markThumb(cur.f);
    if (typeof save === 'function') save();
    if (typeof render === 'function') render();
    syncVecFillUI(); syncVecStopsUI();
    flashMsg('Fill reset');
    return true;
  }

  window.__shapeClearFill = clearFillSelected;
  window.__shapeCenter = centerSelectedShape;
  window.__shapeFlipH = ()=>flipSelectedShape('x');
  window.__shapeFlipV = ()=>flipSelectedShape('y');
  window.__shapeEngineReady = true;
})();

