"""Private slope dataset research baseline. Do not publish the dataset or model without rights.
Train on a supplied CSV and export a portable, browser-readable model (no executable pickle).
"""
import argparse,json
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.dummy import DummyRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error,mean_squared_error,r2_score,accuracy_score,balanced_accuracy_score,classification_report,confusion_matrix
import sklearn
P=argparse.ArgumentParser()
P.add_argument("csv",type=Path);P.add_argument("--out",type=Path,default=Path("research/generated/slope-model.json"));P.add_argument("--report",type=Path,default=Path("research/generated/slope-benchmark.json"))
args=P.parse_args()
NUM=['SlopeHeight_m','SlopeAngle_deg','Cohesion_kPa','FrictionAngle_deg','UnitWeight_kN_m3','Rainfall_mm_day','GroundwaterDepth_m','GroundwaterRiseRate_m_day','PorePressureRatio','SeismicCoefficient','WeatheringIndex']
CAT=['SoilType','VegetationCover','DrainageCondition']
# "None" is a literal category, not missing. Explicit empty values are missing.
d=pd.read_csv(args.csv,keep_default_na=False,na_values=[''])
required=NUM+CAT+['FactorOfSafety','StabilityStatus']
if d[required].isna().any().any():raise ValueError('Unexpected missing values; inspect data before training')
if d[NUM+CAT].duplicated().any():raise ValueError('Repeated input rows require grouped splitting')
train,test=train_test_split(d,test_size=.20,random_state=42,stratify=d.StabilityStatus)
categories={c:sorted(train[c].unique().tolist()) for c in CAT}
def features(df):
    return np.column_stack([df[NUM].to_numpy(float)]+[(df[c].to_numpy()==v).astype(float) for c in CAT for v in categories[c]])
X,y=features(train),train.FactorOfSafety.to_numpy()
Xt,yt=features(test),test.FactorOfSafety.to_numpy()
dummy=DummyRegressor(strategy='mean').fit(X,y)
model=HistGradientBoostingRegressor(max_iter=240,max_leaf_nodes=31,learning_rate=.12,l2_regularization=.1,random_state=42,early_stopping=False).fit(X,y)
raw=model.predict(Xt)
# Thresholds are properties of supplied labels, not physical acceptance criteria.
def labels(x):return np.where(x<1,'Failure',np.where(x<1.3,'Marginal','Stable'))
pred=labels(raw);truth=test.StabilityStatus.to_numpy()
names=['Failure','Marginal','Stable']
def metrics(p):return {'mae':float(mean_absolute_error(yt,p)),'rmse':float(np.sqrt(mean_squared_error(yt,p))),'r2':float(r2_score(yt,p))}
report={'rows':len(d),'trainRows':len(train),'testRows':len(test),'splitSeed':42,'model':'Histogram gradient boosting regression','baseline':metrics(dummy.predict(Xt)),'test':metrics(raw),'labelAccuracy':float(accuracy_score(truth,pred)),'balancedAccuracy':float(balanced_accuracy_score(truth,pred)),'classification':classification_report(truth,pred,labels=names,output_dict=True,zero_division=0),'labels':names,'confusion':confusion_matrix(truth,pred,labels=names).tolist(),'labelCounts':d.StabilityStatus.value_counts().to_dict(),'thresholdConsistency':float(np.mean(labels(d.FactorOfSafety.to_numpy())==d.StabilityStatus.to_numpy())),'floorCount':int((d.FactorOfSafety==.25).sum()),'capCount':int((d.FactorOfSafety==5).sum()),'sklearnVersion':sklearn.__version__}
# sklearn HistGradientBoosting tree node values already include the learning rate.
trees=[]
for tree in model._predictors:
    nodes=tree[0].nodes
    trees.append([[int(n['feature_idx']),float(n['num_threshold']),int(n['left']),int(n['right']),float(n['value']),int(n['is_leaf'])] for n in nodes])
bounds={c:[float(train[c].min()),float(train[c].max())] for c in NUM}
artifact={'format':'constructiq-slope-regressor-v1','purpose':'research only; not engineering safety clearance','numeric':NUM,'categorical':CAT,'categories':categories,'bounds':bounds,'base':float(model._baseline_prediction.ravel()[0]),'trees':trees,'benchmark':report}
# Verify portable tree evaluation against sklearn on held-out rows.
def portable(x):
    total=artifact['base']
    for tree in trees:
        i=0
        while not tree[i][5]:
            f,t,l,r,_,_=tree[i];i=l if x[f]<=t else r
        total+=tree[i][4]
    return total
assert np.max(np.abs(np.array([portable(x) for x in Xt[:100]])-raw[:100]))<1e-8
args.out.parent.mkdir(parents=True,exist_ok=True);args.report.parent.mkdir(parents=True,exist_ok=True)
args.out.write_text(json.dumps(artifact,separators=(',',':')));args.report.write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
