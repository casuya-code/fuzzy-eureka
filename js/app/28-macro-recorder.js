/* Full Macro Recording Suite (Beyond Simple Command Runner) */
(function(){
  let recording = false;
  let macroFrames = [];
  let playing = false;

  function startMacroRecord(){
    recording = true;
    macroFrames = [];
    if(typeof flash === 'function') flash('Macro recording started...');
  }

  function recordMacroAction(actionName, payload){
    if(!recording) return;
    macroFrames.push({
      time: performance.now(),
      action: actionName,
      payload: payload ? JSON.parse(JSON.stringify(payload)) : null
    });
  }

  function stopMacroRecord(){
    recording = false;
    if(typeof flash === 'function') flash('Macro recorded: ' + macroFrames.length + ' action(s)');
    return macroFrames;
  }

  async function playMacro(actions){
    const list = actions || macroFrames;
    if(!list || !list.length) { if(typeof flash === 'function') flash('No recorded macro to play'); return; }
    playing = true;
    if(typeof flash === 'function') flash('Playing macro (' + list.length + ' actions)...');
    for(const item of list){
      if(!playing) break;
      try {
        if(typeof window.__dispatchCommand === 'function') {
          window.__dispatchCommand(item.action, item.payload);
        }
      } catch(e) {}
      await new Promise(r => setTimeout(r, 60));
    }
    playing = false;
    if(typeof flash === 'function') flash('Macro playback finished');
  }

  function exportMacroJSON(){
    return JSON.stringify({ version: '1.0', name: 'StudioMacro', actions: macroFrames }, null, 2);
  }

  function importMacroJSON(jsonStr){
    try {
      const data = JSON.parse(jsonStr);
      if(Array.isArray(data.actions)) {
        macroFrames = data.actions;
        if(typeof flash === 'function') flash('Macro imported (' + macroFrames.length + ' actions)');
        return true;
      }
    } catch(e) {}
    if(typeof flash === 'function') flash('Invalid macro JSON');
    return false;
  }

  window.AvaMacroSuite = {
    start: startMacroRecord,
    record: recordMacroAction,
    stop: stopMacroRecord,
    play: playMacro,
    exportJSON: exportMacroJSON,
    importJSON: importMacroJSON,
    isRecording: () => recording
  };
})();
