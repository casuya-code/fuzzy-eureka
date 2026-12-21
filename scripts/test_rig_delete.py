import json
import os
import sys

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')


def main():
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
            headless=True,
        )
        page = browser.new_context(viewport={'width': 1400, 'height': 900}).new_page()
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.goto(HTML, wait_until='load')
        page.wait_for_function('() => !!window.__flipbookBooted')

        result = page.evaluate("""() => {
          setSize(960, 540);
          LM = [{n: 'Color', v: 1, o: 1, blend: 'source-over', blur: 0, chroma: 0},
                {n: 'Lines', v: 1, o: 1, blend: 'source-over', blur: 0, chroma: 0}];
          frames = [newFrame()];
          cur = {f: 0, l: 0};
          hist = []; redo = [];
          CAPS = []; CAM = []; REF = null; FLASHES = []; window._flashes = [];
          sync();

          document.getElementById('lr').click();
          document.getElementById('lr').click();
          const name2 = LM[2].n;
          const pose2 = rigPoseFor(0, 2) || LM[2].rig;
          const rect = cv.getBoundingClientRect();
          const client = {
            x: rect.left + pose2.j.hip.x * rect.width / W,
            y: rect.top + pose2.j.hip.y * rect.height / H,
          };

          cur.l = 0;
          setTool('move');
          sync();
          const before = {layers: LM.length, rigs: LM.filter(m => m.type === 'rig').length,
                          rigKeys: Object.keys(frames[0].rig || {}), selected: cur.l};

          const oldCapture = cv.setPointerCapture;
          cv.setPointerCapture = () => {};
          cv.dispatchEvent(new PointerEvent('pointerdown', {clientX: client.x, clientY: client.y,
            button: 0, pointerId: 1, pointerType: 'mouse', bubbles: true}));
          const selected = cur.l;
          cv.dispatchEvent(new PointerEvent('pointerup', {clientX: client.x, clientY: client.y,
            button: 0, pointerId: 1, pointerType: 'mouse', bubbles: true}));
          cv.setPointerCapture = oldCapture;

          document.getElementById('ld').click();
          const afterButton = {layers: LM.length, rigs: LM.filter(m => m.type === 'rig').length,
                               rigKeys: Object.keys(frames[0].rig || {}), names: LM.map(m => m.n),
                               selected: cur.l};

          document.getElementById('lr').click();
          document.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'Delete', bubbles: true}));
          const afterKey = {layers: LM.length, rigs: LM.filter(m => m.type === 'rig').length,
                            rigKeys: Object.keys(frames[0].rig || {}), names: LM.map(m => m.n)};

          return {name2, before, selected, afterButton, afterKey};
        }""")

        browser.close()

    print(json.dumps(result))
    print('ERRORS', json.dumps(errors[:8]))

    assert result['before']['rigs'] == 2
    assert result['selected'] == 2, 'clicking a rig figure must select that rig layer'
    assert result['afterButton']['layers'] == 3
    assert result['afterButton']['rigs'] == 1
    assert result['afterButton']['rigKeys'] == ['1'], 'remaining rig keys must be remapped'
    assert result['afterButton']['names'] == ['Color', 'Rig 1', 'Lines']
    assert result['afterButton']['selected'] == 2
    assert result['afterKey']['layers'] == 3
    assert result['afterKey']['rigs'] == 1
    assert result['afterKey']['rigKeys'] == ['1']
    assert result['afterKey']['names'] == ['Color', 'Rig 1', 'Lines']
    assert not errors, errors
    print('RIG DELETE PASSED')


if __name__ == '__main__':
    sys.exit(main())
