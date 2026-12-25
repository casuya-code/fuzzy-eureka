$('hitF').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}
  if(pre())return; const f=clone(frames[cur.f]); const arr=[f,f,f]; frames.splice(cur.f+1,0,...arr); if(window.__timelineFramesInsert)window.__timelineFramesInsert(cur.f+1,3,cur.f); hist=[]; go(cur.f+1); flash('Hit-freeze: 3 hold frames added');
};
// Pre-load built-in UI stamps into props for quick use
(async()=>{for(const s of UI_STAMPS){try{const img=await imgN('data:image/svg+xml;utf8,'+encodeURIComponent(s.svg)); if(!PROPS.find(p=>p.n===s.n&&p.builtin)) PROPS.push({n:s.n,c:img,builtin:1});}catch(e){}} if(PSEL<0&&PROPS.length)PSEL=0; propUI();})();

/* frames */
const go=(i)=>{if(i<0||i>=frames.length)return;cur.f=i;sync()};
$('plh').onclick=async()=>{if(busy)return;if(playing)stop();await ensureAudioReady(SC[si]);if((SC[si].fx||[]).some(c=>c.d)||(SC[si]._sceneScript&&SC[si]._sceneScript.audioCues&&SC[si]._sceneScript.audioCues.length))try{await acx()}catch(e){}if(playing||busy)return;playing=true;$('pl').textContent='Stop';$('pl').classList.remove('on');const r=_playRange();if(cur.f<r.a||cur.f>r.b)cur.f=r.a;_playStartSec=_timeOfFrame(cur.f);_playStartPerf=performance.now();_playLastFrame=-1;window.__viralPrevT=null;playAud(_absTimeOfFrame(cur.f));playFx(_absTimeOfFrame(cur.f),frames,+$('fps').value||12,SC[si].fx||FX);_playRaf=requestAnimationFrame(tick)};
$('onT').onchange=e=>{ $('on').value = e.target.checked ? Math.max(1,+$('on').value||1) : 0; render(); };
$('scrub').oninput=e=>{ if(playing)stop(); const i=Math.min(frames.length-1, Math.max(0, (+e.target.value||1)-1)); cur.f=i; sync(); };
$('fa').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}frames.splice(cur.f+1,0,newFrame());if(window.__timelineFramesInsert)window.__timelineFramesInsert(cur.f+1,1);hist=[];go(cur.f+1)};
$('fd').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}const n=clone(frames[cur.f]);frames.splice(cur.f+1,0,n);if(window.__timelineFramesInsert)window.__timelineFramesInsert(cur.f+1,1,cur.f);hist=[];go(cur.f+1)};
$('fx').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}if(frames.length<2)return;frames.splice(cur.f,1);if(window.__timelineFramesDelete)window.__timelineFramesDelete(cur.f);hist=[];cur.f=Math.min(cur.f,frames.length-1);sync()};
$('fl').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}const i=cur.f;if(i<1)return;[frames[i-1],frames[i]]=[frames[i],frames[i-1]];if(window.__timelineFramesSwap)window.__timelineFramesSwap(i-1,i);hist=[];go(i-1)};
$('fr2').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}const i=cur.f;if(i>=frames.length-1)return;[frames[i+1],frames[i]]=[frames[i],frames[i+1]];if(window.__timelineFramesSwap)window.__timelineFramesSwap(i,i+1);hist=[];go(i+1)};
$('h1').onclick=()=>{if(window.__procBlock&&window.__procBlock())return; frames[cur.f].h=Math.min(12,frames[cur.f].h+1);buildTL()};$('h0').onclick=()=>{if(window.__procBlock&&window.__procBlock())return; frames[cur.f].h=Math.max(1,frames[cur.f].h-1);buildTL()};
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
$('lr').onclick=()=>{if(window._sceneIsProcedural&&window._sceneIsProcedural()){window.__procSceneWarn&&window.__procSceneWarn();return}const nRig=LM.filter(m=>m.type==='rig').length;const r=defRig(1);const dx=nRig===0?0:(nRig%2===1?1:-1)*Math.ceil(nRig/2)*Math.min(W,H)*0.18;for(const k in r.j)r.j[k].x+=dx;const L={n:'Rig '+(nRig+1),v:1,o:1,type:'rig',rig:r,glow:0,glowC:'#7df9ff'};if(window.__timelineLayerRemap)window.__timelineLayerRemap(cur.l+1,1);if(window.__upgradeRemap)window.__upgradeRemap(cur.l+1,1);LM.splice(cur.l+1,0,L);frames.forEach(f=>{f.c.splice(cur.l+1,0,mk());if(!f.rig)f.rig={};const nr={};for(const k in f.rig){const ki=+k;nr[ki>=cur.l+1?ki+1:ki]=f.rig[k]}f.rig=nr;f.rig[cur.l+1]=rigCopy(r)});cur.l++;hist=[];sync();setTool('move');window.dismissEmptyHint&&window.dismissEmptyHint();flash('Rig layer added ('+(nRig+1)+' total). Drag joints; use Move/Rotate/Scale for whole rig.')};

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
function stop(){playing=false;clearTimeout(timer);if(_playRaf){cancelAnimationFrame(_playRaf);_playRaf=0;}adt.forEach(clearTimeout);aud.pause();aud2.pause();aud3.pause();stopFx();window.__viralPrevT=null;$('pl').textContent='Play';$('pl').classList.add('on');sync()}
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
    if(!$('lp').checked) { cur.f=r.b; sync(); return stop(); }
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
  camDraw(cx,f,bg,camAt(s.tFloat),CAPS,s.tFloat,SC[si].flashes||FLASHES);
  if(directorCoach)directorCoach.renderGuideOverlay(cx);
  document.querySelectorAll('.fr').forEach((d,i)=>d.classList.toggle('cur',i==cur.f));
  if(window.__timelineOnPlaybackTick)window.__timelineOnPlaybackTick();
  _playRaf=requestAnimationFrame(tick);
}
$('pl').onclick=async()=>{if(busy)return;if(playing)return stop();await ensureAudioReady(SC[si]);if((SC[si].fx||[]).some(c=>c.d)||(SC[si]._sceneScript&&SC[si]._sceneScript.audioCues&&SC[si]._sceneScript.audioCues.length))try{await acx()}catch(e){}if(playing||busy)return;playing=true;$('pl').textContent='Stop';$('pl').classList.remove('on');const r=_playRange();if(cur.f<r.a||cur.f>r.b)cur.f=r.a;_playStartSec=_timeOfFrame(cur.f);_playStartPerf=performance.now();_playLastFrame=-1;window.__viralPrevT=null;playAud(_absTimeOfFrame(cur.f));playFx(_absTimeOfFrame(cur.f),frames,+$('fps').value||12,SC[si].fx||FX);_playRaf=requestAnimationFrame(tick)};
/* export */
const modal=$('modal'),mb=$('mb');modal.onclick=e=>{if(e.target==modal){modal.style.display='none';mb.innerHTML=''}};
function show(el,note,file){mb.innerHTML='';const p=document.createElement('div');p.textContent=note;mb.append(el,p);
if(file){const bt=document.createElement('button');bt.textContent='Save file';bt.onclick=async()=>{const dl=await useDL();if(!dl){p.textContent='Saving files is not available in this view. Right-click or long-press to save.';return}try{await dl.save({filename:file.n.includes('.')?file.n:file.n+(file.b.type.includes('mp4')?'.mp4':'.webm'),data:file.b});p.textContent='Saved.'}catch(e){p.textContent=e&&e.code=='declined'?'Save cancelled.':'Could not save: '+((e&&e.message)||'error')}};mb.append(bt)}
modal.style.display='flex'}


const USER_MANUAL_VERSION='2026-12-25.98';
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
    ['5) Export / save','Save project (.flipbook.json) often. Export with "Frame PNG", "Spritesheet", "PNG Seq", "Export clip", or "Export film". Use Alpha for transparent PNG exports.'],
    ['Studio bridge status','The header shows a small bridge status indicator. It updates when the studio receives a PING/packet from an allowed helper origin and when it sends ACK/NACK; hover it for the last detail. Native project JSON can be imported with the Import scene button or via a valid bridge packet.']
  ]},
  {t:'Timeline workflow (keys, spans, playback, export)',items:[
    ['Three ways to animate','1) Frame by frame: New/Duplicate frame + Onion skin. 2) Timeline interpolation: set transform keys on a raster layer, then add a Motion/Classic/Shape span between them. 3) Rig pose keys: key the rig at two frames and interpolate the poses.'],
    ['Set a motion span in three steps','Select the raster layer; at the first frame press Set key; at the last frame change Move/Rotate/Scale and press Set key again; then set From/To, Type = Motion, pick Ease and press Add span. Scrub or play between the keys to see the interpolated motion.'],
    ['Hold vs auto interpolation','Auto spans interpolates between adjacent keys. Hold only keeps each key static until the next key. An explicit span interpolates only inside its From/To range and holds outside it, so a long hold frame no longer freezes your tween.'],
    ['Camera keys','Set a camera key at the start and end of a shot, choose Camera easing, then scrub. Camera is sampled at fractional frames during playback and export, so pans and zooms stay smooth. Use ◀ Cam / Cam ▶ to jump between camera keyframes; the camera status line shows key count and whether the current frame has a camera key. In normal edit view (not playing/export), camera keys also show as a subtle path/dot preview on stage and the current camera box remains visible. With Move tool (non-rig layer), drag a camera key dot to reposition that key on stage (undoable).'],
    ['Continuous playback','Play uses a real-time clock: thumbnails still show the current hold frame, but layer motion, camera, and effects are sampled between frames. Hold + / Hold - changes timing without breaking interpolation.'],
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
    ['Frame PNG','Exports the current frame as a PNG image. If Alpha is checked, background is transparent.'],
    ['Spritesheet','Exports the selected frame range (From/To) into one PNG spritesheet grid. If Alpha is checked, background is transparent.'],
    ['PNG Seq','Exports the selected frame range (From/To) as individual PNG files inside a ZIP. If Alpha is checked, frames are transparent.'],
    ['Export HTML (playback runtime)','Exports a standalone HTML playback file for the selected range (flattened rendered frames with simple play/pause/scrub). Not a full interactive/actions runtime.'],
    ['Alpha checkbox','Affects Frame PNG, Spritesheet, and PNG Seq only. ON = transparent background (no paper fill). OFF = normal paper/background color.'],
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
    ['Open project','Loads a .flipbook.json project file from your device. It also accepts external scene-script JSON and rig-spec JSON files (static or animated); those open as read-only procedural previews with their own dock below the timeline (see "Scene scripts, rig specs and procedural scenes").'],
    ['New','Starts a new blank project at current size. Double-click confirm because it clears current project.'],
    ['Theme','Toggles light/dark theme.'],
    ['Panel','Shows/hides the right side panel. Useful on phone/tablet.'],
    ['Manual','Opens this master manual (you are here).'],
    ['AI','Opens/closes AI Assistant panel.']
  ]},
  {t:'Left tools panel (drawing and transform tools)',items:[
    ['Brush (B)','Freehand drawing on the active raster layer. Uses current Color, Size, and Smoothing. A brush-size cursor preview is shown for Brush/Eraser/Spray/Line/Rect/Circle/Curve.'],
    ['Eraser (E)','Erases pixels on raster layers. Eraser mode is controlled in side panel (Normal / Fills only rough / Lines only rough).'],
    ['Fill (G)','Flood-fills a clicked area with current Color. Fill tol (0-255) controls how similar neighboring colors must be to fill (higher = more tolerant). Gap close (0-12 px) expands the fill into small gaps/edges to keep linework closed (default 2): for raster layers it dilates barrier pixels, and for vector layers it bridges small gaps between stroke endpoints. On a layer with vector shapes, clicking inside an existing closed vector shape fills that editable vector shape (solid/gradient can be set in "Vector shapes & SVG"). Clicking elsewhere inside an area enclosed by vector strokes creates a new editable filled vector contour shape (see Vector contour fill). If no closed vector region is found (the area is open to the canvas edge), the click falls back to raster flood-fill.'],
    ['Line (L)','Click-drag to draw a straight line.'],
    ['Box (R)','Click-drag to draw a rectangle outline.'],
    ['Ellipse (O)','Click-drag to draw an ellipse outline.'],
    ['Text (X)','Places editable text objects (not burned pixels). Set text/font/size/outline/align/line-height/opacity/fill/stroke in side panel, click canvas to place. Click an existing text object with Text tool to select it; drag a selected text object to move it, or use arrow keys (Shift = 10px) to nudge it; edit fields then press Apply text (or Enter in the Text field). Delete/Duplicate/Front/Back manage the selected object. Rasterize text bakes the selected text object into the active raster layer (removes the editable object). Text to vectors traces the text bitmap into editable vector outline shapes (bitmap contour trace). Glyph outlines converts text to true font glyph outline vector shapes using a loaded font file (.ttf/.otf/.woff) via OpenType.js (load a font file first; button shows loaded font name; inner-hole contours use a simple background-fill heuristic; outline/stroke settings are carried over). Text SVG exports the selected text as an SVG vector text element. Text center X/Y aligns the selected text object to the canvas center. With Text tool active, Delete key removes the selected text object. Text objects save/load with the project and render in preview/export.'],
    ['Move (M)','Moves/transforms active layer content for the current frame (raster transform). After separating an object to its own layer (Lasso cut or put it on another layer), select that layer and use Move to reposition only that object. Use Reset transform to undo transform.'],
    ['Rotate (T)','Drag on the canvas to rotate the active layer around the pivot (clockwise or anticlockwise). For exact rotation, use the Rotate°, CW and CCW controls in the top tool-options bar. X-Spin° / Y-Spin° there do a full 360-degree plane spin (2D projection). Works on raster and rig layers. Reset transform removes it.'],
    ['Scale (S)','Scales active layer content around pivot. Pivot uses Pivot X/Y controls in the side panel.'],
    ['Tool options bar (top, under the header)','Colour, Brush size, Smooth, Pressure/Taper/Preset, Beam length, colour swatches (+Color saves current color, Clear removes saved swatches), plus Rotate° with CW / CCW buttons and X-Spin° / Y-Spin° with Apply spin. These apply to the active layer on the current frame (raster or rig).'],
    ['Lasso (A)','Draw a freeform selection around an object. When you release, the selected pixels are CUT from the active layer and moved onto a new layer (then tool switches to Move). Use this to separate one object so you can animate it independently. Also used for Shape Tween source selection (Set Shape A).'],
    ['Stamp (P)','Stamps selected prop/UI stamp onto active layer. Click to place, or drag to place while moving. Uses prop size/rotate/flip/silhouette settings.'],
    ['Beam (Y)','Draws a glowing beam line between two points. Beam length slider affects beam behavior/length setting.'],
    ['Colour','Sets current drawing/stamp silhouette color. Swatches below give quick preset colors.'],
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
    ['Layer timeline row','Controls the active layer timeline. Set key adds/updates a full transform key at the current frame; Delete key removes it. From/To, Type (Motion / Classic / Shape), Ease and Add span create an interpolation span and automatically add endpoint keys if missing. Ease includes Custom cubic (P1/P2 bezier control points). Remove span deletes explicit span(s) covering the current frame. Auto spans lets adjacent keys interpolate automatically; Hold only keeps keys static with no interpolation; Clear track removes all timeline keys and spans on the active layer. Rig layers use pose keyframes instead.'],
    ['Motion editor','Click Motion editor in the timeline row to open/close a graph panel for the active layer. Pick a Property (X, Y, Rotation in degrees, Scale X, Scale Y, Opacity 0-1). The graph plots sampled timeline values with key diamonds, frame ticks, a playhead, and value labels. Click a key diamond (or a frame position) to jump/select a key; Shift+click toggles key selection and drag an empty area to box-select keys (selected keys highlight green). Delete key removes selected key(s). Drag a selected key diamond up/down to edit value (selected keys move together by the same delta, one undo step; Rotation in radians, Opacity clamped 0-1). Drag horizontally to retime key(s) to another frame (group move only when target frames are free). Current segment shows bezier tangent handles (orange) you can drag to edit that segment\'s cubic-bezier easing curve (scoped: edits segment ease used by interpolation). Double-click the graph to add/update a key at the clicked frame using the value under the cursor (Y position). The Key dropdown lists keys with their values, and \u25c0 Key / Key \u25b6 jump between keys. Value shows the current frame value: edit it and press Enter or click Add key / Update key to create or update a full transform key with that property and the selected ease. Delete key removes the key at the current frame; Reset value sets the property default and applies a key. Ease (including Custom cubic P1/P2 bezier control points) edits the key at the current frame and any explicit outgoing span starting at that key; the small ease graph shows the current curve; drag P1/P2 handles to edit it visually (dragging a preset switches to Custom cubic). Copy/Paste ease copies the current easing setting. Copy key/Paste key copies the full transform keyframe at the current frame (all properties + ease) and pastes it to the current frame. Copy range keys/Paste range keys copies all keys (and overlapping spans) in the From/To range for the active layer and pastes them starting at the current frame (relative offsets, skips frames outside scene). If the frame has no key yet, the chosen ease is stored when Add key creates one. Motion editor edits use timeline undo snapshots (Ctrl/Cmd+Z). Rig layers use pose keyframes and show a graph hint instead of editable keys; nested edit mode disables scene timeline editing.'],
    ['Frame marker strip','On each frame thumbnail: colored span bar (blue Motion, purple Classic, green Shape), orange diamond for an active-layer key, red dot for a camera key, small blue square for legacy Layer Transform Keyframes, and green dot for an explicit rig pose key when a rig layer is active.'],
    ['Loop checkbox','When enabled, playback loops back to range start.'],
    ['New frame','Inserts a blank frame after current frame. Layer timeline keys/spans, camera keys and legacy layer keys at later frames shift forward so animation stays attached to its frames.'],
    ['Duplicate','Duplicates current frame (including drawing/layer content and rig data) after current frame. Timeline and camera keys at the duplicated frame are copied to the new frame; later keys shift forward.'],
    ['Delete frame','Deletes current frame (keeps at least one frame). Timeline and camera keys on the deleted frame are removed; later keys shift back.'],
    ['Copy / Paste','Copy current frame to clipboard buffer, then paste as new frame after current frame. Frame paste requires same layer count.'],
    ['Dialogue / Music / Fx track','Import audio files for dialogue, music, and persistent FX track.'],
    ['+ Effect here','Adds a sound-effect clip starting at current frame (can add multiple).'],
    ['- Effect','Removes effect clips that start at current frame.'],
    ['Fx vol / Music vol','Volume sliders for FX and music tracks (saved per scene).'],
    ['From / To','Frame range used by playback-from-range logic and exports (clip/spritesheet/PNG seq/film uses scene ranges as applicable). Leave To empty to use end.'],
    ['Move <- / Move -> (frame reorder)','Moves current frame earlier/later in timeline, swapping layer timeline keys, camera keys and legacy layer keys between the two frames.'],
    ['Reverse range','Reverses frame order inside the From/To range and remaps timeline/camera/FX/flash markers in that range.'],
    ['Duplicate range','Duplicates the From/To frame range and appends the copies to the end of the scene.'],
    ['Insert / Remove range','Insert range adds blank frames after To, matching the From/To frame count, and shifts layer timeline keys/spans, camera keys, legacy layer keys, FX clips, flashes, captions and frame range selection forward. Remove range deletes the From/To frames (keeps at least one frame), drops keys/clips on those frames and shifts later ones back; captions are trimmed/dropped if they no longer cover a frame.'],
    ['Copy / Paste range','Copy range stores the From/To frames; Paste range inserts independent copies after the current frame (requires same layer count). Normal Copy/Paste also copy-paste the selected multi-frame range when a From/To range is active. Timeline keyframes/spans, camera keys, legacy layer keys and scene FX/flash/caption markers shift to stay attached to their frames. Clear range clears the From/To selection.'],
    ['Multi-frame selection','Click a frame to select it (clears range). Shift+click another frame to select a contiguous range; the From/To fields update and selected thumbnails are outlined. Typing From/To also highlights the selected range. Use Set In/Set Out or Alt/Shift+click waveform to set range endpoints.'],
    ['Tag range','Applies the current Label and Tag color to every frame in the From/To range. If the Label field is empty, Tag range clears labels/colors on that range.'],
    ['Hold + / Hold -','Changes how long current frame is held (frame exposure). Shown as xN on thumbnail.'],
    ['Label / Comment (frame)','Sets an optional label and comment on the current frame. Labels appear on frame thumbnails (useful for shot/section names like "intro", "impact"); comments are shown in the frame tooltip. Saved in project JSON. Use "◀ Label" / "Label ▶" to jump between labeled frames.'],
    ['Frame thumbnails','Click to select frame; Shift+click another frame to select a From/To range (outlined). Shows hold count, camera-key marker, FX marker, label (when set), and the layer timeline marker strip when keys/spans are present.']
  ]},
  {t:'Right panel: layers, onion skin, reference, captions',items:[
    ['Layers list','Each row selects a layer. Circle button toggles visibility. The text field is the layer name (click it and type to rename). H/R button toggles hold/static for raster layers (R is shown for rig layers). Lock (🔓/🔒) prevents edits; Solo (S) isolates layer(s) (soloing a folder also reveals its descendants while solo mode is active); Guide (G) marks guide (hidden in export); Mask (M) marks a mask-source layer (not drawn directly, used as mask). Slider controls opacity. Layer tooltips show folder/mask relationships; Set Mask auto-marks the source as MASK.'],
    ['Add','Adds a new raster layer above current layer.'],
    ['+ Rig','Adds a rig (stickman) layer above current layer and switches to Move tool for posing.'],
    ['+ Folder','Adds a folder layer (organizational/group marker). Folder layers do not render pixels. Assign layers to a folder by dragging a layer onto a folder row (drag again to ungroup), or with the Folder select (Set/Clear) when available. Children indent in the layer stack by nesting depth, collapse with the folder\'s ?/? button (hides descendants from the list), and inherit visibility/lock from ancestor folders. Folders can be nested inside folders (cycles are blocked).'],
    ['+ Mask / mask layers (guide/mask semantics)','Adds a mask-source layer (marked M). Draw/fill the mask shape on that layer, then set a target layer\'s Live mask select to the mask layer and click Mask. Layer list badges: GUIDE (guide layer, hidden in export), MASK/MASK* (mask source, * = not assigned), and CLIP:Lx (layer clipped by mask source). Mask source layers are not drawn directly; clipped layers use the mask as alpha/shape. Use ML on a mask-source row to assign that mask to the currently active layer (adds to mask stack). You can also drag a mask-source layer onto a target layer to link it (or drag a target onto a mask source). Mask supports a basic stack (multiple mask sources). The side panel shows mask relationship status and a mask stack list (reorder/remove individual masks). Enable Show mask overlay to preview the active layer\'s mask silhouette on stage. Use Unmask to clear all masks.'],
    ['Duplicate layer','Duplicates the active layer (including frame canvases, vector shapes, rig/transform data, and timeline track) as a new layer above it.'],
    ['Delete (layer) / Delete key','Deletes the active layer or selected Rig figure (at least one layer remains).'],
    ['Up / Down','Reorders active layer.'],
    ['Merge down','Merges active raster layer into the one below it (raster workflow).'],
    ['Copy to range','Copies active layer content/settings across a frame range (useful for repeated elements).'],
    ['Show all / Hide all','Shows all layers, or hides others while keeping the active layer visible.'],
    ['Reset transform','Clears move/rotate/scale transform for active layer on current frame.'],
    ['Flip H / Flip V','Flips the active raster/hold layer horizontally or vertically on the current frame (undoable). For rig layers use Flip pose.'],
    ['Layer opacity','Adjust active layer opacity (0-100%). Applied in stage preview and export rendering.'],
    ['Layer blur / chroma','Adjust active layer blur and chromatic aberration amount (model/render already supported; now exposed in UI).'],
    ['Blend','Sets blend mode for active layer (Normal, Multiply, Screen, Add/Glow, Overlay, Darken, Lighten).'],
    ['Onion prev / Next','Set how many previous onion ghosts to show and whether Next uses the same count or a separate count (0-3).'],
    ['Onion mode','Choose All layers or Active layer only for onion-skin ghosts.'],
    ['Onion % / Tint / Keyframes only','Onion % controls ghost opacity. Tint colors previous/next ghosts. Keyframes only shows only rig/timeline-key frames (useful for pose timing).'],
    ['Grid / Snap grid / Snap center / Snap nodes / Grid px','Show a grid overlay on the stage and optionally snap pointer/tool coordinates. Snap grid snaps to the grid size. Snap center pulls to canvas center/edges when close (works with grid snap, or on its own). Snap nodes snaps to nearby vector shape node points, shape bounding-box corners/edge-midpoints/edges, text-object anchors, and transformed visible-layer bounds (basic object-to-object snap) when available. Grid px sets grid spacing.'],
    ['Guides','Shows center crosshair and safe-area guide rectangles on the stage.'],
    ['Wireframe','Toggles wireframe preview for vector shapes (outlines only, no fills) while editing.'],
    ['Paper','Sets background/paper color (also used by non-alpha exports).'],
    ['Reference image Import/Remove','Loads an image as tracing reference (not a drawing layer). Remove clears it.'],
    ['Reference Opacity','Controls visibility of reference image overlay.'],
    ['Captions Text / Length / Animation / Anim frames / Add / Remove','Adds caption text starting at current frame for N frames with None, Fade in, Fade out, Fade in + out, Slide up, or Scale pop over the chosen number of frames; removes caption at current frame.']
  ]},
  {t:'Library / symbols (foundation)',items:[
    ['Cycle from range / library symbol','Captures the selected frame range as a reusable library cycle (graphic symbol foundation) with its own transform/play state.'],
    ['Update frames','Re-captures the current From/To range into the selected library symbol (updates its frames).'],
    ['Symbol select / Name / Rename','Choose a library symbol, rename it, and see frame count/info.'],
    ['Place instance','Places the selected library symbol as a symbol-instance layer (reusable instance with transform/timing).'],
    ['Convert layer to symbol','Captures the active layer over the From/To range as a new library symbol and converts that layer into a symbol instance (keeps project reusable).'],
    ['Apply (symbol or instance)','If a symbol-instance layer is selected, Apply updates that instance (and can retarget it to the selected library symbol). Otherwise Apply updates the selected library symbol defaults. Loop mode supports Loop / Play once / Single frame.'],
    ['Symbol transform fields (X/Y/Scale/Angle/Rate/Offset/Opacity)','Apply writes these values to the selected symbol instance layer or library symbol. Zero is respected as a real value for X/Y/Offset and Opacity (0% opacity hides the symbol); Scale and Rate are clamped to a minimum of 0.05.'],
    ['Select symbol instance on stage','With Move/Rotate/Scale tool, clicking a symbol instance on canvas can select its layer (hit-tested).'],
    ['Play/Duplicate/Remove','Play/pause, duplicate, or remove the selected library symbol.'],
    ['Edit symbol / nested timeline','Use Capture nested for a keyframed nested cycle. Edit symbol opens a library symbol (or the selected symbol-instance layer\'s symbol) in an isolated edit context; the breadcrumb shows which symbol is being edited. Save symbol applies edits back to the symbol definition and regenerates symbol frames so placed symbol-instance layers (same symbol id) update live. Exit symbol edit cancels without saving. While editing, scene switching/save is blocked. Retarget instance switches the selected symbol-instance layer to the currently selected library symbol (keeps instance transform). Pick from layer selects the library symbol used by the current symbol-instance layer. Find instance cycles selection to the next layer instance that uses the selected library symbol. Remove symbol is blocked while a symbol edit is open or when instance layers still use that symbol. Placing/retargeting for instance use disables legacy overlay double-draw for that symbol. Use Set key / Frame/Length/Play/Loop for nested cycle animation. Full movie-clip/override parity is still on the roadmap.'],
    ['Symbol source data (foundation)','Captured/updated symbols now store source frames/layers metadata (for future edit-in-place) in addition to rendered frame cache. Instance layers reference symbols by ID.'],
    ['Limits (current)','Foundation step: raster-frame symbols/cycles with IDs, source metadata, instance layers, and basic edit-in-place symbol save-back exist. Not yet full Animate-style Movie Clip/Graphic/Button authoring, live multi-instance stage preview semantics, or full nested timeline parity.']
  ]},
  {t:'Right panel: camera and motion',items:[
    ['Camera Centre X/Y, Zoom %, Angle','Edits camera values for current frame/camera key behavior.'],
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
    ['Rig Stroke / Width / Head / Scale','Controls rig appearance (line color/thickness, head style, body scale).'],
    ['Pivot X / Y','Pivot point for rotate/scale transforms (also useful for non-rig transforms).'],
    ['Keyframe pose','Saves current rig pose as an explicit key at current frame.'],
    ['Clear pose key','Removes the explicit pose key at the current frame so the rig falls back to the previous keyed pose or the layer default pose.'],
    ['Reset pose','Resets the rig to a default pose and stores it as the current pose/default for the layer.'],
    ['Pose key status','The rig panel shows whether the current frame is an explicit pose key, inherited from a previous keyframe, or using the layer default.'],
    ['Int. Rig Poses','Interpolates rig poses between keyed poses.'],
    ['Flip pose / Duplicate rig','Mirrors pose or duplicates rig setup for faster animation.'],
    ['Attach prop to R/L hand / Detach / Throw Prop','Attach selected prop to a rig hand, detach it, or throw it (basic throw/arc behavior).'],
    ['Pose Presets + Save/Delete/Import','Store and reuse rig poses. "Import poses" loads a pose-library JSON (like Gemini pose presets), maps it to this app\'s rig joints, and adds buttons you can apply to a selected Rig layer. It also auto-adds any pose names referenced by beats/keyframes that are missing from the library so referenced poses are not lost. Imported poses are scaled to match the app rig size. Older imported poses auto-rescale when you click them (or re-import).'],
    ['Pose Capture (AI, MVP)','Capture Pose (AI) in the Rig panel opens a lazy-loaded on-device pose capture modal. Click Load AI only when needed (MediaPipe model downloads on first use), then use webcam or upload a video/image, preview the mapped rig pose, Apply frame, or Record sampled keyframes to the current rig/scene. Frames stay on-device (not sent to Groq/server). Prototype page: pose-lab.html. Validate on target Android/device before production use.'],
    ['VFX buttons','Impact shake, Impact flash, Debris burst, Add window, Add popup. Some effects are frame-based and preview in canvas.'],
    ['Angle / Spread','Controls debris burst direction/spread.'],
    ['Glow intensity / Glow color','Adds glow styling (especially useful on rigs/layers that support glow settings).'],
    ['Backdrop / UI Stamps','Quick background/window/grid helpers and built-in UI stamp selection.'],
    ['Starter templates','Desktop fight (AvA), Popup smash, and Dialogue scene create ready-made starter scenes (replace current project). Good for quick animation tests.'],
    ['Action polish: Smear / Motion trail / Hit-freeze','Smear blends toward next frame; Trail adds fading ghost frames; Hit-freeze inserts hold frames for impact timing.'],
    ['Pose step 12/24 + Track mode','Toggles a pose-step workflow: switches to 24 FPS render and turns global on-twos off so rig pose keys can be placed on 12 FPS (twos), marks even timeline frames, and shows the current mode in the Track readout. Toggling off restores the previous FPS and global on-twos setting and clears the marks.']
  ]},
  {t:'Right panel: eraser/text/shape FX, props, audio, lip-sync',items:[
    ['Eraser mode','Normal / Fills only (rough) / Lines only (rough). Note: this is a rough mode selector; true vector fill/line erase is limited.'],
    ['Text input + Font + Size + Outline + Text tool','Set content/style, choose Text tool, click canvas to place text. Outline adds a black stroke for readability.'],
    ['Layer FX (Blur / Chroma / Sat / Hue / Bright / Contrast / Invert)','Per-layer visual effects for active layer: blur, chromatic offset, saturation (0-200%), hue rotate (-180 to 180), brightness (0-200%), contrast (0-200%), and Invert toggle. Reset FX restores defaults; Copy/Paste FX transfers FX/depth settings between layers; FX preset applies quick looks (Grayscale/Sepia/Warm/Cool/Faded/High contrast). Saved/loaded with the project.'],
    ['Layer Depth (camera parallax)','Per-layer Depth (0-200%, default 100%) controls simple camera parallax during camera playback/export/preview: lower than 100% moves less (farther background), higher moves more (closer foreground). Editor view stays un-cammed; depth is saved/loaded with the project.'],
    ['Shape tween (basic/raster)','Workflow: draw a shape -> select with Lasso -> Set Shape A -> modify/draw target shape on same layer -> Shape Tween (generate frames). Bakes raster frames (simple point morph). Best for simple shapes.'],
    ['Shape tween range (vector, v2 scoped)','Vector panel: set From/To range on frames with compatible vector shapes (same shape count + same point count/topology). Use Shape tween range to morph across the range; Check compat explains mismatches. Optional shape hints pair start/end nodes for better correspondence. Easing is basic (linear/ease in/out/in-out). Timeline gets a shape-span marker (baked vector morph).'], 
    ['Props Import/Remove/Stamp tool','Import images as props (PNG/JPG/SVG), select in grid, stamp onto canvas. Remove deletes selected prop.'],
    ['Prop Size / Rotate / Flip / Silhouette','Controls how the next stamp is placed. Silhouette fills prop with current color.'],
    ['Effect clips list','Shows frame-placed sound effects. Use + Effect here / - Effect in timeline.'],
    ['Lip-sync shapes (Shut/Small/Mid/Wide)','On a mouth layer/frame, capture mouth shapes; then Apply to range using dialogue audio and sensitivity. Clear shapes resets saved mouth shapes.'],
    ['Audio Waveform','Visual reference of dialogue/music/fx timing and current playhead. Click to scrub; the waveform shows current time/frame. Alt+click sets From frame, Shift+click sets To frame (range highlight updates). Drag near the From/To range edge on the waveform to move that range endpoint. Use Set In / Set Out to set range endpoints at the current frame, or Clear range. The From/To frame range is highlighted on the waveform when set. Dialogue fade in/out markers are shown as dashed lines when set. Caption ranges, flash frame ticks, and camera keyframe ticks are shown as read-only markers.'],
    ['Per-track audio mixer (Solo / Fade / Trim)','Audio Waveform panel has a mixer row for each track (D = Dialogue, M = Music, FX). Solo plays only soloed tracks (when any Solo is on, non-soloed tracks are silent; a Mute checkbox on a track still silences it). Fade in/out (seconds) ramps that track clip up from silence at its start and down at its end. Trim in/out (seconds) cuts that much audio from the start/end of the track file (delays still shift the trimmed clip in the scene). Values are saved per scene, copied with Duplicate scene, and applied in live playback and fast export. Fade/Trim apply to each track audio file; FX timeline clips follow FX Solo/Mute/volume and scene-wide Fade in/out. Waveform also shows draggable per-track trim/fade handle markers (basic).'],
    ['Mute / pan / scene fade','Mute checkboxes mute Dialogue/Music/FX. Pan sliders set stereo pan per track. Scene-wide Fade in/out (s) applies to the whole mix in playback and fast export; per-track fade/trim lives in the mixer rows above.']
  ]},
  {t:'Vector shapes and SVG export (Phase 1A)',items:[
    ['Vector shape fills','Vector paths can now carry solid, linear-gradient, or radial-gradient fills. Select a vector stroke (Vector tool, or Prev/Next stroke), choose Fill type + Color A/B + Angle in "Vector shapes & SVG", then press Apply fill. Clear fill removes the fill. Gradient stops editor: below the fill controls each stop lists offset %, color, and opacity %; edit values live, use Add stop (inserts midpoint in widest gap with interpolated color/opacity), remove a stop (×; at least 2 stops required), or Reset to 2 stops from Color A/B. Edits apply to all selected gradient shapes and are saved, undoable, rendered, and exported to SVG with stop-opacity.'],
    ['Fill tool on vector shapes','When the Fill tool (G) is used on a layer with vector shapes and the click lands inside an existing closed vector shape, it fills that vector shape (editable, saved in project JSON) instead of raster flood-fill. If no closed shape is hit, the Fill tool looks for a closed region bounded by the layer\'s vector strokes.'],
    ['Vector contour fill (paint bucket)','Click inside an area enclosed by vector strokes (e.g. a shape drawn with separate open lines) with the Fill tool. The tool rasterizes the layer\'s vector strokes at canvas resolution, bridges gaps up to the Gap close value (0-12 px), flood-fills the enclosed region from the click point, traces its contour (including any holes around enclosed strokes/islands), simplifies it, and inserts a new editable filled vector shape beneath the existing linework in the current Color. The new shape is selected, undoable, saved in the project, and exported/renderable like any other vector shape. Closed-region detection rejects regions that touch the canvas edge (those fall back to raster fill with a status message). This is a pixel-traced contour fill at canvas resolution, not an exact live-stroke solver, so very tiny shapes or curves may be simplified more than the source strokes (lower Gap close or zoom in for fine work).'],
    ['Vector transforms','Vector layers now follow the same layer transform / timeline interpolation matrix as raster layers, so Move/Rotate/Scale and motion spans affect vector strokes consistently.'],
    ['SVG frame export','"SVG frame" exports the current frame as an SVG file. Vector paths/fills/gradients remain real SVG paths; editable text objects are exported as SVG <text> elements; raster/rig layers and overlays are embedded as images. Camera transform is preserved. "Copy path" copies the selected vector shape(s) as SVG path data.'],
    ['SVG sequence export','"SVG seq" exports the selected From/To range as an SVG ZIP sequence (one SVG per frame), preserving vector paths.'],
    ['SVG import (expanded)','"Import SVG" imports supported SVG shapes (path/rect/circle/ellipse/line/polygon/polyline; basic M/L/H/V/C/S/Q/T/Z/A path commands, arcs approximated) as editable vector shapes. Basic transforms (translate/scale/rotate/matrix/skew, including parent/group transforms) and root/nested SVG viewBox + preserveAspectRatio mapping (align/meet/slice/none, basic) are applied. Local <use href="#id"> references to shape/group/symbol defs are resolved (basic; symbol/use width-height-viewBox placement; use presentation attrs can override ref style). Presentation attributes and style="..." declarations are read (fill, stroke, stroke-width, stroke-linecap, stroke-linejoin, opacity, fill/stroke-opacity), inherited from parent groups, and display:none/hidden shapes are skipped. Linear/radial gradient fills (including href inheritance, gradientUnits, gradientTransform, stop-color/stop-opacity and percentage offsets) are converted to editable vector gradient fills. SVG <text> can be converted to vector outlines on import when a glyph font is loaded (Text to outlines / Load font); if no font is loaded, import warns and asks you to load a matching font or convert text to outlines in your SVG editor. Basic clipPath is attempted for simple local clipPaths (userSpaceOnUse or objectBoundingBox, including inherited clip-path from parent groups; multiple clipPath shapes are unioned, basic) by intersecting imported vector shapes (flattened). Unsupported image/mask/pattern/filter features and complex clipPaths are skipped/warned. Not yet fully supported: automatic font matching for SVG text, external <use>, full clipPath/mask/pattern/filter rendering, or gradient strokes.'],
    ['Center / Flip shape','Use "Center shape", "Flip H", or "Flip V" to transform the selected vector path. With multiple vector paths selected they all center/flip.'],
    ['Vector multi-select basics','Shift-click vector shapes on the canvas (or click the shape buttons in the "Vector shapes & SVG" panel) to select several vector paths. Basic ops (Apply fill, Clear fill, Apply stroke, Center shape, Flip H/V, Pick from shape) then apply to all selected shapes. Without Shift, clicking a shape selects only that shape.'],
    ['Stroke style (basic)','Set Cap/Join and Taper start/end for the selected vector stroke, then press Apply stroke. Taper is a linear start/end width envelope for open paths.'],
    ['Stroke width profile / width tool (basic)','In the "Vector shapes & SVG" panel, choose a Width profile (Uniform, Start thin, End thin, Both thin, Pressure) and press Apply profile to set per-node stroke widths on all selected shapes. To tweak one node, select a node on the canvas with the Vector tool (or use the Node list), then drag the blue width handle on the selected node (or use the Width slider, 0.05–3×) to change that node\'s stroke width live; selected nodes show a width ring/label on canvas. Reverse flips the width profile; Smooth softens width transitions; Copy/Paste widths transfers profiles (resampled when node counts differ); All = node sets every node to the selected node width; Reset widths clears it. Simplify removes small jitter points from the selected path (keeps the overall shape). Widths combine with Taper and interpolate along curves. Shape tween interpolates widths when both key shapes have the profile; SVG export approximates variable widths with segmented sub-strokes (not a native SVG variable-width stroke).'],
    ['Move whole vector shape (basic)','In Vector tool, drag inside a selected shape\'s bounds (not on a node/handle) to move the whole shape. A bounding box overlay shows the selected shape. Moving a shape also moves its linear/radial gradient fill.'],
    ['Scale / rotate vector shape (basic)','Drag a corner handle on the selected vector shape bounding box to scale from the opposite corner. Drag the top rotate handle to rotate around shape center. Gradient fills transform with the shape.'],
    ['Shape tween range (basic + hints)','Interpolates vector shapes across the From/To range on the active layer (same number of shapes and same point counts/topology). Interpolates points, width, stroke/fill alpha, widths profiles, and solid colors. Shape ease picks Linear, Ease in, Ease out, or Ease in-out for the timing curve. Shape hints (v2): go to the From frame, select the start shape with the Vector tool, choose a start node and an end node in the Hint dropdowns, then Add hint to pin that pairing (e.g. node 1 → node 4 when the end shape point order is rotated/reversed); hints can be added one by one and Clear hints removes them. Unhinted nodes pair in remaining order. Hints are stored on the start shape and are ignored if point counts differ.'],
    ['Pick from shape','Copies selected vector shape fill/stroke/cap/join/taper settings into the Vector shapes & SVG controls.'],
    ['Vector path editing (basic)','In Vector tool use Prev/Next stroke to select a stroke, then edit nodes/handles. Add/Delete node, Smooth/Corner, Close path, Simplify (reduces near-straight/tiny points), Reverse path (reverses point order and swaps handles; keeps per-node width profiles aligned), Duplicate/Delete stroke, and Apply style update the selected stroke. Limited path-editing parity (no full pen/bezier workflow).'],
    ['Vector boolean ops (basic)','Shift-click two or more closed vector shapes (or select them in the shape list), then press Union, Subtract, or Intersect in the Vector shapes panel. Union merges all selected shapes; Intersect keeps only the overlapping area; Subtract removes the other selected shapes from the lowest selected shape. Curves are flattened to straight-segment editable nodes (small simplification tolerance applied), the result keeps the lowest selected shape\'s fill/stroke style, and subtract results can contain holes (drawn and SVG-exported with even-odd fill, and ignored by hit-testing and the Fill tool). The selected shapes are replaced by the result and Undo restores them. If the result is empty (disjoint Intersect or full Subtract), the selected shapes are removed.']
    ['Gradient handles (basic)','For a selected shape with linear/radial gradient fill, Vector tool shows on-canvas handles (A/B for linear, C/R for radial). Drag handles to adjust gradient position/radius. When Snap is enabled, handle drags follow the same grid/center-edge snapping as other pointer tools.'],
    ['Limits (current)','This is an Animate-class foundation slice, not full parity: no general bezier-accurate boolean geometry (boolean ops flatten curves to straight segments), exact vector contour-fill topology (contour fill traces a simplified pixel mask rather than solving live stroke geometry), pen-pressure/custom brush stroke profiles, full SVG import fidelity (patterns, clip/mask paths, <use> instances, text, filters, nested viewBox scaling), on-canvas gradient stop/opacity handles (edit stops in the Vector shapes panel list instead), or full symbol/text engine parity yet. Vector multi-select basics are implemented (Shift-click / shape list buttons), and basic per-node stroke width profiles are available in the Vector shapes panel. See docs/ANIMATE_PARITY_ROADMAP.md.']
  ]},
  {t:'AI Assistant and Director Coach (how to use)',items:[
    ['Open AI','Click AI in the top bar. The redesigned panel has a header with Clear chat and Close icons, a scrollable chat log, quick prompt chips, and a multiline composer with Paste and Send.'], 
    ['Composer controls','Type in the composer and press Enter to send, or Shift+Enter for a new line (the box grows up to 120px). Paste appends clipboard text (uses the browser Clipboard API where allowed; otherwise press Ctrl/Cmd+V). Send shows animated thinking dots while waiting.'],
    ['Message display and actions','AI answers render as formatted chat bubbles with headings, bold text, bullet/numbered lists, inline code, code blocks and links, plus a timestamp. Hover or focus a message for Copy, Forward and (on the latest AI answer) Regenerate. Copy puts the raw answer on the clipboard. Forward opens a menu: Copy text, Send to Director Coach (moves the message into the Director idea box and opens Director), and Share... when the browser supports Web Share. Regenerate re-asks the same prompt and replaces the answer in place.'],
    ['Stop generation','While an answer is generating, the Send button becomes Stop. Click Stop to cancel the request; the bubble shows "Stopped generating." and the chat stays usable.'],
    ['Chat history and project awareness','The chat is saved in this browser (localStorage) and restored when you reopen the AI panel; Clear chat erases it. Each request includes a live project snapshot (canvas size, FPS, frame count/current frame, current scene, tool, layers, procedural flag) so the AI can answer status questions. Local quick answer: ask "What\'s in my current project?" or click Project status.'],
    ['Clear chat','Click the + icon in the AI header to start a new chat (clears the log/saved history and shows the welcome message). Disabled while an answer is generating.'],
    ['What AI can do','Explains features, tells you where to click, runs a live Project review (QA), runs safe predefined actions (rig presets, camera shake/flash, FPS, playback, motion paths, etc.), applies one-sentence scene recipes, and explains procedural scene-script / rig-spec previews and their dock.'],
    ['Project review (QA)','Ask "Review my project" or click the QA review chip for an instant local report (no API needed): snapshot (canvas, FPS, frames, duration, scenes, layers, rigs), what looks good, issues to fix (short timeline, FPS extremes, missing/unkeyed rig, hidden/locked layers, missing camera keys or impact FX, playback running, read-only procedural scene) and suggested next steps. Run it again after edits.'],
    ['Scene recipes','Examples: "smash a popup", "kick the desktop window", "punch a popup", "make it more dramatic" / "add impact fx". A smash recipe adds the popup or window target, a 16-frame kick/punch rig animation, camera shake, impact flash and (on a raster layer) a debris burst; the dramatic recipe adds shake + flash + debris. Recipes are blocked in read-only procedural previews.'],
    ['What AI cannot do','It cannot generate arbitrary drawings/images from text and cannot run arbitrary code. It uses safe predefined app actions. It cannot import files for you; use Open project.'],
    ['AI key (Groq)','Online AI asks for your Groq API key per visitor/tab. Key is used for the request and cleared on API errors. If deployment has server-side GROQ_API_KEY, that may be used as fallback.'],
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
    ['Autosave','The app autosaves in browser storage (local) when possible. This is convenience, not a replacement for file saves.'],
    ['Save project (.flipbook.json)','Best for full editable backup/sharing. Includes project structure (scenes, frames, layers, rigs, camera, props, etc.) and stores imported scene-script specs as sceneScript so procedural scenes survive save/open. The download name uses the current scene name (for example My-Scene.flipbook.json).'],
    ['Open project','Loads a saved .flipbook.json project. Also accepts external scene-script JSON and rig-spec JSON (see the procedural-scenes section). You can also drag and drop a .json project/pose-library file onto the app window to open/import it.'],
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
  {t:'Troubleshooting and known limits',items:[
    ['AI says local file / CORS / 404','Open via deployed URL or run locally with `vercel dev` so `/api/chat` exists.'],
    ['Director returns invalid plan / 502','Retry with a clear scene idea (not a question). If online fails the app now loads a local quick plan from your idea keywords (labelled "Local quick plan"); check Groq key/model availability for AI-generated plans. Use AI chat for guidance.'],
    ['Video export fails','Browser codec support varies. Try another browser, shorter range, or use PNG Seq/Spritesheet.'],
    ['No sound in export/playback','Make sure audio files are imported and browser allows playback. Some exports depend on supported recorder/encoder paths.'],
    ['Saved project missing some media','Use Save project for full project JSON; also keep original imported media files when possible.'],
    ['Manual is master reference (IMPORTANT)','Whenever any UI/feature changes, update `USER_MANUAL_SECTIONS` in `js/app/08-frames-manual-boot.js` (and bump `USER_MANUAL_VERSION`) in the same change. Keep `index.html` and `Flipbook Studio.html` synced.'],
    ['Current limits','No full Animate parity yet (see docs/ANIMATE_PARITY_NEXT_PLAN.md for the ordered remaining queue). Not implemented: general bone/mesh IK rig with constraints/weights, full Movie Clip/Graphic/Button symbol system with vector-preserving definitions (current symbols capture raster frames; instances, transforms, loop/speed/start/opacity/blend and edit-in-place exist), 3D camera/full 3D transforms (basic layer Depth parallax and pan/zoom/angle camera keys exist), per-layer filter stacks (basic layer FX sliders/presets exist), full shape tween topology remapping (same-topology morph + point hints exist), node compositor, interactive runtime/actions/components (Export HTML is flattened playback only), PSD/AI/GIF/SWF/FLA import/export, audio recording/DAW continuous scrub. Shape booleans/contour fill, editable vector paths/fills/gradients, SVG import and frame/sequence export, editable text objects/text-to-vector, layer folders/masks, per-track audio mixer, and PNG/spritesheet/PNG-sequence/SVG/WebM/MP4 exports exist. Imported scene-script and rig-spec procedural scenes remain read-only previews: edit the JSON and reopen rather than editing frames in the studio.']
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
const exhtmlBtn=document.getElementById('exhtml');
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
      camDraw(tx,fr,alpha?'transparent':bg,camAt(fi),CAPS,fi,SC[si].flashes||FLASHES);
      imgs.push(tmp.toDataURL(alpha?'image/png':'image/jpeg', alpha?undefined:0.88));
      holds.push(Math.max(1, +fr.h||1));
      if(i%5===0){ $('info').textContent=`Exporting HTML playback ${i+1}/${count}...`; await new Promise(r=>setTimeout(r,0)); }
    }
    const title = (SC[si]?.n || 'Flipbook export').replace(/[<>&"]/g,'');
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} - Playback</title>
<style>body{margin:0;background:#111;color:#eee;font:14px system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center}.wrap{max-width:min(96vw,1100px);width:100%;padding:16px}canvas{width:100%;height:auto;background:#000;border-radius:8px;display:block}.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}button{padding:8px 12px}input[type=range]{flex:1}.muted{color:#aaa;font-size:12px}</style></head>
<body><div class="wrap"><canvas id="c" width="${W}" height="${H}"></canvas>
<div class="row"><button id="p">Play</button><label>Frame <input id="s" type="range" min="0" max="${Math.max(0,imgs.length-1)}" value="0"></label><span id="i" class="muted"></span></div>
<div class="muted">Standalone playback export (flattened frames). FPS ${fps}. Frames ${imgs.length}.</div></div>
<script>
const imgs=${JSON.stringify(imgs)}; const holds=${JSON.stringify(holds)}; const fps=${fps};
const c=document.getElementById('c'), x=c.getContext('2d'), p=document.getElementById('p'), s=document.getElementById('s'), info=document.getElementById('i');
let i=0, play=false, holdLeft=holds[0]||1, last=0, acc=0;
const im=imgs.map(src=>{const m=new Image(); m.src=src; return m;});
function draw(){const m=im[i]; x.clearRect(0,0,c.width,c.height); if(m&&m.complete) x.drawImage(m,0,0,c.width,c.height); s.value=String(i); info.textContent=(i+1)+'/'+imgs.length+' (hold '+(holds[i]||1)+')';}
function step(ts){ if(!play){ last=ts; requestAnimationFrame(step); return; } if(!last) last=ts; acc += (ts-last)/1000; last=ts; const dt=1/Math.max(1,fps); while(acc>=dt){ acc-=dt; holdLeft--; if(holdLeft<=0){ i=(i+1)%imgs.length; holdLeft=holds[i]||1; } } draw(); requestAnimationFrame(step); }
p.onclick=()=>{ play=!play; p.textContent=play?'Pause':'Play'; };
s.oninput=()=>{ i=Math.max(0,Math.min(imgs.length-1,+s.value||0)); holdLeft=holds[i]||1; draw(); };
Promise.all(im.map(m=>m.complete?Promise.resolve():new Promise(r=>{m.onload=m.onerror=r;}))).then(()=>{ draw(); requestAnimationFrame(step); });
<\/script></body></html>`;
    const blob=new Blob([html],{type:'text/html'});
    const im=document.createElement('div'); im.textContent='HTML playback export ready.';
    show(im,`Standalone HTML playback exported (${count} flattened frames).`,{b:blob,n:'playback-'+(si+1)+'.html'});
    $('info').textContent=`HTML playback exported (${count} frames).`;
  } finally { busy=false; exhtmlBtn.disabled=false; sync(); }
};
$('exp').onclick=()=>{const c=mk(),x=c.getContext('2d'); const alpha=$('expAlpha')&&$('expAlpha').checked; camDraw(x,frames[cur.f],alpha?'transparent':bg,camAt(cur.f),CAPS,cur.f,SC[si].flashes||FLASHES); const i=new Image();i.src=c.toDataURL('image/png');c.toBlob(b=>show(i,(alpha?'Transparent ':'')+'Frame PNG exported. Use Save file, or right-click/long-press the image.',{b,n:'frame-'+(cur.f+1)+(alpha?'-alpha':'')+'.png'}))};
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
    camDraw(tx,fr,alpha?'transparent':bg,camAt(fi),CAPS,fi,SC[si].flashes||FLASHES);
    const col=i%cols, row=Math.floor(i/cols);
    sx.drawImage(tmp,col*W,row*H);
  }
  const im=new Image(); im.src=sheet.toDataURL('image/png');
  sheet.toBlob(blob=>show(im,`Spritesheet exported (${count} frames, ${cols}x${rows}${alpha?', transparent':''}).`,{b:blob,n:'spritesheet-'+(si+1)+(alpha?'-alpha':'')+'.png'}));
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
  const smp=(window.AvaTimeline&&window.AvaTimeline.frameAtTime)?window.AvaTimeline.frameAtTime(frames,sec,fps,a,b):{index:Math.min(b,a+Math.floor(sec*fps)),tFloat:Math.min(b,a+sec*fps)};
  const fi=Math.max(a,Math.min(b,smp.index|0));
  const f=frames[fi];
  camDraw(x,f,bg,camAt(smp.tFloat),CAPS,smp.tFloat,SC[si].flashes||FLASHES);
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
/* keys */
addEventListener('keydown',e=>{const tag=(e.target.tagName||'').toLowerCase(); if((tag==='input'&&e.target.type!='range'&&e.target.type!='checkbox')||tag==='select'||tag==='textarea'||e.target.isContentEditable) return; const k=e.key.toLowerCase();
if((e.ctrlKey||e.metaKey)&&k=='z'){e.preventDefault();e.shiftKey?redoF():undo();return}
if((e.ctrlKey||e.metaKey)&&k=='y'){e.preventDefault();redoF();return}
if((e.ctrlKey||e.metaKey)&&k=='c'){$('fc').click();return}if((e.ctrlKey||e.metaKey)&&k=='v'){$('fp').click();return}
const t=TOOLS.find(t=>t[2].toLowerCase()==k);if(t&&!e.ctrlKey&&!e.metaKey){setTool(t[0]);return}
if(k==='delete'){e.preventDefault();if(tool==='text' && window.__selTextId && frames[cur.f] && Array.isArray(frames[cur.f].txt)){const i=frames[cur.f].txt.findIndex(x=>x&&x.id===window.__selTextId); if(i>=0){ frames[cur.f].txt.splice(i,1); window.__selTextId=null; render(); thumb(cur.f); save(); if(typeof flash==='function') flash('Text object deleted'); return; }} $('ld').click();return}
if(k==' '){e.preventDefault();$('pl').click()}else if((k=='arrowleft'||k=='arrowright'||k=='arrowup'||k=='arrowdown') && tool==='text' && window.__selTextId && frames[cur.f] && Array.isArray(frames[cur.f].txt)){
  const t=frames[cur.f].txt.find(x=>x&&x.id===window.__selTextId);
  if(t){ e.preventDefault(); const step=e.shiftKey?10:1; if(k=='arrowleft') t.x=(+t.x||0)-step; if(k=='arrowright') t.x=(+t.x||0)+step; if(k=='arrowup') t.y=(+t.y||0)-step; if(k=='arrowdown') t.y=(+t.y||0)+step; render(); thumb(cur.f); save(); return; }
}
else if(k=='arrowleft')go(cur.f-1);else if(k=='arrowright')go(cur.f+1);else if(k=='n')$('fa').click();else if(k=='d'&&!e.ctrlKey&&!e.metaKey){$('fd').click()}else if(k=='i'&&!e.ctrlKey&&!e.metaKey){const ot=$('onT'); if(ot){ ot.checked=!ot.checked; ot.dispatchEvent(new Event('change')); }}else if(k=='home'){e.preventDefault();go(0)}else if(k=='end'){e.preventDefault();go(frames.length-1)}else if(k=='0')$('fit').click();else if(k=='['){size=Math.max(1,size-2); const z=$('sz'),zv=$('szv'); if(z)z.value=size; if(zv)zv.textContent=size;}else if(k==']'){size=Math.min(200,size+2); const z=$('sz'),zv=$('szv'); if(z)z.value=size; if(zv)zv.textContent=size;}});
window.addEventListener('paste',async e=>{const tag=(e.target.tagName||'').toLowerCase(); if((tag==='input'&&e.target.type!='range'&&e.target.type!='checkbox')||tag==='select'||tag==='textarea'||e.target.isContentEditable) return; const items=[...(e.clipboardData&&e.clipboardData.items||[])]; const imgs=items.filter(it=>it.kind==='file'&&/^image\//.test(it.type)).map(it=>it.getAsFile()).filter(Boolean); if(!imgs.length) return; e.preventDefault(); if(typeof _importPropFiles==='function'){ const n=await _importPropFiles(imgs); if(n) $('info').textContent='Pasted image imported as prop/stamp'; }});

function fitWrap(){const st=$('stage'),cs=getComputedStyle(st),aw=Math.max(50,st.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)),ah=Math.max(50,st.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom));let w=aw,h=aw*H/W;if(h>ah){h=ah;w=ah*W/H}const wr=$('wrap');wr.style.aspectRatio=W+'/'+H;wr.style.width=Math.max(50,Math.floor(w))+'px';wr.style.height=Math.max(50,Math.floor(h))+'px'}
function setSize(w,h){if(typeof resetHitWarm==='function')resetHitWarm();W=w;H=h;cv.width=w;cv.height=h;T.width=w;T.height=h;pivot={x:w/2,y:h/2};const K=Math.min(w,h)/540;size=Math.max(1,Math.round(6*K));const _sz=$('sz'),_szv=$('szv'); if(_sz) _sz.value=size; if(_szv) _szv.textContent=size;const v=w+'x'+h,o=$('cs');if(o&&!([...o.options].some(q=>q.value==v))){const q=document.createElement('option');q.value=v;q.textContent=w+' x '+h;o.append(q)}if(o)o.value=v;const csi=$('csi'); if(csi) csi.textContent='Canvas '+w+'x'+h;fitWrap()}
new ResizeObserver(fitWrap).observe($('stage'));addEventListener('resize',fitWrap);
{const b=$('csb');b.onclick=()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Clears project. Click again';setTimeout(()=>{b.dataset.a='';b.textContent='New at size'},3500);return}b.dataset.a='';b.textContent='New at size';if(busy)return;if(playing)stop();clearTimeout(st);if(typeof _saveTok!=='undefined')_saveTok++;adt.forEach(clearTimeout);adt=[];stopFx();const[w,h]=$('cs').value.split('x').map(Number);setSize(w,h);LM=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0,sat:100,hue:0,bri:100,con:100,depth:1},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0,sat:100,hue:0,bri:100,con:100,depth:1}];frames=[newFrame()];cur={f:0,l:1};hist=[];redo=[];bg='#ffffff';$('bgc').value=bg;SC=[{n:'Scene 1',au:'',layerTimeline:{},cameraTimeline:[]}];si=0;CAM=[];REF=null;CAPS=[];MS=[null,null,null,null];FX=[];TK={};PROPS=[];PSEL=-1;propUI();FLASHES=[];window._flashes=[];sel=null;$('d1').value=0;$('d2').value=0;$('d3').value=0;$('dv').value=100;if(window.__resetAudioMixUI)window.__resetAudioMixUI();if(window.__upgradeReset)window.__upgradeReset();setAud('');setAud2('');setAud3('');fillSC();sync()}}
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
lfxReset && (lfxReset.onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m.blur=0;m.chroma=0;m.sat=100;m.hue=0;m.bri=100;m.con=100;m.inv=false; ['layBlur','layChroma','laySat','layHue','layBri','layCon'].forEach(id=>{const el=document.getElementById(id); if(!el) return; if(id==='laySat'||id==='layBri'||id==='layCon') el.value='100'; else el.value='0';}); ['layBlurV','layChromaV','layHueV'].forEach(id=>{const el=document.getElementById(id); if(el) el.textContent='0';}); ['laySatV','layBriV','layConV'].forEach(id=>{const el=document.getElementById(id); if(el) el.textContent='100%';}); const linv=document.getElementById('layInv'); if(linv) linv.checked=false; if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); if(typeof save==='function') save(); if(typeof flash==='function') flash('Layer FX reset'); });
let __copiedLayerFX=null;
lfxCopy && (lfxCopy.onclick=()=>{ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; __copiedLayerFX={blur:+m.blur||0,chroma:+m.chroma||0,sat:(m.sat==null?100:+m.sat),hue:(+m.hue||0),bri:(m.bri==null?100:+m.bri),con:(m.con==null?100:+m.con),depth:(m.depth==null?1:+m.depth),inv:!!m.inv}; if(typeof flash==='function') flash('Layer FX/depth copied'); });
lfxPaste && (lfxPaste.onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m||!__copiedLayerFX) return flash('Copy layer FX first'); Object.assign(m,__copiedLayerFX); const set=(id,val)=>{const el=document.getElementById(id); if(el) el.value=String(val);}; set('layBlur',m.blur); set('layChroma',m.chroma); set('laySat',m.sat); set('layHue',m.hue); set('layBri',m.bri); set('layCon',m.con); set('layDepth', Math.round((m.depth==null?1:m.depth)*100)); const setV=(id,val,suf='')=>{const el=document.getElementById(id); if(el) el.textContent=String(val)+suf;}; setV('layBlurV',m.blur); setV('layChromaV',m.chroma); setV('layHueV',m.hue); setV('laySatV',m.sat,'%'); setV('layBriV',m.bri,'%'); setV('layConV',m.con,'%'); setV('layDepthV', Math.round((m.depth==null?1:m.depth)*100),'%'); const linv=document.getElementById('layInv'); if(linv) linv.checked=!!m.inv; if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); if(typeof save==='function') save(); if(typeof flash==='function') flash('Layer FX/depth pasted'); });
const lfxPreset=document.getElementById('lfxPreset');
if(lfxPreset) lfxPreset.onchange=()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return;
  const p=lfxPreset.value; if(!p) return;
  const presets={normal:{blur:0,chroma:0,sat:100,hue:0,bri:100,con:100,inv:false},gray:{blur:0,chroma:0,sat:0,hue:0,bri:100,con:105,inv:false},sepia:{blur:0,chroma:0,sat:45,hue:25,bri:105,con:95,inv:false},warm:{blur:0,chroma:0,sat:120,hue:10,bri:105,con:105,inv:false},cool:{blur:0,chroma:0,sat:110,hue:-15,bri:100,con:105,inv:false},fade:{blur:0,chroma:0,sat:70,hue:0,bri:108,con:85,inv:false},pop:{blur:0,chroma:0,sat:135,hue:0,bri:102,con:125,inv:false}};
  const fx=presets[p]; if(!fx) return;
  Object.assign(m,fx);
  const set=(id,val)=>{const el=document.getElementById(id); if(el) el.value=String(val);};
  set('layBlur',m.blur); set('layChroma',m.chroma); set('laySat',m.sat); set('layHue',m.hue); set('layBri',m.bri); set('layCon',m.con);
  const setV=(id,val,suf='')=>{const el=document.getElementById(id); if(el) el.textContent=String(val)+suf;};
  setV('layBlurV',m.blur); setV('layChromaV',m.chroma); setV('layHueV',m.hue); setV('laySatV',m.sat,'%'); setV('layBriV',m.bri,'%'); setV('layConV',m.con,'%');
  const linv=document.getElementById('layInv'); if(linv) linv.checked=!!m.inv;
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
    apply(hidden);
    btn.addEventListener('click',()=>{ hidden=!hidden; apply(hidden); });
    window.addEventListener('resize',()=>{
      // keep user choice, but ensure layout sane
      if(window.innerWidth>900 && hidden===false) apply(false);
    });
  }
  function reverseRange(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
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
    if(window.__timelineEdit) window.__timelineEdit('Reverse frame range', apply); else apply();
    if(typeof markAllThumbs==='function') markAllThumbs();
    sync();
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
  const bindNum=(id, vid, key, max=20)=>{ const e=document.getElementById(id), v=document.getElementById(vid); if(!e || e.dataset.bound==='1') return; e.dataset.bound='1'; const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(m&&v) v.textContent=String(Math.round(m[key]||0)); if(m) e.value=String(Math.round(m[key]||0)); return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m[key]=Math.max(0,Math.min(max,+e.value||0)); if(v) v.textContent=String(Math.round(m[key])); if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function' && typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); }; e.addEventListener('input',apply); e.addEventListener('change',apply); };
  bindNum('layBlur','layBlurV','blur',20);
  bindNum('layChroma','layChromaV','chroma',20);
  const bindSatHue=(id,vid,key,min,max,def)=>{
    const e=document.getElementById(id), v=document.getElementById(vid); if(!e||e.dataset.bound==='1') return; e.dataset.bound='1';
    const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; const val=m?(m[key]==null?def:m[key]):def; e.value=String(val); if(v) v.textContent=String(val)+(key==='sat'?'%':''); return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m[key]=Math.max(min,Math.min(max,+e.value||0)); if(v) v.textContent=String(m[key])+(key==='sat'?'%':''); if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function' && typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); };
    e.addEventListener('input',apply); e.addEventListener('change',apply);
  };
  bindSatHue('laySat','laySatV','sat',0,200,100);
  bindSatHue('layHue','layHueV','hue',-180,180,0);
  bindSatHue('layBri','layBriV','bri',0,200,100);
  bindSatHue('layCon','layConV','con',0,200,100);
  const bindDepth=(id,vid)=>{
    const e=document.getElementById(id), v=document.getElementById(vid); if(!e||e.dataset.bound==='1') return; e.dataset.bound='1';
    const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; const val=m?(Math.round((m.depth==null?1:m.depth)*100)):100; e.value=String(val); if(v) v.textContent=val+'%'; return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m.depth=Math.max(0,Math.min(200,+e.value||100))/100; if(v) v.textContent=Math.round(m.depth*100)+'%'; if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function' && typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); };
    e.addEventListener('input',apply); e.addEventListener('change',apply);
  };
  bindDepth('layDepth','layDepthV');
  const linv=document.getElementById('layInv');
  if(linv && linv.dataset.bound!=='1'){
    linv.dataset.bound='1';
    const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; linv.checked=!!(m&&m.inv); return; } const m=(typeof LM!=='undefined'&&LM&&LM[cur.l])?LM[cur.l]:null; if(!m) return; m.inv=!!linv.checked; if(typeof render==='function') render(); if(typeof markAllThumbs==='function') markAllThumbs(); else if(typeof markThumb==='function' && typeof cur!=='undefined') markThumb(cur.f); if(typeof save==='function') save(); };
    linv.addEventListener('change',apply);
  }
}
function setupFrameMeta(){
    const fl=document.getElementById('frLabel');
    const fc=document.getElementById('frComment');
    const bind=(el,key)=>{
      if(!el||el.dataset.bound==='1') return;
      el.dataset.bound='1';
      const apply=()=>{ if(window.__procBlock&&window.__procBlock()){ const fr=frames&&frames[cur.f]; if(el) el.value=(fr&&fr[key])||''; return; } const fr=frames&&frames[cur.f]; if(!fr) return; const v=el.value.trim(); if(v) fr[key]=v; else delete fr[key]; if(typeof buildTL==='function') buildTL(); if(typeof save==='function') save(); };
      el.addEventListener('input',apply);
      el.addEventListener('change',apply);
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
    ['gridOn','snapOn','snapCenter','snapPoint','gridSize','wireframeOn','guidesOn','onMode','on','onNext','onAlpha','onTint','onKeys'].forEach(id=>{ const el=document.getElementById(id); if(!el||el.dataset.bound==='1') return; el.dataset.bound='1'; const ev=(id==='gridSize'||id==='onAlpha')?'input':'change'; el.addEventListener(ev,()=>{ window.__wireframeMode = !!(document.getElementById('wireframeOn')&&document.getElementById('wireframeOn').checked); if(typeof render==='function') render(); try{ if(['onMode','on','onNext','onAlpha','onTint','onKeys'].includes(id)){ const p=JSON.parse(localStorage.getItem('fb.onion')||'{}')||{}; const e2=document.getElementById(id); p[id]=e2?(e2.type==='checkbox'?e2.checked:e2.value):p[id]; localStorage.setItem('fb.onion', JSON.stringify(p)); } if(['gridOn','snapOn','snapCenter','snapPoint','gridSize','wireframeOn','guidesOn'].includes(id)){ const p=JSON.parse(localStorage.getItem('fb.view')||'{}')||{}; const e2=document.getElementById(id); p[id]=e2?(e2.type==='checkbox'?e2.checked:e2.value):p[id]; localStorage.setItem('fb.view', JSON.stringify(p)); } }catch(_){} }); });
    try{ const p=JSON.parse(localStorage.getItem('fb.onion')||'null'); if(p&&typeof p==='object'){ ['onMode','on','onNext','onAlpha','onTint','onKeys'].forEach(id=>{ const el=document.getElementById(id); if(!el||!(id in p)) return; if(el.type==='checkbox') el.checked=!!p[id]; else el.value=String(p[id]); }); } }catch(_){}
    try{ const p=JSON.parse(localStorage.getItem('fb.view')||'null'); if(p&&typeof p==='object'){ ['gridOn','snapOn','snapCenter','snapPoint','gridSize','wireframeOn','guidesOn'].forEach(id=>{ const el=document.getElementById(id); if(!el||!(id in p)) return; if(el.type==='checkbox') el.checked=!!p[id]; else el.value=String(p[id]); }); window.__wireframeMode = !!(document.getElementById('wireframeOn')&&document.getElementById('wireframeOn').checked); } }catch(_){}
    window.__wireframeMode = !!(document.getElementById('wireframeOn')&&document.getElementById('wireframeOn').checked);
  }
  function duplicateRange(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
    const a=LO(), b=HI();
    if(b<a) return;
    const copies=[];
    for(let i=a;i<=b;i++) copies.push(clone(frames[i]));
    const at=frames.length;
    frames.splice(at,0,...copies);
    if(window.__timelineFramesInsertRange) window.__timelineFramesInsertRange(at,copies.length);
    else if(window.__timelineFramesInsert){ for(let i=0;i<copies.length;i++) window.__timelineFramesInsert(at+i,1); }
    hist=[]; redo=[];
    if(typeof markAllThumbs==='function') markAllThumbs();
    sync(); flash('Duplicated range '+(a+1)+'-'+(b+1)+' ('+copies.length+' frames)');
  }
  let rangeClip=null;
  function refreshFrameRangeSel(){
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
    document.querySelectorAll('#tl .fr').forEach((d,i)=>{
      if(b) d.classList.toggle('sel', i>=b[0] && i<=b[1]);
      else d.classList.remove('sel');
    });
  }
  window.__refreshFrameSel=refreshFrameRangeSel;
  window.__setFrameRangeSel=function(a,b){
    const rfEl=$('rf'), rtEl=$('rt');
    if(rfEl) rfEl.value=String(a+1);
    if(rtEl) rtEl.value=String(b+1);
    refreshFrameRangeSel();
  };
  window.__clearFrameRangeSel=function(){ const rfEl=$('rf'), rtEl=$('rt'); if(rfEl) rfEl.value=''; if(rtEl) rtEl.value=''; refreshFrameRangeSel(); };
  window.__hasFrameRange=function(){ const rfEl=$('rf'), rtEl=$('rt'); return !!((rfEl&&rfEl.value)||(rtEl&&rtEl.value)); };
  window.__copyFrameRange=function(){ copyFrameRangeAction(); window.__lastClipKind='range'; };
  window.__pasteFrameRange=function(){ pasteFrameRangeAction(); };
  window.__getRangeClip=function(){ return rangeClip ? rangeClip.length : 0; };
  function insertFrameRangeAction(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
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
    if(typeof markAllThumbs==='function') markAllThumbs();
    if(at<frames.length) go(at); else sync();
    refreshFrameRangeSel();
    flash('Inserted '+count+' blank frame(s) at '+(at+1));
  }
  function removeFrameRangeAction(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
    const a=LO(), b=HI();
    if(b<a) return;
    const len=b-a+1;
    if(len>=frames.length){ flash('Cannot remove all frames'); return; }
    frames.splice(a,len);
    if(window.__timelineFramesDeleteRange) window.__timelineFramesDeleteRange(a,b);
    else if(window.__timelineFramesDelete){ for(let i=0;i<len;i++) window.__timelineFramesDelete(a); }
    hist=[]; redo=[];
    if(cur.f>b) cur.f-=len;
    else if(cur.f>=a) cur.f=Math.min(a,frames.length-1);
    if($('rf')) $('rf').value=String(Math.min(frames.length,a+1));
    if($('rt')) $('rt').value=String(Math.min(frames.length,a+1));
    window.__frameSelAnchor=Math.min(frames.length-1,a);
    if(typeof markAllThumbs==='function') markAllThumbs();
    sync();
    refreshFrameRangeSel();
    flash('Removed frames '+(a+1)+'-'+(b+1));
  }
  function copyFrameRangeAction(){
    const a=LO(), b=HI();
    if(b<a){ flash('Set a From/To range'); return; }
    rangeClip=[];
    for(let i=a;i<=b;i++) rangeClip.push(clone(frames[i]));
    window.__lastClipKind='range';
    flash('Copied range '+(a+1)+'-'+(b+1)+' ('+rangeClip.length+' frames)');
  }
  function pasteFrameRangeAction(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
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
    if(typeof markAllThumbs==='function') markAllThumbs();
    if(at<frames.length) go(at); else sync();
    refreshFrameRangeSel();
    flash('Pasted '+copies.length+' frame(s) after frame '+at);
  }
  function tagFrameRangeAction(){
    if(window.__procBlock&&window.__procBlock()) return;
    if(typeof pre==='function' && pre()) return;
    const a=LO(), b=HI();
    if(b<a) return;
    const labEl=$('frLabel'), colEl=$('frLabelColor');
    const label=labEl?labEl.value.trim():'';
    const col=colEl?colEl.value:'';
    for(let i=a;i<=b;i++){
      const fr=frames[i]; if(!fr) continue;
      if(label){ fr.label=label; if(col) fr.labelColor=col; }
      else { delete fr.label; delete fr.labelColor; }
    }
    if(typeof buildTL==='function') buildTL();
    if(typeof save==='function') save();
    flash((label?'Tagged':'Cleared tags for')+' frames '+(a+1)+'-'+(b+1));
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
    ['rf','rt'].forEach(id=>{
      const el=document.getElementById(id);
      if(el && el.dataset.rbound!=='1'){
        el.dataset.rbound='1';
        el.addEventListener('input',refreshFrameRangeSel);
        el.addEventListener('change',refreshFrameRangeSel);
      }
    });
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
        const made=[];
        for(const file of files){
          const url=URL.createObjectURL(file);
          const im=await new Promise(res=>{ const img=new Image(); img.onload=()=>res(img); img.onerror=()=>res(null); img.src=url; });
          URL.revokeObjectURL(url);
          if(!im) continue;
          const fr=(typeof newFrame==='function')?newFrame():{h:1,c:LM.map(()=>mk())};
          const li=Math.max(0,Math.min(cur.l, (LM?LM.length-1:0)));
          const c=fr.c && fr.c[li]; const g=c&&c.getContext?c.getContext('2d'):null;
          if(g){ const sc=Math.min(W/im.width, H/im.height); const dw=im.width*sc, dh=im.height*sc; g.clearRect(0,0,W,H); g.drawImage(im,(W-dw)/2,(H-dh)/2,dw,dh); }
          made.push(fr);
        }
        if(made.length){
          frames.splice(cur.f+1,0,...made);
          if(typeof markAllThumbs==='function') markAllThumbs();
          sync(); save(); flash('Imported image sequence: '+made.length+' frame(s)');
        } else {
          flash('No images imported');
        }
      } finally { busy=false; if($('info')) $('info').textContent=''; }
    }); }
  }
  function init(){ const mb=document.getElementById('manualBtn'); if(mb && mb.dataset.bound!=='1'){ mb.dataset.bound='1'; mb.addEventListener('click',()=>{ try{ openManual(); }catch(e){ console.error(e); alert('Could not open manual: '+(e&&e.message?e.message:e)); } }); } setupLayerOpacity(); setupFrameMeta(); setupGrid(); const rr=document.getElementById('revRange'); if(rr && rr.dataset.bound!=='1'){ rr.dataset.bound='1'; rr.addEventListener('click',reverseRange); } const dr=document.getElementById('dupRange'); if(dr && dr.dataset.bound!=='1'){ dr.dataset.bound='1'; dr.addEventListener('click',duplicateRange); } setupRangeControls(); setupImportSeq(); setupPanelToggle(); setupMobilePanel(); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
