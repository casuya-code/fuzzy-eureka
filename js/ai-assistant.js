/* ===== Built-in AI Assistant (multi-provider router + local fallback + actions) ===== */
(function(){
  const panel=$('aiPanel'), btn=$('aiBtn'), close=$('aiClose'), log=$('aiLog'), input=$('aiIn'), send=$('aiSend');
  const pasteBtn=$('aiPaste'), clearBtn=$('aiClear'), toastEl=$('aiToast');
  if(!panel||!btn) return;
  const Router=(typeof window!=='undefined' && window.AvaAIRouter) ? window.AvaAIRouter : null;
  const Prompts=(typeof window!=='undefined' && window.AvaAIPrompts) ? window.AvaAIPrompts : null;
  const history=[];
  let lastRouteInfo=null;
  let asking=false;
  let toastTimer=0;
  let activeAbort=null;
  let bootRestoring=false;
  let transcript=[];
  const CHAT_KEY='flipbook.ai.chat.v2';
  const SEND_HTML = send ? send.innerHTML : 'Send';
  const STOP_HTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg><span>Stop</span>';

  function saveChat(){
    if(bootRestoring) return;
    try{ localStorage.setItem(CHAT_KEY, JSON.stringify({history:history.slice(-24), messages:transcript.slice(-40)})); }catch(e){}
  }
  function clearSavedChat(){ try{ localStorage.removeItem(CHAT_KEY); }catch(e){} }

  function remember(userText, assistantText){
    history.push({role:'user',content:userText},{role:'assistant',content:assistantText});
    if(history.length>24) history.splice(0,history.length-24);
    saveChat();
  }

  function projectSnapshot(){
    const safe=(fn,fb)=>{ try{ return fn(); }catch(e){ return fb; } };
    const isProc=safe(()=>typeof window._sceneIsProcedural==='function' && window._sceneIsProcedural(), false);
    const layers=safe(()=> (LM||[]).map((m,i)=>({index:i+1,name:m.n||('Layer '+(i+1)),type:m.type||'raster',visible:m.v!==0,locked:!!m.lock,hold:!!m.s,blend:m.blend||'source-over'})).slice(0,12), []);
    const scenes=safe(()=> (SC||[]).map((s,i)=>({name:(s&&s.name)||('Scene '+(i+1)),frames:s&&Array.isArray(s.frames)?s.frames.length:null})).slice(0,10), []);
    return {
      canvas:{ width:safe(()=>W,0), height:safe(()=>H,0) },
      fps:safe(()=>+(($('fps')||{}).value)||12,12),
      frameCount:safe(()=>frames.length,0),
      currentFrame:safe(()=>cur.f+1,1),
      currentLayer:safe(()=>cur.l+1,1),
      currentLayerName:safe(()=> (LM[cur.l]&&LM[cur.l].n)||'', ''),
      tool:safe(()=>tool,'brush'),
      playing:safe(()=>!!playing,false),
      currentScene:safe(()=>si+1,1),
      sceneCount:safe(()=>SC.length,0),
      cameraKeys:safe(()=>CAM.length,0),
      flashes:safe(()=> (typeof FLASHES!=='undefined'&&Array.isArray(FLASHES)?FLASHES.length:0),0),
      captions:safe(()=> (typeof CAPS!=='undefined'&&Array.isArray(CAPS)?CAPS.length:0),0),
      rigCount:safe(()=> (LM||[]).filter(m=>m&&m.type==='rig').length,0),
      scenes,
      layers,
      proceduralScene:!!isProc
    };
  }
  function localStatusAnswer(s){
    const t=String(s||'').toLowerCase();
    if(/\b(project (status|summary|state|info)|summar(y|ize) (my |the )?(current )?project|what('?s| is) in (my|the|this) (current )?project|(current|this) project (status|summary|state|info)|where am i\b|tell me about (my|the) (current )?project|describe (my|the) (current )?project|scene (status|summary|info))\b/.test(t)){
      const p=projectSnapshot();
      const layer=p.layers.find(l=>l.index===p.currentLayer);
      const scene=p.scenes[p.currentScene-1];
      return 'Project snapshot: '+p.canvas.width+'×'+p.canvas.height+' canvas · '+p.fps+' FPS · '+p.frameCount+' frame'+(p.frameCount===1?'':'s')+' · currently frame '+p.currentFrame+', layer '+p.currentLayer+' ('+((layer&&layer.name)||'?')+')\n'
        +'Scene: '+p.currentScene+' of '+p.sceneCount+(scene?' ('+scene.name+')':'')+' · tool: '+p.tool+' · '+(p.playing?'playing':'stopped')+'\n'
        +'Layers: '+(p.layers.map(l=>l.name+(l.type==='rig'?' [rig]':'')+(l.visible?'':' [hidden]')).join(', ')||'none')+'\n'
        +(p.proceduralScene?'This scene is a read-only procedural preview; drawing/editing is blocked. Use Copy scene / Save project, or click New for a drawable project.':'This is a regular drawable scene.');
    }
    return null;
  }

  function wantsProjectReview(s){
    const t=String(s||'').toLowerCase();
    if(/\b(qa|audit|diagnos\w*|health check|sanity check)\b/.test(t)) return true;
    if(/\breview\b/.test(t) && /\b(project|scene|animation|timeline|rig|my work|current)\b/.test(t)) return true;
    if(/\bcheck\b/.test(t) && /\b(my|the|this|current)\s+(project|scene|animation|timeline|work)\b/.test(t)) return true;
    if(/\bwhat('?s| is)\s+(wrong|broken|missing)\b/.test(t) && /\b(project|scene|animation|timeline|rig|here|this)\b/.test(t)) return true;
    return false;
  }
  function localReviewAnswer(s){
    if(!wantsProjectReview(s)) return null;
    return projectReview();
  }

  function projectReview(){
    const p=projectSnapshot();
    const at=(fn,fb)=>{ try{ return fn(); }catch(e){ return fb; } };
    const allLayers=at(()=>LM.map((m,i)=>({name:(m&&m.n)||('Layer '+(i+1)),type:(m&&m.type)||'raster',visible:!m||m.v!==0,locked:!!(m&&m.lock),hold:!!(m&&m.s)})),p.layers);
    const rigCount=allLayers.filter(l=>l.type==='rig').length;
    const hidden=allLayers.filter(l=>!l.visible), locked=allLayers.filter(l=>l.locked), holdCount=allLayers.filter(l=>l.hold).length;
    const heldFrames=at(()=>frames.reduce((n,f)=>n+Math.max(1,+(f.h||1)),0),p.frameCount);
    const duration=p.fps>0?heldFrames/p.fps:0;
    const rigPoseKeys=at(()=>frames.reduce((n,f)=>n+Object.keys((f&&f.rig)||{}).length,0),0);
    const camKeys=p.cameraKeys||0, flashes=p.flashes||0, captions=p.captions||0;
    const issues=[], wins=[], next=[];
    if(p.proceduralScene){
      wins.push('Valid procedural scene preview ('+((p.scenes[0]&&p.scenes[0].name)||'spec')+'). The dock, playback, Copy scene, Save project and export work; edit tools are intentionally locked.');
    } else {
      if(p.frameCount>=8) wins.push(`${p.frameCount} frames (${duration.toFixed(2)}s at ${p.fps} FPS)`);
      else if(p.frameCount>1) wins.push(`${p.frameCount} frames — enough to start, add more for full action arcs`);
      if(rigCount>0) wins.push(`${rigCount} rig layer${rigCount===1?'':'s'} with ${rigPoseKeys} keyed pose slot${rigPoseKeys===1?'':'s'}`);
      if(camKeys>0) wins.push(`${camKeys} camera key${camKeys===1?'':'s'}`);
      if(flashes>0) wins.push(`${flashes} impact/flash item${flashes===1?'':'s'}`);
      if(captions>0) wins.push(`${captions} caption${captions===1?'':'s'}`);
      if(p.sceneCount>1) wins.push(`${p.sceneCount} scenes in this project`);
      if(holdCount) wins.push(`${holdCount} hold/static layer${holdCount===1?'':'s'} — useful for backgrounds/props`);
      if(!wins.length) wins.push('Canvas is ready for drawing.');
      if(!p.frameCount) issues.push('No frames found in this scene.');
      else if(p.frameCount<4) issues.push(`Very short timeline (${p.frameCount} frame${p.frameCount===1?'':'s'}). Add frames; the Director needs ~2-3s (24-40 frames at 12 FPS).`);
      if(p.fps<6) issues.push(`Very low FPS (${p.fps}). Try 10-12 FPS for readable action or 24 FPS for smoother motion.`);
      if(p.fps>30) issues.push(`High FPS (${p.fps}). Check that holds/exposure are intentional; 24 FPS is usually plenty for 2D action.`);
      if(rigCount===0) issues.push('No Rig layer yet. For stickman action click +Rig, or ask AI: "create a jump animation 16 frames".');
      else if(rigPoseKeys<=rigCount && p.frameCount>1) issues.push('The rig has only its starting pose keyed. Add pose keys or an animation preset so it does not hold still.');
      if(hidden.length) issues.push(`${hidden.length} hidden layer${hidden.length===1?'':'s'}: ${hidden.map(l=>l.name).join(', ')}. Show them before export.`);
      if(locked.length) issues.push(`${locked.length} locked layer${locked.length===1?'':'s'}: ${locked.map(l=>l.name).join(', ')}. Unlock the layer you want to edit.`);
      if(!camKeys) issues.push('No camera keys yet. Use "add camera shake" for impacts, or set camera keys for pans/zooms.');
      if(!flashes) issues.push('No impact FX yet. Try "make it more dramatic" to add camera shake + impact flash.');
      const active=allLayers[p.currentLayer-1];
      if(active && !active.visible) issues.push(`Active layer "${active.name}" is hidden, so drawing appears to do nothing.`);
      if(active && active.locked) issues.push(`Active layer "${active.name}" is locked; unlock it before drawing.`);
      if(p.frameCount>1 && p.playing) issues.push('Playback is currently running; stop before making edits.');
      next.push(rigCount===0?'Add a Rig layer (+Rig), or ask AI for a 16-frame jump/punch/walk animation.':'Use "make it more dramatic" at the impact frame, or add pose motion with an AI preset.');
      if(p.frameCount<8) next.push('Add frames or ask AI for a 16-frame preset so there is room for anticipation, action and recovery.');
      if(!p.proceduralScene) next.push('Use AI Review again after edits, or send the idea to Director Coach for a guided step plan.');
    }
    if(p.proceduralScene){
      issues.push('Procedural scenes are read-only previews: drawing, timeline/rig/FPS edits are blocked inside the app. Change the source JSON and reopen, or click New / New at size for a drawable project.');
      next.push('Press Play or use the Act / Speed / PRINT SPEED dock to review timing.','Use Save project to keep the linked script, or Copy scene to duplicate it.','Click New or New at size when you want to draw or edit normally.');
    }
    return '### Project review\n'
      +`**Snapshot:** ${p.canvas.width}×${p.canvas.height} · ${p.fps} FPS · ${p.frameCount} frame${p.frameCount===1?'':'s'} · ${duration.toFixed(2)}s · ${p.sceneCount} scene${p.sceneCount===1?'':'s'} · ${allLayers.length} layer${allLayers.length===1?'':'s'} · ${rigCount} rig${rigCount===1?'':'s'}\n`
      +'\n**Looks good**\n'+wins.slice(0,6).map(s=>'- '+s).join('\n')+'\n'
      +'\n**Issues to fix**\n'+(issues.length?issues.slice(0,7).map(s=>'- '+s).join('\n'):'- No blocking issues found in this project snapshot.')+'\n'
      +'\n**Suggested next steps**\n'+next.slice(0,4).map(s=>'- '+s).join('\n');
  }

  function toast(msg){
    if(!toastEl) return;
    toastEl.textContent=msg||'';
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>toastEl.classList.remove('show'),1800);
  }

  async function writeClipboard(text){
    text=String(text||'');
    try{
      if(navigator.clipboard && navigator.clipboard.writeText){ await navigator.clipboard.writeText(text); return true; }
    }catch(e){}
    try{
      const ta=document.createElement('textarea');
      ta.value=text; ta.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta); ta.select();
      const ok=document.execCommand('copy'); ta.remove(); return ok;
    }catch(e){ return false; }
  }

  const ICON_COPY='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>';
  const ICON_FWD='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 00-6 6v4"/></svg>';
  const ICON_BOT='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5l2 6 6.2 2-6.2 2-2 6-2-6-6.2-2 6.2-2 2-6z"/></svg>';
  const ICON_USER='<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></svg>';

  function escHtml(s){ return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function fmtInline(s){
    // Protect inline code first so URLs/bold inside it are not re-parsed.
    const codes=[];
    s=String(s).replace(/`([^`]+)`/g,(m,c)=>{ codes.push('<code>'+c+'</code>'); return '\u0001'+(codes.length-1)+'\u0001'; });
    s=s.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
    s=s.replace(/(https?:\/\/[^\s<>\u0001]+)/g,(m,url)=>{
      let trail='';
      while(/[.,;:!?*_)\]}]+$/.test(url)){ trail=url.slice(-1)+trail; url=url.slice(0,-1); }
      if(!url) return m;
      return '<a href="'+url+'" target="_blank" rel="noopener">'+url+'</a>'+trail;
    });
    s=s.replace(/\u0001(\d+)\u0001/g,(m,i)=>codes[+i]);
    return s;
  }
  // Sanitize inline/fenced SVG diagrams before embedding (no scripts, handlers,
  // foreignObject, iframes or javascript: URLs).
  function sanitizeSvg(raw){
    let s=String(raw||'').trim();
    const start=s.search(/<svg[\s>]/i);
    if(start<0) return '';
    s=s.slice(start);
    const end=s.toLowerCase().lastIndexOf('</svg>');
    if(end<0) return '';
    s=s.slice(0,end+6);
    s=s.replace(/<script[\s\S]*?<\/script>/gi,'');
    s=s.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi,'');
    s=s.replace(/<(iframe|object|embed|audio|video)[\s\S]*?<\/\1>/gi,'');
    s=s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'');
    s=s.replace(/(?:href|xlink:href|src)\s*=\s*("|')\s*javascript:[^"']*\1/gi,'');
    s=s.replace(/<svg\b/i,'<svg class="ai-diagram-svg" focusable="false" aria-hidden="true"');
    return s;
  }
  function renderCodeBlock(text, lang){
    const l=String(lang||'').toLowerCase().trim();
    const body=String(text||'');
    const first=body.trim().split(/\r?\n/)[0]||'';
    const looksMermaid=/^(mermaid|graph|flowchart|sequencediagram|classdiagram|statediagram|erdiagram|gantt|pie|journey|gitgraph|mindmap|timeline)/i.test(first.trim());
    if(l==='mermaid' || l==='dot' || l==='graphviz' || looksMermaid){
      const cap=l==='mermaid'||looksMermaid?'Mermaid diagram':'Diagram source';
      return '<div class="ai-diagram" role="group" aria-label="'+escHtml(cap)+'"><div class="ai-diagram-cap">'+escHtml(cap)+'</div><pre class="ai-diagram-pre"><code>'+escHtml(body)+'</code></pre></div>';
    }
    if(l==='svg' || /^<svg[\s>]/i.test(body.trim())){
      const svg=sanitizeSvg(body);
      if(svg) return '<div class="ai-diagram ai-diagram-svg" role="img" aria-label="SVG diagram">'+svg+'</div>';
    }
    const cls=l?(' class="language-'+escHtml(l)+'"'):'';
    return '<pre class="ai-code"><code'+cls+'>'+escHtml(body)+'</code></pre>';
  }
  function renderRich(raw){
    const lines=String(raw||'').split(/\r?\n/);
    let html='', list=null, code=null, codeLang='', table=null;
    const closeList=()=>{ if(list){ html+='</'+list+'>'; list=null; } };
    const flushCode=()=>{ if(code!==null){ html+=renderCodeBlock(code.join('\n'), codeLang); code=null; codeLang=''; } };
    const splitRow=row=>{
      let r=String(row).trim();
      if(r.startsWith('|')) r=r.slice(1);
      if(r.endsWith('|')) r=r.slice(0,-1);
      return r.split('|').map(c=>c.trim());
    };
    const isTableRow=trim=>/^\|.*\|$/.test(trim) || /^\|/.test(trim);
    const isSepRow=trim=>/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(trim);
    const closeTable=()=>{
      if(!table) return;
      const rows=table.rows;
      if(table.hasHeader && rows.length){
        const head=rows[0], bodyRows=rows.slice(1);
        let h='<div class="ai-table-wrap" tabindex="0" role="region" aria-label="Scrollable table"><table class="ai-table"><thead><tr>';
        for(const c of head) h+='<th>'+fmtInline(escHtml(c))+'</th>';
        h+='</tr></thead><tbody>';
        for(const r of bodyRows){
          h+='<tr>';
          for(let i=0;i<head.length;i++) h+='<td>'+fmtInline(escHtml(r[i]!==undefined?r[i]:''))+'</td>';
          h+='</tr>';
        }
        h+='</tbody></table></div>';
        html+=h;
      } else {
        // Not a valid table (no separator row): render rows as plain lines.
        for(const r of rows) html+='<p>'+fmtInline(escHtml('| '+r.join(' | ')+' |'))+'</p>';
      }
      table=null;
    };
    for(let i=0;i<lines.length;i++){
      const line=lines[i];
      if(code!==null){
        if(/^```\s*$/.test(line.trim())) flushCode(); else code.push(line);
        continue;
      }
      const trim=line.trim();
      const fenceOpen=trim.match(/^```([\w-]*)\s*$/);
      if(fenceOpen){ closeList(); closeTable(); code=[]; codeLang=fenceOpen[1]||''; continue; }
      if(!trim){
        // Tolerate blank lines between consecutive table rows (models often add them).
        if(table){
          let j=i+1;
          while(j<lines.length && !lines[j].trim()) j++;
          if(j<lines.length && isTableRow(lines[j].trim())){ i=j-1; continue; }
          closeTable();
        }
        closeList(); continue;
      }
      if(table){
        if(isTableRow(trim)){
          if(isSepRow(trim)){ table.hasHeader=true; continue; }
          table.rows.push(splitRow(trim)); continue;
        }
        // A new non-table line ends the table before normal processing.
        closeTable();
      }
      if(isTableRow(trim) && (i+1<lines.length ? /^\s*\|?\s*:?-{2,}:?/.test(lines[i+1]||'') : false)){
        // only start a table when a separator row follows (after optional blank lines)
        let j=i+1;
        while(j<lines.length && !lines[j].trim()) j++;
        if(j<lines.length && isSepRow(lines[j].trim())){
          closeList(); table={rows:[splitRow(trim)],hasHeader:false};
          // consume separator (and any blanks) on next iterations
          i=j-1; table.hasHeader=true; continue;
        }
      }
      if(/^<svg[\s>]/i.test(trim)){
        let j=i, buf='';
        while(j<lines.length){ buf+=(buf?'\n':'')+lines[j]; if(/<\/svg>/i.test(lines[j])) break; j++; }
        const svg=sanitizeSvg(buf);
        if(svg){ closeList(); html+='<div class="ai-diagram ai-diagram-svg" role="img" aria-label="SVG diagram">'+svg+'</div>'; i=j; continue; }
      }
      if(/^#{1,5}\s+/.test(trim)){ closeList(); html+='<h4>'+fmtInline(escHtml(trim.replace(/^#{1,5}\s+/,'')))+'</h4>'; continue; }
      if(/^[-*•]\s+/.test(trim)){ if(list!=='ul'){ closeList(); html+='<ul>'; list='ul'; } html+='<li>'+fmtInline(escHtml(trim.replace(/^[-*•]\s+/,'')))+'</li>'; continue; }
      if(/^\d+[.)]\s+/.test(trim)){ if(list!=='ol'){ closeList(); html+='<ol>'; list='ol'; } html+='<li>'+fmtInline(escHtml(trim.replace(/^\d+[.)]\s+/,'')))+'</li>'; continue; }
      closeList();
      const lm=trim.match(/^(Feature|Where|Related|Note|Tip|Score|QA|Example|Why|Online AI unavailable|Action execution error):?\s+(.*)$/i);
      if(lm){ html+='<p><strong>'+escHtml(lm[1])+':</strong> '+fmtInline(escHtml(lm[2]))+'</p>'; }
      else html+='<p>'+fmtInline(escHtml(trim))+'</p>';
    }
    if(code!==null) flushCode();
    closeTable();
    closeList();
    return html || '';
  }

  function closeForwardMenus(){
    document.querySelectorAll('.ai-forward-menu').forEach(m=>{
      if(m._off) document.removeEventListener('click',m._off,true);
      m.remove();
    });
  }
  function openForwardMenu(anchor, text){
    closeForwardMenus();
    const menu=document.createElement('div'); menu.className='ai-forward-menu';
    const add=(label,fn)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=label; b.onclick=(e)=>{ e.stopPropagation(); closeForwardMenus(); fn(); }; menu.appendChild(b); };
    add('Copy text', async()=>{ const ok=await writeClipboard(text); toast(ok?'Copied to clipboard':'Copy failed'); });
    add('Send to Director Coach', ()=>{
      const idea=$('directorIdea'), dp=$('directorPanel'), db=$('directorBtn');
      if(idea){ idea.value=text; idea.dispatchEvent(new Event('input',{bubbles:true})); }
      panel.classList.remove('show'); btn.setAttribute('aria-expanded','false');
      if(dp){ dp.classList.add('show'); if(db) db.setAttribute('aria-expanded','true'); }
      if(idea){ idea.focus(); try{ idea.setSelectionRange(idea.value.length,idea.value.length); }catch(e){} }
      toast('Sent to Director Coach');
    });
    if(navigator.share) add('Share...', async()=>{ try{ await navigator.share({title:'Flipbook AI',text}); }catch(e){} });
    anchor.appendChild(menu);
    // Keep the menu inside the chat log: open upward near the bottom when needed.
    const lr=log.getBoundingClientRect(), mr=menu.getBoundingClientRect();
    if(mr.bottom > lr.bottom - 6) menu.classList.add('up');
    if(menu.getBoundingClientRect().top < lr.top + 6) menu.classList.remove('up');
    setTimeout(()=>{
      if(!menu.isConnected) return;
      const off=e=>{ if(!menu.contains(e.target)) closeForwardMenus(); };
      menu._off=off;
      document.addEventListener('click',off,true);
    },0);
  }

  function attachActions(bubble){
    const body=bubble._body; if(!body || body.querySelector('.ai-actions')) return;
    const acts=document.createElement('div'); acts.className='ai-actions';
    const copy=document.createElement('button'); copy.type='button'; copy.className='ai-act'; copy.title='Copy message'; copy.setAttribute('aria-label','Copy message'); copy.innerHTML=ICON_COPY+'<span>Copy</span>';
    const fwd=document.createElement('button'); fwd.type='button'; fwd.className='ai-act'; fwd.title='Forward message'; fwd.setAttribute('aria-label','Forward message'); fwd.innerHTML=ICON_FWD+'<span>Forward</span>';
    copy.onclick=async(e)=>{ e.stopPropagation(); const ok=await writeClipboard(bubble._rawText||''); if(ok){ copy.classList.add('copied'); const lbl=copy.querySelector('span'); if(lbl) lbl.textContent='Copied'; toast('Copied to clipboard'); setTimeout(()=>{ copy.classList.remove('copied'); if(lbl) lbl.textContent='Copy'; },1400); } else toast('Copy failed'); };
    fwd.onclick=(e)=>{ e.stopPropagation(); if(acts.querySelector('.ai-forward-menu')){ closeForwardMenus(); return; } openForwardMenu(acts, bubble._rawText||''); };
    acts.append(copy,fwd);
    if(bubble._ts){ const tm=document.createElement('span'); tm.className='ai-time'; try{ tm.textContent=new Date(bubble._ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}); }catch(e){ tm.textContent=String(bubble._ts); } acts.appendChild(tm); }
    body.appendChild(acts);
  }

  function setMsgText(el, text){
    el._rawText=String(text||'');
    el.innerHTML=renderRich(text);
    el.classList.remove('ai-plain');
    attachActions(el);
    if(!bootRestoring){
      if(el._txIndex==null){ el._txIndex=transcript.length; transcript.push({who:(el._row&&el._row.classList.contains('user'))?'user':'bot', text:el._rawText, ts:el._ts||Date.now()}); }
      else { transcript[el._txIndex].text=el._rawText; transcript[el._txIndex].ts=el._ts; }
      saveChat();
    }
    log.scrollTop=log.scrollHeight;
  }

  function addMsg(text, who='bot', opts={}){
    const row=document.createElement('div'); row.className='aiMsg '+who;
    const av=document.createElement('div'); av.className='ai-avatar'; av.setAttribute('aria-hidden','true'); av.innerHTML=who==='bot'?ICON_BOT:ICON_USER;
    const body=document.createElement('div'); body.className='ai-body';
    const bubble=document.createElement('div'); bubble.className='ai-bubble';
    bubble._row=row; bubble._body=body; bubble._rawText=''; bubble._ts=opts.ts||Date.now();
    if(opts.txIndex!=null) bubble._txIndex=opts.txIndex;
    body.appendChild(bubble); row.append(av,body); log.appendChild(row);
    if(opts.typing){ bubble.innerHTML='<span class="aiTyping" aria-label="Thinking"><i></i><i></i><i></i></span>'; }
    else setMsgText(bubble, text);
    log.scrollTop=log.scrollHeight;
    return bubble;
  }
  function addSuggestions(items){
    if(!items||!items.length) return;
    const wrap=document.createElement('div'); wrap.className='ai-sug-row';
    items.forEach(it=>{
      const b=document.createElement('button'); b.type='button'; b.className='ai-sug'; b.textContent=it.label;
      b.onclick=()=>{ if(asking) return; log.querySelectorAll('.ai-act-regen').forEach(x=>x.remove()); if(it.action){ addMsg(it.label,'user'); let res; try{ res=tryLocalActionCommand(it.action) || localAnswer(it.action); }catch(e){ res='Action failed: '+((e&&e.message)||e); } addMsg(res,'bot'); remember(it.label,res); addSuggestions(suggestionsFor(it.action,res)); } else { ask(it.prompt||it.label); } };
      wrap.appendChild(b);
    });
    log.appendChild(wrap); log.scrollTop=log.scrollHeight;
  }

  function markLastAnswer(bubble, prompt){
    log.querySelectorAll('.ai-act-regen').forEach(b=>b.remove());
    if(!bubble || !bubble._body) return;
    bubble._regenPrompt=prompt;
    const actions=bubble._body.querySelector('.ai-actions'); if(!actions) return;
    const btn=document.createElement('button'); btn.type='button'; btn.className='ai-act ai-act-regen'; btn.title='Regenerate answer'; btn.setAttribute('aria-label','Regenerate answer');
    btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 11-2.64-6.36"/><path d="M21 3v6h-6"/></svg><span>Regenerate</span>';
    btn.onclick=(e)=>{ e.stopPropagation(); if(asking){ toast('Please wait for the current answer'); return; } regenerateFrom(bubble); };
    const tm=actions.querySelector('.ai-time');
    if(tm) actions.insertBefore(btn,tm); else actions.appendChild(btn);
  }
  async function regenerateFrom(bubble){
    const prompt=bubble && bubble._regenPrompt; if(!prompt || asking) return;
    closeForwardMenus();
    const nxt=bubble._row && bubble._row.nextElementSibling;
    if(nxt && nxt.classList.contains('ai-sug-row')) nxt.remove();
    if(history.length>=2 && history[history.length-1].role==='assistant' && history[history.length-2].role==='user' && history[history.length-2].content===prompt) history.splice(history.length-2,2);
    await ask(prompt,{regenBubble:bubble});
  }

  const KB=[
    {t:'Best story direction (recommended)', k:['best direction','what should i make','what to make','story idea','video idea','channel idea','content idea','what works','best format','stick to','creative direction','recommendation'], a:"**Best direction (stick to this):** short, wordless stickman stories that mix **action, comedy, and a clear everyday problem**.\n\n1. **Make the idea instantly clear** ? familiar situation + a visual twist (e.g. battling a phone notification, or getting chased after clicking the wrong button).\n2. **Distinct characters** ? different colors/behavior (impulsive+fast vs calm+clever) and poses that show personality.\n3. **Weighty movement** ? brief windup, sharp impact, reaction with momentum; use screen shake/dust sparingly.\n4. **Escalate** ? small problem -> harder complication -> clever payoff or reversal.\n5. **Concise/readable** ? no long intro; movement/visual cues carry the story; captions only when useful.\n\n**Solid format (30?60s):** familiar problem -> funny/surprising escalation -> clever resolution -> loopable ending or simple viewer question.\n**Repeatable themes:** science/\"what if?\", history, or everyday comedy (action as visual style, topic/lesson drives the episode).\n\n*Evidence note:* audience %/view-count claims are leads, not proof. The dependable takeaway is clear storytelling, distinct characters, readable movement, escalation, and satisfying ending.", where:'Use Director Coach for a step plan; start with a simple everyday problem + visual twist.'},
    {t:'Draw / Brush / Text', k:['draw','brush','paint','sketch','pen','pencil','stroke','text','font','write'], a:"To draw:\n1. Click Brush (B) in the left toolbar.\n2. Pick Colour and Size.\n3. Draw on the canvas.\n4. Use Eraser (E) to erase.\n5. Use Undo/Redo if needed.\n\nText tool: click Text (X), type text in the right panel Text field, choose font/size, then click canvas to place it. Text also supports Dynamic tokens ({frameNo}, {total}, {fps}, {timecode}, ...), letter Spacing, Path (Arc up/Arc down/Wave/Custom), per-character Char Anim (Typewriter/Fade/Pop/Wave with Stagger/Duration/Amp), Load font (embedded in SVG and persisted in the project), Glyph outlines with true transparent hole rings, and Text SVG.\nTip: Smoothing makes lines steadier.", where:'Left toolbar: Brush / Eraser / Text / Colour / Size / Smoothing'},
        {t:'Layers / reorder / multi-select', k:['layer','layers','reorder layer','move layer','multi select layers','folder drag','drag layer'], a:"Layers panel: select/rename/hide/lock/solo/opacity/mask/guide. Ctrl/Cmd-click toggles multi-select, Shift-click selects range. Drag selected layer(s) to reorder. Dragging a folder moves the folder and its descendants as a block. Drop on a folder middle area to nest/unnest (mask-source drag assignment still works).", where:'Right panel: Layers list'},
{t:'Move / Rotate / Scale', k:['move','rotate','scale','transform','resize'], a:"Use Move (M), Rotate (T), Scale (S) from the left toolbar. For normal layers transforms are non-destructive (Reset transform available). For rig layers, use these to move/adjust the rig.", where:'Left toolbar: Move/Rotate/Scale; Right panel: Reset transform'},
    {t:'Fill / Shapes / Lasso / Stamp / Beam', k:['fill','bucket','line','box','ellipse','lasso','stamp','beam','laser'], a:"Left toolbar tools: Fill (G), Line (L), Box (R), Ellipse (O), Lasso (A), Stamp (P), Beam (Y). Beam uses the Beam length slider and glow settings.", where:'Left toolbar'},
    {t:'Vector shapes, Ink bottle and merge draw modes', k:['ink bottle','ink tool','ink fill','pick style','clear fill','merge shape','merge raster','draw mode','object drawing','vector shapes','vector fill','gradient fill','svg export'], a:"Vector shapes & SVG panel: create/edit closed vector shapes with solid or linear/radial gradient fills, stroke Cap/Join/Taper, width profiles, boolean ops, align/distribute, and SVG frame/sequence/animated export (see the other vector answers for details).\nInk bottle: the panel's Ink bottle section has Ink mode (Stroke / Fill / Both / Clear fill), Target (Selected / All), Apply ink, Clear fill, Pick style and Ink tool (K). Pick style copies the selected shape's stroke plus solid or gradient fill stops and angle into the panel controls; Apply ink applies the style to selected shapes or all shapes on the layer in one undo step. With the Ink tool, clicking a shape applies to it (or to the whole multi-selection if it is part of one).\nVector tool > Draw mode: Object keeps freehand strokes as editable vector objects with pressure/width profiles; Merge raster bakes the stroke into raster pixels on the active layer; Merge shape turns the stroke into a closed ribbon and boolean-unions it into shapes under the stroke (or explicitly selected shapes), preserving the target style, and leaves a standalone ribbon if nothing is hit. Raster brush/shape tools remain raster tools and are not converted into vector objects.", where:'Left toolbar + Vector shapes & SVG panel'},
    {t:'Layers', k:['layer','layers','add layer','delete layer','merge','hide','opacity','hold'], a:"Right sidebar > Layers: Add, +Rig, Delete, Up/Down, Merge down, Copy to range, Reset transform. Each layer has visibility (V), hold (H), and opacity.", where:'Right sidebar: Layers'},
    {t:'Animation / Timeline', k:['animate','animation','frame','timeline','onion','fps','play'], a:"Workflow: draw frame 1 -> add/duplicate frames -> enable Onion frames -> make small changes -> set FPS -> Play. Timeline is at the bottom.", where:'Bottom timeline + Right panel: Onion frames'},
    {t:'Frame timeline ops / multi-frame edit / 12-24 dual track', k:['frame selection','multi-frame selection','multi select frames','discontinuous','drag box selection','drag-box','reorder frames','drag reorder','move frames','multi-frame edit','edit multiple frames','apply to selected','12/24','dual track','dual-track','pose lane','pose key 12','render key 24','sync slots','pose step'], a:"Bottom timeline frame thumbnails: click selects one frame; Shift+click selects a contiguous From/To range; Ctrl/Cmd+click toggles discontinuous frame selection. Alt+drag on thumbnails or drag on empty timeline space draws a selection box; hold Ctrl/Cmd while dragging to add to the existing selection. Contiguous sets update From/To; discontinuous sets clear From/To and show the selected count in the info line. Delete, Copy, Duplicate range, Remove range and Tag range act on the selected frames. Drag a thumbnail (or the selected block) left/right to reorder frames; a cyan drop line marks the insertion point, and layer timeline keys/spans, camera keys, FX/flash markers, captions and legacy layer keys remap to stay attached. Multi-frame edit (checkbox in the timeline bar): select other frames, turn it on, and selected targets appear as cyan/pink ghosts on the stage; canvas edits that commit through the active layer copy the current-frame active-layer content to each target (other layers untouched, ghosts not exported). Apply to selected does the same copy on demand. 12/24 dual button: turns on a 24 fps render timeline plus a 12 fps pose lane strip under the thumbnails; slots P1, P2, ... group frame pairs (1-2, 3-4, ...), numbered buttons jump to either 24 fps frame, Pose key 12 snaps to the even frame of the slot and sets the active-layer key, Render key 24 sets a key on the exact current frame, Sync slots marks even frames and clears odd pose marks. Turning dual off restores the previous FPS/on-twos/pose-step state. Limits: the pose lane is an authoring view over one shared frame list, not a second stored animation track; rig poses still use pose keys.", where:'Bottom timeline: frame thumbnails and timeline bar'},
    {t:'Rig / Stickman', k:['rig','stickman','pose','joint','spine','interpolate','quadruped','humanoid','rig template','copy pose','paste pose','side profile','contrapposto','anticipation','follow through'], a:"Add a Rig layer (+Rig, or +Humanoid / +Quadruped rig templates). Drag joints on canvas. Use Keyframe pose, Int. Rig Poses, Reset/Flip/Duplicate. Pose Presets include Idle, Walk Contact, Walk Pass, Walk Contact B, Walk Pass B, Run, Run Pass, Guard, Crouch, Wind-Up, Punch, Uppercut, Flying Kick, Knockback, Neutral, Tucked Flip, Landing Crouch, Hover Guard — dynamic side / three-quarter profile poses facing right with planted weight-bearing leg plus angled contrapposto leg, sharp straight two-bone limbs with distinct knee/elbow angles, limbs in negative space, and anticipation/follow-through (Wind-Up coils back with a dropped lead shoulder and bent guard arm (no early jab), Punch drives the chest and shoulder forward with full arm extension, Flying Kick leads with a clean diagonal leg plus counter-balanced arms, Tucked Flip is a compact ball lifted high off the ground with the head circle kept clear of the limbs so it pops during spins, Hover Guard hovers in a side-profile guard with knees angled forward (not a front-facing squat), and Walk Pass / Walk Pass B swing arms naturally along the side plane; Neutral relaxes the arms the same way, back arm slightly behind the hip and front arm slightly forward, like Idle). Every built-in preset keeps exact default spine/arm/leg bone lengths (shoulder span narrowed for profile foreshortening); plus Copy pose / Paste pose and Export poses for sharing a pose library JSON (full rig/template/bones preserved on import). Rig pose interpolation preserves bone lengths and sweeps limbs along rotational arcs; humanoid rigs render as a filled silhouette with crisp tapered two-segment limbs and a torso silhouette (SVG export matches). Red spine handle bends torso while keeping the hip planted. Props can attach to hands; Pivot X/Y changes prop anchor; Throw Prop releases it.", where:'Right panel: Stickman Rig'},
    {t:'Bone Rig Editor & weight maps (queue 22/25 pass 2)', k:['bone rig editor','bone hierarchy','rename bone','reparent bone','bone parent cycle','validate rig','delete bone subtree','weight map','weight paint falloff','weight heatmap','show weights','smooth weights','limit influences','normalize weights','auto weights','bind pose','bone layer'], a:"Rig phase side panel: Bone Rig Editor card (requires a rig/bone layer). Hierarchy tools: select custom bone, Rename (remaps joints, metadata, child parents, poles, shape weights), Parent dropdown + Set parent (base/custom joints, self/cycle rejected), Validate rig, Dup bone, Del bone (subtree + bind pose + weights). Weight map editor: Falloff (smooth/soft/linear/sharp/constant), Mode (replace/add/subtract/max), Radius, Display radius scale, Show weights heatmap overlay (editor-only node colors), Smooth, Limit N influences, Normalize, Auto, Clear bone, stats line. Pointer Weight paint uses those falloff/mode/radius settings. Bind pose and boneLayer flag persist via project pack/unpack. Limits: vector-shape per-point weights only; no mesh-vertex/raster weight painting; no pose mirroring across skeletons.", where:'Right panel: Rig phase > Bone Rig Editor'},
    {t:'IK Constraints & Pole (queue 23 pass 2)', k:['ik constraint','pole target','pole vector','chain root','ik stiffness','lock joint','pole angle','pole weight','solve ik','drag pole','ik validation','analytic ik','ccd ik'], a:"Rig phase side panel: IK Constraints & Pole card (rig/bone layer). Pick end bone, set Chain root (auto/ancestor), Solver (Auto/Analytic/CCD), Enabled, Lock joint, Stiffness, Pole weight, Pole angle, Iterations, Tolerance. Apply IK stores metadata on the bone; Clear IK removes IK metadata (keeps pole); Place pole arms canvas click; drag cyan pole handle on canvas to steer bend (re-solves); Clear pole removes target; Solve now applies visible settings and solves; Validate IK reports issues. Analytic = unlimited 2-bone (3-joint) pole-vector solve; CCD fallback for limited/locked/long chains. IK metadata and poleTargets persist in project pack/unpack. Limits: 2D only, no 3D pole axis, no IK/FK blend layers/constraint graph, stiffness is target damping.", where:'Right panel: Rig phase > IK Constraints & Pole'},
    {t:'Warp mesh pass 2 (queue 24 pass 2)', k:['warp mesh','mesh warp','warp grid','warp pin','pin warp point','unpin warp','resample warp','mesh resample','smooth warp mesh','warp validate','warp bind strength','bind mesh','warp edit','warp mesh card'], a:"Layer controls: Warp mesh card under Warp / Reset warp / Mesh grid / Bind mesh / Warp edit. Cols/Rows (1-12) + Resample rebuilds the grid while bilinearly carrying offsets and pins (converts 4-corner warp). Warp edit lets you click/drag grid points; Pinned points (cyan overlay) cannot move. Pin point toggles selected point, Unpin all clears pins, Smooth relaxes offsets while pins stay fixed, Validate reports points/triangles/degenerate triangles. Bind mesh applies bone-envelope pose delta with Bind strength 0-1 and skips pinned points. Project pack/unpack persists warp grid, offsets, pins and showGrid. Limits: raster/image layers only (no vector/rig mesh skinning), affine textured triangles, no per-frame mesh tween workflow.", where:'Right panel: Layer controls > Warp mesh card'},
    {t:'Rig templates library & pose template refs (queue 26 pass 2)', k:['rig templates','rig template library','bird rig','spider rig','custom rig template','save rig pose','apply rig template','rig template pack','templateRef','pose template reference','rigTemplates'], a:"Rig phase side panel: Rig Templates card with built-in Humanoid, Quadruped, Bird and Spider templates plus custom templates. Select a template and click + Add layer to create a rig layer, or Apply to replace the selected rig layer pose with the template while keeping hip position, stroke/width/head style and scale. Save pose captures the current rig as a named custom template normalized to canvas size; Rename and Del manage custom templates; Export writes rig-templates.json (flipbook-rig-templates v1) and Import merges packs or arrays (duplicate names skipped, invalid entries reported). Saved poses from templated rigs record templateRef, shown in the pose button tooltip; pose library export includes custom templates and meta.templateIds, and import restores both the templates and templateRef metadata. Custom templates and layer rigTemplate ids persist in project JSON (rigTemplates, pack/unpack, schema-sanitized). Bird and Spider render as custom stick-bone chains. Limits: one static pose/skeleton per template (no animated template clips), custom bone chains render as stick bones (no per-template torso/silhouette art), sharing is file export/import plus project persistence (no cloud/live link).", where:'Right panel: Rig phase > Rig Templates'},
    {t:'Rig SVG effects and motion smear (queue 27 pass 2)', k:['rig svg export','rig svg filter','rig layer fx svg','svg rig glow','svg rig shadow','svg rig blur','svg rig smear','rig smear svg','rig motion smear','vector smear','rig velocity blur','data-rig-fx','data-rig-smear','AvaRigSVG'], a:"Exporting a rig layer to SVG/frame sequence now vectorizes supported layer FX with SVG filter primitives via window.AvaRigSVG: blur (feGaussianBlur), color adjust (saturation/hue/brightness/contrast/invert), glow (multi-pass blur+flood+merge), drop shadow (feDropShadow), tint and advanced color. Filter metadata is written on the rig group (data-rig-fx) and unsupported effects (chroma, bevel, gradient glow) are listed in data-rig-fx-unsupported; unsupported-only stacks fall back to plain vector geometry. Automatic rig smear and per-limb velocity blur also export as vector trail lines (data-rig-smear, data-kind=auto/vel) based on the previous frame pose, respecting Auto smear off and limb-only velocity settings. Limits: SVG filters can differ slightly from canvas across browsers; chroma/bevel/gradient glow/3D projection stay canvas-only; rig props and captions/flashes stay raster; general-layer velocity raster smear stays canvas-only.", where:'Export SVG / SVG sequence'},
    {t:'Text animation, custom stroke paths and persisted fonts (queue 28 pass 2)', k:['char anim','character animation','typewriter text','text pop','text wave','text stagger','text path custom','path from stroke','custom text path','attached text path','embedded font','font persistence','font in project','AvaTextAnim','data-text-char-mode'], a:"Text & Captions now includes Char Anim (Typewriter / Fade in / Pop / Wave) with Stag, Dur and Amp; each glyph animates by frame/time on canvas preview, rasterize, SVG text/frame export and saved projects. Path from stroke uses the selected vector stroke shape as a centered custom text path (bezier sampling, 300-point cap, tangent rotation); it snaps a copy of the stroke geometry at attach time and does not live-update when the stroke is later edited. Loaded font binaries are packed into project JSON as sanitized base64 @font-face records (up to 8 fonts, 16 MB each), restored into the Font dropdown and canvas/SVG on open. Limits: no keyed per-glyph editor/expressions, no RTL/bidi or full ligature shaping, no interactive runtime text input forms; glyph outline conversion supports custom paths/spacing but bakes layout without per-character time transforms.", where:'Right panel: Text & Captions'},
    {t:'Filter stack pass 3: drag reorder, motion blur, color keys, named presets, SVG filters (queue 29/30 pass 3)', k:['filter stack pass 3','drag reorder filters','motion blur filter','mblur stack','color keyframe','color keyframes','tint color keyframe','rgb interpolation','color preset','color presets','animation presets','flipbook-color-presets.json','named presets','AvaFxParity','svg filter','svg filter stack','data-fx-svg','data-fx-raster'], a:"Filter stack rows can be reordered by drag-and-drop (arrows still work) and can include Motion blur (Amount/Angle) as a stack item separate from the legacy M.blur/Velocity blur. Color params (tint/glow/shadow color, bevel hi/lo, gradient glow c1/c2) have diamond key buttons and animate as fx.<itemId>.<param> keys with linear RGB(A) interpolation (auto-key edits update keys). The Color/anim preset selector applies built-in looks (Warm Film/Cool Teal/Noir/Faded Vintage/Cyberpunk/Golden Hour/Cold Steel/VHS Drift/Action Blur/Dream Glow) or custom saved stacks; Save preset/Del/Export/Import manage the library (flipbook-color-presets.json), and custom presets persist in project JSON (fxColorPresets). Frame SVG export maps supported filters to SVG <filter> defs (blur, motion blur approximation, adjust, tint, advanced color, drop shadow, glow) and marks data-fx-svg; chroma/bevel/gglow trigger raster fallback for layers with canvases (data-fx-raster=1) or partial fallback metadata on vector-only layers. Limits: RGB linear color interpolation only, invert is not keyframed, SVG glow/motion-blur/contrast are approximations, presets capture stack only.", where:'Right panel: Filters & 2.5D / Filter stack'},
    {t:'3D camera plane, camera layer row and z-depth sorting (queue 31 pass 3)', k:['3d camera','camera plane','camera tilt','camera rotx','camera roty','camera persp','camera layer','camera layer row','select camera layer','depth sort','depth sorting','z sorting','zpos sort','projectCameraPoint','cameraPlaneAffine','sortLayersByZ','data-camera-3d'], a:"The Layers list starts with a Camera row; click it to select the keyed camera. Camera controls include X/Y, Zoom, Angle, RotX/RotY and Persp; Set key stores x,y,z,a,rx,ry,persp and Auto-key (or editing an existing key) updates the key. Playback and render-contract exports project the cammed stage through the camera's 3D tilt/perspective plane using a textured grid; caps/flashes/VFX stay post-camera. Compose depth-sorts visible layers by sampled Z-pos descending (far first, near last, stable ties) and SVG export uses the same order plus an affine camera 3D transform marked data-camera-3d. Limits: camera is a flat screen-space perspective plane (no multi-plane/frustum clipping), 3D active layers rasterize, and SVG camera 3D is an affine approximation.", where:'Right panel: Layers / Camera'},
    {t:"Saved FX preset animation, symbol parameters and captured thumbnails (queue 32 pass 3)", k:['saved fx preset','fx preset animation','preset animation','preset keys','preset spans','preset symbol','symbol parameters','captured thumbnail','preset thumbnail','anim apply mode','apply animation','lfxCaptureAnim','lfxCaptureSymbol','fxPresetCaptureLayerThumb','fxPresetSnapshot'], a:"Save FX preset can optionally capture the active layer timeline track (Anim checkbox: keyframes with props/eases and spans) and symbol-instance linked parameters (Symbol checkbox: symId, position, scale/proportion, rotation, rate, offset, opacity, loop, blend, button state). Saving stores a captured 128x76 PNG thumbnail of the active layer on the preset, shown in the saved-preset grid with generated-effect fallback. Apply modes add Animation (restores only captured track + symbol parameters) and All applies captured track/symbol alongside the look. Captured anim, symbol and thumb round-trip through project JSON, pack/unpack, export/import and shared library; schema validates fxPresets. Limits: one active layer track per preset, no camera timeline capture, still thumbnails, symbol parameters apply only to symbol-instance layers.", where:'Right panel: Filters & 2.5D / Saved FX'},
    {t:"VFX physics pass 3: camera spring zoom/rotation, limb blur masks, glow-mask bloom, shard collision and shatter textures (queue 33 pass 3)", k:['camera spring zoom','spring rotation','spring z','velblurMask','limb blur mask','per-bone blur','bloom glow mask','hdr bloom','shard collision','shard collide','shatter texture','shard texture','shTexPattern','shTexStrength','shTexTint','shCollide','bloomGlowMask','vbMaskLArm','__gapShatterCollide','drawShardTexture'], a:"Queue 33 pass 3 VFX upgrades: Camera Spring now integrates camera zoom (z) and rotation (a) toward sampled keyed camera values alongside x/y using Stiffness/Damping. Rig velocity blur adds per-bone limb-group mask checkboxes (L.Arm/R.Arm/L.Leg/R.Leg/Torso) stored as layer velblurMask; Limbs-only remains. Bloom adds a Glow mask checkbox (HDR/glow-channel mask thresholds boosted max RGB instead of luminance so saturated colors bloom), persisted in up.gap. Live Shatter adds Collide (default on) using a deterministic 64px spatial-grid circle-proxy shard collision integrator with bounce impulses and bounds rechecks, plus material texture editing: Tex None/Veins/Grain/Speckle, Str strength, Tint color with per-material defaults, drawn clipped to each shard. All settings round-trip in project JSON/scene up and sync UI on load. Limits: frame-sampled spring targets, limb-group masks (not individual joints), single-channel HDR proxy, circle-proxy collision without friction/torque coupling, procedural (not imported) textures.", where:'Right panel: Rig / Camera / VFX / Live Shatter'},  
    {t:'Camera / Transform keyframes', k:['camera','zoom','angle','keyframe','tween','transform'], a:"Camera: Centre X/Y, Zoom %, Angle °, Set key/Remove/Clear, Easing. Layer Transform Keyframes: set per-layer keys and tween with easing.", where:'Right panel: Camera / Layer Transform Keyframes'},
    {t:'VFX / Audio / Export', k:['vfx','shake','flash','debris','audio','music','audition','scrub mode','transport mode','range audition','loop audition','sync mode','sync modes','sound sync','dSync','mSync','fSync','export','save','mp4','png','drag','drop','paste image','gif','animated gif','apng','animated png','alpha video','transparent video','lottie','metadata','spritesheet meta','game engine','background image','bg image','import image','import file','plugin','extension','command registry','macro','reusable component','preset','pwa','install app','offline cache','workspace','multi-document','crash recovery','backup','desktop shell','electron','tauri','closure audit','coverage','residual backlog'], a:"VFX: Impact shake, Impact flash, Debris burst (Angle/Spread), Glow. Impact shake also triggers AvA impact FX preview (shockwave/debris overlay). Audio: dialogue/music/effects + delays + lip sync. Waveform: drag-select From/To region, drag inside region to move it, Loop range mode + Range play, editable custom markers (+ Marker, bottom lane, Cue bar Name/Frame/Color/Delete). Dual-mode transport (queue 35 pass 2): Mode button toggles Play/Scrub; Scrub mode Play/Audition runs an audio-only all-track audition (dialogue, music, FX clips) looping the From/To range or current frame to scene end; Audition range button in More controls auditions only From/To without advancing the timeline; Loop audition toggles looping; active audition highlights the waveform range amber, shows AUDITION fN-fM in the time label, and draws an AUDITION RANGE or SCRUB AUDITION badge in the bottom lane. Waveform scrubbing auditions all tracks and stops active audition. Shared offline audio mixdown (queue 36 pass 2): fast MP4 export, WAV range sidecar (GIF/APNG/alpha bundles) and Export HTML playback all use AvaAudioMix.renderOfflineMix with the same Solo/Mute/volume/pan/delay/trim/fade/Scene Fade, FX clip trim/gain/fade, scene-script audio cues and hold-aware frame/FX timing as preview, sample-quantized to the 48kHz output; Export HTML embeds the rendered WAV in a hidden audio element synced to Play/Pause, frame scrub and loop wrap. Per-track audio sync modes (queue 14 pass 2): each Dialogue/Music/FX row Sync select (Event/Start/Stop/Stream) is saved per scene and packed/unpacked. Stream is timeline-locked (mid-clip playback/export picks up at matching source offset, clamped to scene/range end); Event/Start are trigger-only one-shots (no mid-clip pickup; Start restarts from trimmed clip head on replay/loop); Stop is a silent stop marker in the one-clip-per-track model. The same rules are applied by live playAud/playFx and shared offline renderOfflineMix (FX clips follow FX Sync) for WAV sidecar, fast MP4 and Export HTML; limits: Stop cannot stop an earlier separate cue on the same track, no keyed sound layers/DAW scrub/per-clip editor. Audio library + recording + viseme lip-sync (queue 37 pass 2): Audio tab library (import/use/replace/rename/remove, saved in project JSON audioAssets), microphone Record row with target selector (getUserMedia+MediaRecorder, normalised to WAV when possible, adds to library and places into target; clear error if unsupported/denied), and 8-slot mouth shapes (Shut/Small/Mid/Wide/Round/Teeth/Frown/Smile) now persist with scene mouth data + lipSync metadata through pack/packAsync/unpack. Apply to range uses viseme-v2: hold-aware frames, loudness + spectral balance + zero-crossing + energy-slope scoring mapped to saved slots with fallback and hysteresis. Still an acoustic heuristic, not speech recognition/phoneme alignment. Export/save: Export clip, Frame PNG, Save/Open project, Preview/Export film. Save project names the file after the current scene (for example My-Scene.flipbook.json). You can drag and drop a .json project/pose-library file onto the app to open/import it, or drop/paste an image to import it as a prop/stamp. Background image: Props & Stamps > BG Img imports an image scaled to cover the frame onto a bottom BG raster layer for the current frame (per-frame background; copy to other frames with Multi-frame Edit > Apply to selected); Canvas Paper color is only a flat color per scene. Top-bar Import file: images -> Props/Stamps canvases, audio -> FX clip at current frame, fonts -> loaded/embedded and selected, PSD/AI/EPS/PDF -> placeholder layers with a compatibility warning (artwork not fully decoded), video rejected (use Pose Capture). Top-bar Web Tools opens helper links (video-to-PNG: aiframegrabber.com/video-to-png, ezgif.com/video-to-png; audio cutters: vocalremover.org, ezgif.com, rendley.com; audio extractors: nah.tools/media/extract-audio, rendi.dev/ffmpeg-online/extract-audio-from-video). Render/export parity: preview playback, Frame PNG, PNG Seq, Spritesheet, HTML playback, SVG frame/sequence, and video/film use the same deterministic frame-at-tFloat sampling contract (same hold/camera/layer timing); the editor canvas stays an un-cammed workspace view while playback/export renders camera. SVG frame/sequence export emits rig/bone/quadruped rig layers as vector SVG geometry (rig props stay raster), while preview/PNG/video use the shared canvas drawRig path.\n\nExport extras (queue 50): Animated GIF button exports a looping GIF89a (dithered 256-color, accumulated centisecond delays for hold accuracy; Alpha = 1-bit transparency). APNG exports full 8-bit alpha with hold timing. GIF/APNG have no audio track; the export modal offers Save audio WAV (range) sidecar. Alpha video exports a ZIP with transparent PNG sequence + meta.json + optional audio.wav + encode-alpha.cmd/.sh (FFmpeg VP9 yuva420p / ProRes 4444) for a one-command alpha+audio handoff. Lottie JSON exports basic Lottie 5.x: pure vector layers become shape layers (including even-odd holes and variable-width stroke approximation) with basic timeline keyframes/camera mapping; complex raster/rig/mask/filter/blend layers are baked as embedded PNG slices with hold-accurate timing. Spritesheet export shows Save JSON metadata; PNG Seq ZIP includes meta.json automatically. Memory guard (queue 54): window.__memoryEstimate()/__memoryReport() estimate live project memory (canvases, image/audio/font data URLs, buffers, strings) against a profile budget (low 150 MB, mid 300/400 MB, high 600 MB); __memoryGuardApply() trims thumbnail and audio decode caches; decoded audio uses a bounded byte-budget LRU cache; large-project benchmark targets are exposed via AvaMemoryGuard.evaluateBenchmarkTargets(). Limits: estimates are heuristics and cache trimming is on-demand.\n\nExtensions/plugins/macros (queue 55): window.AvaPlugins (alias AvaCommandRegistry) is a safe command registry (registerCommand with params/aliases/handler or declarative macro, dispatch with validation, listCommands, events, stats) plus window.__dispatchCommand(id,args,{dryRun}) and window.__runMacro(nameOrSteps,{dryRun}). Built-in studio.* commands cover play/stop/frame/layer/tool/FPS/flash/save/render/undo/redo and components.add/addPreset. Macros use JSON-only steps {action:\"command\",command,args} / {action:\"wait\",ms} / {action:\"repeat\",count,steps} with {{param}} substitution and caps (no eval/new Function); legacy AvaMacroSuite record/play is bridged. Plugins are JSON manifests {format:\"flipbook-plugin\",id,commands,macros,componentPresets} with atomic register/rollback, unregister, export/import; function handlers are runtime-only and never exported. Reusable validated component presets (button.play/stop/next, slider.value, draggable.target + plugin presets) add real scene components that save with the project. Side panel > Extensions & Macros gives command picker/args/run, reusable preset picker/Add preset to scene, macro record/save/run/delete/export, JSON import/export and API help; plugins/macros/presets persist separately in localStorage fb.plugins.v1. Limits: JSON macros/plugins cannot run arbitrary JS, steps are sequential/capped, and extension registrations are browser-local rather than inside .flipbook.json.\\n\\nPWA/desktop shell (queue 56): window.AvaShell (js/app/48-pwa-shell.js + js/shell-cache-policy.js, manifest.webmanifest, sw.js, assets/icons) adds an installable offline shell. Side panel > App, Workspace & Recovery shows env/network/service-worker/cache/files and has Install app / Add to Home Screen (browser prompt or guidance), Prepare offline cache, Reload for update, workspace document controls, backups and workspace archive. Service worker precaches app-shell files discovered from index.html, serves navigations network-first with cached shell fallback and assets stale-while-revalidate, and is registered only on HTTPS/localhost (file:// runs local-only with clear guidance). Manifest supports standalone display, shortcuts (?shellAction=new|open|workspace) and .flipbook.json file handlers via launchQueue. Workspace documents live in separate IndexedDB flipbook-shell (Save current/Save copy/New doc/Open/Delete; dirty active doc auto-syncs ~15 s; New doc keeps previous project; docs and backups are separate from project JSON). Crash backups keep newest 3 (auto ~30 s while dirty/manual note) with Restore; localStorage fb.shell.session.v1 marks clean on normal pagehide and reports unexpected prior exits as crash recovery. Workspace export/import uses flipbook-workspace v1 archives (up to 40 docs, validates before writes). Hooks: __shellStatus, __shellInstall, __shellPrepareOffline, __shellCacheStatus, __shellApplyUpdate, __shellOpenText, __shellOpenFile, __shellWorkspace, __shellSaveDoc, __shellNewDoc, __shellSwitchDoc, __shellDeleteDoc, __shellBackupNow, __shellBackups, __shellRestoreBackup, __shellRecoveryInfo, __shellExportWorkspace, __shellImportWorkspace, __shellRefresh, __shellAutoTick. Optional Electron desktop shell in desktop/electron (staged by scripts/stage_desktop.js) adds native .flipbook.json file association, File > Open Project and File > New Window via preload bridge __desktopShell.onOpenProject; decision doc docs/DESKTOP_SHELL_DECISION.md chooses PWA first + Electron first native wrapper + Tauri as future option. Limits: install prompts are browser-controlled; SW needs HTTPS/localhost; workspace/backups are browser-origin storage, not inside .flipbook.json; session marker best-effort and not multi-tab coordinated; Electron installers/signing/auto-update were not built or OS-verified here.\n\nTest/manual closure (queue 57): scripts/closure_audit.js maps 29 feature areas to modules, exact manual markers, AI KB/master keywords, Node and Playwright/Python tests, checks all active js/app modules load, manifest icons exist, every test/smoke script is mapped, and closure docs exist; generated report docs/QUEUE57_CLOSURE_REPORT.md has the coverage matrix, Definition of top-level/Animate-class checklist (3 scoped verified, 7 partial; no full parity claim) and residual backlog. scripts/smoke_closure_manual_ai.py verifies manual search (version 2026-12-29.207), local AI fallback answer, Director sample plan, and procedural scene-script preview/New guard. Interactive HTML export and input events, background removal, preflight, XFL/PSD import extras and performance benchmarks are covered by dedicated tests. Limits: coverage is grouped, external AI/Pose Capture/Electron are offline/mocked, physical Android benchmark and signed installers are outside CI; remaining partial queues are tracked in the plan's Post-57 residual-limits backlog.", where:'Top header + Right panel'},
    {t:'Library / Symbols', k:['symbol','movie clip','movieclip','graphic symbol','button symbol','library symbol','instance','nested cycle','button state','symbol folder','symbol usage','capture symbol'], a:"Library symbols: Cycle from range / Capture as symbol capture a reusable symbol definition (source frames/layers/layerTimeline preserved; instances render from source with raster fallback). New captures use normal symbol definitions/timelines; legacy nested-overlay capture is retired for new captures but old nested-overlay projects still load/edit/render. Type: Graphic (syncs to main timeline time), Movie Clip (independent-loop foundation; deterministic timebase now, runtime independence later), Button (state frames). Button instance state: Up/Over/Down/Hit (mapped frames 0-3 by default). Library panel: grouped list (folder/type/frame/use count), click to select, Set folder, Move up/down, Usage, Rename/Duplicate/Delete (delete blocked when instances still use symbol). Place instance adds a symbol-instance layer; Convert layer to symbol captures active layer. Apply updates instance transform/timing/loop/blend/button state. Edit symbol opens source; Save symbol updates instances. Limits: no drag-drop tree, no full Movie Clip runtime actions/clock independence, no Button runtime hit-testing/events.", where:'Right panel: Library / nested cycles'},
    {t:'Assets / Library panel', k:['assets panel','library panel','asset library','import asset','replace asset','remove asset','fonts library','audio library','poses library','props library'], a:"Assets / Library is a unified hub (tabs: Symbols, Props, Audio, Fonts, Poses). Audio tab (queue 37 pass 2): lists reusable project audio assets with kind/duration/size/usage; Import adds files (wav/mp3/ogg/m4a/webm/flac/aac), Use places the selected asset into the chosen target from 'Use library audio for' (Dialogue, Music, Fx track, Effect clip at current frame), Replace swaps content and updates all scene/FX copies, Rename updates labels, Del removes the library item while scene copies stay. Library audio is saved in project JSON (audioAssets) and restored on open, and Dialogue/Music/FX imports join it automatically. Select a category and item, then Insert/Use (place symbol instance, select/stamp prop, font, pose), Import/Add, Replace, or Remove (symbol delete still blocked when used; built-in fonts not removable). Existing detailed panels still work for fine control.", where:'Right panel: Assets / Library'},
    {t:'Motion Paths (AvA Engine) + Span tween objects', k:['motion path','arc','parabolic','bounce path','anticipation snap','overshoot','settle','whip','ricochet','spiral','vortex','figure 8','figure eight','jitter','vibration','ava engine','classic tween','tween object','orient path','rotation cw','ccw'], a:"Real motion-path actions (AvA engine):\n- Rig presets: jump (parabolic arc), dash (anticipation+snap), bounce (damped), float (figure-8), orbit (spiral), vibrate/jitter, ricochet, whip, settle/overshoot.\n- Layer motion path: in Layer Transform Keyframes use Motion path + Apply Path to move the current raster layer across frames (arc/bounce/dash/settle/whip/ricochet/orbit/figure8/jitter).\n- Timeline span tween objects (Motion/Classic spans): set From/To, Type, Ease, Rot (Auto/CW/CCW/None), optional Orient path, then Add span. Create/Edit path opens an on-stage editable motion path for the selected span (drag middle points, drag handles, click path to add point, double-click middle point to delete; endpoints follow span key positions). Clear path removes it.\nAI commands: 'create a real jump animation 16 frames', 'apply arc motion path 16 frames'.", where:'Right panel: Layer Transform Keyframes > Motion path / Timeline row / AI assistant'},
    {t:'Scene scripts, rig specs, and procedural scenes', k:['scene script','scene-script','procedural','rig spec','rig-spec','external json','open project','viral person','timeline_keyframes','walk cycle','walk_cycle','read-only','print speed','audio cues','acts','captions','followers'], a:"Scene-script JSON and rig-spec JSON files are imported with Open project (top bar) and open as read-only procedural previews rendered on demand from the JSON.\n- Scene-script spec (project_id / total_steps / fps / acts / captions / follower_keyframes / comments / flash_times_sec / audio_cues / style): opens as one scene named after the project, one layer, one frame per step, with a dock below the timeline. FPS is fixed by the script.\n- Scene-script dock: Act buttons jump to each act start, Restart jumps to step 0, Speed buttons (0.5x / 1x / 2x / 4x by default, from playback_speeds) change speed live without a clock jump, and the PRINT SPEED strip shows one thumbnail per second with follower counts (tap or wheel-scroll to jump). Cues from audio_cues play through the FX bus and honor FX volume/mute/pan in playback and export.\n- Static rig spec (canvas + joints + render_order) opens as one static art frame in a Stickman layer. Animated rig spec (local_walk_cycle_keyframes_24f or timeline_keyframes) opens as a procedural scene rendered with environment, camera, props, birds, particles and bezier easing at the spec fps.\n- Procedural scenes are read-only previews: drawing, frame/layer/timeline/rig/camera edits, stamps, effects, paste, rotation, FPS presets and similar changes are blocked with a notice. Playback, Copy scene (keeps the script), Save project (stores the spec as sceneScript), and Export clip/film/PNG/Spritesheet work. Click New or New at size to start a drawable project. To change a procedural scene, edit its JSON and reopen it.", where:'Top bar: Open project; bottom dock under timeline: Acts / Restart / Speed / PRINT SPEED strip'},
    {t:'AI providers, multi-provider routing & response formatting', k:['ai provider','ai providers','provider key','api key','groq key','gemini key','google ai studio','openrouter','dashscope','qwen','opencode','custom endpoint','openai compatible','model discovery','discover models','free model','free tier','rate limit','429','quota','fallback','failover','streaming','markdown table','mermaid','diagram','truncated','token limit'], a:"AI panel header key button opens AI providers settings. You can store API keys for several providers simultaneously: Groq, Google AI Studio (Gemini), OpenRouter, Alibaba DashScope (Qwen), OpenCode Zen, plus any custom OpenAI-compatible endpoint (base URL + key + optional manual model ids). Keys are stored only in this browser (localStorage) and are never written into project files.\n\nRouting: Auto mode queries each configured provider's models endpoint (Save & discover or Discover all models), detects free-tier models (OpenRouter zero pricing / :free ids, provider free tiers), scores capability (parameter size, model class, context length, recency) and prefers healthy rate limits. The candidate order is Preferred (if pinned) > healthy > free > capability; paid models are only used as fallback. On HTTP 429/rate limit or quota/billing errors the model is cooled down (Retry-After or exponential backoff) and the router automatically fails over to the next free model or provider; 401/403 skips that provider's key, 404/model errors skip the model. The footer pill shows the active provider/model and failover status. Responses stream token-by-token (SSE) with a high max_tokens budget and auto-continue when a provider stops for length, so answers, code blocks, tables and diagrams finish cleanly. When the app is served over http(s) (Vercel or `vercel dev`) and direct browser requests fail with a network/CORS error (for example OpenCode Zen), the router retries the same providers through the same-origin /api/chat server proxy with the selected provider/model/key sent per request (never stored server-side; provider env keys such as OPENCODE_API_KEY, GROQ_API_KEY, GOOGLE_API_KEY/GEMINI_API_KEY, OPENROUTER_API_KEY, ALIBABA_API_KEY/DASHSCOPE_API_KEY can be used instead); custom endpoints stay browser-direct. The proxy is unavailable from file:// or a plain static localhost server, where the error includes guidance. If every provider fails (or no key is set) the app falls back to the built-in local assistant (and /api/chat server Groq fallback when deployed).\n\nFormatting: Markdown pipe tables render in horizontally scrollable wrappers with cell padding and wrapping; Mermaid/flowchart/graph/dot blocks, ASCII diagrams and sanitized inline SVG render inside responsive auto-scaling containers; code blocks scroll horizontally; Copy/Forward/Regenerate and suggestion buttons wrap inside responsive flex rows so labels are never clipped. Use Python/other code fences as normal. UI: both the AI Assistant and Director Coach panels use a shared refreshed look — rounded gradient-accent glass panels, glowing brand orbs, grouped header actions, elevated bubbles, pill chips, focus-ring composer, gradient progress bar, card-style steps, suggestion cards and a sticky Director action bar, with mobile and reduced-motion adaptations; AI providers uses card rows with grouped inputs and buttons.", where:'AI panel header: key button (AI providers) + footer mode pill' },
    {t:'AI Assistant & Director Coach', k:['ai assistant','ai chat','director coach','director','scene plan','director plan','generate plan','stop','regenerate','forward','copy message','clear chat','chat history','review project','qa review','audit','suggest'], a:"AI Assistant (top-bar AI / sparkle button):\n- Answers questions about drawing, layers, frames, rig, camera, tween, VFX, audio, procedural scenes and export.\n- Runs safe local actions (never arbitrary code): jump/punch/kick/walk/dash/float/whip/settle presets, Arc/Bounce/Dash/Settle/Whip/Ricochet/Orbit/Figure-8/Jitter motion paths, camera shake, impact flash, debris, popup/window, popup-smash/window-smash recipes, FPS, blur/chroma, blend, text tool, per-layer filter stack (ordered blur/chroma/color adjust/glow/drop shadow/bevel/gradient glow/tint/advanced color; stack order matters; legacy flat FX stay compatible), expanded blend modes, tint/advanced color effects, per-layer 2.5D transforms (RotX/RotY/RotZ3D/Z-pos/Persp, queue 31 pass 1), and saved named FX presets (queue 32 pass 2+3: apply modes all/fx/blend/3d/stack merge/anim, optional active-layer timeline keys/spans + symbol-parameter capture, captured per-layer thumbnails, JSON export/import, browser-local shared preset library). VFX physics polish (queue 33 pass 2+3: camera spring follow with stiffness/damping now springs zoom/rotation too, limb-only + per-bone mask rig velocity blur, bloom threshold/quality/glow mask, Live Shatter Glass/Wood/Stone material presets with gravity/bounce/spin/shards, deterministic grid shard collision and editable shatter textures). Palette/swatches + saved styles (queue 38 pass 1): base swatches with +Color/Clear and right-click removal; Recent colors updated from color picker, Text Fill/Stroke and swatch clicks (localStorage); named palettes (Classic/Skin tones/Nature defaults, Save/Load/Del, project JSON colorPalettes); saved named tool styles capturing color, brush size/smoothing/pressure/taper, draw/erase mode and Text tool settings (project JSON styles, schema-sanitised, pack/packAsync/unpack round-trip); palette bundle Export/Import (flipbook-palettes.json) merges palettes, recent, swatches and styles. Limits: styles cover listed tool/text options only, palettes/styles are project-level not per-character, Recent/Swatches stay browser-local. Transform/onion ergonomics (queue 39 pass 1+2): per-layer px/py pivot saved in project JSON, used by Rotate/Scale and drawn as a draggable crosshair for Move/Rotate/Scale with anchor snapping (Shift free) plus Pivot Center button; on-canvas selection transform box with 8 resize handles (corners uniform, edges single-axis) and rotation handle (Shift snaps 15 degrees); Layers panel align/distribute (Left/H Center/Right/Top/V Middle/Bottom to Canvas or Selection; Even H/Even V for 3+ Ctrl/Shift-clicked layers) across raster/vector/rig/text bounds; undo via ergo/ergoPivot history; onion polish adds separate prev/next tint colors persisted in fb.onion. Limits: align/distribute and transforms affect the current frame only, rotation handles do not rotate text glyphs, no numeric transform box. Starter templates + recovery snapshots (queue 40 pass 2): Walk Cycle builds 8 frames @12fps on a held sky/path backdrop with a rig Walker cycling Walk Contact/Pass/Contact B/Pass B twice; Stickman Fight builds 16 frames @12fps on a held rooftop-night backdrop with Fighter Blue and Fighter Red rigs exchanging guard/wind-up/punch/knockback/crouch/flying kick plus an Impact FX layer on contact frames 4/9/14; both use a two-click replace guard, reset stale captions/FX/audio, round-trip through packAsync/unpack, and expose window.__starterTemplates. Versions panel keeps last 10 local snapshots (fb.vN + fb.vmN) with Snapshot now, selectable notes (Save note/Enter), Recover with pre-recover safety snapshot, per-item delete, Clear all, Export selected (flipbook-snapshot-vN.json, format flipbook-snapshots) and Import archive (fresh version numbers, notes preserved, invalid/skipped reported); quota failures prune/retry non-destructively. Limits: no custom/user-saved template editor; starter frames are pre-posed keys not tween tracks; snapshots are browser-local unless exported (plain JSON archives, no cloud sync). Keyboard shortcuts (queue 41 pass 1+2): Shortcuts panel lists all 12 action shortcuts and 19 tool shortcuts, all rebindable by clicking and pressing a key/modifier combo (Esc cancels, tool-rail labels update, stored in fb.shortcuts); conflict banner/row markers from window.__shortcutConflicts(); Reset defaults; Export/Import flipbook-shortcuts.json profiles (actions+tools maps, validates/skips invalid entries, rejects bad JSON/non-profiles/unsupported versions); __exportShortcutProfile/__importShortcutProfile APIs. Limits: no sequential multi-key chords, no named profile slots, Escape reserved for cancel. Workspace layouts, tour, language & accessibility (queue 42 pass 1+2): Workspace panel with named layout presets (Default/Animation/Assets/FX-Publish/Canvas Focus built-ins + save/apply/delete user presets capturing panel hidden, active phase and card open state in fb.layout.presets; reload restore from fb.layout.state; __workspaceLayouts API); 6-step guided tour (Take tour/Tour, highlight ring, Back/Next/Skip, __tour API); English/Español language selector for core chrome and tour labels (fb.locale, __i18n API); skip-to-canvas link, focus-visible outlines, tool aria-labels, tablist/tab roles/aria-controls, status aria-live and Run accessibility check (__a11yAudit returns checked/issues/passes). Limits: presets store panel/phase/card state only (not zoom/panel widths); localization core chrome + tour only; a11y audit targeted labels/landmarks not full WCAG; tour is 6 highlight steps. Runtime player model (queue 43 pass 2): AvaRuntimePlayer v2 validates/sanitizes declarative JSON timeline actions against a whitelist (goto/gotoandplay/gotoandstop/play/stop/pause/label/gotolabel/nextframe/prevframe/setsymbolstate/setvariable; rejects unknown, eval/script/javascript types and code/script fields; no eval/new Function); frame actions persist through frame clone, pack/packAsync/unpack and schema sanitization (frames + symbol actions); createRuntimeState builds per-scene label maps and symbol states (idle/play/hover/down, aliases normalized, legacy direct custom states preserved) with advanceSymbols play clocks; createPlayer provides seek/seekLabel/goToScene, play/stop/step, triggerAction, once-per-entry runFrameActions with jump/stop reporting, deterministic tick(dtMs) with FPS/speed/loop/stop events, variables/history and snapshot. Limits: model/API only (action editor UI queue 44, Export HTML runtime wiring queue 46, no wait/async actions).\n- Reads live project state and runs a Project review (QA) that lists wins, issues and next steps.\n- Rich replies render headings, bullets, bold, inline code, code blocks and links; each answer has Copy, Forward (Copy text / Send to Director Coach / Share…), Regenerate and a timestamp.\n- Stop cancels a running request; Clear starts a new chat; the last chat is saved in this browser (localStorage).\nDirector Coach (floating button): paste a scene idea > Generate Director Plan for a 4-7 step checklist. It shows progress, scene score, suggestion cards to inject missing beats, step highlights on the required tools, a red target + ghost-pose overlay, and feedback when a click does not match. Prep Step jumps to the step time and selects tool/motion/pose; Previous, Skip Step and Restart control progress. Starters and Load Sample Plan work offline; if online generation fails a local quick plan is loaded.", where:'Top bar: AI; floating Director Coach button (bottom-right)'},
    {t:'AI Pose Capture (MVP)', k:['pose capture','ai pose','camera pose','webcam pose','video pose','mediapipe','motion capture','mocap','rotoscope pose'], a:"Capture Pose (AI) is an optional, lazy-loaded tool in the Rig panel. It opens a modal where you can Load AI (MediaPipe Pose Landmarker, on-device) only when clicked, then start webcam or upload a video/image, preview the mapped rig pose, Apply frame, or Record keyframes into the current scene. Camera/video frames are processed on-device and are not sent to the server/Groq. MVP notes: use a Rig layer, check confidence/smoothing, and validate on your target device (model download requires network on first load unless self-hosted later).", where:'Right panel: Rig > Capture Pose (AI)'},
    {t:'Project review / QA', k:['project review','review project','qa','audit','diagnose','diagnostic','what is wrong','whats wrong','check my project','health check'], a:"Ask \"Review my project\" (or click the QA review chip). The local Project review inspects the live scene and reports:\n- Snapshot: canvas size, FPS, frames, duration, scenes, layers, rigs.\n- Looks good: frame count, keyed rig poses, camera keys, flash/impact items, captions, holds.\n- Issues to fix: short timeline, very low/high FPS, no rig or unanimated rig, hidden/locked layers, hidden/locked active layer, missing camera keys/impact FX, playback running, read-only procedural scenes.\n- Suggested next steps tailored to what is missing.\nRun it again after edits to confirm fixes.", where:'AI panel: send "Review my project" or click the QA review chip'},
  ];

  function suggestionsFor(input, reply){
    const t=(input||'').toLowerCase();
    if(/^### Project review/.test(reply||'')){
      return [
        {label:'Project status', prompt:"What's in my current project?"},
        {label:'Create jump action', action:'create a real jump animation 16 frames'},
        {label:'Add camera shake', action:'add camera shake'},
        {label:'Add impact flash', action:'add impact flash'}
      ];
    }
    if(/\b(smash|smash\w*|popup|window|dramatic|impact)\b/.test(t) && /(recipe applied|impact polish|created|animation)/i.test(reply||'')){
      return [
        {label:'Play', action:'play animation'},
        {label:'Project review', prompt:'Review my project for bugs and quality issues'},
        {label:'Slower FPS', action:'make it slower'},
        {label:'Faster FPS', action:'make it faster'}
      ];
    }
    if(/\b(jump|punch|kick|walk|wave|bounce|dash|float|orbit|vibrate|jitter|ricochet|whip|settle|overshoot)\b/.test(t) && /(created|animation)/i.test(reply||'')){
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
    if(t.includes('suggest') || /\b(what can you (do|animate|make|create)|what do you do|what are you (able|capable) of|what (features|actions|tools) (are|do)|all features|feature list|list (of )?(features|actions)|capabilities)\b/.test(t)){
      return 'Real actions I can do now:\n- Create jump animation (real jump using AvA parabolic arc motion path)\n- Create punch / kick / walk / wave / bounce\n- Create dash (anticipation + snap path)\n- Create float / orbit / vibrate / ricochet / whip / settle motion-path animations\n- Apply AvA motion path to a raster layer (arc/bounce/dash/settle/whip/ricochet/orbit/figure8/jitter)\n- Add camera shake / impact flash / debris (AvA impact FX preview)\n- Change FPS (faster/slower)\n- Play/stop playback\n- Shape tween (Set Shape A then Shape Tween)\n- Set blend mode / motion blur / chroma on current layer\n- Help place text (select Text tool / set text)\n\nTry: "create a real jump animation 16 frames" or "apply arc motion path 16 frames"';
    }
    const asksForInformation = /\b(how|why|what|where|when|which|who|is|are|do|does|did)\b/.test(t) ||
      /\b(tell me about|tell me how|explain|describe|teach me|help me with|i need help|i want to learn|i want to understand|i need to understand|i want to know|i'd like to know|i am wondering|i'm wondering|i wonder|i'm curious|i am curious|can i|could i|should i)\b/.test(t) ||
      (t.includes('?') && !directActionRequest);
    if(asksForInformation && !directActionRequest) return null;
    const isProceduralScene = (typeof window._sceneIsProcedural==='function' && window._sceneIsProcedural());
    const smashPopup = /\b(?:smash(?:es|ing)?|punch(?:es|ing)?|kick(?:es|ing)?|destroy(?:s|ing)?|break(?:s|ing)?|hit(?:s|ting)?)\b[\s\S]{0,28}\b(?:popup|dialog|error)\b/.test(t) ||
      /\b(?:popup|dialog)\b[\s\S]{0,28}\b(?:smash(?:es|ing)?|punch(?:es|ing)?|kick(?:es|ing)?|destroy(?:s|ing)?|break(?:s|ing)?|hit(?:s|ting)?)\b/.test(t);
    const smashWindow = /\b(?:smash(?:es|ing)?|punch(?:es|ing)?|kick(?:es|ing)?|destroy(?:s|ing)?|break(?:s|ing)?|hit(?:s|ting)?)\b[\s\S]{0,28}\b(?:window|desktop)\b/.test(t) ||
      /\b(?:window|desktop)\b[\s\S]{0,28}\b(?:smash(?:es|ing)?|punch(?:es|ing)?|kick(?:es|ing)?|destroy(?:s|ing)?|break(?:s|ing)?|hit(?:s|ting)?)\b/.test(t);
    if(smashPopup || smashWindow){
      if(isProceduralScene) return 'This is a procedural scene preview (read-only), so scene recipes are blocked. Click New / New at size for a drawable project, then ask again.';
      const isPopup=!!smashPopup;
      const moveName=/\bkick\b/.test(t)?'kick':(/\bpunch\b/.test(t)?'punch':'kick');
      const actions=[];
      // Draw the target on a usable raster layer even if the selected layer is a rig/locked/hold layer.
      let targetLayer=cur.l;
      const usableRaster=i=>!!(LM[i]&&LM[i].type!=='rig'&&!LM[i].lock&&!LM[i].s);
      if(!usableRaster(targetLayer)){
        const found=LM.findIndex((m,i)=>usableRaster(i));
        if(found>=0) targetLayer=found;
        else if($('la')){ $('la').click(); targetLayer=cur.l; }
      }
      const rasterOk=usableRaster(targetLayer);
      if(rasterOk && targetLayer!==cur.l) actions.push({type:'select_layer',index:targetLayer+1});
      if(isPopup) actions.push({type:'add_popup',x:640,y:270,w:280,h:140,title:'Error',text:'Something went wrong.'});
      else actions.push({type:'add_window',x:640,y:270,w:320,h:200,title:'System Window'});
      if(rasterOk) actions.push({type:'debris'});
      actions.push({type:'create_rig_layer'},{type:'preset_animation',name:moveName,frames:16},{type:'shake'},{type:'flash'});
      let results=[];
      try{ results=runActions(actions); }catch(err){ return 'Smash recipe error: '+((err&&err.message)||err); }
      return `Smash scene recipe applied:\n- Target: ${isPopup?'error popup':'desktop window'} at (640, 270) on the canvas\n- Action: 16-frame rig ${moveName} preset (AvA motion path)\n- Impact: camera shake + impact flash${rasterOk?' + debris burst':''}\n\nDetails: ${results.join('; ')}\n\nTip: press Play to watch it. Ask "review my project" for QA, or "make it faster"/"make it slower" to tune FPS.`;
    }
    if(/\b(?:make it more dramatic|more dramatic|add drama|dramatic impact|impact burst|impact fx)\b/.test(t) ||
       (/\b(?:add|apply)\b/.test(t) && /\b(?:all|impact|dramatic)\b/.test(t) && /\b(?:shake|flash|debris)\b/.test(t))){
      if(isProceduralScene) return 'This is a procedural scene preview (read-only), so impact effects are blocked. Click New / New at size for a drawable project.';
      const actions=[{type:'shake'},{type:'flash'}];
      let rasterIdx=cur.l;
      if(!(LM[rasterIdx] && LM[rasterIdx].type!=='rig' && !LM[rasterIdx].lock && !LM[rasterIdx].s)){
        rasterIdx=LM.findIndex(m=>m&&m.type!=='rig'&&!m.lock&&!m.s);
      }
      const rasterOk=rasterIdx>=0;
      if(rasterOk){ if(rasterIdx!==cur.l) actions.unshift({type:'select_layer',index:rasterIdx+1}); actions.push({type:'debris'}); if(rasterIdx!==cur.l) actions.push({type:'select_layer',index:cur.l+1}); }
      let results=[];
      try{ results=runActions(actions); }catch(err){ return 'Impact recipe error: '+((err&&err.message)||err); }
      return 'Impact polish applied:\n- Camera shake (3-frame camera jolt)\n- Impact flash\n'+(rasterOk?'- Debris burst (multi-frame)\n':'')+'\nDetails: '+results.join('; ')+'\n\nTip: add more frames and press Play to review the hit, or ask "review my project" for QA.';
    }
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
    if(t.includes('scene script')||t.includes('scene-script')||t.includes('procedural scene')||t.includes('rig spec')||t.includes('rig-spec')){
      if(t.includes('import')||t.includes('open')||t.includes('load')) return 'Use Open project in the top bar and pick the scene-script JSON or rig-spec JSON. It opens as a read-only procedural preview: playback works, an Act / Speed / PRINT SPEED dock appears under the timeline, and drawing/edit tools are blocked. Save project keeps the script; click New to draw normally.';
      return 'Scene-script and rig-spec JSON files open with Open project (top bar) as read-only procedural previews. Scene scripts get a dock under the timeline with Act buttons, Restart, Speed (0.5x/1x/2x/4x) and a PRINT SPEED thumbnail strip; FPS is fixed by the script. Editing tools are blocked on procedural scenes — change the JSON and reopen, or click New for a drawable project.';
    }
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
    if(t.includes('review')&&t.includes('project')){ return projectReview(); }
    return null;
  }

  /* ---------- Multi-provider routing + server fallback ---------- */
  function aiSystemPrompt(directorMode, liveContext){
    if(Prompts){
      if(directorMode) return Prompts.DIRECTOR_SYSTEM_PROMPT;
      return Prompts.PROJECT_KNOWLEDGE + (liveContext ? ('\n\nLIVE PROJECT SNAPSHOT (from the user\'s current browser session; use it when answering state/project questions, never repeat raw JSON):\n' + liveContext) : '');
    }
    if(directorMode) return 'You are an expert Animator vs. Animation style choreography director. Output ONLY valid JSON with title, sceneScore, missingSuggestions and steps (each step: instruction, shortHint, atTime, requiredTool, target, tolerance).';
    return 'You are the built-in AI assistant for Flipbook Studio, a browser-based 2D animation app. Be practical, factual, and answer from the feature list you know; never invent features.';
  }
  function parseDirectorPayload(text){
    let rawText=String(text||'');
    const fence=rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if(fence) rawText=fence[1].trim();
    if(rawText.charAt(0)!=='{'){ const a=rawText.indexOf('{'), b=rawText.lastIndexOf('}'); if(a>=0 && b>a) rawText=rawText.slice(a,b+1); }
    const plan=JSON.parse(rawText);
    if(!plan || typeof plan!=='object' || !Array.isArray(plan.steps)) throw new Error('AI returned an invalid director plan.');
    return plan;
  }
  async function postDirectRouter(body, timeoutMs, signal, hooks, routeOpts){
    const directorMode=body.mode==='director_plan';
    const useProxy=!!(routeOpts && routeOpts.proxyUrl);
    let liveContext='';
    if(!directorMode && body.projectContext && typeof body.projectContext==='object'){
      try{ const ctx=JSON.stringify(body.projectContext); if(ctx && ctx!=='{}') liveContext=ctx.slice(0,3000); }catch(e){ liveContext=''; }
    }
    const messages=[{role:'system', content:aiSystemPrompt(directorMode, liveContext)}];
    const hist=directorMode ? [] : (Array.isArray(body.history) ? body.history.slice(-20) : []);
    hist.forEach(m=>{ if(m && (m.role==='user'||m.role==='assistant') && typeof m.content==='string') messages.push({role:m.role, content:m.content.slice(0,4000)}); });
    messages.push({role:'user', content:String(body.message||'')});
    const cfg=Router.loadConfig();
    const result=await Router.routeChat({
      config:cfg, messages,
      temperature:directorMode ? 0.2 : 0.4,
      maxTokens:directorMode ? 3072 : 4096,
      signal, deadlineMs: Math.max(25000, Number(timeoutMs)||85000),
      proxyUrl: (routeOpts && routeOpts.proxyUrl) || undefined,
      ignoreCooldown: !!(routeOpts && routeOpts.ignoreCooldown),
      onDelta: (hooks && typeof hooks.onDelta==='function') ? (fullText)=>{ try{ hooks.onDelta(fullText); }catch(e){} } : undefined,
      onStatus: (hooks && typeof hooks.onStatus==='function') ? hooks.onStatus : undefined
    });
    const providerLabel=useProxy ? (result.providerLabel+' via server') : result.providerLabel;
    lastRouteInfo={providerId:result.providerId, providerLabel, model:result.model, free:result.free, viaProxy:useProxy, attempts:result.attempts||[]};
    updateModePill();
    if(directorMode){
      const plan=parseDirectorPayload(result.text);
      return { r:{ok:true,status:200}, data:{ plan, model:result.model, provider:providerLabel, providerId:result.providerId, viaProxy:useProxy } };
    }
    return { r:{ok:true,status:200}, data:{ reply:result.text, actions:undefined, model:result.model, provider:providerLabel, providerId:result.providerId, viaProxy:useProxy, truncated:!!result.truncated } };
  }
  // Server-side Groq fallback (/api/chat) used when no browser provider key is set
  // or every direct provider attempt failed. Kept for GROQ_API_KEY deployments.
  async function postServerChat(body, timeoutMs=50000, signal=null){
    if(navigator.onLine===false) throw new Error('You are offline. Built-in local actions still work.');
    let last=null;
    for(let attempt=0;attempt<2;attempt++){
      if(signal && signal.aborted){ const u=new Error('Stopped.'); u.userStopped=true; throw u; }
      const controller=new AbortController();
      const onOuterAbort=()=>controller.abort();
      if(signal) signal.addEventListener('abort',onOuterAbort,{once:true});
      const timer=setTimeout(()=>controller.abort(),timeoutMs);
      try{
        const headers={'Content-Type':'application/json'};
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
          if(r.status===401 || r.status===404 || r.status===501 || (r.status>=400 && r.status<500 && r.status!==408 && r.status!==429)){ err.noRetry=true; throw err; }
          last=err;
        } else return {r,data};
      }catch(e){
        if(signal && signal.aborted){ const u=new Error('Stopped.'); u.userStopped=true; throw u; }
        if(location.protocol==='file:') throw new Error('Open this app via a local web server (for example `vercel dev`) instead of double-clicking the HTML file. /api/chat cannot run from file://.');
        if(e.name==='AbortError'){ const t=new Error('AI request timed out.'); t.status=504; t.clientTimeout=true; last=t; break; }
        else { if(e.noRetry) throw e; last=e; }
      }finally{ clearTimeout(timer); if(signal) signal.removeEventListener('abort',onOuterAbort); }
      if(attempt===0 && !(last && (last.status===401 || last.noRetry))) await new Promise(r=>setTimeout(r,600));
    }
    throw last||new Error('Request failed');
  }
  async function postChat(body, timeoutMs=50000, signal=null, hooks=null){
    let directErr=null;
    let hasDirect=false;
    if(Router){
      try{ hasDirect=Router.hasAnyKey(Router.loadConfig()); }catch(e){ hasDirect=false; }
    }
    if(hasDirect){
      try{
        const res=await postDirectRouter(body, timeoutMs, signal, hooks);
        if(hooks && typeof hooks.onStreamReset==='function'){ /* final answer replaces streamed text */ }
        return res;
      }catch(e){
        if(e && e.userStopped) throw e;
        if(signal && signal.aborted){ const u=new Error('Stopped.'); u.userStopped=true; throw u; }
        directErr=e;
      }
    }
    // Providers that block browser CORS (for example OpenCode Zen) are retried
    // through the same-origin /api/chat server proxy when the app is served over
    // http(s). The key is sent per request only (never stored server-side).
    const directAttempts=(directErr && Array.isArray(directErr.attempts)) ? directErr.attempts : [];
    const onlyNetworkFailures=directAttempts.length>0 && directAttempts.every(a=>a && (a.kind==='network' || a.kind==='timeout'));
    const canProxy=!!directErr && /^https?:$/.test(location.protocol) && !!(Router && Router.hasAnyKey(Router.loadConfig())) && (directErr.kind==='network' || onlyNetworkFailures);
    if(canProxy){
      try{
        const res=await postDirectRouter(body, timeoutMs, signal, hooks, { proxyUrl:'/api/chat', ignoreCooldown:true });
        if(hooks && typeof hooks.onStreamReset==='function'){ /* final answer replaces streamed text */ }
        return res;
      }catch(pe){
        if(pe && pe.userStopped) throw pe;
        if(signal && signal.aborted){ const u=new Error('Stopped.'); u.userStopped=true; throw u; }
        // Keep the original direct error if the deployment has no /api/chat route
        // (static localhost servers return 404/405/501); surface real provider errors.
        if(!(pe && (pe.status===404 || pe.status===405 || pe.status===501))) directErr=pe;
      }
    }
    try{
      const res=await postServerChat(body, timeoutMs, signal);
      lastRouteInfo={providerId:'server', providerLabel:(res.data && res.data.provider)||'Server fallback', model:(res.data && res.data.model)||'', attempts:[]};
      updateModePill();
      return res;
    }catch(e){
      if(signal && signal.aborted){ const u=new Error('Stopped.'); u.userStopped=true; throw u; }
      if(directErr){
        let msg=directErr.message||'All AI provider attempts failed.';
        if(location.protocol==='file:') msg+=' Open the app via a local web server or deployed URL (for example `vercel dev`) to enable the server proxy for providers that block browser CORS.';
        const err=new Error(msg);
        err.status=directErr.status||502;
        err.kind=directErr.kind||'router';
        err.attempts=directErr.attempts||[];
        err.data=Object.assign({}, directErr.data||{}, { attempts:directErr.attempts||[] });
        throw err;
      }
      throw e;
    }
  }

  function autoGrow(){ if(!input) return; input.style.height='auto'; input.style.height=Math.min(120,Math.max(30,input.scrollHeight))+'px'; }
  function resetInput(){ input.value=''; autoGrow(); }
  function setSendStop(on){
    if(clearBtn) clearBtn.disabled=!!on;
    if(!send) return;
    if(on){ send.innerHTML=STOP_HTML; send.classList.add('ai-stop'); send.title='Stop generating'; send.setAttribute('aria-label','Stop generating'); send.setAttribute('aria-busy','true'); }
    else { send.innerHTML=SEND_HTML; send.classList.remove('ai-stop'); send.title='Send (Enter)'; send.setAttribute('aria-label','Send message'); send.removeAttribute('aria-busy'); }
  }

  async function ask(q, opts={}){
    if(asking) return;
    const fromRegen=!!(opts && opts.regenBubble);
    let s=(q||'').trim(); if(!s){ addMsg('Please enter a message.','bot'); return; }
    let pending;
    if(fromRegen){
      pending=opts.regenBubble;
      log.querySelectorAll('.ai-act-regen').forEach(b=>b.remove());
      pending.innerHTML='<span class="aiTyping" aria-label="Thinking"><i></i><i></i><i></i></span>';
      pending._rawText='';
      pending._ts=Date.now();
      const tm=pending._body && pending._body.querySelector('.ai-time');
      if(tm){ try{ tm.textContent=new Date(pending._ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}); }catch(e){} }
      log.scrollTop=log.scrollHeight;
    } else {
      log.querySelectorAll('.ai-act-regen').forEach(b=>b.remove());
      addMsg(s,'user'); resetInput();
      try{
        const localInfo=localStatusAnswer(s)||localReviewAnswer(s);
        if(localInfo){ const b=addMsg(localInfo,'bot'); remember(s,localInfo); addSuggestions(suggestionsFor(s,localInfo)); markLastAnswer(b,s); return; }
        const localAction = tryLocalActionCommand(s);
        if(localAction){ const b=addMsg(localAction,'bot'); remember(s,localAction); addSuggestions(suggestionsFor(s, localAction)); markLastAnswer(b,s); return; }
      }catch(err){
        addMsg('Local action error: '+((err&&err.message)||err),'bot');
        return;
      }
      pending = addMsg('','bot',{typing:true});
    }
    // Regenerate should also reuse local answers/actions (review/status/recipes) instead of forcing an online call.
    if(fromRegen){
      try{
        const localInfo=localStatusAnswer(s)||localReviewAnswer(s);
        if(localInfo){ setMsgText(pending, localInfo); markLastAnswer(pending, s); remember(s,localInfo); addSuggestions(suggestionsFor(s,localInfo)); return; }
        const localAction = tryLocalActionCommand(s);
        if(localAction){ setMsgText(pending, localAction); markLastAnswer(pending, s); remember(s,localAction); addSuggestions(suggestionsFor(s, localAction)); return; }
      }catch(err){
        setMsgText(pending, 'Local action error: '+((err&&err.message)||err));
        markLastAnswer(pending, s);
        return;
      }
    }
    log.querySelectorAll('.ai-act-regen').forEach(b=>b.remove());
    asking=true;
    activeAbort=new AbortController();
    setSendStop(true);
    const body={
      message:s,
      history:history.slice(-20),
      projectContext:projectSnapshot(),
      actionSchema:{
        note:'Return JSON with {"reply":"...","actions":[...]} when user asks to create/generate/do animation actions. Actions are optional.',
        supported:['create_rig_layer','select_layer','add_frame','duplicate_frame','set_frame','set_fps','preset_animation','motion_path','keyframe_pose','interpolate_rig','camera_key','camera_clear','shake','flash','debris','add_window','add_popup','caption','play','stop']
      }
    };
    let lastPaint=0, streamedText='';
    const onStream=(fullText)=>{
      fullText=String(fullText||'');
      if(!fullText) return;
      const trimmed=fullText.replace(/^\s+/,'');
      // Hold raw JSON action envelopes until the final answer (no partial JSON flashing).
      if(trimmed.charAt(0)==='{') return;
      const now=Date.now();
      if(now-lastPaint<70 && fullText.length-streamedText.length<500) return;
      lastPaint=now; streamedText=fullText;
      pending._rawText=fullText;
      pending.innerHTML=renderRich(fullText);
      pending.classList.remove('ai-plain');
      log.scrollTop=log.scrollHeight;
    };
    const onStatus=(st)=>{
      try{
        if(st && st.phase==='try' && st.providerLabel) setPillText(st.providerLabel+' · '+st.model+'…');
        else if(st && st.phase==='fail') setPillText('Failover: '+st.providerLabel+' ('+(st.kind||'error')+')…');
      }catch(e){}
    };
    try{
      const res=await postChat(body,65000,activeAbort.signal,{onDelta:onStream,onStatus});
      const {data}=res;
      let reply = (data && data.reply) ? String(data.reply) : '';
      let actions = Array.isArray(data?.actions) ? data.actions : null;
      if(!actions && reply){ try{ const j=JSON.parse(reply); if(j && typeof j==='object'){ if(Array.isArray(j.actions)) actions=j.actions; if(typeof j.reply==='string') reply=j.reply; } }catch(e){} }
      let actionReport='';
      if(actions && actions.length){
        try{ const results=runActions(actions); actionReport = "\n\nActions executed:\n- " + results.join('\n- '); }
        catch(e){ actionReport = "\n\nAction execution error: " + (e.message||e); }
      }
      let finalReply = (reply || localAnswer(s)) + actionReport;
      if(data && data.truncated) finalReply += "\n\n_Note: the provider stopped at its token limit; the answer above may be incomplete. Ask \"continue\" for the rest._";
      setMsgText(pending, finalReply);
      markLastAnswer(pending, s);
      addSuggestions(suggestionsFor(s, finalReply));
      remember(s,finalReply);
      updateModePill();
    }catch(err){
      if(err && err.userStopped){ setMsgText(pending,'Stopped generating.'); markLastAnswer(pending, s); updateModePill(); return; }
      if(err && (err.status===401 || err.kind==='auth' || err.kind==='no_key')){
        setMsgText(pending,'Online AI needs a valid provider API key. Open the **key button** in the AI panel header, add a key for Groq, Google AI Studio, OpenRouter, Alibaba, OpenCode or a custom OpenAI-compatible endpoint, then press **Regenerate**.' + (err.message ? '\n\n(' + err.message + ')' : ''));
        openProvidersPanel('Add or fix an API key, then press Regenerate.');
        markLastAnswer(pending, s);
        updateModePill();
        return;
      }
      const fallback = localAnswer(s);
      let note = (err && err.message) ? err.message : 'request failed';
      if(err && Array.isArray(err.attempts) && err.attempts.length){
        note += ' Tried: ' + err.attempts.slice(-4).map(a=>(a.provider||a.providerId)+'/'+a.model+' ('+(a.kind||'error')+')').join(', ');
      }
      setMsgText(pending, fallback + "\n\n(Online AI unavailable: " + note + ". Using built-in local assistant.)");
      markLastAnswer(pending, s);
      remember(s,fallback);
      updateModePill();
    }finally{
      asking=false;
      activeAbort=null;
      setSendStop(false);
    }
  }

  window.generateDirectorPlan = async function(promptText){
    const direction = "Creative direction (stick to this): short, wordless stickman story mixing action, comedy, and a clear everyday problem. Make the idea instantly clear (familiar situation + visual twist). Give characters distinct colors/behavior. Weighty movement (windup, sharp impact, reaction); screen shake/dust sparingly. Escalate: small problem -> harder complication -> clever payoff/reversal. Keep concise/readable (no long intro; movement/visual cues carry story). Format: 30-60s = familiar problem -> funny/surprising escalation -> clever resolution -> loopable ending or simple viewer question. Prefer repeatable themes (science/what-if, history, everyday comedy) with action as visual style.";
    let data;
    try{
      const res=await postChat({message:direction + "\n\nUser scene idea: " + promptText, mode:'director_plan'},65000,null,{onStatus:(st)=>{ try{ if(st && st.phase==='try' && st.providerLabel) setPillText(st.providerLabel+' · '+st.model+'…'); }catch(e){} }});
      data=res.data;
    }catch(e){
      if(e && (e.status===401 || e.kind==='auth' || e.kind==='no_key')){
        openProvidersPanel('Add or fix an API key for online Director plans, or use Load Sample Plan.');
        throw new Error('Online AI needs a valid provider API key. Open the AI providers panel and add a key, or use Load Sample Plan.');
      }
      throw e;
    }
    if(!data || !data.plan || !Array.isArray(data.plan.steps)) throw new Error('AI returned an invalid director plan.');
    return data.plan;
  };

  /* ---------- AI providers panel (multi-provider keys, discovery, auto routing) ---------- */
  let provOpen=false;
  let draftCustomSeq=0;
  const draftCustoms=[];
  function getModePillEl(){ return panel.querySelector('.ai-mode-pill'); }
  function setPillText(text){ const el=getModePillEl(); if(el){ el.textContent=text; el.title=text; } }
  function updateModePill(){
    if(!Router){ setPillText('Local only'); return; }
    let cfg=null; try{ cfg=Router.loadConfig(); }catch(e){}
    if(!cfg){ setPillText('Local only'); return; }
    const active=Router.configuredProviders(cfg);
    if(lastRouteInfo && lastRouteInfo.providerLabel && lastRouteInfo.model){
      setPillText(lastRouteInfo.providerLabel+(lastRouteInfo.free?' · free':'')+' · '+lastRouteInfo.model);
      const el=getModePillEl(); if(el) el.title='Active AI provider (auto-routed). Click the key button to manage providers.';
      return;
    }
    if(active.length){ setPillText('Auto · '+active.length+' provider'+(active.length===1?'':'s')); }
    else setPillText('Local only');
  }
  function setProvStatus(msg, kind){
    const el=document.getElementById('aiProvStatus'); if(!el) return;
    el.textContent=msg||'';
    el.dataset.kind=kind||'info';
  }
  function ensureProvidersPanel(){
    let p=document.getElementById('aiProvidersPanel');
    if(p) return p;
    p=document.createElement('div');
    p.id='aiProvidersPanel';
    p.setAttribute('role','dialog');
    p.setAttribute('aria-label','AI providers and API keys');
    p.style.display='none';
    p.innerHTML='<div class="ai-prov-head"><strong>AI providers</strong><button type="button" class="ai-icon-btn" id="aiProvClose" aria-label="Close AI providers" title="Close">✕</button></div>'
      +'<div class="ai-prov-note">Add API keys for one or more providers. Keys stay in this browser (localStorage) and are never saved in project files. <b>Auto</b> routing discovers free / high-capability models, prefers healthy rate limits and fails over on 429 / quota errors.</div>'
      +'<div id="aiProvStatus" class="ai-prov-status" role="status" aria-live="polite"></div>'
      +'<div id="aiProvList" class="ai-prov-list"></div>'
      +'<div class="ai-prov-actions"><button type="button" id="aiProvAddCustom">+ Custom OpenAI-compatible endpoint</button><button type="button" id="aiProvDiscoverAll">Discover all models</button><button type="button" id="aiProvClear">Clear all keys</button></div>'
      +'<div class="ai-prov-pref-row"><label for="aiProvModelSel">Preferred model</label><select id="aiProvModelSel"></select></div>'
      +'<div class="ai-prov-foot" id="aiProvSummary"></div>';
    panel.appendChild(p);
    p.querySelector('#aiProvClose').onclick=()=>closeProvidersPanel();
    p.querySelector('#aiProvDiscoverAll').onclick=()=>discoverAllProviders();
    p.querySelector('#aiProvClear').onclick=()=>{
      if(!Router) return;
      const cfg=Router.createDefaultConfig();
      Router.saveConfig(cfg); Router.resetHealth();
      lastRouteInfo=null;
      draftCustoms.length=0;
      renderProvidersList();
      updateModePill();
      setProvStatus('All API keys and custom endpoints cleared from this browser.','ok');
      toast('AI provider keys cleared');
    };
    p.querySelector('#aiProvAddCustom').onclick=()=>{
      draftCustoms.push({ id:'__draft_'+(++draftCustomSeq), label:'', baseUrl:'', key:'', enabled:true });
      renderProvidersList();
      setProvStatus('Enter a label and base URL for the custom OpenAI-compatible endpoint, then click Save & discover.','info');
    };
    const sel=p.querySelector('#aiProvModelSel');
    sel.onchange=()=>{
      if(!Router) return;
      let cfg=Router.loadConfig();
      const v=sel.value||'';
      if(!v){ cfg=Router.setPreferred(cfg,'',''); }
      else { const parts=v.split('|||'); cfg=Router.setPreferred(cfg, parts[0]||'', parts.slice(1).join('|||')); }
      Router.saveConfig(cfg);
      lastRouteInfo=null;
      updateModePill();
      setProvStatus(v?('Preferred model pinned: '+sel.options[sel.selectedIndex].textContent):'Preferred model: Auto (best healthy free model).','info');
    };
    return p;
  }
  function providerRowModelsText(p){
    const models=(p.models && p.models.length)?p.models:((Router.DEFAULT_MODELS[p.id]||[]).map(id=>({id,score:0,free:p.freeTier})));
    const free=models.filter(m=>m.free!==false).length;
    const best=models.slice().sort((a,b)=>(Number(b.score)||0)-(Number(a.score)||0))[0];
    const src=p.discoveredAt?('discovered '+Math.max(0,Math.round((Date.now()-p.discoveredAt)/60000))+'m ago'):'built-in fallback list';
    const healthy=models.filter(m=>Router.isHealthy(p.id,m.id)).length;
    return models.length+' model'+(models.length===1?'':'s')+' · '+free+' free · '+healthy+' healthy · '+src+(best?(' · best: '+best.id):'');
  }
  function buildProviderRow(p, isDraft){
    const row=document.createElement('div');
    row.className='ai-prov-row'+(p.custom?' custom':'')+(isDraft?' draft':'');
    row.dataset.provider=p.id;
    const badge=p.custom?'CUSTOM':(p.freeTier?'FREE TIER':'PAID/FREE MIX');
    const docs=p.docs?(' <a href="'+escHtml(p.docs)+'" target="_blank" rel="noopener noreferrer">Get key</a>'):'';
    const head=document.createElement('div');
    head.className='ai-prov-row-head';
    head.innerHTML='<label class="ai-prov-toggle"><input type="checkbox" class="ai-prov-enabled"'+(p.enabled!==false?' checked':'')+'> <strong>'+escHtml(p.label)+'</strong></label>'
      +'<span class="ai-prov-badge">'+badge+'</span>'+docs;
    row.appendChild(head);
    const fields=document.createElement('div');
    fields.className='ai-prov-fields';
    let html='';
    if(p.custom){
      html+='<input type="text" class="ai-prov-label" placeholder="Label (e.g. LM Studio / vLLM)" value="'+escHtml(p.label==='Custom endpoint'&&isDraft?'':p.label)+'" aria-label="Custom provider label">';
      html+='<input type="text" class="ai-prov-base" placeholder="Base URL (https://host/v1)" value="'+escHtml(p.baseUrl||'')+'" aria-label="OpenAI-compatible base URL">';
    }
    html+='<input type="password" class="ai-prov-key" placeholder="Paste API key" autocomplete="off" spellcheck="false" value="'+escHtml(p.key||'')+'" aria-label="'+escHtml(p.label)+' API key">';
    html+='<button type="button" class="ai-prov-save" title="Save key and fetch the live model list">'+(isDraft?'Save &amp; discover':'Save &amp; discover')+'</button>';
    if(p.custom && !isDraft) html+='<button type="button" class="ai-prov-remove" title="Remove this custom endpoint">Remove</button>';
    if(isDraft) html+='<button type="button" class="ai-prov-cancel" title="Discard this draft">Cancel</button>';
    fields.innerHTML=html;
    row.appendChild(fields);
    if(!isDraft){
      const info=document.createElement('div');
      info.className='ai-prov-models';
      info.textContent=providerRowModelsText(p);
      row.appendChild(info);
    }
    return row;
  }
  function collectRowState(rowEl){
    const get=sel=>{ const el=rowEl.querySelector(sel); return el?el.value:''; };
    return {
      key:get('.ai-prov-key').trim(), baseUrl:get('.ai-prov-base').trim(), label:get('.ai-prov-label').trim(),
      enabled:!!(rowEl.querySelector('.ai-prov-enabled') && rowEl.querySelector('.ai-prov-enabled').checked)
    };
  }
  function persistRow(rowEl){
    if(!Router) return null;
    const id=rowEl.dataset.provider;
    if(id.indexOf('__draft')===0) return null;
    let cfg=Router.loadConfig();
    const st=collectRowState(rowEl);
    const existing=Router.findProviderConfig(cfg,id);
    if(!existing) return cfg;
    if(existing.custom){
      if(!st.baseUrl || !/^https?:\/\//i.test(st.baseUrl)) return cfg;
      cfg.custom=cfg.custom.map(c=>{
        if(c.id!==id) return c;
        return Object.assign({}, c, { key:st.key, enabled:st.enabled, baseUrl:st.baseUrl, label:st.label||c.label||'Custom endpoint' });
      });
    } else {
      cfg=Router.setProviderKey(cfg,id,st.key);
      cfg=Router.setProviderEnabled(cfg,id,st.enabled);
      cfg=Router.setProviderBaseUrl(cfg,id,st.baseUrl);
    }
    Router.saveConfig(cfg);
    lastRouteInfo=null;
    updateModePill();
    const info=rowEl.querySelector('.ai-prov-models');
    const updated=Router.findProviderConfig(cfg,id);
    if(info && updated) info.textContent=providerRowModelsText(updated);
    renderProvSummary(cfg);
    return cfg;
  }
  function renderProvSummary(cfg){
    const el=document.getElementById('aiProvSummary'); if(!el||!Router) return;
    const cfg2=cfg||Router.loadConfig();
    const all=Router.allProviderConfigs(cfg2);
    const configured=all.filter(p=>p.enabled && p.key);
    const modelCount=configured.reduce((n,p)=>n+((p.models&&p.models.length)?p.models.length:((Router.DEFAULT_MODELS[p.id]||[]).length)),0);
    const healthy=configured.reduce((n,p)=>n+((p.models&&p.models.length)?p.models.filter(m=>Router.isHealthy(p.id,m.id)).length:((Router.DEFAULT_MODELS[p.id]||[]).filter(id=>Router.isHealthy(p.id,id)).length)),0);
    el.textContent=configured.length?('Routing pool: '+configured.length+' provider'+(configured.length===1?'':'s')+' · '+modelCount+' models · '+healthy+' healthy · order: preferred > healthy > free > capability'):'No provider keys yet — AI uses the built-in local assistant (and the server fallback when deployed).';
  }
  function renderPreferredSelect(cfg){
    const sel=document.getElementById('aiProvModelSel'); if(!sel||!Router) return;
    const cfg2=cfg||Router.loadConfig();
    const cur=cfg2.preferred?((cfg2.preferred.providerId||'')+'|||'+(cfg2.preferred.model||'')):'';
    let html='<option value="">Auto — best healthy free model</option>';
    Router.allProviderConfigs(cfg2).forEach(p=>{
      if(!p.key) return;
      const models=(p.models && p.models.length)?p.models:((Router.DEFAULT_MODELS[p.id]||[]).map(id=>({id,free:p.freeTier,score:0})));
      if(!models.length) return;
      html+='<optgroup label="'+escHtml(p.label)+'">';
      models.forEach(m=>{
        const id=m.id||m.model||String(m);
        const free=(typeof m.free==='boolean')?m.free:!!p.freeTier;
        html+='<option value="'+escHtml(p.id+'|||'+id)+'"'+(cur===p.id+'|||'+id?' selected':'')+'>'+escHtml(id+(free?' (free)':''))+'</option>';
      });
      html+='</optgroup>';
    });
    sel.innerHTML=html;
  }
  function bindProviderRow(rowEl){
    const id=rowEl.dataset.provider;
    const isDraft=id.indexOf('__draft')===0;
    rowEl.querySelectorAll('.ai-prov-key, .ai-prov-base, .ai-prov-label, .ai-prov-enabled').forEach(el=>{
      if(isDraft) return;
      el.addEventListener('change',()=>persistRow(rowEl));
    });
    const saveBtn=rowEl.querySelector('.ai-prov-save');
    if(saveBtn) saveBtn.onclick=async()=>{
      if(!Router) return;
      if(isDraft){
        const st=collectRowState(rowEl);
        if(!st.baseUrl || !/^https?:\/\//i.test(st.baseUrl)){ setProvStatus('Custom endpoint needs a base URL starting with http:// or https://','err'); return; }
        let cfg=Router.loadConfig();
        try{ cfg=Router.addCustomProvider(cfg, { label:st.label||'Custom endpoint', baseUrl:st.baseUrl, key:st.key, enabled:st.enabled }); }
        catch(e){ setProvStatus((e&&e.message)||'Could not add endpoint.','err'); return; }
        Router.saveConfig(cfg);
        // remember the new id before the draft row is removed
        const added=cfg.custom[cfg.custom.length-1];
        const draftIndex=draftCustoms.findIndex(d=>d.id===id);
        if(draftIndex>=0) draftCustoms.splice(draftIndex,1);
        lastRouteInfo=null;
        await discoverProvider(added.id);
        return;
      }
      persistRow(rowEl);
      await discoverProvider(id);
    };
    const removeBtn=rowEl.querySelector('.ai-prov-remove');
    if(removeBtn) removeBtn.onclick=()=>{
      if(!Router) return;
      let cfg=Router.removeCustomProvider(Router.loadConfig(), id);
      Router.saveConfig(cfg);
      lastRouteInfo=null;
      renderProvidersList();
      updateModePill();
      setProvStatus('Custom endpoint removed.','info');
    };
    const cancelBtn=rowEl.querySelector('.ai-prov-cancel');
    if(cancelBtn) cancelBtn.onclick=()=>{
      const idx=draftCustoms.findIndex(d=>d.id===id);
      if(idx>=0) draftCustoms.splice(idx,1);
      renderProvidersList();
    };
  }
  function renderProvidersList(){
    const list=document.getElementById('aiProvList'); if(!list||!Router) return;
    const cfg=Router.loadConfig();
    list.replaceChildren();
    Router.allProviderConfigs(cfg).forEach(p=>{
      const row=buildProviderRow(p,false);
      bindProviderRow(row);
      list.appendChild(row);
    });
    draftCustoms.forEach(d=>{
      const row=buildProviderRow({ id:d.id, label:d.label||'Custom endpoint', baseUrl:d.baseUrl, key:d.key, enabled:true, custom:true, freeTier:false, docs:'', models:[] }, true);
      bindProviderRow(row);
      list.appendChild(row);
    });
    renderPreferredSelect(cfg);
    renderProvSummary(cfg);
  }
  async function discoverProvider(id){
    if(!Router) return;
    const list=document.getElementById('aiProvList');
    const row=list?list.querySelector('.ai-prov-row[data-provider="'+id+'"]'):null;
    const btn=row?row.querySelector('.ai-prov-save'):null;
    if(btn){ btn.disabled=true; btn.textContent='Discovering…'; }
    setProvStatus('Discovering models for '+id+'…','info');
    try{
      const r=await Router.discoverModels(id, Router.loadConfig());
      lastRouteInfo=null;
      renderProvidersList();
      setProvStatus(r.providerLabel+': discovered '+r.modelCount+' model'+(r.modelCount===1?'':'s')+' ('+r.freeCount+' free). Best pick: '+(r.best?r.best.id:'none'),'ok');
      updateModePill();
      toast('Models discovered for '+r.providerLabel);
    }catch(e){
      setProvStatus((e&&e.message)||'Model discovery failed.','err');
      if(btn){ btn.disabled=false; btn.textContent='Save & discover'; }
      updateModePill();
    }
  }
  async function discoverAllProviders(){
    if(!Router) return;
    const btn=document.getElementById('aiProvDiscoverAll');
    if(btn) btn.disabled=true;
    setProvStatus('Discovering models for all configured providers…','info');
    try{
      const r=await Router.discoverAll(Router.loadConfig());
      lastRouteInfo=null;
      renderProvidersList();
      updateModePill();
      const okList=r.results.filter(x=>x.ok), bad=r.results.filter(x=>!x.ok);
      let msg='Discovery finished: '+okList.length+' provider'+(okList.length===1?'':'s')+' updated';
      if(okList.length) msg+=' ('+okList.map(x=>x.providerLabel+': '+x.modelCount+'/'+x.freeCount+' free').join('; ')+')';
      if(bad.length) msg+=' · errors: '+bad.map(x=>x.providerLabel+' — '+x.error).join('; ');
      setProvStatus(msg, bad.length?'err':'ok');
    }catch(e){
      setProvStatus((e&&e.message)||'Discovery failed.','err');
    }finally{ if(btn) btn.disabled=false; }
  }
  function openProvidersPanel(msg){
    panel.classList.add('show'); btn.setAttribute('aria-expanded','true');
    const p=ensureProvidersPanel();
    provOpen=true;
    p.style.display='flex';
    const provBtn=document.getElementById('aiProvidersBtn');
    if(provBtn) provBtn.setAttribute('aria-expanded','true');
    renderProvidersList();
    if(msg) setProvStatus(msg,'info');
    updateModePill();
  }
  function closeProvidersPanel(){
    const p=document.getElementById('aiProvidersPanel');
    if(p) p.style.display='none';
    provOpen=false;
    const provBtn=document.getElementById('aiProvidersBtn');
    if(provBtn) provBtn.setAttribute('aria-expanded','false');
    updateModePill();
  }
  function initProvidersUI(){
    const headActions=panel.querySelector('.ai-head-actions');
    if(headActions && !document.getElementById('aiProvidersBtn')){
      const pb=document.createElement('button');
      pb.type='button'; pb.id='aiProvidersBtn'; pb.className='ai-icon-btn';
      pb.title='AI providers & API keys'; pb.setAttribute('aria-label','AI providers and API keys'); pb.setAttribute('aria-expanded','false');
      pb.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>';
      pb.onclick=(e)=>{ e.stopPropagation(); if(provOpen) closeProvidersPanel(); else openProvidersPanel(''); };
      headActions.insertBefore(pb, headActions.firstChild);
    }
    ensureProvidersPanel();
    updateModePill();
  }

  function showWelcome(){
    addMsg("Hi, I'm **Flipbook AI** — your studio copilot.\n\n### What I can do\n- **Answer questions** about drawing, layers, rigs, camera, timeline and exports\n- **Run actions** like creating jump / punch / walk rig animations, camera shake, flash and motion paths\n- **Explain procedural scenes** imported from scene-script JSON or rig-spec JSON, including their dock and read-only guard\n- **Review this project** for bugs, gaps and quality issues\n- **Read your live project state** (canvas, FPS, frames, scenes, layers, current tool)\n\nTry a suggestion below or just type your question.",'bot');
    addSuggestions([
      {label:'Jump action', action:'create a real jump animation 16 frames'},
      {label:'Punch action', action:'create a punch animation 16 frames'},
      {label:'Walk action', action:'create a walk animation 16 frames'},
      {label:'Scene scripts', prompt:'How do scene scripts and rig specs work?'},
      {label:'Project status', prompt:"What's in my current project?"},
      {label:'Review project', prompt:'Review my project for bugs and quality issues'},
      {label:'What can you do?', prompt:'What can you animate?'}
    ]);
  }
  function openPanel(){ panel.classList.add('show'); btn.setAttribute('aria-expanded','true'); input.focus(); if(!panel.dataset.init){ panel.dataset.init='1'; showWelcome(); } }
  function closePanel(){ panel.classList.remove('show'); btn.setAttribute('aria-expanded','false'); closeForwardMenus(); }
  // Shared entry point for other panels (e.g. Director question redirect).
  window.openAIAssistant=async function(text, opts){
    openPanel();
    if(text!=null && String(text).trim()){
      input.value=String(text); autoGrow();
      if(!opts || opts.autoSend!==false){ await ask(input.value); return; }
    }
    input.focus();
    try{ input.setSelectionRange(input.value.length,input.value.length); }catch(e){}
  };

  btn.onclick=()=>{ if(panel.classList.contains('show')) closePanel(); else openPanel(); };
  close.onclick=closePanel;
  addEventListener('keydown',e=>{ if(e.key==='Escape'&&panel.classList.contains('show')){ closePanel(); btn.focus(); } });
  send.onclick=()=>{ if(asking){ if(activeAbort) activeAbort.abort(); return; } ask(input.value); };
  input.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){ e.preventDefault(); if(asking) return; ask(input.value); } });
  input.addEventListener('input',autoGrow);
  if(pasteBtn) pasteBtn.onclick=async()=>{
    try{
      if(navigator.clipboard && navigator.clipboard.readText){
        const t=await navigator.clipboard.readText();
        if(t){ input.value = input.value ? (input.value + (/\s$/.test(input.value)?'':'\n') + t) : t; autoGrow(); input.focus(); toast('Pasted from clipboard'); }
        else toast('Clipboard is empty');
      } else { input.focus(); toast('Press Ctrl/Cmd+V to paste'); }
    }catch(e){ input.focus(); toast('Press Ctrl/Cmd+V to paste'); }
  };
  if(clearBtn) clearBtn.onclick=()=>{
    if(asking){ toast('Please wait for the current answer'); return; }
    log.replaceChildren(); history.length=0; transcript=[]; clearSavedChat(); input.value=''; autoGrow(); closeForwardMenus(); showWelcome(); input.focus(); toast('Started a new chat');
  };
  panel.querySelectorAll('#aiChips button[data-q]').forEach(b=>b.onclick=()=>ask(b.dataset.q));

  initProvidersUI();
  // Read-only render helpers for diagnostics/tests (no state changes).
  window.__aiRenderRich=renderRich;
  window.__aiSanitizeSvg=sanitizeSvg;
  // Restore the last chat from this browser (localStorage), if any.
  (function restoreChat(){
    let raw=null; try{ raw=localStorage.getItem(CHAT_KEY); }catch(e){}
    if(!raw) return;
    try{
      const saved=JSON.parse(raw);
      const msgs=Array.isArray(saved && saved.messages)? saved.messages.filter(m=>m && typeof m.text==='string' && (m.who==='user'||m.who==='bot')).slice(-40):[];
      if(!msgs.length) return;
      // A lone welcome greeting is better regenerated fresh so its suggestion chips return.
      if(msgs.length===1 && msgs[0].who==='bot' && msgs[0].text.includes('your studio copilot')) return;
      bootRestoring=true;
      msgs.forEach((m,i)=>addMsg(m.text, m.who, {ts:m.ts, txIndex:i}));
      bootRestoring=false;
      transcript=msgs.map(m=>({who:m.who, text:m.text, ts:m.ts||Date.now()}));
      if(Array.isArray(saved.history)){
        saved.history.slice(-24).forEach(h=>{ if(h && (h.role==='user'||h.role==='assistant') && typeof h.content==='string') history.push({role:h.role,content:h.content}); });
      }
      panel.dataset.init='1';
      log.scrollTop=log.scrollHeight;
    }catch(e){ bootRestoring=false; }
  })();
  // If another feature (e.g. Director's question redirect) opens the panel before load finishes,
  // initialize it just like a normal first open.
  if(panel.classList.contains('show') && !panel.dataset.init){ panel.dataset.init='1'; showWelcome(); input.focus(); }
  autoGrow();
})();
