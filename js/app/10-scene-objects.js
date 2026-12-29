/* Nested cycles, parent sockets, masking, shatter and compositing upgrades. */
function symLMData(list){return (list||[]).map(m=>({n:m.n,v:m.v,o:m.o,s:!!m.s,type:m.type||'raster',blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,sat:(m.sat==null?100:+m.sat),hue:(+m.hue||0),bri:(m.bri==null?100:+m.bri),con:(m.con==null?100:+m.con),depth:(m.depth==null?1:+m.depth),inv:!!m.inv,glow:m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',rig:m.rig||null,sc:m.sc?m.sc.toDataURL():'',strokes:Array.isArray(m.strokes)?JSON.parse(JSON.stringify(m.strokes)):undefined,...(m.symId?{symId:m.symId,symX:+m.symX||0,symY:+m.symY||0,symZ:+m.symZ||1,symA:+m.symA||0,symRate:+m.symRate||1,symOff:+m.symOff||0,symOp:(m.symOp==null?1:+m.symOp),symSY:(m.symSY==null?undefined:+m.symSY),symProp:(m.symProp!==false),symLoop:m.symLoop||'loop',symBlend:m.symBlend||m.blend||'source-over',symBtnState:m.symBtnState||'up'}:{}),...(window.__upgradeLM?window.__upgradeLM(m):{})}))}
async function symLMLoad(list){return Promise.all((list||[]).map(async m=>({n:m.n,v:m.v!==false,o:m.o==null?1:m.o,s:!!m.s,type:m.type||(m.rig?'rig':'raster'),blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,sat:(m.sat==null?100:+m.sat),hue:(+m.hue||0),bri:(m.bri==null?100:+m.bri),con:(m.con==null?100:+m.con),depth:(m.depth==null?1:+m.depth),inv:!!m.inv,glow:m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',rig:m.rig||null,sc:m.sc?await img(m.sc):null,strokes:Array.isArray(m.strokes)?JSON.parse(JSON.stringify(m.strokes)):undefined,...(m.symId?{symId:m.symId,symX:+m.symX||0,symY:+m.symY||0,symZ:+m.symZ||1,symA:+m.symA||0,symRate:+m.symRate||1,symOff:+m.symOff||0,symOp:(m.symOp==null?1:+m.symOp),symSY:(m.symSY==null?undefined:+m.symSY),symProp:(m.symProp!==false),symLoop:m.symLoop||'loop',symBlend:m.symBlend||m.blend||'source-over',symBtnState:m.symBtnState||'up'}:{}),...(window.__upgradeLMData?window.__upgradeLMData(m):{})})))}
function symsData(){return UP.syms.map(s=>{const {frames:f,srcFrames,sf,_canvas,srcLM,...rest}=symNorm({...s});return {...rest,frames:(f||[]).map(c=>c.toDataURL?c.toDataURL():c),srcFrames:(srcFrames||[]).map(fr=>({h:fr.h,c:(fr.c||[]).map(c=>c.toDataURL()),t:(fr.c||[]).map(c=>c._t||null),rig:fr.rig||{},v:fr.v||{}})),srcLM:srcLM?symLMData(srcLM):undefined}})}
function symNorm(s){
  if(!s||typeof s!=='object') return s;
  if(!s.id) s.id='sym_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
  if(!s.name && s.n) s.name=s.n;
  if(!s.n && s.name) s.n=s.name;
  if(!s.type) s.type = s.nested ? 'movieclip' : 'graphic';
  if(s.nested && s.type==='graphic') s.type='movieclip';
  if(!['graphic','movieclip','button'].includes(String(s.type))) s.type='graphic';
  if(s.ver==null) s.ver=1;
  if(!Array.isArray(s.buttonStates)) s.buttonStates = ['up','over','down','hit'];
  if(typeof s.folder !== 'string') s.folder = s.folder==null ? '' : String(s.folder);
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
  const sym=symNorm({id:'sym_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7),n:'Symbol '+(UP.syms.length+1),type:'graphic',frames:arr,srcFrames,srcLM:(typeof cloneLMState==='function'?cloneLMState(LM):undefined),layerTimeline:(SC&&SC[si]&&SC[si].layerTimeline)?JSON.parse(JSON.stringify(SC[si].layerTimeline)):{},x:W/2,y:H/2,z:1,a:0,off:0,rate:1,paused:false,op:1});
  UP.syms.push(sym);
  syncUI();save();flash('Library symbol captured: '+arr.length+' frames');
}
function symDraw(c,fi){
  UP.syms.forEach(s=>{
    const hasSrc = Array.isArray(s.srcFrames) && s.srcFrames.length && Array.isArray(s.srcLM) && s.srcLM.length;
    const hasRaster = Array.isArray(s.frames) && s.frames.length;
    if(s.nested||(!hasSrc && !hasRaster))return;
    // if explicitly marked non-overlay, or any symbol-instance layer references this symbol, skip overlay draw
    if(s.overlay===false) return;
    if(s.id && typeof LM!=='undefined' && LM.some(m=>m && m.type==='symbol' && m.symId===s.id)) return;
    const len=(s.frames&&s.frames.length)||(s.srcFrames&&s.srcFrames.length)||0;
    if(!len) return;
    let k;
    if(String(s.type||'graphic')==='button'){
      k = 0; // preview shows Up/idle state
    } else {
      k=((s.paused?(s.at||0):Math.floor(fi*(s.rate||1)+(s.off||0)))%len+len)%len;
    }
    let frame = hasSrc ? symRenderSourceFrame(s, k, k) : null;
    if(!frame && hasRaster) frame = s.frames[((k%s.frames.length)+s.frames.length)%s.frames.length] || s.frames[0];
    if(!frame) return;
    c.save();c.globalAlpha=s.op==null?1:s.op;c.translate(Number.isFinite(+s.x)?+s.x:W/2,Number.isFinite(+s.y)?+s.y:H/2);c.rotate(((+s.a||0)*Math.PI)/180);c.scale(+s.z||1,+s.z||1);
    c.drawImage(frame,-W/2,-H/2,W,H);c.restore();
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
    const lockP=!($('symProp')&&!$('symProp').checked); const zx=Math.max(.05,symFieldNum('symZ',100)/100); const zy=lockP?zx:Math.max(.05,symFieldNum('symSY',zx*100)/100);
    m.symX=symFieldNum('symX',W/2); m.symY=symFieldNum('symY',H/2); m.symZ=zx; m.symSY=zy; m.symProp=lockP; m.symA=symFieldNum('symAng',0);
    m.symRate=Math.max(.05,symFieldNum('symRate',1)); m.symOff=symFieldNum('symOff',0); m.symOp=Math.max(0,Math.min(1,symFieldNum('symOpacity',100)/100));
    const sl=$('symLoop'); if(sl) m.symLoop=sl.value||'loop';
    const sb=$('symBlend'); if(sb) m.blend=sb.value||m.blend||'source-over';
    const bs=$('symBtnState'); if(bs) m.symBtnState=String(bs.value||m.symBtnState||'up').toLowerCase();
    save(); render(); flash('Symbol instance updated'); return;
  }
  const s=symCurrent();if(!s)return flash('Add a cycle first');
  const lockL=!($('symProp')&&!$('symProp').checked); const szx=Math.max(.05,symFieldNum('symZ',100)/100); const szy=lockL?szx:Math.max(.05,symFieldNum('symSY',szx*100)/100);
  s.x=symFieldNum('symX',W/2);s.y=symFieldNum('symY',H/2);s.z=szx;s.sy=szy;s.prop=lockL;s.a=symFieldNum('symAng',0);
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
  s.frames=arr; s.srcFrames=srcFrames; s.srcLM=(typeof cloneLMState==='function'?cloneLMState(LM):s.srcLM); s.layerTimeline=(SC&&SC[si]&&SC[si].layerTimeline)?JSON.parse(JSON.stringify(SC[si].layerTimeline)):(s.layerTimeline||{}); s.type=s.type||'graphic'; s.dur=arr.length;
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
$('symType') && ($('symType').onchange=()=>{
  if(window.__procBlock&&window.__procBlock()){syncUI();return;}
  const s=symCurrent(); if(!s) return;
  const v=String(($('symType').value||'graphic')).toLowerCase();
  s.type=(v==='movieclip'||v==='button'||v==='graphic')?v:'graphic';
  if(s.type==='movieclip') s.nested=!!s.nested; // preserve nested flag but type is authoritative
  if(typeof symNorm==='function') symNorm(s);
  UP.syms.forEach(q=>q.sel=(q===s));
  syncUI(); render(); save();
  flash('Symbol type: '+(s.type==='movieclip'?'Movie Clip':(s.type==='button'?'Button':'Graphic')));
});
$('symBtnState') && ($('symBtnState').onchange=()=>{
  if(window.__procBlock&&window.__procBlock()){syncUI();return;}
  const m=LM[cur.l];
  if(!(m&&m.type==='symbol')){ syncUI(); return; }
  m.symBtnState=String(($('symBtnState').value||'up')).toLowerCase();
  syncUI(); render(); save();
  flash('Button state: '+m.symBtnState);
});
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
  if((m.type==='rig'||m.type==='bone')){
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
    set('symX',Math.round(curSymLayer.symX==null?W/2:curSymLayer.symX));set('symY',Math.round(curSymLayer.symY==null?H/2:curSymLayer.symY));set('symZ',Math.round((curSymLayer.symZ==null?1:curSymLayer.symZ)*100));set('symSY',Math.round((curSymLayer.symSY==null?(curSymLayer.symZ==null?1:curSymLayer.symZ):curSymLayer.symSY)*100));set('symProp',curSymLayer.symProp!==false);set('symAng',Math.round(curSymLayer.symA||0));set('symRate',curSymLayer.symRate==null?1:curSymLayer.symRate);set('symOff',curSymLayer.symOff==null?0:curSymLayer.symOff);set('symOpacity',Math.round((curSymLayer.symOp==null?1:curSymLayer.symOp)*100));
    set('symLoop', curSymLayer.symLoop||'loop');
    set('symBlend', curSymLayer.blend||'source-over');
    set('symBtnState', curSymLayer.symBtnState||'up');
  } else if(s){
    set('symX',Math.round(s.x==null?W/2:s.x));set('symY',Math.round(s.y==null?H/2:s.y));set('symZ',Math.round((s.z==null?1:s.z)*100));set('symSY',Math.round((s.sy==null?(s.z==null?1:s.z):s.sy)*100));set('symProp',s.prop!==false);set('symAng',Math.round(s.a||0));set('symRate',s.rate==null?1:s.rate);set('symOff',s.off==null?0:s.off);set('symOpacity',Math.round((s.op==null?1:s.op)*100));
    set('symLoop', s.loop===false?'once':(s.loopMode||'loop'));
    set('symBlend','source-over');
    set('symBtnState', 'up');
  }
  if(s){ const sn=$('symName'); if(sn && document.activeElement!==sn) sn.value=s.n||''; }
  const sfEl=$('symFolder'); if(sfEl){ const fv=(s&&typeof s.folder==='string')?s.folder:''; if(sfEl && document.activeElement!==sfEl) sfEl.value=fv; sfEl.disabled=!s; }
  const stEl=$('symType'); if(stEl){ const tv=(s&&s.type)||'graphic'; if(stEl.value!==tv) stEl.value=tv; stEl.disabled=!s; }
  const sbEl=$('symBtnState'); if(sbEl){ const bv=curSymLayer ? (curSymLayer.symBtnState||'up') : 'up'; if(sbEl.value!==bv) sbEl.value=bv; sbEl.disabled=!(curSymLayer && s && s.type==='button'); }
  const siEl=$('symInfo'); if(siEl){
    if(!UP.syms.length){ siEl.textContent='Library: no symbols yet'; }
    else {
      const usage = s ? symUsage(s) : {total:0,scenes:[]};
      const editing = !!(window.__nestEditing && window.__nestEditing && window.__nestEditing());
      const editName = (window.__deepState && window.__deepState().nestEdit && window.__deepState().nestEdit.name) ? window.__deepState().nestEdit.name : null;
      const typeLabel = s ? (s.type==='movieclip' ? 'Movie Clip' : (s.type==='button' ? 'Button' : 'Graphic')) : '';
      const folderLabel = (s && s.folder && s.folder.trim()) ? s.folder.trim() : '(root)';
      siEl.textContent = 'Library: '+UP.syms.length+' symbol'+(UP.syms.length===1?'':'s')
        + (s?(' • selected: '+(s.n||'unnamed')+' ['+typeLabel+', '+(s.frames&&s.frames.length?s.frames.length:(s.srcFrames&&s.srcFrames.length?s.srcFrames.length:0))+'f] folder: '+folderLabel+' • '+symUsageLabel(s)):'')
        + (curSymLayer?' • current layer is an instance'+((s&&s.type==='button')?(' • state: '+(curSymLayer.symBtnState||'up')):''):'')
        + (editing?(' • EDITING SOURCE: '+(editName||s&&s.n||'symbol')):'');
    }
  }
  symRenderList();
  if(window.__renderFilterStackUI) window.__renderFilterStackUI();
  if(window.__sync3dUI) window.__sync3dUI();
}
$('parBind').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  if(!LM[cur.l])return;const p=+$('parL').value||0;if(p===cur.l)return flash('Pick another parent layer');
  const sock=$('sockSel').value||'hip';const m=LM[cur.l];m.parent=p;m.socket=sock;m.anchor=socketPos(p,cur.f,sock);syncUI();sync();flash('Parent socket bound: '+LM[p].n+' '+sock);
};
$('parClear').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const m=LM[cur.l];if(!m)return;delete m.parent;delete m.socket;delete m.anchor;sync();flash('Parent cleared')};
window.__layerMasks = (m)=>{ if(!m) return []; const src = Array.isArray(m.masks) ? m.masks : ((m.mask!=null)?[m.mask]:[]); return src.map(x=>+x).filter(x=>Number.isFinite(x)&&x>=0); };
window.__setLayerMasks = (m, arr)=>{ if(!m) return; const selfIdx = (typeof LM!=='undefined') ? LM.indexOf(m) : -1; const a=[...new Set((arr||[]).map(x=>+x).filter(x=>Number.isFinite(x)&&x>=0 && x!==selfIdx && (typeof LM==='undefined' || !!LM[x])))]; if(a.length){ m.masks=a; m.mask=a[0]; } else { delete m.masks; delete m.mask; } };
window.__addLayerMask = (m, idx)=>{ if(!m) return; const a=window.__layerMasks(m); const n=+idx; if(!Number.isFinite(n)||n<0) return; if(typeof LM!=='undefined' && LM.indexOf(m)===n) return; if(!a.includes(n)) a.push(n); window.__setLayerMasks(m,a); };
window.__maskMode = (m)=>{ const v = String((m&&m.maskMode)||'alpha').toLowerCase(); return (v==='luma'||v==='alpha-inv'||v==='luma-inv')?v:'alpha'; };
window.__setMaskMode = (m, mode)=>{ if(!m) return; const v=String(mode||'alpha').toLowerCase(); if(v==='alpha') delete m.maskMode; else m.maskMode=v; };
window.__normalizeMaskLayer = (m, idx)=>{
  if(!m) return;
  const a=window.__layerMasks(m).filter(mi=> mi!==idx && (typeof LM==='undefined' || (LM[mi] && LM[mi]!==m)));
  if(a.length){ m.masks=a; m.mask=a[0]; } else { delete m.masks; delete m.mask; }
  if(m.maskMode!=null) window.__setMaskMode(m, m.maskMode);
  if(m.maskRole){ if(!m.type || m.type==='raster') m.type='mask'; }
  if(m.type==='mask' && m.maskRole!==true) m.maskRole=true;
};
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
const _maskModeEl=$('maskMode'); if(_maskModeEl){ _maskModeEl.onchange=()=>{ if(window.__procBlock&&window.__procBlock()){ if(LM[cur.l]) _maskModeEl.value=(window.__maskMode?window.__maskMode(LM[cur.l]):'alpha'); return; } const m=LM[cur.l]; if(!m) return; if(window.__setMaskMode) window.__setMaskMode(m, _maskModeEl.value); sync();buildLY();render();save(); flash('Mask mode: '+_maskModeEl.value); }; }
const _showMaskOverlay=$('showMaskOverlay'); if(_showMaskOverlay){ _showMaskOverlay.onchange=()=>{ try{ if(typeof render==='function') render(); }catch(_){} }; }
$('grpSet') && ($('grpSet').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const m=LM[cur.l],v=$('grpL').value; if(!m||v==='') return flash('Pick a folder layer'); const gi=+v; if(gi===cur.l || !LM[gi] || LM[gi].type!=='folder') return flash('Pick a valid folder layer'); if(m.type==='folder'){let a=LM[gi],_c=0;while(a&&a.type==='folder'&&a.group!=null&&_c++<8){if(a.group===cur.l)return flash('Cannot nest a folder inside itself');a=LM[a.group];}} m.group=gi; buildLY(); sync(); save(); flash('Layer moved into folder');});
$('grpClear') && ($('grpClear').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const m=LM[cur.l]; if(!m) return; delete m.group; buildLY(); sync(); save(); flash('Layer folder cleared');});
function layerFX(id,key,scale=1){const el=$(id);if(el)el.oninput=()=>{if(window.__procBlock&&window.__procBlock()){const m=LM[cur.l];if(m)el.value=String((m[key]||0)/scale);return;}const m=LM[cur.l];if(!m)return;el.value=String(el.value);m[key]=+el.value*scale;if((key==='shadow'||key==='sx'||key==='sy')&&window.__fxStackSyncLegacy)window.__fxStackSyncLegacy(m,'shadow');render();markAllThumbs();save()}}
layerFX('vbAmt','vblur');layerFX('vbAng','vangle');layerFX('shAmt','shadow');layerFX('shX','sx');layerFX('shY','sy');

function drawBase(target,m,i,fr,ox,oy){
  if(m.type==='symbol'){
    if(window.__upgradeDrawSymbolLayer) window.__upgradeDrawSymbolLayer(target,m,i,fr,ox,oy,(typeof window._renderFrame==='number'?window._renderFrame:undefined), null);
    return;
  }
  if((m.type==='rig'||m.type==='bone')){
    const pose=(fr.rig&&fr.rig[i])||m.rig;if(pose){target.save();if(ox||oy)target.translate(ox,oy);drawRig(target,pose,{_li:i});drawRigProp(target,pose);target.restore()}
  }else{
    const q=m.s&&m.sc?m.sc:fr.c[i];if(q){target.save();if(q._t)target.transform(q._t[0],q._t[1],q._t[2],q._t[3],q._t[4]+ox,q._t[5]+oy);else target.drawImage(q,ox,oy);target.restore()}
  }
  if(window.__upgradeVecBase)window.__upgradeVecBase(target,m,fr,i,ox,oy);
}
function __maskModeForTarget(targetM, maskM){
  return (typeof window.__maskMode==='function') ? window.__maskMode(targetM||maskM) : 'alpha';
}
function __applyMaskModeToCanvas(maskCtx, mode){
  const v=String(mode||'alpha').toLowerCase();
  const inv = v.endsWith('-inv');
  const luma = v.startsWith('luma');
  if(!inv && !luma) return;
  try{
    const w=maskCtx.canvas.width,h=maskCtx.canvas.height;
    const img=maskCtx.getImageData(0,0,w,h); const d=img.data;
    for(let i=0;i<d.length;i+=4){
      let a=d[i+3];
      if(luma){ a = Math.round((d[i]*0.2126 + d[i+1]*0.7152 + d[i+2]*0.0722) * (a/255)); }
      if(inv) a = 255-a;
      d[i]=255; d[i+1]=255; d[i+2]=255; d[i+3]=Math.max(0,Math.min(255,a));
    }
    maskCtx.putImageData(img,0,0);
  }catch(_){ }
}
window.__applyMaskModeToCanvas=__applyMaskModeToCanvas;
function drawMask(target,li,fr,depth,seen){
  depth = (+depth||0); if(depth>8) return false;
  seen = seen || new Set();
  if(seen.has(li)) return false;
  seen.add(li);
  const m=LM[li];if(!m||!m.v)return false;
  const [ox,oy]=window.__upgradeSceneParentOffset?window.__upgradeSceneParentOffset(li,fr,m):[0,0];
  const masks = (typeof window.__layerMasks==='function') ? window.__layerMasks(m) : ((m.mask!=null)?[m.mask]:[]);
  const nested = masks.filter(mi=>mi!=null && LM[mi] && mi!==li && !seen.has(mi));

  const needsTmp = nested.length>0 || (m.o!=null && m.o<1) || (+m.blur||0)>0 || (m.sat!=null && m.sat!==100) || (+m.hue||0)!==0 || (m.bri!=null && m.bri!==100) || (m.con!=null && m.con!==100) || !!m.inv;
  const dst = needsTmp ? mk().getContext('2d') : target;
  let drew=false;
  if((m.type==='rig'||m.type==='bone')){const pose=(fr.rig&&fr.rig[li])||m.rig;if(pose){dst.save();if(ox||oy)dst.translate(ox,oy);drawRig(dst,pose,{_li:li});drawRigProp(dst,pose);dst.restore();drew=true}}
  else {
    const q=m.s&&m.sc?m.sc:fr.c[li];if(q){dst.save();if(q._t)dst.transform(q._t[0],q._t[1],q._t[2],q._t[3],q._t[4]+ox,q._t[5]+oy);else{if(ox||oy)dst.translate(ox,oy);dst.drawImage(q,0,0)}dst.restore();drew=true;}
    if(window.__upgradeVecBase){ try{ window.__upgradeVecBase(dst,m,fr,li,ox,oy); drew=true; }catch(_){} }
    if(m.type==='symbol' && window.__upgradeDrawSymbolLayer){ try{ window.__upgradeDrawSymbolLayer(dst,m,li,fr,ox,oy,(typeof window._renderFrame==='number'?window._renderFrame:undefined), null); drew=true; }catch(_){} }
  }
  if(!drew && window.__upgradeVecBase){ try{ window.__upgradeVecBase(dst,m,fr,li,ox,oy); drew=true; }catch(_){} }
  if(!drew) return false;
  if(nested.length){
    const mode = __maskModeForTarget(m,m);
    for(const mi of nested){
      const srcCanvas = mk(); const sx=srcCanvas.getContext('2d');
      drawMask(sx,mi,fr,depth+1,new Set(seen));
      __applyMaskModeToCanvas(sx, mode);
      dst.save(); dst.globalCompositeOperation='destination-in'; dst.drawImage(srcCanvas,0,0); dst.restore();
    }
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
  if(window.__filterStackRaw) return false;
  const fi=window._renderFrame!=null&&frames[window._renderFrame]===fr?window._renderFrame:Math.max(0,frames.indexOf(fr));
  const vel=window.__upgradeVelDir?window.__upgradeVelDir(m,fi,fr):null;
  const vb=vel?vel.len:+m.vblur||0,sh=+m.shadow||0;
  const masks = (typeof window.__layerMasks==='function') ? window.__layerMasks(m) : ((m.mask!=null)?[m.mask]:[]);
  if(!masks.length&&!vb&&!sh)return false;
  const tmp=mk(),x=tmp.getContext('2d');drawBase(x,m,i,fr,ox,oy);
  if(masks.length){
    const mode = __maskModeForTarget(m,m);
    for(const mi of masks){ if(mi==null||!LM[mi] || mi===i) continue; const srcCanvas=mk(); const sx=srcCanvas.getContext('2d'); drawMask(sx,mi,fr,0,new Set([i])); __applyMaskModeToCanvas(sx,mode); x.save(); x.globalCompositeOperation='destination-in'; x.drawImage(srcCanvas,0,0); x.restore(); }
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
  const pieces=[]; const N=12;
  for(let k=0;k<N;k++){
    const ang=(k/N)*Math.PI*2 + (k%2?0.18:-0.12);
    const sp=18+(k%4)*6;
    pieces.push({x:W/2+Math.cos(ang)*18,y:H/2+Math.sin(ang)*14,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp-12-(k%3)*4,rot:ang,vr:(k%2?1:-1)*(0.18+(k%5)*0.03),size:5+(k%3)});
  }
  const dt=1, g=1.35, floorY=H-18, bounce=0.42;
  for(let s=0;s<8;s++){
    const fr2=clone(base),x=fr2.c[L].getContext('2d');x.save();x.fillStyle=LM[L].glowC||'#9ad7ff';x.strokeStyle='#fff';x.lineWidth=1;
    for(let k=0;k<pieces.length;k++){
      const p=pieces[k];
      p.vy += g*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.rot += p.vr*dt;
      if(p.x<8){p.x=8;p.vx=Math.abs(p.vx)*0.8;}
      if(p.x>W-8){p.x=W-8;p.vx=-Math.abs(p.vx)*0.8;}
      if(p.y>floorY){p.y=floorY; p.vy=-Math.abs(p.vy)*bounce; p.vx*=0.82; p.vr*=0.8; if(Math.abs(p.vy)<1.2) p.vy=0;}
      x.save();x.translate(p.x,p.y);x.rotate(p.rot);x.globalAlpha=Math.max(.12,1-s*.10);
      x.beginPath();x.moveTo(-p.size,-p.size*0.6);x.lineTo(p.size*0.9,-p.size*0.7+(k%2));x.lineTo(p.size*0.7,p.size*0.8);x.lineTo(-p.size*0.8,p.size*0.6);x.closePath();x.fill();x.stroke();x.restore();
    }
    x.restore();arr.push(fr2);
  }
  frames.splice(cur.f+1,0,...arr);hist=[];go(cur.f+1);flash('UI shatter added (8 frames, simple physics bounce)');
}
$('shatter').onclick=shatterUI;
window.__upgradeSceneData=()=>{const syms=symsData(); return {syms, symbols:syms}};
window.__upgradeSceneLoad=async d=>symsLoad(d && (d.symbols||d.syms));
window.__upgradeSceneReset=()=>{UP.syms=[];syncUI()};
$('symRename') && ($('symRename').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const s=symCurrent(); if(!s) return flash('No symbol selected'); const n=$('symName'); const v=(n&&n.value||'').trim(); if(!v) return flash('Enter a symbol name'); s.n=v; s.name=v; syncUI(); save(); flash('Symbol renamed: '+v);});
$('symSetFolder') && ($('symSetFolder').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const s=symCurrent(); if(!s) return flash('No symbol selected');
  const el=$('symFolder'); s.folder=((el&&el.value)||'').trim();
  if(typeof symNorm==='function') symNorm(s);
  syncUI(); save(); flash(s.folder?('Symbol folder: '+s.folder):'Symbol moved to root');
});
$('symMoveUp') && ($('symMoveUp').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const i=UP.syms.findIndex(s=>s.sel); if(i<=0) return;
  const [it]=UP.syms.splice(i,1); UP.syms.splice(i-1,0,it);
  syncUI(); save(); flash('Symbol moved up');
});
$('symMoveDown') && ($('symMoveDown').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const i=UP.syms.findIndex(s=>s.sel); if(i<0 || i>=UP.syms.length-1) return;
  const [it]=UP.syms.splice(i,1); UP.syms.splice(i+1,0,it);
  syncUI(); save(); flash('Symbol moved down');
});
$('symUsage') && ($('symUsage').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const s=symCurrent(); if(!s) return flash('No symbol selected');
  const u=symUsage(s);
  if(!u.total){ flash('Symbol "'+(s.n||'Symbol')+'" is not used by any instance layer.'); return; }
  const parts=[];
  u.scenes.forEach(sc=>{ parts.push(sc.sceneName+': '+sc.layers.map(l=>'L'+(l.li+1)+' '+l.name).join(', ')); });
  const msg='Used by '+u.total+' instance'+(u.total===1?'':'s')+' — '+parts.join(' | ');
  flash(msg);
  const info=$('info'); if(info) info.textContent=msg;
});
$('symPlace') && ($('symPlace').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return; const s=symCurrent(); if(!s) return flash('No symbol selected');
  if(!s.id) s.id='sym_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
  s.overlay = false; // instance layer will render it
  if(window.__timelineLayerRemap) window.__timelineLayerRemap(cur.l+1,1);
  LM.splice(cur.l+1,0,{n:(s.n||'Symbol')+' instance',v:1,o:1,type:'symbol',symId:s.id,symX:s.x==null?W/2:s.x,symY:s.y==null?H/2:s.y,symZ:s.z==null?1:s.z,symSY:s.sy==null?(s.z==null?1:s.z):s.sy,symProp:true,symA:s.a||0,symRate:s.rate==null?1:s.rate,symOff:s.off==null?0:s.off,symOp:s.op==null?1:s.op,symLoop:'loop',symBtnState:'up',blend:'source-over',blur:0,chroma:0,depth:1});
  frames.forEach(f=>{f.c.splice(cur.l+1,0,mk()); if(f.rig){const nr={};for(const k in f.rig){const ki=+k;nr[ki>=cur.l+1?ki+1:ki]=f.rig[k]}f.rig=nr}});
  cur.l++; hist=[]; sync(); flash('Symbol instance placed');
});
$('symConvertLayer') && ($('symConvertLayer').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;if(pre()||busy)return;
  const m=LM[cur.l]; if(!m) return;
  if(m.type==='folder') return flash('Cannot convert a folder layer');
  if(m.type==='symbol') return flash('Layer is already a symbol instance');
  const arr=[], srcFrames=[];
  for(let i=LO();i<=HI();i++){const c=mk(),x=c.getContext('2d'); compose(frames[i],x,{tFloat:i,layerOnly:cur.l}); arr.push(c);
    const fr=frames[i];
    const cf={h:fr.h||1,c:[fr.c[cur.l]?cloneC(fr.c[cur.l]):mk()],rig:{},v:{}};
    if(fr.rig && fr.rig[cur.l]) cf.rig[0]=cloneRigData(fr.rig[cur.l]);
    if(fr.v && fr.v[cur.l]){ try{ cf.v[0]=JSON.parse(JSON.stringify(fr.v[cur.l])); }catch(_){ cf.v[0]=fr.v[cur.l]; } }
    srcFrames.push(cf);
  }
  if(!arr.length) return flash('No frames in range');
  const srcLM1=(typeof cloneLMState==='function'?cloneLMState([LM[cur.l]]):[JSON.parse(JSON.stringify(LM[cur.l]))]);
  const sym=symNorm({id:'sym_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7),n:(m.n||'Symbol'),type:'graphic',frames:arr,srcFrames,srcLM:srcLM1,x:W/2,y:H/2,z:1,a:0,off:0,rate:1,paused:false,op:1});
  sym.overlay=false;
  UP.syms.push(sym);
  // convert layer to symbol instance
  m.type='symbol'; m.symId=sym.id; m.symX=W/2; m.symY=H/2; m.symZ=1; m.symSY=1; m.symProp=true; m.symA=0; m.symRate=1; m.symOff=0; m.symOp=1; m.symLoop='loop'; m.symBtnState='up';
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

/* Unified Assets / Library panel (queue 7) */
(function(){
  const TABS=['symbols','props','audio','fonts','poses'];
  let tab='symbols';
  let sel={symbols:-1,props:-1,audio:-1,fonts:-1,poses:-1};
  let filter='';
  function byId(id){return document.getElementById(id)}
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
  function fmtDur(v){v=+v||0; return v>=10?v.toFixed(1)+'s':v.toFixed(2)+'s'}
  function fmtBytes(v){v=+v||0; return v>=1048576?(v/1048576).toFixed(1)+' MB':(v>=1024?(v/1024).toFixed(0)+' KB':v+' B')}
  function assetThumb(it){
    if(tab==='props' && it && it.src && it.src.c && it.src.c.toDataURL){
      try{ return '<img src="'+esc(it.src.c.toDataURL())+'" alt="" style="width:28px;height:28px;object-fit:contain;flex:0 0 28px;border-radius:4px;background:rgba(255,255,255,.04);border:1px solid var(--ln,#2a3340)"/>'; }catch(_){ }
    }
    const icons={symbols:'?', props:'?', audio:'?', fonts:'A', poses:'?'};
    return '<span style="width:28px;height:28px;flex:0 0 28px;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;background:rgba(255,255,255,.04);border:1px solid var(--ln,#2a3340);color:var(--mu);font-size:12px">'+(icons[tab]||'?')+'</span>';
  }
  function setTab(t){
    tab=TABS.includes(t)?t:'symbols';
    TABS.forEach(n=>{
      const b=byId('assetTab'+n.charAt(0).toUpperCase()+n.slice(1));
      if(b){ b.classList.toggle('on', n===tab); b.style.outline = n===tab ? '2px solid var(--ac,#5aa2ff)' : 'none'; b.style.opacity = n===tab ? '1' : '.75'; }
    });
    const aw=byId('assetAudioTargetWrap'); if(aw) aw.style.display = tab==='audio' ? 'flex' : 'none';
    render();
  }
  function getList(){
    if(tab==='symbols') return (typeof UP!=='undefined'&&UP&&Array.isArray(UP.syms)?UP.syms:[]).map((s,i)=>({i, name:(s.n||('Symbol '+(i+1))), meta:(s.type||'graphic')+' ? '+(s.frames&&s.frames.length||s.srcFrames&&s.srcFrames.length||0)+'f ? '+(typeof symUsageLabel==='function'?symUsageLabel(s):'') , active:!!s.sel}));
    if(tab==='props') return (typeof PROPS!=='undefined'&&Array.isArray(PROPS)?PROPS:[]).map((p,i)=>({i,name:p.n||('Prop '+(i+1)), meta:(p.c&&p.c.width?p.c.width+'x'+p.c.height:'image')+(typeof PSEL!=='undefined'&&PSEL===i?' ? selected':''), active:(typeof PSEL!=='undefined'&&PSEL===i)}));
    if(tab==='audio'){
      const out=[];
      const sc=(typeof SC!=='undefined'&&SC&&SC[typeof si!=='undefined'?si:0])?SC[typeof si!=='undefined'?si:0]:null;
      out.push({i:0, kind:'dialogue', name:'Dialogue', meta:(sc&&sc.auD)?((sc.auName||'loaded')+(sc.auDur?(' · '+fmtDur(sc.auDur)):'')):'empty', active:sel.audio===0});
      out.push({i:1, kind:'music', name:'Music', meta:(sc&&sc.au2D)?((sc.au2Name||'loaded')+(sc.au2Dur?(' · '+fmtDur(sc.au2Dur)):'')):'empty', active:sel.audio===1});
      let idx=2;
      const libs=(typeof window.__audioLibList==='function')?window.__audioLibList():[];
      libs.forEach(a=>{ const used=(typeof window.__audioLibUsage==='function')?window.__audioLibUsage(a.id):0; out.push({i:idx, kind:'lib', assetId:a.id, name:(a.n||'Audio'), meta:(a.kind==='recording'?'recording':(a.kind||'import'))+' · '+(a.dur?fmtDur(a.dur):'?s')+' · '+fmtBytes(a.size)+(used?' · used '+used:''), active:sel.audio===idx}); idx++; });
      const fxs=(typeof FX!=='undefined'&&Array.isArray(FX)?FX:[]);
      if(!fxs.length) out.push({i:idx++, kind:'fxnone', name:'FX clips', meta:'no clips (use + Effect here)', active:sel.audio===idx-1});
      fxs.forEach((fx,i)=> { out.push({i:idx, kind:'fx', fxIndex:i, name:(fx.n||('FX '+(i+1))), meta:'frame '+(((+fx.f||0)+1)) + ((fx.dur!=null)?(' ? '+(+fx.dur).toFixed(2)+'s'):'') , active:sel.audio===idx}); idx++; });
      return out;
    }
    if(tab==='fonts'){
      const selEl=byId('txtFont');
      const opts=selEl?[...selEl.options]:[];
      return opts.map((o,i)=>({i,name:o.textContent||o.value, meta:o.value, active:selEl?selEl.selectedIndex===i:false}));
    }
    if(tab==='poses') return (typeof POSES!=='undefined'&&Array.isArray(POSES)?POSES:[]).map((p,i)=>({i,name:p.n||('Pose '+(i+1)), meta:'pose preset'+((p.d&&p.d.template)?(' · '+p.d.template):'')+((p.d&&p.d.bones&&Object.keys(p.d.bones).length)?(' · '+Object.keys(p.d.bones).length+' bones'):''), active:sel.poses===i}));
    return [];
  }
  function render(){
    const list=byId('assetList'), info=byId('assetInfo'); if(!list) return;
    const all=getList();
    const q=(filter||'').trim().toLowerCase();
    const items = q ? all.filter(it => ((it.name||'')+' '+(it.meta||'')).toLowerCase().includes(q)) : all;
    if(!q){ if(sel[tab] >= all.length) sel[tab]=all.length?0:-1; }
    list.innerHTML='';
    if(!items.length){ list.innerHTML='<div style="color:var(--mu);padding:6px 2px">'+(q?('No matches for "'+esc(filter)+'".'):'No assets in this category.')+'</div>'; }
    items.forEach((it,idx)=>{
      const row=document.createElement('button');
      row.type='button';
      const realIdx = (typeof it.i==='number') ? it.i : idx;
      const active = (sel[tab]===realIdx) || (tab==='symbols' && it.active) || (tab==='props' && it.active);
      row.style.cssText='text-align:left;border:1px solid '+(active?'var(--ac,#5aa2ff)':'var(--ln,#2a3340)')+';background:'+(active?'rgba(90,162,255,.12)':'transparent')+';color:var(--tx);padding:4px 6px;border-radius:4px;cursor:pointer;display:flex;gap:8px;align-items:center;width:100%';
      row.innerHTML=assetThumb(it)+'<div style="min-width:0;flex:1"><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(it.name)+'</div><div style="color:var(--mu);font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(it.meta||'')+'</div></div>';
      row.draggable = true;
      row.ondragstart = (e)=>{
        e.dataTransfer.setData('text/plain', JSON.stringify({tab, idx:realIdx, name:it.name}));
      };
      row.onclick=()=>{ sel[tab]=realIdx; onSelect(it,realIdx); render(); };
      row.ondblclick=(e)=>{ e.preventDefault(); sel[tab]=realIdx; onSelect(it,realIdx); render(); doUse(); };
      row.title = (it.name||'') + (it.meta?('\n'+it.meta):'') + '\nDouble-click to use';
      list.appendChild(row);
    });
    if(info){
      const counts = {
        symbols:(UP&&UP.syms?UP.syms.length:0),
        props:(typeof PROPS!=='undefined'&&PROPS?PROPS.length:0),
        audio:((typeof SC!=='undefined'&&SC&&SC[typeof si!=='undefined'?si:0]&&SC[typeof si!=='undefined'?si:0].au)?1:0)+((typeof UP!=='undefined'&&UP&&UP.music)?1:0)+((typeof FX!=='undefined'&&FX?FX.length:0)),
        fonts:((byId('txtFont')&&byId('txtFont').options.length)||0),
        poses:(typeof POSES!=='undefined'&&POSES?POSES.length:0)
      };
      const shown = q ? (' ? showing '+items.length+'/'+all.length) : '';
      info.textContent = 'Assets: '+counts.symbols+' sym \u00b7 '+counts.props+' props \u00b7 '+counts.audio+' audio \u00b7 '+counts.fonts+' fonts \u00b7 '+counts.poses+' poses'+shown;
    }
  }
  function onSelect(it,idx){
    if(tab==='symbols'){ if(UP&&UP.syms[idx]){ UP.syms.forEach((s,i)=>s.sel=(i===idx)); if(typeof syncUI==='function') syncUI(); save(); } }
    else if(tab==='props'){ if(typeof PSEL!=='undefined'){ PSEL=idx; if(typeof propUI==='function') propUI(); } }
    else if(tab==='fonts'){ const selEl=byId('txtFont'); if(selEl){ selEl.selectedIndex=idx; selEl.dispatchEvent(new Event('change',{bubbles:true})); } }
  }
  function currentItem(){ const items=getList(); const i=sel[tab]; return (i>=0&&items[i])?items[i]:null; }
  function doUse(){
    const it=currentItem();
    if(tab==='symbols'){ const b=byId('symPlace'); if(b) b.click(); else flash('Place instance unavailable'); }
    else if(tab==='props'){ if(it){ if(typeof PSEL!=='undefined') PSEL=it.i; if(typeof propUI==='function') propUI(); const b=byId('stB'); if(b) b.click(); flash('Stamp tool ready (prop selected)'); } else flash('Select a prop first'); }
    else if(tab==='audio'){
      if(!it) return flash('Select an audio item');
      if(it.kind==='lib'){
        const tsel=byId('assetAudioTarget'); const target=tsel?tsel.value:'dialogue';
        if(typeof window.__audioLibUse==='function'){
          flash('Applying audio asset...');
          window.__audioLibUse(it.assetId,target).then(ok=>{ if(ok) flash('Audio asset used: '+(it.name||'audio')); else flash('Could not use audio asset'); render(); }).catch(()=>flash('Could not use audio asset'));
        } else flash('Audio library unavailable');
        return;
      }
      if(it.kind==='dialogue'){ const b=byId('ab'); if(b) b.click(); }
      else if(it.kind==='music'){ const b=byId('ab2'); if(b) b.click(); }
      else { const b=byId('fxa'); if(b) b.click(); }
    }
    else if(tab==='fonts'){ if(!it) return flash('Select a font'); const selEl=byId('txtFont'); if(selEl){ selEl.selectedIndex=it.i; selEl.dispatchEvent(new Event('change',{bubbles:true})); flash('Font selected: '+(it.name||'')); } }
    else if(tab==='poses'){ if(!it || typeof POSES==='undefined' || !POSES[it.i]) return flash('Select a pose'); if(typeof applyPose==='function'){ applyPose(POSES[it.i].d||POSES[it.i]); if(typeof save==='function') save(); flash('Pose applied: '+(POSES[it.i].n||'Pose')); } else { flash('Select pose in Pose Presets below and apply from rig/pose controls.'); } }
  }
  function doImport(){
    if(tab==='symbols'){ const b=byId('symAdd'); if(b) b.click(); }
    else if(tab==='props'){ const b=byId('stI'); if(b) b.click(); }
    else if(tab==='audio'){
      const inp=byId('assetFile'); if(!inp) return flash('Import unavailable');
      inp.accept='audio/*,.wav,.mp3,.ogg,.m4a,.webm,.flac,.aac'; inp.value='';
      inp.onchange=async e=>{ const f=e.target.files&&e.target.files[0]; inp.value=''; if(!f) return; if(typeof window.__audioLibImportFile!=='function'){ flash('Audio library unavailable'); return; } flash('Importing audio asset...'); const a=await window.__audioLibImportFile(f); if(a) flash('Audio asset added: '+a.n); else flash('Could not read audio file'); render(); };
      inp.click();
    }
    else if(tab==='fonts'){ const b=byId('txtFontLoad'); if(b) b.click(); }
    else if(tab==='poses'){ const b=byId('pimPose'); if(b) b.click(); }
    setTimeout(render, 250);
  }
  function doReplace(){
    const it=currentItem();
    if(tab==='symbols'){ const b=byId('symUpdate'); if(b) b.click(); }
    else if(tab==='props'){
      if(!it || typeof PROPS==='undefined' || !PROPS[it.i]) return flash('Select a prop to replace');
      const inp=byId('assetFile'); if(!inp) return flash('Replace unavailable');
      inp.accept='image/*,.png,.jpg,.jpeg,.gif,.webp,.svg'; inp.value=''; inp.onchange=async (e)=>{
        const f=e.target.files&&e.target.files[0]; inp.value=''; if(!f) return;
        try{
          const url=URL.createObjectURL(f); const im=await img(url); URL.revokeObjectURL(url);
          const c=document.createElement('canvas'); c.width=im.width||im.naturalWidth||64; c.height=im.height||im.naturalHeight||64; c.getContext('2d').drawImage(im,0,0);
          PROPS[it.i]={...(PROPS[it.i]||{}), n:(f.name||PROPS[it.i].n||'Prop').replace(/\.[^.]+$/,''), c};
          PSEL=it.i; if(typeof propUI==='function') propUI(); if(typeof save==='function') save(); render(); flash('Prop replaced');
        }catch(err){ console.warn(err); flash('Could not replace prop'); }
      };
      inp.click();
    }
    else if(tab==='audio'){
      if(!it) return flash('Select an audio item to replace');
      if(it.kind==='lib'){
        const inp=byId('assetFile'); if(!inp) return flash('Replace unavailable');
        inp.accept='audio/*,.wav,.mp3,.ogg,.m4a,.webm,.flac,.aac'; inp.value='';
        inp.onchange=async e=>{ const f=e.target.files&&e.target.files[0]; inp.value=''; if(!f) return; const a=await window.__audioLibReplaceFile(it.assetId,f); if(a) flash('Audio asset replaced: '+a.n); else flash('Could not replace audio asset'); render(); };
        inp.click();
      } else if(it.kind==='fx'){ flash('Remove the FX clip then add a new one at the desired frame.'); return; }
      else doImport();
    }
    else if(tab==='fonts'){ doImport(); }
    else if(tab==='poses'){
      if(!it || typeof POSES==='undefined' || !POSES[it.i]) return flash('Select a pose to replace');
      if(typeof getEditPose!=='function' || typeof rigCopy!=='function') return flash('Pose replace unavailable');
      POSES[it.i].d = rigCopy(getEditPose()); if(typeof renderPoseList==='function') renderPoseList(); if(typeof save==='function') save(); render(); flash('Pose replaced: '+(POSES[it.i].n||'Pose'));
    }
  }
  function doRemove(){
    const it=currentItem();
    if(tab==='symbols'){ const b=byId('symDel'); if(b) b.click(); setTimeout(render,0); }
    else if(tab==='props'){ const b=byId('stD'); if(b) b.click(); setTimeout(render,0); }
    else if(tab==='audio'){
      if(!it) return flash('Select an audio item');
      if(it.kind==='lib'){
        if(typeof window.__audioLibRemove==='function' && window.__audioLibRemove(it.assetId)){ flash('Audio asset removed from library (scene copies stay unless replaced)'); sel.audio=0; }
        else flash('Could not remove audio asset');
      } else if(it.kind==='dialogue'){
        const sc=(typeof SC!=='undefined'&&SC&&SC[typeof si!=='undefined'?si:0])?SC[typeof si!=='undefined'?si:0]:null;
        if(sc){ sc.au=''; sc.auD=''; sc.auName=''; sc.auId=''; sc.auDur=0; sc.lipSync=null; if(typeof setAud==='function') setAud(''); if(typeof auSetDur==='function') auSetDur(0,sc); if(typeof syncUI==='function') syncUI(); if(typeof save==='function') save(); flash('Dialogue removed'); }
      } else if(it.kind==='music'){
        const sc=(typeof SC!=='undefined'&&SC&&SC[typeof si!=='undefined'?si:0])?SC[typeof si!=='undefined'?si:0]:null;
        if(sc){ sc.au2=''; sc.au2D=''; sc.au2Name=''; sc.au2Id=''; sc.au2Dur=0; if(typeof setAud2==='function') setAud2(''); try{ if(typeof aud2!=='undefined') aud2.pause(); }catch(e){} if(typeof muSetDur==='function') muSetDur(0); }
        if(typeof UP!=='undefined'&&UP){ UP.music=''; UP.musicName=''; UP.musicDur=0; UP.musicTrimIn=0; UP.musicTrimOut=0; }
        if(typeof syncUI==='function') syncUI(); if(typeof save==='function') save(); flash('Music removed');
      } else if(it.kind==='fx' && typeof FX!=='undefined' && FX[it.fxIndex]){
        FX.splice(it.fxIndex,1); if(typeof fxUI==='function') fxUI(); if(typeof save==='function') save(); flash('FX clip removed');
      } else { flash('No FX clip selected'); }
      setTimeout(render,0);
    }
    else if(tab==='fonts'){
      const selEl=byId('txtFont'); if(!selEl || !it) return flash('Select a font');
      const opt=selEl.options[it.i]; if(!opt) return;
      const v=String(opt.value||'');
      const isBuiltIn = /Impact|Arial|Georgia|Courier New|sans-serif|serif|monospace/i.test(v) && selEl.options.length<=6;
      if(isBuiltIn) return flash('Built-in font cannot be removed');
      selEl.remove(it.i); if(selEl.options.length) selEl.selectedIndex=Math.max(0,it.i-1); render(); flash('Font removed from list');
    }
    else if(tab==='poses'){
      if(!it || typeof POSES==='undefined' || !POSES[it.i]) return flash('Select a pose');
      const name=POSES[it.i].n||'Pose'; POSES.splice(it.i,1); if(typeof renderPoseList==='function') renderPoseList(); if(typeof save==='function') save(); render(); flash('Pose removed: '+name);
    }
  }
  function bind(){
    const map={assetTabSymbols:'symbols',assetTabProps:'props',assetTabAudio:'audio',assetTabFonts:'fonts',assetTabPoses:'poses'};
    Object.keys(map).forEach(id=>{ const b=byId(id); if(b) b.onclick=()=>{ const as=byId('assetSearch'); if(as){ as.value=''; filter=''; } setTab(map[id]); }; });
    const u=byId('assetUse'); if(u) u.onclick=doUse;
    const im=byId('assetImport'); if(im) im.onclick=doImport;
    const rp=byId('assetReplace'); if(rp) rp.onclick=doReplace;
    const rm=byId('assetRemove'); if(rm) rm.onclick=doRemove;
    const rn=byId('assetRename'); if(rn) rn.onclick=()=>{
      if(tab!=='audio') return flash('Rename applies to audio library assets');
      const it=currentItem(); if(!it || it.kind!=='lib') return flash('Select a library audio asset to rename');
      const nn=(typeof prompt==='function')?prompt('Audio asset name',it.name):null; if(nn==null) return;
      if(typeof window.__audioLibRename==='function' && window.__audioLibRename(it.assetId,nn)){ render(); flash('Audio asset renamed: '+String(nn).slice(0,120)); } else flash('Could not rename audio asset');
    };
    const rf=byId('assetRefresh'); if(rf) rf.onclick=render;
    window.__assetRefresh=render; window.__assetCurrentTab=()=>tab;
    const stageEl = byId('stage') || byId('cv');
    if(stageEl && !stageEl.__assetDropBound){
      stageEl.__assetDropBound = true;
      stageEl.addEventListener('dragover', e=>e.preventDefault());
      stageEl.addEventListener('drop', e=>{
        e.preventDefault();
        try{
          const raw = e.dataTransfer.getData('text/plain');
          if(!raw) return;
          const data = JSON.parse(raw);
          if(!data || typeof data.idx!=='number') return;
          sel[data.tab] = data.idx;
          render();
          doUse();
          if(typeof flash==='function') flash('Dropped asset: '+(data.name||'item'));
        }catch(err){ console.error(err); }
      });
    }
    const as=byId('assetSearch'); if(as){ as.addEventListener('input', ()=>{ filter=as.value||''; render(); }); }
    const _oldSyncUI = window.syncUI;
    if(typeof _oldSyncUI==='function' && !_oldSyncUI.__assetWrapped){
      const wrapped=function(){ const r=_oldSyncUI.apply(this, arguments); try{render()}catch(e){} return r; };
      wrapped.__assetWrapped=true; window.syncUI=wrapped;
    }
    setTab('symbols');
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', bind); else bind();
})();
function symFind(id){ if(!id) return null; return (UP.syms||[]).find(s=>s && s.id===id) || null; }
function symUsage(s){
  const id=s&&s.id; if(!id) return {total:0, scenes:[]};
  const scenes = (typeof SC!=='undefined' && Array.isArray(SC) && SC.length) ? SC : [{n:(SC&&SC[si]&&SC[si].n)||'Scene', LM: (typeof LM!=='undefined'?LM:[])}];
  let total=0; const out=[];
  scenes.forEach((sc,idx)=>{
    const lm = (sc && Array.isArray(sc.LM)) ? sc.LM : [];
    const layers=[];
    lm.forEach((m,li)=>{ if(m && m.type==='symbol' && m.symId===id) layers.push({li, name:m.n||('Layer '+(li+1))}); });
    if(layers.length){ total+=layers.length; out.push({sceneIndex:idx, sceneName:(sc&&sc.n)||('Scene '+(idx+1)), count:layers.length, layers}); }
  });
  return {total, scenes:out};
}
function symUsageLabel(s){
  const u=symUsage(s);
  if(!u.total) return 'unused';
  return u.total+' instance'+(u.total===1?'':'s')+' / '+u.scenes.length+' scene'+(u.scenes.length===1?'':'s');
}
function symRenderList(){
  const host=$('symLibList'); if(!host) return;
  const sel=symCurrent();
  host.innerHTML='';
  if(!UP.syms.length){ host.innerHTML='<div style="color:var(--mu)">No symbols in library.</div>'; return; }
  const groups=new Map();
  UP.syms.forEach((s,i)=>{
    const folder=(s&&typeof s.folder==='string'&&s.folder.trim())?s.folder.trim():'(root)';
    if(!groups.has(folder)) groups.set(folder,[]);
    groups.get(folder).push({s,i});
  });
  [...groups.keys()].sort((a,b)=> (a==='(root)'?-1:0) - (b==='(root)'?-1:0) || a.localeCompare(b)).forEach(folder=>{
    const head=document.createElement('div');
    head.textContent=folder;
    head.style.cssText='font-weight:700;color:var(--tx);margin-top:2px;opacity:.85';
    host.appendChild(head);
    (groups.get(folder)||[]).forEach(({s,i})=>{
      const row=document.createElement('button');
      row.type='button';
      const u=symUsage(s);
      const typeLabel=s.type==='movieclip'?'MC':(s.type==='button'?'Btn':'Gfx');
      row.textContent=(s===sel?'• ':'')+(s.n||('Symbol '+(i+1)))+' ['+typeLabel+'] '+(s.frames&&s.frames.length?s.frames.length:(s.srcFrames&&s.srcFrames.length?s.srcFrames.length:0))+'f · '+u.total+' use'+(u.total===1?'':'s');
      row.title=(s.n||'Symbol')+' | folder: '+folder+' | type: '+(s.type||'graphic')+' | uses: '+u.total;
      row.style.cssText='text-align:left;border:1px solid '+(s===sel?'var(--ac,#5aa2ff)':'var(--ln,#2a3340)')+';background:'+(s===sel?'rgba(90,162,255,.12)':'transparent')+';color:var(--tx);padding:3px 5px;border-radius:4px;cursor:pointer';
      row.onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; UP.syms.forEach(q=>q.sel=(q===s)); syncUI(); save(); };
      host.appendChild(row);
    });
  });
}
function symFrameIndex(s, m, tFloat){
  const len=(s.frames&&s.frames.length)|| (s.srcFrames&&s.srcFrames.length) || 0;
  if(!len) return 0;
  const type=String((s&&s.type)||'graphic').toLowerCase();
  if(type==='button'){
    const state=String((m&&m.symBtnState)||'up').toLowerCase();
    const map=(s&&s.buttonMap&&typeof s.buttonMap==='object')?s.buttonMap:null;
    if(map && map[state]!=null && isFinite(+map[state])) return ((Math.floor(+map[state]))%len+len)%len;
    const order=['up','over','down','hit'];
    const idx=order.indexOf(state);
    if(idx>=0 && len>=4) return idx;
    if(idx>=0) return Math.min(len-1, idx);
    return 0;
  }
  const fi = (typeof tFloat==='number'&&isFinite(tFloat)) ? tFloat : 0;
  const rate=(+m.symRate)||1;
  const off=+m.symOff||0;
  const mode=m.symLoop||'loop';
  if(mode==='single'){ return ((Math.floor(off))%len+len)%len; }
  if(mode==='once'){ const raw=Math.floor(fi*rate+off); return Math.max(0, Math.min(len-1, raw)); }
  // graphic: synced to main timeline tFloat. movieclip: time-driven loop (same deterministic timebase in editor/export; independent runtime semantics come in queue 43).
  return ((Math.floor(fi*rate+off))%len+len)%len;
}

let _symRenderDepth=0;
function symRenderSourceFrame(s, k, tFloat){
  if(!s || !Array.isArray(s.srcFrames) || !s.srcFrames.length) return null;
  if(!Array.isArray(s.srcLM) || !s.srcLM.length) return null;
  if(_symRenderDepth>4) return null;
  const srcLen=s.srcFrames.length;
  const idx=((k%srcLen)+srcLen)%srcLen;
  const fr=s.srcFrames[idx];
  if(!fr) return null;
  const _LM=LM, _frames=frames, _cur=cur, _SC=SC, _si=si, _renderFrame=window._renderFrame;
  _symRenderDepth++;
  try {
    // Compose symbol source using its own layers/frames. Globals are swapped synchronously.
    LM = s.srcLM;
    frames = s.srcFrames;
    // minimal scene shim so compose can resolve timeline if ever present
    const shimScene={ LM: s.srcLM, frames: s.srcFrames, layerTimeline: s.layerTimeline||{}, bg: 'transparent', cam: [], cameraTimeline: [] };
    SC = [shimScene];
    si = 0;
    cur = { f: idx, l: 0 };
    window._renderFrame = idx;
    const c=mk();
    const x=c.getContext('2d');
    // Raw compose only (no upgrade overlays/camera) so symbol source renders deterministically.
    compose(fr, x, { tFloat: (typeof tFloat==='number'?tFloat:idx), layerTimeline: s.layerTimeline||{}, export: true });
    if(typeof window.__upgradeVecDraw==='function'){ try { window.__upgradeVecDraw(x, (typeof tFloat==='number'?tFloat:idx)); } catch(_){} }
    // cache rendered raster for legacy consumers / quick fallback
    if(!Array.isArray(s.frames)) s.frames=[];
    s.frames[idx]=c;
    return c;
  } catch(_){
    return null;
  } finally {
    LM=_LM; frames=_frames; cur=_cur; SC=_SC; si=_si; window._renderFrame=_renderFrame;
    _symRenderDepth--;
  }
}

function drawSymbolLayer(target,m,i,fr,ox,oy,tFloat,_tMat){
  const s=symFind(m.symId); if(!s) return false;
  const hasSrc = Array.isArray(s.srcFrames) && s.srcFrames.length && Array.isArray(s.srcLM) && s.srcLM.length;
  const hasRaster = Array.isArray(s.frames) && s.frames.length;
  if(!hasSrc && !hasRaster) return false;
  const k=symFrameIndex(s,m,tFloat);
  let frame = hasSrc ? symRenderSourceFrame(s, k, k) : null;
  if(!frame && hasRaster) frame = s.frames[((k % s.frames.length)+s.frames.length)%s.frames.length] || s.frames[0];
  if(!frame) return false;
  target.save();
  const tx=ox||0, ty=oy||0;
  const mat=_tMat || (fr && fr.c && fr.c[i] && fr.c[i]._t) || null;
  if(mat) target.transform(mat[0],mat[1],mat[2],mat[3],mat[4]+tx,mat[5]+ty);
  else target.translate(tx,ty);
  // symbol instance transform
  target.translate(+m.symX||W/2, +m.symY||H/2);
  target.rotate(((+m.symA||0)*Math.PI)/180);
  const sx=Math.max(.01,+m.symZ||1), sy=Math.max(.01,(m.symSY==null?sx:+m.symSY)||sx); target.scale(sx,sy);
  target.globalAlpha *= (m.symOp==null?1:m.symOp);
  target.drawImage(frame, -W/2, -H/2, W, H);
  target.restore();
  return true;
}
window.__upgradeDrawSymbolLayer=drawSymbolLayer;
window.__upgradeSceneSync=syncUI;
window.__upgradeSceneLM=sceneLM;window.__upgradeSceneLMData=sceneLMData;
window.__upgradeSceneDraw=symDraw;window.__upgradeSceneDrawLayer=sceneDrawLayer;
window.__upgradeSceneParentOffset=parentOffset;
window.__upgradeLayersRemap=remapLayers;window.__upgradeLayersSwap=swapLayers;
