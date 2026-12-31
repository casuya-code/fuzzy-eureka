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
            const ev=(type,x,y)=>cv.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:y,button:0,pointerId:1,pointerType:'mouse',bubbles:true}));

            setSize(960,540);
            LM=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0}];
            frames=[newFrame(),newFrame(),newFrame(),newFrame()];cur={f:0,l:0};hist=[];redo=[];
            CAPS=[];CAM=[];REF=null;FLASHES=[];FX=[];SC=[{n:'Scene 1',au:''}];si=0;
            window.__upgradeReset();sync();

            click('lr');
            const rig=cur.l;
            const pose0=rigCopy(getEditPose()),foot={x:pose0.j.lFo.x,y:pose0.j.lFo.y};
            const rect=cv.getBoundingClientRect();
            cv.dispatchEvent(new MouseEvent('dblclick',{clientX:rect.left+foot.x*rect.width/W,clientY:rect.top+foot.y*rect.height/H,bubbles:true}));
            const pinned=!!(frames[0].rig[rig]&&frames[0].rig[rig].pins&&frames[0].rig[rig].pins.lFo);
            const moved=rigCopy(getEditPose());moveRigJoint(moved,'hip',{x:moved.j.hip.x+50,y:moved.j.hip.y+30});
            out.pins={pinned,footHeld:Math.hypot(moved.j.lFo.x-foot.x,moved.j.lFo.y-foot.y)<0.01,hipMoved:moved.j.hip.x>pose0.j.hip.x+40};

            set('rf',1);set('rt',4);
            click('on2');const on2=frames.map(f=>f.h);
            click('slowB');const slow=frames.map(f=>f.h);
            set('remapMode','hit');click('remapGo');const hit=frames.map(f=>f.h);
            out.timing={on2,slow,hit};

            click('rigSq');const sq=getEditPose().stretch;click('rigSt');const st=getEditPose().stretch;click('rigScR');const rs=getEditPose().stretch;
            out.stretch={sq,st,rs};

            check('camFollow',true);check('shakeSync',true);FLASHES=[{f:0,c:'#fff'}];
            const cam=camAt(0,CAM),hip=getEditPose().j.hip;
            out.camera={follow:UP.follow,shake:UP.shake,finite:Number.isFinite(cam.x)&&Number.isFinite(cam.y),offset:Math.abs(cam.x-hip.x)>1};
            check('camFollow',false);check('shakeSync',false);FLASHES=[];

            const audioCard=document.querySelector('details.card[data-card="audio"]');
            if(audioCard){ audioCard.open=true; const ap=audioCard.closest?audioCard.closest('.phase-pane'):null; if(ap&&ap.id){ const at=document.querySelector('.phase-tabs button[data-phase="'+ap.id+'"]'); if(at) at.click(); } }
            const wr=wave.getBoundingClientRect();
            wave.dispatchEvent(new PointerEvent('pointerdown',{clientX:wr.left+wr.width*0.8,clientY:wr.top+10,bubbles:true}));
            out.wave={frame:cur.f};

            set('dv',40);

            cur.f=0;sync();click('symAdd');
            const sym=UP.syms[UP.syms.length-1];
            set('symX',333);click('symApply');click('symDup');click('symPlay');click('symDel');
            out.symbols={frames:sym.frames.length,appliedX:sym.x,remaining:UP.syms.length};

            click('la');const child=cur.l;
            frames[0].c[child].getContext('2d').fillRect(100,100,20,20);
            set('parL',rig);set('sockSel','rHa');click('parBind');
            const before=parentOffset(child,frames[0],LM[child]).slice();
            cur.l=rig;const rp=rigCopy(getEditPose());rp.j.rHa.x+=60;setRigPose(0,rig,rp);LM[rig].rig=rigCopy(rp);cur.l=child;
            const after=parentOffset(child,frames[0],LM[child]).slice();
            out.parent={bound:LM[child].parent===rig,socket:LM[child].socket,delta:Math.round(after[0]-before[0])};

            set('maskL',0);click('maskSet');set('shAmt',0.5);set('vbAmt',4);set('vbAng',0);
            out.fx={mask:LM[child].mask,shadow:LM[child].shadow,vblur:LM[child].vblur};
            try{const t=mk();compose(frames[0],t.getContext('2d'));out.fx.rendered=true}catch(e){out.fx.rendered=false;out.fx.error=String(e)}

            const beforeShatter=frames.length;click('shatter');out.shatter={added:frames.length-beforeShatter};

            const oldCapture=cv.setPointerCapture;cv.setPointerCapture=()=>{};
            cur.f=0;cur.l=child;setTool('vec');sync();
            const px=rect.left+180*rect.width/W,py=rect.top+180*rect.height/H;
            ev('pointerdown',px,py);ev('pointermove',px+40,py+10);ev('pointerup',px+40,py+10);
            cv.setPointerCapture=oldCapture;
            const vec=frames[0].v[child]||[];out.vector={strokes:vec.length,nodes:vec[0]?vec[0].p.length:0};
            const vd=JSON.stringify(frames[0].v[child]);
            undo();out.vector.undone=JSON.stringify(frames[0].v[child])!==vd;
            redoF();out.vector.redone=JSON.stringify(frames[0].v[child])===vd;

            LM[child].velblurMask={lArm:true,rArm:false,lLeg:true,rLeg:true,torso:true};
            GF.bloomGlowMask=true;
            DEEP.shatter.texPattern='grain';DEEP.shatter.texStrength=0.7;DEEP.shatter.texTint='#ffaa33';DEEP.shatter.collide=false;
            const packed=pack();
            const _pkup=packed.scenes[0].up||{};
            out.packed={dv:packed.scenes[0].dv,syms:packed.scenes[0].up.syms.length,parent:packed.scenes[0].LM[child].parent,mask:packed.scenes[0].LM[child].mask,pin:!!packed.scenes[0].frames[0].rig[rig].pins.lFo,vec:!!packed.scenes[0].frames[0].v[child],blurMask:packed.scenes[0].LM[child].velblurMask,glowMask:!!(_pkup.gap&&_pkup.gap.bloomGlowMask),shatter:_pkup.shatter||null};
            await unpack(packed);cur.l=child;sync();
            out.reopened={dv:+$('dv').value,syms:UP.syms.length,parent:LM[child]&&LM[child].parent,mask:LM[child]&&LM[child].mask,pin:!!(frames[0].rig[rig]&&frames[0].rig[rig].pins.lFo),vec:!!(frames[0].v[child]),blurMask:LM[child]&&LM[child].velblurMask,glowMask:!!GF.bloomGlowMask,shatter:Object.assign({},DEEP.shatter),ui:{vbMaskRArm:!!$('vbMaskRArm').checked,bloomGlowMask:!!$('bloomGlowMask').checked,shTexPattern:$('shTexPattern').value,shTexStrength:$('shTexStrength').value,shTexTint:$('shTexTint').value,shCollide:!!$('shCollide').checked}};
            return {ok:true,out};
          } catch(e) { return {ok:false,error:String(e),stack:e.stack,out}; }
        }""")

        browser.close()

    print(json.dumps(result.get('out', {})))
    print('ERRORS', json.dumps(errors[:8]))

    if not result.get('ok'):
        raise AssertionError('browser evaluation failed: ' + json.dumps(result))
    result = result['out']

    assert result['pins']['pinned'] and result['pins']['footHeld'] and result['pins']['hipMoved']
    assert result['timing']['on2'] == [2, 2, 2, 2]
    assert result['timing']['slow'] == [1, 4, 4, 1]
    assert result['timing']['hit'] == [1, 1, 5, 1]
    assert result['stretch'] == {'sq': .72, 'st': 1.3, 'rs': 1}
    assert result['camera']['follow'] and result['camera']['shake'] and result['camera']['finite'] and result['camera']['offset']
    assert result['wave']['frame'] >= 2
    assert result['symbols']['frames'] == 4 and result['symbols']['appliedX'] == 333
    assert result['parent']['bound'] and result['parent']['socket'] == 'rHa' and result['parent']['delta'] == 60
    assert result['fx']['mask'] == 0 and result['fx']['shadow'] == .5 and result['fx']['vblur'] == 4 and result['fx']['rendered']
    assert result['shatter']['added'] == 8
    assert result['vector']['strokes'] == 1 and result['vector']['nodes'] >= 2
    assert result['vector']['undone'] and result['vector']['redone']
    assert result['packed']['dv'] == 40 and result['packed']['syms'] >= 1
    assert result['packed']['pin'] and result['packed']['vec']
    assert result['packed']['blurMask'] and result['packed']['blurMask']['rArm'] is False and result['packed']['blurMask']['lArm'] is True
    assert result['packed']['glowMask'] is True
    assert result['packed']['shatter']['texPattern'] == 'grain' and abs(result['packed']['shatter']['texStrength'] - 0.7) < 0.001 and result['packed']['shatter']['texTint'] == '#ffaa33' and result['packed']['shatter']['collide'] is False
    assert result['reopened']['dv'] == 40 and result['reopened']['syms'] >= 1
    assert result['reopened']['pin'] and result['reopened']['vec']
    assert result['reopened']['blurMask'] and result['reopened']['blurMask']['rArm'] is False and result['reopened']['blurMask']['torso'] is True
    assert result['reopened']['glowMask'] is True
    assert result['reopened']['shatter']['texPattern'] == 'grain' and abs(result['reopened']['shatter']['texStrength'] - 0.7) < 0.001 and result['reopened']['shatter']['texTint'] == '#ffaa33' and result['reopened']['shatter']['collide'] is False
    assert result['reopened']['ui']['vbMaskRArm'] is False and result['reopened']['ui']['bloomGlowMask'] is True
    assert result['reopened']['ui']['shTexPattern'] == 'grain' and abs(float(result['reopened']['ui']['shTexStrength']) - 70) < 0.001 and result['reopened']['ui']['shTexTint'] == '#ffaa33' and result['reopened']['ui']['shCollide'] is False
    assert not errors, errors
    print('ANIMATE UPGRADES PASSED')


if __name__ == '__main__':
    sys.exit(main())
