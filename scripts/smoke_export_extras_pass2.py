"""Playwright smoke pass 2: Export extras C22 (GIF options, native Lottie, WebM alpha).

Verifies:
- Module APIs: buildGlobalPalette, lottieEffectStack, buildWebM and browser hooks.
- Lottie shape layer merge for a static vector layer with a blur fxStack, native
  camera-timeline easing tangents, and native layer-timeline easing on a raster layer.
- Browser alpha WebM export when WebCodecs is available, or explicit fallback to the
  transparent PNG ZIP path; __exportAlphaVideoAuto honors the expAlphaWebm checkbox.
"""
import asyncio, os
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'


def ok(name, cond, detail=''):
    print(('PASS' if cond else 'FAIL') + ': ' + name + ((' :: ' + str(detail)) if detail != '' and not cond else ''))
    if not cond:
        raise SystemExit(1)


def approx(a, b, eps=1e-6):
    return abs(a - b) <= eps


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, headless=True)
        context = await browser.new_context(viewport={'width': 1400, 'height': 900})
        page = await context.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(INDEX, wait_until='load')
        await page.wait_for_function('() => window.__flipbookBooted === true', timeout=30000)
        await page.wait_for_timeout(500)

        # --- Module APIs / pure helpers ---
        apis = await page.evaluate("""() => {
          const X = window.AvaExportExtras || {};
          const d1 = new Uint8Array(4 * 4 * 4);
          const d2 = new Uint8Array(4 * 4 * 4);
          for (let i = 0; i < d1.length; i += 4) {
            d1[i] = (i * 3) & 255; d1[i + 1] = (i * 5) & 255; d1[i + 2] = (i * 7) & 255; d1[i + 3] = 255;
            d2[i] = (i * 11) & 255; d2[i + 1] = (i * 13) & 255; d2[i + 2] = (i * 17) & 255; d2[i + 3] = 255;
          }
          const pal = typeof X.buildGlobalPalette === 'function' ? X.buildGlobalPalette([{ data: d1 }, { data: d2 }], { maxColors: 4, transparent: false }) : [];
          const fx = typeof X.lottieEffectStack === 'function' ? X.lottieEffectStack({ fxStack: [
            { type: 'blur', r: 5, on: true }, { type: 'tint', color: '#ff0000', amt: 50, on: true }
          ] }) : { ef: [], unmapped: [] };
          const wm = typeof X.buildWebM === 'function' ? X.buildWebM({ width: 16, height: 16, codec: 'vp8', frames: [
            { data: new Uint8Array([1, 2, 3]), alpha: new Uint8Array([4, 5]), timestamp: 0, duration: 100, key: true }
          ] }) : new Uint8Array();
          const ascii = u8 => Array.prototype.map.call(u8, b => String.fromCharCode(b)).join('');
          const ws = ascii(wm);
          return {
            hasApi: typeof X.buildGlobalPalette === 'function' && typeof X.lottieEffectStack === 'function' && typeof X.buildWebM === 'function',
            hasHooks: typeof window.__exportLottie === 'function' && typeof window.__exportAlphaVideoWebM === 'function' && typeof window.__exportAlphaVideoAuto === 'function',
            palLen: pal.length,
            palValid: pal.length >= 1 && pal.length <= 4 && pal.every(c => Array.isArray(c) && c.length === 3 && c.every(v => v >= 0 && v <= 255)),
            fxLen: fx.ef.length, fxTy: fx.ef.map(e => e.ty), fxUnmapped: fx.unmapped,
            wmHead: Array.from(wm.slice(0, 4)), wmLen: wm.length,
            wmVp8: ws.indexOf('V_VP8') >= 0,
            wmAlphaId: ws.indexOf(String.fromCharCode(0xEE, 0x81, 0x01)) >= 0
          };
        }""")
        ok('C22 module APIs exist (buildGlobalPalette/lottieEffectStack/buildWebM)', apis['hasApi'])
        ok('C22 browser export hooks exist (Lottie/WebM/auto)', apis['hasHooks'])
        ok('C22 buildGlobalPalette respects color cap', apis['palValid'], apis['palLen'])
        ok('C22 lottieEffectStack maps blur+tint natively', apis['fxLen'] == 2 and apis['fxTy'] == [29, 20] and apis['fxUnmapped'] == [], (apis['fxLen'], apis['fxTy'], apis['fxUnmapped']))
        ok('C22 buildWebM emits EBML/V_VP8/BlockAdditional alpha', apis['wmHead'] == [0x1a, 0x45, 0xdf, 0xa3] and apis['wmLen'] > 40 and apis['wmVp8'] and apis['wmAlphaId'], apis)

        # --- Fixture for Lottie native easing / fx / merge ---
        await page.evaluate("""() => {
          window.__captured = null;
          window.show = (el, msg, opts) => { window.__captured = { el: el, msg: msg, n: opts && opts.n, b: opts && opts.b }; };
          while (frames.length < 3) frames.push(newFrame());
          frames.length = 3;
          const shape = { p: [[100, 100], [260, 100], [260, 200], [100, 200]], closed: true, c: '#16202b', w: 4, fill: '#3e9fe8' };
          for (let i = 0; i < 3; i++) {
            const fr = frames[i];
            fr.h = 1;
            if (!fr.v) fr.v = {};
            fr.v[0] = [JSON.parse(JSON.stringify(shape))];
            const c0 = fr.c[0].getContext('2d'); c0.clearRect(0, 0, W, H);
            const c1 = fr.c[1].getContext('2d'); c1.clearRect(0, 0, W, H);
            c1.fillStyle = '#ff3366'; c1.fillRect(60, 60, 120, 120);
          }
          const cleanLayer = (m, name, fxStack) => Object.assign(m, {
            n: name, v: 1, o: 1, blend: 'source-over', blur: 0, chroma: 0, sat: 100, hue: 0, bri: 100, con: 100, inv: false,
            shadow: 0, glow: 0, glowOn: false, tintAmt: 0, fxStack: fxStack
          });
          cleanLayer(LM[0], 'Vec', [{ type: 'blur', r: 8, on: true }]);
          cleanLayer(LM[1], 'Ras', []);
          const sc = SC[si];
          sc.fps = 12;
          const ck = [
            { f: 0, x: 480, y: 270, z: 1, a: 0, e: 2 },
            { f: 2, x: 520, y: 270, z: 1.2, a: 10, e: 1 }
          ];
          sc.cameraTimeline = ck;
          sc.cam = ck;
          CAM = ck;
          sc.layerTimeline = {
            1: { keyframes: [
              { f: 0, ease: 2, props: { x: 0, y: 0, rot: 0, scaleX: 1, scaleY: 1, opacity: 1 } },
              { f: 2, ease: 1, props: { x: 60, y: 0, rot: 0, scaleX: 1, scaleY: 1, opacity: 0.5 } }
            ] }
          };
          document.getElementById('rf').value = 1;
          document.getElementById('rt').value = 3;
          document.getElementById('fps').value = 12;
          cur.f = 0; cur.l = 0;
          render();
        }""")
        await page.wait_for_timeout(150)

        lot = await page.evaluate("""() => {
          const doc = window.__exportLottie();
          if (!doc) return null;
          return {
            v: doc.v, fr: doc.fr, ip: doc.ip, op: doc.op,
            metaFormat: doc.meta && doc.meta.format,
            assets: (doc.assets || []).map(a => ({ id: a.id, w: a.w, h: a.h, prefix: String(a.p || '').slice(0, 22) })),
            layers: (doc.layers || []).map(l => ({
              ty: l.ty, nm: l.nm, ef: l.ef || null, ks: l.ks || null,
              shapeCount: Array.isArray(l.shapes) ? l.shapes.length : 0
            }))
          };
        }""")
        ok('C22 lottie export produced doc', lot is not None and lot.get('metaFormat') == 'flipbook-lottie/1')
        ok('C22 lottie fps/duration match fixture', lot['fr'] == 12 and lot['op'] == 3, (lot['fr'], lot['op']))

        shape_layers = [l for l in lot['layers'] if l['ty'] == 4]
        img_layers = [l for l in lot['layers'] if l['ty'] == 2]
        ok('C22 static vector layer merged into one shape slice', len(shape_layers) == 1 and shape_layers[0]['nm'] == 'Vec', [(l['ty'], l['nm']) for l in lot['layers']])
        ok('C22 shape layer keeps vector shapes', shape_layers[0]['shapeCount'] > 0, shape_layers[0]['shapeCount'])

        vec = shape_layers[0]
        ef = vec.get('ef') or []
        ok('C22 blur fxStack mapped to native Lottie effect', len(ef) == 1 and ef[0]['ty'] == 29 and ef[0]['nm'] == 'Gaussian Blur' and ef[0]['ef'][0]['v']['k'] == 8, ef)
        vks = vec['ks']
        ok('C22 camera timeline animates shape position/scale/rotation', vks['p']['a'] == 1 and vks['s']['a'] == 1 and vks['r']['a'] == 1, (vks['p'].get('a'), vks['s'].get('a'), vks['r'].get('a')))
        ok('C22 camera route produces 2 native keyframes (ticks 0/2)', len(vks['p']['k']) == 2 and len(vks['s']['k']) == 2 and len(vks['r']['k']) == 2 and vks['p']['k'][0]['t'] == 0 and vks['p']['k'][1]['t'] == 2, ([len(vks[k]['k']) for k in ('p', 's', 'r')], [vks['p']['k'][0]['t'], vks['p']['k'][-1]['t']]))
        k0 = vks['p']['k'][0]
        ok('C22 camera ease-out tangents on first key', approx(k0['o']['x'][0], 0) and approx(k0['o']['y'][0], 0) and approx(k0['i']['x'][0], 0.58) and approx(k0['i']['y'][0], 1), (k0.get('o'), k0.get('i')))
        klast = vks['p']['k'][-1]
        ok('C22 camera key values actually change', k0['s'] != klast['s'] and vks['s']['k'][0]['s'] != vks['s']['k'][-1]['s'] and vks['r']['k'][0]['s'] != vks['r']['k'][-1]['s'])

        ok('C22 raster layer has image slices', len(img_layers) >= 1, len(img_layers))
        img = next((l for l in img_layers if str(l['nm']).startswith('Ras')), img_layers[0])
        iks = img['ks']
        ok('C22 layer timeline animates raster position', iks['p']['a'] == 1 and len(iks['p']['k']) >= 2, (iks['p'].get('a'), len(iks['p'].get('k', []))))
        ik0 = iks['p']['k'][0]
        ok('C22 layer ease-out tangents on first key', approx(ik0['o']['x'][0], 0) and approx(ik0['o']['y'][0], 0) and approx(ik0['i']['x'][0], 0.58) and approx(ik0['i']['y'][0], 1), (ik0.get('o'), ik0.get('i')))
        ok('C22 layer timeline animates raster opacity', iks['o']['a'] == 1 and approx(iks['o']['k'][0]['s'], 100) and approx(iks['o']['k'][-1]['s'], 50), iks['o'])
        ok('C22 embedded raster assets are PNG data URLs', len(lot['assets']) >= 1 and all(a['prefix'].startswith('data:image/png;base64') for a in lot['assets']), [a['prefix'] for a in lot['assets']])

        # --- Alpha WebM (WebCodecs) or explicit fallback ---
        webm = await page.evaluate("""async () => {
          const res = await window.__exportAlphaVideoWebM();
          if (!res || !res.ok) return { ok: false, reason: res && res.reason };
          const b = res.bytes;
          const has = seq => {
            outer: for (let i = 0; i <= b.length - seq.length; i++) {
              for (let j = 0; j < seq.length; j++) if (b[i + j] !== seq[j]) continue outer;
              return true;
            }
            return false;
          };
          const ascii = s => Array.from(s).map(ch => ch.charCodeAt(0));
          const cap = window.__captured;
          return {
            ok: true, len: b.length, head: Array.from(b.slice(0, 4)),
            codec: res.codec, mime: res.mime, frames: res.frames,
            vp9: has(ascii('V_VP9')), vp8: has(ascii('V_VP8')),
            alphaAdd: has([0xEE, 0x81, 0x01]),
            name: cap && cap.n,
            blobSize: cap && cap.b ? cap.b.size : 0,
            lastLen: window.__lastAlphaWebM ? window.__lastAlphaWebM.length : 0
          };
        }""")
        webm_supported = bool(webm.get('ok'))
        if not webm_supported:
            ok("C22 alpha WebM unsupported reason is explicit", webm.get('reason') == 'unsupported', webm)
            print('SKIP: browser WebM alpha encoding unavailable (WebCodecs VP9/VP8 not supported)')
        else:
            ok('C22 alpha WebM exported bytes', webm['len'] > 200, webm['len'])
            ok('C22 alpha WebM starts with EBML header', webm['head'] == [0x1a, 0x45, 0xdf, 0xa3], webm['head'])
            ok('C22 alpha WebM carries VP9/VP8 codec id', webm['vp9'] or webm['vp8'], webm['codec'])
            ok('C22 alpha WebM carries BlockAdditional alpha block', webm['alphaAdd'])
            ok('C22 alpha WebM report/capture metadata', webm['frames'] >= 1 and webm['mime'] == 'video/webm' and str(webm['name']).endswith('.webm'), (webm['frames'], webm['mime'], webm['name']))
            ok('C22 alpha WebM captured blob matches bytes', webm['blobSize'] == webm['len'] and webm['lastLen'] == webm['len'], (webm['blobSize'], webm['lastLen'], webm['len']))

        auto_on = await page.evaluate("""async () => {
          const cb = document.getElementById('expAlphaWebm');
          const old = cb.checked;
          cb.checked = true;
          try {
            const res = await window.__exportAlphaVideoAuto();
            const cap = window.__captured;
            let zipHead = null;
            if (cap && cap.b) zipHead = Array.from(new Uint8Array(await cap.b.slice(0, 4).arrayBuffer()));
            return {
              isOk: !!(res && res.ok), reason: res && res.reason,
              bytesLen: res && res.bytes ? res.bytes.length : 0,
              count: typeof res === 'number' ? res : null,
              name: cap && cap.n, blobSize: cap && cap.b ? cap.b.size : 0, zipHead: zipHead
            };
          } finally { cb.checked = old; }
        }""")
        if webm_supported:
            ok('C22 alpha auto with WebM checkbox on uses WebM', auto_on['isOk'] and auto_on['bytesLen'] > 200 and str(auto_on['name']).endswith('.webm') and auto_on['blobSize'] == auto_on['bytesLen'], auto_on)
        else:
            ok('C22 alpha auto with WebM checkbox on falls back to ZIP', auto_on['count'] is not None and auto_on['count'] > 0 and str(auto_on['name']).endswith('.zip') and auto_on['zipHead'] == [0x50, 0x4b, 0x03, 0x04], auto_on)

        auto_off = await page.evaluate("""async () => {
          const cb = document.getElementById('expAlphaWebm');
          cb.checked = false;
          const res = await window.__exportAlphaVideoAuto();
          const cap = window.__captured;
          let zipHead = null;
          if (cap && cap.b) zipHead = Array.from(new Uint8Array(await cap.b.slice(0, 4).arrayBuffer()));
          return {
            isOk: !!(res && res.ok),
            count: typeof res === 'number' ? res : null,
            name: cap && cap.n, zipHead: zipHead
          };
        }""")
        ok('C22 alpha auto with WebM checkbox off uses ZIP path', auto_off['count'] is not None and auto_off['count'] > 0 and str(auto_off['name']).endswith('.zip') and auto_off['zipHead'] == [0x50, 0x4b, 0x03, 0x04], auto_off)

        ignore = ('favicon', 'ERR_FILE_NOT_FOUND')
        bad = [e for e in errs if not any(x in e for x in ignore)]
        ok('no page errors', len(bad) == 0)
        if bad:
            for e in bad[:8]:
                print('  ERR:', e[:400])
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
