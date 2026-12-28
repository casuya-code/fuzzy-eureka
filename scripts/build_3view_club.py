import base64
import io
import json
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import audio_3view as audio

ROOT = r'C:\Users\Admin\Desktop\Animation'
W, H = 540, 960
IMPACT = r'C:\Windows\Fonts\impact.ttf'
ARIAL = r'C:\Windows\Fonts\arial.ttf'
EMOJI = r'C:\Windows\Fonts\seguiemj.ttf'

HOOK = 'MY REEL GOT 3 VIEWS.'
WAIT = "Here's who they were."
MOM = 'So proud of you baby ❤️'
MOM_HANDLE = '— @mom_heart'
MOM_REACT = "It's just my mom."
BOT = 'CHECK MY PROFILE 🔥🔥 FREE FOLLOW BACK!!!'
BOT_HANDLE = '— @crypto_king_99'
BOT_REACT = "It's a bot. Of course."
YOU = 'why did I post this 😭'
YOU_HANDLE = '— @you'
YOU_REACT = 'The third view was ME.'
FINAL = "Tag someone who's also in the 3-view club 👇"
FINAL_STEPS = [
    "Tag someone who's",
    "Tag someone who's also in the",
    "Tag someone who's also in the 3-view club",
    FINAL,
]


def _font(size, emoji=False, bold=True):
    path = EMOJI if emoji else (IMPACT if bold else ARIAL)
    return ImageFont.truetype(path, size)


def _is_emoji(ch):
    o = ord(ch)
    return o >= 0x1F000 or 0x2600 <= o <= 0x27BF or o in (0xFE0F, 0x20E3)


def _runs(s):
    out = []
    for ch in s:
        flag = _is_emoji(ch)
        if out and out[-1][0] == flag:
            out[-1][1].append(ch)
        else:
            out.append((flag, [ch]))
    return [(flag, ''.join(chars)) for flag, chars in out]


def _measure(d, s, size, bold=True):
    total = 0
    for emoji, run in _runs(s):
        total += d.textlength(run, font=_font(size, emoji, bold))
    return total


def txt(d, xy, s, size=32, fill=(255, 255, 255, 255), bold=True,
        anchor='mm', stroke=2, max_width=None):
    """Text with Impact + Segoe UI Emoji fallback, optionally shrunk to fit."""
    if max_width:
        while size > 8 and _measure(d, s, size, bold) > max_width:
            size -= 1
    runs = _runs(s)
    if len(runs) == 1 and not runs[0][0] and max_width is None:
        d.text(xy, s, font=_font(size, False, bold), fill=fill,
               anchor=anchor, stroke_width=stroke, stroke_fill=(0, 0, 0, 220))
        return
    fonts = [_font(size, emoji, bold) for emoji, _ in runs]
    widths = [d.textlength(run, font=ft) for (_, run), ft in zip(runs, fonts)]
    total = sum(widths)
    if anchor.startswith('m'):
        x = xy[0] - total / 2
    elif anchor.startswith('r'):
        x = xy[0] - total
    else:
        x = xy[0]
    probe = fonts[0]
    bb = d.textbbox((0, 0), 'M', font=probe)
    if anchor.endswith('m'):
        y = xy[1] - (bb[3] - bb[1]) / 2 - bb[1]
    else:
        y = xy[1] - bb[1]
    for (_, run), ft, w in zip(runs, fonts, widths):
        d.text((x, y), run, font=ft, fill=fill,
               stroke_width=stroke, stroke_fill=(0, 0, 0, 220))
        x += w


def blank():
    return Image.new('RGBA', (W, H), (0, 0, 0, 0))


def png_url(img):
    b = io.BytesIO()
    img.save(b, format='PNG')
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode('ascii')


# ---------- static layers ----------

def make_bg():
    im = Image.new('RGBA', (W, H), (18, 21, 30, 255))
    d = ImageDraw.Draw(im)
    for y in range(0, H, 4):
        a = int(8 * (y / H))
        d.line([(0, y), (W, y)], fill=(18 + a, 21 + a, 30 + a, 255), width=4)
    return im


def make_phone():
    im = blank()
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([80, 110, 460, 786], radius=28,
                        fill=(9, 9, 11, 255), outline=(39, 39, 42, 255), width=3)
    d.rounded_rectangle([205, 118, 335, 124], radius=3, fill=(39, 39, 42, 255))
    d.rounded_rectangle([96, 130, 444, 174], radius=8, fill=(24, 24, 27, 255))
    txt(d, (112, 152), 'Reels', 24, (244, 244, 245, 255), anchor='lm', stroke=0)
    d.rectangle([416, 140, 434, 156], outline=(228, 228, 231, 255), width=2)
    d.ellipse([420, 144, 430, 154], outline=(228, 228, 231, 255), width=1)
    d.rounded_rectangle([96, 752, 444, 758], radius=3, fill=(63, 63, 70, 255))
    d.rounded_rectangle([96, 752, 220, 758], radius=3, fill=(225, 48, 108, 255))
    d.ellipse([216, 748, 228, 760], fill=(225, 48, 108, 255))
    for cy in [270, 370, 470, 570]:
        d.ellipse([410, cy - 18, 446, cy + 18], fill=(39, 39, 42, 230),
                  outline=(82, 82, 91, 255), width=2)
    return im


# ---------- animated layers ----------

def _bubble(handle, body, x, y, w=340):
    return (handle, body, x, y, w)


COMMENTS = {}
for i in (7, 8, 9, 10):
    COMMENTS[i] = [_bubble('@mom_heart', MOM, 100, 620)]
for i in (11, 12, 13, 14):
    COMMENTS[i] = [_bubble('@crypto_king_99', BOT, 100, 610)]
for i in (15, 16, 17, 18):
    COMMENTS[i] = [_bubble('@you', YOU, 100, 620)]
for i in (19, 20, 21, 22, 23):
    COMMENTS[i] = [
        _bubble('@mom_heart', MOM, 100, 470),
        _bubble('@crypto_king_99', BOT, 100, 570),
        _bubble('@you', YOU, 100, 670),
    ]
# Frame 24 is identical to frame 1 so the loop cut is invisible.

TEXTS = {}
for i in (1, 2, 3):
    TEXTS[i] = [(HOOK, 50, 60)]
TEXTS[2].append(('Posting...', 22, 830))
TEXTS[3].append(('Posted', 22, 830))
for i in (4, 5, 6):
    TEXTS[i] = [(WAIT, 30, 60)]
for i in (7, 8):
    TEXTS[i] = [(MOM, 22, 50), (MOM_HANDLE, 16, 84)]
for i in (9, 10):
    TEXTS[i] = [(MOM_REACT, 30, 60)]
for i in (11, 12):
    TEXTS[i] = [(BOT, 19, 46), (BOT_HANDLE, 15, 80)]
for i in (13, 14):
    TEXTS[i] = [(BOT_REACT, 30, 60)]
for i in (15, 16):
    TEXTS[i] = [(YOU, 24, 50), (YOU_HANDLE, 15, 82)]
for i in (17, 18):
    TEXTS[i] = [(YOU_REACT, 30, 60)]
for k, i in enumerate((19, 20, 21, 22)):
    TEXTS[i] = [(FINAL_STEPS[k], 24, 52)]
TEXTS[23] = [(FINAL, 24, 52)]
TEXTS[24] = [(HOOK, 50, 60)]

COUNTERS = {}
for i in (4, 5, 6):
    COUNTERS[i] = '0 views'
for i in (7, 8, 9, 10, 11, 12, 13, 14):
    COUNTERS[i] = '1 follower'
for i in (15, 16, 17, 18, 19, 20, 21, 22, 23):
    COUNTERS[i] = '3 views'


def make_comments(idx):
    im = blank()
    d = ImageDraw.Draw(im)
    for handle, body, x, y, w in COMMENTS.get(idx, []):
        d.rounded_rectangle([x, y, x + w, y + 82], radius=12,
                            fill=(39, 39, 42, 245), outline=(63, 63, 70, 255), width=2)
        d.ellipse([x + 14, y + 18, x + 42, y + 46], fill=(82, 82, 91, 255))
        txt(d, (x + 54, y + 28), handle, 15, (228, 228, 231, 255),
            anchor='lm', stroke=0)
        txt(d, (x + 54, y + 56), body, 13, (161, 161, 170, 255),
            anchor='lm', stroke=0, bold=False, max_width=w - 66)
    return im


def make_counters(idx):
    im = blank()
    d = ImageDraw.Draw(im)
    s = COUNTERS.get(idx)
    if s:
        d.rounded_rectangle([170, 806, 370, 848], radius=10,
                            fill=(24, 24, 27, 240), outline=(82, 82, 91, 255), width=2)
        txt(d, (270, 827), s, 22, (244, 244, 245, 255), stroke=0)
    return im


def make_text(idx):
    im = blank()
    d = ImageDraw.Draw(im)
    for s, size, y in TEXTS.get(idx, []):
        txt(d, (270, y), s, size, (255, 255, 255, 255), stroke=3, max_width=470)
    return im


def make_fx(idx):
    im = blank()
    d = ImageDraw.Draw(im)
    if 11 <= idx <= 14:
        d.rounded_rectangle([80, 110, 460, 786], radius=28,
                            fill=(220, 38, 38, 45))
    if 15 <= idx <= 18:
        d.polygon([(270, 560), (230, 520), (210, 480), (250, 490), (270, 520),
                   (290, 490), (330, 480), (310, 520)], fill=(255, 46, 99, 240))
    if 19 <= idx <= 23:
        r = 120 + (idx - 19) * 18
        d.ellipse([270 - r, 480 - r, 270 + r, 480 + r],
                  outline=(225, 48, 108, 26 + (idx - 19) * 8), width=4)
    return im


# ---------- rig poses ----------

def _rig(j, stretch=1.0, scale=1.0, glow=6):
    return {
        'stroke': '#F97316', 'width': 6, 'head': 'solid', 'scale': scale,
        'stretch': stretch, 'glow': glow, 'glowC': '#F97316',
        'j': j,
        'prop': None,
    }

CELEBRATE_3_4 = _rig({
    'head':      {'x': 282.0, 'y': 236.0},
    'neck':      {'x': 278.0, 'y': 294.0},
    'spineCtrl': {'x': 284.0, 'y': 456.0},
    'hip':       {'x': 272.0, 'y': 618.0},
    'lSh':       {'x': 250.0, 'y': 310.0}, 'rSh': {'x': 304.0, 'y': 306.0},
    'lEl':       {'x': 212.0, 'y': 266.0}, 'rEl': {'x': 346.0, 'y': 252.0},
    'lHa':       {'x': 194.0, 'y': 214.0}, 'rHa': {'x': 374.0, 'y': 196.0},
    'lKn':       {'x': 244.0, 'y': 744.0}, 'rKn': {'x': 308.0, 'y': 740.0},
    'lFo':       {'x': 232.0, 'y': 860.0}, 'rFo': {'x': 316.0, 'y': 860.0},
}, stretch=1.02, scale=1.03, glow=6)

DEFLATE_SLUMP = _rig({
    'head':      {'x': 296.0, 'y': 268.0},
    'neck':      {'x': 286.0, 'y': 322.0},
    'spineCtrl': {'x': 262.0, 'y': 472.0},
    'hip':       {'x': 268.0, 'y': 624.0},
    'lSh':       {'x': 262.0, 'y': 336.0}, 'rSh': {'x': 306.0, 'y': 340.0},
    'lEl':       {'x': 246.0, 'y': 456.0}, 'rEl': {'x': 318.0, 'y': 462.0},
    'lHa':       {'x': 252.0, 'y': 572.0}, 'rHa': {'x': 322.0, 'y': 578.0},
    'lKn':       {'x': 240.0, 'y': 748.0}, 'rKn': {'x': 302.0, 'y': 746.0},
    'lFo':       {'x': 232.0, 'y': 860.0}, 'rFo': {'x': 316.0, 'y': 860.0},
}, stretch=0.98, scale=1.0, glow=5)

BOT_DEADPAN = _rig({
    'head':      {'x': 274.0, 'y': 242.0},
    'neck':      {'x': 276.0, 'y': 298.0},
    'spineCtrl': {'x': 273.0, 'y': 460.0},
    'hip':       {'x': 270.0, 'y': 620.0},
    'lSh':       {'x': 252.0, 'y': 314.0}, 'rSh': {'x': 298.0, 'y': 314.0},
    'lEl':       {'x': 242.0, 'y': 438.0}, 'rEl': {'x': 308.0, 'y': 438.0},
    'lHa':       {'x': 238.0, 'y': 556.0}, 'rHa': {'x': 310.0, 'y': 556.0},
    'lKn':       {'x': 242.0, 'y': 744.0}, 'rKn': {'x': 304.0, 'y': 744.0},
    'lFo':       {'x': 232.0, 'y': 860.0}, 'rFo': {'x': 316.0, 'y': 860.0},
}, stretch=1.0, scale=1.0, glow=6)

FACEPALM_SHAME = _rig({
    'head':      {'x': 294.0, 'y': 260.0},
    'neck':      {'x': 284.0, 'y': 314.0},
    'spineCtrl': {'x': 264.0, 'y': 468.0},
    'hip':       {'x': 268.0, 'y': 622.0},
    'lSh':       {'x': 258.0, 'y': 328.0}, 'rSh': {'x': 304.0, 'y': 326.0},
    'lEl':       {'x': 218.0, 'y': 446.0}, 'rEl': {'x': 356.0, 'y': 310.0},
    'lHa':       {'x': 256.0, 'y': 566.0}, 'rHa': {'x': 306.0, 'y': 258.0},
    'lKn':       {'x': 240.0, 'y': 746.0}, 'rKn': {'x': 304.0, 'y': 746.0},
    'lFo':       {'x': 232.0, 'y': 860.0}, 'rFo': {'x': 316.0, 'y': 860.0},
}, stretch=0.99, scale=1.0, glow=6)

POINT_CTA = _rig({
    'head':      {'x': 288.0, 'y': 240.0},
    'neck':      {'x': 282.0, 'y': 296.0},
    'spineCtrl': {'x': 278.0, 'y': 458.0},
    'hip':       {'x': 272.0, 'y': 620.0},
    'lSh':       {'x': 252.0, 'y': 310.0}, 'rSh': {'x': 306.0, 'y': 312.0},
    'lEl':       {'x': 214.0, 'y': 432.0}, 'rEl': {'x': 378.0, 'y': 324.0},
    'lHa':       {'x': 254.0, 'y': 558.0}, 'rHa': {'x': 448.0, 'y': 334.0},
    'lKn':       {'x': 242.0, 'y': 744.0}, 'rKn': {'x': 308.0, 'y': 742.0},
    'lFo':       {'x': 232.0, 'y': 860.0}, 'rFo': {'x': 316.0, 'y': 860.0},
}, stretch=1.0, scale=1.02, glow=6)

# Frame mapping (1-based, 24-frame timeline, 12s @24fps held x12)
# 1-3: celebrate (hook) | 4-6: deflate (who were they / 0 views)
# 7-9: celebrate (mom)  | 10-14: bot deadpan | 15-18: facepalm (me)
# 19-23: point CTA      | 24: same as frame 1 for seamless loop
POSE_SPEC = {
    1: CELEBRATE_3_4,
    2: CELEBRATE_3_4,
    3: CELEBRATE_3_4,
    4: DEFLATE_SLUMP,
    5: DEFLATE_SLUMP,
    6: DEFLATE_SLUMP,
    7: CELEBRATE_3_4,
    8: CELEBRATE_3_4,
    9: CELEBRATE_3_4,
    10: BOT_DEADPAN,
    11: BOT_DEADPAN,
    12: BOT_DEADPAN,
    13: BOT_DEADPAN,
    14: BOT_DEADPAN,
    15: FACEPALM_SHAME,
    16: FACEPALM_SHAME,
    17: FACEPALM_SHAME,
    18: FACEPALM_SHAME,
    19: POINT_CTA,
    20: POINT_CTA,
    21: POINT_CTA,
    22: POINT_CTA,
    23: POINT_CTA,
    24: CELEBRATE_3_4,
}


def pose_for(i):
    import copy
    return copy.deepcopy(POSE_SPEC[i])


POSE_LIBRARY = [
    {'n': 'celebrate_3_4', 'd': pose_for(1)},
    {'n': 'deflate_slump', 'd': pose_for(4)},
    {'n': 'bot_deadpan', 'd': pose_for(10)},
    {'n': 'facepalm_shame', 'd': pose_for(15)},
    {'n': 'point_cta', 'd': pose_for(19)},
]


# ---------- props (UI stamps) ----------

def load_props():
    block = open(os.path.join(ROOT, r'scripts\ui_stamps_block.js'), 'r', encoding='utf-8').read()
    items = re.findall(r'\{n:"([^"]+)",svg:`(.*?)`\}', block, re.S)
    out = []
    for name, svg in items:
        b64 = base64.b64encode(svg.encode('utf-8')).decode('ascii')
        out.append({'n': name, 'u': 'data:image/svg+xml;base64,' + b64})
    return out


# ---------- build project ----------

def layer(name, static, rig=False, sc=None):
    return {
        'n': name, 'v': True, 'o': 1, 's': bool(static),
        'type': 'rig' if rig else 'raster',
        'blend': 'source-over', 'blur': 0, 'chroma': 0,
        'glow': 0, 'glowC': '#7df9ff',
        'rig': pose_for(1) if rig else None,
        'sc': sc,
    }


def build():
    bg = png_url(make_bg())
    phone = png_url(make_phone())
    lm = [
        layer('BG', True, False, bg),
        layer('PhoneUI', True, False, phone),
        layer('Creator', False, True, None),
        layer('Comments', False, False, None),
        layer('Counters', False, False, None),
        layer('Text', False, False, None),
        layer('FX', False, False, None),
    ]

    frames = []
    for i in range(1, 25):
        frames.append({
            'h': 12,
            'c': [
                png_url(blank()), png_url(blank()), png_url(blank()),
                png_url(make_comments(i)), png_url(make_counters(i)),
                png_url(make_text(i)), png_url(make_fx(i)),
            ],
            't': [None] * 7,
            'rig': {'2': pose_for(i)},
        })

    _folder, music_sig, clips = audio.write_assets(ROOT)
    fx = [
        {'n': name, 'f': frame, 'v': vol, 'd': audio.wav_url(sig),
         'dur': round(len(sig) / audio.SR, 6)}
        for name, frame, vol, sig in clips
    ]

    scene = {
        'n': 'The 3-View Club',
        'LM': lm,
        'bg': '#12151E',
        'fps': 24,
        'd1': 0, 'd2': 0, 'd3': 0,
        'au': '', 'auD': '',            # Dialogue: none
        'au2': '', 'au2D': audio.wav_url(music_sig),  # Music: 120 BPM lo-fi
        'au3': '', 'au3D': '',          # Fx track uses frame-placed clips below
        'cam': [], 'caps': [], 'flashes': [], 'fx': fx,
        'mouth': [None, None, None, None],
        'ref': None,
        'frames': frames,
    }
    project = {
        'v': 2, 'si': 0, 'w': W, 'h': H,
        'poses': POSE_LIBRARY,
        'flashes': [],
        'props': load_props(),
        'scenes': [scene],
        'sourceSpec': {
            'title': 'The 3-View Club',
            'durationSeconds': 12,
            'fps': 24,
            'totalExposureFrames': 288,
            'timelineFrames': 24,
            'holdPerFrame': 12,
            'audio': {
                'music': 'assets/audio/music.wav (120 BPM, seamless 12 s loop)',
                'sfx': [{'name': n, 'frame': f + 1, 'volume': v}
                        for n, f, v, _ in clips],
            },
            'note': 'Finished starter: exact on-screen text, 24 polished rig poses, '
                    '7 frame-placed SFX and music. Frame 24 matches frame 1 for a clean loop.'
        }
    }
    out = os.path.join(ROOT, '3-view-club.flipbook.json')
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump(project, fh, ensure_ascii=False, separators=(',', ':'))
    print('wrote', out)
    print('frames', len(frames), 'props', len(project['props']), 'fx', len(fx))


if __name__ == '__main__':
    build()
