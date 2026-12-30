"""Playwright smoke: vector multi-selection transform box (post-57 C6 / queue 15).

Covers:
- Multi-selected shapes draw a transform box with 8 scale handles, a rotation
  handle and a draggable pivot.
- Corner/edge handle drags scale all selected shapes' points, bezier handle
  deltas, gradient coordinates and variable-width profiles around the opposite
  anchor; unselected shapes are untouched.
- Rotation handle rotates selected geometry around the box pivot (or custom
  pivot) while preserving widths.
- Dragging inside the box moves selected shapes (including gradients); pivot
  drag repositions the rotation centre without editing geometry.
- Box transforms are one undoable history entry (undo restores all shapes).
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


SETUP = """() => {
  window.__frameSel = new Set([0]); cur.f = 0; cur.l = 1;
  if (typeof sync === 'function') sync();
  const fr = frames[cur.f]; if (!fr.v) fr.v = {};
  const base = {
    p: [[100,100,.6,-4,2,6,-3,'smooth'],[200,100,.6,2,1,-5,0,'smooth'],[200,180,.6,0,0,0,0,'corner'],[100,180,.6,0,0,0,0,'corner']],
    c: '#16202b', w: 6, closed: true,
    widths: [0.5, 1, 1.5, 2],
    fill: { type: 'linear', x0: 100, y0: 100, x1: 200, y1: 180, angle: 45,
            stops: [{ o: 0, c: '#ff0000', a: 1 }, { o: 1, c: '#0000ff', a: 1 }] }
  };
  const s1 = {
    p: [[300,200,.6,0,0,0,0,'smooth'],[340,200,.6,0,0,0,0,'smooth'],[340,240,.6,0,0,0,0,'smooth'],[300,240,.6,0,0,0,0,'smooth']],
    c: '#204030', w: 4, closed: true,
    widths: [1, 2, 1, 2],
    fill: { type: 'radial', cx: 320, cy: 220, fx: 310, fy: 210, r1: 25,
            stops: [{ o: 0, c: '#fff', a: 1 }, { o: 1, c: '#000', a: 1 }] }
  };
  const s2 = {
    p: [[500,300,.6,0,0,0,0,'smooth'],[520,300,.6,0,0,0,0,'smooth'],[520,320,.6,0,0,0,0,'smooth'],[500,320,.6,0,0,0,0,'smooth']],
    c: '#333', w: 3, closed: true
  };
  fr.v[cur.l] = [base, s1, s2];
  if (window.__PATH) { window.__PATH.sel = 1; window.__PATH.node = -1; window.__PATH.sels = [0,1]; window.__PATH.pivot = null; window.__PATH.drag = null; }
  if (typeof tool !== 'undefined') tool = 'vec';
  render(); save();
  return { count: fr.v[cur.l].length, sel: window.__PATH.sels.slice(), tool: (typeof tool !== 'undefined' ? tool : '?') };
}"""

SNAP = """() => {
  const list = (frames[cur.f].v || {})[cur.l] || [];
  return JSON.parse(JSON.stringify(list.map(s => ({ p: s.p, fill: s.fill || null, widths: s.widths || null }))));
}"""


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
        ctx = browser.new_context(viewport={'width': 1400, 'height': 900})
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.goto(HTML, wait_until='load')
        page.wait_for_function("() => !!window.__flipbookBooted", timeout=15000)

        setup = page.evaluate(SETUP)
        ok('multi-selection fixture has three vector shapes with two selected',
           setup['count'] == 3 and setup['sel'] == [0, 1] and setup['tool'] == 'vec', setup)

        # Overlay draws 8 scale handles + rotation handle + pivot marker.
        overlay = page.evaluate("""() => {
          const rects = []; let arcs = 0; const texts = [];
          const fake = {
            save(){}, restore(){}, beginPath(){}, stroke(){}, fill(){}, moveTo(){}, lineTo(){},
            setLineDash(){}, closePath(){}, bezierCurveTo(){}, fillRect(){}, strokeRect(){},
            rect(x,y,w,h){ rects.push([x,y,w,h]); },
            arc(){ arcs++; },
            fillText(t){ texts.push(String(t)); },
            set lineWidth(v){}, set strokeStyle(v){}, set fillStyle(v){}, set font(v){}
          };
          if (typeof pathOverlay !== 'function') return { error: 'no pathOverlay' };
          pathOverlay(fake, cur.f);
          return { rects, arcs, texts };
        }""")
        ok('multi box draws 8 scale handles and a selection label',
           len(overlay.get('rects', [])) >= 8 and any('2 shapes selected' in t for t in overlay.get('texts', [])), overlay)
        ok('multi box draws rotation handle and pivot marker arcs',
           overlay.get('arcs', 0) >= 2, overlay)

        base = page.evaluate(SNAP)

        # --- corner handle (se) scales both selected shapes proportionally ---
        corner = page.evaluate("""() => {
          const before = window.__histLen = (typeof hist !== 'undefined' ? hist.length : 0);
          window.__pathDown({ x: 348, y: 248 });
          const kind = window.__PATH.drag && window.__PATH.drag.kind;
          window.__pathMove({ x: 448, y: 298 });
          window.__pathUp();
          const list = (frames[cur.f].v || {})[cur.l] || [];
          return {
            kind, histDelta: (typeof hist !== 'undefined' ? hist.length : 0) - before,
            s0p0: list[0].p[0].slice(0,8), s0p1: list[0].p[1].slice(0,8), s0p2: list[0].p[2].slice(0,2),
            s1p0: list[1].p[0].slice(0,2), s1p1: list[1].p[1].slice(0,2), s1p2: list[1].p[2].slice(0,2),
            s0w: list[0].widths, s1w: list[1].widths,
            s0fill: [list[0].fill.x0, list[0].fill.y0, list[0].fill.x1, list[0].fill.y1],
            s1fill: [list[1].fill.cx, list[1].fill.cy, list[1].fill.fx, list[1].fill.fy, list[1].fill.r1],
            s2: list[2].p[0].slice(0,2), pivot: window.__PATH.pivot
          };
        }""")
        sx = 340.0 / 240.0
        sy = 190.0 / 140.0
        wf = (sx * sy) ** 0.5
        ok('se corner drag starts mscale and pushes one history entry',
           corner['kind'] == 'mscale' and corner['histDelta'] == 1, corner)
        ok('corner drag scales anchors and relative bezier handles of both shapes',
           abs(corner['s0p0'][0] - 100) < 0.01 and abs(corner['s0p0'][1] - 100) < 0.01
           and abs(corner['s0p0'][3] - (-4 * sx)) < 0.01 and abs(corner['s0p0'][4] - (2 * sy)) < 0.01
           and abs(corner['s0p0'][5] - (6 * sx)) < 0.01 and abs(corner['s0p0'][6] - (-3 * sy)) < 0.01
           and abs(corner['s0p2'][0] - (100 + 100 * sx)) < 0.01 and abs(corner['s0p2'][1] - (100 + 80 * sy)) < 0.01
           and abs(corner['s1p0'][0] - (100 + 200 * sx)) < 0.01 and abs(corner['s1p0'][1] - (100 + 100 * sy)) < 0.01
           and abs(corner['s1p2'][0] - (100 + 240 * sx)) < 0.01 and abs(corner['s1p2'][1] - (100 + 140 * sy)) < 0.01,
           {'sx': sx, 'sy': sy, 'got': corner})
        ok('corner drag scales gradient coords (linear and radial) and widths',
           abs(corner['s0fill'][0] - 100) < 0.01 and abs(corner['s0fill'][2] - (100 + 100 * sx)) < 0.01
           and abs(corner['s0fill'][3] - (100 + 80 * sy)) < 0.01
           and abs(corner['s1fill'][0] - (100 + 220 * sx)) < 0.01 and abs(corner['s1fill'][1] - (100 + 120 * sy)) < 0.01
           and abs(corner['s1fill'][2] - (100 + 210 * sx)) < 0.01 and abs(corner['s1fill'][3] - (100 + 110 * sy)) < 0.01
           and abs(corner['s1fill'][4] - 25 * wf) < 0.01
           and abs(corner['s0w'][1] - 1 * wf) < 0.01 and abs(corner['s0w'][3] - 2 * wf) < 0.01
           and abs(corner['s1w'][1] - 2 * wf) < 0.01,
           corner)
        ok('corner drag leaves unselected shape untouched and clears default pivot',
           corner['s2'] == [500, 300] and corner['pivot'] is None, corner)

        undone = page.evaluate("""() => {
          if (typeof undo === 'function') undo();
          const list = (frames[cur.f].v || {})[cur.l] || [];
          return JSON.parse(JSON.stringify(list.map(s => ({ p: s.p, fill: s.fill || null, widths: s.widths || null }))));
        }""")
        ok('single undo restores both shapes (points, handles, gradients, widths) after box scale',
           undone == base, {'undone0': undone[0]['p'][0] if undone else None})

        # --- edge handle (e) only scales X ---
        edge = page.evaluate("""() => {
          window.__pathDown({ x: 348, y: 170 });
          const kind = window.__PATH.drag && window.__PATH.drag.kind;
          window.__pathMove({ x: 368, y: 200 });
          window.__pathUp();
          const list = (frames[cur.f].v || {})[cur.l] || [];
          return { kind, s0p2: list[0].p[2].slice(0,2), s1p2: list[1].p[2].slice(0,2), y0: list[0].p[0][1] };
        }""")
        esx = 260.0 / 240.0
        ok('east edge handle scales X only across selected shapes',
           edge['kind'] == 'mscale' and abs(edge['s0p2'][0] - (100 + 100 * esx)) < 0.01
           and abs(edge['s0p2'][1] - 180) < 0.01
           and abs(edge['s1p2'][0] - (100 + 240 * esx)) < 0.01 and abs(edge['y0'] - 100) < 0.01, edge)
        page.evaluate("() => { if (typeof undo === 'function') undo(); }")

        # --- north edge handle only scales Y ---
        nedge = page.evaluate("""() => {
          window.__pathDown({ x: 220, y: 92 });
          window.__pathMove({ x: 260, y: 52 });
          window.__pathUp();
          const list = (frames[cur.f].v || {})[cur.l] || [];
          return { s0p0: list[0].p[0].slice(0,2), s0p2: list[0].p[2].slice(0,2), s1p0: list[1].p[0].slice(0,2), s1p2: list[1].p[2].slice(0,2), x0: list[0].p[0][0] };
        }""")
        nsy = 180.0 / 140.0
        ok('north edge handle scales Y only across selected shapes',
           abs(nedge['s0p0'][0] - 100) < 0.01 and abs(nedge['s0p0'][1] - (240 - 140 * nsy)) < 0.01
           and abs(nedge['s0p2'][0] - 200) < 0.01 and abs(nedge['s0p2'][1] - (240 - 60 * nsy)) < 0.01
           and abs(nedge['s1p0'][0] - 300) < 0.01 and abs(nedge['s1p0'][1] - (240 - 40 * nsy)) < 0.01
           and abs(nedge['s1p2'][0] - 340) < 0.01 and abs(nedge['s1p2'][1] - 240) < 0.01
           and abs(nedge['x0'] - 100) < 0.01, nedge)
        page.evaluate("() => { if (typeof undo === 'function') undo(); }")

        # --- rotation handle rotates around pivot, widths unchanged ---
        rot = page.evaluate("""() => {
          const before = (typeof hist !== 'undefined' ? hist.length : 0);
          window.__pathDown({ x: 220, y: 74 });
          const kind = window.__PATH.drag && window.__PATH.drag.kind;
          window.__pathMove({ x: 316, y: 170 });
          window.__pathUp();
          const list = (frames[cur.f].v || {})[cur.l] || [];
          return { kind, histDelta: (typeof hist !== 'undefined' ? hist.length : 0) - before,
                   s0p0: list[0].p[0].slice(0,8), s0p1: list[0].p[1].slice(0,8),
                   s1p0: list[1].p[0].slice(0,2), s0w: list[0].widths,
                   s0fill: [list[0].fill.x0, list[0].fill.y0, list[0].fill.x1, list[0].fill.y1] };
        }""")
        ok('rotation handle starts mrotate and rotates anchors and handle vectors 90deg about pivot',
           rot['kind'] == 'mrotate' and rot['histDelta'] == 1
           and abs(rot['s0p0'][0] - 290) < 0.01 and abs(rot['s0p0'][1] - 50) < 0.01
           and abs(rot['s0p0'][3] + 2) < 0.01 and abs(rot['s0p0'][4] + 4) < 0.01
           and abs(rot['s0p0'][5] - 3) < 0.01 and abs(rot['s0p0'][6] - 6) < 0.01
           and abs(rot['s1p0'][0] - 190) < 0.01 and abs(rot['s1p0'][1] - 250) < 0.01
           and abs(rot['s0fill'][0] - 290) < 0.01 and abs(rot['s0fill'][2] - 210) < 0.01
           and abs(rot['s0fill'][3] - 150) < 0.01, rot)
        ok('rotation preserves variable width profiles', abs(rot['s0w'][0] - 0.5) < 1e-6 and abs(rot['s0w'][3] - 2) < 1e-6, rot['s0w'])
        page.evaluate("() => { if (typeof undo === 'function') undo(); }")

        # --- pivot drag repositions pivot without changing geometry/history ---
        pivot = page.evaluate("""() => {
          const before = (typeof hist !== 'undefined' ? hist.length : 0);
          const geoBefore = JSON.stringify(((frames[cur.f].v || {})[cur.l] || []).map(s => s.p));
          window.__pathDown({ x: 220, y: 170 });
          const kind = window.__PATH.drag && window.__PATH.drag.kind;
          window.__pathMove({ x: 260, y: 190 });
          window.__pathUp();
          const geoAfter = JSON.stringify(((frames[cur.f].v || {})[cur.l] || []).map(s => s.p));
          return { kind, histDelta: (typeof hist !== 'undefined' ? hist.length : 0) - before,
                   pivot: window.__PATH.pivot, sameGeo: geoBefore === geoAfter };
        }""")
        ok('pivot handle drags the rotation centre without editing geometry or history',
           pivot['kind'] == 'mpivot' and pivot['histDelta'] == 0 and pivot['sameGeo'] is True
           and pivot['pivot'] and abs(pivot['pivot']['x'] - 260) < 0.01 and abs(pivot['pivot']['y'] - 190) < 0.01, pivot)
        # Rotate around custom pivot: start handle still (220,74); 90deg clockwise target around (260,190) is (260+116,190) = (376,190).
        crot = page.evaluate("""() => {
          window.__pathDown({ x: 220, y: 74 });
          window.__pathMove({ x: 376, y: 150 });
          window.__pathUp();
          const list = (frames[cur.f].v || {})[cur.l] || [];
          return { s0p0: list[0].p[0].slice(0,2), pivot: window.__PATH.pivot };
        }""")
        # vector from custom pivot (260,190) to point (100,100) is (-160,-90); +90deg => (90,-160) -> (350,30)
        ok('rotation uses the custom pivot position',
           abs(crot['s0p0'][0] - 350) < 0.01 and abs(crot['s0p0'][1] - 30) < 0.01, crot)
        page.evaluate("() => { if (typeof undo === 'function') undo(); window.__PATH.pivot = null; }")

        # --- interior drag moves selected shapes and gradients (single history entry) ---
        move = page.evaluate("""() => {
          const before = (typeof hist !== 'undefined' ? hist.length : 0);
          window.__pathDown({ x: 130, y: 130 });
          const kind = window.__PATH.drag && window.__PATH.drag.kind;
          window.__pathMove({ x: 160, y: 150 });
          window.__pathUp();
          const list = (frames[cur.f].v || {})[cur.l] || [];
          return { kind, histDelta: (typeof hist !== 'undefined' ? hist.length : 0) - before,
                   s0p0: list[0].p[0].slice(0,2), s1p0: list[1].p[0].slice(0,2), s2p0: list[2].p[0].slice(0,2),
                   s0fill: [list[0].fill.x0, list[0].fill.y0], s1fill: [list[1].fill.cx, list[1].fill.cy] };
        }""")
        ok('interior drag moves both selected shapes and gradients, leaving unselected shape alone',
           move['kind'] == 'mmove' and move['histDelta'] == 1
           and move['s0p0'] == [130, 120] and move['s1p0'] == [330, 220] and move['s2p0'] == [500, 300]
           and move['s0fill'] == [130, 120] and move['s1fill'] == [350, 240], move)
        after_move = page.evaluate("""() => {
          if (typeof undo === 'function') undo();
          const list = (frames[cur.f].v || {})[cur.l] || [];
          return JSON.parse(JSON.stringify(list.map(s => ({ p: s.p, fill: s.fill || null, widths: s.widths || null }))));
        }""")
        ok('single undo reverts the multi move for both shapes', after_move == base)

        # --- shift-click still toggles selection instead of starting box drag ---
        toggle = page.evaluate("""() => {
          window.__PATH.sels = [0, 1]; window.__PATH.sel = 1; window.__PATH.node = -1; window.__PATH.pivot = null;
          window.__pathDown({ x: 150, y: 130, shift: true });
          const sels = window.__PATH.sels.slice();
          if (window.__PATH.drag) { window.__PATH.drag = null; }
          window.__PATH.sels = [0, 1]; window.__PATH.sel = 1; render();
          return { sels };
        }""")
        ok('shift-click on a selected shape still toggles multi-selection',
           0 not in toggle['sels'] and 1 in toggle['sels'], toggle)

        ok('no page errors', not errors, errors[:3])
        browser.close()

    failed = [c for c in checks if not c[1]]
    print(f'MULTISELECT CHECKS: {len(checks) - len(failed)}/{len(checks)} passed')
    if failed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()


