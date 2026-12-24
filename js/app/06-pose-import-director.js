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
  const missing=['Neutral','Tucked Flip','Flying Kick','Landing Crouch','Hover Guard'].filter(name=>!POSES.some(pose=>pose.n===name));
  if(!missing.length)return;
  if(window.__procBlock&&window.__procBlock())return;
  for(const name of missing)POSES.push({n:name,d:null});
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
      if(typeof window.loadAIAssistant==='function') await window.loadAIAssistant();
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
   if(typeof window.loadAIAssistant==='function') await window.loadAIAssistant();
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

