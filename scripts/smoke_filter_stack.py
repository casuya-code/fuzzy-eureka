import asyncio, json, os, sys, traceback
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
        await page.click('.phase-tabs button[data-phase="phase-fx"]')
        await page.wait_for_timeout(200)

        ok('filter stack UI exists', await page.evaluate("""() => !!(document.getElementById('fxStackAdd') && document.getElementById('fxStackList') && document.getElementById('fxStackClear'))"""))
        ok('no explicit fxStack initially', await page.evaluate("() => { const m=LM[cur.l]; return m && !Array.isArray(m.fxStack); }"))

        legacy = await page.evaluate("""() => {
          const m=LM[cur.l]; m.blur=8; m.chroma=0; m.sat=100; m.hue=0; m.bri=100; m.con=100; m.inv=false; m.glow=0; m.glowOn=false; m.shadow=0;
          const fr=frames[cur.f]; const c=fr.c[cur.l].getContext('2d'); c.clearRect(0,0,W,H); c.fillStyle='#ff0000'; c.fillRect(100,100,120,80);
          render();
          const d=cx.getImageData(98,98,1,1).data;
          return {edgeA:d[3], explicit:Array.isArray(m.fxStack), blur:m.blur};
        }""")
        ok('legacy blur renders without creating stack', legacy['explicit'] is False and legacy['blur'] == 8)
        ok('legacy blur has edge bleed', legacy['edgeA'] > 0)

        await page.evaluate("""() => {
          const m=LM[cur.l]; m.blur=0; frames[cur.f].c[cur.l].getContext('2d').clearRect(0,0,W,H);
          const c=frames[cur.f].c[cur.l].getContext('2d'); c.fillStyle='#00cc55'; c.fillRect(140,120,100,100);
          render();
        }""")

        await page.select_option('#fxStackAdd', 'blur')
        await page.wait_for_timeout(100)
        st1 = await page.evaluate("""() => {
          const m=LM[cur.l]; const s=m.fxStack||[]; return {explicit:Array.isArray(m.fxStack), len:s.length, type:s[0]&&s[0].type, r:s[0]&&s[0].r, flatBlur:m.blur};
        }""")
        ok('adding blur creates explicit stack', st1['explicit'] is True and st1['len'] == 1 and st1['type'] == 'blur')
        ok('default blur syncs flat field', st1['flatBlur'] == st1['r'])

        await page.evaluate("""() => {
          const row=document.querySelector('#fxStackList .fxStackRow'); const inp=row.querySelector('[data-fx-key="r"]');
          inp.value='12'; inp.dispatchEvent(new Event('input',{bubbles:true}));
        }""")
        await page.wait_for_timeout(100)
        st2 = await page.evaluate("""() => { const m=LM[cur.l]; const s=m.fxStack[0]; return {r:s.r, flat:m.blur}; }""")
        ok('stack blur param syncs flat blur', st2['r'] == 12 and st2['flat'] == 12)

        await page.select_option('#fxStackAdd', 'shadow')
        await page.wait_for_timeout(100)
        await page.evaluate("""() => {
          const m=LM[cur.l]; const sh=m.fxStack.find(x=>x.type==='shadow');
          sh.dx=18; sh.dy=0; sh.blur=0; sh.alpha=1; sh.color='#ff0000';
          const bl=m.fxStack.find(x=>x.type==='blur'); bl.r=10;
          __fxStackAfterEdit(m,true); render();
        }""")
        await page.wait_for_timeout(100)
        orderA = await page.evaluate("""() => LM[cur.l].fxStack.map(x=>x.type).join(',')""")
        ok('stack has blur then shadow', orderA == 'blur,shadow')
        pxA = await page.evaluate("""() => { render(); const d=cx.getImageData(250,170,1,1).data; return Array.from(d); }""")

        await page.evaluate("""() => {
          const rows=[...document.querySelectorAll('#fxStackList .fxStackRow')];
          const shRow=rows.find(r=>r.dataset.fxType==='shadow');
          shRow.querySelector('[data-fx-act="up"]').click();
        }""")
        await page.wait_for_timeout(100)
        orderB = await page.evaluate("""() => LM[cur.l].fxStack.map(x=>x.type).join(',')""")
        ok('reordered to shadow then blur', orderB == 'shadow,blur')
        pxB = await page.evaluate("""() => { render(); const d=cx.getImageData(250,170,1,1).data; return Array.from(d); }""")
        ok('reorder changes rendered pixels (order matters)', pxA != pxB)

        await page.evaluate("""() => {
          const rows=[...document.querySelectorAll('#fxStackList .fxStackRow')];
          const shRow=rows.find(r=>r.dataset.fxType==='shadow');
          const tog=shRow.querySelector('[data-fx-act="toggle"]'); tog.click();
        }""")
        await page.wait_for_timeout(100)
        stToggle = await page.evaluate("""() => { const m=LM[cur.l]; const sh=m.fxStack.find(x=>x.type==='shadow'); return {on:sh.on, shadowFlat:m.shadow}; }""")
        ok('toggle off updates flat shadow sync', stToggle['on'] is False and stToggle['shadowFlat'] == 0)
        pxC = await page.evaluate("""() => { render(); const d=cx.getImageData(250,170,1,1).data; return Array.from(d); }""")
        ok('toggle off changes pixels', pxC != pxB)

        await page.evaluate("""() => {
          const rows=[...document.querySelectorAll('#fxStackList .fxStackRow')];
          const shRow=rows.find(r=>r.dataset.fxType==='shadow');
          shRow.querySelector('[data-fx-act="remove"]').click();
        }""")
        await page.wait_for_timeout(100)
        ok('remove shadow leaves blur only', await page.evaluate("() => LM[cur.l].fxStack.map(x=>x.type).join(',')") == 'blur')

        await page.select_option('#fxStackAdd', 'bevel')
        await page.wait_for_timeout(50)
        await page.select_option('#fxStackAdd', 'gglow')
        await page.wait_for_timeout(100)
        st3 = await page.evaluate("""() => { render(); const types=LM[cur.l].fxStack.map(x=>x.type); return {types, ok:types.includes('bevel')&&types.includes('gglow')&&types.includes('blur')}; }""")
        ok('bevel and gradient glow added', st3['ok'] is True)

        rt = await page.evaluate("""async () => {
          const before=JSON.parse(JSON.stringify(LM[cur.l].fxStack));
          const li=cur.l;
          const packed = pack();
          LM[cur.l].fxStack=[]; render();
          await unpack(packed);
          const after=LM[li]&&LM[li].fxStack;
          return {beforeLen:before.length, afterLen:(after||[]).length, same:JSON.stringify(before)===JSON.stringify(after), li};
        }""")
        ok('fxStack round-trips through pack/unpack', rt['beforeLen'] > 0 and rt['same'] is True)

        await page.evaluate("""() => { LM[cur.l].fxStack=[{id:'x',type:'blur',on:true,r:5}]; __fxStackAfterEdit(LM[cur.l],true); }""")
        await page.wait_for_timeout(100)
        await page.click('#fxStackClear')
        await page.wait_for_timeout(100)
        cleared = await page.evaluate("""() => ({len:LM[cur.l].fxStack.length, blur:LM[cur.l].blur})""")
        ok('clear stack empties stack and syncs flat', cleared['len'] == 0 and cleared['blur'] == 0)

        preset = await page.evaluate("""() => {
          const m=LM[cur.l]; m.fxStack=[{id:'b',type:'blur',on:true,r:9}]; __fxStackAfterEdit(m,true);
          m.blur=0;m.chroma=0;m.sat=0;m.hue=0;m.bri=100;m.con=105;m.inv=false;
          window.__fxStackSyncLegacy(m,'blur'); window.__fxStackSyncLegacy(m,'chroma'); window.__fxStackSyncLegacy(m,'adjust');
          if(Array.isArray(m.fxStack)&&window.__fxStackSyncFlat) window.__fxStackSyncFlat(m);
          return {sat:m.sat, blur:m.blur, hasBlur:(m.fxStack||[]).some(x=>x.type==='blur'), hasAdj:(m.fxStack||[]).some(x=>x.type==='adjust')};
        }""")
        ok('preset-style flat update syncs active stack', preset['sat'] == 0 and preset['blur'] == 0 and preset['hasBlur'] is False and preset['hasAdj'] is True)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0)
        if bad:
            for e in bad[:8]: print('  ERR:', e[:400])

        await browser.close()

if __name__ == '__main__':
    asyncio.run(main())
