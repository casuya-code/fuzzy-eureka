"""Playwright smoke: user guides, smart guides, measurement + stage/text align (post-57 C9 / queue 18).

Covers:
- Scene user guides ({axis:'v'|'h', pos, locked}) with add/move/delete/clear/lock/hide API.
- Guides draw as editor-only overlays in render(), never in layer art; hidden hides them.
- Dragging from the ruler creates a guide; dragging a guide line moves it; Alt+click and
  Delete remove it (locked guides resist edits); keyboard handles selected-guide delete.
- Project pack/unpack + schema preserve guides, hidden and locked flags.
- Smart guides while moving a layer snap bounds/centers to canvas, other layers and guides,
  expose alignment lines + spacing measurements, respect Snap objects, and clear on release.
- Align/distribute extended to text objects and stage selections, undoable, with UI scope.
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
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.checked = !!v; };
  ['snapOn','snapCenter','snapPoint','snapObj','gridOn','rulersOn'].forEach(id => set(id, false));
  // 2 raster layers with clean frame state
  LM.length = 0; LM.push({n:'A',v:true,o:1,type:'raster',blend:'source-over'}, {n:'B',v:true,o:1,type:'raster',blend:'source-over'});
  frames.length = 0;
  const blank = () => { const c = mk(); return c; };
  frames.push({h:1, c:[blank(), blank()], rig:{}, v:{}, txt:[]});
  SC[si].LM = LM; SC[si].frames = frames;
  SC[si].guides = []; SC[si].guidesHidden = false; SC[si].guidesLocked = false;
  SC[si].layerTimeline = {};
  cur.f = 0; cur.l = 0;
  hist.length = 0; redo.length = 0;
  window.__layerSel.clear();
  set('userGuidesOn', true); set('guidesLock', false);
  document.getElementById('userGuidesOn').dispatchEvent(new Event('change', {bubbles:true}));
  document.getElementById('cv').scrollIntoView({block:'center'});
  if (typeof setTool === 'function') setTool('move');
  render();
  return { W, H };
}"""


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
        ctx = browser.new_context(viewport={'width': 1400, 'height': 900})
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.goto(HTML, wait_until='load')
        page.wait_for_function("() => !!window.__flipbookBooted && !!window.AvaShapes", timeout=15000)

        wh = page.evaluate(SETUP)
        boot = page.evaluate("""() => ({
          controls: ['userGuidesOn','guidesLock','guidesClear','ergoAlignScope'].every(id => !!document.getElementById(id)),
          api: !!(window.__ergo && window.__ergo.guides && typeof window.__ergo.guides.add === 'function'
                 && typeof window.__ergo.guides.snapPoint === 'function'
                 && typeof window.__ergo.alignText === 'function'
                 && typeof window.__ergo.alignStage === 'function'
                 && typeof window.__alignTextObjects === 'function'
                 && typeof window.__distributeStageSelection === 'function'
                 && typeof window.__smartGuideSnap === 'function'),
          scopeOpts: Array.from(document.getElementById('ergoAlignScope').options).map(o => o.value)
        })""")
        ok('guide + align/distribute controls and APIs exist',
           boot['controls'] and boot['api'] and boot['scopeOpts'] == ['layers', 'text', 'stage'], boot)

        # ---- add / clamp / overlay draw ----
        added = page.evaluate("""() => {
          const before = SC[si].guides.length;
          const i0 = window.__addGuide('v', 300);
          const i1 = window.__addGuide('h', 150);
          const i2 = window.__addGuide('v', 99999);
          const i3 = window.__addGuide('h', -50);
          return { before, i0, i1, i2, i3, list: window.__guideList(), W, H };
        }""")
        ok('addGuide stores horizontal/vertical guides and clamps to canvas bounds',
           added['i0'] == 0 and added['i1'] == 1 and added['i2'] == 2 and added['i3'] == 3
           and added['list'][0] == {'axis': 'v', 'pos': 300}
           and added['list'][1] == {'axis': 'h', 'pos': 150}
           and added['list'][2]['pos'] == added['W']
           and added['list'][3]['pos'] == 0,
           added)

        overlay = page.evaluate("""() => {
          SC[si].guides = [{axis:'v',pos:300},{axis:'h',pos:150}];
          const calls = { lines: [], texts: [] };
          let path = [];
          const spy = {
            save(){}, restore(){}, beginPath(){ path = []; },
            moveTo(x,y){ path.push([x,y]); }, lineTo(x,y){ path.push([x,y]); },
            stroke(){ calls.lines.push(path.slice()); },
            setLineDash(){}, fillText(t,x,y){ calls.texts.push([String(t),x,y]); },
            set strokeStyle(v){}, set fillStyle(v){}, set lineWidth(v){}, set font(v){}
          };
          window.__drawUserGuides(spy);
          const vert = calls.lines.some(l => l.length == 2 && Math.abs(l[0][0] - 300.5) < .01 && l[0][1] == 0 && l[1][1] == H);
          const hor = calls.lines.some(l => l.length == 2 && Math.abs(l[0][1] - 150.5) < .01 && l[0][0] == 0 && l[1][0] == W);
          // hidden state draws nothing
          window.__setGuidesHidden(true);
          const hiddenCalls = { lines: 0 };
          const spy2 = Object.assign({}, spy, { stroke(){ hiddenCalls.lines++; } });
          window.__drawUserGuides(spy2);
          window.__setGuidesHidden(false);
          return { vert, hor, labels: calls.texts.map(t => t[0]), hiddenLines: hiddenCalls.lines };
        }""")
        ok('overlay draws vertical/horizontal guide lines with x/y labels; hidden suppresses them',
           overlay['vert'] and overlay['hor'] and any(t.startswith('x 300') for t in overlay['labels'])
           and any(t.startswith('y 150') for t in overlay['labels']) and overlay['hiddenLines'] == 0, overlay)

        # actual render includes guide overlay pixels, hidden removes them
        pix = page.evaluate("""() => {
          SC[si].guides = [{axis:'v',pos:300}]; SC[si].guidesHidden = false;
          if (typeof window.__syncGuideUI === 'function') window.__syncGuideUI();
          render();
          const onA = Array.from(cx.getImageData(300, 300, 1, 1).data);
          const onB = Array.from(cx.getImageData(520, 300, 1, 1).data);
          window.__setGuidesHidden(true);
          render();
          const offA = Array.from(cx.getImageData(300, 300, 1, 1).data);
          window.__setGuidesHidden(false);
          return { onA, onB, offA };
        }""")
        ok('render() paints user guide overlay on top of canvas but not into layer art; hidden removes it',
           pix['onA'][2] > 200 and pix['onA'][0] < 80 and pix['onB'] != pix['onA']
           and abs(pix['offA'][0] - pix['onB'][0]) < 6 and abs(pix['offA'][2] - pix['onB'][2]) < 6,
           pix)

        # ---- snap point helper ----
        snap = page.evaluate("""() => {
          SC[si].guides = [{axis:'v',pos:300},{axis:'h',pos:150}];
          const s1 = window.__snapPointToGuides(305, 153, 8);
          const s2 = window.__snapPointToGuides(330, 200, 8);
          return { s1, s2 };
        }""")
        ok('snapPointToGuides snaps within threshold to nearest vertical/horizontal guides',
           snap['s1']['x'] == 300 and snap['s1']['y'] == 150 and snap['s1']['snappedX'] and snap['s1']['snappedY']
           and snap['s2']['x'] == 330 and snap['s2']['y'] == 200 and not snap['s2']['snappedX'], snap)

        rect = page.evaluate("""() => { document.getElementById('cv').scrollIntoView({block:'center'}); const r = cv.getBoundingClientRect(); return {l:r.left,t:r.top,w:r.width,h:r.height,W:W,H:H}; }""")
        page.wait_for_timeout(60)
        rect = page.evaluate("""() => { const r = cv.getBoundingClientRect(); return {l:r.left,t:r.top,w:r.width,h:r.height,W:W,H:H}; }""")

        def client(x, y):
            return (rect['l'] + x * rect['w'] / rect['W'], rect['t'] + y * rect['h'] / rect['H'])

        # ---- drag from ruler creates guide ----
        page.evaluate("""() => {
          SC[si].guides = []; SC[si].guidesHidden = false; SC[si].guidesLocked = false;
          document.getElementById('rulersOn').checked = true;
          document.getElementById('snapOn').checked = false;
          if (typeof render === 'function') render();
        }""")
        x0, y0 = client(200, 8)
        x1, y1 = client(340, 8)
        page.mouse.move(x0, y0)
        page.mouse.down()
        page.mouse.move(x1, y1, steps=5)
        page.mouse.up()
        page.wait_for_timeout(80)
        created = page.evaluate("() => window.__guideList()")
        ok('dragging out of the top ruler creates a vertical user guide at pointer x',
           len(created) == 1 and created[0]['axis'] == 'v' and abs(created[0]['pos'] - 340) <= 2, created)

        # ---- drag existing guide line moves it ----
        x0, y0 = client(340, 260)
        x1, y1 = client(420, 260)
        page.mouse.move(x0, y0)
        page.mouse.down()
        page.mouse.move(x1, y1, steps=5)
        page.mouse.up()
        page.wait_for_timeout(80)
        moved = page.evaluate("() => window.__guideList()")
        ok('dragging a guide line moves it to the new position',
           len(moved) == 1 and abs(moved[0]['pos'] - 420) <= 2, moved)

        # ---- lock prevents drag ----
        page.evaluate("() => { window.__setGuidesLocked(true); }")
        x0, y0 = client(420, 260)
        x1, y1 = client(500, 260)
        page.mouse.move(x0, y0)
        page.mouse.down()
        page.mouse.move(x1, y1, steps=4)
        page.mouse.up()
        page.wait_for_timeout(60)
        lockedPos = page.evaluate("() => window.__guideList()[0].pos")
        ok('locked guides cannot be dragged', abs(lockedPos - 420) <= 2, lockedPos)
        page.evaluate("() => { window.__setGuidesLocked(false); }")

        # ---- click select + keyboard Delete ----
        gx, gy = 420, 260
        cx0, cy0 = client(gx, gy)
        page.mouse.move(cx0, cy0)
        page.mouse.down()
        page.mouse.up()
        page.wait_for_timeout(50)
        page.keyboard.press('Delete')
        page.wait_for_timeout(60)
        afterKey = page.evaluate("() => window.__guideList()")
        ok('selecting a guide then pressing Delete removes it', len(afterKey) == 0, afterKey)

        # ---- Alt+click deletes ----
        page.evaluate("() => { SC[si].guides = [{axis:'v',pos:260},{axis:'h',pos:180}]; render(); }")
        cx0, cy0 = client(260, 320)
        page.keyboard.down('Alt')
        page.mouse.move(cx0, cy0)
        page.mouse.down()
        page.mouse.up()
        page.keyboard.up('Alt')
        page.wait_for_timeout(60)
        afterAlt = page.evaluate("() => window.__guideList()")
        ok('Alt+click on a guide deletes it and leaves the other guide',
           len(afterAlt) == 1 and afterAlt[0]['axis'] == 'h' and afterAlt[0]['pos'] == 180, afterAlt)

        # ---- clear button ----
        page.evaluate("() => { window.__addGuide('v', 100); window.__addGuide('h', 100); }")
        page.click('#guidesClear')
        page.wait_for_timeout(60)
        cleared = page.evaluate("() => ({ list: window.__guideList(), len: SC[si].guides.length })")
        ok('Clear guides button removes all guides in the scene', cleared['len'] == 0, cleared)

        # ---- smart guides while moving a layer ----
        moveSetup = page.evaluate("""() => {
          const mkShape = (x0,y0,x1,y1) => ({
            p: [[x0,y0,.6,0,0,0,0,'corner'],[x1,y0,.6,0,0,0,0,'corner'],
                [x1,y1,.6,0,0,0,0,'corner'],[x0,y1,.6,0,0,0,0,'corner']],
            closed: true, c: '#16202b', w: 0, cap: 'round', join: 'round'
          });
          const fr = frames[0];
          fr.v = { 0: [mkShape(100,100,180,160)], 1: [mkShape(320,200,400,260)] };
          fr.txt = [];
          fr.c.forEach(q => { q.getContext('2d').clearRect(0,0,W,H); delete q._t; });
          SC[si].guides = [];
          cur.f = 0; cur.l = 0;
          document.getElementById('snapObj').checked = true;
          document.getElementById('snapOn').checked = false;
          document.getElementById('snapPoint').checked = false;
          if (typeof setTool === 'function') setTool('move');
          render();
          return { b0: window.__ergo.bounds(0, {includeText:true}), b1: window.__ergo.bounds(1, {includeText:true}) };
        }""")
        ok('smart-guide fixture exposes vector bounds for both layers',
           moveSetup['b0'] and moveSetup['b1'] and moveSetup['b0']['minX'] == 97 and moveSetup['b1']['minX'] == 317, moveSetup)

        # drag layer 0 by raw dx=132: right edge would be 315, snaps +2 to layer1 left 317
        x0, y0 = client(115, 110)
        x1, y1 = client(115 + 132, 110)
        page.mouse.move(x0, y0)
        page.mouse.down()
        page.mouse.move(x1, y1, steps=4)
        page.wait_for_timeout(120)
        during = page.evaluate("""() => {
          const st = window.__smartGuideState;
          const q = frames[0].c[0];
          return { st: st ? { lines: st.lines, measures: st.measures, dx: st.dx, dy: st.dy } : null, t: q._t || null };
        }""")
        page.mouse.up()
        page.wait_for_timeout(100)
        afterUp = page.evaluate("""() => {
          const q = frames[0].c[0];
          return { state: window.__smartGuideState, t: q._t || null };
        }""")
        ok('moving a layer snaps its edge to another layer with smart-guide line, measurement and dx correction',
           during['st'] is not None and abs(during['st']['dx'] - 134) < 0.01
           and any(l['axis'] == 'v' and abs(l['pos'] - 317) < 0.01 and l['kind'] == 'layer' for l in during['st']['lines'])
           and len(during['st']['measures']) >= 1
           and during['t'] is not None and abs(during['t'][4] - 134) < 0.01,
           during)
        ok('smart guide state clears on pointerup and committed move keeps snapped translation',
           afterUp['state'] is None and afterUp['t'] is not None and abs(afterUp['t'][4] - 134) < 0.01, afterUp)

        # same drag with Snap objects off: no smart snap, raw dx=132
        page.evaluate("""() => {
          delete frames[0].c[0]._t;
          document.getElementById('snapObj').checked = false;
          window.__smartGuideState = null;
          render();
        }""")
        x0, y0 = client(115, 110)
        x1, y1 = client(115 + 132, 110)
        page.mouse.move(x0, y0)
        page.mouse.down()
        page.mouse.move(x1, y1, steps=4)
        page.wait_for_timeout(100)
        unsnapped = page.evaluate("() => ({ st: window.__smartGuideState, t: frames[0].c[0]._t || null })")
        page.mouse.up()
        ok('smart guides are gated by Snap objects toggle (no correction when off)',
           unsnapped['st'] is None and unsnapped['t'] is not None and abs(unsnapped['t'][4] - 132) < 0.01, unsnapped)

        # user guides become smart targets too
        guideTarget = page.evaluate("""() => {
          SC[si].guides = [{axis:'v',pos:500},{axis:'h',pos:220}];
          const ts = window.__smartGuideTargets([0]);
          return ts.filter(t => t.kind === 'guide').map(t => [t.axis, t.pos]);
        }""")
        ok('user guides are added as smart-guide snap targets',
           ['v', 500] in guideTarget and ['h', 220] in guideTarget, guideTarget)

        # ---- text/stage align + distribute ----
        alignRes = page.evaluate("""() => {
          const fr = frames[0];
          fr.v = {};
          fr.txt = [
            {id:'t1', x:60, y:100, text:'A', size:40, layer:0},
            {id:'t2', x:220, y:180, text:'B', size:40, layer:0},
            {id:'t3', x:480, y:260, text:'C', size:40, layer:0}
          ];
          cur.f = 0; cur.l = 0; hist.length = 0; redo.length = 0;
          render();
          const r1 = window.__alignTextObjects('left', 'canvas');
          const left = fr.txt.map(t => t.x);
          undo();
          const undone = fr.txt.map(t => t.x);
          redoF();
          const redone = fr.txt.map(t => t.x);

          fr.txt.forEach((t,i) => { t.x = [50, 200, 420][i]; });
          const r2 = window.__distributeTextObjects('h');
          const dist = fr.txt.map(t => t.x);
          undo();
          const distUndo = fr.txt.map(t => t.x);
          return { r1, left, undone, redone, r2, dist, distUndo };
        }""")
        ok('align text objects to canvas left moves all text and is undoable/redoable',
           alignRes['r1'] and alignRes['left'] == [0, 0, 0]
           and alignRes['undone'] == [60, 220, 480] and alignRes['redone'] == [0, 0, 0], alignRes)
        ok('distribute text objects horizontally evens centers and is undoable',
           alignRes['r2'] and alignRes['dist'] == [50, 235, 420] and alignRes['distUndo'] == [50, 200, 420], alignRes)

        # UI scope select drives align buttons
        uiAlign = page.evaluate("""() => {
          const fr = frames[0];
          fr.txt = [
            {id:'u1', x:80, y:100, text:'A', size:40, layer:0},
            {id:'u2', x:300, y:140, text:'B', size:40, layer:0}
          ];
          const sel = document.getElementById('ergoAlignScope');
          sel.value = 'text';
          render();
          document.getElementById('ergoAlignL').click();
          return { xs: fr.txt.map(t => t.x), label: hist.length ? hist[hist.length-1].label : '' };
        }""")
        ok('UI Align Left with Text objects scope aligns text objects and labels the undo step',
           uiAlign['xs'] == [0, 0] and 'text object' in uiAlign['label'], uiAlign)

        stageRes = page.evaluate("""() => {
          const fr = frames[0];
          const mkShape = (x0,y0,x1,y1) => ({
            p: [[x0,y0,.6,0,0,0,0,'corner'],[x1,y0,.6,0,0,0,0,'corner'],
                [x1,y1,.6,0,0,0,0,'corner'],[x0,y1,.6,0,0,0,0,'corner']],
            closed: true, c: '#16202b', w: 0, cap: 'round', join: 'round'
          });
          fr.v = { 0: [mkShape(120,120,180,180)] };
          fr.txt = [{id:'s1', x:300, y:200, text:'Hi', size:40, layer:0}];
          hist.length = 0; redo.length = 0;
          render();
          const r = window.__alignStageSelection('left', 'canvas');
          const shapeMinX = window.AvaShapes.shapeBounds(fr.v[0][0]).x;
          const textX = fr.txt[0].x;
          undo();
          const shapeMinAfterUndo = window.AvaShapes.shapeBounds(fr.v[0][0]).x;
          const textXAfterUndo = fr.txt[0].x;
          return { r, shapeMinX, textX, shapeMinAfterUndo, textXAfterUndo };
        }""")
        ok('stage align moves both vector shapes and text objects to canvas left, undoable together',
           stageRes['r'] and abs(stageRes['shapeMinX'] - 0) < 0.01 and abs(stageRes['textX'] - 0) < 0.01
           and abs(stageRes['shapeMinAfterUndo'] - 120) < 0.01 and abs(stageRes['textXAfterUndo'] - 300) < 0.01,
           stageRes)

        # ---- pack/unpack round-trip of guides + flags ----
        round = page.evaluate("""async () => {
          SC[si].guides = [{axis:'v',pos:123.45},{axis:'h',pos:77,locked:true}];
          SC[si].guidesHidden = true; SC[si].guidesLocked = true;
          const p = pack();
          const packed = { guides: p.scenes[si].guides, hidden: p.scenes[si].guidesHidden, locked: p.scenes[si].guidesLocked };
          p.scenes[si].guides = [{axis:'v',pos:321},{axis:'h',pos:45}];
          p.scenes[si].guidesHidden = false; p.scenes[si].guidesLocked = false;
          await unpack(p);
          const s = SC[si];
          return { packed, after: { guides: s.guides, hidden: s.guidesHidden, locked: s.guidesLocked },
                   uiHidden: document.getElementById('userGuidesOn').checked,
                   uiLock: document.getElementById('guidesLock').checked };
        }""")
        ok('project pack carries guides/hidden/locked and unpack restores them into the scene + UI',
           round['packed']['guides'] == [{'axis': 'v', 'pos': 123.45}, {'axis': 'h', 'pos': 77, 'locked': True}]
           and round['packed']['hidden'] is True and round['packed']['locked'] is True
           and round['after']['guides'] == [{'axis': 'v', 'pos': 321}, {'axis': 'h', 'pos': 45}]
           and round['after']['hidden'] is False and round['after']['locked'] is False, round)

        ok('no page errors', len(errors) == 0, errors)
        browser.close()

    passed = sum(1 for _, c, _ in checks if c)
    print(f'\n{passed}/{len(checks)} checks passed')
    if errors:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
