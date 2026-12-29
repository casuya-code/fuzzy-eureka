"""Queue 48 pass 2 smoke: Pose Capture QA/polish (mapping, framing, plan, QA, apply/record/undo)."""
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


FULL_LMS = """() => {
  const l = [];
  for (let i = 0; i < 33; i++) l[i] = { x: 0.5, y: 0.5, visibility: 0.9 };
  const s = (i, x, y, v) => { l[i] = { x, y, visibility: v == null ? 0.9 : v }; };
  s(0, 0.40, 0.30); s(7, 0.47, 0.32); s(8, 0.52, 0.32);
  s(11, 0.42, 0.42); s(12, 0.58, 0.42);
  s(13, 0.35, 0.50); s(14, 0.65, 0.50);
  s(15, 0.30, 0.58); s(16, 0.70, 0.58);
  s(23, 0.44, 0.62); s(24, 0.56, 0.62);
  s(25, 0.45, 0.78); s(26, 0.55, 0.78);
  s(27, 0.44, 0.94); s(28, 0.56, 0.94);
  s(29, 0.43, 0.96); s(30, 0.57, 0.96);
  s(31, 0.46, 0.96); s(32, 0.54, 0.96);
  return l;
}"""


def main():
    p = sync_playwright().start()
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1400, 'height': 960})
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)
    page.evaluate("""() => {
      let guard = 0;
      while (frames.length < 10 && guard < 20) { const fa = document.getElementById('fa'); if (fa) fa.click(); guard++; }
      if (typeof go === 'function') go(0); else cur.f = 0;
    }""")
    page.wait_for_timeout(80)

    ok('pose capture QA module loaded with pure helpers', page.evaluate("""() => {
      const Q = window.AvaPoseCaptureQA;
      return !!Q && Q.VERSION === 1 && typeof Q.mapLandmarksToPose === 'function'
        && typeof Q.fitPoseToStage === 'function' && typeof Q.buildSamplePlan === 'function'
        && typeof Q.assetSources === 'function' && typeof Q.qaChecklist === 'function'
        && Array.isArray(Q.REAL_DEVICE_QA) && Q.REAL_DEVICE_QA.length >= 10
        && !!window.__poseCapture && typeof window.__poseCapture.runQa === 'function';
    }"""))
    src44 = open(os.path.join(ROOT, 'js', 'app', '44-pose-capture-qa.js'), encoding='utf-8').read()
    src18 = open(os.path.join(ROOT, 'js', 'app', '18-pose-capture.js'), encoding='utf-8').read()
    ok('pose capture modules avoid eval/new Function', ('eval(' not in src44) and ('new Function(' not in src44)
       and ('eval(' not in src18) and ('new Function(' not in src18))
    ok('pose capture script loads QA module before capture module', page.evaluate("""() => {
      const scripts = Array.from(document.querySelectorAll('script[src]')).map(s => s.getAttribute('src') || '');
      const a = scripts.findIndex(s => s.indexOf('44-pose-capture-qa.js') >= 0);
      const b = scripts.findIndex(s => s.indexOf('18-pose-capture.js') >= 0);
      return a >= 0 && b > a;
    }"""))

    page.evaluate("() => window.__poseCapture.open()")
    page.wait_for_timeout(150)
    ok('modal opens with framing, range/step/seek, asset mode and QA controls', page.evaluate("""() => {
      const modal = document.getElementById('poseCapModal');
      const vis = (id) => { const el = document.getElementById(id); return !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); };
      return modal.classList.contains('show') && modal.getAttribute('aria-hidden') === 'false'
        && vis('poseCapPreset') && vis('poseCapAnchor') && vis('poseCapScale')
        && vis('poseCapAssetMode') && vis('poseCapStart') && vis('poseCapEnd')
        && vis('poseCapStep') && vis('poseCapSeek') && vis('poseCapSeekBtn')
        && vis('poseCapQa') && vis('poseCapRunQa') && vis('poseCapQaSummary')
        && vis('poseCapQaList') && vis('poseCapDeviceQa') && vis('poseCapEstimate')
        && document.querySelectorAll('#poseCapDeviceQa .posecap-device-row').length >= 10;
    }"""))
    ok('modal starts lazy: no landmarker/AI request before Load AI', page.evaluate("""() => {
      const s = window.__poseCapture.state;
      return s.landmarker === null && s.aiRequested === false;
    }"""))

    # Sampling estimate updates live from fps/max/range/step.
    page.select_option('#poseCapSource', 'video')
    page.dispatch_event('#poseCapSource', 'change')
    page.select_option('#poseCapFps', '10')
    page.fill('#poseCapStart', '0.5')
    page.fill('#poseCapEnd', '2.5')
    page.fill('#poseCapStep', '2')
    page.dispatch_event('#poseCapStep', 'change')
    page.wait_for_timeout(80)
    est = page.evaluate("() => ({ text: document.getElementById('poseCapEstimate').textContent, plan: window.__poseCapture.plan({ sourceKind: 'video', duration: 12 }) })")
    ok('live sampling estimate shows deterministic range/step plan',
       est['plan']['sampleCount'] == 10 and est['plan']['effectiveFps'] == 5
       and est['plan']['times'][0] == 0.5 and est['plan']['times'][-1] == 2.3
       and '10 samples' in est['text'] and 'step 2' in est['text'] and 'range 0.50' in est['text'], est)

    # Guardrails reflected in estimate.
    page.fill('#poseCapStart', '0')
    page.fill('#poseCapEnd', '')
    page.fill('#poseCapStep', '1')
    page.fill('#poseCapMax', '20')
    page.evaluate("""() => { const f = document.getElementById('poseCapFps'); f.innerHTML += '<option value="30">30 fps</option>'; f.value = '30'; f.dispatchEvent(new Event('change', {bubbles:true})); }""")
    page.wait_for_timeout(80)
    guard = page.evaluate("() => ({ text: document.getElementById('poseCapEstimate').textContent, warn: document.getElementById('poseCapEstimate').classList.contains('warn'), plan: window.__poseCapture.plan({ sourceKind: 'camera', fps: 30, maxSec: 20, frameStep: 1 }) })")
    ok('max-duration/sample guardrail warns and caps at 300 samples',
       guard['plan']['sampleCount'] == 300 and len(guard['plan']['warnings']) >= 1
       and guard['warn'] and '300 samples' in guard['text'] and 'guardrail' in guard['text'], guard)
    page.fill('#poseCapMax', '8')
    page.evaluate("() => { const f = document.getElementById('poseCapFps'); f.value = '10'; f.dispatchEvent(new Event('change', {bubbles:true})); }")
    page.wait_for_timeout(60)

    # Run QA checklist through UI.
    page.click('#poseCapRunQa')
    page.wait_for_timeout(150)
    qa = page.evaluate("""() => {
      const s = window.__poseCapture.state;
      return {
        result: s.qaResult,
        rows: document.querySelectorAll('#poseCapQaList .posecap-qa-row').length,
        summary: document.getElementById('poseCapQaSummary').textContent,
        msg: document.getElementById('poseCapMsg').textContent,
        deviceRows: document.querySelectorAll('#poseCapDeviceQa .posecap-device-row').length
      };
    }""")
    ok('Run QA checklist renders runtime checks and real-device checklist',
       qa['result'] and qa['result']['passed'] >= 2 and qa['rows'] >= 7
       and 'pass' in qa['summary'] and qa['deviceRows'] >= 10
       and 'QA checklist' in qa['msg']
       and any(i['id'] == 'lazy' and i['status'] == 'pass' for i in qa['result']['items'])
       and any(i['id'] == 'offline-assets' for i in qa['result']['items']), qa)

    # Manual device checklist interaction persists in DOM.
    page.locator('#poseCapDeviceQa .posecap-device-cb').first.check()
    ok('manual real-device checklist items can be checked',
       page.locator('#poseCapDeviceQa .posecap-device-cb').first.is_checked())

    # Asset mode local selection shows offline guidance.
    page.select_option('#poseCapAssetMode', 'local')
    page.wait_for_timeout(80)
    asset = page.evaluate("""() => ({ mode: document.getElementById('poseCapAssetMode').value, msg: document.getElementById('poseCapMsg').textContent })""")
    ok('local-only asset mode selected and explains offline requirement',
       asset['mode'] == 'local' and 'Local vendor' in asset['msg'] and 'http/localhost' in asset['msg'], asset)
    page.select_option('#poseCapAssetMode', 'auto')

    # Map landmarks through editor debug hook (auto-creates Rig layer).
    mapped = page.evaluate("""(fullFn) => {
      const full = (0, eval)('(' + fullFn + ')')();
      window.__fullLms = full;
      const r = window.__poseCapture.injectLandmarks(full);
      return { accepted: r && r.accepted, metrics: r && r.metrics, hasPose: !!(r && r.pose),
        li: typeof cur !== 'undefined' ? cur.l : -1,
        layerType: (typeof cur !== 'undefined' && LM[cur.l]) ? LM[cur.l].type : '',
        msg: document.getElementById('poseCapStatus') ? document.getElementById('poseCapStatus').textContent : '' };
    }""", FULL_LMS)
    ok('injected full-body landmarks map with high confidence and auto-create Rig layer',
       mapped['accepted'] and mapped['hasPose'] and mapped['metrics']['confidence'] == 1
       and mapped['metrics']['warnings'] == [] and mapped['layerType'] in ('rig', 'bone'), mapped)

    # Occlusion hold behavior through the editor hook.
    occ = page.evaluate("""() => {
      const l = window.__fullLms.map(p => ({ x: p.x, y: p.y, visibility: p.visibility }));
      l[15].visibility = 0.05; l[13].visibility = 0.05;
      const r = window.__poseCapture.injectLandmarks(l);
      return { accepted: r && r.accepted, metrics: r && r.metrics, pose: r && r.pose, prev: window.__poseCapture.state.lastGoodPose };
    }""")
    ok('occluded arm holds previous pose and reports low-confidence warning',
       occ['accepted'] and any(k == 'lHa' for k in occ['metrics']['missing'])
       and len(occ['metrics']['warnings']) >= 1 and occ['pose']['j']['lHa'] is not None, occ['metrics'])

    # Fit with preset/anchor/scale.
    page.select_option('#poseCapPreset', 'full')
    page.select_option('#poseCapAnchor', 'bottom')
    page.fill('#poseCapScale', '100')
    page.click('#poseCapFit')
    page.wait_for_timeout(60)
    fit = page.evaluate("""() => {
      const p = window.__poseCapture.state.lastGoodPose;
      const b = window.AvaPoseCaptureQA.poseBounds(p);
      return { bounds: b, msg: document.getElementById('poseCapMsg').textContent, H: (typeof H !== 'undefined' ? H : 540), W: (typeof W !== 'undefined' ? W : 960) };
    }""")
    ok('fit / recenter honors full-body preset and bottom anchor',
       abs(fit['bounds']['maxY'] - fit['H'] * 0.92) < 2 and abs(fit['bounds']['cx'] - fit['W'] * 0.5) < 2
       and 'Pose fitted (full' in fit['msg'] and 'bottom' in fit['msg'], fit)

    page.select_option('#poseCapPreset', 'head')
    page.select_option('#poseCapAnchor', 'left')
    page.fill('#poseCapScale', '110')
    page.click('#poseCapFit')
    page.wait_for_timeout(60)
    fit_head = page.evaluate("""() => {
      const Q = window.AvaPoseCaptureQA, p = window.__poseCapture.state.lastGoodPose;
      const keys = Q.FRAME_PRESETS.head.keys;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const k of keys) { const pt = p.j[k]; minX = Math.min(minX, pt.x); maxX = Math.max(maxX, pt.x); minY = Math.min(minY, pt.y); maxY = Math.max(maxY, pt.y); }
      return { minX, maxX, minY, maxY, w: (typeof W !== 'undefined' ? W : 960), h: (typeof H !== 'undefined' ? H : 540) };
    }""")
    ok('head preset + left anchor + 110% scale frame upper body correctly',
       abs(fit_head['minX'] - fit_head['w'] * 0.08) < 2
       and abs((fit_head['maxY'] - fit_head['minY']) - fit_head['h'] * 0.24 * 1.1) < 4, fit_head)

    # Restore a clean full-body pose for apply/record tests.
    page.select_option('#poseCapPreset', 'full')
    page.select_option('#poseCapAnchor', 'center')
    page.fill('#poseCapScale', '100')
    page.evaluate("() => { window.__poseCapture.state.smoothed = null; window.__poseCapture.injectLandmarks(window.__fullLms); }")
    page.wait_for_timeout(50)

    # Apply current frame.
    apply_res = page.evaluate("""() => {
      cur.f = 2;
      if (typeof go === 'function') go(2);
      const li = cur.l;
      const before = frames[2].rig && frames[2].rig[li] ? JSON.stringify(frames[2].rig[li].j.head) : null;
      window.__poseApplyBefore = before;
      document.getElementById('poseCapApply').click();
      return new Promise(res => setTimeout(() => {
        const key = frames[2].rig && frames[2].rig[li];
        const want = window.__poseCapture.state.lastGoodPose;
        res({ before, hasKey: !!key, headMatch: !!(key && want && Math.abs(key.j.head.x - want.j.head.x) < 0.01 && Math.abs(key.j.head.y - want.j.head.y) < 0.01),
          msg: document.getElementById('poseCapMsg').textContent, li });
      }, 250));
    }""")
    ok('Apply frame writes the mapped pose to the current rig keyframe',
       apply_res['hasKey'] and apply_res['headMatch'] and 'Applied pose to frame 3' in apply_res['msg']
       and 'AI pose apply (frame 3)' in apply_res['msg'], apply_res)

    # Apply is undoable/redoable via labeled workspace history.
    page.evaluate("() => document.getElementById('undo').click()")
    page.wait_for_timeout(120)
    undo_apply = page.evaluate("""() => {
      const li = cur.l;
      const key = frames[2].rig && frames[2].rig[li] ? frames[2].rig[li].j.head : null;
      const prev = window.__poseApplyBefore ? JSON.parse(window.__poseApplyBefore) : null;
      const restored = prev ? (!!key && Math.abs(key.x - prev.x) < 0.01 && Math.abs(key.y - prev.y) < 0.01) : key == null;
      return { prev, key, restored };
    }""")
    page.evaluate("() => document.getElementById('redo').click()")
    page.wait_for_timeout(120)
    redo_apply = page.evaluate("""() => {
      const li = cur.l;
      const key = frames[2].rig && frames[2].rig[li] ? frames[2].rig[li].j.head : null;
      const want = window.__poseCapture.state.lastGoodPose;
      return { key, want, label: window.__poseCapture.state.lastApplyLabel };
    }""")
    ok('Apply undo restores prior key and redo reapplies with apply label',
       undo_apply['restored'] and redo_apply['label'] == 'AI pose apply (frame 3)'
       and redo_apply['key'] is not None and abs(redo_apply['key']['x'] - redo_apply['want']['j']['head']['x']) < 0.01, (undo_apply, redo_apply))

    # Deterministic record via sample hook + undo label/history.
    rec = page.evaluate("""() => {
      const base = window.__poseCapture.state.lastGoodPose;
      const mk = (dx) => { const p = JSON.parse(JSON.stringify(base)); for (const k in p.j) { p.j[k].x += dx; } return p; };
      const samples = [mk(-30), mk(0), mk(30), mk(60)];
      cur.f = 3;
      if (typeof go === 'function') go(3);
      const prevFrame3 = frames[3].rig && frames[3].rig[cur.l] ? JSON.stringify(frames[3].rig[cur.l].j.head) : null;
      window.__posePrevFrame3 = prevFrame3;
      return window.__poseCapture.applySamples(samples).then(r => {
        const li = cur.l;
        const keys = [3,4,5,6].map(fi => frames[fi] && frames[fi].rig && frames[fi].rig[li] ? frames[fi].rig[li].j.head.x : null);
        return { result: r, keys, prevFrame3, label: window.__poseCapture.state.lastCaptureLabel,
          msg: document.getElementById('poseCapMsg').textContent,
          progress: document.getElementById('poseCapProgressText').textContent,
          count: document.getElementById('poseCapProgressCount').textContent };
      });
    }""")
    ok('record samples key every frame with deterministic pose values and history label',
       rec['result'] and rec['result']['applied'] == 4 and len([k for k in rec['keys'] if k is not None]) == 4
       and abs(rec['keys'][0] - rec['keys'][1] + 30) < 0.01
       and 'AI pose capture (4 keys' in (rec['label'] or '')
       and 'Recorded 4 pose keyframes starting at frame 4' in rec['msg']
       and non_decreasing(rec['keys']), rec)

    # Undo restores previous pose at frame 3 (modal overlay blocks pointer clicks).
    page.evaluate("() => document.getElementById('undo').click()")
    page.wait_for_timeout(150)
    undone = page.evaluate("""() => {
      const li = cur.l;
      const key = frames[3] && frames[3].rig && frames[3].rig[li] ? frames[3].rig[li].j.head : null;
      const prev = window.__posePrevFrame3;
      const restored = prev == null ? key == null : (!!key && JSON.stringify({ x: Math.round(key.x * 1000) / 1000, y: Math.round(key.y * 1000) / 1000 }) === JSON.stringify({ x: Math.round(JSON.parse(prev).x * 1000) / 1000, y: Math.round(JSON.parse(prev).y * 1000) / 1000 }));
      return { key, prev, restored };
    }""")
    ok('pose capture undo restores prior keyframe', undone['restored'], undone)

    # AutoKey off -> final sample only.
    auto_off = page.evaluate("""() => {
      const base = window.__poseCapture.state.lastGoodPose;
      const mk = (dx) => { const p = JSON.parse(JSON.stringify(base)); for (const k in p.j) { p.j[k].x += dx; } return p; };
      document.getElementById('poseCapAutoKey').checked = false;
      cur.f = 7;
      if (typeof go === 'function') go(7);
      const before = frames[7] && frames[7].rig && frames[7].rig[cur.l] ? JSON.stringify(frames[7].rig[cur.l].j.head) : null;
      return window.__poseCapture.applySamples([mk(-50), mk(50)]).then(r => {
        window.__poseCapture.state.recordSamples = [];
        document.getElementById('poseCapAutoKey').checked = true;
        const key7 = frames[7] && frames[7].rig && frames[7].rig[cur.l] ? frames[7].rig[cur.l].j.head : null;
        const baseHead = base.j.head;
        return { r, before, key7, baseHead, msg: document.getElementById('poseCapMsg').textContent };
      });
    }""")
    ok('Key every sample unchecked applies only final sample',
       auto_off['r'] and auto_off['r']['applied'] == 1
       and abs(auto_off['key7']['x'] - (auto_off['baseHead']['x'] + 50)) < 0.01
       and 'final sample only' in auto_off['msg'], auto_off)

    # Preview seek guard when no video loaded.
    page.click('#poseCapSeekBtn')
    page.wait_for_timeout(80)
    seek = page.evaluate("() => document.getElementById('poseCapMsg').textContent")
    ok('preview seek explains it needs an uploaded video when none loaded',
       'Preview seek needs an uploaded video' in seek, seek)

    # Close cleanly.
    page.click('#poseCapClose')
    page.wait_for_timeout(80)
    closed = page.evaluate("""() => {
      const m = document.getElementById('poseCapModal'), s = window.__poseCapture.state;
      return { show: m.classList.contains('show'), stream: s.stream, countdown: document.getElementById('poseCapCountdown').textContent,
        samples: s.recordSamples.length, hidden: m.getAttribute('aria-hidden') };
    }""")
    ok('closing modal stops capture UI and clears session state',
       not closed['show'] and closed['hidden'] == 'true' and closed['stream'] is None
       and closed['countdown'] == '' and closed['samples'] == 0, closed)

    ok('no page errors during pose capture QA smoke', len(errors) == 0, errors)

    passed = sum(1 for _, c, _ in checks if c)
    print('\nTOTAL %d/%d passed' % (passed, len(checks)))
    browser.close()
    p.stop()
    return 0 if passed == len(checks) else 1


def non_decreasing(vals):
    return all(v is not None for v in vals) and all(vals[i] <= vals[i + 1] + 0.01 for i in range(len(vals) - 1))


if __name__ == '__main__':
    sys.exit(main())
