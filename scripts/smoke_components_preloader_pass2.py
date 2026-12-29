"""Queue 45 pass 2 smoke: components (button/slider/draggable), preloader and runtime JS API."""
import os
import sys
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
checks = []


def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))


def main():
    p = sync_playwright().start()
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1360, 'height': 900})
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)

    ok('components/preloader module loaded', page.evaluate("""() => {
      const C = window.__componentsUI;
      return !!C && C.version === 1 && typeof C.addComponent === 'function'
        && typeof C.updateComponent === 'function' && typeof C.removeComponent === 'function'
        && typeof C.validateComponents === 'function' && typeof C.sanitizeComponents === 'function'
        && typeof C.setPreloader === 'function' && typeof C.previewPreloader === 'function'
        && typeof C.previewClick === 'function' && typeof C.getRuntimeAPI === 'function'
        && !!window.AvaRuntimePlayer;
    }"""))
    src = open(os.path.join(ROOT, 'js', 'app', '41-components-preloader.js'), encoding='utf-8').read()
    ok('components source contains no eval/Function execution',
       ('eval(' not in src) and ('new Function(' not in src) and ('Function(' not in src))
    ok('runtime API doc is populated', page.evaluate("""() => {
      const R = window.AvaRuntimePlayer;
      const names = R.RUNTIME_API_DOC.map(d => d.name);
      return names.length >= 20 && names.indexOf('play') >= 0 && names.indexOf('getVar') >= 0
        && names.indexOf('setSlider') >= 0 && names.indexOf('getPreloader') >= 0 && names.indexOf('on') >= 0;
    }"""))

    page.evaluate("() => window.__starterTemplates.walk()")
    page.wait_for_timeout(150)
    page.evaluate("() => { try{ localStorage.removeItem('fb.shortcuts'); }catch(_){} }")
    page.click('.phase-tabs button[data-phase="phase-motion"]')
    page.wait_for_timeout(120)
    ok('Components & Preloader card is visible in Motion phase with controls',
       page.is_visible('#phase-motion details.card[data-card="components"]')
       and page.is_visible('#cmpType') and page.is_visible('#cmpSave') and page.is_visible('#cmpStage')
       and page.is_visible('#preStyle') and page.is_visible('#prePreview')
       and page.locator('#cmpApiDocs code').count() >= 20)
    ok('component action type list uses the runtime action whitelist',
       page.evaluate("""() => {
         const opts = Array.from(document.querySelectorAll('#cmpActionType option')).map(o => o.value).filter(Boolean);
         const types = window.AvaRuntimePlayer.ACTION_TYPES;
         return opts.length === types.length && opts.indexOf('gotoandplay') >= 0
           && opts.indexOf('setvariable') >= 0 && opts.indexOf('eval') < 0 && opts.indexOf('javascript') < 0;
       }"""))

    # --- Add a button via the UI ---
    page.select_option('#cmpType', 'button')
    page.fill('#cmpId', 'btn_go')
    page.fill('#cmpLabel', 'Click me')
    page.fill('#cmpX', '20')
    page.fill('#cmpY', '10')
    page.select_option('#cmpActionType', 'setvariable')
    page.wait_for_timeout(40)
    ok('variable action inputs appear for component action',
       page.is_visible('#cmpActionVarWrap') and not page.is_visible('#cmpActionTargetWrap'))
    page.fill('#cmpActionVarName', 'clicked')
    page.fill('#cmpActionVarValue', 'true')
    page.click('#cmpSave')
    page.wait_for_timeout(80)
    comps = page.evaluate("() => window.__componentsUI.getComponents()")
    ok('button saved to current scene with action',
       len(comps) == 1 and comps[0]['id'] == 'btn_go' and comps[0]['type'] == 'button'
       and comps[0]['label'] == 'Click me' and comps[0]['x'] == 20 and comps[0]['y'] == 10
       and comps[0]['action'] == {'type': 'setvariable', 'name': 'clicked', 'value': True}, comps)
    ok('component list row and status update',
       page.locator('#cmpList .cmpRow').count() == 1 and 'btn_go' in page.inner_text('#cmpList')
       and 'Added' in page.inner_text('#cmpStatus'), page.inner_text('#cmpStatus'))

    # --- Add a slider via the UI ---
    page.select_option('#cmpType', 'slider')
    page.wait_for_timeout(40)
    ok('slider-only inputs appear for slider type', page.is_visible('#cmpSliderWrap'))
    page.fill('#cmpId', 'sld_vol')
    page.fill('#cmpLabel', 'Volume')
    page.fill('#cmpX', '20')
    page.fill('#cmpY', '60')
    page.fill('#cmpMin', '0')
    page.fill('#cmpMax', '10')
    page.fill('#cmpStep', '1')
    page.fill('#cmpValue', '5')
    page.fill('#cmpVariable', 'vol')
    page.select_option('#cmpActionType', 'setvariable')
    page.wait_for_timeout(30)
    page.fill('#cmpActionVarName', 'adjusted')
    page.fill('#cmpActionVarValue', 'true')
    page.click('#cmpSave')
    page.wait_for_timeout(80)
    comps = page.evaluate("() => window.__componentsUI.getComponents()")
    sld = comps[-1] if comps else {}
    ok('slider saved with range/step/value/variable/action',
       len(comps) == 2 and sld.get('id') == 'sld_vol' and sld.get('min') == 0 and sld.get('max') == 10
       and sld.get('step') == 1 and sld.get('value') == 5 and sld.get('variable') == 'vol'
       and sld.get('action', {}).get('name') == 'adjusted', sld)

    # --- Add a draggable via the UI ---
    page.select_option('#cmpType', 'draggable')
    page.wait_for_timeout(40)
    ok('slider-only inputs hide for draggable', not page.is_visible('#cmpSliderWrap'))
    page.fill('#cmpId', 'drag_box')
    page.fill('#cmpLabel', 'Drag box')
    page.fill('#cmpX', '10')
    page.fill('#cmpY', '100')
    page.fill('#cmpW', '60')
    page.fill('#cmpH', '40')
    page.select_option('#cmpActionType', 'setvariable')
    page.wait_for_timeout(30)
    page.fill('#cmpActionVarName', 'dropped')
    page.fill('#cmpActionVarValue', 'true')
    page.click('#cmpSave')
    page.wait_for_timeout(80)
    comps = page.evaluate("() => window.__componentsUI.getComponents()")
    drg = comps[-1] if comps else {}
    ok('draggable saved with position/size/action',
       len(comps) == 3 and drg.get('id') == 'drag_box' and drg.get('x') == 10 and drg.get('y') == 100
       and drg.get('w') == 60 and drg.get('h') == 40 and drg.get('action', {}).get('name') == 'dropped', drg)
    ok('stage renders all three live controls',
       page.locator('#cmpStage [data-cmp-live]').count() == 3
       and page.locator('#cmpStage [data-cmp-kind="button"]').count() == 1
       and page.locator('#cmpStage [data-cmp-kind="slider"]').count() == 1
       and page.locator('#cmpStage [data-cmp-kind="draggable"]').count() == 1)

    # --- Live preview interactions from real stage events ---
    page.click('#cmpStage [data-cmp-live="btn_go"]')
    page.wait_for_timeout(100)
    ps = page.evaluate("() => window.__componentsUI.previewState()")
    ok('clicking stage button runs its action in the runtime preview',
       ps['active'] and ps['snapshot'] and ps['snapshot']['variables'].get('clicked') is True
       and any('button btn_go' in e['msg'] for e in ps['log']), ps)
    page.evaluate("""() => {
      const el = document.querySelector('#cmpStage [data-cmp-live="sld_vol"]');
      el.value = '8';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }""")
    page.wait_for_timeout(100)
    ps = page.evaluate("() => window.__componentsUI.previewState()")
    ok('moving stage slider updates value, bound variable and on-change action',
       ps['snapshot']['componentStates']['sld_vol']['value'] == 8
       and ps['snapshot']['variables'].get('vol') == 8
       and ps['snapshot']['variables'].get('adjusted') is True, ps['snapshot'])

    # Update draggable with bounds and verify clamping + release action via API.
    page.evaluate("""() => {
      const C = window.__componentsUI;
      const cur = C.getComponents().find(c => c.id === 'drag_box');
      const r = C.updateComponent('drag_box', Object.assign({}, cur, { bounds: { minX: 0, maxX: 60, minY: 0, maxY: 60 } }));
      return r.ok;
    }""")
    page.wait_for_timeout(80)
    moved = page.evaluate("""() => {
      const C = window.__componentsUI;
      const m = C.previewDrag('drag_box', 200, 200);
      const rel = C.previewRelease('drag_box');
      const ps = C.previewState();
      return { m: m, rel: rel, vars: ps.snapshot.variables, state: ps.snapshot.componentStates.drag_box };
    }""")
    ok('draggable clamps to bounds and runs release action',
       moved['m']['x'] == 60 and moved['m']['y'] == 60
       and moved['rel']['x'] == 60 and moved['rel']['y'] == 60
       and moved['vars'].get('dropped') is True, moved)

    # Actual pointer drag on the stage.
    box = page.locator('#cmpStage [data-cmp-live="drag_box"]').bounding_box()
    if box:
        page.mouse.move(box['x'] + 10, box['y'] + 10)
        page.mouse.down()
        page.mouse.move(box['x'] + 10 - 30, box['y'] + 10 - 25, steps=4)
        page.mouse.up()
        page.wait_for_timeout(100)
    after_drag = page.evaluate("() => window.__componentsUI.previewState()")
    ok('pointer drag on stage moves draggable and releases it',
       after_drag['snapshot'] and after_drag['snapshot']['componentStates']['drag_box']['x'] != 60
       and after_drag['snapshot']['componentStates']['drag_box']['y'] != 60
       and after_drag['active'] and any('drag drag_box' in e['msg'] for e in after_drag['log']), after_drag)

    # --- Validation / safety / undo ---
    rej = page.evaluate("""() => {
      const C = window.__componentsUI;
      const before = C.getComponents().length;
      const r1 = C.addComponent({ type: 'button', id: 'bad_type', action: { type: 'eval', target: 'x' } });
      const r2 = C.addComponent({ type: 'button', id: 'bad_code', code: 'alert(1)' });
      const r3 = C.addComponent({ type: 'slider', id: 'btn_go', min: 0, max: 10, value: 1 });
      const r4 = C.addComponent({ type: 'slider', id: 'bad_var', min: 0, max: 10, value: 1, variable: 'bad name' });
      const raw = window.AvaRuntimePlayer.sanitizeComponents([
        { type: 'button', id: 'ok1', label: 'OK' },
        { type: 'button', id: 'bad1', script: 'x' },
        { type: 'eval', id: 'bad2' }
      ]);
      return { before, after: C.getComponents().length, r1: r1.ok, r2: r2.ok, r3: r3.ok, r4: r4.ok,
        e1: r1.error, r2e: r2.error, r3e: r3.error, raw: raw.map(c => c.id) };
    }""")
    ok('unsafe component fields/actions/types and duplicate ids are rejected',
       rej['before'] == 3 and rej['after'] == 3 and not rej['r1'] and not rej['r2'] and not rej['r3'] and not rej['r4']
       and 'Invalid component action' in rej['e1'] and 'Unsafe component field' in rej['r2e']
       and 'already exists' in rej['r3e'] and rej['raw'] == ['ok1'], rej)

    undo_add = page.evaluate("""() => {
      const C = window.__componentsUI;
      const r = C.addComponent({ type: 'button', id: 'btn_undo', label: 'Undo me', action: { type: 'stop' } });
      return { ok: r.ok, count: C.getComponents().length };
    }""")
    page.click('#undo')
    page.wait_for_timeout(100)
    undo_res = page.evaluate("""() => {
      const C = window.__componentsUI;
      C.refresh();
      return { count: C.getComponents().length, ids: C.getComponents().map(c => c.id) };
    }""")
    ok('component add is undoable through workspace history',
       undo_add['ok'] and undo_add['count'] == 4 and undo_res['count'] == 3
       and 'btn_undo' not in undo_res['ids'], {'add': undo_add, 'undo': undo_res})

    page.evaluate("""() => {
      SC[si].components.push({ id: 'bad_comp', type: 'eval' }, { id: 'bad_field', type: 'button', script: 'x' });
      window.__componentsUI.refresh();
    }""")
    page.wait_for_timeout(80)
    ok('invalid scene components are flagged in the list',
       page.locator('#cmpList .cmpRowInvalid').count() >= 2 and 'Invalid' in page.inner_text('#cmpList'))
    page.click('#cmpValidate')
    page.wait_for_timeout(50)
    vst = page.inner_text('#cmpStatus')
    ok('Validate reports checked/invalid counts and error details',
       '5 checked' in vst and '2 invalid' in vst and 'bad_comp' in vst, vst)
    page.click('#cmpClean')
    page.wait_for_timeout(100)
    cleaned = page.evaluate("() => window.__componentsUI.getComponents()")
    ok('Clean invalid removes only invalid components',
       [c['id'] for c in cleaned] == ['btn_go', 'sld_vol', 'drag_box'], [c.get('id') for c in cleaned])
    page.click('#cmpValidate')
    page.wait_for_timeout(50)
    ok('Validate after clean reports zero invalid', '0 invalid' in page.inner_text('#cmpStatus'), page.inner_text('#cmpStatus'))

    # --- Preloader UI + runtime ---
    page.select_option('#preStyle', 'spinner')
    page.fill('#preLabel', 'Hold on')
    page.evaluate("""() => {
      document.getElementById('preColor').value = '#ff8800';
      document.getElementById('preBg').value = '#101010';
    }""")
    page.fill('#preMinMs', '120')
    page.click('#preApply')
    page.wait_for_timeout(80)
    pre = page.evaluate("() => ({ s: window.__preloaderSetting, c: window.__componentsUI.getPreloader(), ui: document.getElementById('preSummary').textContent })")
    ok('preloader settings apply through UI and normalize',
       pre['s']['style'] == 'spinner' and pre['s']['label'] == 'Hold on'
       and pre['s']['color'] == '#ff8800' and pre['s']['bg'] == '#101010'
       and pre['s']['minDurationMs'] == 120 and pre['s']['enabled'] is True
       and 'spinner' in pre['ui'], pre)

    runtime_pre = page.evaluate("""async () => {
      const R = window.AvaRuntimePlayer;
      const phases = [];
      let lastP = 0, monotonic = true;
      const t0 = performance.now();
      const gif = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
      const res = await R.preloadProjectAssets({
        props: [{ n: 'p1', u: gif }], library: [{ id: 'sym1', n: 'Sym' }],
        scenes: [{ n: 'S', frames: [{ c: [] }] }],
        preloader: { style: 'bar', label: 'Load' }
      }, (p, loaded, total, detail) => {
        phases.push((detail && detail.phase) || '');
        if (p < lastP - 1e-9) monotonic = false;
        lastP = p;
      }, { minDurationMs: 45 });
      return { res, phases, monotonic, ms: performance.now() - t0,
        bad: R.normalizePreloader({ style: 'evil', color: 'red', label: 'x'.repeat(200), minDurationMs: 99999 }) };
    }""")
    rp = runtime_pre['res']
    ok('runtime preloader resolves declared assets, reports monotonic progress and min duration',
       runtime_pre['res']['success'] is True and rp['total'] == 2 and rp['loaded'] == 2 and rp['failed'] == 0
       and runtime_pre['monotonic'] and 'start' in runtime_pre['phases'] and 'loading' in runtime_pre['phases']
       and 'done' in runtime_pre['phases'] and runtime_pre['ms'] >= 35
       and runtime_pre['bad']['style'] == 'bar' and len(runtime_pre['bad']['label']) == 80
       and runtime_pre['bad']['minDurationMs'] == 10000, runtime_pre)

    page.evaluate("() => { window.__previewDone = false; }")
    ui_pre = page.evaluate("""async () => {
      const C = window.__componentsUI;
      const res = await C.previewPreloader({ minDurationMs: 60, hideDelayMs: 220 });
      const ov = document.getElementById('preOverlay');
      return { res: res, visibleNow: getComputedStyle(ov).display !== 'none',
        html: ov.innerHTML, state: ov.dataset.state, status: document.getElementById('preStatus').textContent };
    }""")
    ok('preloader preview runs with live assets, renders selected style and reports completion',
       ui_pre['res']['success'] is True and ui_pre['visibleNow'] and 'data-pre-spin="1"' in ui_pre['html']
       and ui_pre['state'] == 'done' and 'Preloader preview complete' in ui_pre['status'], ui_pre)
    page.wait_for_timeout(320)
    ok('preloader overlay hides after the configured delay',
       page.evaluate("() => getComputedStyle(document.getElementById('preOverlay')).display === 'none'"))

    # --- Persistence through pack/packAsync/unpack ---
    packed = page.evaluate("""async () => {
      save();
      const syncP = pack();
      const syncSnap = { style: (syncP.preloader || {}).style, comps: ((syncP.scenes[0] || {}).components || []).map(c => c.id) };
      const p = await packAsync();
      const s0 = JSON.parse(JSON.stringify(p)).scenes[0];
      const out = {
        syncSnap: syncSnap,
        pStyle: (p.preloader || {}).style, pLabel: (p.preloader || {}).label,
        comps: (s0.components || []).map(c => c.id),
        sld: (s0.components || []).find(c => c.id === 'sld_vol'),
        drg: (s0.components || []).find(c => c.id === 'drag_box')
      };
      // Corrupt the live state first so unpack must restore it.
      delete SC[si].components;
      window.__preloaderSetting = { style: 'none', label: 'gone', enabled: false };
      await unpack(JSON.parse(JSON.stringify(p)));
      window.__componentsUI.refresh();
      return Object.assign(out, {
        uStyle: window.__componentsUI.getPreloader().style,
        uLabel: window.__componentsUI.getPreloader().label,
        uIds: window.__componentsUI.getComponents().map(c => c.id),
        uSld: window.__componentsUI.getComponents().find(c => c.id === 'sld_vol'),
        uDrg: window.__componentsUI.getComponents().find(c => c.id === 'drag_box'),
        rows: document.querySelectorAll('#cmpList .cmpRow').length,
        summary: document.getElementById('preSummary').textContent
      });
    }""")
    ok('components and preloader round-trip through pack/packAsync/unpack',
       packed['syncSnap'] == {'style': 'spinner', 'comps': ['btn_go', 'sld_vol', 'drag_box']}
       and packed['pStyle'] == 'spinner' and packed['pLabel'] == 'Hold on'
       and packed['comps'] == ['btn_go', 'sld_vol', 'drag_box']
       and packed['sld'] and packed['sld']['variable'] == 'vol' and packed['sld']['action']['name'] == 'adjusted'
       and packed['drg'] and packed['drg']['bounds'] == {'minX': 0, 'maxX': 60, 'minY': 0, 'maxY': 60}
       and packed['uStyle'] == 'spinner' and packed['uLabel'] == 'Hold on'
       and packed['uIds'] == ['btn_go', 'sld_vol', 'drag_box']
       and packed['uSld'] and packed['uSld']['value'] == 5 and packed['uDrg'] and packed['uDrg']['bounds']['maxX'] == 60
       and packed['rows'] == 3 and 'spinner' in packed['summary'], packed)

    # --- Documented JS API behavior in browser ---
    api = page.evaluate("""() => {
      const R = window.AvaRuntimePlayer;
      const proj = { preloader: { style: 'spinner', label: 'Load', minDurationMs: 10 }, scenes: [{ n: 'S', fps: 12, frames: [
        { label: 'start', actions: [{ type: 'gotoandplay', target: 'next' }] },
        { label: 'next' }, {}, {}
      ] }] };
      const p = R.createPlayer(proj, { sceneIdx: 0 });
      const a = R.createRuntimeAPI(p.runtime, p.timeline);
      const events = [];
      const offPlay = a.on('play', e => events.push('play:' + e.frame));
      a.on('frame', e => events.push('frame:' + e.frame));
      a.on('var', e => events.push('var:' + e.name));
      a.on('component', e => events.push('cmp:' + e.event));
      const out = {};
      out.help = a.help().length;
      out.play = a.play(); out.playing1 = p.runtime.isPlaying;
      out.lbl = a.goto('next'); out.f1 = a.getFrame();
      out.num = a.goto(2); out.f2 = a.getFrame();
      out.next = a.nextFrame(); out.f3 = a.getFrame();
      out.prev = a.prevFrame(); out.f4 = a.getFrame();
      out.set1 = a.setVar('score', 42); out.get1 = a.getVar('score');
      out.badVar = a.setVar('bad name', 1); out.fnVar = a.setVar('fn', function () {});
      out.vars = a.getVars();
      out.symSet = a.setSymbolState('hero', 'running'); out.symGet = a.getSymbolState('hero');
      out.trig = a.trigger({ type: 'setvariable', name: 'trig', value: true });
      out.badTrig = a.trigger({ type: 'eval', code: 'x' });
      out.pause = a.pause(); out.playing2 = p.runtime.isPlaying;
      out.stop = a.stop(); out.stateFrame = a.getState().currentFrame;
      out.pre = a.getPreloader().style;
      offPlay(); a.play(); out.events = events;
      return out;
    }""")
    ok('runtime JS API play/pause/stop, goto label/frame, next/prev work',
       api['play'] is True and api['playing1'] is True and api['lbl'] == 1 and api['f1'] == 1
       and api['num'] == 2 and api['f2'] == 2 and api['next'] == 3 and api['f3'] == 3
       and api['prev'] == 2 and api['f4'] == 2 and api['pause'] is False and api['playing2'] is False
       and api['stop'] is False and api['stateFrame'] == 2, api)
    ok('runtime JS API vars/symbols/trigger/state/preloader work and reject unsafe input',
       api['set1'] is True and api['get1'] == 42 and api['badVar'] is False and api['fnVar'] is False
       and api['vars'].get('score') == 42 and api['symSet'] is True and api['symGet'] == 'running'
       and api['trig']['success'] is True and api['badTrig']['success'] is False
       and api['pre'] == 'spinner' and api['help'] >= 20, api)
    ok('runtime JS API on/off emits play/frame/var events and supports unsubscribe',
       any(e.startswith('play:') for e in api['events'])
       and any(e.startswith('frame:') for e in api['events'])
       and any(e == 'var:score' for e in api['events'])
       and sum(1 for e in api['events'] if e.startswith('play:')) == 1, api['events'])

    preview_api = page.evaluate("""() => {
      const C = window.__componentsUI;
      C.previewReset();
      const a = C.getRuntimeAPI();
      const G = window.AvaRuntimePreviewAPI;
      const before = { a: !!a, g: !!G, help: a ? a.help().length : 0, comps: a ? a.getComponents().map(c => c.id) : [] };
      C.previewReset();
      return Object.assign(before, { afterReset: !!window.AvaRuntimePreviewAPI });
    }""")
    ok('live preview exposes a ready runtime API instance and clears it on reset',
       preview_api['a'] and preview_api['g'] and preview_api['help'] >= 20
       and preview_api['comps'] == ['btn_go', 'sld_vol', 'drag_box']
       and preview_api['afterReset'] is False, preview_api)

    page.click('#preReset')
    page.wait_for_timeout(80)
    reset_pre = page.evaluate("() => window.__componentsUI.getPreloader()")
    ok('preloader Reset restores defaults and updates UI',
       reset_pre['style'] == 'bar' and reset_pre['label'] == 'Loading...'
       and reset_pre['color'] == '#3e9fe8' and reset_pre['minDurationMs'] == 300, reset_pre)

    page.click('#cmpResetForm')
    page.wait_for_timeout(40)
    ok('component Reset form clears id/label/action fields',
       page.input_value('#cmpId') == '' and page.input_value('#cmpLabel') == ''
       and page.input_value('#cmpActionType') == '' and page.input_value('#cmpX') == '40')

    ok('no page errors', not errors, errors)
    failed = [c for c in checks if not c[1]]
    print('SUMMARY %d/%d passed' % (len(checks) - len(failed), len(checks)))
    browser.close()
    p.stop()
    return 0 if not failed else 1


if __name__ == '__main__':
    sys.exit(main())
