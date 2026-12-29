"""Queue 42 pass 2 smoke: named layout presets, guided tour, localization, accessibility."""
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


def click_js(page, sel):
    page.evaluate("(s) => { const e = document.querySelector(s); if(e) e.click(); }", sel)


def active_phase(page):
    return page.evaluate("() => { const t = document.querySelector('.phase-tabs button[aria-selected=\\\"true\\\"]'); return t ? t.dataset.phase : null; }")


def side_hidden(page):
    return page.evaluate("() => !!document.getElementById('app').classList.contains('side-hidden')")


def layouts(page):
    return page.evaluate("() => window.__workspaceLayouts.list()")


def tour_state(page):
    return page.evaluate("() => window.__tour.state()")


def main():
    p = sync_playwright().start()
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1360, 'height': 900})
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)
    page.evaluate("""() => {
      ['fb.layout.presets','fb.layout.active','fb.layout.state','fb.layout.panelHidden','fb.tour.done','fb.onboardTip.dismissed','fb.locale'].forEach(k => localStorage.removeItem(k));
    }""")
    page.reload(wait_until='load')
    page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)
    page.wait_for_timeout(150)

    # ---------- APIs / markup ----------
    ok('workspace/tour/i18n/a11y APIs exist', page.evaluate("""() => typeof window.__workspaceLayouts === 'object'
      && typeof window.__workspaceLayouts.apply === 'function' && typeof window.__workspaceLayouts.save === 'function'
      && typeof window.__workspaceLayouts.remove === 'function' && typeof window.__workspaceLayouts.capture === 'function'
      && typeof window.__tour === 'object' && typeof window.__tour.start === 'function'
      && typeof window.__i18n === 'object' && typeof window.__i18n.setLocale === 'function'
      && typeof window.__a11yAudit === 'function'"""))
    ok('topbar has workspace/tour buttons and onboarding tip has Take tour',
       page.evaluate("""() => !!document.getElementById('workspaceBtn') && !!document.getElementById('tourBtn')
          && !!document.getElementById('onboardTipTour') && getComputedStyle(document.getElementById('onboardTip')).display === 'flex'"""))

    click_js(page, '#workspaceBtn')
    page.wait_for_timeout(100)
    ok('Workspace panel opens with preset, tour, language and audit controls',
       page.is_visible('#workspacePanel') and page.is_visible('#layoutPresetSel') and page.is_visible('#layoutPresetApply')
       and page.is_visible('#layoutPresetName') and page.is_visible('#layoutPresetSave') and page.is_visible('#layoutPresetDel')
       and page.is_visible('#layoutResetWorkspace') and page.is_visible('#workspaceTourStart') and page.is_visible('#langSel')
       and page.is_visible('#a11yAuditBtn'))
    ls = layouts(page)
    builtins = [x['name'] for x in ls if x['builtin']]
    ok('five built-in layout presets are listed and active defaults to Default',
       builtins == ['Default', 'Animation', 'Assets', 'FX / Publish', 'Canvas Focus'] and any(x['name'] == 'Default' and x['active'] for x in ls), builtins)
    ok('preset select shows built-ins + saved marker', page.evaluate("() => Array.from(document.getElementById('layoutPresetSel').options).map(o => o.value).slice(0,5).join('|')") == 'Default|Animation|Assets|FX / Publish|Canvas Focus')

    # ---------- Apply presets / sync with existing panel toggle ----------
    page.select_option('#layoutPresetSel', 'Animation')
    page.click('#layoutPresetApply')
    page.wait_for_timeout(120)
    ok('Apply Animation selects phase-motion and shows the side panel',
       active_phase(page) == 'phase-motion' and not side_hidden(page)
       and page.evaluate("() => document.getElementById('phase-motion').classList.contains('active')")
       and 'Applied layout: Animation' in page.inner_text('#workspaceStatus') and page.evaluate("() => localStorage.getItem('fb.layout.active')") == 'Animation')
    page.select_option('#layoutPresetSel', 'Canvas Focus')
    page.click('#layoutPresetApply')
    page.wait_for_timeout(120)
    ok('Apply Canvas Focus hides the side panel and sets phase-motion',
       side_hidden(page) and active_phase(page) == 'phase-motion'
       and page.evaluate("() => document.getElementById('panelBtn').textContent") == 'Show Panel')
    click_js(page, '#panelBtn')
    page.wait_for_timeout(120)
    ok('existing Panel button still toggles correctly after applying a hidden preset',
       not side_hidden(page) and page.evaluate("() => document.getElementById('panelBtn').textContent") == 'Hide Panel')
    ok('panel toggle updates stored layout state', page.evaluate("() => JSON.parse(localStorage.getItem('fb.layout.state')).panelHidden === false"))

    # ---------- Save / apply / delete user preset ----------
    click_js(page, 'button[data-phase="phase-fx"]')
    page.wait_for_timeout(100)
    page.evaluate("() => { const c = document.querySelector('details[data-card=\\\"layerFx\\\"]'); c.open = false; c.dispatchEvent(new Event('toggle')); }")
    page.wait_for_timeout(80)
    page.fill('#layoutPresetName', 'My FX Layout')
    page.click('#layoutPresetSave')
    page.wait_for_timeout(120)
    stored = page.evaluate("() => JSON.parse(localStorage.getItem('fb.layout.presets'))")
    ok('Save current stores panel/phase/card state under the typed name',
       'My FX Layout' in stored and stored['My FX Layout']['phase'] == 'phase-fx'
       and stored['My FX Layout']['panelHidden'] is False
       and stored['My FX Layout']['cards']['layerFx'] is False,
       stored)
    ls = layouts(page)
    ok('saved preset appears in the list as user preset and active',
       any(x['name'] == 'My FX Layout' and x['builtin'] is False and x['active'] for x in ls)
       and 'Saved layout preset: My FX Layout' in page.inner_text('#workspaceStatus')
       and page.input_value('#layoutPresetSel') == 'My FX Layout', ls)

    page.select_option('#layoutPresetSel', 'Animation')
    page.click('#layoutPresetApply')
    page.wait_for_timeout(100)
    page.select_option('#layoutPresetSel', 'My FX Layout')
    page.click('#layoutPresetApply')
    page.wait_for_timeout(120)
    ok('applying saved preset restores phase and card open state',
       active_phase(page) == 'phase-fx' and page.evaluate("() => document.querySelector('details[data-card=\\\"layerFx\\\"]').open") is False)

    # Built-in guards
    page.select_option('#layoutPresetSel', 'Default')
    page.click('#layoutPresetDel')
    page.wait_for_timeout(80)
    ok('deleting a built-in preset is refused', 'Built-in presets cannot be deleted' in page.inner_text('#workspaceStatus')
       and page.get_attribute('#workspaceStatus', 'data-err') == '1'
       and any(x['name'] == 'Default' for x in layouts(page)))
    page.fill('#layoutPresetName', 'Default')
    page.click('#layoutPresetSave')
    page.wait_for_timeout(80)
    ok('saving over a built-in name is refused', 'Built-in preset names are reserved' in page.inner_text('#workspaceStatus')
       and page.get_attribute('#workspaceStatus', 'data-err') == '1')
    page.fill('#layoutPresetName', '   ')
    page.click('#layoutPresetSave')
    page.wait_for_timeout(80)
    ok('saving with an empty name is refused', 'Enter a layout preset name first' in page.inner_text('#workspaceStatus')
       and page.get_attribute('#workspaceStatus', 'data-err') == '1')

    page.select_option('#layoutPresetSel', 'My FX Layout')
    page.click('#layoutPresetDel')
    page.wait_for_timeout(120)
    ok('deleting user preset removes it and falls back to Default',
       not any(x['name'] == 'My FX Layout' for x in layouts(page))
       and 'Deleted layout preset: My FX Layout' in page.inner_text('#workspaceStatus')
       and active_phase(page) == 'phase-rig' and page.input_value('#layoutPresetSel') == 'Default', layouts(page))

    # Reset layout (panel button inside workspace panel)
    page.evaluate("() => { const c = document.querySelector('details[data-card=\\\"vfx\\\"]'); c.open = false; c.dispatchEvent(new Event('toggle')); }")
    page.select_option('#layoutPresetSel', 'Canvas Focus')
    page.click('#layoutPresetApply')
    page.wait_for_timeout(100)
    page.click('#layoutResetWorkspace')
    page.wait_for_timeout(120)
    ok('Reset to Default restores shown panel, phase-rig, default card state and clears active/state',
       not side_hidden(page) and active_phase(page) == 'phase-rig'
       and page.evaluate("() => localStorage.getItem('fb.layout.active') === null && localStorage.getItem('fb.layout.state') === null")
       and page.evaluate("() => document.querySelector('details[data-card=\\\"vfx\\\"]').open") is True
       and 'Layout reset to Default' in page.inner_text('#workspaceStatus'))

    # Persistence across reload
    page.select_option('#layoutPresetSel', 'Canvas Focus')
    page.click('#layoutPresetApply')
    page.wait_for_timeout(100)
    page.reload(wait_until='load')
    page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)
    page.wait_for_timeout(150)
    ok('layout state persists across reload (hidden panel + phase-motion)',
       side_hidden(page) and active_phase(page) == 'phase-motion')
    click_js(page, '#workspaceBtn')
    page.wait_for_timeout(100)
    ok('workspace select reflects active preset after reload', page.input_value('#layoutPresetSel') == 'Canvas Focus')
    page.click('#layoutResetWorkspace')
    page.wait_for_timeout(100)

    # ---------- Guided tour ----------
    click_js(page, '#workspaceClose')
    page.wait_for_timeout(50)
    page.evaluate("() => { try{ localStorage.removeItem('fb.tour.done'); localStorage.removeItem('fb.onboardTip.dismissed'); }catch(_){} }")
    page.reload(wait_until='load')
    page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)
    page.wait_for_timeout(150)
    ok('first-run tip returns when dismissed state cleared', page.evaluate("() => getComputedStyle(document.getElementById('onboardTip')).display") == 'flex')
    click_js(page, '#onboardTipTour')
    page.wait_for_timeout(120)
    ok('Take tour hides tip, starts tour at step 1 of 6 and highlights a target',
       tour_state(page)['open'] and tour_state(page)['idx'] == 0
       and page.is_visible('#tourPanel') and page.inner_text('#tourStepLabel') == 'Step 1 of 6'
       and page.inner_text('#tourTitle') == 'Canvas & stage'
       and page.evaluate("() => getComputedStyle(document.getElementById('tourHighlight')).display") != 'none'
       and page.evaluate("() => localStorage.getItem('fb.onboardTip.dismissed')") == '1'
       and page.evaluate("() => document.getElementById('onboardTip').style.display") == 'none')
    ok('tour first step disables Back and shows Next', page.is_disabled('#tourPrev') and page.inner_text('#tourNext') == 'Next')

    page.click('#tourNext')
    page.wait_for_timeout(80)
    ok('Next advances tour to Tools step', page.inner_text('#tourTitle') == 'Tools' and page.inner_text('#tourStepLabel') == 'Step 2 of 6')
    page.click('#tourPrev')
    page.wait_for_timeout(80)
    ok('Back returns to Canvas step', page.inner_text('#tourTitle') == 'Canvas & stage' and page.inner_text('#tourStepLabel') == 'Step 1 of 6')
    page.click('#tourNext')
    page.wait_for_timeout(60)
    for _ in range(4):
        page.click('#tourNext')
        page.wait_for_timeout(60)
    ok('tour covers layers, timeline, phases and ends on Help step',
       page.inner_text('#tourTitle') == 'Help, layouts & shortcuts' and page.inner_text('#tourStepLabel') == 'Step 6 of 6'
       and page.inner_text('#tourNext') == 'Finish', page.inner_text('#tourTitle'))
    page.click('#tourNext')
    page.wait_for_timeout(120)
    ok('Finish closes tour, marks it done and reports completion',
       not page.is_visible('#tourPanel') and page.evaluate("() => localStorage.getItem('fb.tour.done')") == '1'
       and 'Tour complete' in page.inner_text('#workspaceStatus')
       and page.evaluate("() => getComputedStyle(document.getElementById('tourHighlight')).display") == 'none')
    ok('__tour.steps returns six localized step descriptors',
       len(page.evaluate("() => window.__tour.steps()")) == 6
       and [s['title'] for s in page.evaluate("() => window.__tour.steps()")][:3] == ['Canvas & stage', 'Tools', 'Layers'])

    # Restart via topbar Tour, skip
    click_js(page, '#tourBtn')
    page.wait_for_timeout(100)
    ok('Tour button restarts the tour at step 1', page.is_visible('#tourPanel') and tour_state(page)['idx'] == 0)
    page.click('#tourNext')
    page.wait_for_timeout(60)
    page.click('#tourSkip')
    page.wait_for_timeout(100)
    ok('Skip closes tour and marks it done', not page.is_visible('#tourPanel') and page.evaluate("() => localStorage.getItem('fb.tour.done')") == '1')

    # ---------- Localization (English / Español) ----------
    click_js(page, '#workspaceBtn')
    page.wait_for_timeout(80)
    ok('language selector defaults to English', page.input_value('#langSel') == 'en' and page.evaluate("() => document.documentElement.lang") == 'en')
    page.select_option('#langSel', 'es')
    page.wait_for_timeout(150)
    ok('Spanish locale updates html lang, storage and core chrome labels',
       page.evaluate("() => document.documentElement.lang") == 'es' and page.evaluate("() => localStorage.getItem('fb.locale')") == 'es'
       and page.inner_text('#psv') == 'Guardar proyecto' and page.inner_text('#svToggle') == 'Versiones'
       and page.inner_text('#manualBtn') == 'Manual' and page.inner_text('#shortcutsBtn') == 'Atajos'
       and page.inner_text('#workspaceBtn') == 'Espacio de trabajo' and page.inner_text('#tourBtn') == 'Recorrido'
       and page.inner_text('button[data-phase="phase-motion"]') == '3. Movimiento'
       and page.inner_text('#workspacePanel strong[data-i18n="workspaceTitle"]') == 'Espacio de trabajo'
       and page.inner_text('#a11yAuditBtn') == 'Ejecutar revisión de accesibilidad'
       and page.inner_text('#workspaceTourStart') == 'Iniciar recorrido guiado', page.inner_text('#psv'))
    ok('__i18n exposes locale/strings API', page.evaluate("() => window.__i18n.getLocale() === 'es' && window.__i18n.t('saveProject') === 'Guardar proyecto' && window.__i18n.available().length === 2"))
    click_js(page, '#tourBtn')
    page.wait_for_timeout(100)
    ok('tour text is localized in Spanish',
       page.inner_text('#tourTitle') == 'Lienzo y escenario' and page.inner_text('#tourStepLabel') == 'Paso 1 de 6'
       and page.inner_text('#tourPrev') == 'Atrás' and page.inner_text('#tourNext') == 'Siguiente' and page.inner_text('#tourSkip') == 'Omitir recorrido')
    page.click('#tourSkip')
    page.wait_for_timeout(80)
    page.select_option('#langSel', 'en')
    page.wait_for_timeout(150)
    ok('switching back to English restores labels and tour text',
       page.evaluate("() => document.documentElement.lang") == 'en' and page.inner_text('#psv') == 'Save project'
       and page.inner_text('#workspaceBtn') == 'Workspace' and page.inner_text('#a11yAuditBtn') == 'Run accessibility check'
       and page.inner_text('button[data-phase="phase-assets"]') == '2. Assets')
    ok('language selection persists after storage read', page.evaluate("() => localStorage.getItem('fb.locale') === 'en'"))

    # ---------- Accessibility audit ----------
    ok('skip link and focus-visible style exist', page.evaluate("""() => {
      const a = document.getElementById('fbSkipLink'); const st = document.getElementById('fbA11yCss');
      return !!a && a.getAttribute('href') === '#stage' && !!st && st.textContent.indexOf('focus-visible') >= 0;
    }"""))
    ok('tool rail, phase tabs, status bar and landmarks have accessible labels/roles', page.evaluate("""() => {
      const brush = document.querySelector('.tb[data-t="brush"]');
      const tabs = Array.from(document.querySelectorAll('.phase-tabs button[data-phase]'));
      const info = document.getElementById('info');
      const side = document.getElementById('side');
      return brush.getAttribute('aria-label') === 'Brush tool'
        && tabs.every(t => t.getAttribute('role') === 'tab' && t.getAttribute('aria-controls') === t.dataset.phase)
        && document.querySelector('.phase-tabs').getAttribute('role') === 'tablist'
        && info.getAttribute('role') === 'status' && info.getAttribute('aria-live') === 'polite'
        && side.getAttribute('aria-label') === 'Tools and panels'
        && document.querySelector('main') && document.querySelector('aside')
        && document.getElementById('tourPanel').getAttribute('role') === 'dialog'
        && document.getElementById('tourPanel').getAttribute('aria-labelledby') === 'tourTitle'
        && document.getElementById('workspacePanel').getAttribute('role') === 'region';
    }"""))
    audit = page.evaluate("() => window.__a11yAudit()")
    ok('accessibility audit reports checked controls, no issues and passes',
       audit.get('ok') is True and audit.get('checked', 0) >= 40 and audit.get('issues') == []
       and any('Main landmark' in x for x in audit.get('passes', []))
       and any('tablist' in x for x in audit.get('passes', []))
       and any('Skip-to-canvas' in x for x in audit.get('passes', []))
       and any('Focus-visible' in x for x in audit.get('passes', []))
       and any('Workspace panel' in x for x in audit.get('passes', [])), audit)
    page.click('#a11yAuditBtn')
    page.wait_for_timeout(80)
    ok('Run accessibility check displays OK result',
       'controls, 0 issues' in page.inner_text('#a11yAuditOut') and 'OK' in page.inner_text('#a11yAuditOut')
       and page.get_attribute('#a11yAuditOut', 'data-err') == '0', page.inner_text('#a11yAuditOut'))
    # skip link focus moves to main stage
    page.evaluate("() => { const a = document.getElementById('fbSkipLink'); a.click(); }")
    page.wait_for_timeout(50)
    ok('skip link focuses the canvas stage', page.evaluate("() => document.getElementById('stage').getAttribute('tabindex') === '-1' && document.activeElement === document.getElementById('stage')"))

    # ---------- API error handling ----------
    r1 = page.evaluate("() => window.__workspaceLayouts.apply('Does Not Exist')")
    ok('applying unknown preset fails visibly', r1.get('ok') is False and r1.get('error') == 'not-found'
       and page.get_attribute('#workspaceStatus', 'data-err') == '1')
    r2 = page.evaluate("() => window.__workspaceLayouts.save('')")
    r3 = page.evaluate("() => window.__workspaceLayouts.save('Default')")
    r4 = page.evaluate("() => window.__workspaceLayouts.remove('Default')")
    ok('API preset guards match UI', not r2.get('ok') and r2.get('error') == 'empty-name'
       and not r3.get('ok') and r3.get('error') == 'builtin-name'
       and not r4.get('ok') and r4.get('error') == 'builtin')

    # Close workspace panel and leave defaults
    click_js(page, '#workspaceClose')
    page.wait_for_timeout(60)
    ok('workspace Close hides panel and updates aria-expanded',
       not page.is_visible('#workspacePanel') and page.get_attribute('#workspaceBtn', 'aria-expanded') == 'false')
    page.evaluate("() => window.__workspaceLayouts.reset()")
    page.wait_for_timeout(80)

    ok('no page errors', not errors, errors)
    failed = [c for c in checks if not c[1]]
    print('SUMMARY %d/%d passed' % (len(checks) - len(failed), len(checks)))
    browser.close()
    p.stop()
    return 0 if not failed else 1


if __name__ == '__main__':
    sys.exit(main())