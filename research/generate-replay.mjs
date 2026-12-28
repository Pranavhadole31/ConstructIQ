// Reproducible synthetic scenarios, grouped into separate training and evaluation seeds.
// No optimal action labels are supplied: the agent learns from state/action/reward/next-state.
import {writeFileSync,mkdirSync} from 'node:fs';
import {defaultProject,makeProject,normal,simulate} from '../dist/engine.mjs';
import {makeRLEnvironment} from '../dist/rl-env.mjs';
function rng(seed){let a=seed>>>0;return ()=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return a/4294967296}}
export function scenarios(seed,n){
 const random=rng(seed),int=(a,b)=>a+Math.floor(random()*(b-a+1)),pick=xs=>xs[int(0,xs.length-1)];
 const scenario=[];
 for(let i=0;i<n;i++){
  const project=i%5===0?defaultProject:makeProject({name:'Synthetic '+seed+'-'+i,type:'Commercial',floors:int(1,8),crew:pick([4,5,6,8,12,20,30]),pace:pick([.75,1,1.25,1.5])});
  const duration=simulate(normal,project).duration;
  const rate=[.32,.58,.88][i%3],shock=()=>random()<rate?int(1,Math.min(90,Math.max(14,Math.round(duration*.52)))):0;
  const condition={...normal,onset:int(0,Math.min(365,duration+12)),availableWorkers:random()<rate?int(0,project.crew-1):project.crew,labour:random()<rate?int(40,95):100,labourDays:int(1,60),material:shock(),weather:random()<.5?int(1,24):0,equipment:shock(),approval:shock(),quality:shock(),materialScope:pick(['steel','foundation','services','finish','all'])};
  scenario.push({condition,project});
 }
 return scenario;
}
if(process.argv[1]?.endsWith('generate-replay.mjs')){
 const n=Number(process.argv[2]||320),records=[];
 for(const [i,{condition,project}] of scenarios(20261228,n).entries()){
  const e=makeRLEnvironment(condition,project);
  for(let mask=0;mask<64;mask++){
   if(mask&~e.eligible)continue;
   const state=e.state(mask),valid=e.valid(mask);
   for(let a=0;a<7;a++)if(valid[a]){
    const t=e.step(mask,a);
    records.push([state,a,t.reward,e.state(t.next),e.valid(t.next).map(Number),Number(t.done)]);
   }
  }
  if((i+1)%80===0)console.log('Generated',i+1,'scenarios;',records.length,'transitions');
 }
 mkdirSync('research/generated',{recursive:true});
 writeFileSync('research/generated/replay.json',JSON.stringify({seed:20261228,scenarios:n,records}));
 console.log('Replay transitions:',records.length);
}
