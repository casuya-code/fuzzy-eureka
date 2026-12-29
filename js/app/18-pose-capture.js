/* Pose capture (lazy AI). No model/network load until user clicks Load AI. */
(function(){
  'use strict';
  const btn = document.getElementById('poseCapBtn');
  const modal = document.getElementById('poseCapModal');
  if(!btn || !modal) return;

  const $id = (id)=>document.getElementById(id);
  const video = $id('poseCapVideo');
  const overlay = $id('poseCapOverlay');
  const preview = $id('poseCapPreview');
  const msg = $id('poseCapMsg');
  const countdownEl = $id('poseCapCountdown');
  const statusEl = $id('poseCapStatus');
  const ctxOv = overlay.getContext('2d');
  const ctxPrev = preview.getContext('2d');

  const state = {
    landmarker: null,
    vision: null,
    loading: null,
    stream: null,
    sourceKind: 'camera',
    sourceUrl: null,
    runningPreview: false,
    raf: 0,
    lastVideoTime: -1,
    lastPose: null,
    lastGoodPose: null,
    smoothed: null,
    recording: false,
    recordSamples: [],
    recordStartMs: 0,
    lastSampleMs: 0,
    _cancelCountdown: false,
    _countdownIv: null,
    _recordTimer: null,
    busy: false,
    aiRequested: false,
    lastMetrics: null,
    localAssets: null,
    lastPlan: null,
    lastCaptureLabel: null,
    qaResult: null,
  };

  function getQA(){
    try{ return (typeof window !== 'undefined' && window.AvaPoseCaptureQA) ? window.AvaPoseCaptureQA : null; }catch(e){ return null; }
  }
  function stageW(){ return (typeof W !== 'undefined' && W) ? W : 960; }
  function stageH(){ return (typeof H !== 'undefined' && H) ? H : 540; }
  function sourceAspect(){
    try{
      if(state.sourceKind === 'video' && video && video.videoWidth > 0 && video.videoHeight > 0) return video.videoWidth / video.videoHeight;
      if(state.sourceKind === 'image' && state.imageEl && state.imageEl.naturalWidth > 0 && state.imageEl.naturalHeight > 0) return state.imageEl.naturalWidth / state.imageEl.naturalHeight;
    }catch(e){}
    return stageW() / stageH();
  }
  function numVal(id, def){
    const el = $id(id);
    if(!el) return def;
    const v = parseFloat(el.value);
    return Number.isFinite(v) ? v : def;
  }
  function poseCollapsed(p){
    const QA = getQA();
    if(QA && QA.poseCollapsed) return QA.poseCollapsed(p, stageW(), stageH());
    if(!p || !p.j) return true;
    const n = p.j.neck, h = p.j.hip;
    if(!n || !h) return true;
    return Math.hypot(n.x - h.x, n.y - h.y) < Math.min(stageW(), stageH()) * 0.035;
  }

  function setStatus(text){ if(statusEl) statusEl.textContent = text; }
  function setMsg(text, kind){
    if(!msg) return;
    msg.textContent = text;
    msg.className = 'posecap-msg' + (kind==='err' ? ' err' : kind==='ok' ? ' ok' : '');
  }
  function setProgress(label, count, total){
    const t=$id('poseCapProgressText'), c=$id('poseCapProgressCount'), b=$id('poseCapProgressBar');
    const n=Math.max(0,count|0), d=Math.max(0,total|0);
    if(t) t.textContent = label || 'Idle';
    if(c) c.textContent = n + ' / ' + d;
    if(b) b.style.width = (d>0 ? Math.min(100,(n/d)*100) : 0) + '%';
  }
  function showModal(on){
    modal.classList.toggle('show', !!on);
    modal.setAttribute('aria-hidden', on ? 'false' : 'true');
    if(on){
      setMsg('Ready. Click Load AI, then start camera or upload a video/image.');
      setProgress('Idle',0,0);
      probeLocalAssets().then(()=>refreshQaUI());
    }
  }
  function ui(){
    const startRaw = numVal('poseCapStart', 0);
    const endEl = $id('poseCapEnd');
    const endRaw = endEl ? parseFloat(endEl.value) : NaN;
    return {
      source: $id('poseCapSource').value,
      fps: Math.max(4, Math.min(30, +$id('poseCapFps').value || 10)),
      maxSec: Math.max(1, Math.min(20, +$id('poseCapMax').value || 10)),
      smooth: Math.max(0, Math.min(.95, (+$id('poseCapSmooth').value||0)/100)),
      conf: Math.max(.1, Math.min(.95, (+$id('poseCapConf').value||45)/100)),
      mirror: !!$id('poseCapMirror').checked,
      insert: $id('poseCapInsert').value,
      autoKey: !!$id('poseCapAutoKey').checked,
      assetMode: $id('poseCapAssetMode') ? $id('poseCapAssetMode').value : 'auto',
      preset: $id('poseCapPreset') ? $id('poseCapPreset').value : 'full',
      anchor: $id('poseCapAnchor') ? $id('poseCapAnchor').value : 'center',
      scale: Math.max(0.4, Math.min(2.5, numVal('poseCapScale', 100) / 100)),
      startTime: Math.max(0, startRaw),
      endTime: Number.isFinite(endRaw) && endEl && endEl.value !== '' ? Math.max(0, endRaw) : null,
      frameStep: Math.max(1, Math.min(10, Math.round(numVal('poseCapStep', 1)))),
      seekTime: Math.max(0, numVal('poseCapSeek', 0)),
    };
  }

  function stopStream(){
    if(state.stream){
      try{ state.stream.getTracks().forEach(t=>t.stop()); }catch(e){}
      state.stream = null;
    }
    if(video){
      try{ video.pause(); }catch(e){}
      video.srcObject = null;
      // keep uploaded src if any for video/image mode; caller clears when needed
    }
  }

  function clearSourceUrl(){
    if(state.sourceUrl){
      try{ URL.revokeObjectURL(state.sourceUrl); }catch(e){}
      state.sourceUrl = null;
    }
  }

  function closeModal(){
    stopPreviewLoop();
    stopRecording(false);
    stopStream();
    clearSourceUrl();
    video.removeAttribute('src');
    video.load();
    ctxOv.clearRect(0,0,overlay.width,overlay.height);
    ctxPrev.clearRect(0,0,preview.width,preview.height);
    countdownEl.textContent='';
    countdownEl.classList.remove('show');
    state.recordSamples = [];
    state._cancelCountdown = false;
    showModal(false);
  }

  async function ensureLandmarker(){
    if(state.landmarker) return state.landmarker;
    if(state.loading) return state.loading;
    state.aiRequested = true;
    state.loading = (async()=>{
      setStatus('Loading AI...');
      setMsg('Loading AI model (on-device). First load may take a few seconds...');
      setProgress('Loading AI model', 0, 1);
      const QA = getQA();
      const mode = ui().assetMode;
      const sources = (QA && QA.assetSources) ? QA.assetSources(mode) : [
        { base:'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14', model:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task' },
        { base:'./js/vendor/mediapipe/wasm', model:'./js/vendor/mediapipe/pose_landmarker_lite.task', local:true }
      ];
      let vision=null, fileset=null, modelAssetPath=null, wasmBase=null, lastErr=null;
      const tried = [];
      for(const src of sources){
        try{
          tried.push(src.id || (src.local ? 'local' : 'cdn'));
          const bundleUrl = src.bundle || (src.local ? './js/vendor/mediapipe/vision_bundle.mjs' : (src.base + '/vision_bundle.mjs'));
          const wasmUrl = src.wasmBase || (src.local ? './js/vendor/mediapipe/wasm' : (src.base + '/wasm'));
          vision = await import(bundleUrl);
          fileset = await vision.FilesetResolver.forVisionTasks(wasmUrl);
          modelAssetPath = src.model;
          wasmBase = wasmUrl;
          if(vision && fileset) break;
        }catch(e){ lastErr=e; vision=null; fileset=null; }
      }
      if(!vision || !fileset) {
        const modeHint = mode === 'local' ? ' Local-only mode requires js/vendor/mediapipe assets served over http/localhost.' : ' Check internet/CDN access or local js/vendor/mediapipe files.';
        throw new Error((lastErr && lastErr.message ? lastErr.message : 'Could not load MediaPipe assets.') + modeHint);
      }
      state.vision = vision;
      state.modelAssetPath = modelAssetPath;
      state.wasmBase = wasmBase || ((modelAssetPath && modelAssetPath.startsWith('./js/vendor/')) ? './js/vendor/mediapipe/wasm' : 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
      const baseOpts = {
        baseOptions: {
          modelAssetPath: modelAssetPath,
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.4,
        minPosePresenceConfidence: 0.4,
        minTrackingConfidence: 0.4,
        outputSegmentationMasks: false
      };
      try{
        state.landmarker = await vision.PoseLandmarker.createFromOptions(fileset, baseOpts);
      }catch(e){
        // Fallback to CPU/WASM if GPU delegate is unavailable.
        baseOpts.baseOptions.delegate = 'CPU';
        state.landmarker = await vision.PoseLandmarker.createFromOptions(fileset, baseOpts);
      }
      setStatus('AI ready');
      setMsg('AI loaded' + (tried.length ? ' (' + tried.join(' → ') + ')' : '') + '. Start camera or upload a video/image, then Preview pose or Record.', 'ok');
      setProgress('AI ready', 1, 1);
      refreshQaUI();
      return state.landmarker;
    })();
    try{ return await state.loading; }
    finally{ if(!state.landmarker) { state.loading = null; setStatus('AI not loaded'); refreshQaUI(); } }
  }

  function activeRigLayer(){
    try{
      if(typeof isRig==='function' && isRig(cur.l)) return cur.l;
    }catch(e){}
    try{
      for(let i=(LM||[]).length-1;i>=0;i--) if(LM[i] && (LM[i].type==='rig'||LM[i].type==='bone') && LM[i].v!==0) return i;
      for(let i=(LM||[]).length-1;i>=0;i--) if(LM[i] && (LM[i].type==='rig'||LM[i].type==='bone')) return i;
    }catch(e){}
    return -1;
  }

  function ensureRigSelected(){
    let li = activeRigLayer();
    if(li < 0){
      const add = document.getElementById('lr');
      if(add && typeof add.click==='function'){
        try{ add.click(); }catch(e){}
        li = activeRigLayer();
      }
      if(li < 0){
        setMsg('No Rig layer found. Click +Rig first, then try pose capture again.', 'err');
        return -1;
      }
      setMsg('Created a Rig layer for pose capture.', 'ok');
    }
    if(cur.l !== li){ cur.l = li; try{ if(typeof buildLY==='function') buildLY(); }catch(e){} }
    return li;
  }

  function clonePose(p){
    if(typeof rigCopy==='function') return rigCopy(p);
    return JSON.parse(JSON.stringify(p));
  }
  function basePose(li, fi){
    try{
      const p = (typeof rigPoseFor==='function' ? rigPoseFor(fi, li) : null) || (LM[li] && LM[li].rig) || (typeof defRig==='function' ? defRig(1) : null);
      return p ? clonePose(p) : null;
    }catch(e){ return null; }
  }

  function lmXY(lms, idx, mirror){
    const p = lms && lms[idx];
    if(!p) return null;
    const x = mirror ? (1 - p.x) : p.x;
    return { x, y:p.y, v: (p.visibility!=null?p.visibility : (p.presence!=null?p.presence:1)) };
  }
  function lmRaw(lms, idx){
    const p = lms && lms[idx];
    if(!p) return null;
    return { x:p.x, y:p.y, v: (p.visibility!=null?p.visibility : (p.presence!=null?p.presence:1)) };
  }
  function mid(a,b){ if(!a||!b) return null; return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,v:Math.min(a.v||0,b.v||0)}; }

  function mapLandmarksToPose(lms, li, fi, opts){
    const QA = getQA();
    if(QA && QA.mapLandmarksToPose){
      const base = basePose(li, fi);
      const prev = (state.smoothed && state.smoothed._li === li) ? state.smoothed : null;
      const res = QA.mapLandmarksToPose(lms, base, Object.assign({}, opts, {
        li: li, W: stageW(), H: stageH(), prev: prev,
        aspect: (opts && opts.aspect) || sourceAspect()
      }));
      state.lastMetrics = res ? res.metrics : null;
      if(res && res.pose){
        state.smoothed = clonePose(res.pose); state.smoothed._li = li;
        state.lastGoodPose = clonePose(res.pose);
        return res.pose;
      }
      return null;
    }
    const conf = opts.conf;
    const pose = basePose(li, fi);
    if(!pose || !pose.j) return null;
    const J = pose.j;
    const get = (i)=>lmXY(lms,i,opts.mirror);
    const nose=get(0), lEar=get(7), rEar=get(8);
    const lSh=get(11), rSh=get(12), lEl=get(13), rEl=get(14), lWr=get(15), rWr=get(16);
    const lHip=get(23), rHip=get(24), lKn=get(25), rKn=get(26), lAn=get(27), rAn=get(28);
    const lHeel=get(29), rHeel=get(30), lFoot=get(31), rFoot=get(32);
    const lAnk = lAn || mid(lHeel,lFoot);
    const rAnk = rAn || mid(rHeel,rFoot);

    const neck = mid(lSh,rSh);
    const hipMid = mid(lHip,rHip);
    const head = (nose && (nose.v>=conf*0.6)) ? nose : mid(lEar,rEar) || nose;
    // Use shoulders/hips to estimate torso anchors.
    const src = {
      head,
      neck,
      hip: hipMid,
      spineCtrl: (neck&&hipMid) ? {x:neck.x*0.45 + hipMid.x*0.55, y:neck.y*0.45 + hipMid.y*0.55, v:Math.min(neck.v||0,hipMid.v||0)} : null,
      lSh, rSh,
      lEl, rEl,
      lHa: lWr, rHa: rWr,
      lKn, rKn,
      lFo: lAnk,
      rFo: rAnk,
    };
    // Need minimum body anchors.
    if(!src.neck || !src.hip || (src.neck.v||0) < conf*0.5 || (src.hip.v||0) < conf*0.5) return null;

    const srcHip = src.hip;
    const srcNeck = src.neck;
    const srcTorso = Math.hypot(srcNeck.x-srcHip.x, srcNeck.y-srcHip.y);
    if(!Number.isFinite(srcTorso) || srcTorso < 0.015) return null;
    // Reference torso from default/base pose.
    const refHip = J.hip || {x:W/2,y:H*0.48};
    const refNeck = J.neck || {x:W/2,y:H*0.31};
    const refTorso = Math.max(1, Math.hypot(refNeck.x-refHip.x, refNeck.y-refHip.y));
    const scale = Math.max(0.35, Math.min(3.5, refTorso / srcTorso));
    const tx = refHip.x - srcHip.x * scale;
    const ty = refHip.y - srcHip.y * scale;

    const out = clonePose(pose);
    out.pins = out.pins || null;
    // Keep existing stretch/pole/prop/style.

    const smooth = opts.smooth;
    const prev = state.smoothed && state.smoothed._li===li ? state.smoothed : null;

    let good=0;
    for(const k of Object.keys(src)){
      const spt = src[k];
      const dst0 = (out.j[k] ? {x:out.j[k].x, y:out.j[k].y} : null);
      if(!spt || (spt.v||0) < conf || !dst0){
        // Low confidence: hold previous good smoothed pose; if none, keep base but mark incomplete.
        if(prev && prev.j && prev.j[k]) out.j[k] = {x:prev.j[k].x, y:prev.j[k].y};
        continue;
      }
      let x = spt.x * scale + tx;
      let y = spt.y * scale + ty;
      x = Math.max(-W*0.2, Math.min(W*1.2, x));
      y = Math.max(-H*0.2, Math.min(H*1.2, y));
      if(prev && prev.j && prev.j[k]){
        x = prev.j[k].x + (x - prev.j[k].x) * (1 - smooth);
        y = prev.j[k].y + (y - prev.j[k].y) * (1 - smooth);
      }
      out.j[k] = {x, y};
      good++;
    }
    // Avoid Frankenstein mixes when too little was detected and we have no previous mapped pose.
    if(good < 4 && !prev) return null;

    // If head missing but neck exists, place head above neck by ref distance.
    if((!src.head || (src.head.v||0) < conf) && out.j.neck && out.j.head){
      const refHead = (basePose(li,fi).j.head);
      const refNeck2 = (basePose(li,fi).j.neck);
      if(refHead && refNeck2 && prev && prev.j && prev.j.head){ /* keep smoothed */ }
      else if(refHead && refNeck2){ out.j.head = {x: out.j.neck.x + (refHead.x-refNeck2.x), y: out.j.neck.y + (refHead.y-refNeck2.y)}; }
    }

    // Stabilize shoulders/hips a bit from anchors when one side is weak.
    if(src.lSh && (src.lSh.v||0) < conf && prev && prev.j && prev.j.lSh) out.j.lSh = {x:prev.j.lSh.x,y:prev.j.lSh.y};
    if(src.rSh && (src.rSh.v||0) < conf && prev && prev.j && prev.j.rSh) out.j.rSh = {x:prev.j.rSh.x,y:prev.j.rSh.y};
    if(src.hip && (src.hip.v||0) < conf && prev && prev.j && prev.j.hip) out.j.hip = {x:prev.j.hip.x,y:prev.j.hip.y};

    if(poseCollapsed(out)) return null;
    out._li = li;
    state.smoothed = clonePose(out);
    state.smoothed._li = li;
    state.lastGoodPose = clonePose(out);
    return out;
  }

  function drawPreviewPose(pose, label){
    const Wc = preview.width, Hc = preview.height;
    ctxPrev.clearRect(0,0,Wc,Hc);
    ctxPrev.fillStyle = '#0b1017';
    ctxPrev.fillRect(0,0,Wc,Hc);
    // stage frame
    ctxPrev.strokeStyle = 'rgba(255,255,255,.08)';
    ctxPrev.strokeRect(1,1,Wc-2,Hc-2);
    if(!pose){
      ctxPrev.fillStyle = '#9aa7b5';
      ctxPrev.font = '14px sans-serif';
      ctxPrev.fillText('No pose detected yet.', 16, 28);
      return;
    }
    ctxPrev.save();
    const sx = Wc / (typeof W!=='undefined'?W:960);
    const sy = Hc / (typeof H!=='undefined'?H:540);
    ctxPrev.scale(sx, sy);
    try{ if(typeof drawRig==='function') drawRig(ctxPrev, pose, {alpha:1}); }catch(e){
      // minimal fallback
      ctxPrev.strokeStyle = '#7df9ff'; ctxPrev.lineWidth = 4;
      const j=pose.j||{}; const p2=(a,b)=>{ if(j[a]&&j[b]){ ctxPrev.beginPath(); ctxPrev.moveTo(j[a].x,j[a].y); ctxPrev.lineTo(j[b].x,j[b].y); ctxPrev.stroke(); } };
      p2('head','neck'); p2('neck','hip'); p2('neck','lSh'); p2('lSh','lEl'); p2('lEl','lHa'); p2('neck','rSh'); p2('rSh','rEl'); p2('rEl','rHa'); p2('hip','lKn'); p2('lKn','lFo'); p2('hip','rKn'); p2('rKn','rFo');
    }
    ctxPrev.restore();
    if(label){
      ctxPrev.fillStyle = 'rgba(0,0,0,.45)';
      ctxPrev.fillRect(8,8,Math.min(Wc-16, Math.max(220, label.length * 7 + 20)),24);
      ctxPrev.fillStyle = '#eaf2fb';
      ctxPrev.font = '12px sans-serif';
      ctxPrev.fillText(label, 14, 24);
    }
  }

  function drawOverlay(result){
    ctxOv.clearRect(0,0,overlay.width,overlay.height);
    if(!result || !result.landmarks || !result.landmarks[0]) return;
    const lms = result.landmarks[0];
    const Wc = overlay.width, Hc = overlay.height;
    ctxOv.save();
    ctxOv.strokeStyle = 'rgba(120,220,255,.85)';
    ctxOv.fillStyle = 'rgba(255,210,80,.95)';
    ctxOv.lineWidth = 2;
    const pairs = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[0,11],[0,12]];
    const P=(i)=>{ const p=lms[i]; if(!p) return null; return {x:p.x*Wc, y:p.y*Hc, v:(p.visibility!=null?p.visibility:1)}; };
    for(const [a,b] of pairs){ const A=P(a),B=P(b); if(!A||!B||A.v<0.2||B.v<0.2) continue; ctxOv.beginPath(); ctxOv.moveTo(A.x,A.y); ctxOv.lineTo(B.x,B.y); ctxOv.stroke(); }
    for(let i=0;i<lms.length;i++){ const A=P(i); if(!A||A.v<0.2) continue; ctxOv.beginPath(); ctxOv.arc(A.x,A.y,2.5,0,Math.PI*2); ctxOv.fill(); }
    ctxOv.restore();
  }

  async function detectCurrentPose(){
    const landmarker = state.landmarker;
    if(!landmarker) throw new Error('AI not loaded yet.');
    const li = ensureRigSelected();
    if(li < 0) return null;
    // Ensure video has data.
    if(video.readyState < 2) {
      await new Promise((res,rej)=>{ const t=setTimeout(()=>{cleanup(); rej(new Error('Video is not ready.'));},4000); function done(){cleanup();res();} function cleanup(){clearTimeout(t); video.removeEventListener('loadeddata',done); video.removeEventListener('error',fail);} function fail(){cleanup();rej(new Error('Video failed to load.'));} video.addEventListener('loadeddata',done,{once:true}); video.addEventListener('error',fail,{once:true}); });
    }
    const now = performance.now();
    let result = null;
    try{
      // VIDEO mode expects milliseconds timestamp.
      result = landmarker.detectForVideo(video, now);
    }catch(e){
      // Some browsers/models can throw if timestamp isn't increasing; retry with nudged time.
      result = landmarker.detectForVideo(video, now + 1);
    }
    drawOverlay(result);
    const lms = result && result.landmarks && result.landmarks[0];
    if(!lms) {
      state.lastMetrics = { confidence: 0, good: 0, total: 14, missing: [], warnings: ['No person detected.'] };
      drawPreviewPose(state.lastGoodPose, 'No person detected (holding last pose)');
      return state.lastGoodPose;
    }
    const cfg = ui();
    const pose = mapLandmarksToPose(lms, li, cur.f|0, cfg);
    let finalPose = pose || state.lastGoodPose;
    if(finalPose && $id('poseCapFitAfter') && $id('poseCapFitAfter').checked){
      finalPose = fitPoseToStage(finalPose, cfg);
      state.lastGoodPose = clonePose(finalPose);
      state.smoothed = clonePose(finalPose); state.smoothed._li = li;
    }
    state.lastPose = finalPose || state.lastPose;
    const m = state.lastMetrics;
    const confPct = m ? Math.round((m.confidence || 0) * 100) : 0;
    const label = pose
      ? ('Pose detected · ' + confPct + '%' + (m && m.warnings && m.warnings.length ? ' · ' + m.warnings[0].slice(0, 46) : ''))
      : ('Low confidence (holding last pose)' + (m && m.warnings && m.warnings.length ? ' · ' + m.warnings[0].slice(0, 46) : ''));
    if(m) setStatus('AI ready · pose ' + confPct + '%' + (m.warnings && m.warnings.length ? ' · ' + m.warnings[0] : ''));
    drawPreviewPose(finalPose, label);
    return finalPose;
  }

  function stopPreviewLoop(){ state.runningPreview=false; if(state.raf){ cancelAnimationFrame(state.raf); state.raf=0; } }
  async function startPreviewLoop(){
    if(state.runningPreview) return;
    state.runningPreview = true;
    const tick = async()=>{
      if(!state.runningPreview) return;
      try{
        if(state.landmarker && video && !video.paused && video.readyState>=2 && !state.recording){
          // Throttle to ~12fps.
          const t = video.currentTime;
          if(Math.abs(t - state.lastVideoTime) > 0.06){ state.lastVideoTime = t; await detectCurrentPose(); }
        }
      }catch(e){ /* keep loop alive */ }
      state.raf = requestAnimationFrame(tick);
    };
    state.raf = requestAnimationFrame(tick);
  }

  async function startCamera(){
    try{
      if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Camera is not available in this browser/context.');
      stopPreviewLoop();
      stopStream();
      clearSourceUrl();
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode:'user', width:{ideal:960}, height:{ideal:540} }, audio:false });
      state.stream = stream;
      state.sourceKind = 'camera';
      if($id('poseCapSource')) $id('poseCapSource').value = 'camera';
      state.lastGoodPose = null; state.smoothed = null; state.lastMetrics = null; state.lastPlan = null;
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      setMsg('Camera started. Click Load AI if needed, then Preview pose or Record.', 'ok');
      refreshQaUI();
      await startPreviewLoop();
    }catch(e){
      const name = e && e.name || '';
      if(name==='NotAllowedError' || name==='PermissionDeniedError') setMsg('Camera permission denied. Allow camera access, or use Upload video/image.', 'err');
      else if(name==='NotFoundError') setMsg('No camera was found on this device.', 'err');
      else setMsg('Could not start camera: ' + ((e&&e.message)||e), 'err');
    }
  }

  async function loadUpload(file){
    if(!file) return;
    stopPreviewLoop();
    stopStream();
    clearSourceUrl();
    state.lastGoodPose = null; state.smoothed = null; state.lastMetrics = null; state.lastPlan = null; state.imageEl = null;
    const url = URL.createObjectURL(file);
    state.sourceUrl = url;
    const isImage = /^image\//.test(file.type) || /\.(png|jpg|jpeg|webp|gif)$/i.test(file.name||'');
    state.sourceKind = isImage ? 'image' : 'video';
    $id('poseCapSource').value = state.sourceKind;
    if(isImage){
      // Show image through a hidden video-like path by drawing onto overlay/preview via an Image element.
      const img = new Image();
      img.onload = async()=>{
        // draw image onto a temp canvas and feed by setting video to a blob URL won't work; instead keep image in state.
        state.imageEl = img;
        // Fit overlay/preview aspect.
        overlay.width = 480; overlay.height = 270; preview.width = 480; preview.height = 270;
        ctxOv.clearRect(0,0,overlay.width,overlay.height);
        // draw source image on overlay as reference background
        const r = Math.min(overlay.width/img.width, overlay.height/img.height);
        const dw = img.width*r, dh = img.height*r;
        ctxOv.drawImage(img, (overlay.width-dw)/2, (overlay.height-dh)/2, dw, dh);
        setMsg('Image loaded. Click Load AI, then Preview pose or Apply frame.', 'ok');
        refreshQaUI();
      };
      img.onerror = ()=>setMsg('Could not load that image.', 'err');
      img.src = url;
    } else {
      state.imageEl = null;
      video.srcObject = null;
      video.src = url;
      video.muted = true;
      video.playsInline = true;
      await new Promise((res,rej)=>{ const ok=()=>{cleanup();res();}; const bad=()=>{cleanup();rej(new Error('Video failed to load.'));}; function cleanup(){video.removeEventListener('loadedmetadata',ok); video.removeEventListener('error',bad);} video.addEventListener('loadedmetadata',ok,{once:true}); video.addEventListener('error',bad,{once:true}); });
      try{ await video.play(); video.pause(); video.currentTime = 0; }catch(e){}
      const seekEl = $id('poseCapSeek');
      if(seekEl && video.duration) seekEl.max = String(Math.round(video.duration * 100) / 100);
      setMsg('Video loaded (' + (video.duration ? video.duration.toFixed(2) + 's' : 'duration unknown') + '). Set range/step, then Preview pose or Record.', 'ok');
      refreshQaUI();
      await startPreviewLoop();
    }
  }

  async function detectImagePose(){
    const landmarker = state.landmarker;
    if(!landmarker) throw new Error('AI not loaded yet.');
    const li = ensureRigSelected();
    if(li < 0) return null;
    const img = state.imageEl;
    if(!img) throw new Error('No image loaded.');
    // For image mode use IMAGE running mode by recreating landmarker if needed.
    if(!state.imageLandmarker){
      const vision = state.vision;
      const fileset = await vision.FilesetResolver.forVisionTasks((state.wasmBase && state.wasmBase.includes('/wasm')) ? state.wasmBase : (state.wasmBase ? state.wasmBase + '/wasm' : 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm')).catch(async()=>{ return await vision.FilesetResolver.forVisionTasks('./js/vendor/mediapipe/wasm'); });
      const modelAssetPath = state.modelAssetPath || 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
      const baseOpts = { baseOptions:{ modelAssetPath, delegate:'GPU' }, runningMode:'IMAGE', numPoses:1, outputSegmentationMasks:false };
      try{ state.imageLandmarker = await vision.PoseLandmarker.createFromOptions(fileset, baseOpts); }
      catch(e){ baseOpts.baseOptions.delegate='CPU'; state.imageLandmarker = await vision.PoseLandmarker.createFromOptions(fileset, baseOpts); }
    }
    // draw image into overlay for reference
    const Wc=overlay.width,Hc=overlay.height; ctxOv.clearRect(0,0,Wc,Hc);
    const r = Math.min(Wc/img.width, Hc/img.height); const dw=img.width*r, dh=img.height*r; const dx=(Wc-dw)/2, dy=(Hc-dh)/2;
    ctxOv.drawImage(img,dx,dy,dw,dh);
    let result = null;
    try{ result = state.imageLandmarker.detect(img); }
    catch(e){ result = state.imageLandmarker.detect(img, performance.now()); }
    // remap overlay landmarks drawing to the fitted image rect
    const lms = result && result.landmarks && result.landmarks[0];
    // custom overlay
    if(lms){
      ctxOv.save(); ctxOv.strokeStyle='rgba(120,220,255,.85)'; ctxOv.fillStyle='rgba(255,210,80,.95)'; ctxOv.lineWidth=2;
      const pairs = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[0,11],[0,12]];
      const P=(i)=>{ const p=lms[i]; if(!p) return null; return {x:dx+p.x*dw, y:dy+p.y*dh, v:(p.visibility!=null?p.visibility:1)}; };
      for(const [a,b] of pairs){ const A=P(a),B=P(b); if(!A||!B||A.v<0.2||B.v<0.2) continue; ctxOv.beginPath(); ctxOv.moveTo(A.x,A.y); ctxOv.lineTo(B.x,B.y); ctxOv.stroke(); }
      for(let i=0;i<lms.length;i++){ const A=P(i); if(!A||A.v<0.2) continue; ctxOv.beginPath(); ctxOv.arc(A.x,A.y,2.5,0,Math.PI*2); ctxOv.fill(); }
      ctxOv.restore();
    }
    if(!lms){
      state.lastMetrics = { confidence: 0, good: 0, total: 14, missing: [], warnings: ['No person detected.'] };
      drawPreviewPose(state.lastGoodPose,'No person detected');
      return state.lastGoodPose;
    }
    const cfg = ui();
    const pose = mapLandmarksToPose(lms, li, cur.f|0, cfg);
    let finalPose = pose || state.lastGoodPose;
    if(finalPose && $id('poseCapFitAfter') && $id('poseCapFitAfter').checked){
      finalPose = fitPoseToStage(finalPose, cfg);
      state.lastGoodPose = clonePose(finalPose);
      state.smoothed = clonePose(finalPose); state.smoothed._li = li;
    }
    const m = state.lastMetrics;
    const confPct = m ? Math.round((m.confidence || 0) * 100) : 0;
    const label = pose
      ? ('Pose detected · ' + confPct + '%' + (m && m.warnings && m.warnings.length ? ' · ' + m.warnings[0].slice(0, 46) : ''))
      : ('Low confidence (holding last pose)' + (m && m.warnings && m.warnings.length ? ' · ' + m.warnings[0].slice(0, 46) : ''));
    if(m) setStatus('AI ready · pose ' + confPct + '%' + (m.warnings && m.warnings.length ? ' · ' + m.warnings[0] : ''));
    drawPreviewPose(finalPose, label);
    state.lastPose = finalPose || state.lastPose;
    return finalPose;
  }
  async function previewPose(){
    try{
      await ensureLandmarker();
      if($id('poseCapSource').value === 'image' || state.sourceKind==='image') return await detectImagePose();
      if(video.readyState < 2) throw new Error('Start camera or upload a video first.');
      return await detectCurrentPose();
    }catch(e){ setMsg('Preview failed: ' + ((e&&e.message)||e), 'err'); return null; }
  }

  function applyPoseToFrame(fi, li, pose){
    if(!pose) return false;
    if(typeof setRigPose !== 'function') throw new Error('Rig pose API not available.');
    setRigPose(fi, li, clonePose(pose));
    try{ if(LM[li]) LM[li].rig = clonePose(pose); }catch(e){}
    return true;
  }

  async function applyCurrentFrame(advance){
    try{
      if(window.__procBlock && window.__procBlock()) return;
      if(typeof busy!=='undefined' && busy){ setMsg('Studio is busy. Try again when the current task finishes.', 'err'); return; } if(typeof playing!=='undefined' && playing){ try{ if(typeof stop==='function') stop(); }catch(e){} }
      const li = ensureRigSelected();
      if(li < 0) return;
      const pose = state.lastGoodPose || await previewPose();
      if(!pose || poseCollapsed(pose)){ setMsg('No reliable pose to apply yet. Make sure the full body is visible, then Preview pose.', 'err'); return; }
      const f = cur.f|0;
      const wsBefore = (typeof window.__wsBefore==='function') ? window.__wsBefore() : null;
      applyPoseToFrame(f, li, pose);
      const applyLabel = 'AI pose apply (frame ' + (f+1) + ')';
      try{ if(wsBefore && typeof window.__wsCommit==='function') window.__wsCommit(wsBefore, applyLabel); }catch(e){}
      state.lastApplyLabel = applyLabel;
      if(advance){
        const nf = Math.min(((typeof FLEN!=='undefined'?FLEN:1)|0) - 1, f + 1);
        if(nf !== f){ try{ if(typeof go==='function') go(nf); else { cur.f=nf; if(typeof render==='function') render(0); } }catch(e){ cur.f=nf; } }
      }
      try{ if(typeof sync==='function') sync(); }catch(e){}
      try{ if(typeof render==='function') render(0); }catch(e){}
      try{ if(typeof save==='function') save(); }catch(e){}
      setMsg('Applied pose to frame ' + (f+1) + (advance ? '. Moved to next frame.' : '.') + ' Undo: ' + applyLabel + '.', 'ok');
    }catch(e){ setMsg('Apply failed: ' + ((e&&e.message)||e), 'err'); }
  }

  function countDown(n){
    return new Promise(resolve=>{
      let v=n;
      countdownEl.textContent = String(v);
      countdownEl.classList.add('show');
      const iv = setInterval(()=>{
        if(!state.recording && state._cancelCountdown){ clearInterval(iv); countdownEl.classList.remove('show'); countdownEl.textContent=''; resolve(false); return; }
        v--;
        if(v<=0){ clearInterval(iv); countdownEl.textContent='Go'; setTimeout(()=>{ countdownEl.classList.remove('show'); countdownEl.textContent=''; resolve(true); }, 350); }
        else countdownEl.textContent = String(v);
      }, 700);
      state._countdownIv = iv;
    });
  }

  function stopRecording(apply){
    state.recording = false;
    if(state._recordTimer){ clearTimeout(state._recordTimer); state._recordTimer=null; }
    if(apply) return finalizeRecording();
  }

  async function finalizeRecording(samplesOverride){
    const sourceSamples = (Array.isArray(samplesOverride) && samplesOverride.length) ? samplesOverride.slice() : state.recordSamples.slice();
    if(!sourceSamples.length){ setMsg('No samples recorded.', 'err'); return null; }
    const li = ensureRigSelected();
    if(li < 0) return null;
    state.recordSamples = [];
    const cfg = ui();
    // "Key every sample" unchecked: apply only the final sample as one key.
    const samples = cfg.autoKey ? sourceSamples : [sourceSamples[sourceSamples.length - 1]];
    const start = cfg.insert==='end' ? (frames.length) : (cur.f|0);
    const tlBefore = (typeof window.__captureTimeline==='function') ? window.__captureTimeline() : null;
    const wsBefore = (typeof window.__wsBefore==='function') ? window.__wsBefore() : null;

    // Ensure enough frames exist.
    const neededEnd = start + samples.length;
    while(frames.length < neededEnd){
      const cloneFrom = Math.max(0, frames.length-1);
      if(typeof window.__timelineFramesInsert==='function'){
        window.__timelineFramesInsert(frames.length, 1, cloneFrom);
      } else {
        // minimal fallback
        const src = frames[cloneFrom];
        frames.push(typeof clone==='function' ? clone(src) : JSON.parse(JSON.stringify(src)));
      }
    }
    // Apply samples
    for(let i=0;i<samples.length;i++){
      const fi = start + i;
      if(!frames[fi]) break;
      applyPoseToFrame(fi, li, samples[i]);
    }
    try{ if(typeof window.__commitTimelineScene==='function') window.__commitTimelineScene(); }catch(e){}
    const tlAfter = (typeof window.__captureTimeline==='function') ? window.__captureTimeline() : null;
    const QA = getQA();
    const label = (QA && QA.buildHistoryLabel)
      ? QA.buildHistoryLabel(samples.length, { fps: cfg.fps, source: state.sourceKind })
      : 'AI pose capture';
    state.lastCaptureLabel = label;
    // Workspace history restores rig keyframes (timeline snapshots only cover layer/camera tracks).
    let wsCommitted = false;
    try{ if(wsBefore && typeof window.__wsCommit==='function') wsCommitted = !!window.__wsCommit(wsBefore, label); }catch(e){}
    try{ if(!wsCommitted && typeof window.__pushTimelineHistory==='function' && tlBefore) window.__pushTimelineHistory(tlBefore, tlAfter, label); }catch(e){}
    try{ if(typeof sync==='function') sync(); }catch(e){}
    try{ if(typeof go==='function') go(start); else { cur.f = start; if(typeof render==='function') render(0); } }catch(e){}
    try{ if(typeof save==='function') save(); }catch(e){}
    setProgress('Recorded', sourceSamples.length, sourceSamples.length);
    setMsg('Recorded ' + samples.length + ' pose keyframe' + (samples.length===1?'':'s') + ' starting at frame ' + (start+1)
      + (cfg.autoKey ? '' : ' (Key every sample off: final sample only)')
      + '. Undo: ' + label + '.', 'ok');
    refreshQaUI();
    return { applied: samples.length, samples: sourceSamples.length, start: start, label: label };
  }

  async function seekVideo(time){
    return new Promise((resolve,reject)=>{
      const t = Math.max(0, Math.min(time, Math.max(0,(video.duration||time))));
      const done = ()=>{ cleanup(); resolve(); };
      const fail = (e)=>{ cleanup(); reject(e||new Error('Video seek failed.')); };
      const cleanup = ()=>{ video.removeEventListener('seeked',done); video.removeEventListener('error',fail); clearTimeout(timer); };
      const timer = setTimeout(()=>fail(new Error('Video seek timed out.')), 4000);
      video.addEventListener('seeked', done, {once:true});
      video.addEventListener('error', fail, {once:true});
      try{ video.currentTime = t; }catch(e){ cleanup(); reject(e); }
    });
  }

  async function recordTake(){
    try{
      if(state.recording) return;
      if(window.__procBlock && window.__procBlock()) return;
      if(typeof busy!=='undefined' && busy){ setMsg('Studio is busy. Try again when the current task finishes.', 'err'); return; } if(typeof playing!=='undefined' && playing){ try{ if(typeof stop==='function') stop(); }catch(e){} }
      await ensureLandmarker();
      const li = ensureRigSelected();
      if(li < 0) return;
      if($id('poseCapSource').value === 'image' || state.sourceKind==='image'){
        const pose = await detectImagePose();
        if(pose){ state.recordSamples=[clonePose(pose)]; await finalizeRecording(); }
        return;
      }
      if(video.readyState < 2) throw new Error('Start camera or upload a video first.');
      state.recordSamples = [];
      state.lastGoodPose = state.lastGoodPose || basePose(li, cur.f|0);
      state.smoothed = null;
      setMsg('Recording starts after countdown...');
      state._cancelCountdown = false;
      setBusyUI(true);
      state.recording = true; // marks countdown as active for cancel
      const goAhead = await countDown(3);
      state._countdownIv = null;
      if(!goAhead || state._cancelCountdown){ state.recording=false; setBusyUI(false); setProgress('Cancelled',0,0); setMsg('Recording cancelled.'); return; }
      const cfg = ui();
      const QA = getQA();
      const plan = (QA && QA.buildSamplePlan)
        ? QA.buildSamplePlan({
            sourceKind: state.sourceKind,
            fps: cfg.fps, maxSec: cfg.maxSec, frameStep: cfg.frameStep,
            startTime: cfg.startTime, endTime: cfg.endTime,
            duration: video.duration || 0,
            startFrame: cfg.insert === 'end' ? frames.length : (cur.f | 0)
          })
        : { fps: cfg.fps, effectiveFps: cfg.fps, maxSec: cfg.maxSec, step: 1, sampleCount: Math.max(1, Math.round(cfg.maxSec * cfg.fps)), times: [], warnings: [] };
      state.lastPlan = plan;
      const fps = plan.fps || cfg.fps;
      const total = Math.max(1, plan.sampleCount || 1);
      const warnText = (plan.warnings && plan.warnings.length) ? ' · ' + plan.warnings.join(' ') : '';
      let count = 0;
      setMsg('Recording... (' + total + ' samples · ' + fps + ' fps' + (plan.step > 1 ? ' · step ' + plan.step : '') + ')' + warnText, 'ok');
      setProgress('Recording', 0, total);

      if(state.sourceKind === 'video'){
        // Deterministic sampling: seek per timestamp from the QA sample plan.
        try{ video.pause(); }catch(e){}
        const times = (plan.times && plan.times.length) ? plan.times.slice() : [plan.startTime || 0];
        const n = times.length;
        for(let i=0;i<n;i++){
          if(!state.recording) break;
          const t = times[i];
          try{ await seekVideo(t); }catch(e){ break; }
          const pose = await detectCurrentPose();
          if(pose) state.recordSamples.push(clonePose(pose));
          else if(state.lastGoodPose) state.recordSamples.push(clonePose(state.lastGoodPose));
          count = i + 1;
          setMsg('Recording... ' + count + '/' + n + ' samples @ ' + t.toFixed(2) + 's' + warnText, 'ok');
          setProgress('Recording (video)', count, n);
          await new Promise(r=>setTimeout(r, 10));
        }
        state.recording = false;
        setBusyUI(false);
        if(count>0) await finalizeRecording(); else { setProgress('No samples',0,0); setMsg('No samples recorded.' + warnText, 'err'); }
        return;
      }

      // Webcam: sample in real time.
      try{ await video.play(); }catch(e){}
      const interval = Math.max(60, Math.round(1000/(plan.effectiveFps || fps)));
      const step = async()=>{
        if(!state.recording) return;
        try{
          const pose = await detectCurrentPose();
          if(pose) state.recordSamples.push(clonePose(pose));
          else if(state.lastGoodPose) state.recordSamples.push(clonePose(state.lastGoodPose));
          count++;
          setMsg('Recording... ' + count + '/' + total + ' samples' + warnText, 'ok');
          setProgress('Recording (camera)', count, total);
          if(count >= total){
            state.recording = false;
            setBusyUI(false);
            await finalizeRecording();
            return;
          }
        }catch(e){ /* continue */ }
        state._recordTimer = setTimeout(step, interval);
      };
      state._recordTimer = setTimeout(step, interval);
    }catch(e){ state.recording=false; setBusyUI(false); setMsg('Record failed: ' + ((e&&e.message)||e), 'err'); }
  }

  async function stopAction(){
    if(state._countdownIv){ clearInterval(state._countdownIv); state._countdownIv=null; }
    state._cancelCountdown = true;
    if(state.recording){
      const had = state.recordSamples.length;
      state.recording = false;
      if(state._recordTimer){ clearTimeout(state._recordTimer); state._recordTimer=null; }
      if(state.sourceKind==='video'){ try{ video.pause(); }catch(e){} }
      countdownEl.classList.remove('show'); countdownEl.textContent='';
      setBusyUI(false);
      if(had>0){ await finalizeRecording(); }
      else { setProgress('Stopped',0,0); setMsg('Recording stopped.'); }
      return;
    }
    countdownEl.classList.remove('show'); countdownEl.textContent='';
    setBusyUI(false);
    if(state.sourceKind==='video'){ try{ video.pause(); }catch(e){} }
    setMsg('Stopped.');
  }

  function fitPoseToStage(pose, opts){
    const QA = getQA();
    const cfg = ui();
    const fitOpts = Object.assign({
      W: stageW(), H: stageH(),
      preset: cfg.preset, anchor: cfg.anchor, scale: cfg.scale
    }, opts || {});
    if(QA && QA.fitPoseToStage) return QA.fitPoseToStage(pose, fitOpts);
    if(!pose || !pose.j) return pose;
    const p = clonePose(pose);
    const j=p.j;
    const keys=Object.keys(j).filter(k=>j[k] && Number.isFinite(j[k].x) && Number.isFinite(j[k].y));
    if(!keys.length) return p;
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const k of keys){ const pt=j[k]; if(pt.x<minX)minX=pt.x; if(pt.y<minY)minY=pt.y; if(pt.x>maxX)maxX=pt.x; if(pt.y>maxY)maxY=pt.y; }
    const bw=Math.max(1,maxX-minX), bh=Math.max(1,maxY-minY);
    const targetH = stageH()*0.62;
    const s = Math.max(0.4, Math.min(2.5, targetH/bh)) * fitOpts.scale;
    const cx=(minX+maxX)/2, cy=(minY+maxY)/2;
    const tx = (stageW()*0.5 - cx) * s;
    const ty = (stageH()*0.52 - cy) * s;
    for(const k of keys){ j[k] = { x:(j[k].x-cx)*s + cx + tx, y:(j[k].y-cy)*s + cy + ty }; }
    return p;
  }

  function fitCurrentPose(){
    const src = state.lastGoodPose || state.smoothed;
    if(!src){ setMsg('No pose to fit yet. Preview or record first.', 'err'); return; }
    const cfg = ui();
    const fitted = fitPoseToStage(src);
    state.lastGoodPose = fitted;
    state.smoothed = clonePose(fitted);
    state.smoothed._li = activeRigLayer();
    drawPreviewPose(fitted, 'Fitted · ' + cfg.preset + ' / ' + cfg.anchor + ' / ' + Math.round(cfg.scale * 100) + '%');
    setMsg('Pose fitted (' + cfg.preset + ', anchor ' + cfg.anchor + ', ' + Math.round(cfg.scale * 100) + '%). You can Apply frame or Record from this base.', 'ok');
    refreshQaUI();
  }

  async function seekPreview(){
    const QA = getQA();
    const cfg = ui();
    if(!video || !video.src || state.sourceKind !== 'video'){
      setMsg('Preview seek needs an uploaded video loaded.', 'err');
      return null;
    }
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    if(duration <= 0){ setMsg('Video duration is not ready yet.', 'err'); return null; }
    const target = QA && QA.clampSeekTime ? QA.clampSeekTime(cfg.seekTime, duration) : Math.max(0, Math.min(duration, cfg.seekTime));
    try{
      await seekVideo(target);
      const seekEl = $id('poseCapSeek');
      if(seekEl) seekEl.value = String(Math.round(target * 100) / 100);
      if(state.landmarker){
        const pose = await previewPose();
        setMsg('Seeked to ' + target.toFixed(2) + 's' + (pose ? ' · pose refreshed.' : ' · no reliable pose.'), pose ? 'ok' : '');
        return { time: target, pose: pose };
      }
      drawPreviewPose(state.lastGoodPose, 'Seeked to ' + target.toFixed(2) + 's (Load AI to preview)');
      setMsg('Seeked to ' + target.toFixed(2) + 's. Click Load AI, then Preview pose.', 'ok');
      return { time: target, pose: null };
    }catch(e){
      setMsg('Seek failed: ' + ((e && e.message) || e), 'err');
      return null;
    }
  }

  async function probeLocalAssets(){
    const QA = getQA();
    if(!QA || !QA.MEDIAPIPE_LOCAL) return null;
    if(typeof location !== 'undefined' && location.protocol === 'file:'){
      state.localAssets = null;
      return null;
    }
    try{
      if(typeof fetch !== 'function'){ state.localAssets = null; return null; }
      const files = QA.MEDIAPIPE_LOCAL.files || [];
      const results = await Promise.all(files.map(function (url) {
        return fetch(url, { method: 'HEAD' }).then(function (r) { return !!r && r.ok; }).catch(function () { return false; });
      }));
      state.localAssets = results.length > 0 && results.every(Boolean);
      return state.localAssets;
    }catch(e){ state.localAssets = null; return null; }
  }

  function qaEnv(){
    const QA = getQA();
    const cfg = ui();
    const uiSource = $id('poseCapSource') ? $id('poseCapSource').value : state.sourceKind;
    const plan = (QA && QA.buildSamplePlan) ? QA.buildSamplePlan({
      sourceKind: uiSource === 'image' ? 'image' : (uiSource === 'video' ? 'video' : 'camera'),
      fps: cfg.fps, maxSec: cfg.maxSec, frameStep: cfg.frameStep,
      startTime: cfg.startTime, endTime: cfg.endTime,
      duration: (video && Number.isFinite(video.duration) ? video.duration : 0),
      startFrame: cfg.insert === 'end' ? frames.length : (cur.f | 0)
    }) : null;
    state.lastPlan = plan;
    const secure = (typeof isSecureContext !== 'undefined') ? !!isSecureContext
      : (typeof location !== 'undefined' && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1'));
    return {
      aiRequested: state.aiRequested,
      landmarkerLoaded: !!state.landmarker,
      localAvailable: state.localAssets,
      isFileProtocol: (typeof location !== 'undefined' && location.protocol === 'file:'),
      protocol: (typeof location !== 'undefined' ? location.protocol : ''),
      cameraSecure: secure,
      sourceKind: uiSource,
      sourceReady: uiSource === 'image' ? !!state.imageEl
        : (uiSource === 'video' ? !!(video && video.src && video.readyState >= 1) : !!state.stream),
      hasPose: !!state.lastGoodPose,
      confidence: state.lastMetrics ? state.lastMetrics.confidence : (state.lastGoodPose ? 1 : 0),
      warnings: state.lastMetrics ? state.lastMetrics.warnings : [],
      planWarnings: plan ? plan.warnings : [],
      planSummary: plan ? (plan.sampleCount + ' samples · ' + plan.effectiveFps + ' fps · step ' + plan.step) : ''
    };
  }

  function renderDeviceQa(){
    const QA = getQA();
    const host = $id('poseCapDeviceQa');
    if(!host || !QA || !QA.REAL_DEVICE_QA) return;
    if(host.childElementCount) return;
    for(const item of QA.REAL_DEVICE_QA){
      const row = document.createElement('label');
      row.className = 'posecap-device-row';
      row.dataset.qaId = item.id;
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'posecap-device-cb';
      const span = document.createElement('span');
      span.textContent = item.label;
      row.appendChild(cb); row.appendChild(span);
      host.appendChild(row);
    }
  }

  function refreshQaUI(){
    const QA = getQA();
    renderDeviceQa();
    const list = $id('poseCapQaList');
    const summary = $id('poseCapQaSummary');
    const est = $id('poseCapEstimate');
    if(!QA || !QA.qaChecklist){
      if(summary) summary.textContent = 'QA helpers not loaded.';
      return;
    }
    const env = qaEnv();
    const res = QA.qaChecklist(env);
    state.qaResult = res;
    if(list){
      list.textContent = '';
      for(const it of res.items){
        const row = document.createElement('div');
        row.className = 'posecap-qa-row ' + it.status;
        row.dataset.qaId = it.id;
        row.textContent = '[' + it.status.toUpperCase() + '] ' + it.label + (it.detail ? ' — ' + it.detail : '');
        list.appendChild(row);
      }
    }
    if(summary) summary.textContent = res.passed + ' pass · ' + res.warned + ' warn · ' + res.skipped + ' skip';
    if(est){
      const plan = state.lastPlan;
      est.textContent = plan
        ? ('Plan: ' + plan.sampleCount + ' sample' + (plan.sampleCount === 1 ? '' : 's') + ' @ ' + plan.effectiveFps + ' fps · step ' + plan.step
            + (plan.source === 'video' ? ' · range ' + plan.startTime.toFixed(2) + '–' + plan.endTime.toFixed(2) + 's' : '')
            + (plan.warnings.length ? ' · ⚠ ' + plan.warnings.join(' ') : ''))
        : '';
      est.className = 'posecap-estimate' + (plan && plan.warnings.length ? ' warn' : '');
    }
  }

  async function runQaChecklist(){
    await probeLocalAssets();
    refreshQaUI();
    const res = state.qaResult;
    if(res) setMsg('QA checklist: ' + res.passed + ' pass, ' + res.warned + ' warn, ' + res.skipped + ' skip.'
      + (res.warned ? ' Review warnings in QA checklist.' : ' No blocking warnings.'), res.warned ? '' : 'ok');
    return res;
  }

  async function copyPoseJson(){
    const src = state.lastGoodPose;
    if(!src){ setMsg('No pose JSON yet. Preview or record first.', 'err'); return; }
    const text = JSON.stringify(src, null, 2);
    try{ await navigator.clipboard.writeText(text); setMsg('Pose JSON copied to clipboard.', 'ok'); }
    catch(e){ setMsg('Could not copy to clipboard. Use Download JSON instead.', 'err'); }
  }

  function downloadPoseJson(){
    const src = state.lastGoodPose;
    if(!src){ setMsg('No pose JSON yet. Preview or record first.', 'err'); return; }
    const blob = new Blob([JSON.stringify(src, null, 2)], {type:'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'pose-capture.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
    setMsg('Downloaded pose JSON.', 'ok');
  }

  // Wiring
  btn.addEventListener('click', ()=>{
    try{
      if(window.__procBlock && window.__procBlock()) return;
      showModal(true);
    }catch(e){ setMsg('Could not open pose capture: '+((e&&e.message)||e), 'err'); }
  });
  $id('poseCapClose').addEventListener('click', closeModal);
  modal.addEventListener('click', (e)=>{ if(e.target===modal) closeModal(); });
  window.addEventListener('keydown', (e)=>{ if(e.key==='Escape' && modal.classList.contains('show')) closeModal(); });

  $id('poseCapLoad').addEventListener('click', async()=>{ try{ await ensureLandmarker(); }catch(e){ const fileHint=(location&&location.protocol==='file:')?'\n\nTip: you opened this as file://. Run a local server (python -m http.server 8080) and open via http://localhost:8080/.':''; setMsg('AI load failed: '+((e&&e.message)||e)+'\n\nCheck internet/CDN access or local js/vendor/mediapipe files, or switch asset mode.'+fileHint, 'err'); setStatus('AI load failed'); refreshQaUI(); } });
  $id('poseCapCam').addEventListener('click', startCamera);
  $id('poseCapStopCam').addEventListener('click', ()=>{ stopPreviewLoop(); stopStream(); setMsg('Camera stopped.'); });
  $id('poseCapUploadBtn').addEventListener('click', ()=>$id('poseCapFile').click());
  $id('poseCapFile').addEventListener('change', (e)=>{ const f=e.target.files && e.target.files[0]; e.target.value=''; loadUpload(f); });
  $id('poseCapPreviewFrame').addEventListener('click', previewPose);
  $id('poseCapApply').addEventListener('click', ()=>applyCurrentFrame(false));
  const applyNextBtn = $id('poseCapApplyNext');
  if(applyNextBtn) applyNextBtn.addEventListener('click', ()=>applyCurrentFrame(true));
  $id('poseCapRecord').addEventListener('click', recordTake);
  $id('poseCapStop').addEventListener('click', stopAction);
  $id('poseCapFit').addEventListener('click', fitCurrentPose);
  $id('poseCapCopyJson').addEventListener('click', copyPoseJson);
  $id('poseCapDlJson').addEventListener('click', downloadPoseJson);
  const seekBtn = $id('poseCapSeekBtn');
  if(seekBtn) seekBtn.addEventListener('click', seekPreview);
  const runQaBtn = $id('poseCapRunQa');
  if(runQaBtn) runQaBtn.addEventListener('click', ()=>{ runQaChecklist(); });
  const assetModeEl = $id('poseCapAssetMode');
  if(assetModeEl) assetModeEl.addEventListener('change', ()=>{
    const v = assetModeEl.value;
    const QA = getQA();
    setMsg('MediaPipe asset mode: ' + ((QA && QA.assetModeLabel) ? QA.assetModeLabel(v) : v)
      + (v === 'local' ? ' — requires js/vendor/mediapipe served over http/localhost.' : '.'), v === 'local' && location && location.protocol === 'file:' ? 'err' : '');
    probeLocalAssets().then(()=>refreshQaUI());
  });
  // Live estimate / QA refresh on any control change.
  const qaControls = ['poseCapSource','poseCapFps','poseCapMax','poseCapSmooth','poseCapConf','poseCapMirror','poseCapInsert','poseCapAutoKey',
    'poseCapAssetMode','poseCapPreset','poseCapAnchor','poseCapScale','poseCapStart','poseCapEnd','poseCapStep','poseCapSeek','poseCapFitAfter'];
  let qaTimer = 0;
  const scheduleQa = ()=>{ if(qaTimer) clearTimeout(qaTimer); qaTimer = setTimeout(()=>{ qaTimer = 0; refreshQaUI(); }, 30); };
  for(const id of qaControls){ const el = $id(id); if(el){ el.addEventListener('change', scheduleQa); el.addEventListener('input', scheduleQa); } }
  const resetBtn = document.createElement('button');
  resetBtn.type='button'; resetBtn.id='poseCapResetSmooth'; resetBtn.textContent='Reset smoothing';
  $id('poseCapStop').insertAdjacentElement('afterend', resetBtn);
  resetBtn.addEventListener('click', ()=>{ state.smoothed=null; setMsg('Smoothing reset. Next detected pose will snap fresh.', 'ok'); });


  function setBusyUI(on){
    ['poseCapPreviewFrame','poseCapApply','poseCapApplyNext','poseCapRecord','poseCapLoad','poseCapCam','poseCapUploadBtn','poseCapResetSmooth','poseCapFit','poseCapCopyJson','poseCapDlJson','poseCapSeekBtn','poseCapRunQa'].forEach(id=>{ const el=$id(id); if(el) el.disabled = !!on; });
  }

  function applyMirrorUI(){
    const m = !!$id('poseCapMirror').checked;
    const t = m ? 'scaleX(-1)' : 'none';
    video.style.transform = t;
    overlay.style.transform = t;
  }
  $id('poseCapMirror').addEventListener('change', ()=>{ applyMirrorUI(); });
  applyMirrorUI();

  $id('poseCapSource').addEventListener('change', ()=>{
    const v=$id('poseCapSource').value;
    if(v==='camera') setMsg('Camera mode selected. Click Start camera.');
    else if(v==='video') setMsg('Video mode selected. Upload a video file.');
    else setMsg('Image mode selected. Upload an image file.');
  });

  // Expose for debug/testing.
  function computePlan(override){
    const cfg = Object.assign(ui(), override || {});
    const QA = getQA();
    if(!QA || !QA.buildSamplePlan) return null;
    const uiSource = $id('poseCapSource') ? $id('poseCapSource').value : state.sourceKind;
    const sourceKind = override && override.sourceKind ? override.sourceKind : uiSource;
    const plan = QA.buildSamplePlan({
      sourceKind: sourceKind === 'image' ? 'image' : (sourceKind === 'video' ? 'video' : 'camera'),
      fps: cfg.fps, maxSec: cfg.maxSec, frameStep: cfg.frameStep,
      startTime: cfg.startTime, endTime: cfg.endTime,
      duration: (video && Number.isFinite(video.duration) ? video.duration : 0) || (override && override.duration) || 0,
      startFrame: cfg.insert === 'end' ? frames.length : (cur.f | 0)
    });
    state.lastPlan = plan;
    return plan;
  }

  function injectLandmarks(lms, opts){
    opts = opts || {};
    const li = opts.li != null ? opts.li : ensureRigSelected();
    if(li < 0) return null;
    const cfg = Object.assign(ui(), opts);
    const pose = mapLandmarksToPose(lms, li, cur.f | 0, cfg);
    let finalPose = pose || state.lastGoodPose;
    if(finalPose && opts.fit){
      finalPose = fitPoseToStage(finalPose, cfg);
      state.lastGoodPose = clonePose(finalPose);
      state.smoothed = clonePose(finalPose); state.smoothed._li = li;
    }
    state.lastPose = finalPose || state.lastPose;
    const m = state.lastMetrics;
    const label = pose
      ? ('Pose detected · ' + Math.round((m ? m.confidence : 0) * 100) + '%' + (m && m.warnings && m.warnings.length ? ' · ' + m.warnings[0].slice(0, 46) : ''))
      : ('Low confidence (holding last pose)' + (m && m.warnings && m.warnings.length ? ' · ' + m.warnings[0].slice(0, 46) : ''));
    drawPreviewPose(finalPose, label);
    refreshQaUI();
    return { pose: finalPose, metrics: m, accepted: !!pose };
  }

  renderDeviceQa();
  refreshQaUI();
  window.__poseCapture = {
    open: () => showModal(true), close: closeModal, state,
    runQa: runQaChecklist, getEnv: qaEnv, plan: computePlan,
    injectLandmarks: injectLandmarks,
    applySamples: (samples) => finalizeRecording(samples),
    seekPreview: seekPreview, fitCurrentPose: fitCurrentPose,
    loadVideoFile: (file) => { if(!file) return false; loadUpload(file); return true; },
    mapLandmarks: (lms, opts) => {
      const li = ensureRigSelected();
      if(li < 0) return null;
      return mapLandmarksToPose(lms, li, cur.f | 0, Object.assign(ui(), opts || {}));
    }
  };
})();
