import os
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
checks = []

def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond: errors.append(name + ((' :: ' + str(detail)) if detail else ''))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1400, 'height': 900})
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function("() => !!window.__flipbookBooted", timeout=15000)

    r = page.evaluate("""() => {
      const out={};
      out.hasApi = !!(window.AvaRigSVG && window.__exportFrameSVG && window.rigPoseToSVG);
      const base = defRig(1);
      LM.push({n:'Rig FX SVG',v:1,o:1,type:'rig',rig:rigCopy(base)});
      const ri = LM.length - 1;
      while (frames.length < 2) frames.push({c:[],rig:{},v:{}});
      frames.forEach(f=>{
        if(!f.c) f.c=[];
        if(!f.rig) f.rig={};
        if(!f.v) f.v={};
      });
      // ensure canvas slots exist for our layer
      frames.forEach(f=>{ while(f.c.length < LM.length){ const cv=document.createElement('canvas'); cv.width=W; cv.height=H; f.c.push(cv); } });
      cur.l = ri;
      frames[0].rig[ri] = rigCopy(base);
      frames[1].rig[ri] = rigCopy(base);
      LM[ri].rig = rigCopy(base);
      // frame 1 moves the whole rig +24px in x so auto smear fires compared to frame 0
      const moved = rigCopy(base);
      Object.keys(moved.j||{}).forEach(k=>{ if(moved.j[k] && typeof moved.j[k].x==='number') moved.j[k].x += 24; });
      frames[1].rig[ri] = moved;
      if (typeof GF !== 'undefined') { GF.autoSmear = true; }
      LM[ri].fxStack = [
        {type:'blur', r:3, on:true},
        {type:'adjust', sat:80, hue:20, bri:110, con:95, inv:true, on:true},
        {type:'glow', r:8, color:'#7df9ff', passes:2, on:true},
        {type:'shadow', dx:4, dy:5, blur:2, color:'#112233', alpha:0.5, on:true},
        {type:'tint', color:'#ff6600', amt:30, on:true},
        {type:'advcolor', rm:1.1, gm:0.9, bm:1, am:1, ro:10, go:0, bo:-5, ao:0, on:true},
        {type:'chroma', shift:3, on:true},
        {type:'bevel', size:2, on:true},
        {type:'gglow', r:12, c1:'#fff', c2:'#000', on:true}
      ];
      const svgFx = window.__exportFrameSVG(1);
      out.hasFilter = /<filter id="rigfx\\d+"/.test(svgFx);
      out.hasFeGaussian = svgFx.indexOf('feGaussianBlur') >= 0;
      out.hasFeDropShadow = svgFx.indexOf('feDropShadow') >= 0;
      out.hasFeComponent = svgFx.indexOf('<feComponentTransfer') >= 0;
      out.hasFeMerge = svgFx.indexOf('<feMerge') >= 0;
      out.fxGroup = /<g data-rig-fx="blur,adjust,glow,shadow,tint,advcolor"[^>]*filter="url\\(#rigfx\\d+\\)"/.test(svgFx);
      out.fxUnsupported = svgFx.indexOf('data-rig-fx-unsupported="chroma,bevel,gglow"') >= 0;
      out.stillVector = svgFx.indexOf('data-rig-vector="1"') >= 0;
      out.smearPresent = svgFx.indexOf('data-rig-smear="1"') >= 0 && (svgFx.match(/data-kind="auto"/g)||[]).length > 0;
      const svg0 = window.__exportFrameSVG(0);
      out.noSmearFirstFrame = svg0.indexOf('data-rig-smear="1"') < 0;
      out.firstFrameStillHasFx = /<filter id="rigfx\\d+"/.test(svg0);

      // auto smear off: no auto trails, velocity trails only when enabled
      if (typeof GF !== 'undefined') GF.autoSmear = false;
      LM[ri].velblur = false; LM[ri].vblur = 0; LM[ri].velblurLimbs = false;
      const svgNoSmear = window.__exportFrameSVG(1);
      out.offNoSmear = svgNoSmear.indexOf('data-rig-smear="1"') < 0;
      LM[ri].velblur = true; LM[ri].vblur = 10; LM[ri].velblurLimbs = true;
      const svgVel = window.__exportFrameSVG(1);
      out.velOnly = svgVel.indexOf('data-rig-smear="1"') >= 0 && svgVel.indexOf('data-kind="vel"') >= 0 && svgVel.indexOf('data-kind="auto"') < 0;
      if (typeof GF !== 'undefined') GF.autoSmear = true;
      LM[ri].velblur = false; LM[ri].vblur = 0; LM[ri].velblurLimbs = false;

      // unsupported-only effects: no filter group but fx metadata present? export falls back to plain rig
      LM[ri].fxStack = [{type:'chroma', shift:3, on:true}, {type:'gglow', r:8, c1:'#fff', c2:'#000', on:true}];
      const svgUnsup = window.__exportFrameSVG(1);
      out.noFilterForUnsupported = svgUnsup.indexOf('<filter id="rigfx') < 0 && svgUnsup.indexOf('data-rig-fx=') < 0;
      out.unsupportedStillVector = svgUnsup.indexOf('data-rig-vector="1"') >= 0;

      // cleanup our layer so the page state stays sane
      LM[ri].fxStack = [];
      if (typeof GF !== 'undefined') GF.autoSmear = true;
      return out;
    }""")

    ok('AvaRigSVG API and SVG export hooks loaded', r.get('hasApi'), r)
    ok('rig layer FX emitted as SVG filter primitives', r.get('hasFilter') and r.get('hasFeGaussian') and r.get('hasFeDropShadow') and r.get('hasFeComponent') and r.get('hasFeMerge'), r)
    ok('rig wrapper records supported effects and filter ref while staying vector', r.get('fxGroup') and r.get('stillVector'), r)
    ok('unsupported rig effects are reported, not silently vectorized', r.get('fxUnsupported'), r)
    ok('automatic rig smear vectorized from previous frame motion', r.get('smearPresent') and r.get('noSmearFirstFrame'), r)
    ok('first frame keeps FX filter but has no smear', r.get('firstFrameStillHasFx'), r)
    ok('auto smear off disables vector auto trails', r.get('offNoSmear'), r)
    ok('velocity blur emits only vel-kind vector trails when auto smear is off', r.get('velOnly'), r)
    ok('unsupported-only FX falls back to plain vector rig without empty filter', r.get('noFilterForUnsupported') and r.get('unsupportedStillVector'), r)

    context.close(); browser.close()

bad = [c for c in checks if not c[1]]
print(f'RIG EXPORT PARITY PASS 2 SMOKE: {len(checks)-len(bad)}/{len(checks)} passed')
if errors:
    for e in errors: print(' - ' + e)
raise SystemExit(1 if bad or errors else 0)
