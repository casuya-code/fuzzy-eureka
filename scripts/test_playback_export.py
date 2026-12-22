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
            const A=window.AvaTimeline;
            const set=(id,v)=>{const el=$(id);el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))};
            const click=id=>$(id).click();
            const sleep=ms=>new Promise(r=>setTimeout(r,ms));

            out.helpers=!!(A&&A.frameAtTime&&A.rangeDuration&&A.timeOfFrame);

            // Raster tween creates timeline keys + eased motion span.
            cur.l=1; set('tn',4); set('tx',200); set('te','0'); click('tg');
            const tr=SC[si].layerTimeline[1];
            out.keys=(tr.keyframes||[]).map(k=>k.f);
            out.spans=(tr.spans||[]).map(s=>[s.from,s.to,s.kind]);
            const matrixX=props=>A.propsToMatrix(props)[4];
            out.midX=matrixX(A.sampleLayer(SC[si].layerTimeline,1,2).props);
            out.endX=matrixX(tr.keyframes.find(k=>k.f===4).props);

            // Variable-hold timing helpers (used by playback and every export path).
            const holds=[{h:1},{h:2},{h:1},{h:2}];
            out.duration=A.rangeDuration(holds,12,0,3);
            out.timeOfFrame2=A.timeOfFrame(holds,2,12,0);
            const s0=A.frameAtTime(holds,0.5/12,12,0,3);
            const s1=A.frameAtTime(holds,1.2/12,12,0,3);
            const sEnd=A.frameAtTime(holds,10,12,0,3);
            out.sample0={index:s0.index,tFloat:s0.tFloat};
            out.sample1={index:s1.index,tFloat:s1.tFloat};
            out.sampleEnd={index:sEnd.index,atEnd:sEnd.atEnd};

            // Export sampling loop parity: exactly the logic used in film/clip/fast MP4.
            const dur=A.rangeDuration(holds,12,0,3);
            const steps=Math.max(1,Math.ceil(dur*12));
            let t=0; const idxs=[];
            for(let step=0;step<steps;step++){
              const sec=Math.min(dur,step/12);
              const d=Math.min(1/12,Math.max(1/12/100,dur-sec));
              idxs.push(A.frameAtTime(holds,sec,12,0,3).index);
              t+=d;
            }
            out.exportParity={steps,totalTime:t,dur,first:idxs[0],last:idxs[idxs.length-1],
              allFrames:[0,1,2,3].every(i=>idxs.includes(i))};

            // Playback clock: fractional sampling inside a hold.
            set('rf',1); set('rt',5); set('fps',12);
            cur.f=0; click('pl'); await sleep(40);
            out.playStarted=!!playing;
            _playStartPerf=performance.now()-208; // 2.5 frames at 12fps
            tick();
            out.playCur=cur.f;
            out.playTFloat=A.frameAtTime(frames,_playStartSec+0.208,12,LO(),HI()).tFloat;
            out.playSampleX=matrixX(A.sampleLayer(SC[si].layerTimeline,1,out.playTFloat).props);
            stop();
            out.playStopped=!playing;

            // End-of-range stop (no loop).
            $('lp').checked=false; $('lp').dispatchEvent(new Event('change',{bubbles:true}));
            click('pl'); await sleep(40);
            out.play2=!!playing;
            _playStartPerf=performance.now()-2000;
            tick();
            out.endCur=cur.f; out.endHi=HI(); out.endPlaying=!!playing;
            stop();

            // Loop keeps playing and rewinds to range start.
            $('lp').checked=true; $('lp').dispatchEvent(new Event('change',{bubbles:true}));
            click('pl'); await sleep(40);
            _playStartPerf=performance.now()-2000;
            tick();
            out.loopPlaying=!!playing; out.loopCur=cur.f; out.loopLo=LO();
            stop();

            // Float-frame compositing must not break vector strokes or camera-follow rig.
            tool='vec'; vlist(cur.f,0,true).push({p:[[10,10],[30,20]]});
            click('lr');
            const rigLi=LM.findIndex(m=>m.type==='rig');
            out.rigLi=rigLi;
            UP.follow=true; UP.target=rigLi; UP.shake=false; UP.collide=false;
            const c=mk(),x=c.getContext('2d');
            try{
              for(const tf of [0.25,1.5,2.75,3.999]) camDraw(x,frames[0],bg,camAt(tf),CAPS,tf,SC[si].flashes||FLASHES);
              out.floatDraw='ok';
            }catch(e){ out.floatDraw='ERR: '+(e&&e.message||e); }
            try{ const pt=targetPos(rigLi,'hip',2.5); out.floatTarget=!!(pt&&Number.isFinite(pt.x)); }
            catch(e){ out.floatTarget='ERR: '+(e&&e.message||e); }

            // Captions must remain visible during fractional playback/export inside the frame hold.
            const caps=[{a:2,b:2,t:'CAPTION',al:'center',st:'solid',an:'',af:6}];
            const ink=()=>{const d=x.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return n};
            x.clearRect(0,0,c.width,c.height); capDraw(x,caps,2.5); out.capFloat=ink();

            // Raster camera-follow target must resolve at fractional frame time.
            frames[0].c[0]._t=[1,0,0,1,150,90];
            UP.follow=true; UP.target=0; UP.shake=false; UP.collide=false;
            const camFloat=window.__upgradeCam?window.__upgradeCam(0.5,CAM):camAt(0.5,CAM);
            out.followFloatX=camFloat&&camFloat.x;
            out.followFloatY=camFloat&&camFloat.y;
            UP.follow=false; tool='brush'; stop();
            return {ok:true,out};
          } catch(e) { return {ok:false,error:String(e),stack:e.stack,out}; }
        }""")

        browser.close()

    print(json.dumps(result.get('out', {})))
    print('ERRORS', json.dumps(errors[:8]))

    if not result.get('ok'):
        raise AssertionError('browser evaluation failed: ' + json.dumps(result))
    r = result['out']
    near = lambda a, b, tol=1e-6: abs(a - b) <= tol

    assert r['helpers']
    assert r['keys'] == [0, 4]
    assert len(r['spans']) == 1 and r['spans'][0][2] == 'motion'
    assert near(r['midX'], 100) and near(r['endX'], 200)

    assert near(r['duration'], 6 / 12)
    assert near(r['timeOfFrame2'], 3 / 12)
    assert r['sample0']['index'] == 0 and near(r['sample0']['tFloat'], 0.5)
    assert r['sample1']['index'] == 1 and r['sample1']['tFloat'] > 1
    assert r['sampleEnd']['index'] == 3 and r['sampleEnd']['atEnd']

    assert r['exportParity']['steps'] == 6
    assert near(r['exportParity']['totalTime'], r['exportParity']['dur'], 1e-3)
    assert r['exportParity']['first'] == 0 and r['exportParity']['last'] == 3
    assert r['exportParity']['allFrames']

    assert r['playStarted'] and r['playStopped']
    assert r['playCur'] == 2 and 2 < r['playTFloat'] < 3
    assert 100 < r['playSampleX'] < 200, 'playback must render an interpolated transform'
    assert r['play2'] and not r['endPlaying'] and r['endCur'] == r['endHi']
    assert r['loopPlaying'] and r['loopLo'] <= r['loopCur'] <= r['endHi'], 'loop must stay in range and keep playing'

    assert r['rigLi'] >= 0
    assert r['floatDraw'] == 'ok' and r['floatTarget'] is True
    assert r['capFloat'] > 0, 'caption should remain visible within its frame hold'
    assert near(r['followFloatX'], 630) and near(r['followFloatY'], 360), 'camera follow should track raster transform at float frame'
    assert not errors, errors
    print('PLAYBACK EXPORT PASSED')


if __name__ == '__main__':
    sys.exit(main())
