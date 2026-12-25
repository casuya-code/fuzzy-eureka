/* Studio Bridge (receiver) - accepts scene packets from trusted director/helper sites.
 * Protocol: stickman-studio-bus v1.0
 * Supports:
 *  - DIRECTOR_SCENE_READY (scene packet) -> applies camera/captions/keyframes/props/meta, ACKs
 *  - same scene_id with changed content -> replaces packet-owned data on that scene
 *  - identical retries -> deduped via content fingerprint
 *  - native project import via timeline_payload.project or packet.project
 */
(function () {
  'use strict';

  var PROTOCOL = 'stickman-studio-bus';
  var VERSION = '1.0';
  var STORAGE_KEY = 'stickman_bridge_allowed_origins';
  var SEEN_KEY = 'stickman_bridge_seen_scene_ids';
  var HISTORY_KEY = 'stickman_bridge_scene_history_v1';
  var HISTORY_LIMIT = 200;
  var MAX_PROPS = 500;
  var MAX_KEYFRAMES = 2000;
  var MAX_CAMERA_KEYS = 1000;
  var MAX_SFX_KEYS = 5000;
  var MAX_BEATS = 64;
  var history = loadHistory();
  var inFlight = Object.create(null);

  function $(id) { return document.getElementById(id); }
  function nowIso() { return new Date().toISOString(); }
  function isPlainObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

  function loadHistory() {
    var out = Object.create(null);
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (isPlainObj(parsed)) {
          Object.keys(parsed).forEach(function (id) {
            var e = parsed[id];
            if (!e || typeof e !== 'object') return;
            out[id] = {
              hash: typeof e.hash === 'string' ? e.hash : '',
              at: typeof e.at === 'string' ? e.at : '',
              mode: typeof e.mode === 'string' ? e.mode : ''
            };
          });
        }
      }
    } catch (_) {}
    // Migrate the old seen-id list: entries have no fingerprint until the next apply.
    try {
      var legacyRaw = localStorage.getItem(SEEN_KEY);
      var legacy = legacyRaw ? JSON.parse(legacyRaw) : [];
      if (Array.isArray(legacy)) {
        legacy.slice(-HISTORY_LIMIT).forEach(function (id) {
          if (typeof id === 'string' && id && !out[id]) out[id] = { hash: '', at: '', mode: 'legacy' };
        });
      }
    } catch (_) {}
    return out;
  }

  function persistHistoryEntry(id, hash, mode) {
    try {
      delete history[id];
      history[id] = { hash: hash, at: nowIso(), mode: mode || 'director_packet' };
      var keys = Object.keys(history);
      while (keys.length > HISTORY_LIMIT) {
        var oldest = keys.shift();
        delete history[oldest];
      }
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
      // Keep the legacy list in sync for older code/tests reading it.
      try {
        var arr = Object.keys(history).slice(-HISTORY_LIMIT);
        localStorage.setItem(SEEN_KEY, JSON.stringify(arr));
      } catch (_) {}
    } catch (_) {}
  }

  function stableStringify(value, depth, seen) {
    depth = depth || 0;
    if (depth > 12) return '"..."';
    if (value === null) return 'null';
    var t = typeof value;
    if (t === 'number') return Number.isFinite(value) ? JSON.stringify(value) : 'null';
    if (t === 'boolean') return value ? 'true' : 'false';
    if (t === 'string') return JSON.stringify(value);
    if (t !== 'object') return 'null';
    if (seen && seen.indexOf(value) !== -1) return '"..."';
    var nextSeen = seen ? seen.concat([value]) : [value];
    if (Array.isArray(value)) {
      var parts = [];
      var len = Math.min(value.length, 2000);
      for (var i = 0; i < len; i++) parts.push(stableStringify(value[i], depth + 1, nextSeen));
      if (value.length > len) parts.push('"..."');
      return '[' + parts.join(',') + ']';
    }
    var keys = Object.keys(value).sort();
    var out = [];
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      var v = value[key];
      if (v === undefined) continue;
      out.push(JSON.stringify(key) + ':' + stableStringify(v, depth + 1, nextSeen));
    }
    return '{' + out.join(',') + '}';
  }

  function hashString(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }

  // Fingerprint covers the meaningful packet content, not delivery timestamp.
  // Identical retries produce the same hash; edited content with the same scene_id produces a new hash.
  function packetFingerprint(packet) {
    var core = {
      scene_id: packet && packet.scene_id,
      source_trend: packet && packet.source_trend ? packet.source_trend : null,
      deep_direction: packet && packet.deep_direction ? packet.deep_direction : null,
      timeline_payload: packet && packet.timeline_payload ? packet.timeline_payload : null
    };
    if (packet && packet.project) core.project = packet.project;
    return 'h1-' + hashString(stableStringify(core));
  }

  function getAllowedOrigins() {
    var out = [];
    try {
      if (location.origin && location.origin !== 'null') out.push(location.origin);
    } catch (_) {}
    // trusted production origins
    out.push('https://flipbook-studio-orpin.vercel.app');
    out.push('https://animationhelper.vercel.app');
    // local dev defaults
    out.push('http://localhost:3000');
    out.push('http://localhost:5173');
    out.push('http://127.0.0.1:3000');
    out.push('http://127.0.0.1:5173');
    try {
      var raw = localStorage.getItem(STORAGE_KEY) || '';
      raw.split(',').map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (o) { out.push(normalizeOrigin(o)); });
    } catch (_) {}
    // Allow file:// sender (origin "null") only when explicitly enabled.
    try { if (localStorage.getItem('stickman_bridge_allow_null_origin') === '1') out.push('null'); } catch (_) {}
    return Array.from(new Set(out.filter(Boolean)));
  }

  function normalizeOrigin(value) {
    var v = String(value || '').trim();
    if (!v) return '';
    if (v === 'null') return 'null';
    try { return new URL(v).origin; } catch (_) {
      try { return new URL('https://' + v).origin; } catch (_2) { return ''; }
    }
  }

  function isAllowedOrigin(origin) {
    var allowed = getAllowedOrigins();
    if (allowed.indexOf(origin) !== -1) return true;
    // Allow localhost/127.0.0.1 any port for dev convenience.
    try {
      var u = new URL(origin);
      if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return true;
    } catch (_) {}
    return false;
  }

  function setBridgeStatus(text, detail, tone) {
    try {
      var el = document.getElementById('bridgeStatus');
      if (!el) return;
      el.textContent = text;
      // keep last detail in title for diagnostics
      var detailText = detail || text;
      el.title = 'Studio bridge: ' + detailText;
      el.style.color = tone === 'error' ? '#ffb4b4' : (tone === 'ok' ? '#b8f5d8' : '');
      el.style.borderColor = tone === 'error' ? '#a44' : (tone === 'ok' ? '#3a7' : '');
    } catch (_) {}
  }
  window.__studioBridgeStatus = setBridgeStatus;

  function postAck(source, origin, packet, status, extra) {
    var msg = Object.assign({
      protocol: PROTOCOL,
      version: VERSION,
      event: status === 'error' ? 'STUDIO_NACK' : 'STUDIO_ACK',
      scene_id: packet && packet.scene_id ? packet.scene_id : null,
      status: status,
      timestamp: nowIso()
    }, extra || {});
    try {
      setBridgeStatus(status === 'error' ? ('Bridge: NACK' + (extra && extra.error ? ' - ' + extra.error : '')) : ('Bridge: ACK ' + status), (packet && packet.scene_id ? ('scene ' + packet.scene_id) : '') + (extra && extra.error ? ' / ' + extra.error : ''), status === 'error' ? 'error' : 'ok');
    } catch (_) {}
    try {
      if (source && typeof source.postMessage === 'function') {
        var target = origin && origin !== 'null' ? origin : '*';
        // For file/null origin we fall back to * (cannot target "null" reliably). Payload contains no secrets.
        if (origin === 'null') target = '*';
        source.postMessage(msg, target);
      }
    } catch (err) {
      console.warn('[studio-bridge] ACK post failed', err);
    }
    return msg;
  }

  function showToast(text, isErr) {
    try {
      var info = $('info');
      if (info) info.textContent = text;
    } catch (_) {}
    // lightweight on-screen toast
    try {
      if (typeof document === 'undefined' || !document.body || typeof requestAnimationFrame !== 'function') return;
      var el = document.createElement('div');
      el.textContent = text;
      el.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;max-width:min(420px,calc(100vw - 32px));padding:10px 12px;border-radius:8px;font:12px/1.45 ui-monospace,monospace;box-shadow:0 8px 24px rgba(0,0,0,.25);border:1px solid ' + (isErr ? '#a44' : '#3a7') + ';background:' + (isErr ? '#2a1414' : '#12241b') + ';color:' + (isErr ? '#f2caca' : '#d7f3e6') + ';opacity:0;transition:opacity .18s ease,transform .18s ease;transform:translateY(6px)';
      document.body.appendChild(el);
      requestAnimationFrame(function(){ el.style.opacity='1'; el.style.transform='translateY(0)'; });
      setTimeout(function(){ el.style.opacity='0'; el.style.transform='translateY(6px)'; setTimeout(function(){ el.remove(); }, 220); }, 3200);
    } catch (_) {}
  }

  function validateEnvelope(data) {
    var errors = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) { errors.push('Packet must be a JSON object.'); return errors; }
    if (data.protocol !== PROTOCOL) errors.push('Invalid protocol.');
    if (data.version !== VERSION) errors.push('Unsupported version.');
    if (data.event !== 'DIRECTOR_SCENE_READY') errors.push('Unsupported event.');
    if (!data.scene_id || typeof data.scene_id !== 'string') errors.push('Missing scene_id.');
    else if (data.scene_id.length > 160 || /[\u0000-\u001f\u007f]/.test(data.scene_id)) errors.push('scene_id must be 1-160 printable characters.');
    if (!data.timestamp || typeof data.timestamp !== 'string') errors.push('Missing timestamp.');
    else if (data.timestamp.length > 80) errors.push('timestamp is too long.');

    if (data.source_trend !== undefined && !isPlainObj(data.source_trend)) errors.push('source_trend must be an object.');
    if (data.deep_direction !== undefined && !isPlainObj(data.deep_direction)) errors.push('deep_direction must be an object.');
    if (data.timeline_payload !== undefined && !isPlainObj(data.timeline_payload)) errors.push('timeline_payload must be an object.');

    if (isPlainObj(data.deep_direction) && data.deep_direction.beats !== undefined) {
      if (!Array.isArray(data.deep_direction.beats)) errors.push('deep_direction.beats must be an array.');
      else if (data.deep_direction.beats.length > MAX_BEATS) errors.push('deep_direction.beats has too many entries.');
    }
    if (isPlainObj(data.timeline_payload)) {
      var tl = data.timeline_payload;
      var limits = { props: MAX_PROPS, keyframes: MAX_KEYFRAMES, camera_keys: MAX_CAMERA_KEYS, sfx_keys: MAX_SFX_KEYS };
      Object.keys(limits).forEach(function (k) {
        if (tl[k] === undefined) return;
        if (!Array.isArray(tl[k])) { errors.push('timeline_payload.' + k + ' must be an array.'); return; }
        if (tl[k].length > limits[k]) errors.push('timeline_payload.' + k + ' has too many entries (max ' + limits[k] + ').');
      });
      if (tl.total_frames !== undefined && !Number.isFinite(Number(tl.total_frames))) errors.push('timeline_payload.total_frames must be a number.');
      if (tl.fps !== undefined && !Number.isFinite(Number(tl.fps))) errors.push('timeline_payload.fps must be a number.');
    }
    return errors;
  }

  function hasNativeProject(data) {
    if (data && data.project && typeof data.project === 'object' && Array.isArray(data.project.scenes)) return data.project;
    if (data && data.timeline_payload && typeof data.timeline_payload === 'object' && data.timeline_payload.project && Array.isArray(data.timeline_payload.project.scenes)) return data.timeline_payload.project;
    if (data && data.timeline_payload && typeof data.timeline_payload === 'object' && Array.isArray(data.timeline_payload.scenes)) return data.timeline_payload;
    return null;
  }

  function clampInt(v, min, max, fallback) {
    var n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    n = Math.round(n);
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }
  function safeNum(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  function clampNum(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }
  function cloneJson(v) {
    try { return JSON.parse(JSON.stringify(v)); } catch (_) { return null; }
  }

  function getSceneList() {
    try { return (typeof SC !== 'undefined' && Array.isArray(SC)) ? SC : null; } catch (_) { return null; }
  }

  function findSceneIndexBySceneId(sceneId) {
    var list = getSceneList();
    if (!list || !sceneId) return -1;
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (s && s.directorPacket && s.directorPacket.scene_id === sceneId) return i;
    }
    return -1;
  }

  function cleanupBridgeArtifacts(scene, prevSceneId, nextSceneId) {
    var ids = Object.create(null);
    if (prevSceneId) ids[prevSceneId] = true;
    if (nextSceneId) ids[nextSceneId] = true;

    // Captions added by the bridge (tagged _bridge).
    try {
      if (typeof CAPS !== 'undefined' && Array.isArray(CAPS)) {
        for (var i = CAPS.length - 1; i >= 0; i--) {
          if (CAPS[i] && CAPS[i]._bridge) CAPS.splice(i, 1);
        }
        scene.caps = CAPS;
      }
    } catch (_) {}

    // Camera keys added by the bridge (tagged _bridge).
    try {
      if (typeof CAM !== 'undefined' && Array.isArray(CAM)) {
        for (var j = CAM.length - 1; j >= 0; j--) {
          if (CAM[j] && CAM[j]._bridge) CAM.splice(j, 1);
        }
        scene.cam = CAM;
        scene.cameraTimeline = CAM;
      }
    } catch (_) {}

    // Rig pose keys previously applied by the bridge, only when the pose still matches what we wrote.
    try {
      var applied = scene && scene.directorApplied;
      if (applied && Array.isArray(applied.rigKeys) && typeof frames !== 'undefined' && Array.isArray(frames)) {
        applied.rigKeys.forEach(function (rk) {
          if (!rk) return;
          var f = frames[rk.f];
          if (!f || !f.rig) return;
          var cur = f.rig[rk.layer];
          if (cur === undefined) return;
          var sig = '';
          try { sig = JSON.stringify(cur); } catch (_) {}
          if (!rk.sig || sig === rk.sig) delete f.rig[rk.layer];
        });
      }
    } catch (_) {}
    if (scene) scene.directorApplied = null;

    // Imported prop assets owned by this scene (bridgeId / bridgeSceneId tags survive save/reopen).
    try {
      if (typeof PROPS !== 'undefined' && Array.isArray(PROPS)) {
        for (var p = PROPS.length - 1; p >= 0; p--) {
          var pr = PROPS[p];
          if (pr && pr.bridgeSceneId && ids[pr.bridgeSceneId]) PROPS.splice(p, 1);
        }
        if (typeof PSEL !== 'undefined') {
          if (!PROPS.length) PSEL = -1;
          else if (PSEL >= PROPS.length) PSEL = PROPS.length - 1;
        }
        if (typeof propUI === 'function') { try { propUI(); } catch (_) {} }
      }
    } catch (_) {}
  }

  function roundedPath(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function makeBridgePropCanvas(label, type, id) {
    var size = 256;
    var c;
    try { c = document.createElement('canvas'); } catch (_) { return null; }
    c.width = size;
    c.height = size;
    var g = null;
    try { g = c.getContext('2d'); } catch (_) {}
    if (!g) return c;
    var palettes = [
      ['#ffd166', '#12241b'], ['#7df9ff', '#0f2a33'], ['#ff8fb1', '#331522'],
      ['#8ef0a8', '#10301c'], ['#c7a6ff', '#241638'], ['#ffb37a', '#3a2010']
    ];
    var seed = String(id || label || 'prop'), h = 0;
    for (var i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    var pal = palettes[h % palettes.length];
    try {
      g.clearRect(0, 0, size, size);
      g.save();
      roundedPath(g, 18, 18, 220, 220, 32);
      g.fillStyle = 'rgba(18,24,32,0.94)';
      g.fill();
      g.lineWidth = 10;
      g.strokeStyle = pal[0];
      g.stroke();
      g.restore();

      g.save();
      g.translate(size / 2, 104);
      g.fillStyle = pal[0];
      g.strokeStyle = pal[0];
      g.lineWidth = 10;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      var t = String(type || 'shape').toLowerCase();
      if (/image|photo|picture|bitmap/.test(t)) {
        g.strokeRect(-56, -42, 112, 84);
        g.beginPath();
        g.moveTo(-56, 28); g.lineTo(-18, -10); g.lineTo(10, 18); g.lineTo(30, 0); g.lineTo(56, 28);
        g.stroke();
        g.beginPath();
        g.arc(30, -22, 10, 0, Math.PI * 2);
        g.fill();
      } else if (/text|word|label/.test(t)) {
        g.font = '700 72px system-ui,sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('T', 0, 0);
      } else {
        g.beginPath();
        g.arc(0, 0, 46, 0, Math.PI * 2);
        g.stroke();
        g.beginPath();
        g.moveTo(0, -24); g.lineTo(24, 0); g.lineTo(0, 24); g.lineTo(-24, 0);
        g.closePath();
        g.fill();
      }
      g.restore();

      var words = String(label || id || 'Prop').split(/\s+/).filter(Boolean);
      var lines = [], line = '';
      g.font = '700 22px system-ui,"Segoe UI",sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#f4f7fa';
      words.forEach(function (w) {
        var candidate = line ? (line + ' ' + w) : w;
        if (candidate.length > 14 && line) { lines.push(line); line = w; } else { line = candidate; }
      });
      if (line) lines.push(line);
      if (lines.length > 2) {
        lines = lines.slice(0, 2);
        lines[1] = lines[1].slice(0, 13) + '\u2026';
      }
      var lh = 26, y0 = 186 - ((lines.length - 1) * lh) / 2;
      lines.forEach(function (ln, idx) { g.fillText(ln, size / 2, y0 + idx * lh); });
    } catch (_) {}
    return c;
  }

  function importPacketProps(tl, sceneId, scene) {
    var imported = [];
    if (!Array.isArray(tl.props) || typeof PROPS === 'undefined' || !Array.isArray(PROPS)) {
      scene.directorProps = [];
      return imported;
    }
    var list = tl.props.slice(0, MAX_PROPS);
    list.forEach(function (p, idx) {
      if (!isPlainObj(p)) return;
      var id = String(p.id || ('prop_' + idx)).slice(0, 64);
      var label = String(p.label || id).slice(0, 80);
      var type = String(p.type || 'shape').slice(0, 40);
      var spawn = clampInt(p.spawn_frame, 0, 99999, 0);
      var canvas = makeBridgePropCanvas(label, type, id);
      if (!canvas) return;
      PROPS.push({
        n: label,
        c: canvas,
        bridgeId: id,
        bridgeSceneId: sceneId,
        bridgeSpawnFrame: spawn
      });
      imported.push({ id: id, label: label, type: type, spawn_frame: spawn, propIndex: PROPS.length - 1 });
    });
    try {
      if (PROPS.length && typeof PSEL !== 'undefined' && PSEL < 0) PSEL = 0;
      if (typeof propUI === 'function') propUI();
    } catch (_) {}
    scene.directorProps = imported;
    return imported;
  }

  function ensurePacketRigLayer(hasKeyframes) {
    if (!hasKeyframes) return -1;
    if (typeof LM === 'undefined' || !Array.isArray(LM)) return -1;
    var rigIdx = -1;
    for (var i = 0; i < LM.length; i++) {
      if (LM[i] && LM[i].type === 'rig') { rigIdx = i; break; }
    }
    if (rigIdx >= 0) return rigIdx;
    var base = null;
    try { base = (typeof defRig === 'function') ? defRig(1) : null; } catch (_) { base = null; }
    if (!base || !base.j) return -1;
    if (typeof rigCopy === 'function') { try { base = rigCopy(base); } catch (_) {} }
    var rigCount = 0;
    for (var n = 0; n < LM.length; n++) if (LM[n] && LM[n].type === 'rig') rigCount++;
    var layer = {
      n: 'Rig ' + (rigCount + 1),
      v: 1, o: 1, type: 'rig',
      rig: (typeof rigCopy === 'function') ? rigCopy(base) : base,
      glow: 0, glowC: '#7df9ff'
    };
    LM.push(layer);
    rigIdx = LM.length - 1;
    if (typeof frames !== 'undefined' && Array.isArray(frames)) {
      frames.forEach(function (f) {
        if (!f) return;
        if (!Array.isArray(f.c)) f.c = [];
        while (f.c.length < LM.length) {
          f.c.push((typeof mk === 'function') ? mk() : (typeof document !== 'undefined' && document.createElement ? document.createElement('canvas') : {}));
        }
        if (!f.rig || typeof f.rig !== 'object' || Array.isArray(f.rig)) f.rig = {};
        f.rig[rigIdx] = (typeof rigCopy === 'function') ? rigCopy(base) : base;
      });
    }
    return rigIdx;
  }

  function normalizePoseKey(name) {
    return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  }

  var POSE_ALIAS_RULES = [
    [/flyingkick|kick/, 'Flying Kick'],
    [/uppercut/, 'Uppercut'],
    [/punch|jab|strike|impact|hitstop|smash/, 'Punch'],
    [/windup|anticipat/, 'Wind-Up'],
    [/hoverguard|hover/, 'Hover Guard'],
    [/guard|block|brace|defend/, 'Guard'],
    [/tuckedflip|tuck|flip|roll/, 'Tucked Flip'],
    [/knock|recoil|stagger|fall|tumble|hitreact|recoil/, 'Knockback'],
    [/runpass/, 'Run Pass'],
    [/run|sprint|dash|jog/, 'Run'],
    [/walk|step|stride|march/, 'Run Pass'],
    [/lift|strain|heavy|pull|raise/, 'Uppercut'],
    [/crouch|land|squat/, 'Landing Crouch'],
    [/shrug|idle|neutral|stand|loop|rest|breathe|breath/, 'Neutral']
  ];

  function poseFromNamedPose(name) {
    var target = String(name || '');
    try {
      if (typeof POSES !== 'undefined' && Array.isArray(POSES) && typeof rigCopy === 'function') {
        for (var i = 0; i < POSES.length; i++) {
          var p = POSES[i];
          if (p && p.n === target && p.d && p.d.j) return rigCopy(p.d);
        }
      }
      if (typeof makePose === 'function') {
        var made = makePose(target);
        if (made && made.j) return (typeof rigCopy === 'function') ? rigCopy(made) : made;
      }
    } catch (_) {}
    return null;
  }

  function resolvePacketPose(k, fallbackPose) {
    var rawName = (k && typeof k.pose === 'string') ? k.pose.trim() : '';
    var pose = null;
    var resolvedName = null;
    if (rawName) {
      var norm = normalizePoseKey(rawName);
      // Exact (case/punctuation-insensitive) library match first.
      try {
        if (typeof POSES !== 'undefined' && Array.isArray(POSES)) {
          for (var i = 0; i < POSES.length; i++) {
            var p = POSES[i];
            if (!p || normalizePoseKey(p.n) !== norm) continue;
            pose = poseFromNamedPose(p.n);
            if (pose) { resolvedName = p.n; break; }
          }
        }
      } catch (_) {}
      // Keyword alias fallback for director-style names such as "recoil", "lift_strain", "shrug_idle".
      if (!pose) {
        for (var r = 0; r < POSE_ALIAS_RULES.length; r++) {
          if (!POSE_ALIAS_RULES[r][0].test(norm)) continue;
          var candidate = POSE_ALIAS_RULES[r][1];
          var alt = poseFromNamedPose(candidate);
          if (alt) { pose = alt; resolvedName = candidate; break; }
        }
      }
    }
    if (!pose) {
      if (fallbackPose && fallbackPose.j) {
        pose = (typeof rigCopy === 'function') ? rigCopy(fallbackPose) : cloneJson(fallbackPose);
      } else {
        pose = poseFromNamedPose('Neutral');
      }
    }
    return { pose: pose, name: resolvedName || (rawName || null), matched: !!resolvedName };
  }

  function applyKeyframeJoints(pose, joints) {
    if (!pose || !pose.j || !isPlainObj(joints)) return 0;
    var applied = 0, seen = 0;
    var maxX = (typeof W !== 'undefined' && Number.isFinite(+W)) ? +W : 960;
    var maxY = (typeof H !== 'undefined' && Number.isFinite(+H)) ? +H : 540;
    Object.keys(joints).forEach(function (key) {
      if (++seen > 32) return;
      var jid = key === 'lHand' ? 'lHa' : (key === 'rHand' ? 'rHa' : key);
      var spec = joints[key];
      if (!isPlainObj(spec)) return;
      var jt = pose.j[jid];
      if (!jt) return;
      var dx = safeNum(spec.x), dy = safeNum(spec.y);
      var changed = false;
      if (dx !== null) { jt.x = clampNum(jt.x + dx, 0, maxX); changed = true; }
      if (dy !== null) { jt.y = clampNum(jt.y + dy, 0, maxY); changed = true; }
      if (changed) applied++;
    });
    return applied;
  }

  function applyPacketKeyframes(keyframes, rigIdx, totalFrames) {
    var applied = [];
    if (rigIdx < 0 || !Array.isArray(keyframes) || typeof frames === 'undefined' || !Array.isArray(frames)) return applied;
    var sorted = [];
    keyframes.slice(0, MAX_KEYFRAMES).forEach(function (k) {
      if (!isPlainObj(k)) return;
      var fr = safeNum(k.frame);
      if (fr === null) return;
      sorted.push({ raw: k, frame: Math.round(fr) });
    });
    sorted.sort(function (a, b) { return a.frame - b.frame; });
    if (!sorted.length) return applied;

    var lastPose = null;
    try {
      if (typeof rigPoseFor === 'function') lastPose = rigPoseFor(0, rigIdx);
    } catch (_) {}
    if (!lastPose || !lastPose.j) {
      var layer = LM[rigIdx];
      if (layer && layer.rig && layer.rig.j) {
        lastPose = (typeof rigCopy === 'function') ? rigCopy(layer.rig) : layer.rig;
      }
    }
    if (!lastPose || !lastPose.j) {
      try { if (typeof defRig === 'function') lastPose = defRig(1); } catch (_) {}
    }
    if (!lastPose || !lastPose.j) return applied;

    sorted.forEach(function (item) {
      var k = item.raw;
      var f = clampInt(item.frame, 0, Math.max(0, totalFrames - 1), 0);
      var resolved = resolvePacketPose(k, lastPose);
      var pose = resolved.pose || lastPose;
      var jointCount = applyKeyframeJoints(pose, k.joints);
      var rf = frames[f];
      if (!rf) return;
      if (!rf.rig || typeof rf.rig !== 'object' || Array.isArray(rf.rig)) rf.rig = {};
      rf.rig[rigIdx] = (typeof rigCopy === 'function') ? rigCopy(pose) : pose;
      lastPose = rf.rig[rigIdx];
      var sig = '';
      try { sig = JSON.stringify(rf.rig[rigIdx]); } catch (_) {}
      applied.push({ f: f, layer: rigIdx, pose: resolved.name || null, matched: !!resolved.matched, joints: jointCount, sig: sig });
    });
    return applied;
  }

  function applyDirectorPacket(packet, opts) {
    opts = opts || {};
    var native = hasNativeProject(packet);
    if (native) {
      return importNativeProject(native, packet).then(function () {
        return { status: 'loaded', mode: 'native_project', counts: { scenes: native.scenes.length } };
      });
    }

    if (typeof commit !== 'function' || typeof sync !== 'function') {
      throw new Error('Studio is not ready (app-core not initialized).');
    }
    if (typeof frames === 'undefined' || !Array.isArray(frames) || typeof newFrame !== 'function') {
      throw new Error('Studio timeline is not ready.');
    }
    commit();

    // Update the scene already associated with this scene_id when possible; otherwise use the current scene.
    var existingIdx = findSceneIndexBySceneId(packet.scene_id);
    if (existingIdx >= 0 && typeof si !== 'undefined' && existingIdx !== si && typeof enter === 'function') {
      enter(existingIdx);
    }
    var scene = null;
    try {
      if (typeof SC !== 'undefined' && Array.isArray(SC) && SC[si]) scene = SC[si];
    } catch (_) {}
    if (!scene) throw new Error('No active scene to apply the packet to.');

    var prevSceneId = (scene.directorPacket && typeof scene.directorPacket.scene_id === 'string') ? scene.directorPacket.scene_id : null;
    var tl = isPlainObj(packet.timeline_payload) ? packet.timeline_payload : {};
    var dd = isPlainObj(packet.deep_direction) ? packet.deep_direction : {};
    var totalFrames = clampInt(tl.total_frames, 1, 600, 240);
    var fps = clampInt(tl.fps, 1, 60, 24);
    var counts = { total_frames: totalFrames, fps: fps, trimmed: 0, extended: 0 };

    // Replace previously packet-owned visuals on this scene, preserving user-authored content.
    cleanupBridgeArtifacts(scene, prevSceneId, packet.scene_id);

    // Keyframes need a rig layer. Create one if the scene has none, before growing the frame list.
    var hasKeyframes = Array.isArray(tl.keyframes) && tl.keyframes.length > 0;
    var rigIdx = ensurePacketRigLayer(hasKeyframes);

    // Trim or extend scene length to total_frames exactly.
    if (frames.length < totalFrames) {
      var need = totalFrames - frames.length;
      for (var fi = 0; fi < need; fi++) frames.push(newFrame());
      counts.extended = need;
    } else if (frames.length > totalFrames) {
      counts.trimmed = frames.length - totalFrames;
      frames.splice(totalFrames);
    }
    if (cur && typeof cur === 'object') {
      if (!Number.isFinite(+cur.f)) cur.f = 0;
      cur.f = Math.max(0, Math.min(frames.length - 1, Math.round(+cur.f)));
    }

    // FPS
    try { var fpsEl = $('fps'); if (fpsEl) fpsEl.value = String(fps); } catch (_) {}
    scene.fps = fps;

    // Camera keys: {frame, zoom, shake} -> {f,x,y,z,a,e,_bridge,shake}
    var camArr = (typeof CAM !== 'undefined' && Array.isArray(CAM)) ? CAM : [];
    if (Array.isArray(tl.camera_keys)) {
      var baseX = (typeof W !== 'undefined' ? W : 960) / 2;
      var baseY = (typeof H !== 'undefined' ? H : 540) / 2;
      tl.camera_keys.slice(0, MAX_CAMERA_KEYS).forEach(function (k) {
        if (!isPlainObj(k)) return;
        var f = clampInt(k.frame, 0, Math.max(0, totalFrames - 1), 0);
        var z = safeNum(k.zoom);
        z = Math.max(0.2, Math.min(8, z === null ? 1 : z));
        var angle = safeNum(k.angle);
        var shake = safeNum(k.shake);
        shake = shake === null ? 0 : Math.max(0, shake);
        var key = { f: f, x: baseX, y: baseY, z: z, a: angle === null ? 0 : angle, e: 1, shake: shake, _bridge: true };
        // Preserve an existing user camera key position at the same frame if present.
        for (var i = 0; i < camArr.length; i++) {
          var ex = camArr[i];
          if (!ex || ex.f !== f || ex._bridge) continue;
          key.x = Number.isFinite(+ex.x) ? +ex.x : baseX;
          key.y = Number.isFinite(+ex.y) ? +ex.y : baseY;
          key.a = angle === null ? (Number.isFinite(+ex.a) ? +ex.a : 0) : angle;
          if (ex.e !== undefined) key.e = ex.e;
          camArr.splice(i, 1);
          break;
        }
        camArr.push(key);
      });
      camArr.sort(function (a, b) { return (+a.f) - (+b.f); });
      try { CAM = camArr; } catch (_) {}
      scene.cam = camArr;
      scene.cameraTimeline = camArr;
    }

    // Captions: headline near best frame plus one short caption per beat (replaced on update).
    try {
      if (typeof CAPS !== 'undefined' && Array.isArray(CAPS)) {
        if (isPlainObj(dd.cover_blueprint) && dd.cover_blueprint.headline) {
          var best = clampInt(dd.cover_blueprint.best_frame, 0, Math.max(0, totalFrames - 1), 0);
          var headline = String(dd.cover_blueprint.headline).slice(0, 80);
          CAPS.push({ a: best, b: Math.min(totalFrames - 1, best + 48), t: headline, _bridge: packet.scene_id });
        }
        if (Array.isArray(dd.beats)) {
          dd.beats.slice(0, MAX_BEATS).forEach(function (b) {
            if (!isPlainObj(b) || !Array.isArray(b.frames)) return;
            var a = clampInt(b.frames[0], 0, Math.max(0, totalFrames - 1), 0);
            var name = String(b.name || ('Beat ' + (b.beat || ''))).slice(0, 40);
            var label = '[Beat] ' + name;
            CAPS.push({ a: a, b: Math.min(totalFrames - 1, a + 24), t: label, _bridge: packet.scene_id });
          });
        }
        scene.caps = CAPS;
        counts.captions = CAPS.filter(function (c) { return c && c._bridge === packet.scene_id; }).length;
      }
    } catch (_) {}

    // Keyframes -> rig pose keys on the primary rig layer.
    var appliedRigKeys = [];
    if (rigIdx >= 0 && hasKeyframes) {
      appliedRigKeys = applyPacketKeyframes(tl.keyframes, rigIdx, totalFrames);
    }
    counts.keyframes = appliedRigKeys.length;

    // Props: import packet props as usable bitmap assets in the Library/prop picker, tagged for replace.
    var importedProps = importPacketProps(tl, packet.scene_id, scene);
    counts.props = importedProps.length;

    // Persist packet metadata on the scene so it survives save/reopen/export.
    var sfxKeys = Array.isArray(tl.sfx_keys) ? cloneJson(tl.sfx_keys.slice(0, MAX_SFX_KEYS)) || [] : [];
    var beatList = Array.isArray(dd.beats) ? cloneJson(dd.beats.slice(0, MAX_BEATS)) || [] : [];
    var applied = {
      rigLayer: rigIdx,
      rigKeys: appliedRigKeys,
      props: importedProps.map(function (p) { return { id: p.id, label: p.label, spawn_frame: p.spawn_frame }; }),
      captions: counts.captions || 0,
      cameraFrames: Array.isArray(tl.camera_keys) ? tl.camera_keys.slice(0, MAX_CAMERA_KEYS).map(function (k) { return clampInt(k && k.frame, 0, Math.max(0, totalFrames - 1), 0); }) : [],
      sfxFrames: sfxKeys.map(function (k) { return { frame: clampInt(k && k.frame, 0, Math.max(0, totalFrames - 1), 0), cue: String((k && k.cue) || '').slice(0, 80) }; })
    };
    scene.directorApplied = applied;
    scene.directorPacket = {
      scene_id: packet.scene_id,
      timestamp: packet.timestamp,
      source_trend: isPlainObj(packet.source_trend) ? (cloneJson(packet.source_trend) || null) : null,
      deep_direction: cloneJson(dd) || {},
      timeline_payload: {
        fps: fps,
        total_frames: totalFrames,
        props: cloneJson(Array.isArray(tl.props) ? tl.props.slice(0, MAX_PROPS) : []) || [],
        keyframes: cloneJson(Array.isArray(tl.keyframes) ? tl.keyframes.slice(0, MAX_KEYFRAMES) : []) || [],
        camera_keys: cloneJson(Array.isArray(tl.camera_keys) ? tl.camera_keys.slice(0, MAX_CAMERA_KEYS) : []) || [],
        sfx_keys: cloneJson(sfxKeys) || []
      },
      packet_hash: opts.hash || null
    };
    scene.directorSfxKeys = sfxKeys;
    scene.directorBeats = beatList;
    scene.directorProps = importedProps.map(function (p) {
      return { id: p.id, label: p.label, type: p.type, spawn_frame: p.spawn_frame, propIndex: p.propIndex };
    });

    try { commit(); } catch (_) {}
    try { sync(); } catch (_) {}
    try { if (typeof draw === 'function') draw(); } catch (_) {}

    return {
      status: 'loaded',
      mode: 'director_packet',
      counts: {
        total_frames: totalFrames,
        fps: fps,
        trimmed: counts.trimmed,
        extended: counts.extended,
        keyframes: counts.keyframes,
        props: counts.props,
        captions: counts.captions || 0,
        camera_keys: Array.isArray(tl.camera_keys) ? Math.min(tl.camera_keys.length, MAX_CAMERA_KEYS) : 0,
        sfx_keys: sfxKeys.length
      }
    };
  }

  function importNativeProject(project, packet) {
    return new Promise(function (resolve, reject) {
      try {
        var name = (packet && packet.source_trend && packet.source_trend.title) ? String(packet.source_trend.title) : 'director scene';
        var ok = window.confirm('Import scene/project from Director Helper?\n\n"' + name + '"\n\nThis will replace the current open project.');
        if (!ok) { reject(new Error('Import cancelled by user.')); return; }
        Promise.resolve(unpack(project)).then(function () {
          try { sync(); } catch (_) {}
          resolve();
        }).catch(reject);
      } catch (err) { reject(err); }
    });
  }

  async function handlePacket(data, source, origin) {
    var errors = validateEnvelope(data);
    if (errors.length) {
      showToast('Studio bridge rejected packet: ' + errors[0], true);
      postAck(source, origin, data, 'error', { error: errors[0] });
      return;
    }

    var fingerprint = packetFingerprint(data);
    var prior = history[data.scene_id] || null;

    // Identical content already applied and still present in this project: safe retry duplicate.
    // If the scene is not in the current project (e.g. a different project is open), allow re-apply.
    if (prior && prior.hash && prior.hash === fingerprint && findSceneIndexBySceneId(data.scene_id) >= 0) {
      showToast('Scene already up to date: ' + data.scene_id, false);
      postAck(source, origin, data, 'loaded', { note: 'duplicate_ignored', duplicate: true, mode: prior.mode || 'director_packet' });
      return;
    }

    // An identical application is in progress (fast retries from the helper): let the first ACK settle it.
    if (inFlight[data.scene_id] === fingerprint) return;
    inFlight[data.scene_id] = fingerprint;

    var isUpdate = !!prior;
    try {
      var result = await applyDirectorPacket(data, { hash: fingerprint, replace: isUpdate });
      persistHistoryEntry(data.scene_id, fingerprint, result.mode);
      var title = data.source_trend && data.source_trend.title ? data.source_trend.title : data.scene_id;
      var c = result.counts || {};
      var summary = c.total_frames ? (' (' + c.total_frames + ' frames, ' + (c.keyframes || 0) + ' pose keys, ' + (c.props || 0) + ' props)') : '';
      showToast((isUpdate ? 'Director scene updated: ' : 'Director scene loaded: ') + title + summary, false);
      var extra = {
        mode: result.mode,
        replaced: isUpdate,
        counts: c,
        hash: fingerprint
      };
      if (isUpdate) extra.note = 'scene_updated';
      postAck(source, origin, data, 'loaded', extra);
    } catch (err) {
      var msg = err && err.message ? err.message : String(err);
      showToast('Studio bridge import failed: ' + msg, true);
      postAck(source, origin, data, 'error', { error: msg });
    } finally {
      if (inFlight[data.scene_id] === fingerprint) delete inFlight[data.scene_id];
    }
  }

  function onMessage(event) {
    var data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.protocol !== PROTOCOL) return; // ignore unrelated messages

    if (!isAllowedOrigin(event.origin)) {
      console.warn('[studio-bridge] Blocked message from origin:', event.origin);
      // Do not ACK unknown origins (avoid oracle).
      return;
    }

    // allow helper to ping
    if (data.event === 'PING') {
      setBridgeStatus('Bridge: PING', 'from ' + event.origin, 'ok');
      postAck(event.source, event.origin, data, 'ready', { event_echo: 'PING' });
      return;
    }

    if (data.event === 'DIRECTOR_SCENE_READY') {
      setBridgeStatus('Bridge: packet', 'from ' + event.origin + ' / scene ' + (data.scene_id || '?'), 'ok');
      handlePacket(data, event.source, event.origin);
      return;
    }
  }

  function bindImportButton() {
    var btn = $('importScenePacketBtn');
    var input = $('importScenePacketInput');
    if (!btn || !input) return;
    btn.addEventListener('click', function () { input.click(); });
    input.addEventListener('change', async function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        var text = await f.text();
        var data = JSON.parse(text);
        // local file import: treat as trusted (user action).
        var errors = validateEnvelope(data);
        if (errors.length) {
          // Also allow raw native project JSON for convenience.
          if (data && typeof data === 'object' && Array.isArray(data.scenes)) {
            if (!window.confirm('Import this native project JSON? This will replace the current project.')) return;
            await unpack(data);
            sync();
            showToast('Native project imported.', false);
            return;
          }
          throw new Error(errors[0]);
        }
        await handlePacket(data, { postMessage: function(){} }, location.origin || 'null');
      } catch (err) {
        showToast('Scene packet import failed: ' + (err && err.message ? err.message : err), true);
      }
    });
  }

  function announceReady() {
    try {
      // If opened by a director helper, announce readiness.
      if (window.opener && typeof window.opener.postMessage === 'function') {
        // We don't know the exact origin; the opener should filter by protocol.
        // Send to * only for READY signal with no sensitive data.
        window.opener.postMessage({ protocol: PROTOCOL, version: VERSION, event: 'STUDIO_READY', timestamp: nowIso() }, '*');
        setBridgeStatus('Bridge: ready', 'STUDIO_READY sent to opener', 'ok');
      } else {
        setBridgeStatus('Bridge: idle', 'No opener yet; waiting for packet', '');
      }
    } catch (_) {}
  }

  window.studioBridge = {
    protocol: PROTOCOL,
    version: VERSION,
    getAllowedOrigins: getAllowedOrigins,
    setAllowedOrigins: function (list) {
      var arr = Array.isArray(list) ? list : String(list || '').split(',');
      var clean = arr.map(normalizeOrigin).filter(Boolean);
      localStorage.setItem(STORAGE_KEY, clean.join(','));
      return clean;
    },
    allowNullOrigin: function (on) { localStorage.setItem('stickman_bridge_allow_null_origin', on ? '1' : '0'); return !!on; },
    // Diagnostics / tests
    packetFingerprint: packetFingerprint,
    getHistory: function () { return JSON.parse(JSON.stringify(history)); },
    resetHistory: function () {
      history = Object.create(null);
      try { localStorage.removeItem(HISTORY_KEY); localStorage.removeItem(SEEN_KEY); } catch (_) {}
    },
    findSceneIndexBySceneId: findSceneIndexBySceneId
  };

  window.addEventListener('message', onMessage);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ bindImportButton(); announceReady(); });
  else { bindImportButton(); announceReady(); }

  console.log('[studio-bridge] ready', { protocol: PROTOCOL, version: VERSION });
})();
