"""Playwright smoke: shared sample-accurate offline audio mixdown (queue 36 pass 2).

Covers:
- Pure hold-aware timing helpers (frameTime / frameRange).
- Hold-aware FX clip placement in WAV/MP4/shared offline mix (matches preview).
- Multi-segment (multi-scene/range) mixdown through AvaAudioMix.renderOfflineMix.
- Per-track sync modes (Event/Start/Stop/Stream): UI persistence and offline export windows.
- Standalone HTML playback export embeds the rendered range audio and the
  exported runtime play/pause/scrub controls keep the hidden audio element in sync.
"""
import array
import base64
import math
import os
import re
import struct
import sys

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
SR = 48000
PAN = 1.0 / math.sqrt(2.0)
CHECKS = []
errors = []


def ok(name, cond, detail=''):
    CHECKS.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))


def sine_wav_data_uri(seconds, amp, freq, rate=SR):
    n = int(round(seconds * rate))
    peak = int(round(amp * 32767))
    data = b''.join(struct.pack('<h', int(round(peak * math.sin(2 * math.pi * freq * i / rate)))) for i in range(n))
    header = (b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt '
              + struct.pack('<IHHIIHH', 16, 1, 1, rate, rate * 2, 2, 16)
              + b'data' + struct.pack('<I', len(data)))
    return 'data:audio/wav;base64,' + base64.b64encode(header + data).decode('ascii')


def decode_wav(b64):
    raw = base64.b64decode(b64)
    if raw[:4] != b'RIFF' or raw[8:12] != b'WAVE':
        raise ValueError('not a WAV blob')
    pos = 12
    channels = 2
    rate = SR
    bits = 16
    pcm = b''
    while pos + 8 <= len(raw):
        tag = raw[pos:pos + 4]
        size = struct.unpack('<I', raw[pos + 4:pos + 8])[0]
        body = raw[pos + 8:pos + 8 + size]
        if tag == b'fmt ':
            channels = struct.unpack('<H', body[2:4])[0]
            rate = struct.unpack('<I', body[4:8])[0]
            bits = struct.unpack('<H', body[14:16])[0]
        elif tag == b'data':
            pcm = body
        pos += 8 + size + (size & 1)
    if bits != 16:
        raise ValueError('unexpected bits %s' % bits)
    samples = array.array('h')
    samples.frombytes(pcm[:len(pcm) - (len(pcm) % 2)])
    if sys.byteorder != 'little':
        samples.byteswap()
    return {'rate': rate, 'channels': channels, 'samples': samples, 'frames': len(samples) // channels}


def max_abs(wav, t0, t1):
    rate = wav['rate']
    ch = wav['channels']
    i0 = max(0, int(round(t0 * rate)))
    i1 = min(wav['frames'], int(round(t1 * rate)))
    s = wav['samples']
    peak = 0
    for i in range(i0, i1):
        base = i * ch
        for c in range(ch):
            v = abs(s[base + c])
            if v > peak:
                peak = v
    return peak / 32767.0


def main():
    dialog = sine_wav_data_uri(0.25, 0.5, 440)
    fxsrc = sine_wav_data_uri(0.3, 0.6, 220)
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
            headless=True,
        )
        ctx = browser.new_context(viewport={'width': 1400, 'height': 900})
        page = ctx.new_page()
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.goto(HTML, wait_until='load')
        page.wait_for_function('() => !!window.__flipbookBooted')

        setup = page.evaluate("""({dialog, fxsrc}) => {
          const d = document.querySelector('details.card[data-card="audio"]');
          const pane = d && d.closest ? d.closest('.phase-pane') : null;
          if (pane && pane.id) {
            const tab = document.querySelector('.phase-tabs button[data-phase="' + pane.id + '"]');
            if (tab) tab.click();
          }
          if (d) d.open = true;
          while (frames.length < 6) frames.push(newFrame());
          frames.length = 6;
          const holds = [2, 1, 1, 1, 1, 1];
          frames.forEach((f, i) => { f.h = holds[i]; delete f.beat; delete f.label; });
          const s = SC[si];
          s.frames = frames;
          s.fps = 10;
          s.auD = dialog; s.au = ''; s.au2 = ''; s.au2D = ''; s.au3 = ''; s.au3D = '';
          s.d1 = 0; s.d2 = 0; s.d3 = 0;
          s.dv = 100; s.mv = 40; s.fv = 70;
          s.dm = false; s.mm = false; s.fm = false;
          s.dp = 0; s.mpan = 0; s.fp = 0; s.afIn = 0; s.afOut = 0;
          s.amix = null;
          s.fx = [{n: 'HoldTone', f: 4, d: fxsrc, dur: 0.2, v: 1, fadeIn: 0, fadeOut: 0}];
          FX = s.fx;
          s._sceneScript = null;
          if ($('fps')) $('fps').value = 10;
          if ($('dv')) $('dv').value = 100;
          if ($('fv')) $('fv').value = 70;
          if ($('mv')) $('mv').value = 40;
          for (const id of ['d1','d2','d3','dp','mpan','fxpan','afIn','afOut']) { const el = $(id); if (el) el.value = 0; }
          for (const id of ['dm','mm','fm']) { const el = $(id); if (el) el.checked = false; }
          if (window.__syncAudioMixUI) window.__syncAudioMixUI(null);
          const AM = window.AvaAudioMix;
          return {
            api: !!(AM && AM.renderOfflineMix && AM.audioBufferToWav && AM.hasSceneAudio && AM.frameTime && AM.frameRange),
            t4: AM.frameTime(s, 4),
            t1: AM.frameTime(s, 1),
            rng: AM.frameRange(s, 3, 5),
            hasAudio: AM.hasSceneAudio(s)
          };
        }""", {'dialog': dialog, 'fxsrc': fxsrc})
        ok('shared offline mix API is available', setup['api'], setup)
        ok('frameTime is hold-aware (frame 1 = 0.2s, frame 4 = 0.5s)',
           abs(setup['t1'] - 0.2) < 1e-9 and abs(setup['t4'] - 0.5) < 1e-9, setup)
        ok('frameRange reports hold-aware start/duration/scene duration',
           abs(setup['rng']['from'] - 0.4) < 1e-9 and abs(setup['rng']['dur'] - 0.3) < 1e-9
           and abs(setup['rng']['sceneDur'] - 0.7) < 1e-9, setup['rng'])
        ok('hasSceneAudio detects scene audio sources', setup['hasAudio'] is True, setup)

        render_js = """async ({a, b, multi}) => {
          const AM = window.AvaAudioMix;
          let mix;
          if (multi) mix = await AM.renderOfflineMix([{s: SC[si], a: 0, b: 2}, {s: SC[si], a: 3, b: 5}], {sampleRate: 48000});
          else mix = await AM.renderOfflineMix([{s: SC[si], a, b}], {sampleRate: 48000});
          if (!mix) return null;
          const wav = AM.audioBufferToWav(mix);
          const buf = await wav.arrayBuffer();
          const u8 = new Uint8Array(buf);
          let out = '';
          for (let i = 0; i < u8.length; i += 0x8000) out += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
          return btoa(out);
        }"""

        b64 = page.evaluate(render_js, {'a': 0, 'b': 5, 'multi': False})
        ok('shared mixdown returns PCM', bool(b64), bool(b64))
        if b64:
            wav = decode_wav(b64)
            ok('mixdown has exact hold-aware range length (0.7s)',
               wav['rate'] == SR and wav['channels'] == 2 and wav['frames'] == int(round(0.7 * SR)),
               {'rate': wav['rate'], 'frames': wav['frames']})
            ok('dialogue plays at scene start at scene volume',
               abs(max_abs(wav, 0.02, 0.2) - 0.5 * PAN) < 0.02, max_abs(wav, 0.02, 0.2))
            ok('FX clip is silent before its hold-aware frame 4 start (0.5s)',
               max_abs(wav, 0.32, 0.48) < 0.002, max_abs(wav, 0.32, 0.48))
            ok('FX clip starts at hold-aware frame boundary with clip gain * FX fader',
               abs(max_abs(wav, 0.54, 0.66) - 0.6 * 0.7 * PAN) < 0.02, max_abs(wav, 0.54, 0.66))

        multi_b64 = page.evaluate(render_js, {'a': 0, 'b': 5, 'multi': True})
        ok('multi-segment mixdown returns PCM', bool(multi_b64), bool(multi_b64))
        if multi_b64:
            mw = decode_wav(multi_b64)
            ok('multi-segment mixdown concatenates exact segment durations',
               mw['frames'] == int(round(0.7 * SR)), mw['frames'])
            ok('multi-segment mixdown places hold-aware FX across the segment seam',
               max_abs(mw, 0.32, 0.48) < 0.002
               and abs(max_abs(mw, 0.54, 0.66) - 0.6 * 0.7 * PAN) < 0.02,
               {'early': max_abs(mw, 0.32, 0.48), 'fx': max_abs(mw, 0.54, 0.66)})

        wav_b64 = page.evaluate("""async () => {
          const w = await window.__renderSceneRangeAudioWav(SC[si], 0, 5);
          if (!w) return null;
          const u8 = new Uint8Array(await w.arrayBuffer());
          let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
          return btoa(s);
        }""")
        ok('WAV exporter uses shared hold-aware mix', bool(wav_b64), bool(wav_b64))
        if wav_b64:
            ww = decode_wav(wav_b64)
            ok('WAV exporter FX placement matches hold-aware shared mix',
               max_abs(ww, 0.32, 0.48) < 0.002 and abs(max_abs(ww, 0.54, 0.66) - 0.6 * 0.7 * PAN) < 0.02,
               {'early': max_abs(ww, 0.32, 0.48), 'fx': max_abs(ww, 0.54, 0.66)})

        page.evaluate("""() => {
          window.__origShow = window.show;
          window.__captured = null;
          window.show = (el, msg, opts) => { window.__captured = { msg: msg, n: opts && opts.n, b: opts && opts.b }; };
        }""")
        page.evaluate("document.getElementById('exportMenu').classList.add('open')")
        page.click('#exhtml')
        page.wait_for_function("() => window.__captured && /^playback-/.test(window.__captured.n || '')", timeout=30000)
        html = page.evaluate("async () => await window.__captured.b.text()")
        ok('HTML playback export includes audio element and note',
           'id="au"' in html and 'Audio mix included.' in html and 'data:audio/wav;base64,' in html)
        ok('HTML playback runtime contains audio sync hooks',
           'function syncAu(' in html and 'au.onended=' in html and 'syncAu(false)' in html)
        m = re.search(r'<audio id="au"[^>]*src="data:audio/wav;base64,([^"]+)"', html)
        ok('HTML playback embeds rendered audio data URI', bool(m))
        if m:
            hw = decode_wav(m.group(1))
            ok('embedded HTML audio has the selected range length and mix levels',
               hw['rate'] == SR and hw['frames'] == int(round(0.7 * SR))
               and abs(max_abs(hw, 0.02, 0.2) - 0.5 * PAN) < 0.02
               and max_abs(hw, 0.32, 0.48) < 0.002
               and abs(max_abs(hw, 0.54, 0.66) - 0.6 * 0.7 * PAN) < 0.02,
               {'frames': hw['frames'], 'talk': max_abs(hw, 0.02, 0.2), 'fx': max_abs(hw, 0.54, 0.66)})

        rt = ctx.new_page()
        rt.on('pageerror', lambda exc: errors.append('runtime: ' + str(exc)))
        rt.set_content(html, wait_until='load')
        rt.wait_for_function("() => { const a = document.getElementById('au'); return a && a.readyState >= 1 && isFinite(a.duration) && a.duration > 0.5; }", timeout=15000)
        rt.click('#p')
        rt.wait_for_timeout(260)
        playing = rt.evaluate("() => { const a = document.getElementById('au'); return { paused: a.paused, t: a.currentTime, label: document.getElementById('p').textContent }; }")
        ok('standalone HTML playback plays embedded audio with frames',
           playing['paused'] is False and playing['t'] > 0.05 and playing['label'] == 'Pause', playing)
        rt.click('#p')
        rt.wait_for_timeout(80)
        paused = rt.evaluate("() => { const a = document.getElementById('au'); return { paused: a.paused, label: document.getElementById('p').textContent }; }")
        ok('standalone HTML playback pauses embedded audio', paused['paused'] is True and paused['label'] == 'Play', paused)
        rt.evaluate("""() => { const s = document.getElementById('s'); s.value = '4'; s.dispatchEvent(new Event('input', { bubbles: true })); }""")
        rt.wait_for_timeout(80)
        scrubbed = rt.evaluate("() => { const a = document.getElementById('au'); return { t: a.currentTime, paused: a.paused }; }")
        ok('standalone HTML scrub seeks embedded audio to hold-aware frame start',
           scrubbed['paused'] is True and abs(scrubbed['t'] - 0.5) < 0.08, scrubbed)
        rt.close()

        # ---- post-57 C5: optional compact HTML audio payload (16 kHz mono 8-bit WAV) ----
        page.evaluate("""() => {
          const cb = document.getElementById('expCompactAudio');
          if (cb) cb.checked = false;
          window.__captured = null;
          document.getElementById('exportMenu').classList.add('open');
        }""")
        page.click('#exhtml')
        page.wait_for_function("() => window.__captured && /^playback-/.test(window.__captured.n || '')", timeout=30000)
        full_html = page.evaluate("async () => await window.__captured.b.text()")
        full_audio = page.evaluate("() => window.__lastHtmlPlaybackExport && window.__lastHtmlPlaybackExport.audio")
        page.evaluate("""() => {
          const cb = document.getElementById('expCompactAudio'); cb.checked = true;
          window.__captured = null;
        }""")
        page.click('#exhtml')
        page.wait_for_function("() => window.__captured && /^playback-/.test(window.__captured.n || '')", timeout=30000)
        compact_html = page.evaluate("async () => await window.__captured.b.text()")
        compact_audio = page.evaluate("() => window.__lastHtmlPlaybackExport && window.__lastHtmlPlaybackExport.audio")
        ok('Export menu exposes Compact audio toggle and reports payload sizes',
           page.locator('#expCompactAudio').count() == 1
           and full_audio and full_audio.get('compact') is False
           and compact_audio and compact_audio.get('compact') is True
           and compact_audio.get('rawBytes', 0) > compact_audio.get('bytes', 0)
           and compact_audio.get('bytes', 10 ** 9) < full_audio.get('bytes', 0)
           and len(compact_html or '') < len(full_html or ''),
           {'full': full_audio, 'compact': compact_audio, 'len_full': len(full_html or ''), 'len_compact': len(compact_html or '')})
        mc = re.search(r'<audio id="au"[^>]*src="data:audio/wav;base64,([^"]+)"', compact_html or '')
        ok('compact HTML export embeds a 16 kHz mono 8-bit WAV data URI', bool(mc))
        if mc and full_audio:
            craw = base64.b64decode(mc.group(1))
            crate = struct.unpack('<I', craw[24:28])[0]
            cch = struct.unpack('<H', craw[22:24])[0]
            cbits = struct.unpack('<H', craw[34:36])[0]
            cdlen = struct.unpack('<I', craw[40:44])[0]
            want_frames = int(round(full_audio.get('duration', 0) * 16000))
            ok('compact WAV header is PCM 16 kHz mono 8-bit and ~12x smaller than raw PCM',
               crate == 16000 and cch == 1 and cbits == 8 and len(craw) == 44 + cdlen
               and abs(cdlen - want_frames) <= 2
               and cdlen * 12 <= full_audio.get('rawBytes', 0) + 4096,
               {'rate': crate, 'ch': cch, 'bits': cbits, 'data_len': cdlen, 'want': want_frames, 'raw': full_audio.get('rawBytes')})
            rt2 = ctx.new_page()
            rt2.on('pageerror', lambda exc: errors.append('compact runtime: ' + str(exc)))
            rt2.set_content(compact_html, wait_until='load')
            rt2.wait_for_function("() => { const a = document.getElementById('au'); return a && a.readyState >= 1 && isFinite(a.duration) && a.duration > 0.5; }", timeout=15000)
            cdur = rt2.evaluate("() => document.getElementById('au').duration")
            ok('browser decodes compact embedded WAV with expected duration',
               abs(cdur - full_audio.get('duration', 0)) < 0.05, {'duration': cdur, 'want': full_audio.get('duration')})
            rt2.click('#p')
            rt2.wait_for_timeout(220)
            cplay = rt2.evaluate("() => { const a = document.getElementById('au'); return { paused: a.paused, t: a.currentTime, label: document.getElementById('p').textContent }; }")
            ok('standalone compact HTML playback still plays embedded audio with frames',
               cplay['paused'] is False and cplay['t'] > 0.04 and cplay['label'] == 'Pause', cplay)
            rt2.close()
        page.evaluate("() => { const cb = document.getElementById('expCompactAudio'); if (cb) cb.checked = false; }")

        # ---- queue 14 pass 2: sync-mode UI persistence + offline mode behavior ----
        sync_api = page.evaluate("""() => {
          const AM = window.AvaAudioMix;
          return {
            modes: AM && AM.SYNC_MODES,
            event: AM && AM.normSync('event'), bad: AM && AM.normSync('bogus'),
            selects: ['dSync','mSync','fSync'].map(id => { const el = document.getElementById(id); return !!(el && el.tagName === 'SELECT'); })
          };
        }""")
        ok('sync-mode API and UI selects are available',
           sync_api['modes'] == ['event', 'start', 'stop', 'stream'] and sync_api['event'] == 'event'
           and sync_api['bad'] == 'event' and all(sync_api['selects']), sync_api)
        persisted = page.evaluate("""() => {
          enter(si);
          const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('change', {bubbles:true})); };
          set('dSync', 'stream'); set('mSync', 'start'); set('fSync', 'stop');
          const p = pack();
          const sc = p.scenes && p.scenes[0] ? p.scenes[0] : {};
          return { d: SC[si].dSync, m: SC[si].mSync, f: SC[si].fSync, pd: sc.dSync, pm: sc.mSync, pf: sc.fSync };
        }""")
        ok('sync-mode selects persist into the scene and pack()',
           persisted == {'d': 'stream', 'm': 'start', 'f': 'stop', 'pd': 'stream', 'pm': 'start', 'pf': 'stop'}, persisted)

        def sync_render(mode, a, b):
            data = page.evaluate("""async ({dialog, mode, a, b}) => {
              const AM = window.AvaAudioMix;
              const s = SC[si];
              s._sceneScript = null; s.fx = []; FX = [];
              s.auD = dialog; s.au = ''; s.dSync = mode;
              s.d1 = 0.2; s.d2 = 0; s.d3 = 0; s.dv = 100; s.dm = false;
              s.afIn = 0; s.afOut = 0; s.amix = null;
              const mix = await AM.renderOfflineMix([{s, a, b}], {sampleRate: 48000});
              if (!mix) return null;
              const ch = mix.getChannelData(0), sr = mix.sampleRate;
              const peak = (t0, t1) => {
                let pk = 0; const i0 = Math.max(0, Math.round(t0 * sr)), i1 = Math.min(ch.length, Math.round(t1 * sr));
                for (let i = i0; i < i1; i++) pk = Math.max(pk, Math.abs(ch[i]));
                return pk;
              };
              return { dur: mix.duration, early: peak(0.0, 0.12), late: peak(0.2, 0.38), orig: peak(0.24, 0.4) };
            }""", {'dialog': dialog, 'mode': mode, 'a': a, 'b': b})
            return data

        # Setup scene: 10 fps, hold-aware 0.7s; tone 0.25s delayed 0.2s => scene window 0.2..0.45.
        full_stream = sync_render('stream', 0, 9)
        full_event = sync_render('event', 0, 9)
        full_start = sync_render('start', 0, 9)
        full_stop = sync_render('stop', 0, 9)
        ok('full-range export: stream/event/start play the delayed clip, stop is silent',
           full_stream and full_event and full_start and full_stop
           and full_stream['orig'] > 0.15 and full_event['orig'] > 0.15 and full_start['orig'] > 0.15
           and full_stop['orig'] < 0.005,
           {'stream': full_stream, 'event': full_event, 'start': full_start, 'stop': full_stop})
        # Export range starts at hold-aware frame 3 = 0.4s, inside the clip (triggered at 0.2s).
        range_stream = sync_render('stream', 3, 9)
        range_event = sync_render('event', 3, 9)
        range_start = sync_render('start', 3, 9)
        range_stop = sync_render('stop', 3, 9)
        ok('mid-clip range export: stream picks up the source offset, event/start/stop stay silent',
           range_stream and range_event and range_start and range_stop
           and range_stream['dur'] > 0.25 and range_stream['early'] > 0.15
           and range_event['early'] < 0.005 and range_start['early'] < 0.005 and range_stop['early'] < 0.005,
           {'stream': range_stream, 'event': range_event, 'start': range_start, 'stop': range_stop})

        # ---- post-57 C3: multi-clip cue tracks, keyed gain, Stop-target, persistence ----
        cue_src = sine_wav_data_uri(0.6, 0.5, 440)
        cue_res = page.evaluate("""async ({src}) => {
          const AM = window.AvaAudioMix;
          const s = SC[si];
          s._sceneScript = null; s.fx = []; FX = [];
          s.auD = ''; s.au = ''; s.au2D = ''; s.au2 = ''; s.au3D = ''; s.au3 = '';
          s.d1 = 0; s.d2 = 0; s.d3 = 0; s.dSync = 'stream'; s.dv = 100; s.mv = 40; s.fv = 70;
          s.dm = false; s.mm = false; s.fm = false; s.dp = 0; s.mpan = 0; s.fp = 0;
          s.afIn = 0; s.afOut = 0; s.amix = null;
          s.frames.forEach((f, i) => { f.h = i === 0 ? 2 : 1; }); s.fps = 10;
          s.audioCues = {
            d: [
              { id: 'A', name: 'Tone A', src: src, start: 0, dur: 0.5, gain: 1, keys: [{t: 0, v: 0}, {t: 0.2, v: 1}, {t: 0.4, v: 1}] },
              { id: 'B', name: 'Tone B', src: src, start: 0.3, dur: 0.2, gain: 0.5 },
              { id: 'S', name: 'Stop A', start: 0.4, sync: 'stop', stopTarget: 'A' }
            ]
          };
          const has = AM.hasSceneAudio(s);
          const mix = await AM.renderOfflineMix([{s, a: 0, b: 9}], {sampleRate: 48000});
          if (!mix) return { has, mix: null };
          const ch = mix.getChannelData(0), sr = mix.sampleRate;
          const peak = (t0, t1) => {
            let pk = 0; const i0 = Math.max(0, Math.round(t0 * sr)), i1 = Math.min(ch.length, Math.round(t1 * sr));
            for (let i = i0; i < i1; i++) pk = Math.max(pk, Math.abs(ch[i]));
            return pk;
          };
          const out = {
            has, dur: mix.duration,
            k0: peak(0.02, 0.08), k1: peak(0.18, 0.28),
            aCut: peak(0.42, 0.48), tail: peak(0.56, 0.68)
          };
          // Persistence: pack/packAsync scene field + unpack restore.
          const packed = pack();
          const sc0 = packed.scenes && packed.scenes[0];
          const pCues = sc0 && sc0.audioCues && Array.isArray(sc0.audioCues.d) ? sc0.audioCues.d.length : 0;
          await unpack(packed);
          const after = SC[si].audioCues && Array.isArray(SC[si].audioCues.d) ? SC[si].audioCues.d : [];
          out.pCues = pCues;
          out.uCues = after.length;
          out.uStop = after.some(c => c.id === 'S' && c.sync === 'stop' && c.stopTarget === 'A');
          out.uKeys = after.some(c => c.id === 'A' && Array.isArray(c.keys) && c.keys.length === 3);
          return out;
        }""", {'src': cue_src})
        ok('cue track: keyed gain ramps in early vs full, stop target truncates A, tail is silent after cues',
           cue_res and cue_res.get('mix', True) is not False and cue_res.get('has') is True
           and cue_res['k0'] < cue_res['k1'] * 0.75 and cue_res['k1'] > 0.2
           and cue_res['aCut'] > 0.05 and cue_res['aCut'] < cue_res['k1']
           and cue_res['tail'] < 0.01, cue_res)
        ok('cue bank persists through pack/unpack with stop target and gain keys',
           cue_res and cue_res.get('pCues') == 3 and cue_res.get('uCues') == 3
           and cue_res.get('uStop') is True and cue_res.get('uKeys') is True, cue_res)

        # ---- post-57 C5: uncompressed payload size warning guides users to Compact audio ----
        warn = page.evaluate("""async ({src}) => {
          const s = SC[si];
          const prevShow = window.show;
          window.show = (el, msg, opts) => { window.__captured = { msg: msg, n: opts && opts.n, b: opts && opts.b }; };
          const keep = {
            framesArr: s.frames, frames: (s.frames || []).slice(), fps: s.fps, audioCues: s.audioCues,
            auD: s.auD, au: s.au, au2D: s.au2D, au3D: s.au3D, auDur: s.auDur, fx: s.fx, FX: FX,
            sceneScript: s._sceneScript, d1: s.d1, amix: s.amix, fpsUI: $('fps') ? $('fps').value : ''
          };
          const waitCaptured = () => new Promise((resolve, reject) => {
            const t0 = Date.now();
            const iv = setInterval(() => {
              if (window.__captured && /^playback-/.test(window.__captured.n || '')) { clearInterval(iv); resolve(window.__captured); }
              else if (Date.now() - t0 > 25000) { clearInterval(iv); reject(new Error('capture timeout')); }
            }, 40);
          });
          const cb = $('expCompactAudio');
          try {
            const baseFrame = s.frames[0];
            s.frames.length = 0;
            for (let i = 0; i < 30; i++) { s.frames.push({ c: baseFrame.c, h: 1, v: baseFrame.v || {}, rig: baseFrame.rig || {} }); }
            s.framesArr = s.frames; s.fps = 10; if ($('fps')) $('fps').value = '10';
            s.fx = []; FX = s.fx; s._sceneScript = null; s.amix = null; s.d1 = 0;
            s.auD = ''; s.au = ''; s.au2D = ''; s.au3D = ''; s.auDur = 0;
            s.audioCues = { d: [{ id: 'warn', name: 'Warn', src: src, sourceDur: 0.5, start: 0, offset: 0, dur: 0.5, gain: 1, fadeIn: 0, fadeOut: 0, pan: 0, muted: false, loop: false, sync: 'stream' }], m: [], f: [] };
            if (typeof window.__syncCuePanel === 'function') window.__syncCuePanel();
            cb.checked = false; window.__captured = null;
            document.getElementById('exportMenu').classList.add('open');
            document.getElementById('exhtml').click();
            const cap1 = await waitCaptured();
            const info1 = window.__lastHtmlPlaybackExport && window.__lastHtmlPlaybackExport.audio;
            await new Promise(r => setTimeout(r, 150));
            cb.checked = true; window.__captured = null;
            document.getElementById('exhtml').click();
            const cap2 = await waitCaptured();
            const info2 = window.__lastHtmlPlaybackExport && window.__lastHtmlPlaybackExport.audio;
            await new Promise(r => setTimeout(r, 180));
            const ie = await window.__exportInteractiveHTML({ download: false, compactAudio: true });
            return { info1, msg1: cap1.msg, info2, msg2: cap2.msg,
                     ie: ie ? { bytes: ie.bytes, audio: ie.audio, warning: ie.warning, hasAudio: (ie.html || '').indexOf('data:audio/wav;base64,') >= 0 } : null };
          } finally {
            window.show = prevShow;
            if (window.__stopAudition) window.__stopAudition(true);
            cb.checked = false;
            s.frames = keep.framesArr; s.frames.length = 0; keep.frames.forEach(f => s.frames.push(f));
            s.fps = keep.fps; s.audioCues = keep.audioCues; s.auD = keep.auD; s.au = keep.au;
            s.au2D = keep.au2D; s.au3D = keep.au3D; s.auDur = keep.auDur; s.fx = keep.fx; FX = keep.FX;
            s._sceneScript = keep.sceneScript; s.d1 = keep.d1; s.amix = keep.amix;
            if ($('fps')) $('fps').value = keep.fpsUI;
            if (typeof sync === 'function') sync();
            if (typeof drawWave === 'function') drawWave();
          }
        }""", {'src': dialog})
        ok('long uncompressed HTML audio export reports a size warning suggesting Compact audio',
           warn['info1'] and warn['info1'].get('compact') is False
           and warn['info1'].get('rawBytes', 0) > 512 * 1024
           and 'Uncompressed audio payload' in (warn['info1'].get('warning') or '')
           and 'Compact audio' in (warn['msg1'] or '')
           and 'Audio warning' in (warn['msg1'] or ''), warn['info1'])
        ok('same long scene with Compact audio enabled has no warning and a much smaller payload',
           warn['info2'] and warn['info2'].get('compact') is True
           and warn['info2'].get('warning') == ''
           and warn['info2'].get('bytes', 10 ** 9) < warn['info1'].get('bytes', 0) // 2
           and 'Audio warning' not in (warn['msg2'] or ''), warn['info2'])
        ok('Interactive HTML export honors the compact audio option and embeds the compact WAV',
           warn.get('ie') and warn['ie']['hasAudio'] and warn['ie']['audio'].get('compact') is True
           and warn['ie']['audio'].get('bytes', 0) > 0
           and warn['ie']['audio'].get('bytes', 10 ** 9) < warn['ie']['audio'].get('rawBytes', 0) // 6
           and warn['ie']['warning'] == '', warn.get('ie'))

        # ---- post-57 C5: real-time MediaRecorder path reports audio/video anchor offset ----
        page.evaluate("() => { if (window.__origShow) window.show = window.__origShow; }")
        rec = page.evaluate("""async () => {
          if (!window.MediaRecorder || typeof film !== 'function') return { skip: true, why: 'no MediaRecorder' };
          if (!MediaRecorder.isTypeSupported('video/webm')) return { skip: true, why: 'no WebM recording' };
          await film(true);
          return { skip: false, al: window.__lastRecordAlignment || null,
                   modal: document.getElementById('mb') ? document.getElementById('mb').textContent : '' };
        }""")
        if rec.get('skip'):
            ok('real-time MediaRecorder alignment offset check skipped (browser lacks WebM MediaRecorder)', True, rec)
        else:
            al = rec.get('al') or {}
            ok('real-time MediaRecorder recording reports audio/video anchor offset within tolerance',
               al.get('supported') is True and al.get('checked') is True and al.get('ok') is True
               and al.get('maxAbsOffsetMs', 999) <= al.get('toleranceMs', 0)
               and len(al.get('scenes') or []) >= 1 and 'Audio offset' in (rec.get('modal') or ''), rec)

        ok('no page errors', not errors, errors[:5])
        browser.close()

    passed = sum(1 for _, cond, _ in CHECKS if cond)
    print('%d/%d checks passed' % (passed, len(CHECKS)))
    if any(not cond for _, cond, _ in CHECKS):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
