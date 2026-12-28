"""Smoke: per-layer filter-stack parameter animation (fx.<itemId>.<param> keys).

Covers: diamond key button on a filter param, auto-key edits creating/updating keys,
linear interpolation + render pixel differences across frames, key toggle removal,
transform key rewrites preserving fx props, and undo of a filter key edit.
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

        # Ensure 5 frames exist and draw a test rect on the active layer at frame 0.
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
          frames.forEach(fr => {
            const c = fr.c[cur.l].getContext('2d');
            c.clearRect(0, 0, W, H); c.fillStyle = '#00cc55'; c.fillRect(160, 120, 100, 100);
          });
          render();
        }""")

        await page.evaluate("""() => {
          const a = document.getElementById('fxStackAdd'); a.value = 'blur';
          a.dispatchEvent(new Event('change', { bubbles: true }));
        }""")
        await page.wait_for_timeout(120)
        info = await page.evaluate("""() => {
          const m = LM[cur.l]; const it = m.fxStack[0];
          it.r = 2; __fxStackAfterEdit(m, true); render();
          return { id: it.id, type: it.type, btn: !!document.querySelector('#fxStackList .fxStackRow [data-fx-act="key"][data-fx-param="r"]') };
        }""")
        ok('filter row has diamond key button for numeric param', info['btn'] is True and info['type'] == 'blur' and bool(info['id']))

        # 1) Click diamond at frame 0 -> key created with current value.
        await page.evaluate("""() => document.querySelector('#fxStackList .fxStackRow [data-fx-act="key"][data-fx-param="r"]').click()""")
        await page.wait_for_timeout(120)
        k0 = await page.evaluate("""(id) => {
          const k = __tlFxParamKeyAt(0, cur.l, id, 'r');
          const key = AvaTimeline.layerKeyAt(SC[si], cur.l, 0);
          return { v: k, prop: key && key.props['fx.' + id + '.r'] };
        }""", info['id'])
        ok('diamond click keys fx param at frame 0', k0['v'] == 2 and k0['prop'] == 2)

        # 2) Turn auto-key on, go to frame 4, edit radius to 20 -> key created.
        await page.evaluate("() => { window.__setAutoKey(true); cur.f = 4; render(); }")
        await page.evaluate("""() => {
          const row = document.querySelector('#fxStackList .fxStackRow');
          const inp = row.querySelector('[data-fx-key="r"]');
          inp.value = '20'; inp.dispatchEvent(new Event('input', { bubbles: true }));
        }""")
        await page.wait_for_timeout(120)
        k4 = await page.evaluate("(id) => __tlFxParamKeyAt(4, cur.l, id, 'r')", info['id'])
        ok('auto-key edit at frame 4 creates fx key (value 20)', k4 == 20)
        await page.evaluate("() => { window.__setAutoKey(false); }")

        # 3) Interpolation at frame 2 and frame 3.
        mid = await page.evaluate("""(id) => {
          const s = SC[si]; const tr = AvaTimeline.getLayerTrack(s, cur.l);
          const at2 = AvaTimeline.sampleLayerTrack(tr, 2).props['fx.' + id + '.r'];
          const at3 = AvaTimeline.sampleLayerTrack(tr, 3).props['fx.' + id + '.r'];
          return { at2, at3 };
        }""", info['id'])
        ok('fx param interpolates between keys (frame 2 ~11, frame 3 ~15.5)', abs(mid['at2'] - 11) < 1e-6 and abs(mid['at3'] - 15.5) < 1e-6)

        # 4) Rendered pixels change across frames (blur radius actually animated).
        pix = await page.evaluate("""() => {
          const read = (f) => { cur.f = f; render(); return Array.from(cx.getImageData(170, 170, 1, 1).data); };
          const a = read(0), b = read(2), c = read(4);
          return { a, b, c };
        }""")
        # Inside the rect near its edge: larger blur lowers center-opacity near edges.
        ok('render reflects animated blur at frame 2', pix['b'] != pix['a'] and pix['b'] != pix['c'])

        # 5) Transform key rewrite on frame 4 preserves the fx prop on that key.
        preserved = await page.evaluate("""(id) => {
          const s = SC[si];
          const key = AvaTimeline.layerKeyAt(s, cur.l, 4);
          AvaTimeline.setLayerTransformKey(s, cur.l, 4, AvaTimeline.propsToMatrix(Object.assign(AvaTimeline.fullPropsFromMatrix([1,0,0,1,0,0]), AvaTimeline.fullPropsFromMatrix(key && key.props || [1,0,0,1,0,0]))), 'linear');
          return AvaTimeline.layerKeyAt(s, cur.l, 4).props['fx.' + id + '.r'];
        }""", info['id'])
        ok('transform key rewrite keeps fx prop', preserved == 20)

        # 6) Click diamond at frame 4 -> removes the fx key prop.
        await page.evaluate("() => { cur.f = 4; render(); }")
        await page.evaluate("""() => document.querySelector('#fxStackList .fxStackRow [data-fx-act="key"][data-fx-param="r"]').click()""")
        await page.wait_for_timeout(120)
        gone = await page.evaluate("(id) => __tlFxParamKeyAt(4, cur.l, id, 'r')", info['id'])
        ok('diamond click again removes fx key at that frame', gone is None)

        # 7) Undo restores the removed key.
        await page.evaluate("() => { if (typeof undo === 'function') undo(); }")
        await page.wait_for_timeout(120)
        restored = await page.evaluate("(id) => __tlFxParamKeyAt(4, cur.l, id, 'r')", info['id'])
        ok('undo restores removed fx key', restored == 20)

        # 8) Legacy flat blur animated via fx.fx_blur.r without an explicit stack.
        legacy = await page.evaluate("""() => {
          const s = SC[si]; const m = LM[cur.l];
          delete m.fxStack; m.blur = 5; m.chroma = 0; m.sat = 100; m.hue = 0; m.bri = 100; m.con = 100; m.inv = false; m.glow = 0; m.glowOn = false; m.shadow = 0;
          if (s.layerTimeline) delete s.layerTimeline[cur.l];
          AvaTimeline.setLayerKey(s, cur.l, 0, { 'fx.fx_blur.r': 1 }, 'linear');
          AvaTimeline.setLayerKey(s, cur.l, 4, { 'fx.fx_blur.r': 21 }, 'linear');
          const tr = AvaTimeline.getLayerTrack(s, cur.l);
          const v = AvaTimeline.sampleLayerTrack(tr, 2).props['fx.fx_blur.r'];
          cur.f = 2; render();
          const d = cx.getImageData(170, 170, 1, 1).data;
          return { v, a: d[3], explicit: Array.isArray(m.fxStack) };
        }""")
        ok('legacy flat blur stack animates via fx.fx_blur.r', abs(legacy['v'] - 11) < 1e-6 and legacy['a'] > 0 and legacy['explicit'] is False)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0)
        if bad:
            for e in bad[:8]: print('  ERR:', e[:400])

        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
