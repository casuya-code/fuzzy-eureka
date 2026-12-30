/* Editable vector strokes: V tool, bezier-style smoothing and draggable nodes. */
function vlist(fi,li,make){
  fi=Math.max(0,Math.floor(+fi||0));
  const fr=frames[fi];if(!fr)return [];
  if(!fr.v){if(!make)return [];fr.v={};}
  if(make&&!fr.v[li])fr.v[li]=[];
  return fr.v[li]||[];
}
function vecPush(){
  hist.push({f:cur.f,l:cur.l,vec:{f:cur.f,l:cur.l,data:JSON.stringify(frames[cur.f].v||{})}});
  if(hist.length>30)hist.shift();redo=[];
}
function vecDown(p){
  if(tool!=='vec'&&tool!=='width')return false;if(window.__procBlock&&window.__procBlock()){drw=null;if(window.__PATH)window.__PATH.drag=null;return true}if(pre())return true;
  // Queue 20 pass 2: Merge shape / Merge raster are painting modes, so a press over an
  // existing shape starts a freehand stroke (not a path/shape drag or node edit).
  const dmEl=(typeof $!=='undefined'&&$('drawMode'))?$('drawMode'):null;
  const dm=dmEl?dmEl.value:((typeof $!=='undefined'&&$('objDraw')&&!$('objDraw').checked)?'merge-raster':'object');
  const painting=(tool==='vec'&&(dm==='merge-shape'||dm==='merge-raster'));
  if(!painting&&window.__pathDown&&window.__pathDown(p)){if(typeof window.__updateVecSelList==='function')window.__updateVecSelList();return true;}
  if(tool==='width'){if(typeof flash==='function')flash('Width tool: click a vector node or drag its width handle');return true;}
  const list=vlist(cur.f,cur.l,true);
  for(let s=list.length-1;s>=0;s--){
    const pts=list[s].p||[];
    for(let i=pts.length-1;i>=0;i--){
      if(Math.hypot(pts[i][0]-p.x,pts[i][1]-p.y)<12){vecPush();drw={vecNode:1,s,i};return true}
    }
  }
  vecPush();drw={vecPath:1,pts:[[p.x,p.y,p.p||.6]]};if(typeof window.__updateVecSelList==='function')window.__updateVecSelList();return true;
}
function vecMove(r){
  // Path-node drags set PATH.drag but never set drw, so the path handler must be
  // consulted before the drw guard or node/handle dragging silently does nothing.
  const dragging=!!(drw||(window.__PATH&&window.__PATH.drag));
  if(dragging&&window.__procBlock&&window.__procBlock()){drw=null;if(window.__PATH)window.__PATH.drag=null;return true}
  if(window.__pathMove&&window.__pathMove(r))return true;
  if(!drw)return false;
  if(drw.vecPath){
    const q=drw.pts,a=q[q.length-1];
    if(Math.hypot(a[0]-r.x,a[1]-r.y)<3)return true;
    q.push([r.x,r.y,r.p||.6]);render(1);return true;
  }
  if(drw.vecNode){
    const s=vlist(cur.f,cur.l)[drw.s];if(!s)return true;
    s.p[drw.i][0]=r.x;s.p[drw.i][1]=r.y;render(1);return true;
  }
  return false;
}
function vecUp(){
  const dragging=!!(drw||(window.__PATH&&window.__PATH.drag));
  if(dragging&&window.__procBlock&&window.__procBlock()){drw=null;if(window.__PATH)window.__PATH.drag=null;return true}
  if(window.__pathUp&&window.__pathUp())return true;
  if(!drw||(!drw.vecPath&&!drw.vecNode))return false;
  if(drw.vecPath&&drw.pts.length>1){
    const modeEl = (typeof $!=='undefined' && $('drawMode')) ? $('drawMode') : null;
    const objDrawEl = (typeof $!=='undefined' && $('objDraw')) ? $('objDraw') : null;
    const mode = modeEl ? modeEl.value : ((objDrawEl && !objDrawEl.checked) ? 'merge-raster' : 'object');
    const drawPts = drw.pts;
    if(mode==='merge-raster' && typeof lc==='function'){
      // Merge mode: bake freehand stroke into raster layer instead of keeping editable vector object.
      const x = lc();
      if(x){
        const pts = drawPts;
        x.save(); x.lineCap='round'; x.lineJoin='round'; x.strokeStyle=color; x.lineWidth=+size||6; x.globalCompositeOperation='source-over'; x.globalAlpha=1;
        x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
        for(let k=1;k<pts.length-1;k++) x.quadraticCurveTo(pts[k][0],pts[k][1],(pts[k][0]+pts[k+1][0])/2,(pts[k][1]+pts[k+1][1])/2);
        if(pts.length>1) x.lineTo(pts[pts.length-1][0], pts[pts.length-1][1]);
        x.stroke(); x.restore();
      }
    } else {
      const list=vlist(cur.f,cur.l,true);
      const pts = drawPts.map(pt=>[pt[0],pt[1],pt[2]||.6,0,0,0,0,'smooth']);
      // capture pressure into a width profile when pressure varies
      const pressures = drawPts.map(pt=>Math.max(0.05, Math.min(2, (+pt[2]||0.6)/0.6)));
      const minP=Math.min(...pressures), maxP=Math.max(...pressures);
      const hasPressure = (maxP-minP) > 0.12;
      const widths = hasPressure ? pressures.map(v=>Math.round(Math.max(0.05, Math.min(3, v))*100)/100) : null;
      const shape = {p:pts,c:color,w:+size||6,cap:'round',join:'round'};
      if(widths) shape.widths = widths;
      // apply active vector brush defaults if present
      try{
        const d = window.__vecBrushDefaults||null;
        if(d){
          if(d.cap) shape.cap=d.cap;
          if(d.join) shape.join=d.join;
          if(Number.isFinite(+d.taperStart)) shape.taperStart=+d.taperStart;
          if(Number.isFinite(+d.taperEnd)) shape.taperEnd=+d.taperEnd;
          if(d.widthProfile && !widths && typeof window.__buildWidthProfile==='function'){
            shape.widths = window.__buildWidthProfile(d.widthProfile, pts.length, 1);
          }
        }
      }catch(_){ }
      if(mode==='merge-shape' && window.AvaShapes && typeof window.AvaShapes.mergeStrokeIntoShapes==='function'){
        // Merge shape mode (queue 20 pass 2): union the painted stroke geometry into selected
        // shapes or every shape touched by the stroke (open brush strokes become closed ribbons).
        const P=(window.__PATH||null);
        let selIdxs=[];
        if(P){
          if(Array.isArray(P.sels)&&P.sels.length) selIdxs=P.sels.slice();
          else if(Number.isInteger(P.sel)&&P.sel>=0&&P.sel<list.length) selIdxs=[P.sel];
        }
        let merged=null;
        try{
          merged=window.AvaShapes.mergeStrokeIntoShapes(list, selIdxs, shape, {points:drawPts, steps:12});
        }catch(_){ merged=null; }
        if(merged && merged.ok && Array.isArray(merged.shapes) && merged.shapes.length){
          const replaced=Array.isArray(merged.replaced)?merged.replaced.slice().sort((a,b)=>a-b):[];
          if(replaced.length){
            const insAt=replaced[0];
            for(let k=replaced.length-1;k>=0;k--) list.splice(replaced[k],1);
            for(let r=0;r<merged.shapes.length;r++) list.splice(insAt+r,0,merged.shapes[r]);
            if(P){ P.sel=insAt; P.sels=[]; P.node=-1; P.pivot=null; }
          } else {
            const insAt=list.length;
            for(const s of merged.shapes) list.push(s);
            if(P){ P.sel=insAt; P.sels=[]; P.node=-1; P.pivot=null; }
          }
        } else {
          list.push(shape);
        }
      } else {
        list.push(shape);
      }
    }
  }
  drw=null;save();sync();return true;
}
function vecBase(target,m,fr,i,ox,oy){
  const list=fr.v&&fr.v[i];if(!list||!list.length)return false;
  if(window.__pathRender&&window.__pathRender(target,m,fr,i,ox,oy))return true;
  target.save();if(ox||oy)target.translate(ox,oy);
  list.forEach(s=>{
    const p=s.p||[];if(!p.length)return;
    target.strokeStyle=s.c||'#16202b';target.lineCap='round';target.lineJoin='round';
    const vp=s.vp||p.map(pt=>pt[2]||.6);
    if(vp.length===p.length&&p.length>2){
      for(let k=1;k<p.length;k++){
        const pr=vp[k-1]??.6,cr=vp[k]??.6,w=(s.w||6)*(0.45+((pr+cr)/2)*0.9);
        target.lineWidth=Math.max(1,w);
        target.beginPath();target.moveTo(p[k-1][0],p[k-1][1]);
        if(k<p.length-1)target.quadraticCurveTo(p[k][0],p[k][1],(p[k][0]+p[k+1][0])/2,(p[k][1]+p[k+1][1])/2);
        else target.lineTo(p[k][0],p[k][1]);
        target.stroke();
      }
    } else {
      target.lineWidth=s.w||6;target.beginPath();target.moveTo(p[0][0],p[0][1]);
      for(let k=1;k<p.length-1;k++)target.quadraticCurveTo(p[k][0],p[k][1],(p[k][0]+p[k+1][0])/2,(p[k][1]+p[k+1][1])/2);
      if(p.length>1)target.lineTo(p[p.length-1][0],p[p.length-1][1]);
      target.stroke();
    }
  });
  target.restore();return true;
}
function vecDrawLayer(target,c,m,i,fr,ox,oy){return vecBase(target,m,fr,i,ox,oy)}
function vecDraw(c,fi){
  if((tool!=='vec'&&tool!=='width')||playing)return;const list=vlist(fi,cur.l);if(!list.length)return;
  c.save();c.fillStyle='#ff3b6b';c.strokeStyle='#fff';c.lineWidth=1.5;
  list.forEach(s=>(s.p||[]).forEach(p=>{c.beginPath();c.arc(p[0],p[1],5,0,7);c.fill();c.stroke()}));
  c.restore();if(window.__pathOverlay)window.__pathOverlay(c,fi);
}
window.__upgradeVecDown=vecDown;window.__upgradeVecMove=vecMove;window.__upgradeVecUp=vecUp;
window.__upgradeVecBase=vecBase;window.__upgradeVecDrawLayer=vecDrawLayer;window.__upgradeVecDraw=vecDraw;
window.__upgradeVecClone=(f,o)=>{o.v=f.v?JSON.parse(JSON.stringify(f.v)):{}};
window.__upgradeVecUndo=h=>{if(!h||!h.vec)return false;redo.push({f:h.vec.f,l:h.vec.l,vec:{f:h.vec.f,l:h.vec.l,data:JSON.stringify(frames[h.vec.f].v||{})}});frames[h.vec.f].v=JSON.parse(h.vec.data);return true};
window.__upgradeVecRedo=h=>{
  if(!h||!h.vec)return false;
  hist.push({f:h.vec.f,l:h.vec.l,vec:{f:h.vec.f,l:h.vec.l,data:JSON.stringify(frames[h.vec.f].v||{})}});
  frames[h.vec.f].v=JSON.parse(h.vec.data);return true;
};
