"""Regression test: save -> reopen preserves audio/FX, and file:// AI degrades cleanly."""

import base64
import json
import os

from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
PROJECT = os.path.join(ROOT, '3-view-club.flipbook.json')
SAVED = os.path.join(r'C:\Users\Admin\AppData\Local\Temp\opencode', 'roundtrip.flipbook.json')
TK_SAVED = os.path.join(r'C:\Users\Admin\AppData\Local\Temp\opencode', 'roundtrip-tk.flipbook.json')
LEGACY = os.path.join(r'C:\Users\Admin\AppData\Local\Temp\opencode', 'roundtrip-legacy.flipbook.json')

errors = []
p = sync_playwright().start()
browser = p.chromium.launch(
    executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    headless=True,
)
page = browser.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True).new_page()
page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
page.goto(HTML, wait_until='load')
page.wait_for_function("() => !!window.__flipbookBooted", timeout=15000)

page.evaluate("""() => {
  window.__blobs = [];
  const orig = URL.createObjectURL.bind(URL);
  URL.createObjectURL = b => { if (b instanceof Blob) window.__blobs.push(b); return orig(b); };
}""")

page.set_input_files('#pif', PROJECT)
page.wait_for_function("() => document.getElementById('info')?.textContent === 'Project opened'", timeout=30000)
page.click('[data-menu="projectMenu"]')
page.wait_for_selector('#psv', state='visible', timeout=5000)
page.click('#psv')
page.wait_for_function("() => document.getElementById('info')?.textContent === 'Project saved'", timeout=15000)

data = page.evaluate("""async () => {
  const fr = new FileReader();
  fr.readAsDataURL(window.__blobs.find(b => b.type.includes('json')) || window.__blobs.at(-1));
  return await new Promise(r => fr.onload = () => r(fr.result));
}""")
with open(SAVED, 'wb') as fh:
    fh.write(base64.b64decode(data.split(',', 1)[1]))

saved = json.load(open(SAVED, encoding='utf-8'))
scene = saved['scenes'][0]
print('SAVED', json.dumps({
  'fx': len(scene.get('fx', [])),
  'durations': [c.get('dur') for c in scene.get('fx', [])],
  'musicBytes': len(scene.get('au2D', '')),
  'd1': scene.get('d1'), 'd2': scene.get('d2'), 'd3': scene.get('d3'),
  'frames': len(scene['frames']),
}))
assert len(scene.get('fx', [])) == 7
assert all(c.get('dur', 0) > 0 for c in scene['fx'])
assert len(scene.get('au2D', '')) > 1000000

page.set_input_files('#pif', SAVED)
page.wait_for_function("() => document.getElementById('info')?.textContent === 'Project opened'", timeout=30000)
state = page.evaluate("""() => ({
  frames: frames.length,
  fx: FX.length,
  durs: FX.map(c => c.dur),
  musicBytes: (SC[si].au2D || '').length,
  decoded: FX.filter(c => !!c.b).length
})""")
print('REOPENED', json.dumps(state))
assert state['frames'] == 24 and state['fx'] == 7
assert state['musicBytes'] > 1000000 and state['decoded'] == 0

# Transform keyframes must be saved per scene, restored, and not leak into new scenes.
page.evaluate("() => { TK[1] = [{f:0,0:1.25,1:0,2:0,3:1,4:10,5:20}]; }")
packed = json.loads(page.evaluate("() => JSON.stringify(pack())"))
assert packed['scenes'][0]['tk']['1'][0]['4'] == 10
with open(TK_SAVED, 'w', encoding='utf-8') as fh:
    json.dump(packed, fh, separators=(',', ':'))

page.evaluate("() => document.getElementById('info').textContent='Ready'")
page.set_input_files('#pif', TK_SAVED)
page.wait_for_function("() => document.getElementById('info')?.textContent === 'Project opened'", timeout=30000)
restored = page.evaluate("() => ({layers:Object.keys(TK), x:TK[1]?.[0]?.[4]})")
print('KEYFRAMES', json.dumps(restored))
assert restored == {'layers': ['1'], 'x': 10}

page.evaluate("() => document.getElementById('sa').click()")
assert page.evaluate("() => Object.keys(TK).length") == 0
page.click('[data-menu="sceneMenu"]')
page.wait_for_selector('#sc', state='visible', timeout=5000)
page.select_option('#sc', '0')
assert page.evaluate("() => TK[1]?.[0]?.[4]") == 10

# Legacy flat projects must keep their audio, FX and keyframes when opened.
legacy = json.loads(json.dumps(packed))
scene = legacy.pop('scenes')[0]
legacy.update(scene)
with open(LEGACY, 'w', encoding='utf-8') as fh:
    json.dump(legacy, fh, separators=(',', ':'))
page.evaluate("() => document.getElementById('info').textContent='Ready'")
page.set_input_files('#pif', LEGACY)
page.wait_for_function("() => document.getElementById('info')?.textContent === 'Project opened'", timeout=30000)
flat = page.evaluate("""() => ({
  frames: frames.length, fx: FX.length, musicBytes: (SC[si].au2D || '').length,
  key: TK[1]?.[0]?.[4], decoded: FX.filter(c => !!c.b).length
})""")
print('LEGACY', json.dumps(flat))
assert flat['frames'] == 24 and flat['fx'] == 7 and flat['musicBytes'] > 1000000
assert flat['key'] == 10 and flat['decoded'] == 0

# AI must load on demand from file:// and fail with a useful message, not hang.
page.click('#aiBtn')
page.wait_for_function("() => window.__aiAssistantReady === true", timeout=15000)
page.fill('#aiIn', 'hello there')
page.click('#aiSend')
page.wait_for_function(
    "() => document.getElementById('aiLog').textContent.includes('local web server')",
    timeout=10000,
)
print('FILE_AI_OK')
print('ERRORS', json.dumps(errors[:8]))
assert not errors
browser.close()
p.stop()
print('ROUNDTRIP PASSED')
