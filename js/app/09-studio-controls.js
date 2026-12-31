/* Studio controls: joint pins, timing, squash, camera and audio upgrades. */
const UP=window.__UP={follow:false,shake:false,collide:false,target:null,socket:'hip',on2:false,syms:[],spring:false,springStiff:0.18,springDamp:0.72};

function solvePinnedChains(pose){
  if(!pose||!pose.pins)return pose;
  const pins=pose.pins,j=pose.j;
  const chains=[['lHa','lSh','lEl'],['rHa','rSh','rEl'],['lFo','hip','lKn'],['rFo','hip','rKn']];
  for(const [end,root,mid] of chains){
    if(!pins[end]||!j[end])continue;
    const p=pins[end];j[end].x=p.x;j[end].y=p.y;
    const r=j[root],m=j[mid],e=j[end];if(!r||!m||!e)continue;
    const L1=Math.hypot(m.x-r.x,m.y-r.y)||1,L2=Math.hypot(e.x-m.x,e.y-m.y)||1;
    let dx=e.x-r.x,dy=e.y-r.y,dist=Math.hypot(dx,dy);const max=L1+L2-.001;
    if(dist>max){dx=dx/dist*max;dy=dy/dist*max;dist=max}
    if(dist<.001){dx=.001;dist=.001}
    const base=Math.atan2(dy,dx),cosA=Math.max(-1,Math.min(1,(L1*L1+dist*dist-L2*L2)/(2*L1*dist)));
    const a1=base-Math.acos(cosA),a2=base+Math.acos(cosA);
    const p1={x:r.x+Math.cos(a1)*L1,y:r.y+Math.sin(a1)*L1},p2={x:r.x+Math.cos(a2)*L1,y:r.y+Math.sin(a2)*L1};
    const d1=Math.hypot(p1.x-m.x,p1.y-m.y),d2=Math.hypot(p2.x-m.x,p2.y-m.y);
    let pick=d1<=d2?p1:p2;
    if(end==='lFo'||end==='rFo'){if(Math.abs(d1-d2)<L1*.5)pick=(p1.y>=p2.y)?p1:p2}
    m.x=pick.x;m.y=pick.y;e.x=r.x+dx;e.y=r.y+dy;
  }
  return pose;
}
function applyPins(pose){
  if(!pose||!pose.pins)return pose;
  for(const k in pose.pins){const j=pose.j[k],p=pose.pins[k];if(j&&p){j.x=p.x;j.y=p.y}}
  return solvePinnedChains(pose);
}
const baseMoveRigJoint=moveRigJoint;
moveRigJoint=(pose,name,to)=>{baseMoveRigJoint(pose,name,to);return applyPins(pose)};
function pinAt(p){
  if(busy||playing||!isRig(cur.l))return false;
  if(window.__procBlock&&window.__procBlock())return false;
  const pose=getEditPose(),k=rigHit(pose,p);if(!k)return false;
  const pins=pose.pins||(pose.pins={}),on=!pins[k];
  if(on)pins[k]={x:pose.j[k].x,y:pose.j[k].y};else delete pins[k];
  commitRigPose(pose);flash((on?'Pinned ':'Unpinned ')+k);render();return true;
}
function drawPins(c,pose){
  if(!pose||!pose.pins)return;c.save();c.strokeStyle='#ffd166';c.fillStyle='#16202b';c.lineWidth=2;
  for(const k in pose.pins){const p=pose.pins[k];c.beginPath();c.arc(p.x,p.y,9,0,7);c.fill();c.stroke()}
  c.restore();
}
window.__upgradePinAt=pinAt;window.__upgradePinDraw=drawPins;window.__upgradePinsApply=applyPins;
$('cv').ondblclick=e=>{const r=$('cv').getBoundingClientRect();pinAt({x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height})};

function forRange(fn){if(window.__procBlock&&window.__procBlock())return;if(pre())return; const a=LO(),b=HI();for(let i=a;i<=b;i++)fn(frames[i],i);hist=[];sync()}
function remapHold(mode,i){
  const a=LO(),t=(i-a)/Math.max(1,HI()-a);
  if(mode==='slow')return 1+Math.round(3*Math.sin(Math.PI*t));
  if(mode==='fast')return 4-Math.round(3*Math.sin(Math.PI*t));
  if(mode==='hit')return (t>.42&&t<.72)?5:1;
  return Math.max(1,Math.min(12,+$('rh').value||1));
}
$('on2').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;forRange(f=>f.h=2);flash('On-twos: holds set to 2')};
$('normT').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;forRange(f=>f.h=1);flash('Normal timing restored')};
$('slowB').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;forRange((f,i)=>f.h=remapHold('slow',i));flash('Slow-motion burst applied')};
$('remapGo').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const m=$('remapMode').value;forRange((f,i)=>f.h=remapHold(m,i));flash('Timing remap: '+m)};
$('on2All').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.checked=!!UP.on2;return} UP.on2=e.target.checked;if(UP.on2)frames.forEach(f=>f.h=2);hist=[];sync();flash(UP.on2?'Global on-twos on':'Global on-twos off')};

function stretchRig(v,label){
  if(!isRig(cur.l))return flash('Select a Rig layer first');
  if(window.__procBlock&&window.__procBlock())return;
  const p=getEditPose();p.stretch=v;commitRigPose(p);flash(label);
}
$('rigSq').onclick=()=>stretchRig(.72,'Squash applied');
$('rigSt').onclick=()=>stretchRig(1.3,'Stretch applied');
$('rigScR').onclick=()=>stretchRig(1,'Stretch reset');

function upgradeCamTargetPos(i){
  const t=window.__upgradeTargetPos?window.__upgradeTargetPos(UP.target,UP.socket,i):null;
  if(t)return t;
  const li=isRig(cur.l)?cur.l:LM.findIndex(m=>(m.type==='rig'||m.type==='bone')&&m.v);
  if(li>=0){const pose=rigPoseFor(i,li)||LM[li].rig;if(pose&&pose.j&&pose.j.hip)return {x:pose.j.hip.x,y:pose.j.hip.y};}
  return null;
}
function upgradeCamSpringAt(i,cams){
  const n=Math.max(0,Math.floor(+i||0));
  const k=Math.max(.02,Math.min(1,+(UP.springStiff==null?.18:UP.springStiff)||.18));
  const damp=Math.max(.05,Math.min(.99,+(UP.springDamp==null?.72:UP.springDamp)||.72));
  const t0=upgradeCamTargetPos(0);if(!t0)return null;
  const camBaseAt=(f)=>{
    try{
      const b=camAt(f,cams||CAM,true)||{};
      const z=(b.z!=null&&Number.isFinite(+b.z))?+b.z:1;
      const a=(b.a!=null&&Number.isFinite(+b.a))?+b.a:0;
      return {z,a};
    }catch(_){ return {z:1,a:0}; }
  };
  const b0=camBaseAt(0);
  let x=t0.x,y=t0.y,z=b0.z,a=b0.a,vx=0,vy=0,vz=0,va=0;
  const springTo=(tx,ty,tz,ta)=>{
    vx=(vx+(tx-x)*k)*damp;vy=(vy+(ty-y)*k)*damp;
    vz=(vz+(tz-z)*k)*damp;va=(va+(ta-a)*k)*damp;
    x+=vx;y+=vy;z+=vz;a+=va;
  };
  for(let f=1;f<=n;f++){
    const tg=upgradeCamTargetPos(f)||{x,y};
    const cb=camBaseAt(f);
    springTo(tg.x,tg.y,cb.z,cb.a);
  }
  if((+i||0)>n){
    const tg=upgradeCamTargetPos(i)||{x,y};
    const cb=camBaseAt(i);
    springTo(tg.x,tg.y,cb.z,cb.a);
  }
  return {x,y,z,a};
}
function upgradeCam(i,cams){
  if(!UP.follow&&!UP.shake&&!UP.collide)return null;
  const base=camAt(i,cams,true)||{x:W/2,y:H/2,z:1,a:0},out={x:base.x,y:base.y,z:base.z,a:base.a||0};
  if(UP.follow){
    if(UP.spring){
      const s=upgradeCamSpringAt(i,cams);
      if(s){out.x=s.x;out.y=s.y;if(s.z!=null&&Number.isFinite(+s.z))out.z=Math.max(.05,Math.min(12,+s.z));if(s.a!=null&&Number.isFinite(+s.a))out.a=+s.a;}
    }else{
      const t=upgradeCamTargetPos(i);
      if(t){out.x=t.x;out.y=t.y;}
    }
  }
  const decayed=(mag,fi)=>{const d=Math.abs(i-fi);if(d>3)return 0;return mag*Math.pow(.55,d)};
  if(UP.shake){
    const list=(SC[si]&&SC[si].flashes&&SC[si].flashes.length)?SC[si].flashes:(FLASHES||[]);
    let best=0,src=0;for(const fl of list){const m=decayed(Math.max(6,Math.min(W,H)*.012),fl.f);if(m>best){best=m;src=fl.f}}
    if(best>0){const n=i-src;out.x+=(n%2?best:-best);out.y+=(n%3?-best/2:best/2)}
  }
  if(UP.collide){
    let best=0,src=i;
    const i0=Math.max(0,Math.floor(i)-3), i1=Math.min(frames.length-1,Math.ceil(i)+3);
    for(let fi=i0;fi<=i1;fi++){const e=window.__upgradeImpact?window.__upgradeImpact(fi):0;const m=decayed(Math.min(48,6+e*2),fi);if(m>best){best=m;src=fi}}
    if(best>0){const n=i-src;out.x+=(n%2?best:-best);out.y+=(n%3?-best/2:best/2)}
  }
  return out;
}
window.__upgradeCam=upgradeCam;
window.__upgradeCamSpringAt=upgradeCamSpringAt;
$('camFollow').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.checked=!!UP.follow;return}UP.follow=e.target.checked;sync();flash(UP.follow?'Camera follows target':'Camera follow off')};
if($('camSpring'))$('camSpring').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.checked=!!UP.spring;return}UP.spring=e.target.checked;sync();flash(UP.spring?'Camera spring follow on':'Camera spring follow off')};
if($('camStiff'))$('camStiff').oninput=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=String(UP.springStiff);return}const v=+e.target.value;if(Number.isFinite(v))UP.springStiff=Math.max(.02,Math.min(1,v));sync();};
if($('camDamp'))$('camDamp').oninput=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=String(UP.springDamp);return}const v=+e.target.value;if(Number.isFinite(v))UP.springDamp=Math.max(.05,Math.min(.99,v));sync();};
$('shakeSync').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.checked=!!UP.shake;return}UP.shake=e.target.checked;sync();flash(UP.shake?'Shake follows flash frames':'Flash shake off')};
$('collisionShake').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.checked=!!UP.collide;return}UP.collide=e.target.checked;sync();flash(UP.collide?'Shake follows real collisions':'Collision shake off')};
$('camTarget').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=UP.target==null?'':String(UP.target);return}UP.target=e.target.value===''?null:+e.target.value;sync();flash('Camera target updated')};
$('camSocket').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=UP.socket||'hip';return}UP.socket=e.target.value||'hip';sync();flash('Camera socket: '+UP.socket)};
$('dv').oninput=()=>{if(window.__procBlock&&window.__procBlock()){const s=SC[si];$('dv').value=s&&s.dv!=null?s.dv:100;return}const raw=+$('dv').value; const v=(Number.isFinite(raw)?raw:100)/100; const muted=!!($('dm')&&$('dm').checked); if(G1)G1.gain.value=muted?0:v;else aud.volume=muted?0:v; if(SC&&SC[si]) SC[si].dv=raw; save(); if(window.__refreshAudioMixGains) window.__refreshAudioMixGains();};
$('dm') && ($('dm').onchange=()=>{if(window.__procBlock&&window.__procBlock()){const s=SC[si];$('dm').checked=!!(s&&s.dm);return}const raw=+$('dv').value; const v=(Number.isFinite(raw)?raw:100)/100; const muted=!!$('dm').checked; if(G1)G1.gain.value=muted?0:v; else aud.volume=muted?0:v; if(muted){ try{aud.pause();}catch(e){} } if(SC&&SC[si]){SC[si].dm=muted; save();} if(window.__refreshAudioMixGains) window.__refreshAudioMixGains();});
$('dp') && ($('dp').oninput=()=>{if(window.__procBlock&&window.__procBlock()){const s=SC[si];$('dp').value=s&&s.dp!=null?s.dp:0;return} const v=(+$('dp').value||0)/100; if(window.P1) window.P1.pan.value=v; if(SC&&SC[si]){SC[si].dp=+$('dp').value||0; save();} });

const wave=$('wave');
function waveFrameFromEvent(e){const r=wave.getBoundingClientRect(),t=((e.clientX-r.left)/Math.max(1,r.width))*frames.reduce((s,f)=>s+f.h,0)/(+$('fps').value||12);let acc=0;for(let i=0;i<frames.length;i++){acc+=frames[i].h/fpsValue();if(t<=acc)return {f:i,t};}return {f:frames.length-1,t}}
function auditionAt(sec,opts){
  try{
    const s=(typeof SC!=='undefined'&&SC&&SC[si])?SC[si]:null;
    if(window.__auditionTracksAt){
      window.__auditionTracksAt(sec,{scene:s,continuous:!!(opts&&opts.continuous),includeFx:true,briefMs:350});
    }
  }catch(_){ }
}
function showWaveTime(p){ const el=document.getElementById('waveTime'); if(!el) return; const fps=fpsValue(); const total=frames.reduce((s,f)=>s+f.h,0)/Math.max(1,fps); const t=(p&&Number.isFinite(p.t))?p.t:(frames.slice(0,cur.f).reduce((s,f)=>s+f.h,0)/Math.max(1,fps)); const f=(p&&Number.isFinite(p.f))?p.f:cur.f; el.textContent = `? ${t.toFixed(2)}s / ${total.toFixed(2)}s ? frame ${f+1}/${Math.max(1,frames.length)}`; }
let waveScrub=null;
let waveDragRange=null; // 'in' | 'out' | null
let waveDragHandle=null; // {k,kind}
let waveCueDrag=null; // {kind,index,mode,src,baseBeats}
let waveSel=null; // {startF,startX,moved,base}
let waveRegionDrag=null; // {a,b,startF,startX,moved,base}
function waveXForFrame(fi){
  const fps=fpsValue();
  const total=frames.reduce((s,f)=>s+f.h,0)/Math.max(1,fps);
  let t=0; for(let i=0;i<Math.min(fi,frames.length);i++) t+=frames[i].h/fps;
  const r=wave.getBoundingClientRect();
  return (t/Math.max(0.001,total))*Math.max(1,r.width);
}
function waveSecFromEvent(e){
  const fps=fpsValue();
  const total=frames.reduce((s,f)=>s+f.h,0)/Math.max(1,fps);
  const r=wave.getBoundingClientRect();
  const x=Math.max(0,Math.min(r.width, e.clientX-r.left));
  return (x/Math.max(1,r.width))*Math.max(0.001,total);
}
function waveHandlePick(e){
  const hs = window.__waveHandles || [];
  const r=wave.getBoundingClientRect();
  const x=e.clientX-r.left, y=e.clientY-r.top;
  let best=null,bd=9999;
  for(const h of hs){ const d=Math.hypot(x-h.x,y-h.y); if(d<7 && d<bd){ bd=d; best=h; } }
  return best;
}
function waveRangePick(e){
  const rf=document.getElementById('rf'), rt=document.getElementById('rt');
  const rfv=rf&&rf.value?Math.max(0,Math.round(+rf.value)-1):-1;
  const rtv=rt&&rt.value?Math.max(0,Math.round(+rt.value)-1):-1;
  const x=e.clientX-wave.getBoundingClientRect().left;
  const dIn=rfv>=0?Math.abs(x-waveXForFrame(rfv)):9999;
  const dOut=rtv>=0?Math.abs(x-waveXForFrame(rtv+1)):9999;
  if(dIn<=8 && dIn<=dOut) return 'in';
  if(dOut<=8) return 'out';
  return null;
}
function waveRangeInfo(){
  const n=(typeof frames!=='undefined'&&frames)?frames.length:0;
  if(!n) return null;
  const rf=document.getElementById('rf'), rt=document.getElementById('rt');
  if(!((rf&&rf.value)||(rt&&rt.value))) return null;
  const a=Math.min(n,Math.max(1,Math.round(+((rf&&rf.value)||1))))-1;
  const b=Math.min(n,Math.max(a+1,Math.round(+((rt&&rt.value)||n))))-1;
  return {a:Math.min(a,b),b:Math.max(a,b)};
}
window.__waveRangeInfo=waveRangeInfo;
function waveBodyPick(e){
  const rg=waveRangeInfo(); if(!rg) return null;
  const r=wave.getBoundingClientRect();
  const x=e.clientX-r.left;
  const x0=waveXForFrame(rg.a), x1=waveXForFrame(rg.b+1);
  if(x < x0 - 2 || x > x1 + 2) return null;
  return rg;
}
function waveRangeHas(){ const rf=document.getElementById('rf'), rt=document.getElementById('rt'); return !!((rf&&rf.value)||(rt&&rt.value)); }
window.__waveRangeHas=waveRangeHas;
window.__loopRegionMode=false;
window.__loopRegionPrevLp=true;
function syncLoopRegionUI(){
  const btn=document.getElementById('loopRangeBtn');
  const pb=document.getElementById('playLoopRegion');
  const on=!!window.__loopRegionMode;
  const has=waveRangeHas();
  if(btn){
    btn.classList.toggle('on',on);
    btn.setAttribute('aria-pressed',on?'true':'false');
    btn.title=on?'Loop-region mode ON: Play loops the From/To range (click to turn off)':'Enable loop-region mode for the From/To range';
  }
  if(pb){
    pb.disabled=!has;
    pb.classList.toggle('on',on);
    pb.title=has?'Play the From/To range in loop-region mode':'Set From/To range first';
  }
}
window.__syncLoopRegionUI=syncLoopRegionUI;
window.__setLoopRegionMode=function(on, silent){
  on=!!on;
  if(on && !waveRangeHas()){ if(!silent && typeof flash==='function') flash('Set From/To range first (drag waveform or use Set In/Out)'); return false; }
  const lp=document.getElementById('lp');
  if(on){
    if(!window.__loopRegionMode && lp) window.__loopRegionPrevLp=!!lp.checked;
    if(lp) lp.checked=true;
    window.__loopRegionMode=true;
  } else {
    if(window.__loopRegionMode && lp && window.__loopRegionPrevLp!=null) lp.checked=!!window.__loopRegionPrevLp;
    window.__loopRegionMode=false;
  }
  syncLoopRegionUI();
  if(!silent && typeof drawWave==='function'){ try{ drawWave(); }catch(_){} }
  return true;
};
(function(){
  const lpEl=document.getElementById('lp');
  if(lpEl && lpEl.dataset.loopRegionBound!=='1'){
    lpEl.dataset.loopRegionBound='1';
    lpEl.addEventListener('change',()=>{
      if(!lpEl.checked && window.__loopRegionMode){
        window.__loopRegionMode=false; window.__loopRegionPrevLp=false;
        syncLoopRegionUI();
        if(typeof drawWave==='function'){ try{ drawWave(); }catch(_){} }
      } else syncLoopRegionUI();
    });
  }
})();
syncLoopRegionUI();
wave.onpointerdown=e=>{
  if(playing)stop();
  try{ if(window.__auditionState&&window.__auditionState.active&&window.__stopAudition) window.__stopAudition(true); }catch(_){ }
  try{wave.setPointerCapture&&wave.setPointerCapture(e.pointerId)}catch(_){ }
  const p=waveFrameFromEvent(e);
  const hp = (!e.altKey && !e.shiftKey) ? waveHandlePick(e) : null;
  if(hp){
    if(String(hp.kind||'').indexOf('cue')===0 && window.__cueSelect) { try{ window.__cueSelect(hp.key, hp.cueId, true); }catch(_){ } }
    waveDragHandle=hp; waveScrub=true; showWaveTime(p); return;
  }
  const cbody = (!e.altKey && !e.shiftKey && window.__cueBodyPick) ? window.__cueBodyPick(e) : null;
  if(cbody){
    if(window.__cueSelect) window.__cueSelect(cbody.key, cbody.id, true);
    waveDragHandle={kind:'cueMove',key:cbody.key,cueId:cbody.id,startX:e.clientX,baseStart:cbody.cueStart};
    waveScrub=true; showWaveTime(p);
    if(typeof drawWave==='function') drawWave();
    return;
  }
  const cq = (!e.altKey && !e.shiftKey && window.__fwWaveCuePick) ? window.__fwWaveCuePick(e) : null;
  if(cq){
    waveCueDrag=cq; waveScrub=true;
    if(window.__fwWaveCueBegin) window.__fwWaveCueBegin();
    if(window.__fwWaveCueSelect) window.__fwWaveCueSelect(cq);
    showWaveTime(p);
    if(typeof drawWave==='function') drawWave();
    return;
  }
  if(e.altKey||e.shiftKey){
    waveScrub=true;go(p.f);auditionAt(p.t,{continuous:!!waveScrub});showWaveTime(p);
    if(e.altKey){ const rf=document.getElementById('rf'); if(rf){ rf.value=String(p.f+1); rf.dispatchEvent(new Event('change',{bubbles:true})); } }
    if(e.shiftKey){ const rt=document.getElementById('rt'); if(rt){ rt.value=String(p.f+1); rt.dispatchEvent(new Event('change',{bubbles:true})); } }
    if(typeof drawWave==='function') drawWave();
    return;
  }
  const pick=waveRangePick(e);
  if(pick){
    waveDragRange=pick; waveScrub=true; showWaveTime(p);
    const id=pick==='in'?'rf':'rt'; const el=document.getElementById(id);
    if(el){ el.value=String(p.f+1); el.dispatchEvent(new Event('change',{bubbles:true})); }
    if(typeof drawWave==='function') drawWave();
    return;
  }
  // queue 34 pass 2: drag inside an existing From/To region moves the whole region.
  const body=waveBodyPick(e);
  if(body){
    waveRegionDrag={a:body.a,b:body.b,startF:p.f,startX:e.clientX,moved:false,base:(window.__wsBefore?window.__wsBefore():null)};
    waveScrub=true;go(p.f);auditionAt(p.t,{continuous:!!waveScrub});showWaveTime(p);
    return;
  }
  // queue 34 pass 1: drag-select region (click still scrubs if not dragged)
  waveSel={startF:p.f,startX:e.clientX,moved:false,base:(window.__wsBefore?window.__wsBefore():null)};
  waveScrub=true;go(p.f);auditionAt(p.t,{continuous:!!waveScrub});showWaveTime(p);
};
wave.onpointermove=e=>{
  if(!waveScrub){
    try{
      let cur='crosshair';
      if(!e.altKey && !e.shiftKey && (waveHandlePick(e) || (window.__cueBodyPick && window.__cueBodyPick(e)) || (window.__fwWaveCuePick && window.__fwWaveCuePick(e)))) cur='pointer';
      else if(waveRangePick(e)) cur='ew-resize';
      else if(!e.altKey && !e.shiftKey && waveBodyPick(e)) cur='grab';
      wave.style.cursor=cur;
    }catch(_){ }
    return;
  }
  const p=waveFrameFromEvent(e);
  if(waveDragHandle){
    const sec = waveSecFromEvent(e);
    const s = (typeof SC!=='undefined'&&SC&&SC[si])?SC[si]:null;
    if(String(waveDragHandle.kind||'').indexOf('cue')===0){
      const wr=wave.getBoundingClientRect();
      if(window.__cueHandleDrag) window.__cueHandleDrag(waveDragHandle,{sec:sec,frame:p.f,x:e.clientX-wr.left,y:e.clientY-wr.top,clientX:e.clientX,clientY:e.clientY,waveWidth:wr.width});
      showWaveTime({t:sec,f:p.f});
      if(window.__syncCuePanel) try{ window.__syncCuePanel(); }catch(_){ }
      if(typeof drawWave==='function') drawWave();
      return;
    }
    if(s){
      const amix = window.AvaAudioMix ? window.AvaAudioMix.normAmix(s.amix) : (s.amix||{});
      const t = amix[waveDragHandle.k] || (amix[waveDragHandle.k] = {solo:false,fi:0,fo:0,ti:0,to:0});
      const delay = waveDragHandle.k==='d' ? (+s.d1||0) : waveDragHandle.k==='m' ? (+s.d2||0) : (+s.d3||0);
      const total = frames.reduce((sum,f)=>sum+f.h,0)/Math.max(1,fpsValue());
      const v = Math.max(0, +sec||0);
      if(waveDragHandle.kind==='ti') t.ti = Math.max(0, v - delay);
      if(waveDragHandle.kind==='to') t.to = Math.max(0, total - v);
      if(waveDragHandle.kind==='fi') t.fi = Math.max(0, v - (delay + (+t.ti||0)));
      if(waveDragHandle.kind==='fo') t.fo = Math.max(0, (total - (+t.to||0)) - v);
      s.amix = amix;
      if(window.__syncAudioMixUI) window.__syncAudioMixUI(amix);
      else if(window.__refreshAudioMixGains) window.__refreshAudioMixGains();
    }
    showWaveTime({t:sec,f:p.f}); if(typeof drawWave==='function') drawWave(); return;
  }
  if(waveCueDrag){
    if(window.__fwWaveCueDrag) window.__fwWaveCueDrag(e, waveCueDrag);
    showWaveTime(p);
    if(typeof drawWave==='function') drawWave();
    return;
  }
  if(waveDragRange){
    const id=waveDragRange==='in'?'rf':'rt'; const el=document.getElementById(id);
    if(el){ el.value=String(p.f+1); el.dispatchEvent(new Event('change',{bubbles:true})); }
    showWaveTime(p); if(typeof drawWave==='function') drawWave(); return;
  }
  if(waveRegionDrag){
    const dx=e.clientX-waveRegionDrag.startX;
    if(!waveRegionDrag.moved && Math.abs(dx)>4) waveRegionDrag.moved=true;
    if(waveRegionDrag.moved){
      const len=waveRegionDrag.b-waveRegionDrag.a;
      let a=waveRegionDrag.a + (p.f-waveRegionDrag.startF);
      let b=a+len;
      const last=frames.length-1;
      if(a<0){ a=0; b=len; }
      if(b>last){ b=last; a=Math.max(0,last-len); }
      const rf=document.getElementById('rf'), rt=document.getElementById('rt');
      if(rf && String(rf.value)!==String(a+1)){ rf.value=String(a+1); rf.dispatchEvent(new Event('change',{bubbles:true})); }
      if(rt && String(rt.value)!==String(b+1)){ rt.value=String(b+1); rt.dispatchEvent(new Event('change',{bubbles:true})); }
      wave.style.cursor='grabbing';
      showWaveTime(p); if(typeof drawWave==='function') drawWave();
    }
    return;
  }
  if(waveSel){
    if(Math.abs(e.clientX-waveSel.startX) > 4) waveSel.moved=true;
    if(waveSel.moved){
      const a=Math.min(waveSel.startF,p.f), b=Math.max(waveSel.startF,p.f);
      const rf=document.getElementById('rf'), rt=document.getElementById('rt');
      if(rf){ rf.value=String(a+1); rf.dispatchEvent(new Event('change',{bubbles:true})); }
      if(rt){ rt.value=String(b+1); rt.dispatchEvent(new Event('change',{bubbles:true})); }
      showWaveTime(p); if(typeof drawWave==='function') drawWave(); return;
    }
  }
  if(p.f!==cur.f)go(p.f);auditionAt(p.t,{continuous:!!waveScrub});showWaveTime(p);
  if(e.altKey||e.shiftKey){
    if(e.altKey){ const rf=document.getElementById('rf'); if(rf){ rf.value=String(p.f+1); rf.dispatchEvent(new Event('change',{bubbles:true})); } }
    if(e.shiftKey){ const rt=document.getElementById('rt'); if(rt){ rt.value=String(p.f+1); rt.dispatchEvent(new Event('change',{bubbles:true})); } }
    if(typeof drawWave==='function') drawWave();
  }
};
wave.onpointerup=wave.onpointercancel=(e)=>{
  if(!waveScrub)return;
  const wasHandle=!!waveDragHandle;
  const wasCue=waveCueDrag;
  const selInfo=waveSel;
  const regInfo=waveRegionDrag;
  const wasSel=!!(selInfo&&selInfo.moved);
  const wasRegion=!!(regInfo&&regInfo.moved);
  waveScrub=null;waveDragRange=null;waveDragHandle=null;waveCueDrag=null;waveSel=null;waveRegionDrag=null;
  wave.style.cursor='';
  try{
    if(wasCue){ if(window.__fwWaveCueEnd) window.__fwWaveCueEnd(wasCue); }
    else if(e && e.type==='pointercancel'){
      if((wasRegion||wasSel) && typeof window.__wsRestore==='function'){
        if(wasRegion && regInfo.base) window.__wsRestore(regInfo.base);
        if(wasSel && selInfo.base) window.__wsRestore(selInfo.base);
      }
    }
    else if(wasRegion){
      if(window.__wsCommit && regInfo.base) window.__wsCommit(regInfo.base,'Move waveform region');
      if(typeof save==='function') save();
    } else if(wasSel){
      if(window.__wsCommit && selInfo.base) window.__wsCommit(selInfo.base,'Select waveform region');
      if(typeof save==='function') save();
    } else if(wasHandle){
      if(typeof save==='function') save();
    }
  }catch(_){ }
  try{ if(window.__stopAudition) window.__stopAudition(true,true); else aud.pause(); }catch(e){}
};
function fpsValue(){return +$('fps').value||12}

function sceneData(){
  const d={follow:UP.follow,shake:UP.shake,collide:UP.collide,target:UP.target,socket:UP.socket,on2:UP.on2,spring:!!UP.spring,springStiff:+UP.springStiff||.18,springDamp:+UP.springDamp||.72};
  if(window.__upgradeSceneData)Object.assign(d,window.__upgradeSceneData());
  if(window.__upgradeDeepSceneData)Object.assign(d,window.__upgradeDeepSceneData());
  return d;
}
window.__upgradeCommit=s=>{s.up=sceneData()};
window.__upgradeEnter=d=>{
  d=d||{};UP.follow=!!d.follow;UP.shake=!!d.shake;UP.collide=!!d.collide;
  UP.target=d.target==null||d.target===''?null:+d.target;UP.socket=d.socket||'hip';UP.on2=!!d.on2;
  UP.spring=!!d.spring;
  UP.springStiff=Math.max(.02,Math.min(1,(d.springStiff==null?.18:+d.springStiff)||.18));
  UP.springDamp=Math.max(.05,Math.min(.99,(d.springDamp==null?.72:+d.springDamp)||.72));
  if(window.__upgradeSceneEnter)window.__upgradeSceneEnter(d);
};
window.__upgradeLoad=async d=>{
  if(window.__upgradeSceneLoad)await window.__upgradeSceneLoad(d||{});
  if(window.__upgradeDeepLoad)await window.__upgradeDeepLoad(d||{});
};
window.__upgradeReset=()=>{
  UP.follow=UP.shake=UP.collide=UP.on2=false;UP.target=null;UP.socket='hip';UP.syms=[];
  UP.spring=false;UP.springStiff=.18;UP.springDamp=.72;
  if(window.__upgradeSceneReset)window.__upgradeSceneReset();
  if(window.__upgradeDeepReset)window.__upgradeDeepReset();
};
window.__upgradeHold=()=>UP.on2?2:1;
window.__upgradeSync=()=>{
  const set=(id,v)=>{const el=$(id);if(el&&el.checked!==v)el.checked=v};
  const setV=(id,v)=>{const el=$(id);if(el&&String(el.value)!==String(v))el.value=String(v)};
  set('camFollow',UP.follow);set('camSpring',!!UP.spring);setV('camStiff',UP.springStiff);setV('camDamp',UP.springDamp);
  set('shakeSync',UP.shake);set('collisionShake',UP.collide);set('on2All',UP.on2);
  if(window.__upgradeSceneSync)window.__upgradeSceneSync();
  if(window.__upgradeDeepSync)window.__upgradeDeepSync();
  if(window.__upgradeVecSync)window.__upgradeVecSync();
};
const withDeep=(m,key)=>({...(window.__upgradeSceneLM?window.__upgradeSceneLM(m):{}),...(window.__upgradeDeepLM?window.__upgradeDeepLM(m):{})});
window.__upgradeLM=m=>withDeep(m);
window.__upgradeLMData=m=>withDeep(m);
window.__upgradeDrawLayer=(...a)=>!!((window.__upgradeSceneDrawLayer&&window.__upgradeSceneDrawLayer(...a))||(window.__upgradeVecDrawLayer&&window.__upgradeVecDrawLayer(...a)));
window.__upgradeDraw=(c,f)=>{if(window.__upgradeSceneDraw)window.__upgradeSceneDraw(c,f);if(window.__upgradeDeepDraw)window.__upgradeDeepDraw(c,f);if(window.__upgradeVecDraw)window.__upgradeVecDraw(c,f)};
window.__upgradeParentOffset=(i,f,m)=>window.__upgradeSceneParentOffset?window.__upgradeSceneParentOffset(i,f,m):[0,0];
window.__upgradeCloneFrame=(f,o)=>{if(window.__upgradeVecClone)window.__upgradeVecClone(f,o);if(window.__upgradeSceneClone)window.__upgradeSceneClone(f,o)};
window.__upgradeUndo=h=>!!(window.__upgradeVecUndo&&window.__upgradeVecUndo(h));
window.__upgradeRedo=h=>!!(window.__upgradeVecRedo&&window.__upgradeVecRedo(h));
window.__upgradeRemap=(i,d)=>{if(window.__upgradeLayersRemap)window.__upgradeLayersRemap(i,d)};
window.__upgradeSwap=(a,b)=>{if(window.__upgradeLayersSwap)window.__upgradeLayersSwap(a,b)};
