import re, os

p = r"C:\Users\Admin\Desktop\Animation\js\app-core.js"
src = open(p,'r',encoding='utf-8').read()
block = open(r"C:\Users\Admin\Desktop\Animation\scripts\ui_stamps_block.js",'r',encoding='utf-8').read().strip()
pattern = r"const UI_STAMPS=\[.*?\n\];"
m = re.search(pattern, src, re.S)
if not m:
    print('NOT FOUND')
    raise SystemExit(1)
new = src[:m.start()] + block + src[m.end():]
open(p,'w',encoding='utf-8',newline='\n').write(new)
print('replaced', len(block), 'chars')
