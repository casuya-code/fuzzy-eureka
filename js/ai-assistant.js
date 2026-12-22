/* ===== Built-in AI Assistant (Groq + local fallback + actions) ===== */
(function(){
  const panel=$('aiPanel'), btn=$('aiBtn'), close=$('aiClose'), log=$('aiLog'), input=$('aiIn'), send=$('aiSend');
  if(!panel||!btn) return;
  const history=[];
  let groqApiKey='';
  let asking=false;

  function remember(userText, assistantText){
    history.push({role:'user',content:userText},{role:'assistant',content:assistantText});
    if(history.length>12) history.splice(0,history.length-12);
  }

  const KB=[
    {t:'Draw / Brush / Text', k:['draw','brush','paint','sketch','pen','pencil','stroke','text','font','write'], a:"To draw:\n1. Click Brush (B) in the left toolbar.\n2. Pick Colour and Size.\n3. Draw on the canvas.\n4. Use Eraser (E) to erase.\n5. Use Undo/Redo if needed.\n\nText tool: click Text (X), type text in the right panel Text field, choose font/size, then click canvas to place it.\nTip: Smoothing makes lines steadier.", where:'Left toolbar: Brush / Eraser / Text / Colour / Size / Smoothing'},
    {t:'Move / Rotate / Scale', k:['move','rotate','scale','transform','resize'], a:"Use Move (M), Rotate (T), Scale (S) from the left toolbar. For normal layers transforms are non-destructive (Reset transform available). For rig layers, use these to move/adjust the rig.", where:'Left toolbar: Move/Rotate/Scale; Right panel: Reset transform'},
    {t:'Fill / Shapes / Lasso / Stamp / Beam', k:['fill','bucket','line','box','ellipse','lasso','stamp','beam','laser'], a:"Left toolbar tools: Fill (G), Line (L), Box (R), Ellipse (O), Lasso (A), Stamp (P), Beam (Y). Beam uses the Beam length slider and glow settings.", where:'Left toolbar'},
    {t:'Layers', k:['layer','layers','add layer','delete layer','merge','hide','opacity','hold'], a:"Right sidebar > Layers: Add, +Rig, Delete, Up/Down, Merge down, Copy to range, Reset transform. Each layer has visibility (V), hold (H), and opacity.", where:'Right sidebar: Layers'},
    {t:'Animation / Timeline', k:['animate','animation','frame','timeline','onion','fps','play'], a:"Workflow: draw frame 1 -> add/duplicate frames -> enable Onion frames -> make small changes -> set FPS -> Play. Timeline is at the bottom.", where:'Bottom timeline + Right panel: Onion frames'},
    {t:'Rig / Stickman', k:['rig','stickman','pose','joint','spine','interpolate'], a:"Add a Rig layer (+Rig). Drag joints on canvas. Use Keyframe pose, Int. Rig Poses, Reset/Flip/Duplicate. Red spine handle bends torso. Props can attach to hands; Pivot X/Y changes prop anchor; Throw Prop releases it.", where:'Right panel: Stickman Rig'},
    {t:'Camera / Transform keyframes', k:['camera','zoom','angle','keyframe','tween','transform'], a:"Camera: Centre X/Y, Zoom %, Angle °, Set key/Remove/Clear, Easing. Layer Transform Keyframes: set per-layer keys and tween with easing.", where:'Right panel: Camera / Layer Transform Keyframes'},
    {t:'VFX / Audio / Export', k:['vfx','shake','flash','debris','audio','music','export','save','mp4','png'], a:"VFX: Impact shake, Impact flash, Debris burst (Angle/Spread), Glow. Impact shake also triggers AvA impact FX preview (shockwave/debris overlay). Audio: dialogue/music/effects + delays + lip sync. Export/save: Export clip, Frame PNG, Save/Open project, Preview/Export film.", where:'Right panel + Top header'},
    {t:'Motion Paths (AvA Engine)', k:['motion path','arc','parabolic','bounce path','anticipation snap','overshoot','settle','whip','ricochet','spiral','vortex','figure 8','figure eight','jitter','vibration','ava engine'], a:"Real motion-path actions (AvA engine):\n- Rig presets: jump (parabolic arc), dash (anticipation+snap), bounce (damped), float (figure-8), orbit (spiral), vibrate/jitter, ricochet, whip, settle/overshoot.\n- Layer motion path: in Layer Transform Keyframes use Motion path + Apply Path to move the current raster layer across frames (arc/bounce/dash/settle/whip/ricochet/orbit/figure8/jitter).\nAI commands: 'create a real jump animation 16 frames', 'apply arc motion path 16 frames'.", where:'Right panel: Layer Transform Keyframes > Motion path / AI assistant'},
  ];

  function addMsg(text, who='bot'){ const d=document.createElement('div'); d.className='aiMsg '+who; d.textContent=text; log.appendChild(d); log.scrollTop=log.scrollHeight; return d; }
  function addSuggestions(items){
    if(!items||!items.length) return;
    const wrap=document.createElement('div');
    wrap.style.display='flex'; wrap.style.gap='6px'; wrap.style.flexWrap='wrap';
    items.forEach(it=>{
      const b=document.createElement('button');
      b.textContent=it.label;
      b.style.fontSize='11px'; b.style.padding='4px 8px';
      b.onclick=()=>{ if(asking) return; if(it.action) { addMsg(it.label,'user'); const res = tryLocalActionCommand(it.action) || localAnswer(it.action); addMsg(res,'bot'); remember(it.label,res); addSuggestions(suggestionsFor(it.action,res)); } else { ask(it.prompt||it.label); } };
      wrap.appendChild(b);
    });
    log.appendChild(wrap); log.scrollTop=log.scrollHeight;
  }
  function suggestionsFor(input, reply){
    const t=(input||'').toLowerCase();
    if(/\b(jump|punch|kick|walk|wave|bounce)\b/.test(t) && /(created|animation)/i.test(reply||'')){
      return [
        {label:'Play', action:'play animation'},
        {label:'Slower FPS', action:'make it slower'},
        {label:'Faster FPS', action:'make it faster'},
        {label:'Add camera shake', action:'add camera shake'},
        {label:'Add impact flash', action:'add impact flash'}
      ];
    }
    if(t.includes('suggest')) return [{label:'Create jump', action:'create a real jump animation 16 frames'},{label:'Create punch', action:'create a punch animation 16 frames'},{label:'Create walk', action:'create a walk animation 16 frames'}];
    return [];
  }
  function score(q, item){ const s=q.toLowerCase(); let sc=0; for(const kw of item.k){ if(s.includes(kw.toLowerCase())) sc += Math.min(kw.length,10)+2; } const toks=s.split(/[^a-z0-9]+/).filter(Boolean); for(const tok of toks){ if(tok.length<3) continue; for(const kw of item.k){ if(kw.toLowerCase().includes(tok)) sc+=2; } if(item.t.toLowerCase().includes(tok)) sc+=2; } return sc; }
  function localAnswer(q){ const s=q.trim(); if(!s) return ''; const scored=KB.map(it=>({it,sc:score(s,it)})).sort((a,b)=>b.sc-a.sc); const top=scored.filter(x=>x.sc>0).slice(0,3); const asked=s.toLowerCase(); const knownMissing=['3d','vector','svg import','pdf','text to speech','voice clone','cloud collab','multiplayer','ai generate drawing','auto colorize']; const unknownHit=knownMissing.find(h=>asked.includes(h)); if(unknownHit && (!top.length || top[0].sc<8)) return `Feature check: "${unknownHit}" is NOT built into this Flipbook Studio app right now.\n\nClosest alternatives: use Brush/Shapes, Rig, Camera/Tween, VFX, or import reference/prop images.`; if(!top.length) return "Feature check: I couldn't confirm that exact feature from built-in tools.\nI can help with drawing, layers, frames, rig, camera, tween, props, VFX, audio, captions, export/save.\n(If Groq API is configured, ask again and I'll give a fuller project/code-aware answer.)"; const best=top[0].it; let out=`Yes - feature exists.\n\nFeature: ${best.t}\n\n${best.a}\n\nWhere: ${best.where}`; if(top.length>1) out += `\n\nRelated: `+top.slice(1).map(x=>x.it.t).join(' | '); return out; }

  function ensureRig(){ let li = LM.findIndex(m=>m && m.type==='rig'); if(li>=0){ cur.l=li; return li; } const r=defRig(1); const L={n:'Rig '+(LM.filter(m=>m.type==='rig').length+1),v:1,o:1,type:'rig',rig:r,glow:0,glowC:'#7df9ff'}; LM.splice(cur.l+1,0,L); frames.forEach(f=>{f.c.splice(cur.l+1,0,mk()); if(!f.rig)f.rig={}; const nr={}; for(const k in f.rig){const ki=+k; nr[ki>=cur.l+1?ki+1:ki]=f.rig[k]} f.rig=nr; f.rig[cur.l+1]=rigCopy(r)}); cur.l++; hist=[]; sync(); return cur.l; }
  function ensurePose(li,fi){ if(!frames[fi].rig) frames[fi].rig={}; if(!frames[fi].rig[li]) frames[fi].rig[li]=rigCopy(rigPoseFor(fi,li)||LM[li].rig||defRig(1)); return frames[fi].rig[li]; }
  function setPoseAt(li,fi,mut){ ensurePose(li,fi); const p=rigCopy(frames[fi].rig[li]); mut(p,p.j); setRigPose(fi,li,p); LM[li].rig=rigCopy(p); }
  function addFrames(n){ for(let i=0;i<n;i++){ frames.splice(cur.f+1,0,newFrame()); cur.f++; } }
  function lerpPoseToNext(li,fromFi,toFi,steps){ if(steps<1||toFi<=fromFi) return; const a=rigCopy(rigPoseFor(fromFi,li)||LM[li].rig); const b=rigCopy(rigPoseFor(toFi,li)||LM[li].rig); for(let i=1;i<=steps;i++){ const t=i/(steps+1); const fi=fromFi+i; if(!frames[fi]) break; const p=rigLerp(a,b,t); setRigPose(fi,li,p); } }

  function presetAnimation(name, total){
    const li=ensureRig();
    total=Math.max(6, Math.min(60, +total||12));
    const start=cur.f;
    // ensure enough frames
    while(frames.length < start + total) frames.push(newFrame());
    const set=(fi,fn)=>{ if(fi<frames.length) setPoseAt(li,fi,fn); };
    const base=(p)=>{ const d=defRig(p.scale||1); p.j=d.j; p.stretch=1; }; // reset
    // key poses
    if(name==='wave'){
      for(let i=0;i<total;i++) set(i+start,(p,j)=>{ base(p); const t=i/(total-1); j.rSh.x+=10; j.rEl.x+=40; j.rEl.y-=20; j.rHa.x+=70; j.rHa.y-=60 + Math.sin(t*Math.PI*4)*25; j.lHa.y+=10; });
    } else if(name==='punch'){
      const k0=start, k1=start+Math.floor(total*0.25), k2=start+Math.floor(total*0.5), k3=start+total-1;
      set(k0,(p,j)=>{ base(p); j.lHa.x+=20; j.lHa.y-=10; j.rHa.x+=10; j.rHa.y+=10; });
      set(k1,(p,j)=>{ base(p); j.rEl.x-=30; j.rHa.x-=20; j.rHa.y-=10; j.lHa.x+=25; j.spineCtrl.x-=10; p.stretch=0.95; });
      set(k2,(p,j)=>{ base(p); j.rEl.x+=60; j.rHa.x+=120; j.rHa.y-=10; j.lHa.x+=30; j.lHa.y+=10; j.spineCtrl.x+=10; p.stretch=1.25; });
      set(k3,(p,j)=>{ base(p); j.rHa.x+=20; j.lHa.x+=10; p.stretch=1; });
      lerpPoseToNext(li,k0,k1,Math.max(0,k1-k0-1)); lerpPoseToNext(li,k1,k2,Math.max(0,k2-k1-1)); lerpPoseToNext(li,k2,k3,Math.max(0,k3-k2-1));
    } else if(name==='kick'){
      const k0=start, k1=start+Math.floor(total*0.35), k2=start+Math.floor(total*0.6), k3=start+total-1;
      set(k0,(p,j)=>{ base(p); });
      set(k1,(p,j)=>{ base(p); j.lKn.y-=30; j.lFo.y-=60; j.lFo.x-=10; j.spineCtrl.x-=10; });
      set(k2,(p,j)=>{ base(p); j.rKn.x+=40; j.rFo.x+=120; j.rFo.y-=40; j.spineCtrl.x+=10; p.stretch=1.2; j.lHa.x-=20; });
      set(k3,(p,j)=>{ base(p); });
      lerpPoseToNext(li,k0,k1,Math.max(0,k1-k0-1)); lerpPoseToNext(li,k1,k2,Math.max(0,k2-k1-1)); lerpPoseToNext(li,k2,k3,Math.max(0,k3-k2-1));
    } else if(name==='jump'){
      const k0=start, k1=start+Math.max(1,Math.floor(total*0.18)), k2=start+Math.max(2,Math.floor(total*0.35)), k3=start+Math.max(3,Math.floor(total*0.55)), k4=start+Math.max(4,Math.floor(total*0.78)), k5=start+total-1;
      const lift=110;
      const moveY=(p,dy)=>{ for(const k in p.j){ p.j[k].y+=dy; } };
      const moveX=(p,dx)=>{ for(const k in p.j){ p.j[k].x+=dx; } };
      // anticipation (squat)
      set(k0,(p,j)=>{ base(p); j.hip.y+=28; j.neck.y+=18; j.head.y+=14; j.spineCtrl.y+=20; j.lSh.y+=18; j.rSh.y+=18; j.lEl.y+=28; j.rEl.y+=28; j.lHa.y+=35; j.rHa.y+=35; j.lKn.y+=22; j.rKn.y+=22; j.lFo.y+=8; j.rFo.y+=8; j.lKn.x-=8; j.rKn.x+=8; });
      // takeoff
      set(k1,(p,j)=>{ base(p); j.hip.y+=8; j.neck.y-=6; j.head.y-=10; j.spineCtrl.y+=2; j.lKn.y+=10; j.rKn.y+=10; j.lFo.y+=4; j.rFo.y+=4; j.lHa.y-=25; j.rHa.y-=25; j.lEl.y-=10; j.rEl.y-=10; p.stretch=1.08; });
      // air up
      set(k2,(p,j)=>{ base(p); const arc = window.AvAMotionPaths ? window.AvAMotionPaths.parabolicArc(0.35, 0, 0, 0, 0, lift) : {x:0,y:-lift*0.85}; moveY(p, arc.y); moveX(p, 10); j.lKn.y+=18; j.rKn.y+=10; j.lFo.y+=28; j.rFo.y+=12; j.lKn.x-=10; j.rKn.x+=6; j.lHa.y-=35; j.rHa.y-=30; j.lEl.y-=18; j.rEl.y-=14; j.spineCtrl.y-=6; p.stretch=1.04; });
      // apex
      set(k3,(p,j)=>{ base(p); const arc = window.AvAMotionPaths ? window.AvAMotionPaths.parabolicArc(0.5, 0, 0, 0, 0, lift) : {x:0,y:-lift}; moveY(p, arc.y); moveX(p, 18); j.lKn.y+=8; j.rKn.y+=16; j.lFo.y+=12; j.rFo.y+=24; j.lKn.x-=4; j.rKn.x+=8; j.lHa.x-=10; j.rHa.x+=10; j.lHa.y-=20; j.rHa.y-=20; j.spineCtrl.y-=4; });
      // falling
      set(k4,(p,j)=>{ base(p); const arc = window.AvAMotionPaths ? window.AvAMotionPaths.parabolicArc(0.72, 0, 0, 0, 0, lift) : {x:0,y:-lift*0.35}; moveY(p, arc.y); moveX(p, 28); j.lKn.y+=10; j.rKn.y+=10; j.lFo.y+=18; j.rFo.y+=18; j.lHa.y-=5; j.rHa.y-=5; j.spineCtrl.y+=4; });
      // landing
      set(k5,(p,j)=>{ base(p); moveX(p, 36); j.hip.y+=24; j.neck.y+=16; j.head.y+=12; j.spineCtrl.y+=18; j.lSh.y+=16; j.rSh.y+=16; j.lEl.y+=24; j.rEl.y+=24; j.lHa.y+=30; j.rHa.y+=30; j.lKn.y+=20; j.rKn.y+=20; j.lFo.y+=8; j.rFo.y+=8; j.lKn.x-=6; j.rKn.x+=6; p.stretch=0.96; });
      lerpPoseToNext(li,k0,k1,Math.max(0,k1-k0-1)); lerpPoseToNext(li,k1,k2,Math.max(0,k2-k1-1)); lerpPoseToNext(li,k2,k3,Math.max(0,k3-k2-1)); lerpPoseToNext(li,k3,k4,Math.max(0,k4-k3-1)); lerpPoseToNext(li,k4,k5,Math.max(0,k5-k4-1));
      // Post-pass: enforce clean parabolic arc for the air phase (real motion path)
      const mp = window.AvAMotionPaths;
      if(mp){
        const airStart=k1, airEnd=k4; const refHipY = frames[k1].rig[li].j.hip.y; const refHipX = frames[k1].rig[li].j.hip.x;
        for(let fi=airStart; fi<=airEnd; fi++){
          const t=(fi-airStart)/Math.max(1,(airEnd-airStart));
          const arc=mp.parabolicArc(t, 0, 0, 28, 0, lift);
          const pose=frames[fi].rig[li];
          const desiredY = refHipY + arc.y;
          const desiredX = refHipX + arc.x;
          const dy = desiredY - pose.j.hip.y;
          const dx = desiredX - pose.j.hip.x;
          for(const k in pose.j){ pose.j[k].x += dx; pose.j[k].y += dy; }
        }
      }
} else if(name==='walk'){
      for(let i=0;i<total;i++){ const t=i/(total-1); const s=Math.sin(t*Math.PI*2); const c=Math.cos(t*Math.PI*2); set(start+i,(p,j)=>{ base(p); j.lKn.x-=s*25; j.lFo.x-=s*35; j.rKn.x+=s*25; j.rFo.x+=s*35; j.lEl.x+=s*15; j.lHa.x+=s*25; j.rEl.x-=s*15; j.rHa.x-=s*25; j.hip.y+=Math.abs(c)*4; j.neck.y+=Math.abs(c)*4; j.head.y+=Math.abs(c)*4; j.spineCtrl.y+=Math.abs(c)*4; }); }
    } else if(name==='dash'){
      const mp = window.AvAMotionPaths;
      for(let i=0;i<total;i++){
        const t=i/Math.max(1,total-1);
        set(start+i,(p,j)=>{
          base(p);
          const e = mp ? mp.anticipationSnap(t, 0, 0, 140, 0, 0.18) : {x: t<0.2 ? -20*t/0.2 : (-20 + (160)*(t-0.2)/0.8), y:0};
          const dx = e.x, dy = e.y;
          for(const k in p.j){ p.j[k].x += dx; p.j[k].y += dy; }
          // lean into dash
          const lean = Math.max(-10, Math.min(18, dx*0.08));
          j.head.x += lean; j.neck.x += lean*0.7; j.spineCtrl.x += lean*0.4;
          j.lFo.x -= 20*Math.min(1,t*2); j.rFo.x += 10*Math.min(1,t*2);
          if(t>0.25) p.stretch = 1.08;
        });
      }
    } else if(name==='float'){
      const mp = window.AvAMotionPaths;
      for(let i=0;i<total;i++){
        const t=i/Math.max(1,total-1);
        set(start+i,(p,j)=>{ base(p); const e = mp ? mp.figureEightLoop(t,0,0,70,40) : {x:Math.sin(t*Math.PI*2)*35,y:Math.sin(t*Math.PI*4)*20}; for(const k in p.j){ p.j[k].x+=e.x; p.j[k].y+=e.y; } });
      }
    } else if(name==='orbit'){
      const mp = window.AvAMotionPaths;
      for(let i=0;i<total;i++){
        const t=i/Math.max(1,total-1);
        set(start+i,(p,j)=>{ base(p); const e = mp ? mp.spiralVortex(t,0,0,90,20,2) : {x:Math.cos(t*Math.PI*4)*60,y:Math.sin(t*Math.PI*4)*60}; for(const k in p.j){ p.j[k].x+=e.x; p.j[k].y+=e.y; } });
      }
    } else if(name==='vibrate' || name==='jitter'){
      const mp = window.AvAMotionPaths;
      for(let i=0;i<total;i++){
        const t=i/Math.max(1,total-1);
        set(start+i,(p,j)=>{ base(p); const e = mp ? mp.jitterVibration(t,0,0,0,0,10,45) : {x:(Math.random()-0.5)*8,y:(Math.random()-0.5)*8}; for(const k in p.j){ p.j[k].x+=e.x; p.j[k].y+=e.y; } });
      }
    } else if(name==='ricochet'){
      const mp = window.AvAMotionPaths;
      for(let i=0;i<total;i++){
        const t=i/Math.max(1,total-1);
        set(start+i,(p,j)=>{ base(p); const e = mp ? mp.zigZagRicochet(t, -120, 140, -120, 40, 3) : {x:-120+260*t,y: (Math.floor(t*3)%2===0?-120:40)}; for(const k in p.j){ p.j[k].x+=e.x; p.j[k].y+=e.y; } if(e.isImpactVertex){ p.stretch=0.9; } });
      }
    } else if(name==='whip'){
      const mp = window.AvAMotionPaths;
      for(let i=0;i<total;i++){
        const t=i/Math.max(1,total-1);
        set(start+i,(p,j)=>{ base(p); const e = mp ? mp.sCurveWhip(t, 0,0, 120,0, 50) : {x:t*120,y:Math.sin(t*Math.PI*2)*20}; for(const k in p.j){ p.j[k].x+=e.x; p.j[k].y+=e.y; } j.rHa.x += e.x*0.2; j.rHa.y += e.y*0.2; p.stretch=1.02; });
      }
    } else if(name==='settle' || name==='overshoot'){
      const mp = window.AvAMotionPaths;
      for(let i=0;i<total;i++){
        const t=i/Math.max(1,total-1);
        set(start+i,(p,j)=>{ base(p); const e = mp ? mp.overshootSettle(t, -80,0, 80,0, 2.2) : {x:-80+160*t,y:0}; for(const k in p.j){ p.j[k].x+=e.x; p.j[k].y+=e.y; } });
      }
    } else {
      // default: bounce using AvA damped bounce path when available
      const mp = window.AvAMotionPaths;
      for(let i=0;i<total;i++){
        const t=i/Math.max(1,total-1);
        set(start+i,(p,j)=>{
          base(p);
          let dy;
          if(mp){
            const pt = mp.dampedBounce(t, 0, -70, 0, 0, 3, 3.2); // starts above, settles to 0
            dy = pt.y; // negative = up
            if(pt.isImpactVertex && t>0.1) { p.stretch = 0.92; j.lKn.y+=8; j.rKn.y+=8; j.lFo.y+=4; j.rFo.y+=4; j.lHa.y+=6; j.rHa.y+=6; }
          } else {
            const env = Math.exp(-0.55*t*5);
            const bounce = Math.abs(Math.cos((3+0.5)*Math.PI*t)) * env;
            dy = -bounce * 70;
          }
          for(const k of ['head','neck','spineCtrl','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo']) j[k].y += dy;
          const nearFloor = Math.abs(dy) < 8;
          if(nearFloor && t>0.1){ p.stretch = 0.92; j.lKn.y+=8; j.rKn.y+=8; j.lFo.y+=4; j.rFo.y+=4; j.lHa.y+=6; j.rHa.y+=6; }
          else { p.stretch = 1.03; }
        });
      }
    }
    cur.l=li; sync(); save();
    return {layer:li,start:start+1,end:start+total,name};
  }

  function runActions(actions){
    if(!Array.isArray(actions)) throw new Error('Actions must be an array');
    const results=[];
    for(const a of actions){
      if(!a || typeof a!=='object') continue;
      const t=a.type;
      if(t==='create_rig_layer'){ ensureRig(); results.push('created/selected rig layer'); }
      else if(t==='select_layer'){ const idx=Math.max(1,Math.min(LM.length, +a.index||1))-1; cur.l=idx; results.push('selected layer '+(idx+1)); }
      else if(t==='add_frame'){ const n=Math.max(1,Math.min(120,+a.count||1)); for(let i=0;i<n;i++){frames.splice(cur.f+1,0,newFrame());cur.f++;} results.push('added '+n+' frame(s)'); }
      else if(t==='duplicate_frame'){ const n=Math.max(1,Math.min(120,+a.count||1)); for(let i=0;i<n;i++){frames.splice(cur.f+1,0,clone(frames[cur.f]));cur.f++;} results.push('duplicated '+n+' frame(s)'); }
      else if(t==='set_frame'){ const fi=Math.max(1,Math.min(frames.length,+a.index||1))-1; go(fi); results.push('set frame '+(fi+1)); }
      else if(t==='set_fps'){ $('fps').value=Math.max(1,Math.min(60,+a.fps||12)); results.push('set fps '+$('fps').value); }
      else if(t==='preset_animation'){ const name=String(a.name||'wave').toLowerCase(); const r=presetAnimation(name, +a.frames||12); results.push(`preset animation: ${r.name} (${r.start}-${r.end})`); }
        else if(t==='motion_path'){ const kind=String(a.path||a.kind||'arc').toLowerCase(); const n=Math.max(2,Math.min(60,+a.frames||16)); const map={arc:'arc',parabolic:'arc',bounce:'bounce',damped:'bounce',dash:'dash',snap:'dash',anticipation:'dash',settle:'settle',overshoot:'settle',whip:'whip',ricochet:'ricochet',orbit:'orbit',spiral:'orbit',vortex:'orbit',figure8:'figure8','figure-eight':'figure8',jitter:'jitter',vibrate:'jitter'}; if($('mpPath')) $('mpPath').value = map[kind] || 'arc'; if($('mpFrames')) $('mpFrames').value=String(n); if($('mpApply')) $('mpApply').click(); results.push(`applied motion path ${(map[kind]||'arc')} (${n} frames)`); }
      else if(t==='keyframe_pose'){ if(isRig(cur.l)){ const p=getEditPose(); setRigPose(cur.f,cur.l,rigCopy(p)); results.push('keyframed rig pose'); } else { results.push('keyframe_pose skipped (not rig layer)'); } }
      else if(t==='interpolate_rig'){ if(!isRig(cur.l)) { results.push('interpolate_rig skipped (not rig layer)'); } else { const n=Math.max(2,Math.min(60,+a.frames||8)); const startF=cur.f; const startPose=rigCopy(getEditPose()); let endF=-1; for(let i=startF+1;i<frames.length;i++){ if(frames[i].rig&&frames[i].rig[cur.l]){ endF=i; break; } } if(endF<0){ results.push('interpolate_rig skipped (no next keyed pose)'); } else { const endPose=rigCopy(frames[endF].rig[cur.l]); const out=[]; for(let i=1;i<n;i++){ const t=i/n; const fr=clone(frames[startF]); fr.h=1; const pose=rigLerp(startPose,endPose,t*t*(3-2*t)); if(!fr.rig)fr.rig={}; fr.rig[cur.l]=pose; out.push(fr);} frames.splice(startF+1,0,...out); go(startF+1); results.push('interpolated '+out.length+' rig frames'); } } }
      else if(t==='camera_key'){ const k={f:cur.f,x:+a.x||W/2,y:+a.y||H/2,z:Math.min(8,Math.max(.2,(+a.z||1))),a:+a.angle||0,e:(+a.easing??1)}; CAM=CAM.filter(q=>q.f!=k.f); CAM.push(k); CAM.sort((p,q)=>p.f-q.f); results.push('camera key set'); }
      else if(t==='camera_clear'){ CAM=[]; results.push('camera cleared'); }
      else if(t==='shake'){ $('shake').click(); results.push('shake added'); }
      else if(t==='flash'){ $('flashBtn').click(); results.push('flash added'); }
      else if(t==='debris'){ if(a.angle!=null) $('dda').value=+a.angle; if(a.spread!=null) $('dds').value=+a.spread; $('dda').dispatchEvent(new Event('input')); $('dds').dispatchEvent(new Event('input')); $('debris').click(); results.push('debris added'); }
      else if(t==='add_window' || t==='addwindow'){ const x=(+a.x)||W*0.55, y=(+a.y)||H*0.38; if(typeof addWindowAt==='function') addWindowAt(x,y,+a.w||320,+a.h||200,String(a.title||'Window')); else { results.push('add_window unavailable'); break; } results.push('window added'); }
      else if(t==='add_popup' || t==='addpopup' || t==='popup'){ const x=(+a.x)||W*0.52, y=(+a.y)||H*0.42; if(typeof addPopupAt==='function') addPopupAt(x,y,+a.w||280,+a.h||140,String(a.title||'Error'),String(a.text||a.message||'Something went wrong.')); else { results.push('add_popup unavailable'); break; } results.push('popup added'); }
      else if(t==='caption'){ $('cpt').value=String(a.text||''); $('cpn').value=Math.max(1,+a.frames||24); $('cpa').click(); results.push('caption added'); }
      else if(t==='play'){ const b=$('pl')||$('play'); if(b && !b.classList.contains('on')) b.click(); results.push('play'); }
      else if(t==='stop'){ if(playing) stop(); results.push('stop'); }
      else { results.push('skipped unknown action: '+t); }
    }
    sync(); save(); render();
    return results;
  }

  function tryLocalActionCommand(s){
    const t=s.toLowerCase().trim();
    const directActionRequest = /^(please\s+)?(create|make|generate|apply|add|set|start|stop|play|select|use|change|increase|decrease|review)\b/.test(t) ||
      /^(can|could|would)\s+you\s+(please\s+)?(create|make|generate|apply|add|set|start|stop|play|select|use|change|increase|decrease)\b/.test(t) ||
      /^(i want|i need|help me|let'?s)\s+(to\s+)?(create|make|generate|apply|add|set|start|stop|play|select|use|change|increase|decrease)\b/.test(t);
    const declinesAction = /\b(don't|dont|do not|can't|cannot|never|avoid|without|no)\b[\s\S]{0,40}\b(create|make|generate|apply|add|set|start|stop|play|select|use|change|animate|animation|motion path|fps|rig|jump|punch|kick|walk|wave|bounce|dash|shake|flash|debris|camera)\b/.test(t);
    if(declinesAction) return null;
    const asksForInformation = /\b(how|why|what|where|when|which|who|is|are|do|does|did)\b/.test(t) ||
      /\b(tell me about|tell me how|explain|describe|teach me|help me with|i need help|i want to learn|i want to understand|i need to understand|i want to know|i'd like to know|i am wondering|i'm wondering|i wonder|i'm curious|i am curious|can i|could i|should i)\b/.test(t) ||
      (t.includes('?') && !directActionRequest);
    if(asksForInformation && !directActionRequest) return null;
    const mpMatch = t.match(/\b(arc|parabolic|bounce|damped bounce|dash|anticipation|snap|settle|overshoot|whip|s-curve|ricochet|zigzag|orbit|spiral|vortex|figure ?8|figure-eight|jitter|vibrate)\b/);
    const wantsMotionPath = mpMatch && (t.includes('motion path') || t.includes('apply path') || t.includes('move along') || t.includes('path animation'));
    if(wantsMotionPath){
      const raw=mpMatch[1];
      const map={arc:'arc',parabolic:'arc',bounce:'bounce','damped bounce':'bounce',dash:'dash',anticipation:'dash',snap:'dash',settle:'settle',overshoot:'settle',whip:'whip','s-curve':'whip',ricochet:'ricochet',zigzag:'ricochet',orbit:'orbit',spiral:'orbit',vortex:'orbit','figure 8':'figure8','figure8':'figure8','figure-eight':'figure8',jitter:'jitter',vibrate:'jitter'};
      const kind = map[raw] || 'arc';
      const framesN = Math.max(2, Math.min(60, parseInt((t.match(/(\d+)\s*(frames|f)/)||[])[1]||'16',10)));
      if($('mpPath')) $('mpPath').value = kind;
      if($('mpFrames')) $('mpFrames').value = String(framesN);
      if($('mpApply')) $('mpApply').click();
      return `Applied ${kind} motion path to current raster layer for ${framesN} frames. (Uses AvA motion path solvers: arc/bounce/anticipation/overshoot/whip/ricochet/spiral/figure-8/jitter)`;
    }
    const m = t.match(/\b(wave|punch|kick|jump|walk|bounce|dash|float|orbit|vibrate|jitter|ricochet|whip|settle|overshoot)\b/);
    const wantsAction = m && (t.includes('animate')||t.includes('animation')||t.includes('create')||t.includes('make')||t.includes('generate')||t.includes('do a')||t.includes('real')||t.includes('action')||t.startsWith('jump')||t.startsWith('walk')||t.startsWith('punch')||t.startsWith('kick')||t.startsWith('wave')||t.startsWith('bounce')||t.startsWith('dash')||t.startsWith('float')||t.startsWith('orbit')||t.startsWith('vibrate')||t.startsWith('jitter')||t.startsWith('ricochet')||t.startsWith('whip')||t.startsWith('settle')||t.startsWith('overshoot'));
    if(wantsAction){
      const name=m[1];
      const framesN = Math.max(6, Math.min(60, parseInt((t.match(/(\d+)\s*(frames|f)/)||[])[1]||'16',10)));
      const r=presetAnimation(name, framesN);
      let extra = '';
      if(name==='jump') extra = ' (anticipation, takeoff, apex, landing using parabolic arc path)';
      if(name==='punch') extra = ' (wind-up, strike, recover)';
      if(name==='walk') extra = ' (looping walk cycle)';
      if(name==='dash') extra = ' (anticipation + snap using AvA motion path)';
      if(name==='bounce') extra = ' (damped bounce path)';
      if(name==='float') extra = ' (figure-eight loop path)';
      if(name==='orbit') extra = ' (spiral/orbit path)';
      if(name==='vibrate'||name==='jitter') extra = ' (jitter vibration path)';
      if(name==='ricochet') extra = ' (zig-zag ricochet path)';
      if(name==='whip') extra = ' (S-curve whip path)';
      if(name==='settle'||name==='overshoot') extra = ' (overshoot & settle path)';
      return `Created ${r.name} animation${extra} on rig layer ${r.layer+1} (frames ${r.start}-${r.end}).\n\nTip: press Play. Ask me to add camera shake/flash/debris for impact, or say "make it faster" (set FPS).`;
    }
    if(t.includes('add rig')||t.includes('create rig')){ ensureRig(); sync(); save(); return 'Rig layer created/selected.'; }
    if(t.includes('shape tween') || (t.includes('tween') && t.includes('shape'))){
      if(t.includes('clear')){ if(typeof $('stClr')!=='undefined' && $('stClr')) $('stClr').click(); return 'Cleared shape tween selection (Shape A reset).'; }
      if(t.includes('set a')||t.includes('shape a')){ if($('stA')) $('stA').click(); return 'Set Shape A from current drawing/selection (if available).'; }
      // if user says generate/do shape tween, run it
      if($('stGen')) $('stGen').click();
      return 'Shape tween triggered. For best results: draw a simple shape, click "Set Shape A", change shape on same layer/frame, then run Shape Tween.';
    }
    if(t.includes('text tool') || (t.includes('text') && (t.includes('use')||t.includes('select')||t.includes('tool')))){
      setTool('text'); return 'Text tool selected. Type text in the Text field (right panel), choose font/size, then click the canvas to place it.';
    }
    if(t.startsWith('set text ')){
      const txt=s.slice(9).trim(); if($('txtIn')) $('txtIn').value=txt; setTool('text'); return 'Text updated. Click on canvas with Text tool to place: "'+txt+'"';
    }
    if(t.includes('blend')){
      const mode = (t.match(/\b(normal|multiply|screen|overlay|darken|lighten)\b/)||[])[1];
      if(mode && $('lblend')){
        const map={normal:'source-over',multiply:'multiply',screen:'screen',overlay:'overlay',darken:'darken',lighten:'lighten'};
        $('lblend').value=map[mode]; $('lblend').dispatchEvent(new Event('change'));
        return 'Layer blend mode set to '+mode+'.';
      }
      return 'Blend modes available on current layer: Normal, Multiply, Screen, Overlay, Darken, Lighten (Layer panel > Blend).';
    }
    if(t.includes('motion blur')||t.includes('blur')){
      const n = parseInt((t.match(/blur\s*(\d+)/)||[])[1]||'',10);
      if(!isNaN(n) && $('mblur')){ $('mblur').value=Math.max(0,Math.min(20,n)); $('mblur').dispatchEvent(new Event('input')); return 'Motion blur set to '+$('mblur').value+'px for current layer.'; }
      return 'Use Layer panel > Motion Blur (0-20). Example: "set motion blur 6".';
    }
    if(t.includes('chroma')||t.includes('aberration')){
      const n = parseInt((t.match(/(?:chroma|aberration)\s*(\d+)/)||[])[1]||'',10);
      if(!isNaN(n) && $('chroma')){ $('chroma').value=Math.max(0,Math.min(12,n)); $('chroma').dispatchEvent(new Event('input')); return 'Chroma aberration set to '+$('chroma').value+'px for current layer.'; }
      return 'Use Layer panel > Chroma (0-12). Example: "set chroma 2".';
    }
    if(t.includes('eraser') && (t.includes('normal')||t.includes('line')||t.includes('fill')||t.includes('mode'))){
      if($('eraseMode')){
        if(t.includes('line')) $('eraseMode').value='lines';
        else if(t.includes('fill')) $('eraseMode').value='fills';
        else $('eraseMode').value='normal';
        $('eraseMode').dispatchEvent(new Event('change'));
        return 'Eraser mode set to '+$('eraseMode').value+'. (Visual mode hint; brush erase behavior still uses eraser strokes.)';
      }
    }
    if(t.includes('make it faster')||t.includes('faster fps')){ $('fps').value=Math.min(60,(+$('fps').value||12)+4); sync(); save(); return 'Increased FPS to '+$('fps').value+'.'; }
    if(t.includes('make it slower')||t.includes('slower fps')){ $('fps').value=Math.max(1,(+$('fps').value||12)-4); sync(); save(); return 'Decreased FPS to '+$('fps').value+'.'; }
    if(t.includes('play animation')||t==='play'){ const b=$('pl')||$('play'); if(b && !b.classList.contains('on')) b.click(); return 'Playing animation.'; }
    if((t.includes('what')||t.includes('meaning')) && t.includes('alpha')){ return 'Alpha means transparent background. Use the Alpha checkbox in the top bar before Frame PNG, Spritesheet, or PNG Seq export to export without the paper/background color. You can also open the Manual button (top bar) for the full feature guide.'; }
  if(t.includes('manual') || t.includes('user guide') || t.includes('how to use this app')){ return 'Open the Manual button in the top bar. It explains every UI control (tools, timeline, layers, rig, camera, export, AI, Director) and is the master manual for this app.'; }
    if(t.includes('stop animation')||t==='stop'){ if(playing) stop(); return 'Stopped playback.'; }
    if(t.includes('camera shake')||t==='shake'){ $('shake').click(); return 'Added camera shake.'; }
    if(t.includes('impact flash')||t==='flash'){ $('flashBtn').click(); return 'Added impact flash.'; }
    if(t.includes('debris')){ $('debris').click(); return 'Added debris burst.'; }
    if(t.includes('review')&&t.includes('project')){ return 'QA review (quick):\n- Good: rig/camera/tween/VFX features are integrated and app now split into files.\n- Added now: shape tween (basic), text tool, layer blend/motion blur/chroma controls, eraser mode selector.\n- Risk: shape tween is basic (outline morph) and works best on simple single shapes.\n- Risk: eraser line/fill modes are UI modes but true vector fill/line erase is not fully implemented (pixel eraser still used).\n- Risk: AI actions are preset-based, not freeform drawing generation.\n- Risk: thrown-prop physics is basic and mostly updated during playback.\n- Suggestion: add per-action undo grouping and browser smoke tests for export/save/load/AI actions.'; }
    if(t.includes('suggest') || t.includes('what can you do') || t.includes('what can you animate')){
      return 'Real actions I can do now:\n- Create jump animation (real jump using AvA parabolic arc motion path)\n- Create punch / kick / walk / wave / bounce\n- Create dash (anticipation + snap path)\n- Create float / orbit / vibrate / ricochet / whip / settle motion-path animations\n- Apply AvA motion path to a raster layer (arc/bounce/dash/settle/whip/ricochet/orbit/figure8/jitter)\n- Add camera shake / impact flash / debris (AvA impact FX preview)\n- Change FPS (faster/slower)\n- Play/stop playback\n- Shape tween (Set Shape A then Shape Tween)\n- Set blend mode / motion blur / chroma on current layer\n- Help place text (select Text tool / set text)\n\nTry: "create a real jump animation 16 frames" or "apply arc motion path 16 frames"';
    }
    return null;
  }

  // One resilient request path for both chat and director mode: offline detection,
  // short timeout, one retry on transient/network failures, no client-side TDZ bugs.
  async function postChat(body, timeoutMs=15000){
    if(navigator.onLine===false) throw new Error('You are offline. Built-in local actions still work.');
    let last=null;
    for(let attempt=0;attempt<2;attempt++){
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),timeoutMs);
      try{
        const headers={'Content-Type':'application/json'};
        // Only send an Authorization header when a real key is present.
        // Sending "Bearer undefined/null/empty" caused the API to reject
        // requests even when a server-side GROQ_API_KEY was configured.
        if(groqApiKey && groqApiKey!=='undefined' && groqApiKey!=='null') headers.Authorization='Bearer '+groqApiKey;
        const r=await fetch('/api/chat',{
          method:'POST',
          headers,
          signal:controller.signal,
          body:JSON.stringify(body)
        });
        const data=await r.json().catch(()=>({}));
        if(!r.ok){
          const err=new Error(data?.error?.message||data?.error||('API error '+r.status));
          err.status=r.status; err.data=data;
          // 401 means bad/missing key: let caller prompt instead of spinning.
          if(r.status===401 || r.status===404 || r.status===501 || (r.status>=400 && r.status<500 && r.status!==408 && r.status!==429)){ err.noRetry=true; throw err; }
          last=err;
        } else return {r,data};
      }catch(e){
        if(location.protocol==='file:') throw new Error('Open this app via a local web server (for example `vercel dev`) instead of double-clicking the HTML file. /api/chat cannot run from file://.');
        if(e.name==='AbortError'){ const t=new Error('AI request timed out.'); t.status=504; last=t; }
        else { if(e.noRetry) throw e; last=e; }
      }finally{ clearTimeout(timer); }
      if(attempt===0 && !(last && (last.status===401 || last.noRetry))) await new Promise(r=>setTimeout(r,600));
    }
    throw last||new Error('Request failed');
  }

  async function ask(q){
    if(asking) return;
    let s=(q||'').trim(); if(!s){ addMsg('Please enter a message.'); return; }
    addMsg(s,'user'); input.value='';
    const localAction = tryLocalActionCommand(s);
    if(localAction){ addMsg(localAction,'bot'); remember(s,localAction); addSuggestions(suggestionsFor(s, localAction)); return; }
    asking=true;
    send.disabled=true;
    send.setAttribute('aria-busy','true');
    const pending = addMsg('Thinking...','bot');
    const body={
      message:s,
      history:history.slice(-10),
      actionSchema:{
        note:'Return JSON with {"reply":"...","actions":[...]} when user asks to create/generate/do animation actions. Actions are optional.',
        supported:['create_rig_layer','select_layer','add_frame','duplicate_frame','set_frame','set_fps','preset_animation','motion_path','keyframe_pose','interpolate_rig','camera_key','camera_clear','shake','flash','debris','add_window','add_popup','caption','play','stop']
      }
    };
    try{
      let res;
      try{ res=await postChat(body); }
      catch(e){
        if(e.status===401){
          // Missing/invalid/stale key: clear and prompt once.
          groqApiKey='';
          groqApiKey=(window.prompt('Enter your Groq API key for online AI (or configure GROQ_API_KEY in Vercel). The key stays in this tab only.')||'').trim();
          if(!groqApiKey){ pending.textContent='Online AI needs a Groq API key. Built-in local actions still work.'; return; }
          res=await postChat(body);
        } else throw e;
      }
      const {data}=res;
      let reply = (data && data.reply) ? String(data.reply) : '';
      let actions = Array.isArray(data?.actions) ? data.actions : null;
      if(!actions && reply){ try{ const j=JSON.parse(reply); if(j && typeof j==='object'){ if(Array.isArray(j.actions)) actions=j.actions; if(typeof j.reply==='string') reply=j.reply; } }catch(e){} }
      let actionReport='';
      if(actions && actions.length){
        try{ const results=runActions(actions); actionReport = "\n\nActions executed:\n- " + results.join('\n- '); }
        catch(e){ actionReport = "\n\nAction execution error: " + (e.message||e); }
      }
      const finalReply = (reply || localAnswer(s)) + actionReport;
      pending.textContent = finalReply;
      addSuggestions(suggestionsFor(s, finalReply));
      remember(s,finalReply);
    }catch(err){
      if(err && err.status===401) groqApiKey='';
      const fallback = localAnswer(s);
      pending.textContent = fallback + "\n\n(Online AI unavailable: " + (err && err.message ? err.message : 'request failed') + ". Using built-in local assistant.)";
      remember(s,fallback);
    }finally{
      asking=false;
      send.disabled=false;
      send.removeAttribute('aria-busy');
    }
  }

  window.generateDirectorPlan = async function(promptText){
    const call=async()=>{
      const {data}=await postChat({message:promptText,mode:'director_plan'},20000);
      return data;
    };
    let data;
    try{ data=await call(); }
    catch(e){
      if(e && e.status===401){
        groqApiKey='';
        groqApiKey=(window.prompt('Enter your Groq API key for AI Director (or configure GROQ_API_KEY in Vercel). The key stays in this tab only.')||'').trim();
        if(!groqApiKey) throw new Error('No Groq API key provided.');
        data=await call();
      } else throw e;
    }
    if(!data || !data.plan || !Array.isArray(data.plan.steps)) throw new Error('AI returned an invalid director plan.');
    return data.plan;
  };

  btn.onclick=()=>{panel.classList.toggle('show'); if(panel.classList.contains('show')){ input.focus(); if(!panel.dataset.init){ panel.dataset.init='1'; addMsg("Hi - I'm the Flipbook Studio AI assistant (QA + animation helper).\n\nI can:\n- Explain features and where to click\n- Check if a feature exists (and suggest workaround if not)\n- Review project/code behavior as QA\n- Create real rig animation actions (wave, punch, kick, jump, walk, bounce)\n\nTry: \"Create a real jump animation 16 frames\" or \"Create a punch animation\"."); addSuggestions([{label:'Jump action', action:'create a real jump animation 16 frames'},{label:'Punch action', action:'create a punch animation 16 frames'},{label:'Walk action', action:'create a walk animation 16 frames'}]); } } };
  close.onclick=()=>panel.classList.remove('show');
  addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.classList.contains('show')){panel.classList.remove('show');btn.focus()}});
  send.onclick=()=>ask(input.value);
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault(); ask(input.value);}});
  panel.querySelectorAll('#aiChips button[data-q]').forEach(b=>b.onclick=()=>ask(b.dataset.q));
  // chips are defined in HTML; keep them as quick action suggestions
})();
