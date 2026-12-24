import json,sys,time,urllib.request,concurrent.futures as cf
from prompt import SYSTEM
from split import units
def ask(sys_,user):
    b=json.dumps({"model":"haiku","temperature":0.2,"max_tokens":6000,"messages":[{"role":"system","content":sys_},{"role":"user","content":user}]}).encode()
    r=urllib.request.Request("http://127.0.0.1:"+__import__("os").environ.get("PP","8788")+"/chat/completions",b,{"Content-Type":"application/json","Authorization":"Bearer local"})
    t=time.time(); j=json.load(urllib.request.urlopen(r,timeout=300)); return j["choices"][0]["message"]["content"],j.get("usage"),time.time()-t
import os,subprocess
def low(sys_,user):
    t=time.time(); p=subprocess.run(["claude","-p","--model","haiku","--output-format","json","--tools","","--strict-mcp-config","--setting-sources","","--no-session-persistence","--disable-slash-commands","--effort","low","--system-prompt",sys_],input=user,capture_output=True,text=True,timeout=300)
    j=json.loads(p.stdout); u=j["usage"]; return j["result"],{"in":u["input_tokens"]+u.get("cache_read_input_tokens",0)+u.get("cache_creation_input_tokens",0),"out":u["output_tokens"]},time.time()-t
if os.environ.get("LOW"): ask=low
def one(a):
    name,k,tag=a; u=units(open(f'scripts/{name}.txt').read())
    user="\n".join(f'{i+1}. [{w}] {s}' for i,(w,s) in enumerate(u))+"\n\nWrite the record. JSON only."
    try:
        c,us,sec=ask(SYSTEM,user); i,j=c.find('{'),c.rfind('}'); 
        try: d=json.loads(c[i:j+1]); ok=True
        except Exception as e: d={'raw':c,'err':str(e)}; ok=False
        json.dump({'usage':us,'sec':sec,'rec':d},open(f'out/{tag}-{name}-{k}.json','w'),ensure_ascii=False); return name,k,ok,us,round(sec,1),len(c)
    except Exception as e: return name,k,False,str(e),0,0
if __name__=='__main__':
    tag=sys.argv[1]; n=int(sys.argv[2]); names=sys.argv[3:]
    with cf.ThreadPoolExecutor(5) as ex:
        for r in ex.map(one,[(x,k,tag) for x in names for k in range(n)]): print(*r,flush=True)
