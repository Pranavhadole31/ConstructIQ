// Fixed-action finite-horizon planning MDP, using the same simulator as the baseline.
// Each step adds a distinct intervention, or stops. Days of recovery are rewards.
import {recoveryEnvironment} from './planner.mjs?v=0.6.0';
import {simulate} from './engine.mjs?v=0.6.0';
export const ACTIONS=['crew','productivity','expedite','repair','approval','quality','stop'];
export const SCOPES=['steel','foundation','services','finish','all'];
export const ACTION_PENALTY=.015; // action-count tie-break, not money
export const FEATURE_VERSION=1;
const reasons=['Crew capacity','Material delivery hold','Weather hold','Equipment unavailable','Approval / inspection pending','Quality correction hold'];
export function makeRLEnvironment(input,project,existing=null){
 const env=existing||recoveryEnvironment(input,project),c=env.conditions;
 const eligible=env.actions.reduce((n,a)=>n|(1<<ACTIONS.indexOf(a.key)),0);
 const cache=new Map([[0,env.baseline]]);
 const subset=mask=>env.actions.filter(a=>mask&(1<<ACTIONS.indexOf(a.key)));
 function result(mask){
  if(mask&~eligible)throw Error('Ineligible recovery action');
  if(!cache.has(mask))cache.set(mask,simulate(env.makeConfig(subset(mask)),project));
  return cache.get(mask);
 }
 function valid(mask){return ACTIONS.map((_,i)=>i===6||Boolean((eligible&(1<<i))&&!(mask&(1<<i))));}
 function state(mask){
  const run=result(mask),counts=Object.fromEntries(reasons.map(r=>[r,0]));
  for(const d of run.history)for(const b of d.blocked)if(Object.hasOwn(counts,b.reason))counts[b.reason]++;
  // Scaled quantities, selected-action mask, and observable simulator blocker counts.
  const features=[project.floors/8,project.crew/30,project.pace/1.5,
   c.onset/365,c.onset/Math.max(1,env.original.duration),
   (project.crew-c.availableWorkers)/project.crew,(100-c.labour)/60,c.labourDays/90,
   c.material/90,c.weather/90,c.equipment/90,c.approval/90,c.quality/90,
   ...SCOPES.map(s=>Number(c.materialScope===s)),
   env.original.duration/365,env.baseline.duration/365,run.duration/365,
   (env.baseline.duration-run.duration)/90,
   ...reasons.map(r=>Math.min(1,counts[r]/180)),
   ...ACTIONS.slice(0,6).map((_,i)=>Number(Boolean(mask&(1<<i)))),
   ...valid(mask).slice(0,6).map(Number)];
  return features;
 }
 function step(mask,action){
  if(!valid(mask)[action])throw Error('Masked action');
  if(action===6)return {next:mask,reward:0,done:true};
  const next=mask|1<<action;
  return {next,reward:(result(mask).duration-result(next).duration)/10-ACTION_PENALTY,done:next===eligible};
 }
 return {env,eligible,subset,result,valid,state,step};
}
