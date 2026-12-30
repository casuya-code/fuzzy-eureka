"""Playwright smoke: SVG fidelity pass 2 + optimizer + animated SVG tweens (post-57 C10 / queue 19).

Covers:
- Editable SVG <text>/<tspan> import (multi-line, anchor, inherited style, viewBox scale).
- SVG <pattern> tiling approximation, clipPath + mask geometric clipping, <use> own-transform fix,
  nested <svg> viewBox mapping and transform edge cases.
- Filter primitives (feGaussianBlur/feDropShadow/feFlood+feOffset/feMerge) mapped to layer FX,
  unsupported primitives reported.
- Import dialog integration: shapes + text objects + layer filter values saved onto current layer.
- Optional SVG optimizer (rounding, metadata/comment strip, empty group removal, defs dedupe)
  for frame and animated exports, default off.
- Animated SVG: frame-flip fallback when no keyed vector layers; hybrid SMIL transform/opacity
  tweens for keyed static-geometry vector layers with per-layer flipbook fallback for other content.
"""
import json
import os
import tempfile
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
checks = []


def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond:
        errors.append(name + ((' :: ' + str(detail)) if detail else ''))


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
        ctx = browser.new_context(viewport={'width': 1400, 'height': 900})
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.goto(HTML, wait_until='load')
        page.wait_for_function("() => !!window.__flipbookBooted && !!window.AvaShapes && !!window.__importSVGText", timeout=15000)

        # ---------- SVG import: patterns / clip / mask / use / nested svg ----------
        imp = page.evaluate("""() => {
          const A = window.AvaShapes;
          const b = (s) => A.shapeBounds(s);
          const out = {};
          // pattern tiling on 20x20 rect with 10x10 tile, 5x5 red square
          const patSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
            <defs><pattern id="pat" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#ff0000"/></pattern></defs>
            <rect x="0" y="0" width="20" height="20" fill="url(#pat)"/></svg>`;
          const pat = window.__importSVGText(patSvg);
          out.pattern = {
            count: pat.length,
            fills: Array.from(new Set(pat.map(s => s.fill && s.fill.color))),
            bounds: pat.map(s => { const q = b(s); return [q.x, q.y, q.w, q.h]; }),
            warnings: pat.__warnings || []
          };
          // clipPath circle intersecting a 100x100 rect
          const clipSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
            <defs><clipPath id="cp"><circle cx="50" cy="50" r="20"/></clipPath></defs>
            <rect x="0" y="0" width="100" height="100" fill="#0000ff" clip-path="url(#cp)"/></svg>`;
          const clip = window.__importSVGText(clipSvg);
          out.clip = { count: clip.length, bounds: clip.map(s => b(s)), fill: clip[0] && clip[0].fill, warnings: clip.__warnings || [] };
          // mask white rect
          const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
            <defs><mask id="mk"><rect x="0" y="0" width="24" height="18" fill="white"/></mask></defs>
            <rect x="0" y="0" width="100" height="100" fill="#00aa00" mask="url(#mk)"/></svg>`;
          const mask = window.__importSVGText(maskSvg);
          out.mask = { count: mask.length, bounds: mask.map(s => b(s)), warnings: mask.__warnings || [] };
          // <use> of transformed direct shape and transformed group
          const useSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">
            <defs>
              <rect id="r" x="0" y="0" width="10" height="10" fill="#123456" transform="translate(5 7)"/>
              <g id="grp" transform="translate(2 3)"><rect x="0" y="0" width="10" height="10" fill="#654321"/></g>
            </defs>
            <use href="#r" x="100" y="50"/>
            <use href="#grp" x="10" y="20"/></svg>`;
          const use = window.__importSVGText(useSvg);
          out.use = use.map(s => { const q = b(s); return { x: q.x, y: q.y, w: q.w, h: q.h, color: s.fill && s.fill.color }; });
          // nested svg viewBox mapping
          const nestSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
            <svg x="100" y="80" width="80" height="40" viewBox="0 0 40 20"><rect x="0" y="0" width="40" height="20" fill="#abcdef"/></svg></svg>`;
          const nest = window.__importSVGText(nestSvg);
          out.nested = nest.map(s => { const q = b(s); return { x: q.x, y: q.y, w: q.w, h: q.h }; });
          // transform edge case: rotate about a point
          const rotSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
            <rect x="40" y="50" width="20" height="10" fill="#222" transform="rotate(90 50 50)"/></svg>`;
          const rot = window.__importSVGText(rotSvg);
          out.rotate = rot.map(s => { const q = b(s); return { x: q.x, y: q.y, w: q.w, h: q.h }; });
          return out;
        }""")
        pat = imp['pattern']
        ok('SVG pattern tiles tile shapes clipped to target bounds',
           pat['count'] == 4 and pat['fills'] == ['#ff0000']
           and all(0 <= q[0] <= 15 and 0 <= q[1] <= 15 and abs(q[2] - 5) < 0.05 and abs(q[3] - 5) < 0.05 for q in pat['bounds']),
           pat)
        cl = imp['clip']
        ok('SVG clipPath circle clips rect to circle bounds',
           cl['count'] >= 1 and all(30 <= q['x'] and q['x'] + q['w'] <= 70.05 and 30 <= q['y'] and q['y'] + q['h'] <= 70.05 and q['w'] > 20 and q['h'] > 20 for q in cl['bounds']),
           cl)
        mk = imp['mask']
        ok('SVG mask white rect clips rect to mask bounds',
           mk['count'] >= 1 and all(abs(q['x']) < 0.05 and abs(q['y']) < 0.05 and abs(q['w'] - 24) < 0.1 and abs(q['h'] - 18) < 0.1 for q in mk['bounds']),
           mk)
        use = imp['use']
        ok('SVG <use> applies referenced element own transform',
           len(use) == 2
           and abs(use[0]['x'] - 105) < 0.05 and abs(use[0]['y'] - 57) < 0.05 and abs(use[0]['w'] - 10) < 0.05
           and abs(use[1]['x'] - 12) < 0.05 and abs(use[1]['y'] - 23) < 0.05 and abs(use[1]['w'] - 10) < 0.05,
           use)
        nest = imp['nested']
        ok('SVG nested <svg> viewBox maps into parent coordinates',
           len(nest) == 1 and abs(nest[0]['x'] - 100) < 0.05 and abs(nest[0]['y'] - 80) < 0.05
           and abs(nest[0]['w'] - 80) < 0.1 and abs(nest[0]['h'] - 40) < 0.1, nest)
        rot = imp['rotate']
        ok('SVG transform rotate about point maps geometry',
           len(rot) == 1 and abs(rot[0]['x'] - 40) < 0.1 and abs(rot[0]['y'] - 40) < 0.1
           and abs(rot[0]['w'] - 10) < 0.1 and abs(rot[0]['h'] - 20) < 0.1, rot)

        # ---------- SVG text/tspan import + outline mode + filters + warnings ----------
        textres = page.evaluate("""() => {
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 200 150">
            <defs>
              <filter id="f1"><feGaussianBlur stdDeviation="3"/><feDropShadow dx="4" dy="5" stdDeviation="2" flood-color="#112233" flood-opacity="0.5"/></filter>
              <filter id="f2"><feTurbulence baseFrequency="0.1"/><feGaussianBlur stdDeviation="1.5"/></filter>
              <clipPath id="cp"><rect x="0" y="0" width="10" height="10"/></clipPath>
              <mask id="mk"><rect x="0" y="0" width="10" height="10" fill="white"/></mask>
            </defs>
            <rect x="0" y="0" width="40" height="40" fill="#ff8800" filter="url(#f1)" clip-path="url(#cp)"/>
            <rect x="50" y="0" width="40" height="40" fill="#0088ff" filter="url(#f2)"/>
            <rect x="0" y="60" width="20" height="20" fill="#00ff00" mask="url(#mk)"/>
            <text x="10" y="20" font-family="Arial" font-size="16" fill="#123456" text-anchor="middle">Hello <tspan x="10" dy="18" fill="#ff0000">World</tspan></text>
          </svg>`;
          const out = window.__importSVGText(svg);
          const outline = window.__importSVGText(svg, { outlineText: true });
          return {
            count: out.length,
            text: out.__textObjects || null,
            filters: out.__layerFilters || null,
            warnings: out.__warnings || [],
            outlineText: outline.__textObjects || null,
            outlineWarnings: outline.__warnings || [],
            outlineCount: outline.length
          };
        }""")
        to = textres['text']
        ok('SVG <text>/<tspan> imports as editable text object with multi-line, anchor, color and viewBox scale',
           isinstance(to, list) and len(to) == 1
           and to[0]['text'] == 'Hello\nWorld'
           and abs(to[0]['x'] - 20) < 0.01 and abs(to[0]['y'] - 14.4) < 0.1
           and abs(to[0]['size'] - 32) < 0.01 and to[0]['align'] == 'center'
           and to[0]['color'] == '#123456' and to[0]['font'] == 'Arial'
           and abs(to[0]['lineHeight'] - 1.125) < 0.01, to)
        flt = textres['filters']
        ok('SVG filters map blur + drop shadow and flag unsupported primitives',
           flt and flt['blur'] == 3 and flt['shadow']
           and flt['shadow']['dx'] == 4 and flt['shadow']['dy'] == 5
           and flt['shadow']['color'] == '#112233' and abs(flt['shadow']['alpha'] - 0.5) < 0.001
           and 'feturbulence' in flt['unsupported'], flt)
        warnings = ' | '.join(textres['warnings'])
        ok('SVG import warnings describe clip/mask/filter/text handling (not ignored)',
           'clipPath' in warnings and 'mask' in warnings and 'filter' in warnings and 'editable text' in warnings
           and 'ignored clip/mask/pattern/filter' not in warnings, textres['warnings'])
        ok('SVG text outline mode does not emit editable text objects',
           not textres['outlineText'] and isinstance(textres['outlineWarnings'], list), textres)

        # ---------- setup vector project for dialog + exports ----------
        setup = page.evaluate("""() => {
          document.getElementById('vsSvgOpt').checked = false;
          LM.length = 0;
          LM.push({n:'Vector', v:true, o:1, type:'vector', blend:'source-over', blur:0, shadow:0});
          frames.length = 0;
          frames.push({h:1, c:[mk()], rig:{}, v:{}, txt:[]});
          SC[si].LM = LM; SC[si].frames = frames; SC[si].fps = 12; SC[si].bg = '#ffffff';
          SC[si].layerTimeline = {};
          cur.f = 0; cur.l = 0;
          hist.length = 0; redo.length = 0;
          if (typeof sync === 'function') sync();
          if (typeof render === 'function') render();
          return {
            hasOpt: !!document.getElementById('vsSvgOpt'),
            hasPrec: !!document.getElementById('vsSvgPrec'),
            hasImportBtn: !!document.getElementById('vsSvgImport'),
            optDefault: document.getElementById('vsSvgOpt').checked
          };
        }""")
        ok('SVG optimizer controls exist and default off',
           setup['hasOpt'] and setup['hasPrec'] and setup['hasImportBtn'] and not setup['optDefault'], setup)

        svg_file = os.path.join(tempfile.gettempdir(), 'fb_svg_import_c10.svg')
        with open(svg_file, 'w', encoding='utf-8') as fh:
            fh.write('''<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
              <defs><filter id="f1"><feGaussianBlur stdDeviation="4"/><feDropShadow dx="2" dy="3" stdDeviation="1.5" flood-color="#000000" flood-opacity="0.4"/></filter></defs>
              <rect x="1.23456" y="2.34567" width="10.5" height="8.25" fill="#ff00aa" filter="url(#f1)"/>
              <text x="30" y="40" font-family="Georgia" font-size="14" fill="#224466">Dialog Text</text>
            </svg>''')
        try:
            with page.expect_file_chooser() as fc_info:
                page.evaluate("() => window.__importSVGDialog()")
            fc_info.value.set_files(svg_file)
            page.wait_for_function("() => (frames[cur.f].txt || []).length === 1 && ((frames[cur.f].v && frames[cur.f].v[cur.l]) || []).length >= 1", timeout=8000)
        except Exception as e:
            errors.append('import dialog: ' + str(e))
        dlg = page.evaluate("""() => {
          const lm = LM[cur.l];
          return {
            shapes: ((frames[cur.f].v && frames[cur.f].v[cur.l]) || []).map(s => ({ fill: s.fill && s.fill.color, w: s.w })),
            text: (frames[cur.f].txt || []).map(t => ({ text: t.text, color: t.color, font: t.font, layer: t.layer })),
            blur: lm.blur, shadow: lm.shadow, sx: lm.sx, sy: lm.sy, shadowColor: lm.shadowColor
          };
        }""")
        ok('SVG import dialog adds shapes + editable text objects + layer filter FX',
           len(dlg['shapes']) >= 1 and any(s['fill'] == '#ff00aa' for s in dlg['shapes'])
           and len(dlg['text']) == 1 and dlg['text'][0]['text'] == 'Dialog Text' and dlg['text'][0]['layer'] == 0
           and dlg['blur'] == 4 and abs(dlg['shadow'] - 0.4) < 0.001 and dlg['sx'] == 2 and dlg['sy'] == 3
           and dlg['shadowColor'] == '#000000', dlg)

        # ---------- frame export optimizer (default off vs enabled) ----------
        optres = page.evaluate("""() => {
          const A = window.AvaShapes;
          frames.length = 0;
          const shape = { p: [[100.4, 120.6, 0.6, 0, 0, 0, 0, 'smooth'], [140.8, 120.6, 0.6, 0, 0, 0, 0, 'smooth'], [140.8, 160.2, 0.6, 0, 0, 0, 0, 'smooth']], c:'#112233', w:3, closed:true, fill:{type:'solid', color:'#22aa44'} };
          frames.push({h:1, c:[mk()], rig:{}, v:{0:[shape]}, txt:[]});
          SC[si].LM = LM; SC[si].frames = frames; LM.length = 0; LM.push({n:'Vector', v:true, o:1, type:'vector', blend:'source-over'});
          cur.f = 0; cur.l = 0;
          const def = window.__exportFrameSVG(0);
          const opt = window.__exportFrameSVG(0, { optimize: true, optimizePrecision: 0 });
          document.getElementById('vsSvgOpt').checked = true;
          document.getElementById('vsSvgPrec').value = '0';
          const optUi = window.__exportFrameSVG(0);
          document.getElementById('vsSvgOpt').checked = false;
          return {
            defHasFrac: def.includes('100.4') || def.includes('120.6'),
            optNoFrac: !opt.includes('100.4') && !opt.includes('120.6') && !opt.includes('140.8'),
            optHasRounded: opt.includes('100') && opt.includes('121'),
            optShorter: opt.length < def.length,
            uiApplied: optUi === opt || (optUi.length <= opt.length + 4 && !optUi.includes('100.4')),
            optKeepsContract: opt.includes('data-render-contract=') && opt.includes('viewBox="0 0 960 540"'),
            dedupe: A.optimizeSVG('<svg><defs><linearGradient id="a"><stop offset="0"/></linearGradient><linearGradient id="b"><stop offset="0"/></linearGradient></defs><rect fill="url(#b)"/></svg>', { precision: 2 })
          };
        }""")
        ok('SVG frame export optimizer is opt-in, rounds coordinates and keeps contract attrs',
           optres['defHasFrac'] and optres['optNoFrac'] and optres['optHasRounded'] and optres['optShorter']
           and optres['uiApplied'] and optres['optKeepsContract']
           and optres['dedupe'].count('linearGradient id=') == 1 and 'url(#a)' in optres['dedupe'], optres)

        # ---------- animated SVG: fallback frame flip when no keyed vector layers ----------
        animfb = page.evaluate("""() => {
          document.getElementById('vsSvgOpt').checked = false;
          document.getElementById('rf').value = 1;
          document.getElementById('rt').value = 2;
          LM.length = 0;
          LM.push({n:'Vector', v:true, o:1, type:'vector', blend:'source-over'});
          frames.length = 0;
          const shape = { p: [[10, 10, 0.6, 0, 0, 0, 0, 'smooth'], [30, 10, 0.6, 0, 0, 0, 0, 'smooth'], [30, 30, 0.6, 0, 0, 0, 0, 'smooth']], c:'#112233', w:3, closed:true };
          frames.push({h:1, c:[mk()], rig:{}, v:{0:[JSON.parse(JSON.stringify(shape))]}, txt:[]});
          frames.push({h:1, c:[mk()], rig:{}, v:{0:[JSON.parse(JSON.stringify(shape))]}, txt:[]});
          SC[si].LM = LM; SC[si].frames = frames; SC[si].fps = 12; SC[si].layerTimeline = {};
          cur.f = 0; cur.l = 0;
          const svg = window.__exportAnimatedSVG();
          return { svg, meta: window.__lastAnimatedSVGFrames || null };
        }""")
        ok('animated SVG falls back to SMIL frame flipbook without keyed vector layers',
           'data-animated-svg="smil-flipbook"' in animfb['svg']
           and '<set attributeName="opacity"' in animfb['svg']
           and 'animateTransform' not in animfb['svg']
           and 'data-frame="1"' in animfb['svg'] and 'data-frame="2"' in animfb['svg']
           and animfb['meta'] and animfb['meta']['tweenLayers'] == 0, animfb['meta'])

        # ---------- animated SVG: hybrid tweens for keyed vector layer + per-layer flipbook fallback ----------
        anim = page.evaluate("""() => {
          document.getElementById('vsSvgOpt').checked = false;
          document.getElementById('rf').value = 1;
          document.getElementById('rt').value = 3;
          LM.length = 0;
          LM.push({n:'VecKeyed', v:true, o:1, type:'vector', blend:'source-over'}, {n:'Static', v:true, o:1, type:'vector', blend:'source-over'});
          frames.length = 0;
          const shape = { p: [[100,100,0.6,0,0,0,0,'smooth'],[200,100,0.6,0,0,0,0,'smooth'],[200,180,0.6,0,0,0,0,'smooth'],[100,180,0.6,0,0,0,0,'smooth']], c:'#16202b', w:6, closed:true, fill:{type:'solid',color:'#3e9fe8'} };
          const staticShape = { p: [[400,200,0.6,0,0,0,0,'smooth'],[450,200,0.6,0,0,0,0,'smooth'],[450,250,0.6,0,0,0,0,'smooth'],[400,250,0.6,0,0,0,0,'smooth']], c:'#ff0000', w:4, closed:true };
          for (let f=0; f<3; f++) frames.push({h:1, c:[mk(), mk()], rig:{}, v:{0:[JSON.parse(JSON.stringify(shape))], 1:[JSON.parse(JSON.stringify(staticShape))]}, txt:[]});
          SC[si].LM = LM; SC[si].frames = frames; SC[si].fps = 12; SC[si].bg = '#ffffff';
          SC[si].layerTimeline = {0:{keyframes:[
            {f:0, props:{x:0,y:0,rot:0,scaleX:1,scaleY:1,opacity:1}},
            {f:2, props:{x:200,y:50,rot:0.5,scaleX:1.2,scaleY:1.2,opacity:0.5}}
          ]}};
          cur.f = 0; cur.l = 0;
          const svg = window.__exportAnimatedSVG();
          document.getElementById('vsSvgOpt').checked = true;
          document.getElementById('vsSvgPrec').value = '0';
          const optSvg = window.__exportAnimatedSVG();
          document.getElementById('vsSvgOpt').checked = false;
          return { svg, optSvg, meta: window.__lastAnimatedSVGFrames || null };
        }""")
        svg = anim['svg']
        ok('animated SVG hybrid emits SMIL tween transforms + opacity for keyed vector layer',
           'data-animated-svg="smil-tween"' in svg and 'data-tween-layers="1"' in svg
           and 'data-layer="VecKeyed" data-tween="vector"' in svg
           and '<animateTransform attributeName="transform" type="translate"' in svg
           and 'values="0 0;200 50;200 50"' in svg
           and 'type="rotate"' in svg and 'values="0;28.648;28.648"' in svg
           and 'type="scale"' in svg and 'values="1 1;1.2 1.2;1.2 1.2"' in svg
           and 'type="skewX"' not in svg.split('data-tween="vector"')[1].split('data-anim="flipbook"')[0]
           and '<animate attributeName="opacity"' in svg
           and 'keyTimes="0;0.6667;1"' in svg
           and anim['meta'] and anim['meta']['tweenLayers'] == 1 and anim['meta']['frames'] == 3, anim['meta'])
        ok('animated SVG hybrid keeps flipbook fallback for static layer at its z-order position',
           'data-layer="Static" data-anim="flipbook"' in svg
           and svg.index('data-layer="VecKeyed"') < svg.index('data-layer="Static"')
           and svg.count('<g opacity="0" data-frame=') >= 3
           and svg.index('data-layer="Static"') > svg.index('data-tween="vector"'))
        ok('animated SVG optimizer applies when enabled and preserves tween tags',
           len(anim['optSvg']) <= len(svg)
           and 'data-animated-svg="smil-tween"' in anim['optSvg']
           and '<animateTransform' in anim['optSvg'] and '<animate attributeName="opacity"' in anim['optSvg']
           and 'data-layer="Static" data-anim="flipbook"' in anim['optSvg'],
           {'plain': len(svg), 'opt': len(anim['optSvg'])})

        ctx.close()
        browser.close()

    bad = [c for c in checks if not c[1]]
    print(f'SVG FIDELITY PASS2: {len(checks)-len(bad)}/{len(checks)} passed')
    if errors:
        print('ERRORS:')
        for e in errors:
            print(' - ' + str(e))
    return 1 if bad or errors else 0


if __name__ == '__main__':
    raise SystemExit(main())
