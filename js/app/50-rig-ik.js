/* Rig IK constraints + pole targets (Queue item 23 pass 2, post-57 C13):
   - Pure helpers (Node + browser) exposed on window.AvaRigIK / module.exports:
     per-bone IK constraints (root, stiffness, joint lock, pole weight/angle,
     solver choice, iterations/tolerance), chain builder, analytic two-bone
     pole-vector solver, generalized CCD fallback with limits, pole target
     hit-testing, constraint validation.
   - Browser integration: Rig phase "IK Constraints & Pole" card (end bone,
     chain root, solver, stiffness/lock, pole weight/angle, iterations/tol,
     Apply/Clear IK, Place/Clear pole, Solve now, Validate), draggable on-canvas
     pole handles. Constraints live on pose.bones[name] and pole targets in
     pose.poleTargets[name], so project pack/unpack and rig copy preserve them.
   Limits (honest): 2D rig solver only; analytic placement for unlimited
   two-bone chains (three joints), CCD fallback for longer/limited/locked
   chains; no 3D pole axis or constraint graph/IK/FK layers. */
(function (root) {
  'use strict';
  var VERSION = 1;
  var DEFAULTS = {
    enabled: true,
    locked: false,
    root: null,
    stiffness: 0,
    poleAngle: 0,
    poleWeight: 1,
    iterations: 20,
    tolerance: 0.5,
    solver: 'auto'
  };
  var META_KEYS = ['ikEnabled', 'ikLocked', 'ikRoot', 'ikStiffness', 'ikPoleAngle', 'ikPoleWeight', 'ikIterations', 'ikTolerance', 'ikSolver'];

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, d) { var n = +v; return Number.isFinite(n) ? n : d; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function clamp01(v) { return clamp(num(v, 0), 0, 1); }
  function isPoint(p) { return isObj(p) && Number.isFinite(+p.x) && Number.isFinite(+p.y); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (_) { return v; } }
  function wrapPi(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function rotateXY(x, y, rad) {
    var c = Math.cos(rad), s = Math.sin(rad);
    return { x: x * c - y * s, y: x * s + y * c };
  }
  function validSolver(v) { v = String(v || 'auto'); return (v === 'auto' || v === 'analytic' || v === 'ccd') ? v : 'auto'; }

  function parentOf(pose, name) {
    if (!pose || !isObj(pose.bones) || !isObj(pose.bones[name])) return null;
    var p = pose.bones[name].parent;
    return p ? String(p) : null;
  }
  function ancestors(pose, name) {
    var out = [], cur = parentOf(pose, name), guard = 0, seen = {};
    while (cur && guard++ < 1000 && !seen[cur]) { seen[cur] = true; out.push(cur); cur = parentOf(pose, cur); }
    return out;
  }
  function fullLimit(meta) {
    if (!isObj(meta)) return true;
    var minA = num(meta.minRot, -180), maxA = num(meta.maxRot, 180);
    return minA <= -180 + 1e-6 && maxA >= 180 - 1e-6;
  }

  /* ------------------------------ constraints ------------------------------ */
  function getConstraint(pose, name) {
    if (!pose || !isObj(pose.bones) || !isObj(pose.bones[name])) return null;
    var meta = pose.bones[name];
    return {
      enabled: meta.ikEnabled !== false,
      locked: !!meta.ikLocked,
      root: meta.ikRoot ? String(meta.ikRoot) : null,
      stiffness: clamp01(num(meta.ikStiffness, DEFAULTS.stiffness)),
      poleAngle: clamp(num(meta.ikPoleAngle, DEFAULTS.poleAngle), -360, 360),
      poleWeight: clamp01(num(meta.ikPoleWeight, DEFAULTS.poleWeight)),
      iterations: clamp(Math.round(num(meta.ikIterations, DEFAULTS.iterations)), 1, 40),
      tolerance: Math.max(0.01, num(meta.ikTolerance, DEFAULTS.tolerance)),
      solver: validSolver(meta.ikSolver)
    };
  }

  function setConstraint(pose, name, patch) {
    if (!pose || !isObj(pose.bones) || !isObj(pose.bones[name])) return { ok: false, error: 'Unknown custom bone: ' + name };
    patch = isObj(patch) ? patch : {};
    var cur = getConstraint(pose, name);
    var root = patch.root !== undefined ? (patch.root ? String(patch.root) : null) : cur.root;
    if (root) {
      if (!isObj(pose.j) || !pose.j[root]) return { ok: false, error: 'Chain root joint not found: ' + root };
      if (root === name) return { ok: false, error: 'Chain root must be an ancestor of the end bone' };
      if (ancestors(pose, name).indexOf(root) < 0) return { ok: false, error: 'Chain root must be an ancestor of the end bone' };
    }
    var meta = pose.bones[name];
    var c = {
      enabled: patch.enabled !== undefined ? !!patch.enabled : cur.enabled,
      locked: patch.locked !== undefined ? !!patch.locked : cur.locked,
      root: root,
      stiffness: patch.stiffness !== undefined ? clamp01(num(patch.stiffness, 0)) : cur.stiffness,
      poleAngle: patch.poleAngle !== undefined ? clamp(num(patch.poleAngle, 0), -360, 360) : cur.poleAngle,
      poleWeight: patch.poleWeight !== undefined ? clamp01(num(patch.poleWeight, 1)) : cur.poleWeight,
      iterations: patch.iterations !== undefined ? clamp(Math.round(num(patch.iterations, 20)), 1, 40) : cur.iterations,
      tolerance: patch.tolerance !== undefined ? Math.max(0.01, num(patch.tolerance, 0.5)) : cur.tolerance,
      solver: patch.solver !== undefined ? validSolver(patch.solver) : cur.solver
    };
    meta.ikEnabled = c.enabled;
    meta.ikLocked = c.locked;
    if (c.root) meta.ikRoot = c.root; else delete meta.ikRoot;
    meta.ikStiffness = c.stiffness;
    meta.ikPoleAngle = c.poleAngle;
    meta.ikPoleWeight = c.poleWeight;
    meta.ikIterations = c.iterations;
    meta.ikTolerance = c.tolerance;
    meta.ikSolver = c.solver;
    return { ok: true, constraint: getConstraint(pose, name) };
  }

  function clearConstraint(pose, name, opts) {
    if (!pose || !isObj(pose.bones) || !isObj(pose.bones[name])) return { ok: false, error: 'Unknown custom bone: ' + name };
    META_KEYS.forEach(function (k) { delete pose.bones[name][k]; });
    if (opts && opts.clearPole && isObj(pose.poleTargets)) delete pose.poleTargets[name];
    return { ok: true };
  }

  function validateConstraints(pose) {
    var issues = [];
    if (!pose || !isObj(pose.bones)) return { ok: true, issues: issues };
    Object.keys(pose.bones).forEach(function (name) {
      var meta = pose.bones[name];
      if (!isObj(meta)) return;
      if (meta.ikRoot) {
        var r = String(meta.ikRoot);
        if (!isObj(pose.j) || !pose.j[r]) issues.push({ type: 'missing-root', bone: name, root: r });
        else if (r === name || ancestors(pose, name).indexOf(r) < 0) issues.push({ type: 'invalid-root', bone: name, root: r });
      }
      if (meta.ikStiffness !== undefined && (!(Number.isFinite(+meta.ikStiffness)) || +meta.ikStiffness < 0 || +meta.ikStiffness > 1)) issues.push({ type: 'bad-stiffness', bone: name });
      if (meta.ikPoleWeight !== undefined && (!(Number.isFinite(+meta.ikPoleWeight)) || +meta.ikPoleWeight < 0 || +meta.ikPoleWeight > 1)) issues.push({ type: 'bad-pole-weight', bone: name });
      if (meta.ikPoleAngle !== undefined && (!(Number.isFinite(+meta.ikPoleAngle)) || +meta.ikPoleAngle < -360 || +meta.ikPoleAngle > 360)) issues.push({ type: 'bad-pole-angle', bone: name });
      if (meta.ikIterations !== undefined && (!(Number.isFinite(+meta.ikIterations)) || +meta.ikIterations < 1 || +meta.ikIterations > 40)) issues.push({ type: 'bad-iterations', bone: name });
      if (meta.ikTolerance !== undefined && (!(Number.isFinite(+meta.ikTolerance)) || +meta.ikTolerance <= 0)) issues.push({ type: 'bad-tolerance', bone: name });
      if (meta.ikSolver !== undefined && ['auto', 'analytic', 'ccd'].indexOf(String(meta.ikSolver)) < 0) issues.push({ type: 'bad-solver', bone: name });
    });
    if (isObj(pose.poleTargets)) {
      Object.keys(pose.poleTargets).forEach(function (name) {
        var t = pose.poleTargets[name];
        if (!isObj(pose.bones[name])) issues.push({ type: 'orphan-pole', bone: name });
        else if (!isPoint(t)) issues.push({ type: 'invalid-pole', bone: name });
      });
    }
    return { ok: issues.length === 0, issues: issues };
  }

  /* -------------------------------- chain --------------------------------- */
  function chainFor(pose, endName, opts) {
    if (!pose || !isObj(pose.j) || !pose.j[endName]) return [];
    var bones = isObj(pose.bones) ? pose.bones : {};
    opts = isObj(opts) ? opts : {};
    var stop = opts.root ? String(opts.root) : null;
    if (!stop && isObj(bones[endName]) && bones[endName].ikRoot) stop = String(bones[endName].ikRoot);
    var chain = [], cur = endName, guard = 0, seen = {};
    while (cur && pose.j[cur] && guard++ < 100 && !seen[cur]) {
      seen[cur] = true;
      chain.push(cur);
      if (stop && cur === stop) break;
      var b = bones[cur];
      cur = b && b.parent ? String(b.parent) : null;
    }
    return chain;
  }

  function hitPoleTarget(pose, pt, tol) {
    if (!pose || !isObj(pose.poleTargets) || !isPoint(pt)) return null;
    var best = null, bd = Math.max(1, num(tol, 12));
    Object.keys(pose.poleTargets).forEach(function (name) {
      var t = pose.poleTargets[name];
      if (!isPoint(t)) return;
      var d = Math.hypot(t.x - pt.x, t.y - pt.y);
      if (d <= bd) { bd = d; best = name; }
    });
    return best;
  }

  /* ------------------------------ IK solvers ------------------------------- */
  function analyticTwoBone(pose, chain, target, cfg, opts) {
    if (chain.length !== 3) return null;
    if (cfg.solver === 'ccd') return null;
    var endName = chain[0], midName = chain[1], rootName = chain[2];
    var A = pose.j[rootName], B = pose.j[midName], C = pose.j[endName];
    if (!isPoint(A) || !isPoint(B) || !isPoint(C)) return null;
    // Rotation limits or locked joints use the generalized CCD path so those
    // constraints are enforced exactly. Unlimited two-bone chains use the
    // analytic pole-vector placement below.
    for (var i = 0; i < chain.length; i++) {
      var m = pose.bones && pose.bones[chain[i]];
      if (!isObj(m)) continue;
      if (m.ikLocked) return null;
      if (!fullLimit(m)) return null;
    }
    var L1 = dist(A, B), L2 = dist(B, C);
    if (L1 < 1e-6 || L2 < 1e-6) return null;
    var k = 1 - clamp(cfg.stiffness, 0, 1);
    var curErr = Math.hypot(C.x - num(target.x, C.x), C.y - num(target.y, C.y));
    if (k <= 1e-6) return { solver: 'analytic', iterations: 0, error: curErr, target: { x: C.x, y: C.y }, chain: chain.slice() };
    // Stiffness scales how far the effective end target travels toward the
    // requested target, so lengths stay exact at every stiffness value.
    var tx = C.x + (num(target.x, C.x) - C.x) * k;
    var ty = C.y + (num(target.y, C.y) - C.y) * k;
    var adx = tx - A.x, ady = ty - A.y;
    var d = Math.hypot(adx, ady);
    if (d < 1e-6) { adx = C.x - A.x; ady = C.y - A.y; d = Math.hypot(adx, ady); }
    if (d < 1e-6) { adx = 1; ady = 0; d = 1; }
    var ux = adx / d, uy = ady / d;
    var dClamp = clamp(d, Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3);
    var Tx = A.x + ux * dClamp, Ty = A.y + uy * dClamp;
    // Left perpendicular of the root->target axis.
    var px = -uy, py = ux;
    var sideCur = (B.x - A.x) * px + (B.y - A.y) * py;
    var curDx = sideCur >= 0 ? px : -px, curDy = sideCur >= 0 ? py : -py;
    var bdx = curDx, bdy = curDy;
    var w = clamp(cfg.poleWeight, 0, 1);
    var pole = opts.pole;
    if (w > 0 && isPoint(pole)) {
      var pv = rotateXY(pole.x - A.x, pole.y - A.y, num(cfg.poleAngle, 0) * Math.PI / 180);
      var proj = pv.x * ux + pv.y * uy;
      var perpX = pv.x - proj * ux, perpY = pv.y - proj * uy;
      var pl = Math.hypot(perpX, perpY);
      if (pl > 1e-6) {
        perpX /= pl; perpY /= pl;
        var bx = (1 - w) * curDx + w * perpX;
        var by = (1 - w) * curDy + w * perpY;
        var bl = Math.hypot(bx, by);
        if (bl > 1e-6) { bdx = bx / bl; bdy = by / bl; }
      }
    }
    var along = (L1 * L1 - L2 * L2 + dClamp * dClamp) / (2 * dClamp);
    var h = Math.sqrt(Math.max(0, L1 * L1 - along * along));
    B.x = A.x + ux * along + bdx * h;
    B.y = A.y + uy * along + bdy * h;
    C.x = Tx; C.y = Ty;
    return { solver: 'analytic', iterations: 1, error: Math.hypot(C.x - target.x, C.y - target.y), target: { x: Tx, y: Ty }, chain: chain.slice() };
  }

  function ccdSolve(pose, chain, cfg, target, opts) {
    var j = pose.j, bones = isObj(pose.bones) ? pose.bones : {};
    var endName = chain[0];
    var iterations = clamp(Math.round(num(opts.iterations, cfg.iterations)), 1, 40);
    var tolerance = Math.max(0.01, num(opts.tolerance, cfg.tolerance));
    var stiffness = clamp01(num(opts.stiffness, cfg.stiffness));
    var stepScale = 1 - stiffness * 0.9;
    var poleWeight = clamp01(num(opts.poleWeight, cfg.poleWeight));
    var poleAngle = num(opts.poleAngle, cfg.poleAngle) * Math.PI / 180;
    var pole = opts.pole;
    var done = 0, error = 0;
    for (var it = 0; it < iterations; it++) {
      done = it + 1;
      for (var i = 1; i < chain.length; i++) {
        var pivotName = chain[i];
        var piv = j[pivotName], end = j[endName];
        if (!piv || !end) continue;
        if (bones[pivotName] && bones[pivotName].ikLocked) continue;
        var a1 = Math.atan2(end.y - piv.y, end.x - piv.x);
        var a2 = Math.atan2(target.y - piv.y, target.x - piv.x);
        var da = wrapPi(a2 - a1) * stepScale;

        // Rotation limits: clamp local angle of the rotated child segment.
        var childName = chain[i - 1];
        var childMeta = bones[childName];
        if (childMeta && (Number.isFinite(+childMeta.minRot) || Number.isFinite(+childMeta.maxRot))) {
          var minA = (Number.isFinite(+childMeta.minRot) ? +childMeta.minRot : -180) * Math.PI / 180;
          var maxA = (Number.isFinite(+childMeta.maxRot) ? +childMeta.maxRot : 180) * Math.PI / 180;
          var pivotMeta = bones[pivotName] || {};
          var gpName = pivotMeta.parent;
          var gp = gpName ? j[gpName] : null;
          var refAng;
          if (gp && (gp.x !== piv.x || gp.y !== piv.y)) {
            refAng = Math.atan2(piv.y - gp.y, piv.x - gp.x);
          } else {
            refAng = Math.atan2((j[childName] ? j[childName].y : piv.y) - piv.y, (j[childName] ? j[childName].x : piv.x) - piv.x) - da;
          }
          var curAng = Math.atan2((j[childName] ? j[childName].y : piv.y) - piv.y, (j[childName] ? j[childName].x : piv.x) - piv.x);
          var local = wrapPi(curAng + da - refAng);
          var clamped = Math.max(minA, Math.min(maxA, local));
          da = wrapPi(clamped - (curAng - refAng));
        }

        if (Math.abs(da) < 1e-9) continue;
        var cos = Math.cos(da), sin = Math.sin(da);
        for (var k = 0; k < i; k++) {
          var n = chain[k], p = j[n];
          if (!p) continue;
          var dx = p.x - piv.x, dy = p.y - piv.y;
          p.x = piv.x + dx * cos - dy * sin;
          p.y = piv.y + dx * sin + dy * cos;
        }
      }

      // Pole bias for limited/long chains (kept scoped: only accepted when it
      // does not worsen the end-effector error by more than a small margin).
      if (poleWeight > 0 && isPoint(pole) && chain.length >= 3) {
        for (var pi = 1; pi < chain.length - 1; pi++) {
          var pn = chain[pi], pp = j[pn];
          var parent = j[chain[pi + 1]];
          var child = j[chain[pi - 1]];
          if (!pp || !parent || !child) continue;
          if (bones[pn] && bones[pn].ikLocked) continue;
          var ap = Math.atan2(pp.y - parent.y, pp.x - parent.x);
          var at = Math.atan2(pole.y - parent.y, pole.x - parent.x) + poleAngle;
          var pda = wrapPi(at - ap);
          var pstep = Math.max(-0.18, Math.min(0.18, pda * 0.12)) * poleWeight;
          if (Math.abs(pstep) < 0.001) continue;
          var pcos = Math.cos(pstep), psin = Math.sin(pstep);
          var beforeEnd = j[endName];
          var bd = Math.hypot(beforeEnd.x - target.x, beforeEnd.y - target.y);
          var ox = pp.x, oy = pp.y;
          for (var pk = 0; pk < pi; pk++) {
            var dn = chain[pk], dp = j[dn];
            if (!dp) continue;
            var ddx = dp.x - parent.x, ddy = dp.y - parent.y;
            dp.x = parent.x + ddx * pcos - ddy * psin;
            dp.y = parent.y + ddx * psin + ddy * pcos;
          }
          var ad = Math.hypot(j[endName].x - target.x, j[endName].y - target.y);
          if (ad > bd + 2.5) {
            for (var rk = 0; rk < pi; rk++) {
              var rn = chain[rk], rp = j[rn];
              if (!rp) continue;
              var rdx = rp.x - parent.x, rdy = rp.y - parent.y;
              rp.x = parent.x + rdx * pcos + rdy * psin;
              rp.y = parent.y - rdx * psin + rdy * pcos;
            }
            pp.x = ox; pp.y = oy;
          }
        }
      }
      var e = j[endName];
      error = Math.hypot(e.x - target.x, e.y - target.y);
      if (error < tolerance) break;
    }
    return { solver: 'ccd', iterations: done, error: error, chain: chain.slice() };
  }

  function solve(pose, endName, target, opts) {
    opts = isObj(opts) ? opts : {};
    if (!pose || !isObj(pose.j) || !pose.j[endName]) return { ok: false, error: 'End joint not found: ' + endName, chain: [], iterations: 0 };
    if (!isPoint(target)) return { ok: false, error: 'Invalid IK target', chain: [], iterations: 0 };
    var cfg = getConstraint(pose, endName) || clone(DEFAULTS);
    if (cfg.enabled === false && opts.respectEnabled) return { ok: false, skipped: true, error: 'IK disabled', chain: chainFor(pose, endName, opts), iterations: 0 };
    if (opts.stiffness !== undefined) cfg.stiffness = clamp01(num(opts.stiffness, cfg.stiffness));
    if (opts.poleWeight !== undefined) cfg.poleWeight = clamp01(num(opts.poleWeight, cfg.poleWeight));
    if (opts.poleAngle !== undefined) cfg.poleAngle = clamp(num(opts.poleAngle, cfg.poleAngle), -360, 360);
    if (opts.iterations !== undefined) cfg.iterations = clamp(Math.round(num(opts.iterations, cfg.iterations)), 1, 40);
    if (opts.tolerance !== undefined) cfg.tolerance = Math.max(0.01, num(opts.tolerance, cfg.tolerance));
    if (opts.solver !== undefined) cfg.solver = validSolver(opts.solver);
    if (opts.root !== undefined) cfg.root = opts.root ? String(opts.root) : null;
    if (opts.locked !== undefined) cfg.locked = !!opts.locked;

    var chain = chainFor(pose, endName, { root: cfg.root });
    if (chain.length < 2) return { ok: false, error: 'IK chain needs at least two joints', chain: chain, iterations: 0 };
    var pole = opts.pole !== undefined ? opts.pole : (isObj(pose.poleTargets) ? pose.poleTargets[endName] : null);
    if (!isPoint(pole)) pole = null;
    var targetPoint = { x: num(target.x, 0), y: num(target.y, 0) };
    var res = null;
    if ((cfg.solver === 'auto' || cfg.solver === 'analytic') && chain.length === 3) {
      res = analyticTwoBone(pose, chain, targetPoint, cfg, { pole: pole });
    }
    if (!res) res = ccdSolve(pose, chain, cfg, targetPoint, { pole: pole });
    res.ok = true;
    res.chain = chain.slice();
    res.tolerance = cfg.tolerance;
    return res;
  }

  function solvePose(pose, endName, target, opts) {
    return !!solve(pose, endName, target, opts).ok;
  }

  var api = {
    version: VERSION,
    defaults: DEFAULTS,
    metaKeys: META_KEYS,
    ancestors: ancestors,
    getConstraint: getConstraint,
    setConstraint: setConstraint,
    clearConstraint: clearConstraint,
    validateConstraints: validateConstraints,
    chainFor: chainFor,
    hitPoleTarget: hitPoleTarget,
    solve: solve,
    solvePose: solvePose
  };
  if (root) root.AvaRigIK = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  /* ---------------------------- browser wiring ---------------------------- */
  if (!root || typeof document === 'undefined') return;

  function $(id) { return document.getElementById(id); }
  function domVal(id, d) { var el = $(id); return el ? el.value : d; }
  function domChecked(id) { var el = $(id); return !!(el && el.checked); }
  function escHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function status(msg, bad) {
    var el = $('ikStatus');
    if (el) { el.textContent = String(msg || ''); el.style.color = bad ? '#ff7b7b' : '#9fd3ff'; }
    if (typeof root.flash === 'function') root.flash(String(msg || ''));
  }
  function rigState() {
    try {
      if (typeof cur === 'undefined' || typeof LM === 'undefined' || !LM[cur.l]) return null;
      if (typeof isRig !== 'function' || !isRig(cur.l)) return null;
      if (typeof getEditPose !== 'function') return null;
      var pose = getEditPose();
      if (!isObj(pose)) return null;
      return { pose: pose, li: cur.l, f: cur.f };
    } catch (_) { return null; }
  }
  function selectedBoneName(pose) {
    var names = pose && isObj(pose.bones) ? Object.keys(pose.bones).filter(function (k) { return isObj(pose.bones[k]); }).sort() : [];
    var curSel = root.__selBoneJoint;
    if (curSel && names.indexOf(curSel) >= 0) return curSel;
    var el = $('ikBoneSel');
    if (el && el.value && names.indexOf(el.value) >= 0) return el.value;
    return names[0] || '';
  }
  function pushUndo() { try { if (typeof root.pushH === 'function') root.pushH(); } catch (_) { } }
  function commitPose(pose) {
    try {
      if (typeof root.setRigPose === 'function' && typeof cur !== 'undefined') root.setRigPose(cur.f, cur.l, pose);
      if (typeof LM !== 'undefined' && LM[cur.l]) LM[cur.l].rig = (typeof root.rigCopy === 'function' ? root.rigCopy(pose) : clone(pose));
      if (typeof root.save === 'function') root.save();
      if (typeof root.render === 'function') root.render();
      if (typeof root.sync1 === 'function') root.sync1();
    } catch (_) { }
  }

  function refreshIkUI() {
    var st = rigState();
    var pose = st && st.pose;
    var names = pose && isObj(pose.bones) ? Object.keys(pose.bones).filter(function (k) { return isObj(pose.bones[k]); }).sort() : [];
    var name = selectedBoneName(pose);
    var sel = $('ikBoneSel');
    if (sel) {
      var prev = sel.value;
      sel.innerHTML = names.length ? names.map(function (n) { return '<option value="' + escHtml(n) + '">' + escHtml(n) + '</option>'; }).join('') : '<option value="">(no custom bones)</option>';
      var chosen = name || prev;
      if (chosen && names.indexOf(chosen) >= 0) sel.value = chosen;
    }
    var cfg = name && pose ? getConstraint(pose, name) : null;
    if (!cfg) cfg = clone(DEFAULTS);
    var rootSel = $('ikRootSel');
    if (rootSel) {
      var anc = name && pose ? ancestors(pose, name) : [];
      var ropts = ['<option value="">Auto (full chain)</option>'];
      anc.forEach(function (a) { ropts.push('<option value="' + escHtml(a) + '">' + escHtml(a) + '</option>'); });
      rootSel.innerHTML = ropts.join('');
      if (cfg.root && anc.indexOf(cfg.root) >= 0) rootSel.value = cfg.root; else rootSel.value = '';
    }
    if ($('ikEnabled')) $('ikEnabled').checked = !!cfg.enabled;
    if ($('ikLocked')) $('ikLocked').checked = !!cfg.locked;
    if ($('ikStiffness')) $('ikStiffness').value = String(cfg.stiffness);
    if ($('ikPoleWeight')) $('ikPoleWeight').value = String(cfg.poleWeight);
    if ($('ikPoleAngle')) $('ikPoleAngle').value = String(cfg.poleAngle);
    if ($('ikIters')) $('ikIters').value = String(cfg.iterations);
    if ($('ikTol')) $('ikTol').value = String(cfg.tolerance);
    if ($('ikSolverSel')) $('ikSolverSel').value = cfg.solver;
    var info = $('ikInfo');
    if (info) {
      if (pose && name) {
        var chain = chainFor(pose, name, { root: cfg.root });
        var hasPole = !!(pose.poleTargets && isPoint(pose.poleTargets[name]));
        info.textContent = 'Chain: ' + chain.join(' <- ') + ' (' + chain.length + ' joints) | pole: ' + (hasPole ? 'set' : 'none') + ' | ' + cfg.solver;
      } else info.textContent = 'Select a rig/bone layer with custom bones to configure IK.';
    }
  }

  function applyConstraint() {
    var st = rigState();
    if (!st) { status('Select a rig/bone layer first', true); return false; }
    var name = domVal('ikBoneSel', '') || selectedBoneName(st.pose);
    if (!name || !st.pose.bones || !st.pose.bones[name]) { status('Select a custom bone first', true); return false; }
    pushUndo();
    var res = setConstraint(st.pose, name, {
      enabled: domChecked('ikEnabled'),
      locked: domChecked('ikLocked'),
      root: domVal('ikRootSel', '') || null,
      stiffness: domVal('ikStiffness', 0),
      poleWeight: domVal('ikPoleWeight', 1),
      poleAngle: domVal('ikPoleAngle', 0),
      iterations: domVal('ikIters', 20),
      tolerance: domVal('ikTol', 0.5),
      solver: domVal('ikSolverSel', 'auto')
    });
    if (!res.ok) { status(res.error, true); return false; }
    root.__selBoneJoint = name;
    commitPose(st.pose);
    if (typeof root.__refreshBoneUI === 'function') root.__refreshBoneUI(); else refreshIkUI();
    status('IK applied to ' + name + ' (' + res.constraint.solver + ')');
    return true;
  }

  function clearIk() {
    var st = rigState();
    if (!st) { status('Select a rig/bone layer first', true); return false; }
    var name = domVal('ikBoneSel', '') || selectedBoneName(st.pose);
    if (!name || !st.pose.bones || !st.pose.bones[name]) { status('Select a custom bone first', true); return false; }
    pushUndo();
    var res = clearConstraint(st.pose, name, { clearPole: false });
    if (!res.ok) { status(res.error, true); return false; }
    root.__selBoneJoint = name;
    commitPose(st.pose);
    if (typeof root.__refreshBoneUI === 'function') root.__refreshBoneUI(); else refreshIkUI();
    status('Cleared IK constraint on ' + name);
    return true;
  }

  function placePole() {
    var st = rigState();
    if (!st) { status('Select a rig/bone layer first', true); return false; }
    var name = domVal('ikBoneSel', '') || selectedBoneName(st.pose);
    if (!name || !st.pose.bones || !st.pose.bones[name]) { status('Select a custom bone first', true); return false; }
    root.__selBoneJoint = name;
    if (typeof root.__armBonePole === 'function') root.__armBonePole();
    else { root.__bonePoleArm = name; status('Click canvas to place pole target for ' + name); }
    return true;
  }

  function clearPole() {
    var st = rigState();
    if (!st) { status('Select a rig/bone layer first', true); return false; }
    var name = domVal('ikBoneSel', '') || selectedBoneName(st.pose);
    if (!name || !st.pose.bones || !st.pose.bones[name]) { status('Select a custom bone first', true); return false; }
    pushUndo();
    if (isObj(st.pose.poleTargets)) delete st.pose.poleTargets[name];
    root.__selBoneJoint = name;
    commitPose(st.pose);
    if (typeof root.__refreshBoneUI === 'function') root.__refreshBoneUI(); else refreshIkUI();
    status('Cleared pole target for ' + name);
    return true;
  }

  function solveNow() {
    var st = rigState();
    if (!st) { status('Select a rig/bone layer first', true); return false; }
    var name = domVal('ikBoneSel', '') || selectedBoneName(st.pose);
    if (!name || !st.pose.bones || !st.pose.bones[name] || !st.pose.j || !st.pose.j[name]) { status('Select a custom bone first', true); return false; }
    // Apply the visible panel fields first so Solve now exercises the exact
    // settings shown in the card (also persists them on the bone).
    if (!applyConstraint()) return false;
    st = rigState();
    pushUndo();
    var end = st.pose.j[name];
    var res = solve(st.pose, name, { x: end.x, y: end.y }, {});
    if (!res.ok) { status(res.error || 'IK solve failed', true); return false; }
    commitPose(st.pose);
    if (typeof root.__refreshBoneUI === 'function') root.__refreshBoneUI(); else refreshIkUI();
    status('IK solve (' + res.solver + '): ' + res.iterations + ' iter, err ' + (Math.round(res.error * 100) / 100) + 'px');
    return true;
  }

  function validateIk() {
    var st = rigState();
    if (!st) { status('Select a rig/bone layer first', true); return false; }
    var v = validateConstraints(st.pose);
    var msg = v.issues.length ? v.issues.map(function (x) { return x.type + (x.bone ? ':' + x.bone : ''); }).join(', ') : 'OK - ' + Object.keys(st.pose.bones || {}).length + ' custom bones';
    status('IK validation: ' + msg, !v.ok);
    return v.ok;
  }

  function buildIkPanel() {
    var host = $('phase-rig') || $('side');
    if (!host || $('rigIkCard')) return;
    var d = document.createElement('details');
    d.className = 'card';
    d.id = 'rigIkCard';
    d.dataset.card = 'rigIk';
    d.open = true;
    d.innerHTML =
      '<summary>IK Constraints &amp; Pole</summary>' +
      '<div class="rigRow"><label style="flex:1">End bone<select id="ikBoneSel" style="width:100%"></select></label></div>' +
      '<div id="ikInfo" style="font-size:11px;color:var(--muted);margin:2px 0 4px"></div>' +
      '<div class="rigRow"><label style="flex:1">Chain root<select id="ikRootSel" style="width:100%"><option value="">Auto (full chain)</option></select></label><label>Solver<select id="ikSolverSel"><option value="auto">Auto</option><option value="analytic">Analytic</option><option value="ccd">CCD</option></select></label></div>' +
      '<div class="rigRow"><label style="gap:4px"><input id="ikEnabled" type="checkbox" checked=""/>Enabled</label><label style="gap:4px"><input id="ikLocked" type="checkbox"/>Lock joint</label><label>Stiffness<input id="ikStiffness" type="number" min="0" max="1" step="0.05" value="0" style="width:54px"/></label></div>' +
      '<div class="rigRow"><label>Pole weight<input id="ikPoleWeight" type="number" min="0" max="1" step="0.05" value="1" style="width:54px"/></label><label>Pole angle<input id="ikPoleAngle" type="number" min="-360" max="360" step="5" value="0" style="width:58px"/></label><label>Iters<input id="ikIters" type="number" min="1" max="40" step="1" value="20" style="width:48px"/></label><label>Tol<input id="ikTol" type="number" min="0.01" max="50" step="0.1" value="0.5" style="width:52px"/></label></div>' +
      '<div class="rigRow"><button id="ikApply" title="Store IK constraint settings on the selected end bone" type="button">Apply IK</button><button id="ikClear" title="Clear IK constraint settings (keeps pole target)" type="button">Clear IK</button><button id="ikPlacePole" title="Arm pole target placement for the selected end bone" type="button">Place pole</button><button id="ikClearPole" title="Remove the selected end bone pole target" type="button">Clear pole</button></div>' +
      '<div class="rigRow"><button id="ikSolveNow" title="Solve the selected chain toward its current end position (applies pole bend/limits)" type="button">Solve now</button><button id="ikValidate" title="Validate IK roots, ranges and pole targets" type="button">Validate IK</button></div>' +
      '<div id="ikStatus" role="status" style="font-size:11px;min-height:14px;margin:2px 0 4px;color:#9fd3ff;word-break:break-word"></div>' +
      '<div style="font-size:10px;color:var(--muted)">Tip: drag a cyan pole target on canvas to steer the bend. Analytic = two-bone pole vector; CCD = limits/long chains.</div>';
    host.appendChild(d);
    var sel = $('ikBoneSel');
    if (sel) sel.addEventListener('change', function () {
      if (!sel.value) return;
      root.__selBoneJoint = sel.value;
      try { if (typeof root.__refreshBoneUI === 'function') root.__refreshBoneUI(); } catch (_) { }
      try { if (typeof root.render === 'function') root.render(); } catch (_) { }
    });
    function bind(id, fn) { var el = $(id); if (el) el.addEventListener('click', fn); }
    bind('ikApply', applyConstraint);
    bind('ikClear', clearIk);
    bind('ikPlacePole', placePole);
    bind('ikClearPole', clearPole);
    bind('ikSolveNow', solveNow);
    bind('ikValidate', validateIk);
  }

  root.__refreshRigIk = refreshIkUI;
  root.__rigIkApply = applyConstraint;
  root.__rigIkClear = clearIk;
  root.__rigIkSolveNow = solveNow;
  root.__rigIkValidate = validateIk;

  function initUI() {
    if (typeof LM === 'undefined') return;
    buildIkPanel();
    refreshIkUI();
    var oldRefresh = root.__refreshBoneUI;
    if (typeof oldRefresh === 'function' && !oldRefresh.__rigIkWrapped) {
      var wrapped = function () {
        var r = oldRefresh.apply(this, arguments);
        try { refreshIkUI(); } catch (_) { }
        return r;
      };
      wrapped.__rigIkWrapped = true;
      root.__refreshBoneUI = wrapped;
    }
    if (document.addEventListener) {
      document.addEventListener('click', function () { setTimeout(function () { try { refreshIkUI(); } catch (_) { } }, 0); }, true);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI);
  else initUI();
  root.addEventListener('load', function () { setTimeout(function () { try { initUI(); refreshIkUI(); } catch (_) { } }, 0); });
})(typeof globalThis !== 'undefined' ? globalThis : this);
