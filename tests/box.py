"""Starts the real Worker in Cloudflare's own runtime on this computer, with the side door from worker/test/entry.ts."""
import atexit,urllib.parse as U,http.client,json,os,shutil,signal,subprocess,tempfile,time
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

def people(B,codes):
    """Members as the tests need them: they sign up, connect a tracker with a login, and wait for the data. codes: what the made-up login remembers."""
    class P:
        def __init__(s,mail,inv,user,ip):
            s.c='';s.ip=ip;s('/api/auth/join',dict(email=mail,invite=inv,password=PW,policy=True,remember=True));s('/api/profile',dict(name=user,username=user,day=1,month=2,year=1985));s('/api/consent',dict(health=True,ai=False));s('/api/onboard',dict(step='goal',weight=80,height=180));s('/api/onboard',dict(step='plan'));s('/api/onboard',dict(step='done'));s.id=B.sql('select id from person where email=?',mail)[0][0]
        def __call__(s,p,b=None):
            h={'X-Test-IP':s.ip,'Cookie':s.c}
            if b is not None:h.update({'Origin':B.url,'Content-Type':'application/json'})
            c,t,r=B.http('GET' if b is None else 'POST',p,None if b is None else json.dumps(b),h);k=r.getheader('Set-Cookie');s.c=k.split(';')[0] if k else s.c;s.to=r.getheader('Location');return c,json.loads(t) if t else {}
        def link(s):return s('/api/tracker')[1]['link']
        def until(s,f,sec=60):
            for _ in range(sec*4):
                l=s.link()
                if l and f(l):return l
                time.sleep(.25)
            return l
        def days(s):return {d['date']:d for d in s('/api/data')[1]['days']}
        def go(s,brand):r=s('/api/tracker',dict(service=brand));return dict(U.parse_qsl(U.urlsplit(r[1]['go']).query)) if 'go' in r[1] else r
        def yes(s,q,**x):c=f'4/made-{len(codes)}-{time.time()}';codes[c]=q;s('/api/tracker/back?'+U.urlencode({**dict(state=q['state'],code=c,scope='x'),**x}));return s.to
    return P
