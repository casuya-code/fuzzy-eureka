/* ===== Rig / VFX / Action additions ===== */
const RJOINTS=['head','neck','spineCtrl','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'];
function _allRigJoints(pose){ const base=RJOINTS.slice(); const j=(pose&&pose.j)||{}; for(const k of Object.keys(j)){ if(base.indexOf(k)<0) base.push(k); } return base; }
function drawRigHandles(c,pose){const j=stretchedJoints(pose);const all=_allRigJoints(pose);c.save();c.fillStyle='#4fb0ff';c.strokeStyle='#fff';c.lineWidth=1.5;for(const k of all){ if(!j[k]) continue; const isBone = RJOINTS.indexOf(k)<0; const sel = (typeof window!=='undefined' && window.__selBoneJoint===k); c.beginPath();c.arc(j[k].x,j[k].y,isBone?5.5:5,0,Math.PI*2);c.fillStyle= sel ? '#ff5a2f' : (isBone?'#ffb347':'#4fb0ff'); c.fill(); c.strokeStyle= sel ? '#fff' : '#fff'; c.stroke(); if(isBone){ c.fillStyle='#5a3200'; c.font='9px sans-serif'; c.fillText(k, j[k].x+7, j[k].y-7); } } 
// draw custom bone segments
const bones=(pose&&pose.bones)||{};
c.strokeStyle='#ffb347'; c.lineWidth=2;
for(const name of Object.keys(bones)){
  const b=bones[name]; const a=j[b&&b.parent]; const d=j[name]; if(!a||!d) continue;
  c.beginPath(); c.moveTo(a.x,a.y); c.lineTo(d.x,d.y); c.stroke();
  // constraint arc UI (queue 22)
  const sel = (typeof window!=='undefined' && window.__selBoneJoint===name);
  const minR = Number.isFinite(+b.minRot)?+b.minRot:-180;
  const maxR = Number.isFinite(+b.maxRot)?+b.maxRot:180;
  if(sel || minR>-180 || maxR<180){
    const baseAng = Math.atan2(d.y-a.y, d.x-a.x);
    const r = Math.max(18, Math.hypot(d.x-a.x,d.y-a.y)*0.35);
    c.save(); c.strokeStyle = sel ? '#ff7a00' : 'rgba(255,179,71,0.6)'; c.lineWidth = sel?1.5:1;
    c.beginPath(); c.arc(a.x,a.y,r, baseAng + minR*Math.PI/180, baseAng + maxR*Math.PI/180); c.stroke();
    c.restore();
  }
  // pole targets (queue 23)
  const poleTargets = (pose && pose.poleTargets) || {};
  for(const name of Object.keys(poleTargets)){
    const ptp=poleTargets[name]; if(!ptp) continue;
    const sel = (typeof window!=='undefined' && window.__selBoneJoint===name);
    c.save(); c.strokeStyle = sel ? '#00d4ff' : 'rgba(0,212,255,0.7)'; c.fillStyle='rgba(0,212,255,0.15)'; c.lineWidth=1.5;
    c.beginPath(); c.arc(ptp.x, ptp.y, 6, 0, Math.PI*2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(ptp.x-4,ptp.y-4); c.lineTo(ptp.x+4,ptp.y+4); c.moveTo(ptp.x+4,ptp.y-4); c.lineTo(ptp.x-4,ptp.y+4); c.stroke();
    c.fillStyle='#003b47'; c.font='9px sans-serif'; c.fillText('pole:'+name, ptp.x+8, ptp.y-6);
    if(j[name]){ c.strokeStyle='rgba(0,212,255,0.25)'; c.setLineDash([3,3]); c.beginPath(); c.moveTo(ptp.x,ptp.y); c.lineTo(j[name].x,j[name].y); c.stroke(); c.setLineDash([]); }
    c.restore();
  }
}
c.restore();if(window.__upgradePinDraw)window.__upgradePinDraw(c,pose);}
function rigHit(pose,pt){const j=stretchedJoints(pose);const all=_allRigJoints(pose);let best=null,bd=999;for(const k of all){ if(!j[k]) continue; const d=Math.hypot(j[k].x-pt.x,j[k].y-pt.y);if(d<bd){bd=d;best=k}}const rect=cv.getBoundingClientRect();const tol=Math.max(10,18*W/Math.max(1,rect.width));return bd<=tol?best:null}
const RIG_SEGMENTS=[['head','neck'],['neck','spineCtrl'],['spineCtrl','hip'],['neck','lSh'],['lSh','lEl'],['lEl','lHa'],['neck','rSh'],['rSh','rEl'],['rEl','rHa'],['hip','lKn'],['lKn','lFo'],['hip','rKn'],['rKn','rFo']];
function rigFigureHit(pose,pt){
  if(rigHit(pose,pt))return true;
  const j=stretchedJoints(pose),rect=cv.getBoundingClientRect(),tol=Math.max(10,18*W/Math.max(1,rect.width));
  for(const [a,b] of RIG_SEGMENTS){const A=j[a],B=j[b];if(!A||!B)continue;const dx=B.x-A.x,dy=B.y-A.y,l2=dx*dx+dy*dy||1;const t=Math.max(0,Math.min(1,((pt.x-A.x)*dx+(pt.y-A.y)*dy)/l2));if(Math.hypot(A.x+t*dx-pt.x,A.y+t*dy-pt.y)<=tol)return true}
  return false;
}
function rigLayerHitAt(pt){
  for(let i=LM.length-1;i>=0;i--){
    if(!LM[i].v||!isRig(i))continue;
    const pose=rigPoseFor(cur.f,i)||LM[i].rig;
    if(pose&&rigFigureHit(pose,pt))return i;
  }
  return -1;
}
// Professional Advanced Multi-Joint FABRIK Solver (Beyond CCD IK)
function solveFABRIK(pose, endName, target, opts){
  opts = opts || {};
  const j = pose && pose.j; const bones = pose && pose.bones || {};
  if (!j || !j[endName]) return false;
  const chain = [];
  let cur = endName, guard = 0;
  while (cur && j[cur] && guard++ < 50) {
    chain.push(cur);
    const b = bones[cur];
    cur = b && b.parent ? b.parent : null;
    if (chain.includes(cur)) break;
  }
  if (chain.length < 2) return false;
  const n = chain.length;
  const pts = chain.map(name => ({ name, x: j[name].x, y: j[name].y }));
  const lengths = [];
  for (let i = 0; i < n - 1; i++) {
    lengths.push(Math.hypot(pts[i].x - pts[i+1].x, pts[i].y - pts[i+1].y));
  }
  const rootPos = { x: pts[n-1].x, y: pts[n-1].y };
  const maxIter = opts.iterations || 15;
  const tolerance = opts.tolerance || 0.5;

  for (let iter = 0; iter < maxIter; iter++) {
    const dist = Math.hypot(pts[0].x - target.x, pts[0].y - target.y);
    if (dist < tolerance) break;
    pts[0].x = target.x; pts[0].y = target.y;
    for (let i = 0; i < n - 1; i++) {
      const p1 = pts[i], p2 = pts[i+1];
      const d = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 0.001;
      const l = lengths[i];
      p2.x = p1.x + (p2.x - p1.x) * (l / d);
      p2.y = p1.y + (p2.y - p1.y) * (l / d);
    }
    pts[n-1].x = rootPos.x; pts[n-1].y = rootPos.y;
    for (let i = n - 2; i >= 0; i--) {
      const p1 = pts[i+1], p2 = pts[i];
      const d = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 0.001;
      const l = lengths[i];
      p2.x = p1.x + (p2.x - p1.x) * (l / d);
      p2.y = p1.y + (p2.y - p1.y) * (l / d);
    }
  }
  pts.forEach(p => {
    if (j[p.name]) {
      j[p.name].x = p.x;
      j[p.name].y = p.y;
    }
  });
  return true;
}

// Spring-Bone Physics Dynamic Simulation (Hair, Tail, Cape Dynamics)
function updateSpringBones(pose, velocityX, velocityY, gravity, damping){
  const j = pose && pose.j; const bones = pose && pose.bones || {};
  if (!j || !bones) return;
  const grav = gravity != null ? gravity : 0.4;
  const damp = damping != null ? damping : 0.85;
  const vx = velocityX || 0, vy = velocityY || 0;
  for (const name in bones) {
    const b = bones[name];
    if (b && b.spring && j[name] && b.parent && j[b.parent]) {
      const p = j[name], par = j[b.parent];
      const restDist = b.restDist || Math.hypot(p.x - par.x, p.y - par.y);
      p.vx = ((p.vx || 0) - vx * 0.15) * damp;
      p.vy = ((p.vy || 0) - vy * 0.15 + grav) * damp;
      p.x += p.vx;
      p.y += p.vy;
      const dx = p.x - par.x, dy = p.y - par.y;
      const d = Math.hypot(dx, dy) || 0.001;
      p.x = par.x + dx * (restDist / d);
      p.y = par.y + dy * (restDist / d);
    }
  }
}

// Smooth Radial Falloff Bone Weight Painter for Vector Shapes
// Vector shapes store points on shape.p (legacy callers may use shape.points).
function paintBoneWeightsRadial(shape, boneName, cx, cy, radius, weight){
  const pts = shape && (Array.isArray(shape.p) ? shape.p : (Array.isArray(shape.points) ? shape.points : null));
  if (!shape || !pts) return;
  if (window.AvaRigEditor && typeof window.AvaRigEditor.paintWeights === 'function') {
    window.AvaRigEditor.paintWeights([shape], boneName, cx, cy, radius || 40, weight != null ? weight : 1, { mode: 'max', falloff: 'soft' });
    return;
  }
  if (!shape.boneWeights) shape.boneWeights = {};
  shape.boneWeights[boneName] = shape.boneWeights[boneName] || new Array(pts.length).fill(0);
  const wMap = shape.boneWeights[boneName];
  const r = Math.max(1, radius || 40);
  const targetW = Math.max(0, Math.min(1, weight != null ? weight : 1.0));
  pts.forEach((pt, idx) => {
    const dist = Math.hypot(pt[0] - cx, pt[1] - cy);
    if (dist <= r) {
      const factor = Math.pow(1 - (dist / r), 1.5);
      const curW = +wMap[idx] || 0;
      wMap[idx] = Math.max(curW, +(targetW * factor).toFixed(3));
    }
  });
}

window.__solveFABRIK = solveFABRIK;
window.__updateSpringBones = updateSpringBones;
window.__paintBoneWeightsRadial = paintBoneWeightsRadial;

// Generic CCD IK for arbitrary bone chains (queue 22)
function solveBoneIKLegacy(pose, endName, target, opts){
  opts = opts || {};
  const j=pose&&pose.j; const bones=pose&&pose.bones||{};
  if(!j || !j[endName]) return false;
  // build chain from end to root following parent links
  const chain=[];
  let cur=endName, guard=0;
  while(cur && j[cur] && guard++<50){
    chain.push(cur);
    const b=bones[cur];
    cur = b && b.parent ? b.parent : null;
    if(chain.includes(cur)) break;
  }
  if(chain.length < 2) return false;
  // chain[0]=end, chain[last]=rootmost
  const root = chain[chain.length-1];
  const iterations = Math.max(1, Math.min(40, opts.iterations||20));
  const pole = opts.pole || (pose.poleTargets && pose.poleTargets[endName]) || null;
  for(let it=0; it<iterations; it++){
    // iterate from end's parent down to root (CCD)
    for(let i=1;i<chain.length;i++){
      const pivotName = chain[i];
      const piv=j[pivotName]; const end=j[endName];
      if(!piv||!end) continue;
      const a1=Math.atan2(end.y-piv.y, end.x-piv.x);
      const a2=Math.atan2(target.y-piv.y, target.x-piv.x);
      let da=a2-a1;
      // normalize
      while(da>Math.PI) da-=Math.PI*2; while(da<-Math.PI) da+=Math.PI*2;

      // Enforce rotation limits (queue 22): clamp local angle of the rotated
      // child segment (pivot -> chain[i-1]) relative to the pivot's parent direction.
      const childName = chain[i-1];
      const childMeta = bones[childName];
      if(childMeta && (Number.isFinite(+childMeta.minRot) || Number.isFinite(+childMeta.maxRot))){
        const minA = (Number.isFinite(+childMeta.minRot)?+childMeta.minRot:-180) * Math.PI/180;
        const maxA = (Number.isFinite(+childMeta.maxRot)?+childMeta.maxRot:180) * Math.PI/180;
        const pivotMeta = bones[pivotName] || {};
        const gpName = pivotMeta.parent;
        const gp = gpName ? j[gpName] : null;
        let refAng;
        if(gp && (gp.x!==piv.x || gp.y!==piv.y)){
          refAng = Math.atan2(piv.y-gp.y, piv.x-gp.x);
        } else {
          refAng = Math.atan2((j[childName]?.y||piv.y)-piv.y, (j[childName]?.x||piv.x)-piv.x) - da;
        }
        const curAng = Math.atan2((j[childName]?.y||piv.y)-piv.y, (j[childName]?.x||piv.x)-piv.x);
        let local = curAng + da - refAng;
        while(local>Math.PI) local-=Math.PI*2; while(local<-Math.PI) local+=Math.PI*2;
        const clamped = Math.max(minA, Math.min(maxA, local));
        let da2 = clamped - (curAng - refAng);
        while(da2>Math.PI) da2-=Math.PI*2; while(da2<-Math.PI) da2+=Math.PI*2;
        da = da2;
      }

      const cos=Math.cos(da), sin=Math.sin(da);
      // rotate all joints from end down to pivot child around pivot
      for(let k=0;k<i;k++){
        const n=chain[k]; const p=j[n]; if(!p) continue;
        const dx=p.x-piv.x, dy=p.y-piv.y;
        p.x = piv.x + dx*cos - dy*sin;
        p.y = piv.y + dx*sin + dy*cos;
      }
    }
    // Pole target bias (queue 23, scoped): nudge middle joints toward pole.
    if(pole && chain.length>=3){
      for(let i=1;i<chain.length-1;i++){
        const n=chain[i]; const p=j[n]; const parent=j[chain[i+1]]; const child=j[chain[i-1]];
        if(!p||!parent) continue;
        // rotate p around parent slightly toward pole direction
        const ap=Math.atan2(p.y-parent.y,p.x-parent.x);
        const at=Math.atan2(pole.y-parent.y,pole.x-parent.x);
        let da=at-ap; while(da>Math.PI) da-=Math.PI*2; while(da<-Math.PI) da+=Math.PI*2;
        // only small bias and only if it doesn't worsen end too much
        const beforeEnd = j[endName]; const bd=Math.hypot(beforeEnd.x-target.x,beforeEnd.y-target.y);
        const step = Math.max(-0.18, Math.min(0.18, da*0.12));
        if(Math.abs(step) < 0.001) continue;
        const cos=Math.cos(step), sin=Math.sin(step);
        const dx=p.x-parent.x, dy=p.y-parent.y;
        const nx=parent.x + dx*cos - dy*sin;
        const ny=parent.y + dx*sin + dy*cos;
        const ox=p.x, oy=p.y; p.x=nx; p.y=ny;
        // also rotate descendants between this and end
        for(let k=0;k<i;k++){ const dn=chain[k]; const dp=j[dn]; if(!dp||dn===n) continue; const ddx=dp.x-parent.x, ddy=dp.y-parent.y; dp.x=parent.x+ddx*cos-ddy*sin; dp.y=parent.y+ddx*sin+ddy*cos; }
        const ad=Math.hypot(j[endName].x-target.x,j[endName].y-target.y);
        if(ad > bd + 2.5){ // revert if worse
          // revert
          for(let k=0;k<i;k++){ const dn=chain[k]; const dp=j[dn]; if(!dp) continue; const ddx=dp.x-parent.x, ddy=dp.y-parent.y; dp.x=parent.x+ddx*cos+ddy*sin; dp.y=parent.y-ddx*sin+ddy*cos; }
          p.x=ox; p.y=oy;
        }
      }
    }
    // small convergence check
    const end=j[endName];
    if(Math.hypot(end.x-target.x,end.y-target.y) < 0.5) break;
  }
  // set end exactly toward target if very close? no, keep chain shape
  return true;
}
function solveBoneIK(pose, endName, target, opts){
  opts = opts || {};
  if(typeof window!=='undefined' && window.AvaRigIK && typeof window.AvaRigIK.solve==='function'){
    try{ var res=window.AvaRigIK.solve(pose, endName, target, opts); return !!(res && res.ok); }catch(_){ }
  }
  return solveBoneIKLegacy(pose, endName, target, opts);
}
window.__solveBoneIK = solveBoneIK;

// Envelope / linear-blend skinning for vector points (queue 22, scoped)
// Applies bone movement delta to points based on distance-to-bone-segment weights.
// Optional pointWeightMaps: { boneName: [w0,w1,...] } parallel to points (painted weight map).
function boneEnvelopeDeform(points, poseBefore, poseAfter, opts){
  if(!Array.isArray(points) || !poseBefore || !poseAfter) return points;
  opts = opts || {};
  const jb=poseBefore.j||{}, ja=poseAfter.j||{};
  const bones = Object.assign({}, poseBefore.bones||{}, poseAfter.bones||{});
  const names = Object.keys(bones);
  if(!names.length) return points;
  // build bone segments with before/after
  const segs=[];
  for(const name of names){
    const meta=bones[name]||{};
    const parent=meta.parent;
    const a0=jb[parent], a1=ja[parent], b0=jb[name], b1=ja[name];
    if(!a0||!a1||!b0||!b1) continue;
    segs.push({a0,a1,b0,b1, radius: Math.max(10, +meta.radius||60), name});
  }
  if(!segs.length) return points;
  function distSeg(px,py,ax,ay,bx,by){
    const vx=bx-ax, vy=by-ay, wx=px-ax, wy=py-ay;
    const c1=vx*wx+vy*wy; if(c1<=0) return Math.hypot(px-ax,py-ay);
    const c2=vx*vx+vy*vy; if(c2<=c1) return Math.hypot(px-bx,py-by);
    const t=c1/c2; const ix=ax+vx*t, iy=ay+vy*t; return Math.hypot(px-ix,py-iy);
  }
  const maps = (opts && opts.weightMaps && typeof opts.weightMaps==='object') ? opts.weightMaps : null;
  return points.map((pt, idx)=>{
    if(!pt) return pt;
    const x=+pt[0]||0, y=+pt[1]||0;
    let sx=0, sy=0, sw=0;
    for(const seg of segs){
      const d = distSeg(x,y,seg.a0.x,seg.a0.y,seg.b0.x,seg.b0.y);
      let w = Math.max(0, 1 - (d / seg.radius));
      // painted weight map multiplies geometric weight when present
      if(maps && maps[seg.name] && Number.isFinite(+maps[seg.name][idx])){
        const painted = Math.max(0, Math.min(1, +maps[seg.name][idx]));
        w = w * painted;
      } else if(maps && maps[seg.name]){
        // if a map exists for this bone but no entry, treat as 0 for explicit map mode
        w = 0;
      }
      if(w<=0) continue;
      const w2=w*w;
      // local transform: translate by bone end delta weighted; simple LBS approximation
      const dax=seg.a1.x-seg.a0.x, day=seg.a1.y-seg.a0.y;
      const dbx=seg.b1.x-seg.b0.x, dby=seg.b1.y-seg.b0.y;
      // blend based on projection along segment
      const vx=seg.b0.x-seg.a0.x, vy=seg.b0.y-seg.a0.y;
      const len2=vx*vx+vy*vy || 1;
      const t=Math.max(0,Math.min(1,(((x-seg.a0.x)*vx + (y-seg.a0.y)*vy)/len2)));
      const dx = dax + (dbx-dax)*t;
      const dy = day + (dby-day)*t;
      sx += dx*w2; sy += dy*w2; sw += w2;
    }
    if(sw<=0) return pt;
    const nx = x + sx/sw;
    const ny = y + sy/sw;
    const out = pt.slice();
    out[0]=nx; out[1]=ny;
    // move handles if present
    if(out.length>4){ out[4]=(+out[4]||0) + (nx-x); out[5]=(+out[5]||0) + (ny-y); out[6]=(+out[6]||0) + (nx-x); out[7]=(+out[7]||0) + (ny-y); }
    return out;
  });
}
window.__boneEnvelopeDeform = boneEnvelopeDeform;

function solveIK(pose, which, target){
  // which: 'lHa'|'rHa'|'lFo'|'rFo'
  const map={lHa:['lSh','lEl','lHa'],rHa:['rSh','rEl','rHa'],lFo:['hip','lKn','lFo'],rFo:['hip','rKn','rFo']};
  const [A,B,C]=map[which]; const a=pose.j[A], b=pose.j[B], c=pose.j[C];
  const L1=Math.hypot(b.x-a.x,b.y-a.y)||1, L2=Math.hypot(c.x-b.x,c.y-b.y)||1;
  let dx=target.x-a.x, dy=target.y-a.y; let dist=Math.hypot(dx,dy);
  const max=L1+L2-0.001; if(dist>max){dx=dx/dist*max;dy=dy/dist*max;dist=max}
  if(dist<0.001){dx=0.001;dist=0.001}
  const base=Math.atan2(dy,dx);
  const cosA=Math.max(-1,Math.min(1,(L1*L1+dist*dist-L2*L2)/(2*L1*dist)));
  const ang1=base - Math.acos(cosA);
  const ang2=base + Math.acos(cosA);
  const p1={x:a.x+Math.cos(ang1)*L1,y:a.y+Math.sin(ang1)*L1};
  const p2={x:a.x+Math.cos(ang2)*L1,y:a.y+Math.sin(ang2)*L1};
  // pick solution closer to current joint (natural bend), with knee/arm bias
  const d1=Math.hypot(p1.x-b.x,p1.y-b.y), d2=Math.hypot(p2.x-b.x,p2.y-b.y);
  let pick=(d1<=d2)?p1:p2;
  // bias knees to bend forward (downward on screen) when ambiguous
  if(which==='lFo'||which==='rFo'){const down1=p1.y,down2=p2.y; if(Math.abs(d1-d2)<L1*0.5) pick=(down1>=down2)?p1:p2;}
  // honor explicit pole/bend-direction flag (1 vs -1) for the middle joint
  const poleRaw = pose && pose.pole ? pose.pole[B] : undefined;
  const pole = (poleRaw===-1 || poleRaw==='-1' || poleRaw===false) ? -1 : (poleRaw===1 || poleRaw==='1' || poleRaw===true ? 1 : null);
  if(pole!==null){
    const cross=(px,py)=> (dx*(py-a.y) - dy*(px-a.x)); // cross of A->C and A->B
    const c1=cross(p1.x,p1.y), c2=cross(p2.x,p2.y);
    const eps=1e-6;
    const s1=c1>eps?1:(c1<-eps?-1:0);
    const s2=c2>eps?1:(c2<-eps?-1:0);
    if(s1===pole && s2!==pole) pick=p1;
    else if(s2===pole && s1!==pole) pick=p2;
    else if(s1===pole && s2===pole) pick=(d1<=d2)?p1:p2;
    // if neither matches (degenerate/straight), keep legacy pick
  }
  pose.j[B].x=pick.x; pose.j[B].y=pick.y; pose.j[C].x=a.x+dx; pose.j[C].y=a.y+dy;
}
function moveRigJoint(pose, name, to){
  const j=pose.j; const dx=to.x-j[name].x, dy=to.y-j[name].y;
  const moveAll=(names)=>names.forEach(k=>{j[k].x+=dx;j[k].y+=dy});
  if(name==='head'){moveAll(['head'])}
  else if(name==='neck'){ // move upper body including spine control
    moveAll(['neck','head','spineCtrl','lSh','rSh','lEl','rEl','lHa','rHa']);
  } else if(name==='spineCtrl'){ // bend the spine: drag the control point, upper body follows a little
    j.spineCtrl.x=to.x; j.spineCtrl.y=to.y;
    moveAll(['neck','head','lSh','rSh','lEl','rEl','lHa','rHa']);
    // moveAll already applied full delta; ease the upper body back so the hip stays planted
    for(const k of ['neck','head','lSh','rSh','lEl','rEl','lHa','rHa']){ j[k].x-=dx*0.55; j[k].y-=dy*0.55; }
  } else if(name==='hip'){moveAll(['hip','lKn','rKn','lFo','rFo']);}
  else if(name==='lSh'||name==='rSh'){j[name].x=to.x;j[name].y=to.y;}
  else if(name==='lEl'||name==='rEl'){j[name].x=to.x;j[name].y=to.y;}
  else if(name==='lKn'||name==='rKn'){j[name].x=to.x;j[name].y=to.y;}
  else if(name==='lHa'){solveIK(pose,'lHa',to)}
  else if(name==='rHa'){solveIK(pose,'rHa',to)}
  else if(name==='lFo'){solveIK(pose,'lFo',to)}
  else if(name==='rFo'){solveIK(pose,'rFo',to)}
  else if(name && j[name]){ j[name].x=to.x; j[name].y=to.y; } // custom bone/template joints (queue 26)
  // keep head above neck roughly
  if(name==='neck'){ /* already moved */ }
}
function rigPoseStatusText(){
  if(!isRig(cur.l)) return 'Rig: select a Rig layer to edit pose keys.';
  const f=frames[cur.f]; const keyed=!!(f&&f.rig&&f.rig[cur.l]);
  // find source key frame
  let src=-1; for(let i=cur.f;i>=0;i--){ if(frames[i]&&frames[i].rig&&frames[i].rig[cur.l]){ src=i; break; } }
  if(keyed) return 'Pose key: frame '+(cur.f+1)+' (explicit key).';
  if(src>=0) return 'Pose: inherited from keyframe '+(src+1)+' (no key on frame '+(cur.f+1)+').';
  return 'Pose: using layer default (no key on frame '+(cur.f+1)+').';
}
function syncRigUI(){
  const m=LM[cur.l]; const rig=isRig(cur.l);
  $('rgc').disabled=$('rgw').disabled=$('rgh').disabled=$('rgs').disabled=!rig;
  $('rgk').disabled=$('rgR').disabled=!rig; $('psvPose').disabled=$('pdlPose').disabled=!rig;
  const del=$('rgDelKey'); if(del) del.disabled=!rig;
  const pb=$('rgPole'); if(pb) pb.disabled=!rig;
  if(rig){const p=rigPoseFor(cur.f,cur.l)||m.rig; $('rgc').value=p.stroke||'#16202b'; $('rgw').value=p.width||6; $('rgh').value=p.head||'solid'; $('rgs').value=Math.round((p.scale||1)*100);}
  if(m){$('glowI').value=m.glow||0; $('glowC').value=m.glowC||'#7df9ff';}
  if(window.__syncGlowUI) window.__syncGlowUI();
  const st=$('rigPoseStatus'); if(st) st.textContent=rigPoseStatusText();
  renderPoseList();
  if(window.__renderRigTemplateUI) window.__renderRigTemplateUI();
  if(window.__renderFilterStackUI) window.__renderFilterStackUI();
}
window.__rigPoseStatusText=rigPoseStatusText;
$('rgc').oninput=e=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const p=getEditPose();p.stroke=e.target.value;commitRigPose(p)};
$('rgw').oninput=e=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const p=getEditPose();p.width=+e.target.value||6;commitRigPose(p)};
$('rgh').onchange=e=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const p=getEditPose();p.head=e.target.value;commitRigPose(p)};
$('rgs').oninput=e=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const p=getEditPose();const ns=(+e.target.value||100)/100;const os=p.scale||1;const cxp=p.j.hip.x,cyp=p.j.hip.y;for(const k in p.j){p.j[k].x=cxp+(p.j[k].x-cxp)*ns/os;p.j[k].y=cyp+(p.j[k].y-cyp)*ns/os}p.scale=ns;commitRigPose(p)};
function getEditPose(){const m=LM[cur.l]; if(!isRig(cur.l))return null; let p=frames[cur.f].rig&&frames[cur.f].rig[cur.l]; if(!p){p=rigCopy(rigPoseFor(cur.f,cur.l)||m.rig); setRigPose(cur.f,cur.l,p)} return p}
function commitRigPose(p){setRigPose(cur.f,cur.l,p);LM[cur.l].rig=rigCopy(p); /* update as default for later frames without keys */ if(window.dismissEmptyHint) window.dismissEmptyHint(); sync(); save()}
$('rgk').onclick=()=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const p=getEditPose();setRigPose(cur.f,cur.l,rigCopy(p));flash('Rig pose keyframed at frame '+(cur.f+1));sync();save()};
$('rgR').onclick=()=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const _cur=frames[cur.f]&&frames[cur.f].rig&&frames[cur.f].rig[cur.l];const _tplId=(LM[cur.l]&&LM[cur.l].rigTemplate)||null;const _tplBase=(_cur&&_cur.template)||(LM[cur.l].rig&&LM[cur.l].rig.template)||'';const lib=window.AvaRigTemplates;let _tplKey=(_tplId&&lib&&lib.hasTemplate&&lib.hasTemplate(_tplId))?_tplId:(_tplBase==='quadruped'?'quadruped':(_tplBase==='bones'?'humanoid':'humanoid'));let p=_rigTemplatePose(_tplKey,1);p.stroke=$('rgc').value;p.width=+$('rgw').value||6;p.head=$('rgh').value;setRigPose(cur.f,cur.l,p);LM[cur.l].rig=rigCopy(p);sync();save()};
$('rgDelKey').onclick=()=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const f=frames[cur.f]; if(!f.rig||!f.rig[cur.l]){flash('No pose key on frame '+(cur.f+1));return;} delete f.rig[cur.l]; syncRigUI(); render(); save(); flash('Cleared pose key on frame '+(cur.f+1)+' (using previous/default pose)');};
$('rgi').onclick=()=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;if(pre())return;const n=Math.min(60,Math.max(2,(parseInt(prompt('Frames to interpolate (2-60):','8'),10)||0)));if(n<2)return;const startF=cur.f;const L=cur.l;const startPose=rigCopy(getEditPose());let endF=-1;for(let i=startF+1;i<frames.length;i++){if(frames[i].rig&&frames[i].rig[L]){endF=i;break;}}if(endF<0){flash('No keyed rig pose found ahead');return;}const endPose=rigCopy(frames[endF].rig[L]);const mode=+$('te').value||1;const ease=t=>mode===1?t*t*(3-2*t):mode===2?1-(1-t)*(1-t):t;const gap=endF-startF;const needed=n-1; // interior frames
  const before=window.__captureTimeline ? window.__captureTimeline() : null;
  if(gap>1){
    // Replace existing interior frames with interpolated rig pose keys.
    for(let i=1;i<gap;i++){ const fr=frames[startF+i]; if(!fr.rig) fr.rig={}; fr.rig[L]=rigLerp(startPose,endPose,i/gap); }
    if(window.__commitTimelineScene) window.__commitTimelineScene();
    if(before && window.__pushTimelineHistory) window.__pushTimelineHistory(before, window.__captureTimeline(), 'Interpolate rig poses');
    hist=[];go(startF+1);sync();save();flash('Interpolated '+(gap-1)+' frames between rig poses');
    return;
  }
  const out=[]; for(let i=1;i<=needed;i++){const t=ease(i/(needed+1));const fr=clone(frames[startF]); fr.h=1; const pose=rigLerp(startPose,endPose,t); if(!fr.rig)fr.rig={}; fr.rig[L]=pose; out.push(fr);} 
  frames.splice(startF+1,0,...out);
  if(window.__timelineFramesInsert) window.__timelineFramesInsert(startF+1,needed);
  if(window.__commitTimelineScene) window.__commitTimelineScene();
  if(before && window.__pushTimelineHistory) window.__pushTimelineHistory(before, window.__captureTimeline(), 'Interpolate rig poses');
  hist=[];go(startF+1);sync();save();flash('Interpolated '+out.length+' frames between rig poses');
};

function attachProp(socket){if(!isRig(cur.l))return flash('Select a Rig layer'); if(window.__procBlock&&window.__procBlock())return; if(PSEL<0||!PROPS[PSEL])return flash('Select a prop first'); const p=getEditPose(); p.prop={id:PSEL,socket,rot:+$('str').value||0,size:(+$('stz').value||30)/100,flip:$('stf').checked,pivot:{x:+$('apx').value||0.5,y:+$('apy').value||0.5}}; commitRigPose(p); flash('Prop attached to '+(socket==='rHa'?'right':'left')+' hand');}
$('sockR').onclick=()=>attachProp('rHa');
$('sockL').onclick=()=>attachProp('lHa');
$('sockOff').onclick=()=>{if(!isRig(cur.l))return; if(window.__procBlock&&window.__procBlock())return; const p=getEditPose(); p.prop=null; commitRigPose(p); flash('Prop detached');};
$('thrw').onclick=()=>{if(!isRig(cur.l))return flash('Select a Rig layer'); if(window.__procBlock&&window.__procBlock())return; const p=getEditPose(); if(!p.prop){flash('Attach a prop first');return;} p.prop.released=true; p.prop.init=false; p.prop.spin=0; p.prop.gravity=0.6; p.prop.motion='arc'; const prevPose=rigPoseFor(cur.f-1,cur.l); const curPose=rigPoseFor(cur.f,cur.l)||p; const sock=p.prop.socket||'rHa'; const hand=curPose?.j?.[sock]||{x:W/2,y:H/2}; p.prop.start={x:hand.x,y:hand.y}; p.prop.releaseFrame=cur.f; p.prop.t=0;
  if(prevPose&&curPose&&prevPose.j[sock]&&curPose.j[sock]){ p.prop.v={x:(curPose.j[sock].x-prevPose.j[sock].x)*1.6,y:(curPose.j[sock].y-prevPose.j[sock].y)*1.2 - 2}; }
  else { p.prop.v={x:6,y:-6}; }
  // precompute a nice arc end/height for deterministic frame-based path rendering
  const vx=p.prop.v.x||0, vy=p.prop.v.y||0; p.prop.arc={x0:hand.x,y0:hand.y,x1:hand.x+vx*18,y1:Math.min(H-20,hand.y+Math.max(60,Math.abs(vy)*18)),h:Math.max(40,Math.abs(vy)*18+30),dur:24};
  commitRigPose(p); flash('Prop thrown - arc motion active (uses AvA parabolic path)'); save();};

$('rgFlip').onclick=()=>{if(!isRig(cur.l))return flash('Select a Rig layer'); if(window.__procBlock&&window.__procBlock())return; const p=getEditPose(); const cxp=p.j.hip.x; const mirrorX=k=>p.j[k].x=cxp-(p.j[k].x-cxp);
  // swap left/right
  const pairs=[['lSh','rSh'],['lEl','rEl'],['lHa','rHa'],['lKn','rKn'],['lFo','rFo']];
  pairs.forEach(([l,r])=>{const lx=p.j[l].x,ly=p.j[l].y; p.j[l].x=p.j[r].x; p.j[l].y=p.j[r].y; p.j[r].x=lx; p.j[r].y=ly;});
  ['head','neck','spineCtrl','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'].forEach(k=>{ if(p.j[k]) mirrorX(k); });
  if(p.prop){p.prop.socket = p.prop.socket==='rHa'?'lHa':'rHa'; p.prop.flip=!p.prop.flip;}
  commitRigPose(p); flash('Pose flipped');};

$('rgDup').onclick=()=>{if(!isRig(cur.l))return flash('Select a Rig layer'); if(window.__procBlock&&window.__procBlock())return; const src=LM[cur.l]; const pose=rigCopy(rigPoseFor(cur.f,cur.l)||src.rig);
  // offset a bit
  for(const k in pose.j){pose.j[k].x += 40; pose.j[k].y += 10;}
  const colors=['#1f6feb','#e5484d','#f5a524','#46a758','#6e56cf','#111827'];
  const color=colors[(LM.filter(m=>(m.type==='rig'||m.type==='bone')).length)%colors.length];
  pose.stroke=color;
  const L={n:'Rig '+(LM.filter(m=>(m.type==='rig'||m.type==='bone')).length+1),v:1,o:1,type:'rig',rig:rigCopy(pose),glow:0,glowC:color};
  if(window.__timelineLayerRemap)window.__timelineLayerRemap(cur.l+1,1);
  LM.splice(cur.l+1,0,L);
  frames.forEach(f=>{f.c.splice(cur.l+1,0,mk()); if(!f.rig)f.rig={}; const nr={}; for(const k in f.rig){const ki=+k; nr[ki>=cur.l+1?ki+1:ki]=f.rig[k];} f.rig=nr; f.rig[cur.l+1]=rigCopy(pose);});
  cur.l++; hist=[]; sync(); flash('Rig duplicated');};

let LAST_POLE_JOINT='rEl';
function poleJointFor(name){
  const map={lHa:'lEl',lEl:'lEl',rHa:'rEl',rEl:'rEl',lFo:'lKn',lKn:'lKn',rFo:'rKn',rKn:'rKn'};
  return map[name]||null;
}
function limbEndForPole(poleJoint){
  return ({lEl:'lHa',rEl:'rHa',lKn:'lFo',rKn:'rFo'})[poleJoint]||null;
}
function flipRigBend(jointName){
  if(!isRig(cur.l)) return flash('Select a Rig layer first');
  if(window.__procBlock&&window.__procBlock()) return false;
  const pj=poleJointFor(jointName||LAST_POLE_JOINT);
  if(!pj){ flash('Pick a hand, foot, elbow, or knee first'); return false; }
  const pose=getEditPose();
  pushH(); // capture pre-change state for undo
  if(!pose.pole) pose.pole={lEl:1,rEl:1,lKn:1,rKn:1};
  pose.pole[pj] = (pose.pole[pj]===-1)?1:-1;
  LAST_POLE_JOINT=pj;
  const end=limbEndForPole(pj);
  if(end && pose.j[end]) solveIK(pose, end, {x:pose.j[end].x, y:pose.j[end].y});
  if(window.__upgradePinsApply) window.__upgradePinsApply(pose);
  commitRigPose(pose);
  render();
  const label={lEl:'left elbow',rEl:'right elbow',lKn:'left knee',rKn:'right knee'}[pj]||pj;
  flash('Bend flipped: '+label);
  return true;
}
window.__flipRigBend=flipRigBend;
window.__poleJointFor=poleJointFor;
window.__setLastPoleJoint=(name)=>{ const pj=poleJointFor(name); if(pj) LAST_POLE_JOINT=pj; };
window.__limbEndForPole=limbEndForPole;
const _rgPole=$('rgPole'); if(_rgPole) _rgPole.onclick=()=>flipRigBend();

/* Rig presets/templates (queue 26; pass 2 library delegates to js/app/52-rig-templates.js) */
const RIG_TEMPLATES={ humanoid:{label:'Humanoid',make:(sc)=>defRig(sc||1)}, quadruped:{label:'Quadruped',make:(sc)=>defQuadruped(sc||1)} };
function _rigTemplateLibDeps(){ return {W:W,H:H,defRig:defRig,defQuadruped:defQuadruped}; }
function _rigTemplateKey(kind){
  const lib=window.AvaRigTemplates;
  if(typeof kind==='string' && kind && ((lib&&lib.hasTemplate&&lib.hasTemplate(kind)) || RIG_TEMPLATES[kind])) return kind;
  return 'humanoid';
}
function _rigTemplateLabel(key){
  const lib=window.AvaRigTemplates;
  if(lib&&lib.labelFor) try{ return lib.labelFor(key); }catch(_){}
  return (RIG_TEMPLATES[key]&&RIG_TEMPLATES[key].label)||'Humanoid';
}
function _rigTemplatePose(key, sc){
  const k=_rigTemplateKey(key), lib=window.AvaRigTemplates;
  if(lib&&lib.hasTemplate&&lib.hasTemplate(k)&&lib.poseFor){
    const p=lib.poseFor(k, sc||1, _rigTemplateLibDeps());
    if(p) return p;
  }
  if(k==='quadruped') return defQuadruped(sc||1);
  return defRig(sc||1);
}
function addRigTemplate(kind){
  if(window._sceneIsProcedural&&window._sceneIsProcedural()){ window.__procSceneWarn&&window.__procSceneWarn(); return null; }
  if(window.__procBlock&&window.__procBlock()) return null;
  const key=_rigTemplateKey(kind);
  const label=_rigTemplateLabel(key);
  const nRig=LM.filter(m=>m&&(m.type==='rig'||m.type==='bone')).length;
  const r=_rigTemplatePose(key, 1);
  const dx=nRig===0?0:(nRig%2===1?1:-1)*Math.ceil(nRig/2)*Math.min(W,H)*0.18;
  for(const k in r.j) r.j[k].x+=dx;
  const lib=window.AvaRigTemplates;
  const bmeta=(lib&&lib.getBuiltin)?lib.getBuiltin(key):null;
  const glowC=(bmeta&&bmeta.glowC)||(key==='quadruped'?'#46a758':'#7df9ff');
  const L={n:label+' '+(nRig+1),v:1,o:1,type:'rig',rig:rigCopy(r),glow:0,glowC:glowC,rigTemplate:key};
  if(window.__timelineLayerRemap)window.__timelineLayerRemap(cur.l+1,1);
  if(window.__upgradeRemap)window.__upgradeRemap(cur.l+1,1);
  LM.splice(cur.l+1,0,L);
  frames.forEach(f=>{ f.c.splice(cur.l+1,0,mk()); if(!f.rig)f.rig={}; const nr={}; for(const k in f.rig){ const ki=+k; nr[ki>=cur.l+1?ki+1:ki]=f.rig[k]; } f.rig=nr; f.rig[cur.l+1]=rigCopy(r); });
  cur.l++; hist=[]; sync(); if(typeof setTool==='function')setTool('move'); if(window.dismissEmptyHint)window.dismissEmptyHint();
  flash(label+' rig template added ('+(nRig+1)+' rig layer'+(nRig===0?'':'s')+')');
  return L;
}
window.__addRigTemplate=addRigTemplate;
const _rgHuman=document.getElementById('rgHuman'); if(_rgHuman) _rgHuman.onclick=()=>addRigTemplate('humanoid');
const _rgQuad=document.getElementById('rgQuad'); if(_rgQuad) _rgQuad.onclick=()=>addRigTemplate('quadruped');

/* Pose library copy/paste + export (queue 26) */
const POSE_CLIP_KEY='flipbook.poseClip.v1';
function copyRigPose(){
  if(!isRig(cur.l)){ flash('Select a Rig layer first'); return false; }
  if(window.__procBlock&&window.__procBlock()) return false;
  const p=rigCopy(getEditPose());
  window.__poseClipboard=p;
  try{ localStorage.setItem(POSE_CLIP_KEY, JSON.stringify(p)); }catch(_){}
  try{ if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(JSON.stringify({format:'flipbook-pose',version:1,pose:p})).catch(()=>{}); }catch(_){}
  flash('Pose copied (paste on any rig layer)');
  return true;
}
function pasteRigPose(){
  if(!isRig(cur.l)){ flash('Select a Rig layer first'); return false; }
  if(window.__procBlock&&window.__procBlock()) return false;
  let src=window.__poseClipboard;
  if(!src||!src.j){ try{ const t=localStorage.getItem(POSE_CLIP_KEY); const o=t?JSON.parse(t):null; if(o&&o.j)src=o; }catch(_){} }
  if(!src||!src.j){ flash('No copied pose yet - use Copy pose first'); return false; }
  const pose=rigCopy(src);
  const curp=getEditPose();
  normalizePoseToRigScale(pose, curp);
  pose.stroke=curp.stroke; pose.width=curp.width; pose.head=curp.head;
  const dx=curp.j.hip.x-pose.j.hip.x, dy=curp.j.hip.y-pose.j.hip.y;
  for(const k in pose.j){ pose.j[k].x+=dx; pose.j[k].y+=dy; }
  commitRigPose(pose);
  flash('Pose pasted from clipboard');
  return true;
}
window.__copyRigPose=copyRigPose;
window.__pasteRigPose=pasteRigPose;
const _pcp=document.getElementById('pcyPose'); if(_pcp) _pcp.onclick=()=>copyRigPose();
const _pps=document.getElementById('ppsPose'); if(_pps) _pps.onclick=()=>pasteRigPose();
function applyRigPoseData(src){
  if(!isRig(cur.l)){ flash('Select a Rig layer first'); return false; }
  if(window.__procBlock&&window.__procBlock()) return false;
  let pose=null;
  if(src&&src.d&&src.d.j) pose=src.d.template||src.d.bones||src.d.poleTargets?rigCopy(src.d):rigCopy(src.d);
  else if(src&&src.d===null&&src.n && typeof makeNamedPose==='function'){ const np=makeNamedPose(src.n); if(np&&np.d&&np.d.j) pose=rigCopy(np.d); }
  else if(src&&src.j) pose=rigCopy(src);
  else if(typeof src==='string' && typeof makeNamedPose==='function'){ const np=makeNamedPose(src); if(np&&np.d&&np.d.j) pose=rigCopy(np.d); }
  if(!pose||!pose.j){ flash('Pose data unavailable'); return false; }
  const curp=getEditPose();
  normalizePoseToRigScale(pose,curp);
  pose.stroke=curp.stroke; pose.width=curp.width; pose.head=curp.head;
  const dx=curp.j.hip.x-pose.j.hip.x, dy=curp.j.hip.y-pose.j.hip.y;
  for(const k in pose.j){ pose.j[k].x+=dx; pose.j[k].y+=dy; }
  commitRigPose(pose); return true;
}
window.applyPose=applyRigPoseData;

function poseLibraryExportObject(){
  const presets={};
  for(const p of (Array.isArray(POSES)?POSES:[])){
    const n=p&&p.n; if(!n) continue;
    let d=p.d?rigCopy(p.d):null;
    if(!d){ try{ d=p.d?rigCopy(p.d):rigCopy(makePose(n)); }catch(_){ d=defRig(1); } }
    presets[n]=d;
  }
  const templateRefs={}; const templateIds={};
  const _lib=window.AvaRigTemplates;
  for(const p of (Array.isArray(POSES)?POSES:[])){
    const n=p&&p.n; if(!n||!presets[n]) continue;
    const d=presets[n]; if(d&&d.template) templateRefs[n]=d.template; if(d&&d.bones&&Object.keys(d.bones).length) templateRefs[n]=(templateRefs[n]||'custom')+':'+Object.keys(d.bones).length+'bones';
    if(p.templateRef && _lib && _lib.hasTemplate && _lib.hasTemplate(p.templateRef)) templateIds[n]=p.templateRef;
  }
  const templates=(_lib&&_lib.getCustom)?_lib.getCustom():[];
  return {format:'flipbook-pose-library',version:1,poseLibrary:{presets,meta:{app:'Flipbook Studio',standingHeight:Math.min(W,H)*0.18*3.1,templateRefs,templateIds},templates}};
}
function exportPoseLibrary(){
  try{
    const obj=poseLibraryExportObject();
    const blob=new Blob([JSON.stringify(obj,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='pose-library.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    flash('Pose library exported ('+Object.keys(obj.poseLibrary.presets).length+' poses)');
    return obj;
  }catch(e){ console.error(e); flash('Pose library export failed'); return null; }
}
window.__poseLibraryExportObject=poseLibraryExportObject;
window.__exportPoseLibrary=exportPoseLibrary;
const _pexp=document.getElementById('pexpPose'); if(_pexp) _pexp.onclick=()=>exportPoseLibrary();

/* Pose presets */
let POSES=[
  {n:'Idle',d:null},{n:'Walk Contact',d:null},{n:'Walk Pass',d:null},{n:'Walk Contact B',d:null},{n:'Walk Pass B',d:null},{n:'Run',d:null},{n:'Run Pass',d:null},{n:'Guard',d:null},{n:'Crouch',d:null},{n:'Wind-Up',d:null},{n:'Punch',d:null},{n:'Uppercut',d:null},{n:'Flying Kick',d:null},{n:'Knockback',d:null},
  {n:'Neutral',d:null},{n:'Tucked Flip',d:null},{n:'Landing Crouch',d:null},{n:'Hover Guard',d:null}
];
function makePose(name){ // built-in poses relative to canvas (normalized to s=min(W,H)*0.18)
  const cx=W/2,cy=H/2,s=Math.min(W,H)*0.18; const b=defRig(1); const J=b.j;
  if(name==='Walk Contact'||name==='Walk Pass'||name==='Walk Contact B'||name==='Walk Pass B'){
    const pass=name.indexOf('Pass')>=0, flipB=/\sB$/.test(name);
    const dJ=defRig(1).j; // default segment lengths stay exact
    const put=(k,x,y)=>{ if(J[k]){ J[k].x=cx+x*s; J[k].y=cy+y*s; } };
    const moveBy=(k,dx,dy)=>{ J[k].x+=dx*s; J[k].y+=dy*s; };
    // torso: hip and spine keep default bone lengths (hip->spineCtrl, spineCtrl->neck, neck->head)
    const hipY=pass?-0.12:-0.06;
    put('hip',0,hipY);
    ['lKn','rKn','lFo','rFo'].forEach(k=>moveBy(k,0,hipY-(dJ.hip.y-cy)/s));
    if(pass){ put('spineCtrl',0.031,-0.569); put('neck',0.075,-1.067); put('head',0.127,-1.564); }
    else { put('spineCtrl',0.030,-0.509); put('neck',0.082,-1.006); put('head',0.152,-1.501); }
    // 3/4 side shoulders ride rigidly on the neck; elbows/hands move with shoulders
    put('lSh',(J.neck.x-cx)/s-0.18,(J.neck.y-cy)/s+0.05);
    put('rSh',(J.neck.x-cx)/s+0.18,(J.neck.y-cy)/s+0.05);
    const lDX=J.lSh.x-dJ.lSh.x, lDY=J.lSh.y-dJ.lSh.y;
    ['lEl','lHa'].forEach(k=>{ J[k].x+=lDX; J[k].y+=lDY; });
    const rDX=J.rSh.x-dJ.rSh.x, rDY=J.rSh.y-dJ.rSh.y;
    ['rEl','rHa'].forEach(k=>{ J[k].x+=rDX; J[k].y+=rDY; });
    // knees bend forward (+x) for a side-view walk facing right
    b.pole={lEl:1,rEl:-1,lKn:-1,rKn:-1};
    b.facing=flipB?-1:1;
    const solveT=(end,tx,ty)=>solveIK(b,end,{x:cx+tx*s,y:cy+ty*s});
    if(pass){ solveT('lHa',-0.26,0.12); solveT('rHa',0.34,0.04); solveT('lFo',0.20,1.00); solveT('rFo',0.02,1.35); }
    else { solveT('lHa',0.58,-0.10); solveT('rHa',-0.38,-0.12); solveT('lFo',-0.46,1.30); solveT('rFo',0.48,1.35); }
    if(flipB){
      const cxp=J.hip.x;
      [['lSh','rSh'],['lEl','rEl'],['lHa','rHa'],['lKn','rKn'],['lFo','rFo']].forEach(([l,r])=>{const lx=J[l].x,ly=J[l].y;J[l].x=J[r].x;J[l].y=J[r].y;J[r].x=lx;J[r].y=ly;});
      ['head','neck','spineCtrl','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'].forEach(k=>{ if(J[k]) J[k].x=cxp-(J[k].x-cxp); });
    }
    return b;
  }
  // All other built-ins are authored as dynamic side/3-4 profile joint targets facing
  // right and solved with the default humanoid's exact bone lengths, so no preset
  // ever stretches a limb. Mid targets only choose the knee/elbow bend side.
  const ref=defRig(1), rj=ref.j;
  const defHip={x:rj.hip.x,y:rj.hip.y};
  const build=(spec)=>{
    const p=defRig(1), j=p.j, raw={};
    const hipN=spec.j.hip||[0,-0.09];
    const tx=(cx+hipN[0]*s)-defHip.x, ty=(cy+hipN[1]*s)-defHip.y;
    for(const k of Object.keys(rj)) raw[k]={x:rj[k].x+tx,y:rj[k].y+ty};
    for(const k of Object.keys(spec.j)){ const xy=spec.j[k]; if(raw[k]) raw[k]={x:cx+xy[0]*s,y:cy+xy[1]*s}; }
    const segLen=(a,b)=>Math.hypot(rj[a].x-rj[b].x,rj[a].y-rj[b].y);
    const place=(root,k,target)=>{
      const R=j[root], L=segLen(root,k);
      let dx=target.x-R.x,dy=target.y-R.y,d=Math.hypot(dx,dy);
      if(d<1e-4){ dx=rj[k].x-rj[root].x; dy=rj[k].y-rj[root].y; d=Math.hypot(dx,dy)||1; }
      j[k]={x:R.x+dx/d*L, y:R.y+dy/d*L};
    };
    j.hip={x:raw.hip.x,y:raw.hip.y};
    place('hip','spineCtrl',raw.spineCtrl);
    place('spineCtrl','neck',raw.neck);
    place('neck','head',raw.head);
    // shoulder width/offset across the chest (narrow = side profile, wider = 3/4),
    // oriented perpendicular to the spine so tucked/inverted poses stay anatomical
    const sh=spec.sh||[0.35,0.102], shx=sh[0]*s, shy=sh[1]*s;
    let ux=j.neck.x-j.spineCtrl.x, uy=j.neck.y-j.spineCtrl.y, ul=Math.hypot(ux,uy)||1;
    ux/=ul; uy/=ul;
    let px=-uy, py=ux;
    // optional shoulder roll (radians) lets a pose drop one shoulder into a coil
    if(spec.shRoll){ const cr=Math.cos(spec.shRoll), sr=Math.sin(spec.shRoll); const qx=px*cr-py*sr, qy=px*sr+py*cr; px=qx; py=qy; }
    j.lSh={x:j.neck.x-px*shx-ux*shy, y:j.neck.y-py*shx-uy*shy};
    j.rSh={x:j.neck.x+px*shx-ux*shy, y:j.neck.y+py*shx-uy*shy};
    const pole={};
    const crossFor=(root,mid,end)=>{
      const A=raw[root],B=raw[mid],C=raw[end];
      const dx=C.x-A.x,dy=C.y-A.y; const cr=dx*(B.y-A.y)-dy*(B.x-A.x);
      return cr>1e-6?1:(cr<-1e-6?-1:0);
    };
    const solve=(root,mid,end,defP)=>{
      const L1=segLen(root,mid),L2=segLen(mid,end);
      let pl=(spec.pole&&spec.pole[mid]);
      if(!pl && spec.j[mid]) pl=crossFor(root,mid,end);
      if(!pl) pl=defP;
      pole[mid]=pl;
      const a=j[root], t=raw[end];
      let dx=t.x-a.x,dy=t.y-a.y,dist=Math.hypot(dx,dy);
      const max=L1+L2-0.001;
      if(dist>max){dx=dx/dist*max;dy=dy/dist*max;dist=max;}
      if(dist<0.001){dx=0.001;dy=0;dist=0.001;}
      const base=Math.atan2(dy,dx);
      const cosA=Math.max(-1,Math.min(1,(L1*L1+dist*dist-L2*L2)/(2*L1*dist)));
      const off=Math.acos(cosA);
      const p1={x:a.x+Math.cos(base-off)*L1,y:a.y+Math.sin(base-off)*L1};
      const p2={x:a.x+Math.cos(base+off)*L1,y:a.y+Math.sin(base+off)*L1};
      const cr1=dx*(p1.y-a.y)-dy*(p1.x-a.x), cr2=dx*(p2.y-a.y)-dy*(p2.x-a.x);
      const s1=cr1>1e-6?1:(cr1<-1e-6?-1:0), s2=cr2>1e-6?1:(cr2<-1e-6?-1:0);
      let pick=p1;
      if(s1===pl&&s2!==pl) pick=p1; else if(s2===pl&&s1!==pl) pick=p2;
      j[mid]={x:pick.x,y:pick.y};
      j[end]={x:a.x+dx,y:a.y+dy};
    };
    solve('lSh','lEl','lHa',1); solve('rSh','rEl','rHa',-1);
    solve('hip','lKn','lFo',1); solve('hip','rKn','rFo',-1);
    p.pole=pole;
    p.facing=spec.facing===-1?-1:1;
    return p;
  };
  // Side/3-4 profile presets facing right. x = forward, y = down; ground line ≈ y 1.36.
  const specs={
    'Neutral':{sh:[0.17,0.05],j:{
      hip:[0,-0.09],spineCtrl:[0.02,-0.53],neck:[0.05,-1.03],head:[0.12,-1.52],
      lKn:[-0.05,0.68],lFo:[-0.22,1.36],rKn:[0.30,0.65],rFo:[0.28,1.34],
      lEl:[-0.24,-0.42],lHa:[-0.33,0.10],rEl:[0.36,-0.48],rHa:[0.52,-0.02]}},
    'Idle':{sh:[0.18,0.05],j:{
      hip:[-0.10,-0.10],spineCtrl:[-0.05,-0.54],neck:[0.03,-1.04],head:[0.14,-1.53],
      lKn:[-0.06,0.66],lFo:[-0.08,1.36],rKn:[0.36,0.60],rFo:[0.42,1.34],
      lEl:[-0.36,-0.45],lHa:[-0.48,-0.02],rEl:[0.42,-0.52],rHa:[0.58,-0.14]}},
    'Run':{sh:[0.17,0.04],j:{
      hip:[0,-0.02],spineCtrl:[0.10,-0.43],neck:[0.28,-0.85],head:[0.48,-1.28],
      lKn:[-0.30,0.72],lFo:[-0.98,0.55],rKn:[0.72,-0.30],rFo:[0.55,0.37],
      lEl:[0.66,-0.51],lHa:[0.62,-1.05],rEl:[-0.15,-0.93],rHa:[-0.25,-0.40]}},
    'Run Pass':{sh:[0.17,0.04],j:{
      hip:[0,0.00],spineCtrl:[0.08,-0.42],neck:[0.20,-0.86],head:[0.34,-1.32],
      lKn:[0.10,0.66],lFo:[0.02,1.36],rKn:[0.70,0.25],rFo:[0.08,0.55],
      lEl:[-0.58,-0.99],lHa:[-0.42,-0.48],rEl:[0.62,-0.29],rHa:[0.95,-0.72]}},
    'Guard':{sh:[0.17,0.04],j:{
      hip:[-0.08,0.03],spineCtrl:[-0.02,-0.39],neck:[0.08,-0.88],head:[0.18,-1.36],
      lKn:[-0.18,0.66],lFo:[-0.50,1.34],rKn:[0.34,0.54],rFo:[0.36,1.35],
      lEl:[0.42,-0.46],lHa:[0.38,-1.00],rEl:[0.72,-0.41],rHa:[0.80,-0.95]}},
    'Crouch':{sh:[0.17,0.04],j:{
      hip:[-0.05,0.30],spineCtrl:[0.08,-0.10],neck:[0.24,-0.55],head:[0.40,-1.00],
      lKn:[-0.20,0.62],lFo:[-0.55,1.30],rKn:[0.55,0.28],rFo:[0.42,1.34],
      lEl:[-0.30,-0.45],lHa:[-0.62,-0.12],rEl:[0.55,-0.20],rHa:[0.95,0.05]}},
    'Wind-Up':{sh:[0.17,0.04],shRoll:-0.38,j:{
      hip:[-0.22,-0.04],spineCtrl:[-0.46,-0.34],neck:[-0.62,-0.80],head:[-0.42,-1.28],
      lKn:[-0.32,0.55],lFo:[-0.58,1.32],rKn:[0.26,0.58],rFo:[0.22,1.34],
      lEl:[-0.40,-0.20],lHa:[0.08,-0.30],rEl:[-0.98,-0.82],rHa:[-0.96,-0.48]}},
    'Punch':{sh:[0.17,0.04],j:{
      hip:[0.00,0.02],spineCtrl:[0.20,-0.36],neck:[0.42,-0.78],head:[0.62,-1.23],
      lKn:[-0.25,0.65],lFo:[-0.55,1.33],rKn:[0.50,0.62],rFo:[0.55,1.34],
      lEl:[-0.35,-0.80],lHa:[-0.20,-0.30],rEl:[1.15,-0.76],rHa:[1.80,-0.72]}},
    'Uppercut':{sh:[0.17,0.04],j:{
      hip:[0.06,-0.06],spineCtrl:[0.04,-0.50],neck:[-0.02,-1.00],head:[0.10,-1.48],
      lKn:[-0.16,0.60],lFo:[-0.46,1.34],rKn:[0.46,0.55],rFo:[0.40,1.35],
      lEl:[-0.55,-0.60],lHa:[-0.52,-0.20],rEl:[0.68,-1.32],rHa:[0.70,-1.86]}},
    'Flying Kick':{sh:[0.17,0.04],j:{
      hip:[-0.05,0.00],spineCtrl:[-0.22,-0.38],neck:[-0.40,-0.82],head:[-0.52,-1.29],
      lKn:[0.12,0.52],lFo:[-0.55,0.62],rKn:[0.66,0.06],rFo:[1.44,0.26],
      lEl:[-0.95,-0.72],lHa:[-1.35,-0.35],rEl:[0.05,-0.85],rHa:[0.45,-1.25]}},
    'Knockback':{sh:[0.17,0.04],j:{
      hip:[-0.30,0.05],spineCtrl:[-0.52,-0.28],neck:[-0.72,-0.70],head:[-0.86,-1.17],
      lKn:[0.40,0.42],lFo:[0.85,0.90],rKn:[0.18,-0.12],rFo:[0.58,0.05],
      lEl:[-1.15,-0.45],lHa:[-1.45,-0.15],rEl:[-0.12,-1.02],rHa:[0.20,-1.10]}},
    'Tucked Flip':{sh:[0.17,0.04],j:{
      hip:[0.02,-0.55],spineCtrl:[0.32,-0.23],neck:[0.14,0.25],head:[-0.15,0.35],
      lKn:[-0.53,-0.13],lFo:[-0.05,-0.50],rKn:[-0.43,-0.05],rFo:[-0.03,-0.46],
      lEl:[0.02,-0.30],lHa:[-0.45,-0.02],rEl:[-0.58,0.10],rHa:[-0.30,-0.28]}},
    'Landing Crouch':{sh:[0.17,0.04],j:{
      hip:[0.02,0.34],spineCtrl:[0.16,0.02],neck:[0.32,-0.38],head:[0.52,-0.80],
      lKn:[-0.10,0.70],lFo:[-0.62,1.26],rKn:[0.70,0.45],rFo:[0.50,1.34],
      lEl:[-0.02,-0.75],lHa:[-0.45,-0.35],rEl:[0.62,0.05],rHa:[0.65,0.62]}},
    'Hover Guard':{sh:[0.17,0.04],j:{
      hip:[0.00,0.04],spineCtrl:[0.10,-0.32],neck:[0.26,-0.76],head:[0.44,-1.20],
      lKn:[0.62,0.46],lFo:[0.08,0.82],rKn:[0.78,0.16],rFo:[0.44,0.74],
      lEl:[0.36,-0.36],lHa:[0.42,-0.98],rEl:[0.76,-0.34],rHa:[0.86,-0.90]}}
  };
  if(specs[name]) return build(specs[name]);
  return b;
}
function normalizePoseToRigScale(pose, refPose, opts={}){
  try{
    // Use limb lengths (stable across sit/crouch poses) to detect old under-scaled imports.
    const segs=[['hip','lKn'],['lKn','lFo'],['hip','rKn'],['rKn','rFo'],['neck','hip'],['lSh','lEl'],['lEl','lHa'],['rSh','rEl'],['rEl','rHa']];
    const avg=(p)=>{
      let n=0,sum=0; for(const [a,b] of segs){ const A=p.j[a],B=p.j[b]; if(!A||!B) continue; const d=Math.hypot(A.x-B.x,A.y-B.y); if(d>0){sum+=d;n++;} }
      return n?sum/n:0;
    };
    const ps=avg(pose), rs=avg(refPose);
    if(!ps || !rs) return pose;
    const ratio = rs / ps;
    const force = !!opts.force;
    // Rescale poses that are clearly the wrong size in either direction (tiny legacy
    // imports or poses authored on a much larger/smaller canvas). Near-matches are left
    // alone so intentional squashed/stretched poses are not disturbed.
    if(!force && ratio >= 0.8 && ratio <= 1.25) return pose;
    if(!force && (ratio < 0.2 || ratio > 5)) return pose;
    if(force && ratio > 0.92 && ratio < 1.08) return pose;
    if(force && (ratio < 0.2 || ratio > 5)) return pose;
    const cx=pose.j.hip.x, cy=pose.j.hip.y;
    for(const k in pose.j){
      pose.j[k].x = cx + (pose.j[k].x-cx) * ratio;
      pose.j[k].y = cy + (pose.j[k].y-cy) * ratio;
    }
    pose.scale = (pose.scale||1) * ratio;
  }catch(e){}
  return pose;
}
function renderPoseList(){const g=$('poses');g.innerHTML='';POSES.forEach((p,i)=>{const b=document.createElement('button');b.textContent=p.n;b.title='Apply pose'+(p.templateRef?' ('+((window.AvaRigTemplates&&window.AvaRigTemplates.labelFor)?window.AvaRigTemplates.labelFor(p.templateRef):p.templateRef)+')':'');b.dataset.coachPose=({Neutral:'neutral',Idle:'neutral','Tucked Flip':'tuckedFlip','Flying Kick':'flyingKick',Punch:'flyingKick','Landing Crouch':'landingCrouch',Knockback:'landingCrouch','Hover Guard':'hoverGuard',Guard:'hoverGuard'})[p.n]||'';b.addEventListener('click',()=>{if(b.dataset.coachPose){directorPose=b.dataset.coachPose;if(window.__directorClearFeedback)window.__directorClearFeedback();updateCoachHighlights()}});b.onclick=()=>{if(!isRig(cur.l))return flash('Select a Rig layer first');if(window.__procBlock&&window.__procBlock())return;const pose=p.d?rigCopy(p.d):makePose(p.n);const curp=getEditPose();const before=JSON.stringify([pose.j.head&&pose.j.head.y,pose.j.lFo&&pose.j.lFo.y,pose.j.rFo&&pose.j.rFo.y]); normalizePoseToRigScale(pose, curp); const after=JSON.stringify([pose.j.head&&pose.j.head.y,pose.j.lFo&&pose.j.lFo.y,pose.j.rFo&&pose.j.rFo.y]); if(p.d && before!==after){ p.d = rigCopy(pose); save(); }
  pose.stroke=curp.stroke;pose.width=curp.width;pose.head=curp.head; // keep style
  // scale/translate pose to current hip position
  const dx=curp.j.hip.x-pose.j.hip.x, dy=curp.j.hip.y-pose.j.hip.y; for(const k in pose.j){pose.j[k].x+=dx;pose.j[k].y+=dy}
  commitRigPose(pose);const _lib=window.AvaRigTemplates;if(p.templateRef&&_lib&&_lib.hasTemplate&&_lib.hasTemplate(p.templateRef)){if(LM[cur.l])LM[cur.l].rigTemplate=p.templateRef;save();}};g.appendChild(b);});updateCoachHighlights()}
$('psvPose').onclick=()=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const n=prompt('Pose name:','Pose '+(POSES.length+1)); if(!n)return; const _entry={n:n.slice(0,24),d:rigCopy(getEditPose())}; const _pr=LM[cur.l]&&LM[cur.l].rigTemplate; const _lib=window.AvaRigTemplates; if(_pr&&_lib&&_lib.hasTemplate&&_lib.hasTemplate(_pr))_entry.templateRef=_pr; POSES.push(_entry);renderPoseList();save();};
$('pdlPose').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(!POSES.length)return;const n=prompt('Delete pose name (exact):'); const i=POSES.findIndex(p=>p.n===n); if(i<0)return flash('Pose not found'); POSES.splice(i,1);renderPoseList();save();};
function mapImportedPosePreset(name, src, meta={}){
  const tplRef=(meta&&meta.templateIds&&typeof meta.templateIds[name]==='string')?meta.templateIds[name]:null;
  const withRef=(out)=>{ if(tplRef&&window.AvaRigTemplates&&window.AvaRigTemplates.hasTemplate&&window.AvaRigTemplates.hasTemplate(tplRef)) out.templateRef=tplRef; return out; };
  // Full exported pose object (rigCopy format, including template/bones/poleTargets) - preserve rig assets (queue 26)
  if(src && src.j && typeof src.j==='object' && src.j.hip){
    const full=rigCopy(src);
    if(!full.j.spineCtrl && full.j.neck && full.j.hip){ full.j.spineCtrl={x:(full.j.neck.x+full.j.hip.x)/2,y:(full.j.neck.y+full.j.hip.y)/2}; }
    normalizePoseToRigScale(full, defRig(1));
    return withRef({n:String(name||'Imported Pose').slice(0,40), d:full});
  }
  const base=isRig(cur.l)?rigCopy(getEditPose()):defRig(1);
  const hip0 = (src && src.hip) ? src.hip : {x:0,y:0};
  const origin = (base && base.j && base.j.hip) ? {x:base.j.hip.x, y:base.j.hip.y} : {x:W/2,y:H/2+20};
  // Scale to match app rig proportions. Source meta.standingHeight is full body height (head-to-foot) in source units.
  const def=defRig(1);
  const defHeight = Math.abs(((def.j.lFo.y + def.j.rFo.y)/2) - def.j.head.y) || 320;
  const srcHeight = +meta.standingHeight || 150;
  const scale = (defHeight / srcHeight) * 1.0;
  const map = {
    head:['head'], neck:['neck'], hip:['hip'],
    shoulder_L:['lSh'], elbow_L:['lEl'], hand_L:['lHa'],
    shoulder_R:['rSh'], elbow_R:['rEl'], hand_R:['rHa'],
    knee_L:['lKn'], foot_L:['lFo'], knee_R:['rKn'], foot_R:['rFo']
  };
  const pose=defRig(1);
  // keep style from selected rig, but keep default rig proportions/scale
  pose.stroke=base.stroke||pose.stroke; pose.width=base.width||pose.width; pose.head=base.head||pose.head; pose.scale=1;
  for(const [k,pt] of Object.entries(src||{})){
    const dst = map[k] && map[k][0];
    if(!dst || !pt || !Number.isFinite(+pt.x) || !Number.isFinite(+pt.y)) continue;
    pose.j[dst] = { x: origin.x + ((+pt.x - (+hip0.x||0)) * scale), y: origin.y + ((+pt.y - (+hip0.y||0)) * scale) };
  }
  // derive spineCtrl if missing
  if(!src.spineCtrl && pose.j.neck && pose.j.hip){
    pose.j.spineCtrl = { x:(pose.j.neck.x + pose.j.hip.x)/2, y:(pose.j.neck.y + pose.j.hip.y)/2 };
  }
  // guarantee size matches app rig (handles odd source units/metadata)
  normalizePoseToRigScale(pose, defRig(1), {force:true});
  pose.scale = 1;
  return withRef({n:String(name||'Imported Pose').slice(0,40), d:pose});
}
function mirrorPosePreset(preset, newName){
  const p=rigCopy(preset.d||defRig(1));
  const cxp=p.j.hip.x;
  const mirrorX=k=>{ if(p.j[k]) p.j[k].x = cxp - (p.j[k].x-cxp); };
  const pairs=[['lSh','rSh'],['lEl','rEl'],['lHa','rHa'],['lKn','rKn'],['lFo','rFo']];
  pairs.forEach(([l,r])=>{ if(!p.j[l]||!p.j[r]) return; const lx=p.j[l].x,ly=p.j[l].y; p.j[l].x=p.j[r].x; p.j[l].y=p.j[r].y; p.j[r].x=lx; p.j[r].y=ly; });
  ['head','neck','spineCtrl','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'].forEach(mirrorX);
  if(p.facing) p.facing = -p.facing;
  return {n:newName||preset.n, d:p};
}
/* Re-solve a humanoid pose to the default rig's exact bone lengths. Authored
   joint positions are used as targets/directions; hip stays planted. */
function exactifyRigPose(p){
  const ref=defRig(1).j, j=p.j;
  if(!j||!j.hip) return p;
  const L=(a,b)=>Math.hypot(ref[a].x-ref[b].x, ref[a].y-ref[b].y);
  const along=(root,k)=>{
    const R=j[root], T=j[k];
    if(!R||!T){ return; }
    let dx=T.x-R.x, dy=T.y-R.y, d=Math.hypot(dx,dy);
    if(d<1e-4){ dx=ref[k].x-ref[root].x; dy=ref[k].y-ref[root].y; d=Math.hypot(dx,dy)||1; }
    const l=L(root,k);
    j[k]={x:R.x+dx/d*l, y:R.y+dy/d*l};
  };
  along('hip','spineCtrl'); along('spineCtrl','neck'); along('neck','head');
  along('neck','lSh'); along('neck','rSh');
  const two=(root,mid,end,defSign)=>{
    const A=j[root], T=j[end];
    if(!A||!T){ return; }
    const M=j[mid]||{x:(A.x+T.x)/2,y:(A.y+T.y)/2};
    const L1=L(root,mid), L2=L(mid,end);
    let dx=T.x-A.x, dy=T.y-A.y, d=Math.hypot(dx,dy);
    if(d<1e-4){ dx=ref[end].x-ref[root].x; dy=ref[end].y-ref[root].y; d=Math.hypot(dx,dy)||1; }
    const max=L1+L2-0.001;
    if(d>max){ dx=dx/d*max; dy=dy/d*max; d=max; }
    const base=Math.atan2(dy,dx);
    const cosA=Math.max(-1,Math.min(1,(L1*L1+d*d-L2*L2)/(2*L1*d)));
    const off=Math.acos(cosA);
    const p1={x:A.x+Math.cos(base-off)*L1, y:A.y+Math.sin(base-off)*L1};
    const p2={x:A.x+Math.cos(base+off)*L1, y:A.y+Math.sin(base+off)*L1};
    const cr=(pt)=>dx*(pt.y-A.y)-dy*(pt.x-A.x);
    const c1=cr(p1), c2=cr(p2);
    let sign = Math.abs(c1)>1e-6 ? (cr(M)>=0?1:-1) : 0;
    if(!sign) sign = (p.pole && p.pole[mid]) || defSign;
    // choose the candidate matching the desired bend side
    let pick = (Math.abs(c1)>1e-6 ? (c1>0?1:-1) : 0)===sign ? p1 : p2;
    j[mid]={x:pick.x,y:pick.y};
    j[end]={x:A.x+dx,y:A.y+dy};
    p.pole=p.pole||{};
    const crPick = cr(j[mid]);
    p.pole[mid] = Math.abs(crPick)>1e-9 ? (crPick>0?1:-1) : sign;
  };
  two('lSh','lEl','lHa',1);
  two('rSh','rEl','rHa',-1);
  two('hip','lKn','lFo',1);
  two('hip','rKn','rFo',-1);
  return p;
}
function makeNamedPose(name){
  // First: built-in named poses in this app
  const builtIn = ['Idle','Walk Contact','Walk Pass','Walk Contact B','Walk Pass B','Run','Run Pass','Guard','Crouch','Wind-Up','Punch','Uppercut','Flying Kick','Knockback','Neutral','Tucked Flip','Landing Crouch','Hover Guard'];
  if(builtIn.includes(name)) return {n:name,d:makePose(name)};
  const base=defRig(1), J=base.j, cx=W/2, cy=H/2, s=Math.min(W,H)*0.18;
  const set=(k,x,y)=>{ if(J[k]){ J[k].x=x; J[k].y=y; } };
  const move=(dx,dy)=>{ Object.keys(J).forEach(k=>{ J[k].x+=dx; J[k].y+=dy; }); };
  // helper approximations for animation-plan pose refs
  const presets={
    sprint_lean:()=>{ move(s*0.2,0); set('head',cx+s*0.35,cy-s*1.45); set('neck',cx+s*0.18,cy-s*1.0); set('spineCtrl',cx+s*0.1,cy-s*0.55); set('lEl',cx-s*0.1,cy-s*0.7); set('lHa',cx-s*0.45,cy-s*0.45); set('rEl',cx+s*0.75,cy-s*0.7); set('rHa',cx+s*1.0,cy-s*0.35); set('lKn',cx-s*0.15,cy+s*0.55); set('lFo',cx-s*0.45,cy+s*1.15); set('rKn',cx+s*0.45,cy+s*0.45); set('rFo',cx+s*0.3,cy+s*1.15); },
    hang_titlebar:()=>{ set('head',cx,cy-s*0.9); set('neck',cx,cy-s*0.55); set('spineCtrl',cx,cy-s*0.15); set('hip',cx,cy+s*0.2); set('lSh',cx-s*0.35,cy-s*0.5); set('rSh',cx+s*0.35,cy-s*0.5); set('lEl',cx-s*0.5,cy-s*0.9); set('rEl',cx+s*0.5,cy-s*0.9); set('lHa',cx-s*0.35,cy-s*1.3); set('rHa',cx+s*0.35,cy-s*1.3); set('lKn',cx-s*0.2,cy+s*0.8); set('rKn',cx+s*0.2,cy+s*0.8); set('lFo',cx-s*0.2,cy+s*1.35); set('rFo',cx+s*0.2,cy+s*1.35); },
    stomp_anticipation:()=>{ set('hip',cx,cy+s*0.25); set('spineCtrl',cx,cy-s*0.15); set('neck',cx,cy-s*0.45); set('head',cx,cy-s*0.8); set('lKn',cx-s*0.2,cy+s*0.8); set('rKn',cx+s*0.25,cy+s*0.55); set('lFo',cx-s*0.2,cy+s*1.35); set('rFo',cx+s*0.35,cy+s*0.95); set('lHa',cx-s*0.2,cy-s*0.1); set('rHa',cx+s*0.2,cy-s*0.1); },
    catch_spin_brush:()=>{ set('rEl',cx+s*0.8,cy-s*0.8); set('rHa',cx+s*1.2,cy-s*1.0); set('lEl',cx-s*0.5,cy-s*0.4); set('lHa',cx-s*0.8,cy-s*0.1); set('lKn',cx-s*0.35,cy+s*0.6); set('rKn',cx+s*0.25,cy+s*0.6); },
    combat_stance_wide:()=>{ set('head',cx+s*0.05,cy-s*1.45); set('neck',cx+s*0.02,cy-s*1.0); set('lEl',cx-s*0.7,cy-s*0.75); set('lHa',cx-s*0.95,cy-s*0.35); set('rEl',cx+s*0.6,cy-s*0.65); set('rHa',cx+s*1.0,cy-s*0.35); set('lKn',cx-s*0.35,cy+s*0.7); set('rKn',cx+s*0.45,cy+s*0.7); set('lFo',cx-s*0.55,cy+s*1.35); set('rFo',cx+s*0.75,cy+s*1.35); },
    combat_stance_agile:()=>{ set('head',cx-s*0.05,cy-s*1.45); set('neck',cx-s*0.02,cy-s*1.0); set('lEl',cx-s*0.55,cy-s*0.6); set('lHa',cx-s*0.85,cy-s*0.2); set('rEl',cx+s*0.55,cy-s*0.75); set('rHa',cx+s*0.85,cy-s*0.45); set('lKn',cx-s*0.3,cy+s*0.7); set('rKn',cx+s*0.35,cy+s*0.7); set('lFo',cx-s*0.55,cy+s*1.3); set('rFo',cx+s*0.45,cy+s*1.35); },
    dash_slash_windup:()=>{ move(s*0.1,0); set('rEl',cx-s*0.2,cy-s*0.7); set('rHa',cx-s*0.7,cy-s*0.45); set('lEl',cx+s*0.2,cy-s*0.4); set('lHa',cx+s*0.45,cy-s*0.1); set('lFo',cx-s*0.65,cy+s*1.2); set('rFo',cx+s*0.35,cy+s*1.25); set('head',cx+s*0.2,cy-s*1.45); },
    back_handspring_evade:()=>{ set('head',cx-s*0.2,cy-s*0.2); set('neck',cx-s*0.1,cy-s*0.45); set('spineCtrl',cx,cy-s*0.65); set('hip',cx+s*0.1,cy-s*0.35); set('lEl',cx-s*0.7,cy-s*0.7); set('rEl',cx+s*0.2,cy-s*0.8); set('lHa',cx-s*1.0,cy-s*1.0); set('rHa',cx+s*0.1,cy-s*1.2); set('lKn',cx+s*0.4,cy+s*0.1); set('rKn',cx+s*0.55,cy-s*0.05); set('lFo',cx+s*0.8,cy+s*0.5); set('rFo',cx+s*0.95,cy+s*0.25); },
    leap_aside_L:()=>{ move(-s*0.25,-s*0.15); set('lKn',cx-s*0.45,cy+s*0.45); set('rKn',cx+s*0.1,cy+s*0.55); set('lFo',cx-s*0.8,cy+s*1.0); set('rFo',cx+s*0.35,cy+s*1.2); set('lHa',cx-s*1.0,cy-s*0.4); set('rHa',cx+s*0.2,cy-s*0.7); },
    leap_aside_R:()=>{ move(s*0.25,-s*0.15); set('rKn',cx+s*0.45,cy+s*0.45); set('lKn',cx-s*0.1,cy+s*0.55); set('rFo',cx+s*0.8,cy+s*1.0); set('lFo',cx-s*0.35,cy+s*1.2); set('rHa',cx+s*1.0,cy-s*0.4); set('lHa',cx-s*0.2,cy-s*0.7); },
    vault_plant_hands:()=>{ set('hip',cy+s*0.1,cy+s*0.1); set('hip',cx,cy+s*0.05); set('spineCtrl',cx,cy-s*0.35); set('neck',cx,cy-s*0.7); set('head',cx+s*0.05,cy-s*1.0); set('lEl',cx-s*0.45,cy-s*0.1); set('rEl',cx+s*0.45,cy-s*0.1); set('lHa',cx-s*0.6,cy+s*0.45); set('rHa',cx+s*0.6,cy+s*0.45); set('lKn',cx-s*0.2,cy+s*0.65); set('rKn',cx+s*0.2,cy+s*0.65); set('lFo',cx-s*0.25,cy+s*1.2); set('rFo',cx+s*0.25,cy+s*1.2); },
    vault_launch_air:()=>{ move(0,-s*0.35); set('lHa',cx-s*0.2,cy-s*0.2); set('rHa',cx+s*0.2,cy-s*0.2); set('lKn',cx-s*0.2,cy+s*0.35); set('rKn',cx+s*0.25,cy+s*0.2); set('lFo',cx-s*0.35,cy+s*0.9); set('rFo',cx+s*0.55,cy+s*0.6); },
    fist_bump_R:()=>{ set('rEl',cx+s*0.55,cy-s*0.75); set('rHa',cx+s*0.85,cy-s*0.95); set('lEl',cx-s*0.35,cy-s*0.45); set('lHa',cx-s*0.2,cy-s*0.1); },
    fist_bump_L:()=>{ set('lEl',cx-s*0.55,cy-s*0.75); set('lHa',cx-s*0.85,cy-s*0.95); set('rEl',cx+s*0.35,cy-s*0.45); set('rHa',cx+s*0.2,cy-s*0.1); },
    victory_pose:()=>{ set('lEl',cx-s*0.5,cy-s*1.0); set('lHa',cx-s*0.55,cy-s*1.45); set('rEl',cx+s*0.5,cy-s*1.0); set('rHa',cx+s*0.55,cy-s*1.45); set('lFo',cx-s*0.45,cy+s*1.35); set('rFo',cx+s*0.45,cy+s*1.35); },
    air_exit_drop:()=>{ move(0,-s*0.15); set('lHa',cx-s*0.4,cy-s*0.8); set('rHa',cx+s*0.4,cy-s*0.8); set('lKn',cx-s*0.15,cy+s*0.65); set('rKn',cx+s*0.15,cy+s*0.55); set('lFo',cx-s*0.2,cy+s*1.25); set('rFo',cx+s*0.2,cy+s*1.1); },
    land_ready:()=>{ set('hip',cx,cy+s*0.15); set('spineCtrl',cx,cy-s*0.25); set('neck',cx,cy-s*0.6); set('head',cx,cy-s*0.95); set('lKn',cx-s*0.35,cy+s*0.75); set('rKn',cx+s*0.35,cy+s*0.75); set('lFo',cx-s*0.45,cy+s*1.3); set('rFo',cx+s*0.45,cy+s*1.3); set('lHa',cx-s*0.35,cy-s*0.05); set('rHa',cx+s*0.35,cy-s*0.05); },
    swipe_up_gesture:()=>{ set('rEl',cx+s*0.5,cy-s*0.35); set('rHa',cx+s*0.45,cy-s*0.95); set('lEl',cx-s*0.4,cy-s*0.35); set('lHa',cx-s*0.25,cy+s*0.05); },
    tap_heart_rapid:()=>{ set('rEl',cx+s*0.45,cy-s*0.45); set('rHa',cx+s*0.55,cy-s*0.75); set('lEl',cx-s*0.35,cy-s*0.35); set('lHa',cx-s*0.2,cy+s*0.0); },
    drag_scrubber:()=>{ set('rEl',cx+s*0.75,cy-s*0.35); set('rHa',cx+s*1.2,cy-s*0.25); set('lEl',cx-s*0.3,cy-s*0.4); set('lHa',cx-s*0.1,cy-s*0.05); },
    high_five_R:()=>{ set('rEl',cx+s*0.55,cy-s*0.95); set('rHa',cx+s*0.75,cy-s*1.35); set('lEl',cx-s*0.3,cy-s*0.4); set('lHa',cx-s*0.15,cy-s*0.05); },
    high_five_L:()=>{ set('lEl',cx-s*0.55,cy-s*0.95); set('lHa',cx-s*0.75,cy-s*1.35); set('rEl',cx+s*0.3,cy-s*0.4); set('rHa',cx+s*0.15,cy-s*0.05); },
    breakout_launch:()=>{ move(0,-s*0.3); set('head',cx,cy-s*1.7); set('neck',cx,cy-s*1.2); set('spineCtrl',cx,cy-s*0.7); set('lHa',cx-s*0.6,cy-s*1.1); set('rHa',cx+s*0.6,cy-s*1.1); set('lEl',cx-s*0.45,cy-s*0.8); set('rEl',cx+s*0.45,cy-s*0.8); set('lKn',cx-s*0.2,cy+s*0.4); set('rKn',cx+s*0.2,cy+s*0.4); set('lFo',cx-s*0.3,cy+s*1.0); set('rFo',cx+s*0.3,cy+s*1.0); },
    reach_cable:()=>{ set('rEl',cx+s*0.75,cy-s*0.75); set('rHa',cx+s*1.25,cy-s*0.85); set('lEl',cx-s*0.35,cy-s*0.4); set('lHa',cx-s*0.2,cy-s*0.05); set('hip',cx,cy+s*0.1); set('lKn',cx-s*0.3,cy+s*0.8); set('rKn',cx+s*0.35,cy+s*0.75); },
    press_core_L:()=>{ set('lEl',cx-s*0.45,cy-s*0.75); set('lHa',cx-s*0.25,cy-s*1.0); set('rEl',cx+s*0.35,cy-s*0.45); set('rHa',cx+s*0.2,cy-s*0.1); },
    press_core_R:()=>{ set('rEl',cx+s*0.45,cy-s*0.75); set('rHa',cx+s*0.25,cy-s*1.0); set('lEl',cx-s*0.35,cy-s*0.45); set('lHa',cx-s*0.2,cy-s*0.1); },
    dash_figure_eight:()=>{ move(s*0.2,-s*0.05); set('head',cx+s*0.35,cy-s*1.35); set('lHa',cx-s*0.9,cy-s*0.5); set('rHa',cx+s*1.0,cy-s*0.6); set('lEl',cx-s*0.45,cy-s*0.7); set('rEl',cx+s*0.55,cy-s*0.8); set('lFo',cx-s*0.8,cy+s*1.0); set('rFo',cx+s*0.7,cy+s*1.15); },
    leap_phase:()=>{ move(0,-s*0.35); set('lKn',cx-s*0.2,cy+s*0.25); set('rKn',cx+s*0.35,cy+s*0.25); set('lFo',cx-s*0.35,cy+s*0.7); set('rFo',cx+s*0.7,cy+s*0.55); set('lHa',cx-s*0.8,cy-s*0.6); set('rHa',cx+s*0.3,cy-s*0.9); }
  };
  if(presets[name]) { presets[name](); exactifyRigPose(base); return {n:name,d:base}; }
  // Auto-mirror if opposite side exists
  const mirror = name.endsWith('_L') ? name.slice(0,-2)+'_R' : name.endsWith('_R') ? name.slice(0,-2)+'_L' : null;
  if(mirror && presets[mirror]){
    const p = makeNamedPose(mirror);
    return mirrorPosePreset(p, name);
  }
  // Fallback: neutral pose but keep name so it is supported/selectable
  return {n:name,d:defRig(1)};
}
function collectReferencedPoseNames(obj){
  const out=new Set();
  const scan=(v, key='')=>{
    if(!v) return;
    if(Array.isArray(v)){ v.forEach(x=>scan(x,key)); return; }
    if(typeof v!=='object') return;
    for(const [kk,vv] of Object.entries(v)){
      if(kk==='posePreset' && typeof vv==='string') out.add(vv);
      if(kk.startsWith('rig_') && vv && typeof vv==='object' && typeof vv.posePreset==='string') out.add(vv.posePreset);
      if((kk==='rig'||kk==='rigs') && vv && typeof vv==='object' && typeof vv.posePreset==='string') out.add(vv.posePreset);
      scan(vv, kk);
    }
  };
  scan(obj);
  return [...out];
}
