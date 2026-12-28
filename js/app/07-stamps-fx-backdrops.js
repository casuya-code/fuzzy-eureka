/* Glow UI */
function syncGlowUI(){
  const m=LM[cur.l]||{};
  const g=+m.glow||0;
  const on = (m.glowOn === undefined) ? (g>0) : !!m.glowOn;
  const b=$('glowToggle'); if(b){ b.textContent = on ? 'Glow ON' : 'Glow OFF'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on?'true':'false'); }
}
window.__syncGlowUI=syncGlowUI;
$('glowI').oninput=e=>{ if(window.__procBlock&&window.__procBlock()){ const m=LM[cur.l]; if(m){ const gi=$('glowI'); if(gi) gi.value=String(+m.glow||0); } return; } const m=LM[cur.l]; if(!m) return; m.glow=+e.target.value||0; if(m.glow>0) m.glowOn=true; else m.glowOn=false; if(window.__fxStackSyncLegacy)window.__fxStackSyncLegacy(m,'glow'); syncGlowUI(); render(); frames.forEach((_,k)=>thumb(k)); save();};
$('glowC').oninput=e=>{ if(window.__procBlock&&window.__procBlock()){ const m=LM[cur.l]; if(m){ const gc=$('glowC'); if(gc) gc.value=m.glowC||'#7df9ff'; } return; } const m=LM[cur.l]; if(!m) return; m.glowC=e.target.value; if(window.__fxStackSyncLegacy)window.__fxStackSyncLegacy(m,'glow'); render(); frames.forEach((_,k)=>thumb(k)); save();};
const _glowToggle=$('glowToggle'); if(_glowToggle) _glowToggle.onclick=()=>{
  if(window.__procBlock&&window.__procBlock()) return;
  const m=LM[cur.l]; if(!m) return;
  const g=+m.glow||0;
  const on = (m.glowOn === undefined) ? (g>0) : !!m.glowOn;
  if(on){ m.glowOn=false; }
  else { m.glowOn=true; if(g<=0){ m.glow=18; const gi=$('glowI'); if(gi) gi.value=18; } }
  if(window.__fxStackSyncLegacy)window.__fxStackSyncLegacy(m,'glow');
  syncGlowUI(); render(); frames.forEach((_,k)=>thumb(k)); save();
};

/* FPS presets */
$('fps12').onclick=()=>{$('fps').value=12;$('fps').dispatchEvent(new Event('change'));};
$('fps24').onclick=()=>{$('fps').value=24;$('fps').dispatchEvent(new Event('change'));};

/* Impact shake / flash */
let FLASHES=[]; // {f,color}
function drawFlash(c,fi=cur.f,flashes=(SC[si]&&SC[si].flashes)||FLASHES){
  const list=(flashes||[]);
  const f = (typeof fi==='number' && isFinite(fi)) ? fi : (typeof cur!=='undefined'&&cur?cur.f:0);
  // Support float frame sampling: flash appears when playback time is within the flash frame hold.
  const hit=list.find(x=>{
    const xf=+x.f;
    if(!Number.isFinite(xf)) return false;
    if(Math.abs(xf-f) < 0.0001) return true;
    if(f>=xf && f < xf+0.999999){
      // If integer frame index matches, allow float inside that frame.
      return Math.floor(f)===Math.floor(xf);
    }
    return false;
  });
  if(hit){c.save();c.globalAlpha=0.28;c.fillStyle=hit.c||'#ffffff';c.fillRect(0,0,W,H);c.restore();}
}
function roundRect(ctx,x,y,w,h,r){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function addWindowAt(x=W*0.55,y=H*0.38,w=320,h=200,title='Window'){
  if(window.__procBlock&&window.__procBlock())return;if(pre())return;  const L=LM[cur.l]; if(!L||L.lock||L.s) return flash('Pick an unlocked drawing layer');
  commit(); const s=lay().getContext('2d'); const K=Math.min(W,H)/540;
  const ww=Math.max(120,w*K), hh=Math.max(90,h*K), rx=x-ww/2, ry=y-hh/2, r=10*K;
  s.save();
  s.shadowColor='rgba(0,0,0,.35)'; s.shadowBlur=18*K; s.shadowOffsetY=6*K;
  s.fillStyle='rgba(24,28,36,0.94)'; s.strokeStyle='rgba(255,255,255,0.22)'; s.lineWidth=2*K;
  roundRect(s,rx,ry,ww,hh,r); s.fill(); s.shadowColor='transparent'; s.stroke();
  s.save(); roundRect(s,rx,ry,ww,30*K,r); s.clip(); s.fillStyle='rgba(255,255,255,0.08)'; s.fillRect(rx,ry,ww,30*K); s.restore();
  const dots=['#ff5f57','#febc2e','#28c840']; dots.forEach((c,i)=>{ s.beginPath(); s.fillStyle=c; s.arc(rx+16*K+i*16*K, ry+15*K, 5*K, 0, Math.PI*2); s.fill(); });
  s.fillStyle='#e6ebf0'; s.font=`${12*K}px "IBM Plex Sans",system-ui,sans-serif`; s.textBaseline='middle'; s.fillText(String(title||'Window'), rx+68*K, ry+15*K);
  s.strokeStyle='rgba(255,255,255,0.10)'; s.lineWidth=1*K; s.strokeRect(rx+10*K, ry+40*K, ww-20*K, hh-50*K);
  s.restore(); save(); render();
}
function addPopupAt(x=W*0.52,y=H*0.42,w=280,h=140,title='Error',message='Something went wrong.'){
  if(window.__procBlock&&window.__procBlock())return;if(pre())return;  const L=LM[cur.l]; if(!L||L.lock||L.s) return flash('Pick an unlocked drawing layer');
  commit(); const s=lay().getContext('2d'); const K=Math.min(W,H)/540;
  const ww=Math.max(180,w*K), hh=Math.max(110,h*K), rx=x-ww/2, ry=y-hh/2, r=10*K;
  s.save();
  s.shadowColor='rgba(0,0,0,.35)'; s.shadowBlur=18*K; s.shadowOffsetY=6*K;
  s.fillStyle='rgba(36,30,32,0.96)'; s.strokeStyle='rgba(255,120,120,0.35)'; s.lineWidth=2*K;
  roundRect(s,rx,ry,ww,hh,r); s.fill(); s.shadowColor='transparent'; s.stroke();
  s.save(); roundRect(s,rx,ry,ww,28*K,r); s.clip(); s.fillStyle='rgba(255,90,90,0.18)'; s.fillRect(rx,ry,ww,28*K); s.restore();
  s.fillStyle='#ffd7d7'; s.font=`${12*K}px "IBM Plex Sans",system-ui,sans-serif`; s.textBaseline='middle'; s.fillText(String(title||'Error'), rx+14*K, ry+14*K);
  s.fillStyle='#fff'; s.font=`${13*K}px "IBM Plex Sans",system-ui,sans-serif`; s.fillText(String(message||'Something went wrong.'), rx+16*K, ry+58*K);
  // button
  const bw=72*K,bh=26*K,bx=rx+ww-bw-16*K,by=ry+hh-bh-14*K;
  s.fillStyle='#3a3f46'; s.strokeStyle='rgba(255,255,255,.2)'; roundRect(s,bx,by,bw,bh,6*K); s.fill(); s.stroke();
  s.fillStyle='#fff'; s.font=`${12*K}px "IBM Plex Sans",system-ui,sans-serif`; s.textAlign='center'; s.textBaseline='middle'; s.fillText('OK', bx+bw/2, by+bh/2+1);
  s.restore(); save(); render();
}
$('addWin').onclick=()=>addWindowAt();
$('addPopup').onclick=()=>addPopupAt();
$('shake').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(pre())return; const base=camAt(cur.f)||{x:W/2,y:H/2,z:1};const mag=Math.max(8,Math.round(Math.min(W,H)*0.012));
  const seq=[{dx:-mag,dy:0},{dx:mag,dy:0},{dx:0,dy:0}];
  for(let i=0;i<seq.length;i++){const fi=cur.f+i; while(frames.length<=fi)frames.push(newFrame());
    const k={f:fi,x:base.x+seq[i].dx,y:base.y+seq[i].dy,z:base.z}; CAM=CAM.filter(q=>q.f!=fi); CAM.push(k);
  }
  CAM.sort((a,b)=>a.f-b.f); buildTL();
  try{ if(window.AvAEngine && !window._avaFx) window._avaFx=new window.AvAEngine.AvAImpactFX(); if(window._avaFx){ window._avaFx.triggerImpact(W/2,H*0.72,16,'#0f172a'); } }catch(e){}
  render();save();flash('Impact shake added (3 frames)');};
$('flashBtn').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(pre())return; if(!SC[si].flashes)SC[si].flashes=[]; SC[si].flashes.push({f:cur.f,c:(LM[cur.l]&&LM[cur.l].glowC)||'#ffffff'}); FLASHES=SC[si].flashes; save(); flash('Impact flash added at frame '+(cur.f+1)); render();};

/* Debris burst */
let debrisAngle=0; let debrisSpread=Math.PI/2; // direction and spread in radians (UI shows degrees)
$('dda').oninput=e=>{const v=parseFloat(e.target.value); debrisAngle=(Number.isFinite(v)?v:0)*Math.PI/180};
$('dds').oninput=e=>{const v=parseFloat(e.target.value); debrisSpread=(Number.isFinite(v)?v:90)*Math.PI/180};
$('debris').onclick=()=>{if(window.__procBlock&&window.__procBlock())return;if(pre())return; const L=cur.l; if(isRig(L))return flash('Select a raster layer for debris');
  const styleSel=$('debrisStyle'); const style=styleSel?styleSel.value:'shards';
  const n=12+Math.floor(Math.random()*4);
  const cxp=W/2, cyp=H/2; const base=clone(frames[cur.f]); const punchAng=debrisAngle||0; const spread=debrisSpread||Math.PI/4;
  const col = (LM[L] && (LM[L].glowC||color)) || color || '#ffcc66';
  const sparkCol = (LM[L] && (LM[L].glowC || color)) || color || '#ffd966';
  const totalFrames = 8;
  // precompute sparks
  const sparks=[];
  if(style==='sparks' || style==='mixed'){
    const sn = style==='mixed' ? 14 : 20;
    for(let k=0;k<sn;k++){
      const a = punchAng + (Math.random()-0.5)*spread + (Math.random()-0.5)*0.35;
      const spd = 18 + Math.random()*28;
      sparks.push({x:cxp,y:cyp,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd - (4+Math.random()*6),life:6+Math.floor(Math.random()*3),w:1.2+Math.random()*1.8});
    }
  }
  for(let i=0;i<totalFrames;i++){const fi=cur.f+i; if(fi>=frames.length)frames.push(clone(base)); const fr=frames[fi]; const ctx=fr.c[L].getContext('2d');
    if(style==='shards' || style==='mixed'){
      ctx.save(); ctx.fillStyle=col||'#888';
      const shardN = style==='mixed' ? Math.max(6, Math.floor(n*0.7)) : n;
      for(let k=0;k<shardN;k++){const baseAng=(k/shardN)*Math.PI*2 + (k%2?0.2:-0.2); const directionAng=punchAng + (Math.random()-0.5)*spread; const sp=18+i*14 + (k%3)*4; const gx=Math.cos(directionAng)*20; const gy=Math.sin(directionAng)*20; const x=cxp+Math.cos(baseAng)*sp + gx; const y=cyp+Math.sin(baseAng)*sp*0.7 + gy; const s=6+(k%4)*3; ctx.globalAlpha=Math.max(0,1-i*0.12); ctx.translate(x,y); ctx.rotate(directionAng+i*0.3); ctx.fillRect(-s/2,-s/2,s,s*(0.5+(k%3)*0.3)); ctx.setTransform(1,0,0,1,0,0);} 
      ctx.restore();
    }
    if(style==='sparks' || style==='mixed'){
      ctx.save();
      ctx.globalCompositeOperation='source-over';
      ctx.lineCap='round';
      sparks.forEach((p,k)=>{
        const t=i;
        if(t>p.life) return;
        // simulate motion up to frame i
        let px=p.x, py=p.y, vx=p.vx, vy=p.vy;
        let prevX=px, prevY=py;
        for(let s=0;s<=t;s++){ prevX=px; prevY=py; px+=vx; py+=vy; vx*=0.88; vy=vy*0.88 + 1.1; }
        // trail from previous to current
        const alpha=Math.max(0, 0.95 - t*0.12);
        ctx.globalAlpha=alpha;
        ctx.strokeStyle=sparkCol;
        ctx.shadowColor=sparkCol;
        ctx.shadowBlur=10;
        ctx.lineWidth=Math.max(0.8, p.w*(1 - t*0.08));
        ctx.beginPath(); ctx.moveTo(prevX,prevY); ctx.lineTo(px,py); ctx.stroke();
        // spark head
        ctx.shadowBlur=14;
        ctx.fillStyle='#ffffff';
        ctx.globalAlpha=alpha*0.9;
        ctx.beginPath(); ctx.arc(px,py,Math.max(0.8,p.w*0.7),0,Math.PI*2); ctx.fill();
      });
      ctx.restore();
    }
  }
  hist=[];sync();flash((style==='sparks'?'Spark':style==='mixed'?'Mixed':'Debris')+' burst added ('+totalFrames+' frames)');};

/* Backdrop generators */
function drawOnBg(draw){if(window.__procBlock&&window.__procBlock())return;if(pre())return;  // draw on a new raster layer at bottom
  let bgL = LM.findIndex(m=>m.n.toLowerCase().includes('bg')&&!m.type);
  if(bgL<0){LM.unshift({n:'BG',v:1,o:1}); frames.forEach(f=>{f.c.unshift(mk()); if(f.rig){const nr={};for(const k in f.rig){nr[(+k)+1]=f.rig[k]} f.rig=nr}}); bgL=0; cur.l++;}
  const f=frames[cur.f]; const ctx=f.c[bgL].getContext('2d'); ctx.save(); draw(ctx); ctx.restore(); sync(); save();}
$('bgDesk').onclick=()=>drawOnBg((ctx)=>{ctx.fillStyle='#1e5aa8';ctx.fillRect(0,0,W,H); // desktop
  const tw=Math.floor(W*0.72), th=Math.floor(H*0.68), tx=Math.floor((W-tw)/2), ty=Math.floor((H-th)/2)+20;
  ctx.fillStyle='#eceff3';ctx.fillRect(tx,ty,tw,th); ctx.strokeStyle='#7a8694';ctx.lineWidth=2;ctx.strokeRect(tx,ty,tw,th);
  ctx.fillStyle='#2b579a';ctx.fillRect(tx,ty,tw,34); ctx.fillStyle='#fff';ctx.font='bold 18px sans-serif';ctx.fillText('Animator',tx+10,ty+23);
  const bw=18,bx0=tx+tw-90; ['#f4bf4f','#4fd06a','#e35d5d'].forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(bx0+i*28,ty+8,20,18);ctx.strokeStyle='#334';ctx.strokeRect(bx0+i*28,ty+8,20,18)});
  // taskbar
  ctx.fillStyle='#d6dbe1';ctx.fillRect(0,H-42,W,42); ctx.fillStyle='#3aa655';ctx.fillRect(6,H-36,90,30); ctx.fillStyle='#fff';ctx.font='bold 16px sans-serif';ctx.fillText('Start',24,H-15);
  flash('Desktop window backdrop drawn');});
$('bgBox').onclick=()=>drawOnBg((ctx)=>{ctx.fillStyle='#f4f4f4';ctx.fillRect(0,0,W,H); ctx.strokeStyle='#c8c8c8';ctx.lineWidth=2;
  const m=60,fx=W*0.5,fy=H*0.38; const box=(x,y,w,h)=>{ctx.strokeRect(x,y,w,h)};
  box(m,m,W-m*2,H-m*2); // outer
  ctx.beginPath(); // perspective lines
  [[m,m,fx-180,fy-120],[W-m,m,fx+180,fy-120],[m,H-m,fx-180,fy+140],[W-m,H-m,fx+180,fy+140]].forEach(([a,b,c,d])=>{ctx.moveTo(a,b);ctx.lineTo(c,d)});
  ctx.stroke(); box(fx-180,fy-120,360,260);
  ctx.fillStyle='#999';ctx.font='16px sans-serif';ctx.fillText('THE BOX',fx-38,fy+10); flash('Box arena backdrop drawn');});
$('bgGrid').onclick=()=>drawOnBg((ctx)=>{ctx.fillStyle=bg;ctx.fillRect(0,0,W,H); ctx.strokeStyle='#d0d7de';ctx.lineWidth=1; const step=40; for(let x=0;x<W;x+=step){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()} for(let y=0;y<H;y+=step){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()} ctx.strokeStyle='#9aa6b2';ctx.strokeRect(0,0,W,H); flash('Grid backdrop drawn');});
/* Import a background image onto the bottom BG raster layer for the current frame
   (cover-fit so it fills the frame; import another image on other frames for per-frame BGs). */
$('bgImg') && ($('bgImg').onclick=()=>{ if(window.__procBlock&&window.__procBlock())return; const inp=$('bgImgFile'); if(inp) inp.click(); });
$('bgImgFile') && ($('bgImgFile').onchange=async e=>{
  const f=e.target.files&&e.target.files[0]; e.target.value=''; if(!f) return;
  if(window.__procBlock&&window.__procBlock())return;
  if(typeof busy!=='undefined'&&busy){ flash('Busy - try importing the background again in a moment'); return; }
  const url=URL.createObjectURL(f);
  try{
    const im=await new Promise((res,rej)=>{ const m=new Image(); m.onload=()=>res(m); m.onerror=()=>rej(new Error('Could not decode image')); m.src=url; });
    const iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height;
    if(!iw||!ih) throw new Error('Empty image');
    drawOnBg((ctx)=>{ ctx.clearRect(0,0,W,H); ctx.imageSmoothingQuality='high'; const k=Math.max(W/iw,H/ih), dw=iw*k, dh=ih*k; ctx.drawImage(im,(W-dw)/2,(H-dh)/2,dw,dh); });
    const _w=window.__largeAssetNote?window.__largeAssetNote('bg',f.size):'';
    flash('Background image placed on bottom BG layer (frame '+(cur.f+1)+'). Use Multi-frame Edit > Apply to selected to copy it to other frames.'+(_w?' - '+_w:''));
  }catch(err){ flash('Background import failed: '+((err&&err.message)||err)); }
  finally{ URL.revokeObjectURL(url); }
});

/* Built-in UI prop stamps */
const UI_STAMPS=[
  {n:"Phone 9:16",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='90' height='160' viewBox='0 0 90 160'><rect x='2' y='2' width='86' height='156' rx='14' fill='#09090b' stroke='#3f3f46' stroke-width='3'/><rect x='30' y='8' width='30' height='6' rx='3' fill='#27272a'/><circle cx='45' cy='148' r='5' fill='none' stroke='#3f3f46' stroke-width='2'/></svg>`},
  {n:"Reel Header",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='44' viewBox='0 0 180 44'><rect x='1' y='1' width='178' height='42' rx='6' fill='#18181b' stroke='#3f3f46' stroke-width='2'/><text x='16' y='28' font-size='18' font-family='Arial' font-weight='700' fill='#f4f4f5'>Reels</text><rect x='146' y='10' width='22' height='16' rx='3' fill='none' stroke='#e4e4e7' stroke-width='2'/><circle cx='157' cy='18' r='4' fill='none' stroke='#e4e4e7' stroke-width='1.5'/></svg>`},
  {n:"Avatar",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='32' cy='32' r='28' fill='#27272a' stroke='#E1306C' stroke-width='4'/><circle cx='32' cy='26' r='10' fill='#52525b'/><ellipse cx='32' cy='54' rx='16' ry='12' fill='#52525b'/></svg>`},
  {n:"Follow",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='96' height='36' viewBox='0 0 96 36'><rect x='1' y='1' width='94' height='34' rx='8' fill='#3B82F6'/><text x='48' y='23' font-size='14' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'>Follow</text></svg>`},
  {n:"Following",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='96' height='36' viewBox='0 0 96 36'><rect x='1' y='1' width='94' height='34' rx='8' fill='#27272a' stroke='#52525b' stroke-width='2'/><text x='48' y='23' font-size='13' font-family='Arial' font-weight='700' fill='#f4f4f5' text-anchor='middle'>Following</text></svg>`},
  {n:"Like",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 54 L12 34 C4 24 8 12 20 12 C26 12 30 16 32 20 C34 16 38 12 44 12 C56 12 60 24 52 34 Z' fill='none' stroke='#f4f4f5' stroke-width='3'/></svg>`},
  {n:"Liked",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 54 L12 34 C4 24 8 12 20 12 C26 12 30 16 32 20 C34 16 38 12 44 12 C56 12 60 24 52 34 Z' fill='#FF2E63' stroke='#FF2E63' stroke-width='2'/></svg>`},
  {n:"Comment",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M10 14 H54 V42 H26 L14 54 V42 H10 Z' fill='none' stroke='#f4f4f5' stroke-width='3' stroke-linejoin='round'/></svg>`},
  {n:"Share",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M12 30 L52 12 L40 52 L30 36 Z' fill='none' stroke='#f4f4f5' stroke-width='3' stroke-linejoin='round'/><path d='M30 36 L52 12' stroke='#f4f4f5' stroke-width='3'/></svg>`},
  {n:"Save",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M16 10 H48 V54 L32 42 L16 54 Z' fill='none' stroke='#f4f4f5' stroke-width='3' stroke-linejoin='round'/></svg>`},
  {n:"Audio Disc",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='32' cy='32' r='26' fill='#27272a' stroke='#a1a1aa' stroke-width='3'/><circle cx='32' cy='32' r='10' fill='#52525b' stroke='#a1a1aa' stroke-width='2'/><circle cx='32' cy='32' r='3' fill='#18181b'/></svg>`},
  {n:"Follower Badge",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='160' height='40' viewBox='0 0 160 40'><rect x='1' y='1' width='158' height='38' rx='10' fill='#18181b' stroke='#52525b' stroke-width='2'/><circle cx='22' cy='20' r='7' fill='#52525b'/><text x='38' y='25' font-size='14' font-family='Arial' font-weight='700' fill='#f4f4f5'>3 followers</text></svg>`},
  {n:"Reach Toast",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='160' height='36' viewBox='0 0 160 36'><rect x='1' y='1' width='158' height='34' rx='17' fill='#27272a' stroke='#52525b' stroke-width='2'/><text x='80' y='23' font-size='12' font-family='Arial' fill='#d4d4d8' text-anchor='middle'>Reach: 14 views</text></svg>`},
  {n:"Comment Bubble",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='200' height='56' viewBox='0 0 200 56'><rect x='1' y='1' width='198' height='54' rx='12' fill='#27272a' stroke='#3f3f46' stroke-width='2'/><circle cx='24' cy='28' r='12' fill='#52525b'/><text x='44' y='22' font-size='11' font-family='Arial' font-weight='700' fill='#e4e4e7'>@user</text><text x='44' y='38' font-size='11' font-family='Arial' fill='#a1a1aa'>Nice animation!</text></svg>`},
  {n:"Comment Drawer",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='220' viewBox='0 0 180 220'><rect x='1' y='1' width='178' height='218' rx='16' fill='#18181b' stroke='#3f3f46' stroke-width='2'/><rect x='75' y='10' width='30' height='4' rx='2' fill='#71717a'/><text x='90' y='38' font-size='14' font-family='Arial' font-weight='700' fill='#f4f4f5' text-anchor='middle'>Comments</text><line x1='1' y1='50' x2='179' y2='50' stroke='#3f3f46' stroke-width='2'/><circle cx='30' cy='80' r='12' fill='#52525b'/><rect x='50' y='70' width='100' height='8' rx='4' fill='#3f3f46'/><rect x='50' y='84' width='70' height='6' rx='3' fill='#27272a'/><circle cx='30' cy='125' r='12' fill='#52525b'/><rect x='50' y='115' width='110' height='8' rx='4' fill='#3f3f46'/><rect x='50' y='129' width='60' height='6' rx='3' fill='#27272a'/><circle cx='30' cy='170' r='12' fill='#52525b'/><rect x='50' y='160' width='90' height='8' rx='4' fill='#3f3f46'/><rect x='50' y='174' width='80' height='6' rx='3' fill='#27272a'/></svg>`},
  {n:"Progress Bar",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='16' viewBox='0 0 180 16'><rect x='1' y='5' width='178' height='6' rx='3' fill='#3f3f46'/><rect x='1' y='5' width='70' height='6' rx='3' fill='#E1306C'/><circle cx='71' cy='8' r='6' fill='#E1306C'/></svg>`},
  {n:"Story Ring",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'><defs><linearGradient id='g1' x1='0' y1='1' x2='1' y2='0'><stop offset='0%' stop-color='#feda75'/><stop offset='50%' stop-color='#d62976'/><stop offset='100%' stop-color='#962fbf'/></linearGradient></defs><circle cx='36' cy='36' r='32' fill='none' stroke='url(#g1)' stroke-width='4'/><circle cx='36' cy='36' r='26' fill='#27272a'/></svg>`},
  {n:"Verified",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><circle cx='24' cy='24' r='18' fill='#3B82F6'/><path d='M16 24 L22 30 L34 18' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/></svg>`},
  {n:"Live Badge",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='80' height='34' viewBox='0 0 80 34'><rect x='1' y='1' width='78' height='32' rx='6' fill='#e11d48'/><text x='40' y='22' font-size='14' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'>LIVE</text></svg>`},
  {n:"Window",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='200' height='140' viewBox='0 0 200 140'><rect x='2' y='2' width='196' height='136' rx='8' fill='#1f2937' stroke='#6b7280' stroke-width='2'/><rect x='2' y='2' width='196' height='28' rx='8' fill='#374151'/><circle cx='18' cy='16' r='5' fill='#ff5f57'/><circle cx='34' cy='16' r='5' fill='#febc2e'/><circle cx='50' cy='16' r='5' fill='#28c840'/><text x='100' y='20' font-size='11' font-family='Arial' fill='#e5e7eb' text-anchor='middle'>Window</text></svg>`},
  {n:"Popup Error",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'><rect x='2' y='2' width='176' height='116' rx='8' fill='#2a1f22' stroke='#ef4444' stroke-width='2'/><rect x='2' y='2' width='176' height='26' rx='8' fill='#7f1d1d'/><text x='16' y='20' font-size='11' font-family='Arial' fill='#fecaca'>Error</text><text x='90' y='65' font-size='12' font-family='Arial' fill='#f4f4f5' text-anchor='middle'>Something went wrong.</text><rect x='120' y='86' width='44' height='22' rx='5' fill='#3f3f46' stroke='#71717a'/><text x='142' y='101' font-size='11' font-family='Arial' fill='white' text-anchor='middle'>OK</text></svg>`},
  {n:"Cursor",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><path d='M8 6 L8 52 L20 40 L28 58 L36 54 L28 36 L44 36 Z' fill='white' stroke='black' stroke-width='3'/></svg>`},
  {n:"Pointer",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M22 28 V14 a4 4 0 0 1 8 0 v14 M30 28 V12 a4 4 0 0 1 8 0 v18 M38 30 V16 a4 4 0 0 1 8 0 v20 M18 30 V20 a4 4 0 0 0-8 0 v18 c0 10 8 18 18 18 h8 c10 0 16-8 16-18 v-2' fill='#fde68a' stroke='#92400e' stroke-width='2'/></svg>`},
  {n:"Close",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><rect x='6' y='6' width='52' height='52' rx='8' fill='#e35d5d'/><path d='M20 20 L44 44 M44 20 L20 44' stroke='white' stroke-width='5' stroke-linecap='round'/></svg>`},
  {n:"Minimize",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><rect x='6' y='6' width='52' height='52' rx='8' fill='#4f8fe3'/><path d='M18 34 H46' stroke='white' stroke-width='5' stroke-linecap='round'/></svg>`},
  {n:"Maximize",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><rect x='6' y='6' width='52' height='52' rx='8' fill='#4fd06a'/><rect x='18' y='18' width='28' height='28' rx='2' fill='none' stroke='white' stroke-width='4'/></svg>`},
  {n:"Play",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='32' cy='32' r='26' fill='rgba(0,0,0,0.45)' stroke='white' stroke-width='3'/><polygon points='26,20 46,32 26,44' fill='white'/></svg>`},
  {n:"Pause",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='32' cy='32' r='26' fill='rgba(0,0,0,0.45)' stroke='white' stroke-width='3'/><rect x='22' y='20' width='6' height='24' rx='2' fill='white'/><rect x='36' y='20' width='6' height='24' rx='2' fill='white'/></svg>`},
  {n:"Search",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='28' cy='28' r='16' fill='none' stroke='#e4e4e7' stroke-width='4'/><path d='M40 40 L54 54' stroke='#e4e4e7' stroke-width='4' stroke-linecap='round'/></svg>`},
  {n:"Bell",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 10 C24 10 18 16 18 26 V38 L12 46 H52 L46 38 V26 C46 16 40 10 32 10 Z' fill='none' stroke='#e4e4e7' stroke-width='3'/><circle cx='32' cy='52' r='5' fill='#e4e4e7'/></svg>`},
  {n:"Menu Dots",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='16' cy='32' r='5' fill='#e4e4e7'/><circle cx='32' cy='32' r='5' fill='#e4e4e7'/><circle cx='48' cy='32' r='5' fill='#e4e4e7'/></svg>`},
  {n:"Back Arrow",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M40 12 L20 32 L40 52' fill='none' stroke='#e4e4e7' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/></svg>`},
  {n:"Send",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M8 32 L56 10 L44 54 L30 38 Z' fill='none' stroke='#e4e4e7' stroke-width='3' stroke-linejoin='round'/><path d='M30 38 L56 10' stroke='#e4e4e7' stroke-width='3'/></svg>`},
  {n:"Home",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M12 28 L32 12 L52 28 V52 H38 V38 H26 V52 H12 Z' fill='none' stroke='#e4e4e7' stroke-width='3' stroke-linejoin='round'/></svg>`},
  {n:"Plus",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><rect x='10' y='10' width='44' height='44' rx='12' fill='none' stroke='#e4e4e7' stroke-width='3'/><path d='M32 20 V44 M20 32 H44' stroke='#e4e4e7' stroke-width='3' stroke-linecap='round'/></svg>`},
  {n:"Check",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><circle cx='32' cy='32' r='24' fill='#22c55e'/><path d='M20 32 L28 40 L44 24' fill='none' stroke='white' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/></svg>`},
  {n:"Fire",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 8 C32 20 44 24 44 38 C44 48 38 56 32 56 C24 56 18 48 20 36 C22 42 26 44 28 44 C26 38 28 30 32 24 C34 30 40 34 40 40 C40 44 38 48 36 50 C42 46 44 40 44 38' fill='#f97316' stroke='#ea580c' stroke-width='2'/></svg>`},
  {n:"Skull",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M20 50 V42 C12 38 10 30 12 22 C16 10 28 8 32 8 C36 8 48 10 52 22 C54 30 52 38 44 42 V50 Z' fill='#f4f4f5' stroke='#a1a1aa' stroke-width='2'/><circle cx='24' cy='28' r='5' fill='#18181b'/><circle cx='40' cy='28' r='5' fill='#18181b'/><rect x='26' y='44' width='4' height='6' fill='#a1a1aa'/><rect x='34' y='44' width='4' height='6' fill='#a1a1aa'/></svg>`},
  {n:"Sparkle",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 6 L36 26 L56 32 L36 38 L32 58 L28 38 L8 32 L28 26 Z' fill='#fde047' stroke='#f59e0b' stroke-width='2'/></svg>`},
  {n:"100 Badge",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='72' height='48' viewBox='0 0 72 48'><rect x='2' y='2' width='68' height='44' rx='8' fill='#dc2626'/><text x='36' y='32' font-size='24' font-family='Arial' font-weight='900' fill='white' text-anchor='middle'>100</text></svg>`},
  {n:"Views",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='72' height='48' viewBox='0 0 72 48'><ellipse cx='28' cy='24' rx='20' ry='12' fill='none' stroke='#e4e4e7' stroke-width='2.5'/><circle cx='28' cy='24' r='6' fill='#e4e4e7'/><text x='54' y='29' font-size='14' font-family='Arial' fill='#e4e4e7'>0</text></svg>`},
  {n:"Music Note",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M44 10 V42' stroke='#e4e4e7' stroke-width='3'/><path d='M24 18 V50' stroke='#e4e4e7' stroke-width='3'/><path d='M24 18 L44 10' stroke='#e4e4e7' stroke-width='3'/><circle cx='18' cy='50' r='6' fill='#e4e4e7'/><circle cx='38' cy='42' r='6' fill='#e4e4e7'/></svg>`},
  {n:"Caption Bar",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='220' height='44' viewBox='0 0 220 44'><rect x='1' y='1' width='218' height='42' rx='8' fill='rgba(0,0,0,0.55)' stroke='#52525b' stroke-width='1.5'/><text x='14' y='18' font-size='11' font-family='Arial' font-weight='700' fill='#f4f4f5'>@creator</text><text x='14' y='34' font-size='10' font-family='Arial' fill='#d4d4d8'>Caption goes here... #fyp</text></svg>`},
  {n:"DM",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M10 10 L54 32 L10 54 L18 32 Z' fill='none' stroke='#f4f4f5' stroke-width='3' stroke-linejoin='round'/><path d='M18 32 H54' stroke='#f4f4f5' stroke-width='3'/></svg>`},
  {n:"Retweet",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M16 44 V20 H44' fill='none' stroke='#22c55e' stroke-width='3' stroke-linecap='round'/><path d='M38 14 L44 20 L38 26' fill='none' stroke='#22c55e' stroke-width='3'/><path d='M48 20 V44 H20' fill='none' stroke='#22c55e' stroke-width='3' stroke-linecap='round'/><path d='M26 50 L20 44 L26 38' fill='none' stroke='#22c55e' stroke-width='3'/></svg>`},
  {n:"Countdown",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='140' height='48' viewBox='0 0 140 48'><rect x='1' y='1' width='138' height='46' rx='10' fill='#18181b' stroke='#52525b' stroke-width='2'/><text x='70' y='31' font-size='22' font-family='Arial' font-weight='700' fill='#f4f4f5' text-anchor='middle'>00:59</text></svg>`},
  {n:"Odometer",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='160' height='48' viewBox='0 0 160 48'><rect x='1' y='1' width='158' height='46' rx='10' fill='#18181b' stroke='#52525b' stroke-width='2'/><text x='14' y='30' font-size='16' font-family='Arial' fill='#a1a1aa'>@</text><text x='36' y='31' font-size='22' font-family='Arial' font-weight='700' fill='#f4f4f5'>1,420</text></svg>`},
  {n:"Share Toast",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='44' viewBox='0 0 180 44'><rect x='1' y='1' width='178' height='42' rx='10' fill='#27272a' stroke='#52525b' stroke-width='2'/><path d='M20 22 L34 14 L34 30 Z' fill='#3B82F6'/><text x='48' y='27' font-size='13' font-family='Arial' fill='#f4f4f5'>Shared to story</text></svg>`},
  {n:"Taskbar",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='240' height='40' viewBox='0 0 240 40'><rect x='1' y='1' width='238' height='38' rx='6' fill='#d6dbe1' stroke='#9ca3af' stroke-width='2'/><rect x='8' y='7' width='54' height='24' rx='4' fill='#3aa655'/><text x='35' y='24' font-size='12' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'>Start</text><rect x='72' y='10' width='22' height='18' rx='3' fill='#4f86c6'/><rect x='100' y='10' width='22' height='18' rx='3' fill='#6b7280'/><text x='210' y='24' font-size='10' font-family='Arial' fill='#374151' text-anchor='middle'>2:00 AM</text></svg>`},
  {n:"Action Rail",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='56' height='220' viewBox='0 0 56 220'><rect x='1' y='1' width='54' height='218' rx='10' fill='rgba(24,24,27,0.7)' stroke='#3f3f46' stroke-width='2'/><circle cx='28' cy='40' r='16' fill='#27272a' stroke='#52525b'/><path d='M28 48 L20 40 C16 36 18 30 23 30 C25 30 27 32 28 34 C29 32 31 30 33 30 C38 30 40 36 36 40 Z' fill='none' stroke='#f4f4f5' stroke-width='1.5'/><circle cx='28' cy='100' r='16' fill='#27272a' stroke='#52525b'/><path d='M20 94 H36 V106 H26 L22 110 V106 H20 Z' fill='none' stroke='#f4f4f5' stroke-width='1.5'/><circle cx='28' cy='160' r='16' fill='#27272a' stroke='#52525b'/><path d='M20 160 L36 152 L32 168 L28 162 Z' fill='none' stroke='#f4f4f5' stroke-width='1.5'/></svg>`},
  {n:"Creator Bar",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='220' height='56' viewBox='0 0 220 56'><rect x='1' y='1' width='218' height='54' rx='10' fill='rgba(24,24,27,0.75)' stroke='#3f3f46' stroke-width='2'/><circle cx='28' cy='28' r='16' fill='#27272a' stroke='#E1306C' stroke-width='2'/><text x='52' y='24' font-size='12' font-family='Arial' font-weight='700' fill='#f4f4f5'>@creator</text><text x='52' y='40' font-size='10' font-family='Arial' fill='#a1a1aa'>Original audio</text><rect x='150' y='16' width='58' height='24' rx='6' fill='#3B82F6'/><text x='179' y='32' font-size='11' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'>Follow</text></svg>`},
  {n:"Heart Burst",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'><path d='M48 78 L20 50 C10 38 14 22 30 22 C38 22 44 28 48 34 C52 28 58 22 66 22 C82 22 86 38 76 50 Z' fill='#FF2E63' stroke='#fb7185' stroke-width='2'/><path d='M48 10 L50 18 L58 18 L52 24 L54 32 L48 26 L42 32 L44 24 L38 18 L46 18 Z' fill='#fde047'/></svg>`},
  {n:"Tag Pill",svg:`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='36' viewBox='0 0 120 36'><rect x='1' y='1' width='118' height='34' rx='17' fill='#27272a' stroke='#52525b' stroke-width='2'/><text x='60' y='23' font-size='13' font-family='Arial' fill='#e4e4e7' text-anchor='middle'>#animation</text></svg>`},
];
function addUIStamps(){const g=$('uiprops'); if(!g) return; g.innerHTML=''; UI_STAMPS.forEach(s=>{const b=document.createElement('button'); b.className='uistamp-btn'; b.title=s.n+' (click to stamp)';
  const img=document.createElement('img'); img.alt=s.n; img.loading='lazy'; img.decoding='async';
  img.src='data:image/svg+xml;utf8,'+encodeURIComponent(s.svg);
  img.style.width='44px'; img.style.height='44px'; img.style.objectFit='contain'; img.style.display='block'; img.style.margin='0 auto 2px';
  const lab=document.createElement('span'); lab.textContent=s.n; lab.style.display='block'; lab.style.fontSize='10px'; lab.style.lineHeight='1.1'; lab.style.color='var(--tx)';
  b.append(img,lab);
  b.onclick=async()=>{if(window.__procBlock&&window.__procBlock())return;let idx=PROPS.findIndex(p=>p.n===s.n&&p.builtin); if(idx<0){const im=await imgN('data:image/svg+xml;utf8,'+encodeURIComponent(s.svg)); PROPS.push({n:s.n,c:im,builtin:1}); idx=PROPS.length-1;} PSEL=idx; propUI(); setTool('stamp'); render(); save();};
  g.appendChild(b);
});}
addUIStamps();

$('tplAva').onclick=async()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const b=$('tplAva'); if(b.dataset.a!='1'){b.dataset.a='1'; b.textContent='Replace project? Click again'; setTimeout(()=>{b.dataset.a=''; b.textContent='Desktop fight (AvA)';},3000); return;}
  b.dataset.a=''; b.textContent='Desktop fight (AvA)';
  if(busy) return; if(playing) stop();
  setSize(960,540);
  const bgL={n:'Desktop BG',v:1,o:1}; const r1=defRig(1); r1.stroke='#1f2937'; r1.width=6; r1.head='solid';
  // place left
  for(const k in r1.j){r1.j[k].x -= 170;}
  const r2=defRig(1); r2.stroke='#e5484d'; r2.width=6; r2.head='solid';
  for(const k in r2.j){r2.j[k].x += 170;}
  // make r2 face left a bit by flipping
  const cx2=r2.j.hip.x; [['lSh','rSh'],['lEl','rEl'],['lHa','rHa'],['lKn','rKn'],['lFo','rFo']].forEach(([l,r])=>{const lx=r2.j[l].x,ly=r2.j[l].y; r2.j[l].x=r2.j[r].x; r2.j[l].y=r2.j[r].y; r2.j[r].x=lx; r2.j[r].y=ly;});
  ['head','neck','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'].forEach(k=>{r2.j[k].x=cx2-(r2.j[k].x-cx2);});
  const rig1={n:'Stickman 1',v:1,o:1,type:'rig',rig:r1,glow:0,glowC:'#7df9ff'};
  const rig2={n:'Stickman 2',v:1,o:1,type:'rig',rig:r2,glow:0,glowC:'#ff8a8a'};
  LM=[bgL,rig1,rig2];
  const f0={c:LM.map(mk),h:1,rig:{1:rigCopy(r1),2:rigCopy(r2)}};
  // draw desktop on bg
  const ctx=f0.c[0].getContext('2d'); ctx.save(); ctx.fillStyle='#4f86c6'; ctx.fillRect(0,0,W,H);
  const tw=Math.floor(W*0.78), th=Math.floor(H*0.72), tx=Math.floor((W-tw)/2), ty=Math.floor((H-th)/2)+10;
  ctx.fillStyle='#f3f4f6'; ctx.fillRect(tx,ty,tw,th); ctx.strokeStyle='#7a8694'; ctx.lineWidth=2; ctx.strokeRect(tx,ty,tw,th);
  ctx.fillStyle='#2457a6'; ctx.fillRect(tx,ty,tw,34); ctx.fillStyle='#fff'; ctx.font='bold 18px sans-serif'; ctx.fillText('Animator',tx+10,ty+23);
  const bx0=tx+tw-90; ['#f4bf4f','#4fd06a','#e35d5d'].forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(bx0+i*28,ty+8,20,18);ctx.strokeStyle='#334';ctx.strokeRect(bx0+i*28,ty+8,20,18)});
  ctx.fillStyle='#d6dbe1'; ctx.fillRect(0,H-42,W,42); ctx.fillStyle='#3aa655'; ctx.fillRect(6,H-36,90,30); ctx.fillStyle='#fff'; ctx.font='bold 16px sans-serif'; ctx.fillText('Start',24,H-15);
  ctx.restore();
  // make BG held
  LM[0].s=true; LM[0].sc=cloneC(f0.c[0]);
  frames=[f0];
  // add a few more frames for quick start
  for(let i=0;i<5;i++){const f=clone(f0); frames.push(f);} 
  cur={f:0,l:1}; hist=[]; redo=[]; bg='#ffffff'; $('bgc').value=bg; $('fps').value=24; CAM=[]; REF=null; CAPS=[]; MS=Array((typeof MN!=='undefined'&&MN.length)||8).fill(null); FX=[]; FLASHES=[]; window._flashes=[];
  SC=[{n:'Desktop fight',LM,frames,bg:'#ffffff',fps:24,au:'',au2:'',au3:'',d1:0,d2:0,d3:0,cam:[],cameraTimeline:[],layerTimeline:{},caps:[],fx:[],flashes:[]}]; si=0; setAud(''); setAud2(''); setAud3('');
  // ensure cursor prop exists
  await addUIStamps(); await (async()=>{for(const s of UI_STAMPS){try{const img=await imgN('data:image/svg+xml;utf8,'+encodeURIComponent(s.svg)); if(!PROPS.find(p=>p.n===s.n&&p.builtin)) PROPS.push({n:s.n,c:img,builtin:1});}catch(e){}} if(PSEL<0&&PROPS.length)PSEL=0; propUI();})();
  fillSC(); sync(); flash('Desktop fight template ready (24 FPS, 2 rigs). Pose frame 1, then frame 6, then Tween.');
};

tplPopup && (tplPopup.onclick=async()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const b=tplPopup; if(b.dataset.a!='1'){b.dataset.a='1'; b.textContent='Replace project? Click again'; setTimeout(()=>{b.dataset.a=''; b.textContent='Popup smash';},3000); return;}
  b.dataset.a=''; b.textContent='Popup smash';
  if(busy) return; if(playing) stop();
  setSize(960,540);
  const bgL={n:'Desktop BG',v:1,o:1};
  const popupL={n:'Popup',v:1,o:1};
  const r1=defRig(1); r1.stroke='#16202b'; r1.width=6; r1.head='solid';
  for(const k in r1.j){ r1.j[k].x -= 220; }
  const rig1={n:'Stickman',v:1,o:1,type:'rig',rig:r1,glow:0,glowC:'#7df9ff'};
  LM=[bgL,popupL,rig1];
  const f0={c:LM.map(mk),h:1,rig:{2:rigCopy(r1)}};
  // desktop bg
  const bg=f0.c[0].getContext('2d'); bg.save(); bg.fillStyle='#4f86c6'; bg.fillRect(0,0,W,H);
  bg.fillStyle='#d6dbe1'; bg.fillRect(0,H-42,W,42); bg.fillStyle='#3aa655'; bg.fillRect(6,H-36,90,30); bg.fillStyle='#fff'; bg.font='bold 16px sans-serif'; bg.fillText('Start',24,H-15); bg.restore();
  // popup
  const pg=f0.c[1].getContext('2d'); const pw=360, ph=220, px=Math.floor((W-pw)/2), py=Math.floor((H-ph)/2)-20;
  pg.save(); pg.fillStyle='#f3f4f6'; pg.fillRect(px,py,pw,ph); pg.strokeStyle='#7a8694'; pg.lineWidth=2; pg.strokeRect(px,py,pw,ph);
  pg.fillStyle='#2457a6'; pg.fillRect(px,py,pw,34); pg.fillStyle='#fff'; pg.font='bold 18px sans-serif'; pg.fillText('Warning',px+12,py+23);
  pg.fillStyle='#222'; pg.font='16px sans-serif'; pg.fillText('A wild popup appeared!',px+24,py+90);
  pg.fillStyle='#e5e7eb'; pg.fillRect(px+pw-120,py+ph-46,90,28); pg.strokeStyle='#666'; pg.strokeRect(px+pw-120,py+ph-46,90,28); pg.fillStyle='#111'; pg.font='14px sans-serif'; pg.fillText('OK',px+pw-88,py+ph-27);
  pg.restore();
  LM[0].s=true; LM[0].sc=cloneC(f0.c[0]);
  frames=[f0];
  for(let i=0;i<7;i++){ frames.push(clone(f0)); }
  cur={f:0,l:2}; hist=[]; redo=[]; bg='#ffffff'; bgc.value=bg; fps.value=24; CAM=[]; REF=null; CAPS=[]; MS=Array((typeof MN!=='undefined'&&MN.length)||8).fill(null); FX=[]; FLASHES=[]; window._flashes=[];
  SC=[{n:'Popup smash',LM,frames,bg:'#ffffff',fps:24,au:'',au2:'',au3:'',d1:0,d2:0,d3:0,cam:[],cameraTimeline:[],layerTimeline:{},caps:[],fx:[],flashes:[]}]; si=0; setAud(''); setAud2(''); setAud3('');
  await addUIStamps(); await (async()=>{for(const s of UI_STAMPS){try{const img=await imgN('data:image/svg+xml;utf8,'+encodeURIComponent(s.svg)); if(!PROPS.find(p=>p.n===s.n&&p.builtin)) PROPS.push({n:s.n,c:img,builtin:1});}catch(e){}} if(PSEL<0&&PROPS.length)PSEL=0; propUI();})();
  fillSC(); sync(); flash('Popup smash template ready (24 FPS). Pose the stickman, then smash the popup.');
});

tplDialogue && (tplDialogue.onclick=async()=>{
  if(window.__procBlock&&window.__procBlock())return;
  const b=tplDialogue; if(b.dataset.a!='1'){b.dataset.a='1'; b.textContent='Replace project? Click again'; setTimeout(()=>{b.dataset.a=''; b.textContent='Dialogue scene';},3000); return;}
  b.dataset.a=''; b.textContent='Dialogue scene';
  if(busy) return; if(playing) stop();
  setSize(960,540);
  const bgL={n:'BG',v:1,o:1};
  const r1=defRig(1); r1.stroke='#16202b'; r1.width=6; r1.head='solid'; for(const k in r1.j){ r1.j[k].x -= 180; }
  const r2=defRig(1); r2.stroke='#2b6cb0'; r2.width=6; r2.head='solid'; for(const k in r2.j){ r2.j[k].x += 180; }
  // face r2 left
  const cx2=r2.j.hip.x; [['lSh','rSh'],['lEl','rEl'],['lHa','rHa'],['lKn','rKn'],['lFo','rFo']].forEach(([l,r])=>{const lx=r2.j[l].x,ly=r2.j[l].y; r2.j[l].x=r2.j[r].x; r2.j[l].y=r2.j[r].y; r2.j[r].x=lx; r2.j[r].y=ly;});
  ['head','neck','hip','lSh','rSh','lEl','rEl','lHa','rHa','lKn','rKn','lFo','rFo'].forEach(k=>{r2.j[k].x=cx2-(r2.j[k].x-cx2);});
  const rig1={n:'Speaker A',v:1,o:1,type:'rig',rig:r1,glow:0,glowC:'#7df9ff'};
  const rig2={n:'Speaker B',v:1,o:1,type:'rig',rig:r2,glow:0,glowC:'#7df9ff'};
  LM=[bgL,rig1,rig2];
  const f0={c:LM.map(mk),h:1,rig:{1:rigCopy(r1),2:rigCopy(r2)}};
  const bg=f0.c[0].getContext('2d'); bg.save(); bg.fillStyle='#f7f7f5'; bg.fillRect(0,0,W,H); bg.fillStyle='#dfe7ef'; bg.fillRect(0,H-140,W,140); bg.restore();
  LM[0].s=true; LM[0].sc=cloneC(f0.c[0]);
  frames=[f0]; for(let i=0;i<11;i++){ frames.push(clone(f0)); }
  cur={f:0,l:1}; hist=[]; redo=[]; bg='#f7f7f5'; bgc.value=bg; fps.value=12; CAM=[]; REF=null; CAPS=[{t:'Hello!', f:0, n:24, l:'left', s:'ghost', a:'fadeIn', af:6}]; MS=Array((typeof MN!=='undefined'&&MN.length)||8).fill(null); FX=[]; FLASHES=[]; window._flashes=[];
  SC=[{n:'Dialogue scene',LM,frames,bg:'#f7f7f5',fps:12,au:'',au2:'',au3:'',d1:0,d2:0,d3:0,cam:[],cameraTimeline:[],layerTimeline:{},caps:CAPS,fx:[],flashes:[]}]; si=0; setAud(''); setAud2(''); setAud3('');
  fillSC(); sync(); flash('Dialogue template ready (12 FPS). Add poses and captions.');
});

/* Action polish */
$('smear').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;if(pre())return;  if(cur.f>=frames.length-1){flash('Make a next frame first');return}
  const f=frames[cur.f], nx=frames[cur.f+1];
  const m=clone(f);
  // blend next frame at 50% on top of all layers
  m.c.forEach((c,i)=>{const x=c.getContext('2d'); x.save(); x.globalAlpha=.5; x.drawImage(nx.c[i],0,0); x.restore(); if(f.rig&&f.rig[i]&&nx.rig&&nx.rig[i]){if(!m.rig)m.rig={}; m.rig[i]=rigLerp(f.rig[i],nx.rig[i],.5)}});
  frames.splice(cur.f+1,0,m); hist=[]; go(cur.f+1); flash('Smear frame added');
};

$('smearArc').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;if(pre())return;
  if(cur.f<=0){flash('Need a previous frame to compare motion');return}
  if(!isRig(cur.l)){flash('Select a Rig layer first');return}
  const prev=rigPoseFor(cur.f-1,cur.l), now=rigPoseFor(cur.f,cur.l);
  if(!prev||!now){flash('No rig pose found to compare');return}
  const jp=stretchedJoints(prev), jn=stretchedJoints(now);
  const cand=[['lHa','Left hand'],['rHa','Right hand'],['lFo','Left foot'],['rFo','Right foot']];
  // attached prop tip if socketed
  const propNow = now.prop || (LM[cur.l]&&LM[cur.l].rig&&LM[cur.l].rig.prop) || null;
  const propPrev = prev.prop || null;
  const tipFor=(pose,joints,prop)=>{
    if(!prop||!prop.socket) return null;
    const hand=joints[prop.socket]; if(!hand) return null;
    const sc2=(prop.size||0.3);
    const len=Math.max(20, H*sc2*0.55);
    // approximate tip direction from elbow->hand (or shoulder->hand fallback)
    const map={lHa:['lEl','lHa'],rHa:['rEl','rHa'],lFo:['lKn','lFo'],rFo:['rKn','rFo']};
    const pair=map[prop.socket]||['neck',prop.socket];
    const a=joints[pair[0]]||hand, b=joints[pair[1]]||hand;
    let dx=b.x-a.x, dy=b.y-a.y; const d=Math.hypot(dx,dy)||1; dx/=d; dy/=d;
    // rotate by prop.rot
    const ang=((prop.rot||0)*Math.PI/180);
    const rx=dx*Math.cos(ang)-dy*Math.sin(ang), ry=dx*Math.sin(ang)+dy*Math.cos(ang);
    return {x:hand.x+rx*len, y:hand.y+ry*len};
  };
  const tpPrev=tipFor(prev,jp,propPrev||propNow);
  const tpNow=tipFor(now,jn,propNow||propPrev);
  if(tpPrev&&tpNow) cand.push(['__prop','Prop tip']);
  const moves=cand.map(([k,label])=>{
    let a,b;
    if(k==='__prop'){a=tpPrev;b=tpNow;} else {a=jp[k]; b=jn[k];}
    if(!a||!b) return null;
    const dx=b.x-a.x, dy=b.y-a.y; return {k,label,dx,dy,dist:Math.hypot(dx,dy),a,b};
  }).filter(Boolean).filter(m=>m.dist>=8);
  if(!moves.length){flash('No fast limb motion detected (try a bigger pose change)');return}
  moves.sort((a,b)=>b.dist-a.dist);
  const picks=moves.slice(0,3);
  // target raster layer: current if raster, else nearest raster below, else above, else create
  let targetL = (!isRig(cur.l) && LM[cur.l] && LM[cur.l].type!=='folder') ? cur.l : -1;
  if(targetL<0){ for(let i=cur.l-1;i>=0;i--){ if(LM[i] && !isRig(i) && LM[i].type!=='folder'){ targetL=i; break; } } }
  if(targetL<0){ for(let i=cur.l+1;i<LM.length;i++){ if(LM[i] && !isRig(i) && LM[i].type!=='folder'){ targetL=i; break; } } }
  let addedLayer=false;
  if(targetL<0){
    const ni=Math.min(LM.length, cur.l+1);
    if(window.__timelineLayerRemap) window.__timelineLayerRemap(ni,1);
    if(window.__upgradeRemap) window.__upgradeRemap(ni,1);
    LM.splice(ni,0,{n:'FX Smear',v:1,o:1,blend:'source-over',blur:0,chroma:0});
    frames.forEach(f=>{ f.c.splice(ni,0,mk()); if(f.rig){const nr={}; for(const k in f.rig){const ki=+k; nr[ki>=ni?ki+1:ki]=f.rig[k];} f.rig=nr;} });
    if(cur.l>=ni) cur.l++;
    targetL=ni;
    addedLayer=true;
  }
  const prevL=cur.l; cur.l=targetL;
  pushH();
  cur.l=prevL;
  const ctx=frames[cur.f].c[targetL].getContext('2d');
  const srcRig = (isRig(prevL) && LM[prevL] && LM[prevL].rig) ? LM[prevL].rig : ((isRig(cur.l)&&LM[cur.l].rig)||{});
  const stroke = (now.stroke || srcRig.stroke || color || '#7df9ff');
  const glowSrc = (LM[prevL] && (window.__layerGlow?window.__layerGlow(LM[prevL]):((LM[prevL].glowOn===undefined?LM[prevL].glow>0:!!LM[prevL].glowOn)?(+LM[prevL].glow||0):0))) || 0;
  const glowTgt = (LM[targetL] && (window.__layerGlow?window.__layerGlow(LM[targetL]):((LM[targetL].glowOn===undefined?LM[targetL].glow>0:!!LM[targetL].glowOn)?(+LM[targetL].glow||0):0))) || 0;
  const glow = glowSrc || glowTgt;
  const glowC = (LM[prevL]&&LM[prevL].glowC) || (LM[targetL]&&LM[targetL].glowC) || stroke;
  const baseW = +((now.width) || (srcRig.width) || 8);
  picks.forEach((m)=>{
    const p0=m.a, p1=m.b;
    const dx=p1.x-p0.x, dy=p1.y-p0.y, len=Math.hypot(dx,dy)||1;
    const nx=-dy/len, ny=dx/len;
    const bulge=Math.min(baseW*3.2, Math.max(baseW*1.2, len*0.28));
    const mid={x:(p0.x+p1.x)/2, y:(p0.y+p1.y)/2};
    // tapered crescent motion-blur arc along the swing path
    const c1={x:mid.x+nx*bulge, y:mid.y+ny*bulge};
    const c2={x:mid.x-nx*bulge*0.35, y:mid.y-ny*bulge*0.35};
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    if(glow>0){ctx.shadowColor=glowC; ctx.shadowBlur=glow;}
    ctx.fillStyle=stroke;
    ctx.globalAlpha=0.22;
    ctx.beginPath();
    ctx.moveTo(p0.x,p0.y);
    ctx.quadraticCurveTo(c1.x,c1.y,p1.x,p1.y);
    ctx.quadraticCurveTo(c2.x,c2.y,p0.x,p0.y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha=0.16;
    ctx.beginPath();
    ctx.moveTo(p0.x,p0.y);
    ctx.quadraticCurveTo(mid.x+nx*bulge*0.55, mid.y+ny*bulge*0.55, p1.x,p1.y);
    ctx.quadraticCurveTo(mid.x-nx*bulge*0.12, mid.y-ny*bulge*0.12, p0.x,p0.y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha=0.12;
    ctx.strokeStyle=stroke;
    ctx.lineWidth=Math.max(1, baseW*0.35);
    ctx.beginPath(); ctx.moveTo(p0.x,p0.y); ctx.quadraticCurveTo(c1.x,c1.y,p1.x,p1.y); ctx.stroke();
    ctx.restore();
  });
  save();
  if(addedLayer) sync(); else { render(); thumb(cur.f); }
  const names=picks.map(p=>p.label).join(', ');
  flash('Smear arc added: '+names);
};
$('trail').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return;if(pre())return;  const base=clone(frames[cur.f]);
  // create 2 ghost frames with decreasing alpha baked
  const arr=[0.55,0.3].map(a=>{const g=clone(base); g.c.forEach(c=>{const x=c.getContext('2d'); x.globalAlpha=1; x.globalCompositeOperation='destination-in'; x.fillStyle=`rgba(0,0,0,${a})`; x.fillRect(0,0,W,H); x.globalCompositeOperation='source-over'}); if(base.rig)g.rig=JSON.parse(JSON.stringify(base.rig)); return g});
  frames.splice(cur.f+1,0,...arr); hist=[]; go(cur.f+1); flash('Motion trail added (2 frames)');
};
