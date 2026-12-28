let W=960,H=540;const cv=document.getElementById('cv'),cx=cv.getContext('2d'),$=id=>document.getElementById(id);
const directorCoach=window.AvADirectorCoach?new window.AvADirectorCoach():null;
window._avaDirectorCoach=directorCoach;
let directorTool='',directorPose='',directorMotion='';
const mk=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c};
let LM=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0}],frames=[],cur={f:0,l:1},tool='brush',color='#16202b',size=6,smooth=.4,playing=false,bg='#ffffff',hist=[],redo=[],timer=0;
const defRig=(sc=1)=>{const cx=W/2,cy=H/2,s=Math.min(W,H)*0.15*sc;return{stroke:'#16202b',width:6,head:'solid',scale:sc,pole:{lEl:1,rEl:1,lKn:1,rKn:1},j:{head:{x:cx,y:cy-s*1.55},neck:{x:cx,y:cy-s*1.05},spineCtrl:{x:cx,y:cy-s*0.55},hip:{x:cx,y:cy-s*0.1},lSh:{x:cx-s*0.35,y:cy-s*0.95},rSh:{x:cx+s*0.35,y:cy-s*0.95},lEl:{x:cx-s*0.75,y:cy-s*0.45},rEl:{x:cx+s*0.75,y:cy-s*0.45},lHa:{x:cx-s*0.95,y:cy+s*0.05},rHa:{x:cx+s*0.95,y:cy+s*0.05},lKn:{x:cx-s*0.25,y:cy+s*0.65},rKn:{x:cx+s*0.25,y:cy+s*0.65},lFo:{x:cx-s*0.35,y:cy+s*1.35},rFo:{x:cx+s*0.35,y:cy+s*1.35}},prop:null}};
const cpole=(p,j)=>{const d={lEl:1,rEl:1,lKn:1,rKn:1}; if(p&&typeof p==='object'){ for(const k of ['lEl','rEl','lKn','rKn']){ const v=p[k]; d[k]=(v===-1||v==='-1'||v===false)?-1:1; } return d; } if(j){ const map={lEl:['lSh','lEl','lHa'],rEl:['rSh','rEl','rHa'],lKn:['hip','lKn','lFo'],rKn:['hip','rKn','rFo']}; for(const k of ['lEl','rEl','lKn','rKn']){ const [A,B,C]=map[k], a=j[A], b=j[B], c=j[C]; if(!a||!b||!c) continue; const dx=c.x-a.x, dy=c.y-a.y; const cross=dx*(b.y-a.y)-dy*(b.x-a.x); if(Math.abs(cross)>0.001) d[k]=cross>0?1:-1; } } return d;};
const rigCopy=r=>{const o={stroke:r.stroke,width:r.width,head:r.head,scale:r.scale||1,stretch:r.stretch??1,pole:cpole(r.pole,r.j),j:Object.fromEntries(Object.entries(r.j).map(([k,v])=>[k,{x:v.x,y:v.y}])),prop:r.prop?{...r.prop}:null}; if(r.j&&r.j.spineCtrl&&!o.j.spineCtrl){o.j.spineCtrl={x:r.j.spineCtrl.x,y:r.j.spineCtrl.y}} return o};
const rigLerp=(a,b,t)=>{const o=rigCopy(a);for(const k in o.j){const bj=b.j[k]||a.j[k];o.j[k].x=a.j[k].x+(bj.x-a.j[k].x)*t;o.j[k].y=a.j[k].y+(bj.y-a.j[k].y)*t}o.stroke=b.stroke||a.stroke;o.width=b.width||a.width;o.head=b.head||a.head;o.scale=(a.scale||1)+((b.scale||1)-(a.scale||1))*t;o.stretch=(a.stretch??1)+((b.stretch??1)-(a.stretch??1))*t;o.pole=cpole((t<0.5?a.pole:b.pole)||a.pole||b.pole);return o};
const isRig=i=>LM[i]&&LM[i].type==='rig';
function rigPoseFor(fi,li){const L=LM[li];if(!L||L.type!=='rig')return null;const f=frames[fi];if(f.rig&&f.rig[li])return f.rig[li]; // find nearest previous key
for(let i=fi-1;i>=0;i--){if(frames[i].rig&&frames[i].rig[li])return frames[i].rig[li]}
return L.rig}
function setRigPose(fi,li,pose){if(!frames[fi].rig)frames[fi].rig={};frames[fi].rig[li]=rigCopy(pose)}
function ensureRigFrame(f){if(!f.rig)f.rig={};LM.forEach((m,i)=>{if(m.type==='rig'&&!f.rig[i])f.rig[i]=rigCopy(m.rig)})}
const newFrame=()=>{const f={c:LM.map(mk),h:1,rig:{}};LM.forEach((m,i)=>{if(m.type==='rig')f.rig[i]=rigCopy(m.rig)});return f};frames.push(newFrame());
const TOOLS=[['brush','Brush','B'],['eraser','Eraser','E'],['fill','Fill','G'],['line','Line','L'],['rect','Box','R'],['ell','Ellipse','O'],['text','Text','X'],['move','Move','M'],['rot','Rotate','T'],['scl','Scale','S'],['lasso','Lasso','A'],['crop','Crop','Q'],['stamp','Stamp','P'],['beam','Beam','Y']];
$('tools').innerHTML=TOOLS.map(t=>`<button class="tb" data-t="${t[0]}">${t[1]}<i>${t[2]}</i></button>`).join('');
['#16202b','#ffffff','#e5484d','#f5a524','#f7d84a','#46a758','#3e9fe8','#6e56cf','#ff8fb1','#8b5e3c','#8d99a6','#2fd1c5'].forEach(c=>{const s=document.createElement('span');s.style.background=c;s.onclick=()=>{color=c; const col=$('col'); if(col) col.value=c;}; const sw=$('sw'); if(sw) sw.append(s);});
const _col=$('col'); if(_col) _col.oninput=e=>color=e.target.value;
const _sz=$('sz'); if(_sz) _sz.oninput=e=>{size=+e.target.value; const v=$('szv'); if(v) v.textContent=size};
const _sm=$('sm'); if(_sm) _sm.oninput=e=>smooth=e.target.value/100;
function setTool(t){tool=t;requestAnimationFrame(()=>render());document.querySelectorAll('.tb').forEach(b=>b.classList.toggle('on',b.dataset.t==t))}
document.querySelectorAll('.tb').forEach(b=>b.onclick=()=>setTool(b.dataset.t));setTool('brush');
function dismissEmptyHint(){const hint=$('emptyHint');if(hint)hint.classList.add('hidden')}
const stretchedJoints=pose=>{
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
  LM.forEach((m,i)=>{
    if(!m.v)return;c.save();c.globalAlpha=m.o;
    c.globalCompositeOperation = m.blend || 'source-over';
    const glow=m.glow||0; if(glow>0){c.shadowColor=m.glowC||'#7df9ff';c.shadowBlur=glow}
    const blur = +m.blur||0;
    const chrom = +m.chroma||0;
    const drawLayerBase = (target, ox=0, oy=0)=>{
      if(m.type==='rig'){
        const pose=(fr.rig&&fr.rig[i])||m.rig; if(pose){
          target.save(); if(ox||oy) target.translate(ox,oy);
          drawRig(target,pose,{glow:glow,glowC:m.glowC}); drawRigProp(target,pose);
          target.restore();
        }
      } else {
        const q=m.s&&m.sc?m.sc:fr.c[i],t=q._t;
        if(t){target.save();target.transform(t[0],t[1],t[2],t[3],t[4]+ox,t[5]+oy); target.drawImage(q,0,0); target.restore()}
        else target.drawImage(q,ox,oy);
      }
    };
    if(blur>0) c.filter = `blur(${blur}px)`;
    if(chrom>0){
      // simple chromatic aberration: render layer once, then tint-offset copies
      const tmp=mk(), tx=tmp.getContext('2d');
      drawLayerBase(tx,0,0);
      const makeTint=(rgba)=>{
        const t2=mk(),x2=t2.getContext('2d'); x2.drawImage(tmp,0,0); x2.globalCompositeOperation='source-in'; x2.fillStyle=rgba; x2.fillRect(0,0,W,H); return t2;
      };
      const red=makeTint('rgba(255,0,80,0.9)');
      const cyan=makeTint('rgba(0,200,255,0.9)');
      c.globalAlpha = (m.o||1) * 0.85; c.drawImage(red,-chrom,0);
      c.drawImage(cyan,chrom,0);
      c.globalAlpha = m.o||1; c.drawImage(tmp,0,0);
    } else {
      drawLayerBase(c,0,0);
    }
    c.filter='none';
    c.restore();
  });
  c.globalAlpha=1; c.globalCompositeOperation='source-over';
}
const T=mk(),tc=T.getContext('2d');
function ghost(fr,col,a){tc.globalCompositeOperation='source-over';tc.clearRect(0,0,W,H);compose(fr,tc);tc.globalCompositeOperation='source-in';tc.fillStyle=col;tc.fillRect(0,0,W,H);cx.globalAlpha=a;cx.drawImage(T,0,0);cx.globalAlpha=1}
function renderAvaFx(ctx){try{const fx=window._avaFx; if(!fx||busy) return; const active=(fx.particles&&fx.particles.length)||(fx.shockwaves&&fx.shockwaves.length)||(fx.shakeIntensity>0); if(!active) return; fx.update(); fx.render(ctx); if(!playing && !busy && active && !window._avaFxRaf){ window._avaFxRaf=1; requestAnimationFrame(()=>{ window._avaFxRaf=0; if(!playing && !busy) render(0); }); } }catch(e){} }
function render(noOnion){window._renderFrame=cur.f; cx.save();cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cv.width,cv.height);cx.restore();
cx.fillStyle=bg;cx.fillRect(0,0,W,H);
if(REF&&!playing&&!busy&&!noOnion){cx.globalAlpha=$('rop').value/100;cx.drawImage(REF,0,0);cx.globalAlpha=1}
const n=+$('on').value;
if(!noOnion&&!playing)for(let k=n;k>=1;k--){const a=.32-.08*(k-1);if(frames[cur.f-k])ghost(frames[cur.f-k],'#2b8cff',a);if(frames[cur.f+k])ghost(frames[cur.f+k],'#ff4d4d',a)}
// initialize released prop physics state (integration happens during playback tick)
if(Array.isArray(frames)){const f=frames[cur.f]; const rp=f&&f.rig&&f.rig[cur.l]; const p=rp&&rp.prop; if(p&&p.released&&!p.init){p.pos=p.pos||{x:0,y:0}; p.v=p.v||{x:0,y:0}; p.rotSpin=p.rotSpin||0; p.t=p.t||0; p.init=true;}}
// compose the current frame
compose(frames[cur.f],cx);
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
function thumb(i){const el=$('tl').children[i];if(!el)return;const c=el.querySelector('canvas'),x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);x.setTransform(c.width/W,0,0,c.width/W,0,0);compose(frames[i],x)}
function buildTL(){camUI();const t=$('tl');t.innerHTML='';frames.forEach((f,i)=>{const d=document.createElement('div');d.className='fr'+(i==cur.f?' cur':'');const c=document.createElement('canvas');c.width=W>=H?112:Math.round(63*W/H);c.height=W>=H?Math.round(112*H/W):63;d.append(c,`${i+1}${f.h>1?' ×'+f.h:''}${CAM.some(k=>k.f==i)?' ◉':''}${FX.some(c=>c.f==i)?' ♪':''}`);d.onclick=()=>{if(playing)stop();cur.f=i;sync()};t.append(d);thumb(i)});
$('info').textContent=`Frame ${cur.f+1}/${frames.length} · ${(frames.reduce((s,f)=>s+f.h,0)/(+$('fps').value||12)).toFixed(1)}s`;
const sc=$('scrub'); if(sc){ sc.max=frames.length; sc.value=cur.f+1; }
const s=t.children[cur.f];s&&s.scrollIntoView({block:'nearest',inline:'nearest'});if(directorCoach&&directorCoach.steps.length)renderDirectorChecklist();else updateCoachHighlights()}
function buildLY(){
  const L=$('lys');
  const active=document.activeElement;
  const keepName = active && active.tagName==='INPUT' && active.dataset && active.dataset.layerName!=null ? {i:+active.dataset.layerName, start:active.selectionStart, end:active.selectionEnd} : null;
  L.innerHTML='';[...LM.keys()].reverse().forEach(i=>{const m=LM[i],d=document.createElement('div');d.className='ly'+(i==cur.l?' cur':'');
  const e=document.createElement('button');e.textContent=m.v?'\u25cf':'\u25cb';e.title='Show or hide';e.onclick=ev=>{ev.stopPropagation();m.v=!m.v;buildLY();render();frames.forEach((_,k)=>thumb(k))};
  const lk=document.createElement('button');lk.textContent=m.lock?'🔒':'🔓';lk.title=m.lock?'Unlock layer':'Lock layer (prevents accidental edits)';lk.className=m.lock?'on':'';lk.onclick=ev=>{ev.stopPropagation();m.lock=!m.lock;buildLY();save();};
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
  const hb=document.createElement('button');hb.textContent=m.type==='rig'?'R':'H';hb.title=m.type==='rig'?'Rig layer': 'Hold: show this drawing in every frame';hb.className=m.s?'on':'';hb.onclick=ev=>{ev.stopPropagation();if(m.type==='rig'){cur.l=i;buildLY();syncRigUI();return}toggleHold(i)};d.onclick=(ev)=>{ if(ev.target && (ev.target.tagName==='INPUT' || ev.target.tagName==='BUTTON' || ev.target.closest('input,button'))) return; cur.l=i;buildLY();syncRigUI()};d.append(e,lk,n,hb,o);L.append(d)});
  syncRigUI();
  const lb=$('lblend'); if(lb && LM[cur.l]) lb.value=LM[cur.l].blend||'source-over';
  const mb=$('mblur'); if(mb && LM[cur.l]) mb.value=+(LM[cur.l].blur||0);
  const cb=$('chroma'); if(cb && LM[cur.l]) cb.value=+(LM[cur.l].chroma||0);
  if(keepName){
    const inp=L.querySelector('input[data-layer-name="'+keepName.i+'"]');
    if(inp){ inp.focus({preventScroll:true}); try{ inp.setSelectionRange(keepName.start, keepName.end); }catch(e){} }
  }
}
let _wt=0;function isEditingLayerName(){const a=document.activeElement; return !!(a && a.tagName==='INPUT' && a.dataset && a.dataset.layerName!=null);}
function sync(opts={}){
  const keep = !!(opts.keepLayerNameFocus && isEditingLayerName());
  render();buildTL();
  if(!keep) buildLY(); // buildLY preserves caret when a layer-name input is focused
  mouthUI();fxUI();save();clearTimeout(_wt);_wt=setTimeout(drawWave,120)
}
let Z=1,PX=0,PY=0,pan=null,clip=null,ACX,ASRC,G1,G2,G3;const aud=new Audio(),aud2=new Audio(),aud3=new Audio();
const applyV=()=>{$('wrap').style.transform=`translate(${PX}px,${PY}px) scale(${Z})`};
$('stage').addEventListener('wheel',e=>{e.preventDefault();const r=$('wrap').getBoundingClientRect(),a0=r.left+r.width/2,b0=r.top+r.height/2,nz=Math.min(8,Math.max(.25,Z*(e.deltaY<0?1.15:1/1.15))),ux=(e.clientX-a0)/Z,uy=(e.clientY-b0)/Z;PX+=e.clientX-ux*nz-a0;PY+=e.clientY-uy*nz-b0;Z=nz;applyV()},{passive:false});
$('fit').onclick=()=>{Z=1;PX=PY=0;applyV()};
const clone=f=>({h:f.h,c:f.c.map(c=>{const m=mk();m.getContext('2d').drawImage(c,0,0);if(c._t)m._t=[...c._t];return m}),rig:f.rig?Object.fromEntries(Object.entries(f.rig).map(([k,v])=>[k,rigCopy(v)])):undefined,fx:f.fx});
const cloneLM = ()=>LM.map(m=>({ ...m, rig:m.rig?rigCopy(m.rig):m.rig }));
$('fc').onclick=()=>{clip=clone(frames[cur.f]);$('info').textContent='Frame copied'};
$('fp').onclick=()=>{if(!clip)return;if(clip.c.length!=LM.length){$('info').textContent='Layer count changed since copy';return}frames.splice(cur.f+1,0,clone(clip));hist=[];go(cur.f+1)};
$('ab').onclick=()=>$('au').click();
$('au').onchange=e=>{const f=e.target.files[0];if(!f)return;if(aud.src)URL.revokeObjectURL(aud.src);aud.src=URL.createObjectURL(f);SC[si].au=aud.src;{const r=new FileReader(),sc=SC[si];r.onload=()=>sc.auD=r.result;r.readAsDataURL(f)}$('info').textContent='Audio loaded: '+f.name; drawWave();};
async function acx(){if(!ACX){ACX=new AudioContext();ASRC=ACX.createMediaElementSource(aud);G1=ACX.createGain();ASRC.connect(G1);G1.connect(ACX.destination);aud2.volume=1;const S2=ACX.createMediaElementSource(aud2);G2=ACX.createGain();G2.gain.value=$('mv').value/100;S2.connect(G2);G2.connect(ACX.destination);aud3.volume=1;const S3=ACX.createMediaElementSource(aud3);G3=ACX.createGain();G3.gain.value=$('fv').value/100;S3.connect(G3);G3.connect(ACX.destination)}await ACX.resume()}
let busy=false,stopF=false,SC=[{n:'Scene 1',au:''}],si=0;
function commit(){const s=SC[si];s.LM=LM;s.frames=frames;s.bg=bg;s.fps=+$('fps').value||12;s.d1=+$('d1').value||0;s.d2=+$('d2').value||0;s.d3=+$('d3').value||0;s.cam=CAM;s.ref=REF;s.caps=CAPS;s.mouth=MS;s.fx=FX;s.flashes=FLASHES}
function pack(){commit();return{v:2,si,w:W,h:H,poses:POSES,flashes:SC[si]?SC[si].flashes||[]:[],props:PROPS.map(p=>({n:p.n,u:p.c.toDataURL()})),scenes:SC.map(s=>({n:s.n,LM:s.LM.map(m=>({n:m.n,v:m.v,o:m.o,s:!!m.s,lock:!!m.lock,type:m.type||'raster',blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,glow:m.glow||0,glowC:m.glowC||'#7df9ff',rig:m.rig||null,sc:m.sc?m.sc.toDataURL():''})),bg:s.bg,fps:s.fps,cam:s.cam||[],caps:s.caps||[],flashes:s.flashes||[],mouth:(s.mouth||[]).map(c=>c?c.toDataURL():''),ref:s.ref?s.ref.toDataURL():'',frames:s.frames.map(f=>({h:f.h,c:f.c.map(c=>c.toDataURL()),t:f.c.map(c=>c._t||null),rig:f.rig||{}}))}))}}
const img=u=>new Promise(res=>{const i=new Image(),c=mk();i.onload=()=>{c.getContext('2d').drawImage(i,0,0);res(c)};i.src=u});
async function unpack(r){setSize(r.w||960,r.h||540);if(r.frames)r={si:0,scenes:[{n:'Scene 1',LM:r.LM,bg:r.bg,fps:r.fps,frames:r.frames}]};if(r.poses)POSES=r.poses; /* legacy global flashes */PROPS=await Promise.all((r.props||[]).map(async q=>({n:q.n,c:await imgN(q.u)})));PSEL=PROPS.length?0:-1;propUI();SC=await Promise.all(r.scenes.map(async s=>({n:s.n,LM:await Promise.all(s.LM.map(async m=>({n:m.n,v:m.v!==false,o:m.o==null?1:m.o,s:!!m.s,lock:!!m.lock,type:m.type||(m.rig?'rig':'raster'),blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,glow:m.glow||0,glowC:m.glowC||'#7df9ff',rig:m.rig||null,sc:m.sc?await img(m.sc):null}))),bg:s.bg,fps:s.fps,d1:s.d1||0,d2:s.d2||0,d3:s.d3||0,au:s.auD?bu(s.auD):'',auD:s.auD||'',au2:s.au2D?bu(s.au2D):'',au2D:s.au2D||'',au3:s.au3D?bu(s.au3D):'',au3D:s.au3D||'',cam:s.cam||[],caps:s.caps||[],flashes:s.flashes||[],fx:await Promise.all((s.fx||[]).filter(c=>c.d).map(async c=>({n:c.n,f:c.f,v:c.v,d:c.d,b:await decBuf(c.d)}))),mouth:await Promise.all([0,1,2,3].map(async k=>s.mouth&&s.mouth[k]?await img(s.mouth[k]):null)),ref:s.ref?await img(s.ref):null,frames:await Promise.all(s.frames.map(async f=>{const c=await Promise.all((f.c||[]).map(img));if(f.t)c.forEach((q,i)=>{if(f.t[i])q._t=f.t[i]});return{h:f.h||1,c,rig:f.rig||{}}}))})));enter(Math.min(r.si||0,SC.length-1))}
function setAud(u){if(u)aud.src=u;else{aud.removeAttribute('src');aud.load()}}
const _wcache={};
async function decBufCached(d){if(!d)return null;if(_wcache[d]!==undefined)return _wcache[d];const b=await decBuf(d);_wcache[d]=b;return b}
async function drawWave(){
  const c=$('wave'); if(!c) return; const g=c.getContext('2d'); const Wc=c.width=c.clientWidth||600, Hc=c.height=c.clientHeight||44;
  g.clearRect(0,0,Wc,Hc); g.fillStyle='#14181d'; g.fillRect(0,0,Wc,Hc);
  const s=SC[si]; const fps=s&&s.fps? s.fps:(+$('fps').value||12);
  const totalDur = (s&&s.frames? s.frames.reduce((a,f)=>a+f.h,0):1)/fps;
  function xForSec(t){return (t/Math.max(0.001,totalDur))*Wc}
  g.strokeStyle='#2a3340'; g.lineWidth=1; let tt=0; for(let i=0;i<(s?.frames||[]).length;i++){const x=xForSec(tt); g.beginPath(); g.moveTo(x,0); g.lineTo(x,Hc); g.stroke(); tt+=s.frames[i].h/fps;}
  const ph=xForSec(tOf(cur.f)); g.strokeStyle='#ffd166'; g.beginPath(); g.moveTo(ph,0); g.lineTo(ph,Hc); g.stroke();
  async function drawTrack(dataUrl, color, y0, h, delay){
    if(!dataUrl) return; try{ const buf=await decBufCached(dataUrl); if(!buf) return; const ch=buf.getChannelData(0); const step=Math.max(1,Math.floor(ch.length/Wc)); g.fillStyle=color;
      for(let x=0;x<Wc;x++){const t=x/Wc*totalDur - delay; const si0=Math.floor(t*buf.sampleRate); if(si0<0||si0>=ch.length) continue; let mn=1,mx=-1; for(let j=0;j<step;j++){const v=ch[si0+j]||0; if(v<mn)mn=v; if(v>mx)mx=v;} const y1=y0+h/2 - mx*h/2; const y2=y0+h/2 - mn*h/2; g.fillRect(x,y1,1,Math.max(1,y2-y1)); }
    }catch(e){}
  }
  const d1=s?.d1||0,d2=s?.d2||0,d3=s?.d3||0;
  await drawTrack(s?.auD,'#4fb0ff',2,12,d1);
  await drawTrack(s?.au2D,'#7ee787',16,12,d2);
  await drawTrack(s?.au3D,'#ffb86b',30,12,d3);
  if(s&&s.fx){ for(const c0 of s.fx){ if(!c0.d) continue; try{ const buf=await decBufCached(c0.d); if(!buf) continue; let ts=0; for(let i=0;i<c0.f&&i<s.frames.length;i++) ts+=s.frames[i].h/fps; const x0=xForSec(ts), x1=xForSec(ts+buf.duration); g.strokeStyle='#ff6b6b'; g.strokeRect(x0,30,Math.max(2,x1-x0),12);}catch(e){} } }
}
function fillSC(){$('sc').innerHTML=SC.map((s,i)=>`<option value="${i}"${i==si?' selected':''}>${i+1}. ${s.n}</option>`).join('')}
function enter(i){si=i;const s=SC[i];LM=s.LM;frames=s.frames;bg=s.bg;$('bgc').value=bg;$('fps').value=s.fps||12;$('d1').value=s.d1||0;$('d2').value=s.d2||0;$('d3').value=s.d3||0;CAM=s.cam||[];REF=s.ref||null;CAPS=s.caps||[];MS=s.mouth||[null,null,null,null];s.fx=s.fx||[];FX=s.fx;FLASHES=s.flashes||[];s.flashes=FLASHES;cur={f:0,l:Math.min(1,LM.length-1)};hist=[];redo=[];setAud(s.au);setAud2(s.au2);setAud3(s.au3);fillSC()}
const pre=()=>{if(busy)return 1;if(playing)stop();commit()};
$('sc').onchange=()=>{if(pre()){fillSC();return}enter(+$('sc').value);sync()};
$('sa').onclick=()=>{if(pre())return;const L=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0}];SC.push({n:'Scene '+(SC.length+1),LM:L,frames:[{h:1,c:L.map(mk)}],bg:'#ffffff',fps:+$('fps').value||12,au:''});enter(SC.length-1);sync()};
$('sdp').onclick=()=>{if(pre())return;const s=SC[si];SC.splice(si+1,0,{n:s.n+' copy',LM:s.LM.map(m=>({...m,type:m.type||'raster',blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,glow:+m.glow||0,glowC:m.glowC||'#7df9ff',rig:m.rig?rigCopy(m.rig):null,sc:m.sc?cloneC(m.sc):null})),frames:s.frames.map(clone),bg:s.bg,fps:s.fps,au:s.au,au2:s.au2,au3:s.au3,d1:s.d1,d2:s.d2,d3:s.d3,auD:s.auD,au2D:s.au2D,au3D:s.au3D,ref:s.ref?cloneC(s.ref):null,caps:(s.caps||[]).map(k=>({...k})),mouth:(s.mouth||[]).map(c=>c?cloneC(c):null),fx:(s.fx||[]).map(c=>({...c})),flashes:(s.flashes||[]).map(x=>JSON.parse(JSON.stringify(x))),cam:(s.cam||[]).map(k=>({...k}))});enter(si+1);sync()};
$('sl').onclick=()=>{if(pre()||si<1)return;[SC[si-1],SC[si]]=[SC[si],SC[si-1]];si--;fillSC();save()};
$('sr').onclick=()=>{if(pre()||si>=SC.length-1)return;[SC[si+1],SC[si]]=[SC[si],SC[si+1]];si++;fillSC();save()};
{const b=$('sd');b.onclick=()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Click again';setTimeout(()=>{b.dataset.a='';b.textContent='Delete scene'},3000);return}b.dataset.a='';b.textContent='Delete scene';if(pre()||SC.length<2)return;SC.splice(si,1);enter(Math.min(si,SC.length-1));sync()}}
const MIMES=['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm'];
async function film(record){if(busy)return;if(playing)stop();commit();const keep=LM,keepAu=SC[si].au,keepAu2=SC[si].au2,keepAu3=SC[si].au3;
const c=mk(),x=c.getContext('2d'),f0=SC[0].fps||12;let rec,dst,ch=[],done;
if(record){if(!window.MediaRecorder){$('info').textContent='This browser cannot record video';return}
const m=MIMES.find(t=>MediaRecorder.isTypeSupported(t))||'',vs=c.captureStream(f0);await acx();dst=ACX.createMediaStreamDestination();G1.connect(dst);G2.connect(dst);G3.connect(dst);dst.stream.getAudioTracks().forEach(t=>vs.addTrack(t));
rec=new MediaRecorder(vs,{mimeType:m,videoBitsPerSecond:8e6});rec.ondataavailable=e=>ch.push(e.data);done=new Promise(r=>rec.onstop=r);rec.start()}
if(SC.some(q=>(q.fx||[]).some(c=>c.b)))try{await acx()}catch(e){}
busy=true;stopF=false;$('pf').textContent=record?'Recording…':'Stop film';$('ef').disabled=record;
for(let k=0;k<SC.length&&!stopF;k++){const s=SC[k];LM=s.LM;setAud(s.au);setAud2(s.au2);setAud3(s.au3);playAud(0,s.d1||0,s.d2||0,s.d3||0);playFx(0,s.frames,s.fps||12,s.fx);
for(const f of s.frames){if(stopF)break;const t=record?x:cx;camDraw(t,f,s.bg,camAt(s.frames.indexOf(f),s.cam),s.caps,s.frames.indexOf(f),s.flashes||[]);$('info').textContent=`Scene ${k+1}/${SC.length}`;await new Promise(r=>setTimeout(r,f.h*1000/(s.fps||12)))}}
adt.forEach(clearTimeout);aud.pause();aud2.pause();aud3.pause();stopFx();LM=keep;setAud(keepAu);setAud2(keepAu2);setAud3(keepAu3);busy=false;$('pf').textContent='Preview film';$('ef').disabled=false;
if(record){rec.stop();G1.disconnect(dst);G2.disconnect(dst);G3.disconnect(dst);await done;const v=document.createElement('video');v.src=URL.createObjectURL(new Blob(ch,{type:rec.mimeType||'video/webm'}));v.controls=true;v.loop=true;v.autoplay=true;v.muted=true;show(v,'Film with '+SC.length+' scene(s).',{b:new Blob(ch,{type:rec.mimeType||'video/webm'}),n:'film'})}
sync()}
$('pf').onclick=()=>{if(busy){stopF=true;return}film(false)};$('ef').onclick=async()=>{if(busy||pre())return;if(await fastExport(SC.map(s=>({s,a:0,b:s.frames.length-1})),'film'))return;film(true)};
let pivot={x:W/2,y:H/2};
async function fastExport(segs,name){
if(!(window.VideoEncoder&&window.AudioEncoder&&window.AudioData&&window.VideoFrame&&window.Mp4Muxer&&window.OfflineAudioContext))return false;
if(segs.some(g=>(g.s.au&&!g.s.auD)||(g.s.au2&&!g.s.au2D)||(g.s.au3&&!g.s.au3D)||(g.s.fx||[]).some(c=>!c.b)))return false;
const SR=48000,hasA=segs.some(g=>g.s.auD||g.s.au2D||g.s.au3D||(g.s.fx||[]).some(c=>c.b));let vc='';
for(const c of['avc1.640028','avc1.42001f']){try{const r=await VideoEncoder.isConfigSupported({codec:c,width:W,height:H,bitrate:W*H>1e6?12e6:6e6,framerate:24});if(r.supported){vc=c;break}}catch(e){}}
if(!vc)return false;
if(hasA){try{const r=await AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:SR,numberOfChannels:2,bitrate:128000});if(!r.supported)return false}catch(e){return false}}
busy=true;const keep=LM;let fail=null;
try{
const T0=[],DU=[];let tot=0,total=0;
segs.forEach(g=>{let d=0;for(let i=g.a;i<=g.b;i++){d+=g.s.frames[i].h/(g.s.fps||12);total++}T0.push(tot);DU.push(d);tot+=d});
const mux=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width:W,height:H},...(hasA?{audio:{codec:'aac',numberOfChannels:2,sampleRate:SR}}:{}),fastStart:'in-memory',firstTimestampBehavior:'offset'});
if(hasA){$('info').textContent='Mixing audio...';
const off=new OfflineAudioContext(2,Math.max(1,Math.ceil(tot*SR)),SR);
const dec=async u=>{const bin=atob(u.split(',')[1]),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return off.decodeAudioData(a.buffer)};
for(let k=0;k<segs.length;k++){const g=segs[k],s=g.s,fps=s.fps||12;let ts=0;for(let i=0;i<g.a;i++)ts+=s.frames[i].h/fps;
for(const[u,d,gain]of[[s.auD,s.d1||0,1],[s.au2D,s.d2||0,$('mv').value/100],[s.au3D,s.d3||0,$('fv').value/100]]){if(!u)continue;const src=off.createBufferSource();src.buffer=await dec(u);const gn=off.createGain();gn.gain.value=gain;src.connect(gn);gn.connect(off.destination);src.start(T0[k]+Math.max(0,d-ts),Math.max(0,ts-d));src.stop(T0[k]+DU[k])}
for(const c of (s.fx||[])){if(!c.b)continue;let cs=0;for(let i=0;i<c.f&&i<s.frames.length;i++)cs+=s.frames[i].h/fps;const st=T0[k]+cs-ts,en=T0[k]+DU[k];if(st>=en||st+c.b.duration<=T0[k])continue;const src=off.createBufferSource();src.buffer=c.b;const gn=off.createGain();gn.gain.value=(c.v==null?1:c.v)*$('fv').value/100;src.connect(gn);gn.connect(off.destination);if(st>=T0[k])src.start(st);else src.start(T0[k],T0[k]-st);src.stop(en)}
}
const mix=await off.startRendering();
const aenc=new AudioEncoder({output:(c,m)=>mux.addAudioChunk(c,m),error:e=>{fail=e}});aenc.configure({codec:'mp4a.40.2',sampleRate:SR,numberOfChannels:2,bitrate:128000});
const L=mix.getChannelData(0),R=mix.getChannelData(1),N=mix.length;
for(let p=0;p<N;p+=SR){const n=Math.min(SR,N-p),d=new Float32Array(n*2);d.set(L.subarray(p,p+n),0);d.set(R.subarray(p,p+n),n);aenc.encode(new AudioData({format:'f32-planar',sampleRate:SR,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(p/SR*1e6),data:d}))}
await aenc.flush();if(fail)throw fail}
const venc=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error:e=>{fail=e}});venc.configure({codec:vc,width:W,height:H,bitrate:W*H>1e6?12e6:6e6,framerate:24});
const c2=mk(),x=c2.getContext('2d');let t=0,n=0;
for(const g of segs){LM=g.s.LM;const fps=g.s.fps||12;for(let i=g.a;i<=g.b;i++){const f=g.s.frames[i];camDraw(x,f,g.s.bg,camAt(i,g.s.cam),g.s.caps,i,g.s.flashes||[]);const d=f.h/fps,vf=new VideoFrame(c2,{timestamp:Math.round(t*1e6),duration:Math.round(d*1e6)});venc.encode(vf,{keyFrame:n%48==0});vf.close();t+=d;n++;
if(venc.encodeQueueSize>8||n%6==0){$('info').textContent='Encoding '+Math.round(n/total*100)+'%';await new Promise(r=>setTimeout(r,0))}if(fail)throw fail}}
await venc.flush();if(fail)throw fail;mux.finalize();
const blob=new Blob([mux.target.buffer],{type:'video/mp4'}),v=document.createElement('video');v.src=URL.createObjectURL(blob);v.controls=true;v.loop=true;v.autoplay=true;v.muted=true;
show(v,'Exported at full speed as MP4 ('+total+' frames, '+tot.toFixed(1)+' s).',{b:blob,n:name});return true
}catch(e){$('info').textContent='Fast export not available here; recording in real time';return false}finally{LM=keep;busy=false;sync()}}
let DLP;
function _downloadShim(){return{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename||'file';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}}}
const useDL=()=>DLP||(DLP=(window.claude&&window.claude.use?window.claude.use('downloads').then(d=>d||_downloadShim()).catch(()=>_downloadShim()):Promise.resolve(_downloadShim())));
const bu=d=>{const[h,b]=d.split(','),m=h.match(/:(.*?);/)[1],bin=atob(b),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return URL.createObjectURL(new Blob([a],{type:m}))};
$('psv').onclick=async()=>{if(pre())return;const dl=await useDL();if(!dl){$('info').textContent='Saving files is not available in this view';return}const p=pack();p.v=1;p.scenes.forEach((s,i)=>{s.d1=SC[i].d1||0;s.d2=SC[i].d2||0;s.d3=SC[i].d3||0;s.auD=SC[i].auD||'';s.au2D=SC[i].au2D||'';s.au3D=SC[i].au3D||'';s.fx=(SC[i].fx||[]).map(c=>({n:c.n,f:c.f,v:c.v,d:c.d}))});try{await dl.save({filename:'my-animation.json',data:new Blob([JSON.stringify(p)],{type:'application/json'})});$('info').textContent='Project saved'}catch(e){$('info').textContent=e&&e.code=='declined'?'Save cancelled':'Could not save the project'}};
{const b=$('pop');b.onclick=()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Replace current project?';setTimeout(()=>{b.dataset.a='';b.textContent='Open project'},3000);return}b.dataset.a='';b.textContent='Open project';$('pif').click()}}
$('pif').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||pre())return;try{const r=JSON.parse(await f.text());if(!r.scenes||!r.scenes.length)throw 0;await unpack(r);sync();$('info').textContent='Project opened'}catch(x){$('info').textContent='That file is not a Flipbook project'}};
let REF=null,CAPS=[],MS=[null,null,null,null],PROPS=[],PSEL=-1,FX=[],TK={}; // Transform Keyframes per layer
function capDraw(t,caps,i){const c=(caps||[]).filter(k=>i>=k.a&&i<=k.b);if(!c.length)return;t.save();const K=Math.min(W,H)/540;t.font='600 '+34*K+'px "IBM Plex Sans",system-ui,sans-serif';t.textAlign='center';t.textBaseline='bottom';t.lineJoin='round';t.lineWidth=7*K;t.strokeStyle='#000c';t.fillStyle='#fff';let y=H-34*K;for(const k of c.reverse()){const L=[];let ln='';for(const w of k.t.split(' ')){const q=ln?ln+' '+w:w;if(t.measureText(q).width>W-120*K&&ln){L.push(ln);ln=w}else ln=q}L.push(ln);for(let j=L.length-1;j>=0;j--){t.strokeText(L[j],W/2,y);t.fillText(L[j],W/2,y);y-=42*K}y-=8*K}t.restore()}
$('rib').onclick=()=>$('rif').click();
$('rif').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{const i=new Image();i.onload=()=>{const c=mk(),x=c.getContext('2d'),k=Math.min(W/i.width,H/i.height);x.drawImage(i,(W-i.width*k)/2,(H-i.height*k)/2,i.width*k,i.height*k);REF=c;sync()};i.src=r.result};r.readAsDataURL(f);e.target.value=''};
$('rir').onclick=()=>{REF=null;sync()};$('rop').oninput=()=>render();
$('cpa').onclick=()=>{const t=$('cpt').value.trim();if(!t||pre())return;CAPS.push({a:cur.f,b:cur.f+Math.max(1,+$('cpn').value|0)-1,t});$('cpt').value='';sync()};
$('cpr').onclick=()=>{if(pre())return;CAPS=CAPS.filter(k=>!(cur.f>=k.a&&cur.f<=k.b));sync()};
let CAM=[];
function camAt(i,cams=CAM){if(!cams||!cams.length)return null;let a=null,b=null;for(const k of cams){if(k.f<=i)a=k;if(k.f>=i&&!b)b=k}if(!a)a=cams[0];if(!b||a===b)return {x:a.x,y:a.y,z:a.z,a:a.a||0};const t=(i-a.f)/(b.f-a.f);const m=(a.e!=null?+a.e:(+$('ce').value||0));const ee=m===1?t*t*(3-2*t):m===2?1-(1-t)*(1-t):m===3?(t<1?0:1):t;return{x:a.x+(b.x-a.x)*ee,y:a.y+(b.y-a.y)*ee,z:a.z+(b.z-a.z)*ee,a:(a.a||0)+(((b.a||0)-(a.a||0))*ee)};}
function camDraw(t,fr,bgc,cam,caps,i,flashes){const _rf=window._renderFrame; window._renderFrame=i; t.save();if(cam){t.translate(W/2,H/2);t.rotate(((cam.a||0)*Math.PI)/180);t.scale(cam.z,cam.z);t.translate(-cam.x,-cam.y)} if(bgc&&bgc!=='transparent'){t.fillStyle=bgc;t.fillRect(-W,-H,W*3,H*3);} else if(bgc!=='transparent'){ /* no bg */ } compose(fr,t);t.restore();if(caps)capDraw(t,caps,i);drawFlash(t,i,flashes); renderAvaFx(t); window._renderFrame=_rf;}
function camUI(){const c=camAt(cur.f)||{x:W/2,y:H/2,z:1};$('cmx').value=Math.round(c.x);$('cmy').value=Math.round(c.y);$('cmz').value=Math.round(c.z*100);$('cma').value=Math.round(c.a||0)}
const nv=(id,d)=>{const v=parseFloat($(id).value);return isNaN(v)?d:v};
$('cks').onclick=()=>{if(pre())return;const k={f:cur.f,x:nv('cmx',W/2),y:nv('cmy',H/2),z:Math.min(8,Math.max(.2,nv('cmz',100)/100)),a:nv('cma',0),e:+$('ce').value||1};CAM=CAM.filter(q=>q.f!=k.f);CAM.push(k);CAM.sort((a,b)=>a.f-b.f);sync()};
$('ckr').onclick=()=>{if(pre())return;CAM=CAM.filter(q=>q.f!=cur.f);sync()};
$('ckc').onclick=()=>{if(pre())return;CAM=[];sync()};
function drawEasePreview(){
  const c=$('easePreview'); if(!c) return;
  const x=c.getContext('2d'), w=c.width,h=c.height, pad=10;
  x.clearRect(0,0,w,h);
  x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--panel2')||'#2c353f';
  x.fillRect(0,0,w,h);
  const m=+($('ce')?$('ce').value:1);
  const ease=(t)=> m===1? t*t*(3-2*t) : m===2? 1-(1-t)*(1-t) : m===3? (t<1?0:1) : t;
  x.strokeStyle='rgba(127,127,127,.25)'; x.lineWidth=1;
  x.beginPath(); x.moveTo(pad,h-pad); x.lineTo(w-pad,h-pad); x.lineTo(w-pad,pad); x.stroke();
  x.strokeStyle='#4fb0ff'; x.lineWidth=2; x.beginPath();
  for(let i=0;i<=100;i++){
    const t=i/100; const y=ease(t);
    const px=pad + t*(w-pad*2);
    const py=(h-pad) - y*(h-pad*2);
    if(i===0) x.moveTo(px,py); else x.lineTo(px,py);
  }
  x.stroke();
  const labels={0:'Linear',1:'Ease in-out',2:'Ease out',3:'Step'};
  const lab=$('easeLabel'); if(lab) lab.textContent='Easing preview: '+(labels[m]||m);
}
if($('ce')) $('ce').addEventListener('change', drawEasePreview);
setTimeout(drawEasePreview,0);
function tkb(){if(pre())return;const L=+$('tl').value;if(L<1||L>LM.length)return flash('Invalid layer'); const c=frames[cur.f]&&frames[cur.f].c[L];if(!c)return flash('No layer at this frame'); const t=c._t||[1,0,0,1,0,0]; TK[L]=TK[L]||[]; TK[L].push({f:cur.f,...t}); TK[L].sort((a,b)=>a.f-b.f); save(); flash('Keyframe set at frame '+(cur.f+1)); sync()};
function tkr(){if(pre())return;const L=+$('tl').value;if(L<1||L>LM.length)return flash('Invalid layer'); TK[L]=TK[L]||[]; TK[L]=TK[L].filter(q=>q.f!=cur.f); save(); flash('Keyframe removed'); sync()};
function tkc(){if(pre())return;TK={}; save(); flash('All keyframes cleared'); sync()};
$('tkb').onclick=tkb;$('tkr').onclick=tkr;$('tkc').onclick=tkc;
$('mpApply').onclick=()=>{ if(pre())return; const mp=window.AvAMotionPaths; if(!mp){ flash('Motion path engine not loaded'); return; }
  const L=cur.l; if(L<0||!LM[L]) return; if(LM[L].s){ $('info').textContent='Turn off Hold (H) on this layer to apply a motion path'; return; }
  if(isRig(L)){ $('info').textContent='Motion Path applies to raster/image layers. Use rig presets for rig layers.'; return; }
  const n=Math.min(60,Math.max(2,+$('mpFrames').value||16));
  const kind=$('mpPath').value||'arc';
  const src=frames[cur.f]; if(!src) return;
  const baseT = (src.c[L] && src.c[L]._t) ? [...src.c[L]._t] : [1,0,0,1,0,0];
  const out=[];
  const getPt=(t)=>{
    if(kind==='arc') return mp.parabolicArc(t, 0,0, 120,0, 140);
    if(kind==='bounce') return mp.dampedBounce(t, 0,-120, 0,0, 3, 3.2);
    if(kind==='dash') return mp.anticipationSnap(t, 0,0, 160,0, 0.25);
    if(kind==='settle') return mp.overshootSettle(t, -80,0, 80,0, 2.2);
    if(kind==='whip') return mp.sCurveWhip(t, 0,0, 140,0, 60);
    if(kind==='ricochet') return mp.zigZagRicochet(t, -120,140, -100,60, 3);
    if(kind==='orbit') return mp.spiralVortex(t, 0,0, 120,20, 2);
    if(kind==='figure8') return mp.figureEightLoop(t, 0,0, 180,100);
    if(kind==='jitter') return mp.jitterVibration(t, 0,0, 40,0, 14, 45);
    return mp.parabolicArc(t,0,0,120,0,120);
  };
  for(let i=1;i<=n;i++){
    const t=i/n; const pt=getPt(t);
    const f=clone(src); f.h=1;
    const M=[...baseT]; M[4]=(baseT[4]||0) + (pt.x||0); M[5]=(baseT[5]||0) + (pt.y||0);
    setM(f.c[L], M);
    out.push(f);
  }
  frames.splice(cur.f+1,0,...out); hist=[]; go(cur.f+1); save();
  flash(`Applied ${kind} motion path to layer ${L+1} (${n} frames).`);
};
const cloneC=c=>{const m=mk();m.getContext('2d').drawImage(c,0,0);if(c._t)m._t=[...c._t];return m};
function toggleHold(i){if(playing)stop();const m=LM[i];if(m.s){frames.forEach(f=>{delete f.c[i]._t;const x=f.c[i].getContext('2d');x.clearRect(0,0,W,H);x.drawImage(m.sc,0,0)});m.s=false;m.sc=null}else{bake(cur.f,i);m.sc=cloneC(frames[cur.f].c[i]);m.s=true}hist=[];redo=[];sync()}
{const b=$('lcp');b.onclick=()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Overwrite range?';setTimeout(()=>{b.dataset.a='';b.textContent='Copy to range'},3000);return}b.dataset.a='';b.textContent='Copy to range';if(pre()||LM[cur.l].s)return;if(isRig(cur.l)){const p=rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig); for(let i=LO();i<=HI();i++){if(i==cur.f)continue; setRigPose(i,cur.l,rigCopy(p)); } hist=[];sync(); return}
const s=lay();for(let i=LO();i<=HI();i++){if(i==cur.f)continue;const q=frames[i].c[cur.l],x=q.getContext('2d');x.clearRect(0,0,W,H);x.drawImage(s,0,0);if(s._t)q._t=[...s._t];else delete q._t}hist=[];sync()}}
function cutLasso(P){if(busy)return; if(window._sceneIsProcedural&&window._sceneIsProcedural()){if(window.__procSceneWarn)window.__procSceneWarn();return} if(!LM[cur.l]||LM[cur.l].s){flash('Layer is locked or hold');return}

if(tool === 'crop') {
  if(isRig(cur.l)){flash('Crop works on raster layers; select a drawing layer');return}
  const L = cur.l;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  P.forEach(q=>{
    minX = Math.min(minX, q.x);
    maxX = Math.max(maxX, q.x);
    minY = Math.min(minY, q.y);
    maxY = Math.max(maxY, q.y);
  });
  if(!isFinite(minX)||!isFinite(minY)||maxX - minX < 1 || maxY - minY < 1){flash('Crop selection was too small');return}
  const path = new Path2D();
  P.forEach((q, i) => i ? path.lineTo(q.x, q.y) : path.moveTo(q.x, q.y));
  path.closePath();
  bake(cur.f, L);
  const src = lay();
  const nc = mk(), x = nc.getContext('2d');
  x.clip(path);
  x.drawImage(src, 0, 0);
  pushH();
  const ctx = src.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(nc, 0, 0);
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
  const insideJoints = [];
  const minX = Math.min(...P.map(p=>p.x)), maxX = Math.max(...P.map(p=>p.x));
  const minY = Math.min(...P.map(p=>p.y)), maxY = Math.max(...P.map(p=>p.y));
  for(const k in pose.j){
    const j = pose.j[k];
    if(j.x>=minX && j.x<=maxX && j.y>=minY && j.y<=maxY){
      insideJoints.push(k);
    }
  }
  if(insideJoints.length===0){flash('No rig joints inside lasso selection');return}
  
  const newRig = rigCopy(pose);
  insideJoints.forEach(k=>{
    if(newRig.j[k]) {
      newRig.j[k].parent = null;
    }
  });

  const severed = insideJoints.join(', ');
  const newLayerIdx = L+1;
  LM.splice(newLayerIdx, 0, {n:'Cut Rig ('+severed+')', type:'rig', rig:rigCopy(newRig), v:1, o:1, blend:'source-over', blur:0, chroma:0});
  
  frames.forEach((f,i)=>{
    if(!f.rig) f.rig={};
    const nr={};
    for(const k in f.rig){const ki=+k; nr[ki>=newLayerIdx?ki+1:ki]=f.rig[k];}
    f.rig = nr;
    f.rig[newLayerIdx] = rigCopy(f.rig[L]||newRig);
  });
  
  cur.l = newLayerIdx;
  hist=[]; redo=[]; sync();
  flash('Rig successfully cut! Isolated joints ('+severed+') into a new independent rig layer.');
  return;
}
const L=cur.l,src=lay(),path=new Path2D();let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;P.forEach((q,i)=>{i?path.lineTo(q.x,q.y):path.moveTo(q.x,q.y);x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y)});path.closePath();
const nc=mk(),x=nc.getContext('2d');x.save();x.clip(path);x.drawImage(src,0,0);x.restore();const sx=src.getContext('2d');sx.save();sx.globalCompositeOperation='destination-out';sx.fill(path);sx.restore();
LM.splice(L+1,0,{n:'Cut '+LM.length,v:1,o:1,blend:'source-over',blur:0,chroma:0});frames.forEach((f,i)=>f.c.splice(L+1,0,i==cur.f?nc:mk()));cur.l=L+1;pivot={x:(x0+x1)/2,y:(y0+y1)/2};hist=[];redo=[];setTool('move');sync(); flash('Lasso cut created. You can also use Set Shape A for shape tween.');}
$('lm').onclick=()=>{if(pre()||cur.l<1||LM[cur.l].s||LM[cur.l-1].s||isRig(cur.l)||isRig(cur.l-1))return;const L=cur.l,o=LM[L].o,vis=LM[L].v;frames.forEach((f,fi)=>{if(vis){bake(fi,L-1);const x=f.c[L-1].getContext('2d'),u=f.c[L],t=u._t;x.globalAlpha=o;if(t){x.save();x.transform(t[0],t[1],t[2],t[3],t[4],t[5]);x.drawImage(u,0,0);x.restore()}else x.drawImage(u,0,0);x.globalAlpha=1}f.c.splice(L,1)});LM.splice(L,1);cur.l=L-1;hist=[];sync()};
const hasAud=()=>!!(aud.getAttribute('src')||aud2.getAttribute('src')||aud3.getAttribute('src')||FX.some(c=>c.b||c.d)||(SC[si]&&(SC[si].auD||SC[si].au2D||SC[si].au3D||SC[si].au||SC[si].au2||SC[si].au3)));
const LO=()=>Math.min(frames.length,Math.max(1,+$('rf').value||1))-1,HI=()=>Math.min(frames.length,Math.max(LO()+1,+$('rt').value||frames.length))-1;
const tOf=i=>frames.slice(0,i).reduce((s,f)=>s+f.h,0)/(+$('fps').value||12);
let adt=[];
function playAud(t,d1=+$('d1').value||0,d2=+$('d2').value||0,d3=+$('d3').value||0){adt.forEach(clearTimeout);adt=[];[[aud,d1],[aud2,d2],[aud3,d3]].forEach(([a,d])=>{if(!a.getAttribute('src'))return;if(t>=d){a.currentTime=t-d;a.play().catch(()=>{})}else{a.pause();a.currentTime=0;adt.push(setTimeout(()=>a.play().catch(()=>{}),(d-t)*1000))}})}
function setAud2(u){if(u)aud2.src=u;else{aud2.removeAttribute('src');aud2.load()}}
function setAud3(u){if(u)aud3.src=u;else{aud3.removeAttribute('src');aud3.load()}}
$('ab3').onclick=()=>$('au3').click();
$('au3').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(aud3.src)URL.revokeObjectURL(aud3.src);aud3.src=URL.createObjectURL(f);SC[si].au3=aud3.src;{const r=new FileReader(),sc=SC[si];r.onload=()=>sc.au3D=r.result;r.readAsDataURL(f)}await acx();$('info').textContent='Effects loaded: '+f.name; drawWave();};
$('fv').oninput=()=>{const v=$('fv').value/100;if(G3)G3.gain.value=v;else aud3.volume=v};
$('ab2').onclick=()=>$('au2').click();
$('au2').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(aud2.src)URL.revokeObjectURL(aud2.src);aud2.src=URL.createObjectURL(f);SC[si].au2=aud2.src;{const r=new FileReader(),sc=SC[si];r.onload=()=>sc.au2D=r.result;r.readAsDataURL(f)}await acx();$('info').textContent='Music loaded: '+f.name; drawWave();};
$('mv').oninput=()=>{const v=$('mv').value/100;if(G2)G2.gain.value=v;else aud2.volume=v};
$('tg').onclick=()=>{if(pre())return;if(LM[cur.l].s){$('info').textContent='Turn off Hold (H) on this layer to tween it';return}const n=Math.min(120,Math.max(1,+$('tn').value|0)),dx=+$('tx').value||0,dy=+$('ty').value||0,rt=(+$('tr').value||0)*Math.PI/180,sc=Math.max(.05,(+$('ts').value||100)/100),m=+$('te').value,ez=t=>m==1?t*t*(3-2*t):m==2?1-(1-t)*(1-t):t,src=frames[cur.f],L=cur.l,out=[];const easeT=(tt,mode)=>mode===1?tt*tt*(3-2*tt):mode===2?1-(1-tt)*(1-tt):tt;function getEasing(fr){const k=+$('tce').value||1;return easeT(fr,k);} if(isRig(L)){const p0=rigCopy(rigPoseFor(cur.f,L)||LM[L].rig); const q0=pivot; let target=null; const noXform=(dx===0&&dy===0&&rt===0&&sc===1); if(noXform){ for(let i=cur.f+1;i<frames.length;i++){ if(frames[i].rig&&frames[i].rig[L]){ target=rigCopy(frames[i].rig[L]); break; } } } for(let i=1;i<=n;i++){const t=ez(i/n); const f=clone(src); f.h=1; let pose; if(target){ pose=rigLerp(p0,target,t); } else { pose=rigCopy(p0); const k=1+(sc-1)*t; const ang=rt*t; const cos=Math.cos(ang),sin=Math.sin(ang); for(const key in pose.j){let x=pose.j[key].x,y=pose.j[key].y; let ox=x-q0.x, oy=y-q0.y; ox*=k; oy*=k; const rx=ox*cos-oy*sin, ry=ox*sin+oy*cos; pose.j[key].x=q0.x+rx+dx*t; pose.j[key].y=q0.y+ry+dy*t; } } if(!f.rig)f.rig={}; f.rig[L]=pose; out.push(f); } frames.splice(cur.f+1,0,...out);hist=[];go(cur.f+1); return; } const q0=pivot,M0=src.c[L]._t||[1,0,0,1,0,0]; let kf=(TK[L]||[]).slice().sort((a,b)=>a.f-b.f);
  if(kf.length>1){
    const kA=kf[0], kB=kf[kf.length-1];
    for(let i=1;i<=n;i++){const T=i/n; const ee=getEasing(T); const A=[kA[0]??1,kA[1]??0,kA[2]??0,kA[3]??1,kA[4]??0,kA[5]??0]; const B=[kB[0]??1,kB[1]??0,kB[2]??0,kB[3]??1,kB[4]??0,kB[5]??0]; const M=A.map((v,idx)=>v+(B[idx]-v)*ee); const f=clone(src); f.h=1; setM(f.c[L],M); out.push(f);}
  } else {
    for(let i=1;i<=n;i++){const t=ez(i/n),f=clone(src);f.h=1;const k=1+(sc-1)*t,D=mul([1,0,0,1,dx*t,dy*t],about(q0,mul(rotM(rt*t),[k,0,0,k,0,0])));setM(f.c[L],mul(D,M0));out.push(f)}
  }
  frames.splice(cur.f+1,0,...out);hist=[];go(cur.f+1)};
function imgN(u){return new Promise(res=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.naturalWidth||1;c.height=i.naturalHeight||1;c.getContext('2d').drawImage(i,0,0);res(c)};i.onerror=()=>res(document.createElement('canvas'));i.src=u})}
function stampAt(x,p){const pr=PROPS[PSEL];if(!pr)return;const w=pr.c.width,h=pr.c.height,k=(+$('stz').value/100)*H/Math.max(w,h);let src=pr.c;
if($('stt').checked){const t=document.createElement('canvas');t.width=w;t.height=h;const y=t.getContext('2d');y.drawImage(pr.c,0,0);y.globalCompositeOperation='source-in';y.fillStyle=color;y.fillRect(0,0,w,h);src=t}
x.save();x.globalCompositeOperation='source-over';x.translate(p.x,p.y);x.rotate((+$('str').value||0)*Math.PI/180);x.scale($('stf').checked?-k:k,k);x.drawImage(src,-w/2,-h/2);x.restore()}
function propUI(){const g=$('pgrid');if(!g)return;g.innerHTML='';PROPS.forEach((q,i)=>{const c=document.createElement('canvas');c.width=c.height=64;c.title=q.n;const y=c.getContext('2d'),k=Math.min(60/q.c.width,60/q.c.height);y.drawImage(q.c,32-q.c.width*k/2,32-q.c.height*k/2,q.c.width*k,q.c.height*k);if(i==PSEL)c.className='cur';c.onclick=()=>{PSEL=i;propUI();setTool('stamp')};g.append(c)})}
$('stB').onclick=()=>setTool('stamp');
$('stI').onclick=()=>$('stfile').click();
$('stfile').onchange=async e=>{const fs=[...e.target.files];e.target.value='';for(const f of fs){const u=URL.createObjectURL(f);try{const i=await new Promise((res,rej)=>{const m=new Image();m.onload=()=>res(m);m.onerror=rej;m.src=u});const w=i.naturalWidth||512,h=i.naturalHeight||512,k=Math.min(1,1024/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));c.getContext('2d').drawImage(i,0,0,c.width,c.height);PROPS.push({n:f.name,c});PSEL=PROPS.length-1}catch(x){flash('Could not read '+f.name)}URL.revokeObjectURL(u)}propUI();if(PROPS.length)setTool('stamp');save()};
$('stD').onclick=()=>{if(PSEL<0)return;PROPS.splice(PSEL,1);PSEL=Math.min(PSEL,PROPS.length-1);propUI();save()};
propUI();
function mul(A,B){return[A[0]*B[0]+A[2]*B[1],A[1]*B[0]+A[3]*B[1],A[0]*B[2]+A[2]*B[3],A[1]*B[2]+A[3]*B[3],A[0]*B[4]+A[2]*B[5]+A[4],A[1]*B[4]+A[3]*B[5]+A[5]]}
const rotM=a=>[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0];
const about=(q,M)=>mul([1,0,0,1,q.x,q.y],mul(M,[1,0,0,1,-q.x,-q.y]));
function setM(q,M){if(Math.abs(M[0]-1)<1e-6&&Math.abs(M[3]-1)<1e-6&&Math.abs(M[1])<1e-6&&Math.abs(M[2])<1e-6&&Math.abs(M[4])<1e-3&&Math.abs(M[5])<1e-3)delete q._t;else q._t=M}
function bake(f,l){const q=frames[f]&&frames[f].c[l];if(!q||!q._t)return;const t=q._t,c=mk(),x=c.getContext('2d');x.transform(t[0],t[1],t[2],t[3],t[4],t[5]);x.drawImage(q,0,0);const qx=q.getContext('2d');qx.clearRect(0,0,W,H);qx.drawImage(c,0,0);delete q._t}
$('lrt').onclick=()=>{if(pre()||LM[cur.l].s)return;if(isRig(cur.l)){const p=defRig(LM[cur.l].rig?.scale||1);p.stroke=LM[cur.l].rig?.stroke||'#16202b';p.width=LM[cur.l].rig?.width||6;p.head=LM[cur.l].rig?.head||'solid';hist.push({f:cur.f,l:cur.l,rig:rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig)});redo=[];setRigPose(cur.f,cur.l,p);LM[cur.l].rig=rigCopy(p);sync();return}const q=frames[cur.f].c[cur.l];if(!q._t){flash('This layer has no transform in this frame');return}hist.push({f:cur.f,l:cur.l,t:[...q._t]});redo=[];delete q._t;sync()};
async function decBuf(d){try{const AC=window.OfflineAudioContext||window.webkitOfflineAudioContext;return await new AC(2,1,44100).decodeAudioData(dAB(d))}catch(e){return null}}
let fxs=[];
function stopFx(){fxs.forEach(n=>{try{n.stop()}catch(e){}});fxs=[]}
function playFx(t,fr,fps,clips){stopFx();if(!ACX||!G3||!clips||!clips.length)return;const now=ACX.currentTime+.03;for(const c of clips){if(!c.b)continue;let ts=0;for(let i=0;i<c.f&&i<fr.length;i++)ts+=fr[i].h/fps;const off=t-ts;if(off>=c.b.duration)continue;const src=ACX.createBufferSource();src.buffer=c.b;const g=ACX.createGain();g.gain.value=c.v==null?1:c.v;src.connect(g);g.connect(G3);if(off>0)src.start(now,off);else src.start(now-off);fxs.push(src)}}
function fxUI(){const g=$('fxl');if(!g)return;g.innerHTML='';FX.forEach((c,i)=>{const r=document.createElement('div');r.className='ly';const b=document.createElement('button');b.textContent='Fr '+(c.f+1);b.title='Go to this frame';b.onclick=()=>go(c.f);const n=document.createElement('span');n.textContent=c.n;n.title=c.n;n.style.cssText='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';const v=document.createElement('input');v.type='range';v.min=5;v.max=100;v.value=(c.v==null?1:c.v)*100;v.oninput=()=>{c.v=v.value/100};const x=document.createElement('button');x.textContent='✕';x.title='Remove this effect';x.onclick=()=>{FX.splice(i,1);fxUI();buildTL();save()};r.append(b,n,v,x);g.append(r)})}
$('fxa').onclick=()=>{if(busy)return;$('fxf').click()};
$('fxf').onchange=async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;const f0=cur.f,sc=SC[si];for(const f of fs){const d=await new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x.readAsDataURL(f)});const b=await decBuf(d);if(!b){flash('Could not read '+f.name);continue}(SC[si]===sc?FX:(sc.fx=sc.fx||[])).push({n:f.name,f:f0,d,b,v:1})}fxUI();buildTL();save();flash('Effect added at frame '+(f0+1)); drawWave();};
$('fxr').onclick=()=>{if(busy)return;const k=FX.filter(c=>c.f!=cur.f);FX.splice(0,FX.length,...k);fxUI();buildTL();save()};
const MN=['Shut','Small','Mid','Wide'];
function mouthUI(){MN.forEach((n,i)=>{const b=$('ms'+i);if(b)b.textContent=n+(MS[i]?' ✓':'')})}
MN.forEach((n,i)=>$('ms'+i).onclick=()=>{if(busy)return;if(LM[cur.l].s){flash('Turn off Hold on this layer first');return}bake(cur.f,cur.l);MS[i]=cloneC(lay());mouthUI();flash('Saved mouth shape: '+n);save()});
$('mc').onclick=()=>{MS.fill(null);mouthUI();flash('Mouth shapes cleared');save()};
const dAB=d=>{const bin=atob(d.split(',')[1]),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a.buffer};
{const b=$('ma');b.onclick=async()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Overwrite layer?';setTimeout(()=>{b.dataset.a='';b.textContent='Apply to range'},3000);return}b.dataset.a='';b.textContent='Apply to range';
if(pre())return;const s=SC[si];
if(!s.auD){flash('Add a dialogue track first, and wait a moment for it to load');return}
if(LM[cur.l].s){flash('Turn off Hold on this layer first');return}
const have=MS.map((m,i)=>m?i:-1).filter(i=>i>=0);if(!have.length){flash('Save at least one mouth shape first');return}
flash('Analysing dialogue...');let buf;
try{const AC=window.OfflineAudioContext||window.webkitOfflineAudioContext;buf=await new AC(1,1,44100).decodeAudioData(dAB(s.auD))}catch(e){flash('Could not read the dialogue audio');return}
const ch=buf.getChannelData(0),sr=buf.sampleRate,fps=+$('fps').value||12,d1=s.d1||0,lo=LO(),hi=HI(),R=[];
for(let i=lo;i<=hi;i++){const t0=tOf(i)-d1,t1=t0+frames[i].h/fps,a=Math.max(0,Math.floor(t0*sr)),z=Math.min(ch.length,Math.floor(t1*sr));let e=0,n=0;const st=Math.max(1,Math.floor((z-a)/400));for(let k=a;k<z;k+=st){e+=ch[k]*ch[k];n++}R.push(n?Math.sqrt(e/n):0)}
const srt=[...R].sort((a,b)=>a-b),pk=srt[Math.floor(srt.length*.95)]||srt[srt.length-1]||0,sens=(+$('msn').value||50)/50;
const q=R.map(v=>{const l=pk>0?v/pk*sens:0;return l<.1?0:l<.35?1:l<.65?2:3});
for(let i=1;i<q.length-1;i++)if(q[i]!=q[i-1]&&q[i]!=q[i+1]&&q[i-1]==q[i+1])q[i]=q[i-1];
const pick=k=>{for(let j=k;j>=0;j--)if(MS[j])return j;return have[0]};
for(let i=lo;i<=hi;i++){const q=frames[i].c[cur.l];delete q._t;const x=q.getContext('2d');x.clearRect(0,0,W,H);x.drawImage(MS[pick(q[i-lo])],0,0)}
hist=[];redo=[];sync();flash('Mouth shapes applied to frames '+(lo+1)+' to '+(hi+1))}}
const DB=()=>new Promise((res,rej)=>{const r=indexedDB.open('flipbook',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>res(r.result);r.onerror=()=>rej()});
let st=0;function save(){clearTimeout(st);st=setTimeout(async()=>{try{const d=await DB();d.transaction('p','readwrite').objectStore('p').put(pack(),'cur')}catch(e){}},W*H>1e6?6000:1500)}
async function load(){try{const d=await DB();const r=await new Promise((res,rej)=>{const q=d.transaction('p').objectStore('p').get('cur');q.onsuccess=()=>res(q.result);q.onerror=rej});if(!r)return;await unpack(r);sync()}catch(e){}}
$('nw').onclick=()=>{const b=$('nw');if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Click again to clear';setTimeout(()=>{b.dataset.a='';b.textContent='New'},3000);return}b.dataset.a='';b.textContent='New';LM=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0}];frames=[newFrame()];cur={f:0,l:1};hist=[];bg='#ffffff';$('bgc').value=bg;SC=[{n:'Scene 1',au:''}];si=0;CAM=[];REF=null;CAPS=[];MS=[null,null,null,null];FX=[];PROPS=[];PSEL=-1;propUI();FLASHES=[];window._flashes=[];$('d1').value=0;$('d2').value=0;$('d3').value=0;setAud('');setAud2('');setAud3('');fillSC();sync()};
const lay=()=>LM[cur.l].s&&LM[cur.l].sc?LM[cur.l].sc:frames[cur.f].c[cur.l],lc=()=>lay().getContext('2d');
function bindLayerFX(){
  const lb=$('lblend'); if(lb) lb.onchange=()=>{ if(!LM[cur.l])return; LM[cur.l].blend=lb.value; render(); frames.forEach((_,k)=>thumb(k)); save(); };
  const mb=$('mblur'); if(mb) mb.oninput=()=>{ if(!LM[cur.l])return; LM[cur.l].blur=+mb.value||0; render(); frames.forEach((_,k)=>thumb(k)); save(); };
  const cb=$('chroma'); if(cb) cb.oninput=()=>{ if(!LM[cur.l])return; LM[cur.l].chroma=+cb.value||0; render(); frames.forEach((_,k)=>thumb(k)); save(); };
  const em=$('eraseMode'); if(em) em.onchange=()=>{ eraseMode=em.value; };
}
let eraseMode='normal';
let shapeA=null; // {points:[{x,y}], layer, frame}
let lastLassoPts=null;
bindLayerFX();
const txtBtn=$('txtBtn'); if(txtBtn) txtBtn.onclick=()=>{ setTool('text'); flash('Text tool: click canvas to place text.'); };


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
    if(pre()) return;
    if(!shapeA){ flash('Set Shape A first (use Lasso or draw a shape).'); return; }
    if(shapeA.layer!==cur.l){ flash('Shape tween: switch to the same layer used for Shape A (layer '+(shapeA.layer+1)+').'); cur.l=shapeA.layer; sync(); return; }
    const b= captureShapeFromCurrentSelectionOrLayer(); if(!b||!b.pts){ flash('Could not read Shape B.'); return; }
    const n=Math.max(1,Math.min(60, +($('stFrames')?.value||8)));
    const start=cur.f; const out=[];
    for(let i=1;i<=n;i++){ const t=i/(n+1); const pts=lerpPts(shapeA.pts,b.pts,t); const fr=clone(frames[start]); fr.h=1; // clear target layer then draw morphed shape
      const c=fr.c[cur.l]; const x=c.getContext('2d'); x.clearRect(0,0,W,H); x.save(); x.strokeStyle=color; x.fillStyle=color; x.lineWidth=size; x.lineJoin='round'; x.lineCap='round';
      // simple morph stroke/fill
      drawShapePoints(x,pts,true); x.globalAlpha=0.15; x.fill(); x.globalAlpha=1; x.stroke(); x.restore();
      out.push(fr);
    }
    frames.splice(start+1,0,...out); hist=[]; go(start+1); flash(`Shape tween generated (${out.length} frames). Tip: use line/shape drawings for best results.`);
  };
}
bindShapeTweenUI();

function pushH(){if(isRig(cur.l)){hist.push({f:cur.f,l:cur.l,rig:rigCopy(rigPoseFor(cur.f,cur.l)||LM[cur.l].rig)});if(hist.length>30)hist.shift();redo=[];return}hist.push({f:cur.f,l:cur.l,d:lc().getImageData(0,0,W,H)});if(hist.length>30)hist.shift();redo=[]}
function undo(){const h=hist.pop();if(!h)return;if('rig' in h){const curPose=rigPoseFor(h.f,h.l); redo.push({f:h.f,l:h.l,rig:curPose?rigCopy(curPose):null}); setRigPose(h.f,h.l,rigCopy(h.rig)); LM[h.l].rig=rigCopy(h.rig); cur.f=h.f;cur.l=h.l;sync();return}if('t' in h){const q=frames[h.f]&&frames[h.f].c[h.l];if(!q)return;redo.push({f:h.f,l:h.l,t:q._t?[...q._t]:null});if(h.t)q._t=h.t;else delete q._t;cur.f=h.f;cur.l=h.l;sync();return}const x=(LM[h.l].s&&LM[h.l].sc?LM[h.l].sc:frames[h.f]?.c[h.l])?.getContext('2d');if(!x)return;redo.push({f:h.f,l:h.l,d:x.getImageData(0,0,W,H)});x.putImageData(h.d,0,0);cur.f=h.f;cur.l=h.l;sync()}
function redoF(){const h=redo.pop();if(!h)return;if('rig' in h){const curPose=rigPoseFor(h.f,h.l); hist.push({f:h.f,l:h.l,rig:curPose?rigCopy(curPose):null}); if(h.rig){setRigPose(h.f,h.l,rigCopy(h.rig)); LM[h.l].rig=rigCopy(h.rig);} cur.f=h.f;cur.l=h.l;sync();return}if('t' in h){const q=frames[h.f]&&frames[h.f].c[h.l];if(!q)return;hist.push({f:h.f,l:h.l,t:q._t?[...q._t]:null});if(h.t)q._t=h.t;else delete q._t;cur.f=h.f;cur.l=h.l;sync();return}const x=(LM[h.l].s&&LM[h.l].sc?LM[h.l].sc:frames[h.f]?.c[h.l])?.getContext('2d');if(!x)return;hist.push({f:h.f,l:h.l,d:x.getImageData(0,0,W,H)});x.putImageData(h.d,0,0);cur.f=h.f;cur.l=h.l;sync()}
$('undo').onclick=undo;$('redo').onclick=redoF;
const pt=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height,p:e.pointerType=='pen'?Math.max(.1,e.pressure):.6}};
let drw=null;
cv.onpointerdown=e=>{dismissEmptyHint();if(e.button==1||e.altKey){e.preventDefault();cv.setPointerCapture(e.pointerId);pan={x:e.clientX,y:e.clientY,px:PX,py:PY};return}if(busy)return;if(playing)stop();if(!LM[cur.l].v){flash('Layer is hidden');return}cv.setPointerCapture(e.pointerId);const p=pt(e);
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
  if(!LM[cur.l].s&&tool!='move'&&tool!='rot'&&tool!='scl')bake(cur.f,cur.l);
  if(tool=='fill'){pushH();fill(p.x|0,p.y|0);return}
  if(tool=='lasso'){drw={lasso:1,pts:[p]};return}
  if(tool=='text'){
    pushH(); const x=lc(); const txt=($('txtIn')?.value||'Text').slice(0,120); const fs=Math.max(8,Math.min(300,+($('txtSize')?.value||48))); const ff=$('txtFont')?.value||'Impact, Arial Black, sans-serif';
    x.save(); x.fillStyle=color; x.strokeStyle='#00000055'; x.lineWidth=Math.max(1,fs*0.06); x.font=`${fs}px ${ff}`; x.textBaseline='top'; x.fillText(txt,p.x,p.y); x.restore(); sync1(); drw=null; thumb(cur.f); save(); return;
  }
  if((tool=='move'||tool=='rot'||tool=='scl')&&!LM[cur.l].s){const q=frames[cur.f].c[cur.l];hist.push({f:cur.f,l:cur.l,t:q._t?[...q._t]:null});if(hist.length>30)hist.shift();redo=[];drw={xf:1,k:tool,s:p,o:q._t?[...q._t]:[1,0,0,1,0,0]};return}
  pushH();const x=lc();
  if(tool=='stamp'){if(PSEL<0||!PROPS[PSEL]){hist.pop();flash('Import a picture and pick it first');return}drw={stamp:1,snap:x.getImageData(0,0,W,H)};stampAt(x,p);sync1();return}
  if(tool=='move'||tool=='rot'||tool=='scl'){const cp=mk();cp.getContext('2d').drawImage(lay(),0,0);drw={mv:1,k:tool,s:p,cp};return}
  drw={s:p,l:p,m:p,snap:['line','rect','ell'].includes(tool)?x.getImageData(0,0,W,H):null,sp:p};
  if(tool=='brush'||tool=='eraser'){
    if(tool==='eraser' && eraseMode==='fills'){
      // Fill-erase: remove connected painted region under pointer (best-effort for raster art)
      drw=null;
      eraseFillAt(x,p.x|0,p.y|0);
      sync(); save();
      return;
    }
    if(tool==='eraser' && eraseMode!=='normal') drw.eraseMode=eraseMode, drw.eraseSnap=x.getImageData(0,0,W,H), drw.erasePath=[p];
    setup(x);x.beginPath();x.arc(p.x,p.y,size*(.35+p.p*.65)/2,0,7);x.fillStyle=color;x.fill();x.globalCompositeOperation='source-over';x.globalAlpha=1;sync1()
  }}
function setup(x){x.lineCap=x.lineJoin='round';x.strokeStyle=x.fillStyle=color;x.globalCompositeOperation=tool=='eraser'?'destination-out':'source-over'; if(tool==='eraser' && eraseMode==='fills'){x.globalAlpha=0.75;} else if(tool==='eraser' && eraseMode==='lines'){x.globalAlpha=0.45;} else {x.globalAlpha=1;} }
cv.onpointermove=e=>{if(pan){PX=pan.px+e.clientX-pan.x;PY=pan.py+e.clientY-pan.y;applyV();return}if(!drw)return;const x=(!isRig(cur.l)?lc():null),r=pt(e);
if(drw.beam){drw.e=r;sync1();return}
if(drw.rig){const pose=rigCopy(drw.pose); moveRigJoint(pose, drw.name, r); setRigPose(cur.f,cur.l,pose); LM[cur.l].rig=rigCopy(pose); sync1(); return}
if(drw.rigmv){const pose=rigCopy(drw.pose); const dx=r.x-drw.s.x,dy=r.y-drw.s.y; for(const k in pose.j){pose.j[k].x+=dx;pose.j[k].y+=dy;} setRigPose(cur.f,cur.l,pose); LM[cur.l].rig=rigCopy(pose); sync1(); return}
if(drw.rigxf){const pose=rigCopy(drw.pose); const q=pivot; const a=drw.s; if(drw.k=='rot'){const ang=Math.atan2(r.y-q.y,r.x-q.x)-Math.atan2(a.y-q.y,a.x-q.x); for(const k in pose.j){const dx=pose.j[k].x-q.x,dy=pose.j[k].y-q.y; pose.j[k].x=q.x+dx*Math.cos(ang)-dy*Math.sin(ang); pose.j[k].y=q.y+dx*Math.sin(ang)+dy*Math.cos(ang);} } else {const sc=Math.max(.2,Math.hypot(r.x-q.x,r.y-q.y)/Math.max(10,Math.hypot(a.x-q.x,a.y-q.y))); for(const k in pose.j){pose.j[k].x=q.x+(pose.j[k].x-q.x)*sc; pose.j[k].y=q.y+(pose.j[k].y-q.y)*sc;} } setRigPose(cur.f,cur.l,pose); LM[cur.l].rig=rigCopy(pose); sync1(); return}
if(drw.lasso){drw.pts.push(r);render();cx.save();cx.strokeStyle='#ff3b6b';cx.lineWidth=2;cx.setLineDash([6,5]);cx.beginPath();drw.pts.forEach((q,i)=>i?cx.lineTo(q.x,q.y):cx.moveTo(q.x,q.y));cx.closePath();cx.stroke();cx.restore();return}
if(drw.xf){const a=drw.s;let D;if(drw.k!='move'&&!drw.moved){if(Math.hypot(r.x-a.x,r.y-a.y)<5)return;drw.moved=1}if(drw.k=='move')D=[1,0,0,1,r.x-a.x,r.y-a.y];else{const q=pivot;if(drw.k=='rot')D=about(q,rotM(Math.atan2(r.y-q.y,r.x-q.x)-Math.atan2(a.y-q.y,a.x-q.x)));else{const k=Math.max(.05,Math.hypot(r.x-q.x,r.y-q.y)/Math.max(10,Math.hypot(a.x-q.x,a.y-q.y)));D=about(q,[k,0,0,k,0,0])}}setM(frames[cur.f].c[cur.l],mul(D,drw.o));sync1();return}
if(drw.stamp){x.putImageData(drw.snap,0,0);stampAt(x,r);sync1();return}
if(drw.mv){const a=drw.s,d=Math.hypot(r.x-a.x,r.y-a.y);if(drw.k!='move'&&!drw.moved){if(d<5)return;drw.moved=1}x.clearRect(0,0,W,H);x.save();if(drw.k=='move')x.translate(r.x-a.x,r.y-a.y);else{const q=pivot;x.translate(q.x,q.y);if(drw.k=='rot')x.rotate(Math.atan2(r.y-q.y,r.x-q.x)-Math.atan2(a.y-q.y,a.x-q.x));else{const k=Math.max(.05,Math.hypot(r.x-q.x,r.y-q.y)/Math.max(10,Math.hypot(a.x-q.x,a.y-q.y)));x.scale(k,k)}x.translate(-q.x,-q.y)}x.drawImage(drw.cp,0,0);x.restore();sync1();return}
if(drw.snap){x.putImageData(drw.snap,0,0);setup(x);x.lineWidth=size;x.beginPath();const a=drw.s,b=r;
if(tool=='line'){x.moveTo(a.x,a.y);x.lineTo(b.x,b.y)}else if(tool=='rect')x.rect(a.x,a.y,b.x-a.x,b.y-a.y);else x.ellipse((a.x+b.x)/2,(a.y+b.y)/2,Math.abs(b.x-a.x)/2,Math.abs(b.y-a.y)/2,0,0,7);x.stroke();x.globalCompositeOperation='source-over';sync1();return}
const k=1-smooth*.9,q={x:drw.sp.x+(r.x-drw.sp.x)*k,y:drw.sp.y+(r.y-drw.sp.y)*k,p:r.p};drw.sp=q;
if(tool==='eraser' && drw.erasePath) drw.erasePath.push(q);
const mid={x:(drw.l.x+q.x)/2,y:(drw.l.y+q.y)/2};setup(x);x.lineWidth=size*(.35+q.p*.65);x.beginPath();x.moveTo(drw.m.x,drw.m.y);x.quadraticCurveTo(drw.l.x,drw.l.y,mid.x,mid.y);x.stroke();x.globalCompositeOperation='source-over';x.globalAlpha=1;drw.l=q;drw.m=mid;sync1()}
cv.onpointerup=cv.onpointercancel=()=>{pan=null;if(!drw)return;if(drw.rig||drw.rigmv||drw.rigxf){drw=null;buildTL();render();save();return}if(drw.lasso){const P=drw.pts;drw=null;if(P.length>5)cutLasso(P);else sync1();return}if(drw.beam){const start=drw.s,raw=drw.e||drw.s;const dlen=Math.hypot(raw.x-start.x,raw.y-start.y); if(dlen>2){const ang=Math.atan2(raw.y-start.y,raw.x-start.x);const blen=Math.max(10,+($('bl').value)||Math.round(dlen));const end={x:start.x+Math.cos(ang)*blen,y:start.y+Math.sin(ang)*blen}; if(!SC[si].flashes)SC[si].flashes=[]; SC[si].flashes.push({f:cur.f,c:($('glowC')&&$('glowC').value)||'#7df9ff',t:0,beam:{start,end,ang,len:blen,steps:Math.max(2,Math.round(blen/3))}}); FLASHES=SC[si].flashes;} drw=null;sync1();save();return}if(drw.k&&drw.k!='move'&&!drw.moved){pivot={x:drw.s.x,y:drw.s.y};hist.pop();drw=null;sync1();return}
if(tool==='eraser' && drw.eraseMode==='lines' && drw.eraseSnap && drw.erasePath && drw.erasePath.length>1){
  const x=lc(); x.putImageData(drw.eraseSnap,0,0);
  for(let i=1;i<drw.erasePath.length;i++) eraseLineCleanup(x, drw.erasePath[i-1], drw.erasePath[i], Math.max(2,size*0.75));
  sync1();
}
drw=null;LM[cur.l].s?buildTL():thumb(cur.f);save()};
let raf=0;function sync1(){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;render()})}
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
const M=new Uint8Array(W*H),st=[sx+sy*W],tol=60;M[st[0]]=1;
while(st.length){const i=st.pop(),x=i%W,y=(i/W)|0;for(const j of [x>0?i-1:-1,x<W-1?i+1:-1,y>0?i-W:-1,y<H-1?i+W:-1]){if(j<0||M[j])continue;const q=j*4;if(Math.abs(d[q]-r)+Math.abs(d[q+1]-g)+Math.abs(d[q+2]-b)<=tol){M[j]=1;st.push(j)}}}
const x=lc(),im=x.getImageData(0,0,W,H),p=im.data,cc=hex(color),E=new Uint8Array(M);
for(let k=0;k<2;k++){const n=new Uint8Array(E);for(let y=1;y<H-1;y++)for(let xx=1;xx<W-1;xx++){const i=y*W+xx;if(E[i]||!(E[i-1]||E[i+1]||E[i-W]||E[i+W]))continue;n[i]=1}E.set(n)}
for(let i=0;i<E.length;i++)if(E[i]&&(M[i]||p[i*4+3]<255)){p[i*4]=cc[0];p[i*4+1]=cc[1];p[i*4+2]=cc[2];p[i*4+3]=255}
x.putImageData(im,0,0);sync();}
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function flash(t){$('info').textContent=t}

/* ===== Rig / VFX / Action additions ===== */
const RJOINTS=['head','neck','spineCtrl','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'];
function drawRigHandles(c,pose){const j=stretchedJoints(pose);c.save();c.fillStyle='#4fb0ff';c.strokeStyle='#fff';c.lineWidth=1.5;for(const k of RJOINTS){c.beginPath();c.arc(j[k].x,j[k].y,5,0,Math.PI*2);c.fill();c.stroke();}c.restore();}
function rigHit(pose,pt){const j=stretchedJoints(pose);let best=null,bd=999;for(const k of RJOINTS){const d=Math.hypot(j[k].x-pt.x,j[k].y-pt.y);if(d<bd){bd=d;best=k}}const rect=cv.getBoundingClientRect();const tol=Math.max(10,18*W/Math.max(1,rect.width));return bd<=tol?best:null}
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
function syncRigUI(){
  const m=LM[cur.l]; const rig=isRig(cur.l);
  $('rgc').disabled=$('rgw').disabled=$('rgh').disabled=$('rgs').disabled=!rig;
  $('rgk').disabled=$('rgR').disabled=!rig; $('psvPose').disabled=$('pdlPose').disabled=!rig;
  if(rig){const p=rigPoseFor(cur.f,cur.l)||m.rig; $('rgc').value=p.stroke||'#16202b'; $('rgw').value=p.width||6; $('rgh').value=p.head||'solid'; $('rgs').value=Math.round((p.scale||1)*100);}
  if(m){$('glowI').value=m.glow||0; $('glowC').value=m.glowC||'#7df9ff';}
  renderPoseList();
}
$('rgc').oninput=e=>{if(!isRig(cur.l))return;const p=getEditPose();p.stroke=e.target.value;commitRigPose(p)};
$('rgw').oninput=e=>{if(!isRig(cur.l))return;const p=getEditPose();p.width=+e.target.value||6;commitRigPose(p)};
$('rgh').onchange=e=>{if(!isRig(cur.l))return;const p=getEditPose();p.head=e.target.value;commitRigPose(p)};
$('rgs').oninput=e=>{if(!isRig(cur.l))return;const p=getEditPose();const ns=(+e.target.value||100)/100;const os=p.scale||1;const cxp=p.j.hip.x,cyp=p.j.hip.y;for(const k in p.j){p.j[k].x=cxp+(p.j[k].x-cxp)*ns/os;p.j[k].y=cyp+(p.j[k].y-cyp)*ns/os}p.scale=ns;commitRigPose(p)};
function getEditPose(){const m=LM[cur.l]; if(!isRig(cur.l))return null; let p=frames[cur.f].rig&&frames[cur.f].rig[cur.l]; if(!p){p=rigCopy(rigPoseFor(cur.f,cur.l)||m.rig); setRigPose(cur.f,cur.l,p)} return p}
function commitRigPose(p){setRigPose(cur.f,cur.l,p);LM[cur.l].rig=rigCopy(p); /* update as default for later frames without keys */ sync(); save()}
$('rgk').onclick=()=>{if(!isRig(cur.l))return;const p=getEditPose();setRigPose(cur.f,cur.l,rigCopy(p));flash('Rig pose keyframed at frame '+(cur.f+1));sync();save()};
$('rgR').onclick=()=>{if(!isRig(cur.l))return;const p=defRig(1);p.stroke=$('rgc').value;p.width=+$('rgw').value||6;p.head=$('rgh').value;setRigPose(cur.f,cur.l,p);LM[cur.l].rig=rigCopy(p);sync();save()};
$('rgi').onclick=()=>{if(!isRig(cur.l))return;if(pre())return;const n=Math.min(60,Math.max(2,(parseInt(prompt('Frames to interpolate (2-60):','8'),10)||0)));if(n<2)return;const startF=cur.f;const startPose=rigCopy(getEditPose());let endF=-1;for(let i=startF+1;i<frames.length;i++){if(frames[i].rig&&frames[i].rig[cur.l]){endF=i;break;}}if(endF<0){flash('No keyed rig pose found ahead');return;}const endPose=rigCopy(frames[endF].rig[cur.l]);const mode=+$('te').value||1;const ease=t=>mode===1?t*t*(3-2*t):mode===2?1-(1-t)*(1-t):t;const out=[];for(let i=1;i<n;i++){const t=ease(i/n);const fr=clone(frames[startF]);fr.h=1;const pose=rigLerp(startPose,endPose,t);if(!fr.rig)fr.rig={};fr.rig[cur.l]=pose;out.push(fr);}frames.splice(startF+1,0,...out);hist=[];go(startF+1);sync();flash('Interpolated '+out.length+' frames between rig poses');save();};

function attachProp(socket){if(!isRig(cur.l))return flash('Select a Rig layer'); if(PSEL<0||!PROPS[PSEL])return flash('Select a prop first'); const p=getEditPose(); p.prop={id:PSEL,socket,rot:+$('str').value||0,size:(+$('stz').value||30)/100,flip:$('stf').checked,pivot:{x:+$('apx').value||0.5,y:+$('apy').value||0.5}}; commitRigPose(p); flash('Prop attached to '+(socket==='rHa'?'right':'left')+' hand');}
$('sockR').onclick=()=>attachProp('rHa');
$('sockL').onclick=()=>attachProp('lHa');
$('sockOff').onclick=()=>{if(!isRig(cur.l))return; const p=getEditPose(); p.prop=null; commitRigPose(p); flash('Prop detached');};
$('thrw').onclick=()=>{if(!isRig(cur.l))return flash('Select a Rig layer'); const p=getEditPose(); if(!p.prop){flash('Attach a prop first');return;} p.prop.released=true; p.prop.init=false; p.prop.spin=0; p.prop.gravity=0.6; p.prop.motion='arc'; const prevPose=rigPoseFor(cur.f-1,cur.l); const curPose=rigPoseFor(cur.f,cur.l)||p; const sock=p.prop.socket||'rHa'; const hand=curPose?.j?.[sock]||{x:W/2,y:H/2}; p.prop.start={x:hand.x,y:hand.y}; p.prop.releaseFrame=cur.f; p.prop.t=0;
  if(prevPose&&curPose&&prevPose.j[sock]&&curPose.j[sock]){ p.prop.v={x:(curPose.j[sock].x-prevPose.j[sock].x)*1.6,y:(curPose.j[sock].y-prevPose.j[sock].y)*1.2 - 2}; }
  else { p.prop.v={x:6,y:-6}; }
  // precompute a nice arc end/height for deterministic frame-based path rendering
  const vx=p.prop.v.x||0, vy=p.prop.v.y||0; p.prop.arc={x0:hand.x,y0:hand.y,x1:hand.x+vx*18,y1:Math.min(H-20,hand.y+Math.max(60,Math.abs(vy)*18)),h:Math.max(40,Math.abs(vy)*18+30),dur:24};
  commitRigPose(p); flash('Prop thrown - arc motion active (uses AvA parabolic path)'); save();};

$('rgFlip').onclick=()=>{if(!isRig(cur.l))return flash('Select a Rig layer'); const p=getEditPose(); const cxp=p.j.hip.x; const mirrorX=k=>p.j[k].x=cxp-(p.j[k].x-cxp);
  // swap left/right
  const pairs=[['lSh','rSh'],['lEl','rEl'],['lHa','rHa'],['lKn','rKn'],['lFo','rFo']];
  pairs.forEach(([l,r])=>{const lx=p.j[l].x,ly=p.j[l].y; p.j[l].x=p.j[r].x; p.j[l].y=p.j[r].y; p.j[r].x=lx; p.j[r].y=ly;});
  ['head','neck','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'].forEach(mirrorX);
  if(p.prop){p.prop.socket = p.prop.socket==='rHa'?'lHa':'rHa'; p.prop.flip=!p.prop.flip;}
  commitRigPose(p); flash('Pose flipped');};

$('rgDup').onclick=()=>{if(!isRig(cur.l))return flash('Select a Rig layer'); const src=LM[cur.l]; const pose=rigCopy(rigPoseFor(cur.f,cur.l)||src.rig);
  // offset a bit
  for(const k in pose.j){pose.j[k].x += 40; pose.j[k].y += 10;}
  const colors=['#1f6feb','#e5484d','#f5a524','#46a758','#6e56cf','#111827'];
  const color=colors[(LM.filter(m=>m.type==='rig').length)%colors.length];
  pose.stroke=color;
  const L={n:'Rig '+(LM.filter(m=>m.type==='rig').length+1),v:1,o:1,type:'rig',rig:rigCopy(pose),glow:0,glowC:color};
  LM.splice(cur.l+1,0,L);
  frames.forEach(f=>{f.c.splice(cur.l+1,0,mk()); if(!f.rig)f.rig={}; const nr={}; for(const k in f.rig){const ki=+k; nr[ki>=cur.l+1?ki+1:ki]=f.rig[k];} f.rig=nr; f.rig[cur.l+1]=rigCopy(pose);});
  cur.l++; hist=[]; sync(); flash('Rig duplicated');};

/* Pose presets */
let POSES=[
  {n:'Idle',d:null},{n:'Guard',d:null},{n:'Wind-Up',d:null},{n:'Punch',d:null},{n:'Flying Kick',d:null},{n:'Knockback',d:null},
  {n:'Neutral',d:null},{n:'Tucked Flip',d:null},{n:'Landing Crouch',d:null},{n:'Hover Guard',d:null}
];
function makePose(name){ // built-in poses relative to canvas
  const cx=W/2,cy=H/2,s=Math.min(W,H)*0.18; const b=defRig(1); const J=b.j;
  if(name==='Neutral'){return b}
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
function renderPoseList(){const g=$('poses');g.innerHTML='';POSES.forEach((p,i)=>{const b=document.createElement('button');b.textContent=p.n;b.title='Apply pose';b.dataset.coachPose=({Neutral:'neutral',Idle:'neutral','Tucked Flip':'tuckedFlip','Flying Kick':'flyingKick',Punch:'flyingKick','Landing Crouch':'landingCrouch',Knockback:'landingCrouch','Hover Guard':'hoverGuard',Guard:'hoverGuard'})[p.n]||'';b.addEventListener('click',()=>{if(b.dataset.coachPose){directorPose=b.dataset.coachPose;updateCoachHighlights()}});b.onclick=()=>{if(!isRig(cur.l))return flash('Select a Rig layer first');const pose=p.d?rigCopy(p.d):makePose(p.n);const curp=getEditPose();const before=JSON.stringify([pose.j.head.y,pose.j.lFo.y,pose.j.rFo.y]); normalizePoseToRigScale(pose, curp); const after=JSON.stringify([pose.j.head.y,pose.j.lFo.y,pose.j.rFo.y]); if(p.d && before!==after){ p.d = rigCopy(pose); save(); }
  pose.stroke=curp.stroke;pose.width=curp.width;pose.head=curp.head; // keep style
  // scale/translate pose to current hip position
  const dx=curp.j.hip.x-pose.j.hip.x, dy=curp.j.hip.y-pose.j.hip.y; for(const k in pose.j){pose.j[k].x+=dx;pose.j[k].y+=dy}
  commitRigPose(pose);};g.appendChild(b);});updateCoachHighlights()}
$('psvPose').onclick=()=>{if(!isRig(cur.l))return;const n=prompt('Pose name:','Pose '+(POSES.length+1)); if(!n)return; POSES.push({n:n.slice(0,24),d:rigCopy(getEditPose())});renderPoseList();save();};
$('pdlPose').onclick=()=>{if(!POSES.length)return;const n=prompt('Delete pose name (exact):'); const i=POSES.findIndex(p=>p.n===n); if(i<0)return flash('Pose not found'); POSES.splice(i,1);renderPoseList();save();};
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
  const builtIn = ['Idle','Guard','Wind-Up','Punch','Flying Kick','Knockback','Neutral','Tucked Flip','Landing Crouch','Hover Guard'];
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
function importPoseLibraryObject(obj){
  let presets=null; let meta={};
  if(obj && obj.poseLibrary && obj.poseLibrary.presets){ presets=obj.poseLibrary.presets; meta=obj.poseLibrary.meta||{}; }
  else if(obj && obj.poseLibrary && typeof obj.poseLibrary==='object' && !Array.isArray(obj.poseLibrary)){
    const keys=Object.keys(obj.poseLibrary);
    const looksLikeMap = keys.length && keys.every(k=>obj.poseLibrary[k] && typeof obj.poseLibrary[k]==='object' && ('hip' in obj.poseLibrary[k] || 'head' in obj.poseLibrary[k]));
    if(looksLikeMap) presets=obj.poseLibrary;
  }
  else if(obj && obj.presets && typeof obj.presets==='object'){ presets=obj.presets; meta=obj.meta||{}; }
  else if(obj && typeof obj==='object' && !Array.isArray(obj)){
    // maybe direct name->pose map
    const keys=Object.keys(obj);
    const looksLikeMap = keys.length && keys.every(k=>obj[k] && typeof obj[k]==='object' && ('hip' in obj[k] || 'head' in obj[k]));
    if(looksLikeMap) presets=obj;
  }
  if(!presets) presets={};
  const names=Object.keys(presets);
  let added=0, synthesized=0;
  names.forEach(name=>{
    const src=presets[name]; if(!src || typeof src!=='object') return;
    const p=mapImportedPosePreset(name, src, meta);
    const i=POSES.findIndex(x=>x.n===p.n);
    if(i>=0) POSES[i]=p; else POSES.push(p);
    added++;
  });
  // Also support pose refs used in beats even when the preset coordinates are missing.
  const refs = collectReferencedPoseNames(obj);
  refs.forEach(name=>{
    if(!name) return;
    if(POSES.some(x=>x.n===name)) return;
    const p = makeNamedPose(name);
    POSES.push(p);
    synthesized++;
  });
  if(!names.length && !refs.length) throw new Error('No pose presets or pose references found in this JSON.');
  renderPoseList(); save();
  return {added, synthesized, total:added+synthesized, refs:refs.length};
}
$('pimPose').onclick=()=>{ $('pifPose').click(); };
$('pifPose').onchange=async(e)=>{
  const f=e.target.files && e.target.files[0]; e.target.value=''; if(!f) return;
  try{
    const txt=await f.text();
    const obj=JSON.parse(txt);
    const r=importPoseLibraryObject(obj);
    const total=(r&&r.total)!=null?r.total:r;
    const extra=(r&&r.synthesized)?(' ('+r.synthesized+' missing pose ref(s) auto-added)'):'';
    flash('Imported '+total+' pose preset(s)'+extra+'. Select a Rig layer, then click a pose.');
  }catch(err){ console.error(err); flash('Pose import failed: '+((err&&err.message)||err)); }
};
renderPoseList();

const directorMotionNames=['dampedBounce','parabolicArc','anticipationSnap','overshootSettle','sCurveWhip','zigZagRicochet','spiralVortex','figureEightLoop','jitterVibration'];
const directorToolNames=['addStickman','addWindow','addToolbarProp','selectMove','addImpact'];
const directorPoseNames=['neutral','tuckedFlip','flyingKick','landingCrouch','hoverGuard'];
function clampStagePoint(point){
  if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))throw new Error('Every director step needs finite coordinates.');
  return{x:Math.max(60,Math.min(W-60,point.x)),y:Math.max(60,Math.min(H-60,point.y))};
}
function sanitizeDirectorPlan(raw){
  if(!raw||!Array.isArray(raw.steps)||raw.steps.length<3||raw.steps.length>8)throw new Error('The plan must contain 3 to 8 steps.');
  const steps=raw.steps.map((step,index)=>{
   if(!step||!Number.isFinite(+step.atTime)||+step.atTime<0)throw new Error(`Step ${index+1} has an invalid timestamp.`);
   const tool=String(step.requiredTool||'');
   if(!directorToolNames.includes(tool))throw new Error(`Step ${index+1} has an unsupported tool.`);
   const charTool = (tool==='addStickman'||tool==='selectMove');
   let motion = step.requiredMotion!=null ? String(step.requiredMotion) : (charTool ? 'overshootSettle' : '');
   let pose = step.requiredPose!=null ? String(step.requiredPose) : (charTool ? 'neutral' : '');
   if(charTool){
     if(!directorMotionNames.includes(motion)) motion='overshootSettle';
     if(!directorPoseNames.includes(pose)) pose='neutral';
   } else {
     if(motion && !directorMotionNames.includes(motion)) motion='';
     if(pose && !directorPoseNames.includes(pose)) pose='';
   }
   const target=clampStagePoint(step.target||{x:W/2,y:H/2});
   const from=clampStagePoint(step.from||target);
   const atTime=+step.atTime;
   let directions=String(step.instruction||`At ${atTime}s, use ${tool} at (${Math.round(target.x)}, ${Math.round(target.y)}).`);
   const coordinateMatches=[...directions.matchAll(/\(\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*\)/g)];
   const lastCoordinate=coordinateMatches[coordinateMatches.length-1];
   if(lastCoordinate)directions=directions.slice(0,lastCoordinate.index)+`(${Math.round(target.x)}, ${Math.round(target.y)})`+directions.slice(lastCoordinate.index+lastCoordinate[0].length);
   const meta = charTool ? ` Motion: ${motion}; pose: ${pose}; tool: ${tool}; click (${Math.round(target.x)}, ${Math.round(target.y)}) at ${atTime}s.` : ` Tool: ${tool}; click (${Math.round(target.x)}, ${Math.round(target.y)}) at ${atTime}s.`;
   const completeDirections = /Motion:|Tool:/.test(directions) ? directions : (directions + meta);
   const out={step:index+1,instruction:completeDirections.slice(0,700),
     shortHint:String(step.shortHint||`Step ${index+1} (${atTime}s)`).slice(0,80),atTime,requiredTool:tool,
     from,target,tolerance:Number.isFinite(+step.tolerance)?Math.max(0,Math.min(150,+step.tolerance)):36};
   if(motion) out.requiredMotion=motion;
   if(pose) out.requiredPose=pose;
   return out;
  });
  const suggestions = Array.isArray(raw.missingSuggestions) ? raw.missingSuggestions.filter(s=>s&&s.injectStep).slice(0,3).map(s=>({
    missingItem:String(s.missingItem||'Suggestion').slice(0,60),
    whyItHelps:String(s.whyItHelps||'').slice(0,180),
    injectStep:s.injectStep
  })) : [];
  const qaReport = (raw.qaReport && typeof raw.qaReport==='object') ? { passed:!!raw.qaReport.passed, warnings:Array.isArray(raw.qaReport.warnings)?raw.qaReport.warnings.slice(0,8).map(String):[] } : {passed:true,warnings:[]};
  return{title:String(raw.title||'Director Plan').slice(0,100),sceneScore:Math.max(1,Math.min(100,Number(raw.sceneScore)||70)),missingSuggestions:suggestions,qaReport,steps};
}
const sampleDirectorPlan={title:'Toolbar Heist & Window Smash',steps:[
  {instruction:'At 0.0s, choose +Rig and place the hero at (180, 420).',shortHint:'Place Stickman (0.0s)',atTime:0,requiredTool:'addStickman',requiredMotion:'parabolicArc',requiredPose:'hoverGuard',from:{x:180,y:420},target:{x:180,y:420},tolerance:40},
  {instruction:'At 0.0s, choose Desktop window and click the target at (620, 260).',shortHint:'Place UI Window (0.0s)',atTime:0,requiredTool:'addWindow',requiredMotion:'overshootSettle',requiredPose:'neutral',from:{x:620,y:260},target:{x:620,y:260},tolerance:40},
  {instruction:'Scrub to 1.0s, select Parabolic arc and Tucked Flip, then click (380, 160).',shortHint:'Jump Flip Peak (1.0s)',atTime:1,requiredTool:'selectMove',requiredMotion:'parabolicArc',requiredPose:'tuckedFlip',from:{x:180,y:420},target:{x:380,y:160},tolerance:36},
  {instruction:'Scrub to 1.7s, select Impact shake, Anticipation snap and Flying Kick, then click (620, 260).',shortHint:'Flying Kick Smash (1.7s)',atTime:1.7,requiredTool:'addImpact',requiredMotion:'anticipationSnap',requiredPose:'flyingKick',from:{x:380,y:160},target:{x:620,y:260},tolerance:36}
]};
function updateCoachHighlights(){
  document.querySelectorAll('.coach-highlight').forEach(el=>el.classList.remove('coach-highlight'));
  const step=directorCoach&&directorCoach.currentStep;if(!step)return;
  const toolButton={addStickman:$('lr'),addWindow:$('bgDesk'),addToolbarProp:$('stB'),selectMove:document.querySelector('.tb[data-t="move"]'),addImpact:$('shake')}[step.requiredTool];
  if(toolButton)toolButton.classList.add('coach-highlight');
  if(step.requiredMotion)$('mpPath').classList.add('coach-highlight');
  const poseButton=document.querySelector(`#poses [data-coach-pose="${step.requiredPose}"]`);
  if(poseButton)poseButton.classList.add('coach-highlight');
  const lastFrameTime=tOf(Math.max(0,frames.length-1));
  if(step.atTime>lastFrameTime)$('fa').classList.add('coach-highlight');
}
function renderDirectorChecklist(){
  const list=$('directorSteps');if(!list||!directorCoach)return;
  list.replaceChildren();
  directorCoach.steps.forEach((step,index)=>{
   const item=document.createElement('li');
   item.className=index===directorCoach.currentStepIndex?'active':step.skipped?'skipped':step.completed?'complete':'';
   const marker=document.createElement('span');marker.className='director-step-marker';
   marker.textContent=step.skipped?'–':step.completed?'✓':String(index+1);
   const text=document.createElement('span');text.textContent=step.instruction;
   item.append(marker,text);list.append(item);
  });
  $('directorTitle').textContent=window._avaDirectorPlanTitle||'AI Director';
  const planLabel=window._avaDirectorIsSample?'Sample plan (not generated from your idea) · ':'';
  if(directorCoach.currentStep){
    const lastFrameTime=tOf(Math.max(0,frames.length-1));
    $('directorStatus').textContent=directorCoach.currentStep.atTime>lastFrameTime
      ?`${planLabel}Step ${directorCoach.currentStepIndex+1} of ${directorCoach.steps.length} · Add frames to reach ${directorCoach.currentStep.atTime}s.`
      :`${planLabel}Step ${directorCoach.currentStepIndex+1} of ${directorCoach.steps.length}`;
  }else $('directorStatus').textContent=window._avaDirectorIsSample?'Sample plan complete.':'Plan complete';
  updateCoachHighlights();
}
function ensureDirectorPosePresets(){
  for(const name of ['Neutral','Tucked Flip','Flying Kick','Landing Crouch','Hover Guard']){
    if(!POSES.some(pose=>pose.n===name))POSES.push({n:name,d:null});
  }
}
function renderDirectorNotes(plan){
  const notes=$('directorNotes'); const sug=$('directorSuggestions');
  if(notes){ const qa=plan&&plan.qaReport; const warn=(qa&&qa.warnings&&qa.warnings.length)?('\nQA: '+qa.warnings.join(' | ')) : '';
    notes.textContent = plan ? (`Score: ${plan.sceneScore||'-'}/100${warn}`) : ''; }
  if(sug){
    sug.replaceChildren();
    (plan&&plan.missingSuggestions||[]).forEach((s,i)=>{
      const row=document.createElement('div'); row.style.cssText='border:1px solid var(--line);border-radius:6px;padding:6px;background:var(--panel2);display:flex;gap:6px;align-items:flex-start;';
      const txt=document.createElement('div'); txt.style.cssText='font-size:12px;color:var(--tx);flex:1;'; txt.textContent = (s.missingItem? s.missingItem+': ':'') + (s.whyItHelps||'');
      const btn=document.createElement('button'); btn.textContent='Add'; btn.onclick=()=>{
        if(!window._avaDirectorPlan || !s.injectStep) return;
        const p=window._avaDirectorPlan; const merged=[...(p.steps||[]), {...s.injectStep}].sort((a,b)=>(+a.atTime||0)-(+b.atTime||0));
        loadDirectorPlan({...p, steps:merged, missingSuggestions:(p.missingSuggestions||[]).filter((_,j)=>j!==i), sceneScore:Math.min(100,(+p.sceneScore||70)+10)});
      };
      row.append(txt,btn); sug.append(row);
    });
  }
}
function loadDirectorPlan(raw,isSample=false){
  if(!directorCoach)return;
  const plan=sanitizeDirectorPlan(raw);
  ensureDirectorPosePresets();renderPoseList();
  directorCoach.loadPlan(plan.steps);window._avaDirectorPlanTitle=plan.title;window._avaDirectorIsSample=!!isSample;window._avaDirectorPlan=plan;directorCoach.enabled=true;
  $('directorOverlayToggle').textContent='Hide Guide Overlay';
  $('directorStatus').textContent=isSample?'Sample plan loaded; it is not based on your idea.':'Plan ready.';
  renderDirectorNotes(plan);
  renderDirectorChecklist();render(0);
}
$('directorGenerate').onclick=async()=>{
  const promptText=$('directorIdea').value.trim();if(!promptText){$('directorStatus').textContent='Describe a scene idea first.';return}
  const q=promptText.toLowerCase();
  const isQuestion = (
    q.endsWith('?') ||
    /^(what|why|how|where|when|which|who|can|could|would|should|does|do|is|are|did|explain|tell me|help me understand|meaning)\b/.test(q) ||
    /\b(tell me about|tell me how|explain|describe|teach me|help me with|i need help|i want to learn|i want to understand|i need to understand|i want to know|i'd like to know|i am wondering|i'm wondering|i wonder|i'm curious|i am curious|can i|could i|should i)\b/.test(q) ||
    q.includes('what is') || q.includes('meaning of')
  );
  const isDirectPlanRequest = /^(please\s+)?(create|make|generate|plan|design|choreograph|animate|build|stage)\b/.test(q) ||
    /^(i want|i need)\s+(to\s+)?(create|make|generate|plan|design|choreograph|animate|build|stage)\b/.test(q) ||
    /^(i want|i need)\s+(a|an|the)\s+(scene|animation|sequence)\b/.test(q) ||
    /^(help me|let'?s)\s+(to\s+)?(create|make|generate|plan|design|choreograph|animate|build|stage)\b/.test(q) ||
    /^(can|could|would)\s+you\s+(please\s+)?(create|make|generate|plan|design|choreograph|animate|build|stage)\b/.test(q);
  const looksLikeQuestion = isQuestion && !isDirectPlanRequest;
  if(looksLikeQuestion){
    if(q.includes('alpha')) { $('directorStatus').textContent='Alpha means transparent background. Use the Alpha checkbox before Frame PNG / Spritesheet / PNG Seq export to export without the paper/background color.'; return; }
    const aiIn=$('aiIn'), aiSend=$('aiSend'), aiPanel=$('aiPanel'), aiBtn=$('aiBtn');
    if(aiIn && aiSend){
      if(aiPanel) aiPanel.classList.add('show');
      if(aiBtn) aiBtn.setAttribute('aria-expanded','true');
      aiIn.value = promptText;
      aiSend.click();
      $('directorStatus').textContent='That looks like a question - sent to AI chat for an answer.';
      return;
    }
    $('directorStatus').textContent='AI Director generates scene plans. For questions, use the AI chat button.';
    return;
  }
  const button=$('directorGenerate');button.disabled=true;$('directorStatus').textContent='Generating a step-by-step plan...';
  try{
   if(typeof window.generateDirectorPlan!=='function')throw new Error('Online director service is unavailable.');
   loadDirectorPlan(await window.generateDirectorPlan(promptText));
  }catch(error){
   const msg = String(error.message||'AI unavailable');
   if(/invalid director plan/i.test(msg)){
     $('directorStatus').textContent='AI did not return a valid plan. Try a clear scene idea (e.g. "stickman jumps and smashes a popup window"). For questions, use the AI chat button.';
   } else {
     $('directorStatus').textContent=`Generation failed: ${msg}. Nothing was replaced; retry or choose Load Sample Plan.`;
   }
  }finally{button.disabled=false}
};
$('directorSample').onclick=()=>loadDirectorPlan(sampleDirectorPlan,true);
$('directorSkip').onclick=()=>{if(directorCoach&&directorCoach.skipStep()){renderDirectorChecklist();render(0)}};
$('directorOverlayToggle').onclick=()=>{
  if(!directorCoach)return;directorCoach.enabled=!directorCoach.enabled;
  $('directorOverlayToggle').textContent=directorCoach.enabled?'Hide Guide Overlay':'Show Guide Overlay';render(0);
};
$('directorBtn').onclick=()=>{$('directorPanel').classList.toggle('show');const open=$('directorPanel').classList.contains('show');$('directorBtn').setAttribute('aria-expanded',String(open));if(open)$('directorIdea').focus()};
$('directorClose').onclick=()=>{$('directorPanel').classList.remove('show');$('directorBtn').setAttribute('aria-expanded','false');$('directorBtn').focus()};
document.querySelector('.tb[data-t="move"]').addEventListener('click',()=>{directorTool='selectMove';updateCoachHighlights()});
$('lr').addEventListener('click',()=>{directorTool='addStickman';updateCoachHighlights()});
$('bgDesk').addEventListener('click',()=>{directorTool='addWindow';updateCoachHighlights()});
$('stB').addEventListener('click',()=>{directorTool='addToolbarProp';updateCoachHighlights()});
$('uiprops').addEventListener('click',()=>{directorTool='addToolbarProp';updateCoachHighlights()});
[$('debris'),$('shake'),$('flashBtn')].forEach(button=>button.addEventListener('click',()=>{directorTool='addImpact';updateCoachHighlights()}));
const directorMotionMap={arc:'parabolicArc',bounce:'dampedBounce',dash:'anticipationSnap',settle:'overshootSettle',whip:'sCurveWhip',ricochet:'zigZagRicochet',orbit:'spiralVortex',figure8:'figureEightLoop',jitter:'jitterVibration'};
$('mpPath').addEventListener('change',()=>{directorMotion=directorMotionMap[$('mpPath').value]||'';updateCoachHighlights()});
$('mpApply').addEventListener('click',()=>{directorMotion=directorMotionMap[$('mpPath').value]||'';updateCoachHighlights()});

/* Glow UI */
$('glowI').oninput=e=>{if(!isRig(cur.l)) { /* allow any layer */ } const m=LM[cur.l]; m.glow=+e.target.value||0; render(); frames.forEach((_,k)=>thumb(k)); save();};
$('glowC').oninput=e=>{const m=LM[cur.l]; m.glowC=e.target.value; render(); frames.forEach((_,k)=>thumb(k)); save();};

/* FPS presets */
$('fps12').onclick=()=>{$('fps').value=12;buildTL();save();};
$('fps24').onclick=()=>{$('fps').value=24;buildTL();save();};

/* Impact shake / flash */
let FLASHES=[]; // {f,color}
function drawFlash(c,fi=cur.f,flashes=(SC[si]&&SC[si].flashes)||FLASHES){const hit=(flashes||[]).find(x=>x.f===fi); if(hit){c.save();c.globalAlpha=0.28;c.fillStyle=hit.c||'#ffffff';c.fillRect(0,0,W,H);c.restore();}}
function roundRect(ctx,x,y,w,h,r){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function addWindowAt(x=W*0.55,y=H*0.38,w=320,h=200,title='Window'){
  if(pre())return; const L=LM[cur.l]; if(!L||L.lock||L.s) return flash('Pick an unlocked drawing layer');
  commit(); const s=lay().getContext('2d'); const K=Math.min(W,H)/540;
  const ww=Math.max(120,w*K), hh=Math.max(90,h*K), rx=x-ww/2, ry=y-hh/2, r=10*K;
  s.save();
  s.shadowColor='rgba(0,0,0,.35)'; s.shadowBlur=18*K; s.shadowOffsetY=6*K;
  s.fillStyle='rgba(24,28,36,0.94)'; s.strokeStyle='rgba(255,255,255,0.22)'; s.lineWidth=2*K;
  roundRect(s,rx,ry,ww,hh,r); s.fill(); s.shadowColor='transparent'; s.stroke();
  s.save(); roundRect(s,rx,ry,ww,30*K,r); s.clip(); s.fillStyle='rgba(255,255,255,0.08)'; s.fillRect(rx,ry,ww,30*K); s.restore();
  const dots=['#ff5f57','#febc2e','#28c840']; dots.forEach((c,i)=>{ s.beginPath(); s.fillStyle=c; s.arc(rx+16*K+i*16*K, ry+15*K, 5*K, 0, Math.PI*2); s.fill(); });
  s.fillStyle='#e6ebf0'; s.font=`${12*K}px "IBM Plex Sans",system-ui,sans-serif`; s.textBaseline='middle'; s.fillText(String(title||'Window'), rx+68*K, ry+15*K);
  s.strokeStyle='rgba(255,255,255,0.10)'; s.lineWidth=1*K; s.strokeRect(rx+10*K, ry+40*K, ww-20*K, hh-50*K);
  s.restore(); save(); render();
}
function addPopupAt(x=W*0.52,y=H*0.42,w=280,h=140,title='Error',message='Something went wrong.'){
  if(pre())return; const L=LM[cur.l]; if(!L||L.lock||L.s) return flash('Pick an unlocked drawing layer');
  commit(); const s=lay().getContext('2d'); const K=Math.min(W,H)/540;
  const ww=Math.max(180,w*K), hh=Math.max(110,h*K), rx=x-ww/2, ry=y-hh/2, r=10*K;
  s.save();
  s.shadowColor='rgba(0,0,0,.35)'; s.shadowBlur=18*K; s.shadowOffsetY=6*K;
  s.fillStyle='rgba(36,30,32,0.96)'; s.strokeStyle='rgba(255,120,120,0.35)'; s.lineWidth=2*K;
  roundRect(s,rx,ry,ww,hh,r); s.fill(); s.shadowColor='transparent'; s.stroke();
  s.save(); roundRect(s,rx,ry,ww,28*K,r); s.clip(); s.fillStyle='rgba(255,90,90,0.18)'; s.fillRect(rx,ry,ww,28*K); s.restore();
  s.fillStyle='#ffd7d7'; s.font=`${12*K}px "IBM Plex Sans",system-ui,sans-serif`; s.textBaseline='middle'; s.fillText(String(title||'Error'), rx+14*K, ry+14*K);
  s.fillStyle='#fff'; s.font=`${13*K}px "IBM Plex Sans",system-ui,sans-serif`; s.fillText(String(message||'Something went wrong.'), rx+16*K, ry+58*K);
  // button
  const bw=72*K,bh=26*K,bx=rx+ww-bw-16*K,by=ry+hh-bh-14*K;
  s.fillStyle='#3a3f46'; s.strokeStyle='rgba(255,255,255,.2)'; roundRect(s,bx,by,bw,bh,6*K); s.fill(); s.stroke();
  s.fillStyle='#fff'; s.font=`${12*K}px "IBM Plex Sans",system-ui,sans-serif`; s.textAlign='center'; s.textBaseline='middle'; s.fillText('OK', bx+bw/2, by+bh/2+1);
  s.restore(); save(); render();
}
$('addWin').onclick=()=>addWindowAt();
$('addPopup').onclick=()=>addPopupAt();
$('shake').onclick=()=>{if(pre())return;const base=camAt(cur.f)||{x:W/2,y:H/2,z:1};const mag=Math.max(8,Math.round(Math.min(W,H)*0.012));
  const seq=[{dx:-mag,dy:0},{dx:mag,dy:0},{dx:0,dy:0}];
  for(let i=0;i<seq.length;i++){const fi=cur.f+i; while(frames.length<=fi)frames.push(newFrame());
    const k={f:fi,x:base.x+seq[i].dx,y:base.y+seq[i].dy,z:base.z}; CAM=CAM.filter(q=>q.f!=fi); CAM.push(k);
  }
  CAM.sort((a,b)=>a.f-b.f); buildTL();
  try{ if(window.AvAEngine && !window._avaFx) window._avaFx=new window.AvAEngine.AvAImpactFX(); if(window._avaFx){ window._avaFx.triggerImpact(W/2,H*0.72,16,'#0f172a'); } }catch(e){}
  render();save();flash('Impact shake added (3 frames)');};
$('flashBtn').onclick=()=>{if(pre())return; if(!SC[si].flashes)SC[si].flashes=[]; SC[si].flashes.push({f:cur.f,c:(LM[cur.l]&&LM[cur.l].glowC)||'#ffffff'}); FLASHES=SC[si].flashes; save(); flash('Impact flash added at frame '+(cur.f+1)); render();};

/* Debris burst */
let debrisAngle=0; let debrisSpread=Math.PI/2; // direction and spread in radians (UI shows degrees)
$('dda').oninput=e=>{const v=parseFloat(e.target.value); debrisAngle=(Number.isFinite(v)?v:0)*Math.PI/180};
$('dds').oninput=e=>{const v=parseFloat(e.target.value); debrisSpread=(Number.isFinite(v)?v:90)*Math.PI/180};
$('debris').onclick=()=>{if(pre())return;const L=cur.l; if(isRig(L))return flash('Select a raster layer for debris'); const n=12+Math.floor(Math.random()*4);
  const cxp=W/2, cyp=H/2; const base=clone(frames[cur.f]); const punchAng=debrisAngle||0; const spread=debrisSpread||Math.PI/4;
  for(let i=0;i<8;i++){const fi=cur.f+i; if(fi>=frames.length)frames.push(clone(base)); const fr=frames[fi]; const ctx=fr.c[L].getContext('2d'); ctx.save(); ctx.fillStyle=LM[L].glowC||color||'#888';
    for(let k=0;k<n;k++){const baseAng=(k/n)*Math.PI*2 + (k%2?0.2:-0.2); const directionAng=punchAng + (Math.random()-0.5)*spread; const sp=18+i*14 + (k%3)*4; const gx=Math.cos(directionAng)*20; const gy=Math.sin(directionAng)*20; const x=cxp+Math.cos(baseAng)*sp + gx; const y=cyp+Math.sin(baseAng)*sp*0.7 + gy; const s=6+(k%4)*3; ctx.globalAlpha=Math.max(0,1-i*0.12); ctx.translate(x,y); ctx.rotate(directionAng+i*0.3); ctx.fillRect(-s/2,-s/2,s,s*(0.5+(k%3)*0.3)); ctx.setTransform(1,0,0,1,0,0);} ctx.restore();}
  hist=[];sync();flash('Directional debris burst added (8 frames)');};

/* Backdrop generators */
function drawOnBg(draw){if(pre())return; // draw on a new raster layer at bottom
  let bgL = LM.findIndex(m=>m.n.toLowerCase().includes('bg')&&!m.type);
  if(bgL<0){LM.unshift({n:'BG',v:1,o:1}); frames.forEach(f=>{f.c.unshift(mk()); if(f.rig){const nr={};for(const k in f.rig){nr[(+k)+1]=f.rig[k]} f.rig=nr}}); bgL=0; cur.l++;}
  const f=frames[cur.f]; const ctx=f.c[bgL].getContext('2d'); ctx.save(); draw(ctx); ctx.restore(); sync(); save();}
$('bgDesk').onclick=()=>drawOnBg((ctx)=>{ctx.fillStyle='#1e5aa8';ctx.fillRect(0,0,W,H); // desktop
  const tw=Math.floor(W*0.72), th=Math.floor(H*0.68), tx=Math.floor((W-tw)/2), ty=Math.floor((H-th)/2)+20;
  ctx.fillStyle='#eceff3';ctx.fillRect(tx,ty,tw,th); ctx.strokeStyle='#7a8694';ctx.lineWidth=2;ctx.strokeRect(tx,ty,tw,th);
  ctx.fillStyle='#2b579a';ctx.fillRect(tx,ty,tw,34); ctx.fillStyle='#fff';ctx.font='bold 18px sans-serif';ctx.fillText('Animator',tx+10,ty+23);
  const bw=18,bx0=tx+tw-90; ['#f4bf4f','#4fd06a','#e35d5d'].forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(bx0+i*28,ty+8,20,18);ctx.strokeStyle='#334';ctx.strokeRect(bx0+i*28,ty+8,20,18)});
  // taskbar
  ctx.fillStyle='#d6dbe1';ctx.fillRect(0,H-42,W,42); ctx.fillStyle='#3aa655';ctx.fillRect(6,H-36,90,30); ctx.fillStyle='#fff';ctx.font='bold 16px sans-serif';ctx.fillText('Start',24,H-15);
  flash('Desktop window backdrop drawn');});
$('bgBox').onclick=()=>drawOnBg((ctx)=>{ctx.fillStyle='#f4f4f4';ctx.fillRect(0,0,W,H); ctx.strokeStyle='#c8c8c8';ctx.lineWidth=2;
  const m=60,fx=W*0.5,fy=H*0.38; const box=(x,y,w,h)=>{ctx.strokeRect(x,y,w,h)};
  box(m,m,W-m*2,H-m*2); // outer
  ctx.beginPath(); // perspective lines
  [[m,m,fx-180,fy-120],[W-m,m,fx+180,fy-120],[m,H-m,fx-180,fy+140],[W-m,H-m,fx+180,fy+140]].forEach(([a,b,c,d])=>{ctx.moveTo(a,b);ctx.lineTo(c,d)});
  ctx.stroke(); box(fx-180,fy-120,360,260);
  ctx.fillStyle='#999';ctx.font='16px sans-serif';ctx.fillText('THE BOX',fx-38,fy+10); flash('Box arena backdrop drawn');});
$('bgGrid').onclick=()=>drawOnBg((ctx)=>{ctx.fillStyle=bg;ctx.fillRect(0,0,W,H); ctx.strokeStyle='#d0d7de';ctx.lineWidth=1; const step=40; for(let x=0;x<W;x+=step){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()} for(let y=0;y<H;y+=step){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()} ctx.strokeStyle='#9aa6b2';ctx.strokeRect(0,0,W,H); flash('Grid backdrop drawn');});

/* Built-in UI prop stamps */
const UI_STAMPS=[
  {n:"Phone 9:16",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='90' height='160' viewBox='0 0 90 160'><rect x='2' y='2' width='86' height='156' rx='14' fill='#09090b' stroke='#3f3f46' stroke-width='3'/><rect x='30' y='8' width='30' height='6' rx='3' fill='#27272a'/><circle cx='45' cy='148' r='5' fill='none' stroke='#3f3f46' stroke-width='2'/></svg>`},
  {n:"Reel Header",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='44' viewBox='0 0 180 44'><rect x='1' y='1' width='178' height='42' rx='6' fill='#18181b' stroke='#3f3f46' stroke-width='2'/><text x='16' y='28' font-size='18' font-family='Arial' font-weight='700' fill='#f4f4f5'>Reels</text><rect x='146' y='10' width='22' height='16' rx='3' fill='none' stroke='#e4e4e7' stroke-width='2'/><circle cx='157' cy='18' r='4' fill='none' stroke='#e4e4e7' stroke-width='1.5'/></svg>`},
  {n:"Avatar",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='32' cy='32' r='28' fill='#27272a' stroke='#E1306C' stroke-width='4'/><circle cx='32' cy='26' r='10' fill='#52525b'/><ellipse cx='32' cy='54' rx='16' ry='12' fill='#52525b'/></svg>`},
  {n:"Follow",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='96' height='36' viewBox='0 0 96 36'><rect x='1' y='1' width='94' height='34' rx='8' fill='#3B82F6'/><text x='48' y='23' font-size='14' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'>Follow</text></svg>`},
  {n:"Following",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='96' height='36' viewBox='0 0 96 36'><rect x='1' y='1' width='94' height='34' rx='8' fill='#27272a' stroke='#52525b' stroke-width='2'/><text x='48' y='23' font-size='13' font-family='Arial' font-weight='700' fill='#f4f4f5' text-anchor='middle'>Following</text></svg>`},
  {n:"Like",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 54 L12 34 C4 24 8 12 20 12 C26 12 30 16 32 20 C34 16 38 12 44 12 C56 12 60 24 52 34 Z' fill='none' stroke='#f4f4f5' stroke-width='3'/></svg>`},
  {n:"Liked",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 54 L12 34 C4 24 8 12 20 12 C26 12 30 16 32 20 C34 16 38 12 44 12 C56 12 60 24 52 34 Z' fill='#FF2E63' stroke='#FF2E63' stroke-width='2'/></svg>`},
  {n:"Comment",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M10 14 H54 V42 H26 L14 54 V42 H10 Z' fill='none' stroke='#f4f4f5' stroke-width='3' stroke-linejoin='round'/></svg>`},
  {n:"Share",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M12 30 L52 12 L40 52 L30 36 Z' fill='none' stroke='#f4f4f5' stroke-width='3' stroke-linejoin='round'/><path d='M30 36 L52 12' stroke='#f4f4f5' stroke-width='3'/></svg>`},
  {n:"Save",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M16 10 H48 V54 L32 42 L16 54 Z' fill='none' stroke='#f4f4f5' stroke-width='3' stroke-linejoin='round'/></svg>`},
  {n:"Audio Disc",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='32' cy='32' r='26' fill='#27272a' stroke='#a1a1aa' stroke-width='3'/><circle cx='32' cy='32' r='10' fill='#52525b' stroke='#a1a1aa' stroke-width='2'/><circle cx='32' cy='32' r='3' fill='#18181b'/></svg>`},
  {n:"Follower Badge",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='160' height='40' viewBox='0 0 160 40'><rect x='1' y='1' width='158' height='38' rx='10' fill='#18181b' stroke='#52525b' stroke-width='2'/><circle cx='22' cy='20' r='7' fill='#52525b'/><text x='38' y='25' font-size='14' font-family='Arial' font-weight='700' fill='#f4f4f5'>3 followers</text></svg>`},
  {n:"Reach Toast",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='160' height='36' viewBox='0 0 160 36'><rect x='1' y='1' width='158' height='34' rx='17' fill='#27272a' stroke='#52525b' stroke-width='2'/><text x='80' y='23' font-size='12' font-family='Arial' fill='#d4d4d8' text-anchor='middle'>Reach: 14 views</text></svg>`},
  {n:"Comment Bubble",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='200' height='56' viewBox='0 0 200 56'><rect x='1' y='1' width='198' height='54' rx='12' fill='#27272a' stroke='#3f3f46' stroke-width='2'/><circle cx='24' cy='28' r='12' fill='#52525b'/><text x='44' y='22' font-size='11' font-family='Arial' font-weight='700' fill='#e4e4e7'>@user</text><text x='44' y='38' font-size='11' font-family='Arial' fill='#a1a1aa'>Nice animation!</text></svg>`},
  {n:"Comment Drawer",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='220' viewBox='0 0 180 220'><rect x='1' y='1' width='178' height='218' rx='16' fill='#18181b' stroke='#3f3f46' stroke-width='2'/><rect x='75' y='10' width='30' height='4' rx='2' fill='#71717a'/><text x='90' y='38' font-size='14' font-family='Arial' font-weight='700' fill='#f4f4f5' text-anchor='middle'>Comments</text><line x1='1' y1='50' x2='179' y2='50' stroke='#3f3f46' stroke-width='2'/><circle cx='30' cy='80' r='12' fill='#52525b'/><rect x='50' y='70' width='100' height='8' rx='4' fill='#3f3f46'/><rect x='50' y='84' width='70' height='6' rx='3' fill='#27272a'/><circle cx='30' cy='125' r='12' fill='#52525b'/><rect x='50' y='115' width='110' height='8' rx='4' fill='#3f3f46'/><rect x='50' y='129' width='60' height='6' rx='3' fill='#27272a'/><circle cx='30' cy='170' r='12' fill='#52525b'/><rect x='50' y='160' width='90' height='8' rx='4' fill='#3f3f46'/><rect x='50' y='174' width='80' height='6' rx='3' fill='#27272a'/></svg>`},
  {n:"Progress Bar",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='16' viewBox='0 0 180 16'><rect x='1' y='5' width='178' height='6' rx='3' fill='#3f3f46'/><rect x='1' y='5' width='70' height='6' rx='3' fill='#E1306C'/><circle cx='71' cy='8' r='6' fill='#E1306C'/></svg>`},
  {n:"Story Ring",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'><defs><linearGradient id='g1' x1='0' y1='1' x2='1' y2='0'><stop offset='0%' stop-color='#feda75'/><stop offset='50%' stop-color='#d62976'/><stop offset='100%' stop-color='#962fbf'/></linearGradient></defs><circle cx='36' cy='36' r='32' fill='none' stroke='url(#g1)' stroke-width='4'/><circle cx='36' cy='36' r='26' fill='#27272a'/></svg>`},
  {n:"Verified",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><circle cx='24' cy='24' r='18' fill='#3B82F6'/><path d='M16 24 L22 30 L34 18' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/></svg>`},
  {n:"Live Badge",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='80' height='34' viewBox='0 0 80 34'><rect x='1' y='1' width='78' height='32' rx='6' fill='#e11d48'/><text x='40' y='22' font-size='14' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'>LIVE</text></svg>`},
  {n:"Window",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='200' height='140' viewBox='0 0 200 140'><rect x='2' y='2' width='196' height='136' rx='8' fill='#1f2937' stroke='#6b7280' stroke-width='2'/><rect x='2' y='2' width='196' height='28' rx='8' fill='#374151'/><circle cx='18' cy='16' r='5' fill='#ff5f57'/><circle cx='34' cy='16' r='5' fill='#febc2e'/><circle cx='50' cy='16' r='5' fill='#28c840'/><text x='100' y='20' font-size='11' font-family='Arial' fill='#e5e7eb' text-anchor='middle'>Window</text></svg>`},
  {n:"Popup Error",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'><rect x='2' y='2' width='176' height='116' rx='8' fill='#2a1f22' stroke='#ef4444' stroke-width='2'/><rect x='2' y='2' width='176' height='26' rx='8' fill='#7f1d1d'/><text x='16' y='20' font-size='11' font-family='Arial' fill='#fecaca'>Error</text><text x='90' y='65' font-size='12' font-family='Arial' fill='#f4f4f5' text-anchor='middle'>Something went wrong.</text><rect x='120' y='86' width='44' height='22' rx='5' fill='#3f3f46' stroke='#71717a'/><text x='142' y='101' font-size='11' font-family='Arial' fill='white' text-anchor='middle'>OK</text></svg>`},
  {n:"Cursor",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><path d='M8 6 L8 52 L20 40 L28 58 L36 54 L28 36 L44 36 Z' fill='white' stroke='black' stroke-width='3'/></svg>`},
  {n:"Pointer",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M22 28 V14 a4 4 0 0 1 8 0 v14 M30 28 V12 a4 4 0 0 1 8 0 v18 M38 30 V16 a4 4 0 0 1 8 0 v20 M18 30 V20 a4 4 0 0 0-8 0 v18 c0 10 8 18 18 18 h8 c10 0 16-8 16-18 v-2' fill='#fde68a' stroke='#92400e' stroke-width='2'/></svg>`},
  {n:"Close",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><rect x='6' y='6' width='52' height='52' rx='8' fill='#e35d5d'/><path d='M20 20 L44 44 M44 20 L20 44' stroke='white' stroke-width='5' stroke-linecap='round'/></svg>`},
  {n:"Minimize",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><rect x='6' y='6' width='52' height='52' rx='8' fill='#4f8fe3'/><path d='M18 34 H46' stroke='white' stroke-width='5' stroke-linecap='round'/></svg>`},
  {n:"Maximize",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><rect x='6' y='6' width='52' height='52' rx='8' fill='#4fd06a'/><rect x='18' y='18' width='28' height='28' rx='2' fill='none' stroke='white' stroke-width='4'/></svg>`},
  {n:"Play",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='32' cy='32' r='26' fill='rgba(0,0,0,0.45)' stroke='white' stroke-width='3'/><polygon points='26,20 46,32 26,44' fill='white'/></svg>`},
  {n:"Pause",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='32' cy='32' r='26' fill='rgba(0,0,0,0.45)' stroke='white' stroke-width='3'/><rect x='22' y='20' width='6' height='24' rx='2' fill='white'/><rect x='36' y='20' width='6' height='24' rx='2' fill='white'/></svg>`},
  {n:"Search",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='28' cy='28' r='16' fill='none' stroke='#e4e4e7' stroke-width='4'/><path d='M40 40 L54 54' stroke='#e4e4e7' stroke-width='4' stroke-linecap='round'/></svg>`},
  {n:"Bell",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 10 C24 10 18 16 18 26 V38 L12 46 H52 L46 38 V26 C46 16 40 10 32 10 Z' fill='none' stroke='#e4e4e7' stroke-width='3'/><circle cx='32' cy='52' r='5' fill='#e4e4e7'/></svg>`},
  {n:"Menu Dots",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='16' cy='32' r='5' fill='#e4e4e7'/><circle cx='32' cy='32' r='5' fill='#e4e4e7'/><circle cx='48' cy='32' r='5' fill='#e4e4e7'/></svg>`},
  {n:"Back Arrow",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M40 12 L20 32 L40 52' fill='none' stroke='#e4e4e7' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/></svg>`},
  {n:"Send",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M8 32 L56 10 L44 54 L30 38 Z' fill='none' stroke='#e4e4e7' stroke-width='3' stroke-linejoin='round'/><path d='M30 38 L56 10' stroke='#e4e4e7' stroke-width='3'/></svg>`},
  {n:"Home",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M12 28 L32 12 L52 28 V52 H38 V38 H26 V52 H12 Z' fill='none' stroke='#e4e4e7' stroke-width='3' stroke-linejoin='round'/></svg>`},
  {n:"Plus",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><rect x='10' y='10' width='44' height='44' rx='12' fill='none' stroke='#e4e4e7' stroke-width='3'/><path d='M32 20 V44 M20 32 H44' stroke='#e4e4e7' stroke-width='3' stroke-linecap='round'/></svg>`},
  {n:"Check",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='32' cy='32' r='24' fill='#22c55e'/><path d='M20 32 L28 40 L44 24' fill='none' stroke='white' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/></svg>`},
  {n:"Fire",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 8 C32 20 44 24 44 38 C44 48 38 56 32 56 C24 56 18 48 20 36 C22 42 26 44 28 44 C26 38 28 30 32 24 C34 30 40 34 40 40 C40 44 38 48 36 50 C42 46 44 40 44 38' fill='#f97316' stroke='#ea580c' stroke-width='2'/></svg>`},
  {n:"Skull",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M20 50 V42 C12 38 10 30 12 22 C16 10 28 8 32 8 C36 8 48 10 52 22 C54 30 52 38 44 42 V50 Z' fill='#f4f4f5' stroke='#a1a1aa' stroke-width='2'/><circle cx='24' cy='28' r='5' fill='#18181b'/><circle cx='40' cy='28' r='5' fill='#18181b'/><rect x='26' y='44' width='4' height='6' fill='#a1a1aa'/><rect x='34' y='44' width='4' height='6' fill='#a1a1aa'/></svg>`},
  {n:"Sparkle",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 6 L36 26 L56 32 L36 38 L32 58 L28 38 L8 32 L28 26 Z' fill='#fde047' stroke='#f59e0b' stroke-width='2'/></svg>`},
  {n:"100 Badge",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='72' height='48' viewBox='0 0 72 48'><rect x='2' y='2' width='68' height='44' rx='8' fill='#dc2626'/><text x='36' y='32' font-size='24' font-family='Arial' font-weight='900' fill='white' text-anchor='middle'>100</text></svg>`},
  {n:"Views",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='72' height='48' viewBox='0 0 72 48'><ellipse cx='28' cy='24' rx='20' ry='12' fill='none' stroke='#e4e4e7' stroke-width='2.5'/><circle cx='28' cy='24' r='6' fill='#e4e4e7'/><text x='54' y='29' font-size='14' font-family='Arial' fill='#e4e4e7'>0</text></svg>`},
  {n:"Music Note",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M44 10 V42' stroke='#e4e4e7' stroke-width='3'/><path d='M24 18 V50' stroke='#e4e4e7' stroke-width='3'/><path d='M24 18 L44 10' stroke='#e4e4e7' stroke-width='3'/><circle cx='18' cy='50' r='6' fill='#e4e4e7'/><circle cx='38' cy='42' r='6' fill='#e4e4e7'/></svg>`},
  {n:"Caption Bar",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='220' height='44' viewBox='0 0 220 44'><rect x='1' y='1' width='218' height='42' rx='8' fill='rgba(0,0,0,0.55)' stroke='#52525b' stroke-width='1.5'/><text x='14' y='18' font-size='11' font-family='Arial' font-weight='700' fill='#f4f4f5'>@creator</text><text x='14' y='34' font-size='10' font-family='Arial' fill='#d4d4d8'>Caption goes here... #fyp</text></svg>`},
  {n:"DM",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M10 10 L54 32 L10 54 L18 32 Z' fill='none' stroke='#f4f4f5' stroke-width='3' stroke-linejoin='round'/><path d='M18 32 H54' stroke='#f4f4f5' stroke-width='3'/></svg>`},
  {n:"Retweet",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M16 44 V20 H44' fill='none' stroke='#22c55e' stroke-width='3' stroke-linecap='round'/><path d='M38 14 L44 20 L38 26' fill='none' stroke='#22c55e' stroke-width='3'/><path d='M48 20 V44 H20' fill='none' stroke='#22c55e' stroke-width='3' stroke-linecap='round'/><path d='M26 50 L20 44 L26 38' fill='none' stroke='#22c55e' stroke-width='3'/></svg>`},
  {n:"Countdown",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='140' height='48' viewBox='0 0 140 48'><rect x='1' y='1' width='138' height='46' rx='10' fill='#18181b' stroke='#52525b' stroke-width='2'/><text x='70' y='31' font-size='22' font-family='Arial' font-weight='700' fill='#f4f4f5' text-anchor='middle'>00:59</text></svg>`},
  {n:"Odometer",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='160' height='48' viewBox='0 0 160 48'><rect x='1' y='1' width='158' height='46' rx='10' fill='#18181b' stroke='#52525b' stroke-width='2'/><text x='14' y='30' font-size='16' font-family='Arial' fill='#a1a1aa'>@</text><text x='36' y='31' font-size='22' font-family='Arial' font-weight='700' fill='#f4f4f5'>1,420</text></svg>`},
  {n:"Share Toast",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='44' viewBox='0 0 180 44'><rect x='1' y='1' width='178' height='42' rx='10' fill='#27272a' stroke='#52525b' stroke-width='2'/><path d='M20 22 L34 14 L34 30 Z' fill='#3B82F6'/><text x='48' y='27' font-size='13' font-family='Arial' fill='#f4f4f5'>Shared to story</text></svg>`},
  {n:"Taskbar",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='240' height='40' viewBox='0 0 240 40'><rect x='1' y='1' width='238' height='38' rx='6' fill='#d6dbe1' stroke='#9ca3af' stroke-width='2'/><rect x='8' y='7' width='54' height='24' rx='4' fill='#3aa655'/><text x='35' y='24' font-size='12' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'>Start</text><rect x='72' y='10' width='22' height='18' rx='3' fill='#4f86c6'/><rect x='100' y='10' width='22' height='18' rx='3' fill='#6b7280'/><text x='210' y='24' font-size='10' font-family='Arial' fill='#374151' text-anchor='middle'>2:00 AM</text></svg>`},
  {n:"Action Rail",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='56' height='220' viewBox='0 0 56 220'><rect x='1' y='1' width='54' height='218' rx='10' fill='rgba(24,24,27,0.7)' stroke='#3f3f46' stroke-width='2'/><circle cx='28' cy='40' r='16' fill='#27272a' stroke='#52525b'/><path d='M28 48 L20 40 C16 36 18 30 23 30 C25 30 27 32 28 34 C29 32 31 30 33 30 C38 30 40 36 36 40 Z' fill='none' stroke='#f4f4f5' stroke-width='1.5'/><circle cx='28' cy='100' r='16' fill='#27272a' stroke='#52525b'/><path d='M20 94 H36 V106 H26 L22 110 V106 H20 Z' fill='none' stroke='#f4f4f5' stroke-width='1.5'/><circle cx='28' cy='160' r='16' fill='#27272a' stroke='#52525b'/><path d='M20 160 L36 152 L32 168 L28 162 Z' fill='none' stroke='#f4f4f5' stroke-width='1.5'/></svg>`},
  {n:"Creator Bar",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='220' height='56' viewBox='0 0 220 56'><rect x='1' y='1' width='218' height='54' rx='10' fill='rgba(24,24,27,0.75)' stroke='#3f3f46' stroke-width='2'/><circle cx='28' cy='28' r='16' fill='#27272a' stroke='#E1306C' stroke-width='2'/><text x='52' y='24' font-size='12' font-family='Arial' font-weight='700' fill='#f4f4f5'>@creator</text><text x='52' y='40' font-size='10' font-family='Arial' fill='#a1a1aa'>Original audio</text><rect x='150' y='16' width='58' height='24' rx='6' fill='#3B82F6'/><text x='179' y='32' font-size='11' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'>Follow</text></svg>`},
  {n:"Heart Burst",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'><path d='M48 78 L20 50 C10 38 14 22 30 22 C38 22 44 28 48 34 C52 28 58 22 66 22 C82 22 86 38 76 50 Z' fill='#FF2E63' stroke='#fb7185' stroke-width='2'/><path d='M48 10 L50 18 L58 18 L52 24 L54 32 L48 26 L42 32 L44 24 L38 18 L46 18 Z' fill='#fde047'/></svg>`},
  {n:"Tag Pill",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='36' viewBox='0 0 120 36'><rect x='1' y='1' width='118' height='34' rx='17' fill='#27272a' stroke='#52525b' stroke-width='2'/><text x='60' y='23' font-size='13' font-family='Arial' fill='#e4e4e7' text-anchor='middle'>#animation</text></svg>`},
];
function addUIStamps(){const g=$('uiprops'); if(!g) return; g.innerHTML=''; UI_STAMPS.forEach(s=>{const b=document.createElement('button'); b.className='uistamp-btn'; b.title=s.n+' (click to stamp)';
  const img=document.createElement('img'); img.alt=s.n; img.loading='lazy'; img.decoding='async';
  img.src='data:image/svg+xml;utf8,'+encodeURIComponent(s.svg);
  img.style.width='44px'; img.style.height='44px'; img.style.objectFit='contain'; img.style.display='block'; img.style.margin='0 auto 2px';
  const lab=document.createElement('span'); lab.textContent=s.n; lab.style.display='block'; lab.style.fontSize='10px'; lab.style.lineHeight='1.1'; lab.style.color='var(--tx)';
  b.append(img,lab);
  b.onclick=async()=>{let idx=PROPS.findIndex(p=>p.n===s.n&&p.builtin); if(idx<0){const im=await imgN('data:image/svg+xml;utf8,'+encodeURIComponent(s.svg)); PROPS.push({n:s.n,c:im,builtin:1}); idx=PROPS.length-1;} PSEL=idx; propUI(); setTool('stamp'); render(); save();};
  g.appendChild(b);
});}
addUIStamps();

$('tplAva').onclick=async()=>{
  const b=$('tplAva'); if(b.dataset.a!='1'){b.dataset.a='1'; b.textContent='Replace project? Click again'; setTimeout(()=>{b.dataset.a=''; b.textContent='Desktop fight (AvA)';},3000); return;}
  b.dataset.a=''; b.textContent='Desktop fight (AvA)';
  if(busy) return; if(playing) stop();
  setSize(960,540);
  const bgL={n:'Desktop BG',v:1,o:1}; const r1=defRig(1); r1.stroke='#1f2937'; r1.width=6; r1.head='solid';
  // place left
  for(const k in r1.j){r1.j[k].x -= 170;}
  const r2=defRig(1); r2.stroke='#e5484d'; r2.width=6; r2.head='solid';
  for(const k in r2.j){r2.j[k].x += 170;}
  // make r2 face left a bit by flipping
  const cx2=r2.j.hip.x; [['lSh','rSh'],['lEl','rEl'],['lHa','rHa'],['lKn','rKn'],['lFo','rFo']].forEach(([l,r])=>{const lx=r2.j[l].x,ly=r2.j[l].y; r2.j[l].x=r2.j[r].x; r2.j[l].y=r2.j[r].y; r2.j[r].x=lx; r2.j[r].y=ly;});
  ['head','neck','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'].forEach(k=>{r2.j[k].x=cx2-(r2.j[k].x-cx2);});
  const rig1={n:'Stickman 1',v:1,o:1,type:'rig',rig:r1,glow:0,glowC:'#7df9ff'};
  const rig2={n:'Stickman 2',v:1,o:1,type:'rig',rig:r2,glow:0,glowC:'#ff8a8a'};
  LM=[bgL,rig1,rig2];
  const f0={c:LM.map(mk),h:1,rig:{1:rigCopy(r1),2:rigCopy(r2)}};
  // draw desktop on bg
  const ctx=f0.c[0].getContext('2d'); ctx.save(); ctx.fillStyle='#4f86c6'; ctx.fillRect(0,0,W,H);
  const tw=Math.floor(W*0.78), th=Math.floor(H*0.72), tx=Math.floor((W-tw)/2), ty=Math.floor((H-th)/2)+10;
  ctx.fillStyle='#f3f4f6'; ctx.fillRect(tx,ty,tw,th); ctx.strokeStyle='#7a8694'; ctx.lineWidth=2; ctx.strokeRect(tx,ty,tw,th);
  ctx.fillStyle='#2457a6'; ctx.fillRect(tx,ty,tw,34); ctx.fillStyle='#fff'; ctx.font='bold 18px sans-serif'; ctx.fillText('Animator',tx+10,ty+23);
  const bx0=tx+tw-90; ['#f4bf4f','#4fd06a','#e35d5d'].forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(bx0+i*28,ty+8,20,18);ctx.strokeStyle='#334';ctx.strokeRect(bx0+i*28,ty+8,20,18)});
  ctx.fillStyle='#d6dbe1'; ctx.fillRect(0,H-42,W,42); ctx.fillStyle='#3aa655'; ctx.fillRect(6,H-36,90,30); ctx.fillStyle='#fff'; ctx.font='bold 16px sans-serif'; ctx.fillText('Start',24,H-15);
  ctx.restore();
  // make BG held
  LM[0].s=true; LM[0].sc=cloneC(f0.c[0]);
  frames=[f0];
  // add a few more frames for quick start
  for(let i=0;i<5;i++){const f=clone(f0); frames.push(f);} 
  cur={f:0,l:1}; hist=[]; redo=[]; bg='#ffffff'; $('bgc').value=bg; $('fps').value=24; CAM=[]; REF=null; CAPS=[]; MS=[null,null,null,null]; FX=[]; FLASHES=[]; window._flashes=[];
  SC=[{n:'Desktop fight',LM,frames,bg:'#ffffff',fps:24,au:'',au2:'',au3:'',d1:0,d2:0,d3:0,cam:[],caps:[],fx:[],flashes:[]}]; si=0; setAud(''); setAud2(''); setAud3('');
  // ensure cursor prop exists
  await addUIStamps(); await (async()=>{for(const s of UI_STAMPS){try{const img=await imgN('data:image/svg+xml;utf8,'+encodeURIComponent(s.svg)); if(!PROPS.find(p=>p.n===s.n&&p.builtin)) PROPS.push({n:s.n,c:img,builtin:1});}catch(e){}} if(PSEL<0&&PROPS.length)PSEL=0; propUI();})();
  fillSC(); sync(); flash('Desktop fight template ready (24 FPS, 2 rigs). Pose frame 1, then frame 6, then Tween.');
};

/* Action polish */
$('smear').onclick=()=>{
  if(pre())return; if(cur.f>=frames.length-1){flash('Make a next frame first');return}
  const f=frames[cur.f], nx=frames[cur.f+1];
  const m=clone(f);
  // blend next frame at 50% on top of all layers
  m.c.forEach((c,i)=>{const x=c.getContext('2d'); x.save(); x.globalAlpha=.5; x.drawImage(nx.c[i],0,0); x.restore(); if(f.rig&&f.rig[i]&&nx.rig&&nx.rig[i]){if(!m.rig)m.rig={}; m.rig[i]=rigLerp(f.rig[i],nx.rig[i],.5)}});
  frames.splice(cur.f+1,0,m); hist=[]; go(cur.f+1); flash('Smear frame added');
};
$('trail').onclick=()=>{
  if(pre())return; const base=clone(frames[cur.f]);
  // create 2 ghost frames with decreasing alpha baked
  const arr=[0.55,0.3].map(a=>{const g=clone(base); g.c.forEach(c=>{const x=c.getContext('2d'); x.globalAlpha=1; x.globalCompositeOperation='destination-in'; x.fillStyle=`rgba(0,0,0,${a})`; x.fillRect(0,0,W,H); x.globalCompositeOperation='source-over'}); if(base.rig)g.rig=JSON.parse(JSON.stringify(base.rig)); return g});
  frames.splice(cur.f+1,0,...arr); hist=[]; go(cur.f+1); flash('Motion trail added (2 frames)');
};
$('hitF').onclick=()=>{
  if(pre())return; const f=clone(frames[cur.f]); const arr=[f,f,f]; frames.splice(cur.f+1,0,...arr); hist=[]; go(cur.f+1); flash('Hit-freeze: 3 hold frames added');
};
// Pre-load built-in UI stamps into props for quick use
(async()=>{for(const s of UI_STAMPS){try{const img=await imgN('data:image/svg+xml;utf8,'+encodeURIComponent(s.svg)); if(!PROPS.find(p=>p.n===s.n&&p.builtin)) PROPS.push({n:s.n,c:img,builtin:1});}catch(e){}} if(PSEL<0&&PROPS.length)PSEL=0; propUI();})();

/* frames */
const go=(i)=>{if(i<0||i>=frames.length)return;cur.f=i;sync()};
$('plh').onclick=async()=>{if(busy)return;if(playing)stop();if(FX.some(c=>c.b))try{await acx()}catch(e){}if(playing||busy)return;playing=true;$('pl').textContent='Stop';playAud(tOf(cur.f));playFx(tOf(cur.f),frames,+$('fps').value||12,FX);tick()};
$('onT').onchange=e=>{ $('on').value = e.target.checked ? Math.max(1,+$('on').value||1) : 0; render(); };
$('scrub').oninput=e=>{ if(playing)stop(); const i=Math.min(frames.length-1, Math.max(0, (+e.target.value||1)-1)); cur.f=i; sync(); };
$('fa').onclick=()=>{frames.splice(cur.f+1,0,newFrame());hist=[];go(cur.f+1)};
$('fd').onclick=()=>{const n=clone(frames[cur.f]);frames.splice(cur.f+1,0,n);hist=[];go(cur.f+1)};
$('fx').onclick=()=>{if(frames.length<2)return;frames.splice(cur.f,1);hist=[];cur.f=Math.min(cur.f,frames.length-1);sync()};
$('fl').onclick=()=>{const i=cur.f;if(i<1)return;[frames[i-1],frames[i]]=[frames[i],frames[i-1]];hist=[];go(i-1)};
$('fr2').onclick=()=>{const i=cur.f;if(i>=frames.length-1)return;[frames[i+1],frames[i]]=[frames[i],frames[i+1]];hist=[];go(i+1)};
$('h1').onclick=()=>{frames[cur.f].h=Math.min(12,frames[cur.f].h+1);buildTL()};$('h0').onclick=()=>{frames[cur.f].h=Math.max(1,frames[cur.f].h-1);buildTL()};
$('pv').onclick=()=>go(cur.f-1);$('nx').onclick=()=>go(cur.f+1);$('on').onchange=render;$('fps').onchange=buildTL;
$('bgc').oninput=e=>{bg=e.target.value;sync()};
/* layers */
$('la').onclick=()=>{LM.splice(cur.l+1,0,{n:'Layer '+(LM.length+1),v:1,o:1,blend:'source-over',blur:0,chroma:0});frames.forEach(f=>{f.c.splice(cur.l+1,0,mk());if(f.rig){const nr={};for(const k in f.rig){const ki=+k;nr[ki>=cur.l+1?ki+1:ki]=f.rig[k]}f.rig=nr}});cur.l++;hist=[];sync()};
$('lr').onclick=()=>{const r=defRig(1);const L={n:'Rig '+(LM.filter(m=>m.type==='rig').length+1),v:1,o:1,type:'rig',rig:r,glow:0,glowC:'#7df9ff'};LM.splice(cur.l+1,0,L);frames.forEach(f=>{f.c.splice(cur.l+1,0,mk());if(!f.rig)f.rig={};const nr={};for(const k in f.rig){const ki=+k;nr[ki>=cur.l+1?ki+1:ki]=f.rig[k]}f.rig=nr;f.rig[cur.l+1]=rigCopy(r)});cur.l++;hist=[];sync();setTool('move');flash('Rig layer added: drag joints, hand/foot uses IK')};
$('ld').onclick=()=>{if(LM.length<2)return;LM.splice(cur.l,1);frames.forEach(f=>{f.c.splice(cur.l,1);if(f.rig){const nr={};for(const k in f.rig){const ki=+k;if(ki===cur.l)continue;nr[ki>cur.l?ki-1:ki]=f.rig[k]}f.rig=nr}});cur.l=Math.max(0,cur.l-1);hist=[];sync()};
const swapL=d=>{const a=cur.l,b=a+d;if(b<0||b>=LM.length)return;[LM[a],LM[b]]=[LM[b],LM[a]];frames.forEach(f=>{[f.c[a],f.c[b]]=[f.c[b],f.c[a]];if(f.rig){const ra=f.rig[a],rb=f.rig[b];if(ra===undefined)delete f.rig[b];else f.rig[b]=ra; if(rb===undefined)delete f.rig[a];else f.rig[a]=rb}});cur.l=b;hist=[];sync()};
$('lu').onclick=()=>swapL(1);$('lo').onclick=()=>swapL(-1);
/* playback */
function stop(){playing=false;clearTimeout(timer);adt.forEach(clearTimeout);aud.pause();aud2.pause();aud3.pause();stopFx();$('pl').textContent='Play';$('pl').classList.add('on');sync()}
function tick(){if(!playing)return;const f=frames[cur.f];const rp=f&&f.rig&&f.rig[cur.l];const pp=rp&&rp.prop;if(pp&&pp.released){if(!pp.init){pp.pos=pp.pos||{x:0,y:0};pp.v=pp.v||{x:0,y:0};pp.rotSpin=pp.rotSpin||0;pp.t=pp.t||0;pp.init=true;}pp.t=(pp.t||0)+1; const mp=window.AvAMotionPaths; if(mp && pp.arc){ const tt=Math.min(1, pp.t/24); const arc=mp.parabolicArc(tt, pp.arc.x0, pp.arc.y0, pp.arc.x1, pp.arc.y1, pp.arc.h); pp.pos.x=arc.x; pp.pos.y=arc.y; pp.rotSpin=(pp.rotSpin||0)+(pp.spin||0); } else { pp.pos.x+=(pp.v.x||0); pp.pos.y+=(pp.v.y||0); pp.v.y+=(pp.gravity||0.6); pp.rotSpin+=(pp.spin||0)*Math.PI/180; } }camDraw(cx,f,bg,camAt(cur.f),CAPS,cur.f,SC[si].flashes||FLASHES);if(directorCoach)directorCoach.renderGuideOverlay(cx);document.querySelectorAll('.fr').forEach((d,i)=>d.classList.toggle('cur',i==cur.f));
timer=setTimeout(()=>{if(cur.f>=HI()){if(!$('lp').checked)return stop();cur.f=LO();playAud(tOf(cur.f));playFx(tOf(cur.f),frames,+$('fps').value||12,FX)}else cur.f++;tick()},f.h*1000/(+$('fps').value||12))}
$('pl').onclick=async()=>{if(busy)return;if(playing)return stop();if(FX.some(c=>c.b))try{await acx()}catch(e){}if(playing||busy)return;playing=true;$('pl').textContent='Stop';if(cur.f<LO()||cur.f>HI())cur.f=LO();playAud(tOf(cur.f));playFx(tOf(cur.f),frames,+$('fps').value||12,FX);tick()};
/* export */
const modal=$('modal'),mb=$('mb');modal.onclick=e=>{if(e.target==modal){modal.style.display='none';mb.innerHTML=''}};
function show(el,note,file){mb.innerHTML='';const p=document.createElement('div');p.textContent=note;mb.append(el,p);
if(file){const bt=document.createElement('button');bt.textContent='Save file';bt.onclick=async()=>{const dl=await useDL();if(!dl){p.textContent='Saving files is not available in this view. Right-click or long-press to save.';return}try{await dl.save({filename:file.n.includes('.')?file.n:file.n+(file.b.type.includes('mp4')?'.mp4':'.webm'),data:file.b});p.textContent='Saved.'}catch(e){p.textContent=e&&e.code=='declined'?'Save cancelled.':'Could not save: '+((e&&e.message)||'error')}};mb.append(bt)}
modal.style.display='flex'}


const USER_MANUAL_VERSION='2026-06-21.1';
const USER_MANUAL_SECTIONS=[
  {t:'Common tasks (quick answers)',items:[
    ['Move only one object when many objects are on screen','put that object on its own layer. If it is already drawn with others on the same layer, choose Lasso (A), draw around the object, and release ? the app cuts that selection into a new layer and switches to Move. Then select that new layer in Layers list and animate it using Move/Rotate/Scale, Tween active layer, Layer Transform Keyframes, or Motion path -> Apply Path. Other layers stay in place.'],
    ['If cut picks extra background','Undo (Ctrl/Cmd+Z), then try a tighter lasso, or manually erase/fix on the new/original layer. For clean animation, draw moving objects on separate layers from the start.'],
    ['Animate without moving the whole drawing','Do not animate the shared layer. Select only the object\'s layer (or rig layer) before applying Move/Tween/Motion Path/Transform keyframes.'],
  ]},
  {t:'Start here (quick workflow)',items:[
    ['1) Set canvas / project','Use "Canvas size" + "New at size" for a fresh project (double-click confirm). For an existing project, use "Open project" (.flipbook.json).'],
    ['2) Pick a tool and draw','Choose a tool on the left (Brush/Eraser/Fill/Line/Box/Ellipse/Text/Stamp etc.), pick Color/Size/Smoothing, then draw on the center canvas.'],
    ['3) Animate frame by frame','Use "New frame" or "Duplicate", turn Onion on, move to next frame, and draw changes. Press Play/Space to preview.'],
    ['4) Add motion/polish','Use Camera keys, Layer Transform/Tween, Motion path, Smear/Trail/Hit-freeze, VFX, captions, and audio.'],
    ['5) Export / save','Save project (.flipbook.json) often. Export with "Frame PNG", "Spritesheet", "PNG Seq", "Export clip", or "Export film". Use Alpha for transparent PNG exports.']
  ]},
  {t:'Workspace layout (where things are)',items:[
    ['Top bar','Project/file actions, scene controls, export buttons, canvas size, theme, panel toggle, manual, and AI. On small screens it scrolls horizontally.'],
    ['Left tool panel','Drawing/transform tools and tool settings (color, brush size, smoothing, beam length).'],
    ['Center stage (canvas)','Main drawing area. Mouse/touch/stylus supported. Wheel zooms; Fit resets view.'],
    ['Right side panel','Layers, onion skin/reference/captions/camera/rig/VFX/props/audio/lip-sync/tween controls. On mobile it can be hidden with Panel button and sections can collapse.'],
    ['Bottom timeline','Playback controls, FPS/range, frame actions, audio import buttons, and frame thumbnails.'],
    ['AI panel / Director panel','AI button opens chat assistant (help + safe actions). Director Coach opens a separate planning/checklist panel for scene plans.']
  ]},
  {t:'Top bar buttons (exactly what they do)',items:[
    ['Undo','Undoes the last change (drawing/frame/layer/camera etc.). Shortcut: Ctrl/Cmd+Z.'],
    ['Redo','Redoes an undone change. Shortcut: Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z.'],
    ['Export clip','Exports the current scene only (respects From/To range). Tries fast MP4 export when supported; otherwise records WebM/video via browser recorder. Includes loaded audio tracks when possible.'],
    ['Frame PNG','Exports the current frame as a PNG image. If Alpha is checked, background is transparent.'],
    ['Spritesheet','Exports the selected frame range (From/To) into one PNG spritesheet grid. If Alpha is checked, background is transparent.'],
    ['PNG Seq','Exports the selected frame range (From/To) as individual PNG files inside a ZIP. If Alpha is checked, frames are transparent.'],
    ['Alpha checkbox','Affects Frame PNG, Spritesheet, and PNG Seq only. ON = transparent background (no paper fill). OFF = normal paper/background color.'],
    ['Scene dropdown','Selects the active scene. Switching scenes saves current scene state in memory.'],
    ['+ Scene','Creates a new blank scene (default Color/Lines layers, one frame).'],
    ['Copy scene','Duplicates the current scene (layers, frames, camera, audio refs, props/settings tied to scene) and switches to the copy.'],
    ['Scene <- / Scene ->','Moves the current scene earlier/later in film order.'],
    ['Delete scene','Deletes current scene (needs a second click to confirm). At least one scene remains.'],
    ['Preview film','Plays all scenes in order in the app (no file export). Press again to stop while previewing.'],
    ['Export film','Exports all scenes in order as one video file. Tries fast MP4 path when supported; falls back to browser recording.'],
    ['Fit','Resets canvas zoom/pan to fit the stage view.'],
    ['Canvas size dropdown','Chooses size for a NEW project (does not resize current drawings). Options include 16:9, HD, Full HD, vertical 9:16, and square.'],
    ['New at size','Starts a new blank project at selected canvas size. Double-click confirm because it clears the current project.'],
    ['Canvas label (e.g. 960x540)','Shows current active canvas size.'],
    ['Save project','Downloads a full project JSON file (.flipbook.json) including scenes/frames/layers/rigs/camera/props/audio data where available.'],
    ['Open project','Loads a .flipbook.json project file from your device.'],
    ['New','Starts a new blank project at current size. Double-click confirm because it clears current project.'],
    ['Theme','Toggles light/dark theme.'],
    ['Panel','Shows/hides the right side panel. Useful on phone/tablet.'],
    ['Manual','Opens this master manual (you are here).'],
    ['AI','Opens/closes AI Assistant panel.']
  ]},
  {t:'Left tools panel (drawing and transform tools)',items:[
    ['Brush (B)','Freehand drawing on the active raster layer. Uses current Color, Size, and Smoothing.'],
    ['Eraser (E)','Erases pixels on raster layers. Eraser mode is controlled in side panel (Normal / Fills only rough / Lines only rough).'],
    ['Fill (G)','Flood-fills a clicked area on the active raster layer with current Color.'],
    ['Line (L)','Click-drag to draw a straight line.'],
    ['Box (R)','Click-drag to draw a rectangle outline.'],
    ['Ellipse (O)','Click-drag to draw an ellipse outline.'],
    ['Text (X)','Click canvas to place text. Set text content/font/size first in side panel (Eraser/Text/Shape FX section).'],
    ['Move (M)','Moves/transforms active layer content for the current frame (raster transform). After separating an object to its own layer (Lasso cut or put it on another layer), select that layer and use Move to reposition only that object. Use Reset transform to undo transform.'],
    ['Rotate (T)','Rotates active layer content around pivot. Pivot uses Pivot X/Y controls in the side panel.'],
    ['Scale (S)','Scales active layer content around pivot. Pivot uses Pivot X/Y controls in the side panel.'],
    ['Tool options bar (top, under the header)','Use Colour, Brush size, Smooth, Beam length, and the colour swatches in the bar across the top to control the drawing, stamp, and beam tools. These are the only tool-option controls; the left panel holds the tool buttons.'],
    ['Lasso (A)','Draw a freeform selection around an object. When you release, the selected pixels are CUT from the active layer and moved onto a new layer (then tool switches to Move). Use this to separate one object so you can animate it independently. Also used for Shape Tween source selection (Set Shape A).'],
    ['Stamp (P)','Stamps selected prop/UI stamp onto active layer. Click to place, or drag to place while moving. Uses prop size/rotate/flip/silhouette settings.'],
    ['Beam (Y)','Draws a glowing beam line between two points. Beam length slider affects beam behavior/length setting.'],
    ['Colour','Sets current drawing/stamp silhouette color. Swatches below give quick preset colors.'],
    ['Size slider','Sets brush/stroke size (also shown as number).'],
    ['Smoothing slider','Smooths brush strokes (higher = smoother/slower response).'],
    ['Beam length','Controls beam tool length setting.']
  ]},
  {t:'Timeline and playback controls',items:[
    ['Play / Stop','Plays animation preview. During playback, button becomes Stop. Space key also toggles play/stop (when not typing in an input).'],
    ['Play from here','Starts playback from current frame instead of range start.'],
    ['Onion checkbox (timeline bar)','Quick on/off for onion skin. If turned on and onion frames were 0, it switches to 1.'],
    ['Scrub slider','Drag to jump quickly between frames.'],
    ['Prev / Next frame buttons','Move one frame backward/forward. Keyboard: Left/Right arrows.'],
    ['FPS input','Playback speed in frames per second. Higher = faster playback.'],
    ['12 FPS / 24 FPS','Quick FPS presets.'],
    ['Loop checkbox','When enabled, playback loops back to range start.'],
    ['New frame','Inserts a blank frame after current frame.'],
    ['Duplicate','Duplicates current frame (including drawing/layer content and rig data) after current frame.'],
    ['Delete frame','Deletes current frame (keeps at least one frame).'],
    ['Copy / Paste','Copy current frame to clipboard buffer, then paste as new frame after current frame. Frame paste requires same layer count.'],
    ['Dialogue / Music / Fx track','Import audio files for dialogue, music, and persistent FX track.'],
    ['+ Effect here','Adds a sound-effect clip starting at current frame (can add multiple).'],
    ['- Effect','Removes effect clips that start at current frame.'],
    ['Fx vol / Music vol','Volume sliders for FX and music tracks.'],
    ['From / To','Frame range used by playback-from-range logic and exports (clip/spritesheet/PNG seq/film uses scene ranges as applicable). Leave To empty to use end.'],
    ['Move <- / Move -> (frame reorder)','Moves current frame earlier/later in timeline.'],
    ['Hold + / Hold -','Changes how long current frame is held (frame exposure). Shown as xN on thumbnail.'],
    ['Frame thumbnails','Click to select frame. Shows hold count, camera-key marker, and FX marker when present.']
  ]},
  {t:'Right panel: layers, onion skin, reference, captions',items:[
    ['Layers list','Each row selects a layer. Circle button toggles visibility. The text field is the layer name (click it and type to rename). H/R button toggles hold/static for raster layers (R is shown for rig layers). Slider controls opacity.'],
    ['Add','Adds a new raster layer above current layer.'],
    ['+ Rig','Adds a rig (stickman) layer above current layer and switches to Move tool for posing.'],
    ['Delete (layer)','Deletes active layer (at least one layer remains).'],
    ['Up / Down','Reorders active layer.'],
    ['Merge down','Merges active raster layer into the one below it (raster workflow).'],
    ['Copy to range','Copies active layer content/settings across a frame range (useful for repeated elements).'],
    ['Reset transform','Clears move/rotate/scale transform for active layer on current frame.'],
    ['Blend','Sets blend mode for active layer (Normal, Multiply, Screen, Add/Glow, Overlay, Darken, Lighten).'],
    ['Onion frames','How many previous/next frames to show as onion ghosts (0-3).'],
    ['Paper','Sets background/paper color (also used by non-alpha exports).'],
    ['Reference image Import/Remove','Loads an image as tracing reference (not a drawing layer). Remove clears it.'],
    ['Reference Opacity','Controls visibility of reference image overlay.'],
    ['Captions Text / Length / Add / Remove','Adds caption text starting at current frame for N frames, or removes caption at current frame.']
  ]},
  {t:'Right panel: camera and motion',items:[
    ['Camera Centre X/Y, Zoom %, Angle','Edits camera values for current frame/camera key behavior.'],
    ['Set key (camera)','Creates/updates a camera key at current frame.'],
    ['Remove key (camera)','Removes camera key at current frame.'],
    ['Clear (camera)','Clears camera keys (camera animation).'],
    ['Camera easing','Interpolation style between camera keys (Linear, Ease in-out, Ease out, Step).'],
    ['Easing preview','Small graph showing selected camera easing curve.'],
    ['Layer Transform Keyframes (Set/Remove/Clear All)','Stores transform keyframes for a layer so motion can be interpolated. "Frames" and easing affect generated interpolation.'],
    ['Motion path dropdown','Choose AvA motion path preset (arc, bounce, dash, settle, whip, ricochet, orbit, figure8, jitter).'],
    ['Motion path Frames','Number of frames used when applying a motion path.'],
    ['Apply Path','Applies selected motion path to active raster layer (creates motion over frames). Best after positioning the layer/object for the move.'],
    ['Tween active layer','Generates in-between frames by changing Move X/Y, Rotate, Scale over N frames with easing. Good for simple raster motion.']
  ]},
  {t:'Right panel: rigging, poses, and VFX',items:[
    ['Stickman Rig note','Rig tools work on a Rig layer. Select rig layer first. Drag joints directly on canvas. Hand/foot drags use IK. Double-click a joint to pin pivot.'],
    ['Rig Stroke / Width / Head / Scale','Controls rig appearance (line color/thickness, head style, body scale).'],
    ['Pivot X / Y','Pivot point for rotate/scale transforms (also useful for non-rig transforms).'],
    ['Keyframe pose','Saves current rig pose as key at current frame.'],
    ['Reset pose','Resets rig to default pose.'],
    ['Int. Rig Poses','Interpolates rig poses between keyed poses.'],
    ['Flip pose / Duplicate rig','Mirrors pose or duplicates rig setup for faster animation.'],
    ['Attach prop to R/L hand / Detach / Throw Prop','Attach selected prop to a rig hand, detach it, or throw it (basic throw/arc behavior).'],
    ['Pose Presets + Save/Delete/Import','Store and reuse rig poses. "Import poses" loads a pose-library JSON (like Gemini pose presets), maps it to this app\'s rig joints, and adds buttons you can apply to a selected Rig layer. It also auto-adds any pose names referenced by beats/keyframes that are missing from the library so referenced poses are not lost. Imported poses are scaled to match the app rig size. Older imported poses auto-rescale when you click them (or re-import).'],
    ['VFX buttons','Impact shake, Impact flash, Debris burst, Add window, Add popup. Some effects are frame-based and preview in canvas.'],
    ['Angle / Spread','Controls debris burst direction/spread.'],
    ['Glow intensity / Glow color','Adds glow styling (especially useful on rigs/layers that support glow settings).'],
    ['Backdrop / UI Stamps','Quick background/window/grid helpers and built-in UI stamp selection.'],
    ['Starter template: Desktop fight (AvA)','Creates a ready-made desktop fight starter scene (replaces current project). Good for quick AvA-style tests.'],
    ['Action polish: Smear / Motion trail / Hit-freeze','Smear blends toward next frame; Trail adds fading ghost frames; Hit-freeze inserts hold frames for impact timing.']
  ]},
  {t:'Right panel: eraser/text/shape FX, props, audio, lip-sync',items:[
    ['Eraser mode','Normal / Fills only (rough) / Lines only (rough). Note: this is a rough mode selector; true vector fill/line erase is limited.'],
    ['Text input + Font + Size + Text tool','Set content/style, choose Text tool, click canvas to place text.'],
    ['Motion blur / Chroma','Per-layer visual effects (blur and chromatic offset) for active layer.'],
    ['Shape tween (basic)','Workflow: draw a shape -> select with Lasso -> Set Shape A -> modify/draw target shape on same layer -> Shape Tween (generate frames). Best for simple shapes.'],
    ['Props Import/Remove/Stamp tool','Import images as props (PNG/JPG/SVG), select in grid, stamp onto canvas. Remove deletes selected prop.'],
    ['Prop Size / Rotate / Flip / Silhouette','Controls how the next stamp is placed. Silhouette fills prop with current color.'],
    ['Effect clips list','Shows frame-placed sound effects. Use + Effect here / - Effect in timeline.'],
    ['Lip-sync shapes (Shut/Small/Mid/Wide)','On a mouth layer/frame, capture mouth shapes; then Apply to range using dialogue audio and sensitivity. Clear shapes resets saved mouth shapes.'],
    ['Audio Waveform','Visual reference of dialogue/music/fx timing and current playhead.']
  ]},
  {t:'AI Assistant and Director Coach (how to use)',items:[
    ['Open AI','Click AI button (top bar). Panel includes quick chips, chat log, and input box.'],
    ['What AI can do','Explains features, tells you where to click, gives QA/review feedback, and runs safe predefined actions (rig presets, camera shake/flash, FPS, playback, motion paths, etc.).'],
    ['What AI cannot do','It cannot generate arbitrary drawings/images from text and cannot run arbitrary code. It uses safe predefined app actions.'],
    ['AI key (Groq)','Online AI asks for your Groq API key per visitor/tab. Key is used for the request and cleared on API errors. If deployment has server-side GROQ_API_KEY, that may be used as fallback.'],
    ['AI troubleshooting','If opened as file://, online AI will fail; use `vercel dev` or deployed HTTPS URL. If model/key fails, re-enter key.'],
    ['Director Coach button','Opens Director panel (scene planning/checklist overlay).'],
    ['Director workflow','Write a scene idea (action/shot), click Generate Director Plan, then follow steps. Use Skip Step / Hide Guide Overlay as needed. Load Sample Plan gives an offline example.'],
    ['Director input rule','Director expects a scene idea, not a question. Question-like input is redirected to AI chat.'],
    ['Director status/notes/suggestions','Panel shows plan status, notes, suggestions (can be added), and step checklist with active/completed/skipped states.']
  ]},
  {t:'Saving, exporting, and file behavior',items:[
    ['Autosave','The app autosaves in browser storage (local) when possible. This is convenience, not a replacement for file saves.'],
    ['Save project (.flipbook.json)','Best for full editable backup/sharing. Includes project structure (scenes, frames, layers, rigs, camera, props, etc.).'],
    ['Open project','Loads a saved .flipbook.json project.'],
    ['Frame PNG','Single frame image export. Good for thumbnails or quick sharing.'],
    ['Spritesheet','One image containing a frame range in a grid. Good for game engines/pipelines.'],
    ['PNG Seq (ZIP)','One PNG per frame in a ZIP. Good for external video editors/compositors.'],
    ['Export clip / Export film','Video export. Clip = current scene range. Film = all scenes in sequence. Audio support depends on browser/export path.'],
    ['Alpha exports','Use Alpha checkbox for transparent PNG/Spritesheet/PNG Seq. Video export does not use the same transparent-alpha workflow.']
  ]},
  {t:'Keyboard shortcuts and tips',items:[
    ['Space','Play/Stop.'],
    ['Left / Right Arrow','Previous / Next frame.'],
    ['N','New frame.'],
    ['B / E / G / L / R / O / X / M / T / S / A / P / Y','Select tool (Brush/Eraser/Fill/Line/Box/Ellipse/Text/Move/Rotate/Scale/Lasso/Stamp/Beam).'],
    ['[ and ]','Decrease/increase brush size.'],
    ['Ctrl/Cmd+Z','Undo.'],
    ['Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z','Redo.'],
    ['Ctrl/Cmd+C / Ctrl/Cmd+V','Copy/Paste frame.'],
    ['0','Fit canvas to view.'],
    ['Mouse wheel over stage','Zoom in/out.'],
    ['Practical tip','For smooth action: use Duplicate frame, Onion skin, small pose changes, camera easing, and Action Polish (smear/trail/hit-freeze).']
  ]},
  {t:'Troubleshooting and known limits',items:[
    ['AI says local file / CORS / 404','Open via deployed URL or run locally with `vercel dev` so `/api/chat` exists.'],
    ['Director returns invalid plan / 502','Retry with a clear scene idea (not a question). Check Groq key/model availability. If needed, use AI chat for guidance.'],
    ['Video export fails','Browser codec support varies. Try another browser, shorter range, or use PNG Seq/Spritesheet.'],
    ['No sound in export/playback','Make sure audio files are imported and browser allows playback. Some exports depend on supported recorder/encoder paths.'],
    ['Saved project missing some media','Use Save project for full project JSON; also keep original imported media files when possible.'],
    ['Manual is master reference (IMPORTANT)','Whenever any UI/feature changes, update `USER_MANUAL_SECTIONS` in `js/app-core.js` (and bump `USER_MANUAL_VERSION`) in the same change. Keep `index.html` and `Flipbook Studio.html` synced.'],
    ['Current limits','No full vector bezier/path editor, no full bone/mesh IK rig, no 3D/parallax camera, no node compositor, no arbitrary AI image generation, and shape tween/physics are basic.']
  ]}
];
function openManual(){
  const wrap=document.createElement('div');
  wrap.style.maxWidth='min(1040px,94vw)';
  wrap.style.maxHeight='80vh';
  wrap.style.overflow='auto';
  wrap.style.padding='6px 2px 2px';
  wrap.style.lineHeight='1.45';
  wrap.style.color='var(--tx)';
  wrap.style.boxSizing='border-box';

  const h=document.createElement('div');
  h.innerHTML='<h2 style="margin:0 0 6px 0;font-size:22px">Flipbook Studio User Manual</h2>'
    + '<div style="color:var(--mu);font-size:12px;margin-bottom:8px">Master manual for this app. If a feature/UI changes, this manual must be updated in the same change. Version: <b>' + USER_MANUAL_VERSION + '</b></div>';
  wrap.appendChild(h);

  const tools=document.createElement('div');
  tools.style.display='flex';
  tools.style.gap='8px';
  tools.style.flexWrap='wrap';
  tools.style.alignItems='center';
  tools.style.margin='0 0 10px 0';
  tools.style.position='sticky';
  tools.style.top='0';
  tools.style.background='var(--panel)';
  tools.style.padding='6px 0';
  tools.style.zIndex='2';
  tools.style.boxSizing='border-box';
  const search=document.createElement('input');
  search.type='search';
  search.placeholder='Search manual (tool, export, rig, alpha, camera...)';
  search.style.flex='1 1 260px';
  search.style.minWidth='180px';
  search.style.padding='8px 10px';
  search.style.border='1px solid var(--line)';
  search.style.borderRadius='8px';
  search.style.background='var(--panel2)';
  search.style.color='var(--tx)';
  search.style.boxSizing='border-box';
  search.style.flexBasis='260px';
  const count=document.createElement('div');
  count.style.fontSize='12px';
  count.style.color='var(--mu)';
  tools.append(search,count);
  wrap.appendChild(tools);

  const nav=document.createElement('div');
  nav.style.display='flex';
  nav.style.flexWrap='wrap';
  nav.style.gap='6px';
  nav.style.margin='0 0 10px 0';
  nav.style.overflowX='auto';
  nav.style.scrollbarWidth='thin';
  nav.style.scrollbarColor='var(--line) var(--panel)';
  wrap.appendChild(nav);

  const content=document.createElement('div');
  wrap.appendChild(content);

  function render(filter=''){
    const q=(filter||'').trim().toLowerCase();
    content.innerHTML=''; nav.innerHTML='';
    let total=0;
    USER_MANUAL_SECTIONS.forEach((sec,si)=>{
      const items=sec.items.filter(([name,desc])=>!q || (name+' '+desc+' '+sec.t).toLowerCase().includes(q));
      if(!items.length) return;
      total += items.length;
      const chip=document.createElement('button');
      chip.textContent=sec.t;
      chip.style.fontSize='11px';
      chip.style.padding='4px 8px';
      chip.onclick=()=>{ const el=content.querySelector('[data-sec="'+si+'"]'); if(el) el.scrollIntoView({behavior:'smooth',block:'start'}); };
      nav.appendChild(chip);

      const s=document.createElement('section');
      s.dataset.sec=String(si);
      s.style.margin='0 0 12px 0';
      s.style.padding='12px';
      s.style.border='1px solid var(--line)';
      s.style.borderRadius='10px';
      s.style.background='var(--panel2)';
      const sh=document.createElement('h3');
      sh.textContent=sec.t;
      sh.style.margin='0 0 10px 0';
      sh.style.fontSize='16px';
      s.appendChild(sh);

      const list=document.createElement('div');
      list.style.display='grid';
      list.style.gap='8px';
      items.forEach(([name,desc])=>{
        const row=document.createElement('div');
        row.style.padding='12px 16px';
        row.style.background='white';
        row.style.borderRadius='12px';
        row.style.boxSizing='border-box';
        row.style.gap='8px';
        row.style.display='grid';
        row.style.gridTemplateColumns='auto 1fr';
        const n=document.createElement('div');
        n.style.fontWeight='600';
        n.style.fontSize='13px';
        n.style.color='var(--heading)';
        n.style.marginBottom='4px';
        n.style.wordBreak='break-word';
        n.textContent=name;
        const d=document.createElement('div');
        d.style.color='var(--text)';
        d.style.fontSize='13px';
        d.lineHeight=1.5;
        d.textContent=desc;
        row.appendChild(n); row.appendChild(d); list.appendChild(row);
      });
      s.appendChild(list); content.appendChild(s);
    });
    count.textContent = total + ' item' + (total===1?'':'s') + (q ? ' matching "'+filter+'"' : ' total');
    if(!total){
      const empty=document.createElement('div');
      empty.style.padding='16px';
      empty.style.border='1px dashed var(--line)';
      empty.style.borderRadius='8px';
      empty.style.color='var(--mu)';
      empty.textContent='No manual items matched your search. Try: export, alpha, rig, camera, tween, onion, audio, director, save.';
      content.appendChild(empty);
    }
  }
  search.addEventListener('input',()=>render(search.value));
  render('');
  show(wrap,'Master manual: search, browse sections, then close by clicking outside the popup.',null);
  setTimeout(()=>{ try{ search.focus(); }catch(e){} }, 50);
}

function crc32(u8){let c=~0;for(let i=0;i<u8.length;i++){c^=u8[i];for(let k=0;k<8;k++)c=(c>>>1)^(0xEDB88320&-(c&1));}return (~c)>>>0;}
function makeZip(files){ // files: [{name,data:Uint8Array}]
  const enc=s=>new TextEncoder().encode(s); let local=[], central=[], offset=0;
  for(const f of files){
    const name=enc(f.name), data=f.data, crc=crc32(data);
    const lh=new Uint8Array(30+name.length); const dv=new DataView(lh.buffer);
    dv.setUint32(0,0x04034b50,true); dv.setUint16(4,20,true); dv.setUint16(6,0,true); dv.setUint16(8,0,true);
    dv.setUint16(10,0,true); dv.setUint16(12,0,true); dv.setUint32(14,crc,true);
    dv.setUint32(18,data.length,true); dv.setUint32(22,data.length,true); dv.setUint16(26,name.length,true); dv.setUint16(28,0,true);
    lh.set(name,30); local.push(lh,data);
    const ch=new Uint8Array(46+name.length); const cv=new DataView(ch.buffer);
    cv.setUint32(0,0x02014b50,true); cv.setUint16(4,20,true); cv.setUint16(6,20,true); cv.setUint16(8,0,true); cv.setUint16(10,0,true);
    cv.setUint16(12,0,true); cv.setUint16(14,0,true); cv.setUint32(16,crc,true);
    cv.setUint32(20,data.length,true); cv.setUint32(24,data.length,true); cv.setUint16(28,name.length,true); cv.setUint16(30,0,true);
    cv.setUint16(32,0,true); cv.setUint16(34,0,true); cv.setUint16(36,0,true); cv.setUint32(38,0,true); cv.setUint32(42,offset,true);
    ch.set(name,46); central.push(ch);
    offset += lh.length + data.length;
  }
  const centralSize=central.reduce((n,p)=>n+p.length,0);
  const end=new Uint8Array(22); const ev=new DataView(end.buffer);
  ev.setUint32(0,0x06054b50,true); ev.setUint16(4,0,true); ev.setUint16(6,0,true); ev.setUint16(8,files.length,true); ev.setUint16(10,files.length,true);
  ev.setUint32(12,centralSize,true); ev.setUint32(16,offset,true); ev.setUint16(20,0,true);
  return new Blob([...local,...central,end], {type:'application/zip'});
}
$('exseq').onclick=async()=>{
  if(busy) return; if(playing)stop(); commit(); busy=true; $('exseq').disabled=true;
  try{
  const a=LO(), b=HI(); const count=Math.max(1,b-a+1);
  const alpha=$('expAlpha')&&$('expAlpha').checked;
  const tmp=mk(), tx=tmp.getContext('2d'); const files=[]; const pad=Math.max(3,String(b+1).length);
  $('info').textContent='Exporting PNG sequence...';
  for(let i=0;i<count;i++){
    const fi=a+i; const fr=frames[fi]; if(!fr) continue;
    tx.setTransform(1,0,0,1,0,0); tx.clearRect(0,0,W,H);
    camDraw(tx,fr,alpha?'transparent':bg,camAt(fi),CAPS,fi,SC[si].flashes||FLASHES);
    const blob = await new Promise(r=>tmp.toBlob(r,'image/png'));
    if(!blob) continue;
    const buf = new Uint8Array(await blob.arrayBuffer());
    files.push({name:`frame_${String(fi+1).padStart(pad,'0')}.png`, data:buf});
    if(i%5===0){ $('info').textContent=`Exporting PNG sequence ${i+1}/${count}...`; await new Promise(r=>setTimeout(r,0)); }
  }
  const zip=makeZip(files);
  const im=document.createElement('div'); im.textContent='PNG sequence ZIP ready.';
  show(im,`PNG sequence exported (${count} frames${alpha?', transparent':''}).`,{b:zip,n:'frames-seq-'+(si+1)+'.zip'});
  $('info').textContent=`PNG sequence exported (${count} frames).`;
  } finally { busy=false; $('exseq').disabled=false; sync(); }
};
$('exp').onclick=()=>{const c=mk(),x=c.getContext('2d'); const alpha=$('expAlpha')&&$('expAlpha').checked; if(!alpha){x.fillStyle=bg;x.fillRect(0,0,W,H);} compose(frames[cur.f],x);const i=new Image();i.src=c.toDataURL('image/png');c.toBlob(b=>show(i,(alpha?'Transparent ':'')+'Frame PNG exported. Use Save file, or right-click/long-press the image.',{b,n:'frame-'+(cur.f+1)+(alpha?'-alpha':'')+'.png'}))};
$('exs').onclick=async()=>{
  if(playing)stop(); commit();
  const a=LO(), b=HI();
  const count=Math.max(1,b-a+1);
  const cols=Math.ceil(Math.sqrt(count));
  const rows=Math.ceil(count/cols);
  const alpha=$('expAlpha')&&$('expAlpha').checked;
  const sheet=document.createElement('canvas'); sheet.width=W*cols; sheet.height=H*rows;
  const sx=sheet.getContext('2d'); if(!alpha){ sx.fillStyle=bg; sx.fillRect(0,0,sheet.width,sheet.height); }
  const tmp=mk(), tx=tmp.getContext('2d');
  for(let i=0;i<count;i++){
    const fi=a+i; const fr=frames[fi]; if(!fr) continue;
    tx.setTransform(1,0,0,1,0,0); tx.clearRect(0,0,W,H);
    camDraw(tx,fr,alpha?'transparent':bg,camAt(fi),CAPS,fi,SC[si].flashes||FLASHES);
    const col=i%cols, row=Math.floor(i/cols);
    sx.drawImage(tmp,col*W,row*H);
  }
  const im=new Image(); im.src=sheet.toDataURL('image/png');
  sheet.toBlob(blob=>show(im,`Spritesheet exported (${count} frames, ${cols}x${rows}${alpha?', transparent':''}).`,{b:blob,n:'spritesheet-'+(si+1)+(alpha?'-alpha':'')+'.png'}));
};
$('exw').onclick=async()=>{if(playing)stop();commit();if(await fastExport([{s:SC[si],a:LO(),b:HI()}],'clip'))return;if(!window.MediaRecorder){flash('This browser cannot record video');return}
const c=mk(),x=c.getContext('2d'),fps=+$('fps').value||12,m=['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';
const vs=c.captureStream(fps);let dst;if(hasAud()){await acx();dst=ACX.createMediaStreamDestination();G1.connect(dst);G2.connect(dst);G3.connect(dst);dst.stream.getAudioTracks().forEach(t=>vs.addTrack(t))}const rec=new MediaRecorder(vs,{mimeType:m,videoBitsPerSecond:8e6}),ch=[];rec.ondataavailable=e=>ch.push(e.data);
const done=new Promise(r=>rec.onstop=r);$('exw').disabled=true;rec.start();if(dst){playAud(tOf(LO()));playFx(tOf(LO()),frames,fps,FX)}
for(const f of frames.slice(LO(),HI()+1)){camDraw(x,f,bg,camAt(frames.indexOf(f)),CAPS,frames.indexOf(f),SC[si].flashes||FLASHES);await new Promise(r=>setTimeout(r,f.h*1000/fps))}
rec.stop();adt.forEach(clearTimeout);aud.pause();aud2.pause();aud3.pause();stopFx();if(dst){G1.disconnect(dst);G2.disconnect(dst);G3.disconnect(dst)}await done;$('exw').disabled=false;const v=document.createElement('video');v.src=URL.createObjectURL(new Blob(ch,{type:rec.mimeType||'video/webm'}));v.controls=true;v.loop=true;v.autoplay=true;v.muted=true;
show(v,'Clip recorded at '+fps+' FPS.',{b:new Blob(ch,{type:rec.mimeType||'video/webm'}),n:'clip'})};
$('th').onclick=()=>{const r=document.documentElement,d=r.dataset.theme?r.dataset.theme=='dark':!matchMedia('(prefers-color-scheme:light)').matches;r.dataset.theme=d?'light':'dark'};
/* keys */
addEventListener('keydown',e=>{const tag=(e.target.tagName||'').toLowerCase(); if((tag==='input'&&e.target.type!='range'&&e.target.type!='checkbox')||tag==='select'||tag==='textarea'||e.target.isContentEditable) return; const k=e.key.toLowerCase();
if((e.ctrlKey||e.metaKey)&&k=='z'){e.preventDefault();e.shiftKey?redoF():undo();return}
if((e.ctrlKey||e.metaKey)&&k=='y'){e.preventDefault();redoF();return}
if((e.ctrlKey||e.metaKey)&&k=='c'){$('fc').click();return}if((e.ctrlKey||e.metaKey)&&k=='v'){$('fp').click();return}
const t=TOOLS.find(t=>t[2].toLowerCase()==k);if(t&&!e.ctrlKey&&!e.metaKey){setTool(t[0]);return}
if(k==' '){e.preventDefault();$('pl').click()}else if(k=='arrowleft')go(cur.f-1);else if(k=='arrowright')go(cur.f+1);else if(k=='n')$('fa').click();else if(k=='0')$('fit').click();else if(k=='['){size=Math.max(1,size-2); const z=$('sz'),zv=$('szv'); if(z)z.value=size; if(zv)zv.textContent=size;}else if(k==']'){size=Math.min(200,size+2); const z=$('sz'),zv=$('szv'); if(z)z.value=size; if(zv)zv.textContent=size;}});
function fitWrap(){const st=$('stage'),cs=getComputedStyle(st),aw=st.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),ah=st.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);let w=aw,h=aw*H/W;if(ah>80&&h>ah){h=ah;w=ah*W/H}const wr=$('wrap');wr.style.width=Math.max(50,Math.floor(w))+'px';wr.style.height=Math.max(50,Math.floor(h))+'px'}
function setSize(w,h){W=w;H=h;cv.width=w;cv.height=h;T.width=w;T.height=h;pivot={x:w/2,y:h/2};const K=Math.min(w,h)/540;size=Math.max(1,Math.round(6*K));const _sz=$('sz'),_szv=$('szv'); if(_sz) _sz.value=size; if(_szv) _szv.textContent=size;const v=w+'x'+h,o=$('cs');if(o&&!([...o.options].some(q=>q.value==v))){const q=document.createElement('option');q.value=v;q.textContent=w+' x '+h;o.append(q)}if(o)o.value=v;const csi=$('csi'); if(csi) csi.textContent='Canvas '+w+'x'+h;fitWrap()}
new ResizeObserver(fitWrap).observe($('stage'));addEventListener('resize',fitWrap);
{const b=$('csb');b.onclick=()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Clears project. Click again';setTimeout(()=>{b.dataset.a='';b.textContent='New at size'},3500);return}b.dataset.a='';b.textContent='New at size';if(busy)return;if(playing)stop();const[w,h]=$('cs').value.split('x').map(Number);setSize(w,h);LM=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0}];frames=[newFrame()];cur={f:0,l:1};hist=[];redo=[];bg='#ffffff';$('bgc').value=bg;SC=[{n:'Scene 1',au:''}];si=0;CAM=[];REF=null;CAPS=[];MS=[null,null,null,null];FX=[];PROPS=[];PSEL=-1;propUI();FLASHES=[];window._flashes=[];$('d1').value=0;$('d2').value=0;$('d3').value=0;setAud('');setAud2('');setAud3('');fillSC();sync()}}
setSize(W,H);
fillSC();render();buildTL();buildLY();load();

/* Mobile UI enhancements */
(function(){
  function setupPanelToggle(){
    const btn=document.getElementById('panelBtn');
    const app=document.getElementById('app');
    if(!btn||!app) return;
    const apply=(hidden)=>{
      app.classList.toggle('side-hidden', !!hidden);
      btn.classList.toggle('on', !hidden);
      btn.textContent = hidden ? 'Show Panel' : 'Hide Panel';
      btn.title = hidden ? 'Show side panel' : 'Hide side panel';
    };
    let hidden = window.innerWidth <= 900 ? true : false;
    apply(hidden);
    btn.addEventListener('click',()=>{ hidden=!hidden; apply(hidden); });
    window.addEventListener('resize',()=>{
      // keep user choice, but ensure layout sane
      if(window.innerWidth>900 && hidden===false) apply(false);
    });
  }
  function setupMobilePanel(){
    const side=document.getElementById('side'); if(!side) return;
    const hs=[...side.querySelectorAll('h4')];
    hs.forEach((h,i)=>{
      if(h.dataset.mob==='1') return;
      h.dataset.mob='1';
      h.style.cursor='pointer';
      h.style.userSelect='none';
      h.title='Tap to collapse/expand section';
      const wrap=document.createElement('div');
      wrap.className='side-sec';
      wrap.style.display='contents';
      let n=h.nextSibling;
      const nodes=[];
      while(n && !(n.nodeType===1 && n.tagName==='H4')){ const next=n.nextSibling; nodes.push(n); n=next; }
      h.after(wrap);
      nodes.forEach(node=>wrap.appendChild(node));
      const toggle=()=>{
        if(window.innerWidth>900){ wrap.style.display='contents'; h.style.opacity=''; return; }
        const collapsed=wrap.dataset.collapsed==='1';
        wrap.dataset.collapsed=collapsed?'0':'1';
        wrap.style.display=collapsed?'contents':'none';
        h.style.opacity=collapsed?'':'0.75';
      };
      h.addEventListener('click',()=>{ if(window.innerWidth<=900){ const collapsed=wrap.dataset.collapsed==='1'; wrap.dataset.collapsed=collapsed?'0':'1'; wrap.style.display=collapsed?'contents':'none'; h.style.opacity=collapsed?'':'0.75'; }});
      // collapse some sections by default on small screens
      if(i>2 && window.innerWidth<=900){ wrap.dataset.collapsed='1'; wrap.style.display='none'; h.style.opacity='0.75'; }
      window.addEventListener('resize',()=>{ if(window.innerWidth>900){ wrap.style.display='contents'; h.style.opacity=''; wrap.dataset.collapsed='0'; } });
    });
  }
  function init(){ const mb=document.getElementById('manualBtn'); if(mb && mb.dataset.bound!=='1'){ mb.dataset.bound='1'; mb.addEventListener('click',()=>{ try{ openManual(); }catch(e){ console.error(e); alert('Could not open manual: '+(e&&e.message?e.message:e)); } }); } setupPanelToggle(); setupMobilePanel(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
