path = r"C:\Users\Admin\Desktop\Animation\index.html"
html = open(path, 'r', encoding='utf-8').read()
old = """<script src="./js/ava-engine.js"></script>
<script src="./js/app-core.js?v=uistamps53c"></script>
<script src="./js/ai-assistant.js"></script>"""
new = """<script src="./js/ava-engine.js"></script>
<script src="./js/app/01-state-render-timeline.js?v=split1"></script>
<script src="./js/app/02-project-audio-export.js?v=split1"></script>
<script src="./js/app/03-motion-tween.js?v=split1"></script>
<script src="./js/app/04-input-history-tools.js?v=split1"></script>
<script src="./js/app/05-rig-poses.js?v=split1"></script>
<script src="./js/app/06-pose-import-director.js?v=split1"></script>
<script src="./js/app/07-stamps-fx-backdrops.js?v=split1"></script>
<script src="./js/app/08-frames-manual-boot.js?v=split1"></script>
<script src="./js/ai-assistant.js"></script>"""
assert old in html, 'not found'
open(path, 'w', encoding='utf-8').write(html.replace(old, new))
print('ok')
