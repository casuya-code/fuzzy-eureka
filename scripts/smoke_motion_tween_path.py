"""Smoke: motion tween objects, orient, guide path and path segment ease (queue 13).

Covers: tween object row/UI, orient offset, guide layer to motion path workflow,
path segment ease sampling, and on-stage path editor interaction hooks.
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

        # Setup: 10 frames, L0=Target, L1=Guide (marked guide).
        await page.evaluate("""() => {
          while (frames.length < 10) {
            const src = frames[frames.length - 1];
            const cp = Object.assign({}, src);
            cp.c = src.c.map(cv => { const n = document.createElement('canvas'); n.width = cv.width; n.height = cv.height; n.getContext('2d').drawImage(cv, 0, 0); return n; });
            cp.rig = JSON.parse(JSON.stringify(src.rig || {}));
            cp.v = JSON.parse(JSON.stringify(src.v || {}));
            frames.push(cp);
          }
          // Reset layers
          LM[0] = { n:'Target', v:1, o:1 };
          LM[1] = { n:'Guide', v:1, o:1, guide:true };
          const s = SC[si];
          if(!s.layerTimeline) s.layerTimeline = {};
          s.layerTimeline[0] = { keyframes:[ {f:0, props:{x:100,y:100}}, {f:8, props:{x:500,y:500}} ], spans:[{from:0,to:8,kind:'motion'}] };
          // Draw a triangle on the guide layer
          if(!frames[0].v) frames[0].v = {};
          frames[0].v[1] = [{ p: [[100,100,0.6,0,0,0,0,'corner'], [300,50,0.6,0,0,0,0,'corner'], [500,500,0.6,0,0,0,0,'corner']], closed:false, w:2, c:'#ff00ff' }];
          cur.f = 0; cur.l = 0;
          if (typeof sync === 'function') sync();
          if (typeof render === 'function') render();
        }""")
        await page.wait_for_timeout(200)

        ok('tween UI controls exist', await page.evaluate("""() => !!(document.getElementById('tlOrientOff') && document.getElementById('tlPathEase') && document.getElementById('tlGuideUse'))"""))

        # 1) Orient + Offset
        await page.evaluate("""() => {
          const chk = document.getElementById('tlOrientPath'); chk.checked = true; chk.dispatchEvent(new Event('change', {bubbles:true}));
          const off = document.getElementById('tlOrientOff'); off.value = '90'; off.dispatchEvent(new Event('change', {bubbles:true}));
        }""")
        info = await page.evaluate("() => window.__tweenDebugInfo()")
        ok('orient + offset stored in span tween', info['span']['tween']['orient'] == True and info['span']['tween']['orientOffset'] == 90)

        # 2) Guide -> Path workflow
        await page.evaluate("() => window.__applyGuideToSpan(0, 8)")
        info = await page.evaluate("() => window.__tweenDebugInfo()")
        path = info['span']['tween']['path']
        ok('guide path applied to span (3 points)', path and len(path) == 3)
        ok('endpoint keys anchored to path ends', abs(info['span']['tween']['path'][0]['x'] - 100) < 1e-6 and abs(info['span']['tween']['path'][2]['x'] - 500) < 1e-6)

        # 3) Path segment ease sampling
        # Set 'hold' on first segment (pt index 0)
        await page.evaluate("""() => {
          window.__tweenPathEditSetSelected(0);
          const pe = document.getElementById('tlPathEase');
          pe.value = 'hold'; pe.dispatchEvent(new Event('change', {bubbles:true}));
        }""")
        
        mid_x = await page.evaluate("""() => {
          const tr = AvaTimeline.getLayerTrack(SC[si], 0);
          return AvaTimeline.sampleLayerTrack(tr, 2).props.x;
        }""")
        # In 'hold' mode for first segment of 2-segment path, midpoint (f2 of f0-f8) should still be at start pt (x=100)
        ok('path segment hold ease respected (x=100 at f2)', abs(mid_x - 100) < 1e-6)

        # 4) Rendering check (does path overlay draw?)
        await page.evaluate("() => { document.getElementById('tlPathToggle').click(); render(); }")
        debug = await page.evaluate("() => window.__tweenDebugInfo()")
        ok('path edit mode active', debug['active'] == True)

        # 5) Round-trip pack/unpack
        rt = await page.evaluate("""async () => {
          const packed = pack();
          const before = JSON.stringify(SC[si].layerTimeline[0]);
          await unpack(packed);
          const after = JSON.stringify(SC[si].layerTimeline[0] || {});
          return before === after;
        }""")
        ok('tween object round-trips through pack/unpack', rt is True)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0)
        if bad:
            for e in bad[:8]: print('  ERR:', e[:400])

        await browser.close()

if __name__ == '__main__':
    asyncio.run(main())
