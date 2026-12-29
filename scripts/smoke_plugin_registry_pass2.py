"""Playwright smoke: Queue 55 Plugin/extension hooks + command registry.

Verifies the safe command registry, declarative macro runner, JSON plugin manifests,
reusable component presets, the Extensions & Macros side panel, legacy AvaMacroSuite
dispatch bridging, localStorage persistence across reload, and no page errors.
"""
import asyncio, json, os
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'


def ok(name, cond, detail=''):
    print(('PASS' if cond else 'FAIL') + ': ' + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond:
        raise SystemExit(1)


PLUGIN = {
    'format': 'flipbook-plugin',
    'formatVersion': 1,
    'id': 'smoke.pack',
    'name': 'Smoke Pack',
    'version': '1.2.3',
    'description': 'Smoke-test declarative plugin',
    'commands': [
        {
            'id': 'flashTwice',
            'title': 'Flash twice',
            'category': 'smoke',
            'params': [{'name': 'msg', 'type': 'string', 'default': 'smoke'}],
            'macro': [
                {'action': 'command', 'command': 'studio.flash', 'args': {'message': 'A {{msg}}'}},
                {'action': 'repeat', 'count': 2, 'steps': [
                    {'action': 'command', 'command': 'smoke.bump', 'args': {'n': 1}}
                ]}
            ]
        }
    ],
    'macros': [
        {'name': 'smoke.bumpMacro', 'description': 'Bump twice', 'steps': [
            {'action': 'command', 'command': 'smoke.bump', 'args': {'n': 2}},
            {'action': 'command', 'command': 'studio.flash', 'args': {'message': 'macro done'}}
        ]}
    ],
    'componentPresets': [
        {'id': 'button.smoke', 'title': 'Smoke button', 'component': {
            'id': 'btn_smoke', 'type': 'button', 'label': 'Smoke', 'x': 30, 'y': 30,
            'w': 100, 'h': 32, 'action': {'type': 'nextframe'}
        }}
    ]
}


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, headless=True)
        context = await browser.new_context(viewport={'width': 1400, 'height': 900})
        page = await context.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(INDEX, wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(700)

        mod = await page.evaluate("""() => ({
          v: window.AvaPlugins && window.AvaPlugins.VERSION,
          api: !!window.AvaPlugins && [
            'registerCommand','unregisterCommand','getCommand','hasCommand','listCommands','dispatch',
            'registerMacro','unregisterMacro','getMacro','listMacros','runMacro',
            'registerComponentPreset','instantiateComponent','listComponentPresets',
            'registerPlugin','unregisterPlugin','listPlugins','importPluginJSON','exportPlugin',
            'exportState','getStats','on','off'
          ].every(k => typeof window.AvaPlugins[k] === 'function'),
          alias: window.AvaCommandRegistry === window.AvaPlugins,
          dispatchFn: typeof window.__dispatchCommand === 'function',
          macroFn: typeof window.__runMacro === 'function',
          macroSuite: !!(window.AvaMacroSuite && typeof window.AvaMacroSuite.play === 'function'),
          panel: !!document.getElementById('extPanel'),
          cmdOptions: document.querySelectorAll('#extCmdSel option').length,
          presetOptions: document.querySelectorAll('#extPresetSel option').length,
          presetCount: window.AvaPlugins ? window.AvaPlugins.listComponentPresets({ source: 'builtin' }).length : 0,
          builtinCmds: window.AvaPlugins ? window.AvaPlugins.listCommands({ source: 'builtin' }).length : 0,
          stats: window.AvaPlugins ? window.AvaPlugins.getStats() : null
        })""")
        ok('plugin/command registry loaded (AvaPlugins/AvaCommandRegistry)', mod['v'] == 1 and mod['api'] and mod['alias'], mod)
        ok('global dispatch/macro hooks and legacy AvaMacroSuite present', mod['dispatchFn'] and mod['macroFn'] and mod['macroSuite'], mod)
        ok('Extensions & Macros panel rendered with built-in commands + presets', mod['panel'] and mod['cmdOptions'] >= 10 and mod['builtinCmds'] >= 10 and mod['presetCount'] >= 5 and mod['presetOptions'] >= 5, mod)

        # Register a runtime command used by plugins/macros; verify dispatch + alias + validation.
        cmd = await page.evaluate("""() => {
          window.__smokeBumps = 0;
          const reg = window.AvaPlugins;
          const r = reg.registerCommand('smoke.bump', {
            title: 'Smoke bump', category: 'smoke',
            params: [{ name: 'n', type: 'number', default: 1, min: 1, max: 5 }],
            aliases: ['smoke.b'],
            handler: (a) => { window.__smokeBumps += a.n; return { bumps: window.__smokeBumps }; }
          });
          const r2 = window.__dispatchCommand('smoke.b', { n: 1 });
          const bad = window.__dispatchCommand('smoke.bump', { n: 99 });
          const dry = window.__dispatchCommand('smoke.bump', { n: 2 }, { dryRun: true });
          return { r, r2, bad, dry, bumps: window.__smokeBumps, alias: reg.resolveCommandId('smoke.b'), list: reg.getCommand('smoke.bump') };
        }""")
        ok('registerCommand + alias dispatch + arg validation work', cmd['r']['ok'] and cmd['r2']['ok'] and cmd['r2']['result']['bumps'] == 1 and not cmd['bad']['ok'] and cmd['dry']['ok'] and cmd['bumps'] == 1 and cmd['alias'] == 'smoke.bump', cmd)

        # Built-in frame command + goto command operate on real studio state.
        studio = await page.evaluate("""() => {
          const before = frames.length;
          const add = window.__dispatchCommand('studio.newFrame', {});
          const afterAdd = frames.length;
          const go = window.__dispatchCommand('studio.gotoFrame', { frame: 1 });
          return { before, add, afterAdd, go, cur: cur.f };
        }""")
        ok('built-in studio.newFrame and studio.gotoFrame mutate studio state', studio['add']['ok'] and studio['afterAdd'] == studio['before'] + 1 and studio['go']['ok'] and studio['cur'] == 0, studio)

        # Declarative macro runner (dry run, wait clamp, repeat, errors).
        macro = await page.evaluate("""async () => {
          const reg = window.AvaPlugins;
          const regM = reg.registerMacro('smoke.direct', {
            description: 'bump plus wait',
            steps: [
              { action: 'command', command: 'smoke.bump', args: { n: 2 } },
              { action: 'wait', ms: 999999 },
              { action: 'repeat', count: 2, steps: [{ action: 'command', command: 'smoke.bump', args: { n: 1 } }] }
            ]
          });
          window.__smokeBumps = 0;
          const dry = await reg.runMacro('smoke.direct', { dryRun: true });
          const beforeBumps = window.__smokeBumps;
          const run = await window.__runMacro('smoke.direct');
          const failed = await reg.runMacro({ steps: [{ action: 'command', command: 'missing.cmd', args: {} }] });
          return { regM, dry, beforeBumps, run, bumps: window.__smokeBumps, failed };
        }""")
        ok('macro runner: dry-run has no side effects, wait clamped, repeat runs', macro['regM']['ok'] and macro['dry']['ok'] and macro['beforeBumps'] == 0 and macro['run']['ok'] and macro['run']['ran'] == 3 and macro['bumps'] == 4 and macro['run']['waited'] <= 10000, macro)
        ok('unknown macro command returns structured failure', not macro['failed']['ok'] and len(macro['failed']['errors']) >= 1, macro['failed'])

        # Legacy recorder bridge: recording picks up dispatches; play() invokes __dispatchCommand.
        legacy = await page.evaluate("""async () => {
          window.__smokeBumps = 0;
          window.AvaMacroSuite.start();
          window.__dispatchCommand('smoke.bump', { n: 1 });
          window.__dispatchCommand('smoke.bump', { n: 2 });
          const actions = window.AvaMacroSuite.stop();
          window.__smokeBumps = 0;
          await window.AvaMacroSuite.play(actions);
          return { actions, bumps: window.__smokeBumps, recording: window.AvaMacroSuite.isRecording() };
        }""")
        ok('AvaMacroSuite record/play bridges through __dispatchCommand', len(legacy['actions']) == 2 and legacy['bumps'] == 3 and not legacy['recording'], legacy)

        # Reusable component preset: add built-in preset to scene via registry command.
        comp = await page.evaluate("""() => {
          const before = (window.__componentsUI.getComponents() || []).length;
          const presetList = window.AvaPlugins.listComponentPresets();
          const res = window.__dispatchCommand('components.addPreset', { preset: 'button.play' });
          const after = (window.__componentsUI.getComponents() || []).length;
          const direct = window.AvaPlugins.instantiateComponent('slider.value', { id: 'smoke_slider' });
          return { before, presetCount: presetList.length, res, after, last: (window.__componentsUI.getComponents() || []).slice(-1)[0], direct };
        }""")
        ok('built-in component preset instantiates and adds to current scene', comp['before'] == 0 and comp['after'] == 1 and comp['res']['ok'] and comp['res']['result']['component']['type'] == 'button' and comp['last']['type'] == 'button' and comp['direct']['ok'] and comp['direct']['component']['id'] == 'smoke_slider', comp)

        # UI: Add preset to scene from the panel selector.
        await page.evaluate("""() => {
          const psel = document.getElementById('extPresetSel');
          psel.value = 'button.stop';
          document.getElementById('extPresetAdd').click();
        }""")
        await page.wait_for_timeout(100)
        ui_preset = await page.evaluate("""() => ({
          count: (window.__componentsUI.getComponents() || []).length,
          last: (window.__componentsUI.getComponents() || []).slice(-1)[0],
          status: document.getElementById('extCmdStatus').textContent
        })""")
        ok('panel Add preset to scene adds a validated second component', ui_preset['count'] == 2 and ui_preset['last']['type'] == 'button' and ui_preset['last']['label'] == 'Stop' and 'OK components.addPreset' in ui_preset['status'], ui_preset)

        # Plugin JSON registration via the UI panel; plugin command/macro/preset execute.
        plugin_result = await page.evaluate("""async (manifest) => {
          const ta = document.getElementById('extPluginJson');
          ta.value = JSON.stringify(manifest);
          document.getElementById('extPluginImport').click();
          const status = document.getElementById('extPluginStatus').textContent;
          const reg = window.AvaPlugins;
          const has = reg.hasCommand('smoke.pack.flashTwice');
          window.__smokeBumps = 0;
          const cmdRes = await window.__dispatchCommand('smoke.pack.flashTwice', { msg: 'hello' });
          const macroRes = await window.__runMacro('smoke.bumpMacro');
          const inst = reg.instantiateComponent('button.smoke');
          const onList = Array.from(document.querySelectorAll('#extCmdSel option')).some(o => o.value === 'smoke.pack.flashTwice');
          const macroList = Array.from(document.querySelectorAll('#extMacroSel option')).some(o => o.value === 'smoke.bumpMacro');
          const exp = reg.exportPlugin('smoke.pack');
          return { status, has, cmdRes, macroRes, bumps: window.__smokeBumps, inst, onList, macroList, exp, plugins: reg.listPlugins() };
        }""", PLUGIN)
        ok('plugin registered through panel UI and listed in command/macro pickers', plugin_result['has'] and plugin_result['onList'] and plugin_result['macroList'] and 'smoke.pack' in plugin_result['status'] and len(plugin_result['plugins']) == 1, plugin_result)
        ok('plugin command macro, plugin macro and preset execute', plugin_result['cmdRes']['ok'] and plugin_result['macroRes']['ok'] and plugin_result['bumps'] == 4 and plugin_result['inst']['ok'] and plugin_result['inst']['component']['label'] == 'Smoke', plugin_result)
        ok('exported plugin contains no function code and lists declarative parts', plugin_result['exp']['format'] == 'flipbook-plugin' and len(plugin_result['exp']['commands']) == 1 and len(plugin_result['exp']['macros']) == 1 and len(plugin_result['exp']['componentPresets']) == 1, plugin_result['exp'])

        # Unsafe plugin JSON rejected in UI without leaking partial registration/rollback.
        unsafe = await page.evaluate("""(manifest) => {
          const ta = document.getElementById('extPluginJson');
          ta.value = JSON.stringify(manifest);
          document.getElementById('extPluginImport').click();
          const status = document.getElementById('extPluginStatus').textContent;
          return { status, hasCmd: window.AvaPlugins.hasCommand('evil.pack.okcmd'), plugins: window.AvaPlugins.listPlugins().map(p => p.id) };
        }""", {
            'id': 'evil.pack',
            'commands': [{'id': 'okcmd', 'macro': [{'action': 'command', 'command': 'studio.flash', 'args': {'message': 'x'}}]}],
            'componentPresets': [{'id': 'button.evil', 'component': {'id': 'evil_btn', 'type': 'button', 'onclick': 'alert(1)'}}]
        })
        ok('unsafe plugin rejected with rollback and visible error', (not unsafe['hasCmd']) and 'evil.pack' not in unsafe['plugins'] and ('Invalid' in unsafe['status'] or 'error' in unsafe['status'].lower() or 'Unsafe' in unsafe['status']), unsafe)

        # UI: run a built-in command from the panel.
        await page.evaluate("""() => {
          const sel = document.getElementById('extCmdSel');
          sel.value = 'smoke.bump';
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          document.getElementById('extCmdArgs').value = '{"n":3}';
          window.__smokeBumps = 0;
          document.getElementById('extCmdRun').click();
        }""")
        await page.wait_for_timeout(100)
        ui_run = await page.evaluate("""() => ({
          status: document.getElementById('extCmdStatus').textContent,
          bumps: window.__smokeBumps,
          macroStatus: document.getElementById('extMacroStatus').textContent,
          pluginStatus: document.getElementById('extPluginStatus').textContent
        })""")
        ok('panel Run command dispatches with JSON args and reports OK', 'OK smoke.bump' in ui_run['status'] and ui_run['bumps'] == 3, ui_run)

        # UI: macro export to JSON box and re-register via JSON box.
        ui_macro = await page.evaluate("""() => {
          const sel = document.getElementById('extMacroSel');
          sel.value = 'smoke.bumpMacro';
          document.getElementById('extMacroExport').click();
          const exported = document.getElementById('extPluginJson').value;
          const obj = JSON.parse(exported);
          const reg = window.AvaPlugins;
          reg.unregisterMacro('smoke.bumpMacro');
          document.getElementById('extPluginImport').click();
          return { format: obj.format, name: obj.name, stepCount: obj.steps.length, restored: !!reg.getMacro('smoke.bumpMacro'), status: document.getElementById('extPluginStatus').textContent };
        }""")
        ok('panel exports macro JSON and re-imports it as a saved macro', ui_macro['format'] == 'flipbook-macro' and ui_macro['name'] == 'smoke.bumpMacro' and ui_macro['stepCount'] == 2 and ui_macro['restored'], ui_macro)

        # Persistence across reload (plugin + user macro + preset in localStorage).
        await page.reload(wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(600)
        persisted = await page.evaluate("""() => {
          const reg = window.AvaPlugins;
          return {
            hasPluginCmd: reg.hasCommand('smoke.pack.flashTwice'),
            macro: !!reg.getMacro('smoke.bumpMacro'),
            preset: !!reg.getComponentPreset('button.smoke'),
            plugins: reg.listPlugins().map(p => p.id),
            panel: !!document.getElementById('extPanel'),
            raw: localStorage.getItem('fb.plugins.v1') ? 'yes' : 'no'
          };
        }""")
        ok('plugin/macro/preset persist through localStorage and reload', persisted['hasPluginCmd'] and persisted['macro'] and persisted['preset'] and 'smoke.pack' in persisted['plugins'] and persisted['panel'] and persisted['raw'] == 'yes', persisted)

        # Unregister plugin after reload cleans all owned registrations.
        cleanup = await page.evaluate("""() => {
          const reg = window.AvaPlugins;
          const ok1 = reg.unregisterPlugin('smoke.pack');
          return { ok1, cmd: reg.hasCommand('smoke.pack.flashTwice'), macro: !!reg.getMacro('smoke.bumpMacro'), preset: !!reg.getComponentPreset('button.smoke'), plugins: reg.listPlugins().length };
        }""")
        ok('unregisterPlugin removes plugin-owned command, macro and preset', cleanup['ok1'] and not cleanup['cmd'] and not cleanup['macro'] and not cleanup['preset'] and cleanup['plugins'] == 0, cleanup)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0, bad[:3])
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
