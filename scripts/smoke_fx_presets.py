import asyncio, os
from playwright.async_api import async_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX='file:///'+os.path.join(ROOT,'index.html').replace('\\','/')
CHROME=r'C:\Program Files\Google\Chrome\Application\chrome.exe'
def ok(name,cond):
    print(('PASS' if cond else 'FAIL')+': '+name)
    if not cond: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path=CHROME,headless=True)
        context=await browser.new_context(); page=await context.new_page()
        errs=[]; page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(INDEX,wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(500)
        r=await page.evaluate("""async () => {
          const m=LM[cur.l];
          m.blur=9; m.chroma=2; m.sat=140; m.hue=30; m.bri=110; m.con=120; m.inv=false;
          m.tintC='#00ff00'; m.tintAmt=40; m.blend='multiply'; m.rotY=25; m.depth=1.2;
          m.fxStack=[{id:'b1',type:'blur',on:true,r:9},{id:'t1',type:'tint',on:true,color:'#00ff00',amt:40}];
          __fxStackAfterEdit(m,true);
          // save preset
          window.FX_PRESETS.push({name:'MyLook', data:fxPresetSnapshot(m)});
          renderFxSavedPresets();
          const opt=document.querySelector('#lfxSaved option[value="0"]');
          // reset
          m.blur=0;m.chroma=0;m.sat=100;m.hue=0;m.bri=100;m.con=100;m.inv=false;m.tintAmt=0;m.tintC='#ff6600';m.blend='source-over';m.rotY=0;m.depth=1;m.fxStack=[];
          __fxStackAfterEdit(m,true);
          // apply
          fxPresetApplyToLayer(m, window.FX_PRESETS[0].data);
          if(window.__renderFilterStackUI) window.__renderFilterStackUI();
          const applied={blur:m.blur,tintAmt:m.tintAmt,blend:m.blend,rotY:m.rotY,depth:m.depth,fxLen:(m.fxStack||[]).length,fxTypes:(m.fxStack||[]).map(x=>x.type)};
          // round trip
          const packed=pack(); const has=Array.isArray(packed.fxPresets)&&packed.fxPresets[0]&&packed.fxPresets[0].name==='MyLook';
          window.FX_PRESETS=[]; await unpack(packed);
          return {hasOpt:!!opt, applied, has, afterLen:window.FX_PRESETS.length, afterName:window.FX_PRESETS[0]&&window.FX_PRESETS[0].name};
        }""")
        ok('saved preset option rendered', r['hasOpt'])
        ok('apply restores blur', r['applied']['blur']==9)
        ok('apply restores tint amount', r['applied']['tintAmt']==40)
        ok('apply restores blend', r['applied']['blend']=='multiply')
        ok('apply restores rotY', r['applied']['rotY']==25)
        ok('apply restores fxStack', r['applied']['fxLen']==2 and 'blur' in r['applied']['fxTypes'] and 'tint' in r['applied']['fxTypes'])
        ok('pack includes fxPresets', r['has'])
        ok('unpack restores fxPresets', r['afterLen']==1 and r['afterName']=='MyLook')
        bad=[e for e in errs if 'favicon' not in e and 'ERR_FILE' not in e]
        ok('no page errors', len(bad)==0)
        for e in bad[:5]: print('  ERR:',e[:300])
        await browser.close()
asyncio.run(main())
