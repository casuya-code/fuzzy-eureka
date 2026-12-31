function drawTexturedTriangle(ctx, img, x0,y0,x1,y1,x2,y2, u0,v0,u1,v1,u2,v2){
  // Affine textured triangle (queue 21 warp partial). Good enough for small mesh warp.
  ctx.save();
  ctx.beginPath(); ctx.moveTo(u0,v0); ctx.lineTo(u1,v1); ctx.lineTo(u2,v2); ctx.closePath(); ctx.clip();
  const d = x0*(y1-y2) + x1*(y2-y0) + x2*(y0-y1);
  if(Math.abs(d) < 1e-6){ ctx.restore(); return; }
  const a = (u0*(y1-y2) + u1*(y2-y0) + u2*(y0-y1)) / d;
  const b = (u0*(x2-x1) + u1*(x0-x2) + u2*(x1-x0)) / d;
  const c = (u0*(x1*y2-x2*y1) + u1*(x2*y0-x0*y2) + u2*(x0*y1-x1*y0)) / d;
  const e = (v0*(y1-y2) + v1*(y2-y0) + v2*(y0-y1)) / d;
  const f = (v0*(x2-x1) + v1*(x0-x2) + v2*(x1-x0)) / d;
  const g = (v0*(x1*y2-x2*y1) + v1*(x2*y0-x0*y2) + v2*(x0*y1-x1*y0)) / d;
  ctx.transform(a,e,b,f,c,g);
  ctx.drawImage(img,0,0);
  ctx.restore();
}
let W=960,H=540;const cv=document.getElementById('cv'),cx=cv.getContext('2d'),$=id=>document.getElementById(id);
const _perfMetricsObj=(function(){try{return(!window.__perfMetrics&&window.AvaPerf&&window.AvaPerf.createMetrics)?(window.__perfMetrics=window.AvaPerf.createMetrics()):(window.__perfMetrics||null)}catch(_){return null}})();

window.__layerAncestorLocked = (li)=>{
  let _g = (LM[li]&&LM[li].group!=null)?LM[li].group:null, _c=0;
  while(_g!=null && LM[_g] && LM[_g].type==='folder' && _c++<8){ if(LM[_g].lock) return _g; _g = LM[_g].group; }
  return -1;
};
window.__isLayerLocked = (li)=> !!(LM[li] && (LM[li].lock || window.__layerAncestorLocked(li) !== -1));
window.__isLayerHiddenByGroup = (li)=>{
  let _g=(LM[li]&&LM[li].group!=null)?LM[li].group:null,_c=0;
  while(_g!=null&&LM[_g]&&LM[_g].type==='folder'&&_c++<8){ if(!LM[_g].v || LM[_g].open===false) return true; _g=LM[_g].group; }
  return false;
};
const directorCoach=window.AvADirectorCoach?new window.AvADirectorCoach():null;
window._avaDirectorCoach=directorCoach;
let directorTool='',directorPose='',directorMotion='';
const mk=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c};
let LM=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0,sat:100,hue:0,bri:100,con:100,depth:1},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0,sat:100,hue:0,bri:100,con:100,depth:1}],frames=[],cur={f:0,l:1},tool='brush',color='#16202b',size=6,smooth=.4,playing=false,bg='#ffffff',hist=[],redo=[],timer=0;
let INTERP_MODE='smooth';
function interpStepped(){ return INTERP_MODE==='stepped'; }
window.__interpStepped=interpStepped;
function syncInterpUI(){ const b=document.getElementById('interpToggle'); if(b){ b.textContent='Interp: '+(interpStepped()?'Stepped':'Smooth'); b.classList.toggle('on', !interpStepped()); b.setAttribute('aria-pressed', interpStepped()?'true':'false'); } }
window.__syncInterpUI=syncInterpUI;
const _it=document.getElementById('interpToggle'); if(_it) _it.onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; INTERP_MODE=interpStepped()?'smooth':'stepped'; if(typeof SC!=='undefined'&&SC&&SC[si]) SC[si].interp=INTERP_MODE; syncInterpUI(); if(typeof render==='function') render(); if(typeof save==='function') save(); if(typeof flash==='function') flash(interpStepped()?'Stepped interpolation (hold keyframes)':'Smooth interpolation'); };
const _scb=document.getElementById('showCamBox'); if(_scb) _scb.onchange=()=>{ try{render();}catch(_){} };
syncInterpUI();
const defRig=(sc=1)=>{const cx=W/2,cy=H/2,s=Math.min(W,H)*0.15*sc;return{stroke:'#16202b',width:6,head:'solid',scale:sc,pole:{lEl:1,rEl:1,lKn:1,rKn:1},j:{head:{x:cx,y:cy-s*1.55},neck:{x:cx,y:cy-s*1.05},spineCtrl:{x:cx,y:cy-s*0.55},hip:{x:cx,y:cy-s*0.1},lSh:{x:cx-s*0.35,y:cy-s*0.95},rSh:{x:cx+s*0.35,y:cy-s*0.95},lEl:{x:cx-s*0.75,y:cy-s*0.45},rEl:{x:cx+s*0.75,y:cy-s*0.45},lHa:{x:cx-s*0.95,y:cy+s*0.05},rHa:{x:cx+s*0.95,y:cy+s*0.05},lKn:{x:cx-s*0.25,y:cy+s*0.65},rKn:{x:cx+s*0.25,y:cy+s*0.65},lFo:{x:cx-s*0.35,y:cy+s*1.35},rFo:{x:cx+s*0.35,y:cy+s*1.35}},prop:null}};
const defQuadruped=(sc=1)=>{const cx=W/2,cy=H/2,s=Math.min(W,H)*0.18*sc;const pose=defRig(sc);pose.template='quadruped';pose.pole={};
  const j={head:{x:cx+s*1.15,y:cy-s*0.5},neck:{x:cx+s*0.82,y:cy-s*0.42},spineCtrl:{x:cx+s*0.15,y:cy-s*0.28},hip:{x:cx-s*0.55,y:cy-s*0.2},
    flSh:{x:cx+s*0.55,y:cy-s*0.02},flEl:{x:cx+s*0.58,y:cy+s*0.4},flHo:{x:cx+s*0.58,y:cy+s*0.82},
    frSh:{x:cx+s*0.7,y:cy-s*0.02},frEl:{x:cx+s*0.73,y:cy+s*0.4},frHo:{x:cx+s*0.73,y:cy+s*0.82},
    blSh:{x:cx-s*0.45,y:cy+s*0.02},blEl:{x:cx-s*0.52,y:cy+s*0.42},blHo:{x:cx-s*0.52,y:cy+s*0.82},
    brSh:{x:cx-s*0.32,y:cy+s*0.02},brEl:{x:cx-s*0.39,y:cy+s*0.42},brHo:{x:cx-s*0.39,y:cy+s*0.82},
    tail1:{x:cx-s*0.82,y:cy-s*0.36},tail2:{x:cx-s*1.08,y:cy-s*0.64}};
  const bones={
    flSh:{parent:'spineCtrl',minRot:-70,maxRot:70,radius:55},flEl:{parent:'flSh',minRot:-20,maxRot:110,radius:45},flHo:{parent:'flEl',minRot:-45,maxRot:45,radius:35},
    frSh:{parent:'spineCtrl',minRot:-70,maxRot:70,radius:55},frEl:{parent:'frSh',minRot:-20,maxRot:110,radius:45},frHo:{parent:'frEl',minRot:-45,maxRot:45,radius:35},
    blSh:{parent:'hip',minRot:-70,maxRot:70,radius:55},blEl:{parent:'blSh',minRot:-110,maxRot:25,radius:45},blHo:{parent:'blEl',minRot:-45,maxRot:45,radius:35},
    brSh:{parent:'hip',minRot:-70,maxRot:70,radius:55},brEl:{parent:'brSh',minRot:-110,maxRot:25,radius:45},brHo:{parent:'brEl',minRot:-45,maxRot:45,radius:35},
    tail1:{parent:'hip',minRot:-80,maxRot:80,radius:35},tail2:{parent:'tail1',minRot:-80,maxRot:80,radius:30}
  };
  for(const k of Object.keys(bones)){const b=bones[k];const a=j[b.parent];if(a&&j[k])b.len=Math.hypot(a.x-j[k].x,a.y-j[k].y)||40;}
  pose.j=j;pose.bones=bones;return pose;};
const cpins=p=>p?Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{x:v.x,y:v.y}])):null;
const cpole=(p,j)=>{
  const d={lEl:1,rEl:1,lKn:1,rKn:1};
  const fromP=(k)=>{ if(!p||typeof p!=='object') return null; const v=p[k]; return (v===-1||v==='-1'||v===false)?-1:((v===1||v==='1'||v===true)?1:null); };
  const keys=['lEl','rEl','lKn','rKn'];
  // Geometry is the source of truth: a visible bend direction must match the
  // stored pole flag, otherwise the next IK drag snaps the limb across the body.
  if(j){ const map={lEl:['lSh','lEl','lHa'],rEl:['rSh','rEl','rHa'],lKn:['hip','lKn','lFo'],rKn:['hip','rKn','rFo']}; for(const k of keys){ const [A,B,C]=map[k], a=j[A], b=j[B], c=j[C]; if(a&&b&&c){ const dx=c.x-a.x, dy=c.y-a.y; const cross=dx*(b.y-a.y)-dy*(b.x-a.x); if(Math.abs(cross)>0.001){ d[k]=cross>0?1:-1; continue; } } const fp=fromP(k); if(fp!==null) d[k]=fp; } return d; }
  for(const k of keys){ const fp=fromP(k); if(fp!==null) d[k]=fp; }
  return d;
};
const rigCopy=r=>{const o={stroke:r.stroke,width:r.width,head:r.head,scale:r.scale||1,stretch:r.stretch??1,armStretch:r.armStretch??1,legStretch:r.legStretch??1,squashX:r.squashX??1,facing:r.facing,pins:cpins(r.pins),pole:cpole(r.pole,r.j),j:Object.fromEntries(Object.entries(r.j||{}).map(([k,v])=>[k,{x:v.x,y:v.y}])),prop:r.prop?{...r.prop}:null}; if(r.template)o.template=r.template; if(r.bones&&typeof r.bones==='object'){ o.bones=JSON.parse(JSON.stringify(r.bones)); } if(r.poleTargets&&typeof r.poleTargets==='object'){ o.poleTargets=JSON.parse(JSON.stringify(r.poleTargets)); } if(r.j&&r.j.spineCtrl&&!o.j.spineCtrl){o.j.spineCtrl={x:r.j.spineCtrl.x,y:r.j.spineCtrl.y}} return o};
// Pose interpolation that preserves bone lengths and sweeps limbs by angle
// (a straight per-joint X/Y lerp shortens/lengthens bones and makes limbs rubbery).
const rigLerp=(a,b,t)=>{
  t=Math.max(0,Math.min(1,+t||0)); if(!b) b=a;
  const o=rigCopy(a), aj=a.j||{}, bj=b.j||{};
  const handled={};
  const lin=(k)=>{ const pa=aj[k], pb=bj[k]||pa; if(pa) o.j[k]={x:pa.x+(pb.x-pa.x)*t, y:pa.y+(pb.y-pa.y)*t}; else if(bj[k]) o.j[k]={x:bj[k].x,y:bj[k].y}; handled[k]=1; };
  const follow=(root,k)=>{
    const ra=aj[root], ka=aj[k]; if(!ra||!ka){ handled[k]=1; return; }
    const rb=bj[root]||ra, kb=bj[k]||ka;
    const lenA=Math.hypot(ka.x-ra.x,ka.y-ra.y), lenB=Math.hypot(kb.x-rb.x,kb.y-rb.y);
    const len=lenA+(lenB-lenA)*t;
    const angA=Math.atan2(ka.y-ra.y, ka.x-ra.x), angB=Math.atan2(kb.y-rb.y, kb.x-rb.x);
    let da=angB-angA; while(da>Math.PI)da-=Math.PI*2; while(da<-Math.PI)da+=Math.PI*2;
    const ang=angA+da*t; const R=o.j[root]; if(!R){ handled[k]=1; return; }
    o.j[k]={x:R.x+Math.cos(ang)*len, y:R.y+Math.sin(ang)*len};
    handled[k]=1;
  };
  const followSeg=(root,k)=>{ if(aj[root]&&aj[k]&&bj[root]&&bj[k]) follow(root,k); else lin(k); };
  // Humanoid skeleton: spine, shoulders, arms, legs
  if(aj.hip){
    lin('hip');
    if(aj.spineCtrl&&bj.spineCtrl){ follow('hip','spineCtrl'); followSeg('spineCtrl','neck'); }
    else followSeg('hip','neck');
    followSeg('neck','head');
  } else if(aj.head) lin('head');
  ['lSh','rSh'].forEach(k=>{ if(aj[k]||bj[k]) followSeg('neck',k); });
  [['lSh','lEl','lHa'],['rSh','rEl','rHa'],['hip','lKn','lFo'],['hip','rKn','rFo']].forEach(([r,mid,end])=>{ if(aj[mid]||bj[mid]){ followSeg(r,mid); followSeg(mid,end); } });
  // Custom template bones (quadruped etc.) also preserve their bone length/angle
  const bones=bj.bones||aj.bones||{};
  for(const name of Object.keys(bones)){ const par=bones[name]&&bones[name].parent; if(par&&aj[par]&&aj[name]&&o.j[par]&&!handled[name]) follow(par,name); }
  // Any remaining custom joints interpolate linearly (legacy behaviour)
  const keys=new Set([...Object.keys(aj),...Object.keys(bj)]);
  for(const k of keys){ if(handled[k]) continue; if(o.j[k]&&aj[k]&&bj[k]){ o.j[k]={x:aj[k].x+(bj[k].x-aj[k].x)*t, y:aj[k].y+(bj[k].y-aj[k].y)*t}; } else if(!o.j[k]&&bj[k]){ o.j[k]={x:bj[k].x,y:bj[k].y}; } }
  const lerpN=(x,y,d)=> (x??d)+((y??d)-(x??d))*t;
  o.stroke=b.stroke||a.stroke; o.width=b.width||a.width; o.head=b.head||a.head;
  o.scale=lerpN(a.scale,b.scale,1); o.stretch=lerpN(a.stretch,b.stretch,1);
  o.armStretch=lerpN(a.armStretch,b.armStretch,1); o.legStretch=lerpN(a.legStretch,b.legStretch,1); o.squashX=lerpN(a.squashX,b.squashX,1);
  if(b.facing!==undefined||a.facing!==undefined) o.facing=lerpN(a.facing,b.facing,1);
  o.pins=cpins(b.pins||a.pins);
  if(b.bones||a.bones) o.bones=JSON.parse(JSON.stringify(b.bones||a.bones));
  const _tpl=b.template||a.template; if(_tpl)o.template=_tpl;
  const _pt=b.poleTargets||a.poleTargets; if(_pt)o.poleTargets=JSON.parse(JSON.stringify(_pt));
  o.pole=cpole(null,o.j); // keep bend flags consistent with interpolated geometry
  if(a.prop && b.prop){
    o.prop={...a.prop};
    for(const f of ['rot','size']) if(typeof a.prop[f]==='number' && typeof b.prop[f]==='number') o.prop[f]=a.prop[f]+(b.prop[f]-a.prop[f])*t;
    if(t>=0.5 && b.prop.flip!==undefined) o.prop.flip=b.prop.flip;
    if(t>=0.5 && b.prop.socket) o.prop.socket=b.prop.socket;
  } else if(!o.prop && b.prop) o.prop={...b.prop};
  return o;
};
const isRig=i=>LM[i]&&(LM[i].type==='rig'||LM[i].type==='bone');
function rigPoseFor(fi,li){const L=LM[li];if(!L||(L.type!=='rig'&&L.type!=='bone'))return null;fi=Math.max(0,Math.floor(+fi||0));const f=frames[fi];if(f&&f.rig&&f.rig[li])return f.rig[li]; // find nearest previous key
for(let i=fi-1;i>=0;i--){if(frames[i]&&frames[i].rig&&frames[i].rig[li])return frames[i].rig[li]}
return L.rig}
function setRigPose(fi,li,pose){if(!frames[fi].rig)frames[fi].rig={};frames[fi].rig[li]=rigCopy(pose)}
function ensureRigFrame(f){if(!f.rig)f.rig={};LM.forEach((m,i)=>{if((m.type==='rig'||m.type==='bone')&&!f.rig[i])f.rig[i]=rigCopy(m.rig)})}
const newFrame=()=>{const f={c:LM.map(mk),h:window.__upgradeHold?window.__upgradeHold():1,v:{},rig:{}};LM.forEach((m,i)=>{if((m.type==='rig'||m.type==='bone'))f.rig[i]=rigCopy(m.rig)});return f};frames.push(newFrame());
// Tool rail order follows a drawing -> paint/erase -> select/transform -> rig -> light workflow
const TOOLS=[['vec','Vector','V'],['width','Width','W'],['brush','Brush','B'],['eyedrop','Eyedrop','J'],['ink','Ink','K'],['line','Line','L'],['rect','Box','R'],['ell','Ellipse','O'],['curve','Curve','C'],['text','Text','X'],['fill','Fill','G'],['eraser','Eraser','E'],['lasso','Lasso','A'],['crop','Crop','Q'],['move','Move','M'],['rot','Rotate','T'],['scl','Scale','S'],['stamp','Stamp','P'],['bone','Bone','U'],['beam','Beam','Y']];
const TOOL_GROUP_STARTS={fill:1,lasso:1,bone:1,beam:1};
$('tools').innerHTML=TOOLS.map(t=>`<button class="tb${TOOL_GROUP_STARTS[t[0]]?' grp':''}" data-t="${t[0]}">${t[1]}<i>${t[2]}</i></button>`).join('');
const SW_BASE=['#16202b','#ffffff','#e5484d','#f5a524','#f7d84a','#46a758','#3e9fe8','#6e56cf','#ff8fb1','#8b5e3c','#8d99a6','#2fd1c5'];
function _swNorm(c){ c=(c||'').toLowerCase(); return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c)?c:''; }
function swSaved(){ try{ const a=JSON.parse(localStorage.getItem('fb.swatches')||'[]'); return Array.isArray(a)?a.map(_swNorm).filter(Boolean).slice(0,24):[]; }catch(_){ return []; } }
function swSave(list){ try{ localStorage.setItem('fb.swatches', JSON.stringify(list.map(_swNorm).filter(Boolean).slice(0,24))); }catch(_){} }
function swRecent(){ try{ const a=JSON.parse(localStorage.getItem('fb.recentColors')||'[]'); return Array.isArray(a)?a.map(_swNorm).filter(Boolean).slice(0,12):[]; }catch(_){ return []; } }
function swRecentSave(list){ try{ localStorage.setItem('fb.recentColors', JSON.stringify(list.map(_swNorm).filter(Boolean).slice(0,12))); }catch(_){} }
function swRecentAdd(c){ c=_swNorm(c); if(!c) return; const list=swRecent().filter(x=>x!==c); list.unshift(c); swRecentSave(list); swRenderRecent(); }
function swApplyColor(c,silent){ c=_swNorm(c); if(!c) return false; color=c; const col=$('col'); if(col) col.value=c; swRecentAdd(c); if(!silent && typeof window.__updateBrushCursor==='function'){ try{ window.__updateBrushCursor(); }catch(_){} } return true; }
window.__swRecentAdd=swRecentAdd;
window.__swApplyColor=swApplyColor;
function swRenderRecent(){ const el=$('swRecent'); if(!el) return; el.innerHTML=''; swRecent().forEach(c=>{const s=document.createElement('span');s.style.background=c;s.title=c+' (click to use)';s.onclick=()=>{swApplyColor(c);}; el.append(s);}); }
function swPalettes(){ return Array.isArray(window.__colorPalettes)?window.__colorPalettes:[]; }
function swPalettesSave(arr){ window.__colorPalettes=Array.isArray(arr)?arr.filter(p=>p&&typeof p.name==='string').map(p=>({name:String(p.name).slice(0,40), colors:(Array.isArray(p.colors)?p.colors:[]).map(_swNorm).filter(Boolean).slice(0,32)})).slice(0,40):[]; swRenderPalettes(); }
function swDefaultPalettes(){ return [
  {name:'Classic', colors:['#16202b','#ffffff','#e5484d','#f5a524','#f7d84a','#46a758','#3e9fe8','#6e56cf','#ff8fb1','#8b5e3c','#8d99a6','#2fd1c5']},
  {name:'Skin tones', colors:['#fce5d8','#f7c6a3','#e8a87c','#d08b5b','#a8683a','#7a4a2a','#4a2d1a','#2d1a10']},
  {name:'Nature', colors:['#0b3d2e','#1a6b4a','#46a758','#a3d977','#f7d84a','#6b4f2a','#87ceeb','#f0f7ff']}
]; }
window.__ensureDefaultPalettes=()=>{ if(swPalettes().length) return; window.__colorPalettes=swDefaultPalettes(); swRenderPalettes(); };
function swRenderPalettes(){ const sel=$('swPalSel'); if(!sel) return; if(!swPalettes().length) window.__colorPalettes=swDefaultPalettes(); const cur=sel.value; sel.innerHTML='<option value="">Saved palettes...</option>'+swPalettes().map((p,i)=>`<option value="${i}">${String(p.name).replace(/</g,'&lt;')}</option>`).join(''); if(cur && sel.querySelector(`option[value="${CSS.escape(cur)}"]`)) sel.value=cur; }
window.__getColorPalettes=()=>swPalettes();
window.__setColorPalettes=(arr)=>swPalettesSave(arr||[]);
/* Named saved styles (queue 38 pass 1): capture color + brush/tool/text settings and re-apply them
   across tools from one select. Stored in project JSON (`styles`) and the palette export bundle. */
const STYLE_FIELDS=[['col','color'],['sz','number'],['sm','number'],['brushPressure','select'],['brushTaper','select'],['drawMode','select'],['eraseMode','select'],['txtFont','select'],['txtSize','number'],['txtOutline','checkbox'],['txtAlign','select'],['txtLH','number'],['txtOp','number'],['txtDynamic','checkbox'],['txtSpacing','number'],['txtFill','color'],['txtStroke','color']];
function styleCleanSettings(src){ src=(src&&typeof src==='object')?src:{}; const out={}; STYLE_FIELDS.forEach(([id,kind])=>{ const v=src[id]; if(v===undefined||v===null) return; if(kind==='checkbox') out[id]=!!v; else if(kind==='number'){ const n=+v; if(Number.isFinite(n)) out[id]=n; } else out[id]=String(v).slice(0,80); }); return out; }
function styleList(){ const a=Array.isArray(window.__stylePresets)?window.__stylePresets:[]; return a; }
function styleSaveList(arr){ window.__stylePresets=Array.isArray(arr)?arr.filter(p=>p&&typeof p.name==='string'&&p.name.trim()&&p.settings&&typeof p.settings==='object').map(p=>({name:String(p.name).trim().slice(0,40),settings:styleCleanSettings(p.settings)})).slice(0,60):[]; styleRender(); }
function styleCapture(){ const out={}; STYLE_FIELDS.forEach(([id,kind])=>{ const el=$(id); if(!el) return; if(kind==='checkbox') out[id]=!!el.checked; else if(kind==='number'){ const n=+el.value; if(Number.isFinite(n)) out[id]=n; } else out[id]=String(el.value||''); }); return out; }
function styleApply(name){ const p=styleList().find(x=>x.name===name); if(!p) return false; const st=styleCleanSettings(p.settings); STYLE_FIELDS.forEach(([id,kind])=>{ if(!(id in st)) return; const el=$(id); if(!el) return; if(kind==='checkbox') el.checked=!!st[id]; else el.value=String(st[id]); }); if('col' in st) swApplyColor(st.col); if('sz' in st){ size=+st.sz||size; const v=$('szv'); if(v) v.textContent=String(size); if(typeof window.__updateBrushCursor==='function'){ try{ window.__updateBrushCursor(); }catch(_){} } } if('sm' in st){ smooth=(+st.sm||0)/100; } if(typeof flash==='function') flash('Style applied: '+name); return true; }
function styleRender(){ const sel=$('styleSel'); if(!sel) return; const cur=sel.value; sel.innerHTML='<option value="">Saved styles...</option>'+styleList().map((p,i)=>`<option value="${i}">${String(p.name).replace(/</g,'&lt;')}</option>`).join(''); if(cur && sel.querySelector(`option[value="${CSS.escape(cur)}"]`)) sel.value=cur; }
window.__getStylePresets=()=>styleList().map(p=>({name:p.name,settings:styleCleanSettings(p.settings)}));
window.__setStylePresets=(arr)=>styleSaveList(arr||[]);
window.__styleCapture=styleCapture; window.__styleApply=styleApply;
$('styleSel') && ($('styleSel').onchange=e=>{ const i=+e.target.value; const p=styleList()[i]; if(p) styleApply(p.name); });
$('styleSave') && ($('styleSave').onclick=()=>{ const name=prompt('Style name:', 'Style '+(styleList().length+1)); if(!name) return; const st=styleCapture(); const arr=styleList().slice(); const ex=arr.findIndex(p=>p.name===name.trim().slice(0,40)); const entry={name:name.trim().slice(0,40),settings:st}; if(ex>=0) arr[ex]=entry; else arr.push(entry); styleSaveList(arr); const sel=$('styleSel'); if(sel){ const i=styleList().findIndex(p=>p.name===entry.name); if(i>=0) sel.value=String(i); } if(typeof save==='function') save(); if(typeof flash==='function') flash('Style saved: '+entry.name); });
$('styleDel') && ($('styleDel').onclick=()=>{ const sel=$('styleSel'); const i=+(sel&&sel.value); const arr=styleList().slice(); if(!arr[i]) return flash('Pick a saved style'); const name=arr[i].name; arr.splice(i,1); styleSaveList(arr); if(sel) sel.value=''; if(typeof save==='function') save(); if(typeof flash==='function') flash('Deleted style: '+name); });
function swRemoveSaved(c){ c=_swNorm(c); if(!c) return false; const list=swSaved(); if(!list.includes(c)) return false; swSave(list.filter(x=>x!==c)); swRender(); if(typeof flash==='function') flash('Swatch removed: '+c); return true; }
window.__swRemoveSaved=swRemoveSaved;
function swRender(){ const sw=$('sw'); if(!sw) return; sw.innerHTML=''; const saved=swSaved(); [...SW_BASE, ...saved].forEach(c=>{const s=document.createElement('span');s.style.background=c;const isSaved=saved.includes(c);s.title=c+(isSaved?' (right-click to remove)':' (click to use)');s.onclick=()=>{swApplyColor(c);}; if(isSaved){s.oncontextmenu=e=>{e.preventDefault(); swRemoveSaved(c);};} sw.append(s);}); swRenderRecent(); swRenderPalettes(); styleRender(); }
swRender();
window.__ensureDefaultPalettes && window.__ensureDefaultPalettes();
const _col=$('col'); if(_col) _col.oninput=e=>{ color=e.target.value; swRecentAdd(color); };
['txtFill','txtStroke'].forEach(id=>{ const el=$(id); if(el && el.addEventListener) el.addEventListener('input',()=>{ try{ swRecentAdd(el.value); }catch(_){} }); });
$('swAdd') && ($('swAdd').onclick=()=>{ const c=_swNorm(color); if(!c) return; const list=swSaved(); if(!list.includes(c) && !SW_BASE.includes(c)){ list.unshift(c); swSave(list); swRender(); swRecentAdd(c); if(typeof flash==='function') flash('Color saved to palette'); } else { swRecentAdd(c); if(typeof flash==='function') flash('Color already in palette'); } });
$('swClear') && ($('swClear').onclick=()=>{ swSave([]); swRender(); if(typeof flash==='function') flash('Saved palette colors cleared'); });
$('swPalSave') && ($('swPalSave').onclick=()=>{ const name=prompt('Palette name:', 'Palette '+(swPalettes().length+1)); if(!name) return; const colors=[...new Set([...swSaved(), ...swRecent(), _swNorm(color)].filter(Boolean))]; const arr=swPalettes().slice(); const ex=arr.find(p=>p.name===name); if(ex) ex.colors=colors; else arr.push({name:name.slice(0,40), colors}); swPalettesSave(arr); const sel=$('swPalSel'); if(sel){ const i=arr.findIndex(p=>p.name===name); if(i>=0) sel.value=String(i);} if(typeof save==='function') save(); if(typeof flash==='function') flash('Saved palette: '+name); });
$('swPalDel') && ($('swPalDel').onclick=()=>{ const sel=$('swPalSel'); const i=+(sel&&sel.value); const arr=swPalettes().slice(); if(!arr[i]) return flash('Pick a saved palette'); const name=arr[i].name; arr.splice(i,1); swPalettesSave(arr); if(typeof save==='function') save(); if(typeof flash==='function') flash('Deleted palette: '+name); });
$('swPalSel') && ($('swPalSel').onchange=()=>{ const i=+($('swPalSel').value); const p=swPalettes()[i]; if(!p) return; swSave((p.colors||[]).filter(c=>!SW_BASE.includes(c))); swRender(); if(typeof flash==='function') flash('Loaded palette: '+p.name); });

$('swPalExport') && ($('swPalExport').onclick=()=>{
  const data = {version:1, type:'flipbook-palettes', exportedAt:new Date().toISOString(), palettes:swPalettes(), recent:swRecent(), swatches:swSaved(), styles:styleList()};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='flipbook-palettes.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  if(typeof flash==='function') flash('Palettes exported');
});
$('swPalImport') && ($('swPalImport').onclick=()=>{ const f=$('swPalFile'); if(f) f.click(); });
$('swPalFile') && ($('swPalFile').addEventListener('change', async e=>{
  const f=e.target.files&&e.target.files[0]; e.target.value=''; if(!f) return;
  try{
    const raw=JSON.parse(await f.text());
    const incoming = Array.isArray(raw) ? raw : (Array.isArray(raw.palettes)?raw.palettes : (Array.isArray(raw.colors)?[{name:raw.name||'Imported', colors:raw.colors}] : []));
    const arr=swPalettes().slice();
    incoming.forEach(p=>{
      if(!p) return;
      const name=String(p.name||('Imported '+(arr.length+1))).slice(0,40);
      const colors=(Array.isArray(p.colors)?p.colors:[]).map(_swNorm).filter(Boolean).slice(0,32);
      if(!colors.length) return;
      const ex=arr.find(x=>x.name===name); if(ex) ex.colors=[...new Set([...(ex.colors||[]), ...colors])].slice(0,32); else arr.push({name,colors});
    });
    // also merge top-level swatches/recent if present
    if(Array.isArray(raw.swatches)) swSave([...new Set([...swSaved(), ...raw.swatches.map(_swNorm).filter(Boolean)])].slice(0,24));
    if(Array.isArray(raw.recent)) { raw.recent.map(_swNorm).filter(Boolean).slice(0,12).reverse().forEach(c=>swRecentAdd(c)); }
    let styleCount=0;
    const incomingStyles=Array.isArray(raw.styles)?raw.styles:(Array.isArray(raw.stylePresets)?raw.stylePresets:[]);
    if(incomingStyles.length){ const sarr=styleList().slice(); incomingStyles.forEach(p=>{ if(!p||!p.name||!p.settings) return; const name=String(p.name).trim().slice(0,40); const entry={name,settings:styleCleanSettings(p.settings)}; const ex=sarr.findIndex(x=>x.name===name); if(ex>=0) sarr[ex]=entry; else sarr.push(entry); styleCount++; }); styleSaveList(sarr); }
    swPalettesSave(arr); swRender();
    if(typeof save==='function') save(); if(typeof flash==='function') flash('Palettes imported: '+incoming.length+(styleCount?(' · styles: '+styleCount):''));
  }catch(err){ console.error(err); if(typeof flash==='function') flash('Palette import failed'); }
}));
const _sz=$('sz'); if(_sz) _sz.oninput=e=>{size=+e.target.value; const v=$('szv'); if(v) v.textContent=size; if(typeof window.__updateBrushCursor==='function') window.__updateBrushCursor();};
const _sm=$('sm'); if(_sm) _sm.oninput=e=>smooth=e.target.value/100;
// Bone layer tool state (queue 22)
window.__boneTool = "none";         // none|add|move
window.__boneJoints = [];           // [{id, name, parent, x, y, rot, minRot, maxRot}]
window.__boneFK = true;             // true=FK, false=IK

function setTool(t){
  // Accept only known tools; ignore unknown values to avoid stuck UI state.
  const known = (typeof TOOLS!=='undefined' && TOOLS.some(x=>x[0]===t)) || t==='smear';
  if(!known) return;
  if(window.__cancelCurve && tool==='curve' && t!=='curve') window.__cancelCurve();
  tool=t;
  if(window.__flipbookBooted)requestAnimationFrame(()=>render());
  document.querySelectorAll('.tb').forEach(b=>b.classList.toggle('on',b.dataset.t==t));
  const smearBtn=document.getElementById('smearBrushBtn');
  if(smearBtn) smearBtn.classList.toggle('on', t==='smear');
  if(typeof window.__updateBrushCursor==='function') window.__updateBrushCursor();
  if(!(tool==='brush'||tool==='eraser'||tool==='spray'||tool==='line'||tool==='rect'||tool==='circle'||tool==='curve')){ const bc=document.getElementById('brushCursor'); if(bc) bc.style.display='none'; }
}
document.querySelectorAll('.tb').forEach(b=>b.onclick=()=>setTool(b.dataset.t));setTool('brush');
function dismissEmptyHint(){const hint=$('emptyHint');if(hint)hint.classList.add('hidden')}
window.dismissEmptyHint=dismissEmptyHint;
let stretchedJoints=pose=>{
  const j=Object.fromEntries(Object.entries(pose.j).map(([k,v])=>[k,{x:v.x,y:v.y}]));
  const stretch=pose.stretch??1;
  if(stretch===1)return j;
  const applyStretch=(base,end)=>{ if(!base||!end)return;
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
// Shared rig geometry helpers (used by canvas renderer and SVG exporter).
function rigTorsoShape(j){
  if(!j||!j.neck||!j.hip) return null;
  const shw=(j.lSh&&j.rSh)?Math.hypot(j.rSh.x-j.lSh.x,j.rSh.y-j.lSh.y):0;
  const hw=Math.max(16,Math.min(60,shw*0.62||42));
  let ax=j.hip.x-j.neck.x, ay=j.hip.y-j.neck.y; const al=Math.hypot(ax,ay)||1;
  const px=-(ay/al), py=ax/al;
  const wTop=hw*0.5, wBot=hw*0.30;
  return {cxT:j.neck.x,cyT:j.neck.y,cxB:j.hip.x,cyB:j.hip.y,px,py,wTop,wBot,
    tl:{x:j.neck.x+px*wTop,y:j.neck.y+py*wTop}, tr:{x:j.neck.x-px*wTop,y:j.neck.y-py*wTop},
    br:{x:j.hip.x-px*wBot,y:j.hip.y-py*wBot}, bl:{x:j.hip.x+px*wBot,y:j.hip.y+py*wBot}};
}
function rigLimbSeg(a,b,wA,wB){
  const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;
  const nx=-dy/l,ny=dx/l,hA=wA/2,hB=wB/2;
  return [
    {x:a.x+nx*hA,y:a.y+ny*hA},
    {x:b.x+nx*hB,y:b.y+ny*hB},
    {x:b.x-nx*hB,y:b.y-ny*hB},
    {x:a.x-nx*hA,y:a.y-ny*hA}
  ];
}
// Crisp two-segment limb: two straight tapered bones meeting at a distinct knee/elbow.
function rigLimbOutline(a,b,d,wA,wB){
  const wM=(wA+wB)*0.5*0.92;
  return [rigLimbSeg(a,b,wA,wM), rigLimbSeg(b,d,wM,wB)];
}
function rigLimbMidWidth(wA,wB){ return (wA+wB)*0.5*0.92; }
function drawRig(c,pose,opts={}){
  const j=stretchedJoints(pose),sw=pose.width||6,sc=pose.scale||1;
  const isQuad=pose.template==='quadruped'; const isBones=pose.template==='bones';
  const col=pose.stroke||'#16202b';
  const bone=(a,b)=>{c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()};
  const fillPts=(pts)=>{c.beginPath();c.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)c.lineTo(pts[i].x,pts[i].y);c.closePath();c.fill()};
  // Tapered, jointed limb (thicker at shoulder/hip, thinner at wrist/ankle; crisp knee/elbow angle).
  const limbFill=(a,b,d,wA,wB)=>{
    if(!a||!b||!d)return;
    c.fillStyle=col;
    const segs=rigLimbOutline(a,b,d,wA,wB);
    for(const pts of segs) fillPts(pts);
    const wM=rigLimbMidWidth(wA,wB);
    c.beginPath();c.arc(a.x,a.y,wA/2,0,Math.PI*2);c.fill();
    c.beginPath();c.arc(b.x,b.y,wM/2,0,Math.PI*2);c.fill();
    c.beginPath();c.arc(d.x,d.y,wB/2,0,Math.PI*2);c.fill();
  };
  const smoothPath=(pts)=>{
    c.beginPath();c.moveTo(pts[0].x,pts[0].y);
    for(let i=0;i<pts.length-1;i++){
      const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)],t=0.9;
      c.bezierCurveTo(p1.x+(p2.x-p0.x)/6*t,p1.y+(p2.y-p0.y)/6*t,p2.x-(p3.x-p1.x)/6*t,p2.y-(p3.y-p1.y)/6*t,p2.x,p2.y);
    }
    c.stroke();
  };
  c.save();
  c.lineCap='round';c.lineJoin='round';c.strokeStyle=col;c.lineWidth=sw;
  if(opts.glow||LM.glowTmp){c.shadowColor=opts.glowC||'#7df9ff';c.shadowBlur=opts.glow||8}
  // legs first (under the torso): tapered from hip to ankle
  if(!isQuad&&!isBones){
    if(j.hip&&j.lKn&&j.lFo)limbFill(j.hip,j.lKn,j.lFo,sw*1.18,sw*0.80);
    if(j.hip&&j.rKn&&j.rFo)limbFill(j.hip,j.rKn,j.rFo,sw*1.18,sw*0.80);
  }
  // spine (cubic Bézier with control point)
  if(!isBones&&j.head&&j.neck&&j.spineCtrl&&j.hip){smoothPath([j.head,j.neck,j.spineCtrl,j.hip])}
  // torso silhouette (humanoid only): tapered body from shoulders to hips
  if(!isQuad&&!isBones){
    const t=rigTorsoShape(j);
    if(t){ c.fillStyle=col; fillPts([t.tl,t.tr,t.br,t.bl]);
      c.beginPath();c.arc(t.cxT,t.cyT,t.wTop,0,Math.PI*2);c.fill();
      c.beginPath();c.arc(t.cxB,t.cyB,t.wBot,0,Math.PI*2);c.fill();
    }
  }
  // arms: shoulder connector + tapered curved limb (shoulder -> elbow -> wrist)
  if(!isQuad&&!isBones){
    c.strokeStyle=col;c.lineWidth=sw*0.95;c.fillStyle=col;
    if(j.neck&&j.lSh)bone(j.neck,j.lSh);
    if(j.lSh&&j.lEl&&j.lHa)limbFill(j.lSh,j.lEl,j.lHa,sw*1.02,sw*0.74);
    if(j.neck&&j.rSh)bone(j.neck,j.rSh);
    if(j.rSh&&j.rEl&&j.rHa)limbFill(j.rSh,j.rEl,j.rHa,sw*1.02,sw*0.74);
  }
  // spine control handle (draggable) — isolated so glow stays active on the body
  if((opts.handle||pose.handle)&&j.spineCtrl){c.save();c.shadowBlur=0;c.fillStyle='#ff6b6b';c.strokeStyle='#ff6b6b';c.beginPath();c.arc(j.spineCtrl.x,j.spineCtrl.y,Math.max(4,sw*0.65),0,Math.PI*2);c.fill();c.stroke();c.restore();}
  // feet (rounded shoe shape pointing in the facing direction); skipped when no ankle joint exists
  const facing=(Number.isFinite(+pose.facing)&&+pose.facing!==0)?Math.sign(+pose.facing):(((j.head&&j.hip&&(j.head.x-j.hip.x)>2)?1:((j.head&&j.hip&&(j.hip.x-j.head.x)>2)?-1:1)));
  const fsc=Math.max(0.5,Math.min(2.5,sc||1));
  const drawFoot=(ankle)=>{
    if(!ankle)return;
    const fl=Math.max(10,Math.min(30,sw*1.5))*fsc,fh=Math.max(3,sw*0.55)*fsc;
    const soleY=ankle.y+Math.max(2,sw*0.42);
    c.save();
    c.strokeStyle=pose.stroke||'#16202b';
    c.lineCap='round';c.lineJoin='round';
    c.lineWidth=Math.max(3,sw*0.9);
    c.beginPath();
    c.moveTo(ankle.x-facing*fl*0.24,ankle.y+sw*0.10);
    c.quadraticCurveTo(ankle.x-facing*fl*0.36,soleY,ankle.x-facing*fl*0.06,soleY);
    c.lineTo(ankle.x+facing*fl*0.72,soleY);
    c.quadraticCurveTo(ankle.x+facing*fl*0.98,soleY,ankle.x+facing*fl*0.94,soleY-fh*0.38);
    c.stroke();
    c.restore();
  };
  if(!isQuad&&!isBones){drawFoot(j.lFo);drawFoot(j.rFo);}
  // hands (palm + four fingers + thumb)
  const drawHand=(hand,elbow)=>{
    if(!hand||!elbow)return;
    const dx=hand.x-elbow.x,dy=hand.y-elbow.y,len=Math.hypot(dx,dy)||1;
    const ang=Math.atan2(dy,dx),ux=dx/len,uy=dy/len;
    const hs=Math.max(7,Math.min(20,sw*1.05))*fsc,palmR=hs*0.36;
    const cx=hand.x+ux*hs*0.20,cy=hand.y+uy*hs*0.20;
    c.save();
    c.fillStyle=pose.stroke||'#16202b';
    c.strokeStyle=pose.stroke||'#16202b';
    c.lineCap='round';c.lineJoin='round';
    c.lineWidth=hs*0.58;
    c.beginPath();c.moveTo(hand.x,hand.y);c.lineTo(cx,cy);c.stroke();
    c.beginPath();c.ellipse(cx,cy,palmR*1.14,palmR,ang,0,Math.PI*2);c.fill();
    c.lineWidth=Math.max(1.5,sw*0.30);
    const flens=[0.72,0.95,0.90,0.72];
    for(let i=0;i<4;i++){
      const off=(i-1.5)*0.19,fa=ang+off;
      const fx=cx+Math.cos(fa)*palmR*0.85,fy=cy+Math.sin(fa)*palmR*0.85;
      const tx=fx+Math.cos(fa+off*0.15)*hs*flens[i],ty=fy+Math.sin(fa+off*0.15)*hs*flens[i];
      const m1x=(fx+tx)/2-Math.sin(fa)*hs*0.07,m1y=(fy+ty)/2+Math.cos(fa)*hs*0.07;
      c.beginPath();c.moveTo(fx,fy);c.quadraticCurveTo(m1x,m1y,tx,ty);c.stroke();
    }
    c.lineWidth=Math.max(1.5,sw*0.32);
    const ta=ang-0.95,bx=cx+Math.cos(ang)*palmR*0.35,by=cy+Math.sin(ang)*palmR*0.35;
    const ttx=bx+Math.cos(ta)*hs*0.62,tty=by+Math.sin(ta)*hs*0.62;
    const tmx=(bx+ttx)/2+Math.cos(ta+0.35)*hs*0.12,tmy=(by+tty)/2+Math.sin(ta+0.35)*hs*0.12;
    c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(tmx,tmy,ttx,tty);c.stroke();
    c.restore();
  };
  if(!isQuad&&!isBones){drawHand(j.lHa,j.lEl);drawHand(j.rHa,j.rEl);}
  // head
  if(j.head){
    const hr=12*sc;
    c.beginPath();c.arc(j.head.x,j.head.y,hr,0,Math.PI*2);
    if(pose.head==='ring'){c.stroke()} else {c.fillStyle=pose.stroke||'#16202b';c.fill();c.strokeStyle=pose.stroke||'#16202b';c.stroke()}
  }
  // joints
  const pts=['neck','spineCtrl','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'];
  if(opts.handle){c.save();c.shadowBlur=0;c.fillStyle='#ff6b6b';for(const k of pts){if(!j[k])continue;c.beginPath();c.arc(j[k].x,j[k].y,Math.max(3,sw*0.55),0,Math.PI*2);c.fill()}c.restore()}
  // custom bones (queue 22)
  if(pose.bones && typeof pose.bones==='object'){
    c.save(); c.strokeStyle=pose.stroke||'#16202b'; c.lineWidth=Math.max(2,sw*0.75); c.lineCap='round';
    for(const name of Object.keys(pose.bones)){
      const b=pose.bones[name]; const a=j[b&&b.parent]; const d=j[name];
      if(a&&d){ c.beginPath(); c.moveTo(a.x,a.y); c.lineTo(d.x,d.y); c.stroke(); }
      if(opts.handle && d){ c.beginPath(); c.arc(d.x,d.y,Math.max(3,sw*0.55),0,Math.PI*2); c.fillStyle='#ffb347'; c.fill(); }
    }
    c.restore();
  }
  c.restore();
}
/* Vector SVG output for rig poses (queue 27): mirrors drawRig geometry for preview/PNG/SVG parity. */
function rigPoseToSVG(pose, opts={}){
  if(!pose || !pose.j) return '';
  const esc=(v)=>String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const f=(n)=>Math.round((+n||0)*100)/100;
  const j=stretchedJoints(pose), sw=pose.width||6, sc=pose.scale||1, isQuad=pose.template==='quadruped', isBones=pose.template==='bones';
  const col=esc(pose.stroke||'#16202b');
  const parts=[];
  const line=(a,b,extra='')=>parts.push('<line x1="'+f(a.x)+'" y1="'+f(a.y)+'" x2="'+f(b.x)+'" y2="'+f(b.y)+'" stroke="'+col+'" stroke-width="'+f(sw)+'"'+extra+'/>');
  const polyPath=(pts)=>'M '+pts.map(p=>f(p.x)+' '+f(p.y)).join(' L ')+' Z';
  const limb=(a,b,d,wA,wB)=>{
    if(!a||!b||!d) return;
    for(const pts of rigLimbOutline(a,b,d,wA,wB)) parts.push('<path d="'+polyPath(pts)+'" fill="'+col+'"/>');
    const wM=rigLimbMidWidth(wA,wB);
    parts.push('<circle cx="'+f(a.x)+'" cy="'+f(a.y)+'" r="'+f(wA/2)+'" fill="'+col+'"/>');
    parts.push('<circle cx="'+f(b.x)+'" cy="'+f(b.y)+'" r="'+f(wM/2)+'" fill="'+col+'"/>');
    parts.push('<circle cx="'+f(d.x)+'" cy="'+f(d.y)+'" r="'+f(wB/2)+'" fill="'+col+'"/>');
  };
  // legs under the torso
  if(!isQuad&&!isBones){
    if(j.hip&&j.lKn&&j.lFo) limb(j.hip,j.lKn,j.lFo,sw*1.18,sw*0.80);
    if(j.hip&&j.rKn&&j.rFo) limb(j.hip,j.rKn,j.rFo,sw*1.18,sw*0.80);
  }
  // spine (same cubic smoothing as drawRig smoothPath)
  if(!isBones&&j.head&&j.neck&&j.spineCtrl&&j.hip){
    const pts=[j.head,j.neck,j.spineCtrl,j.hip]; let d='M '+f(pts[0].x)+' '+f(pts[0].y);
    for(let i=0;i<pts.length-1;i++){
      const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)],t=0.9;
      const c1x=p1.x+(p2.x-p0.x)/6*t, c1y=p1.y+(p2.y-p0.y)/6*t;
      const c2x=p2.x-(p3.x-p1.x)/6*t, c2y=p2.y-(p3.y-p1.y)/6*t;
      d+=' C '+f(c1x)+' '+f(c1y)+' '+f(c2x)+' '+f(c2y)+' '+f(p2.x)+' '+f(p2.y);
    }
    parts.push('<path d="'+d+'" fill="none" stroke="'+col+'" stroke-width="'+f(sw)+'" stroke-linecap="round" stroke-linejoin="round"/>');
  }
  if(!isQuad&&!isBones){
    // torso silhouette (matches drawRig)
    const t=rigTorsoShape(j);
    if(t){
      parts.push('<path d="'+polyPath([t.tl,t.tr,t.br,t.bl])+'" fill="'+col+'"/>');
      parts.push('<circle cx="'+f(t.cxT)+'" cy="'+f(t.cyT)+'" r="'+f(t.wTop)+'" fill="'+col+'"/>');
      parts.push('<circle cx="'+f(t.cxB)+'" cy="'+f(t.cyB)+'" r="'+f(t.wBot)+'" fill="'+col+'"/>');
    }
    const shLine=(a,b)=>parts.push('<line x1="'+f(a.x)+'" y1="'+f(a.y)+'" x2="'+f(b.x)+'" y2="'+f(b.y)+'" stroke="'+col+'" stroke-width="'+f(sw*0.95)+'" stroke-linecap="round"/>');
    if(j.neck&&j.lSh) shLine(j.neck,j.lSh);
    if(j.lSh&&j.lEl&&j.lHa) limb(j.lSh,j.lEl,j.lHa,sw*1.02,sw*0.74);
    if(j.neck&&j.rSh) shLine(j.neck,j.rSh);
    if(j.rSh&&j.rEl&&j.rHa) limb(j.rSh,j.rEl,j.rHa,sw*1.02,sw*0.74);
  }
  const facing=(Number.isFinite(+pose.facing)&&+pose.facing!==0)?Math.sign(+pose.facing):(((j.head&&j.hip&&(j.head.x-j.hip.x)>2)?1:((j.head&&j.hip&&(j.hip.x-j.head.x)>2)?-1:1)));
  const fsc=Math.max(0.5,Math.min(2.5,sc||1));
  const foot=(ankle)=>{
    if(!ankle) return;
    const fl=Math.max(10,Math.min(30,sw*1.5))*fsc, fh=Math.max(3,sw*0.55)*fsc, soleY=ankle.y+Math.max(2,sw*0.42)*fsc;
    const d='M '+f(ankle.x-facing*fl*0.24)+' '+f(ankle.y+sw*0.10)+
      ' Q '+f(ankle.x-facing*fl*0.36)+' '+f(soleY)+' '+f(ankle.x-facing*fl*0.06)+' '+f(soleY)+
      ' L '+f(ankle.x+facing*fl*0.72)+' '+f(soleY)+
      ' Q '+f(ankle.x+facing*fl*0.98)+' '+f(soleY)+' '+f(ankle.x+facing*fl*0.94)+' '+f(soleY-fh*0.38);
    parts.push('<path d="'+d+'" fill="none" stroke="'+col+'" stroke-width="'+f(Math.max(3,sw*0.9))+'" stroke-linecap="round" stroke-linejoin="round"/>');
  };
  if(!isQuad&&!isBones){ foot(j.lFo); foot(j.rFo); }
  const hand=(h,elbow)=>{
    if(!h||!elbow) return;
    const dx=h.x-elbow.x, dy=h.y-elbow.y, len=Math.hypot(dx,dy)||1;
    const ang=Math.atan2(dy,dx), ux=dx/len, uy=dy/len;
    const hs=Math.max(7,Math.min(20,sw*1.05))*fsc, palmR=hs*0.36;
    const cx=h.x+ux*hs*0.20, cy=h.y+uy*hs*0.20;
    parts.push('<line x1="'+f(h.x)+'" y1="'+f(h.y)+'" x2="'+f(cx)+'" y2="'+f(cy)+'" stroke="'+col+'" stroke-width="'+f(hs*0.58)+'" stroke-linecap="round"/>');
    parts.push('<ellipse cx="'+f(cx)+'" cy="'+f(cy)+'" rx="'+f(palmR*1.14)+'" ry="'+f(palmR)+'" fill="'+col+'" transform="rotate('+f(ang*180/Math.PI)+' '+f(cx)+' '+f(cy)+')"/>');
    const flens=[0.72,0.95,0.90,0.72];
    for(let i=0;i<4;i++){
      const off=(i-1.5)*0.19, fa=ang+off;
      const fx=cx+Math.cos(fa)*palmR*0.85, fy=cy+Math.sin(fa)*palmR*0.85;
      const tx=fx+Math.cos(fa+off*0.15)*hs*flens[i], ty=fy+Math.sin(fa+off*0.15)*hs*flens[i];
      const m1x=(fx+tx)/2-Math.sin(fa)*hs*0.07, m1y=(fy+ty)/2+Math.cos(fa)*hs*0.07;
      parts.push('<path d="M '+f(fx)+' '+f(fy)+' Q '+f(m1x)+' '+f(m1y)+' '+f(tx)+' '+f(ty)+'" fill="none" stroke="'+col+'" stroke-width="'+f(Math.max(1.5,sw*0.30))+'" stroke-linecap="round"/>');
    }
    const ta=ang-0.95, bx=cx+Math.cos(ang)*palmR*0.35, by=cy+Math.sin(ang)*palmR*0.35;
    const ttx=bx+Math.cos(ta)*hs*0.62, tty=by+Math.sin(ta)*hs*0.62;
    const tmx=(bx+ttx)/2+Math.cos(ta+0.35)*hs*0.12, tmy=(by+tty)/2+Math.sin(ta+0.35)*hs*0.12;
    parts.push('<path d="M '+f(bx)+' '+f(by)+' Q '+f(tmx)+' '+f(tmy)+' '+f(ttx)+' '+f(tty)+'" fill="none" stroke="'+col+'" stroke-width="'+f(Math.max(1.5,sw*0.32))+'" stroke-linecap="round"/>');
  };
  if(!isQuad&&!isBones){ hand(j.lHa,j.lEl); hand(j.rHa,j.rEl); }
  if(j.head){
    const hr=12*sc;
    if(pose.head==='ring') parts.push('<circle cx="'+f(j.head.x)+'" cy="'+f(j.head.y)+'" r="'+f(hr)+'" fill="none" stroke="'+col+'" stroke-width="'+f(sw)+'"/>');
    else parts.push('<circle cx="'+f(j.head.x)+'" cy="'+f(j.head.y)+'" r="'+f(hr)+'" fill="'+col+'" stroke="'+col+'" stroke-width="'+f(sw)+'"/>');
  }
  if(pose.bones && typeof pose.bones==='object'){
    const bsw=Math.max(2,sw*0.75);
    for(const name of Object.keys(pose.bones)){
      const b=pose.bones[name]; const a=j[b&&b.parent]; const d=j[name];
      if(a&&d) parts.push('<line x1="'+f(a.x)+'" y1="'+f(a.y)+'" x2="'+f(d.x)+'" y2="'+f(d.y)+'" stroke="'+col+'" stroke-width="'+f(bsw)+'" stroke-linecap="round"/>');
    }
  }
  return '<g data-rig-vector="1" data-rig-template="'+esc(pose.template||'humanoid')+'" fill="none">'+parts.join('')+'</g>';
}
window.rigPoseToSVG=rigPoseToSVG;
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
/* Text engine helpers (queue 28): dynamic tokens, spacing, text-on-path, shared canvas/SVG layout. */
let _avaTextMeasureCanvas=null;
function avaTextFontCss(t){
  const fs=Math.max(8,Math.min(300,+((t&&t.size)||48)));
  return fs+'px '+((t&&t.font)||'Impact, Arial Black, sans-serif');
}
function avaTextResolve(t, fi, tf){
  const raw=String(t&&t.text!=null?t.text:'');
  if(!t||!t.dynamic) return raw;
  const frame=Math.max(0,Math.floor(typeof fi==='number'&&isFinite(fi)?fi:((typeof cur!=='undefined'&&cur&&+cur.f)||0)));
  const tfloat=(typeof tf==='number'&&isFinite(tf))?tf:frame;
  const total=(typeof frames!=='undefined'&&frames&&frames.length)||1;
  let fps=12; try{ const el=document.getElementById('fps'); fps=Math.max(1,+((el&&el.value)||12)||12); }catch(_){ }
  let sceneName=''; try{ if(typeof SC!=='undefined'&&SC&&SC[si]) sceneName=String(SC[si].n||''); }catch(_){ }
  const frameNo=frame+1, sec=tfloat/fps, mm=Math.floor(sec/60), ss=sec-mm*60;
  const timecode=String(mm).padStart(2,'0')+':'+ss.toFixed(2).padStart(5,'0');
  const map={frame:String(frame),frameno:String(frameNo),frame1:String(frameNo),total:String(total),frames:String(total),fps:String(fps),scene:sceneName,time:sec.toFixed(2),timecode:timecode};
  return raw.replace(/\{\s*(frame|frameNo|frame1|total|frames|fps|scene|time|timecode)\s*\}/gi,(m,k)=>{ const v=map[String(k).toLowerCase()]; return v!=null?v:m; });
}
function avaTextPathKind(t){
  const v=t&&t.textPath;
  if(v==='arcUp'||v==='arcDown'||v==='wave') return v;
  if(v==='custom' && t && Array.isArray(t.textPathPoints) && t.textPathPoints.length>=2){
    const a=t.textPathPoints[0]; const ok=(p)=>Array.isArray(p)?Number.isFinite(+p[0])&&Number.isFinite(+p[1]):(p&&Number.isFinite(+p.x)&&Number.isFinite(+p.y));
    if(ok(a)&&ok(t.textPathPoints[t.textPathPoints.length-1])) return 'custom';
  }
  return '';
}
function avaTextSpacing(t){
  const fs=Math.max(8,Math.min(300,+((t&&t.size)||48)));
  const v=+(t&&t.spacing)||0;
  return Math.max(-fs*0.4,Math.min(fs*2,v));
}
function avaTextMeasureCtx(t){
  if(!_avaTextMeasureCanvas){ _avaTextMeasureCanvas=document.createElement('canvas'); _avaTextMeasureCanvas.width=8; _avaTextMeasureCanvas.height=8; }
  const c=_avaTextMeasureCanvas.getContext('2d');
  c.font=avaTextFontCss(t);
  return c;
}
function avaTextPathPoint(kind, t, off, totalWidth, lineIndex){
  const Wc=(typeof W!=='undefined'&&+W)?+W:960, Hc=(typeof H!=='undefined'&&+H)?+H:540;
  const fs=Math.max(8,Math.min(300,+((t&&t.size)||48)));
  const lh=(+((t&&t.lineHeight)||1.2))*fs;
  const bx=(t&&+t.x)||0, by=((t&&+t.y)||0)+(lineIndex||0)*lh;
  if(kind==='custom'){
    let pt={x:0,y:0,rot:0};
    try{ if(window.AvaTextAnim&&window.AvaTextAnim.pathPoint) pt=window.AvaTextAnim.pathPoint((t&&t.textPathPoints)||[],off,totalWidth); }catch(_){ }
    return {x:bx+(+pt.x||0), y:by+(+pt.y||0), rot:(+pt.rot||0)};
  }
  if(kind==='wave'){
    const amp=Math.max(10,Math.min(90,fs*0.38)), k=2*Math.PI/Math.max(70,fs*4.4);
    return {x:bx+off, y:by+Math.sin(off*k)*amp, rot:Math.atan2(Math.cos(off*k)*amp*k,1)};
  }
  const R=Math.max(40,Math.min(Wc,Hc)*0.34), span=Math.PI*1.15;
  const scale=(totalWidth>R*span && totalWidth>1)?(R*span/totalWidth):1;
  const th=(off*scale)/R;
  if(kind==='arcDown') return {x:bx+R*Math.sin(th), y:by-R+R*Math.cos(th), rot:-th};
  return {x:bx+R*Math.sin(th), y:by+R-R*Math.cos(th), rot:th};
}
function avaTextCharLayout(t, line, lineIndex){
  const c=avaTextMeasureCtx(t), fs=Math.max(8,Math.min(300,+((t&&t.size)||48))), spacing=avaTextSpacing(t), kind=avaTextPathKind(t);
  const text=String(line==null?'':line);
  const total=Math.max(0,c.measureText(text).width+spacing*Math.max(0,text.length-1));
  const chars=[]; let prefix='';
  for(let i=0;i<text.length;i++){
    const ch=text[i], preW=c.measureText(prefix).width, next=prefix+ch, nextW=c.measureText(next).width;
    const adv=nextW-preW, cx=preW+spacing*i+adv/2-total/2;
    let pt={x:0,y:0,rot:0};
    if(kind) pt=avaTextPathPoint(kind,t,cx,total,lineIndex||0);
    chars.push({ch:ch,x:pt.x,y:pt.y,rot:pt.rot,w:adv,cx:cx});
    prefix=next;
  }
  return {chars:chars,total:total,spacing:spacing,size:fs,kind:kind,font:avaTextFontCss(t)};
}
function avaDrawTextObject(c,t,opts){
  opts=opts||{};
  if(!c||!t) return;
  const fi=(opts.fi!=null)?+opts.fi:((typeof cur!=='undefined'&&cur&&+cur.f)||0);
  const tf=(opts.tf!=null)?+opts.tf:fi;
  const content=avaTextResolve(t,fi,tf);
  const lines=content.split(/\n/);
  const fs=Math.max(8,Math.min(300,+t.size||48));
  const lh=(+t.lineHeight||1.2)*fs;
  const spacing=avaTextSpacing(t), kind=avaTextPathKind(t);
  const op=Math.max(0,Math.min(1,(t.opacity==null?1:+t.opacity)));
  c.save();
  const baseAlpha=(opts.baseAlpha!=null?+opts.baseAlpha:1)*op;
  c.globalAlpha=baseAlpha;
  c.fillStyle=t.color||'#16202b';
  c.strokeStyle=t.stroke||'#000';
  c.lineWidth=Math.max(1,fs*(t.outline?0.08:0.05));
  c.font=avaTextFontCss(t);
  c.lineCap='round'; c.lineJoin='round';
  const _ta=(typeof window!=='undefined'&&window.AvaTextAnim)?window.AvaTextAnim:null;
  const _anim=_ta?_ta.animSettings(t):{mode:''};
  const _animOn=!!_anim.mode;
  const _state=(idx,total)=>_ta?_ta.charState(t,tf,idx,total):null;
  if(kind){
    c.textAlign='center'; c.textBaseline='middle';
    const all=[]; let gi=0;
    lines.forEach((ln,li)=>{ const lay=avaTextCharLayout(t,ln,li); for(const ch of lay.chars){ ch._gi=gi++; all.push(ch); } gi++; });
    const pass=(stroke)=>{ for(const ch of all){ if(!ch.ch||!ch.ch.trim()) continue; const st=_animOn?_state(ch._gi,all.length):null; if(st&&(!st.visible||st.alpha<=0.001)) continue; c.save(); if(st) c.globalAlpha=baseAlpha*st.alpha; c.translate(ch.x+(st?st.dx:0),ch.y+(st?st.dy:0)); c.rotate(ch.rot+(st?st.rot:0)); if(st) c.scale(st.scale||1,st.scale||1); if(stroke) c.strokeText(ch.ch,0,0); else c.fillText(ch.ch,0,0); c.restore(); } };
    if(t.outline) pass(true);
    pass(false);
  } else if(_animOn){
    c.textAlign='center'; c.textBaseline='middle';
    const lays=lines.map((ln,li)=>avaTextCharLayout(t,ln,li));
    const totalChars=lines.reduce((n,ln)=>n+ln.length+1,0);
    const x0=+t.x||0, y0=+t.y||0, al=t.align||'left';
    const lineX=(total)=> al==='center'?(x0-total/2):(al==='right'?(x0-total):x0);
    const pass=(stroke)=>{ let gi=0; lays.forEach((lay,li)=>{ const sx=lineX(lay.total), cy=y0+li*lh+fs*0.5; for(const ch of lay.chars){ const g=gi++; if(!ch.ch||ch.ch==='\n'||!ch.ch.trim()) continue; const st=_state(g,totalChars); if(st&&(!st.visible||st.alpha<=0.001)) continue; const px=sx+ch.cx+lay.total/2; c.save(); if(st) c.globalAlpha=baseAlpha*st.alpha; c.translate(px+(st?st.dx:0),cy+(st?st.dy:0)); if(st) c.rotate(st.rot); if(st) c.scale(st.scale||1,st.scale||1); if(stroke) c.strokeText(ch.ch,0,0); else c.fillText(ch.ch,0,0); c.restore(); } gi++; }); };
    if(t.outline) pass(true);
    pass(false);
  } else if(Math.abs(spacing)>0.001){
    c.textAlign='left'; c.textBaseline='top';
    const lays=lines.map((ln,li)=>avaTextCharLayout(t,ln,li));
    const x0=+t.x||0, y0=+t.y||0, al=t.align||'left';
    const lineX=(total)=> al==='center'?(x0-total/2):(al==='right'?(x0-total):x0);
    const pass=(stroke)=>{ lays.forEach((lay,li)=>{ const sx=lineX(lay.total), y=y0+li*lh; for(const ch of lay.chars){ if(!ch.ch || ch.ch==='\n') continue; const px=sx+ch.cx+lay.total/2; if(stroke) c.strokeText(ch.ch,px,y); else c.fillText(ch.ch,px,y); } }); };
    if(t.outline) pass(true);
    pass(false);
  } else {
    c.textBaseline='top'; c.textAlign=t.align||'left';
    lines.forEach((ln,i)=>{ const y=(+t.y||0)+i*lh; if(t.outline) c.strokeText(ln,+t.x||0,y); c.fillText(ln,+t.x||0,y); });
  }
  c.restore();
}
/* ------------------------------ Per-layer filter stack (queue 29) ------------------------------ */
const FX_STACK_DEFAULTS={
  blur:{r:6}, chroma:{shift:3}, adjust:{sat:100,hue:0,bri:100,con:100,inv:false},
  glow:{r:18,color:'#7df9ff',passes:1}, shadow:{dx:6,dy:6,blur:5,color:'#000000',alpha:0.6},
  bevel:{size:2,hi:'#ffffff',lo:'#000000'}, gglow:{r:18,c1:'#7df9ff',c2:'#ff5fc7'},
  tint:{color:'#ff6600',amt:50}, advcolor:{rm:1,gm:1,bm:1,am:1,ro:0,go:0,bo:0,ao:0},
  mblur:{amt:8,angle:0}
};
const FX_STACK_LABELS={blur:'Blur',chroma:'Chroma',adjust:'Color adjust',glow:'Glow',shadow:'Drop shadow',bevel:'Bevel',gglow:'Gradient glow',tint:'Tint',advcolor:'Advanced color',mblur:'Motion blur'};
function fxClampNum(v,min,max,def){const n=+v;return Number.isFinite(n)?Math.max(min,Math.min(max,n)):def;}
function fxColor(v,def){v=String(v||'');if(/^#[0-9a-f]{6}$/i.test(v))return v.toLowerCase();if(/^#[0-9a-f]{3}$/i.test(v))return ('#'+v[1]+v[1]+v[2]+v[2]+v[3]+v[3]).toLowerCase();return def;}
function fxNormalizeItem(it,idx){
  if(!it||typeof it!=='object')return null;
  const type=String(it.type||''),d=FX_STACK_DEFAULTS[type];if(!d)return null;
  const o={id:String(it.id||('fx_'+type+'_'+(idx||0))),type,on:it.on!==false};
  if(type==='blur')o.r=fxClampNum(it.r,0,40,d.r);
  else if(type==='chroma')o.shift=fxClampNum(it.shift,0,30,d.shift);
  else if(type==='adjust'){o.sat=fxClampNum(it.sat,0,200,d.sat);o.hue=fxClampNum(it.hue,-180,180,d.hue);o.bri=fxClampNum(it.bri,0,200,d.bri);o.con=fxClampNum(it.con,0,200,d.con);o.inv=!!it.inv;}
  else if(type==='glow'){o.r=fxClampNum(it.r,0,80,d.r);o.color=fxColor(it.color,d.color);o.passes=Math.round(fxClampNum(it.passes,1,3,d.passes));}
  else if(type==='shadow'){o.dx=fxClampNum(it.dx,-200,200,d.dx);o.dy=fxClampNum(it.dy,-200,200,d.dy);o.blur=fxClampNum(it.blur,0,40,d.blur);o.color=fxColor(it.color,d.color);o.alpha=fxClampNum(it.alpha,0,1,d.alpha);}
  else if(type==='bevel'){o.size=fxClampNum(it.size,0,20,d.size);o.hi=fxColor(it.hi,d.hi);o.lo=fxColor(it.lo,d.lo);}
  else if(type==='gglow'){o.r=fxClampNum(it.r,0,80,d.r);o.c1=fxColor(it.c1,d.c1);o.c2=fxColor(it.c2,d.c2);}
  else if(type==='tint'){o.color=fxColor(it.color,d.color);o.amt=fxClampNum(it.amt,0,100,d.amt);}
  else if(type==='advcolor'){o.rm=fxClampNum(it.rm,0,2,d.rm);o.gm=fxClampNum(it.gm,0,2,d.gm);o.bm=fxClampNum(it.bm,0,2,d.bm);o.am=fxClampNum(it.am,0,2,d.am);o.ro=fxClampNum(it.ro,-255,255,d.ro);o.go=fxClampNum(it.go,-255,255,d.go);o.bo=fxClampNum(it.bo,-255,255,d.bo);o.ao=fxClampNum(it.ao,-255,255,d.ao);}
  else if(type==='mblur'){o.amt=fxClampNum(it.amt,0,50,d.amt);o.angle=fxClampNum(it.angle,-360,360,d.angle);}
  return o;
}
function fxStackNormalizeList(list){return Array.isArray(list)?list.map(fxNormalizeItem).filter(Boolean):[];}
function fxStackExplicit(m){return (m&&Array.isArray(m.fxStack))?fxStackNormalizeList(m.fxStack):null;}
function fxStackFromLegacy(m){
  m=m||{};const out=[];
  const blur=+m.blur||0;if(blur>0)out.push(fxNormalizeItem({id:'fx_blur',type:'blur',on:true,r:blur},0));
  const sat=(m.sat==null?100:+m.sat),hue=(+m.hue||0),bri=(m.bri==null?100:+m.bri),con=(m.con==null?100:+m.con);
  if(sat!==100||hue!==0||bri!==100||con!==100||m.inv)out.push(fxNormalizeItem({id:'fx_adjust',type:'adjust',on:true,sat,hue,bri,con,inv:!!m.inv},out.length));
  const chrom=+m.chroma||0;if(chrom>0)out.push(fxNormalizeItem({id:'fx_chroma',type:'chroma',on:true,shift:chrom},out.length));
  const g=(typeof layerGlow==='function')?layerGlow(m):((m.glowOn===undefined?((+m.glow||0)>0):!!m.glowOn)?(+m.glow||0):0);
  if(g>0)out.push(fxNormalizeItem({id:'fx_glow',type:'glow',on:true,r:g,color:m.glowC||'#7df9ff'},out.length));
  const sh=+m.shadow||0;if(sh>0)out.push(fxNormalizeItem({id:'fx_shadow',type:'shadow',on:true,dx:(m.sx==null?6:+m.sx),dy:(m.sy==null?6:+m.sy),blur:Math.max(1,sh/2),color:'#000000',alpha:Math.min(1,sh)},out.length));
  const ta=fxClampNum(m.tintAmt,0,100,0);if(ta>0)out.push(fxNormalizeItem({id:'fx_tint',type:'tint',on:true,color:fxColor(m.tintC,'#ff6600'),amt:ta},out.length));
  return out;
}
function fxStackEnsure(m){if(!m)return[];m.fxStack=Array.isArray(m.fxStack)?fxStackNormalizeList(m.fxStack):fxStackFromLegacy(m);return m.fxStack;}
function fxStackSyncFlat(m){
  if(!m)return;const st=fxStackExplicit(m)||[];
  const first=(type)=>st.find(it=>it.on&&it.type===type);
  const b=first('blur');m.blur=b?b.r:0;
  const c=first('chroma');m.chroma=c?c.shift:0;
  const a=first('adjust');if(a){m.sat=a.sat;m.hue=a.hue;m.bri=a.bri;m.con=a.con;m.inv=!!a.inv;}else{m.sat=100;m.hue=0;m.bri=100;m.con=100;m.inv=false;}
  const g=first('glow');if(g){m.glow=g.r;m.glowOn=true;m.glowC=g.color;}else{m.glow=0;m.glowOn=false;if(!m.glowC)m.glowC='#7df9ff';}
  const sh=first('shadow');if(sh){m.shadow=sh.alpha;m.sx=sh.dx;m.sy=sh.dy;}else{m.shadow=0;}
  const ti=first('tint');if(ti){m.tintC=ti.color;m.tintAmt=ti.amt;}else{m.tintAmt=0;if(!m.tintC)m.tintC='#ff6600';}
}
function fxStackSyncLegacy(m,type){
  if(!m||!Array.isArray(m.fxStack))return;let st=fxStackNormalizeList(m.fxStack);
  const upsert=(params,active,defId)=>{const j=st.findIndex(it=>it.type===type);if(!active){if(j>=0)st.splice(j,1);return;}if(j>=0)st[j]=fxNormalizeItem(Object.assign({},st[j],params,{on:true}),j);else st.push(fxNormalizeItem(Object.assign({id:defId||('fx_'+type),type,on:true},params),st.length));};
  if(type==='blur'){const v=+m.blur||0;upsert({r:v},v>0);}
  else if(type==='chroma'){const v=+m.chroma||0;upsert({shift:v},v>0);}
  else if(type==='adjust'){const sat=(m.sat==null?100:+m.sat),hue=(+m.hue||0),bri=(m.bri==null?100:+m.bri),con=(m.con==null?100:+m.con),inv=!!m.inv;const active=sat!==100||hue!==0||bri!==100||con!==100||inv;upsert({sat,hue,bri,con,inv},active);}
  else if(type==='glow'){const g=(typeof layerGlow==='function')?layerGlow(m):((m.glowOn===undefined?((+m.glow||0)>0):!!m.glowOn)?(+m.glow||0):0);upsert({r:g,color:m.glowC||'#7df9ff'},g>0);}
  else if(type==='shadow'){const sh=+m.shadow||0,j=st.findIndex(it=>it.type==='shadow'),col=(j>=0&&st[j].color)||'#000000';upsert({dx:(m.sx==null?6:+m.sx),dy:(m.sy==null?6:+m.sy),blur:Math.max(1,sh/2),color:col,alpha:Math.min(1,sh)},sh>0);}
  else if(type==='tint'){const amt=fxClampNum(m.tintAmt,0,100,0);upsert({color:fxColor(m.tintC,'#ff6600'),amt},amt>0);}
  m.fxStack=st;
  if(window.__renderFilterStackUI)window.__renderFilterStackUI();
}
window.__fxStackEnsure=fxStackEnsure;
window.__fxStackSyncLegacy=fxStackSyncLegacy;
window.__fxStackSyncFlat=fxStackSyncFlat;
window.__layerFxStackGet=function(m){const ex=fxStackExplicit(m);return ex!=null?ex:fxStackFromLegacy(m);};
window.__fxStackRemoveTypes=function(m,types){
  if(!m||!Array.isArray(m.fxStack))return;const rem=new Set(types||[]);m.fxStack=fxStackNormalizeList(m.fxStack).filter(it=>!rem.has(it.type));fxStackSyncFlat(m);
  if(window.__fxStackSyncControls)window.__fxStackSyncControls(m);
  if(window.__renderFilterStackUI)window.__renderFilterStackUI();
};
function fxStackCanvasLike(src){
  const c=document.createElement('canvas');c.width=(src&&src.width)||W;c.height=(src&&src.height)||H;return c;
}
function fxStackSilhouette(src,color,alpha){
  const w=(src&&src.width)||W,h=(src&&src.height)||H;
  const cv=fxStackCanvasLike(src),x=cv.getContext('2d');x.drawImage(src,0,0);x.globalCompositeOperation='source-in';x.globalAlpha=(alpha==null?1:alpha);x.fillStyle=color||'#000000';x.fillRect(0,0,w,h);return cv;
}
function fxStackApplyStack(m,src,list){
  let cur=src;const st=Array.isArray(list)?fxStackNormalizeList(list):(fxStackExplicit(m)||[]);
  const sw=(src&&src.width)||W,sh=(src&&src.height)||H;
  for(const raw of st){
    if(!raw||!raw.on)continue;const it=fxNormalizeItem(raw,0);if(!it)continue;
    const dst=fxStackCanvasLike(src),d=dst.getContext('2d');
    if(it.type==='blur'){
      if(it.r<=0)continue;d.filter='blur('+it.r+'px)';d.drawImage(cur,0,0);d.filter='none';cur=dst;
    }else if(it.type==='chroma'){
      const red=fxStackSilhouette(cur,'rgba(255,0,80,0.9)'),cyan=fxStackSilhouette(cur,'rgba(0,200,255,0.9)');
      d.globalAlpha=0.85;d.drawImage(red,-it.shift,0);d.drawImage(cyan,it.shift,0);d.globalAlpha=1;d.drawImage(cur,0,0);cur=dst;
    }else if(it.type==='adjust'){
      d.filter='saturate('+it.sat+'%) hue-rotate('+it.hue+'deg) brightness('+it.bri+'%) contrast('+it.con+'%) invert('+(it.inv?1:0)+')';d.drawImage(cur,0,0);d.filter='none';cur=dst;
    }else if(it.type==='glow'){
      if(it.r>0){const passes=Math.max(1,Math.min(3,Math.round(+it.passes||1)));for(let p=0;p<passes;p++){d.shadowColor=it.color;d.shadowBlur=it.r*(p===0?1:(p===1?0.55:0.25));d.globalAlpha=p===0?1:(p===1?0.7:0.45);d.drawImage(cur,0,0);}d.globalAlpha=1;d.shadowColor='transparent';d.shadowBlur=0;}else d.drawImage(cur,0,0);cur=dst;
    }else if(it.type==='shadow'){
      const sil=fxStackSilhouette(cur,it.color,1);
      d.save();d.globalAlpha=it.alpha;d.filter='blur('+it.blur+'px)';d.drawImage(sil,it.dx,it.dy);d.restore();d.drawImage(cur,0,0);cur=dst;
    }else if(it.type==='bevel'){
      const hi=fxStackSilhouette(cur,it.hi,1),lo=fxStackSilhouette(cur,it.lo,1),sz=it.size;
      if(sz>0){d.save();d.globalAlpha=0.85;d.drawImage(lo,sz,sz);d.drawImage(hi,-sz,-sz);d.restore();}
      d.drawImage(cur,0,0);cur=dst;
    }else if(it.type==='gglow'){
      let sil=fxStackSilhouette(cur,'#ffffff',1);
      const tinted=fxStackCanvasLike(src),tg=tinted.getContext('2d');const gr=tg.createLinearGradient(0,0,sw,sh);gr.addColorStop(0,it.c1);gr.addColorStop(1,it.c2);
      tg.drawImage(sil,0,0);tg.globalCompositeOperation='source-in';tg.fillStyle=gr;tg.fillRect(0,0,sw,sh);sil=tinted;
      if(it.r>0){d.save();d.globalAlpha=0.9;d.filter='blur('+it.r+'px)';d.drawImage(sil,0,0);d.restore();d.save();d.globalAlpha=0.5;d.filter='blur('+Math.max(1,it.r*0.35)+'px)';d.drawImage(sil,0,0);d.restore();}
      d.drawImage(cur,0,0);cur=dst;
    }else if(it.type==='tint'){
      const amt=Math.max(0,Math.min(100,+it.amt||0))/100;
      d.drawImage(cur,0,0);
      if(amt>0){
        const tcv=fxStackCanvasLike(src),txc=tcv.getContext('2d');txc.drawImage(cur,0,0);txc.globalCompositeOperation='source-in';txc.fillStyle=it.color||'#ff6600';txc.fillRect(0,0,sw,sh);
        d.save();d.globalAlpha=amt;d.drawImage(tcv,0,0);d.restore();
      }
      cur=dst;
    }else if(it.type==='advcolor'){
      d.drawImage(cur,0,0);
      try{
        const img=d.getImageData(0,0,sw,sh);const dt=img.data;const rm=+it.rm||0,gm=+it.gm||0,bm=+it.bm||0,am=+it.am||0,ro=+it.ro||0,go=+it.go||0,bo=+it.bo||0,ao=+it.ao||0;
        for(let p=0;p<dt.length;p+=4){dt[p]=Math.max(0,Math.min(255,dt[p]*rm+ro));dt[p+1]=Math.max(0,Math.min(255,dt[p+1]*gm+go));dt[p+2]=Math.max(0,Math.min(255,dt[p+2]*bm+bo));dt[p+3]=Math.max(0,Math.min(255,dt[p+3]*am+ao));}
        d.putImageData(img,0,0);
      }catch(_){ }
      cur=dst;
    }else if(it.type==='mblur'){
      const amt=Math.max(0,+it.amt||0);
      if(amt>0){
        const a=(+it.angle||0)*Math.PI/180,dx=Math.cos(a)*amt,dy=Math.sin(a)*amt,n=Math.max(2,Math.ceil(amt/2));
        for(let k=n;k>=1;k--){d.globalAlpha=0.5*(0.12+0.5*(1-k/n));d.drawImage(cur,dx*k,dy*k);}
        d.globalAlpha=1;d.drawImage(cur,0,0);
      }else d.drawImage(cur,0,0);
      cur=dst;
    }
  }
  return cur;
}
window.__fxStackApplyToCanvas=function(m,src,list){return fxStackApplyStack(m,src,list);};
function fxStackSmear(src,vb,angleDeg,m){
  if(vb<=0)return src;const out=mk(),d=out.getContext('2d'),a=(+angleDeg||0)*Math.PI/180,dx=Math.cos(a)*vb,dy=Math.sin(a)*vb,n=Math.max(2,Math.ceil(vb/2));
  for(let k=n;k>=1;k--){d.globalAlpha=Math.min(1,(m.o==null?1:+m.o)*0.5*(0.12+0.5*(1-k/n)));d.drawImage(src,dx*k,dy*k);}
  d.globalAlpha=1;d.drawImage(src,0,0);return out;
}
window.__sync3dUI=function(m){
  m=m||(typeof LM!=='undefined'&&LM&&typeof cur!=='undefined'&&cur&&LM[cur.l]);
  if(!m)return; const set=(id,v)=>{const el=document.getElementById(id);if(el&&document.activeElement!==el)el.value=String(v);};
  const curOn=(typeof cur!=='undefined'&&cur&&typeof cur.f==='number');
  const val=(prop,def)=>{ const fb=(m[prop]==null?def:+m[prop]); return (curOn&&window.__tlPropValueAt)?window.__tlPropValueAt(cur.f,cur.l,prop,fb):fb; };
  set('layRotX',val('rotX',0)); set('layRotY',val('rotY',0)); set('layRotZ3d',val('rotZ3d',0)); set('layZPos',val('zPos',0)); set('layPersp3d',val('persp3d',800));
  if(curOn&&window.__tlPropKeyAt){
    ['rotX','rotY','rotZ3d','zPos','persp3d'].forEach(prop=>{
      const b=document.querySelector('.tl3dKey[data-k3d="'+prop+'"]'); if(!b)return;
      const has=window.__tlPropKeyAt(cur.f,cur.l,prop)!=null;
      b.classList.toggle('on',has); b.style.color=has?'#ffd166':'var(--mu)';
      b.title=(has?'Remove ':'Keyframe ')+prop+' at current frame';
    });
  }
};
window.__fxStackSyncControls=function(m){
  if(!m)return;const set=(id,v)=>{const el=document.getElementById(id);if(el&&document.activeElement!==el)el.value=String(v);};const txt=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=String(v);};
  const b=Math.round(+m.blur||0);set('layBlur',b);txt('layBlurV',b);set('mblur',+m.blur||0);
  const c=Math.round(+m.chroma||0);set('layChroma',c);txt('layChromaV',c);set('chroma',+m.chroma||0);
  const sat=(m.sat==null?100:+m.sat),hue=(+m.hue||0),bri=(m.bri==null?100:+m.bri),con=(m.con==null?100:+m.con);
  set('laySat',sat);txt('laySatV',sat+'%');set('layHue',hue);txt('layHueV',hue);set('layBri',bri);txt('layBriV',bri+'%');set('layCon',con);txt('layConV',con+'%');
  const linv=document.getElementById('layInv');if(linv)linv.checked=!!m.inv;
  const gi=document.getElementById('glowI');if(gi)gi.value=String(+m.glow||0);const gc=document.getElementById('glowC');if(gc)gc.value=m.glowC||'#7df9ff';
  set('shAmt',m.shadow==null?0:m.shadow);set('shX',m.sx==null?6:m.sx);set('shY',m.sy==null?6:m.sy);
  const tc=document.getElementById('layTintC'); if(tc) tc.value=fxColor(m.tintC,'#ff6600');
  const ta=fxClampNum(m.tintAmt,0,100,0); set('layTintAmt',ta); txt('layTintAmtV',ta+'%');
  if(window.__syncGlowUI)window.__syncGlowUI();
};
function _ava3dProject(m,src){
  const rx=((+m.rotX||0)*Math.PI)/180, ry=((+m.rotY||0)*Math.PI)/180, rz=((+m.rotZ3d||0)*Math.PI)/180;
  const z=(+m.zPos||0), persp=Math.max(120,+m.persp3d||800);
  if(!rx && !ry && !rz && !z) return src;
  const w=src.width||W,h=src.height||H,cx0=w/2,cy0=h/2;
  const cosX=Math.cos(rx),sinX=Math.sin(rx),cosY=Math.cos(ry),sinY=Math.sin(ry),cosZ=Math.cos(rz),sinZ=Math.sin(rz);
  function pt(x,y){
    let dx=x-cx0, dy=y-cy0, dz=0;
    // rotate Z
    let x1=dx*cosZ-dy*sinZ, y1=dx*sinZ+dy*cosZ, z1=dz;
    // rotate Y
    let x2=x1*cosY+z1*sinY, y2=y1, z2=-x1*sinY+z1*cosY;
    // rotate X
    let x3=x2, y3=y2*cosX-z2*sinX, z3=y2*sinX+z2*cosX + z;
    const s=persp/(persp+z3);
    return [cx0 + x3*s, cy0 + y3*s, s];
  }
  const p00=pt(0,0), p10=pt(w,0), p01=pt(0,h), p11=pt(w,h);
  const out=mk(),d=out.getContext('2d');
  // split into two triangles
  // use affine approximation per-triangle via drawTexturedTriangle (screen->texture mapping)
  // drawTexturedTriangle(ctx,img, sx0,sy0,sx1,sy1,sx2,sy2, dx0,dy0,dx1,dy1,dx2,dy2)
  try{
    drawTexturedTriangle(d,src, 0,0,w,0,0,h, p00[0],p00[1],p10[0],p10[1],p01[0],p01[1]);
    drawTexturedTriangle(d,src, w,0,w,h,0,h, p10[0],p10[1],p11[0],p11[1],p01[0],p01[1]);
  }catch(_){ d.drawImage(src,0,0); }
  return out;
}
window.__ava3dProject=_ava3dProject;
window.__fxStackAfterEdit=function(m,rebuild){
  if(!m)return;m.fxStack=fxStackNormalizeList(m.fxStack);fxStackSyncFlat(m);
  if(window.__fxStackSyncControls)window.__fxStackSyncControls(m);
  if(rebuild!==false&&window.__renderFilterStackUI)window.__renderFilterStackUI();
  if(typeof render==='function')render();if(typeof markAllThumbs==='function')markAllThumbs();else if(typeof markThumb==='function'&&typeof cur!=='undefined')markThumb(cur.f);
  if(typeof save==='function')save();
};
function fxStackParamHtml(it,keyed){
  const hasKey=(key)=>!!(keyed&&Object.prototype.hasOwnProperty.call(keyed,key));
  const keyBtn=(key,label)=>{const on=hasKey(key);return `<button type="button" class="fxKeyBtn${on?' on':''}" data-fx-act="key" data-fx-param="${key}" title="${on?'Remove filter keyframe at this frame':'Keyframe '+label+' at current frame'}" style="padding:0 3px;line-height:1;color:${on?'#ffd166':'var(--mu)'}">&#9670;</button>`;};
  const num=(key,label,min,max,step)=>`<label style="display:flex;align-items:center;gap:2px;font-size:11px;color:var(--mu)">${label}<input type="number" data-fx-key="${key}" min="${min}" max="${max}" step="${step||1}" value="${it[key]}" style="width:48px">${keyBtn(key,label)}</label>`;
  const col=(key,label)=>{const val=(hasKey(key)&&keyed[key])?keyed[key]:it[key];return `<label style="display:flex;align-items:center;gap:2px;font-size:11px;color:var(--mu)">${label}<input type="color" data-fx-key="${key}" value="${val}">${keyBtn(key,label)}</label>`;};
  if(it.type==='blur')return num('r','Radius',0,40,1);
  if(it.type==='mblur')return num('amt','Amt',0,50,1)+num('angle','Angle°',-360,360,1);
  if(it.type==='chroma')return num('shift','Shift',0,30,1);
  if(it.type==='adjust')return num('sat','Sat',0,200,1)+num('hue','Hue',-180,180,1)+num('bri','Bri',0,200,1)+num('con','Con',0,200,1)+`<label style="display:flex;align-items:center;gap:2px;font-size:11px;color:var(--mu)"><input type="checkbox" data-fx-key="inv" ${it.inv?'checked':''}>Inv</label>`;
  if(it.type==='glow')return num('r','Radius',0,80,1)+col('color','Color')+num('passes','Passes',1,3,1);
  if(it.type==='shadow')return num('dx','X',-200,200,1)+num('dy','Y',-200,200,1)+num('blur','Blur',0,40,1)+num('alpha','Alpha',0,1,0.05)+col('color','Color');
  if(it.type==='bevel')return num('size','Size',0,20,1)+col('hi','Highlight')+col('lo','Shadow');
  if(it.type==='gglow')return num('r','Radius',0,80,1)+col('c1','Color 1')+col('c2','Color 2');
  if(it.type==='tint')return col('color','Color')+num('amt','Amount%',0,100,1);
  if(it.type==='advcolor')return num('rm','R*',0,2,0.05)+num('gm','G*',0,2,0.05)+num('bm','B*',0,2,0.05)+num('am','A*',0,2,0.05)+num('ro','R+',-255,255,1)+num('go','G+',-255,255,1)+num('bo','B+',-255,255,1)+num('ao','A+',-255,255,1);
  return '';
}
window.__renderFilterStackUI=function(){
  const host=document.getElementById('fxStackList');if(!host)return;
  window.__filterStackBindUI&&window.__filterStackBindUI();
  const m=(typeof LM!=='undefined'&&LM&&typeof cur!=='undefined'&&cur&&LM[cur.l])?LM[cur.l]:null;
  const hint=document.getElementById('fxStackHint');
  if(!m){host.innerHTML='<div style="font-size:11px;color:var(--mu)">Select a layer to edit its filter stack.</div>';if(hint)hint.textContent='';return;}
  const explicit=Array.isArray(m.fxStack),st=explicit?fxStackNormalizeList(m.fxStack):fxStackFromLegacy(m);
  if(!st.length){host.innerHTML='<div style="font-size:11px;color:var(--mu)">No filters on this layer.</div>';}
  else{
    const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const keyedFx={};
    try{
      const sc=(typeof SC!=='undefined'&&SC)?SC[si]:null;
      const tr=(sc&&sc.layerTimeline&&typeof cur!=='undefined'&&cur)?(sc.layerTimeline[cur.l]||sc.layerTimeline[String(cur.l)]):null;
      if(tr&&Array.isArray(tr.keyframes)){
        for(const k of tr.keyframes){
          if(!k||+k.f!==+cur.f||!k.props)continue;
          for(const pk in k.props){
            const mfx=/^fx\.(.+)\.([A-Za-z0-9_]+)$/.exec(pk);
            if(!mfx||k.props[pk]==null)continue;
            const kv=k.props[pk];
            if(Number.isFinite(+kv)){ (keyedFx[mfx[1]]=keyedFx[mfx[1]]||{})[mfx[2]]=+kv; }
            else if(typeof kv==='string'&&window.AvaFxParity&&AvaFxParity.isColorValue(kv)){ (keyedFx[mfx[1]]=keyedFx[mfx[1]]||{})[mfx[2]]=kv; }
          }
        }
      }
    }catch(_){}
    host.innerHTML=st.map((it,idx)=>`<div class="fxStackRow" draggable="true" data-idx="${idx}" data-fx-id="${esc(it.id)}" data-fx-type="${it.type}" style="border:1px solid rgba(128,128,128,.28);border-radius:4px;padding:3px 4px;display:flex;flex-direction:column;gap:3px">
      <div style="display:flex;align-items:center;gap:4px">
        <input type="checkbox" data-fx-act="toggle" ${it.on?'checked':''} title="Enable or disable filter">
        <span style="flex:1;font-size:12px;text-align:left">${idx+1}. ${FX_STACK_LABELS[it.type]||it.type}${it.on?'':' <span style="color:var(--mu)">(off)</span>'}</span>
        <button type="button" data-fx-act="up" title="Move filter up">&uarr;</button>
        <button type="button" data-fx-act="down" title="Move filter down">&darr;</button>
        <button type="button" data-fx-act="remove" title="Remove filter">x</button>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center">${fxStackParamHtml(it,keyedFx[it.id])}</div>
    </div>`).join('');
  }
  if(hint)hint.textContent=explicit?'Stack active. Filters apply top to bottom.':'Legacy flat FX shown. Edit/add/reorder a filter to activate the ordered stack.';
};
window.__filterStackBindUI=function(){
  const host=document.getElementById('fxStackList');if(!host||host.dataset.fxBound==='1')return;host.dataset.fxBound='1';
  const getM=()=>((typeof LM!=='undefined'&&LM&&typeof cur!=='undefined'&&cur&&LM[cur.l])?LM[cur.l]:null);
  host.addEventListener('click',e=>{
    const t=e.target;if(!t||!t.dataset)return;const row=t.closest&&t.closest('.fxStackRow');if(!row)return;const m=getM();if(!m)return;const list=fxStackEnsure(m);const id=row.dataset.fxId;const idx=list.findIndex(it=>it.id===id);if(idx<0)return;
    const act=t.dataset.fxAct;if(!act)return;
    if(act==='key'){
      if(typeof cur==='undefined'||!cur)return;
      const item=list[idx],key=t.dataset.fxParam;
      const val=item&&key?item[key]:null;
      const isCol=typeof val==='string'&&window.AvaFxParity&&AvaFxParity.isColorValue(val);
      if(!item||!key||val==null||(!Number.isFinite(+val)&&!isCol))return;
      if(window.__procBlock&&window.__procBlock())return;
      const label=(FX_STACK_LABELS[item.type]||item.type)+' '+key;
      const has=!!(window.__tlFxParamKeyAt&&window.__tlFxParamKeyAt(cur.f,cur.l,item.id,key)!=null);
      if(has){ if(window.__tlRemoveFxParamKey)window.__tlRemoveFxParamKey(cur.f,cur.l,item.id,key,label); if(typeof flash==='function')flash('Filter key removed at frame '+(cur.f+1)); }
      else { if(window.__tlSetFxParamKey)window.__tlSetFxParamKey(cur.f,cur.l,item.id,key,isCol?String(val):+val,label); if(typeof flash==='function')flash('Filter key set at frame '+(cur.f+1)); }
      if(window.__renderFilterStackUI)window.__renderFilterStackUI();
      if(typeof render==='function')render();
      return;
    }
    if(act==='toggle'){list[idx].on=!!t.checked;}
    else if(act==='up'){if(idx<=0)return;const tmp=list[idx-1];list[idx-1]=list[idx];list[idx]=tmp;}
    else if(act==='down'){if(idx>=list.length-1)return;const tmp=list[idx+1];list[idx+1]=list[idx];list[idx]=tmp;}
    else if(act==='remove'){list.splice(idx,1);}
    else return;
    window.__fxStackAfterEdit(m,true);
    if(typeof flash==='function'&&act!=='toggle')flash('Filter stack updated ('+FX_STACK_LABELS[list[idx]&&list[idx].type||'']+')');
  });
  host.addEventListener('input',e=>{
    const t=e.target;if(!t||!t.dataset||!t.dataset.fxKey)return;const row=t.closest&&t.closest('.fxStackRow');if(!row)return;const m=getM();if(!m)return;const list=fxStackEnsure(m);const idx=list.findIndex(it=>it.id===row.dataset.fxId);if(idx<0)return;
    const key=t.dataset.fxKey;const item=list[idx];item[key]=(t.type==='checkbox')?!!t.checked:(t.type==='color'?t.value:+t.value);
    list[idx]=fxNormalizeItem(item,idx);window.__fxStackAfterEdit(m,false);
    const rowNow=host.querySelector('.fxStackRow[data-fx-id="'+String(row.dataset.fxId).replace(/"/g,'')+'"]');if(rowNow){const ck=rowNow.querySelector('[data-fx-act="toggle"]');if(ck)ck.checked=!!list[idx].on;}
    if(typeof cur!=='undefined'&&cur&&list[idx]&&t.type!=='checkbox'&&window.__tlSetFxParamKey){
      const v=list[idx][key];
      const isCol=t.type==='color'||(typeof v==='string'&&window.AvaFxParity&&AvaFxParity.isColorValue(v));
      if(isCol||Number.isFinite(+v)){
        const auto=!!(window.__autoKeyOn&&window.__autoKeyOn());
        const keyed=!!(window.__tlFxParamKeyAt&&window.__tlFxParamKeyAt(cur.f,cur.l,list[idx].id,key)!=null);
        if(auto||keyed)window.__tlSetFxParamKey(cur.f,cur.l,list[idx].id,key,isCol?String(v):+v,(FX_STACK_LABELS[list[idx].type]||list[idx].type)+' '+key);
      }
    }
  });
  host.addEventListener('dragstart',e=>{const row=e.target&&e.target.closest?e.target.closest('.fxStackRow'):null;if(!row)return;if(e.target.closest('input,button,select')){e.preventDefault();return;}host.__fxDragId=row.dataset.fxId;try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',row.dataset.fxId);}catch(_){}row.style.opacity='0.5';});
  host.addEventListener('dragend',e=>{const row=e.target&&e.target.closest?e.target.closest('.fxStackRow'):null;if(row)row.style.opacity='';host.__fxDragId=null;Array.from(host.querySelectorAll('.fxStackRow')).forEach(r=>{r.style.borderColor='rgba(128,128,128,.28)';});});
  host.addEventListener('dragover',e=>{const row=e.target&&e.target.closest?e.target.closest('.fxStackRow'):null;if(!row||!host.__fxDragId)return;e.preventDefault();try{if(e.dataTransfer)e.dataTransfer.dropEffect='move';}catch(_){}Array.from(host.querySelectorAll('.fxStackRow')).forEach(r=>{r.style.borderColor=(r===row?'#3e9fe8':'rgba(128,128,128,.28)');});});
  host.addEventListener('drop',e=>{const row=e.target&&e.target.closest?e.target.closest('.fxStackRow'):null;const dragId=host.__fxDragId;if(!row||!dragId)return;e.preventDefault();const m=getM();if(!m)return;const list=fxStackEnsure(m);const from=list.findIndex(it=>it.id===dragId),to=list.findIndex(it=>it.id===row.dataset.fxId);host.__fxDragId=null;if(from<0||to<0||from===to){if(window.__renderFilterStackUI)window.__renderFilterStackUI();return;}if(window.__procBlock&&window.__procBlock())return;const moved=list.splice(from,1)[0];list.splice(to,0,moved);window.__fxStackAfterEdit(m,true);if(typeof flash==='function')flash('Filter reordered: '+(FX_STACK_LABELS[moved&&moved.type]||''));});
  const add=document.getElementById('fxStackAdd');if(add&&!add.dataset.fxBound){add.dataset.fxBound='1';add.onchange=()=>{
    const type=add.value;add.value='';if(!type)return;if(window.__procBlock&&window.__procBlock())return;const m=getM();if(!m)return;const list=fxStackEnsure(m);
    list.push(fxNormalizeItem({id:'fx_'+type+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,5),type,on:true},list.length));
    window.__fxStackAfterEdit(m,true);if(typeof flash==='function')flash((FX_STACK_LABELS[type]||type)+' filter added');
  };}
  const clr=document.getElementById('fxStackClear');if(clr&&!clr.dataset.fxBound){clr.dataset.fxBound='1';clr.onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const m=getM();if(!m)return;m.fxStack=[];window.__fxStackAfterEdit(m,true);if(typeof flash==='function')flash('Filter stack cleared');};}
};
function compose(fr,c,opts={}){
  const _tlEngine=window.AvaTimeline;
  const L=(opts&&opts.layers)||LM;
  const _sc=(typeof SC!=='undefined'&&SC)?((SC[si]&&SC[si].LM===L)?SC[si]:(SC.find(sc=>sc.LM===L)||SC[si])):null;
  const _tlScene=(opts&&opts.layerTimeline)||(_sc&&_sc.layerTimeline)||null;
  const _tf=(opts&&typeof opts.tFloat==='number')?opts.tFloat:((typeof cur!=='undefined'&&cur&&typeof cur.f==='number')?cur.f:0);
  const _anySolo = L.some(m=>m&&m.solo);
  const _onlyLayer = (opts && Number.isInteger(opts.layerOnly)) ? opts.layerOnly : null;
  const _groupHidden = (idx, depth)=>{
    if(depth>8) return false;
    const mm=L[idx]; if(!mm || mm.group==null) return false;
    const gf=L[mm.group]; if(!gf || gf.type!=='folder') return false;
    if(!gf.v) return true;
    return _groupHidden(mm.group, depth+1);
  };
  const _soloVisible = (idx, depth)=>{
    if(depth>8) return false;
    const mm=L[idx]; if(!mm) return false;
    if(mm.solo) return true;
    if(mm.group==null) return false;
    return _soloVisible(mm.group, depth+1);
  };
  const _zAt=(i)=>{ const mm=L[i]; if(!mm) return 0; let z=(mm.zPos!=null&&Number.isFinite(+mm.zPos))?+mm.zPos:0; if(_tlScene&&_tlEngine&&mm.type!=='rig'){ try{ const sp=_tlEngine.sampleLayer(_tlScene,i,_tf); if(sp&&sp.props&&sp.props.zPos!=null&&Number.isFinite(+sp.props.zPos)) z=+sp.props.zPos; }catch(_){} } return z; };
  const _zVals=L.map((mm,i)=>_zAt(i));
  const _order=(_zVals.some(z=>Math.abs(z)>1e-9)&&window.AvaRender&&window.AvaRender.sortLayersByZ)?window.AvaRender.sortLayersByZ(L,_zVals):L.map((_,i)=>i);
  _order.forEach((i)=>{
    const m=L[i];
    if(_onlyLayer!=null && i!==_onlyLayer) return;
    if(!m.v||m.type==='folder')return;
    if(_groupHidden(i,0)) return;
    if(_anySolo && !_soloVisible(i,0)) return;
    if(m.guide && opts && opts.export) return;
    if(m.maskRole) return;
    c.save();
    const _tp=(_tlScene&&_tlEngine)?_tlEngine.sampleLayer(_tlScene,i,_tf):null;
    const _tMat=(_tp&&m.type!=='rig'&&_tlEngine.hasTransformProps(_tp.props))?_tlEngine.propsToMatrix(_tp.props):null;
    const _alphaMul=(_tp&&_tp.props&&typeof _tp.props.opacity==='number')?_tp.props.opacity:1;
    const _baseAlpha=(m.o==null?1:+m.o)*_alphaMul;
    c.globalAlpha=_baseAlpha;
    const pOff=window.__upgradeParentOffset?window.__upgradeParentOffset(i,fr,m):[0,0];
    const _cam = opts && opts.cam ? opts.cam : null;
    const _depth = (m.depth==null?1:+m.depth);
    const _px = _cam ? ((+_cam.x||W/2) - W/2) * (1 - _depth) : 0;
    const _py = _cam ? ((+_cam.y||H/2) - H/2) * (1 - _depth) : 0;
    const ox0=pOff[0]+_px, oy0=pOff[1]+_py;
    c.globalCompositeOperation = m.blend || 'source-over';
    const _fxExplicit = Array.isArray(m.fxStack) ? fxStackNormalizeList(m.fxStack) : null;
    const _fxLegacy = (!_fxExplicit) ? fxStackFromLegacy(m) : null;
    const _fxNeedsStack = !!(_fxLegacy && _fxLegacy.some(it=>it.type==='tint'||it.type==='advcolor'));
    const _tp3 = (_tp && _tp.props) ? _tp.props : null;
    const _p3v = (k, def) => (_tp3 && _tp3[k] != null && Number.isFinite(+_tp3[k])) ? +_tp3[k] : ((m[k] != null && Number.isFinite(+m[k])) ? +m[k] : def);
    const _a3dRotX = _p3v('rotX', 0), _a3dRotY = _p3v('rotY', 0), _a3dRotZ = _p3v('rotZ3d', 0), _a3dZPos = _p3v('zPos', 0);
    const _a3dPersp = Math.max(120, _p3v('persp3d', 800));
    const _has3d = !!((_a3dRotX)||(_a3dRotY)||(_a3dRotZ)||(_a3dZPos));
    let _fxStack = _fxExplicit || (_fxNeedsStack ? _fxLegacy : (_has3d ? [] : null));
    if(_tp && _tp.props && _tlEngine && _tlEngine.applyFxPropsToStack && _tlEngine.fxPropsMatchStack){
      const _fxAnimBase = _fxStack || _fxLegacy || _fxExplicit || null;
      if(_fxAnimBase && _tlEngine.fxPropsMatchStack(_fxAnimBase, _tp.props)){
        _fxStack = _tlEngine.applyFxPropsToStack(_fxAnimBase, _tp.props);
      }
    }
    const glow=layerGlow(m); if(!_fxStack && glow>0){c.shadowColor=m.glowC||'#7df9ff';c.shadowBlur=glow}
    const blur = +m.blur||0;
    const chrom = +m.chroma||0;
    const sat = (m.sat==null?100:+m.sat);
    const hue = (+m.hue||0);
    const bri = (m.bri==null?100:+m.bri);
    const con = (m.con==null?100:+m.con);
    const inv = m.inv ? 1 : 0;
    const drawLayerBase = (target, ox=ox0, oy=oy0)=>{
      if(window.__upgradeDrawLayer&&window.__upgradeDrawLayer(target,c,m,i,fr,ox,oy,_tf))return;
      if(m.type==='symbol'){
        if(window.__upgradeDrawSymbolLayer) window.__upgradeDrawSymbolLayer(target,m,i,fr,ox,oy,_tf,_tMat);
        return;
      }
      if(m._sceneScript){ target.save(); if(ox||oy) target.translate(ox,oy); if(typeof _viralDrawScene==='function')_viralDrawScene(target,m._sceneScript,_tf,opts); target.restore(); return; }
      if(m._specAnim){ target.save(); if(ox||oy) target.translate(ox,oy); if(typeof _rigSpecAnimDraw==='function')_rigSpecAnimDraw(target,m._specAnim,_tf); target.restore(); return; }
      if((m.type==='rig'||m.type==='bone')){
        const pose=(fr.rig&&fr.rig[i])||m.rig; if(pose){
          target.save(); if(ox||oy) target.translate(ox,oy);
          drawRig(target,pose,{glow:_fxStack?0:glow,glowC:m.glowC,_li:i}); drawRigProp(target,pose);
          target.restore();
        }
      } else {
        const q=m.s&&m.sc?m.sc:fr.c[i],t=_tMat||q._t;
        const warp=m&&m.warp;
        const drawWarped=(img,mat,ox2,oy2)=>{
          // 4-corner or grid mesh warp (queue 21/24 partial)
          const w=img.width||W,h=img.height||H;
          const cols = Math.max(1, +((warp&&warp.cols)||1));
          const rows = Math.max(1, +((warp&&warp.rows)||1));
          const isGrid = Array.isArray(warp&&warp.pts) && warp.pts.length === (cols+1)*(rows+1);
          let src=[], dstPts=[], tris=[];
          if(isGrid){
            for(let ry=0; ry<=rows; ry++){
              for(let cxg=0; cxg<=cols; cxg++){
                const sx = (cxg/cols)*w, sy=(ry/rows)*h;
                src.push([sx,sy]);
                const p = warp.pts[ry*(cols+1)+cxg] || {dx:0,dy:0};
                dstPts.push([sx + (+p.dx||0), sy + (+p.dy||0)]);
              }
            }
            for(let ry=0; ry<rows; ry++){
              for(let cxg=0; cxg<cols; cxg++){
                const i0=ry*(cols+1)+cxg, i1=i0+1, i2=i0+(cols+1), i3=i2+1;
                tris.push([i0,i1,i2],[i1,i3,i2]);
              }
            }
          } else {
            const tl=warp.tl||[0,0], tr=warp.tr||[0,0], bl=warp.bl||[0,0], br=warp.br||[0,0];
            src=[ [0,0],[w/2,0],[w,0],[0,h/2],[w/2,h/2],[w,h/2],[0,h],[w/2,h],[w,h] ];
            function dst(sx,sy){
              const u=sx/w, v=sy/h;
              const x=(1-u)*(1-v)*(0+tl[0]) + u*(1-v)*(w+tr[0]) + (1-u)*v*(0+bl[0]) + u*v*(w+br[0]);
              const y=(1-u)*(1-v)*(0+tl[1]) + u*(1-v)*(0+tr[1]) + (1-u)*v*(h+bl[1]) + u*v*(h+br[1]);
              return [x,y];
            }
            dstPts=src.map(p=>dst(p[0],p[1]));
            tris=[[0,1,3],[1,4,3],[1,2,4],[2,5,4],[3,4,6],[4,7,6],[4,5,7],[5,8,7]];
          }
          target.save();
          if(mat) target.transform(mat[0],mat[1],mat[2],mat[3],mat[4]+ox2,mat[5]+oy2);
          else if(ox2||oy2) target.translate(ox2,oy2);
          for(const tri of tris){
            const p0=src[tri[0]], p1=src[tri[1]], p2=src[tri[2]];
            const d0=dstPts[tri[0]], d1=dstPts[tri[1]], d2=dstPts[tri[2]];
            drawTexturedTriangle(target,img,p0[0],p0[1],p1[0],p1[1],p2[0],p2[1],d0[0],d0[1],d1[0],d1[1],d2[0],d2[1]);
          }
          // optional mesh overlay (edit handles; pinned cyan, selected point halo)
          const _meshEditVisible = !!(window.__warpEditOn && typeof cur!=='undefined' && cur.l===i);
          if(warp && (warp.showGrid || _meshEditVisible)){
            target.save();
            target.strokeStyle='rgba(255,120,0,0.45)'; target.lineWidth=1;
            const colsN = isGrid?cols:2, rowsN=isGrid?rows:2;
            // draw grid lines for current dst pts
            const getPt=(rx,cxg)=> dstPts[rx*(colsN+1)+cxg];
            if(isGrid){
              for(let ry=0; ry<=rowsN; ry++){ target.beginPath(); for(let cxg=0; cxg<=colsN; cxg++){ const p=getPt(ry,cxg); if(cxg===0) target.moveTo(p[0],p[1]); else target.lineTo(p[0],p[1]); } target.stroke(); }
              for(let cxg=0; cxg<=colsN; cxg++){ target.beginPath(); for(let ry=0; ry<=rowsN; ry++){ const p=getPt(ry,cxg); if(ry===0) target.moveTo(p[0],p[1]); else target.lineTo(p[0],p[1]); } target.stroke(); }
              const selPt = _meshEditVisible && Number.isFinite(+window.__warpSelIdx) ? Math.round(+window.__warpSelIdx) : -1;
              for(let k=0;k<dstPts.length;k++){
                const p=dstPts[k]; const pv=!!(warp.pts[k] && warp.pts[k].pinned);
                if(k===selPt){ target.fillStyle='rgba(255,255,255,0.95)'; target.fillRect(p[0]-5,p[1]-5,10,10); }
                target.fillStyle = pv ? 'rgba(34,211,238,0.95)' : 'rgba(255,120,0,0.85)';
                target.fillRect(p[0]-3,p[1]-3,6,6);
                if(pv){ target.strokeStyle='rgba(255,255,255,0.85)'; target.lineWidth=1; target.strokeRect(p[0]-5,p[1]-5,10,10); }
              }
            }
            target.restore();
          }
          target.restore();
        };
        if(warp && (warp.on || warp.tl||warp.tr||warp.bl||warp.br || (Array.isArray(warp.pts)&&warp.pts.length))){
          drawWarped(q,t,ox,oy);
        } else if(t){target.save();target.transform(t[0],t[1],t[2],t[3],t[4]+ox,t[5]+oy); target.drawImage(q,0,0); target.restore()}
        else target.drawImage(q,ox,oy);
      }
    };
    if(_fxStack){
      const _src=mk(), _sx=_src.getContext('2d');
      const _prevRaw=window.__filterStackRaw; window.__filterStackRaw=true;
      try { drawLayerBase(_sx); } finally { window.__filterStackRaw=_prevRaw; }
      const _masks=((typeof window.__layerMasks==='function')?window.__layerMasks(m):((m.mask!=null)?[m.mask]:[])).filter(mi=>mi!=null&&L[mi]&&mi!==i);
      if(_masks.length){
        const _mode=(typeof window.__maskMode==='function')?window.__maskMode(m):(m.maskMode||'alpha');
        for(const mi of _masks){
          const _mc=mk(), _mx=_mc.getContext('2d');
          try { drawMask(_mx,mi,fr,0,new Set([i])); } catch(_){ }
          if(window.__applyMaskModeToCanvas) window.__applyMaskModeToCanvas(_mx,_mode);
          _sx.save(); _sx.globalCompositeOperation='destination-in'; _sx.drawImage(_mc,0,0); _sx.restore();
        }
      }
      let _out=fxStackApplyStack(m,_src,_fxStack);
      const _fi=window._renderFrame!=null&&frames[window._renderFrame]===fr?window._renderFrame:Math.max(0,frames.indexOf(fr));
      const _vel=window.__upgradeVelDir?window.__upgradeVelDir(m,_fi,fr):null;
      const _vb=_vel?_vel.len:(+m.vblur||0);
      if(_vb>0)_out=fxStackSmear(_out,_vb,_vel?_vel.ang:(+m.vangle||0),m);
      if(_has3d && typeof _ava3dProject==='function') _out=_ava3dProject(Object.assign({},m,{rotX:_a3dRotX,rotY:_a3dRotY,rotZ3d:_a3dRotZ,zPos:_a3dZPos,persp3d:_a3dPersp}),_out);
      c.shadowBlur=0; c.shadowColor='transparent'; c.filter='none';
      c.save(); c.globalAlpha=_baseAlpha; c.globalCompositeOperation=m.blend||'source-over'; c.drawImage(_out,0,0); c.restore();
      c.restore();
      return;
    }
    if(blur>0 || sat!==100 || hue!==0 || bri!==100 || con!==100 || inv) c.filter = `blur(${blur}px) saturate(${sat}%) hue-rotate(${hue}deg) brightness(${bri}%) contrast(${con}%) invert(${inv})`;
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
  // optional mask overlay for active layer (authoring aid)
  try{
    const showMask = document.getElementById('showMaskOverlay');
    if(showMask && showMask.checked && !opts.export && !opts.thumb && !noOnion && typeof L!=='undefined' && !opts.layers && L[cur.l]){
      const masks = (typeof window.__layerMasks==='function') ? window.__layerMasks(L[cur.l]) : ((L[cur.l].mask!=null)?[L[cur.l].mask]:[]);
      if(masks.length){
        c.save(); c.globalAlpha = 0.35; c.fillStyle = '#ff5fc7';
        for(const mi of masks){ if(mi==null||!L[mi]) continue; const tmp=mk(),tx=tmp.getContext('2d'); try{ if(typeof window.__drawMaskForOverlay==='function') window.__drawMaskForOverlay(tx, mi, fr); else if(typeof drawMask==='function') drawMask(tx,mi,fr); }catch(_){ }
          // tint mask silhouette
          const t2=mk(),x2=t2.getContext('2d'); x2.drawImage(tmp,0,0); x2.globalCompositeOperation='source-in'; x2.fillStyle='#ff5fc7'; x2.fillRect(0,0,W,H);
          c.drawImage(t2,0,0);
        }
        c.restore();
      }
    }
  }catch(_){ }
  if(Array.isArray(fr.txt)){
    fr.txt.forEach(t=>{
      if(!t||t.hidden) return;
      if(_onlyLayer!=null && t.layer!=null && t.layer!==_onlyLayer) return;
      const owner = (t.layer!=null && LM[t.layer]) ? LM[t.layer] : null;
      if(owner && (!owner.v || owner.type==='folder' || owner.maskRole)) return;
      if(owner && _groupHidden && t.layer!=null && _groupHidden(t.layer,0)) return;
      const _tfi=(opts&&opts.frameIndex!=null)?+opts.frameIndex:((typeof window._renderFrame==='number')?window._renderFrame:((typeof cur!=='undefined'&&cur&&+cur.f)||0));
      avaDrawTextObject(c,t,{fi:_tfi,tf:_tf,baseAlpha:1});
      if(window.__selTextId && t.id===window.__selTextId && !opts.export && !opts.noTextSel){
        const rlines=avaTextResolve(t,_tfi,_tf).split(/\n/), mc=avaTextMeasureCtx(t);
        const w=Math.max(20, ...rlines.map(ln=>mc.measureText(ln).width));
        const bx=avaTextPathKind(t)?((+t.x||0)-w/2):(+t.x||0);
        const lh=(+t.lineHeight||1.2)*(+t.size||48);
        c.save(); c.setLineDash([6,4]); c.strokeStyle='#ff3b6b'; c.lineWidth=1; c.strokeRect(bx-4,(+t.y||0)-4,w+8,rlines.length*lh+8); c.setLineDash([]); c.restore();
      }
    });
  }
  c.globalAlpha=1; c.globalCompositeOperation='source-over';
}
const T=mk(),tc=T.getContext('2d');
function ghost(fr,col,a,idx){tc.globalCompositeOperation='source-over';tc.clearRect(0,0,W,H);const om=document.getElementById('onMode'); const only=(om&&om.value==='active'&&typeof cur!=='undefined')?cur.l:null; compose(fr,tc,{tFloat:typeof idx==='number'?idx:undefined, layerOnly:only});tc.globalCompositeOperation='source-in';tc.fillStyle=col;tc.fillRect(0,0,W,H);cx.globalAlpha=a;cx.drawImage(T,0,0);cx.globalAlpha=1}
function renderAvaFx(ctx){try{const fx=window._avaFx; if(!fx||busy) return; const active=(fx.particles&&fx.particles.length)||(fx.shockwaves&&fx.shockwaves.length)||(fx.shakeIntensity>0); if(!active) return; fx.update(); fx.render(ctx); if(!playing && !busy && active && !window._avaFxRaf){ window._avaFxRaf=1; requestAnimationFrame(()=>{ window._avaFxRaf=0; if(!playing && !busy) render(0); }); } }catch(e){} }
function layerGlow(m){
  if(!m) return 0;
  const g=+m.glow||0;
  const on = (m.glowOn === undefined) ? (g>0) : !!m.glowOn;
  return (on && g>0) ? g : 0;
}
window.__layerGlow=layerGlow;
function camBoxGeom(cam){
  const c=cam||{x:W/2,y:H/2,z:1,a:0};
  const w=W/(c.z||1), h=H/(c.z||1), a=((c.a||0)*Math.PI/180);
  const cos=Math.cos(a), sin=Math.sin(a);
  const toWorld=(lx,ly)=>({x:c.x + lx*cos - ly*sin, y:c.y + lx*sin + ly*cos});
  const hw=w/2, hh=h/2;
  const corners={tl:toWorld(-hw,-hh), tr:toWorld(hw,-hh), br:toWorld(hw,hh), bl:toWorld(-hw,hh)};
  const topMid=toWorld(0,-hh);
  const rotHandle=toWorld(0,-hh-28/Math.max(.2,c.z||1));
  return {cam:c,w,h,a,cos,sin,toWorld,corners,topMid,rotHandle};
}
window.__camBoxGeom=camBoxGeom;
function drawCamBoxOverlay(ctx, cam, opts={}){
  const g=camBoxGeom(cam);
  const c=g.corners;
  ctx.save();
  ctx.strokeStyle=opts.active?'#ffd166':'#ffc400';
  ctx.lineWidth=2;
  ctx.setLineDash([8,6]);
  ctx.beginPath();
  ctx.moveTo(c.tl.x,c.tl.y); ctx.lineTo(c.tr.x,c.tr.y); ctx.lineTo(c.br.x,c.br.y); ctx.lineTo(c.bl.x,c.bl.y); ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // corner handles
  const hs=opts.handleSize||6;
  ctx.fillStyle='#1f2937'; ctx.strokeStyle='#ffc400'; ctx.lineWidth=1.5;
  ['tl','tr','br','bl'].forEach(k=>{ const p=c[k]; ctx.beginPath(); ctx.rect(p.x-hs/2,p.y-hs/2,hs,hs); ctx.fill(); ctx.stroke(); });
  // top rotation handle
  ctx.strokeStyle='#7dd3fc'; ctx.fillStyle='#7dd3fc';
  ctx.beginPath(); ctx.moveTo(g.topMid.x,g.topMid.y); ctx.lineTo(g.rotHandle.x,g.rotHandle.y); ctx.stroke();
  ctx.beginPath(); ctx.arc(g.rotHandle.x,g.rotHandle.y,5,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#0f172a'; ctx.stroke();
  // center cross
  ctx.strokeStyle='rgba(255,196,0,.7)'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(g.cam.x-8,g.cam.y); ctx.lineTo(g.cam.x+8,g.cam.y); ctx.moveTo(g.cam.x,g.cam.y-8); ctx.lineTo(g.cam.x,g.cam.y+8); ctx.stroke();
  ctx.restore();
  return g;
}
window.__drawCamBoxOverlay=drawCamBoxOverlay;
function render(noOnion){const _perfT0=(typeof performance!=='undefined'?performance.now():0);window._renderFrame=cur.f; cx.save();cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cv.width,cv.height);cx.restore();
cx.fillStyle=bg;cx.fillRect(0,0,W,H);
if(REF&&!playing&&!busy&&!noOnion){const _rt=(typeof window.__fwRefTransform==='function')?window.__fwRefTransform():null;if(_rt&&_rt.hide){}else if(_rt){cx.save();cx.globalAlpha=($('rop').value/100);cx.translate(W/2+(+_rt.x||0),H/2+(+_rt.y||0));cx.rotate((+_rt.rot||0)*Math.PI/180);cx.scale((_rt.flip?-1:1)*(+_rt.scale||1),(+_rt.scale||1));cx.drawImage(REF,-W/2,-H/2,W,H);cx.restore()}else{cx.globalAlpha=$('rop').value/100;cx.drawImage(REF,0,0);cx.globalAlpha=1}}
  // queue 39 pass 1: pivot indicator for transform tools
  try{ if((tool==='rot'||tool==='scl'||tool==='move') && !busy && !playing){ const _lm=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(_lm && !_lm.s && !(_lm.type==='camera')){ const px=(_lm.px==null?0.5:+_lm.px)*W, py=(_lm.py==null?0.5:+_lm.py)*H; cx.save(); cx.strokeStyle='#ffd166'; cx.lineWidth=1; cx.beginPath(); cx.moveTo(px-8,py); cx.lineTo(px+8,py); cx.moveTo(px,py-8); cx.lineTo(px,py+8); cx.stroke(); cx.beginPath(); cx.arc(px,py,5,0,Math.PI*2); cx.strokeStyle='#16202b'; cx.lineWidth=2; cx.stroke(); cx.strokeStyle='#ffd166'; cx.lineWidth=1; cx.stroke(); cx.restore(); } } }catch(_){ }
const nPrev=+$('on').value;
const _onNextRaw=(document.getElementById('onNext')&&document.getElementById('onNext').value)||'same';
const nNext=_onNextRaw==='same'?nPrev:+_onNextRaw;
const _onKeysOnly=!!(document.getElementById('onKeys')&&document.getElementById('onKeys').checked);
const _onHasKey=(idx)=>{
  if(!_onKeysOnly) return true;
  const fr=frames[idx]; if(!fr) return false;
  if(typeof isRig==='function' && isRig(cur.l)) return !!(fr.rig && fr.rig[cur.l]);
  if(fr.rig && fr.rig[cur.l]) return true;
  const tl=(typeof SC!=='undefined'&&SC&&SC[si]&&SC[si].layerTimeline)?SC[si].layerTimeline:null;
  const track=tl && tl[cur.l];
  return !!(track && Array.isArray(track.keys) && track.keys.some(k=>+k.f===idx));
};
if(!noOnion&&!playing){ const _hexC=(id,def)=>{try{const e=document.getElementById(id),v=e&&e.value; return (v&&/^#[0-9a-fA-F]{6}$/.test(v))?v:def}catch(_){return def}}; const _onPrevCol=_hexC('onPrevC','#2b8cff'), _onNextCol=_hexC('onNextC','#ff4d4d'); const base=Math.max(0.05,Math.min(1,(+(document.getElementById('onAlpha')?.value||32)||32)/100)); for(let k=nPrev;k>=1;k--){const idx=cur.f-k; if(frames[idx]&&_onHasKey(idx)){const a=Math.max(0.04, base-(k-1)*0.08);const tintOn = !(document.getElementById('onTint') && !document.getElementById('onTint').checked); ghost(frames[idx],tintOn?_onPrevCol:'#9aa0a6',a,idx);} } for(let k=nNext;k>=1;k--){const idx=cur.f+k; if(frames[idx]&&_onHasKey(idx)){const a=Math.max(0.04, base-(k-1)*0.08);const tintOn = !(document.getElementById('onTint') && !document.getElementById('onTint').checked); ghost(frames[idx],tintOn?_onNextCol:'#9aa0a6',a,idx);} } }
// initialize released prop physics state (integration happens during playback tick)
if(Array.isArray(frames)){const f=frames[cur.f]; const rp=f&&f.rig&&f.rig[cur.l]; const p=rp&&rp.prop; if(p&&p.released&&!p.init){p.pos=p.pos||{x:0,y:0}; p.v=p.v||{x:0,y:0}; p.rotSpin=p.rotSpin||0; p.t=p.t||0; p.init=true;}}
// compose the current frame (shared deterministic contract; editor remains un-cammed)
if(window.AvaRender&&window.AvaRender.composeFrame)window.AvaRender.composeFrame(cx,frames[cur.f],cur.f,{scene:(typeof SC!=='undefined'&&SC)?SC[si]:null});else{compose(frames[cur.f],cx,{tFloat:cur.f});if(window.__upgradeDraw)window.__upgradeDraw(cx,cur.f);}
if(!playing&&!busy&&window.__editMultiFramesOn){ const _mt=window.__editMultiFrameTargets(); if(_mt.length){ cx.save(); for(let _mi=0;_mi<_mt.length;_mi++){ const _idx=_mt[_mi]; if(frames[_idx]) ghost(frames[_idx], _mi%2?'#ff4d8d':'#7df9ff', 0.26, _idx); } cx.restore(); } }
if(!noOnion&&!playing&&!busy&&isRig(cur.l)&&LM[cur.l].v){const pose=rigPoseFor(cur.f,cur.l); if(pose){drawRigHandles(cx,pose)}}
if(!noOnion&&!playing&&!busy&&window.__drawBoneWeightOverlay)window.__drawBoneWeightOverlay(cx);
if(!noOnion&&!playing&&!busy&&window.__ergoDrawOverlay)window.__ergoDrawOverlay(cx);
const _showCamBox = !!(document.getElementById('showCamBox') && document.getElementById('showCamBox').checked);
const _camDrag = !!((typeof drw!=='undefined' && drw) && (drw.camBox || drw.cam));
if(!noOnion&&!playing&&!busy&&(CAM.length || _showCamBox || _camDrag)){
  const keys=(Array.isArray(CAM)?CAM:[]).slice().sort((a,b)=>a.f-b.f);
  if(keys.length>1){
    cx.save();cx.strokeStyle='rgba(255,196,0,.55)';cx.lineWidth=2;cx.setLineDash([6,5]);cx.beginPath();
    keys.forEach((k,i)=>{const x=+k.x||W/2,y=+k.y||H/2; if(i===0)cx.moveTo(x,y); else cx.lineTo(x,y);});
    cx.stroke();cx.setLineDash([]);cx.restore();
  }
  keys.forEach(k=>{
    const x=+k.x||W/2,y=+k.y||H/2,at=(+k.f===+cur.f);
    cx.save();cx.fillStyle=at?'#ffc400':'rgba(255,196,0,.75)';cx.strokeStyle='rgba(0,0,0,.35)';cx.lineWidth=1;
    cx.beginPath();cx.arc(x,y,at?5:3.5,0,Math.PI*2);cx.fill();cx.stroke();cx.restore();
  });
  const c=camAt(cur.f)||{x:W/2,y:H/2,z:1,a:0};
  if(_showCamBox || _camDrag){
    drawCamBoxOverlay(cx, c, {active:!!_camDrag});
  } else {
    const w=W/c.z,h=H/c.z;cx.save();cx.strokeStyle='#ffc400';cx.lineWidth=3;cx.setLineDash([10,6]);cx.translate(c.x,c.y);cx.rotate(((c.a||0)*Math.PI)/180);cx.strokeRect(-w/2,-h/2,w,h);cx.restore();
  }
}
if(!playing&&!busy&&window.__drawTweenPathOverlay) try{ window.__drawTweenPathOverlay(cx); }catch(_){ }
if(!playing&&!busy&&typeof capDraw==='function')capDraw(cx,CAPS,cur.f);
if(typeof drawFlash==='function')drawFlash(cx);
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
if((typeof drw!=='undefined' && drw)&&drw.beam&&drw.s&&drw.e){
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
  const gridOn=document.getElementById('gridOn');
  if(gridOn&&gridOn.checked&&!noOnion){
    const g=Math.max(2,+(document.getElementById('gridSize')?.value||32)||32);
    cx.save(); cx.strokeStyle='rgba(127,127,127,0.22)'; cx.lineWidth=1; cx.beginPath();
    for(let x=0;x<=W;x+=g){ cx.moveTo(x+0.5,0); cx.lineTo(x+0.5,H); }
    for(let y=0;y<=H;y+=g){ cx.moveTo(0,y+0.5); cx.lineTo(W,y+0.5); }
    cx.stroke(); cx.restore();
  }
  const guidesOn=document.getElementById('guidesOn');
  if(guidesOn&&guidesOn.checked&&!noOnion){
    cx.save(); cx.strokeStyle='rgba(0,200,255,0.35)'; cx.lineWidth=1; cx.beginPath();
    cx.moveTo(W/2+0.5,0); cx.lineTo(W/2+0.5,H); cx.moveTo(0,H/2+0.5); cx.lineTo(W,H/2+0.5); cx.stroke();
    cx.strokeStyle='rgba(0,200,255,0.18)'; cx.strokeRect(W*0.1+0.5,H*0.1+0.5,W*0.8,H*0.8); cx.strokeRect(W*0.05+0.5,H*0.05+0.5,W*0.9,H*0.9);
    cx.restore();
  }
  const rulersOn=document.getElementById('rulersOn');
  if(rulersOn&&rulersOn.checked&&!noOnion){
    const g=Math.max(2,+(document.getElementById('gridSize')?.value||32)||32);
    const step=g>=16?g:(g*2);
    cx.save();
    cx.fillStyle='rgba(18,24,32,.72)'; cx.fillRect(0,0,W,16); cx.fillRect(0,0,16,H);
    cx.strokeStyle='rgba(220,235,255,.45)'; cx.fillStyle='rgba(220,235,255,.8)'; cx.lineWidth=1; cx.font='9px sans-serif';
    cx.beginPath();
    for(let x=0;x<=W;x+=step){ const major = (x% (step*4)===0) || x===0 || x===W; const h=major?10:6; cx.moveTo(x+0.5,16-h); cx.lineTo(x+0.5,16); if(major && x+2 < W-10){ cx.fillText(String(x), x+2, 9); } }
    for(let y=0;y<=H;y+=step){ const major = (y% (step*4)===0) || y===0 || y===H; const w=major?10:6; cx.moveTo(16-w,y+0.5); cx.lineTo(16,y+0.5); if(major && y>12 && y < H-2){ cx.save(); cx.translate(9,y-2); cx.rotate(-Math.PI/2); cx.fillText(String(y),0,0); cx.restore(); } }
    cx.stroke();
    cx.strokeStyle='rgba(255,255,255,.25)'; cx.strokeRect(0.5,0.5,15,15);
    cx.restore();
  }
  // post-57 C9: user guides + smart guides editor overlays (never part of compose/export).
  if(typeof window.__drawUserGuides==='function'){ try{ window.__drawUserGuides(cx); }catch(_){} }
  if(typeof window.__smartGuideDraw==='function'){ try{ window.__smartGuideDraw(cx); }catch(_){} }
  if(_perfMetricsObj)_perfMetricsObj.recordRender((typeof performance!=='undefined'?performance.now():0)-_perfT0,{skipped:false});
}
/* Queue 53 performance pass: thumbnail snapshot cache with explicit invalidation + adaptive
   low/mid/high device budget, dirty-rect helper, and render/thumb metrics. */
const _perfProfileObj=(window.__perfProfile||(window.AvaPerf&&window.AvaPerf.profileDevice?window.AvaPerf.profileDevice():{thumbBudgetMs:7,thumbMaxEntries:60,thumbMaxPixels:4000000,maxDirtyRects:8}));
const _perfDirtyObj=(window.AvaPerf&&window.AvaPerf.createDirtyTracker)?window.AvaPerf.createDirtyTracker(W,H,{maxRects:_perfProfileObj.maxDirtyRects||8}):null;
if(_perfDirtyObj)window.__perfDirty=_perfDirtyObj;
const _thumbCacheObj=(window.AvaPerf&&window.AvaPerf.createThumbCache)?window.AvaPerf.createThumbCache({maxEntries:_perfProfileObj.thumbMaxEntries,maxPixels:_perfProfileObj.thumbMaxPixels}):null;
if(_thumbCacheObj){
  window.__thumbCacheStats=()=>_thumbCacheObj.stats();
  window.__thumbCacheResetStats=()=>_thumbCacheObj.resetStats();
  window.__thumbCacheInvalidate=(i)=>_thumbCacheObj.invalidate(i);
  window.__thumbCacheInvalidateAll=()=>_thumbCacheObj.invalidateAll();
  window.__thumbCacheLimits=()=>({maxEntries:_thumbCacheObj.stats().maxEntries,maxPixels:_thumbCacheObj.stats().maxPixels});
}
function _thumbSig(i){
  let lm='';
  try{ if(typeof LM!=='undefined'&&LM){ for(let j=0;j<LM.length;j++){const m=LM[j]||{}; lm+=(m.v?1:0)+','+(m.o==null?1:m.o)+','+(m.blend||'')+','+(m.fx?1:0)+','+(m.hidden?1:0)+';';} } }catch(_){}
  return W+'x'+H+'|'+bg+'|'+(frames[i]?frames[i].h:1)+'|'+lm;
}
function thumb(i){
  const el=$('tl').children[i];if(!el)return;
  const c=el.querySelector('canvas');if(!c)return;
  const x=c.getContext('2d');
  const t0=(typeof performance!=='undefined'?performance.now():0);
  const sig=_thumbSig(i);
  const cached=_thumbCacheObj?_thumbCacheObj.get(i,sig):null;
  if(cached&&cached.width===c.width&&cached.height===c.height){
    x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.drawImage(cached,0,0);
    if(_perfMetricsObj)_perfMetricsObj.recordThumb((typeof performance!=='undefined'?performance.now():0)-t0,true);
    return;
  }
  if(_perfDirtyObj&&!cached)_perfDirtyObj.mark({x:0,y:0,w:c.width,h:c.height});
  let snap=null,target=x;
  if(typeof document!=='undefined'&&document.createElement){
    try{snap=document.createElement('canvas');snap.width=c.width;snap.height=c.height;const sctx=snap.getContext('2d');if(sctx)target=sctx;else snap=null;}catch(_){snap=null;target=x;}
  }
  target.setTransform(1,0,0,1,0,0);target.clearRect(0,0,c.width,c.height);target.fillStyle=bg;target.fillRect(0,0,c.width,c.height);
  target.setTransform(c.width/W,0,0,c.width/W,0,0);
  if(window.AvaRender&&window.AvaRender.composeFrame)window.AvaRender.composeFrame(target,frames[i],i,{compose:(LM&&LM[0]&&LM[0]._sceneScript)?{thumb:true}:{}});
  else compose(frames[i],target,(LM&&LM[0]&&LM[0]._sceneScript)?{tFloat:i,thumb:true}:{tFloat:i});
  if(snap&&target!==x){
    x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.drawImage(snap,0,0);
    if(_thumbCacheObj)_thumbCacheObj.put(i,sig,snap,c.width*c.height);
  }
  if(_perfMetricsObj)_perfMetricsObj.recordThumb((typeof performance!=='undefined'?performance.now():0)-t0,false);
}
/* Recomposing every timeline thumbnail inside a click handler was the main cause of slow
   INP on projects with many frames. Paint them in small animation-frame batches instead. */
let _thumbQ=new Set(),_thumbRaf=0,_tlVisible=-1,_tlSig='',_framesRef=null;
function markThumb(i){if(_thumbCacheObj)_thumbCacheObj.invalidate(i);_thumbQ.add(i);if(!_thumbRaf)_thumbRaf=requestAnimationFrame(flushThumbs)}
function markAllThumbs(){if(_thumbCacheObj)_thumbCacheObj.invalidateAll();for(let i=0;i<frames.length;i++)_thumbQ.add(i);if(!_thumbRaf)_thumbRaf=requestAnimationFrame(flushThumbs)}
function flushThumbs(){
  _thumbRaf=0;
  if(typeof document!=='undefined'&&document.visibilityState==='hidden'){return;}
  const end=performance.now()+((window.__perfProfile&&window.__perfProfile.thumbBudgetMs)||7);
  while(_thumbQ.size){
    const i=_thumbQ.values().next().value;_thumbQ.delete(i);
    if(i>=0&&i<frames.length)thumb(i);
    if(performance.now()>=end)break;
  }
  if(_thumbQ.size)_thumbRaf=requestAnimationFrame(flushThumbs);
}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='hidden'&&_thumbQ.size&&!_thumbRaf)_thumbRaf=requestAnimationFrame(flushThumbs)});
function renderFrameTags(){
  const host=document.getElementById('frameTags'); if(!host || typeof frames==='undefined') return;
  const tags=[];
  for(let i=0;i<frames.length;i++){ const f=frames[i]; if(f&&f.label) tags.push({i,label:String(f.label),color:f.labelColor||'#ffd166'}); }
  const sig = tags.map(t=>t.i+':'+t.label+':'+t.color+':'+(cur&&cur.f===t.i?'1':'0')).join('|');
  if(host.dataset.sig===sig) return;
  host.dataset.sig=sig;
  host.innerHTML='';
  if(!tags.length){ host.innerHTML=''; return; }
  tags.slice(0,24).forEach(t=>{
    const b=document.createElement('button');
    b.textContent=(t.i+1)+':'+t.label;
    b.title='Go to frame '+(t.i+1)+' - '+t.label;
    b.style.cssText='font-size:10px;padding:2px 6px;border-radius:999px;border:1px solid var(--line);background:'+(cur&&cur.f===t.i?t.color:'transparent')+';color:'+(cur&&cur.f===t.i?'#1b1b1b':'var(--ink)')+';cursor:pointer;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    b.onclick=()=>{ if(playing)stop(); cur.f=t.i; sync(); };
    host.appendChild(b);
  });
}
const __frameSel = (window.__frameSel = window.__frameSel || new Set());
function __frameSelPrune(){
  if(typeof frames==='undefined' || !frames) return;
  for(const v of [...__frameSel]){ const i=+v; if(!Number.isFinite(i)||i<0||i>=frames.length) __frameSel.delete(v); }
  if(window.__frameSelAnchor!=null){ const a=+window.__frameSelAnchor; if(!Number.isFinite(a)||a<0||a>=frames.length) window.__frameSelAnchor=null; }
}
window.__frameSelPrune=__frameSelPrune;
window.__frameSelHas=function(i){ return __frameSel.has(+i); };
window.__frameSelIndices=function(){ __frameSelPrune(); return [...__frameSel].map(Number).sort((a,b)=>a-b); };
window.__frameSelSetRange=function(a,b){
  if(typeof frames==='undefined' || !frames || !frames.length){ __frameSel.clear(); return; }
  a=Math.max(0,Math.min(frames.length-1,Math.round(+a)||0));
  b=Math.max(0,Math.min(frames.length-1,Math.round(+b)||0));
  if(b<a){ const t=a; a=b; b=t; }
  __frameSel.clear(); for(let i=a;i<=b;i++) __frameSel.add(i);
  if(typeof window.__refreshFrameSelUI==='function') window.__refreshFrameSelUI();
};
window.__frameSelSetList=function(list){
  __frameSel.clear();
  (list||[]).forEach(function(i){ i=+i; if(Number.isFinite(i)&&i>=0&&i<frames.length) __frameSel.add(i); });
  if(typeof window.__refreshFrameSelUI==='function') window.__refreshFrameSelUI();
};
window.__frameSelToggle=function(i){
  i=+i; if(!Number.isFinite(i)||i<0||i>=frames.length) return;
  if(__frameSel.has(i)) __frameSel.delete(i); else __frameSel.add(i);
  window.__frameSelAnchor=i;
  if(typeof window.__refreshFrameSelUI==='function') window.__refreshFrameSelUI();
};
window.__frameSelClear=function(){
  __frameSel.clear(); window.__frameSelAnchor=null;
  if(typeof window.__refreshFrameSelUI==='function') window.__refreshFrameSelUI();
};
window.__frameSelBounds=function(){
  const list=window.__frameSelIndices();
  if(!list.length) return null;
  return { a:list[0], b:list[list.length-1], list:list };
};
window.__frameSelIsContiguous=function(){
  const list=window.__frameSelIndices();
  if(!list.length) return false;
  return list[list.length-1]-list[0]===list.length-1;
};
window.__refreshFrameSelUI=function(){
  __frameSelPrune();
  const t=document.getElementById('tl'); if(!t) return;
  for(let i=0;i<t.children.length;i++){
    const d=t.children[i]; if(!d) continue;
    const on=__frameSel.has(i);
    if(d.classList.contains('sel')!==on) d.classList.toggle('sel', on);
  }
};
window.__editMultiFramesOn=!!window.__editMultiFramesOn;
window.__editMultiFrameTargets=function(){
  const out=[];
  let list=[];
  if(typeof window.__frameSelIndices==='function') list=window.__frameSelIndices();
  if(!list.length && typeof window.__frameSelSelectedIndices==='function') list=window.__frameSelSelectedIndices();
  if(!list.length && typeof window.__hasFrameRange==='function' && window.__hasFrameRange()){
    const rfEl=document.getElementById('rf'), rtEl=document.getElementById('rt');
    if(typeof frames!=='undefined' && frames && frames.length){
      const a=Math.min(frames.length,Math.max(1,Math.round(+((rfEl&&rfEl.value)||1))))-1;
      const b=Math.min(frames.length,Math.max(a+1,Math.round(+((rtEl&&rtEl.value)||frames.length))))-1;
      for(let i=a;i<=b;i++) list.push(i);
    }
  }
  (list||[]).forEach(function(i){ i=+i; if(Number.isFinite(i)&&i>=0&&i<frames.length&&i!==cur.f&&out.indexOf(i)<0) out.push(i); });
  return out;
};
window.__editMultiFramesApply=function(force){
  if(!force && !window.__editMultiFramesOn) return 0;
  if(typeof window.__procBlock==='function' && window.__procBlock()) return 0;
  if(typeof frames==='undefined' || !frames || !frames[cur.f]) return 0;
  const targets=window.__editMultiFrameTargets();
  if(!targets.length) return 0;
  const li=cur.l, src=frames[cur.f], srcC=src.c&&src.c[li];
  if(!srcC) return 0;
  targets.forEach(function(ti){
    const f=frames[ti]; if(!f) return;
    if(!Array.isArray(f.c)) f.c=[];
    const dst=mk();
    const dx=dst.getContext('2d');
    dx.drawImage(srcC,0,0);
    if(srcC._t) dst._t=srcC._t.slice(); else delete dst._t;
    f.c[li]=dst;
    if(src.v && src.v[li]!==undefined){ if(!f.v) f.v={}; f.v[li]=JSON.parse(JSON.stringify(src.v[li])); }
    if(Array.isArray(src.txt)){
      if(!Array.isArray(f.txt)) f.txt=[];
      f.txt=f.txt.filter(function(o){ return !o || o.layer!==li; });
      src.txt.forEach(function(o){ if(o && o.layer===li) f.txt.push(JSON.parse(JSON.stringify(o))); });
    }
    if(src.rig && src.rig[li]!==undefined){ if(!f.rig) f.rig={}; f.rig[li]=JSON.parse(JSON.stringify(src.rig[li])); }
  });
  if(typeof markAllThumbs==='function') markAllThumbs();
  else if(typeof thumb==='function') targets.forEach(function(ti){ thumb(ti); });
  if(typeof save==='function') save();
  if(typeof render==='function') render();
  return targets.length;
};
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
      const rg=document.createElement('span');rg.className='frg';
      mk.append(sp,ky,cm,tk,rg);
      const lc=document.createElement('span');lc.className='flabel';
      const lab=document.createElement('span');lab.className='frlab';
      d.append(c,mk,lc,lab);d._fm={mk,sp,ky,cm,tk,rg,lc};d._lab=lab;
      d.onclick=(ev)=>{if(window.__suppressFrameClick){window.__suppressFrameClick=false;return;} if(playing)stop(); const _ctrl=!!(ev&&(ev.ctrlKey||ev.metaKey)); if(_ctrl){ if(typeof window.__frameSelToggle==='function') window.__frameSelToggle(i); else if(window.__frameSel) window.__frameSel.add(i); if(typeof window.__syncRangeFieldsFromSel==='function') window.__syncRangeFieldsFromSel(); cur.f=i; sync(); return; } if(ev&&ev.shiftKey&&window.__frameSelAnchor!=null){const _an=Math.min(frames.length-1,Math.max(0,window.__frameSelAnchor));const _lo=Math.min(_an,i),_hi=Math.max(_an,i);if(typeof window.__setFrameRangeSel==='function') window.__setFrameRangeSel(_lo,_hi); if(typeof window.__frameSelSetRange==='function') window.__frameSelSetRange(_lo,_hi); cur.f=i;sync();return;} window.__frameSelAnchor=i; if(typeof window.__frameSelSetList==='function') window.__frameSelSetList([i]); else if(window.__frameSel){ window.__frameSel.clear(); window.__frameSel.add(i); } if(typeof window.__syncRangeFieldsFromSel==='function') window.__syncRangeFieldsFromSel(); cur.f=i;sync()};
      t.append(d)
    });
  }
  const sig=frames.length+'|'+bg+'|'+LM.map(m=>[m.n,m.v,m.o,!!m.s,m.type,m.blend,m.blur,m.chroma,m.glow,m.glowOn,m.glowC,JSON.stringify(m.rig||null)].join('~')).join(';');
  if(full||sig!==_tlSig){markAllThumbs();_tlSig=sig}
  const _rfEl=$('rf'),_rtEl=$('rt');const _hasRng=!!((_rfEl&&_rfEl.value)||(_rtEl&&_rtEl.value));let _rngA=-1,_rngB=-2;if(_hasRng&&frames.length){_rngA=Math.min(frames.length,Math.max(1,Math.round(+((_rfEl&&_rfEl.value)||1))))-1;_rngB=Math.min(frames.length,Math.max(_rngA+1,Math.round(+((_rtEl&&_rtEl.value)||frames.length))))-1;}frames.forEach((f,i)=>{const d=t.children[i];if(!d)return;const _fselOn=(window.__frameSel&&typeof window.__frameSel.has==='function'&&window.__frameSel.has(i)); const cls='fr'+(i==cur.f?' cur':'')+((_fselOn||(_hasRng&&i>=_rngA&&i<=_rngB))?' sel':'')+(f.label?' labeled':'')+(f.comment?' commented':'');if(d.className!==cls)d.className=cls;const base=`${i+1}${f.h>1?' x'+f.h:''}${CAM.some(k=>k.f==i)?' cam':''}${FX.some(c=>c.f==i)?' fx':''}`;const label=f.label?`${base} ${String(f.label).slice(0,10)}`:base;const n=d._lab||d.lastChild;if(n){if(n.nodeType===3){if(n.nodeValue!==label)n.nodeValue=label}else if(n.textContent!==label)n.textContent=label}d.title=`Frame ${i+1}${f.label?' - '+f.label:''}${f.comment?'\n'+f.comment:''}`; const col=(f.label&&f.labelColor)?f.labelColor:''; if(d.dataset.lc!==col){d.dataset.lc=col; d.style.borderTop = col ? ('3px solid '+col) : ''; } const lc=d._fm&&d._fm.lc; if(lc){ const txt=f.label?String(f.label).slice(0,18):''; if(lc.textContent!==txt) lc.textContent=txt; const bgc=(f.label&&(f.labelColor||'#ffd166'))||''; lc.style.background=bgc||''; lc.style.display = f.label ? 'block' : 'none'; } });
  $('info').textContent=`Frame ${cur.f+1}/${frames.length} · ${(frames.reduce((s,f)=>s+f.h,0)/(+$('fps').value||12)).toFixed(1)}s`+((window.__frameSel&&window.__frameSel.size>1)?` · ${window.__frameSel.size} selected`:'');
  renderFrameTags();
  if(window.__updateCamStatus) window.__updateCamStatus();
  const sc=$('scrub');if(sc){sc.max=frames.length;sc.value=cur.f+1}
  if(_tlVisible!==cur.f){const s=t.children[cur.f];s&&s.scrollIntoView({block:'nearest',inline:'nearest'});_tlVisible=cur.f}
  if(window.__timelineAfterBuild)try{window.__timelineAfterBuild()}catch(e){}
  /* Feature hooks run inside buildTL itself so handlers that captured the original
     reference (bound in 07/08 before 14 loads) still get them. */
  if(window.__gapDecorateTL)try{window.__gapDecorateTL()}catch(e){}
  if(directorCoach&&directorCoach.steps.length)renderDirectorChecklist();else updateCoachHighlights()
}
const __layerSel = (window.__layerSel = window.__layerSel || new Set());
function __layerDescendants(folderIdx){
  const out=[];
  const kids=(idx)=>{ LM.forEach((m,i)=>{ if(m && m.group===idx){ out.push(i); if(m.type==='folder') kids(i); } }); };
  kids(folderIdx);
  return out;
}
function __layerBlockIndices(idxs){
  const set=new Set();
  (idxs||[]).forEach(i=>{
    i=+i; if(!Number.isFinite(i)||!LM[i]) return;
    set.add(i);
    if(LM[i].type==='folder') __layerDescendants(i).forEach(j=>set.add(j));
  });
  return [...set].sort((a,b)=>a-b);
}
function __remapLayerRefs(map){
  // map: oldIndex -> newIndex (or -1 removed)
  const mapi = (v)=> (v==null || v==='') ? v : (map.has(+v) ? map.get(+v) : v);
  LM.forEach(m=>{
    if(!m) return;
    if(m.group!=null) { const nv=mapi(m.group); if(nv==null||nv===-1) delete m.group; else m.group=nv; }
    if(m.mask!=null) { const nv=mapi(m.mask); if(nv==null||nv===-1) delete m.mask; else m.mask=nv; }
    if(Array.isArray(m.masks)) { m.masks = m.masks.map(x=>mapi(x)).filter(x=>x!=null&&x!==-1); if(!m.masks.length) delete m.masks; }
    if(m.parent!=null) { const nv=mapi(m.parent); if(nv==null||nv===-1) delete m.parent; else m.parent=nv; }
  });
  if(typeof cur!=='undefined' && cur) cur.l = map.has(cur.l) ? Math.max(0,map.get(cur.l)) : cur.l;
  if(typeof UP!=='undefined' && UP){
    if(UP.target!=null) { const nv=mapi(UP.target); UP.target=(nv===-1?null:nv); }
  }
  // layer timeline keys/spans are stored by string layer index on scene.layerTimeline
  try{
    const sc = (typeof SC!=='undefined' && SC && SC[typeof si!=='undefined'?si:0]) ? SC[si] : null;
    if(sc && sc.layerTimeline && typeof sc.layerTimeline==='object'){
      const old=sc.layerTimeline, neu={};
      Object.keys(old).forEach(k=>{
        const ik=+k; if(!Number.isFinite(ik)) { neu[k]=old[k]; return; }
        const nk=map.has(ik)?map.get(ik):ik;
        if(nk==null||nk===-1) return;
        neu[String(nk)]=old[k];
      });
      sc.layerTimeline=neu;
    }
  }catch(_){ }
  // selected layers
  const ns=new Set();
  __layerSel.forEach(i=>{ const nv=map.has(+i)?map.get(+i):+i; if(nv!=null&&nv!==-1) ns.add(nv); });
  __layerSel.clear(); ns.forEach(v=>__layerSel.add(v));
}
function __moveLayerBlock(srcIdxs, insertBefore){
  const src = __layerBlockIndices(srcIdxs).filter(i=>i>=0&&i<LM.length);
  if(!src.length) return false;
  const srcSet=new Set(src);
  const minSrc=Math.min(...src), maxSrc=Math.max(...src);
  // no-op if dropping inside the same block
  if(insertBefore>=minSrc && insertBefore<=maxSrc+1) return false;
  const moving = src.map(i=>LM[i]);
  const keep = LM.filter((_,i)=>!srcSet.has(i));
  // compute insert index in keep array
  let ins = keep.length; // default append
  // insertBefore is index in original array
  let countBefore = 0;
  for(let i=0;i<insertBefore;i++){ if(!srcSet.has(i)) countBefore++; }
  ins = Math.max(0, Math.min(keep.length, countBefore));
  const next = keep.slice(0,ins).concat(moving, keep.slice(ins));
  // build remap old->new
  const map=new Map();
  // indices that stayed
  let k=0;
  for(let i=0;i<LM.length;i++){
    if(srcSet.has(i)) continue;
    // where did this item land?
    // it is at position k in keep, which lands at k + (k>=ins?moving.length:0)
    const newIndex = k + (k>=ins?moving.length:0);
    map.set(i,newIndex);
    k++;
  }
  src.forEach((oldI, j)=>{ map.set(oldI, ins+j); });
  // remap references using old LM references? need to remap before replacing LM? but values are objects
  // remap refs in objects (they contain index numbers)
  const oldLM = LM.slice();
  // temporarily set global LM to next for helpers? no, use next directly
  // remap on next objects
  const remapObjList = (list)=>{
    list.forEach(m=>{
      if(!m) return;
      if(m.group!=null) { const nv=map.has(+m.group)?map.get(+m.group):m.group; if(nv==null||nv===-1) delete m.group; else m.group=nv; }
      if(m.mask!=null) { const nv=map.has(+m.mask)?map.get(+m.mask):m.mask; if(nv==null||nv===-1) delete m.mask; else m.mask=nv; }
      if(Array.isArray(m.masks)) { m.masks = m.masks.map(x=>map.has(+x)?map.get(+x):x).filter(x=>x!=null&&x!==-1); if(!m.masks.length) delete m.masks; }
      if(m.parent!=null) { const nv=map.has(+m.parent)?map.get(+m.parent):m.parent; if(nv==null||nv===-1) delete m.parent; else m.parent=nv; }
    });
  };
  remapObjList(next);
  // remap cur/UP
  if(typeof cur!=='undefined'&&cur) cur.l = map.has(cur.l)?Math.max(0, Math.min(next.length-1, map.get(cur.l))):cur.l;
  if(typeof UP!=='undefined'&&UP && UP.target!=null){ const nv=map.has(+UP.target)?map.get(+UP.target):UP.target; UP.target=(nv===-1?null:nv); }
  // remap layerTimeline
  try{
    const sc = (typeof SC!=='undefined' && SC && SC[typeof si!=='undefined'?si:0]) ? SC[si] : null;
    if(sc && sc.layerTimeline && typeof sc.layerTimeline==='object'){
      const old=sc.layerTimeline, neu={};
      Object.keys(old).forEach(k=>{
        const ik=+k; if(!Number.isFinite(ik)) { neu[k]=old[k]; return; }
        const nk=map.has(ik)?map.get(ik):ik; if(nk==null||nk===-1) return; neu[String(nk)]=old[k];
      });
      sc.layerTimeline=neu;
    }
  }catch(_){ }
  // remap selection
  const ns=new Set(); __layerSel.forEach(i=>{ const nv=map.has(+i)?map.get(+i):+i; if(nv!=null&&nv!==-1) ns.add(nv); }); __layerSel.clear(); ns.forEach(v=>__layerSel.add(v));
  // commit
  LM.length=0; next.forEach(m=>LM.push(m));
  // reorder per-frame layer data to match layer indices.
  try{
    if(typeof frames!=='undefined' && Array.isArray(frames)){
      frames.forEach(fr=>{
        if(!fr) return;
        if(Array.isArray(fr.c)){
          const arr=fr.c; const n=new Array(LM.length).fill(null);
          for(let i=0;i<oldLM.length;i++){ const ni=map.get(i); if(ni!=null&&ni!==-1 && ni<n.length) n[ni]=arr[i]; }
          // preserve any extra canvases? no
          fr.c=n;
        }
        // v and rig are objects keyed by layer index
        ['v','rig'].forEach(key=>{
          const obj=fr[key];
          if(obj && typeof obj==='object' && !Array.isArray(obj)){
            const n={};
            Object.keys(obj).forEach(k=>{
              const ik=+k; if(!Number.isFinite(ik)){ n[k]=obj[k]; return; }
              const ni=map.get(ik); if(ni!=null&&ni!==-1) n[String(ni)]=obj[k];
            });
            fr[key]=n;
          }
        });
      });
    }
  }catch(_){ }
  return true;
}
function buildLY(){
  const L=$('lys');
  try{ [...__layerSel].forEach(i=>{ if(!LM[i]) __layerSel.delete(i); }); }catch(_){ }
  const active=document.activeElement;
  const keepName = active && active.tagName==='INPUT' && active.dataset && active.dataset.layerName!=null ? {i:+active.dataset.layerName, start:active.selectionStart, end:active.selectionEnd} : null;
  L.innerHTML='';
  // Virtual Camera layer row (queue 31 pass 3 / post-57 C19): selects keyed camera controls.
  {
    const cd=document.createElement('div'); cd.className='ly camLayer'+(window.__camLayerSel?' cur':''); cd.id='camLayerRow';
    cd.title='Camera layer (select to edit/key camera pan, zoom, angle, 3D RotX/RotY/Persp)';
    const ci=document.createElement('span'); ci.textContent='C'; ci.style.cssText='font-size:10px;padding:0 3px;color:var(--accent,#7df9ff)';
    const cn=document.createElement('span'); cn.textContent='Camera'; cn.style.cssText='flex:1;font-size:12px;text-align:left;font-weight:600';
    const cm=document.createElement('span'); cm.textContent='CAM'; cm.style.cssText='font-size:9px;color:var(--mu)';
    cd.append(ci,cn,cm);
    cd.onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; window.__camLayerSel=true; buildLY(); if(typeof camUI==='function')camUI(); if(typeof window.__updateCamStatus==='function')window.__updateCamStatus(); };
    L.append(cd);
  }
  [...LM.keys()].reverse().forEach(i=>{const m=LM[i],d=document.createElement('div');d.className='ly'+(i==cur.l&&!window.__camLayerSel?' cur':'');
  { let _g=m.group,_dep=0,_hide=false,_c=0; while(_g!=null&&LM[_g]&&LM[_g].type==='folder'&&_c++<8){_dep++;if(LM[_g].open===false)_hide=true;_g=LM[_g].group;} if(_dep){d.style.marginLeft=(14*_dep)+'px';if(_hide)d.style.display='none';} }
  const e=document.createElement('button');e.textContent=m.v?'\u25cf':'\u25cb';e.title='Show or hide';e.onclick=ev=>{ev.stopPropagation();if(window.__procBlock&&window.__procBlock())return;m.v=!m.v;buildLY();render();frames.forEach((_,k)=>thumb(k))};
  const n=document.createElement('input');n.type='text';n.value=m.n;n.placeholder='Layer name';n.dataset.layerName=String(i);
  n.title='Layer name (click to rename)'+(m.mask!=null?' | masked by L'+((+m.mask)+1):'')+(m.maskRole?' | MASK SOURCE':'')+(m.group!=null?' | folder L'+((+m.group)+1):'')+(((m.depth==null?1:+m.depth)!==1)?(' | depth '+Math.round((m.depth==null?1:+m.depth)*100)+'%'):'' );
    n.onclick=ev=>ev.stopPropagation();
    n.onpointerdown=ev=>ev.stopPropagation();
    n.onmousedown=ev=>ev.stopPropagation();
    n.ontouchstart=ev=>ev.stopPropagation();
    n.onkeydown=ev=>{ev.stopPropagation(); if(ev.key==='Enter'){ev.preventDefault(); n.blur();}};
    n.oninput=()=>{if(window.__procBlock&&window.__procBlock()){n.value=m.n||'';return}m.n=n.value;save();};
    n.onchange=()=>{if(window.__procBlock&&window.__procBlock()){n.value=m.n||'';return}m.n=n.value;save();};
    n.onblur=()=>{if(window.__procBlock&&window.__procBlock()){n.value=m.n||'';return}m.n=n.value;save();};
    n.onfocus=()=>{cur.l=i;[...L.children].forEach(c=>c.classList.remove('cur'));d.classList.add('cur');syncRigUI()};
  const meta=document.createElement('span');
  const _masks = (typeof window.__layerMasks==='function') ? window.__layerMasks(m) : ((m.mask!=null)?[m.mask]:[]);
  const _maskedBy = _masks.length ? ('CLIP:'+_masks.map(x=>'L'+((+x)+1)).join('+')) : '';
  const _maskFor = m.maskRole ? ('MASK' + (LM.some((x,xi)=> (typeof window.__layerMasks==='function'?window.__layerMasks(x):((x&&x.mask!=null)?[x.mask]:[])).includes(i) )?'':'*')) : '';
  meta.textContent = _maskedBy || _maskFor || (m.guide?'GUIDE':'');
  meta.title = _maskedBy ? ('Clipped/masked by ' + _masks.map(x=>'L'+((+x)+1)+' ('+((LM[x]&&LM[x].n)||'')+')').join(', ')) : (_maskFor ? 'Mask source layer (hidden from normal draw; used by clipped layers)' : (m.guide?'Guide layer (hidden in export)':''));
  meta.style.cssText='font-size:9px;color:var(--mu);padding:0 2px;white-space:nowrap;'+(meta.textContent?'':'display:none;');
  const o=document.createElement('input');o.type='range';o.min=5;o.max=100;o.value=m.o*100;o.onclick=ev=>ev.stopPropagation();o.oninput=()=>{if(window.__procBlock&&window.__procBlock()){o.value=String(Math.round((m.o==null?1:m.o)*100));return}m.o=o.value/100;render();frames.forEach((_,k)=>thumb(k))};
  const hb=document.createElement('button');hb.textContent=(m.type==='rig'||m.type==='bone')?'R':(m.type==='folder'?(m.open===false?'\u25b8':'\u25be'):(m.type==='symbol'?'I':(m.type==='mask'?'K':'H')));hb.title=(m.type==='rig'||m.type==='bone')?'Rig layer':(m.type==='folder'?'Folder (click to collapse/expand label)':(m.type==='symbol'?'Symbol instance layer':(m.type==='mask'?'Mask layer (hold/frame behavior)':'Hold: show this drawing in every frame')));hb.className=(m.s||(m.type==='folder'&&m.open===false))?'on':'';hb.onclick=ev=>{ev.stopPropagation();if((m.type==='rig'||m.type==='bone')){cur.l=i;buildLY();syncRigUI();return} if(window.__procBlock&&window.__procBlock())return; if(m.type==='folder'){m.open=m.open===false;buildLY();save();return;} toggleHold(i)};
  const _inhLock = !m.lock && (window.__isLayerLocked ? window.__isLayerLocked(i) : false);
  const lk=document.createElement('button');lk.textContent=(m.lock||_inhLock)?'\uD83D\uDD12':'\uD83D\uDD13';lk.title=m.lock?'Unlock layer':(_inhLock?'Locked by parent folder (unlock folder)':'Lock layer (prevents accidental edits)');lk.className=(m.lock||_inhLock)?'on':'';lk.onclick=ev=>{ev.stopPropagation();if(window.__procBlock&&window.__procBlock())return;if(_inhLock){flash('Parent folder is locked');return;}m.lock=!m.lock;buildLY();save();};
  const so=document.createElement('button');so.textContent='S';so.title=m.solo?'Unsolo layer':'Solo layer';so.className=m.solo?'on':'';so.onclick=ev=>{ev.stopPropagation();if(window.__procBlock&&window.__procBlock())return;m.solo=!m.solo;buildLY();render();save();};
  const gd=document.createElement('button');gd.textContent='G';gd.title=m.guide?'Guide layer (hidden in export)':'Mark as guide layer (hidden in export)';gd.className=m.guide?'on':'';gd.onclick=ev=>{ev.stopPropagation();if(window.__procBlock&&window.__procBlock())return;m.guide=!m.guide;buildLY();render();save();};
  const mkb=document.createElement('button');mkb.textContent='M';mkb.title=m.maskRole?'Mask source layer (used by masked layers, not drawn). Click to unmark.':'Mark as mask source layer (used by masked layers, not drawn)';mkb.className=m.maskRole?'on':'';mkb.onclick=ev=>{ev.stopPropagation();if(window.__procBlock&&window.__procBlock())return;m.maskRole=!m.maskRole; if(m.maskRole){ if(!m.type||m.type==='raster') m.type='mask'; } else if(m.type==='mask'){ m.type='raster'; } buildLY();render();save();};
  const linkM=document.createElement('button');linkM.textContent='ML';linkM.title='Use this mask source for the currently active layer (adds to mask stack)';linkM.style.display=m.maskRole?'':'none';linkM.onclick=ev=>{ev.stopPropagation();if(window.__procBlock&&window.__procBlock())return; if(!LM[cur.l]||cur.l===i){flash('Select a target layer first');return;} if(window.__addLayerMask) window.__addLayerMask(LM[cur.l], i); else LM[cur.l].mask=i; m.maskRole=true; buildLY(); render(); save(); flash('Layer '+(cur.l+1)+' masked by L'+(i+1));};
  if(__layerSel.has(i)) d.style.outline = (i===cur.l ? '1px solid var(--ac,#5aa2ff)' : '1px solid rgba(90,162,255,.55)');
  d.draggable=true;
  d.ondragstart=(ev)=>{ try{ ev.dataTransfer.effectAllowed='move'; ev.dataTransfer.setData('text/plain', String(i)); }catch(_){ } window.__dragLayerIdx=i; window.__dragLayerMulti = (__layerSel.has(i) && __layerSel.size>1) ? [...__layerSel] : [i]; };
  d.ondragover=(ev)=>{ ev.preventDefault(); try{ ev.dataTransfer.dropEffect='move'; }catch(_){ }
    const r=d.getBoundingClientRect(); const y=ev.clientY-r.top; const h=Math.max(1,r.height);
    const isFolder = (LM[i] && LM[i].type==='folder');
    if(isFolder && y>h*0.25 && y<h*0.75){ d.style.outline='1px dashed var(--accent,#7df9ff)'; d.style.boxShadow='inset 0 0 0 2px rgba(125,249,255,.15)'; }
    else { d.style.outline=''; d.style.boxShadow = (y < h/2) ? 'inset 0 2px 0 var(--accent,#7df9ff)' : 'inset 0 -2px 0 var(--accent,#7df9ff)'; }
    window.__dragLayerOverPos = (y < h/2) ? 'before' : 'after';
  };
  d.ondragleave=()=>{ d.style.outline = __layerSel.has(i) ? (i===cur.l ? '1px solid var(--ac,#5aa2ff)' : '1px solid rgba(90,162,255,.55)') : ''; d.style.boxShadow=''; };
  d.ondrop=(ev)=>{ ev.preventDefault(); const pos = window.__dragLayerOverPos || 'after'; d.style.outline = __layerSel.has(i) ? (i===cur.l ? '1px solid var(--ac,#5aa2ff)' : '1px solid rgba(90,162,255,.55)') : ''; d.style.boxShadow=''; const src = (window.__dragLayerIdx!=null)?+window.__dragLayerIdx:(()=>{ try{return +ev.dataTransfer.getData('text/plain');}catch(_){return NaN;} })(); const multi = Array.isArray(window.__dragLayerMulti)&&window.__dragLayerMulti.length?window.__dragLayerMulti.slice():[src]; window.__dragLayerIdx=null; window.__dragLayerMulti=null; if(!Number.isFinite(src) || !LM[src] || !LM[i]) return; if(window.__procBlock&&window.__procBlock()) return; const srcM=LM[src], dstM=LM[i];
    // drag mask-source onto target => mask target by source; drag normal onto mask-source => mask dragged by source (single-item only)
    if(multi.length===1 && srcM.maskRole && !dstM.maskRole && src!==i){ if(window.__addLayerMask) window.__addLayerMask(dstM, src); else dstM.mask=src; srcM.maskRole=true; buildLY(); render(); save(); flash('Layer '+(i+1)+' masked by L'+(src+1)); return; }
    if(multi.length===1 && dstM.maskRole && !srcM.maskRole && src!==i){ if(window.__addLayerMask) window.__addLayerMask(srcM, i); else srcM.mask=i; dstM.maskRole=true; buildLY(); render(); save(); flash('Layer '+(src+1)+' masked by L'+(i+1)); return; }
    // drop on folder middle => nest/unnest (preserve existing behavior)
    const r=d.getBoundingClientRect(); const y=ev.clientY-r.top; const h=Math.max(1,r.height);
    const middle = (y>h*0.25 && y<h*0.75);
    if(dstM.type==='folder' && middle && src!==i){
      let g=i, c=0, bad=false; const srcBlock=new Set(__layerBlockIndices(multi)); while(g!=null && LM[g] && c++<20){ if(srcBlock.has(g)){ bad=true; break; } g=LM[g].group; }
      if(bad){ flash('Cannot nest folder into its own descendant'); return; }
      const srcRoots = __layerBlockIndices(multi).filter(ix=>{ const p=LM[ix]&&LM[ix].group; return !(p!=null && __layerBlockIndices(multi).includes(p)); });
      // toggle out if single root already in this folder
      if(srcRoots.length===1 && LM[srcRoots[0]] && LM[srcRoots[0]].group===i){ delete LM[srcRoots[0]].group; buildLY(); save(); flash((LM[srcRoots[0]].type==='folder'?'Folder':'Layer')+' removed from folder'); return; }
      srcRoots.forEach(ix=>{ if(LM[ix] && ix!==i) LM[ix].group=i; });
      buildLY(); save(); flash((srcRoots.length===1?((LM[srcRoots[0]].type==='folder'?'Folder':'Layer')):(srcRoots.length+' items'))+' moved into folder '+(dstM.n||('L'+(i+1)))); return;
    }
    // reorder (supports folder block + multi-select)
    if(src===i && multi.length===1) return;
    // Layer list is rendered reversed (highest index at top). Visual "before" means higher array index.
    const insertBefore = pos==='before' ? (i+1) : i;
    const moved = __moveLayerBlock(multi, insertBefore);
    if(!moved) { flash('No layer move (already in place)'); return; }
    buildLY(); render(); if(typeof save==='function') save();
    flash((multi.length>1? (multi.length+' layers') : ((LM[cur.l]&&LM[cur.l].type==='folder')?'Folder block':'Layer'))+' reordered');
  };
  d.onclick=(ev)=>{ if(ev.target && (ev.target.tagName==='INPUT' || ev.target.tagName==='BUTTON' || ev.target.closest('input,button'))) return;
    if(ev.shiftKey && window.__layerSelAnchor!=null){ const a=Math.min(LM.length-1,Math.max(0,+window.__layerSelAnchor)); const lo=Math.min(a,i), hi=Math.max(a,i); __layerSel.clear(); for(let k=lo;k<=hi;k++) __layerSel.add(k); }
    else if(ev.ctrlKey || ev.metaKey){ if(__layerSel.has(i)) __layerSel.delete(i); else __layerSel.add(i); window.__layerSelAnchor=i; }
    else { __layerSel.clear(); __layerSel.add(i); window.__layerSelAnchor=i; }
    window.__camLayerSel=false; cur.l=i; buildLY(); syncRigUI();
  };d.append(e,lk,n,meta,hb,so,gd,mkb,linkM,o);L.append(d)});
  syncRigUI();
  const lb=$('lblend'); if(lb && LM[cur.l]) lb.value=LM[cur.l].blend||'source-over';
  const mb=$('mblur'); if(mb && LM[cur.l]) mb.value=+(LM[cur.l].blur||0);
  const cb=$('chroma'); if(cb && LM[cur.l]) cb.value=+(LM[cur.l].chroma||0);
  const ls=$('laySat'); if(ls && LM[cur.l]) ls.value=String(LM[cur.l].sat==null?100:LM[cur.l].sat);
  const lhue=$('layHue'); if(lhue && LM[cur.l]) lhue.value=String(LM[cur.l].hue==null?0:LM[cur.l].hue);
  const lsv=$('laySatV'); if(lsv && LM[cur.l]) lsv.textContent=(LM[cur.l].sat==null?100:LM[cur.l].sat)+'%';
  const lhv=$('layHueV'); if(lhv && LM[cur.l]) lhv.textContent=String(LM[cur.l].hue==null?0:LM[cur.l].hue);
  const lbri=$('layBri'); if(lbri && LM[cur.l]) lbri.value=String(LM[cur.l].bri==null?100:LM[cur.l].bri);
  const lcon=$('layCon'); if(lcon && LM[cur.l]) lcon.value=String(LM[cur.l].con==null?100:LM[cur.l].con);
  const lbriv=$('layBriV'); if(lbriv && LM[cur.l]) lbriv.textContent=(LM[cur.l].bri==null?100:LM[cur.l].bri)+'%';
  const lconv=$('layConV'); if(lconv && LM[cur.l]) lconv.textContent=(LM[cur.l].con==null?100:LM[cur.l].con)+'%';
  const ldepth=$('layDepth'); if(ldepth && LM[cur.l]) ldepth.value=String(Math.round((LM[cur.l].depth==null?1:LM[cur.l].depth)*100));
  const ldepthv=$('layDepthV'); if(ldepthv && LM[cur.l]) ldepthv.textContent=Math.round((LM[cur.l].depth==null?1:LM[cur.l].depth)*100)+'%';
  const msk=$('maskStatus'); if(msk && LM[cur.l]){ const m=LM[cur.l]; const masks=(typeof window.__layerMasks==='function')?window.__layerMasks(m):((m.mask!=null)?[m.mask]:[]); const valid=masks.filter(mi=>LM[mi]); const by=valid.length?('Masked by '+valid.map(mi=>'L'+(mi+1)+' "'+(LM[mi].n||'')+'"').join(', ')):''; const usedBy=LM.map((x,xi)=>{ if(!x) return null; const ms=(typeof window.__layerMasks==='function')?window.__layerMasks(x):((x.mask!=null)?[x.mask]:[]); return ms.includes(cur.l)?('L'+(xi+1)):null; }).filter(Boolean); const mode=(typeof window.__maskMode==='function')?window.__maskMode(m):((m&&m.maskMode)||'alpha'); const src=m.maskRole?('Mask source'+(usedBy.length?(' for '+usedBy.join(', ')):' (not assigned)')):''; msk.textContent = (by? (by+' ? mode: '+mode) : '') || src || 'Mask: none'; }
  const mmode=$('maskMode'); if(mmode && LM[cur.l]){ const mv=(typeof window.__maskMode==='function')?window.__maskMode(LM[cur.l]):((LM[cur.l].maskMode)||'alpha'); if(mmode.value!==mv) mmode.value=mv; }
  if(window.__renderMaskStackUI) window.__renderMaskStackUI();
  const linv=$('layInv'); if(linv && LM[cur.l]) linv.checked=!!LM[cur.l].inv;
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
  const _fr = (typeof frames!=='undefined'&&frames&&frames[cur.f])?frames[cur.f]:null;
  const fl=$('frLabel'), fc=$('frComment'), flc=$('frLabelColor');
  if(fl && document.activeElement!==fl) fl.value = (_fr&&_fr.label)||'';
  if(fc && document.activeElement!==fc) fc.value = (_fr&&_fr.comment)||'';
  if(flc && document.activeElement!==flc) flc.value = (_fr&&_fr.labelColor)||flc.value||'#ffd166';
  const layOp=$('layOp'), layOpV=$('layOpV'), layBlur=$('layBlur'), layBlurV=$('layBlurV'), layChroma=$('layChroma'), layChromaV=$('layChromaV'); const _lm=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(layOp && document.activeElement!==layOp){ const ov=Math.round(((_lm&&_lm.o==null?1:_lm?_lm.o:1))*100); layOp.value=String(Math.max(0,Math.min(100,ov))); if(layOpV) layOpV.textContent=layOp.value+'%'; } if(layBlur && document.activeElement!==layBlur){ const bv=Math.max(0,Math.min(20,Math.round(+((_lm&&_lm.blur)||0)))); layBlur.value=String(bv); if(layBlurV) layBlurV.textContent=String(bv); } if(layChroma && document.activeElement!==layChroma){ const cv=Math.max(0,Math.min(20,Math.round(+((_lm&&_lm.chroma)||0)))); layChroma.value=String(cv); if(layChromaV) layChromaV.textContent=String(cv); }
  const apx=$('apx'), apy=$('apy'); const _lm2=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null;
  if(_lm2){ if(apx && document.activeElement!==apx) apx.value=String((_lm2.px==null?0.5:+_lm2.px)); if(apy && document.activeElement!==apy) apy.value=String((_lm2.py==null?0.5:+_lm2.py)); }
  mouthUI();fxUI();if(window.__upgradeSync)window.__upgradeSync();save();scheduleWave()
}
let Z=1,PX=0,PY=0,pan=null,clip=null,ACX,ASRC,G1,G2,G3;const aud=new Audio(),aud2=new Audio(),aud3=new Audio();
const applyV=()=>{$('wrap').style.transform=`translate(${PX}px,${PY}px) scale(${Z})`};
$('stage').addEventListener('wheel',e=>{e.preventDefault();const r=$('wrap').getBoundingClientRect(),a0=r.left+r.width/2,b0=r.top+r.height/2,nz=Math.min(8,Math.max(.25,Z*(e.deltaY<0?1.15:1/1.15))),ux=(e.clientX-a0)/Z,uy=(e.clientY-b0)/Z;PX+=e.clientX-ux*nz-a0;PY+=e.clientY-uy*nz-b0;Z=nz;applyV()},{passive:false});
$('fit').onclick=()=>{Z=1;PX=PY=0;applyV()};
const clone=f=>{const o={h:f.h,c:f.c.map(c=>{const m=mk();m.getContext('2d').drawImage(c,0,0);if(c._t)m._t=[...c._t];return m}),v:f.v?JSON.parse(JSON.stringify(f.v)):{},rig:f.rig?Object.fromEntries(Object.entries(f.rig).map(([k,v])=>[k,rigCopy(v)])):undefined,fx:f.fx}; if(f.label) o.label=String(f.label); if(f.comment) o.comment=String(f.comment); if(f.labelColor) o.labelColor=String(f.labelColor); if(f.beat) o.beat=String(f.beat); if(Array.isArray(f.txt)&&f.txt.length) o.txt=JSON.parse(JSON.stringify(f.txt)); if(Array.isArray(f.actions)&&f.actions.length) o.actions=JSON.parse(JSON.stringify(f.actions)); if(f.poseKey)o.poseKey=f.poseKey; if(window.__upgradeCloneFrame)window.__upgradeCloneFrame(f,o);return o};
const cloneLM = ()=>LM.map(m=>({ ...m, rig:m.rig?rigCopy(m.rig):m.rig }));
$('fc').onclick=()=>{ 
  const _hasRange = (typeof window.__hasFrameRange==='function') ? window.__hasFrameRange() : false;
  if(_hasRange && typeof window.__copyFrameRange==='function'){ window.__copyFrameRange(); return; }
  clip=clone(frames[cur.f]); window.__lastClipKind='frame'; $('info').textContent='Frame copied'
};
$('fp').onclick=()=>{if(window.__procBlock&&window.__procBlock())return; 
  if(window.__lastClipKind==='range' && typeof window.__pasteFrameRange==='function'){ window.__pasteFrameRange(); return; }
  if(!clip)return;if(clip.c.length!=LM.length){$('info').textContent='Layer count changed since copy';return}frames.splice(cur.f+1,0,clone(clip));if(window.__timelineFramesInsert)window.__timelineFramesInsert(cur.f+1,1);hist=[];go(cur.f+1)};
/* Soft bloat warning for imports that live inside the project JSON (base64 audio, per-frame BG/prop images).
   Returns '' when the file is within a comfortable size, otherwise a short user-facing note. */
window.__largeAssetNote=function(kind,bytes){
  const mb=(+bytes||0)/(1024*1024); const lim=kind==='audio'?8:4; if(mb<lim) return '';
  if(kind==='audio') return 'Large audio ('+mb.toFixed(1)+' MB): stored inside the project JSON as base64, which may slow saving/autosave - consider a shorter or compressed clip.';
  if(kind==='bg') return 'Large background image ('+mb.toFixed(1)+' MB): saved per frame - avoid copying it to many frames if autosave feels slow.';
  return 'Large image ('+mb.toFixed(1)+' MB): stored inside the project as a canvas, which may slow saving/autosave.';
};
$('ab').onclick=()=>$('au').click();
$('au').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(window.__procBlock&&window.__procBlock())return;if(aud.src&&aud.src.startsWith('blob:'))URL.revokeObjectURL(aud.src);const sc=SC[si];aud.src=URL.createObjectURL(f);sc.au=aud.src;sc.auD=await new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x.onerror=()=>r('');x.readAsDataURL(f)});let _dur=0;try{const _b=await decBuf(sc.auD);_dur=_b?_b.duration:0}catch(_){} sc.auName=f.name||'Dialogue'; sc.auDur=_dur; sc.lipSync=null; if(window.__audioLibAuto){try{const _a=await window.__audioLibAuto(sc.auName,sc.auD,{kind:'import',mime:f.type,size:f.size,dur:_dur});if(_a)sc.auId=_a.id}catch(_){}}const _w=window.__largeAssetNote?window.__largeAssetNote('audio',f.size):'';$('info').textContent='Dialogue loaded: '+f.name+(_w?' - '+_w:'');save();drawWave();};
async function acx(){if(!ACX){ACX=new AudioContext();ASRC=ACX.createMediaElementSource(aud);aud.volume=1;G1=ACX.createGain();const _dv=+$('dv').value;const _dm=!!($('dm')&&$('dm').checked);G1.gain.value=_dm?0:((Number.isFinite(_dv)?_dv:100)/100);window.P1=ACX.createStereoPanner?ACX.createStereoPanner():null; if(window.P1) window.P1.pan.value=((+$('dp').value||0)/100); ASRC.connect(G1); if(window.P1){G1.connect(window.P1); window.P1.connect(ACX.destination);} else {G1.connect(ACX.destination);} aud2.volume=1;const S2=ACX.createMediaElementSource(aud2);G2=ACX.createGain();const _mm=!!($('mm')&&$('mm').checked);G2.gain.value=_mm?0:((Number.isFinite(+$('mv').value)?+$('mv').value:40)/100);window.P2=ACX.createStereoPanner?ACX.createStereoPanner():null; if(window.P2) window.P2.pan.value=((+$('mpan').value||0)/100); S2.connect(G2); if(window.P2){G2.connect(window.P2); window.P2.connect(ACX.destination);} else {G2.connect(ACX.destination);} aud3.volume=1;const S3=ACX.createMediaElementSource(aud3);G3=ACX.createGain();window.G3V=ACX.createGain();window.G3V.gain.value=1;const _fm=!!($('fm')&&$('fm').checked);G3.gain.value=_fm?0:((Number.isFinite(+$('fv').value)?+$('fv').value:70)/100);window.P3=ACX.createStereoPanner?ACX.createStereoPanner():null; if(window.P3) window.P3.pan.value=((+$('fxpan').value||0)/100); S3.connect(window.G3V); window.G3V.connect(G3); if(window.P3){G3.connect(window.P3); window.P3.connect(ACX.destination);} else {G3.connect(ACX.destination);} }await ACX.resume();try{if(window.__refreshAudioMixGains)window.__refreshAudioMixGains()}catch(e){}}
