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
      out.api = !!(window.AvaTextAnim && window.AvaTextAnim.charState && window.AvaTextAnim.attachPathFromShape && window.AvaTextAnim.sanitizeFonts);
      out.controls = ['txtCharAnim','txtCharStagger','txtCharDur','txtCharAmp','txtPathAttach'].every(id => !!document.getElementById(id))
        && Array.from(document.getElementById('txtPath').options).some(o => o.value === 'custom');
      if (!frames[0].txt) frames[0].txt = [];
      const base = { id:'txt_anim_1', x:90, y:120, text:'ABCD', font:'Arial, sans-serif', size:48, color:'#16202b', stroke:'#000000', outline:false, align:'left', lineHeight:1.2, opacity:1, layer:0 };
      frames[0].txt = [JSON.parse(JSON.stringify(base))];
      window.__selTextId = base.id;
      const hashAt = (t, tf) => {
        const c = document.createElement('canvas'); c.width = 640; c.height = 340;
        const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
        window.avaDrawTextObject(x, t, {fi:0, tf:tf, baseAlpha:1});
        return c.toDataURL();
      };
      const h0 = hashAt(base, 0);
      const tw = Object.assign({}, base, {charAnim:'typewriter', charStagger:4, charDuration:8, charAmp:12});
      out.twEarly = hashAt(tw, 0) !== h0;
      out.twLate = hashAt(tw, 100) !== hashAt(tw, 0);
      out.twDiff = hashAt(tw, 0) !== hashAt(tw, 100);
      const fade = Object.assign({}, base, {charAnim:'fade', charStagger:2, charDuration:8, charAmp:12});
      out.fadeDiff = hashAt(fade, 0) !== hashAt(fade, 8) && hashAt(fade, 0) !== hashAt(fade, 100);
      const pop = Object.assign({}, base, {charAnim:'pop', charStagger:2, charDuration:8, charAmp:16});
      out.popDiff = hashAt(pop, 0) !== hashAt(pop, 4) && hashAt(pop, 4) !== hashAt(pop, 100);
      const wave = Object.assign({}, base, {charAnim:'wave', charStagger:2, charDuration:8, charAmp:14});
      out.waveDiff = hashAt(wave, 0) !== hashAt(wave, 2);

      // Panel apply stores per-character animation settings and can clear them again.
      document.getElementById('txtIn').value = 'ABCD';
      document.getElementById('txtCharAnim').value = 'pop';
      document.getElementById('txtCharStagger').value = '3';
      document.getElementById('txtCharDur').value = '10';
      document.getElementById('txtCharAmp').value = '20';
      document.getElementById('txtApply').click();
      const t = frames[0].txt[0];
      out.applyAnim = t.charAnim === 'pop' && t.charStagger === 3 && t.charDuration === 10 && t.charAmp === 20;
      document.getElementById('txtCharAnim').value = '';
      document.getElementById('txtApply').click();
      out.clearAnim = !('charAnim' in frames[0].txt[0]) && !('charStagger' in frames[0].txt[0]);

      // Attach a custom vector-stroke path to the selected text object.
      const li = cur.l;
      frames[0].v = frames[0].v || {};
      frames[0].v[li] = [{ p: [[100,100],[180,100],[260,180]], c:'#16202b', w:4, closed:false }];
      window.__PATH = window.__PATH || {};
      window.__PATH.sel = 0; window.__PATH.sels = [];
      frames[0].txt[0].charAnim = 'wave'; frames[0].txt[0].charStagger = 2; frames[0].txt[0].charDuration = 8; frames[0].txt[0].charAmp = 12;
      document.getElementById('txtPathAttach').click();
      const pat = frames[0].txt[0];
      out.attached = pat.textPath === 'custom' && Array.isArray(pat.textPathPoints) && pat.textPathPoints.length >= 2 && document.getElementById('txtPath').value === 'custom';
      out.attachCentered = pat.x >= 100 && pat.x <= 260 && pat.y >= 100 && pat.y <= 180;
      out.kindCustom = window.avaTextPathKind(pat) === 'custom';
      const lay = window.avaTextCharLayout(pat, 'ABCD', 0);
      const ys = lay.chars.map(c => c.y), rots = lay.chars.map(c => c.rot);
      out.customBend = (Math.max.apply(null, ys) - Math.min.apply(null, ys)) > 1;
      out.customRot = Math.max.apply(null, rots.map(Math.abs)) > 0.05;
      out.customDrawDiff = hashAt(pat, 0) !== hashAt(Object.assign({}, pat, {textPath:'', textPathPoints:[]}), 0);

      // SVG export: per-character animation + custom path emitted.
      const svgCustom = window.__textObjectToSVG(pat, {fi:0, tf:2});
      out.svgCustom = svgCustom.indexOf('data-text-path="custom"') >= 0 && svgCustom.indexOf('data-text-char-mode="wave"') >= 0 && (svgCustom.match(/<text /g) || []).length >= 2 && svgCustom.indexOf('rotate(') >= 0;
      const twSvgEarly = window.__textObjectToSVG(Object.assign({}, base, {charAnim:'typewriter', charStagger:8, charDuration:8}), {fi:0, tf:0});
      const twSvgLate = window.__textObjectToSVG(Object.assign({}, base, {charAnim:'typewriter', charStagger:8, charDuration:8}), {fi:0, tf:100});
      out.svgTypewriterEarly = twSvgEarly.indexOf('data-text-char-mode="typewriter"') >= 0 && (twSvgEarly.match(/<text /g) || []).length === 1 && twSvgLate.indexOf('>D</text>') >= 0;
      const fadeSvg = window.__textObjectToSVG(Object.assign({}, base, {charAnim:'fade', charStagger:2, charDuration:8}), {fi:0, tf:4});
      out.svgFadeHasOpacity = fadeSvg.indexOf('opacity="') >= 0 && fadeSvg.indexOf('data-text-char-mode="fade"') >= 0;
      const popSvg = window.__textObjectToSVG(Object.assign({}, base, {charAnim:'pop', charStagger:2, charDuration:8, charAmp:16}), {fi:0, tf:4});
      out.svgPopHasScale = popSvg.indexOf('scale(') >= 0 && popSvg.indexOf('translate(') >= 0;
      const fullSvg = window.__exportFrameSVG(0);
      out.frameSvgCustom = fullSvg.indexOf('data-text-path="custom"') >= 0 && fullSvg.indexOf('data-text-char-mode="wave"') >= 0;

      // Selecting the text through the canvas populates the new animation controls.
      window.__selTextId = null;
      const ev = new MouseEvent('pointerdown', {clientX: 200, clientY: 140, bubbles: true});
      try { const cv = document.getElementById('c'); if (cv) cv.dispatchEvent(ev); } catch (_) {}
      return out;
    }""")

    ok('AvaTextAnim API and new text controls loaded', r.get('api') and r.get('controls'), r)
    ok('per-character canvas animation changes rendered output over time', r.get('twEarly') and r.get('twLate') and r.get('twDiff') and r.get('fadeDiff') and r.get('popDiff') and r.get('waveDiff'), r)
    ok('panel Apply stores and clears per-character animation fields', r.get('applyAnim') and r.get('clearAnim'), r)
    ok('Path from stroke attaches centered custom vector path', r.get('attached') and r.get('attachCentered') and r.get('kindCustom'), r)
    ok('custom path layout bends and rotates characters on canvas', r.get('customBend') and r.get('customRot') and r.get('customDrawDiff'), r)
    ok('text SVG exports custom path and per-character animation states', r.get('svgCustom') and r.get('svgTypewriterEarly') and r.get('svgFadeHasOpacity') and r.get('svgPopHasScale'), r)
    ok('frame SVG export includes custom path char animation group', r.get('frameSvgCustom'), r)

    # Embedded font project persistence: load a real font, pack project, clear session, unpack project.
    page.set_input_files('#fontFile', FONT)
    page.wait_for_function("() => window.__embeddedFontList && window.__embeddedFontList().length > 0 && window.__glyphFontFamily && !!window.__glyphFontFamily()", timeout=15000)

    r2 = page.evaluate("""async () => {
      const out = {};
      const fam = window.__glyphFontFamily();
      out.fam = fam;
      const proj = window.pack();
      out.packFonts = Array.isArray(proj.embeddedFonts) && proj.embeddedFonts.some(f => f.family === fam && String(f.dataUrl || '').startsWith('data:font/ttf;base64,'));
      const saved = JSON.parse(JSON.stringify(proj.embeddedFonts || []));
      await window.__embeddedFontLoad([]);
      out.cleared = window.__embeddedFontList().length === 0;
      await window.__embeddedFontLoad(saved);
      out.reloaded = window.__embeddedFontList().indexOf(fam) >= 0 && window.__embeddedFontCss(fam).indexOf('data:font/ttf;base64,') >= 0
        && Array.from(document.getElementById('txtFont').options).some(o => o.value === fam);
      // Full project reload path stores and restores the embedded font records.
      const snap = JSON.parse(JSON.stringify(proj));
      await window.__embeddedFontLoad([]);
      out.beforeUnpackCleared = window.__embeddedFontList().length === 0;
      await window.unpack(snap);
      out.afterUnpack = window.__embeddedFontList().indexOf(fam) >= 0 && window.__embeddedFontCss(fam).indexOf('data:font/ttf;base64,') >= 0;
      out.textSurvives = Array.isArray(frames[0].txt) && frames[0].txt.some(t => t && t.textPath === 'custom' && t.charAnim === 'wave');
      // Schema sanitizes malicious/non-font embedded records.
      const mig = window.AvaProjectSchema ? window.AvaProjectSchema.migrate({v:3,format:'flipbook',tlv:1,scenes:[],embeddedFonts:[{family:'Bad Name',dataUrl:'data:font/ttf;base64,AAAA'},{family:'OkFont',dataUrl:'data:text/plain;base64,AAAA'}]}) : null;
      out.schemaSanitized = !!(mig && mig.project && Array.isArray(mig.project.embeddedFonts) && mig.project.embeddedFonts.length === 0);
      return out;
    }""")

    ok('packed project includes sanitized embedded font data URLs', r2.get('packFonts'), r2)
    ok('embedded fonts clear/reload in session and update Font dropdown', r2.get('cleared') and r2.get('reloaded'), r2)
    ok('project unpack restores embedded fonts and animated custom-path text', r2.get('beforeUnpackCleared') and r2.get('afterUnpack') and r2.get('textSurvives'), r2)
    ok('schema migration drops invalid embedded font records', r2.get('schemaSanitized'), r2)

    context.close(); browser.close()

bad = [c for c in checks if not c[1]]
print(f'TEXT ANIM PASS 2 SMOKE: {len(checks)-len(bad)}/{len(checks)} passed')
if errors:
    for e in errors: print(' - ' + e)
raise SystemExit(1 if bad or errors else 0)
