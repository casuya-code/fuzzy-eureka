"""Playwright smoke: Queue 54 Large-project memory handling.

Verifies memory guard module load, profile budget, live project estimation/report,
byte-budget audio decode cache, lazy decoder + byte cache APIs, benchmark targets,
safe cache trim, and no page errors.
"""
import asyncio, base64, os, struct
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'


def ok(name, cond, detail=''):
    print(('PASS' if cond else 'FAIL') + ': ' + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond:
        raise SystemExit(1)


def build_wav_b64():
    sr = 8000
    n = sr // 5
    samples = b''.join(struct.pack('<h', 5000 if (i // 10) % 2 else -5000) for i in range(n))
    hdr = (b'RIFF' + struct.pack('<I', 36 + len(samples)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, sr, sr * 2, 2, 16) +
           b'data' + struct.pack('<I', len(samples)))
    return 'data:audio/wav;base64,' + base64.b64encode(hdr + samples).decode('ascii')


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, headless=True)
        context = await browser.new_context(viewport={'width': 1400, 'height': 900})
        page = await context.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(INDEX, wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(700)

        mod = await page.evaluate("""() => ({
          v: window.AvaMemoryGuard && window.AvaMemoryGuard.VERSION,
          api: !!window.AvaMemoryGuard && ['estimateProjectMemory','budgetForProfile','planMemoryActions','evaluateBenchmarkTargets','createByteCache','createLazyDecoder'].every(k => typeof window.AvaMemoryGuard[k] === 'function'),
          budget: !!window.__memoryBudget,
          reportFn: typeof window.__memoryReport === 'function',
          estFn: typeof window.__memoryEstimate === 'function',
          applyFn: typeof window.__memoryGuardApply === 'function',
          audioStats: typeof window.__audioDecodeCacheStats === 'function',
          thumbInvalidateAll: typeof window.__thumbCacheInvalidateAll === 'function'
        })""")
        ok('memory guard module loaded (AvaMemoryGuard v1)', mod['v'] == 1 and mod['api'], mod)
        ok('budget + report + apply + audio cache + thumb invalidate hooks wired', all([mod['budget'], mod['reportFn'], mod['estFn'], mod['applyFn'], mod['audioStats'], mod['thumbInvalidateAll']]), mod)

        budget = await page.evaluate("() => window.__memoryBudget")
        ok('profile memory budget computed', budget['projectMB'] in (150, 300, 400, 600) and budget['audioDecodeMB'] in (24, 48, 64, 96) and budget['projectBytes'] == budget['projectMB'] * 1024 * 1024 and budget['audioCacheEntries'] in (24, 48, 64, 96), budget)

        # Live project memory estimate + report.
        report = await page.evaluate("() => { window.thumb(0); return window.__memoryReport(); }")
        est = report.get('estimate') or {}
        buckets = est.get('buckets', {})
        ok('estimate buckets populated (canvases) and formatted', est.get('totalBytes', 0) > 10000 and buckets.get('canvases', 0) > 0 and 'usagePct' in est, est)
        ok('memory report has budget/plan/profile/thumbCache/audioDecodeCache', all(k in report for k in ('budget', 'plan', 'profile', 'thumbCache', 'audioDecodeCache')) and isinstance(report['plan'].get('actions'), list), {k: report.get(k) for k in ('plan', 'profile')})

        # Synthetic estimate + plans + benchmark targets in browser.
        syn = await page.evaluate("""() => {
          const M = window.AvaMemoryGuard;
          const fake = (w,h) => ({ width: w, height: h, getContext(){ return {}; } });
          const shared = fake(20,10);
          const proj = { frames: [{ c: [shared, fake(10,10)] }, { c: [shared] }], auD: 'data:audio/wav;base64,' + 'A'.repeat(400), img: 'data:image/png;base64,' + 'A'.repeat(400) };
          const est = M.estimateProjectMemory(proj);
          const budget = M.budgetForProfile({ tier: 'mid' }, {});
          const heavy = { totalBytes: 500*1024*1024, buckets: { canvases: 200*1024*1024, imageDataUrls: 180*1024*1024, audio: 90*1024*1024, fonts: 3*1024*1024 } };
          const plan = M.planMemoryActions(heavy, budget);
          const t = M.evaluateBenchmarkTargets({ renderAvgMs: 10, renderP95Ms: 20, thumbHitRate: 0.9, openMs: 1000, projectMB: 200 });
          return { canvases: est.buckets.canvases, audio: est.buckets.audio, img: est.buckets.imageDataUrls, planIds: plan.actions.map(a => a.id), over: plan.overBudget, tPass: t.pass, tChecks: t.checks.length };
        }""")
        # shared 20x10 canvas counted once (800) + distinct 10x10 canvas (400) = 1200
        ok('synthetic project estimate buckets correct', syn['canvases'] == 1200 and syn['audio'] == 300 and syn['img'] == 300, syn)
        ok('over-budget plan returns actions + benchmark targets pass', syn['over'] and 'split-project' in syn['planIds'] and 'release-caches' in syn['planIds'] and syn['tPass'] and syn['tChecks'] == 5, syn)

        # Byte-budget audio decode cache: same WAV twice => one decode set + hit, bounded by budget.
        wav = build_wav_b64()
        audio = await page.evaluate("""async (uri) => {
          if (typeof decBufCached !== 'function') return { error: 'decBufCached missing' };
          window.__audioDecodeCacheClear && window.__audioDecodeCacheClear();
          const b1 = await decBufCached(uri);
          const s1 = window.__audioDecodeCacheStats();
          const b2 = await decBufCached(uri);
          const s2 = window.__audioDecodeCacheStats();
          return { ok: !!(b1 && b2), dur: b1 ? b1.duration : 0, s1, s2 };
        }""", wav)
        ok('audio decode cache stores decoded buffer within byte budget', audio.get('ok') and audio['s1']['size'] == 1 and audio['s1']['sets'] == 1 and audio['s1']['totalBytes'] > 0 and audio['s1']['maxBytes'] == budget['audioDecodeBytes'], audio)
        ok('second audio decode is a cache hit (no re-decode entry)', audio['s2']['hits'] >= 1 and audio['s2']['sets'] == audio['s1']['sets'], audio)
        ok('audio decode cache duration reflects WAV', 0.15 < audio.get('dur', 0) < 0.25, audio.get('dur'))

        # Lazy decoder dedupe in browser + byte cache eviction.
        lazy = await page.evaluate("""async () => {
          const M = window.AvaMemoryGuard;
          const cache = M.createByteCache({ maxBytes: 100, maxEntries: 2, costOf: v => v.size });
          let calls = 0;
          const dec = M.createLazyDecoder({ cache, decode: async (key) => { calls++; await new Promise(r => setTimeout(r, 10)); return { key, size: 40 }; } });
          const [a, b] = await Promise.all([dec.get('x'), dec.get('x')]);
          await dec.get('x');
          const st = dec.stats();
          cache.set('big', { key: 'big', size: 500 });
          return { calls, same: a.key === b.key, decodes: st.decodes, joins: st.joins, hits: st.cacheHits, cacheSize: cache.size(), hasBig: cache.has('big') };
        }""")
        ok('lazy decoder dedupes in-flight + caches + byte cache rejects oversized', lazy['calls'] == 1 and lazy['same'] and lazy['decodes'] == 1 and lazy['joins'] == 1 and lazy['hits'] == 1 and not lazy['hasBig'], lazy)

        # Safe trim via memory guard apply clears thumbnail cache + trims audio decode cache.
        trim = await page.evaluate("""() => {
          window.thumb(0);
          const beforeThumb = window.__thumbCacheStats();
          const out = window.__memoryGuardApply({ force: true });
          const afterThumb = window.__thumbCacheStats();
          const afterAudio = window.__audioDecodeCacheStats();
          return { out: { actions: out.actions, trimmed: out.trimmed }, beforeThumb: { size: beforeThumb.size, allInv: beforeThumb.allInvalidations }, afterThumb: { size: afterThumb.size, allInv: afterThumb.allInvalidations }, afterAudio: { size: afterAudio.size } };
        }""")
        ok('memoryGuardApply force clears thumbnail cache and trims audio cache', trim['out']['trimmed']['thumbCache'] and trim['out']['trimmed']['audioDecodeCache'] and trim['afterThumb']['size'] == 0 and trim['afterThumb']['allInv'] > trim['beforeThumb']['allInv'] and trim['afterAudio']['size'] <= 1, trim)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0, bad[:3])
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())