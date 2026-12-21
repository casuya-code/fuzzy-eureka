/* Nested cycles, parent sockets, masking, shatter and compositing upgrades. */
function symLMData(list){return (list||[]).map(m=>({n:m.n,v:m.v,o:m.o,s:!!m.s,type:m.type||'raster',blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,glow:m.glow||0,glowC:m.glowC||'#7df9ff',rig:m.rig||null,sc:m.sc?m.sc.toDataURL():'',strokes:Array.isArray(m.strokes)?JSON.parse(JSON.stringify(m.strokes)):undefined,...(window.__upgradeLM?window.__upgradeLM(m):{})}))}
async function symLMLoad(list){return Promise.all((list||[]).map(async m=>({n:m.n,v:m.v!==false,o:m.o==null?1:m.o,s:!!m.s,type:m.type||(m.rig?'rig':'raster'),blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,glow:m.glow||0,glowC:m.glowC||'#7df9ff',rig:m.rig||null,sc:m.sc?await img(m.sc):null,strokes:Array.isArray(m.strokes)?JSON.parse(JSON.stringify(m.strokes)):undefined,...(window.__upgradeLMData?window.__upgradeLMData(m):{})})))}
function symsData(){return UP.syms.map(s=>{const {frames:f,srcFrames,sf,_canvas,srcLM,...rest}=s;return {...rest,frames:f.map(c=>c.toDataURL?c.toDataURL():c),srcFrames:(srcFrames||[]).map(fr=>({h:fr.h,c:(fr.c||[]).map(c=>c.toDataURL()),t:(fr.c||[]).map(c=>c._t||null),rig:fr.rig||{},v:fr.v||{}})),srcLM:srcLM?symLMData(srcLM):undefined}})}
async function symsLoad(list){
  UP.syms=[];for(const s of list||[]){
    const {frames:f,srcFrames,srcLM,...rest}=s;
    const sym={...rest,frames:await Promise.all((f||[]).map(img))};
    if(srcFrames&&srcFrames.length){sym.srcFrames=await Promise.all(srcFrames.map(async fr=>{const c=await Promise.all((fr.c||[]).map(img));if(fr.t)c.forEach((q,i)=>{if(fr.t[i])q._t=fr.t[i]});return {h:fr.h||1,c,rig:fr.rig||{},v:fr.v||{}}}))}
    if(srcLM&&srcLM.length){sym.srcLM=await symLMLoad(srcLM)}
    UP.syms.push(sym);
  }
  syncUI();
}
function symAdd(){
  if(pre()||busy)return;const arr=[];
  for(let i=LO();i<=HI();i++){const c=mk(),x=c.getContext('2d');compose(frames[i],x,{tFloat:i});arr.push(c)}
  if(!arr.length)return flash('No frames in range');
  UP.syms.push({n:'Cycle '+(UP.syms.length+1),frames:arr,x:W/2,y:H/2,z:1,a:0,off:0,rate:1,paused:false,op:1});
  syncUI();flash('Cycle captured: '+arr.length+' frames, independent play/transform');
}
function symDraw(c,fi){
  UP.syms.forEach(s=>{
    if(s.nested||!s.frames||!s.frames.length)return;
    const len=s.frames.length,k=((s.paused?(s.at||0):Math.floor(fi*(s.rate||1)+(s.off||0)))%len+len)%len;
    c.save();c.globalAlpha=s.op==null?1:s.op;c.translate(+s.x||W/2,+s.y||H/2);c.rotate(((+s.a||0)*Math.PI)/180);c.scale(+s.z||1,+s.z||1);
    c.drawImage(s.frames[k],-W/2,-H/2,W,H);c.restore();
  });
}
function symCurrent(){const i=UP.syms.findIndex(s=>s.sel&&!s.nested); if(i>=0)return UP.syms[i]; const j=UP.syms.findIndex(s=>!s.nested); return j>=0?UP.syms[j]:UP.syms[0]}
function symApply(){
  const s=symCurrent();if(!s)return flash('Add a cycle first');
  s.x=+$('symX').value||W/2;s.y=+$('symY').value||H/2;s.z=Math.max(.05,+$('symZ').value/100||1);s.a=+$('symAng').value||0;
  s.rate=Math.max(.05,+$('symRate').value||1);s.off=+$('symOff').value||0;s.op=Math.max(0,Math.min(1,(+$('symOpacity').value||100)/100));
  save();flash('Cycle transform updated');
}
$('symAdd').onclick=symAdd;
$('symApply').onclick=symApply;
$('symPlay').onclick=()=>{const s=symCurrent();if(!s)return;s.paused=!s.paused;s.at=Math.floor(cur.f*(s.rate||1)+(s.off||0))%s.frames.length;syncUI();render();flash(s.paused?'Cycle paused':'Cycle playing')};
$('symDup').onclick=()=>{const s=symCurrent();if(!s)return;UP.syms.push({...s,n:s.n+' copy',sel:false});UP.syms.forEach(q=>q.sel=false);UP.syms[UP.syms.length-1].sel=true;syncUI();flash('Cycle duplicated')};
$('symDel').onclick=()=>{const i=UP.syms.findIndex(s=>s.sel);if(i<0)return;UP.syms.splice(i,1);syncUI();render();flash('Cycle removed')};

function socketPos(li,fi,socket,depth=0){
  if(li==null||!LM[li]||depth>4)return [0,0];
  const m=LM[li],base=socketPos(m.parent,fi,m.socket,depth+1);
  if(m.type==='rig'){
    const pose=rigPoseFor(fi,li)||m.rig,j=pose&&pose.j&&pose.j[socket||'hip'];
    if(j)return [base[0]+j.x,base[1]+j.y];
  }
  return [base[0]+W/2,base[1]+H/2];
}
function parentOffset(i,fr,m){
  if(m.parent==null||m.parent===i||!LM[m.parent]||!m.anchor)return [0,0];
  const fi=window._renderFrame!=null&&frames[window._renderFrame]===fr?window._renderFrame:frames.indexOf(fr);
  const p=socketPos(m.parent,Math.max(0,fi),m.socket);
  return [p[0]-m.anchor[0],p[1]-m.anchor[1]];
}
function sceneLM(m){
  return{parent:m.parent??null,socket:m.socket||'',mask:m.mask??null,anchor:m.anchor||null,vblur:+m.vblur||0,vangle:+m.vangle||0,sx:m.sx==null?6:+m.sx,sy:m.sy==null?6:+m.sy,shadow:+m.shadow||0};
}
function sceneLMData(m){
  return{parent:m.parent??null,socket:m.socket||'',mask:m.mask??null,anchor:m.anchor||null,vblur:+m.vblur||0,vangle:+m.vangle||0,sx:m.sx==null?6:+m.sx,sy:m.sy==null?6:+m.sy,shadow:+m.shadow||0};
}
function remapLayers(idx,d){
  LM.forEach(m=>{
    if(m.parent===idx)m.parent=null;else if(m.parent>idx)m.parent+=d;
    if(m.mask===idx)m.mask=null;else if(m.mask>idx)m.mask+=d;
  });
}
function swapLayers(a,b){
  const fix=v=>v===a?b:v===b?a:v;
  LM.forEach(m=>{if(m.parent!=null)m.parent=fix(m.parent);if(m.mask!=null)m.mask=fix(m.mask)});
}
function fillLayerSelect(el,none){
  if(!el)return;const sig=frames.length+':'+LM.map(m=>m.n).join('|')+':'+none;
  if(el.dataset.sig===sig)return;el.dataset.sig=sig;
  el.innerHTML=(none?'<option value="">None</option>':'')+LM.map((m,i)=>`<option value="${i}">${i+1}. ${m.n}</option>`).join('');
}
function syncUI(){
  fillLayerSelect($('parL'),false);fillLayerSelect($('maskL'),true);
  const m=LM[cur.l];if(!m)return;
  const set=(id,v)=>{const el=$(id);if(el&&el.value!=null&&String(el.value)!==String(v))el.value=v};
  set('sockSel',m.socket||'hip');set('parL',m.parent==null?0:m.parent);set('maskL',m.mask==null?'':m.mask);
  set('vbAmt',m.vblur||0);set('vbAng',m.vangle||0);set('shAmt',m.shadow||0);set('shX',m.sx==null?6:m.sx);set('shY',m.sy==null?6:m.sy);
  const s=symCurrent();if(s){set('symX',Math.round(s.x||W/2));set('symY',Math.round(s.y||H/2));set('symZ',Math.round((s.z||1)*100));set('symAng',Math.round(s.a||0));set('symRate',s.rate||1);set('symOff',s.off||0);set('symOpacity',Math.round((s.op==null?1:s.op)*100));}
}
$('parBind').onclick=()=>{
  if(!LM[cur.l])return;const p=+$('parL').value||0;if(p===cur.l)return flash('Pick another parent layer');
  const sock=$('sockSel').value||'hip';const m=LM[cur.l];m.parent=p;m.socket=sock;m.anchor=socketPos(p,cur.f,sock);syncUI();sync();flash('Parent socket bound: '+LM[p].n+' '+sock);
};
$('parClear').onclick=()=>{const m=LM[cur.l];if(!m)return;delete m.parent;delete m.socket;delete m.anchor;sync();flash('Parent cleared')};
$('maskSet').onclick=()=>{const m=LM[cur.l],v=$('maskL').value;if(!m||v==='')return flash('Pick a mask layer');m.mask=+v;sync();render();flash('Live mask bound')};
$('maskClear').onclick=()=>{const m=LM[cur.l];if(!m)return;delete m.mask;render();flash('Live mask cleared')};
function layerFX(id,key,scale=1){const el=$(id);if(el)el.oninput=()=>{const m=LM[cur.l];if(!m)return;m[key]=+el.value*scale;render();markAllThumbs();save()}}
layerFX('vbAmt','vblur');layerFX('vbAng','vangle');layerFX('shAmt','shadow');layerFX('shX','sx');layerFX('shY','sy');

function drawBase(target,m,i,fr,ox,oy){
  if(m.type==='rig'){
    const pose=(fr.rig&&fr.rig[i])||m.rig;if(pose){target.save();if(ox||oy)target.translate(ox,oy);drawRig(target,pose,{_li:i});drawRigProp(target,pose);target.restore()}
  }else{
    const q=m.s&&m.sc?m.sc:fr.c[i];if(q){target.save();if(q._t)target.transform(q._t[0],q._t[1],q._t[2],q._t[3],q._t[4]+ox,q._t[5]+oy);else target.drawImage(q,ox,oy);target.restore()}
  }
  if(window.__upgradeVecBase)window.__upgradeVecBase(target,m,fr,i,ox,oy);
}
function drawMask(target,li,fr){
  const m=LM[li];if(!m||!m.v)return false;
  const [ox,oy]=window.__upgradeSceneParentOffset?window.__upgradeSceneParentOffset(li,fr,m):[0,0];
  if(m.type==='rig'){const pose=(fr.rig&&fr.rig[li])||m.rig;if(pose){target.save();if(ox||oy)target.translate(ox,oy);drawRig(target,pose,{_li:li});drawRigProp(target,pose);target.restore();return true}return false}
  const q=m.s&&m.sc?m.sc:fr.c[li];if(!q)return false;target.save();if(q._t)target.transform(q._t[0],q._t[1],q._t[2],q._t[3],q._t[4]+ox,q._t[5]+oy);else{if(ox||oy)target.translate(ox,oy);target.drawImage(q,0,0)}target.restore();return true;
}
function sceneDrawLayer(target,c,m,i,fr,ox,oy){
  const fi=window._renderFrame!=null&&frames[window._renderFrame]===fr?window._renderFrame:Math.max(0,frames.indexOf(fr));
  const vel=window.__upgradeVelDir?window.__upgradeVelDir(m,fi,fr):null;
  const vb=vel?vel.len:+m.vblur||0,sh=+m.shadow||0;
  if(m.mask==null&&!vb&&!sh)return false;
  const tmp=mk(),x=tmp.getContext('2d');drawBase(x,m,i,fr,ox,oy);
  if(m.mask!=null&&LM[m.mask]){x.save();x.globalCompositeOperation='destination-in';drawMask(x,m.mask,fr);x.restore()}
  c.save();
  const lo=window.__upgradeLightOffset?window.__upgradeLightOffset(m,fr,fi):null,shx=lo?lo[0]:(+m.sx||6),shy=lo?lo[1]:(+m.sy||6);
  if(sh>0){c.globalAlpha=Math.min(1,(m.o==null?1:m.o)*sh);c.filter='blur('+Math.max(1,sh/2)+'px)';c.drawImage(tmp,shx,shy);c.filter='none'}
  if(vb>0){const a=(vel?vel.ang:(+m.vangle||0))*Math.PI/180,dx=Math.cos(a)*vb,dy=Math.sin(a)*vb,n=Math.max(2,Math.ceil(vb/2));
    for(let k=n;k>=1;k--){c.globalAlpha=Math.min(1,(m.o==null?1:m.o)*(.12+.5*(1-k/n)));c.drawImage(tmp,dx*k,dy*k)}}
  c.globalAlpha=m.o==null?1:m.o;c.drawImage(tmp,0,0);c.restore();return true;
}
function shatterUI(){
  if(pre()||busy)return;const L=cur.l;if(isRig(L)||!LM[L])return flash('Select a raster layer for shatter');
  const base=clone(frames[cur.f]),arr=[];
  for(let s=0;s<8;s++){
    const g=clone(base),x=g.c[L].getContext('2d');x.save();x.fillStyle=LM[L].glowC||'#9ad7ff';x.strokeStyle='#fff';x.lineWidth=1;
    for(let k=0;k<12;k++){
      const ang=k*Math.PI/6,sp=24+s*13+(k%3)*7;let px=W/2+Math.cos(ang)*sp+s*Math.cos(ang)*5,py=H/2+Math.sin(ang)*sp+s*s*1.4;
      if(px<0)px=-px;if(px>W)px=W-(px-W);if(py>H)py=H-(py-H)*.55;
      x.save();x.translate(px,py);x.rotate(ang+s*.28);x.globalAlpha=Math.max(.12,1-s*.11);
      x.beginPath();x.moveTo(-6,-4);x.lineTo(7,-5+k%2);x.lineTo(5,6);x.lineTo(-5,4);x.closePath();x.fill();x.stroke();x.restore();
    }
    x.restore();arr.push(g);
  }
  frames.splice(cur.f+1,0,...arr);hist=[];go(cur.f+1);flash('UI shatter with border bounce added (8 frames)');
}
$('shatter').onclick=shatterUI;
window.__upgradeSceneData=()=>({syms:symsData()});
window.__upgradeSceneLoad=async d=>symsLoad(d.syms);
window.__upgradeSceneReset=()=>{UP.syms=[];syncUI()};
window.__upgradeSceneSync=syncUI;
window.__upgradeSceneLM=sceneLM;window.__upgradeSceneLMData=sceneLMData;
window.__upgradeSceneDraw=symDraw;window.__upgradeSceneDrawLayer=sceneDrawLayer;
window.__upgradeSceneParentOffset=parentOffset;
window.__upgradeLayersRemap=remapLayers;window.__upgradeLayersSwap=swapLayers;
