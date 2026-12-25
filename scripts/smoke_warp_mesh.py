import os, json
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
checks = []

def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond: errors.append(name + ((' :: ' + str(detail)) if detail else ''))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1400, 'height': 900})
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function("() => !!window.__flipbookBooted", timeout=15000)

    r = page.evaluate("""() => {
      const L={n:'Raster',v:1,o:1,type:'draw'};
      LM.push(L);
      frames.forEach(f=>{ f.c.push(document.createElement('canvas')); f.c[f.c.length-1].width=W; f.c[f.c.length-1].height=H; if(!f.v) f.v={}; });
      cur.l = LM.length-1; if(typeof sync==='function') sync();
      // create grid
      const okGrid = window.__createLayerWarpGrid(cur.l, 3, 3);
      const w = LM[cur.l].warp;
      const ptsCount = w && Array.isArray(w.pts) ? w.pts.length : 0;
      // bind to bone delta
      const before = {j:{hip:{x:100,y:100}, bone1:{x:140,y:100}}, bones:{bone1:{parent:'hip',radius:200}}};
      const after  = {j:{hip:{x:100,y:100}, bone1:{x:170,y:120}}, bones:{bone1:{parent:'hip',radius:200}}};
      const beforePt = JSON.parse(JSON.stringify(w.pts[5]));
      const okBind = window.__bindLayerWarpToBones(cur.l, before, after);
      const afterPt = JSON.parse(JSON.stringify(LM[cur.l].warp.pts[5]));
      const moved = (afterPt.dx !== beforePt.dx || afterPt.dy !== beforePt.dy);
      return {okGrid, ptsCount, cols:w.cols, rows:w.rows, on:w.on, okBind, moved, beforePt, afterPt};
    }""")

    ok('warp grid created', r.get('okGrid') and r.get('ptsCount') == 16 and r.get('cols')==3 and r.get('rows')==3, r)
    ok('warp grid on', r.get('on') is True, r)
    ok('bind warp mesh to bone delta moved points', r.get('okBind') and r.get('moved'), {'okBind':r.get('okBind'),'moved':r.get('moved'),'beforePt':r.get('beforePt'),'afterPt':r.get('afterPt')})

    context.close(); browser.close()

bad = [c for c in checks if not c[1]]
print(f'WARP MESH SMOKE: {len(checks)-len(bad)}/{len(checks)} passed')
if errors:
    for e in errors: print(' - '+e)
raise SystemExit(1 if bad or errors else 0)
