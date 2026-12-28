"""Recovery snapshot / version history smoke.

Exercises the browser-local version history through the app's real UI/API:
- opening the Versions panel and "Snapshot now"
- metadata (scene, frames, scenes, size, note) and newest-first ordering
- recovering a snapshot and automatic pre-recover safety snapshot
- per-snapshot delete, clear-all, legacy snapshot compatibility
- 10-snapshot retention pruning
- quota retry after pruning and non-destructive failure when a snapshot cannot fit
"""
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


def build_fixture():
    return {
        'v': 3, 'format': 'flipbook', 'tlv': 1, 'w': 64, 'h': 48, 'si': 0,
        'poses': [], 'props': [], 'flashes': [],
        'scenes': [{
            'n': 'RecoveryScene', 'bg': '#ffffff', 'fps': 10,
            'LM': [{'n': 'Ink', 'v': True, 'o': 1, 'type': 'raster', 'blend': 'source-over'}],
            'frames': [{'h': 1, 'c': [''], 'rig': {}, 'v': {}} for _ in range(10)],
            'layerTimeline': {}, 'cam': [], 'cameraTimeline': [], 'fx': [], 'flashes': [], 'caps': [],
            'tk': {}, 'up': {}, 'mouth': [None, None, None, None], 'ref': None,
            'au': '', 'auD': '', 'au2': '', 'au2D': '', 'au3': '', 'au3D': ''
        }]
    }


def state(page):
    return page.evaluate("() => ({name: SC[0] && SC[0].n, bg: SC[0] && SC[0].bg, label: (frames[0] && frames[0].label) || '', n: frames.length})")


def history(page):
    return page.evaluate("() => window.__versionHistory()")


def main():
    p = sync_playwright().start()
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1360, 'height': 860}, accept_downloads=True)
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)
    page.set_input_files('#pif', {'name': 'versions.flipbook.json', 'mimeType': 'application/json',
                                  'buffer': json.dumps(build_fixture()).encode('utf-8')})
    page.wait_for_function("() => document.getElementById('info') && /Imported|Loaded|opened/i.test(document.getElementById('info').textContent || '')", timeout=15000)
    ok('fixture opens', page.evaluate("() => SC.length === 1 && frames.length === 10"))
    page.evaluate("() => { if (window.__clearVersionHistory) window.__clearVersionHistory(); }")
    page.wait_for_timeout(50)

    page.click('button[data-menu="projectMenu"]')
    page.click('#svToggle')
    page.wait_for_timeout(50)
    ok('Versions panel opens', page.evaluate("() => { const p = document.getElementById('svPanel'); return !!p && getComputedStyle(p).display !== 'none'; }"))
    ok('panel z-index is valid (not broken shorthand)', page.evaluate("() => getComputedStyle(document.getElementById('svPanel')).zIndex === '100'"))
    ok('empty panel lists no versions', 'No versions yet' in page.inner_text('#svList'))

    # 1) Snapshot through the Snapshot now button.
    page.evaluate("() => { SC[0].frames[0].label = 'V1-label'; bg = '#112233'; SC[0].bg = bg; if (typeof sync === 'function') sync(); }")
    page.click('#svNow')
    page.wait_for_function("() => document.querySelectorAll('#svList .svItem').length === 1", timeout=10000)
    h = history(page)
    ok('Snapshot now creates V1', len(h) == 1 and h[0]['v'] == 1, h)
    ok('snapshot captures scene/frame metadata and payload size', h and h[0]['n'] == 'RecoveryScene' and h[0]['frames'] == 10 and h[0]['scenes'] == 1 and h[0]['bytes'] > 100, h)
    ok('snapshot status line reports success', 'Snapshot V1 saved' in page.inner_text('#svStatus'), page.inner_text('#svStatus'))
    ok('snapshot metadata key stored for fast listing', page.evaluate("() => localStorage.getItem('fb.vm1') !== null"))

    # 2) Named snapshot via API, newest-first list + visible note.
    page.evaluate("() => { SC[0].frames[0].label = 'V2-label'; bg = '#445566'; SC[0].bg = bg; if (typeof sync === 'function') sync(); }")
    r2 = page.evaluate("async () => await window.__snapshotNow('second checkpoint')")
    ok('named snapshot returns new version', bool(r2 and r2.get('ok')) and r2.get('v') == 2, r2)
    page.wait_for_function("() => document.querySelectorAll('#svList .svItem').length === 2", timeout=10000)
    h = history(page)
    ok('history sorts newest first', [x['v'] for x in h] == [2, 1], [x['v'] for x in h])
    first_text = page.inner_text('#svList .svItem:first-child')
    ok('list item shows note and metadata', 'V2' in first_text and 'second checkpoint' in first_text and '10f' in first_text and '1 scene' in first_text and 'KB' in first_text, first_text)

    # 3) Select V1 and Recover: state restores and current work is safety-snapshotted.
    page.click('#svList .svItem[data-v="1"]')
    ok('selecting an item records selected version', page.evaluate("() => window.__selectedVersion === 1"))
    page.click('#svRecover')
    page.wait_for_function("() => (SC[0].frames[0].label || '') === 'V1-label'", timeout=15000)
    st = state(page)
    ok('recover restores snapshot content', st['label'] == 'V1-label' and st['bg'] == '#112233', st)
    page.wait_for_function("() => window.__versionHistory().length === 3", timeout=10000)
    h = history(page)
    ok('pre-recover safety snapshot is created newest', h[0]['v'] == 3 and 'Before recovering V1' in h[0].get('note', ''), h[0])
    status = page.inner_text('#svStatus')
    ok('recover status explains safety snapshot', 'Recovered V1' in status and 'saved as V3' in status, status)

    # 4) Recovering the safety snapshot returns to pre-recovery work (recover is reversible).
    r3 = page.evaluate("async () => await window.__recoverVersion(3)")
    page.wait_for_function("() => (SC[0].frames[0].label || '') === 'V2-label'", timeout=15000)
    st = state(page)
    ok('recovering safety snapshot returns to pre-recover state', st['label'] == 'V2-label' and st['bg'] == '#445566', st)
    ok('recover returns ok and safety version', bool(r3 and r3.get('ok')) and r3.get('v') == 3 and r3.get('safetyV') == 4, r3)

    # 5) Delete a single snapshot from its list row (selection is cleared if it was selected).
    page.wait_for_function("() => document.querySelectorAll('#svList .svItem').length === 4", timeout=10000)
    page.click('#svList .svItem[data-v="2"]')
    page.click('#svList .svDel[data-v="2"]')
    page.wait_for_function("() => !window.__versionHistory().some(x => x.v === 2)", timeout=10000)
    ok('delete removes payload and metadata keys', page.evaluate("() => localStorage.getItem('fb.v2') === null && localStorage.getItem('fb.vm2') === null"))
    ok('deleting the selected version clears selection', page.evaluate("() => !window.__selectedVersion"))
    ok('delete status reports removed version', 'Deleted V2' in page.inner_text('#svStatus'), page.inner_text('#svStatus'))
    ok('remaining versions stay intact after delete', sorted(x['v'] for x in history(page)) == [1, 3, 4])

    # 6) Clear all history from the panel.
    page.click('#svClearAll')
    page.wait_for_function("() => window.__versionHistory().length === 0", timeout=10000)
    ok('Clear all removes snapshots and counter', page.evaluate("() => localStorage.getItem('fb.version') === null && localStorage.getItem('fb.v1') === null && localStorage.getItem('fb.vm1') === null"))
    ok('cleared panel shows empty hint', 'No versions yet' in page.inner_text('#svList'))

    # 7) Legacy snapshot (no fb.vm metadata key) still lists metadata and recovers.
    legacy = page.evaluate("""async () => {
      SC[0].frames[0].label = 'Legacy-label';
      bg = '#778899'; SC[0].bg = bg;
      const p = await packAsync();
      localStorage.setItem('fb.version', '7');
      localStorage.setItem('fb.v7', JSON.stringify({ts: Date.now(), n: 'LegacyScene', v: 7, si: 0, data: p}));
      window.__refreshVersionHistory();
      return window.__versionHistory();
    }""")
    ok('legacy snapshot metadata is derived from payload', len(legacy) == 1 and legacy[0]['v'] == 7 and legacy[0]['frames'] == 10 and legacy[0]['n'] == 'LegacyScene' and legacy[0]['bytes'] > 100, legacy)
    page.wait_for_timeout(50)
    ok('legacy V7 is listed and selectable', 'V7' in page.inner_text('#svList') and '10f' in page.inner_text('#svList'))
    r7 = page.evaluate("async () => await window.__recoverVersion(7)")
    ok('legacy snapshot recovers', bool(r7 and r7.get('ok')) and state(page)['label'] == 'Legacy-label', {'r': r7, 's': state(page)})

    # 8) Retention: keep only the newest 10 snapshots.
    page.click('#svClearAll')
    page.wait_for_timeout(50)
    page.evaluate("async () => { for (let i = 0; i < 12; i++) await window.__snapshotNow('m' + i); }")
    h = history(page)
    ok('history caps at 10 newest snapshots', [x['v'] for x in h] == list(range(12, 2, -1)), [x['v'] for x in h])
    ok('pruned payloads and metadata are removed', page.evaluate("() => localStorage.getItem('fb.v1') === null && localStorage.getItem('fb.vm1') === null && localStorage.getItem('fb.v2') === null && localStorage.getItem('fb.vm2') === null && localStorage.getItem('fb.version') === '12'"))

    # 9) Quota failure triggers pruning + retry, snapshot succeeds and stays capped.
    page.evaluate("""() => {
      window.__origSetItem = Storage.prototype.setItem;
      window.__failPayloadOnce = 1;
      Storage.prototype.setItem = function(k, v) {
        if (/^fb\\.v\\d+$/.test(k) && window.__failPayloadOnce > 0) {
          window.__failPayloadOnce--;
          throw new DOMException('quota', 'QuotaExceededError');
        }
        return window.__origSetItem.call(this, k, v);
      };
    }""")
    r13 = page.evaluate("async () => await window.__snapshotNow('retry-after-prune')")
    h = history(page)
    ok('quota retry prunes oldest and saves V13', bool(r13 and r13.get('ok')) and r13.get('v') == 13, r13)
    ok('history remains capped at 10 after retry', [x['v'] for x in h] == list(range(13, 3, -1)), [x['v'] for x in h])
    ok('quota retry status reports success', 'Snapshot V13 saved' in page.inner_text('#svStatus'), page.inner_text('#svStatus'))

    # 10) Hard failure (new snapshot itself cannot fit) preserves existing history.
    page.evaluate("""() => {
      Storage.prototype.setItem = function(k, v) {
        if (/^fb\\.v\\d+$/.test(k) && typeof v === 'string' && v.indexOf('Huge-fail') >= 0) {
          throw new DOMException('quota', 'QuotaExceededError');
        }
        return window.__origSetItem.call(this, k, v);
      };
    }""")
    bad = page.evaluate("async () => await window.__snapshotNow('Huge-fail')")
    h = history(page)
    ok('unstoreable snapshot reports failure', bool(bad) and not bad.get('ok'), bad)
    ok('unstoreable snapshot does not advance version or wipe history', [x['v'] for x in h] == list(range(13, 3, -1)) and page.evaluate("() => localStorage.getItem('fb.version') === '13'"), [x['v'] for x in h])
    ok('failed snapshot restores pruned snapshots and shows error status', page.evaluate("() => localStorage.getItem('fb.v4') !== null && localStorage.getItem('fb.vm4') !== null") and page.get_attribute('#svStatus', 'data-err') == '1' and 'storage is full' in page.inner_text('#svStatus'), page.inner_text('#svStatus'))
    page.evaluate("() => { Storage.prototype.setItem = window.__origSetItem; }")
    page.click('#svClearAll')
    page.wait_for_timeout(50)
    ok('clear all removes every snapshot after stress', page.evaluate("() => window.__versionHistory().length === 0 && localStorage.getItem('fb.version') === null"))

    print('ERRORS:', errors)
    ok('no page errors', not errors, errors)
    failed = [c for c in checks if not c[1]]
    print('SUMMARY %d/%d passed' % (len(checks) - len(failed), len(checks)))
    browser.close()
    p.stop()
    return 0 if not failed else 1


if __name__ == '__main__':
    sys.exit(main())
