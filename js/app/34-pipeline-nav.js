/* Connected Chronological Pipeline Navigation (Professional Studio Architecture) */
(function() {
  'use strict';

  function initPipeline() {
    var side = document.getElementById('side');
    if (!side || document.getElementById('pipelineNav')) return;

    var nav = document.createElement('div');
    nav.id = 'pipelineNav';
    nav.style.cssText = 'display:flex;flex-direction:column;gap:6px;background:#0d151d;border-bottom:2px solid #3e9fe8;padding:8px;position:sticky;top:0;z-index:40;font-size:12px;box-shadow:0 4px 12px rgba(0,0,0,0.4);';
    
    var titleRow = document.createElement('div');
    titleRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;color:#3e9fe8;font-weight:700;font-family:"Chakra Petch",sans-serif;letter-spacing:0.04em;font-size:13px;padding:0 2px;';
    titleRow.innerHTML = '<span>🎬 PROFESSIONAL PIPELINE</span><span id="pipeStatus" style="font-size:11px;color:#c5c6c7;font-weight:400">Phase 1: Rigging & Skeletons</span>';
    nav.appendChild(titleRow);

    var btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:4px;';
    
    var stages = [
      { id: 'rig', label: '🦴 1. Rigging', title: 'Phase 1: Rigging & Skeletons (Humanoid, Quadruped, Bones)' },
      { id: 'props', label: '🎒 2. Assets', title: 'Phase 2: Assets & Props (Library, SVGs, Sockets)' },
      { id: 'motion', label: '🎬 3. Motion', title: 'Phase 3: Motion & Easing (Keyframes, Paths, Onion Skin)' },
      { id: 'fx', label: '✨ 4. Cinematic FX', title: 'Phase 4: Cinematic FX & Output (Audio, Shakes, Export)' }
    ];

    var activeStage = 'rig';

    stages.forEach(function(st) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pipe-btn';
      btn.dataset.stage = st.id;
      btn.title = st.title;
      btn.textContent = st.label;
      btn.style.cssText = 'flex:1;min-width:70px;padding:6px 4px;background:' + (st.id === activeStage ? '#1f3044' : '#16202b') + ';color:' + (st.id === activeStage ? '#3e9fe8' : '#c5c6c7') + ';border:1px solid ' + (st.id === activeStage ? '#3e9fe8' : '#2a3340') + ';border-radius:6px;cursor:pointer;font-weight:600;text-align:center;transition:all 0.2s;font-size:11px;';
      
      btn.onclick = function() {
        activeStage = st.id;
        document.querySelectorAll('.pipe-btn').forEach(function(b) {
          var active = b.dataset.stage === activeStage;
          b.style.background = active ? '#1f3044' : '#16202b';
          b.style.color = active ? '#3e9fe8' : '#c5c6c7';
          b.style.borderColor = active ? '#3e9fe8' : '#2a3340';
        });
        var stObj = stages.find(function(s){ return s.id === activeStage; });
        var stat = document.getElementById('pipeStatus');
        if (stat && stObj) stat.textContent = stObj.title;
        updatePipelineView(activeStage);
      };
      btnRow.appendChild(btn);
    });
    nav.appendChild(btnRow);
    side.insertBefore(nav, side.firstChild);

    // Strict architectural element tagging and grouping for top-tier developer parity
    function updatePipelineView(stage) {
      var children = Array.from(side.children);
      
      children.forEach(function(el) {
        if (el.id === 'pipelineNav') return;
        var text = (el.textContent || '').toLowerCase();
        var html = (el.innerHTML || '').toLowerCase();
        var tag = el.tagName.toLowerCase();

        // Always preserve core layer headers
        if (tag === 'h4' && text.includes('layers')) {
          el.style.display = '';
          return;
        }

        // Identify h4 header boundaries or container elements
        if (tag === 'h4') {
          el.dataset.pipeCategory = classifyHeader(text);
        }
      });

      // Propagate category visibility based on preceding h4 headers or direct keyword matching
      var currentCat = 'rig';
      children.forEach(function(el) {
        if (el.id === 'pipelineNav') return;
        var tag = el.tagName.toLowerCase();
        var text = (el.textContent || '').toLowerCase();
        var html = (el.innerHTML || '').toLowerCase();

        if (tag === 'h4') {
          if (/rig|pose preset/i.test(text)) currentCat = 'rig';
          else if (/asset|library|reference image|captions|backdrop|text|eraser|shape tween/i.test(text)) currentCat = 'props';
          else if (/light table|camera|layer transform|motion path|sound delay|easing/i.test(text)) currentCat = 'motion';
          else if (/vfx|light source|starter template|action polish/i.test(text)) currentCat = 'fx';
          else currentCat = 'props';
        }

        // Fallback robust keyword checks per element if header grouping is ambiguous
        var match = false;
        if (stage === 'rig') {
          match = /rig|humanoid|quadruped|bone|socket|parent|pose|weight|capture/i.test(text + html);
        } else if (stage === 'props') {
          match = /asset|library|symbol|prop|reference|backdrop|stamp|text|glyph|font|vector shape|eraser|shape tween/i.test(text + html);
        } else if (stage === 'motion') {
          match = /light table|onion|camera|transform|motion path|easing|blend|blur|chroma|sat|hue|bright|contrast|tint|depth|rotx|roty|rotz3d|z-pos|persp|invert|filter stack/i.test(text + html);
        } else if (stage === 'fx') {
          match = /sound|delay|captions|vfx|shake|flash|debris|window|popup|shatter|combo|smear|trail|hitf|on2|slowb|normt|remap|glow|light source|starter template/i.test(text + html);
        }

        // Keep standard structural inputs or buttons if they belong to active category
        el.style.display = match ? '' : 'none';
      });
    }

    function classifyHeader(t) {
      if (/rig|pose preset/i.test(t)) return 'rig';
      if (/asset|library|reference|backdrop|text|eraser|shape tween/i.test(t)) return 'props';
      if (/light table|camera|layer transform|sound delay|easing/i.test(t)) return 'motion';
      if (/vfx|starter template|action polish/i.test(t)) return 'fx';
      return 'props';
    }

    updatePipelineView(activeStage);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPipeline);
  } else {
    initPipeline();
  }
})();
