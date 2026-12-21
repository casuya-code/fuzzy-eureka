/* Studio controls: joint pins, timing, squash, camera and audio upgrades. */
const UP=window.__UP={follow:false,shake:false,collide:false,target:null,socket:'hip',on2:false,syms:[]};

function applyPins(pose){
  if(!pose||!pose.pins)return pose;
  for(const k in pose.pins){const j=pose.j[k],p=pose.pins[k];if(j&&p){j.x=p.x;j.y=p.y}}
  return pose;
}
const baseMoveRigJoint=moveRigJoint;
moveRigJoint=(pose,name,to)=>{baseMoveRigJoint(pose,name,to);return applyPins(pose)};
function pinAt(p){
  if(busy||playing||!isRig(cur.l))return false;
  const pose=getEditPose(),k=rigHit(pose,p);if(!k)return false;
  const pins=pose.pins||(pose.pins={}),on=!pins[k];
  if(on)pins[k]={x:pose.j[k].x,y:pose.j[k].y};else delete pins[k];
  commitRigPose(pose);flash((on?'Pinned ':'Unpinned ')+k);render();return true;
}
function drawPins(c,pose){
  if(!pose||!pose.pins)return;c.save();c.strokeStyle='#ffd166';c.fillStyle='#16202b';c.lineWidth=2;
  for(const k in pose.pins){const p=pose.pins[k];c.beginPath();c.arc(p.x,p.y,9,0,7);c.fill();c.stroke()}
  c.restore();
}
window.__upgradePinAt=pinAt;window.__upgradePinDraw=drawPins;window.__upgradePinsApply=applyPins;
$('cv').ondblclick=e=>{const r=$('cv').getBoundingClientRect();pinAt({x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height})};

function forRange(fn){if(pre())return;const a=LO(),b=HI();for(let i=a;i<=b;i++)fn(frames[i],i);hist=[];sync()}
function remapHold(mode,i){
  const a=LO(),t=(i-a)/Math.max(1,HI()-a);
  if(mode==='slow')return 1+Math.round(3*Math.sin(Math.PI*t));
  if(mode==='fast')return 4-Math.round(3*Math.sin(Math.PI*t));
  if(mode==='hit')return (t>.42&&t<.72)?5:1;
  return Math.max(1,Math.min(12,+$('rh').value||1));
}
$('on2').onclick=()=>{forRange(f=>f.h=2);flash('On-twos: holds set to 2')};
$('normT').onclick=()=>{forRange(f=>f.h=1);flash('Normal timing restored')};
$('slowB').onclick=()=>{forRange((f,i)=>f.h=remapHold('slow',i));flash('Slow-motion burst applied')};
$('remapGo').onclick=()=>{const m=$('remapMode').value;forRange((f,i)=>f.h=remapHold(m,i));flash('Timing remap: '+m)};
$('on2All').onchange=e=>{UP.on2=e.target.checked;if(UP.on2)frames.forEach(f=>f.h=2);hist=[];sync();flash(UP.on2?'Global on-twos on':'Global on-twos off')};

function stretchRig(v,label){
  if(!isRig(cur.l))return flash('Select a Rig layer first');
  const p=getEditPose();p.stretch=v;commitRigPose(p);flash(label);
}
$('rigSq').onclick=()=>stretchRig(.72,'Squash applied');
$('rigSt').onclick=()=>stretchRig(1.3,'Stretch applied');
$('rigScR').onclick=()=>stretchRig(1,'Stretch reset');

function upgradeCam(i,cams){
  if(!UP.follow&&!UP.shake&&!UP.collide)return null;
  const base=camAt(i,cams,true)||{x:W/2,y:H/2,z:1,a:0},out={x:base.x,y:base.y,z:base.z,a:base.a||0};
  if(UP.follow){
    const t=window.__upgradeTargetPos?window.__upgradeTargetPos(UP.target,UP.socket,i):null;
    if(t){out.x=t.x;out.y=t.y}
    else{
      let li=isRig(cur.l)?cur.l:LM.findIndex(m=>m.type==='rig'&&m.v);
      if(li>=0){const pose=rigPoseFor(i,li)||LM[li].rig;if(pose&&pose.j&&pose.j.hip){out.x=pose.j.hip.x;out.y=pose.j.hip.y}}
    }
  }
  if(UP.shake){
    const list=(SC[si]&&SC[si].flashes&&SC[si].flashes.length)?SC[si].flashes:(FLASHES||[]);
    const fl=list.find(q=>q.f===i);
    if(fl){const m=Math.max(6,Math.min(W,H)*.012);out.x+=(i%2?m:-m);out.y+=(i%3?-m/2:m/2)}
  }
  if(UP.collide){
    const e=window.__upgradeImpact?window.__upgradeImpact(i):0;
    if(e>0){const m=Math.min(48,6+e*2);out.x+=(i%2?m:-m);out.y+=(i%3?-m/2:m/2)}
  }
  return out;
}
window.__upgradeCam=upgradeCam;
$('camFollow').onchange=e=>{UP.follow=e.target.checked;sync();flash(UP.follow?'Camera follows target':'Camera follow off')};
$('shakeSync').onchange=e=>{UP.shake=e.target.checked;sync();flash(UP.shake?'Shake follows flash frames':'Flash shake off')};
$('collisionShake').onchange=e=>{UP.collide=e.target.checked;sync();flash(UP.collide?'Shake follows real collisions':'Collision shake off')};
$('camTarget').onchange=e=>{UP.target=e.target.value===''?null:+e.target.value;sync();flash('Camera target updated')};
$('camSocket').onchange=e=>{UP.socket=e.target.value||'hip';sync();flash('Camera socket: '+UP.socket)};
$('dv').oninput=()=>{const v=($('dv').value||100)/100;if(G1)G1.gain.value=v;else aud.volume=v;save()};

const wave=$('wave');
wave.onpointerdown=e=>{
  if(playing)stop();const r=wave.getBoundingClientRect(),t=((e.clientX-r.left)/Math.max(1,r.width))*frames.reduce((s,f)=>s+f.h,0)/(+$('fps').value||12);
  let acc=0;for(let i=0;i<frames.length;i++){acc+=frames[i].h/fpsValue();if(t<=acc){go(i);return}}go(frames.length-1);
};
function fpsValue(){return +$('fps').value||12}

function sceneData(){
  const d={follow:UP.follow,shake:UP.shake,collide:UP.collide,target:UP.target,socket:UP.socket,on2:UP.on2};
  if(window.__upgradeSceneData)Object.assign(d,window.__upgradeSceneData());
  if(window.__upgradeDeepSceneData)Object.assign(d,window.__upgradeDeepSceneData());
  return d;
}
window.__upgradeCommit=s=>{s.up=sceneData()};
window.__upgradeEnter=d=>{
  d=d||{};UP.follow=!!d.follow;UP.shake=!!d.shake;UP.collide=!!d.collide;
  UP.target=d.target==null||d.target===''?null:+d.target;UP.socket=d.socket||'hip';UP.on2=!!d.on2;
  if(window.__upgradeSceneEnter)window.__upgradeSceneEnter(d);
};
window.__upgradeLoad=async d=>{
  if(window.__upgradeSceneLoad)await window.__upgradeSceneLoad(d||{});
  if(window.__upgradeDeepLoad)await window.__upgradeDeepLoad(d||{});
};
window.__upgradeReset=()=>{
  UP.follow=UP.shake=UP.collide=UP.on2=false;UP.target=null;UP.socket='hip';UP.syms=[];
  if(window.__upgradeSceneReset)window.__upgradeSceneReset();
  if(window.__upgradeDeepReset)window.__upgradeDeepReset();
};
window.__upgradeHold=()=>UP.on2?2:1;
window.__upgradeSync=()=>{
  const set=(id,v)=>{const el=$(id);if(el&&el.checked!==v)el.checked=v};
  set('camFollow',UP.follow);set('shakeSync',UP.shake);set('collisionShake',UP.collide);set('on2All',UP.on2);
  if(window.__upgradeSceneSync)window.__upgradeSceneSync();
  if(window.__upgradeDeepSync)window.__upgradeDeepSync();
  if(window.__upgradeVecSync)window.__upgradeVecSync();
};
const withDeep=(m,key)=>({...(window.__upgradeSceneLM?window.__upgradeSceneLM(m):{}),...(window.__upgradeDeepLM?window.__upgradeDeepLM(m):{})});
window.__upgradeLM=m=>withDeep(m);
window.__upgradeLMData=m=>withDeep(m);
window.__upgradeDrawLayer=(...a)=>!!((window.__upgradeSceneDrawLayer&&window.__upgradeSceneDrawLayer(...a))||(window.__upgradeVecDrawLayer&&window.__upgradeVecDrawLayer(...a)));
window.__upgradeDraw=(c,f)=>{if(window.__upgradeSceneDraw)window.__upgradeSceneDraw(c,f);if(window.__upgradeDeepDraw)window.__upgradeDeepDraw(c,f);if(window.__upgradeVecDraw)window.__upgradeVecDraw(c,f)};
window.__upgradeParentOffset=(i,f,m)=>window.__upgradeSceneParentOffset?window.__upgradeSceneParentOffset(i,f,m):[0,0];
window.__upgradeCloneFrame=(f,o)=>{if(window.__upgradeVecClone)window.__upgradeVecClone(f,o);if(window.__upgradeSceneClone)window.__upgradeSceneClone(f,o)};
window.__upgradeUndo=h=>!!(window.__upgradeVecUndo&&window.__upgradeVecUndo(h));
window.__upgradeRedo=h=>!!(window.__upgradeVecRedo&&window.__upgradeVecRedo(h));
window.__upgradeRemap=(i,d)=>{if(window.__upgradeLayersRemap)window.__upgradeLayersRemap(i,d)};
window.__upgradeSwap=(a,b)=>{if(window.__upgradeLayersSwap)window.__upgradeLayersSwap(a,b)};
