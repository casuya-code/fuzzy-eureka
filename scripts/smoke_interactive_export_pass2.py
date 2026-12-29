"""Queue 46 pass 2 smoke: interactive HTML5 export bundle (player JS + assets + JSON)."""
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

    ok('interactive export module loaded with builder and runtime factory', page.evaluate("""() => {
      const I = window.AvaInteractiveExport;
      return !!I && I.VERSION === 1 && typeof I.buildInteractiveHTML === 'function'
        && typeof I.sanitizeInteractiveProject === 'function'
        && typeof I.sanitizeAssets === 'function'
        && typeof I.interactiveRuntimeFactory === 'function'
        && !!window.AvaRuntimePlayer && typeof window.__exportInteractiveHTML === 'function';
    }"""))
    src = open(os.path.join(ROOT, 'js', 'app', '42-interactive-export.js'), encoding='utf-8').read()
    ok('interactive export source avoids eval/new Function', ('eval(' not in src) and ('new Function(' not in src))
    ok('export menu keeps standalone Export HTML and adds Interactive HTML',
       page.locator('#exhtml').count() == 1 and page.locator('#exinteractive').count() == 1
       and 'simple standalone' in (page.get_attribute('#exhtml', 'title') or '')
       and 'interactive HTML5 bundle' in (page.get_attribute('#exinteractive', 'title') or ''))

    page.evaluate("() => window.__starterTemplates.walk()")
    page.wait_for_timeout(150)
    setup = page.evaluate("""() => {
      const C = window.__componentsUI;
      const R = window.AvaRuntimePlayer;
      SC[si].components = [];
      C.addComponent({ type: 'button', id: 'btn_click', label: 'Click me', x: 20, y: 20, w: 120, h: 36,
        action: { type: 'setvariable', name: 'clicked', value: true } });
      C.addComponent({ type: 'slider', id: 'sld_vol', label: 'Vol', x: 20, y: 70, w: 160, h: 24,
        min: 0, max: 10, step: 2, value: 4, variable: 'vol',
        action: { type: 'setvariable', name: 'adjusted', value: true } });
      C.addComponent({ type: 'draggable', id: 'drag_box', label: 'Drag', x: 20, y: 120, w: 60, h: 40,
        bounds: { minX: 0, maxX: 60, minY: 0, maxY: 60 },
        action: { type: 'setvariable', name: 'dropped', value: true } });
      frames[0].label = 'start';
      frames[1].label = 'next';
      frames[0].actions = [{ type: 'setvariable', name: 'started', value: true }];
      frames[1].actions = [{ type: 'setvariable', name: 'reached', value: true }];
      C.setPreloader({ style: 'bar', label: 'Bundle Load', color: '#12ab34', bg: '#001122', minDurationMs: 350, showPercent: true });
      C.refresh();
      return { comps: SC[si].components.length, pre: window.__getPreloaderSetting(), labels: [frames[0].label, frames[1].label], w: W, h: H };
    }""")
    ok('editor project configured with components, labels, actions and preloader',
       setup['comps'] == 3 and setup['pre']['style'] == 'bar' and setup['pre']['minDurationMs'] == 350
       and setup['labels'] == ['start', 'next'] and setup['w'] > 0 and setup['h'] > 0, setup)

    exported = page.evaluate("""async () => {
      const r = await window.__exportInteractiveHTML();
      return r ? {
        html: r.html, filename: r.filename, bytes: r.bytes, sceneCount: r.sceneCount,
        frameCount: r.frameCount,
        modal: document.getElementById('mb').textContent,
        modalShown: getComputedStyle(document.getElementById('modal')).display !== 'none',
        hasSave: !!document.querySelector('#mb button'),
        lastSame: window.__lastInteractiveExport === r,
        btnBound: typeof document.getElementById('exinteractive').onclick === 'function'
      } : null;
    }""")
    ok('Interactive HTML export returns self-contained bundle and shows save dialog',
       exported and exported['filename'] == 'interactive-1.html' and exported['bytes'] > 10000
       and exported['sceneCount'] >= 1 and exported['frameCount'] >= 2
       and exported['modalShown'] and exported['hasSave'] and exported['lastSame'] and exported['btnBound']
       and 'Interactive HTML5 bundle exported' in exported['modal'], exported)
    html = exported['html'] if exported else ''
    ok('bundle embeds player JS, canvas, preloader, controls, assets and scene/symbol JSON',
       html.startswith('<!doctype html>') and 'id="ava-stage"' in html and 'id="ava-components"' in html
       and 'id="ava-preloader"' in html and 'window.AvaInteractive' in html
       and 'window.AvaRuntimeAPI' in html and 'data:image/' in html
       and '"format":"flipbook"' in html and '"components":[' in html
       and '<script src=' not in html, html[:200])
    ok('bundle sanitizes title/project JSON for safe inline embedding',
       html.count('<script') == 1 and html.count('</script>') == 1 and 'javascript:' not in html)
    page.evaluate("() => { const m = document.getElementById('modal'); m.style.display = 'none'; document.getElementById('mb').innerHTML = ''; }")

    # --- Open the exported bundle as a real standalone file ---
    out_path = os.path.join(tempfile.gettempdir(), 'ava-interactive-smoke.html')
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(html)
    page2 = context.new_page()
    page2.on('pageerror', lambda e: errors2.append(str(e)))
    page2.goto('file:///' + out_path.replace('\\', '/'), wait_until='domcontentloaded')
    page2.wait_for_timeout(60)
    pre_loading = page2.evaluate("""() => {
      const pre = document.getElementById('ava-preloader');
      return { visible: getComputedStyle(pre).display !== 'none', state: pre.dataset.state,
        ready: !!(window.AvaInteractive && window.AvaInteractive.ready) };
    }""")
    ok('exported bundle shows preloader overlay while assets load',
       pre_loading['visible'] and pre_loading['state'] == 'loading' and not pre_loading['ready'], pre_loading)
    page2.wait_for_function('() => !!(window.AvaInteractive && window.AvaInteractive.ready)', timeout=15000)
    page2.wait_for_timeout(60)
    boot = page2.evaluate("""() => {
      const I = window.AvaInteractive, a = window.AvaRuntimeAPI && window.AvaRuntimeAPI;
      const pre = document.getElementById('ava-preloader');
      const proj = I.project, assets = I.assets;
      return {
        sameApi: !!a && a === I.api && a === window.AvaInteractivePlayer, api: !!a,
        help: a ? a.help().length : 0,
        readyAttr: document.getElementById('ava-interactive').getAttribute('data-ready'),
        canvas: [document.getElementById('ava-stage').width, document.getElementById('ava-stage').height],
        scenes: proj.scenes.length, firstFrameC: proj.scenes[0].frames[0].c,
        actions0: proj.scenes[0].frames[0].actions,
        actions1: proj.scenes[0].frames[1].actions,
        labels: [proj.scenes[0].frames[0].label, proj.scenes[0].frames[1].label],
        compIds: proj.scenes[0].components.map(c => c.id),
        pre: proj.preloader,
        asset0: !!(assets.scenes[0].frames[0] || '').startsWith('data:image/'),
        assetCount: (assets.scenes[0].frames || []).length,
        preResult: I.preloaderResult,
        preDisplay: getComputedStyle(pre).display, preState: pre.dataset.state,
        compDom: document.querySelectorAll('#ava-components .ava-comp').length,
        compKinds: Array.from(document.querySelectorAll('#ava-components .ava-comp')).map(e => e.dataset.compType),
        sceneOptions: document.querySelectorAll('#ava-scene option').length,
        status: document.getElementById('ava-status').textContent,
        bodyText: document.body.textContent.slice(0, 200)
      };
    }""")
    ok('exported bundle boots ready with sanitized JSON, frame assets, preloader result and API',
       boot['api'] and boot['sameApi'] and boot['help'] >= 20 and boot['readyAttr'] == 'true'
       and boot['canvas'] == [setup['w'], setup['h']] and boot['canvas'][0] > 0
       and boot['scenes'] >= 1 and boot['firstFrameC'] is None
       and boot['actions0'] and boot['actions0'][0]['type'] == 'setvariable' and boot['actions1'][0]['name'] == 'reached'
       and boot['labels'] == ['start', 'next'] and boot['compIds'] == ['btn_click', 'sld_vol', 'drag_box']
       and boot['pre']['style'] == 'bar' and boot['pre']['label'] == 'Bundle Load'
       and boot['asset0'] and boot['assetCount'] >= 2
       and boot['preResult']['success'] is True and boot['preResult']['total'] == boot['assetCount']
       and boot['preResult']['loaded'] == boot['preResult']['total'] and boot['preResult']['durationMs'] >= 300
       and boot['preDisplay'] == 'none' and boot['preState'] == 'done'
       and boot['compDom'] == 3 and boot['compKinds'] == ['button', 'slider', 'draggable']
       and boot['sceneOptions'] >= 1 and 'frame' in boot['status'], boot)

    page2.evaluate("""() => {
      window.__ev = [];
      const a = window.AvaRuntimeAPI;
      a.on('play', e => window.__ev.push('play:' + e.frame));
      a.on('frame', e => window.__ev.push('frame:' + e.frame));
      a.on('var', e => window.__ev.push('var:' + e.name));
      a.on('component', e => window.__ev.push('component:' + e.event + ':' + e.id));
    }""")

    # DOM button click
    page2.click('#ava-components [data-comp-id="btn_click"] button')
    page2.wait_for_timeout(60)
    clicked = page2.evaluate("""() => {
      const a = window.AvaRuntimeAPI;
      return { v: a.getVar('clicked'), st: a.getComponentState('btn_click'), log: a.getState().componentLog };
    }""")
    ok('clicking exported button runs its whitelisted action and updates component log',
       clicked['v'] is True and clicked['st'] and clicked['log'][-1]['type'] == 'click'
       and clicked['log'][-1]['id'] == 'btn_click', clicked)

    # DOM slider input
    page2.evaluate("""() => {
      const el = document.querySelector('#ava-components [data-slider-id="sld_vol"]');
      el.value = '8';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }""")
    page2.wait_for_timeout(60)
    slid = page2.evaluate("""() => {
      const a = window.AvaRuntimeAPI;
      return { st: a.getComponentState('sld_vol'), vol: a.getVar('vol'), adjusted: a.getVar('adjusted'),
        valueDom: document.querySelector('#ava-components [data-slider-id="sld_vol"]').value };
    }""")
    ok('moving exported slider snaps value, updates bound variable and runs action',
       abs(slid['st']['value'] - 8) < 1e-6 and slid['vol'] == 8 and slid['adjusted'] is True
       and abs(float(slid['valueDom']) - 8) < 1e-6, slid)

    # API drag/release bounds + DOM pointer drag
    drag_api = page2.evaluate("""() => {
      const a = window.AvaRuntimeAPI;
      const m = a.dragComponent('drag_box', 200, 200);
      const rel = a.releaseComponent('drag_box');
      return { m: m, rel: rel, dropped: a.getVar('dropped'), st: a.getComponentState('drag_box') };
    }""")
    ok('exported draggable API clamps to bounds and release runs action',
       drag_api['m']['x'] == 60 and drag_api['m']['y'] == 60
       and drag_api['rel']['x'] == 60 and drag_api['rel']['y'] == 60 and drag_api['dropped'] is True, drag_api)

    box = page2.locator('#ava-components [data-comp-id="drag_box"]').bounding_box()
    if box:
        sx = box['x'] + box['width'] / 2
        sy = box['y'] + box['height'] / 2
        page2.mouse.move(sx, sy)
        page2.mouse.down()
        page2.mouse.move(sx - 60, sy - 60, steps=6)
        page2.mouse.up()
        page2.wait_for_timeout(120)
    drag_dom = page2.evaluate("""() => {
      const a = window.AvaRuntimeAPI;
      return { st: a.getComponentState('drag_box'), dropped: a.getVar('dropped') };
    }""")
    ok('pointer drag on exported draggable moves it within bounds and releases',
       drag_dom['st'] and drag_dom['st']['x'] < 60 and drag_dom['st']['y'] < 60
       and drag_dom['dropped'] is True and drag_dom['st']['dragging'] is False, drag_dom)

    # API timeline/vars/actions/events
    api_res = page2.evaluate("""() => {
      const a = window.AvaRuntimeAPI;
      const out = {};
      out.help = a.help().length;
      out.pre = a.getPreloader().style;
      out.gotoLbl = a.goto('next');
      out.f1 = a.getFrame();
      out.next = a.nextFrame();
      out.prev = a.prevFrame();
      out.setVar = a.setVar('score', 42);
      out.getVar = a.getVar('score');
      out.badVar = a.setVar('bad name', 1);
      out.fnVar = a.setVar('fn', function () {});
      out.vars = a.getVars();
      out.symSet = a.setSymbolState('hero', 'play');
      out.symGet = a.getSymbolState('hero');
      out.trig = a.trigger({ type: 'setvariable', name: 'trig', value: true });
      out.badTrig = a.trigger({ type: 'eval', code: 'x' });
      out.gotoStop = a.trigger({ type: 'gotoandstop', target: 'start' });
      out.afterGotoStop = a.getFrame();
      out.playingAfterStop = a.getState().isPlaying;
      a.clickComponent('btn_click');
      out.evAfterClicks = window.__ev.slice();
      return out;
    }""")
    ok('exported API implements documented vars/symbols/trigger/goto/slider/component/state methods',
       api_res['help'] >= 20 and api_res['pre'] == 'bar' and api_res['gotoLbl'] == 1
       and api_res['next'] == 2 and api_res['prev'] == 1
       and api_res['setVar'] is True and api_res['getVar'] == 42 and api_res['badVar'] is False
       and api_res['fnVar'] is False and api_res['vars']['score'] == 42
       and api_res['symSet'] is True and api_res['symGet'] == 'play'
       and api_res['trig']['success'] is True and api_res['badTrig']['success'] is False
       and api_res['gotoStop']['success'] is True and api_res['afterGotoStop'] == 0
       and api_res['playingAfterStop'] is False, api_res)
    ok('exported API emits frame/var/component events',
       any(e.startswith('frame:') for e in api_res['evAfterClicks'])
       and any(e == 'var:score' for e in api_res['evAfterClicks'])
       and any(e.startswith('component:click:btn_click') for e in api_res['evAfterClicks']), api_res['evAfterClicks'])

    # Playback tick runs frame actions and advances frame
    page2.evaluate("() => { const a = window.AvaRuntimeAPI; a.goto('start'); a.play(); }")
    page2.wait_for_timeout(420)
    play = page2.evaluate("""() => {
      const a = window.AvaRuntimeAPI;
      const st = a.getState();
      const before = { playing: st.isPlaying, frame: st.currentFrame, reached: st.variables.reached, ev: window.__ev.slice() };
      a.pause();
      return { before: before, afterPlaying: a.getState().isPlaying,
        playBtn: document.getElementById('ava-play').textContent };
    }""")
    ok('exported timeline plays, advances frames, runs frame actions and pauses',
       play['before']['playing'] is True and play['before']['frame'] >= 1
       and play['before']['reached'] is True and play['afterPlaying'] is False
       and any(e.startswith('play:') for e in play['before']['ev'])
       and play['playBtn'] == 'Play', play)

    # Stop button and scene select exist and controls work
    page2.click('#ava-play')
    page2.wait_for_timeout(80)
    page2.click('#ava-stop')
    page2.wait_for_timeout(60)
    ctrl = page2.evaluate("""() => {
      const a = window.AvaRuntimeAPI;
      const st = a.getState();
      return { playing: st.isPlaying, status: document.getElementById('ava-status').textContent,
        frameDom: document.getElementById('ava-frame').value, sceneDom: document.getElementById('ava-scene').value };
    }""")
    ok('exported Play/Stop controls drive the runtime and mirror status/frame inputs',
       ctrl['playing'] is False and 'Paused' in ctrl['status']
       and ctrl['frameDom'] == str(page2.evaluate("() => window.AvaRuntimeAPI.getFrame()")), ctrl)

    ok('exported bundle has no page errors', not errors2, errors2)
    ok('editor page has no page errors', not errors, errors)

    failed = [c for c in checks if not c[1]]
    print('SUMMARY %d/%d passed' % (len(checks) - len(failed), len(checks)))
    browser.close()
    p.stop()
    return 0 if not failed else 1


if __name__ == '__main__':
    sys.exit(main())
