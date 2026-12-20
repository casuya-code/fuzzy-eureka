p = r'C:\Users\Admin\Desktop\Animation\index.html'
t = open(p, 'r', encoding='utf-8').read()
for sid in ['pv','nx']:
    needle = f'id="{sid}"'
    i = t.find(needle)
    print(sid, '=>', t[i:i+60].encode('unicode_escape').decode('ascii'))
