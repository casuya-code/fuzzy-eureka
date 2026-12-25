/* Studio Bridge (receiver) - accepts scene packets from trusted director/helper sites.
 * Protocol: stickman-studio-bus v1.0
 * Supports:
 *  - DIRECTOR_SCENE_READY (scene packet) -> applies camera/captions/meta safely, ACKs
 *  - native project import via timeline_payload.project or packet.project
 */
(function () {
  'use strict';

  var PROTOCOL = 'stickman-studio-bus';
  var VERSION = '1.0';
  var STORAGE_KEY = 'stickman_bridge_allowed_origins';
  var SEEN_KEY = 'stickman_bridge_seen_scene_ids';
  var seenIds = loadSeen();

  function $(id) { return document.getElementById(id); }
  function nowIso() { return new Date().toISOString(); }

  function loadSeen() {
    try {
      var raw = localStorage.getItem(SEEN_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.slice(0, 200) : []);
    } catch (_) { return new Set(); }
  }
  function persistSeen(id) {
    try {
      seenIds.add(id);
      var arr = Array.from(seenIds).slice(-200);
      localStorage.setItem(SEEN_KEY, JSON.stringify(arr));
    } catch (_) {}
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
    var el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;max-width:min(420px,calc(100vw - 32px));padding:10px 12px;border-radius:8px;font:12px/1.45 ui-monospace,monospace;box-shadow:0 8px 24px rgba(0,0,0,.25);border:1px solid ' + (isErr ? '#a44' : '#3a7') + ';background:' + (isErr ? '#2a1414' : '#12241b') + ';color:' + (isErr ? '#f2caca' : '#d7f3e6') + ';opacity:0;transition:opacity .18s ease,transform .18s ease;transform:translateY(6px)';
    document.body.appendChild(el);
    requestAnimationFrame(function(){ el.style.opacity='1'; el.style.transform='translateY(0)'; });
    setTimeout(function(){ el.style.opacity='0'; el.style.transform='translateY(6px)'; setTimeout(function(){ el.remove(); }, 220); }, 3200);
  }

  function validateEnvelope(data) {
    var errors = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) { errors.push('Packet must be a JSON object.'); return errors; }
    if (data.protocol !== PROTOCOL) errors.push('Invalid protocol.');
    if (data.version !== VERSION) errors.push('Unsupported version.');
    if (data.event !== 'DIRECTOR_SCENE_READY') errors.push('Unsupported event.');
    if (!data.scene_id || typeof data.scene_id !== 'string') errors.push('Missing scene_id.');
    if (!data.timestamp || typeof data.timestamp !== 'string') errors.push('Missing timestamp.');
    return errors;
  }

  function hasNativeProject(data) {
    if (data && data.project && typeof data.project === 'object' && Array.isArray(data.project.scenes)) return data.project;
    if (data && data.timeline_payload && typeof data.timeline_payload === 'object' && data.timeline_payload.project && Array.isArray(data.timeline_payload.project.scenes)) return data.timeline_payload.project;
    if (data && data.timeline_payload && typeof data.timeline_payload === 'object' && Array.isArray(data.timeline_payload.scenes)) return data.timeline_payload;
    return null;
  }

  function ensureSceneForPacket(packet) {
    // Apply to current scene non-destructively, but make it explicit.
    // If user wants a fresh scene, they can import a native project; for director packets we update current scene.
    if (typeof commit === 'function') commit();
    if (!Array.isArray(window.SC) && typeof SC !== 'undefined') window.SC = SC;
    return true;
  }

  function applyDirectorPacket(packet) {
    var native = hasNativeProject(packet);
    if (native) {
      return importNativeProject(native, packet).then(function () {
        return { status: 'loaded', mode: 'native_project' };
      });
    }

    if (typeof commit !== 'function' || typeof sync !== 'function') {
      throw new Error('Studio is not ready (app-core not initialized).');
    }
    commit();

    var tl = packet.timeline_payload || {};
    var dd = packet.deep_direction || {};
    var totalFrames = clampInt(tl.total_frames, 1, 600, 240);
    var fps = clampInt(tl.fps, 1, 60, 24);

    // Ensure frame count
    if (typeof frames !== 'undefined' && Array.isArray(frames) && typeof newFrame === 'function') {
      while (frames.length < totalFrames) frames.push(newFrame());
      // Do not trim automatically (non-destructive).
    }

    // FPS
    try { var fpsEl = $('fps'); if (fpsEl) fpsEl.value = String(fps); } catch (_) {}

    // Camera keys mapping: {frame, zoom, shake} -> {f,x,y,z,a,e}
    if (Array.isArray(tl.camera_keys) && tl.camera_keys.length) {
      var baseX = (typeof W !== 'undefined' ? W : 960) / 2;
      var baseY = (typeof H !== 'undefined' ? H : 540) / 2;
      if (typeof CAM === 'undefined' || !Array.isArray(CAM)) { window.CAM = []; }
      var camArr = (typeof CAM !== 'undefined' && Array.isArray(CAM)) ? CAM : window.CAM;
      tl.camera_keys.forEach(function (k) {
        if (!k || typeof k !== 'object') return;
        var f = clampInt(k.frame, 0, 99999, 0);
        var z = typeof k.zoom === 'number' && isFinite(k.zoom) ? k.zoom : 1;
        z = Math.max(0.2, Math.min(8, z));
        var a = typeof k.angle === 'number' && isFinite(k.angle) ? k.angle : 0;
        var key = { f: f, x: baseX, y: baseY, z: z, a: a, e: 1 };
        // preserve existing key position if present
        for (var i = 0; i < camArr.length; i++) {
          if (camArr[i] && camArr[i].f === f) { key.x = camArr[i].x; key.y = camArr[i].y; key.a = camArr[i].a || a; camArr.splice(i, 1); break; }
        }
        camArr.push(key);
      });
      camArr.sort(function (a, b) { return a.f - b.f; });
      if (typeof CAM !== 'undefined') { CAM = camArr; } else { window.CAM = camArr; }
      try { if (typeof SC !== 'undefined' && SC[si]) SC[si].cam = camArr; } catch (_) {}
    }

    // Captions: headline as a caption near best frame (non-destructive add)
    try {
      if (dd.cover_blueprint && dd.cover_blueprint.headline && typeof CAPS !== 'undefined' && Array.isArray(CAPS)) {
        var best = clampInt(dd.cover_blueprint.best_frame, 0, totalFrames, 0);
        var headline = String(dd.cover_blueprint.headline).slice(0, 80);
        var exists = CAPS.some(function (c) { return c && c.t === headline && c.a === best; });
        if (!exists) CAPS.push({ a: best, b: Math.min(totalFrames - 1, best + 48), t: headline });
      }
      // Beat markers as short captions (optional, lightweight)
      if (Array.isArray(dd.beats) && typeof CAPS !== 'undefined' && Array.isArray(CAPS)) {
        dd.beats.forEach(function (b) {
          if (!b || !Array.isArray(b.frames)) return;
          var a = clampInt(b.frames[0], 0, totalFrames, 0);
          var name = String(b.name || ('Beat ' + b.beat)).slice(0, 40);
          var label = '[Beat] ' + name;
          var exists = CAPS.some(function (c) { return c && c.t === label && c.a === a; });
          if (!exists) CAPS.push({ a: a, b: Math.min(totalFrames - 1, a + 24), t: label });
        });
      }
    } catch (_) {}

    // Store packet on scene for reference/debug (non-rendering metadata).
    try {
      if (typeof SC !== 'undefined' && SC[si]) {
        SC[si].directorPacket = {
          scene_id: packet.scene_id,
          timestamp: packet.timestamp,
          source_trend: packet.source_trend || null,
          deep_direction: dd,
          timeline_payload_summary: {
            fps: fps,
            total_frames: totalFrames,
            props: Array.isArray(tl.props) ? tl.props.length : 0,
            keyframes: Array.isArray(tl.keyframes) ? tl.keyframes.length : 0,
            camera_keys: Array.isArray(tl.camera_keys) ? tl.camera_keys.length : 0,
            sfx_keys: Array.isArray(tl.sfx_keys) ? tl.sfx_keys.length : 0
          }
        };
        SC[si].directorSfxKeys = Array.isArray(tl.sfx_keys) ? tl.sfx_keys.slice(0, 500) : [];
        SC[si].directorBeats = Array.isArray(dd.beats) ? dd.beats : [];
        SC[si].fps = fps;
      }
    } catch (_) {}

    try { commit(); } catch (_) {}
    try { sync(); } catch (_) {}
    try { if (typeof draw === 'function') draw(); } catch (_) {}

    return Promise.resolve({ status: 'loaded', mode: 'director_packet' });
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

  function clampInt(v, min, max, fallback) {
    var n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    n = Math.round(n);
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  async function handlePacket(data, source, origin) {
    var errors = validateEnvelope(data);
    if (errors.length) {
      showToast('Studio bridge rejected packet: ' + errors[0], true);
      postAck(source, origin, data, 'error', { error: errors[0] });
      return;
    }

    if (seenIds.has(data.scene_id)) {
      showToast('Scene already received: ' + data.scene_id, false);
      postAck(source, origin, data, 'loaded', { note: 'duplicate_ignored' });
      return;
    }

    try {
      var result = await applyDirectorPacket(data);
      persistSeen(data.scene_id);
      showToast('Director scene loaded: ' + (data.source_trend && data.source_trend.title ? data.source_trend.title : data.scene_id), false);
      postAck(source, origin, data, 'loaded', { mode: result.mode });
    } catch (err) {
      var msg = err && err.message ? err.message : String(err);
      showToast('Studio bridge import failed: ' + msg, true);
      postAck(source, origin, data, 'error', { error: msg });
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
    allowNullOrigin: function (on) { localStorage.setItem('stickman_bridge_allow_null_origin', on ? '1' : '0'); return !!on; }
  };

  window.addEventListener('message', onMessage);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ bindImportButton(); announceReady(); });
  else { bindImportButton(); announceReady(); }

  console.log('[studio-bridge] ready', { protocol: PROTOCOL, version: VERSION });
})();
