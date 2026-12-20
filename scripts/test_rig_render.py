"""Regression test: rendering stretched rig poses must not mutate saved frames."""

import json
import os

from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
PROJECT = os.path.join(ROOT, '3-view-club.flipbook.json')

p = sync_playwright().start()
browser = p.chromium.launch(
    executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    headless=True,
)
page = browser.new_context(viewport={'width': 1400, 'height': 900}).new_page()
errors = []
page.on('pageerror', lambda e: errors.append(str(e)))
page.goto(HTML, wait_until='load')
page.wait_for_function("() => !!window.__flipbookBooted", timeout=15000)
page.set_input_files('#pif', PROJECT)
page.wait_for_function("() => document.getElementById('info')?.textContent === 'Project opened'", timeout=30000)

info = page.evaluate("""() => {
  const stretched = frames.flatMap(f => Object.values(f.rig || {}))
    .filter(p => (p.stretch ?? 1) !== 1).length;
  return {frames: frames.length, stretched};
}""")
print('RIG', json.dumps(info))
assert info['stretched'] > 0, 'test project should contain stretched poses'

before = page.evaluate("() => JSON.stringify(frames.map(f => f.rig || null))")
page.evaluate("""() => { render(1); render(1); }""")
snap_a = page.evaluate("() => cv.toDataURL()")
page.evaluate("""() => { for (let i = 0; i < 20; i++) render(1); }""")
snap_b = page.evaluate("() => cv.toDataURL()")
after = page.evaluate("() => JSON.stringify(frames.map(f => f.rig || null))")

print('POSES_STABLE', before == after, 'PIXELS_STABLE', snap_a == snap_b)
print('ERRORS', json.dumps(errors))
assert before == after, 'rendering mutated saved rig joints'
assert snap_a == snap_b, 'repeated renders produced different pixels'
assert not errors
browser.close()
p.stop()
print('RIG RENDER PASSED')
