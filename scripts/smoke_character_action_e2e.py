"""End-to-end Playwright workflow: symbol character action.

Builds a six-pose action (anticipation -> breakdown -> contact -> impact hold ->
recovery -> settle) on a reusable symbol character, adds stretch/squash and a
smear follow-through, edits the impact hold, marks beats, adds an audio cue,
saves the project through the Project menu, reopens the downloaded JSON, runs
export preflight and exports an animated GIF through the Export menu.
"""
import base64
import json
import math
import os
import struct
import tempfile
import zlib
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
checks = []


def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))


def png_data_uri(r, g, b, w=16, h=16):
    raw = b''.join(b'\x00' + bytes([r, g, b, 255]) * w for _ in range(h))

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    png = (b'\x89PNG\r\n\x1a\n'
           + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
           + chunk(b'IDAT', zlib.compress(raw))
           + chunk(b'IEND', b''))
    return 'data:image/png;base64,' + base64.b64encode(png).decode('ascii')


def wav_bytes(seconds=0.25, rate=22050, freq=440):
    n = int(seconds * rate)
    data = b''.join(struct.pack('<h', int(12000 * math.sin(2 * math.pi * freq * i / rate))) for i in range(n))
    header = (b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt '
              + struct.pack('<IHHIIHH', 16, 1, 1, rate, rate * 2, 2, 16)
              + b'data' + struct.pack('<I', len(data)))
    return header + data


def build_fixture():
    hero = png_data_uri(230, 70, 70)
    alt = png_data_uri(70, 120, 230)
    return {
        'v': 3, 'format': 'flipbook', 'tlv': 1, 'w': 320, 'h': 240, 'si': 0,
        'poses': [], 'props': [], 'flashes': [],
        'scenes': [{
            'n': 'ActionScene', 'bg': '#f4efe4', 'fps': 12,
            'LM': [
                {'n': 'Ink', 'v': True, 'o': 1, 'type': 'raster', 'blend': 'source-over'},
                {'n': 'Hero', 'v': True, 'o': 1, 'type': 'symbol', 'symId': 'symHero',
                 'symX': 160, 'symY': 132, 'symZ': 1, 'symSY': 1, 'symProp': True,
                 'symA': 0, 'symRate': 1, 'symOff': 0, 'symOp': 1, 'symLoop': 'loop',
                 'symBlend': 'source-over', 'blend': 'source-over'}
            ],
            'frames': [
                {'h': 1, 'c': ['', '', ''], 'rig': {}, 'v': {}}
                for _ in range(6)
            ],
            'layerTimeline': {}, 'cam': [], 'cameraTimeline': [], 'fx': [], 'flashes': [], 'caps': [],
            'tk': {},
            'up': {'symbols': [
                {'id': 'symHero', 'n': 'Hero Cycle', 'type': 'graphic',
                 'frames': [hero, alt],
                 'srcFrames': [
                     {'h': 1, 'c': [hero], 'rig': {}, 'v': {}},
                     {'h': 1, 'c': [alt], 'rig': {}, 'v': {}}
                 ],
                 'srcLM': [{'n': 'Art', 'v': 1, 'o': 1, 'type': 'raster', 'blend': 'source-over'}]}
            ]},
            'mouth': [None, None, None, None], 'ref': None,
            'au': '', 'auD': '', 'au2': '', 'au2D': '', 'au3': '', 'au3D': ''
        }]
    }


def open_panel(page, phase, card):
    page.click('.phase-tabs button[data-phase="%s"]' % phase)
    page.evaluate("""(card) => {
      const d = document.querySelector('details.card[data-card="' + card + '"]');
      if (d && !d.open) d.open = true;
    }""", card)
    page.wait_for_timeout(40)


def ensure_timeline_visible(page):
    if not page.evaluate("() => document.getElementById('app').classList.contains('tl-expanded')"):
        page.click('#tlExpandBtn')
        page.wait_for_timeout(120)


def mark_beat(page, frame, button, hold=None):
    page.evaluate("(i) => window.__setFrameRangeSel(i, i)", frame)
    if hold is not None:
        page.fill('#fwHoldN', str(hold))
    page.click(button)
    page.wait_for_timeout(30)


p = sync_playwright().start()
browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
context = browser.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
page = context.new_page()
page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
page.goto(HTML, wait_until='load')
page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)

fx = build_fixture()
page.set_input_files('#pif', {'name': 'action-e2e.flipbook.json', 'mimeType': 'application/json', 'buffer': json.dumps(fx).encode('utf-8')})
page.wait_for_function("() => document.getElementById('info').textContent === 'Project opened'", timeout=15000)
page.wait_for_function("() => document.querySelectorAll('#tl .fr').length === 6", timeout=5000)
ensure_timeline_visible(page)

# 1. Symbol character is live on its layer and renders into the frame.
open_panel(page, 'phase-assets', 'symbols')
page.evaluate("() => { cur.l = 1; cur.f = 0; sync(); }")
hero_state = page.evaluate("""() => {
  const m = LM[1];
  return { type: m.type, symId: m.symId, hasSym: !!(symFind && symFind(m.symId)),
           symX: m.symX, symY: m.symY, symZ: m.symZ, prop: m.symProp };
}""")
ok('symbol character instance is linked to its reusable cycle',
   hero_state['type'] == 'symbol' and hero_state['symId'] == 'symHero' and hero_state['hasSym']
   and abs(hero_state['symZ'] - 1) < 1e-6 and hero_state['prop'] is True, hero_state)

# 2. Beat labels across anticipation -> breakdown -> contact -> impact hold -> recovery.
mark_beat(page, 0, '#fwBeatAnt')
mark_beat(page, 1, '#fwBeatBreak')
mark_beat(page, 2, '#fwBeatContact')
mark_beat(page, 3, '#fwBeatHold', hold=4)
mark_beat(page, 4, '#fwBeatRec')
action = page.evaluate("""() => ({
  beats: frames.map(f => f.beat || ''),
  labels: frames.map(f => f.label || ''),
  holds: frames.map(f => f.h),
  cls: [...document.querySelectorAll('#tl .fr')].map(d => d.className),
  info: document.getElementById('fwExposureInfo').textContent
})""")
ok('action beats marked in sequence',
   action['beats'] == ['anticipation', 'breakdown', 'contact', 'impactHold', 'recovery', ''],
   action)
ok('impact hold beat sets hold exposure', action['holds'] == [1, 1, 1, 4, 1, 1], action['holds'])
ok('timeline shows held and beat-decorated cards',
   'held' in action['cls'][3] and 'hasbeat' in action['cls'][0] and 'Anticipation' in action['info'], action)

# 3. Hold edit is undoable / redoable without losing beat metadata.
page.click('#undo')
rec_undo = page.evaluate("() => frames[4].beat || ''")
ok('undo reverts recovery beat mark', rec_undo == '', rec_undo)
page.click('#undo')
hold_undo = page.evaluate("() => ({ holds: frames.map(f => f.h), beat3: frames[3].beat || '' })")
ok('undo reverts hold edit while keeping impact beat',
   hold_undo['holds'] == [1, 1, 1, 1, 1, 1] and hold_undo['beat3'] == 'impactHold', hold_undo)
page.click('#undo')
beat_undo = page.evaluate("() => frames[3].beat || ''")
ok('undo reverts impact beat mark', beat_undo == '', beat_undo)
page.click('#redo')
page.click('#redo')
page.click('#redo')
hold_redo = page.evaluate("() => ({ holds: frames.map(f => f.h), beat3: frames[3].beat || '', beat4: frames[4].beat || '' })")
ok('redo restores impact beat, hold exposure and recovery beat',
   hold_redo['holds'] == [1, 1, 1, 4, 1, 1] and hold_redo['beat3'] == 'impactHold' and hold_redo['beat4'] == 'recovery', hold_redo)

# 4. Stretch/squash keyed on the symbol layer, smear follow-through frame at contact.
open_panel(page, 'phase-fx', 'finishing')
page.evaluate("() => { cur.l = 1; cur.f = 0; sync(); }")
page.click('#fwQuickStretch')
page.evaluate("() => { cur.l = 1; cur.f = 3; sync(); }")
page.click('#fwQuickReset')
page.click('#fwQuickSquash')
page.evaluate("() => { cur.l = 1; cur.f = 2; sync(); }")
page.click('#fwQuickSmear')
page.wait_for_timeout(60)
# The smear frame duplicates the contact drawing; clear the copied contact beat so only the source pose keeps it.
page.evaluate("() => window.__setFrameRangeSel(3, 3)")
page.click('#fwBeatClear')
after_smear = page.evaluate("""() => {
  const tr = (SC[si].layerTimeline || {})['1'] || {};
  const keys = (tr.keyframes || []).map(k => ({ f: +k.f, sx: k.props && k.props.scaleX, sy: k.props && k.props.scaleY }));
  return { n: frames.length, beats: frames.map(f => f.beat || ''), holds: frames.map(f => f.h), keys };
}""")
k0 = next((k for k in after_smear['keys'] if k['f'] == 0), None)
k3 = next((k for k in after_smear['keys'] if k['f'] == 3), None)
ok('stretch keys tall pose on anticipation frame',
   k0 is not None and k0['sy'] > 1.1 and k0['sx'] < 1.0, k0)
ok('squash keys wide pose on impact frame',
   k3 is not None and k3['sx'] > 1.1 and k3['sy'] < 1.0, k3)
ok('smear inserts a follow-through frame between contact and impact hold',
   after_smear['n'] == 7 and after_smear['beats'] == ['anticipation', 'breakdown', 'contact', '', 'impactHold', 'recovery', '']
   and after_smear['holds'] == [1, 1, 1, 1, 4, 1, 1], after_smear)
impact_idx = after_smear['beats'].index('impactHold')

# 5. Audio cue placed on the contact frame and drawn on the waveform.
page.evaluate("() => { cur.f = 2; cur.l = 1; sync(); }")
page.set_input_files('#fxf', {'name': 'contact-whoosh.wav', 'mimeType': 'audio/wav', 'buffer': wav_bytes()})
page.wait_for_function("() => (SC[si].fx || []).length === 1", timeout=10000)
cue = page.evaluate("() => { const c = SC[si].fx[0]; return { n: c.n, f: c.f, dur: c.dur, hasData: !!(c.d && c.d.length > 100) }; }")
ok('audio cue added at contact frame with decoded duration',
   cue['n'] == 'contact-whoosh.wav' and cue['f'] == 2 and cue['dur'] > 0.05 and cue['hasData'], cue)
page.evaluate("() => drawWave()")
page.wait_for_timeout(60)
wave = page.evaluate("""() => {
  const c = document.getElementById('wave');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let red = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] < 160 && d[i + 3] > 0) red++;
  return { painted: d.some((v, i) => i % 4 === 3 && v > 0), cuePixels: red };
}""")
ok('waveform paints audio cue rectangle', wave['painted'] and wave['cuePixels'] > 4, wave)

# 6. Save via Project menu, reload the page, reopen the downloaded project JSON.
page.click('[data-menu="projectMenu"]')
page.wait_for_selector('#psv', state='visible', timeout=5000)
with page.expect_download(timeout=20000) as dl_info:
    page.click('#psv')
download = dl_info.value
tmp_dir = tempfile.mkdtemp(prefix='flipbook-e2e-')
saved_path = os.path.join(tmp_dir, download.suggested_filename)
download.save_as(saved_path)
page.wait_for_function("() => document.getElementById('info').textContent === 'Project saved'", timeout=15000)
saved_json = json.load(open(saved_path, encoding='utf-8'))
ok('saved project JSON contains 7 frames and action metadata',
   len(saved_json['scenes'][0]['frames']) == 7
   and [f.get('beat', '') for f in saved_json['scenes'][0]['frames']] == ['anticipation', 'breakdown', 'contact', '', 'impactHold', 'recovery', '']
   and [f.get('h', 1) for f in saved_json['scenes'][0]['frames']] == [1, 1, 1, 1, 4, 1, 1], saved_path)

page.reload(wait_until='load')
page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)
page.set_input_files('#pif', saved_path)
page.wait_for_function("() => document.getElementById('info').textContent === 'Project opened'", timeout=15000)
page.wait_for_function("() => document.querySelectorAll('#tl .fr').length === 7", timeout=5000)
ensure_timeline_visible(page)
reopened = page.evaluate("""() => {
  const tr = (SC[si].layerTimeline || {})['1'] || {};
  const keys = (tr.keyframes || []).map(k => +k.f);
  const c = (SC[si].fx || [])[0] || {};
  return {
    beats: frames.map(f => f.beat || ''),
    holds: frames.map(f => f.h),
    keys,
    symId: LM[1].symId,
    hasSym: !!(typeof symFind === 'function' && symFind(LM[1].symId)),
    fxN: (SC[si].fx || []).length,
    fxName: c.n, fxFrame: c.f, fxDur: c.dur, fxData: !!(c.d && c.d.length > 100)
  };
}""")
ok('reopened project keeps action beats and hold timing',
   reopened['beats'] == ['anticipation', 'breakdown', 'contact', '', 'impactHold', 'recovery', '']
   and reopened['holds'] == [1, 1, 1, 1, 4, 1, 1], reopened)
ok('reopened project keeps symbol link and deformation keys',
   reopened['symId'] == 'symHero' and reopened['hasSym'] and 0 in reopened['keys'] and 3 in reopened['keys'], reopened)
ok('reopened project keeps audio cue timing and payload',
   reopened['fxN'] == 1 and reopened['fxName'] == 'contact-whoosh.wav' and reopened['fxFrame'] == 2
   and reopened['fxDur'] > 0.05 and reopened['fxData'], reopened)

# 7. Preflight reports the character, beats, hold, smear and audio limitations honestly.
open_panel(page, 'phase-fx', 'finishing')
page.click('#fwPreflightBtn')
page.wait_for_timeout(100)
pre = page.evaluate("""() => {
  const r = window.__fwPreflight();
  return { frames: r.frames, exports: r.exports.length, issues: r.issues,
           text: document.getElementById('fwPreflightOut').innerText };
}""")
issue_text = ' | '.join(i['text'] for i in pre['issues'])
error_issues = [i for i in pre['issues'] if i.get('level') == 'error']
ok('preflight sees all 7 frames and no blocking errors', pre['frames'] == 7 and not error_issues, pre)
ok('preflight reports beat cues, symbol instances and audio limitation',
   'beat cue' in issue_text and 'symbol instance' in issue_text and 'GIF/APNG have no native audio' in issue_text, issue_text)
ok('preflight inline report renders compatibility formats',
   'Project JSON' in pre['text'] and 'Animated GIF' in pre['text'] and 'Format' in pre['text'], pre['text'][:300])

# 8. Export animated GIF through the Export menu using the reloaded project.
page.evaluate("""() => {
  window.__capturedExport = null;
  window.show = (el, msg, opts) => { window.__capturedExport = { msg, n: opts && opts.n, b: opts && opts.b }; };
}""")
page.click('[data-menu="exportMenu"]')
page.wait_for_selector('#exgif', state='visible', timeout=5000)
page.click('#exgif')
page.wait_for_function("() => !!window.__capturedExport", timeout=30000)
gif = page.evaluate("""async () => {
  const cap = window.__capturedExport;
  const bytes = new Uint8Array(await cap.b.arrayBuffer());
  let gce = 0;
  for (let i = 0; i + 2 < bytes.length; i++) if (bytes[i] === 0x21 && bytes[i + 1] === 0xF9 && bytes[i + 2] === 0x04) gce++;
  return { msg: cap.msg, name: cap.n, size: bytes.length,
           head: Array.from(bytes.slice(0, 6)).map(c => String.fromCharCode(c)).join(''), gce };
}""")
ok('GIF export runs from reloaded project with hold-aware frame count',
   gif['head'] == 'GIF89a' and gif['gce'] == 7 and gif['name'].endswith('.gif') and '7 frames' in gif['msg'], gif)

print('ERRORS:', errors)
ok('no page errors', len(errors) == 0, errors)
passed = sum(1 for _, c, _ in checks if c)
print('SUMMARY %d/%d passed' % (passed, len(checks)))
browser.close()
p.stop()
if passed != len(checks):
    raise SystemExit(1)
