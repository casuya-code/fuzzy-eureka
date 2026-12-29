import json
import os
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = os.environ.get('FLIPBOOK_URL', 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/'))
PROJ = os.path.join(ROOT, '3-view-club.flipbook.json')

p = sync_playwright().start()
b = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
page = b.new_context(viewport={'width': 1400, 'height': 900}).new_page()
page.goto(HTML, wait_until='load', timeout=30000)
page.wait_for_timeout(500)

timing = page.evaluate("""() => {
  const t = performance.getEntriesByType('navigation')[0] || {};
  const res = performance.getEntriesByType('resource').map(r => ({
    name: r.name.split('/').pop(), ms: Math.round(r.duration), size: r.transferSize
  }));
  const fcp = performance.getEntriesByName('first-contentful-paint')[0];
  return {
    firstPaint: fcp ? Math.round(fcp.startTime) : null,
    domContentLoaded: Math.round(t.domContentLoadedEventEnd - t.startTime),
    load: Math.round(t.loadEventEnd - t.startTime),
    cssInHead: !!document.head.querySelector('link[rel=stylesheet]'),
    muxerPreloaded: res.some(r => r.name.includes('vendor-mp4muxer')),
    aiPreloaded: res.some(r => r.name.includes('ai-assistant')),
    perf: window.__perfReport ? window.__perfReport() : null,
    resources: res
  };
}""")
print('PAGE', json.dumps(timing, ensure_ascii=True))

import time
t0 = time.perf_counter()
page.set_input_files('#pif', PROJ)
page.wait_for_function("() => document.getElementById('info')?.textContent === 'Project opened'", timeout=60000)
open_ms = (time.perf_counter() - t0) * 1000
print('OPEN_MS', round(open_ms))

state = page.evaluate("""() => ({
  idb: typeof indexedDB !== 'undefined',
  fxDecoded: FX.filter(c => !!c.b).length,
  audioSrc: !!document.querySelector('audio'),
  storageEstimate: navigator.storage && navigator.storage.estimate ? 'yes' : 'no'
})""")
print('STATE', json.dumps(state))
b.close()
p.stop()
