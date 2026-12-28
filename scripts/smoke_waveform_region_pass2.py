"""Playwright smoke: waveform region selection / markers UX pass 2.

Covers draggable region body (frame-snapped move, clamping, undo/redo), preserved
click-scrub / Alt-Shift endpoints / edge drag / trim-fade handles, dedicated
loop-region player mode (+ Range button wraps playback and shows indicator),
editable custom markers (add, drag, undo/redo, cue-bar edit, delete, persistence).
"""
import json
import os

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHECKS = []


def ok(name, cond, detail=''):
    CHECKS.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))


def geom(page):
    return page.evaluate("""() => {
      const w = document.getElementById('wave');
      const r = w.getBoundingClientRect();
      const fps = 12;
      const total = frames.reduce((a, f) => a + Math.max(1, +f.h || 1), 0) / fps;
      const xAt = (fi) => {
        let t = 0;
        for (let k = 0; k < fi && k < frames.length; k++) t += Math.max(1, +frames[k].h || 1) / fps;
        return r.left + (t / Math.max(0.001, total)) * r.width;
      };
      const sy = r.height / Math.max(1, w.height);
      return {
        left: r.left, top: r.top, width: r.width, height: r.height,
        ch: w.height, sy: sy, xEnd: r.right,
        laneTop: w.height >= 60 ? 52 : Math.max(0, w.height - 12),
        x: Array.from({ length: 10 }, (_, i) => xAt(i))
      };
    }""")


def drag(page, x0, y0, x1, y1, steps=8):
    page.mouse.move(x0, y0)
    page.mouse.down()
    page.mouse.move(x1, y1, steps=steps)
    page.mouse.up()
    page.wait_for_timeout(160)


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

        # Bring the audio card / waveform into view.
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
          const wv = document.getElementById('wave');
          if (wv) { try { wv.scrollIntoView({ block: 'center' }); } catch (e) {} }
        }""")
        page.wait_for_timeout(200)

        # Reset to a small deterministic 8-frame scene with a clean waveform state.
        setup = page.evaluate("""async () => {
          while (frames.length < 8) frames.push(newFrame());
          frames.length = 8;
          SC[si].frames = frames;
          SC[si].waveMarkers = [];
          SC[si].fx = [];
          SC[si].fps = 12;
          FX = SC[si].fx;
          if ($('fps')) $('fps').value = 12;
          frames.forEach(f => { f.h = 1; delete f.beat; delete f.label; delete f.labelColor; });
          $('rf').value = ''; $('rt').value = '';
          if (window.__refreshFrameSel) window.__refreshFrameSel();
          if (window.__setLoopRegionMode) window.__setLoopRegionMode(false, true);
          if ($('lp')) $('lp').checked = true;
          cur.f = 2; cur.l = 0;
          if (typeof sync === 'function') sync();
          if (typeof drawWave === 'function') await drawWave();
          return {
            controls: ['loopRangeBtn', 'playLoopRegion', 'fwCueColor', 'fwWaveMarkerAdd'].every(id => !!$(id)),
            ch: $('wave').height, cssH: $('wave').getBoundingClientRect().height,
            handles: Array.isArray(window.__waveHandles) ? window.__waveHandles.length : -1,
            mode: !!window.__loopRegionMode
          };
        }""")
        ok('pass 2 waveform controls exist', setup['controls'], setup)
        ok('waveform canvas has tall marker lane', setup['ch'] >= 60 and setup['cssH'] >= 60, setup)
        ok('per-track trim/fade handles still present', setup['handles'] >= 12, setup)
        ok('loop-region mode starts off', setup['mode'] is False, setup)

        g = geom(page)
        y_safe = g['top'] + 48 * g['sy']

        # 1) Drag-select a From/To region (frames 2..4 -> rf=2, rt=5).
        drag(page, g['x'][1] + 2, y_safe, g['x'][4] + 2, y_safe)
        r = page.evaluate("() => ({ rf: $('rf').value, rt: $('rt').value })")
        ok('drag-select sets From/To region', r['rf'] == '2' and r['rt'] == '5', r)

        # 2) Drag inside the region body to move both endpoints together (+1 frame).
        g = geom(page)
        drag(page, g['x'][2] + 2, y_safe, g['x'][3] + 2, y_safe)
        r = page.evaluate("() => ({ rf: $('rf').value, rt: $('rt').value })")
        ok('dragging region body shifts From/To together snapped to frames', r['rf'] == '3' and r['rt'] == '6', r)

        # Undo/redo restores range fields too.
        page.click('#undo')
        page.wait_for_timeout(80)
        ru = page.evaluate("() => ({ rf: $('rf').value, rt: $('rt').value })")
        ok('undo restores region position after body drag', ru['rf'] == '2' and ru['rt'] == '5', ru)
        page.click('#redo')
        page.wait_for_timeout(80)
        rr = page.evaluate("() => ({ rf: $('rf').value, rt: $('rt').value })")
        ok('redo re-applies region move after body drag', rr['rf'] == '3' and rr['rt'] == '6', rr)

        # 3) Body drag clamps at timeline end while preserving length (2..5 -> 4..7).
        g = geom(page)
        drag(page, g['x'][3] + 2, y_safe, g['xEnd'] - 1, y_safe)
        rc = page.evaluate("() => ({ rf: $('rf').value, rt: $('rt').value })")
        ok('region body drag clamps to last frame and keeps length', rc['rf'] == '5' and rc['rt'] == '8', rc)
        page.click('#undo')
        page.wait_for_timeout(80)
        rc2 = page.evaluate("() => ({ rf: $('rf').value, rt: $('rt').value })")
        ok('undo after clamped region drag restores range', rc2['rf'] == '3' and rc2['rt'] == '6', rc2)

        # 4) Clicking inside a region without dragging still scrubs and leaves range intact.
        g = geom(page)
        page.mouse.click(g['x'][4] + 2, y_safe)
        page.wait_for_timeout(100)
        clk = page.evaluate("() => ({ f: cur.f, rf: $('rf').value, rt: $('rt').value })")
        ok('click inside region still scrubs without moving range', clk['f'] == 4 and clk['rf'] == '3' and clk['rt'] == '6', clk)

        # 5) Edge drag still resizes the range endpoint.
        g = geom(page)
        drag(page, g['x'][2] + 1, y_safe, g['x'][1] + 2, y_safe)
        edge = page.evaluate("() => ({ rf: $('rf').value, rt: $('rt').value })")
        ok('edge drag still resizes From endpoint', edge['rf'] == '2' and edge['rt'] == '6', edge)

        # 6) Alt/Shift endpoint clicks still work.
        g = geom(page)
        page.keyboard.down('Alt')
        page.mouse.click(g['x'][0] + 2, y_safe)
        page.keyboard.up('Alt')
        page.wait_for_timeout(80)
        page.keyboard.down('Shift')
        page.mouse.click(g['x'][5] + 2, y_safe)
        page.keyboard.up('Shift')
        page.wait_for_timeout(80)
        mod = page.evaluate("() => ({ rf: $('rf').value, rt: $('rt').value })")
        ok('Alt/Shift click still set In/Out endpoints', mod['rf'] == '1' and mod['rt'] == '6', mod)

        # 7) Dedicated loop-region mode + play-range button.
        page.evaluate("""() => {
          const setR = (a, b) => {
            const rf = $('rf'), rt = $('rt');
            rf.value = String(a); rt.value = String(b);
            rf.dispatchEvent(new Event('change', { bubbles: true }));
            rt.dispatchEvent(new Event('change', { bubbles: true }));
          };
          setR(2, 4);
          cur.f = 5; sync(); drawWave();
        }""")
        page.wait_for_timeout(80)
        page.click('#loopRangeBtn')
        page.wait_for_timeout(120)
        lm = page.evaluate("""() => ({
          mode: !!window.__loopRegionMode, lp: $('lp').checked,
          on: $('loopRangeBtn').classList.contains('on'),
          pressed: $('loopRangeBtn').getAttribute('aria-pressed'),
          playDisabled: $('playLoopRegion').disabled,
          waveTime: $('waveTime').textContent
        })""")
        ok('Loop range enables loop-region mode, Loop, and badge text',
           lm['mode'] and lm['lp'] and lm['on'] and lm['pressed'] == 'true' and
           (not lm['playDisabled']) and 'LOOP f2-f4' in lm['waveTime'], lm)

        # Play the region via dedicated button; playback should wrap and stay playing.
        page.evaluate("() => { cur.f = 5; sync(); }")
        page.evaluate("() => document.getElementById('playLoopRegion').click()")
        started = page.evaluate("() => ({ f: cur.f, mode: !!window.__loopRegionMode, lp: $('lp').checked })")
        ok('Range play jumps to region start synchronously', started['f'] == 1 and started['mode'] and started['lp'], started)
        page.wait_for_function('() => playing === true', timeout=3000)
        page.wait_for_timeout(700)
        looped = page.evaluate("() => ({ playing: !!playing, f: cur.f, rng: window.__waveRangeInfo ? window.__waveRangeInfo() : null })")
        ok('loop-region playback wraps inside From/To range instead of stopping',
           looped['playing'] and 1 <= looped['f'] <= 3 and looped['rng'] and looped['rng']['a'] == 1 and looped['rng']['b'] == 3, looped)
        page.evaluate("() => { if (playing) stop(); }")
        page.wait_for_timeout(60)

        # Toggle off restores Loop state and clears indicator.
        page.click('#loopRangeBtn')
        page.wait_for_timeout(100)
        off = page.evaluate("() => ({ mode: !!window.__loopRegionMode, on: $('loopRangeBtn').classList.contains('on'), pressed: $('loopRangeBtn').getAttribute('aria-pressed'), waveTime: $('waveTime').textContent })")
        ok('Loop range toggles off and clears loop-region indicator',
           (not off['mode']) and (not off['on']) and off['pressed'] == 'false' and 'LOOP' not in off['waveTime'], off)

        # Clearing the range turns mode off and disables Range play.
        page.click('#loopRangeBtn')
        page.wait_for_timeout(80)
        page.click('#clrRange')
        page.wait_for_timeout(120)
        cleared = page.evaluate("() => ({ mode: !!window.__loopRegionMode, rf: $('rf').value, rt: $('rt').value, dis: $('playLoopRegion').disabled })")
        ok('clearing range exits loop-region mode and disables Range play',
           (not cleared['mode']) and cleared['rf'] == '' and cleared['rt'] == '' and cleared['dis'], cleared)

        # 8) Editable custom markers: add at current frame with name/color.
        page.evaluate("""() => {
          cur.f = 2; sync();
          $('fwCueName').value = 'Drop';
          $('fwCueColor').value = '#ff7a59';
          document.getElementById('fwWaveMarkerAdd').click();
        }""")
        page.wait_for_timeout(160)
        mk = page.evaluate("""() => {
          const wm = SC[si].waveMarkers || [];
          const w = document.getElementById('wave');
          const g = w.getContext('2d');
          const r = w.getBoundingClientRect();
          const sy = r.height / Math.max(1, w.height);
          const laneTop = w.height >= 60 ? 52 : Math.max(0, w.height - 12);
          const total = frames.reduce((a, f) => a + (f.h || 1), 0) / 12;
          let t = 0; for (let k = 0; k < 2; k++) t += (frames[k].h || 1) / 12;
          const x = Math.round((t / total) * w.width);
          const px = Array.from(g.getImageData(Math.max(0, x + 2), laneTop + 3, 1, 1).data);
          return {
            markers: wm.map(m => ({ f: m.f, label: m.label, color: m.color })),
            sel: $('fwCueSel').value,
            hasOpt: [...$('fwCueSel').options].some(o => o.value === 'marker:0'),
            px, sy, laneTop
          };
        }""")
        ok('+ Marker adds custom marker with name/color at current frame',
           mk['markers'] == [{'f': 2, 'label': 'Drop', 'color': '#ff7a59'}] and mk['sel'] == 'marker:0' and mk['hasOpt'], mk)
        ok('marker pin renders in bottom marker lane',
           mk['px'][0] > 180 and 70 <= mk['px'][1] <= 180 and mk['px'][2] < 150, mk['px'])

        # Pack/unpack persistence check (capture packed payload for round-trip later).
        packed = page.evaluate("() => { const p = pack(); return JSON.parse(JSON.stringify(p.scenes[0].waveMarkers || [])); }")
        ok('custom markers persist in project pack', packed == [{'f': 2, 'label': 'Drop', 'color': '#ff7a59'}], packed)

        # Drag marker pin from frame 2 to frame 4.
        g = geom(page)
        y_marker = g['top'] + (g['laneTop'] + 4) * g['sy']
        drag(page, g['x'][2] + 2, y_marker, g['x'][4] + 2, y_marker)
        mdrag = page.evaluate("() => { const m = (SC[si].waveMarkers || [])[0] || {}; return { f: m.f, label: m.label }; }")
        ok('dragging marker pin snaps marker to target frame', mdrag['f'] == 4 and mdrag['label'] == 'Drop', mdrag)

        page.click('#undo')
        page.wait_for_timeout(90)
        mu = page.evaluate("() => ((SC[si].waveMarkers || [])[0] || {}).f")
        ok('undo restores marker frame after marker drag', mu == 2, mu)
        page.click('#redo')
        page.wait_for_timeout(90)
        mr = page.evaluate("() => ((SC[si].waveMarkers || [])[0] || {}).f")
        ok('redo re-applies marker frame after marker drag', mr == 4, mr)
        page.evaluate("() => drawWave()")
        page.wait_for_timeout(120)

        # Cue bar edits marker name/frame/color.
        page.select_option('#fwCueSel', 'marker:0')
        page.wait_for_timeout(60)
        page.fill('#fwCueName', 'Hit')
        page.fill('#fwCueFrame', '6')
        page.evaluate("() => { const c = $('fwCueColor'); c.value = '#33d17a'; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); }")
        dis = page.evaluate("() => ({ dur: $('fwCueDur').disabled, fi: $('fwCueFadeIn').disabled, fo: $('fwCueFadeOut').disabled })")
        ok('cue bar disables FX duration/fade for marker cues', dis['dur'] and dis['fi'] and dis['fo'], dis)
        page.click('#fwCueApply')
        page.wait_for_timeout(140)
        edit = page.evaluate("() => { const m = (SC[si].waveMarkers || [])[0] || {}; return { f: m.f, label: m.label, color: m.color, cur: cur.f }; }")
        ok('cue bar edits marker label, frame, and color',
           edit['f'] == 5 and edit['label'] == 'Hit' and edit['color'] == '#33d17a' and edit['cur'] == 5, edit)
        page.click('#undo')
        page.wait_for_timeout(90)
        eundo = page.evaluate("() => { const m = (SC[si].waveMarkers || [])[0] || {}; return { f: m.f, label: m.label, color: m.color }; }")
        ok('undo restores marker edit from cue bar', eundo == {'f': 4, 'label': 'Drop', 'color': '#ff7a59'}, eundo)
        page.click('#redo')
        page.wait_for_timeout(90)
        ered = page.evaluate("() => { const m = (SC[si].waveMarkers || [])[0] || {}; return { f: m.f, label: m.label, color: m.color }; }")
        ok('redo re-applies marker edit from cue bar', ered == {'f': 5, 'label': 'Hit', 'color': '#33d17a'}, ered)
        page.evaluate("() => drawWave()")
        page.wait_for_timeout(120)

        # Delete marker + undo.
        page.select_option('#fwCueSel', 'marker:0')
        page.wait_for_timeout(60)
        page.click('#fwCueDel')
        page.wait_for_timeout(120)
        deleted = page.evaluate("() => (SC[si].waveMarkers || []).length")
        ok('Del removes selected custom marker', deleted == 0, deleted)
        page.click('#undo')
        page.wait_for_timeout(90)
        restored = page.evaluate("() => { const m = (SC[si].waveMarkers || [])[0] || null; return m ? { f: m.f, label: m.label, color: m.color } : null; }")
        ok('undo restores deleted custom marker', restored == {'f': 5, 'label': 'Hit', 'color': '#33d17a'}, restored)

        # Round-trip through unpack.
        roundtrip = page.evaluate("""async () => {
          const p = pack();
          await unpack(p);
          const wm = (SC[si].waveMarkers || []).map(m => ({ f: m.f, label: m.label, color: m.color }));
          if (typeof sync === 'function') sync();
          if (typeof drawWave === 'function') await drawWave();
          return wm;
        }""")
        ok('custom markers survive project unpack round-trip',
           roundtrip == [{'f': 5, 'label': 'Hit', 'color': '#33d17a'}], roundtrip)

        browser.close()

    fails = [c for c in CHECKS if not c[1]]
    print('CHECKS', len(CHECKS), 'PASS', len(CHECKS) - len(fails), 'FAIL', len(fails))
    print('PAGE ERRORS', json.dumps(errors[:8]))
    if fails or errors:
        raise AssertionError('waveform pass 2 smoke failed: ' + json.dumps({'fails': fails, 'errors': errors[:5]}))


if __name__ == '__main__':
    main()
