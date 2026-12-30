$('mpApply').onclick=()=>{ if(window.__procBlock&&window.__procBlock())return;if(pre())return;  const mp=window.AvAMotionPaths; const _mpKindPre=$('mpPath').value||'arc'; if(!mp && _mpKindPre!=='vector'){ flash('Motion path engine not loaded'); return; }
  const L=cur.l; if(L<0||!LM[L]) return; if(LM[cur.l].s){ $('info').textContent='Turn off Hold (H) on this layer to apply a motion path'; return; }
  if(isRig(L)){ $('info').textContent='Motion Path applies to raster/image layers. Use rig presets for rig layers.'; return; }
  const s=SC[si]; if(!s||!window.AvaTimeline){ flash('Timeline engine unavailable'); return; }
  const n=Math.min(60,Math.max(2,+$('mpFrames').value||16));
  const kind=$('mpPath').value||'arc';
  const orient=!!(document.getElementById('mpOrient')&&document.getElementById('mpOrient').checked);
  const orientOff=((+(document.getElementById('mpOrientOff')&&document.getElementById('mpOrientOff').value)||0) * Math.PI / 180);
  const src=frames[cur.f]; if(!src) return;
  const baseT = (src.c[L] && src.c[L]._t) ? [...src.c[L]._t] : [1,0,0,1,0,0];
  const baseSx=Math.hypot(baseT[0],baseT[1])||1;
  const baseSy=Math.hypot(baseT[2],baseT[3])||1;
  const baseRot=Math.atan2(baseT[1],baseT[0]);
  const getPt=(t)=>{
    if(kind==='vector'){
      const list=(typeof vlist==='function')?vlist(cur.f,cur.l,false):[];
      const sel=(typeof PATH!=='undefined' && PATH.sel>=0)?list[PATH.sel]:list[list.length-1];
      const pts=(sel&&sel.p)||[];
      if(pts.length<2) return {x:0,y:0,ang:0,hasAng:false};
      // sample polyline by arc-length
      const segs=[]; let total=0;
      for(let i=0;i<pts.length-1;i++){ const ax=pts[i][0],ay=pts[i][1],bx=pts[i+1][0],by=pts[i+1][1]; const len=Math.hypot(bx-ax,by-ay); segs.push({ax,ay,bx,by,len}); total+=len; }
      if(!total) return {x:0,y:0,ang:0,hasAng:false};
      let d=Math.max(0,Math.min(1,t))*total;
      for(const sg of segs){ if(d<=sg.len || sg===segs[segs.length-1]){ const u=sg.len?d/sg.len:0; const x=sg.ax+(sg.bx-sg.ax)*u; const y=sg.ay+(sg.by-sg.ay)*u; const ang=Math.atan2(sg.by-sg.ay, sg.bx-sg.ax); return {x:x-pts[0][0], y:y-pts[0][1], ang, hasAng:sg.len>0.001}; } d-=sg.len; }
      const last=pts[pts.length-1], prev=pts[pts.length-2]; return {x:last[0]-pts[0][0], y:last[1]-pts[0][1], ang:Math.atan2(last[1]-prev[1], last[0]-prev[0]), hasAng:true};
    }
    let p;
    if(kind==='arc') p=mp.parabolicArc(t, 0,0, 120,0, 140);
    else if(kind==='bounce') p=mp.dampedBounce(t, 0,-120, 0,0, 3, 3.2);
    else if(kind==='dash') p=mp.anticipationSnap(t, 0,0, 160,0, 0.25);
    else if(kind==='settle') p=mp.overshootSettle(t, -80,0, 80,0, 2.2);
    else if(kind==='whip') p=mp.sCurveWhip(t, 0,0, 140,0, 60);
    else if(kind==='ricochet') p=mp.zigZagRicochet(t, -120,140, -100,60, 3);
    else if(kind==='orbit') p=mp.spiralVortex(t, 0,0, 120,20, 2);
    else if(kind==='figure8') p=mp.figureEightLoop(t, 0,0, 180,100);
    else if(kind==='jitter') p=mp.jitterVibration(t, 0,0, 40,0, 14, 45);
    else p=mp.parabolicArc(t,0,0,120,0,120);
    return {x:p.x||0, y:p.y||0, ang:0, hasAng:false};
  };
  const startF=cur.f;
  const before=window.__captureTimeline ? window.__captureTimeline() : null;
  // Add frame slots (plain duplicates) so playback/export have frames to traverse.
  const out=[]; for(let i=1;i<=n;i++){ const f=clone(src); f.h=1; if(f.c[L]&&f.c[L]._t) delete f.c[L]._t; out.push(f); }
  frames.splice(startF+1,0,...out);
  if(window.__timelineFramesInsert) window.__timelineFramesInsert(startF+1,n);
  if(!s.layerTimeline||typeof s.layerTimeline!=='object') s.layerTimeline={};
  // Remove baked transform on the source canvas; timeline owns the motion now.
  if(src.c[L]&&src.c[L]._t) delete src.c[L]._t;
  const _m=+$('te').value;
  const _teC = (()=>{ try{ const raw=(document.getElementById('teCubic')||{}).value||''; const parts=raw.split(',').map(x=>+x.trim()); if(parts.length===4 && parts.every(Number.isFinite)) return {points:parts}; }catch(e){} return {points:[0.42,0,0.58,1]}; })();
  const _easeObj = _m===3 ? _teC : (_m===1 ? 'easeinout' : _m===2 ? 'easeout' : 'linear');
  const _ez = (tt)=> (window.AvaTimeline && window.AvaTimeline.evalEase) ? window.AvaTimeline.evalEase(tt, _easeObj) : tt;
  let lastAng = baseRot;
  for(let i=0;i<=n;i++){
    const t=_ez(i/n); const pt=getPt(t);
    let ang = baseRot;
    if(orient){
      let sample = pt;
      if(!sample.hasAng){
        const dt = i < n ? 0.01 : -0.01;
        const t2 = _ez(Math.max(0, Math.min(1, i/n + dt)));
        const p2 = getPt(t2);
        const dx = (p2.x - pt.x) * (dt < 0 ? -1 : 1);
        const dy = (p2.y - pt.y) * (dt < 0 ? -1 : 1);
        if(Math.hypot(dx,dy) > 0.0001) sample = {hasAng:true, ang:Math.atan2(dy,dx)};
      }
      if(sample.hasAng) lastAng = sample.ang + orientOff;
      ang = lastAng;
    }
    const cos=Math.cos(ang), sin=Math.sin(ang);
    const M=[cos*baseSx, sin*baseSx, -sin*baseSy, cos*baseSy, (baseT[4]||0)+(pt.x||0), (baseT[5]||0)+(pt.y||0)];
    window.AvaTimeline.setLayerTransformKey(s,L,startF+i,M,'linear');
    if(i>0) window.AvaTimeline.setLayerSpan(s,L,startF+i-1,startF+i,{kind:'motion',ease:'linear'});
  }
  if(before && window.__pushTimelineHistory) window.__pushTimelineHistory(before, window.__captureTimeline(), 'Apply motion path');
  else if(window.__commitTimelineScene) window.__commitTimelineScene();
  hist=[]; go(startF+n); sync(); save();
  flash(`Applied ${kind} motion path to layer ${L+1} (${n} frames, timeline span).`);
};
const cloneC=c=>{const m=mk();m.getContext('2d').drawImage(c,0,0);if(c._t)m._t=[...c._t];return m};
function toggleHold(i){if(window.__procBlock&&window.__procBlock())return;if(playing)stop();const m=LM[i];if(m.s){frames.forEach(f=>{delete f.c[i]._t;const x=f.c[i].getContext('2d');x.clearRect(0,0,W,H);x.drawImage(m.sc,0,0)});m.s=false;m.sc=null}else{bake(cur.f,i);m.sc=cloneC(frames[cur.f].c[i]);m.s=true}hist=[];redo=[];sync()}
{const b=$('lcp');b.onclick=()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Overwrite range?';setTimeout(()=>{b.dataset.a='';b.textContent='Copy to range'},3000);return}b.dataset.a='';b.textContent='Copy to range';if(window.__procBlock&&window.__procBlock())return;if(pre()||LM[cur.l].s)return;if(isRig(cur.l)){const p=rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig); for(let i=LO();i<=HI();i++){if(i==cur.f)continue; setRigPose(i,cur.l,rigCopy(p)); } hist=[];sync(); return}
const s=lay();for(let i=LO();i<=HI();i++){if(i==cur.f)continue;const q=frames[i].c[cur.l],x=q.getContext('2d');x.clearRect(0,0,W,H);x.drawImage(s,0,0);if(s._t)q._t=[...s._t];else delete q._t}hist=[];sync()}}
function _ptInPoly(pt, poly){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i].x, yi=poly[i].y, xj=poly[j].x, yj=poly[j].y;
    const den=(yj-yi)||1e-9;
    const intersect=((yi>pt.y)!==(yj>pt.y)) && (pt.x < (xj-xi)*(pt.y-yi)/den+xi);
    if(intersect) inside=!inside;
  }
  return inside;
}
function _rigCutExpand(selected, pose){
  const sel=new Set(selected);
  const downMap={
    lSh:['lEl','lHa'], lEl:['lHa'],
    rSh:['rEl','rHa'], rEl:['rHa'],
    hip:['lKn','rKn','lFo','rFo','spineCtrl'], // hip only expands legs if hip selected explicitly
    lKn:['lFo'], rKn:['rFo'],
    neck:['head'], head:[],
    spineCtrl:['neck','head','lSh','rSh','lEl','rEl','lHa','rHa'] // if spine selected, take upper body? no - too much
  };
  // Safer: only expand limb chains downward, not core explosively
  const limbDown={
    lSh:['lEl','lHa'], lEl:['lHa'],
    rSh:['rEl','rHa'], rEl:['rHa'],
    lKn:['lFo'], rKn:['rFo'],
    neck:['head'],
    // quadruped
    flSh:['flEl','flHo'], flEl:['flHo'],
    frSh:['frEl','frHo'], frEl:['frHo'],
    blSh:['blEl','blHo'], blEl:['blHo'],
    brSh:['brEl','brHo'], brEl:['brHo'],
    tail1:['tail2']
  };
  // custom bone children
  if(pose && pose.bones && typeof pose.bones==='object'){
    for(const name in pose.bones){
      const parent=pose.bones[name]&&pose.bones[name].parent;
      if(parent){
        if(!limbDown[parent]) limbDown[parent]=[];
        if(!limbDown[parent].includes(name)) limbDown[parent].push(name);
      }
    }
  }
  const q=[...sel];
  while(q.length){
    const cur=q.shift();
    const kids=limbDown[cur]||[];
    for(const k of kids){ if(!sel.has(k)){ sel.add(k); q.push(k); } }
  }
  return [...sel];
}
function cutLasso(P){if(busy)return; if(window._sceneIsProcedural&&window._sceneIsProcedural()){if(window.__procSceneWarn)window.__procSceneWarn();return} if(!LM[cur.l]||LM[cur.l].s){flash('Layer is locked or hold');return}
if(tool==='crop'){
  if(isRig(cur.l)){flash('Crop works on raster layers; select a drawing layer');return}
  const L=cur.l;
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  P.forEach(q=>{x0=Math.min(x0,q.x);y0=Math.min(y0,q.y);x1=Math.max(x1,q.x);y1=Math.max(y1,q.y)});
  if(!isFinite(x0)||!isFinite(y0)||x1-x0<1||y1-y0<1){flash('Crop selection was too small');return}
  const path=new Path2D();
  P.forEach((q,i)=>i?path.lineTo(q.x,q.y):path.moveTo(q.x,q.y));
  path.closePath();
  bake(cur.f,L);
  const src=frames[cur.f].c[L];
  const nc=mk(),x=nc.getContext('2d');
  x.clip(path);
  x.drawImage(src,0,0);
  pushH();
  const sx=src.getContext('2d');
  sx.clearRect(0,0,W,H);
  sx.drawImage(nc,0,0);
  delete src._t;
  sync();
  flash('Crop complete.');
  return;
}
if(isRig(cur.l)){
  lastLassoPts = P.map(p=>({x:p.x,y:p.y}));
  const L=cur.l;
  const pose = getEditPose();
  if(!pose || !pose.j){flash('No rig pose found to cut');return}
  let insideJoints = [];
  for(const k in pose.j){
    const j = pose.j[k];
    if(j && Number.isFinite(j.x) && Number.isFinite(j.y) && _ptInPoly(j, lastLassoPts)) insideJoints.push(k);
  }
  // fallback to bbox if polygon test misses due to self-intersections
  if(insideJoints.length===0){
    const minX = Math.min(...lastLassoPts.map(p=>p.x)), maxX = Math.max(...lastLassoPts.map(p=>p.x));
    const minY = Math.min(...lastLassoPts.map(p=>p.y)), maxY = Math.max(...lastLassoPts.map(p=>p.y));
    for(const k in pose.j){
      const j = pose.j[k];
      if(j && j.x>=minX && j.x<=maxX && j.y>=minY && j.y<=maxY) insideJoints.push(k);
    }
  }
  if(insideJoints.length===0){flash('No rig joints inside lasso selection');return}
  insideJoints = _rigCutExpand(insideJoints, pose);
  // Prevent accidental full-body cuts: if limb joints were selected, keep core torso in original.
  const coreJoints = new Set(['hip','spineCtrl','neck','head']);
  const nonCore = insideJoints.filter(k=>!coreJoints.has(k));
  if(nonCore.length>0){
    insideJoints = nonCore;
  }
  // If only head was selected, that's fine as a cut (head detaches). 
  if(insideJoints.length===0){flash('No detachable rig joints selected');return}

  const cutSet = new Set(insideJoints);
  const makeCutPose = (src)=>{
    const out = rigCopy(src);
    out.j = out.j || {};
    // keep only selected joints in the cut layer
    const kept={};
    for(const k of Object.keys(out.j)){ if(cutSet.has(k)) kept[k]=out.j[k]; }
    out.j = kept;
    // keep bones only if selected (custom rigs)
    if(out.bones && typeof out.bones==='object'){
      const nb={};
      for(const k of Object.keys(out.bones)){ if(cutSet.has(k)) nb[k]=out.bones[k]; }
      out.bones = nb;
    }
    // detach selected from original parent chain by clearing pole refs that point nowhere
    if(out.pole && typeof out.pole==='object'){
      for(const k of Object.keys(out.pole)){ if(!cutSet.has(k)) delete out.pole[k]; }
    }
    if(out.poleTargets && typeof out.poleTargets==='object'){
      for(const k of Object.keys(out.poleTargets)){ if(!cutSet.has(k)) delete out.poleTargets[k]; }
    }
    return out;
  };
  const makeRemainingPose = (src)=>{
    const out = rigCopy(src);
    out.j = out.j || {};
    for(const k of insideJoints){ delete out.j[k]; }
    if(out.bones && typeof out.bones==='object'){
      for(const k of insideJoints){ delete out.bones[k]; }
      // also remove bones whose parent was removed? keep but they'll be detached
      for(const bk of Object.keys(out.bones)){
        const p=out.bones[bk]&&out.bones[bk].parent;
        if(p && !out.j[p] && !out.bones[p]){ /* leave as orphan */ }
      }
    }
    if(out.pole && typeof out.pole==='object'){
      for(const k of insideJoints){ delete out.pole[k]; }
    }
    if(out.poleTargets && typeof out.poleTargets==='object'){
      for(const k of insideJoints){ delete out.poleTargets[k]; }
    }
    return out;
  };

  const basePose = rigPoseFor(cur.f,L) || LM[L].rig || pose;
  const cutRigDefault = makeCutPose(LM[L].rig || basePose);
  const remRigDefault = makeRemainingPose(LM[L].rig || basePose);
  const severed = insideJoints.join(', ');

  const newLayerIdx = L+1;
  if(window.__timelineLayerRemap) window.__timelineLayerRemap(newLayerIdx,1);
  LM.splice(newLayerIdx, 0, {n:'Cut Rig '+(LM.filter(m=>m&&String(m.n||'').startsWith('Cut Rig ')).length+1), type:'rig', rig:rigCopy(cutRigDefault), v:1, o:1, blend:'source-over', blur:0, chroma:0, glow:0, glowC:LM[L].glowC||'#7df9ff'});

  frames.forEach((f)=>{
    if(!f.rig) f.rig={};
    // shift indices for insertion
    const nr={};
    for(const k in f.rig){const ki=+k; nr[ki>=newLayerIdx?ki+1:ki]=f.rig[k];}
    f.rig = nr;
    // split original pose at L into remaining(L) and cut(newLayerIdx)
    const srcPose = f.rig[L] || LM[L].rig || basePose;
    f.rig[newLayerIdx] = makeCutPose(srcPose);
    f.rig[L] = makeRemainingPose(srcPose);
  });

  // Update original layer default after frame split
  LM[L].rig = rigCopy(remRigDefault);

  cur.l = newLayerIdx;
  hist=[]; redo=[]; sync();
  flash('Rig cut: moved '+insideJoints.length+' joint(s) to a new layer ('+severed+').');
  return;
}
const L=cur.l;
const path=new Path2D();let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
P.forEach((q,i)=>{i?path.lineTo(q.x,q.y):path.moveTo(q.x,q.y);x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y)});
if(!isFinite(x0)||!isFinite(y0)||x1-x0<1||y1-y0<1){flash('Lasso selection was too small');return}
path.closePath();
// Bake transforms on all frames for this raster layer so cut matches what user sees.
frames.forEach((f,i)=>bake(i,L));
const hasPixels=frames.some(f=>{const c=f.c[L];try{const d=c.getContext('2d').getImageData(Math.max(0,x0|0),Math.max(0,y0|0),Math.max(1,Math.ceil(x1-x0)),Math.max(1,Math.ceil(y1-y0))).data;for(let i=3;i<d.length;i+=16)if(d[i]>0)return true}catch(e){}return false});
if(!hasPixels){flash('Nothing inside lasso selection');return}
const cutFrames=frames.map(f=>{
  const src=f.c[L];
  const nc=mk(),x=nc.getContext('2d');
  x.save();x.clip(path);x.drawImage(src,0,0);x.restore();
  const sx=src.getContext('2d');
  sx.save();sx.globalCompositeOperation='destination-out';sx.fillStyle='#000';sx.fill(path);sx.restore();
  return nc;
});
if(window.__timelineLayerRemap)window.__timelineLayerRemap(L+1,1);
LM.splice(L+1,0,{n:'Cut '+LM.filter(m=>m.n.startsWith('Cut ')).length+1,v:1,o:1,blend:'source-over',blur:0,chroma:0});
frames.forEach((f,i)=>f.c.splice(L+1,0,cutFrames[i]));
cur.l=L+1;pivot={x:(x0+x1)/2,y:(y0+y1)/2};hist=[];redo=[];setTool('move');sync();
flash('Lasso cut to new layer. Select/move/rotate this layer independently.');}
$('lm').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(pre())return;if(cur.l<1||LM[cur.l].s||LM[cur.l-1].s||isRig(cur.l)||isRig(cur.l-1))return;const L=cur.l,o=LM[L].o,vis=LM[L].v;frames.forEach((f,fi)=>{if(vis){bake(fi,L-1);const x=f.c[L-1].getContext('2d'),u=f.c[L],t=u._t;x.globalAlpha=o;if(t){x.save();x.transform(t[0],t[1],t[2],t[3],t[4],t[5]);x.drawImage(u,0,0);x.restore()}else x.drawImage(u,0,0);x.globalAlpha=1}f.c.splice(L,1)});LM.splice(L,1);if(window.__timelineLayerRemap)window.__timelineLayerRemap(L,-1);cur.l=L-1;hist=[];sync()};
const hasAud=()=>!!(aud.getAttribute('src')||aud2.getAttribute('src')||aud3.getAttribute('src')||FX.some(c=>c.b||c.d)||(SC[si]&&(SC[si].auD||SC[si].au2D||SC[si].au3D||SC[si].au||SC[si].au2||SC[si].au3))||(SC[si]&&SC[si]._sceneScript&&SC[si]._sceneScript.audioCues&&SC[si]._sceneScript.audioCues.length));
const LO=()=>Math.min(frames.length,Math.max(1,+$('rf').value||1))-1,HI=()=>Math.min(frames.length,Math.max(LO()+1,+$('rt').value||frames.length))-1;
const tOf=i=>frames.slice(0,i).reduce((s,f)=>s+f.h,0)/(+$('fps').value||12);
let adt=[];
function playAud(t,d1=+$('d1').value||0,d2=+$('d2').value||0,d3=+$('d3').value||0,scene,opts){
  adt.forEach(clearTimeout); adt=[];
  try{ if(typeof ACX!=='undefined' && !ACX && typeof acx==='function') acx(); }catch(e){}
  const AM=window.AvaAudioMix;
  if(!AM) return;
  const cs=scene||((typeof SC!=='undefined'&&SC&&SC[si])?SC[si]:null);
  const amix=AM.normAmix(cs&&cs.amix);
  const readVol=(k)=>scene
    ? Math.max(0,+((k==='d'?(scene.dv==null?100:scene.dv):k==='m'?(scene.mv==null?40:scene.mv):(scene.fv==null?70:scene.fv)))/100)
    : (k==='d' ? ((Number.isFinite(+$('dv').value)?+$('dv').value:100)/100) : k==='m' ? ((Number.isFinite(+$('mv').value)?+$('mv').value:40)/100) : ((Number.isFinite(+$('fv').value)?+$('fv').value:70)/100));
  const readMuted=(k)=>scene
    ? (k==='d'?!!scene.dm:k==='m'?!!scene.mm:!!scene.fm)
    : (k==='d'?!!($('dm')&&$('dm').checked):k==='m'?!!($('mm')&&$('mm').checked):!!($('fm')&&$('fm').checked));
  const afIn=scene?Math.max(0,+scene.afIn||0):Math.max(0,+($('afIn')&&$('afIn').value)||0);
  const afOut=scene?Math.max(0,+scene.afOut||0):Math.max(0,+($('afOut')&&$('afOut').value)||0);
  let fpsNow=12; try{ fpsNow=scene&&scene.fps?(+scene.fps||12):((+$('fps').value)||12); }catch(e){}
  const frameList=(scene&&Array.isArray(scene.frames))?scene.frames:((typeof frames!=='undefined'&&frames)?frames:[]);
  const sceneDur=frameList.length?(frameList.reduce((s,f)=>s+((f&&f.h)||1),0)/Math.max(1,fpsNow)):0;
  const fxClips=(scene?scene.fx:(typeof FX!=='undefined'?FX:(cs&&cs.fx)))||[];
  const hasACX=(typeof ACX!=='undefined'&&!!ACX);
  const now=hasACX&&Number.isFinite(ACX.currentTime)?ACX.currentTime:0;
  function setStatic(node,val){
    if(!node||!node.gain) return;
    try{
      const v=Math.max(0,val);
      if(hasACX){ node.gain.cancelScheduledValues(now); node.gain.setValueAtTime(v,now); }
      else node.gain.value=v;
    }catch(e){}
  }
  function schedule(node,points,mult){
    if(!node||!node.gain) return;
    const m=(mult==null?1:mult);
    try{
      if(!hasACX){ node.gain.value=(points&&points.length)?Math.max(0,points[0][1]*m):0; return; }
      const g=node.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(0,now);
      if(!points||!points.length) return;
      g.setValueAtTime(Math.max(0,points[0][1]*m), now+Math.max(0,points[0][0]));
      for(let i=1;i<points.length;i++) g.linearRampToValueAtTime(Math.max(0,points[i][1]*m), now+Math.max(0,points[i][0]));
    }catch(e){}
  }
  function clearNode(node){
    if(!node||!node.gain) return;
    try{
      if(hasACX){ node.gain.cancelScheduledValues(now); node.gain.setValueAtTime(0,now); }
      else node.gain.value=0;
    }catch(e){}
  }
  function scheduleSource(a,sl,kind){
    const startOff=Math.max(0,sl.offset);
    const startAt=Math.max(0,sl.at);
    const mode=_syncMode(kind);
    if(mode==='stop'){ try{ a.pause(); }catch(e){} return; }
    try{ a.pause(); }catch(e){}
    const startEl=()=>{
      const cur=AM.normAmix(cs&&cs.amix);
      if(readMuted(kind)) return;
      if(AM.anySolo(cur)&&!cur[kind].solo) return;
      try{ a.currentTime=startOff; a.play().catch(()=>{}); }catch(e){}
    };
    if(mode==='stream'){
      // Stream: lock to timeline position (scrub/playhead). Start immediately at computed offset.
      startEl();
      if(sl.dur>0) adt.push(setTimeout(()=>{ try{a.pause()}catch(e){} }, Math.max(0,sl.dur*1000)));
      return;
    }
    // Event/Start/Stop: trigger as scheduled one-shot.
    if(startAt<=0.02) startEl(); else adt.push(setTimeout(startEl,startAt*1000));
    adt.push(setTimeout(()=>{ try{a.pause()}catch(e){} }, Math.max(0,(startAt+sl.dur)*1000)));
  }
  const _syncMode=(kind)=>{ const sc2=cs||{}; const v=(kind==='d'?sc2.dSync:kind==='m'?sc2.mSync:sc2.fSync)||'event'; return AM.normSync?AM.normSync(v):((v==='start'||v==='stop'||v==='stream'||v==='event')?v:'event'); };
  const tracks=[
    {el:(typeof aud!=='undefined'?aud:null), d:d1, kind:'d', g:(typeof G1!=='undefined'?G1:null), voice:null},
    {el:(typeof aud2!=='undefined'?aud2:null), d:d2, kind:'m', g:(typeof G2!=='undefined'?G2:null), voice:null},
    {el:(typeof aud3!=='undefined'?aud3:null), d:d3, kind:'f', g:(typeof G3!=='undefined'?G3:null), voice:(window.G3V||null)}
  ];
  function stopCueNodes(){
    const list=window.__cuePreviewNodes||[];
    for(const n of list){
      try{ if(n.el){ n.el.pause(); } }catch(_){}
      try{ if(n.gain && n.gain.disconnect) n.gain.disconnect(); }catch(_){}
      try{ if(n.pan && n.pan.disconnect) n.pan.disconnect(); }catch(_){}
      try{ if(n.src){ n.src.disconnect(); } }catch(_){}
    }
    window.__cuePreviewNodes=[];
  }
  try{ stopCueNodes(); }catch(_){}
  function durMetaForCue(kind){ return kind==='d'?cs&&cs.auDur:kind==='m'?cs&&cs.au2Dur:cs&&cs.au3Dur; }
  function scheduleCueTrackPreview(kind, cues, trDelay){
    const plans=AM.planCues({
      key:kind, cues:cues, amix:amix, muted:readMuted(kind), vol:readVol(kind), delay:trDelay,
      sceneDur:sceneDur, afIn:afIn, afOut:afOut, mode:_syncMode(kind),
      sourceDurFor:function(c){ return c.sourceDur||durMetaForCue(kind)||0; }
    });
    const withACX=(typeof ACX!=='undefined'&&!!ACX);
    const panBase=kind==='d'?((cs&&+cs.dp||0)/100):kind==='m'?((cs&&+cs.mpan||0)/100):((cs&&+cs.fp||0)/100);
    for(const item of plans){
      const c=item.cue, p=item.plan;
      if(!p.audible) continue;
      if(item.mode==='stop') continue;
      const src=c.src||(c.srcKey&&cs&&cs[c.srcKey])||(kind==='d'?(cs&&cs.auD):kind==='m'?(cs&&cs.au2D):(cs&&cs.au3D))||'';
      if(!src) continue;
      const toT=sceneDur>0?sceneDur:p.end;
      const sl=AM.slice(p,Math.max(0,t),toT,item.mode);
      if(sl.silent) continue;
      let el=null;
      try{ el=new Audio(); el.preload='auto'; el.src=src; }catch(_){ el=null; }
      if(!el) continue;
      let srcNode=null,gn=null,pn=null;
      if(withACX){
        try{
          srcNode=ACX.createMediaElementSource(el);
          gn=ACX.createGain();
          srcNode.connect(gn);
          if(ACX.createStereoPanner){ pn=ACX.createStereoPanner(); gn.connect(pn); pn.connect(ACX.destination); }
          else gn.connect(ACX.destination);
          const baseNow=now;
          // gain envelope points are relative to slice start (t)
          for(let pi=0;pi<sl.points.length;pi++){
            const pt=sl.points[pi]; const tt=Math.max(baseNow, baseNow+pt[0]); const gv=Math.max(0,+pt[1]||0);
            if(pi===0) gn.gain.setValueAtTime(gv, tt); else gn.gain.linearRampToValueAtTime(gv, tt);
          }
          if(pn){
            const basePan=Math.max(-1,Math.min(1,panBase+AM.panAt(p,t)));
            pn.pan.setValueAtTime(basePan, baseNow);
            const pp=AM.panPoints(p,Math.max(0,t),toT);
            for(let pi=0;pi<pp.length;pi++){
              const tt=Math.max(baseNow, baseNow+Math.max(0,pp[pi][0]-Math.max(0,t)));
              const pv=Math.max(-1,Math.min(1,panBase+pp[pi][1]));
              if(pi===0) pn.pan.setValueAtTime(pv, tt); else pn.pan.linearRampToValueAtTime(pv, Math.max(baseNow,tt));
            }
          }
          const startAt=Math.max(0,sl.at*1000);
          const beg=()=>{ try{ el.currentTime=Math.max(0,sl.offset); }catch(_){} try{ el.play().catch(()=>{}); }catch(_){} };
          if(startAt<=20) beg(); else adt.push(setTimeout(beg,startAt));
          if(sl.dur>0) adt.push(setTimeout(()=>{ try{ el.pause(); }catch(_){} }, (sl.at+sl.dur)*1000+80));
        }catch(_){ try{ el.volume=Math.min(1,readVol(kind)); }catch(__){} }
      } else {
        try{
          el.volume=Math.min(1, Math.max(0, readVol(kind)*(p.vol/readVol(kind)||1)));
          const startAt=Math.max(0,sl.at*1000);
          const beg=()=>{ try{ el.currentTime=Math.max(0,sl.offset); }catch(_){} try{ el.play().catch(()=>{}); }catch(_){} };
          if(startAt<=20) beg(); else adt.push(setTimeout(beg,startAt));
          if(sl.dur>0) adt.push(setTimeout(()=>{ try{ el.pause(); }catch(_){} }, (sl.at+sl.dur)*1000+80));
        }catch(_){}
      }
      (window.__cuePreviewNodes=window.__cuePreviewNodes||[]).push({el:el,gain:gn,pan:pn,src:srcNode});
    }
  }
  window.__stopCuePreview=stopCueNodes;
  for(const tr of tracks){
    const a=tr.el;
    if(!a) continue;
    const kind=tr.kind;
    if(opts&&opts.audition&&cs&&cs.audExclude&&cs.audExclude[kind]){
      try{ a.pause(); }catch(_){ }
      try{ if(tr.g) clearNode(tr.g); }catch(_){ }
      if(kind==='f'&&tr.voice) try{ clearNode(tr.voice); }catch(_){ }
      continue;
    }
    if(cs&&cs.audioCues&&Array.isArray(cs.audioCues[kind])){
      try{ a.pause(); }catch(_){}
      try{ clearNode(tr.g); }catch(_){}
      scheduleCueTrackPreview(kind, cs.audioCues[kind], tr.d||0);
      continue;
    }
    const hasSrc=!!(a.getAttribute&&a.getAttribute('src'));
    if(kind!=='f' && !hasSrc){
      try{a.pause()}catch(e){}
      clearNode(tr.g);
      continue;
    }
    if(kind==='f' && !hasSrc){
      try{a.pause()}catch(e){}
      try{a.currentTime=0}catch(e){}
      if(tr.voice) setStatic(tr.voice,1);
      if(!fxClips.length || !(sceneDur>0)){ continue; }
      const fMuted=readMuted('f');
      const fmix=AM.normAmix(amix);
      fmix.f={solo:fmix.f.solo, fi:0, fo:0, ti:0, to:0};
      const p=AM.plan({key:'f',amix:fmix,muted:fMuted,vol:readVol('f'),delay:0,sourceDur:sceneDur,sceneDur:sceneDur,afIn:afIn,afOut:afOut});
      if(!p.audible){ clearNode(tr.g); continue; }
      const sl=AM.slice(p,Math.max(0,t),sceneDur,_syncMode('f'));
      if(sl.silent){ clearNode(tr.g); continue; }
      schedule(tr.g,sl.points,1);
      continue;
    }
    const muted=readMuted(kind);
    const vol=readVol(kind);
    const knownDur=hasSrc&&isFinite(a.duration)&&a.duration>0?a.duration:0;
    const sourceDur=knownDur||(kind==='f'?Math.max(1,sceneDur+tr.d):Math.max(1,sceneDur+tr.d+3600));
    if(kind==='f'){
      const on=AM.audible(amix,'f',muted);
      setStatic(tr.g, on?vol:0);
      if(!on){
        try{a.pause()}catch(e){}
        try{a.currentTime=0}catch(e){}
        clearNode(tr.voice||tr.g);
        if(tr.voice) clearNode(tr.voice);
        continue;
      }
      const p=AM.plan({key:'f',amix:amix,muted:muted,vol:1,delay:tr.d,sourceDur:sourceDur,sceneDur:sceneDur,afIn:afIn,afOut:afOut});
      if(!p.audible){
        try{a.pause()}catch(e){}
        try{a.currentTime=0}catch(e){}
        clearNode(tr.voice||tr.g);
        continue;
      }
      const toT=sceneDur>0?sceneDur:p.end;
      const sl=AM.slice(p,Math.max(0,t),toT,_syncMode(kind));
      if(sl.silent){
        try{a.pause()}catch(e){}
        try{a.currentTime=0}catch(e){}
        clearNode(tr.voice||tr.g);
        continue;
      }
      if(tr.voice) schedule(tr.voice,sl.points,1); else schedule(tr.g,sl.points,vol);
      scheduleSource(a,sl,kind);
      continue;
    }
    const p=AM.plan({key:kind,amix:amix,muted:muted,vol:vol,delay:tr.d,sourceDur:sourceDur,sceneDur:sceneDur,afIn:afIn,afOut:afOut});
    if(!p.audible){
      try{a.pause()}catch(e){}
      try{a.currentTime=0}catch(e){}
      clearNode(tr.g);
      continue;
    }
    const toT=sceneDur>0?sceneDur:p.end;
    const sl=AM.slice(p,Math.max(0,t),toT,_syncMode(kind));
    if(sl.silent){
      try{a.pause()}catch(e){}
      try{a.currentTime=0}catch(e){}
      clearNode(tr.g);
      continue;
    }
    schedule(tr.g,sl.points,1);
    scheduleSource(a,sl,kind);
  }
}
function setAud2(u){if(u)aud2.src=u;else{aud2.removeAttribute('src');aud2.load()}}
function setAud3(u){if(u)aud3.src=u;else{aud3.removeAttribute('src');aud3.load()}}
$('ab3').onclick=()=>$('au3').click();
$('au3').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(window.__procBlock&&window.__procBlock())return;if(aud3.src&&aud3.src.startsWith('blob:'))URL.revokeObjectURL(aud3.src);const sc=SC[si];aud3.src=URL.createObjectURL(f);sc.au3=aud3.src;sc.au3D=await new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x.onerror=()=>r('');x.readAsDataURL(f)});let _dur=0;try{const _b=await decBuf(sc.au3D);_dur=_b?_b.duration:0}catch(_){} sc.au3Name=f.name||'Fx track'; sc.au3Dur=_dur; if(window.__audioLibAuto){try{const _a=await window.__audioLibAuto(sc.au3Name,sc.au3D,{kind:'import',mime:f.type,size:f.size,dur:_dur});if(_a)sc.au3Id=_a.id}catch(_){}} await acx();const _w=window.__largeAssetNote?window.__largeAssetNote('audio',f.size):'';$('info').textContent='Effects loaded: '+f.name+(_w?' - '+_w:'');save();drawWave();};
$('fv').oninput=()=>{if(window.__procBlock&&window.__procBlock()){const sc=SC&&SC[si],el=$('fv');if(el)el.value=String(sc&&sc.fv!=null?sc.fv:70);return}const v=$('fv').value/100; const muted=!!($('fm')&&$('fm').checked); if(G3)G3.gain.value=muted?0:v;else aud3.volume=muted?0:v; if(SC&&SC[si]){SC[si].fv=+$('fv').value; save();} if(window.__refreshAudioMixGains) window.__refreshAudioMixGains();};
$('fm') && ($('fm').onchange=()=>{if(window.__procBlock&&window.__procBlock()){const sc=SC&&SC[si];$('fm').checked=!!(sc&&sc.fm);return}const raw=+$('fv').value;const v=(Number.isFinite(raw)?raw:70)/100; const muted=!!$('fm').checked; if(G3)G3.gain.value=muted?0:v; else aud3.volume=muted?0:v; if(muted){ try{aud3.pause();}catch(e){} } if(SC&&SC[si]){SC[si].fm=muted; save();} if(window.__refreshAudioMixGains) window.__refreshAudioMixGains();});
$('fxpan') && ($('fxpan').oninput=()=>{if(window.__procBlock&&window.__procBlock()){const sc=SC&&SC[si],el=$('fxpan');if(el)el.value=String(sc&&sc.fp!=null?sc.fp:0);return} const v=(+$('fxpan').value||0)/100; if(window.P3) window.P3.pan.value=v; if(SC&&SC[si]){SC[si].fp=+$('fxpan').value||0; save();} });
$('ab2').onclick=()=>$('au2').click();
$('au2').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(window.__procBlock&&window.__procBlock())return;if(aud2.src&&aud2.src.startsWith('blob:'))URL.revokeObjectURL(aud2.src);const sc=SC[si];aud2.src=URL.createObjectURL(f);sc.au2=aud2.src;sc.au2D=await new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x.onerror=()=>r('');x.readAsDataURL(f)});let _dur=0;try{const _b=await decBuf(sc.au2D);_dur=_b?_b.duration:0}catch(_){} sc.au2Name=f.name||'Music'; sc.au2Dur=_dur; if(window.__audioLibAuto){try{const _a=await window.__audioLibAuto(sc.au2Name,sc.au2D,{kind:'import',mime:f.type,size:f.size,dur:_dur});if(_a)sc.au2Id=_a.id}catch(_){}} await acx();const _w=window.__largeAssetNote?window.__largeAssetNote('audio',f.size):'';$('info').textContent='Music loaded: '+f.name+(_w?' - '+_w:'');save();drawWave();};
$('mv').oninput=()=>{if(window.__procBlock&&window.__procBlock()){const sc=SC&&SC[si],el=$('mv');if(el)el.value=String(sc&&sc.mv!=null?sc.mv:40);return}const v=$('mv').value/100; const muted=!!($('mm')&&$('mm').checked); if(G2)G2.gain.value=muted?0:v;else aud2.volume=muted?0:v; if(SC&&SC[si]){SC[si].mv=+$('mv').value; save();} if(window.__refreshAudioMixGains) window.__refreshAudioMixGains();};
$('mm') && ($('mm').onchange=()=>{if(window.__procBlock&&window.__procBlock()){const sc=SC&&SC[si];$('mm').checked=!!(sc&&sc.mm);return}const raw=+$('mv').value;const v=(Number.isFinite(raw)?raw:40)/100; const muted=!!$('mm').checked; if(G2)G2.gain.value=muted?0:v; else aud2.volume=muted?0:v; if(muted){ try{aud2.pause();}catch(e){} } if(SC&&SC[si]){SC[si].mm=muted; save();} if(window.__refreshAudioMixGains) window.__refreshAudioMixGains();});
$('mpan') && ($('mpan').oninput=()=>{if(window.__procBlock&&window.__procBlock()){const sc=SC&&SC[si],el=$('mpan');if(el)el.value=String(sc&&sc.mpan!=null?sc.mpan:0);return} const v=(+$('mpan').value||0)/100; if(window.P2) window.P2.pan.value=v; if(SC&&SC[si]){SC[si].mpan=+$('mpan').value||0; save();} });
const _te=$('te'), _teW=$('teCubicWrap'); if(_te && _te.dataset.bound!=='1'){ _te.dataset.bound='1'; const _sync=()=>{ if(_teW) _teW.style.display = (_te.value==='3')?'inline-flex':'none'; }; _te.addEventListener('change',_sync); _sync(); }
$('tg').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(pre())return; if(LM[cur.l].s){$('info').textContent='Turn off Hold (H) on this layer to tween it';return}
  const n=Math.min(120,Math.max(1,+$('tn').value|0)),dx=+$('tx').value||0,dy=+$('ty').value||0,rt=(+$('tr').value||0)*Math.PI/180,rx=(($('trx')?+$('trx').value:0))*Math.PI/180,ry=(($('try')?+$('try').value:0))*Math.PI/180,sc=Math.max(.05,(+$('ts').value||100)/100),m=+$('te').value;
  const teCubic = (()=>{ try{ const raw=(document.getElementById('teCubic')||{}).value||''; const parts=raw.split(',').map(x=>+x.trim()); if(parts.length===4 && parts.every(Number.isFinite)) return {points:parts}; }catch(e){} return {points:[0.42,0,0.58,1]}; })();
  const ez=t=> (m===3 && window.AvaTimeline && window.AvaTimeline.evalEase) ? window.AvaTimeline.evalEase(t, teCubic) : (m==1?t*t*(3-2*t):m==2?1-(1-t)*(1-t):t);
  const L=cur.l,src=frames[cur.f]; if(!src) return;
  const s=SC[si]; if(!s||!window.AvaTimeline){flash('Timeline engine unavailable');return}
  const startF=cur.f;
  const before=window.__captureTimeline ? window.__captureTimeline() : null;
  // Insert frame slots so playback/export can traverse the span.
  const out=[]; for(let i=1;i<=n;i++){ const f=clone(src); f.h=1; if(f.c[L]&&f.c[L]._t) delete f.c[L]._t; out.push(f); }
  frames.splice(startF+1,0,...out);
  if(window.__timelineFramesInsert) window.__timelineFramesInsert(startF+1,n);

  if(isRig(L)){
    const p0=rigCopy(rigPoseFor(startF,L)||LM[L].rig);
    const q0=pivot;
    let target=null;
    const noXform=(dx===0&&dy===0&&rt===0&&sc===1);
    // Find next explicitly keyed rig pose BEFORE inserting intermediate frames.
    if(noXform){ for(let i=startF+1;i<frames.length;i++){ if(frames[i].rig&&frames[i].rig[L]){ target=rigCopy(frames[i].rig[L]); break; } } }
    // Keyframe start pose (so span has an anchor)
    setRigPose(startF,L,rigCopy(p0));
    for(let i=1;i<=n;i++){
      const t=ez(i/n);
      let pose;
      if(target){ pose=rigLerp(p0,target,t); }
      else {
        pose=rigCopy(p0);
        const k=1+(sc-1)*t; const ang=rt*t; const cosA=Math.cos(ang),sinA=Math.sin(ang); const sx=k*Math.cos(ry*t), sy=k*Math.cos(rx*t);
        for(const key in pose.j){let x=pose.j[key].x,y=pose.j[key].y; let ox=(x-q0.x)*sx, oy=(y-q0.y)*sy; const rpx=ox*cosA-oy*sinA, rpy=ox*sinA+oy*cosA; pose.j[key].x=q0.x+rpx+dx*t; pose.j[key].y=q0.y+rpy+dy*t; }
      }
      setRigPose(startF+i,L,pose);
    }
    // Rig poses are keyed per frame; no layer transform span needed.
    if(before && window.__pushTimelineHistory) window.__pushTimelineHistory(before, window.__captureTimeline(), 'Tween rig pose');
    else if(window.__commitTimelineScene) window.__commitTimelineScene();
    hist=[]; go(startF+n); sync(); save();
    flash(`Rig tween created (${n} frames, pose keys).`);
    return;
  }

  if(!s.layerTimeline||typeof s.layerTimeline!=='object') s.layerTimeline={};
  const q0=pivot,M0=src.c[L]._t||[1,0,0,1,0,0];
  let kf=(TK[L]||[]).slice().sort((a,b)=>a.f-b.f);
  const easeObj = m===3 ? teCubic : (m===1 ? 'easeinout' : m===2 ? 'easeout' : 'linear');
  // Remove baked transform on source canvas; timeline owns the motion.
  if(src.c[L]&&src.c[L]._t) delete src.c[L]._t;
  const writeSpan=(from,to,ease)=>{ window.AvaTimeline.setLayerSpan(s,L,from,to,{kind:'motion',ease:ease||'linear'}); };
  if(kf.length>1){
    // Migrate legacy TK keyframes into timeline keyframes/spans over the generated range.
    // Use first/last TK key as endpoints (matches previous behavior) and preserve easing by baking values into per-frame keys with a linear span.
    const easeT=(tt,mode)=>{ if(mode===3 && window.AvaTimeline && window.AvaTimeline.evalEase) return window.AvaTimeline.evalEase(tt, teCubic); return mode===1?tt*tt*(3-2*tt):mode===2?1-(1-tt)*(1-tt):tt; };
    const getEasing=(fr)=>easeT(fr,(+$('tce').value||m||1));
    const kA=kf[0], kB=kf[kf.length-1];
    const A=[kA[0]??1,kA[1]??0,kA[2]??0,kA[3]??1,kA[4]??0,kA[5]??0];
    const B=[kB[0]??1,kB[1]??0,kB[2]??0,kB[3]??1,kB[4]??0,kB[5]??0];
    for(let i=0;i<=n;i++){const T=i/n; const ee=getEasing(T); const M=A.map((v,idx)=>v+(B[idx]-v)*ee); window.AvaTimeline.setLayerTransformKey(s,L,startF+i,M,'linear'); if(i>0) writeSpan(startF+i-1,startF+i,'linear'); }
    // Clear legacy TK for this layer now that timeline owns it.
    if(typeof TK!=='undefined' && TK) delete TK[L];
  } else {
    // Endpoint keys + a single eased motion span (timeline-native).
    const MEnd=(()=>{const t=1; const k=1+(sc-1)*t,sx=k*Math.cos(ry*t),sy=k*Math.cos(rx*t),D=mul([1,0,0,1,dx*t,dy*t],about(q0,mul(rotM(rt*t),[sx,0,0,sy,0,0]))); return mul(D,M0); })();
    window.AvaTimeline.setLayerTransformKey(s,L,startF,M0,'linear');
    window.AvaTimeline.setLayerTransformKey(s,L,startF+n,MEnd,easeObj);
    writeSpan(startF,startF+n,easeObj);
  }
  if(before && window.__pushTimelineHistory) window.__pushTimelineHistory(before, window.__captureTimeline(), 'Tween layer transform');
  else if(window.__commitTimelineScene) window.__commitTimelineScene();
  hist=[]; go(startF+n); sync(); save();
  flash(`Tween created (${n} frames, timeline span).`);
};
if($('rotCW')) $('rotCW').onclick=()=>{const i=$('tr'); if(i){ const v=+i.value||0; i.value = v>=0 ? (v||90) : Math.abs(v); }};
if($('rotCCW')) $('rotCCW').onclick=()=>{const i=$('tr'); if(i){ const v=+i.value||0; i.value = v<=0 ? -(Math.abs(v)||90) : -Math.abs(v); }};
function imgN(u){return new Promise(res=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.naturalWidth||1;c.height=i.naturalHeight||1;c.getContext('2d').drawImage(i,0,0);res(c)};i.onerror=()=>res(document.createElement('canvas'));i.src=u})}
function stampAt(x,p){const pr=PROPS[PSEL];if(!pr)return;const w=pr.c.width,h=pr.c.height,k=(+$('stz').value/100)*H/Math.max(w,h);let src=pr.c;
if($('stt').checked){const t=document.createElement('canvas');t.width=w;t.height=h;const y=t.getContext('2d');y.drawImage(pr.c,0,0);y.globalCompositeOperation='source-in';y.fillStyle=color;y.fillRect(0,0,w,h);src=t}
x.save();x.globalCompositeOperation='source-over';x.translate(p.x,p.y);x.rotate((+$('str').value||0)*Math.PI/180);x.scale($('stf').checked?-k:k,k);x.drawImage(src,-w/2,-h/2);x.restore()}
function propUI(){const g=$('pgrid');if(!g)return;g.innerHTML='';PROPS.forEach((q,i)=>{const c=document.createElement('canvas');c.width=c.height=64;c.title=q.n;const y=c.getContext('2d'),k=Math.min(60/q.c.width,60/q.c.height);y.drawImage(q.c,32-q.c.width*k/2,32-q.c.height*k/2,q.c.width*k,q.c.height*k);if(i==PSEL)c.className='cur';c.onclick=()=>{PSEL=i;propUI();setTool('stamp')};g.append(c)})}
$('stB').onclick=()=>setTool('stamp');
async function _importPropFiles(fs){
  const list=[...fs||[]]; if(!list.length) return 0;
  if(window.__procBlock&&window.__procBlock()) return 0;
  let added=0;
  for(const f of list){
    const u=URL.createObjectURL(f);
    try{
      const i=await new Promise((res,rej)=>{const m=new Image();m.onload=()=>res(m);m.onerror=rej;m.src=u});
      const w=i.naturalWidth||512,h=i.naturalHeight||512,k=Math.min(1,1024/Math.max(w,h)),c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));c.getContext('2d').drawImage(i,0,0,c.width,c.height);
      PROPS.push({n:f.name||'image',c});PSEL=PROPS.length-1;added++;
    }catch(x){flash('Could not read '+(f&&f.name||'image'))}
    URL.revokeObjectURL(u);
  }
  if(added){propUI();if(PROPS.length)setTool('stamp');save();}
  return added;
}
window._importPropFiles=_importPropFiles;
$('stI').onclick=()=>$('stfile').click();
$('stfile').onchange=async e=>{const fs=[...e.target.files];e.target.value='';await _importPropFiles(fs)};
$('stD').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(PSEL<0)return;PROPS.splice(PSEL,1);PSEL=Math.min(PSEL,PROPS.length-1);propUI();save()};
propUI();
function mul(A,B){return[A[0]*B[0]+A[2]*B[1],A[1]*B[0]+A[3]*B[1],A[0]*B[2]+A[2]*B[3],A[1]*B[2]+A[3]*B[3],A[0]*B[4]+A[2]*B[5]+A[4],A[1]*B[4]+A[3]*B[5]+A[5]]}
const rotM=a=>[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0];
const about=(q,M)=>mul([1,0,0,1,q.x,q.y],mul(M,[1,0,0,1,-q.x,-q.y]));
function setM(q,M){if(Math.abs(M[0]-1)<1e-6&&Math.abs(M[3]-1)<1e-6&&Math.abs(M[1])<1e-6&&Math.abs(M[2])<1e-6&&Math.abs(M[4])<1e-3&&Math.abs(M[5])<1e-3)delete q._t;else q._t=M}
function bake(f,l){const q=frames[f]&&frames[f].c[l];if(!q||!q._t)return;const t=q._t,c=mk(),x=c.getContext('2d');x.transform(t[0],t[1],t[2],t[3],t[4],t[5]);x.drawImage(q,0,0);const qx=q.getContext('2d');qx.clearRect(0,0,W,H);qx.drawImage(c,0,0);delete q._t}
$('lrt').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(pre()||LM[cur.l].s)return; if(isRig(cur.l)){const p=defRig(LM[cur.l].rig?.scale||1);p.stroke=LM[cur.l].rig?.stroke||'#16202b';p.width=LM[cur.l].rig?.width||6;p.head=LM[cur.l].rig?.head||'solid';hist.push({f:cur.f,l:cur.l,rig:rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig)});redo=[];setRigPose(cur.f,cur.l,p);LM[cur.l].rig=rigCopy(p);sync();return}const q=frames[cur.f].c[cur.l];const tl=SC[si]&&SC[si].layerTimeline;const hasTl=!!(tl&&tl[cur.l]);const autoKey=!!(window.__autoKeyOn&&window.__autoKeyOn());if(hasTl||(autoKey&&q._t)){const before=window.__captureTimeline();const s=SC[si];if(!s.layerTimeline||typeof s.layerTimeline!=='object')s.layerTimeline={};window.AvaTimeline.setLayerTransformKey(s,cur.l,cur.f,[1,0,0,1,0,0]);delete q._t;if(window.__commitTimelineScene)window.__commitTimelineScene();window.__pushTimelineHistory(before,window.__captureTimeline(),'Reset transform');sync();return}if(!q._t){flash('This layer has no transform in this frame');return}hist.push({f:cur.f,l:cur.l,t:[...q._t]});redo=[];delete q._t;sync()};
async function decBuf(d){try{const AC=window.OfflineAudioContext||window.webkitOfflineAudioContext;return await new AC(2,1,44100).decodeAudioData(dAB(d))}catch(e){return null}}
// Audio is decoded only when playback/export needs it, so large projects open fast.
function ensureSceneAudio(s){
  if(!s)return;
  if(s.auD&&!s.au)s.au=bu(s.auD);
  if(s.au2D&&!s.au2)s.au2=bu(s.au2D);
  if(s.au3D&&!s.au3)s.au3=bu(s.au3D);
  setAud(s.au);setAud2(s.au2);setAud3(s.au3);
}
async function ensureFxBuffers(s){
  for(const c of (s?.fx||[])){
    if(c.b||!c.d)continue;
    if(c._decoding){await c._decoding;continue}
    c._decoding=decBuf(c.d).then(b=>{c.b=b;if(!fxDuration(c)&&b)c.dur=b.duration;c._decoding=null});
    await c._decoding;
  }
}
async function ensureAudioReady(s=SC[si]){if(!s)return;ensureSceneAudio(s);await ensureFxBuffers(s)}
/* queue 35 pass 2: dual-mode transport + unified all-track scrub/range audition */
if(typeof window.__transportMode!=='string') window.__transportMode='play';
window.__auditionState=window.__auditionState||{active:false,mode:null,loop:false,fromFrame:0,toFrame:0,fromSec:0,toSec:0,source:'',startedPerf:0,loops:0,token:0};
window.__auditionToken=window.__auditionToken||0;
window.__auditionTimer=window.__auditionTimer||0;
window.__syncTransportUI=function(){
  try{
    const mode=(window.__transportMode==='scrub')?'scrub':'play';
    const st=window.__auditionState||{};
    const audActive=!!st.active;
    let isPlaying=false;
    try{ isPlaying=(typeof playing!=='undefined'&&!!playing); }catch(_){ }
    const mb=(typeof document!=='undefined')?document.getElementById('transportModeBtn'):null;
    if(mb){
      mb.textContent=mode==='scrub'?'Mode: Scrub':'Mode: Play';
      mb.classList.toggle('on',mode==='scrub');
      mb.setAttribute('aria-pressed',mode==='scrub'?'true':'false');
      mb.title=mode==='scrub'?'Scrub mode: Play/Audition runs audio-only scrub audition (all tracks); waveform and scrub slider preview audio':'Play mode: Play runs normal timeline playback';
    }
    const pl=(typeof document!=='undefined')?document.getElementById('pl'):null;
    if(pl){
      if(isPlaying||audActive){ pl.textContent='Stop'; pl.classList.remove('on'); }
      else { pl.textContent=mode==='scrub'?'Audition':'Play'; pl.classList.add('on'); }
      pl.title=mode==='scrub'?(audActive?'Stop scrub audition':'Start scrub audition (audio only; loops range or scene tail)'):'Play timeline preview';
    }
    const ar=(typeof document!=='undefined')?document.getElementById('auditionRange'):null;
    if(ar){
      const hasRange=!!(typeof window.__waveRangeHas==='function'&&window.__waveRangeHas());
      const on=audActive&&st.mode==='range';
      ar.classList.toggle('on',on);
      ar.setAttribute('aria-pressed',on?'true':'false');
      ar.disabled=!hasRange&&!on;
      ar.textContent=on?'\u25a0 Audition':'Audition range';
      ar.title=on?'Stop range-only audio audition':(hasRange?'Audition only the From/To range audio (all tracks; loops while enabled; timeline does not advance)':'Set From/To range first');
    }
  }catch(_){ }
};
window.__stopAudition=function(silent,previewOnly){
  try{
    const st=window.__auditionState;
    if(previewOnly && st && st.active) return;
    if(st && st.active){
      window.__auditionToken=(window.__auditionToken||0)+1;
      if(window.__auditionTimer){ clearTimeout(window.__auditionTimer); window.__auditionTimer=0; }
      st.active=false; st.mode=null; st.token=0; st.loops=0;
    }
    if(window.__audScrubT){ clearTimeout(window.__audScrubT); window.__audScrubT=0; }
    if(window.__auditionFollowTimer){ try{ clearInterval(window.__auditionFollowTimer); }catch(_){ } window.__auditionFollowTimer=0; }
    if(window.__auditionFollowRaf){ try{ cancelAnimationFrame(window.__auditionFollowRaf); }catch(_){ } window.__auditionFollowRaf=0; }
    try{ if(typeof adt!=='undefined'&&adt) adt.forEach(clearTimeout), adt=[]; }catch(_){ }
    try{ if(typeof stopFx==='function') stopFx(); }catch(_){ }
    try{ aud.pause(); }catch(_){ }
    try{ aud2.pause(); }catch(_){ }
    try{ aud3.pause(); }catch(_){ }
    try{ if(window.__stopCuePreview) window.__stopCuePreview(); }catch(_){ }
    try{ if(typeof window.__syncTransportUI==='function') window.__syncTransportUI(); }catch(_){ }
    if(!silent){ try{ if(typeof drawWave==='function') drawWave(); }catch(_){ } }
  }catch(_){ }
};
window.__auditionTracksAt=function(sec,opts){
  opts=opts||{};
  const s=opts.scene||((typeof SC!=='undefined'&&SC&&SC[si])?SC[si]:null);
  if(!s) return;
  if(!opts.allowDuringAudition && window.__auditionState && window.__auditionState.active) return;
  try{ if(typeof acx==='function') acx(); }catch(_){ }
  const fps=opts.fps||((typeof $==='function'&&$('fps')&&+$('fps').value)||s.fps||12);
  const fl=(s&&Array.isArray(s.frames)&&s.frames.length)?s.frames:((typeof frames!=='undefined'&&frames)||[]);
  const fxc=(opts.fx||s.fx||((typeof FX!=='undefined'&&FX)?FX:[])||[]);
  const t=Math.max(0,+sec||0);
  try{ if(typeof playAud==='function') playAud(t, +s.d1||0, +s.d2||0, +s.d3||0, s, {audition:true}); }catch(_){ }
  if(opts.includeFx!==false&&fxc&&fxc.length){ try{ if(typeof playFx==='function') playFx(t, fl, fps, fxc, {audition:true}); }catch(_){ } }
  if(window.__audScrubT){ clearTimeout(window.__audScrubT); window.__audScrubT=0; }
  if(!opts.continuous){
    const ms=Math.max(40,+opts.briefMs||350);
    window.__audScrubT=setTimeout(function(){ window.__audScrubT=0; try{ window.__stopAudition(true,true); }catch(_){ } }, ms);
  }
};
window.__startAudition=async function(opts){
  opts=opts||{};
  const s=(typeof SC!=='undefined'&&SC&&SC[si])?SC[si]:null;
  if(!s) return false;
  try{ if(typeof busy!=='undefined'&&busy) return false; }catch(_){ }
  try{ if(typeof playing!=='undefined'&&playing&&typeof stop==='function') stop(); }catch(_){ }
  if(typeof ensureAudioReady==='function'){ try{ await ensureAudioReady(s); }catch(_){ } }
  if((s.fx||[]).some(function(c){return c&&c.d;})||(s._sceneScript&&s._sceneScript.audioCues&&s._sceneScript.audioCues.length)){ try{ await acx(); }catch(_){ } }
  try{ if(typeof busy!=='undefined'&&busy) return false; }catch(_){ }
  try{ window.__stopAudition(true); }catch(_){ }
  const fl=(s&&Array.isArray(s.frames)&&s.frames.length)?s.frames:((typeof frames!=='undefined'&&frames)||[]);
  if(!fl.length) return false;
  const fps=(typeof $==='function'&&$('fps')&&+$('fps').value)||s.fps||12;
  const mode=(opts.mode==='range')?'range':'scrub';
  const rng=(typeof window.__waveRangeInfo==='function')?window.__waveRangeInfo():null;
  let a=0,b=fl.length-1;
  if(mode==='range'){
    if(!rng){ if(typeof flash==='function') flash('Set From/To range first (drag waveform or use Set In/Out)'); return false; }
    a=rng.a; b=rng.b;
  } else if(opts.fromHere){
    const cf=(typeof cur!=='undefined'&&cur&&Number.isFinite(+cur.f))?Math.max(0,Math.round(+cur.f)):0;
    a=Math.min(fl.length-1,cf); b=fl.length-1;
  } else if(rng){ a=rng.a; b=rng.b; }
  else {
    const cf=(typeof cur!=='undefined'&&cur&&Number.isFinite(+cur.f))?Math.max(0,Math.round(+cur.f)):0;
    a=Math.min(fl.length-1,cf); b=fl.length-1;
  }
  a=Math.max(0,Math.min(fl.length-1,a));
  b=Math.max(a,Math.min(fl.length-1,b));
  const loopFrom=a;
  const timeAt=function(fi){ let t=0; for(let k=0;k<fi&&k<fl.length;k++) t+=Math.max(1,+fl[k].h||1)/fps; return t; };
  const durAt=function(x,y){ let t=0; for(let k=x;k<=y&&k<fl.length;k++) t+=Math.max(1,+fl[k].h||1)/fps; return t; };
  const loopEl=(typeof document!=='undefined')?document.getElementById('auditionLoop'):null;
  const loop=(opts.loop!=null)?!!opts.loop:(loopEl?!!loopEl.checked:true);
  const token=(window.__auditionToken=(window.__auditionToken||0)+1);
  const fromSec=timeAt(a), dur=durAt(a,b);
  const st=window.__auditionState=window.__auditionState||{};
  st.active=true; st.mode=mode; st.loop=loop; st.fromFrame=a; st.toFrame=b; st.fromSec=fromSec; st.toSec=fromSec+dur;
  st.startedPerf=(typeof performance!=='undefined'?performance.now():Date.now()); st.loops=0; st.source=opts.source||mode; st.token=token;
  const startAt=function(fi){
    if(!st.active||st.token!==token) return;
    const t=timeAt(fi);
    try{ if(typeof acx==='function') acx(); }catch(_){ }
    try{ if(typeof playAud==='function') playAud(t, +s.d1||0, +s.d2||0, +s.d3||0, s, {audition:true}); }catch(_){ }
    const fxList=(SC&&SC[si]&&SC[si].fx)||s.fx||((typeof FX!=='undefined'&&FX)?FX:[]);
    if(fxList&&fxList.length){ try{ if(typeof playFx==='function') playFx(t, fl, fps, fxList, {audition:true}); }catch(_){ } }
    else { try{ if(typeof stopFx==='function') stopFx(); }catch(_){ } }
  };
  const scheduleEnd=function(){
    if(window.__auditionTimer){ clearTimeout(window.__auditionTimer); window.__auditionTimer=0; }
    window.__auditionTimer=setTimeout(function(){
      if(!st.active||st.token!==token) return;
      if(!st.loop){ try{ window.__stopAudition(true); }catch(_){ } return; }
      st.loops=(st.loops||0)+1;
      try{ if(window.__audScrubT){ clearTimeout(window.__audScrubT); window.__audScrubT=0; } }catch(_){ }
      startAt(loopFrom);
      scheduleEnd();
      try{ if(typeof drawWave==='function') drawWave(); }catch(_){ }
    }, Math.max(30,dur*1000));
  };
  const followEl=(typeof document!=='undefined')?document.getElementById('audFollowTimeline'):null;
  const followTimeline=!!((s&&s.audFollow)||(followEl&&followEl.checked));
  if(window.__auditionFollowRaf){ try{ cancelAnimationFrame(window.__auditionFollowRaf); }catch(_){ } window.__auditionFollowRaf=0; }
  if(window.__auditionFollowTimer){ try{ clearInterval(window.__auditionFollowTimer); }catch(_){ } window.__auditionFollowTimer=0; }
  if(followTimeline){
    const frameTimes=[]; let accT=0;
    for(let k=0;k<fl.length;k++){ frameTimes.push(accT); accT+=Math.max(1,+fl[k].h||1)/fps; }
    const loopDur=Math.max(0.03,dur);
    const followStart=(typeof performance!=='undefined'?performance.now():Date.now());
    const tickFollow=function(){
      if(!st.active||st.token!==token){ if(window.__auditionFollowTimer){ try{ clearInterval(window.__auditionFollowTimer); }catch(_){ } window.__auditionFollowTimer=0; } return; }
      const elapsed=((typeof performance!=='undefined'?performance.now():Date.now())-followStart)/1000;
      const local=st.loop?(elapsed%loopDur):Math.min(loopDur,elapsed);
      const targetSec=fromSec+local;
      let fi=a;
      for(let k=0;k<fl.length;k++){ if(frameTimes[k]<=targetSec+1e-6) fi=k; else break; }
      fi=Math.max(a,Math.min(b,fi));
      try{
        if(typeof cur!=='undefined'&&cur&&cur.f!==fi){
          if(typeof go==='function') go(fi); else { cur.f=fi; if(typeof sync==='function') sync(); }
        }
      }catch(_){ }
    };
    try{ window.__auditionFollowTimer=setInterval(tickFollow,25); tickFollow(); }catch(_){ window.__auditionFollowTimer=0; }
  }
  startAt(a);
  scheduleEnd();
  try{ if(window.__syncTransportUI) window.__syncTransportUI(); }catch(_){ }
  try{ if(typeof drawWave==='function') drawWave(); }catch(_){ }
  return true;
};
window.__setTransportMode=function(mode,silent){
  mode=(mode==='scrub')?'scrub':'play';
  const prev=(window.__transportMode==='scrub')?'scrub':'play';
  if(prev===mode){ try{ window.__syncTransportUI(); }catch(_){ } return mode; }
  try{ if(window.__stopAudition) window.__stopAudition(true); }catch(_){ }
  try{ if(typeof playing!=='undefined'&&playing&&typeof stop==='function') stop(); }catch(_){ }
  window.__transportMode=mode;
  try{ window.__syncTransportUI(); }catch(_){ }
  try{ if(typeof drawWave==='function') drawWave(); }catch(_){ }
  if(!silent&&typeof flash==='function') flash(mode==='scrub'?'Scrub mode: Play/Audition runs audio-only audio loop (all tracks); waveform and scrub slider preview audio':'Play mode: Play runs timeline playback');
  return mode;
};
window.__toggleTransportMode=function(){ return window.__setTransportMode((window.__transportMode==='scrub')?'play':'scrub'); };

let fxs=[];
function stopFx(){fxs.forEach(n=>{try{n.stop()}catch(e){}});fxs=[]}
function playFx(t,fr,fps,clips,opts){stopFx();if(!ACX||!G3||!clips||!clips.length)return;const AM=window.AvaAudioMix;const sc=(typeof SC!=='undefined'&&SC&&SC[si])?SC[si]:null;if(opts&&opts.audition&&sc&&sc.audExclude&&sc.audExclude.f)return;const mode=AM&&AM.normSync?AM.normSync(sc&&sc.fSync):'event';if(mode==='stop')return;const now=ACX.currentTime+.03;for(const c of clips){if(!c.b)continue;let ts=0;for(let i=0;i<c.f&&i<fr.length;i++)ts+=Math.max(1,+fr[i].h||1)/fps;const p=AM&&AM.clipPlan?AM.clipPlan({clip:c,start:ts,sourceDur:c.b.duration,sceneDur:0,trackVol:1,trackMuted:false,amix:null,afIn:0,afOut:0}):null;if(!p){const off=t-ts;if(off>=c.b.duration)continue;const src=ACX.createBufferSource();src.buffer=c.b;const g=ACX.createGain();g.gain.value=c.v==null?1:c.v;src.connect(g);g.connect(G3);if(off>0)src.start(now,off);else src.start(now-off);fxs.push(src);continue}if(!p.audible)continue;if((mode==='event'||mode==='start')&&p.start<t-1e-6)continue;const from=Math.max(t,p.start),to=p.end;if(!(to>from+1e-4))continue;const bp=AM.breakpoints(p,from,to,1);if(!bp.length)continue;const when=now+Math.max(0,p.start-t);const src=ACX.createBufferSource();src.buffer=c.b;const g=ACX.createGain();for(let i=0;i<bp.length;i++){const gt=Math.max(when,when+(bp[i][0]-from));const gv=Math.max(0,+bp[i][1]||0);if(i===0)g.gain.setValueAtTime(gv,when);else g.gain.linearRampToValueAtTime(gv,gt)}src.connect(g);g.connect(G3);const off=Math.max(0,from-p.start),dur=to-from;try{src.start(when,off,dur);src.stop(when+dur)}catch(e){try{src.start(when,off)}catch(_){}}fxs.push(src)}}
function fxUI(){const g=$('fxl');if(!g)return;g.innerHTML='';FX.forEach((c,i)=>{const r=document.createElement('div');r.className='ly';const b=document.createElement('button');b.textContent='Fr '+(c.f+1);b.title='Go to this frame';b.onclick=()=>go(c.f);const n=document.createElement('span');n.textContent=c.n;n.title=c.n;n.style.cssText='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';const v=document.createElement('input');v.type='range';v.min=5;v.max=100;v.value=(c.v==null?1:c.v)*100;v.oninput=()=>{if(window.__procBlock&&window.__procBlock()){v.value=String((c.v==null?1:c.v)*100);return}c.v=v.value/100};const x=document.createElement('button');x.textContent='✕';x.title='Remove this effect';x.onclick=()=>{if(window.__procBlock&&window.__procBlock())return;FX.splice(i,1);fxUI();buildTL();save()};r.append(b,n,v,x);g.append(r)})}
$('fxa').onclick=()=>{if(busy)return;$('fxf').click()};
$('fxf').onchange=async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;if(window.__procBlock&&window.__procBlock())return;const _wfB=window.__wsBefore&&window.__wsBefore();const f0=cur.f,sc=SC[si];let _warn='';for(const f of fs){const d=await new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x.readAsDataURL(f)});const b=await decBuf(d);if(!b){flash('Could not read '+f.name);continue}let _a=null;if(window.__audioLibAuto){try{_a=await window.__audioLibAuto(f.name,d,{kind:'import',mime:f.type,size:f.size,dur:b.duration})}catch(_){}}(SC[si]===sc?FX:(sc.fx=sc.fx||[])).push({n:f.name,f:f0,d,b,v:1,dur:b.duration,...(_a?{aId:_a.id}:{})});if(!_warn&&window.__largeAssetNote)_warn=window.__largeAssetNote('audio',f.size);}fxUI();buildTL();save();if(window.__wsCommit)window.__wsCommit(_wfB,'Add audio effect clip');flash('Effect added at frame '+(f0+1)+(_warn?' - '+_warn:'')); drawWave();};
$('fxr').onclick=()=>{if(busy)return;if(window.__procBlock&&window.__procBlock())return;const run=()=>{const k=FX.filter(c=>c.f!=cur.f);FX.splice(0,FX.length,...k);fxUI();buildTL();save()};if(window.__wsRun)window.__wsRun('Remove effect clip',run);else run()};
const MN=['Shut','Small','Mid','Wide','Round','Teeth','Frown','Smile'];
function _ensureMouthSlots(){ if(!Array.isArray(MS)) MS=[]; while(MS.length<MN.length) MS.push(null); if(MS.length>MN.length) MS.length=MN.length; }
_ensureMouthSlots();
function mouthUI(){_ensureMouthSlots();MN.forEach((n,i)=>{const b=$('ms'+i);if(b)b.textContent=n+(MS[i]?' ✓':'')})}
MN.forEach((n,i)=>{const b=$('ms'+i); if(!b) return; b.onclick=()=>{if(busy)return;if(window.__procBlock&&window.__procBlock())return; if(LM[cur.l].s){flash('Turn off Hold on this layer first');return}bake(cur.f,cur.l);MS[i]=cloneC(lay());mouthUI();flash('Saved mouth shape: '+n);save()};});
$('mc').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;MS.fill(null);mouthUI();flash('Mouth shapes cleared');save()};
const dAB=d=>{const bin=atob(d.split(',')[1]),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a.buffer};
{const b=$('ma');b.onclick=async()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Overwrite layer?';setTimeout(()=>{b.dataset.a='';b.textContent='Apply to range'},3000);return}b.dataset.a='';b.textContent='Apply to range';
if(window.__procBlock&&window.__procBlock())return;if(pre())return; const s=SC[si];
if(!s.auD){flash('Add a dialogue track first, and wait a moment for it to load');return}
if(LM[cur.l].s){flash('Turn off Hold on this layer first');return}
const have=MS.map((m,i)=>m?i:-1).filter(i=>i>=0);if(!have.length){flash('Save at least one mouth shape first');return}
flash('Analysing dialogue (visemes)...');let buf=null;
try{ buf=await decBuf(s.auD); }catch(e){}
if(!buf){flash('Could not read the dialogue audio');return}
const ch=buf.getChannelData(0),sr=buf.sampleRate,fps=+$('fps').value||s.fps||12,d1=s.d1||0,lo=LO(),hi=HI();
const AM=window.AvaAudioMix, LS=AM&&AM.lipSync;
if(!LS){flash('Lip-sync analyzer unavailable');return}
const spans=[];
for(let i=lo;i<=hi;i++){
  const t0=AM.frameTime(s,i)-d1, t1=AM.frameTime(s,i+1)-d1;
  spans.push([Math.max(0,Math.min(buf.duration,t0)),Math.max(0,Math.min(buf.duration,t1))]);
}
const sens=Math.max(0.1,(+$('msn').value||50)/50);
const res=LS.analyzeFrames(ch,sr,spans,{sensitivity:sens});
const avail=Array.from({length:MN.length},(_,k)=>!!MS[k]);
const lvl=res.visemes.map(k=>{const slot=LS.fallbackSlot(k,avail);return slot>=0?slot:have[0]});
for(let i=lo;i<=hi;i++){const q=frames[i].c[cur.l];delete q._t;const x=q.getContext('2d');x.clearRect(0,0,W,H);x.drawImage(MS[lvl[i-lo]],0,0)}
s.mouth=MS;
s.lipSync={from:lo,to:hi,fps:fps,engine:'viseme-v2',visemes:res.visemes.slice(),slots:lvl.slice(),at:Date.now()};
hist=[];redo=[];sync();flash('Mouth shapes applied (viseme mapping) to frames '+(lo+1)+' to '+(hi+1))}}
const DB=()=>new Promise((res,rej)=>{const r=indexedDB.open('flipbook',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>res(r.result);r.onerror=()=>rej()});
let st=0,_saveTok=0,_flushPromise=null,_saveDirty=false;
function _autosaveMsg(state,msg){const el=document.getElementById('autosaveState');if(!el)return;el.dataset.state=state;el.textContent=msg}
function _autosaveTime(t){try{return new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})}catch(e){return ''}}
function _runAutosaveFlush(){
  if(_flushPromise) return _flushPromise;
  clearTimeout(st);st=0;
  const tok=++_saveTok;
  const p=(async function(){
    try{
      _autosaveMsg('saving','Autosave: saving?');
      const data=await packAsync();
      if(tok!==_saveTok) return false;
      const d=await DB();
      await new Promise((res,rej)=>{const tx=d.transaction('p','readwrite');tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error||new Error('autosave failed'));tx.onabort=()=>rej(tx.error||new Error('autosave aborted'));tx.objectStore('p').put(data,'cur')});
      if(tok!==_saveTok) return false;
      _saveDirty=false;
      _autosaveMsg('saved','Autosave: saved '+_autosaveTime(Date.now()));
      return true;
    }catch(e){
      if(tok===_saveTok) _autosaveMsg('error','Autosave failed - use Save project');
      return false;
    }
  })();
  _flushPromise=p;
  p.then(()=>{if(_flushPromise===p)_flushPromise=null},()=>{if(_flushPromise===p)_flushPromise=null});
  return p;
}
window.__autosaveNow=function(){_saveDirty=true;return _runAutosaveFlush()};
window.__autosaveState=function(){return {dirty:_saveDirty,flushing:!!_flushPromise,state:(document.getElementById('autosaveState')||{}).dataset?document.getElementById('autosaveState').dataset.state:'none'}};
function save(){clearTimeout(st);if(typeof markThumb==='function')markThumb(cur.f);_saveDirty=true;_autosaveMsg('pending','Autosave: pending?');++_saveTok;const heavy=SC.some(s=>(s.auD||'').length+(s.au2D||'').length+(s.au3D||'').length+(s.fx||[]).reduce((n,c)=>n+(c.d||'').length,0)>400000);const wait=heavy?8000:(W*H>1e6?6000:1500);st=setTimeout(function(){st=0;if(_flushPromise){_flushPromise.then(()=>{if(_saveDirty)_runAutosaveFlush()})}else _runAutosaveFlush()},wait)}
async function load(){try{const d=await DB();const r=await new Promise((res,rej)=>{const q=d.transaction('p').objectStore('p').get('cur');q.onsuccess=()=>res(q.result);q.onerror=rej});if(!r){_autosaveMsg('idle','Autosave: on');return}await unpack(r);_saveDirty=false;sync();_autosaveMsg('restored','Autosave: restored '+_autosaveTime(Date.now()))}catch(e){_autosaveMsg('error','Autosave restore failed - opened new project')}}
try{document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'&&_saveDirty)_runAutosaveFlush()});window.addEventListener('pagehide',function(){if(_saveDirty)_runAutosaveFlush()})}catch(e){}
$('nw').onclick=()=>{if(window.__nestEditing&&window.__nestEditing())return flash('Save or close nested timeline first');if(busy)return flash('Busy…');const b=$('nw');if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Click again to clear';setTimeout(()=>{b.dataset.a='';b.textContent='New'},3000);return}b.dataset.a='';b.textContent='New';if(playing)stop();clearTimeout(st);_saveTok++;adt.forEach(clearTimeout);adt=[];stopFx();LM=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0}];frames=[newFrame()];cur={f:0,l:1};hist=[];redo=[];sel=null;bg='#ffffff';$('bgc').value=bg;SC=[{n:'Scene 1',au:'',layerTimeline:{},cameraTimeline:[]}];si=0;CAM=[];REF=null;CAPS=[];MS=Array((typeof MN!=='undefined'&&MN.length)||8).fill(null);FX=[];TK={};PROPS=[];PSEL=-1;propUI();FLASHES=[];window._flashes=[];$('d1').value=0;$('d2').value=0;$('d3').value=0;$('dv').value=100;if(window.__audioLibReset)window.__audioLibReset();if(window.__resetAudioMixUI)window.__resetAudioMixUI();if(window.__upgradeReset)window.__upgradeReset();setAud('');setAud2('');setAud3('');fillSC();sync()};
let _procScratchCv=null;const _procScratch=()=>_procScratchCv||(_procScratchCv=mk());
const lay=()=>{const m=LM[cur.l];if(!m)return _procScratch();if(m.s&&m.sc)return m.sc;if(m._sceneScript||m._specAnim)return _procScratch();const f=frames[cur.f];const q=f&&f.c&&f.c[cur.l];return q||_procScratch()},lc=()=>lay().getContext('2d');
function bindLayerFX(){
  const lb=$('lblend'); if(lb) lb.onchange=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=LM[cur.l]; if(m) lb.value=m.blend||'source-over'; return; } if(!LM[cur.l])return; LM[cur.l].blend=lb.value; render(); frames.forEach((_,k)=>thumb(k)); save(); };
  const mb=$('mblur'); if(mb) mb.oninput=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=LM[cur.l]; if(m) mb.value=String(+m.blur||0); return; } if(!LM[cur.l])return; LM[cur.l].blur=+mb.value||0; if(window.__fxStackSyncLegacy)window.__fxStackSyncLegacy(LM[cur.l],'blur'); render(); frames.forEach((_,k)=>thumb(k)); save(); };
  const cb=$('chroma'); if(cb) cb.oninput=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=LM[cur.l]; if(m) cb.value=String(+m.chroma||0); return; } if(!LM[cur.l])return; LM[cur.l].chroma=+cb.value||0; if(window.__fxStackSyncLegacy)window.__fxStackSyncLegacy(LM[cur.l],'chroma'); render(); frames.forEach((_,k)=>thumb(k)); save(); };
  const em=$('eraseMode'); if(em) em.onchange=()=>{ eraseMode=em.value; };
}
let eraseMode='normal';
let shapeA=null; // {points:[{x,y}], layer, frame}
let lastLassoPts=null;
bindLayerFX();
const txtBtn=$('txtBtn'); if(txtBtn) txtBtn.onclick=()=>{ setTool('text'); flash('Text tool: click canvas to place text.'); };
function avaReadTextAnimPanel(){
  const val=id=>{ const el=document.getElementById(id); return el?el.value:''; };
  const mode=String(val('txtCharAnim')||'').toLowerCase();
  const out={};
  if(['typewriter','fade','pop','wave'].indexOf(mode)>=0){
    out.charAnim=mode;
    const st=+val('txtCharStagger'), du=+val('txtCharDur'), am=+val('txtCharAmp');
    out.charStagger=Math.max(0,Math.min(30,Number.isFinite(st)?st:2));
    out.charDuration=Math.max(1,Math.min(60,Number.isFinite(du)?du:8));
    out.charAmp=Math.max(0,Math.min(80,Number.isFinite(am)?am:12));
  }
  return out;
}
function avaWriteTextAnimPanel(t){
  t=t||{};
  const set=(id,v)=>{ const el=document.getElementById(id); if(el) el.value=String(v); };
  const a=(window.AvaTextAnim&&window.AvaTextAnim.animSettings)?window.AvaTextAnim.animSettings(t):null;
  set('txtCharAnim', a&&a.mode?a.mode:'');
  set('txtCharStagger', a&&a.stagger!=null?a.stagger:2);
  set('txtCharDur', a&&a.duration!=null?a.duration:8);
  set('txtCharAmp', a&&a.amp!=null?a.amp:12);
}
function avaApplyTextAnimFields(t){
  const a=avaReadTextAnimPanel();
  if(a.charAnim){ t.charAnim=a.charAnim; t.charStagger=a.charStagger; t.charDuration=a.charDuration; t.charAmp=a.charAmp; }
  else { delete t.charAnim; delete t.charStagger; delete t.charDuration; delete t.charAmp; }
}
const txtApply=$('txtApply'); if(txtApply) txtApply.onclick=()=>{
  const fr=frames[cur.f]; if(!fr||!Array.isArray(fr.txt)) return flash('No text object selected');
  const t=fr.txt.find(x=>x&&x.id===window.__selTextId);
  if(!t) return flash('Select a text object first (use Text tool and click it)');
  t.text=($('txtIn')?.value||'').slice(0,200);
  t.font=$('txtFont')?.value||t.font||'Impact, Arial Black, sans-serif';
  t.size=Math.max(8,Math.min(300,+($('txtSize')?.value||t.size||48)));
  t.outline=!!($('txtOutline')&&$('txtOutline').checked);
  t.align=($('txtAlign')&&$('txtAlign').value)||t.align||'left';
  t.lineHeight=Math.max(0.6,Math.min(3,+($('txtLH')?.value||t.lineHeight||1.2)||1.2));
  t.opacity=Math.max(0,Math.min(1,(+($('txtOp')?.value ?? Math.round((t.opacity==null?1:t.opacity)*100))||0)/100));
  t.color=($('txtFill')&&$('txtFill').value)||t.color||color;
  t.stroke=($('txtStroke')&&$('txtStroke').value)||t.stroke||'#000000';
  t.dynamic=!!($('txtDynamic')&&$('txtDynamic').checked);
  const _sp=($('txtSpacing')&&$('txtSpacing').value);
  t.spacing=Math.max(-20,Math.min(80,+(_sp==null?0:_sp)||0));
  avaApplyTextAnimFields(t);
  const _tpath=($('txtPath')&&$('txtPath').value)||'';
  if(_tpath==='custom'){
    if(Array.isArray(t.textPathPoints)&&t.textPathPoints.length>=2) t.textPath='custom';
    else { delete t.textPath; delete t.textPathPoints; flash('Attach a vector stroke first (Path from stroke)'); }
  } else if(_tpath){ t.textPath=_tpath; delete t.textPathPoints; }
  else { delete t.textPath; delete t.textPathPoints; }
  render(); thumb(cur.f); save(); flash('Text object updated');
};
const txtInEl=$('txtIn'); if(txtInEl && !txtInEl.dataset.txtEnter){ txtInEl.dataset.txtEnter='1'; txtInEl.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); const b=$('txtApply'); if(b) b.click(); } }); }
const txtDel=$('txtDel'); if(txtDel) txtDel.onclick=()=>{
  const fr=frames[cur.f]; if(!fr||!Array.isArray(fr.txt)) return flash('No text object selected');
  const i=fr.txt.findIndex(x=>x&&x.id===window.__selTextId);
  if(i<0) return flash('Select a text object first');
  fr.txt.splice(i,1); window.__selTextId=null; render(); thumb(cur.f); save(); flash('Text object deleted');
};
const txtDup=$('txtDup'); if(txtDup) txtDup.onclick=()=>{
  const fr=frames[cur.f]; if(!fr||!Array.isArray(fr.txt)) return flash('No text object selected');
  const t=fr.txt.find(x=>x&&x.id===window.__selTextId);
  if(!t) return flash('Select a text object first');
  const copy=JSON.parse(JSON.stringify(t));
  copy.id='txt_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
  copy.x=(+copy.x||0)+16; copy.y=(+copy.y||0)+16;
  fr.txt.push(copy); window.__selTextId=copy.id;
  render(); thumb(cur.f); save(); flash('Text object duplicated');
};
const txtFront=$('txtFront'); if(txtFront) txtFront.onclick=()=>{
  const fr=frames[cur.f]; if(!fr||!Array.isArray(fr.txt)) return flash('No text object selected');
  const i=fr.txt.findIndex(x=>x&&x.id===window.__selTextId); if(i<0) return flash('Select a text object first');
  const [t]=fr.txt.splice(i,1); fr.txt.push(t); render(); thumb(cur.f); save(); flash('Text moved to front');
};
const txtBack=$('txtBack'); if(txtBack) txtBack.onclick=()=>{
  const fr=frames[cur.f]; if(!fr||!Array.isArray(fr.txt)) return flash('No text object selected');
  const i=fr.txt.findIndex(x=>x&&x.id===window.__selTextId); if(i<0) return flash('Select a text object first');
  const [t]=fr.txt.splice(i,1); fr.txt.unshift(t); render(); thumb(cur.f); save(); flash('Text moved to back');
};
const txtRaster=$('txtRaster'); if(txtRaster) txtRaster.onclick=()=>{
  const fr=frames[cur.f]; if(!fr||!Array.isArray(fr.txt)) return flash('No text object selected');
  const i=fr.txt.findIndex(x=>x&&x.id===window.__selTextId); if(i<0) return flash('Select a text object first');
  if(typeof pre==='function' && pre()) return;
  if(typeof isRig==='function' && isRig(cur.l)){ flash('Select a raster layer to rasterize text'); return; }
  const t=fr.txt[i];
  if(typeof pushH==='function') pushH();
  const x=(typeof lc==='function')?lc():null; if(!x) return flash('No active drawing layer');
  if(typeof avaDrawTextObject==='function') avaDrawTextObject(x,t,{fi:cur.f,tf:cur.f,baseAlpha:1});
  else {
    x.save();
    x.globalAlpha = (t.opacity==null?1:+t.opacity);
    x.fillStyle = t.color||'#16202b';
    x.strokeStyle = t.stroke||'#000';
    x.lineWidth = Math.max(1,(+t.size||48)*(t.outline?0.08:0.05));
    x.font = `${Math.max(8,Math.min(300,+t.size||48))}px ${t.font||'Impact, Arial Black, sans-serif'}`;
    x.textBaseline='top';
    x.textAlign = t.align||'left';
    const lines=String(t.text||'').split(/\n/);
    const lh=(+t.lineHeight||1.2)*(+t.size||48);
    lines.forEach((ln,li)=>{ const y=(+t.y||0)+li*lh; if(t.outline) x.strokeText(ln,+t.x||0,y); x.fillText(ln,+t.x||0,y); });
    x.restore();
  }
  fr.txt.splice(i,1); window.__selTextId=null;
  render(); thumb(cur.f); save(); flash('Text rasterized to active layer (text object removed)');
};
const txtSvg=$('txtSvg'); if(txtSvg) txtSvg.onclick=()=>{
  const fr=frames[cur.f]; if(!fr||!Array.isArray(fr.txt)) return flash('No text object selected');
  const t=fr.txt.find(x=>x&&x.id===window.__selTextId); if(!t) return flash('Select a text object first');
  const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const snip=(typeof window.__textObjectToSVG==='function')?window.__textObjectToSVG(t,{fi:cur.f,tf:cur.f}):('<text>'+esc(typeof avaTextResolve==='function'?avaTextResolve(t,cur.f,cur.f):(t.text||''))+'</text>');
  const css=(t.font&&typeof window.__embeddedFontCss==='function')?window.__embeddedFontCss(t.font):'';
  const defs=css?('<defs><style>'+css+'</style></defs>'):'';
  const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs}\n  ${snip}\n</svg>`;
  const blob=new Blob([svg],{type:'image/svg+xml'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='text-vector.svg'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  window.__lastTextSvg=svg;
  flash(css?'SVG text exported (vector text + embedded font)':'SVG text exported (vector text element)');
};
const txtTrace=$('txtTrace'); if(txtTrace) txtTrace.onclick=()=>{ if(typeof window.__traceTextToVectorShapes==='function') window.__traceTextToVectorShapes(); else flash('Text trace not available'); };
const txtFontLoad=$('txtFontLoad'); const fontFile=$('fontFile');
if(txtFontLoad && fontFile) txtFontLoad.onclick=()=>fontFile.click();
if(fontFile) fontFile.onchange=async (e)=>{
  const f=e.target.files && e.target.files[0]; e.target.value='';
  if(!f) return;
  try{
    if(typeof window.__loadGlyphFontFromFile!=='function'){ flash('Glyph font loader not available'); return; }
    await window.__loadGlyphFontFromFile(f);
    const nm = (typeof window.__glyphFontName==='function' && window.__glyphFontName()) || f.name || 'font';
    const fam = (typeof window.__glyphFontFamily==='function' && window.__glyphFontFamily()) || '';
    if(fam){
      const sel=$('txtFont');
      if(sel){
        let has=false; for(let oi=0;oi<sel.options.length;oi++){ if(sel.options[oi].value===fam){ has=true; break; } }
        if(!has){ const opt=document.createElement('option'); opt.value=fam; opt.textContent='Embedded: '+(nm.length>16?nm.slice(0,13)+'...':nm); sel.appendChild(opt); }
        sel.value=fam;
      }
      const fr=frames[cur.f], t=(fr&&Array.isArray(fr.txt))?fr.txt.find(x=>x&&x.id===window.__selTextId):null;
      if(t){ t.font=fam; render(); if(typeof thumb==='function')thumb(cur.f); save(); }
    }
    if(txtFontLoad){ txtFontLoad.textContent = 'Font: ' + (nm.length>18?nm.slice(0,15)+'...':nm); txtFontLoad.title = 'Loaded + embedded font for glyph outlines/text SVG: ' + nm + ' (click to load another)'; }
    if(fam && typeof save==='function') save();
    flash('Font loaded + embedded' + (fam?' (selected in Font dropdown)':'') + ': ' + nm);
  }catch(err){ console.error(err); flash('Font load failed: ' + (err&&err.message?err.message:err)); }
};
const txtGlyph=$('txtGlyph'); if(txtGlyph) txtGlyph.onclick=async ()=>{ if(typeof window.__textToGlyphOutlines==='function') await window.__textToGlyphOutlines(); else flash('Glyph outline conversion not available'); };
const txtCX=$('txtCX'); if(txtCX) txtCX.onclick=()=>{
  const fr=frames[cur.f]; if(!fr||!Array.isArray(fr.txt)) return flash('No text object selected');
  const t=fr.txt.find(x=>x&&x.id===window.__selTextId); if(!t) return flash('Select a text object first');
  const c=mk().getContext('2d'); c.font = `${Math.max(8,Math.min(300,+t.size||48))}px ${t.font||'Impact, Arial Black, sans-serif'}`;
  const lines=(typeof avaTextResolve==='function'?avaTextResolve(t,cur.f,cur.f):String(t.text||'')).split(/\n/);
  const sp=(typeof avaTextSpacing==='function')?avaTextSpacing(t):0;
  const w=Math.max(10,...lines.map(ln=>c.measureText(ln).width+sp*Math.max(0,ln.length-1)));
  if((typeof avaTextPathKind==='function')&&avaTextPathKind(t)) t.x = Math.round(W/2);
  else if((t.align||'left')==='center') t.x = Math.round(W/2);
  else if((t.align||'left')==='right') t.x = Math.round(W/2 + w/2);
  else t.x = Math.round(W/2 - w/2);
  render(); thumb(cur.f); save(); flash('Text centered horizontally');
};
const txtCY=$('txtCY'); if(txtCY) txtCY.onclick=()=>{
  const fr=frames[cur.f]; if(!fr||!Array.isArray(fr.txt)) return flash('No text object selected');
  const t=fr.txt.find(x=>x&&x.id===window.__selTextId); if(!t) return flash('Select a text object first');
  const lines=(typeof avaTextResolve==='function'?avaTextResolve(t,cur.f,cur.f):String(t.text||'')).split(/\n/); const lh=(+t.lineHeight||1.2)*(+t.size||48); const h=Math.max(lh, lines.length*lh);
  t.y = Math.round(H/2 - h/2);
  render(); thumb(cur.f); save(); flash('Text centered vertically');
};
const txtPathAttach=$('txtPathAttach'); if(txtPathAttach) txtPathAttach.onclick=()=>{
  const fr=frames[cur.f]; const t=(fr&&Array.isArray(fr.txt))?fr.txt.find(x=>x&&x.id===window.__selTextId):null;
  if(!t) return flash('Select a text object first');
  let shapes=[];
  try{ shapes=(typeof pathList==='function')?pathList():(fr.v&&Array.isArray(fr.v[cur.l])?fr.v[cur.l]:[]); }catch(_){ shapes=[]; }
  const P=window.__PATH||{};
  let idx=(P.sel>=0&&P.sel<shapes.length)?P.sel:((Array.isArray(P.sels)&&P.sels.length)?P.sels[0]:-1);
  if(idx<0||!shapes[idx]) return flash('Select a vector stroke shape first (Vector Path tool)');
  const TA=window.AvaTextAnim;
  const att=(TA&&TA.attachPathFromShape)?TA.attachPathFromShape(shapes[idx]):null;
  if(!att) return flash('Selected shape has no usable path geometry');
  t.textPath='custom'; t.textPathPoints=att.points; t.x=att.x; t.y=att.y;
  const sel=$('txtPath'); if(sel) sel.value='custom';
  render(); thumb(cur.f); save(); flash('Text path attached from selected vector stroke ('+att.points.length+' pts)');
};


function shapeFromLasso(pts, sample=40){
  if(!pts || pts.length<3) return null;
  // resample polyline to fixed count
  const seg=[]; let total=0;
  for(let i=0;i<pts.length;i++){ const a=pts[i], b=pts[(i+1)%pts.length]; const d=Math.hypot(b.x-a.x,b.y-a.y); seg.push({a,b,d}); total+=d; }
  if(total<=0) return null;
  const out=[]; for(let i=0;i<sample;i++){ let t=i/sample*total; for(const s0 of seg){ if(t<=s0.d || s0===seg[seg.length-1]){ const r=s0.d? t/s0.d:0; out.push({x:s0.a.x+(s0.b.x-s0.a.x)*r, y:s0.a.y+(s0.b.y-s0.a.y)*r}); break;} t-=s0.d; } }
  return out;
}
function drawShapePoints(ctx, pts, close=true){
  if(!pts||!pts.length) return;
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for(let i=1;i<pts.length;i++) ctx.lineTo(pts[i].x, pts[i].y); if(close) ctx.closePath();
}
function alignShapePts(a,b){
  if(!a||!b||!a.length||!b.length) return b||[];
  const n=Math.min(a.length,b.length);
  let best=b, bestD=Infinity;
  for(let off=0;off<n;off++){
    let d=0; for(let i=0;i<n;i++){ const p=b[(i+off)%n]; const dx=p.x-a[i].x, dy=p.y-a[i].y; d+=dx*dx+dy*dy; if(d>bestD) break; }
    if(d<bestD){bestD=d; best=[]; for(let i=0;i<n;i++) best.push(b[(i+off)%n]); }
  }
  // also try reversed order
  const rb=b.slice().reverse();
  for(let off=0;off<n;off++){
    let d=0; for(let i=0;i<n;i++){ const p=rb[(i+off)%n]; const dx=p.x-a[i].x, dy=p.y-a[i].y; d+=dx*dx+dy*dy; if(d>bestD) break; }
    if(d<bestD){bestD=d; best=[]; for(let i=0;i<n;i++) best.push(rb[(i+off)%n]); }
  }
  return best;
}
function lerpPts(a,b,t){ const n=Math.min(a.length,b.length); const out=[]; for(let i=0;i<n;i++){ out.push({x:a[i].x+(b[i].x-a[i].x)*t, y:a[i].y+(b[i].y-a[i].y)*t}); } return out; }
function captureShapeFromCurrentSelectionOrLayer(){
  if(lastLassoPts && lastLassoPts.length>5) return {pts:shapeFromLasso(lastLassoPts, 48), layer:cur.l, frame:cur.f};
  // fallback: use bounding box of non-transparent pixels on current layer
  const c=lay(), x=c.getContext('2d'), im=x.getImageData(0,0,W,H).data; let x0=W,y0=H,x1=-1,y1=-1;
  for(let y=0;y<H;y+=2){ for(let xx=0;xx<W;xx+=2){ const a=im[(y*W+xx)*4+3]; if(a>10){ if(xx<x0)x0=xx; if(xx>x1)x1=xx; if(y<y0)y0=y; if(y>y1)y1=y; } } }
  if(x1<0) return null; const pad=6; x0=Math.max(0,x0-pad); y0=Math.max(0,y0-pad); x1=Math.min(W-1,x1+pad); y1=Math.min(H-1,y1+pad);
  const pts=[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
  return {pts:shapeFromLasso(pts,48), layer:cur.l, frame:cur.f};
}
function bindShapeTweenUI(){
  const aBtn=$('stA'), gBtn=$('stGen'), cBtn=$('stClr');
  if(aBtn) aBtn.onclick=()=>{ const s=captureShapeFromCurrentSelectionOrLayer(); if(!s){flash('No shape found. Draw something or use Lasso first.'); return;} shapeA=s; flash('Shape A saved (frame '+(s.frame+1)+', layer '+(s.layer+1)+'). Now edit/draw Shape B on same layer and click Shape Tween.'); };
  if(cBtn) cBtn.onclick=()=>{ shapeA=null; flash('Shape tween cleared.'); };
  if(gBtn) gBtn.onclick=()=>{
    if(window.__procBlock&&window.__procBlock())return;if(pre()) return;
    if(!shapeA){ flash('Set Shape A first (use Lasso or draw a shape).'); return; }
    if(shapeA.layer!==cur.l){ flash('Shape tween: switch to the same layer used for Shape A (layer '+(shapeA.layer+1)+').'); cur.l=shapeA.layer; sync(); return; }
    const b= captureShapeFromCurrentSelectionOrLayer(); if(!b||!b.pts){ flash('Could not read Shape B.'); return; }
    const bPts = alignShapePts(shapeA.pts, b.pts);
    const n=Math.max(1,Math.min(60, +($('stFrames')?.value||8)));
    const start=cur.f; const L=cur.l;
    const s=SC[si];
    const before=window.__captureTimeline ? window.__captureTimeline() : null;
    const out=[];
    for(let i=1;i<=n;i++){ const t=i/(n+1); const pts=lerpPts(shapeA.pts,bPts,t); const fr=clone(frames[start]); fr.h=1; // clear target layer then draw morphed shape
      const c=fr.c[L]; const x=c.getContext('2d'); x.clearRect(0,0,W,H); x.save(); x.strokeStyle=color; x.fillStyle=color; x.lineWidth=size; x.lineJoin='round'; x.lineCap='round';
      // simple morph stroke/fill
      drawShapePoints(x,pts,true); x.globalAlpha=0.15; x.fill(); x.globalAlpha=1; x.stroke(); x.restore();
      delete c._t; // shape tween bakes pixels; no transform carryover
      out.push(fr);
    }
    frames.splice(start+1,0,...out);
    if(window.__timelineFramesInsert) window.__timelineFramesInsert(start+1,n);
    // Mark a shape span on the timeline for visibility (no transform interpolation; pixels are baked).
    if(s && window.AvaTimeline && !isRig(L)){
      if(!s.layerTimeline||typeof s.layerTimeline!=='object') s.layerTimeline={};
      // endpoint keys preserve current transform; span marks the generated range
      const m0 = (frames[start]&&frames[start].c[L]&&frames[start].c[L]._t) ? frames[start].c[L]._t : [1,0,0,1,0,0];
      window.AvaTimeline.setLayerTransformKey(s,L,start,m0,'linear');
      window.AvaTimeline.setLayerTransformKey(s,L,start+n,m0,'linear');
      const _sp = window.AvaTimeline.setLayerSpan(s,L,start,start+n,'shape','linear'); if(_sp) _sp.shapeTween='raster';
    }
    if(before && window.__pushTimelineHistory) window.__pushTimelineHistory(before, window.__captureTimeline(), 'Shape tween');
    else if(window.__commitTimelineScene) window.__commitTimelineScene();
    hist=[]; go(start+1); sync(); save();
    flash(`Shape tween generated (${out.length} frames, timeline span marked). Tip: use line/shape drawings for best results.`);
  };
}
bindShapeTweenUI();

