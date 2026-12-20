"""Use the app's own Export film button and capture the generated MP4 blob."""

import base64
import os

from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = os.environ.get('FLIPBOOK_URL', 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/'))
PROJECT = os.path.join(ROOT, '3-view-club.flipbook.json')
OUT = os.environ.get('FLIPBOOK_EXPORT_OUT', os.path.join(ROOT, '3-view-club.mp4'))

p = sync_playwright().start()
browser = p.chromium.launch(
    executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    headless=True,
)
page = browser.new_context(viewport={'width': 1400, 'height': 900}).new_page()
page.goto(HTML, wait_until='load', timeout=30000)
page.wait_for_timeout(700)
page.evaluate("""() => {
  window.__lastBlob = null;
  const orig = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (b) => { if (b instanceof Blob) window.__lastBlob = b; return orig(b); };
}""")
page.set_input_files('#pif', PROJECT)
page.wait_for_function("() => document.getElementById('info')?.textContent === 'Project opened'", timeout=60000)
page.click('#ef')
page.wait_for_function("() => document.getElementById('mb').textContent.includes('Exported at full speed')", timeout=60000)
data = page.evaluate("""async () => {
  const fr = new FileReader();
  fr.readAsDataURL(window.__lastBlob);
  return await new Promise(r => fr.onload = () => r(fr.result));
}""")
raw = base64.b64decode(data.split(',', 1)[1])
with open(OUT, 'wb') as fh:
    fh.write(raw)
print('app export', OUT, len(raw), 'bytes')
browser.close()
p.stop()
