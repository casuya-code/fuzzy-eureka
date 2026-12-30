/* Rig templates + pose library refs pass 2 (Queue item 26, post-57 C15):
   - Pure helpers (Node + browser) exposed on window.AvaRigTemplates / module.exports:
     built-in template catalog (Humanoid, Quadruped, Bird, Spider), capture current
     pose as normalized custom template, validate/sanitize/instantiate with scale,
     apply a template to an existing pose (anchored at hip, style preserved),
     flipbook-rig-templates import/export with merge/overwrite and caps.
   - Browser integration: "Rig Templates" card in the Rig phase, add/apply/save/
     rename/delete/export/import custom templates, project pack/unpack persistence,
     pose-library template references, reset-pose support for all templates.
   Limits (honest): Bird/Spider are fixed built-in stick-bone templates (custom
   bones render as lines, no species art/silhouette system); custom templates
   store normalized joints/bones only (no baked frames, weights or mesh); pose
   library refs are id metadata, not live linked/cloud assets. */
(function (root) {
  'use strict';
  var VERSION = 1;
  var MAX_CUSTOM = 60;
  var MAX_JOINTS = 80;
  var MAX_BONES = 80;
  var MAX_COORD = 10;
  var BASE_TYPES = ['humanoid', 'quadruped', 'bones'];
  var BUILTINS = [
    { id: 'humanoid', label: 'Humanoid', baseType: 'humanoid', glowC: '#7df9ff' },
    { id: 'quadruped', label: 'Quadruped', baseType: 'quadruped', glowC: '#46a758' },
    { id: 'bird', label: 'Bird', baseType: 'bones', glowC: '#f0a23c' },
    { id: 'spider', label: 'Spider', baseType: 'bones', glowC: '#b06cf0' }
  ];

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function finiteOr(v, d) { return (v != null && v !== '' && Number.isFinite(+v)) ? +v : d; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round4(v) { return Math.round(v * 10000) / 10000; }
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (_) { return v; } }
  function cleanName(v) { return String(v == null ? '' : v).trim().slice(0, 40); }
  function sluga(v) {
    var s = String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36);
    return s || 'template';
  }
  function cleanId(v) {
    var s = String(v == null ? '' : v).trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    return s;
  }
  function validKey(k) { return typeof k === 'string' && /^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(k); }

  function builtinMeta(id) {
    for (var i = 0; i < BUILTINS.length; i++) if (BUILTINS[i].id === id) { var m = clone(BUILTINS[i]); m.builtin = true; return m; }
    return null;
  }

  function birdSpec() {
    var joints = {
      hip: { x: 0, y: 0 }, spineCtrl: { x: 0.3, y: -0.12 }, neck: { x: 0.55, y: -0.34 }, head: { x: 1.02, y: -0.56 },
      tail1: { x: -0.78, y: 0.02 }, tail2: { x: -1.3, y: 0.18 },
      wingL1: { x: -0.18, y: -0.66 }, wingL2: { x: -0.72, y: -1.18 }, wingL3: { x: -1.24, y: -0.98 },
      wingR1: { x: 0.22, y: -0.92 }, wingR2: { x: 0.72, y: -1.48 }, wingR3: { x: 1.28, y: -1.26 },
      legL1: { x: 0.06, y: 0.46 }, legL2: { x: 0.14, y: 0.95 },
      legR1: { x: -0.18, y: 0.46 }, legR2: { x: -0.24, y: 0.95 }
    };
    function b(parent, minRot, maxRot, radius) { return { parent: parent, minRot: minRot, maxRot: maxRot, radius: radius }; }
    var bones = {
      spineCtrl: b('hip', -45, 45, 0.45), neck: b('spineCtrl', -60, 60, 0.35), head: b('neck', -60, 60, 0.35),
      tail1: b('hip', -50, 50, 0.30), tail2: b('tail1', -55, 55, 0.24),
      wingL1: b('spineCtrl', -80, 80, 0.35), wingL2: b('wingL1', -75, 75, 0.30), wingL3: b('wingL2', -65, 65, 0.24),
      wingR1: b('spineCtrl', -80, 80, 0.35), wingR2: b('wingR1', -75, 75, 0.30), wingR3: b('wingR2', -65, 65, 0.24),
      legL1: b('hip', -60, 60, 0.28), legL2: b('legL1', -90, 40, 0.22),
      legR1: b('hip', -60, 60, 0.28), legR2: b('legR1', -90, 40, 0.22)
    };
    return { version: VERSION, id: 'bird', name: 'Bird', baseType: 'bones', builtin: true, joints: joints, bones: bones };
  }

  function spiderSpec() {
    var joints = { hip: { x: 0, y: 0 }, head: { x: 0, y: -0.82 } };
    var bones = { head: { parent: 'hip', minRot: -45, maxRot: 45, radius: 0.34 } };
    var ys = [-0.46, -0.16, 0.15, 0.46];
    for (var i = 0; i < 4; i++) {
      for (var s = 0; s < 2; s++) {
        var side = s === 0 ? -1 : 1, tag = (s === 0 ? 'L' : 'R') + (i + 1);
        var a = 'leg' + tag + 'a', k = 'leg' + tag + 'b', f = 'leg' + tag + 'c';
        var by = ys[i], spread = 0.34 + i * 0.055, reach = 1.46 + (i === 1 || i === 2 ? 0.14 : 0);
        joints[a] = { x: round4(side * 0.26), y: round4(by * 0.7) };
        joints[k] = { x: round4(side * (spread + 0.56)), y: round4(by * 1.36 - 0.16) };
        joints[f] = { x: round4(side * reach), y: round4(by * 2.05 + 0.2) };
        bones[a] = { parent: 'hip', minRot: -85, maxRot: 85, radius: 0.30 };
        bones[k] = { parent: a, minRot: -95, maxRot: 95, radius: 0.25 };
        bones[f] = { parent: k, minRot: -85, maxRot: 85, radius: 0.20 };
      }
    }
    return { version: VERSION, id: 'spider', name: 'Spider', baseType: 'bones', builtin: true, joints: joints, bones: bones };
  }

  function builtInSpec(id) {
    if (id === 'bird') return birdSpec();
    if (id === 'spider') return spiderSpec();
    return null;
  }

  function hasCycle(bones, name) {
    var seen = {};
    var cur = name, guard = 0;
    while (cur && bones[cur] && guard++ < 200) {
      if (seen[cur]) return true;
      seen[cur] = 1;
      cur = bones[cur].parent;
    }
    return guard >= 200;
  }

  function validateTemplate(raw) {
    var errors = [];
    if (!isObj(raw)) return { ok: false, errors: ['Template must be an object.'], template: null };
    var name = cleanName(raw.name);
    if (!name) errors.push('Template name is required.');
    var baseType = BASE_TYPES.indexOf(raw.baseType) >= 0 ? raw.baseType : 'bones';
    var jointsIn = isObj(raw.joints) ? raw.joints : (isObj(raw.j) ? raw.j : null);
    if (!jointsIn) errors.push('Template joints are missing.');
    var joints = {}; var jointCount = 0;
    if (jointsIn) {
      var jkeys = Object.keys(jointsIn);
      for (var i = 0; i < jkeys.length && jointCount < MAX_JOINTS; i++) {
        var k = jkeys[i];
        if (!validKey(k)) { errors.push('Invalid joint name: ' + k); continue; }
        var p = jointsIn[k];
        if (!isObj(p)) { errors.push('Joint ' + k + ' is not an object.'); continue; }
        var x = +p.x, y = +p.y;
        if (!Number.isFinite(x) || !Number.isFinite(y)) { errors.push('Joint ' + k + ' has non-finite coordinates.'); continue; }
        joints[k] = { x: round4(clamp(x, -MAX_COORD, MAX_COORD)), y: round4(clamp(y, -MAX_COORD, MAX_COORD)) };
        jointCount++;
      }
      if (!joints.hip) errors.push('Template needs a hip joint.');
      if (!joints.head) errors.push('Template needs a head joint.');
    }
    var bonesIn = isObj(raw.bones) ? raw.bones : {};
    var bones = {}; var boneCount = 0;
    var bkeys = Object.keys(bonesIn);
    for (var j = 0; j < bkeys.length && boneCount < MAX_BONES; j++) {
      var bn = bkeys[j];
      if (!validKey(bn) || !joints[bn]) { errors.push('Bone ' + bn + ' has no matching joint.'); continue; }
      var b = bonesIn[bn];
      if (!isObj(b)) { errors.push('Bone ' + bn + ' is not an object.'); continue; }
      var par = String(b.parent == null ? '' : b.parent);
      if (!validKey(par) || !joints[par]) { errors.push('Bone ' + bn + ' has an invalid parent.'); continue; }
      if (par === bn) { errors.push('Bone ' + bn + ' cannot parent itself.'); continue; }
      var ob = { parent: par };
      if (b.len != null && b.len !== '') {
        var len = +b.len;
        if (!Number.isFinite(len) || len <= 0) { errors.push('Bone ' + bn + ' has an invalid length.'); continue; }
        ob.len = round4(clamp(len, 0.02, 40));
      }
      var fields = [['minRot', -360, 360], ['maxRot', -360, 360], ['radius', 0.01, 4]];
      var bad = false;
      for (var fi = 0; fi < fields.length; fi++) {
        var fk = fields[fi][0];
        if (b[fk] == null || b[fk] === '') continue;
        var fv = +b[fk];
        if (!Number.isFinite(fv)) { errors.push('Bone ' + bn + ' has an invalid ' + fk + '.'); bad = true; break; }
        ob[fk] = round4(clamp(fv, fields[fi][1], fields[fi][2]));
      }
      if (bad) continue;
      bones[bn] = ob; boneCount++;
    }
    for (var ck in bones) {
      if (Object.prototype.hasOwnProperty.call(bones, ck) && hasCycle(bones, ck)) {
        errors.push('Bone chain has a cycle at ' + ck + '.');
        break;
      }
    }
    if (errors.length) return { ok: false, errors: errors, template: null };
    var id = cleanId(raw.id) || ('custom-' + sluga(name));
    return {
      ok: true, errors: [], template: {
        version: VERSION, id: id, name: name, baseType: baseType, builtin: !!raw.builtin,
        joints: joints, bones: bones
      }
    };
  }

  function sanitizeTemplate(raw) {
    var r = validateTemplate(raw);
    return r.ok ? r.template : null;
  }

  function captureTemplate(name, pose, opts) {
    opts = opts || {};
    if (!pose || !isObj(pose.j)) return null;
    var W = finiteOr(opts.W, 960), H = finiteOr(opts.H, 540);
    if (W <= 0) W = 960; if (H <= 0) H = 540;
    var s = Math.min(W, H) * 0.18 || 100;
    var cx = W / 2, cy = H / 2;
    var joints = {};
    var keys = Object.keys(pose.j);
    for (var i = 0; i < keys.length && Object.keys(joints).length < MAX_JOINTS; i++) {
      var k = keys[i], p = pose.j[k];
      if (!validKey(k) || !isObj(p) || !Number.isFinite(+p.x) || !Number.isFinite(+p.y)) continue;
      joints[k] = { x: round4((+p.x - cx) / s), y: round4((+p.y - cy) / s) };
    }
    var bones = {};
    var srcBones = isObj(pose.bones) ? pose.bones : {};
    var bkeys = Object.keys(srcBones);
    for (var bi = 0; bi < bkeys.length && Object.keys(bones).length < MAX_BONES; bi++) {
      var bn = bkeys[bi], b = srcBones[bn];
      if (!joints[bn] || !isObj(b) || !joints[b.parent]) continue;
      var ob = { parent: String(b.parent) };
      var len = +b.len;
      if (Number.isFinite(len) && len > 0) ob.len = round4(len / s);
      else {
        var a = joints[b.parent], d = joints[bn];
        ob.len = round4(Math.hypot(d.x - a.x, d.y - a.y) || 0.05);
      }
      if (b.minRot != null && Number.isFinite(+b.minRot)) ob.minRot = round4(+b.minRot);
      if (b.maxRot != null && Number.isFinite(+b.maxRot)) ob.maxRot = round4(+b.maxRot);
      if (b.radius != null && Number.isFinite(+b.radius)) ob.radius = round4(+b.radius / s);
      bones[bn] = ob;
    }
    var baseType = (pose.template === 'quadruped' || pose.template === 'bones') ? pose.template : 'humanoid';
    var id = cleanId(opts.id) || ('custom-' + sluga(name));
    var tpl = {
      version: VERSION, id: id, name: cleanName(name), baseType: baseType, builtin: false,
      joints: joints, bones: bones
    };
    return sanitizeTemplate(tpl);
  }

  function instantiateTemplate(tpl, opts) {
    opts = opts || {};
    var clean = sanitizeTemplate(tpl);
    if (!clean) return null;
    var cx = finiteOr(opts.cx, 480), cy = finiteOr(opts.cy, 270);
    var s = finiteOr(opts.s, 97.2);
    if (s <= 0) s = 97.2;
    var scale = finiteOr(opts.scale, 1);
    if (scale <= 0) scale = 1;
    s *= scale;
    var j = {};
    for (var k in clean.joints) {
      if (!Object.prototype.hasOwnProperty.call(clean.joints, k)) continue;
      j[k] = { x: cx + clean.joints[k].x * s, y: cy + clean.joints[k].y * s };
    }
    var bones = {};
    for (var bn in clean.bones) {
      if (!Object.prototype.hasOwnProperty.call(clean.bones, bn)) continue;
      var b = clean.bones[bn], ob = { parent: b.parent };
      if (b.len != null) ob.len = b.len * s;
      else {
        var bj = clean.joints[bn], bpj = clean.joints[b.parent];
        if (bj && bpj) ob.len = Math.hypot(bj.x - bpj.x, bj.y - bpj.y) * s;
      }
      if (b.minRot != null) ob.minRot = b.minRot;
      if (b.maxRot != null) ob.maxRot = b.maxRot;
      if (b.radius != null) ob.radius = b.radius * s;
      bones[bn] = ob;
    }
    var pose = {
      stroke: opts.stroke || '#16202b', width: finiteOr(opts.width, 6), head: opts.head || 'solid',
      scale: scale, stretch: 1, armStretch: 1, legStretch: 1, squashX: 1, facing: 1,
      pole: {}, j: j
    };
    if (clean.baseType !== 'humanoid') pose.template = clean.baseType;
    if (Object.keys(bones).length) pose.bones = bones;
    return pose;
  }

  function translatePose(pose, dx, dy) {
    if (!pose || !isObj(pose.j) || (!dx && !dy)) return pose;
    for (var k in pose.j) {
      if (!Object.prototype.hasOwnProperty.call(pose.j, k)) continue;
      pose.j[k].x += dx; pose.j[k].y += dy;
    }
    return pose;
  }

  function applyTemplateToPose(tpl, curPose, opts) {
    opts = opts || {};
    if (!curPose || !isObj(curPose.j) || !curPose.j.hip) return null;
    var W = finiteOr(opts.W, 960), H = finiteOr(opts.H, 540);
    var s = Math.min(W, H) * 0.18 || 100;
    var scale = finiteOr(curPose.scale, 1);
    var pose = instantiateTemplate(tpl, { cx: W / 2, cy: H / 2, s: s, scale: scale });
    if (!pose) return null;
    var dx = curPose.j.hip.x - pose.j.hip.x, dy = curPose.j.hip.y - pose.j.hip.y;
    translatePose(pose, dx, dy);
    pose.stroke = curPose.stroke || pose.stroke;
    pose.width = finiteOr(curPose.width, pose.width);
    pose.head = curPose.head || pose.head;
    pose.pole = isObj(curPose.pole) ? clone(curPose.pole) : {};
    return pose;
  }

  function exportPack(list) {
    var out = [];
    var arr = Array.isArray(list) ? list : [];
    for (var i = 0; i < arr.length && out.length < MAX_CUSTOM; i++) {
      var t = sanitizeTemplate(arr[i]);
      if (t) { t.builtin = false; out.push(t); }
    }
    return { format: 'flipbook-rig-templates', version: VERSION, exportedAt: new Date().toISOString(), templates: out };
  }

  function parseImport(raw) {
    var obj = raw, parsedFrom = 'object';
    if (typeof raw === 'string') {
      try { obj = JSON.parse(raw); parsedFrom = 'json'; } catch (e) {
        return { ok: false, errors: ['Invalid JSON: ' + (e && e.message ? e.message : e)], templates: [], skipped: 0, parsedFrom: parsedFrom };
      }
    }
    var list = null;
    if (Array.isArray(obj)) list = obj;
    else if (isObj(obj) && Array.isArray(obj.templates)) {
      if (obj.format && obj.format !== 'flipbook-rig-templates') {
        return { ok: false, errors: ['Unsupported template pack format: ' + String(obj.format)], templates: [], skipped: 0, parsedFrom: parsedFrom };
      }
      list = obj.templates;
    }
    if (!list) return { ok: false, errors: ['No template list found.'], templates: [], skipped: 0, parsedFrom: parsedFrom };
    var out = [], skipped = 0, errors = [], seen = {};
    for (var i = 0; i < list.length && out.length < MAX_CUSTOM; i++) {
      var r = validateTemplate(list[i]);
      if (!r.ok) { skipped++; if (errors.length < 8) errors.push(r.errors[0]); continue; }
      var tpl = r.template; tpl.builtin = false;
      var key = tpl.name.toLowerCase();
      if (seen[key]) { skipped++; continue; }
      seen[key] = 1;
      out.push(tpl);
    }
    return { ok: out.length > 0, errors: errors, templates: out, skipped: skipped, parsedFrom: parsedFrom };
  }

  function mergeTemplates(existing, incoming, opts) {
    opts = opts || {};
    var cur = [], seen = {};
    var src = Array.isArray(existing) ? existing : [];
    for (var i = 0; i < src.length && cur.length < MAX_CUSTOM; i++) {
      var t = sanitizeTemplate(src[i]);
      if (!t) continue;
      t.builtin = false;
      var k = t.name.toLowerCase();
      if (seen[k]) continue;
      seen[k] = 1; cur.push(t);
    }
    var added = 0, replaced = 0, skipped = 0, errors = [];
    var inc = Array.isArray(incoming) ? incoming : [];
    for (var j = 0; j < inc.length; j++) {
      var r = validateTemplate(inc[j]);
      if (!r.ok) { skipped++; if (errors.length < 8) errors.push(r.errors[0]); continue; }
      var nt = r.template; nt.builtin = false;
      var nk = nt.name.toLowerCase();
      var idx = -1;
      for (var ci = 0; ci < cur.length; ci++) if (cur[ci].name.toLowerCase() === nk) { idx = ci; break; }
      if (idx >= 0) {
        if (opts.overwrite) {
          nt.id = cur[idx].id;
          cur[idx] = nt; replaced++;
        } else skipped++;
        continue;
      }
      if (cur.length >= MAX_CUSTOM) { skipped++; continue; }
      var idTaken = false;
      for (var cj = 0; cj < cur.length; cj++) if (cur[cj].id === nt.id) { idTaken = true; break; }
      if (idTaken) {
        var base = nt.id, n = 2;
        while (true) {
          var cand = (base + '-' + n).slice(0, 64), used = false;
          for (var ck = 0; ck < cur.length; ck++) if (cur[ck].id === cand) { used = true; break; }
          if (!used) { nt.id = cand; break; }
          n++;
        }
      }
      cur.push(nt); seen[nk] = 1; added++;
    }
    return { ok: true, templates: cur, added: added, replaced: replaced, skipped: skipped, errors: errors };
  }

  function poseForBuiltin(id, sc, deps) {
    deps = deps || {};
    sc = finiteOr(sc, 1); if (sc <= 0) sc = 1;
    if (id === 'humanoid' && typeof deps.defRig === 'function') return deps.defRig(sc);
    if (id === 'quadruped') {
      if (typeof deps.defQuadruped === 'function') return deps.defQuadruped(sc);
      if (typeof deps.defRig === 'function') return deps.defRig(sc);
    }
    var spec = builtInSpec(id);
    if (!spec) return null;
    var W = finiteOr(deps.W, 960), H = finiteOr(deps.H, 540);
    var s = Math.min(W, H) * 0.18 || 100;
    return instantiateTemplate(spec, { cx: W / 2, cy: H / 2, s: s, scale: sc });
  }

  /* ---------------- browser integration ---------------- */
  var API = {
    version: VERSION, builtins: BUILTINS.map(clone), baseTypes: BASE_TYPES.slice(),
    poseFor: poseForBuiltin,
    builtinMeta: builtinMeta, builtInSpec: builtInSpec, validateTemplate: validateTemplate,
    sanitizeTemplate: sanitizeTemplate, captureTemplate: captureTemplate,
    instantiateTemplate: instantiateTemplate, applyTemplateToPose: applyTemplateToPose,
    exportPack: exportPack, parseImport: parseImport, mergeTemplates: mergeTemplates,
    maxCustom: MAX_CUSTOM
  };

  if (typeof document === 'undefined' || typeof window === 'undefined' || typeof LM === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.AvaRigTemplates = API;
    return;
  }

  var custom = [];
  var selectedId = 'humanoid';

  function $(id) { return document.getElementById(id); }
  function cleanList(list) {
    var out = [], seenName = {}, seenId = {};
    var arr = Array.isArray(list) ? list : [];
    for (var i = 0; i < arr.length && out.length < MAX_CUSTOM; i++) {
      var t = sanitizeTemplate(arr[i]);
      if (!t) continue;
      t.builtin = false;
      var nk = t.name.toLowerCase();
      if (seenName[nk] || seenId[t.id]) continue;
      seenName[nk] = 1; seenId[t.id] = 1; out.push(t);
    }
    return out;
  }
  function uniqueId(id, keepId) {
    var base = cleanId(id) || 'custom-template';
    if (keepId && base === keepId) return base;
    var taken = {};
    for (var i = 0; i < custom.length; i++) if (custom[i].id !== keepId) taken[custom[i].id] = 1;
    if (!taken[base]) return base;
    var n = 2;
    while (taken[(base + '-' + n).slice(0, 64)]) n++;
    return (base + '-' + n).slice(0, 64);
  }
  function findCustom(key) {
    if (!key) return null;
    var k = String(key);
    for (var i = 0; i < custom.length; i++) {
      if (custom[i].id === k || custom[i].name.toLowerCase() === k.toLowerCase()) return custom[i];
    }
    return null;
  }
  function hasTemplate(id) {
    if (id === 'humanoid' || id === 'quadruped' || id === 'bird' || id === 'spider') return true;
    return !!findCustom(id);
  }
  function labelFor(id) {
    var m = builtinMeta(id); if (m) return m.label;
    var c = findCustom(id); return c ? c.name : String(id || 'Template');
  }
  function getSpecFor(id, deps) {
    var spec = builtInSpec(id);
    if (spec) return spec;
    var c = findCustom(id);
    if (c) return clone(c);
    if (id === 'humanoid' || id === 'quadruped') {
      var pose = poseFor(id, 1, deps || {});
      if (!pose) return null;
      var W = finiteOr((deps || {}).W, 960), H = finiteOr((deps || {}).H, 540);
      var t = captureTemplate(labelFor(id), pose, { W: W, H: H, id: id });
      return t;
    }
    return null;
  }
  function poseFor(id, sc, deps) {
    deps = deps || {};
    sc = finiteOr(sc, 1); if (sc <= 0) sc = 1;
    if (id === 'humanoid') {
      if (typeof deps.defRig === 'function') return deps.defRig(sc);
    } else if (id === 'quadruped') {
      if (typeof deps.defQuadruped === 'function') return deps.defQuadruped(sc);
      if (typeof deps.defRig === 'function') return deps.defRig(sc);
    }
    var spec = builtInSpec(id) || findCustom(id);
    if (!spec) return null;
    var W = finiteOr(deps.W, 960), H = finiteOr(deps.H, 540);
    var s = Math.min(W, H) * 0.18 || 100;
    return instantiateTemplate(spec, { cx: W / 2, cy: H / 2, s: s, scale: sc });
  }
  function allTemplateMeta() {
    var out = BUILTINS.map(function (b) { return { id: b.id, label: b.label, baseType: b.baseType, builtin: true, joints: 0, bones: 0 }; });
    for (var i = 0; i < custom.length; i++) {
      var c = custom[i];
      out.push({ id: c.id, name: c.name, label: c.name + ' (custom)', baseType: c.baseType, builtin: false, joints: Object.keys(c.joints).length, bones: Object.keys(c.bones).length });
    }
    return out;
  }
  function renderUI() {
    var sel = $('rigTplSel');
    if (sel) {
      var prev = selectedId || sel.value || 'humanoid';
      sel.innerHTML = '';
      var gb = document.createElement('optgroup'); gb.label = 'Built-in';
      BUILTINS.forEach(function (b) {
        var o = document.createElement('option'); o.value = b.id; o.textContent = b.label; gb.appendChild(o);
      });
      sel.appendChild(gb);
      if (custom.length) {
        var gc = document.createElement('optgroup'); gc.label = 'Custom';
        custom.forEach(function (c) {
          var o = document.createElement('option'); o.value = c.id; o.textContent = c.name; gc.appendChild(o);
        });
        sel.appendChild(gc);
      }
      if (hasTemplate(prev)) sel.value = prev; else { sel.value = 'humanoid'; prev = 'humanoid'; }
      selectedId = sel.value;
    }
    var isCustom = !!findCustom(selectedId);
    if ($('rigTplRename')) $('rigTplRename').disabled = !isCustom;
    if ($('rigTplDel')) $('rigTplDel').disabled = !isCustom;
    var st = $('rigTplStatus');
    if (st) {
      var m = builtinMeta(selectedId) || findCustom(selectedId);
      if (!m) st.textContent = custom.length + ' custom template' + (custom.length === 1 ? '' : 's');
      else if (m.builtin) st.textContent = 'Built-in · ' + m.baseType + ' · ' + custom.length + ' custom';
      else st.textContent = 'Custom · ' + m.baseType + ' · ' + Object.keys(m.joints || {}).length + ' joints · ' + Object.keys(m.bones || {}).length + ' bones';
    }
    if (typeof root.__rigTplAfterRender === 'function') { try { root.__rigTplAfterRender(); } catch (_) { } }
  }
  function saveProject() {
    try { if (typeof root.save === 'function') root.save(); } catch (_) { }
  }
  function flashMsg(msg) {
    try { if (typeof root.flash === 'function') root.flash(msg); } catch (_) { }
  }
  function deps() {
    return {
      W: (typeof W !== 'undefined' ? W : 960), H: (typeof H !== 'undefined' ? H : 540),
      defRig: (typeof defRig === 'function' ? defRig : root.defRig),
      defQuadruped: (typeof defQuadruped === 'function' ? defQuadruped : root.defQuadruped)
    };
  }
  function saveFromPose(name, pose, opts) {
    opts = opts || {};
    var nm = cleanName(name);
    if (!nm) return { ok: false, error: 'Template name is required.' };
    if (!pose || !isObj(pose.j)) return { ok: false, error: 'Select a rig layer first.' };
    var d = deps();
    var tpl = captureTemplate(nm, pose, { W: d.W, H: d.H });
    if (!tpl) return { ok: false, error: 'Current pose could not be captured (needs hip/head joints).' };
    var idx = -1;
    for (var i = 0; i < custom.length; i++) if (custom[i].name.toLowerCase() === nm.toLowerCase()) { idx = i; break; }
    if (idx >= 0 && !opts.overwrite) return { ok: false, error: 'A template named "' + nm + '" already exists.', existing: true };
    if (idx >= 0) {
      tpl.id = custom[idx].id;
      custom[idx] = tpl;
    } else {
      if (custom.length >= MAX_CUSTOM) return { ok: false, error: 'Custom template limit reached (' + MAX_CUSTOM + ').' };
      tpl.id = uniqueId(tpl.id, null);
      custom.push(tpl);
    }
    selectedId = tpl.id;
    renderUI(); saveProject();
    flashMsg('Rig template saved: ' + nm);
    return { ok: true, template: clone(tpl), replaced: idx >= 0 };
  }
  function renameTemplate(id, newName) {
    var c = findCustom(id);
    if (!c) return { ok: false, error: 'Only custom templates can be renamed.' };
    var nm = cleanName(newName);
    if (!nm) return { ok: false, error: 'Template name is required.' };
    for (var i = 0; i < custom.length; i++) {
      if (custom[i] !== c && custom[i].name.toLowerCase() === nm.toLowerCase()) return { ok: false, error: 'A template named "' + nm + '" already exists.' };
    }
    c.name = nm;
    renderUI(); saveProject();
    flashMsg('Rig template renamed: ' + nm);
    return { ok: true, template: clone(c) };
  }
  function deleteTemplate(id) {
    var c = findCustom(id);
    if (!c) return { ok: false, error: 'Only custom templates can be deleted.' };
    custom = custom.filter(function (t) { return t !== c; });
    if (selectedId === c.id) selectedId = 'humanoid';
    renderUI(); saveProject();
    flashMsg('Rig template deleted: ' + c.name);
    return { ok: true, id: c.id };
  }
  function applyToSelected(id) {
    if (typeof root.isRig === 'function' && !root.isRig(cur.l)) { flashMsg('Select a Rig layer first'); return { ok: false, error: 'Select a Rig layer first.' }; }
    if (root.__procBlock && root.__procBlock()) return { ok: false, error: 'Blocked in procedural scene.' };
    if (!hasTemplate(id)) return { ok: false, error: 'Template not found.' };
    var curp = root.getEditPose ? root.getEditPose() : (typeof getEditPose === 'function' ? getEditPose() : null);
    if (!curp) return { ok: false, error: 'Select a Rig layer first.' };
    var d = deps();
    var spec = getSpecFor(id, d);
    if (!spec) return { ok: false, error: 'Template could not be built.' };
    var pose = applyTemplateToPose(spec, curp, { W: d.W, H: d.H });
    if (!pose) return { ok: false, error: 'Template could not be applied.' };
    if (typeof commitRigPose === 'function') commitRigPose(pose); else { curp = pose; }
    if (LM[cur.l]) LM[cur.l].rigTemplate = id;
    if (typeof sync === 'function') sync();
    saveProject();
    flashMsg('Applied rig template: ' + labelFor(id));
    return { ok: true, pose: clone(pose), templateId: id };
  }
  function addSelected() {
    if (typeof root.addRigTemplate !== 'function') return null;
    return root.addRigTemplate(selectedId);
  }
  function importPack(raw, opts) {
    opts = opts || {};
    var parsed = parseImport(raw);
    if (!parsed.ok && !parsed.templates.length) return { ok: false, error: (parsed.errors[0] || 'No valid templates found.'), added: 0, replaced: 0, skipped: parsed.skipped || 0 };
    var merged = mergeTemplates(custom, parsed.templates, { overwrite: !!opts.overwrite });
    custom = cleanList(merged.templates);
    renderUI(); saveProject();
    var msg = 'Imported rig templates: +' + merged.added + (merged.replaced ? ' ~' + merged.replaced : '') + (merged.skipped ? ' (' + merged.skipped + ' skipped)' : '');
    flashMsg(msg);
    return { ok: true, added: merged.added, replaced: merged.replaced, skipped: (parsed.skipped || 0) + merged.skipped, errors: parsed.errors.concat(merged.errors || []) };
  }
  function downloadExport() {
    var pack = exportPack(custom);
    try {
      var blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = 'rig-templates.json'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      flashMsg('Rig templates exported (' + pack.templates.length + ')');
    } catch (e) { flashMsg('Rig template export failed'); }
    return pack;
  }

  function buildPanel() {
    if ($('rigTemplatesCard')) return;
    var posesCard = document.querySelector('#phase-rig details[data-card="poses"]');
    if (!posesCard) return;
    var card = document.createElement('details');
    card.className = 'card'; card.setAttribute('data-card', 'templates'); card.id = 'rigTemplatesCard'; card.open = true;
    card.innerHTML = ''
      + '<summary>🧩 Rig Templates</summary>'
      + '<div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-bottom:4px"><label style="flex:1">Template<select id="rigTplSel"></select></label></div>'
      + '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:4px">'
      + '<button id="rigTplAdd" type="button" title="Add the selected template as a new rig layer">+ Add layer</button>'
      + '<button id="rigTplApply" type="button" title="Apply the selected template to the selected rig layer (keeps hip position and style)">Apply</button>'
      + '<button id="rigTplSave" type="button" title="Capture the selected rig pose as a reusable custom template">Save pose</button>'
      + '</div>'
      + '<div style="display:flex;gap:4px;flex-wrap:wrap">'
      + '<button id="rigTplRename" type="button">Rename</button>'
      + '<button id="rigTplDel" type="button">Del</button>'
      + '<button id="rigTplExport" type="button" title="Export custom rig templates JSON">Export</button>'
      + '<button id="rigTplImport" type="button" title="Import rig templates JSON">Import</button>'
      + '</div>'
      + '<input id="rigTplFile" type="file" accept=".json,application/json" hidden="" />'
      + '<div id="rigTplStatus" style="color:var(--mu);font-size:10px;margin-top:3px"></div>';
    posesCard.insertAdjacentElement('afterend', card);

    var sel = $('rigTplSel');
    if (sel) sel.onchange = function () { selectedId = sel.value; renderUI(); };
    if ($('rigTplAdd')) $('rigTplAdd').onclick = function () { var L = addSelected(); renderUI(); };
    if ($('rigTplApply')) $('rigTplApply').onclick = function () { applyToSelected(selectedId); };
    if ($('rigTplSave')) $('rigTplSave').onclick = function () {
      if (typeof root.isRig === 'function' && !root.isRig(cur.l)) { flashMsg('Select a Rig layer first'); return; }
      var pose = null;
      try { pose = root.getEditPose ? root.getEditPose() : getEditPose(); } catch (_) { pose = null; }
      if (!pose) { flashMsg('Select a Rig layer first'); return; }
      var n = root.prompt ? root.prompt('Template name:', (LM[cur.l] && LM[cur.l].n) || 'Custom Rig') : 'Custom Rig';
      if (!n) return;
      var res = saveFromPose(n, pose, {});
      if (res && res.existing) {
        var yes = root.confirm ? root.confirm('A template named "' + cleanName(n) + '" already exists. Overwrite it?') : false;
        if (yes) saveFromPose(n, pose, { overwrite: true });
      }
    };
    if ($('rigTplRename')) $('rigTplRename').onclick = function () {
      var c = findCustom(selectedId); if (!c) return;
      var n = root.prompt ? root.prompt('Rename template:', c.name) : null;
      if (!n) return;
      var res = renameTemplate(c.id, n); if (res && !res.ok) flashMsg(res.error);
    };
    if ($('rigTplDel')) $('rigTplDel').onclick = function () {
      var c = findCustom(selectedId); if (!c) return;
      var yes = root.confirm ? root.confirm('Delete custom rig template "' + c.name + '"?') : true;
      if (!yes) return;
      var res = deleteTemplate(c.id); if (res && !res.ok) flashMsg(res.error);
    };
    if ($('rigTplExport')) $('rigTplExport').onclick = function () { downloadExport(); };
    if ($('rigTplImport')) $('rigTplImport').onclick = function () { var f = $('rigTplFile'); if (f) f.click(); };
    if ($('rigTplFile')) $('rigTplFile').onchange = function (e) {
      var f = e.target.files && e.target.files[0]; e.target.value = '';
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        var res = importPack(String(reader.result || ''), { overwrite: false });
        if (res && !res.ok) flashMsg(res.error || (res.errors && res.errors[0]) || 'Import failed');
      };
      reader.onerror = function () { flashMsg('Rig template import failed'); };
      reader.readAsText(f);
    };
    renderUI();
  }

  API.hasTemplate = hasTemplate;
  API.labelFor = labelFor;
  API.poseFor = poseFor;
  API.getBuiltin = builtinMeta;
  API.allTemplateMeta = allTemplateMeta;
  API.getCustom = function () { return clone(custom); };
  API.setCustom = function (list) {
    custom = cleanList(list);
    if (!hasTemplate(selectedId)) selectedId = 'humanoid';
    renderUI();
  };
  API.mergeCustom = function (list, opts) {
    var merged = mergeTemplates(custom, list, opts || {});
    custom = cleanList(merged.templates);
    renderUI();
    return { added: merged.added, replaced: merged.replaced, skipped: merged.skipped, errors: merged.errors || [] };
  };
  API.saveFromPose = saveFromPose;
  API.renameTemplate = renameTemplate;
  API.deleteTemplate = deleteTemplate;
  API.applyToSelected = applyToSelected;
  API.addSelected = addSelected;
  API.importPack = importPack;
  API.exportPackUI = downloadExport;
  API.getSpecFor = getSpecFor;
  API.refreshUI = renderUI;
  API.select = function (id) { if (hasTemplate(id)) { selectedId = id; var sel = $('rigTplSel'); if (sel) sel.value = id; renderUI(); } };

  root.AvaRigTemplates = API;
  root.__renderRigTemplateUI = renderUI;
  root.__getRigTemplates = function () { return clone(custom); };
  root.__setRigTemplates = function (list) { custom = cleanList(list); if (!hasTemplate(selectedId)) selectedId = 'humanoid'; renderUI(); };
  root.__saveRigTemplateFromPose = function (name, pose, opts) { return saveFromPose(name, pose || (root.getEditPose ? root.getEditPose() : (typeof getEditPose === 'function' ? getEditPose() : null)), opts || {}); };
  root.__applyRigTemplateToSelected = function (id) { return applyToSelected(id); };
  root.__exportRigTemplates = function () { return exportPack(custom); };
  root.__importRigTemplates = function (raw, opts) { return importPack(raw, opts); };

  function initUI() {
    if (typeof document === 'undefined') return;
    buildPanel();
    renderUI();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI);
  else initUI();
  window.addEventListener('load', function () { setTimeout(initUI, 0); });

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
