"""code repairs of a record: general rules only, nothing about any one script. repair(rec, units) -> (rec, notes)"""
import copy,re,difflib
LOW=('crawl','lie','hang','float','swim','climb'); UPRIGHT={'laugh','hug','give','open','close','dance','throw','kick','shoot','dribble','run','wave','cook','write','work','jump','follow','leave','go'}
CARRIED={'pull','lift','carry','catch'}
def pose(i): return (i or 'stand').split(' ')[0]
def rel(i): m=re.match(r'\w+ (on|in|under|above|beside|behind|before|at) (.+)',i or ''); return (m[1],m[2]) if m else (None,None)
def repair(rec,units):
    r=copy.deepcopy(rec); notes=[]; N=notes.append
    cast={c['id'] for c in r.get('cast',[]) if c.get('id')}
    r['beats']=[b for b in r.get('beats',[]) if isinstance(b.get('s'),int)]
    have={b['s'] for b in r['beats']}
    for i in range(1,len(units)+1):
        if i not in have: r['beats'].append({'s':i,'deeds':[]})      # a sentence left out holds the picture, its states go on
    r['beats'].sort(key=lambda b:b['s'])
    st={x['who']:x.get('is') or 'stand' for x in r.get('start') or [] if x.get('who')}
    hold={}                                                          # thing -> person
    for t in r.get('things') or []:
        m=re.match(r'(?:in|on) ([\w-]+)',str(t.get('is') or '')); 
        if m and m[1] in cast: hold[t['id']]=m[1]
    first={}
    for b in r['beats']:
        for d in b.get('deeds') or []: first.setdefault(d.get('who'),(b['s'],d.get('do')))
    for c in cast:                                                   # nobody pops up: who has no start comes, or was there from the start
        if c not in st and c not in {t.get('id') for t in r.get('things') or []} and first.get(c,(0,'come'))[1] not in('come','go') and first.get(c): st[c]='stand'; r.setdefault('start',[]).append({'who':c,'is':'stand'}); N(f'start {c}')
    for b in r['beats']:
        out=[]; sent=units[b['s']-1][1] if b['s']<=len(units) else ''; who_says=units[b['s']-1][0].replace(' says','').strip().lower() if b['s']<=len(units) else ''
        for d in b.get('deeds') or []:
            who=d.get('who'); do=d.get('do'); to=str(d.get('to') or ''); was=st.get(who,'gone')
            if who not in cast: 
                out.append(d); 
                continue
            p=pose(was); add=lambda do_,end,**k:(out.append({'who':who,'do':do_,'word':d.get('word'),'end':end,'made':True,**k}),N(f"s{b['s']} {who} {do_} -> {end}"),st.__setitem__(who,end))
            # 1 must be there
            if p=='gone' and do not in('come','go','fall','run','ride','row','climb','drive','leave'): add('come','stand')
            # 2 comes out from under / bumps under: must have been under
            e=str(d.get('end') or ''); 
            if do in('crawl','bump') and to and rel(was)[1]!=to and to not in cast and rel(e)[0]!='under' and (do=='crawl' or d.get('part')=='head'): add('crawl','crawl under '+to,to=to)
            # 3 a low state ends before an upright deed
            p=pose(st.get(who))
            if (p in LOW and p not in('climb','swim') and do in UPRIGHT and not(p=='hang' and do in('give','wave'))) : 
                x=rel(st[who])[1]; add('stand',f'stand beside {x}' if x else 'stand')
            # 4 rows/drives: sits in it
            if do in('row','drive','ride'):
                v=next((x for x in (d.get('with'),to) if x and re.search(r'boat|cycle|bike|scoot|car|van|truck|bus|horse|raft|ship|rickshaw|cart|plane|train',x)),None)
                if v and v not in cast and rel(st.get(who))[1]!=v and not re.search(r'\b(in|on)\b',st.get(who,'')) : add('sit',f"{'sit in' if do!='ride' else 'ride on'} {v}")
            if d.get('end'): 
                # the end repeats a low state although the deed is an upright one
                if pose(d['end']) in('crawl','lie') and do in UPRIGHT: x=rel(d['end'])[1]; d['end']=f'stand beside {x}' if x else 'stand'; N(f"s{b['s']} end of {who}")
                st[who]=d['end']
            for k,v in (d.get('then') or {}).items() if isinstance(d.get('then'),dict) else []:
                if k in cast: st[k]=v
            # 5 pulled, lifted, carried: the other one's state changes too
            t=to if to in cast else None
            if do in CARRIED and t and not (isinstance(d.get('then'),dict) and t in d['then']):
                n= f'ride on {who}' if do in('lift','carry') else re.sub(r'^(hang|climb|swim|crawl|kneel|crouch|lie)\b','sit',st.get(who,'stand')) if pose(st.get(t)) in('hang','swim','lie','climb') and do=='pull' else None
                if n: d.setdefault('then',{})[t]=n; st[t]=n; N(f"s{b['s']} then {t} {n}")
            out.append(d)
        for k,v in (b.get('feel') or {}).items():
            if v in('laugh','cry') and k in cast and not any(d.get('who')==k and d.get('do')==v for d in out) and pose(st.get(k))!='gone': out.append({'who':k,'do':v,'word':sent.split()[-1] if sent else '','end':st.get(k,'stand'),'made':True}); N(f"s{b['s']} {k} {v}s")
        # 6 the word: the nearest words of the sentence
        for d in out:
            w=str(d.get('word') or '')
            if w and w.lower() not in sent.lower():
                m=difflib.get_close_matches(w,sent.split(),1,0.6); N(f"s{b['s']} word {w}->{m[:1]}"); d['word']=m[0] if m else sent.split()[len(sent.split())//2] if sent else ''
        b['deeds']=out
    # 7 the speaker is in the picture
    return r,notes
