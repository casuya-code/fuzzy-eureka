/* Full-canvas getImageData() forces a GPU readback and stalls paint on pointerdown.
   Canvas-to-canvas copies keep undo snapshots and hit tests on the fast path. */
const snapCtx=x=>{const c=mk();c.getContext('2d').drawImage(x.canvas,0,0);return c};
const restoreCtx=(x,s)=>{x.clearRect(0,0,W,H);x.drawImage(s,0,0)};
const HIT=document.createElement('canvas');HIT.width=HIT.height=1;
const HX=HIT.getContext('2d',{willReadFrequently:true});
const alphaAt=(q,x,y)=>{HX.clearRect(0,0,1,1);HX.drawImage(q,x|0,y|0,1,1,0,0,1,1);return HX.getImageData(0,0,1,1).data[3]};
let _hitWarm=false;function warmHit(){if(_hitWarm)return;_hitWarm=true;try{const q=frames[cur.f]&&frames[cur.f].c[cur.l];if(q)alphaAt(q,W>>1,H>>1)}catch(e){}}
function resetHitWarm(){_hitWarm=false}
function pushH(){if(isRig(cur.l)){hist.push({f:cur.f,l:cur.l,rig:rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig)});if(hist.length>30)hist.shift();redo=[];return}hist.push({f:cur.f,l:cur.l,d:snapCtx(lc())});if(hist.length>30)hist.shift();redo=[]}
function undo(){const h=hist.pop();if(!h)return;if(window.__upgradeUndo&&window.__upgradeUndo(h)){cur.f=h.f;cur.l=h.l;sync();return}if('rig' in h){const curPose=rigPoseFor(h.f,h.l); redo.push({f:h.f,l:h.l,rig:curPose?rigCopy(curPose):null}); setRigPose(h.f,h.l,rigCopy(h.rig)); LM[h.l].rig=rigCopy(h.rig); cur.f=h.f;cur.l=h.l;sync();return}if('t' in h){const q=frames[h.f]&&frames[h.f].c[h.l];if(!q)return;redo.push({f:h.f,l:h.l,t:q._t?[...q._t]:null});if(h.t)q._t=h.t;else delete q._t;cur.f=h.f;cur.l=h.l;sync();return}const x=(LM[h.l].s&&LM[h.l].sc?LM[h.l].sc:frames[h.f]?.c[h.l])?.getContext('2d');if(!x)return;redo.push({f:h.f,l:h.l,d:snapCtx(x)});restoreCtx(x,h.d);cur.f=h.f;cur.l=h.l;sync()}
function redoF(){const h=redo.pop();if(!h)return;if(window.__upgradeRedo&&window.__upgradeRedo(h)){cur.f=h.f;cur.l=h.l;sync();return}if('rig' in h){const curPose=rigPoseFor(h.f,h.l); hist.push({f:h.f,l:h.l,rig:curPose?rigCopy(curPose):null}); if(h.rig){setRigPose(h.f,h.l,rigCopy(h.rig)); LM[h.l].rig=rigCopy(h.rig);} cur.f=h.f;cur.l=h.l;sync();return}if('t' in h){const q=frames[h.f]&&frames[h.f].c[h.l];if(!q)return;hist.push({f:h.f,l:h.l,t:q._t?[...q._t]:null});if(h.t)q._t=h.t;else delete q._t;cur.f=h.f;cur.l=h.l;sync();return}const x=(LM[h.l].s&&LM[h.l].sc?LM[h.l].sc:frames[h.f]?.c[h.l])?.getContext('2d');if(!x)return;hist.push({f:h.f,l:h.l,d:snapCtx(x)});restoreCtx(x,h.d);cur.f=h.f;cur.l=h.l;sync()}
$('undo').onclick=undo;$('redo').onclick=redoF;
const pt=e=>{const r=cv.getBoundingClientRect();let x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;const snapOn=$('snapOn');const snapCenter=$('snapCenter');const snapPoint=$('snapPoint');const gridOn=!!(snapOn&&snapOn.checked);const centerOn=snapCenter?!!snapCenter.checked:gridOn;const pointOn=!!(snapPoint&&snapPoint.checked);if(gridOn){const g=Math.max(2,+(($('gridSize')&&$('gridSize').value)||32)||32);x=Math.round(x/g)*g;y=Math.round(y/g)*g;if(centerOn){const th=Math.max(6,g/3);const targetsX=[0,W/2,W];const targetsY=[0,H/2,H];for(const tx of targetsX){if(Math.abs(x-tx)<=th){x=tx;break;}}for(const ty of targetsY){if(Math.abs(y-ty)<=th){y=ty;break;}}}}else if(centerOn){const th=Math.max(8,Math.min(W,H)*0.02);const targetsX=[0,W/2,W];const targetsY=[0,H/2,H];for(const tx of targetsX){if(Math.abs(x-tx)<=th){x=tx;break;}}for(const ty of targetsY){if(Math.abs(y-ty)<=th){y=ty;break;}}}
  if(pointOn&&typeof frames!=='undefined'&&frames[cur.f]){
    const th=Math.max(8,(+(($('gridSize')&&$('gridSize').value)||32)||32)/3);
    let best=null,bd=th;
    const fr=frames[cur.f];
    const scanList=(list)=>{if(!Array.isArray(list))return;for(const s of list){const pts=s&&s.p;if(!Array.isArray(pts))continue;for(const n of pts){if(!n)continue;const d=Math.hypot((+n[0]||0)-x,(+n[1]||0)-y);if(d<bd){bd=d;best=[+n[0]||0,+n[1]||0];}}}};
    // current layer first, then other visible layers
    if(fr.v&&fr.v[cur.l])scanList(fr.v[cur.l]);
    if(fr.v){for(const k in fr.v){const li=+k; if(li===cur.l)continue; const m=LM&&LM[li]; if(m&&!m.v)continue; scanList(fr.v[k]);}}
    if(best){x=best[0];y=best[1];}
  }
  return{x,y,p:e.pointerType=='pen'?Math.max(.1,e.pressure):.6}};
function layerHitAt(p){
  const segs=[['head','neck'],['neck','hip'],['neck','lSh'],['lSh','lEl'],['lEl','lHa'],['neck','rSh'],['rSh','rEl'],['rEl','rHa'],['hip','lKn'],['lKn','lFo'],['hip','rKn'],['rKn','rFo']];
  for(let i=LM.length-1;i>=0;i--){
    const m=LM[i]; if(!m||!m.v) continue;
    if(m.type==='rig'){
      const pose=rigPoseFor(cur.f,i); if(!pose) continue;
      const j=stretchedJoints(pose);
      for(const k in j){ if(Math.hypot(j[k].x-p.x,j[k].y-p.y) < 18) return i; }
      for(const [a,b] of segs){const A=j[a],B=j[b]; if(!A||!B) continue; const vx=B.x-A.x,vy=B.y-A.y,l2=vx*vx+vy*vy||1; let t=((p.x-A.x)*vx+(p.y-A.y)*vy)/l2; t=Math.max(0,Math.min(1,t)); const dx=p.x-(A.x+vx*t),dy=p.y-(A.y+vy*t); if(dx*dx+dy*dy<100) return i;}
      continue;
    }
    if(m.type==='symbol'){
      const sym = (typeof symFind==='function') ? symFind(m.symId) : null;
      if(!sym || !sym.frames || !sym.frames.length) continue;
      const q=(m.s&&m.sc)?m.sc:(frames[cur.f]&&frames[cur.f].c[i]);
      const tmat=(typeof currentLayerMatrix==='function')?currentLayerMatrix(i,cur.f):(q&&q._t?q._t:[1,0,0,1,0,0]);
      const det=tmat[0]*tmat[3]-tmat[1]*tmat[2]; if(!det) continue;
      const lx=(tmat[3]*(p.x-tmat[4]) - tmat[2]*(p.y-tmat[5]))/det;
      const ly=(-tmat[1]*(p.x-tmat[4]) + tmat[0]*(p.y-tmat[5]))/det;
      // invert symbol instance transform
      let sx0=lx-(+m.symX||W/2), sy0=ly-(+m.symY||H/2);
      const ang=-((+m.symA||0)*Math.PI/180); const ca=Math.cos(ang), sa=Math.sin(ang);
      const rx=sx0*ca - sy0*sa, ry=sx0*sa + sy0*ca;
      const z=+m.symZ||1; if(!z) continue;
      const ix=rx/z + W/2, iy=ry/z + H/2;
      if(ix<0||iy<0||ix>=W||iy>=H) continue;
      const len=sym.frames.length; const tf=(typeof window.__timelineFrameFloat==='function')?window.__timelineFrameFloat(i,cur.f):cur.f;
      const rate=(+m.symRate)||1, off=+m.symOff||0, mode=m.symLoop||'loop';
      let k=0; if(mode==='single'){ k=((Math.floor(off))%len+len)%len; } else if(mode==='once'){ const raw=Math.floor(tf*rate+off); k=Math.max(0,Math.min(len-1,raw)); } else { k=((Math.floor(tf*rate+off))%len+len)%len; }
      const img=sym.frames[k]; if(!img) continue;
      try{ if(alphaAt(img,ix,iy)>8) return i; }catch(e){}
      continue;
    }
    const q=(m.s&&m.sc)?m.sc:(frames[cur.f]&&frames[cur.f].c[i]); if(!q) continue;
    const t=(typeof currentLayerMatrix==='function')?currentLayerMatrix(i,cur.f):(q._t||[1,0,0,1,0,0]);
    const det=t[0]*t[3]-t[1]*t[2]; if(!det) continue;
    const lx=(t[3]*(p.x-t[4]) - t[2]*(p.y-t[5]))/det;
    const ly=(-t[1]*(p.x-t[4]) + t[0]*(p.y-t[5]))/det;
    if(lx<0||ly<0||lx>=W||ly>=H) continue;
    try{ if(alphaAt(q,lx,ly)>8) return i; }catch(e){}
  }
  return -1;
}
let drw=null;
cv.onpointerdown=e=>{dismissEmptyHint();if(e.button==1||e.altKey){e.preventDefault();cv.setPointerCapture(e.pointerId);pan={x:e.clientX,y:e.clientY,px:PX,py:PY};return}if(busy)return;if(playing)stop();cv.setPointerCapture(e.pointerId);const p=pt(e);p.shift=e.shiftKey===true;
  if(e.detail===2&&isRig(cur.l)&&window.__upgradePinAt&&window.__upgradePinAt(p))return;
  if(tool=='move'||tool=='rot'||tool=='scl'){
    const hit=layerHitAt(p);
    if(hit>=0 && hit!==cur.l){ cur.l=hit; buildLY(); render(); flash('Selected: '+(LM[cur.l]?.n||('Layer '+(cur.l+1)))); }
    else if(hit<0){ const rsel=rigLayerHitAt(p); if(rsel>=0&&rsel!==cur.l){ cur.l=rsel; buildLY(); render(); flash('Selected: '+(LM[rsel]?.n||('Rig '+(rsel+1)))); } }
  }
  if(!LM[cur.l].v){flash('Layer is hidden');return}
  if(LM[cur.l].lock){flash('Layer is locked');return}
  {let _g=LM[cur.l].group,_c=0;while(_g!=null&&LM[_g]&&LM[_g].type==='folder'&&_c++<8){if(LM[_g].lock){flash('Folder is locked');return}_g=LM[_g].group}}
  if(tool=='smear'&&window.__gapSmearDown&&window.__gapSmearDown(p))return;
  if(tool=='vec'&&window.__upgradeVecDown&&window.__upgradeVecDown(p))return;
  let coachResult=null;
  if(directorCoach&&directorCoach.currentStep){
    coachResult=directorCoach.verifyUserAction({type:'canvas-click',x:p.x,y:p.y,tool:directorTool,pose:directorPose,motion:directorMotion,time:tOf(cur.f)});
    if(coachResult.matched){
      renderDirectorChecklist();flash(`Director step ${coachResult.step.step} complete`);
      if(coachResult.step.requiredTool==='addStickman'&&isRig(cur.l)){
        const pose=rigCopy(getEditPose()),old=rigPoseFor(cur.f,cur.l)||LM[cur.l].rig;
        hist.push({f:cur.f,l:cur.l,rig:rigCopy(old)});if(hist.length>30)hist.shift();redo=[];
        const dx=p.x-pose.j.hip.x,dy=p.y-pose.j.hip.y;
        for(const key in pose.j){pose.j[key].x+=dx;pose.j[key].y+=dy}
        setRigPose(cur.f,cur.l,pose);LM[cur.l].rig=rigCopy(pose);sync1();return;
      }
      if(coachResult.step.requiredTool==='addWindow'||coachResult.step.requiredTool==='addImpact'){render(0);return}
    }else if(directorTool||directorPose||directorMotion){
      $('directorStatus').textContent=coachResult.reason;
    }
  }
  // Rig layer interaction
  if(isRig(cur.l)){
    const pose=getEditPose(); const hit=rigHit(pose,p);
    if(hit){hist.push({f:cur.f,l:cur.l,rig:rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig)}); if(hist.length>30)hist.shift(); redo=[]; drw={rig:1,name:hit,start:p,pose:rigCopy(pose)}; sync1(); return;}
    if(tool=='move' || tool=='brush' || tool=='stamp' || tool=='rot' || tool=='scl'){
      hist.push({f:cur.f,l:cur.l,rig:rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig)}); if(hist.length>30)hist.shift(); redo=[];
      if(tool=='rot'||tool=='scl'){pivot={x:(pose.j.hip.x),y:(pose.j.hip.y)}; drw={rigxf:1,k:tool,s:p,pose:rigCopy(pose),o:rigCopy(pose)}; return}
      drw={rigmv:1,s:p,pose:rigCopy(pose)}; return;
    }
    flash('Rig layer: drag joints, or use Move/Rotate/Scale'); return;
  }
  // beam tool
  if(tool=='beam'){drw={beam:1,s:p,e:p}; sync1(); return;}
  if(tool=='fill'&&window.__shapeFillAt&&window.__shapeFillAt(p))return;
  if(!LM[cur.l].s&&tool!='move'&&tool!='rot'&&tool!='scl'&&tool!='lasso')bake(cur.f,cur.l);
  if(tool=='fill'){pushH();fill(p.x|0,p.y|0);return}
  if(tool=='lasso'){drw={lasso:1,pts:[p]};return}
  if(tool=='text'){
    pushH(); const x=lc(); const txt=($('txtIn')?.value||'Text').slice(0,120); const fs=Math.max(8,Math.min(300,+($('txtSize')?.value||48))); const ff=$('txtFont')?.value||'Impact, Arial Black, sans-serif';
    const outline = !!($('txtOutline') && $('txtOutline').checked);
    x.save(); x.fillStyle=color; x.strokeStyle=outline ? '#000' : '#00000055'; x.lineWidth=Math.max(1,fs*(outline?0.08:0.06)); x.font=`${fs}px ${ff}`; x.textBaseline='top'; x.lineJoin='round';
    if(outline) x.strokeText(txt,p.x,p.y);
    x.fillText(txt,p.x,p.y); x.restore(); render(); drw=null; thumb(cur.f); save(); return;
  }
  if((tool=='move'||tool=='rot'||tool=='scl')&&!LM[cur.l].s){
    const q=frames[cur.f].c[cur.l];
    const autoKey=!!(!isRig(cur.l)&&typeof window.__currentLayerMatrix==='function'&&((window.__autoKeyOn&&window.__autoKeyOn())||(window.__layerHasTimeline&&window.__layerHasTimeline(cur.l))));
    if(autoKey){
      const M0=window.__currentLayerMatrix(cur.l,cur.f);
      drw={xf:1,k:tool,s:p,o:M0,autoKey:1,tlBefore:window.__captureTimeline(),changed:false};
    }else{
      hist.push({f:cur.f,l:cur.l,t:q._t?[...q._t]:null});if(hist.length>30)hist.shift();redo=[];
      drw={xf:1,k:tool,s:p,o:q._t?[...q._t]:[1,0,0,1,0,0]};
    }
    return;
  }
  pushH();const x=lc();
  if(tool=='stamp'){if(PSEL<0||!PROPS[PSEL]){hist.pop();flash('Import a picture and pick it first');return}drw={stamp:1,snap:snapCtx(x)};stampAt(x,p);sync1();return}
  if(tool=='move'||tool=='rot'||tool=='scl'){const cp=mk();cp.getContext('2d').drawImage(lay(),0,0);drw={mv:1,k:tool,s:p,cp};return}
  drw={s:p,l:p,m:p,snap:['line','rect','ell'].includes(tool)?snapCtx(x):null,sp:p};
  if(tool=='brush'||tool=='eraser'){
    if(tool==='eraser' && eraseMode==='fills'){
      // Fill-erase: remove connected painted region under pointer (best-effort for raster art)
      drw=null;
      eraseFillAt(x,p.x|0,p.y|0);
      sync(); save();
      return;
    }
    if(tool==='eraser' && eraseMode!=='normal') drw.eraseMode=eraseMode, drw.eraseSnap=snapCtx(x), drw.erasePath=[p];
    setup(x);x.beginPath();x.arc(p.x,p.y,size*(.35+p.p*.65)/2,0,7);x.fillStyle=color;x.fill();x.globalCompositeOperation='source-over';x.globalAlpha=1;sync1()
  }}
function setup(x){x.lineCap=x.lineJoin='round';x.strokeStyle=x.fillStyle=color;x.globalCompositeOperation=tool=='eraser'?'destination-out':'source-over'; if(tool==='eraser' && eraseMode==='fills'){x.globalAlpha=0.75;} else if(tool==='eraser' && eraseMode==='lines'){x.globalAlpha=0.45;} else {x.globalAlpha=1;} }
cv.onpointermove=e=>{if(pan){PX=pan.px+e.clientX-pan.x;PY=pan.py+e.clientY-pan.y;applyV();return}const r=pt(e);if(window.__gapSmearMove&&window.__gapSmearMove(r))return;if(window.__upgradeVecMove&&window.__upgradeVecMove(r))return;if(!drw)return;const x=(!isRig(cur.l)?lc():null);
if(drw.beam){drw.e=r;sync1();return}
if(drw.rig){const pose=rigCopy(drw.pose); moveRigJoint(pose, drw.name, r); if(window.__upgradePinsApply)window.__upgradePinsApply(pose);setRigPose(cur.f,cur.l,pose); LM[cur.l].rig=rigCopy(pose); sync1(); return}
if(drw.rigmv){const pose=rigCopy(drw.pose); const dx=r.x-drw.s.x,dy=r.y-drw.s.y; for(const k in pose.j){pose.j[k].x+=dx;pose.j[k].y+=dy;} if(window.__upgradePinsApply)window.__upgradePinsApply(pose);setRigPose(cur.f,cur.l,pose); LM[cur.l].rig=rigCopy(pose); sync1(); return}
if(drw.rigxf){const pose=rigCopy(drw.pose); const q=pivot; const a=drw.s; if(drw.k=='rot'){const ang=Math.atan2(r.y-q.y,r.x-q.x)-Math.atan2(a.y-q.y,a.x-q.x); for(const k in pose.j){const dx=pose.j[k].x-q.x,dy=pose.j[k].y-q.y; pose.j[k].x=q.x+dx*Math.cos(ang)-dy*Math.sin(ang); pose.j[k].y=q.y+dx*Math.sin(ang)+dy*Math.cos(ang);} } else {const sc=Math.max(.2,Math.hypot(r.x-q.x,r.y-q.y)/Math.max(10,Math.hypot(a.x-q.x,a.y-q.y))); for(const k in pose.j){pose.j[k].x=q.x+(pose.j[k].x-q.x)*sc; pose.j[k].y=q.y+(pose.j[k].y-q.y)*sc;} } if(window.__upgradePinsApply)window.__upgradePinsApply(pose);setRigPose(cur.f,cur.l,pose); LM[cur.l].rig=rigCopy(pose); sync1(); return}
if(drw.lasso){drw.pts.push(r);render(1);cx.save();cx.strokeStyle='#ff3b6b';cx.lineWidth=2;cx.setLineDash([6,5]);cx.beginPath();drw.pts.forEach((q,i)=>i?cx.lineTo(q.x,q.y):cx.moveTo(q.x,q.y));cx.closePath();cx.stroke();cx.restore();return}
if(drw.xf){const a=drw.s;let D;if(drw.k!='move'&&!drw.moved){if(Math.hypot(r.x-a.x,r.y-a.y)<5)return;drw.moved=1}if(drw.k=='move')D=[1,0,0,1,r.x-a.x,r.y-a.y];else{const q=pivot;if(drw.k=='rot')D=about(q,rotM(Math.atan2(r.y-q.y,r.x-q.x)-Math.atan2(a.y-q.y,a.x-q.x)));else{const k=Math.max(.05,Math.hypot(r.x-q.x,r.y-q.y)/Math.max(10,Math.hypot(a.x-q.x,a.y-q.y)));D=about(q,[k,0,0,k,0,0])}}const M=mul(D,drw.o);if(drw.autoKey){drw.changed=true;window.__setLayerMatrixKey(cur.f,cur.l,M)}else setM(frames[cur.f].c[cur.l],M);sync1();return}
if(drw.stamp){restoreCtx(x,drw.snap);stampAt(x,r);sync1();return}
if(drw.mv){const a=drw.s,d=Math.hypot(r.x-a.x,r.y-a.y);if(drw.k!='move'&&!drw.moved){if(d<5)return;drw.moved=1}x.clearRect(0,0,W,H);x.save();if(drw.k=='move')x.translate(r.x-a.x,r.y-a.y);else{const q=pivot;x.translate(q.x,q.y);if(drw.k=='rot')x.rotate(Math.atan2(r.y-q.y,r.x-q.x)-Math.atan2(a.y-q.y,a.x-q.x));else{const k=Math.max(.05,Math.hypot(r.x-q.x,r.y-q.y)/Math.max(10,Math.hypot(a.x-q.x,a.y-q.y)));x.scale(k,k)}x.translate(-q.x,-q.y)}x.drawImage(drw.cp,0,0);x.restore();sync1();return}
if(drw.snap){restoreCtx(x,drw.snap);setup(x);x.lineWidth=size;x.beginPath();const a=drw.s,b=r;
if(tool=='line'){x.moveTo(a.x,a.y);x.lineTo(b.x,b.y)}else if(tool=='rect')x.rect(a.x,a.y,b.x-a.x,b.y-a.y);else x.ellipse((a.x+b.x)/2,(a.y+b.y)/2,Math.abs(b.x-a.x)/2,Math.abs(b.y-a.y)/2,0,0,7);x.stroke();x.globalCompositeOperation='source-over';sync1();return}
const k=1-smooth*.9,q={x:drw.sp.x+(r.x-drw.sp.x)*k,y:drw.sp.y+(r.y-drw.sp.y)*k,p:r.p};drw.sp=q;
if(tool==='eraser' && drw.erasePath) drw.erasePath.push(q);
const mid={x:(drw.l.x+q.x)/2,y:(drw.l.y+q.y)/2};setup(x);x.lineWidth=size*(.35+q.p*.65);x.beginPath();x.moveTo(drw.m.x,drw.m.y);x.quadraticCurveTo(drw.l.x,drw.l.y,mid.x,mid.y);x.stroke();x.globalCompositeOperation='source-over';x.globalAlpha=1;drw.l=q;drw.m=mid;sync1()}
cv.onpointerup=cv.onpointercancel=()=>{pan=null;cancelSync1();if(window.__gapSmearUp&&window.__gapSmearUp())return;if(window.__upgradeVecUp&&window.__upgradeVecUp())return;if(!drw)return;if(drw.rig||drw.rigmv||drw.rigxf){drw=null;buildTL();render();save();return}if(drw.lasso){const P=drw.pts;drw=null;if(P.length>5)cutLasso(P);else render();return}if(drw.beam){const start=drw.s,raw=drw.e||drw.s;const dlen=Math.hypot(raw.x-start.x,raw.y-start.y); if(dlen>2){const ang=Math.atan2(raw.y-start.y,raw.x-start.x);const blen=Math.max(10,+($('bl').value)||Math.round(dlen));const end={x:start.x+Math.cos(ang)*blen,y:start.y+Math.sin(ang)*blen}; if(!SC[si].flashes)SC[si].flashes=[]; SC[si].flashes.push({f:cur.f,c:($('glowC')&&$('glowC').value)||'#7df9ff',t:0,beam:{start,end,ang,len:blen,steps:Math.max(2,Math.round(blen/3))}}); FLASHES=SC[si].flashes;} drw=null;render();save();return}if(drw.k&&drw.k!='move'&&!drw.moved){pivot={x:drw.s.x,y:drw.s.y};if(!drw.autoKey)hist.pop();drw=null;render();return}
if(drw.xf&&drw.autoKey&&drw.changed){const after=window.__captureTimeline();if(window.__commitTimelineScene)window.__commitTimelineScene();window.__pushTimelineHistory(drw.tlBefore,after,'Transform '+drw.k);drw.changed=false}
if(tool==='eraser' && drw.eraseMode==='lines' && drw.eraseSnap && drw.erasePath && drw.erasePath.length>1){
  const x=lc(); restoreCtx(x,drw.eraseSnap);
  for(let i=1;i<drw.erasePath.length;i++) eraseLineCleanup(x, drw.erasePath[i-1], drw.erasePath[i], Math.max(2,size*0.75));
}
drw=null;LM[cur.l].s?buildTL():thumb(cur.f);render();save()};
let raf=0;function sync1(noOnion=1){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;render(noOnion)})}
function cancelSync1(){if(raf){cancelAnimationFrame(raf);raf=0}}
function eraseLineCleanup(x,start,end,w){
  // "Erase Lines" mode (best-effort for raster art): trim pixels near the dragged line,
  // preserving nearby filled regions better than a plain thick eraser.
  const dx=end.x-start.x, dy=end.y-start.y, len=Math.hypot(dx,dy)||1;
  const nx=-dy/len, ny=dx/len;
  const minX=Math.max(0,Math.floor(Math.min(start.x,end.x)-w-2));
  const maxX=Math.min(W-1,Math.ceil(Math.max(start.x,end.x)+w+2));
  const minY=Math.max(0,Math.floor(Math.min(start.y,end.y)-w-2));
  const maxY=Math.min(H-1,Math.ceil(Math.max(start.y,end.y)+w+2));
  const im=x.getImageData(0,0,W,H), d=im.data;
  const src=new Uint8ClampedArray(d); // snapshot
  const idx=(xx,yy)=> (yy*W+xx)*4;
  const alphaAt=(arr,xx,yy)=> arr[idx(xx,yy)+3];
  for(let y=minY;y<=maxY;y++){
    for(let xx=minX;xx<=maxX;xx++){
      const px=xx-start.x, py=y-start.y;
      const t=Math.max(0,Math.min(1,(px*dx+py*dy)/(len*len)));
      const cxp=start.x+dx*t, cyp=start.y+dy*t;
      const dist=Math.hypot(xx-cxp, y-cyp);
      if(dist>w) continue;
      const a=alphaAt(src,xx,yy); if(a<10) continue;
      let near=0, total=0;
      for(let oy=-2;oy<=2;oy++){
        for(let ox=-2;ox<=2;ox++){
          const sx2=xx+ox, sy2=y+oy; if(sx2<0||sy2<0||sx2>=W||sy2>=H) continue;
          total++; if(alphaAt(src,sx2,sy2)>10) near++;
        }
      }
      const density=near/Math.max(1,total);
      const center=1-(dist/Math.max(1,w));
      const lineLike = density < 0.72 ? 1 : (density < 0.88 ? 0.6 : 0.25);
      const strength = Math.max(0, Math.min(1, center*lineLike));
      if(strength<=0) continue;
      const p=idx(xx,yy);
      d[p+3] = Math.round(a * (1 - strength*0.95));
      if(d[p+3] < 8) d[p+3]=0;
    }
  }
  x.putImageData(im,0,0);
}
function eraseFillAt(x,sx,sy){
  if(sx<0||sy<0||sx>=W||sy>=H) return;
  const im=x.getImageData(0,0,W,H), p=im.data, o=(sy*W+sx)*4;
  const a0=p[o+3]; if(a0<8){ flash('Erase Fills: click on a filled/stroked area.'); return; }
  const r0=p[o], g0=p[o+1], b0=p[o+2];
  const M=new Uint8Array(W*H), st=[sx+sy*W], tol=48; M[st[0]]=1;
  while(st.length){
    const i=st.pop(), xx=i%W, yy=(i/W)|0;
    for(const j of [xx>0?i-1:-1,xx<W-1?i+1:-1,yy>0?i-W:-1,yy<H-1?i+W:-1]){
      if(j<0||M[j]) continue;
      const q=j*4, aa=p[q+3]; if(aa<8) continue;
      if(Math.abs(p[q]-r0)+Math.abs(p[q+1]-g0)+Math.abs(p[q+2]-b0)+Math.abs(aa-a0) <= tol){ M[j]=1; st.push(j); }
    }
  }
  for(let i=0;i<M.length;i++) if(M[i]) p[i*4+3]=0;
  x.putImageData(im,0,0);
}
function fill(sx,sy){if(sx<0||sy<0||sx>=W||sy>=H)return;const S=mk(),s=S.getContext('2d');s.fillStyle=bg;s.fillRect(0,0,W,H);compose(frames[cur.f],s);const d=s.getImageData(0,0,W,H).data,o=(sy*W+sx)*4,r=d[o],g=d[o+1],b=d[o+2];
const tol=Math.max(0,Math.min(255,+(document.getElementById('fillTol')?.value ?? 60)||0));
const gap=Math.max(0,Math.min(12,Math.round(+(document.getElementById('fillGap')?.value ?? 2)||0)));
// Gap close: dilate "barrier" pixels (colors far from the click target) so small line gaps become closed.
let blocked=null;
if(gap>0){
  blocked=new Uint8Array(W*H);
  for(let i=0,px=0;i<blocked.length;i++,px+=4){
    if(Math.abs(d[px]-r)+Math.abs(d[px+1]-g)+Math.abs(d[px+2]-b)>tol)blocked[i]=1;
  }
  for(let k=0;k<gap;k++){
    const n=blocked.slice();
    for(let y=1;y<H-1;y++)for(let x0=1;x0<W-1;x0++){
      const i=y*W+x0;
      if(blocked[i]||!(blocked[i-1]||blocked[i+1]||blocked[i-W]||blocked[i+W]))continue;
      n[i]=1;
    }
    blocked=n;
  }
}
const M=new Uint8Array(W*H),st=[sx+sy*W];M[st[0]]=1;
while(st.length){const i=st.pop(),x=i%W,y=(i/W)|0;for(const j of [x>0?i-1:-1,x<W-1?i+1:-1,y>0?i-W:-1,y<H-1?i+W:-1]){if(j<0||M[j])continue;if(blocked&&blocked[j])continue;const q=j*4;if(Math.abs(d[q]-r)+Math.abs(d[q+1]-g)+Math.abs(d[q+2]-b)<=tol){M[j]=1;st.push(j)}}}
const x=lc(),im=x.getImageData(0,0,W,H),p=im.data,cc=hex(color),E=new Uint8Array(M);
// Small expansion so the fill covers anti-aliased edge pixels.
for(let k=0;k<2;k++){const n=new Uint8Array(E);for(let y=1;y<H-1;y++)for(let xx=1;xx<W-1;xx++){const i=y*W+xx;if(E[i]||!(E[i-1]||E[i+1]||E[i-W]||E[i+W]))continue;n[i]=1}E.set(n)}
for(let i=0;i<E.length;i++)if(E[i]&&(M[i]||p[i*4+3]<255)){p[i*4]=cc[0];p[i*4+1]=cc[1];p[i*4+2]=cc[2];p[i*4+3]=255}
x.putImageData(im,0,0);sync();}
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function flash(t){$('info').textContent=t}

