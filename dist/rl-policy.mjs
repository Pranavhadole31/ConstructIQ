// Browser-local inference for the trained Double DQN. No API or runtime dependency.
import {ACTIONS,FEATURE_VERSION,makeRLEnvironment} from './rl-env.mjs?v=0.7.0';
import {policy} from './rl-weights.mjs?v=0.7.0';
import {predictRecovery,recoveryEnvironment} from './planner.mjs?v=0.7.0';
export function qValues(features,model=policy){
 if(model.featureVersion!==FEATURE_VERSION||features.length!==model.layers[0].w.length)throw Error('Incompatible policy');
 let x=features;
 for(const [i,l] of model.layers.entries()){
  x=l.b.map((b,j)=>{let z=b;for(let k=0;k<x.length;k++)z+=x[k]*l.w[k][j];return i===model.layers.length-1?z:Math.max(0,z);});
 }
 return x;
}
export function inferPolicy(environment,model=policy){
 let mask=0,trace=[];
 for(let i=0;i<7;i++){
  const q=qValues(environment.state(mask),model),valid=environment.valid(mask);
  if(q.some(v=>!Number.isFinite(v)))throw Error('Invalid policy output');
  const action=q.reduce((best,v,j)=>valid[j]&&(best<0||v>q[best])?j:best,-1);
  if(action===6)break;
  const t=environment.step(mask,action);
  trace.push({action:ACTIONS[action],finishDay:environment.result(t.next).duration,reward:t.reward});
  mask=t.next;
  if(t.done)break;
 }
 return {mask,actions:environment.subset(mask),result:environment.result(mask),trace};
}
// Remove unnecessary actions from the learned plan without worsening its main finish.
// This is deterministic post-processing, separately measured from the raw DQN.
export function prunePolicy(environment,inference){
 let mask=inference.mask,removed=[];
 while(mask){
  const current=environment.result(mask).duration;
  const candidates=ACTIONS.slice(0,6).map((key,i)=>({key,i,next:mask&~(1<<i)}))
   .filter(a=>(mask&(1<<a.i))&&environment.result(a.next).duration<=current)
   .map(a=>({...a,duration:environment.result(a.next).duration,cautious:environment.env.evaluate(environment.subset(a.next)).cautiousDuration}))
   .sort((a,b)=>a.duration-b.duration||a.cautious-b.cautious||a.i-b.i);
  if(!candidates.length)break;
  removed.push(candidates[0].key);mask=candidates[0].next;
 }
 return {...inference,rawMask:inference.mask,rawDuration:inference.result.duration,mask,removed,actions:environment.subset(mask),result:environment.result(mask)};
}
export function recommendWithRL(input,project){
 const env=recoveryEnvironment(input,project),base=predictRecovery(input,project,env);
 let proposal=null,error=null;
 try{
  if(env.conditions.geotechHold>0)throw Error('Geotechnical review hold is outside the DQN training domain; using exhaustive schedule verification.');
  const rlEnv=makeRLEnvironment(input,project,env),inference=prunePolicy(rlEnv,inferPolicy(rlEnv));
  proposal={...env.evaluate(inference.actions),trace:inference.trace,mask:inference.mask,rawMask:inference.rawMask,rawDuration:inference.rawDuration,removed:inference.removed};
 }catch(e){error=String(e.message);}
 const reference=base.recommended;
 // The baseline is exhaustive for this small action space; never claim the neural policy
 // is faster when it is not. It may be adopted when it matches the baseline's objective.
 const useRL=proposal!==null&&proposal.result.duration===reference.result.duration&&proposal.actions.length===reference.actions.length&&proposal.cautiousDuration<=reference.cautiousDuration;
 const adopted=useRL?proposal:reference;
 const same=base.options.find(o=>o.key===adopted.key);
 const options=useRL?base.options.map(o=>o===same?adopted:o):base.options;
 // An inferior RL proposal remains visible as a labelled comparison, not an adoptable plan.
 return {...base,options,recommended:adopted,rl:{proposal,reference,source:useRL?'rl':'fallback',error,training:policy.training}};
}
