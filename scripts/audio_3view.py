"""Procedural audio for The 3-View Club reel.

Generates a seamless 12 s lo-fi/comedy beat plus the seven frame-placed SFX
described in the concept. No external audio files are required.
"""

import base64
import io
import math
import os
import wave

import numpy as np

SR = 44100
DUR = 12.0
N = int(SR * DUR)
FRAME_SECONDS = 0.5  # 24 timeline frames x 12 hold / 24 fps

MUSIC_GAIN = 0.40   # app's default Music vol
FX_GAIN = 0.70      # app's default Fx vol


def _add(buf, start, sig, gain=1.0):
    """Add a signal at start seconds, wrapping the tail for seamless looping."""
    sig = np.asarray(sig, dtype=np.float64) * gain
    i = int(round(start * SR))
    n = len(sig)
    if i >= N:
        i %= N
    first = min(n, N - i)
    buf[i:i + first] += sig[:first]
    if first < n:
        buf[:n - first] += sig[first:]


def _env(n, attack=0.01, release=0.2, curve=2.0):
    a = max(1, int(n * attack))
    r = max(1, int(n * release))
    e = np.ones(n, dtype=np.float64)
    e[:a] = np.linspace(0, 1, a) ** curve
    e[-r:] = np.linspace(1, 0, r) ** curve
    return e


def _tone(freq, dur, kind='sine', vib=0.0):
    t = np.arange(int(SR * dur)) / SR
    if kind == 'tri':
        w = 2 / math.pi * np.arcsin(np.sin(2 * np.pi * freq * t))
    elif kind == 'square':
        w = np.sign(np.sin(2 * np.pi * freq * t)) * 0.6
    else:
        w = np.sin(2 * np.pi * freq * t)
    if vib:
        w *= 1 + 0.08 * np.sin(2 * np.pi * vib * t)
    return w * _env(len(t), 0.01, 0.35)


def _noise(dur, low=0.0):
    t = np.arange(int(SR * dur)) / SR
    rng = np.random.default_rng(1234 + int(dur * 1000))
    w = rng.normal(0, 1, len(t))
    if low:
        w = np.convolve(w, np.ones(max(1, int(SR / low))) / max(1, int(SR / low)), mode='same')
    return w * _env(len(t), 0.005, 0.4)


def music():
    """Six bars at 120 BPM = exactly 12 s, loops cleanly."""
    out = np.zeros(N, dtype=np.float64)
    beat = 0.5
    bar = 2.0
    # Am - F - C - G, repeated twice
    chords = [
        (220.00, 261.63, 329.63),
        (174.61, 220.00, 261.63),
        (261.63, 329.63, 392.00),
        (196.00, 246.94, 293.66),
    ]
    bass = [110.00, 87.31, 130.81, 98.00]

    for b in range(6):
        ci = b % 4
        start = b * bar
        ch = chords[ci]
        # warm pad
        pad = sum(_tone(f, bar, 'tri') * 0.055 for f in ch)
        pad *= _env(len(pad), 0.12, 0.35, 1.4)
        _add(out, start, pad)
        # bass on 1 and 3
        for k in (0, 2):
            _add(out, start + k * beat, _tone(bass[ci], 0.55, 'tri') * 0.16)
        # kick on 1 and 3, snare on 2 and 4
        for k in (0, 2):
            t = np.arange(int(SR * 0.28)) / SR
            f = 70 * np.exp(-t * 22) + 42
            _add(out, start + k * beat, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 12) * 0.32)
        for k in (1, 3):
            _add(out, start + k * beat, _noise(0.18, low=1800) * 0.16)
        # hats on every eighth
        for k in range(8):
            _add(out, start + k * beat / 2, _noise(0.045, low=6000) * (0.045 if k % 2 else 0.025))
        # plucky arpeggio
        for k, f in enumerate((ch[0], ch[1], ch[2], ch[1], ch[2], ch[0], ch[1], ch[2])):
            _add(out, start + k * beat / 2, _tone(f * 2, 0.24, 'sine', vib=5) * 0.075)

    # gentle tape wobble, then normalise
    t = np.arange(N) / SR
    out *= 1 + 0.025 * np.sin(2 * np.pi * 0.31 * t)
    peak = np.max(np.abs(out)) or 1.0
    return out * (0.82 / peak)


def sfx():
    """Seven clips placed at frames 1, 4, 7, 11, 15, 15 and 24."""
    clips = []

    # 1. post chime
    a, b = _pad(_tone(880, 0.35), _tone(1320, 0.28))
    chime = a * 0.7 + b * 0.45
    clips.append(('post_chime', 0, 1.0, chime))

    # 2. three refresh ticks
    tick = np.zeros(int(SR * 0.30))
    for k in range(3):
        _add(tick, k * 0.08, _tone(1600 - k * 120, 0.045) * 0.5)
    clips.append(('refresh_ticks', 3, 0.9, tick))

    # 3. warm "aww"
    t = np.arange(int(SR * 0.55)) / SR
    f = 520 + 180 * (t / t[-1]) ** 2
    aww = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(len(t), 0.06, 0.5, 1.5) * 0.6
    clips.append(('mom_aww', 6, 0.85, aww))

    # 4. buzzer / glitch
    a, b = _pad(_tone(140, 0.45, 'square'), _tone(166, 0.42, 'square'))
    buzz = a * 0.55 + b * 0.35
    rng = np.random.default_rng(77)
    glitch = (rng.random(len(buzz)) > 0.86).astype(float) * np.exp(-np.arange(len(buzz)) / (SR * 0.12))
    clips.append(('bot_buzzer', 10, 0.9, buzz + glitch * 0.25))

    # 5. record scratch (descending noise sweep)
    t = np.arange(int(SR * 0.35)) / SR
    rng = np.random.default_rng(99)
    raw = rng.normal(0, 1, len(t))
    sweep = np.convolve(raw, np.ones(240) / 240, mode='same')
    sweep *= np.exp(-t * 5) * (1 - t / t[-1])
    clips.append(('record_scratch', 14, 0.8, sweep * 0.7))

    # 6. facepalm thud
    t = np.arange(int(SR * 0.35)) / SR
    f = 95 * np.exp(-t * 14) + 45
    thud = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * 0.75
    nz = _noise(0.12, low=900)
    nz = np.pad(nz, (0, len(thud) - len(nz)))
    thud += nz * 0.18
    clips.append(('facepalm_thud', 14, 0.95, thud))

    # 7. whoosh into the loop cut
    t = np.arange(int(SR * 0.45)) / SR
    rng = np.random.default_rng(321)
    raw = rng.normal(0, 1, len(t))
    filt = np.convolve(raw, np.ones(160) / 160, mode='same')
    swell = np.sin(np.pi * t / t[-1]) ** 2
    whoosh = filt * swell * 0.55
    clips.append(('loop_whoosh', 23, 0.9, whoosh))

    return [(name, frame, vol, _normalise(sig)) for name, frame, vol, sig in clips]


def _normalise(sig, peak=0.9):
    sig = np.asarray(sig, dtype=np.float64)
    m = np.max(np.abs(sig)) or 1.0
    return sig * (peak / m)


def _pad(a, b):
    n = max(len(a), len(b))
    return (np.pad(a, (0, n - len(a))), np.pad(b, (0, n - len(b))))


def wav_bytes(sig):
    pcm = np.clip(sig, -1, 1)
    data = (pcm * 32767).astype('<i2')
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    return b.getvalue()


def wav_url(sig):
    return 'data:audio/wav;base64,' + base64.b64encode(wav_bytes(sig)).decode('ascii')


def final_mix(music_sig=None, clips=None):
    music_sig = music() if music_sig is None else music_sig
    clips = sfx() if clips is None else clips
    out = music_sig * MUSIC_GAIN
    for _name, frame, vol, sig in clips:
        _add(out, frame * FRAME_SECONDS, sig, vol * FX_GAIN)
    return _normalise(out, 0.95)


def write_assets(root):
    folder = os.path.join(root, 'assets', 'audio')
    os.makedirs(folder, exist_ok=True)
    m = music()
    c = sfx()
    with open(os.path.join(folder, 'music.wav'), 'wb') as fh:
        fh.write(wav_bytes(m))
    for name, _frame, _vol, sig in c:
        with open(os.path.join(folder, name + '.wav'), 'wb') as fh:
            fh.write(wav_bytes(sig))
    with open(os.path.join(folder, 'mix.wav'), 'wb') as fh:
        fh.write(wav_bytes(final_mix(m, c)))
    return folder, m, c


if __name__ == '__main__':
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    folder, _m, _c = write_assets(root)
    print('wrote audio assets to', folder)
