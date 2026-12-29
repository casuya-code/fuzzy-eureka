/* Queue 39 pass 2: transform / onion ergonomics.
   - Layer align + distribute for the selected layer set (Ctrl/Shift-click layers)
     or the active layer, with Canvas / Selection alignment reference.
   - On-canvas selection transform box (8 corner/edge handles + rotate handle) and a
     draggable pivot crosshair for Move/Rotate/Scale tools.
   - All edits are undoable through a dedicated `ergo` history command that restores
     canvas transforms, vectors, rig poses, text anchors and timeline keys together.
   The module is intentionally defensive: it only intercepts pointer events when a
   handle is actually hit, leaving existing drawing / transform tools untouched. */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const I = [1, 0, 0, 1, 0, 0];
  const HANDLE_R = 11;
  const _ui = { drag: null };

  function notify(msg){ try{ if(typeof flash === 'function') flash(msg); }catch(_){ } }
  function isRigLayer(li){
    try{
      if(typeof isRig === 'function') return !!isRig(li);
      const m = LM[li];
      return !!(m && (m.type === 'rig' || m.type === 'bone'));
    }catch(_){ return false; }
  }
  function clone(o){ try{ return JSON.parse(JSON.stringify(o)); }catch(_){ return o; } }
  function mul(a, b){
    return [
      a[0]*b[0] + a[2]*b[1], a[1]*b[0] + a[3]*b[1],
      a[0]*b[2] + a[2]*b[3], a[1]*b[2] + a[3]*b[3],
      a[0]*b[4] + a[2]*b[5] + a[4], a[1]*b[4] + a[3]*b[5] + a[5]
    ];
  }
  function about(p, M){
    return mul(mul([1,0,0,1,p.x,p.y], M), [1,0,0,1,-p.x,-p.y]);
  }
  function rotM(a){ const c=Math.cos(a), s=Math.sin(a); return [c,s,-s,c,0,0]; }
  function applyMat(M, x, y){ return [M[0]*x + M[2]*y + M[4], M[1]*x + M[3]*y + M[5]]; }
  function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

  function union(a, b){
    if(!a) return b ? {minX:b.minX, minY:b.minY, maxX:b.maxX, maxY:b.maxY} : null;
    if(!b) return a;
    return { minX:Math.min(a.minX,b.minX), minY:Math.min(a.minY,b.minY), maxX:Math.max(a.maxX,b.maxX), maxY:Math.max(a.maxY,b.maxY) };
  }
  function transformBox(b, M){
    if(!b) return null;
    const pts = [[b.minX,b.minY],[b.maxX,b.minY],[b.maxX,b.maxY],[b.minX,b.maxY]].map(p => applyMat(M, p[0], p[1]));
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    pts.forEach(p => { if(p[0]<minX)minX=p[0]; if(p[1]<minY)minY=p[1]; if(p[0]>maxX)maxX=p[0]; if(p[1]>maxY)maxY=p[1]; });
    return {minX,minY,maxX,maxY};
  }

  function layerMat(li, fi){
    try{
      if(typeof window.__currentLayerMatrix === 'function'){
        const m = window.__currentLayerMatrix(li, fi);
        if(Array.isArray(m)) return m.slice();
      }
    }catch(_){ }
    const q = frames[fi] && frames[fi].c && frames[fi].c[li];
    return (q && Array.isArray(q._t)) ? q._t.slice() : I.slice();
  }
  function usesTimeline(li){
    const m = LM[li];
    if(!m || m.type === 'rig' || m.type === 'bone') return false;
    try{
      return typeof window.__currentLayerMatrix === 'function'
        && typeof window.__setLayerMatrixKey === 'function'
        && !!((window.__autoKeyOn && window.__autoKeyOn()) || (window.__layerHasTimeline && window.__layerHasTimeline(li)));
    }catch(_){ return false; }
  }

  function canvasAlphaBounds(q){
    if(!q || !q.width || !q.height) return null;
    let data;
    try{ data = q.getContext('2d').getImageData(0, 0, q.width, q.height).data; }catch(_){ return null; }
    const w = q.width, h = q.height;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for(let y = 0; y < h; y++){
      let off = y * w * 4 + 3;
      for(let x = 0; x < w; x++, off += 4){
        if(data[off] !== 0){
          if(x < minX) minX = x;
          if(x > maxX) maxX = x;
          if(y < minY) minY = y;
          if(y > maxY) maxY = y;
        }
      }
    }
    if(maxX < 0) return null;
    return { minX, minY, maxX:maxX + 1, maxY:maxY + 1 };
  }
  function vectorBounds(list){
    if(!Array.isArray(list) || !list.length) return null;
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity, found=false;
    for(const sh of list){
      const pts = sh && sh.p;
      if(!Array.isArray(pts)) continue;
      const pad = Math.max(3, (+(sh.w) || 6) / 2);
      for(const pt of pts){
        if(!pt || !isFinite(+pt[0]) || !isFinite(+pt[1])) continue;
        const x = +pt[0], y = +pt[1];
        found = true;
        if(x-pad < minX) minX = x-pad;
        if(y-pad < minY) minY = y-pad;
        if(x+pad > maxX) maxX = x+pad;
        if(y+pad > maxY) maxY = y+pad;
      }
    }
    return found ? {minX,minY,maxX,maxY} : null;
  }
  function rigBounds(li, f){
    const m = LM[li] || {};
    let pose = null;
    try{ if(typeof rigPoseFor === 'function') pose = rigPoseFor(f, li); }catch(_){ }
    if(!pose) pose = m.rig;
    if(!pose || !pose.j) return null;
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity, found=false;
    const pad = Math.max(12, (+(pose.scale) || 1) * 18);
    for(const k in pose.j){
      const p = pose.j[k];
      if(!p || !isFinite(+p.x) || !isFinite(+p.y)) continue;
      const x = +p.x, y = +p.y;
      found = true;
      if(x-pad < minX) minX = x-pad;
      if(y-pad < minY) minY = y-pad;
      if(x+pad > maxX) maxX = x+pad;
      if(y+pad > maxY) maxY = y+pad;
    }
    return found ? {minX,minY,maxX,maxY} : null;
  }
  function textBounds(t){
    const fs = Math.max(4, +(t.size) || 48);
    const lines = String(t.text == null ? '' : t.text).split('\n');
    const maxLen = Math.max(1, ...lines.map(s => s.length));
    const spacing = +(t.spacing) || 0;
    const w = maxLen * (fs * 0.6 + spacing);
    const lh = Math.max(0.6, Math.min(3, +(t.lineHeight) || 1.2));
    const h = Math.max(1, lines.length) * fs * lh;
    const ax = +(t.x) || 0, ay = +(t.y) || 0;
    const al = t.align || 'left';
    const x0 = al === 'center' ? ax - w / 2 : (al === 'right' ? ax - w : ax);
    const y0 = ay - fs * 0.8;
    return { minX:x0, minY:y0, maxX:x0 + w, maxY:y0 + h };
  }

  function layerBounds(li, opts){
    const f = cur.f, fr = frames[f], m = LM[li];
    if(!m || !fr) return null;
    const includeText = !opts || opts.includeText !== false;
    let b = null;
    if(!(m.type === 'rig' || m.type === 'bone')){
      const q = fr.c && fr.c[li];
      if(q){
        const cb = canvasAlphaBounds(q);
        if(cb) b = union(b, transformBox(cb, layerMat(li, f)));
      }
    }
    if(fr.v && fr.v[li] && fr.v[li].length) b = union(b, transformBox(vectorBounds(fr.v[li]), layerMat(li, f)));
    if(m.type === 'rig' || m.type === 'bone') b = union(b, rigBounds(li, f));
    if(includeText && Array.isArray(fr.txt)){
      for(const t of fr.txt){ if(t && t.layer === li) b = union(b, textBounds(t)); }
    }
    return b;
  }

  function targetLayerIdxs(){
    const picked = [];
    try{ (window.__layerSel || new Set()).forEach(i => picked.push(+i)); }catch(_){ }
    const raw = picked.length ? picked : [cur.l];
    const out = [], seen = Object.create(null);
    for(const li of raw){
      if(!Number.isInteger(li) || seen[li]) continue;
      seen[li] = true;
      const m = LM[li];
      if(!m || m.type === 'folder') continue;
      if(typeof window.__isLayerLocked === 'function' && window.__isLayerLocked(li)) continue;
      out.push(li);
    }
    return out;
  }

  function captureErgo(ids){
    const f = cur.f, fr = frames[f];
    const t = {}, rig = {}, lmRig = {};
    ids.forEach(li => {
      const q = fr && fr.c && fr.c[li];
      t[li] = (q && Array.isArray(q._t)) ? q._t.slice() : null;
      let pose = null;
      try{ if(typeof rigPoseFor === 'function') pose = rigPoseFor(f, li); }catch(_){ }
      rig[li] = pose ? clone(pose) : null;
      lmRig[li] = (LM[li] && LM[li].rig) ? clone(LM[li].rig) : null;
    });
    return {
      f,
      t, rig, lmRig,
      vec: (fr && fr.v) ? JSON.stringify(fr.v) : null,
      txt: (fr && Array.isArray(fr.txt)) ? JSON.stringify(fr.txt) : null,
      timeline: (typeof window.__captureTimeline === 'function') ? window.__captureTimeline() : null
    };
  }

  function restoreErgo(s){
    if(!s) return;
    const f = s.f, fr = frames[f];
    if(!fr) return;
    if(s.timeline && typeof window.__restoreTimelineSnap === 'function'){
      try{
        window.__restoreTimelineSnap(s.timeline);
        if(typeof window.__commitTimelineScene === 'function') window.__commitTimelineScene();
      }catch(_){ }
    }
    if(s.vec != null) fr.v = JSON.parse(s.vec);
    if(s.txt != null) fr.txt = JSON.parse(s.txt);
    Object.keys(s.t || {}).forEach(k => {
      const li = +k, q = fr.c && fr.c[li];
      if(!q) return;
      const t = s.t[k];
      if(t) q._t = t.slice(); else delete q._t;
    });
    Object.keys(s.rig || {}).forEach(k => {
      const li = +k, pose = s.rig[k];
      if(pose){
        if(!fr.rig) fr.rig = {};
        fr.rig[li] = clone(pose);
        try{ if(typeof setRigPose === 'function') setRigPose(f, li, clone(pose)); }catch(_){ }
      } else if(fr.rig){ delete fr.rig[li]; }
    });
    Object.keys(s.lmRig || {}).forEach(k => {
      const li = +k;
      if(!LM[li]) return;
      if(s.lmRig[k]) LM[li].rig = clone(s.lmRig[k]); else delete LM[li].rig;
    });
  }

  /* Apply a scene-space matrix D to one layer's current content. When `base` is
     supplied (during an interactive handle drag) the transform is recomputed from
     the drag-start snapshot instead of accumulating. Text anchors are shifted by
     align moves, but skipped during handle drags (handles target raster/vector/rig). */
  function transformLayer(li, D, base){
    const m = LM[li], fr = frames[cur.f];
    if(!m || !fr) return false;
    let changed = false;
    const rigLayer = (m.type === 'rig' || m.type === 'bone');
    if(!rigLayer){
      const q = fr.c && fr.c[li];
      if(q){
        const B = (base && base.matrix) ? base.matrix : layerMat(li, cur.f);
        const M = mul(D, B);
        if(usesTimeline(li)){
          const key = window.__setLayerMatrixKey(cur.f, li, M);
          if(key !== undefined) changed = true;
        } else {
          if(typeof setM === 'function') setM(q, M); else q._t = M;
          changed = true;
        }
      }
    }
    // Vector strokes render through the layer matrix (shapeVecDrawLayer), so the
    // matrix change above already moves them; mutating points too would double-apply.
    if(rigLayer){
      let pose = null;
      if(base && base.rig) pose = JSON.parse(base.rig);
      else {
        try{ pose = clone((typeof rigPoseFor === 'function' && rigPoseFor(cur.f, li)) || m.rig); }catch(_){ pose = m.rig ? clone(m.rig) : null; }
      }
      if(pose && pose.j){
        for(const k in pose.j){
          const p = pose.j[k];
          if(!p) continue;
          const nx = D[0]*(+p.x || 0) + D[2]*(+p.y || 0) + D[4];
          const ny = D[1]*(+p.x || 0) + D[3]*(+p.y || 0) + D[5];
          p.x = nx; p.y = ny;
        }
        if(!fr.rig) fr.rig = {};
        fr.rig[li] = clone(pose);
        try{ if(typeof setRigPose === 'function') setRigPose(cur.f, li, clone(pose)); }catch(_){ }
        m.rig = clone(pose);
        changed = true;
      }
    }
    if(Array.isArray(fr.txt) && !(base && base.skipText)){
      const det = D[0]*D[3] - D[1]*D[2];
      const sc = (det > 0) ? Math.sqrt(det) : 1;
      for(const t of fr.txt){
        if(!t || t.layer !== li) continue;
        const x = D[0]*(+t.x || 0) + D[2]*(+t.y || 0) + D[4];
        const y = D[1]*(+t.x || 0) + D[3]*(+t.y || 0) + D[5];
        t.x = x; t.y = y;
        if(base && base.scaleText && Math.abs(sc - 1) > 0.001) t.size = Math.max(4, (+t.size || 48) * sc);
        changed = true;
      }
    }
    return changed;
  }

  function pushErgo(before, after, label){
    if(!before || !after) return false;
    if(JSON.stringify(before) === JSON.stringify(after)) return false;
    hist.push({ f:cur.f, l:cur.l, cmd:'ergo', label:label || 'Transform edit', before, after });
    if(hist.length > 30) hist.shift();
    redo = [];
    return true;
  }

  // Chain into the existing undo/redo upgrade hooks without disturbing earlier commands.
  const prevUndo = window.__upgradeUndo;
  const prevRedo = window.__upgradeRedo;
  window.__upgradeUndo = function(h){
    if(h && h.cmd === 'ergo'){
      restoreErgo(h.before);
      redo.push(h);
      return true;
    }
    if(h && h.cmd === 'ergoPivot'){
      if(LM[h.l] && h.before){ LM[h.l].px = h.before.px; LM[h.l].py = h.before.py; }
      redo.push(h);
      return true;
    }
    return prevUndo ? prevUndo(h) : false;
  };
  window.__upgradeRedo = function(h){
    if(h && h.cmd === 'ergo'){
      restoreErgo(h.after);
      hist.push(h);
      return true;
    }
    if(h && h.cmd === 'ergoPivot'){
      if(LM[h.l] && h.after){ LM[h.l].px = h.after.px; LM[h.l].py = h.after.py; }
      hist.push(h);
      return true;
    }
    return prevRedo ? prevRedo(h) : false;
  };

  function syncPivotInputs(){
    const m = LM[cur.l] || {};
    const px = $('apx'), py = $('apy');
    if(px && document.activeElement !== px) px.value = String(m.px == null ? 0.5 : m.px);
    if(py && document.activeElement !== py) py.value = String(m.py == null ? 0.5 : m.py);
  }
  function pivotPoint(li){
    const m = LM[li] || {};
    return { x: clamp(m.px == null ? 0.5 : +m.px, 0, 1) * W, y: clamp(m.py == null ? 0.5 : +m.py, 0, 1) * H };
  }

  function geometryFor(li){
    const b = layerBounds(li, { includeText:true });
    if(!b) return null;
    const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
    const p = pivotPoint(li);
    const pts = {
      nw:[b.minX, b.minY], n:[cx, b.minY], ne:[b.maxX, b.minY],
      e:[b.maxX, cy], se:[b.maxX, b.maxY], s:[cx, b.maxY],
      sw:[b.minX, b.maxY], w:[b.minX, cy]
    };
    return { li, b, cx, cy, pivot:p, pts, rot:{ x:cx, y:b.minY - 26 } };
  }

  function eventPoint(ev){
    const r = cv.getBoundingClientRect();
    return { x:(ev.clientX - r.left) * W / Math.max(1, r.width), y:(ev.clientY - r.top) * H / Math.max(1, r.height) };
  }

  function drawOverlay(c){
    if(typeof playing !== 'undefined' && playing) return;
    if(typeof busy !== 'undefined' && busy) return;
    if(tool !== 'move' && tool !== 'rot' && tool !== 'scl') return;
    const m = LM[cur.l];
    if(!m || m.type === 'folder' || !m.v) return;
    const g = geometryFor(cur.l);
    if(g){
      c.save();
      c.strokeStyle = 'rgba(125,249,255,.95)';
      c.lineWidth = 1.5;
      c.setLineDash([6, 4]);
      c.strokeRect(g.b.minX, g.b.minY, g.b.maxX - g.b.minX, g.b.maxY - g.b.minY);
      c.setLineDash([]);
      // rotation stem + handle
      c.beginPath(); c.moveTo(g.cx, g.b.minY); c.lineTo(g.rot.x, g.rot.y); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(g.rot.x, g.rot.y, 5, 0, Math.PI * 2); c.fill(); c.stroke();
      // 8 resize handles
      for(const k in g.pts){
        const p = g.pts[k], hs = 7;
        c.fillStyle = (k.length === 1) ? '#ffd166' : '#ffffff';
        c.fillRect(p[0] - hs / 2, p[1] - hs / 2, hs, hs);
        c.strokeRect(p[0] - hs / 2, p[1] - hs / 2, hs, hs);
      }
      c.restore();
    }
    if(!(m.type === 'rig' || m.type === 'bone')){
      const p = pivotPoint(cur.l);
      c.save();
      c.strokeStyle = '#ffb703'; c.fillStyle = '#fff';
      c.lineWidth = 2;
      c.beginPath(); c.arc(p.x, p.y, 7, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath();
      c.moveTo(p.x - 12, p.y); c.lineTo(p.x + 12, p.y);
      c.moveTo(p.x, p.y - 12); c.lineTo(p.x, p.y + 12);
      c.stroke();
      c.restore();
    }
  }
  window.__ergoDrawOverlay = drawOverlay;

  function finishDrag(commit){
    const d = _ui.drag;
    _ui.drag = null;
    if(!d) return;
    if(commit){
      if(d.type === 'pivot'){
        const after = { px:LM[d.li].px, py:LM[d.li].py };
        if(!d.before || Math.abs(after.px - d.before.px) > 1e-6 || Math.abs(after.py - d.before.py) > 1e-6){
          hist.push({ f:cur.f, l:d.li, cmd:'ergoPivot', label:'Move pivot', before:d.before, after });
          if(hist.length > 30) hist.shift();
          redo = [];
          try{ if(typeof save === 'function') save(); }catch(_){ }
        }
        syncPivotInputs();
        if(typeof render === 'function') render();
      } else if(d.type === 'transform'){
        if(d.moved){
          if(d.timelineUsed && typeof window.__commitTimelineScene === 'function'){
            try{ window.__commitTimelineScene(); }catch(_){ }
          }
          const after = captureErgo([d.li]);
          pushErgo(d.before, after, d.label || 'Transform layer');
          try{ if(typeof save === 'function') save(); }catch(_){ }
          if(typeof sync === 'function') sync();
          else if(typeof render === 'function') render();
        }
      }
    } else if(d.type === 'transform'){
      restoreErgo(d.before);
      if(typeof render === 'function') render();
    } else if(d.type === 'pivot'){
      if(LM[d.li] && d.before){ LM[d.li].px = d.before.px; LM[d.li].py = d.before.py; }
      syncPivotInputs();
      if(typeof render === 'function') render();
    }
  }

  function onMove(ev){
    const d = _ui.drag;
    if(!d) return;
    try{ ev.stopPropagation(); }catch(_){ }
    const p = eventPoint(ev);
    if(d.type === 'pivot'){
      const nx = clamp(p.x / W, 0, 1), ny = clamp(p.y / H, 0, 1);
      // Gentle snapping to common anchor points while dragging near them.
      const targets = [0, 0.25, 0.5, 0.75, 1];
      if(!ev.shiftKey){
        for(const t of targets){
          if(Math.abs(nx - t) * W <= 7) { LM[d.li].px = t; break; }
          if(t === 1){ LM[d.li].px = nx; }
        }
        if(!targets.some(t => Math.abs(nx - t) * W <= 7)) LM[d.li].px = nx;
        if(!targets.some(t => Math.abs(ny - t) * H <= 7)) LM[d.li].py = ny; else {
          for(const t of targets){ if(Math.abs(ny - t) * H <= 7){ LM[d.li].py = t; break; } }
        }
      } else {
        LM[d.li].px = nx; LM[d.li].py = ny;
      }
      syncPivotInputs();
      if(typeof render === 'function') render();
      return;
    }
    if(d.type === 'transform'){
      const P = d.pivot, a = d.start, b = d.curHandlePos;
      let D = I.slice();
      if(d.handle === 'rot'){
        let ang = Math.atan2(p.y - P.y, p.x - P.x) - Math.atan2(a.y - P.y, a.x - P.x);
        if(ev.shiftKey) ang = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
        D = about(P, rotM(ang));
      } else if(d.handle.length === 2){
        const r0 = Math.max(1e-4, Math.hypot(a.x - P.x, a.y - P.y));
        const r1 = Math.max(1e-4, Math.hypot(p.x - P.x, p.y - P.y));
        const k = clamp(r1 / r0, 0.05, 20);
        D = about(P, [k, 0, 0, k, 0, 0]);
      } else {
        let sx = 1, sy = 1;
        if(d.handle === 'e' || d.handle === 'w'){
          const den = (a.x - P.x);
          sx = Math.abs(den) < 1e-4 ? 1 : (p.x - P.x) / den;
          if(Math.abs(sx) < 0.05) sx = sx < 0 ? -0.05 : 0.05;
        } else if(d.handle === 'n' || d.handle === 's'){
          const den = (a.y - P.y);
          sy = Math.abs(den) < 1e-4 ? 1 : (p.y - P.y) / den;
          if(Math.abs(sy) < 0.05) sy = sy < 0 ? -0.05 : 0.05;
        }
        D = about(P, [sx, 0, 0, sy, 0, 0]);
      }
      transformLayer(d.li, D, { matrix:d.matrix, vec:d.vecBase, rig:d.rigBase, scaleText:true });
      d.moved = true;
      try{ ev.stopPropagation(); }catch(_){ }
      if(typeof render === 'function') render();
    }
  }
  function onUp(ev){
    if(!_ui.drag) return;
    try{ ev.preventDefault(); }catch(_){ }
    try{ ev.stopPropagation(); }catch(_){ }
    finishDrag(true);
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onCancel, true);
  }
  function onCancel(ev){
    if(!_ui.drag) return;
    try{ ev.stopPropagation(); }catch(_){ }
    finishDrag(false);
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onCancel, true);
  }

  function beginPointer(ev){
    if(ev.button !== 0 && ev.pointerType === 'mouse') return;
    if(tool !== 'move' && tool !== 'rot' && tool !== 'scl') return;
    if(typeof playing !== 'undefined' && playing) return;
    if(typeof busy !== 'undefined' && busy) return;
    if(window.__procBlock && window.__procBlock()) return;
    const m = LM[cur.l];
    if(!m || m.type === 'folder' || !m.v) return;
    const p = eventPoint(ev);
    const g = geometryFor(cur.l);
    let handle = null;
    if(g){
      if(Math.hypot(p.x - g.rot.x, p.y - g.rot.y) <= HANDLE_R + 2) handle = 'rot';
      else {
        for(const k in g.pts){
          if(Math.hypot(p.x - g.pts[k][0], p.y - g.pts[k][1]) <= HANDLE_R){ handle = k; break; }
        }
      }
    }
    const pivotHit = !isRigLayer(cur.l) && (() => { const pp = pivotPoint(cur.l); return Math.hypot(p.x - pp.x, p.y - pp.y) <= HANDLE_R + 3; })();
    if(!handle && !(pivotHit && ev.altKey)) {
      if(!pivotHit) return;
      // Pivot hit without Alt: only take it if no transform handle is under the pointer.
      handle = null;
    }
    if(handle || pivotHit){
      ev.preventDefault();
      try{ ev.stopImmediatePropagation(); }catch(_){ }
      try{ ev.stopPropagation(); }catch(_){ }
      if(!handle && pivotHit){
        const before = { px:m.px == null ? 0.5 : +m.px, py:m.py == null ? 0.5 : +m.py };
        _ui.drag = { type:'pivot', li:cur.l, before };
        window.addEventListener('pointermove', onMove, true);
        window.addEventListener('pointerup', onUp, true);
        window.addEventListener('pointercancel', onCancel, true);
        return;
      }
      const fr = frames[cur.f];
      const vec = fr.v && fr.v[cur.l] ? JSON.stringify(fr.v[cur.l]) : null;
      let rig = null;
      if(isRigLayer(cur.l)){
        try{ rig = JSON.stringify(clone(rigPoseFor(cur.f, cur.l) || m.rig)); }catch(_){ rig = null; }
      }
      _ui.drag = {
        type:'transform', li:cur.l, handle,
        start: handle === 'rot' ? { x:g.rot.x, y:g.rot.y } : { x:g.pts[handle][0], y:g.pts[handle][1] },
        pivot: pivotPoint(cur.l),
        matrix: layerMat(cur.l, cur.f),
        vecBase: vec,
        rigBase: rig,
        before: captureErgo([cur.l]),
        timelineUsed: usesTimeline(cur.l),
        moved: false,
        label: handle === 'rot' ? 'Rotate layer handle' : (handle.length === 2 ? 'Scale layer handle' : 'Resize layer handle')
      };
      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', onCancel, true);
    }
  }
  function initPointer(){
    try{ cv.addEventListener('pointerdown', beginPointer, true); }catch(_){ }
  }

  function doAlign(mode, target){
    if(window.__procBlock && window.__procBlock()) return false;
    const ids = targetLayerIdxs();
    const items = [];
    for(const li of ids){
      const b = layerBounds(li);
      if(b) items.push({ li, b });
    }
    if(!items.length){ notify('No layer content to align'); return false; }
    const before = captureErgo(ids);
    let ref;
    if(target === 'selection' && items.length > 1){
      ref = null;
      items.forEach(it => { ref = union(ref, it.b); });
    } else {
      ref = { minX:0, minY:0, maxX:W, maxY:H };
    }
    let any = false, timelineChanged = false;
    for(const it of items){
      const b = it.b;
      const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
      let dx = 0, dy = 0;
      if(mode === 'left') dx = ref.minX - b.minX;
      else if(mode === 'hcenter') dx = (ref.minX + ref.maxX) / 2 - cx;
      else if(mode === 'right') dx = ref.maxX - b.maxX;
      else if(mode === 'top') dy = ref.minY - b.minY;
      else if(mode === 'vcenter') dy = (ref.minY + ref.maxY) / 2 - cy;
      else if(mode === 'bottom') dy = ref.maxY - b.maxY;
      if(Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) continue;
      if(transformLayer(it.li, [1, 0, 0, 1, dx, dy], null)){
        any = true;
        if(usesTimeline(it.li)) timelineChanged = true;
      }
    }
    if(!any){ notify('Layers are already aligned'); return false; }
    if(timelineChanged && typeof window.__commitTimelineScene === 'function'){
      try{ window.__commitTimelineScene(); }catch(_){ }
    }
    const after = captureErgo(ids);
    pushErgo(before, after, 'Align layers (' + mode + ')');
    if(typeof sync === 'function') sync(); else if(typeof render === 'function') render();
    if(typeof render === 'function') render();
    try{ if(typeof save === 'function') save(); }catch(_){ }
    notify('Aligned ' + items.length + ' layer' + (items.length === 1 ? '' : 's') + (target === 'selection' ? ' to selection' : ' to canvas'));
    return true;
  }

  function doDistribute(axis){
    if(window.__procBlock && window.__procBlock()) return false;
    const ids = targetLayerIdxs();
    const items = [];
    for(const li of ids){
      const b = layerBounds(li);
      if(b) items.push({ li, b, cx:(b.minX + b.maxX) / 2, cy:(b.minY + b.maxY) / 2 });
    }
    if(items.length < 3){ notify('Select 3+ layers with content to distribute (Ctrl/Shift-click layers)'); return false; }
    items.sort((a, b) => axis === 'h' ? (a.cx - b.cx) : (a.cy - b.cy));
    const first = items[0], last = items[items.length - 1];
    const before = captureErgo(ids);
    let any = false, timelineChanged = false;
    for(let i = 1; i < items.length - 1; i++){
      const it = items[i];
      let dx = 0, dy = 0;
      if(axis === 'h'){
        const targetC = first.cx + (last.cx - first.cx) * i / (items.length - 1);
        dx = targetC - it.cx;
      } else {
        const targetC = first.cy + (last.cy - first.cy) * i / (items.length - 1);
        dy = targetC - it.cy;
      }
      if(Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) continue;
      if(transformLayer(it.li, [1, 0, 0, 1, dx, dy], null)){
        any = true;
        if(usesTimeline(it.li)) timelineChanged = true;
      }
    }
    if(!any){ notify('Layers are already evenly distributed'); return false; }
    if(timelineChanged && typeof window.__commitTimelineScene === 'function'){
      try{ window.__commitTimelineScene(); }catch(_){ }
    }
    const after = captureErgo(ids);
    pushErgo(before, after, 'Distribute layers (' + (axis === 'h' ? 'horizontal' : 'vertical') + ')');
    if(typeof sync === 'function') sync(); else if(typeof render === 'function') render();
    if(typeof render === 'function') render();
    try{ if(typeof save === 'function') save(); }catch(_){ }
    notify('Distributed ' + items.length + ' layers ' + (axis === 'h' ? 'horizontally' : 'vertically'));
    return true;
  }

  function centerPivot(){
    const L = LM[cur.l]; if(!L) return;
    const before = { px:L.px == null ? 0.5 : +L.px, py:L.py == null ? 0.5 : +L.py };
    L.px = 0.5; L.py = 0.5;
    syncPivotInputs();
    if(before.px !== 0.5 || before.py !== 0.5){
      hist.push({ f:cur.f, l:cur.l, cmd:'ergoPivot', label:'Center pivot', before, after:{ px:0.5, py:0.5 } });
      if(hist.length > 30) hist.shift();
      redo = [];
    }
    if(typeof render === 'function') render();
    try{ if(typeof save === 'function') save(); }catch(_){ }
    notify('Pivot centered (0.5, 0.5)');
  }

  function bindUI(){
    const bind = (id, fn) => { const el = $(id); if(el) el.onclick = fn; };
    bind('ergoAlignL', () => doAlign('left', alignTarget()));
    bind('ergoAlignHC', () => doAlign('hcenter', alignTarget()));
    bind('ergoAlignR', () => doAlign('right', alignTarget()));
    bind('ergoAlignT', () => doAlign('top', alignTarget()));
    bind('ergoAlignVC', () => doAlign('vcenter', alignTarget()));
    bind('ergoAlignB', () => doAlign('bottom', alignTarget()));
    bind('ergoDistH', () => doDistribute('h'));
    bind('ergoDistV', () => doDistribute('v'));
    bind('ergoPivotCenter', centerPivot);
  }
  function alignTarget(){
    const el = $('ergoAlignTo');
    return el && el.value === 'selection' ? 'selection' : 'canvas';
  }

  function boot(){
    initPointer();
    bindUI();
    window.__ergo = {
      align: doAlign,
      distribute: doDistribute,
      bounds: layerBounds,
      selected: targetLayerIdxs,
      pivot: pivotPoint,
      centerPivot,
      geometry: geometryFor,
      capture: captureErgo,
      restore: restoreErgo,
      transformLayer
    };
    window.__alignLayers = doAlign;
    window.__distributeLayers = doDistribute;
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once:true });
  else boot();
})();
