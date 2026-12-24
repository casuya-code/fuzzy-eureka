/* ===== Rig / VFX / Action additions ===== */
const RJOINTS=['head','neck','spineCtrl','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'];
function drawRigHandles(c,pose){const j=stretchedJoints(pose);c.save();c.fillStyle='#4fb0ff';c.strokeStyle='#fff';c.lineWidth=1.5;for(const k of RJOINTS){c.beginPath();c.arc(j[k].x,j[k].y,5,0,Math.PI*2);c.fill();c.stroke();}c.restore();if(window.__upgradePinDraw)window.__upgradePinDraw(c,pose);}
function rigHit(pose,pt){const j=stretchedJoints(pose);let best=null,bd=999;for(const k of RJOINTS){const d=Math.hypot(j[k].x-pt.x,j[k].y-pt.y);if(d<bd){bd=d;best=k}}const rect=cv.getBoundingClientRect();const tol=Math.max(10,18*W/Math.max(1,rect.width));return bd<=tol?best:null}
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
  } else if(name==='spineCtrl'){ // move spine control point, also shift neck and hip proportionally
    const nx=to.x, ny=to.y;
    j.spineCtrl.x=nx; j.spineCtrl.y=ny;
    // adjust neck to stay aligned with spine curve
    j.neck.x = (nx + j.head.x) / 2;
    j.neck.y = (ny + j.head.y) / 2;
    // hip follows the spine control with less intensity
    j.hip.x = j.hip.x + (nx - j.spineCtrl.x) * 0.5;
    j.hip.y = j.hip.y + (ny - j.spineCtrl.y) * 0.5;
  } else if(name==='hip'){moveAll(['hip','lKn','rKn','lFo','rFo']);}
  else if(name==='lSh'||name==='rSh'){j[name].x=to.x;j[name].y=to.y;}
  else if(name==='lEl'||name==='rEl'){j[name].x=to.x;j[name].y=to.y;}
  else if(name==='lKn'||name==='rKn'){j[name].x=to.x;j[name].y=to.y;}
  else if(name==='lHa'){solveIK(pose,'lHa',to)}
  else if(name==='rHa'){solveIK(pose,'rHa',to)}
  else if(name==='lFo'){solveIK(pose,'lFo',to)}
  else if(name==='rFo'){solveIK(pose,'rFo',to)}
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
}
window.__rigPoseStatusText=rigPoseStatusText;
$('rgc').oninput=e=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const p=getEditPose();p.stroke=e.target.value;commitRigPose(p)};
$('rgw').oninput=e=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const p=getEditPose();p.width=+e.target.value||6;commitRigPose(p)};
$('rgh').onchange=e=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const p=getEditPose();p.head=e.target.value;commitRigPose(p)};
$('rgs').oninput=e=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const p=getEditPose();const ns=(+e.target.value||100)/100;const os=p.scale||1;const cxp=p.j.hip.x,cyp=p.j.hip.y;for(const k in p.j){p.j[k].x=cxp+(p.j[k].x-cxp)*ns/os;p.j[k].y=cyp+(p.j[k].y-cyp)*ns/os}p.scale=ns;commitRigPose(p)};
function getEditPose(){const m=LM[cur.l]; if(!isRig(cur.l))return null; let p=frames[cur.f].rig&&frames[cur.f].rig[cur.l]; if(!p){p=rigCopy(rigPoseFor(cur.f,cur.l)||m.rig); setRigPose(cur.f,cur.l,p)} return p}
function commitRigPose(p){setRigPose(cur.f,cur.l,p);LM[cur.l].rig=rigCopy(p); /* update as default for later frames without keys */ if(window.dismissEmptyHint) window.dismissEmptyHint(); sync(); save()}
$('rgk').onclick=()=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const p=getEditPose();setRigPose(cur.f,cur.l,rigCopy(p));flash('Rig pose keyframed at frame '+(cur.f+1));sync();save()};
$('rgR').onclick=()=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const p=defRig(1);p.stroke=$('rgc').value;p.width=+$('rgw').value||6;p.head=$('rgh').value;setRigPose(cur.f,cur.l,p);LM[cur.l].rig=rigCopy(p);sync();save()};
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
  ['head','neck','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'].forEach(mirrorX);
  if(p.prop){p.prop.socket = p.prop.socket==='rHa'?'lHa':'rHa'; p.prop.flip=!p.prop.flip;}
  commitRigPose(p); flash('Pose flipped');};

$('rgDup').onclick=()=>{if(!isRig(cur.l))return flash('Select a Rig layer'); if(window.__procBlock&&window.__procBlock())return; const src=LM[cur.l]; const pose=rigCopy(rigPoseFor(cur.f,cur.l)||src.rig);
  // offset a bit
  for(const k in pose.j){pose.j[k].x += 40; pose.j[k].y += 10;}
  const colors=['#1f6feb','#e5484d','#f5a524','#46a758','#6e56cf','#111827'];
  const color=colors[(LM.filter(m=>m.type==='rig').length)%colors.length];
  pose.stroke=color;
  const L={n:'Rig '+(LM.filter(m=>m.type==='rig').length+1),v:1,o:1,type:'rig',rig:rigCopy(pose),glow:0,glowC:color};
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

/* Pose presets */
let POSES=[
  {n:'Idle',d:null},{n:'Run',d:null},{n:'Run Pass',d:null},{n:'Guard',d:null},{n:'Crouch',d:null},{n:'Wind-Up',d:null},{n:'Punch',d:null},{n:'Uppercut',d:null},{n:'Flying Kick',d:null},{n:'Knockback',d:null},
  {n:'Neutral',d:null},{n:'Tucked Flip',d:null},{n:'Landing Crouch',d:null},{n:'Hover Guard',d:null}
];
function makePose(name){ // built-in poses relative to canvas
  const cx=W/2,cy=H/2,s=Math.min(W,H)*0.18; const b=defRig(1); const J=b.j;
  if(name==='Neutral'){return b}
  if(name==='Run'){J.head.x=cx+s*0.25;J.head.y=cy-s*1.45;J.neck.x=cx+s*0.15;J.neck.y=cy-s*1.0;J.spineCtrl.x=cx+s*0.08;J.spineCtrl.y=cy-s*0.55;J.hip.x=cx;J.hip.y=cy-s*0.05;J.lSh.x=cx-s*0.2;J.lSh.y=cy-s*0.95;J.rSh.x=cx+s*0.45;J.rSh.y=cy-s*0.95;J.lEl.x=cx-s*0.65;J.lEl.y=cy-s*0.55;J.lHa.x=cx-s*0.95;J.lHa.y=cy-s*0.2;J.rEl.x=cx+s*0.75;J.rEl.y=cy-s*0.65;J.rHa.x=cx+s*1.0;J.rHa.y=cy-s*0.25;J.lKn.x=cx-s*0.45;J.lKn.y=cy+s*0.55;J.lFo.x=cx-s*0.75;J.lFo.y=cy+s*1.15;J.rKn.x=cx+s*0.45;J.rKn.y=cy+s*0.45;J.rFo.x=cx+s*0.25;J.rFo.y=cy+s*1.2;}
  if(name==='Run Pass'){J.head.x=cx+s*0.1;J.head.y=cy-s*1.5;J.neck.x=cx+s*0.05;J.neck.y=cy-s*1.02;J.spineCtrl.x=cx+s*0.02;J.spineCtrl.y=cy-s*0.55;J.hip.x=cx;J.hip.y=cy-s*0.05;J.lSh.x=cx-s*0.25;J.lSh.y=cy-s*0.95;J.rSh.x=cx+s*0.35;J.rSh.y=cy-s*0.95;J.lEl.x=cx-s*0.55;J.lEl.y=cy-s*0.75;J.lHa.x=cx-s*0.55;J.lHa.y=cy-s*0.35;J.rEl.x=cx+s*0.55;J.rEl.y=cy-s*0.55;J.rHa.x=cx+s*0.75;J.rHa.y=cy-s*0.15;J.lKn.x=cx-s*0.15;J.lKn.y=cy+s*0.65;J.lFo.x=cx-s*0.15;J.lFo.y=cy+s*1.3;J.rKn.x=cx+s*0.45;J.rKn.y=cy+s*0.2;J.rFo.x=cx+s*0.45;J.rFo.y=cy+s*0.75;}
  if(name==='Crouch'){J.head.x=cx+s*0.05;J.head.y=cy-s*0.95;J.neck.x=cx+s*0.02;J.neck.y=cy-s*0.55;J.spineCtrl.x=cx;J.spineCtrl.y=cy-s*0.2;J.hip.x=cx;J.hip.y=cy+s*0.15;J.lSh.x=cx-s*0.35;J.lSh.y=cy-s*0.45;J.rSh.x=cx+s*0.35;J.rSh.y=cy-s*0.45;J.lEl.x=cx-s*0.55;J.lEl.y=cy-s*0.15;J.lHa.x=cx-s*0.35;J.lHa.y=cy+s*0.15;J.rEl.x=cx+s*0.55;J.rEl.y=cy-s*0.15;J.rHa.x=cx+s*0.35;J.rHa.y=cy+s*0.15;J.lKn.x=cx-s*0.45;J.lKn.y=cy+s*0.7;J.lFo.x=cx-s*0.65;J.lFo.y=cy+s*1.25;J.rKn.x=cx+s*0.45;J.rKn.y=cy+s*0.7;J.rFo.x=cx+s*0.65;J.rFo.y=cy+s*1.25;}
  if(name==='Uppercut'){J.head.x=cx+s*0.05;J.head.y=cy-s*1.6;J.neck.x=cx+s*0.02;J.neck.y=cy-s*1.1;J.spineCtrl.x=cx;J.spineCtrl.y=cy-s*0.6;J.hip.x=cx;J.hip.y=cy-s*0.05;J.lSh.x=cx-s*0.35;J.lSh.y=cy-s*1.0;J.rSh.x=cx+s*0.35;J.rSh.y=cy-s*1.0;J.lEl.x=cx-s*0.55;J.lEl.y=cy-s*0.55;J.lHa.x=cx-s*0.35;J.lHa.y=cy-s*0.2;J.rEl.x=cx+s*0.25;J.rEl.y=cy-s*1.2;J.rHa.x=cx+s*0.2;J.rHa.y=cy-s*1.75;J.lKn.x=cx-s*0.3;J.lKn.y=cy+s*0.6;J.lFo.x=cx-s*0.45;J.lFo.y=cy+s*1.25;J.rKn.x=cx+s*0.35;J.rKn.y=cy+s*0.55;J.rFo.x=cx+s*0.25;J.rFo.y=cy+s*1.25;}
  if(name==='Tucked Flip'){J.spineCtrl.x=cx+s*.08;J.spineCtrl.y=cy-s*.25;J.head.x=cx+s*.15;J.head.y=cy+s*.05;J.lEl.x=cx-s*.18;J.lEl.y=cy-s*.35;J.rEl.x=cx+s*.18;J.rEl.y=cy-s*.35;J.lHa.x=cx-s*.1;J.lHa.y=cy-s*.15;J.rHa.x=cx+s*.1;J.rHa.y=cy-s*.15;J.lKn.x=cx-s*.12;J.lKn.y=cy+s*.1;J.rKn.x=cx+s*.12;J.rKn.y=cy+s*.1;J.lFo.x=cx-s*.2;J.lFo.y=cy-s*.05;J.rFo.x=cx+s*.2;J.rFo.y=cy-s*.05}
  if(name==='Landing Crouch'){J.hip.y=cy+s*.2;J.spineCtrl.y=cy-s*.15;J.neck.y=cy-s*.35;J.head.y=cy-s*.55;J.lKn.y=cy+s*.7;J.rKn.y=cy+s*.7;J.lFo.y=cy+s*.95;J.rFo.y=cy+s*.95;J.lHa.y=cy+s*.15;J.rHa.y=cy+s*.15}
  if(name==='Hover Guard'){J.lEl.x=cx-s*.45;J.lEl.y=cy-s*.55;J.lHa.x=cx-s*.15;J.lHa.y=cy-s*.85;J.rEl.x=cx+s*.45;J.rEl.y=cy-s*.55;J.rHa.x=cx+s*.15;J.rHa.y=cy-s*.85;J.lFo.y-=s*.15;J.rFo.y-=s*.15}
  if(name==='Guard'){J.lEl.x=cx-s*0.45;J.lEl.y=cy-s*0.55;J.lHa.x=cx-s*0.15;J.lHa.y=cy-s*0.85;J.rEl.x=cx+s*0.45;J.rEl.y=cy-s*0.55;J.rHa.x=cx+s*0.15;J.rHa.y=cy-s*0.85;}
  if(name==='Wind-Up'){J.rEl.x=cx-s*0.2;J.rEl.y=cy-s*0.6;J.rHa.x=cx-s*0.5;J.rHa.y=cy-s*0.4;J.lEl.x=cx-s*0.6;J.lEl.y=cy-s*0.3;J.lHa.x=cx-s*0.9;J.lHa.y=cy-s*0.1;J.head.x=cx-s*0.1;J.neck.x=cx-s*0.05;}
  if(name==='Punch'){J.rEl.x=cx+s*0.7;J.rEl.y=cy-s*0.75;J.rHa.x=cx+s*1.35;J.rHa.y=cy-s*0.8;J.lEl.x=cx-s*0.2;J.lEl.y=cy-s*0.45;J.lHa.x=cx-s*0.1;J.lHa.y=cy-s*0.15;J.lFo.x=cx-s*0.55;J.rFo.x=cx+s*0.15;}
  if(name==='Flying Kick'){for(const k in J){J[k].x+=s*0.2;J[k].y-=s*0.1}J.rKn.x=cx+s*0.8;J.rKn.y=cy-s*0.1;J.rFo.x=cx+s*1.45;J.rFo.y=cy-s*0.25;J.lKn.x=cx-s*0.1;J.lKn.y=cy+s*0.3;J.lFo.x=cx-s*0.3;J.lFo.y=cy+s*0.8;J.lEl.x=cx-s*0.8;J.lEl.y=cy-s*0.5;J.lHa.x=cx-s*1.1;J.lHa.y=cy-s*0.1;}
  if(name==='Knockback'){for(const k in J){J[k].x-=s*0.4;J[k].y-=s*0.05}J.head.x-=s*0.2;J.neck.x-=s*0.1;J.rHa.x=cx+s*0.2;J.rHa.y=cy-s*0.3;J.lHa.x=cx-s*0.1;J.lHa.y=cy-s*0.2;J.rFo.x=cx+s*0.3;}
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
    // Default: only fix clearly tiny imports (old bug produced ~0.5x). Force mode is used on fresh import.
    if(!force && (ratio < 1.35 || ratio > 2.6)) return pose;
    if(force && ratio > 0.92 && ratio < 1.08) return pose;
    if(force && (ratio < 0.35 || ratio > 3.5)) return pose;
    const cx=pose.j.hip.x, cy=pose.j.hip.y;
    for(const k in pose.j){
      pose.j[k].x = cx + (pose.j[k].x-cx) * ratio;
      pose.j[k].y = cy + (pose.j[k].y-cy) * ratio;
    }
    pose.scale = (pose.scale||1) * ratio;
  }catch(e){}
  return pose;
}
function renderPoseList(){const g=$('poses');g.innerHTML='';POSES.forEach((p,i)=>{const b=document.createElement('button');b.textContent=p.n;b.title='Apply pose';b.dataset.coachPose=({Neutral:'neutral',Idle:'neutral','Tucked Flip':'tuckedFlip','Flying Kick':'flyingKick',Punch:'flyingKick','Landing Crouch':'landingCrouch',Knockback:'landingCrouch','Hover Guard':'hoverGuard',Guard:'hoverGuard'})[p.n]||'';b.addEventListener('click',()=>{if(b.dataset.coachPose){directorPose=b.dataset.coachPose;if(window.__directorClearFeedback)window.__directorClearFeedback();updateCoachHighlights()}});b.onclick=()=>{if(!isRig(cur.l))return flash('Select a Rig layer first');if(window.__procBlock&&window.__procBlock())return;const pose=p.d?rigCopy(p.d):makePose(p.n);const curp=getEditPose();const before=JSON.stringify([pose.j.head.y,pose.j.lFo.y,pose.j.rFo.y]); normalizePoseToRigScale(pose, curp); const after=JSON.stringify([pose.j.head.y,pose.j.lFo.y,pose.j.rFo.y]); if(p.d && before!==after){ p.d = rigCopy(pose); save(); }
  pose.stroke=curp.stroke;pose.width=curp.width;pose.head=curp.head; // keep style
  // scale/translate pose to current hip position
  const dx=curp.j.hip.x-pose.j.hip.x, dy=curp.j.hip.y-pose.j.hip.y; for(const k in pose.j){pose.j[k].x+=dx;pose.j[k].y+=dy}
  commitRigPose(pose);};g.appendChild(b);});updateCoachHighlights()}
$('psvPose').onclick=()=>{if(!isRig(cur.l))return;if(window.__procBlock&&window.__procBlock())return;const n=prompt('Pose name:','Pose '+(POSES.length+1)); if(!n)return; POSES.push({n:n.slice(0,24),d:rigCopy(getEditPose())});renderPoseList();save();};
$('pdlPose').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(!POSES.length)return;const n=prompt('Delete pose name (exact):'); const i=POSES.findIndex(p=>p.n===n); if(i<0)return flash('Pose not found'); POSES.splice(i,1);renderPoseList();save();};
function mapImportedPosePreset(name, src, meta={}){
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
  return {n:String(name||'Imported Pose').slice(0,40), d:pose};
}
function mirrorPosePreset(preset, newName){
  const p=rigCopy(preset.d||defRig(1));
  const cxp=p.j.hip.x;
  const mirrorX=k=>{ if(p.j[k]) p.j[k].x = cxp - (p.j[k].x-cxp); };
  const pairs=[['lSh','rSh'],['lEl','rEl'],['lHa','rHa'],['lKn','rKn'],['lFo','rFo']];
  pairs.forEach(([l,r])=>{ if(!p.j[l]||!p.j[r]) return; const lx=p.j[l].x,ly=p.j[l].y; p.j[l].x=p.j[r].x; p.j[l].y=p.j[r].y; p.j[r].x=lx; p.j[r].y=ly; });
  ['head','neck','spineCtrl','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'].forEach(mirrorX);
  return {n:newName||preset.n, d:p};
}
function makeNamedPose(name){
  // First: built-in named poses in this app
  const builtIn = ['Idle','Run','Run Pass','Guard','Crouch','Wind-Up','Punch','Uppercut','Flying Kick','Knockback','Neutral','Tucked Flip','Landing Crouch','Hover Guard'];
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
  if(presets[name]) { presets[name](); return {n:name,d:base}; }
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
