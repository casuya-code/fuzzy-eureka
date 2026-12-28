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

    print('ERRORS:', errors)
    ok('no page errors', not errors, errors)
    failed = [c for c in checks if not c[1]]
    print('SUMMARY %d/%d passed' % (len(checks) - len(failed), len(checks)))
    browser.close()
    p.stop()
    return 0 if not failed else 1


if __name__ == '__main__':
    sys.exit(main())
