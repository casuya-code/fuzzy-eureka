/* Audio asset library + microphone recording (queue 37 pass 2).
   - Reusable project-level audio asset library (import / rename / replace / remove / use).
   - Asset panel Audio tab lists library clips with duration / size / usage and can place
     a library clip into Dialogue, Music, Fx track or an FX clip at the current frame.
   - Microphone recording via getUserMedia + MediaRecorder; recordings are decoded and
     normalised to WAV (when the browser can decode them), added to the library and
     placed into the selected target.
   Browser-only integration; pure lip-sync analysis lives in 17-audio-mix.js. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var LIB = [];
  var rec = { active: false, recorder: null, stream: null, chunks: [], startedAt: 0, target: 'dialogue', timer: 0, maxTimer: 0, seq: 0 };
  function byId(id) { return document.getElementById(id); }
  function say(msg) { try { if (typeof flash === 'function') flash(msg); } catch (e) {} }
  function scene() { try { return (typeof SC !== 'undefined' && SC && SC[si]) ? SC[si] : null; } catch (e) { return null; } }
  function uid() { return 'aud_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }
  function mimeOf(d, fallback) {
    var m = /^data:([^;,]+)/.exec(String(d || ''));
    return (m && m[1]) ? m[1] : (String(fallback || '') || 'audio/wav');
  }
  function dataBytes(d) {
    var s = String(d || ''); var comma = s.indexOf(','); if (comma < 0) return 0;
    var body = s.slice(comma + 1); var pad = (body.match(/=+$/) || [''])[0].length;
    return Math.max(0, Math.floor(body.length * 3 / 4) - pad);
  }
  function cleanName(n, fallback) {
    var s = String(n == null ? '' : n).replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
    return s || fallback || 'Audio';
  }
  function cleanAsset(a, i) {
    if (!a || typeof a !== 'object') return null;
    var d = typeof a.d === 'string' ? a.d : '';
    if (!/^data:audio\//.test(d)) return null;
    return {
      id: String(a.id || ('aud_' + (i + 1))),
      n: cleanName(a.n, 'Audio ' + (i + 1)),
      d: d,
      mime: mimeOf(d, a.mime),
      dur: isFinite(+a.dur) ? Math.max(0, +a.dur) : 0,
      size: isFinite(+a.size) ? Math.max(0, +a.size) : dataBytes(d),
      kind: String(a.kind || 'import'),
      added: isFinite(+a.added) ? +a.added : Date.now()
    };
  }
  function normList(list) {
    var out = [], seen = Object.create(null);
    (Array.isArray(list) ? list : []).forEach(function (a, i) {
      var c = cleanAsset(a, i); if (!c) return;
      if (seen[c.id]) c.id = uid();
      seen[c.id] = true; out.push(c);
    });
    return out.slice(0, 200);
  }
  function refresh() { try { if (typeof window.__assetRefresh === 'function') window.__assetRefresh(); } catch (e) {} }
  function find(id) { for (var i = 0; i < LIB.length; i++) if (LIB[i].id === id) return LIB[i]; return null; }
  function usage(id) {
    var n = 0; var scenes = (typeof SC !== 'undefined' && Array.isArray(SC)) ? SC : [];
    for (var i = 0; i < scenes.length; i++) {
      var s = scenes[i]; if (!s) continue;
      if (s.auId === id) n++;
      if (s.au2Id === id) n++;
      if (s.au3Id === id) n++;
      var fx = s.fx || [];
      for (var k = 0; k < fx.length; k++) if (fx[k] && fx[k].aId === id) n++;
    }
    return n;
  }
  function pack() {
    return LIB.map(function (a) { return { id: a.id, n: a.n, d: a.d, mime: a.mime, dur: a.dur, size: a.size, kind: a.kind, added: a.added }; });
  }
  function load(list) { LIB = normList(list); refresh(); }
  function reset() { LIB = []; refresh(); }
  function touch() { try { if (typeof drawWave === 'function') drawWave(); } catch (e) {} }

  function blobToDataUri(blob) {
    return new Promise(function (resolve, reject) {
      try {
        var r = new FileReader();
        r.onload = function () { resolve(String(r.result || '')); };
        r.onerror = function () { reject(r.error || new Error('read failed')); };
        r.readAsDataURL(blob);
      } catch (e) { reject(e); }
    });
  }
  function fileToDataUri(file) { return blobToDataUri(file); }

  async function addAsset(o) {
    o = o || {};
    var d = String(o.d || ''); if (!/^data:audio\//.test(d)) return null;
    var dur = +o.dur || 0;
    if (!(dur > 0)) { try { var b = await decBuf(d); if (b) dur = b.duration || 0; } catch (e) {} }
    var a = {
      id: uid(), n: cleanName(o.n, 'Audio ' + (LIB.length + 1)), d: d, mime: mimeOf(d, o.mime),
      dur: dur, size: Math.max(0, +o.size || dataBytes(d)), kind: String(o.kind || 'import'), added: Date.now()
    };
    LIB.push(a); refresh(); return a;
  }
  async function addFromFile(file, opts) {
    if (!file) return null;
    var d = ''; try { d = await fileToDataUri(file); } catch (e) { return null; }
    return addAsset({ n: file.name || 'Audio', d: d, mime: file.type || '', size: file.size || 0, kind: (opts && opts.kind) || 'import' });
  }
  async function replaceWithData(a, o) {
    var d = String(o.d || ''); if (!/^data:audio\//.test(d)) return null;
    var dur = +o.dur || 0; if (!(dur > 0)) { try { var b = await decBuf(d); if (b) dur = b.duration || 0; } catch (e) {} }
    a.d = d; a.mime = mimeOf(d, o.mime); a.dur = dur; a.size = Math.max(0, +o.size || dataBytes(d));
    if (o.n) a.n = cleanName(o.n, a.n);
    return a;
  }
  function syncScenesFromAsset(a) {
    var scenes = (typeof SC !== 'undefined' && Array.isArray(SC)) ? SC : [];
    for (var i = 0; i < scenes.length; i++) {
      var s = scenes[i]; if (!s) continue;
      if (s.auId === a.id) {
        s.auD = a.d; s.auName = a.n; s.auDur = a.dur; s.lipSync = null;
        try { s.au = (typeof bu === 'function') ? bu(a.d) : a.d; if (s === scene() && typeof setAud === 'function') setAud(s.au); } catch (e) {}
      }
      if (s.au2Id === a.id) {
        s.au2D = a.d; s.au2Name = a.n; s.au2Dur = a.dur;
        try { s.au2 = (typeof bu === 'function') ? bu(a.d) : a.d; if (s === scene() && typeof setAud2 === 'function') setAud2(s.au2); } catch (e) {}
      }
      if (s.au3Id === a.id) {
        s.au3D = a.d; s.au3Name = a.n; s.au3Dur = a.dur;
        try { s.au3 = (typeof bu === 'function') ? bu(a.d) : a.d; if (s === scene() && typeof setAud3 === 'function') setAud3(s.au3); } catch (e) {}
      }
      var fx = s.fx || [];
      for (var k = 0; k < fx.length; k++) {
        var c = fx[k]; if (!c || c.aId !== a.id) continue;
        c.d = a.d; c.n = a.n; c.dur = a.dur || c.dur || 0; c.b = null; c._decoding = null;
        (function (clip, uri) {
          try { clip._decoding = decBuf(uri).then(function (b) { clip.b = b; if (b) clip.dur = b.duration || clip.dur; clip._decoding = null; }, function () { clip._decoding = null; }); } catch (e) { clip._decoding = null; }
        })(c, a.d);
      }
    }
    try { if (typeof fxUI === 'function') fxUI(); } catch (e) {}
  }
  async function replaceFromFile(id, file) {
    var a = find(id); if (!a || !file) return null;
    var d = ''; try { d = await fileToDataUri(file); } catch (e) { return null; }
    var updated = await replaceWithData(a, { d: d, mime: file.type || '', size: file.size || 0 });
    if (!updated) return null;
    syncScenesFromAsset(a);
    try { if (typeof save === 'function') save(); } catch (e) {}
    touch(); refresh(); return a;
  }
  function rename(id, name) {
    var a = find(id); if (!a) return false;
    var nn = cleanName(name, a.n); if (!nn) return false;
    a.n = nn;
    var scenes = (typeof SC !== 'undefined' && Array.isArray(SC)) ? SC : [];
    for (var i = 0; i < scenes.length; i++) {
      var s = scenes[i]; if (!s) continue;
      if (s.auId === id) s.auName = nn;
      if (s.au2Id === id) s.au2Name = nn;
      if (s.au3Id === id) s.au3Name = nn;
      var fx = s.fx || [];
      for (var k = 0; k < fx.length; k++) if (fx[k] && fx[k].aId === id) fx[k].n = nn;
    }
    try { if (typeof fxUI === 'function') fxUI(); if (typeof save === 'function') save(); } catch (e) {}
    touch(); refresh(); return true;
  }
  function remove(id) {
    var i = -1; for (var k = 0; k < LIB.length; k++) if (LIB[k].id === id) { i = k; break; }
    if (i < 0) return false;
    LIB.splice(i, 1); refresh(); return true;
  }

  async function useAsset(id, target) {
    var a = find(id); var s = scene();
    if (!a || !s) { refresh(); return false; }
    target = target || 'dialogue';
    if (target === 'fxclip') {
      var b = null; try { b = await decBuf(a.d); } catch (e) {}
      if (typeof FX === 'undefined' || !Array.isArray(FX)) { refresh(); return false; }
      var clip = { n: a.n, f: (typeof cur !== 'undefined' && cur && isFinite(+cur.f)) ? (+cur.f | 0) : 0, d: a.d, b: b, v: 1, dur: a.dur || (b && b.duration) || 0, aId: a.id };
      FX.push(clip); s.fx = FX;
      try { if (typeof fxUI === 'function') fxUI(); if (typeof buildTL === 'function') buildTL(); if (typeof save === 'function') save(); } catch (e) {}
      touch(); refresh(); return true;
    }
    if (target === 'dialogue') {
      s.auD = a.d; s.auName = a.n; s.auId = a.id; s.auDur = a.dur; s.lipSync = null;
      try { if (typeof aud !== 'undefined' && aud.src && aud.src.indexOf('blob:') === 0) URL.revokeObjectURL(aud.src); } catch (e) {}
      try { s.au = (typeof bu === 'function') ? bu(a.d) : a.d; if (typeof setAud === 'function') setAud(s.au); } catch (e) {}
    } else if (target === 'music') {
      s.au2D = a.d; s.au2Name = a.n; s.au2Id = a.id; s.au2Dur = a.dur;
      try { if (typeof aud2 !== 'undefined' && aud2.src && aud2.src.indexOf('blob:') === 0) URL.revokeObjectURL(aud2.src); } catch (e) {}
      try { s.au2 = (typeof bu === 'function') ? bu(a.d) : a.d; if (typeof setAud2 === 'function') setAud2(s.au2); if (typeof acx === 'function') await acx(); } catch (e) {}
    } else if (target === 'fxtrack') {
      s.au3D = a.d; s.au3Name = a.n; s.au3Id = a.id; s.au3Dur = a.dur;
      try { if (typeof aud3 !== 'undefined' && aud3.src && aud3.src.indexOf('blob:') === 0) URL.revokeObjectURL(aud3.src); } catch (e) {}
      try { s.au3 = (typeof bu === 'function') ? bu(a.d) : a.d; if (typeof setAud3 === 'function') setAud3(s.au3); if (typeof acx === 'function') await acx(); } catch (e) {}
    } else { refresh(); return false; }
    try { if (typeof syncUI === 'function') syncUI(); if (typeof save === 'function') save(); } catch (e) {}
    touch(); refresh(); return true;
  }

  /* ---------------- microphone recording ---------------- */
  function targetLabel(t) { return t === 'dialogue' ? 'Dialogue' : (t === 'music' ? 'Music' : (t === 'fxtrack' ? 'Fx track' : 'Effect clip')); }
  function updateRecBtn() {
    var b = byId('recBtn'); if (!b) return;
    b.textContent = rec.active ? '■ Stop' : '● Record';
    b.classList.toggle('on', !!rec.active);
    b.setAttribute('aria-pressed', rec.active ? 'true' : 'false');
  }
  function setRecStatus(txt, state) {
    var el = byId('recStatus'); if (!el) return;
    el.textContent = txt || ''; el.dataset.state = state || '';
    el.style.color = state === 'error' ? '#ff7b72' : (state === 'ok' ? '#7ee787' : (state === 'recording' ? '#ffd166' : 'var(--mu)'));
  }
  function cleanupRec() {
    if (rec.timer) { clearInterval(rec.timer); rec.timer = 0; }
    if (rec.maxTimer) { clearTimeout(rec.maxTimer); rec.maxTimer = 0; }
    try { if (rec.stream && rec.stream.getTracks) rec.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); } catch (e) {}
    rec.stream = null; rec.recorder = null; rec.active = false; updateRecBtn();
  }
  async function startRec() {
    if (rec.active) return false;
    var MR = window.MediaRecorder;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof MR === 'undefined') {
      setRecStatus('Microphone recording is not available in this browser', 'error'); say('Recording is not supported in this browser'); return false;
    }
    var stream = null;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { setRecStatus('Microphone permission denied or unavailable', 'error'); say('Microphone permission denied or unavailable'); return false; }
    var recorder = null;
    try {
      var mimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
      var mime = '';
      for (var i = 0; i < mimes.length; i++) { try { if (typeof MR.isTypeSupported === 'function' && MR.isTypeSupported(mimes[i])) { mime = mimes[i]; break; } } catch (e) {} }
      recorder = mime ? new MR(stream, { mimeType: mime }) : new MR(stream);
    } catch (e) {
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
      setRecStatus('Could not start recorder', 'error'); say('Could not start audio recorder'); return false;
    }
    rec.stream = stream; rec.recorder = recorder; rec.chunks = []; rec.active = true; rec.startedAt = (window.performance && performance.now) ? performance.now() : Date.now();
    var tsel = byId('recTarget'); rec.target = (tsel && tsel.value) || 'dialogue';
    var stopped = false;
    recorder.ondataavailable = function (e) { try { if (e && e.data && (e.data.size == null || e.data.size > 0)) rec.chunks.push(e.data); } catch (_) {} };
    recorder.onerror = function (e) { setRecStatus('Recording error', 'error'); say('Recording error'); if (!stopped) { stopped = true; cleanupRec(); } };
    recorder.onstop = async function () {
      if (stopped) return; stopped = true;
      var chunks = rec.chunks.slice(); var target = rec.target; var rMime = recorder.mimeType || (chunks[0] && chunks[0].type) || 'audio/webm';
      cleanupRec();
      if (!chunks.length) { setRecStatus('No recording captured', 'error'); return; }
      setRecStatus('Processing recording...', 'working');
      try {
        var blob = new Blob(chunks, { type: rMime });
        var dataUri = await blobToDataUri(blob);
        var dur = 0; var finalUri = dataUri;
        try {
          var buf = await decBuf(dataUri);
          if (buf) {
            dur = buf.duration || 0;
            var AM = window.AvaAudioMix;
            if (AM && typeof AM.audioBufferToWav === 'function') {
              var wav = AM.audioBufferToWav(buf);
              var wavBlob = (typeof Blob !== 'undefined' && wav instanceof Blob) ? wav : new Blob([wav], { type: 'audio/wav' });
              var wavUri = await blobToDataUri(wavBlob);
              if (/^data:audio\/wav/.test(wavUri)) finalUri = wavUri;
            }
          }
        } catch (e) {}
        rec.seq++;
        var asset = await addAsset({ n: 'Recording ' + rec.seq, d: finalUri, mime: mimeOf(finalUri), size: dataBytes(finalUri), dur: dur, kind: 'recording' });
        if (!asset) { setRecStatus('Could not save recording', 'error'); return; }
        var ok = false; try { ok = await useAsset(asset.id, target); } catch (e) {}
        setRecStatus('Saved ' + asset.n + (ok ? ' → ' + targetLabel(target) : ' to library'), 'ok');
        say('Recorded ' + asset.n + ' (' + (dur ? dur.toFixed(2) + 's' : 'audio') + ')');
      } catch (e) {
        console.warn('Audio recording finalize failed', e);
        setRecStatus('Could not save recording', 'error');
      } finally { updateRecBtn(); refresh(); }
    };
    try { recorder.start(); } catch (e) {
      cleanupRec(); setRecStatus('Could not start recorder', 'error'); say('Could not start audio recorder'); return false;
    }
    updateRecBtn(); setRecStatus('Recording... 0.0s', 'recording');
    rec.timer = setInterval(function () {
      if (!rec.active) return;
      var now = (window.performance && performance.now) ? performance.now() : Date.now();
      setRecStatus('Recording... ' + Math.max(0, (now - rec.startedAt) / 1000).toFixed(1) + 's', 'recording');
    }, 200);
    rec.maxTimer = setTimeout(function () { if (rec.active) stopRec(); }, 120000);
    return true;
  }
  function stopRec() {
    if (!rec.active || !rec.recorder) return false;
    rec.active = false; updateRecBtn();
    try { rec.recorder.stop(); } catch (e) { cleanupRec(); setRecStatus('Could not stop recorder', 'error'); return false; }
    return true;
  }

  var btn = byId('recBtn');
  if (btn) btn.onclick = function () { if (rec.active) stopRec(); else startRec(); };
  updateRecBtn();

  window.AvaAudioLib = {
    list: function () { return LIB; },
    find: find,
    usage: usage,
    add: addAsset,
    importFile: addFromFile,
    replaceFile: replaceFromFile,
    rename: rename,
    remove: remove,
    use: useAsset,
    load: load,
    pack: pack,
    reset: reset
  };
  window.__audioLibList = function () { return LIB; };
  window.__audioLibUsage = usage;
  window.__audioLibPack = pack;
  window.__audioLibLoad = load;
  window.__audioLibReset = reset;
  window.__audioLibAuto = function (name, data, opts) { opts = opts || {}; return addAsset({ n: name, d: data, mime: opts.mime, size: opts.size, dur: opts.dur, kind: opts.kind || 'import' }); };
  window.__audioLibImportFile = function (file) { return addFromFile(file, { kind: 'import' }); };
  window.__audioLibReplaceFile = replaceFromFile;
  window.__audioLibRename = rename;
  window.__audioLibRemove = remove;
  window.__audioLibUse = useAsset;
  window.__audioRecorder = {
    start: startRec, stop: stopRec,
    state: function () { return { active: !!rec.active, target: rec.target, chunks: rec.chunks.length, seq: rec.seq }; }
  };
})();
