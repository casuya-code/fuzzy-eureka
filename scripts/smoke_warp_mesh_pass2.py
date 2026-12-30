import os
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
checks = []

def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond:
        errors.append(name + ((' :: ' + str(detail)) if detail else ''))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1400, 'height': 900})
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function("() => !!window.__flipbookBooted", timeout=15000)

    # 1. API + injected card + controls
    r = page.evaluate("""() => {
      const api = window.AvaWarp;
      const card = document.getElementById('warpMeshCard');
      const edit = document.getElementById('warpEdit');
      return {
        api: !!(api && typeof api.createGrid === 'function' && typeof api.resampleGrid === 'function' && typeof api.smoothMesh === 'function' && typeof api.validateWarp === 'function' && typeof api.bindToBones === 'function'),
        card: !!card,
        afterEdit: !!(card && edit && edit.closest('label') && card.previousElementSibling === edit.closest('label')),
        controls: ['warpCols','warpRows','warpResample','warpPin','warpUnpin','warpSmooth','warpValidate','warpBindStrength','warpMeshInfo','warpMeshStatus'].every(id => !!document.getElementById(id))
      };
    }""")
    ok('AvaWarp helper API loaded', r.get('api'), r)
    ok('Warp mesh card injected under layer warp controls', r.get('card') and r.get('afterEdit'), r)
    ok('Warp mesh card controls present', r.get('controls'), r)

    # 2. Create an editable raster layer (with painted content) and build a 2x2 grid via UI
    setup = page.evaluate("""() => {
      const L = {n:'Warp Pass2 Raster', v:1, o:1, type:'raster'};
      LM.push(L);
      frames.forEach(f => { const c = mk(); f.c.push(c); if(!f.v) f.v = {}; });
      cur.l = LM.length - 1; cur.f = 0;
      const c0 = frames[0].c[cur.l];
      const x = c0.getContext('2d');
      x.fillStyle = '#ff8844'; x.fillRect(180, 90, 600, 360);
      x.fillStyle = '#2266cc'; x.fillRect(300, 150, 360, 240);
      if(typeof sync === 'function') sync();
      return {layer: cur.l, W, H};
    }""")
    ok('Raster test layer added', setup.get('layer') is not None, setup)

    g = page.evaluate("""() => {
      document.getElementById('warpCols').value = '2';
      document.getElementById('warpRows').value = '2';
      document.getElementById('warpGrid').click();
      const w = LM[cur.l].warp;
      return {
        cols: w && w.cols, rows: w && w.rows, n: w && w.pts ? w.pts.length : 0,
        on: w && w.on, grid: w && w.showGrid,
        info: document.getElementById('warpMeshInfo').textContent,
        validateDisabled: document.getElementById('warpValidate').disabled
      };
    }""")
    ok('Mesh button creates grid at chosen Cols/Rows', g.get('cols') == 2 and g.get('rows') == 2 and g.get('n') == 9 and g.get('on') is True and g.get('grid') is True, g)
    ok('Warp mesh info readout updates', 'Grid 9 pts (2x2)' in (g.get('info') or ''), g)

    # 3. Edit-warp checkbox + drag a point on canvas
    page.locator('#warpEdit').check()
    edit_state = page.evaluate("""() => ({on: !!window.__warpEditOn, checked: document.getElementById('warpEdit').checked})""")
    ok('Edit warp mesh checkbox enables edit overlay', edit_state.get('on') and edit_state.get('checked'), edit_state)

    box = page.locator('#cv').bounding_box()
    def page_xy(wx, wy):
        return (box['x'] + (wx / 960.0) * box['width'], box['y'] + (wy / 540.0) * box['height'])

    sx, sy = page_xy(480, 270)  # center point index 4 of a 2x2 grid
    ex, ey = page_xy(510, 290)
    page.mouse.move(sx, sy)
    page.mouse.down()
    page.mouse.move(ex, ey, steps=4)
    page.mouse.up()

    drag = page.evaluate("""() => {
      const w = LM[cur.l].warp, p = w.pts[4];
      return {dx:p.dx, dy:p.dy, sel:window.__warpSelIdx, info:document.getElementById('warpMeshInfo').textContent,
              pinLabel:document.getElementById('warpPin').textContent, pinDisabled:document.getElementById('warpPin').disabled};
    }""")
    ok('Canvas drag moves selected mesh point', abs(drag.get('dx', 0) - 30) < 1.5 and abs(drag.get('dy', 0) - 20) < 1.5, drag)
    ok('Canvas click selects point and updates info/pin control', drag.get('sel') == 4 and 'selected #4' in (drag.get('info') or '') and drag.get('pinLabel') == 'Pin point' and drag.get('pinDisabled') is False, drag)

    # 4. Pin selected point; pinned point drag is refused
    pinned = page.evaluate("""() => {
      document.getElementById('warpPin').click();
      const w = LM[cur.l].warp;
      return {pinned: !!w.pts[4].pinned, label: document.getElementById('warpPin').textContent,
              info: document.getElementById('warpMeshInfo').textContent, status: document.getElementById('warpMeshStatus').textContent};
    }""")
    ok('Pin point marks selected point and toggles button', pinned.get('pinned') and pinned.get('label') == 'Unpin point' and '[pinned]' in (pinned.get('info') or ''), pinned)

    before_pin_drag = page.evaluate("() => ({dx: LM[cur.l].warp.pts[4].dx, dy: LM[cur.l].warp.pts[4].dy})")
    px, py = page_xy(480 + before_pin_drag['dx'], 270 + before_pin_drag['dy'])
    tx, ty = page_xy(480 + before_pin_drag['dx'] + 50, 270 + before_pin_drag['dy'] + 40)
    page.mouse.move(px, py)
    page.mouse.down()
    page.mouse.move(tx, ty, steps=4)
    page.mouse.up()
    after_pin_drag = page.evaluate("() => ({dx: LM[cur.l].warp.pts[4].dx, dy: LM[cur.l].warp.pts[4].dy})")
    ok('Pinned mesh point cannot be dragged', abs(after_pin_drag['dx'] - before_pin_drag['dx']) < 0.01 and abs(after_pin_drag['dy'] - before_pin_drag['dy']) < 0.01, {'before': before_pin_drag, 'after': after_pin_drag})
    overlay = page.evaluate("""() => {
      const w = LM[cur.l].warp; const p = w.pts[4];
      return {x: p.sx + p.dx, y: p.sy + p.dy, pinned: p.pinned, sel: window.__warpSelIdx};
    }""")
    ok('Pinned point remains at destination after refused drag', abs(overlay['x'] - (480 + before_pin_drag['dx'])) < 0.01 and abs(overlay['y'] - (270 + before_pin_drag['dy'])) < 0.01, overlay)

    # 5. Bind button: strength 0 leaves offsets unchanged; strength 1 moves unpinned only
    bind = page.evaluate("""() => {
      const before = {j:{hip:{x:100,y:100}, bone1:{x:140,y:100}}, bones:{bone1:{parent:'hip', radius:900}}};
      const after  = {j:{hip:{x:160,y:140}, bone1:{x:240,y:180}}, bones:{bone1:{parent:'hip', radius:900}}};
      window.__lastRigPoseBefore = before; window.__lastRigPoseAfter = after;
      const snap = JSON.parse(JSON.stringify(LM[cur.l].warp.pts));
      document.getElementById('warpBindStrength').value = '0';
      document.getElementById('warpBindBone').click();
      const w0 = LM[cur.l].warp.pts;
      const zeroSame = w0.every((p,i) => Math.abs(p.dx - snap[i].dx) < 1e-9 && Math.abs(p.dy - snap[i].dy) < 1e-9);
      document.getElementById('warpBindStrength').value = '1';
      document.getElementById('warpBindBone').click();
      const w1 = LM[cur.l].warp.pts;
      const pinnedSame = w1[4].pinned && Math.abs(w1[4].dx - snap[4].dx) < 1e-9 && Math.abs(w1[4].dy - snap[4].dy) < 1e-9;
      const othersMoved = w1.some((p,i) => i !== 4 && (Math.abs(p.dx - snap[i].dx) > 0.5 || Math.abs(p.dy - snap[i].dy) > 0.5));
      return {zeroSame, pinnedSame, othersMoved, pin: !!w1[4].pinned, dx4: w1[4].dx, dy4: w1[4].dy};
    }""")
    ok('Bind strength 0 leaves all mesh offsets unchanged', bind.get('zeroSame'), bind)
    ok('Bind strength 1 moves unpinned points while pinned point stays fixed', bind.get('pinnedSame') and bind.get('othersMoved'), bind)

    # 6. Unpin all
    unpin = page.evaluate("""() => {
      document.getElementById('warpUnpin').click();
      const w = LM[cur.l].warp;
      return {pins: w.pts.filter(p => p.pinned).length, unpinDisabled: document.getElementById('warpUnpin').disabled,
              pinLabel: document.getElementById('warpPin').textContent, status: document.getElementById('warpMeshStatus').textContent};
    }""")
    ok('Unpin all clears pins and disables button', unpin.get('pins') == 0 and unpin.get('unpinDisabled') is True and unpin.get('pinLabel') == 'Pin point', unpin)

    # 7. Resample via UI: 2x2 -> 4x2 keeps carried offsets
    resample = page.evaluate("""() => {
      const before = JSON.parse(JSON.stringify(LM[cur.l].warp));
      document.getElementById('warpCols').value = '4';
      document.getElementById('warpRows').value = '2';
      document.getElementById('warpResample').click();
      const w = LM[cur.l].warp;
      return {cols: w.cols, rows: w.rows, n: w.pts.length, anyOffset: w.pts.some(p => Math.abs(p.dx) > 0.01 || Math.abs(p.dy) > 0.01),
              info: document.getElementById('warpMeshInfo').textContent, status: document.getElementById('warpMeshStatus').textContent,
              beforeCols: before.cols};
    }""")
    ok('Resample button changes grid resolution and carries offsets', resample.get('cols') == 4 and resample.get('rows') == 2 and resample.get('n') == 15 and resample.get('anyOffset') and 'Grid 15 pts (4x2)' in (resample.get('info') or ''), resample)

    # 8. Smooth via UI: center spike relaxes, neighbor picks it up, pinned stays (pin center first)
    smooth = page.evaluate("""() => {
      window.__createLayerWarpGrid(cur.l, 3, 3);
      const w = LM[cur.l].warp;
      w.pts[5].dx = 40; w.pts[5].pinned = true;
      window.__warpRefresh({syncSize:true});
      const beforeCenter = w.pts[5].dx;
      const beforeN1 = w.pts[1].dx;
      document.getElementById('warpSmooth').click();
      const w2 = LM[cur.l].warp;
      return {beforeCenter, beforeN1, center: w2.pts[5].dx, n1: w2.pts[1].dx, pinned: !!w2.pts[5].pinned,
              status: document.getElementById('warpMeshStatus').textContent};
    }""")
    ok('Smooth button relaxes neighbors and keeps pinned spike fixed', abs(smooth.get('center', 0) - 40) < 1e-6 and smooth.get('n1', 0) > 0 and smooth.get('pinned') and 'Smoothed mesh' in (smooth.get('status') or ''), smooth)

    # 9. Validate UI: OK report then degenerate mesh issue report
    valid = page.evaluate("""() => {
      window.__createLayerWarpGrid(cur.l, 3, 3);
      document.getElementById('warpValidate').click();
      return {status: document.getElementById('warpMeshStatus').textContent};
    }""")
    ok('Validate reports OK grid stats', valid.get('status', '').startswith('Mesh OK:') and '3x3 grid' in valid.get('status', '') and '16 points' in valid.get('status', '') and '18 triangles' in valid.get('status', ''), valid)

    bad = page.evaluate("""() => {
      window.__createLayerWarpGrid(cur.l, 1, 1);
      const w = LM[cur.l].warp;
      w.pts[2].dy = -H; w.pts[3].dy = -H;
      document.getElementById('warpValidate').click();
      return {status: document.getElementById('warpMeshStatus').textContent};
    }""")
    ok('Validate reports degenerate triangles', 'Mesh issues:' in bad.get('status', '') and 'degenerate-triangle' in bad.get('status', ''), bad)

    # 10. Project pack/unpack round-trip of warp grid, offsets, pins and showGrid
    packed = page.evaluate("""() => {
      window.__createLayerWarpGrid(cur.l, 4, 2);
      const w = LM[cur.l].warp;
      w.pts[3].dx = 33; w.pts[3].dy = -12; w.pts[3].pinned = true;
      w.pts[9].dx = -8; w.pts[9].dy = 14;
      w.showGrid = true;
      const p = pack();
      const lm = p.scenes[0].LM.find(m => m.n === 'Warp Pass2 Raster');
      return {has: !!(lm && lm.warp), cols: lm && lm.warp && lm.warp.cols, rows: lm && lm.warp && lm.warp.rows,
              n: lm && lm.warp && lm.warp.pts ? lm.warp.pts.length : 0,
              dx3: lm && lm.warp && lm.warp.pts ? lm.warp.pts[3].dx : null,
              pin3: !!(lm && lm.warp && lm.warp.pts && lm.warp.pts[3].pinned),
              dx9: lm && lm.warp && lm.warp.pts ? lm.warp.pts[9].dx : null};
    }""")
    ok('Project pack includes layer warp mesh with offsets and pins', packed.get('has') and packed.get('cols') == 4 and packed.get('rows') == 2 and packed.get('n') == 15 and packed.get('dx3') == 33 and packed.get('pin3') and packed.get('dx9') == -8, packed)

    rt = page.evaluate("""async () => {
      const copy = JSON.parse(JSON.stringify(pack()));
      await unpack(copy);
      const lm = LM.find(m => m && m.n === 'Warp Pass2 Raster');
      const w = lm && lm.warp;
      return {has: !!w, cols: w && w.cols, rows: w && w.rows, n: w && w.pts ? w.pts.length : 0,
              on: w && w.on, grid: w && w.showGrid,
              dx3: w && w.pts ? w.pts[3].dx : null, dy3: w && w.pts ? w.pts[3].dy : null,
              pin3: !!(w && w.pts && w.pts[3].pinned), dx9: w && w.pts ? w.pts[9].dx : null, dy9: w && w.pts ? w.pts[9].dy : null};
    }""")
    ok('Unpack restores warp grid, offsets, pins and overlay flag', rt.get('has') and rt.get('cols') == 4 and rt.get('rows') == 2 and rt.get('n') == 15 and rt.get('on') and rt.get('grid') and rt.get('dx3') == 33 and rt.get('dy3') == -12 and rt.get('pin3') and rt.get('dx9') == -8 and rt.get('dy9') == 14, rt)

    context.close()
    browser.close()

bad = [c for c in checks if not c[1]]
print(f'WARP MESH PASS2 SMOKE: {len(checks)-len(bad)}/{len(checks)} passed')
if errors:
    for e in errors:
        print(' - ' + e)
raise SystemExit(1 if bad or errors else 0)
