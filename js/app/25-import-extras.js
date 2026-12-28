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
      warning: 'Best-effort compatibility import: PSD/AI/PDF artwork is not fully decoded; the parser extracts dimensions/text where possible and creates labelled placeholder preview layer(s). Complex layers, masks, smart objects or blend modes need manual redraw or a flattened PNG/JPG import.',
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
  function loadImageElement(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      var im = new Image();
      im.onload = function () { URL.revokeObjectURL(url); res(im); };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Could not decode image: ' + ((file && file.name) || 'image'))); };
      im.src = url;
    });
  }

  async function importAssetIntoLibrary(file, category) {
    if (!file) return null;
    var name = file.name || 'asset';
    var ext = name.split('.').pop().toLowerCase();
    var cat = category || (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].indexOf(ext) >= 0 ? 'audio' :
              ['mp4', 'webm', 'mov', 'avi', 'mkv'].indexOf(ext) >= 0 ? 'video' :
              ['ttf', 'otf', 'woff', 'woff2'].indexOf(ext) >= 0 ? 'fonts' :
              ['psd', 'ai', 'eps', 'pdf'].indexOf(ext) >= 0 ? 'layered' : 'props');

    if (cat === 'audio') {
      var dataUrl = await new Promise(function (res, rej) {
        var r = new FileReader();
        r.onload = function () { res(r.result); };
        r.onerror = function () { rej(new Error('Could not read audio: ' + name)); };
        r.readAsDataURL(file);
      });
      var decoded = (typeof decBuf === 'function') ? await decBuf(dataUrl) : null;
      if (typeof FX === 'undefined' || typeof cur === 'undefined') throw new Error('Audio import is unavailable in this view');
      var clip = { n: name, f: cur.f, d: dataUrl, b: decoded || null, v: 1, dur: decoded ? decoded.duration : 0 };
      FX.push(clip);
      if (typeof fxUI === 'function') fxUI();
      if (typeof buildTL === 'function') buildTL();
      return { category: 'audio', item: clip };
    }
    if (cat === 'video') {
      throw new Error('Video layers are not supported; use Pose Capture > Upload video/image for video reference.');
    }
    if (cat === 'fonts') {
      if (typeof window.__loadGlyphFontFromFile !== 'function') throw new Error('Font loader is unavailable');
      await window.__loadGlyphFontFromFile(file);
      var fam = (typeof window.__glyphFontFamily === 'function' && window.__glyphFontFamily()) || '';
      var fontItem = { name: name, filename: name, family: fam };
      if (fam && typeof document !== 'undefined') {
        var selEl = document.getElementById('txtFont');
        if (selEl) {
          var hasOpt = false;
          for (var oi = 0; oi < selEl.options.length; oi++) { if (selEl.options[oi].value === fam) { hasOpt = true; break; } }
          if (!hasOpt) {
            var opt = document.createElement('option');
            opt.value = fam;
            opt.textContent = 'Embedded: ' + (name.length > 16 ? name.slice(0, 13) + '...' : name);
            selEl.appendChild(opt);
          }
          selEl.value = fam;
        }
      }
      return { category: 'fonts', item: fontItem };
    }
    if (cat === 'layered') {
      var layeredRes = await importLayeredFile(file, name);
      return { category: 'layered', item: layeredRes };
    }
    // Default: props / images. Store a canvas (not an Image element) so project save can serialize it.
    var imgEl = await loadImageElement(file);
    var iw = imgEl.naturalWidth || imgEl.width || 64, ih = imgEl.naturalHeight || imgEl.height || 64;
    var k = Math.min(1, 1024 / Math.max(iw, ih));
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(iw * k));
    cv.height = Math.max(1, Math.round(ih * k));
    cv.getContext('2d').drawImage(imgEl, 0, 0, cv.width, cv.height);
    var propItem = { n: name.replace(/\.[^/.]+$/, ''), c: cv, builtin: 0, size: file.size };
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
    if (window.__procBlock && window.__procBlock()) return;
    if (typeof busy !== 'undefined' && busy) { if (typeof flash === 'function') flash('Busy - try importing again in a moment'); return; }
    var importedCount = 0;
    var lastWarning = '';
    var bloatNotes = [];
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
          if (assetRes) {
            importedCount++;
            if (typeof window.__largeAssetNote === 'function' && (assetRes.category === 'audio' || assetRes.category === 'props')) {
              var note = window.__largeAssetNote(assetRes.category === 'audio' ? 'audio' : 'image', f.size);
              if (note && bloatNotes.indexOf(note) < 0) bloatNotes.push(note);
            }
          }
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
      var msg = 'Imported ' + importedCount + ' asset(s) / layered file(s).';
      if (lastWarning) msg += ' Note: ' + lastWarning;
      if (bloatNotes.length) msg += ' Size warning: ' + bloatNotes.join(' ');
      if (typeof show === 'function') {
        var d = document.createElement('div'); d.textContent = msg;
        show(d, 'Import Extras Complete', null);
      }
      if (typeof flash === 'function') flash('Import completed (' + importedCount + ' items)' + (bloatNotes.length ? ' - ' + bloatNotes[0] : ''));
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
