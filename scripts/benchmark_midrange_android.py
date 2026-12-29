import json
import os
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = os.environ.get('FLIPBOOK_URL', 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/'))


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
        context = browser.new_context(viewport={'width': 412, 'height': 915}, user_agent='Mozilla/5.0 (Linux; Android 13; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36')
        page = context.new_page()
        cdp = context.new_cdp_session(page)
        # Approximate mid-range Android CPU constraints.
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        cdp.send('Emulation.setEmulatedMedia', {'media': 'screen', 'features': [{'name': 'prefers-reduced-motion', 'value': 'no'}]})

        t0 = time.time()
        page.goto(HTML, wait_until='load', timeout=60000)
        page.wait_for_function('() => !!window.__flipbookBooted', timeout=60000)
        boot_ms = round((time.time() - t0) * 1000)

        result = page.evaluate("""async () => {
          const sleep = ms => new Promise(r => setTimeout(r, ms));
          if (window.__perfReset) window.__perfReset();
          const frameTimes = [];
          let last = performance.now();
          for (let i = 0; i < 40; i++) {
            render();
            await new Promise(r => requestAnimationFrame(r));
            const now = performance.now();
            frameTimes.push(now - last); last = now;
          }
          const avg = frameTimes.reduce((a,b)=>a+b,0)/frameTimes.length;
          const p95 = frameTimes.slice().sort((a,b)=>a-b)[Math.floor(frameTimes.length*0.95)-1];
          const fxOn = () => { try { GF.bloom=true; GF.autoSmear=true; return true; } catch(e){ return false; } };
          const fxOff = () => { try { GF.bloom=false; GF.autoSmear=true; return true; } catch(e){ return false; } };
          fxOn(); render();
          const heavyStart = performance.now(); for(let i=0;i<20;i++){ render(); }
          const heavyMs = performance.now()-heavyStart;
          fxOff(); render();
          const lightStart = performance.now(); for(let i=0;i<20;i++){ render(); }
          const lightMs = performance.now()-lightStart;
          const perf = window.__perfReport ? window.__perfReport() : null;
          const bench = (window.__perfBenchmarkRender ? window.__perfBenchmarkRender(7) : null);
          return {avgMs:+avg.toFixed(2), p95Ms:+p95.toFixed(2), heavy20Ms:+heavyMs.toFixed(1), light20Ms:+lightMs.toFixed(1), frames:frames.length, fps:+$('fps').value||12, perf, bench};
        }""")

        result['bootMs'] = boot_ms
        result['profile'] = {'cpuThrottlingRate': 4, 'viewport': {'width': 412, 'height': 915}, 'device': 'Pixel-5-like proxy'}
        out = os.path.join(ROOT, 'scripts', 'benchmark_midrange_android.result.json')
        with open(out, 'w', encoding='utf-8') as f: json.dump(result, f, indent=2)
        print(json.dumps(result))
        browser.close()


if __name__ == '__main__':
    main()
