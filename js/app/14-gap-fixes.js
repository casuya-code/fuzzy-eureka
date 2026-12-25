/* Gap fixes: auto smear, impact combo, smear brush, per-limb stretch, pressure vectors, cheap bloom. */
const GF=window.__GF={autoSmear:true,bloom:false,poseStep:false};

/* 5.4 Automatic rig smears + per-limb velocity blur. */
function drawRigSmear(c,pose,li,fi){
  const prev=rigPoseFor(Math.max(0,fi-1),li);if(!prev||prev===pose)return;
  const pj=stretchedJoints(prev),j=stretchedJoints(pose);
  const segs=[['hip','lKn'],['lKn','lFo'],['hip','rKn'],['rKn','rFo'],['lSh','lEl'],['lEl','lHa'],['rSh','rEl'],['rEl','rHa'],['neck','hip']];
  const limB=LM[li]&&LM[li].velblur?Math.max(0,+LM[li].vblur||0):0;
  c.save();c.lineCap='round';
  for(const [a,b] of segs){
    const A=j[a],B=j[b],PA=pj[a],PB=pj[b];if(!A||!B||!PA||!PB)continue;
    const speed=(Math.hypot(A.x-PA.x,A.y-PA.y)+Math.hypot(B.x-PB.x,B.y-PB.y))/2;
    if(GF.autoSmear&&!playing&&!busy&&speed>=18){
      const alpha=Math.min(.28,speed/220),steps=Math.min(4,Math.max(2,Math.round(speed/18)));
      for(let s=1;s<=steps;s++){const t=s/(steps+1);c.strokeStyle=pose.stroke||'#16202b';c.globalAlpha=alpha*(1-t*.5);c.lineWidth=Math.max(2,(pose.width||6)*(1+speed/120)*(1-t*.35));
        c.beginPath();c.moveTo(A.x-(A.x-PA.x)*t,A.y-(A.y-PA.y)*t);c.lineTo(B.x-(B.x-PB.x)*t,B.y-(B.y-PB.y)*t);c.stroke();}
    }
    if(limB>0&&speed>1){
      const len=Math.min(30,limB*Math.min(3,speed/10)),steps=Math.max(2,Math.ceil(len/3));
      for(let s=1;s<=steps;s++){const t=s/steps;c.strokeStyle=pose.stroke||'#16202b';c.globalAlpha=Math.max(.03,(.18*(1-t)));c.lineWidth=Math.max(1,(pose.width||6)*(1-t*.25));
        c.beginPath();c.moveTo(A.x-(A.x-PA.x)*t*.35,A.y-(A.y-PA.y)*t*.35);c.lineTo(B.x-(B.x-PB.x)*t*.35,B.y-(B.y-PB.y)*t*.35);c.stroke();}
    }
  }
  c.restore();
}
const _drawRig=drawRig;
drawRig=function(c,pose,opts={}){
  const li=(opts&&opts._li!=null)?opts._li:cur.l,fi=(window._renderFrame!=null)?window._renderFrame:cur.f;
  drawRigSmear(c,pose,li,fi);
  _drawRig(c,pose,opts);
};

/* 2.2 squash widens/shortens. per-limb stretch. */
const _stretchedJoints=stretchedJoints;
stretchedJoints=function(pose){
  const j=_stretchedJoints(pose);
  const st=pose.stretch??1,arm=pose.armStretch??1,leg=pose.legStretch??1,sq=pose.squashX??1;
  const apply=(base,end,f)=>{const dx=end.x-base.x,dy=end.y-base.y,len=Math.hypot(dx,dy);const r=(len*f)/Math.max(len,.001);end.x=base.x+dx*r;end.y=base.y+dy*r};
  if(arm!==1){apply(j.neck,j.lEl,arm);apply(j.lEl,j.lHa,arm);apply(j.neck,j.rEl,arm);apply(j.rEl,j.rHa,arm)}
  if(leg!==1){apply(j.hip,j.lKn,leg);apply(j.lKn,j.lFo,leg);apply(j.hip,j.rKn,leg);apply(j.rKn,j.rFo,leg)}
  if(sq!==1){const cxp=j.hip.x;for(const k of ['lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'])j[k].x=cxp+(j[k].x-cxp)*sq;}
  return j;
};
stretchRig=function(v,label){
  if(!isRig(cur.l))return flash('Select a Rig layer first');
  if(window.__procBlock&&window.__procBlock())return;
  const p=getEditPose();p.stretch=v;p.squashX=v<1?1.22:(v>1?0.9:1);commitRigPose(p);flash(label);
};
function limbStretch(kind,v){if(!isRig(cur.l))return flash('Select a Rig layer first');if(window.__procBlock&&window.__procBlock())return;const p=getEditPose();if(kind==='arm')p.armStretch=v;else p.legStretch=v;commitRigPose(p);flash((kind==='arm'?'Arm':'Leg')+' stretch '+v)}

/* 5.2 one-click impact combo */
function impactCombo(){
  if(window.__procBlock&&window.__procBlock())return;
  if(pre()||busy)return;
  // flash
  if(!SC[si].flashes)SC[si].flashes=[];SC[si].flashes.push({f:cur.f,c:(LM[cur.l]&&LM[cur.l].glowC)||'#ffffff'});FLASHES=SC[si].flashes;
  // shake
  const base=camAt(cur.f)||{x:W/2,y:H/2,z:1,a:0};const mag=Math.max(8,Math.round(Math.min(W,H)*.012));
  [{dx:-mag,dy:0},{dx:mag,dy:0},{dx:0,dy:0}].forEach((s,i)=>{const fi=cur.f+i;while(frames.length<=fi)frames.push(newFrame());const k={f:fi,x:base.x+s.dx,y:base.y+s.dy,z:base.z,a:base.a||0,e:1};CAM=CAM.filter(q=>q.f!=fi);CAM.push(k)});
  CAM.sort((a,b)=>a.f-b.f);
  try{if(window.AvAEngine&&!window._avaFx)window._avaFx=new window.AvAEngine.AvAImpactFX();if(window._avaFx)window._avaFx.triggerImpact(W/2,H*0.72,18,'#ffd166')}catch(e){}
  // debris on raster
  const L=cur.l;if(!isRig(L)&&LM[L]){const baseF=clone(frames[cur.f]);for(let i=0;i<4;i++){const fi=cur.f+i;while(frames.length<=fi)frames.push(clone(baseF));const ctx=frames[fi].c[L].getContext('2d');ctx.save();ctx.fillStyle=LM[L].glowC||'#888';for(let k=0;k<10;k++){const ang=k*Math.PI/5,sp=16+i*12,x=W/2+Math.cos(ang)*sp,y=H/2+Math.sin(ang)*sp*.7;ctx.globalAlpha=Math.max(0,1-i*.2);ctx.fillRect(x-3,y-3,6,6)}ctx.restore()}}
  // hit-freeze
  const f=clone(frames[cur.f]);frames.splice(cur.f+1,0,clone(f),clone(f),clone(f));
  hist=[];sync();flash('Impact combo: freeze + shake + flash + debris');
}

/* 2.2 smear brush: drag to smear pixels along stroke direction. */
let smearDrw=null;
function smearDown(p){if(tool!=='smear')return false;if(window.__procBlock&&window.__procBlock()){smearDrw=null;return true}if(pre()||isRig(cur.l))return true;pushH();smearDrw={last:p};return true}
function smearMove(p){if(!smearDrw||tool!=='smear')return false;if(window.__procBlock&&window.__procBlock()){smearDrw=null;return true}const x=lc(),dx=p.x-smearDrw.last.x,dy=p.y-smearDrw.last.y,d=Math.hypot(dx,dy)||1;
  const steps=Math.max(1,Math.ceil(d/4));for(let i=0;i<steps;i++){const t=i/steps;const sx=smearDrw.last.x+dx*t,sy=smearDrw.last.y+dy*t;x.globalAlpha=.18;x.drawImage(x.canvas,sx-dx*.35,sy-dy*.35,Math.max(2,size*2),Math.max(2,size*2),sx-size,sy-size,Math.max(2,size*2),Math.max(2,size*2))}
  smearDrw.last=p;x.globalAlpha=1;sync1();return true}
function smearUp(){if(tool!=='smear'||!smearDrw)return false;if(window.__procBlock&&window.__procBlock()){smearDrw=null;return true}smearDrw=null;save();sync();return true}

/* 4.1 pressure-shaped vector stroke width */
const _vecUp=vecUp;
vecUp=function(){if(drw&&drw.vecPath){if(window.__procBlock&&window.__procBlock()){drw=null;return true}if(drw.pts.length>1){const list=vlist(cur.f,cur.l,true);const avg=drw.pts.reduce((s,p)=>s+(p[2]||.6),0)/drw.pts.length;list.push({p:drw.pts,c:color,w:Math.max(1,(+size||6)*(0.45+avg*0.9)),vp:drw.pts.map(p=>+(p[2]||.6).toFixed(3))});}drw=null;save();sync();return true}return _vecUp();};
// Re-publish: window.__upgradeVecUp was bound to the original function in
// 11-vector-strokes.js, so without this the pressure-vector patch never runs.
window.__upgradeVecUp=vecUp;

/* 3.3 live shatter fracture along detected window edge bounds */
const _liveShatter=liveShatter;
liveShatter=function(){
  if(window.__procBlock&&window.__procBlock())return; if(pre()||busy)return; const li=cur.l;if(isRig(li)||!LM[li])return flash('Select a raster layer for live shatter');
  const src=mk(),q=layerCanvas(li,cur.f);if(q)src.getContext('2d').drawImage(q,0,0);
  let minX=W,minY=H,maxX=0,maxY=0,found=0;
  try{const d=src.getContext('2d').getImageData(0,0,W,H).data;const step=4;for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){const i=(y*W+x)*4,a=d[i+3];if(a>40){found++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y}}}catch(e){}
  const useEdge=found>120&&(maxX-minX)>40&&(maxY-minY)>40;
  const x0=useEdge?minX:W*0.2,x1=useEdge?maxX:W*0.8,y0=useEdge?minY:H*0.18,y1=useEdge?maxY:H*0.82;
  const cx=(x0+x1)/2,cy=(y0+y1)/2,parts=[];
  const rects=[[x0,y0,cx,y0+28],[cx,y0,x1,y0+28],[x0,y0+28,cx,cy],[cx,y0+28,x1,cy],[x0,cy,cx,y1],[cx,cy,x1,y1]];
  rects.forEach((r,i)=>{const [ax,ay,bx,by]=r;const ox=(ax+bx)/2-cx,oy=(ay+by)/2-cy;const ang=Math.atan2(oy,ox);
    parts.push({poly:[[ax-cx,ay-cy],[bx-cx,ay-cy],[bx-cx,by-cy],[ax-cx,by-cy]],cx,cy,vx:Math.cos(ang)*(2+i*.35),vy:Math.sin(ang)*1.8-2.5,spin:(i%2?1:-1)*(.02+i*.003)});
  });
  const cracks=[[cx,y0],[cx-20,cy],[cx+25,cy+10],[x0,y1],[x1,y0+40],[x0,cy+20],[x1,y1]];
  for(let i=0;i<cracks.length-1;i++){const a=cracks[i],b=cracks[i+1],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,ang=Math.atan2(my-cy,mx-cx);
    parts.push({poly:[[a[0]-cx,a[1]-cy],[b[0]-cx,b[1]-cy],[mx-cx+Math.cos(ang+1.57)*8,my-cy+Math.sin(ang+1.57)*8]],cx,cy,vx:Math.cos(ang)*3,vy:Math.sin(ang)*2-1.5,spin:(i%2?.05:-.05)});
  }
  DEEP.live.push({layer:li,fi:cur.f,src:src.toDataURL(),_canvas:src,parts});
  sync();render();flash(useEdge?'Live shatter fractured along detected window edge':'Live shatter fractured');
};
// Re-bind: the button captured the original liveShatter in 12-deep-parity.js
// before this override existed, so the edge-aware version was unreachable.
{const b=$('liveShatter');if(b)b.onclick=liveShatter;}

/* 3.2 multi-pass bloom (off by default, cheap capped passes) */
function applyBloom(ctx){
  if(!GF.bloom)return;
  try{
    const w=ctx.canvas.width,h=ctx.canvas.height;
    const b=mk();b.width=Math.max(1,Math.floor(w/4));b.height=Math.max(1,Math.floor(h/4));
    const bx=b.getContext('2d');bx.drawImage(ctx.canvas,0,0,b.width,b.height);
    ctx.save();ctx.globalCompositeOperation='screen';
    ctx.globalAlpha=.22;ctx.filter='blur(10px)';ctx.drawImage(b,0,0,w,h);
    ctx.globalAlpha=.12;ctx.filter='blur(22px)';ctx.drawImage(b,0,0,w,h);
    ctx.filter='none';ctx.globalAlpha=.06;ctx.drawImage(ctx.canvas,0,0);
    ctx.restore();
  }catch(e){}
}
const _camDraw=camDraw;
camDraw=function(t,fr,bgc,cam,caps,i,flashes){_camDraw(t,fr,bgc,cam,caps,i,flashes);applyBloom(t)};

/* 2.1 dual 12/24 pose track mode */
function poseStepLabel(){
  const el=$('trackMode');
  if(!el)return;
  if(GF.poseStep)el.textContent='Track: pose 12fps / render 24fps';
  else el.textContent='Track: '+((+($('fps')&&$('fps').value))||12)+'fps';
}
function poseStepToggle(){
  if(window.__procBlock&&window.__procBlock())return; GF.poseStep=!GF.poseStep;
  const fpsEl=$('fps');
  if(GF.poseStep){
    GF._posePrev={fps:fpsEl?fpsEl.value:12,on2:!!UP.on2};
    if(fpsEl)fpsEl.value=24;
    UP.on2=false;
    buildTL();
    flash('Pose step on: 24fps render, pose keys on 2s');
  } else {
    const prev=GF._posePrev||{};
    if(fpsEl&&prev.fps!=null)fpsEl.value=prev.fps;
    UP.on2=!!prev.on2;
    GF._posePrev=null;
    buildTL();
    flash('Pose step mode off: restored '+(+($('fps')&&$('fps').value)||12)+'fps'+(UP.on2?' + global on-twos':''));
  }
  poseStepLabel();
  sync();
}
if($('fps'))$('fps').addEventListener('change',poseStepLabel);
const _commitRigPose=commitRigPose;
commitRigPose=function(p){
  if(GF.poseStep&&isRig(cur.l)&&frames[cur.f]){
    /* Mark the frame as a pose key so the pose track can be read back on 2s later.
       (Pose keys land on the frame the user is editing; buildTL decorates even frames.) */
    frames[cur.f].poseKey=true;
  }
  return _commitRigPose(p);
};
/* Decorate the timeline with pose-step marks. This runs from inside buildTL via the
   __gapDecorateTL hook: handlers in 07/08 bound buildTL before this file loaded, so an
   override of the global would never reach them. Marks must stay idempotent because the
   hook can run more than once per rebuild. */
function decoratePoseSteps(){
  document.querySelectorAll('#tl .fr').forEach((el,i)=>{
    if(!GF.poseStep){
      /* clear marks left over from a previous pose-step build */
      if(i%2===0&&el.style.boxShadow)el.style.boxShadow='';
      return;
    }
    if(i%2!==0)return;
    el.style.boxShadow='inset 0 -3px 0 #4fb0ff';
    if(!/pose-step/.test(el.title||''))el.title=(el.title||'')+' pose-step';
  });
}
window.__gapDecorateTL=decoratePoseSteps;
window.__gapPoseStep=()=>GF.poseStep;

/* Queue 12: live 12/24 dual-track authoring.
   The 24 fps timeline stays the render track; the dual strip groups pairs
   (2k, 2k+1) into 12 fps pose slots and lets either track be targeted. */
GF.dualTrack=false;
function dualTrackSyncUI(){
  const btn=document.getElementById('dualFps');
  const strip=document.getElementById('dualTrack');
  if(btn){
    btn.classList.toggle('on',!!GF.dualTrack);
    btn.textContent=GF.dualTrack?'12/24 dual: on':'12/24 dual';
    btn.setAttribute('aria-pressed',GF.dualTrack?'true':'false');
  }
  if(strip) strip.style.display=GF.dualTrack?'flex':'none';
  if(GF.dualTrack) renderDualTrack();
}
function renderDualTrack(){
  const strip=document.getElementById('dualTrack');
  if(!strip) return;
  if(!GF.dualTrack){ strip.style.display='none'; return; }
  strip.style.display='flex';
  strip.innerHTML='';
  const n=frames.length;
  const slots=Math.max(1,Math.ceil(n/2));
  const tag=document.createElement('span');
  tag.className='tltag';
  tag.textContent='12fps pose lane';
  tag.style.cssText='flex:none;color:var(--mu);font:10px var(--mono)';
  strip.appendChild(tag);
  for(let k=0;k<slots;k++){
    const a=2*k, b=Math.min(n-1,2*k+1);
    const cell=document.createElement('div');
    cell.className='dualSlot';
    cell.dataset.slot=String(k);
    const active=(cur.f===a||cur.f===b);
    cell.style.cssText='flex:none;display:flex;align-items:center;gap:3px;padding:2px 4px;border:1px solid '+(active?'#5da8f0':'var(--line)')+';border-radius:4px;background:'+(active?'rgba(93,168,240,.18)':'var(--panel3)')+';';
    const lab=document.createElement('span');
    lab.textContent='P'+(k+1);
    lab.title='12 fps pose slot '+(k+1)+' (render frames '+(a+1)+(b>a?'- '+(b+1):'')+')';
    lab.style.cssText='font:10px var(--mono);color:var(--mu)';
    cell.appendChild(lab);
    [a,b].forEach(function(fi){
      if(fi>=n) return;
      const fb=document.createElement('button');
      fb.type='button';
      fb.className='dualFrame';
      fb.dataset.frame=String(fi);
      fb.textContent=String(fi+1);
      fb.title='24 fps render frame '+(fi+1)+(fi===a?' (12 fps pose frame)':'');
      fb.style.cssText='padding:1px 4px;min-height:18px;font-size:10px;border-radius:3px;background:'+(cur.f===fi?'#5da8f0':'transparent')+';color:'+(cur.f===fi?'#0b1016':'var(--ink)')+';border:1px solid '+(cur.f===fi?'#5da8f0':'transparent')+';';
      fb.onclick=function(ev){ ev.stopPropagation(); if(typeof go==='function') go(fi); else { cur.f=fi; if(typeof sync==='function') sync(); } };
      cell.appendChild(fb);
    });
    if(frames[a]&&frames[a].poseKey){
      const dot=document.createElement('span');
      dot.className='dualPoseMark';
      dot.textContent='*';
      dot.title='Pose key on frame '+(a+1);
      dot.style.cssText='color:#ffd166;font:11px var(--mono)';
      cell.appendChild(dot);
    }
    strip.appendChild(cell);
  }
  const actions=document.createElement('span');
  actions.style.cssText='flex:none;display:flex;gap:3px;align-items:center;margin-left:4px';
  const mkBtn=function(id,text,title,fn){
    const b=document.createElement('button');
    b.type='button'; b.id=id; b.textContent=text; b.title=title;
    b.style.cssText='padding:2px 6px;min-height:20px;font-size:10px';
    b.onclick=fn;
    actions.appendChild(b);
    return b;
  };
  mkBtn('dualPoseKey','Pose key 12','Set a transform key on the 12 fps pose frame of the current slot (snaps to the even frame)',function(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(!GF.dualTrack) return;
    const a=Math.floor(cur.f/2)*2;
    if(cur.f!==a){ cur.f=a; if(typeof sync==='function') sync(); }
    if(frames[a]) frames[a].poseKey=true;
    if(typeof window.__timelineSetKey==='function') window.__timelineSetKey();
    if(typeof buildTL==='function') buildTL();
  });
  mkBtn('dualRenderKey','Render key 24','Set a transform key on the exact current 24 fps frame',function(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof window.__timelineSetKey==='function') window.__timelineSetKey();
  });
  mkBtn('dualSync','Sync slots','Mark even frames as 12 fps pose frames and clear stale pose marks on odd frames',function(){
    if(window.__procBlock&&window.__procBlock()) return;
    frames.forEach(function(f,i){ if(!f) return; if(i%2===0) f.poseKey=true; else delete f.poseKey; });
    if(typeof buildTL==='function') buildTL();
    if(typeof flash==='function') flash('12fps pose slots synced on 24fps timeline');
  });
  strip.appendChild(actions);
  window.__gapDualTrackState=function(){ return { on:!!GF.dualTrack, slots:slots, fps:(+($('fps')&&$('fps').value))||12, targets:document.querySelectorAll('#dualTrack .dualSlot').length }; };
}
function dualTrackToggle(){
  if(window.__procBlock&&window.__procBlock()) return;
  GF.dualTrack=!GF.dualTrack;
  const fpsEl=$('fps');
  if(GF.dualTrack){
    GF._dualPrev={fps:fpsEl?fpsEl.value:12,on2:!!(typeof UP!=='undefined'&&UP&&UP.on2),poseStep:!!GF.poseStep};
    if(fpsEl) fpsEl.value=24;
    if(typeof UP!=='undefined'&&UP) UP.on2=false;
    GF.poseStep=true;
    if(typeof frames!=='undefined'&&Array.isArray(frames)) frames.forEach(function(f,i){ if(f&&i%2===0) f.poseKey=true; });
    if(typeof flash==='function') flash('12/24 dual track on: 24fps render frames + 12fps pose lane (even frames)');
  } else {
    const prev=GF._dualPrev||{};
    if(fpsEl&&prev.fps!=null) fpsEl.value=prev.fps;
    if(typeof UP!=='undefined'&&UP) UP.on2=!!prev.on2;
    GF.poseStep=!!prev.poseStep;
    GF._dualPrev=null;
    if(typeof flash==='function') flash('12/24 dual track off');
  }
  dualTrackSyncUI();
  poseStepLabel();
  if(typeof buildTL==='function') buildTL();
  if(typeof sync==='function') sync();
}
window.__renderDualTrack=renderDualTrack;
window.__dualTrackToggle=dualTrackToggle;
window.__dualTrackActive=function(){ return !!GF.dualTrack; };

/* wire UI */
window.__gapSmearDown=smearDown;window.__gapSmearMove=smearMove;window.__gapSmearUp=smearUp;
window.__gapDrawRigSmear=drawRigSmear;
const bind=(id,fn)=>{const el=$(id);if(el)el.onclick=fn};
bind('impactCombo',()=>{if(window.__procBlock&&window.__procBlock())return; impactCombo()});
bind('armStretchMore',()=>limbStretch('arm',1.15));bind('armStretchLess',()=>limbStretch('arm',.9));bind('armStretchReset',()=>limbStretch('arm',1));
bind('legStretchMore',()=>limbStretch('leg',1.15));bind('legStretchLess',()=>limbStretch('leg',.9));bind('legStretchReset',()=>limbStretch('leg',1));
bind('autoSmearToggle',()=>{GF.autoSmear=!GF.autoSmear;$('autoSmearToggle').textContent=GF.autoSmear?'Auto smear: on':'Auto smear: off';flash(GF.autoSmear?'Automatic smears on':'Automatic smears off')});
bind('bloomToggle',()=>{GF.bloom=!GF.bloom;$('bloomToggle').textContent=GF.bloom?'Bloom: on':'Bloom: off';render();flash(GF.bloom?'Bloom on':'Bloom off')});
bind('poseStepToggle',poseStepToggle);
bind('dualFps',dualTrackToggle);
bind('smearBrushBtn',()=>setTool('smear'));
window.__gapState=()=>GF;
