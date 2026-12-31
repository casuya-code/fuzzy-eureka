/* Project interchange schema v3: versioning, migration chain and validation.
   Pure module (browser global + Node export). No DOM access. */
(function (root) {
  'use strict';
  const VERSION = 3;
  const FORMAT = 'flipbook';
  const MAX_DIM = 16384;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function isArr(v) { return Array.isArray(v); }
  function str(v) { return typeof v === 'string' ? v : (v == null ? '' : String(v)); }
  function safeActions(raw) {
    const list = isArr(raw) ? raw : [];
    const RP = root.AvaRuntimePlayer;
    if (RP && typeof RP.sanitizeActions === 'function') return RP.sanitizeActions(list);
    const out = [];
    list.forEach(function (a) {
      if (!isObj(a)) return;
      if (a.code != null || a.script != null || a.eval != null) return;
      const t = String(a.type != null ? a.type : (a.action != null ? a.action : '')).toLowerCase();
      if (!t || /(eval|script|javascript|function|code)/.test(t)) return;
      try { out.push(JSON.parse(JSON.stringify(a))); } catch (_) { }
    });
    return out;
  }

  function safeComponents(raw) {
    const RP = root.AvaRuntimePlayer;
    if (RP && typeof RP.sanitizeComponents === 'function') return RP.sanitizeComponents(Array.isArray(raw) ? raw : []);
    return Array.isArray(raw) ? raw.filter(isObj) : [];
  }
  function safePreloader(raw) {
    const RP = root.AvaRuntimePlayer;
    if (RP && typeof RP.normalizePreloader === 'function') return RP.normalizePreloader(raw);
    return isObj(raw) ? raw : {};
  }
  function safeInputs(raw) {
    const RP = root.AvaRuntimePlayer;
    if (RP && typeof RP.sanitizeInputTriggers === 'function') return RP.sanitizeInputTriggers(Array.isArray(raw) ? raw : []);
    return Array.isArray(raw) ? raw.filter(function (t) {
      if (!isObj(t) || (t.kind !== 'pointer' && t.kind !== 'key')) return false;
      return isObj(t.action) && t.action.code == null && t.action.script == null;
    }) : [];
  }

  /* post-57 C9: user ruler guides ({axis:'v'|'h', pos, locked?}) are scene metadata only. */
  function safeGuides(raw) {
    if (!isArr(raw)) return [];
    var out = [];
    for (var i = 0; i < raw.length && out.length < 200; i++) {
      var g = raw[i];
      if (!isObj(g)) continue;
      var a = String(g.axis != null ? g.axis : (g.dir != null ? g.dir : '')).toLowerCase().charAt(0);
      if (a !== 'v' && a !== 'h') continue;
      var pos = +g.pos;
      if (!isFinite(pos)) continue;
      pos = Math.max(0, Math.min(100000, Math.round(pos * 100) / 100));
      var item = { axis: a, pos: pos };
      if (g.locked) item.locked = true;
      out.push(item);
    }
    return out;
  }

  function classify(raw) {
    if (!isObj(raw)) return 'unknown';
    if (raw.joints && isObj(raw.joints) && isArr(raw.render_order)) return 'rigSpec';
    if ((isArr(raw.local_walk_cycle_keyframes_24f) && raw.local_walk_cycle_keyframes_24f.length) ||
        (isArr(raw.timeline_keyframes) && raw.timeline_keyframes.length)) return 'rigSpecAnim';
    if (typeof root._viralIsSpec === 'function') { try { if (root._viralIsSpec(raw)) return 'sceneScript'; } catch (_) {} }
    if (isArr(raw.scenes) && raw.scenes.length) return 'project';
    if (isArr(raw.frames) && raw.frames.length) return 'flatProject';
    if ((isObj(raw.poseLibrary)) || (isObj(raw.presets))) return 'poseLibrary';
    return 'unknown';
  }

  function normalizeSymbol(s, i, warnings, seenIds) {
    const out = isObj(s) ? s : {};
    if (!isObj(s)) warnings.push('Symbol ' + (i + 1) + ' was damaged and has been skipped.');
    if (!out.id) {
      out.id = 'sym_migrated_' + (i + 1);
      warnings.push('Symbol "' + (out.n || out.name || ('#' + (i + 1))) + '" had no id; assigned ' + out.id + '.');
    }
    if (seenIds && seenIds[out.id]) {
      const base = out.id;
      let n = 2;
      while (seenIds[base + '_' + n]) n++;
      out.id = base + '_' + n;
      warnings.push('Duplicate symbol id "' + base + '" was renamed to "' + out.id + '".');
    }
    if (seenIds) seenIds[out.id] = true;
    if (!out.n && out.name) out.n = out.name;
    if (!out.name && out.n) out.name = out.n;
    if (!out.n) out.n = 'Symbol ' + (i + 1);
    if (out.name == null) out.name = out.n;
    if (!out.type) out.type = out.nested ? 'movieclip' : 'graphic';
    if (out.nested && out.type === 'graphic') out.type = 'movieclip';
    if (!['graphic', 'movieclip', 'button'].includes(String(out.type))) out.type = 'graphic';
    if (out.ver == null) out.ver = 1;
    if (!isArr(out.buttonStates)) out.buttonStates = ['up', 'over', 'down', 'hit'];
    out.actions = safeActions(out.actions);
    if (typeof out.folder !== 'string') out.folder = out.folder == null ? '' : String(out.folder);
    return out;
  }

  function collectSceneSymbols(s) {
    const up = isObj(s.up) ? s.up : null;
    if (up && isArr(up.symbols)) return up.symbols;
    if (up && isArr(up.syms)) return up.syms;
    if (isArr(s.symbols)) return s.symbols;
    if (isArr(s.syms)) return s.syms;
    return [];
  }

  /* Merge symbol definitions from every scene, deduped by id, for project-level library. */
  function collectLibrary(scenes) {
    const out = [];
    const seen = Object.create(null);
    (isArr(scenes) ? scenes : []).forEach(function (s) {
      if (!isObj(s)) return;
      collectSceneSymbols(s).forEach(function (sym) {
        if (!isObj(sym)) return;
        const id = str(sym.id) || str(sym.name) || str(sym.n);
        if (!id || seen[id]) return;
        seen[id] = true;
        out.push(sym);
      });
    });
    return out;
  }

  function normalizeScene(s, idx, projectWarnings) {
    const warnings = projectWarnings;
    if (!isObj(s)) return s;
    if (!s.n) s.n = 'Scene ' + (idx + 1);
    if (!isArr(s.LM)) {
      if (isArr(s.layers)) s.LM = s.layers;
      else {
        s.LM = [
          { n: 'Color', v: 1, o: 1, blend: 'source-over', blur: 0, chroma: 0 },
          { n: 'Lines', v: 1, o: 1, blend: 'source-over', blur: 0, chroma: 0 }
        ];
        warnings.push('Scene "' + s.n + '" had no layer list; added default Color and Lines layers.');
      }
    }
    s.LM.forEach(function (m, i) {
      if (!isObj(m)) return;
      if (m.v == null) m.v = true;
      if (m.o == null || !isFinite(+m.o)) m.o = 1;
      if (!m.type) m.type = m.rig ? 'rig' : 'raster';
      if (!m.blend) m.blend = 'source-over';
      if (m.open == null) m.open = true;
      if (m.bindPose !== undefined && m.bindPose !== null && (!isObj(m.bindPose))) delete m.bindPose;
      if (m.boneLayer) m.boneLayer = true; else delete m.boneLayer;
      if (m.rigTemplate !== undefined) { m.rigTemplate = String(m.rigTemplate == null ? '' : m.rigTemplate).slice(0, 64); if (!m.rigTemplate) delete m.rigTemplate; }
      if (m.velblurMask !== undefined) {
        if (isObj(m.velblurMask)) {
          const vm = {}; ['lArm', 'rArm', 'lLeg', 'rLeg', 'torso'].forEach(function (k) { if (m.velblurMask[k] !== undefined) vm[k] = !!m.velblurMask[k]; });
          m.velblurMask = vm;
        } else delete m.velblurMask;
      }
    });
    if (!isArr(s.frames)) {
      s.frames = [{ h: 1, c: [] }];
      warnings.push('Scene "' + s.n + '" had no frames; added one blank frame.');
    } else if (!s.frames.length) {
      s.frames.push({ h: 1, c: [] });
      warnings.push('Scene "' + s.n + '" had no frames; added one blank frame.');
    }
    s.frames.forEach(function (f, fi) {
      if (!isObj(f)) {
        s.frames[fi] = { h: 1, c: [] };
        warnings.push('Scene "' + s.n + '" frame ' + (fi + 1) + ' was damaged; replaced with a blank frame.');
        f = s.frames[fi];
      }
      if (!(isFinite(+f.h) && +f.h >= 1)) f.h = 1;
      if (!isArr(f.c)) f.c = [];
      if (f.c.length && f.c.length !== s.LM.length) {
        warnings.push('Scene "' + s.n + '" frame ' + (fi + 1) + ' has ' + f.c.length + ' layer image(s) but the scene has ' + s.LM.length + ' layer(s); missing layers were padded.');
      }
      if (!isObj(f.rig)) f.rig = isObj(f.rig) ? f.rig : {};
      if (!isObj(f.v)) f.v = isObj(f.v) ? f.v : {};
      f.actions = safeActions(f.actions);
    });
    if (!isArr(s.cam)) s.cam = [];
    if (!isArr(s.cameraTimeline)) s.cameraTimeline = s.cam.slice();
    if (!isObj(s.layerTimeline)) s.layerTimeline = isObj(s.layerTimeline) ? s.layerTimeline : {};
    if (!isArr(s.caps)) s.caps = [];
    if (!isArr(s.flashes)) s.flashes = [];
    if (!isArr(s.waveMarkers)) s.waveMarkers = [];
    s.waveMarkers = s.waveMarkers.filter(function (m) { return isObj(m); }).map(function (m) {
      var c = String(m.color || '');
      return {
        f: Math.max(0, Math.round(+m.f || 0)),
        label: String(m.label != null ? m.label : (m.n != null ? m.n : 'Marker')).slice(0, 60) || 'Marker',
        color: /^#[0-9a-fA-F]{6}$/.test(c) ? c : '#c792ea'
      };
    });
    if (!isObj(s.tk)) s.tk = {};
    if (!isArr(s.fx)) s.fx = [];
    if (!isArr(s.mouth)) s.mouth = [];
    while (s.mouth.length < 8) s.mouth.push('');
    if (s.mouth.length > 8) s.mouth.length = 8;
    if (!isFinite(+s.fps) || +s.fps <= 0) s.fps = 12;
    if (!isObj(s.up)) s.up = {};
    s.components = safeComponents(s.components);
    s.inputs = safeInputs(s.inputs);
    s.guides = safeGuides(s.guides);
    s.guidesHidden = !!s.guidesHidden;
    s.guidesLocked = !!s.guidesLocked;
    if (s.audioCues !== undefined) {
      if (!isObj(s.audioCues)) { delete s.audioCues; }
      else if (root.AvaAudioMix && typeof root.AvaAudioMix.normCueBank === 'function') s.audioCues = root.AvaAudioMix.normCueBank(s.audioCues);
      else {
        var cleanCues = {};
        ['d', 'm', 'f'].forEach(function (k) { if (isArr(s.audioCues[k])) cleanCues[k] = s.audioCues[k].filter(isObj); });
        s.audioCues = cleanCues;
      }
    }
    if (s.audFollow !== undefined) s.audFollow = !!s.audFollow;
    if (s.audExclude !== undefined) {
      if (isObj(s.audExclude)) s.audExclude = { d: !!s.audExclude.d, m: !!s.audExclude.m, f: !!s.audExclude.f };
      else delete s.audExclude;
    }
    return s;
  }

  function normalizeSceneSymbols(s, seenIds, warnings) {
    if (!isObj(s)) return;
    const up = isObj(s.up) ? s.up : (s.up = {});
    const rawList = collectSceneSymbols(s);
    const list = [];
    rawList.forEach(function (raw, i) {
      if (!isObj(raw)) {
        warnings.push('A symbol in a scene was damaged and has been skipped.');
        return;
      }
      list.push(normalizeSymbol(raw, i, warnings, seenIds));
    });
    up.symbols = list;
    up.syms = list;
    if (s.symbols !== undefined) delete s.symbols;
    if (s.syms !== undefined) delete s.syms;
  }

  function seedLibraryIntoScenes(project, warnings) {
    const lib = isArr(project.library) ? project.library : [];
    if (!lib.length) return;
    project.scenes.forEach(function (s) {
      if (!isObj(s)) return;
      const existing = collectSceneSymbols(s);
      if (!existing.length) {
        s.up = isObj(s.up) ? s.up : {};
        s.up.symbols = lib.slice();
        return;
      }
      const ids = Object.create(null);
      existing.forEach(function (sym) { if (isObj(sym) && sym.id) ids[sym.id] = true; });
      lib.forEach(function (sym) {
        if (isObj(sym) && sym.id && !ids[sym.id]) {
          existing.push(sym);
          ids[sym.id] = true;
        }
      });
    });
  }

  function migrate(raw) {
    const result = { ok: false, project: raw, fromVersion: 0, toVersion: VERSION, notes: [], warnings: [], errors: [] };
    if (!isObj(raw)) {
      result.errors.push('This file is not a Flipbook project (expected a JSON object).');
      return result;
    }
    let r = raw;
    const notes = result.notes, warnings = result.warnings, errors = result.errors;

    const explicitV = (typeof r.v === 'number' && isFinite(r.v)) ? r.v : null;
    let from = explicitV;
    if (isArr(r.frames) && !isArr(r.scenes)) {
      // Legacy flat project: frames/layers lived at the top level.
      from = explicitV != null ? Math.min(explicitV, 1) : 0;
      const flat = r;
      const scene = Object.assign({}, flat);
      delete scene.scenes;
      delete scene.frames;
      delete scene.props;
      delete scene.poses;
      if (!scene.n) scene.n = 'Scene 1';
      scene.frames = flat.frames;
      const wrapped = Object.assign({}, flat);
      delete wrapped.frames;
      delete wrapped.LM;
      delete wrapped.layers;
      wrapped.scenes = [scene];
      r = wrapped;
      notes.push('Migrated legacy flat project (frames at top level) into a single scene.');
    } else if (!isArr(r.scenes)) {
      errors.push('This project has no scenes to open. It may not be a Flipbook project file.');
      return result;
    }
    if (from == null) {
      if (isArr(r.scenes) && r.tlv === 1) { from = 2; notes.push('Detected timeline-v1 project without a version tag; treated as v2.'); }
      else if (isArr(r.scenes)) { from = 1; notes.push('Project had no version tag; treated as v1.'); }
      else from = 0;
    }
    if (from > VERSION) {
      errors.push('This project was made with a newer app version (format v' + from + '). This app supports up to v' + VERSION + '.');
      result.fromVersion = from;
      return result;
    }
    result.fromVersion = from;

    if (from < 2) notes.push('Migrated project v' + from + ' to v' + VERSION + '.');
    else if (from === 2) notes.push('Migrated project v2' + (r.tlv === 1 ? ' (tlv1)' : '') + ' to v' + VERSION + '.');

    // Project-level symbols/library from old formats -> seed scenes that lack symbols.
    if (isArr(r.symbols) || isArr(r.syms)) {
      if (!isArr(r.library)) r.library = (isArr(r.symbols) ? r.symbols : r.syms).slice();
      notes.push('Moved project-level symbol definitions into the v3 library.');
      if (r.symbols !== undefined) delete r.symbols;
      if (r.syms !== undefined) delete r.syms;
    }
    if (isArr(r.library) && r.library.length) seedLibraryIntoScenes(r, warnings);
    // Embedded text fonts (queue 28 pass 2): project-persisted data-URL font records.
    if (r.embeddedFonts !== undefined) {
      if (root.AvaTextAnim && typeof root.AvaTextAnim.sanitizeFonts === 'function') r.embeddedFonts = root.AvaTextAnim.sanitizeFonts(r.embeddedFonts);
      else if (!isArr(r.embeddedFonts)) r.embeddedFonts = [];
      else r.embeddedFonts = r.embeddedFonts.filter(function (f) {
        return isObj(f) && /^[A-Za-z0-9_.-]{1,80}$/.test(String(f.family || '')) && /^data:font\/(ttf|otf|woff|woff2);base64,[A-Za-z0-9+/=]+$/i.test(String(f.dataUrl || ''));
      }).slice(0, 8);
    }
    // Audio asset library (queue 37 pass 2): reusable imported/recorded clips.
    if (!isArr(r.audioAssets)) r.audioAssets = [];
    else r.audioAssets = r.audioAssets.filter(isObj).map(function (a, i) {
      return {
        id: String(a.id || ('aud_' + (i + 1))),
        n: String(a.n || ('Audio ' + (i + 1))).slice(0, 120),
        d: typeof a.d === 'string' ? a.d : '',
        mime: typeof a.mime === 'string' ? a.mime : '',
        dur: isFinite(+a.dur) ? Math.max(0, +a.dur) : 0,
        size: isFinite(+a.size) ? Math.max(0, +a.size) : 0,
        kind: String(a.kind || 'import')
      };
    }).filter(function (a) { return /^data:audio\//.test(a.d); });

    // Normalize dimensions / index before scene work.
    // Missing dimensions get defaults; explicit invalid values are left for validation to report.
    if (r.w === undefined) r.w = 960;
    else if (isFinite(+r.w) && +r.w >= 1 && +r.w <= MAX_DIM) r.w = Math.round(+r.w);
    if (r.h === undefined) r.h = 540;
    else if (isFinite(+r.h) && +r.h >= 1 && +r.h <= MAX_DIM) r.h = Math.round(+r.h);
    if (!isArr(r.poses)) r.poses = [];
    if (!isArr(r.props)) r.props = [];
    if (!isArr(r.flashes)) r.flashes = [];
    r.preloader = safePreloader(r.preloader);
    // Saved style presets (queue 38 pass 1): named tool style snapshots.
    if (!isArr(r.styles)) r.styles = [];
    else r.styles = r.styles.filter(isObj).map(function (st, i) {
      var settings = {};
      if (isObj(st.settings)) {
        Object.keys(st.settings).slice(0, 40).forEach(function (k) {
          var v = st.settings[k];
          if (typeof v === 'string') settings[k] = v.slice(0, 80);
          else if (typeof v === 'boolean') settings[k] = v;
          else if (typeof v === 'number' && isFinite(v)) settings[k] = v;
        });
      }
      return { name: String(st.name || ('Style ' + (i + 1))).trim().slice(0, 40), settings: settings };
    }).filter(function (st) { return !!st.name; }).slice(0, 60);
    // Saved vector brush library (post-57 C7): named cap/join/taper/profile presets.
    if (!isArr(r.vectorBrushes)) r.vectorBrushes = [];
    else {
      const seenBrushes = Object.create(null);
      const clampTaper = function (v) {
        if (v == null || v === '') return 1;
        const n = +v;
        return isFinite(n) ? Math.max(0.05, Math.min(2, Math.round(n * 100) / 100)) : 1;
      };
      r.vectorBrushes = r.vectorBrushes.filter(isObj).map(function (b) {
        const name = String(b.name == null ? '' : b.name).trim().slice(0, 40);
        const cap = (b.cap === 'butt' || b.cap === 'square') ? b.cap : 'round';
        const join = (b.join === 'miter' || b.join === 'bevel') ? b.join : 'round';
        const widthProfile = (b.widthProfile === 'startThin' || b.widthProfile === 'endThin' || b.widthProfile === 'bothThin' || b.widthProfile === 'pressure') ? b.widthProfile : 'uniform';
        return { name: name, cap: cap, join: join, taperStart: clampTaper(b.taperStart), taperEnd: clampTaper(b.taperEnd), widthProfile: widthProfile };
      }).filter(function (b) {
        const k = b.name.toLowerCase();
        if (!k || seenBrushes[k]) return false;
        seenBrushes[k] = true;
        return true;
      }).slice(0, 80);
    }
    // Custom rig template library (post-57 C15): normalized joint/bone templates.
    if (!isArr(r.rigTemplates)) r.rigTemplates = [];
    else {
      var rtSeen = Object.create(null);
      var rtKey = /^[A-Za-z_][A-Za-z0-9_]{0,39}$/;
      r.rigTemplates = r.rigTemplates.filter(isObj).map(function (t) {
        var name = String(t.name == null ? '' : t.name).trim().slice(0, 40);
        if (!name) return null;
        var jIn = isObj(t.joints) ? t.joints : null;
        if (!jIn) return null;
        var joints = {}, jc = 0, jks = Object.keys(jIn);
        for (var ji = 0; ji < jks.length && jc < 80; ji++) {
          var jk = jks[ji], jp = jIn[jk];
          if (!rtKey.test(jk) || !isObj(jp) || !isFinite(+jp.x) || !isFinite(+jp.y)) continue;
          joints[jk] = { x: Math.round(Math.max(-10, Math.min(10, +jp.x)) * 10000) / 10000, y: Math.round(Math.max(-10, Math.min(10, +jp.y)) * 10000) / 10000 };
          jc++;
        }
        if (!joints.hip || !joints.head) return null;
        var bIn = isObj(t.bones) ? t.bones : {}, bones = {}, bc = 0, bks = Object.keys(bIn);
        for (var bi = 0; bi < bks.length && bc < 80; bi++) {
          var bn = bks[bi], b = bIn[bn];
          if (!rtKey.test(bn) || !joints[bn] || !isObj(b)) continue;
          var par = String(b.parent == null ? '' : b.parent);
          if (!rtKey.test(par) || !joints[par] || par === bn) continue;
          var ob = { parent: par };
          if (b.len != null && b.len !== '' && isFinite(+b.len) && +b.len > 0) ob.len = Math.round(Math.max(0.02, Math.min(40, +b.len)) * 10000) / 10000;
          if (b.minRot != null && isFinite(+b.minRot)) ob.minRot = Math.round(Math.max(-360, Math.min(360, +b.minRot)) * 100) / 100;
          if (b.maxRot != null && isFinite(+b.maxRot)) ob.maxRot = Math.round(Math.max(-360, Math.min(360, +b.maxRot)) * 100) / 100;
          if (b.radius != null && b.radius !== '' && isFinite(+b.radius)) ob.radius = Math.round(Math.max(0.01, Math.min(4, +b.radius)) * 10000) / 10000;
          bones[bn] = ob; bc++;
        }
        var baseType = (t.baseType === 'humanoid' || t.baseType === 'quadruped' || t.baseType === 'bones') ? t.baseType : 'bones';
        var id = String(t.id == null ? '' : t.id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || ('custom-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36));
        var nk = name.toLowerCase();
        if (rtSeen[nk] || rtSeen['id:' + id]) return null;
        rtSeen[nk] = 1; rtSeen['id:' + id] = 1;
        return { version: 1, id: id, name: name, baseType: baseType, builtin: false, joints: joints, bones: bones };
      }).filter(Boolean).slice(0, 60);
    }
    if (r.assets !== undefined && !isObj(r.assets)) {
      errors.push('Project assets section is damaged (expected an object).');
    }
    if (r.library !== undefined && !isArr(r.library)) {
      errors.push('Project symbol library is damaged (expected a list).');
    }

    r.scenes.forEach(function (s, i) {
      if (!isObj(s)) {
        errors.push('Scene ' + (i + 1) + ' is not a valid scene object.');
        return;
      }
      normalizeScene(s, i, warnings);
      // Symbol ids are library-wide and may legitimately appear in several scenes.
      normalizeSceneSymbols(s, Object.create(null), warnings);
    });
    if (isArr(r.library)) {
      r.library.forEach(function (sym, i) { normalizeSymbol(sym, i, warnings, null); });
    }

    if (r.si === undefined || !isFinite(+r.si)) r.si = 0;
    r.si = Math.max(0, Math.min(r.scenes.length - 1, Math.round(+r.si) || 0));

    r.v = VERSION;
    r.format = FORMAT;
    r.tlv = 1;
    result.project = r;
    result.ok = errors.length === 0;
    return result;
  }

  function validateProject(p) {
    const errors = [], warnings = [];
    if (!isObj(p)) { errors.push('This file is not a Flipbook project.'); return { ok: false, errors: errors, warnings: warnings }; }
    const w = +p.w, h = +p.h;
    if (!(isFinite(w) && w >= 1 && w <= MAX_DIM) || Math.round(w) !== w ||
        !(isFinite(h) && h >= 1 && h <= MAX_DIM) || Math.round(h) !== h) {
      errors.push('Canvas size is invalid (' + str(p.w) + ' x ' + str(p.h) + '). Width and height must be whole numbers between 1 and ' + MAX_DIM + '.');
    }
    if (!isArr(p.scenes) || !p.scenes.length) {
      errors.push('This project has no scenes to open.');
    } else {
      p.scenes.forEach(function (s, i) {
        const label = 'Scene ' + (i + 1) + (isObj(s) && s.n ? ' ("' + s.n + '")' : '');
        if (!isObj(s)) { errors.push(label + ' is not a valid scene.'); return; }
        if (!isArr(s.LM) || !s.LM.length) errors.push(label + ' has no layers.');
        else s.LM.forEach(function (m, li) {
          if (!isObj(m)) errors.push(label + ' layer ' + (li + 1) + ' is damaged.');
        });
        if (!isArr(s.frames)) { errors.push(label + ' has no frames list.'); return; }
        if (!s.frames.length) warnings.push(label + ' has no frames; it will open with one blank frame.');
        s.frames.forEach(function (f, fi) {
          if (!isObj(f)) { errors.push(label + ' frame ' + (fi + 1) + ' is not a valid frame.'); return; }
          if (!isArr(f.c)) errors.push(label + ' frame ' + (fi + 1) + ' has an invalid layer image list.');
          else if (isArr(s.LM) && f.c.length && f.c.length !== s.LM.length) {
            warnings.push(label + ' frame ' + (fi + 1) + ' has ' + f.c.length + ' layer images for ' + s.LM.length + ' layers.');
          }
        });
        if (!(isFinite(+s.fps) && +s.fps > 0)) warnings.push(label + ' has an invalid FPS; defaulted to 12.');
        if (isObj(s.up) && s.up.symbols !== undefined && !isArr(s.up.symbols)) errors.push(label + ' has a damaged symbol list.');
      });
    }
    if (p.si !== undefined && (!isFinite(+p.si) || +p.si < 0 || +p.si >= (isArr(p.scenes) ? p.scenes.length : 1))) {
      warnings.push('Active scene index was out of range and has been corrected.');
    }
    if (p.props !== undefined && !isArr(p.props)) errors.push('Project props section is damaged (expected a list).');
    if (p.poses !== undefined && !isArr(p.poses)) errors.push('Project poses section is damaged (expected a list).');
    if (p.library !== undefined && !isArr(p.library)) errors.push('Project symbol library is damaged (expected a list).');
    if (p.audioAssets !== undefined && !isArr(p.audioAssets)) errors.push('Project audio asset library is damaged (expected a list).');
    if (p.styles !== undefined && !isArr(p.styles)) errors.push('Project saved styles section is damaged (expected a list).');
    if (p.vectorBrushes !== undefined && !isArr(p.vectorBrushes)) errors.push('Project vector brush library section is damaged (expected a list).');
    if (p.rigTemplates !== undefined && !isArr(p.rigTemplates)) errors.push('Project rig template library section is damaged (expected a list).');
    if (p.fxPresets !== undefined && !isArr(p.fxPresets)) errors.push('Project FX presets section is damaged (expected a list).');
    if (p.assets !== undefined && !isObj(p.assets)) errors.push('Project assets section is damaged (expected an object).');
    return { ok: errors.length === 0, errors: errors, warnings: warnings };
  }

  /* Migrate + validate. Mutates the given object and returns the result.
     `project` is only usable when `ok` is true. */
  function prepare(raw) {
    const mig = migrate(raw);
    if (!mig.ok) return { ok: false, project: mig.project, fromVersion: mig.fromVersion, toVersion: VERSION, notes: mig.notes, warnings: mig.warnings, errors: mig.errors.slice() };
    if (mig.project.scenes) mig.project.si = Math.max(0, Math.min(mig.project.scenes.length - 1, Math.round(+mig.project.si) || 0));
    const val = validateProject(mig.project);
    const warnings = mig.warnings.concat(val.warnings);
    return { ok: val.ok, project: mig.project, fromVersion: mig.fromVersion, toVersion: VERSION, notes: mig.notes, warnings: warnings, errors: val.errors };
  }

  function finalize(project) {
    if (!isObj(project)) return project;
    project.v = VERSION;
    project.format = FORMAT;
    project.tlv = 1;
    if (!isArr(project.audioAssets)) project.audioAssets = [];
    if (!isArr(project.styles)) project.styles = [];
    if (!isArr(project.vectorBrushes)) project.vectorBrushes = [];
    if (!isArr(project.rigTemplates)) project.rigTemplates = [];
    if (!isArr(project.embeddedFonts)) project.embeddedFonts = [];
    else if (root.AvaTextAnim && typeof root.AvaTextAnim.sanitizeFonts === 'function') project.embeddedFonts = root.AvaTextAnim.sanitizeFonts(project.embeddedFonts);
    project.preloader = safePreloader(project.preloader);
    if (isArr(project.scenes)) {
      project.scenes.forEach(function (s) {
        if (!isObj(s)) return;
        s.components = safeComponents(s.components);
        s.inputs = safeInputs(s.inputs);
        s.guides = safeGuides(s.guides);
        s.guidesHidden = !!s.guidesHidden;
        s.guidesLocked = !!s.guidesLocked;
      });
      const lib = collectLibrary(project.scenes);
      const existing = isArr(project.library) ? project.library : [];
      const ids = Object.create(null);
      const merged = existing.slice();
      existing.forEach(function (sym) { if (isObj(sym) && sym.id) ids[sym.id] = true; });
      lib.forEach(function (sym) { if (isObj(sym) && sym.id && !ids[sym.id]) { ids[sym.id] = true; merged.push(sym); } });
      project.library = merged;
      if (project.si === undefined || !isFinite(+project.si)) project.si = 0;
      project.si = Math.max(0, Math.min(project.scenes.length - 1, Math.round(+project.si) || 0));
    }
    return project;
  }

  const api = {
    VERSION: VERSION,
    FORMAT: FORMAT,
    classify: classify,
    migrate: migrate,
    validate: validateProject,
    prepare: prepare,
    safeGuides: safeGuides,
    finalize: finalize,
    collectLibrary: collectLibrary
  };
  root.AvaProjectSchema = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
