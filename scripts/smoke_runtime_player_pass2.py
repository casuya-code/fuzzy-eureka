"""Queue 43 pass 2 smoke: runtime player model + frame-action persistence in browser."""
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

    ok('runtime player module + APIs loaded', page.evaluate("""() => {
      const R = window.AvaRuntimePlayer;
      return !!R && R.version === 2 && typeof R.createPlayer === 'function'
        && typeof R.validateAction === 'function' && typeof R.sanitizeActions === 'function'
        && typeof R.advanceSymbols === 'function' && typeof R.setFrameActions === 'function'
        && Array.isArray(R.ACTION_TYPES) && R.ACTION_TYPES.indexOf('gotoandplay') >= 0
        && Array.isArray(R.SYMBOL_STATES) && R.SYMBOL_STATES.join(',') === 'idle,play,hover,down';
    }"""))
    src = open(os.path.join(ROOT, 'js', 'app', '22-runtime-player.js'), encoding='utf-8').read()
    ok('runtime source contains no eval/Function execution',
       ('eval(' not in src.replace('eval()', '')) and ('new Function(' not in src) and ('Function(' not in src))

    # Build a project with labels + actions and verify full app pack/unpack persistence.
    page.evaluate("() => window.__starterTemplates.walk()")
    page.wait_for_timeout(150)
    page.evaluate("""() => {
      frames[0].label = 'start';
      frames[0].actions = [
        { type: 'setvariable', name: 'visited', value: true },
        { type: 'eval', target: 'alert(1)' },
        { type: 'stop' }
      ];
      frames[3].label = 'hit';
      frames[3].actions = [{ type: 'goto', target: 'hit' }, { type: 'setsymbolstate', symbolId: 'hero', state: 'running' }];
    }""")
    packed = page.evaluate("""async () => {
      const p = await packAsync();
      const packedFrames = JSON.parse(JSON.stringify(p)).scenes[0].frames;
      const raw0 = packedFrames[0].actions || [];
      const raw3 = packedFrames[3].actions || [];
      await unpack(JSON.parse(JSON.stringify(p)));
      return {
        packedLens: [raw0.length, raw3.length],
        packedTypes0: raw0.map(a => a.type),
        packedTypes3: raw3.map(a => a.type),
        packedState3: raw3[1] && raw3[1].state,
        restored0: frames[0].actions, restored3: frames[3].actions,
        labels: [frames[0].label, frames[3].label],
        clonedActions: (typeof clone === 'function' && clone(frames[0]).actions) ? clone(frames[0]).actions.length : null
      };
    }""")
    ok('pack sanitizes unsafe frame actions and keeps valid ones', packed['packedLens'] == [2, 2] and packed['packedTypes0'] == ['setvariable', 'stop'] and packed['packedTypes3'] == ['goto', 'setsymbolstate'] and packed['packedState3'] == 'play', packed)
    ok('unpack restores frame actions, labels and sanitized states',
       [a['type'] for a in packed['restored0']] == ['setvariable', 'stop']
       and [a['type'] for a in packed['restored3']] == ['goto', 'setsymbolstate'] and packed['restored3'][1]['state'] == 'play'
       and packed['labels'] == ['start', 'hit'], packed)
    ok('frame clone preserves actions', packed['clonedActions'] == 2, packed['clonedActions'])

    # Runtime model in the live page.
    model = page.evaluate("""() => {
      const R = window.AvaRuntimePlayer;
      const proj = { library: [{ id: 'mc1', type: 'movieclip', frames: [{}, {}, {}, {}], fps: 10 }], scenes: [
        { n: 'A', fps: 10, frames: [
          { h: 1, label: 'start', actions: [{ type: 'setvariable', name: 'seen', value: true }] },
          { h: 1, actions: [{ type: 'stop' }] },
          { h: 1, label: 'hit', actions: [{ type: 'goto', target: 'loop' }] },
          { h: 1, label: 'loop', actions: [{ type: 'setvariable', name: 'loopSeen', value: true }] }
        ] },
        { n: 'B', fps: 12, frames: [{ h: 1, label: 'end' }] }
      ] };
      const player = R.createPlayer(proj, { loop: true });
      const labels = player.labels();
      player.seekLabel('hit');
      const hitFrame = player.runtime.currentFrame;
      const gotoRes = player.runFrameActions();
      const afterGoto = player.runtime.currentFrame;
      player.seek(1);
      player.play();
      const stopRes = player.runFrameActions();
      const stoppedPlaying = player.runtime.isPlaying;
      player.seek('start');
      player.play();
      const tickRes = player.tick(120);
      const tickFrame = player.runtime.currentFrame;
      const tickStopped = player.runtime.isPlaying;
      const bad = R.validateAction({ type: 'eval', target: 'x' });
      const codeField = R.validateAction({ type: 'stop', code: 'x' });
      const sym = R.validateAction({ type: 'setsymbolstate', symbolId: 'mc1', state: 'running' });
      player.setSymbolState('mc1', 'play', 0);
      const adv = player.advanceSymbols(100);
      player.goToScene(1);
      return {
        labels, hitFrame, gotoRes: { success: gotoRes.results[0].success, jumped: gotoRes.jumped },
        afterGoto, stopRes: { stopped: stopRes.stopped, playing: stopRes.results[0].success && stopRes.results[0].type === 'stop' }, stoppedPlaying,
        tickFrame, tickStopped, tickEvents: tickRes.events.map(e => e.type),
        badOk: bad.ok, codeOk: codeField.ok, sym: { ok: sym.ok, state: sym.action && sym.action.state },
        advFrame: adv.length ? player.runtime.symbolStates.mc1.frame : null,
        sceneB: { sceneIdx: player.runtime.sceneIdx, labels: player.labels() }
      };
    }""")
    ok('labels registry + seekLabel/goto frame actions work in model',
       model['labels'] == {'start': 0, 'hit': 2, 'loop': 3} and model['hitFrame'] == 2
       and model['gotoRes']['success'] and model['gotoRes']['jumped'] and model['afterGoto'] == 3, model)
    ok('stop action halts playback and tick reports stop',
       model['stopRes']['stopped'] and model['stopRes']['playing'] and model['stoppedPlaying'] is False
       and model['tickFrame'] == 1 and model['tickStopped'] is False
       and 'frame' in model['tickEvents'] and 'action' in model['tickEvents'], model)
    ok('unsafe action/code fields rejected and symbol state canonicalized',
       model['badOk'] is False and model['codeOk'] is False and model['sym']['ok'] and model['sym']['state'] == 'play', model)
    ok('symbol play clock advances and multi-scene labels switch',
       abs(model['advFrame'] - 1.0) < 1e-6 and model['sceneB']['sceneIdx'] == 1 and model['sceneB']['labels'] == {'end': 0}, model)

    # Schema strips unsafe actions when preparing a project.
    page.evaluate("""() => {
      window.__rtSchemaPrepared = window.AvaProjectSchema.prepare({
        v: 3, format: 'flipbook',
        scenes: [{ n: 'S', LM: [{ n: 'L', v: true, o: 1, type: 'raster', blend: 'source-over' }], frames: [
          { h: 1, c: [], actions: [{ type: 'stop' }, { type: 'javascript', target: 'x' }, { type: 'goto', target: 2, script: 'bad' }] }
        ] }]
      });
    }""")
    ok('schema prepare sanitizes frame actions', page.evaluate("""() => {
      const r = window.__rtSchemaPrepared;
      return r.ok && r.project.scenes[0].frames[0].actions.length === 1 && r.project.scenes[0].frames[0].actions[0].type === 'stop';
    }"""))

    # Frame-action helper API on a temp scene.
    helper = page.evaluate("""() => {
      const R = window.AvaRuntimePlayer;
      const scene = { frames: [{ h: 1, c: [] }, { h: 1, c: [] }] };
      const a = R.tryAddActionToFrame(scene, 0, { type: 'goto', target: 1 });
      const b = R.tryAddActionToFrame(scene, 0, { type: 'eval', target: 'x' });
      R.addActionToFrame(scene, 0, { type: 'label', target: 'go' });
      const types = R.getFrameActions(scene, 0).map(x => x.type);
      R.removeActionFromFrame(scene, 0, 0);
      return { a: a.ok, b: b.ok, types, afterRemove: R.getFrameActions(scene, 0).map(x => x.type) };
    }""")
    ok('frame-action helper validates, adds and removes safely',
       helper['a'] is True and helper['b'] is False and helper['types'] == ['goto', 'label'] and helper['afterRemove'] == ['label'], helper)

    ok('no page errors', not errors, errors)
    failed = [c for c in checks if not c[1]]
    print('SUMMARY %d/%d passed' % (len(checks) - len(failed), len(checks)))
    browser.close()
    p.stop()
    return 0 if not failed else 1


if __name__ == '__main__':
    sys.exit(main())