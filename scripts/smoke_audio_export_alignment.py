"""Automated offline audio-export alignment smoke.

Renders the app's WAV range exporter (renderSceneRangeAudioWav) from synthetic
constant-amplitude sine sources and verifies sample-level timing/level:
- dialogue placement, track trim/fade and scene volume
- FX clip placement, duration trim, clip gain, fade in/out and FX fader
- scene audio cue onset
- sub-range export (start frame offset) and exclusion of earlier audio
"""
import array
import base64
import json
import math
import os
import struct
import sys
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
SR = 48000
# Mono sources are center-panned into stereo by Web Audio (equal-power pan law).
PAN = 1.0 / math.sqrt(2.0)
errors = []
checks = []


def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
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


def build_fixture():
    return {
        'v': 3, 'format': 'flipbook', 'tlv': 1, 'w': 64, 'h': 48, 'si': 0,
        'poses': [], 'props': [], 'flashes': [],
        'scenes': [{
            'n': 'AudioScene', 'bg': '#ffffff', 'fps': 10,
            'LM': [{'n': 'Ink', 'v': True, 'o': 1, 'type': 'raster', 'blend': 'source-over'}],
            'frames': [{'h': 1, 'c': [''], 'rig': {}, 'v': {}} for _ in range(10)],
            'layerTimeline': {}, 'cam': [], 'cameraTimeline': [], 'fx': [], 'flashes': [], 'caps': [],
            'tk': {}, 'up': {}, 'mouth': [None, None, None, None], 'ref': None,
            'au': '', 'auD': '', 'au2': '', 'au2D': '', 'au3': '', 'au3D': ''
        }]
    }


DIALOG = sine_wav_data_uri(0.3, 0.5, 440)
FXSRC = sine_wav_data_uri(0.3, 0.6, 220)
C5SRC = sine_wav_data_uri(0.5, 0.8, 330)

# C5 direct parity: build a hold-aware cue scene, derive the preview schedule from
# AM.planCues/AM.slice/AM.gainAt, then render the same scene offline to WAV.
PARITY_JS = """async ({src}) => {
  const AM = window.AvaAudioMix;
  const holds = [1, 2, 1, 1, 2, 1, 1, 1, 1, 2];
  const s = {
    fps: 10, frames: holds.map(h => ({ h })), auD: '', au: '', au2D: '', au2: '', au3D: '', au3: '',
    d1: 0.1, d2: 0, d3: 0, dv: 100, mv: 40, fv: 70, dm: false, mm: false, fm: false,
    dp: 0, mpan: 0, fp: 0, afIn: 0, afOut: 0, amix: null, fx: [],
    audioCues: {
      d: [
        { id: 'a', name: 'A', src, start: 0.15, offset: 0.05, dur: 0.35, gain: 0.6, fadeIn: 0, fadeOut: 0, pan: 0, muted: false, loop: false, sync: 'stream', keys: [{ t: 0, v: 0.5 }, { t: 0.2, v: 1.0 }] },
        { id: 'b', name: 'B', src, start: 0.70, offset: 0, dur: 0.50, gain: 0.5, fadeIn: 0, fadeOut: 0, pan: 0, muted: false, loop: false, sync: 'stream' },
        { id: 'st', name: 'Stop B', src: '', start: 0.95, offset: 0, dur: 0, gain: 1, fadeIn: 0, fadeOut: 0, pan: 0, muted: false, loop: false, sync: 'stop', stopTarget: 'b' }
      ], m: [], f: []
    }
  };
  const bank = AM.normCueBank(s.audioCues);
  const sceneRange = AM.frameRange(s, 0, holds.length - 1);
  const plans = AM.planCues({
    key: 'd', cues: bank.d, amix: AM.normAmix(s.amix), muted: false, vol: s.dv / 100, delay: s.d1,
    sceneDur: sceneRange.dur, afIn: 0, afOut: 0, mode: 'stream', sourceDurFor: () => 0.5
  });
  const byId = {};
  for (const it of plans) byId[it.id] = it.plan;
  const full = plans.map(it => ({ id: it.id, start: it.plan.start, end: it.plan.end, cred: it.cue.start, coff: it.cue.offset, cdur: it.cue.dur, sl: AM.slice(it.plan, 0, sceneRange.dur, 'stream') }));
  const rng = AM.frameRange(s, 3, 7);
  const sub = plans.map(it => ({ id: it.id, start: it.plan.start, end: it.plan.end, sl: AM.slice(it.plan, rng.from, rng.from + rng.dur, 'stream') }));
  const b64 = async (blob) => {
    if (!blob) return null;
    const u8 = new Uint8Array(await blob.arrayBuffer());
    let out = ''; for (let i = 0; i < u8.length; i += 0x8000) out += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(out);
  };
  const fullWav = await b64(await window.__renderSceneRangeAudioWav(s, 0, holds.length - 1));
  const subWav = await b64(await window.__renderSceneRangeAudioWav(s, 3, 7));
  return {
    full, sub, fullWav, subWav,
    sceneDur: sceneRange.dur, rng,
    gains: {
      a1: AM.gainAt(byId.a, 0.34), a2: AM.gainAt(byId.a, 0.50), b: AM.gainAt(byId.b, 0.90)
    }
  };
}"""


def rms(wav, t0, t1):
    rate = wav['rate']; ch = wav['channels']; s = wav['samples']
    i0 = max(0, int(round(t0 * rate))); i1 = min(wav['frames'], int(round(t1 * rate)))
    acc = 0.0; n = 0
    for i in range(i0, i1):
        base = i * ch
        for c in range(ch):
            v = s[base + c] / 32767.0
            acc += v * v; n += 1
    return math.sqrt(acc / max(1, n))


def edge_offsets(wav, t_start, t_end, threshold=0.01, tol=0.02):
    rate = wav['rate']; ch = wav['channels']; s = wav['samples']
    a = max(0, int(round((t_start - tol) * rate)))
    b = min(wav['frames'], int(round((t_end + tol) * rate)))
    first = None; last = None
    for i in range(a, b):
        base = i * ch
        peak = max(abs(s[base + c]) for c in range(ch)) / 32767.0
        if peak > threshold:
            if first is None:
                first = i
            last = i
    return first, last

RENDER_JS = """async ({ dialog, fx, a, b, fxVol, talkVol, fxMuted }) => {
  const sc = {
    fps: 10,
    frames: Array.from({length: 10}, () => ({h: 1})),
    auD: dialog, au: '', au2: '', au2D: '', au3: '', au3D: '',
    d1: 0, d2: 0, d3: 0, dv: talkVol, mv: 40, fv: fxVol,
    dm: false, mm: false, fm: !!fxMuted, dp: 0, mpan: 0, fp: 0,
    afIn: 0, afOut: 0, amix: null,
    fx: [{n: 'Tone', f: 5, d: fx, dur: 0.2, v: 0.5, fadeIn: 0.05, fadeOut: 0.05}],
    _sceneScript: {audioCues: [{time: 0.8, type: 'chime', freq_hz: 1200}]}
  };
  const wav = await window.__renderSceneRangeAudioWav(sc, a, b);
  if (!wav) return null;
  const buf = await wav.arrayBuffer();
  const u8 = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}"""


def main():
    p = sync_playwright().start()
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    page = browser.new_context(viewport={'width': 1280, 'height': 800}).new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function('() => !!window.__flipbookBooted', timeout=15000)
    page.set_input_files('#pif', {'name': 'audio-align.flipbook.json', 'mimeType': 'application/json',
                                  'buffer': json.dumps(build_fixture()).encode('utf-8')})
    page.wait_for_function("() => document.getElementById('info') && /Imported|Loaded|opened/i.test(document.getElementById('info').textContent || '')", timeout=15000)
    ok('fixture audio scene opens', page.evaluate("() => SC.length === 1 && frames.length === 10 && (SC[0].fps || 12) === 10"),
       page.evaluate("() => ({sc: SC.length, n: frames.length, fps: SC[0] && SC[0].fps})"))

    full_b64 = page.evaluate(RENDER_JS, {'dialog': DIALOG, 'fx': FXSRC, 'a': 0, 'b': 9, 'fxVol': 80, 'talkVol': 100})
    ok('full-range WAV export returns PCM', bool(full_b64), bool(full_b64))
    if full_b64:
        full = decode_wav(full_b64)
        ok('full-range WAV has expected length and format',
           full['rate'] == SR and full['channels'] == 2 and full['frames'] == 48000,
           {'rate': full['rate'], 'ch': full['channels'], 'frames': full['frames']})
        # Dialogue: 0.5 amp at 100% volume, active 0..0.3, silence after.
        ok('dialogue starts on time at full scene volume', abs(max_abs(full, 0.02, 0.28) - 0.5 * PAN) < 0.02, max_abs(full, 0.02, 0.28))
        ok('dialogue stops at trimmed source end', max_abs(full, 0.32, 0.48) < 0.002, max_abs(full, 0.32, 0.48))
        # FX clip: starts frame 5 (0.5s), trimmed to 0.2s (ends 0.7s), gain 0.5 * track 0.8 = 0.4 of 0.6 amp.
        ok('FX clip starts on its frame boundary', max_abs(full, 0.42, 0.49) < 0.002, max_abs(full, 0.42, 0.49))
        ok('FX clip applies clip gain and FX track volume', abs(max_abs(full, 0.56, 0.64) - 0.24 * PAN) < 0.02, max_abs(full, 0.56, 0.64))
        early = max_abs(full, 0.501, 0.51)
        ok('FX clip fade-in ramps from near zero', 0.005 < early < max_abs(full, 0.56, 0.64), early)
        ok('FX clip is trimmed before its source ends and fades out to silence',
           max_abs(full, 0.705, 0.79) < 0.002, max_abs(full, 0.705, 0.79))
        # Scene cue chime at 0.8s.
        ok('scene cue is silent before its exact time', max_abs(full, 0.72, 0.799) < 0.002, max_abs(full, 0.72, 0.799))
        full_cue = max_abs(full, 0.803, 0.82)
        ok('scene cue starts at its scheduled time', full_cue > 0.1, full_cue)
        ok('scene cue follows FX track volume', abs(full_cue - 0.22 * 0.8 * PAN) < 0.02, full_cue)

    range_b64 = page.evaluate(RENDER_JS, {'dialog': DIALOG, 'fx': FXSRC, 'a': 3, 'b': 9, 'fxVol': 80, 'talkVol': 100})
    ok('sub-range WAV export returns PCM', bool(range_b64), bool(range_b64))
    if range_b64:
        rng = decode_wav(range_b64)
        ok('sub-range WAV starts at the requested frame and has exact length',
           rng['rate'] == SR and rng['frames'] == int(round(0.7 * SR)),
           {'rate': rng['rate'], 'frames': rng['frames'], 'want': int(round(0.7 * SR))})
        # Range starts at 0.3s: dialogue (ended 0.3s) and earlier time are excluded.
        ok('sub-range export excludes audio before the start frame', max_abs(rng, 0.01, 0.19) < 0.002, max_abs(rng, 0.01, 0.19))
        # FX scene 0.5..0.7 -> range 0.2..0.4.
        ok('sub-range FX clip lands at the correct sample offset', abs(max_abs(rng, 0.26, 0.34) - 0.24 * PAN) < 0.02, max_abs(rng, 0.26, 0.34))
        ok('sub-range FX clip trim/fade ends at the correct sample offset', max_abs(rng, 0.405, 0.495) < 0.002, max_abs(rng, 0.405, 0.495))
        # Cue scene 0.8 -> range 0.5.
        ok('sub-range scene cue is silent before its offset', max_abs(rng, 0.42, 0.499) < 0.002, max_abs(rng, 0.42, 0.499))
        ok('sub-range scene cue starts at its exact offset (no 20ms drift)', max_abs(rng, 0.503, 0.56) > 0.1, max_abs(rng, 0.503, 0.56))

    quiet_b64 = page.evaluate(RENDER_JS, {'dialog': DIALOG, 'fx': FXSRC, 'a': 0, 'b': 9, 'fxVol': 40, 'talkVol': 50})
    if quiet_b64:
        quiet = decode_wav(quiet_b64)
        quiet_cue = max_abs(quiet, 0.803, 0.82)
        ok('scene track volumes scale dialogue and FX output',
           abs(max_abs(quiet, 0.02, 0.28) - 0.25 * PAN) < 0.02 and abs(max_abs(quiet, 0.56, 0.64) - 0.12 * PAN) < 0.02,
           {'dialogue': max_abs(quiet, 0.02, 0.28), 'fx': max_abs(quiet, 0.56, 0.64)})
        ok('scene cue gain scales with FX track volume', abs(quiet_cue - 0.22 * 0.4 * PAN) < 0.02, quiet_cue)

    muted_b64 = page.evaluate(RENDER_JS, {'dialog': DIALOG, 'fx': FXSRC, 'a': 0, 'b': 9, 'fxVol': 80, 'talkVol': 100, 'fxMuted': True})
    if muted_b64:
        muted = decode_wav(muted_b64)
        ok('muted FX track silences FX clips and scene cues but not dialogue',
           abs(max_abs(muted, 0.02, 0.28) - 0.5 * PAN) < 0.02 and max_abs(muted, 0.5, 0.9) < 0.002,
           {'dialogue': max_abs(muted, 0.02, 0.28), 'fx': max_abs(muted, 0.5, 0.9)})

    # ---- post-57 C5: preview plan vs offline sample placement parity ----
    par = page.evaluate(PARITY_JS, {'src': C5SRC})
    ok('C5 parity fixture renders both full and hold-aware sub-range WAV',
       bool(par and par.get('fullWav') and par.get('subWav') and par['full'] and par['sub']), par and list(par.keys()))
    if par and par.get('fullWav') and par.get('subWav'):
        full = decode_wav(par['fullWav'])
        sub = decode_wav(par['subWav'])
        ok('C5 plan range uses hold-aware scene duration (1.3 s)',
           abs(par['sceneDur'] - 1.3) < 1e-9 and full['frames'] == int(round(1.3 * SR)),
           {'sceneDur': par.get('sceneDur'), 'frames': full['frames']})
        ok('C5 sub-range uses hold-aware frame offset/duration',
           abs(par['rng']['from'] - 0.4) < 1e-9 and abs(par['rng']['dur'] - 0.6) < 1e-9
           and sub['frames'] == int(round(0.6 * SR)),
           {'rng': par.get('rng'), 'frames': sub['frames']})

        pf = {x['id']: x for x in par['full']}
        ps = {x['id']: x for x in par['sub']}
        ok('C5 preview plans place clip A at delay+start and clip B truncated by Stop target',
           abs(pf['a']['start'] - 0.25) < 1e-6 and abs(pf['a']['end'] - 0.60) < 1e-6
           and abs(pf['b']['start'] - 0.80) < 1e-6 and abs(pf['b']['end'] - 1.05) < 1e-6,
           {k: (v.get('start'), v.get('end')) for k, v in pf.items()})

        # Full-range sample placement: onset/end sample indices match the plan's slice window.
        fa_first, fa_last = edge_offsets(full, pf['a']['sl']['at'], pf['a']['sl']['at'] + pf['a']['sl']['dur'])
        fb_first, fb_last = edge_offsets(full, pf['b']['sl']['at'], pf['b']['sl']['at'] + pf['b']['sl']['dur'])
        exp_a_on = int(round(pf['a']['sl']['at'] * SR)); exp_a_off = int(round((pf['a']['sl']['at'] + pf['a']['sl']['dur']) * SR)) - 1
        exp_b_on = int(round(pf['b']['sl']['at'] * SR)); exp_b_off = int(round((pf['b']['sl']['at'] + pf['b']['sl']['dur']) * SR)) - 1
        ok('C5 offline clip A onset/end match preview slice within 3 samples',
           fa_first is not None and abs(fa_first - exp_a_on) <= 3 and abs(fa_last - exp_a_off) <= 3,
           {'first': fa_first, 'want_on': exp_a_on, 'last': fa_last, 'want_off': exp_a_off})
        ok('C5 offline clip B onset/Stop-truncated end match preview slice within 3 samples',
           fb_first is not None and abs(fb_first - exp_b_on) <= 3 and abs(fb_last - exp_b_off) <= 3,
           {'first': fb_first, 'want_on': exp_b_on, 'last': fb_last, 'want_off': exp_b_off})
        ok('C5 offline mix is silent outside the preview clip windows',
           max_abs(full, 0.02, 0.24) < 0.002 and max_abs(full, 0.62, 0.78) < 0.002
           and max_abs(full, 1.07, 1.28) < 0.002,
           {'pre': max_abs(full, 0.02, 0.24), 'gap': max_abs(full, 0.62, 0.78), 'tail': max_abs(full, 1.07, 1.28)})

        # Gain parity at working points against preview AM.gainAt(plan, sceneTime).
        a1 = rms(full, 0.30, 0.38); a2 = rms(full, 0.45, 0.55); b1 = rms(full, 0.85, 0.98)
        src_rms = 0.8 / math.sqrt(2.0)
        want_a1 = src_rms * par['gains']['a1'] * PAN
        want_a2 = src_rms * par['gains']['a2'] * PAN
        want_b1 = src_rms * par['gains']['b'] * PAN
        ok('C5 keyed-gain clip level matches preview gainAt envelope in early and late windows',
           abs(a1 - want_a1) < 0.02 and abs(a2 - want_a2) < 0.02 and a2 > a1 * 1.2,
           {'a1': a1, 'want_a1': want_a1, 'a2': a2, 'want_a2': want_a2})
        ok('C5 second clip level matches preview gainAt envelope (clip gain)',
           abs(b1 - want_b1) < 0.02, {'b': b1, 'want_b': want_b1})

        # Sub-range parity: hold-aware offset into the range, slice offsets, and truncated tail.
        ok('C5 sub-range preview slices clip A from range start and clip B to range end',
           ps['a']['sl']['at'] < 1e-6 and abs(ps['a']['sl']['dur'] - 0.2) < 1e-6
           and abs(ps['b']['sl']['at'] - 0.4) < 1e-6 and abs(ps['b']['sl']['dur'] - 0.2) < 1e-6,
           {k: (v['sl']['at'], v['sl']['dur']) for k, v in ps.items()})
        sa_first, sa_last = edge_offsets(sub, ps['a']['sl']['at'], ps['a']['sl']['at'] + ps['a']['sl']['dur'])
        sb_first, sb_last = edge_offsets(sub, ps['b']['sl']['at'], ps['b']['sl']['at'] + ps['b']['sl']['dur'])
        ok('C5 sub-range offline placement matches preview slice windows (A from range start, B at 0.4 s)',
           sa_first is not None and sa_first <= 3 and abs(sa_last - (int(round((ps['a']['sl']['at'] + ps['a']['sl']['dur']) * SR)) - 1)) <= 3
           and sb_first is not None and abs(sb_first - int(round(ps['b']['sl']['at'] * SR))) <= 3
           and abs(sb_last - (int(round((ps['b']['sl']['at'] + ps['b']['sl']['dur']) * SR)) - 1)) <= 3,
           {'a': (sa_first, sa_last), 'b': (sb_first, sb_last), 'sub': {k: (v['sl']['at'], v['sl']['dur']) for k, v in ps.items()}})
        sub_b = rms(sub, 0.46, 0.56)
        ok('C5 sub-range clip B level matches preview gainAt in the range',
           abs(sub_b - want_b1) < 0.025, {'b': sub_b, 'want': want_b1})
        ok('C5 sub-range is silent before clip B (between A end and B start)',
           max_abs(sub, 0.22, 0.38) < 0.002, max_abs(sub, 0.22, 0.38))

    print('ERRORS:', errors)
    ok('no page errors', not errors, errors)
    failed = [c for c in checks if not c[1]]
    print('SUMMARY %d/%d passed' % (len(checks) - len(failed), len(checks)))
    browser.close()
    p.stop()
    return 0 if not failed else 1


if __name__ == '__main__':
    sys.exit(main())
