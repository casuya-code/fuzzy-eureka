let W=960,H=540;const cv=document.getElementById('cv'),cx=cv.getContext('2d'),$=id=>document.getElementById(id);
const directorCoach=window.AvADirectorCoach?new window.AvADirectorCoach():null;
window._avaDirectorCoach=directorCoach;
let directorTool='',directorPose='',directorMotion='';
const mk=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c};
let LM=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0}],frames=[],cur={f:0,l:1},tool='brush',color='#16202b',size=6,smooth=.4,playing=false,bg='#ffffff',hist=[],redo=[],timer=0;
const defRig=(sc=1)=>{const cx=W/2,cy=H/2,s=Math.min(W,H)*0.18*sc;return{stroke:'#16202b',width:6,head:'solid',scale:sc,j:{head:{x:cx,y:cy-s*1.55},neck:{x:cx,y:cy-s*1.05},spineCtrl:{x:cx,y:cy-s*0.55},hip:{x:cx,y:cy-s*0.1},lSh:{x:cx-s*0.35,y:cy-s*0.95},rSh:{x:cx+s*0.35,y:cy-s*0.95},lEl:{x:cx-s*0.75,y:cy-s*0.45},rEl:{x:cx+s*0.75,y:cy-s*0.45},lHa:{x:cx-s*0.95,y:cy+s*0.05},rHa:{x:cx+s*0.95,y:cy+s*0.05},lKn:{x:cx-s*0.25,y:cy+s*0.65},rKn:{x:cx+s*0.25,y:cy+s*0.65},lFo:{x:cx-s*0.35,y:cy+s*1.35},rFo:{x:cx+s*0.35,y:cy+s*1.35}},prop:null}};
const cpins=p=>p?Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{x:v.x,y:v.y}])):null;
const rigCopy=r=>{const o={stroke:r.stroke,width:r.width,head:r.head,scale:r.scale||1,stretch:r.stretch??1,pins:cpins(r.pins),j:Object.fromEntries(Object.entries(r.j).map(([k,v])=>[k,{x:v.x,y:v.y}])),prop:r.prop?{...r.prop}:null}; if(r.j.spineCtrl&&!o.j.spineCtrl){o.j.spineCtrl={x:r.j.spineCtrl.x,y:r.j.spineCtrl.y}} return o};
const rigLerp=(a,b,t)=>{const o=rigCopy(a);for(const k in o.j){const bj=b.j[k]||a.j[k];o.j[k].x=a.j[k].x+(bj.x-a.j[k].x)*t;o.j[k].y=a.j[k].y+(bj.y-a.j[k].y)*t}o.stroke=b.stroke||a.stroke;o.width=b.width||a.width;o.head=b.head||a.head;o.scale=(a.scale||1)+((b.scale||1)-(a.scale||1))*t;o.stretch=(a.stretch??1)+((b.stretch??1)-(a.stretch??1))*t;o.pins=cpins(b.pins||a.pins);return o};
const isRig=i=>LM[i]&&LM[i].type==='rig';
function rigPoseFor(fi,li){const L=LM[li];if(!L||L.type!=='rig')return null;fi=Math.max(0,Math.floor(+fi||0));const f=frames[fi];if(f&&f.rig&&f.rig[li])return f.rig[li]; // find nearest previous key
for(let i=fi-1;i>=0;i--){if(frames[i]&&frames[i].rig&&frames[i].rig[li])return frames[i].rig[li]}
return L.rig}
function setRigPose(fi,li,pose){if(!frames[fi].rig)frames[fi].rig={};frames[fi].rig[li]=rigCopy(pose)}
function ensureRigFrame(f){if(!f.rig)f.rig={};LM.forEach((m,i)=>{if(m.type==='rig'&&!f.rig[i])f.rig[i]=rigCopy(m.rig)})}
const newFrame=()=>{const f={c:LM.map(mk),h:window.__upgradeHold?window.__upgradeHold():1,v:{},rig:{}};LM.forEach((m,i)=>{if(m.type==='rig')f.rig[i]=rigCopy(m.rig)});return f};frames.push(newFrame());
const TOOLS=[['vec','Vector','V'],['brush','Brush','B'],['eraser','Eraser','E'],['fill','Fill','G'],['line','Line','L'],['rect','Box','R'],['ell','Ellipse','O'],['text','Text','X'],['move','Move','M'],['rot','Rotate','T'],['scl','Scale','S'],['lasso','Lasso','A'],['stamp','Stamp','P'],['beam','Beam','Y']];
$('tools').innerHTML=TOOLS.map(t=>`<button class="tb" data-t="${t[0]}">${t[1]}<i>${t[2]}</i></button>`).join('');
['#16202b','#ffffff','#e5484d','#f5a524','#f7d84a','#46a758','#3e9fe8','#6e56cf','#ff8fb1','#8b5e3c','#8d99a6','#2fd1c5'].forEach(c=>{const s=document.createElement('span');s.style.background=c;s.onclick=()=>{color=c; const col=$('col'); if(col) col.value=c;}; const sw=$('sw'); if(sw) sw.append(s);});
const _col=$('col'); if(_col) _col.oninput=e=>color=e.target.value;
const _sz=$('sz'); if(_sz) _sz.oninput=e=>{size=+e.target.value; const v=$('szv'); if(v) v.textContent=size};
const _sm=$('sm'); if(_sm) _sm.oninput=e=>smooth=e.target.value/100;
function setTool(t){
  // Accept only known tools; ignore unknown values to avoid stuck UI state.
  const known = (typeof TOOLS!=='undefined' && TOOLS.some(x=>x[0]===t)) || t==='smear';
  if(!known) return;
  tool=t;
  if(window.__flipbookBooted)requestAnimationFrame(()=>render());
  document.querySelectorAll('.tb').forEach(b=>b.classList.toggle('on',b.dataset.t==t));
  const smearBtn=document.getElementById('smearBrushBtn');
  if(smearBtn) smearBtn.classList.toggle('on', t==='smear');
}
document.querySelectorAll('.tb').forEach(b=>b.onclick=()=>setTool(b.dataset.t));setTool('brush');
function dismissEmptyHint(){const hint=$('emptyHint');if(hint)hint.classList.add('hidden')}
let stretchedJoints=pose=>{
  const j=Object.fromEntries(Object.entries(pose.j).map(([k,v])=>[k,{x:v.x,y:v.y}]));
  const stretch=pose.stretch??1;
  if(stretch===1)return j;
  const applyStretch=(base,end)=>{
    const dx=end.x-base.x,dy=end.y-base.y,len=Math.hypot(dx,dy);
    const ratio=(len*stretch)/Math.max(len,0.001);
    end.x=base.x+dx*ratio;end.y=base.y+dy*ratio;
  };
  applyStretch(j.neck,j.lEl);applyStretch(j.lEl,j.lHa);
  applyStretch(j.neck,j.rEl);applyStretch(j.rEl,j.rHa);
  applyStretch(j.hip,j.lKn);applyStretch(j.lKn,j.lFo);
  applyStretch(j.hip,j.rKn);applyStretch(j.rKn,j.rFo);
  return j;
};
function drawRig(c,pose,opts={}){
  const j=stretchedJoints(pose),sw=pose.width||6,sc=pose.scale||1;
  const bone=(a,b)=>{c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()};
  const limb=(a,b,d)=>{ // smooth curved limb through joint b
    c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo(b.x,b.y,d.x,d.y);c.stroke();
  };
  c.save();
  c.lineCap='round';c.lineJoin='round';c.strokeStyle=pose.stroke||'#16202b';c.lineWidth=sw;
  if(opts.glow||LM.glowTmp){c.shadowColor=opts.glowC||'#7df9ff';c.shadowBlur=opts.glow||8}
  // spine (quadratic Bézier with control point)
  c.beginPath();c.moveTo(j.head.x,j.head.y);c.quadraticCurveTo(j.neck.x,j.neck.y,j.spineCtrl.x,j.spineCtrl.y);c.quadraticCurveTo(j.spineCtrl.x,j.spineCtrl.y,j.hip.x,j.hip.y);c.stroke();
  // spine control handle (draggable)
  c.shadowBlur=0;c.fillStyle=opts.handle||pose.handle?'#ff6b6b':'rgba(255,107,107,0.8)';
  if(opts.handle||pose.handle){c.beginPath();c.arc(j.spineCtrl.x,j.spineCtrl.y,Math.max(4,sw*0.65),0,Math.PI*2);c.fill();c.strokeStyle='#ff6b6b';c.stroke()}
  // arms (curved through elbow)
  bone(j.neck,j.lSh);limb(j.lSh,j.lEl,j.lHa);
  bone(j.neck,j.rSh);limb(j.rSh,j.rEl,j.rHa);
  // legs (curved through knee)
  limb(j.hip,j.lKn,j.lFo);
  limb(j.hip,j.rKn,j.rFo);
  // head
  const hr=12*sc;
  c.beginPath();c.arc(j.head.x,j.head.y,hr,0,Math.PI*2);
  if(pose.head==='ring'){c.stroke()} else {c.fillStyle=pose.stroke||'#16202b';c.fill();c.strokeStyle=pose.stroke||'#16202b';c.stroke()}
  // joints
  c.shadowBlur=0;const pts=['neck','spineCtrl','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'];
  c.fillStyle=opts.handle?'#ff6b6b':'rgba(0,0,0,0)';
  if(opts.handle){for(const k of pts){c.beginPath();c.arc(j[k].x,j[k].y,Math.max(3,sw*0.55),0,Math.PI*2);c.fill()}}
  c.restore();
}
function drawRigProp(c,pose){
  const p=pose.prop;if(!p||!PROPS[p.id])return;
  const pr=PROPS[p.id],w=pr.c.width,h=pr.c.height;
  const j=stretchedJoints(pose),hand=j[p.socket||'rHa']||j.rHa; const sc2=(p.size||0.3);
  const k=(sc2*H)/Math.max(w,h);
  // initialize physics state if released
  if(p.released){if(!p.init){p.pos={x:hand.x,y:hand.y}; p.v=p.v||{x:0,y:0}; p.rotSpin=0; p.t=0; p.init=true}} else {p.pos={x:hand.x,y:hand.y}; p.t=0;}
  // deterministic frame-based arc for rendering/export/scrub (fallback to live pos during playback ticks)
  let pos = p.pos;
  if(p.released && p.arc && window.AvAMotionPaths){
    const fi = (typeof window._renderFrame==='number') ? window._renderFrame : cur.f;
    const rf = (p.releaseFrame!=null ? p.releaseFrame : cur.f);
    const t = Math.max(0, Math.min(1, (fi - rf) / Math.max(1, p.arc.dur || 24)));
    pos = window.AvAMotionPaths.parabolicArc(t, p.arc.x0, p.arc.y0, p.arc.x1, p.arc.y1, p.arc.h);
  }
  c.save();c.translate(pos.x,pos.y);
  // if pivot set, translate origin to pivot point before rotating
  if(p.pivot){c.translate(p.pivot.x*w/2,p.pivot.y*h/2)}
  c.rotate(((p.rot||0) + (p.rotSpin||0)*0.5)*Math.PI/180);
  // draw pivot/anchor dot if set
  if(p.pivot && !p.released){c.fillStyle='#ff6b6b';c.beginPath();c.arc(0,0,6,0,Math.PI*2);c.fill();c.strokeStyle='#fff';c.lineWidth=1;c.stroke()}
  c.scale(p.flip?-k:k,k);
  c.drawImage(pr.c,-w/2,-h/2);
  c.restore();
}
function compose(fr,c,opts={}){
  const _tlEngine=window.AvaTimeline;
  const _sc=(typeof SC!=='undefined'&&SC)?((SC[si]&&SC[si].LM===LM)?SC[si]:(SC.find(sc=>sc.LM===LM)||SC[si])):null;
  const _tlScene=(opts&&opts.layerTimeline)||(_sc&&_sc.layerTimeline)||null;
  const _tf=(opts&&typeof opts.tFloat==='number')?opts.tFloat:((typeof cur!=='undefined'&&cur&&typeof cur.f==='number')?cur.f:0);
  LM.forEach((m,i)=>{
    if(!m.v)return;c.save();
    const _tp=(_tlScene&&_tlEngine)?_tlEngine.sampleLayer(_tlScene,i,_tf):null;
    const _tMat=(_tp&&m.type!=='rig'&&_tlEngine.hasTransformProps(_tp.props))?_tlEngine.propsToMatrix(_tp.props):null;
    const _alphaMul=(_tp&&_tp.props&&typeof _tp.props.opacity==='number')?_tp.props.opacity:1;
    const _baseAlpha=(m.o==null?1:+m.o)*_alphaMul;
    c.globalAlpha=_baseAlpha;
    const pOff=window.__upgradeParentOffset?window.__upgradeParentOffset(i,fr,m):[0,0],ox0=pOff[0],oy0=pOff[1];
    c.globalCompositeOperation = m.blend || 'source-over';
    const glow=m.glow||0; if(glow>0){c.shadowColor=m.glowC||'#7df9ff';c.shadowBlur=glow}
    const blur = +m.blur||0;
    const chrom = +m.chroma||0;
    const drawLayerBase = (target, ox=ox0, oy=oy0)=>{
      if(window.__upgradeDrawLayer&&window.__upgradeDrawLayer(target,c,m,i,fr,ox,oy))return;
      if(m.type==='rig'){
        const pose=(fr.rig&&fr.rig[i])||m.rig; if(pose){
          target.save(); if(ox||oy) target.translate(ox,oy);
          drawRig(target,pose,{glow:glow,glowC:m.glowC,_li:i}); drawRigProp(target,pose);
          target.restore();
        }
      } else {
        const q=m.s&&m.sc?m.sc:fr.c[i],t=_tMat||q._t;
        if(t){target.save();target.transform(t[0],t[1],t[2],t[3],t[4]+ox,t[5]+oy); target.drawImage(q,0,0); target.restore()}
        else target.drawImage(q,ox,oy);
      }
    };
    if(blur>0) c.filter = `blur(${blur}px)`;
    if(chrom>0){
      // simple chromatic aberration: render layer once, then tint-offset copies
      const tmp=mk(), tx=tmp.getContext('2d');
      drawLayerBase(tx);
      const makeTint=(rgba)=>{
        const t2=mk(),x2=t2.getContext('2d'); x2.drawImage(tmp,0,0); x2.globalCompositeOperation='source-in'; x2.fillStyle=rgba; x2.fillRect(0,0,W,H); return t2;
      };
      const red=makeTint('rgba(255,0,80,0.9)');
      const cyan=makeTint('rgba(0,200,255,0.9)');
      c.globalAlpha = _baseAlpha * 0.85; c.drawImage(red,-chrom,0);
      c.drawImage(cyan,chrom,0);
      c.globalAlpha = _baseAlpha; c.drawImage(tmp,0,0);
    } else {
      drawLayerBase(c);
    }
    c.filter='none';
    c.restore();
  });
  c.globalAlpha=1; c.globalCompositeOperation='source-over';
}
const T=mk(),tc=T.getContext('2d');
function ghost(fr,col,a,idx){tc.globalCompositeOperation='source-over';tc.clearRect(0,0,W,H);compose(fr,tc,{tFloat:typeof idx==='number'?idx:undefined});tc.globalCompositeOperation='source-in';tc.fillStyle=col;tc.fillRect(0,0,W,H);cx.globalAlpha=a;cx.drawImage(T,0,0);cx.globalAlpha=1}
function renderAvaFx(ctx){try{const fx=window._avaFx; if(!fx||busy) return; const active=(fx.particles&&fx.particles.length)||(fx.shockwaves&&fx.shockwaves.length)||(fx.shakeIntensity>0); if(!active) return; fx.update(); fx.render(ctx); if(!playing && !busy && active && !window._avaFxRaf){ window._avaFxRaf=1; requestAnimationFrame(()=>{ window._avaFxRaf=0; if(!playing && !busy) render(0); }); } }catch(e){} }
function render(noOnion){window._renderFrame=cur.f; cx.save();cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cv.width,cv.height);cx.restore();
cx.fillStyle=bg;cx.fillRect(0,0,W,H);
if(REF&&!playing&&!busy&&!noOnion){cx.globalAlpha=$('rop').value/100;cx.drawImage(REF,0,0);cx.globalAlpha=1}
const n=+$('on').value;
if(!noOnion&&!playing)for(let k=n;k>=1;k--){const a=.32-.08*(k-1);if(frames[cur.f-k])ghost(frames[cur.f-k],'#2b8cff',a,cur.f-k);if(frames[cur.f+k])ghost(frames[cur.f+k],'#ff4d4d',a,cur.f+k)}
// initialize released prop physics state (integration happens during playback tick)
if(Array.isArray(frames)){const f=frames[cur.f]; const rp=f&&f.rig&&f.rig[cur.l]; const p=rp&&rp.prop; if(p&&p.released&&!p.init){p.pos=p.pos||{x:0,y:0}; p.v=p.v||{x:0,y:0}; p.rotSpin=p.rotSpin||0; p.t=p.t||0; p.init=true;}}
// compose the current frame
compose(frames[cur.f],cx,{tFloat:cur.f});if(window.__upgradeDraw)window.__upgradeDraw(cx,cur.f);
if(!noOnion&&!playing&&!busy&&isRig(cur.l)&&LM[cur.l].v){const pose=rigPoseFor(cur.f,cur.l); if(pose){drawRigHandles(cx,pose)}}
if(!noOnion&&!playing&&!busy&&(tool=='rot'||tool=='scl')&&!isRig(cur.l)){cx.save();cx.strokeStyle='#ff3b6b';cx.lineWidth=2;cx.beginPath();cx.arc(pivot.x,pivot.y,10,0,7);cx.moveTo(pivot.x-18,pivot.y);cx.lineTo(pivot.x+18,pivot.y);cx.moveTo(pivot.x,pivot.y-18);cx.lineTo(pivot.x,pivot.y+18);cx.stroke();cx.restore()}
if(!noOnion&&!playing&&!busy&&CAM.length){const c=camAt(cur.f),w=W/c.z,h=H/c.z;cx.save();cx.strokeStyle='#ffc400';cx.lineWidth=3;cx.setLineDash([10,6]);cx.translate(c.x,c.y);cx.rotate(((c.a||0)*Math.PI)/180);cx.strokeRect(-w/2,-h/2,w,h);cx.restore()}
if(!playing&&!busy)capDraw(cx,CAPS,cur.f);
drawFlash(cx);
// draw beams for current frame
const beams=FLASHES.filter(b=>b.f===cur.f&&b.beam);
if(beams.length){
  beams.forEach(b=>{
    const{start,end}=b.beam;
    cx.save();cx.strokeStyle=b.c||'#7df9ff';cx.lineWidth=4;cx.shadowColor=b.c||'#7df9ff';cx.shadowBlur=15;
    cx.beginPath();cx.moveTo(start.x,start.y);cx.lineTo(end.x,end.y);cx.stroke();
    cx.lineWidth=2;cx.shadowBlur=0;cx.globalAlpha=0.5;cx.stroke();cx.restore();
  })
}
if(drw&&drw.beam&&drw.s&&drw.e){
  cx.save();cx.strokeStyle='#7df9ff';cx.lineWidth=3;cx.shadowColor='#7df9ff';cx.shadowBlur=12;
  cx.beginPath();cx.moveTo(drw.s.x,drw.s.y);cx.lineTo(drw.e.x,drw.e.y);cx.stroke();cx.restore();
}
renderAvaFx(cx);
if(!playing&&!busy&&directorCoach){
  directorCoach.renderGuideOverlay(cx);
  if(directorCoach.enabled&&(directorCoach.currentStep||directorCoach.confirmationUntil>performance.now())&&!window._avaCoachRaf){
    window._avaCoachRaf=1;
    requestAnimationFrame(()=>{window._avaCoachRaf=0;if(!playing&&!busy&&directorCoach.enabled&&(directorCoach.currentStep||directorCoach.confirmationUntil>performance.now()))render(0)});
  }
}
}
function thumb(i){const el=$('tl').children[i];if(!el)return;const c=el.querySelector('canvas'),x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);x.setTransform(c.width/W,0,0,c.width/W,0,0);compose(frames[i],x,{tFloat:i})}
/* Recomposing every timeline thumbnail inside a click handler was the main cause of slow
   INP on projects with many frames. Paint them in small animation-frame batches instead. */
let _thumbQ=new Set(),_thumbRaf=0,_tlVisible=-1,_tlSig='',_framesRef=null;
function markThumb(i){_thumbQ.add(i);if(!_thumbRaf)_thumbRaf=requestAnimationFrame(flushThumbs)}
function markAllThumbs(){for(let i=0;i<frames.length;i++)_thumbQ.add(i);if(!_thumbRaf)_thumbRaf=requestAnimationFrame(flushThumbs)}
function flushThumbs(){
  _thumbRaf=0;
  const end=performance.now()+7;
  while(_thumbQ.size){
    const i=_thumbQ.values().next().value;_thumbQ.delete(i);
    if(i>=0&&i<frames.length)thumb(i);
    if(performance.now()>=end)break;
  }
  if(_thumbQ.size)_thumbRaf=requestAnimationFrame(flushThumbs);
}
function buildTL(){
  camUI();
  const t=$('tl');
  const full=t.children.length!==frames.length||t.dataset.tw!==String(W)||t.dataset.th!==String(H)||frames!==_framesRef;
  if(full){
    t.innerHTML='';t.dataset.tw=String(W);t.dataset.th=String(H);_tlVisible=-1;_framesRef=frames;
    const tw=W>=H?112:Math.round(63*W/H),th=W>=H?Math.round(112*H/W):63;
    frames.forEach((f,i)=>{
      const d=document.createElement('div');d.className='fr';
      const c=document.createElement('canvas');c.width=tw;c.height=th;
      const mk=document.createElement('div');mk.className='fmark';
      const sp=document.createElement('span');sp.className='fspan';
      const ky=document.createElement('span');ky.className='fkey';
      const cm=document.createElement('span');cm.className='fcam';
      const tk=document.createElement('span');tk.className='ftk';
      mk.append(sp,ky,cm,tk);
      const lab=document.createElement('span');lab.className='frlab';
      d.append(c,mk,lab);d._fm={mk,sp,ky,cm,tk};d._lab=lab;
      d.onclick=()=>{if(playing)stop();cur.f=i;sync()};
      t.append(d)
    });
  }
  const sig=frames.length+'|'+bg+'|'+LM.map(m=>[m.n,m.v,m.o,!!m.s,m.type,m.blend,m.blur,m.chroma,m.glow,m.glowC,JSON.stringify(m.rig||null)].join('~')).join(';');
  if(full||sig!==_tlSig){markAllThumbs();_tlSig=sig}
  frames.forEach((f,i)=>{const d=t.children[i];if(!d)return;const cls='fr'+(i==cur.f?' cur':'');if(d.className!==cls)d.className=cls;const label=`${i+1}${f.h>1?' ×'+f.h:''}${CAM.some(k=>k.f==i)?' ◉':''}${FX.some(c=>c.f==i)?' ♪':''}`;const n=d._lab||d.lastChild;if(n){if(n.nodeType===3){if(n.nodeValue!==label)n.nodeValue=label}else if(n.textContent!==label)n.textContent=label}d.title=`Frame ${i+1}`});
  $('info').textContent=`Frame ${cur.f+1}/${frames.length} · ${(frames.reduce((s,f)=>s+f.h,0)/(+$('fps').value||12)).toFixed(1)}s`;
  const sc=$('scrub');if(sc){sc.max=frames.length;sc.value=cur.f+1}
  if(_tlVisible!==cur.f){const s=t.children[cur.f];s&&s.scrollIntoView({block:'nearest',inline:'nearest'});_tlVisible=cur.f}
  if(window.__timelineAfterBuild)try{window.__timelineAfterBuild()}catch(e){}
  /* Feature hooks run inside buildTL itself so handlers that captured the original
     reference (bound in 07/08 before 14 loads) still get them. */
  if(window.__gapDecorateTL)try{window.__gapDecorateTL()}catch(e){}
  if(directorCoach&&directorCoach.steps.length)renderDirectorChecklist();else updateCoachHighlights()
}
function buildLY(){
  const L=$('lys');
  const active=document.activeElement;
  const keepName = active && active.tagName==='INPUT' && active.dataset && active.dataset.layerName!=null ? {i:+active.dataset.layerName, start:active.selectionStart, end:active.selectionEnd} : null;
  L.innerHTML='';[...LM.keys()].reverse().forEach(i=>{const m=LM[i],d=document.createElement('div');d.className='ly'+(i==cur.l?' cur':'');
  const e=document.createElement('button');e.textContent=m.v?'\u25cf':'\u25cb';e.title='Show or hide';e.onclick=ev=>{ev.stopPropagation();m.v=!m.v;buildLY();render();frames.forEach((_,k)=>thumb(k))};
  const n=document.createElement('input');n.type='text';n.value=m.n;n.title='Layer name (click to rename)';n.placeholder='Layer name';n.dataset.layerName=String(i);
    n.onclick=ev=>ev.stopPropagation();
    n.onpointerdown=ev=>ev.stopPropagation();
    n.onmousedown=ev=>ev.stopPropagation();
    n.ontouchstart=ev=>ev.stopPropagation();
    n.onkeydown=ev=>{ev.stopPropagation(); if(ev.key==='Enter'){ev.preventDefault(); n.blur();}};
    n.oninput=()=>{m.n=n.value;save();};
    n.onchange=()=>{m.n=n.value;save();};
    n.onblur=()=>{m.n=n.value;save();};
    n.onfocus=()=>{cur.l=i;[...L.children].forEach(c=>c.classList.remove('cur'));d.classList.add('cur');syncRigUI()};
  const o=document.createElement('input');o.type='range';o.min=5;o.max=100;o.value=m.o*100;o.onclick=ev=>ev.stopPropagation();o.oninput=()=>{m.o=o.value/100;render();frames.forEach((_,k)=>thumb(k))};
  const hb=document.createElement('button');hb.textContent=m.type==='rig'?'R':'H';hb.title=m.type==='rig'?'Rig layer': 'Hold: show this drawing in every frame';hb.className=m.s?'on':'';hb.onclick=ev=>{ev.stopPropagation();if(m.type==='rig'){cur.l=i;buildLY();syncRigUI();return}toggleHold(i)};d.onclick=(ev)=>{ if(ev.target && (ev.target.tagName==='INPUT' || ev.target.tagName==='BUTTON' || ev.target.closest('input,button'))) return; cur.l=i;buildLY();syncRigUI()};d.append(e,n,hb,o);L.append(d)});
  syncRigUI();
  const lb=$('lblend'); if(lb && LM[cur.l]) lb.value=LM[cur.l].blend||'source-over';
  const mb=$('mblur'); if(mb && LM[cur.l]) mb.value=+(LM[cur.l].blur||0);
  const cb=$('chroma'); if(cb && LM[cur.l]) cb.value=+(LM[cur.l].chroma||0);
  if(keepName){
    const inp=L.querySelector('input[data-layer-name="'+keepName.i+'"]');
    if(inp){ inp.focus({preventScroll:true}); try{ inp.setSelectionRange(keepName.start, keepName.end); }catch(e){} }
  }
  if(window.__timelineAfterBuild)try{window.__timelineAfterBuild()}catch(e){}
}
let _wt=0;function isEditingLayerName(){const a=document.activeElement; return !!(a && a.tagName==='INPUT' && a.dataset && a.dataset.layerName!=null);}
function scheduleWave(){clearTimeout(_wt);_wt=setTimeout(()=>{const run=()=>{drawWave().catch(()=>{});if(typeof warmHit==='function')warmHit()};if(window.requestIdleCallback)requestIdleCallback(run,{timeout:1500});else run();},650)}
function sync(opts={}){
  const keep = !!(opts.keepLayerNameFocus && isEditingLayerName());
  render();buildTL();
  if(!keep) buildLY(); // buildLY preserves caret when a layer-name input is focused
  mouthUI();fxUI();if(window.__upgradeSync)window.__upgradeSync();save();scheduleWave()
}
let Z=1,PX=0,PY=0,pan=null,clip=null,ACX,ASRC,G1,G2,G3;const aud=new Audio(),aud2=new Audio(),aud3=new Audio();
const applyV=()=>{$('wrap').style.transform=`translate(${PX}px,${PY}px) scale(${Z})`};
$('stage').addEventListener('wheel',e=>{e.preventDefault();const r=$('wrap').getBoundingClientRect(),a0=r.left+r.width/2,b0=r.top+r.height/2,nz=Math.min(8,Math.max(.25,Z*(e.deltaY<0?1.15:1/1.15))),ux=(e.clientX-a0)/Z,uy=(e.clientY-b0)/Z;PX+=e.clientX-ux*nz-a0;PY+=e.clientY-uy*nz-b0;Z=nz;applyV()},{passive:false});
$('fit').onclick=()=>{Z=1;PX=PY=0;applyV()};
const clone=f=>{const o={h:f.h,c:f.c.map(c=>{const m=mk();m.getContext('2d').drawImage(c,0,0);if(c._t)m._t=[...c._t];return m}),v:f.v?JSON.parse(JSON.stringify(f.v)):{},rig:f.rig?Object.fromEntries(Object.entries(f.rig).map(([k,v])=>[k,rigCopy(v)])):undefined,fx:f.fx};if(f.poseKey)o.poseKey=f.poseKey;if(window.__upgradeCloneFrame)window.__upgradeCloneFrame(f,o);return o};
const cloneLM = ()=>LM.map(m=>({ ...m, rig:m.rig?rigCopy(m.rig):m.rig }));
$('fc').onclick=()=>{clip=clone(frames[cur.f]);$('info').textContent='Frame copied'};
$('fp').onclick=()=>{if(!clip)return;if(clip.c.length!=LM.length){$('info').textContent='Layer count changed since copy';return}frames.splice(cur.f+1,0,clone(clip));if(window.__timelineFramesInsert)window.__timelineFramesInsert(cur.f+1,1);hist=[];go(cur.f+1)};
$('ab').onclick=()=>$('au').click();
$('au').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(aud.src&&aud.src.startsWith('blob:'))URL.revokeObjectURL(aud.src);const sc=SC[si];aud.src=URL.createObjectURL(f);sc.au=aud.src;sc.auD=await new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x.onerror=()=>r('');x.readAsDataURL(f)});$('info').textContent='Dialogue loaded: '+f.name;save();drawWave();};
async function acx(){if(!ACX){ACX=new AudioContext();ASRC=ACX.createMediaElementSource(aud);G1=ACX.createGain();const _dv=+$('dv').value;G1.gain.value=(Number.isFinite(_dv)?_dv:100)/100;ASRC.connect(G1);G1.connect(ACX.destination);aud2.volume=1;const S2=ACX.createMediaElementSource(aud2);G2=ACX.createGain();G2.gain.value=$('mv').value/100;S2.connect(G2);G2.connect(ACX.destination);aud3.volume=1;const S3=ACX.createMediaElementSource(aud3);G3=ACX.createGain();G3.gain.value=$('fv').value/100;S3.connect(G3);G3.connect(ACX.destination)}await ACX.resume()}
