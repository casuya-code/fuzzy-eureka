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
      const out={};
      // template layers
      const hL = window.__addRigTemplate('humanoid');
      const qL = window.__addRigTemplate('quadruped');
      const qIdx = LM.findIndex(m=>m===qL);
      out.humanAdded = !!hL && hL.type==='rig' && !!hL.rig && !!hL.rig.bones===false;
      out.quadAdded = !!qL && qL.type==='rig' && qL.rig && qL.rig.template==='quadruped';
      out.quadBones = qL && qL.rig && qL.rig.bones ? Object.keys(qL.rig.bones).length : 0;
      out.quadJoints = qL && qL.rig && qL.rig.j ? Object.keys(qL.rig.j).length : 0;
      out.quadPoseSet = !!(frames[cur.f].rig && frames[cur.f].rig[qIdx] && frames[cur.f].rig[qIdx].template==='quadruped');
      // rigCopy / rigLerp preserve template/bones
      const copy = rigCopy(qL.rig);
      out.copyTemplate = copy.template==='quadruped';
      out.copyBones = !!(copy.bones && copy.bones.flEl);
      const lerped = rigLerp(qL.rig, qL.rig, 0.5);
      out.lerpTemplate = lerped.template==='quadruped';
      // custom joint move + copy/paste pose
      cur.l = qIdx;
      const pose0 = rigCopy(getEditPose());
      const oldEl = {x:pose0.j.flEl.x, y:pose0.j.flEl.y};
      moveRigJoint(pose0, 'flEl', {x:oldEl.x+13, y:oldEl.y+9});
      out.customMove = Math.abs(pose0.j.flEl.x-(oldEl.x+13))<0.01 && Math.abs(pose0.j.flEl.y-(oldEl.y+9))<0.01;
      const poseA = getEditPose();
      poseA.j.tail2.x += 25; poseA.j.tail2.y -= 11;
      const copied = window.__copyRigPose();
      const savedTail = {x:poseA.j.tail2.x, y:poseA.j.tail2.y};
      poseA.j.tail2.x -= 40; poseA.j.tail2.y += 13;
      const pasted = window.__pasteRigPose();
      const afterPaste = getEditPose();
      out.pasteOk = copied && pasted && Math.abs(afterPaste.j.tail2.x-savedTail.x)<0.01 && Math.abs(afterPaste.j.tail2.y-savedTail.y)<1 && afterPaste.template==='quadruped' && !!afterPaste.bones;
      // applyPose on quadruped full pose
      const quadFull = rigCopy(getEditPose());
      out.applyFn = typeof window.applyPose==='function';
      const applied = window.applyPose({n:'Quad', d:quadFull});
      out.applyQuad = applied && getEditPose().template==='quadruped';
      // export pose library with full rig pose refs
      POSES.push({n:'Quad Test Pose', d: rigCopy(quadFull)});
      const exp = window.__poseLibraryExportObject();
      const preset = exp && exp.poseLibrary && exp.poseLibrary.presets && exp.poseLibrary.presets['Quad Test Pose'];
      out.exportOk = !!(exp && exp.format==='flipbook-pose-library' && preset && preset.template==='quadruped' && preset.bones && preset.bones.flEl);
      out.exportRefs = !!(exp && exp.poseLibrary && exp.poseLibrary.meta && exp.poseLibrary.meta.templateRefs && exp.poseLibrary.meta.templateRefs['Quad Test Pose']);
      // import full pose preserves template/bones (mapImportedPosePreset full branch)
      const impObj = {poseLibrary:{presets:{'Quad Imported': preset},meta:{standingHeight:300}}};
      const impRes = importPoseLibraryObject(impObj);
      const impPose = POSES.find(p=>p.n==='Quad Imported');
      out.importOk = !!(impRes && impRes.added>=1 && impPose && impPose.d && impPose.d.template==='quadruped' && impPose.d.bones && impPose.d.bones.flEl);
      // render quadruped offscreen without throwing
      try{
        const tc=document.createElement('canvas'); tc.width=320; tc.height=200; const tcx=tc.getContext('2d');
        drawRig(tcx, rigCopy(quadFull), {});
        out.drawOk = true;
      }catch(e){ out.drawOk = false; out.drawErr = String(e); }
      // bone layer pose lookup works (queue 26 fix)
      const bL={n:'Teen Bone',v:1,o:1,type:'bone',rig:rigCopy(quadFull)};
      LM.push(bL); const bIdx=LM.length-1; frames[cur.f].rig[bIdx]=rigCopy(quadFull);
      out.bonePose = !!rigPoseFor(cur.f, bIdx);
      // reset pose keeps quadruped template via button handler direct check (function path)
      const resetPose = (LM[bIdx].rig && LM[bIdx].rig.template==='quadruped') ? defQuadruped(1) : defRig(1);
      out.resetTemplate = resetPose.template==='quadruped' && !!resetPose.bones;
      return out;
    }""")

    ok('humanoid rig template added', r.get('humanAdded'), r)
    ok('quadruped rig template added', r.get('quadAdded') and r.get('quadBones',0) >= 12 and r.get('quadJoints',0) >= 16 and r.get('quadPoseSet'), {'quadAdded':r.get('quadAdded'),'bones':r.get('quadBones'),'joints':r.get('quadJoints'),'poseSet':r.get('quadPoseSet')})
    ok('rigCopy and rigLerp preserve template/bones', r.get('copyTemplate') and r.get('copyBones') and r.get('lerpTemplate'), r)
    ok('custom template joint can be moved', r.get('customMove'), r)
    ok('copy/paste pose preserves quadruped template/bones', r.get('pasteOk') and r.get('applyFn') and r.get('applyQuad'), r)
    ok('pose library export carries full rig pose refs', r.get('exportOk') and r.get('exportRefs'), r)
    ok('pose library import preserves template/bones', r.get('importOk'), r)
    ok('quadruped rig renders without error', r.get('drawOk'), r)
    ok('bone layer resolves rig pose', r.get('bonePose'), r)
    ok('quadruped reset template retains bones', r.get('resetTemplate'), r)

    context.close(); browser.close()

bad = [c for c in checks if not c[1]]
print(f'RIG PRESETS/POSE LIBRARY SMOKE: {len(checks)-len(bad)}/{len(checks)} passed')
if errors:
    for e in errors: print(' - ' + e)
raise SystemExit(1 if bad or errors else 0)
