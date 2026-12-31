"""Playwright smoke: Queue 57 closure surfaces not covered elsewhere.

Verifies the manual opens at the closure version and searches the queue 57 entry,
the AI panel answers a local knowledge-base question and explains PWA/workspace/shell,
Director Coach loads its offline sample plan, and a minimal procedural scene-script
JSON opens as a read-only preview with its dock (and a normal New clears the guard).
"""
import asyncio, json, os
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
FILE_URL = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')


def ok(name, cond, detail=''):
    print(('PASS' if cond else 'FAIL') + ': ' + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond:
        raise SystemExit(1)


async def wait_boot(page, timeout=30000):
    await page.wait_for_function('() => window.__flipbookBooted === true', timeout=timeout)
    await page.wait_for_timeout(500)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, headless=True)
        ctx = await browser.new_context(viewport={'width': 1400, 'height': 950})
        page = await ctx.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(FILE_URL, wait_until='load')
        await wait_boot(page)

        # ---- manual opens at closure version and searches queue 57 ----
        await page.evaluate("() => document.getElementById('manualBtn').click()")
        await page.wait_for_selector('.manual-wrap .manual-section', timeout=10000)
        man = await page.evaluate("""() => {
          const wrap = document.querySelector('.manual-wrap');
          return {
            version: wrap.querySelector('.manual-sub b').textContent,
            count: wrap.querySelector('.manual-count').textContent,
            sections: wrap.querySelectorAll('.manual-section').length,
            items: wrap.querySelectorAll('.manual-item').length,
            queue56: [...wrap.querySelectorAll('.manual-item b')].some(b => b.textContent.includes('App shell, PWA install, workspace documents and crash backups (queue 56)'))
          };
        }""")
        ok('manual opens with queue 56 and a full section/item list',
           man['version'] == '2026-12-31.233' and man['sections'] >= 6 and man['items'] >= 332 and man['queue56'], man)
        await page.fill('.manual-search', 'queue 57')
        await page.wait_for_function("() => document.querySelector('.manual-count').textContent.includes('1 item')", timeout=5000)
        hit = await page.evaluate("""() => ({
          count: document.querySelector('.manual-count').textContent,
          title: document.querySelector('.manual-item b').textContent,
          desc: document.querySelector('.manual-item span').textContent,
          marks: document.querySelectorAll('.manual-hit').length,
          sections: document.querySelectorAll('.manual-section').length
        })""")
        ok('manual search finds the queue 57 closure audit section',
           '1 item' in hit['count'] and 'Test/manual closure' in hit['title'] and 'queue 57' in hit['desc'].lower()
           and 'closure_audit.js' in hit['desc'] and hit['marks'] >= 1 and hit['sections'] <= 2, hit)
        await page.evaluate("() => document.querySelector('.manual-wrap')?.remove()")

        # ---- AI panel local fallback answer from refreshed KB ----
        await page.evaluate("() => document.getElementById('aiBtn').click()")
        await page.wait_for_function("() => document.getElementById('aiPanel').classList.contains('show')", timeout=5000)
        await page.fill('#aiIn', 'pwa install workspace offline cache desktop shell')
        await page.evaluate("() => document.getElementById('aiSend').click()")
        await page.wait_for_function("""() => {
          const rows = [...document.querySelectorAll('#aiLog .aiMsg.bot .ai-bubble')];
          return rows.some(b => /PWA\\/desktop shell \\(queue 56\\)/.test(b.textContent) && /AvaShell/.test(b.textContent));
        }""", timeout=15000)
        ai = await page.evaluate("""() => {
          const rows = [...document.querySelectorAll('#aiLog .aiMsg.bot .ai-bubble')];
          const hit = rows.find(b => /PWA\\/desktop shell \\(queue 56\\)/.test(b.textContent)) || rows[rows.length - 1];
          return { text: hit.textContent, rows: rows.length, hasInputActions: !!hit.querySelector('.ai-act') };
        }""")
        ok('AI panel answers PWA/workspace/desktop-shell question from local KB fallback',
           'AvaShell' in ai['text'] and 'flipbook-shell' in ai['text'] and 'Electron' in ai['text']
           and 'local assistant' in ai['text'].lower() and ai['rows'] >= 2, ai)
        # ---- AI providers panel + rich table/diagram rendering hooks ----
        prov = await page.evaluate("""() => {
          const hasRouter = !!(window.AvaAIRouter && window.AvaAIRouter.routeChat && window.AvaAIRouter.discoverAll);
          const hasPrompts = !!(window.AvaAIPrompts && window.AvaAIPrompts.PROJECT_KNOWLEDGE && window.AvaAIPrompts.DIRECTOR_SYSTEM_PROMPT);
          const btn = document.getElementById('aiProvidersBtn');
          if (btn) btn.click();
          const panel = document.getElementById('aiProvidersPanel');
          const rows = panel ? [...panel.querySelectorAll('.ai-prov-row')] : [];
          const ids = rows.map(r => r.dataset.provider);
          const addBtn = document.getElementById('aiProvAddCustom');
          if (addBtn) addBtn.click();
          const draftRows = panel ? panel.querySelectorAll('.ai-prov-row.draft').length : 0;
          const status = document.getElementById('aiProvStatus')?.textContent || '';
          return {
            hasRouter, hasPrompts, panelOpen: !!(panel && getComputedStyle(panel).display !== 'none'),
            ids, draftRows, status,
            hasPrefSelect: !!document.getElementById('aiProvModelSel'),
            hasDiscoverAll: !!document.getElementById('aiProvDiscoverAll'),
            hasClear: !!document.getElementById('aiProvClear')
          };
        }""")
        ok('AI providers panel lists all five built-in providers plus custom endpoint draft',
           prov['hasRouter'] and prov['hasPrompts'] and prov['panelOpen']
           and prov['ids'][:5] == ['groq', 'google', 'openrouter', 'alibaba', 'opencode']
           and prov['draftRows'] == 1 and prov['hasPrefSelect'] and prov['hasDiscoverAll'] and prov['hasClear']
           and len(prov['status']) > 0, prov)
        await page.evaluate("() => document.getElementById('aiProvClose').click()")

        ui = await page.evaluate("""() => {
          const cs = id => getComputedStyle(document.getElementById(id));
          const ai = cs('aiPanel'), dir = cs('directorPanel');
          return {
            aiRadius: ai.borderRadius, dirRadius: dir.borderRadius,
            aiShadow: ai.boxShadow, dirShadow: dir.boxShadow,
            aiBg: ai.backgroundImage, dirBg: dir.backgroundImage,
            aiW: document.getElementById('aiPanel').getBoundingClientRect().width,
            actionsSticky: getComputedStyle(document.querySelector('.director-actions')).position,
            chipsRadius: getComputedStyle(document.querySelector('#aiChips button')).borderRadius,
            composerRadius: getComputedStyle(document.querySelector('.ai-composer')).borderRadius
          };
        }""")
        ok('AI Assistant and Director Coach panels use the refreshed shared UI styling',
           ui['aiRadius'] == '20px' and ui['dirRadius'] == '20px'
           and 'gradient' in ui['aiBg'] and 'gradient' in ui['dirBg']
           and len(ui['aiShadow']) > 10 and len(ui['dirShadow']) > 10
           and ui['actionsSticky'] == 'sticky' and ui['chipsRadius'] == '999px'
           and ui['composerRadius'] == '14px' and ui['aiW'] > 400, ui)

        rich = await page.evaluate("""() => {
          const md = 'Intro\\n\\n| Model | Free | Context |\\n|---|---|---|\\n| llama-3.3-70b | yes | 128k |\\n| gemini-2.5-flash | yes | 1M |\\n\\n```mermaid\\ngraph TD; A-->B;\\n```\\n\\n<svg viewBox="0 0 10 10" onload="alert(1)"><script>alert(1)</script><rect width="10" height="10"/></svg>';
          const host = document.createElement('div');
          host.innerHTML = window.__aiRenderRich(md);
          document.body.appendChild(host);
          const wrap = host.querySelector('.ai-table-wrap');
          const diag = host.querySelector('.ai-diagram');
          const svg = host.querySelector('svg');
          const cs = wrap ? getComputedStyle(wrap) : null;
          const out = {
            tableRows: host.querySelectorAll('.ai-table tbody tr').length,
            tableHead: host.querySelectorAll('.ai-table thead th').length,
            wrapOverflowX: cs ? cs.overflowX : '',
            tableWraps: wrap ? wrap.scrollWidth >= wrap.clientWidth : false,
            diagramCount: host.querySelectorAll('.ai-diagram').length,
            hasMermaidPre: !!host.querySelector('.ai-diagram-pre'),
            svgPresent: !!svg,
            svgWidthPct: svg ? getComputedStyle(svg).maxWidth : '',
            svgFits: svg ? (svg.getBoundingClientRect().width > 0 && svg.getBoundingClientRect().width <= svg.parentElement.getBoundingClientRect().width + 1) : false,
            svgHeightAuto: svg ? (svg.getAttribute('height') === null && getComputedStyle(svg).height !== '0px') : false,
            svgHasOnload: svg ? svg.hasAttribute('onload') : true,
            svgHasScript: !!(svg && svg.querySelector('script')),
            html: host.innerHTML.slice(0, 160)
          };
          host.remove();
          return out;
        }""")
        ok('renderRich outputs scrollable tables and responsive sanitized diagram containers',
           rich['tableRows'] == 2 and rich['tableHead'] == 3 and rich['wrapOverflowX'] in ('auto', 'scroll')
           and rich['diagramCount'] == 2 and rich['hasMermaidPre'] and rich['svgPresent']
           and rich['svgWidthPct'] == '100%' and rich['svgFits'] and rich['svgHeightAuto']
           and rich['svgHasOnload'] is False and rich['svgHasScript'] is False, rich)
        await page.evaluate("() => document.getElementById('aiClose').click()")

        # ---- Director Coach offline sample plan ----
        await page.evaluate("() => document.getElementById('directorBtn').click()")
        await page.wait_for_function("() => document.getElementById('directorPanel').classList.contains('show')", timeout=5000)
        await page.evaluate("() => document.getElementById('directorSample').click()")
        await page.wait_for_function("() => document.querySelectorAll('#directorSteps li').length > 0", timeout=5000)
        director = await page.evaluate("""() => ({
          open: document.getElementById('directorPanel').classList.contains('show'),
          steps: document.querySelectorAll('#directorSteps li').length,
          status: document.getElementById('directorStatus').textContent,
          progress: document.getElementById('directorProgressLabel').textContent,
          notes: document.getElementById('directorNotes').textContent,
          idea: document.getElementById('directorIdea').value
        })""")
        ok('Director Coach loads the offline sample plan with steps and progress',
           director['open'] and director['steps'] >= 3 and 'Sample plan' in director['status'] and len(director['progress']) > 0
           and 'Scene score' in director['notes'], director)
        await page.evaluate("() => document.getElementById('directorClose').click()")

        # ---- procedural scene-script JSON opens via the shell text helper ----
        spec = {
            'project_id': 'closure_proc', 'total_steps': 8, 'fps': 8,
            'stage': {'width': 320, 'height': 240},
            'acts': [{'n': 1, 'name': 'One', 'start': 0, 'end': 4}, {'n': 2, 'name': 'Two', 'start': 4, 'end': 8}],
            'captions': [[0, 'Closure preview']], 'follower_keyframes': [[0, 1], [8, 10]]
        }
        opened = await page.evaluate("async (spec) => await window.__shellOpenText(JSON.stringify(spec), 'closure-spec.json')", spec)
        await page.wait_for_function("() => window._sceneIsProcedural && window._sceneIsProcedural() === true", timeout=10000)
        proc = await page.evaluate("""() => ({
          procedural: window._sceneIsProcedural(),
          dock: !!document.getElementById('viralDock'),
          dockActs: document.querySelectorAll('#viralDock [data-act], #viralDock button').length,
          strip: !!document.getElementById('viralStrip'),
          frames: frames.length,
          scene: SC[si].n,
          fps: SC[si].fps,
          blocked: window.__procBlock(),
          info: document.getElementById('info').textContent
        })""")
        ok('procedural scene-script JSON opens as read-only preview with dock and strip',
           opened.get('ok') is True and proc['procedural'] is True and proc['dock'] is True and proc['strip'] is True
           and proc['frames'] == 8 and proc['scene'] == 'closure_proc' and proc['fps'] == 8 and proc['blocked'] is True, proc)

        # New (double-click arm) returns to a drawable project and removes the procedural guard.
        await page.evaluate("""() => new Promise(resolve => {
          const b = document.getElementById('nw');
          b.click();
          setTimeout(() => { b.click(); setTimeout(resolve, 400); }, 120);
        })""")
        await page.wait_for_function("() => window._sceneIsProcedural && window._sceneIsProcedural() === false", timeout=10000)
        await page.wait_for_function("() => { const d = document.getElementById('viralDock'); return !d || d.style.display === 'none' || !document.getElementById('app').classList.contains('viral-dock-on'); }", timeout=5000)
        after = await page.evaluate("() => { const d = document.getElementById('viralDock'); return { procedural: window._sceneIsProcedural(), frames: frames.length, dockVisible: !!(d && d.style.display !== 'none' && getComputedStyle(d).display !== 'none'), appDockClass: document.getElementById('app').classList.contains('viral-dock-on') }; }")
        ok('New clears procedural read-only mode and hides the scene-script dock',
           after['procedural'] is False and after['frames'] == 1 and after['dockVisible'] is False and after['appDockClass'] is False, after)

        # ---- saved provider key drives the auto-routing mode pill after reload ----
        await page.evaluate("""() => {
          const R = window.AvaAIRouter;
          let cfg = R.createDefaultConfig();
          cfg = R.setProviderKey(cfg, 'groq', 'gsk_smoke_fake_key');
          cfg.providers.groq.discoveredAt = Date.now();
          cfg.providers.groq.models = [{ id: 'llama-3.3-70b-versatile', free: true, score: 60 }];
          R.saveConfig(cfg);
        }""")
        await page.reload(wait_until='load')
        await wait_boot(page)
        await page.evaluate("() => document.getElementById('aiBtn').click()")
        await page.wait_for_function("() => document.getElementById('aiPanel').classList.contains('show')", timeout=5000)
        pill = await page.evaluate("() => ({ text: document.querySelector('#aiPanel .ai-mode-pill')?.textContent || '', hasProvidersBtn: !!document.getElementById('aiProvidersBtn') })")
        ok('configured provider keys show auto-routing mode pill in the AI footer',
           'Auto' in pill['text'] and '1 provider' in pill['text'] and pill['hasProvidersBtn'], pill)
        await page.evaluate("() => { try { localStorage.removeItem('flipbook.ai.providers.v1'); localStorage.removeItem('flipbook.ai.health.v1'); } catch(e) {} }")
        await page.evaluate("() => document.getElementById('aiClose').click()")

        ok('no page errors on manual/AI/Director/procedural closure flow', not errs, errs)
        await ctx.close()
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
