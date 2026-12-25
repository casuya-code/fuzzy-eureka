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

        result = page.evaluate("""async () => {
          const out={};
          try {
            const set=(id,v,type='input')=>{const el=$(id);el.value=v;el.dispatchEvent(new Event(type,{bubbles:true}))};
            const check=(id,v)=>{const el=$(id);el.checked=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
            const click=id=>$(id).click();

            setSize(960,540);
            LM=[{n:'Color',v:1,o:1,blend:'source-over'},{n:'Lines',v:1,o:1,blend:'source-over'},{n:'Cup',v:1,o:1,blend:'source-over'}];
            frames=[newFrame(),newFrame(),newFrame(),newFrame()];cur={f:0,l:1};hist=[];redo=[];
            CAPS=[];CAM=[];REF=null;FLASHES=[];FX=[];SC=[{n:'Scene 1',au:''}];si=0;
            window.__upgradeReset();sync();

            click('lr');const rig=cur.l,cup=rig+1;
            const p0=rigCopy(getEditPose()),p1=rigCopy(p0);p1.j.rHa.x+=100;setRigPose(1,rig,p1);
            frames[1].c[cup]._t=[1,0,0,1,200,-100];
            check('camFollow',true);set('camTarget',cup,'change');set('camSocket','center','change');
            const ct=camAt(1,CAM);
            out.target={follow:UP.follow,target:UP.target,socket:UP.socket,pos:[Math.round(ct.x),Math.round(ct.y)]};

            check('camFollow',false);check('shakeSync',false);check('collisionShake',true);
            const dest=p1.j.rHa,q=frames[1].c[cup];q.getContext('2d').fillRect(dest.x-200-20,dest.y+100-20,40,40);
            const energy=window.__deepImpact(1),cc=camAt(1,CAM);
            out.collision={energy:Math.round(energy),offset:Math.abs(cc.x-W/2)>1||Math.abs(cc.y-H/2)>1};

            cur.f=1;cur.l=rig;setTool('move');sync();
            const propC=mk();propC.getContext('2d').fillRect(0,0,20,20);PROPS=[{n:'Cup',c:propC}];PSEL=0;
            click('autoPick');const picked=getEditPose().prop;
            set('sockAny','lFo','change');click('sockAnyBtn');
            out.pick={socket:picked&&picked.socket,id:picked&&picked.id,foot:getEditPose().prop&&getEditPose().prop.socket==='lFo'};

            cur.f=0;set('rf',1);set('rt',2);click('nestAdd');
            const s=window.__UP.syms.find(v=>v && v.sel);
            out.nested={
              created:!!s,
              nested:!!(s&&s.nested),
              type:s&&s.type,
              hasSrc:!!(s&&Array.isArray(s.srcFrames)&&s.srcFrames.length&&Array.isArray(s.srcLM)&&s.srcLM.length),
              hasTimeline:!!(s&&s.layerTimeline&&typeof s.layerTimeline==='object'),
              frames:(s&&s.frames&&s.frames.length)||0
            };
            // Legacy nested-overlay data must still load/edit/render.
            const legacy=(typeof symNorm==='function'?symNorm: (x=>x))({id:'sym_legacy_test',n:'Legacy Nested',nested:true,frames:(s&&s.frames||[]).slice(0,2),keys:[{f:0,x:300,y:200,z:1,a:0,op:1},{f:3,x:100,y:200,z:1,a:0,op:1}],dur:4,at:0,rate:1,off:0,paused:true,loop:true,op:1});
            window.__UP.syms.push(legacy);
            const nv=window.__deepNestedValue(legacy,1.5);
            out.legacyNested={nested:!!legacy.nested,keys:legacy.keys.length,midX:Math.round(nv.x),dur:legacy.dur,selectedAsNested:(nestedSelected()===legacy)||(window.__UP.syms.some(v=>v.nested))};
            try{mk()&&compose(frames[0],mk().getContext('2d'));out.legacyNested.rendered=true}catch(e){out.legacyNested.rendered=false;out.legacyNested.error=String(e)}

            LM[cup].shadow=.6;set('lightX',0);set('lightY',0);check('lightOn',true);
            const lo=window.__deepLightOffset(LM[cup],frames[0],0);
            out.light={on:window.__deepState().light.on,offset:lo?[Math.round(lo[0]),Math.round(lo[1])]:null};

            frames[0].c[cup]._t=[1,0,0,1,0,0];frames[1].c[cup]._t=[1,0,0,1,100,0];LM[cup].vblur=6;
            cur.l=cup;sync();check('velBlurOn',true);
            const vd=window.__deepVelDir(LM[cup],1,frames[1]);
            out.vel={enabled:!!LM[cup].velblur,len:vd?Math.round(vd.len):0,ang:vd?Math.round(vd.ang):null};
            try{compose(frames[1],mk().getContext('2d'));out.vel.rendered=true}catch(e){out.vel.rendered=false;out.vel.error=String(e)}

            cur.f=0;cur.l=cup;sync();const beforeFrames=frames.length;click('liveShatter');
            const live=window.__deepState().live;
            out.live={added:frames.length-beforeFrames,count:live.length,parts:live[0]?live[0].parts.length:0};
            try{compose(frames[0],mk().getContext('2d'));out.live.rendered=true}catch(e){out.live.rendered=false;out.live.error=String(e)}

            setTool('vec');sync();const rect=cv.getBoundingClientRect();
            const px=rect.left+120*rect.width/W,py=rect.top+120*rect.height/H;
            const oldCapture=cv.setPointerCapture;cv.setPointerCapture=()=>{};
            const ev=(type,x,y)=>cv.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:y,button:0,pointerId:1,pointerType:'mouse',bubbles:true}));
            ev('pointerdown',px,py);ev('pointermove',px+40,py+20);ev('pointerup',px+40,py+20);cv.setPointerCapture=oldCapture;
            const beforeNodes=((frames[0].v[cup]||[])[0]||{p:[]}).p.length;
            window.__pathSelect(0);click('pathAddNode');const ps=(frames[0].v[cup]||[])[0]||{p:[]};
            const node=window.__pathData().node;click('pathCorner');click('pathClose');
            const st=(frames[0].v[cup]||[])[0]||{p:[]};
            out.path={before:beforeNodes,after:st.p.length,type:st.p[node]&&st.p[node][7],closed:!!st.closed,nodesBefore:ps.p.length};
            try{compose(frames[0],mk().getContext('2d'));out.path.rendered=true}catch(e){out.path.rendered=false;out.path.error=String(e)}

            const packed=pack();
            out.packed={light:packed.scenes[0].up.light.on,live:packed.scenes[0].up.live.length,nested:packed.scenes[0].up.syms.filter(v=>v.nested).length,capturedSymbol:packed.scenes[0].up.syms.filter(v=>!v.nested).length,vel:!!packed.scenes[0].LM[cup].velblur,path:!!packed.scenes[0].frames[0].v[cup],prop:!!packed.scenes[0].frames[1].rig[rig].prop};
            await unpack(packed);
            out.reopened={light:window.__deepState().light.on,live:window.__deepState().live.length,nested:window.__UP.syms.filter(v=>v.nested).length,capturedSymbol:window.__UP.syms.filter(v=>!v.nested).length,vel:!!LM[cup].velblur,path:!!(frames[0].v[cup]),prop:!!(frames[1].rig[rig]&&frames[1].rig[rig].prop)};
            return {ok:true,out};
          } catch(e) { return {ok:false,error:String(e),stack:e.stack,out}; }
        }""")

        browser.close()

    print(json.dumps(result.get('out', {})))
    print('ERRORS', json.dumps(errors[:8]))

    if not result.get('ok'):
        raise AssertionError('browser evaluation failed: ' + json.dumps(result))
    r = result['out']

    assert r['target']['follow'] and r['target']['socket'] == 'center' and r['target']['pos'] == [680, 170]
    assert r['collision']['energy'] > 0 and r['collision']['offset']
    assert r['pick']['socket'] == 'rHa' and r['pick']['id'] == 0 and r['pick']['foot']
    assert r['nested']['created'] and (not r['nested']['nested']) and r['nested']['type'] == 'graphic'
    assert r['nested']['hasSrc'] and r['nested']['hasTimeline'] and r['nested']['frames'] >= 2
    assert r['legacyNested']['nested'] and r['legacyNested']['keys'] == 2 and r['legacyNested']['midX'] == 200 and r['legacyNested']['rendered']
    assert r['light']['on'] and r['light']['offset'] and r['light']['offset'][0] > 0
    assert r['vel']['enabled'] and r['vel']['len'] > 0 and r['vel']['ang'] == 0 and r['vel']['rendered']
    assert r['live']['added'] == 0 and r['live']['count'] == 1 and r['live']['parts'] >= 6 and r['live']['rendered']
    assert r['path']['after'] == r['path']['before'] + 1 and r['path']['type'] == 'corner' and r['path']['closed'] and r['path']['rendered']
    assert all(r['packed'][k] for k in ('light', 'vel', 'path', 'prop')) and r['packed']['live'] == 1 and r['packed']['nested'] == 1 and r['packed']['capturedSymbol'] >= 1
    assert all(r['reopened'][k] for k in ('light', 'vel', 'path', 'prop')) and r['reopened']['live'] == 1 and r['reopened']['nested'] == 1 and r['reopened']['capturedSymbol'] >= 1
    assert not errors, errors
    print('DEEP PARITY PASSED')


if __name__ == '__main__':
    sys.exit(main())
