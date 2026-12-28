// Dependency-free perspective renderer. Geometry is conceptual, not BIM.
export function projectPoint([x,y,z],camera,w,h){
 const {yaw,pitch,distance,target,panX=0,panY=0}=camera;
 x-=target[0];y-=target[1];z-=target[2];
 const u=x*Math.cos(yaw)-y*Math.sin(yaw),v=x*Math.sin(yaw)+y*Math.cos(yaw);
 const up=z*Math.cos(pitch)-v*Math.sin(pitch),depth=distance-v*Math.cos(pitch)-z*Math.sin(pitch);
 const focal=Math.min(w,h)*1.55,scale=focal/Math.max(.1,depth);
 return [w/2+panX+u*scale,h/2+panY-up*scale,depth];
}
const colors={complete:['#228b79','#42bba4','#6cdbc2'],ongoing:['#805728','#c38c43','#efc478'],pending:['#22384a','#354d63','#55718a'],blocked:['#824e46','#b65e53','#e48a77'],base:['#34465a','#455f74','#698196'],concrete:['#768392','#9ba8af','#c3cdd0'],wall:['#b0a99a','#d1c9b8','#e4ddcd'],glass:['#204e69','#31799a','#69b7c6'],metal:['#4b5b67','#677f8a','#a0b3bb'],door:['#655243','#9c7f5e','#bfa389'],roof:['#546472','#738595','#9aabb8'],pipe:['#35799a','#5ba5c4','#84cee3'],finish:['#a59b83','#c8bca2','#dfd2b4']};
export const modelModes=['progress','completed','structure','cutaway'];
export function componentStatus(t,s){return !t?'pending':s.progress[t.id]>=1-1e-8?'complete':s.blocked.some(b=>b.id===t.id)?'blocked':s.progress[t.id]>0?'ongoing':'pending';}
export function buildGeometry(project,s,mode='progress',selected='all'){
 const out=[],H=3.05,preview=mode==='completed',cutaway=mode==='cutaway',structure=mode==='structure';
 const roof=project.tasks.find(t=>t.phase==='roof'),finish=project.tasks.find(t=>t.phase==='finish'&&t.name==='Interior finishes'),foundation=project.tasks.filter(t=>t.phase==='foundation').at(-1);
 const add=(x,y,z,X,Y,Z,task,id,component,material='concrete',shell=false)=>{
  if(X<=x||Y<=y||Z<=z)return;
  const state=task?componentStatus(task,s):'base';
  if(structure&&shell)return;
  if(cutaway&&selected!=='all'&&id!=='foundation'&&id!==selected)return;
  const fade=selected!=='all'&&id!==selected&&id!=='foundation';
  let alpha=preview?1:state==='pending'&&shell?.22:1;
  if(fade&&!cutaway)alpha*=.35;
  const palette=preview?material:state==='base'?'base':state==='complete'&&['glass','metal','door','pipe'].includes(material)?material:state;
  out.push({bounds:[x,y,z,X,Y,Z],id,component,task:task?.name||'Site platform',state,palette,alpha,material});
 };
 add(-1.2,-1.2,-.28,11.2,9.2,0,null,'foundation','Site platform','base');
 add(.05,.05,0,9.95,7.95,.42,foundation,'foundation','Foundation slab','concrete');
 // Segmented exterior wall bays leave real openings for glazed windows and entrance doors.
 function bay(axis,a,b,p,z,t,id,isDoor){
  const thick=.20,wall=(u,v,l,h,mat='wall',component='Exterior wall')=>{
   if(axis==='x')add(u,p,l,v,p+thick,h,t,id,component,mat,true);
   else add(p,u,l,p+thick,v,h,t,id,component,mat,true);
  };
  const mid=(a+b)/2,half=isDoor?.65:Math.min(.84,(b-a)*.31),lo=mid-half,hi=mid+half,bottom=z+(isDoor?.19:.88),top=z+2.40;
  wall(a,lo,z+.19,z+H-.18);wall(hi,b,z+.19,z+H-.18);
  if(!isDoor)wall(lo,hi,z+.19,bottom);wall(lo,hi,top,z+H-.18);
  const insert=(u,v,l,h,mat,component)=>{
   if(axis==='x')add(u,p+.045,l,v,p+thick-.045,h,t,id,component,mat,true);
   else add(p+.045,u,l,p+thick-.045,v,h,t,id,component,mat,true);
  };
  insert(lo+.06,hi-.06,bottom+.055,top-.055,isDoor?'door':'glass',isDoor?'Entrance door':'Window glazing');
  for(const [u,v] of [[lo,lo+.065],[hi-.065,hi],[mid-.035,mid+.035]])insert(u,v,bottom,top,'metal',isDoor?'Door frame':'Window frame');
  for(const [l,h] of [[bottom,bottom+.065],[top-.065,top]])insert(lo,hi,l,h,'metal',isDoor?'Door frame':'Window frame');
  if(!isDoor)insert(lo,hi,bottom+(top-bottom)*.50-.025,bottom+(top-bottom)*.50+.025,'metal','Window mullion');
 }
 for(let f=1;f<=project.floors;f++){
  const id=String(f),z=.42+(f-1)*H,frame=project.tasks.find(t=>t.phase==='frame'&&t.floor===f),service=project.tasks.find(t=>t.phase==='services'&&t.floor===f);
  add(.18,.18,z,9.82,7.82,z+.18,frame,id,'Floor slab','concrete');
  for(const x of [.42,3.45,6.55,9.58])for(const y of [.42,4,7.58])add(x-.135,y-.135,z+.18,x+.135,y+.135,z+H-.18,frame,id,'Structural column','concrete');
  for(const y of [.36,3.93,7.55])add(.25,y,z+H-.40,9.75,y+.14,z+H-.18,frame,id,'Structural beam','concrete');
  for(const x of [.36,3.38,6.48,9.45])add(x,.25,z+H-.40,x+.14,7.75,z+H-.18,frame,id,'Structural beam','concrete');
  if(!cutaway){
   for(const p of [.18,7.62])for(let i=0;i<3;i++){const a=[.30,3.55,6.65][i],b=[3.35,6.45,9.70][i];bay('x',a,b,p,z,roof,id,f===1&&p===.18&&i===1);}
   for(const p of [.18,9.62])for(let i=0;i<2;i++)bay('y',[.42,4.12][i],[3.88,7.58][i],p,z,roof,id,false);
  }
  // Interior partitions, doors, stair core and service routing are conceptual task-linked components.
  add(4.74,.50,z+.18,4.88,2.7,z+H-.35,finish,id,'Interior partition','wall',true);
  add(4.74,3.70,z+.18,4.88,7.45,z+H-.35,finish,id,'Interior partition','wall',true);
  add(4.74,2.70,z+2.38,4.88,3.70,z+H-.35,finish,id,'Interior partition','wall',true);
  add(4.77,2.74,z+.18,4.85,3.66,z+2.32,finish,id,'Interior door','door',true);
  add(.55,.55,z+.18,9.45,7.45,z+.23,finish,id,'Floor finish','finish',true);
  for(let step=0;step<10;step++){const y=4.35+step*.26;add(7.15,y,z+.18,8.48,y+.26,z+.18+(step+1)*(H-.36)/10,frame,id,'Staircase','concrete');}
  add(7.06,4.35,z+.25,7.13,6.95,z+1.12,finish,id,'Stair guard','metal',true);
  if(service){for(const y of [2.1,6.4])add(.7,y,z+H-.58,9.25,y+.10,z+H-.47,service,id,'Service conduit','pipe',true);
   add(5.35,4.05,z+.22,5.48,4.18,z+H-.42,service,id,'Vertical service pipe','pipe',true);}
 }
 const rh=.42+project.floors*H;
 if(!cutaway||selected==='roof'){
  add(.12,.12,rh-.18,9.88,7.88,rh,roof,'roof','Roof deck','roof');
  for(const [a,b,c,d] of [[.12,.12,9.88,.32],[.12,7.68,9.88,7.88],[.12,.32,.32,7.68],[9.68,.32,9.88,7.68]])add(a,b,rh,c,d,rh+.56,roof,'roof','Roof parapet','wall',true);
  add(7.05,4.25,rh,8.65,7.12,rh+.72,roof,'roof','Roof access enclosure','wall',true);
 }
 return out;
}
export function createViewer(canvas,onSelect){
 let project,state,selected='all',mode='progress',camera,faces=[],drag=null;
 function reset(){camera={yaw:.65,pitch:.53,distance:Math.max(25,project.floors*5.2+9),target:[5,4,project.floors*1.5],panX:0,panY:0};render();}
 function setState(p,s,floor='all',view='progress'){const changed=project!==p;project=p;state=s;selected=floor;mode=view;if(changed||!camera)reset();else render();}
 function render(){
  if(!project||!camera)return;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const dpr=Math.min(2,devicePixelRatio||1);canvas.width=w*dpr;canvas.height=h*dpr;const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  const p=v=>projectPoint(v,camera,w,h);let polys=[];faces=[];
  function line(a,b,color,width=1){const A=p(a),B=p(b);ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
  function box(item){const [x,y,z,X,Y,Z]=item.bounds,key=item.palette,id=item.id;const v=[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]];const sides=[[0,3,2,1],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]];
   const shades=[0,0,1,0,1,2],palette=colors[key];for(let i=0;i<sides.length;i++){const q=sides[i].map(j=>p(v[j]));if(q.some(a=>a[2]<.25))continue;const cross=(q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0]);if(cross<=0)continue;polys.push({q,depth:q.reduce((a,b)=>a+b[2],0)/4,fill:palette[shades[i]],id,key,item});}}
  for(let i=-5;i<=15;i++){line([i,-4,-.2],[i,12,-.2],'#2c4255',.6);line([-5,i,-.2],[15,i,-.2],'#2c4255',.6);}
  for(const item of buildGeometry(project,state,mode,selected))box(item);
  polys.sort((a,b)=>b.depth-a.depth);for(const f of polys){ctx.beginPath();f.q.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.closePath();ctx.globalAlpha=f.item.alpha;ctx.fillStyle=f.fill;ctx.fill();ctx.strokeStyle=(selected===f.id?'#e1f5ec':mode==='completed'?'#4d6272':'#7991a3');ctx.lineWidth=selected===f.id?.85:.35;ctx.stroke();ctx.globalAlpha=1;faces.push(f);}
 }
 function orbit(delta){if(!camera)return;camera.yaw+=delta;render();}
 function zoom(factor){if(!camera)return;camera.distance=Math.max(Math.max(17,project.floors*3.2),Math.min(110,camera.distance*factor));render();}
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,pan:e.shiftKey||e.button===1};});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(drag.pan){camera.panX+=dx;camera.panY+=dy;}else{camera.yaw+=dx*.009;camera.pitch=Math.max(.12,Math.min(1.28,camera.pitch+dy*.008));}render();});
 canvas.addEventListener('pointercancel',()=>drag=null);
 canvas.addEventListener('pointerup',e=>{if(!drag)return;const moved=Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY);drag=null;if(moved>5)return;const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const ctx=canvas.getContext('2d');for(const f of [...faces].reverse()){let inside=false;for(let i=0,j=f.q.length-1;i<f.q.length;j=i++){const a=f.q[i],b=f.q[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}if(inside){onSelect(f.id,f.item);break;}}});
 return {setState,render,orbit,zoom,reset};
}
