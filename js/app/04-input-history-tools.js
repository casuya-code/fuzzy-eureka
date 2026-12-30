/* Full-canvas getImageData() forces a GPU readback and stalls paint on pointerdown.
   Canvas-to-canvas copies keep undo snapshots and hit tests on the fast path. */
function setDirectorCoachFeedback(step,text){
  if(typeof window.__directorSetFeedback==='function'){ window.__directorSetFeedback(step,text); return; }
  try{ const st=document.getElementById('directorStatus'); if(st&&text) st.textContent=String(text); }catch(e){}
}
const snapCtx=x=>{const c=mk();c.getContext('2d').drawImage(x.canvas,0,0);return c};
const restoreCtx=(x,s)=>{x.clearRect(0,0,W,H);x.drawImage(s,0,0)};
const HIT=document.createElement('canvas');HIT.width=HIT.height=1;
const HX=HIT.getContext('2d',{willReadFrequently:true});
const alphaAt=(q,x,y)=>{HX.clearRect(0,0,1,1);HX.drawImage(q,x|0,y|0,1,1,0,0,1,1);return HX.getImageData(0,0,1,1).data[3]};
let _hitWarm=false;function warmHit(){if(_hitWarm)return;_hitWarm=true;try{const q=frames[cur.f]&&frames[cur.f].c[cur.l];if(q)alphaAt(q,W>>1,H>>1)}catch(e){}}
function resetHitWarm(){_hitWarm=false}
function pushH(){if(isRig(cur.l)){hist.push({f:cur.f,l:cur.l,rig:rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig)});if(hist.length>30)hist.shift();redo=[];return}hist.push({f:cur.f,l:cur.l,d:snapCtx(lc())});if(hist.length>30)hist.shift();redo=[]}
function undo(){if(window.__procBlock&&window.__procBlock())return;curvePts=null;const h=hist.pop();if(!h)return;if(window.__upgradeUndo&&window.__upgradeUndo(h)){if(h.cmd!=='workspace'){cur.f=h.f;cur.l=h.l}sync();return}if('rig' in h){const curPose=rigPoseFor(h.f,h.l); redo.push({f:h.f,l:h.l,rig:curPose?rigCopy(curPose):null}); setRigPose(h.f,h.l,rigCopy(h.rig)); LM[h.l].rig=rigCopy(h.rig); cur.f=h.f;cur.l=h.l;sync();return}if('t' in h){const q=frames[h.f]&&frames[h.f].c[h.l];if(!q)return;redo.push({f:h.f,l:h.l,t:q._t?[...q._t]:null});if(h.t)q._t=h.t;else delete q._t;cur.f=h.f;cur.l=h.l;sync();return}const x=(LM[h.l].s&&LM[h.l].sc?LM[h.l].sc:frames[h.f]?.c[h.l])?.getContext('2d');if(!x)return;redo.push({f:h.f,l:h.l,d:snapCtx(x)});restoreCtx(x,h.d);cur.f=h.f;cur.l=h.l;sync()}
function redoF(){if(window.__procBlock&&window.__procBlock())return;curvePts=null;const h=redo.pop();if(!h)return;if(window.__upgradeRedo&&window.__upgradeRedo(h)){if(h.cmd!=='workspace'){cur.f=h.f;cur.l=h.l}sync();return}if('rig' in h){const curPose=rigPoseFor(h.f,h.l); hist.push({f:h.f,l:h.l,rig:curPose?rigCopy(curPose):null}); if(h.rig){setRigPose(h.f,h.l,rigCopy(h.rig)); LM[h.l].rig=rigCopy(h.rig);} cur.f=h.f;cur.l=h.l;sync();return}if('t' in h){const q=frames[h.f]&&frames[h.f].c[h.l];if(!q)return;hist.push({f:h.f,l:h.l,t:q._t?[...q._t]:null});if(h.t)q._t=h.t;else delete q._t;cur.f=h.f;cur.l=h.l;sync();return}const x=(LM[h.l].s&&LM[h.l].sc?LM[h.l].sc:frames[h.f]?.c[h.l])?.getContext('2d');if(!x)return;hist.push({f:h.f,l:h.l,d:snapCtx(x)});restoreCtx(x,h.d);cur.f=h.f;cur.l=h.l;sync()}
$('undo').onclick=undo;$('redo').onclick=redoF;
const pt=e=>{const r=cv.getBoundingClientRect();let x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;const snapOn=$('snapOn');const snapCenter=$('snapCenter');const snapPoint=$('snapPoint');const snapObjEl=$('snapObj');const gridOn=!!(snapOn&&snapOn.checked);const centerOn=snapCenter?!!snapCenter.checked:gridOn;const pointOn=!!(snapPoint&&snapPoint.checked);const objSnapOn=snapObjEl?!!snapObjEl.checked:pointOn;if(gridOn){const g=Math.max(2,+(($('gridSize')&&$('gridSize').value)||32)||32);x=Math.round(x/g)*g;y=Math.round(y/g)*g;if(centerOn){const th=Math.max(6,g/3);const targetsX=[0,W/2,W];const targetsY=[0,H/2,H];for(const tx of targetsX){if(Math.abs(x-tx)<=th){x=tx;break;}}for(const ty of targetsY){if(Math.abs(y-ty)<=th){y=ty;break;}}}}else if(centerOn){const th=Math.max(8,Math.min(W,H)*0.02);const targetsX=[0,W/2,W];const targetsY=[0,H/2,H];for(const tx of targetsX){if(Math.abs(x-tx)<=th){x=tx;break;}}for(const ty of targetsY){if(Math.abs(y-ty)<=th){y=ty;break;}}}
  if((gridOn||objSnapOn)&&typeof window.__snapPointToGuides==='function'){ const gs=window.__snapPointToGuides(x,y,Math.max(8,(+(($('gridSize')&&$('gridSize').value)||32)||32)/2)); if(gs&&gs.snappedX)x=gs.x; if(gs&&gs.snappedY)y=gs.y; }
  if((pointOn||objSnapOn)&&typeof frames!=='undefined'&&frames[cur.f]){
    const th=Math.max(8,(+(($('gridSize')&&$('gridSize').value)||32)||32)/3);
    let best=null,bd=th;
    const fr=frames[cur.f];
    const consider=(px,py)=>{const d=Math.hypot((+px||0)-x,(+py||0)-y); if(d<bd){bd=d;best=[+px||0,+py||0];}};
    const matFor=(li)=>{
      try{ if(typeof window.__currentLayerMatrix==='function'){ const m=window.__currentLayerMatrix(li,cur.f); if(m) return m; } }catch(_){ }
      const q=fr&&fr.c&&fr.c[li]; return (q&&q._t)?q._t:null;
    };
    const applyMat=(m,px,py)=>{ if(!m) return [px,py]; return [m[0]*px+m[2]*py+m[4], m[1]*px+m[3]*py+m[5]]; };
    const considerSeg=(ax,ay,bx,by)=>{ const dx=bx-ax, dy=by-ay, len2=dx*dx+dy*dy; let t=0; if(len2>0) t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/len2)); consider(ax+dx*t, ay+dy*t); };
    const scanList=(list,mat)=>{if(!Array.isArray(list))return;for(const s of list){const pts=s&&s.p;if(!Array.isArray(pts))continue;let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const n of pts){if(!n)continue;const tp=applyMat(mat,+n[0]||0,+n[1]||0); const nx=tp[0],ny=tp[1]; if(pointOn) consider(nx,ny); if(nx<minX)minX=nx; if(ny<minY)minY=ny; if(nx>maxX)maxX=nx; if(ny>maxY)maxY=ny;} if(isFinite(minX) && objSnapOn){consider(minX,minY);consider(maxX,minY);consider(minX,maxY);consider(maxX,maxY);consider((minX+maxX)/2,(minY+maxY)/2); consider((minX+maxX)/2,minY); consider((minX+maxX)/2,maxY); consider(minX,(minY+maxY)/2); consider(maxX,(minY+maxY)/2); considerSeg(minX,minY,maxX,minY); considerSeg(maxX,minY,maxX,maxY); considerSeg(maxX,maxY,minX,maxY); considerSeg(minX,maxY,minX,minY);} }};
    const scanBox=(mat)=>{
      const pts=[[0,0],[W,0],[W,H],[0,H]].map(p=>applyMat(mat,p[0],p[1]));
      let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
      for(const p of pts){ const nx=p[0],ny=p[1]; consider(nx,ny); if(nx<minX)minX=nx; if(ny<minY)minY=ny; if(nx>maxX)maxX=nx; if(ny>maxY)maxY=ny; }
      if(isFinite(minX)){ consider((minX+maxX)/2,(minY+maxY)/2); consider((minX+maxX)/2,minY); consider((minX+maxX)/2,maxY); consider(minX,(minY+maxY)/2); consider(maxX,(minY+maxY)/2); considerSeg(minX,minY,maxX,minY); considerSeg(maxX,minY,maxX,maxY); considerSeg(maxX,maxY,minX,maxY); considerSeg(minX,maxY,minX,minY); }
    };
    // current layer first, then other visible layers
    if(pointOn||objSnapOn){ if(fr.v&&fr.v[cur.l])scanList(fr.v[cur.l], matFor(cur.l)); }
    if(pointOn||objSnapOn){ if(fr.v){for(const k in fr.v){const li=+k; if(li===cur.l)continue; const m=LM&&LM[li]; if(m&&m.v===0)continue; scanList(fr.v[k], matFor(li));}} }
    // text object anchors (canvas-space)
    if(pointOn && Array.isArray(fr.txt)){ for(const t of fr.txt){ if(!t) continue; consider(+t.x||0,+t.y||0); } }
    // layer/object bounds (transformed canvas bounds) for object-to-object snap
    try{
      if(objSnapOn && typeof LM!=='undefined' && Array.isArray(LM)){
        for(let li=0; li<LM.length; li++){
          const m=LM[li]; if(!m || m.v===0) continue;
          const mat=matFor(li);
          if(mat) scanBox(mat);
        }
      }
    }catch(_){ }
    if(best){x=best[0];y=best[1];}
  }
  return{x,y,p:e.pointerType=='pen'?Math.max(.1,e.pressure):.6}};
function layerHitAt(p){
  const segs=[['head','neck'],['neck','hip'],['neck','lSh'],['lSh','lEl'],['lEl','lHa'],['neck','rSh'],['rSh','rEl'],['rEl','rHa'],['hip','lKn'],['lKn','lFo'],['hip','rKn'],['rKn','rFo']];
  for(let i=LM.length-1;i>=0;i--){
    const m=LM[i]; if(!m||!m.v) continue;
    if((m.type==='rig'||m.type==='bone')){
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
      const zx=+m.symZ||1, zy=(m.symSY==null?zx:+m.symSY)||zx; if(!zx||!zy) continue;
      const ix=rx/zx + W/2, iy=ry/zy + H/2;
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
function __sampleCanvasColor(p){
  try{
    const r=Math.max(1, Math.round((typeof DPR!=='undefined'?DPR:1)||1));
    const x=Math.min(W-1,Math.max(0,Math.round(p.x))), y=Math.min(H-1,Math.max(0,Math.round(p.y)));
    const d=cv.getContext('2d').getImageData(x*r,y*r,1,1).data;
    const hex='#'+[d[0],d[1],d[2]].map(v=>v.toString(16).padStart(2,'0')).join('');
    color=hex; const col=$('col'); if(col) col.value=hex;
    if(typeof swRecentAdd==='function') swRecentAdd(hex);
    if(typeof flash==='function') flash('Picked color '+hex);
    return hex;
  }catch(err){ if(typeof flash==='function') flash('Color pick failed'); return null; }
}
window.__sampleCanvasColor=__sampleCanvasColor;
$('eyedropBtn') && ($('eyedropBtn').onclick=()=>{ if(typeof setTool==='function') setTool('eyedrop'); window.__eyedropOnce=true; const b=$('eyedropBtn'); if(b){ b.classList.toggle('on', true); b.textContent='Pick?'; } if(typeof flash==='function') flash('Eyedropper tool active: click canvas to pick color'); });
cv.addEventListener('pointermove',e=>{ if(!window.__eyedropOnce) return; const p=pt(e); const b=$('eyedropBtn'); if(b) b.title='Pick color ('+Math.round(p.x)+','+Math.round(p.y)+')'; });
cv.onpointerdown=e=>{dismissEmptyHint();if(tool==='eyedrop' || window.__eyedropOnce){ const p=pt(e); __sampleCanvasColor(p); if(tool==='eyedrop') setTool('brush'); window.__eyedropOnce=false; const b=$('eyedropBtn'); if(b){ b.classList.remove('on'); b.textContent='Pick'; b.title='Pick color from canvas (or hold Alt while drawing)'; } e.preventDefault(); return; }if(e.button==1){e.preventDefault();cv.setPointerCapture(e.pointerId);pan={x:e.clientX,y:e.clientY,px:PX,py:PY};return}if(e.altKey){const pAlt=pt(e); if(isRig(cur.l)){ const poseAlt=rigPoseFor(cur.f,cur.l)||LM[cur.l].rig; const hitAlt=poseAlt?rigHit(poseAlt,pAlt):null; if(hitAlt && window.__poleJointFor && window.__poleJointFor(hitAlt) && window.__flipRigBend){ e.preventDefault(); window.__setLastPoleJoint && window.__setLastPoleJoint(hitAlt); window.__flipRigBend(hitAlt); return; } } e.preventDefault();cv.setPointerCapture(e.pointerId);pan={x:e.clientX,y:e.clientY,px:PX,py:PY};return}if(busy)return;const procNow=!!(window._sceneIsProcedural&&window._sceneIsProcedural());if(!procNow&&playing)stop();cv.setPointerCapture(e.pointerId);const p=pt(e);p.shift=e.shiftKey===true;
  if(window.__tweenPathPointerDown && window.__tweenPathPointerDown(p,e)){ return; }
  if(e.detail===2&&isRig(cur.l)&&window.__upgradePinAt&&window.__upgradePinAt(p))return;
  if(!procNow && tool=='move' && !isRig(cur.l)){
    const showCamBox = !!(document.getElementById('showCamBox') && document.getElementById('showCamBox').checked);
    if(showCamBox || (Array.isArray(CAM)&&CAM.length)){
      const camNow = (typeof camAt==='function'?camAt(cur.f):null) || {x:W/2,y:H/2,z:1,a:0};
      const g = (window.__camBoxGeom ? window.__camBoxGeom(camNow) : null);
      if(showCamBox && g){
        const hitR = (pt2,q,d=9)=>Math.hypot(pt2.x-q.x,pt2.y-q.y)<=d;
        let mode=null, corner=null;
        if(hitR(p,g.rotHandle,10)) mode='rot';
        else { for(const k of ['tl','tr','br','bl']){ if(hitR(p,g.corners[k],9)){ mode='scale'; corner=k; break; } } }
        if(!mode){
          const dx=p.x-camNow.x, dy=p.y-camNow.y;
          const cos=Math.cos(-g.a), sin=Math.sin(-g.a);
          const lx=dx*cos - dy*sin, ly=dx*sin + dy*cos;
          if(Math.abs(lx)<=g.w/2 && Math.abs(ly)<=g.h/2) mode='pan';
        }
        if(mode){
          const tlBefore=(window.__captureTimeline?window.__captureTimeline():null);
          const baseCam={x:+camNow.x||W/2,y:+camNow.y||H/2,z:+camNow.z||1,a:+camNow.a||0};
          let kidx = Array.isArray(CAM)?CAM.findIndex(q=>+q.f===+cur.f):-1;
          if(kidx<0){
            if(!Array.isArray(CAM)) CAM=[];
            CAM.push({f:cur.f,x:baseCam.x,y:baseCam.y,z:baseCam.z,a:baseCam.a,e:(typeof camEaseVal==='function'?camEaseVal():0)});
            CAM.sort((a,b)=>a.f-b.f);
            kidx=CAM.findIndex(q=>+q.f===+cur.f);
            if(typeof window!=='undefined'){ if(typeof SC!=='undefined'&&SC&&SC[si]){ SC[si].cam=CAM; SC[si].cameraTimeline=CAM; } }
          }
          drw={camBox:1,mode,corner,idx:kidx,f:cur.f,start:p,baseCam,tlBefore};
          cv.setPointerCapture(e.pointerId);
          return;
        }
      }
      if(Array.isArray(CAM) && CAM.length){
        let camHit=-1, camD=10;
        for(let i=0;i<CAM.length;i++){ const k=CAM[i]; if(!k) continue; const d=Math.hypot((+k.x||W/2)-p.x,(+k.y||H/2)-p.y); if(d<camD){ camD=d; camHit=i; } }
        if(camHit>=0){
          const k=CAM[camHit];
          const tlBefore = (window.__captureTimeline ? window.__captureTimeline() : null);
          drw={cam:1, idx:camHit, f:+k.f||0, start:p, tlBefore};
          cv.setPointerCapture(e.pointerId);
          flash('Camera key: frame '+((+k.f||0)+1));
          return;
        }
      }
    }
  }
  if(tool=='move'||tool=='rot'||tool=='scl'){
    const coachStepNow = (directorCoach&&directorCoach.currentStep)?directorCoach.currentStep:null;
    const coachGuided = !!(coachStepNow && (directorTool||directorPose||directorMotion||coachStepNow.requiredTool));
    if(!coachGuided){
      const hit=layerHitAt(p);
      if(hit>=0 && hit!==cur.l){ cur.l=hit; buildLY(); render(); flash('Selected: '+(LM[cur.l]?.n||('Layer '+(cur.l+1)))); }
      else if(hit<0){ const rsel=rigLayerHitAt(p); if(rsel>=0&&rsel!==cur.l){ cur.l=rsel; buildLY(); render(); flash('Selected: '+(LM[rsel]?.n||('Rig '+(rsel+1)))); } }
    }else if(coachStepNow && (coachStepNow.requiredTool==='addStickman'||coachStepNow.requiredTool==='selectMove') && !isRig(cur.l)){
      // Keep guided rig steps stable: prefer the current/nearest rig instead of switching to background pixels.
      const rsel = (typeof rigLayerHitAt==='function') ? rigLayerHitAt(p) : -1;
      const pick = rsel>=0 ? rsel : LM.findIndex(m=>m&&(m.type==='rig'||m.type==='bone'));
      if(pick>=0 && pick!==cur.l){ cur.l=pick; buildLY(); render(); }
    }
  }
  if(!LM[cur.l].v){flash('Layer is hidden');return}
  if(window.__isLayerLocked ? window.__isLayerLocked(cur.l) : LM[cur.l].lock){flash('Layer is locked');return}
  if(window._sceneIsProcedural&&window._sceneIsProcedural()){if(window.__procSceneWarn)window.__procSceneWarn();return}
  if(tool=='smear'&&window.__gapSmearDown&&window.__gapSmearDown(p))return;
  if((tool=='vec'||tool=='width')&&window.__upgradeVecDown&&window.__upgradeVecDown(p))return;
  let coachResult=null;
  if(directorCoach&&directorCoach.currentStep){
    const coachStep=directorCoach.currentStep;
    if(coachStep.requiredTool==='addStickman'&&!isRig(cur.l)){
      // If the user already clicked +Rig (tool marked) but layer selection drifted, recover the rig layer.
      const rigIdx = LM.findIndex(m=>m&&(m.type==='rig'||m.type==='bone'));
      if(directorTool==='addStickman' && rigIdx>=0){ cur.l=rigIdx; buildLY(); }
      else { setDirectorCoachFeedback(coachStep,'Not yet — click +Rig first to add the hero rig, then click the red target (Prep Step handles time, pose and motion).'); }
    }
    if(!(coachStep.requiredTool==='addStickman'&&!isRig(cur.l))){
      coachResult=directorCoach.verifyUserAction({type:'canvas-click',x:p.x,y:p.y,tool:directorTool,pose:directorPose,motion:directorMotion,time:tOf(cur.f)});
      if(coachResult.matched){
        if(window.__directorResetSelection) window.__directorResetSelection();
        if(window.__directorClearFeedback) window.__directorClearFeedback();
        renderDirectorChecklist();flash(`Director step ${coachResult.step.step} complete`);
        if(coachResult.step.requiredTool==='addStickman'&&isRig(cur.l)){
          const poseNames={neutral:'Neutral',tuckedFlip:'Tucked Flip',flyingKick:'Flying Kick',landingCrouch:'Landing Crouch',hoverGuard:'Hover Guard'};
          let poseBase=null;
          const want=poseNames[coachResult.step.requiredPose]||'';
          if(want && typeof makeNamedPose==='function'){
            try{ const built=makeNamedPose(want); if(built&&built.d) poseBase=rigCopy(built.d); }catch(e){}
          }
          const pose=poseBase||rigCopy(getEditPose()), old=rigPoseFor(cur.f,cur.l)||LM[cur.l].rig;
          hist.push({f:cur.f,l:cur.l,rig:rigCopy(old)});if(hist.length>30)hist.shift();redo=[];
          const dx=p.x-pose.j.hip.x,dy=p.y-pose.j.hip.y;
          for(const key in pose.j){pose.j[key].x+=dx;pose.j[key].y+=dy}
          setRigPose(cur.f,cur.l,pose);LM[cur.l].rig=rigCopy(pose);sync1();return;
        }
        if(coachResult.step.requiredTool==='addWindow'||coachResult.step.requiredTool==='addImpact'){render(0);return}
      }else{
        const hint=(typeof window.__directorMismatchHint==='function')?window.__directorMismatchHint(coachStep,{tool:directorTool,pose:directorPose,motion:directorMotion,time:tOf(cur.f),x:p.x,y:p.y}):'';
        setDirectorCoachFeedback(coachStep,hint||coachResult.reason);
      }
    }
  }
  // Warp mesh point drag/select (queue 24 pass 2: pinned points cannot move)
  const __warpEditOn = !!(document.getElementById('warpEdit') && document.getElementById('warpEdit').checked);
  if(__warpEditOn && LM[cur.l] && LM[cur.l].warp && Array.isArray(LM[cur.l].warp.pts)){
    const warp=LM[cur.l].warp;
    const cols=warp.cols||3, rows=warp.rows||3;
    let best=-1;
    if(window.AvaWarp && typeof window.AvaWarp.hitPoint==='function'){
      best=window.AvaWarp.hitPoint(warp, p.x, p.y, W, H, 12);
    } else {
      let bd=12;
      for(let i=0;i<warp.pts.length;i++){
        const wp=warp.pts[i]; const sx=(typeof wp.sx==='number')?wp.sx:((i%(cols+1))/cols)*W; const sy=(typeof wp.sy==='number')?wp.sy:(Math.floor(i/(cols+1))/rows)*H;
        const wx=sx+(+wp.dx||0), wy=sy+(+wp.dy||0);
        const d=Math.hypot(wx-p.x, wy-p.y); if(d<bd){ bd=d; best=i; }
      }
    }
    if(best>=0){
      window.__warpSelIdx=best;
      if(window.__warpRefresh) window.__warpRefresh();
      if(warp.pts[best] && warp.pts[best].pinned){ if(typeof flash==='function') flash('Warp point #'+best+' is pinned (unpin it to drag)'); return; }
      pushH(); drw={warpPt:1, idx:best, start:p, base:{dx:+warp.pts[best].dx||0, dy:+warp.pts[best].dy||0}}; return;
    }
  }
  // Pole target placement (queue 23 scoped)
  if(window.__bonePoleArm && isRig(cur.l)){
    const name = window.__bonePoleArm;
    const pose = (typeof getEditPose==='function')?getEditPose():null;
    if(pose && name){
      if(!pose.poleTargets) pose.poleTargets = {};
      pose.poleTargets[name] = {x:p.x, y:p.y};
      if(typeof setRigPose==='function') setRigPose(cur.f,cur.l,pose);
      if(LM[cur.l]) LM[cur.l].rig=(typeof rigCopy==='function'?rigCopy(pose):JSON.parse(JSON.stringify(pose)));
      window.__bonePoleArm = null;
      if(typeof save==='function') save(); if(typeof render==='function') render(); if(typeof sync1==='function') sync1();
      if(typeof flash==='function') flash('Pole target set for '+name);
      return;
    }
    window.__bonePoleArm = null;
  }
  // Bone weight paint (queue 22 scoped): paint per-point bone weights onto vector shapes.
  const __boneWgtOn = !!(document.getElementById('boneWgtPaint') && document.getElementById('boneWgtPaint').checked && window.__selBoneJoint);
  if(__boneWgtOn){
    const bname = window.__selBoneJoint;
    const frW = frames[cur.f];
    const listW = frW && frW.v ? frW.v[cur.l] : null;
    if(Array.isArray(listW) && listW.length){
      if(typeof vecPush==='function') vecPush(); else pushH();
      drw = {boneWgt:1, bone:bname, last:p};
      const paintOne = (pt)=>{
        const val = Math.max(0, Math.min(1, +(($('boneWgtVal')&&$('boneWgtVal').value)||1)));
        const opts = (typeof window.__rigWeightPaintOpts==='function') ? window.__rigWeightPaintOpts() : { mode:'replace', falloff:'smooth', radius:Math.max(6, (+($('boneRadius') && $('boneRadius').value) || 60) * 0.35) };
        if(window.AvaRigEditor && typeof window.AvaRigEditor.paintWeights==='function'){
          const res = window.AvaRigEditor.paintWeights(listW, bname, pt.x, pt.y, opts.radius, val, { mode: opts.mode, falloff: opts.falloff });
          return res.changed;
        }
        return 0;
      };
      drw.paintOne = paintOne;
      const changed = paintOne(p);
      if(changed){ if(typeof save==='function') save(); if(typeof render==='function') render(); if(typeof sync1==='function') sync1(); if(window.__refreshRigEditor) window.__refreshRigEditor(); }
      return;
    } else if(tool!=='bone') {
      // allow falling through if not on vector layer; but inform
    }
  }
  // Rig layer interaction (allow lasso to cut rig parts)
  if(isRig(cur.l) && tool!=='lasso'){
    const pose=getEditPose(); const hit=rigHit(pose,p);
    // Draggable pole handle gizmo (queue 23 pass 2): drag cyan pole targets on canvas
    if(window.AvaRigIK && typeof window.AvaRigIK.hitPoleTarget==='function'){
      const rectP=cv.getBoundingClientRect();
      const tolP=Math.max(10, 16*W/Math.max(1,rectP.width));
      const poleName=window.AvaRigIK.hitPoleTarget(pose, p, tolP);
      if(poleName){
        window.__selBoneJoint = poleName;
        if(window.__refreshBoneUI) window.__refreshBoneUI();
        hist.push({f:cur.f,l:cur.l,rig:rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig)}); if(hist.length>30)hist.shift(); redo=[];
        drw={pole:1,name:poleName,start:p,pose:rigCopy(pose)};
        if(typeof flash==='function') flash('Pole target: '+poleName+' (drag to steer bend)');
        sync1(); return;
      }
    }
    // Bone tool (queue 22): add/move custom joints on rig layers
    if(tool==='bone'){
      const bMode = (document.getElementById('boneTool') && document.getElementById('boneTool').value) || window.__boneTool || 'move';
      window.__boneTool = bMode;
      if(bMode==='add'){
        pushH();
        const nameBase = 'bone'+(Object.keys(pose.j||{}).filter(k=>/^bone\d+$/.test(k)).length+1);
        let name = nameBase, n=1; while(pose.j && pose.j[name]){ n++; name = nameBase+'_'+n; }
        if(!pose.j) pose.j={};
        pose.j[name] = {x:p.x, y:p.y};
        if(!pose.bones) pose.bones={};
        // parent: selected rig joint/hit or hip fallback
        const parent = hit || (pose.j.hip ? 'hip' : (Object.keys(pose.j)[0]||null));
        pose.bones[name] = {parent: parent, minRot:-180, maxRot:180, len: Math.hypot((pose.j[parent]?pose.j[parent].x:p.x)-p.x, (pose.j[parent]?pose.j[parent].y:p.y)-p.y) || 40};
        setRigPose(cur.f, cur.l, pose);
        window.__boneJoints = Object.keys(pose.bones||{});
        save(); sync1(); flash('Added bone joint: '+name);
        return;
      }
      // move mode: drag existing joint (including custom bones)
      if(hit){ window.__selBoneJoint = hit; if(window.__refreshBoneUI) window.__refreshBoneUI(); if(window.__setLastPoleJoint) window.__setLastPoleJoint(hit); hist.push({f:cur.f,l:cur.l,rig:rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig)}); if(hist.length>30)hist.shift(); redo=[]; drw={rig:1,name:hit,start:p,pose:rigCopy(pose),boneMode:true}; sync1(); return; }
      flash('Bone tool: click near a joint to move, or use Add joint mode to create one.');
      return;
    }
    if(hit){ window.__selBoneJoint = hit; if(window.__refreshBoneUI) window.__refreshBoneUI(); if(window.__setLastPoleJoint) window.__setLastPoleJoint(hit); hist.push({f:cur.f,l:cur.l,rig:rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig)}); if(hist.length>30)hist.shift(); redo=[]; drw={rig:1,name:hit,start:p,pose:rigCopy(pose)}; sync1(); return;}
    if(tool=='move' || tool=='brush' || tool=='stamp' || tool=='rot' || tool=='scl'){
      hist.push({f:cur.f,l:cur.l,rig:rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig)}); if(hist.length>30)hist.shift(); redo=[];
      if(tool=='rot'||tool=='scl'){pivot={x:(pose.j.hip.x),y:(pose.j.hip.y)}; drw={rigxf:1,k:tool,s:p,pose:rigCopy(pose),o:rigCopy(pose)}; return}
      drw={rigmv:1,s:p,pose:rigCopy(pose)}; return;
    }
    flash('Rig layer: drag joints, or use Move/Rotate/Scale'); return;
  }
  // beam tool
  if(tool=='curve'){
    if(pre()||!LM[cur.l]||(window.__isLayerLocked?window.__isLayerLocked(cur.l):LM[cur.l].lock)||LM[cur.l].guide||isRig(cur.l)){flash('Pick an unlocked raster layer for Curve'); return;}
    if(!LM[cur.l].s) bake(cur.f,cur.l);
    const cp={x:p.x,y:p.y,p:p.p};
    if(curvePts && (curvePts.f!==cur.f || curvePts.l!==cur.l)) { curvePts=null; }
    if(!curvePts){ curvePts={f:cur.f,l:cur.l,p1:cp,p2:null}; drawCurvePreview(cp); flash('Curve: click end point'); return; }
    if(!curvePts.p2){ curvePts.p2=cp; drawCurvePreview(cp); flash('Curve: move to bend, click to commit'); return; }
    commitCurve(cp); return;
  }
  if(tool=='beam'){drw={beam:1,s:p,e:p}; sync1(); return;}
  if(tool=='fill'&&window.__shapeFillAt&&window.__shapeFillAt(p))return;
  if(!LM[cur.l].s&&tool!='move'&&tool!='rot'&&tool!='scl'&&tool!='lasso'&&tool!='crop')bake(cur.f,cur.l);
  if(tool=='fill'){pushH();fill(p.x|0,p.y|0);return}
  if(tool=='lasso'||tool=='crop'){drw={lasso:1,pts:[p]};return}
  if(tool=='text'){
    const fr=frames[cur.f]; if(!fr.txt) fr.txt=[];
    const fs=Math.max(8,Math.min(300,+($('txtSize')?.value||48)));
    const ff=$('txtFont')?.value||"Impact, Arial Black, sans-serif";
    // hit test existing text objects (topmost first)
    let hit=null;
    for(let i=fr.txt.length-1;i>=0;i--){
      const t=fr.txt[i]; if(!t||t.hidden) continue;
      const lines=String(t.text||'').split(/\n/);
      const lh=(+t.lineHeight||1.2)*(+t.size||48);
      const w=Math.max(20,(String(t.text||'').length*(+t.size||48)*0.55));
      const h=Math.max(lh, lines.length*lh);
      if(p.x>=(+t.x||0)-4 && p.x<=(+t.x||0)+w+4 && p.y>=(+t.y||0)-4 && p.y<=(+t.y||0)+h+4){ hit=t; break; }
    }
    if(hit){
      if(window.__selTextId===hit.id){
        drw={text:1,obj:hit,ox:+hit.x||0,oy:+hit.y||0,s:p};
        return;
      }
      window.__selTextId=hit.id;
      const ti=$('txtIn'); if(ti) ti.value=hit.text||'';
      const tf=$('txtFont'); if(tf) tf.value=hit.font||ff;
      const ts=$('txtSize'); if(ts) ts.value=String(hit.size||fs);
      const to=$('txtOutline'); if(to) to.checked=!!hit.outline;
      const ta=$('txtAlign'); if(ta) ta.value=hit.align||'left';
      const tl=$('txtLH'); if(tl) tl.value=String(hit.lineHeight||1.2);
      const top=$('txtOp'); if(top) top.value=String(Math.round((hit.opacity==null?1:hit.opacity)*100));
      const tfill=$('txtFill'); if(tfill) tfill.value=hit.color||'#16202b';
      const tstroke=$('txtStroke'); if(tstroke) tstroke.value=hit.stroke||'#000000';
      const tdyn=$('txtDynamic'); if(tdyn) tdyn.checked=!!hit.dynamic;
      const tsp=$('txtSpacing'); if(tsp) tsp.value=String(+hit.spacing||0);
      const tpath=$('txtPath'); if(tpath) tpath.value=hit.textPath||'';
      if(typeof avaWriteTextAnimPanel==='function') avaWriteTextAnimPanel(hit);
      render(); flash('Text object selected (drag to move, or edit fields then Apply text)');
      drw=null; return;
    }
    const txt=($('txtIn')?.value||'Text').slice(0,200);
    const outline = !!($('txtOutline') && $('txtOutline').checked);
    const align = ($('txtAlign')&&$('txtAlign').value)||'left';
    const lineHeight = Math.max(0.6,Math.min(3,+($('txtLH')?.value||1.2)||1.2));
    const opacity = Math.max(0,Math.min(1,(+($('txtOp')?.value ?? 100)||0)/100));
    const fill = ($('txtFill')&&$('txtFill').value) || color || '#16202b';
    const stroke = ($('txtStroke')&&$('txtStroke').value) || '#000000';
    const dynamic = !!($('txtDynamic') && $('txtDynamic').checked);
    const spacing = Math.max(-20,Math.min(80,+($('txtSpacing')?.value||0)||0));
    const textPathRaw = ($('txtPath')&&$('txtPath').value)||'';
    const textPath = textPathRaw==='custom' ? '' : textPathRaw;
    const animFields = (typeof avaReadTextAnimPanel==='function') ? avaReadTextAnimPanel() : {};
    const obj={id:'txt_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7),x:Math.round(p.x),y:Math.round(p.y),text:txt,font:ff,size:fs,color:fill,stroke,outline,align,lineHeight,opacity,layer:cur.l,dynamic,spacing,...(textPath?{textPath}:{} ),...animFields};
    fr.txt.push(obj); window.__selTextId=obj.id;
    render(); thumb(cur.f); save(); drw=null; if(window.__editMultiFramesApply) window.__editMultiFramesApply(); flash('Text object added (editable)');
    return;
  }
  if((tool=='move'||tool=='rot'||tool=='scl')&&!LM[cur.l].s){
    const q=frames[cur.f].c[cur.l];
    if(tool!='move'){const _lm=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; const px=_lm&&_lm.px!=null?+_lm.px:0.5; const py=_lm&&_lm.py!=null?+_lm.py:0.5; pivot={x:px*W,y:py*H};}
    const autoKey=!!(!isRig(cur.l)&&typeof window.__currentLayerMatrix==='function'&&((window.__autoKeyOn&&window.__autoKeyOn())||(window.__layerHasTimeline&&window.__layerHasTimeline(cur.l))));
    if(autoKey){
      const M0=window.__currentLayerMatrix(cur.l,cur.f);
      drw={xf:1,k:tool,s:p,o:M0,autoKey:1,tlBefore:window.__captureTimeline(),changed:false};
    }else{
      hist.push({f:cur.f,l:cur.l,t:q._t?[...q._t]:null});if(hist.length>30)hist.shift();redo=[];
      drw={xf:1,k:tool,s:p,o:q._t?[...q._t]:[1,0,0,1,0,0]};
    }
    if(tool==='move'){
      try{
        const sb=(window.__ergo&&window.__ergo.bounds)?window.__ergo.bounds(cur.l,{includeText:true}):null;
        if(sb){
          drw.smartBase=sb;
          drw.smartTargets=window.__smartGuideTargets?window.__smartGuideTargets([cur.l]):[];
          drw.smartBoxes=window.__smartGuideBoxes?window.__smartGuideBoxes([cur.l]):[];
        }
      }catch(_){ }
    }
    window.__smartGuideState=null;
    return;
  }
if(tool=='ink'){
    // Ink bottle (queue 20 pass 2): shared engine helper handles stroke/fill/both/clear,
    // clicked shape or multi-selection, and panel/picked style state.
    if(typeof isRig==='function' && isRig(cur.l)){ flash('Ink bottle: select a vector/raster drawing layer (not rig)'); return; }
    if(typeof window.__applyInkBottleAt==='function'){ window.__applyInkBottleAt(p); return; }
    const fr=frames[cur.f]; const list=(fr&&fr.v&&fr.v[cur.l])||[];
    let hit=-1;
    for(let i=list.length-1;i>=0;i--){
      const sh=list[i]; const pts=sh&&sh.p||[]; if(!pts.length) continue;
      let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
      for(const n of pts){ if(!n) continue; const nx=+n[0]||0, ny=+n[1]||0; if(nx<minX)minX=nx; if(ny<minY)minY=ny; if(nx>maxX)maxX=nx; if(ny>maxY)maxY=ny; }
      const pad=Math.max(6,(+sh.w||2)/2+4);
      if(p.x>=minX-pad&&p.x<=maxX+pad&&p.y>=minY-pad&&p.y<=maxY+pad){ hit=i; break; }
    }
    if(hit<0){ flash('Ink bottle: click a vector shape (use Vector tool to draw one)'); return; }
    pushH();
    const P=(typeof PATH!=='undefined')?PATH:(window.__PATH||null);
    const sels=(P && Array.isArray(P.sels) && P.sels.indexOf(hit)>=0 && P.sels.length>1) ? P.sels.slice() : [hit];
    const applyFill = !!($('inkFill') && $('inkFill').checked);
    for(const idx of sels){
      const sh=list[idx]; if(!sh) continue;
      sh.c=color; sh.w=+size||(+sh.w||6);
      if(applyFill) sh.fill={type:'solid',color:($('vsColorA')&&$('vsColorA').value)||color};
    }
    save(); sync(); flash('Ink bottle applied to '+sels.length+' shape'+(sels.length>1?'s':'')+(applyFill?' (stroke+fill)':' (stroke)'));
    return;
  }
  pushH();const x=lc();
  if(tool=='stamp'){if(PSEL<0||!PROPS[PSEL]){hist.pop();flash('Import a picture and pick it first');return}drw={stamp:1,snap:snapCtx(x)};stampAt(x,p);sync1();return}
  if(tool=='move'||tool=='rot'||tool=='scl'){if(tool!='move'){const _lm=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; const px=_lm&&_lm.px!=null?+_lm.px:0.5; const py=_lm&&_lm.py!=null?+_lm.py:0.5; pivot={x:px*W,y:py*H};} const cp=mk();cp.getContext('2d').drawImage(lay(),0,0);drw={mv:1,k:tool,s:p,cp};if(tool==='move'){try{const sb=(window.__ergo&&window.__ergo.bounds)?window.__ergo.bounds(cur.l,{includeText:true}):null;if(sb){drw.smartBase=sb;drw.smartTargets=window.__smartGuideTargets?window.__smartGuideTargets([cur.l]):[];drw.smartBoxes=window.__smartGuideBoxes?window.__smartGuideBoxes([cur.l]):[];}}catch(_){ }}window.__smartGuideState=null;return}
  drw={s:p,l:p,m:p,snap:['line','rect','ell'].includes(tool)?snapCtx(x):null,sp:p,dist:0};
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
function brushDyn(drw,q){
  const pm = (typeof $('brushPressure')!=='undefined' && $('brushPressure') && $('brushPressure').value) || 'size';
  const taper = (typeof $('brushTaper')!=='undefined' && $('brushTaper') && $('brushTaper').value) || 'off';
  const pr = (pm==='off') ? 0.6 : ((q&&q.p!=null)?q.p:0.6);
  let wMul = (pm==='size'||pm==='both') ? (0.35 + pr*0.65) : 1;
  let aMul = (pm==='opacity'||pm==='both') ? (0.25 + pr*0.75) : 1;
  if(taper==='in'){
    const d = Math.min(1, ((drw&&drw.dist)||0) / Math.max(8, size*2.2));
    wMul *= (0.25 + 0.75*d);
    aMul *= (0.35 + 0.65*d);
  }
  return {w:Math.max(0.5, size*wMul), a:Math.max(0.05, Math.min(1,aMul))};
}
const BRUSH_PRESETS={
  ink:{sz:6,sm:35,pressure:'size',taper:'off'},
  pencil:{sz:3,sm:15,pressure:'both',taper:'in'},
  marker:{sz:18,sm:20,pressure:'opacity',taper:'off'},
  soft:{sz:24,sm:55,pressure:'off',taper:'in'}
};
function __loadCustomBrushPresets(){ try{ const a=JSON.parse(localStorage.getItem('fb.brushPresets')||'[]'); return Array.isArray(a)?a.filter(p=>p&&p.name&&p.settings).slice(0,40):[]; }catch(_){ return []; } }
function __saveCustomBrushPresets(list){ try{ localStorage.setItem('fb.brushPresets', JSON.stringify((list||[]).slice(0,40))); }catch(_){} }
function __allBrushPresets(){ const out={...BRUSH_PRESETS}; __loadCustomBrushPresets().forEach(p=>{ out['user:'+p.name]=p.settings; }); return out; }
function __renderBrushPresetSelect(){
  const sel=$('brushPreset'); if(!sel) return;
  const cur=sel.value;
  const custom=__loadCustomBrushPresets();
  sel.innerHTML='<option value="">Custom</option>'
    +Object.keys(BRUSH_PRESETS).map(k=>`<option value="${k}">${k.charAt(0).toUpperCase()+k.slice(1)}</option>`).join('')
     +(custom.length?'<option disabled>-- Custom presets --</option>'+custom.map(p=>`<option value="${'user:'+String(p.name).replace(/"/g,'&quot;')}">${String(p.name).replace(/</g,'&lt;')}</option>`).join(''):'');
  if(cur && sel.querySelector(`option[value="${CSS.escape(cur)}"]`)) sel.value=cur;
}
window.__renderBrushPresetSelect=__renderBrushPresetSelect;
__renderBrushPresetSelect();
function __applyBrushPreset(key){
  const p=__allBrushPresets()[key]; if(!p) return;
  size=+p.sz||size; smooth=((+p.sm)||35)/100;
  const sz=$('sz'); if(sz){sz.value=String(size);} const szv=$('szv'); if(szv){szv.textContent=String(size);}
  const sm=$('sm'); if(sm){sm.value=String(p.sm==null?35:p.sm);}
  const bp=$('brushPressure'); if(bp) bp.value=p.pressure||'off';
  const bt=$('brushTaper'); if(bt) bt.value=p.taper||'off';
  if(typeof flash==='function') flash('Brush preset: '+key.replace(/^user:/,''));
}
$('brushPreset') && ($('brushPreset').onchange=e=>{ __applyBrushPreset(e.target.value); });
$('brushPresetSave') && ($('brushPresetSave').onclick=()=>{
  const name=prompt('Brush preset name:', 'My brush'); if(!name) return;
  const entry={name:String(name).slice(0,40), settings:{sz:+($('sz')?$('sz').value:6)||6, sm:+($('sm')?$('sm').value:35)||0, pressure:($('brushPressure')?$('brushPressure').value:'size'), taper:($('brushTaper')?$('brushTaper').value:'off')}};
  const list=__loadCustomBrushPresets(); const ex=list.findIndex(p=>p.name===entry.name); if(ex>=0) list[ex]=entry; else list.push(entry);
  __saveCustomBrushPresets(list); __renderBrushPresetSelect();
  const sel=$('brushPreset'); if(sel) sel.value='user:'+entry.name;
  if(typeof flash==='function') flash('Brush preset saved: '+entry.name);
});
$('brushPresetDel') && ($('brushPresetDel').onclick=()=>{
  const sel=$('brushPreset'); const v=sel?sel.value:''; if(!v || !v.startsWith('user:')) return flash('Select a custom brush preset to delete');
  const name=v.slice(5);
  __saveCustomBrushPresets(__loadCustomBrushPresets().filter(p=>p.name!==name));
  __renderBrushPresetSelect(); if(sel) sel.value='';
  if(typeof flash==='function') flash('Deleted brush preset: '+name);
});

(function(){
  function saveBrush(){
    try{ localStorage.setItem('fb.brush', JSON.stringify({pressure:$('brushPressure')?.value||'size', taper:$('brushTaper')?.value||'off', preset:$('brushPreset')?.value||''})); }catch(_){}
  }
  try{
    const p=JSON.parse(localStorage.getItem('fb.brush')||'null');
    if(p&&typeof p==='object'){
      if(p.pressure && $('brushPressure')) $('brushPressure').value=p.pressure;
      if(p.taper && $('brushTaper')) $('brushTaper').value=p.taper;
      if(p.preset && $('brushPreset')) $('brushPreset').value=p.preset;
    }
  }catch(_){}
  ['brushPressure','brushTaper','brushPreset'].forEach(id=>{ const el=$(id); if(el) el.addEventListener('change', saveBrush); });
})();
cv.onpointermove=e=>{if(pan){PX=pan.px+e.clientX-pan.x;PY=pan.py+e.clientY-pan.y;applyV();return}if(drw&&window.__procBlock&&window.__procBlock()){drw=null;return}const r=pt(e);if(drw&&drw.warpPt){ const warp=LM[cur.l]&&LM[cur.l].warp; if(warp&&Array.isArray(warp.pts)&&warp.pts[drw.idx]){ let moved=true; if(window.AvaWarp && typeof window.AvaWarp.dragPoint==='function'){ const wr=window.AvaWarp.dragPoint(warp, drw.idx, drw.start, drw.base, {x:r.x,y:r.y}); moved=!!wr.ok; } else { warp.pts[drw.idx].dx = drw.base.dx + (r.x-drw.start.x); warp.pts[drw.idx].dy = drw.base.dy + (r.y-drw.start.y); warp.on=true; warp.showGrid=true; } if(moved){ if(typeof render==='function') render(); if(typeof sync1==='function') sync1(); } } return; }if(drw&&drw.boneWgt&&drw.paintOne){ drw.paintOne(r); if(typeof save==='function') save(); if(typeof render==='function') render(); if(typeof sync1==='function') sync1(); return; }if(window.__tweenPathPointerMove && window.__tweenPathPointerMove(r,e))return;if(window.__gapSmearMove&&window.__gapSmearMove(r))return;if(window.__upgradeVecMove&&window.__upgradeVecMove(r))return;if(tool=='curve' && curvePts){ drawCurvePreview(r); return; }if(!drw)return;const x=(!isRig(cur.l)?lc():null);
if(drw.camBox){
  const k=CAM && CAM[drw.idx];
  if(k){
    const bc=drw.baseCam;
    if(drw.mode==='pan'){
      k.x=bc.x + (r.x-drw.start.x);
      k.y=bc.y + (r.y-drw.start.y);
    } else if(drw.mode==='scale'){
      const d0=Math.hypot(drw.start.x-bc.x, drw.start.y-bc.y)||1;
      const d1=Math.hypot(r.x-bc.x, r.y-bc.y)||1;
      const ratio=d0/d1; // drag corner away => larger viewport => smaller zoom
      k.z=Math.min(8,Math.max(.2, bc.z*ratio));
    } else if(drw.mode==='rot'){
      const a0=Math.atan2(drw.start.y-bc.y, drw.start.x-bc.x);
      const a1=Math.atan2(r.y-bc.y, r.x-bc.x);
      k.a = (bc.a||0) + ((a1-a0)*180/Math.PI);
    }
    if(typeof camUI==='function') camUI();
    if(typeof window.__updateCamStatus==='function') window.__updateCamStatus();
  }
  sync1(); return;
}
if(drw.cam){const k=CAM && CAM[drw.idx]; if(k){ k.x=Math.max(0,Math.min(W, r.x)); k.y=Math.max(0,Math.min(H, r.y)); if(typeof camUI==='function') camUI(); if(typeof window.__updateCamStatus==='function') window.__updateCamStatus(); } sync1(); return}
if(drw.text){drw.obj.x=Math.round(drw.ox+(r.x-drw.s.x)); drw.obj.y=Math.round(drw.oy+(r.y-drw.s.y)); sync1(); return}
if(drw.beam){drw.e=r;sync1();return}
if(drw.pole){
  const pose=rigCopy(drw.pose);
  if(!pose.poleTargets) pose.poleTargets={};
  pose.poleTargets[drw.name]={x:r.x,y:r.y};
  const ikOnP = !!(document.getElementById('boneIK') && document.getElementById('boneIK').checked)
    || !!(pose.bones && pose.bones[drw.name] && pose.bones[drw.name].ikEnabled===true);
  if(ikOnP && typeof window.__solveBoneIK==='function' && pose.j && pose.j[drw.name]){
    const endJ=pose.j[drw.name];
    window.__solveBoneIK(pose, drw.name, {x:endJ.x,y:endJ.y}, {});
  }
  setRigPose(cur.f,cur.l,pose); LM[cur.l].rig=rigCopy(pose); sync1(); return;
}
if(drw.rig){const pose=rigCopy(drw.pose); const _before=pose.j&&pose.j[drw.name]?{x:pose.j[drw.name].x,y:pose.j[drw.name].y}:null;
  const isCustom = !!(pose.bones && pose.bones[drw.name]);
  const ikOn = !!(document.getElementById('boneIK') && document.getElementById('boneIK').checked)
    || !!(isCustom && pose.bones[drw.name].ikEnabled===true);
  const ikSolve = !!(ikOn && typeof window.__solveBoneIK==='function' && (isCustom || (pose.bones && Object.values(pose.bones).some(b=>b&&b.parent===drw.name))));
  if(ikSolve){
    // IK mode: stored IK constraint or global IK toggle; respects root/lock/stiffness/pole via AvaRigIK.
    window.__solveBoneIK(pose, drw.name, r, {});
  } else {
    moveRigJoint(pose, drw.name, r);
  }
  // FK: propagate delta to custom bone children (only when not using IK solve)
  if(!ikSolve && _before && pose.j && pose.j[drw.name] && pose.bones){
    const dx=pose.j[drw.name].x-_before.x, dy=pose.j[drw.name].y-_before.y;
    if((dx||dy)){
      const kids=(name)=>Object.keys(pose.bones||{}).filter(k=>pose.bones[k]&&pose.bones[k].parent===name);
      const walk=(name)=>{ for(const k of kids(name)){ if(pose.j[k]){ pose.j[k].x+=dx; pose.j[k].y+=dy; walk(k); } } };
      walk(drw.name);
    }
  }
  if(window.__upgradePinsApply)window.__upgradePinsApply(pose);setRigPose(cur.f,cur.l,pose); LM[cur.l].rig=rigCopy(pose); sync1(); return}
if(drw.rigmv){const pose=rigCopy(drw.pose); const dx=r.x-drw.s.x,dy=r.y-drw.s.y; for(const k in pose.j){pose.j[k].x+=dx;pose.j[k].y+=dy;} if(window.__upgradePinsApply)window.__upgradePinsApply(pose);setRigPose(cur.f,cur.l,pose); LM[cur.l].rig=rigCopy(pose); sync1(); return}
if(drw.rigxf){const pose=rigCopy(drw.pose); const q=pivot; const a=drw.s; if(drw.k=='rot'){const ang=Math.atan2(r.y-q.y,r.x-q.x)-Math.atan2(a.y-q.y,a.x-q.x); for(const k in pose.j){const dx=pose.j[k].x-q.x,dy=pose.j[k].y-q.y; pose.j[k].x=q.x+dx*Math.cos(ang)-dy*Math.sin(ang); pose.j[k].y=q.y+dx*Math.sin(ang)+dy*Math.cos(ang);} } else {const sc=Math.max(.2,Math.hypot(r.x-q.x,r.y-q.y)/Math.max(10,Math.hypot(a.x-q.x,a.y-q.y))); for(const k in pose.j){pose.j[k].x=q.x+(pose.j[k].x-q.x)*sc; pose.j[k].y=q.y+(pose.j[k].y-q.y)*sc;} } if(window.__upgradePinsApply)window.__upgradePinsApply(pose);setRigPose(cur.f,cur.l,pose); LM[cur.l].rig=rigCopy(pose); sync1(); return}
if(drw.lasso){drw.pts.push(r);render(1);cx.save();cx.strokeStyle=tool=='crop'?'#2fd1c5':'#ff3b6b';cx.lineWidth=2;cx.setLineDash([6,5]);cx.beginPath();drw.pts.forEach((q,i)=>i?cx.lineTo(q.x,q.y):cx.moveTo(q.x,q.y));cx.closePath();cx.stroke();cx.restore();return}
if(drw.xf){const a=drw.s;let D;if(drw.k!='move'&&!drw.moved){if(Math.hypot(r.x-a.x,r.y-a.y)<5)return;drw.moved=1}if(drw.k=='move'){let dx=r.x-a.x,dy=r.y-a.y;const objEl=$('snapObj');if(objEl&&objEl.checked&&drw.smartBase&&window.__smartGuideSnap){const res=window.__smartGuideSnap(drw.smartBase,dx,dy,{targets:drw.smartTargets,measureBoxes:drw.smartBoxes,threshold:6});dx=res.dx;dy=res.dy;window.__smartGuideState=res;}else{window.__smartGuideState=null;}D=[1,0,0,1,dx,dy];}else{const q=pivot;if(drw.k=='rot')D=about(q,rotM(Math.atan2(r.y-q.y,r.x-q.x)-Math.atan2(a.y-q.y,a.x-q.x)));else{const k=Math.max(.05,Math.hypot(r.x-q.x,r.y-q.y)/Math.max(10,Math.hypot(a.x-q.x,a.y-q.y)));D=about(q,[k,0,0,k,0,0])}}const M=mul(D,drw.o);if(drw.autoKey){drw.changed=true;window.__setLayerMatrixKey(cur.f,cur.l,M)}else setM(frames[cur.f].c[cur.l],M);sync1();return}
if(drw.stamp){restoreCtx(x,drw.snap);stampAt(x,r);sync1();return}
if(drw.mv){const a=drw.s,d=Math.hypot(r.x-a.x,r.y-a.y);if(drw.k!='move'&&!drw.moved){if(d<5)return;drw.moved=1}let mdx=r.x-a.x,mdy=r.y-a.y;if(drw.k=='move'){const objEl=$('snapObj');if(objEl&&objEl.checked&&drw.smartBase&&window.__smartGuideSnap){const res=window.__smartGuideSnap(drw.smartBase,mdx,mdy,{targets:drw.smartTargets,measureBoxes:drw.smartBoxes,threshold:6});mdx=res.dx;mdy=res.dy;window.__smartGuideState=res;}else{window.__smartGuideState=null;}}x.clearRect(0,0,W,H);x.save();if(drw.k=='move')x.translate(mdx,mdy);else{const q=pivot;x.translate(q.x,q.y);if(drw.k=='rot')x.rotate(Math.atan2(r.y-q.y,r.x-q.x)-Math.atan2(a.y-q.y,a.x-q.x));else{const k=Math.max(.05,Math.hypot(r.x-q.x,r.y-q.y)/Math.max(10,Math.hypot(a.x-q.x,a.y-q.y)));x.scale(k,k)}x.translate(-q.x,-q.y)}x.drawImage(drw.cp,0,0);x.restore();sync1();return}
if(drw.snap){restoreCtx(x,drw.snap);setup(x);x.lineWidth=size;x.beginPath();const a=drw.s,b=r;
if(tool=='line'){x.moveTo(a.x,a.y);x.lineTo(b.x,b.y)}else if(tool=='rect')x.rect(a.x,a.y,b.x-a.x,b.y-a.y);else x.ellipse((a.x+b.x)/2,(a.y+b.y)/2,Math.abs(b.x-a.x)/2,Math.abs(b.y-a.y)/2,0,0,7);x.stroke();x.globalCompositeOperation='source-over';sync1();return}
const ropeR=Math.max(0,(+smooth||0)*28);
let q;
if(ropeR>0){
  const dxr=r.x-drw.sp.x, dyr=r.y-drw.sp.y, drr=Math.hypot(dxr,dyr)||0;
  if(drr>ropeR){ q={x:drw.sp.x + (dxr/drr)*(drr-ropeR), y:drw.sp.y + (dyr/drr)*(drr-ropeR), p:r.p}; }
  else { q={x:drw.sp.x, y:drw.sp.y, p:r.p}; }
}else{
  q={x:r.x,y:r.y,p:r.p};
}
drw.sp=q;
if(ropeR>0 && Math.abs(q.x-drw.l.x)<0.01 && Math.abs(q.y-drw.l.y)<0.01){
  render(1); drawLazyGuide(r,q,ropeR); return;
}
if(tool==='eraser' && drw.erasePath) drw.erasePath.push(q);
drw.dist=(drw.dist||0)+Math.hypot(q.x-drw.l.x,q.y-drw.l.y);
const mid={x:(drw.l.x+q.x)/2,y:(drw.l.y+q.y)/2};setup(x);const _bd=brushDyn(drw,q);x.lineWidth=_bd.w; if(tool!=='eraser'){x.globalAlpha=_bd.a;} x.beginPath();x.moveTo(drw.m.x,drw.m.y);x.quadraticCurveTo(drw.l.x,drw.l.y,mid.x,mid.y);x.stroke();x.globalCompositeOperation='source-over';x.globalAlpha=1;drw.l=q;drw.m=mid;
if(ropeR>0){ render(1); drawLazyGuide(r,q,ropeR); } else { sync1(); }}
cv.onpointerup=cv.onpointercancel=()=>{pan=null;cancelSync1();window.__smartGuideState=null;if(drw&&drw.boneWgt){drw=null;return;}if(drw&&drw.warpPt){if(typeof save==='function') save(); drw=null; if(window.__warpRefresh) window.__warpRefresh(); return;}if(window.__tweenPathPointerUp && window.__tweenPathPointerUp())return;if(window.__gapSmearUp&&window.__gapSmearUp())return;if(window.__upgradeVecUp&&window.__upgradeVecUp())return;if(!drw)return;if(window.__procBlock&&window.__procBlock()){drw=null;return}if(drw.text){drw=null;save();thumb(cur.f);render();if(window.__editMultiFramesApply)window.__editMultiFramesApply();return}if(drw.camBox){const tlBefore=drw.tlBefore; drw=null; if(typeof SC!=='undefined'&&SC&&SC[si]){ SC[si].cam=CAM; SC[si].cameraTimeline=CAM; } if(window.__commitTimelineScene) window.__commitTimelineScene(); const tlAfter = (window.__captureTimeline ? window.__captureTimeline() : null); if(window.__pushTimelineHistory && tlBefore && tlAfter) window.__pushTimelineHistory(tlBefore, tlAfter, 'Adjust camera box'); if(typeof camUI==='function') camUI(); if(typeof window.__updateCamStatus==='function') window.__updateCamStatus(); buildTL(); render(); save(); return}
if(drw.cam){const tlBefore=drw.tlBefore; drw=null; if(window.__commitTimelineScene) window.__commitTimelineScene(); const tlAfter = (window.__captureTimeline ? window.__captureTimeline() : null); if(window.__pushTimelineHistory && tlBefore && tlAfter) window.__pushTimelineHistory(tlBefore, tlAfter, 'Move camera key'); if(typeof camUI==='function') camUI(); if(typeof window.__updateCamStatus==='function') window.__updateCamStatus(); buildTL(); render(); save(); return}if(drw.rig||drw.rigmv||drw.rigxf||drw.pole){try{ if(drw.pose && typeof getEditPose==='function'){ window.__lastRigPoseBefore = (typeof rigCopy==='function'?rigCopy(drw.pose):JSON.parse(JSON.stringify(drw.pose))); window.__lastRigPoseAfter = (typeof rigCopy==='function'?rigCopy(getEditPose()):JSON.parse(JSON.stringify(getEditPose()))); } }catch(_){ } drw=null;buildTL();render();save();if(window.__editMultiFramesApply)window.__editMultiFramesApply();return}if(drw.lasso){const P=drw.pts;drw=null;if(P.length>1){let Q=P;if(P.length<=5){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;P.forEach(q=>{x0=Math.min(x0,q.x);y0=Math.min(y0,q.y);x1=Math.max(x1,q.x);y1=Math.max(y1,q.y)});Q=[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1},{x:x0,y:y0}]}cutLasso(Q)}else render();if(window.__editMultiFramesApply)window.__editMultiFramesApply();return}if(drw.beam){const start=drw.s,raw=drw.e||drw.s;const dlen=Math.hypot(raw.x-start.x,raw.y-start.y); if(dlen>2){const ang=Math.atan2(raw.y-start.y,raw.x-start.x);const blen=Math.max(10,+($('bl').value)||Math.round(dlen));const end={x:start.x+Math.cos(ang)*blen,y:start.y+Math.sin(ang)*blen}; if(!SC[si].flashes)SC[si].flashes=[]; SC[si].flashes.push({f:cur.f,c:($('glowC')&&$('glowC').value)||'#7df9ff',t:0,beam:{start,end,ang,len:blen,steps:Math.max(2,Math.round(blen/3))}}); FLASHES=SC[si].flashes;} drw=null;render();save();return}if(drw.k&&drw.k!='move'&&!drw.moved){pivot={x:drw.s.x,y:drw.s.y};if(!drw.autoKey)hist.pop();drw=null;render();return}
if(drw.xf&&drw.autoKey&&drw.changed){const after=window.__captureTimeline();if(window.__commitTimelineScene)window.__commitTimelineScene();window.__pushTimelineHistory(drw.tlBefore,after,'Transform '+drw.k);drw.changed=false}
if(tool==='eraser' && drw.eraseMode==='lines' && drw.eraseSnap && drw.erasePath && drw.erasePath.length>1){
  const x=lc(); restoreCtx(x,drw.eraseSnap);
  for(let i=1;i<drw.erasePath.length;i++) eraseLineCleanup(x, drw.erasePath[i-1], drw.erasePath[i], Math.max(2,size*0.75));
}
drw=null;LM[cur.l].s?buildTL():thumb(cur.f);render();save();if(window.__editMultiFramesApply)window.__editMultiFramesApply()};
let raf=0;function sync1(noOnion=1){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;render(noOnion)})}
function cancelSync1(){if(raf){cancelAnimationFrame(raf);raf=0}}
let curvePts=null;
function drawCurvePreview(p){
  if(!curvePts||!curvePts.p1) return;
  if(curvePts.f!==cur.f || curvePts.l!==cur.l){ curvePts=null; render(); return; }
  render(1);
  const a=curvePts.p1, b=curvePts.p2, c=p||curvePts.p2||curvePts.p1;
  cx.save();
  cx.strokeStyle=color; cx.lineWidth=size; cx.lineCap='round'; cx.lineJoin='round';
  cx.globalAlpha=0.95;
  if(!b){
    cx.beginPath(); cx.moveTo(a.x,a.y); cx.lineTo(c.x,c.y); cx.stroke();
  } else {
    cx.beginPath(); cx.moveTo(a.x,a.y); cx.quadraticCurveTo(c.x,c.y,b.x,b.y); cx.stroke();
  }
  cx.setLineDash([4,4]); cx.lineWidth=1; cx.strokeStyle='rgba(62,159,232,.6)';
  if(b){ cx.beginPath(); cx.moveTo(a.x,a.y); cx.lineTo(c.x,c.y); cx.lineTo(b.x,b.y); cx.stroke(); }
  cx.setLineDash([]);
  [a,b,c].filter(Boolean).forEach((pt,i)=>{ cx.fillStyle=i===2?'#3e9fe8':(i===1?'#ffd166':'#ffd166'); cx.beginPath(); cx.arc(pt.x,pt.y,4,0,Math.PI*2); cx.fill(); cx.strokeStyle='#16202b'; cx.lineWidth=1; cx.stroke(); });
  cx.restore();
}
function commitCurve(p){
  if(!curvePts||!curvePts.p1||!curvePts.p2) return;
  if(window.__procBlock&&window.__procBlock()){ curvePts=null; render(); return; }
  if(curvePts.f!==cur.f || curvePts.l!==cur.l || pre()||!LM[cur.l]||(window.__isLayerLocked?window.__isLayerLocked(cur.l):LM[cur.l].lock)||LM[cur.l].guide||isRig(cur.l)){ curvePts=null; render(); return; }
  pushH(); const x=lc(); setup(x); x.lineWidth=size; x.beginPath(); x.moveTo(curvePts.p1.x,curvePts.p1.y); x.quadraticCurveTo(p.x,p.y,curvePts.p2.x,curvePts.p2.y); x.stroke(); x.globalCompositeOperation='source-over'; x.globalAlpha=1;
  curvePts=null; sync1(); thumb(cur.f); save();
}
window.addEventListener('keydown',e=>{ if(e.key==='Escape' && curvePts){ curvePts=null; try{render();}catch(_){} flash('Curve cancelled'); } });
window.__cancelCurve=()=>{ if(curvePts){ curvePts=null; try{render();}catch(_){} } };

function drawLazyGuide(cursor, tip, radius){
  if(!cursor||!tip) return;
  cx.save();
  cx.strokeStyle='rgba(62,159,232,.45)';
  cx.lineWidth=1;
  cx.setLineDash([4,4]);
  cx.beginPath(); cx.moveTo(cursor.x,cursor.y); cx.lineTo(tip.x,tip.y); cx.stroke();
  cx.setLineDash([]);
  cx.strokeStyle='rgba(62,159,232,.22)';
  cx.beginPath(); cx.arc(tip.x,tip.y,Math.max(2,radius),0,Math.PI*2); cx.stroke();
  cx.fillStyle='rgba(62,159,232,.9)';
  cx.beginPath(); cx.arc(tip.x,tip.y,2.2,0,Math.PI*2); cx.fill();
  cx.restore();
}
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
  if(window.__procBlock&&window.__procBlock()) return;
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
function fill(sx,sy){if(window.__procBlock&&window.__procBlock())return;if(sx<0||sy<0||sx>=W||sy>=H)return;const S=mk(),s=S.getContext('2d');s.fillStyle=bg;s.fillRect(0,0,W,H);compose(frames[cur.f],s);const d=s.getImageData(0,0,W,H).data,o=(sy*W+sx)*4,r=d[o],g=d[o+1],b=d[o+2];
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

(function(){
  function showBrushCursor(){ const bc=document.getElementById('brushCursor'); if(!bc||typeof cv==='undefined') return false; const ok=!window.busy && !window.playing && (typeof tool!=='undefined' && (tool==='brush'||tool==='eraser'||tool==='spray'||tool==='line'||tool==='rect'||tool==='circle'||tool==='curve'||tool==='eyedrop')); if(!ok){ bc.style.display='none'; return false; } if(tool==='eyedrop'){ bc.style.display='none'; return false; } return true; }
  function moveBrushCursor(e){
    const bc=document.getElementById('brushCursor'); if(!bc||typeof cv==='undefined') return;
    if(!showBrushCursor()) return;
    const r=cv.getBoundingClientRect(); const d=Math.max(2,(+(typeof size!=='undefined'?size:6)||1)*(r.width/Math.max(1,(typeof W!=='undefined'?W:1)))); bc.style.width=d+'px'; bc.style.height=d+'px'; bc.style.left=(e.clientX-r.left)+'px'; bc.style.top=(e.clientY-r.top)+'px'; bc.style.display='block';
  }
  if(typeof cv!=='undefined' && cv){
    cv.addEventListener('pointermove', moveBrushCursor);
    cv.addEventListener('pointerenter', moveBrushCursor);
    cv.addEventListener('pointerleave', ()=>{ const bc=document.getElementById('brushCursor'); if(bc) bc.style.display='none'; });
  }
  window.__updateBrushCursor = function(){ const bc=document.getElementById('brushCursor'); if(!bc) return; if(!showBrushCursor()) return; const r=cv.getBoundingClientRect(); const d=Math.max(2,(+(typeof size!=='undefined'?size:6)||1)*(r.width/Math.max(1,(typeof W!=='undefined'?W:1)))); bc.style.width=d+'px'; bc.style.height=d+'px'; };
})();



// Queue 22: bone delete / selection helpers
(function(){
  function isCustomBone(name, pose){ return !!(name && pose && pose.bones && pose.bones[name]); }
  document.addEventListener('DOMContentLoaded', function(){
    const sel=document.getElementById('boneTool');
    if(sel && !sel.dataset.bound){ sel.dataset.bound='1'; sel.addEventListener('change', function(){ window.__boneTool = sel.value || 'none'; }); }
  });
  function refreshBoneUI(){
    const name = window.__selBoneJoint;
    const el = document.getElementById('boneSelName');
    const minEl=document.getElementById('boneMinRot');
    const maxEl=document.getElementById('boneMaxRot');
    const parEl=document.getElementById('boneParent');
    if(el) el.textContent = 'Bone: ' + (name||'none');
    try{
      const pose = (typeof isRig==='function' && isRig(cur.l) && typeof getEditPose==='function') ? getEditPose() : null;
      const b = pose && pose.bones && name ? pose.bones[name] : null;
      if(minEl) minEl.value = b && Number.isFinite(+b.minRot) ? +b.minRot : -180;
      if(maxEl) maxEl.value = b && Number.isFinite(+b.maxRot) ? +b.maxRot : 180;
      const radEl=document.getElementById('boneRadius'); if(radEl) radEl.value = b && Number.isFinite(+b.radius) ? +b.radius : 60;
      if(parEl && pose && pose.j){
        const curParent = b ? (b.parent||'') : '';
        const names = Object.keys(pose.j).filter(k=>k!==name);
        const opts = ['<option value="">(auto)</option>'].concat(names.map(n=>'<option value="'+n+'">'+n+'</option>'));
        parEl.innerHTML = opts.join('');
        parEl.value = curParent;
      }
    }catch(_){ }
  }
  window.__refreshBoneUI = refreshBoneUI;
  // wrap selection setter by monkey-patching delete selection behavior via existing assignment points
  const _origDelete = null;
  document.addEventListener('DOMContentLoaded', function(){
    const btn=document.getElementById('boneApply');
    if(btn && !btn.dataset.bound){ btn.dataset.bound='1'; btn.addEventListener('click', function(){
      try{
        if(typeof isRig!=='function' || !isRig(cur.l)) { if(typeof flash==='function') flash('Select a rig layer'); return; }
        const pose=(typeof getEditPose==='function')?getEditPose():null; if(!pose) return;
        const name=window.__selBoneJoint; if(!name || !pose.bones || !pose.bones[name]) { if(typeof flash==='function') flash('Select a custom bone joint first'); return; }
        if(typeof pushH==='function') pushH();
        const minEl=document.getElementById('boneMinRot'); const maxEl=document.getElementById('boneMaxRot'); const parEl=document.getElementById('boneParent');
        pose.bones[name].minRot = minEl ? (+minEl.value||-180) : -180;
        pose.bones[name].maxRot = maxEl ? (+maxEl.value||180) : 180;
        const radEl=document.getElementById('boneRadius'); if(radEl) pose.bones[name].radius = Math.max(1, +radEl.value||60);
        if(parEl && parEl.value && pose.j[parEl.value] && parEl.value!==name) pose.bones[name].parent = parEl.value;
        if(typeof setRigPose==='function') setRigPose(cur.f,cur.l,pose);
        if(LM[cur.l]) LM[cur.l].rig=(typeof rigCopy==='function'?rigCopy(pose):JSON.parse(JSON.stringify(pose)));
        if(typeof save==='function') save(); if(typeof render==='function') render(); if(typeof sync1==='function') sync1();
        refreshBoneUI();
        if(typeof flash==='function') flash('Bone constraints applied: '+name);
      }catch(e){ console.error(e); }
    }); }
  });
  // Bone envelope deform: apply last rig pose delta to selected vector shapes
  window.__boneDeformSelectedVectors = function(){
    try{
      let before = window.__lastRigPoseBefore, after = window.__lastRigPoseAfter;
      // Fallback: use stored bind pose as "before" and current pose as "after"
      if((!before || !after) && typeof isRig==='function' && isRig(cur.l)){
        const bp = LM[cur.l] && LM[cur.l].bindPose;
        const curPose = (typeof getEditPose==='function') ? getEditPose() : (LM[cur.l]&&LM[cur.l].rig);
        if(bp && curPose){ before = bp; after = curPose; }
      }
      if(!before || !after || !window.__boneEnvelopeDeform){ if(typeof flash==='function') flash('Store a bind pose (or drag a rig bone) then use Deform vec'); return false; }
      const fr=frames[cur.f]; if(!fr||!fr.v) { if(typeof flash==='function') flash('No vector shapes on this frame/layer'); return false; }
      // apply to current layer shapes (or selected shapes)
      const list = fr.v[cur.l];
      if(!Array.isArray(list) || !list.length){ if(typeof flash==='function') flash('No vector shapes on current layer'); return false; }
      const P=window.__PATH||{};
      const selIdxs = (Array.isArray(P.sels)&&P.sels.length)?P.sels.filter(i=>Number.isInteger(i)&&i>=0&&i<list.length):((Number.isInteger(P.sel)&&P.sel>=0&&P.sel<list.length)?[P.sel]:null);
      const targets = selIdxs && selIdxs.length ? selIdxs : list.map((_,i)=>i);
      if(typeof pushH==='function') pushH();
      let n=0;
      for(const i of targets){ const sh=list[i]; if(!sh||!Array.isArray(sh.p)) continue; const opts = (sh.boneWeights && typeof sh.boneWeights==='object') ? {weightMaps: sh.boneWeights} : undefined; sh.p = window.__boneEnvelopeDeform(sh.p, before, after, opts); n++; }
      if(typeof save==='function') save(); if(typeof render==='function') render(); if(typeof sync1==='function') sync1();
      if(typeof flash==='function') flash('Bone envelope applied to '+n+' shape'+(n===1?'':'s'));
      return n>0;
    }catch(e){ console.error(e); if(typeof flash==='function') flash('Bone deform failed'); return false; }
  };
  document.addEventListener('DOMContentLoaded', function(){
    const btn=document.getElementById('boneDeform');
    if(btn && !btn.dataset.bound){ btn.dataset.bound='1'; btn.addEventListener('click', function(){ window.__boneDeformSelectedVectors(); }); }
  });

  // Bind pose UX (queue 22 partial): store/reset a rig bind pose for deformation workflows.
  window.__setRigBindPose = function(){
    try{
      if(typeof isRig!=='function' || !isRig(cur.l)) { if(typeof flash==='function') flash('Select a rig layer'); return false; }
      const pose = (typeof getEditPose==='function') ? getEditPose() : (LM[cur.l]&&LM[cur.l].rig);
      if(!pose) return false;
      LM[cur.l].bindPose = (typeof rigCopy==='function'?rigCopy(pose):JSON.parse(JSON.stringify(pose)));
      if(typeof save==='function') save();
      if(typeof flash==='function') flash('Bind pose stored for rig layer');
      return true;
    }catch(e){ console.error(e); return false; }
  };
  window.__resetRigBindPose = function(){
    try{
      if(typeof isRig!=='function' || !isRig(cur.l)) { if(typeof flash==='function') flash('Select a rig layer'); return false; }
      const bp = LM[cur.l] && LM[cur.l].bindPose;
      if(!bp){ if(typeof flash==='function') flash('No bind pose stored'); return false; }
      if(typeof pushH==='function') pushH();
      const pose=(typeof rigCopy==='function'?rigCopy(bp):JSON.parse(JSON.stringify(bp)));
      if(typeof setRigPose==='function') setRigPose(cur.f,cur.l,pose);
      LM[cur.l].rig=(typeof rigCopy==='function'?rigCopy(pose):JSON.parse(JSON.stringify(pose)));
      if(typeof save==='function') save(); if(typeof render==='function') render(); if(typeof sync1==='function') sync1();
      if(typeof flash==='function') flash('Rig reset to bind pose');
      return true;
    }catch(e){ console.error(e); return false; }
  };
  document.addEventListener('DOMContentLoaded', function(){
    const b=document.getElementById('boneBind');
    if(b && !b.dataset.bound){ b.dataset.bound='1'; b.addEventListener('click', function(){ window.__setRigBindPose(); }); }
    const r=document.getElementById('boneResetBind');
    if(r && !r.dataset.bound){ r.dataset.bound='1'; r.addEventListener('click', function(){ window.__resetRigBindPose(); }); }
  });

  window.__armBonePole = function(){
    try{
      const name = window.__selBoneJoint;
      if(!name){ if(typeof flash==='function') flash('Select a custom bone joint first'); return false; }
      window.__bonePoleArm = name;
      if(typeof flash==='function') flash('Click on canvas to set pole target for '+name);
      return true;
    }catch(e){ console.error(e); return false; }
  };
  window.__clearBonePole = function(){
    try{
      if(typeof isRig!=='function' || !isRig(cur.l)) { if(typeof flash==='function') flash('Select a rig layer'); return false; }
      const pose=(typeof getEditPose==='function')?getEditPose():null; if(!pose) return false;
      const name=window.__selBoneJoint; if(!name){ if(typeof flash==='function') flash('Select a custom bone joint first'); return false; }
      if(pose.poleTargets && pose.poleTargets[name]){ delete pose.poleTargets[name]; if(typeof setRigPose==='function') setRigPose(cur.f,cur.l,pose); if(LM[cur.l]) LM[cur.l].rig=(typeof rigCopy==='function'?rigCopy(pose):JSON.parse(JSON.stringify(pose))); if(typeof save==='function') save(); if(typeof render==='function') render(); }
      window.__bonePoleArm=null;
      if(typeof flash==='function') flash('Cleared pole for '+name);
      return true;
    }catch(e){ console.error(e); return false; }
  };
  function __boneWeightShapes(){
    const fr=frames[cur.f]; if(!fr||!fr.v) return [];
    const list=fr.v[cur.l]; if(!Array.isArray(list)||!list.length) return [];
    const P=window.__PATH||{};
    const selIdxs=(Array.isArray(P.sels)&&P.sels.length)?P.sels.filter(i=>Number.isInteger(i)&&i>=0&&i<list.length):((Number.isInteger(P.sel)&&P.sel>=0&&P.sel<list.length)?[P.sel]:null);
    return (selIdxs&&selIdxs.length?selIdxs:list.map((_,i)=>i)).map(i=>list[i]).filter(Boolean);
  }
  window.__autoBoneWeights = function(){
    try{
      if(typeof isRig!=='function' || !isRig(cur.l)) { /* allow using current rig pose even if not on rig layer */ }
      const rigLi = (typeof isRig==='function' && isRig(cur.l)) ? cur.l : LM.findIndex(m=>m && (m.type==='rig'||m.type==='bone'));
      if(rigLi<0){ if(typeof flash==='function') flash('No rig/bone layer found'); return false; }
      const pose = (frames[cur.f]&&frames[cur.f].rig&&frames[cur.f].rig[rigLi]) || LM[rigLi].rig;
      const bones = pose && pose.bones || {};
      const names = Object.keys(bones); if(!names.length){ if(typeof flash==='function') flash('No custom bones to weight'); return false; }
      const shapes=__boneWeightShapes(); if(!shapes.length){ if(typeof flash==='function') flash('No vector shapes on current layer'); return false; }
      if(typeof pushH==='function') pushH();
      for(const sh of shapes){ if(!sh||!Array.isArray(sh.p)) continue; sh.boneWeights = sh.boneWeights && typeof sh.boneWeights==='object' ? sh.boneWeights : {}; for(const name of names){ const meta=bones[name]||{}; const par=meta.parent; const a=pose.j&&pose.j[par], b=pose.j&&pose.j[name]; if(!a||!b) continue; const rad=Math.max(10,+meta.radius||60); const arr=new Array(sh.p.length).fill(0); for(let i=0;i<sh.p.length;i++){ const pt=sh.p[i]; if(!pt) continue; const x=+pt[0]||0,y=+pt[1]||0; const vx=b.x-a.x,vy=b.y-a.y,wx=x-a.x,wy=y-a.y; const c1=vx*wx+vy*wy; let d; if(c1<=0) d=Math.hypot(x-a.x,y-a.y); else { const c2=vx*vx+vy*vy; if(c2<=c1) d=Math.hypot(x-b.x,y-b.y); else { const t=c1/c2; d=Math.hypot(x-(a.x+vx*t), y-(a.y+vy*t)); } } arr[i]=Math.max(0, Math.min(1, 1-(d/rad))); } sh.boneWeights[name]=arr; } }
      if(typeof save==='function') save(); if(typeof render==='function') render(); if(typeof flash==='function') flash('Auto bone weights applied');
      return true;
    }catch(e){ console.error(e); return false; }
  };
  window.__normalizeBoneWeights = function(){
    try{
      const shapes=__boneWeightShapes(); if(!shapes.length){ if(typeof flash==='function') flash('No vector shapes on current layer'); return false; }
      if(typeof pushH==='function') pushH();
      for(const sh of shapes){ const bw=sh&&sh.boneWeights; if(!bw||typeof bw!=='object') continue; const names=Object.keys(bw); const n=(sh.p||[]).length; for(let i=0;i<n;i++){ let sum=0; for(const name of names){ sum += Math.max(0,+((bw[name]||[])[i])||0); } if(sum>0){ for(const name of names){ if(Array.isArray(bw[name])) bw[name][i]=(+bw[name][i]||0)/sum; } } } }
      if(typeof save==='function') save(); if(typeof flash==='function') flash('Bone weights normalized');
      return true;
    }catch(e){ console.error(e); return false; }
  };
  window.__clearBoneWeights = function(){
    try{
      const shapes=__boneWeightShapes(); if(!shapes.length){ if(typeof flash==='function') flash('No vector shapes on current layer'); return false; }
      if(typeof pushH==='function') pushH();
      for(const sh of shapes){ if(sh && sh.boneWeights) delete sh.boneWeights; }
      if(typeof save==='function') save(); if(typeof flash==='function') flash('Bone weights cleared');
      return true;
    }catch(e){ console.error(e); return false; }
  };
  document.addEventListener('DOMContentLoaded', function(){
    const b=document.getElementById('boneSetPole'); if(b && !b.dataset.bound){ b.dataset.bound='1'; b.addEventListener('click', function(){ window.__armBonePole(); }); }
    const c=document.getElementById('boneClearPole'); if(c && !c.dataset.bound){ c.dataset.bound='1'; c.addEventListener('click', function(){ window.__clearBonePole(); }); }
    const a=document.getElementById('boneAutoWgt'); if(a && !a.dataset.bound){ a.dataset.bound='1'; a.addEventListener('click', function(){ window.__autoBoneWeights(); }); }
    const n=document.getElementById('boneNormWgt'); if(n && !n.dataset.bound){ n.dataset.bound='1'; n.addEventListener('click', function(){ window.__normalizeBoneWeights(); }); }
    const cw=document.getElementById('boneClearWgt'); if(cw && !cw.dataset.bound){ cw.dataset.bound='1'; cw.addEventListener('click', function(){ window.__clearBoneWeights(); }); }
  });

  window.__addBoneLayer = function(){
    try{
      if(window.__procBlock&&window.__procBlock()) return false;
      const pose = (typeof defRig==='function') ? defRig(1) : {j:{hip:{x:W/2,y:H/2+20},neck:{x:W/2,y:H/2-60}},bones:{}};
      pose.bones = pose.bones || {};
      const n = (LM.filter(m=>m && ((m.type==='rig'||m.type==='bone') || m.type==='bone')).length + 1);
      const L = {n:'Bone Rig '+n, v:1,o:1,type:'bone',rig:(typeof rigCopy==='function'?rigCopy(pose):JSON.parse(JSON.stringify(pose))), glow:0, glowC:'#ffb347', boneLayer:true};
      const at = Math.min(LM.length, (cur&&Number.isInteger(cur.l)?cur.l+1:LM.length));
      if(window.__timelineLayerRemap) window.__timelineLayerRemap(at,1);
      LM.splice(at,0,L);
      frames.forEach(f=>{ f.c.splice(at,0,mk()); if(!f.rig) f.rig={}; const nr={}; for(const k in f.rig){ const ki=+k; nr[ki>=at?ki+1:ki]=f.rig[k]; } f.rig=nr; f.rig[at]=(typeof rigCopy==='function'?rigCopy(pose):JSON.parse(JSON.stringify(pose))); if(!f.v) f.v={}; });
      cur.l = at; hist=[]; if(typeof sync==='function') sync(); if(typeof save==='function') save();
      tool='bone'; if(typeof selectTool==='function') selectTool('bone'); const bt=document.getElementById('boneTool'); if(bt){ bt.value='add'; window.__boneTool='add'; }
      if(typeof flash==='function') flash('Added Bone Rig layer');
      return true;
    }catch(e){ console.error(e); if(typeof flash==='function') flash('Could not add bone layer'); return false; }
  };
  document.addEventListener('DOMContentLoaded', function(){
    const b=document.getElementById('boneAddLayer');
    if(b && !b.dataset.bound){ b.dataset.bound='1'; b.addEventListener('click', function(){ window.__addBoneLayer(); }); }
  });

  window.__deleteSelectedBone = function(){
    try{
      if(typeof isRig!=='function' || !isRig(cur.l)) { if(typeof flash==='function') flash('Select a rig layer'); return false; }
      const pose = (typeof getEditPose==='function') ? getEditPose() : (LM[cur.l]&&LM[cur.l].rig);
      if(!pose) return false;
      const name = window.__selBoneJoint;
      if(!name || !isCustomBone(name, pose)) { if(typeof flash==='function') flash('Select a custom bone joint first'); return false; }
      if(typeof pushH==='function') pushH();
      // remove children recursively (+ pole targets, bind pose, weight maps)
      const RE = window.AvaRigEditor;
      let toDel;
      if(RE && typeof RE.deleteBoneSubtree==='function'){
        const del = RE.deleteBoneSubtree(pose, name);
        toDel = new Set(del.removed || [name]);
        if(LM[cur.l] && LM[cur.l].bindPose) RE.deleteBoneSubtree(LM[cur.l].bindPose, name);
        try{ if(Array.isArray(frames)) frames.forEach(f=>{ if(f&&f.v&&typeof f.v==='object') Object.keys(f.v).forEach(k=>{ if(Array.isArray(f.v[k])) RE.deleteBoneWeightsFromShapes(f.v[k], Array.from(toDel)); }); }); }catch(_){ }
      } else {
        const bones = pose.bones || {};
        toDel = new Set([name]);
        let changed=true;
        while(changed){ changed=false; for(const k of Object.keys(bones)){ if(!toDel.has(k) && bones[k] && toDel.has(bones[k].parent)){ toDel.add(k); changed=true; } } }
        for(const k of toDel){ delete (pose.j||{})[k]; delete bones[k]; if(pose.poleTargets) delete pose.poleTargets[k]; }
        pose.bones = bones;
      }
      if(typeof setRigPose==='function') setRigPose(cur.f, cur.l, pose);
      if(LM[cur.l]) LM[cur.l].rig = (typeof rigCopy==='function'?rigCopy(pose):JSON.parse(JSON.stringify(pose)));
      window.__selBoneJoint = null; if(window.__refreshBoneUI) window.__refreshBoneUI();
      if(typeof save==='function') save(); if(typeof render==='function') render(); if(typeof sync1==='function') sync1();
      if(typeof flash==='function') flash('Deleted bone'+(toDel.size>1?'s':'')+': '+Array.from(toDel).join(', '));
      return true;
    }catch(e){ console.error(e); return false; }
  };
  document.addEventListener('DOMContentLoaded', function(){
    const btn=document.getElementById('boneDel');
    if(btn && !btn.dataset.bound){ btn.dataset.bound='1'; btn.addEventListener('click', function(){ window.__deleteSelectedBone(); }); }
  });
})();
