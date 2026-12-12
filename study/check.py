import hashlib,itertools,json,math,sys
from pathlib import Path
import numpy as np
from scipy.linalg import lstsq
from scipy.special import betainc
DATA=json.loads(Path('study/inputs.json').read_text());out=Path(sys.argv[1] if len(sys.argv)>1 else 'results/first');saved=json.loads((out/'records.json').read_text());rows=DATA['sensitive'];groups=sorted({r['img_id'] for r in rows});assert saved['images']==groups;assert len(rows)==68 and len(groups)==18

def close(a,b):np.testing.assert_allclose(a,b,rtol=1e-10,atol=1e-10)
def corr(x,y):
 n=len(x);xm=sum(x)/n;ym=sum(y)/n;dx=[v-xm for v in x];dy=[v-ym for v in y];r=sum(a*b for a,b in zip(dx,dy))/math.sqrt(sum(v*v for v in dx)*sum(v*v for v in dy));p=betainc((n-2)/2,.5,max(0,1-r*r));return r,p
for c in saved['correlations']:
 rs=DATA[c['condition']];assert c['n']==len(rs);key='hypothesis_avg_overall_blv_rating' if c['group']=='BLV' else 'hypothesis_avg_overall_sighted_rating';r,p=corr([r[c['metric']] for r in rs],[r[key] for r in rs]);close([r,p],[c['r'],c['p']])
y=np.array([r['hypothesis_avg_overall_blv_rating'] for r in rows]);length=[math.log1p(r['hypothesis_length']) for r in rows];rng=np.random.Generator(np.random.PCG64(20261212));idx=rng.integers(0,18,size=(20000,18))
for result in saved['calibration']:
 metric=result['metric'];raw=[[r[metric]] for r in rows];features={'metric':raw,'metric_length':[[a[0],b] for a,b in zip(raw,length)],'length':[[x] for x in length]};pred={k:[None]*68 for k in [*features,'mean']}
 for image,fold in zip(groups,result['folds']):
  train=[i for i,r in enumerate(rows) if r['img_id']!=image];test=[i for i,r in enumerate(rows) if r['img_id']==image];assert fold['image']==image and fold['train_rows']==train and fold['test_rows']==test;assert not(set(train)&set(test));ym=sum(y[i] for i in train)/len(train);close(fold['mean_prediction'],ym)
  for name,values in features.items():
   x=np.array(values);mu=np.array([sum(x[i,j] for i in train)/len(train) for j in range(x.shape[1])]);sd=np.array([math.sqrt(sum((x[i,j]-mu[j])**2 for i in train)/len(train)) or 1 for j in range(x.shape[1])]);a=(x[train]-mu)/sd
   # Ridge as augmented least-squares: separate numerical formulation.
   coef=lstsq(np.vstack([a,np.eye(x.shape[1])]),np.concatenate([y[train]-ym,np.zeros(x.shape[1])]),lapack_driver='gelsd')[0];model=fold['models'][name];close(model['mean'],mu);close(model['sd'],sd);close(model['intercept'],ym);close(model['coefficients'],coef)
   for i in test:pred[name][i]=max(1,min(5,float(ym+((x[i]-mu)/sd)@coef)))
  for i in test:pred['mean'][i]=ym
 errors={k:[abs(v-y[i]) for i,v in enumerate(values)] for k,values in pred.items()};image_errors={k:[sum(values[i] for i,r in enumerate(rows) if r['img_id']==image)/sum(r['img_id']==image for r in rows) for image in groups] for k,values in errors.items()}
 for k in pred:close(pred[k],result['predictions'][k]);close(image_errors[k],result['image_errors'][k]);close(sum(errors[k])/68,result['row_mae'][k]);close(sum(image_errors[k])/18,result['image_mae'][k])
 gain=np.array(image_errors['metric'])-np.array(image_errors['metric_length']);close(gain.mean(),result['gain']);close(np.quantile(gain[idx].mean(axis=1),[.025,.975]),result['gain_ci'])
 # Independent recursive enumeration of all signed sums.
 sums=[0.]
 for v in gain:sums=[s-v for s in sums]+[s+v for s in sums]
 p=sum(abs(s/18)>=abs(gain.mean())-1e-12 for s in sums)/len(sums);close(p,result['signflip_p']);assert result['image_wins']==sum(gain>1e-12) and result['image_losses']==sum(gain < -1e-12) and result['image_ties']==sum(abs(gain)<=1e-12)
 loo=[sum(v for j,v in enumerate(gain) if j!=i)/17 for i in range(18)];close([min(loo),max(loo)],result['leave_one_error_term_out_gain_range'])
primary=next(r for r in saved['calibration'] if r['primary']);summary=json.loads((out/'summary.json').read_text());assert summary['rows']==68 and summary['image_groups']==18 and summary['actual_ridge_solves']==324
for k in ['metric','row_mae','image_mae','gain','gain_ci','signflip_p','image_wins','image_losses','image_ties','leave_one_error_term_out_gain_range']:assert summary[k]==primary[k]
print('Independent scalar correlations,324augmentedridge fits,all predictions,18image errors,bootstrap and signflip counts passed')
