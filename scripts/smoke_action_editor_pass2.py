"""Queue 44 pass 2 smoke: Runtime Action Editor UI (safe commands, labels, validation, preview)."""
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

    ok('action editor module + API loaded', page.evaluate("""() => {
      const A = window.__actionEditor;
      return !!A && A.version === 1 && typeof A.addAction === 'function' && typeof A.removeAction === 'function'
        && typeof A.setFrameLabel === 'function' && typeof A.validateScene === 'function'
        && typeof A.sanitizeScene === 'function' && typeof A.previewPlay === 'function'
        && typeof A.previewStep === 'function' && typeof A.previewStop === 'function'
        && !!window.AvaRuntimePlayer;
    }"""))
    src = open(os.path.join(ROOT, 'js', 'app', '40-action-editor.js'), encoding='utf-8').read()
    ok('action editor source contains no eval/Function execution',
       ('eval(' not in src) and ('new Function(' not in src) and ('Function(' not in src))

    page.evaluate("() => window.__starterTemplates.walk()")
    page.wait_for_timeout(150)
    page.evaluate("() => { try{ localStorage.removeItem('fb.shortcuts'); }catch(_){} }")

    # Open Motion phase so the Runtime Actions card is in the DOM/visible.
    page.click('.phase-tabs button[data-phase="phase-motion"]')
    page.wait_for_timeout(100)
    ok('Runtime Actions card exists in Motion phase with controls',
       page.is_visible('#phase-motion details.card[data-card="actions"]')
       and page.is_visible('#actType') and page.is_visible('#actAdd') and page.is_visible('#actFrameLabel')
       and page.is_visible('#actValidate') and page.is_visible('#actPrevPlay'))
    ok('Action type list is the runtime whitelist',
       page.evaluate("""() => {
         const opts = Array.from(document.querySelectorAll('#actType option')).map(o => o.value);
         return opts.length === window.AvaRuntimePlayer.ACTION_TYPES.length
           && opts.indexOf('gotoandplay') >= 0 && opts.indexOf('setsymbolstate') >= 0
           && opts.indexOf('setvariable') >= 0 && opts.indexOf('eval') < 0 && opts.indexOf('javascript') < 0;
       }"""))

    # Frame labels through the UI.
    page.evaluate("() => { cur.f = 0; sync(); }")
    page.fill('#actFrameLabel', 'start')
    page.dispatch_event('#actFrameLabel', 'change')
    page.wait_for_timeout(60)
    page.evaluate("() => { cur.f = 3; sync(); }")
    page.fill('#actFrameLabel', 'mid')
    page.dispatch_event('#actFrameLabel', 'change')
    page.wait_for_timeout(80)
    labels = page.evaluate("""() => ({
      l0: frames[0].label, l3: frames[3].label,
      chips: Array.from(document.querySelectorAll('#actLabels .actLabelChip')).map(c => c.dataset.frame + ':' + c.textContent),
      tlLabel: (frames[cur.f] && frames[cur.f].label) || ''
    })""")
    ok('Current-frame label input binds labels, syncs timeline field and renders chips',
       labels['l0'] == 'start' and labels['l3'] == 'mid'
       and any(c.startswith('0:') and 'start' in c for c in labels['chips'])
       and any(c.startswith('3:') and 'mid' in c for c in labels['chips']), labels)
    # Chip jump
    page.click('#actLabels .actLabelChip[data-frame="0"]')
    page.wait_for_timeout(60)
    ok('Label chip jumps to labeled frame', page.evaluate("() => cur.f") == 0, page.evaluate("() => cur.f"))

    # Add setvariable via UI.
    page.select_option('#actType', 'setvariable')
    page.wait_for_timeout(30)
    ok('Variable inputs shown for setvariable',
       page.is_visible('#actVarWrap') and not page.is_visible('#actTargetWrap') and not page.is_visible('#actSymWrap'))
    page.fill('#actVarName', 'ready')
    page.fill('#actVarValue', 'true')
    page.click('#actAdd')
    page.wait_for_timeout(80)
    a0 = page.evaluate("() => frames[0].actions")
    ok('Add action appends validated setvariable to the current frame',
       a0 == [{'type': 'setvariable', 'name': 'ready', 'value': True}], a0)
    ok('Action list row + status line update',
       page.locator('#actList .actRow').count() == 1 and 'ready' in page.inner_text('#actList')
       and 'Added' in page.inner_text('#actStatus'), page.inner_text('#actStatus'))

    # Add gotoandplay via UI.
    page.select_option('#actType', 'gotoandplay')
    page.wait_for_timeout(30)
    ok('Target input shown for goto action',
       page.is_visible('#actTargetWrap') and not page.is_visible('#actVarWrap') and not page.is_visible('#actSymWrap'))
    page.fill('#actTarget', 'mid')
    page.click('#actAdd')
    page.wait_for_timeout(80)
    a0 = page.evaluate("() => frames[0].actions")
    ok('Add action appends gotoandplay with label target',
       len(a0) == 2 and a0[1] == {'type': 'gotoandplay', 'target': 'mid'}, a0)

    # Add setsymbolstate via UI.
    page.select_option('#actType', 'setsymbolstate')
    page.wait_for_timeout(30)
    page.fill('#actSymbolId', 'hero')
    page.select_option('#actSymbolState', 'play')
    page.fill('#actSymFrame', '2')
    page.click('#actAdd')
    page.wait_for_timeout(80)
    a0 = page.evaluate("() => frames[0].actions")
    ok('Add action appends setsymbolstate with canonical state/frame',
       len(a0) == 3 and a0[2] == {'type': 'setsymbolstate', 'symbolId': 'hero', 'state': 'play', 'frame': 2}, a0)

    # Unsafe values rejected without mutating.
    rej = page.evaluate("""() => {
      const A = window.__actionEditor;
      const before = frames[0].actions.length;
      const r1 = A.addAction({ type: 'eval', target: 'alert(1)' });
      const r2 = A.addAction({ type: 'stop', code: 'alert(1)' });
      const r3 = A.addAction({ type: 'setvariable', name: 'bad name', value: 1 });
      return { before, after: frames[0].actions.length, r1: r1.ok, r2: r2.ok, r3: r3.ok, e1: r1.error, e2: r2.error };
    }""")
    ok('Unsafe/script actions and invalid variable names are rejected',
       rej['before'] == 3 and rej['after'] == 3 and rej['r1'] is False and rej['r2'] is False and rej['r3'] is False
       and 'not allowed' in rej['e1'] and 'Script/code' in rej['e2'], rej)

    # Reorder actions with Up button on row 3 then Down.
    page.click('#actList button[data-act="up"][data-index="2"]')
    page.wait_for_timeout(60)
    types = page.evaluate("() => frames[0].actions.map(a => a.type)")
    ok('Action row Up reorders actions', types == ['setvariable', 'setsymbolstate', 'gotoandplay'], types)
    page.click('#actList button[data-act="down"][data-index="1"]')
    page.wait_for_timeout(60)
    types = page.evaluate("() => frames[0].actions.map(a => a.type)")
    ok('Action row Down reorders actions', types == ['setvariable', 'gotoandplay', 'setsymbolstate'], types)

    # Remove one action.
    page.click('#actList button[data-act="remove"][data-index="2"]')
    page.wait_for_timeout(60)
    types = page.evaluate("() => frames[0].actions.map(a => a.type)")
    ok('Action row Remove deletes the action', types == ['setvariable', 'gotoandplay'], types)

    # Undo add via workspace undo.
    page.evaluate("() => { cur.f = 5; sync(); }")
    page.evaluate("() => window.__actionEditor.addAction({ type: 'stop' }, 5)")
    page.wait_for_timeout(60)
    has_stop = page.evaluate("() => Array.isArray(frames[5].actions) && frames[5].actions.length === 1")
    page.click('#undo')
    page.wait_for_timeout(100)
    undone = page.evaluate("() => !frames[5].actions || frames[5].actions.length === 0")
    ok('Action edits are undoable through workspace history', has_stop and undone, {'before': has_stop, 'undone': undone})

    # Clear frame.
    page.evaluate("() => { cur.f = 0; sync(); }")
    page.click('#actClear')
    page.wait_for_timeout(80)
    cleared = page.evaluate("() => frames[0].actions == null")
    ok('Clear frame removes all actions from the current frame', cleared and page.locator('#actList .actRow').count() == 0, cleared)

    # Invalid action detection + clean invalid.
    page.evaluate("""() => {
      frames[1].actions = [{ type: 'stop' }, { type: 'eval', target: 'x' }, { type: 'goto', target: 4, script: 'bad' }];
      cur.f = 1; sync();
    }""")
    page.wait_for_timeout(80)
    ok('Invalid actions are flagged in the action list',
       page.locator('#actList .actRowInvalid').count() == 2
       and 'Invalid' in page.inner_text('#actList'))
    page.click('#actValidate')
    page.wait_for_timeout(60)
    st = page.inner_text('#actStatus')
    ok('Validate scene reports checked/invalid counts and errors', '3 actions checked' in st and '2 invalid' in st and 'f2' in st, st)
    page.click('#actSanitize')
    page.wait_for_timeout(80)
    san = page.evaluate("() => frames[1].actions")
    ok('Clean invalid removes only invalid actions', san == [{'type': 'stop'}], san)
    page.click('#actValidate')
    page.wait_for_timeout(40)
    ok('Validate after clean reports no invalid actions', '0 invalid' in page.inner_text('#actStatus'), page.inner_text('#actStatus'))

    # Duplicate label warning.
    dup = page.evaluate("""() => {
      const r = window.__actionEditor.setFrameLabel(4, 'start');
      return { ok: r.ok, dup: window.__actionEditor.duplicateLabels() };
    }""")
    page.click('#actValidate')
    page.wait_for_timeout(40)
    st2 = page.inner_text('#actStatus')
    ok('Duplicate labels are detected and reported by validation',
       dup['ok'] and len(dup['dup']) == 1 and dup['dup'][0]['label'] == 'start'
       and 'duplicate label' in st2, {'dup': dup['dup'], 'status': st2})
    page.evaluate("() => { window.__actionEditor.setFrameLabel(4, 'later'); frames[4].actions = []; delete frames[4].actions; }")
    page.wait_for_timeout(60)

    # Preview playback: set frame 0 actions to setvariable + gotoandplay mid; frame 3 has stop.
    page.evaluate("""() => {
      frames[0].actions = [
        { type: 'setvariable', name: 'ready', value: true },
        { type: 'gotoandplay', target: 'mid' }
      ];
      frames[3].actions = [{ type: 'stop' }];
      cur.f = 0; sync();
      window.__actionEditor.refresh();
    }""")
    page.wait_for_timeout(60)
    play = page.evaluate("() => window.__actionEditor.previewPlay()")
    page.wait_for_timeout(120)
    ps = page.evaluate("() => window.__actionEditor.previewState()")
    ok('Preview Play runs current-frame actions, jumps to label and drives editor frame',
       play['ok'] and ps['snapshot'] is not None
       and ps['snapshot']['currentFrame'] == 3 and ps['snapshot']['variables'].get('ready') is True
       and page.evaluate("() => cur.f") == 3, {'play': play.get('first'), 'state': ps.get('snapshot')})
    ok('Preview diagnostics show scene/frame/variables/actions',
       'Frame 4/8' in page.inner_text('#actPreviewOut') and 'ready=true' in page.inner_text('#actPreviewOut')
       and 'gotoandplay' in page.inner_text('#actPreviewOut'), page.inner_text('#actPreviewOut'))
    page.wait_for_timeout(250)
    ps2 = page.evaluate("() => window.__actionEditor.previewState()")
    ok('Stop action in preview halts playback at the stop frame',
       ps2['snapshot'] is not None and ps2['snapshot']['isPlaying'] is False
       and ps2['snapshot']['currentFrame'] == 3 and ps2['running'] is False, ps2)

    # Step preview from frame 2 -> frame 3 (runs stop).
    step = page.evaluate("""() => {
      const A = window.__actionEditor;
      A.previewReset();
      cur.f = 2; sync();
      const r = A.previewStep();
      return { ok: r.ok, frame: r.frame, playing: r.snapshot && r.snapshot.isPlaying, cur: cur.f, state: A.previewState() };
    }""")
    ok('Preview Step advances one frame, runs actions and drives the editor',
       step['ok'] and step['frame'] == 3 and step['playing'] is False and step['cur'] == 3, step)
    page.click('#actPrevReset')
    page.wait_for_timeout(40)
    ok('Preview Reset clears player and diagnostics',
       page.evaluate("() => window.__actionEditor.previewState().player === false")
       and 'Preview reset' in page.inner_text('#actPreviewOut'))

    # Persistence through pack/unpack (actions + labels).
    page.evaluate("""() => {
      frames[2].actions = [{ type: 'nextframe' }];
      frames[2].label = 'persist';
      frames[6].actions = [{ type: 'setvariable', name: 'score', value: { n: 7 } }, { type: 'label', target: 'persist' }];
      save();
    }""")
    packed = page.evaluate("""async () => {
      const p = await packAsync();
      const s0 = JSON.parse(JSON.stringify(p)).scenes[0];
      const out = { a0: s0.frames[0].actions, a2: s0.frames[2].actions, a6: s0.frames[6].actions, l2: s0.frames[2].label };
      await unpack(JSON.parse(JSON.stringify(p)));
      return Object.assign(out, {
        u0: frames[0].actions, u2: frames[2].actions, u6: frames[6].actions, ul2: frames[2].label
      });
    }""")
    ok('Frame actions and labels round-trip through packAsync/unpack',
       len(packed['a0']) == 2 and packed['a2'] == [{'type': 'nextframe'}] and len(packed['a6']) == 2
       and packed['l2'] == 'persist' and packed['u2'] == [{'type': 'nextframe'}]
       and packed['ul2'] == 'persist' and len(packed['u0']) == 2, packed)

    # Preview after unpack reflects live actions again.
    page.wait_for_timeout(80)
    page.evaluate("() => { cur.f = 0; sync(); }")
    play2 = page.evaluate("() => { const r = window.__actionEditor.previewPlay(); window.__actionEditor.previewStop(); return { ok: r.ok, snap: r.snapshot }; }")
    ok('Preview rebuilds from live scene after unpack',
       play2['ok'] and play2['snap'] and play2['snap']['currentFrame'] == 3 and play2['snap']['variables'].get('ready') is True, play2)

    ok('no page errors', not errors, errors)
    failed = [c for c in checks if not c[1]]
    print('SUMMARY %d/%d passed' % (len(checks) - len(failed), len(checks)))
    browser.close()
    p.stop()
    return 0 if not failed else 1


if __name__ == '__main__':
    sys.exit(main())