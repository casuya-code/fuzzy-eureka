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
    if (!isArr(out.actions)) out.actions = [];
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
      if (!isArr(f.actions)) f.actions = [];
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
    if (!isFinite(+s.fps) || +s.fps <= 0) s.fps = 12;
    if (!isObj(s.up)) s.up = {};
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

    // Normalize dimensions / index before scene work.
    // Missing dimensions get defaults; explicit invalid values are left for validation to report.
    if (r.w === undefined) r.w = 960;
    else if (isFinite(+r.w) && +r.w >= 1 && +r.w <= MAX_DIM) r.w = Math.round(+r.w);
    if (r.h === undefined) r.h = 540;
    else if (isFinite(+r.h) && +r.h >= 1 && +r.h <= MAX_DIM) r.h = Math.round(+r.h);
    if (!isArr(r.poses)) r.poses = [];
    if (!isArr(r.props)) r.props = [];
    if (!isArr(r.flashes)) r.flashes = [];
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
    if (isArr(project.scenes)) {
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
    finalize: finalize,
    collectLibrary: collectLibrary
  };
  root.AvaProjectSchema = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
