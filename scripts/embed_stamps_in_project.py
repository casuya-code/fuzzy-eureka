import json, base64, re

p = r'C:\Users\Admin\Desktop\Animation\zero-followers-reel.flipbook.json'
proj = json.load(open(p, 'r', encoding='utf-8'))
block = open(r'C:\Users\Admin\Desktop\Animation\scripts\ui_stamps_block.js', 'r', encoding='utf-8').read()
items = re.findall(r'\{n:"([^"]+)",svg:`(.*?)`\}', block, re.S)
props = []
for name, svg in items:
    b64 = base64.b64encode(svg.encode('utf-8')).decode()
    data = 'data:image/svg+xml;base64,' + b64
    props.append({'n': name, 'u': data})
proj['props'] = props
open(p, 'w', encoding='utf-8').write(json.dumps(proj, ensure_ascii=False))
print('props', len(props))
