/* Runtime Player Model, Action Editor, Components/API & Input Events (Queue 43-47):
   safe JSON timeline actions, labels, frame-action dispatch, player tick model, symbol
   states (idle/play/hover/down), components, runtime JS API and whitelisted input events.
   No arbitrary JS/eval: actions are declarative JSON validated against a whitelist. */
(function (root) {
  'use strict';
  const VERSION = 2;
  const ACTION_TYPES = [
    'goto', 'gotoframe', 'gotoandplay', 'gotoandstop',
    'play', 'stop', 'pause', 'label', 'gotolabel',
    'nextframe', 'prevframe',
    'setsymbolstate', 'symbolstate',
    'setvariable', 'setvar'
  ];
  const SYMBOL_STATES = ['idle', 'play', 'hover', 'down'];
  const SYMBOL_STATE_ALIASES = { stopped:'idle', stop:'idle', running:'play', playing:'play', over:'hover', up:'idle', pressed:'down', hit:'down' };
  const UNSAFE_FIELDS = ['code', 'script', 'eval', 'javascript', 'source', 'body', 'handler'];

  function normalizeActionType(t) {
    return String(t == null ? '' : t).toLowerCase().replace(/[\s_-]+/g, '');
  }
  function normalizeSymbolState(st, opts) {
    opts = opts || {};
    const raw = String(st == null ? '' : st).trim().toLowerCase();
    if (!raw) return opts.fallback || '';
    if (SYMBOL_STATES.indexOf(raw) >= 0) return raw;
    if (opts.aliases && SYMBOL_STATE_ALIASES[raw]) return SYMBOL_STATE_ALIASES[raw];
    if (opts.allowCustom) return raw;
    return opts.fallback || '';
  }
  function isPlainObject(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function safeClone(v) {
    try { return JSON.parse(JSON.stringify(v)); } catch (_) { return undefined; }
  }
  function looksUnsafeType(type) {
    return /(eval|script|javascript|function|code|onload|onerror)/i.test(String(type || ''));
  }

  /* Validate/sanitize one declarative action. Returns {ok, action} or {ok:false, error}. */
  function validateAction(raw) {
    if (!isPlainObject(raw)) return { ok:false, error:'Action must be a JSON object' };
    const keys = Object.keys(raw);
    for (let i = 0; i < keys.length; i++) {
      if (UNSAFE_FIELDS.indexOf(String(keys[i]).toLowerCase()) >= 0) {
        return { ok:false, error:'Script/code fields are not allowed in actions' };
      }
    }
    const rawType = raw.type != null ? raw.type : raw.action;
    const type = normalizeActionType(rawType);
    if (!type) return { ok:false, error:'Missing action type' };
    if (looksUnsafeType(type)) return { ok:false, error:'Unsafe action type is not allowed: ' + rawType };
    if (ACTION_TYPES.indexOf(type) < 0) return { ok:false, error:'Unknown action type: ' + rawType };
    const out = { type:type };
    if (raw.scene != null) {
      const scn = Math.round(+raw.scene);
      if (Number.isFinite(scn) && scn >= 0) out.scene = scn;
    }
    const targetRaw = raw.target != null ? raw.target : raw.value;
    const addTarget = function(allowNumber) {
      if (allowNumber && typeof targetRaw === 'number' && Number.isFinite(targetRaw) && targetRaw >= 0) {
        out.target = Math.trunc(targetRaw);
        return true;
      }
      if (typeof targetRaw === 'number' && Number.isFinite(targetRaw) && allowNumber) { out.target = Math.max(0, Math.trunc(targetRaw)); return true; }
      if (typeof targetRaw === 'string' && targetRaw.trim()) { out.target = targetRaw.trim().slice(0, 120); return true; }
      return false;
    };

    if (type === 'goto' || type === 'gotoframe' || type === 'gotoandplay' || type === 'gotoandstop') {
      if (!addTarget(true)) return { ok:false, error:'goto requires a frame number or label target' };
      return { ok:true, action:out };
    }
    if (type === 'play' || type === 'stop' || type === 'pause' || type === 'nextframe' || type === 'prevframe') {
      return { ok:true, action:out };
    }
    if (type === 'label' || type === 'gotolabel') {
      if (typeof targetRaw !== 'string' || !targetRaw.trim()) return { ok:false, error:type + ' requires a label target' };
      out.target = targetRaw.trim().slice(0, 120);
      return { ok:true, action:out };
    }
    if (type === 'setsymbolstate' || type === 'symbolstate') {
      const symId = raw.symbolId != null ? raw.symbolId : raw.id;
      if (typeof symId !== 'string' || !symId.trim()) return { ok:false, error:'setsymbolstate requires symbolId' };
      const st = normalizeSymbolState(raw.state != null ? raw.state : targetRaw, { aliases:true });
      if (!st) return { ok:false, error:'Invalid symbol state (expected idle/play/hover/down): ' + (raw.state != null ? raw.state : targetRaw) };
      out.symbolId = symId.trim().slice(0, 120);
      out.state = st;
      if (raw.frame != null) {
        const fr = Math.round(+raw.frame);
        if (Number.isFinite(fr) && fr >= 0) out.frame = fr;
      }
      return { ok:true, action:out };
    }
    if (type === 'setvariable' || type === 'setvar') {
      const name = raw.name != null ? raw.name : raw.var;
      if (typeof name !== 'string' || !name.trim()) return { ok:false, error:'setvariable requires a variable name' };
      const nm = name.trim().slice(0, 60);
      if (!/^[A-Za-z_$][A-Za-z0-9_$.-]*$/.test(nm)) return { ok:false, error:'Invalid variable name: ' + nm };
      let val = raw.value;
      if (typeof val === 'function' || typeof val === 'undefined') return { ok:false, error:'setvariable value must be JSON data' };
      const cloned = safeClone(val);
      if (cloned === undefined) return { ok:false, error:'setvariable value must be JSON data' };
      out.name = nm;
      out.value = cloned;
      return { ok:true, action:out };
    }
    return { ok:false, error:'Unknown action type: ' + rawType };
  }

  function validateActions(list) {
    const raw = Array.isArray(list) ? list : [];
    const actions = [];
    const errors = [];
    raw.forEach(function (item, idx) {
      const r = validateAction(item);
      if (r.ok) actions.push(r.action);
      else {
        const t = (item && typeof item === 'object') ? (item.type != null ? item.type : item.action) : typeof item;
        errors.push({ index:idx, type:String(t == null ? '' : t), error:r.error });
      }
    });
    return { ok:errors.length === 0, actions:actions, errors:errors };
  }
  function sanitizeAction(raw) {
    const r = validateAction(raw);
    return r.ok ? r.action : null;
  }
  function sanitizeActions(list) {
    return validateActions(list).actions;
  }

  function collectLabels(scene) {
    const out = Object.create(null);
    if (!scene || !Array.isArray(scene.frames)) return out;
    scene.frames.forEach(function (f, i) {
      if (!f || f.label == null) return;
      const lbl = String(f.label).trim();
      if (lbl && !(lbl in out)) out[lbl] = i;
    });
    return out;
  }
  function collectSymbols(project) {
    const byId = Object.create(null);
    function addSym(sym) {
      if (!isPlainObject(sym)) return;
      const id = String(sym.id || sym.name || sym.n || '').trim();
      if (!id) return;
      byId[id] = { id:id, type:String(sym.type || (sym.nested ? 'movieclip' : 'graphic')), fps:+(sym.fps || 12) || 12, frames:(Array.isArray(sym.frames) ? sym.frames.length : (Array.isArray(sym.srcFrames) ? sym.srcFrames.length : (+sym.dur || 0))) || 1 };
    }
    if (project) {
      if (Array.isArray(project.library)) project.library.forEach(addSym);
      if (Array.isArray(project.scenes)) {
        project.scenes.forEach(function (s) {
          if (!isPlainObject(s)) return;
          if (s.up && Array.isArray(s.up.symbols)) s.up.symbols.forEach(addSym);
          if (s.up && Array.isArray(s.up.syms)) s.up.syms.forEach(addSym);
          if (Array.isArray(s.symbols)) s.symbols.forEach(addSym);
          if (Array.isArray(s.syms)) s.syms.forEach(addSym);
        });
      }
    }
    return byId;
  }

  function createRuntimeState(project, initialSceneIdx) {
    const scenes = (project && Array.isArray(project.scenes)) ? project.scenes : [];
    let si = Math.round(+initialSceneIdx || 0);
    if (scenes.length) si = Math.max(0, Math.min(scenes.length - 1, si));
    else si = 0;
    const labelsByScene = scenes.map(function (s) { return collectLabels(s); });
    const symbols = collectSymbols(project);
    const symbolStates = Object.create(null);
    Object.keys(symbols).forEach(function (id) {
      symbolStates[id] = { state:'idle', frame:0, updatedAt:0 };
    });
    const componentsByScene = scenes.map(function (s) { return sanitizeComponents(s && s.components); });
    const globalInputs = sanitizeInputTriggers(project && project.inputs);
    const inputsByScene = scenes.map(function (s) {
      return globalInputs.concat(sanitizeInputTriggers(s && s.inputs));
    });
    if (!inputsByScene.length) inputsByScene.push(globalInputs.slice());
    const state = {
      version: VERSION,
      sceneIdx: si,
      currentFrame: 0,
      isPlaying: false,
      speed: 1,
      symbolStates: symbolStates,
      variables: Object.create(null),
      history: [],
      labels: labelsByScene[si] || Object.create(null),
      labelsByScene: labelsByScene,
      symbols: symbols,
      frameActionLog: [],
      componentsByScene: componentsByScene,
      components: [],
      componentStates: Object.create(null),
      componentLog: [],
      inputsByScene: inputsByScene,
      inputs: inputsByScene[si] || [],
      inputLog: [],
      preloader: normalizePreloader((project && project.preloader) || (scenes[si] && scenes[si].preloader)),
      _lastActionRunKey: null
    };
    loadSceneComponents(state, si);
    return state;
  }
  function loadSceneComponents(runtime, sceneIdx) {
    if (!runtime) return [];
    const idx = Math.max(0, Math.round(+sceneIdx || 0));
    if (!Array.isArray(runtime.componentsByScene)) runtime.componentsByScene = [];
    let list = runtime.componentsByScene[idx];
    if (!Array.isArray(list)) list = runtime.componentsByScene[idx] = [];
    // Preserve live interaction state for components that persist across a scene revisit.
    const prev = runtime.componentStates || Object.create(null);
    runtime.components = list.map(function (c) { return safeClone(c); });
    const states = Object.create(null);
    runtime.components.forEach(function (c) {
      states[c.id] = (prev[c.id] && prev[c.id].type === c.type) ? prev[c.id] : initialComponentState(c);
    });
    runtime.componentStates = states;
    if (Array.isArray(runtime.inputsByScene)) {
      const ins = runtime.inputsByScene[idx];
      runtime.inputs = Array.isArray(ins) ? ins : [];
    }
    return runtime.components;
  }

  function pushHistory(runtime, ev) {
    if (!runtime) return;
    if (!Array.isArray(runtime.history)) runtime.history = [];
    runtime.history.push(ev);
    if (runtime.history.length > 100) runtime.history.shift();
  }
  function resolveLabelTarget(runtime, label, sceneIdx) {
    if (!runtime) return null;
    const lbl = String(label == null ? '' : label).trim();
    if (!lbl) return null;
    let map = null;
    if (runtime.labelsByScene && typeof runtime.labelsByScene === 'object') {
      const si = sceneIdx == null ? runtime.sceneIdx : sceneIdx;
      map = runtime.labelsByScene[si];
    }
    if (!map && runtime.labels) map = runtime.labels;
    if (map && Object.prototype.hasOwnProperty.call(map, lbl)) return Number(map[lbl]);
    return null;
  }
  function seekByTarget(runtime, timeline, target) {
    if (typeof target === 'number' && Number.isFinite(target) && target >= 0) {
      const fr = Math.trunc(target);
      if (timeline && typeof timeline.seek === 'function') timeline.seek(fr);
      else if (runtime) runtime.currentFrame = fr;
      if (runtime) runtime.currentFrame = fr;
      return { success:true, frame:fr };
    }
    if (typeof target === 'string' && target.trim()) {
      const lbl = target.trim();
      if (timeline && typeof timeline.seekLabel === 'function') {
        const res = timeline.seekLabel(lbl);
        if (res === null) return { success:false, error:'Label not found: ' + lbl, target:lbl };
        if (runtime && runtime.labels && Object.prototype.hasOwnProperty.call(runtime.labels, lbl)) runtime.currentFrame = Number(runtime.labels[lbl]);
        return { success:true, label:lbl };
      }
      const resolved = resolveLabelTarget(runtime, lbl);
      if (resolved == null) return { success:false, error:'Label not found: ' + lbl, target:lbl };
      if (timeline && typeof timeline.seek === 'function') timeline.seek(resolved);
      if (runtime) runtime.currentFrame = resolved;
      return { success:true, label:lbl, frame:resolved };
    }
    return { success:false, error:'Invalid target' };
  }

  /* Safe action interpreter: executes whitelisted action objects only. */
  function executeAction(action, context) {
    const v = validateAction(action);
    if (!v.ok) return { success:false, error:v.error, unsafe:looksUnsafeType(action && (action.type || action.action)) };
    const act = v.action;
    const type = act.type;
    const runtime = context && context.runtime ? context.runtime : null;
    const timeline = context && context.timeline ? context.timeline : null;
    let result = { success:false, type:type };

    if (type === 'goto' || type === 'gotoframe' || type === 'gotoandplay' || type === 'gotoandstop') {
      const r = seekByTarget(runtime, timeline, act.target);
      if (!r.success) {
        result = { success:false, type:type, target:act.target, error:r.error || 'Invalid target for goto' };
      } else {
        result = { success:true, type:type, target:act.target, frame:r.frame, label:r.label };
        if (type === 'gotoandplay') {
          if (runtime) runtime.isPlaying = true;
          if (timeline && typeof timeline.play === 'function') timeline.play();
        } else if (type === 'gotoandstop') {
          if (runtime) runtime.isPlaying = false;
          if (timeline && typeof timeline.pause === 'function') timeline.pause();
        }
      }
    } else if (type === 'play') {
      if (runtime) runtime.isPlaying = true;
      if (timeline && typeof timeline.play === 'function') timeline.play();
      result = { success:true, type:type };
    } else if (type === 'stop' || type === 'pause') {
      if (runtime) runtime.isPlaying = false;
      if (timeline && typeof timeline.pause === 'function') timeline.pause();
      result = { success:true, type:type };
    } else if (type === 'label' || type === 'gotolabel') {
      const r = seekByTarget(runtime, timeline, act.target);
      result = r.success ? { success:true, type:type, target:act.target, frame:r.frame, label:act.target } : { success:false, type:type, target:act.target, error:r.error || 'Invalid label target' };
    } else if (type === 'nextframe' || type === 'prevframe') {
      const dir = type === 'nextframe' ? 1 : -1;
      if (timeline && typeof (dir > 0 ? timeline.next : timeline.prev) === 'function') {
        if (dir > 0) timeline.next(); else timeline.prev();
      } else if (runtime) {
        let fr = (+runtime.currentFrame || 0) + dir;
        if (fr < 0) fr = 0;
        if (timeline && typeof timeline.seek === 'function') timeline.seek(fr);
        runtime.currentFrame = fr;
      }
      result = { success:true, type:type, frame:runtime ? runtime.currentFrame : null };
    } else if (type === 'setsymbolstate' || type === 'symbolstate') {
      if (!runtime || !runtime.symbolStates) {
        result = { success:false, type:type, error:'Missing runtime state', action:act };
      } else {
        setSymbolState(runtime, act.symbolId, act.state, act.frame, { strict:true });
        result = { success:true, type:type, symbolId:act.symbolId, state:act.state };
        if (act.frame != null) result.frame = act.frame;
      }
    } else if (type === 'setvariable' || type === 'setvar') {
      if (!runtime || !runtime.variables) {
        result = { success:false, type:type, error:'Missing runtime state', action:act };
      } else {
        runtime.variables[act.name] = act.value;
        result = { success:true, type:type, name:act.name, value:act.value };
      }
    } else {
      result = { success:false, type:type, error:'Unknown action type: ' + type };
    }
    if (runtime) {
      pushHistory(runtime, { ts:Date.now(), type:type, success:!!result.success, error:result.error || null, target:act.target != null ? act.target : null });
    }
    return result;
  }

  function executeActionsList(actions, context) {
    if (!Array.isArray(actions)) return [];
    return actions.map(function (action) {
      return executeAction(action, context);
    });
  }

  /* Symbol state validation & query. Direct setSymbolState keeps legacy custom labels
     unless opts.strict is used; action execution always canonicalizes to idle/play/hover/down. */
  function getSymbolState(runtime, symbolId, defaultState) {
    if (!runtime || !runtime.symbolStates || !runtime.symbolStates[symbolId]) {
      return defaultState || 'idle';
    }
    return runtime.symbolStates[symbolId].state || 'idle';
  }
  function setSymbolState(runtime, symbolId, stateName, frame, opts) {
    if (!runtime || !symbolId) return false;
    if (!runtime.symbolStates) runtime.symbolStates = Object.create(null);
    const strict = !!(opts && opts.strict);
    const normalized = normalizeSymbolState(stateName, strict ? { aliases:true } : { allowCustom:true });
    const st = normalized || 'idle';
    if (!runtime.symbolStates[symbolId]) runtime.symbolStates[symbolId] = { state:'idle', frame:0, updatedAt:0 };
    runtime.symbolStates[symbolId].state = st;
    if (frame != null) {
      const fr = Math.round(+frame);
      if (Number.isFinite(fr) && fr >= 0) runtime.symbolStates[symbolId].frame = fr;
    }
    runtime.symbolStates[symbolId].updatedAt = Date.now();
    return true;
  }
  function advanceSymbols(runtime, dtMs, opts) {
    if (!runtime || !runtime.symbolStates) return [];
    const dt = Math.max(0, +dtMs || 0);
    const changed = [];
    const syms = runtime.symbols || {};
    Object.keys(runtime.symbolStates).forEach(function (id) {
      const st = runtime.symbolStates[id];
      if (!st || st.state !== 'play') return;
      const sym = syms[id] || {};
      const frames = Math.max(1, +(sym.frames || 1));
      const fps = Math.max(1, +(sym.fps || 12));
      const rate = (opts && opts.rate != null) ? (+opts.rate || 1) : 1;
      const prev = Math.max(0, Number.isFinite(+st.frame) ? +st.frame : 0);
      const next = (prev + (dt / 1000) * fps * rate) % frames;
      st.frame = next < 0 ? next + frames : next;
      st.updatedAt = Date.now();
      changed.push({ id:id, frame:st.frame });
    });
    return changed;
  }

  /* Frame action helpers (mutate the scene frames' JSON action lists). */
  function getFrameActions(scene, frameIdx) {
    if (!scene || !Array.isArray(scene.frames)) return [];
    const f = scene.frames[frameIdx];
    if (!f) return [];
    if (!Array.isArray(f.actions)) f.actions = [];
    return f.actions;
  }
  function addActionToFrame(scene, frameIdx, actionObj) {
    const list = getFrameActions(scene, frameIdx);
    const v = validateAction(actionObj);
    if (v.ok) list.push(v.action);
    return list;
  }
  function tryAddActionToFrame(scene, frameIdx, actionObj) {
    const v = validateAction(actionObj);
    if (!v.ok) return { ok:false, error:v.error };
    const list = getFrameActions(scene, frameIdx);
    list.push(v.action);
    return { ok:true, action:v.action, index:list.length - 1 };
  }
  function removeActionFromFrame(scene, frameIdx, actionIdx) {
    const list = getFrameActions(scene, frameIdx);
    if (actionIdx >= 0 && actionIdx < list.length) list.splice(actionIdx, 1);
    return list;
  }
  function setFrameActions(scene, frameIdx, actions) {
    if (!scene || !Array.isArray(scene.frames) || !scene.frames[frameIdx]) return { ok:false, error:'bad-frame' };
    const val = validateActions(actions);
    scene.frames[frameIdx].actions = val.actions;
    return val;
  }

  /* Deterministic timeline player model: labels, frame actions, tick/loop, symbol clocks. */
  function createPlayer(project, options) {
    options = options || {};
    const scenes = (project && Array.isArray(project.scenes)) ? project.scenes : [];
    const runtime = createRuntimeState(project, options.sceneIdx != null ? options.sceneIdx : (options.initialSceneIdx || 0));
    let accum = 0;

    function clampSceneIdx(i) {
      if (!scenes.length) return 0;
      return Math.max(0, Math.min(scenes.length - 1, Math.round(+i || 0)));
    }
    function sceneAt(i) { return scenes[clampSceneIdx(i)] || null; }
    function currentScene() { return sceneAt(runtime.sceneIdx); }
    function frameCount(sceneIdx) {
      const s = sceneAt(sceneIdx == null ? runtime.sceneIdx : sceneIdx);
      return (s && Array.isArray(s.frames) && s.frames.length) ? s.frames.length : 1;
    }
    function clampFrame(f, sceneIdx) {
      return Math.max(0, Math.min(frameCount(sceneIdx) - 1, Math.round(+f || 0)));
    }
    function syncLabels() {
      if (!runtime.labelsByScene) runtime.labelsByScene = scenes.map(function (s) { return collectLabels(s); });
      runtime.labels = runtime.labelsByScene[runtime.sceneIdx] || collectLabels(currentScene());
      runtime.labelsByScene[runtime.sceneIdx] = runtime.labels;
      return runtime.labels;
    }
    syncLabels();

    const player = {
      runtime: runtime,
      project: project,
      options: options,
      currentScene: currentScene,
      frameCount: function (sceneIdx) { return frameCount(sceneIdx); },
      labels: function (sceneIdx) {
        if (sceneIdx != null) return collectLabels(sceneAt(sceneIdx));
        return Object.assign({}, runtime.labels || {});
      },
      seekLabel: function (label) {
        const f = resolveLabelTarget(runtime, label, runtime.sceneIdx);
        if (f == null) return null;
        runtime.currentFrame = clampFrame(f, runtime.sceneIdx);
        accum = 0;
        runtime._lastActionRunKey = null;
        return runtime.currentFrame;
      },
      seek: function (frameOrLabel, sceneIdx) {
        if (sceneIdx != null) return player.goToScene(sceneIdx, frameOrLabel);
        if (typeof frameOrLabel === 'string') {
          const lbl = frameOrLabel.trim();
          if (/^\d+$/.test(lbl)) return player.seek(+lbl);
          const byLabel = player.seekLabel(lbl);
          if (byLabel != null) return byLabel;
          return null;
        }
        const fr = +frameOrLabel;
        if (!Number.isFinite(fr)) return null;
        runtime.currentFrame = clampFrame(fr, runtime.sceneIdx);
        accum = 0;
        runtime._lastActionRunKey = null;
        return runtime.currentFrame;
      },
      goToFrame: function (frame) { return player.seek(frame); },
      goToScene: function (idx, frame) {
        runtime.sceneIdx = clampSceneIdx(idx);
        syncLabels();
        loadSceneComponents(runtime, runtime.sceneIdx);
        runtime.currentFrame = 0;
        runtime._lastActionRunKey = null;
        accum = 0;
        if (frame != null) player.seek(frame);
        return { sceneIdx:runtime.sceneIdx, frame:runtime.currentFrame, labels:player.labels(), components:runtime.components.slice() };
      },
      play: function () { runtime.isPlaying = true; return true; },
      stop: function () { runtime.isPlaying = false; return false; },
      pause: function () { runtime.isPlaying = false; return false; },
      toggle: function () { runtime.isPlaying = !runtime.isPlaying; return runtime.isPlaying; },
      step: function (dir) {
        const d = dir === undefined ? 1 : (dir < 0 ? -1 : 1);
        const n = frameCount(runtime.sceneIdx);
        let f = runtime.currentFrame + d;
        if (f >= n) f = (options.loop === false) ? n - 1 : 0;
        if (f < 0) f = (options.loop === false) ? 0 : n - 1;
        runtime.currentFrame = f;
        runtime._lastActionRunKey = null;
        accum = 0;
        return f;
      },
      runFrameActions: function (frameIdx, opts) {
        const scene = currentScene();
        if (!scene) return { frame:runtime.currentFrame, results:[], errors:[], skipped:false, jumped:false, stopped:false };
        const fi = clampFrame(frameIdx == null ? runtime.currentFrame : frameIdx, runtime.sceneIdx);
        const key = runtime.sceneIdx + ':' + fi;
        opts = opts || {};
        if (!opts.force && runtime._lastActionRunKey === key) {
          return { frame:fi, results:[], errors:[], skipped:true, jumped:false, stopped:false };
        }
        runtime._lastActionRunKey = key;
        const list = getFrameActions(scene, fi);
        const val = validateActions(list);
        const results = [];
        const errors = val.errors.slice();
        const beforeFrame = runtime.currentFrame;
        const beforePlaying = runtime.isPlaying;
        let visitedScene = runtime.sceneIdx;
        val.actions.forEach(function (act) {
          if (act.scene != null && act.scene !== runtime.sceneIdx) player.goToScene(act.scene, runtime.currentFrame);
          const r = executeAction(act, { runtime:runtime, timeline:timeline });
          results.push(r);
          runtime.frameActionLog.push({ scene:visitedScene, frame:fi, type:act.type, success:!!r.success, error:r.error || null });
          if (runtime.frameActionLog.length > 200) runtime.frameActionLog.shift();
        });
        const jumped = runtime.sceneIdx !== visitedScene || runtime.currentFrame !== beforeFrame;
        const stopLike = val.actions.some(function (a) { return a.type === 'stop' || a.type === 'pause' || a.type === 'gotoandstop'; });
        let stopped = stopLike && !runtime.isPlaying;
        // A goto/gotoAndPlay/gotoAndStop that lands on another frame of the same scene
        // executes that target frame's actions on entry (bounded to avoid goto loops).
        const depth = +(opts._depth || 0);
        if (opts.followJump !== false && depth < 8 && runtime.sceneIdx === visitedScene && runtime.currentFrame !== fi) {
          const targetFrame = clampFrame(runtime.currentFrame, runtime.sceneIdx);
          const sub = player.runFrameActions(targetFrame, { force:true, _depth:depth + 1, followJump:true });
          if (sub && !sub.skipped) {
            if (sub.results && sub.results.length) Array.prototype.push.apply(results, sub.results);
            if (sub.errors && sub.errors.length) Array.prototype.push.apply(errors, sub.errors);
            if (sub.stopped) stopped = true;
          }
        }
        return { frame:fi, results:results, errors:errors, skipped:false, jumped:jumped, stopped:stopped };
      },
      triggerAction: function (raw) { return executeAction(raw, { runtime:runtime, timeline:timeline }); },
      tick: function (dtMs, opts) {
        opts = opts || {};
        const events = [];
        if (!runtime.isPlaying || !scenes.length) return { events:events, state:player.snapshot() };
        const scene = currentScene();
        const fps = Math.max(1, +((scene && scene.fps) || 12));
        const speed = Math.max(0.01, +runtime.speed || 1);
        const stepMs = 1000 / (fps * speed);
        accum += Math.max(0, +dtMs || 0);
        let guard = 0;
        while (accum >= stepMs && runtime.isPlaying && guard++ < 1000) {
          accum -= stepMs;
          let nf = runtime.currentFrame + 1;
          if (nf >= frameCount(runtime.sceneIdx)) {
            if (options.loop === false) {
              runtime.isPlaying = false;
              events.push({ type:'end', frame:runtime.currentFrame });
              break;
            }
            nf = 0;
            runtime._lastActionRunKey = null;
            events.push({ type:'loop', frame:0 });
          }
          runtime.currentFrame = clampFrame(nf, runtime.sceneIdx);
          const ar = player.runFrameActions(runtime.currentFrame, { force:!!opts.force });
          events.push({ type:'frame', frame:runtime.currentFrame, acted:ar.results.length > 0, skipped:!!ar.skipped });
          if (ar.results.length && (ar.jumped || ar.stopped)) {
            events.push({ type:'action', frame:runtime.currentFrame, jumped:!!ar.jumped, stopped:!!ar.stopped });
          }
        }
        return { events:events, state:player.snapshot() };
      },
      advanceSymbols: function (dtMs, opts) { return advanceSymbols(runtime, dtMs, opts); },
      getSymbolState: function (id, def) { return getSymbolState(runtime, id, def); },
      setSymbolState: function (id, state, frame, opts) { return setSymbolState(runtime, id, state, frame, opts); },
      snapshot: function () {
        const symStates = {};
        Object.keys(runtime.symbolStates || {}).forEach(function (k) { symStates[k] = Object.assign({}, runtime.symbolStates[k]); });
        const vars = {};
        Object.keys(runtime.variables || {}).forEach(function (k) { vars[k] = safeClone(runtime.variables[k]); });
        const labels = {};
        Object.keys(runtime.labels || {}).forEach(function (k) { labels[k] = runtime.labels[k]; });
        const logs = (runtime.frameActionLog || []).slice(-20).map(function (x) { return Object.assign({}, x); });
        const compStates = safeClone(runtime.componentStates || {}) || {};
        const compLog = (runtime.componentLog || []).slice(-20).map(function (x) { return Object.assign({}, x); });
        return {
          version:VERSION, sceneIdx:runtime.sceneIdx, currentFrame:runtime.currentFrame,
          frameCount:frameCount(runtime.sceneIdx), isPlaying:!!runtime.isPlaying,
          speed:runtime.speed, labels:labels, labelsByScene:(runtime.labelsByScene || []).map(function (m) { const o = {}; Object.keys(m || {}).forEach(function (k) { o[k] = m[k]; }); return o; }),
          symbolStates:symStates, variables:vars, history:(runtime.history || []).slice(-20).map(function (x) { return Object.assign({}, x); }),
          frameActionLog:logs, lastActionRunKey:runtime._lastActionRunKey,
          components:safeClone(runtime.components || []) || [], componentStates:compStates, componentLog:compLog,
          inputs:safeClone(runtime.inputs || []) || [], inputLog:(runtime.inputLog || []).slice(-20).map(function (x) { return Object.assign({}, x); }),
          preloader:safeClone(runtime.preloader || null)
        };
      }
    };
    const timeline = {
      seek: function (f) { return player.seek(f); },
      seekLabel: function (lbl) { return player.seekLabel(lbl); },
      play: function () { return player.play(); },
      pause: function () { return player.pause(); },
      stop: function () { return player.stop(); },
      next: function () { return player.step(1); },
      prev: function () { return player.step(-1); },
      current: function () { return runtime.currentFrame; }
    };
    player.timeline = timeline;
    return player;
  }

  /* Queue 45: Preloader, declarative components & documented simple JS API.
     Everything here is data-driven and self-contained: no eval/new Function. */
  const COMPONENT_TYPES = ['button', 'slider', 'draggable'];
  const PRELOADER_STYLES = ['bar', 'spinner', 'dots', 'text', 'none'];
  const COMPONENT_UNSAFE_FIELDS = UNSAFE_FIELDS.concat(['onclick', 'onpress', 'onload', 'onerror', 'oninput', 'onchange', 'callback', 'listener']);
  const DEFAULT_PRELOADER = Object.freeze({ enabled:true, style:'bar', label:'Loading...', color:'#3e9fe8', bg:'#0d0d0f', minDurationMs:300, showPercent:true });
  const VAR_NAME_RE = /^[A-Za-z_$][A-Za-z0-9_$.-]*$/;
  const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

  function numOr(v, def) {
    const n = +v;
    return Number.isFinite(n) ? n : def;
  }
  function clampNum(v, lo, hi, def) {
    const n = numOr(v, def);
    return Math.max(lo, Math.min(hi, n));
  }
  function roundNum(v, digits) {
    const p = Math.pow(10, digits == null ? 2 : digits);
    return Math.round((+v || 0) * p) / p;
  }
  function makeComponentId(rawId, prefix) {
    let s = String(rawId == null ? '' : rawId).trim().replace(/[^A-Za-z0-9_.-]+/g, '_').replace(/^_+|_+$/g, '');
    if (!s) return '';
    if (!/^[A-Za-z_]/.test(s)) s = 'c_' + s;
    return s.slice(0, 48);
  }
  function randomSuffix() { return Math.random().toString(36).slice(2, 7); }
  function normalizePreloader(raw) {
    const r = isPlainObject(raw) ? raw : {};
    let style = String(r.style == null ? DEFAULT_PRELOADER.style : r.style).trim().toLowerCase();
    if (PRELOADER_STYLES.indexOf(style) < 0) style = DEFAULT_PRELOADER.style;
    const label = String(r.label == null ? DEFAULT_PRELOADER.label : r.label).replace(/[\r\n]+/g, ' ').trim().slice(0, 80) || DEFAULT_PRELOADER.label;
    const color = HEX_COLOR_RE.test(String(r.color || '')) ? String(r.color).toLowerCase() : DEFAULT_PRELOADER.color;
    const bg = HEX_COLOR_RE.test(String(r.bg || '')) ? String(r.bg).toLowerCase() : DEFAULT_PRELOADER.bg;
    const minMs = r.minDurationMs != null ? r.minDurationMs : (r.minMs != null ? r.minMs : DEFAULT_PRELOADER.minDurationMs);
    return {
      enabled: (r.enabled !== false) && style !== 'none',
      style: style,
      label: label,
      color: color,
      bg: bg,
      minDurationMs: Math.round(clampNum(minMs, 0, 10000, DEFAULT_PRELOADER.minDurationMs)),
      showPercent: r.showPercent !== false
    };
  }
  function snapSlider(c, v, fallback) {
    const min = +c.min, max = +c.max, step = +c.step;
    let n = numOr(v, fallback != null ? fallback : c.value);
    n = Math.max(min, Math.min(max, n));
    if (Number.isFinite(step) && step > 0) {
      n = min + Math.round((n - min) / step) * step;
      n = Math.max(min, Math.min(max, n));
    }
    return roundNum(n, 6);
  }
  function applyActionRef(out, raw) {
    if (raw == null) { out.action = null; return { ok:true }; }
    const v = validateAction(raw);
    if (!v.ok) return { ok:false, error:'Invalid component action: ' + v.error };
    out.action = v.action;
    return { ok:true };
  }
  function validateComponent(raw) {
    if (!isPlainObject(raw)) return { ok:false, error:'Component must be a JSON object' };
    const keys = Object.keys(raw);
    for (let i = 0; i < keys.length; i++) {
      if (COMPONENT_UNSAFE_FIELDS.indexOf(String(keys[i]).toLowerCase()) >= 0) {
        return { ok:false, error:'Unsafe component field is not allowed: ' + keys[i] };
      }
    }
    const rawType = String(raw.type == null ? '' : raw.type).trim().toLowerCase();
    if (!rawType) return { ok:false, error:'Component requires a type' };
    if (looksUnsafeType(rawType)) return { ok:false, error:'Unsafe component type is not allowed: ' + rawType };
    if (COMPONENT_TYPES.indexOf(rawType) < 0) return { ok:false, error:'Unknown component type: ' + rawType + ' (expected button/slider/draggable)' };
    const id = makeComponentId(raw.id, rawType);
    if (!id) return { ok:false, error:'Component requires an id' };
    const out = {
      id: id,
      type: rawType,
      x: roundNum(clampNum(raw.x, -100000, 100000, 0), 2),
      y: roundNum(clampNum(raw.y, -100000, 100000, 0), 2),
      visible: raw.visible !== false
    };
    const wDefault = rawType === 'slider' ? 160 : (rawType === 'draggable' ? 80 : 120);
    const hDefault = rawType === 'slider' ? 24 : (rawType === 'draggable' ? 80 : 36);
    out.w = roundNum(clampNum(raw.w, 8, 4000, wDefault), 2);
    out.h = roundNum(clampNum(raw.h, 8, 4000, hDefault), 2);

    if (rawType === 'button') {
      out.label = String(raw.label == null ? 'Button' : raw.label).replace(/[\r\n]+/g, ' ').trim().slice(0, 60) || 'Button';
      const ar = applyActionRef(out, raw.action);
      if (!ar.ok) return ar;
      return { ok:true, component:out };
    }
    if (rawType === 'slider') {
      out.label = String(raw.label == null ? '' : raw.label).replace(/[\r\n]+/g, ' ').trim().slice(0, 60);
      let min = roundNum(clampNum(raw.min, -1000000, 1000000, 0), 6);
      let max = roundNum(clampNum(raw.max, -1000000, 1000000, 100), 6);
      if (!(max > min)) max = min + 1;
      let step = roundNum(Math.abs(numOr(raw.step, 1)), 6);
      if (!(step > 0)) step = 1;
      out.min = min; out.max = max; out.step = step;
      out.value = snapSlider(out, raw.value != null ? raw.value : min, min);
      if (raw.variable != null && String(raw.variable).trim()) {
        const vn = String(raw.variable).trim().slice(0, 60);
        if (!VAR_NAME_RE.test(vn)) return { ok:false, error:'Invalid slider variable name: ' + vn };
        out.variable = vn;
      } else out.variable = '';
      const ar = applyActionRef(out, raw.action);
      if (!ar.ok) return ar;
      return { ok:true, component:out };
    }
    // draggable
    out.label = String(raw.label == null ? 'Drag' : raw.label).replace(/[\r\n]+/g, ' ').trim().slice(0, 60) || 'Drag';
    if (isPlainObject(raw.bounds)) {
      const b = raw.bounds;
      const minX = clampNum(b.minX, -100000, 100000, -100000), maxX = clampNum(b.maxX, -100000, 100000, 100000);
      const minY = clampNum(b.minY, -100000, 100000, -100000), maxY = clampNum(b.maxY, -100000, 100000, 100000);
      if (maxX >= minX && maxY >= minY) out.bounds = { minX:roundNum(minX, 2), maxX:roundNum(maxX, 2), minY:roundNum(minY, 2), maxY:roundNum(maxY, 2) };
    }
    if (out.bounds) {
      out.x = roundNum(Math.max(out.bounds.minX, Math.min(out.bounds.maxX, out.x)), 2);
      out.y = roundNum(Math.max(out.bounds.minY, Math.min(out.bounds.maxY, out.y)), 2);
    }
    const ar = applyActionRef(out, raw.action);
    if (!ar.ok) return ar;
    return { ok:true, component:out };
  }
  function sanitizeComponents(list) {
    const out = [], seen = Object.create(null);
    if (!Array.isArray(list)) return out;
    list.forEach(function (raw) {
      const v = validateComponent(raw);
      if (!v.ok || seen[v.component.id]) return;
      seen[v.component.id] = true;
      out.push(v.component);
    });
    return out;
  }
  function initialComponentState(c) {
    if (c.type === 'slider') return { type:'slider', value:c.value, pressed:false, updatedAt:0 };
    if (c.type === 'draggable') return { type:'draggable', x:c.x, y:c.y, dragging:false, pressed:false, updatedAt:0 };
    return { type:'button', pressed:false, lastClickAt:0, updatedAt:0 };
  }
  function findComponent(runtime, id) {
    if (!runtime || !Array.isArray(runtime.components)) return null;
    const cid = String(id == null ? '' : id);
    for (let i = 0; i < runtime.components.length; i++) if (runtime.components[i].id === cid) return runtime.components[i];
    return null;
  }
  function componentState(runtime, id) {
    if (!runtime || !runtime.componentStates) return null;
    return runtime.componentStates[id] || null;
  }
  function logComponentEvent(runtime, ev) {
    if (!runtime) return;
    if (!Array.isArray(runtime.componentLog)) runtime.componentLog = [];
    runtime.componentLog.push(Object.assign({ ts:Date.now() }, ev));
    if (runtime.componentLog.length > 100) runtime.componentLog.shift();
  }
  function executeComponentAction(runtime, comp, context) {
    if (!comp || !comp.action) return null;
    const ctx = isPlainObject(context) ? context : {};
    if (!ctx.runtime) ctx.runtime = runtime;
    const res = executeAction(comp.action, ctx);
    pushHistory(runtime, { ts:Date.now(), type:'component:' + comp.type, success:!!res.success, error:res.error || null, target:comp.id });
    return res;
  }
  function clickButton(runtime, id, context) {
    const comp = findComponent(runtime, id);
    if (!comp || comp.type !== 'button') return { ok:false, handled:false, error:'Button component not found: ' + id };
    const st = componentState(runtime, id) || (runtime.componentStates[id] = initialComponentState(comp));
    st.pressed = true; st.updatedAt = Date.now();
    const result = executeComponentAction(runtime, comp, context);
    st.pressed = false; st.lastClickAt = Date.now(); st.updatedAt = st.lastClickAt;
    logComponentEvent(runtime, { type:'click', id:comp.id, success: result ? !!result.success : true });
    return { ok:true, handled:!!result, component:safeClone(comp), result:result || null };
  }
  function setSliderValue(runtime, id, value, context) {
    const comp = findComponent(runtime, id);
    if (!comp || comp.type !== 'slider') return { ok:false, handled:false, error:'Slider component not found: ' + id };
    const st = componentState(runtime, id) || (runtime.componentStates[id] = initialComponentState(comp));
    const old = st.value;
    const next = snapSlider(comp, value, old);
    st.value = next; st.updatedAt = Date.now();
    if (comp.variable && runtime.variables) runtime.variables[comp.variable] = next;
    let result = null;
    if (next !== old) result = executeComponentAction(runtime, comp, context);
    logComponentEvent(runtime, { type:'slider', id:comp.id, value:next, changed:next !== old });
    return { ok:true, handled:true, value:next, changed:next !== old, result:result || null };
  }
  function moveDraggable(runtime, id, x, y) {
    const comp = findComponent(runtime, id);
    if (!comp || comp.type !== 'draggable') return { ok:false, handled:false, error:'Draggable component not found: ' + id };
    const st = componentState(runtime, id) || (runtime.componentStates[id] = initialComponentState(comp));
    let nx = roundNum(numOr(x, st.x), 2), ny = roundNum(numOr(y, st.y), 2);
    if (comp.bounds) {
      nx = roundNum(Math.max(comp.bounds.minX, Math.min(comp.bounds.maxX, nx)), 2);
      ny = roundNum(Math.max(comp.bounds.minY, Math.min(comp.bounds.maxY, ny)), 2);
    }
    const changed = nx !== st.x || ny !== st.y;
    st.x = nx; st.y = ny; st.dragging = true; st.updatedAt = Date.now();
    if (changed) logComponentEvent(runtime, { type:'drag', id:comp.id, x:nx, y:ny });
    return { ok:true, handled:true, x:nx, y:ny, changed:changed };
  }
  function releaseDraggable(runtime, id, context) {
    const comp = findComponent(runtime, id);
    if (!comp || comp.type !== 'draggable') return { ok:false, handled:false, error:'Draggable component not found: ' + id };
    const st = componentState(runtime, id) || (runtime.componentStates[id] = initialComponentState(comp));
    st.dragging = false; st.updatedAt = Date.now();
    const result = executeComponentAction(runtime, comp, context);
    logComponentEvent(runtime, { type:'release', id:comp.id, x:st.x, y:st.y, success: result ? !!result.success : true });
    return { ok:true, handled:!!result, x:st.x, y:st.y, result:result || null };
  }
  function interactComponent(runtime, id, eventName, payload, context) {
    const comp = findComponent(runtime, id);
    if (!comp) return { ok:false, handled:false, error:'Component not found: ' + id };
    const evt = String(eventName == null ? 'click' : eventName).trim().toLowerCase();
    const p = isPlainObject(payload) ? payload : { value:payload };
    if (comp.type === 'button') return clickButton(runtime, id, context);
    if (comp.type === 'slider') return setSliderValue(runtime, id, p.value != null ? p.value : (payload != null && !isPlainObject(payload) ? payload : comp.value), context);
    if (evt === 'release' || evt === 'drop' || evt === 'pointerup' || evt === 'end' || evt === 'click') return releaseDraggable(runtime, id, context);
    return moveDraggable(runtime, id, p.x != null ? p.x : comp.x, p.y != null ? p.y : comp.y);
  }

  /* Preloader: resolves image/audio assets declared in the project, reporting progress.
     Works in Node (no DOM loaders -> metadata only) and browsers (Image/Audio decode). */
  function collectPreloadItems(project) {
    const items = [];
    function add(kind, name, src) { items.push({ kind:kind, name:String(name || kind).slice(0, 80), src:(typeof src === 'string') ? src : '' }); }
    if (!project || typeof project !== 'object') return items;
    (Array.isArray(project.props) ? project.props : []).forEach(function (p) {
      if (typeof p === 'string') add('image', p.split(/[\\/]/).pop() || 'Prop', p);
      else if (isPlainObject(p)) add('image', p.n || p.name || 'Prop', p.u || p.src || p.data);
    });
    (Array.isArray(project.library) ? project.library : []).forEach(function (sym) {
      if (isPlainObject(sym)) add('symbol', sym.id || sym.n || sym.name || 'Symbol', '');
    });
    (Array.isArray(project.audioAssets) ? project.audioAssets : []).forEach(function (a) {
      if (isPlainObject(a)) add('audio', a.n || a.name || a.id || 'Audio', a.d || a.data || a.src || a.u);
    });
    (Array.isArray(project.scenes) ? project.scenes : []).forEach(function (s, si) {
      if (!isPlainObject(s)) return;
      const sn = s.n || ('Scene ' + (si + 1));
      (Array.isArray(s.frames) ? s.frames : []).forEach(function (f, fi) {
        if (!isPlainObject(f)) return;
        (Array.isArray(f.c) ? f.c : []).forEach(function (c) {
          if (typeof c === 'string' && c) add('image', sn + ' f' + (fi + 1), c);
        });
      });
      ['au', 'au2', 'au3'].forEach(function (k, ti) {
        if (typeof s[k] === 'string' && s[k]) add('audio', s[(k + 'Name')] || (sn + ' audio ' + (ti + 1)), s[k]);
      });
    });
    return items;
  }
  function loadPreloadItem(item) {
    return new Promise(function (resolve) {
      const src = item && item.src;
      if (!src) { resolve({ loaded:true }); return; }
      const timeout = 6000;
      if (item.kind === 'image' && typeof Image !== 'undefined') {
        const img = new Image();
        let done = false;
        const fin = function (ok, err) { if (done) return; done = true; resolve({ loaded:ok, error:err || null }); };
        img.onload = function () { fin(true); };
        img.onerror = function () { fin(false, 'Image failed to load'); };
        setTimeout(function () { fin(false, 'Image load timed out'); }, timeout);
        img.src = src;
        return;
      }
      if (item.kind === 'audio' && typeof Audio !== 'undefined') {
        const au = new Audio();
        let done = false;
        const fin = function (ok, err) { if (done) return; done = true; try { au.src = ''; } catch (_) { } resolve({ loaded:ok, error:err || null }); };
        au.preload = 'auto';
        au.oncanplaythrough = function () { fin(true); };
        au.onloadeddata = function () { fin(true); };
        au.onerror = function () { fin(false, 'Audio failed to load'); };
        setTimeout(function () { fin(false, 'Audio load timed out'); }, timeout);
        au.src = src;
        try { au.load(); } catch (_) { fin(false, 'Audio load failed'); }
        return;
      }
      resolve({ loaded:true });
    });
  }
  function preloadProjectAssets(project, onProgress, options) {
    options = isPlainObject(options) ? options : {};
    const items = collectPreloadItems(project);
    const total = items.length;
    const minMs = Math.max(0, numOr(options.minDurationMs, 0));
    const started = Date.now();
    const emit = function (p, loaded, done, detail) {
      if (typeof onProgress !== 'function') return;
      try { onProgress(Math.max(0, Math.min(1, p)), loaded, total, detail || {}); } catch (_) { }
    };
    return Promise.resolve().then(async function () {
      emit(0, 0, 0, { phase:'start', total:total });
      if (!total) {
        if (minMs) await new Promise(function (r) { setTimeout(r, minMs); });
        emit(1, 0, 0, { phase:'done', total:0, failed:0 });
        return { success:true, ok:true, total:0, loaded:0, failed:0, items:[], preloader:normalizePreloader(project && project.preloader), durationMs:Date.now() - started };
      }
      const results = new Array(total);
      let done = 0, loaded = 0, failed = 0;
      await Promise.all(items.map(function (item, idx) {
        return loadPreloadItem(item).then(function (r) {
          done++;
          if (r.loaded) loaded++; else failed++;
          results[idx] = { kind:item.kind, name:item.name, loaded:!!r.loaded, error:r.error || null };
          emit(done / total, loaded, done, { phase:'loading', index:idx, item:item, loaded:loaded, failed:failed });
        });
      }));
      if (minMs) {
        const left = minMs - (Date.now() - started);
        if (left > 0) await new Promise(function (r) { setTimeout(r, left); });
      }
      emit(1, total, total, { phase:'done', loaded:loaded, failed:failed });
      return { success:failed === 0, ok:failed === 0, total:total, loaded:loaded, failed:failed, items:results, preloader:normalizePreloader(project && project.preloader), durationMs:Date.now() - started };
    });
  }

  const Components = {
    TYPES: COMPONENT_TYPES.slice(),
    createButton: function (id, label, onClickAction, opts) {
      opts = isPlainObject(opts) ? opts : {};
      let action = null;
      if (onClickAction != null) { const v = validateAction(onClickAction); if (v.ok) action = v.action; }
      const v = validateComponent(Object.assign({}, opts, { type:'button', id:id || ('btn_' + randomSuffix()), label:label == null ? 'Button' : label, action:action }));
      return v.ok ? v.component : { id:id || ('btn_' + randomSuffix()), type:'button', label:String(label || 'Button'), x:0, y:0, w:120, h:36, visible:true, action:null };
    },
    createSlider: function (id, min, max, value, opts) {
      opts = isPlainObject(opts) ? opts : {};
      const v = validateComponent(Object.assign({}, opts, { type:'slider', id:id || ('sld_' + randomSuffix()), min:min != null ? min : 0, max:max != null ? max : 100, value:value != null ? value : 50 }));
      return v.ok ? v.component : { id:id || ('sld_' + randomSuffix()), type:'slider', min:0, max:100, step:1, value:50, x:0, y:0, w:160, h:24, visible:true, label:'', variable:'', action:null };
    },
    createDraggable: function (id, x, y, opts) {
      opts = isPlainObject(opts) ? opts : {};
      const v = validateComponent(Object.assign({}, opts, { type:'draggable', id:id || ('drag_' + randomSuffix()), x:x || 0, y:y || 0 }));
      return v.ok ? v.component : { id:id || ('drag_' + randomSuffix()), type:'draggable', label:'Drag', x:x || 0, y:y || 0, w:80, h:80, visible:true, action:null };
    },
    validateComponent: validateComponent,
    sanitizeComponents: sanitizeComponents,
    getComponent: function (runtime, id) { const c = findComponent(runtime, id); return c ? safeClone(c) : null; },
    getComponentState: function (runtime, id) { const st = componentState(runtime, id); return st ? safeClone(st) : null; },
    clickButton: clickButton,
    setSliderValue: setSliderValue,
    moveDraggable: moveDraggable,
    releaseDraggable: releaseDraggable,
    interactComponent: interactComponent
  };

  const RUNTIME_API_DOC = [
    { name:'play', signature:'play()', description:'Start playback (sets runtime playing and calls timeline.play).' },
    { name:'pause', signature:'pause()', description:'Pause playback without resetting the current frame.' },
    { name:'stop', signature:'stop()', description:'Stop playback; the current frame is kept.' },
    { name:'goto', signature:'goto(frameOrLabel)', description:'Jump to a frame number or frame label; returns the resolved frame or null.' },
    { name:'nextFrame', signature:'nextFrame()', description:'Advance one frame through the timeline controller.' },
    { name:'prevFrame', signature:'prevFrame()', description:'Go back one frame through the timeline controller.' },
    { name:'getFrame', signature:'getFrame()', description:'Current runtime/timeline frame index (0-based).' },
    { name:'setVar', signature:'setVar(name, value)', description:'Set a JSON-safe runtime variable; names must be valid identifiers.' },
    { name:'getVar', signature:'getVar(name)', description:'Read a runtime variable (or undefined).' },
    { name:'getVars', signature:'getVars()', description:'Clone all runtime variables.' },
    { name:'setSymbolState', signature:'setSymbolState(symbolId, state, frame?)', description:'Set a symbol state (idle/play/hover/down or custom label).' },
    { name:'getSymbolState', signature:'getSymbolState(symbolId, fallback?)', description:'Read the current symbol state.' },
    { name:'trigger', signature:'trigger(action)', description:'Execute one whitelisted declarative action and return its result.' },
    { name:'getComponents', signature:'getComponents()', description:'Clone the current scene component definitions.' },
    { name:'getComponentState', signature:'getComponentState(id)', description:'Read live button/slider/draggable state.' },
    { name:'clickComponent', signature:'clickComponent(id)', description:'Click a button component (runs its whitelisted action, if any).' },
    { name:'setSlider', signature:'setSlider(id, value)', description:'Set a slider value (snaps/clamps, updates its bound variable and action).' },
    { name:'dragComponent', signature:'dragComponent(id, x, y)', description:'Move a draggable component within its optional bounds.' },
    { name:'releaseComponent', signature:'releaseComponent(id)', description:'Release a dragged component and run its whitelisted action, if any.' },
    { name:'interact', signature:'interact(id, event, payload?)', description:'Generic component interaction: click/press, input/change, drag/move, release/drop.' },
    { name:'triggerInput', signature:'triggerInput(kind, event, targetOrKey)', description:'Dispatch a mapped pointer/click or key trigger (or pass one spec object) to the current scene whitelisted actions.' },
    { name:'getInputLog', signature:'getInputLog()', description:'Clone the recent handled input event log.' },
    { name:'getInputTriggers', signature:'getInputTriggers()', description:'Clone the current scene pointer/click/key trigger definitions.' },
    { name:'getState', signature:'getState()', description:'Snapshot of frame, playing state, variables, symbol states, components, input triggers/log and logs.' },
    { name:'getPreloader', signature:'getPreloader()', description:'Normalized project preloader settings.' },
    { name:'on', signature:'on(event, handler)', description:'Subscribe to API events (play/stop/frame/var/action/component/input); returns an unsubscribe function.' },
    { name:'off', signature:'off(event, handler)', description:'Remove an API event handler.' },
    { name:'help', signature:'help()', description:'Return this API reference (also available as AvaRuntimePlayer.RUNTIME_API_DOC).' }
  ];

  function createRuntimeAPI(runtimeState, timelineController, options) {
    const state = runtimeState || {};
    const ctrl = timelineController || {};
    const opts = isPlainObject(options) ? options : {};
    const listeners = Object.create(null);
    const context = { runtime:state, timeline:ctrl };
    if (!state.variables) state.variables = Object.create(null);
    function emit(eventName, payload) {
      const list = listeners[String(eventName)] || [];
      list.slice().forEach(function (fn) { try { fn(payload); } catch (_) { } });
    }
    function cloneLocalState() {
      return {
        version: VERSION,
        sceneIdx: state.sceneIdx || 0,
        currentFrame: state.currentFrame || 0,
        isPlaying: !!state.isPlaying,
        variables: safeClone(state.variables || {}) || {},
        symbolStates: safeClone(state.symbolStates || {}) || {},
        components: safeClone(state.components || []) || [],
        componentStates: safeClone(state.componentStates || {}) || {},
        labels: safeClone(state.labels || {}) || {},
        inputs: getSceneInputTriggers(state),
        inputLog: safeClone(state.inputLog || []) || []
      };
    }
    const api = {
      version: VERSION,
      play: function () {
        if (typeof ctrl.play === 'function') ctrl.play();
        state.isPlaying = true;
        emit('play', { frame:api.getFrame() });
        return true;
      },
      pause: function () {
        if (typeof ctrl.pause === 'function') ctrl.pause();
        else if (typeof ctrl.stop === 'function') ctrl.stop();
        state.isPlaying = false;
        emit('pause', { frame:api.getFrame() });
        return false;
      },
      stop: function () {
        if (typeof ctrl.pause === 'function') ctrl.pause();
        else if (typeof ctrl.stop === 'function') ctrl.stop();
        state.isPlaying = false;
        emit('stop', { frame:api.getFrame() });
        return false;
      },
      goto: function (frameOrLabel) {
        let resolved = null;
        if (typeof frameOrLabel === 'number' && Number.isFinite(frameOrLabel)) {
          resolved = Math.max(0, Math.trunc(frameOrLabel));
          if (typeof ctrl.seek === 'function') ctrl.seek(resolved); else state.currentFrame = resolved;
        } else if (typeof frameOrLabel === 'string' && frameOrLabel.trim()) {
          const s = frameOrLabel.trim();
          if (/^\d+$/.test(s)) resolved = api.goto(+s);
          else {
            if (typeof ctrl.seekLabel === 'function') resolved = ctrl.seekLabel(s);
            else if (state.labels && Object.prototype.hasOwnProperty.call(state.labels, s)) { resolved = Number(state.labels[s]); state.currentFrame = resolved; }
            if (resolved == null) return null;
          }
          emit('frame', { frame:resolved });
          return resolved;
        }
        emit('frame', { frame:resolved });
        return resolved;
      },
      nextFrame: function () {
        if (typeof ctrl.next === 'function') { const r = ctrl.next(); emit('frame', { frame:r }); return r; }
        const n = (state.currentFrame || 0) + 1; state.currentFrame = n; emit('frame', { frame:n }); return n;
      },
      prevFrame: function () {
        if (typeof ctrl.prev === 'function') { const r = ctrl.prev(); emit('frame', { frame:r }); return r; }
        const n = Math.max(0, (state.currentFrame || 0) - 1); state.currentFrame = n; emit('frame', { frame:n }); return n;
      },
      getFrame: function () {
        return typeof ctrl.current === 'function' ? ctrl.current() : (state.currentFrame || 0);
      },
      setVar: function (name, val) {
        if (typeof name !== 'string' || !VAR_NAME_RE.test(name.trim())) return false;
        const nm = name.trim().slice(0, 60);
        if (typeof val === 'function' || typeof val === 'undefined') return false;
        const cloned = safeClone(val);
        if (cloned === undefined) return false;
        state.variables[nm] = cloned;
        emit('var', { name:nm, value:cloned });
        return true;
      },
      getVar: function (name) {
        return name && state.variables ? state.variables[name] : undefined;
      },
      getVars: function () { return safeClone(state.variables || {}) || {}; },
      setSymbolState: function (symId, stateName, frame) {
        const ok = setSymbolState(state, symId, stateName, frame);
        if (ok) emit('symbol', { id:symId, state:stateName });
        return ok;
      },
      getSymbolState: function (symId, fallback) {
        return getSymbolState(state, symId, fallback);
      },
      trigger: function (action) {
        const res = executeAction(action, context);
        emit('action', res);
        return res;
      },
      getComponents: function () { return safeClone(state.components || []) || []; },
      getComponentState: function (id) {
        const st = componentState(state, id);
        return st ? safeClone(st) : null;
      },
      clickComponent: function (id) {
        const r = clickButton(state, id, context);
        if (r.handled) emit('action', r.result);
        emit('component', { event:'click', id:id, result:r });
        return r;
      },
      setSlider: function (id, value) {
        const r = setSliderValue(state, id, value, context);
        if (r.result) emit('action', r.result);
        emit('component', { event:'slider', id:id, value:r.value, result:r });
        return r.value;
      },
      dragComponent: function (id, x, y) {
        const r = moveDraggable(state, id, x, y);
        emit('component', { event:'drag', id:id, x:r.x, y:r.y, result:r });
        return r;
      },
      releaseComponent: function (id) {
        const r = releaseDraggable(state, id, context);
        if (r.handled) emit('action', r.result);
        emit('component', { event:'release', id:id, result:r });
        return r;
      },
      interact: function (id, eventName, payload) {
        const r = interactComponent(state, id, eventName, payload, context);
        if (r && r.result) emit('action', r.result);
        emit('component', { event:String(eventName || 'click'), id:id, result:r });
        return r;
      },
      triggerInput: function (kind, eventName, targetOrKey) {
        let spec;
        if (isPlainObject(kind)) spec = kind;
        else if (kind === 'key') spec = { kind:'key', key:targetOrKey != null ? targetOrKey : eventName, event:eventName };
        else spec = { kind:'pointer', event:eventName, target:targetOrKey };
        const r = handleRuntimeInput(state, spec, context);
        const ev = (r && r.event) || {};
        const payload = {
          kind:ev.kind || spec.kind || 'pointer', event:ev.event || spec.event || null,
          target:ev.target != null ? ev.target : (spec.target != null ? spec.target : 'stage'),
          key:ev.key != null ? ev.key : undefined,
          handled:!!(r && r.handled), success:!!(r && r.result && r.result.success),
          result:(r && r.result) || null
        };
        if (payload.result) emit('action', payload.result);
        emit('input', payload);
        return r;
      },
      getInputLog: function () { return safeClone(state.inputLog || []) || []; },
      getInputTriggers: function () { return getSceneInputTriggers(state); },
      getState: function () {
        if (typeof ctrl.snapshot === 'function') { try { return ctrl.snapshot(); } catch (_) { } }
        return cloneLocalState();
      },
      getPreloader: function () { return normalizePreloader(state.preloader || opts.preloader); },
      on: function (eventName, handler) {
        if (typeof handler !== 'function') return function () { };
        const ev = String(eventName || '');
        if (!listeners[ev]) listeners[ev] = [];
        listeners[ev].push(handler);
        return function () { api.off(ev, handler); };
      },
      off: function (eventName, handler) {
        const ev = String(eventName || '');
        const list = listeners[ev];
        if (!list) return;
        const idx = list.indexOf(handler);
        if (idx >= 0) list.splice(idx, 1);
      },
      help: function () { return RUNTIME_API_DOC.map(function (d) { return Object.assign({}, d); }); }
    };
    api.snapshot = api.getState;
    return api;
  }

  /* Queue 47 pass 2: Whitelisted input event triggers (pointer/click/key).
     Trigger definitions are declarative JSON: { id, kind:'pointer'|'key', event, target, key, action }.
     Actions are validated through validateAction (no scripts/eval); legacy event-map objects stay supported. */
  const INPUT_KINDS = ['pointer', 'key'];
  const POINTER_EVENT_TYPES = ['click', 'dblclick', 'pointerdown', 'pointerup', 'pointermove', 'pointerenter', 'pointerleave', 'contextmenu'];
  const KEY_EVENT_TYPES = ['keydown', 'keyup'];
  const INPUT_UNSAFE_FIELDS = UNSAFE_FIELDS.concat(['onclick', 'onkeydown', 'onkeyup', 'onpointerdown', 'onpointerup', 'onpointermove', 'onload', 'onerror', 'callback', 'listener']);
  const KEY_ALIASES = {
    ' ': 'space', spacebar: 'space', esc: 'escape', 'return': 'enter', del: 'delete', ins: 'insert',
    left: 'arrowleft', right: 'arrowright', up: 'arrowup', down: 'arrowdown',
    ctrl: 'control', cmd: 'meta', command: 'meta', win: 'meta', option: 'alt'
  };
  const MODIFIER_ORDER = ['control', 'alt', 'shift', 'meta'];
  function makeTriggerId(rawId) {
    let s = String(rawId == null ? '' : rawId).trim().replace(/[^A-Za-z0-9_.-]+/g, '_').replace(/^_+|_+$/g, '');
    if (!s) s = 'inp_' + randomSuffix();
    if (!/^[A-Za-z_]/.test(s)) s = 'inp_' + s;
    return s.slice(0, 48);
  }
  function normalizeKeyToken(raw) {
    let t = String(raw == null ? '' : raw).trim();
    if (!t) return '';
    const low = t.toLowerCase();
    if (KEY_ALIASES[low]) return KEY_ALIASES[low];
    if (t === ' ') return 'space';
    if (t.length === 1) return low;
    if (/^(arrowleft|arrowright|arrowup|arrowdown|enter|escape|tab|backspace|delete|insert|home|end|pageup|pagedown|space|shift|control|alt|meta|capslock|contextmenu)$/.test(low)) return low;
    if (/^f([1-9]|1[0-2])$/.test(low)) return low;
    if (/^[a-z][a-z0-9_-]{0,19}$/.test(low)) return low;
    return '';
  }
  function normalizeKeyName(raw) {
    const rawS = String(raw == null ? '' : raw);
    if (rawS === ' ') return 'space';
    const s = rawS.trim();
    if (!s) return '';
    if (s === '+') return '+';
    if (s === ' ' || /^space(bar)?$/i.test(s)) return 'space';
    const parts = s.split(/\s*\+\s*/).filter(function (x) { return x !== ''; });
    if (!parts.length) return '';
    const mods = [];
    let base = '';
    for (let i = 0; i < parts.length; i++) {
      const tok = normalizeKeyToken(parts[i]);
      if (!tok) return '';
      if (MODIFIER_ORDER.indexOf(tok) >= 0) {
        if (mods.indexOf(tok) < 0) mods.push(tok);
      } else if (base) {
        return '';
      } else base = tok;
    }
    if (!base) {
      if (mods.length === 1 && parts.length === 1) return mods[0];
      return '';
    }
    mods.sort(function (a, b) { return MODIFIER_ORDER.indexOf(a) - MODIFIER_ORDER.indexOf(b); });
    return mods.concat(base).join('+');
  }
  function keyComboFromSpec(key, mods) {
    const base = normalizeKeyName(key);
    if (!base) return '';
    if (base.indexOf('+') >= 0) return base;
    const list = [];
    const m = mods || {};
    if (m.ctrlKey || m.control) list.push('control');
    if (m.altKey || m.alt) list.push('alt');
    if (m.shiftKey || m.shift) list.push('shift');
    if (m.metaKey || m.meta) list.push('meta');
    if (!list.length) return base;
    return normalizeKeyName(list.concat(base).join('+'));
  }
  function validateInputTrigger(raw) {
    if (!isPlainObject(raw)) return { ok:false, error:'Input trigger must be a JSON object' };
    const keys = Object.keys(raw);
    for (let i = 0; i < keys.length; i++) {
      if (INPUT_UNSAFE_FIELDS.indexOf(String(keys[i]).toLowerCase()) >= 0) {
        return { ok:false, error:'Unsafe input trigger field is not allowed: ' + keys[i] };
      }
    }
    let kindRaw = raw.kind != null ? raw.kind : raw.triggerKind;
    if (kindRaw == null && raw.type != null) {
      const tt = String(raw.type).trim().toLowerCase();
      if (tt === 'pointer' || tt === 'key') kindRaw = tt;
    }
    let eventRaw = raw.event;
    if (eventRaw == null && raw.type != null) {
      const tt = String(raw.type).trim().toLowerCase();
      if (tt !== 'pointer' && tt !== 'key' && tt !== 'input') eventRaw = tt;
    }
    let kind = String(kindRaw == null ? '' : kindRaw).trim().toLowerCase();
    let ev = String(eventRaw == null ? '' : eventRaw).trim().toLowerCase();
    if (!kind) {
      if (raw.key != null || KEY_EVENT_TYPES.indexOf(ev) >= 0) kind = 'key';
      else kind = 'pointer';
    }
    if (looksUnsafeType(kind)) return { ok:false, error:'Unsafe input trigger kind: ' + kind };
    if (INPUT_KINDS.indexOf(kind) < 0) return { ok:false, error:'Unknown input trigger kind: ' + kind + ' (expected pointer/key)' };
    if (!ev) ev = kind === 'key' ? 'keydown' : 'click';
    const allowed = kind === 'key' ? KEY_EVENT_TYPES : POINTER_EVENT_TYPES;
    if (allowed.indexOf(ev) < 0) {
      return { ok:false, error:'Unknown ' + kind + ' event: ' + ev + ' (expected ' + allowed.join('/') + ')' };
    }
    const out = { id: makeTriggerId(raw.id), kind:kind, event:ev, enabled:raw.enabled !== false, target:'stage' };
    if (kind === 'pointer') {
      const target = String(raw.target == null ? 'stage' : raw.target).trim().slice(0, 64);
      out.target = target || 'stage';
    } else {
      const key = normalizeKeyName(raw.key != null ? raw.key : raw.combo);
      if (!key) return { ok:false, error:'Key trigger requires a valid key or combo (e.g. space, enter, ctrl+k)' };
      out.key = key;
      const target = String(raw.target == null ? 'stage' : raw.target).trim().slice(0, 64);
      out.target = target || 'stage';
    }
    const av = validateAction(raw.action);
    if (!av.ok) return { ok:false, error:'Invalid trigger action: ' + av.error };
    out.action = av.action;
    return { ok:true, trigger:out };
  }
  function sanitizeInputTriggers(list) {
    const out = [], seen = Object.create(null);
    if (!Array.isArray(list)) return out;
    list.forEach(function (raw) {
      const v = validateInputTrigger(raw);
      if (!v.ok || seen[v.trigger.id]) return;
      seen[v.trigger.id] = true;
      out.push(v.trigger);
      if (out.length >= 200) return;
    });
    return out.slice(0, 200);
  }
  function compileInputTriggers(list) {
    const triggers = sanitizeInputTriggers(list);
    const pointer = Object.create(null);
    const key = Object.create(null);
    const keydown = Object.create(null);
    const keyup = Object.create(null);
    triggers.forEach(function (t) {
      if (!t.enabled) return;
      if (t.kind === 'pointer') {
        const ev = t.event;
        if (t.target && t.target !== 'stage' && t.target !== '*') pointer[t.target + ':' + ev] = t.action;
        else pointer['*:' + ev] = t.action;
      } else if (t.kind === 'key') {
        key[t.key] = t.action;
        if (t.event === 'keyup') keyup[t.key] = t.action;
        else keydown[t.key] = t.action;
      }
    });
    return { triggers:triggers, pointer:pointer, key:key, keydown:keydown, keyup:keyup, pointerMap:pointer, keyMap:key };
  }
  function logInputEvent(context, entry) {
    const runtime = context && context.runtime;
    if (!runtime) return;
    if (!Array.isArray(runtime.inputLog)) runtime.inputLog = [];
    const ev = Object.assign({ ts:Date.now() }, entry);
    runtime.inputLog.push(ev);
    if (runtime.inputLog.length > 100) runtime.inputLog.shift();
  }
  function pointerMapOf(source) {
    if (Array.isArray(source)) return compileInputTriggers(source).pointer;
    if (isPlainObject(source)) {
      if (isPlainObject(source.pointer)) return source.pointer;
      if (isPlainObject(source.pointerMap)) return source.pointerMap;
    }
    return isPlainObject(source) ? source : null;
  }
  function keyMapOf(source, eventType) {
    if (Array.isArray(source)) {
      const c = compileInputTriggers(source);
      return eventType === 'keyup' ? c.keyup : (eventType === 'keydown' ? c.keydown : c.key);
    }
    if (isPlainObject(source)) {
      if (isPlainObject(source.keydown) || isPlainObject(source.keyup) || isPlainObject(source.pointer)) {
        if (eventType === 'keyup' && isPlainObject(source.keyup)) return source.keyup;
        if (eventType === 'keydown' && isPlainObject(source.keydown)) return source.keydown;
        if (isPlainObject(source.key)) return source.key;
        if (isPlainObject(source.keyMap)) return source.keyMap;
        if (isPlainObject(source.keydown)) return source.keydown;
        if (isPlainObject(source.keyup)) return source.keyup;
        return null;
      }
      if (isPlainObject(source.key)) return source.key;
      if (isPlainObject(source.keyMap)) return source.keyMap;
    }
    return isPlainObject(source) ? source : null;
  }
  function lookupAction(map, keys) {
    if (!map) return null;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k != null && Object.prototype.hasOwnProperty.call(map, k)) return map[k];
    }
    return null;
  }
  function lookupNormalizedKey(map, combo) {
    if (!map) return null;
    if (Object.prototype.hasOwnProperty.call(map, combo)) return map[combo];
    const names = Object.keys(map);
    for (let i = 0; i < names.length; i++) {
      if (normalizeKeyName(names[i]) === combo) return map[names[i]];
    }
    return null;
  }
  function handlePointerEvent(eventMap, eventType, targetId, context) {
    const map = pointerMapOf(eventMap);
    const ev = String(eventType == null ? 'click' : eventType).trim().toLowerCase();
    const target = String(targetId == null ? 'stage' : targetId).trim() || 'stage';
    const action = lookupAction(map, [target + ':' + ev, target, ev, '*:' + ev, '*']);
    const eventInfo = { kind:'pointer', event:ev, target:target };
    if (!action) return { handled:false, event:eventInfo };
    const res = executeAction(action, context);
    logInputEvent(context, { kind:'pointer', event:ev, target:target, actionType:action && action.type, handled:true, success:!!res.success, error:res.error || null });
    return { handled:true, result:res, event:eventInfo, trigger:action };
  }
  function handleKeyEvent(keyMap, keyName, context, eventType) {
    const ev = String(eventType || (isPlainObject(keyName) && keyName.event) || 'keydown').trim().toLowerCase();
    const map = keyMapOf(keyMap, ev);
    let combo = '';
    if (isPlainObject(keyName)) combo = keyComboFromSpec(keyName.key != null ? keyName.key : keyName.keyName, keyName);
    else combo = normalizeKeyName(keyName);
    if (!combo) return { handled:false, event:{ kind:'key', key:'', event:ev } };
    let action = lookupNormalizedKey(map, combo);
    if (!action && combo.indexOf('+') >= 0) {
      const base = combo.split('+').pop();
      action = lookupNormalizedKey(map, base);
    }
    const eventInfo = { kind:'key', key:combo, event:ev };
    if (!action) return { handled:false, event:eventInfo };
    const res = executeAction(action, context);
    logInputEvent(context, { kind:'key', event:ev, key:combo, actionType:action && action.type, handled:true, success:!!res.success, error:res.error || null });
    return { handled:true, result:res, event:eventInfo, trigger:action };
  }
  function handleInputEvent(source, spec, context) {
    spec = isPlainObject(spec) ? spec : {};
    const kind = String(spec.kind || (spec.key != null ? 'key' : 'pointer')).trim().toLowerCase();
    if (kind === 'key') {
      const keySpec = { key:spec.key != null ? spec.key : spec.combo, ctrlKey:!!spec.ctrlKey, altKey:!!spec.altKey, shiftKey:!!spec.shiftKey, metaKey:!!spec.metaKey };
      return handleKeyEvent(source, keySpec, context, spec.event || 'keydown');
    }
    return handlePointerEvent(source, spec.event || 'click', spec.target || 'stage', context);
  }
  function getSceneInputTriggers(runtime, sceneIdx) {
    if (!runtime) return [];
    const idx = sceneIdx == null ? (runtime.sceneIdx || 0) : Math.max(0, Math.round(+sceneIdx || 0));
    if (Array.isArray(runtime.inputsByScene) && Array.isArray(runtime.inputsByScene[idx])) {
      return safeClone(runtime.inputsByScene[idx]) || [];
    }
    return safeClone(runtime.inputs || []) || [];
  }
  function handleRuntimeInput(runtime, spec, context) {
    if (!runtime) return { handled:false };
    const idx = runtime.sceneIdx || 0;
    const list = (Array.isArray(runtime.inputsByScene) && Array.isArray(runtime.inputsByScene[idx]))
      ? runtime.inputsByScene[idx]
      : (Array.isArray(runtime.inputs) ? runtime.inputs : []);
    const compiled = compileInputTriggers(list);
    const ctx = context || { runtime:runtime, timeline:runtime.timeline || null };
    if (!ctx.runtime) ctx.runtime = runtime;
    return handleInputEvent(compiled, spec, ctx);
  }

  const AvaRuntimePlayer = {
    version: VERSION,
    ACTION_TYPES: ACTION_TYPES.slice(),
    SYMBOL_STATES: SYMBOL_STATES.slice(),
    createRuntimeState: createRuntimeState,
    createPlayer: createPlayer,
    validateAction: validateAction,
    validateActions: validateActions,
    sanitizeAction: sanitizeAction,
    sanitizeActions: sanitizeActions,
    normalizeSymbolState: normalizeSymbolState,
    collectLabels: collectLabels,
    collectSymbols: collectSymbols,
    executeAction: executeAction,
    executeActionsList: executeActionsList,
    getSymbolState: getSymbolState,
    setSymbolState: setSymbolState,
    advanceSymbols: advanceSymbols,
    getFrameActions: getFrameActions,
    addActionToFrame: addActionToFrame,
    tryAddActionToFrame: tryAddActionToFrame,
    removeActionFromFrame: removeActionFromFrame,
    setFrameActions: setFrameActions,
    COMPONENT_TYPES: COMPONENT_TYPES.slice(),
    PRELOADER_STYLES: PRELOADER_STYLES.slice(),
    DEFAULT_PRELOADER: Object.assign({}, DEFAULT_PRELOADER),
    validateComponent: validateComponent,
    sanitizeComponents: sanitizeComponents,
    normalizePreloader: normalizePreloader,
    preloadProjectAssets: preloadProjectAssets,
    Components: Components,
    createRuntimeAPI: createRuntimeAPI,
    RUNTIME_API_DOC: RUNTIME_API_DOC.map(function (d) { return Object.assign({}, d); }),
    interactComponent: interactComponent,
    INPUT_KINDS: INPUT_KINDS.slice(),
    POINTER_EVENT_TYPES: POINTER_EVENT_TYPES.slice(),
    KEY_EVENT_TYPES: KEY_EVENT_TYPES.slice(),
    normalizeKeyName: normalizeKeyName,
    keyComboFromSpec: keyComboFromSpec,
    validateInputTrigger: validateInputTrigger,
    sanitizeInputTriggers: sanitizeInputTriggers,
    compileInputTriggers: compileInputTriggers,
    handlePointerEvent: handlePointerEvent,
    handleKeyEvent: handleKeyEvent,
    handleInputEvent: handleInputEvent,
    handleRuntimeInput: handleRuntimeInput,
    getSceneInputTriggers: getSceneInputTriggers
  };

  root.AvaRuntimePlayer = AvaRuntimePlayer;
})(typeof window !== 'undefined' ? window : global);