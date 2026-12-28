"""Smoke: saved FX presets pass 2 - apply modes, thumbnails, import/export, shared library."""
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
        context = await browser.new_context(viewport={'width': 1400, 'height': 900})
        page = await context.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(INDEX, wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(400)

        ok('preset pass2 controls exist', await page.evaluate("""() => !!(document.getElementById('lfxApplyMode')&&document.getElementById('lfxLibPreset')&&document.getElementById('lfxExportPreset')&&document.getElementById('lfxImportPreset')&&document.getElementById('lfxPresetFile')&&document.getElementById('lfxLibAdd')&&document.getElementById('lfxLibDel')&&document.getElementById('lfxPresetThumbs'))"""))

        # Build two presets (one rich stack look, one plain color adjustment).
        await page.evaluate("""() => {
          try{ localStorage.removeItem('fb.fxPresetsLib'); }catch(_){ }
          const m=LM[cur.l];
          m.blur=6; m.chroma=0; m.sat=140; m.hue=0; m.bri=110; m.con=105; m.inv=false;
          m.tintC='#00ff00'; m.tintAmt=40; m.blend='multiply'; m.rotY=25; m.rotX=0; m.rotZ3d=0; m.zPos=0; m.persp3d=800; m.depth=1.2;
          m.fxStack=[{id:'b1',type:'blur',on:true,r:6},{id:'t1',type:'tint',on:true,color:'#00ff00',amt:40},{id:'g1',type:'glow',on:true,r:20,color:'#ff0000',passes:1}];
          __fxStackAfterEdit(m,true);
          window.FX_PRESETS=[{name:'LookA',data:fxPresetSnapshot(m)},{name:'LookB',data:{blur:0,chroma:0,sat:0,hue:0,bri:100,con:120,inv:false,tintC:'#ff6600',tintAmt:0,blend:'screen',rotX:0,rotY:0,rotZ3d:0,zPos:0,persp3d:800,depth:1,fxStack:null}}];
          renderFxSavedPresets();
          window.__renderFxPresetThumbs && window.__renderFxPresetThumbs();
        }""")
        await page.wait_for_timeout(150)

        # 1) Thumbnails render per preset and reflect the effect data.
        th = await page.evaluate("""() => {
          const cs=[...document.querySelectorAll('#lfxPresetThumbs .fxPresetThumb canvas')];
          return {count:cs.length, urls:cs.map(c=>c.toDataURL()), labels:[...document.querySelectorAll('#lfxPresetThumbs .fxPresetThumb span')].map(s=>s.textContent)};
        }""")
        ok('thumbnails rendered for saved presets', th['count'] == 2 and th['labels'] == ['LookA', 'LookB'])
        ok('thumbnail pixels differ by preset effect', len(th['urls']) == 2 and th['urls'][0] != th['urls'][1] and len(th['urls'][0]) > 1000)
        ok('thumbnail grid visible', await page.evaluate("() => getComputedStyle(document.getElementById('lfxPresetThumbs')).display !== 'none'"))

        # 2) Apply modes: blend-only / fx-only / 3d-only / stack merge.
        modes = await page.evaluate("""() => {
          const m=LM[cur.l];
          const reset=()=>{ m.blur=0;m.chroma=0;m.sat=100;m.hue=0;m.bri=100;m.con=100;m.inv=false;m.tintC='#ff6600';m.tintAmt=0;m.blend='source-over';m.rotX=0;m.rotY=0;m.rotZ3d=0;m.zPos=0;m.persp3d=800;m.depth=1;delete m.fxStack; };
          const snap=(mode)=>{ reset(); fxPresetApplyToLayer(m,FX_PRESETS[0].data,mode); return {blur:m.blur,chroma:m.chroma,sat:m.sat,tintAmt:m.tintAmt,blend:m.blend,rotY:m.rotY,depth:m.depth,hasStack:Array.isArray(m.fxStack)}; };
          const out={blend:snap('blend'),fx:snap('fx'),d3:snap('3d')};
          reset(); m.fxStack=[{id:'keepme',type:'blur',on:true,r:2},{id:'sh1',type:'shadow',on:true,dx:3,dy:3,blur:4,color:'#000000',alpha:0.5}];
          fxPresetApplyToLayer(m,FX_PRESETS[0].data,'stack');
          out.stack={types:(m.fxStack||[]).map(x=>x.type),blurCount:(m.fxStack||[]).filter(x=>x.type==='blur').length,blurId:(m.fxStack||[]).find(x=>x.type==='blur').id,blurR:(m.fxStack||[]).find(x=>x.type==='blur').r,flatBlur:m.blur,flatTint:m.tintAmt};
          return out;
        }""")
        ok('blend mode only changes blend', modes['blend']['blend'] == 'multiply' and modes['blend']['blur'] == 0 and modes['blend']['rotY'] == 0 and modes['blend']['depth'] == 1 and modes['blend']['hasStack'] is False)
        ok('fx mode applies FX/tint only', modes['fx']['blur'] == 6 and modes['fx']['tintAmt'] == 40 and modes['fx']['blend'] == 'source-over' and modes['fx']['rotY'] == 0 and modes['fx']['depth'] == 1 and modes['fx']['hasStack'] is False)
        ok('3d mode applies 3D + depth only', modes['d3']['rotY'] == 25 and modes['d3']['depth'] == 1.2 and modes['d3']['blend'] == 'source-over' and modes['d3']['blur'] == 0 and modes['d3']['hasStack'] is False)
        ok('stack mode merges/updates without replacing existing filters',
           modes['stack']['blurCount'] == 1 and modes['stack']['blurId'] == 'keepme' and modes['stack']['blurR'] == 6 and
           'shadow' in modes['stack']['types'] and 'tint' in modes['stack']['types'] and 'glow' in modes['stack']['types'] and modes['stack']['flatBlur'] == 6 and modes['stack']['flatTint'] == 40)

        # 3) UI apply-mode select drives saved preset apply.
        ui = await page.evaluate("""() => {
          const m=LM[cur.l];
          m.blur=0;m.chroma=0;m.sat=100;m.hue=0;m.bri=100;m.con=100;m.inv=false;m.tintC='#ff6600';m.tintAmt=0;m.blend='source-over';m.rotX=0;m.rotY=0;m.rotZ3d=0;m.zPos=0;m.persp3d=800;m.depth=1;delete m.fxStack;
          const sel=document.getElementById('lfxSaved'); sel.value='0';
          const modeSel=document.getElementById('lfxApplyMode'); modeSel.value='blend';
          sel.dispatchEvent(new Event('change',{bubbles:true}));
          const r={blend:m.blend,blur:m.blur,hasStack:Array.isArray(m.fxStack)};
          modeSel.value='all';
          return r;
        }""")
        ok('UI saved-preset change honors apply mode', ui['blend'] == 'multiply' and ui['blur'] == 0 and ui['hasStack'] is False)

        # 4) Export JSON download.
        async with page.expect_download() as dl_info:
            await page.evaluate("() => document.getElementById('lfxExportPreset').click()")
        download = await dl_info.value
        dl_path = await download.path()
        exported = json.load(open(dl_path, encoding='utf-8'))
        ok('export downloads flipbook-fx-presets.json', download.suggested_filename == 'flipbook-fx-presets.json')
        ok('export payload has typed presets', exported.get('type') == 'flipbook-fx-presets' and exported.get('version') == 1 and [p['name'] for p in exported['presets']] == ['LookA', 'LookB'])
        look_a = exported['presets'][0]['data']
        ok('export sanitizes/normalizes preset data', look_a['blur'] == 6 and look_a['tintAmt'] == 40 and look_a['blend'] == 'multiply' and look_a['rotY'] == 25 and isinstance(look_a['fxStack'], list) and len(look_a['fxStack']) == 3)

        # 5) Import JSON via the file input UI (merge by name, drop invalid, sanitize types/clamps).
        tmpdir = tempfile.mkdtemp(prefix='fxpreset_')
        imp_path = os.path.join(tmpdir, 'import-fx.json')
        with open(imp_path, 'w', encoding='utf-8') as fh:
            json.dump({'version': 1, 'type': 'flipbook-fx-presets', 'presets': [
                {'name': 'LookA', 'data': {'blur': 3, 'sat': 130, 'blend': 'overlay', 'tintC': '#0f0', 'tintAmt': 25, 'fxStack': [{'type': 'blur', 'r': 3}, {'type': 'bogus'}]}},
                {'name': 'ImportedLook', 'data': {'blur': '12', 'blend': 'screen', 'tintC': '#00ff00', 'tintAmt': 30, 'rotY': 15, 'fxStack': [{'type': 'blur', 'r': 12}, {'type': 'tint', 'color': '#00ff00', 'amt': 30}, {'type': 'bogus'}]}},
                {'name': '', 'data': {'blur': 5}},
                {'data': {'blur': 5}},
                {'name': 'BadTypes', 'data': {'blur': True, 'blend': 'not-a-blend', 'sat': 999, 'persp3d': 10}},
            ]}, fh)
        await page.set_input_files('#lfxPresetFile', imp_path)
        await page.wait_for_timeout(250)
        imp = await page.evaluate("""() => ({
          names:(window.FX_PRESETS||[]).map(p=>p.name),
          count:(window.FX_PRESETS||[]).length,
          options:document.querySelectorAll('#lfxSaved option').length,
          lookA:(window.FX_PRESETS||[]).find(p=>p.name==='LookA').data,
          bad:(window.FX_PRESETS||[]).find(p=>p.name==='BadTypes').data,
          imported:(window.FX_PRESETS||[]).find(p=>p.name==='ImportedLook').data
        })""")
        ok('import adds valid presets and skips nameless entries', imp['count'] == 4 and imp['names'] == ['LookA', 'LookB', 'ImportedLook', 'BadTypes'] and imp['options'] == 5)
        ok('import merges same-name preset instead of duplicating', imp['lookA']['blur'] == 3 and imp['lookA']['blend'] == 'overlay' and imp['lookA']['tintC'] == '#00ff00' and len(imp['lookA']['fxStack']) == 1)
        ok('import sanitizes types/clamps values and drops unknown filters',
           imp['imported']['blur'] == 12 and len(imp['imported']['fxStack']) == 2 and
           'blur' not in imp['bad'] and 'blend' not in imp['bad'] and imp['bad']['sat'] == 200 and imp['bad']['persp3d'] == 120)

        # 6) Shared library across projects (localStorage) via UI buttons with prompt.
        page.once('dialog', lambda d: asyncio.ensure_future(d.accept('SharedLook')))
        await page.evaluate("""() => { const sel=document.getElementById('lfxSaved'); sel.value='2'; sel.dispatchEvent(new Event('change',{bubbles:true})); }""")
        await page.evaluate("() => document.getElementById('lfxLibAdd').click()")
        await page.wait_for_timeout(150)
        lib = await page.evaluate("""() => ({lib:window.__getFxPresetLib(), opts:[...document.querySelectorAll('#lfxLibPreset option')].map(o=>o.textContent), stored:JSON.parse(localStorage.getItem('fb.fxPresetsLib')||'[]')})""")
        ok('shared library keeps added preset and updates select', len(lib['lib']) == 1 and lib['lib'][0]['name'] == 'SharedLook' and lib['opts'] == ['Shared FX?', 'SharedLook'] and len(lib['stored']) == 1)
        shared_apply = await page.evaluate("""() => {
          const m=LM[cur.l];
          m.blur=0;m.sat=100;m.blend='source-over';m.tintAmt=0;m.rotY=0;m.depth=1;delete m.fxStack;
          const mode=document.getElementById('lfxApplyMode'); mode.value='blend';
          const sel=document.getElementById('lfxLibPreset'); sel.value='0'; sel.dispatchEvent(new Event('change',{bubbles:true}));
          const r={blend:m.blend,blur:m.blur,hasStack:Array.isArray(m.fxStack)};
          mode.value='all';
          return r;
        }""")
        ok('shared library preset applies with selected mode', shared_apply['blend'] == 'screen' and shared_apply['blur'] == 0 and shared_apply['hasStack'] is False)

        # 7) Shared library persists across reload (new project session) and can be removed.
        await page.reload(wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(300)
        after_reload = await page.evaluate("""() => ({lib:window.__getFxPresetLib(), opts:[...document.querySelectorAll('#lfxLibPreset option')].map(o=>o.textContent)})""")
        ok('shared library persists across reload', len(after_reload['lib']) == 1 and after_reload['lib'][0]['name'] == 'SharedLook' and 'SharedLook' in after_reload['opts'])
        del_lib = await page.evaluate("""() => {
          const sel=document.getElementById('lfxLibPreset'); sel.value='0'; sel.dispatchEvent(new Event('change',{bubbles:true}));
          document.getElementById('lfxLibDel').click();
          return {lib:window.__getFxPresetLib(), stored:JSON.parse(localStorage.getItem('fb.fxPresetsLib')||'[]'), opts:[...document.querySelectorAll('#lfxLibPreset option')].map(o=>o.textContent)};
        }""")
        ok('shared library delete removes preset', len(del_lib['lib']) == 0 and len(del_lib['stored']) == 0 and del_lib['opts'] == ['Shared FX?'])

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0)
        for e in bad[:8]:
            print('  ERR:', e[:400])
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
