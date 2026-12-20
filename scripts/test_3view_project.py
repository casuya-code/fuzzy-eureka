import json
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
page.wait_for_timeout(5000)

info = page.evaluate("""() => ({
  info: document.getElementById('info')?.textContent,
  frames: frames.length,
  fps: +document.getElementById('fps')?.value,
  canvas: [W, H],
  stamps: document.getElementById('uiprops')?.children.length,
  fxClips: FX.length,
  fxFrames: FX.map(c => c.f + 1),
  musicBytes: (SC[si].au2D || '').length,
  holds: frames.slice(0, 5).map(f => f.h)
})""")
print(json.dumps(info, ensure_ascii=True))
page.screenshot(path=shot, full_page=False)
print('screenshot', shot)
browser.close()
p.stop()
