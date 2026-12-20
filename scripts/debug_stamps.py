from playwright.sync_api import sync_playwright
html = 'file:///' + r'C:\Users\Admin\Desktop\Animation\index.html'.replace('\\', '/')
p = sync_playwright().start()
browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
context = browser.new_context(viewport={'width': 1400, 'height': 900})
page = context.new_page()
page.goto(html, wait_until='load', timeout=30000)
page.wait_for_timeout(1500)
info = page.evaluate("""() => {
  const el = document.getElementById('uiprops');
  const kids = Array.from(el.children).slice(0,3).map(k => {
    const r = k.getBoundingClientRect();
    const s = getComputedStyle(k);
    return {tag:k.tagName, w:r.width, h:r.height, d:s.display, vis:s.visibility, op:s.opacity, inner:k.innerHTML.slice(0,60)};
  });
  const s = getComputedStyle(el);
  return {childCount: el.children.length, elW: s.width, elH:s.height, elMaxH:s.maxHeight, elOverflow:s.overflow, elDisplay:s.display, scrollH: el.scrollHeight, clientH: el.clientHeight, kids};
}""")
print(info)
browser.close(); p.stop()
