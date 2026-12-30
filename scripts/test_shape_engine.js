const assert = require('assert');
const SH = require('../js/app/16-shape-engine.js');

function approx(a,b,eps=1e-6){ assert(Math.abs(a-b) <= eps, `${a} != ${b}`); }

// normalizeFill
assert.deepStrictEqual(SH.normalizeFill(null), null);
assert.deepStrictEqual(SH.normalizeFill('none'), null);
assert.deepStrictEqual(SH.normalizeFill('#abc'), {type:'solid', color:'#abc'});
const lin = SH.normalizeFill({type:'linear', x0:0,y0:0,x1:10,y1:0, colorA:'#111', colorB:'#eee'});
assert.strictEqual(lin.type,'linear');
assert.strictEqual(lin.stops.length,2);
assert.strictEqual(lin.stops[0].c,'#111');
assert.strictEqual(lin.stops[1].o,1);
const rad = SH.normalizeFill({type:'radial', cx:5,cy:6,r0:0,r1:20, stops:[{o:0,c:'#f00'},{o:1,c:'#00f'}]});
assert.strictEqual(rad.type,'radial');
assert.strictEqual(rad.r1,20);

// makeFill
const solid = SH.makeFill('solid','#ff0');
assert.deepStrictEqual(solid,{type:'solid',color:'#ff0'});
const g = SH.makeFill('linear','#f00','#00f',{x:0,y:0,w:100,h:50},0);
assert.strictEqual(g.type,'linear');
assert.strictEqual(g.stops[0].c,'#f00');
assert.strictEqual(g.stops[1].c,'#00f');
assert(g.x0 < g.x1);
approx(g.y0, g.y1);

// pointInPolygon
const square=[[0,0],[10,0],[10,10],[0,10]];
assert.strictEqual(SH.pointInPolygon(square,5,5), true);
assert.strictEqual(SH.pointInPolygon(square,-1,5), false);
assert.strictEqual(SH.pointInPolygon(square,9.5,9.5), true);

// hitTestShapes (topmost wins)
const shapes=[
  {p:[[0,0],[20,0],[20,20],[0,20]], closed:true, fill:{type:'solid',color:'#111'}, c:'#000', w:2},
  {p:[[5,5],[15,5],[15,15],[5,15]], closed:true, fill:{type:'solid',color:'#222'}, c:'#000', w:2}
];
assert.strictEqual(SH.hitTestShapes(shapes, 2,2), 0);
assert.strictEqual(SH.hitTestShapes(shapes, 7,7), 1);
assert.strictEqual(SH.hitTestShapes(shapes, 30,30), -1);
// unclosed no-fill shape is not fill-hittable
assert.strictEqual(SH.hitTestShapes([{p:[[0,0],[10,0],[10,10]], closed:false, c:'#000', w:2}], 5,2), -1);

// SVG path
const open={p:[[0,0],[10,0],[10,10]], closed:false, c:'#000', w:2};
const d=SH.shapeToSVGPath(open);
assert(d.startsWith('M0 0'));
assert(d.includes('C'));
assert(!d.trim().endsWith('Z'));
const closed={p:[[0,0],[10,0],[10,10]], closed:true, c:'#111', w:3, fill:{type:'solid',color:'#abc'}};
const d2=SH.shapeToSVGPath(closed);
assert(d2.trim().endsWith('Z'));
const svg=SH.shapeToSVG(closed,{});
assert(svg.includes('fill="#abc"'));
assert(svg.includes('stroke="#111"'));
assert(svg.includes('stroke-width="3"'));

// gradient SVG
const lg = SH.makeFill('linear','#f00','#00f',{x:0,y:0,w:100,h:100},0);
const def = SH.gradientToSVG(lg,'g1');
assert(def.includes('<linearGradient'));
assert(def.includes('id="g1"'));
assert(def.includes('#f00'));
const svgGrad = SH.shapeToSVG({p:[[0,0],[10,0],[10,10]],closed:true,c:'none',w:0,fill:lg},{registerGradient:()=> 'g1'});
assert(svgGrad.includes('fill="url(#g1)"'));

// matrix
const m=[2,0,0,2,10,5];
const inv=SH.invertMatrix(m);
const p=SH.applyMatrix(inv, 30, 25);
approx(p[0],10); approx(p[1],10);

// flatten/bounds (corner points => exact bounds)
const b=SH.shapeBounds({p:[[10,20,1,0,0,0,0,'corner'],[40,20,1,0,0,0,0,'corner'],[40,60,1,0,0,0,0,'corner'],[10,60,1,0,0,0,0,'corner']],closed:true});
approx(b.x,10); approx(b.y,20); approx(b.w,30); approx(b.h,40);

// drawShape smoke with mock ctx
function mockCtx(){
  const calls=[];
  const ctx={
    lineCap:'',lineJoin:'',strokeStyle:'',lineWidth:0,fillStyle:'',globalAlpha:1,
    beginPath(){calls.push('beginPath')},
    moveTo(x,y){calls.push(['moveTo',x,y])},
    lineTo(x,y){calls.push(['lineTo',x,y])},
    bezierCurveTo(){calls.push('bezier')},
    closePath(){calls.push('close')},
    fill(){calls.push('fill')},
    stroke(){calls.push('stroke')},
    save(){calls.push('save')},
    restore(){calls.push('restore')},
    createLinearGradient(){return {addColorStop(){}};},
    createRadialGradient(){return {addColorStop(){}};}
  };
  return {ctx,calls};
}
const {ctx,calls}=mockCtx();
SH.drawShape(ctx, {p:[[0,0],[10,0],[10,10]],closed:true,c:'#000',w:2,fill:{type:'solid',color:'#f00'}});
assert(calls.includes('fill'));
assert(calls.includes('stroke'));

// parsePathD basic
if (typeof SH.parsePathD === 'function') {
  const shapes = SH.parsePathD('M 10 10 L 20 10 L 20 20 Z');
  assert.strictEqual(shapes.length, 1);
  assert.strictEqual(shapes[0].closed, true);
  assert.strictEqual(shapes[0].p.length, 3);
  approx(shapes[0].p[0][0], 10); approx(shapes[0].p[0][1], 10);
  const shapes2 = SH.parsePathD('M0 0 C10 0 10 10 0 10');
  assert.strictEqual(shapes2.length, 1);
  assert.strictEqual(shapes2[0].p.length, 2);
  // second point should have an in-handle
  assert(Math.abs(shapes2[0].p[1][3]) > 0.001 || Math.abs(shapes2[0].p[1][4]) > 0.001);
}

// stroke width profile helpers
assert.strictEqual(SH.widthAtNode({p:[[0,0],[10,0]]}, 0), 1);
assert.strictEqual(SH.widthAtNode({p:[[0,0],[10,0]], widths:[2.5,0.5]}, 1), 0.5);
assert.strictEqual(SH.widthAtNode({p:[[0,0],[10,0]], widths:[9,-1]}, 0), 3);
assert.strictEqual(SH.widthAtNode({p:[[0,0],[10,0]], widths:[9,-1]}, 1), 1);
assert.strictEqual(SH.hasWidthProfile({p:[[0,0],[10,0]], widths:[1,1]}), false);
assert.strictEqual(SH.hasWidthProfile({p:[[0,0],[10,0]], widths:[1,1.5]}), true);
assert.strictEqual(SH.variableStrokeSegments({p:[[0,0],[10,0]], c:'#000', w:4}, 4), null);
const wseg = SH.variableStrokeSegments({p:[[0,0],[10,0]], c:'#000', w:4, widths:[0.5,2]}, 4, 4);
assert(Array.isArray(wseg) && wseg.length === 4);
approx(wseg[0][4], 4 * (0.5 + 1.5 * 0.125));
approx(wseg[3][4], 4 * (0.5 + 1.5 * 0.875));
// closed shape with per-node widths emits a closing segment too
const cseg = SH.variableStrokeSegments({p:[[0,0],[10,0],[10,10]], closed:true, w:2, widths:[1,2,1]}, 2, 2);
assert(cseg && cseg.length === 6);
// taper still yields variable segments for open paths
const tseg = SH.variableStrokeSegments({p:[[0,0],[10,0],[20,0]], c:'#000', w:6, taperStart:0.2, taperEnd:1}, 6, 2);
assert(tseg && tseg.length === 4);
assert(tseg[0][4] < tseg[3][4]);
// drawShape emits per-segment strokes for width profiles
const vw = mockCtx();
const beforeStrokes = vw.calls.filter(c => c === 'stroke').length;
SH.drawShape(vw.ctx, {p:[[0,0],[10,0],[20,0]], c:'#000', w:4, widths:[0.5,1.5,1]});
const afterStrokes = vw.calls.filter(c => c === 'stroke').length;
assert(afterStrokes - beforeStrokes > 8, 'variable width draw should emit multiple strokes');
// SVG export approximates variable width with segmented sub-strokes
const vsvg = SH.shapeToSVG({p:[[0,0],[10,0],[20,0]], c:'#000', w:4, widths:[0.5,1.5,1]}, {});
assert(vsvg.includes('<g ') && vsvg.includes('stroke-width='));
assert((vsvg.match(/stroke-width=/g) || []).length > 4);
const vsvgFill = SH.shapeToSVG({p:[[0,0],[10,0],[20,0]], c:'#000', w:4, widths:[0.5,1.5,1], fill:{type:'solid',color:'#abc'}}, {});
assert(vsvgFill.includes('fill="#abc"') && vsvgFill.includes('stroke="none"'));
// uniform stroke still single path
const usvg = SH.shapeToSVG({p:[[0,0],[10,0]], c:'#000', w:4}, {});
assert(usvg.startsWith('<path ') && usvg.includes('stroke-width="4"'));

// shape tween v2 helpers: hint map + easing
assert.deepStrictEqual(SH.shapeHintMap([0,1,2,3],[0,1,2,3],null), [0,1,2,3]);
assert.deepStrictEqual(SH.shapeHintMap([0,1,2,3],[0,1,2,3],[[0,2],[3,0]]), [2,1,3,0]);
// conflicting hints: first wins, rest pair in order
assert.deepStrictEqual(SH.shapeHintMap([0,1,2],[0,1,2],[[0,1],[0,2]]), [1,0,2]);
// invalid/out-of-range hints ignored
assert.deepStrictEqual(SH.shapeHintMap([0,1],[0,1],[[0,9],[-1,0],[1,0]]), [1,0]);
assert.strictEqual(SH.shapeEase('linear', 0.5), 0.5);
assert.strictEqual(SH.shapeEase('easeIn', 0.5), 0.25);
assert.strictEqual(SH.shapeEase('easeOut', 0.5), 0.75);
assert.strictEqual(SH.shapeEase('easeInOut', 0.5), 0.5);
assert(SH.shapeEase('easeIn', -1) === 0 && SH.shapeEase('easeOut', 2) === 1);

// SVG import fidelity helpers (style declarations, paint alpha, gradient geometry)
assert.deepStrictEqual(SH.parseSVGStyle('fill:#f00; stroke: rgb(1, 2, 3) ; opacity:.5;'), { fill: '#f00', stroke: 'rgb(1, 2, 3)', opacity: '.5' });
assert.deepStrictEqual(SH.parseSVGStyle(''), {});
assert.strictEqual(SH.svgParseColorAlpha('#ff0000', 0.5), 'rgba(255,0,0,0.5)');
assert.strictEqual(SH.svgParseColorAlpha('#f00', 1), '#f00');
assert.strictEqual(SH.svgParseColorAlpha('rgba(10,20,30,0.4)', 0.5), 'rgba(10,20,30,0.2)');
// linear gradient in objectBoundingBox space mapped into a bbox, then element matrix
const linGrad = SH.resolveSVGGradient({
  type: 'linear', units: 'objectBoundingBox',
  x1: '0%', y1: '0%', x2: '100%', y2: '0%',
  stops: [{ offset: '0%', color: '#ff0000' }, { offset: '100%', color: '#0000ff', opacity: 0.5 }]
}, { bbox: { x: 10, y: 20, w: 100, h: 50 }, matrix: [2, 0, 0, 2, 5, 5] });
approx(linGrad.x0, 25); approx(linGrad.y0, 45); approx(linGrad.x1, 225); approx(linGrad.y1, 45);
assert.strictEqual(linGrad.stops[0].c, '#ff0000');
assert.strictEqual(linGrad.stops[1].c, 'rgba(0,0,255,0.5)');
assert.strictEqual(linGrad.stops[1].o, 1);
// radial gradient in userSpaceOnUse with gradientTransform and element matrix scaling
const radGrad = SH.resolveSVGGradient({
  type: 'radial', units: 'userSpaceOnUse',
  cx: 10, cy: 20, r: 10,
  matrix: [1, 0, 0, 1, 5, 0],
  stops: [{ offset: 0, color: '#fff', opacity: 0.5 }, { offset: 100, color: '#000' }]
}, { viewport: { w: 100, h: 100 }, matrix: [2, 0, 0, 2, 0, 0] });
approx(radGrad.cx, 30); approx(radGrad.cy, 40); approx(radGrad.r1, 20);
assert.strictEqual(radGrad.stops[0].c, 'rgba(255,255,255,0.5)');
assert.strictEqual(radGrad.stops[1].c, '#000');
// radial objectBoundingBox uses bbox diagonal scale; empty stops -> null
const rgObb = SH.resolveSVGGradient({
  type: 'radial', units: 'objectBoundingBox', cx: '50%', cy: '50%', r: '50%',
  stops: [{ offset: 0, color: '#abcdef' }, { offset: 1, color: '#123456' }]
}, { bbox: { x: 0, y: 0, w: 100, h: 100 } });
approx(rgObb.cx, 50); approx(rgObb.cy, 50); approx(rgObb.r1, 50);
assert.strictEqual(SH.resolveSVGGradient({ type: 'linear', stops: [] }, {}), null);
assert.strictEqual(SH.resolveSVGGradient(null, {}), null);

// gradient stops editor helpers (opacity + add/remove/sort + export)
const nst = SH.normalizeStops([{ o: 0.8, c: '#00ff00', opacity: 0.5 }, { o: 0.2, c: '#ff0000' }]);
assert.strictEqual(nst[0].o, 0.2);
assert.strictEqual(nst[0].a, 1);
assert.strictEqual(nst[1].a, 0.5);
assert.strictEqual(nst[1].c, '#00ff00');
assert.deepStrictEqual(SH.normalizeStops(null, '#111111', '#222222').map(s => s.a), [1, 1]);
const added = SH.addGradientStop([{ o: 0, c: '#000000', a: 1 }, { o: 0.5, c: '#ff0000', a: 0.5 }, { o: 1, c: '#ffffff', a: 1 }]);
assert.strictEqual(added.length, 4);
assert.strictEqual(added[1].o, 0.25);
assert.strictEqual(added[1].c, '#800000');
assert.strictEqual(added[1].a, 0.75);
assert.strictEqual(added[2].o, 0.5);
assert.strictEqual(SH.removeGradientStop(added, 1).length, 3);
assert.strictEqual(SH.removeGradientStop([{ o: 0, c: '#000' }, { o: 1, c: '#fff' }], 0).length, 2);
assert.strictEqual(SH.removeGradientStop(added, 9).length, 4);
assert.strictEqual(SH.sortGradientStops([{ o: 1, c: '#fff' }, { o: 0, c: '#000' }])[0].o, 0);
const stopsForCtx = [];
SH.applyFillStyle({ createLinearGradient: () => ({ addColorStop: (o, c) => stopsForCtx.push([o, c]) }), fillStyle: '' },
  { type: 'linear', x0: 0, y0: 0, x1: 10, y1: 0, stops: [{ o: 0, c: '#ff0000', a: 1 }, { o: 1, c: '#00ff00', a: 0.5 }] });
assert.deepStrictEqual(stopsForCtx[0], [0, '#ff0000']);
assert.deepStrictEqual(stopsForCtx[1], [1, 'rgba(0,255,0,0.5)']);
const gsvgA = SH.gradientToSVG({ type: 'linear', x0: 0, y0: 0, x1: 10, y1: 0, stops: [{ o: 0, c: '#ff0000', a: 0.25 }, { o: 1, c: '#0000ff', a: 1 }] }, 'ga');
assert(gsvgA.includes('stop-opacity="0.25"') && !gsvgA.includes('stop-opacity="1"'), gsvgA);

// vector boolean ops (basic): union / subtract / intersect + holes
function rectShape(x, y, w, h, fill) {
  const corner = (px, py) => [px, py, 0.6, 0, 0, 0, 0, 'corner'];
  return {
    p: [corner(x, y), corner(x + w, y), corner(x + w, y + h), corner(x, y + h)],
    closed: true, c: '#000', w: 2, fill: { type: 'solid', color: fill || '#f00' }
  };
}
const rectA = rectShape(0, 0, 10, 10, '#111');
const rectB = rectShape(5, 5, 10, 10, '#222');
const uni = SH.booleanShapes([rectA, rectB], 'union');
assert.strictEqual(uni.ok, true);
assert.strictEqual(uni.shapes.length, 1);
assert.strictEqual(uni.shapes[0].p.length, 8);
assert.strictEqual(uni.shapes[0].fill.color, '#111');
const inter = SH.booleanShapes([rectA, rectB], 'intersect');
assert.strictEqual(inter.ok, true);
assert.strictEqual(inter.shapes.length, 1);
assert.strictEqual(inter.shapes[0].p.length, 4);
const sub = SH.booleanShapes([rectA, rectB], 'subtract');
assert.strictEqual(sub.ok, true);
assert.strictEqual(sub.shapes.length, 1);
assert.strictEqual(sub.shapes[0].p.length, 6);
// subtract fully-contained shape creates a hole
const holeRes = SH.booleanShapes([rectShape(0, 0, 20, 20), rectShape(5, 5, 10, 10)], 'subtract');
assert.strictEqual(holeRes.ok, true);
assert.strictEqual(holeRes.shapes.length, 1);
assert.strictEqual((holeRes.shapes[0].holes || []).length, 1);
assert.strictEqual(SH.hitTestShapes(holeRes.shapes, 10, 10), -1);
assert.strictEqual(SH.hitTestShapes(holeRes.shapes, 2, 2), 0);
const holePath = SH.shapeToSVGPath(holeRes.shapes[0]);
assert.strictEqual(holePath.split('M').length - 1, 2);
assert(SH.shapeToSVG(holeRes.shapes[0], {}).includes('fill-rule="evenodd"'));
const holeCtxCalls = [];
const holeCtx = {
  save() {}, restore() {}, beginPath() {}, moveTo(x, y) { holeCtxCalls.push(['M', x, y]); },
  lineTo(x, y) { holeCtxCalls.push(['L', x, y]); }, bezierCurveTo() {}, closePath() {},
  fill(rule) { holeCtxCalls.push(['fill', rule]); }, stroke() {}
};
SH.drawShape(holeCtx, holeRes.shapes[0]);
assert(holeCtxCalls.some(c => c[0] === 'fill' && c[1] === 'evenodd'));
// disjoint intersect => empty ok result
const emptyRes = SH.booleanShapes([rectShape(0, 0, 5, 5), rectShape(10, 10, 5, 5)], 'intersect');
assert.strictEqual(emptyRes.ok, true);
assert.strictEqual(emptyRes.shapes.length, 0);
assert.strictEqual(emptyRes.empty, true);
// validation errors
assert.strictEqual(SH.booleanShapes([rectA], 'union').ok, false);
assert.strictEqual(SH.booleanShapes([rectA, { p: [[0, 0], [5, 5]], closed: false }], 'union').ok, false);
assert.strictEqual(SH.booleanShapes([rectA, rectB], 'bogus').ok, false);

// paint-bucket gap closing + contour fill helpers
{
const mw = 20, mh = 20;
function maskRect(mask, x0, y0, x1, y1, val) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) mask[y * mw + x] = val;
  return mask;
}
// dilateMask expands by radius in Chebyshev distance
const dot = new Uint8Array(mw * mh); dot[10 * mw + 10] = 1;
const d1 = SH.dilateMask(dot, mw, mh, 1);
assert.strictEqual(d1[9 * mw + 9], 1);
assert.strictEqual(d1[11 * mw + 11], 1);
assert.strictEqual(d1[8 * mw + 10], 0);
assert.strictEqual(d1[10 * mw + 10], 1);
const d2 = SH.dilateMask(dot, mw, mh, 2);
assert.strictEqual(d2[8 * mw + 8], 1);
assert.strictEqual(d2[7 * mw + 10], 0);
assert.deepStrictEqual(Array.from(SH.dilateMask(dot, mw, mh, 0)), Array.from(dot));
// floodRegionMask: barrier frame with a 1px gap leaks at gap 0 and closes at gap 1
const frame = new Uint8Array(mw * mh);
for (let x = 2; x < 18; x++) { frame[2 * mw + x] = 1; frame[17 * mw + x] = 1; }
for (let y = 2; y < 18; y++) { frame[y * mw + 2] = 1; frame[y * mw + 17] = 1; }
frame[2 * mw + 10] = 0; // 1px gap in top edge
const regLeak = SH.floodRegionMask(frame, mw, mh, 10, 10);
assert.strictEqual(regLeak.touchesBorder, true);
assert.strictEqual(SH.floodRegionMask(frame, mw, mh, 2, 2), null);
assert.strictEqual(SH.floodRegionMask(frame, mw, mh, -1, 0), null);
const frameClosed = SH.dilateMask(frame, mw, mh, 1);
const regClosed = SH.floodRegionMask(frameClosed, mw, mh, 10, 10);
assert.strictEqual(regClosed.touchesBorder, false);
assert(regClosed.count > 100);
// contour fill shapes: outer ring + hole + styles
const region = new Uint8Array(mw * mh);
maskRect(region, 4, 4, 16, 16, 1);
maskRect(region, 8, 8, 12, 12, 0);
const cshapes = SH.maskToContourShapes(region, mw, mh, { fillColor: '#ff8800', color: 'none', strokeW: 0, simplify: 0.5 });
assert.strictEqual(cshapes.length, 1);
assert.strictEqual(cshapes[0].closed, true);
assert.strictEqual(cshapes[0].fill.color, '#ff8800');
assert.strictEqual(cshapes[0].w, 0);
assert.strictEqual(cshapes[0].c, 'none');
assert.strictEqual((cshapes[0].holes || []).length, 1);
assert.strictEqual(SH.hitTestShapes(cshapes, 10, 10), -1); // hole excluded
assert.strictEqual(SH.hitTestShapes(cshapes, 5, 5), 0);
const cb = SH.shapeBounds(cshapes[0]);
assert(cb.x >= 3.5 && cb.x <= 4.01 && cb.w > 11.5 && cb.w < 12.5, JSON.stringify(cb));
assert(SH.shapeToSVG(cshapes[0], {}).includes('fill-rule="evenodd"'));
// multiple disjoint outer regions produce multiple shapes
const two = new Uint8Array(mw * mh);
maskRect(two, 2, 2, 6, 6, 1);
maskRect(two, 12, 12, 17, 17, 1);
const tshapes = SH.maskToContourShapes(two, mw, mh, { fillColor: '#000' });
assert.strictEqual(tshapes.length, 2);
assert.strictEqual(SH.maskToContourShapes(new Uint8Array(mw * mh), mw, mh, {}).length, 0);

}
// ---------------- post-57 C6: affine geometry transform (multi-selection box) ----------------
{
  const mkShape = () => ({
    p: [
      [10, 20, .6, -4, 2, 6, -3, 'smooth'],
      [50, 20, .6, 2, 1, 5, 4, 'smooth'],
      [50, 60, .6, 0, 0, 0, 0, 'corner']
    ],
    closed: true,
    w: 6,
    widths: [0.5, 1, 2],
    fill: { type: 'linear', x0: 10, y0: 20, x1: 50, y1: 60, stops: [{ o: 0, c: '#000', a: 1 }, { o: 1, c: '#fff', a: 1 }] }
  });
  // Uniform scale 2x around origin (100, 100): anchors and gradient map, handles double, widths scale.
  const a = mkShape();
  SH.transformShapeGeometry(a, { originX: 100, originY: 100, scaleX: 2, scaleY: 2 });
  assert.deepStrictEqual(a.p[0].slice(0, 7), [-80, -60, .6, -8, 4, 12, -6]);
  assert.deepStrictEqual(a.p[1].slice(0, 2), [0, -60]);
  assert.strictEqual(a.p[2][0], 0);
  assert.strictEqual(a.p[2][1], 20);
  assert.strictEqual(a.fill.x0, -80); assert.strictEqual(a.fill.y0, -60);
  assert.strictEqual(a.fill.x1, 0); assert.strictEqual(a.fill.y1, 20);
  assert.deepStrictEqual(a.widths, [1, 2, 4]);
  // Non-uniform scale around origin (0,0): sx=3, sy=0.5, width factor sqrt(1.5).
  const b = mkShape();
  SH.transformShapeGeometry(b, { scaleX: 3, scaleY: 0.5 });
  assert.deepStrictEqual(b.p[0].slice(0, 2), [30, 10]);
  assert.deepStrictEqual(b.p[0].slice(3, 5), [-12, 1]);
  assert.deepStrictEqual(b.p[0].slice(5, 7), [18, -1.5]);
  assert.ok(Math.abs(b.widths[1] - Math.sqrt(1.5)) < 1e-3);
  assert.ok(Math.abs(b.widths[2] - 2 * Math.sqrt(1.5)) < 1e-3);
  // Rotation 90deg around pivot (50,50) rotates anchors and relative handles; widths unchanged.
  const c = mkShape();
  SH.transformShapeGeometry(c, { originX: 50, originY: 50, rotate: Math.PI / 2 });
  assert.ok(Math.abs(c.p[0][0] - 80) < 1e-9 && Math.abs(c.p[0][1] - 10) < 1e-9, JSON.stringify(c.p[0]));
  assert.ok(Math.abs(c.p[0][3] + 2) < 1e-9 && Math.abs(c.p[0][4] + 4) < 1e-9, JSON.stringify(c.p[0]));
  assert.ok(Math.abs(c.p[0][5] - 3) < 1e-9 && Math.abs(c.p[0][6] - 6) < 1e-9, JSON.stringify(c.p[0]));
  assert.deepStrictEqual(c.widths, [0.5, 1, 2]);
  // Translation only affects anchors/gradient, not handles/widths.
  const d = mkShape();
  SH.transformShapeGeometry(d, { translateX: 15, translateY: -5 });
  assert.deepStrictEqual(d.p[0].slice(0, 8), [25, 15, .6, -4, 2, 6, -3, 'smooth']);
  assert.strictEqual(d.fill.x0, 25); assert.strictEqual(d.fill.y1, 55);
  assert.deepStrictEqual(d.widths, [0.5, 1, 2]);
  // Radial gradient center/focus/radius transform; scaleWidths:false keeps widths.
  const e = mkShape();
  e.fill = { type: 'radial', cx: 30, cy: 40, fx: 20, fy: 10, r1: 10, stops: [] };
  SH.transformShapeGeometry(e, { scaleX: 2, scaleY: 2, scaleWidths: false });
  assert.strictEqual(e.fill.cx, 60); assert.strictEqual(e.fill.cy, 80);
  assert.strictEqual(e.fill.fx, 40); assert.strictEqual(e.fill.fy, 20);
  assert.strictEqual(e.fill.r1, 20);
  assert.deepStrictEqual(e.widths, [0.5, 1, 2]);
  // Empty/invalid shape is safe.
  assert.strictEqual(SH.transformShapeGeometry(null, {}), null);
}
// ---------------- post-57 C7: width graph helpers + vector brush library ----------------
{
  // Width profile presets + effective (pressure profile * taper) widths.
  const p5 = SH.widthProfilePreset(5, 'bothThin');
  assert.strictEqual(p5.length, 5);
  assert.ok(Math.abs(p5[0] - 0.25) < 1e-9 && Math.abs(p5[2] - 1) < 1e-9 && Math.abs(p5[4] - 0.25) < 1e-9, JSON.stringify(p5));
  assert.deepStrictEqual(SH.widthProfilePreset(4, 'startThin'), [0.25, 0.5, 0.75, 1]);
  assert.deepStrictEqual(SH.widthProfilePreset(4, 'endThin'), [1, 0.75, 0.5, 0.25]);
  assert.deepStrictEqual(SH.widthProfilePreset(4, 'pressure'), [0.5, 0.93, 0.93, 0.5]);
  assert.deepStrictEqual(SH.widthProfilePreset(4, 'uniform'), [1, 1, 1, 1]);
  const taperShape = { p: [[0, 0], [10, 0], [20, 0], [30, 0], [40, 0]], w: 8, taperStart: 0.25, taperEnd: 1, widths: [1, 1, 1, 1, 1] };
  assert.ok(Math.abs(SH.taperFactorAt(taperShape, 0) - 0.25) < 1e-9);
  assert.ok(Math.abs(SH.taperFactorAt(taperShape, 2) - 0.625) < 1e-9);
  assert.ok(Math.abs(SH.taperFactorAt(taperShape, 4) - 1) < 1e-9);
  assert.ok(Math.abs(SH.effectiveWidthAt(taperShape, 0) - 0.25) < 1e-9);
  assert.ok(Math.abs(SH.effectiveWidthAt(taperShape, 2) - 0.625) < 1e-9);
  assert.ok(Math.abs(SH.effectiveWidthProfile(taperShape)[4] - 1) < 1e-9);
  const closedShape = { p: taperShape.p, closed: true, taperStart: 0.25, taperEnd: 0.25 };
  assert.strictEqual(SH.taperFactorAt(closedShape, 0), 1);
  assert.strictEqual(SH.effectiveWidthAt(closedShape, 0), 1);
  const uniformShape = { p: taperShape.p, taperStart: 1, taperEnd: 1 };
  assert.strictEqual(SH.effectiveWidthAt(uniformShape, 2), 1);

  // Built-in named brushes + custom sanitization/dedupe/limit.
  const builtins = SH.defaultVectorBrushes();
  assert.ok(builtins.length >= 6 && builtins.every(b => b.builtin === true && b.name && b.cap && b.join && b.widthProfile));
  assert.ok(builtins.some(b => b.name === 'Ink Round') && builtins.some(b => b.name === 'Soft Brush' && b.widthProfile === 'pressure'));
  const rawBrushes = [
    { name: '  My Brush  ', cap: 'square', join: 'bevel', taperStart: 9, taperEnd: -2, widthProfile: 'bothThin' },
    { name: 'my brush', cap: 'butt', join: 'miter', taperStart: 1, taperEnd: 1, widthProfile: 'uniform' },
    { name: '', cap: 'round' }, null, 'x',
    { name: 'Bad opts', cap: 'weird', join: 'weird', taperStart: 'x', taperEnd: null, widthProfile: 'weird' }
  ];
  const norm = SH.normalizeVectorBrushes(rawBrushes);
  assert.strictEqual(norm.length, 2);
  assert.strictEqual(norm[0].name, 'My Brush');
  assert.strictEqual(norm[0].cap, 'square'); assert.strictEqual(norm[0].join, 'bevel');
  assert.strictEqual(norm[0].taperStart, 2); assert.strictEqual(norm[0].taperEnd, 0.05);
  assert.strictEqual(norm[0].widthProfile, 'bothThin'); assert.strictEqual(norm[0].builtin, false);
  assert.strictEqual(norm[1].cap, 'round'); assert.strictEqual(norm[1].join, 'round');
  assert.strictEqual(norm[1].taperStart, 1); assert.strictEqual(norm[1].taperEnd, 1);
  assert.strictEqual(norm[1].widthProfile, 'uniform');
  assert.deepStrictEqual(SH.normalizeVectorBrushes(null), []);
  assert.strictEqual(SH.normalizeVectorBrushes(Array.from({ length: 90 }, (_, i) => ({ name: 'B' + i }))).length, 80);

  // Library merges built-ins + custom (reserved built-in names ignored for custom list); lookup by name.
  const lib = SH.vectorBrushLibrary([{ name: 'Ink Round', cap: 'butt' }, { name: 'My Brush', cap: 'square', join: 'bevel', taperStart: 0.5, taperEnd: 0.5, widthProfile: 'bothThin' }]);
  assert.strictEqual(lib.filter(b => b.name === 'Ink Round').length, 1);
  assert.strictEqual(lib.find(b => b.name === 'Ink Round').cap, 'round');
  const my = SH.vectorBrushByName(lib, ' my brush ');
  assert.ok(my && my.cap === 'square' && my.taperStart === 0.5);
  assert.strictEqual(SH.vectorBrushByName(lib, 'nope'), null);

  // applyVectorBrush mutates shape style + width profile; uniform clears widths.
  const target = { p: [[0, 0], [10, 0], [20, 10], [30, 10]], c: '#111' };
  SH.applyVectorBrush(target, my);
  assert.strictEqual(target.cap, 'square'); assert.strictEqual(target.join, 'bevel');
  assert.strictEqual(target.taperStart, 0.5); assert.strictEqual(target.taperEnd, 0.5);
  assert.deepStrictEqual(target.widths, SH.widthProfilePreset(4, 'bothThin'));
  SH.applyVectorBrush(target, SH.vectorBrushByName(lib, 'Ink Round'));
  assert.strictEqual(target.cap, 'round'); assert.strictEqual(target.join, 'round');
  assert.strictEqual(target.taperStart, 1); assert.strictEqual(target.taperEnd, 1);
  assert.strictEqual(target.widths, undefined);
  assert.strictEqual(SH.sanitizeVectorBrush(null), null);
  assert.strictEqual(SH.sanitizeVectorBrush({ name: '' }), null);
}
// ---------------- post-57 C8: gradient axis/stop markers, focus clamp, stop bar ----------------
{
  const lin = { type: 'linear', x0: 10, y0: 20, x1: 110, y1: 20, stops: [{ o: 0, c: '#000000', a: 1 }, { o: 1, c: '#ffffff', a: 0 }] };
  const ax = SH.gradientAxis(lin);
  assert.strictEqual(ax.type, 'linear');
  assert.strictEqual(ax.len, 100);
  assert.deepStrictEqual(SH.gradientPointAt(lin, 0.5), { x: 60, y: 20 });
  assert.deepStrictEqual(SH.gradientPointAt(lin, -1), { x: 10, y: 20 });
  assert.deepStrictEqual(SH.gradientPointAt(lin, 2), { x: 110, y: 20 });
  assert.ok(Math.abs(SH.gradientOffsetAt(lin, 60, 20) - 0.5) < 1e-9);
  assert.ok(Math.abs(SH.gradientOffsetAt(lin, 35, 20) - 0.25) < 1e-9);
  assert.strictEqual(SH.gradientOffsetAt(lin, -500, 20), 0);
  assert.strictEqual(SH.gradientOffsetAt(lin, 500, 20), 1);
  // projection ignores perpendicular distance
  assert.ok(Math.abs(SH.gradientOffsetAt(lin, 60, 999) - 0.5) < 1e-9);
  const rad = { type: 'radial', cx: 50, cy: 60, r0: 0, r1: 40, stops: [{ o: 0, c: '#ff0000', a: 1 }, { o: 1, c: '#0000ff', a: 1 }] };
  const rax = SH.gradientAxis(rad);
  assert.strictEqual(rax.type, 'radial');
  assert.deepStrictEqual(SH.gradientPointAt(rad, 0.25), { x: 60, y: 60 });
  assert.ok(Math.abs(SH.gradientOffsetAt(rad, 70, 60) - 0.5) < 1e-9);
  assert.strictEqual(SH.gradientOffsetAt(rad, 90, 60), 1);
  assert.strictEqual(SH.gradientAxis({ type: 'linear', x0: NaN, y0: 0, x1: 1, y1: 1 }), null);
  assert.strictEqual(SH.gradientAxis(null), null);

  // interpolated stop colors/alpha + add at arbitrary offset
  const mid = SH.gradientStopColorAt(lin, 0.5);
  assert.strictEqual(mid.c, '#808080');
  assert.ok(Math.abs(mid.a - 0.5) < 1e-9);
  assert.deepStrictEqual(SH.gradientStopColorAt(lin, 0), { c: '#000000', a: 1 });
  assert.deepStrictEqual(SH.gradientStopColorAt(lin, 1), { c: '#ffffff', a: 0 });
  const added = SH.addGradientStopAt(lin.stops, 0.25);
  assert.strictEqual(added.stops.length, 3);
  assert.strictEqual(added.index, 1);
  assert.ok(Math.abs(added.stops[1].o - 0.25) < 1e-9);
  assert.strictEqual(added.stops[1].c, '#404040');
  assert.ok(Math.abs(added.stops[1].a - 0.75) < 1e-9);
  assert.strictEqual(SH.addGradientStopAt(lin.stops, 0).index, 1);
  assert.strictEqual(SH.addGradientStopAt(lin.stops, 1).index, 2);
  const addedLow = SH.addGradientStopAt(lin.stops, -5);
  assert.strictEqual(addedLow.index, 1); assert.strictEqual(addedLow.stops[1].o, 0);
  assert.strictEqual(addedLow.stops[0].o, 0);

  // moving a stop updates offset, clamps, and reorders index when crossing neighbours
  const three = [{ o: 0, c: '#000000', a: 1 }, { o: 0.5, c: '#808080', a: 1 }, { o: 1, c: '#ffffff', a: 1 }];
  const mv = SH.moveGradientStop(three, 1, 0.25);
  assert.strictEqual(mv.index, 1); assert.ok(Math.abs(mv.stops[1].o - 0.25) < 1e-9);
  const mv2 = SH.moveGradientStop([{ o: 0, c: '#000000', a: 1 }, { o: 0.25, c: '#404040', a: 1 }, { o: 0.5, c: '#808080', a: 1 }, { o: 1, c: '#ffffff', a: 1 }], 1, 0.75);
  assert.strictEqual(mv2.index, 2);
  assert.deepStrictEqual(mv2.stops.map(s => s.o), [0, 0.5, 0.75, 1]);
  assert.strictEqual(mv2.stops[2].c, '#404040');
  const mvBad = SH.moveGradientStop(three, 99, 0.4);
  assert.strictEqual(mvBad.stops.length, 3);
  assert.strictEqual(SH.moveGradientStop(three, 0, -2).stops[0].o, 0);
  assert.strictEqual(SH.moveGradientStop(three, 2, 9).stops[2].o, 1);

  // radial focus clamping + normalizeFill keeps focus + render/SVG honor it
  const rf = { type: 'radial', cx: 50, cy: 60, r0: 0, r1: 40, fx: 500, fy: -300, stops: [] };
  SH.clampRadialFocus(rf);
  assert.strictEqual(rf.r1, 40);
  assert.ok(Math.hypot(rf.fx - 50, rf.fy - 60) <= 39.999 + 1e-6);
  assert.ok(Math.abs(Math.hypot(rf.fx - 50, rf.fy - 60) - 39.999) < 0.002);
  const rf2 = { type: 'radial', cx: 10, cy: 10, r1: -5, fx: NaN, fy: undefined, r0: 99 };
  SH.clampGradientFill(rf2);
  assert.strictEqual(rf2.r1, 1); assert.strictEqual(rf2.cx, 10); assert.strictEqual(rf2.cy, 10);
  assert.ok(Number.isFinite(rf2.fx) && Number.isFinite(rf2.fy));
  assert.ok(rf2.r0 <= rf2.r1);
  const nf = SH.normalizeFill({ type: 'radial', cx: 50, cy: 60, r1: 40, fx: 500, fy: 60, stops: [{ o: 0, c: '#000', a: 1 }, { o: 1, c: '#fff', a: 1 }] });
  assert.ok(nf.fx <= nf.cx + nf.r1 && nf.fx > nf.cx);
  assert.strictEqual(nf.fy, 60);
  const nfDefault = SH.normalizeFill({ type: 'radial', cx: 10, cy: 20, r1: 30, stops: [{ o: 0, c: '#000', a: 1 }, { o: 1, c: '#fff', a: 1 }] });
  assert.strictEqual(nfDefault.fx, 10); assert.strictEqual(nfDefault.fy, 20);
  // applyFillStyle passes focus as inner circle for radial gradients
  let rgArgs = null;
  const fakeGrad = { addColorStop() {} };
  const fakeCtx = { createRadialGradient() { rgArgs = Array.from(arguments); return fakeGrad; }, fillStyle: null };
  assert.strictEqual(SH.applyFillStyle(fakeCtx, { type: 'radial', cx: 50, cy: 60, r0: 0, r1: 40, fx: 70, fy: 60, stops: [{ o: 0, c: '#000', a: 1 }, { o: 1, c: '#fff', a: 1 }] }), true);
  assert.deepStrictEqual(rgArgs, [70, 60, 0, 50, 60, 40]);
  const svgRad = SH.gradientToSVG({ type: 'radial', cx: 50, cy: 60, r0: 0, r1: 40, fx: 70, fy: 60, stops: [{ o: 0, c: '#000', a: 1 }, { o: 1, c: '#fff', a: 1 }] }, 'g1');
  assert.ok(svgRad.includes('fx="70"') && svgRad.includes('fy="60"') && svgRad.includes('cx="50"') && svgRad.includes('cy="60"'), svgRad);
  const svgClamped = SH.gradientToSVG({ type: 'radial', cx: 50, cy: 60, r0: 0, r1: 40, fx: 500, fy: 60, stops: [{ o: 0, c: '#000', a: 1 }, { o: 1, c: '#fff', a: 1 }] }, 'g2');
  assert.ok(!svgClamped.includes('fx="500"') && /fx="89\.999"/.test(svgClamped), svgClamped);

  // stop bar geometry sits below shape bounds and clamps into the canvas
  const bar = SH.gradientStopBarRect({ p: [[100, 100], [200, 160]] }, 540, 540);
  assert.strictEqual(bar.x, 150 - bar.w / 2);
  assert.strictEqual(bar.w, 124);
  assert.strictEqual(bar.h, 6);
  assert.strictEqual(bar.y, 160 + 22);
  const barMin = SH.gradientStopBarRect({ p: [[100, 100], [110, 110]] }, 540, 540);
  assert.strictEqual(barMin.w, 96);
  const barMax = SH.gradientStopBarRect({ p: [[0, 0], [500, 100]] }, 540, 540);
  assert.ok(barMax.w <= 240 && barMax.x >= 4 && barMax.x + barMax.w <= 536);
  const barEdge = SH.gradientStopBarRect({ p: [[500, 530], [530, 538]] }, 540, 540);
  assert.ok(barEdge.y <= 540 - 28 && barEdge.x + barEdge.w <= 536 && barEdge.x >= 4);
  assert.strictEqual(SH.gradientStopBarRect({ p: [] }, 540, 540), null);
}
// SVG optimizer helpers (post-57 C10): rounding, metadata strip, empty groups, defs dedupe.
{
  assert.strictEqual(typeof SH.optimizeSVG, 'function');
  const src = '<svg xmlns="http://www.w3.org/2000/svg">  <!-- comment --><metadata>meta</metadata><title>t</title><desc>d</desc>' +
    '<defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#00ff00"/></linearGradient>' +
    '<linearGradient id="g2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#00ff00"/></linearGradient></defs>' +
    '<g>   <rect x="1.23456" y="2.0" width="10.000" height="5.6789" fill="url(#g2)"/>   </g><g></g><g/></svg>';
  const opt = SH.optimizeSVG(src, { precision: 2 });
  assert.ok(!opt.includes('<!--') && !opt.includes('<metadata') && !opt.includes('<title') && !opt.includes('<desc'), opt);
  assert.ok(!/<g>\s*<\/g>/.test(opt) && !opt.includes('<g/>'), opt);
  assert.ok(opt.includes('x="1.23"') && opt.includes('y="2"') && opt.includes('width="10"') && opt.includes('height="5.68"'), opt);
  assert.ok(opt.includes('id="g1"') && !opt.includes('id="g2"'), opt);
  assert.ok(opt.includes('fill="url(#g1)"'), opt);
  assert.strictEqual((opt.match(/linearGradient/g) || []).length, 2, 'one open + one close tag remain');
  assert.ok(!/>\s+</.test(opt), 'inter-tag whitespace collapsed');
  const opt0 = SH.optimizeSVG('<svg><rect x="1.6" y="2.4" width="3.5" height="4.5"/></svg>', { precision: 0 });
  assert.ok(opt0.includes('x="2"') && opt0.includes('y="2"') && opt0.includes('width="4"') && opt0.includes('height="5"'), opt0);
  const keep = SH.optimizeSVG('<svg><image href="data:image/png;base64,AAAA" x="1.234" width="2.345"/><rect x="1.234" fill="url(#keep)"/></svg>', { precision: 1, dedupeDefs: false, stripMetadata: false, stripEmptyGroups: false });
  assert.ok(keep.includes('href="data:image/png;base64,AAAA"'), keep);
  assert.ok(keep.includes('x="1.2"') && keep.includes('width="2.3"'), keep);
  assert.ok(keep.includes('fill="url(#keep)"'), keep);
  const node = SH.optimizeSVG('<svg><use href="#g2"/><rect x="0" y="0"/></svg>', { precision: 0 });
  assert.ok(node.includes('href="#g2"'), 'unmapped href stays untouched');
  // Router handles: transform lists still optimized numerically.
  const tr = SH.optimizeSVG('<svg><g transform="translate(1.234 5.678) rotate(45)"><path d="M 10.126 20.444 L 30.987 40.123"/></g></svg>', { precision: 2 });
  assert.ok(tr.includes('translate(1.23 5.68)') && tr.includes('rotate(45)'), tr);
  assert.ok(tr.includes('d="M 10.13 20.44 L 30.99 40.12"'), tr);
  assert.strictEqual(SH.optimizeSVG(''), '');
}
// post-57 C11: ink bottle style pick/apply + merge-shape union painting helpers.
{
  const rectShape = (x, y, w, h, extra) => Object.assign({
    p: [[x, y, .6, 0, 0, 0, 0, 'corner'], [x + w, y, .6, 0, 0, 0, 0, 'corner'], [x + w, y + h, .6, 0, 0, 0, 0, 'corner'], [x, y + h, .6, 0, 0, 0, 0, 'corner']],
    closed: true
  }, extra || {});

  // strokeRibbonShape produces a closed filled ribbon around a stroke.
  const ribbon = SH.strokeRibbonShape({ p: [[0, 0, .6, 0, 0, 0, 0, 'smooth'], [100, 0, .6, 0, 0, 0, 0, 'smooth']], w: 10, c: '#224466', cap: 'round' }, { steps: 4 });
  assert.ok(ribbon && ribbon.closed && ribbon.p.length >= 12, 'ribbon closed polygon');
  assert.strictEqual(ribbon.fill.type, 'solid');
  assert.strictEqual(ribbon.fill.color, '#224466');
  const rb = SH.shapeBounds(ribbon);
  assert.ok(rb.x < -4 && rb.x > -7 && rb.w > 108 && rb.h > 9 && rb.h < 11, JSON.stringify(rb));
  assert.ok(SH.pointInPolygon(SH.flattenShape(ribbon, 2), 50, 0));
  assert.ok(!SH.pointInPolygon(SH.flattenShape(ribbon, 2), 50, 20));
  const buttRib = SH.strokeRibbonShape({ p: [[0, 0], [100, 0]], w: 8, cap: 'butt' }, { steps: 2 });
  const bb = SH.shapeBounds(buttRib);
  assert.ok(Math.abs(bb.x) < 0.01 && Math.abs(bb.w - 100) < 0.01, JSON.stringify(bb));

  // inkStyleFromShape captures stroke and gradient fill with stops/angle.
  const srcShape = rectShape(10, 20, 80, 40, { c: '#ff0000', w: 9, cap: 'square', join: 'bevel', taperStart: 0.5, taperEnd: 1.5 });
  srcShape.fill = SH.makeFill('linear', '#000000', '#ffffff', SH.shapeBounds(srcShape), 45);
  srcShape.fill.stops = [{ o: 0, c: '#112233', a: 0.5 }, { o: 0.4, c: '#445566', a: 1 }, { o: 1, c: '#778899', a: 1 }];
  const picked = SH.inkStyleFromShape(srcShape);
  assert.strictEqual(picked.c, '#ff0000');
  assert.strictEqual(picked.w, 9);
  assert.strictEqual(picked.cap, 'square');
  assert.strictEqual(picked.join, 'bevel');
  assert.strictEqual(picked.taperStart, 0.5);
  assert.strictEqual(picked.fillType, 'linear');
  assert.strictEqual(picked.colorA, '#112233');
  assert.strictEqual(picked.colorB, '#778899');
  assert.strictEqual(picked.stops.length, 3);
  assert.ok(Math.abs(picked.angle - 45) < 0.1, String(picked.angle));
  assert.strictEqual(SH.inkStyleFromShape(null), null);

  // applyInkStyle modes: stroke, fill, both, clear.
  const dst = rectShape(0, 0, 50, 30, { c: '#111111', w: 2 });
  assert.strictEqual(SH.applyInkStyle(dst, picked, { mode: 'stroke' }), true);
  assert.strictEqual(dst.c, '#ff0000');
  assert.strictEqual(dst.w, 9);
  assert.strictEqual(dst.cap, 'square');
  assert.strictEqual(dst.join, 'bevel');
  assert.strictEqual(dst.taperStart, 0.5);
  assert.strictEqual(dst.fill, undefined);
  assert.strictEqual(SH.applyInkStyle(dst, picked, { mode: 'fill' }), true);
  assert.strictEqual(dst.fill.type, 'linear');
  assert.strictEqual(dst.fill.stops.length, 3);
  assert.strictEqual(dst.fill.stops[0].c, '#112233');
  assert.strictEqual(dst.closed, true);
  assert.strictEqual(SH.applyInkStyle(dst, picked, { mode: 'stroke' }), false, 'unchanged stroke reports false');
  assert.strictEqual(SH.applyInkStyle(dst, { fillType: 'solid', colorA: '#00ff00' }, { mode: 'both' }), true);
  assert.strictEqual(dst.fill.type, 'solid');
  assert.strictEqual(dst.fill.color, '#00ff00');
  assert.strictEqual(SH.applyInkStyle(dst, picked, { mode: 'clear' }), true);
  assert.ok(!('fill' in dst));
  assert.strictEqual(SH.applyInkStyle(dst, picked, { mode: 'clear' }), false);

  // applyInkBottleToShapes: selection indices, all shapes, invalid skipped, count/changed.
  const a = rectShape(0, 0, 10, 10, { c: '#111111', w: 1 });
  const b = rectShape(20, 0, 10, 10, { c: '#222222', w: 1 });
  const c = rectShape(40, 0, 10, 10, { c: '#333333', w: 1 });
  const r1 = SH.applyInkBottleToShapes([a, b, c], [0, 2, 99, 0], { c: '#abcdef', w: 5, cap: 'butt', fillType: 'none' }, { mode: 'stroke' });
  assert.strictEqual(r1.count, 2);
  assert.strictEqual(r1.changed, 2);
  assert.deepStrictEqual(r1.indices, [0, 2]);
  assert.strictEqual(a.c, '#abcdef'); assert.strictEqual(a.w, 5); assert.strictEqual(a.cap, 'butt');
  assert.strictEqual(b.c, '#222222');
  assert.strictEqual(c.c, '#abcdef');
  const r2 = SH.applyInkBottleToShapes([a, b, c], 'all', { c: '#fedcba', w: 3, fillType: 'solid', colorA: '#00aa00' }, { mode: 'both' });
  assert.strictEqual(r2.count, 3);
  assert.ok(a.fill && a.fill.type === 'solid' && a.fill.color === '#00aa00');
  assert.strictEqual(b.fill.color, '#00aa00');
  assert.strictEqual(c.c, '#fedcba');

  // inkBottleHitTest returns topmost shape and uses stroke width in the pad.
  const hitList = [rectShape(0, 0, 40, 40, { c: '#111', w: 2 }), rectShape(20, 20, 40, 40, { c: '#222', w: 2 }), { p: [[100, 100], [200, 100]], c: '#333', w: 20 }];
  assert.strictEqual(SH.inkBottleHitTest(hitList, 30, 30), 1);
  assert.strictEqual(SH.inkBottleHitTest(hitList, 5, 5), 0);
  assert.strictEqual(SH.inkBottleHitTest(hitList, 150, 112), 2);
  assert.strictEqual(SH.inkBottleHitTest(hitList, 150, 140), -1);
  assert.strictEqual(SH.inkBottleHitTest([], 0, 0), -1);

  // mergeStrokeIntoShapes: target selected or hit under the stroke; open strokes become ribbons.
  const target = rectShape(0, 0, 100, 100, { c: '#123456', w: 2, fill: { type: 'solid', color: '#00aaff' } });
  const stroke = { p: [[80, 50, .6, 0, 0, 0, 0, 'smooth'], [150, 50, .6, 0, 0, 0, 0, 'smooth']], c: '#ff0000', w: 12, cap: 'round' };
  const m1 = SH.mergeStrokeIntoShapes([target], [], stroke, { points: stroke.p, ribbonSteps: 3, steps: 8 });
  assert.strictEqual(m1.ok, true);
  assert.strictEqual(m1.merged, true);
  assert.deepStrictEqual(m1.replaced, [0]);
  assert.ok(m1.shapes.length >= 1 && m1.shapes[0].closed);
  const mb = SH.shapeBounds(m1.shapes[0]);
  assert.ok(mb.x + mb.w > 140 && mb.x >= -1, JSON.stringify(mb));
  assert.strictEqual(m1.shapes[0].fill.color, '#00aaff');
  assert.strictEqual(target.p.length, 4, 'input shape not mutated');

  const openTarget = { p: [[50, 0, .6, 0, 0, 0, 0, 'smooth'], [50, 100, .6, 0, 0, 0, 0, 'smooth']], c: '#cc0000', w: 10, cap: 'round' };
  const cross = { p: [[0, 50, .6, 0, 0, 0, 0, 'smooth'], [100, 50, .6, 0, 0, 0, 0, 'smooth']], c: '#0000cc', w: 10, cap: 'round' };
  const m2 = SH.mergeStrokeIntoShapes([openTarget], [], cross, { points: cross.p, ribbonSteps: 3, steps: 8 });
  assert.strictEqual(m2.ok, true);
  assert.strictEqual(m2.merged, true);
  assert.deepStrictEqual(m2.replaced, [0]);
  assert.ok(m2.shapes[0].fill && m2.shapes[0].fill.type === 'solid', 'open stroke target converted to filled region');
  assert.strictEqual(m2.shapes[0].fill.color, '#cc0000');
  assert.strictEqual(openTarget.closed, undefined, 'open target untouched');

  // No target: returns a standalone ribbon shape rather than a raw open stroke.
  const m3 = SH.mergeStrokeIntoShapes([], [], stroke, { points: stroke.p, ribbonSteps: 3, steps: 8 });
  assert.strictEqual(m3.ok, true);
  assert.strictEqual(m3.merged, false);
  assert.deepStrictEqual(m3.replaced, []);
  assert.strictEqual(m3.shapes.length, 1);
  assert.strictEqual(m3.shapes[0].closed, true);
  assert.strictEqual(m3.shapes[0].fill.color, '#ff0000');

  // Explicit selection targets that shape even when the stroke is elsewhere (union may be multi-part).
  const far = rectShape(0, 0, 40, 40, { c: '#111', w: 2, fill: { type: 'solid', color: '#eeeeee' } });
  const farStroke = { p: [[200, 100], [260, 100]], c: '#333', w: 8, cap: 'round' };
  const m4 = SH.mergeStrokeIntoShapes([far], [0], farStroke, { points: farStroke.p, ribbonSteps: 2, steps: 6 });
  assert.strictEqual(m4.ok, true);
  assert.strictEqual(m4.merged, true);
  assert.deepStrictEqual(m4.replaced, [0]);
  assert.ok(m4.shapes.length >= 2, 'disjoint union yields multiple shapes');
  assert.ok(m4.shapes.every(s => s.closed && s.fill && s.fill.color === '#eeeeee'));

  // findMergeTargets finds shapes under stroke samples and ignores distant ones.
  const targets = SH.findMergeTargets([rectShape(0, 0, 20, 20), rectShape(80, 80, 20, 20)], [[5, 5], [10, 10], [15, 15]], 4);
  assert.deepStrictEqual(targets, [0]);
}
console.log('shape-engine tests OK');
