import {numeric,categorical,validateSlopeModel,predictSlope} from './slope.mjs?v=0.7.0';
export function initSlopeUI(){
 const $=id=>document.getElementById(id);
 let model=null;
 function status(s){$('slopeStatus').textContent=s;}
 const setText=(id,value)=>$(id).textContent=value;
 function load(m){
  model=validateSlopeModel(m);$('slopeInputs').replaceChildren();
  for(const [k,label] of [...numeric,...categorical]){
   const wrapper=document.createElement('label');wrapper.textContent=label;
   const el=document.createElement(model.numeric.includes(k)?'input':'select');el.id='slope-'+k;el.required=true;
   if(model.numeric.includes(k)){el.type='number';el.step='any';el.placeholder='Measured value';}
   else{
    const first=document.createElement('option');first.value='';first.textContent='Select observed category';el.append(first);
    for(const cat of model.categories[k]){const opt=document.createElement('option');opt.value=cat;opt.textContent=cat;el.append(opt);}
   }
   wrapper.append(el);$('slopeInputs').append(wrapper);
  }
  $('slopeAssess').disabled=false;$('slopeForm').hidden=false;$('slopeResult').hidden=true;$('slopeMetrics').hidden=false;
  const b=m.benchmark;
  setText('slopeMetrics',b&&Number.isFinite(b.testRows)&&Number.isFinite(b.test?.mae)&&Number.isFinite(b.labelAccuracy)?'Imported model report: '+b.testRows.toLocaleString()+' held-out rows · FoS MAE '+b.test.mae.toFixed(3)+' · dataset-label agreement '+(b.labelAccuracy*100).toFixed(1)+'%. File-reported metrics, not independently validated in your browser.':'Model artifact imported. No benchmark metadata available.');
  status('Model loaded locally in this browser. No file or measurements were uploaded.');
 }
 $('slopeFile').onchange=async()=>{
  try{const f=$('slopeFile').files[0];if(!f)return;if(f.size>10*1024*1024)throw Error('Model file exceeds 10 MB');load(JSON.parse(await f.text()));}
  catch(e){model=null;$('slopeForm').hidden=true;$('slopeResult').hidden=true;$('slopeMetrics').hidden=true;status('Cannot load model: '+e.message);}
 };
 $('slopeForm').onsubmit=e=>{
  e.preventDefault();try{
   if(!model)throw Error('Import a model first');
   const input=Object.fromEntries([...numeric,...categorical].map(([k])=>[k,model.numeric.includes(k)?Number($('slope-'+k).value):$('slope-'+k).value]));
   const result=predictSlope(model,input);$('slopeResult').hidden=false;
   setText('slopeFos',result.factorOfSafety.toFixed(3));setText('slopeLabel',result.datasetLabel+' (dataset label only)');
   setText('slopeMessage','Research estimate, not a determination of safety. No result authorizes excavation or changes a site hold. Qualified geotechnical review and verified site conditions are required.');
   status('Assessment calculated locally.');
  }catch(err){$('slopeResult').hidden=true;status(err.message);}
 };
 $('slopeGoHold').onclick=()=>{document.querySelector('[data-tab="overview"]').click();$('manualGeotech').scrollIntoView({block:'center',behavior:'smooth'});$('manualGeotech').focus();};
}
