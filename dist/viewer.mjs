// Dependency-free perspective renderer. Geometry is conceptual, not BIM.
export function projectPoint([x,y,z],camera,w,h){
 const {yaw,pitch,distance,target,panX=0,panY=0}=camera;
 x-=target[0];y-=target[1];z-=target[2];
 const u=x*Math.cos(yaw)-y*Math.sin(yaw),v=x*Math.sin(yaw)+y*Math.cos(yaw);
 const up=z*Math.cos(pitch)-v*Math.sin(pitch),depth=distance-v*Math.cos(pitch)-z*Math.sin(pitch);
 const focal=Math.min(w,h)*1.22,scale=focal/Math.max(.1,depth);
 return [w/2+panX+u*scale,h/2+panY-up*scale,depth];
}
const colors={complete:['#228b79','#42bba4','#6cdbc2'],ongoing:['#805728','#c38c43','#efc478'],pending:['#22384a','#354d63','#55718a'],blocked:['#824e46','#b65e53','#e48a77'],base:['#34465a','#455f74','#698196']};
function status(t,s){return !t?'pending':s.progress[t.id]>=1-1e-8?'complete':s.blocked.some(b=>b.id===t.id)?'blocked':s.progress[t.id]>0?'ongoing':'pending';}
export function createViewer(canvas,onSelect){
 let project,state,selected='all',camera,faces=[],drag=null;
 function reset(){camera={yaw:.65,pitch:.53,distance:Math.max(27,project.floors*5.1+10),target:[5,4,project.floors*1.35],panX:0,panY:0};render();}
 function setState(p,s,floor='all'){const changed=project!==p;project=p;state=s;selected=floor;if(changed||!camera)reset();else render();}
 function render(){
  if(!project||!camera)return;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const dpr=Math.min(2,devicePixelRatio||1);canvas.width=w*dpr;canvas.height=h*dpr;const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  const p=v=>projectPoint(v,camera,w,h);let polys=[];faces=[];
  function line(a,b,color,width=1){const A=p(a),B=p(b);ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
  function box(x,y,z,X,Y,Z,key,id){const v=[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]];const sides=[[0,3,2,1],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]];
   const shades=[0,0,1,0,1,2],palette=colors[key];for(let i=0;i<sides.length;i++){const q=sides[i].map(j=>p(v[j]));if(q.some(a=>a[2]<.25))continue;const cross=(q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0]);if(cross<=0)continue;polys.push({q,depth:q.reduce((a,b)=>a+b[2],0)/4,fill:palette[shades[i]],id,key});}}
  for(let i=-5;i<=15;i++){line([i,-4,-.2],[i,12,-.2],'#2c4255',.6);line([-5,i,-.2],[15,i,-.2],'#2c4255',.6);}
  box(-1,-1,-.25,11,9,0,'base','foundation');const ft=project.tasks.filter(t=>t.phase==='foundation').at(-1);box(.1,.1,0,9.9,7.9,.4,status(ft,state),'foundation');
  for(let f=1;f<=project.floors;f++){
   const z=.4+(f-1)*2.7,t=project.tasks.find(t=>t.phase==='frame'&&t.floor===f),st=status(t,state),id=String(f),fade=selected!=='all'&&selected!==id;
   const key=fade?'pending':st;box(.2,.2,z,9.8,7.8,z+.18,key,id);
   for(const x of [.6,3.5,6.5,9.4])for(const y of [.6,4,7.4])box(x-.13,y-.13,z+.18,x+.13,y+.13,z+2.5,key,id);
   box(.15,.15,z+2.5,9.85,7.85,z+2.68,key,id);
   const service=project.tasks.find(t=>t.phase==='services'&&t.floor===f);
   if(service&&state.progress[service.id]>0&&!fade){for(const y of [2,6])box(.7,y,z+2.2,9.3,y+.12,z+2.34,status(service,state),id);}
  }
  const roof=project.tasks.find(t=>t.phase==='roof'),rh=.4+project.floors*2.7;
  for(const [a,b,c,d] of [[.1,.1,9.9,.25],[.1,7.75,9.9,7.9],[.1,.25,.25,7.75],[9.75,.25,9.9,7.75]])box(a,b,rh,c,d,rh+.55,selected==='all'||selected==='roof'?status(roof,state):'pending','roof');
  polys.sort((a,b)=>b.depth-a.depth);for(const f of polys){ctx.beginPath();f.q.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.closePath();ctx.fillStyle=f.fill;ctx.fill();ctx.strokeStyle=(selected===f.id?'#e1f5ec':'#7991a3');ctx.lineWidth=selected===f.id?1.15:.55;ctx.stroke();faces.push(f);}
 }
 function orbit(delta){if(!camera)return;camera.yaw+=delta;render();}
 function zoom(factor){if(!camera)return;camera.distance=Math.max(Math.max(17,project.floors*3.2),Math.min(110,camera.distance*factor));render();}
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,pan:e.shiftKey||e.button===1};});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(drag.pan){camera.panX+=dx;camera.panY+=dy;}else{camera.yaw+=dx*.009;camera.pitch=Math.max(.12,Math.min(1.28,camera.pitch+dy*.008));}render();});
 canvas.addEventListener('pointercancel',()=>drag=null);
 canvas.addEventListener('pointerup',e=>{if(!drag)return;const moved=Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY);drag=null;if(moved>5)return;const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const ctx=canvas.getContext('2d');for(const f of [...faces].reverse()){let inside=false;for(let i=0,j=f.q.length-1;i<f.q.length;j=i++){const a=f.q[i],b=f.q[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}if(inside){onSelect(f.id);break;}}});
 return {setState,render,orbit,zoom,reset};
}
