import json, math, base64, io, os
from PIL import Image, ImageDraw, ImageFont

W,H = 1280,720
FPS = 24
TOTAL = 288

# --- draw BG/UI ---
img = Image.new('RGBA',(W,H),(18,21,30,255)) # #12151E
d = ImageDraw.Draw(img)

# try to load a font
def font(size):
    for name in ["segoeui.ttf","arial.ttf","DejaVuSans.ttf"]:
        try: return ImageFont.truetype(name,size)
        except: pass
    return ImageFont.load_default()
def fontb(size):
    for name in ["segoeuib.ttf","arialbd.ttf","DejaVuSans-Bold.ttf"]:
        try: return ImageFont.truetype(name,size)
        except: pass
    return font(size)

# phone shell
shell = (455,32,455+370,32+624)
d.rounded_rectangle(shell, radius=28, fill=(9,9,11,255), outline=(39,39,42,255), width=2)
# inner screen area
screen = (457,60,823,654)
d.rectangle(screen, fill=(12,12,14,255))
# top header
d.text((500,68), "Reels", fill=(244,244,245,255), font=fontb(22))
# camera icon simple
cx,cy=782,75
d.rounded_rectangle((cx-12,cy-8,cx+12,cy+8), radius=3, outline=(228,228,231,255), width=2)
d.ellipse((cx-5,cy-5,cx+5,cy+5), outline=(228,228,231,255), width=2)

# creator profile bar
# avatar
ax,ay,r = 500,505,18
d.ellipse((ax-r,ay-r,ax+r,ay+r), outline=(225,48,108,255), width=3, fill=(39,39,42,255))
d.text((528,486), "@late_night_rig", fill=(244,244,245,255), font=fontb(16))
d.text((528,506), "Original audio", fill=(161,161,170,255), font=font(12))
# follow button default
d.rounded_rectangle((635,480,635+84,480+28), radius=8, fill=(59,130,246,255))
d.text((652,486), "Follow", fill=(255,255,255,255), font=fontb(13))

# right action rail icons (simple)
rail_x=786
items=[(355,"<3","12"),(425,"...","4"),(495,">","Share"),(565,"o","")]
# draw simple glyphs
for (yy,icon,label) in items:
    # circle bg
    d.ellipse((rail_x-18,yy-18,rail_x+18,yy+18), fill=(30,30,34,200))
    d.text((rail_x-8,yy-10), icon, fill=(228,228,231,255), font=font(16))
    if label:
        bbox=d.textbbox((0,0),label,font=font(12))
        tw=bbox[2]-bbox[0]
        d.text((rail_x-tw/2,yy+22), label, fill=(228,228,231,255), font=font(12))

# follower counter badge (initial state frame 1)
d.rounded_rectangle((475,108,475+176,108+36), radius=10, fill=(24,24,27,230), outline=(63,63,70,255), width=1)
d.text((488,116), "3 followers", fill=(244,244,245,255), font=fontb(14))

# reach toast (initial)
d.rounded_rectangle((560,168,720,196), radius=14, fill=(39,39,42,220), outline=(63,63,70,255), width=1)
d.text((575,175), "Reach: 14 views", fill=(161,161,170,255), font=font(12))

# caption area
d.text((475,545), "POV: you post at 2am and the comments...", fill=(228,228,231,255), font=font(13))
d.text((475,565), "#animation #indiedev #reels", fill=(161,161,170,255), font=font(12))

# bottom scrubber
d.rectangle((455,648,455+370,652), fill=(63,63,70,255))
d.rectangle((455,648,455+60,652), fill=(225,48,108,255))

# bottom caption outside phone
d.text((40,680), "Zero Followers & The Comment Section", fill=(113,113,122,255), font=font(14))

# floor line hint
d.line((0,640,W,640), fill=(39,39,42,255), width=1)

buf=io.BytesIO(); img.save(buf,format='PNG')
bg_data = 'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()

# blank transparent
blank = Image.new('RGBA',(W,H),(0,0,0,0))
b=io.BytesIO(); blank.save(b,format='PNG')
blank_data='data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()

# --- rig pose builder ---
def def_rig():
    cx,cy=W/2,H/2
    s=min(W,H)*0.18
    return {
        "stroke":"#F97316","width":6,"head":"solid","scale":1,
        "glow":12,"glowC":"#F97316",
        "j":{
            "head":{"x":cx,"y":cy-s*1.6},
            "neck":{"x":cx,"y":cy-s*1.1},
            "spineCtrl":{"x":cx,"y":cy-s*0.6},
            "hip":{"x":cx,"y":cy-s*0.1},
            "lSh":{"x":cx-s*0.35,"y":cy-s*1.0},
            "rSh":{"x":cx+s*0.35,"y":cy-s*1.0},
            "lEl":{"x":cx-s*0.7,"y":cy-s*0.6},
            "rEl":{"x":cx+s*0.7,"y":cy-s*0.6},
            "lHa":{"x":cx-s*0.9,"y":cy-s*0.1},
            "rHa":{"x":cx+s*0.9,"y":cy-s*0.1},
            "lKn":{"x":cx-s*0.25,"y":cy+s*0.7},
            "rKn":{"x":cx+s*0.25,"y":cy+s*0.7},
            "lFo":{"x":cx-s*0.35,"y":cy+s*1.4},
            "rFo":{"x":cx+s*0.35,"y":cy+s*1.4},
        },
        "prop":None
    }

# map from spec joint names to app names
name_map = {
    'head':'head','neck':'neck','hip':'hip',
    'shoulder_L':'lSh','elbow_L':'lEl','hand_L':'lHa',
    'shoulder_R':'rSh','elbow_R':'rEl','hand_R':'rHa',
    'knee_L':'lKn','foot_L':'lFo','knee_R':'rKn','foot_R':'rFo'
}

def pose_from_preset(preset, target_x, target_y, stroke='#F97316'):
    rig = def_rig()
    # compute default height (head to avg foot) for scaling
    def_h = abs(((rig['j']['lFo']['y']+rig['j']['rFo']['y'])/2) - rig['j']['head']['y'])
    src_h = 150.0 # standingHeight from meta
    scale = def_h / src_h
    hip0 = preset.get('hip', {'x':0,'y':0})
    for src_k, dst_k in name_map.items():
        pt = preset.get(src_k)
        if not pt: continue
        rig['j'][dst_k] = {
            'x': target_x + ((pt['x'] - hip0.get('x',0)) * scale),
            'y': target_y + ((pt['y'] - hip0.get('y',0)) * scale)
        }
    # derive spineCtrl
    n=rig['j']['neck']; h=rig['j']['hip']
    rig['j']['spineCtrl'] = {'x':(n['x']+h['x'])/2, 'y':(n['y']+h['y'])/2}
    rig['stroke']=stroke
    rig['glowC']=stroke
    return rig

spec_path = os.path.join(os.path.dirname(__file__), '..', 'zero-followers-spec.json')
spec = json.load(open(spec_path,'r',encoding='utf-8'))
presets = spec['poseLibrary']['presets']
beats = spec['beats']

# build keyframe poses at beat starts
beat_pose_frames = {}
for b in beats:
    pname = b['rig_creator']['posePreset']
    pos = b['rig_creator']['position']
    frame_idx = b['startFrame'] - 1 # 0-based
    beat_pose_frames[frame_idx] = pose_from_preset(presets[pname], pos['x'], pos['y'], stroke='#F97316')

# fill all frames with pose; hold pose until next beat
frames = []
current_pose = None
sorted_keys = sorted(beat_pose_frames.keys())
for i in range(TOTAL):
    if i in beat_pose_frames:
        current_pose = beat_pose_frames[i]
    pose = json.loads(json.dumps(current_pose))
    frames.append({"h":1, "c":[blank_data, blank_data], "t":[None,None], "rig":{"1": pose}})

# add a tiny idle bob on non-key frames for life (subtle head/hand)
for i in range(TOTAL):
    if i in beat_pose_frames: continue
    pose = frames[i]['rig']['1']
    bob = math.sin(i*0.25)*1.5
    pose['j']['head']['y'] += bob
    pose['j']['neck']['y'] += bob*0.5

# also add captions per beat as a nice touch
caps = [
    {"a":0,"b":71,"t":"Posting into the void..."},
    {"a":72,"b":143,"t":"Reading the comments (dangerous)."},
    {"a":144,"b":215,"t":"Wait... someone actually liked it?"},
    {"a":216,"b":287,"t":"Okay maybe keep posting."},
]

# camera: gentle slow push in
cam = [
    {"f":0,"x":640,"y":360,"z":1.0,"e":1},
    {"f":72,"x":640,"y":365,"z":1.02,"e":1},
    {"f":144,"x":642,"y":360,"z":1.04,"e":1},
    {"f":216,"x":640,"y":355,"z":1.06,"e":1},
    {"f":287,"x":640,"y":352,"z":1.08,"e":1},
]

project = {
    "v":2,
    "si":0,
    "w":W,"h":H,
    "poses":[
        # include imported presets in app-friendly POSES shape too (name + d rig)
        {"n":"slump_scroll","d":pose_from_preset(presets['slump_scroll'], W/2, H/2+20, '#F97316')},
        {"n":"squint_read_phone","d":pose_from_preset(presets['squint_read_phone'], W/2, H/2+20, '#F97316')},
        {"n":"double_take_hope","d":pose_from_preset(presets['double_take_hope'], W/2, H/2+20, '#F97316')},
        {"n":"exhausted_cheer","d":pose_from_preset(presets['exhausted_cheer'], W/2, H/2+20, '#F97316')},
    ],
    "flashes":[],
    "props":[],
    "scenes":[
        {
            "n":"Zero Followers & The Comment Section",
            "LM":[
                {"n":"BG UI","v":True,"o":1,"s":True,"type":"raster","blend":"source-over","blur":0,"chroma":0,"glow":0,"glowC":"#7df9ff","rig":None,"sc":bg_data},
                {"n":"Struggling Creator","v":True,"o":1,"s":False,"type":"rig","blend":"source-over","blur":0,"chroma":0,"glow":12,"glowC":"#F97316","rig":beat_pose_frames[0],"sc":""}
            ],
            "bg":"#12151E",
            "fps":FPS,
            "cam":cam,
            "caps":caps,
            "flashes":[],
            "mouth":[None,None,None,None],
            "ref":"",
            "frames":frames
        }
    ],
    # keep the original spec embedded for reference
    "sourceSpec": spec
}

out = os.path.join(os.path.dirname(__file__), '..', 'zero-followers-reel.flipbook.json')
with open(out,'w',encoding='utf-8') as f:
    json.dump(project,f,ensure_ascii=False)
print('written', out)
print('size_mb', os.path.getsize(out)/1024/1024)
print('frames', len(frames))
print('poses', [p['n'] for p in project['poses']])
