/* Gap fixes: auto smear, impact combo, smear brush, per-limb stretch, pressure vectors, cheap bloom. */
const GF=window.__GF={autoSmear:true,bloom:false,bloomThreshold:0,bloomQuality:'medium',bloomGlowMask:false,poseStep:false};

/* 5.4 Automatic rig smears + per-limb velocity blur. */
function drawRigSmear(c,pose,li,fi){
  const prev=rigPoseFor(Math.max(0,fi-1),li);if(!prev||prev===pose)return;
  const pj=stretchedJoints(prev),j=stretchedJoints(pose);
  const segs=[['hip','lKn',1,'lLeg'],['lKn','lFo',1,'lLeg'],['hip','rKn',1,'rLeg'],['rKn','rFo',1,'rLeg'],['lSh','lEl',1,'lArm'],['lEl','lHa',1,'lArm'],['rSh','rEl',1,'rArm'],['rEl','rHa',1,'rArm'],['neck','hip',0,'torso']];
  const lm=LM[li]||{};
  const limB=lm.velblur?Math.max(0,+lm.vblur||0):0;
  const limbOnly=!!lm.velblurLimbs;
  const mask=(lm.velblurMask&&typeof lm.velblurMask==='object')?lm.velblurMask:null;
  c.save();c.lineCap='round';
  for(const [a,b,isLimb,maskKey] of segs){
    if(mask&&mask[maskKey]===false)continue;
    const A=j[a],B=j[b],PA=pj[a],PB=pj[b];if(!A||!B||!PA||!PB)continue;
    const speed=(Math.hypot(A.x-PA.x,A.y-PA.y)+Math.hypot(B.x-PB.x,B.y-PB.y))/2;
    if(GF.autoSmear&&!playing&&!busy&&speed>=18){
      const alpha=Math.min(.28,speed/220),steps=Math.min(4,Math.max(2,Math.round(speed/18)));
      for(let s=1;s<=steps;s++){const t=s/(steps+1);c.strokeStyle=pose.stroke||'#16202b';c.globalAlpha=alpha*(1-t*.5);c.lineWidth=Math.max(2,(pose.width||6)*(1+speed/120)*(1-t*.35));
        c.beginPath();c.moveTo(A.x-(A.x-PA.x)*t,A.y-(A.y-PA.y)*t);c.lineTo(B.x-(B.x-PB.x)*t,B.y-(B.y-PB.y)*t);c.stroke();}
    }
    if(limB>0&&speed>1&&(!limbOnly||isLimb)){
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
  if(sq!==1){const cxp=(j.hip&&j.hip.x)||0;for(const k of ['lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo']){if(j[k])j[k].x=cxp+(j[k].x-cxp)*sq;}}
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

/* 4.1 pressure-shaped vector stroke width
   Delegates to 11-vector-strokes vecUp so its pressure `widths` profile and Draw mode
   (object / merge-raster / merge-shape) handling both run. The old override pushed a raw
   stroke here and bypassed merge-raster/merge-shape entirely. */
const _vecUp=vecUp;
vecUp=function(){return _vecUp();};
// Re-publish: window.__upgradeVecUp was bound to the original function in
// 11-vector-strokes.js, so without this the pressure-vector patch never runs.
window.__upgradeVecUp=vecUp;

/* 3.3 live shatter fracture along detected window edge bounds + material/physics options */
const SHATTER_MATS={
  glass:{label:'Glass',gravity:0.18,bounce:0.55,spin:1,pieces:6,spread:1.15,speed:2.4,texPattern:'veins',texStrength:0.35,texTint:'#cfefff'},
  wood:{label:'Wood',gravity:0.28,bounce:0.25,spin:0.45,pieces:5,spread:0.55,speed:1.5,texPattern:'grain',texStrength:0.42,texTint:'#8a5a2b'},
  stone:{label:'Stone',gravity:0.42,bounce:0.30,spin:0.25,pieces:9,spread:0.75,speed:2.0,texPattern:'speckle',texStrength:0.36,texTint:'#b8b8b8'}
};
const SHATTER_TEX_PATTERNS=['none','veins','grain','speckle'];
function shatterStep(p,t,phys){
  const g=phys.gravity==null?0.18:+phys.gravity,bounce=phys.bounce==null?0.55:+phys.bounce,spinMul=phys.spin==null?1:+phys.spin;
  const floor=H-8,left=0,right=W;
  let x=p.cx,y=p.cy,vx=p.vx,vy=p.vy,rot=0;
  const steps=Math.max(0,Math.min(600,Math.floor(+t||0)));
  for(let k=0;k<steps;k++){
    vy+=g;x+=vx;y+=vy;rot+=p.spin*spinMul;
    if(y>floor){y=floor;vy=-Math.abs(vy)*bounce;vx*=0.96;if(Math.abs(vy)<0.35)vy=0;}
    if(x<left){x=left;vx=-vx*bounce;}
    if(x>right){x=right;vx=-vx*bounce;}
  }
  return {x,y,rot};
}
window.__gapShatterStep=shatterStep;
function shardRadius(p){
  let r=0;const poly=Array.isArray(p&&p.poly)?p.poly:[];
  for(const [px,py] of poly){const d=Math.hypot(+px||0,+py||0);if(d>r)r=d;}
  return Math.max(4,Math.min(48,r*0.6));
}
function shatterCollideStep(parts,t,phys,bounds){
  const g=phys&&phys.gravity!=null?+phys.gravity:0.18;
  const bounce=phys&&phys.bounce!=null?+phys.bounce:0.55;
  const spinMul=phys&&phys.spin!=null?+phys.spin:1;
  const bw=Math.max(16,+(bounds&&bounds.w)||W||640),bh=Math.max(16,+(bounds&&bounds.h)||H||360);
  const floor=bh-8,left=0,right=bw;
  const P=(parts||[]).map(p=>({x:+p.cx||0,y:+p.cy||0,vx:+p.vx||0,vy:+p.vy||0,spin:+p.spin||0,rot:0,r:shardRadius(p)}));
  const steps=Math.max(0,Math.min(600,Math.floor(+t||0)));
  let collisions=0;
  const cell=64;
  for(let k=0;k<steps;k++){
    for(const p of P){
      p.vy+=g;p.x+=p.vx;p.y+=p.vy;p.rot+=p.spin*spinMul;
      if(p.y>floor){p.y=floor;p.vy=-Math.abs(p.vy)*bounce;p.vx*=0.96;if(Math.abs(p.vy)<0.35)p.vy=0;}
      if(p.x<left){p.x=left;p.vx=-p.vx*bounce;}
      if(p.x>right){p.x=right;p.vx=-p.vx*bounce;}
    }
    if(P.length>1){
      const grid=new Map();
      for(let i=0;i<P.length;i++){
        const key=Math.floor(P[i].x/cell)+','+Math.floor(P[i].y/cell);
        let arr=grid.get(key);if(!arr){arr=[];grid.set(key,arr);}arr.push(i);
      }
      const pairs=[];
      for(let i=0;i<P.length;i++){
        const gx=Math.floor(P[i].x/cell),gy=Math.floor(P[i].y/cell);
        for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
          const arr=grid.get((gx+dx)+','+(gy+dy));if(!arr)continue;
          for(const j of arr)if(j>i)pairs.push([i,j]);
        }
      }
      pairs.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
      for(const [i,j] of pairs){
        const A=P[i],B=P[j];
        let dx=B.x-A.x,dy=B.y-A.y,dist=Math.hypot(dx,dy);
        const min=A.r+B.r;
        if(dist>=min)continue;
        if(dist<1e-6){dx=1;dy=0;dist=1;}
        const nx=dx/dist,ny=dy/dist,overlap=min-dist;
        A.x-=nx*overlap*.5;A.y-=ny*overlap*.5;B.x+=nx*overlap*.5;B.y+=ny*overlap*.5;
        const rv=(B.vx-A.vx)*nx+(B.vy-A.vy)*ny;
        if(rv<0){
          const jimp=-(1+bounce)*rv*.5;
          A.vx-=jimp*nx;A.vy-=jimp*ny;B.vx+=jimp*nx;B.vy+=jimp*ny;
          collisions++;
        }
        if(A.x<left){A.x=left;A.vx=Math.abs(A.vx)*bounce;}
        if(B.x>right){B.x=right;B.vx=-Math.abs(B.vx)*bounce;}
        if(A.y>floor){A.y=floor;A.vy=-Math.abs(A.vy)*bounce;}
        if(B.y>floor){B.y=floor;B.vy=-Math.abs(B.vy)*bounce;}
      }
    }
  }
  const frac=Math.max(0,(+t||0)-steps);
  if(frac>0){
    for(const p of P){p.x+=p.vx*frac;p.y+=p.vy*frac;p.rot+=p.spin*spinMul*frac;}
  }
  return {states:P.map(p=>({x:p.x,y:p.y,rot:p.rot,vx:p.vx,vy:p.vy})),collisions};
}
window.__gapShatterCollide=shatterCollideStep;
function shardTexDefaults(matName){
  const m=SHATTER_MATS[matName]||SHATTER_MATS.glass;
  return {texPattern:m.texPattern||'veins',texStrength:+(m.texStrength==null?.35:m.texStrength),texTint:m.texTint||'#cfefff'};
}
function drawShardTexture(c,p,ph,idx,t){
  const pat=SHATTER_TEX_PATTERNS.indexOf(ph.texPattern)>=0?ph.texPattern:shardTexDefaults(ph.material).texPattern;
  const str=Math.max(0,Math.min(1,ph.texStrength==null?shardTexDefaults(ph.material).texStrength:+ph.texStrength));
  if(pat==='none'||str<=0)return;
  let minX=0,minY=0,maxX=0,maxY=0;
  (p.poly||[]).forEach(([x,y],k)=>{if(!k){minX=maxX=x;minY=maxY=y;}else{if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}});
  const w=Math.max(1,maxX-minX),h=Math.max(1,maxY-minY);
  const tint=/^#[0-9a-fA-F]{3,8}$/.test(String(ph.texTint||''))?ph.texTint:shardTexDefaults(ph.material).texTint;
  c.save();
  c.globalCompositeOperation='source-atop';
  c.globalAlpha=Math.max(.02,str*.28);c.fillStyle=tint;c.fillRect(minX,minY,w,h);
  c.strokeStyle=tint;c.fillStyle=tint;c.globalAlpha=Math.max(.04,str*.8);c.lineWidth=Math.max(1,Math.min(2.5,w/18));
  c.beginPath();
  if(pat==='veins'){
    for(let k=0;k<3;k++){
      const off=(k+0.5)/3;
      c.moveTo(minX+w*.08,minY+h*off);
      c.lineTo(minX+w*(.35+0.12*((idx+k)%3)),minY+h*(off-.12+0.08*((idx+k*3)%3)));
      c.lineTo(minX+w*.92,minY+h*(off+.1-0.05*((idx+k)%2)));
    }
  }else if(pat==='grain'){
    for(let k=0;k<5;k++){
      const y=minY+h*((k+.5)/5);
      c.moveTo(minX+w*.04,y);
      c.bezierCurveTo(minX+w*.33,y+4*((idx+k)%2?-1:1),minX+w*.66,y-4*((idx+k)%2?-1:1),minX+w*.96,y+1.5*((idx+k)%3-1));
    }
  }else{
    for(let k=0;k<7;k++){
      const hx=minX+w*((k*37+idx*13)%100)/100,hy=minY+h*((k*53+idx*7)%100)/100;
      const rr=Math.max(.8,Math.min(w,h)*(0.02+0.012*((k+idx)%4)));
      c.moveTo(hx+rr,hy);c.arc(hx,hy,rr,0,Math.PI*2);
    }
  }
  c.stroke();
  c.restore();
}
window.__gapShardTexDefaults=shardTexDefaults;

const _liveShatter=liveShatter;
liveShatter=function(){
  if(window.__procBlock&&window.__procBlock())return; if(pre()||busy)return; const li=cur.l;if(isRig(li)||!LM[li])return flash('Select a raster layer for live shatter');
  const src=mk(),q=layerCanvas(li,cur.f);if(q)src.getContext('2d').drawImage(q,0,0);
  let minX=W,minY=H,maxX=0,maxY=0,found=0;
  try{const d=src.getContext('2d').getImageData(0,0,W,H).data;const step=4;for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){const i=(y*W+x)*4,a=d[i+3];if(a>40){found++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y}}}catch(e){}
  const useEdge=found>120&&(maxX-minX)>40&&(maxY-minY)>40;
  const x0=useEdge?minX:W*0.2,x1=useEdge?maxX:W*0.8,y0=useEdge?minY:H*0.18,y1=useEdge?maxY:H*0.82;
  const cx=(x0+x1)/2,cy=(y0+y1)/2,parts=[];
  const cfg=DEEP.shatter||{},matName=SHATTER_MATS[cfg.material]?cfg.material:'glass',mat=SHATTER_MATS[matName];
  const pieces=Math.max(3,Math.min(16,Math.round(+cfg.pieces||mat.pieces)));
  const gravity=Math.max(0,Math.min(1.5,cfg.gravity==null?mat.gravity:+cfg.gravity));
  const bounce=Math.max(0,Math.min(.92,cfg.bounce==null?mat.bounce:+cfg.bounce));
  const spin=Math.max(0,Math.min(4,cfg.spin==null?mat.spin:+cfg.spin));
  const bw=Math.max(8,x1-x0),bh=Math.max(8,y1-y0);
  let cols,rows;
  if(matName==='wood'){cols=Math.min(4,Math.max(2,Math.ceil(Math.sqrt(pieces*0.65))));rows=Math.ceil(pieces/cols);}
  else {cols=Math.ceil(Math.sqrt(pieces));rows=Math.ceil(pieces/cols);}
  let idx=0;
  for(let r=0;r<rows;r++)for(let c=0;c<cols&&idx<pieces;c++,idx++){
    const ax=x0+(bw*c)/cols,bx=x0+(bw*(c+1))/cols,ay=y0+(bh*r)/rows,by=y0+(bh*(r+1))/rows;
    const pcx=(ax+bx)/2,pcy=(ay+by)/2,hw=(bx-ax)/2,hh=(by-ay)/2;
    let poly;
    if(matName==='glass'){
      const cut=Math.min(hw,hh)*(0.22+0.08*((idx*7)%3));
      if((c+r)%2===0)poly=[[-hw,-hh],[hw-cut,-hh],[hw,-hh+cut],[hw,hh],[hw-cut,hh],[hw,hh-cut],[-hw,hh]];
      else poly=[[-hw,-hh],[hw,-hh],[hw,hh],[ -hw+cut,hh],[ -hw,hh-cut],[-hw,-hh+cut]];
    }else if(matName==='wood'){
      const taper=Math.min(hw*0.22,6);
      poly=[[-hw-taper,-hh],[hw,-hh],[hw+taper,hh],[-hw,hh]];
    }else{
      poly=[[-hw,-hh*0.82],[-hw*0.25,-hh],[hw*0.78,-hh*0.9],[hw,-hh*0.15],[hw*0.72,hh],[-hw*0.15,hh],[-hw,hh*0.35]];
    }
    const ang=Math.atan2(pcy-cy,pcx-cx);
    parts.push({poly,cx:pcx,cy:pcy,vx:Math.cos(ang)*mat.speed*mat.spread+(c-(cols-1)/2)*0.12,vy:Math.sin(ang)*mat.speed*0.8*mat.spread-2.2,spin:(idx%2?1:-1)*mat.spread*(0.02+0.004*idx)});
  }
  const td=shardTexDefaults(matName);
  const texPattern=SHATTER_TEX_PATTERNS.indexOf(cfg.texPattern)>=0?cfg.texPattern:td.texPattern;
  const texStrength=(cfg.texStrength==null)?td.texStrength:Math.max(0,Math.min(1,+cfg.texStrength));
  const texTint=(cfg.texTint&&/^#[0-9a-fA-F]{3,8}$/.test(String(cfg.texTint)))?String(cfg.texTint):td.texTint;
  DEEP.live.push({layer:li,fi:cur.f,src:src.toDataURL(),_canvas:src,parts,phys:{gravity,bounce,spin,fade:0.03,material:matName,collide:cfg.collide!==false,texPattern,texStrength,texTint}});
  sync();render();flash((useEdge?'Live shatter fractured along detected window edge':'Live shatter fractured')+' ('+mat.label+', '+parts.length+' shards)');
};
drawLive=function(c,fi){
  DEEP.live.forEach(b=>{
    const src=b._canvas,t=fi-b.fi;if(!src||t<0)return;
    const ph=Object.assign({gravity:.18,bounce:.55,spin:1,fade:.035,collide:true},b.phys||{});
    const collided=(ph.collide!==false&&b.parts.length>1)?shatterCollideStep(b.parts,t,ph,{w:c.canvas?c.canvas.width:W,h:c.canvas?c.canvas.height:H}):null;
    b.parts.forEach((p,idx)=>{
      const st=collided&&collided.states[idx]?collided.states[idx]:shatterStep(p,t,ph);
      c.save();c.translate(st.x,st.y);c.rotate(st.rot);c.beginPath();p.poly.forEach(([px,py],k)=>k?c.lineTo(px,py):c.moveTo(px,py));c.closePath();c.clip();
      c.globalAlpha=Math.max(.12,1-t*(ph.fade||.035));c.drawImage(src,-p.cx,-p.cy);
      try{drawShardTexture(c,p,ph,idx,t);}catch(_){}
      c.restore();
    });
  });
};
window.__upgradeDeepDraw=drawLive;
// Re-bind: the button captured the original liveShatter in 12-deep-parity.js
// before this override existed, so the edge-aware version was unreachable.
{const b=$('liveShatter');if(b)b.onclick=liveShatter;}

/* 3.2 multi-pass bloom (off by default, threshold + quality controls) */
function applyBloom(ctx){
  if(!GF.bloom)return;
  try{
    const w=ctx.canvas.width,h=ctx.canvas.height;
    const q=(GF.bloomQuality==='low'||GF.bloomQuality==='high')?GF.bloomQuality:'medium';
    const div=q==='high'?3:4;
    const b=mk();b.width=Math.max(1,Math.floor(w/div));b.height=Math.max(1,Math.floor(h/div));
    const bx=b.getContext('2d');bx.drawImage(ctx.canvas,0,0,b.width,b.height);
    const thr=Math.max(0,Math.min(.95,+GF.bloomThreshold||0));
    const glowMask=!!GF.bloomGlowMask;
    if(thr>0||glowMask){
      const id=bx.getImageData(0,0,b.width,b.height),d=id.data;
      for(let i=0;i<d.length;i+=4){
        const l=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255;
        const glow=Math.min(1,Math.max(d[i],d[i+1],d[i+2])/255*1.5);
        const val=glowMask?glow:l;
        if(thr>0&&val<thr){d[i]=0;d[i+1]=0;d[i+2]=0;d[i+3]=0;}
      }
      bx.putImageData(id,0,0);
    }
    const passes=q==='low'?[[.26,10]]:q==='high'?[[.22,10],[.14,22],[.09,34]]:[[.22,10],[.12,22]];
    ctx.save();ctx.globalCompositeOperation='screen';
    for(const [a,r] of passes){ctx.globalAlpha=a;ctx.filter='blur('+r+'px)';ctx.drawImage(b,0,0,w,h);}
    ctx.filter='none';
    if(q==='high'){ctx.globalAlpha=.07;ctx.drawImage(ctx.canvas,0,0);}
    else if(q==='medium'){ctx.globalAlpha=.06;ctx.drawImage(ctx.canvas,0,0);}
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
bind('autoSmearToggle',()=>{GF.autoSmear=!GF.autoSmear;$('autoSmearToggle').textContent=GF.autoSmear?'Smear: on':'Smear: off';flash(GF.autoSmear?'Automatic smears on':'Automatic smears off')});
function gapBloomSync(){
  const b=$('bloomToggle');if(b)b.textContent=GF.bloom?'Bloom: on':'Bloom: off';
  const t=$('bloomThreshold');if(t&&String(t.value)!==String(Math.round((+GF.bloomThreshold||0)*100)))t.value=String(Math.round((+GF.bloomThreshold||0)*100));
  const q=$('bloomQuality');if(q&&String(q.value)!==String(GF.bloomQuality||'medium'))q.value=GF.bloomQuality||'medium';
  const gm=$('bloomGlowMask');if(gm&&gm.checked!==!!GF.bloomGlowMask)gm.checked=!!GF.bloomGlowMask;
  const a=$('autoSmearToggle');if(a)a.textContent=GF.autoSmear?'Smear: on':'Smear: off';
}
bind('bloomToggle',()=>{GF.bloom=!GF.bloom;gapBloomSync();render();flash(GF.bloom?'Bloom on':'Bloom off')});
const bloomThrEl=$('bloomThreshold');
if(bloomThrEl)bloomThrEl.oninput=e=>{if(window.__procBlock&&window.__procBlock()){gapBloomSync();return}const v=+e.target.value;if(Number.isFinite(v))GF.bloomThreshold=Math.max(0,Math.min(.95,v/100));render();};
const bloomQEl=$('bloomQuality');
if(bloomQEl)bloomQEl.onchange=e=>{if(window.__procBlock&&window.__procBlock()){gapBloomSync();return}const v=String(e.target.value);GF.bloomQuality=['low','medium','high'].indexOf(v)>=0?v:'medium';render();flash('Bloom quality: '+GF.bloomQuality);};
const bloomGlowEl=$('bloomGlowMask');
if(bloomGlowEl)bloomGlowEl.onchange=e=>{if(window.__procBlock&&window.__procBlock()){gapBloomSync();return}GF.bloomGlowMask=!!e.target.checked;render();flash(GF.bloomGlowMask?'Bloom mask: HDR glow channel':'Bloom mask: luminance threshold');};
bind('poseStepToggle',poseStepToggle);
bind('dualFps',dualTrackToggle);
bind('smearBrushBtn',()=>setTool('smear'));
window.__gapState=()=>GF;
window.__gapBloomSync=gapBloomSync;
const _gapCommit=window.__upgradeCommit;
if(typeof _gapCommit==='function')window.__upgradeCommit=s=>{_gapCommit(s);if(s){s.up=Object.assign(s.up||{},{gap:{bloom:!!GF.bloom,bloomThreshold:+GF.bloomThreshold||0,bloomQuality:GF.bloomQuality||'medium',bloomGlowMask:!!GF.bloomGlowMask,autoSmear:GF.autoSmear!==false}});}};
const _gapEnter=window.__upgradeEnter;
if(typeof _gapEnter==='function')window.__upgradeEnter=d=>{
  _gapEnter(d||{});const g=(d&&d.gap)||{};
  GF.bloom=!!g.bloom;const th=+g.bloomThreshold;GF.bloomThreshold=Number.isFinite(th)?Math.max(0,Math.min(.95,th)):0;
  GF.bloomQuality=['low','medium','high'].indexOf(g.bloomQuality)>=0?g.bloomQuality:'medium';GF.bloomGlowMask=!!g.bloomGlowMask;GF.autoSmear=g.autoSmear!==false;
  gapBloomSync();
};
const _gapReset=window.__upgradeReset;
if(typeof _gapReset==='function')window.__upgradeReset=()=>{_gapReset();GF.bloom=false;GF.bloomThreshold=0;GF.bloomQuality='medium';GF.bloomGlowMask=false;GF.autoSmear=true;gapBloomSync();};
const _gapSync=window.__upgradeSync;
if(typeof _gapSync==='function')window.__upgradeSync=()=>{_gapSync();gapBloomSync();};
gapBloomSync();
