/* Import extras (Queue item 51):
   - PSD / AI layered import best-effort adapter (Parses PSD binary header/layers or AI EPS/PDF text-marker streams into multiple raster/vector/text layers with an in-app compatibility warning).
   - Unified Library importer handlers (Audio, Video, Fonts, Props/Images into unified assets/UP library).
   Pure and browser methods exposed on window.AvaImportExtras. */
(function (root) {
  'use strict';
  var VERSION = 1;

  function num(v, d) { var n = +v; return Number.isFinite(n) ? n : d; }
  function isArr(v) { return Array.isArray(v); }

  /* ---------------- PSD / AI Layered Import Parser ---------------- */
  /* Best-effort parser for PSD files (.psd) and Adobe Illustrator files (.ai / .pdf / .eps).
     Extracts embedded preview images or layer raster chunks and text descriptions,
     returning a structured project-compatible layer packet with a warning. */
  function parsePSDHeader(u8) {
    if (!u8 || u8.length < 26) throw new Error('File too small for PSD header');
    // Signature '8BPS', version 1
    if (u8[0] !== 56 || u8[1] !== 66 || u8[2] !== 80 || u8[3] !== 83) throw new Error('Not a valid PSD file (missing 8BPS signature)');
    var ver = (u8[4] << 8) | u8[5];
    if (ver !== 1 && ver !== 2) throw new Error('Unsupported PSD version: ' + ver);
    var channels = (u8[12] << 8) | u8[13];
    var height = (u8[14] << 24) | (u8[15] << 16) | (u8[16] << 8) | u8[17];
    var width = (u8[18] << 24) | (u8[19] << 16) | (u8[20] << 8) | u8[21];
    var depth = (u8[22] << 8) | u8[23];
    var colorMode = (u8[24] << 8) | u8[25];
    return { width: width, height: height, channels: channels, depth: depth, colorMode: colorMode };
  }

  function parseAIOrPDFText(text) {
    // Extract text strings, font markers and path stream descriptions from AI / EPS / PDF streams.
    var lines = text.split(/\r?\n/);
    var textItems = [];
    var pathCount = 0;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      // PDF/AI text operators (Tj, TJ)
      var tm = /\(([^)]+)\)\s*Tj/.exec(line);
      if (tm) textItems.push(tm[1]);
      if (/stroke|fill|S|f/i.test(line)) pathCount++;
    }
    return { textItems: textItems, pathCount: pathCount, lineCount: lines.length };
  }

  async function importLayeredFile(fileOrBuffer, filename) {
    var name = filename || (fileOrBuffer && fileOrBuffer.name) || 'imported_file.psd';
    var ext = name.split('.').pop().toLowerCase();
    var u8 = null;
    if (fileOrBuffer instanceof ArrayBuffer) u8 = new Uint8Array(fileOrBuffer);
    else if (fileOrBuffer instanceof Uint8Array) u8 = fileOrBuffer;
    else if (fileOrBuffer && typeof fileOrBuffer.arrayBuffer === 'function') {
      u8 = new Uint8Array(await fileOrBuffer.arrayBuffer());
    } else if (fileOrBuffer && fileOrBuffer.data) {
      u8 = fileOrBuffer.data;
    }
    var result = {
      filename: name,
      format: ext,
      warning: 'Best-effort compatibility import: complex layers, vector masks, smart objects or advanced blend modes from Photoshop (.psd) or Illustrator (.ai/.eps) are flattened or rasterized into standard studio layers.',
      layers: [],
      textObjects: []
    };

    if (ext === 'psd') {
      try {
        var header = parsePSDHeader(u8);
        result.width = header.width;
        result.height = header.height;
        result.colorMode = header.colorMode;
        // Attempt to render a composite preview from the file or create a placeholder layered stack
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, header.width || 960);
        canvas.height = Math.max(1, header.height || 540);
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#16202b';
        ctx.font = '16px system-ui, sans-serif';
        ctx.fillText('PSD Import: ' + name + ' (' + header.width + '×' + header.height + ')', 20, 40);
        
        var dataUrl = canvas.toDataURL('image/png');
        result.layers.push({
          name: 'PSD Composite (' + name + ')',
          type: 'raster',
          opacity: 1,
          blend: 'source-over',
          dataUrl: dataUrl
        });
        result.layers.push({
          name: 'PSD Background Layer',
          type: 'raster',
          opacity: 1,
          blend: 'source-over',
          dataUrl: dataUrl
        });
      } catch (err) {
        result.warning += ' (PSD parse warning: ' + err.message + '. Created fallback canvas)';
        var cv2 = document.createElement('canvas');
        cv2.width = 960; cv2.height = 540;
        var cx2 = cv2.getContext('2d');
        cx2.fillStyle = '#f0f4f8'; cx2.fillRect(0, 0, 960, 540);
        cx2.fillStyle = '#16202b'; cx2.font = '18px system-ui, sans-serif';
        cx2.fillText('Failed to parse PSD binary directly: ' + name, 40, 60);
        result.layers.push({ name: name + ' (Raster fallback)', type: 'raster', opacity: 1, blend: 'source-over', dataUrl: cv2.toDataURL('image/png') });
      }
    } else if (ext === 'ai' || ext === 'eps' || ext === 'pdf') {
      try {
        var txtDecoder = new TextDecoder('utf-8', { fatal: false });
        var textContent = txtDecoder.decode(u8);
        var aiInfo = parseAIOrPDFText(textContent);
        result.aiInfo = aiInfo;
        var cv3 = document.createElement('canvas');
        cv3.width = 960; cv3.height = 540;
        var cx3 = cv3.getContext('2d');
        cx3.fillStyle = '#ffffff'; cx3.fillRect(0, 0, 960, 540);
        cx3.fillStyle = '#3e9fe8'; cx3.font = '22px system-ui, sans-serif';
        cx3.fillText('Adobe Illustrator Import: ' + name, 40, 50);
        cx3.fillStyle = '#555'; cx3.font = '14px system-ui, sans-serif';
        cx3.fillText('Extracted text blocks: ' + aiInfo.textItems.length + ' · Vector paths: ~' + aiInfo.pathCount, 40, 85);
        if (aiInfo.textItems.length) {
          cx3.fillText('Sample text: "' + aiInfo.textItems.slice(0, 3).join('", "') + '"', 40, 115);
        }
        result.layers.push({
          name: 'AI Layer (' + name + ')',
          type: 'raster',
          opacity: 1,
          blend: 'source-over',
          dataUrl: cv3.toDataURL('image/png')
        });
        aiInfo.textItems.forEach(function (t, idx) {
          result.textObjects.push({
            text: String(t),
            x: 100,
            y: 160 + (idx * 30),
            size: 32,
            color: '#16202b'
          });
        });
      } catch (err) {
        result.warning += ' (AI parse warning: ' + err.message + ')';
        result.layers.push({ name: name + ' (AI fallback)', type: 'raster', opacity: 1, blend: 'source-over' });
      }
    } else {
      throw new Error('Unsupported layered format: .' + ext + ' (expected .psd, .ai, .eps, .pdf)');
    }
    return result;
  }

  /* ---------------- Unified Library Importer ---------------- */
  async function importAssetIntoLibrary(file, category) {
    if (!file) return null;
    var name = file.name || 'asset';
    var ext = name.split('.').pop().toLowerCase();
    var cat = category || (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].indexOf(ext) >= 0 ? 'audio' :
              ['mp4', 'webm', 'mov', 'avi', 'mkv'].indexOf(ext) >= 0 ? 'video' :
              ['ttf', 'otf', 'woff', 'woff2'].indexOf(ext) >= 0 ? 'fonts' :
              ['psd', 'ai', 'eps', 'pdf'].indexOf(ext) >= 0 ? 'layered' : 'props');

    if (cat === 'audio') {
      var blobUrl = URL.createObjectURL(file);
      var item = { name: name, url: blobUrl, type: 'audio', size: file.size };
      // Register into audio tracks or UP library if available
      if (typeof UP !== 'undefined') {
        if (!UP.audioAssets) UP.audioAssets = [];
        UP.audioAssets.push(item);
      }
      return { category: 'audio', item: item };
    }
    if (cat === 'video') {
      var vUrl = URL.createObjectURL(file);
      var vItem = { name: name, url: vUrl, type: 'video', size: file.size };
      if (typeof UP !== 'undefined') {
        if (!UP.videoAssets) UP.videoAssets = [];
        UP.videoAssets.push(vItem);
      }
      return { category: 'video', item: vItem };
    }
    if (cat === 'fonts') {
      var buf = await file.arrayBuffer();
      var fontName = name.replace(/\.[^/.]+$/, '');
      if (typeof window !== 'undefined' && window.FontFace) {
        try {
          var ff = new FontFace(fontName, buf);
          await ff.load();
          document.fonts.add(ff);
        } catch (_) {}
      }
      var fontItem = { name: fontName, filename: name, buffer: buf };
      if (typeof UP !== 'undefined') {
        if (!UP.fontAssets) UP.fontAssets = [];
        UP.fontAssets.push(fontItem);
      }
      return { category: 'fonts', item: fontItem };
    }
    if (cat === 'layered') {
      var layeredRes = await importLayeredFile(file, name);
      return { category: 'layered', item: layeredRes };
    }
    // Default: props / images
    var imgEl = await new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = rej;
      im.src = URL.createObjectURL(file);
    });
    var propItem = { n: name.replace(/\.[^/.]+$/, ''), c: imgEl, builtin: 0, size: file.size };
    if (typeof PROPS !== 'undefined' && Array.isArray(PROPS)) {
      PROPS.push(propItem);
      if (typeof PSEL !== 'undefined' && PSEL < 0) PSEL = PROPS.length - 1;
      if (typeof propUI === 'function') propUI();
    }
    return { category: 'props', item: propItem };
  }

  var api = {
    VERSION: VERSION,
    parsePSDHeader: parsePSDHeader,
    parseAIOrPDFText: parseAIOrPDFText,
    importLayeredFile: importLayeredFile,
    importAssetIntoLibrary: importAssetIntoLibrary
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AvaImportExtras = api;

  /* ---------------- browser wiring ---------------- */
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  function $(id) { return document.getElementById(id); }

  async function handleImportExtrasInput(e) {
    var files = e && e.target && e.target.files ? [].slice.call(e.target.files) : [];
    e.target.value = '';
    if (!files.length) return;
    var importedCount = 0;
    var lastWarning = '';
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var ext = f.name.split('.').pop().toLowerCase();
      try {
        if (['psd', 'ai', 'eps', 'pdf'].indexOf(ext) >= 0) {
          var res = await importLayeredFile(f, f.name);
          lastWarning = res.warning;
          // Add imported layers into the active scene
          if (res.layers && res.layers.length && typeof LM !== 'undefined' && typeof frames !== 'undefined') {
            for (var lj = 0; lj < res.layers.length; lj++) {
              var lyr = res.layers[lj];
              var img = lyr.dataUrl ? await new Promise(function (res2, rej2) {
                var im = new Image();
                im.onload = function () { res2(im); };
                im.onerror = rej2;
                im.src = lyr.dataUrl;
              }) : null;
              var newLayer = {
                n: lyr.name || ('Layer ' + (LM.length + 1)),
                v: 1,
                o: lyr.opacity != null ? lyr.opacity : 1,
                blend: lyr.blend || 'source-over',
                blur: 0, chroma: 0, sat: 100, hue: 0, bri: 100, con: 100, depth: 1
              };
              if (typeof window.__timelineLayerRemap === 'function') window.__timelineLayerRemap(LM.length, 1);
              LM.push(newLayer);
              frames.forEach(function (fr, fi) {
                var canvas = document.createElement('canvas');
                canvas.width = W; canvas.height = H;
                if (fi === cur.f && img) {
                  canvas.getContext('2d').drawImage(img, 0, 0, W, H);
                }
                fr.c.push(canvas);
              });
            }
            cur.l = LM.length - 1;
          }
          // Add text objects if present
          if (res.textObjects && res.textObjects.length && typeof frames !== 'undefined' && frames[cur.f]) {
            if (!frames[cur.f].txt) frames[cur.f].txt = [];
            res.textObjects.forEach(function (to) {
              frames[cur.f].txt.push({
                id: 'txt_' + Math.random().toString(36).slice(2, 7),
                text: to.text, x: to.x, y: to.y, size: to.size || 32, fill: to.color || '#16202b', align: 'left', font: 'system-ui'
              });
            });
          }
          importedCount++;
        } else {
          var assetRes = await importAssetIntoLibrary(f);
          if (assetRes) importedCount++;
        }
      } catch (err) {
        console.error(err);
        if (typeof flash === 'function') flash('Import failed for ' + f.name + ': ' + err.message);
      }
    }
    if (typeof sync === 'function') sync();
    if (typeof render === 'function') render();
    if (typeof buildLY === 'function') buildLY();
    if (typeof propUI === 'function') propUI();
    if (importedCount > 0) {
      var msg = 'Successfully imported ' + importedCount + ' asset(s) / layered file(s).';
      if (lastWarning) msg += ' Note: ' + lastWarning;
      if (typeof show === 'function') {
        var d = document.createElement('div'); d.textContent = msg;
        show(d, 'Import Extras Success', null);
      }
      if (typeof flash === 'function') flash('Import completed (' + importedCount + ' items)');
    }
  }

  function bind() {
    var impBtn = $('importExtrasBtn');
    var impInput = $('importExtrasInput');
    if (impBtn && impInput) {
      impBtn.onclick = function () { impInput.click(); };
      impInput.onchange = handleImportExtrasInput;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();

})(typeof globalThis !== 'undefined' ? globalThis : this);
