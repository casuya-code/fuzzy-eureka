import base64
import io
import json
import os
import re

from PIL import Image, ImageDraw, ImageFont

ROOT = r'C:\Users\Admin\Desktop\Animation'
W, H = 540, 960
IMPACT = r'C:\Windows\Fonts\impact.ttf'
ARIAL = r'C:\Windows\Fonts\arial.ttf'


def f(size, bold=False):
    return ImageFont.truetype(IMPACT if bold else ARIAL, size)


def blank():
    return Image.new('RGBA', (W, H), (0, 0, 0, 0))


def png_url(img):
    b = io.BytesIO()
    img.save(b, format='PNG')
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode('ascii')


def txt(d, xy, s, size=32, fill=(255, 255, 255, 255), bold=True, anchor='mm', stroke=2):
    d.text(xy, s, font=f(size, bold), fill=fill, anchor=anchor,
           stroke_width=stroke, stroke_fill=(0, 0, 0, 220))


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
    # phone shell
    d.rounded_rectangle([80, 110, 460, 786], radius=28,
                        fill=(9, 9, 11, 255), outline=(39, 39, 42, 255), width=3)
    d.rounded_rectangle([205, 118, 335, 124], radius=3, fill=(39, 39, 42, 255))
    # header
    d.rounded_rectangle([96, 130, 444, 174], radius=8, fill=(24, 24, 27, 255))
    txt(d, (112, 152), 'Reels', 24, (244, 244, 245, 255), anchor='lm', stroke=0)
    d.rectangle([416, 140, 434, 156], outline=(228, 228, 231, 255), width=2)
    d.ellipse([420, 144, 430, 154], outline=(228, 228, 231, 255), width=1)
    # progress bar
    d.rounded_rectangle([96, 752, 444, 758], radius=3, fill=(63, 63, 70, 255))
    d.rounded_rectangle([96, 752, 220, 758], radius=3, fill=(225, 48, 108, 255))
    d.ellipse([216, 748, 228, 760], fill=(225, 48, 108, 255))
    # right action rail
    for cy in [270, 370, 470, 570]:
        d.ellipse([410, cy - 18, 446, cy + 18], fill=(39, 39, 42, 230),
                  outline=(82, 82, 91, 255), width=2)
    return im


# ---------- animated layers ----------

COMMENTS = {
    4: [],
    5: [],
    6: [],
    7: [('@mom_heart', 'So proud of you baby', 100, 620, 340)],
    8: [('@mom_heart', 'So proud of you baby', 100, 620, 340)],
    9: [('@mom_heart', 'So proud of you baby', 100, 620, 340)],
    10: [('@mom_heart', 'So proud of you baby', 100, 620, 340)],
    11: [('@crypto_king_99', 'CHECK MY PROFILE FREE FOLLOW BACK!!!', 100, 620, 340)],
    12: [('@crypto_king_99', 'CHECK MY PROFILE FREE FOLLOW BACK!!!', 100, 620, 340)],
    13: [('@crypto_king_99', 'CHECK MY PROFILE FREE FOLLOW BACK!!!', 100, 620, 340)],
    14: [('@crypto_king_99', 'CHECK MY PROFILE FREE FOLLOW BACK!!!', 100, 620, 340)],
    15: [('@you', 'why did I post this', 100, 620, 340)],
    16: [('@you', 'why did I post this', 100, 620, 340)],
    17: [('@you', 'why did I post this', 100, 620, 340)],
    18: [('@you', 'why did I post this', 100, 620, 340)],
}
for _fi in range(19, 25):
    COMMENTS[_fi] = [
        ('@mom_heart', 'So proud of you baby', 100, 470, 340),
        ('@crypto_king_99', 'CHECK MY PROFILE FREE FOLLOW BACK!!!', 100, 570, 340),
        ('@you', 'why did I post this', 100, 670, 340),
    ]


def make_comments(idx):
    im = blank()
    d = ImageDraw.Draw(im)
    for handle, body, x, y, w in COMMENTS.get(idx, []):
        d.rounded_rectangle([x, y, x + w, y + 82], radius=12,
                            fill=(39, 39, 42, 245), outline=(63, 63, 70, 255), width=2)
        d.ellipse([x + 14, y + 18, x + 42, y + 46], fill=(82, 82, 91, 255))
        txt(d, (x + 54, y + 28), handle, 15, (228, 228, 231, 255), anchor='lm', stroke=0)
        txt(d, (x + 54, y + 56), body, 13, (161, 161, 170, 255), anchor='lm', stroke=0, bold=False)
    return im


COUNTERS = {}
for _i in [4, 5, 6]:
    COUNTERS[_i] = '0 views'
for _i in [7, 8, 9, 10, 11, 12, 13, 14]:
    COUNTERS[_i] = '1 follower'
for _i in [15, 16, 17, 18, 19, 20, 21, 22, 23, 24]:
    COUNTERS[_i] = '3 views'


def make_counters(idx):
    im = blank()
    d = ImageDraw.Draw(im)
    s = COUNTERS.get(idx)
    if s:
        d.rounded_rectangle([170, 806, 370, 848], radius=10,
                            fill=(24, 24, 27, 240), outline=(82, 82, 91, 255), width=2)
        txt(d, (270, 827), s, 22, (244, 244, 245, 255), stroke=0)
    return im


TEXTS = {
    1: [('MY REEL GOT 3 VIEWS.', 50, 60)],
    2: [('MY REEL GOT 3 VIEWS.', 50, 60), ('Posting...', 22, 830)],
    3: [('MY REEL GOT 3 VIEWS.', 50, 60), ('Posted', 22, 830)],
    4: [("Here's who they were.", 30, 60)],
    5: [("Here's who they were.", 30, 60)],
    6: [("Here's who they were.", 30, 60)],
    7: [("It's just my mom.", 30, 60)],
    8: [("It's just my mom.", 30, 60)],
    9: [("It's just my mom.", 30, 60)],
    10: [("It's just my mom.", 30, 60)],
    11: [("It's a bot. Of course.", 30, 60)],
    12: [("It's a bot. Of course.", 30, 60)],
    13: [("It's a bot. Of course.", 30, 60)],
    14: [("It's a bot. Of course.", 30, 60)],
    15: [('why did I post this', 24, 50), ('The third view was ME.', 30, 88)],
    16: [('why did I post this', 24, 50), ('The third view was ME.', 30, 88)],
    17: [('why did I post this', 24, 50), ('The third view was ME.', 30, 88)],
    18: [('why did I post this', 24, 50), ('The third view was ME.', 30, 88)],
    19: [('Tag someone in the 3-view club', 26, 52), ('👇', 26, 88)],
    20: [('Tag someone in the 3-view club', 26, 52), ('👇', 26, 88)],
    21: [('Tag someone in the 3-view club', 26, 52), ('👇', 26, 88)],
    22: [('Tag someone in the 3-view club', 26, 52), ('👇', 26, 88)],
    23: [('Tag someone in the 3-view club', 26, 52), ('👇', 26, 88)],
    24: [('MY REEL GOT 3 VIEWS.', 50, 60)],
}


def make_text(idx):
    im = blank()
    d = ImageDraw.Draw(im)
    for s, size, y in TEXTS.get(idx, []):
        txt(d, (270, y), s, size, (255, 255, 255, 255), stroke=3)
    return im


def make_fx(idx):
    im = blank()
    d = ImageDraw.Draw(im)
    if 11 <= idx <= 14:
        d.rounded_rectangle([80, 110, 460, 786], radius=28,
                            fill=(220, 38, 38, 45))
    if 15 <= idx <= 18:
        # heart burst
        d.polygon([(270, 560), (230, 520), (210, 480), (250, 490), (270, 520),
                   (290, 490), (330, 480), (310, 520)], fill=(255, 46, 99, 240))
    if idx == 24:
        d.rectangle([0, 0, W, H], fill=(255, 255, 255, 45))
    return im


# ---------- rig poses ----------

def make_pose(hy=280, lean=0.0, arms='neutral', facepalm=False, point=False):
    hip = (270, 620)
    neck = (270 + lean * 18, hy + 55)
    head = (270 + lean * 24, hy)
    spine = (270 + lean * 9, (neck[1] + hip[1]) / 2)
    lsh = (240 + lean * 15, hy + 70)
    rsh = (300 + lean * 15, hy + 70)
    if arms == 'up':
        lel, lha = (215, hy + 30), (195, hy - 10)
        rel, rha = (325, hy + 30), (345, hy - 10)
    elif arms == 'facepalm':
        lel, lha = (250, hy + 35), (head[0], hy + 5)
        rel, rha = (290, hy + 35), (head[0] + 10, hy + 10)
    elif point:
        lel, lha = (245, hy + 120), (230, hy + 165)
        rel, rha = (330, hy + 80), (430, hy + 40)
    else:
        lel, lha = (220, hy + 125), (205, hy + 170)
        rel, rha = (320, hy + 125), (335, hy + 170)
    return {
        'stroke': '#F97316', 'width': 6, 'head': 'solid', 'scale': 1,
        'glow': 6, 'glowC': '#F97316',
        'j': {
            'head': {'x': head[0], 'y': head[1]},
            'neck': {'x': neck[0], 'y': neck[1]},
            'spineCtrl': {'x': spine[0], 'y': spine[1]},
            'hip': {'x': hip[0], 'y': hip[1]},
            'lSh': {'x': lsh[0], 'y': lsh[1]},
            'rSh': {'x': rsh[0], 'y': rsh[1]},
            'lEl': {'x': lel[0], 'y': lel[1]},
            'rEl': {'x': rel[0], 'y': rel[1]},
            'lHa': {'x': lha[0], 'y': lha[1]},
            'rHa': {'x': rha[0], 'y': rha[1]},
            'lKn': {'x': 245, 'y': 760},
            'rKn': {'x': 295, 'y': 760},
            'lFo': {'x': 235, 'y': 860},
            'rFo': {'x': 305, 'y': 860},
        },
        'prop': None,
    }


POSE_SPEC = {
    1: (250, 0.0, 'up', False, False),
    2: (235, 0.0, 'up', False, False),
    3: (250, 0.0, 'up', False, False),
    4: (265, -0.1, 'neutral', False, False),
    5: (285, -0.2, 'neutral', False, False),
    6: (305, -0.3, 'neutral', False, False),
    7: (245, 0.1, 'up', False, False),
    8: (235, 0.1, 'up', False, False),
    9: (265, 0.0, 'neutral', False, False),
    10: (295, -0.2, 'neutral', False, False),
    11: (275, 0.2, 'neutral', False, False),
    12: (280, 0.25, 'neutral', False, False),
    13: (270, 0.2, 'neutral', False, False),
    14: (280, 0.25, 'neutral', False, False),
    15: (300, 0.0, 'facepalm', True, False),
    16: (295, 0.1, 'facepalm', True, False),
    17: (305, -0.1, 'facepalm', True, False),
    18: (295, 0.0, 'facepalm', True, False),
    19: (280, 0.0, 'neutral', False, False),
    20: (275, 0.0, 'neutral', False, False),
    21: (270, 0.0, 'neutral', False, False),
    22: (265, 0.0, 'neutral', False, False),
    23: (260, 0.0, 'point', False, True),
    24: (250, 0.0, 'point', False, True),
}

POSE_LIBRARY = [
    {'n': 'hopeful_bounce', 'd': make_pose(240, 0, 'up')},
    {'n': 'refresh_slump', 'd': make_pose(300, -0.3)},
    {'n': 'mom_perk', 'd': make_pose(235, 0.1, 'up')},
    {'n': 'bot_tense', 'd': make_pose(280, 0.25)},
    {'n': 'facepalm_spin', 'd': make_pose(300, 0, 'facepalm', True)},
    {'n': 'point_camera', 'd': make_pose(260, 0, 'point', False, True)},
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
        'rig': make_pose(260) if rig else None,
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
        hy, lean, arms, face, point = POSE_SPEC[i]
        frames.append({
            'h': 12,
            'c': [
                png_url(blank()), png_url(blank()), png_url(blank()),
                png_url(make_comments(i)), png_url(make_counters(i)),
                png_url(make_text(i)), png_url(make_fx(i)),
            ],
            't': [None] * 7,
            'rig': {'2': make_pose(hy, lean, arms, face, point)},
        })

    scene = {
        'n': 'The 3-View Club',
        'LM': lm,
        'bg': '#12151E',
        'fps': 24,
        'd1': 0, 'd2': 0, 'd3': 0,
        'au': '', 'auD': '', 'au2': '', 'au2D': '', 'au3': '', 'au3D': '',
        'cam': [], 'caps': [], 'flashes': [], 'fx': [],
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
            'note': 'Starter project: static BG/PhoneUI, rig creator, stamps and text placed. Animate rig poses per beat.'
        }
    }
    out = os.path.join(ROOT, '3-view-club.flipbook.json')
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump(project, fh, ensure_ascii=False)
    print('wrote', out)
    print('frames', len(frames), 'props', len(project['props']))


if __name__ == '__main__':
    build()
