import base64
from PIL import Image
from playwright.sync_api import sync_playwright

html = 'file:///' + r'C:\Users\Admin\Desktop\Animation\index.html'.replace('\\', '/')
proj = r'C:\Users\Admin\Desktop\Animation\3-view-club.flipbook.json'
p = sync_playwright().start()
browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
page = browser.new_context(viewport={'width': 1400, 'height': 900}).new_page()
page.goto(html, wait_until='load', timeout=30000)
page.wait_for_timeout(800)
page.set_input_files('#pif', proj)
page.wait_for_timeout(2000)
data = page.evaluate("() => document.getElementById('cv').toDataURL()")
b64 = data.split(',', 1)[1]
img = Image.open(__import__('io').BytesIO(base64.b64decode(b64))).convert('RGB')
colors = img.getcolors(maxcolors=1000000)
print('size', img.size, 'unique colors', len(colors) if colors else '>1M')
print('top colors', sorted(colors, reverse=True)[:6] if colors else None)
browser.close()
p.stop()
