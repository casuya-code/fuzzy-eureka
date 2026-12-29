"""Playwright smoke: Queue 53 Performance pass.

Verifies performance module load, device profile tiers/classes, render metrics,
thumbnail snapshot cache hit/miss/invalidation wiring, dirty-rect tracker exposure,
perf report, benchmark helper, mobile/touch profile, and no page errors.
"""
import asyncio, os
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'


def ok(name, cond, detail=''):
    print(('PASS' if cond else 'FAIL') + ': ' + name + ((' :: ' + str(detail)) if detail and not cond else ''))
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
        await page.wait_for_timeout(900)

        mod = await page.evaluate("() => ({ v: window.AvaPerf && window.AvaPerf.VERSION, api: !!window.AvaPerf && ['createDirtyTracker','createThumbCache','profileDevice','createMetrics','benchmark'].every(k => typeof window.AvaPerf[k] === 'function'), metrics: !!window.__perfMetrics, thumbStats: typeof window.__thumbCacheStats === 'function', dirty: !!(window.__perfDirty && window.__perfDirty.mark) })")
        ok('performance module loaded (AvaPerf v1)', mod['v'] == 1 and mod['api'], mod)
        ok('render metrics + thumb cache + dirty tracker wired', mod['metrics'] and mod['thumbStats'] and mod['dirty'], mod)

        prof = await page.evaluate("() => ({ profile: window.__perfProfile, htmlClass: document.documentElement.className })")
        pr = prof['profile'] or {}
        ok('device profile computed and applied to html class', pr.get('tier') in ('low', 'mid', 'high') and ('perf-tier-' + pr.get('tier', '')) in prof['htmlClass'] and pr.get('thumbBudgetMs') in (3, 7, 10), prof)
        ok('thumb cache limits reflect profile', pr.get('thumbMaxEntries') in (24, 60, 120) and pr.get('thumbMaxPixels') in (1200000, 4000000, 8000000), pr)

        # Render metrics record actual render() calls.
        rend = await page.evaluate("""() => {
          window.__perfReset();
          render();
          render(1);
          const s = window.__perfMetrics.stats();
          return s;
        }""")
        ok('render() records timing metrics', rend['renders'] >= 2 and rend['avgRenderMs'] >= 0 and rend['p95RenderMs'] >= 0, rend)

        # Thumbnail snapshot cache: first manual paint misses+puts, second hits; markThumb invalidates.
        thumb = await page.evaluate("""async () => {
          if (!frames.length) return { error: 'no frames' };
          window.__thumbCacheResetStats();
          window.__thumbCacheInvalidate(0);
          window.thumb(0);
          const first = window.__thumbCacheStats();
          window.thumb(0);
          const second = window.__thumbCacheStats();
          window.__thumbCacheResetStats();
          window.markThumb(0);
          await new Promise(r => setTimeout(r, 120));
          const third = window.__thumbCacheStats();
          return { first, second, third, frames: frames.length };
        }""")
        ok('thumbnail compose populates snapshot cache (miss/put)', thumb.get('frames', 0) >= 1 and thumb['first']['size'] >= 1 and thumb['first']['puts'] >= 1 and thumb['first']['misses'] >= 1, thumb)
        ok('second thumbnail draw is a cache hit (no recompose)', thumb['second']['hits'] >= 1 and thumb['second']['puts'] == thumb['first']['puts'], thumb)
        ok('markThumb invalidates only that frame cache entry', thumb['third']['invalidations'] >= 1 and thumb['third']['misses'] >= 1, thumb)

        # Dirty tracker exposed and behaves in browser.
        dirty = await page.evaluate("""() => {
          const d = window.__perfDirty;
          d.consume();
          const before = d.stats();
          d.mark({ x: 5, y: 5, w: 10, h: 10 });
          d.mark({ x: 10, y: 10, w: 10, h: 10 });
          const rects = d.consume();
          return { before, rects, after: d.stats() };
        }""")
        ok('dirty tracker marks/coalesces rects inside app', len(dirty['rects']) == 1 and dirty['rects'][0] == {'x': 5, 'y': 5, 'w': 15, 'h': 15}, dirty)

        # Perf report and benchmark helper.
        report = await page.evaluate("() => { render(); window.thumb(0); return window.__perfReport(); }")
        ok('__perfReport includes profile/metrics/thumbCache/dirty', 'profile' in report and 'metrics' in report and 'thumbCache' in report and 'dirty' in report and report['metrics']['renders'] >= 1, report)
        bench = await page.evaluate("() => window.__perfBenchmarkRender(3)")
        ok('__perfBenchmarkRender returns timing stats', bench['iterations'] == 3 and bench['totalMs'] >= 0 and bench['avgMs'] >= 0 and bench['p95Ms'] >= 0, bench)

        # Existing render behavior still draws the frame.
        px = await page.evaluate("""() => {
          render();
          const c = document.getElementById('cv');
          const d = c.getContext('2d').getImageData(Math.floor(c.width/2), Math.floor(c.height/2), 1, 1).data;
          return [d[0], d[1], d[2], d[3]];
        }""")
        ok('stage render still paints canvas pixels', px[3] > 0, px)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0, bad[:3])

        # Mobile / touch profile in a narrow touch viewport.
        mctx = await browser.new_context(viewport={'width': 412, 'height': 915}, has_touch=True, is_mobile=True)
        mpage = await mctx.new_page()
        merrs = []
        mpage.on('pageerror', lambda e: merrs.append(str(e)))
        await mpage.goto(INDEX, wait_until='load')
        await mpage.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await mpage.wait_for_timeout(500)
        mprof = await mpage.evaluate("() => ({ p: window.__perfProfile, cls: document.documentElement.className })")
        mp = mprof['p'] or {}
        ok('mobile/touch profile marks compact + coarse pointer', mp.get('compact') is True and mp.get('touch') is True and 'perf-compact' in mprof['cls'] and 'perf-touch' in mprof['cls'], mprof)
        mb = [e for e in merrs if not any(x in e for x in ignore)]
        ok('no page errors on mobile profile', len(mb) == 0, mb[:3])
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())