import assert from 'node:assert/strict';
import {simulate,normal,defaults,compare,tasks,percent,snapshot} from '../dist/engine.mjs';
const baseline=simulate(normal),scenario=compare(defaults);
assert.equal(scenario.baseline.duration,baseline.duration);
assert.ok(scenario.disrupted.duration>=baseline.duration);
for(const opts of [normal,defaults,{...defaults,intervention:'crew'},{...defaults,intervention:'expedite'},{...defaults,intervention:'combined'},{onset:0,labour:40,material:21,weather:14,intervention:'none'}]){
 const a=simulate(opts);const byId=Object.fromEntries(a.activities.map(x=>[x.id,x]));
 for(const t of a.activities){assert.ok(t.start>=0&&t.end>t.start);for(const dep of t.deps)assert.ok(t.start>=byId[dep].end);}
 assert.ok(a.history.every(s=>s.used<=s.capacity));assert.equal(percent(a,0),0);assert.equal(percent(a,a.duration),100);
 assert.deepEqual(simulate(opts),a);
 for(let day=1;day<a.duration;day++){const prev=snapshot(a,day-1),next=snapshot(a,day);for(const t of tasks)assert.ok(next.progress[t.id]>=prev.progress[t.id]-1e-8);}
}
assert.equal(simulate({...normal,intervention:'none'}).duration,baseline.duration);
console.log('Passed deterministic simulation, dependency, resource, progress and completion checks.',{baseline:baseline.duration,disrupted:scenario.disrupted.duration,combined:simulate({...defaults,intervention:'combined'}).duration});

import {makeProject} from '../dist/engine.mjs';
import {projectPoint} from '../dist/viewer.mjs';
for(const floors of [1,3,8])for(const crew of [4,6,30])for(const pace of [.75,1,1.5]){
 const p=makeProject({name:'Custom project',type:'Residential',floors,crew,pace});
 const r=compare(defaults,p);assert.equal(p.tasks.filter(t=>t.phase==='frame').length,floors);
 assert.equal(snapshot(r.selected,0).capacity,crew);
 assert.ok(r.selected.history.every(x=>x.used<=x.capacity));
 assert.equal(percent(r.selected,0),0);assert.equal(percent(r.selected,r.selected.duration),100);
 for(const t of r.selected.activities)for(const d of t.deps)assert.ok(t.start>=r.selected.activities.find(x=>x.id===d).end);
 assert.deepEqual(compare(defaults,p),r);
}
assert.throws(()=>makeProject({name:'',type:'Other',floors:9,crew:3,pace:1}));
const camera={yaw:0,pitch:.5,distance:30,target:[5,4,4]};
assert.deepEqual(projectPoint([5,4,4],camera,800,400),[400,200,30]);
assert.notDeepEqual(projectPoint([2,3,2],camera,800,400),projectPoint([2,3,2],{...camera,yaw:1},800,400));
console.log('Passed 27 custom-project combinations and perspective projection checks.');

import {normalizeScenario,recoveryOptions,effectiveScenario,defaultProject} from '../dist/engine.mjs';
const manual={...normal,onset:18,availableWorkers:2,labourDays:14,material:17,materialScope:'steel',weather:4,equipment:10,approval:8,quality:0,crewAdd:4,materialSaved:12,equipmentSaved:7,approvalSaved:6,qualitySaved:0};
const manualRuns=compare({...manual,intervention:'combined'});
assert.equal(manualRuns.baseline.duration,61);
assert.ok(manualRuns.disrupted.duration>manualRuns.baseline.duration);
assert.ok(manualRuns.selected.duration<manualRuns.disrupted.duration);
assert.equal(snapshot(manualRuns.disrupted,19).capacity,2);
assert.equal(snapshot(manualRuns.selected,19).capacity,6);
assert.equal(effectiveScenario({...manual,intervention:'expedite'}).effectiveMaterial,5);
assert.equal(effectiveScenario({...manual,intervention:'combined'}).weather,4);
assert.equal(effectiveScenario({...manual,materialSaved:90,intervention:'combined'}).effectiveMaterial,0);
assert.ok(recoveryOptions(manual).some(o=>o.key==='repair'));
assert.ok(recoveryOptions(manual).some(o=>o.key==='approval'));
assert.throws(()=>normalizeScenario({...manual,availableWorkers:7},defaultProject));
assert.throws(()=>normalizeScenario({...manual,material:-1}));
for(const scope of ['steel','foundation','services','finish','all']){
 const c={...manual,materialScope:scope,quality:30};
 for(const o of recoveryOptions(c)){
  const a=o.result,byId=Object.fromEntries(a.activities.map(t=>[t.id,t]));
  assert.equal(percent(a,a.duration),100);
  assert.ok(a.history.every(s=>s.used<=s.capacity));
  for(const t of a.activities)for(const d of t.deps)assert.ok(t.start>=byId[d].end);
 }
}
console.log('Manual recovery simulation:',{baseline:manualRuns.baseline.duration,disrupted:manualRuns.disrupted.duration,combined:manualRuns.selected.duration});

import {buildGeometry,modelModes} from '../dist/viewer.mjs';
for(const floors of [1,3,8]){
 const p=makeProject({name:'Architectural test',type:'Residential',floors,crew:6,pace:1});
 const run=simulate(normal,p),early=snapshot(run,0),late=snapshot(run,run.duration);
 const planned=buildGeometry(p,early,'progress');
 for(const name of ['Foundation slab','Floor slab','Structural column','Structural beam','Exterior wall','Window glazing','Entrance door','Interior partition','Interior door','Staircase','Roof deck','Roof parapet','Service conduit']){
  assert.ok(planned.some(g=>g.component===name),name+' is missing');
 }
 assert.ok(planned.filter(g=>g.component==='Exterior wall').every(g=>g.state==='pending'&&g.alpha<1));
 assert.ok(buildGeometry(p,late,'completed').filter(g=>g.task!=='Site platform').every(g=>g.state==='complete'&&g.alpha===1));
 assert.ok(!buildGeometry(p,late,'structure').some(g=>g.component==='Window glazing'));
 const cutaway=buildGeometry(p,late,'cutaway','1');
 assert.ok(!cutaway.some(g=>g.component==='Exterior wall'));
 assert.ok(cutaway.some(g=>g.component==='Interior door'));
 assert.ok(cutaway.every(g=>g.id==='1'||g.id==='foundation'));
 for(const mode of modelModes)assert.ok(buildGeometry(p,late,mode).every(g=>g.bounds.every(Number.isFinite)&&g.bounds.slice(0,3).every((v,i)=>v<g.bounds[i+3])));
}
console.log('Architectural geometry, stage state and cutaway tests passed.');

import {predictRecovery} from '../dist/planner.mjs';
const cases=[
 {...normal,availableWorkers:2,onset:18,labourDays:14},
 {...normal,onset:18,material:17},
 {...normal,onset:18,labour:55},
 {...normal,onset:18,equipment:17},
 {...normal,onset:18,approval:30},
 {...normal,onset:43,quality:20},
 {...normal,onset:2,weather:12},
 {...normal,availableWorkers:0,onset:18,labour:40,labourDays:30,material:22,equipment:15,approval:30,quality:45,weather:15},
 {...normal,onset:365,material:30},
 normal
];
const expected=['crew','expedite','productivity','repair','approval','quality',null,'combined',null,null];
for(let i=0;i<cases.length;i++){
 const plan=predictRecovery(cases[i],defaultProject);
 assert.equal(plan.baseline.duration,simulate({...cases[i],intervention:'none'},defaultProject).duration);
 assert.equal(plan.recommended.result.duration,Math.min(...plan.options.map(o=>o.result.duration)));
 assert.ok(plan.recommended.recovered>=0);
 if(expected[i]&&expected[i]!=='combined')assert.ok(plan.options.some(o=>o.key===expected[i]));
 if(expected[i]==='combined')assert.ok(plan.options.some(o=>o.key==='combined'));
 if(expected[i]===null)assert.equal(plan.recommended.key,'none');
 for(const o of plan.options){
  assert.equal(o.result.duration,simulate(o.config,defaultProject).duration);
  assert.equal(o.config.weather,cases[i].weather);
  assert.equal(o.config.intervention,o.key);
  assert.ok(o.result.history.every(h=>h.used<=h.capacity&&h.capacity<=defaultProject.crew));
  assert.ok(o.actions.every(a=>a.amount>=a.cautious&&a.cautious>=0));
  for(const t of o.result.activities)for(const dep of t.deps)assert.ok(t.start>=o.result.activities.find(x=>x.id===dep).end);
 }
}
const mixed=predictRecovery(cases[7],defaultProject);
assert.ok(mixed.evaluated>=60);
assert.deepEqual(predictRecovery(cases[7],defaultProject),mixed);
assert.deepEqual(predictRecovery({...cases[7],crewAdd:0,materialSaved:90,labourBoost:60},defaultProject),mixed);
assert.ok(predictRecovery(cases[6],defaultProject).weatherAdvice.includes('No weather-day reduction'));
assert.equal(predictRecovery({...normal,availableWorkers:0,labourDays:0},defaultProject).options.length,1);
console.log('Automatic recovery planner: deterministic examples, generated assumptions, safety holds, dependency constraints, combination ranking, and no-benefit scenarios passed.',{evaluated:mixed.evaluated,recommendation:mixed.recommended.label,daysRecovered:mixed.recommended.recovered});
