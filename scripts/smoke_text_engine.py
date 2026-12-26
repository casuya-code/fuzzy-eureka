import os
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
FONT = r'C:\Windows\Fonts\arial.ttf'
errors = []
checks = []

def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond:
        errors.append(name + ((' :: ' + str(detail)) if detail else ''))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1400, 'height': 900})
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function("() => !!window.__flipbookBooted", timeout=15000)

    r = page.evaluate("""() => {
      const out = {};
      out.controls = ['txtIn','txtFont','txtSize','txtOutline','txtAlign','txtLH','txtOp','txtFill','txtStroke','txtDynamic','txtSpacing','txtPath','txtApply','txtGlyph','txtSvg','txtFontLoad','fontFile']
        .every(id => !!document.getElementById(id));
      if (!frames[0].txt) frames[0].txt = [];
      const base = { id:'txt_smoke_1', x:90, y:110, text:'Text Path', font:'Arial, sans-serif', size:48, color:'#16202b', stroke:'#000000', outline:false, align:'left', lineHeight:1.2, opacity:1, layer:0 };
      frames[0].txt = [JSON.parse(JSON.stringify(base))];
      window.__selTextId = base.id;
      out.resolveStatic = window.avaTextResolve({text:'F{frameNo}/{total}', dynamic:false}, 1, 1) === 'F{frameNo}/{total}';
      out.resolveDynamic = window.avaTextResolve({text:'{scene}|{frameNo}/{total}|{frame}|{fps}|{timecode}|{time}', dynamic:true}, 2, 2.5);
      out.spacingValue = window.avaTextSpacing({size:48, spacing:12});
      const drawHash = (t) => {
        const c = document.createElement('canvas'); c.width = 640; c.height = 340;
        const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
        window.avaDrawTextObject(x, t, {fi:0, tf:0, baseAlpha:1});
        return c.toDataURL();
      };
      const hBase = drawHash(Object.assign({}, base));
      const hSpaced = drawHash(Object.assign({}, base, {spacing:10}));
      const hArc = drawHash(Object.assign({}, base, {textPath:'arcUp'}));
      const hWave = drawHash(Object.assign({}, base, {textPath:'wave'}));
      out.spacingDiff = hBase !== hSpaced;
      out.arcDiff = hBase !== hArc;
      out.waveDiff = hBase !== hWave;
      const layArc = window.avaTextCharLayout(Object.assign({}, base, {textPath:'arcUp'}), 'Text Path', 0);
      const layWave = window.avaTextCharLayout(Object.assign({}, base, {textPath:'wave'}), 'Text Path', 0);
      const ySpan = (lay) => Math.max.apply(null, lay.chars.map(c => c.y)) - Math.min.apply(null, lay.chars.map(c => c.y));
      out.arcSpan = ySpan(layArc);
      out.waveSpan = ySpan(layWave);
      out.arcRotated = Math.abs(layArc.chars[0].rot) > 0.05 && Math.abs(layArc.chars[0].rot - layArc.chars[layArc.chars.length-1].rot) > 0.1;
      out.spacedLayout = layArc.chars.length === 'Text Path'.length && Math.abs(window.avaTextSpacing({size:48, spacing:400}) - 96) < 0.01;
      // UI apply path (dynamic + spacing + textPath)
      document.getElementById('txtIn').value = 'Dyn {frameNo}';
      document.getElementById('txtDynamic').checked = true;
      document.getElementById('txtSpacing').value = '4';
      document.getElementById('txtPath').value = 'wave';
      document.getElementById('txtApply').click();
      const applied = frames[0].txt[0];
      out.applyFields = applied && applied.text === 'Dyn {frameNo}' && applied.dynamic === true && applied.spacing === 4 && applied.textPath === 'wave';
      out.applyResolved = window.avaTextResolve(applied, 4, 4) === 'Dyn 5';
      // SVG text snippets
      const tPath = Object.assign({}, base, {text:'AB{frameNo}', dynamic:true, spacing:6, textPath:'arcUp'});
      const svgPath = window.__textObjectToSVG(tPath, {fi:4, tf:4});
      out.svgPath = svgPath;
      const svgLine = window.__textObjectToSVG(Object.assign({}, base, {text:'Line1\\nLine2', spacing:3}), {fi:0, tf:0});
      out.svgLine = svgLine;
      // Frame SVG export uses dynamic/path text and frame token
      frames[0].txt = [JSON.parse(JSON.stringify(tPath))];
      window.__selTextId = tPath.id;
      const frameSvg = window.__exportFrameSVG(0);
      out.frameSvgText = frameSvg.indexOf('data-text-path="arcUp"') >= 0 && frameSvg.indexOf('data-text-dynamic="1"') >= 0 && frameSvg.indexOf('>1</text>') >= 0;
      return out;
    }""")

    ok('text controls present in UI', r.get('controls'), r)
    ok('static text leaves tokens untouched', r.get('resolveStatic'), r)
    dyn = r.get('resolveDynamic', '')
    ok('dynamic tokens resolve (frame/total/fps/timecode)', ('|3/' in dyn) and ('|2|' in dyn) and ('00:00.21' in dyn) and ('{scene}' not in dyn), dyn)
    ok('spacing clamp/helper works', r.get('spacingValue') == 12 and r.get('spacedLayout'), r)
    ok('letter spacing changes canvas rendering', r.get('spacingDiff'), r)
    ok('arc/wave text-on-path changes canvas rendering', r.get('arcDiff') and r.get('waveDiff'), r)
    ok('path layout bends glyph centers and rotates arc text', r.get('arcSpan', 0) > 3 and r.get('waveSpan', 0) > 3 and r.get('arcRotated'), {'arcSpan': r.get('arcSpan'), 'waveSpan': r.get('waveSpan'), 'rot': r.get('arcRotated')})
    ok('Apply text stores dynamic/spacing/path fields', r.get('applyFields') and r.get('applyResolved'), r)
    svg_path = r.get('svgPath', '')
    svg_line = r.get('svgLine', '')
    ok('Text SVG path output has per-char transforms + resolved dynamic token', ('data-text-path="arcUp"' in svg_path) and ('data-text-dynamic="1"' in svg_path) and ('>A</text>' in svg_path) and ('>B</text>' in svg_path) and ('>5</text>' in svg_path) and ('rotate(' in svg_path), svg_path[:500])
    ok('Text SVG line output has tspan lines and letter-spacing', ('letter-spacing="3"' in svg_line) and (svg_line.count('<tspan') == 2) and ('Line1' in svg_line) and ('Line2' in svg_line), svg_line[:500])
    ok('Frame SVG export emits dynamic/path text', r.get('frameSvgText'), r)

    # Load a real font through the hidden file input -> font embedding + dropdown + selected text update
    page.evaluate("""() => {
      if (!frames[0].txt) frames[0].txt = [];
      frames[0].txt = [{ id:'txt_smoke_font', x:80, y:100, text:'OB', font:'Arial, sans-serif', size:72, color:'#16202b', stroke:'#000000', outline:false, align:'left', lineHeight:1.2, opacity:1, layer:0 }];
      if (frames[0].v) delete frames[0].v[0];
      window.__selTextId = 'txt_smoke_font';
    }""")
    page.set_input_files('#fontFile', FONT)
    page.wait_for_function("() => (window.__embeddedFontList && window.__embeddedFontList().length > 0) && window.__glyphFontFamily && !!window.__glyphFontFamily()", timeout=15000)

    r2 = page.evaluate("""() => {
      const out = {};
      const fam = window.__glyphFontFamily();
      out.fam = fam;
      const css = window.__embeddedFontCss(fam);
      out.cssOk = css.indexOf('@font-face') >= 0 && css.indexOf('data:font/ttf;base64,') >= 0;
      const sel = document.getElementById('txtFont');
      out.optionOk = !!sel && Array.from(sel.options).some(o => o.value === fam) && sel.value === fam;
      const t = frames[0].txt[0];
      out.selectedFontUpdated = !!t && t.font === fam;
      const snip = window.__textObjectToSVG(t, {fi:0, tf:0});
      out.snipFont = snip.indexOf(fam) >= 0;
      const full = window.__exportFrameSVG(0);
      out.frameEmbedded = full.indexOf('@font-face') >= 0 && full.indexOf('data:font/ttf;base64,') >= 0;
      document.getElementById('txtSvg').click();
      const single = window.__lastTextSvg || '';
      out.singleEmbedded = single.indexOf('@font-face') >= 0 && single.indexOf('data:font/ttf;base64,') >= 0 && single.indexOf('data-text-object="1"') >= 0;
      return out;
    }""")
    ok('loaded font is embedded as data URL CSS', r2.get('cssOk'), r2)
    ok('font dropdown gets embedded option + selected text font updates', r2.get('optionOk') and r2.get('selectedFontUpdated') and r2.get('snipFont'), r2)
    ok('frame SVG includes embedded @font-face CSS', r2.get('frameEmbedded'), r2)
    ok('single Text SVG download includes embedded font CSS', r2.get('singleEmbedded'), r2)

    # Glyph outlines: real hole rings attached to outer shapes (not background-colored fake shapes), with spacing/path support
    r3 = page.evaluate("""async () => {
      const out = {};
      frames[0].txt = [{ id:'txt_smoke_glyph', x:80, y:100, text:'OB', font:window.__glyphFontFamily(), size:72, color:'#16202b', stroke:'#000000', outline:false, align:'left', lineHeight:1.2, opacity:1, layer:0 }];
      frames[0].v = {};
      window.__selTextId = 'txt_smoke_glyph';
      out.gridBefore = !!window.avaTextCharLayout;
      const ok1 = await window.__textToGlyphOutlines();
      out.ok1 = ok1;
      const shapes = Object.values(frames[0].v || {}).flat();
      const holes = shapes.reduce((n,s) => n + ((s.holes && s.holes.length) || 0), 0);
      out.plainShapes = shapes.length;
      out.plainHoles = holes;
      out.noFakeHoleShapes = shapes.every(s => s._hole !== true && s.fill !== '#ffffff');
      out.outerHasHoles = shapes.some(s => Array.isArray(s.holes) && s.holes.length > 0 && s.holes[0].length > 8);
      // Now convert a spaced arc-path version; shapes should be transformed glyphs with spread positions
      frames[0].txt = [{ id:'txt_smoke_glyph2', x:320, y:180, text:'OB', font:window.__glyphFontFamily(), size:72, color:'#16202b', stroke:'#000000', outline:false, align:'center', lineHeight:1.2, opacity:1, spacing:5, textPath:'arcUp', layer:0 }];
      frames[0].v = {};
      window.__selTextId = 'txt_smoke_glyph2';
      const ok2 = await window.__textToGlyphOutlines();
      out.ok2 = ok2;
      const shapes2 = Object.values(frames[0].v || {}).flat();
      out.pathShapes = shapes2.length;
      out.pathMarked = shapes2.length > 0 && shapes2.every(s => s._glyph === 'arcUp');
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (const s of shapes2) for (const p of (s.p || [])) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
      out.pathSpreadX = maxX - minX; out.pathSpreadY = maxY - minY;
      out.pathHoles = shapes2.reduce((n,s) => n + ((s.holes && s.holes.length) || 0), 0);
      return out;
    }""")
    ok('glyph outline conversion runs on loaded font', r3.get('ok1') and r3.get('ok2'), r3)
    ok('glyph counters become true hole rings on outer shapes (transparent, not fake bg shapes)', r3.get('plainShapes', 0) >= 2 and r3.get('plainHoles', 0) >= 2 and r3.get('noFakeHoleShapes') and r3.get('outerHasHoles'), r3)
    ok('glyph outlines honor spacing + text-on-path geometry', r3.get('pathShapes', 0) >= 2 and r3.get('pathMarked') and r3.get('pathSpreadX', 0) > 30 and r3.get('pathSpreadY', 0) > 1 and r3.get('pathHoles', 0) >= 2, r3)

    context.close(); browser.close()

bad = [c for c in checks if not c[1]]
print(f'TEXT ENGINE SMOKE: {len(checks)-len(bad)}/{len(checks)} passed')
if errors:
    for e in errors: print(' - ' + e)
raise SystemExit(1 if bad or errors else 0)
