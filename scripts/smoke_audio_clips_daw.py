"""Playwright smoke: multi-clip audio waveform / properties editor + DAW transport options (post-57 C4).

Covers:
- Multi-clip cue panel controls and waveform clip lane (clip bars, Stop markers, handles).
- Selecting a clip populates properties; editing name/gain/start/sync/loop/color/fades persists.
- Keyed gain lane: add/remove gain keys at the playhead, key handle drag.
- Waveform drag: right-edge trim, move clip body, Stop marker targeting selected clip, add/dup/delete.
- Looping clip offline mixdown (source repeats across scene).
- Audition follows timeline toggle + per-track audition exclusion persistence; pack/unpack round-trip.
"""
import base64
import math
import os
import struct
import wave

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
SR = 48000
CHECKS = []
errors = []


def ok(name, cond, detail=''):
    CHECKS.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))


def sine_wav_data_uri(seconds, amp, freq, rate=SR):
    n = int(round(seconds * rate))
    peak = int(round(amp * 32767))
    frames = bytearray()
    for i in range(n):
        v = int(round(peak * math.sin(2.0 * math.pi * freq * i / rate)))
        frames += struct.pack('<h', max(-32768, min(32767, v)))
    buf = bytearray()
    buf += b'RIFF' + struct.pack('<I', 36 + len(frames)) + b'WAVE'
    buf += b'fmt ' + struct.pack('<IHHIIHH', 16, 1, 1, rate, rate * 2, 2, 16)
    buf += b'data' + struct.pack('<I', len(frames)) + frames
    return 'data:audio/wav;base64,' + base64.b64encode(bytes(buf)).decode('ascii')


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
            headless=True,
        )
        page = browser.new_context(viewport={'width': 1400, 'height': 900}).new_page()
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.goto(HTML, wait_until='load')
        page.wait_for_function('() => !!window.__flipbookBooted', timeout=30000)
        page.wait_for_timeout(300)

        # Open the audio card so the waveform and cue panel are laid out.
        page.evaluate("""() => {
          const d = document.querySelector('details.card[data-card="audio"]');
          const pane = d && d.closest ? d.closest('.phase-pane') : null;
          if (pane && pane.id) {
            const tab = document.querySelector('.phase-tabs button[data-phase="' + pane.id + '"]');
            if (tab) tab.click();
          }
          if (d) d.open = true;
        }""")
        page.wait_for_timeout(120)

        setup = page.evaluate("""() => {
          const s = SC[si];
          while (frames.length < 12) frames.push(newFrame());
          frames.length = 12;
          frames.forEach(f => { f.h = 1; });
          s.frames = frames; s.fps = 12; if ($('fps')) $('fps').value = '12';
          s.fx = []; FX = s.fx; s.waveMarkers = [];
          s.audFollow = false; s.audExclude = { d: false, m: false, f: false };
          if ($('audFollowTimeline')) $('audFollowTimeline').checked = false;
          ['audExD', 'audExM', 'audExF'].forEach(id => { if ($(id)) $(id).checked = false; });
          if (window.__stopAudition) window.__stopAudition(true);
          if (window.__setTransportMode) window.__setTransportMode('play', true);
          const tiny = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
          s.audioCues = {
            d: [
              { id: 'c1', name: 'Dialogue A', src: tiny, sourceDur: 2, start: 0.0, offset: 0, dur: 0.5, gain: 1, fadeIn: 0, fadeOut: 0, pan: 0, muted: false, loop: false, sync: 'stream', color: '#4fb0ff' },
              { id: 'c2', name: 'Dialogue B', src: tiny, sourceDur: 2, start: 0.6, offset: 0, dur: 0.4, gain: 0.8, fadeIn: 0, fadeOut: 0, pan: 0, muted: false, loop: false, sync: 'stream', color: '#7ee787' },
              { id: 's1', name: 'Stop A', start: 0.9, offset: 0, dur: 0, gain: 1, fadeIn: 0, fadeOut: 0, pan: 0, muted: false, loop: false, sync: 'stop', stopTarget: 'c1', color: '#ff6b6b' }
            ],
            m: [], f: []
          };
          window.__selCue = { key: 'd', id: null };
          if ($('cueTrack')) $('cueTrack').value = 'd';
          s.audioCues = window.AvaAudioMix.normCueBank(s.audioCues);
          cur.f = 0; cur.l = 0;
          if (typeof sync === 'function') sync();
          return true;
        }""")
        page.wait_for_timeout(100)
        page.evaluate("async () => { if (typeof drawWave === 'function') await drawWave(); }")
        page.wait_for_timeout(120)

        ctrl = page.evaluate("""() => ['cuePanel', 'cueTrack', 'cueSel', 'cueName', 'cueStart', 'cueOffset', 'cueDur',
          'cueGain', 'cueFi', 'cueFo', 'cuePan', 'cueSync', 'cueLoop', 'cueMute', 'cueColor', 'cueAdd', 'cueDup',
          'cueDel', 'cueStop', 'cueKeyAdd', 'cueKeyDel', 'audFollowTimeline', 'audExD', 'audExM', 'audExF']
          .every(id => !!document.getElementById(id))""")
        ok('cue panel, properties and audition controls exist', ctrl)

        lane = page.evaluate("""async () => {
          await drawWave();
          const rects = (window.__cueRects || []).filter(r => r.key === 'd');
          const handles = (window.__waveHandles || []).filter(h => h.key === 'd');
          return { rects: rects.map(r => r.id), handles: handles.map(h => h.kind) };
        }""")
        ok('waveform cue lane draws clip bars, stop marker and handles',
           lane['rects'] == ['c1', 'c2', 's1']
           and lane['handles'].count('cueL') == 2 and lane['handles'].count('cueR') == 2, lane)

        # Select c1 through the clip select and verify panel populates.
        sel = page.evaluate("""() => {
          const sel = $('cueSel');
          sel.value = 'c1'; sel.dispatchEvent(new Event('change', { bubbles: true }));
          return { name: $('cueName').value, gain: $('cueGain').value, sync: $('cueSync').value,
                   sel: window.__selCue && window.__selCue.id };
        }""")
        ok('selecting a clip populates its properties', sel['name'] == 'Dialogue A' and sel['gain'] == '1'
           and sel['sync'] == 'stream' and sel['sel'] == 'c1', sel)

        # Edit properties via UI inputs.
        edited = page.evaluate("""() => {
          const setv = (id, v) => { const el = $(id); el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
          setv('cueName', 'Dialogue A!'); setv('cueGain', '0.5'); setv('cueStart', '0.1');
          setv('cueFi', '0.1'); setv('cueFo', '0.05'); setv('cuePan', '0.25'); setv('cueSync', 'stream');
          setv('cueColor', '#ff00ff');
          const lp = $('cueLoop'); lp.checked = true; lp.dispatchEvent(new Event('change', { bubbles: true }));
          const c = SC[si].audioCues.d.find(x => x.id === 'c1');
          return { name: c.name, gain: c.gain, start: c.start, fi: c.fadeIn, fo: c.fadeOut, pan: c.pan,
                   loop: c.loop, color: c.color, sync: c.sync };
        }""")
        ok('per-clip properties update the cue model (name/gain/start/fades/pan/sync/loop/color)',
           edited['name'] == 'Dialogue A!' and abs(edited['gain'] - 0.5) < 1e-6
           and abs(edited['start'] - 0.1) < 1e-6 and abs(edited['fi'] - 0.1) < 1e-6
           and abs(edited['fo'] - 0.05) < 1e-6 and abs(edited['pan'] - 0.25) < 1e-6
           and edited['loop'] is True and edited['color'] == '#ff00ff' and edited['sync'] == 'stream', edited)

        # Keyed gain lane: add keys at two playhead positions, then remove the nearest.
        keys = page.evaluate("""() => {
          cur.f = 3; if (typeof sync === 'function') sync();
          $('cueKeyAdd').click();
          cur.f = 6; if (typeof sync === 'function') sync();
          $('cueKeyAdd').click();
          let c = SC[si].audioCues.d.find(x => x.id === 'c1');
          const afterAdd = (c.keys || []).map(k => ({ t: k.t, v: k.v }));
          $('cueKeyDel').click();
          c = SC[si].audioCues.d.find(x => x.id === 'c1');
          return { afterAdd, afterDel: (c.keys || []).length };
        }""")
        ok('keyed gain lane adds keys at playhead and deletes nearest key',
           len(keys['afterAdd']) == 2 and keys['afterDel'] == 1
           and all(k['v'] > 0 for k in keys['afterAdd']), keys)

        # Drag the right trim handle on the waveform canvas.
        trim = page.evaluate("""async () => {
          await drawWave();
          const w = $('wave'); w.scrollIntoView({ block: 'center' });
          const h = (window.__waveHandles || []).find(x => x.kind === 'cueR' && x.cueId === 'c1');
          const r = w.getBoundingClientRect();
          const c = SC[si].audioCues.d.find(x => x.id === 'c1');
          return { hx: r.left + h.x, hy: r.top + h.y, x: h.x, y: h.y, dur: c.dur, w: r.width, cw: w.width };
        }""")
        page.mouse.move(trim['hx'], trim['hy'])
        page.mouse.down()
        page.mouse.move(trim['hx'] + min(40, max(0, trim['cw'] - trim['x'] - 6)), trim['hy'], steps=4)
        page.mouse.up()
        page.wait_for_timeout(120)
        after_trim = page.evaluate("""() => {
          const c = SC[si].audioCues.d.find(x => x.id === 'c1');
          return { dur: c.dur, loop: c.loop };
        }""")
        ok('dragging clip right-edge handle trims duration and clears loop',
           after_trim['dur'] > trim['dur'] + 0.05 and after_trim['loop'] is False, {'before': trim, 'after': after_trim})

        # Click/drag clip body of c2 to move its start (selects it too).
        body = page.evaluate("""async () => {
          await drawWave();
          const w = $('wave'); const r = w.getBoundingClientRect();
          const q = (window.__cueRects || []).find(x => x.key === 'd' && x.id === 'c2');
          const c = SC[si].audioCues.d.find(x => x.id === 'c2');
          return { x: r.left + (q.x0 + q.x1) / 2, y: r.top + (q.y0 + q.y1) / 2, start: c.start, left: r.left, top: r.top, q: q };
        }""")
        page.mouse.move(body['x'], body['y'])
        page.mouse.down()
        page.mouse.move(body['x'] + 30, body['y'], steps=4)
        page.mouse.up()
        page.wait_for_timeout(120)
        after_move = page.evaluate("""() => {
          const c = SC[si].audioCues.d.find(x => x.id === 'c2');
          return { start: c.start, sel: window.__selCue && window.__selCue.id, name: $('cueName').value };
        }""")
        ok('dragging clip body moves its start and selects it',
           abs(after_move['start'] - body['start']) > 0.01 and after_move['sel'] == 'c2'
           and after_move['name'] == 'Dialogue B', {'before': body, 'after': after_move})

        # Add Stop marker targeted at selected c2, then delete it; add/dup/delete clip.
        ops = page.evaluate("""() => {
          const before = SC[si].audioCues.d.length;
          $('cueStop').click();
          const afterStop = SC[si].audioCues.d;
          const stop = afterStop.find(x => x.name && x.name.indexOf('Stop Dialogue B') === 0);
          const stopInfo = stop ? { sync: stop.sync, target: stop.stopTarget } : null;
          const afterStopLen = afterStop.length;
          $('cueDel').click();
          const afterDelLen = SC[si].audioCues.d.length;
          // select c1 then add a clip from its source; dup it; delete the dup; delete the added clip
          const sel = $('cueSel'); sel.value = 'c1'; sel.dispatchEvent(new Event('change', { bubbles: true }));
          const n0 = SC[si].audioCues.d.length;
          $('cueAdd').click();
          const n1 = SC[si].audioCues.d.length;
          const addedId = window.__selCue && window.__selCue.id;
          const added = SC[si].audioCues.d.find(x => x.id === addedId);
          $('cueDup').click();
          const n2 = SC[si].audioCues.d.length;
          $('cueDel').click();
          const n3 = SC[si].audioCues.d.length;
          // delete the added clip too (select it back)
          sel.value = addedId; sel.dispatchEvent(new Event('change', { bubbles: true }));
          $('cueDel').click();
          const n4 = SC[si].audioCues.d.length;
          return { stopInfo, afterStopLen, afterDelLen, n0, n1, n2, n3, n4,
                   addedHasSrc: !!(added && (added.src || added.srcKey)) };
        }""")
        ok('Stop marker targets selected clip; add/dup/delete clip operations work',
           ops['stopInfo'] == {'sync': 'stop', 'target': 'c2'} and ops['afterStopLen'] == 4 and ops['afterDelLen'] == 3
           and ops['n1'] == ops['n0'] + 1 and ops['addedHasSrc'] and ops['n2'] == ops['n1'] + 1
           and ops['n3'] == ops['n1'] and ops['n4'] == ops['n0'], ops)

        # Looping cue offline mixdown: source repeats across the scene.
        loop_res = page.evaluate("""async (wav) => {
          const s = SC[si];
          frames.forEach(f => { f.h = 1; });
          s.frames = frames; s.fps = 10; if ($('fps')) $('fps').value = '10'; // 12 frames = 1.2s
          s.audioCues = window.AvaAudioMix.normCueBank({ d: [
            { id: 'lp', name: 'Loop', src: wav, start: 0, dur: 0, loop: true, gain: 1, sync: 'stream' }
          ] });
          const mix = await window.AvaAudioMix.renderOfflineMix([{ s, a: 0, b: 11 }], { sampleRate: 48000 });
          if (!mix) return { mix: false };
          const ch = mix.getChannelData(0), sr = mix.sampleRate;
          const peak = (t0, t1) => { let pk = 0; const i0 = Math.max(0, Math.round(t0 * sr)), i1 = Math.min(ch.length, Math.round(t1 * sr));
            for (let i = i0; i < i1; i++) pk = Math.max(pk, Math.abs(ch[i])); return pk; };
          return { mix: true, dur: mix.duration, early: peak(0.05, 0.25), late: peak(0.55, 0.75), tail: peak(0.95, 1.15) };
        }""", sine_wav_data_uri(0.35, 0.5, 440))
        ok('looping clip repeats source across later scene windows in offline mixdown',
           loop_res.get('mix') and abs(loop_res['dur'] - 1.2) < 0.01
           and loop_res['early'] > 0.05 and loop_res['late'] > 0.05 and loop_res['tail'] > 0.05, loop_res)

        # Audition options + pack/unpack persistence (loop/color/keys/audFollow/audExclude).
        persist = page.evaluate("""async () => {
          const s = SC[si];
          s.audioCues = window.AvaAudioMix.normCueBank({ d: [
            { id: 'keep', name: 'Keep', src: 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=',
              data: '', start: 0.2, dur: 0.6, gain: 0.7, loop: true, color: '#12ab34',
              keys: [{ t: 0, v: 0.2 }, { t: 0.3, v: 1 }], sync: 'stream' },
            { id: 'stop1', name: 'Stop', start: 0.5, sync: 'stop', stopTarget: 'keep' }
          ], m: [], f: [] });
          window.__selCue = { key: 'd', id: null };
          if ($('cueTrack')) { $('cueTrack').value = 'd'; }
          const af = $('audFollowTimeline'); af.checked = true; af.dispatchEvent(new Event('change', { bubbles: true }));
          const ex = $('audExM'); ex.checked = true; ex.dispatchEvent(new Event('change', { bubbles: true }));
          await drawWave();
          const beforeFollow = !!s.audFollow, beforeEx = !!(s.audExclude && s.audExclude.m);
          const packed = pack();
          const ps = packed.scenes[0];
          const pCue = (ps.audioCues && ps.audioCues.d || []).find(c => c.id === 'keep');
          const pStop = (ps.audioCues && ps.audioCues.d || []).find(c => c.id === 'stop1');
          const packInfo = { follow: !!ps.audFollow, exM: !!(ps.audExclude && ps.audExclude.m),
                             loop: !!(pCue && pCue.loop), color: pCue && pCue.color,
                             keys: pCue && pCue.keys && pCue.keys.length, stopTarget: pStop && pStop.stopTarget };
          await unpack(packed);
          const ru = SC[si];
          const uCue = (ru.audioCues && ru.audioCues.d || []).find(c => c.id === 'keep');
          const uStop = (ru.audioCues && ru.audioCues.d || []).find(c => c.id === 'stop1');
          const uiFollow = $('audFollowTimeline') && $('audFollowTimeline').checked;
          const uiExM = $('audExM') && $('audExM').checked;
          return { beforeFollow, beforeEx, packInfo, uiFollow, uiExM,
                   uFollow: !!ru.audFollow, uExM: !!(ru.audExclude && ru.audExclude.m),
                   uLoop: !!(uCue && uCue.loop), uColor: uCue && uCue.color,
                   uKeys: uCue && uCue.keys && uCue.keys.length, uStop: uStop && uStop.stopTarget };
        }""")
        ok('audition follow + per-track exclusion toggle save into scene and pack',
           persist['beforeFollow'] is True and persist['beforeEx'] is True
           and persist['packInfo']['follow'] is True and persist['packInfo']['exM'] is True, persist)
        ok('cue bank (loop/color/keys/stop target) and audition options round-trip through pack/unpack',
           persist['packInfo']['loop'] is True and persist['packInfo']['color'] == '#12ab34'
           and persist['packInfo']['keys'] == 2 and persist['packInfo']['stopTarget'] == 'keep'
           and persist['uFollow'] is True and persist['uExM'] is True and persist['uLoop'] is True
           and persist['uColor'] == '#12ab34' and persist['uKeys'] == 2 and persist['uStop'] == 'keep'
           and persist['uiFollow'] is True and persist['uiExM'] is True, persist)

        ok('no page errors', not errors, errors[:5])
        browser.close()

    passed = sum(1 for _, cond, _ in CHECKS if cond)
    print('%d/%d checks passed' % (passed, len(CHECKS)))
    if any(not cond for _, cond, _ in CHECKS):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
