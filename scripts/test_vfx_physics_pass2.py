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

            setSize(640,360);
            LM=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0}];
            frames=[newFrame(),newFrame(),newFrame(),newFrame(),newFrame()];cur={f:0,l:0};hist=[];redo=[];
            CAPS=[];CAM=[];REF=null;FLASHES=[];FX=[];SC=[{n:'Scene 1',au:''}];si=0;
            window.__upgradeReset();sync();

            out.controls=['camSpring','camStiff','camDamp','velBlurLimbs','shatterMat','shGrav','shBounce','shSpin','shPieces','bloomThreshold','bloomQuality'].every(id=>!!$(id));

            /* ---- Physics camera spring follow ---- */
            click('lr');const rig=cur.l;
            const base=rigCopy(getEditPose());
            for(let f=0;f<frames.length;f++){
              const rp=rigCopy(base);
              for(const k in rp.j){rp.j[k].x+=f*60;rp.j[k].y+=f*8;}
              setRigPose(f,rig,rp);
            }
            LM[rig].rig=rigCopy(base);
            cur.l=rig;cur.f=0;
            UP.target=rig;UP.socket='hip';UP.shake=false;UP.collide=false;
            check('camFollow',true);check('camSpring',true);
            set('camStiff',0.2);set('camDamp',0.7);
            const t0=window.__upgradeTargetPos(UP.target,UP.socket,0);
            const t1=window.__upgradeTargetPos(UP.target,UP.socket,1);
            const c0=camAt(0,CAM),c1=camAt(1,CAM);
            check('camSpring',false);
            const nl1=camAt(1,CAM);
            check('camSpring',true);set('camStiff',1);set('camDamp',0.99);
            const fast1=camAt(1,CAM);
            set('camStiff',0.2);set('camDamp',0.7);
            out.cam={
              spring:UP.spring,stiff:UP.springStiff,damp:UP.springDamp,
              t0x:t0&&t0.x,t1x:t1&&t1.x,c0x:c0&&c0.x,c1x:c1&&c1.x,nl1x:nl1&&nl1.x,fast1x:fast1&&fast1.x,
              uiChecked:!!$('camSpring').checked
            };

            /* ---- Limb-only velocity blur ---- */
            cur.l=rig;cur.f=1;
            GF.autoSmear=false;
            LM[rig].velblur=true;LM[rig].vblur=10;LM[rig].velblurLimbs=false;
            const pose=rigPoseFor(1,rig);
            const fake=()=>{let n=0;const c={strokeStyle:'',globalAlpha:1,lineWidth:2,lineCap:'',save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){n++}};Object.defineProperty(c,'count',{get:()=>n});return c;};
            const fa=fake();drawRigSmear(fa,pose,rig,1);
            LM[rig].velblurLimbs=true;
            const fb=fake();drawRigSmear(fb,pose,rig,1);
            check('velBlurLimbs',false);
            const uiOff=!!LM[rig].velblurLimbs;
            check('velBlurLimbs',true);
            const uiOn=!!LM[rig].velblurLimbs;
            out.limb={all:fa.count,limbs:fb.count,uiOff,uiOn,also:LM[rig].vblur};

            /* ---- Multi-pass bloom threshold + quality ---- */
            GF.autoSmear=true;
            const mkTest=(fill)=>{const cv=document.createElement('canvas');cv.width=200;cv.height=120;const x=cv.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,200,120);x.fillStyle=fill;x.fillRect(80,40,40,40);return cv;};
            const glowAt=(fill,thr,quality,x0,x1)=>{
              const cv=mkTest(fill);GF.bloom=true;GF.bloomThreshold=thr;GF.bloomQuality=quality;
              applyBloom(cv.getContext('2d'));
              const id=cv.getContext('2d').getImageData(0,0,200,120).data;let sum=0;
              for(let y=42;y<78;y++)for(let x=x0;x<x1;x++)sum+=id[(y*200+x)*4];
              return sum;
            };
            const lowHalo=glowAt('#ffffff',0,'low',128,170);
            const highHalo=glowAt('#ffffff',0,'high',128,170);
            const grayThr0=glowAt('#808080',0,'medium',124,165);
            const grayThr90=glowAt('#808080',0.9,'medium',124,165);
            GF.bloom=false;click('bloomToggle');
            const bloomOn=GF.bloom&&$('bloomToggle').textContent==='Bloom: on';
            set('bloomThreshold',45);set('bloomQuality','high','change');
            out.bloom={lowHalo,highHalo,grayThr0,grayThr90,bloomOn,thr:GF.bloomThreshold,quality:GF.bloomQuality};

            /* ---- Live shatter material + physics controls ---- */
            cur.l=0;cur.f=0;
            const rc=frames[0].c[0].getContext('2d');
            rc.fillStyle='#4fc3f7';rc.fillRect(180,80,180,160);
            set('shatterMat','wood','change');
            const woodPreset=Object.assign({},DEEP.shatter);
            set('shGrav',0.4);set('shBounce',0.2);set('shSpin',2);set('shPieces',8);
            DEEP.live=[];click('liveShatter');
            const batch=DEEP.live[0];
            const renderLive=(fi)=>{const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');drawLive(x,fi);const d=x.getImageData(0,0,W,H).data;let a=0;for(let i=3;i<d.length;i+=16)a+=d[i];return {cv,alpha:a};};
            const r0=renderLive(0),r4=renderLive(4);
            const stepP={cx:100,cy:40,vx:1,vy:-1,spin:.1};
            const sLow=window.__gapShatterStep(stepP,5,{gravity:.1,bounce:.2,spin:1});
            const sHigh=window.__gapShatterStep(stepP,5,{gravity:.5,bounce:.2,spin:1});
            const bp={cx:100,cy:300,vx:2,vy:-2,spin:.1};
            const bLow=window.__gapShatterStep(bp,20,{gravity:.5,bounce:0,spin:1});
            const bHigh=window.__gapShatterStep(bp,20,{gravity:.5,bounce:.9,spin:1});
            const woodParts=batch?batch.parts.length:0;
            const woodPhys=batch?batch.phys:null;
            DEEP.live=[];click('liveClear');
            const cleared=DEEP.live.length;
            set('shatterMat','stone','change');
            const stonePreset=Object.assign({},DEEP.shatter);
            out.shatter={
              woodPreset,woodParts,woodPhys,cleared,stonePreset,
              r0alpha:r0.alpha,r4alpha:r4.alpha,
              renderDiff:r0.cv.toDataURL()!==r4.cv.toDataURL(),
              stepY:{low:sLow.y,high:sHigh.y},stepDiff:sHigh.y!==sLow.y,
              bounceY:{low:bLow.y,high:bHigh.y},bounceDiff:bHigh.y!==bLow.y&&bHigh.y<bLow.y
            };

            /* ---- Scene persistence of new physics controls ---- */
            cur.l=rig;
            check('velBlurLimbs',false);check('velBlurLimbs',true);
            check('camFollow',true);check('camSpring',true);
            set('camStiff',0.33);set('camDamp',0.66);
            GF.bloom=true;GF.bloomThreshold=0.45;GF.bloomQuality='high';
            const packed=pack();
            const up=packed.scenes[0].up||{};
            out.packed={
              spring:up.spring,stiff:up.springStiff,damp:up.springDamp,
              gap:up.gap||null,shatter:up.shatter||null,
              velLimbs:!!(packed.scenes[0].LM[rig]&&packed.scenes[0].LM[rig].velblurLimbs)
            };
            await unpack(packed);
            out.reopened={
              spring:UP.spring,stiff:UP.springStiff,damp:UP.springDamp,
              bloom:GF.bloom,thr:GF.bloomThreshold,quality:GF.bloomQuality,
              shatter:Object.assign({},DEEP.shatter),
              velLimbs:!!(LM[rig]&&LM[rig].velblurLimbs),
              ui:{camSpring:!!$('camSpring').checked,camStiff:$('camStiff').value,bloomQuality:$('bloomQuality').value,shatterMat:$('shatterMat').value}
            };
            return {ok:true,out};
          } catch(e) { return {ok:false,error:String(e),stack:e.stack,out}; }
        }""")

        browser.close()

    print(json.dumps(result.get('out', {}), indent=1))
    print('ERRORS', json.dumps(errors[:8]))

    if not result.get('ok'):
        raise AssertionError('browser evaluation failed: ' + json.dumps(result))
    r = result['out']

    assert r['controls']

    cam = r['cam']
    assert cam['spring'] and abs(cam['stiff'] - 0.2) < 0.001 and abs(cam['damp'] - 0.7) < 0.001
    assert cam['uiChecked']
    assert cam['t1x'] > cam['t0x'] + 10
    assert abs(cam['c0x'] - cam['t0x']) < 0.01
    assert cam['c1x'] > cam['c0x'] and cam['c1x'] < cam['t1x'] - 1
    assert abs(cam['nl1x'] - cam['t1x']) < 0.01
    assert abs(cam['fast1x'] - cam['t1x']) < abs(cam['c1x'] - cam['t1x'])

    limb = r['limb']
    assert limb['all'] > limb['limbs'] > 0
    assert limb['uiOff'] is False and limb['uiOn'] is True

    bloom = r['bloom']
    assert bloom['lowHalo'] > 0 and bloom['highHalo'] > 0
    assert bloom['lowHalo'] != bloom['highHalo']
    assert bloom['grayThr0'] > 0 and bloom['grayThr90'] == 0
    assert bloom['bloomOn'] and abs(bloom['thr'] - 0.45) < 0.001 and bloom['quality'] == 'high'

    sh = r['shatter']
    assert sh['woodPreset']['material'] == 'wood' and abs(sh['woodPreset']['gravity'] - 0.28) < 0.001
    assert sh['woodParts'] == 8 and sh['woodPhys']['material'] == 'wood'
    assert abs(sh['woodPhys']['gravity'] - 0.4) < 0.001 and abs(sh['woodPhys']['bounce'] - 0.2) < 0.001 and abs(sh['woodPhys']['spin'] - 2) < 0.001
    assert sh['cleared'] == 0
    assert sh['stonePreset']['material'] == 'stone' and sh['stonePreset']['pieces'] == 9
    assert sh['r0alpha'] > 0 and sh['r4alpha'] > 0 and sh['renderDiff']
    assert sh['stepDiff'] and sh['bounceDiff']

    pk = r['packed']
    assert pk['spring'] and abs(pk['stiff'] - 0.33) < 0.001 and abs(pk['damp'] - 0.66) < 0.001
    assert pk['gap'] and pk['gap']['bloom'] and abs(pk['gap']['bloomThreshold'] - 0.45) < 0.001 and pk['gap']['bloomQuality'] == 'high'
    assert pk['shatter'] and pk['shatter']['material'] == 'stone'
    assert pk['velLimbs']

    ro = r['reopened']
    assert ro['spring'] and abs(ro['stiff'] - 0.33) < 0.001 and abs(ro['damp'] - 0.66) < 0.001
    assert ro['bloom'] and abs(ro['thr'] - 0.45) < 0.001 and ro['quality'] == 'high'
    assert ro['shatter']['material'] == 'stone' and abs(ro['shatter']['gravity'] - 0.42) < 0.001
    assert ro['velLimbs']
    assert ro['ui']['camSpring'] and abs(float(ro['ui']['camStiff']) - 0.33) < 0.001
    assert ro['ui']['bloomQuality'] == 'high' and ro['ui']['shatterMat'] == 'stone'

    assert not errors, errors
    print('VFX PHYSICS PASS 2 PASSED')


if __name__ == '__main__':
    sys.exit(main())
