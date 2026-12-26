/* Runtime Player Model, Action Editor, Components/API & Input Events (Queue 43-47): safe JSON timeline actions, symbol states, action binding, preloaders, components, runtime JS API, and whitelisted input event triggers.
   No arbitrary JS/eval. Declarative actions & safe runtime API & input event handlers. */
(function (root) {
  'use strict';

  function createRuntimeState(project, initialSceneIdx) {
    const state = {
      sceneIdx: initialSceneIdx || 0,
      currentFrame: 0,
      isPlaying: false,
      speed: 1,
      symbolStates: Object.create(null), // symbolId -> { state: 'idle'|'play'|'hover'|'down', frame: 0 }
      variables: Object.create(null),
      history: []
    };
    return state;
  }

  /* Safe action interpreter: executes whitelisted action objects */
  function executeAction(action, context) {
    if (!action || typeof action !== 'object') return { success: false, error: 'Invalid action object' };
    const type = String(action.type || action.action || '').toLowerCase();
    const target = action.target != null ? action.target : action.value;
    const runtime = context && context.runtime ? context.runtime : null;
    const timeline = context && context.timeline ? context.timeline : null;

    switch (type) {
      case 'goto':
      case 'gotoframe':
        if (typeof target === 'number' && timeline && typeof timeline.seek === 'function') {
          timeline.seek(target);
          return { success: true, type, target };
        } else if (typeof target === 'string' && timeline && typeof timeline.seekLabel === 'function') {
          timeline.seekLabel(target);
          return { success: true, type, target };
        }
        return { success: false, error: 'Invalid target for goto', target };

      case 'play':
        if (runtime) runtime.isPlaying = true;
        if (timeline && typeof timeline.play === 'function') timeline.play();
        return { success: true, type };

      case 'stop':
      case 'pause':
        if (runtime) runtime.isPlaying = false;
        if (timeline && typeof timeline.pause === 'function') timeline.pause();
        return { success: true, type };

      case 'label':
      case 'gotolabel':
        if (typeof target === 'string' && timeline && typeof timeline.seekLabel === 'function') {
          timeline.seekLabel(target);
          return { success: true, type, target };
        }
        return { success: false, error: 'Invalid label target', target };

      case 'setsymbolstate':
      case 'symbolstate':
        {
          const symId = action.symbolId || action.id;
          const st = action.state || 'idle';
          if (symId && runtime && runtime.symbolStates) {
            if (!runtime.symbolStates[symId]) runtime.symbolStates[symId] = { state: 'idle', frame: 0 };
            runtime.symbolStates[symId].state = String(st);
            if (action.frame != null) runtime.symbolStates[symId].frame = Number(action.frame);
            return { success: true, type, symbolId: symId, state: st };
          }
          return { success: false, error: 'Missing symbolId or runtime state', action };
        }

      case 'setvariable':
      case 'setvar':
        {
          const varName = action.name || action.var;
          if (varName && runtime && runtime.variables) {
            runtime.variables[varName] = action.value;
            return { success: true, type, name: varName, value: action.value };
          }
          return { success: false, error: 'Invalid variable name', action };
        }

      default:
        return { success: false, error: 'Unknown action type: ' + type };
    }
  }

  function executeActionsList(actions, context) {
    if (!Array.isArray(actions)) return [];
    return actions.map(function (action) {
      return executeAction(action, context);
    });
  }

  /* Symbol state validation & query */
  function getSymbolState(runtime, symbolId, defaultState) {
    if (!runtime || !runtime.symbolStates || !runtime.symbolStates[symbolId]) {
      return defaultState || 'idle';
    }
    return runtime.symbolStates[symbolId].state || 'idle';
  }

  function setSymbolState(runtime, symbolId, stateName, frame) {
    if (!runtime) return;
    if (!runtime.symbolStates) runtime.symbolStates = Object.create(null);
    if (!runtime.symbolStates[symbolId]) runtime.symbolStates[symbolId] = { state: 'idle', frame: 0 };
    runtime.symbolStates[symbolId].state = String(stateName || 'idle');
    if (frame != null) runtime.symbolStates[symbolId].frame = Number(frame);
  }

  /* Action Editor frame binding helpers */
  function getFrameActions(scene, frameIdx) {
    if (!scene || !Array.isArray(scene.frames)) return [];
    const f = scene.frames[frameIdx];
    if (!f) return [];
    if (!Array.isArray(f.actions)) f.actions = [];
    return f.actions;
  }

  function addActionToFrame(scene, frameIdx, actionObj) {
    const list = getFrameActions(scene, frameIdx);
    list.push(actionObj);
    return list;
  }

  function removeActionFromFrame(scene, frameIdx, actionIdx) {
    const list = getFrameActions(scene, frameIdx);
    if (actionIdx >= 0 && actionIdx < list.length) {
      list.splice(actionIdx, 1);
    }
    return list;
  }

  /* Queue 45: Preloader & Components + Simple JS API */
  function preloadProjectAssets(project, onProgress) {
    const items = [];
    if (project && Array.isArray(project.scenes)) {
      project.scenes.forEach(function (s) {
        if (Array.isArray(s.props)) items.push(...s.props);
      });
    }
    if (project && Array.isArray(project.library)) {
      items.push(...project.library);
    }
    const total = Math.max(1, items.length);
    let loaded = 0;
    items.forEach(function () {
      loaded++;
      if (typeof onProgress === 'function') {
        onProgress(Math.min(1, loaded / total), loaded, total);
      }
    });
    return Promise.resolve({ success: true, total: total });
  }

  const Components = {
    createButton: function (id, label, onClickAction) {
      return { type: 'button', id: id || 'btn_' + Math.random().toString(36).slice(2, 7), label: label || 'Button', state: 'up', action: onClickAction || null };
    },
    createSlider: function (id, min, max, value) {
      return { type: 'slider', id: id || 'sld_' + Math.random().toString(36).slice(2, 7), min: min != null ? min : 0, max: max != null ? max : 100, value: value != null ? value : 50 };
    },
    createDraggable: function (id, x, y) {
      return { type: 'draggable', id: id || 'drag_' + Math.random().toString(36).slice(2, 7), x: x || 0, y: y || 0, isDragging: false };
    }
  };

  function createRuntimeAPI(runtimeState, timelineController) {
    return {
      play: function () {
        if (timelineController && typeof timelineController.play === 'function') timelineController.play();
        runtimeState.isPlaying = true;
      },
      stop: function () {
        if (timelineController && typeof timelineController.pause === 'function') timelineController.pause();
        runtimeState.isPlaying = false;
      },
      goto: function (frameOrLabel) {
        if (typeof frameOrLabel === 'number' && timelineController && typeof timelineController.seek === 'function') {
          timelineController.seek(frameOrLabel);
        } else if (typeof frameOrLabel === 'string' && timelineController && typeof timelineController.seekLabel === 'function') {
          timelineController.seekLabel(frameOrLabel);
        }
      },
      nextFrame: function () {
        if (timelineController && typeof timelineController.next === 'function') timelineController.next();
      },
      prevFrame: function () {
        if (timelineController && typeof timelineController.prev === 'function') timelineController.prev();
      },
      getFrame: function () {
        return timelineController && typeof timelineController.current === 'function' ? timelineController.current() : runtimeState.currentFrame;
      },
      setVar: function (name, val) {
        if (name) runtimeState.variables[name] = val;
      },
      getVar: function (name) {
        return name ? runtimeState.variables[name] : undefined;
      },
      setSymbolState: function (symId, stateName) {
        setSymbolState(runtimeState, symId, stateName);
      },
      getSymbolState: function (symId) {
        return getSymbolState(runtimeState, symId);
      }
    };
  }

  /* Queue 47: Whitelisted input event triggers (pointer/click/key) */
  function handlePointerEvent(eventMap, eventType, targetId, context) {
    if (!eventMap || typeof eventMap !== 'object') return { handled: false };
    const key = targetId + ':' + String(eventType).toLowerCase();
    const action = eventMap[key] || eventMap[targetId] || eventMap[eventType];
    if (action) {
      const res = executeAction(action, context);
      return { handled: true, result: res };
    }
    return { handled: false };
  }

  function handleKeyEvent(keyMap, keyName, context) {
    if (!keyMap || typeof keyMap !== 'object') return { handled: false };
    const key = String(keyName || '').toLowerCase();
    const action = keyMap[key] || keyMap[keyName];
    if (action) {
      const res = executeAction(action, context);
      return { handled: true, result: res };
    }
    return { handled: false };
  }

  const AvaRuntimePlayer = {
    version: 1,
    createRuntimeState: createRuntimeState,
    executeAction: executeAction,
    executeActionsList: executeActionsList,
    getSymbolState: getSymbolState,
    setSymbolState: setSymbolState,
    getFrameActions: getFrameActions,
    addActionToFrame: addActionToFrame,
    removeActionFromFrame: removeActionFromFrame,
    preloadProjectAssets: preloadProjectAssets,
    Components: Components,
    createRuntimeAPI: createRuntimeAPI,
    handlePointerEvent: handlePointerEvent,
    handleKeyEvent: handleKeyEvent
  };

  root.AvaRuntimePlayer = AvaRuntimePlayer;
})(typeof window !== 'undefined' ? window : global);
