let busy=false,stopF=false,SC=[{n:'Scene 1',au:''}],si=0;
function commit(){const s=SC[si];s.LM=LM;s.frames=frames;s.bg=bg;s.fps=+$('fps').value||12;s.d1=+$('d1').value||0;s.d2=+$('d2').value||0;s.d3=+$('d3').value||0;const _dv=+$('dv').value; s.dv=Number.isFinite(_dv)?_dv:100; const _mv=+$('mv').value; s.mv=Number.isFinite(_mv)?_mv:40; const _fv=+$('fv').value; s.fv=Number.isFinite(_fv)?_fv:70; s.dm=!!($('dm')&&$('dm').checked); s.mm=!!($('mm')&&$('mm').checked); s.fm=!!($('fm')&&$('fm').checked); s.afIn=Math.max(0,+($('afIn')&&$('afIn').value)||0); s.afOut=Math.max(0,+($('afOut')&&$('afOut').value)||0); s.dp=+($('dp')&&$('dp').value)||0; s.mpan=+($('mpan')&&$('mpan').value)||0; s.fp=+($('fxpan')&&$('fxpan').value)||0;s.amix=window.AvaAudioMix?window.AvaAudioMix.normAmix(window.__readAudioMix?window.__readAudioMix():s.amix):s.amix;s.cam=CAM;s.cameraTimeline=CAM;if(!s.layerTimeline||typeof s.layerTimeline!=='object')s.layerTimeline={};s.ref=REF;s.caps=CAPS;s.mouth=MS;s.fx=FX;s.flashes=FLASHES;s.tk=TK;s.interp=(typeof INTERP_MODE!=='undefined'&&INTERP_MODE==='stepped')?'stepped':'smooth';if(window.__upgradeCommit)window.__upgradeCommit(s)}
function pack(){commit();return{v:2,tlv:1,si,w:W,h:H,poses:POSES,flashes:SC[si]?SC[si].flashes||[]:[],props:PROPS.map(p=>({n:p.n,u:p.c.toDataURL()})),scenes:SC.map(s=>({n:s.n,LM:s.LM.map(m=>({n:m.n,v:m.v,o:m.o,s:!!m.s,lock:!!m.lock,solo:!!m.solo,guide:!!m.guide,maskRole:!!m.maskRole,type:m.type||'raster',open:m.open!==false,blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,glow:m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',rig:m.rig||null,sc:m.sc?m.sc.toDataURL():'',...(m.symId?{symId:m.symId,symX:+m.symX||0,symY:+m.symY||0,symZ:+m.symZ||1,symA:+m.symA||0,symRate:+m.symRate||1,symOff:+m.symOff||0,symOp:(m.symOp==null?1:+m.symOp),symLoop:m.symLoop||'loop'}:{}),...(m.group!=null?{group:m.group}:{}),...(window.__upgradeLM?window.__upgradeLM(m):{})})),bg:s.bg,fps:s.fps,d1:s.d1||0,d2:s.d2||0,d3:s.d3||0,dv:s.dv==null?100:s.dv,mv:s.mv==null?40:s.mv,fv:s.fv==null?70:s.fv,dm:!!s.dm,mm:!!s.mm,fm:!!s.fm,afIn:+s.afIn||0,afOut:+s.afOut||0,dp:+s.dp||0,mpan:+s.mpan||0,fp:+s.fp||0,amix:(window.AvaAudioMix?window.AvaAudioMix.normAmix(s.amix):(s.amix||null)),up:s.up||null,interp:s.interp||'smooth',au:'',auD:s.auD||'',au2:'',au2D:s.au2D||'',au3:'',au3D:s.au3D||'',cam:s.cam||[],cameraTimeline:Array.isArray(s.cameraTimeline)?s.cameraTimeline:(s.cam||[]),layerTimeline:s.layerTimeline||{},caps:s.caps||[],flashes:s.flashes||[],tk:s.tk||{},fx:(s.fx||[]).map(c=>({n:c.n,f:c.f,v:c.v,d:c.d||'',dur:fxDuration(c)})),mouth:(s.mouth||[]).map(c=>c?c.toDataURL():''),ref:s.ref?s.ref.toDataURL():'',frames:s.frames.map(f=>({h:f.h,c:f.c.map(c=>c.toDataURL()),t:f.c.map(c=>c._t||null),rig:f.rig||{},v:f.v||{},...(f.label?{label:String(f.label)}:{}),...(f.comment?{comment:String(f.comment)}:{}),...(f.labelColor?{labelColor:String(f.labelColor)}:{})}))}))}}
const yieldTask=()=>new Promise(r=>setTimeout(r,0));
/* Same payload as pack(), but yields between PNG encodes so autosave never blocks a click. */
async function packAsync(){
  commit();
  const props=[];let n=0;
  for(const p of PROPS){props.push({n:p.n,u:p.c.toDataURL()});if((++n%3)===0)await yieldTask()}
  const scenes=[];
  for(const s of SC){
    const LMdata=s.LM.map(m=>({n:m.n,v:m.v,o:m.o,s:!!m.s,lock:!!m.lock,solo:!!m.solo,guide:!!m.guide,maskRole:!!m.maskRole,type:m.type||'raster',open:m.open!==false,blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,glow:m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',rig:m.rig||null,sc:m.sc?m.sc.toDataURL():'',...(m.symId?{symId:m.symId,symX:+m.symX||0,symY:+m.symY||0,symZ:+m.symZ||1,symA:+m.symA||0,symRate:+m.symRate||1,symOff:+m.symOff||0,symOp:(m.symOp==null?1:+m.symOp),symLoop:m.symLoop||'loop'}:{}),...(m.group!=null?{group:m.group}:{}),...(window.__upgradeLM?window.__upgradeLM(m):{})}));
    const mouth=(s.mouth||[]).map(c=>c?c.toDataURL():'');
    const ref=s.ref?s.ref.toDataURL():'';
    const frames=[];
    for(const f of s.frames){
      const cs=[];for(const c of f.c){cs.push(c.toDataURL());if((++n%3)===0)await yieldTask()}
      frames.push({h:f.h,c:cs,t:f.c.map(c=>c._t||null),rig:f.rig||{},v:f.v||{},...(f.label?{label:String(f.label)}:{}),...(f.comment?{comment:String(f.comment)}:{}),...(f.labelColor?{labelColor:String(f.labelColor)}:{})});
    }
    scenes.push({n:s.n,LM:LMdata,bg:s.bg,fps:s.fps,d1:s.d1||0,d2:s.d2||0,d3:s.d3||0,dv:s.dv==null?100:s.dv,mv:s.mv==null?40:s.mv,fv:s.fv==null?70:s.fv,dm:!!s.dm,mm:!!s.mm,fm:!!s.fm,afIn:+s.afIn||0,afOut:+s.afOut||0,dp:+s.dp||0,mpan:+s.mpan||0,fp:+s.fp||0,amix:(window.AvaAudioMix?window.AvaAudioMix.normAmix(s.amix):(s.amix||null)),up:s.up||null,interp:s.interp||'smooth',au:'',auD:s.auD||'',au2:'',au2D:s.au2D||'',au3:'',au3D:s.au3D||'',cam:s.cam||[],cameraTimeline:Array.isArray(s.cameraTimeline)?s.cameraTimeline:(s.cam||[]),layerTimeline:s.layerTimeline||{},caps:s.caps||[],flashes:s.flashes||[],tk:s.tk||{},fx:(s.fx||[]).map(c=>({n:c.n,f:c.f,v:c.v,d:c.d||'',dur:fxDuration(c)})),mouth,ref,frames});
    await yieldTask();
  }
  return {v:2,tlv:1,si,w:W,h:H,poses:POSES,flashes:SC[si]?SC[si].flashes||[]:[],props,scenes};
}
function fxDuration(c){
  if(!c) return 0;
  const saved=+c.dur;
  if(saved>0&&saved<3600) return saved;
  const decoded=c.b&&+c.b.duration;
  if(decoded>0) return decoded;
  const d=c.d;
  if(typeof d!=='string'||!/^data:audio\//.test(d)) return 0;
  try{
    const comma=d.indexOf(','); if(comma<0) return 0;
    const body=d.slice(comma+1);
    const head=atob(body.slice(0,4096));
    const bytes=new Uint8Array(head.length);
    for(let i=0;i<head.length;i++)bytes[i]=head.charCodeAt(i);
    const view=new DataView(bytes.buffer);
    const tag=o=>String.fromCharCode(bytes[o],bytes[o+1],bytes[o+2],bytes[o+3]);
    let byteRate=0,dataAt=0,dataBytes=0,off=12;
    while(off+8<=bytes.length){
      const id=tag(off),size=view.getUint32(off+4,true),p=off+8;
      if(id==='fmt '&&p+16<=bytes.length)byteRate=view.getUint32(p+8,true);
      if(id==='data'){dataAt=p;dataBytes=size;break}
      off=p+size+(size%2);
    }
    if(!byteRate)return 0;
    const total=Math.floor(body.length*3/4)-((body.match(/=+$/)||[''])[0].length);
    return (dataBytes||Math.max(0,total-dataAt))/byteRate||0;
  }catch(e){return 0}
}
const img=u=>new Promise(res=>{const c=mk();if(!u){res(c);return}const i=new Image();i.onload=()=>{try{c.width=i.naturalWidth||c.width;c.height=i.naturalHeight||c.height;c.getContext('2d').drawImage(i,0,0)}catch(e){}res(c)};i.onerror=()=>res(c);i.src=u});
/* Pose-reference import helpers: derive missing walk-cycle phases from a defined walk_1_* contact pose. */
function _poseClone(p){return JSON.parse(JSON.stringify(p))}
function _swapRigSides(p){
  const q=_poseClone(p),j=q.j||{};
  for(const pair of [['lSh','rSh'],['lEl','rEl'],['lHa','rHa'],['lKn','rKn'],['lFo','rFo']]){
    const a=pair[0],b=pair[1];
    if(j[a]&&j[b]){const tx=j[a].x,ty=j[a].y;j[a].x=j[b].x;j[a].y=j[b].y;j[b].x=tx;j[b].y=ty}
  }
  if(q.pole){const po=q.pole,t={lEl:po.lEl,rEl:po.rEl,lKn:po.lKn,rKn:po.rKn};po.lEl=t.rEl;po.rEl=t.lEl;po.lKn=t.rKn;po.rKn=t.lKn}
  return q;
}
function _lerpRigPose(a,b,t){
  const q=_poseClone(a),j=q.j||{},aj=a.j||{},bj=b.j||{};
  for(const k in j)if(aj[k]&&bj[k]){j[k].x=aj[k].x+(bj[k].x-aj[k].x)*t;j[k].y=aj[k].y+(bj[k].y-aj[k].y)*t}
  return q;
}
function _shiftRigBody(q,dy){
  if(!dy||!q.j)return q;
  for(const k in q.j)if(k!=='lFo'&&k!=='rFo')q.j[k].y+=dy;
  return q;
}
function _synthesizeWalkPose(name,base){
  if(!base||!base.j)return null;
  const m=/^walk[_-]?(\d+)/i.exec(String(name||''));
  if(!m)return null;
  const n=+m[1];
  if(!(n>=1&&n<=8))return null;
  const A=_poseClone(base),B=_swapRigSides(A),s=Math.min(W,H)*0.18;
  if(n===1)return A;
  if(n===5)return B;
  const phase=(idx)=>{ // idx 2=down, 3=passing, 4=up within a half-cycle (contact A -> contact B)
    const t=idx===2?0.25:(idx===3?0.5:0.75);
    const q=_lerpRigPose(A,B,t),j=q.j;
    if(!j)return q;
    if(idx===2){
      _shiftRigBody(q,-0.065*s);
      if(j.lFo)j.lFo.y-=0.07*s;            // trailing foot peels off
      if(j.rKn)j.rKn.x+=0.035*s;           // support knee flexes
      if(j.lKn)j.lKn.y-=0.02*s;
    }else if(idx===3){
      _shiftRigBody(q,0.015*s);
      if(j.lKn){j.lKn.x+=0.12*s;j.lKn.y-=0.10*s}   // swing knee lifts
      if(j.lFo){j.lFo.x+=0.02*s;j.lFo.y-=0.30*s}   // swing foot clears ground
    }else{
      _shiftRigBody(q,0.055*s);
      if(j.rFo)j.rFo.y-=0.10*s;            // rear foot pushes off
      if(j.rKn)j.rKn.y-=0.02*s;
    }
    return q;
  };
  if(n>=2&&n<=4)return phase(n);
  return _swapRigSides(phase(n-4));
}
/* External rig-spec JSON renderer (canvas/joints/render_order schema). */
function _specPath(c,pts){
  if(!pts||!pts.length)return;
  c.beginPath();
  c.moveTo(pts[0].x,pts[0].y);
  if(pts.length===2){c.lineTo(pts[1].x,pts[1].y);return}
  for(let i=0;i<pts.length-1;i++){
    const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
    const c1x=p1.x+(p2.x-p0.x)/6,c1y=p1.y+(p2.y-p0.y)/6;
    const c2x=p2.x-(p3.x-p1.x)/6,c2y=p2.y-(p3.y-p1.y)/6;
    c.bezierCurveTo(c1x,c1y,c2x,c2y,p2.x,p2.y);
  }
}
function _hexToRgb(h){h=String(h||'').replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');const n=parseInt(h,16);if(!Number.isFinite(n))return [255,85,0];return [(n>>16)&255,(n>>8)&255,n&255]}
function _rigSpecParts(spec){
  const raw=Array.isArray(spec&&spec.render_order)?spec.render_order:[];
  return raw.map(p=>typeof p==='string'?{part:p}:p).filter(p=>p&&typeof p==='object');
}
function _rigSpecFlat(spec){return !!(spec&&spec.canvas&&(spec.canvas.flat===true||spec.canvas.atmosphere===false))}
function _rigSpecBgCanvas(spec,cw,ch){
  const art=document.createElement('canvas');art.width=cw;art.height=ch;
  const c=art.getContext('2d');
  const bg=((spec&&spec.canvas&&spec.canvas.background_hex)||'#14181D');
  c.fillStyle=bg;c.fillRect(0,0,cw,ch);
  if(_rigSpecFlat(spec))return art;
  // Soft studio backdrop. Keeps the JSON background as the base color.
  const vg=c.createLinearGradient(0,0,0,ch);
  vg.addColorStop(0,'rgba(0,0,0,0.24)');vg.addColorStop(0.42,'rgba(0,0,0,0)');vg.addColorStop(0.68,'rgba(255,255,255,0.018)');vg.addColorStop(1,'rgba(185,210,235,0.055)');
  c.fillStyle=vg;c.fillRect(0,0,cw,ch);
  const sp=c.createRadialGradient(cw*0.5,ch*0.43,0,cw*0.5,ch*0.43,Math.max(cw,ch)*0.66);
  sp.addColorStop(0,'rgba(125,165,195,0.13)');sp.addColorStop(0.55,'rgba(125,165,195,0.035)');sp.addColorStop(1,'rgba(0,0,0,0.30)');
  c.fillStyle=sp;c.fillRect(0,0,cw,ch);
  return art;
}
/* Contact shadow + warm floor reflection. Works in canvas coords (static art) or local sprite coords (animation). */
function _rigSpecFloor(c,spec,J,cw,ch){
  if(_rigSpecFlat(spec))return;
  const st=(spec&&spec.style)||{};
  const footPts=['foot_l','foot_r','ankle_l','ankle_r'].map(k=>J[k]).filter(p=>p&&Number.isFinite(+p.x)&&Number.isFinite(+p.y));
  const floorY=footPts.length?Math.max(...footPts.map(p=>+p.y)):ch*0.86;
  const footCx=footPts.length?footPts.reduce((s,p)=>s+(+p.x),0)/footPts.length:cw*0.5;
  const rgb=_hexToRgb(st.color_hex||'#FF5500');
  const cs=(st.contact_shadow&&typeof st.contact_shadow==='object')?st.contact_shadow:null;
  if(cs&&cs.enabled!==false){
    // explicit contact shadow from style.contact_shadow
    const spread=footPts.length?(Math.max(...footPts.map(p=>+p.x))-Math.min(...footPts.map(p=>+p.x))):0;
    const maxRx=+cs.max_rx||64,ry=+cs.ry||11;
    const rx=Math.max(20,Math.min(maxRx,maxRx*0.62+spread*0.35));
    c.save();
    c.translate(footCx,floorY+2);
    c.fillStyle=cs.color||'rgba(18,22,16,0.42)';
    c.beginPath();c.ellipse(0,0,rx,ry,0,0,Math.PI*2);c.fill();
    c.globalAlpha=0.45;c.beginPath();c.ellipse(0,ry*0.15,rx*1.35,ry*1.5,0,0,Math.PI*2);c.fill();
    c.restore();
    return;
  }
  const rad=Math.max(cw*0.30,60),ref=Math.max(cw*0.42,84);
  c.save();
  // contact shadow under the feet
  c.translate(footCx,floorY+Math.max(2,cw*0.007));c.scale(1,0.16);
  let g=c.createRadialGradient(0,0,0,0,0,rad);
  g.addColorStop(0,'rgba(0,0,0,0.55)');g.addColorStop(0.55,'rgba(0,0,0,0.22)');g.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=g;c.beginPath();c.arc(0,0,rad,0,Math.PI*2);c.fill();
  c.restore();
  // soft warm floor reflection
  c.save();
  c.globalCompositeOperation='lighter';
  c.translate(footCx,floorY+Math.max(ch*0.055,10));c.scale(1,0.22);
  g=c.createRadialGradient(0,0,0,0,0,ref);
  g.addColorStop(0,`rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.20)`);g.addColorStop(0.45,`rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.08)`);g.addColorStop(1,`rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  c.fillStyle=g;c.beginPath();c.arc(0,0,ref,0,Math.PI*2);c.fill();
  c.restore();
}
function _rigSpecRR(c,x,y,w,h,r){
  r=Math.max(0,Math.min(Math.abs(w)/2,Math.abs(h)/2,+r||0));
  c.beginPath();
  c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.arcTo(x+w,y,x+w,y+r,r);c.lineTo(x+w,y+h-r);c.arcTo(x+w,y+h,x+w-r,y+h,r);
  c.lineTo(x+r,y+h);c.arcTo(x,y+h,x,y+h-r,r);c.lineTo(x,y+r);c.arcTo(x,y,x+r,y,r);c.closePath();
}
function _rigSpecPhoneProp(spec){
  const list=Array.isArray(spec&&spec.props)?spec.props:[];
  for(const p of list){if(!p||typeof p!=='object')continue;if(String(p.id||'').toLowerCase()==='smartphone'||p.type==='rounded_rect'||p.prop_stand)return p}
  return null;
}
function _rigSpecAttachEvent(phone,frame){
  const evs=Array.isArray(phone&&phone.socket_events)?phone.socket_events:[];
  let hit=null;
  for(const e of evs){if(!e||typeof e!=='object')continue;if(String(e.action||'attach').toLowerCase()!=='attach')continue;if((+e.frame||0)<=frame+1e-6){if(!hit||(+e.frame||0)>=(+hit.frame||0))hit=e}}
  return hit;
}
function _rigSpecDrawPhone(c,p,x,y,rotDeg){
  const w=+p.width||20,h=+p.height||36,r=+p.corner_radius||4;
  c.save();c.translate(x,y);c.rotate((+rotDeg||0)*Math.PI/180);
  if(p.screen_glow){c.shadowColor=p.screen_glow;c.shadowBlur=14}
  c.fillStyle=p.fill_hex||'#222933';_rigSpecRR(c,-w/2,-h/2,w,h,r);c.fill();
  c.shadowColor='transparent';c.shadowBlur=0;
  c.strokeStyle=p.stroke_hex||'#00E5FF';c.lineWidth=+p.stroke_width||2.5;c.lineJoin='round';_rigSpecRR(c,-w/2,-h/2,w,h,r);c.stroke();
  c.restore();
}
/* World-space props drawn behind the character: desk stand + unattached phone. */
function _rigSpecPropsWorld(target,anim,f){
  const ph=_rigSpecPhoneProp(anim.spec);if(!ph)return;
  const st=ph.prop_stand;
  if(st&&typeof st==='object'){
    const x=+st.x||0,y=+st.y||0,w=+st.width||60,h=+st.height||60;
    target.save();
    target.fillStyle=st.fill_hex||'#1E242D';_rigSpecRR(target,x,y,w,h,+st.corner_radius||4);target.fill();
    target.strokeStyle=st.stroke_hex||'rgba(255,255,255,0.07)';target.lineWidth=1.5;_rigSpecRR(target,x,y,w,h,+st.corner_radius||4);target.stroke();
    target.restore();
  }
  if(!_rigSpecAttachEvent(ph,f)){
    const w=ph.initial_world_pos||{x:anim.cw*0.8,y:anim.groundY-40,rotation_deg:0};
    _rigSpecDrawPhone(target,ph,+w.x||0,+w.y||0,+w.rotation_deg||0);
  }
}
function _rigSpecFigure(c,spec,J,anim,phase){
  const st=(spec&&spec.style)||{},order=_rigSpecParts(spec);
  const baseColor=st.color_hex||'#FF5500',bg=((spec&&spec.canvas&&spec.canvas.background_hex)||'#14181D');
  c.lineCap=st.line_cap||'round';c.lineJoin=st.line_join||'round';
  for(const part of order){
    const pname=String(part.part||'');
    // world-space props are drawn separately (behind the character)
    if(/^prop_stand$/i.test(pname)||part.type==='desk_block')continue;
    if(/smartphone/i.test(pname)){
      if(anim&&typeof phase==='number'){
        const phBase=_rigSpecPhoneProp(spec),ev=phBase&&_rigSpecAttachEvent(phBase,phase);
        if(ev){const ph=_rigSpecPhoneAt(phBase,phase),j=J[ev.target_joint||'hand_l'];if(j&&Number.isFinite(+j.x)&&Number.isFinite(+j.y)){const off=ev.offset||{};_rigSpecDrawPhone(c,ph,+j.x+(+off.x||0),+j.y+(+off.y||0),ev.rotation_deg!=null?+ev.rotation_deg:+((ph.initial_world_pos&&ph.initial_world_pos.rotation_deg)||0))}}
      }
      continue;
    }
    const cut=/_cutout$/i.test(pname);
    const isHead=pname==='head'||part.joint==='head'||(!!part.joint&&!Array.isArray(part.joints));
    const isTorso=/torso|spine/i.test(pname);
    const width=+part.width||(cut?+st.overlap_cutout_width:(isHead?+st.head_stroke_width:(isTorso?+st.torso_stroke_width:+st.limb_stroke_width)))||(+st.torso_stroke_width||48);
    const color=part.color||(cut?(st.overlap_cutout_color||bg):baseColor);
    const ow=(!cut&&st.outline_hex)?Math.max(0,+st.outline_width||0):0;
    c.save();
    c.strokeStyle=color;c.fillStyle=color;c.lineWidth=width;
    c.lineCap=part.line_cap||st.line_cap||'round';c.lineJoin=part.line_join||st.line_join||'round';
    if(typeof part.opacity==='number')c.globalAlpha=Math.max(0,Math.min(1,part.opacity));
    if(!cut){
      c.shadowColor=st.glow_color||'rgba(255,85,0,0.55)';
      c.shadowBlur=(st.glow_blur==null?12:+st.glow_blur);
    }else{
      c.shadowColor='transparent';c.shadowBlur=0;
    }
    if(isHead){
      const p=J[part.joint||'head'];if(p&&Number.isFinite(+p.x)&&Number.isFinite(+p.y)){
        const r=+part.radius||+st.head_radius||100,ring=st.head_type==='hollow_ring'||st.head_type==='ring'||!st.head_type;
        const hw=ring?(+part.width||+st.head_stroke_width||width):0;
        if(ow>0&&ring){
          c.save();c.shadowColor='transparent';c.shadowBlur=0;c.strokeStyle=st.outline_hex;c.lineWidth=hw+ow*2;
          c.beginPath();c.arc(+p.x,+p.y,r,0,Math.PI*2);c.stroke();c.restore();
        }
        c.beginPath();c.arc(+p.x,+p.y,r,0,Math.PI*2);
        if(ring){c.lineWidth=hw;c.stroke()}else{c.fill()}
      }
    }else{
      // render_order string entries (e.g. "leg_r", "arm_l_cutout") imply the joint chain from their name
      const base=pname.replace(/_cutout$/i,'').toLowerCase();
      const implied={leg_r:['hip_r','knee_r','ankle_r','foot_r'],leg_l:['hip_l','knee_l','ankle_l','foot_l'],arm_r:['shoulder_r','elbow_r','hand_r'],arm_l:['shoulder_l','elbow_l','hand_l'],torso:['hip','chest','neck'],spine:['hip','chest','neck']}[base];
      const ids=Array.isArray(part.joints)?part.joints:(implied||[]);
      const pts=ids.map(k=>J[k]).filter(p=>p&&Number.isFinite(+p.x)&&Number.isFinite(+p.y));
      if(pts.length>=2){
        if(ow>0){c.save();c.shadowColor='transparent';c.shadowBlur=0;c.strokeStyle=st.outline_hex;c.lineWidth=width+ow*2;_specPath(c,pts);c.stroke();c.restore()}
        _specPath(c,pts);c.stroke();
      }
    }
    c.restore();
  }
}
function drawRigSpecArt(spec,cw,ch){
  const art=_rigSpecBgCanvas(spec,cw,ch),c=art.getContext('2d');
  const J=(spec&&spec.joints)||{};
  _rigSpecFloor(c,spec,J,cw,ch);
  _rigSpecFigure(c,spec,J);
  return art;
}
/* ---- Animated walk keyframe spec (local_walk_cycle_keyframes_24f + walk_mechanics + playback_formula) ---- */
function _rigSpecKeyJoints(k){
  const out={};
  for(const key in k){const v=k[key];if(v&&typeof v==='object'&&Number.isFinite(+v.x)&&Number.isFinite(+v.y))out[key]={x:+v.x,y:+v.y}}
  return out;
}
/* ---- Environment, camera, props-state helpers for animated rig specs ---- */
function _rigSpecRng(seed){let s=(seed>>>0)||1;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
function _rigSpecBezierEase(x1,y1,x2,y2){
  const bez=(t)=>3*(1-t)*(1-t)*t*x1+3*(1-t)*t*t*x2+t*t*t;
  const bezy=(t)=>3*(1-t)*(1-t)*t*y1+3*(1-t)*t*t*y2+t*t*t;
  return (u)=>{if(u<=0)return 0;if(u>=1)return 1;let lo=0,hi=1,t=u;for(let i=0;i<18;i++){const x=bez(t);if(x<u)lo=t;else hi=t;t=(lo+hi)/2}return bezy(t)};
}
function _rigSpecPhoneAt(phone,frame){
  let p=phone;
  const evs=Array.isArray(phone&&phone.socket_events)?phone.socket_events:[];
  for(const e of evs){
    if(!e||typeof e!=='object')continue;
    if(String(e.action||'').toLowerCase()!=='screen_state')continue;
    if((+e.frame||0)>frame+1e-6)continue;
    if(p===phone)p=Object.assign({},phone);
    if(e.stroke_hex)p.stroke_hex=e.stroke_hex;
    if(e.screen_glow)p.screen_glow=e.screen_glow;
    if(e.fill_hex)p.fill_hex=e.fill_hex;
  }
  return p;
}
function _rigSpecConifer(c,x,gy,h,color){
  c.fillStyle=color;
  const tiers=4;
  for(let k=0;k<tiers;k++){
    const ky=gy-h+h*(0.02+0.19*k),w=h*(0.20+0.14*k),th=h*0.34;
    c.beginPath();c.moveTo(x,ky-th*0.35);c.lineTo(x+w/2,ky+th*0.65);c.lineTo(x-w/2,ky+th*0.65);c.closePath();c.fill();
  }
  c.fillRect(x-Math.max(2,h*0.035),gy-h*0.55,Math.max(4,h*0.07),h*0.55+h*0.02);
}
function _rigSpecDrawTree(c,t,layer){
  const gy=Number.isFinite(+layer.ground_y)?+layer.ground_y:620;
  const x=+t.world_x||0,tw=Math.max(4,+t.trunk_w||24),h=Math.max(40,+t.height||400);
  const species=String(t.species||'oak').toLowerCase();
  const topY=gy-h,bark=t.bark_hex||'#5C4430',canopy=t.canopy_hex||'#6D7A47';
  const baseHalf=tw/2,topHalf=Math.max(2,tw*0.24);
  c.save();
  c.fillStyle=bark;
  c.beginPath();
  c.moveTo(x-baseHalf,gy);
  c.quadraticCurveTo(x-baseHalf*0.72,gy-h*0.38,x-topHalf,topY+h*0.16);
  c.lineTo(x+topHalf,topY+h*0.16);
  c.quadraticCurveTo(x+baseHalf*0.72,gy-h*0.38,x+baseHalf,gy);
  c.closePath();c.fill();
  c.beginPath();c.ellipse(x,gy-3,baseHalf*1.5,Math.max(4,tw*0.24),0,Math.PI,Math.PI*2);c.fill();
  c.lineCap='round';
  if(species==='birch'){
    c.strokeStyle='rgba(38,42,36,0.55)';c.lineWidth=Math.max(2,tw*0.16);
    for(let k=0;k<11;k++){const yy=gy-h*(0.07+0.5*k/11),w=baseHalf*(1-0.62*k/11)*0.75;c.beginPath();c.moveTo(x-w*0.8,yy);c.lineTo(x+w*0.45,yy+tw*0.09);c.stroke()}
  }else{
    c.strokeStyle='rgba(0,0,0,0.16)';c.lineWidth=Math.max(1,tw*0.09);
    for(let k=0;k<6;k++){const yy=gy-h*(0.1+0.48*k/6);c.beginPath();c.moveTo(x+(k%2?-1:1)*baseHalf*0.36,yy);c.lineTo(x+(k%2?-1:1)*baseHalf*0.16,yy-h*0.055);c.stroke()}
  }
  if(species==='pine'){
    const tiers=5,baseW=Math.max(tw*3.4,Math.min(200,h*0.37));
    c.fillStyle=canopy;
    for(let k=0;k<tiers;k++){
      const ky=topY+h*(0.03+0.125*k),w=baseW*(0.26+0.18*k),th=h*0.20;
      c.beginPath();c.moveTo(x,ky-th*0.38);c.lineTo(x+w/2,ky+th*0.62);c.lineTo(x-w/2,ky+th*0.62);c.closePath();c.fill();
    }
    c.fillStyle='rgba(0,0,0,0.14)';
    for(let k=0;k<tiers;k++){
      const ky=topY+h*(0.03+0.125*k),w=baseW*(0.26+0.18*k),th=h*0.20;
      c.beginPath();c.moveTo(x,ky+th*0.3);c.lineTo(x+w*0.5,ky+th*0.62);c.lineTo(x+w*0.1,ky+th*0.62);c.closePath();c.fill();
    }
  }else{
    const isBirch=species==='birch';
    const cy=topY+h*0.08,R=Math.max(tw*2.2,Math.min(isBirch?96:158,h*0.27));
    const blobs=isBirch?[[0,0.12,0.95],[-0.55,0.4,0.72],[0.55,0.32,0.75],[0.1,0.58,0.8],[-0.32,-0.18,0.62],[0.36,-0.12,0.6]]:[[0,0,1],[-0.62,0.18,0.78],[0.62,0.2,0.8],[-0.3,0.52,0.85],[0.36,0.55,0.82],[0,0.4,0.95]];
    c.fillStyle=canopy;
    for(const b of blobs){c.beginPath();c.arc(x+b[0]*R,cy+b[1]*R*0.9,R*b[2],0,Math.PI*2);c.fill()}
    c.fillStyle='rgba(0,0,0,0.15)';
    for(const b of blobs.slice(1,4)){c.beginPath();c.arc(x+b[0]*R*1.05,cy+b[1]*R+R*0.26,R*b[2]*0.55,0,Math.PI*2);c.fill()}
    c.fillStyle='rgba(255,225,160,0.15)';
    for(const b of blobs.slice(0,3)){c.beginPath();c.arc(x+b[0]*R-R*0.25,cy+b[1]*R-R*0.3,R*b[2]*0.42,0,Math.PI*2);c.fill()}
  }
  c.restore();
}
function _rigSpecEnvBuild(anim){
  const spec=anim.spec,env=(spec.environment&&typeof spec.environment==='object')?spec.environment:null;
  const cw=anim.cw,ch=anim.ch;
  const out={hasEnv:false,layers:{},sky:null,vig:null,particles:null,birds:null};
  anim.env=out;
  if(!env)return out;
  const layerList=Array.isArray(env.layers)?env.layers:[];
  out.hasEnv=!!((env.sky&&Array.isArray(env.sky.stops))||layerList.length||env.flying_birds||env.ambient_particles);
  if(!out.hasEnv)return out;
  out.order=_rigSpecParts(spec).map(p=>String(p.part||''));
  // sky gradient + sun rays
  const sky=document.createElement('canvas');sky.width=cw;sky.height=ch;
  {
    const c=sky.getContext('2d');
    c.fillStyle=(spec.canvas&&spec.canvas.background_hex)||'#14181D';c.fillRect(0,0,cw,ch);
    const stops=(env.sky&&Array.isArray(env.sky.stops))?env.sky.stops:null;
    if(stops&&stops.length){
      const g=c.createLinearGradient(0,0,0,ch);
      for(const s of stops){if(!s)continue;g.addColorStop(Math.max(0,Math.min(1,+s.offset||0)),s.color||'#000')}
      c.fillStyle=g;c.fillRect(0,0,cw,ch);
    }
    const rays=env.sky&&env.sky.sun_rays;
    if(rays&&rays.enabled!==false){
      const ox=+((rays.origin&&rays.origin.x))||cw*0.72,oy=+((rays.origin&&rays.origin.y))||90;
      const cnt=Math.max(1,+rays.beam_count||5),ang=+rays.angle_deg||30,spr=+rays.spread_deg||30;
      const col=rays.color||'rgba(255,224,158,0.14)';
      c.save();c.globalCompositeOperation='lighter';
      // soft sun bloom
      const bloom=c.createRadialGradient(ox,oy,0,ox,oy,Math.max(150,cw*0.30));
      bloom.addColorStop(0,'rgba(255,238,196,0.46)');bloom.addColorStop(0.35,'rgba(255,222,156,0.16)');bloom.addColorStop(1,'rgba(255,222,156,0)');
      c.fillStyle=bloom;c.beginPath();c.arc(ox,oy,Math.max(150,cw*0.30),0,Math.PI*2);c.fill();
      for(let i=0;i<cnt;i++){
        const frac=cnt>1?i/(cnt-1):0.5;
        const a=(ang-spr/2+spr*frac)*Math.PI/180;
        const half=(spr/Math.max(1,cnt))*0.44*Math.PI/180;
        const len=Math.max(cw,ch)*1.5;
        const ex=ox+Math.cos(a)*len,ey=oy+Math.sin(a)*len;
        const g2=c.createLinearGradient(ox,oy,ex,ey);
        g2.addColorStop(0,col);g2.addColorStop(0.5,'rgba(255,228,170,0.055)');g2.addColorStop(1,'rgba(255,228,170,0)');
        c.fillStyle=g2;
        c.beginPath();c.moveTo(ox,oy);
        c.lineTo(ox+Math.cos(a-half)*len,oy+Math.sin(a-half)*len);
        c.lineTo(ox+Math.cos(a+half)*len,oy+Math.sin(a+half)*len);
        c.closePath();c.fill();
      }
      c.restore();
    }
  }
  out.sky=sky;
  // vignette (camera config)
  const vg=spec.canvas&&spec.canvas.camera&&spec.canvas.camera.vignette;
  if(vg&&vg.enabled!==false){
    const v=document.createElement('canvas');v.width=cw;v.height=ch;
    const c=v.getContext('2d');
    const maxR=Math.hypot(cw/2,ch/2);
    const r0=Math.max(0,Math.min(1,+vg.inner_radius_ratio||0.42));
    const r1=Math.max(r0+0.02,Math.min(1.4,+vg.outer_radius_ratio||0.96));
    const col=vg.color||'rgba(10,13,18,0.52)';
    const g=c.createRadialGradient(cw/2,ch/2,maxR*r0,cw/2,ch/2,maxR*r1);
    g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(0.65,col.replace(/rgba?\(([^)]+)\)/,(m,inner)=>{const p=inner.split(',');const a=p.length>3?+p[3]:1;return `rgba(${p[0]},${p[1]},${p[2]},${(a*0.55).toFixed(3)})`}));g.addColorStop(1,col);
    c.fillStyle=g;c.fillRect(0,0,cw,ch);
    out.vig=v;
  }
  // environment layers
  for(const L of layerList){
    if(!L||typeof L!=='object')continue;
    const id=String(L.id||'');if(!id)continue;
    const parallax=Number.isFinite(+L.parallax)?+L.parallax:1;
    let maxX=cw+500;
    if(Array.isArray(L.ridge_points))for(const pt of L.ridge_points)if(pt&&+pt[0]>maxX)maxX=+pt[0];
    if(Array.isArray(L.trees))for(const t of L.trees)if(t&&+t.world_x>maxX)maxX=+t.world_x;
    if(Array.isArray(L.rocks_and_twigs))for(const r of L.rocks_and_twigs)if(r&&+r.world_x>maxX)maxX=+r.world_x;
    const lw=Math.ceil(maxX+500);
    const cv=document.createElement('canvas');cv.width=lw;cv.height=ch;
    const c=cv.getContext('2d');
    if(Array.isArray(L.ridge_points)&&L.ridge_points.length){
      // distant mountain ridge silhouette
      c.beginPath();c.moveTo(0,ch);
      for(const pt of L.ridge_points){if(!pt)continue;c.lineTo(+pt[0]||0,+pt[1]||0)}
      c.lineTo(lw,ch);c.closePath();
      const g=c.createLinearGradient(0,400,0,ch);
      g.addColorStop(0,L.fill_hex||'#6E736D');g.addColorStop(1,'#5d625d');
      c.fillStyle=g;c.fill();
      // atmospheric haze toward base
      const hz=c.createLinearGradient(0,+L.y_base||465,0,ch);
      hz.addColorStop(0,'rgba(243,201,139,0.0)');hz.addColorStop(0.35,'rgba(243,201,139,0.16)');hz.addColorStop(1,'rgba(74,93,104,0.20)');
      c.fillStyle=hz;c.fillRect(0,Math.min(+L.y_base||465,ch),lw,ch);
    }else if(L.tree_count!=null&&(+L.tree_count>0)){
      // far conifer ridge
      const gy=+L.y_base||540,col=L.fill_hex||'#4B5D4A';
      const rng=_rigSpecRng(0x51F15E+Math.round(gy));
      c.fillStyle=col;
      c.beginPath();c.moveTo(0,gy+20);
      for(let x=0;x<=lw;x+=70)c.lineTo(x,gy+12+Math.sin(x*0.006)*9);
      c.lineTo(lw,ch);c.lineTo(0,ch);c.closePath();c.fill();
      const cnt=Math.max(1,Math.round(+L.tree_count||24)),minH=+L.min_height||70,maxH=Math.max(minH,+L.max_height||140);
      for(let i=0;i<cnt;i++){
        const x=10+(i+rng()*0.8)*(lw-40)/cnt,h=minH+rng()*(maxH-minH);
        _rigSpecConifer(c,x,gy+18,h,col);
      }
    }else if(Array.isArray(L.trees)&&L.trees.length){
      for(const t of L.trees)_rigSpecDrawTree(c,t,L);
    }else if(L.grass_hex||L.dirt_path_hex||L.path_half_width!=null){
      // forest floor, dirt path, rocks & twigs
      const gy=Number.isFinite(+L.ground_y)?+L.ground_y:620;
      const g=c.createLinearGradient(0,gy-2,0,ch);
      g.addColorStop(0,'#6c8149');g.addColorStop(0.22,L.grass_hex||'#5B6F3E');g.addColorStop(1,'#3a4a28');
      c.fillStyle=g;c.fillRect(0,gy-2,lw,ch-gy+2);
      // grass tufts along the ground line
      const rng=_rigSpecRng(0xF100A);
      c.strokeStyle='rgba(120,146,84,0.65)';c.lineWidth=1.6;c.lineCap='round';
      for(let x=6;x<lw;x+=17+rng()*22){
        const hh=4+rng()*9;c.beginPath();c.moveTo(x,gy+2);c.lineTo(x-2+rng()*4,gy-hh);c.stroke();
      }
      // dirt path band
      const pw=Math.max(26,Math.min(ch-gy-8,Math.max(30,(+L.path_half_width||150)*0.40)));
      const dg=c.createLinearGradient(0,gy,0,gy+pw+8);
      dg.addColorStop(0,'#9b7c57');dg.addColorStop(0.18,L.dirt_path_hex||'#8C6F4C');dg.addColorStop(0.72,'#765c3f');dg.addColorStop(1,'rgba(88,70,46,0)');
      c.fillStyle=dg;c.fillRect(0,gy+1,lw,pw+8);
      // soft path highlights/gravel
      const rng2=_rigSpecRng(0xD127);
      for(let x=10;x<lw;x+=26+rng2()*34){
        c.fillStyle='rgba(190,160,116,0.25)';
        c.beginPath();c.ellipse(x,gy+8+rng2()*(pw*0.6),2+rng2()*4,1+rng2()*2,0,0,Math.PI*2);c.fill();
      }
      // rocks & twigs
      for(const r of (Array.isArray(L.rocks_and_twigs)?L.rocks_and_twigs:[])){
        if(!r||typeof r!=='object')continue;
        const rx=+r.world_x||0,ry=+r.y||gy;
        if(String(r.type||'').toLowerCase()==='twig'){
          const len=+r.length||40,ang=(+r.angle_deg||0)*Math.PI/180;
          c.save();c.translate(rx,ry);c.rotate(ang);
          c.strokeStyle=r.color||'#5C4028';c.lineWidth=Math.max(3,len*0.09);c.lineCap='round';
          c.beginPath();c.moveTo(-len/2,0);c.lineTo(len/2,0);c.stroke();
          c.lineWidth=Math.max(2,len*0.05);c.beginPath();c.moveTo(-len*0.12,0);c.lineTo(-len*0.28,-len*0.2);c.stroke();
          c.restore();
        }else{
          c.save();c.fillStyle=r.color||'#6D726D';
          c.beginPath();c.ellipse(rx,ry,+r.rx||22,+r.ry||10,0,0,Math.PI*2);c.fill();
          c.fillStyle='rgba(255,255,255,0.14)';
          c.beginPath();c.ellipse(rx-(+r.rx||22)*0.25,ry-(+r.ry||10)*0.35,(+r.rx||22)*0.5,(+r.ry||10)*0.35,-0.15,0,Math.PI*2);c.fill();
          c.fillStyle='rgba(0,0,0,0.2)';
          c.beginPath();c.ellipse(rx+(+r.rx||22)*0.2,ry+(+r.ry||10)*0.45,(+r.rx||22)*0.7,(+r.ry||10)*0.28,0,0,Math.PI*2);c.fill();
          c.restore();
        }
      }
    }
    out.layers[id]={canvas:cv,parallax};
  }
  // birds
  if(env.flying_birds&&env.flying_birds.enabled!==false){
    out.birds={cfg:env.flying_birds,flock:(Array.isArray(env.flying_birds.flock)?env.flying_birds.flock:[]).filter(b=>b&&typeof b==='object')};
  }
  // ambient particles
  if(env.ambient_particles&&env.ambient_particles.enabled!==false){
    const ap=env.ambient_particles;
    const cnt=Math.max(0,Math.round(+ap.count||0));
    const rr=Array.isArray(ap.radius_range)?ap.radius_range:[1.2,3.4];
    const rng=_rigSpecRng(0xA11B1E5);
    const seeds=[];
    for(let i=0;i<cnt;i++)seeds.push({x:rng()*cw,y:rng()*ch*0.9,r:(+rr[0]||1.2)+rng()*((+rr[1]||3.4)-(+rr[0]||1.2)),ph:rng()*Math.PI*2,sp:0.6+rng()*1.1});
    out.particles={cfg:ap,seeds};
  }
  return out;
}
function _rigSpecDrawBirds(target,anim,f,camOff){
  const b=anim.env&&anim.env.birds;if(!b)return;
  const cfg=b.cfg,t=f/(anim.fps||24);
  const col=cfg.color_hex||'#2A2522',sw=+cfg.stroke_width||3;
  const px=0.35;
  target.save();target.strokeStyle=col;target.fillStyle=col;target.lineCap='round';target.lineJoin='round';
  for(const bd of b.flock){
    const sc=+bd.scale||1,span=(+bd.wing_span||22)*sc;
    const x=(+bd.start_x||0)+(+bd.speed_x||40)*t-camOff*px;
    const y=(+bd.y||200)+Math.sin(t*0.9+(+bd.phase||0))*5+Math.sin(t*2.1+(+bd.phase||0)*1.7)*1.5;
    if(x<-80||x>anim.cw+80)continue;
    const flap=Math.sin(2*Math.PI*(+bd.flap_hz||3.5)*t+(+bd.phase||0));
    target.lineWidth=sw*sc;
    target.beginPath();
    target.moveTo(x-span,y-flap*span*0.42);
    target.quadraticCurveTo(x-span*0.45,y-span*0.10-flap*span*0.18,x,y);
    target.quadraticCurveTo(x+span*0.45,y-span*0.10-flap*span*0.18,x+span,y-flap*span*0.42);
    target.stroke();
    target.beginPath();target.ellipse(x,y+span*0.03,span*0.16,span*0.09,0,0,Math.PI*2);target.fill();
  }
  target.restore();
}
function _rigSpecDrawParticles(target,anim,t){
  const pa=anim.env&&anim.env.particles;if(!pa)return;
  const cfg=pa.cfg,drift=cfg.drift_speed||{},dx=+drift.x||0,dy=+drift.y||0;
  const cw=anim.cw,ch=anim.ch,col=cfg.color||'rgba(255,240,185,0.72)';
  const mod=(v,m)=>((v%m)+m)%m;
  target.save();target.fillStyle=col;target.shadowColor=col;
  for(const s of pa.seeds){
    const x=mod(s.x+dx*t+Math.sin(t*0.7*s.sp+s.ph)*10+10,cw+20)-10;
    const y=mod(s.y+dy*t+Math.cos(t*0.5*s.sp+s.ph)*7+10,ch+20)-10;
    const a=0.55+0.4*Math.sin(t*1.3*s.sp+s.ph);
    target.globalAlpha=Math.max(0.15,Math.min(1,a));
    target.shadowBlur=s.r*3;
    target.beginPath();target.arc(x,y,s.r,0,Math.PI*2);target.fill();
  }
  target.restore();
}
function _rigSpecBuildCams(anim){
  anim.camsBuilt=true;
  const cam=(anim.spec.canvas&&anim.spec.canvas.camera)||null;
  if(!cam||typeof cam!=='object'||!cam.mode){anim.cams=null;return}
  const la=+cam.look_ahead_px||0;
  const damp=Math.max(0.001,Math.min(1,Number.isFinite(+cam.damping)?+cam.damping:0.08));
  const arr=[];let cur=null;
  for(let i=0;i<anim.total;i++){
    const s=_rigSpecAnimAt(anim,i);const wx=(s.wx!=null)?s.wx:(anim.startX+i*anim.speed);
    const target=wx+la;
    if(cur==null)cur=target;else cur+=(target-cur)*damp;
    arr.push(cur);
  }
  anim.cams=arr;anim.camZoom=Number.isFinite(+cam.zoom)&&+cam.zoom>0?+cam.zoom:1;
}
function _rigSpecCamOffset(anim,f){
  if(!anim.camsBuilt)_rigSpecBuildCams(anim);
  if(!anim.cams)return 0;
  const i=Math.max(0,Math.min(anim.total-1,Math.floor(f))),j=Math.min(anim.total-1,i+1),fr=Math.max(0,Math.min(1,f-i));
  const cx=anim.cams[i]+(anim.cams[j]-anim.cams[i])*fr;
  return (cx-anim.cw/2)*(anim.camZoom||1);
}
function _rigSpecAnimAt(anim,phase){
  const keys=anim.keys,cyc=anim.cycle;
  if(!keys.length)return {J:{},wx:null};
  let k0=keys[keys.length-1],k1=keys[0],u=0;
  if(anim.loop){
    for(let i=0;i<keys.length;i++){if(keys[i].off<=phase){k0=keys[i];k1=keys[(i+1)%keys.length]}}
    let span=k1.off-k0.off;
    u=phase-k0.off;
    if(span<=0){span+=cyc;if(u<0)u+=cyc}else if(span<0)span+=cyc;
    u=span>0?Math.max(0,Math.min(1,u/span)):0;
  }else{
    if(phase<=keys[0].off){k0=k1=keys[0];u=0}
    else if(phase>=keys[keys.length-1].off){k0=k1=keys[keys.length-1];u=0}
    else{
      for(let i=0;i<keys.length-1;i++){if(phase>=keys[i].off&&phase<keys[i+1].off){k0=keys[i];k1=keys[i+1];u=(phase-k0.off)/Math.max(1e-9,k1.off-k0.off);break}}
    }
  }
  // easing: phase-specific cubic-bezier overrides, or the default walk easing
  let e;
  if(anim.bezDefault){
    const ctrl=(anim.bezOverride&&k0.phase&&Array.isArray(anim.bezOverride[k0.phase]))?anim.bezOverride[k0.phase].map(Number):anim.bezDefault;
    e=_rigSpecBezierEase(ctrl[0],ctrl[1],ctrl[2],ctrl[3])(u);
  }else{
    e=(anim.ease==='linear')?u:(anim.ease==='smooth'?u*u*(3-2*u):(u<0.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2));
  }
  const out={};
  for(const name in k0.J){
    const a=k0.J[name],b=k1.J&&k1.J[name];
    out[name]=b?{x:a.x+(b.x-a.x)*e,y:a.y+(b.y-a.y)*e}:{x:a.x,y:a.y};
  }
  if(k1.J)for(const name in k1.J)if(!out[name])out[name]={x:k1.J[name].x,y:k1.J[name].y};
  let wx=null;
  if(k0.wxSet||k1.wxSet){
    const a=k0.wxSet?k0.wx:(k1.wxSet?k1.wx:anim.startX),b=k1.wxSet?k1.wx:a;
    wx=a+(b-a)*e;
  }
  return {J:out,wx};
}
function _rigSpecAnimJoints(anim,phase){return _rigSpecAnimAt(anim,phase).J}
function _rigSpecAnimPrepare(spec){
  const cw=Math.max(1,Math.round(+((spec.canvas&&spec.canvas.width)||1280)));
  const ch=Math.max(1,Math.round(+((spec.canvas&&spec.canvas.height)||720)));
  const mech=(spec.walk_mechanics&&typeof spec.walk_mechanics==='object')?spec.walk_mechanics:{};
  // absolute timeline_keyframes (per-keyframe frame + world_x) or looping local walk-cycle keyframes
  const absolute=Array.isArray(spec.timeline_keyframes)&&spec.timeline_keyframes.length>0;
  const raw=absolute?spec.timeline_keyframes:(Array.isArray(spec.local_walk_cycle_keyframes_24f)?spec.local_walk_cycle_keyframes_24f:[]);
  const keys=raw.filter(k=>k&&typeof k==='object').map(k=>({off:absolute?(+k.frame||0):(+k.frame_offset||0),phase:(typeof k.phase==='string')?k.phase:null,wxSet:Number.isFinite(+k.world_x)&&k.world_x!=null,wx:+k.world_x,J:_rigSpecKeyJoints(k)})).sort((a,b)=>a.off-b.off);
  const interp=(spec.interpolation&&typeof spec.interpolation==='object')?spec.interpolation:null;
  const bezDefault=(interp&&Array.isArray(interp.bezier)&&interp.bezier.length===4&&interp.bezier.every(v=>Number.isFinite(+v)))?interp.bezier.map(Number):null;
  const bezOverride=(interp&&interp.phase_overrides&&typeof interp.phase_overrides==='object')?interp.phase_overrides:null;
  const fps=Math.max(1,+spec.fps||24);
  let cycle=Math.max(1,Math.round(+mech.walk_cycle_frames||(keys.length===8?24:keys.length)||24));
  if(keys.length)cycle=Math.max(cycle,Math.round(Math.max(...keys.map(k=>k.off)))+1);
  const total=Math.max(1,Math.round(+spec.total_frames||(+spec.duration_seconds?+spec.duration_seconds*fps:cycle)));
  if(absolute)cycle=Math.max(cycle,total);
  // playback_formula overrides if present (e.g. "100 + (frame * 4.5)")
  const cont=(spec.continuity&&typeof spec.continuity==='object')?spec.continuity:{};
  let startX=Number.isFinite(+mech.start_x)?+mech.start_x:(Number.isFinite(+cont.start_world_x)?+cont.start_world_x:100);
  let speed=Number.isFinite(+mech.horizontal_speed_px_per_frame)?+mech.horizontal_speed_px_per_frame:((+mech.step_distance_px||54)/Math.max(1,cycle/2));
  let groundY=Number.isFinite(+(spec.canvas&&spec.canvas.ground_y))?+(spec.canvas.ground_y):(Number.isFinite(+cont.ground_y)?+cont.ground_y:ch*0.86);
  const fx=(spec.playback_formula&&typeof spec.playback_formula.world_x_at_frame==='string')?spec.playback_formula.world_x_at_frame:'';
  const mx=fx.match(/^\s*([+-]?[\d.]+)\s*\+\s*\(?\s*frame\s*\*\s*([+-]?[\d.]+)/i);
  if(mx){startX=+mx[1];speed=+mx[2]}
  const fy=(spec.playback_formula&&typeof spec.playback_formula.world_y_at_frame==='string')?spec.playback_formula.world_y_at_frame:'';
  const my=fy.match(/^\s*([+-]?[\d.]+)\s*\+\s*\(?\s*local_joint\.y/i);
  if(my)groundY=+my[1];
  // character bounds across all keyframes
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const k of keys)for(const n in k.J){const p=k.J[n];if(p.x<minX)minX=p.x;if(p.x>maxX)maxX=p.x;if(p.y<minY)minY=p.y;if(p.y>maxY)maxY=p.y}
  if(!Number.isFinite(minX)){minX=-80;maxX=80;minY=-300;maxY=0}
  const st=spec.style||{};
  const headR=(+st.head_radius||44)+(+st.head_stroke_width||15);
  if(keys.length)for(const k of keys)if(k.J.head){minX=Math.min(minX,k.J.head.x-headR);maxX=Math.max(maxX,k.J.head.x+headR);minY=Math.min(minY,k.J.head.y-headR);maxY=Math.max(maxY,k.J.head.y+headR)}
  const hasProps=!!_rigSpecPhoneProp(spec);
  const pad=Math.max(28,(+st.limb_stroke_width||19)*1.5+(+st.glow_blur||10)*2,hasProps?72:0);
  const refH=Math.max(80,maxY-minY);
  const L=minX-pad,T=minY-pad,R=maxX+pad,B=Math.max(maxY,0)+refH*0.55+pad;
  const anim={spec,cw,ch,keys,cycle,fps,total,startX,groundY,speed,loop:!absolute,absolute,bezDefault,bezOverride,camsBuilt:false,cams:null,
    ease:(absolute&&!bezDefault)?'linear':(/linear/i.test(mech.interpolation||'')?'linear':(/smooth/i.test(mech.interpolation||'')?'smooth':'cubic')),
    bounds:{L,T,W:Math.ceil(R-L),H:Math.ceil(B-T),ox:Math.ceil(-L),oy:Math.ceil(-T)},refH,backdrop:null,sprites:{},env:null};
  return anim;
}
function _rigSpecAnimSprite(anim,phase){
  const b=anim.bounds;
  const sp=document.createElement('canvas');sp.width=b.W;sp.height=b.H;
  const c=sp.getContext('2d');
  const J=_rigSpecAnimJoints(anim,phase);
  c.save();c.translate(b.ox,b.oy);
  // floor effects scale with the character size (not the whole stage width)
  _rigSpecFloor(c,anim.spec,J,anim.refH*0.86,anim.refH*0.86);
  _rigSpecFigure(c,anim.spec,J,anim,phase);
  c.restore();
  return sp;
}
function _rigSpecAnimDraw(target,anim,tf){
  const f=(typeof tf==='number'&&isFinite(tf))?Math.max(0,tf):0;
  if(!anim.env)_rigSpecEnvBuild(anim);
  const env=anim.env;
  const camOff=_rigSpecCamOffset(anim,f);
  const t=f/(anim.fps||24);
  const b=anim.bounds;
  const phase=anim.loop?(((f%anim.cycle)+anim.cycle)%anim.cycle):f;
  const sample=_rigSpecAnimAt(anim,phase);
  const wx=(sample.wx!=null)?sample.wx:(anim.startX+f*anim.speed);
  const idx=anim.loop?(Math.round(phase)%anim.cycle):Math.max(0,Math.min(anim.total,Math.round(phase)));
  if(!anim.sprites[idx]){
    // free far-away cached sprites when playback cycles through (keeps memory bounded)
    if(Object.keys(anim.sprites).length>Math.min(anim.cycle+2,60))anim.sprites={};
    anim.sprites[idx]=_rigSpecAnimSprite(anim,idx);
  }
  const sp=anim.sprites[idx];
  if(!env.hasEnv){
    // legacy spec without an environment block: studio backdrop, world props, then character
    if(!anim.backdrop)anim.backdrop=_rigSpecBgCanvas(anim.spec,anim.cw,anim.ch);
    target.drawImage(anim.backdrop,0,0);
    _rigSpecPropsWorld(target,anim,f);
    target.drawImage(sp,wx+b.L,anim.groundY+b.T);
    return;
  }
  // layered environment + props + character, following render_order
  let charDrawn=false;
  const drawChar=()=>{if(charDrawn)return;charDrawn=true;target.drawImage(sp,wx-camOff+b.L,anim.groundY+b.T)};
  const drawProps=()=>{target.save();target.translate(-camOff,0);_rigSpecPropsWorld(target,anim,f);target.restore()};
  const order=(env.order&&env.order.length)?env.order:_rigSpecParts(anim.spec).map(p=>String(p.part||''));
  let vigDone=false;
  for(const name of order){
    if(name==='sky_and_sun_rays'){if(env.sky)target.drawImage(env.sky,0,0);continue}
    if(name==='vignette'){if(!charDrawn)drawChar();if(env.vig){target.drawImage(env.vig,0,0);vigDone=true}continue}
    if(env.layers[name]){const ly=env.layers[name];target.drawImage(ly.canvas,-camOff*ly.parallax,0);continue}
    if(name==='flying_birds'){_rigSpecDrawBirds(target,anim,f,camOff);continue}
    if(name==='prop_stand'){drawProps();continue}
    if(name==='ambient_particles'){if(!charDrawn)drawChar();_rigSpecDrawParticles(target,anim,t);continue}
    if(name==='contact_shadow'||name==='smartphone_if_attached'){if(name==='contact_shadow')drawChar();continue}
    // character body parts (and any unknown part) are all part of the character sprite
    if(!charDrawn)drawChar();
  }
  if(!charDrawn)drawChar();
  if(env.vig&&!vigDone)target.drawImage(env.vig,0,0);
}
async function unpackRigSpec(r){
  const cw=Math.max(1,Math.round(+((r.canvas&&r.canvas.width)||960)));
  const ch=Math.max(1,Math.round(+((r.canvas&&r.canvas.height)||540)));
  setSize(cw,ch);
  const bg=(r.canvas&&typeof r.canvas.background_hex==='string')?r.canvas.background_hex:'#ffffff';
  const art=drawRigSpecArt(r,cw,ch);
  const layers=[{n:'Stickman',v:1,o:1,blend:'source-over',blur:0,chroma:0,glow:0,glowC:'#7df9ff',type:'raster',open:true}];
  LM=layers;
  PROPS=[];PSEL=-1;if(typeof propUI==='function')propUI();
  frames=[{h:1,c:[art],rig:{},v:{}}];
  SC=[{n:r.rig_id||'Rig Spec',LM:layers,frames,bg,fps:12,d1:0,d2:0,d3:0,dv:100,mv:40,fv:70,dm:false,mm:false,fm:false,afIn:0,afOut:0,dp:0,mpan:0,fp:0,amix:null,up:null,interp:'smooth',au:'',auD:'',au2:'',au2D:'',au3:'',au3D:'',cam:[],cameraTimeline:[],layerTimeline:{},caps:[],flashes:[],tk:{},fx:[],mouth:[null,null,null,null],ref:null}];
  si=0;CAM=[];REF=null;CAPS=[];MS=[null,null,null,null];FX=[];TK={};FLASHES=[];window._flashes=FLASHES;
  enter(0);
  if(window.__upgradeLoad)await window.__upgradeLoad({});
  if(window.dismissEmptyHint)window.dismissEmptyHint();
  if(typeof flash==='function')flash('Imported rig spec as static art ('+cw+'×'+ch+')');
}
async function unpackRigSpecAnim(r){
  const anim=_rigSpecAnimPrepare(r);
  const cw=anim.cw,ch=anim.ch;
  setSize(cw,ch);
  const bg=(r.canvas&&typeof r.canvas.background_hex==='string')?r.canvas.background_hex:'#14181D';
  const layers=[{n:'Stickman',v:1,o:1,blend:'source-over',blur:0,chroma:0,glow:0,glowC:'#7df9ff',type:'raster',open:true}];
  // non-enumerable: procedural animation data stays out of project JSON; compose() draws each frame on demand
  Object.defineProperty(layers[0],'_specAnim',{value:anim,enumerable:false,writable:true,configurable:true});
  LM=layers;
  PROPS=[];PSEL=-1;if(typeof propUI==='function')propUI();
  frames=Array.from({length:anim.total},()=>({h:1,c:[],rig:{},v:{}}));
  SC=[{n:r.animation_id||r.rig_id||'Rig Spec Anim',LM:layers,frames,bg,fps:anim.fps,d1:0,d2:0,d3:0,dv:100,mv:40,fv:70,dm:false,mm:false,fm:false,afIn:0,afOut:0,dp:0,mpan:0,fp:0,amix:null,up:null,interp:'smooth',au:'',auD:'',au2:'',au2D:'',au3:'',au3D:'',cam:[],cameraTimeline:[],layerTimeline:{},caps:[],flashes:[],tk:{},fx:[],mouth:[null,null,null,null],ref:null}];
  si=0;CAM=[];REF=null;CAPS=[];MS=[null,null,null,null];FX=[];TK={};FLASHES=[];window._flashes=FLASHES;
  enter(0);
  if(window.__upgradeLoad)await window.__upgradeLoad({});
  if(window.dismissEmptyHint)window.dismissEmptyHint();
  if(typeof flash==='function')flash('Imported animated rig ('+anim.total+' frames @ '+anim.fps+'fps, '+cw+'×'+ch+')');
}
async function unpack(r){
  r=(r&&typeof r==='object'&&!Array.isArray(r))?r:{};
  if(r.joints&&typeof r.joints==='object'&&Array.isArray(r.render_order)){await unpackRigSpec(r);return}
  if((Array.isArray(r.local_walk_cycle_keyframes_24f)&&r.local_walk_cycle_keyframes_24f.length)||(Array.isArray(r.timeline_keyframes)&&r.timeline_keyframes.length)){await unpackRigSpecAnim(r);return}
  setSize(+r.w||960,+r.h||540);
  if(Array.isArray(r.frames)&&r.frames.length)r={si:0,scenes:[Object.assign({},r,{n:'Scene 1',frames:r.frames})]};
  if(Array.isArray(r.poses))POSES=r.poses;
  /* legacy global flashes */
  const propList=Array.isArray(r.props)?r.props:[];
  PROPS=await Promise.all(propList.filter(q=>q&&typeof q==='object').map(async q=>({n:q.n||'Prop',c:await imgN(q.u)})));
  PSEL=PROPS.length?0:-1;propUI();
  const sceneList=(Array.isArray(r.scenes)&&r.scenes.length)?r.scenes:[{n:'Scene 1'}];
  const poseRefs=new Map();
  for(const p of (Array.isArray(POSES)?POSES:[]))if(p&&p.n&&p.d&&typeof p.d==='object'&&p.d.j)poseRefs.set(p.n,p.d);
  const derivedPoses=new Set();
  let walkBase=null;
  for(const p of (Array.isArray(POSES)?POSES:[]))if(p&&p.d&&p.d.j&&/^walk[_-]?1(\D|$)/i.test(p.n||'')){walkBase=p.d;break}
  if(!walkBase)for(const [n,d] of poseRefs)if(/^walk[_-]?1(\D|$)/i.test(n)){walkBase=d;break}
  if(walkBase){
    const wanted=new Set();
    for(const sc of sceneList)for(const f of (Array.isArray(sc&&sc.frames)?sc.frames:[]))if(f&&typeof f.pose==='string')wanted.add(f.pose);
    for(const nm of wanted){
      if(poseRefs.has(nm))continue;
      const syn=_synthesizeWalkPose(nm,walkBase);
      if(!syn)continue;
      poseRefs.set(nm,syn);
      const ex=Array.isArray(POSES)?POSES.find(p=>p&&p.n===nm):null;
      if(ex)ex.d=syn;else if(Array.isArray(POSES))POSES.push({n:nm,d:syn});
      derivedPoses.add(nm);
    }
  }
  const cloneRigData=p=>{try{return JSON.parse(JSON.stringify(p))}catch(_){return p}};
  SC=await Promise.all(sceneList.map(async s0=>{
    const s=(s0&&typeof s0==='object')?s0:{};
    const frameList=Array.isArray(s.frames)?s.frames:[];
    const rawLM=Array.isArray(s.LM)?s.LM:(Array.isArray(s.layers)?s.layers:null);
    const firstPoseFrame=frameList.find(f=>f&&typeof f.pose==='string'&&poseRefs.has(f.pose));
    const hasPoseRefs=!!firstPoseFrame;
    let lmList=rawLM?rawLM.slice():(hasPoseRefs?[{n:'Rig 1',type:'rig'}]:[{n:'Color'},{n:'Lines'}]);
    if(hasPoseRefs&&!lmList.some(m=>m&&(m.type==='rig'||m.rig)))lmList.push({n:'Rig '+(lmList.filter(m=>m&&(m.type==='rig'||m.rig)).length+1),type:'rig'});
    const rigIdx=lmList.findIndex(m=>m&&(m.type==='rig'||m.rig));
    const fallbackRig=(typeof defRig==='function')?defRig(1):cloneRigData(poseRefs.get(firstPoseFrame.pose));
    const lm=await Promise.all(lmList.map(async (m0,i)=>{
      const m=(m0&&typeof m0==='object')?m0:{};
      const isRigLayer=m.type==='rig'||!!m.rig||i===rigIdx;
      const rigDefault=isRigLayer?(m.rig||cloneRigData(fallbackRig)):null;
      return {n:m.n||(i===0?'Color':'Layer '+(i+1)),v:m.v!==false,o:m.o==null?1:m.o,s:!!m.s,lock:!!m.lock,solo:!!m.solo,guide:!!m.guide,maskRole:!!m.maskRole,type:m.type||(rigDefault?'rig':'raster'),open:m.open!==false,blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,glow:m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',rig:rigDefault,sc:m.sc?await img(m.sc):null,...(m.symId?{symId:m.symId,symX:+m.symX||0,symY:+m.symY||0,symZ:+m.symZ||1,symA:+m.symA||0,symRate:+m.symRate||1,symOff:+m.symOff||0,symOp:(m.symOp==null?1:+m.symOp),symLoop:m.symLoop||'loop'}:{}),...(m.group!=null?{group:m.group}:{}),...(window.__upgradeLMData?window.__upgradeLMData(m):{})};
    }));
    const safeFrames=frameList.length?frameList:[{h:1,c:[]}];
    const sceneFrames=await Promise.all(safeFrames.map(async f0=>{
      const f=(f0&&typeof f0==='object')?f0:{};
      const rawC=Array.isArray(f.c)?f.c:[];
      const c=await Promise.all(rawC.map(u=>img(typeof u==='string'?u:'')));
      while(c.length<lm.length)c.push(mk());
      if(Array.isArray(f.t))c.forEach((q,i)=>{if(f.t[i])q._t=f.t[i]});
      const rig=(f.rig&&typeof f.rig==='object'&&!Array.isArray(f.rig))?{...f.rig}:{};
      if(rigIdx>=0&&typeof f.pose==='string'&&poseRefs.has(f.pose)&&!rig[rigIdx])rig[rigIdx]=cloneRigData(poseRefs.get(f.pose));
      return {h:+f.h||1,c,rig,v:(f.v&&typeof f.v==='object'&&!Array.isArray(f.v))?f.v:{},...(f.label?{label:String(f.label)}:{}),...(f.comment?{comment:String(f.comment)}:{}),...(f.labelColor?{labelColor:String(f.labelColor)}:{})};
    }));
    const fxList=Array.isArray(s.fx)?s.fx:[];
    const mouthList=Array.isArray(s.mouth)?s.mouth:[];
    const cam=Array.isArray(s.cam)?s.cam:[];
    const _dv=+s.dv,_mv=+s.mv,_fv=+s.fv;
    return {n:s.n||'Scene 1',LM:lm,bg:s.bg||'#ffffff',fps:+s.fps||12,d1:+s.d1||0,d2:+s.d2||0,d3:+s.d3||0,dv:Number.isFinite(_dv)?_dv:100,mv:Number.isFinite(_mv)?_mv:40,fv:Number.isFinite(_fv)?_fv:70,dm:!!s.dm,mm:!!s.mm,fm:!!s.fm,afIn:Math.max(0,+s.afIn||0),afOut:Math.max(0,+s.afOut||0),dp:+s.dp||0,mpan:+s.mpan||0,fp:+s.fp||0,amix:(window.AvaAudioMix?window.AvaAudioMix.normAmix(s.amix):(s.amix||null)),up:(s.up&&typeof s.up==='object')?s.up:null,interp:s.interp==='stepped'?'stepped':'smooth',au:typeof s.au==='string'?s.au:'',auD:typeof s.auD==='string'?s.auD:'',au2:typeof s.au2==='string'?s.au2:'',au2D:typeof s.au2D==='string'?s.au2D:'',au3:typeof s.au3==='string'?s.au3:'',au3D:typeof s.au3D==='string'?s.au3D:'',cam,cameraTimeline:Array.isArray(s.cameraTimeline)?s.cameraTimeline:cam,layerTimeline:(s.layerTimeline&&typeof s.layerTimeline==='object'&&!Array.isArray(s.layerTimeline))?s.layerTimeline:{},caps:Array.isArray(s.caps)?s.caps:[],flashes:Array.isArray(s.flashes)?s.flashes:[],tk:(s.tk&&typeof s.tk==='object'&&!Array.isArray(s.tk))?s.tk:{},fx:fxList.filter(c=>c&&c.d).map(c=>({n:c.n,f:+c.f||0,v:c.v,d:c.d,dur:fxDuration(c),b:null})),mouth:await Promise.all([0,1,2,3].map(async k=>mouthList[k]?await img(mouthList[k]):null)),ref:(typeof s.ref==='string'&&s.ref)?await img(s.ref):null,frames:sceneFrames};
  }));
  enter(Math.max(0,Math.min((+r.si||0),SC.length-1)));
  if(window.__upgradeLoad)await window.__upgradeLoad(SC[si].up||{});
  if(window.dismissEmptyHint)window.dismissEmptyHint();
  if(derivedPoses.size&&typeof flash==='function')flash('Imported project: derived '+derivedPoses.size+' missing walk pose(s) from the defined contact pose');
}
function setAud(u){if(u)aud.src=u;else{aud.removeAttribute('src');aud.load()}}
const _wcache={};
async function decBufCached(d){if(!d)return null;if(_wcache[d]!==undefined)return _wcache[d];const b=await decBuf(d);_wcache[d]=b;return b}
async function drawWave(){
  const c=$('wave'); if(!c) return; const g=c.getContext('2d'); const Wc=c.width=c.clientWidth||600, Hc=c.height=c.clientHeight||44;
  g.clearRect(0,0,Wc,Hc); g.fillStyle='#14181d'; g.fillRect(0,0,Wc,Hc);
  const s=SC[si]; const fps=s&&s.fps? s.fps:(+$('fps').value||12);
  const totalDur = (s&&s.frames? s.frames.reduce((a,f)=>a+f.h,0):1)/fps;
  function xForSec(t){return (t/Math.max(0.001,totalDur))*Wc}
  g.strokeStyle='#2a3340'; g.lineWidth=1; let tt=0; for(let i=0;i<(s?.frames||[]).length;i++){const x=xForSec(tt); g.beginPath(); g.moveTo(x,0); g.lineTo(x,Hc); g.stroke(); tt+=s.frames[i].h/fps;}
  const ph=xForSec(tOf(cur.f)); g.strokeStyle='#ffd166'; g.beginPath(); g.moveTo(ph,0); g.lineTo(ph,Hc); g.stroke();
  async function drawTrack(dataUrl, color, y0, h, delay){
    if(!dataUrl) return; try{ const buf=await decBufCached(dataUrl); if(!buf) return; const ch=buf.getChannelData(0); const step=Math.max(1,Math.floor(ch.length/Wc)); g.fillStyle=color;
      for(let x=0;x<Wc;x++){const t=x/Wc*totalDur - delay; const si0=Math.floor(t*buf.sampleRate); if(si0<0||si0>=ch.length) continue; let mn=1,mx=-1; for(let j=0;j<step;j++){const v=ch[si0+j]||0; if(v<mn)mn=v; if(v>mx)mx=v;} const y1=y0+h/2 - mx*h/2; const y2=y0+h/2 - mn*h/2; g.fillRect(x,y1,1,Math.max(1,y2-y1)); }
    }catch(e){}
  }
  const d1=s?.d1||0,d2=s?.d2||0,d3=s?.d3||0;
  await drawTrack(s?.auD,'#4fb0ff',2,12,d1);
  await drawTrack(s?.au2D,'#7ee787',16,12,d2);
  await drawTrack(s?.au3D,'#ffb86b',30,12,d3);
  if(s&&s.fx){ for(const c0 of s.fx){ if(!c0.d) continue; let ts=0; for(let i=0;i<c0.f&&i<s.frames.length;i++) ts+=s.frames[i].h/fps; const x0=xForSec(ts), x1=xForSec(ts+(c0.dur||0.4)); g.strokeStyle='#ff6b6b'; g.strokeRect(x0,30,Math.max(2,x1-x0),12); } }
}
function fillSC(){$('sc').innerHTML=SC.map((s,i)=>`<option value="${i}"${i==si?' selected':''}>${i+1}. ${s.n}</option>`).join('')}
function enter(i){if(window.__nestEditing&&window.__nestEditing())return;si=i;const s=SC[i];LM=s.LM;frames=s.frames;bg=s.bg;$('bgc').value=bg;$('fps').value=s.fps||12;$('d1').value=s.d1||0;$('d2').value=s.d2||0;$('d3').value=s.d3||0;const _dv=s.dv==null?100:s.dv;$('dv').value=_dv; const _mv=s.mv==null?40:s.mv; if($('mv')) $('mv').value=_mv; const _fv=s.fv==null?70:s.fv; if($('fv')) $('fv').value=_fv; if($('dm')) $('dm').checked=!!s.dm; if($('mm')) $('mm').checked=!!s.mm; if($('fm')) $('fm').checked=!!s.fm; if($('afIn')) $('afIn').value=+s.afIn||0; if($('afOut')) $('afOut').value=+s.afOut||0; if($('dp')) $('dp').value=+s.dp||0; if($('mpan')) $('mpan').value=+s.mpan||0; if($('fxpan')) $('fxpan').value=+s.fp||0; if(window.P1) window.P1.pan.value=(+$('dp').value||0)/100; if(window.P2) window.P2.pan.value=(+$('mpan').value||0)/100; if(window.P3) window.P3.pan.value=(+$('fxpan').value||0)/100; const _dm=!!s.dm,_mm=!!s.mm,_fm=!!s.fm; if(G1)G1.gain.value=_dm?0:((Number.isFinite(+_dv)?+_dv:100)/100); else aud.volume=_dm?0:((Number.isFinite(+_dv)?+_dv:100)/100); if(G2)G2.gain.value=_mm?0:((Number.isFinite(+_mv)?+_mv:40)/100); else aud2.volume=_mm?0:((Number.isFinite(+_mv)?+_mv:40)/100); if(G3)G3.gain.value=_fm?0:((Number.isFinite(+_fv)?+_fv:70)/100); else aud3.volume=_fm?0:((Number.isFinite(+_fv)?+_fv:70)/100);if(window.__syncAudioMixUI)window.__syncAudioMixUI(s.amix||null);if(window.__upgradeEnter)window.__upgradeEnter(s.up||{});if(!s.layerTimeline||typeof s.layerTimeline!=='object')s.layerTimeline={};if(!Array.isArray(s.cameraTimeline)||!s.cameraTimeline.length)s.cameraTimeline=Array.isArray(s.cam)?s.cam:[];CAM=s.cameraTimeline;s.cam=CAM;REF=s.ref||null;CAPS=s.caps||[];MS=s.mouth||[null,null,null,null];s.fx=s.fx||[];FX=s.fx;FLASHES=s.flashes||[];s.flashes=FLASHES;window._flashes=FLASHES;s.tk=s.tk||{};TK=s.tk;INTERP_MODE=(s.interp==='stepped')?'stepped':'smooth';if(window.__syncInterpUI)window.__syncInterpUI();cur={f:0,l:Math.min(1,LM.length-1)};hist=[];redo=[];sel=null;if(typeof stopFx==='function')stopFx();if(typeof ensureSceneAudio==='function')ensureSceneAudio(s);else{setAud(s.au);setAud2(s.au2);setAud3(s.au3)}fillSC()}
const pre=()=>{if(window.__nestEditing&&window.__nestEditing()){flash('Save or close nested timeline first');return 1}if(busy)return 1;if(playing)stop();commit()};
$('sc').onchange=()=>{if(pre()){fillSC();return}enter(+$('sc').value);sync()};
$('sa').onclick=()=>{if(pre())return;const L=[{n:'Color',v:1,o:1,blend:'source-over',blur:0,chroma:0},{n:'Lines',v:1,o:1,blend:'source-over',blur:0,chroma:0}];SC.push({n:'Scene '+(SC.length+1),LM:L,frames:[{h:1,c:L.map(mk)}],bg:'#ffffff',fps:+$('fps').value||12,au:'',tk:{},layerTimeline:{},cameraTimeline:[]});enter(SC.length-1);sync()};
$('sdp').onclick=()=>{if(pre())return;const s=SC[si];SC.splice(si+1,0,{n:s.n+' copy',LM:s.LM.map(m=>({...m,type:m.type||'raster',blend:m.blend||'source-over',blur:+m.blur||0,chroma:+m.chroma||0,glow:+m.glow||0,glowOn:m.glowOn,glowC:m.glowC||'#7df9ff',rig:m.rig?rigCopy(m.rig):null,sc:m.sc?cloneC(m.sc):null})),frames:s.frames.map(clone),bg:s.bg,fps:s.fps,interp:s.interp||'smooth',au:s.au,au2:s.au2,au3:s.au3,d1:s.d1,d2:s.d2,d3:s.d3,auD:s.auD,au2D:s.au2D,au3D:s.au3D,ref:s.ref?cloneC(s.ref):null,caps:(s.caps||[]).map(k=>({...k})),mouth:(s.mouth||[]).map(c=>c?cloneC(c):null),dv:s.dv==null?100:s.dv,mv:s.mv==null?40:s.mv,fv:s.fv==null?70:s.fv,dm:!!s.dm,mm:!!s.mm,fm:!!s.fm,afIn:+s.afIn||0,afOut:+s.afOut||0,dp:+s.dp||0,mpan:+s.mpan||0,fp:+s.fp||0,amix:(window.AvaAudioMix?window.AvaAudioMix.normAmix(s.amix):(s.amix||null)),up:s.up||null,tk:JSON.parse(JSON.stringify(s.tk||TK||{})),layerTimeline:JSON.parse(JSON.stringify(s.layerTimeline||{})),cameraTimeline:(s.cameraTimeline||s.cam||[]).map(k=>({...k})),fx:(s.fx||[]).map(c=>({...c})),flashes:(s.flashes||[]).map(x=>JSON.parse(JSON.stringify(x))),cam:(s.cam||[]).map(k=>({...k}))});enter(si+1);sync()};
$('sren').onclick=()=>{if(pre())return; const s=SC[si]; const n=prompt('Scene name:', s.n||('Scene '+(si+1))); if(n==null) return; s.n=n.trim()||s.n||('Scene '+(si+1)); fillSC(); save(); };
$('sl').onclick=()=>{if(pre()||si<1)return;[SC[si-1],SC[si]]=[SC[si],SC[si-1]];si--;fillSC();save()};
$('sr').onclick=()=>{if(pre()||si>=SC.length-1)return;[SC[si+1],SC[si]]=[SC[si],SC[si+1]];si++;fillSC();save()};
{const b=$('sd');b.onclick=()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Click again';setTimeout(()=>{b.dataset.a='';b.textContent='Delete scene'},3000);return}b.dataset.a='';b.textContent='Delete scene';if(pre()||SC.length<2)return;SC.splice(si,1);enter(Math.min(si,SC.length-1));sync()}}
const MIMES=['video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm'];
async function film(record){if(window.__nestEditing&&window.__nestEditing())return flash('Save or close nested timeline first');if(busy)return;if(playing)stop();commit();const keep=LM,keepSi=si;
const c=mk(),x=c.getContext('2d'),f0=SC[0].fps||12;let rec,dst,ch=[],done;
if(record){if(!window.MediaRecorder){$('info').textContent='This browser cannot record video';return}
const m=MIMES.find(t=>MediaRecorder.isTypeSupported(t))||'',vs=c.captureStream(f0);await acx();dst=ACX.createMediaStreamDestination();G1.connect(dst);G2.connect(dst);G3.connect(dst);dst.stream.getAudioTracks().forEach(t=>vs.addTrack(t));
rec=new MediaRecorder(vs,{mimeType:m,videoBitsPerSecond:8e6});rec.ondataavailable=e=>ch.push(e.data);done=new Promise(r=>rec.onstop=r);rec.start()}
if(SC.some(q=>(q.fx||[]).some(c=>c.b)))try{await acx()}catch(e){}
busy=true;stopF=false;$('pf').textContent=record?'Recording…':'Stop film';$('ef').disabled=record;
for(let k=0;k<SC.length&&!stopF;k++){const s=SC[k];await ensureAudioReady(s);LM=s.LM;setAud(s.au);setAud2(s.au2);setAud3(s.au3);playAud(0,s.d1||0,s.d2||0,s.d3||0,s);playFx(0,s.frames,s.fps||12,s.fx);
  const fps=s.fps||12, a=0, b=s.frames.length-1;
  const dur=(window.AvaTimeline&&window.AvaTimeline.rangeDuration)?window.AvaTimeline.rangeDuration(s.frames,fps,a,b):s.frames.slice(a,b+1).reduce((n,f)=>n+Math.max(1,+f.h||1)/fps,0);
  const totalSteps=Math.max(1, Math.ceil(dur*fps));
  const t0=performance.now();
  for(let step=0; step<=totalSteps && !stopF; step++){
    const sec=Math.min(dur, step/fps);
    const smp=(window.AvaTimeline&&window.AvaTimeline.frameAtTime)?window.AvaTimeline.frameAtTime(s.frames,sec,fps,a,b):{index:Math.min(b,a+Math.floor(sec*fps)),tFloat:Math.min(b,a+sec*fps)};
    const fi=Math.max(a,Math.min(b,smp.index|0));
    const f=s.frames[fi];
    const t=record?x:cx;
    camDraw(t,f,s.bg,camAt(smp.tFloat,s.cam),s.caps,smp.tFloat,s.flashes||[]);
    $('info').textContent=`Scene ${k+1}/${SC.length}`;
    const target=t0 + sec*1000;
    const wait=target-performance.now();
    if(wait>0) await new Promise(r=>setTimeout(r,record?wait:Math.min(wait,50)));
    else if(step%3===0) await new Promise(r=>setTimeout(r,0));
  }}
adt.forEach(clearTimeout);aud.pause();aud2.pause();aud3.pause();stopFx();LM=keep;si=keepSi;if(typeof ensureSceneAudio==='function')ensureSceneAudio(SC[si]);busy=false;$('pf').textContent='Preview film';$('ef').disabled=false;
if(record){rec.stop();G1.disconnect(dst);G2.disconnect(dst);G3.disconnect(dst);await done;const v=document.createElement('video');v.src=URL.createObjectURL(new Blob(ch,{type:rec.mimeType||'video/webm'}));v.controls=true;v.loop=true;v.autoplay=true;v.muted=true;show(v,'Film with '+SC.length+' scene(s).',{b:new Blob(ch,{type:rec.mimeType||'video/webm'}),n:'film'})}
sync()}
$('pf').onclick=()=>{if(busy){stopF=true;return}film(false)};$('ef').onclick=async()=>{if(busy||pre())return;if(await fastExport(SC.map(s=>({s,a:0,b:s.frames.length-1})),'film'))return;film(true)};
let pivot={x:W/2,y:H/2};
let _muxP;
function ensureMp4Muxer(){
  if(window.Mp4Muxer) return Promise.resolve(true);
  if(_muxP) return _muxP;
  _muxP=new Promise(res=>{
    const s=document.createElement('script');
    s.src='./js/vendor-mp4muxer.js';
    s.onload=()=>res(!!window.Mp4Muxer);
    s.onerror=()=>res(false);
    document.head.appendChild(s);
  });
  return _muxP;
}
async function fastExport(segs,name){
 if(window.__nestEditing&&window.__nestEditing()){flash('Save or close nested timeline first');return false}
 if(!window.Mp4Muxer && !(await ensureMp4Muxer())) return false;
if(!(window.VideoEncoder&&window.AudioEncoder&&window.AudioData&&window.VideoFrame&&window.Mp4Muxer&&window.OfflineAudioContext))return false;
try{commit()}catch(e){}
// Decode lazily only for export: opening a project must not wait on audio.
for(const g of segs){try{await ensureAudioReady(g.s)}catch(e){}}
if(segs.some(g=>(g.s.au&&!g.s.auD)||(g.s.au2&&!g.s.au2D)||(g.s.au3&&!g.s.au3D)||(g.s.fx||[]).some(c=>!c.b)))return false;
const SR=48000,hasA=segs.some(g=>g.s.auD||g.s.au2D||g.s.au3D||(g.s.fx||[]).some(c=>c.b));let vc='';
for(const c of['avc1.640028','avc1.42001f']){try{const r=await VideoEncoder.isConfigSupported({codec:c,width:W,height:H,bitrate:W*H>1e6?12e6:6e6,framerate:24});if(r.supported){vc=c;break}}catch(e){}}
if(!vc)return false;
if(hasA){try{const r=await AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:SR,numberOfChannels:2,bitrate:128000});if(!r.supported)return false}catch(e){return false}}
busy=true;const keep=LM;let fail=null;
try{
const T0=[],DU=[];let tot=0,total=0;
segs.forEach(g=>{let d=0;for(let i=g.a;i<=g.b;i++){d+=g.s.frames[i].h/(g.s.fps||12);total++}T0.push(tot);DU.push(d);tot+=d});
const mux=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:'avc',width:W,height:H},...(hasA?{audio:{codec:'aac',numberOfChannels:2,sampleRate:SR}}:{}),fastStart:'in-memory',firstTimestampBehavior:'offset'});
if(hasA){$('info').textContent='Mixing audio...';
const off=new OfflineAudioContext(2,Math.max(1,Math.ceil(tot*SR)),SR);
const dec=async u=>{const bin=atob(u.split(',')[1]),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return off.decodeAudioData(a.buffer)};
for(let k=0;k<segs.length;k++){const g=segs[k],s=g.s,fps=s.fps||12;let ts=0;for(let i=0;i<g.a;i++)ts+=s.frames[i].h/fps;
let sceneDur=0;for(const _fr of s.frames)sceneDur+=(_fr.h||1)/fps;
const amix=(window.AvaAudioMix?window.AvaAudioMix.normAmix(s.amix):null);
const AM=window.AvaAudioMix;
const trk=[
  {u:s.auD,key:'d',d:s.d1||0,vol:(s.dv==null?((Number.isFinite(+$('dv').value)?+$('dv').value:100)):s.dv)/100,muted:!!s.dm,pan:(+s.dp||0)/100},
  {u:s.au2D,key:'m',d:s.d2||0,vol:(s.mv==null?((Number.isFinite(+$('mv').value)?+$('mv').value:40)):s.mv)/100,muted:!!s.mm,pan:(+s.mpan||0)/100},
  {u:s.au3D,key:'f',d:s.d3||0,vol:(s.fv==null?((Number.isFinite(+$('fv').value)?+$('fv').value:70)):s.fv)/100,muted:!!s.fm,pan:(+s.fp||0)/100}
];
for(const t of trk){
  if(!t.u) continue;
  if(AM && !AM.audible(amix,t.key,t.muted)) continue;
  if(!AM && t.muted) continue;
  const buf=await dec(t.u); if(!buf) continue;
  if(AM){
    const p=AM.plan({key:t.key,amix,muted:t.muted,vol:t.vol,delay:t.d,sourceDur:buf.duration,sceneDur,afIn:+s.afIn||0,afOut:+s.afOut||0});
    if(!p.audible) continue;
    const sl=AM.slice(p,ts,ts+DU[k]);
    if(sl.silent) continue;
    const outAt=T0[k]+sl.at;
    const src=off.createBufferSource(); src.buffer=buf;
    const gn=off.createGain();
    for(const pt of sl.points) gn.gain.setValueAtTime(Math.max(0,pt[1]), Math.max(0,T0[k]+pt[0]));
    src.connect(gn); let outNode=gn;
    if(off.createStereoPanner){const pn=off.createStereoPanner();pn.pan.value=Math.max(-1,Math.min(1,t.pan||0));gn.connect(pn);outNode=pn;}
    outNode.connect(off.destination);
    src.start(Math.max(0,outAt),Math.max(0,sl.offset));
    src.stop(Math.max(0,outAt+sl.dur));
    continue;
  }
  const src=off.createBufferSource(); src.buffer=buf;
  const gn=off.createGain();
  const st=T0[k]+Math.max(0,t.d-ts), en=T0[k]+DU[k];
  const afIn=Math.max(0,+s.afIn||0), afOut=Math.max(0,+s.afOut||0);
  if(en<=st) continue;
  gn.gain.setValueAtTime(0,st); gn.gain.linearRampToValueAtTime(t.vol,Math.min(en,st+afIn));
  if(afOut>0){const fo=Math.max(st+afIn,en-afOut);gn.gain.setValueAtTime(t.vol,fo);gn.gain.linearRampToValueAtTime(0,en);}else{gn.gain.setValueAtTime(t.vol,en);}
  src.connect(gn); let outNode=gn;
  if(off.createStereoPanner){const pn=off.createStereoPanner();pn.pan.value=Math.max(-1,Math.min(1,t.pan||0));gn.connect(pn);outNode=pn;}
  outNode.connect(off.destination);
  src.start(st,Math.max(0,ts-t.d)); src.stop(en);
}
const fOn=AM?AM.audible(amix,'f',!!s.fm):!s.fm;
const fvol=(s.fv==null?((Number.isFinite(+$('fv').value)?+$('fv').value:70)):s.fv)/100;
for(const c of (s.fx||[])){if(!c.b||!fOn)continue;let cs=0;for(let i=0;i<c.f&&i<s.frames.length;i++)cs+=s.frames[i].h/fps;const st=T0[k]+cs-ts,en=T0[k]+DU[k];if(st>=en||st+c.b.duration<=T0[k])continue;const src=off.createBufferSource();src.buffer=c.b;const gn=off.createGain();const g0=(c.v==null?1:c.v)*fvol; const afIn=Math.max(0,+s.afIn||0), afOut=Math.max(0,+s.afOut||0); const sst=Math.max(st,T0[k]); gn.gain.setValueAtTime(0,sst); gn.gain.linearRampToValueAtTime(g0, Math.min(en,sst+afIn)); if(afOut>0){ const fo=Math.max(sst+afIn,en-afOut); gn.gain.setValueAtTime(g0,fo); gn.gain.linearRampToValueAtTime(0,en);} else { gn.gain.setValueAtTime(g0,en);} src.connect(gn); let outNode=gn; if(off.createStereoPanner){ const pn=off.createStereoPanner(); pn.pan.value=Math.max(-1,Math.min(1,(+s.fp||0)/100)); gn.connect(pn); outNode=pn; } outNode.connect(off.destination);if(st>=T0[k])src.start(st);else src.start(T0[k],T0[k]-st);src.stop(en)}
}
const mix=await off.startRendering();
const aenc=new AudioEncoder({output:(c,m)=>mux.addAudioChunk(c,m),error:e=>{fail=e}});aenc.configure({codec:'mp4a.40.2',sampleRate:SR,numberOfChannels:2,bitrate:128000});
const L=mix.getChannelData(0),R=mix.getChannelData(1),N=mix.length;
for(let p=0;p<N;p+=SR){const n=Math.min(SR,N-p),d=new Float32Array(n*2);d.set(L.subarray(p,p+n),0);d.set(R.subarray(p,p+n),n);aenc.encode(new AudioData({format:'f32-planar',sampleRate:SR,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(p/SR*1e6),data:d}))}
await aenc.flush();if(fail)throw fail}
const venc=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error:e=>{fail=e}});venc.configure({codec:vc,width:W,height:H,bitrate:W*H>1e6?12e6:6e6,framerate:24});
const c2=mk(),x=c2.getContext('2d');let t=0,n=0;
const sampleTotal=segs.reduce((sum,g)=>{const fps=g.s.fps||12;const dur=(window.AvaTimeline&&window.AvaTimeline.rangeDuration)?window.AvaTimeline.rangeDuration(g.s.frames,fps,g.a,g.b):g.s.frames.slice(g.a,g.b+1).reduce((m,f)=>m+Math.max(1,+f.h||1)/fps,0);return sum+Math.max(1,Math.ceil(dur*fps));},0);
for(const g of segs){LM=g.s.LM;const fps=g.s.fps||12;const dur=(window.AvaTimeline&&window.AvaTimeline.rangeDuration)?window.AvaTimeline.rangeDuration(g.s.frames,fps,g.a,g.b):g.s.frames.slice(g.a,g.b+1).reduce((m,f)=>m+Math.max(1,+f.h||1)/fps,0);const steps=Math.max(1,Math.ceil(dur*fps));
for(let step=0;step<steps;step++){const sec=Math.min(dur, step/fps);const d=Math.min(1/fps, Math.max(1/fps/100, dur-sec));const smp=(window.AvaTimeline&&window.AvaTimeline.frameAtTime)?window.AvaTimeline.frameAtTime(g.s.frames,sec,fps,g.a,g.b):{index:Math.min(g.b,g.a+Math.floor(sec*fps)),tFloat:Math.min(g.b,g.a+sec*fps)};const fi=Math.max(g.a,Math.min(g.b,smp.index|0));const f=g.s.frames[fi];camDraw(x,f,g.s.bg,camAt(smp.tFloat,g.s.cam),g.s.caps,smp.tFloat,g.s.flashes||[]);const vf=new VideoFrame(c2,{timestamp:Math.round(t*1e6),duration:Math.round(d*1e6)});venc.encode(vf,{keyFrame:n%48==0});vf.close();t+=d;n++;
if(venc.encodeQueueSize>8||n%6==0){$('info').textContent='Encoding '+Math.round(n/sampleTotal*100)+'%';await new Promise(r=>setTimeout(r,0))}if(fail)throw fail}}
await venc.flush();if(fail)throw fail;mux.finalize();
const blob=new Blob([mux.target.buffer],{type:'video/mp4'}),v=document.createElement('video');v.src=URL.createObjectURL(blob);v.controls=true;v.loop=true;v.autoplay=true;v.muted=true;
show(v,'Exported at full speed as MP4 ('+total+' frames, '+tot.toFixed(1)+' s).',{b:blob,n:name});return true
}catch(e){$('info').textContent='Fast export not available here; recording in real time';return false}finally{LM=keep;if(typeof ensureSceneAudio==='function')ensureSceneAudio(SC[si]);busy=false;sync()}}
let DLP;
function _downloadShim(){return{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename||'file';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}}}
const useDL=()=>DLP||(DLP=(window.claude&&window.claude.use?window.claude.use('downloads').then(d=>d||_downloadShim()).catch(()=>_downloadShim()):Promise.resolve(_downloadShim())));
const bu=d=>{const[h,b]=d.split(','),m=h.match(/:(.*?);/)[1],bin=atob(b),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return URL.createObjectURL(new Blob([a],{type:m}))};
$('psv').onclick=async()=>{if(pre())return;const dl=await useDL();if(!dl){$('info').textContent='Saving files is not available in this view';return}$('info').textContent='Preparing project…';const p=await packAsync();p.v=1;p.scenes.forEach((s,i)=>{s.d1=SC[i].d1||0;s.d2=SC[i].d2||0;s.d3=SC[i].d3||0;s.auD=SC[i].auD||'';s.au2D=SC[i].au2D||'';s.au3D=SC[i].au3D||'';s.fx=(SC[i].fx||[]).map(c=>({n:c.n,f:c.f,v:c.v,d:c.d,dur:fxDuration(c)}))});try{await dl.save({filename:'my-animation.json',data:new Blob([JSON.stringify(p)],{type:'application/json'})});$('info').textContent='Project saved'}catch(e){$('info').textContent=e&&e.code=='declined'?'Save cancelled':'Could not save the project'}};
{const b=$('pop');b.onclick=()=>{if(b.dataset.a!='1'){b.dataset.a='1';b.textContent='Replace current project?';setTimeout(()=>{b.dataset.a='';b.textContent='Open project'},3000);return}b.dataset.a='';b.textContent='Open project';$('pif').click()}}
$('pif').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||pre())return;busy=true;$('info').textContent='Opening project...';try{clearTimeout(st);if(typeof _saveTok!=='undefined')_saveTok++;const r=JSON.parse(await f.text());if(!r||typeof r!=='object'||Array.isArray(r))throw 0;const _isRigSpec=!!(r.joints&&typeof r.joints==='object'&&Array.isArray(r.render_order));const _isRigAnim=(Array.isArray(r.local_walk_cycle_keyframes_24f)&&r.local_walk_cycle_keyframes_24f.length>0)||(Array.isArray(r.timeline_keyframes)&&r.timeline_keyframes.length>0);if(!_isRigSpec&&!_isRigAnim&&!(Array.isArray(r.scenes)&&r.scenes.length)&&!(Array.isArray(r.frames)&&r.frames.length))throw 0;await unpack(r);sync();$('info').textContent='Project opened';scheduleWave()}catch(x){console.error(x);$('info').textContent='That file is not a Flipbook project';try{sync()}catch(_){}}finally{busy=false}};
let REF=null,CAPS=[],MS=[null,null,null,null],PROPS=[],PSEL=-1,FX=[],TK={}; // Transform Keyframes per layer
const capEase=t=>1-Math.pow(1-t,3);
const capPop=t=>{const c=1.70158,c3=c+1,p=t-1;return 1+c3*p*p*p+c*p*p};
function capMotion(k,i,K){
  const type=k.an||'';
  if(!type)return {a:1,dy:0,s:1};
  const len=Math.max(1,k.b-k.a+1),n=Math.max(1,Math.min(len,parseInt(k.af,10)||6));
  const cl=v=>Math.max(0,Math.min(1,v));
  const tin=cl((i-k.a+1)/n),tout=cl((k.b-i+1)/n),e=capEase(tin);
  if(type==='fadeIn')return {a:tin,dy:0,s:1};
  if(type==='fadeOut')return {a:tout,dy:0,s:1};
  if(type==='fade')return {a:Math.min(tin,tout),dy:0,s:1};
  if(type==='slide')return {a:e,dy:(1-e)*Math.max(14,30*K),s:1};
  if(type==='pop')return {a:e,dy:0,s:.85+.15*capPop(tin)};
  return {a:1,dy:0,s:1};
}
function capDraw(t,caps,i){
  const fi=(typeof i==='number'&&isFinite(i))?i:0;
  const c=(caps||[]).filter(k=>fi>=k.a&&fi<k.b+1);
  if(!c.length)return;
  t.save();
  const K=Math.min(W,H)/540;
  t.font='600 '+34*K+'px "IBM Plex Sans",system-ui,sans-serif';
  t.textBaseline='bottom';t.lineJoin='round';
  let y=H-34*K;
  for(const k of c.reverse()){
    const align=k.al||'center',style=k.st||'solid',margin=34*K;
    const x=align==='left'?margin:(align==='right'?W-margin:W/2);
    const maxW=align==='left'||align==='right'?W-margin*2:W-120*K;
    t.textAlign=align==='left'?'left':(align==='right'?'right':'center');
    const L=[];let ln='';
    for(const w of (k.t||'').split(' ')){
      const q=ln?ln+' '+w:w;
      if(t.measureText(q).width>maxW&&ln){L.push(ln);ln=w}else ln=q
    }
    L.push(ln||'');
    const m=capMotion(k,fi,K);
    t.save();
    t.globalAlpha*=m.a;
    if(m.dy||m.s!==1){t.translate(x,y+m.dy);t.scale(m.s,m.s);t.translate(-x,-y)}
    if(style==='ghost'){t.lineWidth=2.5*K;t.strokeStyle='rgba(230,242,255,.95)';t.fillStyle='rgba(255,255,255,.18)'}
    else{t.lineWidth=7*K;t.strokeStyle='#000c';t.fillStyle='#fff'}
    for(let j=L.length-1;j>=0;j--){t.strokeText(L[j],x,y);t.fillText(L[j],x,y);y-=42*K}
    y-=8*K;
    t.restore();
  }
  t.restore()
}
$('rib').onclick=()=>$('rif').click();
$('rif').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{const i=new Image();i.onload=()=>{const c=mk(),x=c.getContext('2d'),k=Math.min(W/i.width,H/i.height);x.drawImage(i,(W-i.width*k)/2,(H-i.height*k)/2,i.width*k,i.height*k);REF=c;sync()};i.src=r.result};r.readAsDataURL(f);e.target.value=''};
$('rir').onclick=()=>{REF=null;sync()};$('rop').oninput=()=>render();
$('cpa').onclick=()=>{const t=$('cpt').value.trim();if(!t||pre())return;const af=Math.max(1,Math.min(120,parseInt($('caf').value,10)||6));CAPS.push({a:cur.f,b:cur.f+Math.max(1,+$('cpn').value|0)-1,t,al:($('cpl')&&$('cpl').value)||'left',st:($('cps')&&$('cps').value)||'ghost',an:($('ca')&&$('ca').value)||'',af});$('cpt').value='';sync()};
$('cpr').onclick=()=>{if(pre())return;CAPS=CAPS.filter(k=>!(cur.f>=k.a&&cur.f<=k.b));sync()};
let CAM=[];
function camEaseVal(){const el=$('ce'); if(!el) return 0; if(el.value==='custom'){ const n=(id,d)=>{const e=$(id); const v=e?+e.value:d; return Number.isFinite(v)?v:d;}; return {type:'cubic-bezier',x1:Math.max(0,Math.min(1,n('ceX1',0.42))),y1:n('ceY1',0),x2:Math.max(0,Math.min(1,n('ceX2',0.58))),y2:n('ceY2',1)}; } return +el.value||0;}
function camAt(i,cams=CAM,skip){if(!skip&&window.__upgradeCam){const u=window.__upgradeCam(i,cams);if(u)return u}if(typeof INTERP_MODE!=='undefined' && INTERP_MODE==='stepped'){if(!cams||!cams.length)return null;let a=null;for(const k of cams){if(+k.f<=i)a=k}if(!a)a=cams[0];return {x:+a.x,y:+a.y,z:+a.z,a:+a.a||0,tint:a.tint,attachedLayer:a.attachedLayer};}if(window.AvaTimeline&&window.AvaTimeline.sampleCameraKeys){const s=window.AvaTimeline.sampleCameraKeys(cams,i,camEaseVal());if(s)return s}if(!cams||!cams.length)return null;let a=null,b=null;for(const k of cams){if(k.f<=i)a=k;if(k.f>=i&&!b)b=k}if(!a)a=cams[0];if(!b||a===b)return {x:a.x,y:a.y,z:a.z,a:a.a||0};const t=(i-a.f)/(b.f-a.f);const m=(a.e!=null?a.e:camEaseVal());const ee=(typeof m==='object'&&window.AvaTimeline&&window.AvaTimeline.evalEase)?window.AvaTimeline.evalEase(t,m):(m===1?t*t*(3-2*t):m===2?1-(1-t)*(1-t):m===3?(t<1?0:1):t);return{x:a.x+(b.x-a.x)*ee,y:a.y+(b.y-a.y)*ee,z:a.z+(b.z-a.z)*ee,a:(a.a||0)+(((b.a||0)-(a.a||0))*ee)};}
function camDraw(t,fr,bgc,cam,caps,i,flashes){const _rf=window._renderFrame; window._renderFrame=(typeof i==='number'&&isFinite(i))?Math.floor(i):(typeof cur!=='undefined'?cur.f:0); t.save();if(cam){t.translate(W/2,H/2);t.rotate(((cam.a||0)*Math.PI)/180);t.scale(cam.z,cam.z);t.translate(-cam.x,-cam.y)} if(bgc&&bgc!=='transparent'){t.fillStyle=bgc;t.fillRect(-W,-H,W*3,H*3);} else if(bgc!=='transparent'){ /* no bg */ } compose(fr,t,{tFloat:typeof i==='number'?i:undefined, export:true});if(window.__upgradeDraw)t.draw&&window.__upgradeDraw(t,i);t.restore();if(caps)capDraw(t,caps,i);drawFlash(t,i,flashes); renderAvaFx(t); window._renderFrame=_rf;}
function camUI(){const c=camAt(cur.f)||{x:W/2,y:H/2,z:1};$('cmx').value=Math.round(c.x);$('cmy').value=Math.round(c.y);$('cmz').value=Math.round(c.z*100);$('cma').value=Math.round(c.a||0)}
const nv=(id,d)=>{const v=parseFloat($(id).value);return isNaN(v)?d:v};
$('cks').onclick=()=>{if(pre())return;const _ce=camEaseVal();const k={f:cur.f,x:nv('cmx',W/2),y:nv('cmy',H/2),z:Math.min(8,Math.max(.2,nv('cmz',100)/100)),a:nv('cma',0),e:_ce};const apply=()=>{CAM=CAM.filter(q=>q.f!=k.f);CAM.push(k);CAM.sort((a,b)=>a.f-b.f)};if(window.__timelineEdit)window.__timelineEdit('Set camera key',apply);else apply();sync()};
$('ckr').onclick=()=>{if(pre())return;const apply=()=>{CAM=CAM.filter(q=>q.f!=cur.f)};if(window.__timelineEdit)window.__timelineEdit('Remove camera key',apply);else apply();sync()};
$('ckc').onclick=()=>{if(pre())return;const apply=()=>{CAM=[]};if(window.__timelineEdit)window.__timelineEdit('Clear camera keys',apply);else apply();sync()};

function updateCamStatus(){
  const el=document.getElementById('camStatus'); if(!el) return;
  const keys=Array.isArray(CAM)?CAM.slice().sort((a,b)=>a.f-b.f):[];
  const at=keys.find(k=>+k.f===+cur.f);
  if(!keys.length){ el.textContent='Camera: no keys.'; return; }
  el.textContent='Camera: '+keys.length+' key'+(keys.length>1?'s':'')+(at?' · key on frame '+(cur.f+1):' · no key on frame '+(cur.f+1))+'.';
}
window.__updateCamStatus=updateCamStatus;
$('camPrev').onclick=()=>{if(pre())return;const keys=(Array.isArray(CAM)?CAM:[]).map(k=>+k.f).filter(Number.isFinite).sort((a,b)=>a-b); if(!keys.length){flash('No camera keys');return;} let t=null; for(let i=keys.length-1;i>=0;i--) if(keys[i]<cur.f){t=keys[i];break;} if(t==null) t=keys[keys.length-1]; if(window.__timelineGoFrame) window.__timelineGoFrame(t+1); else {cur.f=t; sync();}}
$('camNext').onclick=()=>{if(pre())return;const keys=(Array.isArray(CAM)?CAM:[]).map(k=>+k.f).filter(Number.isFinite).sort((a,b)=>a-b); if(!keys.length){flash('No camera keys');return;} let t=null; for(let i=0;i<keys.length;i++) if(keys[i]>cur.f){t=keys[i];break;} if(t==null) t=keys[0]; if(window.__timelineGoFrame) window.__timelineGoFrame(t+1); else {cur.f=t; sync();}}
function drawEasePreview(){
  const c=$('easePreview'); if(!c) return;
  const x=c.getContext('2d'), w=c.width,h=c.height, pad=10;
  x.clearRect(0,0,w,h);
  x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--panel2')||'#2c353f';
  x.fillRect(0,0,w,h);
  const mv=camEaseVal();
  const ease=(t)=> (typeof mv==='object'&&window.AvaTimeline&&window.AvaTimeline.evalEase)?window.AvaTimeline.evalEase(t,mv):(mv===1? t*t*(3-2*t) : mv===2? 1-(1-t)*(1-t) : mv===3? (t<1?0:1) : t);
  x.strokeStyle='rgba(127,127,127,.25)'; x.lineWidth=1;
  x.beginPath(); x.moveTo(pad,h-pad); x.lineTo(w-pad,h-pad); x.lineTo(w-pad,pad); x.stroke();
  x.strokeStyle='#4fb0ff'; x.lineWidth=2; x.beginPath();
  for(let i=0;i<=100;i++){
    const t=i/100; const y=ease(t);
    const px=pad + t*(w-pad*2);
    const py=(h-pad) - y*(h-pad*2);
    if(i===0) x.moveTo(px,py); else x.lineTo(px,py);
  }
  x.stroke();
  const labels={0:'Linear',1:'Ease in-out',2:'Ease out',3:'Step'};
  const lab=$('easeLabel'); if(lab) {
    const name = (typeof mv==='object'&&mv&&mv.type==='cubic-bezier') ? ('Custom cubic ('+mv.x1+','+mv.y1+','+mv.x2+','+mv.y2+')') : (labels[mv]||mv);
    lab.textContent='Easing preview: '+name;
  }
}
if($('ce')) $('ce').addEventListener('change', ()=>{ const box=$('ceCustom'); if(box) box.style.display = ($('ce').value==='custom')?'inline-flex':'none'; drawEasePreview(); }); const _ceb=$('ceCustom'); if(_ceb) _ceb.style.display = ($('ce')&&$('ce').value==='custom')?'inline-flex':'none'; ['ceX1','ceY1','ceX2','ceY2'].forEach(id=>{ const e=$(id); if(e){ e.addEventListener('input', drawEasePreview); e.addEventListener('change', drawEasePreview);} });
setTimeout(drawEasePreview,0);
function tkb(){if(pre())return;const L=+$('tkl').value;if(L<1||L>LM.length)return flash('Invalid layer'); const c=frames[cur.f]&&frames[cur.f].c[L];if(!c)return flash('No layer at this frame'); const apply=()=>{const t=c._t||[1,0,0,1,0,0]; TK[L]=TK[L]||[]; TK[L].push({f:cur.f,...t}); TK[L].sort((a,b)=>a.f-b.f)};if(window.__timelineEdit)window.__timelineEdit('Set layer key',apply);else apply(); save(); flash('Keyframe set at frame '+(cur.f+1)); sync()};
function tkr(){if(pre())return;const L=+$('tkl').value;if(L<1||L>LM.length)return flash('Invalid layer');const apply=()=>{TK[L]=TK[L]||[]; TK[L]=TK[L].filter(q=>q.f!=cur.f)};if(window.__timelineEdit)window.__timelineEdit('Remove layer key',apply);else apply(); save(); flash('Keyframe removed'); sync()};
function tkc(){if(pre())return;const apply=()=>{TK={}};if(window.__timelineEdit)window.__timelineEdit('Clear layer keys',apply);else apply(); save(); flash('All keyframes cleared'); sync()};
$('tkb').onclick=tkb;$('tkr').onclick=tkr;$('tkc').onclick=tkc;
