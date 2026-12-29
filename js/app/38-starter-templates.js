/* Queue 40 pass 2: working Walk Cycle and Stickman Fight starter templates.
   - Walk Cycle: loop-ready 8-frame side-view walk (4 built-in walk poses x2) on a path backdrop.
   - Stickman Fight: 16-frame two-fighter exchange (guard, wind-up, punch, counter, flying kick,
     knockback) with a rooftop backdrop and a small impact-FX layer on contact frames.
   Both buttons use the same two-click "Replace project?" confirmation as the other starters.
   The module never runs while the studio is busy or a clip is playing. */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const WALK_FPS = 12;
  const FIGHT_FPS = 12;

  function notify(msg){ try{ if(typeof flash === 'function') flash(msg); }catch(_){ } }
  function copy(o){ try{ return rigCopy(o); }catch(_){ return JSON.parse(JSON.stringify(o)); } }
  function deep(o){ try{ return JSON.parse(JSON.stringify(o)); }catch(_){ return o; } }
  function makePoseSafe(name){
    try{ return copy(makePose(name)); }
    catch(_){ return copy(defRig(1)); }
  }
  function stylePose(pose, stroke, width){
    if(!pose) return pose;
    pose.stroke = stroke; pose.width = width; pose.head = 'solid';
    return pose;
  }
  function mirrorPoseX(pose, axisX){
    if(!pose || !pose.j) return pose;
    const ax = (axisX == null) ? pose.j.hip.x : axisX;
    for(const k in pose.j){ pose.j[k].x = 2 * ax - pose.j[k].x; }
    if(pose.facing) pose.facing = -pose.facing;
    return pose;
  }
  function shiftPose(pose, dx, dy){
    if(!pose || !pose.j) return pose;
    for(const k in pose.j){ pose.j[k].x += dx; pose.j[k].y += dy; }
    return pose;
  }
  function groundPose(pose, centerX, groundY){
    if(!pose || !pose.j) return pose;
    const dx = centerX - pose.j.hip.x;
    const feet = [pose.j.lFo, pose.j.rFo].filter(Boolean);
    const maxFoot = feet.length ? Math.max.apply(null, feet.map(p => p.y)) : groundY;
    return shiftPose(pose, dx, groundY - maxFoot);
  }
  function isBusy(){
    try{ if(typeof busy !== 'undefined' && busy) return true; }catch(_){ }
    try{ if(typeof playing !== 'undefined' && playing){ if(typeof stop === 'function') stop(); } }catch(_){ }
    return false;
  }
  function clearInteractionState(activeLayer){
    try{ if(typeof stopFx === 'function') stopFx(); }catch(_){ }
    try{ if(typeof clearTimeout === 'function' && typeof st !== 'undefined') clearTimeout(st); }catch(_){ }
    try{ if(typeof _saveTok !== 'undefined') _saveTok++; }catch(_){ }
    try{ if(typeof adt !== 'undefined' && Array.isArray(adt)) adt.forEach(clearTimeout); }catch(_){ }
    try{ if(window.__layerSel){ window.__layerSel.clear(); if(activeLayer != null) window.__layerSel.add(activeLayer); window.__layerSelAnchor = activeLayer; } }catch(_){ }
    try{ window.__selectedVersion = 0; }catch(_){ }
  }
  function finishTemplate(scene, activeLayer){
    SC = [scene]; si = 0;
    LM = scene.LM; frames = scene.frames;
    cur = { f: 0, l: activeLayer };
    hist = []; redo = []; try{ window.sel = null; }catch(_){ }
    bg = scene.bg || '#ffffff';
    const bgEl = $('bgc'); if(bgEl) bgEl.value = bg;
    const fpsEl = $('fps'); if(fpsEl) fpsEl.value = scene.fps;
    CAM = []; REF = null; CAPS = (scene.caps || []).map(k => ({ ...k }));
    MS = Array((typeof MN !== 'undefined' && MN.length) || 8).fill(null);
    FX = []; FLASHES = []; window._flashes = []; try{ window.TK = {}; }catch(_){ }
    try{ setAud(''); setAud2(''); setAud3(''); }catch(_){ }
    try{ if(window.__resetAudioMixUI) window.__resetAudioMixUI(); }catch(_){ }
    try{ if(window.__upgradeReset) window.__upgradeReset(); }catch(_){ }
    try{ if(typeof dismissEmptyHint === 'function') dismissEmptyHint(); }catch(_){ }
    try{ if(typeof fillSC === 'function') fillSC(); }catch(_){ }
    try{ if(typeof sync === 'function') sync(); }catch(_){ }
    try{ if(typeof render === 'function') render(); }catch(_){ }
  }
  function baseScene(name, LM, frames, bgColor, fps, extra){
    return Object.assign({
      n: name, LM, frames, bg: bgColor, fps,
      au: '', au2: '', au3: '', d1: 0, d2: 0, d3: 0,
      cam: [], cameraTimeline: [], layerTimeline: {},
      caps: [], fx: [], flashes: [], ref: null,
      mouth: Array(8).fill(null)
    }, extra || {});
  }

  /* ---------------- Walk Cycle ---------------- */
  function drawWalkBackdrop(ctx){
    const w = W, h = H, groundY = 408;
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#bfe4ff'); sky.addColorStop(0.62, '#e8f6ff'); sky.addColorStop(1, '#f8fdff');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    // sun
    ctx.save(); ctx.fillStyle = 'rgba(255,236,150,0.35)'; ctx.beginPath(); ctx.arc(788, 96, 58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(788, 96, 36, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // clouds
    const cloud = (x, y, s) => {
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.88)';
      [[0,0,1],[0.9,0.15,0.78],[1.8,0.02,0.9],[0.75,-0.35,0.7],[1.4,-0.28,0.62]].forEach(([dx,dy,r]) => {
        ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    };
    cloud(150, 92, 28); cloud(470, 70, 22); cloud(660, 140, 18);
    // hills
    ctx.fillStyle = '#8fc9a0'; ctx.beginPath(); ctx.moveTo(0, groundY);
    ctx.quadraticCurveTo(150, 250, 330, groundY); ctx.quadraticCurveTo(520, 230, 700, groundY);
    ctx.quadraticCurveTo(840, 270, w, groundY); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6fb487'; ctx.beginPath(); ctx.moveTo(0, groundY);
    ctx.quadraticCurveTo(210, 300, 430, groundY); ctx.quadraticCurveTo(650, 285, w, groundY);
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    // tree on the right
    ctx.save(); ctx.fillStyle = '#7a5230'; ctx.fillRect(858, 310, 16, 100);
    ctx.fillStyle = '#3f8f5a'; [[836,292,34],[878,280,38],[862,252,36],[896,314,28]].forEach(([x,y,r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
    // grass strip + path
    ctx.fillStyle = '#79bd69'; ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = '#eadfc8'; ctx.fillRect(0, groundY, w, 58);
    ctx.fillStyle = '#cdbf9f'; ctx.fillRect(0, groundY, w, 5);
    ctx.fillStyle = '#d8caab'; ctx.fillRect(0, groundY + 53, w, 5);
    // path dashes
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.setLineDash([34, 30]);
    ctx.beginPath(); ctx.moveTo(24, groundY + 29); ctx.lineTo(w - 24, groundY + 29); ctx.stroke(); ctx.restore();
    // grass tufts + flowers
    const tuft = (x, y, col) => {
      ctx.save(); ctx.strokeStyle = col || '#3d8f54'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y - 13); ctx.moveTo(x, y); ctx.lineTo(x + 1, y - 17);
      ctx.moveTo(x, y); ctx.lineTo(x + 7, y - 12); ctx.stroke(); ctx.restore();
    };
    [40, 112, 208, 292, 388, 476, 560, 652, 742, 822, 922].forEach((x, i) => tuft(x, groundY - 1 + (i % 2) * 2));
    [64, 246, 430, 610, 780, 906].forEach((x, i) => {
      ctx.fillStyle = i % 2 ? '#ffd166' : '#ff8fab'; ctx.beginPath(); ctx.arc(x, groundY + 72 + (i % 3) * 6, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff7cc'; ctx.beginPath(); ctx.arc(x, groundY + 72 + (i % 3) * 6, 2, 0, Math.PI * 2); ctx.fill();
    });
    // distance sign
    ctx.save(); ctx.fillStyle = '#8a6a48'; ctx.fillRect(74, groundY - 82, 8, 84);
    ctx.fillStyle = '#f3e7c8'; ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 3;
    ctx.fillRect(36, groundY - 104, 84, 32); ctx.strokeRect(36, groundY - 104, 84, 32);
    ctx.fillStyle = '#6b4f34'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('WALK', 78, groundY - 87); ctx.restore();
  }

  function buildWalk(){
    if(isBusy()) return false;
    clearInteractionState(1);
    setSize(960, 540);
    const groundY = 408;
    const poseNames = ['Walk Contact', 'Walk Pass', 'Walk Contact B', 'Walk Pass B'];
    const poses = poseNames.map(n => groundPose(stylePose(makePoseSafe(n), '#1f2937', 7), 480, groundY));
    const bgL = { n: 'Sky & Path', v: 1, o: 1, type: 'raster', blend: 'source-over', open: true };
    const rigL = { n: 'Walker', v: 1, o: 1, type: 'rig', blend: 'source-over', open: true, rig: copy(poses[0]), glow: 0, glowC: '#7df9ff' };
    const LMnew = [bgL, rigL];
    const fr = [];
    for(let i = 0; i < 8; i++){
      const p = copy(poses[i % 4]);
      p.stroke = '#1f2937'; p.width = 7; p.head = 'solid';
      fr.push({ h: 1, c: LMnew.map(() => mk()), rig: { 1: p }, v: {} });
    }
    // draw the held background on frame 0, then mark the BG layer as held
    drawWalkBackdrop(fr[0].c[0].getContext('2d'));
    bgL.s = true; bgL.sc = cloneC(fr[0].c[0]);
    const scene = baseScene('Walk Cycle', LMnew, fr, '#ffffff', WALK_FPS);
    finishTemplate(scene, 1);
    notify('Walk Cycle template ready (8 frames, 12 FPS, loop). Press Play to preview the walk.');
    return true;
  }

  /* ---------------- Stickman Fight ---------------- */
  function drawFightBackdrop(ctx){
    const w = W, h = H, groundY = 408;
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#111a2e'); sky.addColorStop(0.55, '#26365a'); sky.addColorStop(1, '#f08a5d');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    // moon + glow
    ctx.save(); ctx.fillStyle = 'rgba(255,244,214,0.18)'; ctx.beginPath(); ctx.arc(806, 92, 68, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff4d6'; ctx.beginPath(); ctx.arc(806, 92, 36, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // far skyline
    ctx.fillStyle = '#1c2944';
    const far = [[0,235,70,173],[62,205,54,203],[110,255,84,153],[188,188,62,220],[244,242,74,166],[312,214,58,194],[364,262,96,146],[454,226,64,182],[512,196,78,212],[584,252,58,156],[636,214,74,194],[704,244,62,164],[760,204,82,204],[836,236,58,172],[888,212,72,196]];
    far.forEach(([x,y,bw,bh]) => { ctx.fillRect(x, y, bw, bh); });
    // windows
    ctx.fillStyle = 'rgba(255,214,130,0.55)';
    far.forEach(([x,y,bw,bh], bi) => {
      for(let r = 0; r < 5; r++) for(let c = 0; c < 3; c++) {
        if(((bi * 7 + r * 3 + c * 5) % 4) === 0) continue;
        const wx = x + 10 + c * ((bw - 24) / 3), wy = y + 14 + r * 26;
        if(wy + 10 < groundY - 20) ctx.fillRect(wx, wy, Math.max(5, (bw - 36) / 3), 10);
      }
    });
    // rooftop floor
    ctx.fillStyle = '#202a3d'; ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = '#2f3c55'; ctx.fillRect(0, groundY, w, 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
    for(let x = -40; x < w + 80; x += 64){ ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 150, groundY + 8); ctx.stroke(); }
    for(let y = groundY + 28; y < h; y += 30){ ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    // ring ropes / posts
    ctx.save(); ctx.strokeStyle = '#d9b36c'; ctx.lineWidth = 5; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(0, groundY - 132); ctx.lineTo(w, groundY - 132); ctx.stroke();
    ctx.strokeStyle = 'rgba(217,179,108,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, groundY - 96); ctx.lineTo(w, groundY - 96); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.fillStyle = '#b8904f'; ctx.fillRect(20, groundY - 150, 14, 150); ctx.fillRect(w - 34, groundY - 150, 14, 150); ctx.restore();
    // vignette
    const vg = ctx.createRadialGradient(w/2, h/2, h*0.2, w/2, h/2, w*0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.36)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }
  function drawImpact(ctx, x, y, scale){
    ctx.save(); ctx.translate(x, y); ctx.scale(scale || 1, scale || 1);
    // soft glow
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 54);
    g.addColorStop(0, 'rgba(255,247,190,0.95)'); g.addColorStop(0.45, 'rgba(255,180,72,0.55)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2); ctx.fill();
    // starburst
    ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#e8590c'; ctx.lineWidth = 3; ctx.lineJoin = 'miter';
    ctx.beginPath();
    const pts = 10, outer = 46, inner = 17;
    for(let i = 0; i < pts * 2; i++){
      const a = (Math.PI * i) / pts - Math.PI / 2, r = (i % 2 === 0) ? outer : inner;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if(i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fffbe6'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    // impact sparks
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    [[-1.4,68],[-0.55,62],[0.35,66],[1.25,58],[2.2,50],[3.05,56]].forEach(([a, r]) => {
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * (outer + 8), Math.sin(a) * (outer + 8));
      ctx.lineTo(Math.cos(a) * (r + 22), Math.sin(a) * (r + 22)); ctx.stroke();
    });
    ctx.restore();
  }
  function buildStickFight(){
    if(isBusy()) return false;
    clearInteractionState(1);
    setSize(960, 540);
    const groundY = 408;
    const CX_L = 392, CX_R = 568;
    const COL_L = '#173b8f', COL_R = '#b42318';
    const seq = [
      ['Guard', 'Guard'], ['Guard', 'Guard'], ['Wind-Up', 'Guard'], ['Punch', 'Knockback'],
      ['Guard', 'Knockback'], ['Guard', 'Crouch'], ['Guard', 'Guard'], ['Guard', 'Wind-Up'],
      ['Knockback', 'Punch'], ['Knockback', 'Guard'], ['Crouch', 'Guard'], ['Guard', 'Guard'],
      ['Flying Kick', 'Guard'], ['Flying Kick', 'Knockback'], ['Guard', 'Knockback'], ['Guard', 'Guard']
    ];
    function poseFor(side, name){
      let p = makePoseSafe(name);
      if(side === 'R') mirrorPoseX(p, p.j.hip.x);
      stylePose(p, side === 'L' ? COL_L : COL_R, 8);
      return groundPose(p, side === 'L' ? CX_L : CX_R, groundY);
    }
    const poses = seq.map(([a, b]) => ({ L: poseFor('L', a), R: poseFor('R', b), names: [a, b] }));
    const bgL = { n: 'Rooftop Night', v: 1, o: 1, type: 'raster', blend: 'source-over', open: true };
    const rigL = { n: 'Fighter Blue', v: 1, o: 1, type: 'rig', blend: 'source-over', open: true, rig: copy(poses[0].L), glow: 0, glowC: '#7df9ff' };
    const rigR = { n: 'Fighter Red', v: 1, o: 1, type: 'rig', blend: 'source-over', open: true, rig: copy(poses[0].R), glow: 0, glowC: '#ff8a8a' };
    const fxL = { n: 'Impact FX', v: 1, o: 1, type: 'raster', blend: 'source-over', open: true };
    const LMnew = [bgL, rigL, rigR, fxL];
    const impacts = { 3: [516, 214, 1.0], 8: [444, 214, 1.0], 13: [522, 286, 1.08] };
    const fr = [];
    for(let i = 0; i < seq.length; i++){
      const f = { h: 1, c: LMnew.map(() => mk()), rig: { 1: copy(poses[i].L), 2: copy(poses[i].R) }, v: {} };
      if(impacts[i]) drawImpact(f.c[3].getContext('2d'), impacts[i][0], impacts[i][1], impacts[i][2]);
      fr.push(f);
    }
    drawFightBackdrop(fr[0].c[0].getContext('2d'));
    bgL.s = true; bgL.sc = cloneC(fr[0].c[0]);
    const scene = baseScene('Stickman Fight', LMnew, fr, '#111a2e', FIGHT_FPS);
    finishTemplate(scene, 1);
    notify('Stickman Fight template ready (16 frames, 12 FPS). Press Play to preview, or pose the fighters and add more.');
    return true;
  }

  function armConfirm(id, label, fn){
    const b = $(id);
    if(!b) return;
    b.onclick = () => {
      if(window.__procBlock && window.__procBlock()) return;
      if(b.dataset.a !== '1'){
        b.dataset.a = '1'; b.textContent = 'Replace project? Click again';
        setTimeout(() => { b.dataset.a = ''; b.textContent = label; }, 3000);
        return;
      }
      b.dataset.a = ''; b.textContent = label;
      try{ fn(); }catch(e){ console.warn('starter template failed', e); notify('Could not build starter template: ' + ((e && e.message) || e)); }
    };
  }

  armConfirm('tplWalk', 'Walk Cycle', buildWalk);
  armConfirm('tplStickman', 'Stickman Fight', buildStickFight);

  window.__starterTemplates = {
    list: [
      { id: 'tplWalk', name: 'Walk Cycle', frames: 8, fps: WALK_FPS, kind: 'walk' },
      { id: 'tplStickman', name: 'Stickman Fight', frames: 16, fps: FIGHT_FPS, kind: 'fight' }
    ],
    build: function(name){
      const k = String(name || '').toLowerCase();
      if(k === 'walk' || k === 'walkcycle' || k === 'walk-cycle' || k === 'tplwalk') return buildWalk();
      if(k === 'fight' || k === 'stickfight' || k === 'stick-fight' || k === 'stickman' || k === 'tplstickman') return buildStickFight();
      return false;
    },
    walk: buildWalk,
    stickFight: buildStickFight,
    poseNames: { walk: ['Walk Contact', 'Walk Pass', 'Walk Contact B', 'Walk Pass B'] }
  };
})();
