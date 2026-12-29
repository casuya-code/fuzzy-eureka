"""Playwright smoke: project schema v3 save/open, migrations, plain-language errors."""
import base64
import json
import os
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
checks = []

def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))

p = sync_playwright().start()
browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
page = browser.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True).new_page()
page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
page.goto(HTML, wait_until='load')
page.wait_for_function("() => !!window.__flipbookBooted", timeout=15000)

ok('schema module loaded', page.evaluate("() => window.AvaProjectSchema && window.AvaProjectSchema.VERSION === 3"))

def open_obj(obj, name='fixture.flipbook.json'):
    page.evaluate("() => document.getElementById('info').textContent='Ready'")
    page.set_input_files('#pif', {'name': name, 'mimeType': 'application/json', 'buffer': json.dumps(obj).encode('utf-8')})

def info_text():
    return page.evaluate("() => document.getElementById('info').textContent.trim()")

# pack() and packAsync() both emit v3 with a project library.
packed = page.evaluate("() => { const p = pack(); return {v:p.v, format:p.format, tlv:p.tlv, library:Array.isArray(p.library), scenes:p.scenes.length}; }")
ok('pack emits v3 flipbook', packed['v'] == 3 and packed['format'] == 'flipbook' and packed['tlv'] == 1 and packed['library'], packed)
packed_async = page.evaluate("async () => { const p = await packAsync(); return {v:p.v, format:p.format, library:Array.isArray(p.library)}; }")
ok('packAsync emits v3 flipbook', packed_async['v'] == 3 and packed_async['format'] == 'flipbook' and packed_async['library'], packed_async)

# Save button must keep v3 (previously forced v:1).
page.evaluate("""() => {
  window.__blobs = [];
  const orig = URL.createObjectURL.bind(URL);
  URL.createObjectURL = b => { if (b instanceof Blob) window.__blobs.push(b); return orig(b); };
}""")
page.click('[data-menu="projectMenu"]')
page.wait_for_selector('#psv', state='visible', timeout=5000)
page.click('#psv')
page.wait_for_function("() => document.getElementById('info')?.textContent === 'Project saved'", timeout=15000)
data = page.evaluate("""async () => {
  const b = window.__blobs.filter(x => x.type.includes('json')).at(-1);
  const fr = new FileReader(); fr.readAsDataURL(b);
  return await new Promise(r => fr.onload = () => r(fr.result));
}""")
saved = json.loads(base64.b64decode(data.split(',', 1)[1]))
ok('Save button writes v3 (not v1)', saved.get('v') == 3 and saved.get('format') == 'flipbook', {'v': saved.get('v'), 'format': saved.get('format')})
ok('saved project has library list', isinstance(saved.get('library'), list), type(saved.get('library')).__name__)

# Invalid JSON -> plain-language message.
page.evaluate("() => document.getElementById('info').textContent='Ready'")
page.set_input_files('#pif', {'name': 'broken.flipbook.json', 'mimeType': 'application/json', 'buffer': b'{not json'})
page.wait_for_function("() => document.getElementById('info').textContent.includes('not valid JSON')", timeout=5000)
ok('invalid JSON gets plain-language error', 'not valid JSON' in info_text(), info_text())

# Structurally invalid project -> plain-language schema error, no crash.
bad = {'v': 3, 'format': 'flipbook', 'tlv': 1, 'w': -5, 'h': 100, 'scenes': [{'n': 'Bad', 'LM': [{'n': 'L'}], 'frames': [{'h': 1, 'c': []}]}]}
open_obj(bad, 'bad-size.flipbook.json')
page.wait_for_function("() => document.getElementById('info').textContent.includes('Could not open project')", timeout=5000)
t = info_text()
ok('invalid canvas size shows schema error', 'Could not open project' in t and 'Canvas size is invalid' in t, t)

bad2 = {'v': 3, 'format': 'flipbook', 'tlv': 1, 'w': 100, 'h': 100, 'scenes': []}
open_obj(bad2, 'no-scenes.flipbook.json')
page.wait_for_function("() => document.getElementById('info').textContent.includes('Could not open project')", timeout=5000)
ok('empty scenes shows schema error', 'no scenes' in info_text(), info_text())

# Unrecognized but valid JSON -> plain-language message.
open_obj({'hello': 'world'}, 'random.json')
page.wait_for_function("() => document.getElementById('info').textContent.includes('not a Flipbook project')", timeout=5000)
ok('unrecognized JSON gets plain-language error', 'not a Flipbook project' in info_text(), info_text())

# v2 + tlv1 project with legacy up.syms symbol migrates and opens.
v2 = {
  'v': 2, 'tlv': 1, 'si': 0, 'w': 320, 'h': 240, 'poses': [], 'props': [], 'flashes': [],
  'scenes': [{
    'n': 'Migrated V2', 'LM': [{'n': 'BG'}, {'n': 'Hero'}],
    'frames': [{'h': 2, 'c': ['data:image/png;base64,iVBORw0KGgo=', 'data:image/png;base64,iVBORw0KGgo=']}],
    'up': {'syms': [{'n': 'Walk', 'frames': ['data:image/png;base64,iVBORw0KGgo='], 'srcFrames': [{'h': 1, 'c': []}]}]}
  }]
}
open_obj(v2, 'old-v2.flipbook.json')
page.wait_for_function("() => document.getElementById('info').textContent === 'Project opened'", timeout=15000)
state = page.evaluate("""() => ({
  name: SC[si].n, frames: frames.length, layers: LM.length, fps: SC[si].fps,
  symbols: (SC[si].up.symbols || []).map(s => ({id: s.id, name: s.name, type: s.type, ver: s.ver})),
  symAlias: SC[si].up.syms === SC[si].up.symbols
})""")
ok('v2 project opens with data intact', state['name'] == 'Migrated V2' and state['frames'] == 1 and state['layers'] == 2 and state['fps'] == 12, state)
ok('v2 legacy syms normalized to symbols', len(state['symbols']) == 1 and state['symbols'][0]['id'] and state['symbols'][0]['name'] == 'Walk' and state['symAlias'], state)
p2 = page.evaluate("() => { const p = pack(); return {v:p.v, format:p.format, library:(p.library || []).map(s => s.id)}; }")
ok('migrated project packs back as v3 with library', p2['v'] == 3 and p2['format'] == 'flipbook' and p2['library'] == [state['symbols'][0]['id']], p2)

# Old nested-cycle project with project-level symbols opens.
old = {
  'v': 1, 'w': 320, 'h': 240, 'si': 0,
  'symbols': [{'id': 'clip1', 'name': 'Clip', 'frames': ['data:image/png;base64,iVBORw0KGgo=']}],
  'scenes': [{
    'n': 'Nested Legacy', 'LM': [{'n': 'Inst', 'type': 'symbol', 'symId': 'clip1', 'nest': {'srcFrames': [{'h': 1, 'c': []}]}}],
    'frames': [{'h': 1, 'c': ['data:image/png;base64,iVBORw0KGgo=']}]
  }]
}
open_obj(old, 'nested-legacy.flipbook.json')
page.wait_for_function("() => document.getElementById('info').textContent === 'Project opened'", timeout=15000)
old_state = page.evaluate("""() => ({
  name: SC[si].n, symId: LM[0].symId, nest: !!(LM[0].nest && LM[0].nest.srcFrames),
  symbols: (SC[si].up.symbols || []).map(s => s.id), topSymbols: pack().symbols
})""")
ok('old nested-cycle project keeps nest + symbol id', old_state['name'] == 'Nested Legacy' and old_state['symId'] == 'clip1' and old_state['nest'] and old_state['symbols'] == ['clip1'], old_state)
ok('top-level legacy symbols canonicalized into library', old_state['topSymbols'] is None, old_state['topSymbols'])

# Flat legacy project (frames top-level) still opens.
flat = {
  'w': 256, 'h': 144, 'si': 0, 'LM': [{'n': 'Color'}, {'n': 'Lines'}],
  'frames': [{'h': 1, 'c': ['data:image/png;base64,iVBORw0KGgo=', 'data:image/png;base64,iVBORw0KGgo=']}],
  'tk': {'1': [{'f': 0, '4': 10}]}
}
open_obj(flat, 'flat-legacy.flipbook.json')
page.wait_for_function("() => document.getElementById('info').textContent === 'Project opened'", timeout=15000)
flat_state = page.evaluate("() => ({frames: frames.length, key: TK[1]?.[0]?.[4], v: pack().v})")
ok('flat legacy project opens and migrates', flat_state == {'frames': 1, 'key': 10, 'v': 3}, flat_state)

# v3 optional fields survive prepare and load.
v3 = {
  'v': 3, 'format': 'flipbook', 'tlv': 1, 'si': 0, 'w': 200, 'h': 150,
  'assets': {'images': ['a'], 'audio': [], 'fonts': []},
  'library': [{'id': 'symX', 'name': 'X', 'type': 'graphic', 'ver': 1, 'frames': []}],
  'scenes': [{'n': 'V3', 'LM': [{'n': 'L'}], 'frames': [{'h': 1, 'c': ['data:image/png;base64,iVBORw0KGgo=']}], 'up': {'symbols': []}}]
}
open_obj(v3, 'v3.flipbook.json')
page.wait_for_function("() => document.getElementById('info').textContent === 'Project opened'", timeout=15000)
v3_state = page.evaluate("() => ({symbols: (SC[si].up.symbols || []).map(s => s.id)})")
ok('v3 library seeds scene symbols', v3_state['symbols'] == ['symX'], v3_state)

ok('no page errors', not errors, errors[:5])
browser.close()
p.stop()
failed = [c for c in checks if not c[1]]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
assert not failed, failed
print('SCHEMA SMOKE PASSED')
