"""Queue 40 pass 2 smoke: working starter templates + snapshot notes/archive UI.

Covers:
- Walk Cycle and Stickman Fight buttons (two-click replace guard, real UI build)
- Walk loop setup (8 frames, held backdrop, 4-pose cycle, project pack/unpack)
- Stickman Fight setup (two posed rigs, 16 frames, impact-FX frames, pack/unpack)
- Snapshot notes (select -> note input -> Save note -> metadata/payload/list)
- Snapshot archive export (download JSON) and import (file input -> history/recover)
- Multi-snapshot import and invalid archive handling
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


def history(page):
    return page.evaluate("() => window.__versionHistory()")


def scene_info(page):
    return page.evaluate("""() => ({
      name: SC[0] && SC[0].n, frames: frames.length, fps: SC[0] && SC[0].fps,
      layers: LM.map(m => ({name: m.n, type: m.type || 'raster', held: !!m.s, hasSc: !!m.sc})),
      info: (document.getElementById('info') || {}).textContent || ''
    })""")


def main():
    p = sync_playwright().start()
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1360, 'height': 900}, accept_downloads=True)
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)

    # ---------- Starter templates ----------
    ok('starter template API + button handlers exist', page.evaluate("""() => {
      const a = window.__starterTemplates;
      return !!a && typeof a.walk === 'function' && typeof a.stickFight === 'function'
        && typeof document.getElementById('tplWalk').onclick === 'function'
        && typeof document.getElementById('tplStickman').onclick === 'function'
        && Array.isArray(a.list) && a.list.length === 2;
    }"""))

    page.click('button[data-phase="phase-assets"]')
    page.wait_for_timeout(50)
    ok('Walk and Stick Fight buttons are visible in Templates', page.is_visible('#tplWalk') and page.is_visible('#tplStickman'))

    # Seed some old scene state so the starter is proven to reset project state.
    page.evaluate("""() => {
      CAPS = [{t:'old caption', f:0, n:12}];
      FX = [{n:'old fx', f:0, v:0.5, d:0.2}];
    }""")
    page.click('#tplWalk')
    page.wait_for_timeout(50)
    ok('first Walk click only arms replace confirmation', 'Replace project? Click again' in page.inner_text('#tplWalk') and page.evaluate("() => SC[0].n") != 'Walk Cycle')
    page.click('#tplWalk')
    page.wait_for_timeout(250)
    wi = scene_info(page)
    ok('Walk template builds through real UI', wi['name'] == 'Walk Cycle' and wi['frames'] == 8 and wi['fps'] == 12, wi)
    ok('Walk template resets stale captions/FX and restores button label', page.evaluate("() => CAPS.length === 0 && FX.length === 0 && document.getElementById('tplWalk').textContent === 'Walk Cycle'"))
    ok('Walk layer stack is held backdrop + rig', [l['name'] for l in wi['layers']] == ['Sky & Path', 'Walker'] and wi['layers'][0]['type'] == 'raster' and wi['layers'][0]['held'] and wi['layers'][0]['hasSc'] and wi['layers'][1]['type'] == 'rig', wi['layers'])
    walk_pose = page.evaluate("""() => {
      const f = frames;
      const sig = i => {
        const p = f[i] && f[i].rig && f[i].rig[1]; if (!p) return null;
        return ['head','lHa','rHa','lFo','rFo'].map(k => Math.round(p.j[k].x) + ',' + Math.round(p.j[k].y)).join('|');
      };
      return {
        sigs: [0,1,2,3,4,5,6,7].map(sig),
        strokes: [0,1,2,3].map(i => f[i].rig[1].stroke),
        ground: [0,1,2,3].map(i => Math.max(f[i].rig[1].j.lFo.y, f[i].rig[1].j.rFo.y))
      };
    }""")
    sigs = walk_pose['sigs']
    ok('Walk has 4 distinct poses and repeats the cycle twice', len(sigs) == 8 and all(sigs[i] == sigs[i + 4] for i in range(4)) and len(set(sigs[:4])) == 4, sigs)
    ok('Walk feet land on the path line across poses', all(abs(y - 408) < 0.6 for y in walk_pose['ground']) and all(c == '#1f2937' for c in walk_pose['strokes']), walk_pose)
    walk_pack = page.evaluate("""async () => {
      const before = JSON.stringify([frames.length, SC[0].n, frames[0].rig[1].j.lHa]);
      const packed = await packAsync();
      await unpack(JSON.parse(JSON.stringify(packed)));
      return {
        before, after: JSON.stringify([frames.length, SC[0].n, frames[0].rig[1].j.lHa]),
        layers: LM.map(m => m.n), held: !!LM[0].s, rigType: LM[1] && LM[1].type
      };
    }""")
    ok('Walk project round-trips through packAsync/unpack', walk_pack['before'] == walk_pack['after'] and walk_pack['layers'] == ['Sky & Path', 'Walker'] and walk_pack['held'] and walk_pack['rigType'] == 'rig', walk_pack)

    # Stickman Fight (also verifies the replace confirmation from a previous scene).
    page.click('#tplStickman')
    page.wait_for_timeout(40)
    ok('first Stick Fight click only arms replace confirmation', 'Replace project? Click again' in page.inner_text('#tplStickman') and page.evaluate("() => SC[0].n") == 'Walk Cycle')
    page.click('#tplStickman')
    page.wait_for_timeout(300)
    fi = scene_info(page)
    ok('Stickman Fight template builds through real UI', fi['name'] == 'Stickman Fight' and fi['frames'] == 16 and fi['fps'] == 12, fi)
    ok('Stickman Fight layer stack has backdrop, two rigs and impact FX', [l['name'] for l in fi['layers']] == ['Rooftop Night', 'Fighter Blue', 'Fighter Red', 'Impact FX'] and fi['layers'][0]['held'] and fi['layers'][1]['type'] == 'rig' and fi['layers'][2]['type'] == 'rig' and fi['layers'][3]['type'] == 'raster', fi['layers'])
    fight = page.evaluate("""() => {
      const sig = (fi, li) => {
        const p = frames[fi] && frames[fi].rig && frames[fi].rig[li]; if (!p) return null;
        return ['head','rHa','lHa','lFo','rFo'].map(k => Math.round(p.j[k].x) + ',' + Math.round(p.j[k].y)).join('|');
      };
      const alphaCount = fi => {
        const c = frames[fi] && frames[fi].c && frames[fi].c[3]; if (!c) return 0;
        const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
        return n;
      };
      return {
        left: frames.map((_,i) => sig(i,1)), right: frames.map((_,i) => sig(i,2)),
        strokesL: frames[0].rig[1].stroke, strokesR: frames[0].rig[2].stroke,
        impact: frames.map((_,i) => alphaCount(i)),
        guardSig: sig(0,1), punchSig: sig(3,1), rightKnock: sig(3,2)
      };
    }""")
    ok('Stickman Fight poses vary per frame for both fighters', len(set(fight['left'])) >= 6 and len(set(fight['right'])) >= 5, (len(set(fight['left'])), len(set(fight['right']))))
    ok('Fighters use blue/red strokes and are posed differently at contact', fight['strokesL'] == '#173b8f' and fight['strokesR'] == '#b42318' and fight['left'][0] != fight['right'][0], (fight['strokesL'], fight['strokesR']))
    ok('Impact FX appears only on contact frames 4, 9 and 14', [i for i, n in enumerate(fight['impact']) if n > 0] == [3, 8, 13], fight['impact'])
    fight_pack = page.evaluate("""async () => {
      const before = JSON.stringify([frames.length, SC[0].n, frames[3].rig[1].j.rHa, frames[8].rig[2].j.lHa]);
      const packed = await packAsync();
      await unpack(JSON.parse(JSON.stringify(packed)));
      const c = frames[3].c[3]; const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
      return {
        before, after: JSON.stringify([frames.length, SC[0].n, frames[3].rig[1].j.rHa, frames[8].rig[2].j.lHa]),
        layers: LM.map(m => m.n), impact: n, held: !!LM[0].s
      };
    }""")
    ok('Stickman Fight round-trips through packAsync/unpack with drawing + poses', fight_pack['before'] == fight_pack['after'] and fight_pack['layers'] == ['Rooftop Night', 'Fighter Blue', 'Fighter Red', 'Impact FX'] and fight_pack['impact'] > 0 and fight_pack['held'], fight_pack)
    ok('template API build() dispatches and rejects unknown names', page.evaluate("() => window.__starterTemplates.build('nope') === false && window.__starterTemplates.build('walk') === true") and scene_info(page)['name'] == 'Walk Cycle')

    # Rebuild fight for snapshot export/recover assertions.
    page.evaluate("() => window.__starterTemplates.stickFight()")
    page.wait_for_timeout(150)

    # ---------- Snapshots: notes + export/import ----------
    page.evaluate("() => window.__clearVersionHistory()")
    page.click('button[data-menu="projectMenu"]')
    page.click('#svToggle')
    page.wait_for_timeout(50)
    ok('Versions panel includes note and archive controls',
       page.is_visible('#svNote') and page.is_visible('#svNoteSave') and page.is_visible('#svExport') and page.is_visible('#svImportBtn'))
    page.click('#svNow')
    page.wait_for_function("() => window.__versionHistory().length === 1", timeout=10000)
    page.click('#svList .svItem[data-v="1"]')
    ok('selecting a snapshot populates the empty note field', page.input_value('#svNote') == '')
    page.fill('#svNote', 'Round 1 fight plate')
    page.click('#svNoteSave')
    page.wait_for_function("() => (window.__versionHistory()[0] || {}).note === 'Round 1 fight plate'", timeout=10000)
    h = history(page)
    ok('Save note updates snapshot metadata and payload', h[0]['note'] == 'Round 1 fight plate' and 'Round 1 fight plate' in page.inner_text('#svList') and page.evaluate("() => JSON.parse(localStorage.getItem('fb.v1')).note === 'Round 1 fight plate' && JSON.parse(localStorage.getItem('fb.vm1')).note === 'Round 1 fight plate'"), h[0])
    ok('note save status is reported', 'Note saved for V1' in page.inner_text('#svStatus'), page.inner_text('#svStatus'))

    # Enter key in note field saves; blank clears with explicit status.
    page.fill('#svNote', 'Fight keyframe pass')
    page.press('#svNote', 'Enter')
    page.wait_for_function("() => (window.__versionHistory()[0] || {}).note === 'Fight keyframe pass'", timeout=10000)
    ok('Enter in note field saves the note', history(page)[0]['note'] == 'Fight keyframe pass')
    page.fill('#svNote', '')
    page.click('#svNoteSave')
    page.wait_for_function("() => (window.__versionHistory()[0] || {}).note === ''", timeout=10000)
    ok('empty note clears the description', history(page)[0]['note'] == '' and 'Note cleared for V1' in page.inner_text('#svStatus'))
    # Restore descriptive note for export/import checks.
    page.fill('#svNote', 'Round 1 fight plate')
    page.click('#svNoteSave')
    page.wait_for_function("() => (window.__versionHistory()[0] || {}).note === 'Round 1 fight plate'", timeout=10000)

    with page.expect_download(timeout=15000) as dl_info:
        page.click('#svExport')
    dl = dl_info.value
    exp_path = os.path.join(os.environ.get('TEMP', ROOT), 'smoke_snapshot_export.json')
    dl.save_as(exp_path)
    archive = json.load(open(exp_path, encoding='utf-8'))
    ok('Export selected downloads a named snapshot archive', dl.suggested_filename == 'flipbook-snapshot-v1.json', dl.suggested_filename)
    ok('archive carries format, note and project payload',
       archive.get('format') == 'flipbook-snapshots' and archive.get('version') == 1 and len(archive.get('snapshots', [])) == 1
       and archive['snapshots'][0].get('note') == 'Round 1 fight plate' and archive['snapshots'][0].get('n') == 'Stickman Fight'
       and isinstance(archive['snapshots'][0].get('data'), dict) and len(archive['snapshots'][0]['data'].get('scenes', [])) == 1,
       {k: archive.get(k) for k in ('format', 'version')} | {'n': len(archive.get('snapshots', []))})
    ok('export status is reported', 'Exported V1 snapshot' in page.inner_text('#svStatus'), page.inner_text('#svStatus'))

    # Change to Walk Cycle, clear history, import the exported Fight snapshot via the file input, recover it.
    page.evaluate("() => window.__starterTemplates.walk()")
    page.wait_for_timeout(150)
    page.click('#svClearAll')
    page.wait_for_function("() => window.__versionHistory().length === 0", timeout=10000)
    page.set_input_files('#svImportFile', {'name': 'flipbook-snapshot-v1.json', 'mimeType': 'application/json', 'buffer': json.dumps(archive).encode('utf-8')})
    page.wait_for_function("() => window.__versionHistory().length === 1", timeout=10000)
    h = history(page)
    ok('Import file adds a fresh snapshot with note and project name', h[0]['v'] == 1 and h[0]['note'] == 'Round 1 fight plate' and h[0]['n'] == 'Stickman Fight' and 'Imported 1 snapshot' in page.inner_text('#svStatus'), (h, page.inner_text('#svStatus')))
    page.click('#svList .svItem[data-v="1"]')
    page.click('#svRecover')
    page.wait_for_function("() => SC[0] && SC[0].n === 'Stickman Fight'", timeout=15000)
    page.wait_for_function("() => window.__versionHistory().length === 2", timeout=10000)
    rec = scene_info(page)
    h = history(page)
    ok('recovering imported snapshot restores the Fight scene', rec['name'] == 'Stickman Fight' and rec['frames'] == 16 and rec['layers'][1]['type'] == 'rig', rec)
    ok('imported recovery leaves a pre-recover safety snapshot', h[0]['v'] == 2 and 'Before recovering V1' in h[0]['note'], h)

    # Multi-snapshot archive import allocates new versions and keeps notes.
    multi = page.evaluate("""() => {
      const a = window.__exportVersion(1); if (!a.ok) return a;
      const s1 = JSON.parse(JSON.stringify(a.archive.snapshots[0])); s1.note = 'Archive copy A';
      const s2 = JSON.parse(JSON.stringify(a.archive.snapshots[0])); s2.note = 'Archive copy B';
      return window.__importVersionArchive({format:'flipbook-snapshots', version:1, snapshots:[s1, s2]});
    }""")
    h = history(page)
    ok('multi-snapshot import appends new versions in order', bool(multi.get('ok')) and multi.get('imported') == 2 and multi.get('versions') == [3, 4] and [x['v'] for x in h][:2] == [4, 3], (multi, [x['v'] for x in h]))
    ok('multi-snapshot import preserves per-snapshot notes', [x['note'] for x in h if x['v'] in (3, 4)] == ['Archive copy B', 'Archive copy A'], [(x['v'], x['note']) for x in h])

    # Invalid inputs fail cleanly and leave history untouched.
    before_hist = len(history(page))
    bad_json = page.evaluate("() => window.__importVersionArchive('not json')")
    ok('invalid JSON archive is rejected with visible error', not bad_json.get('ok') and bad_json.get('error') == 'invalid-json' and page.get_attribute('#svStatus', 'data-err') == '1', bad_json)
    bad_shape = page.evaluate("() => window.__importVersionArchive({hello:'world'})")
    ok('non-archive object is rejected', not bad_shape.get('ok') and bad_shape.get('error') == 'invalid-archive' and len(history(page)) == before_hist, bad_shape)
    empty_arch = page.evaluate("() => window.__importVersionArchive({format:'flipbook-snapshots', version:1, snapshots:[{note:'missing data'}]})")
    ok('archive entries without project data are skipped and reported', not empty_arch.get('ok') and empty_arch.get('failed') == 1 and len(history(page)) == before_hist and page.get_attribute('#svStatus', 'data-err') == '1', empty_arch)

    # --- New project flow: snapshot note persists after reload of history list ---
    page.click('#svList .svItem[data-v="4"]')
    page.fill('#svNote', 'Persisted note check')
    page.click('#svNoteSave')
    page.wait_for_function("() => (window.__versionHistory().find(x => x.v === 4) || {}).note === 'Persisted note check'", timeout=10000)
    reloaded = page.evaluate("() => { window.__refreshVersionHistory(); return {note: window.__versionHistory().find(x => x.v === 4).note, input: document.getElementById('svNote').value}; }")
    ok('note survives history panel refresh and selection', reloaded['note'] == 'Persisted note check' and reloaded['input'] == 'Persisted note check', reloaded)
    page.click('#svClearAll')
    page.wait_for_function("() => window.__versionHistory().length === 0", timeout=10000)

    print('ERRORS:', errors)
    ok('no page errors', not errors, errors)
    failed = [c for c in checks if not c[1]]
    print('SUMMARY %d/%d passed' % (len(checks) - len(failed), len(checks)))
    browser.close()
    p.stop()
    return 0 if not failed else 1


if __name__ == '__main__':
    sys.exit(main())
