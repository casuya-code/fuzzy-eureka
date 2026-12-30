"""Playwright smoke: stroke width tool + width graph + vector brush library (post-57 C7 / queue 16).

Covers:
- Dedicated Width tool button/shortcut and on-canvas per-node width handles/overlay.
- Dragging a node width handle edits its multiplier live and is undoable.
- Interactive width graph (click/drag) sets per-node widths, updates the info line,
  and the pressure/taper stroke preview redraws when controls change.
- Built-in brush library selection/applying, custom brush save/delete through UI,
  localStorage persistence, pack()/unpack() project round-trip and built-in name guard.
"""
import os
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
checks = []


def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if not cond else ''))
    if not cond:
        errors.append(name + ((' :: ' + str(detail)) if detail else ''))


SETUP = """() => {
  window.__frameSel = new Set([0]); cur.f = 0; cur.l = 1;
  if (typeof sync === 'function') sync();
  const fr = frames[cur.f]; if (!fr.v) fr.v = {};
  const shape = {
    p: [[80,160,.6,0,0,0,0,'smooth'],[160,80,.6,0,0,0,0,'smooth'],[240,90,.6,0,0,0,0,'smooth'],
        [320,140,.6,0,0,0,0,'smooth'],[400,90,.6,0,0,0,0,'smooth'],[480,160,.6,0,0,0,0,'smooth']],
    c: '#16202b', w: 10, cap: 'round', join: 'round', taperStart: 1, taperEnd: 1,
    widths: [1,1,1,1,1,1]
  };
  fr.v[cur.l] = [shape];
  if (window.__PATH) { window.__PATH.sel = 0; window.__PATH.node = 1; window.__PATH.sels = []; window.__PATH.pivot = null; window.__PATH.drag = null; }
  try { localStorage.removeItem('fb.vectorBrushes'); } catch (_) {}
  if (window.__setVectorBrushCustom) window.__setVectorBrushCustom([]);
  if (typeof setTool === 'function') setTool('width');
  if (typeof render === 'function') render();
  return {
    tool: (typeof tool !== 'undefined' ? tool : '?'),
    toolBtn: !!document.querySelector('.tb[data-t="width"]'),
    graph: !!document.getElementById('vsWidthGraph'),
    preview: !!document.getElementById('vsWidthPreview'),
    brushSel: !!document.getElementById('vsBrushSel'),
    brushOpts: document.getElementById('vsBrushSel') ? document.getElementById('vsBrushSel').options.length : 0,
    widthNodes: window.__PATH.node,
    histLen: (typeof hist !== 'undefined' ? hist.length : -1)
  };
}"""


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
        ctx = browser.new_context(viewport={'width': 1400, 'height': 900})
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.goto(HTML, wait_until='load')
        page.wait_for_function("() => !!window.__flipbookBooted && !!window.AvaShapes", timeout=15000)

        setup = page.evaluate(SETUP)
        ok('Width tool button, graph, preview and brush selector are present; setTool(width) works',
           setup['tool'] == 'width' and setup['toolBtn'] and setup['graph'] and setup['preview']
           and setup['brushSel'] and setup['brushOpts'] >= 7, setup)

        # On-canvas overlay for Width tool draws per-node width rings/handles for all 6 nodes and a w/eff label.
        overlay = page.evaluate("""() => {
          const calls = { arcs: 0, rects: 0, texts: [] };
          const spy = {
            save(){}, restore(){}, beginPath(){}, closePath(){}, stroke(){}, fill(){},
            arc(){ calls.arcs++; }, rect(){ calls.rects++; }, fillRect(){}, strokeRect(){},
            setLineDash(){}, bezierCurveTo(){}, moveTo(){}, lineTo(){},
            fillText(t){ calls.texts.push(String(t)); }
          };
          window.__pathOverlay(spy, 0);
          return calls;
        }""")
        ok('Width tool overlay draws per-node width rings/handles and effective-width label',
           overlay['arcs'] >= 12 and any(t.startswith('w') and 'eff' in t for t in overlay['texts']), overlay)

        # Drag the node-1 width handle on canvas: node [160,80], w=10, widths[1]=1 => ringR=8.5, handle x=168.5.
        drag = page.evaluate("""() => {
          const c = document.getElementById('vsWidthGraph');
          const before = hist.length;
          window.__pathDown({ x: 168.5, y: 80 });
          const kind = window.__PATH.drag && window.__PATH.drag.kind;
          const di = window.__PATH.drag && window.__PATH.drag.i;
          window.__pathMove({ x: 177, y: 80 }); // wm = (177-160)/8.5 = 2.0
          const live = (frames[cur.f].v[cur.l][0].widths || []).slice();
          window.__pathUp();
          const after = hist.length;
          const shape = frames[cur.f].v[cur.l][0];
          const graphPix = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          let graphNonBg = 0;
          for (let i=0;i<graphPix.length;i+=4){ if (graphPix[i+3] > 0 && (graphPix[i] !== 16 || graphPix[i+1] !== 22 || graphPix[i+2] !== 29)) graphNonBg++; }
          const pv = document.getElementById('vsWidthPreview');
          const pdata = pv.getContext('2d').getImageData(0,0,pv.width,pv.height).data;
          let previewNonBg = 0;
          for (let i=0;i<pdata.length;i+=4){ if (pdata[i+3] > 0 && (pdata[i] !== 16 || pdata[i+1] !== 22 || pdata[i+2] !== 29)) previewNonBg++; }
          return { kind, di, live, after, before, widths: shape.widths.slice(), wAt: window.AvaShapes.widthAtNode(shape, 1),
                   histKind: hist.length ? hist[hist.length-1] : null, graphNonBg, previewNonBg,
                   mul: document.getElementById('vsWidthMul').value, nodeVal: document.getElementById('vsWidthNode').value };
        }""")
        ok('dragging an on-canvas width handle edits that node width live (one history entry)',
           drag['kind'] == 'width' and drag['di'] == 1 and abs(drag['live'][1] - 2.0) < 0.011
           and drag['after'] - drag['before'] == 1 and abs(drag['widths'][1] - 2.0) < 0.011
           and abs(drag['wAt'] - 2.0) < 0.011 and drag['mul'] == '2' and drag['nodeVal'] == '1', drag)
        ok('width graph and pressure/taper preview canvases render content', drag['graphNonBg'] > 100 and drag['previewNonBg'] > 100,
           {'graphNonBg': drag['graphNonBg'], 'previewNonBg': drag['previewNonBg']})
        undo_ok = page.evaluate("""() => {
          if (typeof undo === 'function') undo();
          const shape = frames[cur.f].v[cur.l][0];
          return { w: window.AvaShapes.widthAtNode(shape, 1), widths: shape.widths.slice() };
        }""")
        ok('undo restores the handle-dragged node width', abs(undo_ok['w'] - 1.0) < 0.011, undo_ok)

        # Interactive width graph: pointerdown/move/up to node index 3 at value 0.75.
        graph = page.evaluate("""() => {
          const c = document.getElementById('vsWidthGraph');
          const r = c.getBoundingClientRect();
          const L = { left: 26, top: 10, plotW: Math.max(1, c.width - 36), plotH: Math.max(1, c.height - 28) };
          const idx = 3, val = 0.75, n = 6;
          const x = r.left + (L.left + (idx / (n - 1)) * L.plotW) * (r.width / c.width);
          const y = r.top + (L.top + L.plotH * (1 - val / 3)) * (r.height / c.height);
          const before = hist.length;
          const ev = (type) => new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId: 1, clientX: x, clientY: y });
          c.dispatchEvent(ev('pointerdown'));
          c.dispatchEvent(ev('pointermove'));
          c.dispatchEvent(ev('pointerup'));
          const shape = frames[cur.f].v[cur.l][0];
          const info = document.getElementById('vsWidthGraphInfo').textContent;
          return { w: window.AvaShapes.widthAtNode(shape, 3), widths: shape.widths.slice(), histDelta: hist.length - before,
                   nodeVal: document.getElementById('vsWidthNode').value, info };
        }""")
        ok('click/drag on the width graph sets the node width and updates graph info',
           abs(graph['w'] - 0.75) < 0.026 and abs(graph['widths'][3] - 0.75) < 0.026
           and graph['histDelta'] == 1 and graph['nodeVal'] == '3'
           and 'Nodes: 6' in graph['info'] and 'effective' in graph['info'] and 'taper' in graph['info'], graph)

        # Pressure/taper preview redraws when cap/join/taper/profile controls change.
        preview = page.evaluate("""() => {
          const pv = document.getElementById('vsWidthPreview');
          const grab = () => pv.toDataURL();
          const before = grab();
          const set = (id, v) => { const el = document.getElementById(id); el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
          set('vsCap', 'butt'); set('vsJoin', 'bevel'); set('vsTaperStart', 0.25); set('vsTaperEnd', 2); set('vsWidthProfile', 'pressure');
          if (window.__drawVecStrokePreview) window.__drawVecStrokePreview();
          const after = grab();
          // Graph info reflects the shape's own open-path taper envelope.
          const shape = frames[cur.f].v[cur.l][0]; shape.taperStart = 0.25; shape.taperEnd = 1;
          if (window.__syncVecWidthUI) window.__syncVecWidthUI();
          const info = document.getElementById('vsWidthGraphInfo').textContent;
          const eff0 = window.AvaShapes.effectiveWidthAt(shape, 0);
          return { changed: before !== after, info, eff0, taperStart: shape.taperStart };
        }""")
        ok('pressure/taper preview redraws on cap/join/taper/profile changes and reflects open-path taper',
           preview['changed'] and 'taper 0.25 -> 1.00' in preview['info'] and abs(preview['eff0'] - 0.25) < 0.03, preview)

        # Brush library UI: built-ins populate, selecting built-in writes controls, applying mutates selected shape.
        builtins = page.evaluate("""() => {
          const sel = document.getElementById('vsBrushSel');
          const opts = Array.from(sel.options).map(o => o.textContent);
          sel.value = 'Ink Pen';
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          const ctl = { cap: document.getElementById('vsCap').value, join: document.getElementById('vsJoin').value,
                        ts: document.getElementById('vsTaperStart').value, te: document.getElementById('vsTaperEnd').value,
                        prof: document.getElementById('vsWidthProfile').value, name: document.getElementById('vsBrushName').value };
          const before = hist.length;
          document.getElementById('vsBrushApply').click();
          const shape = frames[cur.f].v[cur.l][0];
          return { opts, ctl, histDelta: hist.length - before, cap: shape.cap, join: shape.join,
                   ts: shape.taperStart, te: shape.taperEnd, widths: shape.widths.slice(),
                   defs: window.__vecBrushDefaults, engineList: window.__getVectorBrushes() };
        }""")
        ok('built-in brushes populate the library and Apply brush applies cap/join/taper/profile to the selected shape',
           any('Ink Round' in o for o in builtins['opts']) and any('Soft Brush' in o for o in builtins['opts'])
           and builtins['ctl'] == {'cap': 'round', 'join': 'round', 'ts': '0.35', 'te': '0.35', 'prof': 'bothThin', 'name': 'Ink Pen'}
           and builtins['histDelta'] == 1 and builtins['cap'] == 'round' and builtins['join'] == 'round'
           and abs(builtins['ts'] - 0.35) < 1e-6 and abs(builtins['te'] - 0.35) < 1e-6
           and builtins['widths'] == [0.25, 0.69, 0.96, 0.96, 0.69, 0.25]
           and builtins['defs'] and builtins['defs']['widthProfile'] == 'bothThin'
           and any(b['name'] == 'Ink Pen' for b in builtins['engineList']), builtins)

        # Save custom brush: name + settings + localStorage + select option; built-in name guard.
        saved = page.evaluate("""() => {
          const set = (id, v) => { const el = document.getElementById(id); el.value = String(v); if (el.dispatchEvent) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } };
          set('vsBrushName', 'Neon Liner'); set('vsCap', 'butt'); set('vsJoin', 'bevel'); set('vsTaperStart', 0.4); set('vsTaperEnd', 0.8); set('vsWidthProfile', 'startThin');
          document.getElementById('vsBrushSave').click();
          const afterSave = { custom: window.__getVectorBrushCustom(), ls: localStorage.getItem('fb.vectorBrushes'),
                              selVal: document.getElementById('vsBrushSel').value,
                              opts: Array.from(document.getElementById('vsBrushSel').options).map(o => o.textContent) };
          // Reserved built-in name is rejected and does not overwrite/duplicate.
          set('vsBrushName', 'Ink Round');
          document.getElementById('vsBrushSave').click();
          const afterReserved = window.__getVectorBrushCustom();
          // Saving the same custom name again overwrites rather than duplicates.
          set('vsBrushName', 'Neon Liner'); set('vsTaperStart', 0.5); set('vsTaperEnd', 0.9); set('vsCap', 'square'); set('vsJoin', 'round'); set('vsWidthProfile', 'endThin');
          document.getElementById('vsBrushSave').click();
          const afterUpdate = window.__getVectorBrushCustom();
          return { afterSave, afterReserved, afterUpdate };
        }""")
        ok('Save brush stores a named custom brush in localStorage and the library',
           len(saved['afterSave']['custom']) == 1 and saved['afterSave']['custom'][0]['name'] == 'Neon Liner'
           and abs(saved['afterSave']['custom'][0]['taperStart'] - 0.4) < 1e-6
           and saved['afterSave']['custom'][0]['cap'] == 'butt' and saved['afterSave']['custom'][0]['join'] == 'bevel'
           and saved['afterSave']['custom'][0]['widthProfile'] == 'startThin'
           and 'Neon Liner' in (saved['afterSave']['ls'] or '') and saved['afterSave']['selVal'] == 'Neon Liner'
           and any('Neon Liner (saved)' in o for o in saved['afterSave']['opts']), saved['afterSave'])
        ok('built-in brush names are reserved and re-saving a custom name overwrites it',
           len(saved['afterReserved']) == 1 and saved['afterReserved'][0]['name'] == 'Neon Liner'
           and len(saved['afterUpdate']) == 1 and saved['afterUpdate'][0]['name'] == 'Neon Liner'
           and abs(saved['afterUpdate'][0]['taperStart'] - 0.5) < 1e-6 and saved['afterUpdate'][0]['cap'] == 'square'
           and saved['afterUpdate'][0]['widthProfile'] == 'endThin', {'reserved': saved['afterReserved'], 'updated': saved['afterUpdate']})

        # Project round-trip: pack() includes vectorBrushes; unpack restores custom brush after local clear.
        roundtrip = page.evaluate("""async () => {
          const packed = pack();
          const packedList = JSON.parse(JSON.stringify(packed.vectorBrushes || []));
          window.__setVectorBrushCustom([]);
          const cleared = window.__getVectorBrushCustom().length;
          await unpack(JSON.parse(JSON.stringify(packed)));
          const after = window.__getVectorBrushCustom();
          return { packedList, cleared, after,
                   selOpts: Array.from(document.getElementById('vsBrushSel').options).map(o => o.textContent),
                   ls: localStorage.getItem('fb.vectorBrushes') };
        }""")
        ok('pack()/unpack() round-trips saved vector brushes through the project schema and localStorage',
           len(roundtrip['packedList']) == 1 and roundtrip['packedList'][0]['name'] == 'Neon Liner'
           and roundtrip['cleared'] == 0 and len(roundtrip['after']) == 1
           and roundtrip['after'][0]['name'] == 'Neon Liner' and roundtrip['after'][0]['widthProfile'] == 'endThin'
           and any('Neon Liner (saved)' in o for o in roundtrip['selOpts'])
           and 'Neon Liner' in (roundtrip['ls'] or ''), roundtrip)

        # Delete custom brush + built-in delete guard.
        deleted = page.evaluate("""() => {
          const sel = document.getElementById('vsBrushSel');
          sel.value = 'Neon Liner'; sel.dispatchEvent(new Event('change', { bubbles: true }));
          document.getElementById('vsBrushDelete').click();
          const customAfter = window.__getVectorBrushCustom();
          const lsAfter = localStorage.getItem('fb.vectorBrushes');
          const optsAfter = Array.from(sel.options).map(o => o.textContent);
          sel.value = 'Ink Round'; sel.dispatchEvent(new Event('change', { bubbles: true }));
          document.getElementById('vsBrushDelete').click();
          return { customAfter, lsAfter, optsAfter, customAfterBuiltin: window.__getVectorBrushCustom(),
                   builtinStill: window.__getVectorBrushes().some(b => b.name === 'Ink Round' && b.builtin),
                   ctlAfterBuiltin: document.getElementById('vsWidthProfile').value };
        }""")
        ok('Delete brush removes saved custom brushes (localStorage + library) and refuses built-ins',
           len(deleted['customAfter']) == 0 and deleted['lsAfter'] == '[]'
           and not any('Neon Liner' in o for o in deleted['optsAfter'])
           and len(deleted['customAfterBuiltin']) == 0 and deleted['builtinStill']
           and deleted['ctlAfterBuiltin'] == 'uniform', deleted)

        ok('no page errors', not errors, errors[:3])
        browser.close()

    failed = [c for c in checks if not c[1]]
    print(f'WIDTH/BRUSH CHECKS: {len(checks) - len(failed)}/{len(checks)} passed')
    if failed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
