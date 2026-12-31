$('hitF').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}
  if(pre())return; const _wfB=window.__wsBefore&&window.__wsBefore(); const f=clone(frames[cur.f]); const arr=[f,f,f]; frames.splice(cur.f+1,0,...arr); if(window.__timelineFramesInsert)window.__timelineFramesInsert(cur.f+1,3,cur.f); hist=[]; go(cur.f+1); if(window.__wsCommit)window.__wsCommit(_wfB,'Hit-freeze frames'); flash('Hit-freeze: 3 hold frames added');
};
// Pre-load built-in UI stamps into props for quick use
(async()=>{for(const s of UI_STAMPS){try{const img=await imgN('data:image/svg+xml;utf8,'+encodeURIComponent(s.svg)); if(!PROPS.find(p=>p.n===s.n&&p.builtin)) PROPS.push({n:s.n,c:img,builtin:1});}catch(e){}} if(PSEL<0&&PROPS.length)PSEL=0; propUI();})();

/* frames */
const go=(i)=>{if(i<0||i>=frames.length)return;cur.f=i;sync()};
$('plh').onclick=async()=>{
  if(busy)return;if(playing)stop();
  if(window.__transportMode==='scrub'){
    if(window.__auditionState&&window.__auditionState.active){ if(window.__stopAudition) window.__stopAudition(); if(typeof flash==='function') flash('Scrub audition stopped'); return; }
    const loop=!!(document.getElementById('auditionLoop')&&document.getElementById('auditionLoop').checked);
    const ok=window.__startAudition?await window.__startAudition({mode:'scrub',loop,source:'play-from-here',fromHere:true}):false;
    if(ok&&typeof flash==='function') flash('Scrub audition '+(loop?'looping':'playing')+' audio only from playhead');
    return;
  }
  try{ if(window.__auditionState&&window.__auditionState.active&&window.__stopAudition) window.__stopAudition(true); }catch(_){ }
  await ensureAudioReady(SC[si]);
  if((SC[si].fx||[]).some(c=>c.d)||(SC[si]._sceneScript&&SC[si]._sceneScript.audioCues&&SC[si]._sceneScript.audioCues.length))try{await acx()}catch(e){}
  if(playing||busy)return;
  playing=true;$('pl').textContent='Stop';$('pl').classList.remove('on');
  const r=_playRange();if(cur.f<r.a||cur.f>r.b)cur.f=r.a;
  _playStartSec=_timeOfFrame(cur.f);_playStartPerf=performance.now();_playLastFrame=-1;window.__viralPrevT=null;
  playAud(_absTimeOfFrame(cur.f));playFx(_absTimeOfFrame(cur.f),frames,+$('fps').value||12,SC[si].fx||FX);
  _playRaf=requestAnimationFrame(tick);
};
$('onT').onchange=e=>{ $('on').value = e.target.checked ? Math.max(1,+$('on').value||1) : 0; render(); };
$('scrub').oninput=e=>{ if(playing)stop(); const i=Math.min(frames.length-1, Math.max(0, (+e.target.value||1)-1)); cur.f=i; sync(); if(window.__audScrubPreview) window.__audScrubPreview(); };
$('fa').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}const _wfB=window.__wsBefore&&window.__wsBefore();frames.splice(cur.f+1,0,newFrame());if(window.__timelineFramesInsert)window.__timelineFramesInsert(cur.f+1,1);hist=[];go(cur.f+1);window.__wsCommit&&window.__wsCommit(_wfB,'New frame')};
$('fd').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}const _wfB=window.__wsBefore&&window.__wsBefore();const n=clone(frames[cur.f]);frames.splice(cur.f+1,0,n);if(window.__timelineFramesInsert)window.__timelineFramesInsert(cur.f+1,1,cur.f);hist=[];go(cur.f+1);window.__wsCommit&&window.__wsCommit(_wfB,'Duplicate frame')};
$('fx').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}const _fsel=(typeof window.__frameSelIndices==='function')?window.__frameSelIndices():[];if(_fsel.length){if(typeof window.__removeFramesAtIndices==='function') window.__removeFramesAtIndices(_fsel);return;}if(frames.length<2)return;const _wfB=window.__wsBefore&&window.__wsBefore();frames.splice(cur.f,1);if(window.__timelineFramesDelete)window.__timelineFramesDelete(cur.f);hist=[];cur.f=Math.min(cur.f,frames.length-1);sync();window.__wsCommit&&window.__wsCommit(_wfB,'Delete frame')};
$('fl').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}const i=cur.f;if(i<1)return;const _wfB=window.__wsBefore&&window.__wsBefore();[frames[i-1],frames[i]]=[frames[i],frames[i-1]];if(window.__timelineFramesSwap)window.__timelineFramesSwap(i-1,i);hist=[];go(i-1);window.__wsCommit&&window.__wsCommit(_wfB,'Move frame left')};
$('fr2').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}const i=cur.f;if(i>=frames.length-1)return;const _wfB=window.__wsBefore&&window.__wsBefore();[frames[i+1],frames[i]]=[frames[i],frames[i+1]];if(window.__timelineFramesSwap)window.__timelineFramesSwap(i,i+1);hist=[];go(i+1);window.__wsCommit&&window.__wsCommit(_wfB,'Move frame right')};
(function(){const hold=function(d,label){if(window.__procBlock&&window.__procBlock())return;const run=function(){frames[cur.f].h=Math.max(1,Math.min(12,(+frames[cur.f].h||1)+d));buildTL();if(typeof save==='function')save()};if(window.__wsRun)window.__wsRun(label,run);else run()};$('h1').onclick=()=>hold(1,'Hold +');$('h0').onclick=()=>hold(-1,'Hold -')})();
$('pv').onclick=()=>go(cur.f-1);$('nx').onclick=()=>go(cur.f+1);$('on').onchange=render;$('fps').onchange=()=>{const s=SC[si];const a=s&&s._sceneScript;if(a){if(+$('fps').value!==a.fps){$('fps').value=a.fps;flash('FPS is fixed by the scene script ('+a.fps+' fps)')}return}if(window._sceneIsProcedural&&window._sceneIsProcedural()){if(s)$('fps').value=s.fps||+$('fps').value||12;if(window.__procSceneWarn)window.__procSceneWarn();return}buildTL()};
$('bgc').oninput=e=>{if(window.__procBlock&&window.__procBlock()){const s=SC[si];if(s)$('bgc').value=s.bg||bg;return}bg=e.target.value;sync()};
/* layers */
$('la').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}if(window.__timelineLayerRemap)window.__timelineLayerRemap(cur.l+1,1);if(window.__upgradeRemap)window.__upgradeRemap(cur.l+1,1);LM.splice(cur.l+1,0,{n:'Layer '+(LM.length+1),v:1,o:1,blend:'source-over',blur:0,chroma:0,sat:100,hue:0,bri:100,con:100,depth:1});frames.forEach(f=>{f.c.splice(cur.l+1,0,mk());if(f.rig){const nr={};for(const k in f.rig){const ki=+k;nr[ki>=cur.l+1?ki+1:ki]=f.rig[k]}f.rig=nr}});cur.l++;hist=[];sync()};

$('ldup').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}
  if(pre()) return;
  const src=LM[cur.l]; if(!src) return;
  const ni=cur.l+1;
  if(window.__timelineLayerRemap)window.__timelineLayerRemap(ni,1);
  if(window.__upgradeRemap)window.__upgradeRemap(ni,1);
  const copy=JSON.parse(JSON.stringify(src));
  copy.n=(src.n||'Layer')+' copy';
  copy.rig = src.rig ? JSON.parse(JSON.stringify(src.rig)) : (src.rig||null);
  LM.splice(ni,0,copy);
  frames.forEach(f=>{
    const scv=(f.c&&f.c[cur.l])?f.c[cur.l]:mk();
    const c=mk(); c.getContext('2d').drawImage(scv,0,0); if(scv._t) c._t=[...scv._t];
    f.c.splice(ni,0,c);
    if(f.v){ const nv={}; for(const k in f.v){ const ki=+k; nv[ki>=ni?ki+1:ki]=JSON.parse(JSON.stringify(f.v[k])); } if(f.v[cur.l]) nv[ni]=JSON.parse(JSON.stringify(f.v[cur.l])); f.v=nv; }
    if(f.rig){ const nr={}; for(const k in f.rig){ const ki=+k; nr[ki>=ni?ki+1:ki]=JSON.parse(JSON.stringify(f.rig[k])); } if(f.rig[cur.l]) nr[ni]=JSON.parse(JSON.stringify(f.rig[cur.l])); f.rig=nr; }
  });
  // remap parent/mask refs
  LM.forEach((m,i)=>{ if(m.parent!=null && m.parent>=ni) m.parent++; if(m.mask!=null && m.mask>=ni) m.mask++; if(m.group!=null && m.group>=ni) m.group++; });
  // duplicate timeline track if present (timeline indices already remapped)
  try{
    const sc=SC[si];
    if(sc && sc.layerTimeline && sc.layerTimeline[cur.l]){
      sc.layerTimeline[ni]=JSON.parse(JSON.stringify(sc.layerTimeline[cur.l]));
    }
  }catch(e){}
  cur.l=ni; hist=[]; sync(); flash('Layer duplicated');
};
$('lr').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}const nRig=LM.filter(m=>(m.type==='rig'||m.type==='bone')).length;const r=defRig(1);const dx=nRig===0?0:(nRig%2===1?1:-1)*Math.ceil(nRig/2)*Math.min(W,H)*0.18;for(const k in r.j)r.j[k].x+=dx;const L={n:'Rig '+(nRig+1),v:1,o:1,type:'rig',rig:r,glow:0,glowC:'#7df9ff'};if(window.__timelineLayerRemap)window.__timelineLayerRemap(cur.l+1,1);if(window.__upgradeRemap)window.__upgradeRemap(cur.l+1,1);LM.splice(cur.l+1,0,L);frames.forEach(f=>{f.c.splice(cur.l+1,0,mk());if(!f.rig)f.rig={};const nr={};for(const k in f.rig){const ki=+k;nr[ki>=cur.l+1?ki+1:ki]=f.rig[k]}f.rig=nr;f.rig[cur.l+1]=rigCopy(r)});cur.l++;hist=[];sync();setTool('move');window.dismissEmptyHint&&window.dismissEmptyHint();flash('Rig layer added ('+(nRig+1)+' total). Drag joints; use Move/Rotate/Scale for whole rig.')};

$('lf').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}if(window.__timelineLayerRemap)window.__timelineLayerRemap(cur.l+1,1);if(window.__upgradeRemap)window.__upgradeRemap(cur.l+1,1);LM.splice(cur.l+1,0,{n:'Folder '+(LM.filter(m=>m.type==='folder').length+1),v:1,o:1,type:'folder',open:true,blend:'source-over',blur:0,chroma:0,sat:100,hue:0,bri:100,con:100,depth:1});frames.forEach(f=>{f.c.splice(cur.l+1,0,mk());if(f.rig){const nr={};for(const k in f.rig){const ki=+k;nr[ki>=cur.l+1?ki+1:ki]=f.rig[k]}f.rig=nr}});cur.l++;hist=[];sync();flash('Folder layer added')};

$('lmask').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}if(window.__timelineLayerRemap)window.__timelineLayerRemap(cur.l+1,1);if(window.__upgradeRemap)window.__upgradeRemap(cur.l+1,1);LM.splice(cur.l+1,0,{n:'Mask '+(LM.filter(m=>m&&m.maskRole).length+1),v:1,o:1,type:'mask',maskRole:true,blend:'source-over',blur:0,chroma:0,sat:100,hue:0,bri:100,con:100,depth:1});frames.forEach(f=>{f.c.splice(cur.l+1,0,mk());if(f.rig){const nr={};for(const k in f.rig){const ki=+k;nr[ki>=cur.l+1?ki+1:ki]=f.rig[k]}f.rig=nr}});cur.l++;hist=[];sync();flash('Mask layer added (draw mask shape, then set a layer\'s Live mask to this layer)')};
$('ld').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}if(pre()||LM.length<2)return;const wasRig=isRig(cur.l),name=LM[cur.l]?.n||('Layer '+(cur.l+1)),L=cur.l;LM.splice(L,1);if(window.__timelineLayerRemap)window.__timelineLayerRemap(L,-1);if(window.__upgradeRemap)window.__upgradeRemap(L,-1);frames.forEach(f=>{f.c.splice(L,1);if(f.rig){const nr={};for(const k in f.rig){const ki=+k;if(ki===L)continue;nr[ki>L?ki-1:ki]=f.rig[k]}f.rig=nr}});const nt={};for(const k in TK){const ki=+k;if(ki===L)continue;nt[ki>L?ki-1:ki]=TK[k]}TK=nt;cur.l=Math.max(0,Math.min(L,LM.length-1));hist=[];sync();flash((wasRig?'Rig':'Layer')+' deleted: '+name)};
const swapL=d=>{if(window.__procBlock&&window.__procBlock())return;if(pre())return;const a=cur.l,b=a+d;if(b<0||b>=LM.length)return;markAllThumbs();[LM[a],LM[b]]=[LM[b],LM[a]];if(window.__timelineLayerSwap)window.__timelineLayerSwap(a,b);if(window.__upgradeSwap)window.__upgradeSwap(a,b);frames.forEach(f=>{[f.c[a],f.c[b]]=[f.c[b],f.c[a]];if(f.rig){const ra=f.rig[a],rb=f.rig[b];if(ra===undefined)delete f.rig[b];else f.rig[b]=ra; if(rb===undefined)delete f.rig[a];else f.rig[a]=rb}});cur.l=b;hist=[];sync()};
$('lu').onclick=()=>swapL(1);$('lo').onclick=()=>swapL(-1);
$('lshow').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;LM.forEach(m=>m.v=1);buildLY();render();save();};
$('lhide').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;LM.forEach(m=>m.v=0);if(LM[cur.l])LM[cur.l].v=1;buildLY();render();save();};
/* playback */
let _playRaf=0,_playStartPerf=0,_playStartSec=0,_playLastFrame=-1;
function _playRange(){ const a=LO(), b=HI(); return {a:Math.max(0,Math.min(a,b)), b:Math.max(a,b)}; }
function _frameAtPlayTime(sec){
  const r=_playRange(), fps=+$('fps').value||12;
  if(window.AvaTimeline && window.AvaTimeline.frameAtTime) return window.AvaTimeline.frameAtTime(frames, sec, fps, r.a, r.b);
  // fallback: hold-stepped
  let t=0; for(let i=r.a;i<=r.b;i++){ const d=Math.max(1,+(frames[i]?.h||1))/fps; if(sec < t+d || i===r.b){ const local=Math.max(0,sec-t); return {index:i,tFloat:i+Math.min(.999999,local/d),duration:0,atEnd:i===r.b&&sec>=t+d}; } t+=d; }
  return {index:r.b,tFloat:r.b+.999999,duration:t,atEnd:true};
}
function _timeOfFrame(i, fromStart){
  const r=_playRange(), fps=+$('fps').value||12;
  const start = fromStart ? 0 : r.a;
  if(window.AvaTimeline && window.AvaTimeline.timeOfFrame) return window.AvaTimeline.timeOfFrame(frames,i,fps,start);
  if(fromStart && typeof tOf==='function') return tOf(i);
  // fallback relative to range start
  let t=0; for(let k=r.a;k<i&&k<frames.length;k++) t+=Math.max(1,+(frames[k]?.h||1))/fps; return t;
}
function _absTimeOfFrame(i){ return _timeOfFrame(i,true); }
/* change scene-script playback speed without jumping the clock mid-play */
window.__setViralSpeed=function(v){ v=+v>0?+v:1; const now=performance.now(); if(typeof playing!=='undefined'&&playing){ const old=window.__viralPlaySpeed||1; const elapsed=Math.max(0,(now-_playStartPerf)/1000)*old; _playStartSec+=elapsed; _playStartPerf=now; window.__viralPrevT=null; } window.__viralPlaySpeed=v; };
/* jump to a frame while keeping playback running (scene-script dock buttons) */
window.__viralJumpTo=function(idx){ idx=Math.max(0,Math.min(frames.length-1,Math.round(+idx||0))); if(typeof playing!=='undefined'&&playing){ const r=_playRange(); if(idx>=r.a&&idx<=r.b){ _playStartSec=_timeOfFrame(idx); _playStartPerf=performance.now(); window.__viralPrevT=null; _playLastFrame=-1; cur.f=idx; if(typeof sync==='function')sync(); return; } if(typeof stop==='function')stop(); } if(typeof cur!=='undefined'){ cur.f=idx; if(typeof sync==='function')sync(); } };
function stop(){playing=false;clearTimeout(timer);if(_playRaf){cancelAnimationFrame(_playRaf);_playRaf=0;}adt.forEach(clearTimeout);aud.pause();aud2.pause();aud3.pause();stopFx();try{if(window.__stopAudition)window.__stopAudition(true);}catch(_){}window.__viralPrevT=null;try{if(window.__syncTransportUI)window.__syncTransportUI();else{$('pl').textContent=(window.__transportMode==='scrub'?'Audition':'Play');$('pl').classList.add('on');}}catch(_){}sync()}
function _stepRigPropForFrame(fi){
  const f=frames[fi]; if(!f) return;
  const rp=f&&f.rig&&f.rig[cur.l]; const pp=rp&&rp.prop;
  if(pp&&pp.released){if(!pp.init){pp.pos=pp.pos||{x:0,y:0};pp.v=pp.v||{x:0,y:0};pp.rotSpin=pp.rotSpin||0;pp.t=pp.t||0;pp.init=true;}pp.t=(pp.t||0)+1; const mp=window.AvAMotionPaths; if(mp && pp.arc){ const tt=Math.min(1, pp.t/24); const arc=mp.parabolicArc(tt, pp.arc.x0, pp.arc.y0, pp.arc.x1, pp.arc.y1, pp.arc.h); pp.pos.x=arc.x; pp.pos.y=arc.y; pp.rotSpin=(pp.rotSpin||0)+(pp.spin||0); } else { pp.pos.x+=(pp.v.x||0); pp.pos.y+=(pp.v.y||0); pp.v.y+=(pp.gravity||0.6); pp.rotSpin+=(pp.spin||0)*Math.PI/180; } }
}
function tick(ts){
  if(!playing)return;
  const fps=+$('fps').value||12;
  const r=_playRange();
  if(_playStartPerf==null) _playStartPerf=ts||performance.now();
  const now = (typeof ts==='number'?ts:performance.now());
  const _vsp=(SC[si]&&SC[si]._sceneScript)?(window.__viralPlaySpeed||1):1;
  let sec = _playStartSec + Math.max(0,(now-_playStartPerf)/1000) * _vsp;
  let s=_frameAtPlayTime(sec);
  if(s.atEnd && sec >= (s.duration||0) - 0.0005){
    if(!$('lp').checked && !window.__loopRegionMode) { cur.f=r.b; sync(); return stop(); }
    // loop: restart at range start
    const dur = s.duration || (window.AvaTimeline&&window.AvaTimeline.rangeDuration?window.AvaTimeline.rangeDuration(frames,fps,r.a,r.b):0);
    if(dur>0) sec = sec % dur;
    _playStartPerf = now; _playStartSec = sec;
    window.__viralPrevT=null;
    playAud(_absTimeOfFrame(r.a)); playFx(_absTimeOfFrame(r.a),frames,fps,SC[si].fx||FX);
    _playLastFrame = -1;
    s=_frameAtPlayTime(sec);
  }
  if(SC[si]&&SC[si]._sceneScript&&typeof _viralCueTick==='function'){
    const anim=SC[si]._sceneScript,dur=anim.total/anim.fps;
    const rangeOff=Math.min(dur,_absTimeOfFrame(r.a));
    const curFilmT=Math.min(dur,rangeOff+sec);
    const prevT=window.__viralPrevT==null?(curFilmT-0.05):window.__viralPrevT;
    if(curFilmT>=prevT){const from=Math.max(prevT,curFilmT-0.5);try{_viralCueTick(anim,from,curFilmT)}catch(e){}}
    window.__viralPrevT=curFilmT;
  }
  const fi = Math.max(0, Math.min(frames.length-1, s.index|0));
  if(fi!==_playLastFrame){ _stepRigPropForFrame(fi); _playLastFrame=fi; }
  cur.f = fi;
  const f=frames[fi];
  if(window.AvaRender&&window.AvaRender.renderFrame)window.AvaRender.renderFrame(cx,SC[si],frames,s.tFloat,{bg:bg,cameras:CAM,caps:CAPS,flashes:SC[si].flashes||FLASHES,mode:'preview-playback'});else camDraw(cx,f,bg,camAt(s.tFloat),CAPS,s.tFloat,SC[si].flashes||FLASHES);
  if(directorCoach)directorCoach.renderGuideOverlay(cx);
  document.querySelectorAll('.fr').forEach((d,i)=>d.classList.toggle('cur',i==cur.f));
  if(window.__timelineOnPlaybackTick)window.__timelineOnPlaybackTick();
  _playRaf=requestAnimationFrame(tick);
}
$('pl').onclick=async()=>{
  if(busy)return;
  if(playing)return stop();
  if(window.__transportMode==='scrub'){
    if(window.__auditionState&&window.__auditionState.active){ if(window.__stopAudition) window.__stopAudition(); if(typeof flash==='function') flash('Scrub audition stopped'); return; }
    const loop=!!(document.getElementById('auditionLoop')&&document.getElementById('auditionLoop').checked);
    const ok=window.__startAudition?await window.__startAudition({mode:'scrub',loop,source:'transport'}):false;
    if(ok&&typeof flash==='function') flash('Scrub audition '+(loop?'looping':'playing')+' audio only (all tracks)');
    return;
  }
  try{ if(window.__auditionState&&window.__auditionState.active&&window.__stopAudition) window.__stopAudition(true); }catch(_){ }
  await ensureAudioReady(SC[si]);
  if((SC[si].fx||[]).some(c=>c.d)||(SC[si]._sceneScript&&SC[si]._sceneScript.audioCues&&SC[si]._sceneScript.audioCues.length))try{await acx()}catch(e){}
  if(playing||busy)return;
  playing=true;$('pl').textContent='Stop';$('pl').classList.remove('on');
  const r=_playRange();if(cur.f<r.a||cur.f>r.b)cur.f=r.a;
  _playStartSec=_timeOfFrame(cur.f);_playStartPerf=performance.now();_playLastFrame=-1;window.__viralPrevT=null;
  playAud(_absTimeOfFrame(cur.f));playFx(_absTimeOfFrame(cur.f),frames,+$('fps').value||12,SC[si].fx||FX);
  _playRaf=requestAnimationFrame(tick);
};
/* export */
const modal=$('modal'),mb=$('mb');modal.onclick=e=>{if(e.target==modal){modal.style.display='none';mb.innerHTML=''}};
function show(el,note,file){mb.innerHTML='';const p=document.createElement('div');p.textContent=note;mb.append(el,p);
if(file){const bt=document.createElement('button');bt.textContent='Save file';bt.onclick=async()=>{const dl=await useDL();if(!dl){p.textContent='Saving files is not available in this view. Right-click or long-press to save.';return}try{await dl.save({filename:file.n.includes('.')?file.n:file.n+(file.b.type.includes('mp4')?'.mp4':'.webm'),data:file.b});p.textContent='Saved.'}catch(e){p.textContent=e&&e.code=='declined'?'Save cancelled.':'Could not save: '+((e&&e.message)||'error')}};mb.append(bt)}
modal.style.display='flex'}


const USER_MANUAL_VERSION='2026-12-31.233';
const USER_MANUAL_SECTIONS=[
  {t:'Common tasks (quick answers)',items:[
    ['Move only one object when many objects are on screen','YES. Best method: put that object on its own layer. If it is already drawn with others on the same layer, choose Lasso (A), draw around the object, and release; the app cuts that selection into a new layer and switches to Move. Then select that new layer in Layers list and animate it using Move/Rotate/Scale, Tween active layer, Layer Transform Keyframes, or Motion path -> Apply Path. Other layers stay in place.'],
    ['If cut picks extra background','Undo (Ctrl/Cmd+Z), then try a tighter lasso, or manually erase/fix on the new/original layer. For clean animation, draw moving objects on separate layers from the start.'],
    ['Animate without moving the whole drawing','Do not animate the shared layer. Select only the object\'s layer (or rig layer) before applying Move/Tween/Motion Path/Transform keyframes.'],
  ]},
  {t:'Start here (quick workflow)',items:[
    ['1) Set canvas / project','Use "Canvas size" + "New at size" for a fresh project (double-click confirm). For an existing project, use "Open project" (.flipbook.json).'],
    ['2) Pick a tool and draw','Choose a tool on the left (Brush/Eraser/Fill/Line/Box/Ellipse/Text/Stamp etc.), pick Color/Size/Smoothing, then draw on the center canvas.'],
    ['3) Animate frame by frame','Use "New frame" or "Duplicate", turn Onion on, move to next frame, and draw changes. Press Play/Space to preview.'],
    ['4) Add motion/polish','Use Camera keys, Layer Transform/Tween, Motion path, Smear/Trail/Hit-freeze, VFX, captions, and audio.'],
    ['5) Export / save','Save project (.flipbook.json) often. Export with "Frame PNG", "Spritesheet", "PNG Seq", "Animated GIF", "APNG", "Alpha video", "Lottie JSON", "Export clip", or "Export film". Use Alpha for transparent PNG, GIF, and APNG exports.'],
    ['Studio bridge status','The header shows a small bridge status indicator. It updates when the studio receives a PING/packet from an allowed helper origin and when it sends ACK/NACK; hover it for the last detail. Native project JSON can be imported with the Import scene button or via a valid bridge packet.']
  ]},
  {t:'Timeline workflow (keys, spans, playback, export)',items:[
    ['Three ways to animate','1) Frame by frame: New/Duplicate frame + Onion skin. 2) Timeline interpolation: set transform keys on a raster layer, then add a Motion/Classic/Shape span between them. 3) Rig pose keys: key the rig at two frames and interpolate the poses.'],
    ['Set a motion span in three steps','Select the raster layer; at the first frame press Set key; at the last frame change Move/Rotate/Scale and press Set key again; then set From/To, Type = Motion, pick Ease and press Add span. Scrub or play between the keys to see the interpolated motion.'],
    ['Hold vs auto interpolation','Auto spans interpolates between adjacent keys. Hold only keeps each key static until the next key. An explicit span interpolates only inside its From/To range and holds outside it, so a long hold frame no longer freezes your tween.'],
    ['Camera keys','Set a camera key at the start and end of a shot, choose Camera easing, then scrub. Camera controls include Centre X/Y, Zoom %, Angle, RotX/RotY (3D camera tilt) and Persp (perspective distance); Set key stores all of them, and with Auto-key on (or on an already-keyed frame) editing a camera field writes/updates that frame’s key. Camera is sampled at fractional frames during playback and export, so pans, zooms and 3D tilts stay smooth. Use ◀ Cam / Cam ▶ to jump between camera keyframes; the camera status line shows key count and whether the current frame has a camera key. In normal edit view (not playing/export), camera keys also show as a subtle path/dot preview on stage and the current camera box remains visible. With Move tool (non-rig layer), drag a camera key dot to reposition that key on stage (undoable).'],
    ['Continuous playback','Play uses a real-time clock: thumbnails still show the current hold frame, but layer motion, camera, and effects are sampled between frames. Hold + / Hold - changes timing without breaking interpolation.'],
    ['Deterministic render/export contract','Preview playback, Frame PNG, Spritesheet, PNG Seq, Export HTML playback, SVG frame/sequence, and video/film export all use the same frame-at-time sampling contract (`AvaRender`, tFloat). A frame/time sample resolves the same frame index, hold timing, camera, and layer timeline state across exports. The editor canvas stays an un-cammed workspace view (camera box is a guide); playback/export renders the camera result.'],
    ['Rig SVG export (vector, partial)','Exporting an SVG frame/sequence emits humanoid/quadruped/bone rig layers as vector SVG geometry (`rigPoseToSVG`: spine/limb curves, feet/hands, head, custom-bone chain, stretched joints) rather than a flat rig PNG. Rig props remain embedded as a transparent PNG image on top of the vector rig; captions/flashes stay raster overlays. Preview, PNG/spritesheet/sequence, HTML playback and video share the canvas drawRig path under the render contract. Verified by scripts/smoke_rig_svg_export.py. Limits: vector SVG mirrors core rig geometry; see the queue 27 pass 2 entry for the SVG filter and motion-smear support and remaining canvas-only effects.'],
    ['Rig SVG effects and motion smear (queue 27 pass 2)','Rig layers exported to SVG/sequence now carry layer FX as SVG filter primitives via `window.AvaRigSVG` (`js/app/53-rig-export-parity.js`): blur (feGaussianBlur), color adjust (saturate/hueRotate/component transfer/invert), glow (multi-pass blur+flood+merge), drop shadow (feDropShadow), tint and advanced color. Supported effects are recorded on the rig group (`data-rig-fx`) with a filter reference; unsupported effects (chroma, bevel, gradient glow) are skipped and reported in `data-rig-fx-unsupported`, and unsupported-only stacks fall back to an unfiltered plain vector rig. Automatic rig motion smear and per-limb velocity blur emit vector trail lines (`data-rig-smear`) derived from the previous frame pose, matching the canvas drawRigSmear geometry/opacity and respecting Auto smear off and limb-only velocity settings. Verified by scripts/test_rig_export_parity.js and scripts/smoke_rig_export_parity_pass2.py. Limits: SVG filters can render slightly differently from canvas across browsers; chroma, bevel, gradient glow and 3D layer projection remain canvas-only; rig prop images and captions/flashes remain raster; general layer velocity raster smear stays canvas-only.'],
    ['Export parity','Clip, film, and fast MP4 exports render at scene FPS with the same time sampling used by playback. Total duration, hold frames, and audio sync are preserved, so what you preview is what you export.']
  ]},
  {t:'Workspace layout (where things are)',items:[
    ['Top bar','Project/file actions, scene controls, export buttons, canvas size, theme, panel toggle, manual, and AI. On small screens it scrolls horizontally.'],
    ['Left tool panel','Drawing/transform tools and tool settings (color, brush size, smoothing, pressure, taper, preset, beam length).'],
    ['Center stage (canvas)','Main drawing area. Mouse/touch/stylus supported. Wheel zooms; Fit resets view.'],
    ['Right side panel','Layers, onion skin/reference/captions/camera/rig/VFX/props/audio/lip-sync/tween controls. On mobile it can be hidden with Panel button and sections can collapse.'],
    ['Bottom timeline','Playback controls, FPS/range, frame actions, audio import buttons, and frame thumbnails.'],
    ['AI panel / Director panel','AI button opens chat assistant (help + safe actions). Director Coach opens a separate planning/checklist panel for scene plans.']
  ]},
  {t:'Top bar buttons (exactly what they do)',items:[
    ['Undo','Undoes the last change (drawing/frame/layer/camera etc.). Shortcut: Ctrl/Cmd+Z.'],
    ['Redo','Redoes an undone change. Shortcut: Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z.'],
    ['Export clip','Exports the current scene only (respects From/To range). Tries fast MP4 export when supported; otherwise records WebM/video via browser recorder. Includes loaded audio tracks when possible.'],
    ['Animated GIF','New. Exports the selected From/To range as an animated GIF89a file using the shared render contract. Dithered 256-color palette (GIF format limit) for better gradients; holds use accumulated centisecond delays for accurate total duration. Alpha checkbox = 1-bit transparency. GIF has no audio; use Save audio WAV sidecar from the export modal.'],
    ['APNG','New. Exports the selected From/To range as an animated PNG (APNG) with full 8-bit alpha and hold timing preserved. Larger than GIF but no 256-color limit. APNG has no audio track; use Save audio WAV sidecar from the export modal.'],
    ['Alpha video','New. Exports a ZIP with a transparent PNG sequence, meta.json (frame timings/holds/labels), optional audio.wav sidecar, and one-click encode-alpha.cmd/.sh scripts. Includes ready FFmpeg commands for true alpha video (WebM VP9 yuva420p or ProRes 4444). Browser clip/film recording stays opaque; this ZIP is the alpha+audio handoff path.'],
    ['Lottie JSON','New. Exports basic Lottie 5.x JSON: vector shapes on pure vector layers become Lottie shape layers (path/fill/stroke/gradient, even-odd holes, variable-width stroke approximation) with basic timeline transform keyframes/camera mapping when available; layers with raster content, rigs, text, masks or effects are baked as embedded PNG image slices with hold-accurate ip/op. Complex filters/masks/blends are preserved by raster baking.'],
    ['Frame PNG','Exports the current frame as a PNG image using the shared render contract (same frame/camera/layer/caption/flash sampling as playback). If Alpha is checked, background is transparent.'],
    ['Spritesheet','Exports the selected frame range (From/To) into one PNG spritesheet grid using the shared per-frame render contract. A Save JSON metadata button is shown after export (grid/holds/timings). If Alpha is checked, background is transparent.'],
    ['PNG Seq','Exports the selected frame range (From/To) as individual PNG files inside a ZIP using the shared per-frame render contract. ZIP now includes meta.json (holds/timings/labels/files, and alpha ffmpeg hints when Alpha is on). If Alpha is checked, frames are transparent.'],
    ['Export HTML (playback runtime)','Exports a standalone HTML playback file for the selected range (flattened frames rendered by the shared contract, with simple play/pause/scrub). When the scene has audio, the range audio mix is rendered offline through the shared mixdown engine and embedded as a WAV data URI; the runtime audio stays in sync with Play/Pause, frame scrubbing and loop wrap, and the footer notes that audio is included. This remains a simple flattened playback; use Interactive HTML for scene/action/component/preloader playback and the JS API.'],
    ['Alpha checkbox','Affects Frame PNG, Spritesheet, PNG Seq, Export HTML, Animated GIF (1-bit) and APNG (full 8-bit). ON = transparent background (no paper fill). OFF = normal paper/background color. Video export does not use the same transparent-alpha workflow (use the Alpha video button for that).'],
    ['Scene dropdown','Selects the active scene. Switching scenes saves current scene state in memory.'],
    ['+ Scene','Creates a new blank scene (default Color/Lines layers, one frame).'],
    ['Copy scene','Duplicates the current scene (layers, frames, camera, audio refs, props/settings tied to scene) and switches to the copy. For a procedural scene-script scene the copy keeps the script live.'],
    ['Rename scene','Renames the current scene.'],
    ['Scene <- / Scene ->','Moves the current scene earlier/later in film order.'],
    ['Delete scene','Deletes current scene (needs a second click to confirm). At least one scene remains.'],
    ['Preview film','Plays all scenes in order in the app (no file export). Press again to stop while previewing.'],
    ['Export film','Exports all scenes in order as one video file. Tries fast MP4 path when supported; falls back to browser recording.'],
    ['Fit','Resets canvas zoom/pan to fit the stage view.'],
    ['Canvas size dropdown','Chooses size for a NEW project (does not resize current drawings). Options include 16:9, HD, Full HD, vertical 9:16, and square.'],
    ['New at size','Starts a new blank project at selected canvas size. Double-click confirm because it clears the current project.'],
    ['Canvas label (e.g. 960x540)','Shows current active canvas size.'],
    ['Save project','Downloads a full project JSON file (.flipbook.json) including scenes/frames/layers/rigs/camera/props/audio data where available.'],
    ['Flash/.fla guidance','Opens the guidance modal explaining Adobe Flash / Animate (.fla, .xfl, .swf) format compatibility, why closed .swf binaries or proprietary .fla files are not executed directly, and recommended export alternatives (SVG sequence, Lottie JSON, interactive HTML playback), plus an XFL/vector JSON scene packet importer.'],
    ['Performance pass (queue 53)','`js/app/45-performance.js` (`window.AvaPerf`) adds device profiling (low/mid/high tier from CPU cores, device memory, Save-Data, coarse pointer, reduced motion; html classes `perf-tier-*`, `perf-touch`, `perf-compact`, `perf-reduced-motion`) with adaptive thumbnail budget/cache caps; an LRU thumbnail snapshot cache (`window.__thumbCacheStats`, `__thumbCacheInvalidate`, `__thumbCacheResetStats`) so unchanged timeline thumbnails draw from cache without recomposing, with precise invalidation from `markThumb(i)` and full invalidation from `markAllThumbs()`; a dirty-rect tracker (`window.__perfDirty`) with rect union/intersection/coalescing and full-canvas fallback; and render/thumb timing metrics (`window.__perfMetrics`, `window.__perfReport`) plus `window.__perfBenchmarkRender(iterations)` and `window.__perfReset()`. Thumbnail paint batches are adaptive per profile (3/7/10 ms), pause while the page is hidden, and resume on visibility. Benchmarks `scripts/benchmark_load.py` and `scripts/benchmark_midrange_android.py` now include `perf`/`bench` data. Limits: main stage still performs full frame composition (no partial dirty-rect stage redraw yet); physical mid-range Android device benchmarking remains manual/proxy; GPU offscreen-canvas tuning outside thumbnail snapshots remains future work.'],
    ['Memory guard (queue 54)','`js/app/46-memory-guard.js` (`window.AvaMemoryGuard`) estimates large-project memory use (canvas pixels, image/audio/font data URLs, buffers, long strings; shared refs counted once, cycles safe) against profile budgets computed from the device profile: low 150 MB, mid 300 MB (400 MB on 6 GB+ devices), high 600 MB. Audio decode now uses a bounded byte-budget LRU cache sized by that budget. Browser hooks: `window.__memoryBudget`, `window.__memoryEstimate(target)`, `window.__memoryReport(target)` (estimate + plan actions + profile + JS heap + thumb/audio cache stats), and `window.__memoryGuardApply({force,keepRatio})` (releases thumbnail cache and trims audio decode cache; warnings when images/canvases/audio are heavy). Large-project benchmark targets (render avg/P95 ms, thumbnail hit rate, open ms, project MB) are checked with `AvaMemoryGuard.evaluateBenchmarkTargets(result)`; `createByteCache` and `createLazyDecoder` provide bounded caches and in-flight-deduped lazy decoding. Limits: estimates are heuristics over live state/JSON (not browser-exact); cache trimming is on-demand (no automatic pressure trigger beyond plan actions) and thumbnails/audio caches are the only caches wired so far.'],
    ['Extensions, command registry and safe macros (queue 55)','`js/app/47-plugin-registry.js` adds `window.AvaPlugins` (alias `window.AvaCommandRegistry`, Node export) plus global `window.__dispatchCommand(id,args,{dryRun})` and `window.__runMacro(nameOrSteps,{dryRun})`. It is a safe command registry: `registerCommand`/`unregisterCommand`/`listCommands`, aliases, parameter schemas (number/string/boolean/json/enum with defaults, required, min/max), events (`ava:command-*`, `ava:macro-*`, `ava:plugin-*`), stats and `dispatch` with structured errors. Built-in `studio.*` commands cover playback/frame/layer/tool/FPS/flash/save/render/undo/redo; `components.add` and `components.addPreset` add validated runtime components to the current scene. Macros use JSON-only declarative steps (`{action:"command",command,args}`, `{action:"wait",ms}`, `{action:"repeat",count,steps}`) with `{{param}}` substitution and caps (200 steps, repeat nesting depth 2, 10 s per wait/30 s total); no eval or `new Function` is used in JSON macro/plugin paths. Legacy `AvaMacroSuite.start/record/stop/play` bridges to `__dispatchCommand` and can save the recording as a named macro. Plugins are JSON manifests (`format:"flipbook-plugin"`, `id`, `commands` with params+macro, `macros`, `componentPresets`) registered/unregistered with rollback on error; function-based command handlers work at runtime but are never exported or persisted. Reusable component presets (`button.play/stop/next`, `slider.value`, `draggable.target` plus plugin presets) are registered, instantiated and added to the scene, so they round-trip in project JSON as normal `components`. Side panel > Extensions & Macros runs commands, adds a chosen reusable component preset to the scene, records/runs/deletes/exports macros, imports/exports JSON and copies API help; plugins/macros/presets persist in browser `localStorage` (`fb.plugins.v1`) separately from project files (added scene components do save with the project). Limits: declarative macro/plugin commands cannot call arbitrary JS; the separate dev-modal JS runner is not part of this safe path; waits/repeats are capped and macros are sequential (no branching/parallel steps); presets are data templates, not scripts.'],
    ['App shell, PWA install, workspace documents and crash backups (queue 56)','`js/app/48-pwa-shell.js` (`window.AvaShell` v1; shared cache rules in `js/shell-cache-policy.js`) plus `manifest.webmanifest`, `sw.js` and icons in `assets/icons/` add an installable offline app shell and a workspace/recovery panel. The Side panel **App, Workspace & Recovery** section shows mode/display-mode, network, service worker, offline cache entries and file-handler support. **Install app / Add to Home Screen** uses the browser install prompt when offered, otherwise explains the browser menu path; **Prepare offline cache** asks the service worker to cache the current app-shell files and **Reload for update** appears when a new worker is waiting. `sw.js` precaches the shell discovered from index.html, serves navigations network-first with the cached shell fallback, serves static assets stale-while-revalidate, and leaves API/non-GET/range requests network-only. Service worker registration and offline caching require http(s) (HTTPS or localhost); opening index.html from file:// works but runs local-only without a service worker. The manifest declares standalone display, icons, shortcuts (`?shellAction=new|open|workspace`) and `.flipbook.json` file handlers; when the browser/OS launches an associated file, `window.launchQueue` opens it through the normal project loader. **Workspace documents** live in browser IndexedDB (`flipbook-shell`, separate from `.flipbook.json` project files): Save current (update active doc), Save copy (new doc from current project), New doc (keeps the outgoing project as a document, clears to a blank project and makes a new doc active), Open (loads a saved document into the editor, auto-saving dirty current edits first), Delete and a document selector. Dirty active documents auto-sync to the workspace about every 15 seconds and on tab hide. **Export workspace** downloads a `flipbook-workspace` JSON archive (documents + backups, up to 40 docs) and **Import workspace** adds valid docs with unique names/ids and validates the format before changing anything. **Crash backups** keep the newest 3 snapshots (manual Backup now with optional note; auto snapshot roughly every 30 seconds while edits are dirty); Restore backup loads the selected snapshot into the editor. A browser-local session marker (`fb.shell.session.v1`) marks the session clean on normal pagehide; after an unexpected exit the panel reports crash recovery and offers the latest backup (normal IndexedDB autosave and Versions snapshots still operate independently). Browser hooks: `window.__shellStatus()`, `__shellInstall()`, `__shellPrepareOffline()`, `__shellCacheStatus()`, `__shellApplyUpdate()`, `__shellOpenText(text,name)`, `__shellOpenFile(file)`, `__shellWorkspace()`, `__shellSaveDoc(opts)`, `__shellNewDoc(name)`, `__shellSwitchDoc(id)`, `__shellDeleteDoc(id)`, `__shellBackupNow(opts)`, `__shellBackups()`, `__shellRestoreBackup(id)`, `__shellRecoveryInfo()`, `__shellExportWorkspace()`, `__shellImportWorkspace(obj)`, `__shellRefresh()`, `__shellAutoTick()`. The optional Electron desktop shell in `desktop/electron/` (staged by `scripts/stage_desktop.js`) loads the same offline app with context isolation, adds native `.flipbook.json` file associations, File > Open Project and File > New Window, and forwards opened files through `window.__desktopShell.onOpenProject`; the Tauri-vs-Electron decision is recorded in `docs/DESKTOP_SHELL_DECISION.md`. Limits: install prompts are browser-controlled; workspace documents/backups are per-origin browser storage (export the workspace archive or save project files for portable backups; clearing site data removes them); backup/session handling is best-effort across multiple tabs; Electron installers are not built or signed by this repo/CI and package signing/auto-update remain manual.'],
    ['Test/manual closure and coverage audit (queue 57)','Queue 57 closes the roadmap with an auditable, honest coverage pass rather than a new feature. `scripts/closure_audit.js` (run with `node scripts/closure_audit.js`, optional `--run-node` / `--write-report`) maps every shipped feature area to its modules, exact manual section markers, AI KB/master keywords, Node tests and Playwright/Python tests; it also checks that every active `js/app` module is loaded by `index.html`, every manifest icon exists, every `scripts/test_*` and `scripts/smoke_*` script is mapped, and that the queue 57 closure docs are present. Its generated report is `docs/QUEUE57_CLOSURE_REPORT.md` (feature coverage matrix, item-by-item Definition checklist and residual-limits backlog). `scripts/smoke_closure_manual_ai.py` covers the closure surfaces not exercised elsewhere: the manual opens at the current version and searches the queue 57 entry, the AI panel answers the PWA/workspace/desktop-shell question from the local KB fallback, Director Coach loads its offline sample plan, and a minimal procedural scene-script JSON opens as a read-only preview with dock/strip before New clears the guard. The final `Definition of top-level / Animate-class` checklist is verified item by item: the interactive runtime/export/import scope and manual/test closure are marked verified in their documented scoped form; vector/symbol/timeline/rigging/text/camera/audio and benchmark/native-packaging items remain partial with explicit limits rather than parity claims. Post-57 residual work is recorded as a separate backlog in `docs/ANIMATE_PARITY_NEXT_PLAN.md`. Verification at closure: `npm run check`, all `scripts/test_*.js`, all `scripts/test_*.py`, all `scripts/smoke_*.py` (the two HTTP performance tests use a local server on port 8123 for the closure run), and the closure audit. Limits: automated coverage is intentionally grouped by feature area and includes pure Node tests, DOM/Playwright smokes over `file://` and localhost, and mocked/offline paths for external AI/Pose Capture/Electron; it is not an exhaustive UI permutation suite, and physical Android benchmarking, signed native installers and live online AI calls remain outside CI.'],
    ['Import file','Top-bar Import file opens a multi-file picker. Images (.png/.jpg/.jpeg/.webp/.svg) become Props/Stamps canvases. Audio (.mp3/.wav/.ogg/.m4a/.aac/.flac) adds an FX clip + audio library entry with decoded duration. Fonts (.ttf/.otf/.woff/.woff2) load in the glyph font loader. Video (.mp4/.webm/.mov/.avi/.mkv) opens in Pose Capture as reference. PSD/PSB imports decode real 8/16/32-bit layers in RGB, grayscale, CMYK and Lab modes (raw/RLE channels, PSD + PSB v2 layer trees, bounds, opacity, visibility, blend, Unicode names, layer masks, clipping groups, hidden layers skipped, merged composite fallback) into scene layers. AI/EPS/PDF extract text (Tj/TJ, hex/escaped literals, FlateDecode streams, ToUnicode CMaps for embedded font codes), fonts, path/image counts, MediaBox and text objects; AI/EPS vector paths become editable vector shapes (fills/strokes/colors/widths) on a new layer. Solution for non-pixel PSD features: Photoshop adjustment/fill layers and linked smart-object sources have no raster pixels or external files in the PSD, so flatten those layers (or copy-paste them into the PSD as pixels) before import; PSD masks with offset bounds are skipped with a warning - crop/apply the mask in Photoshop.'],
    ['Open project','Loads a .flipbook.json project file from your device. It also accepts external scene-script JSON and rig-spec JSON files (static or animated); those open as read-only procedural previews with their own dock below the timeline (see "Scene scripts, rig specs and procedural scenes").'],
    ['New','Starts a new blank project at current size. Double-click confirm because it clears current project.'],
    ['Theme','Toggles light/dark theme.'],
    ['Panel','Shows/hides the right side panel. Useful on phone/tablet.'],
    ['Manual','Opens this master manual (you are here).'],
    ['Web Tools','Opens quick external helper links in a panel: AI Frame Grabber video-to-PNG (https://aiframegrabber.com/video-to-png), Ezgif video-to-PNG (https://ezgif.com/video-to-png), VocalRemover audio cutter (https://vocalremover.org), Ezgif audio cutter (https://ezgif.com), Rendley audio trimmer (https://rendley.com), NAH.Tools extract audio (https://nah.tools/media/extract-audio), Rendi extract audio from video (https://www.rendi.dev/ffmpeg-online/extract-audio-from-video). Use them to prepare frames/audio, then import into Flipbook Studio.'],
    ['AI','Opens/closes AI Assistant panel.']
  ]},
  {t:'Left tools panel (drawing and transform tools)',items:[
    ['Brush (B)','Freehand drawing on the active raster layer. Uses current Color, Size, and Smoothing. A brush-size cursor preview is shown for Brush/Eraser/Spray/Line/Rect/Circle/Curve.'],
    ['Eraser (E)','Erases pixels on raster layers. Eraser mode is controlled in side panel (Normal / Fills only rough / Lines only rough).'],
    ['Fill (G)','Flood-fills a clicked area with current Color. Fill tol (0-255) controls how similar neighboring colors must be to fill (higher = more tolerant). Gap close (0-12 px) expands the fill into small gaps/edges to keep linework closed (default 2): for raster layers it dilates barrier pixels, and for vector layers it bridges small gaps between stroke endpoints. On a layer with vector shapes, clicking inside an existing closed vector shape fills that editable vector shape (solid/gradient can be set in "Vector shapes & SVG"). Clicking elsewhere inside an area enclosed by vector strokes creates a new editable filled vector contour shape (see Vector contour fill). If no closed vector region is found (the area is open to the canvas edge), the click falls back to raster flood-fill.'],
    ['Ink bottle (K)','Applies the ink style to clicked or targeted vector shapes. Use the dedicated Ink bottle panel in "Vector shapes & SVG": Ink mode (Stroke / Fill / Both / Clear fill), Target (Selected / All), Apply ink, Pick style (copies stroke plus solid/gradient fill stops and angle from the selected shape), Clear fill, and Ink tool (K). Style comes from current Color/Size plus Vector shapes stroke controls (Cap/Join/Taper) and Fill type/Color A/Color B/Angle. By default clicking applies to the clicked shape, or to all shapes when the clicked shape is part of a multi-selection; Target Selected applies to the selected shapes and Target All applies to every vector shape on the layer. Each application is one undo step. The legacy "Ink fill" checkbox in tool options stays synchronized with Both in the panel.'],
    ['Object drawing / merge mode (Vector tool, partial)','Tool options: Draw mode. Object keeps Vector freehand strokes as editable vector objects (pressure/width profile applies). Merge raster bakes new Vector freehand strokes into raster pixels on the active layer. Merge shape draws a freehand stroke and unions it into the vector shape(s) under the stroke, or into the explicitly selected shape(s) if any are selected: closed/filled targets and open strokes (converted to closed ribbons from stroke width/cap/join/taper) are merged by boolean union, the target keeps its fill/stroke style, and a stroke that hits no target stays a standalone ribbon object. Pressing on top of a shape in merge modes starts a new stroke instead of dragging/editing the shape. Raster brush/shape tools remain raster tools and are not converted to vector objects.'],
    ['Bone tool (rig layers, partial)','Tool options: Bone select (None/Add joint/Move joint) + Del bone + selected-bone fields (Min/Max deg, Parent, Radius, IK, Apply bone, Deform vec, +Bone layer, Bind pose, Reset bind, Weight paint, Wgt, Set pole, Clear pole, Auto wgt, Norm wgt, Clear wgt). +Bone layer creates a dedicated bone/rig layer (engine-recognized `bone` type, scoped authoring affordance). Add joint creates a custom bone joint (pose.bones parent/minRot/maxRot/radius metadata); Move joint drags joints (custom bones show orange handles and propagate to child bones). IK enables generic CCD IK for custom bone chains when dragging; CCD enforces min/max rotation limits using local joint angle relative to the parent-segment direction (scoped). Set pole / Clear pole stores a pole target for the selected custom bone (used as a scoped CCD bend bias). Bind pose stores/resets a rig bind pose. Weight paint (with a selected bone) paints per-point bone weight maps onto vector shapes; Auto wgt assigns distance-based weights, Norm wgt normalizes, Clear wgt removes weight maps. Deform vec applies bone-envelope (distance-weighted LBS) deformation using last rig drag delta or bind-pose->current-pose and respects painted weight maps when present. Existing stickman rig joints/IK/pose workflows remain unchanged. Limits: CCD IK is generic/scoped (not full Animate IK constraints/pole/solver system), weight tools are basic (no gradient visualization/mesh-vertex weight editor), no mesh-skin/envelope mesh deformation beyond vector-point LBS and warp-mesh grid bind, no full rig authoring/weight-map editor.'],
    ['Bone Rig Editor + weight-map tools (queue 22/25 pass 2)','Rig phase side panel: Bone Rig Editor card (with a rig/bone layer active). Hierarchy: Bone dropdown lists custom bones (parents before children), bone info line; Name + Rename remaps joints, bone metadata, child parent links, pole targets and shape weight-map keys; Parent dropdown lists base rig joints and custom bones excluding self/cycle candidates, Set parent validates state and recomputes bone length (cycles/self/missing rejected); Validate rig reports missing joints, missing parents, self-parent and cycles; Dup bone creates a child copy; Del bone removes the selected bone, its descendants, pole targets, bind-pose copies and shape weight maps. Weight map editor (vector shapes on the active layer/frame): Falloff (Smooth/Soft/Linear/Sharp/Constant), Mode (Replace/Add/Subtract/Max), Radius, Display radius scale, Show weights heatmap overlay (blue to yellow to red node circles with white outline; editor overlay only, never exported), Smooth (neighbors, closed-path aware), Limit N influences (keep strongest and renormalize), Normalize, Auto (distance-to-bone-segment across all custom bones), Clear bone, and live weight stats readout. Pointer Weight paint uses the panel Falloff/Mode/Radius; the radial helper now reads vector point arrays. Bind pose and boneLayer flag save/load through project pack/unpack. Limits: weights are per-point vector-shape maps only (no mesh-vertex weight editor, no raster weight painting), heatmap is editor-only and selected-bone only, no pose mirroring across skeletons, CCD IK remains generic/scoped.'],
    ['IK Constraints & Pole (queue 23 pass 2)','Rig phase side panel: IK Constraints & Pole card (with a rig/bone layer active). Select an end bone, then set Chain root (ancestor or auto full chain), Solver (Auto/Analytic/CCD), Enabled, Lock joint, Stiffness (0-1), Pole weight (0-1), Pole angle (-360..360), Iterations and Tolerance. Apply IK stores the constraint on the end bone; Clear IK removes IK metadata but keeps the pole target; Place pole arms the next canvas click to set pose.poleTargets[bone] (or click Place pole then click canvas); Clear pole removes it; Solve now applies the visible settings and solves the chain at the current end position; Validate IK reports missing/invalid roots, bad ranges and pole issues. On canvas, drag a cyan pole-target handle to move it and the chain re-solves toward the new bend side. Analytic mode uses a two-bone pole-vector solve for unlimited 2-bone (3-joint) chains; CCD fallback handles limited, locked, longer, or constrained chains. Per-bone IK metadata (ikEnabled/locked/root/stiffness/poleWeight/poleAngle/iterations/tolerance/solver) and poleTargets save/load in project JSON. Limits: 2D rig solver only, no 3D pole axis, no IK/FK blend layers or constraint graph, stiffness is target damping (not spring simulation), and analytic placement is only for unlimited two-bone chains.'],
    ['Line (L)','Click-drag to draw a straight line.'],
    ['Box (R)','Click-drag to draw a rectangle outline.'],
    ['Ellipse (O)','Click-drag to draw an ellipse outline.'],
    ['Text (X)','Places editable text objects (not burned pixels). Set text/font/size/outline/align/line-height/opacity/fill/stroke plus Dynamic, Spacing, and Path (None/Arc up/Arc down/Wave) in side panel, then click canvas to place. Click an existing text object with Text tool to select it; drag a selected text object to move it, or use arrow keys (Shift = 10px) to nudge it; edit fields then press Apply text (or Enter in the Text field). Delete/Duplicate/Front/Back manage the selected object. Rasterize text bakes the selected text object (honoring dynamic tokens, spacing and path) into the active raster layer (removes the editable object). Text to vectors traces the text bitmap into editable vector outline shapes (bitmap contour trace). Glyph outlines converts text to true font glyph outline vector shapes using a loaded font file (.ttf/.otf/.woff) via OpenType.js (load a font file first; counters become true transparent holes via even-odd hole rings; spacing, dynamic tokens and arc/wave path are honored). Text SVG exports the selected text as an SVG vector text element (per-character transforms for path, letter-spacing, dynamic values resolved at the current frame, and @font-face embedding when the loaded font is used). Text center X/Y aligns the selected text object to the canvas center. With Text tool active, Delete key removes the selected text object. Text objects save/load with the project and render in preview/export.'],
    ['Dynamic, spacing, path text + font embedding (partial)','Dynamic: tick Dynamic to resolve tokens per rendered frame: {frame} (0-based), {frameNo}/{frame1} (1-based), {total}/{frames}, {fps}, {scene}, {time} (seconds), {timecode} (mm:ss.ss). Static text leaves braces untouched. Spacing sets letter spacing in pixels (clamped; negative tightens) and LH controls line height; canvas kerning/metrics and OpenType glyph advances are used. Path: Arc up / Arc down / Wave lays each line along a generated path; Custom uses an attached vector stroke path; line-height offsets multi-line path text. Load font loads a .ttf/.otf/.woff for glyph outlines, registers a FontFace so canvas/SVG can use it, adds an Embedded option to the Font dropdown, updates the selected text object font, embeds @font-face data URLs in frame/single Text SVG output, and now persists the font binary in project JSON. Limits: token-based dynamic text only (no runtime input fields/forms); spacing uses canvas advances without full ligature/contextual/bidi shaping; custom path snapshots the stroke geometry at attach time (no live link back to later stroke edits); bitmap Text to vectors keeps a simple background-fill hole heuristic while Glyph outlines uses true hole rings.'],
    ['Per-character text animation, custom path strokes, persisted fonts (queue 28 pass 2)','Char Anim (None / Typewriter / Fade in / Pop / Wave) animates each glyph using Stag (frames between characters), Dur (frames per character) and Amp (pixels for wave/pop offset). It applies to canvas preview/render, rasterize text, frame/single Text SVG export and saved project text; selecting a text object restores those controls. Path from stroke attaches the selected vector stroke shape as a centered custom text path (bezier handles sampled, capped at 300 points): text bends and rotates along it on canvas, SVG and Glyph outlines, with multi-line offset by line height. Embedded fonts now persist in project JSON as sanitized base64 @font-face records (up to 8 fonts, 16 MB per font), restore into the Font dropdown and re-register for canvas/SVG on project open, and survive pack/unpack; invalid or non-font records are dropped by schema migration. Limits: per-character animation is preset/time-driven (no keyed per-glyph editor or expressions); custom text paths do not live-update if the source stroke is later edited; directional RTL/bidi reordering and full contextual ligature substitution remain unimplemented; Glyph outlines honor custom paths and spacing but bake layout without per-character time transforms.'],
    ['Move (M)','Moves/transforms active layer content for the current frame (raster transform). After separating an object to its own layer (Lasso cut or put it on another layer), select that layer and use Move to reposition only that object. Use Reset transform to undo transform. Move/Rotate/Scale show an on-canvas selection transform box (8 resize handles + rotation handle) and a draggable pivot crosshair; Shift snaps rotation to 15-degree steps, corner handles scale uniformly and edge handles scale on one axis.'],
    ['Rotate (T)','Drag on the canvas to rotate the active layer around the pivot (clockwise or anticlockwise). For exact rotation, use the Rotate°, CW and CCW controls in the top tool-options bar. X-Spin° / Y-Spin° there do a full 360-degree plane spin (2D projection). Works on raster and rig layers. Reset transform removes it.'],
    ['Scale (S)','Scales active layer content around pivot. Pivot uses Pivot X/Y controls in the side panel and can be dragged directly on the canvas with Move/Rotate/Scale (nearby 0/25/50/75/100% anchors snap unless Shift is held). Corners of the selection box scale uniformly; edge handles scale one axis.'],
    ['Tool options bar (top, under the header)','Colour, Brush size, Smooth, Pressure/Taper/Preset, Beam length, colour swatches (+Color saves current color, Clear removes saved swatches), Recent colors, named Palettes (Save palette / Del palette / load), Export/Import palette bundle, saved Styles (apply / Save style / Del style), plus Rotate° with CW / CCW buttons and X-Spin° / Y-Spin° with Apply spin. These apply to the active layer on the current frame (raster or rig).'],
    ['Lasso (A)','Draw a freeform selection around an object. When you release, the selected pixels are CUT from the active layer and moved onto a new layer (then tool switches to Move). Use this to separate one object so you can animate it independently. Also used for Shape Tween source selection (Set Shape A).'],
    ['Stamp (P)','Stamps selected prop/UI stamp onto active layer. Click to place, or drag to place while moving. Uses prop size/rotate/flip/silhouette settings.'],
    ['Beam (Y)','Draws a glowing beam line between two points. Beam length slider affects beam behavior/length setting.'],
    ['Colour','Sets current drawing/stamp silhouette color. Swatches below give quick preset colors: click a base or saved swatch to apply it, +Color saves the current color, Clear removes saved colors, right-click a saved swatch removes just that color. Recent shows recently used colors (updated from the color picker, text Fill/Stroke and swatch clicks; localStorage). Limits: recent colors are browser-local rather than embedded in project JSON.'],
    ['Palette/swatches + saved styles (queue 38 pass 1)','Named palettes: pick a built-in or saved palette in the Palette select to load its colors into swatches; Save palette stores the current saved + recent colors as a named palette (prompt), Del palette deletes it. Named palettes live in project JSON (colorPalettes) and travel with Save/Open project. Export downloads flipbook-palettes.json containing palettes, recent colors, swatches and styles; Import merges those (palettes/swatches/recent/styles) into the project. Saved styles: Style select lists named tool-style snapshots; Save style captures the current color, brush size/smoothing/pressure/taper, draw/erase mode, and Text tool settings (font, size, outline, align, line height, opacity, dynamic, spacing, fill, stroke); applying a style restores all captured values across brush, vector and text tools. Saving with an existing name overwrites it; Del style removes the selected style. Styles are stored in project JSON (styles), sanitised by the project schema, and included in pack/packAsync/unpack. Limits: styles capture the listed tool/text options only (not layer FX, rig poses or timeline settings); palettes/styles are project-level, not per-character presets.'],
    ['Size slider','Sets brush/stroke size (also shown as number).'],
    ['Smoothing slider','Smooths brush strokes (higher = smoother/slower response).'],
    ['Pressure / Taper / Preset','Brush toolbar Pressure controls pen-pressure response (Off/Size/Opacity/Size+Opacity). Taper applies a simple taper-in at stroke start. Preset applies a small brush setup (Ink/Pencil/Marker/Soft); choosing a preset updates size/smoothing/pressure/taper (color stays unchanged). Mouse uses a stable pressure value; pen/tablet uses PointerEvent pressure when available.'],
    ['Beam length','Controls beam tool length setting.']
  ]},
  {t:'Timeline and playback controls',items:[
    ['Play / Stop','Plays animation preview using a continuous clock. Timeline spans/interpolation are sampled at fractional frame positions, so motion is smooth even on long holds. During playback, button becomes Stop. Space key also toggles play/stop (when not typing in an input).'],
    ['Frame label / note / tags','Set a Label (and optional color) and Note for the current frame in the timeline bar. Labels are saved per frame and copied/kept with frame operations where frame data is preserved. Labeled frames show a colored top strip and label chip in the timeline; use ◀L / L▶ to jump between labeled frames, or click a tag chip in the timeline bar tag list to jump directly.'],
    ['Play from here','Starts playback from the current frame instead of the range start; audio starts at that frame\'s absolute time.'],
    ['Onion checkbox (timeline bar)','Quick on/off for onion skin. If turned on and onion frames were 0, it switches to 1.'],
    ['Scrub slider','Drag to jump quickly between frames.'],
    ['Frame picker','Type a frame number and press Enter to jump straight to that frame. The total frame count is shown next to it.'],
    ['Prev / Next frame buttons','Move one frame backward/forward. Keyboard: Left/Right arrows.'],
    ['FPS input','Playback speed in frames per second. Higher = faster playback. In a scene-script/procedural preview the FPS is fixed by the script: changing it or pressing a FPS preset is refused with a notice.'],
    ['12 FPS / 24 FPS','Quick FPS presets.'],
    ['Auto-key','When on, Move/Rotate/Scale drags and the toolbar Spin buttons create or update a transform keyframe on the active raster layer at the current frame instead of only changing that frame. Transform and camera edits are undoable with Ctrl/Cmd+Z.'],
    ['Layer timeline row','Controls the active layer timeline. Set key adds/updates a full transform key at the current frame; Delete key removes it. From/To, Type (Motion / Classic / Shape), Ease and Add span create an interpolation span and automatically add endpoint keys if missing. Ease includes Custom cubic (P1/P2 bezier control points). Rot (Auto/CW/CCW/None) sets classic tween rotation direction, Orient path rotates along the path tangent, Off° offsets the oriented rotation in degrees, and Create/Edit path opens an on-stage motion-path editor for the selected Motion/Classic span (drag points/handles, click path to add point, double-click middle point to delete; endpoints follow span keys). Path seg sets the ease of the outgoing segment at the selected path point (click a point in Edit path mode; Linear/Ease in-out/Ease out/Ease in/Hold/Custom cubic), sampled by the tween path at progress time. Guide → path copies the first vector shape on the guide layer into the selected span motion path (anchoring the endpoint keys to the path ends and recording the guide layer); guide layers stay visible for reference in the editor but are excluded from export. Clear path removes the custom path. Remove span deletes explicit span(s) covering the current frame. Auto spans lets adjacent keys interpolate automatically; Hold only keeps keys static with no interpolation; Clear track removes all timeline keys and spans on the active layer. Rig layers use pose keyframes instead.'],
    ['Motion editor','Click Motion editor in the timeline row to open/close a graph panel for the active layer. Pick a Property (X, Y, Rotation in degrees, Scale X, Scale Y, Opacity 0-1). The graph plots sampled timeline values with key diamonds, frame ticks, a playhead line, and a value field. Select a Key to jump to it, edit Value and press Enter or click Set value to add/update a key at the current frame. Click/drag a key diamond up/down to change value (hold Alt for finer control). Drag horizontally to retime key(s); Alt+drag a multi-key selection to scale values/retime around the selection. Box-select with Shift/Alt drag. Ctrl-drag on empty graph area creates a span range. Click a segment to select that span and sync From/To/Ease controls; drag orange span-edge handles to edit explicit span boundaries (drag span body to move whole span and its keys). Use Prop curves to see/select properties with per-property curves on the current segment key, Apply ease to all props to copy the selected property ease/curve to every property, Clear prop curve to remove the selected property curve, or Clear all prop curves to reset all. Enable All props to overlay normalized curves for every property (current property highlighted); click an overlay curve to select/edit that property. Selected multi-key bounds show box handles (drag corner/side handles to scale/retime; Alt+drag also scales/retimes). Tangent handles edit segment easing; per-property curve edits are stored per key property (propEase) while shared ease/span controls still work. **Key mode** sets the interpolation of the key at the current frame (Auto uses ease, Linear forces linear interpolation for the outgoing segment, Hold keeps the key value until the next key); setting an ease clears Linear/Hold back to Auto. **Curve** applies a curve preset to the selected property only (per-property curve on the segment key), and Copy prop curve / Paste prop curve move a per-property curve between properties and keys. **Graph** switches between Value/time (editable) and Speed/time (read-only speed graph showing value change per frame); in Speed mode clicking keys still selects/jumps, while value editing and double-click add are disabled. Add key/Delete key/Reset value/Copy/Paste key/range work as before.'],
    ['Frame marker strip','On each frame thumbnail: colored span bar (blue Motion, purple Classic, green Shape), orange diamond for an active-layer key, red dot for a camera key, small blue square for legacy Layer Transform Keyframes, and green dot for an explicit rig pose key when a rig layer is active.'],
    ['Loop checkbox','When enabled, playback loops back to range start.'],
    ['New frame','Inserts a blank frame after current frame. Layer timeline keys/spans, camera keys and legacy layer keys at later frames shift forward so animation stays attached to its frames.'],
    ['Duplicate','Duplicates current frame (including drawing/layer content and rig data) after current frame. Timeline and camera keys at the duplicated frame are copied to the new frame; later keys shift forward.'],
    ['Delete frame','Deletes current frame (keeps at least one frame). Timeline and camera keys on the deleted frame are removed; later keys shift back.'],
    ['Copy / Paste','Copy current frame to clipboard buffer, then paste as new frame after current frame. Frame paste requires same layer count.'],
    ['Dialogue / Music / Fx track','Import audio files for dialogue, music, and persistent FX track. Record row: choose a target (Dialogue / Music / Fx track / Effect clip at current frame), click Record to capture from the microphone (browser getUserMedia + MediaRecorder), click Stop; the recording is decoded, normalised to WAV when possible, added to the audio asset library and placed into the chosen target. If the browser lacks microphone recording support or permission is denied, a clear status message is shown. Imported/music/fx files also record name, duration, id and are added to the Audio asset library automatically.'],
    ['+ Effect here','Adds a sound-effect clip starting at current frame (can add multiple).'],
    ['- Effect','Removes effect clips that start at current frame.'],
    ['Fx vol / Music vol','Volume sliders for FX and music tracks (saved per scene).'],
    ['From / To','Frame range used by playback-from-range logic and exports (clip/spritesheet/PNG seq/film uses scene ranges as applicable). Leave To empty to use end.'],
    ['Move <- / Move -> (frame reorder)','Moves current frame earlier/later in timeline, swapping layer timeline keys, camera keys and legacy layer keys between the two frames.'],
    ['Reverse range','Reverses frame order inside the contiguous From/To range and remaps timeline/camera/FX/flash/caption markers in that range. Needs a contiguous range or selection.'],
    ['Duplicate range','Duplicates the selected frames (discontinuous multi-selection or From/To range) and appends the copies to the end of the scene; timeline/camera/FX/flash/caption markers shift to stay attached.'],
    ['Insert / Remove range','Insert range adds blank frames after To, matching the contiguous From/To count (non-contiguous selections are rejected), and shifts layer timeline keys/spans, camera keys, legacy layer keys, FX clips, flashes, captions and frame range selection forward. Remove range deletes the From/To frames or the selected multi-frame set (keeps at least one frame), drops keys/clips on those frames and shifts later ones back; captions are trimmed/dropped if they no longer cover a frame.'],
    ['Copy / Paste range','Copy range stores the selected frames (discontinuous multi-selection or From/To range); Paste range inserts independent copies after the current frame (requires same layer count). Normal Copy/Paste also copy-paste the selected frames when a range or frame selection is active. Timeline keyframes/spans, camera keys, legacy layer keys and scene FX/flash/caption markers shift to stay attached to their frames. Clear range clears the From/To selection.'],
    ['Multi-frame selection','Click a frame to select that frame on its own (a single selection updates From/To to that frame and clears other selected frames). Shift+click another frame to select a contiguous range; the From/To fields update and selected thumbnails get purple outlines. Ctrl/Cmd+click toggles individual frames for discontinuous selection. Alt+drag on thumbnails (or drag on empty timeline area) draws a selection box; hold Ctrl/Cmd while dragging to add to the selection. Contiguous selections update From/To; discontinuous selections clear From/To and show the selected count in the info line. Delete/Copy/Duplicate/Tag/Remove act on the selected frames. Typing From/To also highlights the selected range. Use Set In/Set Out or Alt/Shift+click waveform to set range endpoints.'],
    ['Tag range','Applies the current Label and Tag color to the selected frames (or From/To range when nothing is selected). If the Label field is empty, Tag range clears labels/colors on those frames.'],
    ['Hold + / Hold -','Changes how long current frame is held (frame exposure). Shown as xN on thumbnail.'],
    ['Label / Comment (frame)','Sets an optional label and comment on the current frame. Labels appear on frame thumbnails (useful for shot/section names like "intro", "impact"); comments are shown in the frame tooltip. Saved in project JSON. Use "◀ Label" / "Label ▶" to jump between labeled frames.'],
    ['Frame thumbnails','Click to select frame; Shift+click another frame for a contiguous range; Ctrl/Cmd+click toggles discontinuous selection; Alt+drag draws a selection box. Drag a thumbnail (or the selected thumbnails) left/right to reorder frames; a cyan drop line shows the insertion point and timeline keys/spans, camera keys, FX/flash markers and captions are remapped. Shows hold count, camera-key marker, FX marker, label (when set), and the layer timeline marker strip when keys/spans are present.'],
    ['Multi-frame edit','Turn on Multi-frame edit in the timeline bar after selecting other frames. Selected frames appear as alternating cyan/pink ghosts on the stage while you stay on the current frame. Canvas edits that commit through the active layer (brush, eraser, line, box, ellipse, fill, stamp, move/rotate/scale, text, lasso cut, rig pose) copy the active layer content from the current frame to the selected frames; Apply to selected copies the active layer\'s current-frame content on demand. Other layers are untouched and ghosts are editor-only (not exported).'],
    ['12/24 dual track','Click 12/24 dual in the timeline bar to enable a 24 fps render timeline with a 12 fps pose lane strip below the thumbnails. Slots P1, P2, ... group frame pairs (1-2, 3-4, ...); click the numbered frame buttons to jump to either 24 fps frame. Pose key 12 snaps to the even frame of the current slot, marks it as a pose frame and sets the active-layer transform key; Render key 24 sets a key on the exact current 24 fps frame; Sync slots marks even frames as pose frames and clears stale pose marks on odd frames. Turning the mode off restores the previous FPS, on-twos setting and pose-step flag. Limits: the lane is an authoring view over the same frame list (not a second stored animation track) and rig poses still use pose keyframes.']
  ]},
  {t:'Right panel: layers, onion skin, reference, captions',items:[
    ['Layers list','Each row selects a layer. Circle button toggles visibility. The text field is the layer name (click it and type to rename). H/R button toggles hold/static for raster layers (R is shown for rig layers). Lock (🔓/🔒) prevents edits; Solo (S) isolates layer(s) (soloing a folder also reveals its descendants while solo mode is active); Guide (G) marks guide (hidden in export); Mask (M) marks a mask-source layer (not drawn directly, used as mask). Slider controls opacity. Layer tooltips show folder/mask relationships; Set Mask auto-marks the source as MASK.'],
    ['Layer multi-select / drag reorder','Ctrl/Cmd-click toggles layer selection; Shift-click selects a range. Drag selected layer(s) to reorder the stack. Dragging a folder moves that folder and its descendants as a block. Drop on a folder middle area to nest/unnest into that folder (mask-source drag assignment still works).'],
    ['Add','Adds a new raster layer above current layer.'],
    ['+ Rig','Adds a rig (stickman) layer above current layer and switches to Move tool for posing.'],
    ['+ Humanoid / + Quadruped rig templates (queue 26)','Adds a rig layer from a built-in template. Humanoid uses the standard stickman rig. Quadruped creates a side-view four-legged rig with head/hip/body joints plus a custom bone chain (four legs, tail) rendered by the custom-bone renderer. Reset pose preserves the layer template. Quadruped pose/joint data round-trips through copy/paste and exported pose libraries. Rig Templates library (pass 2): the Rig phase has a Rig Templates card with built-in Humanoid, Quadruped, Bird and Spider templates (Bird/Spider use custom stick-bone chains). Buttons: + Add layer (selected template), Apply (replace selected rig pose with the template, keeping its hip position, stroke/width/head style and scale), Save pose (capture the current rig as a named custom template normalized to canvas size), Rename, Del, Export and Import (flipbook-rig-templates JSON; duplicate names skipped, malformed entries reported). Custom templates persist in project files (rigTemplates) and are sanitized by the project schema. Saved poses record a templateRef (shown in the pose button tooltip); pose library export includes custom templates plus meta.templateIds and import restores them. Scoped limits: templates capture one static pose/skeleton (not animated template clips), custom bone chains render as stick bones (no per-template silhouette/torso art), and pose/template sharing is file export/import + project persistence (no cloud/live links).'],
    ['+ Folder','Adds a folder layer (organizational/group marker). Folder layers do not render pixels. Assign layers to a folder by dragging a layer onto a folder row (drag again to ungroup), or with the Folder select (Set/Clear) when available. Children indent in the layer stack by nesting depth, collapse with the folder\'s ?/? button (hides descendants from the list), and inherit visibility/lock from ancestor folders. Folders can be nested inside folders (cycles are blocked).'],
    ['+ Mask / mask layers (guide/mask semantics)','Adds a mask-source layer (marked M). Draw/fill the mask shape on that layer, then set a target layer\'s Live mask select to the mask layer and click Mask. Layer list badges: GUIDE (guide layer, hidden in export), MASK/MASK* (mask source, * = not assigned), and CLIP:Lx (layer clipped by mask source). Mask source layers are not drawn directly; clipped layers use the mask as alpha/shape. Use ML on a mask-source row to assign that mask to the currently active layer (adds to mask stack). You can also drag a mask-source layer onto a target layer to link it (or drag a target onto a mask source). Mask supports a basic stack (multiple mask sources). The side panel shows mask relationship status and a mask stack list (reorder/remove individual masks). Enable Show mask overlay to preview the active layer\'s mask silhouette on stage. Use Unmask to clear all masks.'],
    ['Duplicate layer','Duplicates the active layer (including frame canvases, vector shapes, rig/transform data, and timeline track) as a new layer above it.'],
    ['Delete (layer) / Delete key','Deletes the active layer or selected Rig figure (at least one layer remains).'],
    ['Up / Down','Reorders active layer.'],
    ['Merge down','Merges active raster layer into the one below it (raster workflow).'],
    ['Copy to range','Copies active layer content/settings across a frame range (useful for repeated elements).'],
    ['Show all / Hide all','Shows all layers, or hides others while keeping the active layer visible.'],
    ['Align / Distribute (layers)','Layers panel Align/Distribute row: Align to Canvas or Selection; Left, H Center, Right, Top, V Middle, Bottom align all selected layers (Ctrl/Shift-click layers, or active layer only). Even H / Even V distribute 3+ selected layers evenly by their bounds centers. Works on raster, vector, rig and text layer content on the current frame; all align/distribute edits are undoable and persist through project pack/unpack.'],
    ['Reset transform','Clears move/rotate/scale transform for active layer on current frame.'],
    ['Flip H / Flip V','Flips the active raster/hold layer horizontally or vertically on the current frame (undoable). For rig layers use Flip pose.'],
    ['Layer opacity','Adjust active layer opacity (0-100%). Applied in stage preview and export rendering.'],
    ['Layer blur / chroma','Adjust active layer blur and chromatic aberration amount (model/render already supported; now exposed in UI).'],
    ['Blend','Sets blend mode for active layer (Normal, Multiply, Screen, Add/Glow, Overlay, Darken, Lighten).'],
    ['Onion prev / Next','Set how many previous onion ghosts to show and whether Next uses the same count or a separate count (0-3).'],
    ['Onion mode','Choose All layers or Active layer only for onion-skin ghosts.'],
    ['Onion % / Tint / Prev-Next colors / Keyframes only','Onion % controls ghost opacity. Tint colors previous and next ghosts with separate Prev/Next color pickers (default blue #2b8cff for previous, red #ff4d4d for next; tint off uses neutral grey). Keyframes only shows only rig/timeline-key frames (useful for pose timing). Onion settings including custom colors persist in browser localStorage.'],
    ['Grid / Snap grid / Snap center / Snap nodes / Snap objects / Rulers / Grid px','Show a grid overlay on the stage and optionally snap pointer/tool coordinates. Snap grid snaps to the grid size. Snap center pulls to canvas center/edges when close (works with grid snap, or on its own). Snap nodes snaps to nearby vector shape node points/text anchors. Snap objects snaps to vector shape bounds/edges and transformed visible-layer bounds (basic object-to-object snap). Rulers shows top/left pixel rulers with tick marks. Grid px sets grid spacing.'],
    ['Guides','Shows center crosshair and safe-area guide rectangles on the stage.'],
    ['Wireframe','Toggles wireframe preview for vector shapes (outlines only, no fills) while editing.'],
    ['Paper','Sets background/paper color (also used by non-alpha exports).'],
    ['Reference image Import/Remove','Loads an image as tracing reference (not a drawing layer). Remove clears it.'],
    ['Reference Opacity','Controls visibility of reference image overlay.'],
    ['Reference overlay transform','After importing a reference image, use Off X, Off Y, Scale %, Rot° (rotation), Flip H and Show in the Reference card to position the editor-only tracing overlay. Offsets are in stage pixels from the stage center; Scale is 10-400% and rotation is -180 to 180 degrees. Changes update the stage immediately, are saved per scene (including project pack/unpack), and are undoable with Ctrl/Cmd+Z / Redo. Reset restores a centered 100%, unrotated, unflipped, visible overlay. The reference overlay is editor-only and is never included in exports.'],
    ['Captions Text / Length / Animation / Anim frames / Add / Remove','Adds caption text starting at current frame for N frames with None, Fade in, Fade out, Fade in + out, Slide up, or Scale pop over the chosen number of frames; removes caption at current frame.']
  ]},
  {t:'Library / symbols (foundation)',items:[
    ['Cycle from range / Capture as symbol','Both capture the selected frame range as a normal reusable library symbol definition (source frames/layers/timeline preserved; raster fallback kept). New captures use the symbol-definition/timeline system. Legacy nested overlay captures from older projects still load/edit/render, but new capture no longer creates the old nested-overlay key system.'],
    ['Update frames','Re-captures the current From/To range into the selected library symbol (updates source frames/layers/timeline and fallback frames).'],
    ['Symbol select / Name / Rename / Type','Choose a library symbol, rename it, set its type (Graphic, Movie Clip, Button), and see frame count/type/info.'],
    ['Library management panel','The symbol list shows symbols grouped by folder with type, frame count, and instance-use count. Click a symbol in the list to select it. Set folder assigns the selected symbol to a folder (blank = root). Move up/down reorders symbols in the library. Usage shows which scene/layer instances use the selected symbol. Delete is still blocked while the symbol is used by instance layers.'],
    ['Assets / Library panel (unified)','Assets panel is a one-place hub for Symbols, Props, Audio, Fonts, and Poses. Pick a category tab to see items. Use Insert/Use to place/select/apply the selected asset (symbols place instance, props select + stamp tool, audio: library items use the target selector to place the clip into Dialogue/Music/Fx track/Effect clip; existing track rows open import, fonts selects font, poses apply pose). Import/Add creates/imports assets (Audio tab imports reusable library assets). Replace updates the selected asset (symbol frames update, prop image replace, pose replaced from current rig pose, fonts/audio use import flow; library audio replaces and updates all scene copies). Remove deletes/clears the selected asset (symbol delete still blocked when instances use it; library audio is removed from the library only). Existing detailed controls below remain available.'],
    ['Symbol type behavior (foundation)','Graphic syncs to main timeline time (tFloat). Movie Clip is typed for independent looping semantics (same deterministic timebase in editor/export for now; runtime independence/actions come later). Button uses state frames instead of timeline autoplay.'],
    ['Button state','For a selected button-symbol instance, choose Up/Over/Down/Hit state. Button instances show the mapped state frame (Up/Over/Down/Hit = frames 0-3 by default, or `buttonMap` when present) instead of auto-playing timeline frames.'],
    ['Place instance','Places the selected library symbol as a symbol-instance layer (reusable instance with transform/timing/state).'],
    ['Convert layer to symbol','Captures the active layer over the From/To range as a new library symbol and converts that layer into a symbol instance (keeps project reusable).'],
    ['Apply (symbol or instance)','If a symbol-instance layer is selected, Apply updates that instance (transform/timing/loop/blend/button state and can retarget to selected library symbol). Otherwise Apply updates the selected library symbol defaults. Loop mode supports Loop / Play once / Single frame.'],
    ['Symbol transform fields (X/Y/Scale/Angle/Rate/Offset/Opacity)','Apply writes these values to the selected symbol instance layer or library symbol. Zero is respected as a real value for X/Y/Offset and Opacity (0% opacity hides the symbol); Scale and Rate are clamped to a minimum of 0.05.'],
    ['Select symbol instance on stage','With Move/Rotate/Scale tool, clicking a symbol instance on canvas can select its layer (hit-tested).'],
    ['Play/Duplicate/Remove','Play/pause, duplicate, or remove the selected library symbol.'],
    ['Edit symbol / nested timeline','Edit symbol opens a library symbol (or selected symbol-instance layer\'s symbol) in an isolated edit context; breadcrumb shows the symbol being edited. Save symbol applies edits back to the symbol definition (source frames/layers/timeline + refreshed raster fallback) and instances update. Exit symbol edit cancels. Legacy nested-overlay symbols (from older projects) still render and their nested key controls (Frame/Length/Set key/Play/Loop) still edit that legacy overlay data.'],
    ['Symbol source data (foundation)','Captured/updated symbols store source frames/layers/layerTimeline metadata and rendered fallback frames. Instance layers reference symbols by ID and render from source when available.'],
    ['Runtime player model (queue 43 pass 2)','Safe declarative JSON timeline actions (whitelisted goto/gotoAndPlay/gotoAndStop/play/stop/pause/label/gotolabel/nextFrame/prevFrame/setSymbolState/setVariable) validated and sanitized by window.AvaRuntimePlayer; unknown, eval/script/javascript types and actions with code/script fields are rejected; no arbitrary JS eval is executed. Frame actions are stored on frames (f.actions), preserved by frame clone and pack/packAsync/unpack, and sanitized by the project schema. createRuntimeState builds per-scene label maps (frame labels) plus symbol states (idle/play/hover/down; legacy custom labels still accepted by direct setSymbolState, action states canonicalized). createPlayer adds deterministic tick/loop/stop/goto action dispatch (runFrameActions fires once per frame entry unless force), label seeking, scene switching, symbol state clocks (advanceSymbols advances only play states modulo symbol frame count), runtime variables/history and snapshot diagnostics. Limits: this is the model/API layer only (no action editor UI yet; queue 44), playback integration into the editor timeline/Export HTML is not wired beyond the model, and async/wait actions are not supported.'],
    ['Runtime Action Editor (queue 44 pass 2)','Motion > Runtime Actions card is the safe action editor UI. Action type is a fixed whitelist (play, stop, pause, goto/gotoframe/gotoandplay/gotoandstop, label/gotolabel, nextframe, prevframe, setsymbolstate/symbolstate, setvariable/setvar), with contextual target / symbol / variable inputs; there is no arbitrary script field and actions with code/script/eval fields or unsafe types are rejected. + Add action validates and appends to the current frame (f.actions); rows show Up/Down reorder and Remove. Clear frame removes all actions on the current frame. Frame labels: Current frame label edits and displays the frame label (synced with the timeline Label field and timeline tags), and label chips jump to labeled frames; labels also populate target suggestions. Validate scene reports checked/invalid actions plus duplicate-label warnings; Clean invalid removes only invalid actions. Playback preview creates a fresh AvaRuntimePlayer from live scenes/actions/labels and can Play (runs current frame actions and follows same-scene goto jumps into the target frame actions, ticks FPS/loop), Step one frame, Stop or Reset; with Drive timeline enabled it moves the editor canvas/frame highlight to the preview frame, and diagnostics show scene/frame/playing state, variables, symbol states and recent action log. All edits (add/remove/reorder/clear/label/clean) are undoable via workspace history and persist through pack/packAsync/unpack and schema sanitization. API: window.__actionEditor. Limits: command list only (no raw JSON script editor), per-action scene property is not exposed in UI, preview drives the current scene only when action jumps stay in the same scene, and preview is a lightweight editor preview (not full Export HTML runtime wiring, queue 46).'],
    ['Runtime components, preloader and JS API (queue 45 pass 2)','Motion > Components & Preloader card adds interactive scene components and a project preloader. Component types: button (label + on-click whitelisted action), slider (min/max/step/value, optional bound runtime variable, optional on-change action) and draggable (x/y/w/h, optional bounds and on-release action). Components are validated by window.AvaRuntimePlayer.validateComponent/sanitizeComponents: no scripts/code, no eval or unsafe types, unique ids per scene, safe numeric clamping and slider snapping. Add/Update via the form, Edit/Remove rows, Validate reports invalid entries, Clean invalid removes only invalid components; edits are undoable through workspace history and persist in scene.components through pack/packAsync/unpack and schema normalization. Interaction preview stages live controls for the current scene: clicking a staged button runs its action, moving a slider snaps its value and updates its bound variable/action, dragging a draggable moves it within bounds and runs its release action; diagnostics show runtime frame/vars/components and recent component events. Project preloader settings (enabled, style bar/spinner/dots/text/none, label, colors, minimum duration) apply to window.__preloaderSetting, persist in project.preloader, and Preview preloader resolves the project assets via AvaRuntimePlayer.preloadProjectAssets with monotonic progress overlay and min-duration support. Runtime JS API: window.AvaRuntimePlayer.createRuntimeAPI(runtimeState, timelineController) documents and exposes play/pause/stop, goto(frame or label), nextFrame/prevFrame, getFrame, setVar/getVar/getVars, setSymbolState/getSymbolState, trigger(action), getComponents/getComponentState, clickComponent/setSlider/dragComponent/releaseComponent/interact, getState, getPreloader, on/off events and help. The interaction preview exposes a ready API instance as window.AvaRuntimePreviewAPI (also window.__componentsUI.getRuntimeAPI()) until preview reset. API reference is shown in the card. Limits: component controls are runtime/preview overlays (not baked into canvas frames, exports or Export HTML yet, queue 46); preloader preview is editor-side only (not injected into exported HTML yet); basic control widgets and JSON-safe variables only, no arbitrary JS or custom styling. API: window.__componentsUI (alias window.__componentsPreloader).'],
    ['Interactive HTML5 export bundle (queue 46 pass 2)','Export menu > Interactive HTML (`#exinteractive`; existing Export HTML standalone playback is unchanged) builds a self-contained HTML5 bundle via `window.__exportInteractiveHTML` / `window.AvaInteractiveExport`. The bundle embeds a small player JS runtime, rendered frame image assets for every scene (plus per-scene audio mix when audio exists), sanitized project scene/symbol JSON (frame holds/labels/whitelisted actions, components, preloader, symbol metadata) and exposes `window.AvaInteractive` plus `window.AvaRuntimeAPI` (alias `window.AvaInteractivePlayer`). The exported page shows the project preloader overlay while assets load, then provides canvas playback, Play/Pause, Stop, scene dropdown, frame scrubber, web component controls (button click, slider input, draggable pointer drag), frame action execution with goto chaining, frame holds and an API with play/pause/stop, goto/gotoScene/nextFrame/prevFrame/getFrame, setVar/getVar/getVars, setSymbolState/getSymbolState, trigger (whitelisted only), getComponents/getComponentState, clickComponent/setSlider/dragComponent/releaseComponent/interact, getState, getPreloader, on/off and help. Unsafe actions/types/fields, non-data asset URLs and script-closing title text are sanitized/escaped during building; no eval/new Function is used. Limits: frame visuals are pre-rendered flattened images (not live editable layer rendering, and captured frame canvas layers are stripped from JSON), no external asset files (bundle is self-contained), preloader/audio loading is basic browser media loading, and pointer/key event mapping beyond built-in component controls remains queue 47. API: window.AvaInteractiveExport (`buildInteractiveHTML`, `sanitizeInteractiveProject`, `sanitizeAssets`, `interactiveRuntimeFactory`).'],
    ['Input events (queue 47 pass 2)','Motion > Input Events card maps pointer/click and keyboard events to whitelisted runtime actions per scene. Pointer triggers support click, dblclick, pointerdown, pointerup, pointermove, pointerenter, pointerleave and contextmenu with an optional target id (default stage, wildcard when stage); key triggers support keydown/keyup with canonical key names and modifier combos (e.g. space, enter, ctrl+k, shift+ctrl+arrowleft, meta+enter). Every trigger is validated by window.AvaRuntimePlayer.validateInputTrigger/sanitizeInputTriggers: action types must be in the runtime whitelist (play/stop/pause/goto/gotoframe/gotoandplay/gotoandstop/label/gotolabel/nextframe/prevframe/setsymbolstate/setvariable), unsafe fields such as code/script/eval/onclick/listener and unsafe action types are rejected, duplicate ids are ignored and inputs are capped at 200 per scene. The card form adds/updates triggers, rows offer Edit/Remove, Validate reports invalid entries and Clean invalid removes them; edits are undoable via workspace history and persist in scene.inputs through pack/packAsync/unpack, schema finalize and workspace snapshots. Trigger preview dispatches pointer or key events through a fresh runtime API and shows runtime variables/input log. Runtime helpers handlePointerEvent/handleKeyEvent/handleInputEvent/handleRuntimeInput keep legacy event-map compatibility while accepting trigger arrays or compiled maps; createRuntimeState tracks inputsByScene/inputLog, and createRuntimeAPI adds triggerInput, getInputLog, getInputTriggers plus input events and state snapshot fields. Export interactive HTML includes sanitized scene.inputs, wires real DOM pointer and key listeners on exported pages and exposes triggerInput/getInputLog/getInputTriggers in the exported API. Limits: no arbitrary JS/script actions, no touch gesture recognition beyond pointer events, no key-code layout remapping beyond key/combo normalization, no trigger conditions/guards or sequence macros, and editor preview dispatches synthetic events rather than capturing global OS hotkeys. API: window.__inputEventsUI (alias window.__inputsUI).'],
    ['Limits (current)','Foundation step: vector-preserving symbol source definitions (frames/layers/timeline) with raster fallback, Graphic/Movie Clip/Button type field, button-state instance model, instance layers, and basic edit-in-place save-back exist. Not yet full Animate-style symbol library management, live movie-clip runtime independence/actions, button hit-testing/runtime events, or full nested timeline parity.']
  ]},
  {t:'Right panel: camera and motion',items:[
    ['Camera Centre X/Y, Zoom %, Angle','Edits camera values for current frame/camera key behavior.'],
    ['Camera Follow / Spring','Follow moves the camera to the target (or active rig/selected socket). Spring adds deterministic spring follow with Stiffness and Damping inputs; lower stiffness/damping lags and settles more. Follow/Spring/shake settings save in scene data.'],
    ['Set key (camera)','Creates/updates a camera key at current frame.'],
    ['Remove key (camera)','Removes camera key at current frame.'],
    ['Clear (camera)','Clears camera keys (camera animation).'],
    ['Camera easing','Interpolation style between camera keys (Linear, Ease in-out, Ease out, Step, Custom cubic). Custom cubic uses P1/P2 bezier control points for Animate-style easing curves.'],
    ['Easing preview','Small graph showing selected camera easing curve.'],
    ['Layer Transform Keyframes (Set/Remove/Clear All)','Stores transform keyframes for a layer so motion can be interpolated. "Frames" and easing affect generated interpolation. Use ◀ Key / Key ▶ to jump between transform keyframes on the active layer.'],
    ['Motion path dropdown','Choose AvA motion path preset (arc, bounce, dash, settle, whip, ricochet, orbit, figure8, jitter) or "Selected vector path" to follow the currently selected vector stroke (guide path). Apply uses the selected tween easing for timing.'],
    ['Motion path Frames','Number of frames used when applying a motion path.'],
    ['Apply Path','Applies selected motion path to active raster layer (creates a timeline motion span with keys). Best after positioning the layer/object for the move. Enable Orient to rotate the layer to follow the path direction (basic tangent orientation); Angle? adds an extra rotation offset. For Selected vector path, use a visible vector stroke on the active layer as the guide path.'],
    ['Tween active layer','Creates an eased timeline motion span (Move X/Y, Rotate, Scale) over N frames for the active raster layer; rig layers get pose keys. Easing supports Linear/Ease in-out/Ease out/Custom cubic (P1,P2). Good for simple motion.']
  ]},
  {t:'Right panel: rigging, poses, and VFX',items:[
    ['Stickman Rig note','Rig tools work on a Rig layer. Select rig layer first. Drag joints directly on canvas. Hand/foot drags use IK. Double-click a joint to pin pivot.'],
    ['Rig Stroke / Width / Head / Scale','Controls rig appearance (color/thickness, head style, body scale). Humanoid rigs draw as a filled silhouette: crisp two-segment tapered limbs (straight thigh/shin and upper-arm/forearm bones meeting at a distinct knee/elbow angle), torso from shoulders to hips, detailed hands and feet, and a head sized by Scale. SVG export mirrors the same geometry.'],
    ['Pivot X / Y','Pivot point for rotate/scale and selection transform handles. Pivot is saved per layer (project JSON), used by Rotate/Scale tool actions, shown as a draggable crosshair when Move/Rotate/Scale is active, and snaps near 0/25/50/75/100% anchors (hold Shift for free placement). Center button resets to 0.5/0.5; pivot edits are undoable. Limits: pivot coordinates remain normalized 0-1 of the canvas, no per-frame pivot keys.'],
    ['Keyframe pose','Saves current rig pose as an explicit key at current frame.'],
    ['Clear pose key','Removes the explicit pose key at the current frame so the rig falls back to the previous keyed pose or the layer default pose.'],
    ['Reset pose','Resets the rig to a default pose and stores it as the current pose/default for the layer.'],
    ['Pose key status','The rig panel shows whether the current frame is an explicit pose key, inherited from a previous keyframe, or using the layer default.'],
    ['Int. Rig Poses','Interpolates rig poses between keyed poses. Bone lengths are preserved and limbs sweep along rotational arcs (no rubbery stretching), bend flags follow the interpolated geometry, and rig props carry through the tween.'],
    ['Flip pose / Duplicate rig','Mirrors pose or duplicates rig setup for faster animation.'],
    ['Attach prop to R/L hand / Detach / Throw Prop','Attach selected prop to a rig hand, detach it, or throw it (basic throw/arc behavior).'],
    ['Pose Presets + Save/Delete/Import/Copy/Paste/Export','Store and reuse rig poses. Built-in presets include Idle, Walk Contact / Walk Pass / Walk Contact B / Walk Pass B (a 4-key side-view walk cycle facing right), Run, Run Pass, Guard, Crouch, Wind-Up, Punch, Uppercut, Flying Kick, Knockback, Neutral, Tucked Flip, Landing Crouch and Hover Guard. Presets are authored as dynamic side / three-quarter profile poses facing right (Walk/Run B or Flip mirror them): planted weight-bearing leg plus an angled contrapposto leg, sharp straight two-bone limbs with distinct knee/elbow angles, and limbs pushed into negative space so silhouettes stay readable. Wind-Up leans back with a dropped lead shoulder and bent guard arm in anticipation (no early jab), Punch drives the chest and shoulder forward with full arm extension, Flying Kick leads with a clean diagonal leg and counter-balanced arms, Tucked Flip curls into a compact ball lifted high off the ground with the head circle kept clear of the limbs (head reads cleanly during spins), Hover Guard hovers in a side-profile guard with knees angled forward, and Walk Pass / Walk Pass B swing arms naturally along the side plane (one slightly forward, one slightly back) and Neutral relaxes the arms the same way (back arm slightly behind the hip, front arm slightly forward) like Idle. Every preset is solved to the default humanoid spine, arm and leg bone lengths (no stretched limbs); the shoulder span is narrowed for profile foreshortening. \"Import poses\" loads a pose-library JSON (Gemini/exported pose libraries), maps flat source presets to this app\'s rig joints, or preserves full exported rig poses including template/custom bones/pole targets. It also auto-adds any pose names referenced by beats/keyframes that are missing from the library. Imported poses are scaled to match the app rig size. Copy pose / Paste pose copies the current rig pose (including template and custom bones) to reuse on any rig layer (session/local clipboard). Export poses downloads a pose-library JSON containing the full rig pose data for sharing. Scoped: no live cloud/real-time collaboration or external symbol-asset remapping beyond full pose/rig data carried in the library.'],
    ['Pose Capture (AI, QA)','Capture Pose (AI) in the Rig panel opens a lazy-loaded on-device pose capture modal. Click Load AI only when needed (MediaPipe model downloads on first use; AI assets Auto/Local/CDN lets offline runs use the bundled js/vendor/mediapipe files), then use webcam or upload a video/image. Mapping (js/app/44-pose-capture-qa.js) handles 14 joints with confidence scoring, occlusion hold of previous joints, heel/foot ankle fallback and collapsed-pose rejection. Framing controls: Full body/Upper body/Head/Recenter preset, Center/Feet/Top/Left/Right anchor and Scale %, plus Apply fit/recenter. Sampling: FPS, max seconds (clamped to 20s and 300 samples with warnings), range start/end, frame step (effective FPS) and preview seek with live sample estimate. Record shows progress and a warning-aware status, keys samples with an undoable labeled capture (Key every sample off keys only the final sample), and Apply frame/Apply+Next writes the current pose; Copy/Download JSON export the pose. QA checklist panel lists runtime checks plus the manual real-device checklist (camera permission, long takes, low light, occlusion, orientation/perf). Frames stay on-device (not sent to Groq/server). Prototype page: pose-lab.html. Real-device QA remains a manual checklist.'],
    ['VFX buttons','Impact shake, Impact flash, Debris burst, Add window, Add popup. Some effects are frame-based and preview in canvas.'],
    ['VFX physics polish (Live Shatter / Bloom / Velocity blur)','Live Shatter uses material presets (Glass/Wood/Stone) and Gravity/Bounce/Spin/Shards inputs, fractures along detected layer bounds, and animates deterministic 2D pieces with floor/side bounce and rotation. Bloom toggle adds bloom to compose/render; its threshold slider (0-90%) drops darker pixels before bloom and Quality selects Low/Med/High passes. Rig velocity blur has a Limbs-only checkbox (skips torso/neck).'],
    ['Angle / Spread','Controls debris burst direction/spread.'],
    ['Glow intensity / Glow color','Adds glow styling (especially useful on rigs/layers that support glow settings).'],
    ['Backdrop / UI Stamps','Quick background helpers on a bottom BG raster layer for the current frame: Desktop, Box and Grid draw preset backdrops; BG Img imports an image file scaled to cover the frame onto that bottom BG layer (replacing the current frame BG) so character layers draw on top. Use Multi-frame Edit > Apply to selected to copy the BG layer to other frames, or import a different image on each frame for per-frame backgrounds. Built-in UI stamp selection is below.'],
    ['Starter templates','Desktop fight (AvA), Popup smash, and Dialogue scene create ready-made starter scenes; Walk Cycle and Stickman Fight create loop-ready/action-ready starters (each asks for a second click before replacing the project). Walk Cycle: 8 frames at 12 FPS with a held path/sky backdrop and a rig Walker cycling through Walk Contact / Walk Pass / Walk Contact B / Walk Pass B twice, feet landing on the path. Stickman Fight: 16 frames at 12 FPS with a held rooftop-night backdrop, Fighter Blue and Fighter Red rigs exchanging guard, wind-up, punch, knockback, crouch and flying kick, plus an Impact FX layer on contact frames 4, 9 and 14. Starters reset stale captions/FX/audio and expose __starterTemplates.build(name) for scripts. Limits: built-in templates only (no custom template editor or user-saved templates), and frames are pre-posed keys rather than tweened tracks.'],
    ['Version history / recovery snapshots (queue 40 pass 2)','Save project stores a local recovery snapshot (last 10 kept automatically; older ones pruned). Snapshot now stores a snapshot without downloading a file. Click Versions to open the history panel: each row shows version, scene, time, frame/scene counts, size and an optional note. Select a row, type in the note field and click Save note (or press Enter) to label/describe that snapshot; notes are stored in fb.vmN metadata and the snapshot payload. Select a row to Recover (the current project is first saved as a labeled pre-recover safety snapshot, so recovery is reversible), click the ? on a row to delete just that snapshot, or Clear all history. Export selected downloads flipbook-snapshot-vN.json (format flipbook-snapshots, includes project data + note); Import loads such an archive (one or many snapshots) as fresh version numbers, preserving notes, and reports invalid files or skipped entries. If browser storage is full, snapshots prune the oldest entries to make room and report a clear status/error; if even the new snapshot cannot fit, existing snapshots are restored and the failure is shown. Snapshots are stored in browser localStorage (not in the .flipbook.json file).'],
    ['Keyboard shortcuts (queue 41 pass 2)','Click Shortcuts to open the shortcut map. Action shortcuts and every tool shortcut are rebindable: click a shortcut button, then press a new key or modifier combo (Esc cancels; modifier-only keys wait for a real key). Tool-rail letters update to the bound keys. Conflicts (two shortcuts sharing the same key/combo) are listed in a warning banner and marked on affected rows as soon as you render, rebind, or import. Export downloads flipbook-shortcuts.json (format flipbook-shortcuts, version 1, actions + tools + effective map); Import accepts that profile, applies valid action/tool bindings while skipping invalid ones, reports skipped entries and any conflicts, and persists to browser localStorage. Reset defaults restores all action and tool bindings. Limits: no sequential multi-key chords (e.g. G then X), no per-app/profile slots, and Escape stays reserved for cancelling a rebind.'],
    ['Web Tools (helper links)','Top-bar Web Tools opens quick external links for asset prep: AI Frame Grabber video-to-PNG (https://aiframegrabber.com/video-to-png), Ezgif video-to-PNG (https://ezgif.com/video-to-png), VocalRemover audio cutter (https://vocalremover.org), Ezgif audio cutter (https://ezgif.com), Rendley audio trimmer (https://rendley.com), NAH.Tools extract audio (https://nah.tools/media/extract-audio), Rendi extract audio from video (https://www.rendi.dev/ffmpeg-online/extract-audio-from-video).'],
    ['Workspace layout, tour, language & accessibility (queue 42 pass 1+2)','Workspace button opens a panel with named layout presets (built-ins: Default, Animation, Assets, FX / Publish, Canvas Focus) plus Save current (stores panel visibility, active phase tab and card open/closed states in fb.layout.presets), Apply, Delete (user presets only), Reset to Default and Reset layout. The last layout state is remembered in fb.layout.state; panel visibility is also stored in fb.layout.panelHidden. A first-run tip offers Take tour (or top-bar Tour); the guided tour walks through canvas/stage, tools, layers, timeline, phase tabs and help, highlights each target, and has Back/Next/Skip stored in fb.tour.done. Language selector switches core chrome labels and tour text between English and Español (fb.locale; window.__i18n). Accessibility: added a skip-to-canvas link, visible :focus-visible outlines, tool-rail aria-labels, tablist/tab/tabpanel roles and aria-controls, status-bar aria-live, and Run accessibility check (window.__a11yAudit) reporting checked controls, landmarks/passes and any unlabeled controls. Limits: layout presets store panel/phase/card open state only (not canvas zoom or panel widths); localization covers core chrome and tour only; accessibility check is a targeted label/landmark audit rather than a full WCAG audit; tour is a 6-step highlight walkthrough.'],
    ['Right panel phase tabs (Rig / Assets / Motion / FX)','The Layers list stays pinned at the top of the right panel, followed by four phase tabs ordered like a production pipeline (cf. OpenToonz rooms: drawing -> libraries -> timing -> rig -> movement -> special FX). Each tab lists the cards needed for that phase in workflow order (all cards open by default): Rig = Stickman IK & Joints, Sockets/Masks/Binding, Pose Presets, Reference Image, Onion Skin/Grid/Paper; Assets = Assets Library, Vector Path & Strokes, Text/Captions & Shapes, Shape Tween, Props/Backdrop/UI Stamps, Symbols/Nested Cycles, Reference Image, Onion Skin/Grid/Paper, Pose Presets, Starter Templates; Motion = Camera Rig, Action Polish & Timing, Transform Keyframes & Tweening (incl. Motion Path and Tween active layer), Shape Tween, Text/Captions & Shapes, Onion Skin/Grid/Paper, Audio Mixer & Lip-sync, Reference Image; FX = Layer FX & Color, Filter Stack & 2.5D Depth, VFX/Light/Camera FX, Camera Rig, Transform Keyframes & Tweening. Inside each card the controls run top-to-bottom: source/create controls first, then settings, then apply/remove actions last. The Eraser mode (Normal / Fills only / Lines only) lives in the Tool Options bar under More, next to the other tool-specific options. Cards shared between phases are the same controls (same values and undo history); switching tabs simply re-files them. Card headers show an icon + short title and controls use compact labels, keeping the right panel narrow so the canvas stays large. Collapse/expand any card with its header. The zoom HUD at the bottom-right of the stage (\u2212 / % / + / Fit) or the mouse wheel zooms the canvas; Alt-drag or middle-drag pans. Workspace panel visibility and the Header menu popovers (Project/Scene/Export) are unchanged in behavior.'],
    ['Action polish: Smear / Motion trail / Hit-freeze','Smear blends toward next frame; Trail adds fading ghost frames; Hit-freeze inserts hold frames for impact timing.'],
    ['Pose step 12/24 + Track mode','Toggles a pose-step workflow: switches to 24 FPS render and turns global on-twos off so rig pose keys can be placed on 12 FPS (twos), marks even timeline frames, and shows the current mode in the Track readout. Toggling off restores the previous FPS and global on-twos setting and clears the marks.']
  ]},
  {t:'Right panel: eraser/text/shape FX, props, audio, lip-sync',items:[
    ['Eraser mode','Normal / Fills only (rough) / Lines only (rough). Note: this is a rough mode selector; true vector fill/line erase is limited.'],
    ['Text input + Font + Size + Outline + Dynamic + Spacing + Path + Text tool','Set content/style, choose Text tool, click canvas to place text. Outline adds a black stroke for readability. Dynamic resolves {frame}/{frameNo}/{total}/{fps}/{scene}/{time}/{timecode}; Spacing adds letter spacing; Path arcs/waves the text. Load font registers/embeds a font file for glyph outlines and SVG text.'],
    ['Layer FX (Blur / Chroma / Sat / Hue / Bright / Contrast / Tint / Invert)','Per-layer visual effects for active layer: blur, chromatic offset, saturation (0-200%), hue rotate (-180 to 180), brightness (0-200%), contrast (0-200%), tint color+amount (0-100%), and Invert toggle. Reset FX restores defaults; Copy/Paste FX transfers FX/depth settings between layers; FX preset applies quick looks (Grayscale/Sepia/Warm/Cool/Faded/High contrast). Saved/loaded with the project.'],
    ['Filter stack (per layer, queue 29 pass 1 + filter animation pass 2 + queue 30 color pass 1 + pass 3)','Layer panel Filter stack adds ordered per-layer filters (top to bottom): Blur, Chroma, Color adjust, Glow, Drop shadow, Bevel, Gradient glow, Tint, Advanced color and Motion blur. Use Add filter, then reorder rows by drag-and-drop or the up/down arrows, toggle on/off, edit params, or remove/clear. Motion blur is an optional stack item with Amount and Angle that smears the layer in stack order; the legacy M.blur / Velocity controls remain separate. When the stack is active it is the source of truth and renders in order (so effect order matters, e.g. shadow before/after blur differs); legacy flat FX controls still work and stay synced. Layers with no explicit stack keep legacy flat FX behavior. Stack is saved/loaded in project JSON and copied/pasted with layer FX. Numeric and color filter params animate: click the diamond next to a param to add/remove an `fx.<stackItemId>.<param>` timeline key at the current frame; with Auto-key on (or on an already-keyed frame) editing a param updates/creates that frame key. Color keys (tint/glow/shadow color, bevel highlight/shadow, gradient glow colors) interpolate linearly in RGB(A) between keys (no HSL hue path); numeric keys interpolate/ease with timeline spans and per-property eases; preview, thumbnails and export share the sampled stack via compose. Legacy flat-FX layers animate through derived stack ids (fx_blur, fx_chroma, fx_adjust, fx_glow, fx_shadow, fx_tint). Named color/animation presets: pick a built-in or saved preset in Color/anim preset to apply its filter-stack combo to the active layer; Save preset stores the active layer stack, Del removes a custom preset, Export presets downloads flipbook-color-presets.json and Import presets merges a presets JSON file. Custom presets live in project JSON (fxColorPresets) and travel with Save/Open project. Frame SVG export maps supported stack items to SVG <filter> defs (blur, motion blur approximation, color adjust, tint, advanced color, drop shadow, glow) and records data-fx-svg; unsupported items (chroma, bevel, gradient glow) force a raster fallback of the layer image with data-fx-raster="1", or on layers without cached canvas keep the supported SVG filter plus data-fx-raster-fallback="partial" and data-fx-svg-unsupported. Limits: booleans (invert) are not keyframed; SVG glow/motion-blur/contrast are approximations and can differ slightly across browsers; named presets capture the filter stack only (not blend/2.5D/timeline); the filter stack still has no dedicated motion-editor curve rows; raster fallback for vector-only layers is partial metadata rather than a full offscreen raster.'],
    ['Saved FX presets (queue 32 pass 2)','Save FX preset stores the active layer FX/blend/tint/stack/3D/depth as a named preset in the project, optionally with the active layer timeline keys/spans (Anim checkbox), symbol-instance linked parameters (Symbol checkbox) and a captured layer thumbnail. Pick a saved preset (or click its thumbnail) to apply it to the active layer; Del removes it. Apply mode chooses All (full look + captured animation/symbol), FX only (color/FX+tint fields; updates matching stack items), Blend only, 3D + depth, Merge stack (appends preset filters and updates same-type filters without clearing existing ones), or Animation (restores captured timeline track and symbol parameters without changing FX/blend/3D). Saved presets show captured layer thumbnails when available and fall back to generated effect thumbnails rendered through the same filter stack. Export downloads flipbook-fx-presets.json (sanitized/normalized); Import loads a presets JSON file (merges same-name presets, skips invalid entries, clamps values). To shared / Del shared keep a browser-local shared preset library reused across projects, and the Shared FX dropdown applies one with the selected apply mode. Presets and project data round-trip in project JSON; shared library is stored in browser localStorage. Limits: shared library is local to this browser (use Export/Import to move presets), captured thumbnails are a still snapshot of the source layer (not animated), symbol parameters apply only to symbol-instance layers, and timeline capture stores the active layer track only (not other layers or camera tracks).'],
    ['FX preset animation + symbol capture (queue 32 pass 3)','Saved FX presets optionally capture the active layer timeline animation track (keyframes with transform/3D/filter props and eases plus motion/classic/shape spans) and symbol-instance linked parameters (symId, X/Y, scale/proportion, rotation, rate, offset, opacity, loop, blend, button state). Use the Anim and Symbol checkboxes next to Save. Apply: Animation restores only the captured timeline track and symbol-linked parameters; Apply: All restores the full look plus captured track and symbol state. Captured per-layer thumbnails are stored on the preset (`thumb`) and shown in the saved-preset grid; presets, captured tracks, symbol parameters and thumbnails round-trip in project JSON and pack/unpack, export/import JSON includes them, and the shared library stores them. Limits: one layer track per preset, no camera-timeline capture, captured thumbnails are still snapshots, overwriting a same-name preset refreshes its captured extras, and sanitization caps tracks at 500 keys / 200 spans.'],
    ['VFX physics polish (queue 33 pass 2)','Camera Follow has a Spring option with Stiffness and Damping inputs: spring follow deterministically integrates the follow target from frame 0 so the camera lags/settles smoothly instead of snapping each frame. Velocity blur has a Limbs checkbox that restricts rig velocity blur to arm/leg segments (skips torso/neck). Bloom adds a threshold slider (0-90%, removes darker pixels before bloom) and Low/Med/High quality passes. Live Shatter adds material presets (Glass/Wood/Stone) plus Gravity, Bounce, Spin and Shards count controls; pieces use deterministic 2D physics with floor/side bounce and rotation. Glow stack Passes (1-3) and UI Shatter 8-frame physics from pass 1 remain. Camera spring, bloom settings, live shatter material/physics and limb-only flags round-trip in project JSON/scene data. Limits: spring follow only offsets camera position toward the follow target (no spring rotation/zoom), limb-only blur is an all-limbs toggle rather than per-bone selection, bloom is screen-space downsample threshold/quality (no HDR/glow-channel mask), and live shatter is deterministic 2D piece motion without inter-shard collision or a full material editor.'],
    ['VFX physics polish (queue 33 pass 3)','Camera Spring now springs zoom and rotation in addition to x/y: upgradeCamSpringAt integrates z toward keyed camera zoom and a toward keyed camera angle from frame 0 with the same Stiffness/Damping. Rig velocity blur adds per-bone mask checkboxes (Blur mask: L.Arm / R.Arm / L.Leg / R.Leg / Torso) alongside Limbs; the mask is stored per layer as velblurMask and persists. Bloom adds a Glow mask checkbox: the HDR/glow-channel mask thresholds on the boosted max RGB channel instead of luminance so saturated colored glows bloom. Live Shatter adds a Collide checkbox using a deterministic spatial-grid shard-shard collision pass (bounce impulse plus bounds recheck) and material texture editing: Tex pattern (None/Veins/Grain/Speckle), Str strength, Tint color, with per-material defaults (Glass veins, Wood grain, Stone speckle) drawn clipped to each shard. All new settings round-trip in project JSON / scene up and shatter data and sync the UI on load. Limits: spring follows frame-sampled camera targets (not continuous subframe physics), per-bone masks are limb-group masks (arm/leg/torso) rather than individual joints, glow mask is a single-channel HDR proxy (no float render target), shard collision uses screen-space circle proxies on a 64px grid without friction/torque coupling, and shatter texture overlay is procedural clipped patterns (no imported texture maps).'],
    ['Waveform region/loop (queue 34 pass 2)','Drag on the waveform to select a From/To frame range (click still scrubs; Alt sets In, Shift sets Out, and edge/handle drags still resize a range endpoint). Drag inside an existing From/To region to move the whole region (both endpoints shift together, snapped to frames, clamped to the timeline while keeping duration). Loop range toggles a dedicated loop-region mode (active button and waveform badge/time indicator); Play wraps inside the From/To range and the Range play button jumps to range start and loops it. Turning loop-region mode off restores the previous Loop checkbox state, and clearing the range exits the mode. Custom markers can be added at the current frame (+ Marker), dragged along the marker lane with frame snapping, and edited/renamed/recolored/deleted in the Cue bar; marker edits are undoable and saved in project JSON. Limits: loop-region mode is a Loop+From/To transport shortcut rather than an independent playback engine, and markers are per-scene point markers (no ranges, snapping to beats, or marker keyframes).'],
    ['Dual-mode scrub/audition transport (queue 35 pass 2)','Timeline Mode button toggles Play (normal timeline playback) and Scrub (audio-only audition) modes; in Scrub mode Play/Audition starts or stops a looping audio-only audition. Audition plays all tracks: dialogue, music and FX clips; with a From/To range it auditions that range, otherwise from the current frame to the end of the scene, and loops restart from the auditioned segment start (Loop audition checkbox). Audition range (More timeline controls) starts/stops range-only audition without moving the timeline; it is disabled until a From/To range exists. While auditioning, the waveform range is highlighted amber, the time label shows AUDITION fN-fM [loop], and decorateWave draws an AUDITION RANGE or SCRUB AUDITION badge in the bottom lane. Waveform scrubbing auditions all tracks continuously while dragging (pauses on release) and stops any active audition on pointer down. Limits: audition is audio-only (timeline frames do not advance), FX clips restart per segment, and there is no sample-accurate DAW engine or per-track audition exclusion beyond Solo/Mute.'],
['Audio asset library + recording (queue 37 pass 2)','The Assets panel Audio tab now lists reusable project audio assets (imported or recorded), with name, kind, duration, size and usage count. Import accepts browser-decodable audio files (.wav/.mp3/.ogg/.m4a/.webm/.flac/.aac) and stores a data URI plus metadata in project JSON (`audioAssets`), autosave and Open project. For a selected library item: Use places it into the chosen target from the Use-for selector (Dialogue, Music, Fx track, or an Effect clip at the current frame) and assigns the asset id; Replace swaps the audio content and updates every scene/FX copy that references the same asset; Rename updates the asset and scene/FX clip labels; Del removes the asset from the library while scene audio copies stay intact. Clicking an existing Dialogue/Music/FX row keeps the original import/replace/remove flows.'],
        ['Shared offline audio mixdown + export alignment (queue 36 pass 2)','Exports now share one offline mixdown engine (`AvaAudioMix.renderOfflineMix`) used by fast MP4 export, WAV range sidecar export (GIF/APNG/alpha-video bundles) and Export HTML playback. It schedules dialogue/music/FX tracks with the same Solo/Mute/volume/pan/delay/trim/fade/Scene Fade envelopes as preview, applies FX clip trim/gain/fade via clipPlan, and mixes procedural scene-script audio cues through the FX bus. FX clip and frame-range placement is hold-aware (frames with holds start at their real scene time, matching preview), source start/stop/offset are sample-quantized to the 48 kHz output grid, and multiple scenes/ranges concatenate without seams. Export HTML now embeds the rendered range audio as a base64 WAV data URI in a hidden audio element and the standalone runtime keeps it in sync with Play/Pause, frame scrubbing and frame-loop wrap. Per-track Sync modes now follow the same shared rules in preview and offline export (Stream timeline-locked with mid-clip pickup; Event/Start trigger-only; Stop marker silent in the one-clip-per-track model - see "Per-track sync modes (queue 14 pass 2)"). Limits: real-time MediaRecorder film recording still uses the live audio graph rather than the offline engine, alpha WebM uses the shared WAV sidecar via the bundled ffmpeg script, and HTML playback embeds uncompressed WAV (file size grows with range duration).'],
    ['Layer Depth (camera parallax)','Per-layer Depth (0-200%, default 100%) controls simple camera parallax during camera playback/export/preview: lower than 100% moves less (farther background), higher moves more (closer foreground). Editor view stays un-cammed; depth is saved/loaded with the project.'],
    ['Layer 2.5D transforms (queue 31 pass 2)','Layer panel 3D controls: RotX/RotY/RotZ3D (degrees), Z-pos (px), Persp (perspective px). When active, the rendered layer is projected as a 2.5D quad (perspective) in compose/preview/export. Saved/loaded with project. 3D props are timeline-keyframable (`rotX`,`rotY`,`rotZ3d`,`zPos`,`persp3d` keys beside transform props): each 3D control has a diamond key button (add/remove key at current frame); with Auto-key on or on a keyed frame, editing a control writes/updates the key. 3D keys store a complete 3D set, interpolate/ease with spans like other props, and appear in the Motion editor Property list with value add/update + graph. Preview, thumbnails and export sample the animated 3D values in compose. Pass 3: layers also depth-sort by sampled Z-pos (far/larger z first, near last; stable ties) in canvas preview/export and SVG. Limits: 3D projection rasterizes the layer result (vector/rig become projected bitmaps when 3D active).'],
    ['3D camera plane + depth sorting (queue 31 pass 3)','Camera layer row: the Layers list starts with a Camera row; click it to select the keyed camera (highlighted) and edit Camera Centre X/Y, Zoom %, Angle, RotX/RotY and Persp. Camera keys store `x,y,z,a,rx,ry,persp`; Auto-key or editing an existing camera key updates that frame. True camera plane: during playback and all render-contract exports (PNG, PNG seq, spritesheet, HTML playback, video, SVG), camera RotX/RotY tilt the rendered stage as a perspective plane around the screen centre using the Persp distance; camera pan/zoom/angle apply in the plane first. Canvas exports rasterize the projected plane through a textured grid; SVG frame/sequence export applies a planar affine approximation and marks the camera group with `data-camera-3d`. Depth sorting: compose orders visible layers by sampled Z-pos descending (larger/farther first, smaller/nearer last, stable ties preserve layer order) before drawing; SVG export uses the same order. Limits: camera plane projection is a flat screen-space plane (no multi-plane 3D layers/camera frustum clipping, no true 3D vector extrusion), SVG camera 3D uses an affine approximation, and SVG vector layers are not perspective-warped per path.'],
    ['Shape tween (basic/raster)','Workflow: draw a shape -> select with Lasso -> Set Shape A -> modify/draw target shape on same layer -> Shape Tween (generate frames). Bakes raster frames (simple point morph). Best for simple shapes.'],
    ['Shape tween range (vector, v2 scoped)','Vector panel: set From/To range on frames with compatible vector shapes (same shape count + same point count/topology). Use Shape tween range to morph across the range; Check compat explains mismatches. Optional shape hints pair start/end nodes for better correspondence. Easing is basic (linear/ease in/out/in-out). Timeline gets a shape-span marker (baked vector morph).'], 
    ['Props Import/Remove/Stamp tool','Import images as props (PNG/JPG/SVG), select in grid, stamp onto canvas. Remove deletes selected prop.'],
    ['Prop Size / Rotate / Flip / Silhouette','Controls how the next stamp is placed. Silhouette fills prop with current color.'],
    ['Effect clips list','Shows frame-placed sound effects. Use + Effect here / - Effect in timeline.'],
    ['Lip-sync shapes (8 slots)','On a mouth layer/frame, capture up to 8 mouth/viseme shapes (Shut/Small/Mid/Wide/Round/Teeth/Frown/Smile); then Apply to range using dialogue audio and sensitivity. Apply now runs the viseme-v2 analyzer: each hold-aware frame is scored from loudness, low/mid/high spectral balance, zero-crossing rate and energy slope into an acoustic viseme, then mapped to your saved slots with a fallback order (so missing shapes still work) and previous-viseme hysteresis. Saved shapes and the last lipSync metadata are stored in project JSON (pack/packAsync/unpack) and restored on open. Clear shapes resets saved mouth shapes. Limits: acoustic viseme heuristic, not speech recognition or phoneme alignment; review/trim by hand for difficult dialogue.'],
    ['Per-track sync modes (queue 14 pass 2)','Each Dialogue/Music/FX mixer row has a Sync select (Event/Start/Stop/Stream), saved per scene and packed/unpacked with the project. Stream is timeline-locked: playback/export that starts inside the clip enters at the matching source offset and is clamped to the scene/range end. Event and Start are trigger-only one-shots: they sound only when playback/export reaches the clip start (starting playback/export after the trigger does not pick up mid-clip); Start restarts from the trimmed clip head on replay/loop. Stop is a stop marker and emits no audio in the current one-clip-per-track model. The same rules apply in preview, FX clips (FX Sync), shared offline mixdown, WAV sidecar, fast MP4 and Export HTML playback. Limits: one clip per track means a Stop marker cannot stop an earlier separate cue on the same track, Event/Start share the same deterministic one-shot window in single-pass export, and there is no continuous DAW drag-scrub or per-clip waveform/properties editor.'],
    ['Multi-clip keyed sound layers + Stop targets (queue 14 pass 3)','Each Dialogue/Music/FX track can hold a list of placed sound cues (`scene.audioCues[key]`), normalized by `AvaAudioMix.normCueBank`/`normCueList`; legacy single-clip scene fields migrate automatically to one cue. Each cue stores `start` (scene seconds), `offset` (source head), `dur` (0 = to source end), `gain`, `fadeIn`/`fadeOut`, `pan`, `muted`, optional per-cue `sync` (falls back to the track sync mode) and optional keyed gain (`keys:[{t,v}]`) and pan (`panKeys:[{t,v}]`) automation relative to the cue start. A cue with sync mode Stop is a Stop marker: it truncates the named earlier cue (`stopTarget` id) or, when `stopTarget` is empty, every earlier cue on the same track; Stop markers emit no audio themselves. Preview scheduling (`playAud` via `window.__stopCuePreview`) and `renderOfflineMix`/shared export use the same `planCues`/`cuePlan`/`panAt` planning, including source-offset slicing and Event/Start/Stream trigger rules; the cue bank persists through pack/unpack and project schema sanitization. This is a model/playback/export pass, not a full DAW cue-list editor yet.'],
    ['Multi-clip clip editor + DAW audition options (queue 14 pass 4 / queue 35)','When a Dialogue/Music/FX track has an explicit cue list, the waveform draws a clip lane: colored clip bars (Start/Offset/Dur, Loop repeats the source until scene end or a Stop marker), red Stop markers, trim and fade handles, and a yellow keyed gain lane. Click a clip bar or pick it in Clips to edit its Name, Start, Offset, Dur, Gain, Fade in/out, Pan, Sync, Loop, Mute and Color; use + Clip (uses the track or selected clip source at the playhead), Dup, Del and + Stop (targets the selected clip, or all earlier clips when none is selected). Drag clip edges to trim, drag the body to move, drag fade diamonds to change fades, drag yellow gain key dots in the lane, and use Key gain / Del key at the playhead to add or remove gain keys. Audition options: Audition follows timeline advances the timeline playhead while the audio-only Scrub/Range audition runs; each mixer row has an Aud off checkbox (scene.audExclude) that excludes that track from scrub/range audition only (normal playback is unchanged). Clips and audition options persist through pack/unpack.'],
    ['Compact HTML audio + mixdown alignment diagnostics (queue 36 pass 3)','Export menu Compact audio checkbox embeds a compact 16 kHz mono 8-bit PCM WAV (about 12x smaller than 48 kHz stereo 16-bit, lower fidelity) in standalone Export HTML and Interactive HTML exports instead of always embedding full-size WAV. When uncompressed HTML audio would exceed 512 KB, the export dialog and status line show a size warning with the estimated compact size and point to Compact audio; compact payloads above 4 MB still warn. Interactive export records audio stats/warning on window.__lastInteractiveExport.audio; standalone playback records window.__lastHtmlPlaybackExport.audio. Offline mixdown alignment now has direct preview-plan vs WAV-sample checks for hold-aware multi-clip placement, keyed gain, trims and Stop targets. Real-time MediaRecorder film recording remains real-time capture (not offline WebM mux) and records an audio/video anchor offset check in window.__lastRecordAlignment (per-scene offsetMs, 50 ms tolerance, ok) shown in the film export note.'],
    ['Audio Waveform','Visual reference of dialogue/music/fx timing and current playhead. Click to scrub; the waveform shows current time/frame. Alt+click sets From frame, Shift+click sets To frame (range highlight updates). Drag near the From/To range edge on the waveform to move that range endpoint, or drag inside the From/To region to move the whole range. The bottom marker lane shows editable custom markers (add with + Marker, drag to move, edit name/color in Cue bar). Use Set In / Set Out to set range endpoints at the current frame, or Clear range. The From/To frame range is highlighted on the waveform when set. Dialogue fade in/out markers are shown as dashed lines when set. Loop range toggles loop-region mode (range badge/time indicator, Play loops the From/To range, Range button plays from range start). Caption ranges, flash frame ticks, and camera keyframe ticks are shown as read-only markers. Per-track Sync modes (Event/Start/Stop/Stream) are saved per scene and shown in the waveform time label; see "Per-track sync modes (queue 14 pass 2)" for playback and export behavior. Enable "Scrub/audition audio (stream tracks)" to hear a short preview when scrubbing frames (while stopped).'],
    ['Per-track audio mixer (Solo / Fade / Trim)','Audio Waveform panel has a mixer row for each track (D = Dialogue, M = Music, FX). Solo plays only soloed tracks (when any Solo is on, non-soloed tracks are silent; a Mute checkbox on a track still silences it). Fade in/out (seconds) ramps that track clip up from silence at its start and down at its end. Trim in/out (seconds) cuts that much audio from the start/end of the track file (delays still shift the trimmed clip in the scene). Values are saved per scene, copied with Duplicate scene, and applied in live playback and fast export. Fade/Trim apply to each track audio file; FX timeline clips follow FX Solo/Mute/volume and scene-wide Fade in/out. Waveform also shows draggable per-track trim/fade handle markers (basic).'],
    ['Mute / pan / scene fade','Mute checkboxes mute Dialogue/Music/FX. Pan sliders set stereo pan per track. Scene-wide Fade in/out (s) applies to the whole mix in playback and fast export; per-track fade/trim lives in the mixer rows above.']
  ]},
  {t:'Vector shapes and SVG export (Phase 1A)',items:[
    ['Vector shape fills','Vector paths can now carry solid, linear-gradient, or radial-gradient fills. Select a vector stroke (Vector tool, or Prev/Next stroke), choose Fill type + Color A/B + Angle in "Vector shapes & SVG", then press Apply fill. Clear fill removes the fill. Gradient stops editor: below the fill controls each stop lists offset %, color, and opacity %; edit values live, use Add stop (inserts midpoint in widest gap with interpolated color/opacity), remove a stop (×; at least 2 stops required), or Reset to 2 stops from Color A/B. On-canvas gradient handles: linear A/B endpoints, radial center (C), radius (R), and focus (F) are draggable in Vector edit mode. Fit fill refits the gradient to the selected shape bounds; Reset fill rebuilds the fill from panel settings (preserving stops when possible). Edits apply to selected gradient shapes and are saved, undoable, rendered, and exported to SVG with stop-opacity.'],
    ['Fill tool on vector shapes','When the Fill tool (G) is used on a layer with vector shapes and the click lands inside an existing closed vector shape, it fills that vector shape (editable, saved in project JSON) instead of raster flood-fill. If no closed shape is hit, the Fill tool looks for a closed region bounded by the layer\'s vector strokes.'],
    ['Vector contour fill (paint bucket)','Click inside an area enclosed by vector strokes (e.g. a shape drawn with separate open lines) with the Fill tool. The tool rasterizes the layer\'s vector strokes at canvas resolution, bridges gaps up to the Gap close value (0-12 px), flood-fills the enclosed region from the click point, traces its contour (including any holes around enclosed strokes/islands), simplifies it, and inserts a new editable filled vector shape beneath the existing linework in the current Color. The new shape is selected, undoable, saved in the project, and exported/renderable like any other vector shape. Closed-region detection rejects regions that touch the canvas edge (those fall back to raster fill with a status message). This is a pixel-traced contour fill at canvas resolution, not an exact live-stroke solver, so very tiny shapes or curves may be simplified more than the source strokes (lower Gap close or zoom in for fine work).'],
    ['Vector transforms','Vector layers now follow the same layer transform / timeline interpolation matrix as raster layers, so Move/Rotate/Scale and motion spans affect vector strokes consistently.'],
    ['SVG frame export','"SVG frame" exports the current frame as an SVG file using the same frame/camera/layer timeline sample as canvas exports. Vector paths/fills/gradients remain real SVG paths; editable text objects are exported as SVG <text> elements; raster/rig layers and caption/flash overlays are embedded as PNG images. Camera transform and depth parallax are preserved. "Copy path" copies the selected vector shape(s) as SVG path data.'],
    ['SVG sequence export','"SVG seq" exports the selected From/To range as an SVG ZIP sequence (one SVG per frame), using the same per-frame sample contract and preserving vector paths.'],
    ['SVG import (expanded)','"Import SVG" imports supported SVG shapes (path/rect/circle/ellipse/line/polygon/polyline; basic M/L/H/V/C/S/Q/T/Z/A path commands, arcs approximated) as editable vector shapes. Basic transforms (translate/scale/rotate/matrix/skew, including parent/group transforms) and root/nested SVG viewBox + preserveAspectRatio mapping (align/meet/slice/none, basic) are applied. Local <use href="#id"> references to shape/group/symbol defs are resolved (basic; symbol/use width-height-viewBox placement; use presentation attrs can override ref style; the referenced element own transform is applied). Presentation attributes and style="..." declarations are read (fill, stroke, stroke-width, stroke-linecap, stroke-linejoin, opacity, fill/stroke-opacity), inherited from parent groups, and display:none/hidden shapes are skipped. Linear/radial gradient fills (including href inheritance, gradientUnits, gradientTransform, stop-color/stop-opacity and percentage offsets) are converted to editable vector gradient fills. SVG <text> imports as editable text objects (multi-line tspans, text-anchor, inherited font/size/color/opacity, approximate line height); check Outline SVG text in the Vector shapes panel before Import SVG to convert text to vector outlines instead when a glyph font is loaded (if no font is loaded, outline mode warns). Basic clipPath and mask shapes (userSpaceOnUse or objectBoundingBox, inherited from parent groups, multiple children unioned) clip imported shapes by boolean intersection (flattened geometry). SVG <pattern> fills are approximated by tiling parsed tile artwork and intersecting tiles with the target shape (capped tile grid). See also the queue 19 pass 2 SVG fidelity section for the newer details and limits. Not yet fully supported: automatic font matching for SVG text, external <use>, full SVG filter/mask rendering, gradient strokes, or pixel-exact pattern/tiling effects.'],
    ['Center / Flip shape','Use "Center shape", "Flip H", or "Flip V" to transform the selected vector path. With multiple vector paths selected they all center/flip.'],
    ['Vector multi-select basics','Shift-click vector shapes on the canvas (or click the shape buttons in the "Vector shapes & SVG" panel) to select several vector paths. Basic ops (Apply fill, Clear fill, Apply stroke, Center shape, Flip H/V, Pick from shape) then apply to all selected shapes. Without Shift, clicking a shape selects only that shape.'],
    ['Stroke style (basic)','Set Cap/Join and Taper start/end for the selected vector stroke, then press Apply stroke. Taper is a linear start/end width envelope for open paths.'],
    ['Stroke width profile / width tool (basic)','In the "Vector shapes & SVG" panel, choose a Width profile (Uniform, Start thin, End thin, Both thin, Pressure) and press Apply profile to set per-node stroke widths on all selected shapes. Width tool switches to the Vector tool and reminds you to drag the blue width handle on a selected node (or use the Node/Width slider, 0.05–3×). Reverse flips the width profile; Smooth softens width transitions; Copy/Paste widths transfers profiles (resampled when node counts differ); All = node sets every node to the selected node width; Reset widths clears it. Simplify removes small jitter points from the selected path. Set brush defaults saves current cap/join/taper/profile for new Vector-tool freehand strokes; freehand Vector strokes also capture pressure variation into widths when present. Widths combine with Taper and interpolate along curves. Shape tween interpolates widths when both key shapes have the profile; SVG export approximates variable widths with segmented sub-strokes (not a native SVG variable-width stroke).'],
    ['Stroke width tool, width graph and vector brush library (queue 16 pass 2)','Width (toolbar button or W key) is a dedicated sub-tool for editing stroke thickness on vector shapes: select a shape and its nodes show per-node width rings with right-hand draggable width handles. Drag a handle to set that node width multiplier (0.05x to 3x) live on the canvas, click a node or stroke to pick it, and release to commit one undo step. The Vector shapes panel adds a stroke width graph under the width controls: the cyan line plots per-node width, the dashed amber line/area plots effective width including the open-path taper envelope and profile, the selected node is highlighted, and clicking or dragging in the graph sets that node width. A pressure/taper preview canvas below the graph redraws when Cap, Join, Taper start/end or Width profile change and shows the resulting stroke. The named vector brush library offers six built-in brushes (Ink Round, Ink Pen, Marker, Soft Brush, Chalk, Calligraphy); Apply brush writes the brush cap, join, taper and width profile to selected shapes and makes it the default for new vector strokes. Save brush stores the current settings under a custom name in localStorage and in the project (vectorBrushes, restored on load); built-in names are reserved, re-saving a custom name overwrites it, and Delete brush removes saved brushes only. Limits: per-node multipliers and presets, not a full pressure-sensitive art-brush engine.'],
    ['Move whole vector shape (basic)','In Vector tool, drag inside a selected shape\'s bounds (not on a node/handle) to move the whole shape. A bounding box overlay shows the selected shape. Moving a shape also moves its linear/radial gradient fill.'],
    ['Scale / rotate vector shape (basic)','Drag a corner handle on the selected vector shape bounding box to scale from the opposite corner. Drag the top rotate handle to rotate around shape center. Gradient fills transform with the shape.'],
    ['Shape tween range (basic + hints)','Interpolates vector shapes across the From/To range on the active layer (same number of shapes and same point counts/topology). Interpolates points, width, stroke/fill alpha, widths profiles, and solid colors. Shape ease picks Linear, Ease in, Ease out, or Ease in-out for the timing curve. Shape hints (v2): go to the From frame, select the start shape with the Vector tool, choose a start node and an end node in the Hint dropdowns, then Add hint to pin that pairing (e.g. node 1 → node 4 when the end shape point order is rotated/reversed); hints can be added one by one and Clear hints removes them. Unhinted nodes pair in remaining order. Hints are stored on the start shape and are ignored if point counts differ.'],
    ['Ink bottle and merge-shape drawing modes (queue 20 pass 2)','Dedicated Ink bottle panel (Stroke / Fill / Both / Clear fill, Target Selected / All, Apply ink, Pick style including gradient stops/angle, Clear fill) applies styles in one undo step and works with multi-selection clicks; Pick style copies the selected shape style into the panel controls. Merge shape now unions the drawn freehand stroke (closed stroke ribbon) into shapes under the stroke or the explicit selection, replacing them with the boolean result and falling back to a standalone ribbon when nothing is hit; open strokes can be merged as ribbons. Merge raster and Object modes keep working. Limits: no full Animate merge/object semantics for every raster brush/shape tool, and raster tools stay raster.'],
    ['SVG fidelity, optimizer and tweened animated SVG (queue 19 pass 2)','SVG import now also supports editable <text>/<tspan> text objects (with font, size, fill, anchor, line height, opacity and viewBox scale approximated; rotated or skewed text is imported unrotated with a warning; an Outline SVG text checkbox converts text to vector outlines using a loaded glyph font instead), <pattern> tile fills (tiles generated from pattern shapes and intersected with the target shape, capped at 600 tiles), clipPath and mask geometric clipping (children unioned; luminance/alpha not evaluated), referenced <use> own transforms, nested SVG viewBox mapping and filter primitives mapped to layer FX (feGaussianBlur, feDropShadow, feFlood + feOffset + feMerge; unsupported primitives are skipped and listed in a warning). Importing through "Import SVG" adds shapes, editable text objects on the current layer, and resulting Blur/Drop shadow layer filter values; patterns/clips/masks are approximations, not a full SVG renderer. An "Optimize SVG" checkbox plus Precision (0-8, default 2) in the Vector shapes panel enables an optional optimization pass for SVG frame, sequence and animated exports: coordinates rounded, metadata/comments/title/desc stripped, empty groups removed, identical defs deduped with url()/href references rewritten; off by default so normal exports stay unchanged. "SVG anim" now produces tweened SMIL when possible: visible vector layers with a layer timeline track and stable shape geometry across the selected range get a static vector group animated with nested translate/rotate/skewX/scale animateTransform elements and opacity animate, while other layers, text and overlays remain per-frame flipbook groups in the same z-order; easing is linearly interpolated between keys, color animation is not emitted, and animated cameras or changing vector geometry fall back to the SMIL frame flipbook. The export result is exposed as window.__lastAnimatedSVG for inspection.'],
    ['Pick from shape','Copies selected vector shape fill/stroke/cap/join/taper settings into the Vector shapes & SVG controls.'],
    ['Vector multi-selection transform box (queue 15 pass 2)','Select two or more vector shapes (Shift-click shapes/nodes or shape list buttons) in Vector tool to show a shared transform box with 8 scale handles (4 corners + 4 edge midpoints), a rotation handle and a draggable pivot marker. Drag a scale handle to scale every selected shape together around the opposite anchor (points, relative bezier handle vectors, linear/radial gradient coordinates and variable-width profiles scale proportionally); drag the rotation handle to rotate the selection around the box pivot (drag the pivot marker first to move the rotation centre); drag inside the box to move all selected shapes and gradients. Each box transform is one undo step; Shift-click still toggles multi-selection. Box transform is scoped to multi-selection (individual node/handle edits use a single selection) and the custom pivot is transient, not saved in the project.'],
    ['Vector path editing (basic)','In Vector tool use Prev/Next stroke to select a stroke, then edit nodes/handles. Add/Delete node, Smooth/Corner, Close path, Simplify (reduces near-straight/tiny points), Reverse path (reverses point order and swaps handles; keeps per-node width profiles aligned), Duplicate/Delete stroke, and Apply style update the selected stroke. Limited path-editing parity (no full pen/bezier workflow).'],
    ['Vector boolean ops (basic)','Shift-click two or more closed vector shapes (or select them in the shape list), then press Union, Subtract, or Intersect in the Vector shapes panel. Union merges all selected shapes; Intersect keeps only the overlapping area; Subtract removes the other selected shapes from the lowest selected shape. Curves are flattened to straight-segment editable nodes (small simplification tolerance applied), the result keeps the lowest selected shape\'s fill/stroke style, and subtract results can contain holes (drawn and SVG-exported with even-odd fill, and ignored by hit-testing and the Fill tool). The selected shapes are replaced by the result and Undo restores them. If the result is empty (disjoint Intersect or full Subtract), the selected shapes are removed.'],
    ['Gradient handles (basic)','For a selected shape with linear/radial gradient fill, Vector tool shows on-canvas handles (A/B for linear, C/R for radial). Drag handles to adjust gradient position/radius. When Snap is enabled, handle drags follow the same grid/center-edge snapping as other pointer tools.'],
    ['Gradient handles polish (queue 17 pass 2)','Select a vector shape with a linear or radial gradient in Vector tool to show a gradient stop bar beneath its bounds with draggable stop markers. Click the bar to add a stop at that offset with the interpolated color and alpha, drag a marker to change its offset (stops live-reorder when crossing another stop), and press Delete or Backspace on the selected marker to remove it (a gradient always keeps at least 2 stops). With a stop or handle selected, Left/Right arrows nudge the stop offset by 0.01 (Shift 0.05), and arrow keys nudge gradient handles by 1 px (Shift 10 px); each keyboard press is one undo step. Gradient endpoint, center, focus and radius handles snap to the grid, canvas center/edges and shape nodes when the matching Snap options are on. Radial focus is clamped inside the radius circle and the radius has a minimum of 1; the clamped focus is honored by canvas fills and SVG radial gradients. Limits: stop colors/alpha are still edited in the panel stop list; radial focus is a point inside the circle (no separate focal radius), and a key nudge is a separate undo entry per press.'],
    ['Guides, smart guides, measurement and stage align (queue 18 pass 2)','Scene user guides draw as editor-only overlays and are saved per scene with User guides show/hide, Lock and Clear guides controls in the Grid section (Alt+click a guide, or select it and press Delete, to remove it). Turn Rulers on and drag out of the top or left ruler to create a vertical or horizontal guide; drag a guide line to move it (grid snapping applies when Snap grid is on). Guides act as snap targets for drawing/nodes and for moving layers. With Snap objects on, moving a layer shows on-canvas smart guides and distance/spacing measurements against canvas edges/center, other layer and shape bounds, and user guides; these clear when the drag ends. The Align and Distribute buttons now have a Scope selector for Layers, Text objects or Stage shapes+text, and every align/distribute action is undoable. Guides are editor overlays and are excluded from frame composition and export. Limits: guides are straight horizontal/vertical lines only, snapping uses a pixel threshold, and user guides are stored per scene rather than shared across scenes.'],
    ['Limits (current)','This is an Animate-class foundation slice, not full parity: no general bezier-accurate boolean geometry (boolean ops flatten curves to straight segments), exact vector contour-fill topology (contour fill traces a simplified pixel mask rather than solving live stroke geometry), pen-pressure/custom brush stroke profiles, full SVG import fidelity (patterns, clip/mask paths, <use> instances, text, filters, nested viewBox scaling), on-canvas gradient stop/opacity handles (edit stops in the Vector shapes panel list instead), or full symbol/text engine parity yet. Vector multi-select basics are implemented (Shift-click / shape list buttons), and basic per-node stroke width profiles are available in the Vector shapes panel. See docs/ANIMATE_PARITY_NEXT_PLAN.md.']
  ]},
  {t:'AI Assistant and Director Coach (how to use)',items:[
    ['Open AI','Click AI in the top bar. The redesigned panel has a header with a provider key button, Clear chat and Close icons, a scrollable chat log, quick prompt chips, and a multiline composer with Paste and Send.'],
    ['AI Assistant and Director Coach panel UI','Both floating panels share a refreshed dark/light theme: rounded glass panels with gradient accent lines, glowing brand orbs, compact header action groups, elevated chat bubbles with avatars, pill-style quick chips, a focus-ring composer with gradient Send button and status mode pill, and (in AI providers) card-style provider rows with grouped inputs and buttons. Director Coach uses matching gradient header, idea card, starter pills, tip callout, gradient progress bar, score/progress overview strip, card-style step checklist with active/complete/skipped states, suggestion cards, and a sticky bottom action bar (Prep Step primary). Layout adapts on mobile (edge-to-edge panels, scrollable body, larger touch targets) and honors reduced-motion preferences.'],
    ['AI providers, multi-provider routing & response formatting','Click the key button in the AI panel header to open AI providers. Add API keys for one or more providers at once: Groq, Google AI Studio (Gemini), OpenRouter, Alibaba DashScope (Qwen), OpenCode Zen, and any custom OpenAI-compatible endpoint (label, base URL, optional key, manual model ids). Keys stay in this browser (localStorage) and are never written into project files. Save & discover (or Discover all models) queries each provider models endpoint, detects free-tier models (OpenRouter zero pricing / :free ids, provider free tiers), scores capability (parameter size, model class, context length, recency) and records model health. Auto routing orders candidates Preferred (pinned in the Preferred model select) > healthy > free > capability; paid models are only fallback. On HTTP 429/rate limit or quota/billing errors the model is cooled down (Retry-After or exponential backoff) and the router fails over to the next free model or provider; 401/403 skips that provider key and 404/model errors skip the model. The footer pill shows the active provider/model and failover status. Replies stream token-by-token with a 4096-token budget (3072 for Director plans) and auto-continue when a provider stops for length, so answers, code, tables and diagrams finish cleanly. If every provider fails or no key is set, the app falls back to the built-in local assistant (and the /api/chat server Groq fallback when deployed). Formatting: Markdown pipe tables render in horizontally scrollable wrappers with padded wrapping cells; Mermaid/flowchart/graph/dot blocks, ASCII diagrams and sanitized inline SVG render in responsive auto-scaling containers; action and suggestion buttons wrap instead of clipping. Server proxy: when the app is served over http(s) (Vercel or `vercel dev`), providers that fail in the browser with a CORS/network error (for example OpenCode Zen) are retried through the same-origin `/api/chat` proxy; the browser sends the selected provider/model and key per request (never stored server-side) or the server uses provider env keys (OPENCODE_API_KEY, GROQ_API_KEY, GOOGLE_API_KEY or GEMINI_API_KEY, OPENROUTER_API_KEY, ALIBABA_API_KEY or DASHSCOPE_API_KEY). Custom endpoints stay browser-direct only. The proxy is unavailable on file:// pages and plain static localhost servers, where the message reports the direct network error and falls back to the local assistant.'], 
    ['Composer controls','Type in the composer and press Enter to send, or Shift+Enter for a new line (the box grows up to 120px). Paste appends clipboard text (uses the browser Clipboard API where allowed; otherwise press Ctrl/Cmd+V). Send shows animated thinking dots while waiting.'],
    ['Message display and actions','AI answers render as formatted chat bubbles with headings, bold text, bullet/numbered lists, inline code, code blocks and links, plus a timestamp. Hover or focus a message for Copy, Forward and (on the latest AI answer) Regenerate. Copy puts the raw answer on the clipboard. Forward opens a menu: Copy text, Send to Director Coach (moves the message into the Director idea box and opens Director), and Share... when the browser supports Web Share. Regenerate re-asks the same prompt and replaces the answer in place.'],
    ['Stop generation','While an answer is generating, the Send button becomes Stop. Click Stop to cancel the request; the bubble shows "Stopped generating." and the chat stays usable.'],
    ['Chat history and project awareness','The chat is saved in this browser (localStorage) and restored when you reopen the AI panel; Clear chat erases it. Each request includes a live project snapshot (canvas size, FPS, frame count/current frame, current scene, tool, layers, procedural flag) so the AI can answer status questions. Local quick answer: ask "What\'s in my current project?" or click Project status.'],
    ['Clear chat','Click the + icon in the AI header to start a new chat (clears the log/saved history and shows the welcome message). Disabled while an answer is generating.'],
    ['What AI can do','Explains features, tells you where to click, runs a live Project review (QA), runs safe predefined actions (rig presets, camera shake/flash, FPS, playback, motion paths, etc.), applies one-sentence scene recipes, and explains procedural scene-script / rig-spec previews and their dock.'],
    ['Project review (QA)','Ask "Review my project" or click the QA review chip for an instant local report (no API needed): snapshot (canvas, FPS, frames, duration, scenes, layers, rigs), what looks good, issues to fix (short timeline, FPS extremes, missing/unkeyed rig, hidden/locked layers, missing camera keys or impact FX, playback running, read-only procedural scene) and suggested next steps. Run it again after edits.'],
    ['Scene recipes','Examples: "smash a popup", "kick the desktop window", "punch a popup", "make it more dramatic" / "add impact fx". A smash recipe adds the popup or window target, a 16-frame kick/punch rig animation, camera shake, impact flash and (on a raster layer) a debris burst; the dramatic recipe adds shake + flash + debris. Recipes are blocked in read-only procedural previews.'],
    ['What AI cannot do','It cannot generate arbitrary drawings/images from text and cannot run arbitrary code. It uses safe predefined app actions. It cannot import files for you; use Open project.'],
    ['AI key (Groq / multi-provider)','Open the key button in the AI panel header and add keys for Groq, Google AI Studio (Gemini), OpenRouter, Alibaba DashScope (Qwen), OpenCode Zen or a custom OpenAI-compatible endpoint. Keys are stored only in this browser localStorage and are never saved in project files; Clear all keys removes them. If no browser key works, the app calls the /api/chat server fallback (GROQ_API_KEY) when deployed.'],
    ['AI troubleshooting','If opened as file://, online AI will fail; use `vercel dev` or deployed URL. If model/key fails, re-enter key. Copy/Paste/Share fall back to manual selection or clipboard shortcuts when browser permissions block them.'],
    ['Director Coach button','Opens the redesigned AI Director panel (scene planning with progress bar, scene score, suggestions and a step checklist overlay).'],
    ['Director workflow','Write a scene idea (action/shot) or click a starter chip (Notification chase / Wrong button chaos / File too big), click Generate Director Plan (or Ctrl/Cmd+Enter in the idea box), then follow steps. Best direction: short, wordless stickman stories with action + comedy + a clear everyday problem (familiar situation + visual twist, escalation, clever payoff). If online generation fails (offline, no key, invalid reply) a local quick plan is loaded from your idea keywords so you can keep working. Load Sample Plan gives an offline example.'],
    ['Director input rule','Director expects a scene idea, not a question. Question-like input is redirected to AI chat (with the question pre-filled and sent).'],
    ['Director step controls','Checklist items show time + required tool/pose/motion chips; click (or press Enter on) a step to jump the playhead to its time. Prep Step jumps to the step time, selects the Move tool for Move steps, presets the required pose/motion for the check and sets the motion-path dropdown, then you click the highlighted action button (+Rig, Desktop window, Impact FX or Stamp prop) if the step has one and click the red target. Previous reopens the prior step; Skip Step skips; Restart clears all progress; Hide/Show Guide Overlay toggles the red target, ghost pose and path overlay.'],
    ['Director feedback and persistence','Each completed step shows a green confirmation ring and advances the progress bar; a mismatched canvas click explains exactly what is missing (tool, pose, motion, playhead time, distance to target, or clicking +Rig first for hero steps). Selections reset between steps so each action is deliberate. The current plan and progress (completed/skipped, current step) are saved in this browser (localStorage) and restored on reload.'],
    ['Director status/notes/suggestions','Panel header shows plan status (sample / local quick plan labels included); the overview shows the scene score pill and progress count/percent; suggestion cards can be added into the plan; the step checklist shows active/completed/skipped states with a highlighted current step.']
  ]},
  {t:'Scene scripts, rig specs and procedural scenes',items:[
    ['What is a procedural scene?','An imported JSON description (not drawn frames) that the app renders on demand. Examples: a scene-script film spec (project_id / total_steps / fps / acts / captions / follower_keyframes / comments / flash_times_sec / audio_cues / style), a static rig-spec (canvas + joints + render_order), or an animated rig spec (canvas + local_walk_cycle_keyframes_24f or timeline_keyframes, fps, optional environment/camera/props/walk_mechanics/interpolation). Open the file with Open project.'],
    ['Scene-script film preview','The spec becomes one scene named after project_id / animation_id with a single "Scene Script" layer and one frame per step (total_steps / total_frames / duration_seconds × fps). Playback and export render the parented hero, HUD follower pill, acts/backgrounds, captions, comments, flash frames, camera shake, floor/stairs/props and title cards from the spec. FPS comes from the spec (fps / frame_rate / step_sec) and is locked.'],
    ['Scene-script dock (below timeline)','Appears only while a procedural scene is active. Header shows title, current Act label, Speed buttons (0.5× / 1× / 2× / 4× by default from playback_speeds; changing speed mid-playback keeps the clock continuous), Restart (jumps to step 0), and one button per Act (jumps to that act start).'],
    ['PRINT SPEED strip','A horizontal strip of one thumbnail per second of film time with the follower count at that second; thumbnails are drawn lazily and refreshed when fonts load. Click a thumbnail (or use the mouse wheel over the strip) to jump to that second. The readout shows step / total, time / duration, current second and live follower count; the active second and act auto-highlight and auto-scroll during playback.'],
    ['Rig-spec previews','A static rig spec (joints + render_order) opens as one static art frame in a single "Stickman" layer. An animated rig spec (local_walk_cycle_keyframes_24f or timeline_keyframes) opens as a procedural scene with one frame per timeline frame at the spec fps, rendered with the layered environment, camera, birds, particles, props/phone/stand, outlines and bezier easing. Both are read-only previews.'],
    ['Read-only guard on procedural scenes','Drawing, editing, frame/layer/camera/timeline/range operations, rig/pose edits, stamps, debris, shatter, smear, trail, backdrops, paste, rotation/spin, FPS presets and similar mutations are blocked with a notice ("This is a procedural scene preview (read-only)..."). You can still play/scrub/view, copy the scene (the copy keeps the scene script), save the project, and export clip/film/PNG/spritesheet. Use New or New at size to start a drawable project.'],
    ['Scene-script audio cues','If the spec has audio_cues, cues fire during playback and are synthesized/scheduled through the FX audio bus. Exports (fast clip, film, realtime recorder) include the same cues and honor the FX volume, mute and pan controls. Cue definitions accept time_sec / step / sec, or a step_range with every_steps_before_55s / every_steps_after_55s, plus type and freq_hz.'],
    ['Saving and copying script scenes','Save project writes the original spec back as the scene\'s sceneScript (frames are not baked), so reopening restores the procedural preview and dock. Copy scene duplicates the script scene and keeps it live. Autosave pauses for procedural previews so it does not overwrite a working project.'],
    ['Limits of procedural previews','Procedural scenes cannot be painted over, keyframed, or converted to raster frames. They have one render layer; edit the source JSON and reopen it to change timing, acts, captions, cues or rigs. Scene-script rendering is a separate code path from normal frame compositing, so normal editing tools do not modify it.']
  ]},
  {t:'Saving, exporting, and file behavior',items:[
    ['Autosave','Edits are autosaved to browser-local IndexedDB about 1.5 seconds after the last change (longer for large canvases or heavy audio). Open the Project menu to see the Autosave status: pending, saving, saved with time, restored, or failed. Switching tabs/apps or closing the page flushes a pending autosave immediately, and the latest autosave is restored automatically on the next launch. If status says Autosave failed, or browser storage was cleared, use Save project for a file backup and Versions for manual-save recovery snapshots. Autosave is convenience, not a replacement for file saves.'],
    ['Save project (.flipbook.json)','Best for full editable backup/sharing. Saves project format v3 (`v:3`, `format:"flipbook"`, `tlv:1`) with a project-level symbol `library` plus all scene/frame/layer/rig/camera/prop data; imported scene-script specs are stored as sceneScript so procedural scenes survive save/open. The download name uses the current scene name (for example My-Scene.flipbook.json).'],
    ['Open project','Loads a saved .flipbook.json project. Older files are migrated automatically on open: flat legacy projects (frames at top level), v1 projects without a version, v2/timeline-v1 (`tlv:1`) projects, and old nested-cycle projects with project-level symbols or layer nest data. Project-level symbols become the v3 symbol library and legacy `syms` aliases are normalized to `symbols`. Malformed files show a plain-language reason in the status bar instead of a generic failure (for example invalid JSON, missing scenes, or an invalid canvas size); projects made by a newer format version are refused with a clear message. Also accepts external scene-script JSON and rig-spec JSON (see the procedural-scenes section). You can also drag and drop a .json project/pose-library file onto the app window to open/import it.'],
    ['Drag & drop / paste images','Drop an image file (PNG/JPG/WebP/GIF/SVG) onto the app to import it as a prop/stamp. You can also paste an image from the clipboard (when not typing in a text field) to import it as a prop/stamp.'],
    ['Frame PNG','Single frame image export. Good for thumbnails or quick sharing.'],
    ['Spritesheet','One image containing a frame range in a grid. Good for game engines/pipelines.'],
    ['PNG Seq (ZIP)','One PNG per frame in a ZIP. Good for external video editors/compositors.'],
    ['Export clip / Export film','Video export. Clip = current scene range. Film = all scenes in sequence. Video frames are sampled continuously at scene FPS (fractional timeline interpolation included), with total duration and audio timing preserved. Procedural scene-script scenes are rendered from their script and their audio cues are mixed through the FX bus. Audio support depends on browser/export path.'],
    ['Alpha exports','Use Alpha checkbox for transparent PNG/Spritesheet/PNG Seq. Video export does not use the same transparent-alpha workflow.']
  ]},
  {t:'Keyboard shortcuts and tips',items:[
    ['Space','Play/Stop.'],
    ['Left / Right Arrow','Previous / Next frame.'],
    ['Home / End','Jump to first / last frame.'],
    ['N','New frame.'],
    ['D','Duplicate current frame.'],
    ['I','Toggle onion skin.'],
    ['B / E / G / L / R / O / X / M / T / S / A / P / Y','Select tool (Brush/Eraser/Fill/Line/Box/Ellipse/Text/Move/Rotate/Scale/Lasso/Stamp/Beam).'],
    ['[ and ]','Decrease/increase brush size.'],
    ['Ctrl/Cmd+Z','Undo.'],
    ['Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z','Redo.'],
    ['Ctrl/Cmd+C / Ctrl/Cmd+V','Copy/Paste frame.'],
    ['0','Fit canvas to view.'],
    ['Mouse wheel over stage','Zoom in/out.'],
    ['Practical tip','For smooth action: use Duplicate frame, Onion skin, small pose changes, camera easing, and Action Polish (smear/trail/hit-freeze).']
  ]},
  {t:'Advanced Animation Suite (Pro Upgrades)',items:[
    ['FABRIK & Spring-Bone Physics','Advanced multi-joint FABRIK inverse kinematics solver and spring-bone dynamic physics for hair, tail, and cape simulation.'],
    ['Art Brushes & Macro Suite','Procedural art-brush presets (calligraphy, chisel, ink splash, neon) and full macro recording/playback/export suite.'],
    ['Action FX & Vector Pathfinder','AvA-style speed lines, impact shockwaves, slashes, and advanced vector knife-tool slicing & pathfinder operations.'],
    ['Audio Hit Markers & Character Manager','Frame-accurate audio transient hit markers and multi-character depth grouping & sorting manager.'],
    ['Persistent Pro UI Theme','Seamless dark/light mode workspace with local storage persistence and zero-flash initialization.']
  ]},
  {t:'Troubleshooting and known limits',items:[
    ['AI says local file / CORS / 404','Open via deployed URL or run locally with `vercel dev` so `/api/chat` exists.'],
    ['Director returns invalid plan / 502','Retry with a clear scene idea (not a question). If online fails the app now loads a local quick plan from your idea keywords (labelled "Local quick plan"); check Groq key/model availability for AI-generated plans. Use AI chat for guidance.'],
    ['Video export fails','Browser codec support varies. Try another browser, shorter range, or use PNG Seq/Spritesheet.'],
    ['No sound in export/playback','Make sure audio files are imported and browser allows playback. Some exports depend on supported recorder/encoder paths.'],
    ['Saved project missing some media','Use Save project for full project JSON; also keep original imported media files when possible.'],
    ['Commands / JS runner','Side panel: Commands / JS runner. Run small JS commands against the live studio, repeat last runnable command, copy/export command history JSON, and clear history. History is session-only and records runner actions plus a few hooked actions (align/distribute, SVG exports) as a scoped JSFL-style start; not a full command-recording macro system.'],
    ['Warp mesh pass 2 (pins, resample, smooth)','Warp mesh card under Layer controls (Warp / Reset warp / Mesh grid / Bind mesh / Warp edit): choose Cols/Rows (1-12) before Mesh grid; Resample rebuilds the current warp grid to the chosen size, bilinearly carrying offsets and carrying pins to the nearest nodes (also converts legacy 4-corner warp). With Warp edit on, click a grid point to select it and drag to move it; pinned points (cyan squares in the overlay, white halo on the selected point) refuse drag. Pin point toggles the selected point, Unpin all clears pins, Smooth relaxes offsets one Laplacian pass while pinned points stay fixed, Validate reports grid points/triangles/degenerate triangles. Bind mesh deforms unpinned points from the current bone pose delta (or rig bind pose -> current pose) using bone envelope deformation and the Bind strength field (0-1); pinned points are skipped. Warp mesh data (grid size, offsets, pins, showGrid, on) persists in project pack/unpack. Scoped: raster/image layer warp grid only (not full mesh-skinning for vector/rig drawing), simple affine-triangle subdivision (not cage/FFD), no per-frame mesh animation/tween workflow.'],
    ['Manual is master reference (IMPORTANT)','Whenever any UI/feature changes, update `USER_MANUAL_SECTIONS` in `js/app/08-frames-manual-boot.js` (and bump `USER_MANUAL_VERSION`) in the same change. Keep `index.html` and `Flipbook Studio.html` synced.'],
    ['Current limits','No full bone/mesh IK rig, no full Animate-style Movie Clip/Graphic/Button symbol authoring system (nested-cycle editing/symbol-instance foundations exist), no full multi-plane 3D camera/frustum extrusion (camera and layer 3D are planar perspective projections), no full shape boolean/paint-bucket workflow, no node compositor, no arbitrary AI image generation, and shape tween/physics are still basic. Vector paths now support editable Bezier nodes, fills/gradients, and SVG frame/sequence export (see roadmap). Render/export now uses one deterministic frame-at-tFloat contract across preview playback, PNG/PNG-seq/spritesheet/HTML/video, and SVG sampling; SVG still embeds raster/rig layers and caption/flash overlays as PNG images and does not vectorize every editor overlay/effect. Imported scene-script and rig-spec scenes are read-only procedural previews: edit the JSON and reopen rather than editing frames in the studio.']
  ]},
  {t:'Production workflow: exposure sheet, symbols, cleanup, action, preflight',items:[
    ['Exposure beats and range holds','Open Tracks to show the Exposure strip above the frame cards. Select frames (click / Ctrl-click / Shift-click) or set From/To, choose Beat (Anticipation, Breakdown, Contact, Impact, Impact hold, Recovery, Key pose), then Mark beat or one of the ANT/BRK/CON/IMP/HLD/REC/KEY buttons. Jump between beats with Beat left/right. Use Hold + Set hold to set the exposure length for the whole selection/range. For a contiguous selected range on the active layer, choose Span easing (Linear / Ease in / Ease out / Ease in/out) then Apply ease to key/apply an eased transform span; Clear span returns to automatic adjacent-key interpolation. Copy key stores the active layer pose at the current frame, Paste key applies it to selected frames, and Move key right shifts the current layer key one frame forward. Frame cards show held (amber underline), layer-key (pink outline), interpolated (hatched) and beat badges; beats/labels are also drawn beside the audio waveform.'],
    ['Waveform cue editing','In the Audio card, drag a beat marker (top of waveform), a red FX clip, or a custom marker pin (bottom marker lane) to move it; all snap to frame boundaries. Drag the right edge of an FX clip to trim its duration snapped to a frame boundary. The Cue bar below the waveform lists beat cues, FX clips and custom markers; choose one to edit its Name (beat label, FX clip name or marker label), Frame, marker Color, FX Dur, FX Fade in and Fade out, then Apply, or Del to remove it. + Marker adds a custom marker at the current frame using the Name and Color fields; markers are saved per scene in project JSON and marker drags/edits/adds/deletes are undoable. FX clip duration trim, clip volume and linear fades are clamped to the clip (fades cannot overlap) and are applied consistently in preview playback, WAV range/audio sidecar export and MP4/WebM video export; the FX track fader, mute/solo and scene fades wrap them. Clip fades persist in project JSON and are part of the same undo/redo snapshots. Scene audio cues are routed through the FX track fader, mute/solo, pan and scene fades consistently, WAV range/sidecar export schedules them at their exact time offset (no lead-in drift), and sub-range audio starts at the selected frame boundary. Waveform drags, region moves and cue bar edits are undoable.'],
    ['Timeline undo/redo','Hold changes, beat/label edits, frame insert/duplicate/delete/move/reorder, range insert/paste/remove/tag, and hit-freeze/smear frame inserts are recorded as workspace snapshots. Ctrl/Cmd+Z and Redo restore frame order, holds, labels, layers and timeline keys together.'],
    ['Symbol instances: proportions, replace, break link','In Symbols, Scale X is symZ and Scale Y is symSY. Keep proportions mirrors both values; turn it off for independent squash/stretch. Apply writes X/Y scale to the selected instance (or symbol default). Break link bakes that instance animation into independent raster frames on the layer (keep timeline transforms editable). Replace with + Replace everywhere repoints every instance of the current symbol, including nested symbol sources and other scenes, to the target symbol.'],
    ['Non-destructive vector cleanup','With a frame/layer containing vector strokes, use Vector Path > Stroke cleanup. Thickness % and Smoothing % are re-applied from the stored original geometry/style; Recolor optionally sets a new color. Reset to original restores the original points, width and color. Selected strokes are targeted when a vector selection exists, otherwise all strokes on the active frame/layer.'],
    ['Action beats, squash/stretch/smear and comparison','In FX > Action Beats, Compare & Preflight, Squash/Stretch write editable transform keys on the current frame (rig layers use the rig squash/stretch controls), Smear inserts a blended follow-through frame, and Reset clears the key. Side-by-side compare shows the current frame beside the previous/next beat key or the imported reference image. Key ghost on canvas overlays the previous/next key pose of the active layer (blue/orange tint) and Motion arc draws the sampled path with key dots; overlays are editor-only and never exported.'],
    ['Export preflight and interchange limits','Run export preflight to list scene stats, missing symbol links, blank frames, hidden/guide layers, baked filters/masks, rig/vector counts, audio cues and format-specific limitations (Project JSON, PNG/spritesheet, WebM/MP4, GIF/APNG, SVG, Lottie, standalone HTML). Import limits: PSD/AI/PDF are best-effort, SWF/FLA are not executed directly, and video import is for Pose Capture reference.'],
    ['Project round-trip fields','Beat labels, non-uniform symbol scale/proportion flags and vector cleanup originals persist in .flipbook.json. Existing label/comment/color/timing/layer/audio fields keep their previous behavior.']
  ]}
];
function openManual(){
  const wrap=document.createElement('div');
  wrap.className='manual-wrap';

  const h=document.createElement('div');
  h.className='manual-head';
  h.innerHTML='<div class="manual-kicker">Flipbook Studio &middot; Reference</div>'
    + '<h2 class="manual-title">User Manual</h2>'
    + '<div class="manual-sub">Master reference for tools, timeline, motion, audio, and export. Version <b>' + USER_MANUAL_VERSION + '</b></div>';
  wrap.appendChild(h);

  const tools=document.createElement('div');
  tools.className='manual-tools';
  const search=document.createElement('input');
  search.type='search';
  search.className='manual-search';
  search.placeholder='Search the manual (timeline, tween, camera, export, rig, alpha...)';
  const count=document.createElement('span');
  count.className='manual-count';
  const clear=document.createElement('button');
  clear.className='manual-clear';
  clear.type='button';
  clear.textContent='Clear';
  clear.onclick=()=>{search.value='';render('');try{search.focus()}catch(e){}};
  tools.append(search,count,clear);
  wrap.appendChild(tools);

  const nav=document.createElement('nav');
  nav.className='manual-nav';
  nav.setAttribute('aria-label','Manual sections');
  wrap.appendChild(nav);

  const content=document.createElement('div');
  content.className='manual-content';
  wrap.appendChild(content);

  function highlight(el,text,q){
    if(!q){el.textContent=text;return}
    const lower=text.toLowerCase(),needle=q.toLowerCase();
    let i=0,at;
    while((at=lower.indexOf(needle,i))>=0){
      if(at>i)el.appendChild(document.createTextNode(text.slice(i,at)));
      const m=document.createElement('mark');
      m.className='manual-hit';
      m.textContent=text.slice(at,at+needle.length);
      el.appendChild(m);
      i=at+needle.length;
    }
    if(i<text.length)el.appendChild(document.createTextNode(text.slice(i)));
  }
  function render(filter=''){
    const raw=(filter||'').trim();
    const q=raw.toLowerCase();
    content.innerHTML=''; nav.innerHTML='';
    let total=0;
    USER_MANUAL_SECTIONS.forEach((sec,si)=>{
      const items=sec.items.filter(([name,desc])=>!q || (name+' '+desc+' '+sec.t).toLowerCase().includes(q));
      if(!items.length) return;
      total += items.length;
      const chip=document.createElement('button');
      chip.type='button';
      chip.className='manual-chip';
      chip.textContent=sec.t;
      chip.title='Jump to '+sec.t;
      chip.onclick=()=>{ const el=content.querySelector('[data-sec="'+si+'"]'); if(el) el.scrollIntoView({behavior:'smooth',block:'start'}); };
      nav.appendChild(chip);

      const s=document.createElement('section');
      s.className='manual-section';
      s.dataset.sec=String(si);
      const sh=document.createElement('h3');
      highlight(sh,sec.t,q);
      s.appendChild(sh);

      const list=document.createElement('div');
      list.className='manual-items';
      items.forEach(([name,desc])=>{
        const row=document.createElement('article');
        row.className='manual-item';
        const n=document.createElement('b');
        highlight(n,name,q);
        const d=document.createElement('span');
        highlight(d,desc,q);
        row.append(n,d); list.appendChild(row);
      });
      s.appendChild(list); content.appendChild(s);
    });
    count.textContent=total+' item'+(total===1?'':'s')+(q?' matching "'+raw+'"':' total');
    clear.hidden=!q;
    if(!total){
      const empty=document.createElement('div');
      empty.className='manual-empty';
      empty.innerHTML='<b>No matches</b><span>Try timeline, tween, camera, export, alpha, rig, onion, audio, or save.</span>';
      content.appendChild(empty);
    }
  }
  search.addEventListener('input',()=>render(search.value));
  render('');
  show(wrap,'Master manual: search, jump to a section, then close by clicking outside the popup.',null);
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
    if(window.AvaRender&&window.AvaRender.renderFrame)window.AvaRender.renderFrame(tx,SC[si],frames,fi,{alpha:alpha,bg:bg,cameras:CAM,caps:CAPS,flashes:SC[si].flashes||FLASHES,mode:'png-seq'});else camDraw(tx,fr,alpha?'transparent':bg,camAt(fi),CAPS,fi,SC[si].flashes||FLASHES);
    const blob = await new Promise(r=>tmp.toBlob(r,'image/png'));
    if(!blob) continue;
    const buf = new Uint8Array(await blob.arrayBuffer());
    files.push({name:`frame_${String(fi+1).padStart(pad,'0')}.png`, data:buf});
    if(i%5===0){ $('info').textContent=`Exporting PNG sequence ${i+1}/${count}...`; await new Promise(r=>setTimeout(r,0)); }
  }
  const _meta = (window.AvaExportExtras&&window.AvaExportExtras.buildSequenceMeta)?window.AvaExportExtras.buildSequenceMeta({
    sceneName:(SC[si]&&SC[si].n)||'', width:W, height:H, fps:+$('fps').value||12, alpha:alpha, frameStart:a,
    frames:frames.slice(a,b+1).map(f=>({hold:Math.max(1,+f.h||1),label:f.label,comment:f.comment})),
    files:files.map(f=>f.name), pad:pad, pattern:'frame_%0'+pad+'d.png'
  }):null;
  if(_meta) files.push({name:'meta.json', data:new TextEncoder().encode(JSON.stringify(_meta,null,2))});
  const zip=makeZip(files);
  const im=document.createElement('div'); im.textContent='PNG sequence ZIP ready (includes meta.json).';
  show(im,`PNG sequence exported (${count} frames${alpha?', transparent':''}). ZIP includes meta.json (frame holds/labels/timings${alpha?', alpha video ffmpeg hints':''}).`,{b:zip,n:'frames-seq-'+(si+1)+'.zip'});
  if(window.__exportExtrasMetaButton && _meta) window.__exportExtrasMetaButton(_meta,'sequence-'+(si+1)+'.meta.json');
  $('info').textContent=`PNG sequence exported (${count} frames).`;
  } finally { busy=false; $('exseq').disabled=false; sync(); }
};
const exhtmlBtn=document.getElementById('exhtml');
const exinteractiveBtn=document.getElementById('exinteractive');
window.__exportInteractiveHTML = async function(options){
  options = options || {};
  if(busy) return null;
  if(playing) stop();
  commit();
  const IE = window.AvaInteractiveExport;
  const R = window.AvaRuntimePlayer;
  if(!IE || typeof IE.buildInteractiveHTML !== 'function'){
    if($('info')) $('info').textContent='Interactive HTML export module unavailable.';
    return null;
  }
  busy = true; if(exinteractiveBtn) exinteractiveBtn.disabled = true;
  try{
    const alpha = options.alpha != null ? !!options.alpha : !!($('expAlpha') && $('expAlpha').checked);
    const AM = window.AvaAudioMix;
    const compactAudio = options.compactAudio != null ? !!options.compactAudio : !!($('expCompactAudio') && $('expCompactAudio').checked);
    const audioStats = [];
    const fpsDefault = +(SC[si] && SC[si].fps) || +$('fps').value || 12;
    const project = {
      v: 3, format: 'flipbook',
      title: (SC[si] && SC[si].n) || 'Flipbook Interactive',
      si: si, width: W, height: H, fps: fpsDefault,
      preloader: (window.__getPreloaderSetting ? window.__getPreloaderSetting()
        : (R && R.normalizePreloader ? R.normalizePreloader(window.__preloaderSetting) : (window.__preloaderSetting || null))),
      scenes: SC.map(function(s){
        return {
          n: s.n, fps: +s.fps || fpsDefault, bg: s.bg || bg,
          components: Array.isArray(s.components) ? s.components : [],
          inputs: (R && R.sanitizeInputTriggers) ? R.sanitizeInputTriggers(s.inputs || []) : (Array.isArray(s.inputs) ? s.inputs : []),
          frames: (s.frames || []).map(function(f){
            return { h: f.h || 1, label: f.label || '', actions: Array.isArray(f.actions) ? f.actions : [] };
          })
        };
      }),
      library: (window.UP && Array.isArray(window.UP.syms)) ? window.UP.syms
        : (typeof UP !== 'undefined' && Array.isArray(UP) ? UP : [])
    };
    const temp = mk(), tx = temp.getContext('2d');
    const sceneAssets = [];
    let renderedFrames = 0;
    for(let sci = 0; sci < SC.length; sci++){
      const s = SC[sci];
      const frs = s.frames || [];
      const frameAssets = [];
      $('info').textContent = `Exporting interactive HTML scene ${sci + 1}/${SC.length}...`;
      for(let fi = 0; fi < frs.length; fi++){
        tx.setTransform(1, 0, 0, 1, 0, 0);
        tx.clearRect(0, 0, W, H);
        if(window.AvaRender && window.AvaRender.renderFrame){
          window.AvaRender.renderFrame(tx, s, frs, fi, {
            alpha: alpha, bg: s.bg || bg,
            cameras: s.cam || s.cameraTimeline || [],
            caps: s.caps || [], flashes: s.flashes || [],
            mode: 'interactive-html'
          });
        } else if(sci === si){
          camDraw(tx, frs[fi], alpha ? 'transparent' : bg, camAt(fi), CAPS, fi, s.flashes || FLASHES);
        }
        frameAssets.push(temp.toDataURL(alpha ? 'image/png' : 'image/jpeg', alpha ? undefined : 0.88));
        renderedFrames++;
        if(fi % 4 === 0){
          $('info').textContent = `Exporting interactive HTML ${fi + 1}/${frs.length} frames in scene ${sci + 1}...`;
          await new Promise(r => setTimeout(r, 0));
        }
      }
      let audio = '';
      try{
        if(AM && AM.hasSceneAudio && AM.hasSceneAudio(s) && AM.renderOfflineMix && AM.audioBufferToWav && frs.length){
          $('info').textContent = `Rendering interactive audio for scene ${sci + 1}...`;
          try{ if(typeof ensureAudioReady === 'function') await ensureAudioReady(s); }catch(e){}
          const mix = await AM.renderOfflineMix([{ s: s, a: 0, b: frs.length - 1 }], { sampleRate: 48000 });
          if(mix && mix.length){
            const rawBytes = 44 + mix.length * Math.min(2, Math.max(1, mix.numberOfChannels || 2)) * 2;
            const wb = (compactAudio && AM.audioBufferToCompactWav) ? AM.audioBufferToCompactWav(mix) : AM.audioBufferToWav(mix);
            audioStats.push({ scene: sci, duration: +(mix.duration || (mix.length / (mix.sampleRate || 48000))).toFixed(3), rawBytes: rawBytes, bytes: wb.size || 0, compact: !!compactAudio });
            audio = await new Promise((res, rej) => {
              const rd = new FileReader();
              rd.onload = () => res(String(rd.result || ''));
              rd.onerror = () => rej(rd.error);
              rd.readAsDataURL(wb);
            });
          }
        }
      }catch(e){ console.warn('Interactive HTML audio skipped', e); audio = ''; }
      sceneAssets.push({ frames: frameAssets, audio: audio });
      await new Promise(r => setTimeout(r, 0));
    }
    const html = IE.buildInteractiveHTML(project, { scenes: sceneAssets }, {
      title: project.title, width: W, height: H, alpha: alpha,
      sceneIdx: si, autoplay: !!options.autoplay
    });
    const filename = 'interactive-' + (si + 1) + '.html';
    const totalRaw = audioStats.reduce(function (a, x) { return a + (x.rawBytes || 0); }, 0);
    const totalBytes = audioStats.reduce(function (a, x) { return a + (x.bytes || 0); }, 0);
    const audioWarning = (AM && AM.audioPayloadWarning) ? AM.audioPayloadWarning(totalRaw, compactAudio ? totalBytes : Math.round(totalRaw / 12), compactAudio) : '';
    const audioInfo = { compact: compactAudio, rawBytes: totalRaw, bytes: totalBytes, scenes: audioStats, warning: audioWarning };
    const result = {
      html: html, filename: filename, project: project,
      sceneCount: SC.length, frameCount: renderedFrames, bytes: html.length,
      audio: audioInfo, warning: audioWarning
    };
    window.__lastInteractiveExport = result;
    if(options.download !== false){
      const blob = new Blob([html], { type: 'text/html' });
      const im = document.createElement('div'); im.textContent = 'Interactive HTML bundle ready.';
      show(im, `Interactive HTML5 bundle exported (${result.sceneCount} scenes, ${result.frameCount} frames; player JS + assets + scene/symbol JSON).${audioWarning ? ' Audio warning: ' + audioWarning : ''}`, { b: blob, n: filename });
    }
    $('info').textContent = `Interactive HTML bundle exported (${result.sceneCount} scenes, ${result.frameCount} frames).${audioWarning ? ' ' + audioWarning : ''}`;
    if(typeof flash === 'function') flash(audioWarning ? ('HTML audio warning: ' + audioWarning) : 'Interactive HTML bundle exported');
    return result;
  }catch(e){
    console.error(e);
    $('info').textContent = 'Interactive HTML export failed: ' + ((e && e.message) || e);
    if(typeof flash === 'function') flash('Interactive HTML export failed');
    return null;
  }finally{
    busy = false;
    if(exinteractiveBtn) exinteractiveBtn.disabled = false;
    sync();
  }
};
if(exinteractiveBtn) exinteractiveBtn.onclick = () => {
  if(window.__exportInteractiveHTML) window.__exportInteractiveHTML();
};
if(exhtmlBtn) exhtmlBtn.onclick=async()=>{
  if(busy) return; if(playing)stop(); commit(); busy=true; exhtmlBtn.disabled=true;
  try{
    const a=LO(), b=HI(); const count=Math.max(1,b-a+1);
    const fps=+(SC[si]?.fps||+$('fps').value||12);
    const alpha=$('expAlpha')&&$('expAlpha').checked;
    const tmp=mk(), tx=tmp.getContext('2d');
    const imgs=[]; const holds=[];
    $('info').textContent='Exporting HTML playback...';
    for(let i=0;i<count;i++){
      const fi=a+i; const fr=frames[fi]; if(!fr) continue;
      tx.setTransform(1,0,0,1,0,0); tx.clearRect(0,0,W,H);
      if(window.AvaRender&&window.AvaRender.renderFrame)window.AvaRender.renderFrame(tx,SC[si],frames,fi,{alpha:alpha,bg:bg,cameras:CAM,caps:CAPS,flashes:SC[si].flashes||FLASHES,mode:'html-playback'});else camDraw(tx,fr,alpha?'transparent':bg,camAt(fi),CAPS,fi,SC[si].flashes||FLASHES);
      imgs.push(tmp.toDataURL(alpha?'image/png':'image/jpeg', alpha?undefined:0.88));
      holds.push(Math.max(1, +fr.h||1));
      if(i%5===0){ $('info').textContent=`Exporting HTML playback ${i+1}/${count}...`; await new Promise(r=>setTimeout(r,0)); }
    }
    let audioDataUri='';
    let audioRawBytes=0, audioPayloadBytes=0, audioWarning='', audioDuration=0;
    const compactAudio=!!($('expCompactAudio')&&$('expCompactAudio').checked);
    try{
      const AM=window.AvaAudioMix;
      if(AM&&AM.hasSceneAudio&&AM.hasSceneAudio(SC[si])&&AM.renderOfflineMix&&AM.audioBufferToWav){
        $('info').textContent='Rendering HTML audio mix...';
        try{ if(typeof ensureAudioReady==='function') await ensureAudioReady(SC[si]); }catch(e){}
        const mix=await AM.renderOfflineMix([{s:SC[si],a:a,b:b}],{sampleRate:48000});
        if(mix&&mix.length){
          audioRawBytes=44+mix.length*Math.min(2,Math.max(1,mix.numberOfChannels||2))*2;
          audioDuration=+(mix.duration||(mix.length/(mix.sampleRate||48000))).toFixed(3);
          const wb=(compactAudio&&AM.audioBufferToCompactWav)?AM.audioBufferToCompactWav(mix):AM.audioBufferToWav(mix);
          audioPayloadBytes=wb.size||0;
          audioDataUri=await new Promise((res,rej)=>{const rd=new FileReader();rd.onload=()=>res(String(rd.result||''));rd.onerror=()=>rej(rd.error);rd.readAsDataURL(wb);});
          if(AM.audioPayloadWarning) audioWarning=AM.audioPayloadWarning(audioRawBytes,compactAudio?audioPayloadBytes:Math.round(audioRawBytes/12),compactAudio);
        }
      }
    }catch(e){ console.warn('HTML audio export skipped',e); audioDataUri=''; }
    const title = (SC[si]?.n || 'Flipbook export').replace(/[<>&"]/g,'');
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="render-contract" content="${(window.AvaRender&&window.AvaRender.CONTRACT)||'ava-render/1'}"><title>${title} - Playback</title>
<style>body{margin:0;background:#111;color:#eee;font:14px system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center}.wrap{max-width:min(96vw,1100px);width:100%;padding:16px}canvas{width:100%;height:auto;background:#000;border-radius:8px;display:block}.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}button{padding:8px 12px}input[type=range]{flex:1}.muted{color:#aaa;font-size:12px}</style></head>
<body><div class="wrap"><canvas id="c" width="${W}" height="${H}"></canvas>${audioDataUri?`<audio id="au" preload="auto" src="${audioDataUri}" style="display:none"></audio>`:''}
<div class="row"><button id="p">Play</button><label>Frame <input id="s" type="range" min="0" max="${Math.max(0,imgs.length-1)}" value="0"></label><span id="i" class="muted"></span></div>
<div class="muted">Standalone playback export (flattened frames). FPS ${fps}. Frames ${imgs.length}.${audioDataUri?' Audio mix included.':''}</div></div>
<script>
const imgs=${JSON.stringify(imgs)}; const holds=${JSON.stringify(holds)}; const fps=${fps};
const c=document.getElementById('c'), x=c.getContext('2d'), p=document.getElementById('p'), s=document.getElementById('s'), info=document.getElementById('i');
const au=document.getElementById('au'); const fstart=[]; let totalDur=0; for(let k=0;k<holds.length;k++){ fstart.push(totalDur); totalDur+=(holds[k]||1)/fps; }
let i=0, play=false, holdLeft=holds[0]||1, last=0, acc=0;
const im=imgs.map(src=>{const m=new Image(); m.src=src; return m;});
function syncAu(restart){ if(!au||!au.getAttribute('src')) return; const t=Math.min(Math.max(0,fstart[i]||0),Math.max(0,totalDur-0.01)); try{ if(play){ if(restart||au.paused||Math.abs((au.currentTime||0)-t)>0.15){ au.currentTime=t; const pr=au.play(); if(pr&&pr.catch) pr.catch(()=>{}); } } else { au.pause(); au.currentTime=t; } }catch(e){} }
function draw(){const m=im[i]; x.clearRect(0,0,c.width,c.height); if(m&&m.complete) x.drawImage(m,0,0,c.width,c.height); s.value=String(i); info.textContent=(i+1)+'/'+imgs.length+' (hold '+(holds[i]||1)+')';}
function step(ts){ if(!play){ last=ts; requestAnimationFrame(step); return; } if(!last) last=ts; acc += (ts-last)/1000; last=ts; const dt=1/Math.max(1,fps); let wrapped=false; while(acc>=dt){ acc-=dt; holdLeft--; if(holdLeft<=0){ i=(i+1)%imgs.length; holdLeft=holds[i]||1; if(i===0) wrapped=true; } } if(wrapped) syncAu(true); draw(); requestAnimationFrame(step); }
p.onclick=()=>{ play=!play; p.textContent=play?'Pause':'Play'; syncAu(false); };
s.oninput=()=>{ i=Math.max(0,Math.min(imgs.length-1,+s.value||0)); holdLeft=holds[i]||1; syncAu(false); draw(); };
if(au) au.onended=()=>{ if(play){ i=0; holdLeft=holds[0]||1; acc=0; syncAu(true); draw(); } };
Promise.all(im.map(m=>m.complete?Promise.resolve():new Promise(r=>{m.onload=m.onerror=r;}))).then(()=>{ draw(); requestAnimationFrame(step); });
<\/script></body></html>`;
    const blob=new Blob([html],{type:'text/html'});
    const im=document.createElement('div'); im.textContent='HTML playback export ready.';
    const audioInfo={compact:compactAudio,rawBytes:audioRawBytes,bytes:audioPayloadBytes,duration:audioDuration,warning:audioWarning};
    window.__lastHtmlPlaybackExport={filename:'playback-'+(si+1)+'.html',frames:count,fps:fps,bytes:html.length,audio:audioInfo};
    show(im,`Standalone HTML playback exported (${count} flattened frames${audioDataUri?', audio mix':''}).${audioDataUri&&audioWarning?' Audio warning: '+audioWarning:''}`,{b:blob,n:'playback-'+(si+1)+'.html'});
    $('info').textContent=`HTML playback exported (${count} frames${audioDataUri?', with audio':''}).${audioDataUri&&audioWarning?' '+audioWarning:''}`;
    if(typeof flash==='function') flash(audioDataUri&&audioWarning?('HTML audio warning: '+audioWarning):'HTML playback exported');
  } finally { busy=false; exhtmlBtn.disabled=false; sync(); }
};
$('exp').onclick=()=>{const c=mk(),x=c.getContext('2d'); const alpha=$('expAlpha')&&$('expAlpha').checked; if(window.AvaRender&&window.AvaRender.renderFrame)window.AvaRender.renderFrame(x,SC[si],frames,cur.f,{alpha:alpha,bg:bg,cameras:CAM,caps:CAPS,flashes:SC[si].flashes||FLASHES,mode:'png-frame'});else camDraw(x,frames[cur.f],alpha?'transparent':bg,camAt(cur.f),CAPS,cur.f,SC[si].flashes||FLASHES); const i=new Image();i.src=c.toDataURL('image/png');c.toBlob(b=>show(i,(alpha?'Transparent ':'')+'Frame PNG exported. Use Save file, or right-click/long-press the image.',{b,n:'frame-'+(cur.f+1)+(alpha?'-alpha':'')+'.png'}))};
$('exs').onclick=async()=>{
  if(busy) return; if(playing)stop(); commit(); busy=true; $('exs').disabled=true;
  try{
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
    if(window.AvaRender&&window.AvaRender.renderFrame)window.AvaRender.renderFrame(tx,SC[si],frames,fi,{alpha:alpha,bg:bg,cameras:CAM,caps:CAPS,flashes:SC[si].flashes||FLASHES,mode:'spritesheet'});else camDraw(tx,fr,alpha?'transparent':bg,camAt(fi),CAPS,fi,SC[si].flashes||FLASHES);
    const col=i%cols, row=Math.floor(i/cols);
    sx.drawImage(tmp,col*W,row*H);
  }
  const im=new Image(); im.src=sheet.toDataURL('image/png');
  const _smeta=(window.AvaExportExtras&&window.AvaExportExtras.buildSpritesheetMeta)?window.AvaExportExtras.buildSpritesheetMeta({
    sceneName:(SC[si]&&SC[si].n)||'', imageName:'spritesheet-'+(si+1)+(alpha?'-alpha':'')+'.png', width:W, height:H, cols, rows,
    frameStart:a, fps:+$('fps').value||12, alpha, frames:frames.slice(a,b+1)
  }):null;
  sheet.toBlob(blob=>{ show(im,`Spritesheet exported (${count} frames, ${cols}x${rows}${alpha?', transparent':''}).`,{b:blob,n:'spritesheet-'+(si+1)+(alpha?'-alpha':'')+'.png'}); if(window.__exportExtrasMetaButton && _smeta) window.__exportExtrasMetaButton(_smeta,'spritesheet-'+(si+1)+'.meta.json'); });
  }catch(e){console.error(e);flash('Spritesheet export failed: '+((e&&e.message)||e))} finally { busy=false; $('exs').disabled=false; }
};
$('exw').onclick=async()=>{if(window.__nestEditing&&window.__nestEditing())return flash('Save or close nested timeline first');if(busy)return;if(playing)stop();commit();if(await fastExport([{s:SC[si],a:LO(),b:HI()}],'clip'))return;if(!window.MediaRecorder){flash('This browser cannot record video');return}
busy=true;$('exw').disabled=true;
try{
await ensureAudioReady(SC[si]);
const c=mk(),x=c.getContext('2d'),fps=+$('fps').value||12,m=['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';
const vs=c.captureStream(fps);let dst;if(hasAud()){await acx();dst=ACX.createMediaStreamDestination();G1.connect(dst);G2.connect(dst);G3.connect(dst);dst.stream.getAudioTracks().forEach(t=>vs.addTrack(t))}const rec=new MediaRecorder(vs,{mimeType:m,videoBitsPerSecond:8e6}),ch=[];rec.ondataavailable=e=>ch.push(e.data);
const done=new Promise(r=>rec.onstop=r);rec.start();if(dst){playAud(tOf(LO()));playFx(tOf(LO()),frames,fps,SC[si].fx||FX)}
const a=LO(),b=HI();
const dur=(window.AvaTimeline&&window.AvaTimeline.rangeDuration)?window.AvaTimeline.rangeDuration(frames,fps,a,b):frames.slice(a,b+1).reduce((n,f)=>n+Math.max(1,+f.h||1)/fps,0);
if(dst&&SC[si]&&SC[si]._sceneScript&&SC[si]._sceneScript.audioCues&&SC[si]._sceneScript.audioCues.length&&typeof _viralScheduleCues==='function'){try{const fromT=tOf(a);_viralScheduleCues(ACX,SC[si]._sceneScript,ACX.currentTime+0.06-fromT,fromT,fromT+dur,typeof G3!=='undefined'?G3:undefined)}catch(e){}}
const totalSteps=Math.max(1,Math.ceil(dur*fps));
const t0=performance.now();
for(let step=0;step<=totalSteps;step++){
  const sec=Math.min(dur, step/fps);
  const smp=(window.AvaRender&&window.AvaRender.sampleAtTime)?window.AvaRender.sampleAtTime(frames,sec,fps,a,b):((window.AvaTimeline&&window.AvaTimeline.frameAtTime)?window.AvaTimeline.frameAtTime(frames,sec,fps,a,b):{index:Math.min(b,a+Math.floor(sec*fps)),tFloat:Math.min(b,a+sec*fps)});
  const fi=Math.max(a,Math.min(b,smp.index|0));
  const f=frames[fi];
  if(window.AvaRender&&window.AvaRender.renderFrame)window.AvaRender.renderFrame(x,SC[si],frames,smp.tFloat,{bg:bg,cameras:CAM,caps:CAPS,flashes:SC[si].flashes||FLASHES,mode:'video-record'});else camDraw(x,f,bg,camAt(smp.tFloat),CAPS,smp.tFloat,SC[si].flashes||FLASHES);
  const target=t0+sec*1000; const wait=target-performance.now();
  if(wait>0) await new Promise(r=>setTimeout(r,wait)); else if(step%3===0) await new Promise(r=>setTimeout(r,0));
}
rec.stop();adt.forEach(clearTimeout);aud.pause();aud2.pause();aud3.pause();stopFx();if(dst){G1.disconnect(dst);G2.disconnect(dst);G3.disconnect(dst)}await done;const v=document.createElement('video');v.src=URL.createObjectURL(new Blob(ch,{type:rec.mimeType||'video/webm'}));v.controls=true;v.loop=true;v.autoplay=true;v.muted=true;
show(v,'Clip recorded at '+fps+' FPS.',{b:new Blob(ch,{type:rec.mimeType||'video/webm'}),n:'clip'})}catch(e){console.error(e);flash('Clip export failed: '+((e&&e.message)||e))}finally{busy=false;$('exw').disabled=false}};
$('th').onclick=()=>{const r=document.documentElement,d=r.dataset.theme?r.dataset.theme=='dark':!matchMedia('(prefers-color-scheme:light)').matches;r.dataset.theme=d?'light':'dark'};

/* Toolbar rotation: clockwise / anticlockwise + X/Y plane 360 spin on the active layer */
function spinM(){
  const q=pivot||{x:W/2,y:H/2};
  const z=(+$('trot').value||0)*Math.PI/180;
  const x=(+$('trotx').value||0)*Math.PI/180;
  const y=(+$('troty').value||0)*Math.PI/180;
  // 2D projection of a 3D spin: X-plane squashes vertically, Y-plane squashes horizontally.
  const sx=Math.cos(y),sy=Math.cos(x);
  return about(q,mul(rotM(z),[sx,0,0,sy,0,0]));
}
function applySpin(){
  if(busy||playing)return; if(window.__procBlock&&window.__procBlock())return; 
  const D=spinM();
  if(isRig(cur.l)){
    const pose=getEditPose();if(!pose)return;
    hist.push({f:cur.f,l:cur.l,rig:rigCopy(pose)});if(hist.length>30)hist.shift();redo=[];
    for(const k in pose.j){const x=pose.j[k].x,y=pose.j[k].y;pose.j[k].x=D[0]*x+D[2]*y+D[4];pose.j[k].y=D[1]*x+D[3]*y+D[5]}
    setRigPose(cur.f,cur.l,pose);LM[cur.l].rig=rigCopy(pose);
  }else{
    const c=frames[cur.f]&&frames[cur.f].c[cur.l];if(!c)return;
    if((window.__autoKeyOn&&window.__autoKeyOn()||(window.__layerHasTimeline&&window.__layerHasTimeline(cur.l)))&&!LM[cur.l].s&&window.__currentLayerMatrix){
      const before=window.__captureTimeline();
      const M0=window.__currentLayerMatrix(cur.l,cur.f);
      window.__setLayerMatrixKey(cur.f,cur.l,mul(D,M0));
      if(window.__commitTimelineScene)window.__commitTimelineScene();
      window.__pushTimelineHistory(before,window.__captureTimeline(),'Spin');
    }else{
      hist.push({f:cur.f,l:cur.l,t:c._t?[...c._t]:null});if(hist.length>30)hist.shift();redo=[];
      setM(c,mul(D,c._t||[1,0,0,1,0,0]));
    }
  }
  sync();
  const z=+$('trot').value||0,x=+$('trotx').value||0,y=+$('troty').value||0;
  flash('Rotation applied (Z '+z+'°'+(x?' / X '+x+'°':'')+(y?' / Y '+y+'°':'')+')');
}
if($('trotCW'))$('trotCW').onclick=()=>{const i=$('trot'),v=Math.abs(+i.value||90);i.value=String(v);applySpin()};
if($('trotCCW'))$('trotCCW').onclick=()=>{const i=$('trot'),v=Math.abs(+i.value||90);i.value=String(-v);applySpin()};
if($('trotApply'))$('trotApply').onclick=()=>applySpin();
/* keys + shortcuts (queue 41 pass 1 + pass 2) */
const SHORTCUT_DEFAULTS = [
  {id:'playPause', label:'Play / Pause', key:' ', ctrl:false, shift:false},
  {id:'prevFrame', label:'Previous frame', key:'arrowleft', ctrl:false, shift:false},
  {id:'nextFrame', label:'Next frame', key:'arrowright', ctrl:false, shift:false},
  {id:'newFrame', label:'New frame', key:'n', ctrl:false, shift:false},
  {id:'dupFrame', label:'Duplicate frame', key:'d', ctrl:false, shift:false},
  {id:'onionToggle', label:'Toggle onion', key:'i', ctrl:false, shift:false},
  {id:'undo', label:'Undo', key:'z', ctrl:true, shift:false},
  {id:'redo', label:'Redo', key:'y', ctrl:true, shift:false},
  {id:'redoAlt', label:'Redo (Shift+Z)', key:'z', ctrl:true, shift:true},
  {id:'copy', label:'Copy frame', key:'c', ctrl:true, shift:false},
  {id:'paste', label:'Paste frame', key:'v', ctrl:true, shift:false},
  {id:'delete', label:'Delete / clear', key:'delete', ctrl:false, shift:false},
];
const SHORTCUT_TOOL_PREFIX='tool:';
function _scLoad(){ try{ const raw=localStorage.getItem('fb.shortcuts'); const o=raw?JSON.parse(raw):{}; return (o&&typeof o==='object')?o:{}; }catch(_){ return {}; } }
function _scSave(map){ try{ localStorage.setItem('fb.shortcuts', JSON.stringify(map||{})); }catch(_){} try{ if(typeof window.__refreshShortcutToolLabels==='function') window.__refreshShortcutToolLabels(); }catch(_){} }
function _scNormKey(raw){
  let k=String(raw==null?'':raw).toLowerCase().trim();
  if(k==='space'||k==='spacebar') k=' ';
  if(k==='esc') k='escape';
  if(k==='del') k='delete';
  if(k==='left') k='arrowleft'; if(k==='right') k='arrowright'; if(k==='up') k='arrowup'; if(k==='down') k='arrowdown';
  return k;
}
function _scValidKey(k){
  if(!k) return false;
  if(k.length===1) return true;
  return ['arrowleft','arrowright','arrowup','arrowdown','delete','backspace','enter','tab','home','end','pageup','pagedown','insert'].indexOf(k)>=0;
}
function _scSanitize(raw){
  if(!raw||typeof raw!=='object') return null;
  const k=_scNormKey(raw.key);
  if(!_scValidKey(k)) return null;
  return {key:k, ctrl:!!raw.ctrl, shift:!!raw.shift};
}
function _scToolDefs(){
  return (typeof TOOLS!=='undefined'?TOOLS:[]).map(t=>({id:SHORTCUT_TOOL_PREFIX+t[0], toolId:t[0], label:'Tool: '+t[1], key:_scNormKey(t[2]), ctrl:false, shift:false, tool:true}));
}
function _scDefaultsAll(){ return SHORTCUT_DEFAULTS.concat(_scToolDefs()); }
function _scGet(id){
  const def=_scDefaultsAll().find(x=>x.id===id); if(!def) return null;
  const ov=_scLoad()[id];
  if(ov && typeof ov==='object' && typeof ov.key==='string'){
    const b=_scSanitize(ov);
    if(b) return {id:id, label:def.label, key:b.key, ctrl:b.ctrl, shift:b.shift, tool:!!def.tool, toolId:def.toolId};
  }
  return {id:id, label:def.label, key:def.key, ctrl:!!def.ctrl, shift:!!def.shift, tool:!!def.tool, toolId:def.toolId};
}
function _scMatch(id,e){
  const s=_scGet(id); if(!s) return false;
  const ek=_scNormKey(e.key);
  const ctrl=!!(e.ctrlKey||e.metaKey);
  return ek===s.key && ctrl===!!s.ctrl && !!e.shiftKey===!!s.shift && !e.altKey;
}
function _scLabel(s){
  const parts=[]; if(s.ctrl) parts.push('Ctrl'); if(s.shift) parts.push('Shift');
  let k=s.key;
  if(k===' ') k='Space';
  else if(k.indexOf('arrow')===0) k=k.slice(5,6).toUpperCase()+k.slice(6);
  else if(k.length===1) k=k.toUpperCase();
  else k=k.charAt(0).toUpperCase()+k.slice(1);
  parts.push(k); return parts.join('+');
}
function _scSig(s){ return (s.ctrl?'C':'')+(s.shift?'S':'')+'|'+(s.key===' '?'space':s.key); }
function _scEffective(){ return _scDefaultsAll().map(d=>_scGet(d.id)).filter(Boolean); }
window.__shortcutConflicts=function(){
  const map={}; _scEffective().forEach(s=>{ const sig=_scSig(s); (map[sig]=map[sig]||[]).push(s); });
  const out=[];
  Object.keys(map).forEach(sig=>{ const arr=map[sig]; if(arr.length>1) out.push({sig:sig, combo:_scLabel(arr[0]), ids:arr.map(x=>x.id), labels:arr.map(x=>x.label)}); });
  return out;
};
function _scStatus(msg,isErr){
  try{ const el=document.getElementById('shortcutsStatus'); if(!el) return; el.textContent=msg||''; el.style.color=isErr?'#ffb4a8':'#9fd3ff'; el.setAttribute('data-err', isErr?'1':'0'); }catch(_){ }
}
window.__refreshShortcutToolLabels=function(){
  try{
    (typeof TOOLS!=='undefined'?TOOLS:[]).forEach(t=>{
      const s=_scGet(SHORTCUT_TOOL_PREFIX+t[0]); const b=document.querySelector('.tb[data-t="'+t[0]+'"] i');
      if(s && b) b.textContent=_scLabel(s);
      const btn=document.querySelector('.tb[data-t="'+t[0]+'"]');
      if(s && btn) btn.title=(btn.title?btn.title.replace(/\s*\(shortcut:.*?\)$/,''):'')+' (shortcut: '+_scLabel(s)+')';
    });
  }catch(_){ }
};
window.__renderShortcutsPanel=function(){
  const list=document.getElementById('shortcutsList'); if(!list) return;
  const conflicts=window.__shortcutConflicts();
  const confIds={}; conflicts.forEach(c=>c.ids.forEach(id=>{ confIds[id]=true; }));
  const conflictHtml = conflicts.length
    ? '<div id="shortcutsConflict" role="alert" data-count="'+conflicts.length+'" style="font-size:11px;color:#ffb4a8;background:#3a1d1d;border:1px solid #a33;border-radius:6px;padding:6px 8px;margin-bottom:8px">'
      + conflicts.map(c=>'<div>Conflict: '+c.labels.join(' / ')+' all use '+c.combo+'</div>').join('') + '</div>'
    : '<div id="shortcutsConflict" style="display:none"></div>';
  const rowHtml = s => '<div class="scRow'+(confIds[s.id]?' scConflict':'')+'" data-id="'+s.id+'" style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #263341'+(confIds[s.id]?';background:#3a1d1d':'')+'">'
    + '<span>'+s.label+(confIds[s.id]?' <em style="color:#ffb4a8;font-style:normal;font-size:11px">(conflict)</em>':'')+'</span>'
    + '<button type="button" class="scBind" data-id="'+s.id+'" style="min-width:120px'+(confIds[s.id]?';border-color:#a33':'')+'">'+_scLabel(s)+'</button></div>';
  const actionRows=SHORTCUT_DEFAULTS.map(d=>rowHtml(_scGet(d.id))).join('');
  const toolRows=_scToolDefs().map(d=>rowHtml(_scGet(d.id))).join('');
  list.innerHTML = conflictHtml
    + '<div style="margin:2px 0 6px;color:#9aa4af;font-size:12px">Actions</div>' + actionRows
    + '<div style="margin:10px 0 6px;color:#9aa4af;font-size:12px">Tools (rebindable; click and press a new key or combo)</div>' + toolRows;
  list.querySelectorAll('.scBind').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const id=btn.dataset.id; btn.textContent='Press key...';
      const onKey=(ev)=>{
        ev.preventDefault(); ev.stopPropagation();
        if(ev.key==='Escape'){ window.removeEventListener('keydown', onKey, true); window.__renderShortcutsPanel(); _scStatus('Rebinding cancelled'); return; }
        const mod=_scNormKey(ev.key);
        if(['control','shift','alt','meta','os'].indexOf(mod)>=0) return;
        window.removeEventListener('keydown', onKey, true);
        const b=_scSanitize({key:ev.key, ctrl:!!(ev.ctrlKey||ev.metaKey), shift:!!ev.shiftKey});
        if(!b){ window.__renderShortcutsPanel(); _scStatus('That key cannot be used for a shortcut', true); return; }
        const ov=_scLoad(); const def=_scDefaultsAll().find(d=>d.id===id);
        if(def && b.key===def.key && b.ctrl===!!def.ctrl && b.shift===!!def.shift) delete ov[id];
        else ov[id]={key:b.key, ctrl:b.ctrl, shift:b.shift};
        _scSave(ov); window.__renderShortcutsPanel();
        const cs=window.__shortcutConflicts();
        _scStatus(cs.length ? 'Shortcut updated with conflict warning ('+cs.length+')' : 'Shortcut updated', false);
        if(typeof flash==='function') flash(cs.length?'Shortcut updated (conflict warning)':'Shortcut updated');
      };
      window.addEventListener('keydown', onKey, true);
    });
  });
};
window.__exportShortcutProfile=function(){
  try{
    const actions={}, tools={}, shortcuts={};
    SHORTCUT_DEFAULTS.forEach(d=>{ const s=_scGet(d.id); actions[d.id]={key:s.key, ctrl:!!s.ctrl, shift:!!s.shift}; shortcuts[d.id]={key:s.key, ctrl:!!s.ctrl, shift:!!s.shift}; });
    _scToolDefs().forEach(d=>{ const s=_scGet(d.id); tools[d.toolId]={key:s.key, ctrl:!!s.ctrl, shift:!!s.shift}; shortcuts[d.id]={key:s.key, ctrl:!!s.ctrl, shift:!!s.shift}; });
    const profile={format:'flipbook-shortcuts', version:1, exportedAt:Date.now(), actions:actions, tools:tools, shortcuts:shortcuts, overrides:_scLoad()};
    return {ok:true, filename:'flipbook-shortcuts.json', profile:profile};
  }catch(e){ return {ok:false, error:String((e&&e.message)||e)}; }
};
window.__importShortcutProfile=function(input){
  try{
    let obj=input;
    if(typeof input==='string'){
      try{ obj=JSON.parse(input); }catch(_){ _scStatus('Import failed: not valid JSON', true); return {ok:false, error:'invalid-json'}; }
    }
    if(!obj||typeof obj!=='object'||obj.format!=='flipbook-shortcuts'){
      _scStatus('Import failed: not a Flipbook shortcut profile', true);
      return {ok:false, error:'invalid-profile'};
    }
    if(obj.version!=null && Number(obj.version)!==1){
      _scStatus('Import failed: unsupported shortcut profile version', true);
      return {ok:false, error:'unsupported-version'};
    }
    const srcShortcuts=(obj.shortcuts&&typeof obj.shortcuts==='object')?obj.shortcuts:{};
    const srcActions=(obj.actions&&typeof obj.actions==='object')?obj.actions:{};
    const srcTools=(obj.tools&&typeof obj.tools==='object')?obj.tools:{};
    const srcOverrides=(obj.overrides&&typeof obj.overrides==='object')?obj.overrides:{};
    const out={}; let accepted=0, changed=0, skipped=0;
    _scDefaultsAll().forEach(def=>{
      let raw=srcShortcuts[def.id];
      if(raw==null){
        if(def.tool && srcTools[def.toolId]!=null) raw=srcTools[def.toolId];
        else if(!def.tool && srcActions[def.id]!=null) raw=srcActions[def.id];
        else if(srcOverrides[def.id]!=null) raw=srcOverrides[def.id];
      }
      if(raw==null) return;
      const b=_scSanitize(raw);
      if(!b){ skipped++; return; }
      accepted++;
      if(b.key===def.key && b.ctrl===!!def.ctrl && b.shift===!!def.shift) return;
      out[def.id]={key:b.key, ctrl:b.ctrl, shift:b.shift}; changed++;
    });
    if(!accepted && skipped){
      _scStatus('Import failed: no valid shortcut bindings in profile', true);
      return {ok:false, error:'no-valid-bindings', accepted:accepted, changed:changed, skipped:skipped};
    }
    _scSave(out); window.__renderShortcutsPanel();
    const cs=window.__shortcutConflicts();
    _scStatus('Imported shortcut profile ('+changed+' changed'+(skipped?', '+skipped+' skipped':'')+')'+(cs.length?' - conflict warning ('+cs.length+')':''), false);
    if(typeof flash==='function') flash('Shortcut profile imported'+(cs.length?' (conflict warning)':''));
    return {ok:true, imported:changed, accepted:accepted, changed:changed, skipped:skipped, conflicts:cs.length};
  }catch(e){
    _scStatus('Import failed: '+((e&&e.message)||e), true);
    return {ok:false, error:String((e&&e.message)||e)};
  }
};
try{ window.__refreshShortcutToolLabels(); }catch(_){ }
(function(){
  // queue 42 pass 1: onboarding tip
  try{
    const tip=document.getElementById('onboardTip'); const close=document.getElementById('onboardTipClose');
    if(tip && !localStorage.getItem('fb.onboardTip.dismissed')) tip.style.display='flex';
    if(close&&tip){ close.addEventListener('click',()=>{ tip.style.display='none'; try{ localStorage.setItem('fb.onboardTip.dismissed','1'); }catch(_){} }); }
  }catch(_){ }
  // basic accessibility labels (queue 42 pass 1)
  try{
    const pairs=[['panelBtn','Toggle side panel'],['layoutResetBtn','Reset workspace layout'],['manualBtn','Open manual'],['shortcutsBtn','Open keyboard shortcuts'],['svToggle','Open version history'],['psv','Save project'],['pop','Open project']];
    pairs.forEach(([id,label])=>{ const el=document.getElementById(id); if(el && !el.getAttribute('aria-label')) el.setAttribute('aria-label', label); });
    const side=document.getElementById('side'); if(side && !side.getAttribute('role')) side.setAttribute('role','complementary');
    const stage=document.getElementById('stage'); if(stage && !stage.getAttribute('role')) stage.setAttribute('role','main');
  }catch(_){ }
})();
(function(){
  const btn=document.getElementById('shortcutsBtn'); const panel=document.getElementById('shortcutsPanel');
  const close=document.getElementById('shortcutsClose'); const reset=document.getElementById('shortcutsReset');
  const webBtn=document.getElementById('webToolsBtn'); const webPanel=document.getElementById('webToolsPanel'); const webClose=document.getElementById('webToolsClose');
  if(btn&&panel){ btn.addEventListener('click',()=>{ const open=(panel.style.display==='none'||!panel.style.display); panel.style.display=open?'block':'none'; if(open&&webPanel) webPanel.style.display='none'; if(open) window.__renderShortcutsPanel(); }); }
  if(close&&panel){ close.addEventListener('click',()=>{ panel.style.display='none'; }); }
  if(reset){ reset.addEventListener('click',()=>{ _scSave({}); window.__renderShortcutsPanel(); _scStatus('Shortcuts reset to defaults'); if(typeof flash==='function') flash('Shortcuts reset to defaults'); }); }
  const expBtn=document.getElementById('shortcutsExport');
  if(expBtn && !expBtn.dataset.boundV){ expBtn.dataset.boundV='1'; expBtn.addEventListener('click',()=>{ const r=window.__exportShortcutProfile(); if(!r||!r.ok){ _scStatus('Could not export shortcut profile', true); return; } try{ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(r.profile,null,2)],{type:'application/json'})); a.download=r.filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),10000); _scStatus('Exported shortcut profile'); }catch(e){ _scStatus('Could not export shortcut profile', true); } }); }
  const impBtn=document.getElementById('shortcutsImportBtn'); const impFile=document.getElementById('shortcutsImportFile');
  if(impBtn && !impBtn.dataset.boundV){ impBtn.dataset.boundV='1'; impBtn.addEventListener('click',()=>{ if(impFile) impFile.click(); }); }
  if(impFile && !impFile.dataset.boundV){ impFile.dataset.boundV='1'; impFile.addEventListener('change',async()=>{ const f=impFile.files&&impFile.files[0]; if(!f) return; try{ const txt=await f.text(); window.__importShortcutProfile(txt); }catch(e){ _scStatus('Import failed: could not read file', true); } finally{ impFile.value=''; } }); }
  if(btn&&panel&&!btn.dataset.boundV){ btn.dataset.boundV='1'; }
  if(webBtn&&webPanel){ webBtn.addEventListener('click',()=>{ const open=(webPanel.style.display==='none'||!webPanel.style.display); webPanel.style.display=open?'block':'none'; if(open&&panel) panel.style.display='none'; }); }
  if(webClose&&webPanel){ webClose.addEventListener('click',()=>{ webPanel.style.display='none'; }); }
})();

addEventListener('keydown',e=>{const tag=(e.target.tagName||'').toLowerCase(); if((tag==='input'&&e.target.type!='range'&&e.target.type!='checkbox')||tag==='select'||tag==='textarea'||e.target.isContentEditable) return; if(window.__vecGradKey&&window.__vecGradKey(e)) return; if(window.__guideKey&&window.__guideKey(e)) return; const k=e.key.toLowerCase();
if(_scMatch('undo',e)){e.preventDefault();undo();return}
if(_scMatch('redoAlt',e)||_scMatch('redo',e)){e.preventDefault();redoF();return}
if(_scMatch('copy',e)){$('fc').click();return}if(_scMatch('paste',e)){$('fp').click();return}
if(_scMatch('delete',e)){e.preventDefault();if(tool==='text' && window.__selTextId && frames[cur.f] && Array.isArray(frames[cur.f].txt)){const i=frames[cur.f].txt.findIndex(x=>x&&x.id===window.__selTextId); if(i>=0){ frames[cur.f].txt.splice(i,1); window.__selTextId=null; render(); thumb(cur.f); save(); } return} const ldel=$('ld'); if(ldel) ldel.click(); return}
if(_scMatch('playPause',e)){e.preventDefault();$('pl').click()}else if((k=='arrowleft'||k=='arrowright'||k=='arrowup'||k=='arrowdown') && tool==='text' && window.__selTextId && frames[cur.f] && Array.isArray(frames[cur.f].txt)){
  const t=frames[cur.f].txt.find(x=>x&&x.id===window.__selTextId);
  if(t){ e.preventDefault(); const step=e.shiftKey?10:1; if(k=='arrowleft') t.x=(+t.x||0)-step; if(k=='arrowright') t.x=(+t.x||0)+step; if(k=='arrowup') t.y=(+t.y||0)-step; if(k=='arrowdown') t.y=(+t.y||0)+step; render(); thumb(cur.f); save(); return; }
}
else if(_scMatch('prevFrame',e))go(cur.f-1);else if(_scMatch('nextFrame',e))go(cur.f+1);else if(_scMatch('newFrame',e))$('fa').click();else if(_scMatch('dupFrame',e)&&!e.ctrlKey&&!e.metaKey){$('fd').click()}else if(_scMatch('onionToggle',e)&&!e.ctrlKey&&!e.metaKey){const ot=$('onT'); if(ot){ ot.checked=!ot.checked; ot.dispatchEvent(new Event('change',{bubbles:true})); } return}
else { const tTool=_scToolDefs().find(td=>_scMatch(td.id,e)); if(tTool){ setTool(tTool.toolId); return; } }
});
window.addEventListener('paste',async e=>{const tag=(e.target.tagName||'').toLowerCase(); if((tag==='input'&&e.target.type!='range'&&e.target.type!='checkbox')||tag==='select'||tag==='textarea'||e.target.isContentEditable) return; const items=[...(e.clipboardData&&e.clipboardData.items||[])]; const imgs=items.filter(it=>it.kind==='file'&&/^image\//.test(it.type)).map(it=>it.getAsFile()).filter(Boolean); if(!imgs.length) return; e.preventDefault(); if(typeof _importPropFiles==='function'){ const n=await _importPropFiles(imgs); if(n) $('info').textContent='Pasted image imported as prop/stamp'; }});

function fitWrap(){const st=$('stage'),cs=getComputedStyle(st),aw=Math.max(50,st.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)),ah=Math.max(50,st.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom));let w=aw,h=aw*H/W;if(h>ah){h=ah;w=ah*W/H}const wr=$('wrap');wr.style.aspectRatio=W+'/'+H;wr.style.width=Math.max(50,Math.floor(w))+'px';wr.style.height=Math.max(50,Math.floor(h))+'px'}
function setSize(w,h){if(typeof resetHitWarm==='function')resetHitWarm();W=w;H=h;cv.width=w;cv.height=h;T.width=w;T.height=h;pivot={x:w/2,y:h/2};const K=Math.min(w,h)/540;size=Math.max(1,Math.round(6*K));const _sz=$('sz'),_szv=$('szv'); if(_sz) _sz.value=size; if(_szv) _szv.textContent=size;const v=w+'x'+h,o=$('cs');if(o&&!([...o.options].some(q=>q.value==v))){const q=document.createElement('option');q.value=v;q.textContent=w+' x '+h;o.append(q)}if(o)o.value=v;const csi=$('csi'); if(csi) csi.textContent='Canvas '+w+'x'+h;fitWrap()}
new ResizeObserver(fitWrap).observe($('stage'));addEventListener('resize',fitWrap);
{const b=$('csb');b.onclick=()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Clears project. Click again';setTimeout(()=>{b.dataset.a='';b.textContent='New at size'},3500);return}b.dataset.a='';b.textContent='New at size';if(busy)return;if(playing)stop();clearTimeout(st);if(typeof _saveTok!=='undefined')_saveTok++;adt.forEach(clearTimeout);adt=[];stopFx();const[w,h]=$('cs').value.split('x').map(Number);setSize(w,h);LM=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0,sat:100,hue:0,bri:100,con:100,depth:1},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0,sat:100,hue:0,bri:100,con:100,depth:1}];frames=[newFrame()];cur={f:0,l:1};hist=[];redo=[];bg='#ffffff';$('bgc').value=bg;SC=[{n:'Scene 1',au:'',layerTimeline:{},cameraTimeline:[]}];si=0;CAM=[];REF=null;CAPS=[];MS=Array((typeof MN!=='undefined'&&MN.length)||8).fill(null);FX=[];TK={};PROPS=[];PSEL=-1;propUI();FLASHES=[];window._flashes=[];sel=null;$('d1').value=0;$('d2').value=0;$('d3').value=0;$('dv').value=100;if(window.__resetAudioMixUI)window.__resetAudioMixUI();if(window.__upgradeReset)window.__upgradeReset();setAud('');setAud2('');setAud3('');fillSC();sync()}}
setSize(W,H);

function flipActiveLayer(axis){
  if(window.__procBlock&&window.__procBlock())return;
  if(pre())return;
  if(isRig(cur.l)){ if(typeof flash==='function') flash('Use Flip pose for rig layers'); return; }
  const m=LM[cur.l]; if(!m || (window.__isLayerLocked?window.__isLayerLocked(cur.l):m.lock)){ if(typeof flash==='function') flash('Layer is locked'); return; }
  const target=(m.s&&m.sc)?m.sc:(frames[cur.f]&&frames[cur.f].c[cur.l]);
  if(!target||!target.getContext) return;
  const x=target.getContext('2d');
  const snap=(typeof snapCtx==='function')?snapCtx(x):null;
  if(snap) hist.push({f:cur.f,l:cur.l,d:snap}); else hist.push({f:cur.f,l:cur.l,d:null});
  redo=[];
  const t=mk(); t.getContext('2d').drawImage(target,0,0);
  x.save(); x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,W,H);
  if(axis==='h'){ x.translate(W,0); x.scale(-1,1); } else { x.translate(0,H); x.scale(1,-1); }
  x.drawImage(t,0,0); x.restore();
  sync(); if(typeof flash==='function') flash(axis==='h'?'Flipped layer horizontally':'Flipped layer vertically');
}
flipH && (flipH.onclick=()=>flipActiveLayer('h'));
flipV && (flipV.onclick=()=>flipActiveLayer('v'));
lfxReset && (lfxReset.onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m.blur=0;m.chroma=0;m.sat=100;m.hue=0;m.bri=100;m.con=100;m.inv=false;m.tintAmt=0;m.tintC=m.tintC||'#ff6600'; ['layBlur','layChroma','laySat','layHue','layBri','layCon'].forEach(id=>{const el=document.getElementById(id); if(!el) return; if(id==='laySat'||id==='layBri'||id==='layCon') el.value='100'; else el.value='0';}); ['layBlurV','layChromaV','layHueV'].forEach(id=>{const el=document.getElementById(id); if(el) el.textContent='0';}); ['laySatV','layBriV','layConV'].forEach(id=>{const el=document.getElementById(id); if(el) el.textContent='100%';}); const linv=document.getElementById('layInv'); if(linv) linv.checked=false; const ltc=document.getElementById('layTintC'); if(ltc) ltc.value=m.tintC||'#ff6600'; const lta=document.getElementById('layTintAmt'); if(lta) lta.value='0'; const ltav=document.getElementById('layTintAmtV'); if(ltav) ltav.textContent='0%'; if(window.__fxStackRemoveTypes) window.__fxStackRemoveTypes(m,['blur','chroma','adjust','tint']); if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); if(typeof save==='function') save(); if(typeof flash==='function') flash('Layer FX reset'); });
let __copiedLayerFX=null;
lfxCopy && (lfxCopy.onclick=()=>{ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; __copiedLayerFX={blur:+m.blur||0,chroma:+m.chroma||0,sat:(m.sat==null?100:+m.sat),hue:(+m.hue||0),bri:(m.bri==null?100:+m.bri),con:(m.con==null?100:+m.con),depth:(m.depth==null?1:+m.depth),inv:!!m.inv,tintC:(m.tintC||'#ff6600'),tintAmt:(+m.tintAmt||0),fxStack:(Array.isArray(m.fxStack)?JSON.parse(JSON.stringify(m.fxStack)):undefined)}; if(typeof flash==='function') flash('Layer FX/depth copied'); });
lfxPaste && (lfxPaste.onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m||!__copiedLayerFX) return flash('Copy layer FX first'); Object.assign(m,__copiedLayerFX); const set=(id,val)=>{const el=document.getElementById(id); if(el) el.value=String(val);}; set('layBlur',m.blur); set('layChroma',m.chroma); set('laySat',m.sat); set('layHue',m.hue); set('layBri',m.bri); set('layCon',m.con); set('layTintC',m.tintC||'#ff6600'); set('layTintAmt',m.tintAmt||0); set('layDepth', Math.round((m.depth==null?1:m.depth)*100)); const setV=(id,val,suf='')=>{const el=document.getElementById(id); if(el) el.textContent=String(val)+suf;}; setV('layBlurV',m.blur); setV('layChromaV',m.chroma); setV('layHueV',m.hue); setV('laySatV',m.sat,'%'); setV('layBriV',m.bri,'%'); setV('layConV',m.con,'%'); setV('layTintAmtV', (m.tintAmt||0),'%'); setV('layDepthV', Math.round((m.depth==null?1:m.depth)*100),'%'); const linv=document.getElementById('layInv'); if(linv) linv.checked=!!m.inv; if(__copiedLayerFX.fxStack){ m.fxStack=JSON.parse(JSON.stringify(__copiedLayerFX.fxStack)); if(window.__fxStackAfterEdit) window.__fxStackAfterEdit(m,true); } else { if(window.__fxStackSyncLegacy){ window.__fxStackSyncLegacy(m,'blur'); window.__fxStackSyncLegacy(m,'chroma'); window.__fxStackSyncLegacy(m,'adjust'); window.__fxStackSyncLegacy(m,'tint'); } } if(window.__renderFilterStackUI) window.__renderFilterStackUI(); if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); if(typeof save==='function') save(); if(typeof flash==='function') flash('Layer FX/depth pasted'); });
window.FX_PRESETS = Array.isArray(window.FX_PRESETS) ? window.FX_PRESETS : [];
const FX_PRESET_LIB_KEY='fb.fxPresetsLib';
const FX_PRESET_APPLY_MODES=['all','fx','blend','3d','stack','anim'];
const FX_PRESET_BLEND_MODES=['source-over','multiply','screen','add','overlay','darken','lighten','color-dodge','color-burn','hard-light','soft-light','difference','exclusion','hue','saturation','color','luminosity'];
const FX_PRESET_SYMBOL_KEYS=['symId','symX','symY','symZ','symSY','symA','symRate','symOff','symOp','symProp','symLoop','symBlend','symBtnState'];
function fxPresetCloneJSON(v){ try{ return JSON.parse(JSON.stringify(v)); }catch(_){ return null; } }
function fxPresetSanitizeAnim(raw){
  if(raw===null) return null;
  if(!raw||typeof raw!=='object'||Array.isArray(raw)) return undefined;
  const out={};
  if(Array.isArray(raw.keyframes)){
    out.keyframes=raw.keyframes.slice(0,500).map(k=>{
      if(!k||typeof k!=='object') return null;
      const o={f:Math.max(0,Math.round(+k.f||0)),props:(k.props&&typeof k.props==='object')?fxPresetCloneJSON(k.props):{}};
      if(k.ease!==undefined) o.ease=k.ease;
      if(k.easeIn!==undefined) o.easeIn=k.easeIn;
      if(k.easeOut!==undefined) o.easeOut=k.easeOut;
      if(k.h!==undefined) o.h=k.h;
      return o;
    }).filter(Boolean);
  }
  if(Array.isArray(raw.spans)){
    out.spans=raw.spans.slice(0,200).map(sp=>{
      if(!sp||typeof sp!=='object') return null;
      const o={from:Math.max(0,Math.round(+sp.from||0)),to:Math.max(0,Math.round(+sp.to||0))};
      if(sp.kind!=null) o.kind=String(sp.kind);
      if(sp.ease!==undefined) o.ease=sp.ease;
      if(sp.easeIn!==undefined) o.easeIn=sp.easeIn;
      if(sp.easeOut!==undefined) o.easeOut=sp.easeOut;
      if(sp.path!=null) o.path=fxPresetCloneJSON(sp.path);
      if(sp.props!=null) o.props=fxPresetCloneJSON(sp.props);
      return o;
    }).filter(Boolean);
  }
  if(raw.spans===null) out.spans=null;
  return out;
}
function fxPresetSanitizeSymbol(raw){
  if(raw===null) return null;
  if(!raw||typeof raw!=='object'||Array.isArray(raw)) return undefined;
  const out={};
  if(raw.symId!==undefined&&raw.symId!==null) out.symId=String(raw.symId).slice(0,80);
  ['symX','symY','symA'].forEach(k=>{ if(raw[k]!==undefined&&raw[k]!==null&&typeof raw[k]!=='boolean'&&Number.isFinite(+raw[k])) out[k]=+raw[k]; });
  ['symZ','symSY','symRate','symOff','symOp'].forEach(k=>{ if(raw[k]!==undefined&&raw[k]!==null&&typeof raw[k]!=='boolean'&&Number.isFinite(+raw[k])) out[k]=Math.max(-2000,Math.min(2000,+raw[k])); });
  if(raw.symProp!==undefined) out.symProp=!!raw.symProp;
  if(raw.symLoop!==undefined&&raw.symLoop!==null) out.symLoop=String(raw.symLoop).slice(0,20);
  if(raw.symBlend!==undefined&&FX_PRESET_BLEND_MODES.indexOf(String(raw.symBlend))>=0) out.symBlend=String(raw.symBlend);
  if(raw.symBtnState!==undefined&&['up','over','down','hit'].indexOf(String(raw.symBtnState))>=0) out.symBtnState=String(raw.symBtnState);
  return out;
}
function fxPresetCaptureTrack(m){
  try{
    if(typeof SC==='undefined'||!SC) return undefined;
    const sc=SC[typeof si!=='undefined'?si:0]; if(!sc||!sc.layerTimeline) return null;
    const lm=(typeof LM!=='undefined')?LM:sc.LM;
    let li=(typeof cur!=='undefined'&&cur)?cur.l:lm.indexOf(m);
    if(li==null||li<0) li=lm?lm.indexOf(m):-1;
    if(li<0) return null;
    let tr=sc.layerTimeline[li]||sc.layerTimeline[String(li)];
    if(!tr||typeof tr!=='object') return null;
    const out={};
    if(Array.isArray(tr.keyframes)) out.keyframes=fxPresetCloneJSON(tr.keyframes)||[];
    if(Array.isArray(tr.spans)) out.spans=fxPresetCloneJSON(tr.spans)||[];
    if(tr.spans===null) out.spans=null;
    if(tr.spansMode!=null) out.spansMode=tr.spansMode;
    return (out.keyframes&&out.keyframes.length)||(out.spans&&out.spans.length)||out.spans===null?out:null;
  }catch(_){ return null; }
}
function fxPresetSymbolSnapshot(m){
  if(!m||(m.type!=='symbol'&&!m.symId)) return null;
  const out={};
  FX_PRESET_SYMBOL_KEYS.forEach(k=>{ if(m[k]!==undefined) out[k]=m[k]; });
  return out;
}
function fxPresetCaptureLayerThumb(m){
  try{
    if(typeof document==='undefined'||typeof compose!=='function') return null;
    if(typeof SC==='undefined'||!SC||typeof frames==='undefined'||!frames||typeof LM==='undefined'||!LM) return null;
    const sc=SC[typeof si!=='undefined'?si:0]; if(!sc) return null;
    let li=(typeof cur!=='undefined'&&cur)?cur.l:LM.indexOf(m);
    if(li==null||li<0) li=LM.indexOf(m);
    if(li<0) return null;
    const fi=(typeof cur!=='undefined'&&cur)?(cur.f|0):0;
    const fr=frames[fi]; if(!fr) return null;
    const c=document.createElement('canvas'); c.width=128; c.height=76;
    const x=c.getContext('2d');
    x.fillStyle='#22303c'; x.fillRect(0,0,c.width,c.height);
    x.save(); x.scale(c.width/(W||1),c.height/(H||1));
    compose(fr,x,{tFloat:fi,layerOnly:li});
    x.restore();
    const url=c.toDataURL('image/png');
    return (url&&url.indexOf('data:image/png;base64,')===0&&url.length<380000)?url:null;
  }catch(_){ return null; }
}
function fxPresetSnapshot(m,opts){
  if(!m) return null;
  opts=opts||{};
  if(Array.isArray(m.fxStack) && window.__fxStackSyncFlat) window.__fxStackSyncFlat(m);
  return {
    blend:m.blend||'source-over', blur:+m.blur||0, chroma:+m.chroma||0, sat:(m.sat==null?100:+m.sat), hue:(+m.hue||0), bri:(m.bri==null?100:+m.bri), con:(m.con==null?100:+m.con), inv:!!m.inv,
    glow:+m.glow||0, glowOn:!!m.glowOn, glowC:m.glowC||'#7df9ff',
    shadow:+m.shadow||0, sx:(m.sx==null?6:+m.sx), sy:(m.sy==null?6:+m.sy), vblur:+m.vblur||0, vangle:+m.vangle||0,
    tintC:(m.tintC||'#ff6600'), tintAmt:(+m.tintAmt||0),
    rotX:(+m.rotX||0), rotY:(+m.rotY||0), rotZ3d:(+m.rotZ3d||0), zPos:(+m.zPos||0), persp3d:(m.persp3d==null?800:+m.persp3d),
    depth:(m.depth==null?1:+m.depth),
    fxStack:Array.isArray(m.fxStack)?JSON.parse(JSON.stringify(m.fxStack)):null,
    ...(opts&&opts.anim?{anim:fxPresetCaptureTrack(m)}:{}),
    ...(opts&&opts.symbol?{symbol:fxPresetSymbolSnapshot(m)}:{})
  };
}
function fxPresetSanitizeData(raw){
  const d=(raw&&typeof raw==='object')?raw:{};
  const out={};
  const num=(k,min,max)=>{ if(d[k]===undefined||d[k]===null||typeof d[k]==='boolean') return; const v=+d[k]; if(Number.isFinite(v)) out[k]=Math.max(min,Math.min(max,v)); };
  const bool=(k)=>{ if(d[k]!==undefined) out[k]=!!d[k]; };
  const col=(k,def)=>{ if(d[k]!==undefined) out[k]=fxColor(d[k],def); };
  if(d.blend!==undefined){ const b=String(d.blend); if(FX_PRESET_BLEND_MODES.indexOf(b)>=0) out.blend=b; }
  num('blur',0,40); num('chroma',0,30); num('sat',0,200); num('hue',-180,180); num('bri',0,200); num('con',0,200); bool('inv');
  num('glow',0,80); bool('glowOn'); col('glowC','#7df9ff');
  num('shadow',0,1); num('sx',-200,200); num('sy',-200,200); num('vblur',0,50); num('vangle',-360,360);
  col('tintC','#ff6600'); num('tintAmt',0,100);
  num('rotX',-180,180); num('rotY',-180,180); num('rotZ3d',-180,180); num('zPos',-2000,2000); num('persp3d',120,4000);
  num('depth',0,2);
  if(d.fxStack===null) out.fxStack=null;
  else if(Array.isArray(d.fxStack)) out.fxStack=fxStackNormalizeList(d.fxStack);
  if(Object.prototype.hasOwnProperty.call(d,'anim')){ const a=fxPresetSanitizeAnim(d.anim); if(a!==undefined) out.anim=a; }
  if(Object.prototype.hasOwnProperty.call(d,'symbol')){ const sy=fxPresetSanitizeSymbol(d.symbol); if(sy!==undefined) out.symbol=sy; }
  return out;
}
function fxPresetSanitize(p,idx){
  if(!p||typeof p!=='object') return null;
  const rawName=(p.name==null?'':String(p.name)).trim();
  if(!rawName) return null;
  const name=rawName.slice(0,60);
  const out={name:name, data:fxPresetSanitizeData(p.data&&typeof p.data==='object'?p.data:p)};
  if(typeof p.thumb==='string' && /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(p.thumb) && p.thumb.length<=380000) out.thumb=p.thumb;
  return out;
}
function fxPresetMergeStack(base,incoming){
  const cur=fxStackNormalizeList(base||[]);
  const inc=fxStackNormalizeList(incoming||[]);
  inc.forEach((it,ii)=>{
    const j=cur.findIndex(x=>x.type===it.type);
    if(j>=0){
      const keepId=cur[j].id;
      cur[j]=fxNormalizeItem(Object.assign({},cur[j],it,{id:keepId}),j);
    } else {
      let id=it.id||('fx_'+it.type+'_'+Date.now().toString(36)+'_'+ii);
      if(cur.some(x=>x.id===id)) id=id+'_'+Date.now().toString(36)+'_'+ii;
      cur.push(fxNormalizeItem(Object.assign({},it,{id:id}),cur.length));
    }
  });
  return cur;
}
function fxPresetApplyToLayer(m,p,mode){
  if(!m||!p) return;
  mode=FX_PRESET_APPLY_MODES.indexOf(mode)>=0?mode:'all';
  const ALL=['blend','blur','chroma','sat','hue','bri','con','inv','glow','glowOn','glowC','shadow','sx','sy','vblur','vangle','tintC','tintAmt','rotX','rotY','rotZ3d','zPos','persp3d','depth'];
  const FXK=['blur','chroma','sat','hue','bri','con','inv','glow','glowOn','glowC','shadow','sx','sy','vblur','vangle','tintC','tintAmt'];
  const K3D=['rotX','rotY','rotZ3d','zPos','persp3d','depth'];
  const copyKeys=(keys)=>{ keys.forEach(k=>{ if(p[k]!==undefined) m[k]=JSON.parse(JSON.stringify(p[k])); }); };
  const syncControls=()=>{
    if(window.__fxStackSyncControls) window.__fxStackSyncControls(m);
    if(window.__sync3dUI) window.__sync3dUI(m);
    if(window.__renderFilterStackUI) window.__renderFilterStackUI();
  };
  const applySymbol=()=>{
    if(!Object.prototype.hasOwnProperty.call(p,'symbol')) return;
    const sy=p.symbol;
    if(!sy||typeof sy!=='object'||Array.isArray(sy)) return;
    if(!(m.type==='symbol'||m.symId)) return;
    FX_PRESET_SYMBOL_KEYS.forEach(k=>{ if(sy[k]!==undefined) m[k]=JSON.parse(JSON.stringify(sy[k])); });
  };
  const applyAnim=()=>{
    if(!Object.prototype.hasOwnProperty.call(p,'anim')) return;
    try{
      if(typeof SC==='undefined'||!SC) return;
      const sc=SC[typeof si!=='undefined'?si:0]; if(!sc) return;
      let li=(typeof cur!=='undefined'&&cur)?cur.l:null;
      if(typeof LM!=='undefined'&&Array.isArray(LM)&&(li==null||LM[li]!==m)){ const ix=LM.indexOf(m); if(ix>=0) li=ix; }
      if(li==null||li<0) return;
      if(!sc.layerTimeline||typeof sc.layerTimeline!=='object') sc.layerTimeline={};
      if(p.anim&&typeof p.anim==='object'){
        const tr=fxPresetCloneJSON(p.anim); if(!tr) return;
        sc.layerTimeline[li]=tr; sc.layerTimeline[String(li)]=tr;
      } else if(p.anim===null){
        delete sc.layerTimeline[li]; delete sc.layerTimeline[String(li)];
      }
      if(typeof window.__timelineAfterBuild==='function') window.__timelineAfterBuild();
      else if(typeof window.__motionEditorRefresh==='function') window.__motionEditorRefresh();
    }catch(_){ }
  };
  if(mode==='all'){
    copyKeys(ALL);
    if(Array.isArray(p.fxStack)) m.fxStack=JSON.parse(JSON.stringify(p.fxStack));
    else if(p.fxStack===null) delete m.fxStack;
    if(Array.isArray(m.fxStack) && window.__fxStackAfterEdit){ window.__fxStackAfterEdit(m,true); }
    else {
      if(window.__fxStackSyncLegacy){ ['blur','chroma','adjust','glow','shadow','tint'].forEach(t=>window.__fxStackSyncLegacy(m,t)); }
      syncControls();
    }
    applySymbol(); applyAnim();
    return;
  }
  if(mode==='fx'){
    copyKeys(FXK);
    if(Array.isArray(m.fxStack) && window.__fxStackSyncLegacy){
      ['blur','chroma','adjust','glow','shadow','tint'].forEach(t=>window.__fxStackSyncLegacy(m,t));
      if(window.__fxStackAfterEdit) window.__fxStackAfterEdit(m,true);
    } else syncControls();
    return;
  }
  if(mode==='blend'){
    if(p.blend!==undefined) m.blend=p.blend;
    syncControls();
    return;
  }
  if(mode==='3d'){
    copyKeys(K3D);
    syncControls();
    return;
  }
  if(mode==='anim'){
    applySymbol(); applyAnim();
    syncControls();
    return;
  }
  if(mode==='stack'){
    let incoming=null;
    if(Array.isArray(p.fxStack)) incoming=fxStackNormalizeList(p.fxStack);
    else if(window.__layerFxStackGet) incoming=window.__layerFxStackGet(Object.assign({},p,{fxStack:null}));
    if(incoming && incoming.length){
      const base=window.__fxStackEnsure?window.__fxStackEnsure(m):fxStackNormalizeList(m.fxStack||[]);
      m.fxStack=fxPresetMergeStack(base,incoming);
      if(window.__fxStackAfterEdit) window.__fxStackAfterEdit(m,true);
      else { if(window.__fxStackSyncFlat) window.__fxStackSyncFlat(m); syncControls(); }
    } else syncControls();
  }
}
function fxPresetApplyModeValue(){
  const el=document.getElementById('lfxApplyMode');
  const v=el&&el.value?String(el.value):'all';
  return FX_PRESET_APPLY_MODES.indexOf(v)>=0?v:'all';
}
function fxPresetSyncLayerUI(m){
  if(!m) return;
  const set=(id,val)=>{const el=document.getElementById(id); if(el) el.value=String(val);};
  const setV=(id,val,suf='')=>{const el=document.getElementById(id); if(el) el.textContent=String(val)+suf;};
  set('layBlur',m.blur||0); set('layChroma',m.chroma||0); set('laySat',m.sat==null?100:m.sat); set('layHue',m.hue||0); set('layBri',m.bri==null?100:m.bri); set('layCon',m.con==null?100:m.con); set('layTintC',m.tintC||'#ff6600'); set('layTintAmt',m.tintAmt||0); set('layDepth',Math.round((m.depth==null?1:m.depth)*100));
  setV('layBlurV',Math.round(m.blur||0)); setV('layChromaV',Math.round(m.chroma||0)); setV('layHueV',Math.round(m.hue||0)); setV('laySatV',(m.sat==null?100:m.sat),'%'); setV('layBriV',(m.bri==null?100:m.bri),'%'); setV('layConV',(m.con==null?100:m.con),'%'); setV('layTintAmtV',(m.tintAmt||0),'%'); setV('layDepthV',Math.round((m.depth==null?1:m.depth)*100),'%');
  const linv=document.getElementById('layInv'); if(linv) linv.checked=!!m.inv;
  const lb=document.getElementById('lblend'); if(lb) lb.value=m.blend||'source-over';
  if(window.__fxStackSyncControls) window.__fxStackSyncControls(m);
  if(window.__sync3dUI) window.__sync3dUI(m);
  if(window.__renderFilterStackUI) window.__renderFilterStackUI();
  if(window.__syncGlowUI) window.__syncGlowUI();
}
function renderFxSavedPresets(){
  const sel=document.getElementById('lfxSaved'); if(!sel) return;
  const cur=sel.value;
  sel.innerHTML='<option value="">Saved FX?</option>' + (window.FX_PRESETS||[]).map((p,i)=>`<option value="${i}">${String(p.name||('Preset '+(i+1))).replace(/&/g,'&amp;').replace(/</g,'&lt;')}</option>`).join('');
  if(cur && sel.querySelector(`option[value="${CSS.escape(cur)}"]`)) sel.value=cur;
  renderFxPresetThumbs();
}
window.__renderFxSavedPresets=renderFxSavedPresets;
window.__getFxPresets=()=>Array.isArray(window.FX_PRESETS)?window.FX_PRESETS:[];
window.__setFxPresets=(arr)=>{ window.FX_PRESETS=Array.isArray(arr)?arr.map((p,i)=>fxPresetSanitize(p,i)).filter(Boolean).slice(0,80):[]; renderFxSavedPresets(); };
function fxPresetMakeSample(w,h){
  const cv=document.createElement('canvas'); cv.width=w||68; cv.height=h||40;
  const x=cv.getContext('2d'), ww=cv.width, hh=cv.height;
  x.fillStyle='#22303c'; x.fillRect(0,0,ww,hh);
  x.fillStyle='#2f4354'; x.fillRect(0,0,ww,Math.round(hh*0.45));
  x.fillStyle='#f5a524'; x.beginPath(); x.arc(ww*0.30,hh*0.54,hh*0.24,0,Math.PI*2); x.fill();
  x.fillStyle='#3e9fe8'; x.fillRect(Math.round(ww*0.47),Math.round(hh*0.30),Math.round(ww*0.36),Math.round(hh*0.50));
  x.fillStyle='#e5484d'; x.beginPath(); x.moveTo(ww*0.55,hh*0.85); x.lineTo(ww*0.66,hh*0.48); x.lineTo(ww*0.77,hh*0.85); x.closePath(); x.fill();
  x.fillStyle='#ffffff'; x.fillRect(Math.round(ww*0.53),Math.round(hh*0.36),Math.round(ww*0.08),Math.round(hh*0.10));
  return cv;
}
function fxPresetThumbCanvas(p,w,h){
  const cw=w||64, ch=h||38;
  const out=document.createElement('canvas'); out.width=cw; out.height=ch;
  const o=out.getContext('2d');
  const drawSample=()=>{
    o.fillStyle='rgba(255,255,255,0.06)'; o.fillRect(0,0,cw,ch);
    try{
      const data=(p&&p.data&&typeof p.data==='object')?p.data:{};
      const sc=3;
      const src=fxPresetMakeSample(cw*sc,ch*sc);
      let list=null;
      if(Array.isArray(data.fxStack)) list=fxStackNormalizeList(data.fxStack);
      else if(window.__layerFxStackGet) list=window.__layerFxStackGet(Object.assign({},data,{fxStack:null}));
      let rendered=src;
      if(list && list.length && typeof window.__fxStackApplyToCanvas==='function') rendered=window.__fxStackApplyToCanvas(data,src,list);
      o.drawImage(rendered,0,0,cw,ch);
    }catch(_){ }
  };
  drawSample();
  if(p && typeof p.thumb==='string' && p.thumb.indexOf('data:image/')===0){
    try{
      const img=new Image();
      img.onload=()=>{ try{ o.clearRect(0,0,cw,ch); o.drawImage(img,0,0,cw,ch); }catch(_){ } };
      img.src=p.thumb;
    }catch(_){ }
  }
  return out;
}
function renderFxPresetThumbs(){
  const host=document.getElementById('lfxPresetThumbs'); if(!host) return;
  const arr=window.FX_PRESETS||[];
  const sel=document.getElementById('lfxSaved');
  const selIdx=(sel&&sel.value!=='')?+sel.value:-1;
  host.innerHTML='';
  arr.forEach((p,i)=>{
    const btn=document.createElement('button'); btn.type='button';
    btn.className='fxPresetThumb'+(i===selIdx?' on':'');
    btn.dataset.idx=String(i); btn.dataset.thumbSource=(typeof p.thumb==='string'&&p.thumb.indexOf('data:image/')===0)?'captured':'sample'; btn.title=String(p.name||('Preset '+(i+1)));
    btn.style.cssText='display:flex;flex-direction:column;align-items:center;gap:2px;padding:2px;border:1px solid '+(i===selIdx?'#3e9fe8':'rgba(128,128,128,.35)')+';border-radius:4px;background:transparent;cursor:pointer;flex:0 0 auto';
    const cv=fxPresetThumbCanvas(p,64,38); cv.style.cssText='display:block;border-radius:2px;width:64px;height:38px';
    const lab=document.createElement('span'); lab.textContent=String(p.name||('Preset '+(i+1))).slice(0,10);
    lab.style.cssText='font-size:10px;max-width:62px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--mu)';
    btn.appendChild(cv); btn.appendChild(lab);
    btn.onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; applySavedFxPreset(i); };
    host.appendChild(btn);
  });
  host.style.display=arr.length?'flex':'none';
}
window.__renderFxPresetThumbs=renderFxPresetThumbs;
function applySavedFxPreset(idx,silent){
  const p=(window.FX_PRESETS||[])[idx];
  const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null;
  if(!p||!m) return false;
  const mode=fxPresetApplyModeValue();
  fxPresetApplyToLayer(m,p.data||{},mode);
  fxPresetSyncLayerUI(m);
  const sel=document.getElementById('lfxSaved'); if(sel && sel.value!==String(idx)) sel.value=String(idx);
  renderFxPresetThumbs();
  if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); if(typeof save==='function') save();
  if(!silent && typeof flash==='function') flash('Applied FX preset'+(mode!=='all'?' ('+mode+')':'')+': '+p.name);
  return true;
}
window.__applySavedFxPreset=applySavedFxPreset;
const lfxSaved=document.getElementById('lfxSaved');
if(lfxSaved) lfxSaved.onchange=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  if(lfxSaved.value===''){ renderFxPresetThumbs(); return; }
  applySavedFxPreset(+lfxSaved.value);
};
const lfxSavePreset=document.getElementById('lfxSavePreset');
if(lfxSavePreset) lfxSavePreset.onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return flash('Select a layer');
  const name=prompt('Save FX preset name:', (m.n||'Layer')+' FX');
  if(!name) return;
  const capAnimEl=document.getElementById('lfxCaptureAnim'), capSymEl=document.getElementById('lfxCaptureSymbol');
  const capOpts={anim:capAnimEl?!!capAnimEl.checked:false,symbol:capSymEl?!!capSymEl.checked:false};
  const snap=fxPresetSnapshot(m,capOpts); if(!snap) return;
  const thumb=fxPresetCaptureLayerThumb(m);
  const arr=window.FX_PRESETS||(window.FX_PRESETS=[]);
  const ex=arr.find(p=>p.name===name);
  if(ex){ ex.data=snap; if(thumb) ex.thumb=thumb; else delete ex.thumb; }
  else { const entry={name:name.slice(0,60), data:snap}; if(thumb) entry.thumb=thumb; arr.push(entry); }
  renderFxSavedPresets();
  const sel=document.getElementById('lfxSaved'); if(sel){ const i=arr.findIndex(p=>p.name===name); if(i>=0) sel.value=String(i); }
  renderFxPresetThumbs();
  if(typeof save==='function') save();
  if(typeof flash==='function') flash('Saved FX preset: '+name);
};
const lfxDeletePreset=document.getElementById('lfxDeletePreset');
if(lfxDeletePreset) lfxDeletePreset.onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const sel=document.getElementById('lfxSaved'); const idx=+(sel&&sel.value); const arr=window.FX_PRESETS||[];
  if(!arr[idx] || sel.value==='') return flash('Pick a saved FX preset to delete');
  const name=arr[idx].name; arr.splice(idx,1); if(sel) sel.value=''; renderFxSavedPresets(); if(typeof save==='function') save(); flash('Deleted FX preset: '+name);
};
function fxPresetExportData(){
  return {version:1,type:'flipbook-fx-presets',exportedAt:new Date().toISOString(),presets:(window.FX_PRESETS||[]).map((p,i)=>fxPresetSanitize(p,i)).filter(Boolean)};
}
window.__fxPresetExportData=fxPresetExportData;
function fxPresetImportRaw(raw){
  let incoming=[];
  if(Array.isArray(raw)) incoming=raw;
  else if(raw&&typeof raw==='object'){
    if(Array.isArray(raw.presets)) incoming=raw.presets;
    else if(raw.name!==undefined && raw.data!==undefined) incoming=[raw];
    else if(raw.name!==undefined) incoming=[{name:raw.name,data:raw}];
  }
  const arr=(window.FX_PRESETS||[]).slice();
  let count=0;
  incoming.forEach((p,i)=>{
    const clean=fxPresetSanitize(p,i);
    if(!clean) return;
    const ex=arr.findIndex(x=>x&&x.name===clean.name);
    if(ex>=0) arr[ex]=clean; else arr.push(clean);
    count++;
  });
  window.FX_PRESETS=arr.slice(0,80);
  renderFxSavedPresets();
  return count;
}
window.__importFxPresets=fxPresetImportRaw;
const lfxExportPreset=document.getElementById('lfxExportPreset');
if(lfxExportPreset) lfxExportPreset.onclick=()=>{
  const data=fxPresetExportData();
  if(!data.presets.length) return flash('No saved FX presets to export');
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='flipbook-fx-presets.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  if(typeof flash==='function') flash('FX presets exported ('+data.presets.length+')');
};
const lfxImportPreset=document.getElementById('lfxImportPreset');
const lfxPresetFile=document.getElementById('lfxPresetFile');
if(lfxImportPreset) lfxImportPreset.onclick=()=>{ if(lfxPresetFile) lfxPresetFile.click(); };
if(lfxPresetFile) lfxPresetFile.addEventListener('change', async e=>{
  const f=e.target.files&&e.target.files[0]; e.target.value=''; if(!f) return;
  try{
    const raw=JSON.parse(await f.text());
    const n=fxPresetImportRaw(raw);
    if(n){ if(typeof save==='function') save(); if(typeof flash==='function') flash('FX presets imported: '+n); }
    else if(typeof flash==='function') flash('No valid FX presets in file');
  }catch(err){ console.error(err); if(typeof flash==='function') flash('FX preset import failed'); }
});
function fxLibGet(){
  try{ const a=JSON.parse(localStorage.getItem(FX_PRESET_LIB_KEY)||'[]'); return Array.isArray(a)?a.map((p,i)=>fxPresetSanitize(p,i)).filter(Boolean).slice(0,60):[]; }catch(_){ return []; }
}
function fxLibSet(arr){
  const clean=Array.isArray(arr)?arr.map((p,i)=>fxPresetSanitize(p,i)).filter(Boolean).slice(0,60):[];
  try{ localStorage.setItem(FX_PRESET_LIB_KEY,JSON.stringify(clean)); }catch(_){ }
  renderFxLibPresets();
  return clean;
}
window.__getFxPresetLib=()=>fxLibGet();
window.__setFxPresetLib=(arr)=>fxLibSet(arr);
function renderFxLibPresets(){
  const sel=document.getElementById('lfxLibPreset'); if(!sel) return;
  const cur=sel.value; const lib=fxLibGet();
  sel.innerHTML='<option value="">Shared FX?</option>'+lib.map((p,i)=>`<option value="${i}">${String(p.name).replace(/&/g,'&amp;').replace(/</g,'&lt;')}</option>`).join('');
  if(cur && sel.querySelector(`option[value="${CSS.escape(cur)}"]`)) sel.value=cur;
}
window.__renderFxLibPresets=renderFxLibPresets;
const lfxLibPreset=document.getElementById('lfxLibPreset');
if(lfxLibPreset) lfxLibPreset.onchange=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  if(lfxLibPreset.value==='') return;
  const p=fxLibGet()[+lfxLibPreset.value];
  const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null;
  if(!p||!m) return;
  const mode=fxPresetApplyModeValue();
  fxPresetApplyToLayer(m,p.data||{},mode);
  fxPresetSyncLayerUI(m);
  if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); if(typeof save==='function') save();
  if(typeof flash==='function') flash('Applied shared FX preset'+(mode!=='all'?' ('+mode+')':'')+': '+p.name);
};
const lfxLibAdd=document.getElementById('lfxLibAdd');
if(lfxLibAdd) lfxLibAdd.onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null;
  const sel=document.getElementById('lfxSaved');
  const idx=(sel&&sel.value!=='')?+sel.value:-1;
  const arr=(window.FX_PRESETS||[]).slice();
  let source=arr[idx]?fxPresetSanitize(arr[idx],idx):null;
  if(!source){
    if(!m) return flash('Select a saved preset or layer');
    const capAnimEl=document.getElementById('lfxCaptureAnim'), capSymEl=document.getElementById('lfxCaptureSymbol');
    const snap=fxPresetSnapshot(m,{anim:capAnimEl?!!capAnimEl.checked:false,symbol:capSymEl?!!capSymEl.checked:false}); if(!snap) return;
    const thumb=fxPresetCaptureLayerThumb(m);
    source=fxPresetSanitize({name:(m.n||'Layer')+' FX',data:snap,...(thumb?{thumb:thumb}:{})},0);
  }
  if(!source) return;
  const name=prompt('Shared library preset name:',source.name);
  if(!name) return;
  const clean=fxPresetSanitize({name:name.slice(0,60),data:source.data,...(source.thumb?{thumb:source.thumb}:{})},0); if(!clean) return;
  const lib=fxLibGet(); const ex=lib.findIndex(p=>p.name===clean.name); if(ex>=0) lib[ex]=clean; else lib.push(clean);
  fxLibSet(lib);
  if(typeof flash==='function') flash('Added to shared FX library: '+clean.name);
};
const lfxLibDel=document.getElementById('lfxLibDel');
if(lfxLibDel) lfxLibDel.onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const sel=document.getElementById('lfxLibPreset');
  if(!sel || sel.value==='') return flash('Pick a shared FX preset');
  const lib=fxLibGet(); const idx=+sel.value; const p=lib[idx];
  if(!p) return flash('Pick a shared FX preset');
  const name=p.name; lib.splice(idx,1); fxLibSet(lib); if(sel) sel.value='';
  if(typeof flash==='function') flash('Removed from shared FX library: '+name);
};
renderFxSavedPresets();
renderFxLibPresets();
const lfxPreset=document.getElementById('lfxPreset');
if(lfxPreset) lfxPreset.onchange=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return;
  const p=lfxPreset.value; if(!p) return;
  const presets={normal:{blur:0,chroma:0,sat:100,hue:0,bri:100,con:100,inv:false},gray:{blur:0,chroma:0,sat:0,hue:0,bri:100,con:105,inv:false},sepia:{blur:0,chroma:0,sat:45,hue:25,bri:105,con:95,inv:false},warm:{blur:0,chroma:0,sat:120,hue:10,bri:105,con:105,inv:false},cool:{blur:0,chroma:0,sat:110,hue:-15,bri:100,con:105,inv:false},fade:{blur:0,chroma:0,sat:70,hue:0,bri:108,con:85,inv:false},pop:{blur:0,chroma:0,sat:135,hue:0,bri:102,con:125,inv:false}};
  const fx=presets[p]; if(!fx) return;
  Object.assign(m,fx);
  if(window.__fxStackSyncLegacy){ window.__fxStackSyncLegacy(m,'blur'); window.__fxStackSyncLegacy(m,'chroma'); window.__fxStackSyncLegacy(m,'adjust'); }
  if(Array.isArray(m.fxStack)&&window.__fxStackSyncFlat) window.__fxStackSyncFlat(m);
  const set=(id,val)=>{const el=document.getElementById(id); if(el) el.value=String(val);};
  set('layBlur',m.blur); set('layChroma',m.chroma); set('laySat',m.sat); set('layHue',m.hue); set('layBri',m.bri); set('layCon',m.con);
  const setV=(id,val,suf='')=>{const el=document.getElementById(id); if(el) el.textContent=String(val)+suf;};
  setV('layBlurV',m.blur); setV('layChromaV',m.chroma); setV('layHueV',m.hue); setV('laySatV',m.sat,'%'); setV('layBriV',m.bri,'%'); setV('layConV',m.con,'%');
  const linv=document.getElementById('layInv'); if(linv) linv.checked=!!m.inv;
  if(window.__renderFilterStackUI) window.__renderFilterStackUI();
  if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); if(typeof save==='function') save();
  lfxPreset.value='';
  if(typeof flash==='function') flash('Layer FX preset applied: '+p);
};

window.__flipbookBooted=true;fillSC();render();buildTL();buildLY();load();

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
      requestAnimationFrame(()=>{ try{ fitWrap(); }catch(_){} });
    };
    let hidden = window.innerWidth <= 900 ? true : false;
    try{ const saved=localStorage.getItem('fb.layout.panelHidden'); if(saved==='1') hidden=true; else if(saved==='0') hidden=false; }catch(_){ }
    apply(hidden);
    window.__panelLayoutGet=()=>hidden;
    window.__panelLayoutSet=(h)=>{ hidden=!!h; apply(hidden); try{ localStorage.setItem('fb.layout.panelHidden', hidden?'1':'0'); }catch(_){} };
    btn.addEventListener('click',()=>{ hidden=!hidden; apply(hidden); try{ localStorage.setItem('fb.layout.panelHidden', hidden?'1':'0'); }catch(_){} });
    window.addEventListener('resize',()=>{
      // keep user choice, but ensure layout sane
      if(window.innerWidth>900 && hidden===false) apply(false);
    });
    const resetBtn=document.getElementById('layoutResetBtn');
    if(resetBtn && !resetBtn.dataset.boundLayout){ resetBtn.dataset.boundLayout='1'; resetBtn.addEventListener('click',()=>{ hidden=false; apply(false); try{ localStorage.removeItem('fb.layout.panelHidden'); }catch(_){} if(typeof flash==='function') flash('Layout reset'); }); }
  }
  function reverseRange(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
    const _rs=(typeof window.__frameSelIndices==='function')?window.__frameSelIndices():[];
    if(_rs.length>1 && typeof window.__frameSelIsContiguous==='function' && !window.__frameSelIsContiguous()){ flash('Reverse needs a contiguous range'); return; }
    const a=LO(), b=HI();
    if(b<=a) { flash('Set a From/To range with at least 2 frames'); return; }
    const mapF = (f)=> (f>=a && f<=b) ? (a + (b-f)) : f;
    const apply=()=>{
      // reverse frame objects
      const mid = Math.floor((a+b)/2);
      for(let i=a;i<=mid;i++){ const j=a+(b-i); const tmp=frames[i]; frames[i]=frames[j]; frames[j]=tmp; }
      // remap timeline keys/spans
      try{
        const sc=SC[si];
        if(sc && sc.layerTimeline){
          for(const lid in sc.layerTimeline){
            const tr=sc.layerTimeline[lid]; if(!tr) continue;
            if(Array.isArray(tr.keyframes)) tr.keyframes.forEach(k=>{ if(k) k.f = mapF(+k.f); });
            if(Array.isArray(tr.spans)) tr.spans.forEach(sp=>{ if(!sp) return; const nf0=mapF(+sp.from); const nf1=mapF(+sp.to); sp.from=Math.min(nf0,nf1); sp.to=Math.max(nf0,nf1); });
            if(Array.isArray(tr.keyframes)) tr.keyframes.sort((p,q)=>p.f-q.f);
          }
        }
        if(sc && Array.isArray(sc.cameraTimeline)){
          sc.cameraTimeline.forEach(k=>{ if(k) k.f = mapF(+k.f); });
          sc.cameraTimeline.sort((p,q)=>p.f-q.f);
          sc.cam=sc.cameraTimeline;
        }
      }catch(e){}
      // remap legacy TK
      try{
        for(const lid in TK){ const arr=TK[lid]; if(Array.isArray(arr)){ arr.forEach(k=>{ if(k) k.f=mapF(+k.f); }); arr.sort((p,q)=>p.f-q.f); } }
      }catch(e){}
      // remap fx/flash markers in range
      try{ (SC[si].fx||[]).forEach(c=>{ if(c && c.f>=a && c.f<=b) c.f=mapF(+c.f); }); }catch(e){}
      try{ (SC[si].flashes||[]).forEach(c=>{ if(c && c.f>=a && c.f<=b) c.f=mapF(+c.f); }); }catch(e){}
      // remap caps overlapping range (simple)
      try{ (SC[si].caps||[]).forEach(c=>{ if(!c) return; if(c.a>=a && c.b<=b){ const na=mapF(+c.a), nb=mapF(+c.b); c.a=Math.min(na,nb); c.b=Math.max(na,nb);} }); }catch(e){}
      if(cur.f>=a && cur.f<=b) cur.f = mapF(cur.f);
    };
    const _wfB=window.__wsBefore&&window.__wsBefore();
    apply();
    if(window.__commitTimelineScene) try{window.__commitTimelineScene()}catch(e){}
    if(typeof markAllThumbs==='function') markAllThumbs();
    sync();
    if(window.__wsCommit) window.__wsCommit(_wfB,'Reverse frame range');
    flash('Reversed frames '+(a+1)+'-'+(b+1));
  }
  function setupLayerOpacity(){
  const el=document.getElementById('layOp'); const lab=document.getElementById('layOpV');
  if(el && el.dataset.bound!=='1'){
    el.dataset.bound='1';
    const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(m){ el.value=String(Math.round((m.o==null?1:m.o)*100)); if(lab) lab.textContent=Math.round((m.o==null?1:m.o)*100)+'%'; } return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m.o=Math.max(0,Math.min(100,+el.value||0))/100; if(lab) lab.textContent=Math.round(m.o*100)+'%'; if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function' && typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); };
    el.addEventListener('input', apply);
    el.addEventListener('change', apply);
  }
  const bindNum=(id, vid, key, max=20)=>{ const e=document.getElementById(id), v=document.getElementById(vid); if(!e || e.dataset.bound==='1') return; e.dataset.bound='1'; const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(m&&v) v.textContent=String(Math.round(m[key]||0)); if(m) e.value=String(Math.round(m[key]||0)); return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m[key]=Math.max(0,Math.min(max,+e.value||0)); if(window.__fxStackSyncLegacy&&(key==='blur'||key==='chroma')) window.__fxStackSyncLegacy(m,key); if(v) v.textContent=String(Math.round(m[key])); if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function' && typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); }; e.addEventListener('input',apply); e.addEventListener('change',apply); };
  bindNum('layBlur','layBlurV','blur',20);
  bindNum('layChroma','layChromaV','chroma',20);
  const bindSatHue=(id,vid,key,min,max,def)=>{
    const e=document.getElementById(id), v=document.getElementById(vid); if(!e||e.dataset.bound==='1') return; e.dataset.bound='1';
    const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; const val=m?(m[key]==null?def:m[key]):def; e.value=String(val); if(v) v.textContent=String(val)+(key==='sat'?'%':''); return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m[key]=Math.max(min,Math.min(max,+e.value||0)); if(window.__fxStackSyncLegacy) window.__fxStackSyncLegacy(m,'adjust'); if(v) v.textContent=String(m[key])+(key==='sat'?'%':''); if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function' && typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); };
    e.addEventListener('input',apply); e.addEventListener('change',apply);
  };
  bindSatHue('laySat','laySatV','sat',0,200,100);
  bindSatHue('layHue','layHueV','hue',-180,180,0);
  bindSatHue('layBri','layBriV','bri',0,200,100);
  bindSatHue('layCon','layConV','con',0,200,100);
  (function(){
    const tc=document.getElementById('layTintC'), ta=document.getElementById('layTintAmt'), tv=document.getElementById('layTintAmtV');
    if(tc && tc.dataset.bound!=='1'){ tc.dataset.bound='1'; const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(m) tc.value=m.tintC||'#ff6600'; return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m.tintC=tc.value||'#ff6600'; if(window.__fxStackSyncLegacy) window.__fxStackSyncLegacy(m,'tint'); if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function'&&typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); }; tc.addEventListener('input',apply); tc.addEventListener('change',apply); }
    if(ta && ta.dataset.bound!=='1'){ ta.dataset.bound='1'; const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; const v=m?(m.tintAmt==null?0:m.tintAmt):0; ta.value=String(v); if(tv) tv.textContent=String(v)+'%'; return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m.tintAmt=Math.max(0,Math.min(100,+ta.value||0)); if(tv) tv.textContent=String(m.tintAmt)+'%'; if(window.__fxStackSyncLegacy) window.__fxStackSyncLegacy(m,'tint'); if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function'&&typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); }; ta.addEventListener('input',apply); ta.addEventListener('change',apply); }
  })();
  const bindDepth=(id,vid)=>{
    const e=document.getElementById(id), v=document.getElementById(vid); if(!e||e.dataset.bound==='1') return; e.dataset.bound='1';
    const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; const val=m?(Math.round((m.depth==null?1:m.depth)*100)):100; e.value=String(val); if(v) v.textContent=val+'%'; return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m.depth=Math.max(0,Math.min(200,+e.value||100))/100; if(v) v.textContent=Math.round(m.depth*100)+'%'; if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function' && typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); };
    e.addEventListener('input',apply); e.addEventListener('change',apply);
  };
  bindDepth('layDepth','layDepthV');
  (function(){
    const addKeyBtn=(e,key)=>{
      if(!e||e.dataset.k3dBtn==='1') return; e.dataset.k3dBtn='1';
      const b=document.createElement('button'); b.type='button'; b.className='tl3dKey'; b.dataset.k3d=key; b.textContent='\u25c6';
      b.title='Keyframe '+key+' at current frame'; b.style.cssText='padding:0 3px;line-height:1;margin-left:2px;color:var(--mu)';
      e.insertAdjacentElement('afterend',b);
      b.addEventListener('click',(ev)=>{
        if(ev&&ev.preventDefault)ev.preventDefault();
        if(window.__procBlock&&window.__procBlock())return;
        if(typeof cur==='undefined'||!cur)return;
        const has=!!(window.__tlPropKeyAt&&window.__tlPropKeyAt(cur.f,cur.l,key)!=null);
        if(has){ if(window.__tlRemovePropKey)window.__tlRemovePropKey(cur.f,cur.l,key,key+' key'); }
        else { let v=+e.value; if(!Number.isFinite(v))v=+(e.dataset.k3dDef||0); if(window.__tlSetPropKey)window.__tlSetPropKey(cur.f,cur.l,key,v,key+' key'); }
        if(window.__sync3dUI)window.__sync3dUI();
        if(typeof render==='function')render();
        if(typeof save==='function')save();
        if(typeof flash==='function')flash(has?(key+' key removed at frame '+(cur.f+1)):(key+' key set at frame '+(cur.f+1)));
      });
    };
    const bind=(id,key,def,min,max)=>{ const e=document.getElementById(id); if(!e||e.dataset.bound==='1') return; e.dataset.bound='1'; e.dataset.k3dDef=String(def); addKeyBtn(e,key);
      const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(m) e.value=String(m[key]==null?def:m[key]); return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; let v=+e.value; if(!Number.isFinite(v)) v=def; if(min!=null) v=Math.max(min,v); if(max!=null) v=Math.min(max,v); m[key]=v;
        if(typeof cur!=='undefined'&&cur&&window.__tlSetPropKey){ const auto=!!(window.__autoKeyOn&&window.__autoKeyOn()); const keyed=!!(window.__tlPropKeyAt&&window.__tlPropKeyAt(cur.f,cur.l,key)!=null); if(auto||keyed)window.__tlSetPropKey(cur.f,cur.l,key,v,key+' key'); }
        if(window.__sync3dUI)window.__sync3dUI();
        if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function'&&typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); };
      e.addEventListener('input',apply); e.addEventListener('change',apply); };
    bind('layRotX','rotX',0,-180,180); bind('layRotY','rotY',0,-180,180); bind('layRotZ3d','rotZ3d',0,-180,180); bind('layZPos','zPos',0,-2000,2000); bind('layPersp3d','persp3d',800,120,4000);
  })();
  const linv=document.getElementById('layInv');
  if(linv && linv.dataset.bound!=='1'){
    linv.dataset.bound='1';
    const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; linv.checked=!!(m&&m.inv); return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m.inv=!!linv.checked; if(window.__fxStackSyncLegacy) window.__fxStackSyncLegacy(m,'adjust'); if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function' && typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); };
    linv.addEventListener('change',apply);
  }
}
function setupFrameMeta(){
    const fl=document.getElementById('frLabel');
    const fc=document.getElementById('frComment');
    const bind=(el,key)=>{
      if(!el||el.dataset.bound==='1') return;
      el.dataset.bound='1';
      const apply=(record)=>{ if(window.__procBlock&&window.__procBlock()){ const fr=frames&&frames[cur.f]; if(el) el.value=(fr&&fr[key])||''; return; } const fr=frames&&frames[cur.f]; if(!fr) return; const _wfB=record&&window.__wsBefore?window.__wsBefore():null; const v=el.value.trim(); if(v) fr[key]=v; else delete fr[key]; if(typeof buildTL==='function') buildTL(); if(typeof save==='function') save(); if(_wfB&&window.__wsCommit) window.__wsCommit(_wfB,'Edit frame '+key); };
      el.addEventListener('input',()=>apply(false));
      el.addEventListener('change',()=>apply(true));
    };
    bind(fl,'label');
    bind(fc,'comment');
    bind(document.getElementById('frLabelColor'),'labelColor');
    const jump=(dir)=>{
      if(!frames||!frames.length) return;
      for(let step=1; step<=frames.length; step++){
        const i=(cur.f + dir*step + frames.length*10) % frames.length;
        if(frames[i] && frames[i].label){ if(typeof go==='function') go(i); else { cur.f=i; if(typeof sync==='function') sync(); } return; }
      }
      if(typeof flash==='function') flash('No labeled frames');
    };
    const lp=document.getElementById('labPrev'); if(lp && lp.dataset.bound!=='1'){ lp.dataset.bound='1'; lp.addEventListener('click',()=>jump(-1)); }
    const ln=document.getElementById('labNext'); if(ln && ln.dataset.bound!=='1'){ ln.dataset.bound='1'; ln.addEventListener('click',()=>jump(1)); }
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
  function setupGrid(){
    ['gridOn','snapOn','snapCenter','snapPoint','gridSize','wireframeOn','guidesOn','onMode','on','onNext','onAlpha','onTint','onKeys','onPrevC','onNextC'].forEach(id=>{ const el=document.getElementById(id); if(!el||el.dataset.bound==='1') return; el.dataset.bound='1'; const ev=(id==='gridSize'||id==='onAlpha'||id==='onPrevC'||id==='onNextC')?'input':'change'; el.addEventListener(ev,()=>{ window.__wireframeMode = !!(document.getElementById('wireframeOn')&&document.getElementById('wireframeOn').checked); if(typeof render==='function') render(); try{ if(['onMode','on','onNext','onAlpha','onTint','onKeys','onPrevC','onNextC'].includes(id)){ const p=JSON.parse(localStorage.getItem('fb.onion')||'{}')||{}; const e2=document.getElementById(id); p[id]=e2?(e2.type==='checkbox'?e2.checked:e2.value):p[id]; localStorage.setItem('fb.onion', JSON.stringify(p)); } if(['gridOn','snapOn','snapCenter','snapPoint','gridSize','wireframeOn','guidesOn'].includes(id)){ const p=JSON.parse(localStorage.getItem('fb.view')||'{}')||{}; const e2=document.getElementById(id); p[id]=e2?(e2.type==='checkbox'?e2.checked:e2.value):p[id]; localStorage.setItem('fb.view', JSON.stringify(p)); } }catch(_){} }); });
    ;['apx','apy'].forEach(id=>{ const el=document.getElementById(id); if(!el||el.dataset.boundPivot) return; el.dataset.boundPivot='1'; const fn=()=>{ const L=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!L) return; L.px=Math.max(0,Math.min(1,+(document.getElementById('apx')?.value ?? 0.5))); L.py=Math.max(0,Math.min(1,+(document.getElementById('apy')?.value ?? 0.5))); if(window.render) window.render(); if(typeof save==='function') save(); }; el.addEventListener('input',fn); el.addEventListener('change',fn); });

    // queue 40 pass 2: recovery snapshot / version history UI
    window.__refreshVersionHistory=function(){
      try{
        const ls=document.getElementById('svList'); if(!ls) return;
        const esc=(v)=>String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
        const list=(typeof window.__versionHistory==='function')?window.__versionHistory():[];
        if(!list.length){ ls.innerHTML='<span style="color:#888">No versions yet</span>'; return; }
        let html='';
        for(const vi of list){
          const d=new Date(vi.ts||0);
          const meta=[];
          if(vi.frames) meta.push(vi.frames+'f');
          if(vi.scenes) meta.push(vi.scenes+' scene'+(vi.scenes===1?'':'s'));
          if(vi.bytes) meta.push((vi.bytes>=1048576?(vi.bytes/1048576).toFixed(1)+' MB':Math.max(1,Math.round(vi.bytes/1024))+' KB'));
          const sel=(Number(vi.v)===Number(window.__selectedVersion));
          html+='<div class="svItem" data-v="'+esc(vi.v)+'" data-note="'+esc(vi.note||'')+'" style="padding:4px;margin:2px 0;border-bottom:1px solid #3e9fe8;cursor:pointer;font-size:11px;display:flex;gap:4px;align-items:flex-start'+(sel?';background:#1f3a4a':'')+'">'
            +'<div style="flex:1;min-width:0;overflow:hidden">'
            +'<b>V'+esc(vi.v)+'</b> <span style="color:#ddd">'+esc(vi.n||'')+'</span>'
            +'<div style="color:#888">'+esc(d.toLocaleString())+'</div>'
            +(meta.length?'<div style="color:#8fb3c9">'+esc(meta.join(' ? '))+'</div>':'')
            +(vi.note?'<div style="color:#c9b37a;word-break:break-word">'+esc(vi.note)+'</div>':'')
            +'</div>'
            +'<button class="svDel" data-v="'+esc(vi.v)+'" title="Delete snapshot V'+esc(vi.v)+'" type="button" style="padding:0 5px;font-size:12px;line-height:16px;flex:0 0 auto">?</button>'
            +'</div>';
        }
        ls.innerHTML=html;
        ls.querySelectorAll('.svItem').forEach(el=>{ el.addEventListener('click',(ev)=>{ if(ev.target&&ev.target.classList&&ev.target.classList.contains('svDel')) return; ls.querySelectorAll('.svItem').forEach(x=>x.style.background=''); el.style.background='#1f3a4a'; window.__selectedVersion=Number(el.dataset.v); const ni=document.getElementById('svNote'); if(ni) ni.value=el.dataset.note||''; }); });
        ls.querySelectorAll('.svDel').forEach(btn=>{ btn.addEventListener('click',(ev)=>{ ev.stopPropagation(); const v=Number(btn.dataset.v); if(typeof window.__deleteVersion==='function') window.__deleteVersion(v); }); });
        const ni=document.getElementById('svNote');
        if(ni){ const selVi=list.find(x=>Number(x.v)===Number(window.__selectedVersion)); if(selVi) ni.value=selVi.note||''; else if(!window.__selectedVersion) ni.value=''; }
      }catch(_){ }
    };
    window.__refreshVersionHistory();
    const svRecover=document.getElementById('svRecover');
    if(svRecover && !svRecover.dataset.boundV){ svRecover.dataset.boundV='1'; svRecover.addEventListener('click',()=>{ const v=window.__selectedVersion; if(!v){ flash('Select a version first'); return; } if(window.__recoverVersion) window.__recoverVersion(v); }); }
    const svNow=document.getElementById('svNow');
    if(svNow && !svNow.dataset.boundV){ svNow.dataset.boundV='1'; svNow.addEventListener('click',async()=>{ if(svNow.disabled) return; svNow.disabled=true; try{ if(window.__snapshotNow) await window.__snapshotNow(''); }finally{ svNow.disabled=false; } }); }
    const svNoteSave=document.getElementById('svNoteSave');
    if(svNoteSave && !svNoteSave.dataset.boundV){ svNoteSave.dataset.boundV='1'; svNoteSave.addEventListener('click',()=>{ const v=window.__selectedVersion; if(!v){ flash('Select a snapshot first'); return; } const ni=document.getElementById('svNote'); if(typeof window.__renameVersion==='function') window.__renameVersion(v, ni?ni.value:''); }); }
    const svNote=document.getElementById('svNote');
    if(svNote && !svNote.dataset.boundV){ svNote.dataset.boundV='1'; svNote.addEventListener('keydown',(ev)=>{ if(ev.key==='Enter'){ ev.preventDefault(); if(svNoteSave) svNoteSave.click(); } }); }
    const svExport=document.getElementById('svExport');
    if(svExport && !svExport.dataset.boundV){ svExport.dataset.boundV='1'; svExport.addEventListener('click',()=>{ const v=window.__selectedVersion; if(!v){ flash('Select a snapshot first'); return; } const r=(typeof window.__exportVersion==='function')?window.__exportVersion(v):null; if(!r||!r.ok){ if(r&&r.error==='not-found') flash('Snapshot payload not found'); return; } try{ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(r.archive)],{type:'application/json'})); a.download=r.filename||('flipbook-snapshot-v'+v+'.json'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),10000); }catch(e){ if(window.__versionStatus) window.__versionStatus('Could not export snapshot', true); } }); }
    const svImportBtn=document.getElementById('svImportBtn'), svImportFile=document.getElementById('svImportFile');
    if(svImportBtn && !svImportBtn.dataset.boundV){ svImportBtn.dataset.boundV='1'; svImportBtn.addEventListener('click',()=>{ if(svImportFile) svImportFile.click(); }); }
    if(svImportFile && !svImportFile.dataset.boundV){ svImportFile.dataset.boundV='1'; svImportFile.addEventListener('change',async()=>{ const f=svImportFile.files&&svImportFile.files[0]; if(!f) return; try{ const txt=await f.text(); if(typeof window.__importVersionArchive==='function') window.__importVersionArchive(txt); }catch(e){ if(window.__versionStatus) window.__versionStatus('Import failed: could not read file', true); } finally{ svImportFile.value=''; } }); }
    const svClearAll=document.getElementById('svClearAll');
    if(svClearAll && !svClearAll.dataset.boundV){ svClearAll.dataset.boundV='1'; svClearAll.addEventListener('click',()=>{ if(window.__clearVersionHistory) window.__clearVersionHistory(); }); }
    const svToggle=document.getElementById('svToggle');
    if(svToggle && !svToggle.dataset.boundV){ svToggle.dataset.boundV='1'; svToggle.addEventListener('click',()=>{ const p=document.getElementById('svPanel'); if(!p) return; p.style.display=(p.style.display==='none'||!p.style.display)?'block':'none'; window.__refreshVersionHistory(); if(p.style.display==='block'&&typeof window.__versionStatus==='function'){ const st=document.getElementById('svStatus'); if(st&&!st.textContent) window.__versionStatus('Snapshots stay in this browser (last 10 kept).'); } }); }

    try{ const p=JSON.parse(localStorage.getItem('fb.onion')||'null'); if(p&&typeof p==='object'){ ['onMode','on','onNext','onAlpha','onTint','onKeys','onPrevC','onNextC'].forEach(id=>{ const el=document.getElementById(id); if(!el||!(id in p)) return; if(el.type==='checkbox') el.checked=!!p[id]; else el.value=String(p[id]); }); } }catch(_){}
    try{ const p=JSON.parse(localStorage.getItem('fb.view')||'null'); if(p&&typeof p==='object'){ ['gridOn','snapOn','snapCenter','snapPoint','gridSize','wireframeOn','guidesOn'].forEach(id=>{ const el=document.getElementById(id); if(!el||!(id in p)) return; if(el.type==='checkbox') el.checked=!!p[id]; else el.value=String(p[id]); }); window.__wireframeMode = !!(document.getElementById('wireframeOn')&&document.getElementById('wireframeOn').checked); } }catch(_){}
    window.__wireframeMode = !!(document.getElementById('wireframeOn')&&document.getElementById('wireframeOn').checked);
  }
  function duplicateRange(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
    let list=__frameSelSelectedIndices();
    if(!list.length){ const a=LO(), b=HI(); if(b<a) return; list=[]; for(let i=a;i<=b;i++) list.push(i); }
    if(!list.length) return;
    const _wfB=window.__wsBefore&&window.__wsBefore();
    const copies=list.map(i=>clone(frames[i]));
    const at=frames.length;
    frames.splice(at,0,...copies);
    if(window.__timelineFramesInsertRange) window.__timelineFramesInsertRange(at,copies.length);
    else if(window.__timelineFramesInsert){ for(let i=0;i<copies.length;i++) window.__timelineFramesInsert(at+i,1); }
    hist=[]; redo=[];
    if(typeof markAllThumbs==='function') markAllThumbs();
    sync();
    if(window.__wsCommit) window.__wsCommit(_wfB,'Duplicate range');
    flash('Duplicated '+copies.length+' frame(s)');
  }
  let rangeClip=null;
  function __frameSelSelectedIndices(){
    const list=(typeof window.__frameSelIndices==='function')?window.__frameSelIndices():[];
    if(list.length) return list;
    if(typeof window.__hasFrameRange==='function' && window.__hasFrameRange()){
      const a=Math.min(LO(),HI()), b=Math.max(LO(),HI());
      const out=[]; for(let i=a;i<=b;i++) out.push(i); return out;
    }
    return [];
  }
  window.__frameSelSelectedIndices=__frameSelSelectedIndices;
  function syncRangeFieldsFromSel(){
    const list=(typeof window.__frameSelIndices==='function')?window.__frameSelIndices():[];
    const rfEl=$('rf'), rtEl=$('rt');
    const contig=list.length>0 && typeof window.__frameSelIsContiguous==='function' && window.__frameSelIsContiguous();
    if(contig){
      if(rfEl) rfEl.value=String(list[0]+1);
      if(rtEl) rtEl.value=String(list[list.length-1]+1);
    } else {
      if(rfEl) rfEl.value=''; if(rtEl) rtEl.value='';
    }
    refreshFrameRangeSel({skipSet:true});
  }
  window.__syncRangeFieldsFromSel=syncRangeFieldsFromSel;
  function refreshFrameRangeSel(opts){
    const rfEl=$('rf'), rtEl=$('rt');
    let b=null;
    if((rfEl && rfEl.value) || (rtEl && rtEl.value)){
      const n=frames.length;
      if(n){
        const a=Math.min(n,Math.max(1,Math.round(+((rfEl&&rfEl.value)||1))))-1;
        const e=Math.min(n,Math.max(a+1,Math.round(+((rtEl&&rtEl.value)||n))))-1;
        b=[a,e];
      }
    }
    if(!(opts&&opts.skipSet)){
      if(b && typeof window.__frameSelSetRange==='function') window.__frameSelSetRange(b[0],b[1]);
      else if(!b && typeof window.__frameSelClear==='function') window.__frameSelClear();
    }
    if(!b && window.__loopRegionMode && typeof window.__setLoopRegionMode==='function'){
      try{ window.__setLoopRegionMode(false,true); }catch(_){ }
    }
    const selSet=(window.__frameSel && typeof window.__frameSel.has==='function')?window.__frameSel:null;
    document.querySelectorAll('#tl .fr').forEach((d,i)=>{
      const on=(b && i>=b[0] && i<=b[1]) || (selSet && selSet.has(i));
      if(on) d.classList.add('sel'); else d.classList.remove('sel');
      if(b && i>=b[0] && i<=b[1]){} // range highlight already covered above
    });
  }
  window.__refreshFrameSel=refreshFrameRangeSel;
  window.__setFrameRangeSel=function(a,b){
    const rfEl=$('rf'), rtEl=$('rt');
    if(rfEl) rfEl.value=String(a+1);
    if(rtEl) rtEl.value=String(b+1);
    if(typeof window.__frameSelSetRange==='function') window.__frameSelSetRange(a,b);
    refreshFrameRangeSel({skipSet:true});
  };
  window.__clearFrameRangeSel=function(){ const rfEl=$('rf'), rtEl=$('rt'); if(rfEl) rfEl.value=''; if(rtEl) rtEl.value=''; if(typeof window.__frameSelClear==='function') window.__frameSelClear(); refreshFrameRangeSel({skipSet:true}); };
  window.__hasFrameRange=function(){
    const RF=$('rf'), RT=$('rt');
    const anySel=(typeof window.__frameSelIndices==='function') ? window.__frameSelIndices().length>0 : false;
    return anySel || !!((RF&&RF.value)||(RT&&RT.value));
  };
  window.__copyFrameRange=function(){ copyFrameRangeAction(); window.__lastClipKind='range'; };
  window.__pasteFrameRange=function(){ pasteFrameRangeAction(); };
  window.__getRangeClip=function(){ return rangeClip ? rangeClip.length : 0; };
  window.__insertFrameRangeAction=insertFrameRangeAction;
  window.__removeFrameRangeAction=removeFrameRangeAction;
  window.__pasteFrameRangeAction=pasteFrameRangeAction;
  window.__tagFrameRangeAction=tagFrameRangeAction;
  function removeFramesAtIndices(indices){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
    const _wfB=window.__wsBefore&&window.__wsBefore();
    const list=[...new Set((indices||[]).map(Number).filter(i=>Number.isFinite(i)&&i>=0&&i<frames.length))].sort((a,b)=>a-b);
    if(!list.length) return;
    if(list.length>=frames.length){ flash('Cannot remove all frames'); return; }
    const runs=[]; let r0=list[0], r1=list[0];
    for(let k=1;k<list.length;k++){ const x=list[k]; if(x===r1+1){ r1=x; } else { runs.push([r0,r1]); r0=r1=x; } }
    runs.push([r0,r1]);
    const before=list.filter(i=>i<cur.f).length;
    for(let r=runs.length-1;r>=0;r--){
      const a=runs[r][0], b=runs[r][1];
      frames.splice(a,b-a+1);
      if(window.__timelineFramesDeleteRange) window.__timelineFramesDeleteRange(a,b);
      else if(window.__timelineFramesDelete){ for(let i=b;i>=a;i--) window.__timelineFramesDelete(i); }
    }
    hist=[]; redo=[];
    cur.f=Math.max(0,Math.min(frames.length-1,cur.f-before));
    if(typeof window.__frameSelClear==='function') window.__frameSelClear();
    window.__frameSelAnchor=Math.min(frames.length-1,cur.f);
    if($('rf')) $('rf').value=''; if($('rt')) $('rt').value='';
    if(typeof markAllThumbs==='function') markAllThumbs();
    sync();
    if(window.__wsCommit) window.__wsCommit(_wfB,'Remove '+list.length+' frame(s)');
    refreshFrameRangeSel({skipSet:true});
    flash('Removed '+list.length+' frame(s)');
  }
  window.__removeFramesAtIndices=removeFramesAtIndices;
  function insertFrameRangeAction(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
    const _wfB=window.__wsBefore&&window.__wsBefore();
    const list=(typeof window.__frameSelIndices==='function')?window.__frameSelIndices():[];
    if(list.length>1 && typeof window.__frameSelIsContiguous==='function' && !window.__frameSelIsContiguous()){ flash('Insert range needs a contiguous selection'); return; }
    const a=LO(), b=HI();
    if(b<a){ flash('Set a From/To range'); return; }
    const count=b-a+1, at=b+1;
    const made=[];
    for(let i=0;i<count;i++) made.push(newFrame());
    frames.splice(at,0,...made);
    if(window.__timelineFramesInsertRange) window.__timelineFramesInsertRange(at,count);
    else if(window.__timelineFramesInsert){ for(let i=0;i<count;i++) window.__timelineFramesInsert(at+i,1); }
    hist=[]; redo=[];
    if($('rf')) $('rf').value=String(at+1);
    if($('rt')) $('rt').value=String(at+count);
    window.__frameSelAnchor=at;
    if(typeof window.__frameSelSetRange==='function') window.__frameSelSetRange(at,at+count-1);
    if(typeof markAllThumbs==='function') markAllThumbs();
    if(at<frames.length) go(at); else sync();
    if(window.__wsCommit) window.__wsCommit(_wfB,'Insert '+count+' frame(s)');
    refreshFrameRangeSel({skipSet:true});
    flash('Inserted '+count+' blank frame(s) at '+(at+1));
  }
  function removeFrameRangeAction(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
    const list=__frameSelSelectedIndices();
    if(list.length){ removeFramesAtIndices(list); return; }
    const a=LO(), b=HI();
    if(b<a) return;
    const len=b-a+1;
    if(len>=frames.length){ flash('Cannot remove all frames'); return; }
    removeFramesAtIndices(Array.from({length:len},(_,k)=>a+k));
  }
  function copyFrameRangeAction(){
    const list=__frameSelSelectedIndices();
    if(!list.length){ flash('Select frames or set a From/To range'); return; }
    rangeClip=list.map(i=>clone(frames[i]));
    window.__lastClipKind='range';
    flash('Copied '+rangeClip.length+' frame(s)');
  }
  function pasteFrameRangeAction(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
    const _wfB=window.__wsBefore&&window.__wsBefore();
    if(!rangeClip || !rangeClip.length){ flash('Copy a frame range first'); return; }
    for(let i=0;i<rangeClip.length;i++){
      const f=rangeClip[i];
      if(!f || !f.c || f.c.length!==LM.length){ flash('Layer count changed since range copy'); return; }
    }
    const at=cur.f+1;
    const copies=rangeClip.map(clone);
    frames.splice(at,0,...copies);
    if(window.__timelineFramesInsertRange) window.__timelineFramesInsertRange(at,copies.length);
    else if(window.__timelineFramesInsert){ for(let i=0;i<copies.length;i++) window.__timelineFramesInsert(at+i,1); }
    hist=[]; redo=[];
    if($('rf')) $('rf').value=String(at+1);
    if($('rt')) $('rt').value=String(at+copies.length);
    window.__frameSelAnchor=at;
    if(typeof window.__frameSelSetRange==='function') window.__frameSelSetRange(at,at+copies.length-1);
    if(typeof markAllThumbs==='function') markAllThumbs();
    if(at<frames.length) go(at); else sync();
    if(window.__wsCommit) window.__wsCommit(_wfB,'Paste '+copies.length+' frame(s)');
    refreshFrameRangeSel({skipSet:true});
    flash('Pasted '+copies.length+' frame(s) after frame '+at);
  }
  function tagFrameRangeAction(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
    const _wfB=window.__wsBefore&&window.__wsBefore();
    let list=__frameSelSelectedIndices();
    if(!list.length){
      const a=LO(), b=HI();
      if(b<a) return;
      list=[]; for(let i=a;i<=b;i++) list.push(i);
    }
    const labEl=$('frLabel'), colEl=$('frLabelColor');
    const label=labEl?labEl.value.trim():'';
    const col=colEl?colEl.value:'';
    list.forEach(i=>{
      const fr=frames[i]; if(!fr) return;
      if(label){ fr.label=label; if(col) fr.labelColor=col; }
      else { delete fr.label; delete fr.labelColor; }
    });
    if(typeof buildTL==='function') buildTL();
    if(typeof save==='function') save();
    if(window.__wsCommit) window.__wsCommit(_wfB,label?'Tag frame range':'Clear frame tags');
    flash((label?'Tagged':'Cleared tags for')+' '+list.length+' frame(s)');
  }
  function setupFrameDragReorder(){
    const t=document.getElementById('tl');
    if(!t || t.dataset.dragreorderBound==='1') return;
    t.dataset.dragreorderBound='1';
    let drag=null;
    function cleanup(lineEl){
      window.removeEventListener('pointermove',onMove,true);
      window.removeEventListener('pointerup',onUp,true);
      window.removeEventListener('pointercancel',onUp,true);
      if(lineEl&&lineEl.parentNode) lineEl.parentNode.removeChild(lineEl);
    }
    function onMove(ev){
      if(!drag) return;
      const dx=ev.clientX-drag.sx, dy=ev.clientY-drag.sy;
      if(!drag.moved && Math.abs(dx)+Math.abs(dy)<5) return;
      if(!drag.moved){
        drag.moved=true;
        window.__suppressFrameClick=true;
        const tl=document.getElementById('tl');
        drag.rects=[];
        for(let i=0;i<tl.children.length;i++) drag.rects.push(tl.children[i].getBoundingClientRect());
        drag.tlRect=tl.getBoundingClientRect();
        const line=document.createElement('div');
        line.className='frameDropLine';
        line.style.cssText='position:fixed;z-index:99998;pointer-events:none;width:3px;background:#7df9ff;border-radius:2px;box-shadow:0 0 8px #7df9ff';
        document.body.appendChild(line);
        drag.line=line;
      }
      try{ ev.preventDefault(); }catch(_){}
      const x=ev.clientX;
      let at=0;
      for(let i=0;i<drag.rects.length;i++){
        const r=drag.rects[i];
        if(r.width<=0) continue;
        if(x > r.left + r.width/2) at=i+1;
      }
      drag.at=at;
      let lx=0, top=drag.tlRect.top+4, bottom=drag.tlRect.bottom-4;
      if(at<drag.rects.length && drag.rects[at] && drag.rects[at].width>0){
        const r=drag.rects[at];
        lx=r.left-2; top=r.top-2; bottom=r.bottom+2;
      } else {
        const last=drag.rects[drag.rects.length-1];
        if(last){ lx=last.right+1; top=last.top-2; bottom=last.bottom+2; }
      }
      drag.line.style.left=lx+'px'; drag.line.style.top=top+'px'; drag.line.style.height=Math.max(8,bottom-top)+'px';
    }
    function onUp(ev){
      if(!drag) return;
      const d=drag; drag=null; cleanup(d.line);
      if(!d.moved) return;
      setTimeout(()=>{ window.__suppressFrameClick=false; },30);
      if(ev&&ev.type==='pointercancel') return;
      const n=frames.length;
      const sel=d.sel.slice().sort((a,b)=>a-b);
      const selSet=new Set(sel);
      const atOld=Math.max(0,Math.min(n,(d.at==null?d.from:d.at)));
      const rest=[];
      for(let i=0;i<n;i++) if(!selSet.has(i)) rest.push(i);
      let restPos=0;
      for(let i=0;i<rest.length;i++){ if(rest[i]<atOld) restPos++; }
      const newOrder=rest.slice(0,restPos).concat(sel,rest.slice(restPos));
      let same=true;
      for(let i=0;i<n;i++){ if(newOrder[i]!==i){ same=false; break; } }
      if(same) return;
      if(window.__procBlock&&window.__procBlock()) return;
      if(typeof pre==='function' && pre()) return;
      const _wfB=window.__wsBefore&&window.__wsBefore();
      const ok=(typeof window.__timelineFramesReorder==='function') ? window.__timelineFramesReorder(newOrder) : true;
      if(!ok){ flash('Reorder not available'); return; }
      const moved=newOrder.map(idx=>frames[idx]);
      frames.splice(0,frames.length,...moved);
      const newSel=[];
      newOrder.forEach((oldIdx,newPos)=>{ if(selSet.has(oldIdx)) newSel.push(newPos); });
      if(typeof window.__frameSelSetList==='function' && newSel.length) window.__frameSelSetList(newSel);
      const ncur=newOrder.indexOf(cur.f);
      if(ncur>=0) cur.f=ncur;
      hist=[]; redo=[];
      if(typeof markAllThumbs==='function') markAllThumbs();
      sync();
      if(window.__wsCommit) window.__wsCommit(_wfB,'Reorder '+sel.length+' frame(s)');
      syncRangeFieldsFromSel();
      flash('Moved '+sel.length+' frame(s)');
    }
    t.addEventListener('pointerdown',function(ev){
      if(ev.button!=null && ev.button!==0) return;
      if(ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      if(ev.target && ev.target.closest && ev.target.closest('input,button,select,textarea')) return;
      const fr=(ev.target&&ev.target.closest)?ev.target.closest('.fr'):null;
      if(!fr) return;
      if(window.__procBlock&&window.__procBlock()) return;
      const from=Array.prototype.indexOf.call(t.children,fr);
      if(from<0 || from>=frames.length) return;
      let sel=[from];
      const curSel=(typeof window.__frameSelIndices==='function')?window.__frameSelIndices():[];
      if(curSel.length>1 && curSel.indexOf(from)>=0) sel=curSel;
      drag={ sx:ev.clientX, sy:ev.clientY, from:from, sel:sel, moved:false, at:null, line:null, rects:null, tlRect:null };
      window.addEventListener('pointermove',onMove,true);
      window.addEventListener('pointerup',onUp,true);
      window.addEventListener('pointercancel',onUp,true);
    });
  }
  function setupFrameDragSelect(){
    const t=document.getElementById('tl');
    if(!t || t.dataset.dragselBound==='1') return;
    t.dataset.dragselBound='1';
    let drag=null;
    const cleanup=(boxEl)=>{
      window.removeEventListener('pointermove',onMove,true);
      window.removeEventListener('pointerup',onUp,true);
      window.removeEventListener('pointercancel',onUp,true);
      if(boxEl&&boxEl.parentNode) boxEl.parentNode.removeChild(boxEl);
    };
    function finish(ev, cancelled){
      if(!drag) return;
      const d=drag; drag=null; cleanup(d.box);
      if(cancelled){ return; }
      if(d.moved){
        window.__suppressFrameClick=true;
        setTimeout(()=>{ window.__suppressFrameClick=false; },30);
        syncRangeFieldsFromSel();
        if(typeof sync==='function') sync();
      } else if(!d.additive){
        if($('rf')) $('rf').value=''; if($('rt')) $('rt').value='';
        if(typeof window.__frameSelClear==='function') window.__frameSelClear();
        refreshFrameRangeSel({skipSet:true});
      }
    }
    function onMove(ev){
      if(!drag) return;
      const dx=ev.clientX-drag.sx, dy=ev.clientY-drag.sy;
      if(!drag.moved && Math.abs(dx)+Math.abs(dy)<5) return;
      drag.moved=true;
      try{ ev.preventDefault(); }catch(_){}
      if(!drag.box){
        const b=document.createElement('div'); b.className='frameBoxSel';
        b.style.cssText='position:fixed;z-index:99999;pointer-events:none;border:1px dashed #a78bfa;background:rgba(167,139,250,.16);border-radius:2px';
        document.body.appendChild(b); drag.box=b;
      }
      const x0=Math.min(drag.sx,ev.clientX), y0=Math.min(drag.sy,ev.clientY);
      const x1=Math.max(drag.sx,ev.clientX), y1=Math.max(drag.sy,ev.clientY);
      drag.box.style.left=x0+'px'; drag.box.style.top=y0+'px';
      drag.box.style.width=(x1-x0)+'px'; drag.box.style.height=(y1-y0)+'px';
      const tl=document.getElementById('tl'); if(!tl) return;
      const hits=[];
      for(let i=0;i<tl.children.length;i++){
        const d=tl.children[i]; const r=d.getBoundingClientRect();
        if(r.width<=0||r.height<=0) continue;
        if(r.right>=x0 && r.left<=x1 && r.bottom>=y0 && r.top<=y1) hits.push(i);
      }
      let out=hits;
      if(drag.additive) out=[...new Set([...drag.initial,...hits])].sort((a,b)=>a-b);
      if(typeof window.__frameSelSetList==='function') window.__frameSelSetList(out);
    }
    function onUp(ev){ finish(ev, ev&&ev.type==='pointercancel'); }
    t.addEventListener('pointerdown',function(ev){
      if(ev.button!=null && ev.button!==0) return;
      if(ev.target && ev.target.closest && ev.target.closest('input,button,select,textarea')) return;
      const fr=(ev.target&&ev.target.closest)?ev.target.closest('.fr'):null;
      if(fr && !ev.altKey) return; // plain frame drag reserved for click/reorder
      if(!fr && ev.target!==t) return;
      const additive=!!(ev.ctrlKey||ev.metaKey);
      drag={ sx:ev.clientX, sy:ev.clientY, additive:additive, initial:additive?((typeof window.__frameSelIndices==='function')?window.__frameSelIndices():[]):[], moved:false, box:null };
      window.addEventListener('pointermove',onMove,true);
      window.addEventListener('pointerup',onUp,true);
      window.addEventListener('pointercancel',onUp,true);
      if(fr && ev.altKey) try{ ev.preventDefault(); }catch(_){}
    });
  }
  function setupRangeControls(){
    const bindRange=(id,fn)=>{
      const el=document.getElementById(id);
      if(el && el.dataset.bound!=='1'){ el.dataset.bound='1'; el.addEventListener('click',fn); }
    };
    bindRange('insRange',insertFrameRangeAction);
    bindRange('remRange',removeFrameRangeAction);
    bindRange('cpRange',copyFrameRangeAction);
    bindRange('pstRange',pasteFrameRangeAction);
    bindRange('labRange',tagFrameRangeAction);
    bindRange('setInRange',()=>{ const rf=document.getElementById('rf'); if(rf) rf.value=String((cur?.f||0)+1); refreshFrameRangeSel(); if(typeof drawWave==='function') drawWave(); if(typeof flash==='function') flash('In point set to current frame'); });
    bindRange('setOutRange',()=>{ const rt=document.getElementById('rt'); if(rt) rt.value=String((cur?.f||0)+1); refreshFrameRangeSel(); if(typeof drawWave==='function') drawWave(); if(typeof flash==='function') flash('Out point set to current frame'); });
    bindRange('clrRange',()=>{ const rf=document.getElementById('rf'); const rt=document.getElementById('rt'); if(rf) rf.value=''; if(rt) rt.value=''; refreshFrameRangeSel(); if(typeof drawWave==='function') drawWave(); if(typeof flash==='function') flash('Frame range cleared'); });
    bindRange('loopRangeBtn',()=>{
      const has=(typeof window.__waveRangeHas==='function')?window.__waveRangeHas():((document.getElementById('rf')&&document.getElementById('rf').value)||(document.getElementById('rt')&&document.getElementById('rt').value));
      if(!window.__loopRegionMode){
        if(!has){ if(typeof flash==='function') flash('Set From/To range first (drag waveform or use Set In/Out)'); return; }
        if(typeof window.__setLoopRegionMode==='function') window.__setLoopRegionMode(true,true);
        if(typeof drawWave==='function') drawWave();
        const rng=(typeof window.__waveRangeInfo==='function')?window.__waveRangeInfo():null;
        if(typeof flash==='function') flash(rng?('Loop-region mode ON: frames '+(rng.a+1)+'-'+(rng.b+1)+' (Play loops range)'):'Loop-region mode ON');
      } else {
        if(typeof window.__setLoopRegionMode==='function') window.__setLoopRegionMode(false,true);
        if(typeof drawWave==='function') drawWave();
        if(typeof flash==='function') flash('Loop-region mode OFF');
      }
      if(typeof save==='function') save();
    });
    bindRange('playLoopRegion',()=>{
      const has=(typeof window.__waveRangeHas==='function')?window.__waveRangeHas():((document.getElementById('rf')&&document.getElementById('rf').value)||(document.getElementById('rt')&&document.getElementById('rt').value));
      if(!has){ if(typeof flash==='function') flash('Set From/To range first (drag waveform or use Set In/Out)'); return; }
      if(typeof window.__setLoopRegionMode==='function') window.__setLoopRegionMode(true,true);
      const rng=(typeof window.__waveRangeInfo==='function')?window.__waveRangeInfo():null;
      const a=rng?rng.a:0;
      if(typeof playing!=='undefined' && playing && typeof stop==='function') stop();
      if(typeof cur!=='undefined') cur.f=a;
      if(typeof sync==='function') sync();
      const pl=document.getElementById('pl');
      if(pl) pl.click();
      if(typeof drawWave==='function') drawWave();
      if(typeof flash==='function') flash(rng?('Playing loop region frames '+(rng.a+1)+'-'+(rng.b+1)):'Playing loop region');
    });
    bindRange('transportModeBtn',()=>{ if(window.__toggleTransportMode) window.__toggleTransportMode(); });
    bindRange('auditionRange',async ()=>{
      if(typeof playing!=='undefined' && playing && typeof stop==='function') stop();
      const rng=(typeof window.__waveRangeInfo==='function')?window.__waveRangeInfo():null;
      if(!rng){ if(typeof flash==='function') flash('Set From/To range first (drag waveform or use Set In/Out)'); return; }
      const st=window.__auditionState||{};
      if(st.active && st.mode==='range'){
        if(window.__stopAudition) window.__stopAudition();
        if(typeof flash==='function') flash('Range audition stopped');
        return;
      }
      try{ if(window.__auditionState && window.__auditionState.active && window.__stopAudition) window.__stopAudition(true); }catch(_){ }
      const loop=!!(document.getElementById('auditionLoop') && document.getElementById('auditionLoop').checked);
      const ok=(window.__startAudition)?await window.__startAudition({mode:'range',loop,source:'range'}):false;
      if(ok && typeof flash==='function') flash('Auditioning range f'+(rng.a+1)+'-f'+(rng.b+1)+(loop?' (loop)':'')+' audio only');
    });
    const _al=document.getElementById('auditionLoop');
    if(_al && _al.dataset.bound!=='1'){ _al.dataset.bound='1'; _al.addEventListener('change',()=>{ const st=window.__auditionState; if(st&&st.active&&st.mode==='range'){ st.loop=!!_al.checked; if(typeof drawWave==='function') drawWave(); } }); }
    try{ if(window.__syncTransportUI) window.__syncTransportUI(); }catch(_){ }
    ['rf','rt'].forEach(id=>{
      const el=document.getElementById(id);
      if(el && el.dataset.rbound!=='1'){
        el.dataset.rbound='1';
        el.addEventListener('input',refreshFrameRangeSel);
        el.addEventListener('change',refreshFrameRangeSel);
      }
    });
    const emf=document.getElementById('editMultiFrames');
    if(emf && emf.dataset.bound!=='1'){
      emf.dataset.bound='1';
      emf.checked=!!window.__editMultiFramesOn;
      emf.addEventListener('change',()=>{
        window.__editMultiFramesOn=!!emf.checked;
        if(window.__editMultiFramesOn){
          const tg=(typeof window.__editMultiFrameTargets==='function')?window.__editMultiFrameTargets():[];
          if(!tg.length) flash('Multi-frame edit on: select other frames (Ctrl-click, Shift-click, or drag-box) to edit them together');
          else flash('Multi-frame edit on: '+tg.length+' target frame(s) shown; canvas edits copy to them');
        } else flash('Multi-frame edit off');
        if(typeof render==='function') render();
      });
    }
    const ema=document.getElementById('editMultiApply');
    if(ema && ema.dataset.bound!=='1'){
      ema.dataset.bound='1';
      ema.addEventListener('click',()=>{
        if(window.__procBlock&&window.__procBlock()) return;
        const tg=(typeof window.__editMultiFrameTargets==='function')?window.__editMultiFrameTargets():[];
        if(!tg.length){ flash('Select other frames first (Ctrl-click, Shift-click, or drag-box)'); return; }
        const n=(typeof window.__editMultiFramesApply==='function')?window.__editMultiFramesApply(true):0;
        flash(n?('Applied active layer frame to '+n+' selected frame(s)'):'Nothing applied');
      });
    }
  }
  function setupImportSeq(){
    const btn=document.getElementById('imseq'); const inp=document.getElementById('imseqf');
    if(btn && btn.dataset.bound!=='1'){ btn.dataset.bound='1'; btn.addEventListener('click',()=>{ if(inp) inp.click(); }); }
    if(inp && inp.dataset.bound!=='1'){ inp.dataset.bound='1'; inp.addEventListener('change', async (e)=>{
      const files=[...((e.target&&e.target.files)||[])]; e.target.value=''; if(!files.length) return;
      if(window.__procBlock&&window.__procBlock()) return;
      if(typeof pre==='function' && pre()) return;
      if(typeof busy!=='undefined' && busy) return;
      files.sort((a,b)=>a.name.localeCompare(b.name, undefined, {numeric:true,sensitivity:'base'}));
      busy=true; if($('info')) $('info').textContent='Importing image sequence...';
      try{
        const made=[]; let skipped=0;
        for(const file of files){
          const url=URL.createObjectURL(file);
          const im=await new Promise(res=>{ const img=new Image(); img.onload=()=>res(img); img.onerror=()=>res(null); img.src=url; });
          URL.revokeObjectURL(url);
          if(!im){ skipped++; continue; }
          const fr=(typeof newFrame==='function')?newFrame():{h:1,c:LM.map(()=>mk())};
          const li=Math.max(0,Math.min(cur.l, (LM?LM.length-1:0)));
          const c=fr.c && fr.c[li]; const g=c&&c.getContext?c.getContext('2d'):null;
          if(g){ const sc=Math.min(W/im.width, H/im.height); const dw=im.width*sc, dh=im.height*sc; g.clearRect(0,0,W,H); g.drawImage(im,(W-dw)/2,(H-dh)/2,dw,dh); }
          made.push(fr);
        }
        if(made.length){
          frames.splice(cur.f+1,0,...made);
          if(typeof markAllThumbs==='function') markAllThumbs();
          sync(); save(); flash('Imported image sequence: '+made.length+' frame(s)'+(skipped?' - skipped '+skipped+' unreadable file(s)':''));
        } else {
          flash(skipped?('No images imported - '+skipped+' unreadable file(s)'):'No images imported');
        }
      } finally { busy=false; if($('info')) $('info').textContent=''; }
    }); }
  }
  function init(){ const mb=document.getElementById('manualBtn'); if(mb && mb.dataset.bound!=='1'){ mb.dataset.bound='1'; mb.addEventListener('click',()=>{ try{ openManual(); }catch(e){ console.error(e); alert('Could not open manual: '+(e&&e.message?e.message:e)); } }); } setupLayerOpacity(); setupFrameMeta(); setupGrid(); const rr=document.getElementById('revRange'); if(rr && rr.dataset.bound!=='1'){ rr.dataset.bound='1'; rr.addEventListener('click',reverseRange); } const dr=document.getElementById('dupRange'); if(dr && dr.dataset.bound!=='1'){ dr.dataset.bound='1'; dr.addEventListener('click',duplicateRange); } setupRangeControls(); setupFrameDragSelect(); setupFrameDragReorder(); setupImportSeq(); setupPanelToggle(); setupMobilePanel(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
})();