from playwright.sync_api import sync_playwright

html = 'file:///' + r'C:\Users\Admin\Desktop\Animation\index.html'.replace('\\', '/')
proj = r'C:\Users\Admin\Desktop\Animation\3-view-club.flipbook.json'
shot = r'C:\Users\Admin\Desktop\Animation\3-view-club-check.png'

p = sync_playwright().start()
browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
page = browser.new_context(viewport={'width': 1400, 'height': 900}).new_page()
page.goto(html, wait_until='load', timeout=30000)
page.wait_for_timeout(1000)

page.set_input_files('#pif', proj)
page.wait_for_timeout(2500)

info = page.evaluate("""() => ({
  info: document.getElementById('info')?.textContent,
  frames: document.getElementById('tl')?.children.length,
  layers: Array.from(document.querySelectorAll('#lys button')).map(b=>b.textContent.trim()).filter(Boolean).slice(0,20),
  stamps: document.getElementById('uiprops')?.children.length,
  fps: document.getElementById('fps')?.value,
  canvasW: document.getElementById('cv')?.width,
  canvasH: document.getElementById('cv')?.height,
  holds: Array.from(document.getElementById('tl')?.children||[]).map(d=>d.textContent.trim()).slice(0,5)
})""")
import json
print(json.dumps(info, ensure_ascii=True))
page.screenshot(path=shot, full_page=False)
print('screenshot', shot)
browser.close()
p.stop()
