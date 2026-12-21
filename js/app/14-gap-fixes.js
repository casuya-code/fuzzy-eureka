/* Gap fixes: auto smear, impact combo, smear brush, per-limb stretch, pressure vectors, cheap bloom. */
const GF=window.__GF={autoSmear:true,bloom:false,poseStep:false};

/* 5.4 Automatic rig smears: render-time speed trail, no frame insertion. */
function drawRigSmear(c,pose,li,fi){
  if(!GF.autoSmear||playing||busy)return;
  const prev=rigPoseFor(Math.max(0,fi-1),li);if(!prev||prev===pose)return;
  const pj=stretchedJoints(prev),j=stretchedJoints(pose);
  const segs=[['hip','lKn'],['lKn','lFo'],['hip','rKn'],['rKn','rFo'],['lSh','lEl'],['lEl','lHa'],['rSh','rEl'],['rEl','rHa']];
  c.save();c.lineCap='round';
  for(const [a,b] of segs){
    const A=j[a],B=j[b],PA=pj[a],PB=pj[b];if(!A||!B||!PA||!PB)continue;
    const speed=(Math.hypot(A.x-PA.x,A.y-PA.y)+Math.hypot(B.x-PB.x,B.y-PB.y))/2;
    if(speed<18)continue;
    const alpha=Math.min(.28,speed/220),steps=Math.min(4,Math.max(2,Math.round(speed/18)));
    for(let s=1;s<=steps;s++){const t=s/(steps+1);c.strokeStyle=pose.stroke||'#16202b';c.globalAlpha=alpha*(1-t*.5);c.lineWidth=Math.max(2,(pose.width||6)*(1+speed/120)*(1-t*.35));
      c.beginPath();c.moveTo(A.x-(A.x-PA.x)*t,A.y-(A.y-PA.y)*t);c.lineTo(B.x-(B.x-PB.x)*t,B.y-(B.y-PB.y)*t);c.stroke();}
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
  const p=getEditPose();p.stretch=v;p.squashX=v<1?1.22:(v>1?0.9:1);commitRigPose(p);flash(label);
};
function limbStretch(kind,v){if(!isRig(cur.l))return flash('Select a Rig layer first');const p=getEditPose();if(kind==='arm')p.armStretch=v;else p.legStretch=v;commitRigPose(p);flash((kind==='arm'?'Arm':'Leg')+' stretch '+v)}

/* 5.2 one-click impact combo */
function impactCombo(){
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
function smearDown(p){if(tool!=='smear')return false;if(pre()||isRig(cur.l))return true;pushH();smearDrw={last:p};return true}
function smearMove(p){if(!smearDrw||tool!=='smear')return false;const x=lc(),dx=p.x-smearDrw.last.x,dy=p.y-smearDrw.last.y,d=Math.hypot(dx,dy)||1;
  const steps=Math.max(1,Math.ceil(d/4));for(let i=0;i<steps;i++){const t=i/steps;const sx=smearDrw.last.x+dx*t,sy=smearDrw.last.y+dy*t;x.globalAlpha=.18;x.drawImage(x.canvas,sx-dx*.35,sy-dy*.35,Math.max(2,size*2),Math.max(2,size*2),sx-size,sy-size,Math.max(2,size*2),Math.max(2,size*2))}
  smearDrw.last=p;x.globalAlpha=1;sync1();return true}
function smearUp(){if(tool!=='smear'||!smearDrw)return false;smearDrw=null;save();sync();return true}

/* 4.1 pressure-shaped vector stroke width */
const _vecUp=vecUp;
vecUp=function(){if(!drw||!drw.vecPath)return _vecUp();if(drw.pts.length>1){const list=vlist(cur.f,cur.l,true);const avg=drw.pts.reduce((s,p)=>s+(p[2]||.6),0)/drw.pts.length;list.push({p:drw.pts,c:color,w:Math.max(1,(+size||6)*(0.45+avg*0.9)),vp:drw.pts.map(p=>+(p[2]||.6).toFixed(3))});}drw=null;save();sync();return true};

/* 3.3 live shatter fracture along window edge bounds */
const _liveShatter=liveShatter;
liveShatter=function(){
  if(pre()||busy)return;const li=cur.l;if(isRig(li)||!LM[li])return flash('Select a raster layer for live shatter');
  const src=mk(),q=layerCanvas(li,cur.f);if(q)src.getContext('2d').drawImage(q,0,0);
  // detect bright rectangular UI edge bounds
  let minX=W,minY=H,maxX=0,maxY=0,found=0;
  try{const d=src.getContext('2d').getImageData(0,0,W,H).data;const step=4;for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){const i=(y*W+x)*4,a=d[i+3];if(a>40){found++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y}}}catch(e){}
  const useEdge=found>120&&(maxX-minX)>40&&(maxY-minY)>40;
  const x0=useEdge?minX:W*0.25,x1=useEdge?maxX:W*0.75,y0=useEdge?minY:H*0.2,y1=useEdge?maxY:H*0.8;
  const parts=[],cx=(x0+x1)/2,cy=(y0+y1)/2;
  const cuts=[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[cx,cy]];
  for(let k=0;k<8;k++){const a=k*Math.PI/4,r=Math.max(30,Math.min(W,H)*.18);const poly=[[cx,cy],[cx+Math.cos(a)*r,cy+Math.sin(a)*r],[cx+Math.cos(a+.8)*r,cy+Math.sin(a+.8)*r]];parts.push({poly,cx,cy,vx:Math.cos(a)*(2+k*.4),vy:Math.sin(a)*2-3,spin:(k%2?1:-1)*(.03+k*.004)})}
  DEEP.live.push({layer:li,fi:cur.f,src:src.toDataURL(),_canvas:src,parts});
  sync();render();flash(useEdge?'Live shatter fractured along detected edge':'Live shatter active');
};

/* 3.2 cheap bloom pass (off by default) */
function applyBloom(ctx){
  if(!GF.bloom)return;
  try{ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.18;ctx.filter='blur(8px)';ctx.drawImage(ctx.canvas,0,0);ctx.filter='none';ctx.restore()}catch(e){}
}
const _camDraw=camDraw;
camDraw=function(t,fr,bgc,cam,caps,i,flashes){_camDraw(t,fr,bgc,cam,caps,i,flashes);applyBloom(t)};

/* 2.1 pose-track 12fps helper */
function poseStepToggle(){
  GF.poseStep=!GF.poseStep;
  if(GF.poseStep){$('fps').value=24;buildTL();flash('Pose step mode: set rig keys on 2s, tween spans on 1s')}
  else flash('Pose step mode off');
  sync();
}

/* wire UI */
window.__gapSmearDown=smearDown;window.__gapSmearMove=smearMove;window.__gapSmearUp=smearUp;
window.__gapDrawRigSmear=drawRigSmear;
const bind=(id,fn)=>{const el=$(id);if(el)el.onclick=fn};
bind('impactCombo',impactCombo);
bind('armStretchMore',()=>limbStretch('arm',1.15));bind('armStretchLess',()=>limbStretch('arm',.9));bind('armStretchReset',()=>limbStretch('arm',1));
bind('legStretchMore',()=>limbStretch('leg',1.15));bind('legStretchLess',()=>limbStretch('leg',.9));bind('legStretchReset',()=>limbStretch('leg',1));
bind('autoSmearToggle',()=>{GF.autoSmear=!GF.autoSmear;$('autoSmearToggle').textContent=GF.autoSmear?'Auto smear: on':'Auto smear: off';flash(GF.autoSmear?'Automatic smears on':'Automatic smears off')});
bind('bloomToggle',()=>{GF.bloom=!GF.bloom;$('bloomToggle').textContent=GF.bloom?'Bloom: on':'Bloom: off';render();flash(GF.bloom?'Bloom on':'Bloom off')});
bind('poseStepToggle',poseStepToggle);
bind('smearBrushBtn',()=>setTool('smear'));
window.__gapState=()=>GF;
