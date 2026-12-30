"""Playwright smoke: dual-mode transport + all-track scrub/range audition (queue 35 pass 2).

Covers transport mode toggle (Play/Scrub), range-only audition button state,
all-track range/scrub audition state + waveform/time indicator + decorateWave
audition badge, loop restart from the auditioned segment start, and waveform
pointer-down stopping an active audition.
"""
import os

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHECKS = []


def ok(name, cond, detail=''):
    CHECKS.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))


def ui_state(page):
    return page.evaluate("""() => ({
      mode: window.__transportMode,
      modeText: $('transportModeBtn') && $('transportModeBtn').textContent,
      modePressed: $('transportModeBtn') && $('transportModeBtn').getAttribute('aria-pressed'),
      plText: $('pl') && $('pl').textContent,
      rangeText: $('auditionRange') && $('auditionRange').textContent,
      rangePressed: $('auditionRange') && $('auditionRange').getAttribute('aria-pressed'),
      rangeDisabled: $('auditionRange') && $('auditionRange').disabled,
      waveTime: document.getElementById('waveTime') ? document.getElementById('waveTime').textContent : '',
      state: Object.assign({}, window.__auditionState || {})
    })""")


def badge_texts(page):
    return page.evaluate("""() => {
      const s = SC[si];
      const c = document.createElement('canvas');
      c.width = 600; c.height = 64;
      const g = c.getContext('2d');
      const texts = [];
      g.fillText = function (txt) { texts.push(String(txt)); };
      const fps = 12;
      const totalDur = s.frames.reduce((a, f) => a + Math.max(1, +f.h || 1), 0) / fps;
      const xForSec = t => (t / Math.max(0.001, totalDur)) * 600;
      if (window.__fwDecorateWave) window.__fwDecorateWave(g, 600, 64, s, fps, totalDur, xForSec);
      return texts;
    }""")


def main():
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
            headless=True,
        )
        page = browser.new_context(viewport={'width': 1400, 'height': 900}).new_page()
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.goto(HTML, wait_until='load')
        page.wait_for_function('() => !!window.__flipbookBooted')

        page.evaluate("""() => {
          const d = document.querySelector('details.card[data-card="audio"]');
          const pane = d && d.closest ? d.closest('.phase-pane') : null;
          if (pane && pane.id) {
            const tab = document.querySelector('.phase-tabs button[data-phase="' + pane.id + '"]');
            if (tab) tab.click();
          }
          if (d) d.open = true;
          const extra = document.getElementById('barExtra');
          if (extra && extra.hidden) { const mb = document.getElementById('barMoreBtn'); if (mb) mb.click(); }
        }""")
        page.wait_for_timeout(200)

        setup = page.evaluate("""() => {
          while (frames.length < 8) frames.push(newFrame());
          frames.length = 8;
          SC[si].frames = frames;
          frames.forEach(f => { f.h = 1; delete f.beat; delete f.label; delete f.labelColor; });
          SC[si].fps = 12;
          if ($('fps')) $('fps').value = 12;
          SC[si].fx = []; FX = SC[si].fx;
          SC[si].waveMarkers = [];
          $('rf').value = ''; $('rt').value = '';
          if (window.__stopAudition) window.__stopAudition(true);
          if (window.__setTransportMode) window.__setTransportMode('play', true);
          const al = $('auditionLoop'); if (al) al.checked = true;
          cur.f = 2; cur.l = 0;
          if (typeof sync === 'function') sync();
          if (typeof drawWave === 'function') drawWave();
          return { controls: ['transportModeBtn', 'auditionRange', 'auditionLoop'].every(id => !!$(id)) };
        }""")
        ok('pass 2 audition transport controls exist', setup['controls'], setup)
        page.wait_for_timeout(150)
        page.evaluate("() => { if (window.__syncTransportUI) window.__syncTransportUI(); }")

        st = ui_state(page)
        ok('starts in Play mode with range audition disabled',
           st['mode'] == 'play' and st['modeText'] == 'Mode: Play' and st['plText'] == 'Play'
           and st['rangeDisabled'] and st['rangePressed'] == 'false', st)

        page.click('#transportModeBtn')
        st = ui_state(page)
        ok('transport button toggles to Scrub mode',
           st['mode'] == 'scrub' and st['modeText'] == 'Mode: Scrub' and st['modePressed'] == 'true'
           and st['plText'] == 'Audition', st)
        page.click('#transportModeBtn')
        st = ui_state(page)
        ok('transport button returns to Play mode',
           st['mode'] == 'play' and st['modeText'] == 'Mode: Play' and st['plText'] == 'Play', st)

        page.evaluate("""() => {
          $('rf').value = '2'; $('rt').value = '5';
          $('rf').dispatchEvent(new Event('change', { bubbles: true }));
          $('rt').dispatchEvent(new Event('change', { bubbles: true }));
          if (window.__syncTransportUI) window.__syncTransportUI();
          if (typeof drawWave === 'function') drawWave();
        }""")
        page.wait_for_timeout(100)
        st = ui_state(page)
        ok('range audition button enables when From/To is set',
           not st['rangeDisabled'] and st['rangePressed'] == 'false', st)

        page.click('#auditionRange')
        page.wait_for_function("() => window.__auditionState && window.__auditionState.active && window.__auditionState.mode === 'range'", timeout=5000)
        page.wait_for_timeout(120)
        st = ui_state(page)
        ok('range audition sets active range state from From/To frames',
           st['state']['active'] and st['state']['fromFrame'] == 1 and st['state']['toFrame'] == 4
           and st['state']['loop'] is True and st['state']['source'] == 'range', st['state'])
        ok('range audition updates button/play labels and time text',
           st['rangeText'] == '\u25a0 Audition' and st['rangePressed'] == 'true'
           and st['plText'] == 'Stop' and 'AUDITION f2-f5 loop' in st['waveTime'], st)
        texts = badge_texts(page)
        ok('decorateWave draws AUDITION RANGE badge with range + loop',
           any('AUDITION RANGE f2-f5 loop' in t for t in texts), texts)

        page.click('#auditionRange')
        page.wait_for_function("() => !(window.__auditionState && window.__auditionState.active)", timeout=5000)
        page.wait_for_timeout(100)
        st = ui_state(page)
        ok('range audition stop restores idle UI',
           st['rangeText'] == 'Audition range' and st['rangePressed'] == 'false' and st['plText'] == 'Play', st)

        page.click('#transportModeBtn')
        page.click('#pl')
        page.wait_for_function("() => window.__auditionState && window.__auditionState.active && window.__auditionState.mode === 'scrub'", timeout=5000)
        page.wait_for_timeout(120)
        st = ui_state(page)
        ok('scrub mode Play starts audio-only scrub audition (range)',
           st['mode'] == 'scrub' and st['state']['active'] and st['state']['mode'] == 'scrub'
           and st['state']['fromFrame'] == 1 and st['state']['toFrame'] == 4 and st['plText'] == 'Stop', st)
        ok('waveTime shows AUDITION in scrub audition', 'AUDITION f2-f5 loop' in st['waveTime'], st['waveTime'])
        texts = badge_texts(page)
        ok('decorateWave draws SCRUB AUDITION badge',
           any('SCRUB AUDITION f2-f5 loop' in t for t in texts), texts)
        page.click('#pl')
        page.wait_for_function("() => !(window.__auditionState && window.__auditionState.active)", timeout=5000)
        page.wait_for_timeout(100)
        st = ui_state(page)
        ok('scrub audition stop returns Play button to Audition in Scrub mode',
           st['plText'] == 'Audition' and st['modeText'] == 'Mode: Scrub', st)

        loop = page.evaluate("""async () => {
          $('rf').value = ''; $('rt').value = '';
          cur.f = 2;
          if (typeof sync === 'function') sync();
          const origPlayAud = window.playAud;
          const played = [];
          window.playAud = function (t) { played.push(t); };
          try {
            const started = await window.__startAudition({ mode: 'scrub', loop: true, source: 'smoke-loop' });
            await new Promise(r => setTimeout(r, 720));
            const st = Object.assign({}, window.__auditionState || {});
            const second = played.length > 1 ? played[1] : null;
            const first = played.length ? played[0] : null;
            return { started, played, first, second, loops: st.loops, active: st.active,
                     fromFrame: st.fromFrame, toFrame: st.toFrame, loop: st.loop };
          } finally {
            window.playAud = origPlayAud;
            if (window.__stopAudition) window.__stopAudition(true);
          }
        }""")
        ok('scrub audition loops from the auditioned start frame (playhead tail)',
           loop['started'] and loop['fromFrame'] == 2 and loop['toFrame'] == 7 and loop['loop'] is True
           and loop['loops'] >= 1 and loop['first'] is not None and loop['second'] is not None
           and abs(loop['first'] - loop['second']) < 1e-6 and abs(loop['first'] - (2 / 12)) < 1e-6,
           loop)

        page.evaluate("""async () => {
          $('rf').value = '2'; $('rt').value = '5';
          $('rf').dispatchEvent(new Event('change', { bubbles: true }));
          $('rt').dispatchEvent(new Event('change', { bubbles: true }));
          if (window.__syncTransportUI) window.__syncTransportUI();
          if (window.__setTransportMode) window.__setTransportMode('play', true);
          if (window.__startAudition) await window.__startAudition({ mode: 'range', loop: true, source: 'range' });
        }""")
        page.wait_for_function("() => window.__auditionState && window.__auditionState.active", timeout=5000)
        page.evaluate("""() => {
          const w = document.getElementById('wave');
          const r = w.getBoundingClientRect();
          w.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + r.width * 0.6, clientY: r.top + 20, bubbles: true }));
          w.dispatchEvent(new PointerEvent('pointerup', { clientX: r.left + r.width * 0.6, clientY: r.top + 20, bubbles: true }));
        }""")
        page.wait_for_timeout(150)
        stopped = page.evaluate("() => !(window.__auditionState && window.__auditionState.active)")
        ok('waveform pointerdown stops an active audition', stopped, stopped)

        # ---- post-57 C4: audition follows timeline + per-track audition exclusion ----
        follow = page.evaluate("""async () => {
          const s = SC[si];
          $('rf').value = '2'; $('rt').value = '5';
          $('rf').dispatchEvent(new Event('change', { bubbles: true }));
          $('rt').dispatchEvent(new Event('change', { bubbles: true }));
          const af = $('audFollowTimeline');
          af.checked = true; af.dispatchEvent(new Event('change', { bubbles: true }));
          if (window.__setTransportMode) window.__setTransportMode('scrub', true);
          if (window.__stopAudition) window.__stopAudition(true);
          cur.f = 1; if (typeof sync === 'function') sync();
          const started = await window.__startAudition({ mode: 'scrub', loop: true, source: 'smoke-follow' });
          await new Promise(r => setTimeout(r, 300));
          const during = { f: cur.f, active: !!(window.__auditionState && window.__auditionState.active), flag: !!s.audFollow };
          if (window.__stopAudition) window.__stopAudition(true);
          await new Promise(r => setTimeout(r, 40));
          return { started, during, rafCleared: !window.__auditionFollowRaf, saved: !!s.audFollow };
        }""")
        ok('audition follows timeline advances playhead while audio-only audition runs',
           follow['started'] and follow['during']['active'] and follow['during']['flag']
           and follow['during']['f'] > 1 and follow['rafCleared'] and follow['saved'], follow)

        excl = page.evaluate("""() => {
          const s = SC[si];
          const tiny = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
          s.audioCues = { d: [], m: [{ id: 'm1', name: 'Music', src: tiny, sourceDur: 1, start: 0, dur: 1, gain: 1, sync: 'stream' }], f: [] };
          const box = $('audExM');
          box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true }));
          if (window.__stopCuePreview) window.__stopCuePreview();
          if (typeof playAud === 'function') playAud(0, 0, 0, 0, s, { audition: true });
          const excludedNodes = (window.__cuePreviewNodes || []).length;
          if (window.__stopCuePreview) window.__stopCuePreview();
          if (typeof playAud === 'function') playAud(0, 0, 0, 0, s, { audition: false });
          const normalNodes = (window.__cuePreviewNodes || []).length;
          if (window.__stopCuePreview) window.__stopCuePreview();
          if (typeof save === 'function') save();
          const ps = pack().scenes[0];
          return { flag: !!(s.audExclude && s.audExclude.m), excludedNodes, normalNodes,
                   packEx: !!(ps.audExclude && ps.audExclude.m), followPack: !!ps.audFollow };
        }""")
        ok('per-track audition exclusion silences the track only during audition and persists',
           excl['flag'] and excl['excludedNodes'] == 0 and excl['normalNodes'] > 0
           and excl['packEx'] and excl['followPack'], excl)

        page.evaluate("() => { if (window.__stopAudition) window.__stopAudition(true); }")
        ok('no page errors', not errors, errors[:5])
        browser.close()

    passed = sum(1 for _, cond, _ in CHECKS if cond)
    print('%d/%d checks passed' % (passed, len(CHECKS)))
    if any(not cond for _, cond, _ in CHECKS):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
