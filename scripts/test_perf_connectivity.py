"""Smoke-test the loading/connectivity optimizations in a real browser."""

import json
import os
import time

from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = os.environ.get(
    'FLIPBOOK_URL', 'http://127.0.0.1:8123/index.html'
)
PROJECT = os.path.join(ROOT, '3-view-club.flipbook.json')

errors = []


def main():
    p = sync_playwright().start()
    browser = p.chromium.launch(
        executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
        headless=True,
    )
    context = browser.new_context(viewport={'width': 1400, 'height': 900})
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.on('console', lambda m: errors.append(
        'console ' + (m.location.get('url') or '') + ': ' + m.text
    ) if m.type == 'error' else None)
    page.on('dialog', lambda d: d.dismiss())

    started = time.perf_counter()
    page.goto(HTML, wait_until='load', timeout=30000)
    page.wait_for_function("() => document.getElementById('info')?.textContent.includes('Frame 1/1')", timeout=15000)
    boot_ms = (time.perf_counter() - started) * 1000

    boot = page.evaluate("""() => {
      const res = performance.getEntriesByType('resource');
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      return {
        firstPaint: fcp ? Math.round(fcp.startTime) : null,
        cssInHead: !!document.head.querySelector('link[rel=stylesheet]'),
        muxerPreloaded: res.some(r => r.name.includes('vendor-mp4muxer')),
        aiPreloaded: res.some(r => r.name.includes('ai-assistant')),
        deferScripts: [...document.scripts].filter(s => s.src).every(s => s.defer),
        ready: !!window.__flipbookBooted
      };
    }""")
    print('BOOT_MS', round(boot_ms))
    print('BOOT', json.dumps(boot))
    assert boot['cssInHead'], 'stylesheet must be discovered in head'
    assert not boot['muxerPreloaded'], 'MP4 muxer must not load on page load'
    assert not boot['aiPreloaded'], 'AI module must be lazy-loaded'
    assert boot['deferScripts'], 'all scripts should be deferred'
    assert boot['ready'], 'app boot flag missing'

    t0 = time.perf_counter()
    page.set_input_files('#pif', PROJECT)
    page.wait_for_function("() => document.getElementById('info')?.textContent === 'Project opened'", timeout=30000)
    open_ms = (time.perf_counter() - t0) * 1000
    state = page.evaluate("""() => ({
      frames: frames.length,
      fps: +document.getElementById('fps').value,
      fx: FX.length,
      decoded: FX.filter(c => !!c.b).length,
      stamps: document.getElementById('uiprops').children.length,
      musicBytes: (SC[si].au2D || '').length
    })""")
    print('OPEN_MS', round(open_ms))
    print('PROJECT', json.dumps(state))
    assert state['frames'] == 24 and state['fps'] == 24
    assert state['fx'] == 7 and state['decoded'] == 0
    assert state['stamps'] == 53 and state['musicBytes'] > 1000000

    # Playback decodes SFX on demand, not during open.
    page.click('#pl')
    page.wait_for_timeout(900)
    playing = page.evaluate("() => ({playing, decoded: FX.filter(c => !!c.b).length})")
    print('PLAY', json.dumps(playing))
    assert playing['playing'] is True and playing['decoded'] == 7
    page.click('#pl')

    # The app's own export still works with the lazily loaded muxer.
    page.evaluate("""() => {
      window.__blobs = [];
      const orig = URL.createObjectURL.bind(URL);
      URL.createObjectURL = b => { if (b instanceof Blob) window.__blobs.push(b); return orig(b); };
    }""")
    page.click('[data-menu="sceneMenu"]')
    page.wait_for_selector('#ef', state='visible', timeout=5000)
    t0 = time.perf_counter()
    page.click('#ef')
    page.wait_for_function(
        "() => document.getElementById('mb').textContent.includes('Exported at full speed')",
        timeout=60000,
    )
    export_ms = (time.perf_counter() - t0) * 1000
    blob_size = page.evaluate("() => window.__blobs.at(-1)?.size || 0")
    print('EXPORT_MS', round(export_ms), 'BLOB_BYTES', blob_size)
    assert blob_size > 10000
    muxer_loaded = page.evaluate("() => !!window.Mp4Muxer")
    assert muxer_loaded
    page.evaluate("() => { document.getElementById('modal').style.display='none'; document.getElementById('mb').innerHTML=''; }")

    # A missing /api/chat (static server) must fall back fast, not retry/hang.
    page.click('#aiBtn')
    page.wait_for_function("() => window.__aiAssistantReady === true", timeout=15000)
    assert page.evaluate("() => typeof window.generateDirectorPlan === 'function'")
    page.fill('#aiIn', 'hello there')
    t0 = time.perf_counter()
    page.click('#aiSend')
    page.wait_for_function(
        "() => document.getElementById('aiLog').textContent.includes('Online AI unavailable')",
        timeout=10000,
    )
    ai_ms = (time.perf_counter() - t0) * 1000
    print('AI_FALLBACK_MS', round(ai_ms))
    assert ai_ms < 5000

    # Offline mode is detected before any fetch is attempted.
    context.set_offline(True)
    page.fill('#aiIn', 'hello again')
    t0 = time.perf_counter()
    page.click('#aiSend')
    page.wait_for_function(
        "() => document.getElementById('aiLog').textContent.includes('You are offline')",
        timeout=5000,
    )
    offline_ms = (time.perf_counter() - t0) * 1000
    print('OFFLINE_FALLBACK_MS', round(offline_ms))
    assert offline_ms < 2000
    context.set_offline(False)

    real_errors = [
        e for e in errors
        if 'favicon.ico' not in e and '/api/chat' not in e
    ]
    print('ERRORS', json.dumps(real_errors[:8], ensure_ascii=True))
    assert not real_errors, 'browser reported errors'

    browser.close()
    p.stop()
    print('ALL CHECKS PASSED')


if __name__ == '__main__':
    main()
