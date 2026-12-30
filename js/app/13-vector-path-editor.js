/* Full vector path editing: bezier handles, node tools, path selection and styling. */
const PATH=window.__PATH={sel:-1,node:-1,drag:null,sels:[],pivot:null,gradHandle:null,gradStop:-1,gradShape:-1};
const pathList=make=>vlist(cur.f,cur.l,make);
const pathSel=()=>pathList()[PATH.sel]||null;
const mod=(v,a,b)=>((v%b)+b)%b;
const vecSelIdxs=()=>{const list=pathList();if(PATH.sels&&PATH.sels.length)return PATH.sels.filter(i=>i>=0&&i<list.length);if(PATH.sel>=0&&PATH.sel<list.length)return[PATH.sel];return[]};
function vecToggleShapeSel(i,additive){
  const list=pathList();if(i<0||i>=list.length)return false;
  if(!additive){PATH.sels=[];PATH.sel=i;PATH.node=-1;}
  else if((!PATH.sels||!PATH.sels.length)&&PATH.sel>=0&&PATH.sel<list.length){PATH.sels=[PATH.sel];}
  PATH.pivot=null;
  if(PATH.sels.indexOf(i)>=0){PATH.sels=PATH.sels.filter(x=>x!==i);}
  else{PATH.sels.push(i);PATH.sel=i;PATH.node=-1;}
  if(typeof render==='function')render();
  if(typeof flash==='function')flash(PATH.sels.length?'Vector shapes selected ('+PATH.sels.length+')':'Vector selection cleared');
  if(typeof window!=='undefined'&&typeof window.__updateVecSelList==='function')window.__updateVecSelList();
  return true;
}
function updateVecSelList(){
  const box=document.getElementById('vecShapeSelBox');
  if(!box)return;
  let list=[];
  try{ list=pathList(); }catch(e){}
  if(!list.length){box.innerHTML='No vector shapes on this layer';if(typeof window.__syncVecWidthUI==='function')window.__syncVecWidthUI();return}
  const selArr=vecSelIdxs();
  box.innerHTML=list.map((sh,i)=>`<button data-i="${i}" class="${selArr.indexOf(i)>=0?' sel':''}" title="Vector shape ${i+1}">${i+1}</button>`).join('');
  box.onclick=function(e){
    const el=e.target;
    if(!el||typeof el.closest!=='function')return;
    const b=el.closest('button');
    if(!b||!b.dataset)return;
    if(e.shiftKey)vecToggleShapeSel(+b.dataset.i,true);else vecToggleShapeSel(+b.dataset.i,false);
  };
  if(typeof window.__syncVecWidthUI==='function')window.__syncVecWidthUI();
  if(typeof window.__syncInkUI==='function')window.__syncInkUI();
}
window.__updateVecSelList=updateVecSelList;

/* Post-57 C8: gradient handle snapping + on-canvas stop bar geometry helpers. */
function _gradChecked(id, dflt){ const el=document.getElementById(id); return el ? !!el.checked : !!dflt; }
function gradientStopBar(shape){
  const SH=window.AvaShapes; if(!shape||!SH||!SH.gradientStopBarRect) return null;
  const cw=(typeof W==='number'?W:((typeof cv!=='undefined'&&cv&&cv.width)||540));
  const ch=(typeof H==='number'?H:((typeof cv!=='undefined'&&cv&&cv.height)||540));
  return SH.gradientStopBarRect(shape, cw, ch);
}
function snapGradientHandlePoint(x, y){
  const gridOn=_gradChecked('snapOn',false), centerOn=_gradChecked('snapCenter',true);
  const pointOn=_gradChecked('snapPoint',false), objOn=_gradChecked('snapObj',true);
  if(!gridOn&&!centerOn&&!pointOn&&!objOn) return {x:x,y:y};
  const gEl=document.getElementById('gridSize');
  const g=Math.max(2, +((gEl&&gEl.value)||32)||32);
  const th=Math.max(8, g/3);
  let best=null, bd=Infinity;
  if(pointOn||objOn){
    try{
      const list=pathList();
      for(const sh of list){
        for(const n of (sh.p||[])){
          if(!Array.isArray(n)) continue;
          const nx=+n[0]||0, ny=+n[1]||0, d=Math.hypot(nx-x,ny-y);
          if(d<=th&&d<bd){ bd=d; best=[nx,ny]; }
        }
      }
    }catch(_){ }
  }
  if(best) return {x:best[0], y:best[1]};
  let nx=x, ny=y;
  if(gridOn){ nx=Math.round(nx/g)*g; ny=Math.round(ny/g)*g; }
  if(centerOn){
    const Wc=(typeof W==='number'?W:540), Hc=(typeof H==='number'?H:540);
    const cth=Math.max(8, Math.min(Wc,Hc)*0.02);
    [0,Wc/2,Wc].some(function(tx){ if(Math.abs(nx-tx)<=cth){ nx=tx; return true; } return false; });
    [0,Hc/2,Hc].some(function(ty){ if(Math.abs(ny-ty)<=cth){ ny=ty; return true; } return false; });
  }
  return {x:nx, y:ny};
}

/* Post-57 C6: multi-selection transform box helpers. */
function vecGeomSnap(s){
  return {
    p: s.p?JSON.parse(JSON.stringify(s.p)):null,
    fill: s.fill?JSON.parse(JSON.stringify(s.fill)):null,
    widths: Array.isArray(s.widths)?s.widths.slice():null,
    widthProfile: s.widthProfile!=null?JSON.parse(JSON.stringify(s.widthProfile)):null
  };
}
function vecGeomRestore(s,snap){
  if(!s||!snap)return;
  if(snap.p) s.p=JSON.parse(JSON.stringify(snap.p)); else delete s.p;
  if(snap.fill) s.fill=JSON.parse(JSON.stringify(snap.fill)); else delete s.fill;
  if(snap.widths) s.widths=snap.widths.slice(); else delete s.widths;
  if(snap.widthProfile!=null) s.widthProfile=JSON.parse(JSON.stringify(snap.widthProfile)); else delete s.widthProfile;
}
function vecGeomBox(list,idxs){
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const si of idxs){ const sh=list[si]; for(const n of ((sh&&sh.p)||[])){
    if(!Array.isArray(n))continue;
    const x=+n[0]||0, y=+n[1]||0;
    if(x<minX)minX=x; if(y<minY)minY=y; if(x>maxX)maxX=x; if(y>maxY)maxY=y;
  }}
  if(!isFinite(minX))return null;
  return {minX,minY,maxX,maxY};
}
function vecMultiHandleList(bb,pivot){
  const bx=bb.minX-8, by=bb.minY-8, bw=(bb.maxX-bb.minX)+16, bh=(bb.maxY-bb.minY)+16;
  const cx=bb.minX+(bb.maxX-bb.minX)/2, cy=bb.minY+(bb.maxY-bb.minY)/2;
  const piv=pivot||{x:cx,y:cy};
  return {
    bx,by,bw,bh,pivot:piv,
    scale:[
      {id:'nw',x:bx,y:by,gx:bb.minX,gy:bb.minY,ax:bb.maxX,ay:bb.maxY,sx:true,sy:true},
      {id:'ne',x:bx+bw,y:by,gx:bb.maxX,gy:bb.minY,ax:bb.minX,ay:bb.maxY,sx:true,sy:true},
      {id:'sw',x:bx,y:by+bh,gx:bb.minX,gy:bb.maxY,ax:bb.maxX,ay:bb.minY,sx:true,sy:true},
      {id:'se',x:bx+bw,y:by+bh,gx:bb.maxX,gy:bb.maxY,ax:bb.minX,ay:bb.minY,sx:true,sy:true},
      {id:'n',x:bx+bw/2,y:by,gx:cx,gy:bb.minY,ax:cx,ay:bb.maxY,sx:false,sy:true},
      {id:'s',x:bx+bw/2,y:by+bh,gx:cx,gy:bb.maxY,ax:cx,ay:bb.minY,sx:false,sy:true},
      {id:'w',x:bx,y:by+bh/2,gx:bb.minX,gy:cy,ax:bb.maxX,ay:cy,sx:true,sy:false},
      {id:'e',x:bx+bw,y:by+bh/2,gx:bb.maxX,gy:cy,ax:bb.minX,ay:cy,sx:true,sy:false}
    ],
    rot:{x:bx+bw/2,y:by-18}
  };
}

function handleIn(n,prev){
  if(n[7]==='corner')return {x:0,y:0};
  if(n.length>4&&(n[3]||n[4]))return {x:n[3],y:n[4]};
  const p=prev||n;return {x:-(p[0]-n[0])/6,y:-(p[1]-n[1])/6};
}
function handleOut(n,next){
  if(n[7]==='corner')return {x:0,y:0};
  if(n.length>6&&(n[5]||n[6]))return {x:n[5],y:n[6]};
  const q=next||n;return {x:(q[0]-n[0])/6,y:(q[1]-n[1])/6};
}
function pathRender(target,m,fr,i,ox,oy){
  const list=fr.v&&fr.v[i];if(!list||!list.length)return false;let drew=false;
  target.save();if(ox||oy)target.translate(ox,oy);
  list.forEach((s,si)=>{
    const p=s.p||[];if(p.length<2)return;drew=true;
    target.strokeStyle=s.c||'#16202b';target.lineWidth=s.w||6;target.lineCap='round';target.lineJoin='round';
    target.beginPath();target.moveTo(p[0][0],p[0][1]);
    for(let k=0;k<p.length-1;k++){
      const a=p[k],b=p[k+1],h1=handleOut(a,b),h2=handleIn(b,a);
      target.bezierCurveTo(a[0]+h1.x,a[1]+h1.y,b[0]+h2.x,b[1]+h2.y,b[0],b[1]);
    }
    if(s.closed&&p.length>2){const a=p[p.length-1],b=p[0],h1=handleOut(a,b),h2=handleIn(b,a);target.bezierCurveTo(a[0]+h1.x,a[1]+h1.y,b[0]+h2.x,b[1]+h2.y,b[0],b[1]);target.closePath()}
    target.stroke();
  });
  target.restore();return drew;
}
function pathDown(p){
  if(tool!=='vec'&&tool!=='width')return false;
  if(playing)return false;
  if(window.__procBlock&&window.__procBlock()){PATH.drag=null;return true}
  const list=pathList();
  // post-57 C7: dedicated Width tool. Click a width handle/node or stroke to pick a node,
  // drag any node's right-hand width handle to edit its multiplier on canvas.
  if(tool==='width'){
    const SH=window.AvaShapes;
    const cand=[]; const sel0=vecSelIdxs();
    sel0.forEach(i=>{if(cand.indexOf(i)<0)cand.push(i)});
    for(let s=list.length-1;s>=0;s--){if(cand.indexOf(s)<0)cand.push(s)}
    for(const si of cand){
      const sh=list[si]; if(!sh)continue; const nodes=sh.p||[];
      for(let i=nodes.length-1;i>=0;i--){
        const n=nodes[i]; if(!Array.isArray(n))continue;
        const wm=SH?SH.widthAtNode(sh,i):((Array.isArray(sh.widths)&&sh.widths[i]!=null)?(+sh.widths[i]||1):1);
        const ringR=Math.max(8,6+(sh.w||6)*0.25*wm);
        if(Math.hypot(n[0]+ringR-p.x,n[1]-p.y)<11){
          PATH.sels=[]; PATH.sel=si; PATH.node=i; vecPush();
          PATH.drag={kind:'width',s:si,i:i,baseR:Math.max(8,6+(sh.w||6)*0.25),cx:n[0]};
          render(); return true;
        }
      }
    }
    for(const si of cand){
      const sh=list[si]; if(!sh)continue; const nodes=sh.p||[];
      for(let i=nodes.length-1;i>=0;i--){
        const n=nodes[i]; if(!Array.isArray(n))continue;
        if(Math.hypot(n[0]-p.x,n[1]-p.y)<12){
          PATH.sels=[]; PATH.sel=si; PATH.node=i; render(); return true;
        }
      }
    }
    let best=null, bestD=Infinity;
    for(const si of cand){
      const sh=list[si]; if(!sh)continue; const nodes=sh.p||[]; const pad=Math.max(4,(+sh.w||6)/2);
      for(let i=0;i<nodes.length;i++){
        const a=nodes[i], b=nodes[(i+1)%nodes.length];
        if(i===nodes.length-1&&!sh.closed)break;
        const vx=b[0]-a[0], vy=b[1]-a[1], l2=vx*vx+vy*vy||1;
        const t=Math.max(0,Math.min(1,((p.x-a[0])*vx+(p.y-a[1])*vy)/l2));
        const d=Math.hypot(a[0]+vx*t-p.x,a[1]+vy*t-p.y);
        if(d<bestD){ const da=Math.hypot(a[0]-p.x,a[1]-p.y), db=Math.hypot(b[0]-p.x,b[1]-p.y);
          bestD=d; best={si:si,ni:da<=db?i:((i+1)%nodes.length),pad:pad}; }
      }
    }
    if(best&&bestD<=Math.max(12,best.pad+6)){
      PATH.sels=[]; PATH.sel=best.si; PATH.node=best.ni; render(); return true;
    }
    return false;
  }
  // Multi-selection transform box (8 scale handles + rotation handle + pivot; box transform scoped).
  const multiIdxs=((PATH.sels&&PATH.sels.length>1)?PATH.sels.filter(i=>i>=0&&i<list.length):[]);
  if(multiIdxs.length>1 && !(p&&p.shift)){
    const bb=vecGeomBox(list,multiIdxs);
    if(bb){
      const H=vecMultiHandleList(bb,PATH.pivot);
      for(const c0 of H.scale){
        if(Math.hypot(c0.x-p.x,c0.y-p.y)<10){
          vecPush();
          PATH.drag={kind:'mscale',p0:{x:p.x,y:p.y},gx:c0.gx,gy:c0.gy,ax:c0.ax,ay:c0.ay,axisX:c0.sx,axisY:c0.sy,
            items:multiIdxs.map(i=>({idx:i,snap:vecGeomSnap(list[i])}))};
          return true;
        }
      }
      if(Math.hypot(H.rot.x-p.x,H.rot.y-p.y)<10){
        vecPush();
        PATH.drag={kind:'mrotate',pivot:H.pivot,startA:Math.atan2(p.y-H.pivot.y,p.x-H.pivot.x),
          items:multiIdxs.map(i=>({idx:i,snap:vecGeomSnap(list[i])}))};
        return true;
      }
      if(Math.hypot(H.pivot.x-p.x,H.pivot.y-p.y)<9){
        PATH.drag={kind:'mpivot',pivot:{x:H.pivot.x,y:H.pivot.y}};
        return true;
      }
      if(p.x>=H.bx&&p.x<=H.bx+H.bw&&p.y>=H.by&&p.y<=H.by+H.bh){
        vecPush();
        PATH.drag={kind:'mmove',p0:{x:p.x,y:p.y},
          items:multiIdxs.map(i=>({idx:i,snap:vecGeomSnap(list[i])}))};
        return true;
      }
    }
  }
  // Gradient handles for selected shape (post-57 C8: snap + on-canvas stop bar before endpoint handles on the bar).
  const ss = list[PATH.sel];
  if(ss && ss.fill){
    const f=ss.fill;
    const gtype=String(f.type||'').toLowerCase();
    if(gtype==='linear'||gtype==='radial'){
      const SH=window.AvaShapes;
      const bar=gradientStopBar(ss);
      if(bar&&SH){
        const stops=SH.normalizeStops(f.stops);
        for(let i=stops.length-1;i>=0;i--){
          const mx=bar.x+(+stops[i].o||0)*bar.w, my=bar.y+bar.h+7;
          if(Math.hypot(mx-p.x,my-p.y)<10){
            vecPush();
            PATH.gradHandle='gs'; PATH.gradStop=i; PATH.gradShape=PATH.sel;
            PATH.drag={kind:'gs',s:PATH.sel,idx:i,stops0:JSON.parse(JSON.stringify(stops)),bar:bar};
            render(); return true;
          }
        }
        if(p.x>=bar.x-4&&p.x<=bar.x+bar.w+4&&p.y>=bar.y-6&&p.y<=bar.y+bar.h+16){
          const offset=Math.max(0,Math.min(1,(p.x-bar.x)/bar.w));
          const res=SH.addGradientStopAt(stops,offset);
          vecPush();
          f.stops=res.stops;
          PATH.gradHandle='gs'; PATH.gradStop=res.index; PATH.gradShape=PATH.sel;
          if(typeof window.__syncVecStopsUI==='function') window.__syncVecStopsUI();
          if(typeof markThumb==='function') markThumb(cur.f);
          save(); sync(); render(); return true;
        }
      }
    }
    if(gtype==='linear' && [f.x0,f.y0,f.x1,f.y1].every(Number.isFinite)){
      if(Math.hypot(f.x0-p.x,f.y0-p.y)<10){ vecPush(); PATH.gradHandle='g0'; PATH.gradStop=-1; PATH.gradShape=PATH.sel; PATH.drag={kind:'g0',s:PATH.sel}; return true; }
      if(Math.hypot(f.x1-p.x,f.y1-p.y)<10){ vecPush(); PATH.gradHandle='g1'; PATH.gradStop=-1; PATH.gradShape=PATH.sel; PATH.drag={kind:'g1',s:PATH.sel}; return true; }
    } else if(gtype==='radial' && [f.cx,f.cy,f.r1].every(Number.isFinite)){
      const rx=f.cx+(+f.r1||0), ry=f.cy;
      const fx = Number.isFinite(+f.fx) ? +f.fx : +f.cx;
      const fy = Number.isFinite(+f.fy) ? +f.fy : +f.cy;
      if(Math.hypot(rx-p.x,ry-p.y)<10){ vecPush(); PATH.gradHandle='gr'; PATH.gradStop=-1; PATH.gradShape=PATH.sel; PATH.drag={kind:'gr',s:PATH.sel}; return true; }
      if(Math.hypot(fx-p.x,fy-p.y)<10){ vecPush(); PATH.gradHandle='gf'; PATH.gradStop=-1; PATH.gradShape=PATH.sel; PATH.drag={kind:'gf',s:PATH.sel}; return true; }
      if(Math.hypot(f.cx-p.x,f.cy-p.y)<10){ vecPush(); PATH.gradHandle='gc'; PATH.gradStop=-1; PATH.gradShape=PATH.sel; PATH.drag={kind:'gc',s:PATH.sel}; return true; }
    }
  }
  // BBox scale handles for selected shape
  if(ss && (ss.p||[]).length){
    const pts=ss.p||[]; let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const n of pts){ if(n[0]<minX)minX=n[0]; if(n[1]<minY)minY=n[1]; if(n[0]>maxX)maxX=n[0]; if(n[1]>maxY)maxY=n[1]; }
    const bx=minX-6, by=minY-6, bw=(maxX-minX)+12, bh=(maxY-minY)+12;
    const corners=[
      {id:'nw',x:bx,y:by,ax:maxX,ay:maxY,sx:minX,sy:minY},
      {id:'ne',x:bx+bw,y:by,ax:minX,ay:maxY,sx:maxX,sy:minY},
      {id:'sw',x:bx,y:by+bh,ax:maxX,ay:minY,sx:minX,sy:maxY},
      {id:'se',x:bx+bw,y:by+bh,ax:minX,ay:minY,sx:maxX,sy:maxY}
    ];
    for(const c0 of corners){
      if(Math.hypot(c0.x-p.x,c0.y-p.y)<10){
        vecPush();
        PATH.drag={kind:'scale',s:PATH.sel,corner:c0.id,ax:c0.ax,ay:c0.ay,sx:c0.sx,sy:c0.sy,pts:JSON.parse(JSON.stringify(pts)),fill:ss.fill?JSON.parse(JSON.stringify(ss.fill)):null,bbox:{minX,maxX,minY,maxY}};
        return true;
      }
    }
    // rotate handle (top middle)
    const rxh=bx+bw/2, ryh=by-18;
    if(Math.hypot(rxh-p.x,ryh-p.y)<10){
      const cxp=minX+(maxX-minX)/2, cyp=minY+(maxY-minY)/2;
      vecPush();
      PATH.drag={kind:'rotate',s:PATH.sel,cx:cxp,cy:cyp,startA:Math.atan2(p.y-cyp,p.x-cxp),pts:JSON.parse(JSON.stringify(pts)),fill:ss.fill?JSON.parse(JSON.stringify(ss.fill)):null};
      return true;
    }
  }
  for(let s=list.length-1;s>=0;s--){
    const nodes=list[s].p||[];
    if(s===PATH.sel&&PATH.node>=0&&nodes[PATH.node]){
      const n=nodes[PATH.node],hi=handleIn(n,nodes[PATH.node-1]),ho=handleOut(n,nodes[PATH.node+1]);
      const hin={x:n[0]+hi.x,y:n[1]+hi.y},hout={x:n[0]+ho.x,y:n[1]+ho.y};
      const wm=(Array.isArray(list[s].widths)&&list[s].widths[PATH.node]!=null)?(+list[s].widths[PATH.node]||1):1;
      const ringR=Math.max(8, 6 + (list[s].w||6)*0.25*wm);
      const wh={x:n[0]+ringR,y:n[1]};
      if(Math.hypot(wh.x-p.x,wh.y-p.y)<10){vecPush();PATH.drag={kind:'width',s,i:PATH.node,baseR:Math.max(8, 6 + (list[s].w||6)*0.25),cx:n[0]};return true}
      if(Math.hypot(hin.x-p.x,hin.y-p.y)<10){vecPush();PATH.drag={kind:'in',s,i:PATH.node};return true}
      if(Math.hypot(hout.x-p.x,hout.y-p.y)<10){vecPush();PATH.drag={kind:'out',s,i:PATH.node};return true}
    }
    for(let i=nodes.length-1;i>=0;i--){
      if(Math.hypot(nodes[i][0]-p.x,nodes[i][1]-p.y)<12){
        if(p&&p.shift){vecToggleShapeSel(s,true);}
        else{PATH.sels=[];PATH.sel=s;PATH.node=i;vecPush();PATH.drag={kind:'node',s,i};}
        render();return true}
    }
    for(let i=0;i<nodes.length;i++){
      const a=nodes[i],b=nodes[(i+1)%nodes.length];if(i===nodes.length-1&&!list[s].closed)break;
      const vx=b[0]-a[0],vy=b[1]-a[1],l2=vx*vx+vy*vy||1;
      const t=Math.max(0,Math.min(1,((p.x-a[0])*vx+(p.y-a[1])*vy)/l2));
      if(Math.hypot(a[0]+vx*t-p.x,a[1]+vy*t-p.y)<8){
        vecPush();nodes.splice(i+1,0,[p.x,p.y,p.p||.6,0,0,0,0,'smooth']);if(Array.isArray(s.widths)&&s.widths.length===nodes.length-1){const w0=+s.widths[i]||1,w1=+s.widths[(i+1)%(nodes.length-1)]||1;s.widths.splice(i+1,0,Math.round(((w0+w1)/2)*100)/100);}PATH.sel=s;PATH.node=i+1;render();return true;
      }
    }
  }
  // Whole-shape drag/select (basic on-stage manipulation)
  for(let s=list.length-1;s>=0;s--){
    const sh=list[s], pts=sh.p||[]; if(pts.length<1) continue;
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const n of pts){ if(n[0]<minX)minX=n[0]; if(n[1]<minY)minY=n[1]; if(n[0]>maxX)maxX=n[0]; if(n[1]>maxY)maxY=n[1]; }
    const pad=Math.max(6, (+sh.w||2)/2 + 4);
    const inside = p.x>=minX-pad && p.x<=maxX+pad && p.y>=minY-pad && p.y<=maxY+pad;
    if(inside){ if(p&&p.shift){vecToggleShapeSel(s,true);}else{PATH.sels=[];PATH.sel=s; PATH.node=-1; vecPush(); PATH.drag={kind:'shape',s,ox:p.x,oy:p.y,pts:JSON.parse(JSON.stringify(pts))};} render(); return true; }
  }
  return false;
}
function pathMove(r){
  if(!PATH.drag)return false;
  if(window.__procBlock&&window.__procBlock()){PATH.drag=null;return true}
  const dkind=PATH.drag.kind||'';
  if(dkind==='mpivot'){
    PATH.pivot={x:r.x,y:r.y}; render(); return true;
  }
  if(dkind==='mscale'||dkind==='mrotate'||dkind==='mmove'){
    const o=PATH.drag, list=pathList(), SH=window.AvaShapes;
    let xf;
    if(dkind==='mmove'){
      xf={originX:0,originY:0,scaleX:1,scaleY:1,translateX:r.x-o.p0.x,translateY:r.y-o.p0.y};
    } else if(dkind==='mrotate'){
      const ang=Math.atan2(r.y-o.pivot.y,r.x-o.pivot.x)-o.startA;
      xf={originX:o.pivot.x,originY:o.pivot.y,scaleX:1,scaleY:1,rotate:ang};
    } else {
      const dx=r.x-o.p0.x, dy=r.y-o.p0.y;
      const clampS=v=>Math.max(-20,Math.min(20,v));
      const fixS=v=>Math.abs(v)<0.01?(v<0?-0.01:0.01):v;
      let sx=1, sy=1;
      if(o.axisX&&Math.abs(o.gx-o.ax)>0.001) sx=fixS(clampS((o.gx+dx-o.ax)/(o.gx-o.ax)));
      if(o.axisY&&Math.abs(o.gy-o.ay)>0.001) sy=fixS(clampS((o.gy+dy-o.ay)/(o.gy-o.ay)));
      xf={originX:o.ax||0,originY:o.ay||0,scaleX:sx,scaleY:sy,rotate:0};
    }
    for(const it of (o.items||[])){
      const sh=list[it.idx]; if(!sh) continue;
      vecGeomRestore(sh,it.snap);
      if(SH&&SH.transformShapeGeometry) SH.transformShapeGeometry(sh,xf);
      else {
        for(const n of (sh.p||[])){
          if(!Array.isArray(n))continue;
          const nx=(+n[0]||0)*xf.scaleX+(xf.translateX||0), ny=(+n[1]||0)*xf.scaleY+(xf.translateY||0);
          n[0]=nx; n[1]=ny;
        }
      }
    }
    render(); return true;
  }
  const s=pathList()[PATH.drag.s]; if(!s) return true;
  if(PATH.drag.kind==='shape'){
    const o=PATH.drag; const dx=r.x-o.ox, dy=r.y-o.oy;
    s.p=(o.pts||[]).map(pt=>{ const n=pt.slice(); n[0]=(n[0]||0)+dx; n[1]=(n[1]||0)+dy; return n; });
    // move gradient fill with shape (basic)
    if(s.fill && s.fill.type==='linear' && [s.fill.x0,s.fill.y0,s.fill.x1,s.fill.y1].every(Number.isFinite)){
      if(o.fill0==null){ o.fill0={x0:s.fill.x0,y0:s.fill.y0,x1:s.fill.x1,y1:s.fill.y1}; }
      s.fill.x0=o.fill0.x0+dx; s.fill.y0=o.fill0.y0+dy; s.fill.x1=o.fill0.x1+dx; s.fill.y1=o.fill0.y1+dy;
    } else if(s.fill && s.fill.type==='radial' && [s.fill.cx,s.fill.cy].every(Number.isFinite)){
      if(o.fill0==null){ o.fill0={cx:s.fill.cx,cy:s.fill.cy,fx:s.fill.fx,fy:s.fill.fy,r1:s.fill.r1}; }
      s.fill.cx=o.fill0.cx+dx; s.fill.cy=o.fill0.cy+dy;
      if(Number.isFinite(+o.fill0.fx)) s.fill.fx=+o.fill0.fx+dx;
      if(Number.isFinite(+o.fill0.fy)) s.fill.fy=+o.fill0.fy+dy;
    }
    render(); return true;
  }
  const SHG=window.AvaShapes;
  if(PATH.drag.kind==='gs' && s.fill){
    const o=PATH.drag; if(!SHG) return true;
    const off=Math.max(0,Math.min(1,(r.x-o.bar.x)/o.bar.w));
    const res=SHG.moveGradientStop(o.stops0,o.idx,off);
    s.fill.stops=res.stops; o.idx=res.index; PATH.gradStop=res.index;
    if(typeof window.__syncVecStopsUI==='function') window.__syncVecStopsUI();
    render(); return true;
  }
  if(PATH.drag.kind==='g0' && s.fill){ const sp=snapGradientHandlePoint(r.x,r.y); s.fill.x0=sp.x; s.fill.y0=sp.y; render(); return true; }
  if(PATH.drag.kind==='g1' && s.fill){ const sp=snapGradientHandlePoint(r.x,r.y); s.fill.x1=sp.x; s.fill.y1=sp.y; render(); return true; }
  if(PATH.drag.kind==='gc' && s.fill){
    const sp=snapGradientHandlePoint(r.x,r.y);
    const dx=(+s.fill.cx||0)-(+ (Number.isFinite(+s.fill.fx)?s.fill.fx:s.fill.cx) ||0);
    const dy=(+s.fill.cy||0)-(+ (Number.isFinite(+s.fill.fy)?s.fill.fy:s.fill.cy) ||0);
    s.fill.cx=sp.x; s.fill.cy=sp.y;
    if(s.fill.fx!=null||s.fill.fy!=null){ s.fill.fx=sp.x-dx; s.fill.fy=sp.y-dy; }
    if(SHG&&SHG.clampGradientFill) SHG.clampGradientFill(s.fill);
    render(); return true;
  }
  if(PATH.drag.kind==='gf' && s.fill){ const sp=snapGradientHandlePoint(r.x,r.y); s.fill.fx=sp.x; s.fill.fy=sp.y; if(SHG&&SHG.clampGradientFill) SHG.clampGradientFill(s.fill); render(); return true; }
  if(PATH.drag.kind==='gr' && s.fill){
    const dx=r.x-(+s.fill.cx||0), dy=r.y-(+s.fill.cy||0);
    s.fill.r1=Math.max(1, Math.min(100000, Math.hypot(dx,dy)));
    if(SHG&&SHG.clampGradientFill) SHG.clampGradientFill(s.fill);
    render(); return true;
  }
  if(PATH.drag.kind==='scale'){
    const o=PATH.drag; const bb=o.bbox; const bw=Math.max(1, bb.maxX-bb.minX); const bh=Math.max(1, bb.maxY-bb.minY);
    // scale based on movement of dragged corner relative to anchor
    const ox = o.sx - o.ax, oy = o.sy - o.ay;
    const nx = r.x - o.ax, ny = r.y - o.ay;
    const sx = Math.abs(ox)<0.001 ? 1 : (nx/ox);
    const sy = Math.abs(oy)<0.001 ? 1 : (ny/oy);
    const clampS=v=>Math.max(-20, Math.min(20, v));
    const ssx=clampS(sx), ssy=clampS(sy);
    s.p=(o.pts||[]).map(pt=>{ const npt=pt.slice(); npt[0]=o.ax + (npt[0]-o.ax)*ssx; npt[1]=o.ay + (npt[1]-o.ay)*ssy; return npt; });
    // scale gradient too
    if(o.fill && s.fill && s.fill.type==='linear' && [o.fill.x0,o.fill.y0,o.fill.x1,o.fill.y1].every(Number.isFinite)){
      s.fill.x0=o.ax + (o.fill.x0-o.ax)*ssx; s.fill.y0=o.ay + (o.fill.y0-o.ay)*ssy;
      s.fill.x1=o.ax + (o.fill.x1-o.ax)*ssx; s.fill.y1=o.ay + (o.fill.y1-o.ay)*ssy;
    } else if(o.fill && s.fill && s.fill.type==='radial' && [o.fill.cx,o.fill.cy,o.fill.r1].every(Number.isFinite)){
      s.fill.cx=o.ax + (o.fill.cx-o.ax)*ssx; s.fill.cy=o.ay + (o.fill.cy-o.ay)*ssy;
      if(Number.isFinite(+o.fill.fx)) s.fill.fx=o.ax + (o.fill.fx-o.ax)*ssx;
      if(Number.isFinite(+o.fill.fy)) s.fill.fy=o.ay + (o.fill.fy-o.ay)*ssy;
      s.fill.r1=Math.max(1, (+o.fill.r1||1) * ((Math.abs(ssx)+Math.abs(ssy))/2));
    }
    render(); return true;
  }
  if(PATH.drag.kind==='rotate'){
    const o=PATH.drag; const ang=Math.atan2(r.y-o.cy,r.x-o.cx)-o.startA; const cos=Math.cos(ang), sin=Math.sin(ang);
    const rot=(x,y)=>{ const dx=x-o.cx, dy=y-o.cy; return [o.cx + dx*cos - dy*sin, o.cy + dx*sin + dy*cos]; };
    s.p=(o.pts||[]).map(pt=>{ const npt=pt.slice(); const [x,y]=rot(npt[0]||0,npt[1]||0); npt[0]=x; npt[1]=y; return npt; });
    if(o.fill && s.fill && s.fill.type==='linear' && [o.fill.x0,o.fill.y0,o.fill.x1,o.fill.y1].every(Number.isFinite)){
      const p0=rot(o.fill.x0,o.fill.y0), p1=rot(o.fill.x1,o.fill.y1); s.fill.x0=p0[0]; s.fill.y0=p0[1]; s.fill.x1=p1[0]; s.fill.y1=p1[1];
    } else if(o.fill && s.fill && s.fill.type==='radial' && [o.fill.cx,o.fill.cy].every(Number.isFinite)){
      const pc=rot(o.fill.cx,o.fill.cy); s.fill.cx=pc[0]; s.fill.cy=pc[1];
      if(Number.isFinite(+o.fill.fx) && Number.isFinite(+o.fill.fy)){ const pf=rot(o.fill.fx,o.fill.fy); s.fill.fx=pf[0]; s.fill.fy=pf[1]; }
    }
    render(); return true;
  }
  const n=s.p&&s.p[PATH.drag.i];if(!n)return true;
  if(PATH.drag.kind==='width'){
    const baseR = PATH.drag.baseR || 8;
    const dx = Math.max(0, r.x - (PATH.drag.cx ?? n[0]));
    const wm = Math.max(0.05, Math.min(3, dx / baseR));
    if(!Array.isArray(s.widths) || s.widths.length !== s.p.length) s.widths = s.p.map(()=>1);
    s.widths[PATH.drag.i] = Math.round(wm*100)/100;
    const sel=document.getElementById('vsWidthNode'); const mul=document.getElementById('vsWidthMul'); const val=document.getElementById('vsWidthVal');
    if(sel) sel.value=String(PATH.drag.i); if(mul) mul.value=String(s.widths[PATH.drag.i]); if(val) val.textContent=String(s.widths[PATH.drag.i].toFixed(2))+'x';
    if(typeof window.__drawVecWidthGraph==='function') window.__drawVecWidthGraph();
    if(typeof window.__drawVecStrokePreview==='function') window.__drawVecStrokePreview();
    render();return true;
  }
  if(PATH.drag.kind==='node'){n[0]=r.x;n[1]=r.y}
  else if(PATH.drag.kind==='in'){n[3]=r.x-n[0];n[4]=r.y-n[1]}
  else {n[5]=r.x-n[0];n[6]=r.y-n[1]}
  render();return true;
}
function pathUp(){if(!PATH.drag)return false;if(window.__procBlock&&window.__procBlock()){PATH.drag=null;return true}const k=PATH.drag.kind||'';PATH.drag=null;if(k==='mpivot'){render();return true}if(k==='mscale'||k==='mmove')PATH.pivot=null;if(k==='width'&&typeof window.__syncVecWidthUI==='function')window.__syncVecWidthUI();if(k==='gs'&&typeof window.__syncVecStopsUI==='function')window.__syncVecStopsUI();save();sync();return true}
function pathOverlay(c,fi){
  if((tool!=='vec'&&tool!=='width')||playing)return;const list=vlist(fi,cur.l);const s=list[PATH.sel];if(!s)return;
  const isWidthTool=(tool==='width');
  c.save();c.lineWidth=1.5;c.strokeStyle='#7df9ff';c.fillStyle='#fff';
  const pts=s.p||[];
  const selIdxs=(Array.isArray(PATH.sels)&&PATH.sels.length)?PATH.sels.filter(i=>Number.isInteger(i)&&i>=0&&i<list.length):((PATH.sel>=0&&PATH.sel<list.length)?[PATH.sel]:[]);
  const multi=selIdxs.length>1;
  if(multi&&!isWidthTool){
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const si2 of selIdxs){ const ss=list[si2]; for(const n of ((ss&&ss.p)||[])){ if(n[0]<minX)minX=n[0]; if(n[1]<minY)minY=n[1]; if(n[0]>maxX)maxX=n[0]; if(n[1]>maxY)maxY=n[1]; } }
    if(isFinite(minX)){
      const bb={minX,minY,maxX,maxY};
      const H=vecMultiHandleList(bb,PATH.pivot);
      c.save(); c.setLineDash([6,4]); c.strokeStyle='rgba(255,209,102,.9)'; c.lineWidth=2; c.strokeRect(H.bx,H.by,H.bw,H.bh); c.setLineDash([]);
      c.fillStyle='rgba(255,209,102,.12)'; c.fillRect(H.bx,H.by,H.bw,H.bh);
      c.strokeStyle='rgba(255,209,102,.9)'; c.lineWidth=1.5;
      c.beginPath(); c.moveTo(H.rot.x,H.by); c.lineTo(H.rot.x,H.rot.y+5); c.stroke();
      c.fillStyle='#ffd166'; c.beginPath(); c.arc(H.rot.x,H.rot.y,5,0,Math.PI*2); c.fill(); c.stroke();
      c.fillStyle='#ffd166'; c.strokeStyle='#3a2a00'; c.lineWidth=1;
      H.scale.forEach(c0=>{ c.beginPath(); c.rect(c0.x-4,c0.y-4,8,8); c.fill(); c.stroke(); });
      c.strokeStyle='#7df9ff'; c.lineWidth=1.5;
      c.beginPath(); c.arc(H.pivot.x,H.pivot.y,6,0,Math.PI*2); c.stroke();
      c.beginPath(); c.moveTo(H.pivot.x-9,H.pivot.y); c.lineTo(H.pivot.x+9,H.pivot.y); c.moveTo(H.pivot.x,H.pivot.y-9); c.lineTo(H.pivot.x,H.pivot.y+9); c.stroke();
      c.fillStyle='#fff'; c.font='11px sans-serif'; c.fillText(selIdxs.length+' shapes selected', H.bx, H.by-6);
      c.restore();
    }
  }
  if(pts.length&&!isWidthTool){
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const n of pts){ if(n[0]<minX)minX=n[0]; if(n[1]<minY)minY=n[1]; if(n[0]>maxX)maxX=n[0]; if(n[1]>maxY)maxY=n[1]; }
    const bx=minX-6, by=minY-6, bw=(maxX-minX)+12, bh=(maxY-minY)+12;
    c.save(); c.setLineDash([4,3]); c.strokeStyle='rgba(125,249,255,.65)'; c.strokeRect(bx,by,bw,bh); c.restore();
    // scale handles
    c.save(); c.fillStyle='#7df9ff'; c.strokeStyle='#16303a'; c.lineWidth=1;
    [[bx,by],[bx+bw,by],[bx,by+bh],[bx+bw,by+bh]].forEach(([hx,hy])=>{ c.beginPath(); c.rect(hx-4,hy-4,8,8); c.fill(); c.stroke(); });
    // rotate handle
    const rxh=bx+bw/2, ryh=by-18;
    c.beginPath(); c.moveTo(rxh,by); c.lineTo(rxh,ryh+5); c.stroke();
    c.beginPath(); c.arc(rxh,ryh,5,0,Math.PI*2); c.fillStyle='#ffd166'; c.fill(); c.stroke();
    c.restore();
  }
  // post-57 C7: dedicated Width tool overlay - per-node width rings + draggable right-hand handles.
  if(isWidthTool){
    const SH=window.AvaShapes;
    const shapes=selIdxs.map(i=>list[i]).filter(Boolean);
    shapes.forEach((sh)=>{
      const nodes=sh.p||[];
      nodes.forEach((n,i)=>{
        const wm=SH?SH.widthAtNode(sh,i):((Array.isArray(sh.widths)&&sh.widths[i]!=null)?(+sh.widths[i]||1):1);
        const eff=SH?SH.effectiveWidthAt(sh,i):wm;
        const ringR=Math.max(8,6+(sh.w||6)*0.25*wm);
        const active=(sh===s&&i===PATH.node);
        c.beginPath(); c.arc(n[0],n[1],active?7:4.5,0,Math.PI*2); c.fillStyle=active?'#fff':'#ffe6a8'; c.fill(); c.strokeStyle='#16303a'; c.lineWidth=1.2; c.stroke();
        c.save(); c.strokeStyle=active?'#8ee7ff':'rgba(255,255,255,.45)'; c.lineWidth=active?1.8:1.1; c.beginPath(); c.arc(n[0],n[1],ringR,0,Math.PI*2); c.stroke(); c.restore();
        c.beginPath(); c.arc(n[0]+ringR,n[1],active?5:3.5,0,Math.PI*2); c.fillStyle=active?'#8ee7ff':'rgba(142,231,255,.75)'; c.fill(); c.strokeStyle='#16303a'; c.lineWidth=1; c.stroke();
        if(active){ c.save(); c.fillStyle='#fff'; c.font='10px sans-serif'; c.fillText('w'+wm.toFixed(2)+' eff '+eff.toFixed(2), n[0]+10, n[1]-10); c.restore(); }
      });
    });
    c.restore(); return;
  }
  // Gradient handles (basic)
  const f=s.fill;
  if(f && f.type==='linear' && [f.x0,f.y0,f.x1,f.y1].every(Number.isFinite)){
    c.save(); c.strokeStyle='#8fffad'; c.fillStyle='#8fffad';
    c.beginPath(); c.moveTo(f.x0,f.y0); c.lineTo(f.x1,f.y1); c.stroke();
    [[f.x0,f.y0],[f.x1,f.y1]].forEach(([x,y],idx)=>{ c.beginPath(); c.arc(x,y,6,0,7); c.fill(); c.fillStyle='#16301d'; c.fillText(idx?'B':'A',x+8,y-8); c.fillStyle='#8fffad'; });
    c.restore();
  } else if(f && f.type==='radial' && [f.cx,f.cy,f.r1].every(Number.isFinite)){
    const rx=f.cx+(+f.r1||0), ry=f.cy;
    const fx = Number.isFinite(+f.fx) ? +f.fx : +f.cx;
    const fy = Number.isFinite(+f.fy) ? +f.fy : +f.cy;
    c.save(); c.strokeStyle='#8fffad'; c.fillStyle='#8fffad';
    c.beginPath(); c.arc(f.cx,f.cy,Math.max(1,+f.r1||1),0,Math.PI*2); c.stroke();
    c.beginPath(); c.moveTo(f.cx,f.cy); c.lineTo(rx,ry); c.stroke();
    c.beginPath(); c.moveTo(f.cx,f.cy); c.lineTo(fx,fy); c.stroke();
    c.beginPath(); c.arc(f.cx,f.cy,6,0,7); c.fill();
    c.beginPath(); c.arc(rx,ry,5,0,7); c.fill();
    c.fillStyle='#ffd166'; c.beginPath(); c.arc(fx,fy,5,0,7); c.fill();
    c.fillStyle='#16301d'; c.fillText('C',f.cx+8,f.cy-8); c.fillText('R',rx+8,ry-8); c.fillText('F',fx+8,fy-8);
    c.restore();
  }
  // post-57 C8: on-canvas gradient stop bar (drag stop markers to reorder/offset, click bar to add, Delete removes).
  if(f && (f.type==='linear'||f.type==='radial') && window.AvaShapes){
    const SH=window.AvaShapes, bar=gradientStopBar(s);
    if(bar){
      const stops=SH.normalizeStops(f.stops);
      c.save();
      c.fillStyle='#10161d';
      try{ SH.applyFillStyle(c,{type:'linear',x0:bar.x,y0:bar.y,x1:bar.x+bar.w,y1:bar.y,stops:stops}); }catch(_){}
      c.fillRect(bar.x,bar.y,bar.w,bar.h);
      c.strokeStyle='rgba(255,255,255,.8)'; c.lineWidth=1; c.strokeRect(bar.x+0.5,bar.y+0.5,bar.w-1,bar.h-1);
      stops.forEach((st,i)=>{
        const mx=bar.x+(+st.o||0)*bar.w, my=bar.y+bar.h+7;
        const sel=(PATH.gradHandle==='gs'&&PATH.gradStop===i);
        c.beginPath(); c.arc(mx,my,sel?5.5:4.5,0,Math.PI*2);
        c.fillStyle=st.c||'#000'; c.fill();
        c.strokeStyle=sel?'#ffd166':'#fff'; c.lineWidth=sel?2:1; c.stroke();
      });
      c.fillStyle='#ffd166'; c.font='9px sans-serif';
      c.fillText('stops: drag / click bar to add / Del',bar.x,bar.y-4);
      c.restore();
    }
  }
  pts.forEach((n,i)=>{
    const wm=(Array.isArray(s.widths)&&s.widths[i]!=null)?(+s.widths[i]||1):1;
    const r=i===PATH.node?7:5;
    c.beginPath();c.arc(n[0],n[1],r,0,7);c.fill();c.stroke();
    // width indicator ring (shows per-node width multiplier)
    if(Array.isArray(s.widths) || i===PATH.node){
      c.save(); c.strokeStyle='rgba(255,255,255,0.35)'; c.lineWidth=1; c.beginPath(); c.arc(n[0],n[1],Math.max(8, 6 + (s.w||6)*0.25*wm),0,Math.PI*2); c.stroke(); c.restore();
    }
    if(i===PATH.node){
      const hi=handleIn(n,s.p[i-1]),ho=handleOut(n,s.p[i+1]);
      [['#ffd166',n[0]+hi.x,n[1]+hi.y],['#ff8fb1',n[0]+ho.x,n[1]+ho.y]].forEach(([col,x,y])=>{
        c.strokeStyle=col;c.beginPath();c.moveTo(n[0],n[1]);c.lineTo(x,y);c.stroke();c.fillStyle=col;c.beginPath();c.arc(x,y,4,0,7);c.fill();c.fillStyle='#fff';
      });
      const ringR=Math.max(8, 6 + (s.w||6)*0.25*wm);
      c.save(); c.fillStyle='#8ee7ff'; c.strokeStyle='#16303a'; c.lineWidth=1; c.beginPath(); c.arc(n[0]+ringR,n[1],4,0,Math.PI*2); c.fill(); c.stroke(); c.restore();
      c.save(); c.fillStyle='#fff'; c.font='10px sans-serif'; c.fillText('w'+wm.toFixed(2), n[0]+10, n[1]-10); c.restore();
    }
  });c.restore();
}
function pathEdit(fn,msg){
  if(window.__procBlock&&window.__procBlock())return; const s=pathSel();if(!s)return flash('Select a vector stroke first');
  vecPush();fn(s);save();sync();render();flash(msg);
}
function pathSelect(step){
  const list=pathList();if(!list.length)return flash('No vector strokes on this frame');
  PATH.sel=mod((PATH.sel<0?0:PATH.sel+step),list.length);PATH.node=-1;PATH.sels=[];PATH.pivot=null;render();flash('Vector stroke '+(PATH.sel+1)+' selected');
}
function pathNodeType(type){
  pathEdit(s=>{
    const ns=s.p||[],target=PATH.node>=0?[ns[PATH.node]]:ns;
    target.forEach(n=>{
      const idx=ns.indexOf(n),prev=ns[idx-1],next=ns[idx+1];
      n[3]=type==='smooth'?(prev?-(prev[0]-n[0])/6:0):0;n[4]=type==='smooth'?(prev?-(prev[1]-n[1])/6:0):0;
      n[5]=type==='smooth'?(next?(next[0]-n[0])/6:0):0;n[6]=type==='smooth'?(next?(next[1]-n[1])/6:0):0;
      n[7]=type;
    });
  },type==='smooth'?'Smooth handles set':'Corner point set');
}
$('pathSelPrev').onclick=()=>pathSelect(-1);
$('pathSelNext').onclick=()=>pathSelect(1);
$('pathClose').onclick=()=>pathEdit(s=>s.closed=true,'Path closed');
$('pathSmooth').onclick=()=>pathNodeType('smooth');
$('pathCorner').onclick=()=>pathNodeType('corner');
$('pathAddNode').onclick=()=>pathEdit(s=>{
  const ns=s.p||[];if(ns.length<2)return;let best=0,bd=Infinity;
  for(let i=0;i<ns.length;i++){
    const a=ns[i],b=ns[(i+1)%ns.length];if(i===ns.length-1&&!s.closed)break;
    const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d<bd){bd=d;best=i}
  }
  const a=ns[best],b=ns[(best+1)%ns.length];ns.splice(best+1,0,[(a[0]+b[0])/2,(a[1]+b[1])/2,.6,0,0,0,0,'smooth']);
  if(Array.isArray(s.widths)&&s.widths.length===ns.length-1){const w0=+s.widths[best]||1,w1=+s.widths[(best+1)%(ns.length-1)]||1;s.widths.splice(best+1,0,Math.round(((w0+w1)/2)*100)/100);}
  PATH.node=best+1;
},'Node added');
$('pathDelNode').onclick=()=>pathEdit(s=>{
  const ns=s.p||[];if(PATH.node<0||ns.length<3)return;const idx=PATH.node;ns.splice(idx,1);if(Array.isArray(s.widths)&&s.widths.length===ns.length+1)s.widths.splice(idx,1);PATH.node=-1;
},'Node deleted');
$('pathDelStroke').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return; const list=pathList(); if(!list.length || PATH.sel<0 || !list[PATH.sel]) return flash('Select a vector stroke first');
  vecPush(); list.splice(PATH.sel,1); PATH.sel=Math.min(PATH.sel, list.length-1); PATH.node=-1; save(); sync(); render(); flash('Vector stroke deleted');
};
$('pathSimplify') && ($('pathSimplify').onclick=()=>pathEdit(s=>{
  const ns=s.p||[]; if(ns.length<3) return;
  const tol=2.0;
  const out=[ns[0]], kept=[0];
  for(let i=1;i<ns.length-1;i++){
    const a=out[out.length-1], b=ns[i], c=ns[i+1];
    const abx=b[0]-a[0], aby=b[1]-a[1];
    const bcx=c[0]-b[0], bcy=c[1]-b[1];
    const cross=Math.abs(abx*bcy-aby*bcx);
    const distAB=Math.hypot(abx,aby);
    const distBC=Math.hypot(bcx,bcy);
    const nearStraight = cross < 1.5 && distAB < 60;
    const tiny = distAB < tol;
    if(tiny || nearStraight) continue;
    out.push(b); kept.push(i);
  }
  out.push(ns[ns.length-1]); kept.push(ns.length-1);
  if(out.length>=2 && out.length<=ns.length){
    s.p=out;
    if(Array.isArray(s.widths) && s.widths.length===ns.length) s.widths=kept.map(i=>s.widths[i]);
    if(Array.isArray(s.widthProfile) && s.widthProfile.length===ns.length) s.widthProfile=kept.map(i=>s.widthProfile[i]);
  }
  PATH.node=-1;
},'Path simplified'));
$('pathReverse') && ($('pathReverse').onclick=()=>pathEdit(s=>{
  const ns=s.p||[]; if(ns.length<2) return;
  s.p = ns.slice().reverse().map(n=>{
    if(!Array.isArray(n)) return n;
    const c=n.slice();
    // swap in/out handles (indices 3,4 <-> 5,6) to preserve curve shape on reverse
    const hasIn = c.length>4;
    const hasOut = c.length>5;
    const inX = hasIn ? (+c[3]||0) : 0, inY = c.length>4 ? (+c[4]||0) : 0;
    const outX = hasOut ? (+c[5]||0) : 0, outY = c.length>6 ? (+c[6]||0) : 0;
    if(hasIn || hasOut){
      if(c.length<5) c.length=5;
      c[3]=outX; c[4]=outY;
      if(c.length<7) c.length=7;
      c[5]=inX; c[6]=inY;
    }
    return c;
  });
  if(Array.isArray(s.widths) && s.widths.length===ns.length) s.widths = s.widths.slice().reverse();
  if(Array.isArray(s.widthProfile) && s.widthProfile.length===ns.length) s.widthProfile = s.widthProfile.slice().reverse();
  if(Array.isArray(s.hints)) s.hints = s.hints.map(pair=>Array.isArray(pair)?[Math.max(0,Math.min(ns.length-1,ns.length-1-Math.floor(+pair[0]||0))),pair[1]]:pair);
  PATH.node = (PATH.node>=0 && PATH.node<ns.length) ? (ns.length-1-PATH.node) : -1;
},'Path reversed'));
$('pathDup') && ($('pathDup').onclick=()=>{
  if(window.__procBlock&&window.__procBlock())return; const list=pathList(); if(!list.length || PATH.sel<0 || !list[PATH.sel]) return flash('Select a vector stroke first');
  vecPush();
  const copy=JSON.parse(JSON.stringify(list[PATH.sel]));
  if(Array.isArray(copy.p)) copy.p = copy.p.map(pt=>{ const n=pt.slice(); n[0]=(n[0]||0)+10; n[1]=(n[1]||0)+10; return n; });
  list.splice(PATH.sel+1,0,copy);
  PATH.sel=PATH.sel+1; PATH.node=-1;
  save(); sync(); render(); flash('Vector stroke duplicated');
});
$('pathStyle').onclick=()=>pathEdit(s=>{s.c=$('pathColor').value;s.w=Math.max(1,+$('pathW').value||6)},'Stroke style applied');

/* Post-57 C8: keyboard nudge/delete for selected gradient handle or stop marker.
   Called from the global keydown handler in 08-frames-manual-boot.js via window.__vecGradKey. */
window.__vecGradKey=function(e){
  if(typeof tool==='undefined'||tool!=='vec'||typeof playing!=='undefined'&&playing) return false;
  const tg=e.target||{};
  const tag=String(tg.tagName||'').toLowerCase();
  if((tag==='input'&&tg.type!=='range'&&tg.type!=='checkbox')||tag==='select'||tag==='textarea'||tg.isContentEditable) return false;
  const s=pathSel(); if(!s||!s.fill) return false;
  const SH=window.AvaShapes; if(!SH) return false;
  const k=e.key;
  const arrow=(k==='ArrowLeft'||k==='ArrowRight'||k==='ArrowUp'||k==='ArrowDown');
  const del=(k==='Delete'||k==='Backspace');
  const h=PATH.gradHandle;
  if(!h||PATH.gradShape!==PATH.sel) return false;
  const syncUI=function(){ if(typeof window.__syncVecStopsUI==='function') window.__syncVecStopsUI(); if(typeof markThumb==='function') markThumb(cur.f); render(); save(); sync(); };
  if(h==='gs'){
    const stops=SH.normalizeStops(s.fill.stops);
    let idx=PATH.gradStop; if(idx<0||idx>=stops.length){ idx=Math.max(0,Math.min(stops.length-1,idx||0)); PATH.gradStop=idx; }
    if(del){
      e.preventDefault(); e.stopPropagation();
      if(stops.length<=2){ if(typeof flash==='function') flash('A gradient needs at least 2 stops'); return true; }
      vecPush();
      const out=SH.removeGradientStop(stops,idx);
      s.fill.stops=out; PATH.gradStop=Math.max(0,Math.min(out.length-1,idx));
      syncUI(); if(typeof flash==='function') flash('Gradient stop deleted');
      return true;
    }
    if(k!=='ArrowLeft'&&k!=='ArrowRight') return false;
    e.preventDefault(); e.stopPropagation();
    const step=e.shiftKey?0.05:0.01;
    const res=SH.moveGradientStop(stops,idx,stops[idx].o+(k==='ArrowRight'?step:-step));
    vecPush(); s.fill.stops=res.stops; PATH.gradStop=res.index;
    syncUI(); return true;
  }
  if(!arrow||!h) return false;
  e.preventDefault(); e.stopPropagation();
  const step=e.shiftKey?10:1;
  const dx=(k==='ArrowRight'?step:(k==='ArrowLeft'?-step:0));
  const dy=(k==='ArrowDown'?step:(k==='ArrowUp'?-step:0));
  const f=s.fill;
  vecPush();
  if(h==='g0'){ f.x0=(+f.x0||0)+dx; f.y0=(+f.y0||0)+dy; }
  else if(h==='g1'){ f.x1=(+f.x1||0)+dx; f.y1=(+f.y1||0)+dy; }
  else if(h==='gc'){ f.cx=(+f.cx||0)+dx; f.cy=(+f.cy||0)+dy; if(f.fx!=null||f.fy!=null){ f.fx=(+f.fx||0)+dx; f.fy=(+f.fy||0)+dy; } }
  else if(h==='gf'){ f.fx=(Number.isFinite(+f.fx)?+f.fx:+f.cx)+dx; f.fy=(Number.isFinite(+f.fy)?+f.fy:+f.cy)+dy; }
  else if(h==='gr'){ const ds=(k==='ArrowRight'||k==='ArrowUp')?step:((k==='ArrowLeft'||k==='ArrowDown')?-step:0); f.r1=Math.max(1,Math.min(100000,(+f.r1||1)+ds)); }
  else return false;
  if(SH.clampGradientFill) SH.clampGradientFill(f);
  syncUI();
  return true;
};

window.__pathDown=function(p){const r=pathDown(p);updateVecSelList();return r;};
window.__pathMove=pathMove;window.__pathUp=pathUp;
window.__pathRender=pathRender;window.__pathOverlay=pathOverlay;
window.__snapGradientHandlePoint=snapGradientHandlePoint;
window.__gradientStopBar=gradientStopBar;
window.__pathSelect=i=>{const list=pathList();if(i>=0&&i<list.length){PATH.sel=i;PATH.node=-1;PATH.sels=[];PATH.pivot=null;render();if(typeof window.__updateVecSelList==='function')window.__updateVecSelList()}};
window.__pathData=()=>PATH;
