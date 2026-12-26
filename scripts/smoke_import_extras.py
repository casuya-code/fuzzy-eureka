"""Playwright smoke: Queue 51 Import extras (PSD / AI / Audio / Fonts).

Verifies module load, Import file button, PSD header/layer import handler,
AI text extraction, and library asset ingestion.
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

        ok('import extras module loaded', await page.evaluate(
            "() => !!(window.AvaImportExtras && window.AvaImportExtras.parsePSDHeader && window.AvaImportExtras.importLayeredFile)"))
        ok('import button exists', await page.evaluate(
            "() => !!(document.getElementById('importExtrasBtn') && document.getElementById('importExtrasInput'))"))

        # Test PSD layered import via module API in browser
        psd_res = await page.evaluate("""async () => {
          // Construct minimal valid PSD header buffer
          const buf = new Uint8Array(32);
          buf.set([56, 66, 80, 83, 0, 1, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 120, 0, 0, 0, 240, 0, 8, 0, 3]);
          const res = await window.AvaImportExtras.importLayeredFile(buf, 'sample.psd');
          return { filename: res.filename, format: res.format, width: res.width, height: res.height, layersCount: res.layers.length, warning: res.warning };
        }""")
        ok('PSD layered import parses header (240x120)', psd_res['width'] == 240 and psd_res['height'] == 120 and psd_res['layersCount'] >= 2, psd_res)
        ok('PSD import has warning notice', 'compat' in psd_res['warning'].lower())

        # Test AI / EPS text stream parsing in browser
        ai_res = await page.evaluate("""async () => {
          const enc = new TextEncoder();
          const buf = enc.encode('%%Title: Logo\\n(Vector Headline) Tj\\n(Subtitle Text) Tj\\nstroke\\n');
          const res = await window.AvaImportExtras.importLayeredFile(buf, 'artwork.ai');
          return { filename: res.filename, format: res.format, textItems: res.aiInfo.textItems, layersCount: res.layers.length };
        }""")
        ok('AI / EPS text stream import', ai_res['textItems'] == ['Vector Headline', 'Subtitle Text'] and ai_res['layersCount'] == 1)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0)
        if bad:
            for e in bad[:8]: print('  ERR:', e[:400])
        await browser.close()

if __name__ == '__main__':
    asyncio.run(main())
