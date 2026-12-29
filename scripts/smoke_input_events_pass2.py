"""Queue 47 pass 2 smoke: Input Events editor + runtime triggers + interactive export."""
import os
import sys
import tempfile
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
errors2 = []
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

    ok('input events module exposes editor CRUD, validation and preview API', page.evaluate("""() => {
      const I = window.__inputEventsUI;
      return !!I && I.version === 1
        && typeof I.getTriggers === 'function' && typeof I.addTrigger === 'function'
        && typeof I.updateTrigger === 'function' && typeof I.removeTrigger === 'function'
        && typeof I.clearTriggers === 'function' && typeof I.validateTriggers === 'function'
        && typeof I.sanitizeTriggers === 'function' && typeof I.previewPointer === 'function'
        && typeof I.previewKey === 'function' && typeof I.previewState === 'function'
        && typeof I.getRuntimeAPI === 'function'
        && !!window.AvaRuntimePlayer && typeof window.AvaRuntimePlayer.validateInputTrigger === 'function';
    }"""))
    src = open(os.path.join(ROOT, 'js', 'app', '43-input-events.js'), encoding='utf-8').read()
    ok('input events editor source executes no eval/new Function', ('eval(' not in src) and ('new Function(' not in src))
    ok('runtime API docs include triggerInput/getInputLog/getInputTriggers', page.evaluate("""() => {
      const docs = window.AvaRuntimePlayer.RUNTIME_API_DOC;
      const names = docs.map(d => d.name);
      return names.indexOf('triggerInput') >= 0 && names.indexOf('getInputLog') >= 0
        && names.indexOf('getInputTriggers') >= 0 && docs.length >= 24;
    }"""))

    page.evaluate("() => window.__starterTemplates.walk()")
    page.wait_for_timeout(150)
    page.click('.phase-tabs button[data-phase="phase-motion"]')
    page.wait_for_timeout(120)
    ok('Input Events card visible in Motion phase with controls', page.evaluate("""() => {
      const card = document.querySelector('#phase-motion details.card[data-card="inputs"]');
      const visible = (id) => { const el = document.getElementById(id); return !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); };
      return !!card && card.open && visible('inpKind') && visible('inpEvent') && visible('inpSave')
        && visible('inpActionType') && visible('inpList') && visible('inpPreviewOut') && visible('inpValidate');
    }"""))
    ok('mapped action list uses runtime whitelist only (no eval/javascript)', page.evaluate("""() => {
      const opts = Array.from(document.querySelectorAll('#inpActionType option')).map(o => o.value).filter(Boolean);
      const types = window.AvaRuntimePlayer.ACTION_TYPES;
      return opts.length === types.length && opts.indexOf('setvariable') >= 0
        && opts.indexOf('gotoandplay') >= 0 && opts.indexOf('eval') < 0 && opts.indexOf('javascript') < 0;
    }"""))

    # Base scene with one component and labels.
    setup = page.evaluate("""() => {
      const C = window.__componentsUI, I = window.__inputEventsUI;
      SC[si].inputs = [];
      SC[si].components = [];
      frames[0].label = 'start';
      frames[1].label = 'end';
      C.addComponent({ type: 'button', id: 'btn_go', label: 'Go', x: 20, y: 20, w: 100, h: 32 });
      I.refresh();
      return { inputs: SC[si].inputs.length, comps: SC[si].components.length };
    }""")
    ok('scene prepared with empty inputs and component target', setup['inputs'] == 0 and setup['comps'] == 1, setup)

    # Add a pointer trigger through the DOM form, then update it via Edit.
    page.select_option('#inpKind', 'pointer')
    page.select_option('#inpEvent', 'pointerdown')
    page.fill('#inpId', 'ui_pointer')
    page.fill('#inpTarget', 'btn_wrong')
    page.select_option('#inpActionType', 'setvariable')
    page.fill('#inpActionVarName', 'uiDown')
    page.fill('#inpActionVarValue', 'true')
    page.click('#inpSave')
    added = page.evaluate("() => window.__inputEventsUI.getTriggers()")
    ok('UI Save validates and appends a pointer trigger on the scene',
       len(added) == 1 and added[0]['id'] == 'ui_pointer' and added[0]['kind'] == 'pointer'
       and added[0]['event'] == 'pointerdown' and added[0]['target'] == 'btn_wrong'
       and added[0]['action']['type'] == 'setvariable' and added[0]['action']['name'] == 'uiDown'
       and 'Added' in page.inner_text('#inpStatus'), added)
    page.locator('#inpList button[data-inp-act="edit"]').first.click()
    page.wait_for_timeout(30)
    edit_state = page.evaluate("() => ({ btn: document.getElementById('inpSave').textContent, target: document.getElementById('inpTarget').value })")
    page.fill('#inpTarget', 'btn_go')
    page.click('#inpSave')
    edited = page.evaluate("() => window.__inputEventsUI.getTriggers()")
    ok('UI Edit loads a trigger and Update persists changed target',
       edit_state['btn'] == 'Update trigger' and edit_state['target'] == 'btn_wrong'
       and len(edited) == 1 and edited[0]['target'] == 'btn_go' and 'Updated' in page.inner_text('#inpStatus'), edited)

    # Add remaining triggers through API.
    extra = page.evaluate("""() => {
      const I = window.__inputEventsUI, out = [];
      const add = (t) => { const r = I.addTrigger(t); out.push(!!r.ok); };
      add({ id: 'btn_click', kind: 'pointer', event: 'click', target: 'btn_go', action: { type: 'setvariable', name: 'btnHit', value: true } });
      add({ id: 'stage_click', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'setvariable', name: 'stageHit', value: true } });
      add({ id: 'stage_dbl', kind: 'pointer', event: 'dblclick', target: 'stage', action: { type: 'setvariable', name: 'dblHit', value: true } });
      add({ id: 'key_sd', kind: 'key', event: 'keydown', key: 'Space', action: { type: 'setvariable', name: 'spaceDown', value: true } });
      add({ id: 'key_su', kind: 'key', event: 'keyup', key: 'space', action: { type: 'setvariable', name: 'spaceUp', value: true } });
      add({ id: 'key_ck', kind: 'key', event: 'keydown', key: 'Ctrl+K', action: { type: 'setvariable', name: 'comboHit', value: true } });
      add({ id: 'key_x_off', kind: 'key', event: 'keydown', key: 'x', enabled: false, action: { type: 'setvariable', name: 'disabledHit', value: true } });
      return { out: out, triggers: I.getTriggers() };
    }""")
    ok('API adds key/combo/disabled/wildcard triggers with normalized keys',
       all(extra['out']) and len(extra['triggers']) == 8
       and any(t['id'] == 'key_sd' and t['key'] == 'space' for t in extra['triggers'])
       and any(t['id'] == 'key_ck' and t['key'] == 'control+k' for t in extra['triggers'])
       and any(t['id'] == 'key_x_off' and t['enabled'] is False for t in extra['triggers']), extra)

    rejected = page.evaluate("""() => {
      const I = window.__inputEventsUI;
      const cases = [
        { id: 'bad_action', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'eval', code: 'x' } },
        { id: 'bad_field', kind: 'pointer', event: 'click', target: 'stage', onclick: 'alert(1)', action: { type: 'play' } },
        { id: 'bad_key', kind: 'key', event: 'keydown', key: 'ctrl+??', action: { type: 'play' } },
        { id: 'ui_pointer', kind: 'key', event: 'keydown', key: 'a', action: { type: 'play' } }
      ];
      const out = cases.map(c => { const r = I.addTrigger(c); return { ok: r.ok, error: r.error || '' }; });
      window.__badInputs = [
        { id: 'bad1', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'eval', code: 'x' } },
        { id: 'bad2', kind: 'key', event: 'keydown', key: 'ctrl+??', action: { type: 'play' } }
      ];
      SC[si].inputs = SC[si].inputs.concat(window.__badInputs);
      I.refresh();
      return { out: out, count: SC[si].inputs.length };
    }""")
    ok('unsafe trigger action/field/key and duplicate id are rejected', all(not r['ok'] for r in rejected['out']), rejected)

    # Validate + Clean invalid through the UI.
    page.click('#inpValidate')
    vstatus = page.inner_text('#inpStatus')
    inv_rows = page.locator('#inpList .inpRowInvalid').count()
    page.click('#inpClean')
    cleaned = page.evaluate("() => ({ triggers: window.__inputEventsUI.getTriggers(), status: document.getElementById('inpStatus').textContent, invalidRows: document.querySelectorAll('#inpList .inpRowInvalid').length })")
    ok('Validate detects invalid rows and Clean removes only invalid triggers',
       'invalid' in vstatus.lower() and inv_rows >= 2 and len(cleaned['triggers']) == 8
       and cleaned['invalidRows'] == 0 and 'Removed' in cleaned['status'], {'v': vstatus, 'inv': inv_rows, 'c': cleaned})

    # Delete a temporary trigger + Undo through workspace history.
    undo_res = page.evaluate("""() => {
      const I = window.__inputEventsUI;
      SC[si].inputs.push({ id: 'undo_me', kind: 'key', event: 'keydown', key: 'u', action: { type: 'play' } });
      I.refresh();
      return I.removeTrigger('undo_me');
    }""")
    page.wait_for_timeout(60)
    before_undo = page.evaluate("() => window.__inputEventsUI.getTriggers().map(t => t.id)")
    if page.locator('#undo').count():
        page.click('#undo')
        page.wait_for_timeout(80)
    after_undo = page.evaluate("() => window.__inputEventsUI.getTriggers().map(t => t.id)")
    ok('trigger removal is undoable via workspace history',
       undo_res['ok'] and 'undo_me' not in before_undo and 'undo_me' in after_undo
       and len(after_undo) == 9, {'before': before_undo, 'after': after_undo})
    page.evaluate("""() => { const I = window.__inputEventsUI; const t = SC[si].inputs.findIndex(x => x.id === 'undo_me'); if (t >= 0) SC[si].inputs.splice(t, 1); I.refresh(); }""")

    # Preview dispatch via UI buttons.
    page.fill('#inpPreviewTarget', 'btn_go')
    page.select_option('#inpPreviewEvent', 'pointerdown')
    page.click('#inpPreviewPointer')
    prev_ptr = page.evaluate("() => ({ st: window.__inputEventsUI.previewState(), out: document.getElementById('inpPreviewOut').textContent })")
    page.fill('#inpPreviewTarget', 'stage')
    page.select_option('#inpPreviewEvent', 'dblclick')
    page.click('#inpPreviewPointer')
    page.fill('#inpPreviewKey', 'Space')
    page.select_option('#inpPreviewKeyEvent', 'keydown')
    page.click('#inpPreviewKeyBtn')
    page.fill('#inpPreviewKey', 'space')
    page.select_option('#inpPreviewKeyEvent', 'keyup')
    page.click('#inpPreviewKeyBtn')
    prev_key = page.evaluate("() => window.__inputEventsUI.previewState()")
    ok('editor preview dispatches pointer and key triggers through runtime API',
       prev_ptr['st']['active'] and prev_ptr['st']['snapshot']['variables'].get('uiDown') is True
       and 'pointerdown' in prev_ptr['out'] and 'last:' in prev_ptr['out']
       and prev_key['snapshot']['variables'].get('dblHit') is True
       and prev_key['snapshot']['variables'].get('spaceDown') is True
       and prev_key['snapshot']['variables'].get('spaceUp') is True
       and len(prev_key['snapshot'].get('inputLog', [])) >= 4, {'p': prev_ptr, 'k': prev_key})

    # Persistence through pack/packAsync/unpack and schema finalize.
    persist = page.evaluate("""async () => {
      const p1 = pack();
      const p2 = await packAsync();
      const sc1 = p1.scenes[si], sc2 = p2.scenes[si];
      const ids = (p) => (p.scenes[si].inputs || []).map(t => t.id);
      SC[si].inputs = [];
      await unpack(JSON.parse(JSON.stringify(p1)));
      const restored = SC[si].inputs || [];
      return {
        p1: ids(p1).length, p2: ids(p2).length,
        p1ids: ids(p1), restored: restored.length,
        restoredIds: restored.map(t => t.id),
        preloader: p1.preloader && p1.preloader.style
      };
    }""")
    ok('scene.inputs persists through pack, packAsync and unpack',
       persist['p1'] == 8 and persist['p2'] == 8 and persist['restored'] == 8
       and 'ui_pointer' in persist['restoredIds'] and 'key_ck' in persist['restoredIds'], persist)
    schema_res = page.evaluate("""() => {
      const S = window.AvaProjectSchema;
      const p = S.finalize({ scenes: [{ inputs: [
        { id: 'ok1', kind: 'key', event: 'keydown', key: 'Space', action: { type: 'play' } },
        { id: 'bad1', kind: 'pointer', event: 'click', target: 'stage', onclick: 'x', action: { type: 'play' } },
        { id: 'bad2', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'eval', code: 'x' } }
      ] }] });
      return p.scenes[0].inputs;
    }""")
    ok('project schema finalize sanitizes scene.inputs',
       len(schema_res) == 1 and schema_res[0]['id'] == 'ok1' and schema_res[0]['key'] == 'space', schema_res)

    # Trigger unsupported export fields are stripped by sanitizeInteractiveProject.
    export_san = page.evaluate("""() => {
      const p = { scenes: [{ frames: [{ h: 1 }], components: [], inputs: [
        { id: 'good', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'setvariable', name: 'x', value: 1 } },
        { id: 'bad_script', kind: 'pointer', event: 'click', target: 'stage', onclick: 'x', action: { type: 'play' } },
        { id: 'bad_action', kind: 'pointer', event: 'click', target: 'stage', action: { type: 'eval', code: 'x' } }
      ] }] };
      const out = window.AvaInteractiveExport.sanitizeInteractiveProject(p);
      return out.scenes[0].inputs;
    }""")
    ok('interactive export sanitization keeps valid inputs and drops unsafe ones',
       len(export_san) == 1 and export_san[0]['id'] == 'good', export_san)

    # Export interactive bundle.
    exported = page.evaluate("""async () => {
      const r = await window.__exportInteractiveHTML();
      return r ? { html: r.html, filename: r.filename, bytes: r.bytes, sceneCount: r.sceneCount, frameCount: r.frameCount } : null;
    }""")
    page.evaluate("() => { const m = document.getElementById('modal'); if (m) m.style.display = 'none'; const mb = document.getElementById('mb'); if (mb) mb.innerHTML = ''; }")
    html = exported['html'] if exported else ''
    ok('Interactive HTML export embeds sanitized scene.inputs triggers',
       exported and exported['filename'] == 'interactive-1.html' and exported['bytes'] > 10000
       and '"inputs":[{' in html and 'ui_pointer' in html and 'key_ck' in html and 'control+k' in html, exported and {'bytes': exported['bytes']})

    out_path = os.path.join(tempfile.gettempdir(), 'ava-inputs-smoke.html')
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(html)
    page2 = context.new_page()
    page2.on('pageerror', lambda e: errors2.append(str(e)))
    page2.goto('file:///' + out_path.replace('\\', '/'), wait_until='domcontentloaded')
    page2.wait_for_function('() => !!(window.AvaInteractive && window.AvaInteractive.ready)', timeout=15000)
    page2.wait_for_timeout(80)

    boot = page2.evaluate("""() => {
      const I = window.AvaInteractive, a = window.AvaRuntimeAPI;
      const docs = a.help().map(d => d.name);
      a.on('input', e => { (window.__inpEv = window.__inpEv || []).push({ kind: e.kind, event: e.event, target: e.target, key: e.key, handled: e.handled, success: e.success }); });
      return {
        help: docs.length, docs: docs,
        triggers: a.getInputTriggers(),
        stateInputs: a.getState().inputs,
        compDom: document.querySelectorAll('#ava-components [data-comp-id="btn_go"]').length,
        log0: a.getInputLog().length
      };
    }""")
    ok('exported bundle exposes input triggers and API docs',
       boot['help'] >= 24 and 'triggerInput' in boot['docs'] and 'getInputLog' in boot['docs']
       and 'getInputTriggers' in boot['docs'] and len(boot['triggers']) == 8
       and len(boot['stateInputs']) == 8 and boot['compDom'] == 1 and boot['log0'] == 0, boot)

    # Real DOM pointer events on exported component/stage.
    page2.locator('#ava-components [data-comp-id="btn_go"] button').dispatch_event('pointerdown', {'bubbles': True})
    page2.wait_for_timeout(50)
    page2.click('#ava-components [data-comp-id="btn_go"] button')
    page2.wait_for_timeout(60)
    page2.click('#ava-stage', position={'x': 500, 'y': 300})
    page2.wait_for_timeout(60)
    page2.dblclick('#ava-stage', position={'x': 520, 'y': 320})
    page2.wait_for_timeout(80)
    dom_ptr = page2.evaluate("""() => {
      const a = window.AvaRuntimeAPI;
      return { uiDown: a.getVar('uiDown'), btnHit: a.getVar('btnHit'), stageHit: a.getVar('stageHit'),
        dblHit: a.getVar('dblHit'), log: a.getInputLog(), ev: window.__inpEv || [] };
    }""")
    ok('exported bundle DOM pointer triggers execute whitelisted actions and log input',
       dom_ptr['uiDown'] is True and dom_ptr['btnHit'] is True and dom_ptr['stageHit'] is True
       and dom_ptr['dblHit'] is True
       and any(e['kind'] == 'pointer' and e['event'] == 'pointerdown' and e['target'] == 'btn_go' for e in dom_ptr['log'])
       and any(e['kind'] == 'pointer' and e['event'] == 'dblclick' and e['target'] == 'stage' for e in dom_ptr['log'])
       and any(e['event'] == 'dblclick' and e['success'] is True for e in dom_ptr['ev']), dom_ptr)

    # Real DOM key events: Space down/up, Ctrl+K combo, disabled x.
    page2.locator('#ava-stage').click(position={'x': 10, 'y': 10})
    page2.keyboard.down('Space')
    page2.wait_for_timeout(40)
    page2.keyboard.up('Space')
    page2.wait_for_timeout(40)
    page2.keyboard.press('Control+k')
    page2.wait_for_timeout(60)
    page2.keyboard.press('x')
    page2.wait_for_timeout(60)
    dom_key = page2.evaluate("""() => {
      const a = window.AvaRuntimeAPI;
      return { sd: a.getVar('spaceDown'), su: a.getVar('spaceUp'), combo: a.getVar('comboHit'),
        disabled: a.getVar('disabledHit'), log: a.getInputLog(), ev: window.__inpEv || [] };
    }""")
    ok('exported bundle DOM keydown/keyup/combo triggers work and disabled trigger stays inert',
       dom_key['sd'] is True and dom_key['su'] is True and dom_key['combo'] is True
       and dom_key['disabled'] is None
       and any(e['kind'] == 'key' and e['event'] == 'keydown' and e['key'] == 'space' for e in dom_key['log'])
       and any(e['kind'] == 'key' and e['event'] == 'keyup' and e['key'] == 'space' for e in dom_key['log'])
       and any(e['kind'] == 'key' and e['key'] == 'control+k' for e in dom_key['log']), dom_key)

    api_inp = page2.evaluate("""() => {
      const a = window.AvaRuntimeAPI;
      const before = a.getInputLog().length;
      const r1 = a.triggerInput({ kind: 'pointer', event: 'click', target: 'btn_go' });
      const r2 = a.triggerInput('key', 'keydown', 'Space');
      const r3 = a.triggerInput({ kind: 'key', event: 'keydown', key: 'ctrl+k' });
      const r4 = a.triggerInput({ kind: 'pointer', event: 'pointermove', target: 'stage' });
      return { handled: [r1.handled, r2.handled, r3.handled, r4.handled],
        after: a.getInputLog().length, before: before,
        stateLog: a.getState().inputLog.length,
        ev: window.__inpEv || [] };
    }""")
    ok('exported API triggerInput dispatches mapped triggers and records input log/events',
       api_inp['handled'][0] is True and api_inp['handled'][1] is True
       and api_inp['handled'][2] is True and api_inp['handled'][3] is False
       and api_inp['after'] >= api_inp['before'] + 3 and api_inp['stateLog'] >= 3
       and any(e['kind'] == 'key' and e['event'] == 'keydown' and e['key'] == 'space' and e['success'] is True for e in api_inp['ev']), api_inp)

    ok('no page errors during input events editor or exported bundle run',
       len(errors) == 0 and len(errors2) == 0, {'page': errors, 'bundle': errors2})

    passed = sum(1 for _, c, _ in checks if c)
    print('\nTOTAL %d/%d passed' % (passed, len(checks)))
    browser.close()
    p.stop()
    return 0 if passed == len(checks) else 1


if __name__ == '__main__':
    sys.exit(main())
