/* PWA/desktop packaging + shell (Queue item 56):
   - Installable PWA status/install prompt/offline cache controls + file-handler launch queue.
   - Multi-document browser workspace (IndexedDB docs + switch/new/delete + workspace export/import).
   - Automatic backup snapshots, session marker and crash-recovery reporting.
   - Pure helpers (Node + browser) exposed on window.AvaShell. */
(function (root, factory) {
  'use strict';
  var policy = (root && root.AvaShellCachePolicy) || (typeof require === 'function' ? require('../shell-cache-policy.js') : null);
  var api = factory(root || null, policy);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AvaShell = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root, Policy) {
  'use strict';
  var VERSION = 1;
  var WORKSPACE_FORMAT = 'flipbook-workspace';
  var WORKSPACE_VERSION = 1;
  var DB_NAME = 'flipbook-shell';
  var DB_VERSION = 1;
  var SESSION_KEY = 'fb.shell.session.v1';
  var CURRENT_DOC_KEY = 'fb.shell.currentDoc.v1';
  var MAX_DOCS = 40;
  var MAX_BACKUPS = 3;
  var MAX_JSON_CHARS = 60000000;
  var AUTO_TICK_MS = 15000;
  var AUTO_BACKUP_MS = 30000;
  var NAME_MAX = 80;

  function nowMs() { return Date.now(); }
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function errMsg(e) { return String((e && e.message) || e || 'Unknown error'); }
  function delay(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function randId(prefix) { return prefix + nowMs().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }

  /* ------------------------------------------------------------------ pure helpers */

  function detectDisplayMode(env) {
    env = env || {};
    var dm = String(env.displayMode || '').trim().toLowerCase();
    if (dm) return dm;
    if (env.standaloneFlag) return 'standalone';
    var m = /display-mode:\s*([a-z-]+)/i.exec(String(env.standaloneMedia || ''));
    return m ? m[1].toLowerCase() : 'browser';
  }

  function isStandalone(env) {
    var m = detectDisplayMode(env);
    return m === 'standalone' || m === 'minimal-ui' || m === 'window-controls-overlay' || m === 'fullscreen';
  }

  function validateManifest(m) {
    var errors = [];
    var warnings = [];
    if (!isObj(m)) return { ok: false, errors: ['manifest must be an object'], warnings: warnings };
    ['name', 'short_name', 'start_url', 'display'].forEach(function (k) {
      if (!m[k] || typeof m[k] !== 'string') errors.push('missing ' + k);
    });
    if (m.display && ['standalone', 'fullscreen', 'minimal-ui', 'browser'].indexOf(m.display) < 0) errors.push('unsupported display: ' + m.display);
    if (!Array.isArray(m.icons) || !m.icons.length) {
      errors.push('icons array is required');
    } else {
      var sizes = Object.create(null);
      m.icons.forEach(function (ic, i) {
        if (!isObj(ic) || !ic.src || !ic.sizes) { errors.push('icon ' + i + ' needs src and sizes'); return; }
        if (!/^\d+x\d+$/.test(String(ic.sizes))) errors.push('icon ' + i + ' has invalid sizes');
        else sizes[String(ic.sizes)] = 1;
      });
      if (!sizes['192x192']) errors.push('missing 192x192 icon');
      if (!sizes['512x512']) errors.push('missing 512x512 icon');
      if (!m.icons.some(function (ic) { return isObj(ic) && /maskable/i.test(String(ic.purpose || '')); })) warnings.push('no maskable icon');
    }
    if (m.scope && typeof m.scope !== 'string') errors.push('scope must be a string');
    if (m.file_handlers && !Array.isArray(m.file_handlers)) errors.push('file_handlers must be an array');
    if (Array.isArray(m.file_handlers)) {
      m.file_handlers.forEach(function (fh, i) {
        if (!isObj(fh) || !fh.action || !isObj(fh.accept)) errors.push('file_handler ' + i + ' needs action and accept');
      });
    }
    return { ok: errors.length === 0, errors: errors, warnings: warnings };
  }

  function normalizeDocName(name) {
    var s = String(name == null ? '' : name).replace(/[\u0000-\u001f<>:"/\\|?*]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    return s || 'Untitled';
  }

  function summarizePacked(jsonText) {
    var out = { scenes: 0, frames: 0, bytes: String(jsonText || '').length, sceneName: '' };
    try {
      var p = JSON.parse(jsonText);
      if (!isObj(p)) return out;
      var scenes = Array.isArray(p.scenes) ? p.scenes : [];
      out.scenes = scenes.length;
      out.frames = scenes.reduce(function (n, s) { return n + (s && Array.isArray(s.frames) ? s.frames.length : 0); }, 0);
      if (!out.frames && Array.isArray(p.frames)) out.frames = p.frames.length;
      out.sceneName = String((scenes[p.si || 0] && scenes[p.si || 0].n) || (scenes[0] && scenes[0].n) || '').slice(0, NAME_MAX);
      out.width = Number(p.w) || 0;
      out.height = Number(p.h) || 0;
    } catch (_) { /* leave zeroes for non-JSON payloads */ }
    return out;
  }

  function normalizeDocRecord(raw) {
    if (!isObj(raw) || !raw.id || typeof raw.json !== 'string' || !raw.json) return null;
    if (raw.json.length > MAX_JSON_CHARS) return null;
    var sum = summarizePacked(raw.json);
    var created = Number(raw.createdAt) || Number(raw.updatedAt) || nowMs();
    return {
      id: String(raw.id),
      name: normalizeDocName(raw.name || sum.sceneName || 'Untitled'),
      createdAt: created,
      updatedAt: Number(raw.updatedAt) || created,
      bytes: sum.bytes,
      scenes: sum.scenes,
      frames: sum.frames,
      width: sum.width,
      height: sum.height,
      json: raw.json,
      ...(raw.docId ? { docId: String(raw.docId) } : {})
    };
  }

  function docMeta(rec) {
    if (!rec) return null;
    return {
      id: rec.id, name: rec.name, createdAt: rec.createdAt, updatedAt: rec.updatedAt,
      bytes: rec.bytes, scenes: rec.scenes, frames: rec.frames,
      width: rec.width || 0, height: rec.height || 0
    };
  }

  function normalizeBackupRecord(raw) {
    if (!isObj(raw) || !raw.id || typeof raw.json !== 'string' || !raw.json) return null;
    if (raw.json.length > MAX_JSON_CHARS) return null;
    var sum = summarizePacked(raw.json);
    var ts = Number(raw.ts) || Number(raw.createdAt) || nowMs();
    return {
      id: String(raw.id), ts: ts, name: normalizeDocName(raw.name || sum.sceneName || 'Untitled'),
      note: String(raw.note || '').slice(0, 120), bytes: sum.bytes, scenes: sum.scenes, frames: sum.frames,
      docId: raw.docId ? String(raw.docId) : null, json: raw.json
    };
  }

  function backupMeta(rec) {
    if (!rec) return null;
    return { id: rec.id, ts: rec.ts, name: rec.name, note: rec.note, bytes: rec.bytes, scenes: rec.scenes, frames: rec.frames, docId: rec.docId || null };
  }

  function normalizeWorkspace(obj) {
    var errors = [];
    if (typeof obj === 'string') {
      try { obj = JSON.parse(obj); } catch (e) { return { ok: false, errors: ['invalid JSON: ' + errMsg(e)], docs: [], backups: [], currentId: null }; }
    }
    if (!isObj(obj)) return { ok: false, errors: ['workspace must be an object'], docs: [], backups: [], currentId: null };
    if (obj.format !== WORKSPACE_FORMAT) errors.push('format must be ' + WORKSPACE_FORMAT);
    if (Number(obj.formatVersion) !== WORKSPACE_VERSION) errors.push('unsupported formatVersion');
    var docs = [];
    var backups = [];
    if (!Array.isArray(obj.docs)) errors.push('docs must be an array');
    else {
      if (obj.docs.length > 200) errors.push('too many documents');
      obj.docs.slice(0, 200).forEach(function (r) {
        var d = normalizeDocRecord(r);
        if (d) docs.push(d); else errors.push('one document entry is invalid');
      });
    }
    if (obj.backups != null) {
      if (!Array.isArray(obj.backups)) errors.push('backups must be an array');
      else obj.backups.slice(0, 50).forEach(function (r) {
        var b = normalizeBackupRecord(r);
        if (b) backups.push(b); else errors.push('one backup entry is invalid');
      });
    }
    return { ok: errors.length === 0, errors: errors, docs: docs, backups: backups, currentId: obj.currentId ? String(obj.currentId) : null };
  }

  function buildWorkspaceExport(docs, backups, currentId, when) {
    var outDocs = [];
    (Array.isArray(docs) ? docs : []).forEach(function (r) {
      var d = normalizeDocRecord(r);
      if (d) outDocs.push(d);
    });
    var outBackups = [];
    (Array.isArray(backups) ? backups : []).forEach(function (r) {
      var b = normalizeBackupRecord(r);
      if (b) outBackups.push(b);
    });
    outBackups = Policy.pruneBackups(outBackups, MAX_BACKUPS).keep;
    return {
      format: WORKSPACE_FORMAT,
      formatVersion: WORKSPACE_VERSION,
      exportedAt: Number(when) || nowMs(),
      currentId: currentId ? String(currentId) : null,
      docs: outDocs,
      backups: outBackups
    };
  }

  function isCrashSession(prev) {
    return !!(isObj(prev) && prev.clean === false && prev.bootId);
  }

  function sessionSummary(prev, current) {
    var crash = isCrashSession(prev);
    return {
      crashed: crash,
      bootId: current && current.bootId || '',
      startedAt: current && current.startedAt || 0,
      prevStartedAt: prev && prev.startedAt || 0,
      prevLastActiveAt: prev && prev.lastActiveAt || 0,
      prevClean: prev ? prev.clean !== false : null,
      prevDirty: !!(prev && prev.dirty),
      prevDocId: prev && prev.docId || null
    };
  }

  /* ------------------------------------------------------------------ browser */

  var isBrowser = !!(root && root.document && root.window !== undefined);
  var state = {
    ready: false, busy: false, ticking: false,
    installPrompt: null, installAvailable: false, installed: false,
    registered: false, swReady: false, swError: '', swScope: '', updateReady: false, updateReg: null,
    offline: false, cacheInfo: { caches: [], entries: 0, cache: Policy ? Policy.CACHE_NAME : '' },
    docs: [], backups: [], currentDocId: null,
    session: null, crashed: false, prevSession: null,
    lastBackupAt: 0, lastAutoTickAt: 0, lastError: '', lastStatus: ''
  };
  var initPromise = null;
  var dbPromise = null;
  var tickTimer = null;
  var refreshTimer = null;
  var pendingShortcutAction = '';

  function readSession() {
    try { return JSON.parse(root.localStorage.getItem(SESSION_KEY) || 'null'); } catch (_) { return null; }
  }
  function writeSession() {
    try { if (state.session) root.localStorage.setItem(SESSION_KEY, JSON.stringify(state.session)); } catch (_) {}
  }
  function readCurrentDocId() {
    try { return root.localStorage.getItem(CURRENT_DOC_KEY) || ''; } catch (_) { return ''; }
  }
  function writeCurrentDocId(id) {
    try {
      if (id) root.localStorage.setItem(CURRENT_DOC_KEY, String(id));
      else root.localStorage.removeItem(CURRENT_DOC_KEY);
    } catch (_) {}
  }

  function environment() {
    var standaloneMedia = '';
    try {
      if (root.matchMedia && root.matchMedia('(display-mode: standalone)').matches) standaloneMedia = '(display-mode: standalone)';
      else if (root.matchMedia && root.matchMedia('(display-mode: minimal-ui)').matches) standaloneMedia = '(display-mode: minimal-ui)';
      else if (root.matchMedia && root.matchMedia('(display-mode: window-controls-overlay)').matches) standaloneMedia = '(display-mode: window-controls-overlay)';
    } catch (_) {}
    var standaloneFlag = false;
    try { standaloneFlag = root.navigator.standalone === true; } catch (_) {}
    var mode = detectDisplayMode({ standaloneMedia: standaloneMedia, standaloneFlag: standaloneFlag });
    var protocol = '';
    try { protocol = root.location.protocol; } catch (_) {}
    var host = '';
    try { host = root.location.hostname; } catch (_) {}
    var secure = false;
    try { secure = root.isSecureContext === true || protocol === 'https:' || host === 'localhost' || host === '127.0.0.1' || host === '::1'; } catch (_) {}
    var swSupported = false;
    try { swSupported = !!(root.navigator && 'serviceWorker' in root.navigator); } catch (_) {}
    var canRegister = swSupported && protocol !== 'file:' && secure;
    var canInstall = protocol !== 'file:' && secure;
    var ds = root.__desktopShell;
    var desktop = !!(ds && ds.isDesktop === true);
    return {
      protocol: protocol, host: host, secureContext: secure, standalone: isStandalone({ standaloneMedia: standaloneMedia, standaloneFlag: standaloneFlag }),
      displayMode: mode, online: !root.navigator || root.navigator.onLine !== false,
      serviceWorkerSupported: swSupported, canRegisterServiceWorker: canRegister, canInstall: canInstall,
      desktop: desktop, desktopPlatform: desktop ? String(ds.platform || '') : '',
      fileHandlerSupport: desktop || !!(root.launchQueue && typeof root.launchQueue.setConsumer === 'function'),
      standaloneMedia: standaloneMedia, host: host
    };
  }

  function refreshEnvironmentState() {
    var env = environment();
    state.offline = !env.online;
    return env;
  }

  /* ---- IndexedDB (separate DB from autosave so both can evolve independently) */
  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      var idb = root.indexedDB;
      if (!idb) { reject(new Error('IndexedDB is not available')); return; }
      var req;
      try { req = idb.open(DB_NAME, DB_VERSION); } catch (e) { reject(e); return; }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('docs')) db.createObjectStore('docs', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('backups')) db.createObjectStore('backups', { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('Could not open shell database')); };
      req.onblocked = function () { reject(new Error('Shell database upgrade blocked by another tab')); };
    });
    dbPromise.catch(function () { dbPromise = null; });
    return dbPromise;
  }

  function idbAll(store) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var out = [];
        var tx = db.transaction(store, 'readonly');
        var req = tx.objectStore(store).getAll();
        req.onsuccess = function () { out = req.result || []; };
        tx.oncomplete = function () { resolve(out); };
        tx.onerror = function () { reject(tx.error || req.error || new Error('read failed')); };
        tx.onabort = function () { reject(tx.error || new Error('read aborted')); };
      });
    });
  }
  function idbGet(store, key) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var out;
        var tx = db.transaction(store, 'readonly');
        var req = tx.objectStore(store).get(key);
        req.onsuccess = function () { out = req.result; };
        tx.oncomplete = function () { resolve(out); };
        tx.onerror = function () { reject(tx.error || req.error || new Error('get failed')); };
      });
    });
  }
  function idbPut(store, value) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).put(value);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error('write failed')); };
        tx.onabort = function () { reject(tx.error || new Error('write aborted')); };
      });
    });
  }
  function idbDelete(store, key) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).delete(key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error('delete failed')); };
      });
    });
  }
  function idbClear(store) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).clear();
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error('clear failed')); };
      });
    });
  }

  async function refreshWorkspaceFromDb() {
    try {
      var docs = (await idbAll('docs')).map(normalizeDocRecord).filter(Boolean);
      var backups = (await idbAll('backups')).map(normalizeBackupRecord).filter(Boolean);
      state.docs = Policy.sortDocs(docs);
      state.backups = Policy.pruneBackups(backups, MAX_BACKUPS).keep.slice().sort(function (a, b) { return b.ts - a.ts; });
      var cur = readCurrentDocId();
      if (cur && !state.docs.some(function (d) { return d.id === cur; })) { cur = ''; writeCurrentDocId(''); }
      state.currentDocId = cur || null;
      state.lastBackupAt = state.backups.length ? state.backups[0].ts : 0;
      return { docs: state.docs, backups: state.backups };
    } catch (e) {
      state.lastError = errMsg(e);
      return { docs: state.docs, backups: state.backups };
    }
  }

  function setCurrentDocId(id) {
    state.currentDocId = id ? String(id) : null;
    writeCurrentDocId(state.currentDocId);
    try { if (state.session) { state.session.docId = state.currentDocId; writeSession(); } } catch (_) {}
  }

  async function packProject() {
    try {
      if (typeof root.packAsync === 'function') {
        var p = await root.packAsync();
        return p && typeof p === 'object' ? p : null;
      }
    } catch (e) { state.lastError = errMsg(e); }
    return null;
  }

  async function waitForIdle(maxMs) {
    var started = nowMs();
    while (state.busy && (nowMs() - started) < (maxMs || 6000)) await delay(40);
    return !state.busy;
  }

  async function saveCurrentDoc(opts) {
    opts = opts || {};
    var ownsBusy = false;
    if (!opts._nested && state.busy) await waitForIdle(6000);
    if (state.busy) {
      if (!opts._nested) return { ok: false, error: 'Another workspace operation is running' };
    } else {
      state.busy = true;
      ownsBusy = true;
    }
    try {
      var packed = await packProject();
      if (!packed) return { ok: false, error: 'Project data is not available yet' };
      var json = JSON.stringify(packed);
      if (json.length > MAX_JSON_CHARS) return { ok: false, error: 'Project is too large for the browser workspace' };
      var sum = summarizePacked(json);
      var now = nowMs();
      var existing = null;
      if (opts.id) existing = await idbGet('docs', String(opts.id));
      else if (opts.new !== true && state.currentDocId) existing = await idbGet('docs', state.currentDocId);
      var rec;
      if (existing) {
        var old = normalizeDocRecord(existing);
        rec = {
          id: old ? old.id : String(existing.id), name: old ? old.name : normalizeDocName(existing.name),
          createdAt: old ? old.createdAt : (Number(existing.createdAt) || now), updatedAt: now,
          bytes: sum.bytes, scenes: sum.scenes, frames: sum.frames, width: sum.width, height: sum.height, json: json,
          docId: old && old.docId ? old.docId : undefined
        };
      } else {
        var names = state.docs.map(function (d) { return d.name; });
        var base = opts.name || sum.sceneName || 'Untitled';
        rec = {
          id: randId('doc_'), name: Policy.uniqueName(base, names, NAME_MAX), createdAt: now, updatedAt: now,
          bytes: sum.bytes, scenes: sum.scenes, frames: sum.frames, width: sum.width, height: sum.height, json: json
        };
      }
      if (rec.docId === undefined) delete rec.docId;
      await idbPut('docs', rec);
      await refreshWorkspaceFromDb();
      if (opts.makeCurrent !== false) setCurrentDocId(rec.id);
      state.lastError = '';
      refreshShellUI();
      if (!opts.silent) setShellStatus((existing ? 'Saved document "' : 'Saved new document "') + rec.name + '" (' + Policy.formatBytes(rec.bytes) + ').', false);
      return { ok: true, created: !existing, doc: docMeta(rec) };
    } catch (e) {
      state.lastError = errMsg(e);
      if (!opts.silent) setShellStatus('Save document failed: ' + state.lastError, true);
      return { ok: false, error: state.lastError };
    } finally {
      if (ownsBusy) state.busy = false;
    }
  }

  async function openProjectText(text, name) {
    var fname = normalizeDocName(name || 'project') + '.flipbook.json';
    try {
      var FileCtor = root.File;
      if (typeof FileCtor !== 'function') return { ok: false, error: 'File API is not available' };
      var file = new FileCtor([String(text == null ? '' : text)], fname, { type: 'application/json' });
      return await openProjectFile(file);
    } catch (e) {
      state.lastError = errMsg(e);
      return { ok: false, error: state.lastError };
    }
  }

  async function openProjectFile(file) {
    if (!file) return { ok: false, error: 'No file provided' };
    try {
      if (typeof root.__openProjectFile === 'function') {
        await root.__openProjectFile(file);
      } else {
        var input = root.document && root.document.getElementById('pif');
        if (!input) return { ok: false, error: 'Project open input is not available' };
        var dt = new root.DataTransfer();
        dt.items.add(file);
        input.files = dt.files;
        input.dispatchEvent(new root.Event('change', { bubbles: true }));
        await delay(300);
      }
      var info = root.document && root.document.getElementById('info');
      var infoText = info ? String(info.textContent || '') : '';
      var opened = /Project opened/i.test(infoText);
      if (opened) {
        state.lastError = '';
        return { ok: true, name: file.name || '', message: infoText };
      }
      return { ok: false, error: infoText || 'Could not open project file' };
    } catch (e) {
      state.lastError = errMsg(e);
      return { ok: false, error: state.lastError };
    }
  }

  async function switchDoc(id) {
    if (!id) return { ok: false, error: 'No document selected' };
    if (state.busy && !(await waitForIdle(6000))) return { ok: false, error: 'Another workspace operation is running' };
    state.busy = true;
    try {
      var rec = normalizeDocRecord(await idbGet('docs', String(id)));
      if (!rec) return { ok: false, error: 'Saved document not found' };
      // Keep unsaved current edits before replacing the editor contents.
      try {
        var ast = root.__autosaveState && root.__autosaveState();
        if (state.currentDocId && state.currentDocId !== rec.id && ast && ast.dirty) await saveCurrentDoc({ new: false, silent: true, _nested: true });
      } catch (_) {}
      var res = await openProjectText(rec.json, rec.name);
      if (!res.ok) { setShellStatus('Could not open document "' + rec.name + '": ' + (res.error || 'invalid project'), true); return res; }
      setCurrentDocId(rec.id);
      await refreshWorkspaceFromDb();
      state.lastError = '';
      setShellStatus('Opened document "' + rec.name + '".', false);
      refreshShellUI();
      return { ok: true, doc: docMeta(rec) };
    } catch (e) {
      state.lastError = errMsg(e);
      setShellStatus('Open document failed: ' + state.lastError, true);
      return { ok: false, error: state.lastError };
    } finally { state.busy = false; }
  }

  async function newDoc(name) {
    if (state.busy && !(await waitForIdle(6000))) return { ok: false, error: 'Another workspace operation is running' };
    state.busy = true;
    try {
      // Save the outgoing project as a document first so New never loses it.
      var cur = await saveCurrentDoc({ new: false, silent: true, _nested: true });
      if (!cur.ok) return cur;
      var nw = root.document && root.document.getElementById('nw');
      if (!nw) return { ok: false, error: 'New project button not available' };
      if (nw.dataset.a !== '1') nw.click();
      if (nw.dataset.a === '1') nw.click();
      await delay(80);
      var packed = await packProject();
      if (!packed) return { ok: false, error: 'Could not create blank project' };
      var json = JSON.stringify(packed);
      var sum = summarizePacked(json);
      var now = nowMs();
      var names = state.docs.map(function (d) { return d.name; });
      var rec = {
        id: randId('doc_'), name: Policy.uniqueName(name || sum.sceneName || 'Untitled', names, NAME_MAX),
        createdAt: now, updatedAt: now, bytes: sum.bytes, scenes: sum.scenes, frames: sum.frames,
        width: sum.width, height: sum.height, json: json
      };
      await idbPut('docs', rec);
      await refreshWorkspaceFromDb();
      setCurrentDocId(rec.id);
      state.lastError = '';
      setShellStatus('Created new document "' + rec.name + '". The previous project was kept in Workspace documents.', false);
      refreshShellUI();
      return { ok: true, doc: docMeta(rec) };
    } catch (e) {
      state.lastError = errMsg(e);
      setShellStatus('New document failed: ' + state.lastError, true);
      return { ok: false, error: state.lastError };
    } finally { state.busy = false; }
  }

  async function currentSceneName() {
    try {
      var p = await packProject();
      var s = p && Array.isArray(p.scenes) && p.scenes[p.si || 0] ? p.scenes[p.si || 0].n : '';
      return s ? normalizeDocName(s) : '';
    } catch (_) { return ''; }
  }

  async function deleteDoc(id) {
    if (!id) return { ok: false, error: 'No document selected' };
    try {
      await idbDelete('docs', String(id));
      if (state.currentDocId === String(id)) setCurrentDocId(null);
      await refreshWorkspaceFromDb();
      setShellStatus('Deleted document from workspace.', false);
      refreshShellUI();
      return { ok: true };
    } catch (e) {
      state.lastError = errMsg(e);
      return { ok: false, error: state.lastError };
    }
  }

  /* ---- backups + crash recovery */
  async function backupNow(opts) {
    opts = opts || {};
    if (!opts.force && state.lastBackupAt && (nowMs() - state.lastBackupAt) < 12000) {
      return { ok: false, skipped: true, reason: 'recent-backup' };
    }
    if (state.busy && !opts.force) return { ok: false, skipped: true, reason: 'busy' };
    try {
      var packed = await packProject();
      if (!packed) return { ok: false, error: 'Project data is not available yet' };
      var json = JSON.stringify(packed);
      if (json.length > MAX_JSON_CHARS) return { ok: false, error: 'Project is too large for a backup snapshot' };
      var now = nowMs();
      var sum = summarizePacked(json);
      var rec = {
        id: randId('bk_'), ts: now, name: normalizeDocName(sum.sceneName || await currentSceneName() || 'Untitled'),
        note: String(opts.note == null ? '' : opts.note).slice(0, 120), bytes: sum.bytes,
        scenes: sum.scenes, frames: sum.frames, docId: state.currentDocId || null, json: json
      };
      await idbPut('backups', rec);
      var all = (await idbAll('backups')).map(normalizeBackupRecord).filter(Boolean);
      var pr = Policy.pruneBackups(all, MAX_BACKUPS);
      for (var i = 0; i < pr.remove.length; i++) {
        try { await idbDelete('backups', pr.remove[i].id); } catch (_) {}
      }
      await refreshWorkspaceFromDb();
      state.lastError = '';
      refreshShellUI();
      if (!opts.silent) setShellStatus('Backup saved (' + Policy.formatBytes(rec.bytes) + ', ' + pr.keep.length + '/' + MAX_BACKUPS + ' kept).', false);
      return { ok: true, backup: backupMeta(rec), kept: pr.keep.map(backupMeta) };
    } catch (e) {
      state.lastError = errMsg(e);
      if (!opts.silent) setShellStatus('Backup failed: ' + state.lastError, true);
      return { ok: false, error: state.lastError };
    }
  }

  async function restoreBackup(id) {
    if (!id) return { ok: false, error: 'No backup selected' };
    if (state.busy && !(await waitForIdle(6000))) return { ok: false, error: 'Another workspace operation is running' };
    state.busy = true;
    try {
      var rec = normalizeBackupRecord(await idbGet('backups', String(id)));
      if (!rec) return { ok: false, error: 'Backup snapshot not found' };
      var res = await openProjectText(rec.json, rec.name + ' (backup)');
      if (!res.ok) { setShellStatus('Restore failed: ' + (res.error || 'invalid backup data'), true); return res; }
      if (rec.docId) {
        var existing = await idbGet('docs', rec.docId);
        if (existing) setCurrentDocId(rec.docId);
      }
      state.lastError = '';
      setShellStatus('Restored backup from ' + new Date(rec.ts).toLocaleString() + (rec.note ? ' (' + rec.note + ')' : '') + '.', false);
      refreshShellUI();
      return { ok: true, backup: backupMeta(rec) };
    } catch (e) {
      state.lastError = errMsg(e);
      return { ok: false, error: state.lastError };
    } finally { state.busy = false; }
  }

  /* ---- workspace import/export */
  async function exportWorkspace() {
    try {
      var docs = await idbAll('docs');
      var backups = await idbAll('backups');
      var ws = buildWorkspaceExport(docs, backups, state.currentDocId, nowMs());
      return { ok: true, workspace: ws, json: JSON.stringify(ws) };
    } catch (e) { return { ok: false, error: errMsg(e) }; }
  }

  async function importWorkspace(input, opts) {
    opts = opts || {};
    if (!opts.keepExisting && state.busy && !(await waitForIdle(6000))) return { ok: false, error: 'Another workspace operation is running' };
    var ownsBusy = false;
    if (!opts.keepExisting && !state.busy) { state.busy = true; ownsBusy = true; }
    try {
      var parsed = normalizeWorkspace(input);
      if (!parsed.ok) return { ok: false, error: parsed.errors.join('; '), errors: parsed.errors };
      var incoming = parsed.docs;
      var existing = (await idbAll('docs')).map(normalizeDocRecord).filter(Boolean);
      var existingNames = existing.map(function (d) { return d.name; });
      var existingIds = Object.create(null);
      existing.forEach(function (d) { existingIds[d.id] = 1; });
      var room = Math.max(0, MAX_DOCS - existing.length);
      var accepted = incoming.slice(0, room);
      if (opts.replace === true && !opts.keepExisting) {
        await idbClear('docs');
        await idbClear('backups');
        existing = []; existingNames = []; existingIds = Object.create(null);
        accepted = incoming.slice(0, MAX_DOCS);
      }
      var added = 0;
      var activeId = null;
      for (var i = 0; i < accepted.length; i++) {
        var d = accepted[i];
        var rec = Object.assign({}, d);
        if (existingIds[rec.id]) rec.id = randId('doc_');
        rec.name = Policy.uniqueName(rec.name, existingNames, NAME_MAX);
        existingNames.push(rec.name);
        existingIds[rec.id] = 1;
        await idbPut('docs', rec);
        added++;
        if (!activeId && parsed.currentId && d.id === parsed.currentId) activeId = rec.id;
      }
      var backupsAdded = 0;
      if (parsed.backups.length) {
        var curBackups = (await idbAll('backups')).map(normalizeBackupRecord).filter(Boolean);
        parsed.backups.forEach(function (b) { curBackups.push(b); });
        var pr = Policy.pruneBackups(curBackups, MAX_BACKUPS);
        for (var j = 0; j < parsed.backups.length; j++) {
          var b = parsed.backups[j];
          await idbPut('backups', b);
          backupsAdded++;
        }
        for (var k = 0; k < pr.remove.length; k++) {
          try { await idbDelete('backups', pr.remove[k].id); } catch (_) {}
        }
      }
      await refreshWorkspaceFromDb();
      if (activeId && !state.currentDocId) setCurrentDocId(activeId);
      setShellStatus('Imported ' + added + ' document(s)' + (accepted.length < incoming.length ? ' (' + (incoming.length - accepted.length) + ' skipped: workspace limit ' + MAX_DOCS + ')' : '') + ' and ' + backupsAdded + ' backup(s).', false);
      refreshShellUI();
      return { ok: true, importedDocs: added, skippedDocs: incoming.length - accepted.length, importedBackups: backupsAdded };
    } catch (e) {
      return { ok: false, error: errMsg(e) };
    } finally {
      if (ownsBusy) state.busy = false;
    }
  }

  /* ---- PWA install / service worker */
  function swMessage(msg, timeoutMs) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve({ ok: false, error: 'Service worker message timed out' }); } }, timeoutMs || 20000);
      function finish(v) { if (done) return; done = true; clearTimeout(timer); resolve(v); }
      Promise.race([
        root.navigator.serviceWorker.ready,
        delay(15000).then(function () { return null; })
      ]).then(function (reg) {
        var target = (reg && reg.active) || root.navigator.serviceWorker.controller;
        if (!target) { finish({ ok: false, error: 'Service worker is not active yet' }); return; }
        var mc = new root.MessageChannel();
        mc.port1.onmessage = function (ev) { finish(ev.data || { ok: false, error: 'Empty reply from service worker' }); };
        try { target.postMessage(msg, [mc.port2]); }
        catch (e) { finish({ ok: false, error: errMsg(e) }); }
      }).catch(function (e) { finish({ ok: false, error: errMsg(e) }); });
    });
  }

  async function refreshCacheStatus() {
    var info = { caches: [], entries: 0, cache: Policy ? Policy.CACHE_NAME : '', supported: false };
    try {
      if (root.caches && typeof root.caches.keys === 'function') {
        info.supported = true;
        var keys = await root.caches.keys();
        for (var i = 0; i < keys.length; i++) {
          if (!Policy.isShellCacheName(keys[i])) continue;
          var n = 0;
          try { n = (await (await root.caches.open(keys[i])).keys()).length; } catch (_) {}
          info.caches.push({ name: keys[i], entries: n });
          info.entries += n;
        }
      }
    } catch (_) {}
    state.cacheInfo = info;
    return info;
  }

  async function registerServiceWorker() {
    var env = refreshEnvironmentState();
    if (!env.canRegisterServiceWorker) {
      state.swError = env.protocol === 'file:' ? 'PWA install/service worker requires http(s) (file:// runs local-only)' : 'Service workers require HTTPS or localhost';
      return { ok: false, reason: env.protocol === 'file:' ? 'file-protocol' : 'insecure-context', message: state.swError };
    }
    if (state.registered) return { ok: true, already: true, scope: state.swScope };
    try {
      var reg = await root.navigator.serviceWorker.register('./sw.js', { scope: './' });
      state.registered = true;
      state.swScope = reg.scope || '';
      state.updateReg = reg;
      state.swError = '';
      if (reg.waiting) state.updateReady = true;
      if (reg.installing) watchInstalling(reg, reg.installing);
      try {
        reg.addEventListener('updatefound', function () {
          if (reg.installing) watchInstalling(reg, reg.installing);
        });
      } catch (_) {}
      if (root.navigator.serviceWorker.ready && typeof root.navigator.serviceWorker.ready.then === 'function') {
        root.navigator.serviceWorker.ready.then(function () {
          state.swReady = true;
          refreshCacheStatus().then(refreshShellUI);
          refreshShellUI();
        }).catch(function () {});
      }
      refreshShellUI();
      return { ok: true, scope: state.swScope, ready: !!reg.active };
    } catch (e) {
      state.swError = errMsg(e);
      state.registered = false;
      refreshShellUI();
      return { ok: false, reason: 'register-failed', message: state.swError };
    }
  }

  function watchInstalling(reg, worker) {
    try {
      worker.addEventListener('statechange', function () {
        if (worker.state === 'installed' && reg.waiting && root.navigator.serviceWorker.controller) {
          state.updateReady = true;
          refreshShellUI();
        }
        if (worker.state === 'activated') {
          state.swReady = true;
          refreshCacheStatus().then(refreshShellUI);
        }
      });
    } catch (_) {}
  }

  async function prepareOffline() {
    var env = refreshEnvironmentState();
    if (!env.canRegisterServiceWorker) {
      var msg = env.protocol === 'file:' ? 'Offline caching is only available over http(s) or an installed PWA (file:// pages stay local).' : 'Offline caching requires HTTPS or localhost.';
      setShellStatus(msg, true);
      return { ok: false, reason: env.protocol === 'file:' ? 'file-protocol' : 'insecure-context', message: msg };
    }
    var reg = await registerServiceWorker();
    if (!reg.ok) { setShellStatus('Offline cache failed: ' + (reg.message || 'service worker unavailable'), true); return reg; }
    var base = root.location.href;
    var extras = (Policy.CORE_FILES || []).map(function (rel) { try { return new root.URL(rel, base).href; } catch (_) { return ''; } }).filter(Boolean);
    var urls = Policy.parseAssetUrls(root.document.documentElement.outerHTML, base, extras);
    setShellStatus('Caching ' + urls.length + ' app shell files for offline use...', false);
    var res = await swMessage({ type: 'CACHE_URLS', urls: urls }, 45000);
    if (res && res.ok) {
      state.swReady = true;
      await refreshCacheStatus();
      setShellStatus('Offline cache ready (' + (res.added || urls.length) + ' files cached, ' + state.cacheInfo.entries + ' total shell entries).', false);
    } else {
      setShellStatus('Offline cache failed: ' + ((res && res.error) || 'no response'), true);
    }
    refreshShellUI();
    return res;
  }

  async function applyUpdate() {
    try {
      var reg = state.updateReg;
      if (reg && reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      else await swMessage({ type: 'SKIP_WAITING' }, 5000);
      root.location.reload();
      return { ok: true };
    } catch (e) { return { ok: false, error: errMsg(e) }; }
  }

  async function installApp() {
    if (state.installPrompt) {
      var ev = state.installPrompt;
      state.installPrompt = null;
      state.installAvailable = false;
      try {
        ev.prompt();
        var choice = await ev.userChoice;
        var accepted = !!(choice && choice.outcome === 'accepted');
        if (accepted) state.installed = true;
        setShellStatus(accepted ? 'App installed.' : 'Install was dismissed. Use the browser menu > Install app when ready.', !accepted);
        refreshShellUI();
        return { ok: accepted, outcome: choice && choice.outcome || 'dismissed' };
      } catch (e) {
        return { ok: false, error: errMsg(e) };
      }
    }
    var env = refreshEnvironmentState();
    var msg;
    if (env.protocol === 'file:') msg = 'Opened from a file. Serve over https (or localhost) to install as an app; file:// still works as a local shell.';
    else if (env.standalone) msg = 'Already running as an installed/standalone app.';
    else msg = 'Install prompt is not available yet. Use the browser menu > Install app (or Add to Home Screen on mobile).';
    setShellStatus(msg, !env.standalone && env.protocol !== 'file:');
    return { ok: false, reason: env.standalone ? 'already-standalone' : 'prompt-unavailable', message: msg };
  }

  function setupDesktopShell() {
    try {
      var ds = root.__desktopShell;
      if (!ds || ds.isDesktop !== true || state.desktopWired) return;
      state.desktopWired = true;
      if (typeof ds.onOpenProject === 'function') {
        ds.onOpenProject(function (payload) {
          if (!payload || typeof payload.text !== 'string') return;
          openProjectText(payload.text, payload.name || 'project.flipbook.json').then(function (r) {
            if (r && r.ok) setShellStatus('Opened ' + (payload.name || 'project') + ' from the desktop file association.', false);
            else if (r) setShellStatus('Could not open ' + (payload.name || 'project') + ': ' + (r.error || 'invalid project'), true);
            refreshShellUI();
          });
        });
      }
    } catch (_) {}
  }

  function setupLaunchQueue() {
    try {
      if (!root.launchQueue || typeof root.launchQueue.setConsumer !== 'function') return;
      root.launchQueue.setConsumer(async function (params) {
        var files = (params && Array.isArray(params.files)) ? params.files : [];
        for (var i = 0; i < files.length; i++) {
          try {
            var f = await files[i].getFile();
            await openProjectFile(f);
            if (f.name) {
              setShellStatus('Opened ' + f.name + ' from the system file association.', false);
              refreshShellUI();
            }
            break;
          } catch (e) { setShellStatus('Could not open associated file: ' + errMsg(e), true); }
        }
      });
    } catch (_) {}
  }

  function setupShortcutAction() {
    try {
      var q = new root.URLSearchParams(root.location.search || '');
      var act = q.get('shellAction') || '';
      if (act === 'new' || act === 'open' || act === 'workspace') pendingShortcutAction = act;
      if (pendingShortcutAction) {
        try { root.history.replaceState(null, '', root.location.pathname + root.location.hash); } catch (_) {}
      }
    } catch (_) {}
  }

  async function runShortcutAction() {
    var act = pendingShortcutAction;
    pendingShortcutAction = '';
    if (!act) return;
    if (act === 'workspace') {
      var p = root.document.getElementById('shellPanel');
      if (p) { p.open = true; if (p.scrollIntoView) p.scrollIntoView({ block: 'nearest' }); }
    } else if (act === 'new') {
      await newDoc('Untitled');
    } else if (act === 'open') {
      var pop = root.document.getElementById('pop');
      if (pop) pop.click();
      setShellStatus('Use Open project to choose a .flipbook.json file, or drag a project onto the window.', false);
    }
  }

  /* ---- automatic doc sync / backups / crash marker */
  async function autoTick(opts) {
    opts = opts || {};
    if (state.ticking || !state.ready) return { ok: false, skipped: true, reason: !state.ready ? 'not-ready' : 'busy' };
    state.ticking = true;
    state.lastAutoTickAt = nowMs();
    try {
      var st = null;
      try { st = typeof root.__autosaveState === 'function' ? root.__autosaveState() : null; } catch (_) {}
      var dirty = !!(st && st.dirty);
      if (state.session) {
        state.session.lastActiveAt = nowMs();
        state.session.dirty = dirty;
        state.session.clean = !dirty;
        state.session.docId = state.currentDocId || null;
        writeSession();
      }
      var savedDoc = null;
      if (dirty && state.currentDocId && !state.busy) {
        var r = await saveCurrentDoc({ new: false, silent: true });
        if (r.ok) savedDoc = r.doc;
      }
      var backup = null;
      if (dirty && (nowMs() - state.lastBackupAt) >= AUTO_BACKUP_MS && !state.busy) {
        backup = await backupNow({ force: true, silent: true, note: 'Auto crash backup' });
      }
      return { ok: true, dirty: dirty, savedDoc: savedDoc, backup: backup && backup.ok ? backup.backup : null, autosave: st };
    } catch (e) {
      state.lastError = errMsg(e);
      return { ok: false, error: state.lastError };
    } finally { state.ticking = false; }
  }

  function initSession() {
    var prev = readSession();
    var now = nowMs();
    state.prevSession = prev;
    state.crashed = isCrashSession(prev);
    state.session = {
      bootId: randId('boot_'),
      startedAt: now, lastActiveAt: now, clean: false, dirty: false,
      docId: readCurrentDocId() || null,
      crashRecovered: state.crashed,
      prevStartedAt: prev && prev.startedAt || 0
    };
    writeSession();
  }

  function getRecoveryInfo() {
    return {
      crashed: state.crashed,
      session: state.session ? Object.assign({}, state.session) : null,
      previous: state.prevSession ? Object.assign({}, state.prevSession) : null,
      backupCount: state.backups.length,
      backups: state.backups.map(backupMeta),
      lastBackupAt: state.lastBackupAt,
      currentDocId: state.currentDocId,
      autoBackupMs: AUTO_BACKUP_MS,
      autoTickMs: AUTO_TICK_MS,
      maxBackups: MAX_BACKUPS
    };
  }

  /* ---- UI */
  function setShellStatus(msg, isError) {
    state.lastStatus = String(msg || '');
    var el = root.document && root.document.getElementById('shellStatus');
    if (el) {
      el.textContent = state.lastStatus;
      el.style.color = isError ? '#ff8a80' : 'var(--mu)';
      el.dataset.kind = isError ? 'error' : 'ok';
    }
  }

  function fmtTime(t) {
    try { return new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (_) { return String(t || ''); }
  }

  function buildShellPanel() {
    var doc = root.document;
    if (!doc || doc.getElementById('shellPanel')) return doc && doc.getElementById('shellPanel');
    var side = doc.getElementById('side');
    if (!side) return null;
    var p = doc.createElement('details');
    p.id = 'shellPanel';
    p.style.marginTop = '8px';
    p.innerHTML = ''
      + '<summary style="cursor:pointer;font-weight:600">App, Workspace &amp; Recovery (queue 56)</summary>'
      + '<div id="shellEnvLine" style="color:var(--mu);font-size:11px;margin-top:4px"></div>'
      + '<div id="shellCacheLine" style="color:var(--mu);font-size:11px;margin-top:2px"></div>'
      + '<div id="shellRecoveryLine" style="color:var(--mu);font-size:11px;margin-top:2px"></div>'
      + '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px">'
      + '<button id="shellInstallBtn" type="button">Install / Add to Home Screen</button>'
      + '<button id="shellOfflineBtn" type="button">Prepare offline cache</button>'
      + '<button id="shellRefreshBtn" type="button">Refresh</button>'
      + '<button id="shellUpdateBtn" type="button" hidden="">Reload for update</button>'
      + '</div>'
      + '<div style="font-weight:600;font-size:11px;margin-top:8px">Workspace documents</div>'
      + '<select id="shellDocSel" style="width:100%;margin-top:2px" aria-label="Workspace document"></select>'
      + '<input id="shellDocName" type="text" maxlength="80" placeholder="Document name" style="width:100%;margin-top:4px" aria-label="Document name"/>'
      + '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px">'
      + '<button id="shellDocSave" type="button">Save current</button>'
      + '<button id="shellDocSaveAs" type="button">Save copy</button>'
      + '<button id="shellDocNew" type="button">New doc</button>'
      + '<button id="shellDocOpen" type="button">Open</button>'
      + '<button id="shellDocDelete" type="button">Delete</button>'
      + '</div>'
      + '<div style="font-weight:600;font-size:11px;margin-top:8px">Crash backups (last 3 kept)</div>'
      + '<select id="shellBackupSel" style="width:100%;margin-top:2px" aria-label="Backup snapshot"></select>'
      + '<input id="shellBackupNote" type="text" maxlength="120" placeholder="Backup note (optional)" style="width:100%;margin-top:4px" aria-label="Backup note"/>'
      + '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px">'
      + '<button id="shellBackupNow" type="button">Backup now</button>'
      + '<button id="shellBackupRestore" type="button">Restore backup</button>'
      + '</div>'
      + '<div style="font-weight:600;font-size:11px;margin-top:8px">Workspace archive</div>'
      + '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px">'
      + '<button id="shellWsExport" type="button">Export workspace</button>'
      + '<button id="shellWsImportBtn" type="button">Import workspace</button>'
      + '<input id="shellWsFile" type="file" accept=".json,application/json" hidden=""/>'
      + '</div>'
      + '<div id="shellStatus" style="color:var(--mu);font-size:11px;margin-top:4px"></div>';
    var ext = doc.getElementById('extPanel');
    if (ext && ext.parentNode === side) side.insertBefore(p, ext.nextSibling);
    else side.appendChild(p);
    return p;
  }

  function refreshShellUI() {
    var doc = root.document;
    if (!doc || !doc.getElementById('shellPanel')) return;
    var env = refreshEnvironmentState();
    var envLine = doc.getElementById('shellEnvLine');
    if (envLine) {
      var mode = env.desktop ? ('desktop shell (Electron' + (env.desktopPlatform ? ' / ' + env.desktopPlatform : '') + ')') : (env.standalone ? 'installed/standalone' : 'browser tab');
      var sw;
      if (state.registered) sw = state.swReady ? 'ready' : 'registered (activating)';
      else sw = state.swError ? ('not active - ' + state.swError) : 'not registered';
      envLine.textContent = 'Mode: ' + mode + ' (display-mode: ' + env.displayMode + ') | Network: ' + (env.online ? 'online' : 'offline') + ' | Service worker: ' + sw;
    }
    var cacheLine = doc.getElementById('shellCacheLine');
    if (cacheLine) {
      var ci = state.cacheInfo || { entries: 0, caches: [] };
      cacheLine.textContent = 'Offline shell cache: ' + (ci.entries || 0) + ' entries' + (ci.caches && ci.caches.length ? (' in ' + ci.caches.map(function (c) { return c.name + ' (' + c.entries + ')'; }).join(', ')) : (env.canRegisterServiceWorker ? '' : ' (not available on this protocol)')) + ' | File handlers: ' + (env.fileHandlerSupport ? 'supported' : 'not exposed in this browser');
    }
    var recLine = doc.getElementById('shellRecoveryLine');
    if (recLine) {
      recLine.textContent = 'Crash recovery: ' + (state.crashed ? 'previous session ended unexpectedly - autosave/latest backup offered below' : 'no crash detected')
        + ' | Documents: ' + state.docs.length + ' | Backups: ' + state.backups.length
        + (state.lastBackupAt ? ' (last ' + fmtTime(state.lastBackupAt) + ')' : '');
      recLine.style.color = state.crashed ? '#ffb86b' : 'var(--mu)';
    }
    var installBtn = doc.getElementById('shellInstallBtn');
    if (installBtn) installBtn.textContent = state.installPrompt ? 'Install app' : (env.standalone ? 'Installed (standalone)' : 'Install / Add to Home Screen');
    var updateBtn = doc.getElementById('shellUpdateBtn');
    if (updateBtn) updateBtn.hidden = !state.updateReady;

    var docSel = doc.getElementById('shellDocSel');
    if (docSel) {
      var prevDoc = docSel.value || state.currentDocId || '';
      docSel.innerHTML = '';
      if (!state.docs.length) {
        var oe = doc.createElement('option'); oe.value = ''; oe.textContent = '(no saved documents)'; docSel.appendChild(oe);
      } else {
        state.docs.forEach(function (d) {
          var o = doc.createElement('option');
          o.value = d.id;
          o.textContent = d.name + (d.id === state.currentDocId ? ' [active]' : '') + ' - ' + fmtTime(d.updatedAt) + ' - ' + d.frames + ' frames/' + d.scenes + ' scenes - ' + Policy.formatBytes(d.bytes);
          docSel.appendChild(o);
        });
        if (prevDoc && state.docs.some(function (d) { return d.id === prevDoc; })) docSel.value = prevDoc;
        else if (state.currentDocId) docSel.value = state.currentDocId;
      }
    }
    var nameEl = doc.getElementById('shellDocName');
    if (nameEl && !nameEl.value) {
      var cur = state.docs.filter(function (d) { return d.id === state.currentDocId; })[0];
      nameEl.placeholder = cur ? ('Name for copy/new (current: ' + cur.name + ')') : 'Document name';
    }

    var bakSel = doc.getElementById('shellBackupSel');
    if (bakSel) {
      var prevBak = bakSel.value;
      bakSel.innerHTML = '';
      if (!state.backups.length) {
        var obe = doc.createElement('option'); obe.value = ''; obe.textContent = '(no backups yet)'; bakSel.appendChild(obe);
      } else {
        state.backups.forEach(function (b) {
          var o = doc.createElement('option');
          o.value = b.id;
          o.textContent = fmtTime(b.ts) + ' - ' + b.name + ' - ' + b.frames + ' frames - ' + Policy.formatBytes(b.bytes) + (b.note ? ' - ' + b.note : '');
          bakSel.appendChild(o);
        });
        if (prevBak && state.backups.some(function (b) { return b.id === prevBak; })) bakSel.value = prevBak;
      }
    }
  }

  function bindShellPanel() {
    var doc = root.document;
    if (!doc) return;
    function on(id, ev, fn) {
      var el = doc.getElementById(id);
      if (!el || el.dataset.shellBound === '1') return;
      el.dataset.shellBound = '1';
      el.addEventListener(ev, fn);
    }
    on('shellRefreshBtn', 'click', async function () {
      await refreshWorkspaceFromDb();
      await refreshCacheStatus();
      refreshShellUI();
      setShellStatus('Shell status refreshed.', false);
    });
    on('shellInstallBtn', 'click', function () { installApp(); });
    on('shellOfflineBtn', 'click', function () { prepareOffline(); });
    on('shellUpdateBtn', 'click', function () { applyUpdate(); });
    on('shellDocSave', 'click', async function () {
      var sel = doc.getElementById('shellDocSel');
      if (state.currentDocId) {
        var r = await saveCurrentDoc({ new: false });
        if (!r.ok) setShellStatus('Save current failed: ' + (r.error || ''), true);
      } else {
        var nm = doc.getElementById('shellDocName');
        var r2 = await saveCurrentDoc({ new: true, name: (nm && nm.value.trim()) || '' });
        if (!r2.ok) setShellStatus('Save current failed: ' + (r2.error || ''), true);
      }
    });
    on('shellDocSaveAs', 'click', async function () {
      var nm = doc.getElementById('shellDocName');
      var r = await saveCurrentDoc({ new: true, name: (nm && nm.value.trim()) || '' });
      if (r.ok && nm) nm.value = '';
    });
    on('shellDocNew', 'click', async function () {
      var nm = doc.getElementById('shellDocName');
      var r = await newDoc((nm && nm.value.trim()) || 'Untitled');
      if (r.ok && nm) nm.value = '';
    });
    on('shellDocOpen', 'click', async function () {
      var sel = doc.getElementById('shellDocSel');
      if (!sel || !sel.value) { setShellStatus('Choose a saved document to open.', true); return; }
      await switchDoc(sel.value);
    });
    on('shellDocDelete', 'click', async function () {
      var sel = doc.getElementById('shellDocSel');
      if (!sel || !sel.value) { setShellStatus('Choose a saved document to delete.', true); return; }
      var cur = sel.value;
      await deleteDoc(cur);
      if (doc.getElementById('shellDocSel')) doc.getElementById('shellDocSel').value = '';
    });
    on('shellBackupNow', 'click', async function () {
      var note = doc.getElementById('shellBackupNote');
      var r = await backupNow({ force: true, note: (note && note.value.trim()) || '' });
      if (r.ok && note) note.value = '';
      else if (!r.ok && r.error) setShellStatus('Backup failed: ' + r.error, true);
    });
    on('shellBackupRestore', 'click', async function () {
      var sel = doc.getElementById('shellBackupSel');
      if (!sel || !sel.value) { setShellStatus('Choose a backup to restore.', true); return; }
      await restoreBackup(sel.value);
    });
    on('shellWsExport', 'click', async function () {
      var res = await exportWorkspace();
      if (!res.ok) { setShellStatus('Workspace export failed: ' + (res.error || ''), true); return; }
      var stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      downloadText('flipbook-workspace-' + stamp + '.json', res.json);
      setShellStatus('Exported workspace archive (' + res.workspace.docs.length + ' documents, ' + res.workspace.backups.length + ' backups).', false);
    });
    on('shellWsImportBtn', 'click', function () {
      var f = doc.getElementById('shellWsFile');
      if (f) { f.value = ''; f.click(); }
    });
    on('shellWsFile', 'change', async function (ev) {
      var f = ev.target && ev.target.files && ev.target.files[0];
      if (!f) return;
      try {
        var txt = await f.text();
        var r = await importWorkspace(txt, {});
        if (!r.ok) setShellStatus('Workspace import failed: ' + (r.error || ''), true);
      } catch (e) { setShellStatus('Workspace import failed: ' + errMsg(e), true); }
      ev.target.value = '';
    });
  }

  function downloadText(filename, text) {
    try {
      var blob = new root.Blob([text], { type: 'application/json' });
      var url = root.URL.createObjectURL(blob);
      var a = root.document.createElement('a');
      a.href = url; a.download = filename;
      a.style.display = 'none';
      root.document.body.appendChild(a);
      a.click();
      setTimeout(function () { try { a.remove(); root.URL.revokeObjectURL(url); } catch (_) {} }, 1500);
      return true;
    } catch (_) { return false; }
  }

  function scheduleRefresh() {
    if (refreshTimer) return;
    refreshTimer = setTimeout(function () { refreshTimer = null; refreshShellUI(); }, 60);
  }

  function wireEvents() {
    try {
      root.addEventListener('beforeinstallprompt', function (e) {
        try { e.preventDefault(); } catch (_) {}
        state.installPrompt = e;
        state.installAvailable = true;
        refreshShellUI();
      });
      root.addEventListener('appinstalled', function () {
        state.installAvailable = false; state.installed = true; state.installPrompt = null;
        setShellStatus('Flipbook Studio installed as an app.', false);
        refreshShellUI();
      });
      root.addEventListener('online', function () { refreshShellUI(); });
      root.addEventListener('offline', function () { refreshShellUI(); });
      root.addEventListener('pagehide', function () {
        if (state.session) { state.session.lastActiveAt = nowMs(); state.session.clean = true; writeSession(); }
      });
      root.addEventListener('beforeunload', function () {
        if (state.session) { state.session.lastActiveAt = nowMs(); state.session.clean = true; writeSession(); }
      });
      root.document.addEventListener('visibilitychange', function () {
        if (root.document.visibilityState === 'hidden') {
          autoTick().catch(function () {});
        }
      });
      if (root.navigator && root.navigator.serviceWorker) {
        root.navigator.serviceWorker.addEventListener('controllerchange', function () {
          state.swReady = true;
          refreshCacheStatus().then(refreshShellUI);
        });
      }
    } catch (_) {}
  }

  async function initShell() {
    if (!isBrowser) return api;
    if (initPromise) return initPromise;
    initPromise = (async function () {
      initSession();
      setupShortcutAction();
      buildShellPanel();
      bindShellPanel();
      wireEvents();
      await refreshWorkspaceFromDb();
      refreshEnvironmentState();
      refreshShellUI();
      await refreshCacheStatus();
      refreshShellUI();
      await registerServiceWorker();
      setupDesktopShell();
      setupLaunchQueue();
      state.ready = true;
      refreshShellUI();
      setTimeout(function () { autoTick().catch(function () {}); }, 2500);
      if (pendingShortcutAction) setTimeout(function () { runShortcutAction().catch(function () {}); }, 600);
      if (!tickTimer) tickTimer = setInterval(function () {
        if (!root.document || root.document.visibilityState === 'hidden') return;
        autoTick().catch(function () {});
      }, AUTO_TICK_MS);
      return api;
    })();
    return initPromise;
  }

  async function getStatus() {
    if (isBrowser) { try { await initPromise; } catch (_) {} }
    var env = isBrowser ? environment() : { displayMode: 'browser', standalone: false, online: true, protocol: '', canRegisterServiceWorker: false, canInstall: false, fileHandlerSupport: false, desktop: false, desktopPlatform: '' };
    return {
      version: VERSION,
      env: env,
      state: {
        ready: state.ready, offline: state.offline, registered: state.registered, swReady: state.swReady,
        swError: state.swError, swScope: state.swScope, updateReady: state.updateReady,
        installAvailable: state.installAvailable, installed: state.installed,
        cache: state.cacheInfo, docs: state.docs.map(docMeta), backups: state.backups.map(backupMeta),
        currentDocId: state.currentDocId, crashed: state.crashed, lastBackupAt: state.lastBackupAt,
        lastAutoTickAt: state.lastAutoTickAt, lastError: state.lastError, lastStatus: state.lastStatus
      }
    };
  }

  async function getWorkspace() {
    if (isBrowser) { try { await initPromise; } catch (_) {} }
    return { currentDocId: state.currentDocId, docs: state.docs.map(docMeta), backups: state.backups.map(backupMeta) };
  }

  async function refreshAll() {
    if (!isBrowser) return { ok: false };
    try {
      await refreshWorkspaceFromDb();
      await refreshCacheStatus();
      refreshShellUI();
      return { ok: true };
    } catch (e) { return { ok: false, error: errMsg(e) }; }
  }

  var api = {
    VERSION: VERSION,
    WORKSPACE_FORMAT: WORKSPACE_FORMAT,
    WORKSPACE_VERSION: WORKSPACE_VERSION,
    MAX_DOCS: MAX_DOCS,
    MAX_BACKUPS: MAX_BACKUPS,
    SESSION_KEY: SESSION_KEY,
    detectDisplayMode: detectDisplayMode,
    isStandalone: isStandalone,
    validateManifest: validateManifest,
    normalizeDocName: normalizeDocName,
    summarizePacked: summarizePacked,
    normalizeDocRecord: normalizeDocRecord,
    docMeta: docMeta,
    normalizeBackupRecord: normalizeBackupRecord,
    backupMeta: backupMeta,
    normalizeWorkspace: normalizeWorkspace,
    buildWorkspaceExport: buildWorkspaceExport,
    isCrashSession: isCrashSession,
    sessionSummary: sessionSummary
  };

  if (isBrowser) {
    var doc = root.document;
    api.init = initShell;
    api.getStatus = getStatus;
    api.installApp = installApp;
    api.prepareOffline = prepareOffline;
    api.refreshCacheStatus = refreshCacheStatus;
    api.applyUpdate = applyUpdate;
    api.openProjectText = openProjectText;
    api.openProjectFile = openProjectFile;
    api.getWorkspace = getWorkspace;
    api.saveCurrentDoc = saveCurrentDoc;
    api.newDoc = newDoc;
    api.switchDoc = switchDoc;
    api.deleteDoc = deleteDoc;
    api.exportWorkspace = exportWorkspace;
    api.importWorkspace = importWorkspace;
    api.backupNow = backupNow;
    api.restoreBackup = restoreBackup;
    api.autoTick = autoTick;
    api.getRecoveryInfo = getRecoveryInfo;
    api.refreshAll = refreshAll;
    api.buildCoreAssetUrls = function () { return Policy.parseAssetUrls(doc.documentElement.outerHTML, root.location.href, (Policy.CORE_FILES || []).map(function (rel) { try { return new root.URL(rel, root.location.href).href; } catch (_) { return ''; } }).filter(Boolean)); };
    api.togglePanel = function () { var p = doc.getElementById('shellPanel'); if (p) p.open = !p.open; return !!(p && p.open); };

    root.AvaShell = api;
    root.__shellStatus = getStatus;
    root.__shellInstall = installApp;
    root.__shellPrepareOffline = prepareOffline;
    root.__shellCacheStatus = refreshCacheStatus;
    root.__shellApplyUpdate = applyUpdate;
    root.__shellOpenText = openProjectText;
    root.__shellOpenFile = openProjectFile;
    root.__shellWorkspace = getWorkspace;
    root.__shellSaveDoc = function (opts) { return saveCurrentDoc(typeof opts === 'string' ? { name: opts, new: true } : (opts || {})); };
    root.__shellNewDoc = newDoc;
    root.__shellSwitchDoc = switchDoc;
    root.__shellDeleteDoc = deleteDoc;
    root.__shellExportWorkspace = exportWorkspace;
    root.__shellImportWorkspace = importWorkspace;
    root.__shellBackupNow = backupNow;
    root.__shellBackups = async function () { try { await initPromise; } catch (_) {} return state.backups.map(backupMeta); };
    root.__shellRestoreBackup = restoreBackup;
    root.__shellRecoveryInfo = getRecoveryInfo;
    root.__shellRefresh = refreshAll;
    root.__shellAutoTick = autoTick;
    root.__shellSessionKey = SESSION_KEY;

    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { initShell(); });
    else initShell();
    root.addEventListener('load', function () { setTimeout(function () { initShell(); scheduleRefresh(); }, 0); });
  }

  return api;
});
