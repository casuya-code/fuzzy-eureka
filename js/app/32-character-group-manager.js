/* Advanced Multi-Character Layer & Depth Grouping Manager */
(function(){
  const characterGroups = {};

  function registerCharacter(charId, layerIndices){
    characterGroups[charId] = {
      layers: Array.isArray(layerIndices) ? layerIndices : [],
      locked: false,
      zIndex: Object.keys(characterGroups).length
    };
  }

  function sortCharactersByDepth(){
    return Object.entries(characterGroups)
      .sort((a,b) => a[1].zIndex - b[1].zIndex)
      .map(([id]) => id);
  }

  function setCharacterDepth(charId, zIndex){
    if(characterGroups[charId]) {
      characterGroups[charId].zIndex = zIndex;
    }
  }

  window.AvaCharManager = {
    register: registerCharacter,
    sort: sortCharactersByDepth,
    setDepth: setCharacterDepth,
    groups: characterGroups
  };
})();
