import {writeFileSync} from 'node:fs';
import {scenarios} from './generate-replay.mjs';
import {makeRLEnvironment} from '../dist/rl-env.mjs';
import {inferPolicy,prunePolicy} from '../dist/rl-policy.mjs';
import {predictRecovery} from '../dist/planner.mjs';
import {policy} from '../dist/rl-weights.mjs';
const n=Number(process.argv[2]||120),seed=20270105,rows=[];
for(const [i,{condition,project}] of scenarios(seed,n).entries()){
 const environment=makeRLEnvironment(condition,project),r=inferPolicy(environment),pruned=prunePolicy(environment,r),opt=predictRecovery(condition,project,environment.env).recommended,base=environment.env.baseline.duration;
 rows.push({id:i,base,rl:r.result.duration,optimal:opt.result.duration,rlActions:r.actions.length,pruned:pruned.result.duration,prunedActions:pruned.actions.length,cautiousPruned:environment.env.evaluate(pruned.actions).cautiousDuration,optimalActions:opt.actions.length,cautiousRL:environment.env.evaluate(r.actions).cautiousDuration,cautiousOpt:opt.cautiousDuration});
}
const mean=(f)=>rows.reduce((s,r)=>s+f(r),0)/n,round=x=>Math.round(x*1000)/1000;
const benchmark={evaluationSeed:seed,scenarios:n,trainScenarios:policy.training.scenarios,exactFinishMatches:rows.filter(r=>r.rl===r.optimal).length,exactObjectiveMatches:rows.filter(r=>r.rl===r.optimal&&r.rlActions===r.optimalActions&&r.cautiousRL<=r.cautiousOpt).length,prunedFinishMatches:rows.filter(r=>r.pruned===r.optimal).length,acceptedAfterPruning:rows.filter(r=>r.pruned===r.optimal&&r.prunedActions===r.optimalActions&&r.cautiousPruned<=r.cautiousOpt).length,meanRLDaysRecovered:round(mean(r=>r.base-r.rl)),meanOptimalDaysRecovered:round(mean(r=>r.base-r.optimal)),meanFinishRegret:round(mean(r=>r.rl-r.optimal)),worstFinishRegret:Math.max(...rows.map(r=>r.rl-r.optimal)),rlWorseThanNoAction:rows.filter(r=>r.rl>r.base).length};
writeFileSync(new URL('../dist/rl-benchmark.mjs',import.meta.url),'// Synthetic held-out benchmark only.\nexport const benchmark='+JSON.stringify(benchmark)+';\n');
writeFileSync(new URL('./benchmark.json',import.meta.url),JSON.stringify({summary:benchmark,rows},null,2)+'\n');
console.log(benchmark);
