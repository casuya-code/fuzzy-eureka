import os
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
checks = []

def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond:
        errors.append(name + ((' :: ' + str(detail)) if detail else ''))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1400, 'height': 900})
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function("() => !!window.__flipbookBooted", timeout=15000)

    # 1. Panel injected + helper API loaded
    r = page.evaluate("""() => {
      const card = document.getElementById('rigEditorCard');
      const sel = document.getElementById('reBoneSel');
      const api = window.AvaRigEditor;
      return {
        api: !!(api && typeof api.paintWeights === 'function' && typeof api.setBoneParent === 'function' && typeof api.autoWeights === 'function'),
        card: !!card, inRigPane: !!(card && card.closest('#phase-rig')),
        controls: ['reBoneSel','reBoneName','reRename','reParentSel','reReparent','reValidate','reDup','reDelete','reFalloff','reWeightMode','reWeightRadius','reShowWeights','reWeightSmooth','reWeightLimit','reWeightNormalize','reWeightAuto','reWeightClear','reWeightStats'].every(id => !!document.getElementById(id)),
        selExists: !!sel
      };
    }""")
    ok('AvaRigEditor helper API loaded', r.get('api'), r)
    ok('Bone Rig Editor panel injected in Rig phase', r.get('card') and r.get('inRigPane'), r)
    ok('Panel controls present', r.get('controls'), r)

    # 2. Build rig layer + custom bones + vector layer with shapes using bone names
    setup = page.evaluate("""() => {
      const rig = defRig(1);
      rig.j.b1 = {x: rig.j.hip.x + 30, y: rig.j.hip.y - 20};
      rig.j.b2 = {x: rig.j.hip.x + 70, y: rig.j.hip.y - 50};
      rig.bones = {
        b1: {parent:'hip', minRot:-80, maxRot:80, radius:60, len:40},
        b2: {parent:'b1', minRot:-60, maxRot:60, radius:40, len:50}
      };
      rig.poleTargets = { b2: {x: rig.j.hip.x - 40, y: rig.j.hip.y - 60} };
      const L = {n:'Bone Rig Test', v:1, o:1, type:'bone', boneLayer:true, rig:rig};
      LM.push(L);
      frames.forEach(f => { f.c.push(mk()); if(!f.rig) f.rig={}; f.rig[LM.length-1] = JSON.parse(JSON.stringify(rig)); if(!f.v) f.v={}; });
      const rigIdx = LM.length-1;
      const VL = {n:'Vectors', v:1, o:1, type:'vector'};
      LM.push(VL);
      frames.forEach(f => { f.c.push(mk()); if(!f.v) f.v={}; });
      const vIdx = LM.length-1;
      frames.forEach(f => {
        f.v[vIdx] = [{p:[[rig.j.b1.x, rig.j.b1.y], [rig.j.b1.x+10, rig.j.b1.y+4], [200, 360]], c:'#16202b', w:4, closed:false, boneWeights:{b1:[1,0.5,0], b2:[0,0.5,1]}}];
      });
      cur.f = 0; cur.l = rigIdx;
      window.__selBoneJoint = 'b2';
      if(window.__refreshBoneUI) window.__refreshBoneUI();
      if(window.__refreshRigEditor) window.__refreshRigEditor();
      if(typeof sync === 'function') sync();
      return {rigIdx, vIdx, bones: Object.keys(rig.bones), sel: document.getElementById('reBoneSel').value, options: Array.from(document.getElementById('reBoneSel').options).map(o=>o.value)};
    }""")
    ok('Editor lists custom bones from rig layer', setup.get('options') == ['b1','b2'] and setup.get('sel') == 'b2', setup)

    # 3. Panel rename updates hierarchy, child parent, pole target, and weight maps
    ren = page.evaluate("""() => {
      const vIdx = +Object.keys(frames[cur.f].v).find(k => Array.isArray(frames[cur.f].v[k]) && frames[cur.f].v[k].length);
      document.getElementById('reBoneSel').value = 'b1';
      document.getElementById('reBoneSel').dispatchEvent(new Event('change'));
      document.getElementById('reBoneName').value = 'upperArm';
      document.getElementById('reRename').click();
      const pose = rigPoseFor(cur.f, cur.l);
      const shape = frames[cur.f].v[vIdx][0];
      return {
        joint: !!pose.j.upperArm, oldJoint: !!pose.j.b1,
        meta: !!pose.bones.upperArm, childParent: pose.bones.b2 && pose.bones.b2.parent,
        poleRenamed: !!(pose.poleTargets && pose.poleTargets.b2 && !pose.poleTargets.b1),
        sel: window.__selBoneJoint,
        weightRenamed: !!(shape.boneWeights && shape.boneWeights.upperArm && !shape.boneWeights.b1),
        weightVals: shape.boneWeights && shape.boneWeights.upperArm,
        status: document.getElementById('reStatus').textContent
      };
    }""")
    ok('Rename bone via panel updates pose and selection', ren.get('joint') and not ren.get('oldJoint') and ren.get('meta') and ren.get('sel') == 'upperArm', ren)
    ok('Rename updates child parent, pole and weight maps', ren.get('childParent') == 'upperArm' and ren.get('weightRenamed') and ren.get('weightVals') == [1, 0.5, 0] and ren.get('poleRenamed'), ren)

    # 4. Parent select excludes cycles/self; reparent updates parent + validation status
    rep = page.evaluate("""() => {
      document.getElementById('reBoneSel').value = 'b2';
      document.getElementById('reBoneSel').dispatchEvent(new Event('change'));
      const opts = Array.from(document.getElementById('reParentSel').options).map(o=>o.value);
      document.getElementById('reBoneSel').value = 'upperArm';
      document.getElementById('reBoneSel').dispatchEvent(new Event('change'));
      const optsUpper = Array.from(document.getElementById('reParentSel').options).map(o=>o.value);
      document.getElementById('reBoneSel').value = 'b2';
      document.getElementById('reBoneSel').dispatchEvent(new Event('change'));
      document.getElementById('reParentSel').value = 'hip';
      document.getElementById('reReparent').click();
      const pose = rigPoseFor(cur.f, cur.l);
      document.getElementById('reValidate').click();
      const valStatus = document.getElementById('reStatus').textContent;
      return {opts, optsUpper, parent: pose.bones.b2.parent, valStatus};
    }""")
    ok('Parent dropdown excludes self/cycle candidates', 'b2' not in rep.get('opts') and 'b2' not in rep.get('optsUpper') and 'upperArm' in rep.get('opts'), rep)
    ok('Reparent via panel + Validate OK status', rep.get('parent') == 'hip' and 'OK' in rep.get('valStatus'), rep)

    # 5. Weight tools via panel on vector layer
    wt = page.evaluate("""() => {
      const vIdx = +Object.keys(frames[cur.f].v).find(k => Array.isArray(frames[cur.f].v[k]) && frames[cur.f].v[k].length);
      cur.l = vIdx;
      window.__selBoneJoint = 'upperArm';
      if(window.__refreshBoneUI) window.__refreshBoneUI();
      const shape = frames[cur.f].v[vIdx][0];
      delete shape.boneWeights;
      document.getElementById('reWeightAuto').click();
      const bw = shape.boneWeights || {};
      const names = Object.keys(bw);
      let sum0 = 0, sum1 = 0;
      names.forEach(k=>{ sum0 += bw[k][0]||0; sum1 += bw[k][1]||0; });
      const autoHas = names.length >= 2 && sum0 > 0 && Math.abs(sum0-1) < 1e-4 && Math.abs(sum1-1) < 1e-4;
      // Force 5-bone weights then Limit 4 => max 4 influences, sum 1
      shape.boneWeights = {upperArm:[0.4,0.2,0.1], b2:[0.3,0.2,0.1], x1:[0.1,0.2,0.2], x2:[0.1,0.2,0.2], x3:[0.1,0.2,0.2]};
      document.getElementById('reMaxInfluences').value = '4';
      document.getElementById('reWeightLimit').click();
      function nInfluences(sh, i){ let c=0; for(const k of Object.keys(sh.boneWeights)) if((sh.boneWeights[k][i]||0) > 0) c++; return c; }
      const counts = [0,1,2].map(i=>nInfluences(shape, i));
      const limSum = [0,1,2].map(i=>Object.keys(shape.boneWeights).reduce((s,k)=>s+(shape.boneWeights[k][i]||0),0));
      // Smooth peak
      shape.boneWeights = {upperArm:[1,0,0]};
      document.getElementById('reSmoothIters').value = '2';
      document.getElementById('reSmoothStrength').value = '0.5';
      document.getElementById('reWeightSmooth').click();
      const smooth0 = shape.boneWeights.upperArm[0];
      const smooth1 = shape.boneWeights.upperArm[1];
      // Normalize button
      shape.boneWeights = {upperArm:[2,0.5,0], b2:[2,0.5,0]};
      document.getElementById('reWeightNormalize').click();
      const normSum = (shape.boneWeights.upperArm[0]||0)+(shape.boneWeights.b2[0]||0);
      // Clear bone removes only selected bone map
      document.getElementById('reWeightClear').click();
      const cleared = !shape.boneWeights.upperArm && !!shape.boneWeights.b2;
      return {vIdx, autoHas, autoNames: names, counts, limSum, smooth0, smooth1, normSum, cleared, statsText: document.getElementById('reWeightStats').textContent};
    }""")
    ok('Auto weights via panel assigns normalized multi-bone maps on shape.p', wt.get('autoHas'), wt)
    ok('Limit influences caps at 4 and renormalizes each point', wt.get('counts') == [4,4,4] and all(abs(s-1) < 1e-4 for s in wt.get('limSum', [])), wt)
    ok('Smooth weights changes peak and spreads to neighbor', 0 < wt.get('smooth0', 1) < 1 and wt.get('smooth1', 0) > 0, wt)
    ok('Normalize via panel sums to 1; Clear bone removes only selected map', abs(wt.get('normSum', 0)-1) < 1e-4 and wt.get('cleared'), wt)
    ok('Weight stats readout updates', 'Weights' in wt.get('statsText', ''), wt)

    # 6. Falloff/mode UI options feed pointer paint options; overlay shows heat map nodes
    ov = page.evaluate("""() => {
      const vIdx = +Object.keys(frames[cur.f].v).find(k => Array.isArray(frames[cur.f].v[k]) && frames[cur.f].v[k].length);
      cur.l = vIdx;
      document.getElementById('reWeightRadius').value = '80';
      document.getElementById('reFalloff').value = 'linear';
      document.getElementById('reWeightMode').value = 'add';
      const opts = window.__rigWeightPaintOpts();
      const shape = frames[cur.f].v[vIdx][0];
      shape.p = [[100,100],[160,100],[300,300]];
      shape.boneWeights = {upperArm:[0.2,0,0], b2:[0.5,0.5,0.5]};
      const res = window.AvaRigEditor.paintWeights([shape], 'upperArm', 100, 100, opts.radius, 0.5, {mode:opts.mode, falloff:opts.falloff});
      const w0 = shape.boneWeights.upperArm[0], w1 = shape.boneWeights.upperArm[1], w2 = shape.boneWeights.upperArm[2];
      // fixed radial painter uses shape.p too
      const rs = {p:[[50,50],[200,200]]};
      window.__paintBoneWeightsRadial(rs, 'upperArm', 50, 50, 60, 1);
      const radialOk = !!(rs.boneWeights && rs.boneWeights.upperArm && rs.boneWeights.upperArm[0] > 0 && rs.boneWeights.upperArm[1] === 0);
      // show weights overlay
      const cb = document.getElementById('reShowWeights'); cb.checked = true;
      cb.dispatchEvent(new Event('change'));
      render();
      const drew = window.__drawBoneWeightOverlay(cx);
      return {opts, res, w0, w1, w2, radialOk, overlay: window.__boneWeightOverlay, drew, counts: Array.isArray(shape.boneWeights.upperArm)};
    }""")
    ok('Falloff/Mode/Radius UI feed weight paint options', ov.get('opts', {}).get('falloff') == 'linear' and ov.get('opts', {}).get('mode') == 'add' and ov.get('opts', {}).get('radius') == 80, ov)
    ok('Add-mode linear falloff paint increases weight inside radius only', ov.get('w0', 0) > 0.2 and 0 < ov.get('w1', 0) < ov.get('w0', 0) and ov.get('w2') == 0, ov)
    ok('Legacy radial painter handles shape.p', ov.get('radialOk'), ov)
    ok('Show weights overlay toggle draws node heat map', ov.get('overlay') and ov.get('drew', 0) == 3, ov)

    # 7. Duplicate + delete via panel (with weight cleanup); bind pose and project persistence
    fin = page.evaluate("""() => {
      cur.l = LM.findIndex(m=>m && m.type==='bone' && m.n==='Bone Rig Test');
      window.__selBoneJoint = 'b2';
      window.__refreshBoneUI(); window.__refreshRigEditor();
      document.getElementById('reDup').click();
      let pose = rigPoseFor(cur.f, cur.l);
      const dupName = window.__selBoneJoint;
      const dupOk = !!pose.bones[dupName] && pose.bones[dupName].parent === 'b2' && !!pose.j[dupName];
      document.getElementById('reDelete').click();
      pose = rigPoseFor(cur.f, cur.l);
      const delOk = !pose.bones[dupName] && !pose.j[dupName] && !!pose.bones.b2;
      // delete subtree: upperArm has no children now (b2 reparented to hip)
      window.__selBoneJoint = 'upperArm'; window.__refreshBoneUI(); window.__refreshRigEditor();
      document.getElementById('reDelete').click();
      pose = rigPoseFor(cur.f, cur.l);
      const subDel = !pose.bones.upperArm && !pose.j.upperArm && !!pose.bones.b2;
      // bind pose + pack round-trip metadata
      window.__setRigBindPose();
      const vIdx = +Object.keys(frames[cur.f].v).find(k => Array.isArray(frames[cur.f].v[k]) && frames[cur.f].v[k].length);
      const shape = frames[cur.f].v[vIdx][0];
      const weightRemovedByDelete = !!(shape.boneWeights && !shape.boneWeights.upperArm && shape.boneWeights.b2);
      const packed = pack();
      const scene = packed.scenes[0];
      const lmData = scene.LM.find(m=>m.n==='Bone Rig Test');
      const hasBind = !!(lmData && lmData.bindPose && lmData.bindPose.bones && lmData.bindPose.bones.b2);
      const hasBoneFlag = !!(lmData && lmData.boneLayer === true);
      const packedShapeW = scene.frames[0].v[vIdx] && scene.frames[0].v[vIdx][0] && scene.frames[0].v[vIdx][0].boneWeights;
      return {dupOk, dupName, delOk, subDel, hasBind, hasBoneFlag, weightRemovedByDelete, packedShapeW};
    }""")
    ok('Duplicate bone via panel creates child joint/meta; delete removes selected', fin.get('dupOk') and fin.get('delOk'), fin)
    ok('Delete selected subtree keeps unrelated bones and cleans weight maps', fin.get('subDel') and fin.get('weightRemovedByDelete'), fin)
    ok('Bind pose + boneLayer flag persist in project pack', fin.get('hasBind') and fin.get('hasBoneFlag'), fin)
    ok('Vector shape boneWeights persist in project pack', isinstance(fin.get('packedShapeW'), dict) and 'b2' in fin.get('packedShapeW', {}), fin)

    # 8. Unpack round-trip restores bindPose + boneLayer + weights
    rt = page.evaluate("""async () => {
      const packed = pack();
      const copy = JSON.parse(JSON.stringify(packed));
      await unpack(copy);
      const lm = LM.find(m=>m && m.n==='Bone Rig Test');
      const scene = SC[si];
      const f0 = frames[0];
      const vData = f0 && f0.v ? Object.values(f0.v).find(a=>Array.isArray(a) && a.length && a[0] && a[0].boneWeights) : null;
      return {
        bind: !!(lm && lm.bindPose && lm.bindPose.bones && lm.bindPose.bones.b2),
        flag: !!(lm && lm.boneLayer === true),
        weights: !!(vData && vData[0].boneWeights && vData[0].boneWeights.b2)
      };
    }""")
    ok('Unpack restores bindPose, boneLayer flag and shape weight maps', rt.get('bind') and rt.get('flag') and rt.get('weights'), rt)

    context.close()
    browser.close()

bad = [c for c in checks if not c[1]]
print(f'RIG EDITOR PASS2 SMOKE: {len(checks)-len(bad)}/{len(checks)} passed')
if errors:
    for e in errors:
        print(' - ' + e)
raise SystemExit(1 if bad or errors else 0)
