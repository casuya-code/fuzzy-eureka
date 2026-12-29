/* Plugin/extension hooks + command registry (Queue item 55):
   - Safe command registry with parameter schemas, aliases, stats and events (no eval/new Function).
   - Declarative macro format (command/wait/repeat steps, JSON-safe args, bounded steps/waits) + runner.
   - Plugin manifests (declarative JSON macro commands, macros, reusable component presets) with
     register/unregister/export/import + optional persistence (localStorage in browser).
   - Built-in studio commands (DOM/global driven) and built-in reusable component presets.
   Pure helpers (Node + browser) exposed on window.AvaPlugins / window.AvaCommandRegistry. */
(function (root) {
  'use strict';
  var VERSION = 1;
  var MACRO_FORMAT = 'flipbook-macro';
  var PLUGIN_FORMAT = 'flipbook-plugin';
  var STATE_FORMAT = 'flipbook-plugins';
  var ID_RE = /^[A-Za-z][A-Za-z0-9_.:-]{1,79}$/;
  var PLUGIN_ID_RE = /^[A-Za-z][A-Za-z0-9_.-]{1,63}$/;
  var MACRO_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.:-]{0,79}$/;
  var PARAM_NAME_RE = /^[A-Za-z_$][A-Za-z0-9_$.-]{0,59}$/;
  var MAX_STEPS = 200;
  var MAX_STEP_DEPTH = 2;
  var MAX_REPEAT = 50;
  var MAX_WAIT_MS = 10000;
  var MAX_TOTAL_WAIT_MS = 30000;
  var MAX_JSON_DEPTH = 12;
  var MAX_ARRAY_LENGTH = 500;
  var MAX_STRING_LENGTH = 4000;
  var UNSAFE_KEYS = ['__proto__', 'constructor', 'prototype', 'eval', 'code', 'script', 'javascript', 'newfunction', 'function'];
  var RESERVED_STEP_ACTIONS = { command: 1, cmd: 1, wait: 1, delay: 1, repeat: 1 };
  var PARAM_TYPES = { number: 1, string: 1, boolean: 1, json: 1, enum: 1 };
  var COMPONENT_UNSAFE_FIELDS = ['onclick', 'onpress', 'onload', 'onerror', 'oninput', 'onchange', 'callback', 'listener'];
  var BUILTIN_PRESET_DEFS = [
    { id: 'button.play', title: 'Play button', description: 'Button component that starts timeline playback.', component: { id: 'btn_play', type: 'button', label: 'Play', x: 16, y: 16, w: 110, h: 36, action: { type: 'play' } } },
    { id: 'button.stop', title: 'Stop button', description: 'Button component that stops playback.', component: { id: 'btn_stop', type: 'button', label: 'Stop', x: 136, y: 16, w: 110, h: 36, action: { type: 'stop' } } },
    { id: 'button.next', title: 'Next frame button', description: 'Button component that advances one frame.', component: { id: 'btn_next', type: 'button', label: 'Next', x: 16, y: 60, w: 110, h: 36, action: { type: 'nextframe' } } },
    { id: 'slider.value', title: 'Value slider', description: 'Slider bound to runtime variable sliderValue.', component: { id: 'sld_value', type: 'slider', label: 'Value', x: 16, y: 108, w: 160, h: 24, min: 0, max: 100, step: 1, value: 50, variable: 'sliderValue', action: null } },
    { id: 'draggable.target', title: 'Draggable target', description: 'Draggable component bounded to a stage box.', component: { id: 'drag_target', type: 'draggable', label: 'Drag', x: 100, y: 100, w: 80, h: 80, bounds: { minX: 0, maxX: 400, minY: 0, maxY: 300 }, action: null } }
  ];

  function isPlainObject(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
    var p = Object.getPrototypeOf(v);
    return p === Object.prototype || p === null;
  }
  function numOr(v, d) { var n = +v; return Number.isFinite(n) ? n : d; }
  function errMsg(e) { return String((e && e.message) || e || 'Unknown error'); }
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function findUnsafeKey(v, depth, limit) {
    if (depth == null) depth = 0;
    if (limit == null) limit = MAX_JSON_DEPTH;
    if (v == null || typeof v !== 'object') return null;
    if (depth > limit) return '(too deep)';
    if (Array.isArray(v)) {
      for (var i = 0; i < v.length; i++) {
        var ar = findUnsafeKey(v[i], depth + 1, limit);
        if (ar) return ar;
      }
      return null;
    }
    var keys = Object.keys(v);
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      if (UNSAFE_KEYS.indexOf(String(key).toLowerCase()) >= 0) return key;
      var r = findUnsafeKey(v[key], depth + 1, limit);
      if (r) return r;
    }
    return null;
  }

  function containsFunction(v, depth) {
    if (depth == null) depth = 0;
    if (depth > MAX_JSON_DEPTH) return false;
    if (typeof v === 'function') return true;
    if (v == null || typeof v !== 'object') return false;
    if (Array.isArray(v)) {
      for (var i = 0; i < v.length; i++) if (containsFunction(v[i], depth + 1)) return true;
      return false;
    }
    var keys = Object.keys(v);
    for (var k = 0; k < keys.length; k++) if (containsFunction(v[keys[k]], depth + 1)) return true;
    return false;
  }

  function cloneJson(v, depth) {
    if (depth == null) depth = 0;
    if (depth > MAX_JSON_DEPTH) throw new Error('JSON value is too deep');
    if (v === null) return null;
    var t = typeof v;
    if (t === 'string') return v.length > MAX_STRING_LENGTH ? v.slice(0, MAX_STRING_LENGTH) : v;
    if (t === 'number') {
      if (!Number.isFinite(v)) throw new Error('JSON number must be finite');
      return v;
    }
    if (t === 'boolean') return v;
    if (t === 'undefined') return undefined;
    if (t !== 'object') throw new Error('Value is not JSON-serializable (' + t + ')');
    if (Array.isArray(v)) {
      if (v.length > MAX_ARRAY_LENGTH) throw new Error('JSON array is too large (max ' + MAX_ARRAY_LENGTH + ')');
      var arr = [];
      for (var i = 0; i < v.length; i++) arr.push(cloneJson(v[i], depth + 1));
      return arr;
    }
    if (!isPlainObject(v)) throw new Error('Value is not a plain JSON object');
    var out = {};
    var keys = Object.keys(v);
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      if (UNSAFE_KEYS.indexOf(String(key).toLowerCase()) >= 0) throw new Error('Unsafe field is not allowed: ' + key);
      var val = cloneJson(v[key], depth + 1);
      if (val !== undefined) out[key] = val;
    }
    return out;
  }
  function safeClone(v) { try { return cloneJson(v); } catch (_) { return undefined; } }

  /* ---------------- Macro step / macro format ---------------- */
  function normalizeParamDefs(rawParams) {
    if (rawParams == null) return { ok: true, params: [] };
    if (!Array.isArray(rawParams)) return { ok: false, error: 'params must be an array' };
    if (rawParams.length > 30) return { ok: false, error: 'Too many params (max 30)' };
    var out = [];
    var seen = Object.create(null);
    for (var i = 0; i < rawParams.length; i++) {
      var p = rawParams[i];
      if (!isPlainObject(p)) return { ok: false, error: 'param #' + i + ' must be an object' };
      var name = String(p.name == null ? '' : p.name).trim();
      if (!PARAM_NAME_RE.test(name)) return { ok: false, error: 'Invalid param name: ' + name };
      if (seen[name]) return { ok: false, error: 'Duplicate param name: ' + name };
      seen[name] = true;
      var type = String(p.type == null ? 'string' : p.type).trim().toLowerCase();
      if (!PARAM_TYPES[type]) return { ok: false, error: 'Invalid param type for ' + name + ': ' + type };
      var def = { name: name, type: type, required: !!p.required };
      if (p.description != null) def.description = String(p.description).slice(0, 200);
      if (p.min != null) { var mn = +p.min; if (Number.isFinite(mn)) def.min = mn; }
      if (p.max != null) { var mx = +p.max; if (Number.isFinite(mx)) def.max = mx; }
      if (type === 'enum') {
        if (!Array.isArray(p.values) || !p.values.length) return { ok: false, error: 'enum param ' + name + ' requires values[]' };
        var vals = [];
        for (var vi = 0; vi < p.values.length && vi < 50; vi++) {
          var sv = safeClone(p.values[vi]);
          if (sv === undefined) return { ok: false, error: 'enum values for ' + name + ' must be JSON data' };
          vals.push(sv);
        }
        def.values = vals;
      }
      if (p.default !== undefined) {
        var dv = safeClone(p.default);
        if (dv === undefined) return { ok: false, error: 'default for ' + name + ' must be JSON data' };
        def.default = dv;
      }
      out.push(def);
    }
    return { ok: true, params: out };
  }

  function normalizeArgs(params, rawArgs) {
    var source = (rawArgs === undefined || rawArgs === null) ? {} : rawArgs;
    if (!isPlainObject(source)) return { ok: false, error: 'Arguments must be a JSON object' };
    var cloned;
    try { cloned = cloneJson(source); } catch (e) { return { ok: false, error: 'Invalid arguments: ' + errMsg(e) }; }
    var out = {};
    var keys = Object.keys(cloned);
    for (var k = 0; k < keys.length; k++) out[keys[k]] = cloned[keys[k]];
    for (var i = 0; i < params.length; i++) {
      var p = params[i];
      var val = out[p.name];
      if (val === undefined) {
        if (p.default !== undefined) val = safeClone(p.default);
        else if (p.required) return { ok: false, error: 'Missing required argument: ' + p.name };
        else continue;
      }
      if (p.type === 'number') {
        if (typeof val === 'string' && val.trim() !== '') val = +val;
        if (typeof val !== 'number' || !Number.isFinite(val)) return { ok: false, error: 'Argument ' + p.name + ' must be a number' };
        if (p.min !== undefined && val < p.min) return { ok: false, error: 'Argument ' + p.name + ' must be >= ' + p.min };
        if (p.max !== undefined && val > p.max) return { ok: false, error: 'Argument ' + p.name + ' must be <= ' + p.max };
      } else if (p.type === 'string') {
        if (typeof val !== 'string') return { ok: false, error: 'Argument ' + p.name + ' must be a string' };
        if (val.length > MAX_STRING_LENGTH) val = val.slice(0, MAX_STRING_LENGTH);
      } else if (p.type === 'boolean') {
        if (typeof val !== 'boolean') return { ok: false, error: 'Argument ' + p.name + ' must be a boolean' };
      } else if (p.type === 'enum') {
        var matched = false;
        for (var j = 0; j < p.values.length; j++) if (p.values[j] === val) { matched = true; break; }
        if (!matched) return { ok: false, error: 'Argument ' + p.name + ' is not an allowed value' };
      } else if (p.type === 'json') {
        if (val === undefined) return { ok: false, error: 'Argument ' + p.name + ' is required' };
      }
      out[p.name] = val;
    }
    return { ok: true, args: out };
  }

  function normalizeStep(raw, depth) {
    if (depth == null) depth = 0;
    if (!isPlainObject(raw)) return { ok: false, error: 'Macro step must be an object' };
    var unsafe = findUnsafeKey(raw, 0);
    if (unsafe) return { ok: false, error: 'Unsafe field is not allowed in macro step: ' + unsafe };
    var action = raw.action;
    if (action === 'command' || action === 'cmd' || raw.command != null) {
      var command = raw.command != null ? raw.command : raw.id;
      if (typeof command !== 'string' || !ID_RE.test(command.trim())) return { ok: false, error: 'Command step requires a valid command id' };
      var args = raw.args != null ? raw.args : (raw.payload != null ? raw.payload : {});
      if (!isPlainObject(args)) return { ok: false, error: 'Command step args must be an object' };
      var cloned;
      try { cloned = cloneJson(args); } catch (e) { return { ok: false, error: 'Command step args invalid: ' + errMsg(e) }; }
      return { ok: true, step: { action: 'command', command: command.trim(), args: cloned } };
    }
    if (action === 'wait' || action === 'delay') {
      var ms = numOr(raw.ms, NaN);
      if (!Number.isFinite(ms)) return { ok: false, error: 'wait step requires numeric ms' };
      if (ms < 0) ms = 0;
      if (ms > MAX_WAIT_MS) ms = MAX_WAIT_MS;
      return { ok: true, step: { action: 'wait', ms: Math.round(ms) } };
    }
    if (action === 'repeat') {
      if (depth >= MAX_STEP_DEPTH) return { ok: false, error: 'repeat nesting is too deep' };
      var count = numOr(raw.count, NaN);
      if (!Number.isFinite(count)) return { ok: false, error: 'repeat step requires numeric count' };
      count = Math.max(1, Math.min(MAX_REPEAT, Math.round(count)));
      if (!Array.isArray(raw.steps) || !raw.steps.length) return { ok: false, error: 'repeat step requires a non-empty steps array' };
      var inner = [];
      for (var i = 0; i < raw.steps.length; i++) {
        var r = normalizeStep(raw.steps[i], depth + 1);
        if (!r.ok) return r;
        inner.push(r.step);
      }
      return { ok: true, step: { action: 'repeat', count: count, steps: inner } };
    }
    // Legacy AvaMacroSuite recorded step: { action: '<commandId>', payload: {...} }
    if (typeof action === 'string' && action && !RESERVED_STEP_ACTIONS[action] && ID_RE.test(action.trim())) {
      var legacyArgs = raw.payload != null ? raw.payload : (raw.args != null ? raw.args : {});
      if (!isPlainObject(legacyArgs)) return { ok: false, error: 'Legacy macro step payload must be an object' };
      var lc;
      try { lc = cloneJson(legacyArgs); } catch (e) { return { ok: false, error: 'Legacy macro payload invalid: ' + errMsg(e) }; }
      return { ok: true, step: { action: 'command', command: action.trim(), args: lc } };
    }
    return { ok: false, error: 'Unsupported macro step action: ' + String(action) };
  }

  function countExpandedSteps(steps) {
    var total = 0;
    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      if (s.action === 'repeat') total += s.count * countExpandedSteps(s.steps);
      else total += 1;
    }
    return total;
  }

  function normalizeMacro(raw, opts) {
    opts = opts || {};
    if (Array.isArray(raw)) raw = { steps: raw };
    if (!isPlainObject(raw)) return { ok: false, error: 'Macro must be an object or steps array' };
    var unsafeTop = findUnsafeKey(raw, 0);
    if (unsafeTop) return { ok: false, error: 'Unsafe field is not allowed in macro: ' + unsafeTop };
    var stepsRaw = raw.steps != null ? raw.steps : raw.actions;
    if (!Array.isArray(stepsRaw) || !stepsRaw.length) return { ok: false, error: 'Macro requires a non-empty steps array' };
    if (stepsRaw.length > MAX_STEPS) return { ok: false, error: 'Macro has too many steps (max ' + MAX_STEPS + ')' };
    var steps = [];
    for (var i = 0; i < stepsRaw.length; i++) {
      var r = normalizeStep(stepsRaw[i], 0);
      if (!r.ok) return { ok: false, error: 'Step ' + (i + 1) + ': ' + r.error };
      steps.push(r.step);
    }
    if (countExpandedSteps(steps) > MAX_STEPS) return { ok: false, error: 'Expanded macro exceeds ' + MAX_STEPS + ' steps' };
    var name = raw.name != null ? String(raw.name).trim() : (opts.name != null ? String(opts.name).trim() : '');
    if (name.length > 80) name = name.slice(0, 80);
    var description = raw.description != null ? String(raw.description).slice(0, 300) : '';
    return { ok: true, macro: { format: MACRO_FORMAT, version: 1, name: name, description: description, steps: steps } };
  }

  function parseMacro(input) {
    var obj = input;
    if (typeof input === 'string') {
      try { obj = JSON.parse(input); } catch (e) { return { ok: false, error: 'Invalid macro JSON: ' + errMsg(e) }; }
    }
    if (isPlainObject(obj) && obj.format != null && obj.format !== MACRO_FORMAT) return { ok: false, error: 'Unsupported macro format: ' + obj.format };
    if (isPlainObject(obj) && obj.version != null && +obj.version !== 1) return { ok: false, error: 'Unsupported macro version: ' + obj.version };
    return normalizeMacro(obj);
  }
  function serializeMacro(macro) {
    var n = normalizeMacro(macro);
    if (!n.ok) return '';
    return JSON.stringify({ format: MACRO_FORMAT, version: 1, name: n.macro.name, description: n.macro.description, steps: n.macro.steps }, null, 2);
  }

  function validateComponentWithRuntime(raw) {
    var rp = root ? root.AvaRuntimePlayer : null;
    if (rp && typeof rp.validateComponent === 'function') return rp.validateComponent(raw);
    if (!isPlainObject(raw)) return { ok: false, error: 'Component must be a JSON object' };
    var keys = Object.keys(raw);
    for (var i = 0; i < keys.length; i++) {
      var lk = String(keys[i]).toLowerCase();
      if (COMPONENT_UNSAFE_FIELDS.indexOf(lk) >= 0 || UNSAFE_KEYS.indexOf(lk) >= 0) return { ok: false, error: 'Unsafe component field is not allowed: ' + keys[i] };
    }
    var type = String(raw.type == null ? '' : raw.type).trim().toLowerCase();
    if (type !== 'button' && type !== 'slider' && type !== 'draggable') return { ok: false, error: 'Unknown component type: ' + type };
    var id = String(raw.id == null ? '' : raw.id).trim().replace(/[^A-Za-z0-9_.-]+/g, '_').replace(/^_+|_+$/g, '');
    if (!id) return { ok: false, error: 'Component requires an id' };
    if (!/^[A-Za-z_]/.test(id)) id = 'c_' + id;
    var comp = safeClone(raw);
    if (comp === undefined) return { ok: false, error: 'Component must be JSON data' };
    comp.id = id.slice(0, 48);
    comp.type = type;
    return { ok: true, component: comp };
  }

  function substArgs(v, args) {
    if (typeof v === 'string') {
      var whole = /^\{\{\s*([A-Za-z_$][A-Za-z0-9_$.-]*)\s*\}\}$/.exec(v);
      if (whole && hasOwn(args, whole[1])) return safeClone(args[whole[1]]);
      return v.replace(/\{\{\s*([A-Za-z_$][A-Za-z0-9_$.-]*)\s*\}\}/g, function (_, k) {
        return hasOwn(args, k) ? String(args[k]) : '{{' + k + '}}';
      });
    }
    if (Array.isArray(v)) return v.map(function (x) { return substArgs(x, args); });
    if (isPlainObject(v)) {
      var out = {};
      Object.keys(v).forEach(function (k) { out[k] = substArgs(v[k], args); });
      return out;
    }
    return v;
  }
  function applyMacroArgs(steps, args) {
    if (!args || !Object.keys(args).length) return steps;
    return (steps || []).map(function (step) {
      if (step.action === 'command') return { action: 'command', command: step.command, args: substArgs(step.args || {}, args) };
      if (step.action === 'repeat') return { action: 'repeat', count: step.count, steps: applyMacroArgs(step.steps, args) };
      return step;
    });
  }

  function createRegistry(options) {
    options = options || {};
    var commands = new Map();
    var aliases = new Map();
    var macros = new Map();
    var presets = new Map();
    var plugins = new Map();
    var listeners = [];
    var stats = { registered: 0, unregistered: 0, dispatched: 0, errors: 0, macroRuns: 0, plugins: 0 };
    var storage = null;

    if (options.storage && typeof options.storage.load === 'function' && typeof options.storage.save === 'function') storage = options.storage;
    else if (options.persistKey && root && root.localStorage) {
      (function (key) {
        storage = {
          load: function () { try { var s = root.localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch (_) { return null; } },
          save: function (state) { try { root.localStorage.setItem(key, JSON.stringify(state)); } catch (_) { } }
        };
      })(options.persistKey);
    }

    function emit(name, detail) {
      for (var i = 0; i < listeners.length; i++) {
        try { if (listeners[i].event === name) listeners[i].fn(detail); } catch (_) { }
      }
      if (root && typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
        try { root.dispatchEvent(new root.CustomEvent(name, { detail: detail })); } catch (_) { }
      }
    }
    function on(event, fn) {
      if (typeof fn !== 'function') return function () { };
      var rec = { event: String(event || ''), fn: fn };
      listeners.push(rec);
      return function () { var idx = listeners.indexOf(rec); if (idx >= 0) listeners.splice(idx, 1); };
    }
    function off(event, fn) {
      for (var i = listeners.length - 1; i >= 0; i--) {
        if (listeners[i].event === event && (!fn || listeners[i].fn === fn)) listeners.splice(i, 1);
      }
    }

    function resolveCommandId(id) {
      var key = String(id == null ? '' : id);
      if (commands.has(key)) return key;
      return aliases.has(key) ? aliases.get(key) : '';
    }

    function publicCommand(e) {
      return {
        id: e.id, title: e.title, description: e.description, category: e.category,
        keywords: e.keywords.slice(), params: safeClone(e.params) || [], safe: e.safe,
        source: e.source, pluginId: e.pluginId, version: e.version,
        hasHandler: !!e.handler, macroSteps: e.macroSteps ? e.macroSteps.length : 0,
        aliases: e.aliases.slice()
      };
    }

    function normalizeCommandDef(id, def, meta) {
      meta = meta || {};
      if (typeof id !== 'string' || !ID_RE.test(id)) return { ok: false, error: 'Invalid command id (use letters/digits/._:-): ' + String(id) };
      if (typeof def === 'function') def = { handler: def };
      if (!isPlainObject(def)) return { ok: false, error: 'Command definition must be an object or function' };
      var unsafe = findUnsafeKey(def, 0);
      // handler is a live function key; allow it explicitly (only in-process plugins can pass functions).
      if (unsafe && unsafe !== 'handler') return { ok: false, error: 'Unsafe field is not allowed in command definition: ' + unsafe };
      var p = normalizeParamDefs(def.params);
      if (!p.ok) return p;
      var handler = null;
      var macroSteps = null;
      if (def.handler !== undefined && def.handler !== null) {
        if (typeof def.handler !== 'function') return { ok: false, error: 'Command handler must be a function (JSON plugins must use macro steps)' };
        handler = def.handler;
      } else {
        var macroRaw = def.macro != null ? def.macro : def.steps;
        if (macroRaw == null) return { ok: false, error: 'Command requires a handler function or macro steps' };
        var nm = normalizeMacro(Array.isArray(macroRaw) ? { steps: macroRaw } : macroRaw, { name: id });
        if (!nm.ok) return { ok: false, error: 'Invalid command macro: ' + nm.error };
        macroSteps = nm.macro.steps;
      }
      var aliasList = [];
      if (def.aliases != null) {
        if (!Array.isArray(def.aliases)) return { ok: false, error: 'aliases must be an array' };
        for (var ai = 0; ai < def.aliases.length && ai < 10; ai++) {
          var al = String(def.aliases[ai] == null ? '' : def.aliases[ai]);
          if (!ID_RE.test(al)) return { ok: false, error: 'Invalid alias: ' + al };
          if (al === id) continue;
          if (aliasList.indexOf(al) < 0) aliasList.push(al);
        }
      }
      var kw = [];
      if (Array.isArray(def.keywords)) {
        for (var ki = 0; ki < def.keywords.length && ki < 12; ki++) {
          var k = String(def.keywords[ki] == null ? '' : def.keywords[ki]).trim().slice(0, 40);
          if (k) kw.push(k);
        }
      }
      var title = String(def.title != null ? def.title : id).replace(/[\r\n]+/g, ' ').trim().slice(0, 120) || id;
      var description = String(def.description != null ? def.description : '').replace(/[\r\n]+/g, ' ').slice(0, 500);
      var category = String(def.category != null ? def.category : (id.split('.')[0] || 'general')).trim().slice(0, 40) || 'general';
      return {
        ok: true,
        entry: {
          id: id, title: title, description: description, category: category, keywords: kw,
          params: p.params, safe: def.safe !== false, source: meta.source || def.source || 'user',
          pluginId: meta.pluginId || null, version: Math.max(1, Math.round(numOr(def.version, 1))),
          handler: handler, macroSteps: macroSteps, aliases: aliasList, createdAt: Date.now()
        }
      };
    }

    function registerCommand(id, def, opts) {
      opts = opts || {};
      var key = String(id == null ? '' : id);
      var meta = opts.meta || null;
      if (!meta && (opts.source || opts.pluginId != null)) meta = { source: opts.source, pluginId: opts.pluginId };
      var norm = normalizeCommandDef(key, def, meta);
      if (!norm.ok) return { ok: false, error: norm.error };
      var existing = commands.get(key);
      if (existing && !opts.override) return { ok: false, error: 'Command already registered: ' + key };
      var entry = norm.entry;
      var aliasList = entry.aliases;
      for (var i = 0; i < aliasList.length; i++) {
        var al = aliasList[i];
        var owner = aliases.get(al);
        if (owner && owner !== key && commands.has(al) && !(opts.override && owner)) return { ok: false, error: 'Alias conflicts with existing command: ' + al };
        if ((commands.has(al) || aliases.has(al)) && !opts.override) return { ok: false, error: 'Alias conflicts with existing command/alias: ' + al };
      }
      if (existing) {
        // Remove old aliases before replacing.
        commands.get(key).aliases.forEach(function (a) { if (aliases.get(a) === key) aliases.delete(a); });
      }
      commands.set(key, entry);
      for (var j = 0; j < aliasList.length; j++) aliases.set(aliasList[j], key);
      stats.registered++;
      emit('ava:command-registered', publicCommand(entry));
      if (!opts.noPersist) persistState();
      return { ok: true, id: key, command: publicCommand(entry) };
    }

    function unregisterCommand(id, opts) {
      opts = opts || {};
      var key = resolveCommandId(id);
      if (!key || !commands.has(key)) return false;
      var entry = commands.get(key);
      entry.aliases.forEach(function (a) { if (aliases.get(a) === key) aliases.delete(a); });
      commands.delete(key);
      stats.unregistered++;
      emit('ava:command-unregistered', { id: key });
      if (!opts.noPersist) persistState();
      return true;
    }

    function getCommand(id) {
      var key = resolveCommandId(id);
      return key ? publicCommand(commands.get(key)) : null;
    }
    function hasCommand(id) { return !!resolveCommandId(id); }
    function listCommands(filter) {
      filter = filter || {};
      var out = [];
      commands.forEach(function (e) {
        if (filter.category && e.category !== filter.category) return;
        if (filter.source && e.source !== filter.source) return;
        if (filter.pluginId && e.pluginId !== filter.pluginId) return;
        out.push(publicCommand(e));
      });
      out.sort(function (a, b) { return (a.category + '\u0000' + a.id).localeCompare(b.category + '\u0000' + b.id); });
      return out;
    }

    function dispatch(id, args, opts) {
      opts = opts || {};
      var key = resolveCommandId(id);
      if (!key) {
        stats.errors++;
        return { ok: false, id: String(id), error: 'Unknown command: ' + String(id) };
      }
      var entry = commands.get(key);
      var na = normalizeArgs(entry.params, args);
      if (!na.ok) {
        stats.errors++;
        return { ok: false, id: key, error: na.error };
      }
      if (opts.dryRun) return { ok: true, id: key, args: na.args, dryRun: true };
      stats.dispatched++;
      if (typeof options.onDispatch === 'function') { try { options.onDispatch(key, na.args); } catch (_) { } }
      function done(res) {
        if (typeof options.onResult === 'function') { try { options.onResult(key, na.args, res); } catch (_) { } }
        return res;
      }
      try {
        var out;
        if (entry.handler) {
          out = entry.handler(na.args, { id: key, registry: api, source: entry.source, pluginId: entry.pluginId });
          if (out && typeof out.then === 'function') {
            return out.then(function (v) { return done({ ok: true, id: key, result: v }); }, function (err) {
              stats.errors++;
              return done({ ok: false, id: key, error: errMsg(err) });
            });
          }
          return done({ ok: true, id: key, result: out });
        }
        out = executeSteps(applyMacroArgs(entry.macroSteps, na.args), { name: key, stopOnError: true, dryRun: !!opts.dryRun });
        return out.then(function (res) {
          stats.errors += (res.errors ? res.errors.length : 0);
          return done({ ok: !!res.ok, id: key, result: res, errors: res.errors || [] });
        }, function (err) {
          stats.errors++;
          return done({ ok: false, id: key, error: errMsg(err) });
        });
      } catch (err) {
        stats.errors++;
        return done({ ok: false, id: key, error: errMsg(err) });
      }
    }

    async function executeSteps(steps, opts) {
      opts = opts || {};
      var dryRun = !!opts.dryRun;
      var stopOnError = opts.stopOnError !== false;
      var res = { ok: true, name: opts.name || '', dryRun: dryRun, ran: 0, skipped: 0, waited: 0, results: [], errors: [], warns: [] };
      async function runList(list) {
        for (var i = 0; i < list.length; i++) {
          var step = list[i];
          if (!step) continue;
          if (step.action === 'wait') {
            if (dryRun) { res.skipped++; continue; }
            var allow = Math.max(0, MAX_TOTAL_WAIT_MS - res.waited);
            var ms = Math.min(step.ms, allow);
            if (ms < step.ms) res.warns.push('Wait clamped to total macro wait limit (' + MAX_TOTAL_WAIT_MS + 'ms)');
            if (ms > 0) { await sleep(ms); res.waited += ms; }
            continue;
          }
          if (step.action === 'repeat') {
            for (var r = 0; r < step.count; r++) {
              await runList(step.steps);
              if (!res.ok && stopOnError) return;
            }
            continue;
          }
          if (step.action !== 'command') {
            res.ok = false;
            res.errors.push({ index: res.ran, command: '', error: 'Unsupported step action: ' + step.action });
            if (stopOnError) return;
            continue;
          }
          if (dryRun) {
            var chk = dispatch(step.command, step.args, { dryRun: true });
            res.ran++;
            if (!chk.ok) {
              res.ok = false;
              res.errors.push({ index: res.ran, command: step.command, error: chk.error });
              res.results.push({ index: res.ran, command: step.command, dryRun: true, ok: false, error: chk.error });
              if (stopOnError) return;
            } else res.results.push({ index: res.ran, command: step.command, dryRun: true, ok: true });
            continue;
          }
          var d = dispatch(step.command, step.args, { fromMacro: true });
          if (d && typeof d.then === 'function') d = await d;
          res.ran++;
          if (d && d.ok) {
            res.results.push({ index: res.ran, command: step.command, ok: true, result: d.result });
          } else {
            res.ok = false;
            var er = (d && d.error) || 'Command failed';
            res.errors.push({ index: res.ran, command: step.command, error: er });
            res.results.push({ index: res.ran, command: step.command, ok: false, error: er });
            if (stopOnError) return;
          }
        }
      }
      await runList(steps || []);
      return res;
    }

    function registerMacro(name, macro, opts) {
      opts = opts || {};
      var nm = String(name == null ? '' : name).trim();
      if (!MACRO_NAME_RE.test(nm)) return { ok: false, error: 'Invalid macro name (1-80 chars: letters/digits/space/._:-)' };
      if (macros.has(nm) && !opts.override) return { ok: false, error: 'Macro already registered: ' + nm };
      var parsed = isPlainObject(macro) || Array.isArray(macro) ? normalizeMacro(macro, { name: nm }) : parseMacro(macro);
      if (!parsed.ok) return { ok: false, error: parsed.error };
      parsed.macro.name = nm;
      var rec = { name: nm, macro: parsed.macro, source: opts.source || 'user', pluginId: opts.pluginId || null };
      macros.set(nm, rec);
      emit('ava:macro-registered', { name: nm, source: rec.source, pluginId: rec.pluginId, stepCount: parsed.macro.steps.length });
      if (!opts.noPersist) persistState();
      return { ok: true, name: nm, macro: safeClone(parsed.macro) };
    }
    function unregisterMacro(name, opts) {
      opts = opts || {};
      var nm = String(name == null ? '' : name).trim();
      if (!macros.has(nm)) return false;
      macros.delete(nm);
      emit('ava:macro-unregistered', { name: nm });
      if (!opts.noPersist) persistState();
      return true;
    }
    function getMacro(name) {
      var rec = macros.get(String(name == null ? '' : name).trim());
      return rec ? safeClone(rec.macro) : null;
    }
    function listMacros(filter) {
      filter = filter || {};
      var out = [];
      macros.forEach(function (rec) {
        if (filter.source && rec.source !== filter.source) return;
        if (filter.pluginId && rec.pluginId !== filter.pluginId) return;
        out.push({ name: rec.name, description: rec.macro.description, stepCount: rec.macro.steps.length, source: rec.source, pluginId: rec.pluginId });
      });
      return out;
    }
    function runMacro(macroOrName, opts) {
      opts = opts || {};
      var source = macroOrName;
      if (typeof macroOrName === 'string') {
        var rec = macros.get(macroOrName.trim());
        if (!rec) return Promise.resolve({ ok: false, name: macroOrName, error: 'Unknown macro: ' + macroOrName, ran: 0, skipped: 0, waited: 0, results: [], errors: [{ command: '', error: 'Unknown macro: ' + macroOrName }], warns: [] });
        source = rec.macro;
      }
      var parsed = normalizeMacro(source, { name: opts.name });
      if (!parsed.ok) return Promise.resolve({ ok: false, name: opts.name || '', error: parsed.error, ran: 0, skipped: 0, waited: 0, results: [], errors: [{ command: '', error: parsed.error }], warns: [] });
      stats.macroRuns++;
      emit('ava:macro-run-start', { name: parsed.macro.name, source: typeof macroOrName === 'string' ? 'named' : 'inline', dryRun: !!opts.dryRun });
      return Promise.resolve(executeSteps(parsed.macro.steps, { name: parsed.macro.name, stopOnError: opts.stopOnError !== false, dryRun: !!opts.dryRun })).then(function (res) {
        res.name = parsed.macro.name || res.name || '';
        emit('ava:macro-run-end', { name: res.name, ok: !!res.ok, ran: res.ran, dryRun: !!res.dryRun });
        return res;
      });
    }

    var presetSeq = 0;
    function normalizePresetDef(id, def, meta) {
      meta = meta || {};
      if (typeof id !== 'string' || !ID_RE.test(id)) return { ok: false, error: 'Invalid component preset id: ' + String(id) };
      var title, description, component;
      if (isPlainObject(def) && isPlainObject(def.component)) {
        title = def.title != null ? def.title : id;
        description = def.description != null ? def.description : '';
        component = def.component;
      } else if (isPlainObject(def) && def.type != null) {
        title = def.title != null ? def.title : id;
        description = def.description != null ? def.description : '';
        component = def;
      } else return { ok: false, error: 'Component preset requires a component template object' };
      var unsafe = findUnsafeKey(component, 0);
      if (unsafe) return { ok: false, error: 'Unsafe field in component preset: ' + unsafe };
      var cloned;
      try { cloned = cloneJson(component); } catch (e) { return { ok: false, error: 'Invalid component preset template: ' + errMsg(e) }; }
      if (!cloned.id) cloned.id = id.replace(/[^A-Za-z0-9_.-]+/g, '_');
      var cv = validateComponentWithRuntime(cloned);
      if (!cv.ok) return { ok: false, error: 'Invalid component preset template: ' + (cv.error || 'invalid component') };
      return {
        ok: true,
        preset: {
          id: id, title: String(title).replace(/[\r\n]+/g, ' ').trim().slice(0, 120) || id,
          description: String(description).replace(/[\r\n]+/g, ' ').slice(0, 300),
          component: cv.component || cloned, source: meta.source || def.source || 'user', pluginId: meta.pluginId || null
        }
      };
    }
    function registerComponentPreset(id, def, opts) {
      opts = opts || {};
      var meta = opts.meta || null;
      if (!meta && (opts.source || opts.pluginId != null)) meta = { source: opts.source, pluginId: opts.pluginId };
      var n = normalizePresetDef(String(id == null ? '' : id), def, meta);
      if (!n.ok) return { ok: false, error: n.error };
      var key = n.preset.id;
      if (presets.has(key) && !opts.override) return { ok: false, error: 'Component preset already registered: ' + key };
      presets.set(key, n.preset);
      emit('ava:preset-registered', { id: key, source: n.preset.source, pluginId: n.preset.pluginId });
      if (!opts.noPersist) persistState();
      return { ok: true, id: key, preset: { id: key, title: n.preset.title, description: n.preset.description, component: safeClone(n.preset.component), source: n.preset.source, pluginId: n.preset.pluginId } };
    }
    function unregisterComponentPreset(id, opts) {
      opts = opts || {};
      var key = String(id == null ? '' : id);
      if (!presets.has(key)) return false;
      presets.delete(key);
      emit('ava:preset-unregistered', { id: key });
      if (!opts.noPersist) persistState();
      return true;
    }
    function getComponentPreset(id) {
      var rec = presets.get(String(id == null ? '' : id));
      return rec ? { id: rec.id, title: rec.title, description: rec.description, component: safeClone(rec.component), source: rec.source, pluginId: rec.pluginId } : null;
    }
    function listComponentPresets(filter) {
      filter = filter || {};
      var out = [];
      presets.forEach(function (rec) {
        if (filter.source && rec.source !== filter.source) return;
        if (filter.pluginId && rec.pluginId !== filter.pluginId) return;
        out.push({ id: rec.id, title: rec.title, description: rec.description, source: rec.source, pluginId: rec.pluginId });
      });
      return out;
    }
    function instantiateComponent(presetId, overrides) {
      var rec = presets.get(String(presetId == null ? '' : presetId));
      if (!rec) return { ok: false, error: 'Unknown component preset: ' + String(presetId) };
      if (overrides != null && !isPlainObject(overrides)) return { ok: false, error: 'Component overrides must be an object' };
      var raw;
      try {
        raw = cloneJson(rec.component);
        if (overrides) {
          var keys = Object.keys(overrides);
          for (var i = 0; i < keys.length; i++) {
            var v = cloneJson(overrides[keys[i]]);
            if (v !== undefined) raw[keys[i]] = v;
          }
        }
      } catch (e) { return { ok: false, error: 'Invalid component overrides: ' + errMsg(e) }; }
      if (!raw.id) raw.id = rec.id.replace(/[^A-Za-z0-9_.-]+/g, '_') + '_' + (++presetSeq);
      var v = validateComponentWithRuntime(raw);
      if (!v.ok) return { ok: false, error: v.error || 'Invalid component' };
      if (!v.component) v.component = raw;
      return { ok: true, presetId: rec.id, component: v.component };
    }

    function unregisterPlugin(id, opts) {
      opts = opts || {};
      var key = String(id == null ? '' : id);
      var rec = plugins.get(key);
      if (!rec) return false;
      plugins.delete(key);
      rec.commandIds.forEach(function (cid) {
        var e = commands.get(cid);
        if (e && e.pluginId === key) unregisterCommand(cid, { noPersist: true });
      });
      rec.macroNames.forEach(function (nm) {
        var m = macros.get(nm);
        if (m && m.pluginId === key) unregisterMacro(nm, { noPersist: true });
      });
      rec.presetIds.forEach(function (pid) {
        var p = presets.get(pid);
        if (p && p.pluginId === key) unregisterComponentPreset(pid, { noPersist: true });
      });
      stats.plugins = plugins.size;
      emit('ava:plugin-unregistered', { id: key });
      if (!opts.noPersist) persistState();
      return true;
    }

    function registerPlugin(manifest, opts) {
      opts = opts || {};
      if (!isPlainObject(manifest)) return { ok: false, error: 'Plugin manifest must be a JSON object' };
      if (manifest.format != null && manifest.format !== PLUGIN_FORMAT) return { ok: false, error: 'Unsupported plugin format: ' + manifest.format };
      if (manifest.formatVersion != null && +manifest.formatVersion !== 1) return { ok: false, error: 'Unsupported plugin format version: ' + manifest.formatVersion };
      if (manifest.version != null && manifest.formatVersion == null && manifest.format == null && +manifest.version !== 1 && typeof manifest.version === 'number') {
        // plain manifest style without format markers: treat numeric version as plugin version, not schema version
      }
      var unsafe = findUnsafeKey(manifest, 0);
      if (unsafe) return { ok: false, error: 'Unsafe field is not allowed in plugin manifest: ' + unsafe };
      var id = String(manifest.id == null ? '' : manifest.id).trim();
      if (!PLUGIN_ID_RE.test(id)) return { ok: false, error: 'Invalid plugin id: ' + id };
      if (plugins.has(id) && !opts.override) return { ok: false, error: 'Plugin already registered: ' + id };
      var name = String(manifest.name == null ? id : manifest.name).replace(/[\r\n]+/g, ' ').trim().slice(0, 80) || id;
      var version = String(manifest.version == null ? '1.0.0' : manifest.version).slice(0, 20);
      var description = String(manifest.description == null ? '' : manifest.description).replace(/[\r\n]+/g, ' ').slice(0, 300);
      var author = String(manifest.author == null ? '' : manifest.author).replace(/[\r\n]+/g, ' ').slice(0, 80);
      var registered = { commands: [], macros: [], presets: [] };
      var hasFns = containsFunction(manifest);
      var shouldPersist = opts.persist !== undefined ? !!opts.persist : !hasFns;

      function rollback() {
        registered.commands.slice().reverse().forEach(function (cid) {
          var e = commands.get(cid);
          if (e && e.pluginId === id) unregisterCommand(cid, { noPersist: true });
        });
        registered.macros.slice().reverse().forEach(function (nm) {
          var m = macros.get(nm);
          if (m && m.pluginId === id) unregisterMacro(nm, { noPersist: true });
        });
        registered.presets.slice().reverse().forEach(function (pid) {
          var p = presets.get(pid);
          if (p && p.pluginId === id) unregisterComponentPreset(pid, { noPersist: true });
        });
      }
      try {
        if (plugins.has(id) && opts.override) unregisterPlugin(id, { noPersist: true });
        if (manifest.commands != null) {
          if (!Array.isArray(manifest.commands)) throw new Error('Plugin commands must be an array');
          if (manifest.commands.length > 100) throw new Error('Plugin has too many commands (max 100)');
          for (var ci = 0; ci < manifest.commands.length; ci++) {
            var c = manifest.commands[ci];
            if (!isPlainObject(c)) throw new Error('Plugin command #' + ci + ' must be an object');
            var rawId = String(c.id == null ? (c.name == null ? '' : c.name) : c.id).trim();
            if (!rawId) throw new Error('Plugin command #' + ci + ' requires an id');
            var fullId = rawId.indexOf('.') >= 0 ? rawId : (id + '.' + rawId);
            var cr = registerCommand(fullId, c, { source: 'plugin', pluginId: id, noPersist: true, override: !!opts.override });
            if (!cr.ok) throw new Error(cr.error);
            registered.commands.push(fullId);
          }
        }
        if (manifest.macros != null) {
          if (!Array.isArray(manifest.macros)) throw new Error('Plugin macros must be an array');
          if (manifest.macros.length > 100) throw new Error('Plugin has too many macros (max 100)');
          for (var mi = 0; mi < manifest.macros.length; mi++) {
            var m = manifest.macros[mi];
            if (!isPlainObject(m)) throw new Error('Plugin macro #' + mi + ' must be an object');
            var macroName = String(m.name == null ? (m.id == null ? '' : m.id) : m.name).trim();
            if (!macroName) throw new Error('Plugin macro #' + mi + ' requires a name');
            var macroDef = (m.steps != null || m.actions != null) ? m : (m.macro != null ? m.macro : m);
            var mr = registerMacro(macroName, macroDef, { source: 'plugin', pluginId: id, noPersist: true, override: !!opts.override });
            if (!mr.ok) throw new Error(mr.error);
            registered.macros.push(macroName);
          }
        }
        var presetSource = manifest.componentPresets != null ? manifest.componentPresets : (manifest.presets != null ? manifest.presets : manifest.components);
        if (presetSource != null) {
          var entries = [];
          if (Array.isArray(presetSource)) {
            for (var pi = 0; pi < presetSource.length; pi++) entries.push(presetSource[pi]);
          } else if (isPlainObject(presetSource)) {
            Object.keys(presetSource).forEach(function (k) { entries.push(Object.assign({ id: k }, isPlainObject(presetSource[k]) ? presetSource[k] : { component: presetSource[k] })); });
          } else throw new Error('Plugin componentPresets must be an array or object');
          if (entries.length > 100) throw new Error('Plugin has too many component presets (max 100)');
          for (var pei = 0; pei < entries.length; pei++) {
            var pe = entries[pei];
            if (!isPlainObject(pe)) throw new Error('Plugin component preset #' + pei + ' must be an object');
            var pid = String(pe.id == null ? '' : pe.id).trim();
            if (!pid) throw new Error('Plugin component preset #' + pei + ' requires an id');
            var pr = registerComponentPreset(pid, pe, { source: 'plugin', pluginId: id, noPersist: true, override: !!opts.override });
            if (!pr.ok) throw new Error(pr.error);
            registered.presets.push(pid);
          }
        }
      } catch (err) {
        rollback();
        return { ok: false, error: errMsg(err) };
      }

      var rec = {
        id: id, name: name, version: version, description: description, author: author,
        commandIds: registered.commands.slice(), macroNames: registered.macros.slice(), presetIds: registered.presets.slice(),
        persist: shouldPersist
      };
      plugins.set(id, rec);
      rec.declarative = buildPluginDeclarative(rec);
      stats.plugins = plugins.size;
      emit('ava:plugin-registered', { id: id, name: name, commands: rec.commandIds.length, macros: rec.macroNames.length, presets: rec.presetIds.length });
      if (!opts.noPersist && shouldPersist) persistState();
      return { ok: true, id: id, commands: rec.commandIds.slice(), macros: rec.macroNames.slice(), componentPresets: rec.presetIds.slice() };
    }

    function buildPluginDeclarative(rec) {
      var cmds = [];
      rec.commandIds.forEach(function (cid) {
        var e = commands.get(cid);
        if (!e || e.pluginId !== rec.id || !e.macroSteps) return;
        var c = {
          id: cid, title: e.title, description: e.description, category: e.category,
          keywords: e.keywords.slice(), params: safeClone(e.params) || [], version: e.version, safe: e.safe,
          macro: safeClone(e.macroSteps)
        };
        cmds.push(c);
      });
      var ms = [];
      rec.macroNames.forEach(function (nm) {
        var m = macros.get(nm);
        if (m && m.pluginId === rec.id) ms.push({ name: nm, description: m.macro.description, steps: safeClone(m.macro.steps) });
      });
      var ps = [];
      rec.presetIds.forEach(function (pid) {
        var p = presets.get(pid);
        if (p && p.pluginId === rec.id) ps.push({ id: pid, title: p.title, description: p.description, component: safeClone(p.component) });
      });
      return {
        format: PLUGIN_FORMAT, formatVersion: 1, id: rec.id, name: rec.name, version: rec.version,
        description: rec.description, author: rec.author,
        commands: cmds, macros: ms, componentPresets: ps
      };
    }

    function listPlugins() {
      var out = [];
      plugins.forEach(function (rec) {
        out.push({
          id: rec.id, name: rec.name, version: rec.version, description: rec.description, author: rec.author,
          commands: rec.commandIds.slice(), macros: rec.macroNames.slice(), componentPresets: rec.presetIds.slice()
        });
      });
      return out;
    }
    function exportPlugin(id) {
      var rec = plugins.get(String(id == null ? '' : id));
      return rec ? safeClone(rec.declarative) : null;
    }
    function exportPluginJSON(id) {
      var m = exportPlugin(id);
      return m ? JSON.stringify(m, null, 2) : '';
    }
    function importPluginJSON(input, opts) {
      opts = opts || {};
      var obj = input;
      if (typeof input === 'string') {
        try { obj = JSON.parse(input); } catch (e) { return { ok: false, error: 'Invalid plugin JSON: ' + errMsg(e) }; }
      }
      if (!isPlainObject(obj)) return { ok: false, error: 'Plugin JSON must be an object' };
      return registerPlugin(obj, { persist: opts.persist !== undefined ? opts.persist : true, override: !!opts.override, noPersist: !!opts.noPersist });
    }

    function exportState() {
      var pout = [];
      plugins.forEach(function (rec) { if (rec.persist) pout.push(safeClone(rec.declarative)); });
      var mout = [];
      macros.forEach(function (rec, nm) {
        if (rec.source === 'builtin' || rec.pluginId) return;
        mout.push({ name: nm, description: rec.macro.description, steps: safeClone(rec.macro.steps) });
      });
      var prout = [];
      presets.forEach(function (rec, pid) {
        if (rec.source === 'builtin' || rec.pluginId) return;
        prout.push({ id: pid, title: rec.title, description: rec.description, component: safeClone(rec.component) });
      });
      return { format: STATE_FORMAT, version: 1, plugins: pout, macros: mout, presets: prout };
    }
    function persistState() {
      if (!storage) return;
      try { storage.save(exportState()); } catch (_) { }
    }
    function loadState(state) {
      if (!isPlainObject(state) || state.format !== STATE_FORMAT) return;
      if (Array.isArray(state.plugins)) state.plugins.forEach(function (m) { try { if (isPlainObject(m)) registerPlugin(m, { persist: true, fromLoad: true, noPersist: true }); } catch (_) { } });
      if (Array.isArray(state.macros)) state.macros.forEach(function (m) { try { if (isPlainObject(m) && m.name != null) registerMacro(m.name, m, { source: 'user', noPersist: true }); } catch (_) { } });
      if (Array.isArray(state.presets)) state.presets.forEach(function (p) { try { if (isPlainObject(p) && p.id != null) registerComponentPreset(p.id, p, { source: 'user', noPersist: true }); } catch (_) { } });
    }

    var api = {
      registerCommand: registerCommand,
      unregisterCommand: unregisterCommand,
      getCommand: getCommand,
      hasCommand: hasCommand,
      listCommands: listCommands,
      resolveCommandId: resolveCommandId,
      dispatch: dispatch,
      dispatchCommand: dispatch,
      executeSteps: executeSteps,
      registerMacro: registerMacro,
      unregisterMacro: unregisterMacro,
      getMacro: getMacro,
      listMacros: listMacros,
      runMacro: runMacro,
      registerComponentPreset: registerComponentPreset,
      unregisterComponentPreset: unregisterComponentPreset,
      getComponentPreset: getComponentPreset,
      listComponentPresets: listComponentPresets,
      instantiateComponent: instantiateComponent,
      registerPlugin: registerPlugin,
      unregisterPlugin: unregisterPlugin,
      listPlugins: listPlugins,
      exportPlugin: exportPlugin,
      exportPluginJSON: exportPluginJSON,
      importPluginJSON: importPluginJSON,
      exportState: exportState,
      saveState: persistState,
      on: on,
      off: off,
      getStats: function () { return { commands: commands.size, aliases: aliases.size, macros: macros.size, presets: presets.size, plugins: plugins.size, registered: stats.registered, unregistered: stats.unregistered, dispatched: stats.dispatched, errors: stats.errors, macroRuns: stats.macroRuns }; },
      resetStats: function () { stats.dispatched = 0; stats.errors = 0; stats.macroRuns = 0; }
    };
    if (storage) {
      var saved = null;
      try { saved = storage.load(); } catch (_) { saved = null; }
      loadState(saved);
    }
    return api;
  }

  /* ---------------- Built-in presets / commands ---------------- */
  function registerBuiltinPresets(registry) {
    var out = [];
    if (!registry || typeof registry.registerComponentPreset !== 'function') return out;
    BUILTIN_PRESET_DEFS.forEach(function (p) {
      var r = registry.registerComponentPreset(p.id, { title: p.title, description: p.description, component: p.component }, { source: 'builtin', noPersist: true });
      out.push(r && r.ok ? { ok: true, id: p.id } : { ok: false, id: p.id, error: r && r.error });
    });
    return out;
  }

  function registerBuiltinCommands(registry, env) {
    env = env || {};
    var out = [];
    if (!registry || typeof registry.registerCommand !== 'function') return out;
    function reg(id, title, category, description, params, handler) {
      var r = registry.registerCommand(id, { title: title, category: category, description: description, params: params || [], handler: handler, safe: true }, { source: 'builtin', noPersist: true });
      out.push(r && r.ok ? { ok: true, id: id } : { ok: false, id: id, error: r && r.error });
      return r;
    }
    function click(id) { return typeof env.click === 'function' ? env.click(id) : false; }
    function callGlobal(name, args) {
      if (typeof env.callGlobal !== 'function') return { found: false };
      return env.callGlobal(name, args || []) || { found: false };
    }
    function callOrThrow(name, args) {
      var r = callGlobal(name, args);
      if (!r.found) throw new Error(name + '() is not available');
      return r.value;
    }
    function flash(msg) {
      if (typeof env.flash === 'function') return env.flash(String(msg));
      var r = callGlobal('flash', [String(msg)]);
      return r.found ? r.value : String(msg);
    }
    reg('studio.playPause', 'Play / Pause', 'studio', 'Toggle timeline playback (clicks the Play button).', [], function () { return { clicked: click('pl') }; });
    reg('studio.stop', 'Stop', 'studio', 'Stop playback.', [], function () {
      var r = callGlobal('stop', []);
      if (r.found) return r.value === undefined ? true : r.value;
      return { clicked: click('pl') };
    });
    reg('studio.prevFrame', 'Previous frame', 'studio', 'Move to the previous frame.', [], function () { return { clicked: click('pv') }; });
    reg('studio.nextFrame', 'Next frame', 'studio', 'Move to the next frame.', [], function () { return { clicked: click('nx') }; });
    reg('studio.newFrame', 'New frame', 'studio', 'Insert a new blank frame after the current frame.', [], function () { return { clicked: click('fa') }; });
    reg('studio.duplicateFrame', 'Duplicate frame', 'studio', 'Duplicate the current frame.', [], function () { return { clicked: click('fd') }; });
    reg('studio.deleteFrame', 'Delete frame', 'studio', 'Delete the current frame.', [], function () { return { clicked: click('fx') }; });
    reg('studio.addLayer', 'Add layer', 'studio', 'Add a new layer above the current layer.', [], function () { return { clicked: click('la') }; });
    reg('studio.deleteLayer', 'Delete layer', 'studio', 'Delete the current layer.', [], function () { return { clicked: click('ld') }; });
    reg('studio.layerUp', 'Move layer up', 'studio', 'Move the current layer up.', [], function () { return { clicked: click('lu') }; });
    reg('studio.layerDown', 'Move layer down', 'studio', 'Move the current layer down.', [], function () { return { clicked: click('lo') }; });
    reg('studio.gotoFrame', 'Go to frame', 'studio', 'Jump to a 1-based frame number.', [{ name: 'frame', type: 'number', required: true, min: 1, max: 100000 }], function (args) {
      var idx = Math.max(0, Math.round(args.frame) - 1);
      if (typeof env.gotoFrame !== 'function') throw new Error('gotoFrame is not available');
      env.gotoFrame(idx);
      return { frame: idx + 1, index: idx };
    });
    reg('studio.setTool', 'Set tool', 'studio', 'Select a tool by id (move, brush, eraser, text, lasso, ...).', [{ name: 'tool', type: 'string', required: true }], function (args) {
      callOrThrow('setTool', [args.tool]);
      return args.tool;
    });
    reg('studio.setFps', 'Set FPS', 'studio', 'Set scene FPS (1-120).', [{ name: 'fps', type: 'number', required: true, min: 1, max: 120 }], function (args) {
      if (typeof env.setInput !== 'function') throw new Error('setInput is not available');
      env.setInput('fps', args.fps);
      return args.fps;
    });
    reg('studio.flash', 'Flash message', 'studio', 'Show a short status message.', [{ name: 'message', type: 'string', required: true }], function (args) { flash(args.message); return { message: args.message }; });
    function callVoid(name) {
      var v = callOrThrow(name, []);
      return v === undefined ? true : v;
    }
    reg('studio.save', 'Save project state', 'studio', 'Run the editor save() function.', [], function () { return callVoid('save'); });
    reg('studio.render', 'Render canvas', 'studio', 'Run the editor render() function.', [], function () { return callVoid('render'); });
    reg('studio.undo', 'Undo', 'studio', 'Run the editor undo() function.', [], function () { return callVoid('undo'); });
    reg('studio.redo', 'Redo', 'studio', 'Run the editor redo function.', [], function () { return callVoid('redoF'); });
    reg('components.addPreset', 'Add component preset', 'components', 'Instantiate a reusable component preset into the current scene.', [{ name: 'preset', type: 'string', required: true }, { name: 'id', type: 'string', required: false }], function (args) {
      var preset = registry.getComponentPreset(args.preset);
      if (!preset) throw new Error('Unknown component preset: ' + args.preset);
      var overrides = {};
      if (args.id) overrides.id = args.id;
      else if (typeof env.uniqueComponentId === 'function') overrides.id = env.uniqueComponentId(preset.component && preset.component.id ? preset.component.id : args.preset.replace(/[^A-Za-z0-9_]/g, '_'));
      var inst = registry.instantiateComponent(args.preset, overrides);
      if (!inst.ok) throw new Error(inst.error || 'Could not instantiate preset');
      if (typeof env.addComponent !== 'function') throw new Error('Component add is not available');
      var res = env.addComponent(inst.component);
      if (!res || !res.ok) throw new Error((res && res.error) || 'Could not add component');
      return { preset: args.preset, component: res.component || inst.component, index: res.index };
    });
    reg('components.add', 'Add component', 'components', 'Validate and add a runtime component object to the current scene.', [{ name: 'component', type: 'json', required: true }], function (args) {
      if (typeof env.addComponent !== 'function') throw new Error('Component add is not available');
      var v = validateComponentWithRuntime(args.component);
      if (!v.ok) throw new Error(v.error || 'Invalid component');
      var res = env.addComponent(v.component || args.component);
      if (!res || !res.ok) throw new Error((res && res.error) || 'Could not add component');
      return { component: res.component, index: res.index };
    });
    return out;
  }

  var pureExports = {
    VERSION: VERSION,
    MACRO_FORMAT: MACRO_FORMAT,
    PLUGIN_FORMAT: PLUGIN_FORMAT,
    STATE_FORMAT: STATE_FORMAT,
    createRegistry: createRegistry,
    normalizeMacro: normalizeMacro,
    parseMacro: parseMacro,
    serializeMacro: serializeMacro,
    registerBuiltinCommands: registerBuiltinCommands,
    registerBuiltinPresets: registerBuiltinPresets,
    BUILTIN_PRESETS: BUILTIN_PRESET_DEFS.map(function (p) { return safeClone(p); })
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = pureExports;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  /* ---------------- Browser wiring: default registry + UI ---------------- */
  var browserRegistry = createRegistry({
    persistKey: 'fb.plugins.v1',
    onDispatch: function (id, args) {
      try {
        if (root.AvaMacroSuite && typeof root.AvaMacroSuite.isRecording === 'function' && root.AvaMacroSuite.isRecording()) {
          root.AvaMacroSuite.record(id, args || {});
        }
      } catch (_) { }
    },
    onResult: function (id, args, res) {
      try {
        if (typeof root.__recordCommand === 'function') {
          root.__recordCommand('command:' + id, { args: args, ok: !!(res && res.ok), error: (res && !res.ok) ? res.error : undefined });
        }
      } catch (_) { }
    }
  });
  var domEnv = {
    click: function (id) {
      var el = document.getElementById(id);
      if (!el) return false;
      el.click();
      return true;
    },
    callGlobal: function (name, args) {
      var fn = root[name];
      if (typeof fn !== 'function') return { found: false };
      return { found: true, value: fn.apply(root, args || []) };
    },
    gotoFrame: function (index) {
      if (typeof root.__viralJumpTo === 'function') { root.__viralJumpTo(index); return index; }
      var el = document.getElementById('scrub');
      if (el) {
        el.value = String(Math.max(1, Math.round(index) + 1));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return index;
      }
      return -1;
    },
    setInput: function (id, val) {
      var el = document.getElementById(id);
      if (!el) return false;
      el.value = String(val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
    flash: function (msg) {
      if (typeof root.flash === 'function') return root.flash(String(msg));
      return String(msg);
    },
    addComponent: function (component) {
      var ui = root.__componentsUI || root.__componentsPreloader;
      if (!ui || typeof ui.addComponent !== 'function') return { ok: false, error: 'Components UI unavailable' };
      return ui.addComponent(component);
    },
    uniqueComponentId: function (base) {
      var id = String(base || 'comp');
      var used = {};
      try {
        var ui = root.__componentsUI || root.__componentsPreloader;
        if (ui && typeof ui.getComponents === 'function') {
          (ui.getComponents() || []).forEach(function (c) { if (c && c.id) used[c.id] = 1; });
        }
      } catch (_) { }
      if (!used[id]) return id;
      var i = 2;
      while (used[id + '_' + i]) i++;
      return id + '_' + i;
    }
  };
  registerBuiltinPresets(browserRegistry);
  registerBuiltinCommands(browserRegistry, domEnv);
  Object.keys(pureExports).forEach(function (k) {
    if (browserRegistry[k] === undefined) browserRegistry[k] = pureExports[k];
  });
  root.AvaPlugins = browserRegistry;
  root.AvaCommandRegistry = browserRegistry;
  root.__dispatchCommand = function (id, args, opts) { return browserRegistry.dispatch(id, args, opts); };
  root.__runMacro = function (macroOrName, opts) { return browserRegistry.runMacro(macroOrName, opts); };

  var SAMPLE_PLUGIN = {
    format: PLUGIN_FORMAT, formatVersion: 1, id: 'sample.pack', name: 'Sample Pack', version: '1.0.0',
    description: 'Safe demo plugin: declarative macro command, macro and reusable component preset.',
    author: 'Flipbook Studio',
    commands: [
      {
        id: 'flashAndFrame', title: 'Flash message + new frame', category: 'sample',
        description: 'Flashes the msg argument, then inserts a new frame.',
        params: [{ name: 'msg', type: 'string', required: true }],
        macro: [
          { action: 'command', command: 'studio.flash', args: { message: '{{msg}}' } },
          { action: 'command', command: 'studio.newFrame', args: {} }
        ]
      }
    ],
    macros: [
      { name: 'sample.announce', description: 'Flash a sample message.', steps: [{ action: 'command', command: 'studio.flash', args: { message: 'Hello from sample.pack macro' } }] }
    ],
    componentPresets: [
      { id: 'button.samplePlay', title: 'Sample play button', description: 'Preset provided by sample.pack.', component: { id: 'btn_sample_play', type: 'button', label: 'Play', x: 24, y: 24, w: 120, h: 36, action: { type: 'play' } } }
    ]
  };

  function extStatus(id, msg, bad) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = String(msg || '');
    el.style.color = bad ? '#ff8a8a' : 'var(--mu)';
  }
  function previewValue(v) {
    if (v === undefined) return 'undefined';
    try { var s = JSON.stringify(v); return s && s.length > 180 ? s.slice(0, 177) + '...' : String(s); } catch (_) { return String(v); }
  }
  function buildExtPanel() {
    var side = document.getElementById('side');
    if (!side || document.getElementById('extPanel')) return document.getElementById('extPanel');
    var p = document.createElement('details');
    p.id = 'extPanel';
    p.style.marginTop = '8px';
    p.innerHTML = '<summary style="cursor:pointer;font-weight:600">Extensions &amp; Macros (queue 55)</summary>'
      + '<div style="color:var(--mu);font-size:11px;margin-top:4px">Safe command registry (no eval). Plugins and macros run whitelisted commands only.</div>'
      + '<div style="font-weight:600;font-size:11px;margin-top:6px">Run command</div>'
      + '<select id="extCmdSel" style="width:100%;margin-top:2px" aria-label="Command"></select>'
      + '<textarea id="extCmdArgs" rows="2" placeholder="{&quot;frame&quot;:1}" style="width:100%;font:11px/1.3 monospace;margin-top:4px" aria-label="Command arguments JSON"></textarea>'
      + '<div class="btn-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:4px">'
      + '<button id="extCmdRun" type="button">Run command</button><button id="extCmdRefresh" type="button">Refresh lists</button>'
      + '<button id="extCmdCopyHelp" type="button">Copy API help</button><button id="extCmdSample" type="button">Sample plugin JSON</button>'
      + '</div><div id="extCmdStatus" style="color:var(--mu);font-size:11px;margin-top:4px"></div>'
      + '<div style="font-weight:600;font-size:11px;margin-top:8px">Reusable component presets</div>'
      + '<select id="extPresetSel" style="width:100%;margin-top:2px" aria-label="Component preset"></select>'
      + '<button id="extPresetAdd" type="button" style="width:100%;margin-top:4px">Add preset to scene</button>'
      + '<div style="font-weight:600;font-size:11px;margin-top:8px">Macros</div>'
      + '<select id="extMacroSel" style="width:100%;margin-top:2px" aria-label="Macro"></select>'
      + '<input id="extMacroName" placeholder="macro name" aria-label="Macro name" style="width:100%;margin-top:4px;font:11px/1.3 monospace"/>'
      + '<div class="btn-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:4px">'
      + '<button id="extMacroRec" type="button">Record</button><button id="extMacroStop" type="button">Stop &amp; Save</button>'
      + '<button id="extMacroRun" type="button">Run macro</button><button id="extMacroDel" type="button">Delete macro</button>'
      + '<button id="extMacroExport" type="button">Export JSON</button></div>'
      + '<div id="extMacroStatus" style="color:var(--mu);font-size:11px;margin-top:4px"></div>'
      + '<div style="font-weight:600;font-size:11px;margin-top:8px">Plugin / Macro JSON</div>'
      + '<textarea id="extPluginJson" rows="4" placeholder="Paste flipbook-plugin or flipbook-macro JSON here" style="width:100%;font:11px/1.3 monospace;margin-top:2px" aria-label="Plugin or macro JSON"></textarea>'
      + '<div class="btn-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:4px">'
      + '<button id="extPluginImport" type="button">Register JSON</button><button id="extPluginExport" type="button">Export saved state</button></div>'
      + '<div id="extPluginStatus" style="color:var(--mu);font-size:11px;margin-top:4px"></div>';
    side.appendChild(p);
    var sel = p.querySelector('#extCmdSel');
    if (sel) sel.addEventListener('change', function () {
      var meta = browserRegistry.getCommand(sel.value);
      var ta = document.getElementById('extCmdArgs');
      if (meta && ta && !ta.value.trim()) {
        var sample = {};
        (meta.params || []).forEach(function (prm) {
          if (prm.default !== undefined) sample[prm.name] = prm.default;
          else if (prm.type === 'number') sample[prm.name] = prm.min != null ? prm.min : 1;
          else if (prm.type === 'boolean') sample[prm.name] = true;
          else if (prm.type === 'string') sample[prm.name] = '';
          else if (prm.type === 'json') sample[prm.name] = {};
          else if (prm.type === 'enum') sample[prm.name] = prm.values[0];
        });
        if (Object.keys(sample).length) ta.value = JSON.stringify(sample);
      }
    });
    return p;
  }
  function refreshExtUI() {
    var cmdSel = document.getElementById('extCmdSel');
    if (cmdSel) {
      var prev = cmdSel.value;
      cmdSel.innerHTML = '';
      var groups = {};
      browserRegistry.listCommands().forEach(function (c) { (groups[c.category] = groups[c.category] || []).push(c); });
      Object.keys(groups).sort().forEach(function (cat) {
        var og = document.createElement('optgroup');
        og.label = cat;
        groups[cat].forEach(function (c) {
          var o = document.createElement('option');
          o.value = c.id;
          o.textContent = c.id + ' \u2014 ' + c.title;
          og.appendChild(o);
        });
        cmdSel.appendChild(og);
      });
      if (prev && browserRegistry.hasCommand(prev)) cmdSel.value = prev;
    }
    var presetSel = document.getElementById('extPresetSel');
    if (presetSel) {
      var prevP = presetSel.value;
      presetSel.innerHTML = '';
      var plist = browserRegistry.listComponentPresets();
      if (!plist.length) {
        var pempty = document.createElement('option');
        pempty.value = '';
        pempty.textContent = '(no presets)';
        presetSel.appendChild(pempty);
      } else {
        plist.forEach(function (p) {
          var o = document.createElement('option');
          o.value = p.id;
          o.textContent = p.title + ' [' + p.id + ']' + (p.source === 'plugin' ? ' (plugin)' : '');
          presetSel.appendChild(o);
        });
        if (prevP && browserRegistry.getComponentPreset(prevP)) presetSel.value = prevP;
      }
    }
    var macroSel = document.getElementById('extMacroSel');
    if (macroSel) {
      var prevM = macroSel.value;
      macroSel.innerHTML = '';
      var list = browserRegistry.listMacros();
      if (!list.length) {
        var empty = document.createElement('option');
        empty.value = '';
        empty.textContent = '(no macros yet)';
        macroSel.appendChild(empty);
      } else {
        list.forEach(function (m) {
          var o = document.createElement('option');
          o.value = m.name;
          o.textContent = m.name + ' (' + m.stepCount + ' steps' + (m.source === 'plugin' ? ', plugin' : '') + ')';
          macroSel.appendChild(o);
        });
        if (prevM && browserRegistry.getMacro(prevM)) macroSel.value = prevM;
      }
    }
    var ps = document.getElementById('extPluginStatus');
    if (ps && !ps.dataset.keep) {
      var s = browserRegistry.getStats();
      ps.textContent = 'Plugins: ' + s.plugins + ' \u00B7 Commands: ' + s.commands + ' \u00B7 Macros: ' + s.macros + ' \u00B7 Presets: ' + s.presets;
    }
  }
  function showDispatch(id, res) {
    if (res && typeof res.then === 'function') { res.then(function (r) { showDispatch(id, r); }); return; }
    extStatus('extCmdStatus', res && res.ok ? ('OK ' + id + ' \u2192 ' + previewValue(res.result)) : ('Error: ' + ((res && res.error) || 'failed')), !(res && res.ok));
  }
  function bindExtPanel() {
    var on = function (id, fn) { var el = document.getElementById(id); if (el && !el.dataset.bound) { el.dataset.bound = '1'; el.addEventListener('click', fn); } };
    on('extCmdRefresh', function () { refreshExtUI(); extStatus('extCmdStatus', 'Lists refreshed.', false); });
    on('extCmdSample', function () {
      var ta = document.getElementById('extPluginJson');
      if (ta) ta.value = JSON.stringify(SAMPLE_PLUGIN, null, 2);
      extStatus('extCmdStatus', 'Sample plugin JSON filled below. Click Register JSON.', false);
    });
    on('extCmdCopyHelp', function () {
      var help = 'window.AvaPlugins (AvaCommandRegistry) API: registerCommand(id,{title,description,category,params,handler|macro,aliases}), unregisterCommand(id), getCommand(id), hasCommand(id), listCommands(), dispatch(id,args), registerMacro(name,steps), runMacro(nameOrSteps,{dryRun}), listMacros(), getMacro(name), unregisterMacro(name), registerComponentPreset(id,{title,component}), instantiateComponent(id,overrides), listComponentPresets(), registerPlugin(manifest), unregisterPlugin(id), importPluginJSON(text), exportPlugin(id), listPlugins(), getStats(), on(event,fn). __dispatchCommand(id,args) and __runMacro(nameOrSteps) aliases. Macro steps: {action:"command",command:"id",args:{}} | {action:"wait",ms} | {action:"repeat",count,steps}. JSON plugin format: {format:"flipbook-plugin",formatVersion:1,id,name,version,commands:[{id,params,macro}],macros:[{name,steps}],componentPresets:[{id,title,component}]}. No eval/new Function; handler functions are runtime-only.';
      try { navigator.clipboard.writeText(help).then(function () { extStatus('extCmdStatus', 'API help copied to clipboard.', false); }, function () { extStatus('extCmdStatus', help, false); }); } catch (_) { extStatus('extCmdStatus', help, false); }
    });
    on('extCmdRun', function () {
      var sel = document.getElementById('extCmdSel');
      var ta = document.getElementById('extCmdArgs');
      var id = sel ? sel.value : '';
      if (!id) { extStatus('extCmdStatus', 'No command selected.', true); return; }
      var args = {};
      var txt = ta ? ta.value.trim() : '';
      if (txt) {
        try { args = JSON.parse(txt); } catch (e) { extStatus('extCmdStatus', 'Args JSON error: ' + ((e && e.message) || e), true); return; }
        if (!args || typeof args !== 'object' || Array.isArray(args)) { extStatus('extCmdStatus', 'Args must be a JSON object.', true); return; }
      }
      showDispatch(id, browserRegistry.dispatch(id, args));
    });
    on('extPresetAdd', function () {
      var sel = document.getElementById('extPresetSel');
      var id = sel ? sel.value : '';
      if (!id) { extStatus('extCmdStatus', 'No component preset selected.', true); return; }
      showDispatch('components.addPreset', browserRegistry.dispatch('components.addPreset', { preset: id }));
    });
    on('extMacroRec', function () {
      if (!root.AvaMacroSuite) { extStatus('extMacroStatus', 'Macro recorder unavailable.', true); return; }
      root.AvaMacroSuite.start();
      extStatus('extMacroStatus', 'Recording... run commands, then click Stop & Save.', false);
    });
    on('extMacroStop', function () {
      if (!root.AvaMacroSuite || !root.AvaMacroSuite.isRecording()) { extStatus('extMacroStatus', 'Not recording.', true); return; }
      var actions = root.AvaMacroSuite.stop() || [];
      if (!actions.length) { extStatus('extMacroStatus', 'No commands recorded.', true); return; }
      var nameEl = document.getElementById('extMacroName');
      var name = (nameEl && nameEl.value.trim()) || ('macro_' + (browserRegistry.listMacros().length + 1));
      var r = browserRegistry.registerMacro(name, actions, { source: 'user' });
      if (!r.ok) { extStatus('extMacroStatus', r.error, true); return; }
      if (nameEl) nameEl.value = name;
      refreshExtUI();
      var ms = document.getElementById('extMacroSel'); if (ms) ms.value = name;
      extStatus('extMacroStatus', 'Saved macro "' + name + '" (' + actions.length + ' recorded command' + (actions.length === 1 ? '' : 's') + ').', false);
    });
    on('extMacroRun', function () {
      var sel = document.getElementById('extMacroSel');
      var nameEl = document.getElementById('extMacroName');
      var name = (sel && sel.value) || (nameEl && nameEl.value.trim()) || '';
      if (!name || !browserRegistry.getMacro(name)) { extStatus('extMacroStatus', 'Choose or type a saved macro name.', true); return; }
      extStatus('extMacroStatus', 'Running macro "' + name + '"...', false);
      browserRegistry.runMacro(name).then(function (r) {
        extStatus('extMacroStatus', r.ok ? ('Macro "' + name + '" finished: ' + r.ran + ' step(s), waited ' + r.waited + ' ms.') : ('Macro failed: ' + ((r.errors && r.errors[0] && r.errors[0].error) || r.error || 'error')), !r.ok);
      });
    });
    on('extMacroDel', function () {
      var sel = document.getElementById('extMacroSel');
      var nameEl = document.getElementById('extMacroName');
      var name = (sel && sel.value) || (nameEl && nameEl.value.trim()) || '';
      if (!name) { extStatus('extMacroStatus', 'No macro selected.', true); return; }
      var ok = browserRegistry.unregisterMacro(name);
      refreshExtUI();
      extStatus('extMacroStatus', ok ? ('Deleted macro "' + name + '".') : ('Macro not found: ' + name), !ok);
    });
    on('extMacroExport', function () {
      var sel = document.getElementById('extMacroSel');
      var nameEl = document.getElementById('extMacroName');
      var name = (sel && sel.value) || (nameEl && nameEl.value.trim()) || '';
      var m = name ? browserRegistry.getMacro(name) : null;
      if (!m) { extStatus('extMacroStatus', 'Choose a saved macro to export.', true); return; }
      var ta = document.getElementById('extPluginJson');
      if (ta) { ta.value = serializeMacro(m); ta.focus(); }
      extStatus('extMacroStatus', 'Macro JSON for "' + name + '" placed in the Plugin / Macro JSON box.', false);
    });
    on('extPluginImport', function () {
      var ta = document.getElementById('extPluginJson');
      var txt = ta ? ta.value.trim() : '';
      if (!txt) { extStatus('extPluginStatus', 'Paste plugin or macro JSON first.', true); return; }
      var obj;
      try { obj = JSON.parse(txt); } catch (e) { extStatus('extPluginStatus', 'Invalid JSON: ' + ((e && e.message) || e), true); return; }
      var res;
      if (obj && typeof obj === 'object' && (obj.format === MACRO_FORMAT || (!obj.id && (obj.steps || obj.actions)))) {
        var nameEl = document.getElementById('extMacroName');
        var mname = (obj.name != null && String(obj.name).trim()) || (nameEl && nameEl.value.trim()) || ('macro_' + (browserRegistry.listMacros().length + 1));
        res = browserRegistry.registerMacro(mname, obj, { source: 'user' });
        refreshExtUI();
        extStatus('extPluginStatus', res.ok ? ('Registered macro "' + mname + '".') : res.error, !res.ok);
      } else {
        res = browserRegistry.importPluginJSON(txt, { persist: true });
        refreshExtUI();
        extStatus('extPluginStatus', res.ok ? ('Registered plugin "' + res.id + '" (' + res.commands.length + ' commands, ' + res.macros.length + ' macros, ' + res.componentPresets.length + ' presets).') : ('Plugin error: ' + res.error), !res.ok);
      }
    });
    on('extPluginExport', function () {
      var ta = document.getElementById('extPluginJson');
      if (ta) { ta.value = JSON.stringify(browserRegistry.exportState(), null, 2); ta.focus(); }
      extStatus('extPluginStatus', 'Exported saved plugin/macro/preset state into the JSON box.', false);
    });
  }
  function initExtUI() {
    if (!document.getElementById('extPanel')) buildExtPanel();
    bindExtPanel();
    refreshExtUI();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initExtUI);
  else initExtUI();
  window.addEventListener('load', function () { setTimeout(initExtUI, 0); });
})(typeof globalThis !== 'undefined' ? globalThis : this);
