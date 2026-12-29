"""Playwright smoke: deterministic frame-at-tFloat render/export contract.

Checks time/frame sampling, repeatability, shared render path across preview
playback, Frame PNG, spritesheet, HTML playback, PNG sequence, video modes,
and SVG fractional-frame metadata/layer/camera parity.
"""
import base64
import io
import json
import os
import re
import zipfile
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

ok('render contract module loaded', page.evaluate("() => window.AvaRender && window.AvaRender.VERSION === 1 && window.AvaRender.CONTRACT === 'ava-render/1'"))

# Build deterministic fixture artwork in the browser, then open it as a v3 project.
imgs = page.evaluate("""() => {
  function art(fill, block, mark) {
    const c = document.createElement('canvas'); c.width = 160; c.height = 90;
    const x = c.getContext('2d');
    x.fillStyle = fill; x.fillRect(0, 0, 160, 90);
    x.fillStyle = block; x.fillRect(12 + mark * 8, 18, 44, 30);
    x.fillStyle = '#ffffff'; x.fillRect(100, 55 + mark * 3, 28, 12);
    return c.toDataURL('image/png');
  }
  return {
    bg: art('#1b2a3a', '#2e4a63', 0),
    hero: [art('#ffcc00', '#d9480f', 0), art('#ffcc00', '#d9480f', 1), art('#ffcc00', '#d9480f', 2), art('#ffcc00', '#d9480f', 3)]
  };
}""")
proj = {
    'v': 3, 'format': 'flipbook', 'tlv': 1, 'si': 0, 'w': 160, 'h': 90,
    'fps': 12, 'poses': [], 'props': [], 'flashes': [],
    'scenes': [{
        'n': 'Render Contract Fixture', 'bg': '#102030', 'fps': 12,
        'LM': [
            {'n': 'BG', 'v': True, 'o': 1, 'type': 'raster', 'depth': 1},
            {'n': 'Hero', 'v': True, 'o': 1, 'type': 'raster', 'depth': 0.5}
        ],
        'frames': [
            {'h': 1, 'c': [imgs['bg'], imgs['hero'][0]]},
            {'h': 2, 'c': [imgs['bg'], imgs['hero'][1]]},
            {'h': 1, 'c': [imgs['bg'], imgs['hero'][2]]},
            {'h': 1, 'c': [imgs['bg'], imgs['hero'][3]]}
        ],
        'cam': [{'f': 0, 'x': 80, 'y': 45, 'z': 1, 'a': 0}, {'f': 3, 'x': 104, 'y': 52, 'z': 1.25, 'a': 10}],
        'cameraTimeline': [{'f': 0, 'x': 80, 'y': 45, 'z': 1, 'a': 0}, {'f': 3, 'x': 104, 'y': 52, 'z': 1.25, 'a': 10}],
        'layerTimeline': {'1': {'keyframes': [{'f': 0, 'props': {'x': 0, 'y': 0}}, {'f': 3, 'props': {'x': 36, 'y': 12}}]}},
        'caps': [{'a': 0, 'b': 1, 't': 'HELLO'}],
        'flashes': [{'f': 1, 'c': '#ffffff'}]
    }]
}
page.set_input_files('#pif', {'name': 'render-contract.flipbook.json', 'mimeType': 'application/json', 'buffer': json.dumps(proj).encode('utf-8')})
page.wait_for_function("() => document.getElementById('info').textContent === 'Project opened'", timeout=15000)

page.evaluate("""() => {
  window.__hashCanvas = (c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let h = 2166136261;
    for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619);
    return (h >>> 0).toString(16) + ':' + c.width + 'x' + c.height;
  };
  window.__render = (sample, opts) => {
    const c = mk(), x = c.getContext('2d');
    const o = Object.assign({ bg: bg, cameras: CAM, caps: CAPS, flashes: SC[si].flashes || FLASHES }, opts || {});
    const note = window.AvaRender.renderFrame(x, SC[si], frames, sample, o);
    return { hash: window.__hashCanvas(c), data: c.toDataURL('image/png'), note };
  };
  window.__loadImage = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  window.__imgHash = async (src) => {
    const im = await window.__loadImage(src);
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    c.getContext('2d').drawImage(im, 0, 0);
    return window.__hashCanvas(c);
  };
  window.__blobURL = (b) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
  window.__origShow = window.show;
  window.__captureShow = () => { window.__captured = null; window.show = (el, msg, opts) => { window.__captured = { msg: msg, n: opts && opts.n, b: opts && opts.b, src: el && el.src ? el.src : null }; }; };
}""")

# --- sampling contract + determinism ---
info = page.evaluate("""() => {
  const direct = tin => { const out = { index: tin.index, tFloat: tin.tFloat }; return out; };
  const sMid = window.AvaRender.sampleAtTime(frames, 2 / 12, 12, 0, 3);
  const sStart = window.AvaRender.sampleAtTime(frames, 3 / 12, 12, 0, 3);
  const a = window.__render(1.5), b = window.__render(1.5), c = window.__render({ timeSec: 2 / 12, fps: 12, start: 0, end: 3 });
  const e = window.__render({ frame: 2 }), f = window.__render({ timeSec: 3 / 12, fps: 12, start: 0, end: 3 });
  const half = window.__render(1.5), zero = window.__render(0), one = window.__render(1);
  const v1 = window.__render(1.5, { mode: 'video-export' }), v2 = window.__render(1.5, { mode: 'preview-film' }), v3 = window.__render(1.5, { mode: 'png-seq' });
  const rv = window.AvaRender.resolveSample(frames, { tFloat: 1.5 });
  return {
    sMid: direct(sMid), sStart: direct(sStart), sMidContract: sMid.contract,
    a: a.hash, b: b.hash, c: c.hash, cNote: c.note, aNote: a.note,
    e: e.hash, f: f.hash,
    half: half.hash, zero: zero.hash, one: one.hash, halfNote: half.note,
    v1: v1.data, v2: v2.data, v3: v3.data, base: a.data,
    rv: { index: rv.index, tFloat: rv.tFloat, source: rv.source },
    camMid: window.AvaRender.cameraAt(SC[si], 1.5, { cameras: CAM }),
    layerMid: window.AvaRender.layerSample(SC[si], 1, 1.5)
  };
}""")
ok('mid-hold time resolves to frame 1 + tFloat 1.5', info['sMid'] == {'index': 1, 'tFloat': 1.5} and info['sMidContract'] == 'ava-render/1', info['sMid'])
ok('exact frame boundary time resolves to frame 2 + tFloat 2', info['sStart'] == {'index': 2, 'tFloat': 2.0}, info['sStart'])
ok('repeated render at same tFloat is bit-identical', info['a'] == info['b'], (info['a'], info['b']))
ok('time-sampled render equals direct tFloat render', info['a'] == info['c'] and info['cNote']['tFloat'] == 1.5 and info['cNote']['source'] == 'time', info['cNote'])
ok('frame render equals exact time-boundary render', info['e'] == info['f'], (info['e'], info['f']))
ok('fractional sample interpolates frame content/camera/layer', info['half'] != info['zero'] and info['half'] != info['one'] and abs(info['halfNote']['camera']['x'] - 92) < 1e-6 and abs(info['halfNote']['camera']['z'] - 1.125) < 1e-6, info['halfNote'])
ok('sample object reports interpolated camera + layer', abs(info['camMid']['x'] - 92) < 1e-6 and abs(info['layerMid']['props']['x'] - 18) < 1e-6, (info['camMid'], info['layerMid']))
ok('renderFrame normalizes tFloat sample', info['rv'] == {'index': 1, 'tFloat': 1.5, 'source': 'tFloat'}, info['rv'])
ok('video/film/png-seq modes share identical render data', info['v1'] == info['base'] and info['v2'] == info['base'] and info['v3'] == info['base'])

# --- preview playback uses the same path ---
page.evaluate("() => { window.__lastRenderContract = null; }")
page.click('#pl')
page.wait_for_function("() => window.__lastRenderContract && window.__lastRenderContract.mode === 'preview-playback'", timeout=5000)
page.click('#pl')
play_note = page.evaluate("() => window.__lastRenderContract")
ok('preview playback reports shared contract mode', play_note and play_note.get('contract') == 'ava-render/1' and play_note.get('mode') == 'preview-playback', play_note)

# --- Frame PNG (integer current frame) matches direct contract render ---
page.evaluate("""() => { window.__captureShow(); cur.f = 1; window.__lastRenderContract = null; document.getElementById('exportMenu').classList.add('open'); }""")
page.evaluate("() => document.getElementById('exp').click()")
page.wait_for_function("() => !!window.__captured", timeout=5000)
png_shot = page.evaluate("() => ({ src: window.__captured.src, n: window.__captured.n, note: window.__lastRenderContract })")
expected_png = page.evaluate("() => window.__render(1).data")
ok('Frame PNG equals direct tFloat=1 render', png_shot['src'] == expected_png, png_shot['n'])
ok('Frame PNG reports png-frame contract', png_shot['note'] and png_shot['note'].get('mode') == 'png-frame' and png_shot['note'].get('tFloat') == 1, png_shot['note'])

# --- Spritesheet cells equal direct per-frame renders ---
page.evaluate("""() => {
  window.__captureShow();
  const rf = document.getElementById('rf'), rt = document.getElementById('rt');
  rf.value = '1'; rt.value = '4'; rf.dispatchEvent(new Event('change', { bubbles: true })); rt.dispatchEvent(new Event('change', { bubbles: true }));
  document.getElementById('exportMenu').classList.add('open');
}""")
page.evaluate("() => document.getElementById('exs').click()")
page.wait_for_function("() => window.__captured && /^spritesheet-/.test(window.__captured.n || '')", timeout=15000)
sheet = page.evaluate("""async () => {
  const b64 = await window.__blobURL(window.__captured.b);
  const im = await window.__loadImage(b64);
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  const W = 160, H = 90, cols = Math.ceil(Math.sqrt(4));
  const hashes = [];
  for (let i = 0; i < 4; i++) {
    const cell = document.createElement('canvas'); cell.width = W; cell.height = H;
    const cx2 = cell.getContext('2d');
    cx2.drawImage(c, (i % cols) * W, Math.floor(i / cols) * H, W, H, 0, 0, W, H);
    hashes.push(window.__hashCanvas(cell));
  }
  return { hashes, size: [im.width, im.height], note: window.__lastRenderContract, msg: window.__captured.msg };
}""")
expected_frames = page.evaluate("() => [0, 1, 2, 3].map(f => window.__render(f).hash)")
ok('Spritesheet cells equal per-frame contract renders', sheet['hashes'] == expected_frames, (sheet['hashes'], expected_frames))
ok('Spritesheet reports spritesheet contract', sheet['note'] and sheet['note'].get('mode') == 'spritesheet' and sheet['note'].get('tFloat') == 3, sheet['note'])

# --- HTML playback embeds contract-rendered PNG frames (alpha mode => lossless) ---
page.evaluate("""() => { window.__captureShow(); const a = document.getElementById('expAlpha'); a.checked = true; document.getElementById('exportMenu').classList.add('open'); }""")
page.evaluate("() => document.getElementById('exhtml').click()")
page.wait_for_function("() => window.__captured && /^playback-/.test(window.__captured.n || '')", timeout=20000)
html_export = page.evaluate("""async () => ({
  text: await window.__captured.b.text(),
  msg: window.__captured.msg,
  n: window.__captured.n,
  note: window.__lastRenderContract
})""")
m = re.search(r'const imgs=(\[.*?\]); const holds=(\[.*?\]); const fps=(\d+);', html_export['text'], re.S)
ok('HTML playback contains embedded frames + holds', bool(m), html_export['text'][:120])
if m:
    html_imgs = json.loads(m.group(1))
    html_holds = json.loads(m.group(2))
    ok('HTML playback holds match frame holds', html_holds == [1, 2, 1, 1], html_holds)
    ok('HTML playback embeds one rendered image per frame', len(html_imgs) == 4, len(html_imgs))
    ok('HTML playback declares render contract meta', '<meta name="render-contract" content="ava-render/1">' in html_export['text'])
    html_hashes = [page.evaluate("async (s) => await window.__imgHash(s)", src) for src in html_imgs]
    expected_alpha = page.evaluate("() => [0, 1, 2, 3].map(f => window.__render(f, { alpha: true }).hash)")
    ok('HTML playback frame pixels equal alpha contract renders', html_hashes == expected_alpha, (html_hashes, expected_alpha))
ok('HTML export reports html-playback contract', html_export['note'] and html_export['note'].get('mode') == 'html-playback', html_export['note'])

# --- PNG sequence ZIP pixels equal per-frame contract renders ---
page.evaluate("""() => { window.__captureShow(); const a = document.getElementById('expAlpha'); a.checked = false; document.getElementById('exportMenu').classList.add('open'); }""")
page.evaluate("() => document.getElementById('exseq').click()")
page.wait_for_function("() => window.__captured && /^frames-seq-/.test(window.__captured.n || '')", timeout=20000)
seq = page.evaluate("""async () => ({
  b64: await window.__blobURL(window.__captured.b),
  note: window.__lastRenderContract,
  n: window.__captured.n
})""")
raw = base64.b64decode(seq['b64'].split(',', 1)[1])
z = zipfile.ZipFile(io.BytesIO(raw))
names = sorted(z.namelist())
png_names = [n for n in names if n.lower().endswith('.png')]
seq_hashes = []
for nm in png_names:
    data = z.read(nm)
    src = 'data:image/png;base64,' + base64.b64encode(data).decode('ascii')
    seq_hashes.append(page.evaluate("async (s) => await window.__imgHash(s)", src))
expected_seq = page.evaluate("() => [0, 1, 2, 3].map(f => window.__render(f).hash)")
ok('PNG sequence ZIP has one PNG per selected frame plus meta.json',
   names == ['frame_001.png', 'frame_002.png', 'frame_003.png', 'frame_004.png', 'meta.json'], names)
ok('PNG sequence pixels equal per-frame contract renders', seq_hashes == expected_seq, (seq_hashes, expected_seq))
ok('PNG sequence reports png-seq contract', seq['note'] and seq['note'].get('mode') == 'png-seq', seq['note'])

# --- SVG fractional frame: same tFloat, camera and layer timeline state ---
svg = page.evaluate("""() => {
  const out = window.__exportFrameSVG(1.5, { tFloat: 1.5 });
  const cam = window.AvaRender.cameraAt(SC[si], 1.5, { cameras: CAM });
  const ls = window.AvaRender.layerSample(SC[si], 1, 1.5);
  const mat = window.AvaTimeline.propsToMatrix(ls.props);
  const depth = +LM[1].depth;
  const off = [ (cam.x - W / 2) * (1 - depth), (cam.y - H / 2) * (1 - depth) ];
  const f = window.AvaShapes.fmt;
  return {
    svg: out,
    note: window.__lastRenderContract,
    expectedMatrix: 'matrix(' + f(mat[0]) + ' ' + f(mat[1]) + ' ' + f(mat[2]) + ' ' + f(mat[3]) + ' ' + f(mat[4] + off[0]) + ' ' + f(mat[5] + off[1]) + ')',
    cam: cam
  };
}""")
svg_txt = svg['svg']
ok('SVG declares render contract, tFloat and frame index', 'data-render-contract="ava-render/1"' in svg_txt and 'data-tfloat="1.5"' in svg_txt and 'data-frame-index="1"' in svg_txt)
ok('SVG export records svg-frame contract at tFloat 1.5', svg['note'] and svg['note'].get('mode') == 'svg-frame' and svg['note'].get('tFloat') == 1.5 and svg['note'].get('frameIndex') == 1, svg['note'])
ok('SVG camera transform matches contract camera at tFloat 1.5', 'rotate(5)' in svg_txt and 'scale(1.125)' in svg_txt and 'translate(-92 -48.5)' in svg_txt, re.findall(r'<g id="camera"[^>]*>', svg_txt))
ok('SVG Hero layer matrix matches contract layer sample + depth parallax', svg['expectedMatrix'] in svg_txt, svg['expectedMatrix'])
ok('SVG includes caption/flash overlay at fractional time', '<image id="overlay"' in svg_txt)
ok('SVG metadata matches canvas camera', abs(svg['note']['camera']['x'] - 92) < 1e-6 and abs(svg['note']['camera']['z'] - 1.125) < 1e-6, svg['note'])

page.evaluate("() => { window.show = window.__origShow; }")
ok('no page errors', not errors, errors)

browser.close()
p.stop()
passed = sum(1 for _, c, _ in checks if c)
print(f'RENDER CONTRACT SMOKE: {passed}/{len(checks)} PASS')
if passed != len(checks):
    raise SystemExit(1)
