"""Playwright smoke: transform / onion ergonomics completion (queue 39 pass 2).

Covers:
- Layer align (6 edges/centers, canvas + selection references) and even
  distribute (H/V) on multi-selected raster layers, with undo/redo and pack/unpack.
- Vector layers move through their layer matrix only (no double transform) and
  text objects translate/scale with alignment.
- On-canvas transform box: 8 handles, rotation handle, draggable pivot crosshair,
  pivot center button, Shift snapping not required, all undoable.
- Onion polish: custom prev/next tint colors, persistence in localStorage, tint
  toggle, alpha wrapper, and key-only ghost filter while keeping prev/next controls.
"""
import os

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHECKS = []
errors = []


def ok(name, cond, detail=''):
    CHECKS.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
            headless=True,
        )
        ctx = browser.new_context(viewport={'width': 1400, 'height': 900})
        page = ctx.new_page()
        page.on('pageerror', lambda exc: errors.append(getattr(exc, 'stack', str(exc))))
        page.goto(HTML, wait_until='load')
        page.wait_for_function('() => !!window.__flipbookBooted')

        boot = page.evaluate("""() => ({
          ergo: !!window.__ergo && typeof window.__ergo.align === 'function'
                && typeof window.__ergo.distribute === 'function'
                && typeof window.__ergo.bounds === 'function'
                && typeof window.__ergo.geometry === 'function'
                && typeof window.__ergo.transformLayer === 'function'
                && typeof window.__ergo.pivot === 'function',
          globals: typeof window.__alignLayers === 'function' && typeof window.__distributeLayers === 'function'
                   && typeof window.__ergoDrawOverlay === 'function',
          buttons: ['ergoAlignL','ergoAlignHC','ergoAlignR','ergoAlignT','ergoAlignVC','ergoAlignB',
                    'ergoDistH','ergoDistV','ergoPivotCenter','ergoAlignTo']
                   .every(id => !!document.getElementById(id)),
          onion: ['on','onNext','onAlpha','onTint','onKeys','onMode','onPrevC','onNextC']
                 .every(id => !!document.getElementById(id)),
          prevC: document.getElementById('onPrevC').value,
          nextC: document.getElementById('onNextC').value,
          w: W, h: H
        })""")
        ok('ergo APIs, align/distribute buttons and onion controls exist',
           boot['ergo'] and boot['globals'] and boot['buttons'] and boot['onion'], boot)
        ok('onion defaults keep distinct prev/next tint colors',
           boot['prevC'].lower() == '#2b8cff' and boot['nextC'].lower() == '#ff4d4d', boot)

        # ---- onion color persistence across reload ----
        page.evaluate("""() => {
          const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles:true})); };
          set('onPrevC', '#00ff00'); set('onNextC', '#ff00ff');
          set('onAlpha', '100');
          const e = document.getElementById('onNext'); e.value = '1'; e.dispatchEvent(new Event('change', {bubbles:true}));
        }""")
        stored = page.evaluate("() => JSON.parse(localStorage.getItem('fb.onion') || '{}')")
        ok('onion custom colors + settings persist in fb.onion',
           stored.get('onPrevC') == '#00ff00' and stored.get('onNextC') == '#ff00ff'
           and str(stored.get('onAlpha')) == '100', stored)
        page.reload(wait_until='load')
        page.wait_for_function('() => !!window.__flipbookBooted')
        restored = page.evaluate("""() => ({
          p: document.getElementById('onPrevC').value, n: document.getElementById('onNextC').value,
          a: document.getElementById('onAlpha').value, next: document.getElementById('onNext').value
        })""")
        ok('onion custom colors + settings restore after reload',
           restored['p'].lower() == '#00ff00' and restored['n'].lower() == '#ff00ff'
           and restored['a'] == '100' and restored['next'] == '1', restored)

        # ---- onion visual rendering: custom prev/next tint, tint off, key filter ----
        page.evaluate("""() => {
          const fa = document.getElementById('fa');
          while (frames.length < 3) fa.click();
          LM.forEach(m => { m.v = true; m.type = 'raster'; m.o = 1; });
          frames.forEach(fr => {
            for (let i = 0; i < LM.length; i++) {
              const q = fr.c[i]; if (q) { q.getContext('2d').clearRect(0,0,W,H); delete q._t; }
            }
            fr.v = {}; fr.txt = []; fr.rig = {};
          });
          if (SC[si]) SC[si].layerTimeline = {};
          const c0 = frames[0].c[0].getContext('2d'); c0.fillStyle = '#000'; c0.fillRect(100,100,80,80);
          const c2 = frames[2].c[0].getContext('2d'); c2.fillStyle = '#000'; c2.fillRect(500,100,80,80);
          cur.f = 1; cur.l = 0;
          const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', {bubbles:true})); };
          set('on','1'); set('onNext','1'); set('onMode','all');
          const t = document.getElementById('onTint'); t.checked = true; t.dispatchEvent(new Event('change', {bubbles:true}));
          const k = document.getElementById('onKeys'); k.checked = false; k.dispatchEvent(new Event('change', {bubbles:true}));
          render();
        }""")
        px = page.evaluate("""() => ({
          prev: Array.from(cx.getImageData(140,140,1,1).data),
          next: Array.from(cx.getImageData(540,140,1,1).data)
        })""")
        ok('prev ghost uses custom prev tint color',
           px['prev'][1] > 180 and px['prev'][0] < 60 and px['prev'][2] < 60, px['prev'])
        ok('next ghost uses custom next tint color',
           px['next'][0] > 180 and px['next'][2] > 180 and px['next'][1] < 60, px['next'])

        page.evaluate("""() => {
          const t = document.getElementById('onTint'); t.checked = false; t.dispatchEvent(new Event('change', {bubbles:true}));
          render();
        }""")
        grey = page.evaluate("() => Array.from(cx.getImageData(140,140,1,1).data)")
        ok('tint off renders neutral grey ghosts',
           abs(grey[0]-grey[1]) < 8 and abs(grey[1]-grey[2]) < 8 and grey[0] > 80, grey)

        page.evaluate("""() => {
          const t = document.getElementById('onTint'); t.checked = true; t.dispatchEvent(new Event('change', {bubbles:true}));
          const k = document.getElementById('onKeys'); k.checked = true; k.dispatchEvent(new Event('change', {bubbles:true}));
          render();
        }""")
        nokey = page.evaluate("() => Array.from(cx.getImageData(140,140,1,1).data)")
        ok('Keys filter hides ghosts on unkeyed frames while keeping the controls',
           nokey[1] > 200 and nokey[0] > 200 and abs(nokey[1]-nokey[2]) < 20, nokey)
        # keyed frame (layer timeline transform key at frame 0) shows prev ghost again
        page.evaluate("""() => {
          const k = document.getElementById('onKeys'); k.checked = true;
          if (SC[si]) {
            SC[si].layerTimeline = SC[si].layerTimeline || {};
            SC[si].layerTimeline[0] = { keys:[{f:0, m:[1,0,0,1,0,0]}] };
          }
          render();
        }""")
        keyed = page.evaluate("() => Array.from(cx.getImageData(140,140,1,1).data)")
        ok('Keys filter keeps keyed previous frames visible',
           keyed[1] > 180 and keyed[0] < 60 and keyed[2] < 60, keyed)
        page.evaluate("""() => {
          const k = document.getElementById('onKeys'); k.checked = false; k.dispatchEvent(new Event('change', {bubbles:true}));
          if (SC[si]) SC[si].layerTimeline = {};
        }""")

        # ---- reset 3 raster layers / 3 frames on frame 0 ----
        page.evaluate("""() => {
          const fa = document.getElementById('fa');
          while (LM.length < 3) document.getElementById('la').click();
          while (frames.length < 3) fa.click();
          frames.forEach(fr => {
            for (let i = 0; i < LM.length; i++) {
              const q = fr.c[i]; if (q) { q.getContext('2d').clearRect(0,0,W,H); delete q._t; }
            }
            fr.v = {}; fr.txt = []; fr.rig = {};
          });
          LM.forEach(m => { m.v = true; m.type = 'raster'; m.o = 1; m.px = 0.5; m.py = 0.5; delete m.warp; });
          if (SC[si]) SC[si].layerTimeline = {};
          window.__setAutoKey && window.__setAutoKey(false);
          hist.length = 0; redo.length = 0;
          cur.f = 0; cur.l = 0;
          window.__layerSel.clear(); [0,1,2].forEach(i => __layerSel.add(i));
        }""")

        def draw_rects(rects):
            page.evaluate("""(rects) => {
              frames[0].v = {}; frames[0].txt = []; frames[0].rig = {};
              for (let i = 0; i < LM.length; i++) {
                const q = frames[0].c[i]; const c = q.getContext('2d');
                delete q._t; c.clearRect(0,0,W,H);
                if (rects[i]) { c.fillStyle = '#123456'; c.fillRect(rects[i][0], rects[i][1], rects[i][2], rects[i][3]); }
              }
              render();
            }""", rects)

        def bounds():
            return page.evaluate("() => [0,1,2].map(i => window.__ergo.bounds(i))")

        def near(v, target, tol=0.6):
            return abs(v - target) <= tol

        draw_rects([[50,50,100,50],[300,200,80,80],[600,300,40,60]])
        initial = bounds()
        ok('raster bounds detected for all 3 layers',
           all(b is not None for b in initial)
           and near(initial[0]['minX'], 50) and near(initial[1]['minX'], 300), initial)

        # ---- align to canvas: all 6 modes ----
        page.evaluate("() => { const s=document.getElementById('ergoAlignTo'); s.value='canvas'; }")
        page.evaluate("document.getElementById('ergoAlignL').click()")
        b = bounds()
        ok('Align Left puts every selected layer at x=0',
           all(near(x['minX'], 0) for x in b), b)
        ok('align records an undoable ergo command',
           page.evaluate("() => hist.length > 0 && hist[hist.length-1].cmd === 'ergo'"),
           page.evaluate("() => hist.map(h => h.cmd)"))
        page.evaluate("undo()")
        b = bounds()
        ok('Undo restores pre-align bounds', near(b[0]['minX'], 50) and near(b[1]['minX'], 300), b)
        page.evaluate("redoF()")
        b = bounds()
        ok('Redo reapplies alignment', all(near(x['minX'], 0) for x in b), b)

        page.evaluate("document.getElementById('ergoAlignR').click()")
        b = bounds()
        ok('Align Right puts every layer maxX at canvas width', all(near(x['maxX'], boot['w']) for x in b), b)
        page.evaluate("document.getElementById('ergoAlignHC').click()")
        b = bounds()
        ok('Align Horizontal Center centers layers at W/2',
           all(near((x['minX']+x['maxX'])/2, boot['w']/2) for x in b), b)
        page.evaluate("document.getElementById('ergoAlignT').click()")
        b = bounds()
        ok('Align Top puts every layer at y=0', all(near(x['minY'], 0) for x in b), b)
        page.evaluate("document.getElementById('ergoAlignB').click()")
        b = bounds()
        ok('Align Bottom puts every layer maxY at canvas height', all(near(x['maxY'], boot['h']) for x in b), b)
        page.evaluate("document.getElementById('ergoAlignVC').click()")
        b = bounds()
        ok('Align Vertical Middle centers layers at H/2',
           all(near((x['minY']+x['maxY'])/2, boot['h']/2) for x in b), b)

        # ---- align to selection reference ----
        draw_rects([[50,50,100,50],[300,200,80,80],[600,300,40,60]])
        page.evaluate("""() => {
          const s=document.getElementById('ergoAlignTo'); s.value='selection';
          document.getElementById('ergoAlignL').click();
        }""")
        b = bounds()
        ok('Align Left to Selection aligns all layers to combined selection left',
           all(near(x['minX'], 50) for x in b), b)
        page.evaluate("document.getElementById('ergoAlignVC').click()")
        b = bounds()
        ys = [(x['minY']+x['maxY'])/2 for x in b]
        ok('Align Middle to Selection shares one vertical center', max(ys)-min(ys) < 0.8, ys)

        # ---- pack/unpack preserves aligned transforms ----
        packed_ok = page.evaluate("""() => {
          const p = pack();
          const before = window.__ergo.bounds(0);
          undo();
          return { p, before, afterUndo: window.__ergo.bounds(0) };
        }""")
        ok('pack captures aligned layer transforms and undo still works',
           packed_ok['before'] is not None and packed_ok['afterUndo'] is not None
           and abs(packed_ok['before']['minY'] - packed_ok['afterUndo']['minY']) > 1, packed_ok)
        # Re-apply alignment before exporting state, then round-trip
        page.evaluate("""async () => {
          const p = pack();
          await unpack(p);
          cur.f = 0; cur.l = 0; render();
        }""")
        page.evaluate("() => { const s=document.getElementById('ergoAlignTo'); s.value='selection'; document.getElementById('ergoAlignL').click(); }")
        rt = page.evaluate("""async () => {
          const p = pack(); const before = window.__ergo.bounds(0);
          frames[0].c[0]._t = [1,0,0,1,0,0];
          await unpack(p); cur.f = 0; cur.l = 0; render();
          return { before, after: window.__ergo.bounds(0) };
        }""")
        ok('pack/unpack round-trips aligned layer transforms',
           rt['before'] and rt['after'] and near(rt['before']['minX'], rt['after']['minX']), rt)

        # ---- distribute H/V ----
        page.evaluate("""() => { window.__layerSel.clear(); [0,1,2].forEach(i => __layerSel.add(i)); cur.f=0; cur.l=0; hist.length=0; redo.length=0; }""")
        draw_rects([[50,60,100,40],[200,200,100,40],[600,400,100,40]])
        page.evaluate("document.getElementById('ergoDistH').click()")
        b = bounds()
        cxs = sorted((x['minX']+x['maxX'])/2 for x in b)
        ok('Distribute H evenly spaces 3 layers between outer centers',
           len(cxs) == 3 and near(cxs[0], 100) and near(cxs[1], 375) and near(cxs[2], 650), cxs)
        page.evaluate("undo()")
        b = bounds()
        cxs = sorted((x['minX']+x['maxX'])/2 for x in b)
        ok('Undo restores pre-distribute positions', near(cxs[1], 250), cxs)
        page.evaluate("document.getElementById('ergoDistV').click()")
        b = bounds()
        cys = sorted((x['minY']+x['maxY'])/2 for x in b)
        ok('Distribute V evenly spaces 3 layers between outer centers',
           len(cys) == 3 and near(cys[0], 80) and near(cys[1], 250) and near(cys[2], 420), cys)

        # fewer than 3 layers is rejected cleanly
        page.evaluate("""() => { window.__layerSel.clear(); __layerSel.add(0); __layerSel.add(1); hist.length=0; document.getElementById('ergoDistH').click(); }""")
        cnt = page.evaluate("() => hist.length")
        ok('Distribute requires 3+ layers (no history entry with 2)', cnt == 0, cnt)

        # ---- vector layer moves via matrix only, text moves via anchor ----
        page.evaluate("""() => {
          frames[0].v = {}; frames[0].txt = []; frames[0].rig = {};
          for (let i = 0; i < LM.length; i++) {
            const q = frames[0].c[i]; if (q) { q.getContext('2d').clearRect(0,0,W,H); delete q._t; }
          }
          frames[0].v[1] = [{ c:'#16202b', w:4, p:[[300,200],[400,200]] }];
          cur.f = 0; cur.l = 1; hist.length = 0; redo.length = 0;
          window.__ergo.transformLayer(1, [1,0,0,1,20,0], null);
        }""")
        vec = page.evaluate("""() => ({
          pt: frames[0].v[1][0].p[0][0], t: (frames[0].c[1]._t || [1,0,0,1,0,0])[4],
          b: window.__ergo.bounds(1)
        })""")
        ok('vector layer moves by layer matrix without mutating stroke points',
           near(vec['pt'], 300, 0.001) and near(vec['t'], 20, 0.001)
           and near(vec['b']['minX'], 317, 1.5), vec)

        page.evaluate("""() => {
          frames[0].v = {};
          frames[0].txt = [{ id:'t1', layer:2, text:'Hi', x:400, y:200, size:40, align:'left' }];
          window.__layerSel.clear(); __layerSel.add(2); cur.f = 0; cur.l = 2; hist.length = 0; redo.length = 0;
          const s=document.getElementById('ergoAlignTo'); s.value='canvas';
          document.getElementById('ergoAlignL').click();
        }""")
        txt = page.evaluate("() => ({ x: frames[0].txt[0].x, y: frames[0].txt[0].y, b: window.__ergo.bounds(2) })")
        ok('text object translates with layer alignment',
           near(txt['x'], 0, 0.6) and near(txt['y'], 200, 0.6) and near(txt['b']['minX'], 0, 1), txt)
        page.evaluate("undo()")
        tx0 = page.evaluate("() => frames[0].txt[0].x")
        ok('Undo restores text object anchor', near(tx0, 400), tx0)

        # ---- on-canvas transform box: scale handle, rotate handle, pivot drag ----
        page.evaluate("""() => {
          frames[0].v = {}; frames[0].txt = []; frames[0].rig = {};
          for (let i = 0; i < LM.length; i++) {
            const q = frames[0].c[i]; if (q) { q.getContext('2d').clearRect(0,0,W,H); delete q._t; }
          }
          LM.forEach(m => { m.px = 0.5; m.py = 0.5; m.v = true; m.type = 'raster'; });
          const c = frames[0].c[0].getContext('2d'); c.fillStyle = '#123456'; c.fillRect(200,150,120,80);
          window.__layerSel.clear(); __layerSel.add(0); cur.f = 0; cur.l = 0;
          hist.length = 0; redo.length = 0;
          setTool('move'); render();
        }""")
        rect = page.evaluate("""() => { const r = cv.getBoundingClientRect(); return { l:r.left, t:r.top, w:r.width, h:r.height, W:W, H:H }; }""")

        def client(x, y):
            return (rect['l'] + x * rect['w'] / rect['W'], rect['t'] + y * rect['h'] / rect['H'])

        geo = page.evaluate("() => window.__ergo.geometry(0)")
        ok('transform handle geometry exposes 8 handles + rotation handle',
           set(geo['pts'].keys()) == set(['nw','n','ne','e','se','s','sw','w']) and 'x' in geo['rot'], geo)
        # scale east handle toward pivot (0.5 factor)
        sx, sy = client(geo['pts']['e'][0], geo['pts']['e'][1])
        tx, ty = client(480 + (geo['pts']['e'][0] - 480) * 0.5, geo['pts']['e'][1])
        page.mouse.move(sx, sy)
        page.mouse.down()
        page.mouse.move((sx + tx) / 2, (sy + ty) / 2)
        page.mouse.move(tx, ty)
        page.mouse.up()
        scaled = page.evaluate("() => ({ b: window.__ergo.bounds(0), hist: hist.length, cmd: hist.length ? hist[hist.length-1].cmd : '' })")
        sb = scaled['b']
        ok('dragging east handle scales layer horizontally about pivot (0.5x)',
           near(sb['maxX'] - sb['minX'], 60, 1.5) and near(sb['maxY'] - sb['minY'], 80, 1.5)
           and near(sb['minX'], 340, 1.5), scaled)
        ok('handle drag is recorded as an undoable ergo command', scaled['cmd'] == 'ergo', scaled)
        page.evaluate("undo()")
        ub = page.evaluate("() => window.__ergo.bounds(0)")
        ok('Undo restores layer bounds after handle scale', near(ub['maxX'] - ub['minX'], 120, 0.8) and near(ub['minX'], 200, 0.8), ub)
        page.evaluate("redoF()")
        rb = page.evaluate("() => window.__ergo.bounds(0)")
        ok('Redo reapplies handle scale', near(rb['maxX'] - rb['minX'], 60, 1.5), rb)
        page.evaluate("undo()")

        geo = page.evaluate("() => window.__ergo.geometry(0)")
        rx, ry = client(geo['rot']['x'], geo['rot']['y'])
        # rotate +90 degrees around pivot (480,270)
        vx, vy = geo['rot']['x'] - 480, geo['rot']['y'] - 270
        tx2, ty2 = client(480 - vy, 270 + vx)
        page.mouse.move(rx, ry)
        page.mouse.down()
        page.mouse.move((rx + tx2) / 2, (ry + ty2) / 2)
        page.mouse.move(tx2, ty2)
        page.mouse.up()
        rot = page.evaluate("() => window.__ergo.bounds(0)")
        ok('dragging rotation handle rotates layer around pivot (90deg)',
           near(rot['maxX'] - rot['minX'], 80, 2) and near(rot['maxY'] - rot['minY'], 120, 2), rot)
        page.evaluate("undo()")

        # draggable pivot: set tool rotate so overlay active, drag crosshair from center to (600,200)
        page.evaluate("() => { setTool('rot'); render(); }")
        p0 = page.evaluate("() => window.__ergo.pivot(0)")
        ok('pivot starts at canvas center (0.5, 0.5)', near(p0['x'], 480) and near(p0['y'], 270, 0.1), p0)
        ax, ay = client(480, 270)
        bx, by = client(600, 200)
        page.mouse.move(ax, ay)
        page.mouse.down()
        page.mouse.move((ax + bx) / 2, (ay + by) / 2)
        page.mouse.move(bx, by, steps=3)
        page.mouse.up()
        piv = page.evaluate("""() => ({ px: LM[0].px, py: LM[0].py,
          ax: document.getElementById('apx').value, ay: document.getElementById('apy').value,
          histCmd: hist.length ? hist[hist.length-1].cmd : '', b: window.__ergo.bounds(0) })""")
        ok('dragging pivot crosshair updates layer px/py and inputs',
           near(piv['px'], 600/960, 0.01) and near(piv['py'], 200/540, 0.01)
           and near(float(piv['ax']), piv['px'], 0.01) and near(float(piv['ay']), piv['py'], 0.01), piv)
        ok('pivot drag records ergoPivot undo and does not move layer content',
           piv['histCmd'] == 'ergoPivot' and near(piv['b']['minX'], 200, 0.8), piv)
        page.evaluate("undo()")
        piv2 = page.evaluate("() => ({ px: LM[0].px, py: LM[0].py })")
        ok('Undo restores previous layer pivot', near(piv2['px'], 0.5) and near(piv2['py'], 0.5), piv2)

        page.evaluate("""() => {
          LM[0].px = 0.2; LM[0].py = 0.8;
          document.getElementById('ergoPivotCenter').click();
        }""")
        piv3 = page.evaluate("() => ({ px: LM[0].px, py: LM[0].py, ax: document.getElementById('apx').value })")
        ok('Pivot Center button resets to 0.5/0.5 and syncs inputs',
           near(piv3['px'], 0.5) and near(piv3['py'], 0.5) and piv3['ax'] == '0.5', piv3)

        ok('no page errors during transform/onion smoke', not errors, errors[:3])
        browser.close()

    passed = sum(1 for _, c, _ in CHECKS if c)
    print(f'\n{passed}/{len(CHECKS)} checks passed')
    raise SystemExit(0 if passed == len(CHECKS) else 1)


if __name__ == '__main__':
    main()
