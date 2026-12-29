"""Queue 41 pass 2 smoke: shortcut tool rebinding, conflict warnings, profile export/import."""
import json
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


def stored(page):
    return page.evaluate("() => JSON.parse(localStorage.getItem('fb.shortcuts') || '{}')")


def conflicts(page):
    return page.evaluate("() => window.__shortcutConflicts()")


def bind_shortcut(page, sid, key):
    page.click('.scBind[data-id="%s"]' % sid)
    page.wait_for_timeout(30)
    page.keyboard.press(key)
    page.wait_for_timeout(80)


def main():
    p = sync_playwright().start()
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1360, 'height': 900}, accept_downloads=True)
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)
    page.evaluate("() => { try{ localStorage.removeItem('fb.shortcuts'); }catch(_){} }")

    # Use the Walk Cycle starter for 8 frames so frame-nav bindings are observable.
    page.evaluate("() => window.__starterTemplates.walk()")
    page.wait_for_timeout(150)

    ok('shortcut APIs exist', page.evaluate("""() => typeof window.__exportShortcutProfile === 'function'
      && typeof window.__importShortcutProfile === 'function'
      && typeof window.__shortcutConflicts === 'function'
      && typeof window.__renderShortcutsPanel === 'function'"""))

    page.evaluate("() => document.getElementById('shortcutsBtn').click()")
    page.wait_for_timeout(100)
    ok('Shortcuts panel opens with export/import/reset controls and status line',
       page.is_visible('#shortcutsPanel') and page.is_visible('#shortcutsExport') and page.is_visible('#shortcutsImportBtn')
       and page.is_visible('#shortcutsReset') and page.is_visible('#shortcutsStatus'))
    ok('Tool shortcuts are now rendered as rebindable buttons', page.locator('#shortcutsList .scBind').count() == 12 + 19, page.locator('#shortcutsList .scBind').count())
    ok('Default profile has no conflicts', len(conflicts(page)) == 0, conflicts(page))
    ok('Default tool labels are shown on the tool rail',
       page.inner_text('.tb[data-t="brush"] i') == 'B' and page.inner_text('.tb[data-t="vec"] i') == 'V'
       and page.inner_text('.tb[data-t="line"] i') == 'L')

    # Escape cancels a pending rebind.
    page.click('.scBind[data-id="nextFrame"]')
    page.wait_for_timeout(30)
    page.keyboard.press('Escape')
    page.wait_for_timeout(60)
    ok('Escape cancels rebinding without changing the binding',
       'Rebinding cancelled' in page.inner_text('#shortcutsStatus') and page.inner_text('.scBind[data-id="nextFrame"]') == 'Right' and stored(page) == {})

    # Conflict warning: bind Next frame to L (Line tool default).
    bind_shortcut(page, 'nextFrame', 'l')
    ok('Binding an action onto a tool key stores override and says Right->L',
       stored(page).get('nextFrame', {}).get('key') == 'l' and page.inner_text('.scBind[data-id="nextFrame"]') == 'L', stored(page))
    c = conflicts(page)
    ok('Conflict between action and tool is reported', len(c) == 1 and set(c[0]['ids']) == {'nextFrame', 'tool:line'}, c)
    ok('Conflict banner and row markers appear in the panel',
       page.locator('#shortcutsConflict').count() == 1 and page.get_attribute('#shortcutsConflict', 'data-count') == '1'
       and 'Next frame' in page.inner_text('#shortcutsConflict') and 'Tool: Line' in page.inner_text('#shortcutsConflict')
       and page.locator('.scRow.scConflict').count() == 2)
    ok('conflict warning status is shown on rebind', 'conflict warning' in page.inner_text('#shortcutsStatus'), page.inner_text('#shortcutsStatus'))
    # Action still wins over tool for a shared key.
    page.evaluate("() => { cur.f = 0; try{ setTool('vec'); }catch(_){} }")
    page.keyboard.press('l')
    page.wait_for_timeout(80)
    ok('bound action key still navigates frames', page.evaluate("() => cur.f") == 1, page.evaluate("() => cur.f"))
    page.click('#shortcutsReset')
    page.wait_for_timeout(100)
    ok('Reset defaults clears action override and conflicts',
       stored(page) == {} and len(conflicts(page)) == 0 and page.inner_text('.scBind[data-id="nextFrame"]') == 'Right'
       and 'reset to defaults' in page.inner_text('#shortcutsStatus'))

    # Tool rebind: Brush -> K conflicts with Ink default K.
    bind_shortcut(page, 'tool:brush', 'k')
    ok('Tool binding is stored and rail label updates to K',
       stored(page).get('tool:brush', {}).get('key') == 'k' and page.inner_text('.tb[data-t="brush"] i') == 'K', stored(page))
    c = conflicts(page)
    ok('Tool/tool conflict is reported in panel', len(c) == 1 and set(c[0]['ids']) == {'tool:brush', 'tool:ink'}
       and page.get_attribute('#shortcutsConflict', 'data-count') == '1', c)
    # Pressing K now activates the first matching tool in TOOLS order (Brush before Ink).
    page.evaluate("() => { try{ setTool('vec'); }catch(_){} }")
    page.keyboard.press('k')
    page.wait_for_timeout(100)
    ok('custom tool key activates the rebound tool', page.evaluate("() => typeof tool !== 'undefined' ? tool : document.querySelector('.tb.on').dataset.t") == 'brush', page.evaluate("() => typeof tool !== 'undefined' ? tool : document.querySelector('.tb.on').dataset.t"))
    page.click('#shortcutsReset')
    page.wait_for_timeout(100)
    ok('Reset restores tool rail labels and clears tool conflict',
       stored(page) == {} and len(conflicts(page)) == 0 and page.inner_text('.tb[data-t="brush"] i') == 'B')

    # Create a valid non-conflicting custom profile: Next= L, Line= W, Brush= K, Ink= F.
    bind_shortcut(page, 'tool:line', 'w')
    bind_shortcut(page, 'tool:brush', 'k')
    bind_shortcut(page, 'tool:ink', 'f')
    bind_shortcut(page, 'nextFrame', 'l')
    ok('valid custom profile has no conflicts',
       len(conflicts(page)) == 0 and page.inner_text('.tb[data-t="line"] i') == 'W'
       and page.inner_text('.tb[data-t="brush"] i') == 'K' and page.inner_text('.tb[data-t="ink"] i') == 'F'
       and page.inner_text('.scBind[data-id="nextFrame"]') == 'L', conflicts(page))
    page.evaluate("() => { try{ setTool('vec'); }catch(_){} }")
    page.keyboard.press('w')
    page.wait_for_timeout(80)
    tool_after_w = page.evaluate("() => typeof tool !== 'undefined' ? tool : document.querySelector('.tb.on').dataset.t")
    page.keyboard.press('f')
    page.wait_for_timeout(80)
    tool_after_f = page.evaluate("() => typeof tool !== 'undefined' ? tool : document.querySelector('.tb.on').dataset.t")
    ok('pressing rebound Line and Ink keys selects those tools', tool_after_w == 'line' and tool_after_f == 'ink', (tool_after_w, tool_after_f))

    with page.expect_download(timeout=15000) as dl_info:
        page.click('#shortcutsExport')
    dl = dl_info.value
    exp_path = os.path.join(os.environ.get('TEMP', ROOT), 'smoke_shortcuts_profile.json')
    dl.save_as(exp_path)
    profile = json.load(open(exp_path, encoding='utf-8'))
    ok('Export downloads flipbook-shortcuts.json with format/version and actions+tools maps',
       dl.suggested_filename == 'flipbook-shortcuts.json' and profile.get('format') == 'flipbook-shortcuts' and profile.get('version') == 1
       and isinstance(profile.get('actions'), dict) and isinstance(profile.get('tools'), dict) and isinstance(profile.get('shortcuts'), dict),
       {k: profile.get(k) for k in ('format', 'version')})
    ok('exported profile records custom action and tool bindings',
       profile['actions']['nextFrame']['key'] == 'l'
       and profile['tools']['line']['key'] == 'w' and profile['tools']['brush']['key'] == 'k' and profile['tools']['ink']['key'] == 'f'
       and profile['overrides'].get('tool:brush', {}).get('key') == 'k', (profile.get('actions', {}).get('nextFrame'), profile.get('tools', {}).get('line')))
    ok('export status is reported', 'Exported shortcut profile' in page.inner_text('#shortcutsStatus'), page.inner_text('#shortcutsStatus'))

    # Reset then import through the real file input -> custom bindings return.
    page.click('#shortcutsReset')
    page.wait_for_timeout(100)
    ok('reset before import returns defaults', stored(page) == {} and page.inner_text('.tb[data-t="brush"] i') == 'B')
    page.set_input_files('#shortcutsImportFile', {'name': 'flipbook-shortcuts.json', 'mimeType': 'application/json', 'buffer': json.dumps(profile).encode('utf-8')})
    page.wait_for_function("() => document.getElementById('shortcutsStatus').textContent.indexOf('Imported shortcut profile') === 0", timeout=10000)
    ok('Import applies custom tool keys and action key to storage and UI',
       stored(page).get('nextFrame', {}).get('key') == 'l' and stored(page).get('tool:brush', {}).get('key') == 'k'
       and page.inner_text('.tb[data-t="line"] i') == 'W' and page.inner_text('.tb[data-t="brush"] i') == 'K'
       and page.inner_text('.scBind[data-id="nextFrame"]') == 'L', stored(page))
    ok('import status reports changed count', '4 changed' in page.inner_text('#shortcutsStatus'), page.inner_text('#shortcutsStatus'))
    c = conflicts(page)
    ok('imported profile is conflict-free', len(c) == 0, c)
    page.evaluate("() => { cur.f = 0; try{ setTool('vec'); }catch(_){} }")
    page.keyboard.press('l')
    page.wait_for_timeout(80)
    ok('imported action binding works from keyboard', page.evaluate("() => cur.f") == 1, page.evaluate("() => cur.f"))
    page.keyboard.press('w')
    page.wait_for_timeout(80)
    ok('imported tool binding works from keyboard', page.evaluate("() => typeof tool !== 'undefined' ? tool : document.querySelector('.tb.on').dataset.t") == 'line')

    # Import an object with one invalid entry and one conflicting entry.
    res = page.evaluate("""() => window.__importShortcutProfile({
      format: 'flipbook-shortcuts', version: 1,
      tools: { vec: { key: 'escape' }, move: { key: 'v' } }
    })""")
    c = conflicts(page)
    ok('Import skips invalid binding and reports it', res.get('ok') and res.get('skipped') == 1 and res.get('changed') == 1 and len(c) == 1 and set(c[0]['ids']) == {'tool:vec', 'tool:move'}, (res, c))
    ok('skipped/conflict import message and banner are visible',
       '1 skipped' in page.inner_text('#shortcutsStatus') and 'conflict warning' in page.inner_text('#shortcutsStatus')
       and page.get_attribute('#shortcutsConflict', 'data-count') == '1' and page.inner_text('#shortcutsStatus').find('Imported') >= 0,
       page.inner_text('#shortcutsStatus'))
    ok('invalid binding was not stored', stored(page).get('tool:vec', {}).get('key') != 'escape' and stored(page).get('tool:move', {}).get('key') == 'v', stored(page))

    # Invalid inputs fail cleanly and keep current shortcuts.
    before = stored(page)
    r1 = page.evaluate("() => window.__importShortcutProfile('not json')")
    ok('invalid JSON profile rejected with visible error', r1.get('error') == 'invalid-json' and page.get_attribute('#shortcutsStatus', 'data-err') == '1', r1)
    r2 = page.evaluate("() => window.__importShortcutProfile({format:'other', version:1})")
    ok('non-profile object rejected', r2.get('error') == 'invalid-profile' and page.get_attribute('#shortcutsStatus', 'data-err') == '1' and stored(page) == before, r2)
    r3 = page.evaluate("() => window.__importShortcutProfile({format:'flipbook-shortcuts', version:1, tools:{brush:{key:'nope-long-key'}}})")
    ok('profile with only invalid bindings rejected', r3.get('error') == 'no-valid-bindings' and stored(page) == before, r3)
    r4 = page.evaluate("() => window.__importShortcutProfile({format:'flipbook-shortcuts', version:99, shortcuts:{}})")
    ok('unsupported profile version rejected', r4.get('error') == 'unsupported-version' and stored(page) == before, r4)

    # Empty profile clears overrides back to defaults.
    r5 = page.evaluate("() => window.__importShortcutProfile({format:'flipbook-shortcuts', version:1, shortcuts:{}})")
    ok('empty profile restores all defaults', r5.get('ok') and stored(page) == {} and len(conflicts(page)) == 0
       and page.inner_text('.tb[data-t="brush"] i') == 'B' and '0 changed' in page.inner_text('#shortcutsStatus'), (r5, stored(page)))

    # Closing panel and reopening keeps status/history usable.
    page.click('#shortcutsClose')
    page.wait_for_timeout(60)
    ok('Close button hides shortcuts panel', not page.is_visible('#shortcutsPanel'))
    page.evaluate("() => document.getElementById('shortcutsBtn').click()")
    page.wait_for_timeout(80)
    ok('reopened panel still renders all rebindable rows', page.is_visible('#shortcutsPanel') and page.locator('#shortcutsList .scBind').count() == 31)

    ok('no page errors', not errors, errors)
    failed = [c for c in checks if not c[1]]
    print('SUMMARY %d/%d passed' % (len(checks) - len(failed), len(checks)))
    browser.close()
    p.stop()
    return 0 if not failed else 1


if __name__ == '__main__':
    sys.exit(main())