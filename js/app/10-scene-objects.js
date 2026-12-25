/* Nested cycles, parent sockets, masking, shatter and compositing upgrades. */
function symLMData(list){return (list||[]).map(m=>({n:m.n,v:m.v,o:m.o,s:!!m.s,type:m.type||'raster',blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,sat:(m.sat==null?100:+m.sat),hue:(+m.hue||0),bri:(m.bri==null?100:+m.bri),con:(m.con==null?100:+m.con),depth:(m.depth==null?1:+m.depth),inv:!!m.inv,glow:m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',rig:m.rig||null,sc:m.sc?m.sc.toDataURL():'',strokes:Array.isArray(m.strokes)?JSON.parse(JSON.stringify(m.strokes)):undefined,...(window.__upgradeLM?window.__upgradeLM(m):{})}))}
async function symLMLoad(list){return Promise.all((list||[]).map(async m=>({n:m.n,v:m.v!==false,o:m.o==null?1:m.o,s:!!m.s,type:m.type||(m.rig?'rig':'raster'),blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,sat:(m.sat==null?100:+m.sat),hue:(+m.hue||0),bri:(m.bri==null?100:+m.bri),con:(m.con==null?100:+m.con),depth:(m.depth==null?1:+m.depth),inv:!!m.inv,glow:m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',rig:m.rig||null,sc:m.sc?await img(m.sc):null,strokes:Array.isArray(m.strokes)?JSON.parse(JSON.stringify(m.strokes)):undefined,...(window.__upgradeLMData?window.__upgradeLMData(m):{})})))}
function symsData(){return UP.syms.map(s=>{const {frames:f,srcFrames,sf,_canvas,srcLM,...rest}=symNorm({...s});return {...rest,frames:(f||[]).map(c=>c.toDataURL?c.toDataURL():c),srcFrames:(srcFrames||[]).map(fr=>({h:fr.h,c:(fr.c||[]).map(c=>c.toDataURL()),t:(fr.c||[]).map(c=>c._t||null),rig:fr.rig||{},v:fr.v||{}})),srcLM:srcLM?symLMData(srcLM):undefined}})}
function symNorm(s){
  if(!s||typeof s!=='object') return s;
  if(!s.id) s.id='sym_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
  if(!s.name && s.n) s.name=s.n;
  if(!s.n && s.name) s.n=s.name;
  if(!s.type) s.type = s.nested ? 'movieclip' : 'graphic';
  if(s.nested && s.type==='graphic') s.type='movieclip';
  if(s.ver==null) s.ver=1;
  return s;
}
async function symsLoad(list){
  UP.syms=[];for(const s of list||[]){
    const {frames:f,srcFrames,srcLM,...rest}=s;
    const sym=symNorm({...rest,frames:await Promise.all((f||[]).map(img))});
    if(srcFrames&&srcFrames.length){sym.srcFrames=await Promise.all(srcFrames.map(async fr=>{const c=await Promise.all((fr.c||[]).map(img));if(fr.t)c.forEach((q,i)=>{if(fr.t[i])q._t=fr.t[i]});return {h:fr.h||1,c,rig:fr.rig||{},v:fr.v||{}}}))}
    if(srcLM&&srcLM.length){sym.srcLM=await symLMLoad(srcLM)}
    UP.syms.push(sym);
  }
  syncUI();
}
function symAdd(){
  if(window.__procBlock&&window.__procBlock())return;if(pre()||busy)return;const arr=[], srcFrames=[];
  for(let i=LO();i<=HI();i++){const c=mk(),x=c.getContext('2d');compose(frames[i],x,{tFloat:i});arr.push(c); srcFrames.push(clone(frames[i]));}
  if(!arr.length)return flash('No frames in range');
  const sym=symNorm({id:'sym_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7),n:'Symbol '+(UP.syms.length+1),type:'graphic',frames:arr,srcFrames,srcLM:(typeof cloneLMState==='function'?cloneLMState(LM):undefined),x:W/2,y:H/2,z:1,a:0,off:0,rate:1,paused:false,op:1});
  UP.syms.push(sym);
  syncUI();save();flash('Library symbol captured: '+arr.length+' frames');
}
function symDraw(c,fi){
  UP.syms.forEach(s=>{
    if(s.nested||!s.frames||!s.frames.length)return;
    // if explicitly marked non-overlay, or any symbol-instance layer references this symbol, skip overlay draw
    if(s.overlay===false) return;
    if(s.id && typeof LM!=='undefined' && LM.some(m=>m && m.type==='symbol' && m.symId===s.id)) return;
    const len=s.frames.length,k=((s.paused?(s.at||0):Math.floor(fi*(s.rate||1)+(s.off||0)))%len+len)%len;
    c.save();c.globalAlpha=s.op==null?1:s.op;c.translate(Number.isFinite(+s.x)?+s.x:W/2,Number.isFinite(+s.y)?+s.y:H/2);c.rotate(((+s.a||0)*Math.PI)/180);c.scale(+s.z||1,+s.z||1);
    c.drawImage(s.frames[k],-W/2,-H/2,W,H);c.restore();
  });
}
function symCurrent(){const i=UP.syms.findIndex(s=>s.sel&&!s.nested); if(i>=0)return UP.syms[i]; const j=UP.syms.findIndex(s=>!s.nested); return j>=0?UP.syms[j]:UP.syms[0]}
function symFieldNum(id,def){const el=$(id);const raw=el?+el.value:NaN;return Number.isFinite(raw)?raw:def}
function symApply(){
  if(window.__procBlock&&window.__procBlock())return;
  if(LM[cur.l] && LM[cur.l].type==='symbol'){
    const m=LM[cur.l];
    const selSym=symCurrent();
    if(selSym && selSym.id) m.symId=selSym.id;
    m.symX=symFieldNum('symX',W/2); m.symY=symFieldNum('symY',H/2); m.symZ=Math.max(.05,symFieldNum('symZ',100)/100); m.symA=symFieldNum('symAng',0);
    m.symRate=Math.max(.05,symFieldNum('symRate',1)); m.symOff=symFieldNum('symOff',0); m.symOp=Math.max(0,Math.min(1,symFieldNum('symOpacity',100)/100));
    const sl=$('symLoop'); if(sl) m.symLoop=sl.value||'loop';
    const sb=$('symBlend'); if(sb) m.blend=sb.value||m.blend||'source-over';
    save(); render(); flash('Symbol instance updated'); return;
  }
  const s=symCurrent();if(!s)return flash('Add a cycle first');
  s.x=symFieldNum('symX',W/2);s.y=symFieldNum('symY',H/2);s.z=Math.max(.05,symFieldNum('symZ',100)/100);s.a=symFieldNum('symAng',0);
  s.rate=Math.max(.05,symFieldNum('symRate',1));s.off=symFieldNum('symOff',0);s.op=Math.max(0,Math.min(1,symFieldNum('symOpacity',100)/100));
  save();flash('Cycle transform updated');
}
$('symAdd').onclick=symAdd;
$('symUpdate') && ($('symUpdate').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;if(pre()||busy)return;
  const s=symCurrent(); if(!s) return flash('No symbol selected');
  const arr=[], srcFrames=[];
  for(let i=LO();i<=HI();i++){const c=mk(),x=c.getContext('2d');compose(frames[i],x,{tFloat:i});arr.push(c); srcFrames.push(clone(frames[i]));}
  if(!arr.length) return flash('No frames in range');
  s.frames=arr; s.srcFrames=srcFrames; s.srcLM=(typeof cloneLMState==='function'?cloneLMState(LM):s.srcLM); s.type=s.type||'graphic'; s.dur=arr.length;
  UP.syms.forEach(q=>q.sel=(q===s));
  syncUI(); render(); save(); flash('Symbol frames updated: '+arr.length+' frames');
});
$('symSel') && ($('symSel').onchange=()=>{
  if(window.__procBlock&&window.__procBlock()){syncUI();return;}
  const idx=+$('symSel').value; if(!UP.syms[idx]) return;
  UP.syms.forEach((q,i)=>q.sel=(i===idx));
  // if current layer is a symbol instance, optionally retarget it? no, keep explicit
  syncUI(); save();
});
$('symApply').onclick=symApply;
$('symPlay').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const s=symCurrent();if(!s)return;s.paused=!s.paused;s.at=Math.floor(cur.f*(s.rate||1)+(s.off||0))%s.frames.length;syncUI();render();flash(s.paused?'Cycle paused':'Cycle playing')};
$('symDup').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const s=symCurrent();if(!s)return;const copy={...s,id:'sym_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7),n:(s.n||'Symbol')+' copy',sel:false,frames:(s.frames||[]).map(c=>{const n=mk(); n.getContext('2d').drawImage(c,0,0); return n;})};UP.syms.push(copy);UP.syms.forEach(q=>q.sel=false);UP.syms[UP.syms.length-1].sel=true;syncUI();save();flash('Symbol duplicated')};
$('symDel').onclick=()=>{
  if(window.__nestEditing && window.__nestEditing()) return flash('Save or close symbol edit before deleting');
  if(window.__procBlock&&window.__procBlock()) return;
  const i=UP.syms.findIndex(s=>s.sel);
  if(i<0)return flash('No symbol selected');
  const s=UP.syms[i];
  const used = s && s.id ? LM.filter(m=>m && m.type==='symbol' && m.symId===s.id).length : 0;
  if(used>0){
    return flash('Cannot delete: symbol is used by '+used+' instance layer'+(used===1?'':'s')+'. Retarget or remove those instances first.');
  }
  const wasSel = !!s.sel;
  UP.syms.splice(i,1);
  if(wasSel && UP.syms.length){ UP.syms[Math.max(0,i-1)].sel=true; }
  syncUI();render();save();flash('Symbol removed');
};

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
  // d<0: layer idx was removed (references to it are cleared).
  // d>0: a layer was inserted at idx (references shift up with the moved layer).
  LM.forEach(m=>{
    const fix=k=>{
      const v=m[k];
      if(v==null) return;
      if(d>0){ if(v>=idx) m[k]=v+d; }
      else if(v===idx) m[k]=null; else if(v>idx) m[k]=v+d;
    };
    fix('parent');fix('mask');fix('group');
  });
}
function swapLayers(a,b){
  const fix=v=>v===a?b:v===b?a:v;
  LM.forEach(m=>{if(m.parent!=null)m.parent=fix(m.parent);if(m.mask!=null)m.mask=fix(m.mask); if(m.group!=null)m.group=fix(m.group)});
}
function fillLayerSelect(el,none){
  if(!el)return;const sig=frames.length+':'+LM.map(m=>m.n).join('|')+':'+none;
  if(el.dataset.sig===sig)return;el.dataset.sig=sig;
  el.innerHTML=(none?'<option value="">None</option>':'')+LM.map((m,i)=>`<option value="${i}">${i+1}. ${m.n}</option>`).join('');
}
function fillFolderSelect(el){
  if(!el) return;
  const sig=frames.length+':'+LM.map(m=>m.n+':'+(m.type||'')).join('|');
  if(el.dataset.sig===sig) return; el.dataset.sig=sig;
  el.innerHTML='<option value="">None</option>'+LM.map((m,i)=> (m && m.type==='folder') ? `<option value="${i}">${i+1}. ${m.n}</option>` : '').join('');
}
function syncUI(){
  fillLayerSelect($('parL'),false);fillLayerSelect($('maskL'),true); fillFolderSelect($('grpL'));
  const m=LM[cur.l];if(!m)return;
  const set=(id,v)=>{const el=$(id);if(el&&el.value!=null&&String(el.value)!==String(v))el.value=v};
  set('sockSel',m.socket||'hip');set('parL',m.parent==null?0:m.parent);set('maskL',m.mask==null?'':m.mask); set('grpL', m.group==null?'':m.group);
  set('vbAmt',m.vblur||0);set('vbAng',m.vangle||0);set('shAmt',m.shadow||0);set('shX',m.sx==null?6:m.sx);set('shY',m.sy==null?6:m.sy);
  // symbol library selector
  const sel=$('symSel');
  if(sel){
    const sig = UP.syms.map((s,i)=>(s.id||i)+':'+(s.n||'')).join('|');
    if(sel.dataset.sig!==sig){
      sel.dataset.sig=sig;
      sel.innerHTML = UP.syms.length ? UP.syms.map((s,i)=>`<option value="${i}">${i+1}. ${s.n||'Symbol'}</option>`).join('') : '<option value="">(no symbols)</option>';
    }
  }
  const curSymLayer = (LM[cur.l] && LM[cur.l].type==='symbol') ? LM[cur.l] : null;
  const s = curSymLayer ? (symFind(curSymLayer.symId) || symCurrent()) : symCurrent();
  if(sel && s){ const idx=UP.syms.indexOf(s); if(idx>=0 && String(sel.value)!==String(idx)) sel.value=String(idx); }
  if(curSymLayer){
    set('symX',Math.round(curSymLayer.symX==null?W/2:curSymLayer.symX));set('symY',Math.round(curSymLayer.symY==null?H/2:curSymLayer.symY));set('symZ',Math.round((curSymLayer.symZ==null?1:curSymLayer.symZ)*100));set('symAng',Math.round(curSymLayer.symA||0));set('symRate',curSymLayer.symRate==null?1:curSymLayer.symRate);set('symOff',curSymLayer.symOff==null?0:curSymLayer.symOff);set('symOpacity',Math.round((curSymLayer.symOp==null?1:curSymLayer.symOp)*100));
    set('symLoop', curSymLayer.symLoop||'loop');
    set('symBlend', curSymLayer.blend||'source-over');
  } else if(s){
    set('symX',Math.round(s.x==null?W/2:s.x));set('symY',Math.round(s.y==null?H/2:s.y));set('symZ',Math.round((s.z==null?1:s.z)*100));set('symAng',Math.round(s.a||0));set('symRate',s.rate==null?1:s.rate);set('symOff',s.off==null?0:s.off);set('symOpacity',Math.round((s.op==null?1:s.op)*100));
    set('symLoop', s.loop===false?'once':(s.loopMode||'loop'));
    set('symBlend','source-over');
  }
  if(s){ const sn=$('symName'); if(sn && document.activeElement!==sn) sn.value=s.n||''; }
  const siEl=$('symInfo'); if(siEl){
    if(!UP.syms.length){ siEl.textContent='Library: no symbols yet'; }
    else {
      const instCount = s && s.id ? LM.filter(m=>m && m.type==='symbol' && m.symId===s.id).length : 0;
      const editing = !!(window.__nestEditing && window.__nestEditing && window.__nestEditing());
      const editName = (window.__deepState && window.__deepState().nestEdit && window.__deepState().nestEdit.name) ? window.__deepState().nestEdit.name : null;
      siEl.textContent = 'Library: '+UP.syms.length+' symbol'+(UP.syms.length===1?'':'s')
        + (s?(' • selected: '+(s.n||'unnamed')+' ['+(s.frames?s.frames.length:0)+'f] '+instCount+' instance'+(instCount===1?'':'s')):'')
        + (curSymLayer?' • current layer is an instance':'')
        + (editing?(' • EDITING SOURCE: '+(editName||s&&s.n||'symbol')):'');
    }
  }
}
$('parBind').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  if(!LM[cur.l])return;const p=+$('parL').value||0;if(p===cur.l)return flash('Pick another parent layer');
  const sock=$('sockSel').value||'hip';const m=LM[cur.l];m.parent=p;m.socket=sock;m.anchor=socketPos(p,cur.f,sock);syncUI();sync();flash('Parent socket bound: '+LM[p].n+' '+sock);
};
$('parClear').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const m=LM[cur.l];if(!m)return;delete m.parent;delete m.socket;delete m.anchor;sync();flash('Parent cleared')};
window.__layerMasks = (m)=>{ if(!m) return []; if(Array.isArray(m.masks)) return m.masks.filter(x=>x!=null); return (m.mask!=null)?[m.mask]:[]; };
window.__setLayerMasks = (m, arr)=>{ const a=[...new Set((arr||[]).map(x=>+x).filter(x=>Number.isFinite(x)&&x>=0))]; if(a.length){ m.masks=a; m.mask=a[0]; } else { delete m.masks; delete m.mask; } };
window.__addLayerMask = (m, idx)=>{ if(!m) return; const a=window.__layerMasks(m); const n=+idx; if(!Number.isFinite(n)||n<0) return; if(!a.includes(n)) a.push(n); window.__setLayerMasks(m,a); };
window.__drawMaskForOverlay = (target, li, fr)=>{ try { return drawMask(target, li, fr, 0); } catch(_){ return false; } };
window.__renderMaskStackUI = ()=>{
  const host = document.getElementById('maskStack'); if(!host) return;
  const m = (typeof LM!=='undefined' && LM[cur.l]) ? LM[cur.l] : null;
  const masks = (m && window.__layerMasks) ? window.__layerMasks(m) : [];
  host.innerHTML='';
  if(!m || !masks.length) return;
  masks.forEach((mi, pos)=>{
    const row=document.createElement('div'); row.style.cssText='display:flex;gap:4px;align-items:center;font-size:11px;color:var(--mu)';
    const name = (LM[mi] ? ('L'+(mi+1)+' '+(LM[mi].n||'')) : ('L'+(mi+1)+' (missing)'));
    const label=document.createElement('span'); label.textContent=(pos+1)+'. '+name; label.style.flex='1'; label.style.overflow='hidden'; label.style.textOverflow='ellipsis'; label.style.whiteSpace='nowrap';
    const up=document.createElement('button'); up.type='button'; up.textContent='?'; up.title='Move mask up'; up.onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; const a=window.__layerMasks(m).slice(); if(pos<=0) return; [a[pos-1],a[pos]]=[a[pos],a[pos-1]]; window.__setLayerMasks(m,a); sync(); if(window.__renderMaskStackUI)window.__renderMaskStackUI(); buildLY(); render(); save(); };
    const dn=document.createElement('button'); dn.type='button'; dn.textContent='?'; dn.title='Move mask down'; dn.onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; const a=window.__layerMasks(m).slice(); if(pos>=a.length-1) return; [a[pos+1],a[pos]]=[a[pos],a[pos+1]]; window.__setLayerMasks(m,a); sync(); if(window.__renderMaskStackUI)window.__renderMaskStackUI(); buildLY(); render(); save(); };
    const rm=document.createElement('button'); rm.type='button'; rm.textContent='x'; rm.title='Remove this mask'; rm.onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; const a=window.__layerMasks(m).slice(); a.splice(pos,1); window.__setLayerMasks(m,a); sync(); if(window.__renderMaskStackUI)window.__renderMaskStackUI(); buildLY(); render(); save(); };
    row.append(label,up,dn,rm); host.appendChild(row);
  });
};
$('maskSet').onclick=()=>{if(window.__procBlock&&window.__procBlock())return; const m=LM[cur.l],v=$('maskL').value;if(!m||v==='')return flash('Pick a mask layer'); window.__addLayerMask(m,+v); const src=LM[+v]; if(src && src!==m) src.maskRole=true; sync();buildLY();render();save();flash('Mask added')};
$('maskClear').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const m=LM[cur.l];if(!m)return;window.__setLayerMasks(m,[]);sync();buildLY();render();save();flash('Live mask cleared')};
const _showMaskOverlay=$('showMaskOverlay'); if(_showMaskOverlay){ _showMaskOverlay.onchange=()=>{ try{ if(typeof render==='function') render(); }catch(_){} }; }
$('grpSet') && ($('grpSet').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const m=LM[cur.l],v=$('grpL').value; if(!m||v==='') return flash('Pick a folder layer'); const gi=+v; if(gi===cur.l || !LM[gi] || LM[gi].type!=='folder') return flash('Pick a valid folder layer'); if(m.type==='folder'){let a=LM[gi],_c=0;while(a&&a.type==='folder'&&a.group!=null&&_c++<8){if(a.group===cur.l)return flash('Cannot nest a folder inside itself');a=LM[a.group];}} m.group=gi; buildLY(); sync(); save(); flash('Layer moved into folder');});
$('grpClear') && ($('grpClear').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const m=LM[cur.l]; if(!m) return; delete m.group; buildLY(); sync(); save(); flash('Layer folder cleared');});
function layerFX(id,key,scale=1){const el=$(id);if(el)el.oninput=()=>{if(window.__procBlock&&window.__procBlock()){const m=LM[cur.l];if(m)el.value=String((m[key]||0)/scale);return;}const m=LM[cur.l];if(!m)return;el.value=String(el.value);m[key]=+el.value*scale;render();markAllThumbs();save()}}
layerFX('vbAmt','vblur');layerFX('vbAng','vangle');layerFX('shAmt','shadow');layerFX('shX','sx');layerFX('shY','sy');

function drawBase(target,m,i,fr,ox,oy){
  if(m.type==='symbol'){
    if(window.__upgradeDrawSymbolLayer) window.__upgradeDrawSymbolLayer(target,m,i,fr,ox,oy,(typeof window._renderFrame==='number'?window._renderFrame:undefined), null);
    return;
  }
  if(m.type==='rig'){
    const pose=(fr.rig&&fr.rig[i])||m.rig;if(pose){target.save();if(ox||oy)target.translate(ox,oy);drawRig(target,pose,{_li:i});drawRigProp(target,pose);target.restore()}
  }else{
    const q=m.s&&m.sc?m.sc:fr.c[i];if(q){target.save();if(q._t)target.transform(q._t[0],q._t[1],q._t[2],q._t[3],q._t[4]+ox,q._t[5]+oy);else target.drawImage(q,ox,oy);target.restore()}
  }
  if(window.__upgradeVecBase)window.__upgradeVecBase(target,m,fr,i,ox,oy);
}
function drawMask(target,li,fr,depth){
  depth = (+depth||0); if(depth>4) return false;
  const m=LM[li];if(!m||!m.v)return false;
  const [ox,oy]=window.__upgradeSceneParentOffset?window.__upgradeSceneParentOffset(li,fr,m):[0,0];
  const masks = (typeof window.__layerMasks==='function') ? window.__layerMasks(m) : ((m.mask!=null)?[m.mask]:[]);
  const nested = masks.filter(mi=>mi!=null && LM[mi] && mi!==li);
  const needsTmp = nested.length>0 || (m.o!=null && m.o<1) || (+m.blur||0)>0 || (m.sat!=null && m.sat!==100) || (+m.hue||0)!==0 || (m.bri!=null && m.bri!==100) || (m.con!=null && m.con!==100) || !!m.inv;
  const dst = needsTmp ? mk().getContext('2d') : target;
  let drew=false;
  if(m.type==='rig'){const pose=(fr.rig&&fr.rig[li])||m.rig;if(pose){dst.save();if(ox||oy)dst.translate(ox,oy);drawRig(dst,pose,{_li:li});drawRigProp(dst,pose);dst.restore();drew=true}}
  else {
    const q=m.s&&m.sc?m.sc:fr.c[li];if(q){dst.save();if(q._t)dst.transform(q._t[0],q._t[1],q._t[2],q._t[3],q._t[4]+ox,q._t[5]+oy);else{if(ox||oy)dst.translate(ox,oy);dst.drawImage(q,0,0)}dst.restore();drew=true;}
  }
  if(!drew) return false;
  if(nested.length){
    for(const mi of nested){ dst.save(); dst.globalCompositeOperation='destination-in'; drawMask(dst,mi,fr,depth+1); dst.restore(); }
  }
  if(needsTmp){
    target.save();
    target.globalAlpha = (m.o==null?1:+m.o);
    const blur=+m.blur||0, sat=(m.sat==null?100:+m.sat), hue=(+m.hue||0), bri=(m.bri==null?100:+m.bri), con=(m.con==null?100:+m.con), inv=m.inv?1:0;
    if(blur>0||sat!==100||hue!==0||bri!==100||con!==100||inv) target.filter=`blur(${blur}px) saturate(${sat}%) hue-rotate(${hue}deg) brightness(${bri}%) contrast(${con}%) invert(${inv})`;
    target.drawImage(dst.canvas,0,0);
    target.filter='none';
    target.restore();
  }
  return true;
}
function sceneDrawLayer(target,c,m,i,fr,ox,oy){
  const fi=window._renderFrame!=null&&frames[window._renderFrame]===fr?window._renderFrame:Math.max(0,frames.indexOf(fr));
  const vel=window.__upgradeVelDir?window.__upgradeVelDir(m,fi,fr):null;
  const vb=vel?vel.len:+m.vblur||0,sh=+m.shadow||0;
  const masks = (typeof window.__layerMasks==='function') ? window.__layerMasks(m) : ((m.mask!=null)?[m.mask]:[]);
  if(!masks.length&&!vb&&!sh)return false;
  const tmp=mk(),x=tmp.getContext('2d');drawBase(x,m,i,fr,ox,oy);
  if(masks.length){
    for(const mi of masks){ if(mi==null||!LM[mi]) continue; x.save(); x.globalCompositeOperation='destination-in'; drawMask(x,mi,fr); x.restore(); }
  }
  c.save();
  const lo=window.__upgradeLightOffset?window.__upgradeLightOffset(m,fr,fi):null,shx=lo?lo[0]:(+m.sx||6),shy=lo?lo[1]:(+m.sy||6);
  if(sh>0){c.globalAlpha=Math.min(1,(m.o==null?1:m.o)*sh);c.filter='blur('+Math.max(1,sh/2)+'px)';c.drawImage(tmp,shx,shy);c.filter='none'}
  if(vb>0){const a=(vel?vel.ang:(+m.vangle||0))*Math.PI/180,dx=Math.cos(a)*vb,dy=Math.sin(a)*vb,n=Math.max(2,Math.ceil(vb/2));
    for(let k=n;k>=1;k--){c.globalAlpha=Math.min(1,(m.o==null?1:m.o)*(.12+.5*(1-k/n)));c.drawImage(tmp,dx*k,dy*k)}}
  c.globalAlpha=m.o==null?1:m.o;c.drawImage(tmp,0,0);c.restore();return true;
}
function shatterUI(){
  if(window.__procBlock&&window.__procBlock())return;if(pre()||busy)return;const L=cur.l;if(isRig(L)||!LM[L])return flash('Select a raster layer for shatter');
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
window.__upgradeSceneData=()=>{const syms=symsData(); return {syms, symbols:syms}};
window.__upgradeSceneLoad=async d=>symsLoad(d && (d.symbols||d.syms));
window.__upgradeSceneReset=()=>{UP.syms=[];syncUI()};
$('symRename') && ($('symRename').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const s=symCurrent(); if(!s) return flash('No symbol selected'); const n=$('symName'); const v=(n&&n.value||'').trim(); if(!v) return flash('Enter a symbol name'); s.n=v; syncUI(); save(); flash('Symbol renamed: '+v);});
$('symPlace') && ($('symPlace').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return; const s=symCurrent(); if(!s) return flash('No symbol selected');
  if(!s.id) s.id='sym_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
  s.overlay = false; // instance layer will render it
  if(window.__timelineLayerRemap) window.__timelineLayerRemap(cur.l+1,1);
  LM.splice(cur.l+1,0,{n:(s.n||'Symbol')+' instance',v:1,o:1,type:'symbol',symId:s.id,symX:s.x==null?W/2:s.x,symY:s.y==null?H/2:s.y,symZ:s.z==null?1:s.z,symA:s.a||0,symRate:s.rate==null?1:s.rate,symOff:s.off==null?0:s.off,symOp:s.op==null?1:s.op,symLoop:'loop',blend:'source-over',blur:0,chroma:0,depth:1});
  frames.forEach(f=>{f.c.splice(cur.l+1,0,mk()); if(f.rig){const nr={};for(const k in f.rig){const ki=+k;nr[ki>=cur.l+1?ki+1:ki]=f.rig[k]}f.rig=nr}});
  cur.l++; hist=[]; sync(); flash('Symbol instance placed');
});
$('symConvertLayer') && ($('symConvertLayer').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;if(pre()||busy)return;
  const m=LM[cur.l]; if(!m) return;
  if(m.type==='folder') return flash('Cannot convert a folder layer');
  if(m.type==='symbol') return flash('Layer is already a symbol instance');
  const arr=[], srcFrames=[];
  for(let i=LO();i<=HI();i++){const c=mk(),x=c.getContext('2d'); compose(frames[i],x,{tFloat:i,layerOnly:cur.l}); arr.push(c); srcFrames.push(clone(frames[i]));}
  if(!arr.length) return flash('No frames in range');
  const sym=symNorm({id:'sym_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7),n:(m.n||'Symbol'),type:'graphic',frames:arr,srcFrames,srcLM:(typeof cloneLMState==='function'?cloneLMState(LM):undefined),x:W/2,y:H/2,z:1,a:0,off:0,rate:1,paused:false,op:1});
  sym.overlay=false;
  UP.syms.push(sym);
  // convert layer to symbol instance
  m.type='symbol'; m.symId=sym.id; m.symX=W/2; m.symY=H/2; m.symZ=1; m.symA=0; m.symRate=1; m.symOff=0; m.symOp=1; m.symLoop='loop';
  // clear raster content to avoid confusion (keep frames aligned)
  frames.forEach((f,fi)=>{ const cv=mk(); f.c[cur.l]=cv; });
  delete m.sc; m.s=false;
  UP.syms.forEach(q=>q.sel=false); sym.sel=true;
  syncUI(); render(); save(); flash('Layer converted to symbol instance');
});
$('symRetarget') && ($('symRetarget').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const m=LM[cur.l]; if(!m || m.type!=='symbol') return flash('Select a symbol-instance layer');
  const s=symCurrent(); if(!s || !s.id) return flash('Select a symbol in the library');
  s.overlay = false;
  m.symId=s.id;
  syncUI(); render(); save(); flash('Instance retargeted to: '+(s.n||'Symbol'));
});
$('symPickInst') && ($('symPickInst').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const m=LM[cur.l]; if(!m || m.type!=='symbol') return flash('Select a symbol-instance layer');
  const s=symFind(m.symId); if(!s) return flash('Instance symbol not found in library');
  UP.syms.forEach(q=>q.sel=(q===s));
  syncUI(); save(); flash('Selected symbol: '+(s.n||'Symbol'));
});
$('symFindInst') && ($('symFindInst').onclick=()=>{
  const s=symCurrent(); if(!s || !s.id) return flash('Select a symbol in the library');
  const matches = LM.map((m,i)=>({m,i})).filter(x=>x.m && x.m.type==='symbol' && x.m.symId===s.id);
  if(!matches.length) return flash('No instance layers use this symbol');
  const pos = matches.findIndex(x=>x.i>cur.l);
  const pick = (pos>=0 ? matches[pos] : matches[0]).i;
  cur.l = pick; sync(); flash('Instance layer '+(pick+1)+'/'+LM.length+' ('+matches.length+' total)');
});
function symFind(id){ if(!id) return null; return (UP.syms||[]).find(s=>s && s.id===id) || null; }
function drawSymbolLayer(target,m,i,fr,ox,oy,tFloat,_tMat){
  const s=symFind(m.symId); if(!s || !s.frames || !s.frames.length) return false;
  const fi = (typeof tFloat==='number'&&isFinite(tFloat)) ? tFloat : 0;
  const len=s.frames.length;
  const rate=(+m.symRate)||1;
  const off=+m.symOff||0;
  const mode=m.symLoop||'loop';
  let k;
  if(mode==='single'){ k=((Math.floor(off))%len+len)%len; }
  else if(mode==='once'){ const raw=Math.floor(fi*rate+off); k=Math.max(0, Math.min(len-1, raw)); }
  else { k=((Math.floor(fi*rate+off))%len+len)%len; }
  target.save();
  const tx=ox||0, ty=oy||0;
  const mat=_tMat || (fr && fr.c && fr.c[i] && fr.c[i]._t) || null;
  if(mat) target.transform(mat[0],mat[1],mat[2],mat[3],mat[4]+tx,mat[5]+ty);
  else target.translate(tx,ty);
  // symbol instance transform
  target.translate(+m.symX||W/2, +m.symY||H/2);
  target.rotate(((+m.symA||0)*Math.PI)/180);
  const z=+m.symZ||1; target.scale(z,z);
  target.globalAlpha *= (m.symOp==null?1:m.symOp);
  target.drawImage(s.frames[k], -W/2, -H/2, W, H);
  target.restore();
  return true;
}
window.__upgradeDrawSymbolLayer=drawSymbolLayer;
window.__upgradeSceneSync=syncUI;
window.__upgradeSceneLM=sceneLM;window.__upgradeSceneLMData=sceneLMData;
window.__upgradeSceneDraw=symDraw;window.__upgradeSceneDrawLayer=sceneDrawLayer;
window.__upgradeSceneParentOffset=parentOffset;
window.__upgradeLayersRemap=remapLayers;window.__upgradeLayersSwap=swapLayers;
