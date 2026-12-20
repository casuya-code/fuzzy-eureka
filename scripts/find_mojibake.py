import os

root = r'C:\Users\Admin\Desktop\Animation'
for dirpath, _, files in os.walk(root):
    if '.git' in dirpath or 'node_modules' in dirpath:
        continue
    for fn in files:
        if not fn.lower().endswith(('.js','.html','.css','.json','.md','.py','.txt')):
            continue
        p = os.path.join(dirpath, fn)
        b = open(p, 'rb').read()
        try:
            t = b.decode('utf-8')
        except Exception as e:
            print('NOTUTF8', p, e)
            continue
        for i, line in enumerate(t.splitlines(), 1):
            bad = []
            for ch in line:
                o = ord(ch)
                # replacement char or common mojibake markers (C0/C1 controls shown as chars, or latin1-mangled sequences)
                if ch == '\ufffd':
                    bad.append('U+FFFD')
                # common mojibake: Ãƒ, Ã‚, Ã¢â‚¬â„¢ etc appear as legit chars but are suspicious in this codebase
            # also detect sequences like 'Ã‚Â·' 'Ã¢â‚¬' 'Ãƒ'
            suspicious = []
            for token in ['\u00c2', '\u00e2', '\u00c3', '\ufffd']:
                if token in line:
                    suspicious.append(repr(token))
            if bad or suspicious:
                safe = line.encode('unicode_escape').decode('ascii')
                print('BAD', p + ':' + str(i), 'flags=' + ','.join(bad+suspicious), '::', safe[:260])
