/* Queue 42 pass 2: named workspace layout presets, guided tour, light localization
   and accessibility helpers. Loaded after all editor modules so it can coordinate
   with the existing phase tabs / panel toggle without changing their behavior. */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const qs = (sel, root) => (root || document).querySelector(sel);
  const qsa = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const PHASE_IDS = ['phase-rig', 'phase-assets', 'phase-motion', 'phase-fx'];
  function validPhase(p){ return PHASE_IDS.indexOf(p) >= 0 ? p : 'phase-rig'; }
  function loadJSON(key, def){
    try{ const raw = localStorage.getItem(key); if(raw == null) return def; const v = JSON.parse(raw); return v == null ? def : v; }
    catch(_){ return def; }
  }
  function saveJSON(key, val){ try{ localStorage.setItem(key, JSON.stringify(val)); }catch(_){ } }
  function wsStatus(msg, err){
    const el = $('workspaceStatus'); if(!el) return;
    el.textContent = msg || ''; el.style.color = err ? '#ffb4a8' : '#9fd3ff';
    el.setAttribute('data-err', err ? '1' : '0');
  }
  function flashMsg(msg){ try{ if(typeof flash === 'function') flash(msg); }catch(_){ } }

  /* ---------------- Layout state + presets ---------------- */
  const BUILTIN = {
    'Default': {panelHidden:false, phase:'phase-rig'},
    'Animation': {panelHidden:false, phase:'phase-motion'},
    'Assets': {panelHidden:false, phase:'phase-assets'},
    'FX / Publish': {panelHidden:false, phase:'phase-fx'},
    'Canvas Focus': {panelHidden:true, phase:'phase-motion'}
  };
  let DEFAULT_CARDS = {};
  let applying = false;
  let suppressSaveUntil = 0;

  function userPresets(){
    const o = loadJSON('fb.layout.presets', {});
    return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
  }
  function allPresets(){
    const out = {};
    Object.keys(BUILTIN).forEach(k => { out[k] = {panelHidden:!!BUILTIN[k].panelHidden, phase:validPhase(BUILTIN[k].phase), cards:null, builtin:true}; });
    const u = userPresets();
    Object.keys(u).forEach(k => {
      if(!u[k] || typeof u[k] !== 'object') return;
      out[k] = {
        panelHidden:!!u[k].panelHidden,
        phase:validPhase(u[k].phase),
        cards:(u[k].cards && typeof u[k].cards === 'object') ? u[k].cards : null,
        builtin:false
      };
    });
    return out;
  }
  function currentPhase(){
    const tab = qs('.phase-tabs button[aria-selected="true"]');
    return (tab && tab.dataset.phase) || 'phase-rig';
  }
  function capture(){
    const app = $('app');
    const panelHidden = app ? app.classList.contains('side-hidden') : false;
    const cards = {};
    qsa('details.card[data-card]').forEach(c => { cards[c.dataset.card] = !!c.open; });
    return {panelHidden:panelHidden, phase:currentPhase(), cards:cards};
  }
  function setPanelHidden(hidden){
    if(typeof window.__panelLayoutSet === 'function') window.__panelLayoutSet(!!hidden);
    else {
      const app = $('app'), btn = $('panelBtn');
      if(app) app.classList.toggle('side-hidden', !!hidden);
      if(btn){
        btn.classList.toggle('on', !hidden);
        btn.textContent = hidden ? 'Show Panel' : 'Hide Panel';
        btn.title = hidden ? 'Show side panel' : 'Hide side panel';
      }
      requestAnimationFrame(() => { try{ fitWrap(); }catch(_){ } });
    }
    try{ localStorage.setItem('fb.layout.panelHidden', hidden ? '1' : '0'); }catch(_){ }
  }
  function applyPhase(phase){
    const id = validPhase(phase);
    const tab = qs('.phase-tabs button[data-phase="' + id + '"]');
    if(tab){
      if(tab.getAttribute('aria-selected') !== 'true') tab.click();
      else {
        const pane = $(id); if(pane && !pane.classList.contains('active')) pane.classList.add('active');
        const sc = qs('.phase-scroll'); if(sc) sc.scrollTop = 0;
      }
    } else if(typeof window.showPhase === 'function') {
      window.showPhase(id);
    }
  }
  function applyCards(cards){
    if(!cards || typeof cards !== 'object') return;
    qsa('details.card[data-card]').forEach(c => {
      const k = c.dataset.card;
      if(Object.prototype.hasOwnProperty.call(cards, k)) c.open = !!cards[k];
    });
  }
  function saveActiveState(){
    if(applying || Date.now() < suppressSaveUntil) return;
    saveJSON('fb.layout.state', capture());
  }
  function applyPreset(name){
    const all = allPresets();
    const p = all[name];
    if(!p){ wsStatus('Layout preset not found: ' + name, true); return {ok:false, error:'not-found'}; }
    applying = true;
    suppressSaveUntil = Date.now() + 80;
    setPanelHidden(!!p.panelHidden);
    applyPhase(p.phase);
    if(p.cards) applyCards(p.cards);
    applying = false;
    try{ localStorage.setItem('fb.layout.active', name); }catch(_){ }
    saveJSON('fb.layout.state', capture());
    syncLayoutSelect();
    wsStatus('Applied layout: ' + name);
    flashMsg('Layout applied: ' + name);
    return {ok:true, name:name, state:capture()};
  }
  function savePreset(name){
    name = String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, 40);
    if(!name){ wsStatus('Enter a layout preset name first', true); return {ok:false, error:'empty-name'}; }
    if(BUILTIN[name]){ wsStatus('Built-in preset names are reserved', true); return {ok:false, error:'builtin-name'}; }
    const u = userPresets();
    const state = capture();
    u[name] = state;
    saveJSON('fb.layout.presets', u);
    try{ localStorage.setItem('fb.layout.active', name); }catch(_){ }
    syncLayoutSelect(name);
    wsStatus('Saved layout preset: ' + name);
    flashMsg('Layout preset saved: ' + name);
    return {ok:true, name:name, state:state};
  }
  function removePreset(name){
    name = String(name == null ? '' : name).trim();
    if(!name){ wsStatus('Select a layout preset first', true); return {ok:false, error:'empty-name'}; }
    if(BUILTIN[name]){ wsStatus('Built-in presets cannot be deleted', true); return {ok:false, error:'builtin'}; }
    const u = userPresets();
    if(!Object.prototype.hasOwnProperty.call(u, name)){ wsStatus('Layout preset not found', true); return {ok:false, error:'not-found'}; }
    delete u[name];
    saveJSON('fb.layout.presets', u);
    let active = null;
    try{ active = localStorage.getItem('fb.layout.active'); }catch(_){ }
    if(active === name){
      try{ localStorage.removeItem('fb.layout.active'); }catch(_){ }
      applyPreset('Default');
    } else syncLayoutSelect();
    wsStatus('Deleted layout preset: ' + name);
    return {ok:true, name:name};
  }
  function resetLayout(){
    applying = true;
    suppressSaveUntil = Date.now() + 300;
    try{
      localStorage.removeItem('fb.layout.panelHidden');
      localStorage.removeItem('fb.layout.active');
      localStorage.removeItem('fb.layout.state');
    }catch(_){ }
    setPanelHidden(false);
    try{ localStorage.removeItem('fb.layout.panelHidden'); }catch(_){ }
    applyPhase('phase-rig');
    applyCards(DEFAULT_CARDS);
    applying = false;
    syncLayoutSelect();
    wsStatus('Layout reset to Default');
    flashMsg('Layout reset');
    return {ok:true};
  }
  function syncLayoutSelect(forceName){
    const sel = $('layoutPresetSel'); if(!sel) return;
    const all = allPresets();
    let active = forceName || null;
    if(!active){ try{ active = localStorage.getItem('fb.layout.active'); }catch(_){ } }
    if(!active || !all[active]) active = 'Default';
    const builtinOrder = Object.keys(BUILTIN);
    const names = Object.keys(all).sort((a, b) => {
      const ab = all[a].builtin ? 0 : 1, bb = all[b].builtin ? 0 : 1;
      if(ab !== bb) return ab - bb;
      if(ab === 0) return builtinOrder.indexOf(a) - builtinOrder.indexOf(b);
      return a.localeCompare(b);
    });
    sel.innerHTML = '';
    names.forEach(n => {
      const o = document.createElement('option');
      o.value = n; o.textContent = n + (all[n].builtin ? '' : ' (saved)');
      sel.appendChild(o);
    });
    sel.value = active;
  }
  window.__workspaceLayouts = {
    builtin: function(){ return Object.keys(BUILTIN).map(k => ({name:k, phase:BUILTIN[k].phase, panelHidden:BUILTIN[k].panelHidden, builtin:true})); },
    list: function(){
      const all = allPresets();
      let active = null;
      try{ active = localStorage.getItem('fb.layout.active'); }catch(_){ }
      if(!active || !all[active]) active = 'Default';
      return Object.keys(all).map(n => ({name:n, builtin:all[n].builtin, active:n === active, state:{panelHidden:all[n].panelHidden, phase:all[n].phase, cards:all[n].cards}}));
    },
    capture: capture,
    apply: applyPreset,
    save: savePreset,
    remove: removePreset,
    reset: resetLayout,
    active: function(name){
      if(name == null){ try{ return localStorage.getItem('fb.layout.active'); }catch(_){ return null; } }
      const r = applyPreset(String(name)); return r.ok ? name : false;
    }
  };

  /* ---------------- Localization ---------------- */
  const LOCALES = [{code:'en', name:'English'}, {code:'es', name:'Español'}];
  const STR = {
    en: {
      saveProject:'Save project', versions:'Versions', openProject:'Open project', newProject:'New', theme:'Theme',
      resetLayout:'Reset layout', manual:'Manual', shortcuts:'Shortcuts', webTools:'Web Tools', workspace:'Workspace', tour:'Tour',
      phaseRig:'1. Rig', phaseAssets:'2. Assets', phaseMotion:'3. Motion', phaseFx:'4. FX',
      workspaceTitle:'Workspace', workspaceLayouts:'Layout presets', applyPreset:'Apply', deletePreset:'Delete',
      resetDefault:'Reset to Default', saveCurrent:'Save current', tourSection:'Guided tour', tourStart:'Start guided tour',
      language:'Language', a11yCheck:'Run accessibility check', close:'Close', prev:'Back', next:'Next', finish:'Finish', skip:'Skip tour',
      skipCanvas:'Skip to canvas',
      step:'Step', of:'of',
      tourCanvasTitle:'Canvas & stage', tourCanvasText:'Draw on the canvas here. Use the zoom buttons at the bottom-right or the mouse wheel to zoom; Alt-drag or middle-drag pans. The status bar shows messages and tool tips.',
      tourToolsTitle:'Tools', tourToolsText:'Pick vector, brush, shapes, text, rig or transform tools on the left rail. Each tool key can be rebound in the Shortcuts panel.',
      tourLayersTitle:'Layers', tourLayersText:'Add, duplicate, hide, lock, reorder and group layers here. The active layer (shown in the Layers list) receives your drawings and edits.',
      tourTimelineTitle:'Timeline', tourTimelineText:'Play the animation, change FPS and frame holds, and use the timeline cells for frame operations, tweening, audio, captions and camera keys.',
      tourPhasesTitle:'Phase tabs', tourPhasesText:'Rig, Assets, Motion and FX reorganize the right-hand panel by production phase. Save your favorite panel + phase layout in Workspace.',
      tourHelpTitle:'Help, layouts & shortcuts', tourHelpText:'Manual opens the full guide, Shortcuts lets you customize the keyboard, and Workspace stores named layouts, switches language and runs the accessibility check.',
      tourDone:'Tour complete'
    },
    es: {
      saveProject:'Guardar proyecto', versions:'Versiones', openProject:'Abrir proyecto', newProject:'Nuevo', theme:'Tema',
      resetLayout:'Restablecer diseño', manual:'Manual', shortcuts:'Atajos', webTools:'Herramientas web', workspace:'Espacio de trabajo', tour:'Recorrido',
      phaseRig:'1. Rig', phaseAssets:'2. Recursos', phaseMotion:'3. Movimiento', phaseFx:'4. FX',
      workspaceTitle:'Espacio de trabajo', workspaceLayouts:'Diseños predefinidos', applyPreset:'Aplicar', deletePreset:'Eliminar',
      resetDefault:'Restablecer predeterminado', saveCurrent:'Guardar actual', tourSection:'Recorrido guiado', tourStart:'Iniciar recorrido guiado',
      language:'Idioma', a11yCheck:'Ejecutar revisión de accesibilidad', close:'Cerrar', prev:'Atrás', next:'Siguiente', finish:'Finalizar', skip:'Omitir recorrido',
      skipCanvas:'Saltar al lienzo',
      step:'Paso', of:'de',
      tourCanvasTitle:'Lienzo y escenario', tourCanvasText:'Dibuja en el lienzo. Usa los botones de zoom de la esquina inferior derecha o la rueda del ratón para acercar; Alt+arrastrar o el botón central desplazan.',
      tourToolsTitle:'Herramientas', tourToolsText:'Elige herramientas de vector, pincel, formas, texto, rig o transformación en la barra izquierda. Cada tecla se puede cambiar en Atajos.',
      tourLayersTitle:'Capas', tourLayersText:'Añade, duplica, oculta, bloquea, ordena y agrupa capas aquí. La capa activa (resaltada en la lista de Capas) recibe tus trazos y ediciones.',
      tourTimelineTitle:'Línea de tiempo', tourTimelineText:'Reproduce la animación, cambia FPS y holds, y usa las celdas de la línea de tiempo para frames, interpolación, audio, subtítulos y cámara.',
      tourPhasesTitle:'Pestañas de fase', tourPhasesText:'Rig, Recursos, Movimiento y FX reorganizan el panel derecho por fase de producción. Guarda tu diseño favorito de panel y fase en Espacio de trabajo.',
      tourHelpTitle:'Ayuda, diseños y atajos', tourHelpText:'Manual abre la guía completa, Atajos personaliza el teclado y Espacio de trabajo guarda diseños con nombre, cambia el idioma y ejecuta la revisión de accesibilidad.',
      tourDone:'Recorrido completado'
    }
  };
  function locale(){
    try{ const l = localStorage.getItem('fb.locale'); return (l === 'es' || l === 'en') ? l : 'en'; }catch(_){ return 'en'; }
  }
  function t(key, fallback){
    const l = locale();
    const v = (STR[l] && STR[l][key] != null) ? STR[l][key] : (STR.en[key] != null ? STR.en[key] : null);
    return v != null ? v : (fallback != null ? fallback : key);
  }
  function setElText(id, key){
    const el = $(id); if(el) el.textContent = t(key);
  }
  function applyLocale(code, announce){
    if(code !== 'en' && code !== 'es') code = 'en';
    try{ localStorage.setItem('fb.locale', code); }catch(_){ }
    document.documentElement.lang = code;
    setElText('psv', 'saveProject'); setElText('svToggle', 'versions'); setElText('pop', 'openProject');
    setElText('nw', 'newProject'); setElText('th', 'theme'); setElText('layoutResetBtn', 'resetLayout');
    setElText('manualBtn', 'manual'); setElText('shortcutsBtn', 'shortcuts'); setElText('webToolsBtn', 'webTools');
    setElText('workspaceBtn', 'workspace'); setElText('tourBtn', 'tour');
    qsa('.phase-tabs button[data-phase]').forEach(b => {
      const map = {'phase-rig':'phaseRig', 'phase-assets':'phaseAssets', 'phase-motion':'phaseMotion', 'phase-fx':'phaseFx'};
      if(map[b.dataset.phase]) b.textContent = t(map[b.dataset.phase]);
    });
    qsa('[data-i18n]').forEach(el => { const k = el.dataset.i18n; if(k) el.textContent = t(k); });
    const sel = $('langSel'); if(sel) sel.value = code;
    const skip = $('fbSkipLink'); if(skip) skip.textContent = t('skipCanvas');
    const tipTour = $('onboardTipTour'); if(tipTour) tipTour.textContent = code === 'es' ? 'Hacer recorrido' : 'Take tour';
    if(tourState.open) renderTour();
    if(announce){ wsStatus(code === 'es' ? 'Idioma: Español' : 'Language: English'); flashMsg(code === 'es' ? 'Idioma: Español' : 'Language: English'); }
    return code;
  }
  window.__i18n = {
    available: function(){ return LOCALES.map(x => ({code:x.code, name:x.name})); },
    getLocale: locale,
    setLocale: function(code){ return applyLocale(code, true); },
    t: function(key){ return t(key); },
    strings: function(){ return STR[locale()]; }
  };

  /* ---------------- Guided tour ---------------- */
  const TOUR_STEPS = [
    {id:'canvas', target:'#stage'},
    {id:'tools', target:'#tools'},
    {id:'layers', target:'.pinned-layers'},
    {id:'timeline', target:'#tl'},
    {id:'phases', target:'.phase-tabs'},
    {id:'help', target:'#workspaceBtn'}
  ];
  const tourState = {open:false, idx:0};
  function stepTitle(step){ return t('tour' + step.id.charAt(0).toUpperCase() + step.id.slice(1) + 'Title', step.id); }
  function stepText(step){ return t('tour' + step.id.charAt(0).toUpperCase() + step.id.slice(1) + 'Text', ''); }
  function updateTourHighlight(){
    const hl = $('tourHighlight'); if(!hl) return;
    if(!tourState.open){ hl.style.display = 'none'; return; }
    const step = TOUR_STEPS[tourState.idx];
    const target = step && step.target ? qs(step.target) : null;
    if(!target){ hl.style.display = 'none'; return; }
    const r = target.getBoundingClientRect();
    if(r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > window.innerWidth || r.top > window.innerHeight){
      hl.style.display = 'none'; return;
    }
    const pad = 5;
    hl.style.display = 'block';
    hl.style.left = Math.max(0, r.left - pad) + 'px';
    hl.style.top = Math.max(0, r.top - pad) + 'px';
    hl.style.width = Math.min(window.innerWidth - Math.max(0, r.left - pad), r.width + pad * 2) + 'px';
    hl.style.height = Math.min(window.innerHeight - Math.max(0, r.top - pad), r.height + pad * 2) + 'px';
  }
  function renderTour(){
    const panel = $('tourPanel'); if(!panel) return;
    const step = TOUR_STEPS[tourState.idx] || TOUR_STEPS[0];
    const label = $('tourStepLabel');
    if(label) label.textContent = t('step') + ' ' + (tourState.idx + 1) + ' ' + t('of') + ' ' + TOUR_STEPS.length;
    const title = $('tourTitle'); if(title) title.textContent = stepTitle(step);
    const text = $('tourText'); if(text) text.textContent = stepText(step);
    const prev = $('tourPrev'); if(prev){ prev.textContent = t('prev'); prev.disabled = tourState.idx === 0; }
    const next = $('tourNext'); if(next) next.textContent = tourState.idx === TOUR_STEPS.length - 1 ? t('finish') : t('next');
    const skip = $('tourSkip'); if(skip) skip.textContent = t('skip');
    updateTourHighlight();
  }
  function startTour(idx){
    const panel = $('tourPanel'); if(!panel) return false;
    tourState.open = true; tourState.idx = Math.max(0, Math.min(TOUR_STEPS.length - 1, idx || 0));
    panel.style.display = 'block';
    panel.setAttribute('aria-hidden', 'false');
    renderTour();
    const next = $('tourNext'); if(next){ try{ next.focus(); }catch(_){ } }
    return true;
  }
  function nextTour(){
    if(!tourState.open) return false;
    if(tourState.idx >= TOUR_STEPS.length - 1){
      stopTour(true);
      wsStatus(t('tourDone'));
      flashMsg(t('tourDone'));
      return true;
    }
    tourState.idx++;
    renderTour();
    return true;
  }
  function prevTour(){
    if(!tourState.open || tourState.idx <= 0) return false;
    tourState.idx--;
    renderTour();
    return true;
  }
  function stopTour(markDone){
    tourState.open = false;
    const panel = $('tourPanel'); if(panel){ panel.style.display = 'none'; panel.setAttribute('aria-hidden', 'true'); }
    const hl = $('tourHighlight'); if(hl) hl.style.display = 'none';
    if(markDone) try{ localStorage.setItem('fb.tour.done', '1'); }catch(_){ }
    return true;
  }
  function gotoStep(i){
    if(!tourState.open) return false;
    i = Math.max(0, Math.min(TOUR_STEPS.length - 1, Number(i) || 0));
    tourState.idx = i; renderTour(); return true;
  }
  window.__tour = {
    steps: function(){ return TOUR_STEPS.map(s => ({id:s.id, target:s.target, title:stepTitle(s), text:stepText(s)})); },
    start: function(){ return startTour(0); },
    next: nextTour,
    prev: prevTour,
    goto: gotoStep,
    stop: function(){ return stopTour(false); },
    state: function(){ return {open:tourState.open, idx:tourState.idx, total:TOUR_STEPS.length, done:!(function(){ try{ return !localStorage.getItem('fb.tour.done'); }catch(_){ return true; } })()}; }
  };

  /* ---------------- Accessibility helpers ---------------- */
  function ensureA11yChrome(){
    if(!$('fbA11yCss')){
      const style = document.createElement('style');
      style.id = 'fbA11yCss';
      style.textContent = '.fb-skip-link{position:fixed;left:-9999px;top:8px;z-index:10001;background:#16202b;color:#fff;padding:6px 10px;border:1px solid #3e9fe8;border-radius:6px;font:12px sans-serif;text-decoration:none}.fb-skip-link:focus{left:8px}:focus-visible{outline:2px solid #3e9fe8;outline-offset:2px}';
      document.head.appendChild(style);
    }
    if(!$('fbSkipLink')){
      const a = document.createElement('a');
      a.id = 'fbSkipLink'; a.className = 'fb-skip-link'; a.href = '#stage'; a.textContent = t('skipCanvas');
      a.addEventListener('click', ev => {
        ev.preventDefault();
        const st = $('stage');
        if(st){ if(!st.getAttribute('tabindex')) st.setAttribute('tabindex', '-1'); try{ st.focus(); }catch(_){ } }
      });
      document.body.insertBefore(a, document.body.firstChild);
    }
    if(typeof TOOLS !== 'undefined'){
      qsa('.tb').forEach(b => {
        const td = TOOLS.find(x => x[0] === b.dataset.t);
        if(!td) return;
        if(!b.getAttribute('aria-label')) b.setAttribute('aria-label', td[1] + ' tool');
        if(!b.title) b.title = td[1] + ' tool';
        else if(b.title.indexOf(td[1]) < 0 && b.title.indexOf('(shortcut:') >= 0) b.title = td[1] + ' tool' + b.title;
      });
    }
    qsa('.phase-tabs button[data-phase]').forEach(b => {
      if(!b.getAttribute('role')) b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', b.dataset.phase);
    });
    qsa('.phase-pane').forEach(p => { if(!p.getAttribute('role')) p.setAttribute('role', 'tabpanel'); });
    const info = $('info');
    if(info){
      if(!info.getAttribute('role')) info.setAttribute('role', 'status');
      if(!info.getAttribute('aria-live')) info.setAttribute('aria-live', 'polite');
    }
    const side = $('side');
    if(side && !side.getAttribute('aria-label')) side.setAttribute('aria-label', 'Tools and panels');
    const tools = $('tools');
    if(tools){
      if(!tools.getAttribute('aria-label')) tools.setAttribute('aria-label', 'Drawing tools');
      if(!tools.getAttribute('role')) tools.setAttribute('role', 'toolbar');
    }
    const tl = $('tl');
    if(tl && !tl.getAttribute('aria-label')) tl.setAttribute('aria-label', 'Timeline');
    const nav = qs('.phase-tabs');
    if(nav && !nav.getAttribute('aria-label')) nav.setAttribute('aria-label', 'Production phases');
    const tourPanel = $('tourPanel');
    if(tourPanel){
      if(!tourPanel.getAttribute('role')) tourPanel.setAttribute('role', 'dialog');
      if(!tourPanel.getAttribute('aria-modal')) tourPanel.setAttribute('aria-modal', 'false');
      if(!tourPanel.getAttribute('aria-labelledby')) tourPanel.setAttribute('aria-labelledby', 'tourTitle');
      tourPanel.setAttribute('aria-hidden', tourState.open ? 'false' : 'true');
    }
  }
  function accessibleName(el){
    const aria = (el.getAttribute('aria-label') || '').trim(); if(aria) return aria;
    const lb = (el.getAttribute('aria-labelledby') || '').trim();
    if(lb){
      const txt = lb.split(/\s+/).map(id => { const e = $(id); return e ? e.textContent.trim() : ''; }).join(' ').trim();
      if(txt) return txt;
    }
    const title = (el.getAttribute('title') || '').trim(); if(title) return title;
    const txt = (el.textContent || '').trim(); if(txt) return txt;
    const tag = el.tagName;
    if(tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA'){
      if(el.id){ const l = qs('label[for="' + el.id + '"]'); if(l && l.textContent.trim()) return l.textContent.trim(); }
      const cl = el.closest('label'); if(cl && cl.textContent.trim()) return cl.textContent.trim();
      const ph = (el.getAttribute('placeholder') || '').trim(); if(ph) return ph;
    }
    return '';
  }
  function a11yAudit(){
    const issues = [], passes = [];
    const els = [];
    const add = e => { if(e) els.push(e); };
    ['psv','svToggle','pop','nw','th','layoutResetBtn','manualBtn','shortcutsBtn','webToolsBtn','workspaceBtn','tourBtn','panelBtn','devDrawerBtn','directorBtn','aiBtn'].forEach(id => add($(id)));
    ['#tools .tb','.phase-tabs button[data-phase]','#shortcutsPanel button','#shortcutsPanel input:not([type="hidden"]):not([type="file"])','#workspacePanel button','#workspacePanel select','#workspacePanel input:not([type="hidden"]):not([type="file"])','#tourPanel button','#svPanel button','#svPanel select','#svPanel input:not([type="hidden"]):not([type="file"])'].forEach(sel => qsa(sel).forEach(add));
    const seen = new Set(); let checked = 0;
    els.forEach(el => {
      if(seen.has(el)) return; seen.add(el); checked++;
      if(!accessibleName(el)){
        const desc = el.id ? '#' + el.id : (el.className ? '.' + String(el.className).split(' ')[0] : el.tagName.toLowerCase());
        issues.push('Missing accessible name: ' + el.tagName.toLowerCase() + desc);
      }
    });
    if(!qs('main')) issues.push('Missing main landmark'); else passes.push('Main landmark present');
    if(!qs('aside')) issues.push('Missing complementary/side landmark'); else passes.push('Side panel landmark present');
    if(!qs('[role="tablist"]')) issues.push('Missing tablist for phase tabs'); else passes.push('Phase tabs use tablist/tab roles');
    const info = $('info');
    if(info && info.getAttribute('aria-live')) passes.push('Status bar announces updates'); else issues.push('Status bar #info missing aria-live');
    if($('fbSkipLink')) passes.push('Skip-to-canvas link present'); else issues.push('Skip-to-canvas link missing');
    if($('fbA11yCss')) passes.push('Focus-visible outline style present');
    const tourPanel = $('tourPanel');
    if(tourPanel && tourPanel.getAttribute('role') === 'dialog' && tourPanel.getAttribute('aria-labelledby')) passes.push('Tour uses labelled dialog role'); else issues.push('Tour dialog missing labelled role');
    const workspace = $('workspacePanel');
    if(workspace && workspace.getAttribute('role')) passes.push('Workspace panel region labelled'); else issues.push('Workspace panel missing region role');
    return {ok:issues.length === 0, checked:checked, issues:issues, passes:passes};
  }
  function runA11yAudit(show){
    const r = a11yAudit();
    const out = $('a11yAuditOut');
    if(out){
      const head = locale() === 'es'
        ? 'Revisión: ' + r.checked + ' controles, ' + r.issues.length + ' problemas'
        : 'Check: ' + r.checked + ' controls, ' + r.issues.length + ' issue' + (r.issues.length === 1 ? '' : 's');
      out.textContent = r.ok ? head + ' - OK' : head + ' - ' + r.issues.slice(0, 3).join('; ');
      out.style.color = r.ok ? '#9fd3ff' : '#ffb4a8';
      out.setAttribute('data-err', r.ok ? '0' : '1');
    }
    if(show) flashMsg(r.ok ? 'Accessibility check OK (' + r.checked + ' controls)' : 'Accessibility check found ' + r.issues.length + ' issue(s)');
    return r;
  }
  window.__a11yAudit = a11yAudit;

  /* ---------------- Wire up ---------------- */
  function openWorkspacePanel(open){
    const p = $('workspacePanel'); if(!p) return;
    const vis = (open == null) ? (p.style.display === 'none' || !p.style.display) : !!open;
    p.style.display = vis ? 'block' : 'none';
    const btn = $('workspaceBtn'); if(btn) btn.setAttribute('aria-expanded', vis ? 'true' : 'false');
    if(vis){ syncLayoutSelect(); runA11yAudit(false); }
  }
  function bind(){
    const wsBtn = $('workspaceBtn'); const wsPanel = $('workspacePanel'); const wsClose = $('workspaceClose');
    if(wsBtn && wsPanel) wsBtn.addEventListener('click', () => openWorkspacePanel());
    if(wsClose) wsClose.addEventListener('click', () => openWorkspacePanel(false));
    const applyBtn = $('layoutPresetApply');
    if(applyBtn) applyBtn.addEventListener('click', () => { const sel = $('layoutPresetSel'); if(sel) applyPreset(sel.value); });
    const saveBtn = $('layoutPresetSave');
    if(saveBtn) saveBtn.addEventListener('click', () => {
      const inp = $('layoutPresetName'); const r = savePreset(inp ? inp.value : ''); if(r.ok && inp) inp.value = '';
    });
    const delBtn = $('layoutPresetDel');
    if(delBtn) delBtn.addEventListener('click', () => { const sel = $('layoutPresetSel'); if(sel) removePreset(sel.value); });
    const resetWs = $('layoutResetWorkspace'); if(resetWs) resetWs.addEventListener('click', () => resetLayout());
    const resetBtn = $('layoutResetBtn'); if(resetBtn) resetBtn.addEventListener('click', () => resetLayout());
    const nameInp = $('layoutPresetName'); if(nameInp) nameInp.addEventListener('keydown', ev => { if(ev.key === 'Enter'){ ev.preventDefault(); if(saveBtn) saveBtn.click(); } });
    const sel = $('layoutPresetSel'); if(sel) sel.addEventListener('change', () => { /* Apply button confirms; keep status hint */ wsStatus('Selected preset: ' + (sel.value || '') + ' (click Apply)'); });
    const langSel = $('langSel');
    if(langSel){
      langSel.innerHTML = LOCALES.map(l => '<option value="' + l.code + '">' + l.name + '</option>').join('');
      langSel.value = locale();
      langSel.addEventListener('change', () => applyLocale(langSel.value, true));
    }
    const auditBtn = $('a11yAuditBtn'); if(auditBtn) auditBtn.addEventListener('click', () => runA11yAudit(true));

    // Tour controls
    const tourBtn = $('tourBtn'); if(tourBtn) tourBtn.addEventListener('click', () => startTour(0));
    const wsTour = $('workspaceTourStart'); if(wsTour) wsTour.addEventListener('click', () => { openWorkspacePanel(false); startTour(0); });
    const tipTour = $('onboardTipTour');
    if(tipTour) tipTour.addEventListener('click', () => {
      const tip = $('onboardTip'); if(tip) tip.style.display = 'none';
      try{ localStorage.setItem('fb.onboardTip.dismissed', '1'); }catch(_){ }
      startTour(0);
    });
    const tPrev = $('tourPrev'); if(tPrev) tPrev.addEventListener('click', () => prevTour());
    const tNext = $('tourNext'); if(tNext) tNext.addEventListener('click', () => nextTour());
    const tSkip = $('tourSkip'); if(tSkip) tSkip.addEventListener('click', () => { stopTour(true); });
    window.addEventListener('resize', () => updateTourHighlight());
    window.addEventListener('scroll', () => updateTourHighlight(), true);
    document.addEventListener('keydown', ev => {
      if(!tourState.open) return;
      if(ev.key === 'Escape'){ ev.preventDefault(); stopTour(false); }
    });

    // Keep layout state in sync with existing controls
    const panelBtn = $('panelBtn'); if(panelBtn) panelBtn.addEventListener('click', () => saveActiveState());
    qsa('.phase-tabs button[data-phase]').forEach(tab => tab.addEventListener('click', () => saveActiveState()));
    document.addEventListener('toggle', ev => {
      const el = ev.target;
      if(el && el.matches && el.matches('details.card[data-card]')) saveActiveState();
    }, true);

    // Keyboard shortcut: Escape also closes workspace panel
    document.addEventListener('keydown', ev => {
      if(ev.key === 'Escape'){
        const p = $('workspacePanel'); if(p && p.style.display !== 'none') openWorkspacePanel(false);
      }
    });
  }

  function init(){
    // Capture the markup/default card open states before any saved state is applied.
    const cards = {};
    qsa('details.card[data-card]').forEach(c => { cards[c.dataset.card] = !!c.open; });
    DEFAULT_CARDS = cards;
    ensureA11yChrome();
    bind();
    // Restore the last layout state (panel, phase, card open/closed).
    const saved = loadJSON('fb.layout.state', null);
    if(saved && typeof saved === 'object'){
      applying = true;
      suppressSaveUntil = Date.now() + 80;
      if(saved.panelHidden != null) setPanelHidden(!!saved.panelHidden);
      if(saved.phase) applyPhase(saved.phase);
      if(saved.cards) applyCards(saved.cards);
      applying = false;
    }
    syncLayoutSelect();
    applyLocale(locale(), false);
    // If a tour was somehow left open, keep it closed on load.
    stopTour(false);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();