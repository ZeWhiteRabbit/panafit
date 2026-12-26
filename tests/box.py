"""Starts the real Worker in Cloudflare's own runtime on this computer, with the side door from worker/test/entry.ts."""
import atexit,http.client,json,os,shutil,signal,subprocess,tempfile,time
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));PW='seven green boats';OWNER='alex@example.com';CODE='WXYZ-2345'
def below(pid):
    """Every process that this one started, and what those started."""
    out=subprocess.run(['ps','-eo','pid=,ppid='],capture_output=True,text=True).stdout;up={};[up.setdefault(int(b),[]).append(int(a)) for a,b in map(str.split,out.splitlines())];r=[];todo=[pid]
    while todo:n=up.get(todo.pop(),[]);r+=n;todo+=n
    return r
class Box:
    def __init__(s,port,told=True,**env):
        s.port,s.url=port,f'http://localhost:{port}';s.dir=tempfile.mkdtemp(prefix='panafit-');s.env={**dict(BASE_URL=s.url,OWNER_EMAIL=OWNER,OWNER_CODE=CODE,CLAUDE_BASE='http://127.0.0.1:1'),**env};s.p=None;atexit.register(s.stop);s.start()
        if told:s.sql("insert into setting(k,v) values('ai_told','1')")      # as if the owner had already told the commissioner about AI
    def start(s):
        s.log=open(s.dir+'/log','a');a=['node_modules/.bin/wrangler','dev','-c','test/wrangler.jsonc','--port',str(s.port),'--inspector-port','0','--persist-to',s.dir+'/state','--show-interactive-dev-session=false','--log-level','log']
        for k,v in s.env.items():
            if v is not None:a+=['--var',f'{k}:{v}']
        s.p=subprocess.Popen(a,cwd=ROOT+'/worker',stdout=s.log,stderr=subprocess.STDOUT,start_new_session=True,env={**os.environ,'WRANGLER_SEND_METRICS':'false','CI':'1'})
        for _ in range(300):
            time.sleep(.2)
            try:
                if s.http('GET','/health')[0]==200:return
            except (OSError,http.client.HTTPException):pass
        raise SystemExit('the Worker did not start: '+open(s.dir+'/log').read()[-2000:])
    def stop(s,keep=False):
        if s.p:
            kids=below(s.p.pid);os.killpg(s.p.pid,signal.SIGTERM)
            try:s.p.wait(10)
            except subprocess.TimeoutExpired:os.killpg(s.p.pid,signal.SIGKILL)
            for k in kids:
                try:os.kill(k,signal.SIGKILL)
                except ProcessLookupError:pass
        s.p=None
        if not keep:shutil.rmtree(s.dir,ignore_errors=True)
    def restart(s,**env):s.stop(True);s.env.update(env);s.start()
    def http(s,m,path,body=None,head={}):
        k=http.client.HTTPConnection('127.0.0.1',s.port,timeout=60);k.request(m,path,body,{'Host':f'localhost:{s.port}',**head});r=k.getresponse();t=r.read();return r.status,t,r
    def door(s,**j):
        c,t,_=s.http('POST','/__test',json.dumps(j),{'Content-Type':'application/json'});r=json.loads(t)
        if c!=200:raise RuntimeError(r)
        return r
    def sql(s,q,*a,who='hub'):return [tuple(r.values()) for r in s.door(who=who,sql=q,args=list(a))]
    def out(s):s.log.flush();return open(s.dir+'/log').read()
