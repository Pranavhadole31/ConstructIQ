import test from 'node:test';
import assert from 'node:assert/strict';
import {numeric,categorical,validateSlopeModel,predictSlope} from '../dist/slope.mjs';
import {normal,defaultProject,simulate} from '../dist/engine.mjs';
import {recommendWithRL} from '../dist/rl-policy.mjs';
// Tiny fictional model tests parser and evaluator only. No proprietary weights or data.
const keys=numeric.map(x=>x[0]),cats=categorical.map(x=>x[0]);
const m={format:'constructiq-slope-regressor-v1',numeric:keys,categorical:cats,bounds:Object.fromEntries(keys.map(k=>[k,[-1,10]])),categories:Object.fromEntries(cats.map(k=>[k,['Example']])),base:1,trees:[[[0,3,1,2,0,0],[0,0,0,0,.4,1],[0,0,0,0,-.2,1]]]};
const v=Object.fromEntries([...keys.map(k=>[k,2]),...cats.map(k=>[k,'Example'])]);
test('portable slope model validation and bounded inference',()=>{
 validateSlopeModel(m);assert.equal(predictSlope(m,v).datasetLabel,'Stable');assert.equal(predictSlope(m,{...v,[keys[0]]:4}).datasetLabel,'Failure');
 assert.throws(()=>predictSlope(m,{...v,[keys[0]]:12}),/Outside training range/);
 assert.throws(()=>predictSlope(m,{...v,[cats[0]]:'unknown'}),/Unsupported category/);
 assert.throws(()=>validateSlopeModel({...m,trees:[[[0,3,0,1,0,0],[0,0,0,0,1,1]]]}),/Invalid tree branch/);
});
test('geotechnical review hold cannot be shortened by intervention, and RL opts out',()=>{
 const c={...normal,onset:4,geotechHold:15,availableWorkers:1,labourDays:14,material:8};
 const p=recommendWithRL(c,defaultProject);
 assert.equal(p.rl.source,'fallback');assert.equal(p.rl.proposal,null);assert.match(p.rl.error,/outside the DQN training domain/);
 for(const o of p.options){
  assert.equal(o.config.geotechHold,15);
  assert.ok(o.result.activities.find(a=>a.name==='Excavation').start>=19);
  assert.ok(o.result.history.some(s=>s.blocked.some(b=>b.reason==='Geotechnical review hold')));
 }
 assert.equal(simulate({...normal,geotechHold:0},defaultProject).duration,61);
});
