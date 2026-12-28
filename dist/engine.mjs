export const tasks = [
 {id:'A01',name:'Site preparation',days:4,deps:[],crew:2,zone:0,kind:'outdoor'},
 {id:'A02',name:'Excavation',days:6,deps:['A01'],crew:3,zone:0,kind:'outdoor'},
 {id:'A03',name:'Foundation',days:8,deps:['A02'],crew:4,zone:0,kind:'outdoor'},
 {id:'A04',name:'Ground floor structure',days:9,deps:['A03'],crew:4,zone:1,kind:'steel'},
 {id:'A05',name:'First floor structure',days:8,deps:['A04'],crew:4,zone:2,kind:'steel'},
 {id:'A06',name:'Electrical rough-in',days:7,deps:['A04'],crew:2,zone:1,kind:'indoor'},
 {id:'A07',name:'Second floor structure',days:8,deps:['A05'],crew:4,zone:3,kind:'steel'},
 {id:'A08',name:'Plumbing rough-in',days:6,deps:['A05'],crew:2,zone:2,kind:'indoor'},
 {id:'A09',name:'Roof & envelope',days:6,deps:['A07'],crew:3,zone:4,kind:'outdoor'},
 {id:'A10',name:'Interior finishes',days:8,deps:['A06','A08','A09'],crew:3,zone:5,kind:'indoor'},
 {id:'A11',name:'Testing & inspection',days:4,deps:['A10'],crew:2,zone:5,kind:'indoor'}
 ].map(t=>({...t,phase:t.zone===0?'foundation':t.id==='A09'?'roof':t.zone===5?'finish':t.kind==='steel'?'frame':'services',floor:t.zone>=1&&t.zone<=3?t.zone:0}));
export const defaultProject={name:'Horizon Commercial Centre',type:'Commercial',floors:3,crew:6,pace:1,tasks};
export function makeProject({name,type,floors,crew,pace}){
 if(typeof name!=='string'||!name.trim()||name.length>80||!['Commercial','Residential','Industrial','Other'].includes(type)||!Number.isInteger(floors)||floors<1||floors>8||!Number.isInteger(crew)||crew<4||crew>30||![0.75,1,1.25,1.5].includes(pace))throw Error('Invalid project settings');
 let list=[];const add=(name,days,deps,crew,phase,floor,kind)=>{let id='T'+String(list.length+1).padStart(2,'0');list.push({id,name,days:Math.ceil(days*pace),deps,crew,phase,floor,kind});return id;};
 const prep=add('Site preparation',4,[],2,'foundation',0,'outdoor');
 const dig=add('Excavation',6,[prep],3,'foundation',0,'outdoor');
 let prev=add('Foundation',8,[dig],4,'foundation',0,'outdoor');
 const services=[];
 for(let f=1;f<=floors;f++){prev=add(f===1?'Ground floor structure':'Floor '+f+' structure',f===1?9:8,[prev],4,'frame',f,'steel');services.push(add('Floor '+f+' services',7,[prev],2,'services',f,'indoor'));}
 const roof=add('Roof & envelope',6,[prev],3,'roof',0,'outdoor');
 const finish=add('Interior finishes',8+Math.max(0,floors-3)*2,[roof,...services],3,'finish',0,'indoor');
 add('Testing & inspection',4,[finish],2,'finish',0,'indoor');
 return {name:name.trim(),type,floors,crew,pace,tasks:list};
}
export const defaults={onset:15,labour:65,material:7,weather:4,intervention:'none'};
export const normal={onset:15,labour:100,material:0,weather:0,intervention:'none',availableWorkers:null,labourDays:14,materialScope:'steel',equipment:0,approval:0,quality:0,geotechHold:0,crewAdd:2,labourBoost:null,materialSaved:null,equipmentSaved:null,approvalSaved:null,qualitySaved:null};
export const recoveryLabels={none:'No intervention',crew:'Add workers',productivity:'Improve work coordination',expedite:'Faster material delivery',repair:'Restore equipment',approval:'Resolve approval delay',quality:'Resolve quality hold',combined:'Combined recovery'};
const integer=(v,min,max,name)=>{if(!Number.isInteger(v)||v<min||v>max)throw new Error(name+' must be between '+min+' and '+max);return v;};
export function normalizeScenario(input,project=defaultProject){
 const c={...normal,...input};
 integer(c.onset,0,365,'Start day');integer(c.labour,40,100,'Productivity');integer(c.labourDays,0,90,'Workforce disruption days');
 for(const k of ['material','weather','equipment','approval','quality','geotechHold'])integer(c[k],0,90,k);
 integer(c.crewAdd,0,30,'Additional workers');
 if(c.labourBoost!==null)integer(c.labourBoost,0,60,'Productivity improvement');
 if(c.availableWorkers!==null)integer(c.availableWorkers,0,project.crew,'Available workers');
 for(const k of ['materialSaved','equipmentSaved','approvalSaved','qualitySaved'])if(c[k]!==null)integer(c[k],0,90,k);
 if(!['steel','foundation','services','finish','all'].includes(c.materialScope))throw new Error('Invalid material scope');
 if(!Object.hasOwn(recoveryLabels,c.intervention))throw new Error('Invalid intervention');
 return c;
}
function reduction(days,requested){return Math.max(0,days-(requested===null?Math.floor(days/2):Math.min(requested,days)));}
export function effectiveScenario(input,project=defaultProject){
 const c=normalizeScenario(input,project),enabled=k=>c.intervention===k||c.intervention==='combined';
 return {...c,effectiveMaterial:enabled('expedite')?reduction(c.material,c.materialSaved):c.material,effectiveEquipment:enabled('repair')?reduction(c.equipment,c.equipmentSaved):c.equipment,effectiveApproval:enabled('approval')?reduction(c.approval,c.approvalSaved):c.approval,effectiveQuality:enabled('quality')?reduction(c.quality,c.qualitySaved):c.quality,recoverCrew:enabled('crew'),recoverProductivity:enabled('productivity')};
}
export function recoveryOptions(config,project=defaultProject){
 const c=normalizeScenario(config,project), keys=['none'];
 if(c.labour<100||c.availableWorkers!==null&&c.availableWorkers<project.crew)keys.push('crew');
 if(c.material)keys.push('expedite');if(c.equipment)keys.push('repair');if(c.approval)keys.push('approval');if(c.quality)keys.push('quality');
 if(keys.length>2)keys.push('combined');
 if(!keys.includes(c.intervention))keys.push(c.intervention);
 return keys.map(key=>({key,label:recoveryLabels[key],result:simulate({...c,intervention:key},project)}));
}
export function simulate(input=normal,project=defaultProject){
 const {tasks,crew:capacity}=project;
 const c=effectiveScenario(input,project);
 const recovery=c.recoverCrew;
 let states=Object.fromEntries(tasks.map(t=>[t.id,{...t,remaining:t.days,start:null,end:null,worked:0}]));
 const history=[], log=[]; let day=0;
 while(day<730 && Object.values(states).some(t=>t.remaining>1e-8)){
  let shock=day>=c.onset && day<c.onset+c.labourDays;
  const crewCap=shock?(c.availableWorkers===null?capacity+(recovery?c.crewAdd:0):Math.min(capacity,c.availableWorkers+(recovery?c.crewAdd:0))):capacity;
  let used=0,blocked=[];
  const doneAtStart=new Set(Object.values(states).filter(t=>t.end!==null).map(t=>t.id));
  const ready=Object.values(states).filter(t=>t.remaining>1e-8&&t.deps.every(id=>doneAtStart.has(id))).sort((a,b)=>(a.start===null)-(b.start===null)||a.id.localeCompare(b.id));
  for(const t of ready){
   let reason='';
   const within=duration=>day>=c.onset&&day<c.onset+duration;
   const materialAffected=c.materialScope==='all'||c.materialScope==='steel'&&t.kind==='steel'||t.phase===c.materialScope;
   if(materialAffected&&within(c.effectiveMaterial))reason='Material delivery hold';
   if(t.kind!=='indoor'&&within(c.weather))reason='Weather hold';
   if(['foundation','frame','roof'].includes(t.phase)&&within(c.effectiveEquipment))reason='Equipment unavailable';
   if((t.name==='Foundation'||t.phase==='roof'||t.name==='Testing & inspection')&&within(c.effectiveApproval))reason='Approval / inspection pending';
   if(t.phase==='finish'&&within(c.effectiveQuality))reason='Quality correction hold';
   if(t.phase==='foundation'&&t.name!=='Site preparation'&&within(c.geotechHold))reason='Geotechnical review hold';
   if(!reason&&used+t.crew>crewCap)reason='Crew capacity';
   if(reason){blocked.push({id:t.id,reason});continue;}
   used+=t.crew;
   const productivity=shock?Math.min(1,c.labour/100+(c.labourBoost===null?(recovery&&c.availableWorkers===null?.25:0):c.recoverProductivity?c.labourBoost/100:0)):1;
   if(t.start===null)t.start=day;
   t.remaining=Math.max(0,t.remaining-productivity); t.worked++;
   if(t.remaining<1e-8){t.remaining=0;t.end=day+1;log.push({day:day+1,id:t.id,event:'Completed '+t.name});}
  }
  day++;
  history.push({day,used,capacity:crewCap,blocked,progress:Object.fromEntries(Object.values(states).map(t=>[t.id,1-t.remaining/t.days]))});
 }
 if(Object.values(states).some(t=>t.end===null))throw Error('Schedule did not complete');
 return {duration:day,capacity,activities:Object.values(states),history,log,config:c};
}
export function snapshot(run,day){
 if(day<=0)return {day:0,used:0,capacity:run.capacity,blocked:[],progress:Object.fromEntries(run.activities.map(t=>[t.id,0]))};
 return run.history[Math.min(run.history.length,Math.floor(day))-1];
}
export function percent(run,day){const s=snapshot(run,day);return Math.round(100*run.activities.reduce((a,t)=>a+t.days*s.progress[t.id],0)/run.activities.reduce((a,t)=>a+t.days,0));}
export function compare(c,project=defaultProject){return {baseline:simulate(normal,project),disrupted:simulate({...c,intervention:'none'},project),selected:simulate(c,project)};}
