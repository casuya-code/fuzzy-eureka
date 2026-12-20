import subprocess

def git_head(path):
    return subprocess.check_output(['git','show','HEAD:'+path], cwd=r'C:\Users\Admin\Desktop\Animation').decode('utf-8')

def block_between(text, start, end):
    i = text.find(start)
    j = text.find(end, i)
    return i, j, text[i:j]

index_path = r'C:\Users\Admin\Desktop\Animation\index.html'
fb_path = r'C:\Users\Admin\Desktop\Animation\Flipbook Studio.html'

head = git_head('index.html')
cur = open(index_path, 'r', encoding='utf-8').read()

# remove BOM if present
if cur.startswith('\ufeff'):
    cur = cur[1:]
    print('removed BOM')

# restore toolOptions block from HEAD (the "Restore missing tool options bar" fix)
_, _, good = block_between(head, '<div id="toolOptions"', '</div>\n<main id="stage">')
i, j, _ = block_between(cur, '<div id="toolOptions"', '</div>\n<main id="stage">')
if i != -1:
    cur = cur[:i] + good + cur[j:]
    print('restored toolOptions')

open(index_path, 'w', encoding='utf-8', newline='\n').write(cur)
open(fb_path, 'w', encoding='utf-8', newline='\n').write(cur)
print('synced')
