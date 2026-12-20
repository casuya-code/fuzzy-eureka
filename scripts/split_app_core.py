import os

src_path = r'C:\Users\Admin\Desktop\Animation\js\app-core.js'
out_dir = r'C:\Users\Admin\Desktop\Animation\js\app'
lines = open(src_path, 'r', encoding='utf-8').readlines()

cuts = [1, 230, 362, 529, 679, 933, 1163, 1369]
names = [
    '01-state-render-timeline.js',
    '02-project-audio-export.js',
    '03-motion-tween.js',
    '04-input-history-tools.js',
    '05-rig-poses.js',
    '06-pose-import-director.js',
    '07-stamps-fx-backdrops.js',
    '08-frames-manual-boot.js',
]

os.makedirs(out_dir, exist_ok=True)
for i, (start, name) in enumerate(zip(cuts, names)):
    end = cuts[i + 1] - 1 if i + 1 < len(cuts) else len(lines)
    chunk = lines[start - 1:end]
    out = os.path.join(out_dir, name)
    open(out, 'w', encoding='utf-8', newline='\n').write(''.join(chunk))
    print(name, start, '-', end, 'lines=', len(chunk))
print('total', len(lines))
