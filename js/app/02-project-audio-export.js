let busy=false,stopF=false,SC=[{n:'Scene 1',au:''}],si=0;
function commit(){const s=SC[si];s.LM=LM;s.frames=frames;s.bg=bg;s.fps=+$('fps').value||12;s.d1=+$('d1').value||0;s.d2=+$('d2').value||0;s.d3=+$('d3').value||0;const _dv=+$('dv').value; s.dv=Number.isFinite(_dv)?_dv:100; const _mv=+$('mv').value; s.mv=Number.isFinite(_mv)?_mv:40; const _fv=+$('fv').value; s.fv=Number.isFinite(_fv)?_fv:70; s.dm=!!($('dm')&&$('dm').checked); s.mm=!!($('mm')&&$('mm').checked); s.fm=!!($('fm')&&$('fm').checked); s.afIn=Math.max(0,+($('afIn')&&$('afIn').value)||0); s.afOut=Math.max(0,+($('afOut')&&$('afOut').value)||0); s.dp=+($('dp')&&$('dp').value)||0; s.mpan=+($('mpan')&&$('mpan').value)||0; s.fp=+($('fxpan')&&$('fxpan').value)||0; s.dSync=(($('dSync')&&$('dSync').value)||s.dSync||'event'); s.mSync=(($('mSync')&&$('mSync').value)||s.mSync||'event'); s.fSync=(($('fSync')&&$('fSync').value)||s.fSync||'event');s.scrubAud=!!($('scrubAud')&&$('scrubAud').checked); s.audFollow=!!($('audFollowTimeline')&&$('audFollowTimeline').checked); s.audExclude={d:!!($('audExD')&&$('audExD').checked),m:!!($('audExM')&&$('audExM').checked),f:!!($('audExF')&&$('audExF').checked)}; s.amix=window.AvaAudioMix?window.AvaAudioMix.normAmix(window.__readAudioMix?window.__readAudioMix():s.amix):s.amix;s.cam=CAM;s.cameraTimeline=CAM;if(!s.layerTimeline||typeof s.layerTimeline!=='object')s.layerTimeline={};s.ref=REF;if(window.__fwCommitRefT)window.__fwCommitRefT(s);s.caps=CAPS;s.mouth=MS;s.fx=FX;s.flashes=FLASHES;s.tk=TK;s.interp=(typeof INTERP_MODE!=='undefined'&&INTERP_MODE==='stepped')?'stepped':'smooth';if(window.__upgradeCommit)window.__upgradeCommit(s)}

function normWaveMarkers(list){
  if(!Array.isArray(list)) return [];
  return list.filter(m=>m&&typeof m==='object').map(m=>{
    const f=Math.max(0,Math.round(+m.f||0));
    const rawLabel=(m.label!=null?m.label:(m.n!=null?m.n:'Marker'));
    const label=(String(rawLabel).slice(0,60)||'Marker');
    const c=String(m.color||'');
    return {f,label,color:/^#[0-9a-fA-F]{6}$/.test(c)?c:'#c792ea'};
  });
}
function packWaveMarkers(s){ return normWaveMarkers(s&&s.waveMarkers); }
function packGuides(s){
  const raw=(s&&Array.isArray(s.guides))?s.guides:[];
  if(window.AvaProjectSchema&&typeof window.AvaProjectSchema.safeGuides==='function') return window.AvaProjectSchema.safeGuides(raw);
  return raw.filter(g=>g&&typeof g==='object'&&(g.axis==='h'||g.axis==='v')&&isFinite(+g.pos)).map(g=>Object.assign({axis:g.axis,pos:Math.max(0,Math.min(100000,Math.round(+g.pos*100)/100))},g.locked?{locked:true}:{}));
}
function restoreFrameActions(f){
  const raw=(f&&Array.isArray(f.actions))?f.actions:[];
  if(!raw.length) return {};
  const RP=(typeof window!=='undefined')?window.AvaRuntimePlayer:null;
  const valid=(RP&&typeof RP.sanitizeActions==='function')?RP.sanitizeActions(raw):raw.filter(a=>a&&typeof a==='object'&&!Array.isArray(a)&&a.code==null&&a.script==null&&typeof (a.type||a.action)==='string'&&!/(eval|script|javascript|function|code)/i.test(String(a.type||a.action)));
  if(!valid.length) return {};
  try{ return {actions:JSON.parse(JSON.stringify(valid))}; }catch(_){ return {}; }
}
function pack(){commit();const _p={v:3,format:'flipbook',tlv:1,si,w:W,h:H,poses:POSES,preloader:(window.__getPreloaderSetting?window.__getPreloaderSetting():(window.AvaRuntimePlayer&&window.AvaRuntimePlayer.normalizePreloader?window.AvaRuntimePlayer.normalizePreloader(window.__preloaderSetting):(window.__preloaderSetting||null))),audioAssets:(window.__audioLibPack?window.__audioLibPack():[]),flashes:SC[si]?SC[si].flashes||[]:[],fxPresets:(window.__getFxPresets?window.__getFxPresets():(window.FX_PRESETS||[])),fxColorPresets:(window.__getFxColorPresets?window.__getFxColorPresets():(window.FX_COLOR_PRESETS||[])),colorPalettes:(window.__getColorPalettes?window.__getColorPalettes():(window.__colorPalettes||[])),styles:(window.__getStylePresets?window.__getStylePresets():[]),vectorBrushes:(window.__getVectorBrushCustom?window.__getVectorBrushCustom():[]),rigTemplates:(window.__getRigTemplates?window.__getRigTemplates():[]),embeddedFonts:(window.__embeddedFontPack?window.__embeddedFontPack():[]),props:PROPS.map(p=>({n:p.n,u:p.c.toDataURL(),...(p.bridgeId?{bridgeId:p.bridgeId,bridgeSceneId:p.bridgeSceneId||null,bridgeSpawnFrame:(p.bridgeSpawnFrame==null?null:p.bridgeSpawnFrame)}:{})})),scenes:SC.map(s=>({n:s.n,...(Array.isArray(s.components)&&s.components.length?{components:(window.AvaRuntimePlayer&&window.AvaRuntimePlayer.sanitizeComponents?window.AvaRuntimePlayer.sanitizeComponents(s.components):s.components)}:{}),...(Array.isArray(s.inputs)&&s.inputs.length?{inputs:(window.AvaRuntimePlayer&&window.AvaRuntimePlayer.sanitizeInputTriggers?window.AvaRuntimePlayer.sanitizeInputTriggers(s.inputs):s.inputs)}:{}),...(s._sceneScript?{sceneScript:s._sceneScript.spec}:{}),LM:s.LM.map(m=>({n:m.n,v:m.v,o:m.o,s:!!m.s,lock:!!m.lock,solo:!!m.solo,guide:!!m.guide,maskRole:!!m.maskRole,maskMode:(m.maskMode||undefined),mask:(m.mask!=null?+m.mask:undefined),masks:(Array.isArray(m.masks)?m.masks.slice():undefined),type:m.type||'raster',open:m.open!==false,blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,sat:(m.sat==null?100:+m.sat),hue:(+m.hue||0),bri:(m.bri==null?100:+m.bri),con:(m.con==null?100:+m.con),depth:(m.depth==null?1:+m.depth),px:(m.px==null?0.5:+m.px),py:(m.py==null?0.5:+m.py),inv:!!m.inv,glow:m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',tintC:(m.tintC||'#ff6600'),tintAmt:(+m.tintAmt||0),rotX:(+m.rotX||0),rotY:(+m.rotY||0),rotZ3d:(+m.rotZ3d||0),zPos:(+m.zPos||0),persp3d:(m.persp3d==null?800:+m.persp3d),fxStack:(Array.isArray(m.fxStack)?JSON.parse(JSON.stringify(m.fxStack)):undefined),rig:m.rig||null,bindPose:m.bindPose||null,...(m.boneLayer?{boneLayer:true}:{}),...(m.rigTemplate?{rigTemplate:String(m.rigTemplate).slice(0,64)}:{}),...(m.warp?{warp:(window.AvaWarp&&window.AvaWarp.serialize)?window.AvaWarp.serialize(m.warp,W,H):m.warp}:{}),sc:m.sc?m.sc.toDataURL():'',...(m.symId?{symId:m.symId,symX:+m.symX||0,symY:+m.symY||0,symZ:+m.symZ||1,symA:+m.symA||0,symRate:+m.symRate||1,symOff:+m.symOff||0,symOp:(m.symOp==null?1:+m.symOp),symSY:(m.symSY==null?undefined:+m.symSY),symProp:(m.symProp!==false),symLoop:m.symLoop||'loop',symBlend:m.symBlend||m.blend||'source-over',symBtnState:m.symBtnState||'up'}:{}),...(m.group!=null?{group:m.group}:{}),...(window.__upgradeLM?window.__upgradeLM(m):{})})),bg:s.bg,fps:s.fps,d1:s.d1||0,d2:s.d2||0,d3:s.d3||0,dSync:s.dSync||'event',mSync:s.mSync||'event',fSync:s.fSync||'event',scrubAud:!!s.scrubAud,audFollow:!!s.audFollow,audExclude:(function(){const ex=(s.audExclude&&typeof s.audExclude==='object')?s.audExclude:{};return {d:!!ex.d,m:!!ex.m,f:!!ex.f};})(),dv:s.dv==null?100:s.dv,mv:s.mv==null?40:s.mv,fv:s.fv==null?70:s.fv,dm:!!s.dm,mm:!!s.mm,fm:!!s.fm,afIn:+s.afIn||0,afOut:+s.afOut||0,dp:+s.dp||0,mpan:+s.mpan||0,fp:+s.fp||0,amix:(window.AvaAudioMix?window.AvaAudioMix.normAmix(s.amix):(s.amix||null)),up:s.up||null,interp:s.interp||'smooth',au:'',auD:s.auD||'',auName:s.auName||'',auId:s.auId||'',auDur:+s.auDur||0,au2:'',au2D:s.au2D||'',au2Name:s.au2Name||'',au2Id:s.au2Id||'',au2Dur:+s.au2Dur||0,au3:'',au3D:s.au3D||'',au3Name:s.au3Name||'',au3Id:s.au3Id||'',au3Dur:+s.au3Dur||0,lipSync:s.lipSync||null,cam:s.cam||[],cameraTimeline:Array.isArray(s.cameraTimeline)?s.cameraTimeline:(s.cam||[]),layerTimeline:s.layerTimeline||{},caps:s.caps||[],flashes:s.flashes||[],guides:packGuides(s),guidesHidden:!!s.guidesHidden,guidesLocked:!!s.guidesLocked,waveMarkers:packWaveMarkers(s),tk:s.tk||{},...(s.audioCues&&Object.keys(s.audioCues).length?{audioCues:(window.AvaAudioMix&&window.AvaAudioMix.normCueBank?window.AvaAudioMix.normCueBank(s.audioCues):s.audioCues)}:{}),...(s.directorPacket?{directorPacket:s.directorPacket}:{}),...(s.directorApplied?{directorApplied:s.directorApplied}:{}),...(Array.isArray(s.directorSfxKeys)&&s.directorSfxKeys.length?{directorSfxKeys:s.directorSfxKeys}:{}),...(Array.isArray(s.directorBeats)&&s.directorBeats.length?{directorBeats:s.directorBeats}:{}),...(Array.isArray(s.directorProps)&&s.directorProps.length?{directorProps:s.directorProps}:{}),fx:(s.fx||[]).map(c=>({n:c.n,f:c.f,v:c.v,d:c.d||'',dur:fxDuration(c),...(c.aId?{aId:c.aId}:{}),...(c.fadeIn>0?{fadeIn:+c.fadeIn}:{}),...(c.fadeOut>0?{fadeOut:+c.fadeOut}:{})})),mouth:(s.mouth||[]).map(c=>c?c.toDataURL():''),ref:s.ref?s.ref.toDataURL():'',refT:(s.refT||(s===SC[si]&&window.__fwGetRefT?window.__fwGetRefT():null)||null),frames:s.frames.map(f=>({h:f.h,c:s._sceneScript?[]:f.c.map(c=>c.toDataURL()),t:s._sceneScript?[]:f.c.map(c=>c._t||null),rig:f.rig||{},v:f.v||{},...(f.label?{label:String(f.label)}:{}),...(f.comment?{comment:String(f.comment)}:{}), ...(f.labelColor?{labelColor:String(f.labelColor)}:{}),...(f.beat?{beat:String(f.beat)}:{}),...(f.poseKey?{poseKey:true}:{}),...(Array.isArray(f.txt)&&f.txt.length?{txt:JSON.parse(JSON.stringify(f.txt))}:{}),...restoreFrameActions(f) }))}))};return window.AvaProjectSchema?window.AvaProjectSchema.finalize(_p):_p}
const yieldTask=()=>new Promise(r=>setTimeout(r,0));
/* Same payload as pack(), but yields between PNG encodes so autosave never blocks a click. */
async function packAsync(){
  commit();
  const props=[];let n=0;
  for(const p of PROPS){props.push({n:p.n,u:p.c.toDataURL(),...(p.bridgeId?{bridgeId:p.bridgeId,bridgeSceneId:p.bridgeSceneId||null,bridgeSpawnFrame:(p.bridgeSpawnFrame==null?null:p.bridgeSpawnFrame)}:{})});if((++n%3)===0)await yieldTask()}
  const scenes=[];
  for(const s of SC){
    const LMdata=s.LM.map(m=>({n:m.n,v:m.v,o:m.o,s:!!m.s,lock:!!m.lock,solo:!!m.solo,guide:!!m.guide,maskRole:!!m.maskRole,maskMode:(m.maskMode||undefined),mask:(m.mask!=null?+m.mask:undefined),masks:(Array.isArray(m.masks)?m.masks.slice():undefined),type:m.type||'raster',open:m.open!==false,blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,sat:(m.sat==null?100:+m.sat),hue:(+m.hue||0),bri:(m.bri==null?100:+m.bri),con:(m.con==null?100:+m.con),depth:(m.depth==null?1:+m.depth),px:(m.px==null?0.5:+m.px),py:(m.py==null?0.5:+m.py),inv:!!m.inv,glow:m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',tintC:(m.tintC||'#ff6600'),tintAmt:(+m.tintAmt||0),rotX:(+m.rotX||0),rotY:(+m.rotY||0),rotZ3d:(+m.rotZ3d||0),zPos:(+m.zPos||0),persp3d:(m.persp3d==null?800:+m.persp3d),fxStack:(Array.isArray(m.fxStack)?JSON.parse(JSON.stringify(m.fxStack)):undefined),rig:m.rig||null,bindPose:m.bindPose||null,...(m.boneLayer?{boneLayer:true}:{}),...(m.rigTemplate?{rigTemplate:String(m.rigTemplate).slice(0,64)}:{}),...(m.warp?{warp:(window.AvaWarp&&window.AvaWarp.serialize)?window.AvaWarp.serialize(m.warp,W,H):m.warp}:{}),sc:m.sc?m.sc.toDataURL():'',...(m.symId?{symId:m.symId,symX:+m.symX||0,symY:+m.symY||0,symZ:+m.symZ||1,symA:+m.symA||0,symRate:+m.symRate||1,symOff:+m.symOff||0,symOp:(m.symOp==null?1:+m.symOp),symSY:(m.symSY==null?undefined:+m.symSY),symProp:(m.symProp!==false),symLoop:m.symLoop||'loop',symBlend:m.symBlend||m.blend||'source-over',symBtnState:m.symBtnState||'up'}:{}),...(m.group!=null?{group:m.group}:{}),...(window.__upgradeLM?window.__upgradeLM(m):{})}));
    const mouth=(s.mouth||[]).map(c=>c?c.toDataURL():'');
    const ref=s.ref?s.ref.toDataURL():'';
    const frames=[];
    for(const f of s.frames){
      const cs=[];for(const c of f.c){cs.push(c.toDataURL());if((++n%3)===0)await yieldTask()}
      frames.push({h:f.h,c:cs,t:f.c.map(c=>c._t||null),rig:f.rig||{},v:f.v||{},...(f.label?{label:String(f.label)}:{}),...(f.comment?{comment:String(f.comment)}:{}),...(f.labelColor?{labelColor:String(f.labelColor)}:{}),...(f.beat?{beat:String(f.beat)}:{}),...(f.poseKey?{poseKey:true}:{}),...(Array.isArray(f.txt)&&f.txt.length?{txt:JSON.parse(JSON.stringify(f.txt))}:{}),...restoreFrameActions(f)});
    }
    scenes.push({n:s.n,...(Array.isArray(s.components)&&s.components.length?{components:(window.AvaRuntimePlayer&&window.AvaRuntimePlayer.sanitizeComponents?window.AvaRuntimePlayer.sanitizeComponents(s.components):s.components)}:{}),...(Array.isArray(s.inputs)&&s.inputs.length?{inputs:(window.AvaRuntimePlayer&&window.AvaRuntimePlayer.sanitizeInputTriggers?window.AvaRuntimePlayer.sanitizeInputTriggers(s.inputs):s.inputs)}:{}),...(s._sceneScript?{sceneScript:s._sceneScript.spec}:{}),LM:LMdata,bg:s.bg,fps:s.fps,d1:s.d1||0,d2:s.d2||0,d3:s.d3||0,dSync:s.dSync||'event',mSync:s.mSync||'event',fSync:s.fSync||'event',scrubAud:!!s.scrubAud,audFollow:!!s.audFollow,audExclude:(function(){const ex=(s.audExclude&&typeof s.audExclude==='object')?s.audExclude:{};return {d:!!ex.d,m:!!ex.m,f:!!ex.f};})(),dv:s.dv==null?100:s.dv,mv:s.mv==null?40:s.mv,fv:s.fv==null?70:s.fv,dm:!!s.dm,mm:!!s.mm,fm:!!s.fm,afIn:+s.afIn||0,afOut:+s.afOut||0,dp:+s.dp||0,mpan:+s.mpan||0,fp:+s.fp||0,amix:(window.AvaAudioMix?window.AvaAudioMix.normAmix(s.amix):(s.amix||null)),up:s.up||null,interp:s.interp||'smooth',au:'',auD:s.auD||'',auName:s.auName||'',auId:s.auId||'',auDur:+s.auDur||0,au2:'',au2D:s.au2D||'',au2Name:s.au2Name||'',au2Id:s.au2Id||'',au2Dur:+s.au2Dur||0,au3:'',au3D:s.au3D||'',au3Name:s.au3Name||'',au3Id:s.au3Id||'',au3Dur:+s.au3Dur||0,lipSync:s.lipSync||null,cam:s.cam||[],cameraTimeline:Array.isArray(s.cameraTimeline)?s.cameraTimeline:(s.cam||[]),layerTimeline:s.layerTimeline||{},caps:s.caps||[],flashes:s.flashes||[],guides:packGuides(s),guidesHidden:!!s.guidesHidden,guidesLocked:!!s.guidesLocked,waveMarkers:packWaveMarkers(s),tk:s.tk||{},...(s.audioCues&&Object.keys(s.audioCues).length?{audioCues:(window.AvaAudioMix&&window.AvaAudioMix.normCueBank?window.AvaAudioMix.normCueBank(s.audioCues):s.audioCues)}:{}),...(s.directorPacket?{directorPacket:s.directorPacket}:{}),...(s.directorApplied?{directorApplied:s.directorApplied}:{}),...(Array.isArray(s.directorSfxKeys)&&s.directorSfxKeys.length?{directorSfxKeys:s.directorSfxKeys}:{}),...(Array.isArray(s.directorBeats)&&s.directorBeats.length?{directorBeats:s.directorBeats}:{}),...(Array.isArray(s.directorProps)&&s.directorProps.length?{directorProps:s.directorProps}:{}),fx:(s.fx||[]).map(c=>({n:c.n,f:c.f,v:c.v,d:c.d||'',dur:fxDuration(c),...(c.aId?{aId:c.aId}:{}),...(c.fadeIn>0?{fadeIn:+c.fadeIn}:{}),...(c.fadeOut>0?{fadeOut:+c.fadeOut}:{})})),mouth,ref,refT:(s.refT||(s===SC[si]&&window.__fwGetRefT?window.__fwGetRefT():null)||null),frames});
    await yieldTask();
  }
  const _out={v:3,format:'flipbook',tlv:1,si,w:W,h:H,poses:POSES,preloader:(window.__getPreloaderSetting?window.__getPreloaderSetting():(window.AvaRuntimePlayer&&window.AvaRuntimePlayer.normalizePreloader?window.AvaRuntimePlayer.normalizePreloader(window.__preloaderSetting):(window.__preloaderSetting||null))),audioAssets:(window.__audioLibPack?window.__audioLibPack():[]),flashes:SC[si]?SC[si].flashes||[]:[],fxPresets:(window.__getFxPresets?window.__getFxPresets():(window.FX_PRESETS||[])),fxColorPresets:(window.__getFxColorPresets?window.__getFxColorPresets():(window.FX_COLOR_PRESETS||[])),colorPalettes:(window.__getColorPalettes?window.__getColorPalettes():(window.__colorPalettes||[])),styles:(window.__getStylePresets?window.__getStylePresets():[]),vectorBrushes:(window.__getVectorBrushCustom?window.__getVectorBrushCustom():[]),rigTemplates:(window.__getRigTemplates?window.__getRigTemplates():[]),embeddedFonts:(window.__embeddedFontPack?window.__embeddedFontPack():[]),props,scenes}; return window.AvaProjectSchema?window.AvaProjectSchema.finalize(_out):_out;
}
function fxDuration(c){
  if(!c) return 0;
  const saved=+c.dur;
  if(saved>0&&saved<3600) return saved;
  const decoded=c.b&&+c.b.duration;
  if(decoded>0) return decoded;
  const d=c.d;
  if(typeof d!=='string'||!/^data:audio\//.test(d)) return 0;
  try{
    const comma=d.indexOf(','); if(comma<0) return 0;
    const body=d.slice(comma+1);
    const head=atob(body.slice(0,4096));
    const bytes=new Uint8Array(head.length);
    for(let i=0;i<head.length;i++)bytes[i]=head.charCodeAt(i);
    const view=new DataView(bytes.buffer);
    const tag=o=>String.fromCharCode(bytes[o],bytes[o+1],bytes[o+2],bytes[o+3]);
    let byteRate=0,dataAt=0,dataBytes=0,off=12;
    while(off+8<=bytes.length){
      const id=tag(off),size=view.getUint32(off+4,true),p=off+8;
      if(id==='fmt '&&p+16<=bytes.length)byteRate=view.getUint32(p+8,true);
      if(id==='data'){dataAt=p;dataBytes=size;break}
      off=p+size+(size%2);
    }
    if(!byteRate)return 0;
    const total=Math.floor(body.length*3/4)-((body.match(/=+$/)||[''])[0].length);
    return (dataBytes||Math.max(0,total-dataAt))/byteRate||0;
  }catch(e){return 0}
}
const img=u=>new Promise(res=>{const c=mk();if(!u){res(c);return}const i=new Image();i.onload=()=>{try{c.width=i.naturalWidth||c.width;c.height=i.naturalHeight||c.height;c.getContext('2d').drawImage(i,0,0)}catch(e){}res(c)};i.onerror=()=>res(c);i.src=u});
/* Pose-reference import helpers: derive missing walk-cycle phases from a defined walk_1_* contact pose. */
function _poseClone(p){return JSON.parse(JSON.stringify(p))}
function _swapRigSides(p){
  const q=_poseClone(p),j=q.j||{};
  for(const pair of [['lSh','rSh'],['lEl','rEl'],['lHa','rHa'],['lKn','rKn'],['lFo','rFo']]){
    const a=pair[0],b=pair[1];
    if(j[a]&&j[b]){const tx=j[a].x,ty=j[a].y;j[a].x=j[b].x;j[a].y=j[b].y;j[b].x=tx;j[b].y=ty}
  }
  if(q.pole){const po=q.pole,t={lEl:po.lEl,rEl:po.rEl,lKn:po.lKn,rKn:po.rKn};po.lEl=t.rEl;po.rEl=t.lEl;po.lKn=t.rKn;po.rKn=t.lKn}
  return q;
}
function _lerpRigPose(a,b,t){
  const q=_poseClone(a),j=q.j||{},aj=a.j||{},bj=b.j||{};
  for(const k in j)if(aj[k]&&bj[k]){j[k].x=aj[k].x+(bj[k].x-aj[k].x)*t;j[k].y=aj[k].y+(bj[k].y-aj[k].y)*t}
  return q;
}
function _shiftRigBody(q,dy){
  if(!dy||!q.j)return q;
  for(const k in q.j)if(k!=='lFo'&&k!=='rFo')q.j[k].y+=dy;
  return q;
}
function _synthesizeWalkPose(name,base){
  if(!base||!base.j)return null;
  const m=/^walk[_-]?(\d+)/i.exec(String(name||''));
  if(!m)return null;
  const n=+m[1];
  if(!(n>=1&&n<=8))return null;
  const A=_poseClone(base),B=_swapRigSides(A),s=Math.min(W,H)*0.18;
  if(n===1)return A;
  if(n===5)return B;
  const phase=(idx)=>{ // idx 2=down, 3=passing, 4=up within a half-cycle (contact A -> contact B)
    const t=idx===2?0.25:(idx===3?0.5:0.75);
    const q=_lerpRigPose(A,B,t),j=q.j;
    if(!j)return q;
    if(idx===2){
      _shiftRigBody(q,-0.065*s);
      if(j.lFo)j.lFo.y-=0.07*s;            // trailing foot peels off
      if(j.rKn)j.rKn.x+=0.035*s;           // support knee flexes
      if(j.lKn)j.lKn.y-=0.02*s;
    }else if(idx===3){
      _shiftRigBody(q,0.015*s);
      if(j.lKn){j.lKn.x+=0.12*s;j.lKn.y-=0.10*s}   // swing knee lifts
      if(j.lFo){j.lFo.x+=0.02*s;j.lFo.y-=0.30*s}   // swing foot clears ground
    }else{
      _shiftRigBody(q,0.055*s);
      if(j.rFo)j.rFo.y-=0.10*s;            // rear foot pushes off
      if(j.rKn)j.rKn.y-=0.02*s;
    }
    return q;
  };
  if(n>=2&&n<=4)return phase(n);
  return _swapRigSides(phase(n-4));
}
/* External rig-spec JSON renderer (canvas/joints/render_order schema). */
function _specPath(c,pts){
  if(!pts||!pts.length)return;
  c.beginPath();
  c.moveTo(pts[0].x,pts[0].y);
  if(pts.length===2){c.lineTo(pts[1].x,pts[1].y);return}
  for(let i=0;i<pts.length-1;i++){
    const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
    const c1x=p1.x+(p2.x-p0.x)/6,c1y=p1.y+(p2.y-p0.y)/6;
    const c2x=p2.x-(p3.x-p1.x)/6,c2y=p2.y-(p3.y-p1.y)/6;
    c.bezierCurveTo(c1x,c1y,c2x,c2y,p2.x,p2.y);
  }
}
function _hexToRgb(h){h=String(h||'').replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');const n=parseInt(h,16);if(!Number.isFinite(n))return [255,85,0];return [(n>>16)&255,(n>>8)&255,n&255]}
function _rigSpecParts(spec){
  const raw=Array.isArray(spec&&spec.render_order)?spec.render_order:[];
  return raw.map(p=>typeof p==='string'?{part:p}:p).filter(p=>p&&typeof p==='object');
}
function _rigSpecFlat(spec){return !!(spec&&spec.canvas&&(spec.canvas.flat===true||spec.canvas.atmosphere===false))}
function _rigSpecBgCanvas(spec,cw,ch){
  const art=document.createElement('canvas');art.width=cw;art.height=ch;
  const c=art.getContext('2d');
  const bg=((spec&&spec.canvas&&spec.canvas.background_hex)||'#14181D');
  c.fillStyle=bg;c.fillRect(0,0,cw,ch);
  if(_rigSpecFlat(spec))return art;
  // Soft studio backdrop. Keeps the JSON background as the base color.
  const vg=c.createLinearGradient(0,0,0,ch);
  vg.addColorStop(0,'rgba(0,0,0,0.24)');vg.addColorStop(0.42,'rgba(0,0,0,0)');vg.addColorStop(0.68,'rgba(255,255,255,0.018)');vg.addColorStop(1,'rgba(185,210,235,0.055)');
  c.fillStyle=vg;c.fillRect(0,0,cw,ch);
  const sp=c.createRadialGradient(cw*0.5,ch*0.43,0,cw*0.5,ch*0.43,Math.max(cw,ch)*0.66);
  sp.addColorStop(0,'rgba(125,165,195,0.13)');sp.addColorStop(0.55,'rgba(125,165,195,0.035)');sp.addColorStop(1,'rgba(0,0,0,0.30)');
  c.fillStyle=sp;c.fillRect(0,0,cw,ch);
  return art;
}
/* Contact shadow + warm floor reflection. Works in canvas coords (static art) or local sprite coords (animation). */
function _rigSpecFloor(c,spec,J,cw,ch){
  if(_rigSpecFlat(spec))return;
  const st=(spec&&spec.style)||{};
  const footPts=['foot_l','foot_r','ankle_l','ankle_r'].map(k=>J[k]).filter(p=>p&&Number.isFinite(+p.x)&&Number.isFinite(+p.y));
  const floorY=footPts.length?Math.max(...footPts.map(p=>+p.y)):ch*0.86;
  const footCx=footPts.length?footPts.reduce((s,p)=>s+(+p.x),0)/footPts.length:cw*0.5;
  const rgb=_hexToRgb(st.color_hex||'#FF5500');
  const cs=(st.contact_shadow&&typeof st.contact_shadow==='object')?st.contact_shadow:null;
  if(cs&&cs.enabled!==false){
    // explicit contact shadow from style.contact_shadow
    const spread=footPts.length?(Math.max(...footPts.map(p=>+p.x))-Math.min(...footPts.map(p=>+p.x))):0;
    const maxRx=+cs.max_rx||64,ry=+cs.ry||11;
    const rx=Math.max(20,Math.min(maxRx,maxRx*0.62+spread*0.35));
    c.save();
    c.translate(footCx,floorY+2);
    c.fillStyle=cs.color||'rgba(18,22,16,0.42)';
    c.beginPath();c.ellipse(0,0,rx,ry,0,0,Math.PI*2);c.fill();
    c.globalAlpha=0.45;c.beginPath();c.ellipse(0,ry*0.15,rx*1.35,ry*1.5,0,0,Math.PI*2);c.fill();
    c.restore();
    return;
  }
  const rad=Math.max(cw*0.30,60),ref=Math.max(cw*0.42,84);
  c.save();
  // contact shadow under the feet
  c.translate(footCx,floorY+Math.max(2,cw*0.007));c.scale(1,0.16);
  let g=c.createRadialGradient(0,0,0,0,0,rad);
  g.addColorStop(0,'rgba(0,0,0,0.55)');g.addColorStop(0.55,'rgba(0,0,0,0.22)');g.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=g;c.beginPath();c.arc(0,0,rad,0,Math.PI*2);c.fill();
  c.restore();
  // soft warm floor reflection
  c.save();
  c.globalCompositeOperation='lighter';
  c.translate(footCx,floorY+Math.max(ch*0.055,10));c.scale(1,0.22);
  g=c.createRadialGradient(0,0,0,0,0,ref);
  g.addColorStop(0,`rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.20)`);g.addColorStop(0.45,`rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.08)`);g.addColorStop(1,`rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  c.fillStyle=g;c.beginPath();c.arc(0,0,ref,0,Math.PI*2);c.fill();
  c.restore();
}
function _rigSpecRR(c,x,y,w,h,r){
  r=Math.max(0,Math.min(Math.abs(w)/2,Math.abs(h)/2,+r||0));
  c.beginPath();
  c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.arcTo(x+w,y,x+w,y+r,r);c.lineTo(x+w,y+h-r);c.arcTo(x+w,y+h,x+w-r,y+h,r);
  c.lineTo(x+r,y+h);c.arcTo(x,y+h,x,y+h-r,r);c.lineTo(x,y+r);c.arcTo(x,y,x+r,y,r);c.closePath();
}
function _rigSpecPhoneProp(spec){
  const list=Array.isArray(spec&&spec.props)?spec.props:[];
  for(const p of list){if(!p||typeof p!=='object')continue;if(String(p.id||'').toLowerCase()==='smartphone'||p.type==='rounded_rect'||p.prop_stand)return p}
  return null;
}
function _rigSpecAttachEvent(phone,frame){
  const evs=Array.isArray(phone&&phone.socket_events)?phone.socket_events:[];
  let hit=null;
  for(const e of evs){if(!e||typeof e!=='object')continue;if(String(e.action||'attach').toLowerCase()!=='attach')continue;if((+e.frame||0)<=frame+1e-6){if(!hit||(+e.frame||0)>=(+hit.frame||0))hit=e}}
  return hit;
}
function _rigSpecDrawPhone(c,p,x,y,rotDeg){
  const w=+p.width||20,h=+p.height||36,r=+p.corner_radius||4;
  c.save();c.translate(x,y);c.rotate((+rotDeg||0)*Math.PI/180);
  if(p.screen_glow){c.shadowColor=p.screen_glow;c.shadowBlur=14}
  c.fillStyle=p.fill_hex||'#222933';_rigSpecRR(c,-w/2,-h/2,w,h,r);c.fill();
  c.shadowColor='transparent';c.shadowBlur=0;
  c.strokeStyle=p.stroke_hex||'#00E5FF';c.lineWidth=+p.stroke_width||2.5;c.lineJoin='round';_rigSpecRR(c,-w/2,-h/2,w,h,r);c.stroke();
  c.restore();
}
/* World-space props drawn behind the character: desk stand + unattached phone. */
function _rigSpecPropsWorld(target,anim,f){
  const ph=_rigSpecPhoneProp(anim.spec);if(!ph)return;
  const st=ph.prop_stand;
  if(st&&typeof st==='object'){
    const x=+st.x||0,y=+st.y||0,w=+st.width||60,h=+st.height||60;
    target.save();
    target.fillStyle=st.fill_hex||'#1E242D';_rigSpecRR(target,x,y,w,h,+st.corner_radius||4);target.fill();
    target.strokeStyle=st.stroke_hex||'rgba(255,255,255,0.07)';target.lineWidth=1.5;_rigSpecRR(target,x,y,w,h,+st.corner_radius||4);target.stroke();
    target.restore();
  }
  if(!_rigSpecAttachEvent(ph,f)){
    const w=ph.initial_world_pos||{x:anim.cw*0.8,y:anim.groundY-40,rotation_deg:0};
    _rigSpecDrawPhone(target,ph,+w.x||0,+w.y||0,+w.rotation_deg||0);
  }
}
function _rigSpecFigure(c,spec,J,anim,phase){
  const st=(spec&&spec.style)||{},order=_rigSpecParts(spec);
  const baseColor=st.color_hex||'#FF5500',bg=((spec&&spec.canvas&&spec.canvas.background_hex)||'#14181D');
  c.lineCap=st.line_cap||'round';c.lineJoin=st.line_join||'round';
  for(const part of order){
    const pname=String(part.part||'');
    // world-space props are drawn separately (behind the character)
    if(/^prop_stand$/i.test(pname)||part.type==='desk_block')continue;
    if(/smartphone/i.test(pname)){
      if(anim&&typeof phase==='number'){
        const phBase=_rigSpecPhoneProp(spec),ev=phBase&&_rigSpecAttachEvent(phBase,phase);
        if(ev){const ph=_rigSpecPhoneAt(phBase,phase),j=J[ev.target_joint||'hand_l'];if(j&&Number.isFinite(+j.x)&&Number.isFinite(+j.y)){const off=ev.offset||{};_rigSpecDrawPhone(c,ph,+j.x+(+off.x||0),+j.y+(+off.y||0),ev.rotation_deg!=null?+ev.rotation_deg:+((ph.initial_world_pos&&ph.initial_world_pos.rotation_deg)||0))}}
      }
      continue;
    }
    const cut=/_cutout$/i.test(pname);
    const isHead=pname==='head'||part.joint==='head'||(!!part.joint&&!Array.isArray(part.joints));
    const isTorso=/torso|spine/i.test(pname);
    const width=+part.width||(cut?+st.overlap_cutout_width:(isHead?+st.head_stroke_width:(isTorso?+st.torso_stroke_width:+st.limb_stroke_width)))||(+st.torso_stroke_width||48);
    const color=part.color||(cut?(st.overlap_cutout_color||bg):baseColor);
    const ow=(!cut&&st.outline_hex)?Math.max(0,+st.outline_width||0):0;
    c.save();
    c.strokeStyle=color;c.fillStyle=color;c.lineWidth=width;
    c.lineCap=part.line_cap||st.line_cap||'round';c.lineJoin=part.line_join||st.line_join||'round';
    if(typeof part.opacity==='number')c.globalAlpha=Math.max(0,Math.min(1,part.opacity));
    if(!cut){
      c.shadowColor=st.glow_color||'rgba(255,85,0,0.55)';
      c.shadowBlur=(st.glow_blur==null?12:+st.glow_blur);
    }else{
      c.shadowColor='transparent';c.shadowBlur=0;
    }
    if(isHead){
      const p=J[part.joint||'head'];if(p&&Number.isFinite(+p.x)&&Number.isFinite(+p.y)){
        const r=+part.radius||+st.head_radius||100,ring=st.head_type==='hollow_ring'||st.head_type==='ring'||!st.head_type;
        const hw=ring?(+part.width||+st.head_stroke_width||width):0;
        if(ow>0&&ring){
          c.save();c.shadowColor='transparent';c.shadowBlur=0;c.strokeStyle=st.outline_hex;c.lineWidth=hw+ow*2;
          c.beginPath();c.arc(+p.x,+p.y,r,0,Math.PI*2);c.stroke();c.restore();
        }
        c.beginPath();c.arc(+p.x,+p.y,r,0,Math.PI*2);
        if(ring){c.lineWidth=hw;c.stroke()}else{c.fill()}
      }
    }else{
      // render_order string entries (e.g. "leg_r", "arm_l_cutout") imply the joint chain from their name
      const base=pname.replace(/_cutout$/i,'').toLowerCase();
      const implied={leg_r:['hip_r','knee_r','ankle_r','foot_r'],leg_l:['hip_l','knee_l','ankle_l','foot_l'],arm_r:['shoulder_r','elbow_r','hand_r'],arm_l:['shoulder_l','elbow_l','hand_l'],torso:['hip','chest','neck'],spine:['hip','chest','neck']}[base];
      const ids=Array.isArray(part.joints)?part.joints:(implied||[]);
      const pts=ids.map(k=>J[k]).filter(p=>p&&Number.isFinite(+p.x)&&Number.isFinite(+p.y));
      if(pts.length>=2){
        if(ow>0){c.save();c.shadowColor='transparent';c.shadowBlur=0;c.strokeStyle=st.outline_hex;c.lineWidth=width+ow*2;_specPath(c,pts);c.stroke();c.restore()}
        _specPath(c,pts);c.stroke();
      }
    }
    c.restore();
  }
}
function drawRigSpecArt(spec,cw,ch){
  const art=_rigSpecBgCanvas(spec,cw,ch),c=art.getContext('2d');
  const J=(spec&&spec.joints)||{};
  _rigSpecFloor(c,spec,J,cw,ch);
  _rigSpecFigure(c,spec,J);
  return art;
}
/* ---- Animated walk keyframe spec (local_walk_cycle_keyframes_24f + walk_mechanics + playback_formula) ---- */
function _rigSpecKeyJoints(k){
  const out={};
  for(const key in k){const v=k[key];if(v&&typeof v==='object'&&Number.isFinite(+v.x)&&Number.isFinite(+v.y))out[key]={x:+v.x,y:+v.y}}
  return out;
}
/* ---- Environment, camera, props-state helpers for animated rig specs ---- */
function _rigSpecRng(seed){let s=(seed>>>0)||1;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
function _rigSpecBezierEase(x1,y1,x2,y2){
  const bez=(t)=>3*(1-t)*(1-t)*t*x1+3*(1-t)*t*t*x2+t*t*t;
  const bezy=(t)=>3*(1-t)*(1-t)*t*y1+3*(1-t)*t*t*y2+t*t*t;
  return (u)=>{if(u<=0)return 0;if(u>=1)return 1;let lo=0,hi=1,t=u;for(let i=0;i<18;i++){const x=bez(t);if(x<u)lo=t;else hi=t;t=(lo+hi)/2}return bezy(t)};
}
function _rigSpecPhoneAt(phone,frame){
  let p=phone;
  const evs=Array.isArray(phone&&phone.socket_events)?phone.socket_events:[];
  for(const e of evs){
    if(!e||typeof e!=='object')continue;
    if(String(e.action||'').toLowerCase()!=='screen_state')continue;
    if((+e.frame||0)>frame+1e-6)continue;
    if(p===phone)p=Object.assign({},phone);
    if(e.stroke_hex)p.stroke_hex=e.stroke_hex;
    if(e.screen_glow)p.screen_glow=e.screen_glow;
    if(e.fill_hex)p.fill_hex=e.fill_hex;
  }
  return p;
}
function _rigSpecConifer(c,x,gy,h,color){
  c.fillStyle=color;
  const tiers=4;
  for(let k=0;k<tiers;k++){
    const ky=gy-h+h*(0.02+0.19*k),w=h*(0.20+0.14*k),th=h*0.34;
    c.beginPath();c.moveTo(x,ky-th*0.35);c.lineTo(x+w/2,ky+th*0.65);c.lineTo(x-w/2,ky+th*0.65);c.closePath();c.fill();
  }
  c.fillRect(x-Math.max(2,h*0.035),gy-h*0.55,Math.max(4,h*0.07),h*0.55+h*0.02);
}
function _rigSpecDrawTree(c,t,layer){
  const gy=Number.isFinite(+layer.ground_y)?+layer.ground_y:620;
  const x=+t.world_x||0,tw=Math.max(4,+t.trunk_w||24),h=Math.max(40,+t.height||400);
  const species=String(t.species||'oak').toLowerCase();
  const topY=gy-h,bark=t.bark_hex||'#5C4430',canopy=t.canopy_hex||'#6D7A47';
  const baseHalf=tw/2,topHalf=Math.max(2,tw*0.24);
  c.save();
  c.fillStyle=bark;
  c.beginPath();
  c.moveTo(x-baseHalf,gy);
  c.quadraticCurveTo(x-baseHalf*0.72,gy-h*0.38,x-topHalf,topY+h*0.16);
  c.lineTo(x+topHalf,topY+h*0.16);
  c.quadraticCurveTo(x+baseHalf*0.72,gy-h*0.38,x+baseHalf,gy);
  c.closePath();c.fill();
  c.beginPath();c.ellipse(x,gy-3,baseHalf*1.5,Math.max(4,tw*0.24),0,Math.PI,Math.PI*2);c.fill();
  c.lineCap='round';
  if(species==='birch'){
    c.strokeStyle='rgba(38,42,36,0.55)';c.lineWidth=Math.max(2,tw*0.16);
    for(let k=0;k<11;k++){const yy=gy-h*(0.07+0.5*k/11),w=baseHalf*(1-0.62*k/11)*0.75;c.beginPath();c.moveTo(x-w*0.8,yy);c.lineTo(x+w*0.45,yy+tw*0.09);c.stroke()}
  }else{
    c.strokeStyle='rgba(0,0,0,0.16)';c.lineWidth=Math.max(1,tw*0.09);
    for(let k=0;k<6;k++){const yy=gy-h*(0.1+0.48*k/6);c.beginPath();c.moveTo(x+(k%2?-1:1)*baseHalf*0.36,yy);c.lineTo(x+(k%2?-1:1)*baseHalf*0.16,yy-h*0.055);c.stroke()}
  }
  if(species==='pine'){
    const tiers=5,baseW=Math.max(tw*3.4,Math.min(200,h*0.37));
    c.fillStyle=canopy;
    for(let k=0;k<tiers;k++){
      const ky=topY+h*(0.03+0.125*k),w=baseW*(0.26+0.18*k),th=h*0.20;
      c.beginPath();c.moveTo(x,ky-th*0.38);c.lineTo(x+w/2,ky+th*0.62);c.lineTo(x-w/2,ky+th*0.62);c.closePath();c.fill();
    }
    c.fillStyle='rgba(0,0,0,0.14)';
    for(let k=0;k<tiers;k++){
      const ky=topY+h*(0.03+0.125*k),w=baseW*(0.26+0.18*k),th=h*0.20;
      c.beginPath();c.moveTo(x,ky+th*0.3);c.lineTo(x+w*0.5,ky+th*0.62);c.lineTo(x+w*0.1,ky+th*0.62);c.closePath();c.fill();
    }
  }else{
    const isBirch=species==='birch';
    const cy=topY+h*0.08,R=Math.max(tw*2.2,Math.min(isBirch?96:158,h*0.27));
    const blobs=isBirch?[[0,0.12,0.95],[-0.55,0.4,0.72],[0.55,0.32,0.75],[0.1,0.58,0.8],[-0.32,-0.18,0.62],[0.36,-0.12,0.6]]:[[0,0,1],[-0.62,0.18,0.78],[0.62,0.2,0.8],[-0.3,0.52,0.85],[0.36,0.55,0.82],[0,0.4,0.95]];
    c.fillStyle=canopy;
    for(const b of blobs){c.beginPath();c.arc(x+b[0]*R,cy+b[1]*R*0.9,R*b[2],0,Math.PI*2);c.fill()}
    c.fillStyle='rgba(0,0,0,0.15)';
    for(const b of blobs.slice(1,4)){c.beginPath();c.arc(x+b[0]*R*1.05,cy+b[1]*R+R*0.26,R*b[2]*0.55,0,Math.PI*2);c.fill()}
    c.fillStyle='rgba(255,225,160,0.15)';
    for(const b of blobs.slice(0,3)){c.beginPath();c.arc(x+b[0]*R-R*0.25,cy+b[1]*R-R*0.3,R*b[2]*0.42,0,Math.PI*2);c.fill()}
  }
  c.restore();
}
function _rigSpecEnvBuild(anim){
  const spec=anim.spec,env=(spec.environment&&typeof spec.environment==='object')?spec.environment:null;
  const cw=anim.cw,ch=anim.ch;
  const out={hasEnv:false,layers:{},sky:null,vig:null,particles:null,birds:null};
  anim.env=out;
  if(!env)return out;
  const layerList=Array.isArray(env.layers)?env.layers:[];
  out.hasEnv=!!((env.sky&&Array.isArray(env.sky.stops))||layerList.length||env.flying_birds||env.ambient_particles);
  if(!out.hasEnv)return out;
  out.order=_rigSpecParts(spec).map(p=>String(p.part||''));
  // sky gradient + sun rays
  const sky=document.createElement('canvas');sky.width=cw;sky.height=ch;
  {
    const c=sky.getContext('2d');
    c.fillStyle=(spec.canvas&&spec.canvas.background_hex)||'#14181D';c.fillRect(0,0,cw,ch);
    const stops=(env.sky&&Array.isArray(env.sky.stops))?env.sky.stops:null;
    if(stops&&stops.length){
      const g=c.createLinearGradient(0,0,0,ch);
      for(const s of stops){if(!s)continue;g.addColorStop(Math.max(0,Math.min(1,+s.offset||0)),s.color||'#000')}
      c.fillStyle=g;c.fillRect(0,0,cw,ch);
    }
    const rays=env.sky&&env.sky.sun_rays;
    if(rays&&rays.enabled!==false){
      const ox=+((rays.origin&&rays.origin.x))||cw*0.72,oy=+((rays.origin&&rays.origin.y))||90;
      const cnt=Math.max(1,+rays.beam_count||5),ang=+rays.angle_deg||30,spr=+rays.spread_deg||30;
      const col=rays.color||'rgba(255,224,158,0.14)';
      c.save();c.globalCompositeOperation='lighter';
      // soft sun bloom
      const bloom=c.createRadialGradient(ox,oy,0,ox,oy,Math.max(150,cw*0.30));
      bloom.addColorStop(0,'rgba(255,238,196,0.46)');bloom.addColorStop(0.35,'rgba(255,222,156,0.16)');bloom.addColorStop(1,'rgba(255,222,156,0)');
      c.fillStyle=bloom;c.beginPath();c.arc(ox,oy,Math.max(150,cw*0.30),0,Math.PI*2);c.fill();
      for(let i=0;i<cnt;i++){
        const frac=cnt>1?i/(cnt-1):0.5;
        const a=(ang-spr/2+spr*frac)*Math.PI/180;
        const half=(spr/Math.max(1,cnt))*0.44*Math.PI/180;
        const len=Math.max(cw,ch)*1.5;
        const ex=ox+Math.cos(a)*len,ey=oy+Math.sin(a)*len;
        const g2=c.createLinearGradient(ox,oy,ex,ey);
        g2.addColorStop(0,col);g2.addColorStop(0.5,'rgba(255,228,170,0.055)');g2.addColorStop(1,'rgba(255,228,170,0)');
        c.fillStyle=g2;
        c.beginPath();c.moveTo(ox,oy);
        c.lineTo(ox+Math.cos(a-half)*len,oy+Math.sin(a-half)*len);
        c.lineTo(ox+Math.cos(a+half)*len,oy+Math.sin(a+half)*len);
        c.closePath();c.fill();
      }
      c.restore();
    }
  }
  out.sky=sky;
  // vignette (camera config)
  const vg=spec.canvas&&spec.canvas.camera&&spec.canvas.camera.vignette;
  if(vg&&vg.enabled!==false){
    const v=document.createElement('canvas');v.width=cw;v.height=ch;
    const c=v.getContext('2d');
    const maxR=Math.hypot(cw/2,ch/2);
    const r0=Math.max(0,Math.min(1,+vg.inner_radius_ratio||0.42));
    const r1=Math.max(r0+0.02,Math.min(1.4,+vg.outer_radius_ratio||0.96));
    const col=vg.color||'rgba(10,13,18,0.52)';
    const g=c.createRadialGradient(cw/2,ch/2,maxR*r0,cw/2,ch/2,maxR*r1);
    g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(0.65,col.replace(/rgba?\(([^)]+)\)/,(m,inner)=>{const p=inner.split(',');const a=p.length>3?+p[3]:1;return `rgba(${p[0]},${p[1]},${p[2]},${(a*0.55).toFixed(3)})`}));g.addColorStop(1,col);
    c.fillStyle=g;c.fillRect(0,0,cw,ch);
    out.vig=v;
  }
  // environment layers
  for(const L of layerList){
    if(!L||typeof L!=='object')continue;
    const id=String(L.id||'');if(!id)continue;
    const parallax=Number.isFinite(+L.parallax)?+L.parallax:1;
    let maxX=cw+500;
    if(Array.isArray(L.ridge_points))for(const pt of L.ridge_points)if(pt&&+pt[0]>maxX)maxX=+pt[0];
    if(Array.isArray(L.trees))for(const t of L.trees)if(t&&+t.world_x>maxX)maxX=+t.world_x;
    if(Array.isArray(L.rocks_and_twigs))for(const r of L.rocks_and_twigs)if(r&&+r.world_x>maxX)maxX=+r.world_x;
    const lw=Math.ceil(maxX+500);
    const cv=document.createElement('canvas');cv.width=lw;cv.height=ch;
    const c=cv.getContext('2d');
    if(Array.isArray(L.ridge_points)&&L.ridge_points.length){
      // distant mountain ridge silhouette
      c.beginPath();c.moveTo(0,ch);
      for(const pt of L.ridge_points){if(!pt)continue;c.lineTo(+pt[0]||0,+pt[1]||0)}
      c.lineTo(lw,ch);c.closePath();
      const g=c.createLinearGradient(0,400,0,ch);
      g.addColorStop(0,L.fill_hex||'#6E736D');g.addColorStop(1,'#5d625d');
      c.fillStyle=g;c.fill();
      // atmospheric haze toward base
      const hz=c.createLinearGradient(0,+L.y_base||465,0,ch);
      hz.addColorStop(0,'rgba(243,201,139,0.0)');hz.addColorStop(0.35,'rgba(243,201,139,0.16)');hz.addColorStop(1,'rgba(74,93,104,0.20)');
      c.fillStyle=hz;c.fillRect(0,Math.min(+L.y_base||465,ch),lw,ch);
    }else if(L.tree_count!=null&&(+L.tree_count>0)){
      // far conifer ridge
      const gy=+L.y_base||540,col=L.fill_hex||'#4B5D4A';
      const rng=_rigSpecRng(0x51F15E+Math.round(gy));
      c.fillStyle=col;
      c.beginPath();c.moveTo(0,gy+20);
      for(let x=0;x<=lw;x+=70)c.lineTo(x,gy+12+Math.sin(x*0.006)*9);
      c.lineTo(lw,ch);c.lineTo(0,ch);c.closePath();c.fill();
      const cnt=Math.max(1,Math.round(+L.tree_count||24)),minH=+L.min_height||70,maxH=Math.max(minH,+L.max_height||140);
      for(let i=0;i<cnt;i++){
        const x=10+(i+rng()*0.8)*(lw-40)/cnt,h=minH+rng()*(maxH-minH);
        _rigSpecConifer(c,x,gy+18,h,col);
      }
    }else if(Array.isArray(L.trees)&&L.trees.length){
      for(const t of L.trees)_rigSpecDrawTree(c,t,L);
    }else if(L.grass_hex||L.dirt_path_hex||L.path_half_width!=null){
      // forest floor, dirt path, rocks & twigs
      const gy=Number.isFinite(+L.ground_y)?+L.ground_y:620;
      const g=c.createLinearGradient(0,gy-2,0,ch);
      g.addColorStop(0,'#6c8149');g.addColorStop(0.22,L.grass_hex||'#5B6F3E');g.addColorStop(1,'#3a4a28');
      c.fillStyle=g;c.fillRect(0,gy-2,lw,ch-gy+2);
      // grass tufts along the ground line
      const rng=_rigSpecRng(0xF100A);
      c.strokeStyle='rgba(120,146,84,0.65)';c.lineWidth=1.6;c.lineCap='round';
      for(let x=6;x<lw;x+=17+rng()*22){
        const hh=4+rng()*9;c.beginPath();c.moveTo(x,gy+2);c.lineTo(x-2+rng()*4,gy-hh);c.stroke();
      }
      // dirt path band
      const pw=Math.max(26,Math.min(ch-gy-8,Math.max(30,(+L.path_half_width||150)*0.40)));
      const dg=c.createLinearGradient(0,gy,0,gy+pw+8);
      dg.addColorStop(0,'#9b7c57');dg.addColorStop(0.18,L.dirt_path_hex||'#8C6F4C');dg.addColorStop(0.72,'#765c3f');dg.addColorStop(1,'rgba(88,70,46,0)');
      c.fillStyle=dg;c.fillRect(0,gy+1,lw,pw+8);
      // soft path highlights/gravel
      const rng2=_rigSpecRng(0xD127);
      for(let x=10;x<lw;x+=26+rng2()*34){
        c.fillStyle='rgba(190,160,116,0.25)';
        c.beginPath();c.ellipse(x,gy+8+rng2()*(pw*0.6),2+rng2()*4,1+rng2()*2,0,0,Math.PI*2);c.fill();
      }
      // rocks & twigs
      for(const r of (Array.isArray(L.rocks_and_twigs)?L.rocks_and_twigs:[])){
        if(!r||typeof r!=='object')continue;
        const rx=+r.world_x||0,ry=+r.y||gy;
        if(String(r.type||'').toLowerCase()==='twig'){
          const len=+r.length||40,ang=(+r.angle_deg||0)*Math.PI/180;
          c.save();c.translate(rx,ry);c.rotate(ang);
          c.strokeStyle=r.color||'#5C4028';c.lineWidth=Math.max(3,len*0.09);c.lineCap='round';
          c.beginPath();c.moveTo(-len/2,0);c.lineTo(len/2,0);c.stroke();
          c.lineWidth=Math.max(2,len*0.05);c.beginPath();c.moveTo(-len*0.12,0);c.lineTo(-len*0.28,-len*0.2);c.stroke();
          c.restore();
        }else{
          c.save();c.fillStyle=r.color||'#6D726D';
          c.beginPath();c.ellipse(rx,ry,+r.rx||22,+r.ry||10,0,0,Math.PI*2);c.fill();
          c.fillStyle='rgba(255,255,255,0.14)';
          c.beginPath();c.ellipse(rx-(+r.rx||22)*0.25,ry-(+r.ry||10)*0.35,(+r.rx||22)*0.5,(+r.ry||10)*0.35,-0.15,0,Math.PI*2);c.fill();
          c.fillStyle='rgba(0,0,0,0.2)';
          c.beginPath();c.ellipse(rx+(+r.rx||22)*0.2,ry+(+r.ry||10)*0.45,(+r.rx||22)*0.7,(+r.ry||10)*0.28,0,0,Math.PI*2);c.fill();
          c.restore();
        }
      }
    }
    out.layers[id]={canvas:cv,parallax};
  }
  // birds
  if(env.flying_birds&&env.flying_birds.enabled!==false){
    out.birds={cfg:env.flying_birds,flock:(Array.isArray(env.flying_birds.flock)?env.flying_birds.flock:[]).filter(b=>b&&typeof b==='object')};
  }
  // ambient particles
  if(env.ambient_particles&&env.ambient_particles.enabled!==false){
    const ap=env.ambient_particles;
    const cnt=Math.max(0,Math.round(+ap.count||0));
    const rr=Array.isArray(ap.radius_range)?ap.radius_range:[1.2,3.4];
    const rng=_rigSpecRng(0xA11B1E5);
    const seeds=[];
    for(let i=0;i<cnt;i++)seeds.push({x:rng()*cw,y:rng()*ch*0.9,r:(+rr[0]||1.2)+rng()*((+rr[1]||3.4)-(+rr[0]||1.2)),ph:rng()*Math.PI*2,sp:0.6+rng()*1.1});
    out.particles={cfg:ap,seeds};
  }
  return out;
}
function _rigSpecDrawBirds(target,anim,f,camOff){
  const b=anim.env&&anim.env.birds;if(!b)return;
  const cfg=b.cfg,t=f/(anim.fps||24);
  const col=cfg.color_hex||'#2A2522',sw=+cfg.stroke_width||3;
  const px=0.35;
  target.save();target.strokeStyle=col;target.fillStyle=col;target.lineCap='round';target.lineJoin='round';
  for(const bd of b.flock){
    const sc=+bd.scale||1,span=(+bd.wing_span||22)*sc;
    const x=(+bd.start_x||0)+(+bd.speed_x||40)*t-camOff*px;
    const y=(+bd.y||200)+Math.sin(t*0.9+(+bd.phase||0))*5+Math.sin(t*2.1+(+bd.phase||0)*1.7)*1.5;
    if(x<-80||x>anim.cw+80)continue;
    const flap=Math.sin(2*Math.PI*(+bd.flap_hz||3.5)*t+(+bd.phase||0));
    target.lineWidth=sw*sc;
    target.beginPath();
    target.moveTo(x-span,y-flap*span*0.42);
    target.quadraticCurveTo(x-span*0.45,y-span*0.10-flap*span*0.18,x,y);
    target.quadraticCurveTo(x+span*0.45,y-span*0.10-flap*span*0.18,x+span,y-flap*span*0.42);
    target.stroke();
    target.beginPath();target.ellipse(x,y+span*0.03,span*0.16,span*0.09,0,0,Math.PI*2);target.fill();
  }
  target.restore();
}
function _rigSpecDrawParticles(target,anim,t){
  const pa=anim.env&&anim.env.particles;if(!pa)return;
  const cfg=pa.cfg,drift=cfg.drift_speed||{},dx=+drift.x||0,dy=+drift.y||0;
  const cw=anim.cw,ch=anim.ch,col=cfg.color||'rgba(255,240,185,0.72)';
  const mod=(v,m)=>((v%m)+m)%m;
  target.save();target.fillStyle=col;target.shadowColor=col;
  for(const s of pa.seeds){
    const x=mod(s.x+dx*t+Math.sin(t*0.7*s.sp+s.ph)*10+10,cw+20)-10;
    const y=mod(s.y+dy*t+Math.cos(t*0.5*s.sp+s.ph)*7+10,ch+20)-10;
    const a=0.55+0.4*Math.sin(t*1.3*s.sp+s.ph);
    target.globalAlpha=Math.max(0.15,Math.min(1,a));
    target.shadowBlur=s.r*3;
    target.beginPath();target.arc(x,y,s.r,0,Math.PI*2);target.fill();
  }
  target.restore();
}
function _rigSpecBuildCams(anim){
  anim.camsBuilt=true;
  const cam=(anim.spec.canvas&&anim.spec.canvas.camera)||null;
  if(!cam||typeof cam!=='object'||!cam.mode){anim.cams=null;return}
  const la=+cam.look_ahead_px||0;
  const damp=Math.max(0.001,Math.min(1,Number.isFinite(+cam.damping)?+cam.damping:0.08));
  const arr=[];let cur=null;
  for(let i=0;i<anim.total;i++){
    const s=_rigSpecAnimAt(anim,i);const wx=(s.wx!=null)?s.wx:(anim.startX+i*anim.speed);
    const target=wx+la;
    if(cur==null)cur=target;else cur+=(target-cur)*damp;
    arr.push(cur);
  }
  anim.cams=arr;anim.camZoom=Number.isFinite(+cam.zoom)&&+cam.zoom>0?+cam.zoom:1;
}
function _rigSpecCamOffset(anim,f){
  if(!anim.camsBuilt)_rigSpecBuildCams(anim);
  if(!anim.cams)return 0;
  const i=Math.max(0,Math.min(anim.total-1,Math.floor(f))),j=Math.min(anim.total-1,i+1),fr=Math.max(0,Math.min(1,f-i));
  const cx=anim.cams[i]+(anim.cams[j]-anim.cams[i])*fr;
  return (cx-anim.cw/2)*(anim.camZoom||1);
}
function _rigSpecAnimAt(anim,phase){
  const keys=anim.keys,cyc=anim.cycle;
  if(!keys.length)return {J:{},wx:null};
  let k0=keys[keys.length-1],k1=keys[0],u=0;
  if(anim.loop){
    for(let i=0;i<keys.length;i++){if(keys[i].off<=phase){k0=keys[i];k1=keys[(i+1)%keys.length]}}
    let span=k1.off-k0.off;
    u=phase-k0.off;
    if(span<=0){span+=cyc;if(u<0)u+=cyc}else if(span<0)span+=cyc;
    u=span>0?Math.max(0,Math.min(1,u/span)):0;
  }else{
    if(phase<=keys[0].off){k0=k1=keys[0];u=0}
    else if(phase>=keys[keys.length-1].off){k0=k1=keys[keys.length-1];u=0}
    else{
      for(let i=0;i<keys.length-1;i++){if(phase>=keys[i].off&&phase<keys[i+1].off){k0=keys[i];k1=keys[i+1];u=(phase-k0.off)/Math.max(1e-9,k1.off-k0.off);break}}
    }
  }
  // easing: phase-specific cubic-bezier overrides, or the default walk easing
  let e;
  if(anim.bezDefault){
    const ctrl=(anim.bezOverride&&k0.phase&&Array.isArray(anim.bezOverride[k0.phase]))?anim.bezOverride[k0.phase].map(Number):anim.bezDefault;
    e=_rigSpecBezierEase(ctrl[0],ctrl[1],ctrl[2],ctrl[3])(u);
  }else{
    e=(anim.ease==='linear')?u:(anim.ease==='smooth'?u*u*(3-2*u):(u<0.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2));
  }
  const out={};
  for(const name in k0.J){
    const a=k0.J[name],b=k1.J&&k1.J[name];
    out[name]=b?{x:a.x+(b.x-a.x)*e,y:a.y+(b.y-a.y)*e}:{x:a.x,y:a.y};
  }
  if(k1.J)for(const name in k1.J)if(!out[name])out[name]={x:k1.J[name].x,y:k1.J[name].y};
  let wx=null;
  if(k0.wxSet||k1.wxSet){
    const a=k0.wxSet?k0.wx:(k1.wxSet?k1.wx:anim.startX),b=k1.wxSet?k1.wx:a;
    wx=a+(b-a)*e;
  }
  return {J:out,wx};
}
function _rigSpecAnimJoints(anim,phase){return _rigSpecAnimAt(anim,phase).J}
function _rigSpecAnimPrepare(spec){
  const cw=Math.max(1,Math.round(+((spec.canvas&&spec.canvas.width)||1280)));
  const ch=Math.max(1,Math.round(+((spec.canvas&&spec.canvas.height)||720)));
  const mech=(spec.walk_mechanics&&typeof spec.walk_mechanics==='object')?spec.walk_mechanics:{};
  // absolute timeline_keyframes (per-keyframe frame + world_x) or looping local walk-cycle keyframes
  const absolute=Array.isArray(spec.timeline_keyframes)&&spec.timeline_keyframes.length>0;
  const raw=absolute?spec.timeline_keyframes:(Array.isArray(spec.local_walk_cycle_keyframes_24f)?spec.local_walk_cycle_keyframes_24f:[]);
  const keys=raw.filter(k=>k&&typeof k==='object').map(k=>({off:absolute?(+k.frame||0):(+k.frame_offset||0),phase:(typeof k.phase==='string')?k.phase:null,wxSet:Number.isFinite(+k.world_x)&&k.world_x!=null,wx:+k.world_x,J:_rigSpecKeyJoints(k)})).sort((a,b)=>a.off-b.off);
  const interp=(spec.interpolation&&typeof spec.interpolation==='object')?spec.interpolation:null;
  const bezDefault=(interp&&Array.isArray(interp.bezier)&&interp.bezier.length===4&&interp.bezier.every(v=>Number.isFinite(+v)))?interp.bezier.map(Number):null;
  const bezOverride=(interp&&interp.phase_overrides&&typeof interp.phase_overrides==='object')?interp.phase_overrides:null;
  const fps=Math.max(1,+spec.fps||24);
  let cycle=Math.max(1,Math.round(+mech.walk_cycle_frames||(keys.length===8?24:keys.length)||24));
  if(keys.length)cycle=Math.max(cycle,Math.round(Math.max(...keys.map(k=>k.off)))+1);
  const total=Math.max(1,Math.round(+spec.total_frames||(+spec.duration_seconds?+spec.duration_seconds*fps:cycle)));
  if(absolute)cycle=Math.max(cycle,total);
  // playback_formula overrides if present (e.g. "100 + (frame * 4.5)")
  const cont=(spec.continuity&&typeof spec.continuity==='object')?spec.continuity:{};
  let startX=Number.isFinite(+mech.start_x)?+mech.start_x:(Number.isFinite(+cont.start_world_x)?+cont.start_world_x:100);
  let speed=Number.isFinite(+mech.horizontal_speed_px_per_frame)?+mech.horizontal_speed_px_per_frame:((+mech.step_distance_px||54)/Math.max(1,cycle/2));
  let groundY=Number.isFinite(+(spec.canvas&&spec.canvas.ground_y))?+(spec.canvas.ground_y):(Number.isFinite(+cont.ground_y)?+cont.ground_y:ch*0.86);
  const fx=(spec.playback_formula&&typeof spec.playback_formula.world_x_at_frame==='string')?spec.playback_formula.world_x_at_frame:'';
  const mx=fx.match(/^\s*([+-]?[\d.]+)\s*\+\s*\(?\s*frame\s*\*\s*([+-]?[\d.]+)/i);
  if(mx){startX=+mx[1];speed=+mx[2]}
  const fy=(spec.playback_formula&&typeof spec.playback_formula.world_y_at_frame==='string')?spec.playback_formula.world_y_at_frame:'';
  const my=fy.match(/^\s*([+-]?[\d.]+)\s*\+\s*\(?\s*local_joint\.y/i);
  if(my)groundY=+my[1];
  // character bounds across all keyframes
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const k of keys)for(const n in k.J){const p=k.J[n];if(p.x<minX)minX=p.x;if(p.x>maxX)maxX=p.x;if(p.y<minY)minY=p.y;if(p.y>maxY)maxY=p.y}
  if(!Number.isFinite(minX)){minX=-80;maxX=80;minY=-300;maxY=0}
  const st=spec.style||{};
  const headR=(+st.head_radius||44)+(+st.head_stroke_width||15);
  if(keys.length)for(const k of keys)if(k.J.head){minX=Math.min(minX,k.J.head.x-headR);maxX=Math.max(maxX,k.J.head.x+headR);minY=Math.min(minY,k.J.head.y-headR);maxY=Math.max(maxY,k.J.head.y+headR)}
  const hasProps=!!_rigSpecPhoneProp(spec);
  const pad=Math.max(28,(+st.limb_stroke_width||19)*1.5+(+st.glow_blur||10)*2,hasProps?72:0);
  const refH=Math.max(80,maxY-minY);
  const L=minX-pad,T=minY-pad,R=maxX+pad,B=Math.max(maxY,0)+refH*0.55+pad;
  const anim={spec,cw,ch,keys,cycle,fps,total,startX,groundY,speed,loop:!absolute,absolute,bezDefault,bezOverride,camsBuilt:false,cams:null,
    ease:(absolute&&!bezDefault)?'linear':(/linear/i.test(mech.interpolation||'')?'linear':(/smooth/i.test(mech.interpolation||'')?'smooth':'cubic')),
    bounds:{L,T,W:Math.ceil(R-L),H:Math.ceil(B-T),ox:Math.ceil(-L),oy:Math.ceil(-T)},refH,backdrop:null,sprites:{},env:null};
  return anim;
}
function _rigSpecAnimSprite(anim,phase){
  const b=anim.bounds;
  const sp=document.createElement('canvas');sp.width=b.W;sp.height=b.H;
  const c=sp.getContext('2d');
  const J=_rigSpecAnimJoints(anim,phase);
  c.save();c.translate(b.ox,b.oy);
  // floor effects scale with the character size (not the whole stage width)
  _rigSpecFloor(c,anim.spec,J,anim.refH*0.86,anim.refH*0.86);
  _rigSpecFigure(c,anim.spec,J,anim,phase);
  c.restore();
  return sp;
}
function _rigSpecAnimDraw(target,anim,tf){
  const f=(typeof tf==='number'&&isFinite(tf))?Math.max(0,tf):0;
  if(!anim.env)_rigSpecEnvBuild(anim);
  const env=anim.env;
  const camOff=_rigSpecCamOffset(anim,f);
  const t=f/(anim.fps||24);
  const b=anim.bounds;
  const phase=anim.loop?(((f%anim.cycle)+anim.cycle)%anim.cycle):f;
  const sample=_rigSpecAnimAt(anim,phase);
  const wx=(sample.wx!=null)?sample.wx:(anim.startX+f*anim.speed);
  const idx=anim.loop?(Math.round(phase)%anim.cycle):Math.max(0,Math.min(anim.total,Math.round(phase)));
  if(!anim.sprites[idx]){
    // free far-away cached sprites when playback cycles through (keeps memory bounded)
    if(Object.keys(anim.sprites).length>Math.min(anim.cycle+2,60))anim.sprites={};
    anim.sprites[idx]=_rigSpecAnimSprite(anim,idx);
  }
  const sp=anim.sprites[idx];
  if(!env.hasEnv){
    // legacy spec without an environment block: studio backdrop, world props, then character
    if(!anim.backdrop)anim.backdrop=_rigSpecBgCanvas(anim.spec,anim.cw,anim.ch);
    target.drawImage(anim.backdrop,0,0);
    _rigSpecPropsWorld(target,anim,f);
    target.drawImage(sp,wx+b.L,anim.groundY+b.T);
    return;
  }
  // layered environment + props + character, following render_order
  let charDrawn=false;
  const drawChar=()=>{if(charDrawn)return;charDrawn=true;target.drawImage(sp,wx-camOff+b.L,anim.groundY+b.T)};
  const drawProps=()=>{target.save();target.translate(-camOff,0);_rigSpecPropsWorld(target,anim,f);target.restore()};
  const order=(env.order&&env.order.length)?env.order:_rigSpecParts(anim.spec).map(p=>String(p.part||''));
  let vigDone=false;
  for(const name of order){
    if(name==='sky_and_sun_rays'){if(env.sky)target.drawImage(env.sky,0,0);continue}
    if(name==='vignette'){if(!charDrawn)drawChar();if(env.vig){target.drawImage(env.vig,0,0);vigDone=true}continue}
    if(env.layers[name]){const ly=env.layers[name];target.drawImage(ly.canvas,-camOff*ly.parallax,0);continue}
    if(name==='flying_birds'){_rigSpecDrawBirds(target,anim,f,camOff);continue}
    if(name==='prop_stand'){drawProps();continue}
    if(name==='ambient_particles'){if(!charDrawn)drawChar();_rigSpecDrawParticles(target,anim,t);continue}
    if(name==='contact_shadow'||name==='smartphone_if_attached'){if(name==='contact_shadow')drawChar();continue}
    // character body parts (and any unknown part) are all part of the character sprite
    if(!charDrawn)drawChar();
  }
  if(!charDrawn)drawChar();
  if(env.vig&&!vigDone)target.drawImage(env.vig,0,0);
}
/* ================= Scene-script (procedural flipbook film) renderer =================
   Supports "project_id / total_steps / acts / captions / follower_keyframes / audio_cues"
   specs (e.g. THE VIRAL PERSON): time-driven stick-figure beats, per-act backgrounds,
   hearts/notifications/comments/stairs/crowd/bed/sunrise, HUD follower pill, captions,
   act title cards, final title, flash frames, vignette, camera shake, print-speed strip
   and synthesized audio cues. */
const VIRAL_DEFAULT_ACTS=[{n:1,name:'THE NOBODY',start:0,end:30},{n:2,name:'FIRST SPARK',start:30,end:60},{n:3,name:'1,000',start:60,end:90},{n:4,name:'VIRAL EXPLOSION',start:90,end:120},{n:5,name:'TOO MUCH',start:120,end:150},{n:6,name:'THE CHOICE',start:150,end:180}];
const VIRAL_DEFAULT_COMMENTS=['wow!','first!','again!!','viral!','followed','OMG','legend','so good','part 2?','🔥🔥','he did it','iconic'];
const VIRAL_DEFAULT_FOLLOW=[[0,0],[31,0],[33,1],[37,10],[42,24],[48,41],[55,68],[60,100],[68,340],[75,500],[83,820],[90,1000],[94,10000],[100,58000],[106,100000],[112,640000],[117,1000000],[120,1240000],[135,1780000],[150,2100000],[162,2280000],[172,2400000],[180,2400000]];
function _viralRnd(seed){const x=Math.sin(seed*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function _viralClamp01(v){return Math.max(0,Math.min(1,v))}
function _viralLerp(a,b,p){return a+(b-a)*p}
function _viralRGB(hex){const r=_hexToRgb(hex);return r}
function _viralIsSpec(r){
  if(!r||typeof r!=='object'||Array.isArray(r))return false;
  if(r.joints&&typeof r.joints==='object')return false;
  if(Array.isArray(r.timeline_keyframes)&&r.timeline_keyframes.length)return false;
  if(Array.isArray(r.local_walk_cycle_keyframes_24f)&&r.local_walk_cycle_keyframes_24f.length)return false;
  return (Array.isArray(r.acts)||Array.isArray(r.captions)||Array.isArray(r.follower_keyframes)||typeof r.project_id==='string')&&(Number.isFinite(+r.total_steps)||Number.isFinite(+r.total_frames)||Number.isFinite(+r.duration_seconds)||Number.isFinite(+r.total_sec)||Number.isFinite(+r.duration)||(r.stage&&typeof r.stage==='object')||(r.canvas&&typeof r.canvas==='object'));
}
function _viralExpandCues(list,fps){
  const out=[];
  for(const c of (Array.isArray(list)?list:[])){
    if(!c||typeof c!=='object')continue;
    const type=String(c.type||'pop').toLowerCase();
    if(Array.isArray(c.step_range)&&c.step_range.length>=2){
      const a=Math.round(+c.step_range[0]||0),b=Math.round(+c.step_range[1]||0);
      const before=Math.max(1,Math.round(+c.every_steps_before_55s||8));
      const after=Math.max(1,Math.round(+c.every_steps_after_55s||before));
      const split=Math.round(55*fps);
      let s=a;
      while(s<=b){out.push({step:s,time:s/fps,type,freq_hz:+c.freq_hz||0});s+=s<split?before:after}
      continue;
    }
    const tRaw=(c.time_sec!=null?c.time_sec:(c.time!=null?c.time:c.sec));
    const tOk=tRaw!=null&&Number.isFinite(+tRaw);
    let step=Number.isFinite(+c.step)?Math.round(+c.step):Math.round((tOk?+tRaw:0)*fps);
    let time=tOk?+tRaw:step/fps;
    out.push({step,time,type,freq_hz:+c.freq_hz||0});
  }
  out.sort((a,b)=>a.time-b.time);
  return out;
}
function _viralPrepare(spec){
  const fps=Math.max(1,+(+spec.fps||+spec.frame_rate||+spec.frames_per_second||(spec.step_sec?1/+spec.step_sec:0)||10));
  const stage=(spec.stage&&typeof spec.stage==='object'&&!Array.isArray(spec.stage))?spec.stage:{};
  const cvs=(spec.canvas&&typeof spec.canvas==='object'&&!Array.isArray(spec.canvas))?spec.canvas:{};
  const W=Math.max(1,Math.round(+stage.width||+cvs.width||+spec.width||960));
  const H=Math.max(1,Math.round(+stage.height||+cvs.height||+spec.height||540));
  const durRaw=(+spec.duration_seconds||+spec.duration_sec||+spec.total_sec||+spec.duration||(spec.total_steps?0:180));
  const total=Math.max(1,Math.round(+spec.total_steps||+spec.total_frames||+spec.frames||(durRaw*fps)||1800));
  const num=(v,d)=>{const n=+v;return Number.isFinite(n)?n:d};
  let acts=(Array.isArray(spec.acts)&&spec.acts.length?spec.acts:VIRAL_DEFAULT_ACTS).filter(a=>a&&typeof a==='object').map((a,i)=>{
    const sraw=(a.start!=null?a.start:(a.start_sec!=null?a.start_sec:(a.start_time_sec!=null?a.start_time_sec:(a.startSec!=null?a.startSec:(a.from!=null?a.from:(a.time_sec!=null?a.time_sec:(a.at!=null?a.at:i*30)))))));
    const st=num(sraw,i*30);
    const eraw=(a.end!=null?a.end:(a.end_sec!=null?a.end_sec:(a.end_time_sec!=null?a.end_time_sec:(a.endSec!=null?a.endSec:(a.to!=null?a.to:(a.stop!=null?a.stop:(a.duration!=null?st+ +a.duration:NaN)))))));
    const en=num(eraw,st+30);
    return {n:num(a.n!=null?a.n:(a.act!=null?a.act:(a.index!=null?+a.index+1:i+1)),i+1),name:String(a.name||a.title||('ACT '+(i+1))),start:st,end:en};
  }).sort((a,b)=>a.start-b.start);
  if(!acts.length)acts=VIRAL_DEFAULT_ACTS.slice();
  let caps=(Array.isArray(spec.captions)?spec.captions:[]).map(c=>{
    if(Array.isArray(c)&&c.length>=2)return [+c[0]||0,String(c[1])];
    if(c&&typeof c==='object'){const t=num(c.t!=null?c.t:(c.time!=null?c.time:(c.time_sec!=null?c.time_sec:(c.start!=null?c.start:(c.start_sec!=null?c.start_sec:(c.sec!=null?c.sec:NaN))))),NaN);const w=c.text!=null?c.text:(c.caption!=null?c.caption:(c.label!=null?c.label:c.line));if(Number.isFinite(t)&&w!=null)return [t,String(w)]}
    return null;
  }).filter(Boolean).sort((a,b)=>a[0]-b[0]);
  let fol=(Array.isArray(spec.follower_keyframes)&&spec.follower_keyframes.length?spec.follower_keyframes:VIRAL_DEFAULT_FOLLOW).map(k=>{
    if(Array.isArray(k)&&k.length>=2)return [+k[0]||0,+k[1]||0];
    if(k&&typeof k==='object'){const t=num(k.t!=null?k.t:(k.time!=null?k.time:(k.time_sec!=null?k.time_sec:(k.sec!=null?k.sec:(k.step!=null?+k.step/fps:NaN)))),NaN);const v=num(k.followers!=null?k.followers:(k.count!=null?k.count:(k.value!=null?k.value:k.v)),NaN);if(Number.isFinite(t)&&Number.isFinite(v))return [t,v]}
    return null;
  }).filter(Boolean).sort((a,b)=>a[0]-b[0]);
  if(!fol.length)fol=VIRAL_DEFAULT_FOLLOW.slice();
  const comments=(Array.isArray(spec.comments)&&spec.comments.length?spec.comments:VIRAL_DEFAULT_COMMENTS).map(c=>typeof c==='string'?c:String((c&&typeof c==='object'&&(c.text||c.caption||c.label||c.line))||'')).filter(Boolean);
  const flashTimes=(Array.isArray(spec.flash_times_sec)?spec.flash_times_sec:[]).map(Number).filter(Number.isFinite);
  let speeds=(Array.isArray(spec.playback_speeds)&&spec.playback_speeds.length?spec.playback_speeds:[0.5,1,2,4]).map(Number).filter(v=>v>0);
  if(!speeds.length)speeds=[0.5,1,2,4];
  const audioCues=_viralExpandCues(spec.audio_cues,fps);
  const st=(spec.style&&typeof spec.style==='object')?spec.style:{};
  return {spec,id:(window.__viralAnimSeq=(window.__viralAnimSeq||0)+1),fps,total,W,H,floorRatio:Number.isFinite(+stage.floor_ratio)?+stage.floor_ratio:(Number.isFinite(+st.floor_ratio)?+st.floor_ratio:0.84),
    acts,caps,fol,comments,flashTimes,speeds,audioCues,style:st,
    heroColor:st.hero_color||'#f4f1ea',accent:st.accent_color||'#ff3b5c',gold:st.gold_color||'#ffb03a',
    heroGlow:st.hero_glow||'rgba(255,59,92,0.4)',heroShadow:st.hero_shadow||'rgba(0,0,0,0.22)',
    accentRGB:_viralRGB(st.accent_color||'#ff3b5c'),heroRGB:_viralRGB(st.hero_color||'#f4f1ea'),
    headType:st.head_type||'hollow_ring',
    lblAccent:st.accent_color||'#ff3b5c',lblGold:st.gold_color||'#ffb03a',
    inactive:0.35,keys:st};
}
function _viralActAt(anim,t){
  const acts=anim.acts;let a=acts[0];
  for(const k of acts){if(t>=k.start)a=k}
  if(!a)a=acts[0];
  // clamp to last act whose start <= t (App uses floor(t/30))
  return a;
}
function _viralFollowersAt(anim,t){
  const K=anim.fol;if(!K.length)return 0;
  if(t<=K[0][0])return Math.round(K[0][1]);
  for(let i=1;i<K.length;i++){
    const t1=K[i][0],v1=K[i][1];
    if(t<=t1){const t0=K[i-1][0],v0=K[i-1][1];const p=t1===t0?1:(t-t0)/(t1-t0);const e=p*p*(3-2*p);return Math.round(v0+(v1-v0)*e)}
  }
  return Math.round(K[K.length-1][1]);
}
function _viralCaptionAt(anim,t){
  const C=anim.caps;if(!C.length)return '';
  let s='';for(const c of C){if(t>=c[0])s=c[1];else break}
  return s;
}
function _viralFmt(n){return Math.round(n).toLocaleString('en-US')}
function _viralFmtCompact(n){
  if(n>=1e6)return (n/1e6).toFixed(n%1e6===0?0:1)+'M';
  if(n>=1000)return (n/1000).toFixed(n%1000===0?0:1)+'K';
  return String(Math.round(n));
}
function _viralFmtTime(t){const m=Math.floor(t/60);const s=t-m*60;return m+':'+s.toFixed(1).padStart(4,'0')}
function _viralRRPath(c,x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath()}
function _viralHeart(c,x,y,s,color,alpha){
  c.save();c.globalAlpha=alpha==null?1:alpha;c.fillStyle=color;
  c.beginPath();c.moveTo(x,y+s*0.85);
  c.bezierCurveTo(x-s*1.25,y+s*0.1,x-s*0.72,y-s*0.95,x,y-s*0.28);
  c.bezierCurveTo(x+s*0.72,y-s*0.95,x+s*1.25,y+s*0.1,x,y+s*0.85);
  c.fill();c.restore();
}
function _viralDrawPhone(c,anim,x,y,w,angle,glow,screen){
  const h=w*1.9;
  c.save();c.translate(x,y);c.rotate(angle);
  if(glow>0){
    const g=c.createRadialGradient(0,0,0,0,0,w*4.2);
    const rgb=anim.accentRGB;
    g.addColorStop(0,'rgba('+rgb[0]+','+rgb[1]+','+rgb[2]+','+(0.4*glow).toFixed(3)+')');
    g.addColorStop(1,'rgba('+rgb[0]+','+rgb[1]+','+rgb[2]+',0)');
    c.fillStyle=g;c.fillRect(-w*4.2,-w*4.2,w*8.4,w*8.4);
  }
  c.fillStyle='#141416';c.strokeStyle='#f4f1ea';c.lineWidth=Math.max(1.2,w*0.09);
  const r=w*0.22;
  _viralRRPath(c,-w/2,-h/2,w,h,r);c.fill();c.stroke();
  c.fillStyle=screen||'#ffd9e0';
  _viralRRPath(c,-w/2+w*0.12,-h/2+w*0.16,w*0.76,h-w*0.32,r*0.6);c.fill();
  c.restore();
}
function _viralDrawStick(c,anim,x,groundY,h,pose,color,lw){
  const st=anim.style||{};
  const crouchDrop=pose.crouch*h*0.22;
  const hipY=groundY-h*0.48+crouchDrop;
  const hipX=x;
  const torsoLen=h*0.34;
  const shoulderX=hipX+Math.sin(pose.lean)*torsoLen;
  const shoulderY=hipY-Math.cos(pose.lean)*torsoLen;
  const headR=h*(+st.head_radius_ratio||0.115);
  const headX=shoulderX+Math.sin(pose.lean)*headR*1.15;
  const headY=shoulderY-Math.cos(pose.lean)*headR*1.15;
  c.strokeStyle=color;c.fillStyle=color;
  c.lineWidth=lw==null?Math.max(2,h*(+st.limb_width_ratio||0.045)):lw;
  c.lineCap=st.line_cap||'round';c.lineJoin=st.line_join||'round';
  const limb=(sx,sy,a1,a2,l1,l2)=>{
    const ex=sx+Math.sin(a1)*l1,ey=sy+Math.cos(a1)*l1;
    const hx=ex+Math.sin(a1+a2)*l2,hy=ey+Math.cos(a1+a2)*l2;
    c.beginPath();c.moveTo(sx,sy);c.lineTo(ex,ey);c.lineTo(hx,hy);c.stroke();
    return {x:hx,y:hy};
  };
  limb(hipX,hipY,pose.legL,pose.kneeL,h*0.26,h*0.24);
  limb(hipX,hipY,pose.legR,pose.kneeR,h*0.26,h*0.24);
  c.beginPath();c.moveTo(hipX,hipY);c.lineTo(shoulderX,shoulderY);c.stroke();
  const handL=limb(shoulderX,shoulderY,pose.armL,pose.elbowL,h*0.2,h*0.18);
  const handR=limb(shoulderX,shoulderY,pose.armR,pose.elbowR,h*0.2,h*0.18);
  // head
  c.beginPath();c.arc(headX,headY,headR,0,Math.PI*2);
  if(anim.headType==='hollow_ring'||anim.headType==='ring'){
    c.fillStyle='rgba(7,7,8,0.35)';c.fill();
    c.strokeStyle=color;c.lineWidth=lw==null?Math.max(2,h*(+st.limb_width_ratio||0.045)):lw;c.stroke();
  }else{c.fillStyle=color;c.fill();c.strokeStyle=color;c.stroke()}
  if(h>40){
    c.fillStyle=color;
    c.beginPath();c.arc(headX+headR*0.38,headY-headR*0.12,Math.max(1.4,headR*0.1),0,Math.PI*2);c.fill();
    c.lineWidth=Math.max(1.4,h*0.022);
    c.beginPath();
    if(pose.mood>0.25)c.arc(headX+headR*0.18,headY+headR*0.18,headR*0.42,0.15*Math.PI,0.75*Math.PI);
    else if(pose.mood<-0.25)c.arc(headX+headR*0.18,headY+headR*0.78,headR*0.4,1.15*Math.PI,1.8*Math.PI);
    else{c.moveTo(headX+headR*0.05,headY+headR*0.42);c.lineTo(headX+headR*0.55,headY+headR*0.42)}
    c.stroke();
  }
  return {handL,handR,headX,headY,headR,shoulderX,shoulderY};
}
/* pure function of film time t (seconds) for the scene-script layer */
function _viralSceneDraw(c,W,H,t,anim,thumb){
  const st=anim.style||{};
  const step=Math.round(t*anim.fps);
  const actObj=_viralActAt(anim,Math.min(t,anim.total/anim.fps-0.01));
  const act=actObj.n;
  const u=H/540;
  const accent=anim.accent,gold=anim.gold;
  c.clearRect(0,0,W,H);
  c.save();
  // camera shake during explosion
  if(act===4&&!thumb){
    const amp=5*u*(t<100?1:0.55);
    c.translate((_viralRnd(step*3+1)-0.5)*2*amp,(_viralRnd(step*3+2)-0.5)*2*amp);
  }else if(act===4&&thumb){
    const amp=5*u*(t<100?1:0.55)*0.4;
    c.translate((_viralRnd(step*3+1)-0.5)*2*amp,(_viralRnd(step*3+2)-0.5)*2*amp);
  }
  /* background */
  const sunrise=act===6?_viralClamp01((t-154)/16):0;
  const bg=c.createLinearGradient(0,0,0,H);
  if(act===6){
    bg.addColorStop(0,'rgb('+Math.round(_viralLerp(10,58,sunrise))+','+Math.round(_viralLerp(10,42,sunrise))+','+Math.round(_viralLerp(16,74,sunrise))+')');
    bg.addColorStop(0.62,'rgb('+Math.round(_viralLerp(12,214,sunrise))+','+Math.round(_viralLerp(11,118,sunrise))+','+Math.round(_viralLerp(14,74,sunrise))+')');
    bg.addColorStop(1,'rgb('+Math.round(_viralLerp(8,255,sunrise))+','+Math.round(_viralLerp(8,176,sunrise))+','+Math.round(_viralLerp(10,92,sunrise))+')');
  }else if(act===4){bg.addColorStop(0,'#160a12');bg.addColorStop(0.7,'#1d0d16');bg.addColorStop(1,'#0a0608')}
  else if(act===3){bg.addColorStop(0,'#0a0d18');bg.addColorStop(1,'#07080d')}
  else{bg.addColorStop(0,'#0c0c10');bg.addColorStop(1,'#060607')}
  c.fillStyle=bg;c.fillRect(-20*u,-20*u,W+40*u,H+40*u);
  const floorY=H*anim.floorRatio;
  /* sun + house (act 6) */
  if(act===6){
    const sunX=W*0.78,sunY=_viralLerp(H*0.8,H*0.42,sunrise);
    const sg=c.createRadialGradient(sunX,sunY,0,sunX,sunY,H*0.55);
    sg.addColorStop(0,'rgba(255,214,140,'+(0.85*sunrise).toFixed(3)+')');
    sg.addColorStop(0.25,'rgba(255,160,80,'+(0.4*sunrise).toFixed(3)+')');
    sg.addColorStop(1,'rgba(255,140,60,0)');
    c.fillStyle=sg;c.fillRect(0,0,W,H);
    c.fillStyle='#ffe3ae';c.beginPath();c.arc(sunX,sunY,H*0.075,0,Math.PI*2);c.fill();
    c.fillStyle='rgba(20,16,24,0.9)';
    c.beginPath();c.moveTo(0,floorY);
    c.quadraticCurveTo(W*0.3,H*0.68,W*0.58,floorY);
    c.quadraticCurveTo(W*0.82,H*0.72,W,floorY);
    c.lineTo(W,H);c.lineTo(0,H);c.closePath();c.fill();
    const hx=W*0.8,hw=W*0.13,hh=H*0.2,hy=floorY-hh;
    c.fillStyle='#17121c';c.fillRect(hx,hy,hw,hh);
    c.beginPath();c.moveTo(hx-hw*0.12,hy);c.lineTo(hx+hw/2,hy-hh*0.52);c.lineTo(hx+hw*1.12,hy);c.closePath();c.fill();
    c.fillStyle='rgba(255,190,90,'+(0.35+0.65*sunrise).toFixed(3)+')';
    c.fillRect(hx+hw*0.16,hy+hh*0.3,hw*0.26,hh*0.34);
    c.fillRect(hx+hw*0.58,hy+hh*0.3,hw*0.26,hh*0.34);
    c.fillStyle='#0f0b14';c.fillRect(hx+hw*0.4,hy+hh*0.52,hw*0.2,hh*0.48);
  }
  /* room (acts 1-2, bed corner act 5) */
  if(act<=2||(act===5&&t>=130&&t<144)){
    c.strokeStyle='rgba(244,241,234,0.14)';c.lineWidth=2*u;
    c.strokeRect(W*0.06,H*0.1,W*0.88,floorY-H*0.1);
    const wx=W*0.7,wy=H*0.16,ww=W*0.17,wh=H*0.34;
    c.fillStyle=act===5?'#0d1226':'#10131d';c.fillRect(wx,wy,ww,wh);
    c.strokeStyle='rgba(244,241,234,0.3)';c.strokeRect(wx,wy,ww,wh);
    c.beginPath();c.moveTo(wx+ww/2,wy);c.lineTo(wx+ww/2,wy+wh);c.stroke();
    if(act===5){
      c.fillStyle='#e8e4d2';c.beginPath();c.arc(wx+ww*0.72,wy+wh*0.26,13*u,0,Math.PI*2);c.fill();
      c.fillStyle='#0d1226';c.beginPath();c.arc(wx+ww*0.72+8*u,wy+wh*0.2,11*u,0,Math.PI*2);c.fill();
    }
    c.strokeStyle='rgba(244,241,234,0.18)';c.strokeRect(W*0.1,H*0.18,W*0.085,H*0.24);
    c.fillStyle='rgba(244,241,234,0.25)';
    c.font="700 "+(15*u)+"px 'Space Grotesk',sans-serif";c.textAlign='center';
    if(!thumb)c.fillText('?',W*0.142,H*0.32);
  }
  /* wall clock */
  if((act===1&&t>=20)||(act===5&&t>=130&&t<144)){
    const cx=W*0.2,cy=H*0.26,cr=34*u;
    c.fillStyle='#121214';c.strokeStyle='rgba(244,241,234,0.65)';c.lineWidth=3*u;
    c.beginPath();c.arc(cx,cy,cr,0,Math.PI*2);c.fill();c.stroke();
    const spin=act===1?(t-20)*1.4:(t-130)*2.2;
    c.strokeStyle='#f4f1ea';c.lineCap='round';c.lineWidth=3.5*u;
    c.beginPath();c.moveTo(cx,cy);c.lineTo(cx+Math.sin(spin*0.5)*cr*0.55,cy-Math.cos(spin*0.5)*cr*0.55);c.stroke();
    c.strokeStyle=accent;c.lineWidth=2.5*u;
    c.beginPath();c.moveTo(cx,cy);c.lineTo(cx+Math.sin(spin*6)*cr*0.82,cy-Math.cos(spin*6)*cr*0.82);c.stroke();
  }
  /* phone stairs (act 3) */
  if(act===3){
    for(let i=0;i<9;i++){
      const sx=W*0.16+i*W*0.082,sy=floorY-i*H*0.055;
      c.fillStyle='#14161f';c.strokeStyle='rgba(244,241,234,0.35)';c.lineWidth=2*u;
      _viralRRPath(c,sx,sy-H*0.035,W*0.075,H*0.035,6*u);c.fill();c.stroke();
      c.fillStyle=i%2?('rgba('+(anim.accentRGB||[255,59,92]).join(',')+',0.75)'):'rgba(255,217,224,0.8)';
      _viralRRPath(c,sx+5*u,sy-H*0.035+4*u,W*0.075-10*u,H*0.035-8*u,4*u);c.fill();
      c.fillStyle='rgba(244,241,234,0.05)';c.fillRect(sx+W*0.03,sy,W*0.014,floorY-sy);
    }
    const fx=W*0.16+8*W*0.082+W*0.04,fy=floorY-8*H*0.055;
    c.strokeStyle='#f4f1ea';c.lineWidth=3*u;c.beginPath();c.moveTo(fx,fy);c.lineTo(fx,fy-H*0.16);c.stroke();
    c.fillStyle=accent;c.beginPath();c.moveTo(fx,fy-H*0.16);c.lineTo(fx+W*0.055,fy-H*0.13);c.lineTo(fx,fy-H*0.1);c.closePath();c.fill();
    if(!thumb){c.fillStyle='#fff';c.font="700 "+(13*u)+"px 'Space Grotesk',sans-serif";c.textAlign='left';c.fillText('1K',fx+6*u,fy-H*0.118)}
  }
  /* floor */
  c.strokeStyle=act===6?'rgba(255,220,170,0.5)':'rgba(244,241,234,0.35)';c.lineWidth=3*u;
  c.beginPath();c.moveTo(0,floorY);c.lineTo(W,floorY);c.stroke();
  c.fillStyle='rgba(0,0,0,0.35)';c.fillRect(0,floorY,W,H-floorY);
  /* crowd (acts 4-5) */
  const crowdN=act===4?Math.round(_viralLerp(6,26,_viralClamp01((t-90)/22))):(act===5&&t>=144?14:0);
  if(crowdN>0){
    const chase=act===5;
    for(let i=0;i<crowdN;i++){
      const row=i%3,spread=chase?0.52:0.96;
      const baseX=W*(chase?0.04:0.03)+(i/Math.max(1,crowdN-1))*W*spread;
      if(!chase&&Math.abs(baseX-W*0.5)<W*0.09&&row===0)continue;
      const bob=Math.abs(Math.sin(step*0.9+i*1.7))*12*u;
      const ch=(86+row*26)*u;
      const gy=floorY+row*16*u-bob;
      const wave=Math.sin(step*1.1+i*2.3);
      _viralDrawStick(c,anim,baseX,gy,ch,{
        lean:chase?0.32:wave*0.08,
        armL:chase?-0.9+wave*0.7:2.6+wave*0.5,
        armR:chase?0.9-wave*0.7:2.9-wave*0.5,
        elbowL:0.4,elbowR:-0.4,
        legL:chase?wave*0.85:0.22,legR:chase?-wave*0.85:-0.22,
        kneeL:chase?-0.7:0.1,kneeR:chase?-0.3:0.1,
        crouch:0,mood:1
      },row===0?'rgba(190,188,200,0.85)':'rgba(130,128,145,0.7)',Math.max(1.6,ch*0.05));
    }
  }
  /* hero pose / position by beat */
  const heroH=H*0.46;
  let hx=W*0.5,hy=floorY;
  const ph=step;
  const bounce=Math.abs(Math.sin(ph*0.85));
  let pose={lean:0.06,armL:0.18,armR:-0.18,elbowL:0.25,elbowR:-0.25,legL:0.14,legR:-0.14,kneeL:0.06,kneeR:0.06,crouch:0,mood:0};
  let phoneInHand=null,phoneFloor=null,buried=0,inBed=false;
  if(t<8){
    pose={...pose,lean:0.34,crouch:0.55,armL:0.55,armR:0.4,elbowL:0.2,elbowR:0.2,legL:0.85,legR:0.55,kneeL:-1.15,kneeR:-1.0,mood:-1};
    hy=floorY+6*u;
    phoneFloor={x:W*0.62,y:floorY-8*u,glow:0.35+0.2*Math.sin(ph*0.6)};
  }else if(t<14){
    const p=_viralClamp01((t-8)/6),bend=Math.sin(p*Math.PI);
    pose={...pose,lean:0.15+bend*0.85,crouch:bend*0.4,armR:0.3+bend*0.75,armL:-0.2,elbowR:0.1,legL:0.2,legR:-0.25,mood:p>0.7?0.4:-0.4};
    hx=_viralLerp(W*0.5,W*0.56,p);
    if(p<0.55)phoneFloor={x:W*0.62,y:floorY-8*u,glow:0.7};else phoneInHand='R';
  }else if(t<22){
    const sway=Math.sin(ph*0.55)*0.1;
    pose={...pose,lean:sway,armR:2.35,elbowR:-0.55,armL:2.7+Math.sin(ph*0.9)*0.45,elbowL:-0.3,legL:0.3,legR:-0.3,kneeL:0.15,kneeR:0.15,mood:1};
    hy=floorY-bounce*7*u;phoneInHand='R';
    const vw=W*0.52,vh=H*0.62,vx=W/2-vw/2,vy=H*0.14,cl=34*u;
    c.strokeStyle='rgba(244,241,234,0.75)';c.lineWidth=4*u;c.lineCap='round';
    const corner=(x,y,dx,dy)=>{c.beginPath();c.moveTo(x+dx*cl,y);c.lineTo(x,y);c.lineTo(x,y+dy*cl);c.stroke()};
    corner(vx,vy,1,1);corner(vx+vw,vy,-1,1);corner(vx,vy+vh,1,-1);corner(vx+vw,vy+vh,-1,-1);
    if(Math.floor(ph/5)%2===0){c.fillStyle=accent;c.beginPath();c.arc(vx+26*u,vy+26*u,9*u,0,Math.PI*2);c.fill()}
    if(!thumb){c.fillStyle='#f4f1ea';c.font="700 "+(17*u)+"px 'Space Mono',monospace";c.textAlign='left';c.fillText('REC',vx+44*u,vy+32*u)}
  }else if(t<30){
    const tap=Math.sin(ph*1.6)>0?0.32:0.05;
    pose={...pose,lean:0.22,armR:0.95,elbowR:-1.5,armL:-0.15,elbowL:-0.4,legL:0.16,legR:-tap,kneeR:tap*0.8,mood:-0.7};
    phoneInHand='R';
    for(let i=0;i<3;i++){
      c.fillStyle='rgba(244,241,234,'+(Math.floor(ph/4)%3===i?0.95:0.25)+')';
      c.beginPath();c.arc(W*0.56+i*20*u,H*0.3,6*u,0,Math.PI*2);c.fill();
    }
  }else if(t<38){
    const leanIn=_viralClamp01((t-30)/4);
    pose={...pose,lean:0.3*leanIn,armR:1.05,elbowR:-1.45,armL:0.75,elbowL:-1.3,crouch:0.08,mood:t>34?1:0.2};
    hy=floorY-(t>35?bounce*16*u:0);phoneInHand='R';
    const pops=[[31,'1 view'],[34.5,'10 views'],[37,'37 views']];
    for(const [pt,label] of pops){
      if(t>=pt&&t<pt+3.2){
        const p=_viralClamp01((t-pt)/0.4),bx=W*0.63,by=H*0.34-(t-pt)*14*u;
        c.save();c.translate(bx,by);c.scale(p,p);
        c.fillStyle='#f4f1ea';_viralRRPath(c,-62*u,-24*u,124*u,48*u,24*u);c.fill();
        c.fillStyle='#111';c.font="700 "+(21*u)+"px 'Space Grotesk',sans-serif";c.textAlign='center';
        if(!thumb)c.fillText(label,0,7*u);
        c.restore();
      }
    }
  }else if(t<50){
    const d=Math.sin(ph*1.05);
    pose={lean:d*0.22,armL:2.8+d*0.7,armR:2.8-d*0.7,elbowL:-0.5,elbowR:0.5,legL:0.55+d*0.4,legR:-0.55+d*0.4,kneeL:-0.5,kneeR:-0.5,crouch:0,mood:1};
    hy=floorY-Math.abs(Math.sin(ph*1.05))*H*0.09;phoneInHand='R';
    const hp=_viralClamp01((t-38.5)/1.2);
    if(hp>0)_viralHeart(c,W*0.66,H*0.3-Math.sin(ph*0.7)*10*u,(20+Math.sin(ph*1.4)*4)*u*hp,accent);
    for(let i=0;i<5;i++){const a=ph*0.25+i*1.26;_viralHeart(c,W*0.5+Math.cos(a)*W*0.17,H*0.42+Math.sin(a)*H*0.17,10*u,accent,0.75)}
  }else if(t<60){
    const beatLen=t<55?10:5,beat=Math.floor(ph/beatLen)%4;
    const poses=[
      {lean:0.1,armL:2.9,armR:2.3,elbowL:-0.4,elbowR:-0.6,legL:0.5,legR:-0.2,kneeL:-0.6,kneeR:0.1,crouch:0.1,mood:1},
      {lean:-0.25,armL:0.6,armR:2.6,elbowL:-1.6,elbowR:-0.3,legL:-0.4,legR:0.45,kneeL:0.2,kneeR:-0.8,crouch:0.25,mood:1},
      {lean:0.3,armL:3.0,armR:3.0,elbowL:0.3,elbowR:-0.3,legL:0.7,legR:-0.7,kneeL:-0.3,kneeR:-0.3,crouch:0,mood:1},
      {lean:0,armL:-0.7,armR:2.4,elbowL:-0.9,elbowR:-0.5,legL:0.25,legR:-0.55,kneeL:0.1,kneeR:-1.0,crouch:0.35,mood:1}
    ];
    pose=poses[beat];hy=floorY-bounce*12*u;phoneInHand='R';
    for(let i=0;i<4;i++){const p=((t*0.55+i*0.27)%1);_viralDrawPhone(c,anim,_viralLerp(W*0.55,W*0.92,p),_viralLerp(H*0.38,H*0.14,p)-Math.sin(p*Math.PI)*30*u,20*u,p*2.4,0.5)}
  }else if(t<90){
    const p=_viralClamp01((t-60)/28),stairX=_viralLerp(W*0.2,W*0.83,p),stairY=_viralLerp(floorY,floorY-8*H*0.055,p);
    hx=stairX;hy=stairY-H*0.035-Math.abs(Math.sin(ph*0.95))*8*u;
    const run=Math.sin(ph*0.95),celebrate=t>86;
    pose=celebrate?{lean:-0.08,armL:3.0,armR:2.9,elbowL:-0.3,elbowR:0.3,legL:0.35,legR:-0.35,kneeL:-0.2,kneeR:-0.2,crouch:0,mood:1}
      :{lean:0.38,armL:-run*0.95,armR:run*0.95+0.7,elbowL:-0.9,elbowR:-0.9,legL:run*0.85,legR:-run*0.85,kneeL:-0.75,kneeR:-0.35,crouch:0.12,mood:0.8};
    phoneInHand='R';
    if(celebrate)for(let i=0;i<7;i++){const a=ph*0.3+i*0.9;_viralHeart(c,hx+Math.cos(a)*90*u,hy-heroH*0.75+Math.sin(a)*60*u,11*u,accent,0.9)}
  }else if(t<120){
    const d=Math.sin(ph*1.25);
    pose={lean:d*0.14,armL:2.95+d*0.35,armR:2.95-d*0.35,elbowL:-0.35,elbowR:0.35,legL:0.42,legR:-0.42,kneeL:-0.45,kneeR:-0.45,crouch:0,mood:1};
    hy=floorY-H*0.05-Math.abs(Math.sin(ph*1.25))*H*0.045;phoneInHand='R';
    c.strokeStyle='rgba(255,176,58,0.5)';c.lineWidth=3*u;c.lineCap='round';
    for(let i=0;i<12;i++){
      const a=(i/12)*Math.PI*2+ph*0.04,r0=H*0.3,r1=H*(0.36+0.03*Math.sin(ph+i));
      c.beginPath();c.moveTo(W*0.5+Math.cos(a)*r0,H*0.46+Math.sin(a)*r0);c.lineTo(W*0.5+Math.cos(a)*r1,H*0.46+Math.sin(a)*r1);c.stroke();
    }
  }else if(t<130){
    buried=_viralClamp01((t-120)/8);
    const wiggle=Math.sin(ph*1.8)*0.12*buried;
    pose={lean:wiggle,armL:2.7+wiggle*2,armR:2.9-wiggle*2,elbowL:-0.6,elbowR:0.6,legL:0.3,legR:-0.3,kneeL:0.1,kneeR:0.1,crouch:buried*0.3,mood:-0.6};
    phoneInHand='R';
  }else if(t<144){
    inBed=true;hx=W*0.46;
    pose={lean:0.12,armR:1.0,elbowR:-1.5,armL:0.3,elbowL:-0.5,legL:0.1,legR:-0.1,kneeL:0.05,kneeR:0.05,crouch:0.15,mood:-0.8};
    phoneInHand='R';
  }else if(t<150){
    const run=Math.sin(ph*1.5);hx=W*0.72;
    pose={lean:0.42,armL:-run*1.1,armR:run*1.1,elbowL:-1.0,elbowR:-1.0,legL:run*1.0,legR:-run*1.0,kneeL:-0.9,kneeR:-0.4,crouch:0.08,mood:-0.9};
    hy=floorY-Math.abs(Math.cos(ph*1.5))*14*u;phoneInHand='R';
    c.strokeStyle='#9fd8ff';c.lineWidth=3*u;c.lineCap='round';
    for(let i=0;i<3;i++){const sx=hx-30*u-i*22*u,sy=hy-heroH*0.92+(i%2)*16*u;c.beginPath();c.moveTo(sx,sy);c.lineTo(sx-14*u,sy-6*u);c.stroke()}
  }else if(t<156){
    const p=_viralClamp01((t-150)/6),bend=Math.sin(_viralClamp01(p*1.15)*Math.PI);
    pose={lean:bend*0.8,armR:0.3+bend*0.7,armL:-0.15,elbowR:0.1,elbowL:0.2,legL:0.16,legR:-0.16,kneeL:0.05,kneeR:0.05,crouch:bend*0.35,mood:0};
    hx=W*0.42;
    if(p<0.45)phoneInHand='R';else phoneFloor={x:W*0.5,y:floorY-8*u,glow:Math.max(0,0.5-p)};
  }else if(t<168){
    const p=_viralClamp01((t-156)/12),walk=Math.sin(ph*0.62);
    hx=_viralLerp(W*0.42,W*0.68,p);
    pose={lean:0.1,armL:walk*0.55,armR:-walk*0.55,elbowL:-0.35,elbowR:-0.35,legL:walk*0.6,legR:-walk*0.6,kneeL:-0.45,kneeR:-0.2,crouch:0,mood:0.55};
    hy=floorY-Math.abs(Math.cos(ph*0.62))*6*u;
    phoneFloor={x:W*0.5,y:floorY-8*u,glow:0};
    if(p>0.25)phoneFloor=null;
  }else if(t<176){
    const p=_viralClamp01((t-168)/8);hx=W*0.68;
    const raise=_viralClamp01((p-0.25)/0.45);
    pose={lean:0.06,armR:_viralLerp(0.15,1.0,raise),elbowR:_viralLerp(0.15,-1.35,raise),armL:-0.18,elbowL:0.2,legL:0.15,legR:-0.15,kneeL:0.05,kneeR:0.05,crouch:0,mood:1};
    if(raise>0.15)phoneInHand='R';else phoneFloor={x:W*0.73,y:floorY-8*u,glow:0.15};
    _viralHeart(c,hx+70*u,H*0.36+Math.sin(ph*0.5)*6*u,13*u,accent,0.9*raise);
  }else{
    hx=W*0.5;
    pose={lean:0.04,armR:1.0,elbowR:-1.35,armL:2.75,elbowL:-0.35,legL:0.2,legR:-0.2,kneeL:0.05,kneeR:0.05,crouch:0,mood:1};
    phoneInHand='R';
  }
  /* bed */
  if(inBed){
    const bx=W*0.3,bw=W*0.4,by=floorY-H*0.13;
    c.fillStyle='#17171c';c.strokeStyle='rgba(244,241,234,0.4)';c.lineWidth=2.5*u;
    _viralRRPath(c,bx,by,bw,H*0.13,10*u);c.fill();c.stroke();
    c.fillRect(bx-8*u,by-H*0.2,14*u,H*0.33);c.strokeRect(bx-8*u,by-H*0.2,14*u,H*0.33);
    c.fillStyle='#23232e';_viralRRPath(c,bx+bw*0.34,by-6*u,bw*0.66,H*0.1,12*u);c.fill();c.stroke();
    c.fillStyle='#2c2c36';_viralRRPath(c,bx+16*u,by-16*u,bw*0.24,30*u,12*u);c.fill();
    hy=by+4*u;hx=bx+bw*0.3;
    if(!thumb){
      c.fillStyle='rgba(244,241,234,0.55)';c.font="700 "+(20*u)+"px 'Space Grotesk',sans-serif";c.textAlign='left';
      const zp=(ph%30)/30;c.globalAlpha=1-zp;c.fillText('z',hx-70*u,hy-heroH*0.85-zp*40*u);c.globalAlpha=1;
    }
  }
  /* hero shadow */
  c.fillStyle='rgba(0,0,0,0.45)';
  c.beginPath();c.ellipse(hx,floorY+10*u,heroH*0.24,10*u,0,0,Math.PI*2);c.fill();
  const hero=_viralDrawStick(c,anim,hx,hy,heroH,pose,anim.heroColor);
  /* phone */
  if(phoneFloor){
    _viralDrawPhone(c,anim,phoneFloor.x,phoneFloor.y,26*u,Math.PI/2.25,phoneFloor.glow);
    if(phoneFloor.glow>0.25&&Math.floor(ph/6)%2===0){
      c.strokeStyle='rgba('+anim.accentRGB[0]+','+anim.accentRGB[1]+','+anim.accentRGB[2]+',0.8)';c.lineWidth=2.5*u;
      for(let i=1;i<=2;i++){c.beginPath();c.arc(phoneFloor.x,phoneFloor.y-14*u,i*15*u,Math.PI*1.15,Math.PI*1.85);c.stroke()}
    }
  }
  if(phoneInHand){
    const hand=phoneInHand==='R'?hero.handR:hero.handL;
    const nightGlow=inBed?0.95:act>=4?0.8:0.55;
    _viralDrawPhone(c,anim,hand.x,hand.y-16*u,30*u,pose.lean*0.4,nightGlow);
    if(inBed){
      const g=c.createRadialGradient(hand.x,hand.y-20*u,0,hand.x,hand.y-20*u,150*u);
      g.addColorStop(0,'rgba(255,220,225,0.35)');g.addColorStop(1,'rgba(255,220,225,0)');
      c.fillStyle=g;c.fillRect(hand.x-160*u,hand.y-180*u,320*u,320*u);
    }
  }
  /* notification pile */
  if(buried>0){
    const pileH=buried*heroH*0.72,n=thumb?14:30;
    for(let i=0;i<n;i++){
      const px=hx+(_viralRnd(i*7+1)-0.5)*W*0.34,py=floorY-_viralRnd(i*7+2)*pileH;
      const pw=(64+_viralRnd(i*7+3)*56)*u,phh=30*u;
      c.save();c.translate(px,py);c.rotate((_viralRnd(i*7+4)-0.5)*0.5);
      c.fillStyle=i%4===0?accent:'#ece9e0';
      _viralRRPath(c,-pw/2,-phh/2,pw,phh,9*u);c.fill();
      c.fillStyle=i%4===0?'#fff':'#c9c5ba';
      c.beginPath();c.arc(-pw/2+16*u,0,7*u,0,Math.PI*2);c.fill();
      c.fillRect(-pw/2+30*u,-4*u,pw-44*u,8*u);
      c.restore();
    }
  }
  /* flying comments */
  if(act===3||act===4){
    const n=thumb?4:act===4?9:7,CM=anim.comments;
    for(let i=0;i<n;i++){
      const speed=0.055+_viralRnd(i*13)*0.05,p=((t*speed+_viralRnd(i*13+1))%1.25)-0.12;
      const cxp=_viralLerp(W*1.05,-W*0.12,p),cyp=H*(0.16+_viralRnd(i*13+2)*0.5)+Math.sin(ph*0.6+i*2)*6*u;
      const label=CM[i%CM.length];
      c.font="700 "+(18*u)+"px 'Space Grotesk',sans-serif";
      const tw=thumb?74*u:c.measureText(label).width+34*u;
      c.fillStyle=i%3===0?'rgba('+anim.accentRGB[0]+','+anim.accentRGB[1]+','+anim.accentRGB[2]+',0.92)':'rgba(244,241,234,0.92)';
      _viralRRPath(c,cxp-tw/2,cyp-19*u,tw,38*u,19*u);c.fill();
      if(!thumb){c.fillStyle=i%3===0?'#fff':'#141416';c.textAlign='center';c.fillText(label,cxp,cyp+6*u)}
    }
  }
  /* hearts / notifications rain */
  if(act===4||(act===5&&t<144)){
    const n=thumb?16:act===4?46:34;
    for(let i=0;i<n;i++){
      const fallSpeed=0.05+_viralRnd(i*17+1)*0.09,p=(t*fallSpeed+_viralRnd(i*17+2))%1;
      const px=_viralRnd(i*17+3)*W+Math.sin(ph*0.5+i)*12*u,py=p*(H*0.92);
      if(i%3===2){
        c.fillStyle='rgba(244,241,234,0.92)';_viralRRPath(c,px-26*u,py-13*u,52*u,26*u,8*u);c.fill();
        c.fillStyle=accent;c.beginPath();c.arc(px-13*u,py,6*u,0,Math.PI*2);c.fill();
        c.fillStyle='#b9b5aa';c.fillRect(px-2*u,py-3.5*u,20*u,7*u);
      }else{
        _viralHeart(c,px,py,(8+_viralRnd(i*17+4)*10)*u,i%5===0?gold:accent,0.9);
      }
    }
  }
  /* gentle ending hearts */
  if(t>=170){
    for(let i=0;i<(thumb?4:10);i++){
      const p=((t-170)*0.07+_viralRnd(i*19))%1;
      _viralHeart(c,W*(0.2+_viralRnd(i*19+1)*0.6),_viralLerp(H*0.75,H*0.18,p),10*u,accent,0.75*(1-p*0.5));
    }
  }
  /* flash frames */
  if(act===4&&anim.flashTimes.some(f=>t>=f&&t<f+0.2)){
    c.fillStyle='rgba(255,255,255,0.55)';c.fillRect(-20*u,-20*u,W+40*u,H+40*u);
  }
  /* follower counter pill (in-canvas) */
  const fol=_viralFollowersAt(anim,t),frozen=t>=172;
  c.font="700 "+(25*u)+"px 'Space Mono',monospace";
  const label=_viralFmt(fol),sub=frozen?'followers · frozen':'followers';
  c.font="500 "+(14*u)+"px 'Space Grotesk',sans-serif";
  const wSub=thumb?70*u:c.measureText(sub).width;
  c.font="700 "+(25*u)+"px 'Space Mono',monospace";
  const wNum=thumb?60*u:c.measureText(label).width;
  const pillW=Math.max(wNum,wSub)+58*u,pillX=W-pillW-22*u,pillY=20*u,pillH=62*u;
  const pop=act===4?1+Math.abs(Math.sin(ph*1.25))*0.04:1;
  c.save();
  c.translate(pillX+pillW/2,pillY+pillH/2);c.scale(pop,pop);c.translate(-pillW/2,-pillH/2);
  c.fillStyle='rgba(10,10,12,0.72)';
  c.strokeStyle=fol===0?'rgba(244,241,234,0.3)':('rgba('+(anim.accentRGB||[255,59,92]).join(',')+',0.85)');
  c.lineWidth=2*u;
  _viralRRPath(c,0,0,pillW,pillH,16*u);c.fill();c.stroke();
  _viralHeart(c,26*u,pillH/2,13*u,fol===0?'#6d6a63':accent);
  if(!thumb){
    c.textAlign='left';c.fillStyle='#f4f1ea';c.font="700 "+(25*u)+"px 'Space Mono',monospace";c.fillText(label,48*u,30*u);
    c.fillStyle='rgba(244,241,234,0.65)';c.font="500 "+(14*u)+"px 'Space Grotesk',sans-serif";c.fillText(sub,48*u,51*u);
  }
  c.restore();
  /* act title card */
  const actStart=actObj.start;
  if(t-actStart<2.2&&!thumb){
    const p=_viralClamp01((t-actStart)/0.4)*_viralClamp01((2.2-(t-actStart))/0.5);
    c.save();c.globalAlpha=p;c.textAlign='left';
    c.fillStyle=accent;c.font="700 "+(17*u)+"px 'Space Mono',monospace";
    c.fillText('ACT '+act+' · '+_viralFmtTime(actStart),30*u,52*u);
    c.fillStyle='#f4f1ea';c.font=(54*u)+"px 'Bebas Neue',Impact,sans-serif";
    c.fillText(actObj.name,28*u,104*u);
    c.restore();
  }
  /* final title */
  if(t>=176){
    const p=_viralClamp01((t-176)/1.2);
    c.save();c.globalAlpha=p;c.textAlign='center';
    c.fillStyle='rgba(10,8,12,0.35)';c.fillRect(0,H*0.1,W,H*0.24);
    c.fillStyle='#fff7ea';c.font=(92*u)+"px 'Bebas Neue',Impact,sans-serif";
    if(!thumb)c.fillText('THE VIRAL PERSON',W/2,H*0.26);
    c.fillStyle=gold;c.font="700 "+(18*u)+"px 'Space Mono',monospace";
    if(!thumb)c.fillText(_viralFmt(fol)+' FOLLOWERS · AND A SUNRISE',W/2,H*0.315);
    c.restore();
  }
  /* caption bar */
  if(!thumb){
    const cap=_viralCaptionAt(anim,t);
    c.fillStyle='rgba(5,5,6,0.66)';c.fillRect(0,H-56*u,W,56*u);
    c.fillStyle='#f4f1ea';c.font="500 "+(23*u)+"px 'Space Grotesk',sans-serif";c.textAlign='center';
    c.fillText(cap,W/2,H-20*u);
  }
  /* vignette */
  const vg=c.createRadialGradient(W/2,H/2,H*0.42,W/2,H/2,H*0.95);
  vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,0.5)');
  c.fillStyle=vg;c.fillRect(-20*u,-20*u,W+40*u,H+40*u);
  c.restore();
}
function _viralDrawScene(target,anim,tf,opts){
  const f=(typeof tf==='number'&&isFinite(tf))?tf:0;
  const step=Math.max(0,Math.min(anim.total-1,Math.floor(f+1e-6)));
  let t=step/anim.fps;
  if(step>=anim.total-1)t=Math.max(0,anim.total/anim.fps-0.01);
  const tw=(target&&target.canvas&&target.canvas.width)||anim.W;const th=(target&&target.canvas&&target.canvas.height)||anim.H;
  if(tw===anim.W&&th===anim.H){_viralSceneDraw(target,anim.W,anim.H,t,anim,!!(opts&&opts.thumb));return}
  target.save();target.scale(tw/anim.W,th/anim.H);_viralSceneDraw(target,anim.W,anim.H,t,anim,!!(opts&&opts.thumb));target.restore();
}
/* ---------------- audio cue synthesis (playback + offline export) ---------------- */
function _viralNoiseBuf(ac,dur){
  const n=Math.max(1,Math.floor(ac.sampleRate*dur)),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
  return b;
}
function _viralSynth(ac,at,cue,dest){
  if(!ac)return;
  const out=dest||ac.destination;
  try{
    if(cue.type==='chime'){
      const f=+cue.freq_hz||880;
      for(const [mult,vol,dec] of [[1,0.22,0.75],[2,0.07,0.45]]){
        const o=ac.createOscillator(),g=ac.createGain();
        o.type='sine';o.frequency.setValueAtTime(f*mult,at);
        g.gain.setValueAtTime(0.0001,at);
        g.gain.exponentialRampToValueAtTime(vol,at+0.01);
        g.gain.exponentialRampToValueAtTime(0.0001,at+dec);
        o.connect(g);g.connect(out);o.start(at);o.stop(at+dec+0.02);
      }
    }else if(cue.type==='shutter'){
      const src=ac.createBufferSource();src.buffer=_viralNoiseBuf(ac,0.06);
      const flt=ac.createBiquadFilter();flt.type='bandpass';flt.frequency.value=1900;flt.Q.value=0.9;
      const g=ac.createGain();g.gain.setValueAtTime(0.18,at);g.gain.exponentialRampToValueAtTime(0.0001,at+0.055);
      src.connect(flt);flt.connect(g);g.connect(out);src.start(at);src.stop(at+0.07);
    }else{ // pop
      const o=ac.createOscillator(),g=ac.createGain();
      o.type='triangle';o.frequency.setValueAtTime(260,at);o.frequency.exponentialRampToValueAtTime(70,at+0.09);
      g.gain.setValueAtTime(0.26,at);g.gain.exponentialRampToValueAtTime(0.0001,at+0.12);
      o.connect(g);g.connect(out);o.start(at);o.stop(at+0.14);
    }
  }catch(e){}
}
function _viralCueTick(anim,prevT,curT){
  if(!anim||!anim.audioCues||!anim.audioCues.length)return;
  if(typeof ACX==='undefined'||!ACX)return;
  const a=Math.max(0,prevT),b=Math.max(0,curT);
  if(!(b>a))return;
  const dest=(typeof G3!=='undefined'&&G3)?G3:ACX.destination;
  for(const cue of anim.audioCues){
    if(cue.time>a+1e-6&&cue.time<=b+1e-6){try{_viralSynth(ACX,ACX.currentTime+0.005,cue,dest)}catch(e){}}
  }
}
function _viralScheduleCues(off,anim,offsetTime,fromSec,toSec,dest){
  if(!anim||!anim.audioCues||!anim.audioCues.length)return;
  const out=dest||off.destination;
  for(const cue of anim.audioCues){
    if(cue.time<fromSec-1e-6||cue.time>toSec+1e-6)continue;
    const at=offsetTime+cue.time;
    if(at<0)continue;
    _viralSynth(off,at,cue,out);
  }
}
/* ---------------- print-speed strip, speed + act controls ---------------- */
window.__viralPlaySpeed=window.__viralPlaySpeed||1;
function _viralDockBuild(anim){
  if(typeof document==='undefined')return;
  try{
    if(!document.getElementById('viralFonts')){
      const l=document.createElement('link');l.id='viralFonts';l.rel='stylesheet';
      l.href='https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Space+Grotesk:wght@400;500;700&family=Space+Mono:wght@400;700&display=swap';
      document.head.appendChild(l);
    }
  }catch(e){}
  let dcss=document.getElementById('viralDockCss');
  if(!dcss){
    dcss=document.createElement('style');dcss.id='viralDockCss';
    dcss.textContent='#app.viral-dock-on{grid-template-rows:44px 40px minmax(0,1fr) 236px 176px}'+
      '#viralDock{grid-column:1/-1;grid-row:5;border-top:1px solid var(--ln,#2a3340);background:#0a0a0c;padding:6px 12px 8px;color:#f4f1ea;font-size:12px;min-width:0;max-height:176px;overflow:auto;box-sizing:border-box}'+
      '@media(max-width:900px){#app.viral-dock-on{grid-template-rows:auto auto auto minmax(42dvh,auto) 220px 200px auto;grid-template-areas:"top" "opts" "tools" "stage" "tl" "dock" "side"}#app.viral-dock-on #viralDock{grid-area:dock;grid-row:auto;max-height:none}}'+
      '#viralDock #viralStrip::-webkit-scrollbar{height:8px}#viralDock #viralStrip::-webkit-scrollbar-thumb{background:#2a3340;border-radius:8px}'+
      '#viralDock button:hover{filter:brightness(1.25)}';
    document.head.appendChild(dcss);
  }
  let dock=document.getElementById('viralDock');
  if(!dock){
    dock=document.createElement('div');dock.id='viralDock';
    const tlw=document.getElementById('tlw');
    if(tlw&&tlw.parentNode)tlw.parentNode.insertBefore(dock,tlw.nextSibling);
    else document.body.appendChild(dock);
  }
  const animId=String(anim.id||'');
  if(dock.dataset.animId===animId&&dock.firstChild){
    const app=document.getElementById('app');if(app)app.classList.add('viral-dock-on');
    dock.style.display='';
    if(typeof dock.__applySpeed==='function'){try{dock.__applySpeed(window.__viralPlaySpeed||1)}catch(e){}}
    return;
  }
  dock.dataset.animId=animId;
  const app=document.getElementById('app');if(app)app.classList.add('viral-dock-on');
  dock.style.display='';
  const tok=(window.__viralDockTok=(window.__viralDockTok||0)+1);
  const total=anim.total,fps=anim.fps,dur=total/fps;
  const durTxt=Math.floor(dur/60)+':'+(dur-Math.floor(dur/60)*60).toFixed(1).padStart(4,'0');
  const bAct='border:1px solid #2a3340;background:#101012;color:#c9c5ba;border-radius:8px;padding:3px 7px;cursor:pointer;font-weight:700;font-size:11px;line-height:1.5;white-space:nowrap';
  const bSpd='border:1px solid #2a3340;background:#101012;color:#c9c5ba;border-radius:999px;padding:3px 9px;cursor:pointer;font-weight:700';
  const acts=anim.acts.map(a=>'<button type="button" data-vact="'+a.start+'" style="'+bAct+'">Act '+a.n+' <span style="opacity:.7;font-weight:400">'+_viralFmtTime(a.start).replace('.0','')+'</span></button>').join('');
  const spd=anim.speeds.map(s=>'<button type="button" data-vsp="'+s+'" style="'+bSpd+'">'+s+'×</button>').join('');
  dock.innerHTML='<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px">'+
    '<strong style="font-family:\'Bebas Neue\',Impact,sans-serif;letter-spacing:.04em;font-size:18px">THE VIRAL PERSON</strong>'+
    '<span id="viralActLabel" style="color:'+anim.accent+';font-weight:700"></span>'+
    '<span style="margin-left:auto;color:#9a978f">Speed</span>'+spd+
    '<span id="viralSpeedLabel" style="font-family:\'Space Mono\',monospace;font-size:10px;color:#9a978f"></span>'+
    '<button type="button" data-vrestart="1" title="Jump to the first frame" style="'+bAct+'">⟲ Restart</button>'+
    '<span style="color:#9a978f">Acts</span>'+acts+
    '</div>'+
    '<div style="display:flex;gap:10px;align-items:baseline;margin-bottom:4px;flex-wrap:wrap"><strong style="font-family:\'Bebas Neue\',Impact,sans-serif;letter-spacing:.04em;font-size:15px">PRINT SPEED — ONE FRAME EVERY SECOND</strong><span id="viralReadout" style="font-family:\'Space Mono\',monospace;font-size:10px;color:#9a978f"></span><span style="margin-left:auto;color:#9a978f;font-size:11px">0s → '+Math.round(dur)+'s · tap a frame to jump there</span></div>'+
    '<div id="viralStrip" style="display:flex;gap:8px;overflow-x:auto;padding:2px 0"></div>';
  const strip=dock.querySelector('#viralStrip');
  const secs=[];for(let s=0;s<=Math.floor((total-1)/fps)+(total>fps?1:0);s++)secs.push(s);
  strip.innerHTML=secs.map(s=>'<button type="button" data-vsec="'+s+'" style="flex:0 0 auto;width:104px;text-align:left;border:2px solid #26262b;border-radius:8px;background:#101012;overflow:hidden;cursor:pointer;padding:0">'+
    '<canvas width="192" height="108" style="display:block;width:100%;aspect-ratio:16/9"></canvas>'+
    '<span style="display:flex;justify-content:space-between;padding:2px 6px;font-family:\'Space Mono\',monospace;font-size:10px">'+
    '<b data-vsecn="'+s+'">'+s+'s</b><span style="color:#9a978f" data-vfol="'+s+'">♥ '+_viralFmtCompact(_viralFollowersAt(anim,Math.min(s,dur)))+'</span></span></button>').join('');
  // mouse wheel scrolls the strip horizontally
  strip.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();strip.scrollLeft+=e.deltaY}},{passive:false});
  // lazy chunked thumbnails (print-speed simplified mode)
  let i=0,drawing=false;
  const paintThumb=(s,b)=>{const cv=b.querySelector('canvas'),cx=cv.getContext('2d');_viralSceneDraw(cx,cv.width,cv.height,Math.min(s,dur-0.01),anim,true)};
  const drawChunk=()=>{
    if(tok!==window.__viralDockTok){drawing=false;return}
    const end=Math.min(secs.length,i+6);
    for(;i<end;i++){
      const s=secs[i],b=strip.querySelector('[data-vsec="'+s+'"]');
      if(b)paintThumb(s,b);
    }
    if(i<secs.length)setTimeout(drawChunk,16);else drawing=false;
  };
  const drawAll=()=>{i=0;if(!drawing){drawing=true;setTimeout(drawChunk,0)}};
  setTimeout(()=>{drawing=true;drawChunk()},30);
  // redraw thumbnails once the display fonts finish loading (or fail to load)
  try{if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(tok===window.__viralDockTok)drawAll()})}catch(e){}
  const setSpeed=(v)=>{
    if(typeof window.__setViralSpeed==='function')window.__setViralSpeed(v);else window.__viralPlaySpeed=v;
    dock.querySelectorAll('[data-vsp]').forEach(b=>{const on=+b.dataset.vsp===v;b.style.background=on?'#fff':'#101012';b.style.color=on?'#000':'#c9c5ba';b.style.borderColor=on?'#fff':'#2a3340';b.setAttribute('aria-pressed',on?'true':'false')});
    dock.dataset.speed=v;
    const sl=dock.querySelector('#viralSpeedLabel');
    if(sl)sl.textContent=v===1?'real speed: 0.1s / step':((0.1/v).toFixed(v<1?2:3)+'s / step');
  };
  setSpeed(1);
  dock.__applySpeed=setSpeed;
  dock.querySelectorAll('[data-vsp]').forEach(b=>{b.onclick=()=>setSpeed(+b.dataset.vsp)});
  const jump=idx=>{
    idx=Math.max(0,Math.min(total-1,Math.round(idx)));
    if(typeof window.__viralJumpTo==='function'){window.__viralJumpTo(idx);return}
    if(typeof playing!=='undefined'&&playing&&typeof stop==='function')stop();
    if(typeof cur!=='undefined'){cur.f=idx;if(typeof sync==='function')sync()}
  };
  const restartBtn=dock.querySelector('[data-vrestart]');if(restartBtn)restartBtn.onclick=()=>jump(0);
  dock.querySelectorAll('[data-vact]').forEach(b=>{b.onclick=()=>jump((+b.dataset.vact)*fps)});
  strip.querySelectorAll('[data-vsec]').forEach(b=>{b.onclick=()=>jump((+b.dataset.vsec)*fps)});
  // rAF monitor: active thumb/act highlight, auto-scroll, readout (only touches the DOM when something changes)
  let lastSec=-1,lastAct=-1,lastMine=null,lastF=-1,lastFollow=-1;
  const setActBtns=n=>{dock.querySelectorAll('[data-vact]').forEach(b=>{const on=+b.dataset.vact===n;b.style.borderColor=on?anim.accent:'#2a3340';b.style.background=on?'#2a1219':'#101012';b.style.color=on?'#fff':'#c9c5ba';b.setAttribute('aria-pressed',on?'true':'false')})};
  const mon=()=>{
    if(tok!==window.__viralDockTok)return;
    const dd=document.getElementById('viralDock');if(!dd)return;
    const mine=!!(typeof SC!=='undefined'&&SC[si]&&SC[si]._sceneScript===anim);
    if(mine!==lastMine){
      lastMine=mine;dd.style.display=mine?'':'none';
      const ap=document.getElementById('app');if(ap)ap.classList.toggle('viral-dock-on',mine);
      if(!mine){lastSec=-1;lastAct=-1;lastF=-1;lastFollow=-1}
    }
    if(mine&&typeof cur!=='undefined'&&cur){
      const f=cur.f||0,sec=Math.floor(f/fps);
      const t=f/fps;const act=_viralActAt(anim,Math.min(t,dur-0.01));
      if(sec!==lastSec){
        const prev=lastSec;lastSec=sec;
        const pb=prev>=0?strip.querySelector('[data-vsec="'+prev+'"]'):null;
        if(pb){pb.style.borderColor='#26262b';pb.style.background='#101012'}
        const ab=strip.querySelector('[data-vsec="'+sec+'"]');
        if(ab){
          ab.style.borderColor=anim.accent;ab.style.background='#17171a';
          if(f!==lastF){
            const L=ab.offsetLeft-strip.clientWidth/2+ab.clientWidth/2;
            try{strip.scrollTo({left:Math.max(0,L),behavior:'smooth'})}catch(e){strip.scrollLeft=Math.max(0,L)}
          }
        }
      }
      if(act.n!==lastAct){
        lastAct=act.n;const lb=dock.querySelector('#viralActLabel');if(lb)lb.textContent='Act '+act.n+' — '+act.name;
        setActBtns(act.start);
      }
      const fol=_viralFollowersAt(anim,Math.min(t,dur));
      if(f!==lastF||fol!==lastFollow){
        lastF=f;lastFollow=fol;
        const ro=dock.querySelector('#viralReadout');
        if(ro)ro.textContent='Step '+f+' / '+total+' · '+_viralFmtTime(t)+' / '+durTxt+' · Sec '+Math.min(Math.floor(dur),sec)+' / '+Math.round(dur)+' · ♥ '+_viralFmt(fol);
      }
    }
    requestAnimationFrame(mon);
  };
  requestAnimationFrame(mon);
}
/* ---------------- import / unpack ---------------- */
function _sceneIsProcedural(){try{return !!(typeof SC!=='undefined'&&SC&&SC[si]&&(SC[si]._sceneScript||(SC[si].LM&&SC[si].LM.some(m=>m&&(m._sceneScript||m._specAnim)))))}catch(e){return false}}
window._sceneIsProcedural=_sceneIsProcedural;
window.__procBlock=function(){if(window._sceneIsProcedural&&window._sceneIsProcedural()){if(window.__procSceneWarn)window.__procSceneWarn();return true}return false};
window.__procSceneWarn=function(){if(typeof flash==='function')flash('This is a procedural scene preview (read-only). Scene/copy/save/export work; start a New project to draw frames.');return true};
async function unpackSceneScript(r){
  const anim=_viralPrepare(r);
  const cw=anim.W,ch=anim.H;
  setSize(cw,ch);
  const bg='#070708';
  const layers=[{n:'Scene Script',v:1,o:1,blend:'source-over',blur:0,chroma:0,glow:0,glowC:'#7df9ff',type:'raster',open:true,depth:1}];
  Object.defineProperty(layers[0],'_sceneScript',{value:anim,enumerable:false,writable:true,configurable:true});
  LM=layers;
  PROPS=[];PSEL=-1;if(typeof propUI==='function')propUI();
  frames=Array.from({length:anim.total},()=>({h:1,c:[],rig:{},v:{}}));
  const scene={n:String(r.project_id||r.animation_id||'Scene Script'),LM:layers,frames,bg,fps:anim.fps,d1:0,d2:0,d3:0,dSync:'event',mSync:'event',fSync:'event',dv:100,mv:40,fv:70,dm:false,mm:false,fm:false,afIn:0,afOut:0,dp:0,mpan:0,fp:0,amix:null,up:null,interp:'smooth',au:'',auD:'',au2:'',au2D:'',au3:'',au3D:'',cam:[],cameraTimeline:[],layerTimeline:{},caps:[],flashes:[],tk:{},fx:[],mouth:[null,null,null,null],ref:null};
  Object.defineProperty(scene,'_sceneScript',{value:anim,enumerable:false,writable:true,configurable:true});
  SC=[scene];si=0;CAM=[];REF=null;CAPS=[];MS=Array((typeof MN!=='undefined'&&MN.length)||8).fill(null);FX=[];TK={};FLASHES=[];window._flashes=FLASHES;
  window.__viralPlaySpeed=1;window.__viralPrevT=null;
  enter(0);
  if(window.__upgradeLoad)await window.__upgradeLoad({});
  if(window.dismissEmptyHint)window.dismissEmptyHint();
  _viralDockBuild(anim);
  if(typeof flash==='function')flash('Imported scene script: '+anim.total+' steps @ '+anim.fps+'fps ('+(anim.total/anim.fps)+'s, '+cw+'×'+ch+')');
}

async function unpackRigSpec(r){
  const cw=Math.max(1,Math.round(+((r.canvas&&r.canvas.width)||960)));
  const ch=Math.max(1,Math.round(+((r.canvas&&r.canvas.height)||540)));
  setSize(cw,ch);
  const bg=(r.canvas&&typeof r.canvas.background_hex==='string')?r.canvas.background_hex:'#ffffff';
  const art=drawRigSpecArt(r,cw,ch);
  const layers=[{n:'Stickman',v:1,o:1,blend:'source-over',blur:0,chroma:0,glow:0,glowC:'#7df9ff',type:'raster',open:true,depth:1}];
  LM=layers;
  PROPS=[];PSEL=-1;if(typeof propUI==='function')propUI();
  frames=[{h:1,c:[art],rig:{},v:{}}];
  SC=[{n:r.rig_id||'Rig Spec',LM:layers,frames,bg,fps:12,d1:0,d2:0,d3:0,dSync:'event',mSync:'event',fSync:'event',dv:100,mv:40,fv:70,dm:false,mm:false,fm:false,afIn:0,afOut:0,dp:0,mpan:0,fp:0,amix:null,up:null,interp:'smooth',au:'',auD:'',au2:'',au2D:'',au3:'',au3D:'',cam:[],cameraTimeline:[],layerTimeline:{},caps:[],flashes:[],tk:{},fx:[],mouth:[null,null,null,null],ref:null}];
  si=0;CAM=[];REF=null;CAPS=[];MS=Array((typeof MN!=='undefined'&&MN.length)||8).fill(null);FX=[];TK={};FLASHES=[];window._flashes=FLASHES;
  enter(0);
  if(window.__upgradeLoad)await window.__upgradeLoad({});
  if(window.dismissEmptyHint)window.dismissEmptyHint();
  if(typeof flash==='function')flash('Imported rig spec as static art ('+cw+'×'+ch+')');
}
async function unpackRigSpecAnim(r){
  const anim=_rigSpecAnimPrepare(r);
  const cw=anim.cw,ch=anim.ch;
  setSize(cw,ch);
  const bg=(r.canvas&&typeof r.canvas.background_hex==='string')?r.canvas.background_hex:'#14181D';
  const layers=[{n:'Stickman',v:1,o:1,blend:'source-over',blur:0,chroma:0,glow:0,glowC:'#7df9ff',type:'raster',open:true,depth:1}];
  // non-enumerable: procedural animation data stays out of project JSON; compose() draws each frame on demand
  Object.defineProperty(layers[0],'_specAnim',{value:anim,enumerable:false,writable:true,configurable:true});
  LM=layers;
  PROPS=[];PSEL=-1;if(typeof propUI==='function')propUI();
  frames=Array.from({length:anim.total},()=>({h:1,c:[],rig:{},v:{}}));
  SC=[{n:r.animation_id||r.rig_id||'Rig Spec Anim',LM:layers,frames,bg,fps:anim.fps,d1:0,d2:0,d3:0,dSync:'event',mSync:'event',fSync:'event',dv:100,mv:40,fv:70,dm:false,mm:false,fm:false,afIn:0,afOut:0,dp:0,mpan:0,fp:0,amix:null,up:null,interp:'smooth',au:'',auD:'',au2:'',au2D:'',au3:'',au3D:'',cam:[],cameraTimeline:[],layerTimeline:{},caps:[],flashes:[],tk:{},fx:[],mouth:[null,null,null,null],ref:null}];
  si=0;CAM=[];REF=null;CAPS=[];MS=Array((typeof MN!=='undefined'&&MN.length)||8).fill(null);FX=[];TK={};FLASHES=[];window._flashes=FLASHES;
  enter(0);
  if(window.__upgradeLoad)await window.__upgradeLoad({});
  if(window.dismissEmptyHint)window.dismissEmptyHint();
  if(typeof flash==='function')flash('Imported animated rig ('+anim.total+' frames @ '+anim.fps+'fps, '+cw+'×'+ch+')');
}
async function unpack(r){
  r=(r&&typeof r==='object'&&!Array.isArray(r))?r:{};
  if(typeof _viralIsSpec==='function'&&_viralIsSpec(r)){await unpackSceneScript(r);return}
  if(r.joints&&typeof r.joints==='object'&&Array.isArray(r.render_order)){await unpackRigSpec(r);return}
  if((Array.isArray(r.local_walk_cycle_keyframes_24f)&&r.local_walk_cycle_keyframes_24f.length)||(Array.isArray(r.timeline_keyframes)&&r.timeline_keyframes.length)){await unpackRigSpecAnim(r);return}
  setSize(+r.w||960,+r.h||540);
  if(Array.isArray(r.frames)&&r.frames.length)r={si:0,scenes:[Object.assign({},r,{n:'Scene 1',frames:r.frames})]};
  if(Array.isArray(r.poses))POSES=r.poses;
  if(window.__audioLibLoad) window.__audioLibLoad(Array.isArray(r.audioAssets)?r.audioAssets:[]);
  if(window.__embeddedFontLoad){ try{ await window.__embeddedFontLoad(Array.isArray(r.embeddedFonts)?r.embeddedFonts:[]); }catch(err){ console.warn('Embedded font load failed:', err); } }
  if(window.__setPreloaderSetting) window.__setPreloaderSetting(r.preloader);
  else window.__preloaderSetting=(window.AvaRuntimePlayer&&window.AvaRuntimePlayer.normalizePreloader)?window.AvaRuntimePlayer.normalizePreloader(r.preloader):(r.preloader||null);
  if(window.__setFxPresets) window.__setFxPresets(Array.isArray(r.fxPresets)?r.fxPresets:[]); else window.FX_PRESETS=Array.isArray(r.fxPresets)?r.fxPresets:[];
  if(window.__setFxColorPresets) window.__setFxColorPresets(Array.isArray(r.fxColorPresets)?r.fxColorPresets:[]); else window.FX_COLOR_PRESETS=Array.isArray(r.fxColorPresets)?r.fxColorPresets:[];
  if(window.__setColorPalettes) window.__setColorPalettes(Array.isArray(r.colorPalettes)?r.colorPalettes:[]); else window.__colorPalettes=Array.isArray(r.colorPalettes)?r.colorPalettes:[];
  if(window.__setStylePresets) window.__setStylePresets(Array.isArray(r.styles)?r.styles:[]);
  if(Array.isArray(r.vectorBrushes)&&r.vectorBrushes.length){ if(window.__mergeVectorBrushCustom) window.__mergeVectorBrushCustom(r.vectorBrushes); else if(window.__setVectorBrushCustom) window.__setVectorBrushCustom(r.vectorBrushes); }
  if(window.__setRigTemplates) window.__setRigTemplates(Array.isArray(r.rigTemplates)?r.rigTemplates:[]);
  /* legacy global flashes */
  const propList=Array.isArray(r.props)?r.props:[];
  PROPS=await Promise.all(propList.filter(q=>q&&typeof q==='object').map(async q=>({n:q.n||'Prop',c:await imgN(q.u),...(q.bridgeId?{bridgeId:String(q.bridgeId),bridgeSceneId:q.bridgeSceneId?String(q.bridgeSceneId):null,bridgeSpawnFrame:(q.bridgeSpawnFrame==null?null:+q.bridgeSpawnFrame)}:{})})));
  PSEL=PROPS.length?0:-1;propUI();
  const sceneList=(Array.isArray(r.scenes)&&r.scenes.length)?r.scenes:[{n:'Scene 1'}];
  const poseRefs=new Map();
  for(const p of (Array.isArray(POSES)?POSES:[]))if(p&&p.n&&p.d&&typeof p.d==='object'&&p.d.j)poseRefs.set(p.n,p.d);
  const derivedPoses=new Set();
  let walkBase=null;
  for(const p of (Array.isArray(POSES)?POSES:[]))if(p&&p.d&&p.d.j&&/^walk[_-]?1(\D|$)/i.test(p.n||'')){walkBase=p.d;break}
  if(!walkBase)for(const [n,d] of poseRefs)if(/^walk[_-]?1(\D|$)/i.test(n)){walkBase=d;break}
  if(walkBase){
    const wanted=new Set();
    for(const sc of sceneList)for(const f of (Array.isArray(sc&&sc.frames)?sc.frames:[]))if(f&&typeof f.pose==='string')wanted.add(f.pose);
    for(const nm of wanted){
      if(poseRefs.has(nm))continue;
      const syn=_synthesizeWalkPose(nm,walkBase);
      if(!syn)continue;
      poseRefs.set(nm,syn);
      const ex=Array.isArray(POSES)?POSES.find(p=>p&&p.n===nm):null;
      if(ex)ex.d=syn;else if(Array.isArray(POSES))POSES.push({n:nm,d:syn});
      derivedPoses.add(nm);
    }
  }
  const cloneRigData=p=>{try{return JSON.parse(JSON.stringify(p))}catch(_){return p}};
  SC=await Promise.all(sceneList.map(async s0=>{
    const s=(s0&&typeof s0==='object')?s0:{};
    const vanim=(s.sceneScript&&typeof _viralIsSpec==='function'&&_viralIsSpec(s.sceneScript))?_viralPrepare(s.sceneScript):null;
    const frameList=Array.isArray(s.frames)?s.frames:[];
    const rawLM=Array.isArray(s.LM)?s.LM:(Array.isArray(s.layers)?s.layers:null);
    const firstPoseFrame=frameList.find(f=>f&&typeof f.pose==='string'&&poseRefs.has(f.pose));
    const hasPoseRefs=!!firstPoseFrame;
    let lmList=vanim?[{n:'Scene Script',type:'raster'}]:rawLM?rawLM.slice():(hasPoseRefs?[{n:'Rig 1',type:'rig'}]:[{n:'Color'},{n:'Lines'}]);
    if(hasPoseRefs&&!lmList.some(m=>m&&((m.type==='rig'||m.type==='bone')||m.rig)))lmList.push({n:'Rig '+(lmList.filter(m=>m&&((m.type==='rig'||m.type==='bone')||m.rig)).length+1),type:'rig'});
    const rigIdx=lmList.findIndex(m=>m&&((m.type==='rig'||m.type==='bone')||m.rig));
    const fallbackRig=(typeof defRig==='function')?defRig(1):cloneRigData(poseRefs.get(firstPoseFrame.pose));
    const lm=await Promise.all(lmList.map(async (m0,i)=>{
      const m=(m0&&typeof m0==='object')?m0:{};
      const isRigLayer=(m.type==='rig'||m.type==='bone')||!!m.rig||i===rigIdx;
      const rigDefault=isRigLayer?(m.rig||cloneRigData(fallbackRig)):null;
      const warpData=m.warp?((window.AvaWarp&&window.AvaWarp.normalizeWarp)?window.AvaWarp.normalizeWarp(m.warp,W,H):cloneRigData(m.warp)):null;
      return {n:m.n||(i===0?'Color':'Layer '+(i+1)),v:m.v!==false,o:m.o==null?1:m.o,s:!!m.s,lock:!!m.lock,solo:!!m.solo,guide:!!m.guide,maskRole:!!m.maskRole,maskMode:(m.maskMode||undefined),mask:(m.mask!=null?+m.mask:undefined),masks:(Array.isArray(m.masks)?m.masks.slice():undefined),type:m.type||(rigDefault?'rig':'raster'),open:m.open!==false,blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,sat:(m.sat==null?100:+m.sat),hue:(+m.hue||0),bri:(m.bri==null?100:+m.bri),con:(m.con==null?100:+m.con),depth:(m.depth==null?1:+m.depth),px:(m.px==null?0.5:+m.px),py:(m.py==null?0.5:+m.py),inv:!!m.inv,glow:m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',tintC:(m.tintC||'#ff6600'),tintAmt:(+m.tintAmt||0),rotX:(+m.rotX||0),rotY:(+m.rotY||0),rotZ3d:(+m.rotZ3d||0),zPos:(+m.zPos||0),persp3d:(m.persp3d==null?800:+m.persp3d),fxStack:(Array.isArray(m.fxStack)?JSON.parse(JSON.stringify(m.fxStack)):undefined),rig:rigDefault,bindPose:(m.bindPose&&typeof m.bindPose==='object')?cloneRigData(m.bindPose):null,...(m.boneLayer?{boneLayer:true}:{}),...(m.rigTemplate?{rigTemplate:String(m.rigTemplate).slice(0,64)}:{}),...(warpData?{warp:warpData}:{}),sc:m.sc?await img(m.sc):null,...(m.symId?{symId:m.symId,symX:+m.symX||0,symY:+m.symY||0,symZ:+m.symZ||1,symA:+m.symA||0,symRate:+m.symRate||1,symOff:+m.symOff||0,symOp:(m.symOp==null?1:+m.symOp),symSY:(m.symSY==null?undefined:+m.symSY),symProp:(m.symProp!==false),symLoop:m.symLoop||'loop',symBlend:m.symBlend||m.blend||'source-over',symBtnState:m.symBtnState||'up'}:{}),...(m.group!=null?{group:m.group}:{}),...(m.nest&&typeof m.nest==='object'?{nest:cloneRigData(m.nest)}:{}),...(window.__upgradeLMData?window.__upgradeLMData(m):{})};
    }));
    if(vanim){try{Object.defineProperty(lm[0],'_sceneScript',{value:vanim,enumerable:false,writable:true,configurable:true})}catch(_){}}
    const safeFrames=vanim?null:(frameList.length?frameList:[{h:1,c:[]}]);
    const sceneFrames=vanim?Array.from({length:vanim.total},(_,fi)=>{
      const f0=frameList[fi]||{};
      return {h:1,c:[],rig:{},v:{},...(f0.label?{label:String(f0.label)}:{}),...(f0.comment?{comment:String(f0.comment)}:{}),...(f0.labelColor?{labelColor:String(f0.labelColor)}:{}),...(f0.beat?{beat:String(f0.beat)}:{}),...(f0.poseKey?{poseKey:true}:{})};
    }):    await Promise.all(safeFrames.map(async f0=>{
      const f=(f0&&typeof f0==='object')?f0:{};
      const rawC=Array.isArray(f.c)?f.c:[];
      const c=await Promise.all(rawC.map(u=>img(typeof u==='string'?u:'')));
      while(c.length<lm.length)c.push(mk());
      if(Array.isArray(f.t))c.forEach((q,i)=>{if(f.t[i])q._t=f.t[i]});
      const rig=(f.rig&&typeof f.rig==='object'&&!Array.isArray(f.rig))?{...f.rig}:{};
      if(rigIdx>=0&&typeof f.pose==='string'&&poseRefs.has(f.pose)&&!rig[rigIdx])rig[rigIdx]=cloneRigData(poseRefs.get(f.pose));
      return {h:+f.h||1,c,rig,v:(f.v&&typeof f.v==='object'&&!Array.isArray(f.v))?f.v:{},...(f.label?{label:String(f.label)}:{}),...(f.comment?{comment:String(f.comment)}:{}),...(f.labelColor?{labelColor:String(f.labelColor)}:{}),...(f.beat?{beat:String(f.beat)}:{}),...(f.poseKey?{poseKey:true}:{}),...(Array.isArray(f.txt)&&f.txt.length?{txt:JSON.parse(JSON.stringify(f.txt))}:{}),...restoreFrameActions(f)};
    }));
    const fxList=Array.isArray(s.fx)?s.fx:[];
    const mouthList=Array.isArray(s.mouth)?s.mouth:[];
    const cam=Array.isArray(s.cam)?s.cam:[];
    const _dv=+s.dv,_mv=+s.mv,_fv=+s.fv;
    const _sceneComps=(window.AvaRuntimePlayer&&window.AvaRuntimePlayer.sanitizeComponents)?window.AvaRuntimePlayer.sanitizeComponents(Array.isArray(s.components)?s.components:[]):[];
    const _sceneInputs=(window.AvaRuntimePlayer&&window.AvaRuntimePlayer.sanitizeInputTriggers)?window.AvaRuntimePlayer.sanitizeInputTriggers(Array.isArray(s.inputs)?s.inputs:[]):[];
    const _outScene={n:s.n||'Scene 1',...( _sceneComps.length?{components:_sceneComps}:{}),...( _sceneInputs.length?{inputs:_sceneInputs}:{}),LM:lm,bg:vanim?'#070708':(s.bg||'#ffffff'),fps:vanim?vanim.fps:(+s.fps||12),d1:+s.d1||0,d2:+s.d2||0,d3:+s.d3||0,dSync:s.dSync||'event',mSync:s.mSync||'event',fSync:s.fSync||'event',scrubAud:!!s.scrubAud,audFollow:!!s.audFollow,audExclude:(function(){const ex=(s.audExclude&&typeof s.audExclude==='object')?s.audExclude:{};return {d:!!ex.d,m:!!ex.m,f:!!ex.f};})(),dv:Number.isFinite(_dv)?_dv:100,mv:Number.isFinite(_mv)?_mv:40,fv:Number.isFinite(_fv)?_fv:70,dm:!!s.dm,mm:!!s.mm,fm:!!s.fm,afIn:Math.max(0,+s.afIn||0),afOut:Math.max(0,+s.afOut||0),dp:+s.dp||0,mpan:+s.mpan||0,fp:+s.fp||0,amix:(window.AvaAudioMix?window.AvaAudioMix.normAmix(s.amix):(s.amix||null)),up:(s.up&&typeof s.up==='object')?s.up:null,interp:s.interp==='stepped'?'stepped':'smooth',au:typeof s.au==='string'?s.au:'',auD:typeof s.auD==='string'?s.auD:'',auName:typeof s.auName==='string'?s.auName:'',auId:typeof s.auId==='string'?s.auId:'',auDur:+s.auDur||0,au2:typeof s.au2==='string'?s.au2:'',au2D:typeof s.au2D==='string'?s.au2D:'',au2Name:typeof s.au2Name==='string'?s.au2Name:'',au2Id:typeof s.au2Id==='string'?s.au2Id:'',au2Dur:+s.au2Dur||0,au3:typeof s.au3==='string'?s.au3:'',au3D:typeof s.au3D==='string'?s.au3D:'',au3Name:typeof s.au3Name==='string'?s.au3Name:'',au3Id:typeof s.au3Id==='string'?s.au3Id:'',au3Dur:+s.au3Dur||0,...(s.audioCues&&typeof s.audioCues==='object'?{audioCues:(window.AvaAudioMix&&window.AvaAudioMix.normCueBank?window.AvaAudioMix.normCueBank(s.audioCues):s.audioCues)}:{}),lipSync:(s.lipSync&&typeof s.lipSync==='object')?s.lipSync:null,cam,cameraTimeline:Array.isArray(s.cameraTimeline)?s.cameraTimeline:cam,layerTimeline:(s.layerTimeline&&typeof s.layerTimeline==='object'&&!Array.isArray(s.layerTimeline))?s.layerTimeline:{},caps:Array.isArray(s.caps)?s.caps:[],flashes:Array.isArray(s.flashes)?s.flashes:[],guides:packGuides(s),guidesHidden:!!s.guidesHidden,guidesLocked:!!s.guidesLocked,waveMarkers:normWaveMarkers(s.waveMarkers),tk:(s.tk&&typeof s.tk==='object'&&!Array.isArray(s.tk))?s.tk:{},directorPacket:(s.directorPacket&&typeof s.directorPacket==='object'&&!Array.isArray(s.directorPacket))?s.directorPacket:null,directorApplied:(s.directorApplied&&typeof s.directorApplied==='object'&&!Array.isArray(s.directorApplied))?s.directorApplied:null,directorSfxKeys:Array.isArray(s.directorSfxKeys)?s.directorSfxKeys:[],directorBeats:Array.isArray(s.directorBeats)?s.directorBeats:[],directorProps:Array.isArray(s.directorProps)?s.directorProps:[],fx:fxList.filter(c=>c&&c.d).map(c=>({n:c.n,f:+c.f||0,v:c.v,d:c.d,dur:fxDuration(c),...(c.aId?{aId:c.aId}:{}),...(c.fadeIn>0?{fadeIn:+c.fadeIn}:{}),...(c.fadeOut>0?{fadeOut:+c.fadeOut}:{}),b:null})),mouth:await Promise.all(Array.from({length:8},async(_,k)=>mouthList[k]?await img(mouthList[k]):null)),ref:(typeof s.ref==='string'&&s.ref)?await img(s.ref):null,refT:(s.refT&&typeof s.refT==='object')?s.refT:null,frames:sceneFrames};if(vanim)try{Object.defineProperty(_outScene,'_sceneScript',{value:vanim,enumerable:false,writable:true,configurable:true})}catch(_){}return _outScene;
  }));
  enter(Math.max(0,Math.min((+r.si||0),SC.length-1)));
  if(window.__upgradeLoad)await window.__upgradeLoad(SC[si].up||{});
  if(window.dismissEmptyHint)window.dismissEmptyHint();
  if(derivedPoses.size&&typeof flash==='function')flash('Imported project: derived '+derivedPoses.size+' missing walk pose(s) from the defined contact pose');
}
function setAud(u){if(u)aud.src=u;else{aud.removeAttribute('src');aud.load()}}
/* Queue 54: bounded audio decode cache (byte budget from memory guard profile). */
const _wcache=(window.AvaMemoryGuard&&window.AvaMemoryGuard.createByteCache)?window.AvaMemoryGuard.createByteCache({
  maxBytes:(window.__memoryBudget&&window.__memoryBudget.audioDecodeBytes)||(48*1024*1024),
  maxEntries:(window.__memoryBudget&&window.__memoryBudget.audioCacheEntries)||48,
  costOf:(b)=>{try{if(!b)return 1;const ch=b.numberOfChannels||1;return Math.max(1,Math.round(b.length*ch*4));}catch(_){return 1;}}
}):{get(){return undefined},set(){},delete(){},clear(){},trim(){},stats(){return{size:0,totalBytes:0,maxBytes:0,maxEntries:0,hits:0,misses:0,evictions:0,keys:[]}}};
window.__audioDecodeCacheStats=()=>_wcache.stats? _wcache.stats():{};
window.__audioDecodeCacheClear=()=>{try{_wcache.clear&&_wcache.clear();return true}catch(_){return false}};
window.__audioDecodeCacheTrim=function(ratio){try{const st=_wcache.stats?_wcache.stats():null;if(st&&st.keys&&st.keys.length){const keep=Math.max(0,Math.ceil(st.keys.length*(ratio==null?0.5:ratio)));for(let i=0;i<st.keys.length-keep;i++){if(_wcache.delete)_wcache.delete(st.keys[i]);}}}catch(_){}};
async function decBufCached(d){if(!d)return null;const hit=_wcache.get? _wcache.get(d):undefined;if(hit!==undefined)return hit;const b=await decBuf(d);if(b)_wcache.set(d,b);return b}

function _bindAudioSyncUI(){
  ['dSync','mSync','fSync','scrubAud'].forEach(id=>{ const el=$(id); if(!el||el.dataset.bound) return; el.dataset.bound='1'; const ev=id==='scrubAud'?'change':'change'; el.addEventListener(ev,()=>{ if(window.__procBlock&&window.__procBlock()) return; const s=SC&&SC[si]; if(!s) return; if(id==='scrubAud') s.scrubAud=!!el.checked; else s[id]=el.value||'event'; if(typeof save==='function') save(); if(typeof drawWave==='function') drawWave(); }); });
}
window.__audScrubPreview=function(){
  try{
    const s=SC&&SC[si]; if(!s||!s.scrubAud) return;
    if(typeof playing!=='undefined' && playing) return;
    if(typeof busy!=='undefined' && busy) return;
    if(window.__auditionState && window.__auditionState.active && window.__stopAudition) try{ window.__stopAudition(true); }catch(_){ }
    const t=(typeof tOf==='function'&&typeof cur!=='undefined')?tOf(cur.f):0;
    if(window.__auditionTracksAt){
      window.__auditionTracksAt(t,{scene:s,continuous:false,briefMs:350,includeFx:true});
    } else {
      if(typeof playAud==='function') playAud(t, +s.d1||0, +s.d2||0, +s.d3||0, s);
      clearTimeout(window.__audScrubT); window.__audScrubT=setTimeout(()=>{ try{ if(typeof playing!=='undefined'&&playing) return; if(typeof aud!=='undefined') aud.pause(); if(typeof aud2!=='undefined') aud2.pause(); if(typeof aud3!=='undefined') aud3.pause(); }catch(_){} }, 350);
    }
  }catch(_){ }
};
async function drawWave(){
  const c=$('wave'); if(!c) return; const g=c.getContext('2d'); const Wc=c.width=c.clientWidth||600, Hc=c.height=c.clientHeight||44;
  g.clearRect(0,0,Wc,Hc); g.fillStyle='#14181d'; g.fillRect(0,0,Wc,Hc);
  const s=SC[si]; const fps=s&&s.fps? s.fps:(+$('fps').value||12);
  const totalDur = (s&&s.frames? s.frames.reduce((a,f)=>a+f.h,0):1)/fps;
  function xForSec(t){return (t/Math.max(0.001,totalDur))*Wc}
  g.strokeStyle='#2a3340'; g.lineWidth=1; let tt=0; for(let i=0;i<(s?.frames||[]).length;i++){const x=xForSec(tt); g.beginPath(); g.moveTo(x,0); g.lineTo(x,Hc); g.stroke(); tt+=s.frames[i].h/fps;}
  const ph=xForSec(tOf(cur.f)); g.strokeStyle='#ffd166'; g.beginPath(); g.moveTo(ph,0); g.lineTo(ph,Hc); g.stroke();
  // range markers
  const rfEl=document.getElementById('rf'), rtEl=document.getElementById('rt');
  const rfa=rfEl&&rfEl.value?Math.min((s?.frames||[]).length,Math.max(1,Math.round(+rfEl.value)))-1:-1;
  const rtb=rtEl&&rtEl.value?Math.min((s?.frames||[]).length,Math.max(1,Math.round(+rtEl.value)))-1:-1;
  const _lrOn=!!window.__loopRegionMode;
  const _audSt=window.__auditionState||null;
  const _audOn=!!(_audSt&&_audSt.active);
  if(rfa>=0||rtb>=0){
    const a=rfa>=0?rfa:0; const b=rtb>=0?rtb:((s?.frames||[]).length-1);
    const x0=xForSec(tOf(a)); const x1=xForSec(tOf(b)+(((s?.frames||[])[b]?.h||1)/fps));
    const rw=Math.max(1,x1-x0);
    g.fillStyle=_audOn?'rgba(255,171,64,0.18)':(_lrOn?'rgba(125,249,255,0.17)':'rgba(125,249,255,0.08)');
    g.fillRect(x0,0,rw,Hc);
    g.strokeStyle=_audOn?'rgba(255,195,110,0.95)':(_lrOn?'rgba(125,249,255,0.92)':'rgba(125,249,255,0.35)');
    g.lineWidth=(_audOn||_lrOn)?1.5:1;
    g.strokeRect(x0+0.5,0.5,rw-1,Hc-1);
    g.lineWidth=1;
    // region body grip (drag to move whole From/To range)
    if(rw>28){
      const cx=(x0+x1)/2, cy=7;
      g.fillStyle=_audOn?'rgba(255,205,125,0.96)':(_lrOn?'rgba(125,249,255,0.95)':'rgba(125,249,255,0.65)');
      g.beginPath(); g.moveTo(cx-8,cy); g.lineTo(cx-4,cy-3); g.lineTo(cx-4,cy+3); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(cx+8,cy); g.lineTo(cx+4,cy-3); g.lineTo(cx+4,cy+3); g.closePath(); g.fill();
      g.fillRect(cx-3,cy-1,6,2);
    }
    g.fillStyle=_audOn?'rgba(255,205,125,0.96)':(_lrOn?'rgba(125,249,255,0.95)':'rgba(125,249,255,0.6)');
    g.fillRect(Math.max(0,x0-1),0,2,Hc);
    g.fillRect(Math.min(Wc-2,x1-1),0,2,Hc);
  }
  // fade markers (dialogue) + per-track fade/trim handles (7.2 scoped)
  const afIn = +s?.afIn||0, afOut=+s?.afOut||0;
  if(afIn>0){ const x=xForSec(Math.min(totalDur,afIn)); g.strokeStyle='rgba(255,220,120,.8)'; g.setLineDash([3,3]); g.beginPath(); g.moveTo(x+0.5,0); g.lineTo(x+0.5,Hc); g.stroke(); g.setLineDash([]); }
  if(afOut>0){ const x=xForSec(Math.max(0,totalDur-afOut)); g.strokeStyle='rgba(255,160,120,.8)'; g.setLineDash([3,3]); g.beginPath(); g.moveTo(x+0.5,0); g.lineTo(x+0.5,Hc); g.stroke(); g.setLineDash([]); }
  // per-track trim/fade handles (D/M/F) - visual + draggable
  try{
    const amix = (window.AvaAudioMix?window.AvaAudioMix.normAmix(s?.amix):((s?.amix)||{}));
    const rows=[{k:'d',y:2,h:12,color:'#4fb0ff',delay:+(s?.d1||0)},{k:'m',y:16,h:12,color:'#7ee787',delay:+(s?.d2||0)},{k:'f',y:30,h:12,color:'#ffb86b',delay:+(s?.d3||0)}];
    window.__waveHandles=[];
    for(const r of rows){
      if(s&&s.audioCues&&Array.isArray(s.audioCues[r.k])) continue;
      const t=amix[r.k]||{fi:0,fo:0,ti:0,to:0};
      const xTi=xForSec(Math.max(0,r.delay + (+t.ti||0)));
      const xFi=xForSec(Math.max(0,r.delay + (+t.ti||0) + (+t.fi||0)));
      // end markers are relative to totalDur minus trimOut/fadeOut (approx visual aid)
      const xTo=xForSec(Math.max(0,totalDur - (+t.to||0)));
      const xFo=xForSec(Math.max(0,totalDur - (+t.to||0) - (+t.fo||0)));
      g.strokeStyle=r.color; g.globalAlpha=0.55; g.setLineDash([2,2]);
      g.beginPath(); g.moveTo(xTi+0.5,r.y); g.lineTo(xTi+0.5,r.y+r.h); g.stroke();
      g.beginPath(); g.moveTo(xTo+0.5,r.y); g.lineTo(xTo+0.5,r.y+r.h); g.stroke();
      g.setLineDash([]);
      g.globalAlpha=0.9;
      g.fillStyle=r.color;
      // trim handles (triangles)
      g.beginPath(); g.moveTo(xTi+0.5,r.y); g.lineTo(xTi+4.5,r.y+4); g.lineTo(xTi+0.5,r.y+8); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(xTo+0.5,r.y); g.lineTo(xTo-4.5,r.y+4); g.lineTo(xTo+0.5,r.y+8); g.closePath(); g.fill();
      // fade handles (small diamonds)
      const drawDia=(x,y)=>{ g.beginPath(); g.moveTo(x,y-3); g.lineTo(x+3,y); g.lineTo(x,y+3); g.lineTo(x-3,y); g.closePath(); g.fill(); };
      if((+t.fi||0)>0){ drawDia(xFi,r.y+r.h-2); }
      if((+t.fo||0)>0){ drawDia(xFo,r.y+r.h-2); }
      g.globalAlpha=1;
      window.__waveHandles.push({k:r.k,kind:'ti',x:xTi,y:r.y+4});
      window.__waveHandles.push({k:r.k,kind:'to',x:xTo,y:r.y+4});
      window.__waveHandles.push({k:r.k,kind:'fi',x:xFi,y:r.y+r.h-2});
      window.__waveHandles.push({k:r.k,kind:'fo',x:xFo,y:r.y+r.h-2});
    }
  }catch(_){ }
  // caption/flash/camera markers (read-only visual aids)
  const framesArr = (s?.frames||[]);
  const capsArr = Array.isArray(s?.caps)?s.caps:[];
  for(const cap of capsArr){ if(!cap) continue; const a=Math.max(0,(+cap.a||0)); const b=Math.max(a,(+cap.b||a)); const x0=xForSec(tOf(a)); const x1=xForSec(tOf(Math.min(framesArr.length-1,b))+((framesArr[Math.min(framesArr.length-1,b)]?.h||1)/fps)); g.fillStyle='rgba(255,235,120,0.10)'; g.fillRect(x0,44,Math.max(2,x1-x0),6); g.strokeStyle='rgba(255,235,120,0.55)'; g.strokeRect(x0+0.5,44.5,Math.max(2,x1-x0)-1,5); }
  const flashesArr = Array.isArray(s?.flashes)?s.flashes:[];
  for(const fl of flashesArr){ const fi0=+fl?.f; if(!Number.isFinite(fi0)) continue; const x=xForSec(tOf(Math.max(0,Math.min(framesArr.length-1,fi0)))); g.strokeStyle='rgba(255,120,120,.75)'; g.beginPath(); g.moveTo(x+0.5,0); g.lineTo(x+0.5,8); g.stroke(); }
  const camArr = Array.isArray(s?.cam)?s.cam:(Array.isArray(s?.cameraTimeline)?s.cameraTimeline:[]);
  for(const ck of camArr){ const fi0=+ck?.f; if(!Number.isFinite(fi0)) continue; const x=xForSec(tOf(Math.max(0,Math.min(framesArr.length-1,fi0)))); g.fillStyle='rgba(125,249,255,.85)'; g.fillRect(x-1,0,2,4); }
  async function drawTrack(dataUrl, color, y0, h, delay){
    if(!dataUrl) return; try{ const buf=await decBufCached(dataUrl); if(!buf) return; const ch=buf.getChannelData(0); const step=Math.max(1,Math.floor(ch.length/Wc)); g.fillStyle=color;
      for(let x=0;x<Wc;x++){const t=x/Wc*totalDur - delay; const si0=Math.floor(t*buf.sampleRate); if(si0<0||si0>=ch.length) continue; let mn=1,mx=-1; for(let j=0;j<step;j++){const v=ch[si0+j]||0; if(v<mn)mn=v; if(v>mx)mx=v;} const y1=y0+h/2 - mx*h/2; const y2=y0+h/2 - mn*h/2; g.fillRect(x,y1,1,Math.max(1,y2-y1)); }
    }catch(e){}
  }
  const d1=s?.d1||0,d2=s?.d2||0,d3=s?.d3||0;
  if(!(s&&s.audioCues&&Array.isArray(s.audioCues.d))) await drawTrack(s?.auD,'#4fb0ff',2,12,d1);
  if(!(s&&s.audioCues&&Array.isArray(s.audioCues.m))) await drawTrack(s?.au2D,'#7ee787',16,12,d2);
  if(!(s&&s.audioCues&&Array.isArray(s.audioCues.f))) await drawTrack(s?.au3D,'#ffb86b',30,12,d3);
  // C4: multi-clip cue lane (bars, Stop markers, trim/fade handles, keyed gain lane) when a track has an explicit cue bank.
  try{
    window.__cueRects=[];
    const AMc=window.AvaAudioMix;
    if(AMc&&typeof AMc.sceneCues==='function'&&s&&s.audioCues&&typeof s.audioCues==='object'){
      const sel=window.__selCue||{};
      const rowsC=[{k:'d',y:2,h:12,color:'#4fb0ff'},{k:'m',y:16,h:12,color:'#7ee787'},{k:'f',y:30,h:12,color:'#ffb86b'}];
      for(const r of rowsC){
        if(!Array.isArray(s.audioCues[r.k])) continue;
        const cues=AMc.sceneCues(s,r.k);
        const dly=r.k==='d'?d1:r.k==='m'?d2:d3;
        for(const c of cues){
          if(!c) continue;
          const cs=dly+(+c.start||0);
          const x0=Math.max(0,Math.min(Wc,xForSec(cs)));
          if(c.sync==='stop'){
            const sx=x0+0.5;
            g.strokeStyle='#ff6b6b'; g.lineWidth=2;
            g.beginPath(); g.moveTo(sx,r.y); g.lineTo(sx,r.y+r.h); g.stroke();
            g.fillStyle='#ff6b6b';
            g.beginPath(); g.moveTo(sx,r.y+r.h); g.lineTo(sx-4,r.y+r.h-5); g.lineTo(sx+4,r.y+r.h-5); g.closePath(); g.fill();
            g.lineWidth=1;
            if(sel&&sel.key===r.k&&sel.id===c.id){ g.strokeStyle='#ffffff'; g.lineWidth=1.5; g.strokeRect(sx-5,r.y-1,10,r.h+2); g.lineWidth=1; }
            window.__cueRects.push({key:r.k,id:c.id,x0:sx-5,x1:sx+5,y0:r.y,y1:r.y+r.h,cueStart:+c.start||0});
            continue;
          }
          let endScene;
          if(c.loop) endScene=totalDur;
          else if((+c.dur||0)>0) endScene=cs+(+c.dur||0);
          else {
            const sd=(+c.sourceDur||0)||(r.k==='d'?+s.auDur:r.k==='m'?+s.au2Dur:+s.au3Dur)||0;
            endScene=sd>0?cs+Math.max(0,sd-(+c.offset||0)):Math.max(cs,totalDur);
          }
          endScene=Math.min(Math.max(cs,totalDur),Math.max(cs+0.01,endScene));
          const x1=Math.max(x0+2,Math.min(Wc,xForSec(endScene)));
          const col=/^#[0-9a-fA-F]{6}$/.test(String(c.color||''))?c.color:r.color;
          const selected=!!(sel&&sel.key===r.k&&sel.id===c.id);
          g.globalAlpha=selected?0.36:0.18; g.fillStyle=col;
          g.fillRect(x0,r.y,Math.max(2,x1-x0),r.h);
          g.globalAlpha=1; g.strokeStyle=selected?'#ffffff':col; g.lineWidth=selected?1.5:1;
          g.strokeRect(x0+0.5,r.y+0.5,Math.max(2,x1-x0)-1,r.h-1); g.lineWidth=1;
          if(x1-x0>16){ g.fillStyle='rgba(255,255,255,.8)'; g.fillText(String(c.name||c.id||'clip').slice(0,14),x0+3,r.y+r.h-3); }
          const lenVis=Math.max(0.01,endScene-cs);
          const gy=v=>r.y+r.h-0.5-Math.min(1.5,Math.max(0,+v||0))/1.5*(r.h-1);
          if(Array.isArray(c.keys)&&c.keys.length){
            const kts=[0].concat(c.keys.map(kk=>Math.max(0,Math.min(lenVis,+kk.t||0)))).concat([lenVis]).sort((a,b)=>a-b);
            let firstPt=true;
            g.strokeStyle='#ffd166'; g.lineWidth=1; g.beginPath();
            for(let qi=0;qi<kts.length;qi++){
              const kt=kts[qi]; if(qi>0&&Math.abs(kt-kts[qi-1])<1e-4) continue;
              const vv=AMc.sampleKeys(c.keys,kt,c.gain==null?1:c.gain);
              const px=xForSec(cs+kt), py=gy(vv);
              if(firstPt){ g.moveTo(px,py); firstPt=false; } else g.lineTo(px,py);
            }
            g.stroke();
            for(let ki=0;ki<c.keys.length;ki++){
              const kk=c.keys[ki]; if(kk.t<0||kk.t>lenVis+1e-6) continue;
              const kx=xForSec(cs+kk.t), ky=gy(kk.v);
              g.fillStyle='#ffd166'; g.beginPath(); g.arc(kx,ky,2.4,0,Math.PI*2); g.fill();
              window.__waveHandles.push({kind:'cueKey',key:r.k,cueId:c.id,index:ki,x:kx,y:ky,rowTop:r.y,rowH:r.h});
            }
          }
          // trim handles (left/right edges)
          g.fillStyle=selected?'#ffffff':col;
          g.fillRect(x0-2,r.y,3,r.h); g.fillRect(x1-1,r.y,3,r.h);
          window.__waveHandles.push({kind:'cueL',key:r.k,cueId:c.id,x:x0,y:r.y+r.h/2});
          window.__waveHandles.push({kind:'cueR',key:r.k,cueId:c.id,x:x1,y:r.y+r.h/2});
          // fade handles (diamonds, dashed line into the clip)
          const drawDia=(x,y)=>{ g.beginPath(); g.moveTo(x,y-3); g.lineTo(x+3,y); g.lineTo(x,y+3); g.lineTo(x-3,y); g.closePath(); g.fill(); };
          if((+c.fadeIn||0)>0){ const xf=xForSec(cs+Math.min(c.fadeIn,lenVis)); g.strokeStyle='rgba(255,220,120,.85)'; g.setLineDash([2,2]); g.beginPath(); g.moveTo(xf+0.5,r.y); g.lineTo(xf+0.5,r.y+r.h); g.stroke(); g.setLineDash([]); g.fillStyle='#ffd166'; drawDia(xf,r.y+r.h-2); window.__waveHandles.push({kind:'cueFi',key:r.k,cueId:c.id,x:xf,y:r.y+r.h-2}); }
          if((+c.fadeOut||0)>0){ const xf=xForSec(cs+lenVis-Math.min(c.fadeOut,lenVis)); g.strokeStyle='rgba(255,160,120,.85)'; g.setLineDash([2,2]); g.beginPath(); g.moveTo(xf+0.5,r.y); g.lineTo(xf+0.5,r.y+r.h); g.stroke(); g.setLineDash([]); g.fillStyle='#ffb86b'; drawDia(xf,r.y+r.h-2); window.__waveHandles.push({kind:'cueFo',key:r.k,cueId:c.id,x:xf,y:r.y+r.h-2}); }
          window.__cueRects.push({key:r.k,id:c.id,x0:x0-2,x1:x1+2,y0:r.y,y1:r.y+r.h,cueStart:+c.start||0});
        }
      }
    }
  }catch(_){ }
  if(s&&s.fx){ const ff=(s.frames||[]); for(const c0 of s.fx){ if(!c0.d) continue; let ts=0; for(let i=0;i<c0.f&&i<ff.length;i++) ts+=(ff[i]?.h||1)/fps; const x0=xForSec(ts), x1=xForSec(ts+(c0.dur||0.4)); g.strokeStyle='#ff6b6b'; g.strokeRect(x0,30,Math.max(2,x1-x0),12); } }
  const wt=document.getElementById('waveTime'); if(wt){ const total=(s&&s.frames?s.frames.reduce((a,f)=>a+f.h,0):0)/Math.max(1,fps); const t=(typeof tOf==='function'&&typeof cur!=='undefined')?tOf(cur.f):0; const fi=(typeof cur!=='undefined'&&cur)?cur.f:0; const n=(s&&s.frames)?s.frames.length:0; const sm=(s&&s.dSync)?('D:'+(s.dSync||'event')+' M:'+(s.mSync||'event')+' FX:'+(s.fSync||'event')):''; let _lrTxt=''; if(_lrOn){ const _n=(s&&s.frames)?s.frames.length:0; const _a=rfa>=0?rfa:0; const _b=rtb>=0?rtb:Math.max(0,_n-1); _lrTxt=(rfa>=0||rtb>=0)?(' · LOOP f'+(_a+1)+'-f'+(_b+1)):' · LOOP REGION'; } let _audTxt=''; if(_audOn){ _audTxt=' · AUDITION'+(Number.isFinite(+_audSt.fromFrame)?(' f'+(+_audSt.fromFrame+1)+'-f'+(+_audSt.toFrame+1)):'')+(_audSt.loop?' loop':''); } wt.textContent = t.toFixed(2) + 's / ' + total.toFixed(2) + 's · frame ' + (fi+1) + '/' + Math.max(1,n) + (sm?(' · '+sm):'') + _lrTxt + _audTxt; }
  try{ if(window.__fwDecorateWave) window.__fwDecorateWave(g,Wc,Hc,s,fps,totalDur,xForSec); }catch(_){ }
  try{ if(window.__syncLoopRegionUI) window.__syncLoopRegionUI(); }catch(_){ }
  try{ if(window.__syncTransportUI) window.__syncTransportUI(); }catch(_){ }
  _bindAudioSyncUI();
  try{ if(window.__syncCuePanel) window.__syncCuePanel(); }catch(_){ }
}
function fillSC(){$('sc').innerHTML=SC.map((s,i)=>`<option value="${i}"${i==si?' selected':''}>${i+1}. ${s.n}</option>`).join('')}
function enter(i){if(window.__nestEditing&&window.__nestEditing())return;si=i;const s=SC[i];LM=s.LM;frames=s.frames;bg=s.bg;$('bgc').value=bg;$('fps').value=s.fps||12;$('d1').value=s.d1||0;$('d2').value=s.d2||0;$('d3').value=s.d3||0;const _dv=s.dv==null?100:s.dv;$('dv').value=_dv; const _mv=s.mv==null?40:s.mv; if($('mv')) $('mv').value=_mv; const _fv=s.fv==null?70:s.fv; if($('fv')) $('fv').value=_fv; if($('dm')) $('dm').checked=!!s.dm; if($('mm')) $('mm').checked=!!s.mm; if($('fm')) $('fm').checked=!!s.fm; if($('afIn')) $('afIn').value=+s.afIn||0; if($('afOut')) $('afOut').value=+s.afOut||0; if($('dp')) $('dp').value=+s.dp||0; if($('mpan')) $('mpan').value=+s.mpan||0; if($('fxpan')) $('fxpan').value=+s.fp||0; if($('dSync')) $('dSync').value=s.dSync||'event'; if($('mSync')) $('mSync').value=s.mSync||'event'; if($('fSync')) $('fSync').value=s.fSync||'event'; if($('scrubAud')) $('scrubAud').checked=!!s.scrubAud; if($('audFollowTimeline')) $('audFollowTimeline').checked=!!s.audFollow; { const _ex=(s.audExclude&&typeof s.audExclude==='object')?s.audExclude:{}; if($('audExD')) $('audExD').checked=!!_ex.d; if($('audExM')) $('audExM').checked=!!_ex.m; if($('audExF')) $('audExF').checked=!!_ex.f; } if(window.__syncCuePanel) try{window.__syncCuePanel();}catch(_){} if(window.P1) window.P1.pan.value=(+$('dp').value||0)/100; if(window.P2) window.P2.pan.value=(+$('mpan').value||0)/100; if(window.P3) window.P3.pan.value=(+$('fxpan').value||0)/100; const _dm=!!s.dm,_mm=!!s.mm,_fm=!!s.fm; if(G1)G1.gain.value=_dm?0:((Number.isFinite(+_dv)?+_dv:100)/100); else aud.volume=_dm?0:((Number.isFinite(+_dv)?+_dv:100)/100); if(G2)G2.gain.value=_mm?0:((Number.isFinite(+_mv)?+_mv:40)/100); else aud2.volume=_mm?0:((Number.isFinite(+_mv)?+_mv:40)/100); if(G3)G3.gain.value=_fm?0:((Number.isFinite(+_fv)?+_fv:70)/100); else aud3.volume=_fm?0:((Number.isFinite(+_fv)?+_fv:70)/100);if(window.__syncAudioMixUI)window.__syncAudioMixUI(s.amix||null);if(window.__upgradeEnter)window.__upgradeEnter(s.up||{});if(!s.layerTimeline||typeof s.layerTimeline!=='object')s.layerTimeline={};if(!Array.isArray(s.cameraTimeline)||!s.cameraTimeline.length)s.cameraTimeline=Array.isArray(s.cam)?s.cam:[];CAM=s.cameraTimeline;s.cam=CAM;REF=s.ref||null;if(window.__fwSetRefT)window.__fwSetRefT(s.refT||null);CAPS=s.caps||[];if(!Array.isArray(s.mouth))s.mouth=[];while(s.mouth.length<8)s.mouth.push(null);if(s.mouth.length>8)s.mouth.length=8;MS=s.mouth;s.fx=s.fx||[];FX=s.fx;FLASHES=s.flashes||[];s.flashes=FLASHES;window._flashes=FLASHES;s.tk=s.tk||{};TK=s.tk;INTERP_MODE=(s.interp==='stepped')?'stepped':'smooth';if(window.__syncInterpUI)window.__syncInterpUI();cur={f:0,l:Math.min(1,LM.length-1)};hist=[];redo=[];sel=null;if(typeof stopFx==='function')stopFx();if(typeof ensureSceneAudio==='function')ensureSceneAudio(s);else{setAud(s.au);setAud2(s.au2);setAud3(s.au3)}fillSC();if(s._sceneScript){window.__viralPlaySpeed=1;window.__viralPrevT=null;if(window.__setViralSpeed){try{window.__setViralSpeed(1)}catch(e){}}if(typeof _viralDockBuild==='function'){try{_viralDockBuild(s._sceneScript)}catch(e){}}}}
const pre=()=>{if(window.__nestEditing&&window.__nestEditing()){flash('Save or close nested timeline first');return 1}if(busy)return 1;if(playing)stop();commit()};
$('sc').onchange=()=>{if(pre()){fillSC();return}enter(+$('sc').value);sync()};
$('sa').onclick=()=>{if(pre())return;const L=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0}];SC.push({n:'Scene '+(SC.length+1),LM:L,frames:[{h:1,c:L.map(mk)}],bg:'#ffffff',fps:+$('fps').value||12,au:'',tk:{},layerTimeline:{},cameraTimeline:[]});enter(SC.length-1);sync()};
$('sdp').onclick=()=>{if(pre())return;const s=SC[si];const _cp={n:s.n+' copy',LM:s.LM.map(m=>({...m,type:m.type||'raster',blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,sat:(m.sat==null?100:+m.sat),hue:(+m.hue||0),bri:(m.bri==null?100:+m.bri),con:(m.con==null?100:+m.con),depth:(m.depth==null?1:+m.depth),px:(m.px==null?0.5:+m.px),py:(m.py==null?0.5:+m.py),inv:!!m.inv,glow:+m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',tintC:(m.tintC||'#ff6600'),tintAmt:(+m.tintAmt||0),rotX:(+m.rotX||0),rotY:(+m.rotY||0),rotZ3d:(+m.rotZ3d||0),zPos:(+m.zPos||0),persp3d:(m.persp3d==null?800:+m.persp3d),fxStack:(Array.isArray(m.fxStack)?JSON.parse(JSON.stringify(m.fxStack)):undefined),rig:m.rig?rigCopy(m.rig):null,sc:m.sc?cloneC(m.sc):null})),frames:s.frames.map(clone),bg:s.bg,fps:s.fps,interp:s.interp||'smooth',au:s.au,au2:s.au2,au3:s.au3,d1:s.d1,d2:s.d2,d3:s.d3,auD:s.auD,au2D:s.au2D,au3D:s.au3D,ref:s.ref?cloneC(s.ref):null,refT:s.refT?JSON.parse(JSON.stringify(s.refT)):null,caps:(s.caps||[]).map(k=>({...k})),waveMarkers:(s.waveMarkers||[]).map(k=>({...k})),mouth:(s.mouth||[]).map(c=>c?cloneC(c):null),lipSync:(s.lipSync?JSON.parse(JSON.stringify(s.lipSync)):null),dv:s.dv==null?100:s.dv,mv:s.mv==null?40:s.mv,fv:s.fv==null?70:s.fv,dm:!!s.dm,mm:!!s.mm,fm:!!s.fm,afIn:+s.afIn||0,afOut:+s.afOut||0,dp:+s.dp||0,mpan:+s.mpan||0,fp:+s.fp||0,amix:(window.AvaAudioMix?window.AvaAudioMix.normAmix(s.amix):(s.amix||null)),up:s.up||null,tk:JSON.parse(JSON.stringify(s.tk||TK||{})),layerTimeline:JSON.parse(JSON.stringify(s.layerTimeline||{})),cameraTimeline:(s.cameraTimeline||s.cam||[]).map(k=>({...k})),fx:(s.fx||[]).map(c=>({...c})),flashes:(s.flashes||[]).map(x=>JSON.parse(JSON.stringify(x))),cam:(s.cam||[]).map(k=>({...k}))};if(s._sceneScript){try{Object.defineProperty(_cp,'_sceneScript',{value:s._sceneScript,enumerable:false,writable:true,configurable:true});Object.defineProperty(_cp.LM[0],'_sceneScript',{value:s._sceneScript,enumerable:false,writable:true,configurable:true})}catch(_){}_cp.frames=Array.from({length:s._sceneScript.total},()=>({h:1,c:[],rig:{},v:{}}))}SC.splice(si+1,0,_cp);enter(si+1);sync()};
$('sren').onclick=()=>{if(pre())return; const s=SC[si]; const n=prompt('Scene name:', s.n||('Scene '+(si+1))); if(n==null) return; s.n=n.trim()||s.n||('Scene '+(si+1)); fillSC(); save(); };
$('sl').onclick=()=>{if(pre()||si<1)return;[SC[si-1],SC[si]]=[SC[si],SC[si-1]];si--;fillSC();save()};
$('sr').onclick=()=>{if(pre()||si>=SC.length-1)return;[SC[si+1],SC[si]]=[SC[si],SC[si+1]];si++;fillSC();save()};
{const b=$('sd');b.onclick=()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Click again';setTimeout(()=>{b.dataset.a='';b.textContent='Delete scene'},3000);return}b.dataset.a='';b.textContent='Delete scene';if(pre()||SC.length<2)return;SC.splice(si,1);enter(Math.min(si,SC.length-1));sync()}}
const MIMES=['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm'];
async function film(record){if(window.__nestEditing&&window.__nestEditing())return flash('Save or close nested timeline first');if(busy)return;if(playing)stop();commit();const keep=LM,keepSi=si;
const c=mk(),x=c.getContext('2d'),f0=SC[0].fps||12;let rec,dst,ch=[],done,recStartAt=0,recAlignment=null;
if(record){if(!window.MediaRecorder){$('info').textContent='This browser cannot record video';return}
const m=MIMES.find(t=>MediaRecorder.isTypeSupported(t))||'',vs=c.captureStream(f0);await acx();dst=ACX.createMediaStreamDestination();G1.connect(dst);G2.connect(dst);G3.connect(dst);dst.stream.getAudioTracks().forEach(t=>vs.addTrack(t));
rec=new MediaRecorder(vs,{mimeType:m,videoBitsPerSecond:8e6});rec.ondataavailable=e=>ch.push(e.data);done=new Promise(r=>rec.onstop=r);rec.start();recStartAt=performance.now();
recAlignment={supported:true,checked:false,mimeType:m,toleranceMs:50,startedAt:recStartAt,scenes:[],maxAbsOffsetMs:0,ok:false};window.__lastRecordAlignment=recAlignment}
if(!record) window.__lastRecordAlignment={supported:false,checked:false,reason:'preview-only'};
if(SC.some(q=>(q.fx||[]).some(c=>c.b)||(q._sceneScript&&q._sceneScript.audioCues&&q._sceneScript.audioCues.length)))try{await acx()}catch(e){}
busy=true;stopF=false;$('pf').textContent=record?'Recording…':'Stop film';$('ef').disabled=record;
for(let k=0;k<SC.length&&!stopF;k++){const s=SC[k];await ensureAudioReady(s);LM=s.LM;setAud(s.au);setAud2(s.au2);setAud3(s.au3);
  const t0=performance.now();
  playAud(0,s.d1||0,s.d2||0,s.d3||0,s);playFx(0,s.frames,s.fps||12,s.fx);
  if(recAlignment){const offsetMs=+((performance.now()-t0)).toFixed(1);recAlignment.scenes.push({scene:k,frameStartMs:+(t0-recStartAt).toFixed(1),offsetMs});recAlignment.maxAbsOffsetMs=Math.max(recAlignment.maxAbsOffsetMs,Math.abs(offsetMs));}
  const fps=s.fps||12, a=0, b=s.frames.length-1;
  const dur=(window.AvaTimeline&&window.AvaTimeline.rangeDuration)?window.AvaTimeline.rangeDuration(s.frames,fps,a,b):s.frames.slice(a,b+1).reduce((n,f)=>n+Math.max(1,+f.h||1)/fps,0);
  if(s._sceneScript&&s._sceneScript.audioCues&&s._sceneScript.audioCues.length&&typeof _viralScheduleCues==='function'&&typeof ACX!=='undefined'&&ACX){try{_viralScheduleCues(ACX,s._sceneScript,ACX.currentTime+0.06,0,dur,typeof G3!=='undefined'?G3:undefined)}catch(e){}}
  const totalSteps=Math.max(1, Math.ceil(dur*fps));
  for(let step=0; step<=totalSteps && !stopF; step++){
    const sec=Math.min(dur, step/fps);
    const smp=(window.AvaRender&&window.AvaRender.sampleAtTime)?window.AvaRender.sampleAtTime(s.frames,sec,fps,a,b):((window.AvaTimeline&&window.AvaTimeline.frameAtTime)?window.AvaTimeline.frameAtTime(s.frames,sec,fps,a,b):{index:Math.min(b,a+Math.floor(sec*fps)),tFloat:Math.min(b,a+sec*fps)});
    const fi=Math.max(a,Math.min(b,smp.index|0));
    const f=s.frames[fi];
    const t=record?x:cx;
    if(window.AvaRender&&window.AvaRender.renderFrame)window.AvaRender.renderFrame(t,s,s.frames,smp.tFloat,{bg:s.bg,cameras:(s.cam||s.cameraTimeline||[]),caps:s.caps,flashes:s.flashes||[],mode:record?'video-record':'preview-film'});else camDraw(t,f,s.bg,camAt(smp.tFloat,s.cam),s.caps,smp.tFloat,s.flashes||[]);
    $('info').textContent=`Scene ${k+1}/${SC.length}`;
    const target=t0 + sec*1000;
    const wait=target-performance.now();
    if(wait>0) await new Promise(r=>setTimeout(r,record?wait:Math.min(wait,50)));
    else if(step%3===0) await new Promise(r=>setTimeout(r,0));
  }}
adt.forEach(clearTimeout);aud.pause();aud2.pause();aud3.pause();try{if(window.__stopCuePreview)window.__stopCuePreview();}catch(_){}stopFx();LM=keep;si=keepSi;if(typeof ensureSceneAudio==='function')ensureSceneAudio(SC[si]);busy=false;$('pf').textContent='Preview film';$('ef').disabled=false;
if(record){if(recAlignment){recAlignment.checked=true;recAlignment.ok=recAlignment.scenes.length>0&&recAlignment.maxAbsOffsetMs<=recAlignment.toleranceMs;recAlignment.endedAt=performance.now();recAlignment.recordMs=+(recAlignment.endedAt-recStartAt).toFixed(1);}rec.stop();G1.disconnect(dst);G2.disconnect(dst);G3.disconnect(dst);await done;const v=document.createElement('video');v.src=URL.createObjectURL(new Blob(ch,{type:rec.mimeType||'video/webm'}));v.controls=true;v.loop=true;v.autoplay=true;v.muted=true;const _al=recAlignment&&recAlignment.checked?(' Audio offset '+recAlignment.maxAbsOffsetMs.toFixed(1)+' ms ('+(recAlignment.ok?'within':'exceeds')+' '+recAlignment.toleranceMs+' ms tolerance).'):'';show(v,'Film with '+SC.length+' scene(s).'+_al,{b:new Blob(ch,{type:rec.mimeType||'video/webm'}),n:'film'});if(recAlignment&&recAlignment.checked&&!recAlignment.ok&&typeof flash==='function')flash('Recording audio offset '+recAlignment.maxAbsOffsetMs.toFixed(1)+' ms exceeds '+recAlignment.toleranceMs+' ms tolerance')}
sync()}
$('pf').onclick=()=>{if(busy){stopF=true;return}film(false)};$('ef').onclick=async()=>{if(busy||pre())return;if(await fastExport(SC.map(s=>({s,a:0,b:s.frames.length-1})),'film'))return;film(true)};
let pivot={x:W/2,y:H/2};
let _muxP;
function ensureMp4Muxer(){
  if(window.Mp4Muxer) return Promise.resolve(true);
  if(_muxP) return _muxP;
  _muxP=new Promise(res=>{
    const s=document.createElement('script');
    s.src='./js/vendor-mp4muxer.js';
    s.onload=()=>res(!!window.Mp4Muxer);
    s.onerror=()=>res(false);
    document.head.appendChild(s);
  });
  return _muxP;
}
async function fastExport(segs,name){
 if(window.__nestEditing&&window.__nestEditing()){flash('Save or close nested timeline first');return false}
 if(!window.Mp4Muxer && !(await ensureMp4Muxer())) return false;
if(!(window.VideoEncoder&&window.AudioEncoder&&window.AudioData&&window.VideoFrame&&window.Mp4Muxer&&window.OfflineAudioContext))return false;
try{commit()}catch(e){}
// Decode lazily only for export: opening a project must not wait on audio.
for(const g of segs){try{await ensureAudioReady(g.s)}catch(e){}}
if(segs.some(g=>(g.s.au&&!g.s.auD)||(g.s.au2&&!g.s.au2D)||(g.s.au3&&!g.s.au3D)||(g.s.fx||[]).some(c=>!c.b)))return false;
const SR=48000,hasA=segs.some(g=>g.s.auD||g.s.au2D||g.s.au3D||(g.s.fx||[]).some(c=>c.b)||(g.s._sceneScript&&g.s._sceneScript.audioCues&&g.s._sceneScript.audioCues.length));let vc='';
for(const c of['avc1.640028','avc1.42001f']){try{const r=await VideoEncoder.isConfigSupported({codec:c,width:W,height:H,bitrate:W*H>1e6?12e6:6e6,framerate:24});if(r.supported){vc=c;break}}catch(e){}}
if(!vc)return false;
if(hasA){try{const r=await AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:SR,numberOfChannels:2,bitrate:128000});if(!r.supported)return false}catch(e){return false}}
busy=true;const keep=LM;let fail=null;
try{
const T0=[],DU=[];let tot=0,total=0;
segs.forEach(g=>{let d=0;for(let i=g.a;i<=g.b;i++){d+=g.s.frames[i].h/(g.s.fps||12);total++}T0.push(tot);DU.push(d);tot+=d});
const mux=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width:W,height:H},...(hasA?{audio:{codec:'aac',numberOfChannels:2,sampleRate:SR}}:{}),fastStart:'in-memory',firstTimestampBehavior:'offset'});
if(hasA){$('info').textContent='Mixing audio...';
const AM=window.AvaAudioMix;
if(!AM||!AM.renderOfflineMix) throw new Error('shared audio mixdown unavailable');
const mix=await AM.renderOfflineMix(segs.map(g=>({s:g.s,a:g.a,b:g.b})),{sampleRate:SR});
if(!mix||!mix.length) throw new Error('audio mixdown empty');
const aenc=new AudioEncoder({output:(c,m)=>mux.addAudioChunk(c,m),error:e=>{fail=e}});aenc.configure({codec:'mp4a.40.2',sampleRate:SR,numberOfChannels:2,bitrate:128000});
const L=mix.getChannelData(0),R=mix.getChannelData(1),N=mix.length;
for(let p=0;p<N;p+=SR){const n=Math.min(SR,N-p),d=new Float32Array(n*2);d.set(L.subarray(p,p+n),0);d.set(R.subarray(p,p+n),n);aenc.encode(new AudioData({format:'f32-planar',sampleRate:SR,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(p/SR*1e6),data:d}))}
await aenc.flush();if(fail)throw fail}
const venc=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error:e=>{fail=e}});venc.configure({codec:vc,width:W,height:H,bitrate:W*H>1e6?12e6:6e6,framerate:24});
const c2=mk(),x=c2.getContext('2d');let t=0,n=0;
const sampleTotal=segs.reduce((sum,g)=>{const fps=g.s.fps||12;const dur=(window.AvaTimeline&&window.AvaTimeline.rangeDuration)?window.AvaTimeline.rangeDuration(g.s.frames,fps,g.a,g.b):g.s.frames.slice(g.a,g.b+1).reduce((m,f)=>m+Math.max(1,+f.h||1)/fps,0);return sum+Math.max(1,Math.ceil(dur*fps));},0);
for(const g of segs){LM=g.s.LM;const fps=g.s.fps||12;const dur=(window.AvaTimeline&&window.AvaTimeline.rangeDuration)?window.AvaTimeline.rangeDuration(g.s.frames,fps,g.a,g.b):g.s.frames.slice(g.a,g.b+1).reduce((m,f)=>m+Math.max(1,+f.h||1)/fps,0);const steps=Math.max(1,Math.ceil(dur*fps));
for(let step=0;step<steps;step++){const sec=Math.min(dur, step/fps);const d=Math.min(1/fps, Math.max(1/fps/100, dur-sec));const smp=(window.AvaRender&&window.AvaRender.sampleAtTime)?window.AvaRender.sampleAtTime(g.s.frames,sec,fps,g.a,g.b):((window.AvaTimeline&&window.AvaTimeline.frameAtTime)?window.AvaTimeline.frameAtTime(g.s.frames,sec,fps,g.a,g.b):{index:Math.min(g.b,g.a+Math.floor(sec*fps)),tFloat:Math.min(g.b,g.a+sec*fps)});const fi=Math.max(g.a,Math.min(g.b,smp.index|0));const f=g.s.frames[fi];if(window.AvaRender&&window.AvaRender.renderFrame)window.AvaRender.renderFrame(x,g.s,g.s.frames,smp.tFloat,{bg:g.s.bg,cameras:(g.s.cam||g.s.cameraTimeline||[]),caps:g.s.caps,flashes:g.s.flashes||[],mode:'video-export'});else camDraw(x,f,g.s.bg,camAt(smp.tFloat,g.s.cam),g.s.caps,smp.tFloat,g.s.flashes||[]);const vf=new VideoFrame(c2,{timestamp:Math.round(t*1e6),duration:Math.round(d*1e6)});venc.encode(vf,{keyFrame:n%48==0});vf.close();t+=d;n++;
if(venc.encodeQueueSize>8||n%6==0){$('info').textContent='Encoding '+Math.round(n/sampleTotal*100)+'%';await new Promise(r=>setTimeout(r,0))}if(fail)throw fail}}
await venc.flush();if(fail)throw fail;mux.finalize();
const blob=new Blob([mux.target.buffer],{type:'video/mp4'}),v=document.createElement('video');v.src=URL.createObjectURL(blob);v.controls=true;v.loop=true;v.autoplay=true;v.muted=true;
show(v,'Exported at full speed as MP4 ('+total+' frames, '+tot.toFixed(1)+' s).',{b:blob,n:name});return true
}catch(e){$('info').textContent='Fast export not available here; recording in real time';return false}finally{LM=keep;if(typeof ensureSceneAudio==='function')ensureSceneAudio(SC[si]);busy=false;sync()}}
let DLP;
function _downloadShim(){return{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename||'file';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}}}
const useDL=()=>DLP||(DLP=(window.claude&&window.claude.use?window.claude.use('downloads').then(d=>d||_downloadShim()).catch(()=>_downloadShim()):Promise.resolve(_downloadShim())));

const VERSION_MAX=10;
function _versionStatus(msg, isErr){
  try{
    const el=document.getElementById('svStatus');
    if(el){ el.textContent=msg||''; el.style.color=isErr?'#ff8a80':'#9fd3ff'; el.dataset.err=isErr?'1':'0'; }
  }catch(_){}
}
window.__versionStatus=_versionStatus;
function _versionMetaRead(v){
  try{
    const m=localStorage.getItem('fb.vm'+v);
    if(m){ const o=JSON.parse(m); if(o&&typeof o==='object') return o; }
  }catch(_){}
  try{
    const raw=localStorage.getItem('fb.v'+v);
    if(!raw) return null;
    const o=JSON.parse(raw);
    if(!o||typeof o!=='object') return null;
    const sc=Array.isArray(o.data&&o.data.scenes)?o.data.scenes:null;
    const si=+o.si||0;
    const fr=(sc&&sc[si]&&Array.isArray(sc[si].frames))?sc[si].frames.length:0;
    return {ts:o.ts||0,n:o.n||'',v:o.v||v,si,note:o.note||'',scenes:sc?sc.length:0,frames:o.frames||fr,bytes:raw.length};
  }catch(_){ return null; }
}
function _versionExistingKeys(limit){
  const out=[];
  try{
    const vs=Number(localStorage.getItem('fb.version')||0);
    const hi=Math.max(vs,limit||0);
    for(let i=1;i<=hi;i++){ if(localStorage.getItem('fb.v'+i)!=null||localStorage.getItem('fb.vm'+i)!=null) out.push(i); }
  }catch(_){}
  return out;
}
window.__versionHistory=function(){
  try{
    const keys=_versionExistingKeys();
    const out=[];
    for(let i=keys.length-1;i>=0;i--){ const m=_versionMetaRead(keys[i]); if(m) out.push(m); }
    return out;
  }catch(_){ return []; }
};
function _saveVersionSnapshot(packed, opts){
  opts=opts||{};
  const removed=[];
  try{
    if(!packed||typeof packed!=='object') return {ok:false,error:'empty'};
    const keys=_versionExistingKeys();
    let vs=Number(localStorage.getItem('fb.version')||0);
    if(!Number.isFinite(vs)||vs<0) vs=0;
    vs=Math.max(vs,(keys.length?keys[keys.length-1]:0))+1;
    const sc=Array.isArray(SC)?SC.length:0;
    const frames=(SC[si]&&SC[si].frames)?SC[si].frames.length:0;
    const om=(opts.meta&&typeof opts.meta==='object')?opts.meta:{};
    const msi=(om.si!=null&&Number.isFinite(+om.si))?Math.max(0,+om.si):si;
    const meta={
      ts:(om.ts!=null&&Number.isFinite(+om.ts))?+om.ts:Date.now(),
      n:String(om.n!=null?om.n:(((SC[msi]||SC[si]||{}).n)||'scene')),
      v:vs, si:msi, note:String(opts.note||'').slice(0,120),
      scenes:(om.scenes!=null&&Number.isFinite(+om.scenes))?Math.max(0,+om.scenes):sc,
      frames:(om.frames!=null&&Number.isFinite(+om.frames))?Math.max(0,+om.frames):frames,
      version:(packed&&packed.v)||3
    };
    let json;
    try{ json=JSON.stringify(Object.assign({},meta,{data:packed})); }
    catch(e){ _versionStatus('Snapshot failed: project could not be serialized', true); return {ok:false,error:'serialize'}; }
    meta.bytes=json.length;
    const payloadKey='fb.v'+vs, metaKey='fb.vm'+vs;
    const pruneOne=()=>{
      let oldest=null;
      try{
        const cur=_versionExistingKeys(vs).filter(k=>k!==vs).sort((a,b)=>a-b);
        for(const k of cur){ if(localStorage.getItem('fb.v'+k)!=null){ oldest=k; break; } }
        if(oldest==null) return false;
        const raw=localStorage.getItem('fb.v'+oldest);
        const mraw=localStorage.getItem('fb.vm'+oldest);
        removed.push({k:oldest, raw, mraw});
        localStorage.removeItem('fb.v'+oldest);
        localStorage.removeItem('fb.vm'+oldest);
        return true;
      }catch(_){ return false; }
    };
    const restoreRemoved=()=>{
      for(let i=removed.length-1;i>=0;i--){
        const r=removed[i];
        try{ if(r.raw!=null) localStorage.setItem('fb.v'+r.k, r.raw); }catch(_){}
        try{ if(r.mraw!=null) localStorage.setItem('fb.vm'+r.k, r.mraw); }catch(_){}
      }
      removed.length=0;
    };
    let stored=false, lastErr=null;
    for(let attempt=0;attempt<=4;attempt++){
      try{ localStorage.setItem(payloadKey, json); stored=true; break; }
      catch(e){ lastErr=e; if(attempt===4) break; if(!pruneOne()) break; }
    }
    if(!stored){
      restoreRemoved();
      _versionStatus('Snapshot failed: browser storage is full', true);
      return {ok:false,error:(lastErr&&lastErr.name)||'quota'};
    }
    try{ localStorage.setItem(metaKey, JSON.stringify(meta)); }catch(_){}
    try{ localStorage.setItem('fb.version', String(vs)); }catch(_){}
    // Retain at most VERSION_MAX snapshots, pruning the oldest payloads.
    const keep=_versionExistingKeys(vs).filter(k=>k!==vs).sort((a,b)=>a-b);
    while(keep.length>=VERSION_MAX){
      const old=keep.shift();
      try{ localStorage.removeItem('fb.v'+old); }catch(_){}
      try{ localStorage.removeItem('fb.vm'+old); }catch(_){}
    }
    removed.length=0;
    if(typeof window.__refreshVersionHistory==='function') window.__refreshVersionHistory();
    if(opts.status!==false) _versionStatus('Snapshot V'+vs+' saved'+(meta.note?' ('+meta.note+')':''));
    return {ok:true,v:vs,meta};
  }catch(e){
    try{
      for(let i=removed.length-1;i>=0;i--){ const r=removed[i]; try{ if(r.raw!=null) localStorage.setItem('fb.v'+r.k, r.raw); }catch(_){} try{ if(r.mraw!=null) localStorage.setItem('fb.vm'+r.k, r.mraw); }catch(_){} }
    }catch(_){}
    console.warn('version snapshot failed', e);
    _versionStatus('Snapshot failed', true);
    return {ok:false,error:String((e&&e.message)||e)};
  }
}
window.__saveVersionSnapshot=_saveVersionSnapshot;
window.__snapshotNow=async function(note){
  try{
    if(typeof pre==='function'&&pre()) return {ok:false,error:'busy'};
    if(typeof packAsync!=='function'){ _versionStatus('Snapshot unavailable', true); return {ok:false,error:'unavailable'}; }
    const p=await packAsync();
    return await _saveVersionSnapshot(p,{note:note||''});
  }catch(e){ console.warn('snapshot now failed', e); _versionStatus('Snapshot failed', true); return {ok:false,error:String((e&&e.message)||e)}; }
};
window.__recoverVersion=async function(v){
  try{
    v=Number(v);
    const raw=localStorage.getItem('fb.v'+v);
    if(!raw){ _versionStatus('Version V'+v+' not found', true); flash('Version not found'); return {ok:false,error:'not-found'}; }
    const snap=JSON.parse(raw);
    if(!snap||!snap.data){ _versionStatus('Version V'+v+' is empty or damaged', true); flash('Version snapshot is empty'); return {ok:false,error:'empty'}; }
    let safetyV=null;
    try{
      if(typeof packAsync==='function'){
        const cur=await packAsync();
        const r=await _saveVersionSnapshot(cur,{note:'Before recovering V'+v,status:false});
        if(r&&r.ok) safetyV=r.v;
      }
    }catch(_){}
    await unpack(snap.data);
    _versionStatus('Recovered V'+v+(safetyV?' (previous state saved as V'+safetyV+')':''));
    flash('Recovered version V'+v);
    return {ok:true,v,safetyV};
  }catch(e){ console.warn(e); _versionStatus('Could not recover version V'+v, true); flash('Could not recover version'); return {ok:false,error:String((e&&e.message)||e)}; }
};
window.__deleteVersion=function(v){
  try{
    v=Number(v);
    if(!v) return false;
    const had=localStorage.getItem('fb.v'+v)!=null||localStorage.getItem('fb.vm'+v)!=null;
    try{ localStorage.removeItem('fb.v'+v); }catch(_){}
    try{ localStorage.removeItem('fb.vm'+v); }catch(_){}
    if(window.__selectedVersion===v) window.__selectedVersion=0;
    if(typeof window.__refreshVersionHistory==='function') window.__refreshVersionHistory();
    if(had) _versionStatus('Deleted V'+v);
    return had;
  }catch(e){ console.warn(e); return false; }
};
window.__clearVersionHistory=function(){
  try{
    const keys=_versionExistingKeys();
    for(const k of keys){
      try{ localStorage.removeItem('fb.v'+k); }catch(_){}
      try{ localStorage.removeItem('fb.vm'+k); }catch(_){}
    }
    try{ localStorage.removeItem('fb.version'); }catch(_){}
    window.__selectedVersion=0;
    if(typeof window.__refreshVersionHistory==='function') window.__refreshVersionHistory();
    _versionStatus('Version history cleared');
    flash('Version history cleared');
  }catch(e){ console.warn(e); }
};

/* Queue 40 pass 2: snapshot notes, archive export/import. */
window.__renameVersion=function(v,note){
  try{
    v=Number(v);
    if(!v||!Number.isFinite(v)) return {ok:false,error:'bad-version'};
    const raw=localStorage.getItem('fb.v'+v);
    const meta=_versionMetaRead(v);
    if(raw==null && !meta) return {ok:false,error:'not-found'};
    const clean=String(note==null?'':note).replace(/[\r\n]+/g,' ').trim().slice(0,120);
    const m=Object.assign({},meta||{v}, {v, note:clean});
    try{ localStorage.setItem('fb.vm'+v, JSON.stringify(m)); }
    catch(e){ _versionStatus('Could not save note for V'+v+': browser storage is full', true); return {ok:false,error:'quota'}; }
    if(raw!=null){
      try{
        const o=JSON.parse(raw);
        if(o&&typeof o==='object'){
          o.note=clean;
          try{ localStorage.setItem('fb.v'+v, JSON.stringify(o)); }catch(_){ /* metadata note still updated */ }
        }
      }catch(_){ }
    }
    if(typeof window.__refreshVersionHistory==='function') window.__refreshVersionHistory();
    _versionStatus(clean?'Note saved for V'+v:'Note cleared for V'+v);
    return {ok:true,v,note:clean};
  }catch(e){
    console.warn('rename version failed', e);
    _versionStatus('Could not save snapshot note', true);
    return {ok:false,error:String((e&&e.message)||e)};
  }
};
window.__exportVersion=function(v){
  try{
    v=Number(v);
    if(!v||!Number.isFinite(v)) return {ok:false,error:'bad-version'};
    const raw=localStorage.getItem('fb.v'+v);
    if(raw==null) return {ok:false,error:'not-found'};
    const snap=JSON.parse(raw);
    if(!snap||typeof snap!=='object'||!snap.data) return {ok:false,error:'empty'};
    const meta=_versionMetaRead(v)||{};
    const item={
      ts:snap.ts||meta.ts||Date.now(),
      n:snap.n||meta.n||'scene',
      si:(snap.si==null?(meta.si||0):snap.si),
      note:(meta.note!=null?meta.note:snap.note)||'',
      scenes:meta.scenes||0,
      frames:meta.frames||0,
      bytes:raw.length,
      data:snap.data
    };
    const archive={format:'flipbook-snapshots',version:1,exportedAt:Date.now(),snapshots:[item]};
    _versionStatus('Exported V'+v+' snapshot');
    return {ok:true,v,filename:'flipbook-snapshot-v'+v+'.json',archive};
  }catch(e){
    console.warn('export version failed', e);
    _versionStatus('Could not export snapshot V'+v, true);
    return {ok:false,error:String((e&&e.message)||e)};
  }
};
window.__importVersionArchive=function(input){
  try{
    let obj=input;
    if(typeof input==='string'){
      try{ obj=JSON.parse(input); }catch(_){ _versionStatus('Import failed: not valid JSON', true); return {ok:false,error:'invalid-json'}; }
    }
    if(!obj||typeof obj!=='object'||!Array.isArray(obj.snapshots)){
      _versionStatus('Import failed: not a Flipbook snapshot archive', true);
      return {ok:false,error:'invalid-archive'};
    }
    const items=obj.snapshots.slice(0,20);
    const versions=[]; let failed=0;
    for(const it of items){
      if(!it||typeof it!=='object'||!it.data||typeof it.data!=='object'){ failed++; continue; }
      const sd=it.data;
      const scs=Array.isArray(sd.scenes)?sd.scenes:[];
      const osi=Math.max(0,Math.floor(+(it.si!=null?it.si:(sd.si||0))||0));
      const s0=scs[osi]||scs[0]||null;
      const meta={
        ts:(it.ts!=null&&Number.isFinite(+it.ts))?+it.ts:Date.now(),
        n:String(it.n||(s0&&s0.n)||'scene'),
        si:osi,
        scenes:scs.length,
        frames:(it.frames!=null&&Number.isFinite(+it.frames))?+it.frames:(s0&&Array.isArray(s0.frames)?s0.frames.length:0)
      };
      const r=_saveVersionSnapshot(sd,{note:String(it.note||'').slice(0,120),status:false,meta});
      if(r&&r.ok) versions.push(r.v); else failed++;
    }
    if(typeof window.__refreshVersionHistory==='function') window.__refreshVersionHistory();
    if(!versions.length){
      _versionStatus(failed?'Import failed: snapshot could not be stored (browser storage may be full)':'Import failed: archive has no snapshots', true);
      return {ok:false,error:'empty',imported:0,versions:[],failed};
    }
    _versionStatus('Imported '+versions.length+' snapshot'+(versions.length===1?'':'s')+(versions.length?' as V'+versions.join(', V'):'')+(failed?' ('+failed+' skipped)':''));
    return {ok:true,imported:versions.length,versions,failed};
  }catch(e){
    console.warn('import version archive failed', e);
    _versionStatus('Import failed: '+(e&&e.message||e), true);
    return {ok:false,error:String((e&&e.message)||e)};
  }
};

const bu=d=>{const[h,b]=d.split(','),m=h.match(/:(.*?);/)[1],bin=atob(b),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return URL.createObjectURL(new Blob([a],{type:m}))};
$('psv').onclick=async()=>{if(pre())return;if(window.__nestEditing&&window.__nestEditing()){flash('Save or exit symbol edit before saving the project');return}const dl=await useDL();if(!dl){$('info').textContent='Saving files is not available in this view';return}$('info').textContent='Preparing project…';const p=await packAsync();p.v=3;p.format='flipbook';p.library=window.AvaProjectSchema?window.AvaProjectSchema.collectLibrary(SC):p.library;p.scenes.forEach((s,i)=>{s.d1=SC[i].d1||0;s.d2=SC[i].d2||0;s.d3=SC[i].d3||0;s.auD=SC[i].auD||'';s.au2D=SC[i].au2D||'';s.au3D=SC[i].au3D||'';s.fx=(SC[i].fx||[]).map(c=>({n:c.n,f:c.f,v:c.v,d:c.d,dur:fxDuration(c),...(c.fadeIn>0?{fadeIn:+c.fadeIn}:{}),...(c.fadeOut>0?{fadeOut:+c.fadeOut}:{})}))});try{_saveVersionSnapshot(p);}catch(_){ }try{const _nm=((SC[si]&&SC[si].n)||'my-animation').trim().replace(/[\\/:*?"<>|]+/g,'_').replace(/\s+/g,'-').slice(0,60)||'my-animation';await dl.save({filename:_nm+'.flipbook.json',data:new Blob([JSON.stringify(p)],{type:'application/json'})});$('info').textContent='Project saved'}catch(e){$('info').textContent=e&&e.code=='declined'?'Save cancelled':'Could not save the project'}};
{const b=$('pop');b.onclick=()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Replace current project?';setTimeout(()=>{b.dataset.a='';b.textContent='Open project'},3000);return}b.dataset.a='';b.textContent='Open project';$('pif').click()}}
async function _openProjectFile(f){
  if(!f||pre())return;
  busy=true;$('info').textContent='Opening project...';
  try{
    clearTimeout(st);if(typeof _saveTok!=='undefined')_saveTok++;
    let r;
    try{ r=JSON.parse(await f.text()); }
    catch(_){ if(typeof flash==='function')flash('Not valid JSON: choose a .flipbook.json project file'); $('info').textContent='Could not open file: it is not valid JSON. Pick a saved Flipbook project (.flipbook.json).'; return; }
    if(!r||typeof r!=='object'||Array.isArray(r)){ $('info').textContent='Could not open file: a Flipbook project must be a JSON object.'; return; }
    const _isRigSpec=!!(r.joints&&typeof r.joints==='object'&&Array.isArray(r.render_order));
    const _isRigAnim=(Array.isArray(r.local_walk_cycle_keyframes_24f)&&r.local_walk_cycle_keyframes_24f.length>0)||(Array.isArray(r.timeline_keyframes)&&r.timeline_keyframes.length>0);
    const _isViral=(typeof _viralIsSpec==='function'&&_viralIsSpec(r));
    const _looksPoseLib=!!((r.poseLibrary&&typeof r.poseLibrary==='object')||(r.presets&&typeof r.presets==='object'&&!Array.isArray(r.presets)));
    const _looksProject=Array.isArray(r.scenes)||Array.isArray(r.frames)||(r.joints&&typeof r.joints==='object')||_isRigSpec||_isRigAnim||_isViral||_looksPoseLib;
    if(!_looksProject){
      if(typeof flash==='function')flash('Unrecognized file: expected a Flipbook project, scene script, rig spec, or pose library');
      $('info').textContent='Could not open file: it is not a Flipbook project (no scenes or frames found).';
      return;
    }
    if(_looksPoseLib && !_isRigSpec && !_isRigAnim && !_isViral && typeof importPoseLibraryObject==='function' && !(Array.isArray(r.scenes)&&r.scenes.length) && !(Array.isArray(r.frames)&&r.frames.length)){
      const rr=importPoseLibraryObject(r); const total=(rr&&rr.total)!=null?rr.total:rr; const extra=(rr&&rr.synthesized)?(' ('+rr.synthesized+' missing pose ref(s) auto-added)'):''; $('info').textContent='Imported '+total+' pose preset(s)'+extra+'. Select a Rig layer, then click a pose.'; return;
    }
    if(_looksPoseLib && !_isRigSpec && !_isRigAnim && !_isViral && !(Array.isArray(r.scenes)&&r.scenes.length) && !(Array.isArray(r.frames)&&r.frames.length)){ $('info').textContent='This is a pose-library JSON. Use Rig panel > Import poses.'; return; }
    if(!_isRigSpec&&!_isRigAnim&&!_isViral&&window.AvaProjectSchema){
      const _pre=window.AvaProjectSchema.prepare(r);
      if(!_pre.ok){ const msg='Could not open project: '+_pre.errors.join(' '); if(typeof flash==='function')flash(msg); $('info').textContent=msg; return; }
      r=_pre.project;
    }
    await unpack(r);sync();$('info').textContent='Project opened';scheduleWave();
  }catch(x){
    console.error(x);
    const _msg=(x&&x.code==='SCHEMA'&&x.schemaErrors&&x.schemaErrors.length)?('Could not open project: '+x.schemaErrors.join(' ')):'Could not open file: it is not a valid Flipbook project.';
    if(typeof flash==='function')flash(_msg); $('info').textContent=_msg; try{sync()}catch(_){}
  }
  finally{busy=false}
}
$('pif').onchange=async e=>{const f=e.target.files[0];e.target.value='';await _openProjectFile(f)};
window.__openProjectFile=_openProjectFile;
/* Drag-and-drop: JSON project/pose files open/import; images import as props. */
(function(){
  function _isJsonFile(f){ if(!f) return false; const n=(f.name||'').toLowerCase(); return n.endsWith('.json')||f.type==='application/json'; }
  function _isImageFile(f){ return !!(f && ((f.type||'').startsWith('image/')||/\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(f.name||''))); }
  async function _dropFiles(fileList){
    const files=[...fileList||[]]; if(!files.length) return;
    const json=files.find(_isJsonFile);
    if(json){ await _openProjectFile(json); const rest=files.filter(f=>f!==json&&_isImageFile(f)); if(rest.length&&typeof _importPropFiles==='function') await _importPropFiles(rest); return; }
    const imgs=files.filter(_isImageFile);
    if(imgs.length){ if(typeof _importPropFiles==='function'){ await _importPropFiles(imgs); } else { $('info').textContent='Image import is not available here.'; } return; }
  }
  window.addEventListener('dragover',e=>{ const dt=e.dataTransfer; if(!dt||![...dt.types||[]].includes('Files')) return; const files=[...dt.items||[]]; const has=files.some(it=>it.kind==='file' && (/json|image\//.test(it.type)||true)); if(has){ e.preventDefault(); dt.dropEffect='copy'; } });
  window.addEventListener('drop',e=>{ const dt=e.dataTransfer; if(!dt||!dt.files||!dt.files.length) return; const files=[...dt.files]; const json=files.find(_isJsonFile); const imgs=files.filter(_isImageFile); if(!json && !imgs.length) return; e.preventDefault(); _dropFiles(files).catch(err=>{ console.error(err); $('info').textContent='Could not import dropped file'; }); });
})();
let REF=null,CAPS=[],MS=[null,null,null,null],PROPS=[],PSEL=-1,FX=[],TK={}; // Transform Keyframes per layer
const capEase=t=>1-Math.pow(1-t,3);
const capPop=t=>{const c=1.70158,c3=c+1,p=t-1;return 1+c3*p*p*p+c*p*p};
function capMotion(k,i,K){
  const type=k.an||'';
  if(!type)return {a:1,dy:0,s:1};
  const len=Math.max(1,k.b-k.a+1),n=Math.max(1,Math.min(len,parseInt(k.af,10)||6));
  const cl=v=>Math.max(0,Math.min(1,v));
  const tin=cl((i-k.a+1)/n),tout=cl((k.b-i+1)/n),e=capEase(tin);
  if(type==='fadeIn')return {a:tin,dy:0,s:1};
  if(type==='fadeOut')return {a:tout,dy:0,s:1};
  if(type==='fade')return {a:Math.min(tin,tout),dy:0,s:1};
  if(type==='slide')return {a:e,dy:(1-e)*Math.max(14,30*K),s:1};
  if(type==='pop')return {a:e,dy:0,s:.85+.15*capPop(tin)};
  return {a:1,dy:0,s:1};
}
function capDraw(t,caps,i){
  const fi=(typeof i==='number'&&isFinite(i))?i:0;
  const c=(caps||[]).filter(k=>fi>=k.a&&fi<k.b+1);
  if(!c.length)return;
  t.save();
  const K=Math.min(W,H)/540;
  t.font='600 '+34*K+'px "IBM Plex Sans",system-ui,sans-serif';
  t.textBaseline='bottom';t.lineJoin='round';
  let y=H-34*K;
  for(const k of c.reverse()){
    const align=k.al||'center',style=k.st||'solid',margin=34*K;
    const x=align==='left'?margin:(align==='right'?W-margin:W/2);
    const maxW=align==='left'||align==='right'?W-margin*2:W-120*K;
    t.textAlign=align==='left'?'left':(align==='right'?'right':'center');
    const L=[];let ln='';
    for(const w of (k.t||'').split(' ')){
      const q=ln?ln+' '+w:w;
      if(t.measureText(q).width>maxW&&ln){L.push(ln);ln=w}else ln=q
    }
    L.push(ln||'');
    const m=capMotion(k,fi,K);
    t.save();
    t.globalAlpha*=m.a;
    if(m.dy||m.s!==1){t.translate(x,y+m.dy);t.scale(m.s,m.s);t.translate(-x,-y)}
    if(style==='ghost'){t.lineWidth=2.5*K;t.strokeStyle='rgba(230,242,255,.95)';t.fillStyle='rgba(255,255,255,.18)'}
    else{t.lineWidth=7*K;t.strokeStyle='#000c';t.fillStyle='#fff'}
    for(let j=L.length-1;j>=0;j--){t.strokeText(L[j],x,y);t.fillText(L[j],x,y);y-=42*K}
    y-=8*K;
    t.restore();
  }
  t.restore()
}
$('rib').onclick=()=>$('rif').click();
$('rif').onchange=e=>{const f=e.target.files[0];if(!f)return;if(window.__procBlock&&window.__procBlock()){e.target.value='';return}const r=new FileReader();r.onload=()=>{const i=new Image();i.onload=()=>{const c=mk(),x=c.getContext('2d'),k=Math.min(W/i.width,H/i.height);x.drawImage(i,(W-i.width*k)/2,(H-i.height*k)/2,i.width*k,i.height*k);REF=c;if(window.__fwSetRefT)window.__fwSetRefT(null);sync()};i.src=r.result};r.readAsDataURL(f);e.target.value=''};
$('rir').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;REF=null;if(window.__fwSetRefT)window.__fwSetRefT(null);sync()};$('rop').oninput=()=>render();
$('cpa').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;const t=$('cpt').value.trim();if(!t||pre())return;const af=Math.max(1,Math.min(120,parseInt($('caf').value,10)||6));CAPS.push({a:cur.f,b:cur.f+Math.max(1,+$('cpn').value|0)-1,t,al:($('cpl')&&$('cpl').value)||'left',st:($('cps')&&$('cps').value)||'ghost',an:($('ca')&&$('ca').value)||'',af});$('cpt').value='';sync()};
$('cpr').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(pre())return;CAPS=CAPS.filter(k=>!(cur.f>=k.a&&cur.f<=k.b));sync()};
let CAM=[];
function camEaseVal(){const el=$('ce'); if(!el) return 0; if(el.value==='custom'){ const n=(id,d)=>{const e=$(id); const v=e?+e.value:d; return Number.isFinite(v)?v:d;}; return {type:'cubic-bezier',x1:Math.max(0,Math.min(1,n('ceX1',0.42))),y1:n('ceY1',0),x2:Math.max(0,Math.min(1,n('ceX2',0.58))),y2:n('ceY2',1)}; } return +el.value||0;}
function camAt(i,cams=CAM,skip){const _cam3=(k)=>({rx:+(k&&k.rx)||0,ry:+(k&&k.ry)||0,persp:(k&&k.persp!=null)?+k.persp:800});const _cam3Lerp=()=>{if(!cams||!cams.length)return {rx:0,ry:0,persp:800};let a=null,b=null;for(const k of cams){if(k.f<=i)a=k;if(k.f>=i&&!b)b=k}if(!a)a=cams[0];if(!b||a===b)return _cam3(a);const t=(i-a.f)/(b.f-a.f);const m=(a.e!=null?a.e:camEaseVal());const ee=(typeof m==='object'&&window.AvaTimeline&&window.AvaTimeline.evalEase)?window.AvaTimeline.evalEase(t,m):(m===1?t*t*(3-2*t):m===2?1-(1-t)*(1-t):m===3?(t<1?0:1):t);const A=_cam3(a),B=_cam3(b);return {rx:A.rx+(B.rx-A.rx)*ee,ry:A.ry+(B.ry-A.ry)*ee,persp:A.persp+(B.persp-A.persp)*ee};};const _with3=(r)=>{if(!r||typeof r!=='object')return r;if(r.rx!=null&&r.ry!=null&&r.persp!=null)return r;const ex=_cam3Lerp();if(r.rx==null)r.rx=ex.rx;if(r.ry==null)r.ry=ex.ry;if(r.persp==null)r.persp=ex.persp;return r;};if(window.AvaRender&&window.AvaRender.cameraAt){const r=window.AvaRender.cameraAt(null,i,{cameras:cams,skipUpgrade:!!skip}); if(r) return _with3(Object.assign({},r));}if(!skip&&window.__upgradeCam){const u=window.__upgradeCam(i,cams);if(u)return _with3(Object.assign({},u))}if(typeof INTERP_MODE!=='undefined' && INTERP_MODE==='stepped'){if(!cams||!cams.length)return null;let a=null;for(const k of cams){if(+k.f<=i)a=k}if(!a)a=cams[0];return {x:+a.x,y:+a.y,z:+a.z,a:+a.a||0,tint:a.tint,attachedLayer:a.attachedLayer,..._cam3(a)};}if(window.AvaTimeline&&window.AvaTimeline.sampleCameraKeys){const s=window.AvaTimeline.sampleCameraKeys(cams,i,camEaseVal());if(s){const base=Object.assign({},s);const a=cams.find(k=>+k.f<=i)||cams[0]||{};if(base.rx==null)base.rx=+(a.rx||0);if(base.ry==null)base.ry=+(a.ry||0);if(base.persp==null)base.persp=(a.persp!=null?+a.persp:800);return base}}if(!cams||!cams.length)return null;let a=null,b=null;for(const k of cams){if(k.f<=i)a=k;if(k.f>=i&&!b)b=k}if(!a)a=cams[0];if(!b||a===b)return {x:a.x,y:a.y,z:a.z,a:a.a||0,..._cam3(a)};const t=(i-a.f)/(b.f-a.f);const m=(a.e!=null?a.e:camEaseVal());const ee=(typeof m==='object'&&window.AvaTimeline&&window.AvaTimeline.evalEase)?window.AvaTimeline.evalEase(t,m):(m===1?t*t*(3-2*t):m===2?1-(1-t)*(1-t):m===3?(t<1?0:1):t);const A=_cam3(a),B=_cam3(b);return{x:a.x+(b.x-a.x)*ee,y:a.y+(b.y-a.y)*ee,z:a.z+(b.z-a.z)*ee,a:(a.a||0)+(((b.a||0)-(a.a||0))*ee),rx:A.rx+(B.rx-A.rx)*ee,ry:A.ry+(B.ry-A.ry)*ee,persp:A.persp+(B.persp-A.persp)*ee};}
function camDraw(t,fr,bgc,cam,caps,i,flashes){
  const _rf=window._renderFrame;
  window._renderFrame=(typeof i==='number'&&isFinite(i))?Math.floor(i):(typeof cur!=='undefined'?cur.f:0);
  const _tf=(typeof i==='number'&&isFinite(i))?i:((typeof cur!=='undefined'&&cur)?cur.f:0);
  const _R=window.AvaRender;
  if(cam && _R && _R.cameraIs3D && _R.cameraIs3D(cam) && typeof document!=='undefined'){
    // True 3D camera plane: render the 2D cammed stage to an offscreen buffer, then
    // project it through camera RotX/RotY + perspective with a textured grid.
    const tmp=document.createElement('canvas'); tmp.width=W; tmp.height=H;
    const t2=tmp.getContext('2d');
    t2.save(); t2.translate(W/2,H/2); t2.rotate(((cam.a||0)*Math.PI)/180); t2.scale(cam.z||1,cam.z||1); t2.translate(-cam.x,-cam.y);
    if(bgc&&bgc!=='transparent'){ t2.fillStyle=bgc; t2.fillRect(-W,-H,W*3,H*3); }
    compose(fr,t2,{tFloat:typeof i==='number'?i:undefined, export:true, cam:cam||null});
    if(window.__upgradeDraw&&t2.draw) window.__upgradeDraw(t2,i);
    t2.restore();
    t.save();
    if(bgc&&bgc!=='transparent'){ t.fillStyle=bgc; t.fillRect(0,0,W,H); }
    const N=8, cw=tmp.width/N, ch=tmp.height/N;
    const proj=(x,y)=>_R.projectCameraPoint(cam,x,y,W,H);
    const tri=window.drawTexturedTriangle||drawTexturedTriangle;
    let drew=false;
    if(typeof tri==='function'){
      try{
        for(let gy=0;gy<N;gy++) for(let gx=0;gx<N;gx++){
          const x0=gx*cw,y0=gy*ch,x1=x0+cw,y1=y0+ch;
          const p00=proj(x0,y0),p10=proj(x1,y0),p11=proj(x1,y1),p01=proj(x0,y1);
          tri(t,tmp,x0,y0,x1,y0,x0,y1,p00.x,p00.y,p10.x,p10.y,p01.x,p01.y);
          tri(t,tmp,x1,y0,x1,y1,x0,y1,p10.x,p10.y,p11.x,p11.y,p01.x,p01.y);
        }
        drew=true;
      }catch(_){ drew=false; }
    }
    if(!drew){ try{ t.drawImage(tmp,0,0); }catch(_){} }
    t.restore();
    if(caps)capDraw(t,caps,i); drawFlash(t,i,flashes); renderAvaFx(t);
    window._renderFrame=_rf;
    return;
  }
  t.save();if(cam){t.translate(W/2,H/2);t.rotate(((cam.a||0)*Math.PI)/180);t.scale(cam.z,cam.z);t.translate(-cam.x,-cam.y)} if(bgc&&bgc!=='transparent'){t.fillStyle=bgc;t.fillRect(-W,-H,W*3,H*3);} else if(bgc!=='transparent'){ /* no bg */ } compose(fr,t,{tFloat:typeof i==='number'?i:undefined, export:true, cam:cam||null});if(window.__upgradeDraw)t.draw&&window.__upgradeDraw(t,i);t.restore();if(caps)capDraw(t,caps,i);drawFlash(t,i,flashes); renderAvaFx(t); window._renderFrame=_rf;
}
function camUI(){const c=camAt(cur.f)||{x:W/2,y:H/2,z:1,rx:0,ry:0,persp:800};$('cmx').value=Math.round(c.x);$('cmy').value=Math.round(c.y);$('cmz').value=Math.round(c.z*100);$('cma').value=Math.round(c.a||0);if($('cmrx'))$('cmrx').value=Math.round(+c.rx||0);if($('cmry'))$('cmry').value=Math.round(+c.ry||0);if($('cmpersp'))$('cmpersp').value=Math.round(c.persp==null?800:+c.persp)}
const nv=(id,d)=>{const v=parseFloat($(id).value);return isNaN(v)?d:v};
$('cks').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(pre())return;const _ce=camEaseVal();const k={f:cur.f,x:nv('cmx',W/2),y:nv('cmy',H/2),z:Math.min(8,Math.max(.2,nv('cmz',100)/100)),a:nv('cma',0),rx:nv('cmrx',0),ry:nv('cmry',0),persp:Math.min(4000,Math.max(120,nv('cmpersp',800))),e:_ce};const apply=()=>{CAM=CAM.filter(q=>q.f!=k.f);CAM.push(k);CAM.sort((a,b)=>a.f-b.f)};if(window.__timelineEdit)window.__timelineEdit('Set camera key',apply);else apply();sync()};
if(typeof document!=='undefined'){
  ['cmx','cmy','cmz','cma','cmrx','cmry','cmpersp'].forEach(id=>{
    const el=document.getElementById(id); if(!el||el.dataset.camAk==='1')return; el.dataset.camAk='1';
    el.addEventListener('input',()=>{
      if(window.__procBlock&&window.__procBlock())return;
      if(typeof cur==='undefined'||!cur)return;
      const hasKey=Array.isArray(CAM)&&CAM.some(q=>q&&+q.f===+cur.f);
      const auto=!!(window.__autoKeyOn&&window.__autoKeyOn());
      if(auto||hasKey){ const btn=document.getElementById('cks'); if(btn&&btn.onclick) btn.onclick(); }
    });
  });
}
$('ckr').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(pre())return;const apply=()=>{CAM=CAM.filter(q=>q.f!=cur.f)};if(window.__timelineEdit)window.__timelineEdit('Remove camera key',apply);else apply();sync()};
$('ckc').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(pre())return;const apply=()=>{CAM=[]};if(window.__timelineEdit)window.__timelineEdit('Clear camera keys',apply);else apply();sync()};

function updateCamStatus(){
  const el=document.getElementById('camStatus'); if(!el) return;
  const keys=Array.isArray(CAM)?CAM.slice().sort((a,b)=>a.f-b.f):[];
  const at=keys.find(k=>+k.f===+cur.f);
  if(!keys.length){ el.textContent='Camera: no keys.'; return; }
  el.textContent='Camera: '+keys.length+' key'+(keys.length>1?'s':'')+(at?' · key on frame '+(cur.f+1):' · no key on frame '+(cur.f+1))+'.';
}
window.__updateCamStatus=updateCamStatus;
$('camPrev').onclick=()=>{if(pre())return;const keys=(Array.isArray(CAM)?CAM:[]).map(k=>+k.f).filter(Number.isFinite).sort((a,b)=>a-b); if(!keys.length){flash('No camera keys');return;} let t=null; for(let i=keys.length-1;i>=0;i--) if(keys[i]<cur.f){t=keys[i];break;} if(t==null) t=keys[keys.length-1]; if(window.__timelineGoFrame) window.__timelineGoFrame(t+1); else {cur.f=t; sync();}}
$('camNext').onclick=()=>{if(pre())return;const keys=(Array.isArray(CAM)?CAM:[]).map(k=>+k.f).filter(Number.isFinite).sort((a,b)=>a-b); if(!keys.length){flash('No camera keys');return;} let t=null; for(let i=0;i<keys.length;i++) if(keys[i]>cur.f){t=keys[i];break;} if(t==null) t=keys[0]; if(window.__timelineGoFrame) window.__timelineGoFrame(t+1); else {cur.f=t; sync();}}
function drawEasePreview(){
  const c=$('easePreview'); if(!c) return;
  const x=c.getContext('2d'), w=c.width,h=c.height, pad=10;
  x.clearRect(0,0,w,h);
  x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--panel2')||'#2c353f';
  x.fillRect(0,0,w,h);
  const mv=camEaseVal();
  const ease=(t)=> (typeof mv==='object'&&window.AvaTimeline&&window.AvaTimeline.evalEase)?window.AvaTimeline.evalEase(t,mv):(mv===1? t*t*(3-2*t) : mv===2? 1-(1-t)*(1-t) : mv===3? (t<1?0:1) : t);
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
  const lab=$('easeLabel'); if(lab) {
    const name = (typeof mv==='object'&&mv&&mv.type==='cubic-bezier') ? ('Custom cubic ('+mv.x1+','+mv.y1+','+mv.x2+','+mv.y2+')') : (labels[mv]||mv);
    lab.textContent='Easing preview: '+name;
  }
}
if($('ce')) $('ce').addEventListener('change', ()=>{ const box=$('ceCustom'); if(box) box.style.display = ($('ce').value==='custom')?'inline-flex':'none'; drawEasePreview(); }); const _ceb=$('ceCustom'); if(_ceb) _ceb.style.display = ($('ce')&&$('ce').value==='custom')?'inline-flex':'none'; ['ceX1','ceY1','ceX2','ceY2'].forEach(id=>{ const e=$(id); if(e){ e.addEventListener('input', drawEasePreview); e.addEventListener('change', drawEasePreview);} });
setTimeout(drawEasePreview,0);
function tkb(){if(window.__procBlock&&window.__procBlock())return;if(pre())return;const L=+$('tkl').value;if(L<1||L>LM.length)return flash('Invalid layer'); const c=frames[cur.f]&&frames[cur.f].c[L];if(!c)return flash('No layer at this frame'); const apply=()=>{const t=c._t||[1,0,0,1,0,0]; TK[L]=TK[L]||[]; TK[L].push({f:cur.f,...t}); TK[L].sort((a,b)=>a.f-b.f)};if(window.__timelineEdit)window.__timelineEdit('Set layer key',apply);else apply(); save(); flash('Keyframe set at frame '+(cur.f+1)); sync()};
function tkr(){if(window.__procBlock&&window.__procBlock())return;if(pre())return;const L=+$('tkl').value;if(L<1||L>LM.length)return flash('Invalid layer');const apply=()=>{TK[L]=TK[L]||[]; TK[L]=TK[L].filter(q=>q.f!=cur.f)};if(window.__timelineEdit)window.__timelineEdit('Remove layer key',apply);else apply(); save(); flash('Keyframe removed'); sync()};
function tkc(){if(window.__procBlock&&window.__procBlock())return;if(pre())return;const apply=()=>{TK={}};if(window.__timelineEdit)window.__timelineEdit('Clear layer keys',apply);else apply(); save(); flash('All keyframes cleared'); sync()};
$('tkb').onclick=tkb;$('tkr').onclick=tkr;$('tkc').onclick=tkc;
