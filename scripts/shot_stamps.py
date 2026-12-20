import os
from playwright.sync_api import sync_playwright

html = 'file:///' + r'C:\Users\Admin\Desktop\Animation\index.html'.replace('\\', '/')
out1 = r'C:\Users\Admin\Desktop\Animation\stamp_panel.png'
out2 = r'C:\Users\Admin\Desktop\Animation\full_page.png'

p = sync_playwright().start()
browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
context = browser.new_context(viewport={'width': 1400, 'height': 900})
page = context.new_page()
page.goto(html, wait_until='load', timeout=30000)
page.wait_for_timeout(1500)
# scroll the side panel to show uiprops
page.evaluate("""() => {
  const el = document.getElementById('uiprops');
  if (el) el.scrollIntoView({block: 'center'});
  // also scroll the right panel container
  const panel = document.getElementById('panel');
  if(panel) panel.scrollTop = panel.scrollHeight/2;
}""")
page.wait_for_timeout(500)
# scroll uiprops into view again after panel scroll
page.evaluate("""() => { const el = document.getElementById('uiprops'); if (el) el.scrollIntoView({block: 'center'}); }""")
page.wait_for_timeout(300)

el = page.locator('#uiprops')
box = el.bounding_box()
print('box', box)
el.screenshot(path=out1)
page.screenshot(path=out2, full_page=False)

count = page.evaluate("() => document.getElementById('uiprops')?.children.length")
print('count', count)
names = page.evaluate("() => Array.from(document.querySelectorAll('#uiprops .uistamp-btn span')).map(s=>s.textContent)")
print('names', len(names))
print(names[:8])
print(names[-8:])

# also capture the whole right side panel area around stamps
page.evaluate("""() => { const el = document.getElementById('uiprops'); if (el) { el.scrollTop = 0; el.scrollIntoView({block:'start'}); } }""")
page.wait_for_timeout(200)
page.screenshot(path=r'C:\Users\Admin\Desktop\Animation\stamp_panel_context.png', full_page=False)

browser.close(); p.stop()
print('ok')
