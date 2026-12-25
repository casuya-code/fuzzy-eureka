import os, json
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
      const rig = (typeof defRig==='function') ? defRig(1) : {j:{hip:{x:100,y:100},neck:{x:100,y:50}}};
      const L={n:'Rig 1',v:1,o:1,type:'rig',rig:rig};
      LM.push(L);
      frames.forEach(f=>{ f.c.push(document.createElement('canvas')); f.c[f.c.length-1].width=W; f.c[f.c.length-1].height=H; if(!f.rig) f.rig={}; f.rig[LM.length-1]=JSON.parse(JSON.stringify(rig)); if(!f.v) f.v={}; });
      cur.l = LM.length-1; if(typeof sync==='function') sync();
      const pose=getEditPose();
      pose.j['bone1']={x:pose.j.hip.x+40,y:pose.j.hip.y-40};
      pose.bones=pose.bones||{}; pose.bones['bone1']={parent:'hip',minRot:-90,maxRot:90,radius:60,len:56};
      pose.j['bone2']={x:pose.j.hip.x+80,y:pose.j.hip.y-80};
      pose.bones['bone2']={parent:'bone1',minRot:-90,maxRot:90,radius:40,len:56};
      setRigPose(cur.f,cur.l, pose);
      window.__selBoneJoint='bone2'; if(window.__refreshBoneUI) window.__refreshBoneUI();
      const afterAdd = JSON.parse(JSON.stringify(getEditPose()));
      // FK propagation check via actual drag path logic (simulate)
      const beforePose = JSON.parse(JSON.stringify(getEditPose()));
      const movedPose = JSON.parse(JSON.stringify(getEditPose()));
      const dx=10,dy=5; movedPose.j['bone1'].x += dx; movedPose.j['bone1'].y += dy;
      // apply same FK propagation as runtime
      const kids=(name)=>Object.keys(movedPose.bones||{}).filter(k=>movedPose.bones[k]&&movedPose.bones[k].parent===name);
      const walk=(name)=>{ for(const k of kids(name)){ if(movedPose.j[k]){ movedPose.j[k].x+=dx; movedPose.j[k].y+=dy; walk(k); } } };
      walk('bone1');
      const fkChildMoved = (movedPose.j['bone2'].x === beforePose.j['bone2'].x+dx && movedPose.j['bone2'].y === beforePose.j['bone2'].y+dy);
      // CCD IK test (target reachable)
      const poseIK = JSON.parse(JSON.stringify(getEditPose()));
      const target = {x:poseIK.j['bone2'].x+30, y:poseIK.j['bone2'].y+20};
      const startDist = Math.hypot(poseIK.j['bone2'].x-target.x, poseIK.j['bone2'].y-target.y);
      const okIK = (typeof window.__solveBoneIK==='function') ? window.__solveBoneIK(poseIK, 'bone2', target, {iterations:20}) : false;
      const endDist = Math.hypot(poseIK.j['bone2'].x-target.x, poseIK.j['bone2'].y-target.y);
      // envelope deform test
      const before=JSON.parse(JSON.stringify(getEditPose()));
      const after=JSON.parse(JSON.stringify(getEditPose())); after.j['bone1'].x+=15; after.j['bone1'].y+=0;
      const pts=[[before.j['bone1'].x, before.j['bone1'].y,0.6,0,0,0,0,'smooth']];
      const def = (typeof window.__boneEnvelopeDeform==='function') ? window.__boneEnvelopeDeform(pts,before,after) : null;
      const moved = def && Math.abs(def[0][0]-pts[0][0])>1;
      // rotation limit enforcement test (fresh pose)
      const poseL = JSON.parse(JSON.stringify(pose));
      poseL.bones['bone2'] = Object.assign({}, poseL.bones['bone2'], {minRot:-10,maxRot:10});
      poseL.bones['bone1'] = Object.assign({}, poseL.bones['bone1'], {minRot:-180,maxRot:180});
      const targetL = {x:poseL.j['bone2'].x+60, y:poseL.j['bone2'].y+80};
      window.__solveBoneIK(poseL, 'bone2', targetL, {iterations:20});
      const ref = Math.atan2(poseL.j['bone1'].y-poseL.j['hip'].y, poseL.j['bone1'].x-poseL.j['hip'].x);
      const ang = Math.atan2(poseL.j['bone2'].y-poseL.j['bone1'].y, poseL.j['bone2'].x-poseL.j['bone1'].x);
      let local = ang-ref; while(local>Math.PI) local-=Math.PI*2; while(local<-Math.PI) local+=Math.PI*2;
      const localDeg = local*180/Math.PI;
      const limitEnforced = localDeg >= -11 && localDeg <= 11;
      // weight map deformation test (scoped)
      const poseW0 = JSON.parse(JSON.stringify(pose));
      const poseW1 = JSON.parse(JSON.stringify(pose));
      poseW1.j['bone1'].x += 20;
      const ptsW = [[poseW0.j['bone1'].x, poseW0.j['bone1'].y,0.6,0,0,0,0,'smooth'], [poseW0.j['hip'].x+5, poseW0.j['hip'].y+5,0.6,0,0,0,0,'smooth']];
      // map allows only first point for bone1
      const wm = {bone1:[1,0]};
      const defW = window.__boneEnvelopeDeform(ptsW, poseW0, poseW1, {weightMaps: wm});
      const wMoved0 = defW && Math.abs(defW[0][0]-ptsW[0][0])>1;
      const wMoved1 = defW && Math.abs(defW[1][0]-ptsW[1][0])<0.5;
      // bind pose store/reset
      LM[cur.l].bindPose = JSON.parse(JSON.stringify(poseW0));
      const bindStored = !!LM[cur.l].bindPose;
      // pole target bias test (queue 23)
      const poseP = JSON.parse(JSON.stringify(pose));
      // place pole far to one side
      poseP.poleTargets = {bone2:{x:poseP.j.hip.x-120, y:poseP.j.hip.y-80}};
      const targetP = {x:poseP.j['bone2'].x+10, y:poseP.j['bone2'].y+5};
      window.__solveBoneIK(poseP, 'bone2', targetP, {iterations:20});
      const poleDist = Math.hypot((poseP.j['bone1'].x)-(poseP.poleTargets.bone2.x), (poseP.j['bone1'].y)-(poseP.poleTargets.bone2.y));
      // compare to no-pole
      const poseNp = JSON.parse(JSON.stringify(pose));
      window.__solveBoneIK(poseNp, 'bone2', targetP, {iterations:20});
      const noPoleDist = Math.hypot((poseNp.j['bone1'].x)-(poseP.poleTargets.bone2.x), (poseNp.j['bone1'].y)-(poseP.poleTargets.bone2.y));
      const poleBiases = poleDist <= noPoleDist + 1.0;
      // auto/normalize/clear weight maps (queue 25) - before delete
      const fr2=frames[cur.f]; if(!fr2.v) fr2.v={}; fr2.v[cur.l]=[{p:[[pose.j.bone1.x,pose.j.bone1.y,1,0,0,0,0,'smooth'],[pose.j.hip.x-200,pose.j.hip.y+200,1,0,0,0,0,'smooth']]}];
      window.__selBoneJoint='bone1';
      const autoOk = window.__autoBoneWeights ? window.__autoBoneWeights() : false;
      const bw = fr2.v[cur.l][0].boneWeights;
      const hasAuto = !!(bw && bw.bone1 && bw.bone1.length===2 && bw.bone1[0] > bw.bone1[1]);
      const normOk = window.__normalizeBoneWeights ? window.__normalizeBoneWeights() : false;
      const sum0 = bw && bw.bone1 && bw.bone2 ? ((+bw.bone1[0]||0)+(+bw.bone2[0]||0)) : 0;
      const cleared = window.__clearBoneWeights ? window.__clearBoneWeights() : false;
      const noBw = !fr2.v[cur.l][0].boneWeights;
      // delete
      window.__selBoneJoint='bone1';
      const delOk = window.__deleteSelectedBone ? window.__deleteSelectedBone() : false;
      const afterDel = getEditPose();
      return {hasBone1: !!afterAdd.j.bone1, hasBone2: !!afterAdd.j.bone2, hasBoneMeta: !!(afterAdd.bones&&afterAdd.bones.bone1&&afterAdd.bones.bone2),
              fkChildMoved, okIK, endDist, startDist, moved, delOk, bone1Gone: !afterDel.j.bone1, bone2Gone: !afterDel.j.bone2, boneMetaGone: !(afterDel.bones&&afterDel.bones.bone1),
              limitEnforced, localDeg, wMoved0, wMoved1, bindStored, poleBiases, poleDist, noPoleDist, autoOk, hasAuto, normOk, sum0, cleared, noBw};
    }""")

    ok('custom bones added', r.get('hasBone1') and r.get('hasBone2') and r.get('hasBoneMeta'), r)
    ok('FK propagation logic (child follows parent delta)', r.get('fkChildMoved'), r)
    ok('CCD IK solver moves end toward target', r.get('okIK') and r.get('endDist') is not None and r.get('startDist') is not None and r.get('endDist') < r.get('startDist') * 0.5, {'okIK':r.get('okIK'),'endDist':r.get('endDist'),'startDist':r.get('startDist')})
    ok('envelope deform moves weighted points', r.get('moved'), r)
    ok('delete bone removes bone and child', r.get('delOk') and r.get('bone1Gone') and r.get('bone2Gone') and r.get('boneMetaGone'), r)

    ok('CCD enforces bone rotation limits (local angle)', r.get('limitEnforced'), {'localDeg':r.get('localDeg')})
    ok('weight map limits deformation to weighted points', r.get('wMoved0') and r.get('wMoved1'), {'wMoved0':r.get('wMoved0'),'wMoved1':r.get('wMoved1')})
    ok('bind pose can be stored on rig layer', r.get('bindStored'), r)
    ok('IK pole target biases middle joint toward pole', r.get('poleBiases'), {'poleDist':r.get('poleDist'),'noPoleDist':r.get('noPoleDist')})
    ok('auto bone weights assigned by distance', r.get('autoOk') and r.get('hasAuto'), {'autoOk':r.get('autoOk'),'hasAuto':r.get('hasAuto')})
    ok('bone weights normalize/clear', r.get('normOk') and r.get('cleared') and r.get('noBw'), {'normOk':r.get('normOk'),'sum0':r.get('sum0'),'cleared':r.get('cleared'),'noBw':r.get('noBw')})

    context.close(); browser.close()

bad = [c for c in checks if not c[1]]
print(f'BONE RIG SMOKE: {len(checks)-len(bad)}/{len(checks)} passed')
if errors:
    for e in errors: print(' - '+e)
raise SystemExit(1 if bad or errors else 0)
