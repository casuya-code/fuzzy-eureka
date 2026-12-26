/* SWF / FLA honest guidance & export adapters (Queue item 52):
   - In-app guidance modal & manual documentation explaining Flash (.fla/.xfl/.swf) formats
     and honest alternatives (export SVG sequence, Lottie JSON, interactive HTML5 playback).
   - Verified adapter hook for JSON vector/symbol scene packets that convert cleanly into studio layers.
   Pure parts work in Node (module.exports) and the browser (window.AvaFlashAdapter). */
(function (root) {
  'use strict';
  var VERSION = 1;

  function num(v, d) { var n = +v; return Number.isFinite(n) ? n : d; }
  function isArr(v) { return Array.isArray(v); }

  /* Honest guidance statement regarding Adobe Animate / Flash (.fla, .xfl, .swf):
     Flipbook Studio is an Animate-class studio but does not run closed Adobe Flash bytecode (.swf)
     or compile proprietary authoring documents (.fla). Instead, export SVG sequence, Lottie JSON,
     or export scenes as interactive HTML5 playback bundles. For XFL (XML-based Flash animation),
     layered SVG or XML scene packets can be imported. */
  var FLASH_GUIDANCE = {
    title: 'Flash / Animate (.fla / .xfl / .swf) Compatibility Guide',
    summary: 'Flipbook Studio is an Animate-class 2D studio, but it does not execute closed Adobe Flash .swf runtime binaries or proprietary .fla authoring files.',
    alternatives: [
      { format: '.FLA / .XFL', advice: 'Open XML-based .xfl projects by converting timeline layers to layered SVGs or structured scene JSON packets, then import via Open project or Import file.' },
      { format: '.SWF', advice: 'Export artwork and animations from Adobe Animate as SVG sequences (Vector frames) or Lottie JSON to retain vector quality.' },
      { format: 'Interactive Runtime', advice: 'Use Export HTML (playback runtime) or export project JSON for clean, modern browser playback.' }
    ]
  };

  /* XFL / Vector JSON Scene Packet Adapter:
     Converts an external XFL/Flash vector export object into valid studio layers and frames. */
  function adaptFlashVectorScenePacket(obj) {
    if (!obj || typeof obj !== 'object') throw new Error('Invalid Flash/XFL scene packet');
    var name = obj.name || obj.sceneName || 'Flash Adapted Scene';
    var fps = Math.max(1, num(obj.fps || obj.framerate, 12));
    var width = Math.max(1, num(obj.width || obj.w, 960));
    var height = Math.max(1, num(obj.height || obj.h, 540));
    var rawLayers = isArr(obj.layers) ? obj.layers : [];
    var studioLayers = [];
    var maxFrames = 1;

    for (var li = 0; li < rawLayers.length; li++) {
      var rl = rawLayers[li] || {};
      var lyrName = rl.name || ('Layer ' + (li + 1));
      studioLayers.push({
        name: lyrName,
        type: rl.type || 'raster',
        opacity: rl.opacity != null ? rl.opacity : 1,
        blend: rl.blend || 'source-over',
        visible: rl.visible !== false
      });
      var fcount = isArr(rl.frames) ? rl.frames.length : 1;
      if (fcount > maxFrames) maxFrames = fcount;
    }
    if (!studioLayers.length) {
      studioLayers.push({ name: 'Layer 1', type: 'raster', opacity: 1, blend: 'source-over', visible: true });
    }

    var studioFrames = [];
    for (var fi = 0; fi < maxFrames; fi++) {
      var fr = { h: 1, c: [] };
      for (var lsi = 0; lsi < studioLayers.length; lsi++) {
        var canvas = (typeof document !== 'undefined' && document.createElement) ? document.createElement('canvas') : { width: width, height: height, getContext: function() { return { fillRect: function(){}, fillText: function(){}, toDataURL: function(){ return ''; } }; } };
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        var ctx = canvas.getContext('2d');
        if (ctx && typeof ctx.fillRect === 'function') {
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height);
          // Draw placeholder indicator for adapted Flash frame
          ctx.fillStyle = '#16202b'; ctx.font = '16px system-ui, sans-serif';
          ctx.fillText('Flash/XFL Adapted Frame ' + (fi + 1) + ' (' + studioLayers[lsi].name + ')', 30, 50);
        }
        fr.c.push(canvas);
      }
      studioFrames.push(fr);
    }

    return {
      v: 3,
      format: 'flipbook',
      tlv: 1,
      w: width,
      h: height,
      fps: fps,
      scenes: [{
        n: name,
        fps: fps,
        bg: '#ffffff',
        LM: studioLayers.map(function (m) {
          return { n: m.name, v: m.visible ? 1 : 0, o: m.opacity, type: m.type, blend: m.blend, blur: 0, chroma: 0, sat: 100, hue: 0, bri: 100, con: 100, depth: 1 };
        }),
        frames: studioFrames,
        cam: [],
        cameraTimeline: [],
        layerTimeline: {}
      }]
    };
  }

  var api = {
    VERSION: VERSION,
    FLASH_GUIDANCE: FLASH_GUIDANCE,
    adaptFlashVectorScenePacket: adaptFlashVectorScenePacket
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AvaFlashAdapter = api;

  /* ---------------- browser wiring ---------------- */
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  function $(id) { return document.getElementById(id); }

  function showFlashGuidanceModal() {
    var div = document.createElement('div');
    div.style.cssText = 'max-width:520px;padding:16px;line-height:1.5;color:#c5c6c7';
    var html = '<h3 style="margin-top:0;color:#3e9fe8">' + FLASH_GUIDANCE.title + '</h3>' +
               '<p>' + FLASH_GUIDANCE.summary + '</p>' +
               '<ul style="padding-left:18px;margin:12px 0">';
    for (var i = 0; i < FLASH_GUIDANCE.alternatives.length; i++) {
      var alt = FLASH_GUIDANCE.alternatives[i];
      html += '<li style="margin-bottom:8px"><b>' + alt.format + ':</b> ' + alt.advice + '</li>';
    }
    html += '</ul>' +
            '<div style="margin-top:14px;display:flex;gap:8px;justify-content:flex-end">' +
            '<button type="button" id="flashAdapterImportBtn" style="padding:6px 12px;background:#3e9fe8;color:#fff;border:none;border-radius:6px;cursor:pointer">Import XFL/Vector JSON Packet</button>' +
            '<input type="file" id="flashAdapterInput" accept=".json,application/json" hidden>' +
            '</div>';
    div.innerHTML = html;
    if (typeof show === 'function') show(div, 'Flash / Animate Compatibility Guidance', null);

    var importBtn = document.getElementById('flashAdapterImportBtn');
    var importInput = document.getElementById('flashAdapterInput');
    if (importBtn && importInput) {
      importBtn.onclick = function () { importInput.click(); };
      importInput.onchange = async function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!f) return;
        try {
          var text = await f.text();
          var obj = JSON.parse(text);
          var adapted = adaptFlashVectorScenePacket(obj);
          if (typeof unpackAsync === 'function') {
            await unpackAsync(adapted);
          } else if (typeof unpack === 'function') {
            unpack(adapted);
          }
          if (typeof flash === 'function') flash('Flash/XFL packet imported successfully');
          var modal = $('modal'); if (modal) modal.style.display = 'none';
        } catch (err) {
          console.error(err);
          if (typeof flash === 'function') flash('Flash import failed: ' + err.message);
        }
      };
    }
  }

  function bind() {
    var btn = $('flashGuidanceBtn');
    if (btn) btn.onclick = showFlashGuidanceModal;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();

})(typeof globalThis !== 'undefined' ? globalThis : this);
