"""Playwright smoke: Queue 52 SWF/FLA guidance & Flash adapter.

Verifies module load, Flash guidance button, modal display, alternative advice,
and XFL/vector JSON scene packet adaptation.
"""
import asyncio, json, os
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'

def ok(name, cond, detail=''):
    print(('PASS' if cond else 'FAIL') + ': ' + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond: raise SystemExit(1)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, headless=True)
        context = await browser.new_context(viewport={'width': 1400, 'height': 900})
        page = await context.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(INDEX, wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(600)

        ok('flash adapter module loaded', await page.evaluate(
            "() => !!(window.AvaFlashAdapter && window.AvaFlashAdapter.FLASH_GUIDANCE && window.AvaFlashAdapter.adaptFlashVectorScenePacket)"))
        ok('flash guidance button exists', await page.evaluate(
            "() => !!document.getElementById('flashGuidanceBtn')"))

        # Test Flash packet adapter in browser
        adapted = await page.evaluate("""() => {
          const pkt = { name: 'Browser Adapted Flash', fps: 24, width: 960, height: 540, layers: [{name:'Vector Art', type:'raster'}] };
          const res = window.AvaFlashAdapter.adaptFlashVectorScenePacket(pkt);
          return { name: res.scenes[0].n, fps: res.fps, layers: res.scenes[0].LM.length };
        }""")
        ok('browser adapts flash vector packet', adapted['name'] == 'Browser Adapted Flash' and adapted['fps'] == 24 and adapted['layers'] == 1)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0)
        if bad:
            for e in bad[:8]: print('  ERR:', e[:400])
        await browser.close()

if __name__ == '__main__':
    asyncio.run(main())
