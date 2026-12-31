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

        # 8) C20: capture animation keys/spans + symbol parameters + captured thumbnails; anim apply mode.
        ok('preset capture + animation apply controls exist', await page.evaluate("""() => !!(document.getElementById('lfxCaptureAnim') && document.getElementById('lfxCaptureSymbol') && [...document.querySelectorAll('#lfxApplyMode option')].some(o => o.value === 'anim'))"""))

        cap = await page.evaluate("""async () => {
          const wait = ms => new Promise(r => setTimeout(r, ms));
          const m = LM[cur.l];
          const fr = frames[cur.f]; const c = fr.c[cur.l]; const x = c.getContext('2d');
          x.clearRect(0,0,W,H); x.fillStyle='#00aa55'; x.fillRect(100,80,200,140);
          m.blur=5; m.sat=130; m.blend='multiply'; m.rotY=20;
          m.fxStack=[{id:'b1',type:'blur',on:true,r:5}];
          if (window.__fxStackAfterEdit) window.__fxStackAfterEdit(m,true);
          if (!SC[si].layerTimeline) SC[si].layerTimeline={};
          SC[si].layerTimeline[cur.l]=JSON.parse(JSON.stringify({
            keyframes:[{f:0,props:{x:10,y:20,opacity:0.5}},{f:6,props:{x:110,y:60,opacity:1},ease:'linear'}],
            spans:[{from:0,to:6,kind:'motion',ease:'linear'}]
          }));
          document.getElementById('lfxCaptureAnim').checked=true;
          document.getElementById('lfxCaptureSymbol').checked=false;
          const oldPrompt=window.prompt; window.prompt=()=> 'AnimLook';
          document.getElementById('lfxSavePreset').click();
          window.prompt=oldPrompt;
          await wait(80);
          const idx=(window.FX_PRESETS||[]).findIndex(p=>p.name==='AnimLook');
          const p=(window.FX_PRESETS||[])[idx];
          const btn=document.querySelector('#lfxPresetThumbs .fxPresetThumb[data-idx="'+idx+'"]');
          return {has:!!p, anim:p&&p.data&&p.data.anim, thumb:p&&p.thumb, hasSym:p&&p.data&&Object.prototype.hasOwnProperty.call(p.data,'symbol'), thumbSource:btn&&btn.dataset.thumbSource, blur:p&&p.data&&p.data.blur, blend:p&&p.data&&p.data.blend, rotY:p&&p.data&&p.data.rotY};
        }""")
        ok('saved preset captures layer timeline keys + spans', cap['has'] and cap['anim'] and len(cap['anim'].get('keyframes') or []) == 2 and len(cap['anim'].get('spans') or []) == 1 and cap['anim']['spans'][0]['to'] == 6 and cap['anim']['keyframes'][1]['props']['x'] == 110)
        ok('saved preset stores per-layer captured thumbnail', bool(cap['thumb']) and cap['thumb'].startswith('data:image/png;base64,') and len(cap['thumb']) > 1000 and cap['thumbSource'] == 'captured')
        ok('preset still captures FX/3D/blend alongside animation', cap['blur'] == 5 and cap['blend'] == 'multiply' and cap['rotY'] == 20)

        symcap = await page.evaluate("""async () => {
          const wait = ms => new Promise(r => setTimeout(r, ms));
          const m = LM[cur.l];
          m.type='symbol'; m.symId='sym_c20'; m.symX=33; m.symY=44; m.symZ=1.4; m.symSY=1.8; m.symA=12;
          m.symRate=2; m.symOff=1; m.symOp=0.7; m.symProp=false; m.symLoop='once'; m.symBlend='screen'; m.symBtnState='down';
          document.getElementById('lfxCaptureAnim').checked=false;
          document.getElementById('lfxCaptureSymbol').checked=true;
          const oldPrompt=window.prompt; window.prompt=()=> 'SymLook';
          document.getElementById('lfxSavePreset').click();
          window.prompt=oldPrompt;
          await wait(80);
          const p=(window.FX_PRESETS||[]).find(p=>p.name==='SymLook');
          return {has:!!p, sym:p&&p.data&&p.data.symbol, hasAnim:p&&p.data&&Object.prototype.hasOwnProperty.call(p.data,'anim'), thumb:p&&p.thumb};
        }""")
        ss = symcap['sym'] or {}
        ok('preset optionally captures symbol-linked parameters', symcap['has'] and ss.get('symId') == 'sym_c20' and ss.get('symX') == 33 and ss.get('symSY') == 1.8 and ss.get('symRate') == 2 and ss.get('symProp') is False and ss.get('symLoop') == 'once' and ss.get('symBlend') == 'screen' and ss.get('symBtnState') == 'down')
        ok('anim capture is optional when unchecked', symcap['has'] and symcap['hasAnim'] is False)

        applyanim = await page.evaluate("""async () => {
          const wait = ms => new Promise(r => setTimeout(r, ms));
          while (LM.length < 2) {
            LM.push({n:'Target',v:1,o:1,blend:'source-over',type:'raster'});
            frames.forEach(fr => { const c=document.createElement('canvas'); c.width=W; c.height=H; fr.c.push(c); });
          }
          const srcIdx=(window.FX_PRESETS||[]).findIndex(p=>p.name==='AnimLook');
          const symIdx=(window.FX_PRESETS||[]).findIndex(p=>p.name==='SymLook');
          const ti = cur.l === 0 ? 1 : 0;
          cur.l = ti; const m = LM[ti];
          m.type='symbol'; m.symId='sym_other'; m.symX=0; m.symY=0; m.symZ=1; m.symSY=1; m.symA=0; m.symRate=1; m.symOff=0; m.symOp=1; m.symProp=true; m.symLoop='loop'; m.symBlend='source-over'; m.symBtnState='up';
          m.blur=0; m.sat=100; m.blend='source-over'; m.rotY=0; m.fxStack=undefined;
          if (!SC[si].layerTimeline) SC[si].layerTimeline={};
          SC[si].layerTimeline[ti]={ keyframes:[{f:0,props:{x:999}}] };
          const mode=document.getElementById('lfxApplyMode'); const sel=document.getElementById('lfxSaved');
          mode.value='anim';
          sel.value=String(srcIdx); sel.dispatchEvent(new Event('change',{bubbles:true}));
          await wait(30);
          const tr=SC[si].layerTimeline[ti]||SC[si].layerTimeline[String(ti)];
          const anim={n:tr&&tr.keyframes?tr.keyframes.length:0, x:tr&&tr.keyframes&&tr.keyframes[1]?tr.keyframes[1].props.x:null, spans:tr&&tr.spans?tr.spans.length:0, blur:m.blur, blend:m.blend, rotY:m.rotY, symId:m.symId};
          sel.value=String(symIdx); sel.dispatchEvent(new Event('change',{bubbles:true}));
          await wait(30);
          const symApplied={symId:m.symId, symX:m.symX, symSY:m.symSY, symA:m.symA, symOp:m.symOp, symProp:m.symProp, symLoop:m.symLoop, symBlend:m.symBlend, symBtnState:m.symBtnState, blur:m.blur, blend:m.blend};
          // all mode should apply FX + animation + symbol together
          SC[si].layerTimeline[ti]={ keyframes:[{f:0,props:{x:1}}] };
          m.symId='sym_other'; m.symX=0; m.symSY=1; m.symProp=true; m.symLoop='loop'; m.symBtnState='up'; m.blur=0; m.blend='source-over'; m.rotY=0;
          mode.value='all';
          sel.value=String(srcIdx); sel.dispatchEvent(new Event('change',{bubbles:true}));
          await wait(30);
          const tr2=SC[si].layerTimeline[ti]||SC[si].layerTimeline[String(ti)];
          const all={animN:tr2&&tr2.keyframes?tr2.keyframes.length:0, x:tr2&&tr2.keyframes&&tr2.keyframes[1]?tr2.keyframes[1].props.x:null, blur:m.blur, blend:m.blend, rotY:m.rotY};
          mode.value='all';
          return {anim, symApplied, all};
        }""")
        ok('anim apply mode restores timeline keys/spans without touching FX/blend/3D/symbol', applyanim['anim']['n'] == 2 and applyanim['anim']['x'] == 110 and applyanim['anim']['spans'] == 1 and applyanim['anim']['blur'] == 0 and applyanim['anim']['blend'] == 'source-over' and applyanim['anim']['rotY'] == 0 and applyanim['anim']['symId'] == 'sym_other')
        sa = applyanim['symApplied']
        ok('anim apply mode restores symbol-linked parameters', sa['symId'] == 'sym_c20' and sa['symX'] == 33 and sa['symSY'] == 1.8 and sa['symA'] == 12 and sa['symOp'] == 0.7 and sa['symProp'] is False and sa['symLoop'] == 'once' and sa['symBlend'] == 'screen' and sa['symBtnState'] == 'down' and sa['blur'] == 0 and sa['blend'] == 'source-over')
        ok('all apply mode applies FX + captured animation together', applyanim['all']['animN'] == 2 and applyanim['all']['x'] == 110 and applyanim['all']['blur'] == 5 and applyanim['all']['blend'] == 'multiply' and applyanim['all']['rotY'] == 20)

        rt = await page.evaluate("""async () => {
          const packed=pack();
          window.FX_PRESETS=[];
          await unpack(packed);
          const p=(window.FX_PRESETS||[]).find(x=>x.name==='AnimLook');
          const s=(window.FX_PRESETS||[]).find(x=>x.name==='SymLook');
          return {packedHas:Array.isArray(packed.fxPresets)&&packed.fxPresets.some(x=>x.name==='AnimLook'), has:!!p, animN:p&&p.data&&p.data.anim&&p.data.anim.keyframes?p.data.anim.keyframes.length:0, spanN:p&&p.data&&p.data.anim&&p.data.anim.spans?p.data.anim.spans.length:0, thumb:p&&p.thumb, sym:s&&s.data&&s.data.symbol};
        }""")
        ok('preset animation/symbol/thumbnail survive pack + unpack round-trip', rt['packedHas'] and rt['has'] and rt['animN'] == 2 and rt['spanN'] == 1 and bool(rt['thumb']) and rt['thumb'].startswith('data:image/png;base64,') and (rt['sym'] or {}).get('symId') == 'sym_c20' and (rt['sym'] or {}).get('symX') == 33)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0)
        for e in bad[:8]:
            print('  ERR:', e[:400])
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
