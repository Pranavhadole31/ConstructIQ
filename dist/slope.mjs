// Local-only portable slope research inference; not a geotechnical design tool.
export const numeric=[
 ['SlopeHeight_m','Slope height (m)'],['SlopeAngle_deg','Slope angle (°)'],['Cohesion_kPa','Soil cohesion (kPa)'],['FrictionAngle_deg','Friction angle (°)'],['UnitWeight_kN_m3','Unit weight (kN/m³)'],['Rainfall_mm_day','Rainfall (mm/day)'],['GroundwaterDepth_m','Groundwater depth (m)'],['GroundwaterRiseRate_m_day','Groundwater rise (m/day)'],['PorePressureRatio','Pore pressure ratio'],['SeismicCoefficient','Seismic coefficient'],['WeatheringIndex','Weathering index']
];
export const categorical=[['SoilType','Soil type'],['VegetationCover','Vegetation cover'],['DrainageCondition','Drainage condition']];
const finite=Number.isFinite;
export function validateSlopeModel(m){
 if(!m||m.format!=='constructiq-slope-regressor-v1'||!Array.isArray(m.numeric)||!Array.isArray(m.categorical)||m.numeric.join('|')!==numeric.map(x=>x[0]).join('|')||m.categorical.join('|')!==categorical.map(x=>x[0]).join('|')||!finite(m.base)||!Array.isArray(m.trees)||!m.trees.length||m.trees.length>1000)throw Error('Unsupported model format');
 let features=m.numeric.length;
 for(const k of m.numeric){const b=m.bounds?.[k];if(!Array.isArray(b)||b.length!==2||!b.every(finite)||b[0]>=b[1])throw Error('Invalid input bounds');}
 for(const k of m.categorical){const c=m.categories?.[k];if(!Array.isArray(c)||!c.length||c.length>64||c.some(v=>typeof v!=='string'||!v.length||v.length>100)||new Set(c).size!==c.length)throw Error('Invalid categories');features+=c.length;}
 for(const tree of m.trees){
  if(!Array.isArray(tree)||!tree.length||tree.length>4096)throw Error('Invalid tree');
  for(const [i,n] of tree.entries()){
   if(!Array.isArray(n)||n.length!==6||!n.every(finite)||![0,1].includes(n[5]))throw Error('Invalid tree node');
   if(n[5]===0&&(!Number.isInteger(n[0])||n[0]<0||n[0]>=features||![n[2],n[3]].every(j=>Number.isInteger(j)&&j>i&&j<tree.length)))throw Error('Invalid tree branch');
  }
 }
 return m;
}
export function predictSlope(model,input){
 const x=[];
 for(const k of model.numeric){
  const v=input[k],b=model.bounds[k];if(typeof v!=='number'||!finite(v))throw Error('Enter a measured value for '+k);
  if(v<b[0]||v>b[1])throw Error('Outside training range: '+k+' ('+b[0].toFixed(4)+'–'+b[1].toFixed(4)+')');x.push(v);
 }
 for(const k of model.categorical){if(!model.categories[k].includes(input[k]))throw Error('Unsupported category: '+k);for(const v of model.categories[k])x.push(Number(input[k]===v));}
 let fos=model.base;
 for(const tree of model.trees){let i=0;while(!tree[i][5]){const [f,t,l,r]=tree[i];i=x[f]<=t?l:r;}fos+=tree[i][4];}
 if(!finite(fos))throw Error('Model returned an invalid estimate');
 return {factorOfSafety:fos,datasetLabel:fos<1?'Failure':fos<1.3?'Marginal':'Stable'};
}
