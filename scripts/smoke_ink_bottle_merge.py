"""Playwright smoke: Ink bottle panel/workflow + merge/object drawing modes (post-57 C11 / queue 20 pass 2).

Covers:
- Dedicated Ink bottle panel controls (mode/target/apply/pick/clear-fill/ink tool) and ink-fill
  checkbox synchronization.
- Pick style from a selected gradient/stroke shape, then apply stroke / fill / both / clear to
  selected shapes or all shapes, with undo and pack()/unpack() round-trip.
- Ink tool (K) clicking a vector shape on canvas, including multi-selection and stroke+fill.
- Vector Merge shape draw mode: unions into a clicked closed shape, crossing open strokes become
  ribbons, explicit selection targets only selected shapes, result stays editable and filled.
- Merge raster draw mode bakes pixels onto the raster layer; Object mode keeps an editable vector
  shape. No page errors.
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
  const mkRect = (x, y, w, h, extra) => Object.assign({
    p: [[x,y,.6,0,0,0,0,'corner'],[x+w,y,.6,0,0,0,0,'corner'],[x+w,y+h,.6,0,0,0,0,'corner'],[x,y+h,.6,0,0,0,0,'corner']],
    closed: true
  }, extra || {});
  const A = mkRect(120, 120, 140, 100, { c: '#112233', w: 3, cap: 'round', join: 'round', taperStart: 1, taperEnd: 1, fill: { type: 'solid', color: '#ffaa00' } });
  const B = mkRect(360, 120, 160, 110, { c: '#aa2200', w: 8, cap: 'square', join: 'bevel', taperStart: 0.4, taperEnd: 1.4 });
  const bFill = window.AvaShapes.makeFill('linear', '#001122', '#ffee00', window.AvaShapes.shapeBounds(B), 30);
  bFill.stops = [{ o: 0, c: '#001122', a: 1 }, { o: 0.35, c: '#22aa88', a: 0.8 }, { o: 1, c: '#ffee00', a: 1 }];
  B.fill = bFill;
  const C = { p: [[520,120,.6,0,0,0,0,'smooth'],[700,120,.6,0,0,0,0,'smooth']], c: '#0088cc', w: 12, cap: 'round' };
  fr.v[cur.l] = [A, B, C];
  if (window.__PATH) { window.__PATH.sel = 0; window.__PATH.sels = []; window.__PATH.node = -1; window.__PATH.pivot = null; window.__PATH.drag = null; }
  const set = (id, v, ev) => { const el = document.getElementById(id); if (!el) return; if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
  set('drawMode', 'object', 'change');
  if (typeof render === 'function') render();
  if (typeof sync === 'function') sync();
  if (window.__syncInkUI) window.__syncInkUI();
  const need = ['inkMode','inkTarget','inkApply','inkClearFill','inkPick','inkTool','inkInfo'];
  return {
    missing: need.filter(id => !document.getElementById(id)),
    modes: Array.from(document.getElementById('inkMode').options).map(o => o.value),
    targets: Array.from(document.getElementById('inkTarget').options).map(o => o.value),
    info: document.getElementById('inkInfo').textContent,
    tool: (typeof tool !== 'undefined' ? tool : '?')
  };
}"""


def w2c(page, x, y):
    return page.evaluate("""([x, y]) => {
      const cv = document.getElementById('cv');
      const r = cv.getBoundingClientRect();
      return { x: r.left + x * r.width / W, y: r.top + y * r.height / H };
    }""", [x, y])


def stroke_world(page, pts):
    c0 = w2c(page, pts[0][0], pts[0][1])
    page.mouse.move(c0['x'], c0['y'])
    page.mouse.down()
    for (wx, wy) in pts[1:]:
        c = w2c(page, wx, wy)
        page.mouse.move(c['x'], c['y'], steps=3)
    page.mouse.up()


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
        ctx = browser.new_context(viewport={'width': 1400, 'height': 900})
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.goto(HTML, wait_until='load')
        page.wait_for_function("() => !!window.__flipbookBooted && !!window.AvaShapes", timeout=15000)

        setup = page.evaluate(SETUP)
        ok('Ink bottle panel controls exist with all modes/targets',
           not setup['missing'] and setup['modes'] == ['stroke', 'fill', 'both', 'clear']
           and setup['targets'] == ['selected', 'all']
           and 'Ink bottle: mode stroke' in setup['info'], setup)

        # Mode <-> inkFill checkbox synchronization and Add mode selection.
        modes = page.evaluate("""() => {
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'change', { bubbles: true })); };
          const out = {};
          set('inkMode', 'both'); out.both = document.getElementById('inkFill').checked;
          set('inkMode', 'fill'); out.fill = document.getElementById('inkFill').checked;
          set('inkMode', 'clear'); out.clear = document.getElementById('inkFill').checked;
          set('inkFill', true); out.chkOnMode = document.getElementById('inkMode').value;
          set('inkFill', false); out.chkOffMode = document.getElementById('inkMode').value;
          set('inkMode', 'stroke');
          return out;
        }""")
        ok('Ink mode synchronizes with the legacy Ink fill checkbox',
           modes['both'] is True and modes['fill'] is True and modes['clear'] is False
           and modes['chkOnMode'] == 'both' and modes['chkOffMode'] == 'stroke', modes)

        # Pick style from gradient shape B.
        pick = page.evaluate("""() => {
          window.__PATH.sel = 1; window.__PATH.sels = [];
          document.getElementById('inkPick').click();
          const B = frames[cur.f].v[cur.l][1];
          return {
            color: color, col: document.getElementById('col').value,
            size: size, sz: document.getElementById('sz').value,
            cap: document.getElementById('vsCap').value, join: document.getElementById('vsJoin').value,
            ts: document.getElementById('vsTaperStart').value, te: document.getElementById('vsTaperEnd').value,
            ft: document.getElementById('vsFillType').value,
            ca: document.getElementById('vsColorA').value, cb: document.getElementById('vsColorB').value,
            ang: document.getElementById('vsAngle').value,
            mode: document.getElementById('inkMode').value,
            info: document.getElementById('inkInfo').textContent,
            hist: hist.length
          };
        }""")
        ok('Pick style copies stroke + gradient fill (stops/angle) from the selected shape and selects Both',
           pick['color'] == '#aa2200' and pick['col'] == '#aa2200'
           and abs(pick['size'] - 8) < 1e-6 and pick['sz'] == '8'
           and pick['cap'] == 'square' and pick['join'] == 'bevel'
           and abs(float(pick['ts']) - 0.4) < 1e-6 and abs(float(pick['te']) - 1.4) < 1e-6
           and pick['ft'] == 'linear' and pick['ca'] == '#001122' and pick['cb'] == '#ffee00'
           and abs(float(pick['ang']) - 30) < 0.1 and pick['mode'] == 'both'
           and 'mode both' in pick['info'] and '1 selected / 3 shape(s)' in pick['info'], pick)

        # Apply picked style to selected shape A after changing stroke controls; stops stay from pick.
        apply_sel = page.evaluate("""() => {
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
          set('col', '#cc0066'); set('sz', 11); set('col', '#cc0066');
          set('vsCap', 'butt'); set('vsJoin', 'miter'); set('vsTaperStart', 0.7); set('vsTaperEnd', 1.2);
          set('inkMode', 'both');
          window.__PATH.sel = 0; window.__PATH.sels = [];
          const before = hist.length;
          document.getElementById('inkApply').click();
          const A = frames[cur.f].v[cur.l][0];
          const B = frames[cur.f].v[cur.l][1];
          const C = frames[cur.f].v[cur.l][2];
          return {
            histDelta: hist.length - before,
            A: { c: A.c, w: A.w, cap: A.cap, join: A.join, ts: A.taperStart, te: A.taperEnd,
                 fill: A.fill ? JSON.parse(JSON.stringify(A.fill)) : null, closed: A.closed },
            Bc: B.c, Cc: C.c
          };
        }""")
        af = apply_sel['A']['fill']
        ok('Apply ink (Both, selected) sets stroke + picked gradient fill with stops on A only, one undo step',
           apply_sel['histDelta'] == 1
           and apply_sel['A']['c'] == '#cc0066' and apply_sel['A']['w'] == 11
           and apply_sel['A']['cap'] == 'butt' and apply_sel['A']['join'] == 'miter'
           and abs(apply_sel['A']['ts'] - 0.7) < 1e-6 and abs(apply_sel['A']['te'] - 1.2) < 1e-6
           and apply_sel['A']['closed'] is True
           and af and af['type'] == 'linear' and len(af.get('stops') or []) == 3
           and af['stops'][0]['c'] == '#001122' and af['stops'][2]['c'] == '#ffee00'
           and apply_sel['Bc'] == '#aa2200' and apply_sel['Cc'] == '#0088cc', apply_sel)

        undo = page.evaluate("""() => {
          if (typeof undo === 'function') undo();
          const A = frames[cur.f].v[cur.l][0];
          return { c: A.c, w: A.w, cap: A.cap, join: A.join, fill: A.fill ? A.fill.type : null,
                   fillColor: A.fill ? A.fill.color : null };
        }""")
        ok('Undo restores A stroke and solid fill after ink application',
           undo['c'] == '#112233' and undo['w'] == 3 and undo['cap'] == 'round' and undo['join'] == 'round'
           and undo['fill'] == 'solid' and undo['fillColor'] == '#ffaa00', undo)

        # Redo back to the applied state, then Fill mode and Clear fill.
        fill_clear = page.evaluate("""() => {
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
          set('inkMode', 'fill'); set('vsFillType', 'solid'); set('vsColorA', '#00cc44');
          window.__PATH.sel = 0; window.__PATH.sels = [];
          document.getElementById('inkApply').click();
          let A = frames[cur.f].v[cur.l][0];
          const afterFill = { fill: A.fill ? JSON.parse(JSON.stringify(A.fill)) : null, c: A.c, w: A.w };
          const beforeClear = hist.length;
          document.getElementById('inkClearFill').click();
          A = frames[cur.f].v[cur.l][0];
          const afterClear = { hasFill: Object.prototype.hasOwnProperty.call(A, 'fill'), c: A.c,
                               mode: document.getElementById('inkMode').value, histDelta: hist.length - beforeClear,
                               fillB: frames[cur.f].v[cur.l][1].fill ? frames[cur.f].v[cur.l][1].fill.type : null };
          return { afterFill, afterClear };
        }""")
        ok('Fill mode applies solid fill; Clear fill removes fill and restores mode',
           fill_clear['afterFill']['fill'] and fill_clear['afterFill']['fill']['type'] == 'solid'
           and fill_clear['afterFill']['fill']['color'] == '#00cc44'
           and fill_clear['afterFill']['c'] == '#112233' and fill_clear['afterFill']['w'] == 3
           and fill_clear['afterClear']['hasFill'] is False
           and fill_clear['afterClear']['mode'] == 'fill'
           and fill_clear['afterClear']['histDelta'] == 1
           and fill_clear['afterClear']['fillB'] == 'linear', fill_clear)

        # Target All + Stroke mode applies to every vector shape including open stroke.
        apply_all = page.evaluate("""() => {
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
          set('inkMode', 'stroke'); set('col', '#334455'); set('sz', 7);
          set('inkTarget', 'all');
          const before = hist.length;
          document.getElementById('inkApply').click();
          const arr = frames[cur.f].v[cur.l];
          const res = arr.map(s => ({ c: s.c, w: s.w }));
          const info = document.getElementById('inkInfo').textContent;
          set('inkTarget', 'selected', 'change');
          return { histDelta: hist.length - before, res, info };
        }""")
        ok('Target All applies stroke to every vector shape (3 shapes) in one history step',
           apply_all['histDelta'] == 1 and all(s['c'] == '#334455' and s['w'] == 7 for s in apply_all['res'])
           and apply_all['info'] == 'Ink bottle: mode stroke, target all - 1 selected / 3 shape(s)', apply_all)

        # Project save/load round-trip preserves ink-applied shape data.
        roundtrip = page.evaluate("""async () => {
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
          set('col', '#9933cc'); set('sz', 5); set('inkMode', 'stroke');
          window.__PATH.sel = 0; window.__PATH.sels = [];
          document.getElementById('inkApply').click();
          const before = JSON.parse(JSON.stringify(frames[cur.f].v[cur.l][0]));
          const packed = pack();
          await unpack(JSON.parse(JSON.stringify(packed)));
          cur.f = 0; cur.l = 1;
          const after = frames[0].v[1][0];
          return { before: { c: before.c, w: before.w }, after: { c: after.c, w: after.w, pLen: after.p.length } };
        }""")
        ok('pack()/unpack() round-trips ink-applied vector shapes',
           roundtrip['before'] == {'c': '#9933cc', 'w': 5}
           and roundtrip['after']['c'] == '#9933cc' and roundtrip['after']['w'] == 5
           and roundtrip['after']['pLen'] == 4, roundtrip)

        # Ink tool button activates tool 'ink'; clicking canvas with multi-selection applies stroke to both.
        tool_btn = page.evaluate("""() => {
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
          set('col', '#ff6600'); set('sz', 5); set('inkMode', 'stroke');
          set('vsCap', 'round'); set('vsJoin', 'round'); set('vsTaperStart', 1); set('vsTaperEnd', 1);
          window.__PATH.sel = 1; window.__PATH.sels = [0, 1];
          document.getElementById('inkTool').click();
          return { tool: tool, onBtn: document.getElementById('inkTool').textContent,
                   info: document.getElementById('info').textContent };
        }""")
        ok('Ink tool button activates the Ink bottle tool',
           tool_btn['tool'] == 'ink' and 'click a vector shape' in tool_btn['info'], tool_btn)

        before_click = page.evaluate("() => hist.length")
        cA = w2c(page, 190, 170)
        page.mouse.click(cA['x'], cA['y'])
        after_click = page.evaluate("""() => {
          const arr = frames[cur.f].v[cur.l];
          return { histDelta: hist.length - %d, arr: arr.map(s => ({ c: s.c, w: s.w })),
                   info: document.getElementById('info').textContent };
        }""" % before_click)
        ok('Ink tool click applies stroke to the multi-selection containing the clicked shape',
           after_click['histDelta'] == 1
           and after_click['arr'][0]['c'] == '#ff6600' and after_click['arr'][0]['w'] == 5
           and after_click['arr'][1]['c'] == '#ff6600' and after_click['arr'][1]['w'] == 5
           and after_click['arr'][2]['c'] == '#334455'
           and 'Ink bottle: stroke applied on 2 shapes' in after_click['info'], after_click)

        # Single click with stroke+fill mode on shape B only.
        single = page.evaluate("""() => {
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
          window.__PATH.sel = 1; window.__PATH.sels = [];
          set('inkMode', 'both'); set('vsFillType', 'solid'); set('vsColorA', '#ff00ff');
          set('col', '#00aaee'); set('sz', 4);
          return { before: hist.length };
        }""")
        cB = w2c(page, 440, 170)
        page.mouse.click(cB['x'], cB['y'])
        single_after = page.evaluate("""() => {
          const B = frames[cur.f].v[cur.l][1];
          const C = frames[cur.f].v[cur.l][2];
          return { histDelta: hist.length - %d, B: { c: B.c, w: B.w, fill: B.fill ? B.fill.type : null, fc: B.fill ? B.fill.color : null },
                   Cc: C.c, info: document.getElementById('info').textContent };
        }""" % single['before'])
        ok('Ink tool click with Both applies stroke+solid fill to the clicked shape only',
           single_after['histDelta'] == 1
           and single_after['B']['c'] == '#00aaee' and single_after['B']['w'] == 4
           and single_after['B']['fill'] == 'solid' and single_after['B']['fc'] == '#ff00ff'
           and single_after['Cc'] == '#334455'
           and 'stroke+fill applied on 1 shape' in single_after['info'], single_after)

        # ---------------- Vector draw modes ----------------
        # Merge shape: stroke crossing a closed filled shape unions into one closed shape preserving fill.
        page.evaluate("""() => {
          const fr = frames[cur.f]; if (!fr.v) fr.v = {};
          const rect = { p: [[150,150,.6,0,0,0,0,'corner'],[250,150,.6,0,0,0,0,'corner'],[250,250,.6,0,0,0,0,'corner'],[150,250,.6,0,0,0,0,'corner']],
            closed: true, c: '#112233', w: 3, fill: { type: 'solid', color: '#ffee00' } };
          fr.v[cur.l] = [rect];
          window.__PATH.sel = -1; window.__PATH.sels = []; window.__PATH.node = -1; window.__PATH.pivot = null; window.__PATH.drag = null;
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input')); };
          set('col', '#00aaff'); set('sz', 8);
          set('drawMode', 'merge-shape', 'change');
          setTool('vec');
          if (typeof render === 'function') render();
          window.__mergeHistBefore = hist.length;
        }""")
        stroke_world(page, [(220, 200), (260, 200), (300, 200), (330, 200)])
        merged = page.evaluate("""() => {
          const arr = frames[cur.f].v[cur.l].slice();
          const b = arr.length ? window.AvaShapes.shapeBounds(arr[0]) : null;
          return { histDelta: hist.length - window.__mergeHistBefore, n: arr.length,
                   closed: arr[0] && arr[0].closed, fill: arr[0] && arr[0].fill && arr[0].fill.type,
                   fc: arr[0] && arr[0].fill && arr[0].fill.color, b,
                   sel: window.__PATH.sel, sels: window.__PATH.sels.slice(),
                   drawMode: document.getElementById('drawMode').value, tool: tool };
        }""")
        ok('Merge shape unions a crossing stroke into a closed target shape preserving its fill',
           merged['n'] == 1 and merged['closed'] is True and merged['fill'] == 'solid'
           and merged['fc'] == '#ffee00' and merged['b'] and merged['b']['x'] < 155
           and merged['b']['x'] + merged['b']['w'] > 326 and merged['b']['w'] < 220
           and merged['b']['y'] < 155 and merged['b']['y'] + merged['b']['h'] > 245
           and merged['sel'] == 0 and merged['sels'] == [] and merged['histDelta'] == 1
           and merged['drawMode'] == 'merge-shape' and merged['tool'] == 'vec', merged)

        # Merge shape: two crossing open brush strokes both become filled ribbons and union.
        page.evaluate("""() => {
          const open = { p: [[500,120,.6,0,0,0,0,'smooth'],[500,240,.6,0,0,0,0,'smooth']], c: '#cc2222', w: 10, cap: 'round' };
          frames[cur.f].v[cur.l] = [open];
          window.__PATH.sel = -1; window.__PATH.sels = [];
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input')); };
          set('col', '#2222cc'); set('sz', 10); set('drawMode', 'merge-shape', 'change'); setTool('vec');
          if (typeof render === 'function') render();
        }""")
        stroke_world(page, [(460, 180), (500, 180), (540, 180)])
        crossed = page.evaluate("""() => {
          const arr = frames[cur.f].v[cur.l].slice();
          const b = arr.length ? window.AvaShapes.shapeBounds(arr[0]) : null;
          let inside = false;
          try { inside = arr.length ? window.AvaShapes.pointInPolygon(window.AvaShapes.flattenShape(arr[0], 4), 500, 180) : false; } catch (_) {}
          return { n: arr.length, closed: arr[0] && arr[0].closed,
                   fill: arr[0] && arr[0].fill && arr[0].fill.type, fc: arr[0] && arr[0].fill && arr[0].fill.color,
                   b, inside, c: arr[0] && arr[0].c };
        }""")
        ok('Merge shape converts crossing open strokes into closed filled ribbons and unions them',
           crossed['n'] == 1 and crossed['closed'] is True and crossed['fill'] == 'solid'
           and crossed['fc'] == '#cc2222' and crossed['inside'] is True
           and crossed['b']['x'] < 460 and crossed['b']['x'] + crossed['b']['w'] > 540
           and crossed['b']['y'] < 120 and crossed['b']['y'] + crossed['b']['h'] > 240, crossed)

        # Merge shape: explicit selection targets only selected shape, even when stroke is over another.
        page.evaluate("""() => {
          const mk = (x, color) => ({ p: [[x,300,.6,0,0,0,0,'corner'],[x+60,300,.6,0,0,0,0,'corner'],[x+60,360,.6,0,0,0,0,'corner'],[x,360,.6,0,0,0,0,'corner']],
            closed: true, c: '#111111', w: 2, fill: { type: 'solid', color: color } });
          frames[cur.f].v[cur.l] = [mk(100, '#abcdef'), mk(300, '#123456')];
          window.__PATH.sel = 0; window.__PATH.sels = []; window.__PATH.node = -1;
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input')); };
          set('col', '#ff8800'); set('sz', 8); set('drawMode', 'merge-shape', 'change'); setTool('vec');
          if (typeof render === 'function') render();
        }""")
        stroke_world(page, [(280, 330), (330, 330), (370, 330)])
        sel_merge = page.evaluate("""() => {
          const arr = frames[cur.f].v[cur.l];
          return { n: arr.length, fills: arr.map(s => s.fill && s.fill.color),
                   b0: window.AvaShapes.shapeBounds(arr[0]),
                   b1: window.AvaShapes.shapeBounds(arr[1]),
                   b2: window.AvaShapes.shapeBounds(arr[2]) };
        }""")
        ok('Merge shape with explicit selection replaces the selected shape (union may split into multiple parts) and leaves other shapes untouched',
           sel_merge['n'] == 3 and sel_merge['fills'] == ['#abcdef', '#abcdef', '#123456']
           and sel_merge['b0']['x'] <= 105 and sel_merge['b1']['x'] > 260
           and abs(sel_merge['b2']['x'] - 300) < 0.01 and abs(sel_merge['b2']['y'] - 300) < 0.01, sel_merge)

        # Merge raster: stroke bakes pixels on the raster layer and adds no vector shape.
        raster = page.evaluate("""() => {
          cur.l = 0;
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input')); };
          set('col', '#11ff22'); set('sz', 14); set('drawMode', 'merge-raster', 'change'); setTool('vec');
          const fr = frames[cur.f];
          const beforeV = (fr.v && fr.v[0]) ? fr.v[0].length : 0;
          let beforePix = 0;
          try {
            const cvs = fr.c[0]; const d = cvs.getContext('2d').getImageData(560, 380, 200, 60).data;
            const curC = document.getElementById('cv');
            for (let i = 0; i < d.length; i += 4) if (d[i+3] > 0) beforePix++;
          } catch (_) {}
          window.__rasterInfo = { beforeV, beforePix, layer: cur.l };
          if (typeof render === 'function') render();
          return window.__rasterInfo;
        }""")
        stroke_world(page, [(600, 410), (700, 410), (760, 410)])
        raster_after = page.evaluate("""() => {
          const fr = frames[cur.f]; const cvs = fr.c[0];
          const d = cvs.getContext('2d').getImageData(560, 380, 200, 60).data;
          let afterPix = 0, green = 0;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i+3] > 0) afterPix++;
            if (d[i+1] > 180 && d[i+3] > 100 && d[i] < 100) green++;
          }
          return { afterPix, green, afterV: (fr.v && fr.v[0]) ? fr.v[0].length : 0,
                   histDelta: hist.length, tool: tool };
        }""")
        ok('Merge raster bakes freehand stroke into the raster layer without adding a vector shape',
           raster_after['green'] > 100 and raster_after['afterPix'] > raster['beforePix']
           and raster_after['afterV'] == 0, {'before': raster, 'after': raster_after})

        # Object mode: freehand stroke stays an editable vector shape with color/size.
        page.evaluate("""() => {
          const set = (id, v, ev) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input')); };
          set('col', '#8844ff'); set('sz', 9); set('drawMode', 'object', 'change'); setTool('vec');
          frames[cur.f].v[0] = [];
          if (typeof render === 'function') render();
        }""")
        stroke_world(page, [(600, 200), (650, 200), (700, 200)])
        obj = page.evaluate("""() => {
          const arr = frames[cur.f].v[0];
          const s = arr[0];
          return { n: arr.length, c: s && s.c, w: s && s.w, pLen: s && s.p && s.p.length,
                   closed: s && !!s.closed, drawMode: document.getElementById('drawMode').value };
        }""")
        ok('Object draw mode keeps the stroke as an editable open vector shape with current color/size',
           obj['n'] == 1 and obj['c'] == '#8844ff' and obj['w'] == 9
           and obj['pLen'] > 2 and obj['closed'] is False and obj['drawMode'] == 'object', obj)

        ok('no page errors', not errors, errors[:3])
        browser.close()

    failed = [c for c in checks if not c[1]]
    print(f'INK BOTTLE / MERGE CHECKS: {len(checks) - len(failed)}/{len(checks)} passed')
    if failed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
