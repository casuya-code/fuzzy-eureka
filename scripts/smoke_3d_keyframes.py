"""Smoke: keyframed 2.5D layer transforms (rotX/rotY/rotZ3d/zPos/persp3d).

Covers: 3D diamond key buttons, auto-key edits, interpolation + perspective render
differences across frames, motion editor property graph add/update for 3D props,
transform-key rewrite preserving 3D props, and round-trip via pack/unpack.
"""
import asyncio, os
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'


def ok(name, cond):
    print(('PASS' if cond else 'FAIL') + ': ' + name)
    if not cond:
        raise SystemExit(1)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, headless=True)
        context = await browser.new_context(viewport={'width': 1400, 'height': 900})
        page = await context.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(INDEX, wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(400)

        ok('3D controls exist', await page.evaluate("""() => !!(document.getElementById('layRotX')&&document.getElementById('layRotY')&&document.getElementById('layRotZ3d')&&document.getElementById('layZPos')&&document.getElementById('layPersp3d'))"""))
        ok('3D controls have diamond key buttons', await page.evaluate("""() => document.querySelectorAll('.tl3dKey').length >= 5"""))

        await page.evaluate("""() => {
          while (frames.length < 5) {
            const src = frames[frames.length - 1];
            const cp = Object.assign({}, src);
            cp.c = src.c.map(cv => { const n = document.createElement('canvas'); n.width = cv.width; n.height = cv.height; n.getContext('2d').drawImage(cv, 0, 0); return n; });
            cp.rig = JSON.parse(JSON.stringify(src.rig || {}));
            cp.v = JSON.parse(JSON.stringify(src.v || {}));
            frames.push(cp);
          }
          cur.f = 0; cur.l = 0;
          const m = LM[cur.l]; m.rotX = 0; m.rotY = 0; m.rotZ3d = 0; m.zPos = 0; m.persp3d = 800;
          m.fxStack = undefined; m.tintAmt = 0; m.blur = 0; m.glow = 0; m.shadow = 0;
          if (SC[si].layerTimeline) delete SC[si].layerTimeline[cur.l];
          frames.forEach(fr => {
            const c = fr.c[cur.l].getContext('2d');
            c.clearRect(0, 0, W, H); c.fillStyle = '#00aa55'; c.fillRect(300, 180, 200, 140);
          });
          SC[si].bg = '#ffffff'; bg = '#ffffff';
          render();
        }""")

        base_px = await page.evaluate("""() => { cur.f = 0; render(); return Array.from(cx.getImageData(560, 250, 1, 1).data); }""")

        # 1) Diamond click keys rotY at frame 0 (value 0).
        await page.evaluate("""() => document.querySelector('.tl3dKey[data-k3d="rotY"]').click()""")
        await page.wait_for_timeout(120)
        k0 = await page.evaluate("() => __tlPropKeyAt(0, cur.l, 'rotY')")
        ok('diamond click keys rotY at frame 0', k0 == 0)

        # 2) Auto-key at frame 4: edit layRotY to 60 -> creates key.
        await page.evaluate("() => { window.__setAutoKey(true); cur.f = 4; render(); const e=document.getElementById('layRotY'); e.value='60'; e.dispatchEvent(new Event('input',{bubbles:true})); }")
        await page.wait_for_timeout(150)
        k4 = await page.evaluate("() => ({rotY: __tlPropKeyAt(4, cur.l, 'rotY'), persp: __tlPropKeyAt(4, cur.l, 'persp3d')})")
        ok('auto-key edit at frame 4 creates rotY key (60) with complete 3D set', k4['rotY'] == 60 and k4['persp'] == 800)

        # 3) Auto-key perspective edit at frame 4.
        await page.evaluate("""() => { const e=document.getElementById('layPersp3d'); e.value='300'; e.dispatchEvent(new Event('input',{bubbles:true})); }""")
        await page.wait_for_timeout(120)
        p4 = await page.evaluate("() => __tlPropKeyAt(4, cur.l, 'persp3d')")
        ok('auto-key edit at frame 4 creates persp3d key (300)', p4 == 300)
        await page.evaluate("() => { window.__setAutoKey(false); }")

        # 4) Interpolation at frame 2.
        mid = await page.evaluate("""() => {
          const tr = AvaTimeline.getLayerTrack(SC[si], cur.l);
          return { rotY: AvaTimeline.sampleLayerTrack(tr, 2).props.rotY, rotY3: AvaTimeline.sampleLayerTrack(tr, 3).props.rotY };
        }""")
        ok('rotY interpolates between keys', abs(mid['rotY'] - 30) < 1e-6 and abs(mid['rotY3'] - 45) < 1e-6)

        # 5) Rendered perspective changes across frames.
        pix = await page.evaluate("""() => {
          const pts = [[270,250],[560,250],[350,190],[450,310],[300,250],[500,250]];
          const read = (f) => { cur.f = f; render(); return pts.map(p => Array.from(cx.getImageData(p[0], p[1], 1, 1).data).join(',')); };
          return { f0: read(0), f2: read(2), f4: read(4) };
        }""")
        ok('render reflects animated 3D perspective at frame 2', pix['f2'] != pix['f0'] and pix['f2'] != pix['f4'])

        # 6) Layer panel input shows the sampled value on frame change.
        shown = await page.evaluate("""() => { cur.f = 2; if (window.__sync3dUI) __sync3dUI(); return { rotY: +document.getElementById('layRotY').value, persp: +document.getElementById('layPersp3d').value }; }""")
        ok('layer panel reflects sampled 3D values at frame 2', abs(shown['rotY'] - 30) < 1e-6 and abs(shown['persp'] - 550) < 1e-6)

        # 7) Motion editor can add a 3D prop key (rotX at frame 2 via meApply).
        me = await page.evaluate("""() => {
          const app = document.getElementById('app');
          if (app && !app.classList.contains('me-open')) document.getElementById('meToggle').click();
          const sel = document.getElementById('meProp');
          const hasOpt = !!sel.querySelector('option[value="rotX"]');
          sel.value = 'rotX'; sel.dispatchEvent(new Event('change', { bubbles: true }));
          cur.f = 2;
          document.getElementById('meVal').value = '45';
          document.getElementById('meApply').click();
          return { hasOpt, key: __tlPropKeyAt(2, cur.l, 'rotX') };
        }""")
        ok('motion editor lists and keys rotX', me['hasOpt'] is True and me['key'] == 45)

        # 8) Transform key rewrite preserves the 3D prop on that key.
        kept = await page.evaluate("""() => {
          const s = SC[si];
          const k = AvaTimeline.layerKeyAt(s, cur.l, 2);
          AvaTimeline.setLayerTransformKey(s, cur.l, 2, AvaTimeline.propsToMatrix(AvaTimeline.fullPropsFromMatrix(AvaTimeline.propsToMatrix({x:10,y:0,rot:0,scaleX:1,scaleY:1}))), 'linear');
          return AvaTimeline.layerKeyAt(s, cur.l, 2).props.rotX;
        }""")
        ok('transform key rewrite keeps 3D prop', kept == 45)

        # 9) Round-trip pack/unpack keeps 3D timeline keys.
        rt = await page.evaluate("""async () => {
          const packed = pack();
          const before = JSON.parse(JSON.stringify(SC[si].layerTimeline[cur.l]));
          const li = cur.l;
          await unpack(packed);
          return JSON.stringify(before) === JSON.stringify(SC[si].layerTimeline[li] || {});
        }""")
        ok('3D timeline keys round-trip through pack/unpack', rt is True)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0)
        if bad:
            for e in bad[:8]: print('  ERR:', e[:400])

        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
