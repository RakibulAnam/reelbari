import re,sys
H=re.compile(r'^(?:SCENE|দৃশ্য)\s*[\d০-৯]+\s*[:：]\s*(.*)$'); L=re.compile(r'^((?:Mrs\.|Mr\.|Dr\.)?[^:：.!?।]{1,28})[:：]\s*(.+)$')
NARR=re.compile(r'^(?:narrator|বর্ণনাকারী)$',re.I)
def sents(t): return [x.strip() for x in re.findall(r'[^।.!?]+[।.!?]+["”’]?|[^।.!?]+$',re.sub(r'\b(Mrs|Mr|Dr)\.',r'\1',t)) if x.strip()]
def units(txt):
    out=[]
    for l in txt.strip().splitlines():
        l=l.strip()
        if not l: continue
        m=H.match(l)
        if m: out+= [('picture',s) for s in sents(m[1])]; continue
        m=L.match(l)
        if m and NARR.match(m[1].strip()): out+=[('narrator',s) for s in sents(m[2])]
        elif m: out.append((m[1].strip()+' says',m[2]))
        else: out+=[('narrator',s) for s in sents(l)]
    return out
if __name__=='__main__':
    for i,(k,s) in enumerate(units(open(sys.argv[1]).read())): print(f'{i+1}. [{k}] {s}')
