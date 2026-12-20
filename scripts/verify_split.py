orig = open(r"C:\Users\Admin\Desktop\Animation\js\app-core.js","r",encoding="utf-8").read()
parts = []
for n in [
 '01-state-render-timeline.js','02-project-audio-export.js','03-motion-tween.js','04-input-history-tools.js',
 '05-rig-poses.js','06-pose-import-director.js','07-stamps-fx-backdrops.js','08-frames-manual-boot.js']:
    parts.append(open(r"C:\Users\Admin\Desktop\Animation\js\app\\"+n,'r',encoding='utf-8').read())
joined=''.join(parts)
print('same', joined==orig, len(orig), len(joined))
