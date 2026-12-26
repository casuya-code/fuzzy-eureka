/* Precision Audio Hit Marker & Transient Cue System for Frame-Accurate FX Sync */
(function(){
  const markers = []; // array of { frame: number, sfx: string, gain: number }

  function addHitMarker(frame, sfxName, gain){
    markers.push({
      frame: Math.max(0, frame|0),
      sfx: sfxName || 'hit_punch',
      gain: gain != null ? gain : 1.0
    });
    markers.sort((a,b) => a.frame - b.frame);
  }

  function getMarkersForFrame(frame){
    return markers.filter(m => m.frame === frame);
  }

  function clearMarkers(){
    markers.length = 0;
  }

  window.AvaAudioMarkers = {
    add: addHitMarker,
    get: getMarkersForFrame,
    clear: clearMarkers,
    all: () => markers
  };
})();
