/* Pro UI Theme & Workspace Enhancer with Persistent Theme & Flash Prevention */
(function(){
  const proCSS = `
    :root, [data-theme="dark"] {
      --pro-bg: #0c1016;
      --pro-panel: #1a2330;
      --pro-border: #2a3647;
      --pro-accent: #3e9fe8;
      --pro-text: #e6edf3;
      --pro-text-dim: #93a2b6;
    }
    [data-theme="light"] {
      --pro-bg: #f1f5f9;
      --pro-panel: #ffffff;
      --pro-border: #cbd5e1;
      --pro-accent: #2563eb;
      --pro-text: #0f172a;
      --pro-text-dim: #64748b;
    }
    body, html {
      background-color: var(--pro-bg) !important;
      color: var(--pro-text) !important;
      font-family: 'Chakra Petch', 'IBM Plex Mono', sans-serif, -apple-system, BlinkMacSystemFont, sans-serif;
    }
    button:not(#aiPanel *):not(#directorPanel *):not(#aiProvidersPanel *):not(.manual-wrap *), select:not(#aiPanel *):not(#directorPanel *):not(#aiProvidersPanel *):not(.manual-wrap *), input:not(#aiPanel *):not(#directorPanel *):not(#aiProvidersPanel *):not(.manual-wrap *) {
      background-color: var(--pro-panel) !important;
      color: var(--pro-text) !important;
      border: 1px solid var(--pro-border) !important;
      border-radius: 5px !important;
      padding: 5px 10px !important;
      font-size: 11px !important;
      font-weight: 500 !important;
      white-space: nowrap !important;
      cursor: pointer !important;
      transition: all 0.15s ease !important;
    }
    button:not(#aiPanel *):not(#directorPanel *):not(#aiProvidersPanel *):not(.manual-wrap *):hover {
      border-color: var(--pro-accent) !important;
      filter: brightness(1.05);
    }
    button:not(#aiPanel *):not(#directorPanel *):not(#aiProvidersPanel *):not(.manual-wrap *):active {
      background-color: var(--pro-accent) !important;
      color: #ffffff !important;
    }
    input[type="color"]:not(#aiPanel *):not(#directorPanel *):not(#aiProvidersPanel *) {
      padding: 2px !important;
      height: 26px !important;
      cursor: pointer !important;
    }
    input[type="range"]:not(#aiPanel *):not(#directorPanel *):not(#aiProvidersPanel *) {
      accent-color: var(--pro-accent) !important;
    }
  `;

  function initTheme(){
    if(!document.getElementById('proStudioTheme')) {
      const st = document.createElement('style');
      st.id = 'proStudioTheme';
      st.textContent = proCSS;
      document.head.prepend(st);
    }
    const saved = localStorage.getItem('ava_theme');
    // The studio shell ships in its dark palette; the Theme button still switches to light.
    const initial = saved || 'dark';
    document.documentElement.setAttribute('data-theme', initial);

    // Bind theme toggle button to persist state
    const thBtn = document.getElementById('th');
    if(thBtn && !thBtn.dataset.boundTheme){
      thBtn.dataset.boundTheme = '1';
      thBtn.addEventListener('click', () => {
        setTimeout(() => {
          const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
          localStorage.setItem('ava_theme', cur);
        }, 10);
      });
    }
  }

  if(document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTheme);
  } else {
    initTheme();
  }

  window.AvaProUI = { init: initTheme };
})();
