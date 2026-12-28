import {defaultProject,makeProject,defaults,normal,snapshot,percent,normalizeScenario,recoveryLabels} from './engine.mjs?v=0.7.0';
import {recommendWithRL} from './rl-policy.mjs?v=0.7.0';
import {initSlopeUI} from './slope-ui.mjs?v=0.7.0';
import {benchmark} from './rl-benchmark.mjs?v=0.7.0';
import {createViewer,buildGeometry,componentStatus} from './viewer.mjs?v=0.7.0';
const $=id=>document.getElementById(id);
let project=defaultProject;
try{const saved=localStorage.getItem('constructiq-project-v03');if(saved)project=makeProject(JSON.parse(saved));}catch{}
let plan=recommendWithRL(defaults,project),config=plan.recommended.config,runs={baseline:plan.original,disrupted:plan.baseline,selected:plan.recommended.result},day=Math.min(40,runs.selected.duration),playing=null,selectedFloor='all',modelMode='progress',pickedComponent=null;
const viewer=createViewer($('siteCanvas'),(floor,item)=>{selectedFloor=floor;pickedComponent=item;$('floorSelect').value=floor;draw(snapshot(runs.selected,day));});
const labels=recoveryLabels;
const fmt=n=>n>0?'+'+n:String(n);
const presets={
 normal:{...normal},labour:{...normal,onset:18,labour:60},
 steel:{...normal,onset:18,material:10},rain:{...normal,onset:12,weather:7},
 combined:{...defaults}
};
const plainLabels={none:'Doing nothing',crew:'Adding workers',productivity:'Improving work coordination',expedite:'Getting materials sooner',repair:'Restoring equipment',approval:'Resolving approval delays',quality:'Resolving the quality hold',combined:'Combining recovery actions'};
const stages=[
 {name:'Foundation',phase:'foundation',heights:[9,9,9,9]},
 {name:'Building frame',phase:'frame',heights:[15,26,36,36]},
 {name:'Roof & walls',phase:'roof',heights:[20,31,31,20]},
 {name:'Electrical & plumbing',phase:'services',heights:[12,24,12,24]},
 {name:'Finishing & checks',phase:'finish',heights:[29,29,29,29]}
];
function activePreset(){
 return Object.keys(presets).find(k=>{const p=normalizeScenario(presets[k],project);return ['onset','labour','material','weather','availableWorkers','labourDays','materialScope','equipment','approval','quality','geotechHold'].every(f=>(f==='availableWorkers'?(p[f]??project.crew):p[f])===config[f]);});
}
function paintSelection(){
 document.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.preset===activePreset())));
}
function groupState(stage,s){
 const group=project.tasks.filter(t=>t.phase===stage.phase);
 const amount=Math.round(100*group.reduce((n,t)=>n+t.days*s.progress[t.id],0)/group.reduce((n,t)=>n+t.days,0));
 const blocked=s.blocked.some(b=>group.some(t=>t.id===b.id));
 const state=amount===100?'complete':blocked?'blocked':amount>0?'underway':'pending';
 return {amount,state,label:{complete:'Complete',blocked:'Waiting / blocked',underway:'In progress',pending:'Not started'}[state],color:{complete:'#40c8a9',blocked:'#e17e70',underway:'#e5a950',pending:'#668098'}[state]};
}
function renderContractorViews(s){
 const {baseline,disrupted,selected}=runs;const late=disrupted.duration-baseline.duration;
 const recovered=disrupted.duration-selected.duration,remaining=selected.duration-baseline.duration,max=Math.max(baseline.duration,disrupted.duration,selected.duration);
 $('storyTitle').textContent=late>0?'Your finish date is at risk':late===0?'Your original finish date is unchanged':'Your simulated schedule is shorter';
 let message=late>0?'Without action, the selected site problems add '+late+' day'+(late===1?'':'s')+' to your original '+baseline.duration+'-day plan.': 'These assumptions do not extend the original '+baseline.duration+'-day plan.';
 if(config.intervention!=='none')message+=' '+plainLabels[config.intervention]+(recovered>0?' could recover '+recovered+' day'+(recovered===1?'':'s')+'.':recovered<0?' extends the schedule by '+(-recovered)+' days under these assumptions.':' does not recover any days in this scenario.');
 $('storyText').textContent=message;
 const cards=[{name:'Original plan',days:baseline.duration,detail:'Target finish',cls:'',color:'#86a5c3'},{name:'If you do nothing',days:disrupted.duration,detail:late>0?fmt(late)+' days late':late===0?'On original schedule':fmt(late)+' days vs. plan',cls:'disrupted',color:'#e0aa60'},{name:'With selected plan',days:selected.duration,detail:remaining>0?fmt(remaining)+' days late':remaining===0?'On original schedule':fmt(remaining)+' days vs. plan',cls:'recovery',color:'#57d7b6'}];
 $('storyVisual').innerHTML=cards.map(c=>'<div class="story-metric '+c.cls+'"><span>'+c.name+'</span><strong>Day '+c.days+'</strong><small>'+c.detail+'</small><div class="track"><div class="fill" style="width:'+100*c.days/max+'%;background:'+c.color+'"></div></div></div>').join('');
 const p0=percent(baseline,day),p1=percent(selected,day);
 $('progressDay').textContent='Day '+day;
 $('progressCompare').innerHTML=[['Planned progress',p0,'#86a5c3'],['Simulated progress',p1,'#57d7b6']].map(a=>'<div class="progress-box"><div><span>'+a[0]+'</span><strong>'+a[1]+'%</strong></div><div class="track"><div class="fill" style="width:'+a[1]+'%;background:'+a[2]+'"></div></div></div>').join('');
 $('milestones').innerHTML=stages.map(g=>{const st=groupState(g,s);return '<div class="milestone '+st.state+'"><div class="stage-icon" aria-hidden="true">'+g.heights.map(h=>'<i style="height:'+h+'px"></i>').join('')+'</div><strong>'+g.name+'</strong><small>'+st.label+' · '+st.amount+'%</small><div class="track"><div class="fill" style="width:'+st.amount+'%;background:'+st.color+'"></div></div></div>';}).join('');
 const path=project.tasks.filter(t=>t.name==='Foundation'||['frame','roof','finish'].includes(t.phase)).map(t=>t.id);
 $('impactFlow').innerHTML=path.map(id=>{const a=selected.activities.find(t=>t.id===id),b=baseline.activities.find(t=>t.id===id),delta=a.end-b.end;return '<div class="impact-node '+(delta>0?'delayed':'')+'"><strong>'+a.name+'</strong><small>Planned: day '+b.end+'</small><small>Scenario: day '+a.end+'</small><span class="shift">'+(delta>0?fmt(delta)+' days late':delta===0?'On time':fmt(delta)+' days early')+'</span></div>';}).join('<span class="impact-arrow" aria-hidden="true">›</span>');
 paintSelection();
}
function configFromUI(){return {...config,onset:+$('onset').value,labour:+$('labour').value,material:+$('material').value,weather:+$('weather').value,intervention:'none'};}
function updateControlLabels(){for (const id of ['onset','labour','material','weather'])$(id+'Out').textContent=$(id).value+(id==='labour'?'%':' days');}
const fieldMap={onset:'manualOnset',availableWorkers:'manualWorkers',labourDays:'manualLabourDays',labour:'manualProductivity',material:'manualMaterial',materialScope:'manualScope',weather:'manualWeather',equipment:'manualEquipment',approval:'manualApproval',quality:'manualQuality',geotechHold:'manualGeotech'};
function syncControls(){
 for(const k of ['onset','labour','material','weather'])$(k).value=config[k];
 $('manualWorkers').max=project.crew;$('plannedWorkers').textContent='Planned crew: '+project.crew+' workers';
 for(const [k,id] of Object.entries(fieldMap)){
  let value=config[k];if(value===null)value=project.crew;
  $(id).value=value;
 }
 updateControlLabels();$('manualError').textContent='';
}
function readManual(){
 const next={...config,intervention:'none'};
 for(const [k,id] of Object.entries(fieldMap))next[k]=k==='materialScope'?$(id).value:Number($(id).value);
 return normalizeScenario(next,project);
}
$('manualForm').onsubmit=e=>{e.preventDefault();try{runConfig(readManual());$('manualResults').scrollIntoView({behavior:'smooth',block:'start'});}catch(err){$('manualError').textContent=err.message;}};

function statusAt(t,s){if(s.progress[t.id]>=1-1e-8)return 'Complete';if(s.blocked.some(b=>b.id===t.id))return 'Blocked';if(s.progress[t.id]>0)return 'In progress';return 'Pending';}
function bar(n,v,max,color){return '<div class="barrow"><div class="barlabel"><span>'+n+'</span><strong>'+v+' days</strong></div><div class="track"><div class="fill" style="width:'+100*v/max+'%;background:'+color+'"></div></div></div>';}
function render(){
 const {baseline,disrupted,selected}=runs,s=snapshot(selected,day),delta=selected.duration-baseline.duration,recovered=disrupted.duration-selected.duration;
 $('kpis').innerHTML=[['Planned completion',baseline.duration+' days','Undisrupted baseline',''],['New finish time',selected.duration+' days',fmt(delta)+' days vs. original plan',delta>0?'warn':'green'],['Project progress',percent(selected,day)+'%','Simulated work · day '+day,'green'],['Days recovered',recovered+' days','Compared with doing nothing',recovered<0?'warn':'green']].map(k=>'<div class="kpi"><span>'+k[0]+'</span><strong class="'+k[3]+'">'+k[1]+'</strong><small>'+k[2]+'</small></div>').join('');
 $('day').max=selected.duration;$('day').value=day;$('dayValue').textContent='Day '+day;$('canvasDay').textContent=day;$('timelineEnd').textContent='Day '+selected.duration;
 const max=Math.max(baseline.duration,disrupted.duration,selected.duration);
 $('bars').innerHTML=bar('Original schedule',baseline.duration,max,'#86a5c3')+bar('No intervention',disrupted.duration,max,'#e0aa60')+bar('Selected scenario',selected.duration,max,'#57d7b6');
 let active=project.tasks.filter(t=>['Blocked','In progress'].includes(statusAt(t,s))); let current=active.length?active:project.tasks.filter(t=>statusAt(t,s)==='Pending').slice(0,3);
 $('activity').innerHTML='<div class="activityrow"><span>Crew allocated (day '+s.day+')</span><strong>'+s.used+' / '+s.capacity+'</strong></div>'+ (day===selected.duration?'<p style="margin-top:12px">All activities complete.</p>':current.map(t=>'<div class="activityrow"><span>'+t.name+(s.blocked.find(b=>b.id===t.id)?'<br><small style="color:#a2b3c1">'+s.blocked.find(b=>b.id===t.id).reason+'</small>':'')+'</span><span class="status '+(statusAt(t,s)==='Blocked'?'warn':'')+'">'+statusAt(t,s)+'</span></div>').join(''));
 $('activityTable').innerHTML=selected.activities.map(t=>{const b=baseline.activities.find(a=>a.id===t.id);return '<tr><td>'+t.name+'</td><td>'+ (t.deps.join(', ')||'—')+'</td><td>'+t.start+'</td><td>'+t.end+'</td><td>'+fmt(t.end-b.end)+'</td><td>'+statusAt(t,s)+'</td></tr>';}).join('');
 const horizon=Math.ceil(max/10)*10;
 $('gantt').innerHTML='<div class="gantt-inner"><div class="gantt-row"><span>Activity</span><div style="display:flex;justify-content:space-between">'+Array.from({length:11},(_,i)=>'<span>'+i*horizon/10+'</span>').join('')+'</div></div>'+selected.activities.map(t=>{const b=baseline.activities.find(a=>a.id===t.id);return '<div class="gantt-row"><span>'+t.name+'</span><div class="gantt-track"><div title="Baseline '+b.start+'–'+b.end+'" class="gbar" style="left:'+100*b.start/horizon+'%;width:'+100*(b.end-b.start)/horizon+'%"></div><div title="Selected '+t.start+'–'+t.end+'" class="gbar sel" style="left:'+100*t.start/horizon+'%;width:'+100*(t.end-t.start)/horizon+'%"></div></div></div>';}).join('')+'<div class="legend"><span><i style="background:#8da8c9"></i> Original</span><span><i style="background:#57d7b6"></i> Scenario</span></div><p>Bars span first start to final finish, including interruptions.</p></div>';
 const {options,recommended:best}=plan,optMax=Math.max(...options.map(o=>o.result.duration));
 const recoveredText=n=>n>0?n+' day'+(n===1?'':'s')+' recovered':n<0?(-n)+' days slower':'No days recovered';
 const assumptionText=a=>a.amount+' '+a.unit+(a.unit==='percentage points'?' of productivity restored':'');
 $('recommendationHeadline').innerHTML=best.key==='none'
   ?'<strong>No schedule improvement predicted under the tested assumptions</strong><p>Keep the disrupted baseline for comparison. Review the site constraints before spending on additional resources. '+plan.evaluated+' candidate plans evaluated.</p>'
   :'<strong>Recommended: '+best.label+'</strong><p>Estimated completion <b>Day '+best.result.duration+'</b> · '+recoveredText(best.recovered)+' · '+(config.intervention===best.key?'Currently previewing recommendation.':'Select its card to preview the recommendation.')+' '+plan.evaluated+' candidate plans evaluated.</p>';
 const {rl}=plan,proposal=rl.proposal,reference=rl.reference;
 const pct=Math.round(100*benchmark.exactFinishMatches/benchmark.scenarios);
 const actionNames=proposal?(proposal.actions.map(a=>recoveryLabels[a.key]).join(' + ')||'Stop / no intervention'):'Not evaluated';
 const badge=rl.source==='rl'?'Learned plan accepted':'Verified baseline preferred';
 const comparison=proposal?'DQN + redundancy check: Day '+proposal.result.duration+' · exhaustive comparison: Day '+reference.result.duration+'.':(rl.error?.includes('Geotechnical')?'Geotechnical review hold is outside DQN training. Exhaustive planning only.':'Learned policy unavailable. The baseline remains active.');
 $('rlStatus').innerHTML='<div class="rl-top"><div><span class="rl-eyebrow">TRAINED DOUBLE DQN · LOCAL INFERENCE</span><h3>'+badge+'</h3><p>'+comparison+'</p></div><div class="rl-badge '+(rl.source==='rl'?'accepted':'fallback')+'">'+(rl.source==='rl'?'RL verified':'Verified fallback')+'</div></div><div class="rl-metrics"><div><span>Learned proposal</span><strong>'+actionNames+'</strong></div><div><span>Raw DQN finish match</span><strong>'+pct+'% ('+benchmark.exactFinishMatches+'/'+benchmark.scenarios+')</strong></div><div><span>Mean finish gap vs. exhaustive</span><strong>'+benchmark.meanFinishRegret+' days</strong></div></div><details><summary>Model training & decision trace</summary><p>Trained on '+rl.training.scenarios+' simulated projects, '+rl.training.transitions.toLocaleString()+' experience transitions and '+rl.training.gradientSteps.toLocaleString()+' gradient updates. The model adds candidate interventions one at a time, then stops.</p><p>'+(proposal?.trace.length?proposal.trace.map(t=>recoveryLabels[t.action]+' → Day '+t.finishDay).join(' · '):'No intervention selected.')+'</p><p>'+(proposal?.removed.length?'Redundant actions removed: '+proposal.removed.map(a=>recoveryLabels[a]).join(', ')+'.':'No redundant actions removed.')+'</p><p>Held-out synthetic results only; not real-project accuracy. Raw DQN worst finish gap: '+benchmark.worstFinishRegret+' days. After redundant-action removal, '+benchmark.acceptedAfterPruning+'/'+benchmark.scenarios+' proposals met the baseline objective. The exhaustive simulator overrides any weaker plan. No intervention is applied to a real site.</p></details>';
 const blocks=Object.entries(plan.blockedCounts).sort((a,b)=>b[1]-a[1]);
 $('diagnosis').textContent=blocks.length?'Observed simulated blockers: '+blocks.map(([k,n])=>k+' ('+n+' activity-days)').join(' · ')+'.':'No activity was blocked in the disrupted schedule; lower productivity may still delay work.';
 $('weatherAdvice').textContent=plan.weatherAdvice||'';$('weatherAdvice').hidden=!plan.weatherAdvice;
 $('solutionResults').innerHTML=options.map(o=>{
 const late=o.result.duration-baseline.duration,chosen=o.key===config.intervention,recommended=o.key===best.key&&best.key!=='none';
 const actions=o.actions.map(a=>'<li><strong>'+recoveryLabels[a.key]+' · '+assumptionText(a)+'</strong><p>'+a.detail+'</p><small>'+a.requirement+'</small></li>').join('');
 return '<div class="solution-card '+(chosen?'chosen ':'')+(recommended?'recommended':'')+'"><div class="solution-main">'+(recommended?'<span class="recommendation-tag">Recommended for review</span>':'')+'<strong>'+o.label+'</strong><span>'+recoveredText(o.recovered)+'</span></div><div class="solution-number">Day '+o.result.duration+'</div><small>'+ (late>0?late+' days behind original plan':late===0?'Matches original plan':(-late)+' days ahead of original plan')+'</small>'+ (o.actions.length?'<div class="sensitivity">Cautious scenario: Day '+o.cautiousDuration+' ('+recoveredText(o.cautiousRecovered)+')</div><ul class="action-list">'+actions+'</ul>':'<p class="help">Comparison baseline without recovery.</p>')+'<button class="btn '+(chosen?'primary':'')+'" data-solution="'+o.key+'" aria-pressed="'+chosen+'">'+(chosen?'Preview selected':'Preview this plan')+'</button></div>';
 }).join('');
 $('solutionResults').querySelectorAll('[data-solution]').forEach(b=>b.onclick=()=>chooseSolution(b.dataset.solution));
 $('options').innerHTML=options.map(o=>bar(o.label+(o.key===config.intervention?' · selected':''),o.result.duration,optMax,o.key===best.key?'#57d7b6':'#809ab6')).join('');
 $('recommendations').innerHTML='<div class="activityrow"><span>Recommended option</span><strong>'+best.label+'</strong></div><div class="activityrow"><span>Estimated duration</span><strong>'+best.result.duration+' days</strong></div><div class="activityrow"><span>Recovery opportunity</span><strong>'+best.recovered+' days</strong></div><div class="activityrow"><span>Cautious scenario</span><strong>'+best.cautiousDuration+' days</strong></div><p style="margin-top:12px">Review the generated action assumptions, cost, availability, safety and contractual impact before using any plan. No intervention cost or feasibility data is available.</p>';
 $('log').innerHTML=selected.log.filter(e=>e.day<=day).map(e=>'<div class="activityrow"><span>'+e.event+'</span><small>Day '+e.day+'</small></div>').join('')||'<p>No completed activities yet.</p>';
 renderContractorViews(s);
 draw(s);
}
function draw(s){
 viewer.setState(project,s,selectedFloor,modelMode);
 const statusLabels={complete:'Complete',ongoing:'In progress',pending:'Not started',blocked:'Blocked',base:'Site base'};
 const content=buildGeometry(project,s,modelMode,selectedFloor);
 const unique=new Map();
 for(const part of content){if(selectedFloor!=='all'&&part.id!==selectedFloor||part.state==='base')continue;const k=part.component+'|'+part.task+'|'+part.state;if(!unique.has(k))unique.set(k,part);}
 const entries=[...unique.values()];
 $('componentSummary').innerHTML=entries.map(p=>'<div class="component-row"><span><strong>'+p.component+'</strong><small>'+p.task+'</small></span><span class="component-state '+p.state+'">'+statusLabels[p.state]+'</span></div>').join('')||'<p class="help">No components in this view. Select a different zone or view.</p>';
 if(pickedComponent){const current=content.find(p=>p.id===pickedComponent.id&&p.component===pickedComponent.component&&p.task===pickedComponent.task);$('pickedComponent').textContent=current?'Selected: '+current.component+' · '+statusLabels[current.state]+' · linked to '+current.task:'Select a visible component to inspect it.';}
 else $('pickedComponent').textContent='Select a visible component to inspect it.';
 const descriptions={progress:'Construction status colours; translucent grey architecture represents planned, not installed, components.',completed:'Illustrative completed design with material colours — not actual progress or measured BIM.',structure:'Structural geometry only, coloured by simulated construction status.',cutaway:'Exterior walls hidden to expose stairs, partitions, doors and services. Select a floor to isolate it.'};
 $('modelDescription').textContent=descriptions[modelMode];

 const items=project.tasks.filter(t=>selectedFloor==='all'?t.phase==='frame':selectedFloor==='foundation'?t.phase==='foundation':selectedFloor==='roof'?t.phase==='roof':String(t.floor)===selectedFloor);
 $('floorDetails').innerHTML=items.map(t=>'<div><span>'+t.name+'</span><strong>'+Math.round(100*s.progress[t.id])+'% · '+statusAt(t,s)+'</strong></div>').join('');
}
function refreshProject(){
 $('projectName').textContent=project.name;$('projectMeta').textContent=project.type+' · '+project.tasks.length+' activities · '+project.floors+' floors · '+project.crew+' workers';
 $('floorSelect').innerHTML='<option value="all">All floors</option><option value="foundation">Foundation</option>'+Array.from({length:project.floors},(_,i)=>'<option value="'+(i+1)+'">'+(i===0?'Ground floor':'Floor '+(i+1))+'</option>').join('')+'<option value="roof">Roof & envelope</option>';
 selectedFloor='all';pickedComponent=null;$('floorSelect').value=selectedFloor;$('onset').max=365;
}
function changeProject(p){
 if(playing){clearInterval(playing);playing=null;$('play').textContent='▶ Play progress';}
 project=p;setPlan(defaults);day=Math.min(40,runs.selected.duration);refreshProject();syncControls();viewer.setState(project,snapshot(runs.selected,day));render();
 try{if(p===defaultProject)localStorage.removeItem('constructiq-project-v03');else localStorage.setItem('constructiq-project-v03',JSON.stringify({name:p.name,type:p.type,floors:p.floors,crew:p.crew,pace:p.pace}));}catch{}
 $('projectDialog').close();
}
function switchMode(mode){document.body.classList.toggle('engineer-mode',mode==='engineer');$('contractorMode').setAttribute('aria-pressed',String(mode==='contractor'));$('engineerMode').setAttribute('aria-pressed',String(mode==='engineer'));requestAnimationFrame(()=>viewer.render());}
$('contractorMode').onclick=()=>switchMode('contractor');$('engineerMode').onclick=()=>switchMode('engineer');$('advancedLink').onclick=()=>switchMode('engineer');
$('newProject').onclick=()=>{$('projectError').textContent='';$('projectDialog').showModal();};
$('closeProject').onclick=()=>$('projectDialog').close();
$('loadSample').onclick=()=>changeProject(defaultProject);
$('projectForm').onsubmit=e=>{e.preventDefault();try{changeProject(makeProject({name:$('newName').value,type:$('newType').value,floors:+$('newFloors').value,crew:+$('newCrew').value,pace:+$('newPace').value}));}catch(err){$('projectError').textContent=err.message;}};
$('floorSelect').onchange=()=>{selectedFloor=$('floorSelect').value;pickedComponent=null;draw(snapshot(runs.selected,day));};
$('modelMode').onchange=()=>{modelMode=$('modelMode').value;pickedComponent=null;draw(snapshot(runs.selected,day));};
$('zoomIn').onclick=()=>viewer.zoom(.86);$('zoomOut').onclick=()=>viewer.zoom(1.16);$('resetView').onclick=()=>{selectedFloor='all';pickedComponent=null;$('floorSelect').value='all';viewer.reset();draw(snapshot(runs.selected,day));};
function setPlan(next){plan=recommendWithRL(next,project);config=plan.recommended.config;runs={baseline:plan.original,disrupted:plan.baseline,selected:plan.recommended.result};}
function runConfig(next){setPlan(next);syncControls();day=Math.min(day,runs.selected.duration);render();}
function chooseSolution(key){const option=plan.options.find(o=>o.key===key);if(!option)return;config=option.config;runs={baseline:plan.original,disrupted:plan.baseline,selected:option.result};day=Math.min(day,runs.selected.duration);render();}
function apply(){runConfig(configFromUI());}
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>runConfig(presets[b.dataset.preset]));
$('guideBtn').onclick=()=>{const open=$('guideFlow').classList.toggle('hidden')===false;$('guideBtn').setAttribute('aria-expanded',String(open));$('guideBtn').textContent=open?'Hide explanation':'How it works';};
$('scheduleLink').onclick=()=>{document.querySelector('[data-tab="schedule"]').click();window.scrollTo({top:0,behavior:'smooth'});};
function download(name,data,type){const u=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
$('report').onclick=()=>download('twin-scenario.json',JSON.stringify({project:{name:project.name,type:project.type,floors:project.floors,crew:project.crew,pace:project.pace},limitations:'RL trained on synthetic simulated transitions; proposals verified against exhaustive simulation. Not real-project accuracy; no intervention cost or operational feasibility validation.',inspectionDay:day,recoveryModel:{algorithm:'Double DQN with exhaustive verification',training:plan.rl.training,benchmark,source:plan.rl.source,learnedProposal:plan.rl.proposal?{actions:plan.rl.proposal.actions,finishDay:plan.rl.proposal.result.duration,rawFinishDay:plan.rl.proposal.rawDuration,removed:plan.rl.proposal.removed,trace:plan.rl.proposal.trace}:null,recommended:plan.recommended.key,evaluated:plan.evaluated,options:plan.options.map(o=>({key:o.key,actions:o.actions,estimatedDuration:o.result.duration,cautiousDuration:o.cautiousDuration,recovered:o.recovered,config:o.config}))},...runs},null,2),'application/json');
$('csv').onclick=()=>download('activity-schedule.csv',['id,activity,predecessors,baseline_start,baseline_finish,scenario_start,scenario_finish',...runs.selected.activities.map(t=>{const b=runs.baseline.activities.find(a=>a.id===t.id);return [t.id,t.name,t.deps.join('|'),b.start,b.end,t.start,t.end].join(',')})].join('\n'),'text/csv');
$('apply').onclick=apply;$('reset').onclick=()=>{setPlan(defaults);syncControls();day=Math.min(40,runs.selected.duration);viewer.reset();render()};
for(const id of ['onset','labour','material','weather'])$(id).addEventListener('input',updateControlLabels);
$('day').oninput=()=>{day=+$('day').value;render()};$('rotate').onclick=()=>{viewer.orbit(Math.PI/4);};
$('play').onclick=()=>{if(playing){clearInterval(playing);playing=null;$('play').textContent='▶ Play progress';return;}if(day>=runs.selected.duration)day=0;$('play').textContent='Ⅱ Pause';playing=setInterval(()=>{day++;if(day>=runs.selected.duration){day=runs.selected.duration;clearInterval(playing);playing=null;$('play').textContent='▶ Play progress';}render();},350)};
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>{document.querySelectorAll('.nav').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.tab-panel').forEach(x=>x.classList.toggle('hidden',x.id!==b.dataset.tab));if(b.dataset.tab==='overview')draw(snapshot(runs.selected,day));});
initSlopeUI();
window.addEventListener('resize',()=>draw(snapshot(runs.selected,day)));refreshProject();syncControls();render();
