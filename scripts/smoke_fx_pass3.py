"""Smoke: filter stack / color effects pass 3 (post-57 C18).

Covers drag-drop filter stack reorder, motion-blur stack item (separate from the
legacy velocity blur controls), keyframeable color effect params with RGB
interpolation, named color/animation preset library (built-in apply, save,
export, import), SVG filter export for supported stacks, raster fallback for
unsupported filters, and pack/unpack round-trip for color keys and presets.
"""
import asyncio, json, os, tempfile
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'


def ok(name, cond):
    print(('PASS' if cond else 'FAIL') + ': ' + name)
    if not cond:
        raise SystemExit(1)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, headless=True)
        context = await browser.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
        page = await context.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(INDEX, wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(400)
        await page.click('.phase-tabs button[data-phase="phase-fx"]')
        await page.wait_for_timeout(150)

        ok('pass 3 controls exist', await page.evaluate("""() => !!(document.getElementById('fxStackAdd') && document.getElementById('fxColorPreset') && document.getElementById('fxColorPresetSave') && document.getElementById('fxColorPresetExport') && document.getElementById('fxColorPresetImport') && document.getElementById('mblur') && window.AvaFxParity)"""))

        # Ensure 7 frames and paint a green test rect on every frame for the active layer.
        await page.evaluate("""() => {
          while (frames.length < 7) {
            const src = frames[frames.length - 1];
            const cp = Object.assign({}, src);
            cp.c = src.c.map(cv => { const n = document.createElement('canvas'); n.width = cv.width; n.height = cv.height; n.getContext('2d').drawImage(cv, 0, 0); return n; });
            cp.rig = JSON.parse(JSON.stringify(src.rig || {}));
            cp.v = JSON.parse(JSON.stringify(src.v || {}));
            frames.push(cp);
          }
          cur.f = 0; cur.l = 0;
          frames.forEach(fr => {
            const c = fr.c[cur.l].getContext('2d');
            c.clearRect(0, 0, W, H); c.fillStyle = '#00cc55'; c.fillRect(150, 110, 110, 100);
          });
          const m = LM[cur.l];
          m.fxStack = []; if (window.__fxStackSyncFlat) __fxStackSyncFlat(m);
          if (window.__fxStackAfterEdit) __fxStackAfterEdit(m, true);
          render();
        }""")
        await page.wait_for_timeout(100)

        # 1) Drag-drop reorder of stack rows (without clicking up/down buttons).
        await page.evaluate("""() => {
          const add = (v) => { const a = document.getElementById('fxStackAdd'); a.value = v; a.dispatchEvent(new Event('change', { bubbles: true })); };
          add('blur'); add('shadow');
        }""")
        await page.wait_for_timeout(120)
        order0 = await page.evaluate("() => LM[cur.l].fxStack.map(x => x.type).join(',')")
        ok('stack starts blur,shadow before drag', order0 == 'blur,shadow')
        drag = await page.evaluate("""() => {
          const rows = [...document.querySelectorAll('#fxStackList .fxStackRow')];
          const src = rows.find(r => r.dataset.fxType === 'shadow');
          const dst = rows.find(r => r.dataset.fxType === 'blur');
          const dt = new DataTransfer();
          src.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
          dst.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
          dst.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
          src.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: dt }));
          return { rowsDraggable: src.draggable === true, order: LM[cur.l].fxStack.map(x => x.type).join(',') };
        }""")
        await page.wait_for_timeout(120)
        ok('drag-drop reorders stack rows', drag['rowsDraggable'] is True and drag['order'] == 'shadow,blur')
        orderAfter = await page.evaluate("() => LM[cur.l].fxStack.map(x => x.type).join(',')")
        ok('drag-drop order persists after re-render', orderAfter == 'shadow,blur')

        # 2) Motion blur as an explicit stack item (amount + angle), separate from legacy #mblur.
        await page.evaluate("""() => {
          const m = LM[cur.l]; m.fxStack = []; m.fxStack.push({ id: 'fx_keep', type: 'shadow', on: true, dx: 0, dy: 0, blur: 0, color: '#000000', alpha: 0 });
          __fxStackAfterEdit(m, true); render();
          window.__mbBefore = Array.from(cx.getImageData(280, 150, 1, 1).data);
        }""")
        await page.select_option('#fxStackAdd', 'mblur')
        await page.wait_for_timeout(100)
        mbInfo = await page.evaluate("""() => {
          const m = LM[cur.l]; const row = document.querySelector('#fxStackList .fxStackRow[data-fx-type="mblur"]');
          return { hasRow: !!row, hasAmt: !!(row && row.querySelector('[data-fx-key="amt"]')), hasAngle: !!(row && row.querySelector('[data-fx-key="angle"]')), legacy: !!document.getElementById('mblur') && document.getElementById('mblur').value !== undefined, type: m.fxStack[1] && m.fxStack[1].type };
        }""")
        ok('motion blur stack item added with amount/angle fields', mbInfo['hasRow'] and mbInfo['hasAmt'] and mbInfo['hasAngle'] and mbInfo['type'] == 'mblur' and mbInfo['legacy'])
        await page.evaluate("""() => {
          const row = document.querySelector('#fxStackList .fxStackRow[data-fx-type="mblur"]');
          const amt = row.querySelector('[data-fx-key="amt"]'); amt.value = '14'; amt.dispatchEvent(new Event('input', { bubbles: true }));
          const ang = row.querySelector('[data-fx-key="angle"]'); ang.value = '0'; ang.dispatchEvent(new Event('input', { bubbles: true }));
          render();
        }""")
        await page.wait_for_timeout(120)
        mbPix = await page.evaluate("""() => {
          const d = Array.from(cx.getImageData(280, 150, 1, 1).data);
          const m = LM[cur.l]; const it = m.fxStack.find(x => x.type === 'mblur');
          return { d, amt: it && it.amt, angle: it && it.angle, before: window.__mbBefore, legacyUnchanged: document.getElementById('mblur').value === '0' || +document.getElementById('mblur').value === (+m.blur || 0) };
        }""")
        ok('motion blur stack item smears pixels in direction', mbPix['amt'] == 14 and mbPix['angle'] == 0 and mbPix['d'] != mbPix['before'] and mbPix['d'][3] > 0)
        ok('legacy mblur slider stays separate', mbPix['legacyUnchanged'] is True)

        # 3) Named color/animation preset library: built-in apply, save, export, import.
        opts = await page.evaluate("() => [...document.querySelectorAll('#fxColorPreset option')].map(o => o.value)")
        ok('named preset select lists built-ins', 'Noir' in opts and 'Cyberpunk' in opts and 'Action Blur' in opts)
        await page.evaluate("() => { document.getElementById('fxColorPreset').value = 'Cyberpunk'; document.getElementById('fxColorPreset').dispatchEvent(new Event('change', { bubbles: true })); }")
        await page.wait_for_timeout(120)
        cy = await page.evaluate("() => (LM[cur.l].fxStack || []).map(x => x.type)")
        ok('built-in Cyberpunk preset applies stack combo', cy == ['adjust', 'tint', 'glow'])
        await page.evaluate("""() => {
          window.prompt = () => 'Smoke Look';
          const m = LM[cur.l]; m.fxStack = [{ id: 's1', type: 'tint', on: true, color: '#ff6600', amt: 40 }];
          __fxStackAfterEdit(m, true);
        }""")
        await page.wait_for_timeout(100)
        await page.click('#fxColorPresetSave')
        await page.wait_for_timeout(150)
        saved = await page.evaluate("() => ({ names: __getFxColorPresets().map(p => p.name), opts: [...document.querySelectorAll('#fxColorPreset option')].map(o => o.value), val: document.getElementById('fxColorPreset').value })")
        ok('save stores custom named preset and updates select', 'Smoke Look' in saved['names'] and 'Smoke Look' in saved['opts'] and saved['val'] == 'Smoke Look')

        async with page.expect_download() as dl_info:
            await page.evaluate("() => document.getElementById('fxColorPresetExport').click()")
        download = await dl_info.value
        dl_path = await download.path()
        exported = json.loads(open(dl_path, encoding='utf-8').read())
        ok('export downloads flipbook-color-presets.json', download.suggested_filename == 'flipbook-color-presets.json' and exported.get('type') == 'flipbook-color-presets' and any(p.get('name') == 'Smoke Look' for p in exported.get('presets', [])))
        imp_payload = {
            'version': 1, 'type': 'flipbook-color-presets',
            'presets': [
                {'name': 'Imported Duo', 'category': 'color', 'stack': [{'type': 'tint', 'color': '#00aaff', 'amt': 25}, {'type': 'adjust', 'sat': 120, 'hue': 0, 'bri': 100, 'con': 110, 'inv': False}]},
                {'name': 'Imported Drift', 'category': 'animation', 'stack': [{'type': 'mblur', 'amt': 12, 'angle': 20}]}
            ]
        }
        imp_path = os.path.join(tempfile.gettempdir(), 'flipbook_smoke_color_presets.json')
        with open(imp_path, 'w', encoding='utf-8') as f:
            json.dump(imp_payload, f)
        await page.set_input_files('#fxColorPresetFile', imp_path)
        await page.wait_for_timeout(200)
        imported = await page.evaluate("() => ({ names: __getFxColorPresets().map(p => p.name), opts: [...document.querySelectorAll('#fxColorPreset option')].map(o => o.value) })")
        ok('import merges custom presets and refreshes select', 'Imported Duo' in imported['names'] and 'Imported Drift' in imported['names'] and 'Imported Duo' in imported['opts'] and 'Smoke Look' in imported['names'])
        await page.evaluate("() => { const m = LM[cur.l]; m.fxStack = [{ id: 's2', type: 'tint', on: true, color: '#123456', amt: 50 }]; __fxStackAfterEdit(m, true); }")
        await page.wait_for_timeout(80)
        await page.evaluate("() => __applyFxColorPreset('Imported Drift', 'replace', true)")
        drift = await page.evaluate("() => LM[cur.l].fxStack.map(x => x.type)")
        ok('named imported animation preset applies', drift == ['mblur'])
        await page.evaluate("() => { const m = LM[cur.l]; m.fxStack = []; if (window.__fxStackAfterEdit) __fxStackAfterEdit(m, true); }")
        await page.wait_for_timeout(80)

        # 4) Keyframeable color param: tint.color with RGB interpolation.
        await page.select_option('#fxStackAdd', 'tint')
        await page.wait_for_timeout(100)
        await page.evaluate("""() => {
          cur.f = 0;
          const row = document.querySelector('#fxStackList .fxStackRow[data-fx-type="tint"]');
          const col = row.querySelector('[data-fx-key="color"]'); col.value = '#ff0000'; col.dispatchEvent(new Event('input', { bubbles: true }));
          const amt = row.querySelector('[data-fx-key="amt"]'); amt.value = '100'; amt.dispatchEvent(new Event('input', { bubbles: true }));
          render();
        }""")
        await page.wait_for_timeout(100)
        colorKeyBtn = await page.evaluate("() => !!document.querySelector('#fxStackList .fxStackRow[data-fx-type=\"tint\"] [data-fx-act=\"key\"][data-fx-param=\"color\"]')")
        ok('color param row has diamond key button', colorKeyBtn is True)
        await page.evaluate("() => document.querySelector('#fxStackList .fxStackRow[data-fx-type=\"tint\"] [data-fx-act=\"key\"][data-fx-param=\"color\"]').click()")
        await page.wait_for_timeout(120)
        k0 = await page.evaluate("""() => { const id = LM[cur.l].fxStack.find(x => x.type === 'tint').id; return { v: __tlFxParamKeyAt(0, cur.l, id, 'color'), raw: AvaTimeline.layerKeyAt(SC[si], cur.l, 0).props['fx.' + id + '.color'] }; }""")
        ok('color diamond keys tint.color at frame 0', k0['v'] == '#ff0000' and k0['raw'] == '#ff0000')

        await page.evaluate("""() => {
          cur.f = 6;
          const row = document.querySelector('#fxStackList .fxStackRow[data-fx-type="tint"]');
          const col = row.querySelector('[data-fx-key="color"]'); col.value = '#0000ff'; col.dispatchEvent(new Event('input', { bubbles: true }));
          render();
        }""")
        await page.wait_for_timeout(100)
        await page.evaluate("() => document.querySelector('#fxStackList .fxStackRow[data-fx-type=\"tint\"] [data-fx-act=\"key\"][data-fx-param=\"color\"]').click()")
        await page.wait_for_timeout(120)
        tinfo = await page.evaluate("""() => {
          const m = LM[cur.l]; const id = m.fxStack.find(x => x.type === 'tint').id;
          const tr = AvaTimeline.getLayerTrack(SC[si], cur.l);
          const s3 = AvaTimeline.sampleLayerTrack(tr, 3).props['fx.' + id + '.color'];
          const s2 = AvaTimeline.sampleLayerTrack(tr, 2).props['fx.' + id + '.color'];
          return { k6: __tlFxParamKeyAt(6, cur.l, id, 'color'), s3, s2, id };
        }""")
        ok('color keys on two frames interpolate linearly in RGB', tinfo['k6'] == '#0000ff' and tinfo['s3'] == '#800080' and tinfo['s2'] == '#aa0055')

        pix = await page.evaluate("""() => {
          const read = (f) => { cur.f = f; render(); return Array.from(cx.getImageData(200, 160, 1, 1).data); };
          return { f0: read(0), f3: read(3), f6: read(6) };
        }""")
        ok('rendered frame reflects animated tint color', pix['f0'] != pix['f3'] and pix['f3'] != pix['f6'] and pix['f0'] != pix['f6'])

        # 5) SVG filter export: supported stack emits <filter> defs, unsupported stack rasterizes layer.
        await page.evaluate("""() => {
          cur.f = 0; const m = LM[cur.l];
          m.fxStack = [
            { id: 'e1', type: 'blur', on: true, r: 4 },
            { id: 'e2', type: 'tint', on: true, color: '#ff6600', amt: 30 },
            { id: 'e3', type: 'shadow', on: true, dx: 5, dy: 5, blur: 3, color: '#000000', alpha: 0.6 }
          ];
          __fxStackAfterEdit(m, true); render();
        }""")
        await page.wait_for_timeout(100)
        svg1 = await page.evaluate("() => __exportFrameSVG(0)")
        ok('SVG export maps supported stack to SVG filter', ('<filter id="lxfx' in svg1 or '<filter id="' in svg1) and 'feGaussianBlur' in svg1 and 'feComponentTransfer' in svg1 and 'data-fx-svg="blur,tint,shadow"' in svg1 and ('data-fx-svg-unsupported' not in svg1) and ('data-fx-raster="1"' not in svg1))

        await page.evaluate("""() => {
          const m = LM[cur.l];
          m.fxStack.push({ id: 'e4', type: 'chroma', on: true, shift: 4 });
          __fxStackAfterEdit(m, true); render();
        }""")
        await page.wait_for_timeout(100)
        svg2 = await page.evaluate("() => __exportFrameSVG(0)")
        ok('SVG export rasterizes layer when unsupported filters present', 'data-fx-raster="1"' in svg2 and 'data-fx-raster-stack="blur,tint,shadow,chroma"' in svg2 and 'data-fx-svg-unsupported="chroma"' in svg2 and 'data:image/png' in svg2)

        # Unsupported stack on a layer without cached canvas keeps SVG supported approx + partial warning.
        svg3 = await page.evaluate("""() => {
          const li = cur.l; const fr = frames[cur.f];
          const saved = fr.c[li]; const savedV = fr.v && fr.v[li];
          fr.c[li] = null;
          if (!fr.v) fr.v = {};
          fr.v[li] = [{ p: [[100,100,.6,0,0,0,0,'corner'],[260,100,.6,0,0,0,0,'corner'],[260,220,.6,0,0,0,0,'corner'],[100,220,.6,0,0,0,0,'corner']], closed: true, c: '#16202b', w: 4, fill: '#ff0000' }];
          try { return __exportFrameSVG(0); } finally { fr.c[li] = saved; if (savedV === undefined) delete fr.v[li]; else fr.v[li] = savedV; }
        }""")
        ok('SVG export partial fallback metadata for raster-less layer', 'data-fx-raster="1"' in svg3 and 'data-fx-raster-fallback="partial"' in svg3 and 'data-fx-svg-unsupported="chroma"' in svg3)

        # 6) pack/unpack round-trip for color keys, motion blur stack item and preset library.
        rt = await page.evaluate("""async () => {
          const m = LM[cur.l];
          const k0p = (AvaTimeline.layerKeyAt(SC[si], cur.l, 0).props || {});
          const colorKey = Object.keys(k0p).find(k => k.indexOf('fx.') === 0 && k.slice(-6) === '.color');
          const idT = colorKey ? colorKey.slice(3, -6) : (function () { const t = (m.fxStack || []).find(x => x.type === 'tint'); return t ? t.id : 'r1'; })();
          m.fxStack = [
            { id: idT, type: 'tint', on: true, color: '#ff0000', amt: 100 },
            { id: 'r2', type: 'mblur', on: true, amt: 9, angle: 15 }
          ];
          __fxStackAfterEdit(m, true);
          const beforeKeys = {
            k0: AvaTimeline.layerKeyAt(SC[si], cur.l, 0).props['fx.' + idT + '.color'],
            k6: AvaTimeline.layerKeyAt(SC[si], cur.l, 6).props['fx.' + idT + '.color']
          };
          const beforePresets = __getFxColorPresets().map(p => p.name).sort();
          const packed = pack();
          const li = cur.l;
          __setFxColorPresets([]);
          LM[li].fxStack = [];
          await unpack(packed);
          const afterPresets = __getFxColorPresets().map(p => p.name).sort();
          return {
            beforeKeys, beforePresets, afterPresets,
            afterKeys: {
              k0: AvaTimeline.layerKeyAt(SC[si], li, 0).props['fx.' + idT + '.color'],
              k6: AvaTimeline.layerKeyAt(SC[si], li, 6).props['fx.' + idT + '.color']
            },
            stack: (LM[li].fxStack || []).map(x => x.type + ':' + (x.amt != null ? x.amt : x.amt === 0 ? 0 : ''))
          };
        }""")
        ok('pack/unpack preserves color keyframes and motion blur stack item', rt['beforeKeys'] == rt['afterKeys'] and rt['afterKeys']['k0'] == '#ff0000' and rt['afterKeys']['k6'] == '#0000ff' and any(s.startswith('mblur:9') for s in rt['stack']))
        ok('pack/unpack preserves custom color/animation presets', rt['beforePresets'] == rt['afterPresets'] and 'Smoke Look' in rt['afterPresets'] and 'Imported Drift' in rt['afterPresets'])

        ok('no page errors', len(errs) == 0)
        print('ALL FX PASS 3 SMOKE TESTS PASSED')
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())

