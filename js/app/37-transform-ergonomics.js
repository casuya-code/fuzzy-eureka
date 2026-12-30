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

  /* ---------------- post-57 C9: user guides, smart guides, stage/text align ---------------- */
  function guidesOfScene(){
    try{
      const s = SC && SC[si]; if(!s) return [];
      if(!Array.isArray(s.guides)) s.guides = [];
      return s.guides;
    }catch(_){ return []; }
  }
  function guideMax(axis){ return axis === 'v' ? (+W || 540) : (+H || 540); }
  function clampGuidePos(axis, pos){ return Math.max(0, Math.min(guideMax(axis), Math.round((+pos || 0) * 100) / 100)); }
  function normalizeGuideList(raw){
    if(!Array.isArray(raw)) return [];
    const out = [];
    for(const g of raw){
      if(!g || typeof g !== 'object') continue;
      const axis = String(g.axis || g.dir || '').toLowerCase().charAt(0) === 'h' ? 'h' : (String(g.axis || g.dir || '').toLowerCase().charAt(0) === 'v' ? 'v' : '');
      if(!axis) continue;
      const pos = +g.pos; if(!isFinite(pos)) continue;
      const item = { axis, pos: Math.max(0, Math.min(100000, Math.round(pos * 100) / 100)) };
      if(g.locked) item.locked = true;
      out.push(item);
      if(out.length >= 200) break;
    }
    return out;
  }
  function guidesVisible(){
    try{
      const s = SC && SC[si];
      if(s && s.guidesHidden) return false;
      const el = $('userGuidesOn');
      if(el && !el.checked) return false;
      return true;
    }catch(_){ return true; }
  }
  function guidesLocked(){
    try{
      const s = SC && SC[si]; if(s && s.guidesLocked) return true;
      const el = $('guidesLock'); return !!(el && el.checked);
    }catch(_){ return false; }
  }
  function syncGuideUI(){
    try{
      const s = SC && SC[si] || {};
      const on = $('userGuidesOn'); if(on) on.checked = !s.guidesHidden;
      const lk = $('guidesLock'); if(lk) lk.checked = !!s.guidesLocked;
    }catch(_){ }
  }
  window.__guideList = function(){ return guidesOfScene().map(g => Object.assign({}, g)); };
  window.__addGuide = function(axis, pos, opts){
    axis = String(axis || '').toLowerCase().charAt(0) === 'h' ? 'h' : 'v';
    const s = SC && SC[si]; if(!s) return -1;
    if(!Array.isArray(s.guides)) s.guides = [];
    const g = { axis, pos: clampGuidePos(axis, pos) };
    if(opts && opts.locked) g.locked = true;
    s.guides.push(g);
    try{ if(typeof save === 'function') save(); }catch(_){ }
    if(typeof render === 'function') render();
    return s.guides.length - 1;
  };
  window.__moveGuide = function(idx, pos){
    const list = guidesOfScene(); const g = list[idx]; if(!g) return false;
    g.pos = clampGuidePos(g.axis, pos);
    if(typeof render === 'function') render();
    return true;
  };
  window.__deleteGuide = function(idx){
    const list = guidesOfScene(); if(idx < 0 || idx >= list.length) return false;
    list.splice(idx, 1);
    try{ if(typeof save === 'function') save(); }catch(_){ }
    if(typeof render === 'function') render();
    return true;
  };
  window.__clearGuides = function(){
    const s = SC && SC[si]; if(!s) return false;
    const had = Array.isArray(s.guides) && s.guides.length;
    s.guides = [];
    try{ if(typeof save === 'function') save(); }catch(_){ }
    if(typeof render === 'function') render();
    return !!had;
  };
  window.__setGuidesLocked = function(v){ const s = SC && SC[si]; if(s) s.guidesLocked = !!v; syncGuideUI(); if(typeof render === 'function') render(); };
  window.__setGuidesHidden = function(v){ const s = SC && SC[si]; if(s) s.guidesHidden = !!v; syncGuideUI(); if(typeof render === 'function') render(); };
  window.__syncGuideUI = syncGuideUI;
  function snapPointToGuides(x, y, th){
    if(!guidesVisible()) return { x, y, snappedX: false, snappedY: false };
    const list = guidesOfScene(); const lim = Math.max(1, +th || 8);
    let bx = null, bdx = Infinity, by = null, bdy = Infinity;
    for(const g of list){
      if(!g) continue;
      if(g.axis === 'v'){
        const d = Math.abs(x - g.pos);
        if(d <= lim && d < bdx){ bdx = d; bx = g.pos; }
      } else if(g.axis === 'h'){
        const d = Math.abs(y - g.pos);
        if(d <= lim && d < bdy){ bdy = d; by = g.pos; }
      }
    }
    return { x: bx == null ? x : bx, y: by == null ? y : by, snappedX: bx != null, snappedY: by != null };
  }
  window.__snapPointToGuides = snapPointToGuides;
  window.__drawUserGuides = function(c){
    if(!c || typeof playing !== 'undefined' && playing) return;
    try{ if(window.__guideSceneLast !== si){ window.__guideSceneLast = si; _ui.guideSel = -1; syncGuideUI(); } }catch(_){ }
    if(!guidesVisible()) return;
    const list = guidesOfScene(); if(!list.length) return;
    const locked = guidesLocked();
    c.save();
    for(let i = 0; i < list.length; i++){
      const g = list[i]; if(!g) continue;
      const sel = (_ui.guideSel === i);
      c.beginPath();
      if(g.axis === 'v'){ c.moveTo(g.pos + 0.5, 0); c.lineTo(g.pos + 0.5, H); }
      else { c.moveTo(0, g.pos + 0.5); c.lineTo(W, g.pos + 0.5); }
      c.strokeStyle = sel ? '#ffd166' : (locked ? 'rgba(255,196,84,.85)' : 'rgba(0,210,255,.85)');
      c.lineWidth = sel ? 1.5 : 1;
      c.setLineDash(sel ? [] : [5, 4]);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = sel ? '#ffd166' : '#00d2ff';
      c.font = '9px sans-serif';
      const label = (g.axis === 'v' ? 'x ' : 'y ') + Math.round(g.pos) + (g.locked || locked ? ' lock' : '');
      if(g.axis === 'v'){ c.fillText(label, Math.min(W - 42, g.pos + 3), 12); }
      else { c.fillText(label, 3, Math.min(H - 2, g.pos - 3)); }
    }
    c.restore();
  };
  function guidePoint(ev){
    const r = cv.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * W / Math.max(1, r.width), y: (ev.clientY - r.top) * H / Math.max(1, r.height) };
  }
  function stopGuideEvent(ev){
    try{ ev.preventDefault(); }catch(_){ }
    try{ ev.stopPropagation(); }catch(_){ }
    try{ ev.stopImmediatePropagation(); }catch(_){ }
  }
  function guideDown(ev){
    if(ev.target !== cv) return;
    if(ev.button !== 0 && ev.pointerType === 'mouse') return;
    if(typeof playing !== 'undefined' && playing) return;
    const p = guidePoint(ev);
    const list = guidesOfScene();
    // Create a guide by dragging out of a ruler edge when Rulers is on.
    const rulersOn = $('rulersOn');
    if(rulersOn && rulersOn.checked){
      if(p.y <= 16 && p.x > 16){
        stopGuideEvent(ev);
        if(!Array.isArray((SC[si] || {}).guides)) SC[si].guides = [];
        SC[si].guidesHidden = false; syncGuideUI();
        const idx = SC[si].guides.push({ axis: 'v', pos: clampGuidePos('v', p.x) }) - 1;
        _ui.guideDrag = { idx, axis: 'v', moved: true, created: true };
        _ui.guideSel = idx;
        window.addEventListener('pointermove', guideMove, true);
        window.addEventListener('pointerup', guideUp, true);
        window.addEventListener('pointercancel', guideCancel, true);
        if(typeof render === 'function') render();
        return;
      }
      if(p.x <= 16 && p.y > 16){
        stopGuideEvent(ev);
        if(!Array.isArray((SC[si] || {}).guides)) SC[si].guides = [];
        SC[si].guidesHidden = false; syncGuideUI();
        const idx = SC[si].guides.push({ axis: 'h', pos: clampGuidePos('h', p.y) }) - 1;
        _ui.guideDrag = { idx, axis: 'h', moved: true, created: true };
        _ui.guideSel = idx;
        window.addEventListener('pointermove', guideMove, true);
        window.addEventListener('pointerup', guideUp, true);
        window.addEventListener('pointercancel', guideCancel, true);
        if(typeof render === 'function') render();
        return;
      }
    }
    if(!guidesVisible() || !list.length) return;
    let hit = -1, best = 7;
    for(let i = 0; i < list.length; i++){
      const g = list[i]; if(!g) continue;
      const d = g.axis === 'v' ? Math.abs(p.x - g.pos) : Math.abs(p.y - g.pos);
      if(d <= best){ best = d; hit = i; }
    }
    if(hit < 0) return;
    if(ev.altKey){
      stopGuideEvent(ev);
      if(guidesLocked()){ notify('Guides are locked'); return; }
      window.__deleteGuide(hit); _ui.guideSel = -1; notify('Guide deleted');
      return;
    }
    if(guidesLocked()) return;
    stopGuideEvent(ev);
    _ui.guideSel = hit;
    _ui.guideDrag = { idx: hit, axis: list[hit].axis, moved: false, created: false };
    window.addEventListener('pointermove', guideMove, true);
    window.addEventListener('pointerup', guideUp, true);
    window.addEventListener('pointercancel', guideCancel, true);
    if(typeof render === 'function') render();
  }
  function guideMove(ev){
    const d = _ui.guideDrag; if(!d) return;
    stopGuideEvent(ev);
    const p = guidePoint(ev);
    const list = guidesOfScene(); const g = list[d.idx]; if(!g) return;
    let pos = d.axis === 'v' ? p.x : p.y;
    const snapEl = $('snapOn');
    if(snapEl && snapEl.checked){
      const gEl = $('gridSize'); const step = Math.max(2, +(gEl && gEl.value) || 32);
      pos = Math.round(pos / step) * step;
    }
    g.pos = clampGuidePos(d.axis, pos);
    d.moved = true;
    if(typeof render === 'function') render(1);
  }
  function endGuideListeners(){
    window.removeEventListener('pointermove', guideMove, true);
    window.removeEventListener('pointerup', guideUp, true);
    window.removeEventListener('pointercancel', guideCancel, true);
  }
  function guideUp(ev){
    const d = _ui.guideDrag; _ui.guideDrag = null; endGuideListeners();
    if(!d) return;
    stopGuideEvent(ev);
    if(d.moved){
      try{ if(typeof save === 'function') save(); }catch(_){ }
      notify((d.created ? 'Guide added at ' : 'Guide moved to ') + Math.round(guidesOfScene()[d.idx] ? guidesOfScene()[d.idx].pos : 0) + 'px');
    }
    if(typeof render === 'function') render();
  }
  function guideCancel(){
    const d = _ui.guideDrag; _ui.guideDrag = null; endGuideListeners();
    if(d && d.created && d.idx >= 0 && d.idx < guidesOfScene().length){
      guidesOfScene().splice(d.idx, 1);
      if(_ui.guideSel === d.idx) _ui.guideSel = -1;
    }
    if(typeof render === 'function') render();
  }
  window.__guideKey = function(e){
    if(!e) return false;
    const tag = String((e.target && e.target.tagName) || '').toLowerCase();
    if((tag === 'input' && e.target.type !== 'range' && e.target.type !== 'checkbox') || tag === 'select' || tag === 'textarea' || (e.target && e.target.isContentEditable)) return false;
    if(_ui.guideSel == null || _ui.guideSel < 0) return false;
    const k = String(e.key || '').toLowerCase();
    if(k === 'delete' || k === 'backspace'){
      if(guidesLocked()){ notify('Guides are locked'); return true; }
      const had = window.__deleteGuide(_ui.guideSel);
      _ui.guideSel = -1;
      if(had){ try{ if(typeof save === 'function') save(); }catch(_){ } notify('Guide deleted'); }
      if(typeof render === 'function') render();
      try{ e.preventDefault(); }catch(_){ }
      return true;
    }
    if(k === 'escape'){
      _ui.guideSel = -1;
      if(typeof render === 'function') render();
      return true;
    }
    return false;
  };
  function initGuides(){
    syncGuideUI();
    const on = $('userGuidesOn');
    if(on) on.onchange = () => { window.__setGuidesHidden(!on.checked); try{ if(typeof save === 'function') save(); }catch(_){ } };
    const lk = $('guidesLock');
    if(lk) lk.onchange = () => { window.__setGuidesLocked(lk.checked); try{ if(typeof save === 'function') save(); }catch(_){ } };
    const cl = $('guidesClear');
    if(cl) cl.onclick = () => { if(window.__procBlock && window.__procBlock()) return; window.__clearGuides(); _ui.guideSel = -1; notify('User guides cleared'); };
    window.addEventListener('pointerdown', guideDown, true);
  }

  /* Smart guides: snap the moving layer bounds to canvas edges/center and other
     visible layer/shape bounds; returns guide lines and spacing measurements. */
  function smartGuideTargets(exclude){
    const ex = Object.create(null);
    (exclude || []).forEach(li => { ex[+li] = true; });
    const out = [];
    const add = (pos, label, kind, axis, span) => { if(isFinite(pos)) out.push({ pos, label, kind:kind || 'line', axis, span:span || null }); };
    add(0, 'Canvas left', 'canvas', 'v'); add(W / 2, 'Canvas center', 'canvas', 'v'); add(W, 'Canvas right', 'canvas', 'v');
    add(0, 'Canvas top', 'canvas', 'h'); add(H / 2, 'Canvas center', 'canvas', 'h'); add(H, 'Canvas bottom', 'canvas', 'h');
    try{
      const gl = (typeof window.__guideList === 'function') ? window.__guideList() : [];
      for(const g of gl){
        if(!g) continue;
        if(g.axis === 'v') add(g.pos, 'Guide x ' + Math.round(g.pos), 'guide', 'v');
        else add(g.pos, 'Guide y ' + Math.round(g.pos), 'guide', 'h');
      }
    }catch(_){ }
    let fr = null; try{ fr = frames[cur.f]; }catch(_){ }
    if(typeof LM !== 'undefined' && Array.isArray(LM)){
      for(let li = 0; li < LM.length; li++){
        if(ex[li]) continue;
        const m = LM[li]; if(!m || !m.v || m.type === 'folder' || m.guide) continue;
        const b = layerBounds(li);
        if(!b) continue;
        const name = String(m.n || ('Layer ' + (li + 1))).slice(0, 18);
        add(b.minX, name + ' L', 'layer', 'v'); add((b.minX + b.maxX) / 2, name + ' C', 'layer', 'v'); add(b.maxX, name + ' R', 'layer', 'v');
        add(b.minY, name + ' T', 'layer', 'h'); add((b.minY + b.maxY) / 2, name + ' M', 'layer', 'h'); add(b.maxY, name + ' B', 'layer', 'h');
      }
    }
    // Individual vector shapes on other layers (and frame shapes) as extra snap lines.
    if(fr && fr.v && typeof window.AvaShapes !== 'undefined' && window.AvaShapes.shapeBounds){
      for(const k in fr.v){
        const li = +k; if(ex[li]) continue;
        const list = fr.v[k]; if(!Array.isArray(list)) continue;
        for(const sh of list){
          if(!sh || !Array.isArray(sh.p) || !sh.p.length) continue;
          const sb = window.AvaShapes.shapeBounds(sh);
          if(!sb) continue;
          const x0 = sb.x, y0 = sb.y, x1 = sb.x + sb.w, y1 = sb.y + sb.h;
          add(x0, 'Shape L', 'shape', 'v'); add((x0 + x1) / 2, 'Shape C', 'shape', 'v'); add(x1, 'Shape R', 'shape', 'v');
          add(y0, 'Shape T', 'shape', 'h'); add((y0 + y1) / 2, 'Shape M', 'shape', 'h'); add(y1, 'Shape B', 'shape', 'h');
        }
      }
    }
    return out;
  }
  window.__smartGuideTargets = smartGuideTargets;
  window.__smartGuideBoxes = function(exclude){
    const ex = Object.create(null);
    (exclude || []).forEach(li => { ex[+li] = true; });
    const out = [];
    if(typeof LM !== 'undefined' && Array.isArray(LM)){
      for(let li = 0; li < LM.length; li++){
        if(ex[li]) continue;
        const m = LM[li]; if(!m || !m.v || m.type === 'folder' || m.guide) continue;
        const b = layerBounds(li);
        if(b) out.push(b);
      }
    }
    return out;
  };
  window.__smartGuideSnap = function(base, dx, dy, opts){
    if(!base) return { dx, dy, lines: [], measures: [] };
    opts = opts || {};
    const targets = Array.isArray(opts.targets) ? opts.targets : smartGuideTargets(opts.exclude || []);
    const th = Math.max(1, +opts.threshold || 6);
    const mx0 = base.minX + dx, mx1 = base.maxX + dx, my0 = base.minY + dy, my1 = base.maxY + dy;
    const mcx = (mx0 + mx1) / 2, mcy = (my0 + my1) / 2;
    const moving = [
      { pos: mx0, delta: 0, edge: 'L' }, { pos: mcx, delta: 0, edge: 'C' }, { pos: mx1, delta: 0, edge: 'R' }
    ];
    const movingY = [
      { pos: my0, delta: 0, edge: 'T' }, { pos: mcy, delta: 0, edge: 'C' }, { pos: my1, delta: 0, edge: 'B' }
    ];
    let bestX = null, bestDx = th + 1, bestY = null, bestDy = th + 1;
    for(const t of targets){
      if(t.axis === 'v'){
        for(const e of moving){
          const diff = Math.abs(e.pos - t.pos);
          if(diff <= th && diff < bestDx){ bestDx = diff; bestX = { target: t, edge: e }; }
        }
      } else if(t.axis === 'h'){
        for(const e of movingY){
          const diff = Math.abs(e.pos - t.pos);
          if(diff <= th && diff < bestDy){ bestDy = diff; bestY = { target: t, edge: e }; }
        }
      }
    }
    let outDx = dx, outDy = dy;
    if(bestX){ outDx += bestX.target.pos - bestX.edge.pos; }
    if(bestY){ outDy += bestY.target.pos - bestY.edge.pos; }
    const fx0 = base.minX + outDx, fx1 = base.maxX + outDx, fy0 = base.minY + outDy, fy1 = base.maxY + outDy;
    const lines = [], measures = [];
    if(bestX){
      const t = bestX.target;
      lines.push({ axis: 'v', pos: t.pos, from: 0, to: H, label: t.label, kind: t.kind, edge: bestX.edge.edge });
    }
    if(bestY){
      const t = bestY.target;
      lines.push({ axis: 'h', pos: t.pos, from: 0, to: W, label: t.label, kind: t.kind, edge: bestY.edge.edge });
    }
    // Spacing measurements to nearest other layer bounds (distance in px between bounds).
    const boxes = (opts.measureBoxes || []).filter(b => b && isFinite(b.minX));
    for(const b of boxes){
      const overlapY = Math.min(fy1, b.maxY) - Math.max(fy0, b.minY);
      if(overlapY > -1){
        const cy = (Math.max(fy0, b.minY) + Math.min(fy1, b.maxY)) / 2;
        if(b.maxX <= fx0){ measures.push({ axis: 'x', from: b.maxX, to: fx0, at: cy, label: Math.round(fx0 - b.maxX) + ' px' }); }
        else if(b.minX >= fx1){ measures.push({ axis: 'x', from: fx1, to: b.minX, at: cy, label: Math.round(b.minX - fx1) + ' px' }); }
      }
      const overlapX = Math.min(fx1, b.maxX) - Math.max(fx0, b.minX);
      if(overlapX > -1){
        const cx = (Math.max(fx0, b.minX) + Math.min(fx1, b.maxX)) / 2;
        if(b.maxY <= fy0){ measures.push({ axis: 'y', from: b.maxY, to: fy0, at: cx, label: Math.round(fy0 - b.maxY) + ' px' }); }
        else if(b.minY >= fy1){ measures.push({ axis: 'y', from: fy1, to: b.minY, at: cx, label: Math.round(b.minY - fy1) + ' px' }); }
      }
    }
    // Fallback measurement to canvas edges when nothing else is nearby.
    if(!measures.length && (bestX || bestY)){
      if(bestX){
        if(fx0 > 0) measures.push({ axis: 'x', from: 0, to: fx0, at: (fy0 + fy1) / 2, label: Math.round(fx0) + ' px' });
        else if(fx1 < W) measures.push({ axis: 'x', from: fx1, to: W, at: (fy0 + fy1) / 2, label: Math.round(W - fx1) + ' px' });
      } else if(bestY){
        if(fy0 > 0) measures.push({ axis: 'y', from: 0, to: fy0, at: (fx0 + fx1) / 2, label: Math.round(fy0) + ' px' });
        else if(fy1 < H) measures.push({ axis: 'y', from: fy1, to: H, at: (fx0 + fx1) / 2, label: Math.round(H - fy1) + ' px' });
      }
    }
    return { dx: outDx, dy: outDy, lines, measures };
  };
  window.__smartGuideDraw = function(c){
    const st = window.__smartGuideState;
    if(!st || !c) return;
    const lines = st.lines || [], measures = st.measures || [];
    c.save();
    c.lineWidth = 1;
    for(const l of lines){
      c.beginPath();
      if(l.axis === 'v'){ c.moveTo(l.pos + 0.5, l.from || 0); c.lineTo(l.pos + 0.5, l.to || H); }
      else { c.moveTo(l.from || 0, l.pos + 0.5); c.lineTo(l.to || W, l.pos + 0.5); }
      c.strokeStyle = l.kind === 'guide' ? 'rgba(0,210,255,.95)' : (l.kind === 'canvas' ? 'rgba(255,92,160,.95)' : 'rgba(120,255,170,.95)');
      c.setLineDash([4, 3]); c.stroke(); c.setLineDash([]);
      c.fillStyle = l.kind === 'guide' ? '#00d2ff' : (l.kind === 'canvas' ? '#ff5ca0' : '#78ffaa');
      c.font = '9px sans-serif';
      if(l.axis === 'v') c.fillText(String(l.label || ''), Math.min(W - 80, l.pos + 3), 24);
      else c.fillText(String(l.label || ''), 20, Math.max(12, l.pos - 3));
    }
    for(const m of measures){
      c.strokeStyle = '#ffd166'; c.fillStyle = '#ffd166'; c.lineWidth = 1;
      c.beginPath();
      if(m.axis === 'x'){
        c.moveTo(m.from + 0.5, m.at); c.lineTo(m.to + 0.5, m.at);
        c.moveTo(m.from + 0.5, m.at - 4); c.lineTo(m.from + 0.5, m.at + 4);
        c.moveTo(m.to + 0.5, m.at - 4); c.lineTo(m.to + 0.5, m.at + 4);
      } else {
        c.moveTo(m.at, m.from + 0.5); c.lineTo(m.at, m.to + 0.5);
        c.moveTo(m.at - 4, m.from + 0.5); c.lineTo(m.at + 4, m.from + 0.5);
        c.moveTo(m.at - 4, m.to + 0.5); c.lineTo(m.at + 4, m.to + 0.5);
      }
      c.stroke();
      c.font = '9px sans-serif';
      const tx = m.axis === 'x' ? (m.from + m.to) / 2 - 12 : m.at + 4;
      const ty = m.axis === 'x' ? m.at - 4 : (m.from + m.to) / 2;
      c.fillText(String(m.label || ''), tx, ty);
    }
    c.restore();
  };

  function stageTextObjects(){
    const fr = frames[cur.f];
    if(!fr || !Array.isArray(fr.txt)) return [];
    return fr.txt.filter(t => t && !t.hidden && (t.layer == null || t.layer === cur.l));
  }
  function stageShapes(){
    const fr = frames[cur.f];
    const list = (fr && fr.v && fr.v[cur.l]) || [];
    return Array.isArray(list) ? list.filter(sh => sh && Array.isArray(sh.p) && sh.p.length) : [];
  }
  function stageBoundsOfShape(sh){
    const sb = window.AvaShapes && window.AvaShapes.shapeBounds ? window.AvaShapes.shapeBounds(sh) : null;
    if(!sb) return null;
    const pad = Math.max(0, (+sh.w || 0) / 2);
    return { minX: sb.x - pad, minY: sb.y - pad, maxX: sb.x + sb.w + pad, maxY: sb.y + sb.h + pad };
  }
  function moveStageItem(it, dx, dy){
    if(!it) return false;
    if(it.kind === 'text'){
      if(!it.t) return false;
      it.t.x = (+it.t.x || 0) + dx; it.t.y = (+it.t.y || 0) + dy; return true;
    }
    if(it.kind === 'shape' && it.sh && window.AvaShapes && window.AvaShapes.transformShapeGeometry){
      window.AvaShapes.transformShapeGeometry(it.sh, { translateX: dx, translateY: dy }); return true;
    }
    return false;
  }
  function collectScopeItems(scope){
    if(scope === 'text'){
      return stageTextObjects().map(t => ({ kind:'text', t, b:textBounds(t) })).filter(x => x.b);
    }
    if(scope === 'stage'){
      const out = [];
      for(const sh of stageShapes()){
        const b = stageBoundsOfShape(sh);
        if(b) out.push({ kind:'shape', sh, b });
      }
      for(const t of stageTextObjects()) out.push({ kind:'text', t, b:textBounds(t) });
      return out;
    }
    const ids = targetLayerIdxs();
    const out = [];
    for(const li of ids){ const b = layerBounds(li); if(b) out.push({ kind:'layer', li, b, ids }); }
    return out;
  }
  function alignItemBounds(scope, items, mode, target){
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
      if(it.kind === 'layer'){
        if(transformLayer(it.li, [1, 0, 0, 1, dx, dy], null)){
          any = true;
          if(usesTimeline(it.li)) timelineChanged = true;
        }
      } else if(moveStageItem(it, dx, dy)){
        any = true;
      }
    }
    return { any, timelineChanged };
  }
  function doAlign(mode, target, scope){
    if(window.__procBlock && window.__procBlock()) return false;
    scope = scope === 'text' || scope === 'stage' ? scope : 'layers';
    const items = collectScopeItems(scope);
    const label = scope === 'text' ? 'text object' : (scope === 'stage' ? 'stage item' : 'layer');
    if(!items.length){ notify('No ' + label + ' content to align'); return false; }
    const ids = scope === 'layers' ? targetLayerIdxs() : [cur.l];
    const before = captureErgo(ids);
    const res = alignItemBounds(scope, items, mode, target);
    if(!res.any){ notify((scope === 'layers' ? 'Layers' : 'Items') + ' are already aligned'); return false; }
    if(res.timelineChanged && typeof window.__commitTimelineScene === 'function'){
      try{ window.__commitTimelineScene(); }catch(_){ }
    }
    const after = captureErgo(ids);
    pushErgo(before, after, 'Align ' + label + 's (' + mode + ')');
    if(typeof sync === 'function') sync(); else if(typeof render === 'function') render();
    if(typeof render === 'function') render();
    try{ if(typeof save === 'function') save(); }catch(_){ }
    notify('Aligned ' + items.length + ' ' + label + (items.length === 1 ? '' : 's') + (target === 'selection' ? ' to selection' : ' to canvas'));
    return true;
  }

  function doDistribute(axis, scope){
    if(window.__procBlock && window.__procBlock()) return false;
    scope = scope === 'text' || scope === 'stage' ? scope : 'layers';
    const items = collectScopeItems(scope);
    const label = scope === 'text' ? 'text object' : (scope === 'stage' ? 'stage item' : 'layer');
    if(items.length < 3){
      notify(scope === 'layers' ? 'Select 3+ layers with content to distribute (Ctrl/Shift-click layers)' : 'Need 3+ ' + label + 's to distribute');
      return false;
    }
    for(const it of items){ it.cx = (it.b.minX + it.b.maxX) / 2; it.cy = (it.b.minY + it.b.maxY) / 2; }
    items.sort((a, b) => axis === 'h' ? (a.cx - b.cx) : (a.cy - b.cy));
    const first = items[0], last = items[items.length - 1];
    const ids = scope === 'layers' ? targetLayerIdxs() : [cur.l];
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
      if(it.kind === 'layer'){
        if(transformLayer(it.li, [1, 0, 0, 1, dx, dy], null)){
          any = true;
          if(usesTimeline(it.li)) timelineChanged = true;
        }
      } else if(moveStageItem(it, dx, dy)){
        any = true;
      }
    }
    if(!any){ notify((scope === 'layers' ? 'Layers are' : 'Items are') + ' already evenly distributed'); return false; }
    if(timelineChanged && typeof window.__commitTimelineScene === 'function'){
      try{ window.__commitTimelineScene(); }catch(_){ }
    }
    const after = captureErgo(ids);
    pushErgo(before, after, 'Distribute ' + label + 's (' + (axis === 'h' ? 'horizontal' : 'vertical') + ')');
    if(typeof sync === 'function') sync(); else if(typeof render === 'function') render();
    if(typeof render === 'function') render();
    try{ if(typeof save === 'function') save(); }catch(_){ }
    notify('Distributed ' + items.length + ' ' + label + 's ' + (axis === 'h' ? 'horizontally' : 'vertically'));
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

  function alignScope(){
    const el = $('ergoAlignScope');
    const v = el && el.value;
    return v === 'text' || v === 'stage' ? v : 'layers';
  }
  function bindUI(){
    const bind = (id, fn) => { const el = $(id); if(el) el.onclick = fn; };
    bind('ergoAlignL', () => doAlign('left', alignTarget(), alignScope()));
    bind('ergoAlignHC', () => doAlign('hcenter', alignTarget(), alignScope()));
    bind('ergoAlignR', () => doAlign('right', alignTarget(), alignScope()));
    bind('ergoAlignT', () => doAlign('top', alignTarget(), alignScope()));
    bind('ergoAlignVC', () => doAlign('vcenter', alignTarget(), alignScope()));
    bind('ergoAlignB', () => doAlign('bottom', alignTarget(), alignScope()));
    bind('ergoDistH', () => doDistribute('h', alignScope()));
    bind('ergoDistV', () => doDistribute('v', alignScope()));
    bind('ergoPivotCenter', centerPivot);
  }
  function alignTarget(){
    const el = $('ergoAlignTo');
    return el && el.value === 'selection' ? 'selection' : 'canvas';
  }

  function boot(){
    initPointer();
    initGuides();
    bindUI();
    window.__ergo = {
      align: doAlign,
      alignLayers: (mode, target) => doAlign(mode, target, 'layers'),
      alignStage: (mode, target) => doAlign(mode, target, 'stage'),
      alignText: (mode, target) => doAlign(mode, target, 'text'),
      distribute: doDistribute,
      distributeLayers: (axis) => doDistribute(axis, 'layers'),
      distributeStage: (axis) => doDistribute(axis, 'stage'),
      distributeText: (axis) => doDistribute(axis, 'text'),
      bounds: layerBounds,
      textBounds,
      smartSnap: window.__smartGuideSnap,
      smartTargets: smartGuideTargets,
      guides: {
        list: window.__guideList,
        add: window.__addGuide,
        move: window.__moveGuide,
        remove: window.__deleteGuide,
        clear: window.__clearGuides,
        snapPoint: snapPointToGuides,
        draw: window.__drawUserGuides
      },
      selected: targetLayerIdxs,
      pivot: pivotPoint,
      centerPivot,
      geometry: geometryFor,
      capture: captureErgo,
      restore: restoreErgo,
      transformLayer
    };
    window.__alignLayers = (mode, target) => doAlign(mode, target, 'layers');
    window.__distributeLayers = (axis) => doDistribute(axis, 'layers');
    window.__alignStageSelection = (mode, target) => doAlign(mode, target, 'stage');
    window.__distributeStageSelection = (axis) => doDistribute(axis, 'stage');
    window.__alignTextObjects = (mode, target) => doAlign(mode, target, 'text');
    window.__distributeTextObjects = (axis) => doDistribute(axis, 'text');
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once:true });
  else boot();
})();
