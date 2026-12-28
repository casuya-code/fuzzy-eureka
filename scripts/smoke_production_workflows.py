"""Playwright smoke: production workflow extensions (35-production-workflows.js).

Covers beat marking + exposure classes, range holds, workspace undo/redo for
holds/beats/frame edits, symbol non-uniform scale/proportion/break-link/replace,
non-destructive vector cleanup, quick action helpers, compare, waveform draw and
preflight reporting.
"""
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


def build_fixture():
    return {
        'v': 3, 'format': 'flipbook', 'tlv': 1, 'w': 320, 'h': 240, 'si': 0,
        'poses': [], 'props': [], 'flashes': [],
        'scenes': [{
            'n': 'Main', 'bg': '#ffffff', 'fps': 12,
            'LM': [
                {'n': 'Ink', 'v': True, 'o': 1, 'type': 'raster', 'blend': 'source-over'},
                {'n': 'SymA', 'v': True, 'o': 1, 'type': 'symbol', 'symId': 'symA', 'symX': 160, 'symY': 120, 'symZ': 1, 'symSY': 1, 'symProp': True, 'symA': 0, 'symRate': 1, 'symOff': 0, 'symOp': 1, 'symLoop': 'loop', 'symBlend': 'source-over', 'blend': 'source-over'},
                {'n': 'SymB', 'v': True, 'o': 1, 'type': 'symbol', 'symId': 'symA', 'symX': 80, 'symY': 120, 'symZ': 1, 'symSY': 1, 'symProp': True, 'symA': 0, 'symRate': 1, 'symOff': 0, 'symOp': 1, 'symLoop': 'loop', 'symBlend': 'source-over', 'blend': 'source-over'}
            ],
            'frames': [
                {'h': 1, 'c': ['', '', ''], 'rig': {}, 'v': {}, 'label': 'Start'},
                {'h': 1, 'c': ['', '', ''], 'rig': {}, 'v': {}, 'label': 'Mid'},
                {'h': 1, 'c': ['', '', ''], 'rig': {}, 'v': {}, 'label': 'Hit'},
                {'h': 1, 'c': ['', '', ''], 'rig': {}, 'v': {}, 'label': 'End'}
            ],
            'layerTimeline': {}, 'cam': [], 'cameraTimeline': [], 'fx': [], 'flashes': [], 'caps': [],
            'tk': {}, 'up': {'symbols': [
                {'id': 'symA', 'n': 'Symbol A', 'type': 'graphic', 'frames': ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK3Q6wAAAABJRU5ErkJggg=='],
                 'srcFrames': [{'h': 1, 'c': ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK3Q6wAAAABJRU5ErkJggg=='], 'rig': {}, 'v': {}}],
                 'srcLM': [{'n': 'Art', 'v': 1, 'o': 1, 'type': 'raster', 'blend': 'source-over'}]},
                {'id': 'symB', 'n': 'Symbol B', 'type': 'graphic', 'frames': ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK3Q6wAAAABJRU5ErkJggg=='],
                 'srcFrames': [{'h': 1, 'c': ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK3Q6wAAAABJRU5ErkJggg=='], 'rig': {}, 'v': {}}],
                 'srcLM': [{'n': 'Art', 'v': 1, 'o': 1, 'type': 'raster', 'blend': 'source-over'}]}
            ]},
            'mouth': [None, None, None, None], 'ref': None,
            'au': '', 'auD': '', 'au2': '', 'au2D': '', 'au3': '', 'au3D': ''
        }]
    }



def augment_fixture(fx):
    png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK3Q6wAAAABJRU5ErkJggg=='
    fx['scenes'][0]['up']['symbols'].append({
        'id': 'symN', 'n': 'Nested A', 'type': 'graphic', 'frames': [png],
        'srcFrames': [{'h': 1, 'c': [png], 'rig': {}, 'v': {}}],
        'srcLM': [{'n': 'Child', 'v': True, 'o': 1, 'type': 'symbol', 'symId': 'symA', 'symX': 100, 'symY': 100,
                   'symZ': 1, 'symSY': 1, 'symProp': True, 'blend': 'source-over'}]
    })
    fx['scenes'].append({
        'n': 'Second', 'bg': '#ffffff', 'fps': 12,
        'LM': [{'n': 'Inst', 'v': True, 'o': 1, 'type': 'symbol', 'symId': 'symA', 'symX': 50, 'symY': 50,
                'symZ': 1, 'symSY': 1, 'symProp': True, 'blend': 'source-over'}],
        'frames': [{'h': 1, 'c': [''], 'rig': {}, 'v': {}}, {'h': 1, 'c': [''], 'rig': {}, 'v': {}}],
        'layerTimeline': {}, 'cam': [], 'cameraTimeline': [], 'fx': [], 'flashes': [], 'caps': [], 'tk': {}, 'up': {},
        'mouth': [None, None, None, None], 'ref': None,
        'au': '', 'auD': '', 'au2': '', 'au2D': '', 'au3': '', 'au3D': ''
    })
    fx['scenes'][0]['fx'] = [{'n': 'Hit', 'f': 1, 'd': 'data:audio/wav;base64,AAAA', 'dur': 0.2}]
    return fx

p = sync_playwright().start()
browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
page = browser.new_context(viewport={'width': 1400, 'height': 900}).new_page()
page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
page.goto(HTML, wait_until='load')
page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)

fx = augment_fixture(build_fixture())
page.set_input_files('#pif', {'name': 'wf.flipbook.json', 'mimeType': 'application/json', 'buffer': json.dumps(fx).encode('utf-8')})
page.wait_for_function("() => document.getElementById('info').textContent === 'Project opened'", timeout=15000)
page.wait_for_function("() => document.querySelectorAll('#tl .fr').length === 4", timeout=5000)

# Expand Tracks so frame cards are visible, then verify exposure bar and frame visibility.
if not page.evaluate("() => document.getElementById('app').classList.contains('tl-expanded')"):
    page.click('#tlExpandBtn')
page.wait_for_timeout(120)
ok('timeline frame cards visible after expanding Tracks', page.evaluate("() => { const d=document.querySelectorAll('#tl .fr')[1]; const r=d.getBoundingClientRect(); return r.width>0 && r.height>0; }"))
ok('exposure bar rendered', page.evaluate("() => { const e=document.getElementById('fwExposureBar'); return !!e && e.offsetHeight>0; }"))


def open_panel(phase, card):
    page.click('.phase-tabs button[data-phase="%s"]' % phase)
    page.evaluate("""(card) => { const d=document.querySelector('details.card[data-card="'+card+'"]'); if(d && !d.open) d.open = true; }""", card)
    page.wait_for_timeout(40)

# Beats on range frames 1..2 (0-based) and hold duration.
page.evaluate("() => { window.__setFrameRangeSel(1,2); }")
page.click('#fwBeatAnt')
st = page.evaluate("() => ({ beats: frames.map(f=>f.beat||''), labels: frames.map(f=>f.label||''), cls: [...document.querySelectorAll('#tl .fr')].map(d=>d.className), badges: [...document.querySelectorAll('#tl .fr .fbeat')].map(b=>b.textContent), info: document.getElementById('fwExposureInfo').textContent })")
ok('beat applied to selected range', st['beats'] == ['','anticipation','anticipation',''] and st['labels'][1] == 'Anticipation', st)
ok('beat badge and class decorated', 'hasbeat' in st['cls'][1] and st['badges'][1] == 'ANT', st)
ok('exposure info mentions beat', 'Anticipation' in st['info'], st['info'])

page.fill('#fwHoldN', '3')
page.click('#fwHoldApply')
st = page.evaluate("() => ({ hs: frames.map(f=>f.h), cls: [...document.querySelectorAll('#tl .fr')].map(d=>d.className) })")
ok('range hold applied', st['hs'] == [1,3,3,1], st)
ok('held frame class applied', 'held' in st['cls'][1], st)

page.click('#undo')
st = page.evaluate("() => ({ hs: frames.map(f=>f.h), beats: frames.map(f=>f.beat||'') })")
ok('undo restores holds while keeping beats', st['hs'] == [1,1,1,1] and st['beats'][1] == 'anticipation', st)
page.click('#undo')
st = page.evaluate("() => ({ beats: frames.map(f=>f.beat||''), labels: frames.map(f=>f.label||'') })")
ok('undo restores beat metadata', st['beats'] == ['','','',''] and st['labels'][1] == 'Mid', st)
page.click('#redo')

# Structural frame insert undo/redo.
page.evaluate("() => { cur.f = 1; sync(); }")
page.click('#fa')
ok('new frame inserted', page.evaluate("() => frames.length") == 5)
page.click('#undo')
ok('undo removes inserted frame', page.evaluate("() => frames.length") == 4)
page.click('#redo')
ok('redo restores inserted frame', page.evaluate("() => frames.length") == 5)
page.click('#undo')
page.click('#undo')

# Extra timeline controls need the More strip visible.
if page.evaluate("() => document.getElementById('barExtra').hidden"):
    page.click('#barMoreBtn')
    page.wait_for_timeout(80)

# Duplicate range undo/redo.
page.evaluate("() => { frames[0].label='A'; frames[1].label='B'; frames[2].label='C'; frames[3].label='D'; window.__setFrameRangeSel(0,1); sync(); }")
page.click('#dupRange')
dup_after = page.evaluate("() => ({ n: frames.length, labels: frames.map(f=>f.label) })")
ok('duplicate range appends copies', dup_after['n'] == 6 and dup_after['labels'] == ['A','B','C','D','A','B'], dup_after)
page.click('#undo')
dup_undo = page.evaluate("() => ({ n: frames.length, labels: frames.map(f=>f.label) })")
ok('undo restores duplicated range', dup_undo['n'] == 4 and dup_undo['labels'] == ['A','B','C','D'], dup_undo)
page.click('#redo')
dup_redo = page.evaluate("() => frames.length")
ok('redo restores duplicated range', dup_redo == 6, dup_redo)
page.click('#undo')

# Reverse range undo/redo including layer timeline keys.
page.evaluate("() => { SC[si].layerTimeline = {'0':{keyframes:[{f:0,props:{x:11,y:0,rot:0,scaleX:1,scaleY:1,skewX:0,skewY:0,opacity:1},ease:'linear'}]}}; window.__setFrameRangeSel(0,3); sync(); }")
page.click('#revRange')
rev_after = page.evaluate("() => { const lt=(SC[si].layerTimeline||{})[0]||{}; return { labels: frames.map(f=>f.label), kf: (lt.keyframes||[]).map(k=>k.f) }; }")
ok('reverse range reverses frames and remaps keys', rev_after['labels'] == ['D','C','B','A'] and rev_after['kf'] == [3], rev_after)
page.click('#undo')
rev_undo = page.evaluate("() => { const lt=(SC[si].layerTimeline||{})[0]||{}; return { labels: frames.map(f=>f.label), kf: (lt.keyframes||[]).map(k=>k.f) }; }")
ok('undo restores reversed range and keys', rev_undo['labels'] == ['A','B','C','D'] and rev_undo['kf'] == [0], rev_undo)
page.click('#redo')
rev_redo = page.evaluate("() => frames.map(f=>f.label)")
ok('redo re-applies reversed range', rev_redo == ['D','C','B','A'], rev_redo)
page.click('#undo')
page.evaluate("() => { SC[si].layerTimeline = {}; sync(); }")

# Camera key add/remove undo is handled by the timeline history stack.
open_panel('phase-motion', 'camera')
page.evaluate("() => { cur.f = 1; sync(); }")
page.click('#cks')
cam_add = page.evaluate("() => (SC[si].cameraTimeline||[]).map(k=>k.f)")
ok('camera key added', cam_add == [1], cam_add)
page.click('#undo')
ok('undo removes camera key', page.evaluate("() => (SC[si].cameraTimeline||[]).length") == 0)
page.click('#redo')
ok('redo restores camera key', page.evaluate("() => (SC[si].cameraTimeline||[]).map(k=>k.f)") == [1])
page.click('#undo')

# FX clip removal undo and AudioBuffer preservation across workspace undo.
page.evaluate("() => { cur.f = 1; const c = SC[si].fx[0]; c.b = { marker: 'live-audio-buffer' }; sync(); }")
page.click('#fxr')
ok('fx clip removed at current frame', page.evaluate("() => SC[si].fx.length") == 0)
page.click('#undo')
fx_undo = page.evaluate("() => { const c=SC[si].fx[0]; return { n:SC[si].fx.length, f:c&&c.f, b: c && c.b && c.b.marker }; }")
ok('undo restores fx clip with its live audio buffer', fx_undo['n'] == 1 and fx_undo['f'] == 1 and fx_undo['b'] == 'live-audio-buffer', fx_undo)

# Symbol non-uniform scale / proportion lock / apply.
open_panel('phase-assets', 'symbols')
page.evaluate("() => { cur.l = 1; sync(); }")
page.wait_for_timeout(60)
page.uncheck('#symProp')
page.fill('#symZ', '150')
page.fill('#symSY', '80')
page.click('#symApply')
sym = page.evaluate("() => { const m=LM[1]; return { z:m.symZ, sy:m.symSY, prop:m.symProp, blend:m.blend }; }")
ok('symbol non-uniform scale saved', abs(sym['z'] - 1.5) < 1e-6 and abs(sym['sy'] - 0.8) < 1e-6 and sym['prop'] is False, sym)
packed = page.evaluate("() => { const p = pack(); return { z:p.scenes[0].LM[1].symZ, sy:p.scenes[0].LM[1].symSY, prop:p.scenes[0].LM[1].symProp }; }")
ok('symbol scale fields persist in pack', abs(packed['sy'] - 0.8) < 1e-6 and packed['prop'] is False, packed)

# Replace everywhere from symA -> symB.
page.evaluate("() => { const rt=document.getElementById('symReplaceTo'); rt.value='1'; }")
page.click('#symReplaceAll')
rep = page.evaluate("() => ({ main: LM.map(m=>m.symId||''), other: (SC[1].LM[0]||{}).symId, nested: ((UP.syms.find(s=>s.id==='symN')||{}).srcLM||[{}])[0].symId, nestedFrames: ((UP.syms.find(s=>s.id==='symN')||{}).frames||[]).length })")
ok('replace everywhere repoints instances across scenes and nested sources', rep['main'][1] == 'symB' and rep['main'][2] == 'symB' and rep['other'] == 'symB' and rep['nested'] == 'symB', rep)
page.click('#undo')
rep_u = page.evaluate("() => ({ main: LM.map(m=>m.symId||''), other: (SC[1].LM[0]||{}).symId, nested: ((UP.syms.find(s=>s.id==='symN')||{}).srcLM||[{}])[0].symId, nestedFrames: ((UP.syms.find(s=>s.id==='symN')||{}).frames||[]).length })")
ok('undo restores replaced symbol links across scenes and nested sources', rep_u['main'][1] == 'symA' and rep_u['main'][2] == 'symA' and rep_u['other'] == 'symA' and rep_u['nested'] == 'symA' and rep_u['nestedFrames'] > 0, rep_u)
page.click('#redo')
rep_r = page.evaluate("() => ({ main: LM.map(m=>m.symId||''), other: (SC[1].LM[0]||{}).symId, nested: ((UP.syms.find(s=>s.id==='symN')||{}).srcLM||[{}])[0].symId })")
ok('redo re-applies replace everywhere', rep_r['main'][1] == 'symB' and rep_r['other'] == 'symB' and rep_r['nested'] == 'symB', rep_r)

# Break link on layer 1 (now symB) bakes raster and clears symbol fields.
page.evaluate("() => { cur.l = 1; cur.f = 0; sync(); }")
page.click('#symBreak')
brk = page.evaluate("() => { const m=LM[1]; return { type:m.type, symId:m.symId||null, symZ:m.symZ==null?null:m.symZ, hasCanvas: !!(frames[0].c[1] && frames[0].c[1].width) }; }")
ok('break link converts instance to raster', brk['type'] == 'raster' and brk['symId'] is None and brk['hasCanvas'], brk)

# Non-destructive vector cleanup on layer 0.
open_panel('phase-assets', 'vectorPath')
page.evaluate("""() => { cur.l = 0; cur.f = 0; frames[0].v[0] = [{p:[[20,20],[60,30],[100,70]], w:6, c:'#ff0000'}]; window.__PATH.sels=[0]; render(); }""")
page.fill('#fwCleanWidth', '150')
page.fill('#fwCleanSmooth', '50')
page.uncheck('#fwCleanUseColor')
page.click('#fwCleanApply')
cl = page.evaluate("() => { const s=frames[0].v[0][0]; return { w:s.w, c:s.c, hasClean: !!s._clean, cleanw:s._clean&&s._clean.w, p:s.p }; }")
ok('cleanup scales stroke non-destructively', abs(cl['w'] - 9) < 1e-6 and cl['hasClean'] and cl['cleanw'] == 6 and cl['c'] == '#ff0000', cl)
packv = page.evaluate("() => { const p=pack(); const s=p.scenes[0].frames[0].v[0][0]; return { w:s.w, clean: !!s._clean, p0: s.p[0] }; }")
ok('cleanup data persists in pack', abs(packv['w'] - 9) < 1e-6 and packv['clean'], packv)
page.click('#fwCleanReset')
cl2 = page.evaluate("() => { const s=frames[0].v[0][0]; return { w:s.w, c:s.c, hasClean: !!s._clean, p0: s.p[0] }; }")
ok('cleanup reset restores original', abs(cl2['w'] - 6) < 1e-6 and cl2['c'] == '#ff0000' and not cl2['hasClean'] and cl2['p0'][0] == 20 and cl2['p0'][1] == 20, cl2)

# Quick squash/stretch/reset action helpers on non-rig layer.
open_panel('phase-fx', 'finishing')
page.evaluate("() => { cur.l = 0; cur.f = 0; sync(); }")
page.click('#fwQuickSquash')
sq = page.evaluate("() => { const tr=(SC[si].layerTimeline||{})[0]||(SC[si].layerTimeline||{})['0']||{}; const k=(tr.keyframes||[]).find(k=>+k.f===0); return k ? k.props : null; }")
ok('quick squash writes editable transform key', sq is not None and (abs(sq.get('scaleX', 1) - 1.15) < 1e-6 or abs(sq.get('scaleY', 1) - 0.85) < 1e-6), sq)
page.click('#fwQuickReset')
sq2 = page.evaluate("() => { const tr=(SC[si].layerTimeline||{})[0]||(SC[si].layerTimeline||{})['0']||{}; const k=(tr.keyframes||[]).find(k=>+k.f===0); return k ? k.props : null; }")
ok('quick reset restores neutral scale', sq2 is not None and abs(sq2.get('scaleX', 1) - 1) < 1e-6 and abs(sq2.get('scaleY', 1) - 1) < 1e-6, sq2)

# Smear adds a follow-through frame and undo removes it.
before = page.evaluate("() => frames.length")
page.evaluate("() => { cur.f = 0; sync(); }")
page.click('#fwQuickSmear')
mid = page.evaluate("() => frames.length")
page.click('#undo')
after = page.evaluate("() => frames.length")
ok('smear inserts follow-through frame with undo', mid == before + 1 and after == before, [before, mid, after])

# Span easing and pose key transfer.
page.evaluate("""() => {
  cur.l = 0; cur.f = 0;
  SC[si].layerTimeline = {'0': {keyframes: [
    {f: 0, props: {x: 0, y: 0, rot: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, opacity: 1}, ease: 'linear'},
    {f: 3, props: {x: 60, y: -20, rot: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, opacity: 1}, ease: 'linear'}
  ]}};
  window.__setFrameRangeSel(0, 3); sync();
}""")
page.select_option('#fwSpanEase', 'easein')
page.click('#fwSpanApply')
span = page.evaluate("""() => {
  const tr = (SC[si].layerTimeline || {})['0'] || {};
  const sp = (tr.spans || []).find(s => +s.from === 0 && +s.to === 3) || null;
  const sm = window.AvaTimeline.sampleLayer(SC[si].layerTimeline, 0, 1.5);
  return { ease: sp && sp.ease, kind: sp && sp.kind, x: sm && sm.props && sm.props.x, raw: sm && sm.raw, eased: sm && sm.eased };
}""")
ok('span ease applies to active layer range and accelerates sampling',
   span['ease'] == 'easein' and span['kind'] == 'motion' and span['raw'] == 0.5 and abs(span['eased'] - 0.25) < 1e-6 and span['x'] < 20, span)
page.click('#undo')
span_u = page.evaluate("() => (((SC[si].layerTimeline||{})['0']||{}).spans||[]).length")
ok('undo removes applied span ease', span_u == 0, span_u)
page.click('#redo')
ok('redo restores applied span ease', page.evaluate("() => (((SC[si].layerTimeline||{})['0']||{}).spans||[]).length") == 1)
page.click('#fwSpanClear')
ok('clear span removes explicit eased span', page.evaluate("() => (((SC[si].layerTimeline||{})['0']||{}).spans||[]).length") == 0)

page.evaluate("() => { cur.l = 0; cur.f = 0; sync(); }")
page.click('#fwKeyCopy')
page.evaluate("() => { window.__setFrameRangeSel(1, 2); }")
page.click('#fwKeyPaste')
paste_k = page.evaluate("() => { const tr=(SC[si].layerTimeline||{})['0']||{}; return (tr.keyframes||[]).map(k=>+k.f).sort((a,b)=>a-b); }")
ok('copy pose key pastes onto selected frames', paste_k == [0, 1, 2, 3], paste_k)
page.evaluate("() => { cur.l = 0; cur.f = 1; sync(); }")
page.click('#fwKeyMoveNext')
move_k = page.evaluate("() => { const tr=(SC[si].layerTimeline||{})['0']||{}; return { keys:(tr.keyframes||[]).map(k=>+k.f).sort((a,b)=>a-b), cur:cur.f }; }")
ok('move key shifts key to the next frame', 1 not in move_k['keys'] and 2 in move_k['keys'] and move_k['cur'] == 2, move_k)
page.click('#undo')
ok('undo restores moved key position', page.evaluate("() => { const tr=(SC[si].layerTimeline||{})['0']||{}; return (tr.keyframes||[]).map(k=>+k.f).includes(1); }"))

# On-canvas key ghost + motion arc overlay.
page.evaluate("""() => {
  const c = frames[3].c[0].getContext('2d');
  c.fillStyle = '#ff3366'; c.fillRect(40, 40, 80, 80);
  cur.l = 0; cur.f = 0; sync();
  const gh = document.getElementById('fwOverlayGhost'); gh.checked = true; gh.dispatchEvent(new Event('change'));
  const ar = document.getElementById('fwOverlayArc'); ar.checked = true; ar.dispatchEvent(new Event('change'));
}""")
page.wait_for_timeout(80)
ov = page.evaluate("""() => {
  const oc = document.getElementById('fwStageOverlay');
  if (!oc) return null;
  const d = oc.getContext('2d').getImageData(0, 0, oc.width, oc.height).data;
  let blue = 0, cyan = 0, painted = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i+3] > 0) painted++;
    if (d[i+2] > 180 && d[i] < 160) blue++;
    if (d[i+1] > 180 && d[i+2] > 180 && d[i] < 180) cyan++;
  }
  return { display: getComputedStyle(oc).display, painted, blue, cyan };
}""")
ok('neighbor key ghost and motion arc draw on stage overlay',
   ov is not None and ov['display'] == 'block' and ov['painted'] > 200 and ov['blue'] > 30 and ov['cyan'] > 10, ov)
page.evaluate("() => { const gh=document.getElementById('fwOverlayGhost'); gh.checked=false; gh.dispatchEvent(new Event('change')); const ar=document.getElementById('fwOverlayArc'); ar.checked=false; ar.dispatchEvent(new Event('change')); }")
ok('overlay hides and clears when toggles are off', page.evaluate("() => { const oc=document.getElementById('fwStageOverlay'); return getComputedStyle(oc).display === 'none'; }"))

# Compare + waveform + preflight.
page.evaluate("() => { const on=document.getElementById('fwCompareOn'); on.checked=true; on.dispatchEvent(new Event('change')); const md=document.getElementById('fwCompareMode'); md.value='next'; md.dispatchEvent(new Event('change')); }")
page.wait_for_timeout(80)
cmp = page.evaluate("() => { const c=document.getElementById('fwCompareCv'); const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0; for(let i=3;i<d.length;i+=4){ if(d[i]) n++; } return { visible: document.getElementById('fwCompareBody').offsetHeight>0, painted: n>100 }; }")
ok('side-by-side compare renders', cmp['visible'] and cmp['painted'], cmp)
page.evaluate("() => drawWave()")
page.wait_for_timeout(60)
ok('waveform draws without error', page.evaluate("() => { const c=document.getElementById('wave'); const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0; for(let i=3;i<d.length;i+=4){ if(d[i]) n++; } return n>100; }"))
rep2 = page.evaluate("() => { const r=window.__fwPreflight(); return { frames:r.frames, exports:r.exports.length, issues:r.issues.length, error:r.issues.filter(i=>i.level==='error').map(i=>i.text) }; }")
ok('preflight report includes format table and no false errors', rep2['frames'] >= 4 and rep2['exports'] >= 7 and not rep2['error'], rep2)
page.click('#fwPreflightBtn')
page.wait_for_timeout(80)
ok('preflight HTML has compatibility table', 'Format' in page.inner_text('#fwPreflightOut') or 'Format' in page.inner_text('body'))
page.click('#fwPreflightRefresh')
ok('inline preflight report populated', 'Project JSON' in page.inner_text('#fwPreflightOut'))

# Actionable preflight: goto + fix shortcuts.
goto_btn = page.query_selector('#fwPreflightOut [data-fw-act="goto"]')
ok('preflight issues render actionable goto buttons', goto_btn is not None)
if goto_btn:
    tgt = goto_btn.evaluate("b => ({ f: b.dataset.fwFrame, l: b.dataset.fwLayer })")
    goto_btn.click()
    page.wait_for_timeout(50)
    cur_after = page.evaluate("() => ({ f: cur.f, l: cur.l })")
    ok('clicking preflight goto jumps to affected frame/layer',
       (tgt['f'] == '' or cur_after['f'] == int(tgt['f'])) and (tgt['l'] == '' or cur_after['l'] == int(tgt['l'])), [tgt, cur_after])

# Missing-symbol error gets a fix button; undo restores the broken link state.
page.evaluate("() => { LM[2].symId = 'missingSym'; sync(); }")
page.click('#fwPreflightRefresh')
miss = page.evaluate("() => window.__fwPreflight().issues.filter(i => i.level === 'error').map(i => i.text)")
ok('preflight catches missing symbol link', any('Missing symbol' in t for t in miss), miss)
page.click('#fwPreflightOut [data-fw-fix="breakMissing"]')
fixed = page.evaluate("() => ({ type: LM[2].type, symId: LM[2].symId || null, errs: window.__fwPreflight().issues.filter(i => i.level === 'error').length })")
ok('break missing links fix removes preflight error', fixed['type'] == 'raster' and fixed['symId'] is None and fixed['errs'] == 0, fixed)
page.click('#undo')
restored_missing = page.evaluate("() => ({ type: LM[2].type, symId: LM[2].symId || null })")
ok('undo restores missing symbol link after fix', restored_missing['type'] == 'symbol' and restored_missing['symId'] == 'missingSym', restored_missing)
page.evaluate("() => { LM[2].type = 'symbol'; LM[2].symId = 'symB'; sync(); }")

# Guide/hidden warning gets an undoable clear-flags fix.
page.evaluate("() => { const m={n:'Guide',v:0,o:1,type:'raster',guide:true,blend:'source-over'}; LM.push(m); frames.forEach(f=>f.c.push(mk())); sync(); }")
page.click('#fwPreflightRefresh')
ok('preflight flags guide/hidden layer', page.evaluate("() => !!document.querySelector('#fwPreflightOut [data-fw-fix=\"clearGuideHidden\"]')"))
page.click('#fwPreflightOut [data-fw-fix="clearGuideHidden"]')
gh_fixed = page.evaluate("() => ({ v: LM[3].v, guide: !!LM[3].guide, hasIssue: window.__fwPreflight().issues.some(i => /guide.hidden/.test(i.text)) })")
ok('clear guide/hidden fix removes warning flags', gh_fixed['v'] == 1 and not gh_fixed['guide'] and not gh_fixed['hasIssue'], gh_fixed)
page.click('#undo')
gh_undo = page.evaluate("() => ({ v: LM[3].v, guide: !!LM[3].guide })")
ok('undo restores guide/hidden flags', gh_undo['v'] == 0 and gh_undo['guide'], gh_undo)
page.evaluate("() => { LM.pop(); frames.forEach(f=>f.c.pop()); sync(); }")

# Blank-frame fix deletes visually blank frames and undo restores them.
page.evaluate("() => { cur.f = 1; frames[1].c.forEach(c => c.getContext('2d').clearRect(0,0,c.width,c.height)); delete frames[1].v; delete frames[1].rig; delete frames[1].txt; SC[si].layerTimeline = {}; sync(); }")
page.click('#fwPreflightRefresh')
blank_btns = page.query_selector_all('#fwPreflightOut [data-fw-fix="removeBlanks"]')
ok('preflight reports blank frames with delete shortcut', len(blank_btns) > 0)
if blank_btns:
    n_before = page.evaluate("() => frames.length")
    blank_btns[0].click()
    page.wait_for_timeout(80)
    n_after = page.evaluate("() => frames.length")
    left_blank = page.evaluate("() => window.__fwPreflight().issues.some(i => /blank frame/.test(i.text))")
    ok('delete blank frames fix removes blank exposures', n_after < n_before and not left_blank, [n_before, n_after, left_blank])
    page.click('#undo')
    page.wait_for_timeout(80)
    n_undo = page.evaluate("() => frames.length")
    ok('undo restores frames after blank-frame fix', n_undo == n_before, [n_before, n_undo])


# Waveform cue drag + cue bar editing.
page.evaluate("""() => {
  const d = document.querySelector('details.card[data-card="audio"]');
  const pane = d && d.closest ? d.closest('.phase-pane') : null;
  if (pane && pane.id) {
    const tab = document.querySelector('.phase-tabs button[data-phase="' + pane.id + '"]');
    if (tab) tab.click();
  }
  if (d) d.open = true;
  const wv = document.getElementById('wave');
  if (wv) { try { wv.scrollIntoView({block: 'center'}); } catch (e) {} }
}""")
page.wait_for_timeout(200)
page.evaluate("""() => {
  frames.forEach(f => { delete f.beat; delete f.label; delete f.labelColor; });
  frames[0].beat = 'anticipation';
  frames[1].beat = 'contact'; frames[1].label = 'Old';
  SC[si].fx = [{n: 'Old', f: 0, d: 'data:audio/wav;base64,AAAA', dur: 0.08}];
  FX = SC[si].fx;
  cur.f = 0; sync(); drawWave();
}""")
page.wait_for_timeout(80)
opts = page.evaluate("() => [...document.querySelectorAll('#fwCueSel option')].map(o => o.value)")
ok('cue bar lists beat and FX cues', 'beat:0' in opts and 'beat:1' in opts and 'fx:0' in opts, opts)

def cue_box():
    return page.evaluate("""() => {
      const w = document.getElementById('wave');
      const r = w.getBoundingClientRect();
      const fps = 12;
      const total = frames.reduce((a, f) => a + f.h, 0) / fps;
      const sy = r.height / Math.max(1, w.height);
      const xAtFrame = (i) => { let t = 0; for (let k = 0; k < i; k++) t += frames[k].h / fps; return r.left + (t / total) * r.width; };
      const xAtSec = (t) => r.left + (Math.min(1, t / total)) * r.width;
      return { left: r.left, top: r.top, width: r.width, height: r.height, sy: sy, total: total,
        x0: xAtFrame(0), x1: xAtFrame(1), x2: xAtFrame(2), x3: xAtFrame(3), x4: xAtFrame(4),
        fxMid: xAtSec(0.04), fxRight: xAtSec((2/12) + 0.08) - 2, fxEnd: xAtFrame(4) - 2 };
    }""")

# Drag FX clip (0.08s from frame 0) to frame 2.
b0 = cue_box()
y_fx = b0['top'] + 36 * b0['sy']
page.mouse.move(b0['fxMid'], y_fx)
page.mouse.down()
page.mouse.move(b0['x2'] + 6, y_fx, steps=6)
page.mouse.up()
page.wait_for_timeout(80)
fx_moved = page.evaluate("() => ({ f: FX[0].f, dur: FX[0].dur })")
ok('dragging FX clip on waveform moves it with frame snapping', fx_moved['f'] == 2, fx_moved)
page.click('#undo')
page.wait_for_timeout(60)
ok('undo restores FX clip frame after waveform drag', page.evaluate("() => FX[0].f") == 0)
page.click('#redo')
page.wait_for_timeout(60)
ok('redo re-applies FX clip frame after waveform drag', page.evaluate("() => FX[0].f") == 2)

# Drag beat marker from frame 0 to frame 3 (swaps with empty beat there).
b1 = cue_box()
y_beat = b1['top'] + 6 * b1['sy']
page.mouse.move(b1['x0'] + 10, y_beat)
page.mouse.down()
page.mouse.move(b1['x3'] + 8, y_beat, steps=6)
page.mouse.up()
page.wait_for_timeout(80)
beats_after = page.evaluate("() => frames.map(f => f.beat || '')")
ok('dragging beat cue on waveform snaps to target frame', beats_after == ['', 'contact', '', 'anticipation'], beats_after)
page.click('#undo')
page.wait_for_timeout(60)
ok('undo restores beat positions after waveform drag', page.evaluate("() => frames.map(f => f.beat || '')") == ['anticipation', 'contact', '', ''])
page.click('#redo')
page.wait_for_timeout(60)

# Trim FX clip right edge (start frame 2, drag right edge to end of frame 3).
b2 = cue_box()
page.mouse.move(b2['fxRight'], y_fx)
page.mouse.down()
page.mouse.move(b2['fxEnd'], y_fx, steps=6)
page.mouse.up()
page.wait_for_timeout(80)
fx_trim = page.evaluate("() => ({ f: FX[0].f, dur: FX[0].dur })")
ok('dragging FX clip right edge trims duration snapped to frame boundary',
   fx_trim['f'] == 2 and abs(fx_trim['dur'] - (2/12)) < 0.02, fx_trim)
page.click('#undo')
page.wait_for_timeout(60)
fx_trim_u = page.evaluate("() => FX[0].dur")
ok('undo restores FX clip duration after trim', abs(fx_trim_u - 0.08) < 0.005, fx_trim_u)

# Cue bar edits FX name/frame/dur.
page.select_option('#fwCueSel', 'fx:0')
page.fill('#fwCueName', 'Whoosh')
page.fill('#fwCueFrame', '1')
page.fill('#fwCueDur', '0.5')
page.fill('#fwCueFadeIn', '0.1')
page.fill('#fwCueFadeOut', '0.2')
page.click('#fwCueApply')
page.wait_for_timeout(80)
fx_edit = page.evaluate("() => ({ n: FX[0].n, f: FX[0].f, dur: FX[0].dur, fi: FX[0].fadeIn || 0, fo: FX[0].fadeOut || 0 })")
ok('cue bar edits FX clip name, frame, duration and fades', fx_edit['n'] == 'Whoosh' and fx_edit['f'] == 0 and abs(fx_edit['dur'] - 0.5) < 1e-6 and abs(fx_edit['fi'] - 0.1) < 1e-6 and abs(fx_edit['fo'] - 0.2) < 1e-6, fx_edit)
page.select_option('#fwCueSel', 'beat:1')
page.wait_for_timeout(40)
fade_disabled = page.evaluate("() => ({ dur: document.getElementById('fwCueDur').disabled, fi: document.getElementById('fwCueFadeIn').disabled, fo: document.getElementById('fwCueFadeOut').disabled })")
ok('cue bar disables duration/fade inputs for beat cues', fade_disabled['dur'] and fade_disabled['fi'] and fade_disabled['fo'], fade_disabled)
page.select_option('#fwCueSel', 'fx:0')
page.wait_for_timeout(40)
fade_sync = page.evaluate("() => ({ fi: document.getElementById('fwCueFadeIn').value, fo: document.getElementById('fwCueFadeOut').value })")
ok('cue bar fade inputs sync to selected FX clip', fade_sync['fi'] == '0.10' and fade_sync['fo'] == '0.20', fade_sync)
page.click('#undo')
page.wait_for_timeout(60)
fx_edit_u = page.evaluate("() => ({ n: FX[0].n, f: FX[0].f, dur: FX[0].dur, fi: FX[0].fadeIn || 0, fo: FX[0].fadeOut || 0 })")
ok('undo restores FX clip after cue bar edit', fx_edit_u['n'] == 'Old' and fx_edit_u['f'] == 2 and abs(fx_edit_u['dur'] - 0.08) < 0.005 and fx_edit_u['fi'] == 0 and fx_edit_u['fo'] == 0, fx_edit_u)

# Cue bar renames/moves beat cue.
page.select_option('#fwCueSel', 'beat:1')
page.fill('#fwCueName', 'Slap')
page.fill('#fwCueFrame', '4')
page.click('#fwCueApply')
page.wait_for_timeout(80)
beat_edit = page.evaluate("() => frames.map(f => ({ beat: f.beat || '', label: f.label || '' }))")
ok('cue bar edits beat cue label and moves beat to target frame',
   beat_edit[1]['beat'] == 'anticipation' and beat_edit[1]['label'] == '' and
   beat_edit[3]['beat'] == 'contact' and beat_edit[3]['label'] == 'Slap', beat_edit)
page.click('#undo')
page.wait_for_timeout(60)
beat_edit_u = page.evaluate("() => frames.map(f => ({ beat: f.beat || '', label: f.label || '' }))")
ok('undo restores beat cue after cue bar edit',
   beat_edit_u[1]['beat'] == 'contact' and beat_edit_u[1]['label'] == 'Old' and
   beat_edit_u[3]['beat'] == 'anticipation' and beat_edit_u[3]['label'] == '', beat_edit_u)

# Cue bar delete beat/FX + undo.
page.select_option('#fwCueSel', 'beat:1')
page.click('#fwCueDel')
page.wait_for_timeout(60)
ok('cue bar deletes beat cue', page.evaluate("() => !frames[1].beat"))
page.click('#undo')
page.wait_for_timeout(60)
ok('undo restores deleted beat cue', page.evaluate("() => frames[1].beat") == 'contact' and page.evaluate("() => frames[1].label") == 'Old')
page.select_option('#fwCueSel', 'fx:0')
page.click('#fwCueDel')
page.wait_for_timeout(60)
ok('cue bar deletes FX clip', page.evaluate("() => (SC[si].fx || []).length") == 0)
page.click('#undo')
page.wait_for_timeout(60)
fx_rest = page.evaluate("() => ({ len: (SC[si].fx || []).length, d: SC[si].fx[0] && SC[si].fx[0].d, n: SC[si].fx[0] && SC[si].fx[0].n })")
ok('undo restores deleted FX clip with payload', fx_rest['len'] == 1 and bool(fx_rest['d']) and fx_rest['n'] == 'Old', fx_rest)
# FX clip fadeIn/fadeOut and trim round-trip pack/unpack; shared clipPlan math matches.
fx_fade_rt = page.evaluate("""async () => {
  const c = SC[si].fx[0];
  c.dur = 0.4; c.v = 0.5; c.fadeIn = 0.1; c.fadeOut = 0.15;
  commit();
  const p = pack();
  const rawFx = p.scenes[0].fx[0];
  await unpack(JSON.parse(JSON.stringify(p)));
  await new Promise(r=>setTimeout(r,60));
  const c2 = SC[si].fx[0];
  const cp = AvaAudioMix.clipPlan({ clip: c2, start: 1, sourceDur: 2, sceneDur: 5, trackVol: 0.8, amix: {} });
  return { raw: rawFx, rt: { dur: c2.dur, v: c2.v, fi: c2.fadeIn, fo: c2.fadeOut }, plan: { start: cp.start, end: cp.end, vol: cp.vol, fi: cp.fi, fo: cp.fo, g0: AvaAudioMix.gainAt(cp, 1), gMid: AvaAudioMix.gainAt(cp, 1.3), gEnd: AvaAudioMix.gainAt(cp, 1.4), gIn: AvaAudioMix.gainAt(cp, 1.1) } };
}""")
ok('FX clip trim/volume/fades persist through pack/unpack',
   abs(fx_fade_rt['raw'].get('dur', 0) - 0.4) < 1e-6 and abs(fx_fade_rt['raw'].get('fadeIn', 0) - 0.1) < 1e-6 and abs(fx_fade_rt['raw'].get('fadeOut', 0) - 0.15) < 1e-6 and
   abs(fx_fade_rt['rt']['dur'] - 0.4) < 1e-6 and abs(fx_fade_rt['rt']['v'] - 0.5) < 1e-6 and abs(fx_fade_rt['rt']['fi'] - 0.1) < 1e-6 and abs(fx_fade_rt['rt']['fo'] - 0.15) < 1e-6,
   fx_fade_rt)
ok('FX clip plan honors trim, gain, track volume and fades',
   abs(fx_fade_rt['plan']['vol'] - 0.4) < 1e-6 and abs(fx_fade_rt['plan']['fi'] - 0.1) < 1e-6 and abs(fx_fade_rt['plan']['fo'] - 0.15) < 1e-6 and
   abs(fx_fade_rt['plan']['end'] - 1.4) < 1e-6 and fx_fade_rt['plan']['g0'] == 0 and abs(fx_fade_rt['plan']['gIn'] - 0.4) < 1e-6 and abs(fx_fade_rt['plan']['gMid'] - (0.4 * 0.1 / 0.15)) < 1e-6 and fx_fade_rt['plan']['gEnd'] == 0,
   fx_fade_rt)
page.evaluate("() => drawWave()")
page.wait_for_timeout(60)

# Reference overlay transform + persistence.
page.evaluate("""() => {
  const d = document.querySelector('details.card[data-card="reference"]');
  const pane = d && d.closest ? d.closest('.phase-pane') : null;
  if (pane && pane.id) { const tab = document.querySelector('.phase-tabs button[data-phase="' + pane.id + '"]'); if (tab) tab.click(); }
  if (d) d.open = true;
  if (d) { try { d.scrollIntoView({block: 'center'}); } catch (e) {} }
  const c = mk(); const g = c.getContext('2d');
  g.fillStyle = '#ff2020'; g.fillRect(0, 0, c.width, c.height);
  REF = c; window.__fwSetRefT(null); sync(); render();
}""")
page.wait_for_timeout(120)
ref_default = page.evaluate("""() => {
  const g = document.getElementById('cv').getContext('2d');
  const px = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data);
  return { W, H, t: window.__fwGetRefT(), ui: { x: document.getElementById('fwRefX').value, scale: document.getElementById('fwRefScale').value, show: document.getElementById('fwRefShow').checked }, center: px(W / 2, H / 2) };
}""")
ok('reference overlay defaults render centered and controls sync',
   ref_default['t']['x'] == 0 and ref_default['t']['scale'] == 1 and ref_default['ui']['x'] == '0' and ref_default['ui']['scale'] == '100' and ref_default['ui']['show'] and ref_default['center'][0] > 220 and ref_default['center'][1] < 210,
   ref_default)

page.evaluate("""() => {
  const set = (id, v, prop) => { const el = document.getElementById(id); if (prop === 'checked') el.checked = v; else el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
  set('fwRefX', '90', 'value'); set('fwRefY', '-45', 'value'); set('fwRefScale', '60', 'value'); set('fwRefRot', '20', 'value'); set('fwRefFlip', true, 'checked');
  render();
}""")
page.wait_for_timeout(80)
ref_move = page.evaluate("""() => {
  const g = document.getElementById('cv').getContext('2d');
  const px = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data);
  return { W, H, t: window.__fwGetRefT(), corner: px(4, 4), center: px(W / 2 + 90, H / 2 - 45), sceneT: SC[si].refT };
}""")
ok('reference transform controls update state, scene and canvas composition',
   ref_move['t']['x'] == 90 and ref_move['t']['y'] == -45 and abs(ref_move['t']['scale'] - 0.6) < 1e-6 and ref_move['t']['rot'] == 20 and ref_move['t']['flip'] and
   ref_move['t']['show'] and ref_move['sceneT'] and ref_move['sceneT']['x'] == 90 and
   ref_move['corner'][0] > 245 and ref_move['corner'][1] > 245 and ref_move['center'][0] > 200 and ref_move['center'][1] < 200,
   ref_move)
page.click('#undo')
page.wait_for_timeout(60)
ok('undo restores reference flip state', page.evaluate("() => ({ flip: window.__fwGetRefT().flip, ui: document.getElementById('fwRefFlip').checked })") == {'flip': False, 'ui': False})
page.click('#redo')
page.wait_for_timeout(60)
ok('redo re-applies reference flip state', page.evaluate("() => window.__fwGetRefT().flip") == True)

page.evaluate("""() => {
  const el = document.getElementById('fwRefShow'); el.checked = false; el.dispatchEvent(new Event('change', { bubbles: true }));
  render();
}""")
page.wait_for_timeout(60)
ref_hidden = page.evaluate("""() => { const g = document.getElementById('cv').getContext('2d'); return { show: window.__fwGetRefT().show, center: Array.from(g.getImageData(W / 2, H / 2, 1, 1).data) }; }""")
ok('hide reference overlay removes it from canvas without changing state fields',
   ref_hidden['show'] is False and ref_hidden['center'][0] > 245 and ref_hidden['center'][1] > 245, ref_hidden)
page.click('#undo')
page.wait_for_timeout(60)
ok('undo restores reference visibility', page.evaluate("() => window.__fwGetRefT().show") == True)

page.click('#fwRefReset')
page.wait_for_timeout(60)
ref_reset = page.evaluate("() => ({ t: window.__fwGetRefT(), ui: { x: document.getElementById('fwRefX').value, scale: document.getElementById('fwRefScale').value, flip: document.getElementById('fwRefFlip').checked } })")
ok('reference reset restores default transform and UI',
   ref_reset['t']['x'] == 0 and ref_reset['t']['y'] == 0 and abs(ref_reset['t']['scale'] - 1) < 1e-6 and ref_reset['t']['rot'] == 0 and not ref_reset['t']['flip'] and ref_reset['t']['show'] and
   ref_reset['ui']['x'] == '0' and ref_reset['ui']['scale'] == '100' and not ref_reset['ui']['flip'], ref_reset)
page.click('#undo')
page.wait_for_timeout(60)
ok('undo restores reference transform after reset', page.evaluate("() => ({ x: window.__fwGetRefT().x, flip: window.__fwGetRefT().flip })") == {'x': 90, 'flip': True})

ref_rt = page.evaluate("""async () => {
  save();
  const p = pack();
  await unpack(JSON.parse(JSON.stringify(p)));
  await new Promise(r => setTimeout(r, 80));
  render();
  const g = document.getElementById('cv').getContext('2d');
  return { W, H, t: window.__fwGetRefT(), sceneT: SC[si].refT, hasRef: !!REF, center: Array.from(g.getImageData(W / 2 + 90, H / 2 - 45, 1, 1).data) };
}""")
ok('reference overlay transform persists through pack/unpack',
   ref_rt['hasRef'] and ref_rt['t']['x'] == 90 and ref_rt['t']['y'] == -45 and abs(ref_rt['t']['scale'] - 0.6) < 1e-6 and ref_rt['t']['rot'] == 20 and ref_rt['t']['flip'] and
   ref_rt['sceneT'] and ref_rt['sceneT']['x'] == 90 and ref_rt['center'][0] > 200 and ref_rt['center'][1] < 200,
   ref_rt)

# Beat/label cues round-trip pack -> unpack.
page.evaluate("() => { cur.f = 2; frames[2].beat='impact'; frames[2].label='Impact'; frames[2].labelColor='#f87171'; save(); }")
rt = page.evaluate("""async () => {
  const p = pack();
  await unpack(JSON.parse(JSON.stringify(p)));
  await new Promise(r=>setTimeout(r,60));
  return { beat: frames[2].beat, label: frames[2].label, color: frames[2].labelColor };
}""")
ok('beat metadata round-trips through pack/unpack', rt['beat'] == 'impact' and rt['label'] == 'Impact' and rt['color'] == '#f87171', rt)

# Autosave reliability: debounced save, status, hidden-tab flush, reload restore.
page.evaluate("() => { frames[0].label = 'AutoDraft'; frames[0].beat = 'impact'; sync(); }")
as_pending = page.evaluate("() => ({ st: window.__autosaveState(), text: (document.getElementById('autosaveState') || {}).textContent || '' })")
ok('autosave status shows pending after an edit', as_pending['st']['dirty'] and as_pending['st']['state'] == 'pending' and 'pending' in as_pending['text'], as_pending)
page.wait_for_function("() => window.__autosaveState().state === 'saved'", timeout=10000)
as_saved = page.evaluate("() => ({ st: window.__autosaveState(), text: (document.getElementById('autosaveState') || {}).textContent || '' })")
ok('autosave completes and reports saved status', (not as_saved['st']['dirty']) and as_saved['st']['state'] == 'saved' and 'saved' in as_saved['text'], as_saved)
page.reload(wait_until='load')
page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)
as_reload = page.evaluate("() => ({ label: frames[0] && frames[0].label, beat: frames[0] && frames[0].beat, n: frames.length, st: window.__autosaveState(), text: (document.getElementById('autosaveState') || {}).textContent || '' })")
ok('autosave restores latest edits after reload', as_reload['label'] == 'AutoDraft' and as_reload['beat'] == 'impact' and as_reload['n'] == 4 and 'restored' in as_reload['text'], as_reload)
page.evaluate("() => { frames[0].label = 'FlushDraft'; save(); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }")
page.wait_for_function("() => !window.__autosaveState().dirty && window.__autosaveState().state === 'saved'", timeout=10000)
as_flush = page.evaluate("() => ({ st: window.__autosaveState(), text: (document.getElementById('autosaveState') || {}).textContent || '' })")
ok('hidden tab flushes pending autosave immediately', as_flush['st']['state'] == 'saved' and 'saved' in as_flush['text'], as_flush)
page.reload(wait_until='load')
page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)
ok('flushed autosave survives reload', page.evaluate("() => frames[0] && frames[0].label") == 'FlushDraft')

print('ERRORS:', errors)
ok('no page errors', len(errors) == 0, errors)
passed = sum(1 for _, c, _ in checks if c)
print('SUMMARY %d/%d passed' % (passed, len(checks)))
browser.close()
p.stop()
if passed != len(checks):
    raise SystemExit(1)
