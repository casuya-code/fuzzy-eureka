/* Full vector path editing: bezier handles, node tools, path selection and styling. */
const PATH=window.__PATH={sel:-1,node:-1,drag:null};
const pathList=make=>vlist(cur.f,cur.l,make);
const pathSel=()=>pathList()[PATH.sel]||null;
const mod=(v,a,b)=>((v%b)+b)%b;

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
  if(tool!=='vec'||playing)return false;const list=pathList();
  for(let s=list.length-1;s>=0;s--){
    const nodes=list[s].p||[];
    if(s===PATH.sel&&PATH.node>=0&&nodes[PATH.node]){
      const n=nodes[PATH.node],hi=handleIn(n,nodes[PATH.node-1]),ho=handleOut(n,nodes[PATH.node+1]);
      const hin={x:n[0]+hi.x,y:n[1]+hi.y},hout={x:n[0]+ho.x,y:n[1]+ho.y};
      if(Math.hypot(hin.x-p.x,hin.y-p.y)<10){vecPush();PATH.drag={kind:'in',s,i:PATH.node};return true}
      if(Math.hypot(hout.x-p.x,hout.y-p.y)<10){vecPush();PATH.drag={kind:'out',s,i:PATH.node};return true}
    }
    for(let i=nodes.length-1;i>=0;i--){
      if(Math.hypot(nodes[i][0]-p.x,nodes[i][1]-p.y)<12){PATH.sel=s;PATH.node=i;vecPush();PATH.drag={kind:'node',s,i};render();return true}
    }
    for(let i=0;i<nodes.length;i++){
      const a=nodes[i],b=nodes[(i+1)%nodes.length];if(i===nodes.length-1&&!list[s].closed)break;
      const vx=b[0]-a[0],vy=b[1]-a[1],l2=vx*vx+vy*vy||1;
      const t=Math.max(0,Math.min(1,((p.x-a[0])*vx+(p.y-a[1])*vy)/l2));
      if(Math.hypot(a[0]+vx*t-p.x,a[1]+vy*t-p.y)<8){
        vecPush();nodes.splice(i+1,0,[p.x,p.y,p.p||.6,0,0,0,0,'smooth']);PATH.sel=s;PATH.node=i+1;render();return true;
      }
    }
  }
  return false;
}
function pathMove(r){
  if(!PATH.drag)return false;const s=pathList()[PATH.drag.s],n=s&&s.p&&s.p[PATH.drag.i];if(!n)return true;
  if(PATH.drag.kind==='node'){n[0]=r.x;n[1]=r.y}
  else if(PATH.drag.kind==='in'){n[3]=r.x-n[0];n[4]=r.y-n[1]}
  else {n[5]=r.x-n[0];n[6]=r.y-n[1]}
  render();return true;
}
function pathUp(){if(!PATH.drag)return false;PATH.drag=null;save();sync();return true}
function pathOverlay(c,fi){
  if(tool!=='vec'||playing)return;const list=vlist(fi,cur.l);const s=list[PATH.sel];if(!s)return;
  c.save();c.lineWidth=1.5;c.strokeStyle='#7df9ff';c.fillStyle='#fff';
  (s.p||[]).forEach((n,i)=>{
    c.beginPath();c.arc(n[0],n[1],i===PATH.node?7:5,0,7);c.fill();c.stroke();
    if(i===PATH.node){
      const hi=handleIn(n,s.p[i-1]),ho=handleOut(n,s.p[i+1]);
      [['#ffd166',n[0]+hi.x,n[1]+hi.y],['#ff8fb1',n[0]+ho.x,n[1]+ho.y]].forEach(([col,x,y])=>{
        c.strokeStyle=col;c.beginPath();c.moveTo(n[0],n[1]);c.lineTo(x,y);c.stroke();c.fillStyle=col;c.beginPath();c.arc(x,y,4,0,7);c.fill();c.fillStyle='#fff';
      });
    }
  });c.restore();
}
function pathEdit(fn,msg){
  const s=pathSel();if(!s)return flash('Select a vector stroke first');
  vecPush();fn(s);save();sync();render();flash(msg);
}
function pathSelect(step){
  const list=pathList();if(!list.length)return flash('No vector strokes on this frame');
  PATH.sel=mod((PATH.sel<0?0:PATH.sel+step),list.length);PATH.node=-1;render();flash('Vector stroke '+(PATH.sel+1)+' selected');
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
  const a=ns[best],b=ns[(best+1)%ns.length];ns.splice(best+1,0,[(a[0]+b[0])/2,(a[1]+b[1])/2,.6,0,0,0,0,'smooth']);PATH.node=best+1;
},'Node added');
$('pathDelNode').onclick=()=>pathEdit(s=>{
  const ns=s.p||[];if(PATH.node<0||ns.length<3)return;ns.splice(PATH.node,1);PATH.node=-1;
},'Node deleted');
$('pathStyle').onclick=()=>pathEdit(s=>{s.c=$('pathColor').value;s.w=Math.max(1,+$('pathW').value||6)},'Stroke style applied');

window.__pathDown=pathDown;window.__pathMove=pathMove;window.__pathUp=pathUp;
window.__pathRender=pathRender;window.__pathOverlay=pathOverlay;
window.__pathSelect=i=>{const list=pathList();if(i>=0&&i<list.length){PATH.sel=i;PATH.node=-1;render()}};
window.__pathData=()=>PATH;
