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
      // humanoid rig layer
      const r=defRig(1); LM.push({n:'SVG Rig',v:1,o:1,type:'rig',rig:rigCopy(r)});
      frames.forEach(f=>{ f.c.push(document.createElement('canvas')); f.c[f.c.length-1].width=W; f.c[f.c.length-1].height=H; if(!f.rig) f.rig={}; if(!f.v) f.v={}; });
      const ri=LM.length-1; cur.l=ri; if(typeof sync==='function') sync();
      frames[0].rig[ri]=rigCopy(r); LM[ri].rig=rigCopy(r);
      const svg1=window.__exportFrameSVG(0);
      out.hasRigFn = typeof window.rigPoseToSVG==='function';
      out.humanVector = svg1.indexOf('data-rig-vector="1"')>=0 && svg1.indexOf('data-rig-template="humanoid"')>=0;
      out.humanPaths = (svg1.match(/<path /g)||[]).length >= 6;
      out.humanHead = (svg1.match(/<circle /g)||[]).length >= 1;
      const rigGroup=(s)=>{ const k=s.indexOf('data-layer="SVG Rig"'); if(k<0) return ''; const e=s.indexOf('</g>',k); return e<0?'':s.slice(k,e); };
      const gg1=rigGroup(svg1);
      out.noPngWhenNoProp = gg1.length>0 && gg1.indexOf('data:image/png')<0 && gg1.indexOf('data-rig-vector="1"')>=0;
      // stretch changes vector geometry
      const r2=rigCopy(r); r2.armStretch=1.6; frames[0].rig[ri]=r2; LM[ri].rig=rigCopy(r2);
      const svgStretch=window.__exportFrameSVG(0);
      out.stretchDiffers = svgStretch!==svg1;
      frames[0].rig[ri]=rigCopy(r); LM[ri].rig=rigCopy(r);
      // prop embeds as separate image while rig stays vector
      const pc=document.createElement('canvas'); pc.width=24; pc.height=24; const pctx=pc.getContext('2d'); pctx.fillStyle='#e5484d'; pctx.fillRect(0,0,24,24);
      PROPS.push({n:'SVG Test Prop',c:pc}); const pi=PROPS.length-1;
      const rp=rigCopy(r); rp.prop={id:pi,socket:'rHa',rot:0,size:0.3,flip:false,pivot:{x:.5,y:.5}};
      frames[0].rig[ri]=rp; LM[ri].rig=rigCopy(rp);
      const svgProp=window.__exportFrameSVG(0);
      out.propVector = svgProp.indexOf('data-rig-vector="1"')>=0;
      out.propImage = svgProp.indexOf('data-rig-prop="1"')>=0 && (svgProp.match(/<image /g)||[]).length>=1;
      frames[0].rig[ri]=rigCopy(r); LM[ri].rig=rigCopy(r);
      // quadruped template vector output with custom bone paths
      const qL=window.__addRigTemplate('quadruped');
      const qi=LM.findIndex(m=>m===qL);
      const svgQ=window.__exportFrameSVG(0);
      out.quadVector = svgQ.indexOf('data-rig-template="quadruped"')>=0;
      out.quadBoneLines = (svgQ.match(/<line /g)||[]).length >= 12;
      // bone-type layer also emits vector rig
      const bL={n:'SVG Bone',v:1,o:1,type:'bone',rig:rigCopy(r)};
      LM.push(bL); const bi=LM.length-1; frames.forEach(f=>{ f.c.push(document.createElement('canvas')); f.c[f.c.length-1].width=W; f.c[f.c.length-1].height=H; if(f.rig) f.rig[bi]=rigCopy(r); });
      const svgB=window.__exportFrameSVG(0);
      out.boneVector = svgB.indexOf('data-rig-vector="1"')>=0 && svgB.indexOf('data-rig-template="humanoid"')>=0;
      return out;
    }""")

    ok('rigPoseToSVG exposed', r.get('hasRigFn'), r)
    ok('humanoid rig SVG is vector paths/circles (not PNG)', r.get('humanVector') and r.get('humanPaths') and r.get('humanHead') and r.get('noPngWhenNoProp'), r)
    ok('rig stretch reflected in SVG geometry', r.get('stretchDiffers'), r)
    ok('rig prop embeds as separate image while rig stays vector', r.get('propVector') and r.get('propImage'), r)
    ok('quadruped rig SVG vector includes custom bone lines', r.get('quadVector') and r.get('quadBoneLines'), r)
    ok('bone-type layer SVG exports vector rig', r.get('boneVector'), r)

    context.close(); browser.close()

bad = [c for c in checks if not c[1]]
print(f'RIG SVG EXPORT SMOKE: {len(checks)-len(bad)}/{len(checks)} passed')
if errors:
    for e in errors: print(' - ' + e)
raise SystemExit(1 if bad or errors else 0)
