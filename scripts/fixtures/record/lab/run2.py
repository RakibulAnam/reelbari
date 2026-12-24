import json,sys,concurrent.futures as cf
import run; from prompt import SYSTEM; from split import units
run.ask=run.low
CAST={'n-thief':'chor (thief, man), nana (old grandfather, man)','n-long':'bose (Mr Bose, old man), tia (small girl), sailor (old sailor, man, Mr Bose\'s brother)'}
def one(a):
    name,k,lo,hi=a; u=units(open(f'scripts/{name}.txt').read()); lo=lo or 1; hi=hi or len(u)
    user='Cast (use these ids): '+CAST[name]+'\n'+"\n".join(f'{i+1}. [{w}] {s}' for i,(w,s) in enumerate(u))
    if (lo,hi)!=(1,len(u)): user+=f'\n\nWrite beats ONLY for sentences {lo} to {hi}. "start" and "things" say how everybody and everything is just before sentence {lo}.'
    c,us,sec=run.low(SYSTEM,user+"\n\nWrite the record. JSON only."); i,j=c.find('{'),c.rfind('}')
    try: d=json.loads(c[i:j+1])
    except Exception as e: d={'raw':c}
    json.dump({'usage':us,'sec':sec,'rec':d},open(f'out/part-{name}-{lo}-{hi}-{k}.json','w'),ensure_ascii=False); return name,lo,hi,k,'beats' in d,us,round(sec)
with cf.ThreadPoolExecutor(5) as ex:
    for r in ex.map(one,[('n-thief',k,0,0) for k in range(3)]+[('n-long',k,a,b) for k in range(3) for a,b in((1,13),(14,26))]): print(*r,flush=True)
