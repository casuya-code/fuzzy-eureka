"""Playwright smoke: palette/swatches, recent colors, cross-project palette/style
import/export and named saved tool styles (queue 38 pass 1).

Covers:
- Default + saved palettes, +Color/Clear/right-click swatch removal, recent colors
  updated from color picker, text fill/stroke and swatch clicks.
- Named palette save/load/delete via UI, persisted in pack()/packAsync() and restored
  by unpack().
- Saved styles capture/apply across brush + text controls, overwrite, delete, and
  project round-trip (styles in pack()).
- Palette export JSON includes palettes/recent/swatches/styles; import merges all.
"""
import json
import os

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHECKS = []
errors = []


def ok(name, cond, detail=''):
    CHECKS.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
            headless=True,
        )
        ctx = browser.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
        page = ctx.new_page()
        page.on('pageerror', lambda exc: errors.append(getattr(exc, 'stack', str(exc))))
        page.goto(HTML, wait_until='load')
        page.wait_for_function('() => !!window.__flipbookBooted')

        boot = page.evaluate("""() => ({
          palApi: typeof window.__getColorPalettes === 'function' && typeof window.__setColorPalettes === 'function',
          styleApi: typeof window.__getStylePresets === 'function' && typeof window.__setStylePresets === 'function'
                    && typeof window.__styleCapture === 'function' && typeof window.__styleApply === 'function',
          ui: !!document.getElementById('swPalSel') && !!document.getElementById('styleSel') && !!document.getElementById('styleSave')
              && !!document.getElementById('styleDel') && !!document.getElementById('swPalExport') && !!document.getElementById('swPalImport'),
          palettes: (window.__getColorPalettes ? window.__getColorPalettes() : []).map(p => p.name),
          swatches: [...document.querySelectorAll('#sw span')].map(s => s.title),
          recent: [...document.querySelectorAll('#swRecent span')].length
        })""")
        ok('palette/style APIs and controls exist', boot['palApi'] and boot['styleApi'] and boot['ui'], boot)
        ok('built-in palette presets are available (Classic/Skin tones/Nature)',
           all(n in boot['palettes'] for n in ['Classic', 'Skin tones', 'Nature']), boot['palettes'])
        ok('base swatches render and Recent row starts empty', len(boot['swatches']) >= 12 and boot['recent'] == 0, boot)

        # ---- recent colors from color picker + text fill/stroke + swatch clicks ----
        page.evaluate("""() => {
          const setInput = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', {bubbles:true})); };
          setInput('col', '#123456');
        }""")
        rec = page.evaluate("""() => ({
          color: color, col: document.getElementById('col').value,
          recent: [...document.querySelectorAll('#swRecent span')].map(s => s.title.split(' ')[0]),
          stored: JSON.parse(localStorage.getItem('fb.recentColors') || '[]')
        })""")
        ok('color picker updates current color and Recent row',
           rec['color'] == '#123456' and rec['col'] == '#123456' and rec['recent'][0] == '#123456' and '#123456' in rec['stored'], rec)

        page.evaluate("""() => {
          const setInput = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', {bubbles:true})); };
          setInput('txtFill', '#aa1122'); setInput('txtStroke', '#22bb33');
        }""")
        rec2 = page.evaluate("[...document.querySelectorAll('#swRecent span')].map(s => s.title.split(' ')[0])")
        ok('text fill/stroke color inputs share the Recent row',
           rec2[:2] == ['#22bb33', '#aa1122'] and '#123456' in rec2, rec2)

        # click a saved base swatch => applies color
        page.evaluate("document.querySelector('#sw span[title^=\"#e5484d\"]').click()")
        after = page.evaluate("() => ({ color: color, col: document.getElementById('col').value, recent: [...document.querySelectorAll('#swRecent span')].map(s => s.title.split(' ')[0]) })")
        ok('clicking a swatch applies it to all tools and records it as recent',
           after['color'] == '#e5484d' and after['col'] == '#e5484d' and after['recent'][0] == '#e5484d', after)

        # click a recent swatch => applies color
        page.evaluate("""() => {
          const el = [...document.querySelectorAll('#swRecent span')].find(s => s.title.startsWith('#123456'));
          el.click();
        }""")
        after2 = page.evaluate("() => ({ color: color, col: document.getElementById('col').value })")
        ok('clicking a Recent color applies it', after2['color'] == '#123456' and after2['col'] == '#123456', after2)

        # ---- +Color adds, right-click removes, Clear clears ----
        page.evaluate("document.getElementById('swAdd').click()")
        added = page.evaluate("() => ({ saved: [...document.querySelectorAll('#sw span')].map(s => s.title), color: color })")
        ok('+Color saves the current color as a palette swatch',
           any(t.startswith('#123456') for t in added['saved']) and len(added['saved']) == len(boot['swatches']) + 1, added)

        page.evaluate("""() => {
          const el = [...document.querySelectorAll('#sw span')].find(s => s.title.startsWith('#123456'));
          el.dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true}));
        }""")
        removed = page.evaluate("[...document.querySelectorAll('#sw span')].map(s => s.title)")
        ok('right-click removes a saved swatch (base presets stay)', not any(t.startswith('#123456') for t in removed) and len(removed) == len(boot['swatches']), removed)

        page.evaluate("""() => {
          const setInput = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', {bubbles:true})); };
          setInput('col', '#654321'); document.getElementById('swAdd').click();
        }""")
        page.evaluate("document.getElementById('swClear').click()")
        cleared = page.evaluate("[...document.querySelectorAll('#sw span')].map(s => s.title)")
        ok('Clear removes all saved swatches but keeps base presets', len(cleared) == len(boot['swatches']) and not any('#654321' in t for t in cleared), cleared)

        # ---- named palette save/load/delete via UI ----
        page.evaluate("""() => {
          const setInput = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', {bubbles:true})); };
          setInput('col', '#123456'); document.getElementById('swAdd').click();
          window.prompt = () => 'Hero Colors';
          document.getElementById('swPalSave').click();
        }""")
        pal = page.evaluate("""() => ({
          names: (window.__getColorPalettes() || []).map(p => p.name),
          saved: [...document.querySelectorAll('#sw span')].map(s => s.title),
          opts: [...document.getElementById('swPalSel').options].map(o => o.textContent)
        })""")
        ok('Save palette stores named palette with custom + recent colors',
           'Hero Colors' in pal['names'] and 'Hero Colors' in pal['opts'] and any(t.startswith('#123456') for t in pal['saved']), pal)

        # clear, adjust color, then load the named palette
        page.evaluate("""() => {
          document.getElementById('swClear').click();
          const setInput = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', {bubbles:true})); };
          setInput('col', '#777777');
        }""")
        page.evaluate("""() => {
          const sel = document.getElementById('swPalSel');
          const o = [...sel.options].find(o => o.textContent === 'Hero Colors');
          sel.value = o.value; sel.dispatchEvent(new Event('change', {bubbles:true}));
        }""")
        loaded = page.evaluate("[...document.querySelectorAll('#sw span')].map(s => s.title)")
        ok('Loading a saved palette applies its colors to swatches', any(t.startswith('#123456') for t in loaded) and any(t.startswith('#654321') for t in loaded), loaded)

        # delete palette
        page.evaluate("""() => {
          const sel = document.getElementById('swPalSel');
          const o = [...sel.options].find(o => o.textContent === 'Hero Colors');
          sel.value = o.value; document.getElementById('swPalDel').click();
        }""")
        palDel = page.evaluate("(window.__getColorPalettes() || []).map(p => p.name)")
        ok('Del palette removes the selected named palette', 'Hero Colors' not in palDel and 'Classic' in palDel, palDel)

        # save palette again for export/import/round-trip
        page.evaluate("""() => {
          const setInput = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', {bubbles:true})); };
          setInput('col', '#123456'); document.getElementById('swAdd').click();
          window.prompt = () => 'Hero Colors'; document.getElementById('swPalSave').click();
        }""")

        # ---- saved styles capture/apply/overwrite/delete ----
        page.evaluate("""() => {
          const setVal = (id, v, ev) => { const el = document.getElementById(id); if (!el) return; if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input', {bubbles:true})); };
          setVal('col', '#abcdef');
          setVal('sz', 17); setVal('sm', 62);
          setVal('brushPressure', 'opacity', 'change'); setVal('brushTaper', 'in', 'change');
          setVal('drawMode', 'merge-raster', 'change'); setVal('eraseMode', 'fills', 'change');
          setVal('txtFont', 'Georgia, serif', 'change'); setVal('txtSize', 72);
          setVal('txtOutline', true, 'change'); setVal('txtAlign', 'center', 'change');
          setVal('txtLH', 1.5); setVal('txtOp', 80);
          setVal('txtDynamic', true, 'change'); setVal('txtSpacing', 3);
          setVal('txtFill', '#112233'); setVal('txtStroke', '#445566');
          window.prompt = () => 'Hero Ink';
          document.getElementById('styleSave').click();
        }""")
        saved = page.evaluate("""() => ({
          list: window.__getStylePresets(),
          opts: [...document.getElementById('styleSel').options].map(o => o.textContent),
          val: document.getElementById('styleSel').value
        })""")
        hero = next((s for s in saved['list'] if s['name'] == 'Hero Ink'), None)
        ok('Save style captures color, brush and text settings',
           hero is not None and hero['settings'].get('col') == '#abcdef' and hero['settings'].get('sz') == 17
           and hero['settings'].get('sm') == 62 and hero['settings'].get('txtFont') == 'Georgia, serif'
           and hero['settings'].get('txtOutline') is True and hero['settings'].get('txtFill') == '#112233'
           and 'Hero Ink' in saved['opts'], saved)

        # mutate everything, then apply saved style
        page.evaluate("""() => {
          const setVal = (id, v, ev) => { const el = document.getElementById(id); if (!el) return; if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event(ev || 'input', {bubbles:true})); };
          setVal('col', '#000001'); setVal('sz', 4); setVal('sm', 5);
          setVal('brushPressure', 'off', 'change'); setVal('brushTaper', 'off', 'change');
          setVal('drawMode', 'object', 'change'); setVal('eraseMode', 'lines', 'change');
          setVal('txtFont', 'Arial, sans-serif', 'change'); setVal('txtSize', 20);
          setVal('txtOutline', false, 'change'); setVal('txtAlign', 'left', 'change');
          setVal('txtLH', 1); setVal('txtOp', 100);
          setVal('txtDynamic', false, 'change'); setVal('txtSpacing', 0);
          setVal('txtFill', '#ffffff'); setVal('txtStroke', '#000000');
          const sel = document.getElementById('styleSel');
          const o = [...sel.options].find(o => o.textContent === 'Hero Ink');
          sel.value = o.value; sel.dispatchEvent(new Event('change', {bubbles:true}));
        }""")
        applied = page.evaluate("""() => ({
          color: color, col: document.getElementById('col').value,
          sz: document.getElementById('sz').value, szv: document.getElementById('szv').textContent,
          sm: document.getElementById('sm').value, size: size, smooth: smooth,
          pressure: document.getElementById('brushPressure').value, taper: document.getElementById('brushTaper').value,
          drawMode: document.getElementById('drawMode').value, eraseMode: document.getElementById('eraseMode').value,
          font: document.getElementById('txtFont').value, txtSize: document.getElementById('txtSize').value,
          outline: document.getElementById('txtOutline').checked, align: document.getElementById('txtAlign').value,
          lh: document.getElementById('txtLH').value, op: document.getElementById('txtOp').value,
          dynamic: document.getElementById('txtDynamic').checked, spacing: document.getElementById('txtSpacing').value,
          fill: document.getElementById('txtFill').value, stroke: document.getElementById('txtStroke').value,
          recent: [...document.querySelectorAll('#swRecent span')].map(s => s.title.split(' ')[0])
        })""")
        ok('Applying a saved style restores color, brush, draw/erase mode and text settings',
           applied['color'] == '#abcdef' and applied['col'] == '#abcdef' and applied['sz'] == '17' and applied['szv'] == '17'
           and applied['size'] == 17 and applied['sm'] == '62' and abs(applied['smooth'] - 0.62) < 1e-6
           and applied['pressure'] == 'opacity' and applied['taper'] == 'in'
           and applied['drawMode'] == 'merge-raster' and applied['eraseMode'] == 'fills'
           and applied['font'] == 'Georgia, serif' and applied['txtSize'] == '72' and applied['outline'] is True
           and applied['align'] == 'center' and applied['lh'] == '1.5' and applied['op'] == '80'
           and applied['dynamic'] is True and applied['spacing'] == '3'
           and applied['fill'] == '#112233' and applied['stroke'] == '#445566'
           and applied['recent'][0] == '#abcdef', applied)

        # overwrite same name by saving again with new size
        page.evaluate("""() => {
          const el = document.getElementById('sz'); el.value = '25'; el.dispatchEvent(new Event('input', {bubbles:true}));
          window.prompt = () => 'Hero Ink'; document.getElementById('styleSave').click();
        }""")
        over = page.evaluate("() => ({ list: window.__getStylePresets(), opts: [...document.getElementById('styleSel').options].map(o => o.textContent) })")
        hero2 = next((s for s in over['list'] if s['name'] == 'Hero Ink'), None)
        ok('Saving a style with an existing name updates it in place',
           hero2 is not None and hero2['settings'].get('sz') == 25 and len([s for s in over['list'] if s['name'] == 'Hero Ink']) == 1
           and len([o for o in over['opts'] if o == 'Hero Ink']) == 1, over)

        # ---- export bundle includes palettes/recent/swatches/styles ----
        with page.expect_download() as dl_info:
            page.evaluate("document.getElementById('swPalExport').click()")
        dl = dl_info.value
        exported_path = dl.path()
        with open(exported_path, 'r', encoding='utf-8') as f:
            bundle = json.load(f)
        ok('Export writes flipbook-palettes JSON with palettes, swatches, recent and styles',
           bundle.get('type') == 'flipbook-palettes' and any(p.get('name') == 'Hero Colors' for p in bundle.get('palettes', []))
           and any(s.get('name') == 'Hero Ink' for s in bundle.get('styles', []))
           and '#123456' in bundle.get('swatches', []) and '#abcdef' in bundle.get('recent', []), {k: (len(v) if isinstance(v, list) else v) for k, v in bundle.items()})

        # ---- delete style ----
        page.evaluate("""() => {
          const sel = document.getElementById('styleSel');
          const o = [...sel.options].find(o => o.textContent === 'Hero Ink');
          sel.value = o.value; document.getElementById('styleDel').click();
        }""")
        styDel = page.evaluate("() => ({ list: window.__getStylePresets(), flash: (document.getElementById('toast') || document.getElementById('flash') || {}).textContent || '' })")
        ok('Del style removes the selected style', not any(s['name'] == 'Hero Ink' for s in styDel['list']), styDel)

        # ---- palettes + styles persist in project pack()/unpack() ----
        page.evaluate("""() => {
          window.prompt = () => 'Hero Ink';
          document.getElementById('styleSave').click();
          window.__heroPack = pack();
          window.__heroPackAsync = null;
        }""")
        packed = page.evaluate("""() => ({
          hasP: (window.__heroPack.colorPalettes || []).some(p => p.name === 'Hero Colors'),
          hasS: (window.__heroPack.styles || []).some(s => s.name === 'Hero Ink'),
          style: (window.__heroPack.styles || []).find(s => s.name === 'Hero Ink')
        })""")
        ok('pack() includes colorPalettes and styles', packed['hasP'] and packed['hasS'] and packed['style']['settings'].get('col') == '#abcdef', packed)

        page.evaluate("""async () => {
          window.__heroPackAsync = await packAsync();
        }""")
        packed2 = page.evaluate("""() => ({
          p: Array.isArray(window.__heroPackAsync.colorPalettes) && window.__heroPackAsync.colorPalettes.some(p => p.name === 'Hero Colors'),
          s: Array.isArray(window.__heroPackAsync.styles) && window.__heroPackAsync.styles.some(s => s.name === 'Hero Ink')
        })""")
        ok('packAsync() includes colorPalettes and styles', packed2['p'] and packed2['s'], packed2)

        # wipe, then unpack pack() and verify UI/data restored
        page.evaluate("""async () => {
          window.__setStylePresets([]);
          window.__colorPalettes = [];
          await unpack(JSON.parse(JSON.stringify(window.__heroPack)));
        }""")
        restored = page.evaluate("""() => ({
          palettes: (window.__getColorPalettes() || []).map(p => p.name),
          styles: window.__getStylePresets().map(s => s.name),
          styleOpts: [...document.getElementById('styleSel').options].map(o => o.textContent),
          palOpts: [...document.getElementById('swPalSel').options].map(o => o.textContent)
        })""")
        ok('unpack() restores saved palettes and styles and refreshes UI selects',
           'Hero Colors' in restored['palettes'] and 'Hero Ink' in restored['styles']
           and 'Hero Ink' in restored['styleOpts'] and 'Hero Colors' in restored['palOpts'], restored)

        # unpack a project without palettes/styles => defaults palettes, empty styles
        page.evaluate("""async () => {
          const r = JSON.parse(JSON.stringify(window.__heroPack));
          delete r.colorPalettes; delete r.styles;
          await unpack(r);
        }""")
        defaults = page.evaluate("() => ({ palettes: (window.__getColorPalettes() || []).map(p => p.name), styles: window.__getStylePresets() })")
        ok('unpack() without palettes/styles falls back to default palettes and empty styles',
           'Classic' in defaults['palettes'] and defaults['styles'] == [], defaults)

        # ---- import bundle merges palettes, swatches, recent and styles ----
        import_bundle = {
            'version': 1, 'type': 'flipbook-palettes',
            'palettes': [{'name': 'Imported Set', 'colors': ['#010203', '#040506', '#not-a-color']}],
            'swatches': ['#0a0b0c', '#0d0e0f'],
            'recent': ['#111213', '#141516'],
            'styles': [
                {'name': 'Imported Style', 'settings': {'col': '#f0e0d0', 'sz': 9, 'txtOutline': True, 'nested': {'x': 1}}},
                {'name': '', 'settings': {'col': '#000000'}},
            ]
        }
        page.set_input_files('#swPalFile', {'name': 'bundle.json', 'mimeType': 'application/json', 'buffer': json.dumps(import_bundle).encode('utf-8')})
        page.wait_for_function("() => window.__getStylePresets().some(s => s.name === 'Imported Style')", timeout=5000)
        imp = page.evaluate("""() => ({
          palettes: (window.__getColorPalettes() || []),
          styles: window.__getStylePresets(),
          swatches: [...document.querySelectorAll('#sw span')].map(s => s.title),
          recent: [...document.querySelectorAll('#swRecent span')].map(s => s.title.split(' ')[0]),
          styleOpts: [...document.getElementById('styleSel').options].map(o => o.textContent),
          palOpts: [...document.getElementById('swPalSel').options].map(o => o.textContent)
        })""")
        impPal = next((p for p in imp['palettes'] if p['name'] == 'Imported Set'), None)
        impStyle = next((s for s in imp['styles'] if s['name'] == 'Imported Style'), None)
        ok('Import merges palettes, swatches, recent colors and styles (sanitised)',
           impPal is not None and impPal['colors'] == ['#010203', '#040506']
           and impStyle is not None and impStyle['settings'] == {'col': '#f0e0d0', 'sz': 9, 'txtOutline': True}
           and any(t.startswith('#0a0b0c') for t in imp['swatches'])
           and imp['recent'][:2] == ['#111213', '#141516']
           and 'Imported Style' in imp['styleOpts'] and 'Imported Set' in imp['palOpts'], imp)

        # apply imported style
        page.evaluate("""() => {
          const sel = document.getElementById('styleSel');
          const o = [...sel.options].find(o => o.textContent === 'Imported Style');
          sel.value = o.value; sel.dispatchEvent(new Event('change', {bubbles:true}));
        }""")
        impApplied = page.evaluate("() => ({ color: color, sz: document.getElementById('sz').value, outline: document.getElementById('txtOutline').checked })")
        ok('Imported saved style can be applied', impApplied == {'color': '#f0e0d0', 'sz': '9', 'outline': True}, impApplied)

        # invalid import file does not crash
        page.set_input_files('#swPalFile', {'name': 'bad.json', 'mimeType': 'application/json', 'buffer': b'{not json'})
        page.wait_for_timeout(200)
        after_bad = page.evaluate("() => window.__getStylePresets().length")
        ok('Malformed palette import is handled without crashing', after_bad >= 1, after_bad)

        ok('no page errors', not errors, errors[:5])
        browser.close()

    passed = sum(1 for _, cond, _ in CHECKS if cond)
    print('%d/%d checks passed' % (passed, len(CHECKS)))
    if any(not cond for _, cond, _ in CHECKS):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
