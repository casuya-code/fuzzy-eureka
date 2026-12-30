import os
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
errors = []
checks = []

def ok(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))
    if not cond: errors.append(name + ((' :: ' + str(detail)) if detail else ''))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', headless=True)
    context = browser.new_context(viewport={'width': 1400, 'height': 900})
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.goto(HTML, wait_until='load')
    page.wait_for_function("() => !!window.__flipbookBooted", timeout=15000)

    # Card + API catalog
    r = page.evaluate("""() => {
      const out={};
      const card=document.getElementById('rigTemplatesCard');
      out.card=!!card;
      const sel=document.getElementById('rigTplSel');
      out.options=sel?Array.from(sel.options).map(o=>o.value):[];
      out.api=!!(window.AvaRigTemplates&&window.AvaRigTemplates.captureTemplate&&window.AvaRigTemplates.poseFor);
      out.builtinIds=window.AvaRigTemplates?window.AvaRigTemplates.builtins.map(b=>b.id):[];
      return out;
    }""")
    ok('Rig Templates card and select rendered in Rig phase', r.get('card') and r.get('options', [])[:4] == ['humanoid', 'quadruped', 'bird', 'spider'], r)
    ok('AvaRigTemplates API and built-in catalog available', r.get('api') and r.get('builtinIds') == ['humanoid', 'quadruped', 'bird', 'spider'], r)

    # Add Bird through card UI
    page.select_option('#rigTplSel', 'bird')
    page.click('#rigTplAdd')
    r = page.evaluate("""() => {
      const out={};
      const L=LM[cur.l];
      out.type=L&&L.type;
      out.tpl=L&&L.rigTemplate;
      out.name=L&&L.n;
      out.poseTemplate=L&&L.rig&&L.rig.template;
      out.bones=L&&L.rig&&L.rig.bones?Object.keys(L.rig.bones).length:0;
      out.wing=!!(L&&L.rig&&L.rig.bones&&L.rig.bones.wingL2);
      out.poseSet=!!(frames[cur.f].rig&&frames[cur.f].rig[cur.l]&&frames[cur.f].rig[cur.l].bones);
      try{
        const tc=document.createElement('canvas'); tc.width=320; tc.height=200; const tcx=tc.getContext('2d');
        drawRig(tcx, rigCopy(L.rig), {});
        out.drawOk=true;
        const svg=rigPoseToSVG(L.rig,{});
        out.svgBones=/template="bones"/.test(svg)&&(svg.match(/<line /g)||[]).length>=12;
        out.svgNoHumanoid=!/<ellipse /.test(svg);
      }catch(e){ out.drawOk=false; out.drawErr=String(e); }
      return out;
    }""")
    ok('Bird built-in adds a bones-template rig layer with wing chain and pose', r.get('type') == 'rig' and r.get('tpl') == 'bird' and r.get('poseTemplate') == 'bones' and r.get('bones', 0) >= 14 and r.get('wing') and r.get('poseSet'), r)
    ok('Bird renders on canvas and vector SVG without humanoid parts', r.get('drawOk') and r.get('svgBones') and r.get('svgNoHumanoid'), r)

    # Spider via API, render
    r = page.evaluate("""() => {
      const out={};
      const L=window.__addRigTemplate('spider');
      out.tpl=L&&L.rigTemplate;
      out.bones=L&&L.rig&&L.rig.bones?Object.keys(L.rig.bones).length:0;
      out.leg=!!(L&&L.rig&&L.rig.j&&L.rig.j.legL1c&&L.rig.j.legR4c);
      out.template=L&&L.rig&&L.rig.template;
      try{ const tc=document.createElement('canvas'); tc.width=320; tc.height=200; drawRig(tc.getContext('2d'), rigCopy(L.rig), {}); out.drawOk=true; }catch(e){ out.drawOk=false; out.drawErr=String(e); }
      return out;
    }""")
    ok('Spider built-in adds eight-leg bone template and renders', r.get('tpl') == 'spider' and r.get('template') == 'bones' and r.get('bones', 0) >= 25 and r.get('leg') and r.get('drawOk'), r)

    # Apply template to humanoid rig preserves hip/style/scale
    r = page.evaluate("""() => {
      const out={};
      const L=window.__addRigTemplate('humanoid');
      out.humanTpl=L.rigTemplate;
      const p=getEditPose(); p.stroke='#2255aa'; p.width=11; p.head='ring'; commitRigPose(p);
      const before=rigCopy(getEditPose());
      window.AvaRigTemplates.select('bird');
      document.getElementById('rigTplApply').click();
      const after=getEditPose();
      out.layerTpl=LM[cur.l].rigTemplate;
      out.template=after.template;
      out.bones=!!(after.bones&&after.bones.wingR1);
      out.hipX=Math.abs(after.j.hip.x-before.j.hip.x)<0.01 && Math.abs(after.j.hip.y-before.j.hip.y)<0.01;
      out.style=after.stroke==='#2255aa'&&after.width===11&&after.head==='ring';
      out.scaleKept=after.scale===(before.scale||1);
      return out;
    }""")
    ok('Apply template to selected rig keeps hip, style and template meta', r.get('humanTpl') == 'humanoid' and r.get('layerTpl') == 'bird' and r.get('template') == 'bones' and r.get('bones') and r.get('hipX') and r.get('style') and r.get('scaleKept'), r)

    # Save current pose as custom template via UI prompt
    page.once('dialog', lambda d: d.accept('My Bird'))
    page.click('#rigTplSave')
    page.wait_for_function("() => document.getElementById('rigTplSel').value === 'custom-my-bird'", timeout=5000)
    r = page.evaluate("""() => {
      const out={};
      const list=window.__getRigTemplates();
      out.count=list.length;
      const t=list[0]||{};
      out.id=t.id; out.name=t.name; out.baseType=t.baseType;
      out.joints=t.joints?Object.keys(t.joints).length:0;
      out.bones=t.bones?Object.keys(t.bones).length:0;
      out.hipNorm=t.joints&&Math.abs(t.joints.hip.x)<1.2;
      const sel=document.getElementById('rigTplSel');
      out.option=Array.from(sel.options).some(o=>o.value==='custom-my-bird'&&o.textContent==='My Bird');
      out.status=(document.getElementById('rigTplStatus')||{}).textContent||'';
      return out;
    }""")
    ok('Save pose creates normalized custom template and selects it', r.get('count') == 1 and r.get('id') == 'custom-my-bird' and r.get('name') == 'My Bird' and r.get('baseType') == 'bones' and r.get('joints', 0) >= 16 and r.get('bones', 0) >= 14 and r.get('hipNorm') and r.get('option') and 'Custom' in r.get('status', ''), r)

    # Rename via UI prompt
    page.once('dialog', lambda d: d.accept('Skyspy'))
    page.click('#rigTplRename')
    r = page.evaluate("""() => {
      const out={};
      const t=window.__getRigTemplates()[0]||{};
      out.name=t.name; out.id=t.id;
      const sel=document.getElementById('rigTplSel');
      out.option=Array.from(sel.options).some(o=>o.value==='custom-my-bird'&&o.textContent==='Skyspy');
      return out;
    }""")
    ok('Rename custom template updates library and select label', r.get('name') == 'Skyspy' and r.get('id') == 'custom-my-bird' and r.get('option'), r)

    # Add custom template layer via card UI
    page.click('#rigTplAdd')
    r = page.evaluate("""() => {
      const out={};
      const L=LM[cur.l];
      out.name=L.n; out.tpl=L.rigTemplate; out.template=L.rig&&L.rig.template;
      out.bones=!!(L.rig&&L.rig.bones&&L.rig.bones.head);
      out.poseSet=!!(frames[cur.f].rig&&frames[cur.f].rig[cur.l]&&frames[cur.f].rig[cur.l].bones);
      return out;
    }""")
    ok('Custom template adds a new rig layer with bones and pose', r.get('tpl') == 'custom-my-bird' and r.get('template') == 'bones' and r.get('bones') and r.get('poseSet'), r)

    # Save a pose from custom layer via UI prompt
    page.once('dialog', lambda d: d.accept('Skyspy Pose'))
    page.click('#psvPose')
    r = page.evaluate("""() => {
      const out={};
      const p=POSES.find(x=>x.n==='Skyspy Pose');
      out.pose=!!(p&&p.d&&p.d.bones);
      out.ref=p&&p.templateRef;
      const btn=Array.from(document.querySelectorAll('#poses button')).find(b=>b.textContent==='Skyspy Pose');
      out.title=btn?btn.title:'';
      return out;
    }""")
    ok('Saved pose records templateRef and title label', r.get('pose') and r.get('ref') == 'custom-my-bird' and 'Skyspy' in r.get('title', ''), r)

    # Pack/unpack round trip (sync + async)
    r = page.evaluate("""async () => {
      const out={};
      const p=pack();
      const pa=await packAsync();
      out.syncCount=(p.rigTemplates||[]).length;
      out.asyncCount=(pa.rigTemplates||[]).length;
      out.syncName=p.rigTemplates&&p.rigTemplates[0]&&p.rigTemplates[0].name;
      out.syncId=p.rigTemplates&&p.rigTemplates[0]&&p.rigTemplates[0].id;
      // wipe library then unpack restores it and layer references
      window.__setRigTemplates([]);
      out.cleared=window.__getRigTemplates().length===0;
      await unpack(JSON.parse(JSON.stringify(p)));
      const list=window.__getRigTemplates();
      out.restored=list.length===1&&list[0].name==='Skyspy'&&list[0].id==='custom-my-bird';
      out.restoredJoints=list[0]&&list[0].joints&&Object.keys(list[0].joints).length>=16;
      out.layerRefs=LM.filter(m=>m&&m.rigTemplate==='custom-my-bird').length;
      const li=LM.findIndex(m=>m&&m.rigTemplate==='custom-my-bird');
      out.poseTpl=li>=0&&frames[cur.f]&&frames[cur.f].rig&&frames[cur.f].rig[li]&&frames[cur.f].rig[li].template;
      out.selHasOpt=Array.from(document.getElementById('rigTplSel').options).some(o=>o.value==='custom-my-bird');
      return out;
    }""")
    ok('pack() and packAsync() include rigTemplates; unpack restores library and layer refs', r.get('syncCount') == 1 and r.get('asyncCount') == 1 and r.get('syncName') == 'Skyspy' and r.get('syncId') == 'custom-my-bird' and r.get('cleared') and r.get('restored') and r.get('restoredJoints') and r.get('layerRefs', 0) >= 1 and r.get('poseTpl') == 'bones' and r.get('selHasOpt'), r)

    # Export / delete / import template pack
    r = page.evaluate("""() => {
      const out={};
      const exp=window.__exportRigTemplates();
      out.format=exp.format; out.version=exp.version; out.count=exp.templates.length;
      out.name=exp.templates[0]&&exp.templates[0].name;
      const del=window.AvaRigTemplates.deleteTemplate('custom-my-bird');
      out.deleted=del&&del.ok&&window.__getRigTemplates().length===0;
      const imp=window.__importRigTemplates(exp,{});
      out.imported=imp&&imp.ok&&imp.added===1&&window.__getRigTemplates().length===1;
      const dup=window.__importRigTemplates(exp,{});
      out.dupSkipped=dup&&dup.ok&&dup.added===0&&dup.skipped===1;
      const bad=window.__importRigTemplates('{oops',{});
      out.badRejected=bad&&!bad.ok;
      const arr=window.__importRigTemplates([{name:'Bad'}, {name:'Tiny', joints:{hip:{x:0,y:0},head:{x:0,y:1}}, bones:{}}],{});
      out.arrAdded=arr&&arr.ok&&arr.added===1&&arr.skipped===1&&window.__getRigTemplates().length===2;
      return out;
    }""")
    ok('Template export/delete/import round-trips, skips duplicates and rejects malformed packs', r.get('format') == 'flipbook-rig-templates' and r.get('version') == 1 and r.get('count') == 1 and r.get('name') == 'Skyspy' and r.get('deleted') and r.get('imported') and r.get('dupSkipped') and r.get('badRejected') and r.get('arrAdded'), r)

    # Pose library export/import with template refs and templates
    r = page.evaluate("""() => {
      const out={};
      const exp=window.__poseLibraryExportObject();
      out.expFormat=exp.format;
      out.hasTpl=Array.isArray(exp.poseLibrary.templates)&&exp.poseLibrary.templates.some(t=>t.id==='custom-my-bird');
      out.refId=exp.poseLibrary.meta&&exp.poseLibrary.meta.templateIds&&exp.poseLibrary.meta.templateIds['Skyspy Pose'];
      out.presetBones=!!(exp.poseLibrary.presets['Skyspy Pose']&&exp.poseLibrary.presets['Skyspy Pose'].bones);
      // clear templates and pose, then import
      window.__setRigTemplates([]);
      POSES=POSES.filter(p=>p.n!=='Skyspy Pose');
      const res=importPoseLibraryObject(JSON.parse(JSON.stringify(exp)));
      out.importTpl=!!(res&&res.templates>=1&&window.__getRigTemplates().some(t=>t.id==='custom-my-bird'));
      const p=POSES.find(x=>x.n==='Skyspy Pose');
      out.refRestored=!!(p&&p.templateRef==='custom-my-bird'&&p.d&&p.d.bones);
      // clicking pose applies and sets layer rigTemplate
      window.__setRigTemplates(exp.poseLibrary.templates);
      // use a layer that has bones (find rig layer)
      const li=LM.findIndex(m=>m&&m.type==='rig'&&m.rig&&m.rig.bones);
      out.layerFound=li>=0;
      if(li>=0){
        cur.l=li; sync();
        const btn=Array.from(document.querySelectorAll('#poses button')).find(b=>b.textContent==='Skyspy Pose');
        out.btn=!!btn;
        if(btn) btn.click();
        out.appliedRef=LM[li].rigTemplate==='custom-my-bird' && !!(getEditPose().bones&&getEditPose().bones.head);
      }
      return out;
    }""")
    ok('Pose library export carries custom templates + templateIds and import restores refs', r.get('expFormat') == 'flipbook-pose-library' and r.get('hasTpl') and r.get('refId') == 'custom-my-bird' and r.get('presetBones'), r)
    ok('Pose library import merges templates and restores templateRef metadata', r.get('importTpl') and r.get('refRestored'), r)
    ok('Applying a pose with templateRef sets layer rigTemplate and keeps bones', r.get('layerFound') and r.get('btn') and r.get('appliedRef'), r)

    # Reset pose keeps custom template; delete custom via UI confirm and reset falls back
    r = page.evaluate("""() => {
      const out={};
      const li=LM.findIndex(m=>m&&m.rigTemplate==='custom-my-bird');
      out.found=li>=0;
      if(li>=0){ cur.l=li; sync(); document.getElementById('rgR').click(); }
      const p=li>=0?getEditPose():null;
      out.resetBones=!!(p&&p.bones&&p.bones.wingL1&&p.template==='bones');
      out.resetTpl=li>=0&&LM[li].rigTemplate==='custom-my-bird';
      const tp=window.AvaRigTemplates.poseFor('custom-my-bird',1,{W,H,defRig,defQuadruped});
      out.resetHip=!!(p&&p.j&&p.j.hip&&tp&&p.j.hip&&Math.abs(p.j.hip.x-tp.j.hip.x)<0.01&&Math.abs(p.j.hip.y-tp.j.hip.y)<0.01);
      return out;
    }""")
    ok('Reset pose keeps custom bones template and layer template id', r.get('found') and r.get('resetBones') and r.get('resetTpl') and r.get('resetHip'), r)

    # Delete custom template via UI (confirm), check select and programmatic API errors
    page.evaluate("() => { const sel=document.getElementById('rigTplSel'); if(Array.from(sel.options).some(o=>o.value==='custom-my-bird')){ sel.value='custom-my-bird'; sel.onchange(); } }")
    page.once('dialog', lambda d: d.accept())
    page.click('#rigTplDel')
    r = page.evaluate("""() => {
      const out={};
      out.gone=!window.__getRigTemplates().some(t=>t.id==='custom-my-bird');
      out.selNo=!Array.from(document.getElementById('rigTplSel').options).some(o=>o.value==='custom-my-bird');
      out.renameErr=!window.AvaRigTemplates.renameTemplate('custom-my-bird','Nope').ok;
      out.delErr=!window.AvaRigTemplates.deleteTemplate('custom-my-bird').ok;
      // duplicate name save returns existing flag
      const curp=getEditPose();
      const s1=window.__saveRigTemplateFromPose('TinyDup', curp, {});
      const s2=window.__saveRigTemplateFromPose('TinyDup', curp, {});
      out.dupFlag=s1.ok&&s2&&s2.existing;
      return out;
    }""")
    ok('Delete custom template updates select and API duplicate/delete errors are guarded', r.get('gone') and r.get('selNo') and r.get('renameErr') and r.get('delErr') and r.get('dupFlag'), r)

    # Project schema normalizes rigTemplates
    r = page.evaluate("""() => {
      const out={};
      try{
        const p=pack();
        p.rigTemplates.push({name:'SchemaBad'});
        const pr=window.AvaProjectSchema.prepare(JSON.parse(JSON.stringify(p)));
        out.ok=pr.ok;
        out.goodKept=pr.project.rigTemplates.some(t=>t.name==='Tiny');
        out.badDropped=!pr.project.rigTemplates.some(t=>t.name==='SchemaBad');
        const bad=pack(); bad.rigTemplates='oops';
        const val=window.AvaProjectSchema.validate(bad);
        out.badList=!val.ok&&val.errors.some(e=>/rig template/i.test(e));
      }catch(e){ out.err=String(e); }
      return out;
    }""")
    ok('Project schema normalizes rigTemplates and rejects non-list section', r.get('ok') and r.get('goodKept') and r.get('badDropped') and r.get('badList'), r)

    context.close(); browser.close()

bad = [c for c in checks if not c[1]]
print(f'RIG TEMPLATES PASS2 SMOKE: {len(checks)-len(bad)}/{len(checks)} passed')
if errors:
    for e in errors: print(' - ' + e)
raise SystemExit(1 if bad or errors else 0)
