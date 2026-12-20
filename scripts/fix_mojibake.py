import os, shutil

def fix_text(t):
    repls = [
        ('\u00e2\u20ac\u201d', '\u2014'), # em dash
        ('\u00e2\u20ac\u201c', '\u2013'), # en dash
        ('\u00e2\u20ac\u2018', '\u2018'),
        ('\u00e2\u20ac\u2019', '\u2019'),
        ('\u00e2\u20ac\xa2', '\u2022'), # bullet
        ('\u00e2\u20ac\xa6', '...'),    # ellipsis
        ('\u00c2\u00b0', '\u00b0'),      # degree
        ('\u00e2\u02c6\u2019', '\u2212'), # minus
        ('\u00e2\u2014\u20ac', '\u25b6'), # play arrow
        ('\u00e2\u2013\u00b6', '\u25b6'), # play/filled arrow variant
        ('\u00e2\u2013\u00a0', '\u25a0'), # stop square
        ('\u00e2\u2013\u00b8', '\u25b8'), # small arrow
        ('\u00e2\u0178\u00b5', '\U0001F50A'), # speaker (if any)
        ('\u00c3\u2014', '\u00d7'),      # multiplication sign
        ('\u00c2', ''),                 # stray latin1 marker (last resort)
    ]
    for a,b in repls:
        t = t.replace(a,b)
    # clean up any remaining replacement chars by context-safe fallbacks
    t = t.replace('\ufffd-%', 'cam')
    t = t.replace('\ufffdT\ufffd', 'fx')
    t = t.replace('\ufffd', '')
    return t

root = r'C:\Users\Admin\Desktop\Animation'
targets = []
for dirpath, _, files in os.walk(root):
    if '.git' in dirpath or 'node_modules' in dirpath:
        continue
    for fn in files:
        if not fn.lower().endswith(('.html','.js','.css','.md','.json','.txt')):
            continue
        targets.append(os.path.join(dirpath, fn))

changed = []
for p in targets:
    b = open(p,'rb').read()
    try:
        t = b.decode('utf-8')
    except Exception:
        continue
    t2 = fix_text(t)
    if t2 != t:
        open(p,'w',encoding='utf-8',newline='\n').write(t2)
        changed.append(p)

# ensure Flipbook Studio.html synced to index.html
idx = os.path.join(root, 'index.html')
fb = os.path.join(root, 'Flipbook Studio.html')
if os.path.exists(idx):
    shutil.copyfile(idx, fb)
    print('synced Flipbook Studio.html')

print('changed', len(changed))
for c in changed:
    print(' -', os.path.relpath(c, root))
