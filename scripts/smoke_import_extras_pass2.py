"""Playwright smoke: Queue 51 Import extras pass 2.

Verifies real PSD layer decode (raw + RLE + hidden skip + pixel data),
PDF FlateDecode stream text extraction, rich AI/EPS text metadata, scene
layer creation via the Import file handler, audio library ingestion,
video routing to Pose Capture, and image props ingestion.
"""
import asyncio, base64, json, os, struct, zlib
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'


def ok(name, cond, detail=''):
    print(('PASS' if cond else 'FAIL') + ': ' + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond:
        raise SystemExit(1)


def be16(v): return struct.pack('>H', v & 0xffff)
def be32(v): return struct.pack('>I', v & 0xffffffff)


def build_psd():
    """Synthetic 6x4 RGB PSD: 2 visible layers (raw + RLE w/ unicode name) + hidden layer."""
    W, H = 6, 4
    layers = [
        dict(name='Red Block', unicode=None, rgba=[255, 0, 0, 128], w=3, h=2, top=0, left=0,
             opacity=128, blend=b'norm', flags=0, rle=False),
        dict(name='Blue Layer', unicode='Blue \u00c9', rgba=[10, 20, 240, 200], w=4, h=3, top=1, left=1,
             opacity=255, blend=b'mul ', flags=0, rle=True),
        dict(name='Hidden Guide', unicode=None, rgba=[9, 9, 9, 9], w=1, h=1, top=0, left=0,
             opacity=255, blend=b'norm', flags=0x02, rle=False),
    ]

    def channel_bytes(layer, val):
        n = layer['w'] * layer['h']
        if not layer['rle']:
            return be16(0) + bytes([val]) * n
        out = bytearray(be16(1))
        rows = []
        for _ in range(layer['h']):
            rows.append(bytes([257 - layer['w'], val]))
        for r in rows:
            out += be16(len(r))
        for r in rows:
            out += r
        return bytes(out)

    recs = []
    body = bytearray(be16(len(layers)))
    for d in layers:
        ch_ids = [-1, 0, 1, 2]
        ch_data = [channel_bytes(d, d['rgba'][3]), channel_bytes(d, d['rgba'][0]),
                   channel_bytes(d, d['rgba'][1]), channel_bytes(d, d['rgba'][2])]
        recs.append(ch_data)
        body += be32(d['top']) + be32(d['left']) + be32(d['top'] + d['h']) + be32(d['left'] + d['w'])
        body += be16(len(ch_ids))
        for cid, cd in zip(ch_ids, ch_data):
            body += be16(cid) + be32(len(cd))
        body += b'8BIM' + d['blend']
        body += bytes([d['opacity'] & 255, 0, d['flags'] & 255, 0])
        nb = d['name'].encode('latin1')
        name_part = bytes([len(nb)]) + nb
        while len(name_part) % 4:
            name_part += b'\x00'
        extra = bytearray(be32(0) + be32(0) + name_part)
        if d['unicode']:
            ub = b''.join(be16(ord(ch)) for ch in d['unicode'])
            luni = be32(len(d['unicode'])) + ub
            block = b'8BIM' + b'luni' + be32(len(luni)) + luni
            if len(block) % 2:
                block += b'\x00'
            extra += block
        body += be32(len(extra)) + extra
    for ch_data in recs:
        for cd in ch_data:
            body += cd
    layer_info = be32(len(body)) + body + be32(0)
    out = bytearray()
    out += b'8BPS' + be16(1) + b'\x00' * 6
    out += be16(3) + be32(H) + be32(W) + be16(8) + be16(3)
    out += be32(0) + be32(0)
    out += be32(len(layer_info)) + layer_info
    out += be16(0)  # raw composite
    out += bytes([10]) * (W * H) + bytes([200]) * (W * H) + bytes([30]) * (W * H)
    return bytes(out)


def build_pdf():
    content = b'BT /F1 18 Tf 72 700 Td (Compressed PDF Headline) Tj [(Part A) ( Part B)] TJ ET'
    comp = zlib.compress(content)
    return (b'%PDF-1.4\n1 0 obj\n<< /Length ' + str(len(comp)).encode() +
            b' /Filter /FlateDecode >>\nstream\n' + comp + b'\nendstream\nendobj\n%%EOF\n')


def be64(v):
    return struct.pack('>II', (v >> 32) & 0xffffffff, v & 0xffffffff)


def build_psb16():
    """Synthetic PSB v2 (large) 16-bit RGB 2x2 with one RGBA layer (raw channels)."""
    W = H = 2
    vals = {
        -1: [0xffff, 0xffff, 0xffff, 0xffff],
        0: [0xffff, 0x8000, 0x0000, 0x4000],
        1: [0x0000, 0x8000, 0xffff, 0x4000],
        2: [0x0a00, 0x1400, 0x1e00, 0x2800],
    }
    ids = [-1, 0, 1, 2]
    datas = [be16(0) + b''.join(be16(v) for v in vals[cid]) for cid in ids]
    body = bytearray(be16(1))
    body += be32(0) + be32(0) + be32(H) + be32(W)
    body += be16(len(ids))
    for cid, d in zip(ids, datas):
        body += be16(cid) + be64(len(d))
    body += b'8BIM' + b'norm' + bytes([255, 0, 0, 0])
    name = b'PSB Layer'
    name_part = bytes([len(name)]) + name
    while len(name_part) % 4:
        name_part += b'\x00'
    extra = be32(0) + be32(0) + name_part
    body += be32(len(extra)) + extra
    for d in datas:
        body += d
    lm = be64(len(body)) + body + be32(0)
    out = bytearray()
    out += b'8BPS' + be16(2) + b'\x00' * 6
    out += be16(4) + be32(H) + be32(W) + be16(16) + be16(3)
    out += be32(0) + be32(0)
    out += be64(len(lm)) + lm
    return bytes(out)


def build_pdf_tounicode():
    cmap = zlib.compress(b'begincmap 2 beginbfchar <01> <0048> <02> <0069> endbfchar endcmap')
    content = zlib.compress(b'BT /F1 12 Tf <0102> Tj ET')
    return (b'%PDF-1.5\n1 0 obj\n<< /Length ' + str(len(cmap)).encode() +
            b' /Filter /FlateDecode >>\nstream\n' + cmap +
            b'\nendstream\nendobj\n2 0 obj\n<< /Length ' + str(len(content)).encode() +
            b' /Filter /FlateDecode >>\nstream\n' + content + b'\nendstream\nendobj\n%%EOF\n')


def build_wav():
    # 0.25s mono 8kHz PCM16 sine-ish (simple constant waveform)
    sr = 8000
    n = sr // 4
    samples = b''.join(struct.pack('<h', 6000 if (i // 8) % 2 else -6000) for i in range(n))
    data_len = len(samples)
    hdr = (b'RIFF' + struct.pack('<I', 36 + data_len) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, sr, sr * 2, 2, 16) +
           b'data' + struct.pack('<I', data_len))
    return hdr + samples


def b64(data): return base64.b64encode(data).decode('ascii')


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, headless=True)
        context = await browser.new_context(viewport={'width': 1400, 'height': 900})
        page = await context.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(INDEX, wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(600)

        ok('import extras pass-2 module loaded', await page.evaluate(
            "() => !!(window.AvaImportExtras && window.AvaImportExtras.VERSION === 2 && window.AvaImportExtras.parsePSD && window.AvaImportExtras.importLayeredFile)"))
        ok('import file input accepts expanded formats', await page.evaluate(
            "() => { const a = (document.getElementById('importExtrasInput')||{}).accept || ''; return ['.psd','.ai','.pdf','.mp4','.wav','.ttf','.png'].every(x => a.includes(x)); }"))

        # 1. Real PSD layer decode in browser.
        psd_b64 = b64(build_psd())
        psd_res = await page.evaluate("""async (b64) => {
          const bin = atob(b64); const u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const res = await window.AvaImportExtras.importLayeredFile(u, 'layers.psd');
          const layers = [];
          for (const L of res.layers) {
            let px = null;
            if (L.dataUrl) {
              const img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = L.dataUrl; });
              const c = document.createElement('canvas'); c.width = L.width; c.height = L.height;
              const cx = c.getContext('2d'); cx.drawImage(img, 0, 0);
              const d = cx.getImageData(0, 0, 1, 1).data;
              px = [d[0], d[1], d[2], d[3]];
            }
            layers.push({ name: L.name, type: L.type, width: L.width, height: L.height, opacity: L.opacity, blend: L.blend, bounds: L.bounds, px });
          }
          return { width: res.width, height: res.height, layers, psd: res.psd };
        }""", psd_b64)
        ok('PSD decodes real layers (hidden skipped)', len(psd_res['layers']) == 2 and psd_res['layers'][0]['name'] == 'Red Block' and psd_res['layers'][1]['name'] == 'Blue \u00c9', psd_res)
        ok('PSD layer opacity/blend/bounds preserved', abs(psd_res['layers'][0]['opacity'] - 128 / 255) < 0.01 and psd_res['layers'][1]['blend'] == 'multiply' and psd_res['layers'][1]['bounds'] == {'top': 1, 'left': 1, 'bottom': 4, 'right': 5}, psd_res['layers'])
        ok('PSD layer pixels decoded (red block RGBA)', psd_res['layers'][0]['px'] == [255, 0, 0, 128], psd_res['layers'][0]['px'])
        ok('PSD RLE unicode layer pixels decoded', psd_res['layers'][1]['px'] == [10, 20, 240, 200], psd_res['layers'][1]['px'])
        ok('PSD metadata reports imported layer count/warnings array', psd_res['psd']['layerCount'] == 3 and psd_res['psd']['importedLayers'] == 2, psd_res['psd'])

        # 2. Import handler adds layered PSD to scene timeline.
        scene_before = await page.evaluate("() => ({ lm: LM.length, cs: frames[cur.f].c.length, fi: cur.f })")
        scene_res = await page.evaluate("""async (b64) => {
          const bin = atob(b64); const u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const file = new File([u], 'ui-layers.psd', { type: 'image/vnd.adobe.photoshop' });
          const out = await window.__importExtrasHandleFiles([file]);
          const li = LM.length - 1;
          const cv = frames[cur.f].c[li];
          let px = null;
          if (cv) { const d = cv.getContext('2d').getImageData(Math.round(W*0.5), Math.round(H*0.5), 1, 1).data; px = [d[0],d[1],d[2],d[3]]; }
          return { out, lm: LM.length, cs: frames[cur.f].c.length, names: LM.slice(-2).map(x => x.n), op: LM[LM.length-2].o, blend: LM[LM.length-2].blend, blend2: LM[LM.length-1].blend, px };
        }""", psd_b64)
        ok('Import handler creates scene layers + per-frame canvases', scene_res['lm'] == scene_before['lm'] + 2 and scene_res['cs'] == scene_before['cs'] + 2 and scene_res['names'] == ['Red Block', 'Blue \u00c9'], scene_res)
        ok('Imported PSD layer paints pixels on current frame canvas', scene_res['px'] is not None and scene_res['px'][3] > 0, scene_res)
        ok('Imported PSD layer opacity/blend applied to timeline layer', abs(scene_res['op'] - 128 / 255) < 0.01 and scene_res['blend'] == 'source-over' and scene_res['blend2'] == 'multiply', scene_res)

        # 3. PDF FlateDecode compressed stream text extraction.
        pdf_res = await page.evaluate("""async (b64) => {
          const bin = atob(b64); const u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const res = await window.AvaImportExtras.importLayeredFile(u, 'doc.pdf');
          return { width: res.width, height: res.height, items: res.aiInfo.textItems, inflated: res.aiInfo.inflatedStreams, streams: res.aiInfo.streams, texts: res.textObjects.map(t => t.text), layers: res.layers.length, warn: res.warning };
        }""", b64(build_pdf()))
        ok('PDF FlateDecode stream inflated and text extracted', pdf_res['inflated'] == 1 and 'Compressed PDF Headline' in pdf_res['items'] and 'Part A Part B' in pdf_res['items'], pdf_res)
        ok('PDF text objects positioned for scene import', len(pdf_res['texts']) == 2 and pdf_res['layers'] == 1 and 'Decoded 1 compressed' in pdf_res['warn'], pdf_res)

        # 4. Rich AI/EPS token metadata.
        eps_b64 = b64(('%!PS-Adobe-3.0\n/F1 24 Tf\n1 0 0 1 120 300 Tm\n(Escaped \\(paren\\)) Tj\n[(Com) -20 (bined)] TJ\nBT /F2 14 Tf 40 60 Td (Moved) Tj ET\n10 10 m 20 20 l S\n/Im1 Do\n').encode('latin1'))
        ai_res = await page.evaluate("""async (b64) => {
          const bin = atob(b64); const u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const res = await window.AvaImportExtras.importLayeredFile(u, 'art.eps');
          const info = res.aiInfo;
          return { items: info.textItems, fonts: info.fonts, runs: info.textRuns, paths: info.pathCount, images: info.imageCount,
                   objs: res.textObjects.map(t => ({ text: t.text, x: t.x, y: t.y, size: t.size, font: t.font })) };
        }""", eps_b64)
        ok('AI/EPS rich text strings decoded (escapes + TJ arrays)', ai_res['items'] == ['Escaped (paren)', 'Combined', 'Moved'], ai_res)
        ok('AI/EPS fonts + text positions metadata captured', 'F1' in ai_res['fonts'] and 'F2' in ai_res['fonts'] and ai_res['runs'][0]['font'] == 'F1' and ai_res['runs'][0]['size'] == 24 and ai_res['runs'][0]['x'] == 120 and ai_res['runs'][0]['y'] == 300, ai_res)
        ok('AI/EPS path/image counters + scene text objects', ai_res['paths'] == 2 and ai_res['images'] == 1 and len(ai_res['objs']) == 3, ai_res)

        # 5. Audio import routes to FX clip + audio asset library.
        audio_res = await page.evaluate("""async (b64) => {
          const bin = atob(b64); const u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const file = new File([u], 'tone.wav', { type: 'audio/wav' });
          const fxBefore = FX.length, libBefore = window.__audioLibList().length;
          const res = await window.AvaImportExtras.importAssetIntoLibrary(file);
          const lib = window.__audioLibList();
          return { fxBefore, fxAfter: FX.length, libBefore, libAfter: lib.length, cat: res.category, aId: res.item.aId,
                   libId: res.libraryId, libDuration: lib.length ? lib[lib.length - 1].dur : 0, libName: lib.length ? lib[lib.length - 1].n : '' };
        }""", b64(build_wav()))
        ok('Audio import creates FX clip + audio library asset', audio_res['fxAfter'] == audio_res['fxBefore'] + 1 and audio_res['libAfter'] == audio_res['libBefore'] + 1 and audio_res['cat'] == 'audio' and audio_res['aId'] == audio_res['libId'] and audio_res['libName'] == 'tone.wav', audio_res)
        ok('Imported WAV decoded with duration', audio_res['libDuration'] > 0.15, audio_res)

        # 6. Video import routes to Pose Capture reference.
        video_res = await page.evaluate("""async () => {
          const file = new File([new Uint8Array([0,0,0,24,102,116,121,112])], 'ref.mp4', { type: 'video/mp4' });
          const res = await window.AvaImportExtras.importAssetIntoLibrary(file);
          await new Promise(r => setTimeout(r, 150));
          const st = window.__poseCapture && window.__poseCapture.state;
          return { cat: res.category, routed: res.routedTo, stateKind: st && st.sourceKind, modalOpen: !!document.querySelector('#poseCapModal.open, #poseCapModal[style*="flex"]') };
        }""")
        ok('Video import routes to Pose Capture reference viewer', video_res['cat'] == 'video' and video_res['routed'] == 'pose-capture' and video_res['stateKind'] == 'video', video_res)

        # 7. Image props import stores project-saveable canvas.
        img_res = await page.evaluate("""async () => {
          const src = document.createElement('canvas'); src.width = 8; src.height = 5;
          const cx = src.getContext('2d'); cx.fillStyle = '#00ff00'; cx.fillRect(0, 0, 8, 5);
          const blob = await new Promise(r => src.toBlob(r, 'image/png'));
          const file = new File([blob], 'green-card.png', { type: 'image/png' });
          const before = PROPS.length;
          const res = await window.AvaImportExtras.importAssetIntoLibrary(file);
          const p = res.item;
          let px = null;
          if (p && p.c && p.c.getContext) { const d = p.c.getContext('2d').getImageData(1, 1, 1, 1).data; px = [d[0],d[1],d[2],d[3]]; }
          return { cat: res.category, name: p && p.n, isCanvas: !!(p && p.c && typeof p.c.getContext === 'function'), before, after: PROPS.length, px };
        }""")
        ok('Image import adds serializable canvas prop', img_res['cat'] == 'props' and img_res['name'] == 'green-card' and img_res['isCanvas'] and img_res['after'] == img_res['before'] + 1 and img_res['px'] == [0, 255, 0, 255], img_res)

        # 7b. PSB v2 16-bit import decodes pixels.
        psb_res = await page.evaluate("""async (b64) => {
          const bin = atob(b64); const u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const res = await window.AvaImportExtras.importLayeredFile(u, 'large.psb');
          let px = null;
          if (res.layers[0] && res.layers[0].dataUrl) {
            const img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = res.layers[0].dataUrl; });
            const c = document.createElement('canvas'); c.width = 2; c.height = 2;
            const cx = c.getContext('2d'); cx.drawImage(img, 0, 0);
            const d = cx.getImageData(0, 0, 1, 1).data;
            px = [d[0], d[1], d[2], d[3]];
          }
          return { w: res.width, h: res.height, format: res.format, layers: res.layers.length, name: res.layers[0] && res.layers[0].name, px, psd: res.psd };
        }""", b64(build_psb16()))
        ok('PSB v2 16-bit layer import decodes pixels', psb_res['w'] == 2 and psb_res['h'] == 2 and psb_res['layers'] == 1 and psb_res['name'] == 'PSB Layer' and psb_res['psd']['version'] == 2 and psb_res['px'] == [255, 0, 10, 255], psb_res)

        # 7c. EPS vector import creates editable vector shapes on the new layer.
        vec_res = await page.evaluate("""async () => {
          const enc = new TextEncoder();
          const src = '1 0 0 rg 10 20 100 50 re f\\n0 0 1 RG 2 w 0 0 m 50 50 l 100 100 l S\\n';
          const file = new File([enc.encode(src)], 'vector-art.eps');
          const lmBefore = LM.length;
          const out = await window.__importExtrasHandleFiles([file]);
          const li = LM.length - 1;
          const shapes = (frames[cur.f].v && frames[cur.f].v[li]) || [];
          window.render && window.render();
          return { lmBefore, lmAfter: LM.length, count: shapes.length, fillShape: shapes[0], strokeShape: shapes[1], out };
        }""")
        vs0 = vec_res['fillShape'] or {}
        vs1 = vec_res['strokeShape'] or {}
        ok('EPS vector import adds editable vector shapes layer', vec_res['lmAfter'] == vec_res['lmBefore'] + 1 and vec_res['count'] == 2 and vs0.get('closed') is True and vs0.get('fill') == '#ff0000' and len(vs0.get('p') or []) == 4, vec_res)
        ok('EPS vector stroke shape keeps color/width/points', vs1.get('c') == '#0000ff' and vs1.get('closed') is False and len(vs1.get('p') or []) == 3 and vs1.get('w', 0) >= 1, vec_res)

        # 7d. Compressed ToUnicode CMap maps custom PDF font codes to text objects.
        pdfu_res = await page.evaluate("""async (b64) => {
          const bin = atob(b64); const u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const res = await window.AvaImportExtras.importLayeredFile(u, 'font-map.pdf');
          return { items: res.aiInfo.textItems, cmaps: res.aiInfo.cmapCount, texts: res.textObjects.map(t => t.text), warn: res.warning };
        }""", b64(build_pdf_tounicode()))
        ok('PDF ToUnicode CMap maps embedded font text', pdfu_res['cmaps'] == 1 and pdfu_res['items'] == ['Hi'] and pdfu_res['texts'] == ['Hi'] and 'ToUnicode' in pdfu_res['warn'], pdfu_res)

        # 8. Errors are explicit for unsupported/empty inputs.
        err_res = await page.evaluate("""async () => {
          let msg = '';
          try { await window.AvaImportExtras.importLayeredFile(new Uint8Array([1,2,3]), 'x.txt'); } catch (e) { msg = e.message; }
          return msg;
        }""")
        ok('Unsupported layered format reports clear error', 'Unsupported layered format' in err_res, err_res)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND', 'Video failed to load')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0, bad[:3])
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
