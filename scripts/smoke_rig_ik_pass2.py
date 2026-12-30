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

    # 1. API loaded + IK panel injected with all controls
    r = page.evaluate("""() => {
      const api = window.AvaRigIK;
      const card = document.getElementById('rigIkCard');
      const ids = ['ikBoneSel','ikRootSel','ikSolverSel','ikEnabled','ikLocked','ikStiffness','ikPoleWeight','ikPoleAngle','ikIters','ikTol','ikApply','ikClear','ikPlacePole','ikClearPole','ikSolveNow','ikValidate','ikInfo','ikStatus'];
      return {
        api: !!(api && typeof api.solve === 'function' && typeof api.setConstraint === 'function' && typeof api.chainFor === 'function' && typeof api.hitPoleTarget === 'function'),
        card: !!(card && card.closest('#phase-rig')),
        controls: ids.every(id => !!document.getElementById(id)),
        missing: ids.filter(id => !document.getElementById(id))
      };
    }""")
    ok('AvaRigIK helper API loaded', r.get('api'), r)
    ok('IK Constraints & Pole panel injected in Rig phase', r.get('card'), r)
    ok('IK panel controls present', r.get('controls'), r)

    # 2. Build rig layer with a 3-bone custom chain + pole target
    setup = page.evaluate("""() => {
      const rig = defRig(1);
      const hip = rig.j.hip;
      rig.j.b1 = {x: hip.x + 50, y: hip.y - 30};
      rig.j.b2 = {x: hip.x + 100, y: hip.y - 50};
      rig.j.b3 = {x: hip.x + 150, y: hip.y - 50};
      rig.bones = {
        b1: {parent:'hip', minRot:-180, maxRot:180, radius:60, len:60},
        b2: {parent:'b1', minRot:-180, maxRot:180, radius:50, len:55},
        b3: {parent:'b2', minRot:-180, maxRot:180, radius:40, len:50}
      };
      rig.poleTargets = { b2: {x: hip.x + 20, y: hip.y + 100} };
      const L = {n:'IK Rig Test', v:1, o:1, type:'bone', boneLayer:true, rig:rig};
      LM.push(L);
      frames.forEach(f => { f.c.push(mk()); if(!f.rig) f.rig={}; f.rig[LM.length-1] = JSON.parse(JSON.stringify(rig)); if(!f.v) f.v={}; });
      const rigIdx = LM.length - 1;
      cur.f = 0; cur.l = rigIdx;
      window.__selBoneJoint = 'b2';
      if(window.__refreshBoneUI) window.__refreshBoneUI();
      if(window.__refreshRigIk) window.__refreshRigIk();
      if(typeof sync === 'function') sync();
      const pose = rigPoseFor(cur.f, cur.l);
      return {
        rigIdx,
        bones: Array.from(document.getElementById('ikBoneSel').options).map(o => o.value),
        rootOpts: Array.from(document.getElementById('ikRootSel').options).map(o => o.value),
        sel: document.getElementById('ikBoneSel').value,
        info: document.getElementById('ikInfo').textContent,
        crossSign: Math.sign((pose.j.b2.x - pose.j.hip.x) * (pose.j.b1.y - pose.j.hip.y) - (pose.j.b2.y - pose.j.hip.y) * (pose.j.b1.x - pose.j.hip.x))
      };
    }""")
    ok('IK panel lists custom bones and selects current bone', setup.get('bones') == ['b1','b2','b3'] and setup.get('sel') == 'b2', setup)
    ok('Chain root dropdown lists only ancestors of end bone', setup.get('rootOpts') == ['', 'b1', 'hip'], setup)
    ok('IK info shows chain, pole target and solver', 'b2 <- b1 <- hip' in setup.get('info', '') and 'pole: set' in setup.get('info', ''), setup)

    # 3. Apply IK constraint via panel -> metadata persisted on selected end bone
    applied = page.evaluate("""() => {
      document.getElementById('ikBoneSel').value = 'b2';
      document.getElementById('ikBoneSel').dispatchEvent(new Event('change'));
      document.getElementById('ikRootSel').value = '';
      document.getElementById('ikSolverSel').value = 'auto';
      document.getElementById('ikEnabled').checked = true;
      document.getElementById('ikLocked').checked = false;
      document.getElementById('ikStiffness').value = '0.1';
      document.getElementById('ikPoleWeight').value = '0.8';
      document.getElementById('ikPoleAngle').value = '15';
      document.getElementById('ikIters').value = '25';
      document.getElementById('ikTol').value = '0.25';
      document.getElementById('ikApply').click();
      const pose = rigPoseFor(cur.f, cur.l);
      const m = pose.bones.b2;
      return {
        enabled: m.ikEnabled, locked: !!m.ikLocked, stiffness: m.ikStiffness, poleWeight: m.ikPoleWeight,
        poleAngle: m.ikPoleAngle, iters: m.ikIterations, tol: m.ikTolerance, solver: m.ikSolver,
        hasRoot: !!m.ikRoot, status: document.getElementById('ikStatus').textContent
      };
    }""")
    ok('Apply IK stores solver/root/stiffness/pole settings on bone metadata',
       applied.get('enabled') is True and applied.get('locked') is False and abs(applied.get('stiffness', -1) - 0.1) < 1e-9
       and abs(applied.get('poleWeight', -1) - 0.8) < 1e-9 and applied.get('poleAngle') == 15 and applied.get('iters') == 25
       and abs(applied.get('tol', -1) - 0.25) < 1e-9 and applied.get('solver') == 'auto' and not applied.get('hasRoot') and 'IK applied to b2' in applied.get('status', ''), applied)

    # 4. Solve now with analytic pole vector: end stays at target, middle joint steers to pole side
    pole_solve = page.evaluate("""() => {
      document.getElementById('ikStiffness').value = '0';
      document.getElementById('ikPoleWeight').value = '1';
      document.getElementById('ikPoleAngle').value = '0';
      document.getElementById('ikSolverSel').value = 'auto';
      document.getElementById('ikEnabled').checked = true;
      document.getElementById('ikLocked').checked = false;
      const before = JSON.parse(JSON.stringify(rigPoseFor(cur.f, cur.l)));
      document.getElementById('ikSolveNow').click();
      const after = rigPoseFor(cur.f, cur.l);
      const pole = after.poleTargets.b2;
      const cross = (p) => Math.sign((p.j.b2.x - p.j.hip.x) * (p.j.b1.y - p.j.hip.y) - (p.j.b2.y - p.j.hip.y) * (p.j.b1.x - p.j.hip.x));
      const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      return {
        status: document.getElementById('ikStatus').textContent,
        endMoved: d(before.j.b2, after.j.b2),
        poleSideBefore: cross(before), poleSideAfter: cross(after),
        poleDistBefore: d(before.j.b1, pole), poleDistAfter: d(after.j.b1, pole),
        len1: d(after.j.hip, after.j.b1), len2: d(after.j.b1, after.j.b2)
      };
    }""")
    ok('Solve now uses analytic pole solver and keeps end joint on target', 'IK solve (analytic)' in pole_solve.get('status', '') and pole_solve.get('endMoved', 99) < 0.75, pole_solve)
    ok('Analytic solver steers middle joint to pole side and preserves lengths',
       pole_solve.get('poleSideBefore') != pole_solve.get('poleSideAfter') and pole_solve.get('poleDistAfter', 999) < pole_solve.get('poleDistBefore', 0)
       and abs(pole_solve.get('len1', 0) - 58.3095) < 0.25 and abs(pole_solve.get('len2', 0) - 53.8516) < 0.25, pole_solve)

    # 5. Pole angle 180 flips bend side; stiffness 1 freezes pose
    angle = page.evaluate("""() => {
      const side = (p) => Math.sign((p.j.b2.x - p.j.hip.x) * (p.j.b1.y - p.j.hip.y) - (p.j.b2.y - p.j.hip.y) * (p.j.b1.x - p.j.hip.x));
      const before = rigPoseFor(cur.f, cur.l);
      const beforeSide = side(before);
      document.getElementById('ikPoleAngle').value = '180';
      document.getElementById('ikSolveNow').click();
      const flipped = rigPoseFor(cur.f, cur.l);
      const flipSide = side(flipped);
      const frozenB1 = {x: flipped.j.b1.x, y: flipped.j.b1.y};
      const frozenB2 = {x: flipped.j.b2.x, y: flipped.j.b2.y};
      // Stiffness 1: even with pole angle back at 0, chain should not move.
      document.getElementById('ikPoleAngle').value = '0';
      document.getElementById('ikStiffness').value = '1';
      document.getElementById('ikSolveNow').click();
      const stiff = rigPoseFor(cur.f, cur.l);
      const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      return {
        beforeSide, flipSide,
        stiffB1: d(stiff.j.b1, frozenB1), stiffB2: d(stiff.j.b2, frozenB2),
        status: document.getElementById('ikStatus').textContent
      };
    }""")
    ok('Pole angle 180 flips the bend side on Solve now', angle.get('beforeSide') != angle.get('flipSide') and angle.get('beforeSide') != 0 and angle.get('flipSide') != 0, angle)
    ok('Stiffness 1 freezes chain pose during Solve now', angle.get('stiffB1', 99) < 1e-6 and angle.get('stiffB2', 99) < 1e-6, angle)

    # 6. Lock joint -> CCD fallback path; then unlock/apply auto
    lock = page.evaluate("""() => {
      document.getElementById('ikStiffness').value = '0';
      document.getElementById('ikPoleWeight').value = '1';
      document.getElementById('ikPoleAngle').value = '0';
      document.getElementById('ikEnabled').checked = true;
      document.getElementById('ikLocked').checked = true;
      document.getElementById('ikSolveNow').click();
      const pose = rigPoseFor(cur.f, cur.l);
      const locked = pose.bones.b2.ikLocked === true;
      const statusLocked = document.getElementById('ikStatus').textContent;
      document.getElementById('ikLocked').checked = false;
      document.getElementById('ikApply').click();
      const pose2 = rigPoseFor(cur.f, cur.l);
      return {locked, statusLocked, unlocked: pose2.bones.b2.ikLocked === false};
    }""")
    ok('Lock joint persists and forces CCD solver fallback', lock.get('locked') is True and 'IK solve (ccd)' in lock.get('statusLocked', '') and lock.get('unlocked') is True, lock)

    # 7. Chain root UI for longer chain b3 -> b2 -> b1 stops at b1
    root = page.evaluate("""() => {
      document.getElementById('ikBoneSel').value = 'b3';
      document.getElementById('ikBoneSel').dispatchEvent(new Event('change'));
      const opts = Array.from(document.getElementById('ikRootSel').options).map(o => o.value);
      document.getElementById('ikRootSel').value = 'b1';
      document.getElementById('ikStiffness').value = '0';
      document.getElementById('ikApply').click();
      let pose = rigPoseFor(cur.f, cur.l);
      const metaRoot = pose.bones.b3.ikRoot;
      const chain = window.AvaRigIK.chainFor(pose, 'b3');
      const fixed = {x: pose.j.b1.x, y: pose.j.b1.y};
      const res = window.AvaRigIK.solve(pose, 'b3', {x: pose.j.b3.x + 20, y: pose.j.b3.y + 25}, {});
      const b1Held = Math.hypot(pose.j.b1.x - fixed.x, pose.j.b1.y - fixed.y) < 1e-6;
      // reset selection to b2 for remaining tests
      document.getElementById('ikBoneSel').value = 'b2';
      document.getElementById('ikBoneSel').dispatchEvent(new Event('change'));
      return {opts, metaRoot, chain, solver: res.solver, b1Held};
    }""")
    ok('Longer chain root UI stores ikRoot and bounds solver chain', root.get('opts') == ['', 'b2', 'b1', 'hip'] and root.get('metaRoot') == 'b1' and root.get('chain') == ['b3','b2','b1'] and root.get('b1Held') is True, root)

    # 8. Draggable pole target handle on canvas: actual pointer drag moves pole + bends chain
    prep_drag = page.evaluate("""() => {
      document.getElementById('ikBoneSel').value = 'b2';
      document.getElementById('ikBoneSel').dispatchEvent(new Event('change'));
      document.getElementById('ikRootSel').value = '';
      document.getElementById('ikStiffness').value = '0';
      document.getElementById('ikPoleWeight').value = '1';
      document.getElementById('ikPoleAngle').value = '0';
      document.getElementById('ikEnabled').checked = true;
      document.getElementById('ikLocked').checked = false;
      document.getElementById('ikSolveNow').click();
      if(typeof setTool === 'function') setTool('brush');
      const pose = rigPoseFor(cur.f, cur.l);
      const oldPole = {x: pose.poleTargets.b2.x, y: pose.poleTargets.b2.y};
      const r = cv.getBoundingClientRect();
      const newPole = {x: oldPole.x - 30, y: oldPole.y - 55};
      return {
        oldPole, newPole,
        sx: r.left + oldPole.x * r.width / W, sy: r.top + oldPole.y * r.height / H,
        ex: r.left + newPole.x * r.width / W, ey: r.top + newPole.y * r.height / H,
        rect: {l:r.left, t:r.top, w:r.width, h:r.height}, W, H
      };
    }""")
    page.mouse.move(prep_drag['sx'], prep_drag['sy'])
    page.mouse.down()
    page.mouse.move(prep_drag['ex'], prep_drag['ey'], steps=6)
    page.mouse.up()
    dragged = page.evaluate("""() => {
      const pose = rigPoseFor(cur.f, cur.l);
      const cross = Math.sign((pose.j.b2.x - pose.j.hip.x) * (pose.j.b1.y - pose.j.hip.y) - (pose.j.b2.y - pose.j.hip.y) * (pose.j.b1.x - pose.j.hip.x));
      const pt = pose.poleTargets.b2;
      const poleCross = Math.sign((pose.j.b2.x - pose.j.hip.x) * (pt.y - pose.j.hip.y) - (pose.j.b2.y - pose.j.hip.y) * (pt.x - pose.j.hip.x));
      return {pole: pt, sel: window.__selBoneJoint, cross, poleCross, status: document.getElementById('ikStatus').textContent};
    }""")
    exp = prep_drag['newPole']
    ok('Canvas pole handle drags pole target and selects owning bone',
       abs(dragged.get('pole', {}).get('x', -999) - exp['x']) < 12 and abs(dragged.get('pole', {}).get('y', -999) - exp['y']) < 12
       and dragged.get('sel') == 'b2', {'dragged': dragged, 'expected': exp})
    ok('Dragging pole handle re-solves chain to the new pole side', dragged.get('cross') == dragged.get('poleCross') and dragged.get('cross') != 0, dragged)

    # 9. Clear pole / Place pole buttons + canvas click placement
    clear_place = page.evaluate("""() => {
      document.getElementById('ikClearPole').click();
      let pose = rigPoseFor(cur.f, cur.l);
      const cleared = !(pose.poleTargets && pose.poleTargets.b2);
      document.getElementById('ikPlacePole').click();
      const armed = window.__bonePoleArm;
      // Click on canvas via a synthetic pointer event at a known world point.
      const target = {x: pose.j.hip.x - 90, y: pose.j.hip.y - 50};
      const r = cv.getBoundingClientRect();
      const ev = new PointerEvent('pointerdown', {clientX: r.left + target.x * r.width / W, clientY: r.top + target.y * r.height / H, bubbles:true, button:0, pointerId:1});
      cv.dispatchEvent(ev);
      const evUp = new PointerEvent('pointerup', {clientX: ev.clientX, clientY: ev.clientY, bubbles:true, button:0, pointerId:1});
      cv.dispatchEvent(evUp);
      pose = rigPoseFor(cur.f, cur.l);
      const placed = pose.poleTargets && pose.poleTargets.b2;
      return {cleared, armed, placed, armNow: window.__bonePoleArm};
    }""")
    ok('Clear pole removes target; Place pole arms canvas placement and click sets it',
       clear_place.get('cleared') is True and clear_place.get('armed') == 'b2' and isinstance(clear_place.get('placed'), dict)
       and abs(clear_place.get('placed', {}).get('x', -999) - (-90 + page.evaluate('rigPoseFor(cur.f,cur.l).j.hip.x'))) < 2
       and clear_place.get('armNow') is None, clear_place)

    # 10. Validate IK button OK, then malformed root reported
    val = page.evaluate("""() => {
      document.getElementById('ikValidate').click();
      const okStatus = document.getElementById('ikStatus').textContent;
      const pose = rigPoseFor(cur.f, cur.l);
      pose.bones.b2.ikRoot = 'ghost';
      document.getElementById('ikValidate').click();
      const badStatus = document.getElementById('ikStatus').textContent;
      // restore clean metadata via panel Apply
      document.getElementById('ikRootSel').value = '';
      document.getElementById('ikApply').click();
      return {okStatus, badStatus, restored: !rigPoseFor(cur.f, cur.l).bones.b2.ikRoot};
    }""")
    ok('Validate IK reports OK and flags malformed roots', 'OK' in val.get('okStatus', '') and 'missing-root:b2' in val.get('badStatus', '') and val.get('restored') is True, val)

    # 11. Project pack/unpack round-trip for IK constraints + pole target
    packed = page.evaluate("""() => {
      document.getElementById('ikPoleWeight').value = '0.75';
      document.getElementById('ikPoleAngle').value = '30';
      document.getElementById('ikIters').value = '22';
      document.getElementById('ikTol').value = '0.3';
      document.getElementById('ikStiffness').value = '0.25';
      document.getElementById('ikEnabled').checked = true;
      document.getElementById('ikLocked').checked = false;
      document.getElementById('ikApply').click();
      const p = pack();
      const scene = p.scenes[0];
      const lm = scene.LM.find(m => m && m.n === 'IK Rig Test');
      const rigIdx = scene.LM.findIndex(m => m && m.n === 'IK Rig Test');
      const frameRig = scene.frames[0] && scene.frames[0].rig ? scene.frames[0].rig[rigIdx] : null;
      const pose = (frameRig && frameRig.bones && frameRig.bones.b2) ? frameRig : (lm && lm.rig ? lm.rig : null);
      const m = pose && pose.bones && pose.bones.b2;
      return {
        found: !!m,
        meta: m ? {stiffness:m.ikStiffness, poleWeight:m.ikPoleWeight, poleAngle:m.ikPoleAngle, iters:m.ikIterations, tol:m.ikTolerance, solver:m.ikSolver, enabled:m.ikEnabled, locked:!!m.ikLocked} : null,
        pole: !!(pose && pose.poleTargets && pose.poleTargets.b2)
      };
    }""")
    pm = packed.get('meta') or {}
    ok('IK constraints and pole target persist in project pack',
       packed.get('found') and abs(pm.get('stiffness', -1) - 0.25) < 1e-9 and abs(pm.get('poleWeight', -1) - 0.75) < 1e-9
       and pm.get('poleAngle') == 30 and pm.get('iters') == 22 and abs(pm.get('tol', -1) - 0.3) < 1e-9
       and pm.get('solver') == 'auto' and pm.get('enabled') is True and pm.get('locked') is False and packed.get('pole') is True, packed)

    rt = page.evaluate("""async () => {
      const copy = JSON.parse(JSON.stringify(pack()));
      await unpack(copy);
      const scene = SC[si];
      const rigIdx = LM.findIndex(m => m && m.n === 'IK Rig Test');
      const pose = (frames[0].rig && frames[0].rig[rigIdx]) || (LM[rigIdx] && LM[rigIdx].rig) || null;
      const m = pose && pose.bones && pose.bones.b2;
      return {
        rigIdx,
        meta: m ? {stiffness:m.ikStiffness, poleWeight:m.ikPoleWeight, poleAngle:m.ikPoleAngle, iters:m.ikIterations, tol:m.ikTolerance, solver:m.ikSolver, enabled:m.ikEnabled, locked:!!m.ikLocked} : null,
        pole: !!(pose && pose.poleTargets && pose.poleTargets.b2)
      };
    }""")
    rm = rt.get('meta') or {}
    ok('Unpack restores IK constraints and pole target',
       rt.get('rigIdx', -1) >= 0 and abs(rm.get('stiffness', -1) - 0.25) < 1e-9 and abs(rm.get('poleWeight', -1) - 0.75) < 1e-9
       and rm.get('poleAngle') == 30 and rm.get('iters') == 22 and abs(rm.get('tol', -1) - 0.3) < 1e-9 and rm.get('enabled') is True and rt.get('pole') is True, rt)

    context.close()
    browser.close()

bad = [c for c in checks if not c[1]]
print(f'RIG IK PASS2 SMOKE: {len(checks)-len(bad)}/{len(checks)} passed')
if errors:
    for e in errors:
        print(' - ' + e)
raise SystemExit(1 if bad or errors else 0)
