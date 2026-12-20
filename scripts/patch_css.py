path = r"C:\Users\Admin\Desktop\Animation\css\app.css"
css = open(path, 'r', encoding='utf-8').read()
old = "#pgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:6px;max-height:220px;overflow:auto}"
if old in css:
    new = old + "\n#uiprops{display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;max-height:180px;overflow:auto;padding:4px;border:1px solid var(--line);border-radius:8px;background:var(--panel2)}\n#uiprops button{font-size:11px;padding:4px 6px;white-space:nowrap}"
    open(path, 'w', encoding='utf-8').write(css.replace(old, new))
    print('ok')
else:
    print('not found')
