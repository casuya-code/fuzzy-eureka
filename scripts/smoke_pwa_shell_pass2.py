"""Playwright smoke: Queue 56 PWA/desktop packaging + shell.

Serves the repo over localhost HTTP so the real service worker can register and precache.
Verifies manifest/build hooks, install/offline controls, offline reload via the service worker,
multi-document workspace save/new/copy/switch/delete/UI, backups + restore + pruning,
workspace export/import, automatic crash marker detection, and file:// fallback behaviour.
"""
import asyncio, functools, http.server, json, os, socketserver, threading
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
FILE_URL = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def start_server():
    handler = functools.partial(QuietHandler, directory=ROOT)
    srv = Server(('127.0.0.1', 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def ok(name, cond, detail=''):
    print(('PASS' if cond else 'FAIL') + ': ' + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond:
        raise SystemExit(1)


async def wait_boot(page, timeout=30000):
    await page.wait_for_function('() => window.__flipbookBooted === true', timeout=timeout)
    await page.wait_for_timeout(500)


async def main():
    srv, port = start_server()
    base = 'http://127.0.0.1:%d/index.html' % port
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, headless=True)
        context = await browser.new_context(viewport={'width': 1400, 'height': 950})
        page = await context.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(base, wait_until='load')
        await wait_boot(page)
        await page.wait_for_timeout(700)

        # ---- module / manifest / panel / PWA registration ----
        info = await page.evaluate("""async () => {
          const mf = document.querySelector('link[rel="manifest"]');
          let manifest = null, mfStatus = 0;
          if (mf) { const r = await fetch(mf.href); mfStatus = r.status; manifest = await r.json(); }
          return {
            shell: !!(window.AvaShell && window.AvaShell.VERSION === 1),
            apis: ['getStatus','installApp','prepareOffline','getWorkspace','saveCurrentDoc','newDoc','switchDoc','deleteDoc','backupNow','restoreBackup','exportWorkspace','importWorkspace','getRecoveryInfo','openProjectText'].every(k => typeof window.AvaShell[k] === 'function'),
            globals: ['__shellStatus','__shellInstall','__shellPrepareOffline','__shellWorkspace','__shellSaveDoc','__shellNewDoc','__shellSwitchDoc','__shellBackupNow','__shellRestoreBackup','__shellRecoveryInfo'].every(k => typeof window[k] === 'function'),
            panel: !!document.getElementById('shellPanel'),
            panelButtons: ['shellInstallBtn','shellOfflineBtn','shellRefreshBtn','shellDocSave','shellDocSaveAs','shellDocNew','shellDocOpen','shellDocDelete','shellBackupNow','shellBackupRestore','shellWsExport','shellWsImportBtn'].every(id => !!document.getElementById(id)),
            mfHref: mf && mf.getAttribute('href'),
            mfStatus, manifestName: manifest && manifest.name, manifestDisplay: manifest && manifest.display,
            manifestIcons: manifest && manifest.icons ? manifest.icons.length : 0,
            manifestHandlers: manifest && manifest.file_handlers ? manifest.file_handlers.length : 0,
            iconLink: (document.querySelector('link[rel="apple-touch-icon"]') || {}).getAttribute ? document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href') : '',
            swSupported: !!(navigator.serviceWorker)
          };
        }""")
        ok('AvaShell module, global hooks, panel and manifest link loaded',
           info['shell'] and info['apis'] and info['globals'] and info['panel'] and info['panelButtons']
           and info['mfHref'] == './manifest.webmanifest' and info['mfStatus'] == 200 and info['manifestName'] == 'Flipbook Studio'
           and info['manifestDisplay'] == 'standalone' and info['manifestIcons'] >= 3 and info['manifestHandlers'] >= 1
           and 'apple-touch-icon.png' in info['iconLink'] and info['swSupported'], info)

        await page.wait_for_function("() => window.AvaShell && window.__shellStatus && true", timeout=10000)
        await page.wait_for_timeout(1000)
        st = await page.evaluate("async () => await window.__shellStatus()")
        ok('shell reports HTTP/localhost env and service worker registered',
           st['env']['protocol'] == 'http:' and st['env']['canRegisterServiceWorker'] is True
           and st['state']['ready'] is True and st['state']['registered'] is True
           and st['state']['swError'] == '' and st['state']['docs'] == [] and st['state']['backups'] == [], st)

        await page.wait_for_function("async () => { const s = await window.__shellStatus(); return s.state.swReady === true; }", timeout=30000)
        cached = await page.evaluate("async () => await window.__shellPrepareOffline()")
        ok('Prepare offline cache via service worker caches app shell',
           cached and cached.get('ok') is True and cached.get('added', 0) >= 30 and cached.get('status', {}).get('entries', 0) >= 30, cached)
        cst = await page.evaluate("async () => await window.__shellCacheStatus()")
        ok('cache status lists versioned shell cache', cst['entries'] >= 30 and any(c['name'].startswith('flipbook-shell-') for c in cst['caches']), cst)
        panel_txt = await page.evaluate("() => document.getElementById('shellCacheLine').textContent")
        ok('panel shows offline cache + file handler capability', 'Offline shell cache:' in panel_txt and 'File handlers:' in panel_txt, panel_txt)

        # ---- real offline reload through the service worker ----
        await context.set_offline(True)
        try:
            await page.reload(wait_until='load', timeout=30000)
            await wait_boot(page)
            await page.wait_for_timeout(500)
            off = await page.evaluate("""async () => {
              const s = await window.__shellStatus();
              return { online: s['env']['online'], offline: s['state']['offline'], shell: !!window.AvaShell, booted: window.__flipbookBooted === true, title: document.title, mode: s['state']['mode'] };
            }""")
            ok('app boots offline from the precached shell after reload', off['booted'] and off['shell'] and off['online'] is False and off['offline'] is True and off['title'] == 'Flipbook Studio', off)
        finally:
            await context.set_offline(False)
        await page.wait_for_timeout(500)

        # ---- multi-document workflow (API) ----
        res_a = await page.evaluate("async () => await window.__shellSaveDoc({ new: true, name: 'Smoke Doc A' })")
        ok('saves current project as workspace document A', res_a.get('ok') is True and res_a.get('created') is True and res_a['doc']['name'] == 'Smoke Doc A' and res_a['doc']['frames'] >= 1, res_a)

        await page.evaluate("async () => await window.__dispatchCommand('studio.newFrame')")
        await page.wait_for_timeout(150)
        res_a2 = await page.evaluate("async () => await window.__shellSaveDoc({ new: false })")
        ok('updates current workspace document after an edit', res_a2.get('ok') is True and res_a2.get('created') is False and res_a2['doc']['id'] == res_a['doc']['id'] and res_a2['doc']['frames'] > res_a['doc']['frames'], res_a2)

        res_b = await page.evaluate("async () => await window.__shellSaveDoc({ new: true, name: 'Smoke Doc B' })")
        ws = await page.evaluate("async () => await window.__shellWorkspace()")
        ok('save copy creates second document and makes it active', res_b.get('ok') is True and res_b['doc']['id'] != res_a['doc']['id'] and len(ws['docs']) == 2 and ws['currentDocId'] == res_b['doc']['id'] and {d['name'] for d in ws['docs']} == {'Smoke Doc A', 'Smoke Doc B'}, {'res_b': res_b, 'ws': ws})

        res_c = await page.evaluate("async () => await window.__shellNewDoc('Smoke Doc C')")
        ws = await page.evaluate("async () => await window.__shellWorkspace()")
        ok('New doc keeps previous project and adds a blank active document', res_c.get('ok') is True and len(ws['docs']) == 3 and ws['currentDocId'] == res_c['doc']['id'] and res_c['doc']['frames'] == 1 and res_c['doc']['scenes'] == 1, {'res_c': res_c, 'ws': ws})

        sw_a = await page.evaluate("async (id) => await window.__shellSwitchDoc(id)", res_a['doc']['id'])
        after_switch = await page.evaluate("""async (id) => {
          const ws = await window.__shellWorkspace();
          const p = await packAsync();
          return { ws, frames: p.scenes[p.si || 0].frames.length, active: ws.currentDocId === id };
        }""", res_a['doc']['id'])
        ok('switch doc restores saved project content and active id', sw_a.get('ok') is True and after_switch['active'] and after_switch['frames'] == res_a2['doc']['frames'], {'sw_a': sw_a, 'after': after_switch})

        del_b = await page.evaluate("async (id) => await window.__shellDeleteDoc(id)", res_b['doc']['id'])
        ws = await page.evaluate("async () => await window.__shellWorkspace()")
        ok('delete doc removes non-active workspace document', del_b.get('ok') is True and len(ws['docs']) == 2 and all(d['id'] != res_b['doc']['id'] for d in ws['docs']), {'del': del_b, 'ws': ws})

        # ---- workspace UI actions ----
        await page.evaluate("() => { document.getElementById('shellDocName').value = 'UI Copy'; document.getElementById('shellDocSaveAs').click(); }")
        await page.wait_for_function("() => document.getElementById('shellStatus').textContent.includes('Saved new document \"UI Copy\"')", timeout=15000)
        ws = await page.evaluate("async () => await window.__shellWorkspace()")
        ok('panel Save copy creates UI-named document and refreshes selector', len(ws['docs']) == 3 and any(d['name'] == 'UI Copy' for d in ws['docs']) and ws['currentDocId'] in [d['id'] for d in ws['docs'] if d['name'] == 'UI Copy'] and await page.evaluate("() => document.querySelectorAll('#shellDocSel option').length") == 3, ws)

        doc_a_id = res_a['doc']['id']
        await page.evaluate("(id) => { document.getElementById('shellDocSel').value = id; document.getElementById('shellDocOpen').click(); }", doc_a_id)
        await page.wait_for_function("() => document.getElementById('shellStatus').textContent.includes('Opened document \"Smoke Doc A\"')", timeout=15000)
        ws = await page.evaluate("async () => await window.__shellWorkspace()")
        ok('panel Open switches to selected workspace document', ws['currentDocId'] == doc_a_id, ws)

        # ---- backups, pruning, restore ----
        backups = []
        for i in range(4):
            r = await page.evaluate("async (i) => await window.__shellBackupNow({ force: true, note: 'auto note ' + (i + 1) })", i)
            backups.append(r)
        bks = await page.evaluate("async () => await window.__shellWorkspace()")
        ok('auto/backup snapshots save and prune to newest 3', all(b.get('ok') for b in backups) and len(bks['backups']) == 3 and bks['backups'][0]['note'] == 'auto note 4' and bks['backups'][2]['note'] == 'auto note 2', {'last': backups[-1], 'backups': bks['backups']})

        # Add a frame after the newest backup, then restore it via API and verify frame count returns.
        await page.evaluate("async () => await window.__dispatchCommand('studio.newFrame')")
        await page.wait_for_timeout(150)
        before_restore = await page.evaluate("async () => { const p = await packAsync(); return p.scenes[p.si || 0].frames.length; }")
        newest = bks['backups'][0]
        rr = await page.evaluate("async (id) => await window.__shellRestoreBackup(id)", newest['id'])
        after_restore = await page.evaluate("async () => { const p = await packAsync(); return p.scenes[p.si || 0].frames.length; }")
        ok('restore backup reloads project from snapshot', rr.get('ok') is True and before_restore > newest['frames'] and after_restore == newest['frames'], {'rr': rr, 'before': before_restore, 'after': after_restore, 'backup': newest})

        await page.evaluate("() => { document.getElementById('shellBackupNote').value = 'UI backup'; document.getElementById('shellBackupNow').click(); }")
        await page.wait_for_function("() => document.getElementById('shellStatus').textContent.includes('Backup saved')", timeout=15000)
        ui_bk = await page.evaluate("""async () => ({
          txt: document.getElementById('shellStatus').textContent,
          opts: document.querySelectorAll('#shellBackupSel option').length,
          backups: (await window.__shellWorkspace()).backups
        })""")
        ok('panel Backup now saves a labeled snapshot and updates selector', 'Backup saved' in ui_bk['txt'] and ui_bk['opts'] == 3 and len(ui_bk['backups']) == 3 and ui_bk['backups'][0]['note'] == 'UI backup', ui_bk)

        # ---- workspace export/import ----
        exp = await page.evaluate("async () => await window.__shellExportWorkspace()")
        exp_ws = json.loads(exp['json']) if exp.get('ok') else None
        ok('workspace export builds flipbook-workspace archive with docs + backups',
           exp.get('ok') is True and exp_ws['format'] == 'flipbook-workspace' and exp_ws['formatVersion'] == 1 and len(exp_ws['docs']) == 3 and len(exp_ws['backups']) == 3 and exp_ws['currentId'] == doc_a_id, {'ok': exp.get('ok'), 'keys': list(exp_ws.keys()) if exp_ws else None})

        imp_ws = {'format': 'flipbook-workspace', 'formatVersion': 1, 'exportedAt': 1, 'currentId': 'imp_doc_1', 'docs': [{
            'id': 'imp_doc_1', 'name': 'Imported Doc', 'createdAt': 10, 'updatedAt': 20,
            'json': json.dumps({'v': 3, 'format': 'flipbook', 'w': 320, 'h': 240, 'si': 0, 'scenes': [{'n': 'Imported', 'frames': [{}], 'layers': [{}]}]})
        }], 'backups': []}
        imp = await page.evaluate("async (ws) => await window.__shellImportWorkspace(ws)", imp_ws)
        ws_after_imp = await page.evaluate("async () => await window.__shellWorkspace()")
        bad_imp = await page.evaluate("async () => await window.__shellImportWorkspace({ format: 'nope', formatVersion: 1, docs: [] })")
        ok('workspace import validates format, adds renamed doc, rejects bad archive',
           imp.get('ok') is True and imp['importedDocs'] == 1 and len(ws_after_imp['docs']) == 4 and any(d['name'] == 'Imported Doc' for d in ws_after_imp['docs']) and bad_imp.get('ok') is False, {'imp': imp, 'docs': ws_after_imp['docs']})

        # invalid JSON text
        bad_txt = await page.evaluate("async () => await window.__shellImportWorkspace('{not json')")
        ok('workspace import rejects invalid JSON', bad_txt.get('ok') is False and 'JSON' in bad_txt.get('error', ''), bad_txt)

        # ---- crash marker detection in a second page (first page stays alive so no pagehide) ----
        await page.evaluate("(key) => localStorage.setItem(key, JSON.stringify({bootId:'crashed_boot', start:1, clean:false, dirty:true, docId:'x'}))", 'fb.shell.session.v1')
        page2 = await context.new_page()
        errs2 = []
        page2.on('pageerror', lambda e: errs2.append(str(e)))
        await page2.goto(base, wait_until='load')
        await wait_boot(page2)
        await page2.wait_for_timeout(500)
        crash = await page2.evaluate("""async () => {
          const r = window.__shellRecoveryInfo();
          const st = await window.__shellStatus();
          const ws = await window.__shellWorkspace();
          return { crashed: r['crashed'], prevBoot: r['previous'] && r['previous']['bootId'], bootId: r['session'] && r['session']['bootId'],
                   line: document.getElementById('shellRecoveryLine').textContent, docs: ws['docs'].length, backups: ws['backups'].length };
        }""")
        ok('unclean prior session marker is reported as crash recovery with persisted workspace',
           crash['crashed'] is True and crash['prevBoot'] == 'crashed_boot' and 'unexpectedly' in crash['line'] and crash['docs'] == 4 and crash['backups'] == 3, crash)
        await page2.close()
        errs.extend(errs2)

        # UI install guidance when no prompt is available yet (does not throw).
        inst = await page.evaluate("async () => await window.__shellInstall()")
        ok('install action returns structured guidance when prompt unavailable/already installed',
           inst.get('ok') is False and inst.get('reason') in ('prompt-unavailable', 'already-standalone'), inst)

        ok('no page errors on HTTP shell flow', not errs, errs)
        await page.close()
        await context.close()

        # ---- file:// fallback flow ----
        fctx = await browser.new_context(viewport={'width': 1200, 'height': 850})
        await fctx.add_init_script("window.__desktopShell = { isDesktop: true, platform: 'win32', onOpenProject: function (cb) { window.__desktopOpenCb = cb; } };")
        fpage = await fctx.new_page()
        ferrs = []
        fpage.on('pageerror', lambda e: ferrs.append(str(e)))
        await fpage.goto(FILE_URL, wait_until='load')
        await wait_boot(fpage)
        await fpage.wait_for_timeout(600)
        fst = await fpage.evaluate("async () => { const s = await window.__shellStatus(); return { env: s['env'], state: s['state'] }; }")
        ok('file:// shell loads and reports service worker unavailable cleanly',
           fst['env']['protocol'] == 'file:' and fst['env']['canRegisterServiceWorker'] is False and fst['state']['registered'] is False and 'file://' in fst['state']['swError'], fst)
        foff = await fpage.evaluate("async () => await window.__shellPrepareOffline()")
        finst = await fpage.evaluate("async () => await window.__shellInstall()")
        ok('file:// offline/install actions return clear guidance without exceptions',
           foff.get('ok') is False and foff.get('reason') == 'file-protocol' and finst.get('ok') is False and 'file:' in finst.get('message', ''), {'offline': foff, 'install': finst})
        fdoc = await fpage.evaluate("async () => await window.__shellSaveDoc({ new: true, name: 'File Doc' })")
        fbk = await fpage.evaluate("async () => await window.__shellBackupNow({ force: true, note: 'file backup' })")
        fws = await fpage.evaluate("async () => await window.__shellWorkspace()")
        ok('file:// workspace docs + backups still work locally', fdoc.get('ok') is True and fbk.get('ok') is True and len(fws['docs']) == 1 and len(fws['backups']) == 1, {'fdoc': fdoc, 'fbk': fbk, 'fws': fws})
        # Simulated Electron preload bridge: env is flagged desktop and forwarded project text opens.
        desk = await fpage.evaluate("""async () => {
          const s = await window.__shellStatus();
          const p = await packAsync();
          p.scenes[p.si || 0].n = 'Desktop Opened';
          return { desktop: s['env']['desktop'], platform: s['env']['desktopPlatform'], envLine: document.getElementById('shellEnvLine').textContent,
                   hasCb: typeof window.__desktopOpenCb === 'function', json: JSON.stringify(p) };
        }""")
        await fpage.evaluate("(p) => window.__desktopOpenCb({ name: 'Relay.flipbook.json', text: p.json })", desk)
        await fpage.wait_for_function("() => document.getElementById('shellStatus').textContent.includes('Opened Relay.flipbook.json from the desktop file association.')", timeout=15000)
        desk_after = await fpage.evaluate("""async () => { const p = await packAsync(); const s = await window.__shellStatus(); return { name: p.scenes[p.si || 0].n, status: document.getElementById('shellStatus').textContent, envLine: document.getElementById('shellEnvLine').textContent }; }""")
        ok('desktop shell bridge is detected and opens forwarded project files',
           desk['desktop'] is True and desk['platform'] == 'win32' and desk['hasCb'] and 'desktop shell (Electron / win32)' in desk['envLine']
           and desk_after['name'] == 'Desktop Opened' and 'desktop file association' in desk_after['status'], {'desk': desk, 'after': desk_after})
        ok('no page errors on file:// shell flow', not ferrs, ferrs)
        await fctx.close()
        await browser.close()
    srv.shutdown()


if __name__ == '__main__':
    asyncio.run(main())
