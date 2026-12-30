/* Rig authoring + weight-map editor (Queue item 22/25 pass 2, post-57 C12):
   - Pure helpers (Node + browser) exposed on window.AvaRigEditor / module.exports:
     bone hierarchy tree + cycle/validation checks, safe reparent/rename/delete,
     weight-map paint (falloff + add/replace/subtract/max modes), smooth,
     limit-influences/normalize, auto weights, stats, and heatmap overlay drawing.
   - Browser integration: side panel "Bone Rig Editor" (hierarchy list/rename/
     reparent/validate/duplicate/delete, weight tools + stats, Show weights overlay),
     pointer weight-paint falloff/mode wiring, bind-pose persistence helpers.
   Limits (honest): vector-shape point weights only (no mesh-skin vertex editor),
   no full IK constraint solver, no pose-aware weight mirroring across skeletons. */
(function (root) {
  'use strict';
  var VERSION = 1;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, d) { var n = +v; return Number.isFinite(n) ? n : d; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function clamp01(v) { return clamp(num(v, 0), 0, 1); }
  function round6(v) { return Math.round(v * 1e6) / 1e6; }
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (_) { return v; } }
  function shapePoints(shape) {
    if (!shape) return null;
    if (Array.isArray(shape.p)) return shape.p;
    if (Array.isArray(shape.points)) return shape.points;
    return null;
  }
  function listBones(pose) {
    if (!pose || !isObj(pose.bones)) return [];
    return Object.keys(pose.bones).filter(function (k) { return isObj(pose.bones[k]); }).sort();
  }
  function parentOf(pose, name) {
    if (!pose || !isObj(pose.bones) || !pose.bones[name]) return null;
    var p = pose.bones[name].parent;
    return p ? String(p) : null;
  }

  /* ------------------------------ hierarchy ------------------------------ */
  function buildHierarchy(pose) {
    var names = listBones(pose);
    var byName = {};
    names.forEach(function (n) { byName[n] = true; });
    var children = {};
    names.forEach(function (n) { children[n] = []; });
    names.forEach(function (n) {
      var p = parentOf(pose, n);
      if (p && byName[p] && p !== n) children[p].push(n);
    });
    var out = [];
    var seen = {};
    function walk(n, depth, stack) {
      if (seen[n]) return;
      seen[n] = true;
      var p = parentOf(pose, n);
      var meta = pose.bones[n] || {};
      out.push({
        name: n,
        parent: p,
        depth: depth,
        children: children[n].slice().sort(),
        minRot: num(meta.minRot, -180),
        maxRot: num(meta.maxRot, 180),
        radius: num(meta.radius, 60)
      });
      children[n].slice().sort().forEach(function (c) { walk(c, depth + 1, stack); });
    }
    names.forEach(function (n) {
      var p = parentOf(pose, n);
      if (!p || !byName[p] || p === n) walk(n, 0, []);
    });
    names.forEach(function (n) { if (!seen[n]) walk(n, 0, []); });
    return out;
  }

  function wouldCreateCycle(pose, name, parent) {
    if (!parent) return false;
    if (parent === name) return true;
    var cur = parent, guard = 0;
    var seen = {};
    while (cur && guard++ < 1000) {
      if (cur === name) return true;
      if (seen[cur]) return true;
      seen[cur] = true;
      cur = parentOf(pose, cur);
    }
    return false;
  }

  function validateHierarchy(pose) {
    var issues = [];
    if (!pose) return { ok: false, issues: [{ type: 'missing-pose', bone: null }] };
    var names = listBones(pose);
    var j = isObj(pose.j) ? pose.j : {};
    var seenCycles = {};
    names.forEach(function (name) {
      var meta = pose.bones[name] || {};
      if (!j[name]) issues.push({ type: 'missing-joint', bone: name });
      var p = meta.parent ? String(meta.parent) : null;
      if (p) {
        if (p === name) {
          if (!seenCycles[name]) { seenCycles[name] = true; issues.push({ type: 'self-parent', bone: name }); }
        } else if (!j[p]) {
          issues.push({ type: 'missing-parent', bone: name, parent: p });
        } else if (isObj(pose.bones[p])) {
          var cur = p, guard = 0, chain = [name];
          while (cur && guard++ < 1000) {
            if (cur === name) {
              if (!seenCycles[name]) { seenCycles[name] = true; issues.push({ type: 'cycle', bone: name, chain: chain.slice() }); }
              break;
            }
            chain.push(cur);
            cur = parentOf(pose, cur);
          }
        }
      }
    });
    return { ok: issues.length === 0, issues: issues };
  }

  function boneLength(pose, name, parent) {
    var j = pose && pose.j;
    if (!j || !j[name] || !parent || !j[parent]) return null;
    return Math.hypot((+j[name].x || 0) - (+j[parent].x || 0), (+j[name].y || 0) - (+j[parent].y || 0));
  }

  function setBoneParent(pose, name, parent) {
    if (!pose || !isObj(pose.bones) || !isObj(pose.bones[name])) return { ok: false, error: 'Bone not found: ' + name };
    if (!isObj(pose.j) || !pose.j[name]) return { ok: false, error: 'Bone joint missing: ' + name };
    if (parent == null || parent === '') {
      pose.bones[name].parent = null;
      return { ok: true, parent: null };
    }
    parent = String(parent);
    if (!pose.j[parent]) return { ok: false, error: 'Parent joint not found: ' + parent };
    if (parent === name) return { ok: false, error: 'A bone cannot parent itself' };
    if (wouldCreateCycle(pose, name, parent)) return { ok: false, error: 'Parent would create a hierarchy cycle' };
    pose.bones[name].parent = parent;
    var len = boneLength(pose, name, parent);
    if (len != null) pose.bones[name].len = Math.max(1, round6(len));
    return { ok: true, parent: parent };
  }

  function renameBone(pose, oldName, newName) {
    if (!pose || !isObj(pose.bones) || !isObj(pose.bones[oldName]) || !pose.j || !pose.j[oldName]) {
      return { ok: false, error: 'Bone not found: ' + oldName };
    }
    newName = String(newName == null ? '' : newName).trim();
    if (!newName) return { ok: false, error: 'New bone name is required' };
    if (newName === oldName) return { ok: true, name: newName };
    if (pose.bones[newName] || (pose.j && pose.j[newName])) return { ok: false, error: 'Name already in use: ' + newName };
    // Rename joint + metadata preserving key order.
    var j0 = pose.j, j1 = {};
    Object.keys(j0).forEach(function (k) { j1[k === oldName ? newName : k] = j0[k]; });
    pose.j = j1;
    var b0 = pose.bones, b1 = {};
    Object.keys(b0).forEach(function (k) { b1[k === oldName ? newName : k] = b0[k]; });
    pose.bones = b1;
    Object.keys(pose.bones).forEach(function (k) {
      var meta = pose.bones[k];
      if (meta && meta.parent === oldName) meta.parent = newName;
    });
    if (isObj(pose.poleTargets) && pose.poleTargets[oldName] !== undefined) {
      pose.poleTargets[newName] = pose.poleTargets[oldName];
      delete pose.poleTargets[oldName];
    }
    if (Array.isArray(pose.pins)) {
      pose.pins = pose.pins.map(function (p) { return p === oldName ? newName : p; });
    }
    return { ok: true, name: newName };
  }

  function renameBoneWeightsInShapes(shapes, oldName, newName) {
    var n = 0;
    if (!Array.isArray(shapes)) return n;
    shapes.forEach(function (sh) {
      if (!sh || !isObj(sh.boneWeights)) return;
      if (sh.boneWeights[oldName] !== undefined && sh.boneWeights[newName] === undefined) {
        sh.boneWeights[newName] = sh.boneWeights[oldName];
        delete sh.boneWeights[oldName];
        n++;
      }
    });
    return n;
  }

  function renameBoneWeightsInFrames(frames, oldName, newName) {
    var n = 0;
    if (!Array.isArray(frames)) return n;
    frames.forEach(function (f) {
      if (!f || !isObj(f.v)) return;
      Object.keys(f.v).forEach(function (li) {
        var list = f.v[li];
        if (Array.isArray(list)) n += renameBoneWeightsInShapes(list, oldName, newName);
      });
    });
    return n;
  }

  function descendantsOf(pose, name) {
    var out = [];
    if (!pose || !isObj(pose.bones)) return out;
    var seen = {};
    seen[name] = true;
    var changed = true;
    while (changed) {
      changed = false;
      Object.keys(pose.bones).forEach(function (k) {
        var meta = pose.bones[k];
        if (!seen[k] && meta && seen[meta.parent]) { seen[k] = true; out.push(k); changed = true; }
      });
    }
    return out;
  }

  function deleteBoneSubtree(pose, name) {
    if (!pose || !isObj(pose.bones) || !isObj(pose.bones[name])) return { ok: false, error: 'Bone not found: ' + name };
    var removed = [name].concat(descendantsOf(pose, name));
    removed.forEach(function (k) {
      if (isObj(pose.j)) delete pose.j[k];
      delete pose.bones[k];
      if (isObj(pose.poleTargets)) delete pose.poleTargets[k];
    });
    return { ok: true, removed: removed };
  }

  function deleteBoneWeightsFromShapes(shapes, names) {
    var list = Array.isArray(names) ? names : (names ? [names] : []);
    var n = 0;
    if (!Array.isArray(shapes)) return n;
    shapes.forEach(function (sh) {
      if (!sh || !isObj(sh.boneWeights)) return;
      list.forEach(function (name) {
        if (sh.boneWeights[name] !== undefined) { delete sh.boneWeights[name]; n++; }
      });
    });
    return n;
  }

  /* ------------------------------ weight maps ------------------------------ */
  function falloffValue(kind, ratio) {
    var t = clamp01(ratio);
    if (t >= 1) return 0;
    var x = 1 - t;
    switch (String(kind || 'smooth')) {
      case 'constant': return 1;
      case 'linear': return x;
      case 'sharp': return x * x;
      case 'soft': return Math.pow(x, 1.5);
      case 'smooth':
      default: return x * x * (3 - 2 * x);
    }
  }

  function ensureWeightArray(shape, boneName, create) {
    if (!shape || !boneName) return null;
    var pts = shapePoints(shape);
    if (!pts) return null;
    if (!isObj(shape.boneWeights)) {
      if (!create) return null;
      shape.boneWeights = {};
    }
    var arr = shape.boneWeights[boneName];
    if (!Array.isArray(arr)) {
      if (!create) return null;
      arr = new Array(pts.length).fill(0);
      shape.boneWeights[boneName] = arr;
    }
    while (arr.length < pts.length) arr.push(0);
    if (arr.length > pts.length) arr.length = pts.length;
    return arr;
  }

  function paintWeights(shapes, boneName, x, y, radius, value, opts) {
    opts = opts || {};
    var result = { ok: false, changed: 0, visited: 0 };
    if (!Array.isArray(shapes) || !boneName) return result;
    x = num(x, 0); y = num(y, 0);
    radius = Math.max(1, num(radius, 40));
    value = clamp01(value == null ? 1 : value);
    var mode = String(opts.mode || 'replace');
    var falloff = String(opts.falloff || 'smooth');
    var strength = clamp(num(opts.strength, 1), 0, 1);
    result.ok = true;
    shapes.forEach(function (sh) {
      var pts = shapePoints(sh);
      if (!pts || !pts.length) return;
      var arr = null;
      for (var i = 0; i < pts.length; i++) {
        var pt = pts[i];
        if (!pt) continue;
        var d = Math.hypot((+pt[0] || 0) - x, (+pt[1] || 0) - y);
        if (d > radius) continue;
        result.visited++;
        var f = falloffValue(falloff, d / radius);
        if (f <= 0 || strength <= 0) continue;
        if (!arr) arr = ensureWeightArray(sh, boneName, true);
        if (!arr) return;
        var cur = clamp01(arr[i]);
        var nw = cur;
        if (mode === 'add') nw = cur + value * f * strength;
        else if (mode === 'subtract') nw = cur - (value || 1) * f * strength;
        else if (mode === 'max') nw = Math.max(cur, value * f);
        else nw = cur + (value - cur) * f * strength; // replace (target weight blend)
        nw = round6(clamp01(nw));
        if (Math.abs(nw - cur) > 1e-6) { arr[i] = nw; result.changed++; }
      }
    });
    return result;
  }

  function normalizeWeights(shapes, opts) {
    opts = opts || {};
    var maxInf = opts.maxInfluences != null ? Math.max(1, Math.floor(+opts.maxInfluences || 4)) : 0;
    var changed = 0;
    if (!Array.isArray(shapes)) return 0;
    shapes.forEach(function (sh) {
      if (!sh || !isObj(sh.boneWeights)) return;
      var pts = shapePoints(sh);
      var n = pts ? pts.length : 0;
      var names = Object.keys(sh.boneWeights).filter(function (k) { return Array.isArray(sh.boneWeights[k]); });
      if (!names.length || !n) return;
      for (var i = 0; i < n; i++) {
        var list = [];
        for (var k = 0; k < names.length; k++) {
          var w = clamp01(sh.boneWeights[names[k]][i]);
          if (w > 0) list.push({ name: names[k], w: w });
        }
        if (!list.length) continue;
        if (maxInf && list.length > maxInf) {
          list.sort(function (a, b) { return b.w - a.w; });
          list = list.slice(0, maxInf);
        }
        var keep = {};
        list.forEach(function (e) { keep[e.name] = true; });
        var sum = list.reduce(function (s, e) { return s + e.w; }, 0);
        if (sum <= 0) continue;
        var assigned = 0, lastIdx = list.length - 1;
        for (var j = 0; j < list.length; j++) {
          var val = j === lastIdx ? round6(Math.max(0, 1 - assigned)) : round6(list[j].w / sum);
          assigned += val;
          sh.boneWeights[list[j].name][i] = val;
        }
        for (var m = 0; m < names.length; m++) {
          if (!keep[names[m]]) sh.boneWeights[names[m]][i] = 0;
        }
        changed++;
      }
    });
    return changed;
  }

  function limitInfluences(shapes, maxInfluences) {
    return normalizeWeights(shapes, { maxInfluences: maxInfluences == null ? 4 : maxInfluences });
  }

  function smoothWeights(shapes, boneName, iterations, strength) {
    if (!Array.isArray(shapes) || !boneName) return 0;
    var iters = Math.max(1, Math.min(20, Math.floor(num(iterations, 1))));
    var k = clamp(num(strength, 0.5), 0, 1);
    var changed = 0;
    shapes.forEach(function (sh) {
      var pts = shapePoints(sh);
      if (!pts || !isObj(sh.boneWeights) || !Array.isArray(sh.boneWeights[boneName])) return;
      var arr = sh.boneWeights[boneName];
      var n = Math.min(pts.length, arr.length);
      if (n < 2 || k <= 0) return;
      var closed = !!sh.closed && n > 2;
      for (var it = 0; it < iters; it++) {
        var prev = arr.slice();
        for (var i = 0; i < n; i++) {
          var a = i > 0 ? prev[i - 1] : (closed ? prev[n - 1] : prev[i]);
          var b = i < n - 1 ? prev[i + 1] : (closed ? prev[0] : prev[i]);
          var avg = (a + b) / 2;
          var nw = round6(clamp01(prev[i] + (avg - prev[i]) * k));
          if (Math.abs(nw - (arr[i] || 0)) > 1e-6) changed++;
          arr[i] = nw;
        }
      }
    });
    return changed;
  }

  function autoWeights(pose, shapes, opts) {
    opts = opts || {};
    var result = { ok: false, bones: 0, shapes: 0 };
    if (!pose || !isObj(pose.j) || !isObj(pose.bones) || !Array.isArray(shapes)) return result;
    var names = Array.isArray(opts.bones) ? opts.bones.slice() : Object.keys(pose.bones);
    names = names.filter(function (n) { return isObj(pose.bones[n]) && pose.j[n]; });
    if (!names.length) return result;
    var radiusScale = Math.max(0.05, num(opts.radiusScale, 1));
    var falloff = String(opts.falloff || 'linear');
    shapes.forEach(function (sh) {
      var pts = shapePoints(sh);
      if (!pts || !pts.length) return;
      if (opts.replace !== false || !isObj(sh.boneWeights)) sh.boneWeights = {};
      var bw = sh.boneWeights;
      names.forEach(function (name) {
        var meta = pose.bones[name] || {};
        var parent = meta.parent;
        var a = parent ? pose.j[parent] : null;
        var b = pose.j[name];
        if (!a || !b) return;
        var rad = Math.max(1, num(meta.radius, 60) * radiusScale);
        var arr = new Array(pts.length).fill(0);
        var vx = (+b.x || 0) - (+a.x || 0), vy = (+b.y || 0) - (+a.y || 0);
        var len2 = vx * vx + vy * vy || 1;
        for (var i = 0; i < pts.length; i++) {
          var pt = pts[i];
          if (!pt) continue;
          var x = +pt[0] || 0, y = +pt[1] || 0;
          var t = clamp((((x - (+a.x || 0)) * vx) + ((y - (+a.y || 0)) * vy)) / len2, 0, 1);
          var d = Math.hypot(x - ((+a.x || 0) + vx * t), y - ((+a.y || 0) + vy * t));
          var w = d >= rad ? 0 : (falloff === 'smooth' ? falloffValue('smooth', d / rad) : (1 - d / rad));
          arr[i] = round6(clamp01(w));
        }
        bw[name] = arr;
      });
      result.shapes++;
    });
    result.bones = names.length;
    if (opts.normalize !== false) normalizeWeights(shapes);
    result.ok = true;
    return result;
  }

  function weightStats(shapes, boneName) {
    var out = { shapes: 0, points: 0, weighted: 0, min: 1, max: 0, sum: 0, avg: 0, maxBones: 0 };
    if (!Array.isArray(shapes)) return out;
    shapes.forEach(function (sh) {
      var pts = shapePoints(sh);
      if (!pts) return;
      out.shapes++;
      out.points += pts.length;
      if (isObj(sh.boneWeights)) {
        var cnt = Object.keys(sh.boneWeights).filter(function (k) { return Array.isArray(sh.boneWeights[k]); }).length;
        if (cnt > out.maxBones) out.maxBones = cnt;
      }
      var arr = isObj(sh.boneWeights) && Array.isArray(sh.boneWeights[boneName]) ? sh.boneWeights[boneName] : null;
      if (!arr) return;
      for (var i = 0; i < pts.length; i++) {
        var w = clamp01(arr[i]);
        if (w > 0.000001) {
          out.weighted++;
          out.sum += w;
          if (w < out.min) out.min = w;
          if (w > out.max) out.max = w;
        }
      }
    });
    out.avg = out.weighted ? round6(out.sum / out.weighted) : 0;
    out.sum = round6(out.sum);
    if (!out.weighted) out.min = 0;
    return out;
  }

  function weightColor(w) {
    w = clamp01(w);
    var a, b, t;
    if (w < 0.5) { a = [43, 108, 255]; b = [255, 209, 102]; t = w / 0.5; }
    else { a = [255, 209, 102]; b = [255, 59, 48]; t = (w - 0.5) / 0.5; }
    var r = Math.round(a[0] + (b[0] - a[0]) * t);
    var g = Math.round(a[1] + (b[1] - a[1]) * t);
    var bl = Math.round(a[2] + (b[2] - a[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function drawWeightOverlay(ctx, shapes, boneName, opts) {
    opts = opts || {};
    if (!ctx || !Array.isArray(shapes)) return 0;
    var baseRadius = Math.max(2, num(opts.radius, 5));
    var labels = !!opts.labels;
    var drew = 0;
    ctx.save();
    shapes.forEach(function (sh) {
      var pts = shapePoints(sh);
      if (!pts) return;
      var arr = isObj(sh.boneWeights) && Array.isArray(sh.boneWeights[boneName]) ? sh.boneWeights[boneName] : null;
      for (var i = 0; i < pts.length; i++) {
        var pt = pts[i];
        if (!pt) continue;
        var x = +pt[0] || 0, y = +pt[1] || 0;
        var w = arr ? clamp01(arr[i]) : 0;
        var r = baseRadius + w * 2;
        ctx.globalAlpha = 0.28 + w * 0.62;
        ctx.fillStyle = weightColor(w);
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drew++;
        if (labels && (i === 0 || w > 0.02 || opts.allLabels)) {
          ctx.globalAlpha = 0.95;
          ctx.font = '10px sans-serif';
          ctx.fillStyle = '#10151c';
          ctx.fillText(String(Math.round(w * 100)), x + r + 2, y - r + 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(String(Math.round(w * 100)), x + r + 1, y - r);
        }
      }
    });
    ctx.restore();
    return drew;
  }

  var api = {
    version: VERSION,
    listBones: listBones,
    parentOf: parentOf,
    buildHierarchy: buildHierarchy,
    wouldCreateCycle: wouldCreateCycle,
    validateHierarchy: validateHierarchy,
    setBoneParent: setBoneParent,
    renameBone: renameBone,
    renameBoneWeightsInShapes: renameBoneWeightsInShapes,
    renameBoneWeightsInFrames: renameBoneWeightsInFrames,
    descendantsOf: descendantsOf,
    deleteBoneSubtree: deleteBoneSubtree,
    deleteBoneWeightsFromShapes: deleteBoneWeightsFromShapes,
    shapePoints: shapePoints,
    falloffValue: falloffValue,
    paintWeights: paintWeights,
    normalizeWeights: normalizeWeights,
    limitInfluences: limitInfluences,
    smoothWeights: smoothWeights,
    autoWeights: autoWeights,
    weightStats: weightStats,
    weightColor: weightColor,
    drawWeightOverlay: drawWeightOverlay
  };

  if (root) root.AvaRigEditor = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  /* ---------------------------- browser wiring ---------------------------- */
  if (!root || typeof document === 'undefined') return;

  function $(id) { return document.getElementById(id); }
  function domVal(id, d) { var el = $(id); return el ? el.value : d; }
  function domChecked(id) { var el = $(id); return !!(el && el.checked); }
  function status(msg, bad) {
    var el = $('reStatus');
    if (el) { el.textContent = String(msg || ''); el.style.color = bad ? '#ff7b7b' : '#9fd3ff'; }
    if (typeof root.flash === 'function') root.flash(String(msg || ''));
  }
  function rigLayerIndex() {
    try {
      if (typeof isRig === 'function' && typeof cur !== 'undefined' && isRig(cur.l)) return cur.l;
    } catch (_) { }
    try {
      if (Array.isArray(LM)) {
        var i = LM.findIndex(function (m) { return m && (m.type === 'rig' || m.type === 'bone' || m.rig); });
        if (i >= 0) return i;
      }
    } catch (_) { }
    return -1;
  }
  function rigEditorState() {
    try {
      if (typeof LM === 'undefined' || !Array.isArray(LM)) return null;
      var li = rigLayerIndex();
      if (li < 0 || !LM[li]) return null;
      var pose = null;
      if (typeof rigPoseFor === 'function') pose = rigPoseFor(cur.f, li);
      if (!pose && cur && cur.f != null && frames && frames[cur.f] && frames[cur.f].rig) pose = frames[cur.f].rig[li];
      if (!pose) pose = LM[li].rig;
      return pose ? { li: li, pose: pose } : null;
    } catch (_) { return null; }
  }
  function shapeList() {
    try {
      if (typeof frames === 'undefined' || !cur || !frames[cur.f] || !frames[cur.f].v) return [];
      var list = frames[cur.f].v[cur.l];
      if (!Array.isArray(list)) return [];
      var P = root.__PATH || {};
      var sel = null;
      if (Array.isArray(P.sels) && P.sels.length) sel = P.sels.filter(function (i) { return Number.isInteger(i) && i >= 0 && i < list.length; });
      else if (Number.isInteger(P.sel) && P.sel >= 0 && P.sel < list.length) sel = [P.sel];
      if (sel && sel.length) return sel.map(function (i) { return list[i]; }).filter(Boolean);
      return list;
    } catch (_) { return []; }
  }
  function pushShapesUndo() {
    try {
      if (typeof root.vecPush === 'function') { root.vecPush(); return; }
      if (typeof root.pushH === 'function') { root.pushH(); return; }
    } catch (_) { }
  }
  function commitPose(li, pose) {
    try {
      if (typeof root.setRigPose === 'function') root.setRigPose(cur.f, li, pose);
      if (Array.isArray(LM) && LM[li]) LM[li].rig = (typeof root.rigCopy === 'function' ? root.rigCopy(pose) : clone(pose));
      if (typeof root.save === 'function') root.save();
      if (typeof root.render === 'function') root.render();
      if (typeof root.sync1 === 'function') root.sync1();
    } catch (_) { }
  }
  function pushRigUndo(li) {
    try {
      if (typeof root.pushH === 'function') root.pushH();
      else if (typeof root.hist !== 'undefined' && typeof root.rigCopy === 'function' && Array.isArray(LM)) {
        // pushH captures current rig pose when the rig layer is active; nothing else needed.
      }
    } catch (_) { }
  }

  function refreshEditorUI() {
    var st = rigEditorState();
    var pose = st && st.pose;
    var selEl = $('reBoneSel');
    var parEl = $('reParentSel');
    var nameEl = $('reBoneName');
    var list = pose ? buildHierarchy(pose) : [];
    var names = list.map(function (e) { return e.name; });
    var current = root.__selBoneJoint && names.indexOf(root.__selBoneJoint) >= 0 ? root.__selBoneJoint : (names[0] || '');
    if (root.__selBoneJoint && !current) root.__selBoneJoint = null;
    if (selEl) {
      var prev = selEl.value;
      var chosen = root.__selBoneJoint || prev || current;
      selEl.innerHTML = list.length ? list.map(function (e) {
        var p = '&nbsp;&nbsp;'.repeat(Math.max(0, e.depth));
        return '<option value="' + escAttr(e.name) + '">' + p + (e.depth ? '&rarr; ' : '') + escHtml(e.name) + '</option>';
      }).join('') : '<option value="">(no custom bones)</option>';
      if (chosen && names.indexOf(chosen) >= 0) selEl.value = chosen;
      else if (prev && names.indexOf(prev) >= 0) selEl.value = prev;
    }
    if (parEl) {
      var curP = pose && root.__selBoneJoint && pose.bones[root.__selBoneJoint] ? (pose.bones[root.__selBoneJoint].parent || '') : '';
      var opts = ['<option value="">(root / no parent)</option>'];
      var parentNames = [];
      if (pose && isObj(pose.j)) Object.keys(pose.j).forEach(function (n) { if (parentNames.indexOf(n) < 0) parentNames.push(n); });
      names.forEach(function (n) { if (parentNames.indexOf(n) < 0) parentNames.push(n); });
      parentNames.forEach(function (n) {
        if (n === root.__selBoneJoint) return;
        if (pose && wouldCreateCycle(pose, root.__selBoneJoint || '', n)) return;
        opts.push('<option value="' + escAttr(n) + '">' + escHtml(n) + (pose && pose.bones && pose.bones[n] ? ' (bone)' : '') + '</option>');
      });
      parEl.innerHTML = opts.join('');
      if (curP && names.indexOf(curP) >= 0) parEl.value = curP; else parEl.value = '';
    }
    if (nameEl) nameEl.value = root.__selBoneJoint || '';
    var info = $('reBoneInfo');
    if (info) {
      if (pose && root.__selBoneJoint && pose.bones[root.__selBoneJoint]) {
        var meta = pose.bones[root.__selBoneJoint];
        info.textContent = root.__selBoneJoint + ' | parent: ' + (meta.parent || '(none)') + ' | rot ' + num(meta.minRot, -180) + '..' + num(meta.maxRot, 180) + ' | radius ' + num(meta.radius, 60);
      } else if (pose) info.textContent = 'No custom bone selected. Add joints with the Bone tool (Add joint).';
      else info.textContent = 'Add or select a rig/bone layer to edit hierarchy.';
    }
    var stats = weightStats(shapeList(), root.__selBoneJoint || '');
    var stEl = $('reWeightStats');
    if (stEl) {
      if (!root.__selBoneJoint) stEl.textContent = 'Weights: select a bone and vector layer.';
      else stEl.textContent = 'Weights (' + root.__selBoneJoint + '): ' + stats.weighted + '/' + stats.points + ' pts, avg ' + Math.round(stats.avg * 100) + '%, max ' + Math.round(stats.max * 100) + '%' + (stats.maxBones ? ', ' + stats.maxBones + ' bones max' : '');
    }
    var show = $('reShowWeights');
    if (show && root.__boneWeightOverlay !== undefined) show.checked = !!root.__boneWeightOverlay;
  }
  function escHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function escAttr(s) { return escHtml(s); }

  function selectedBoneFromUI(name) {
    root.__selBoneJoint = name || null;
    if (typeof root.__refreshBoneUI === 'function') root.__refreshBoneUI();
    refreshEditorUI();
    if (typeof root.render === 'function') root.render();
  }

  function applyPoseToBindPose(li, fn) {
    try {
      if (!Array.isArray(LM) || !LM[li] || !isObj(LM[li].bindPose)) return;
      fn(LM[li].bindPose);
    } catch (_) { }
  }

  function editHierarchy(action) {
    var st = rigEditorState();
    if (!st) { status('Select a rig/bone layer first', true); return false; }
    var li = st.li, pose = st.pose;
    var name = root.__selBoneJoint || (function () { var h = buildHierarchy(pose); return h[0] && h[0].name; })();
    if (!name || !pose.bones || !pose.bones[name]) { status('Select a custom bone first', true); return false; }
    if (action === 'rename') {
      var newName = String(domVal('reBoneName', '') || '').trim();
      if (!newName) { status('Enter a new bone name', true); return false; }
      if (newName === name) { status('Bone name unchanged'); return false; }
      pushRigUndo(li);
      var res = renameBone(pose, name, newName);
      if (!res.ok) { status(res.error, true); return false; }
      applyPoseToBindPose(li, function (bp) { renameBone(bp, name, newName); });
      renameBoneWeightsInFrames(typeof frames !== 'undefined' ? frames : [], name, newName);
      root.__selBoneJoint = newName;
      commitPose(li, pose);
      if (typeof root.__refreshBoneUI === 'function') root.__refreshBoneUI();
      refreshEditorUI();
      status('Renamed bone ' + name + ' -> ' + newName);
      return true;
    }
    if (action === 'reparent') {
      var parent = domVal('reParentSel', '') || null;
      pushRigUndo(li);
      var rp = setBoneParent(pose, name, parent);
      if (!rp.ok) { status(rp.error, true); return false; }
      applyPoseToBindPose(li, function (bp) { if (isObj(bp.bones) && bp.bones[name]) setBoneParent(bp, name, parent); });
      commitPose(li, pose);
      refreshEditorUI();
      status('Parent of ' + name + ' set to ' + (parent || '(none)'));
      return true;
    }
    if (action === 'validate') {
      var v = validateHierarchy(pose);
      var iss = v.issues.length ? v.issues.map(function (x) { return x.type + (x.bone ? ':' + x.bone : ''); }).join(', ') : 'OK';
      status('Rig validation: ' + (v.ok ? 'OK - ' + listBones(pose).length + ' custom bones' : iss), !v.ok);
      return v.ok;
    }
    if (action === 'duplicate') {
      pushRigUndo(li);
      var base = name + '_copy';
      var nn = base, n = 1;
      while (pose.bones[nn] || (pose.j && pose.j[nn])) { n++; nn = base + n; }
      var srcJ = pose.j[name] || { x: 0, y: 0 };
      if (!isObj(pose.j)) pose.j = {};
      pose.j[nn] = { x: num(srcJ.x, 0) + 24, y: num(srcJ.y, 0) + 24 };
      pose.bones[nn] = clone(pose.bones[name] || {});
      pose.bones[nn].parent = name;
      var dl = boneLength(pose, nn, name);
      if (dl != null) pose.bones[nn].len = Math.max(1, round6(dl));
      root.__selBoneJoint = nn;
      commitPose(li, pose);
      if (typeof root.__refreshBoneUI === 'function') root.__refreshBoneUI();
      refreshEditorUI();
      status('Duplicated bone ' + name + ' -> ' + nn);
      return true;
    }
    if (action === 'delete') {
      pushRigUndo(li);
      var del = deleteBoneSubtree(pose, name);
      if (!del.ok) { status(del.error, true); return false; }
      applyPoseToBindPose(li, function (bp) { deleteBoneSubtree(bp, name); });
      try {
        if (Array.isArray(frames)) frames.forEach(function (f) {
          if (!f || !isObj(f.v)) return;
          Object.keys(f.v).forEach(function (k) {
            if (Array.isArray(f.v[k])) deleteBoneWeightsFromShapes(f.v[k], del.removed);
          });
        });
      } catch (_) { }
      root.__selBoneJoint = null;
      commitPose(li, pose);
      if (typeof root.__refreshBoneUI === 'function') root.__refreshBoneUI();
      refreshEditorUI();
      status('Deleted bone' + (del.removed.length > 1 ? 's' : '') + ': ' + del.removed.join(', '));
      return true;
    }
    return false;
  }

  function weightAction(action) {
    var shapes = shapeList();
    if (!shapes.length) { status('No vector shapes on the active layer/frame', true); return false; }
    var bone = root.__selBoneJoint;
    if (!bone) { status('Select a custom bone first', true); return false; }
    pushShapesUndo();
    var changed = 0;
    if (action === 'smooth') changed = smoothWeights(shapes, bone, num(domVal('reSmoothIters', 2), 2), num(domVal('reSmoothStrength', 0.5), 0.5));
    else if (action === 'limit') changed = limitInfluences(shapes, Math.max(1, Math.round(num(domVal('reMaxInfluences', 4), 4))));
    else if (action === 'normalize') changed = normalizeWeights(shapes);
    else if (action === 'auto') {
      var st = rigEditorState();
      if (!st || !st.pose) { status('No rig/bone layer found', true); return false; }
      var res = autoWeights(st.pose, shapes, { radiusScale: num(domVal('reAutoScale', 1), 1) });
      changed = res.ok ? res.shapes : 0;
    } else if (action === 'clear') {
      shapes.forEach(function (sh) { if (sh && isObj(sh.boneWeights)) delete sh.boneWeights[bone]; changed++; });
    }
    try {
      if (typeof root.save === 'function') root.save();
      if (typeof root.render === 'function') root.render();
      if (typeof root.sync1 === 'function') root.sync1();
    } catch (_) { }
    refreshEditorUI();
    status('Weight ' + action + ': ' + changed + ' change' + (changed === 1 ? '' : 's'));
    return true;
  }

  function buildPanel() {
    var host = $('phase-rig') || $('side');
    if (!host || $('rigEditorCard')) return;
    var d = document.createElement('details');
    d.className = 'card';
    d.id = 'rigEditorCard';
    d.dataset.card = 'rigEditor';
    d.open = true;
    d.innerHTML =
      '<summary>Bone Rig Editor</summary>' +
      '<div class="rigRow"><label style="flex:1">Bone<select id="reBoneSel" style="width:100%"></select></label></div>' +
      '<div id="reBoneInfo" style="font-size:11px;color:var(--muted);margin:2px 0 4px"></div>' +
      '<div class="rigRow"><label style="flex:1">Name<input id="reBoneName" type="text" style="width:100%" placeholder="bone name"/></label><button id="reRename" title="Rename selected bone and remap weights/poles" type="button">Rename</button></div>' +
      '<div class="rigRow"><label style="flex:1">Parent<select id="reParentSel" style="width:100%"></select></label><button id="reReparent" title="Reparent selected bone (cycles rejected)" type="button">Set parent</button></div>' +
      '<div class="rigRow"><button id="reValidate" title="Check custom-bone parent links for cycles or missing joints" type="button">Validate rig</button><button id="reDup" title="Duplicate selected bone as a child" type="button">Dup bone</button><button id="reDelete" title="Delete selected bone and its children" type="button">Del bone</button></div>' +
      '<div id="reStatus" role="status" style="font-size:11px;min-height:14px;margin:2px 0 4px;color:#9fd3ff;word-break:break-word"></div>' +
      '<div style="font-size:11px;font-weight:600;margin:4px 0 2px">Weight map editor (vector shapes)</div>' +
      '<div class="rigRow"><label>Falloff<select id="reFalloff"><option value="smooth">Smooth</option><option value="soft">Soft</option><option value="linear">Linear</option><option value="sharp">Sharp</option><option value="constant">Constant</option></select></label><label>Mode<select id="reWeightMode"><option value="replace">Replace</option><option value="add">Add</option><option value="subtract">Subtract</option><option value="max">Max</option></select></label><label>Radius<input id="reWeightRadius" type="number" min="2" max="600" step="2" value="60" style="width:56px"/></label></div>' +
      '<div class="rigRow"><label style="flex:1 1 110px">Display radius scale<input id="reWeightScale" type="number" min="0.05" max="5" step="0.05" value="1" style="width:58px"/></label><label style="gap:4px"><input id="reShowWeights" type="checkbox"/>Show weights</label></div>' +
      '<div class="rigRow"><button id="reWeightSmooth" title="Smooth selected-bone weights along point order" type="button">Smooth</button><button id="reWeightLimit" title="Keep strongest influences per point and normalize" type="button">Limit 4</button><button id="reWeightNormalize" title="Normalize selected shapes to sum 1 per point" type="button">Normalize</button><button id="reWeightAuto" title="Distance-based auto weights for all custom bones" type="button">Auto</button><button id="reWeightClear" title="Remove selected bone weight map from shapes" type="button">Clear bone</button></div>' +
      '<div class="rigRow"><label>Influences<input id="reMaxInfluences" type="number" min="1" max="12" step="1" value="4" style="width:48px"/></label><label>Smooth iters<input id="reSmoothIters" type="number" min="1" max="20" step="1" value="2" style="width:48px"/></label><label>Smooth amt<input id="reSmoothStrength" type="number" min="0" max="1" step="0.05" value="0.5" style="width:54px"/></label><label>Auto scale<input id="reAutoScale" type="number" min="0.05" max="5" step="0.05" value="1" style="width:54px"/></label></div>' +
      '<div id="reWeightStats" style="font-size:11px;color:var(--muted);margin-top:2px"></div>';
    host.appendChild(d);
    var sel = $('reBoneSel');
    if (sel) sel.addEventListener('change', function () { selectedBoneFromUI(sel.value || null); });
    function bind(id, fn) { var el = $(id); if (el) el.addEventListener('click', fn); }
    bind('reRename', function () { editHierarchy('rename'); });
    bind('reReparent', function () { editHierarchy('reparent'); });
    bind('reValidate', function () { editHierarchy('validate'); });
    bind('reDup', function () { editHierarchy('duplicate'); });
    bind('reDelete', function () { editHierarchy('delete'); });
    bind('reWeightSmooth', function () { weightAction('smooth'); });
    bind('reWeightLimit', function () { weightAction('limit'); });
    bind('reWeightNormalize', function () { weightAction('normalize'); });
    bind('reWeightAuto', function () { weightAction('auto'); });
    bind('reWeightClear', function () { weightAction('clear'); });
    var show = $('reShowWeights');
    if (show) show.addEventListener('change', function () {
      root.__boneWeightOverlay = !!show.checked;
      try { if (typeof root.render === 'function') root.render(); } catch (_) { }
      refreshEditorUI();
    });
  }

  // Pointer weight paint uses these options (04-input-history-tools.js calls paintWeights).
  root.__rigWeightPaintOpts = function () {
    return {
      mode: domVal('reWeightMode', 'replace') || 'replace',
      falloff: domVal('reFalloff', 'smooth') || 'smooth',
      radius: Math.max(2, num(domVal('reWeightRadius', 60), 60) * num(domVal('reWeightScale', 1), 1))
    };
  };
  root.__drawBoneWeightOverlay = function (ctx) {
    if (!root.__boneWeightOverlay || !ctx) return 0;
    try {
      if (typeof playing !== 'undefined' && playing) return 0;
      if (typeof busy !== 'undefined' && busy) return 0;
      var bone = root.__selBoneJoint;
      if (!bone) return 0;
      var shapes = shapeList();
      if (!shapes.length) return 0;
      return drawWeightOverlay(ctx, shapes, bone, { radius: 5, labels: false });
    } catch (_) { return 0; }
  };
  root.__refreshRigEditor = refreshEditorUI;
  root.__rigEditorWeightAction = weightAction;
  root.__rigEditorEditHierarchy = editHierarchy;

  function initUI() {
    if (typeof LM === 'undefined') return;
    buildPanel();
    refreshEditorUI();
    // Keep the hierarchy panel in sync when the user selects joints on canvas or changes layers/frames.
    var oldRefresh = root.__refreshBoneUI;
    if (typeof oldRefresh === 'function' && !oldRefresh.__rigEditorWrapped) {
      var wrapped = function () {
        var r = oldRefresh.apply(this, arguments);
        try { refreshEditorUI(); } catch (_) { }
        return r;
      };
      wrapped.__rigEditorWrapped = true;
      root.__refreshBoneUI = wrapped;
    }
    if (document.addEventListener) {
      document.addEventListener('click', function () { setTimeout(function () { try { refreshEditorUI(); } catch (_) { } }, 0); }, true);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI);
  else initUI();
  root.addEventListener('load', function () { setTimeout(function () { try { initUI(); refreshEditorUI(); } catch (_) { } }, 0); });
})(typeof globalThis !== 'undefined' ? globalThis : this);
