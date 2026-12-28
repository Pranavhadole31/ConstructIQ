// Transparent simulator and exhaustive baseline used by the RL environment.
// The six actions are evaluated individually and in all useful combinations.
import {normalizeScenario, simulate, recoveryLabels} from './engine.mjs?v=0.7.0';

export const recoveryAssumptions = Object.freeze({
  crew: 'Scenario assumes qualified replacement workers available at disruption start.',
  productivity: 'Scenario assumes coordination restores half of lost productivity; no overtime or higher-than-planned output.',
  holds: 'Typical illustrative case cuts a hold by half (rounded up); cautious case cuts it by a quarter (rounded down). No delivery, repair or clearance is guaranteed.'
});
const fields=['crewAdd','labourBoost','materialSaved','equipmentSaved','approvalSaved','qualitySaved'];
function clean(input,project){
 const config=normalizeScenario(input,project);
 return {...config,availableWorkers:config.availableWorkers??project.crew,intervention:'none',...Object.fromEntries(fields.map(k=>[k,0]))};
}
export function recoveryEnvironment(input,project){
 const c=clean(input,project),baseline=simulate(c,project),original=simulate({labour:100,material:0,weather:0,intervention:'none'},project);
 const actions=[];
 const add=(key,field,amount,cautious,detail,requirement,unit)=>{if(amount>0)actions.push({key,field,amount,cautious,detail,requirement,unit});};
 const shortage=project.crew-c.availableWorkers;
 if(c.labourDays>0){
  add('crew','crewAdd',shortage,Math.floor(shortage/2),'Arrange '+shortage+' qualified replacement worker'+(shortage===1?'':'s')+' for up to '+c.labourDays+' days.','Confirm workers, skills, supervision and access before mobilizing.','workers');
  const lost=100-c.labour;
  add('productivity','labourBoost',Math.ceil(lost/2),Math.floor(lost/4),'Improve task preparation, material staging and crew coordination.','Validate the improvement with the site supervisor; no overtime assumed.','percentage points');
 }
 const hold=(key,field,days,detail,requirement)=>add(key,field,Math.ceil(days/2),Math.floor(days/4),detail,requirement,'days off hold');
 hold('expedite','materialSaved',c.material,'Confirm stock with approved suppliers and request faster delivery.','Verify specifications, quantity, delivery date and premium before ordering.');
 hold('repair','equipmentSaved',c.equipment,'Arrange qualified repair or a suitable replacement rental.','Confirm equipment compatibility, availability and inspection before use.');
 hold('approval','approvalSaved',c.approval,'Prepare outstanding documents and coordinate the earliest legitimate inspection.','Obtain required approval before starting restricted work; never bypass inspections.');
 hold('quality','qualitySaved',c.quality,'Prioritize corrective work, assign qualified staff and request reinspection.','Quality acceptance and required checks must be completed before release.');
 const makeConfig=(subset,cautious=false)=>({...c,intervention:subset.length===0?'none':subset.length===1?subset[0].key:'combined',...Object.fromEntries(subset.map(a=>[a.field,cautious?a.cautious:a.amount]))});
 const evaluate=subset=>{
  const config=makeConfig(subset),result=simulate(config,project);
  const cautious=simulate(makeConfig(subset,true),project);
  return {key:config.intervention,label:recoveryLabels[config.intervention],actions:subset,config,result,
    recovered:baseline.duration-result.duration,cautiousDuration:cautious.duration,
    cautiousRecovered:baseline.duration-cautious.duration};
 };
 return {conditions:c,project,baseline,original,actions,makeConfig,evaluate};
}
export function predictRecovery(input,project,environment=null){
 const env=environment||recoveryEnvironment(input,project);
 const {conditions:c,baseline,original,actions,evaluate}=env;
 const options=[evaluate([]),...actions.map(a=>evaluate([a]))];
 const combinations=[];
 for(let mask=1;mask<(1<<actions.length);mask++){
  const subset=actions.filter((_,i)=>mask&(1<<i));
  if(subset.length<2)continue;
  combinations.push(evaluate(subset));
 }
 const order=(a,b)=>a.result.duration-b.result.duration||a.actions.length-b.actions.length||a.cautiousDuration-b.cautiousDuration||a.key.localeCompare(b.key);
 combinations.sort(order);
 if(combinations.length&&combinations[0].recovered>0)options.push(combinations[0]);
 options.sort(order);
 const blockedCounts={};
 for(const day of baseline.history)for(const b of day.blocked)blockedCounts[b.reason]=(blockedCounts[b.reason]||0)+1;
 const weatherAdvice=c.weather>0?'Keep outdoor stoppages in place. Use only safe, already-permitted indoor work when dependencies and crews allow it; prepare materials and reschedule exposed work after clearance. No weather-day reduction is assumed.':null;
 return {conditions:c,original,baseline,options,recommended:options[0],evaluated:options.length-(options.some(o=>o.key==='combined')?1:0)+combinations.length,blockedCounts,weatherAdvice};
}
