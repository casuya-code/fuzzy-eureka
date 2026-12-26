import asyncio, os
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
        await page.wait_for_timeout(500)

        # Blend modes expanded
        modes = await page.evaluate("""() => Array.from(document.querySelectorAll('#lblend option')).map(o=>o.value)""")
        for m in ['source-over','multiply','screen','overlay','darken','lighten','color-dodge','color-burn','hard-light','soft-light','difference','exclusion','hue','saturation','color','luminosity','lighter']:
            ok(f'blend option present: {m}', m in modes)

        # Setup a solid layer
        await page.evaluate("""() => {
          const m=LM[cur.l]; m.tintAmt=0; m.tintC='#ff6600'; m.fxStack=undefined; m.blend='source-over'; m.o=1; m.bri=100; m.con=100; m.sat=100; m.hue=0; m.inv=false; m.blur=0;
          const c=frames[cur.f].c[cur.l].getContext('2d'); c.clearRect(0,0,W,H); c.fillStyle='#3366ff'; c.fillRect(100,100,120,120);
          // make background white for blend visibility
          SC[si].bg='#ffffff'; bg='#ffffff';
          render();
        }""")
        base = await page.evaluate("""() => { render(); return Array.from(cx.getImageData(150,150,1,1).data); }""")
        ok('base pixel is blue-ish', base[2] > base[0] and base[2] > 100)

        # Blend mode changes rendering (multiply over white same as normal for opaque, so use dark bg)
        blend_px = await page.evaluate("""() => {
          SC[si].bg='#ffcc00'; bg='#ffcc00';
          LM[cur.l].blend='multiply';
          render();
          const mul=Array.from(cx.getImageData(150,150,1,1).data);
          LM[cur.l].blend='source-over';
          render();
          const normal=Array.from(cx.getImageData(150,150,1,1).data);
          return {mul, normal};
        }""")
        ok('multiply blend differs from normal', blend_px['mul'] != blend_px['normal'])

        # Tint flat control works (legacy, no explicit stack)
        tint = await page.evaluate("""() => {
          SC[si].bg='#ffffff'; bg='#ffffff';
          const m=LM[cur.l]; m.blend='source-over'; m.tintAmt=100; m.tintC='#ff0000'; delete m.fxStack;
          render();
          const red=Array.from(cx.getImageData(150,150,1,1).data);
          m.tintAmt=0; render();
          const orig=Array.from(cx.getImageData(150,150,1,1).data);
          return {red, orig, explicit:Array.isArray(m.fxStack)};
        }""")
        ok('tint changes pixels without creating explicit stack', tint['red'] != tint['orig'] and tint['explicit'] is False)
        ok('full red tint makes pixel red-dominant', tint['red'][0] > tint['red'][2])

        # Tint controls sync
        await page.evaluate("""() => { const m=LM[cur.l]; m.tintAmt=0; m.tintC='#ff6600'; delete m.fxStack; syncUI(); render(); }""")
        await page.evaluate("""() => {
          const ta=document.getElementById('layTintAmt'); ta.value='40'; ta.dispatchEvent(new Event('input',{bubbles:true}));
          const tc=document.getElementById('layTintC'); tc.value='#00ff00'; tc.dispatchEvent(new Event('input',{bubbles:true}));
        }""")
        await page.wait_for_timeout(100)
        tint_ui = await page.evaluate("""() => ({amt:LM[cur.l].tintAmt, c:LM[cur.l].tintC, explicit:Array.isArray(LM[cur.l].fxStack)})""")
        ok('tint UI updates flat fields', tint_ui['amt'] == 40 and tint_ui['c'].lower() == '#00ff00')
        ok('tint UI keeps no explicit stack for legacy layer', tint_ui['explicit'] is False)

        # Advanced color stack type affects pixels
        adv = await page.evaluate("""() => {
          const m=LM[cur.l]; m.tintAmt=0; delete m.fxStack;
          const c=frames[cur.f].c[cur.l].getContext('2d'); c.clearRect(0,0,W,H); c.fillStyle='#808080'; c.fillRect(100,100,120,120);
          m.fxStack=[{id:'ac',type:'advcolor',on:true,rm:1,gm:0,bm:0,am:1,ro:0,go:0,bo:0,ao:0}];
          __fxStackAfterEdit(m,true); render();
          const p=Array.from(cx.getImageData(150,150,1,1).data);
          return p;
        }""")
        ok('advanced color zeroes green/blue channels', adv[0] > 50 and adv[1] < 10 and adv[2] < 10)

        # Tint as stack item works and round-trips
        rt = await page.evaluate("""async () => {
          const m=LM[cur.l]; m.fxStack=[{id:'t1',type:'tint',on:true,color:'#00ff00',amt:55}]; __fxStackAfterEdit(m,true);
          const before=JSON.parse(JSON.stringify(LM[cur.l].fxStack));
          const packed=pack();
          const packedFx = packed.scenes[0].LM[cur.l].fxStack;
          LM[cur.l].fxStack=[]; await unpack(packed);
          const after=LM[cur.l]&&LM[cur.l].fxStack;
          return {before, packedFx, after, same:JSON.stringify(before)===JSON.stringify(after)};
        }""")
        ok('tint stack round-trips', rt['same'] is True)
        ok('packed contains tint item', any(x.get('type')=='tint' for x in (rt['packedFx'] or [])))

        # blend mode round-trips
        rt2 = await page.evaluate("""async () => {
          LM[cur.l].blend='difference';
          const packed=pack();
          const b1=packed.scenes[0].LM[cur.l].blend;
          LM[cur.l].blend='source-over'; await unpack(packed);
          return {b1, after:LM[cur.l].blend};
        }""")
        ok('blend mode round-trips', rt2['b1'] == 'difference' and rt2['after'] == 'difference')

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0)
        if bad:
            for e in bad[:8]: print('  ERR:', e[:400])

        await browser.close()

if __name__ == '__main__':
    asyncio.run(main())
