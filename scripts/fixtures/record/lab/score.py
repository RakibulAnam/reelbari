import json,re,sys,glob,collections
from facts import FACTS
HANDS=re.compile(r'(hand|hands|arm|arms|head|back|shoulder|pocket|mouth)',re.I)
def sim(r):
    """the state after every sentence: people, things, world, feelings"""
    st={}; th={}; feel={}; world={}; out={}; place=None
    for x in r.get('start') or []: st[x['who']]=x.get('is','')
    for x in r.get('things') or []: th[x['id']]=x.get('is','')
    deeds=collections.defaultdict(list)
    for b in r.get('beats',[]):
        s=b['s']; p=b.get('place')
        w=b.get('world'); 
        for q in (w if isinstance(w,list) else [w] if w else []):
            k=q.get('what') if isinstance(q,dict) else str(q)
            if k in('calm',): world={}
            elif k=='light': world.pop('dark',None)
            else: world[k]=q
        for d in b.get('deeds') or []:
            who=d.get('who','?'); deeds[s].append(d); do=d.get('do'); t=str(d.get('to','')); wi=str(d.get('with',''))
            for one in [z.strip() for z in who.split(',')]:
                if d.get('end') is not None: st[one]=d['end']
            if do in('take','hold','catch','lift','carry','show','drink','eat','call','play','row','dribble') : 
                o=wi or (t if t not in st else '')
                if o: th[o]=f"in {who} {d.get('part','hand')}"
            elif wi and do in('come','go','run','search','work','read','write','jump','ride','leave','climb','look','shoot') and do!='shoot': th[wi]=th.get(wi) if who in str(th.get(wi,'')) else f'in {who} hand'
            if do=='give': th[wi or t]=f'in {t} hand'
            if do in('put','hide') and wi: th[wi]=('' if re.match(r'(on|in|under|behind|beside)',t) else 'on ')+t
            if do in('throw','shoot','kick','drop') and (wi): th[wi]='at '+(t or 'ground')
            for k,v in (d.get('then') or {}).items() if isinstance(d.get('then'),dict) else []:
                if k in st or any(c.get('id')==k for c in r.get('cast',[]) ) : st[k]=v
                else: th[k]=v
        feel.update(b.get('feel') or {})
        out[s]=dict(st=dict(st),th=dict(th),feel=dict(feel),world=dict(world),place=p)
    return out,deeds
def at(out,s):
    ks=[k for k in out if k<=s]; return out[max(ks)] if ks else dict(st={},th={},feel={},world={},place=None)
def find(m,r): return [(k,str(v)) for k,v in m.items() if re.search(r,k,re.I)]
def check(f,r,out,deeds):
    k=f[0]
    J=lambda d:json.dumps({x:d.get(x) for x in('to','with','part','how','then')},ensure_ascii=False)
    if k=='is': l=find(at(out,f[1])['st'],f[2]); return any(re.search(f[3],v,re.I) for _,v in l)
    if k=='not': l=find(at(out,f[1])['st'],f[2]); return bool(l) and not any(re.search(f[3],v,re.I) for _,v in l)
    if k=='deed': return any(re.search(f[3],d.get('who',''),re.I) and (re.fullmatch(f[4],d.get('do','')) or (d.get('do')=='other' and re.search(f[4],d.get('how',''),re.I)))and (not f[5] or re.search(f[5],J(d),re.I)) for s in range(f[1],f[2]+1) for d in deeds.get(s,[]))
    if k=='has': return any(re.search(f[3],x,re.I) and re.search(f[2],v,re.I) for x,v in at(out,f[1])['th'].items() if v)
    if k=='over': return any(re.search(f[3],x,re.I) and re.search(f[2]+'.*head|head.*'+f[2],v or '',re.I) for x,v in at(out,f[1])['th'].items()) or any(re.search(f[2],d.get('who',''),re.I) and re.search(f[3],J(d)) and re.search('head|over',J(d)+d.get('end',''),re.I) for d in deeds.get(f[1],[]))
    if k=='thing': return any(re.search(f[2],x,re.I) and re.search(f[3],v or '',re.I) for x,v in {**at(out,f[1])['th'],**at(out,f[1])['st']}.items())
    if k=='thing_or': return any(re.search(f[2],x,re.I) and re.search(f[3],v or '',re.I) for x,v in {**at(out,f[1])['th'],**at(out,f[1])['st']}.items())
    if k=='world': return any(re.search(f[2],x+' '+json.dumps(v),re.I) for x,v in at(out,f[1])['world'].items())
    if k=='feel': return any(re.search(f[3],v) for _,v in find(at(out,f[1])['feel'],f[2]))
    if k=='actor': return any(re.search(f[3],d.get('who','')+' '+str(d.get('with','')),re.I) and re.search(f[4],J(d)+d.get('end',''),re.I) for s in range(f[1],f[2]+1) for d in deeds.get(s,[]))
    if k=='crowdjoy': return any(re.search('crowd|gym|audience|people|spectator|fans',d.get('who',''),re.I) for s in range(f[1],f[2]+1) for d in deeds.get(s,[])) or any(re.search('crowd|gym|people|fans',x) for x in at(out,f[2])['feel'])
    if k=='acted': return bool(deeds.get(f[1]))
    if k=='any': return any(re.search(f[3],json.dumps(d),re.I) for s in range(f[1],f[2]+1) for d in deeds.get(s,[]))
def words(name,r):
    from split import units
    import unicodedata as U
    u=units(open(f'scripts/{name}.txt').read()); n=ok=0
    for b in r.get('beats',[]):
        for d in b.get('deeds') or []:
            n+=1; w=U.normalize('NFC',str(d.get('word','')))
            if 0<b['s']<=len(u) and w and w.lower() in U.normalize('NFC',u[b['s']-1][1]).lower(): ok+=1
    return ok,n
if __name__=='__main__':
    tag=sys.argv[1]; tot=[0,0]; show='-v' in sys.argv
    for name in FACTS:
        rows=[];miss=collections.Counter(); w=[0,0]; use=[]
        for p in sorted(glob.glob(f'out/{tag}-{name}-*.json')):
            j=json.load(open(p)); r=j['rec']; use.append((j['usage'].get('out') or j['usage'].get('completion_tokens'),round(j['sec']),len(json.dumps(r,ensure_ascii=False))))
            if 'beats' not in r: rows.append(0); miss['BROKEN JSON']+=1; continue
            try: out,deeds=sim(r)
            except Exception as e: rows.append(0); miss['SIM '+str(e)]+=1; continue
            g=0
            for f in FACTS[name]:
                if check(f,r,out,deeds): g+=1
                else: miss[str(f)]+=1
            rows.append(g); a=words(name,r); w[0]+=a[0]; w[1]+=a[1]
        if not rows: continue
        n=len(FACTS[name]); tot[0]+=sum(rows); tot[1]+=n*len(rows)
        print(f'{name:14} {rows} of {n}  words {w[0]}/{w[1]}  out/sec/chars {use}')
        if show: 
            for m,c in miss.most_common(): print('     miss',c,m)
    print('ALL',tot[0],'/',tot[1],round(100*tot[0]/max(1,tot[1]),1),'%')
