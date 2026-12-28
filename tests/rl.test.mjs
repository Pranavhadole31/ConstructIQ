import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultProject,normal,defaults} from '../dist/engine.mjs';
import {makeRLEnvironment,ACTIONS} from '../dist/rl-env.mjs';
import {qValues,inferPolicy,prunePolicy,recommendWithRL} from '../dist/rl-policy.mjs';
import {policy} from '../dist/rl-weights.mjs';
import {benchmark} from '../dist/rl-benchmark.mjs';
import {scenarios} from '../research/generate-replay.mjs';

test('trained model dimensions, masked actions, stopping and finite inference',()=>{
 const e=makeRLEnvironment({...normal,onset:18,availableWorkers:2,material:17},defaultProject);
 assert.equal(e.state(0).length,policy.layers[0].w.length);
 assert.equal(qValues(e.state(0)).length,7);
 assert.ok(qValues(e.state(0)).every(Number.isFinite));
 assert.equal(e.valid(0)[0],true);assert.equal(e.valid(0)[1],false);
 assert.throws(()=>e.step(0,1));
 const t=e.step(0,0);assert.equal(e.valid(t.next)[0],false);assert.throws(()=>e.step(t.next,0));
 assert.equal(e.step(t.next,6).done,true);
 const raw=inferPolicy(e),trim=prunePolicy(e,raw);
 assert.ok(trim.result.duration<=raw.result.duration);
 assert.equal(raw.trace.length,new Set(raw.trace.map(x=>x.action)).size);
 assert.ok(raw.trace.every(x=>ACTIONS.includes(x.action)&&x.action!=='stop'));
 assert.ok(trim.actions.length<=raw.actions.length);
});
test('learned recommendation and demonstrably necessary fallback',()=>{
 const c={...normal,onset:18,availableWorkers:2,labourDays:14,material:17,weather:4};
 const p=recommendWithRL(c,defaultProject);
 assert.equal(p.rl.source,'rl');assert.equal(p.recommended.result.duration,69);
 assert.deepEqual(p.recommended.actions.map(a=>a.key),['crew','expedite']);
 assert.equal(p.recommended.result.config.weather,4);
 const {condition,project}=scenarios(benchmark.evaluationSeed,95)[94],q=recommendWithRL(condition,project);
 assert.equal(q.rl.source,'fallback');assert.equal(q.rl.proposal.result.duration,200);
 assert.equal(q.recommended.result.duration,173);
 assert.ok(q.recommended.result.history.every(s=>s.used<=s.capacity));
 assert.equal(recommendWithRL(normal,defaultProject).recommended.key,'none');
});
test('all held-out scenarios: verified proposal never worse than exhaustive objective',()=>{
 let finishMatches=0,adopted=0;const cases=scenarios(benchmark.evaluationSeed,benchmark.scenarios);
 for(const {condition,project} of cases){
  const p=recommendWithRL(condition,project),ref=p.rl.reference;
  assert.equal(p.recommended.result.duration,ref.result.duration);
  assert.equal(p.recommended.actions.length,ref.actions.length);
  assert.ok(p.recommended.cautiousDuration<=ref.cautiousDuration);
  assert.equal(p.recommended.config.weather,condition.weather);
  if(p.rl.proposal.rawDuration===ref.result.duration)finishMatches++;
  if(p.rl.source==='rl')adopted++;
 }
 assert.equal(finishMatches,benchmark.exactFinishMatches);
 assert.equal(adopted,benchmark.acceptedAfterPruning);
});
