import asyncio, os
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'

def ok(name, cond):
    print(('PASS' if cond else 'FAIL') + ': ' + name)
    if not cond: raise SystemExit(1)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, headless=True)
        context = await browser.new_context(viewport={'width': 1400, 'height': 900})
        page = await context.new_page()
        errs=[]
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(INDEX, wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(500)

        ok('3D controls exist', await page.evaluate("""() => !!(document.getElementById('layRotX')&&document.getElementById('layRotY')&&document.getElementById('layRotZ3d')&&document.getElementById('layZPos')&&document.getElementById('layPersp3d'))"""))

        base = await page.evaluate("""() => {
          const m=LM[cur.l]; m.rotX=0;m.rotY=0;m.rotZ3d=0;m.zPos=0;m.persp3d=800; m.fxStack=undefined; m.tintAmt=0; m.blur=0; m.glow=0; m.shadow=0;
          const c=frames[cur.f].c[cur.l].getContext('2d'); c.clearRect(0,0,W,H); c.fillStyle='#00aa55'; c.fillRect(300,180,200,140);
          SC[si].bg='#ffffff'; bg='#ffffff'; render();
          return {px:Array.from(cx.getImageData(400,250,1,1).data), left:Array.from(cx.getImageData(302,250,1,1).data)};
        }""")
        ok('base renders green rect', base['px'][1] > base['px'][0])

        rot = await page.evaluate("""() => {
          const m=LM[cur.l]; m.rotY=45; render();
          const center=Array.from(cx.getImageData(400,250,1,1).data);
          const farEdge=Array.from(cx.getImageData(560,250,1,1).data);
          const nearEdge=Array.from(cx.getImageData(260,250,1,1).data);
          return {center, farEdge, nearEdge, rotY:m.rotY};
        }""")
        ok('rotY changes rendering (perspective)', rot['farEdge'] != base['left'] or rot['nearEdge'] != base['left'])

        # UI control
        await page.evaluate("""() => { const e=document.getElementById('layRotX'); e.value='25'; e.dispatchEvent(new Event('input',{bubbles:true})); }""")
        await page.wait_for_timeout(100)
        ui = await page.evaluate("""() => ({rotX:LM[cur.l].rotX, rotY:LM[cur.l].rotY})""")
        ok('rotX UI updates model', ui['rotX'] == 25)
        ok('rotY preserved', ui['rotY'] == 45)

        # round trip
        rt = await page.evaluate("""async () => {
          const m=LM[cur.l]; m.rotX=15; m.rotY=-20; m.rotZ3d=10; m.zPos=30; m.persp3d=600;
          const packed=pack(); const p=packed.scenes[0].LM[cur.l];
          await unpack(packed); const a=LM[cur.l];
          return {rotX:a.rotX,rotY:a.rotY,rotZ3d:a.rotZ3d,zPos:a.zPos,persp3d:a.persp3d, packed:{rotX:p.rotX,rotY:p.rotY,rotZ3d:p.rotZ3d,zPos:p.zPos,persp3d:p.persp3d}};
        }""")
        ok('3D props round-trip', rt['rotX']==15 and rt['rotY']==-20 and rt['rotZ3d']==10 and rt['zPos']==30 and rt['persp3d']==600)
        ok('3D props packed', rt['packed']['rotY']==-20)

        # camera camAt carries 3D fields
        cam = await page.evaluate("""() => {
          const c=camAt(5,[{f:0,x:100,y:100,z:1,a:0,rx:0,ry:0,persp:800},{f:10,x:200,y:100,z:1,a:0,rx:30,ry:-10,persp:500}]);
          return {rx:c.rx,ry:c.ry,persp:c.persp,x:c.x};
        }""")
        ok('camAt interpolates rx/ry/persp', abs(cam['rx']-15)<0.01 and abs(cam['ry']+5)<0.01 and abs(cam['persp']-650)<0.01 and abs(cam['x']-150)<0.01)

        # C19: virtual camera layer row + 3D camera controls / keying / projection / SVG metadata
        camui = await page.evaluate("""() => {
          const row = document.getElementById('camLayerRow');
          if (!row) return {has:false};
          row.click();
          const c = document.getElementById('camLayerRow');
          return {has:true, cur:c && c.classList.contains('cur'),
            rx:!!document.getElementById('cmrx'), ry:!!document.getElementById('cmry'), persp:!!document.getElementById('cmpersp')};
        }""")
        ok('camera layer row exists and selects', camui['has'] and camui['cur'] and camui['rx'] and camui['ry'] and camui['persp'])

        camkey = await page.evaluate("""() => {
          cur.f = 0; CAM = []; sync();
          const set = (id,v) => { const e=document.getElementById(id); e.value=String(v); e.dispatchEvent(new Event('input',{bubbles:true})); };
          set('cmx', W/2); set('cmy', H/2); set('cmz', 100); set('cma', 0); set('cmrx', 10); set('cmry', 20); set('cmpersp', 600);
          document.getElementById('cks').click();
          const k0 = CAM.find(k => +k.f === 0);
          return k0 ? {rx:k0.rx, ry:k0.ry, persp:k0.persp} : null;
        }""")
        ok('Set key stores camera rx/ry/persp', camkey and camkey['rx']==10 and camkey['ry']==20 and camkey['persp']==600)

        proj = await page.evaluate("""() => {
          const sc = SC[si]; sc.LM[cur.l].v = 1; sc.LM[cur.l].o = 1;
          const a = document.createElement('canvas'); a.width = W; a.height = H;
          const b = document.createElement('canvas'); b.width = W; b.height = H;
          const optsA = {bg:'#ffffff', cam:{x:W/2,y:H/2,z:1,a:0,rx:0,ry:0,persp:600}, caps:false, flashes:false};
          const optsB = {bg:'#ffffff', cam:{x:W/2,y:H/2,z:1,a:0,rx:0,ry:35,persp:600}, caps:false, flashes:false};
          AvaRender.renderFrame(a.getContext('2d'), sc, frames, 0, optsA);
          AvaRender.renderFrame(b.getContext('2d'), sc, frames, 0, optsB);
          const da = a.getContext('2d').getImageData(0,0,W,H).data, db = b.getContext('2d').getImageData(0,0,W,H).data;
          let diff = 0; for (let i=0;i<da.length;i+=4) if (da[i]!==db[i]||da[i+1]!==db[i+1]||da[i+2]!==db[i+2]) diff++;
          const svg = __exportFrameSVG(0);
          return {diff, has3d: svg.indexOf('data-camera-3d') >= 0, mat: svg.indexOf('matrix(') >= 0};
        }""")
        ok('3D camera plane projects render', proj['diff'] > 50)
        ok('SVG camera exports 3D metadata + affine transform', proj['has3d'] and proj['mat'])

        zsort = await page.evaluate("""() => {
          // Two opaque overlapping layers: far (zPos 100) draws first, near (zPos 0) on top.
          while (LM.length < 2) {
            LM.push({n:'Extra',v:1,o:1,blend:'source-over',type:'raster'});
            frames.forEach(fr => { const c=document.createElement('canvas'); c.width=W;c.height=H; fr.c.push(c); });
          }
          for (const i of [0,1]) {
            const m=LM[i]; m.v=1; m.o=1; m.blend='source-over'; m.fxStack=undefined; m.blur=0; m.chroma=0; m.glow=0; m.shadow=0;
            m.rotX=0;m.rotY=0;m.rotZ3d=0;m.persp3d=800; m.mask=undefined; m.maskRole=false; m.group=undefined;
          }
          SC[si].layerTimeline = {};
          frames.forEach(fr => {
            for (const [i,col] of [[0,'#ff0000'],[1,'#0000ff']]) {
              const c=fr.c[i].getContext('2d'); c.clearRect(0,0,W,H); c.fillStyle=col; c.fillRect(320,200,160,120);
            }
          });
          SC[si].bg='#ffffff'; bg='#ffffff';
          LM[0].zPos=100; LM[1].zPos=0; render();
          const farFirst = Array.from(cx.getImageData(400,260,1,1).data);
          LM[0].zPos=0; LM[1].zPos=100; render();
          const nearFirst = Array.from(cx.getImageData(400,260,1,1).data);
          return {farFirst, nearFirst};
        }""")
        ok('zPos depth sort draws far layer first', zsort['farFirst'][2] > 200 and zsort['farFirst'][0] < 50 and zsort['nearFirst'][0] > 200 and zsort['nearFirst'][2] < 50)

        ignore=('favicon','ERR_FILE_NOT_FOUND')
        bad=[e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad)==0)
        if bad:
            for e in bad[:8]: print('  ERR:', e[:400])
        await browser.close()

if __name__=='__main__':
    asyncio.run(main())
