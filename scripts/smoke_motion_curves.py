"""Smoke: motion editor curve completion (queue 11).

Covers: keyframe interpolation modes (auto/linear/hold), per-property curve presets,
copy/paste of per-property curves, speed graph mode (read-only), round-trip through
pack/unpack, and no page errors.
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

        # Setup: 12 frames, layer 0 with x/y keys at 0 and 10 (easein).
        await page.evaluate("""() => {
          while (frames.length < 12) {
            const src = frames[frames.length - 1];
            const cp = Object.assign({}, src);
            cp.c = src.c.map(cv => { const n = document.createElement('canvas'); n.width = cv.width; n.height = cv.height; n.getContext('2d').drawImage(cv, 0, 0); return n; });
            cp.rig = JSON.parse(JSON.stringify(src.rig || {}));
            cp.v = JSON.parse(JSON.stringify(src.v || {}));
            frames.push(cp);
          }
          cur.f = 0; cur.l = 0;
          const s = SC[si];
          if (!s.layerTimeline) s.layerTimeline = {};
          delete s.layerTimeline[cur.l];
          AvaTimeline.setLayerKey(s, cur.l, 0, { x: 0, y: 0, opacity: 1 }, 'easein');
          AvaTimeline.setLayerKey(s, cur.l, 10, { x: 100, y: 100, opacity: 1 }, 'easein');
          if (typeof sync === 'function') sync();
          if (typeof render === 'function') render();
        }""")
        await page.wait_for_timeout(150)

        ok('motion editor controls exist', await page.evaluate("""() => !!(document.getElementById('meKeyMode') && document.getElementById('meGraphMode') && document.getElementById('mePropPreset') && document.getElementById('meCurveCopy') && document.getElementById('meCurvePaste'))"""))

        await page.evaluate("""() => {
          const app = document.getElementById('app');
          if (app && !app.classList.contains('me-open')) document.getElementById('meToggle').click();
          const sel = document.getElementById('meProp');
          sel.value = 'x'; sel.dispatchEvent(new Event('change', { bubbles: true }));
          window.__timelineGoFrame(6); // 0-based frame 5 (midpoint)
        }""")
        await page.wait_for_timeout(150)

        # Baseline easein at midpoint = 25 for x.
        base = await page.evaluate("""() => { const tr = AvaTimeline.getLayerTrack(SC[si], cur.l); return AvaTimeline.sampleLayerTrack(tr, 5).props.x; }""")
        ok('baseline easein midpoint x=25', abs(base - 25) < 1e-6)

        # 1) Key mode linear at frame 0 overrides easein.
        await page.evaluate("""() => {
          window.__timelineGoFrame(1);
          const m = document.getElementById('meKeyMode');
          m.value = 'linear'; m.dispatchEvent(new Event('change', { bubbles: true }));
        }""")
        await page.wait_for_timeout(120)
        r = await page.evaluate("""() => {
          const s = SC[si];
          const k = AvaTimeline.layerKeyAt(s, cur.l, 0);
          const v5 = AvaTimeline.sampleLayerTrack(AvaTimeline.getLayerTrack(s, cur.l), 5).props.x;
          return { mode: k && k.mode, v5: v5 };
        }""")
        ok('key mode linear stored and sampled x=50', r['mode'] == 'linear' and abs(r['v5'] - 50) < 1e-6)

        # 2) Key mode hold holds x=0 through segment.
        await page.evaluate("""() => {
          const m = document.getElementById('meKeyMode');
          m.value = 'hold'; m.dispatchEvent(new Event('change', { bubbles: true }));
        }""")
        await page.wait_for_timeout(120)
        r = await page.evaluate("""() => {
          const s = SC[si];
          const k = AvaTimeline.layerKeyAt(s, cur.l, 0);
          const v7 = AvaTimeline.sampleLayerTrack(AvaTimeline.getLayerTrack(s, cur.l), 7).props.x;
          return { mode: k && k.mode, v7: v7 };
        }""")
        ok('key mode hold stored and sampled x=0 at frame 7', r['mode'] == 'hold' and r['v7'] == 0)

        # 3) Back to auto uses easein again (x=25 at midpoint).
        await page.evaluate("""() => {
          const m = document.getElementById('meKeyMode');
          m.value = 'auto'; m.dispatchEvent(new Event('change', { bubbles: true }));
        }""")
        await page.wait_for_timeout(120)
        r = await page.evaluate("""() => {
          const s = SC[si];
          const k = AvaTimeline.layerKeyAt(s, cur.l, 0);
          const v5 = AvaTimeline.sampleLayerTrack(AvaTimeline.getLayerTrack(s, cur.l), 5).props.x;
          return { mode: k && k.mode, v5: v5 };
        }""")
        ok('key mode auto restores easein x=25', r['mode'] is None and abs(r['v5'] - 25) < 1e-6)

        # 4) Per-property curve preset 'hold' on x only at segment frame 5.
        await page.evaluate("""() => {
          window.__timelineGoFrame(6);
          const sel = document.getElementById('meProp');
          sel.value = 'x'; sel.dispatchEvent(new Event('change', { bubbles: true }));
          const ps = document.getElementById('mePropPreset');
          ps.value = 'hold'; ps.dispatchEvent(new Event('change', { bubbles: true }));
        }""")
        await page.wait_for_timeout(150)
        r = await page.evaluate("""() => {
          const s = SC[si];
          const k = AvaTimeline.layerKeyAt(s, cur.l, 0);
          const p = AvaTimeline.sampleLayerTrack(AvaTimeline.getLayerTrack(s, cur.l), 5).props;
          return { pe: k && k.propEase && k.propEase.x, x: p.x, y: p.y };
        }""")
        ok('prop curve preset hold applies to x only (x=0, y=25)', r['pe'] == 'hold' and r['x'] == 0 and abs(r['y'] - 25) < 1e-6)

        # 5) Copy prop curve from x and paste onto y.
        await page.evaluate("""() => {
          document.getElementById('meCurveCopy').click();
          const sel = document.getElementById('meProp');
          sel.value = 'y'; sel.dispatchEvent(new Event('change', { bubbles: true }));
          document.getElementById('meCurvePaste').click();
        }""")
        await page.wait_for_timeout(150)
        r = await page.evaluate("""() => {
          const s = SC[si];
          const k = AvaTimeline.layerKeyAt(s, cur.l, 0);
          const p = AvaTimeline.sampleLayerTrack(AvaTimeline.getLayerTrack(s, cur.l), 5).props;
          return { pey: k && k.propEase && k.propEase.y, pex: k && k.propEase && k.propEase.x, x: p.x, y: p.y };
        }""")
        ok('prop curve pasted onto y (both hold)', r['pey'] == 'hold' and r['pex'] == 'hold' and r['x'] == 0 and r['y'] == 0)

        # 6) Clear y prop curve -> y back to easein 25.
        await page.evaluate("""() => { document.getElementById('mePropEaseClr').click(); }""")
        await page.wait_for_timeout(120)
        r = await page.evaluate("""() => {
          const s = SC[si];
          const k = AvaTimeline.layerKeyAt(s, cur.l, 0);
          const p = AvaTimeline.sampleLayerTrack(AvaTimeline.getLayerTrack(s, cur.l), 5).props;
          return { pey: k && k.propEase && k.propEase.y, y: p.y };
        }""")
        ok('clear prop curve restores y easein 25', r['pey'] is None and abs(r['y'] - 25) < 1e-6)

        # 7) Speed graph mode is read-only and renders.
        await page.evaluate("""() => {
          const g = document.getElementById('meGraphMode');
          g.value = 'speed'; g.dispatchEvent(new Event('change', { bubbles: true }));
        }""")
        await page.wait_for_timeout(150)
        info = await page.evaluate("""() => ({ info: window.__motionGraphInfo(), png: document.getElementById('meGraph').toDataURL().length })""")
        ok('speed graph mode active', info['info'] and info['info']['mode'] == 'speed' and info['png'] > 1500)

        # Double-click in speed mode must not add/modify keys.
        r = await page.evaluate("""() => {
          const cv = document.getElementById('meGraph');
          const rect = cv.getBoundingClientRect();
          const before = JSON.stringify(SC[si].layerTimeline[cur.l].keyframes.map(k => k.f));
          const ev = new MouseEvent('dblclick', { bubbles: true, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 });
          cv.dispatchEvent(ev);
          const after = JSON.stringify(SC[si].layerTimeline[cur.l].keyframes.map(k => k.f));
          return { before, after };
        }""")
        ok('speed graph read-only (no key added on dblclick)', r['before'] == r['after'])

        # Switch back to value mode.
        await page.evaluate("""() => {
          const g = document.getElementById('meGraphMode');
          g.value = 'value'; g.dispatchEvent(new Event('change', { bubbles: true }));
          window.__timelineGoFrame(1);
          const m = document.getElementById('meKeyMode');
          m.value = 'hold'; m.dispatchEvent(new Event('change', { bubbles: true }));
        }""")
        await page.wait_for_timeout(150)
        info = await page.evaluate("() => window.__motionGraphInfo()")
        ok('value graph mode restored', info and info['mode'] == 'value')

        # 8) Round-trip preserves key mode + propEase.
        rt = await page.evaluate("""async () => {
          const packed = pack();
          const li = cur.l;
          const before = JSON.stringify(SC[si].layerTimeline[li]);
          await unpack(packed);
          const after = JSON.stringify(SC[si].layerTimeline[li] || {});
          const k = AvaTimeline.layerKeyAt(SC[si], li, 0);
          return { same: before === after, mode: k && k.mode, pe: k && k.propEase && k.propEase.x };
        }""")
        ok('key mode + propEase round-trip through pack/unpack', rt['same'] is True and rt['mode'] == 'hold' and rt['pe'] == 'hold')

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0)
        if bad:
            for e in bad[:8]: print('  ERR:', e[:400])

        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
