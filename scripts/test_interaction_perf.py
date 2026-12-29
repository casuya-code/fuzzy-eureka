"""Regression test for click-path timeline work and async project serialization."""

import json
import os

from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = os.environ.get('FLIPBOOK_URL', 'http://127.0.0.1:8123/index.html')
PROJECT = os.path.join(ROOT, '3-view-club.flipbook.json')

errors = []


def main():
    p = sync_playwright().start()
    browser = p.chromium.launch(
        executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
        headless=True,
    )
    page = browser.new_context(viewport={'width': 1400, 'height': 900}).new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.on('console', lambda m: errors.append(
        'console ' + (m.location.get('url') or '') + ': ' + m.text
    ) if m.type == 'error' else None)
    page.on('dialog', lambda d: d.dismiss())

    page.goto(HTML, wait_until='load', timeout=30000)
    page.wait_for_function(
        "() => document.getElementById('info')?.textContent.includes('Frame 1/1')",
        timeout=15000,
    )

    timing = page.evaluate("""() => {
      frames = [newFrame()];
      for (let i = 1; i < 200; i++) frames.push(newFrame());
      LM = [
        {n: 'Color', v: 1, o: 1, blend: 'source-over', blur: 0, chroma: 0},
        {n: 'Lines', v: 1, o: 1, blend: 'source-over', blur: 0, chroma: 0},
        {n: 'Cut', v: 1, o: 1, blend: 'source-over', blur: 0, chroma: 0},
      ];
      frames.forEach((f, i) => {
        f.c = [mk(), mk(), mk()];
        f.c[1].getContext('2d').fillStyle = '#f00';
        f.c[1].getContext('2d').fillRect(100 + i, 100, 200, 200);
      });
      cur = {f: 0, l: 1};
      const t1 = performance.now();
      buildTL();
      const buildMs = performance.now() - t1;
      const t2 = performance.now();
      sync();
      const syncMs = performance.now() - t2;
      clearTimeout(st);  // keep the synthetic 200-frame project out of autosave
      return {
        buildMs: +buildMs.toFixed(2),
        syncMs: +syncMs.toFixed(2),
        nodes: document.getElementById('tl').children.length,
        pending: _thumbQ.size,
      };
    }""")
    print('TIMING', json.dumps(timing))
    assert timing['nodes'] == 200
    assert timing['pending'] > 0, 'thumbnail paints must be deferred'
    assert timing['buildMs'] < 60, 'buildTL() must stay out of the click path'
    assert timing['syncMs'] < 80, 'sync() must stay out of the click path'

    page.wait_for_function("() => _thumbQ.size === 0", timeout=20000)
    painted = page.evaluate("""() => {
      const c = document.getElementById('tl').children[0].querySelector('canvas');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let red = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 100) red++;
      return red;
    }""")
    print('DEFERRED_THUMB_RED_PIXELS', painted)
    assert painted > 100, 'deferred thumbnails never painted'

    hold = page.evaluate("""() => {
      document.getElementById('h1').click();
      const d = document.getElementById('tl').children[0];
      return { h: frames[0].h, title: d.title };
    }""")
    print('HOLD_LABEL', json.dumps(hold, ensure_ascii=True))
    assert hold['h'] == 2 and chr(215) + '2' in hold['title']

    packed = page.evaluate("""async () => {
      const p = await packAsync();
      return {
        v: p.v,
        frames: p.scenes[0].frames.length,
        fx: p.scenes[0].fx.length,
        props: Array.isArray(p.props),
      };
    }""")
    print('PACK_ASYNC', json.dumps(packed))
    assert packed == {'v': 3, 'frames': 200, 'fx': 0, 'props': True}

    pointer = page.evaluate("""() => {
      setSize(1920, 1080);
      LM = [{n: 'Color', v: 1, o: 1, blend: 'source-over', blur: 0, chroma: 0}];
      frames = [newFrame()];
      cur = {f: 0, l: 0};
      hist = [];
      const x = lc();
      x.fillStyle = '#f00';
      x.fillRect(0, 0, W, H);
      const t = (label, fn) => {
        const s = performance.now();
        const r = fn();
        return [label, +(performance.now() - s).toFixed(2), r];
      };
      layerHitAt({x: W / 2, y: H / 2});  // pay the one-time GPU sampler warm-up
      return {
        canvasSnap: false,
        out: [
          t('pushH', () => pushH()),
          t('layerHitAt', () => layerHitAt({x: W / 2, y: H / 2})),
        ],
      };
    }""")
    pointer['canvasSnap'] = page.evaluate("() => hist[0].d instanceof HTMLCanvasElement")
    print('POINTER_PATH', json.dumps(pointer))
    assert pointer['canvasSnap'], 'undo snapshots must be canvas copies'
    assert pointer['out'][0][1] < 40, 'pointerdown snapshot must stay off the GPU readback path'
    assert pointer['out'][1][1] < 20, 'layer hit test must stay off the GPU readback path'

    page.set_input_files('#pif', PROJECT)
    page.wait_for_function(
        "() => document.getElementById('info')?.textContent === 'Project opened'",
        timeout=30000,
    )
    page.wait_for_function("() => _thumbQ.size === 0", timeout=20000)
    real = page.evaluate("""() => ({
      frames: frames.length,
      nodes: document.getElementById('tl').children.length,
      firstLabel: document.getElementById('tl').children[0].title,
    })""")
    print('REAL_PROJECT', json.dumps(real, ensure_ascii=True))
    assert real['frames'] == 24 and real['nodes'] == 24

    real_errors = [
        e for e in errors
        if 'favicon.ico' not in e and '/api/chat' not in e
    ]
    print('ERRORS', json.dumps(real_errors[:8], ensure_ascii=True))
    assert not real_errors, 'browser reported errors'

    browser.close()
    p.stop()
    print('INTERACTION PERF CHECKS PASSED')


if __name__ == '__main__':
    main()
