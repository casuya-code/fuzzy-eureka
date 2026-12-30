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
  let importedTemplates=0;
  const tplList=(obj&&obj.poseLibrary&&Array.isArray(obj.poseLibrary.templates))?obj.poseLibrary.templates:((obj&&Array.isArray(obj.templates))?obj.templates:null);
  if(tplList&&tplList.length&&window.AvaRigTemplates&&window.AvaRigTemplates.mergeCustom){ const _mr=window.AvaRigTemplates.mergeCustom(tplList,{overwrite:false}); if(_mr) importedTemplates=+_mr.added||0; }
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
  return {added, synthesized, total:added+synthesized, refs:refs.length, templates:importedTemplates};
}
$('pimPose').onclick=()=>{ $('pifPose').click(); };
$('pifPose').onchange=async(e)=>{
  const f=e.target.files && e.target.files[0]; e.target.value=''; if(!f) return;
  if(window.__procBlock&&window.__procBlock()) return;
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
const DIRECTOR_STORE_KEY='flipbook.director.plan.v1';
let _directorFeedback=null;
const DIRECTOR_TOOL_LABELS={addStickman:'+Rig button',addWindow:'Desktop window button',addToolbarProp:'Stamp prop button',selectMove:'Move tool (M)',addImpact:'Impact FX button'};
const DIRECTOR_POSE_LABELS={neutral:'Neutral',tuckedFlip:'Tucked Flip',flyingKick:'Flying Kick',landingCrouch:'Landing Crouch',hoverGuard:'Hover Guard'};
const DIRECTOR_MOTION_LABELS={dampedBounce:'Damped bounce',parabolicArc:'Parabolic arc',anticipationSnap:'Anticipation snap',overshootSettle:'Overshoot settle',sCurveWhip:'S-curve whip',zigZagRicochet:'Zig-zag ricochet',spiralVortex:'Spiral vortex',figureEightLoop:'Figure-8 loop',jitterVibration:'Jitter vibration'};
let _directorSavedSig='';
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
function directorFrameForTime(t){
  if(!frames.length) return 0;
  let best=0,bd=Infinity;
  for(let i=0;i<frames.length;i++){const d=Math.abs(tOf(i)-t);if(d<bd){bd=d;best=i}}
  return best;
}
function jumpToDirectorTime(t){
  if(!frames.length||!Number.isFinite(+t)) return false;
  const last=tOf(frames.length-1);
  if(t>last+0.02) return false;
  go(directorFrameForTime(t));
  return true;
}
window.__directorMismatchHint=function(step,state){
  if(!step||!state) return '';
  const miss=[];
  if(step.requiredTool && state.tool!==step.requiredTool){
    const toolLabel=DIRECTOR_TOOL_LABELS[step.requiredTool]||step.requiredTool;
    const verb = step.requiredTool==='selectMove' ? 'select ' : 'click ';
    miss.push(verb+toolLabel);
  }
  if(step.requiredPose && state.pose!==step.requiredPose) miss.push('choose '+(DIRECTOR_POSE_LABELS[step.requiredPose]||step.requiredPose)+' pose');
  if(step.requiredMotion && state.motion!==step.requiredMotion) miss.push('choose '+(DIRECTOR_MOTION_LABELS[step.requiredMotion]||step.requiredMotion)+' motion');
  if(!Number.isFinite(state.time) || Math.abs(state.time-step.atTime)>0.25) miss.push('move playhead to '+(+step.atTime||0).toFixed(1)+'s'+(Number.isFinite(state.time)?' (now '+state.time.toFixed(2)+'s)':''));
  const target=step.target||{x:0,y:0};
  if(Number.isFinite(state.x) && Number.isFinite(state.y)){
    const tol=Number.isFinite(step.tolerance)?step.tolerance:36;
    if(Math.hypot(state.x-target.x,state.y-target.y)>tol) miss.push('click nearer ('+Math.round(target.x)+', '+Math.round(target.y)+')');
  }
  return miss.length?'Not yet — '+miss.join(' · '):'Not yet — try the highlighted controls.';
};
function resetDirectorSelection(){ directorTool=''; directorPose=''; directorMotion=''; }
window.__directorResetSelection=resetDirectorSelection;
function setDirectorFeedback(step,text){
  _directorFeedback = text ? {stepNo: step ? step.step : 0, text: String(text)} : null;
  if(text){ const s=$('directorStatus'); if(s) s.textContent=String(text); }
}
window.__directorSetFeedback=setDirectorFeedback;
window.__directorClearFeedback=function(){ _directorFeedback=null; };
function saveDirectorState(force){
  try{
    if(!directorCoach||!directorCoach.steps.length||!window._avaDirectorPlan) return;
    const sig=JSON.stringify([window._avaDirectorPlanTitle,!!window._avaDirectorIsSample,!!window._avaDirectorIsLocal,directorCoach.currentStepIndex,directorCoach.steps.map(s=>[s.completed?1:0,s.skipped?1:0])]);
    if(!force&&sig===_directorSavedSig) return;
    _directorSavedSig=sig;
    localStorage.setItem(DIRECTOR_STORE_KEY,JSON.stringify({
      plan:window._avaDirectorPlan,
      current:directorCoach.currentStepIndex,
      isSample:!!window._avaDirectorIsSample,
      isLocal:!!window._avaDirectorIsLocal
    }));
  }catch(e){}
}
window.__directorSaveState=function(){saveDirectorState(false)};
function renderDirectorChecklist(){
  const list=$('directorSteps');if(!list||!directorCoach)return;
  list.replaceChildren();
  directorCoach.steps.forEach((step,index)=>{
   const item=document.createElement('li');
   item.className=index===directorCoach.currentStepIndex?'active':step.skipped?'skipped':step.completed?'complete':'';
   item.tabIndex=0;
   item.title='Click to jump to this step time';
   const marker=document.createElement('span');marker.className='director-step-marker';
   marker.textContent=step.skipped?'–':step.completed?'✓':String(index+1);
   const content=document.createElement('span');content.className='director-step-content';
   const line=document.createElement('span');line.className='director-step-text';line.textContent=step.shortHint||step.instruction;
   content.appendChild(line);
   const meta=document.createElement('span');meta.className='director-step-meta';
   const chips=[(+step.atTime||0).toFixed(1)+'s'];
   if(step.requiredTool)chips.push(DIRECTOR_TOOL_LABELS[step.requiredTool]||step.requiredTool);
   if(step.requiredPose)chips.push(DIRECTOR_POSE_LABELS[step.requiredPose]||step.requiredPose);
   if(step.requiredMotion)chips.push(DIRECTOR_MOTION_LABELS[step.requiredMotion]||step.requiredMotion);
   chips.forEach(c=>{const tag=document.createElement('span');tag.textContent=c;meta.appendChild(tag);});
   content.appendChild(meta);
   item.append(marker,content);
   const jump=()=>{
     if(jumpToDirectorTime(+step.atTime||0)) setDirectorFeedback(step,`Step ${index+1} at ${(+step.atTime||0).toFixed(1)}s — red target marks the click point.`);
     else setDirectorFeedback(step,`Step ${index+1} needs ${(+step.atTime||0).toFixed(1)}s — add frames to reach it.`);
   };
   item.addEventListener('click',jump);
   item.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();jump();}});
   list.append(item);
  });
  $('directorTitle').textContent=window._avaDirectorPlanTitle||'AI Director';
  const planLabel=window._avaDirectorIsSample?'Sample plan (not generated from your idea) · ':(window._avaDirectorIsLocal?'Local quick plan (offline fallback) · ':'');
  if(directorCoach.currentStep){
    const lastFrameTime=tOf(Math.max(0,frames.length-1));
    const fb=_directorFeedback;
    if(fb && fb.stepNo===directorCoach.currentStep.step) $('directorStatus').textContent=fb.text;
    else {
      _directorFeedback=null;
      $('directorStatus').textContent=directorCoach.currentStep.atTime>lastFrameTime
        ?`${planLabel}Step ${directorCoach.currentStepIndex+1} of ${directorCoach.steps.length} · Add frames to reach ${directorCoach.currentStep.atTime}s.`
        :`${planLabel}Step ${directorCoach.currentStepIndex+1} of ${directorCoach.steps.length}`;
    }
  }else{ _directorFeedback=null; $('directorStatus').textContent=window._avaDirectorIsSample?'Sample plan complete.':(window._avaDirectorIsLocal?'Local quick plan complete.':'Plan complete — press Restart to practice again.'); }
  const steps=directorCoach.steps||[];
  const done=steps.filter(s=>s.completed||s.skipped).length;
  const pct=steps.length?Math.round(done/steps.length*100):0;
  const bar=$('directorProgressBar'); if(bar) bar.style.width=pct+'%';
  const pl=$('directorProgressLabel'); if(pl) pl.textContent=steps.length?`${done} of ${steps.length} steps · ${pct}%`:'No plan yet';
  const prev=$('directorPrev'); if(prev) prev.disabled=!(directorCoach.steps.length&&directorCoach.currentStepIndex>0);
  const skip=$('directorSkip'); if(skip) skip.disabled=!directorCoach.currentStep;
  const prep=$('directorPrep'); if(prep) prep.disabled=!directorCoach.currentStep;
  const restart=$('directorRestart'); if(restart) restart.disabled=!directorCoach.steps.length;
  updateCoachHighlights();
  saveDirectorState(false);
}
function ensureDirectorPosePresets(){
  const missing=['Neutral','Tucked Flip','Flying Kick','Landing Crouch','Hover Guard'].filter(name=>!POSES.some(pose=>pose.n===name));
  if(!missing.length)return;
  if(window.__procBlock&&window.__procBlock())return;
  for(const name of missing)POSES.push({n:name,d:null});
}
function renderDirectorNotes(plan){
  const notes=$('directorNotes'); const sug=$('directorSuggestions');
  if(notes){ const qa=plan&&plan.qaReport; const warn=(qa&&qa.warnings&&qa.warnings.length)?(' · QA: '+qa.warnings.join(' | ')) : '';
    notes.textContent = plan ? (`Scene score ${plan.sceneScore||'-'}/100${warn}`) : ''; }
  if(sug){
    sug.replaceChildren();
    (plan&&plan.missingSuggestions||[]).forEach((s,i)=>{
      const row=document.createElement('div'); row.style.cssText='border:1px solid var(--line);border-radius:6px;padding:6px;background:var(--panel2);display:flex;gap:6px;align-items:flex-start;';
      const txt=document.createElement('div'); txt.style.cssText='font-size:12px;color:var(--tx);flex:1;'; txt.textContent = (s.missingItem? s.missingItem+': ':'') + (s.whyItHelps||'');
      const btn=document.createElement('button'); btn.textContent='Add'; btn.onclick=()=>{
        if(!window._avaDirectorPlan || !s.injectStep) return;
        const p=window._avaDirectorPlan;
        const old=(p.steps||[]);
        const merged=[...old.map(x=>({...x})), {...s.injectStep, _injected:1}].sort((a,b)=>(+a.atTime||0)-(+b.atTime||0));
        const flags=merged.map(ms=> ms._injected ? {completed:false,skipped:false} : {completed:!!ms.completed,skipped:!!ms.skipped});
        merged.forEach(ms=>{ delete ms._injected; });
        let current = merged.findIndex((_,k)=>!(flags[k].completed||flags[k].skipped));
        if(current<0) current = merged.length;
        loadDirectorPlan({...p, steps:merged, missingSuggestions:(p.missingSuggestions||[]).filter((_,j)=>j!==i), sceneScore:Math.min(100,(+p.sceneScore||70)+10)}, !!window._avaDirectorIsSample, {isLocal:!!window._avaDirectorIsLocal, current, flags});
      };
      row.append(txt,btn); sug.append(row);
    });
  }
}
function loadDirectorPlan(raw,isSample=false,extra=null){
  if(!directorCoach)return;
  const plan=sanitizeDirectorPlan(raw);
  resetDirectorSelection();
  _directorFeedback=null;
  ensureDirectorPosePresets();renderPoseList();
  directorCoach.loadPlan(plan.steps);
  window._avaDirectorPlanTitle=plan.title;
  window._avaDirectorIsSample=!!isSample;
  window._avaDirectorIsLocal=!!(extra&&extra.isLocal);
  window._avaDirectorPlan=plan;
  if(extra&&Array.isArray(extra.flags)){
    plan.steps.forEach((step,i)=>{const f=extra.flags[i]||{};step.completed=!!f.completed;step.skipped=!!f.skipped;});
    directorCoach.currentStepIndex=Math.max(0,Math.min(plan.steps.length,+extra.current||0));
  }
  directorCoach.enabled=true;
  $('directorOverlayToggle').textContent='Hide Guide Overlay';
  $('directorStatus').textContent=isSample?'Sample plan loaded; it is not based on your idea.':(window._avaDirectorIsLocal?'Local quick plan loaded (offline fallback).':'Plan ready.');
  renderDirectorNotes(plan);
  _directorSavedSig='';
  renderDirectorChecklist();
  saveDirectorState(true);
  render(0);
}
function buildLocalDirectorPlan(promptText){
  const q=String(promptText||'').toLowerCase();
  const has=(...words)=>words.some(w=>q.includes(w));
  const isKick=has('kick','smash','destroy','break');
  const isPunch=has('punch','hit','strike','jab');
  const isBounce=has('bounce','bounc');
  const isDash=has('dash','rush','sprint','charge');
  const isWindow=has('window','desktop','dialog','popup','error','notification','button','file','folder');
  const moveMotion=isBounce?'dampedBounce':isDash?'anticipationSnap':'parabolicArc';
  const movePose=isBounce?'landingCrouch':isDash?'hoverGuard':'tuckedFlip';
  const moveName=isKick?'kick':(isPunch?'punch':'kick');
  const moveVerb=moveName==='kick'?'Flying kick':'Punch';
  const hitMotion=isDash?'anticipationSnap':'parabolicArc';
  const title=isWindow?'Local Quick Plan: Everyday Problem -> Payoff':'Local Quick Plan: Problem -> Escalation -> Payoff';
  const steps=[{
    instruction:'At 0.0s, set up the familiar problem: click +Rig to place the hero, choose Overshoot settle + Hover Guard, then click (180, 420).',
    shortHint:'Setup problem (0.0s)',atTime:0,requiredTool:'addStickman',requiredMotion:'overshootSettle',requiredPose:'hoverGuard',
    from:{x:180,y:420},target:{x:180,y:420},tolerance:40
  }];
  if(isWindow) steps.push({
    instruction:'At 0.0s, add the visual twist/obstacle: click Desktop window and place the UI target near (640, 250), then click (640, 250).',
    shortHint:'Add twist/obstacle (0.0s)',atTime:0,requiredTool:'addWindow',
    from:{x:640,y:250},target:{x:640,y:250},tolerance:40
  });
  steps.push({
    instruction:`At 1.0s, escalate the action: select Move, ${DIRECTOR_MOTION_LABELS[moveMotion]} and ${DIRECTOR_POSE_LABELS[movePose]}, then click (360, 190) for the wind-up/approach.`,
    shortHint:'Escalation (1.0s)',atTime:1,requiredTool:'selectMove',requiredMotion:moveMotion,requiredPose:movePose,
    from:{x:180,y:420},target:{x:360,y:190},tolerance:40
  });
  steps.push({
    instruction:`At 1.7s, deliver the clever payoff: click Impact shake (or Impact flash) with ${DIRECTOR_MOTION_LABELS[hitMotion]} + Flying Kick, then click (640, 250) for the impact/reversal beat.`,
    shortHint:moveVerb+' payoff (1.7s)',atTime:1.7,requiredTool:'addImpact',requiredMotion:hitMotion,requiredPose:'flyingKick',
    from:{x:360,y:190},target:{x:640,y:250},tolerance:40
  });
  return {title,sceneScore:78,missingSuggestions:[],qaReport:{passed:true,warnings:[]},steps};
}
function prepDirectorStep(step){
  if(!step||!directorCoach) return;
  _directorFeedback=null;
  const moved=jumpToDirectorTime(+step.atTime||0);
  // Preset the logical check state (pose/motion), the actual Move tool when needed,
  // and the motion-path dropdown. Button-driven actions (+Rig / window / impact / stamp)
  // are cleared so the user still performs the highlighted action before clicking the target.
  directorPose=step.requiredPose||'';
  directorMotion=step.requiredMotion||'';
  // Keep an already-satisfied action button selection (e.g. user clicked +Rig before Prep).
  if(step.requiredTool==='selectMove') directorTool='selectMove';
  else if(directorTool!==step.requiredTool) directorTool='';
  try{
    if(step.requiredTool==='selectMove') setTool('move');
    else if(step.requiredTool==='addToolbarProp') setTool('stamp');
  }catch(e){}
  if(step.requiredMotion && $('mpPath')){
    const key=Object.keys(directorMotionMap).find(k=>directorMotionMap[k]===step.requiredMotion);
    if(key) $('mpPath').value=key;
  }
  updateCoachHighlights();
  render(0);
  const need=[];
  if(step.requiredTool==='selectMove') need.push('Move tool selected');
  else if(step.requiredTool) need.push('click '+(DIRECTOR_TOOL_LABELS[step.requiredTool]||step.requiredTool));
  if(step.requiredPose) need.push(DIRECTOR_POSE_LABELS[step.requiredPose]||step.requiredPose);
  if(step.requiredMotion) need.push(DIRECTOR_MOTION_LABELS[step.requiredMotion]||step.requiredMotion);
  const t=(+step.atTime||0).toFixed(1);
  setDirectorFeedback(step,(moved?`Step ${directorCoach.currentStepIndex+1} prepared at ${t}s`:`Add frames to reach ${t}s for step ${directorCoach.currentStepIndex+1}`)+' — '+(need.length?(need.join(' · ')+'. '):'')+'Then click the red target.');
  saveDirectorState();
}
function restoreDirectorState(){
  try{
    if(typeof localStorage==='undefined') return false;
    const raw=localStorage.getItem(DIRECTOR_STORE_KEY); if(!raw) return false;
    const saved=JSON.parse(raw); if(!saved||!saved.plan) return false;
    const flags=Array.isArray(saved.plan.steps)?saved.plan.steps.map(s=>({completed:!!(s&&s.completed),skipped:!!(s&&s.skipped)})):[];
    loadDirectorPlan(saved.plan,!!saved.isSample,{isLocal:!!saved.isLocal,current:+saved.current||0,flags});
    return true;
  }catch(e){ return false; }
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
    if(typeof window.loadAIAssistant==='function' && await window.loadAIAssistant() && typeof window.openAIAssistant==='function'){
      $('directorPanel').classList.remove('show');
      $('directorBtn').setAttribute('aria-expanded','false');
      $('directorStatus').textContent='That looks like a question - sent to AI chat for an answer.';
      Promise.resolve(window.openAIAssistant(promptText)).catch(()=>{});
      return;
    }
    $('directorStatus').textContent='AI Director generates scene plans. For questions, use the AI chat button.';
    return;
  }
  const button=$('directorGenerate');button.disabled=true;$('directorStatus').textContent='Generating a step-by-step plan...';
  try{
   if(typeof window.loadAIAssistant==='function') await window.loadAIAssistant();
   if(typeof window.generateDirectorPlan!=='function')throw new Error('Online director service is unavailable.');
   loadDirectorPlan(await window.generateDirectorPlan(promptText));
  }catch(error){
   const msg = String(error.message||'AI unavailable');
   try{
     const local=buildLocalDirectorPlan(promptText);
     loadDirectorPlan(local,false,{isLocal:true});
     const why = /invalid director plan/i.test(msg) ? 'AI did not return a valid plan' : ('Online AI unavailable ('+msg+')');
     $('directorStatus').textContent=why+' — loaded a local quick plan instead. Step 1 of '+directorCoach.steps.length+' (use Prep Step). Retry Generate when online.';
   }catch(localErr){
     $('directorStatus').textContent=`Generation failed: ${msg}. Nothing was replaced; retry or choose Load Sample Plan.`;
   }
  }finally{button.disabled=false}
};
$('directorSample').onclick=()=>loadDirectorPlan(sampleDirectorPlan,true);
$('directorSkip').onclick=()=>{if(directorCoach&&directorCoach.skipStep()){resetDirectorSelection();window.__directorClearFeedback();renderDirectorChecklist();render(0)}};
$('directorPrev').onclick=()=>{if(directorCoach&&directorCoach.prevStep()){resetDirectorSelection();window.__directorClearFeedback();renderDirectorChecklist();render(0)}};
$('directorPrep').onclick=()=>{if(directorCoach&&directorCoach.currentStep)prepDirectorStep(directorCoach.currentStep)};
$('directorRestart').onclick=()=>{if(directorCoach&&directorCoach.restart()){resetDirectorSelection();window.__directorClearFeedback();renderDirectorChecklist();render(0);jumpToDirectorTime(+(directorCoach.currentStep&&directorCoach.currentStep.atTime)||0)}};
$('directorOverlayToggle').onclick=()=>{
  if(!directorCoach)return;directorCoach.enabled=!directorCoach.enabled;
  $('directorOverlayToggle').textContent=directorCoach.enabled?'Hide Guide Overlay':'Show Guide Overlay';render(0);
};
$('directorBtn').onclick=()=>{$('directorPanel').classList.toggle('show');const open=$('directorPanel').classList.contains('show');$('directorBtn').setAttribute('aria-expanded',String(open));if(open)$('directorIdea').focus()};
$('directorClose').onclick=()=>{$('directorPanel').classList.remove('show');$('directorBtn').setAttribute('aria-expanded','false');$('directorBtn').focus()};
document.querySelectorAll('#directorPanel [data-idea]').forEach(b=>b.addEventListener('click',()=>{const ta=$('directorIdea');if(!ta)return;ta.value=b.dataset.idea;ta.focus();try{ta.setSelectionRange(ta.value.length,ta.value.length);}catch(e){}}));
$('directorIdea').addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();$('directorGenerate').click();}});
document.querySelector('.tb[data-t="move"]').addEventListener('click',()=>{directorTool='selectMove';window.__directorClearFeedback();updateCoachHighlights()});
$('lr').addEventListener('click',()=>{directorTool='addStickman';window.__directorClearFeedback();updateCoachHighlights()});
$('bgDesk').addEventListener('click',()=>{directorTool='addWindow';window.__directorClearFeedback();updateCoachHighlights()});
$('stB').addEventListener('click',()=>{directorTool='addToolbarProp';window.__directorClearFeedback();updateCoachHighlights()});
$('uiprops').addEventListener('click',()=>{directorTool='addToolbarProp';window.__directorClearFeedback();updateCoachHighlights()});
[$('debris'),$('shake'),$('flashBtn')].forEach(button=>button.addEventListener('click',()=>{directorTool='addImpact';window.__directorClearFeedback();updateCoachHighlights()}));
const directorMotionMap={arc:'parabolicArc',bounce:'dampedBounce',dash:'anticipationSnap',settle:'overshootSettle',whip:'sCurveWhip',ricochet:'zigZagRicochet',orbit:'spiralVortex',figure8:'figureEightLoop',jitter:'jitterVibration'};
$('mpPath').addEventListener('change',()=>{directorMotion=directorMotionMap[$('mpPath').value]||'';window.__directorClearFeedback();updateCoachHighlights()});
$('mpApply').addEventListener('click',()=>{directorMotion=directorMotionMap[$('mpPath').value]||'';window.__directorClearFeedback();updateCoachHighlights()});
// Restore the last Director plan (progress included) once the studio has booted and async project load has settled.
setTimeout(function waitBoot(){
  try{
    if(!window.__flipbookBooted){ setTimeout(waitBoot,80); return; }
    setTimeout(()=>{ try{ if(!directorCoach || directorCoach.steps.length) return; restoreDirectorState(); }catch(e){} }, 300);
  }catch(e){}
},0);

