import itertools,json,sys
from pathlib import Path
import numpy as np
from scipy.stats import pearsonr
DATA=json.loads(Path('study/inputs.json').read_text());METRICS=['Bleu_1','Bleu_2','Bleu_3','Bleu_4','METEOR','ROUGE_L'];rows=DATA['sensitive'];groups=sorted({r['img_id'] for r in rows});g=np.array([r['img_id'] for r in rows]);y=np.array([r['hypothesis_avg_overall_blv_rating'] for r in rows]);length=np.log1p([r['hypothesis_length'] for r in rows]);correlations=[]
for condition,rs in DATA.items():
 for m in METRICS:
  for group,key in [('BLV','hypothesis_avg_overall_blv_rating'),('Sighted','hypothesis_avg_overall_sighted_rating')]:
   a=pearsonr([r[m] for r in rs],[r[key] for r in rs]);correlations.append({'condition':condition,'metric':m,'group':group,'n':len(rs),'r':float(a.statistic),'p':float(a.pvalue)})
boot=np.random.default_rng(20261212).integers(0,len(groups),size=(20000,len(groups)));signs=np.array(list(itertools.product([-1,1],repeat=len(groups))),dtype=np.int8)
def fit(x,train,test):
 mu=x[train].mean(axis=0);sd=x[train].std(axis=0);sd[sd==0]=1;a=(x[train]-mu)/sd;b=(x[test]-mu)/sd;ym=y[train].mean();coef=np.linalg.solve(a.T@a+np.eye(x.shape[1]),a.T@(y[train]-ym));pred=np.clip(ym+b@coef,1,5)
 return pred,{'mean':mu.tolist(),'sd':sd.tolist(),'intercept':float(ym),'coefficients':coef.tolist()}
results=[]
for metric in METRICS:
 x=np.array([r[metric] for r in rows]);arms={'metric':x[:,None],'metric_length':np.column_stack([x,length]),'length':length[:,None]};predictions={k:np.zeros(len(rows)) for k in [*arms,'mean']};folds=[]
 for image in groups:
  test=np.where(g==image)[0];train=np.where(g!=image)[0];models={}
  for arm,features in arms.items():predictions[arm][test],models[arm]=fit(features,train,test)
  predictions['mean'][test]=np.clip(y[train].mean(),1,5);folds.append({'image':image,'train_rows':train.tolist(),'test_rows':test.tolist(),'models':models,'mean_prediction':float(predictions['mean'][test][0])})
 errors={k:np.abs(v-y) for k,v in predictions.items()};image_errors={k:np.array([v[g==image].mean() for image in groups]) for k,v in errors.items()};gain=image_errors['metric']-image_errors['metric_length'];ci=np.quantile(gain[boot].mean(axis=1),[.025,.975]);observed=abs(gain.mean());p=float(np.mean(np.abs(signs@gain/len(groups))>=observed-1e-12));loo=[float(np.delete(gain,i).mean()) for i in range(len(groups))]
 results.append({'metric':metric,'primary':metric=='ROUGE_L','predictions':{k:v.tolist() for k,v in predictions.items()},'folds':folds,'image_errors':{k:v.tolist() for k,v in image_errors.items()},'row_mae':{k:float(v.mean()) for k,v in errors.items()},'image_mae':{k:float(v.mean()) for k,v in image_errors.items()},'gain':float(gain.mean()),'gain_ci':ci.tolist(),'signflip_p':p,'image_wins':int(sum(gain>1e-12)),'image_losses':int(sum(gain < -1e-12)),'image_ties':int(sum(abs(gain)<=1e-12)),'leave_one_error_term_out_gain_range':[min(loo),max(loo)]})
out=Path(sys.argv[1] if len(sys.argv)>1 else 'results/first');out.mkdir(parents=True,exist_ok=True);(out/'records.json').write_text(json.dumps({'images':groups,'correlations':correlations,'calibration':results},indent=2)+'\n');primary=next(r for r in results if r['primary']);summary={k:primary[k] for k in ['metric','row_mae','image_mae','gain','gain_ci','signflip_p','image_wins','image_losses','image_ties','leave_one_error_term_out_gain_range']};summary.update(rows=len(rows),image_groups=len(groups),fits=len(groups)*(len(METRICS)*2+1),note='Metric and metric+length fits per metric; common length-only fit repeated for validation, training-mean not a ridge fit. Actual code performs324ridge solves (18*6*3).');summary['actual_ridge_solves']=len(groups)*len(METRICS)*3;(out/'summary.json').write_text(json.dumps(summary,indent=2)+'\n');print(json.dumps(summary,indent=2))
