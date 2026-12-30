"""Playwright smoke: gradient handles polish (post-57 C8 / queue 17).

Covers:
- On-canvas gradient stop bar + stop markers rendered in the Vector overlay.
- Clicking the stop bar adds a stop at the clicked offset with interpolated color/alpha.
- Dragging a stop marker updates offset, reorders stops when crossing another stop,
  and is one undoable history entry.
- Keyboard Left/Right nudges the selected stop offset, Delete removes it (min 2 guard).
- Gradient handles snap to grid and shape nodes while dragging; arrow-key nudge moves
  the selected gradient handle (Shift = 10px step).
- Radial focus clamps to the radius circle and radius clamps to a minimum of 1.
"""
import os
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
checks = []


def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if not cond else ''))
    if not cond:
        errors.append(name + ((' :: ' + str(detail)) if detail else ''))


LINEAR_SETUP = """() => {
  cur.f = 0; cur.l = 1;
  const fr = frames[cur.f]; if (!fr.v) fr.v = {};
  const shape = {
    p: [[100,100,.6,0,0,0,0,'corner'],[300,100,.6,0,0,0,0,'corner'],
        [300,250,.6,0,0,0,0,'corner'],[100,250,.6,0,0,0,0,'corner']],
    closed: true, c: '#16202b', w: 4, cap: 'round', join: 'round',
    fill: { type: 'linear', x0: 100, y0: 100, x1: 300, y1: 100,
            stops: [{ o: 0, c: '#ff0000', a: 1 }, { o: 1, c: '#0000ff', a: 1 }] }
  };
  fr.v[cur.l] = [shape];
  if (window.__PATH) { window.__PATH.sel = 0; window.__PATH.node = -1; window.__PATH.sels = [];
    window.__PATH.pivot = null; window.__PATH.drag = null; window.__PATH.gradHandle = null;
    window.__PATH.gradStop = -1; window.__PATH.gradShape = -1; }
  try { window.__setSnap({ grid: false, center: false, point: false, obj: false }); } catch (_) {}
  window.__setSnap = (o) => {
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
    set('snapOn', o.grid); set('snapCenter', o.center); set('snapPoint', o.point); set('snapObj', o.obj);
    const g = document.getElementById('gridSize'); if (g && o.gridSize) g.value = String(o.gridSize);
  };
  window.__setSnap({ grid: false, center: false, point: false, obj: false });
  if (typeof setTool === 'function') setTool('vec');
  if (typeof render === 'function') render();
  return {
    tool: (typeof tool !== 'undefined' ? tool : '?'),
    bar: window.__gradientStopBar(frames[cur.f].v[cur.l][0]),
    histLen: hist.length,
    hasFocusInNormalize: (() => {
      const nf = window.AvaShapes.normalizeFill({ type: 'radial', cx: 50, cy: 60, r1: 40, fx: 70, fy: 60,
        stops: [{ o: 0, c: '#000', a: 1 }, { o: 1, c: '#fff', a: 1 }] });
      return nf && nf.fx === 70 && nf.fy === 60;
    })()
  };
}"""


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
        ctx = browser.new_context(viewport={'width': 1400, 'height': 900})
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.goto(HTML, wait_until='load')
        page.wait_for_function("() => !!window.__flipbookBooted && !!window.AvaShapes", timeout=15000)

        setup = page.evaluate(LINEAR_SETUP)
        ok('Vector tool fixture with linear gradient and stop bar geometry is ready',
           setup['tool'] == 'vec' and abs(setup['bar']['w'] - 224) < 0.01
           and abs(setup['bar']['x'] - 88) < 0.01 and abs(setup['bar']['y'] - 272) < 0.01
           and setup['bar']['h'] == 6 and setup['hasFocusInNormalize'], setup)

        # Overlay draws gradient handles + stop bar + stop markers at bar x + offset*barW, y = bar.y + bar.h + 7.
        overlay = page.evaluate("""() => {
          const bar = window.__gradientStopBar(frames[cur.f].v[cur.l][0]);
          const calls = { arcs: [], rects: 0, texts: [], strokes: 0 };
          const spy = {
            save(){}, restore(){}, beginPath(){}, closePath(){}, stroke(){ calls.strokes++; }, fill(){},
            arc(x, y, r){ calls.arcs.push([x, y, r]); }, rect(){ calls.rects++; }, fillRect(){}, strokeRect(){},
            setLineDash(){}, bezierCurveTo(){}, moveTo(){}, lineTo(){}, fillText(t){ calls.texts.push(String(t)); }
          };
          window.__pathOverlay(spy, 0);
          const markerY = bar.y + bar.h + 7;
          const hasStop = (x) => calls.arcs.some(a => Math.abs(a[0] - x) < 0.01 && Math.abs(a[1] - markerY) < 0.01 && Math.abs(a[2] - 4.5) < 0.01);
          return { bar, markerY, has0: hasStop(bar.x), has1: hasStop(bar.x + bar.w),
                   hasA: calls.arcs.some(a => Math.abs(a[0] - 100) < 0.01 && Math.abs(a[1] - 100) < 0.01 && Math.abs(a[2] - 6) < 0.01),
                   hasB: calls.arcs.some(a => Math.abs(a[0] - 300) < 0.01 && Math.abs(a[1] - 100) < 0.01 && Math.abs(a[2] - 6) < 0.01),
                   stopText: calls.texts.some(t => t.includes('stops:')), arcCount: calls.arcs.length };
        }""")
        ok('overlay draws linear gradient A/B handles plus the stop bar with both stop markers',
           overlay['hasA'] and overlay['hasB'] and overlay['has0'] and overlay['has1'] and overlay['stopText'], overlay)

        # Click the stop bar at 50% adds a stop with interpolated color and one history entry.
        added = page.evaluate("""() => {
          const bar = window.__gradientStopBar(frames[cur.f].v[cur.l][0]);
          const before = hist.length;
          const x = bar.x + 0.5 * bar.w, y = bar.y + 3;
          const r = window.__pathDown({ x, y });
          const shape = frames[cur.f].v[cur.l][0];
          const info = (document.getElementById('vsStopsInfo') || {}).textContent || '';
          return { r, before, after: hist.length, stops: shape.fill.stops.slice(), gradHandle: window.__PATH.gradHandle,
                   gradStop: window.__PATH.gradStop, gradShape: window.__PATH.gradShape, info };
        }""")
        ok('clicking the stop bar adds a stop at the clicked offset with interpolated color/alpha',
           added['r'] and added['after'] - added['before'] == 1 and len(added['stops']) == 3
           and abs(added['stops'][1]['o'] - 0.5) < 0.011 and added['stops'][1]['c'] == '#800080'
           and abs(added['stops'][1]['a'] - 1) < 0.001 and added['gradHandle'] == 'gs'
           and added['gradStop'] == 1 and added['gradShape'] == 0 and '3 stops' in added['info'], added)

        undo_add = page.evaluate("""() => {
          undo();
          return { stops: frames[cur.f].v[cur.l][0].fill.stops.slice() };
        }""")
        ok('undo removes the bar-added stop and restores 2 stops',
           len(undo_add['stops']) == 2 and abs(undo_add['stops'][0]['o']) < 1e-9 and abs(undo_add['stops'][1]['o'] - 1) < 1e-9, undo_add)

        # Add 0.5 then 0.25 via bar clicks (fresh history), then drag the 0.5 marker past 0.25 -> reorder + offset.
        drag = page.evaluate("""() => {
          redoF();
          const bar = window.__gradientStopBar(frames[cur.f].v[cur.l][0]);
          window.__pathDown({ x: bar.x + 0.25 * bar.w, y: bar.y + 3 }); // insert 0.25 -> [0,.25,.5,1]
          const shape = frames[cur.f].v[cur.l][0];
          const before = hist.length;
          const x05 = bar.x + 0.5 * bar.w, markerY = bar.y + bar.h + 7;
          const down = window.__pathDown({ x: x05, y: markerY });
          const kind = window.__PATH.drag && window.__PATH.drag.kind;
          const idx0 = window.__PATH.drag && window.__PATH.drag.idx;
          window.__pathMove({ x: bar.x + 0.1 * bar.w, y: markerY });
          const midStops = shape.fill.stops.map(s => ({ o: +s.o.toFixed(4), c: s.c }));
          const midIdx = window.__PATH.gradStop;
          window.__pathUp();
          return { down, kind, idx0, before, after: hist.length, midStops, midIdx,
                   stops: shape.fill.stops.map(s => ({ o: +s.o.toFixed(4), c: s.c })),
                   gradStop: window.__PATH.gradStop, info: (document.getElementById('vsStopsInfo') || {}).textContent || '' };
        }""")
        ok('dragging a stop marker changes its offset and reorders stops when crossing another stop (one undo entry)',
           drag['down'] and drag['kind'] == 'gs' and drag['idx0'] == 2 and drag['after'] - drag['before'] == 1
           and [s['o'] for s in drag['stops']] == [0, 0.1, 0.25, 1]
           and drag['stops'][1]['c'] == '#800080' and drag['stops'][2]['c'] == '#c00040'
           and drag['gradStop'] == 1 and '4 stops' in drag['info'], drag)
        ok('drag stops are sorted by offset throughout the move (live reorder)',
           [s['o'] for s in drag['midStops']] == [0, 0.1, 0.25, 1] and drag['midIdx'] == 1, drag)

        undo_drag = page.evaluate("""() => {
          undo();
          const stops = frames[cur.f].v[cur.l][0].fill.stops;
          return { os: stops.map(s => +(+s.o).toFixed(4)), cs: stops.map(s => s.c) };
        }""")
        ok('undo restores stop order/offsets after the marker drag',
           undo_drag['os'] == [0, 0.25, 0.5, 1] and undo_drag['cs'][2] == '#800080', undo_drag)

        # Keyboard stop offset nudge + delete (with min-2 guard).
        keys = page.evaluate("""() => {
          const bar = window.__gradientStopBar(frames[cur.f].v[cur.l][0]);
          const markerY = bar.y + bar.h + 7;
          window.__pathDown({ x: bar.x + 0.5 * bar.w, y: markerY });
          window.__pathUp();
          const selBefore = { idx: window.__PATH.gradStop, h: window.__PATH.gradHandle, shape: window.__PATH.gradShape };
          const before = hist.length;
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true, cancelable: true }));
          const afterShift = frames[cur.f].v[cur.l][0].fill.stops.map(s => +(+s.o).toFixed(4));
          const h1 = hist.length;
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
          const afterLeft = frames[cur.f].v[cur.l][0].fill.stops.map(s => +(+s.o).toFixed(4));
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }));
          const afterDel = frames[cur.f].v[cur.l][0].fill.stops.map(s => +(+s.o).toFixed(4));
          const info = (document.getElementById('vsStopsInfo') || {}).textContent || '';
          // Delete below 2 stops must be refused.
          window.__pathDown({ x: bar.x, y: markerY }); window.__pathUp();
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }));
          const lenAfterGuard = frames[cur.f].v[cur.l][0].fill.stops.length;
          return { selBefore, before, h1, afterShift, afterLeft, afterDel, info, lenAfterGuard,
                   gradStop: window.__PATH.gradStop };
        }""")
        ok('Shift+ArrowRight nudges selected stop offset by 0.05; ArrowLeft by 0.01',
           keys['selBefore'] == {'idx': 2, 'h': 'gs', 'shape': 0}
           and keys['h1'] - keys['before'] == 1
           and keys['afterShift'] == [0, 0.25, 0.55, 1]
           and keys['afterLeft'] == [0, 0.25, 0.54, 1], keys)
        ok('Delete removes the selected stop marker (panel info updates) and refuses below 2 stops',
           keys['afterDel'] == [0, 0.25, 1] and '3 stops' in keys['info'] and keys['lenAfterGuard'] == 2, keys)

        # Handle snapping: grid then shape-node snap.
        snap = page.evaluate("""() => {
          const shape = frames[cur.f].v[cur.l][0];
          shape.fill.stops = [{ o: 0, c: '#ff0000', a: 1 }, { o: 1, c: '#0000ff', a: 1 }];
          window.__PATH.gradHandle = null; window.__PATH.gradStop = -1; window.__PATH.gradShape = -1;
          // grid snapping for A handle
          window.__setSnap({ grid: true, center: false, point: false, obj: false, gridSize: 20 });
          const before = hist.length;
          window.__pathDown({ x: shape.fill.x0, y: shape.fill.y0 });
          const kind0 = window.__PATH.drag && window.__PATH.drag.kind;
          window.__pathMove({ x: 113, y: 127 });
          const g0 = [shape.fill.x0, shape.fill.y0];
          window.__pathUp();
          // node snapping for B handle -> near node (100,250)
          window.__setSnap({ grid: false, center: false, point: true, obj: true, gridSize: 20 });
          window.__pathDown({ x: shape.fill.x1, y: shape.fill.y1 });
          const kind1 = window.__PATH.drag && window.__PATH.drag.kind;
          window.__pathMove({ x: 104, y: 247 });
          const g1 = [shape.fill.x1, shape.fill.y1];
          window.__pathUp();
          // snapping disabled: raw move
          window.__setSnap({ grid: false, center: false, point: false, obj: false });
          window.__pathDown({ x: shape.fill.x1, y: shape.fill.y1 });
          window.__pathMove({ x: 251.5, y: 141.25 });
          const raw = [shape.fill.x1, shape.fill.y1];
          window.__pathUp();
          return { kind0, kind1, g0, g1, raw, histDelta: hist.length - before };
        }""")
        ok('gradient A handle snaps to the grid (20px) when grid snap is on',
           snap['kind0'] == 'g0' and snap['g0'] == [120, 120], snap)
        ok('gradient B handle snaps to a nearby shape node and moves freely when snapping is off',
           snap['kind1'] == 'g1' and snap['g1'] == [100, 250] and snap['raw'] == [251.5, 141.25], snap)

        # Arrow-key nudge on selected gradient handle (1px, Shift 10px).
        nudge = page.evaluate("""() => {
          const shape = frames[cur.f].v[cur.l][0];
          shape.fill.x0 = 120; shape.fill.y0 = 120; shape.fill.x1 = 200; shape.fill.y1 = 120;
          window.__setSnap({ grid: false, center: false, point: false, obj: false });
          window.__pathDown({ x: 120, y: 120 });
          window.__pathUp();
          const handle = window.__PATH.gradHandle;
          const before = hist.length;
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true, cancelable: true }));
          return { handle, before, after: hist.length, x0: shape.fill.x0, y0: shape.fill.y0 };
        }""")
        ok('keyboard arrows nudge the selected gradient handle (1px, Shift = 10px) with one undo entry per press',
           nudge['handle'] == 'g0' and nudge['after'] - nudge['before'] == 2
           and nudge['x0'] == 121 and nudge['y0'] == 130, nudge)

        # Radial: radius minimum clamp + focus clamped inside the circle + focus influences rendering.
        radial = page.evaluate("""() => {
          const shape = frames[cur.f].v[cur.l][0];
          shape.fill = { type: 'radial', cx: 200, cy: 170, r0: 0, r1: 80, fx: 200, fy: 170,
                         stops: [{ o: 0, c: '#ff0000', a: 1 }, { o: 1, c: '#0000ff', a: 1 }] };
          window.__setSnap({ grid: false, center: false, point: false, obj: false });
          window.__PATH.gradHandle = null; window.__PATH.gradStop = -1; window.__PATH.gradShape = -1;
          if (typeof render === 'function') render();
          // shrink radius below 1 -> clamped to 1
          window.__pathDown({ x: 280, y: 170 });
          const kindR = window.__PATH.drag && window.__PATH.drag.kind;
          window.__pathMove({ x: 200.2, y: 170 });
          const rMin = shape.fill.r1;
          window.__pathUp();
          // reset radius and drag focus far outside -> clamped inside circle
          shape.fill.r1 = 80; shape.fill.fx = 200; shape.fill.fy = 170; shape.fill.cx = 200; shape.fill.cy = 170;
          window.__pathDown({ x: 200, y: 170 });
          const kindF = window.__PATH.drag && window.__PATH.drag.kind;
          window.__pathMove({ x: 900, y: 900 });
          const dx = shape.fill.fx - shape.fill.cx, dy = shape.fill.fy - shape.fill.cy;
          const dist = Math.hypot(dx, dy);
          window.__pathUp();
          // SVG export reflects clamped focus
          const svg = window.AvaShapes.gradientToSVG(shape.fill, 'gg');
          // applyFillStyle builds radial gradient from focus -> center
          let rgArgs = null; const grad = { addColorStop() {} };
          const fake = { createRadialGradient() { rgArgs = Array.from(arguments); return grad; }, fillStyle: null };
          window.AvaShapes.applyFillStyle(fake, shape.fill);
          return { kindR, rMin, kindF, fx: shape.fill.fx, fy: shape.fill.fy, dist, r1: shape.fill.r1, svg, rgArgs,
                   cx: shape.fill.cx, cy: shape.fill.cy };
        }""")
        ok('radial radius drag clamps to a minimum of 1',
           radial['kindR'] == 'gr' and abs(radial['rMin'] - 1) < 1e-6, radial)
        ok('radial focus drag clamps inside the circle radius and keeps radius unchanged',
           radial['kindF'] == 'gf' and radial['r1'] == 80 and radial['dist'] <= 80
           and radial['dist'] > 79.9 and abs(radial['cx']) == 200 and radial['cy'] == 170, radial)
        ok('radial SVG and canvas fill use the clamped focus point (fx/fy differs from center)',
           abs(radial['fx'] - 200) > 10 and ('fx="' + str(round(radial['fx'], 3)).rstrip('0').rstrip('.')) in radial['svg']
           and radial['rgArgs'] is not None and abs(radial['rgArgs'][0] - radial['fx']) < 0.002
           and radial['rgArgs'][3] == 200 and radial['rgArgs'][4] == 170 and radial['rgArgs'][5] == 80, radial)

        # Radial overlay still draws the stop bar; radius/focus nudge via arrows respects clamping.
        radkeys = page.evaluate("""() => {
          const shape = frames[cur.f].v[cur.l][0];
          shape.fill.fx = 200; shape.fill.fy = 170; shape.fill.r1 = 80; shape.fill.cx = 200; shape.fill.cy = 170;
          if (typeof render === 'function') render();
          const bar = window.__gradientStopBar(shape);
          // select focus (F coincides with C at center: gf is hit-tested first)
          window.__pathDown({ x: 200, y: 170 }); window.__pathUp();
          const h = window.__PATH.gradHandle;
          for (let i = 0; i < 20; i++) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true, cancelable: true }));
          const afterFocus = { fx: shape.fill.fx, fy: shape.fill.fy, dist: Math.hypot(shape.fill.fx - 200, shape.fill.fy - 170) };
          // radius handle: click R at right edge of circle and shrink with ArrowLeft
          window.__PATH.gradHandle = null; window.__PATH.gradShape = -1;
          window.__pathDown({ x: 280, y: 170 }); window.__pathUp();
          const hR = window.__PATH.gradHandle;
          for (let i = 0; i < 100; i++) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true, bubbles: true, cancelable: true }));
          return { bar: !!bar, h, afterFocus, hR, r1: shape.fill.r1, focusDistAfter: Math.hypot(shape.fill.fx - 200, shape.fill.fy - 170) };
        }""")
        ok('radial arrow nudges clamp focus inside the circle and radius at minimum 1 (focus re-clamped)',
           radkeys['bar'] and radkeys['h'] == 'gf' and radkeys['afterFocus']['dist'] <= 80
           and radkeys['afterFocus']['dist'] > 79.9 and radkeys['hR'] == 'gr'
           and radkeys['r1'] == 1 and radkeys['focusDistAfter'] <= 1, radkeys)

        ok('no page errors', not errors, errors[:3])
        browser.close()

    failed = [c for c in checks if not c[1]]
    print(f'GRADIENT HANDLE CHECKS: {len(checks) - len(failed)}/{len(checks)} passed')
    if failed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
