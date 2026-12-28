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
