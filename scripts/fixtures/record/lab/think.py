import json,glob,re
from score import *; from repair import repair; from split import units
rows=[]
for tag in('low3','low4'):
  for name in FACTS:
    U=units(open(f'scripts/{name}.txt').read())
    for p in glob.glob(f'out/{tag}-{name}-*.json'):
        j=json.load(open(p)); r=j['rec']; q,_=repair(r,U)
        def sc(q): o,d=sim(q); return sum(check(f,q,o,d) for f in FACTS[name])
        rows.append((tag,name,j['usage']['out'],j['sec'],j['usage']['in'],len(json.dumps(r,ensure_ascii=False)),sc(r),sc(q),len(FACTS[name])))
for lo,hi in((0,2000),(2000,5000),(5000,8000),(8000,99999)):
    g=[x for x in rows if lo<=x[2]<hi]
    if g: print(lo,hi,'n',len(g),'raw %.1f rep %.1f'%(100*sum(x[6] for x in g)/sum(x[8] for x in g),100*sum(x[7] for x in g)/sum(x[8] for x in g)),'whole',sum(x[7]==x[8] for x in g),'sec %.0f'%(sum(x[3] for x in g)/len(g)))
import statistics as s
print('out median',s.median(x[2] for x in rows),'mean',s.mean(x[2] for x in rows),'in',s.mean(x[4] for x in rows),'sec median',s.median(x[3] for x in rows),'max',max(x[3] for x in rows),'chars',s.mean(x[5] for x in rows))
for t in('low3','low4'):
  g=[x for x in rows if x[0]==t]; 
  for grp in(['en','comedy','bn','final','flood'],['ghost','explainer','u-office','u-eid','u-fire','u-liberation'],['n-school','n-thief','n-space','n-cow','n-ad']):
    h=[x for x in g if x[1] in grp]
    if h: print(t,grp[0],len(h),'raw %.1f rep %.1f'%(100*sum(x[6] for x in h)/sum(x[8] for x in h),100*sum(x[7] for x in h)/sum(x[8] for x in h)),'whole %d'%sum(x[7]==x[8] for x in h))
