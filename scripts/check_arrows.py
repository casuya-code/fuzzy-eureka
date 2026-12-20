p = r'C:\Users\Admin\Desktop\Animation\index.html'
t = open(p, 'r', encoding='utf-8').read()
for sid in ['sl','sr','fl','fr2']:
    needle = f'id="{sid}">'
    i = t.find(needle)
    seg = t[i:i+40]
    print(sid, '=>', seg.encode('unicode_escape').decode('ascii'))
