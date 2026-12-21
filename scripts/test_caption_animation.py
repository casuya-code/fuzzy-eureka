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
          bg = '#000000';
          CAM = []; REF = null; FLASHES = []; window._flashes = [];
          LM = [{n: 'Color', v: 1, o: 1, blend: 'source-over', blur: 0, chroma: 0}];
          frames = Array.from({length: 12}, () => newFrame());
          cur = {f: 0, l: 0};
          tool = 'brush';
          CAPS = [];

          document.getElementById('cpt').value = 'UI TEST';
          document.getElementById('cpn').value = '8';
          document.getElementById('cpl').value = 'center';
          document.getElementById('cps').value = 'solid';
          document.getElementById('ca').value = 'slide';
          document.getElementById('caf').value = '4';
          document.getElementById('cpa').click();

          const out = {ui: CAPS[0]};
          const cap = (an) => ({a: 0, b: 11, t: 'FADE TEST', al: 'center', st: 'solid', an, af: 6});
          const bright = () => {
            render(1);
            const d = cx.getImageData(0, 0, W, H).data;
            let sum = 0;
            for (let y = H - 170; y < H; y += 2) {
              for (let x = 0; x < W; x += 2) sum += d[(y * W + x) * 4];
            }
            return sum;
          };

          CAPS = [cap('fadeIn')];
          cur.f = 0; out.fadeInStart = bright();
          cur.f = 5; out.fadeInEnd = bright();

          CAPS = [cap('fadeOut')];
          cur.f = 0; out.fadeOutStart = bright();
          cur.f = 11; out.fadeOutEnd = bright();

          CAPS = [cap('fade')];
          cur.f = 0; out.fadeStart = bright();
          cur.f = 5; out.fadeMid = bright();
          cur.f = 11; out.fadeEnd = bright();

          CAPS = [cap('slide')];
          cur.f = 0; out.slideStart = bright();

          CAPS = [cap('pop')];
          cur.f = 0; out.popStart = bright();
          cur.f = 5; out.popEnd = bright();

          const packed = pack();
          out.packed = packed.scenes[0].caps[0];

          CAPS = [{a: 0, b: 11, t: 'FADE TEST', al: 'center', st: 'solid'}];
          cur.f = 0; out.legacy = bright();
          return out;
        }""")

        browser.close()

    print(json.dumps(result))
    print('ERRORS', json.dumps(errors[:8]))

    assert result['ui']['t'] == 'UI TEST'
    assert result['ui']['an'] == 'slide' and result['ui']['af'] == 4
    assert result['ui']['a'] == 0 and result['ui']['b'] == 7
    assert result['packed']['an'] == 'pop' and result['packed']['af'] == 6

    assert result['fadeInStart'] > 0
    assert result['fadeInStart'] < result['fadeInEnd'] * 0.45, 'fade in must ramp up'
    assert result['fadeOutEnd'] < result['fadeOutStart'] * 0.45, 'fade out must ramp down'
    assert result['fadeMid'] > result['fadeStart'] * 2
    assert result['fadeMid'] > result['fadeEnd'] * 2
    assert 0 < result['slideStart'] < result['legacy']
    assert 0 < result['popStart'] < result['popEnd']
    assert result['legacy'] > result['fadeStart'] * 2, 'legacy captions stay solid'
    assert not errors, errors
    print('CAPTION ANIMATION PASSED')


if __name__ == '__main__':
    sys.exit(main())
