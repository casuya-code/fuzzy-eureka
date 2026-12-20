path = r'C:\Users\Admin\Desktop\Animation\index.html'
t = open(path, 'r', encoding='utf-8').read()
replacements = [
    ('<button id="sl">Scene \u25b6</button>', '<button id="sl">Scene \u25c0</button>'),
    ('<button id="fl">Move \u25b6</button>', '<button id="fr2">Move \u25b6</button>'), # no-op anchor check
]
# do targeted replacements
t2 = t
t2 = t2.replace('<button id="sl">Scene \u25b6</button><button id="sr">Scene \u25b6</button>',
                '<button id="sl">Scene \u25c0</button><button id="sr">Scene \u25b6</button>')
t2 = t2.replace('<button id="fl">Move \u25b6</button><button id="fr2">Move \u25b6</button>',
                '<button id="fl">Move \u25c0</button><button id="fr2">Move \u25b6</button>')
if t2 == t:
    # maybe already changed by previous edit but got mangled to '?'
    t2 = t.replace('<button id="sl">Scene ?</button><button id="sr">Scene ?</button>',
                   '<button id="sl">Scene \u25c0</button><button id="sr">Scene \u25b6</button>')
    t2 = t2.replace('<button id="fl">Move ?</button><button id="fr2">Move ?</button>',
                    '<button id="fl">Move \u25c0</button><button id="fr2">Move \u25b6</button>')
open(path, 'w', encoding='utf-8', newline='\n').write(t2)
print('changed', t2 != t)
# show the lines
for line in t2.splitlines():
    if 'id="sl"' in line or 'id="fl"' in line:
        # print safe
        for part in ['id="sl">Scene ', 'id="sr">Scene ', 'id="fl">Move ', 'id="fr2">Move ']:
            idx=line.find(part)
            if idx!=-1:
                print(repr(line[idx:idx+20]))
        break
