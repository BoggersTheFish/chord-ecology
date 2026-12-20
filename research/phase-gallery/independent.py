"""Independent unwrapped integration and audit. Requires Python + NumPy + SciPy."""
import json, math
import numpy as np
from scipy.integrate import solve_ivp
from pathlib import Path

ATOL, RTOL = 3e-13, 3e-13
def rhs(c):
    e=c['edges']; i=np.array([a['i'] for a in e],dtype=int); j=np.array([a['j'] for a in e],dtype=int)
    w=np.array([a['w'] for a in e]); lag=np.array([a['lag'] for a in e])
    w=w*(c['coupling']/max(1,2*w.sum()/c['n']))
    omega=np.array(c['omega']); n=c['n']
    def f(s, q):
        z=q[j]-q[i]-lag
        force=w*(np.sin(z)+c['harmonic']*np.sin(3*z))
        return omega + np.bincount(i,weights=force,minlength=n) - np.bincount(j,weights=force,minlength=n)
    return f
def solve(c,end,kick=None):
    n=round(end/.2)
    t=np.linspace(0,end,n+1)
    def slv(q, win):
        out=solve_ivp(rhs(c),(win[0],win[-1]),q,t_eval=win,method='DOP853',atol=ATOL,rtol=RTOL,max_step=.2)
        assert out.success and len(out.t)==len(win)
        return out.y.T
    if not kick:
        return slv(c['theta'],t)
    index=kick['index']; front=slv(c['theta'],t[:index+1]); updated=front[-1].copy(); updated[kick['voice']]+=kick['amount']
    return np.concatenate([front,slv(updated,t[index:])[1:]])
def rmsdist(a,b):
    n=a.shape[-1]; i,j=np.triu_indices(n,k=1); x=(a[...,j]-a[...,i])-(b[...,j]-b[...,i]);
    return np.sqrt(np.mean(np.angle(np.exp(1j*x))**2,axis=-1))
def find_lag(x):
    hi=len(x)-1
    return min((float(np.sqrt(np.mean(rmsdist(x[hi-23:hi+1],x[hi-23-k:hi-k+1])**2))),k) for k in range(10,96))

rows=[]
for p in json.loads(Path('replay.json').read_text()):
    row={'id':p['id'],'variants':{}}
    for tag,t in p['t'].items():
        states=solve(t['config'],48,t.get('kick'))
        error=float(np.max(rmsdist(states,np.array(t['states']))))
        assert error<3e-5,(p['id'],tag,error)
        row['variants'][tag]={'max_pair_rms_gap_vs_JS':error}
    if p['id'] in ['cluster-orbit','six-voice-slip','open-drift']:
        windows=[48,64,80,96]
        for tag in ('nominal','shuffled','uncoupled'):
            t=p['t'][tag]; long=solve(t['config'],max(windows)); results=[]
            start_period = find_lag(long[:241])[1]
            for endpoint in windows:
                m=round(endpoint/.2)
                best,k=find_lag(long[:m+1])
                locked=np.sqrt(np.mean(rmsdist(long[m-23:m+1],long[m-23-start_period:m-start_period+1])**2))
                results.append({'late_window_end':endpoint,'best_grid_lag':k/5,'best_grid_rms':best,'discovery_lag':start_period/5,'discovery_lag_rms':float(locked)})
            row['variants'][tag]['long_window_checks']=results
            sample = long[480] - long[480-start_period]
            half = len(sample)//2
            row['variants'][tag]['phase_turns_ending_model_s96_at_discovery_lag'] = {
                'between_group_mean_delta_turns': float((np.mean(sample[half:])-np.mean(sample[:half]))/(2*np.pi)),
                'max_within_group_interval_delta_turns': float(max(np.ptp(sample[:half]),np.ptp(sample[half:]))/(2*np.pi))
            }
    rows.append(row)
Path('independent.json').write_text(json.dumps({'solver':'SciPy solve_ivp / DOP853','atol':ATOL,'rtol':RTOL,'max_step':.2,'results':rows},indent=2)+'\n')
print(f'Cross-integrator agreement: {sum(len(r["variants"]) for r in rows)} trajectories, max pairwise angular RMS {max(e["max_pair_rms_gap_vs_JS"] for r in rows for e in r["variants"].values()):.3g} rad')
