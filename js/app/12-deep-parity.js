/* Deep parity: editable nested timelines, target/collision camera, props, lighting and live shatter. */
function shatterBase(){return {material:'glass',gravity:0.18,bounce:0.55,spin:1,pieces:6,collide:true,texPattern:'veins',texStrength:0.35,texTint:'#cfefff'};}
const DEEP=window.__DEEP={live:[],light:{on:false,x:480,y:270},shatter:shatterBase()};
const SOCKETS=['head','neck','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo','center'];

function deepFi(fr){return window._renderFrame!=null&&frames[window._renderFrame]===fr?window._renderFrame:Math.max(0,frames.indexOf(fr))}
function localPoint(q,p){
  const t=q._t||[1,0,0,1,0,0],det=t[0]*t[3]-t[1]*t[2];if(!det)return [-1,-1];
  return [(t[3]*(p.x-t[4])-t[2]*(p.y-t[5]))/det,(-t[1]*(p.x-t[4])+t[0]*(p.y-t[5]))/det];
}
function layerCanvas(li,fi){const m=LM[li];if(!m||!m.v)return null;if(m.s&&m.sc)return m.sc;const idx=(typeof fi==='number'&&isFinite(fi))?Math.max(0,Math.min(frames.length-1,Math.floor(fi))):0;return frames[idx]&&frames[idx].c[li]}
function targetPos(target,socket,fi){
  const f=(typeof fi==='number'&&isFinite(fi))?fi:0;
  const idx=Math.max(0,Math.min(frames.length-1,Math.floor(f)));
  const li=target==null||target===''?(isRig(cur.l)?cur.l:LM.findIndex(m=>(m.type==='rig'||m.type==='bone')&&m.v)):+target;
  if(!(li>=0)||!LM[li])return null;
  const m=LM[li],off=window.__upgradeParentOffset?window.__upgradeParentOffset(li,frames[idx]||frames[0],m):[0,0];
  if((m.type==='rig'||m.type==='bone')){
    const pose=rigPoseFor(f,li)||m.rig,j=pose&&pose.j&&pose.j[socket||'hip'];
    if(j)return {x:j.x+off[0],y:j.y+off[1]};
  }
  const q=layerCanvas(li,idx);
  if(q){const t=q._t||[1,0,0,1,0,0];return {x:t[0]*W/2+t[2]*H/2+t[4]+off[0],y:t[1]*W/2+t[3]*H/2+t[5]+off[1]}}
  return {x:W/2+off[0],y:H/2+off[1]};
}
function impactEnergy(fi){
  const f=(typeof fi==='number'&&isFinite(fi))?Math.floor(fi):-1;
  if(f<0||f>=frames.length)return 0;let best=0;
  for(let li=0;li<LM.length;li++){
    if(!isRig(li)||!LM[li].v)continue;
    const now=rigPoseFor(f,li)||LM[li].rig,prev=rigPoseFor(Math.max(0,f-1),li)||now;
    for(const k of ['lHa','rHa','lFo','rFo']){
      const a=prev&&prev.j&&prev.j[k],b=now&&now.j&&now.j[k];if(!a||!b)continue;
      const speed=Math.hypot(b.x-a.x,b.y-a.y);if(speed<1)continue;
      for(let ti=0;ti<LM.length;ti++){
        if(ti===li||!LM[ti].v)continue;const q=layerCanvas(ti,f);if(!q)continue;
        const lp=localPoint(q,b);if(lp[0]<0||lp[1]<0||lp[0]>=q.width||lp[1]>=q.height)continue;
        try{const alpha=alphaAt(q,lp[0],lp[1]);if(alpha>8)best=Math.max(best,speed*(alpha/255))}catch(e){}
      }
    }
  }
  return best;
}

/* Editable nested timeline: each cycle keeps its own keyframes and playhead. */
function nestedAdd(){
  if(window.__procBlock&&window.__procBlock())return;if(pre()||busy)return; const arr=[],src=[];
  for(let i=LO();i<=HI();i++){const c=mk();compose(frames[i],c.getContext('2d'),{tFloat:i});arr.push(c);src.push(clone(frames[i]))}
  if(!arr.length)return flash('No frames in range');
  // Retired legacy nested-overlay capture: new captures are normal symbol definitions/timelines.
  // Existing legacy nested symbols (s.nested + keys/dur overlay) still load/edit/render via drawNested/nested*.
  const s=(typeof symNorm==='function'?symNorm: (x=>x))({
    id:'sym_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7),
    n:'Symbol '+(UP.syms.length+1),
    type:'graphic',
    frames:arr,
    srcFrames:src,
    srcLM:cloneLMState(LM),
    layerTimeline:(SC&&SC[si]&&SC[si].layerTimeline)?JSON.parse(JSON.stringify(SC[si].layerTimeline)):{},
    x:W/2,y:H/2,z:1,a:0,op:1,
    off:0,rate:1,paused:false,loop:true
  });
  UP.syms.forEach(q=>q.sel=false);s.sel=true;UP.syms.push(s);
  syncUI();sync();render();save();flash('Symbol captured (symbol-definition timeline). Use Edit symbol / Place instance for reuse.');
}
function nestedValue(s,f){
  const keys=(s.keys||[]).slice().sort((a,b)=>a.f-b.f),one=keys[0]||{f:0,x:W/2,y:H/2,z:1,a:0,op:1};
  if(!keys.length)return {...one};
  if(f<=keys[0].f)return {...one};if(f>=keys[keys.length-1].f)return {...keys[keys.length-1]};
  let a=one,b=keys[keys.length-1];for(let i=0;i<keys.length-1;i++){if(f>=keys[i].f&&f<=keys[i+1].f){a=keys[i];b=keys[i+1];break}}
  const t=(f-a.f)/Math.max(1,b.f-a.f),lerp=(k,d)=>(a[k]==null?d:a[k])+(((b[k]==null?d:b[k])-(a[k]==null?d:a[k]))*t);
  return {x:lerp('x',W/2),y:lerp('y',H/2),z:lerp('z',1),a:lerp('a',0),op:lerp('op',1)};
}
function nestedPlayhead(s,fi){
  const dur=Math.max(1,+s.dur||s.frames.length||1),raw=s.paused?(s.at||0):fi*(+s.rate||1)+(+s.off||0);
  return s.loop===false?Math.max(0,Math.min(dur-1,raw)):((Math.floor(raw)%dur)+dur)%dur;
}
function drawNested(c,fi){
  UP.syms.forEach(s=>{
    if(!s.nested||!s.frames||!s.frames.length)return;
    const k=nestedPlayhead(s,fi),v=nestedValue(s,k),img0=s.frames[Math.floor(k)%s.frames.length];if(!img0)return;
    c.save();c.globalAlpha=Math.max(0,Math.min(1,v.op));c.translate(v.x,v.y);c.rotate(v.a*Math.PI/180);c.scale(v.z,v.z);
    c.drawImage(img0,-W/2,-H/2,W,H);c.restore();
  });
}
function nestedSelected(){const s=UP.syms.find(q=>q.sel&&q.nested)||UP.syms.find(q=>q.nested);if(s)UP.syms.forEach(q=>q.sel=q===s);return s}
function symbolEditSelected(){const s=UP.syms.find(q=>q.sel)||UP.syms.find(q=>q.nested)||UP.syms[0]; if(s) UP.syms.forEach(q=>q.sel=q===s); return s || null;}
function nestedKey(){
  if(window.__procBlock&&window.__procBlock())return;
  const s=nestedSelected();if(!s)return flash('Add a nested cycle first');
  s.keys=s.keys||[];const f=Math.max(0,Math.min(Math.max(0,s.dur-1),+($('nestFrame').value)||0));
  const _sv=(id,def)=>{const el=$(id);const raw=el?+el.value:NaN;return Number.isFinite(raw)?raw:def};
  const k={f,x:_sv('symX',W/2),y:_sv('symY',H/2),z:Math.max(.05,_sv('symZ',100)/100),a:_sv('symAng',0),op:Math.max(0,Math.min(1,_sv('symOpacity',100)/100))};
  const at=s.keys.findIndex(q=>q.f===f);if(at>=0)s.keys[at]=k;else s.keys.push(k);
  s.keys.sort((a,b)=>a.f-b.f);s.at=f;s.paused=true;save();sync();flash('Nested key set at '+f);
}
function nestedGo(d){
  if(window.__procBlock&&window.__procBlock())return;
  const s=nestedSelected();if(!s)return;const dur=Math.max(1,+s.dur||s.frames.length||1);
  s.at=Math.max(0,Math.min(dur-1,(s.at||0)+d));s.paused=true;sync();render();
}
function nestedSync(){
  const el=$('nestSym');if(el){
    const sig=UP.syms.length+':'+UP.syms.map(s=>s.n+(s.sel?'*':'')+(s.type||'')).join('|');
    if(el.dataset.sig!==sig){el.dataset.sig=sig;el.innerHTML=UP.syms.map((s,i)=>`<option value="${i}"${s.sel?' selected':''}>${(s.n||'Symbol')}${s.nested?' (nested)':''}</option>`).join('')}
  }
  const s=nestedSelected() || symbolEditSelected(); if(!s)return;
  const set=(id,v)=>{const q=$(id);if(q&&String(q.value)!==String(v))q.value=v};
  set('nestFrame',s.at||0);set('nestLen',s.dur||s.frames.length||1);set('symRate',s.rate||1);set('symOff',s.off||0);
  const v=s.nested ? nestedValue(s,s.at||0) : {x:s.x==null?W/2:s.x,y:s.y==null?H/2:s.y,z:s.z==null?1:s.z,a:s.a||0,op:(s.op==null?1:s.op)};
  set('symX',Math.round(v.x));set('symY',Math.round(v.y));set('symZ',Math.round(v.z*100));set('symAng',Math.round(v.a));set('symOpacity',Math.round(v.op*100));
}

/* Light source, velocity blur and live rigid shatter. */
function layerCenter(m,fi,fr){
  const f=(typeof fi==='number'&&isFinite(fi))?fi:deepFi(fr);
  if((m.type==='rig'||m.type==='bone')){const p=rigPoseFor(f,LM.indexOf(m))||m.rig,j=p&&p.j&&(p.j.hip||p.j.head);if(j)return j}
  const q=layerCanvas(LM.indexOf(m),Math.floor(f)),t=q&&q._t||[1,0,0,1,0,0];return {x:t[0]*W/2+t[2]*H/2+t[4],y:t[1]*W/2+t[3]*H/2+t[5]};
}
function lightOffset(m,fr,fi){
  if(!DEEP.light.on||!(m.shadow>0))return null;
  const f=(fi==null?deepFi(fr):fi);
  const c=layerCenter(m,f,fr),dx=c.x-DEEP.light.x,dy=c.y-DEEP.light.y,d=Math.max(1,Math.hypot(dx,dy)),len=m.shadow*48;
  return [dx/d*len,dy/d*len];
}
function motionVector(m,fi,fr){
  const f=(typeof fi==='number'&&isFinite(fi))?fi:deepFi(fr);
  if((m.type==='rig'||m.type==='bone')){
    const li=LM.indexOf(m),a=rigPoseFor(Math.max(0,f-1),li)||m.rig,b=rigPoseFor(f,li)||m.rig;
    const aj=a&&a.j&&a.j.hip,bj=b&&b.j&&b.j.hip;if(!aj||!bj)return {dx:0,dy:0};
    return {dx:bj.x-aj.x,dy:bj.y-aj.y};
  }
  const li=LM.indexOf(m),i0=Math.max(0,Math.floor(f)-1),i1=Math.max(0,Math.floor(f));
  const a=layerCanvas(li,i0),b=layerCanvas(li,i1);
  const at=a&&a._t,bt=b&&b._t;return {dx:(bt?bt[4]:0)-(at?at[4]:0),dy:(bt?bt[5]:0)-(at?at[5]:0)};
}
function velDir(m,fi,fr){
  if(!m.velblur||!(m.vblur>0))return null;
  const v=motionVector(m,fi,fr),speed=Math.hypot(v.dx,v.dy);if(speed<.2)return null;
  return {ang:Math.atan2(v.dy,v.dx)*180/Math.PI,len:Math.min(30,Math.max(2,m.vblur*Math.min(3,speed/10)))};
}
function liveShatter(){
  if(window.__procBlock&&window.__procBlock())return;if(pre()||busy)return; const li=cur.l;if(isRig(li)||!LM[li])return flash('Select a raster layer for live shatter');
  const src=mk(),q=layerCanvas(li,cur.f);if(q)src.getContext('2d').drawImage(q,0,0);
  const parts=[],cx=W/2,cy=H/2;
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4,poly=[[-cx,-cy],[cx,-cy],[cx,cy],[-cx,cy]].map(([x,y],j)=>{
      const qa=a+(j===0?0:j===1?1:j===2?2:3)*Math.PI/4;
      return [Math.cos(qa)*Math.min(W,H)*.22,Math.sin(qa)*Math.min(W,H)*.22];
    });
    parts.push({poly,cx,cy,vx:Math.cos(a)*(2+k*.35),vy:Math.sin(a)*2-3,spin:(k%2?1:-1)*(.03+k*.004)});
  }
  DEEP.live.push({layer:li,fi:cur.f,src:src.toDataURL(),_canvas:src,parts});
  sync();render();flash('Live shatter active (physics plays across frames)');
}
function drawLive(c,fi){
  DEEP.live.forEach(b=>{
    const src=b._canvas,t=fi-b.fi;if(!src||t<0)return;
    b.parts.forEach(p=>{
      let x=p.cx+p.vx*t,y=p.cy+p.vy*t+.18*t*t;
      if(y>H-8)y=H-8-Math.abs(y-(H-8))%(H/3);
      c.save();c.translate(x,y);c.rotate((p.spin||0)*t);c.beginPath();p.poly.forEach(([px,py],k)=>k?c.lineTo(px,py):c.moveTo(px,py));c.closePath();c.clip();
      c.globalAlpha=Math.max(.12,1-t*.035);c.drawImage(src,-p.cx,-p.cy);c.restore();
    });
  });
}
function autoPickup(){
  if(window.__procBlock&&window.__procBlock())return;
  if(pre()||busy||!isRig(cur.l))return flash('Select a Rig layer to pick up a prop');
  const p=getEditPose();
  for(const socket of ['rHa','lHa','rFo','lFo']){
    const j=p.j&&p.j[socket];if(!j)continue;
    for(let li=0;li<LM.length;li++){
      if(isRig(li)||!LM[li].v)continue;const q=layerCanvas(li,cur.f);if(!q)continue;
      const lp=localPoint(q,j);if(lp[0]<0||lp[1]<0||lp[0]>=q.width||lp[1]>=q.height)continue;
      let alpha=0;try{alpha=alphaAt(q,lp[0],lp[1])}catch(e){}
      if(alpha>8){
        const name=(LM[li].n||'').toLowerCase();
        let id=PROPS.findIndex(pr=>pr.n&&name.includes(pr.n.toLowerCase()));
        if(id<0)id=PSEL>=0?PSEL:0;if(id<0||!PROPS[id])return flash('Import a prop first');
        p.prop={id,socket,rot:+$('str').value||0,size:(+$('stz').value||30)/100,flip:$('stf').checked,pivot:{x:+$('apx').value||0.5,y:+$('apy').value||0.5}};
        commitRigPose(p);flash('Picked up '+PROPS[id].n+' with '+socket);return true;
      }
    }
  }
  flash('No visible prop under a hand or foot socket');return false;
}

function deepSceneData(){
  return {light:{...DEEP.light},live:DEEP.live.map(b=>{const {_canvas,...rest}=b;return rest}),shatter:{...DEEP.shatter}};
}
async function deepLoad(d){
  DEEP.live=(d.live||[]).map(b=>({...b,_canvas:null}));
  DEEP.light={on:false,x:W/2,y:H/2,...(d.light||{})};
  DEEP.shatter={...shatterBase(),...(d.shatter||{})};
  DEEP.nestEdit=null;NEST_BACK=null;
  await Promise.all(DEEP.live.map(async b=>{if(b.src)b._canvas=await img(b.src)}));
}
function deepReset(){DEEP.live=[];DEEP.light={on:false,x:W/2,y:H/2};DEEP.shatter=shatterBase();DEEP.nestEdit=null;NEST_BACK=null}
function deepSync(){
  const setC=(id,v)=>{const el=$(id);if(el&&el.checked!==v)el.checked=v};
  const setV=(id,v)=>{const el=$(id);if(el&&String(el.value)!==String(v))el.value=v};
  setC('lightOn',DEEP.light.on);setV('lightX',Math.round(DEEP.light.x));setV('lightY',Math.round(DEEP.light.y));
  setC('velBlurOn',!!(LM[cur.l]&&LM[cur.l].velblur));setC('velBlurLimbs',!!(LM[cur.l]&&LM[cur.l].velblurLimbs));
  const sh=DEEP.shatter||{};
  setV('shatterMat',sh.material||'glass');setV('shGrav',sh.gravity==null?.18:sh.gravity);setV('shBounce',sh.bounce==null?.55:sh.bounce);setV('shSpin',sh.spin==null?1:sh.spin);setV('shPieces',sh.pieces==null?6:sh.pieces);
  const td=(typeof window.__gapShardTexDefaults==='function')?window.__gapShardTexDefaults(sh.material||'glass'):{texPattern:'veins',texStrength:.35,texTint:'#cfefff'};
  setC('shCollide',sh.collide!==false);setV('shTexPattern',sh.texPattern||td.texPattern);setV('shTexStrength',Math.round((sh.texStrength==null?td.texStrength:+sh.texStrength)*100));setV('shTexTint',sh.texTint||td.texTint);
  const lm=LM[cur.l]||{},vm=(lm.velblurMask&&typeof lm.velblurMask==='object')?lm.velblurMask:{};
  setC('vbMaskLArm',vm.lArm!==false);setC('vbMaskRArm',vm.rArm!==false);setC('vbMaskLLeg',vm.lLeg!==false);setC('vbMaskRLeg',vm.rLeg!==false);setC('vbMaskTorso',vm.torso!==false);
  const ct=$('camTarget');if(ct){
    const sig='cam:'+LM.map(m=>m.n).join('|');
    if(ct.dataset.sig!==sig){ct.dataset.sig=sig;ct.innerHTML='<option value="">Active rig</option>'+LM.map((m,i)=>`<option value="${i}">${i+1}. ${m.n}</option>`).join('')}
    setV('camTarget',UP.target==null?'':UP.target);
  }
  const cs=$('camSocket');if(cs){
    if(cs.dataset.sig!=='sockets'){cs.dataset.sig='sockets';cs.innerHTML=SOCKETS.map(k=>`<option value="${k}">${k}</option>`).join('')}
    setV('camSocket',UP.socket||'hip');setV('sockAny',UP.socket||'rHa');
  }
}
$('nestAdd').onclick=nestedAdd;
$('nestKey').onclick=nestedKey;
$('nestPrev').onclick=()=>nestedGo(-1);
$('nestNext').onclick=()=>nestedGo(1);
$('nestSym').onchange=e=>{if(window.__procBlock&&window.__procBlock()){nestedSync();return}UP.syms.forEach((s,i)=>s.sel=i===+e.target.value);sync();render()};
$('nestFrame').onchange=e=>{if(window.__procBlock&&window.__procBlock()){const s=nestedSelected();if(s)e.target.value=String(s.at||0);return}const s=nestedSelected();if(s){s.at=Math.max(0,+e.target.value||0);s.paused=true;render()}};
$('nestLen').onchange=e=>{if(window.__procBlock&&window.__procBlock()){const s=nestedSelected();if(s)e.target.value=String(s.dur||(s.frames&&s.frames.length)||1);return}const s=nestedSelected();if(s){s.dur=Math.max(1,+e.target.value||1);save();sync()}};
$('nestLoop').onchange=e=>{if(window.__procBlock&&window.__procBlock()){const s=nestedSelected();if(s)e.target.checked=s.loop!==false;return}const s=nestedSelected();if(s){s.loop=e.target.checked;save()}};
$('nestPlay').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const s=nestedSelected();if(!s)return;s.paused=!s.paused;save();sync();render();flash(s.paused?'Nested timeline paused':'Nested timeline playing')};

let NEST_BACK=null;
window.__nestEditing=()=>!!NEST_BACK;
const _commitScene=commit;
commit=function(){ if(NEST_BACK){ /* editing nested: keep host scene intact */ return; } return _commitScene(); };
function cloneLMState(list){return list.map(m=>{
  const o=JSON.parse(JSON.stringify(m,(k,v)=> (k==='sc'||k==='rig'||k==='strokes'||k==='nest')?undefined:v));
  if(m.rig)o.rig=rigCopy(m.rig);
  if(m.sc){o.sc=mk();o.sc.getContext('2d').drawImage(m.sc,0,0)}
  if(Array.isArray(m.strokes))o.strokes=JSON.parse(JSON.stringify(m.strokes));
  if(m.nest)o.nest={...JSON.parse(JSON.stringify(m.nest,(k,v)=>(k==='frames'||k==='srcFrames'||k==='srcLM'||k==='sc'||k==='rig')?undefined:v)),frames:(m.nest.frames||[]).map(c=>{const n=mk();if(c)n.getContext('2d').drawImage(c,0,0);return n}),srcFrames:(m.nest.srcFrames||[]).map(fr=>clone(fr)),srcLM:m.nest.srcLM?cloneLMState(m.nest.srcLM):undefined};
  return o;
})}
function nestStatus(msg){
  const el=document.getElementById('nestStatus');
  if(el) el.textContent=msg;
}
function nestTargetSymbol(){
  if(LM && LM[cur.l] && LM[cur.l].type==='symbol' && LM[cur.l].symId && typeof symFind==='function'){
    const byLayer=symFind(LM[cur.l].symId);
    if(byLayer){ UP.syms.forEach(q=>q.sel=(q===byLayer)); return byLayer; }
  }
  return symbolEditSelected();
}
function openNested(){
  if(window.__procBlock&&window.__procBlock())return; const s=nestTargetSymbol();if(!s)return flash('Select a symbol to edit');
  if(NEST_BACK)return flash('Save symbol edit first');
  if(pre())return;
  if(!s.srcFrames||!s.srcFrames.length){
    s.srcLM=cloneLMState(LM);
    s.srcFrames=(s.frames&&s.frames.length)?s.frames.map((img0,i)=>{const fr=newFrame(); if(img0)fr.c[0].getContext('2d').drawImage(img0,0,0); fr.h=1; return fr}):[newFrame()];
  }
  NEST_BACK={LM:cloneLMState(LM),frames:frames.map(clone),cur:{...cur},bg,cam:JSON.parse(JSON.stringify(CAM||[])),caps:JSON.parse(JSON.stringify(CAPS||[])),flashes:JSON.parse(JSON.stringify(FLASHES||[])),tk:JSON.parse(JSON.stringify(TK||{})),layerTimeline:JSON.parse(JSON.stringify((SC&&SC[si]&&SC[si].layerTimeline)||{})),ref:REF?cloneC(REF):null,ms:(MS||[]).map(c=>c?cloneC(c):null),name:s.n,idx:UP.syms.indexOf(s)};
  LM=cloneLMState(s.srcLM||LM);
  frames=(s.srcFrames&&s.srcFrames.length)?s.srcFrames.map(clone):[newFrame()];
  if(SC&&SC[si]) SC[si].layerTimeline = JSON.parse(JSON.stringify(s.layerTimeline||{}));
  cur={f:0,l:Math.min(cur.l,Math.max(0,LM.length-1))};CAM=[];CAPS=[];FLASHES=[];TK={};REF=null;MS=Array((typeof MN!=='undefined'&&MN.length)||8).fill(null);hist=[];redo=[];
  $('bgc').value=bg;DEEP.nestEdit={name:s.n,idx:UP.syms.indexOf(s)};
  nestStatus('Editing symbol: '+(s.n||'Symbol')+' (scene paused). Save symbol to apply, or Exit symbol edit to cancel.');
  sync();flash('Editing symbol: '+(s.n||'Symbol')+' (Save symbol when done)');
}
async function saveNested(){
  if(window.__procBlock&&window.__procBlock())return;
  const s=symbolEditSelected()||(DEEP.nestEdit&&UP.syms[DEEP.nestEdit.idx]); if(!s||!NEST_BACK)return flash('No symbol edit open');
  if(busy)return; if(playing)stop();
  s.srcFrames=frames.map(clone);s.srcLM=cloneLMState(LM);s.frames=[];
  s.layerTimeline = JSON.parse(JSON.stringify((SC&&SC[si]&&SC[si].layerTimeline)||{}));
  for(let i=0;i<frames.length;i++){const c=mk();compose(frames[i],c.getContext('2d'),{tFloat:i});s.frames.push(c)}
  s.dur=s.frames.length;
  if(typeof symNorm==='function') symNorm(s);
  UP.syms.forEach(q=>q.sel=(q===s));
  const b=NEST_BACK;NEST_BACK=null;DEEP.nestEdit=null;
  LM=b.LM;frames=b.frames;cur={f:Math.min(b.cur.f,frames.length-1),l:Math.min(b.cur.l,LM.length-1)};bg=b.bg;CAM=b.cam;CAPS=b.caps;FLASHES=b.flashes||[];TK=b.tk||{};REF=b.ref;MS=b.ms||[null,null,null,null];
  if(SC&&SC[si]&&b.layerTimeline) SC[si].layerTimeline=b.layerTimeline;
  $('bgc').value=bg;hist=[];redo=[];
  nestStatus('Symbol edit: not editing.');
  commit();if(typeof syncUI==='function')syncUI();sync();render();flash('Symbol saved: '+(s.n||'Symbol')+' (instances updated)');
}
function exitNested(){
  if(window.__procBlock&&window.__procBlock())return;
  if(!NEST_BACK) return flash('No symbol edit open');
  if(busy)return; if(playing)stop();
  const b=NEST_BACK; NEST_BACK=null; DEEP.nestEdit=null;
  LM=b.LM;frames=b.frames;cur={f:Math.min(b.cur.f,frames.length-1),l:Math.min(b.cur.l,LM.length-1)};bg=b.bg;CAM=b.cam;CAPS=b.caps;FLASHES=b.flashes||[];TK=b.tk||{};REF=b.ref;MS=b.ms||[null,null,null,null];
  if(SC&&SC[si]&&b.layerTimeline) SC[si].layerTimeline=b.layerTimeline;
  $('bgc').value=bg;hist=[];redo=[];
  nestStatus('Symbol edit: not editing.');
  if(typeof syncUI==='function')syncUI();sync();render();flash('Symbol edit cancelled');
}
$('nestOpen').onclick=openNested;
$('nestSave').onclick=saveNested;
$('nestExit') && ($('nestExit').onclick=exitNested);
$('sockAnyBtn').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(!isRig(cur.l))return flash('Select a Rig layer');const sock=$('sockAny').value||'rHa';attachProp(sock)};
$('autoPick').onclick=autoPickup;
$('lightOn').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.checked=!!DEEP.light.on;return}DEEP.light.on=e.target.checked;save();render()};
$('lightX').oninput=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=String(Math.round(DEEP.light.x));return}DEEP.light.x=+e.target.value||0;save();render()};
$('lightY').oninput=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=String(Math.round(DEEP.light.y));return}DEEP.light.y=+e.target.value||0;save();render()};
$('velBlurOn').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.checked=!!(LM[cur.l]&&LM[cur.l].velblur);return}if(!LM[cur.l])return;LM[cur.l].velblur=e.target.checked;save();render()};
$('velBlurLimbs') && ($('velBlurLimbs').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.checked=!!(LM[cur.l]&&LM[cur.l].velblurLimbs);return}if(!LM[cur.l])return;LM[cur.l].velblurLimbs=e.target.checked;save();render();flash(LM[cur.l].velblurLimbs?'Velocity blur: limbs only':'Velocity blur: all rig segments')});
const VB_MASK_IDS={vbMaskLArm:'lArm',vbMaskRArm:'rArm',vbMaskLLeg:'lLeg',vbMaskRLeg:'rLeg',vbMaskTorso:'torso'};
for(const id of Object.keys(VB_MASK_IDS)){
  const el=$(id);if(!el)continue;
  el.onchange=e=>{
    if(!LM[cur.l])return;
    const key=VB_MASK_IDS[id],m=LM[cur.l];
    const curMask=(m.velblurMask&&typeof m.velblurMask==='object')?Object.assign({},m.velblurMask):{lArm:true,rArm:true,lLeg:true,rLeg:true,torso:true};
    curMask[key]=!!e.target.checked;m.velblurMask=curMask;
    if(window.__procBlock&&window.__procBlock()){e.target.checked=curMask[key]!==false;return}
    save();render();flash('Velocity blur mask: '+key+' '+(curMask[key]?'on':'off'));
  };
}
const SHATTER_PRESETS={
  glass:{gravity:0.18,bounce:0.55,spin:1,pieces:6,collide:true,texPattern:'veins',texStrength:0.35,texTint:'#cfefff'},
  wood:{gravity:0.28,bounce:0.25,spin:0.45,pieces:5,collide:true,texPattern:'grain',texStrength:0.42,texTint:'#8a5a2b'},
  stone:{gravity:0.42,bounce:0.30,spin:0.25,pieces:9,collide:true,texPattern:'speckle',texStrength:0.36,texTint:'#b8b8b8'}
};
window.__shatterPresets=SHATTER_PRESETS;
$('shatterMat') && ($('shatterMat').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=(DEEP.shatter&&DEEP.shatter.material)||'glass';return}const m=SHATTER_PRESETS[e.target.value]?e.target.value:'glass';DEEP.shatter=Object.assign({material:m},SHATTER_PRESETS[m]);save();sync();render();flash('Shatter material: '+m)});
$('shGrav') && ($('shGrav').oninput=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=String(DEEP.shatter&&DEEP.shatter.gravity);return}const v=+e.target.value;if(Number.isFinite(v))DEEP.shatter.gravity=Math.max(0,Math.min(1.5,v));save();render()});
$('shBounce') && ($('shBounce').oninput=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=String(DEEP.shatter&&DEEP.shatter.bounce);return}const v=+e.target.value;if(Number.isFinite(v))DEEP.shatter.bounce=Math.max(0,Math.min(.92,v));save();render()});
$('shSpin') && ($('shSpin').oninput=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=String(DEEP.shatter&&DEEP.shatter.spin);return}const v=+e.target.value;if(Number.isFinite(v))DEEP.shatter.spin=Math.max(0,Math.min(4,v));save();render()});
$('shPieces') && ($('shPieces').oninput=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=String(DEEP.shatter&&DEEP.shatter.pieces);return}const v=+e.target.value;if(Number.isFinite(v))DEEP.shatter.pieces=Math.max(3,Math.min(16,Math.round(v)));save();render()});
$('shCollide') && ($('shCollide').onchange=e=>{if(window.__procBlock&&window.__procBlock()){e.target.checked=DEEP.shatter.collide!==false;return}DEEP.shatter.collide=!!e.target.checked;save();render();flash(DEEP.shatter.collide?'Shard-shard collisions on':'Shard-shard collisions off')});
$('shTexPattern') && ($('shTexPattern').onchange=e=>{const v=['none','veins','grain','speckle'].indexOf(e.target.value)>=0?e.target.value:'veins';if(window.__procBlock&&window.__procBlock()){e.target.value=DEEP.shatter.texPattern||'veins';return}DEEP.shatter.texPattern=v;save();render();flash('Shatter texture: '+v)});
$('shTexStrength') && ($('shTexStrength').oninput=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=String(Math.round((DEEP.shatter.texStrength==null?.35:+DEEP.shatter.texStrength)*100));return}const v=+e.target.value;if(Number.isFinite(v))DEEP.shatter.texStrength=Math.max(0,Math.min(1,v/100));save();render()});
$('shTexTint') && ($('shTexTint').oninput=e=>{if(window.__procBlock&&window.__procBlock()){e.target.value=DEEP.shatter.texTint||'#cfefff';return}const v=String(e.target.value||'');if(/^#[0-9a-fA-F]{3,8}$/.test(v)){DEEP.shatter.texTint=v;save();render()}});
$('liveShatter').onclick=liveShatter;
$('liveClear').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;DEEP.live=[];sync();render();flash('Live shatter cleared')};

window.__upgradeDeepSceneData=deepSceneData;
window.__upgradeSceneEnter=d=>{DEEP.light={on:false,x:W/2,y:H/2,...(d.light||{})};DEEP.shatter={...shatterBase(),...(d.shatter||{})};DEEP.nestEdit=null;NEST_BACK=null; if(typeof nestStatus==='function') nestStatus('Symbol edit: not editing.');};
window.__upgradeDeepLoad=deepLoad;
window.__upgradeDeepReset=deepReset;
window.__upgradeDeepSync=deepSync;
window.__upgradeNestedSync=nestedSync;
window.__upgradeDeepLM=m=>({velblur:!!m.velblur,velblurLimbs:!!m.velblurLimbs,...(m.velblurMask&&typeof m.velblurMask==='object'?{velblurMask:Object.assign({},m.velblurMask)}:{})});
const _sceneDraw=window.__upgradeSceneDraw;
window.__upgradeSceneDraw=(c,fi)=>{ if(_sceneDraw)_sceneDraw(c,fi); drawNested(c,fi); };
window.__upgradeDeepDraw=drawLive;
window.__upgradeTargetPos=targetPos;
window.__upgradeImpact=impactEnergy;
window.__upgradeLightOffset=lightOffset;
window.__upgradeVelDir=velDir;
window.__deepState=()=>DEEP;
window.__deepNestedValue=nestedValue;
window.__deepImpact=impactEnergy;
window.__deepVelDir=velDir;
window.__deepLightOffset=lightOffset;
