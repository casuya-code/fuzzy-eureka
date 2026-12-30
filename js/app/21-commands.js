/* Queue 20 (partial): JSFL-style command runner + command history panel start.
   Scoped: run JS commands, record command history, repeat/export/clear.
   Not full Animate JSFL parity. */
(function () {
  'use strict';
  const H = [];
  const MAX = 200;
  function now(){ return new Date().toISOString(); }
  function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function emit(name, detail){
    try{ window.dispatchEvent(new CustomEvent(name,{detail:detail})); }catch(_){ }
  }
  function recordCommand(name, data){
    const item = { t: now(), name: String(name||'command'), data: data==null?null:data };
    H.push(item); if(H.length>MAX) H.splice(0,H.length-MAX);
    try{ window.__cmdHistory = H.slice(); }catch(_){ }
    render();
    emit('ava:command-recorded', item);
    return item;
  }
  window.__recordCommand = recordCommand;
  window.__getCommandHistory = function(){ return H.slice(); };

  function panel(){
    let p = document.getElementById('cmdPanel');
    if(p) return p;
    const side = document.getElementById('side');
    if(!side) return null;
    p = document.createElement('details');
    p.id = 'cmdPanel';
    p.style.marginTop = '8px';
    p.innerHTML = '<summary style="cursor:pointer;font-weight:600">Commands / JS runner</summary>'
      + '<textarea id="cmdSrc" rows="4" style="width:100%;font:11px/1.4 monospace;margin-top:4px" placeholder="// example: window.__recordCommand(\'hello\',{frame:cur.f});"></textarea>'
      + '<div class="btn-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:4px">'
      + '<button id="cmdRun" type="button">Run</button>'
      + '<button id="cmdRepeat" type="button">Repeat last</button>'
      + '<button id="cmdCopy" type="button">Copy history</button>'
      + '</div>'
      + '<div class="btn-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:4px">'
      + '<button id="cmdExport" type="button">Export history</button>'
      + '<button id="cmdClear" type="button">Clear</button>'
      + '</div>'
      + '<div id="cmdStatus" style="color:var(--mu);font-size:11px;margin-top:4px"></div>'
      + '<pre id="cmdHist" style="max-height:140px;overflow:auto;font:10px/1.3 monospace;white-space:pre-wrap;background:rgba(0,0,0,.08);padding:4px;border-radius:4px"></pre>';
    side.appendChild(p);
    bind();
    return p;
  }
  function setStatus(msg, bad){ const el=document.getElementById('cmdStatus'); if(!el) return; el.textContent=String(msg||''); el.style.color = bad ? '#ff8a8a' : 'var(--mu)'; }
  function runSource(src, label){
    const code = String(src||'');
    if(!code.trim()){ setStatus('No command to run.', true); return; }
    try{
      // eslint-disable-next-line no-new-func
      const fn = new Function(code);
      const out = fn();
      recordCommand(label||'run', { code: code.slice(0,2000), out: typeof out==='string'?out.slice(0,500): (out&&typeof out==='object'?('[object]'):String(out)) });
      setStatus('Command ran.');
      return out;
    }catch(err){
      recordCommand(label||'run:error', { code: code.slice(0,2000), error: String(err && err.message || err) });
      setStatus('Command error: ' + (err && err.message || err), true);
    }
  }
  function bind(){
    const runBtn=document.getElementById('cmdRun');
    const repBtn=document.getElementById('cmdRepeat');
    const copyBtn=document.getElementById('cmdCopy');
    const expBtn=document.getElementById('cmdExport');
    const clrBtn=document.getElementById('cmdClear');
    if(runBtn) runBtn.onclick = function(){ const ta=document.getElementById('cmdSrc'); runSource(ta?ta.value:'','run'); };
    if(repBtn) repBtn.onclick = function(){ const last = [...H].reverse().find(x=>x && x.data && typeof x.data.code==='string'); if(!last){ setStatus('No previous runnable command.', true); return; } const ta=document.getElementById('cmdSrc'); if(ta) ta.value=last.data.code; runSource(last.data.code,'repeat'); };
    if(copyBtn) copyBtn.onclick = async function(){ const txt=JSON.stringify(H,null,2); try{ await navigator.clipboard.writeText(txt); setStatus('History copied.'); }catch(_){ setStatus('Copy failed.', true); } };
    if(expBtn) expBtn.onclick = function(){ const blob=new Blob([JSON.stringify({v:1,exportedAt:now(),history:H},null,2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='command-history.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); recordCommand('export_history',{count:H.length}); setStatus('History exported.'); };
    if(clrBtn) clrBtn.onclick = function(){ H.length=0; window.__cmdHistory=[]; render(); setStatus('History cleared.'); };
  }
  function render(){
    const el=document.getElementById('cmdHist');
    if(!el) return;
    const tail = H.slice(-30).map((it,i)=> (H.length-30+i+1)+'. ['+it.t+'] '+it.name + (it.data&&it.data.code?' :: '+String(it.data.code).replace(/\s+/g,' ').slice(0,90):'')).join('\n');
    el.textContent = tail || '(no commands yet)';
  }
  // lightweight auto-recording hooks for common actions (scoped)
  function hook(name, fnName){
    const fn = window[fnName];
    if(typeof fn !== 'function' || fn.__cmdWrapped) return;
    const wrapped = function(){ recordCommand(name, {args:Array.from(arguments).slice(0,3)}); return fn.apply(this, arguments); };
    wrapped.__cmdWrapped = true;
    try{ window[fnName] = wrapped; }catch(_){ }
  }
  function bindWarp(){
    const on=document.getElementById('warpOn');
    const reset=document.getElementById('warpReset');
    const grid=document.getElementById('warpGrid');
    const bindBone=document.getElementById('warpBindBone');
    if(on && !on.dataset.bound){ on.dataset.bound='1'; on.onclick=function(){
      if(typeof cur==='undefined' || typeof LM==='undefined' || !LM[cur.l]) return;
      const m=LM[cur.l];
      const w = m.warp && m.warp.on ? null : {on:true, tl:[-20,-10], tr:[20,-10], bl:[-20,10], br:[20,10]};
      m.warp = w;
      if(typeof save==='function') save(); if(typeof render==='function') render();
      recordCommand('layer_warp_toggle',{layer:cur.l,on:!!w});
      if(typeof flash==='function') flash(w?'Warp applied (4-corner mesh, partial)':'Warp removed');
    }; }
    if(reset && !reset.dataset.bound){ reset.dataset.bound='1'; reset.onclick=function(){
      if(typeof cur==='undefined' || typeof LM==='undefined' || !LM[cur.l]) return;
      LM[cur.l].warp=null;
      if(typeof save==='function') save(); if(typeof render==='function') render();
      recordCommand('layer_warp_reset',{layer:cur.l});
      if(typeof flash==='function') flash('Warp reset');
    }; }
    const gridSize=function(){ const ci=document.getElementById('warpCols'), ri=document.getElementById('warpRows'); const clampN=v=>{ const n=Math.round(+v); return Number.isFinite(n)?Math.max(1,Math.min(12,n)):3; }; return {cols:clampN(ci?ci.value:3), rows:clampN(ri?ri.value:3)}; };
    const makeGrid=function(cols,rows){ if(window.AvaWarp && typeof window.AvaWarp.createGrid==='function') return window.AvaWarp.createGrid(cols, rows, W, H); const pts=[]; for(let ry=0; ry<=rows; ry++){ for(let cxg=0; cxg<=cols; cxg++){ pts.push({dx:0,dy:0,sx:(cxg/cols)*W,sy:(ry/rows)*H,pinned:false}); } } return {on:true,cols,rows,pts,showGrid:true}; };
    if(grid && !grid.__bound){ grid.__bound=true; grid.addEventListener('click', ()=>{
      if(typeof LM==='undefined' || !LM[cur.l]) return;
      const sz=gridSize();
      LM[cur.l].warp=makeGrid(sz.cols, sz.rows);
      window.__warpSelIdx=-1;
      if(typeof save==='function') save(); if(typeof render==='function') render();
      if(window.__warpRefresh) window.__warpRefresh({syncSize:true, clearStatus:true});
      recordCommand('layer_warp_grid',{layer:cur.l,cols:sz.cols,rows:sz.rows});
      if(typeof flash==='function') flash('Warp mesh grid created ('+sz.cols+'x'+sz.rows+')');
    }); }
    if(bindBone && !bindBone.__bound){ bindBone.__bound=true; bindBone.addEventListener('click', ()=>{
      if(typeof LM==='undefined' || !LM[cur.l] || !LM[cur.l].warp || !Array.isArray(LM[cur.l].warp.pts)) { if(typeof flash==='function') flash('Create a mesh grid first'); return; }
      const before = window.__lastRigPoseBefore, after = window.__lastRigPoseAfter;
      let b=before,a=after;
      if((!b||!a) && typeof isRig==='function'){
        // try bind-pose -> current pose for any rig/bone layer
        const rigLi = isRig(cur.l) ? cur.l : LM.findIndex(m=>m && (m.type==='rig'||m.type==='bone'));
        if(rigLi>=0){ b = LM[rigLi].bindPose || LM[rigLi].rig; a = (frames[cur.f]&&frames[cur.f].rig&&frames[cur.f].rig[rigLi]) || LM[rigLi].rig; }
      }
      if(!b||!a || typeof window.__boneEnvelopeDeform!=='function'){ if(typeof flash==='function') flash('Need bone pose delta (drag bone) or rig bind pose + current pose'); return; }
      const sEl=document.getElementById('warpBindStrength');
      let strength=sEl?+sEl.value:1; if(!Number.isFinite(strength)) strength=1; strength=Math.max(0,Math.min(1,strength));
      let moved=-1, pinned=0;
      if(window.AvaWarp && typeof window.AvaWarp.bindToBones==='function'){
        const res=window.AvaWarp.bindToBones(LM[cur.l].warp, b, a, {W, H, strength, deformFn:window.__boneEnvelopeDeform});
        if(!res.ok){ if(typeof flash==='function') flash(res.error||'Warp bind failed'); return; }
        LM[cur.l].warp=res.warp; moved=res.moved; pinned=res.pinned||0;
      } else {
        const pts = LM[cur.l].warp.pts.map((p,idx)=>{
          const sx = (typeof p.sx==='number')?p.sx:((idx%((LM[cur.l].warp.cols||3)+1))/((LM[cur.l].warp.cols||3)||1))*W;
          const sy = (typeof p.sy==='number')?p.sy:(Math.floor(idx/((LM[cur.l].warp.cols||3)+1))/((LM[cur.l].warp.rows||3)||1))*H;
          if(p.pinned) return {dx:+p.dx||0, dy:+p.dy||0, sx, sy, pinned:true};
          const srcPt=[sx+(+p.dx||0), sy+(+p.dy||0),1,0,0,0,0,'smooth'];
          const out = window.__boneEnvelopeDeform([srcPt], b, a)[0];
          return {dx:(+out[0]||sx)-sx, dy:(+out[1]||sy)-sy, sx, sy};
        });
        LM[cur.l].warp.pts = pts;
      }
      LM[cur.l].warp.on=true;
      if(typeof save==='function') save(); if(typeof render==='function') render();
      if(window.__warpRefresh) window.__warpRefresh();
      const pc=LM[cur.l].warp.pts.length;
      recordCommand('layer_warp_bind_bones',{layer:cur.l,points:pc,strength,moved,pinned});
      if(typeof flash==='function') flash('Warp mesh bound to bone pose delta ('+pc+' pts'+(strength<1?', strength '+strength:'')+(pinned?' - '+pinned+' pinned':'')+')');
    }); }
    window.__setLayerWarp = function(layerIndex, warp){ if(typeof LM==='undefined'||!LM[layerIndex]) return false; let w=warp||null; if(w && window.AvaWarp && typeof window.AvaWarp.serialize==='function') w=window.AvaWarp.serialize(w, W, H); LM[layerIndex].warp=w; if(window.__warpRefresh) window.__warpRefresh(); if(typeof save==='function') save(); if(typeof render==='function') render(); return true; };
    window.__createLayerWarpGrid = function(layerIndex, cols=3, rows=3){ if(typeof LM==='undefined'||!LM[layerIndex]) return false; LM[layerIndex].warp=makeGrid(cols, rows); window.__warpSelIdx=-1; if(window.__warpRefresh) window.__warpRefresh({syncSize:true, clearStatus:true}); if(typeof save==='function') save(); if(typeof render==='function') render(); return true; };
    window.__bindLayerWarpToBones = function(layerIndex, before, after, opts){ const m=LM&&LM[layerIndex]; if(!m||!m.warp||!Array.isArray(m.warp.pts)||!before||!after||typeof window.__boneEnvelopeDeform!=='function') return false; if(window.AvaWarp && typeof window.AvaWarp.bindToBones==='function'){ const res=window.AvaWarp.bindToBones(m.warp, before, after, Object.assign({W,H,deformFn:window.__boneEnvelopeDeform},opts||{})); if(!res.ok) return false; m.warp=res.warp; } else { const cols=m.warp.cols||3, rows=m.warp.rows||3; m.warp.pts = m.warp.pts.map((p,idx)=>{ const sx=(typeof p.sx==='number')?p.sx:((idx%(cols+1))/cols)*W; const sy=(typeof p.sy==='number')?p.sy:(Math.floor(idx/(cols+1))/rows)*H; if(p.pinned) return {dx:+p.dx||0, dy:+p.dy||0, sx, sy, pinned:true}; const out=window.__boneEnvelopeDeform([[sx+(+p.dx||0),sy+(+p.dy||0),1,0,0,0,0,'smooth']], before, after)[0]; return {dx:(+out[0]||sx)-sx, dy:(+out[1]||sy)-sy, sx, sy}; }); } m.warp.on=true; if(window.__warpRefresh) window.__warpRefresh(); if(typeof save==='function') save(); if(typeof render==='function') render(); return true; };
  }
  function boot(){
    panel();
    bindWarp();
    hook('align_shapes','__alignSelectedShapes');
    hook('distribute_shapes','__distributeSelectedShapes');
    hook('export_animated_svg','__exportAnimatedSVG');
    hook('export_svg_sequence','__exportSVGSequence');
    recordCommand('commands_panel_ready',{});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
