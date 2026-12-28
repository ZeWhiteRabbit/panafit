"""Black-box tests of the PanaFit server over HTTP."""
import box
import datetime as dt,http.client,json,os,re,sys,time,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
seen=[]
class C(BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def do_POST(s):
        b=json.loads(s.rfile.read(int(s.headers['Content-Length'])));seen.append(b);say=reply(b)
        if b.get('stream'):
            s.send_response(200);s.send_header('Content-Type','text/event-stream');s.end_headers();ev=lambda t,**k:(s.wfile.write(f"event: {t}\ndata: {json.dumps(dict(type=t,**k))}\n\n".encode()),s.wfile.flush())
            ev('message_start',message={'usage':{'input_tokens':1000}});ev('ping')
            for w in re.findall(r'\S+\s*',say):ev('content_block_delta',index=0,delta={'type':'text_delta','text':w});time.sleep(slow[0])
            if slow[1]:return ev('error',error={'type':'overloaded_error'}) if slow[1]=='error' else None
            ev('message_delta',delta={'stop_reason':'end_turn'},usage={'output_tokens':200});return ev('message_stop')
        o=json.dumps({"stop_reason":"end_turn","content":[{"type":"text","text":say}]}).encode();s.send_response(200);s.send_header('Content-Length',str(len(o)));s.end_headers();s.wfile.write(o)
slow=[0,''];reply=lambda b:'Easy walk today.'
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',9911),C).serve_forever,daemon=True).start()
B=box.Box(8795,ANTHROPIC_API_KEY='test-key',CLAUDE_BASE='http://127.0.0.1:9911',AI_PER_PERSON_PER_DAY='4',MAX_PEOPLE='5');sql=B.sql;one=lambda q,*a:(sql(q,*a) or [None])[0];files=lambda *who:[p for p in who if B.sql("select count(*) from sqlite_master where name='day'",who=p)[0][0] and B.sql('select count(*) from day',who=p)[0][0]]
n=[0]
class U:
    def __init__(s,ip=None):s.c='';n[0]+=1;s.ip=ip or f'10.0.0.{n[0]}'
    def __call__(s,path,body=None,**k):
        """The owner's calls moved to /api/admin, which asks for the password first."""
        if path=='/api/owner':path='/api/admin'
        elif path in('/api/invite','/api/uninvite'):path,body='/api/admin',{**body,'do':'code' if path=='/api/invite' else 'code_on','value':False}
        elif path=='/api/resetcode':
            r=s('/api/admin')
            if r[0]!=200:return s('/api/admin',{'do':'resetcode','id':'x'})
            r=s('/api/admin',{'do':'resetcode','id':next((m['id'] for m in r[1]['members'] if m['email']==body.get('email')),'x')});return r[0],{**r[1],'code':r[1].get('reset')}
        r=s.go(path,body,**k)
        if r[0]==423 and s.go('/api/admin/open',{'password':PW})[0]==200:r=s.go(path,body,**k)
        return r
    def go(s,path,body=None,origin='http://localhost:8795',ct='application/json',raw=False,**h):
        k=http.client.HTTPConnection('localhost',8795,timeout=20);H={'X-Test-IP':s.ip,**({'Cookie':s.c} if s.c else {}),**h}
        if body is None:k.request('GET',path,headers=H)
        else:
            if origin:H['Origin']=origin
            H['Content-Type']=ct;k.request('POST',path,json.dumps(body),H)
        r=k.getresponse();t=r.read();sc=r.getheader('Set-Cookie');s.sc=sc;s.h=r
        if sc:s.c=sc.split(';')[0]
        return r.status,(t if raw else json.loads(t))
PW='seven green boats'
def first():return box.CODE
def J(e,inv,**k):return {'email':e,'invite':inv,'password':PW,'policy':True,'remember':True,**k}
def ask(who,body):
    """Asks the coach. While the last answer is still being written, the app says so (429), and the test waits like a person would."""
    for _ in range(100):
        r=who('/api/coach',body)
        if r[0]!=429:return r
        time.sleep(.1)
    raise SystemExit('the coach never finished')
def answer(who,j):
    for _ in range(100):
        r=who('/api/job/'+j)
        if r[1].get('done') or r[0]!=200:return r
        time.sleep(.1)
    raise SystemExit('the answer never came')
ok=[0,0]
def T(name,cond,info=''):
    ok[not cond]+=1
    if not cond:print('FAIL',name,info)
def new(uses=1,label=''):return alex('/api/invite',{'uses':uses,'label':label})[1]['codes'][0]['code']
def signup(email,name,user,inv=''):
    u=U();r=u('/api/auth/join',J(email,inv));assert r[0]==200,r
    r=u('/api/profile',{'name':name,'day':'5','month':'6','year':'1988','username':user});assert r[0]==200,r
    u('/api/consent',{'health':True,'ai':True});u('/api/onboard',{'step':'goal','goal':'fit','sports':['Walk','Swim'],'days':3,'limit':45,'around':'secret-'+user});u('/api/onboard',{'step':'plan'});u('/api/onboard',{'step':'done'});return u
try:
    # the owner's first account needs the code from the server log
    x=U();T('owner email alone is refused',x('/api/auth/check',{'email':'alex@example.com','invite':''})[0]==400 and x('/api/auth/join',J('alex@example.com','AAAA-BBBB'))[0]==400)
    T('owner code not for others',x('/api/auth/join',J('evil@example.com',first()))[0]==400);alex=signup('alex@example.com','Alex','alex',first());T('owner view',alex('/api/owner')[0]==200 and alex('/api/owner')[1]['codes']==[])
    c1=new(1,'Dana');T('code shape',re.fullmatch(r'[A-Z2-9]{4}-[A-Z2-9]{4}',c1),c1);y=U()
    T('owner address with a normal code',y('/api/auth/check',{'email':'alex@example.com','invite':c1})[0]==400)
    T('wrong code',y('/api/auth/check',{'email':'dana@example.com','invite':'AAAA-BBBB'})[0]==400);T('bad email',y('/api/auth/check',{'email':'dana@','invite':c1})[0]==400);T('check ok',y('/api/auth/check',{'email':'dana@example.com','invite':c1})==(200,{'ok':True}))
    T('policy needed',y('/api/auth/join',J('dana@example.com',c1,policy=False))[0]==400 and y('/api/auth/join',J('dana@example.com',c1,policy='yes'))[0]==400)
    for w in ('short','aaaaaaaaaaaa','password123','dana@example.com',None,12345678901,'x'*201):T('weak password '+str(w)[:12],y('/api/auth/join',J('dana@example.com',c1,password=w))[0]==400)
    dana=signup('Dana@Example.com ','Dana','dana',c1.lower().replace('-',' '));T('code stays on',alex('/api/owner')[1]['codes'][0]['on'] is True and alex('/api/owner')[1]['codes'][0]['used']==1);T('works for the next person',U()('/api/auth/check',J('x1@example.com',c1))[0]==200)
    p=one("select policy,policy_at,invite,password from person where username='dana'");T('policy stored',p[0]=='2026-12-28.1' and abs(p[1]-time.time())<20 and p[2]==c1,p);T('password scrambled',PW not in p[3] and p[3].startswith('3$') and len(p[3])==99 and p[3]!=one("select password from person where username='alex'")[0])
    T('tokens are hashed',not any(dana.c.split('=')[1] in str(r) for r in sql('select * from session')))
    # one code for several people at the same moment
    c2=new(1);res=[];th=[threading.Thread(target=lambda e:res.append(U()('/api/auth/join',J(e,c2))[0]),args=(f'r{i}@example.com',)) for i in (1,2,3)];[h.start() for h in th];[h.join() for h in th];T('a code for many',res==[200]*3,res)
    for m in alex('/api/owner')[1]['members']:
        if m['email'] in('r1@example.com','r2@example.com'):alex('/api/admin',{'do':'delete','id':m['id'],'confirm':m['email']})
    c3=new(5);T('same email twice',U()('/api/auth/join',J('dana@example.com',c3))[0]==400);alex('/api/uninvite',{'code':c3});T('closed code',U()('/api/auth/join',J('tom@example.com',c3))[0]==400);c4=new(5)
    z=U('8.8.8.8');T('guessing codes is limited',[z('/api/auth/check',{'email':f'g{i}@example.com','invite':'AAAA-AAA'+str(i%9)})[0] for i in range(33)][-1]==429)
    # logging in
    L=U();T('login',L('/api/auth/login',{'email':' DANA@example.com','password':PW,'remember':False})[0]==200 and 'Max-Age' not in L.sc and 'HttpOnly' in L.sc and 'SameSite=Lax' in L.sc,L.sc);T('logged in',L('/api/data')[0]==200)
    a1=U()('/api/auth/login',{'email':'dana@example.com','password':'wrong wrong wrong'});a2=U()('/api/auth/login',{'email':'nobody@example.com','password':'wrong wrong wrong'});T('same answer for unknown',a1==a2 and a1[0]==400,(a1,a2))
    def took(e):s=time.time();U()('/api/auth/login',{'email':e,'password':'wrong wrong wrong'});return time.time()-s
    q=[(took('dana@example.com'),took('nobody@example.com')) for _ in range(7)];q1,q2=min(x[0] for x in q),min(x[1] for x in q);T('same time for unknown',q1>.03 and .8<q1/q2<1.25,q)      # in turns, and the quickest of each: a busy computer only ever makes it slower
    for w in (None,'',['x'],{'a':1},5):T('odd password',U()('/api/auth/login',{'email':'dana@example.com','password':w})[0]==400)
    b=U();T('password guessing stops',[b('/api/auth/login',{'email':'alex@example.com','password':f'guess number {i}'})[0] for i in range(9)][-1]==429)
    # change and reset
    T('change needs the old one',dana('/api/password',{'old':'nope','new':'eight blue trains'})[0]==400);T('change',dana('/api/password',{'old':PW,'new':'eight blue trains'})[0]==200);T('other devices out',L('/api/data')[0]==401 and dana('/api/data')[0]==200)
    T('old password dead',U()('/api/auth/login',{'email':'dana@example.com','password':PW})[0]==400);T('members cannot make reset codes',dana('/api/resetcode',{'email':'alex@example.com'})[0]==404)
    rc=alex('/api/resetcode',{'email':'dana@example.com'})[1]['code'];T('reset for unknown',alex('/api/resetcode',{'email':'no@example.com'})[0]==400);F=U();T('wrong reset code',F('/api/auth/reset',{'email':'dana@example.com','code':'AAAA-AAAA','password':PW})[0]==400);T('reset code is personal',F('/api/auth/reset',{'email':'alex@example.com','code':rc,'password':PW})[0]==400)
    T('reset',F('/api/auth/reset',{'email':'dana@example.com','code':rc,'password':PW})[0]==200 and dana('/api/data')[0]==401 and F('/api/data')[0]==200);T('reset once',U()('/api/auth/reset',{'email':'dana@example.com','code':rc,'password':'nine red kites'})[0]==400);dana=F
    rc=alex('/api/resetcode',{'email':'dana@example.com'})[1]['code'];[U()('/api/auth/reset',{'email':'dana@example.com','code':'AAAA-AAAA','password':PW}) for _ in range(5)];T('5 wrong tries kill it',U()('/api/auth/reset',{'email':'dana@example.com','code':rc,'password':PW})[0]==400)
    O_=U();T('used owner code opens nothing',O_('/api/auth/reset',{'email':'alex@example.com','code':box.CODE,'password':'nine lost owls'})[0]==400);B.restart(OWNER_CODE='NEWC-2345');T('a new owner code in Cloudflare resets the owner',O_('/api/auth/reset',{'email':'alex@example.com','code':'newc2345','password':PW})[0]==200 and U()('/api/auth/reset',{'email':'alex@example.com','code':'newc2345','password':PW})[0]==400);alex=O_
    # profile rules, on a fresh person
    k=U();r=k('/api/auth/join',J('kid@example.com',c4,remember=False));T('session cookie without keep','Max-Age' not in k.sc,k.sc);T('step about',r[1]['me']['step']=='about')
    y=dt.date.today();T('under 18',k('/api/profile',{'name':'K','day':str(y.day),'month':str(y.month),'year':str(y.year-17),'username':'kiddo'})[0]==403);T('nothing stored',one("select dob,name from person where email='kid@example.com'")==(None,None))
    P1={'name':'K','day':'1','month':'2','year':'1990'};T('bad date',k('/api/profile',{**P1,'day':'31','username':'kk1'})[0]==400)
    for u in('ab','a b c','DANA','admin','x'*21,'é_test'):T('username '+u,k('/api/profile',{**P1,'username':u})[0]==400)
    T('data blocked before consent',k('/api/data')[0]==403 and k('/api/state',{'days':5})[0]==403 and k('/api/import',{'days':[]})[0]==403 and k('/api/onboard',{'step':'goal','goal':'fit'})[0]==403 and k('/api/coach',{'prompt':'x'})[0]==403)
    T('no health data before consent',files(one("select id from person where email='kid@example.com'")[0])==[])
    k('/api/profile',{**P1,'username':'kk1'});T('ai alone is not enough',k('/api/consent',{'ai':True})[0]==400);k('/api/consent',{'health':True,'ai':False});T('ai off refused',k('/api/coach',{'prompt':'hi'})[0]==403)
    # not signed in
    for p in('/api/data','/api/export','/api/owner','/api/username?u=abc'):T('401 '+p,U()(p)[0]==401)
    for p in('/api/password','/api/resetcode','/api/state','/api/import','/api/coach','/api/delete','/api/profile','/api/consent','/api/invite','/api/insight'):T('401 '+p,U()(p,{})[0]==401)
    T('fake cookie',U()('/api/data',Cookie='pf='+'a'*43)[0]==401)
    # cross-site and odd requests
    T('no origin',dana('/api/state',{'days':5},origin=None)[0]==400);T('other origin',dana('/api/state',{'days':5},origin='https://evil.example')[0]==400);T('form type',dana('/api/state',{'days':5},ct='text/plain')[0]==400)
    for p in('/../hub.ts','/_headers','/api/../accounts.db','/.dev.vars'):T('path '+p,dana(p,raw=True)[0]==404)
    # owner only
    for p,bd in(('/api/owner',None),('/api/invite',{'uses':5}),('/api/uninvite',{'code':c4})):T('members cannot '+p,dana(p,bd)[0]==404)
    # isolation
    today=dt.date.today();D=lambda k:[{'date':(today-dt.timedelta(i)).isoformat(),'steps':k+i%9,'hrv':50+i%7,'sleep':7,'rhr':50,'act':300,'rest':1700} for i in range(90)]
    r=dana('/api/import',{'days':D(11000),'acts':[{'id':77,'date':today.isoformat()+'T07:00:00','type':'walking','title':'Dana walk','min':40,'km':3,'cal':200,'hr':100,'max':120}],'last':True});T('import',r[0]==200 and r[1]['saved']==91,r)
    r=alex('/api/import',{'days':D(5000),'acts':[{'id':77,'date':today.isoformat()+'T08:00:00','type':'running','title':'Alex run','min':30,'km':5,'cal':300,'hr':150,'max':170}],'last':True})
    A,Dd=alex('/api/data')[1],dana('/api/data')[1];T('own workouts only',[a['title'] for a in A['acts']]==['Alex run'] and [a['title'] for a in Dd['acts']]==['Dana walk']);T('own days only',A['days'][-1]['steps']==5000 and Dd['days'][-1]['steps']==11000)
    T('own notes only','secret-dana' not in json.dumps(A) and 'secret-alex' not in json.dumps(Dd));T('own export only','Dana' not in json.dumps(alex('/api/export')[1]) and 'dana@' in json.dumps(dana('/api/export')[1]))
    j=dana('/api/coach',{'prompt':'secret question'});T('job',j[0]==202,j);T('other cannot read job',alex('/api/job/'+j[1]['job'])[0]==404);T('own job',answer(dana,j[1]['job'])[1].get('text')=='Easy walk today.')
    T('system prompt',all('Help only with' in q['system'] for q in seen))
    for i in range(6):r=ask(dana,{'prompt':'q'})
    r=answer(dana,r[1]['job']);T('daily AI limit','limit' in r[1].get('error',''),r)
    T('other person not limited',alex('/api/coach',{'prompt':'q'})[0]==202)
    f0=dana('/api/fresh')[1];T('fresh',f0['synced'] and abs(f0['synced']-time.time())<60,f0);T('data has time of update',dana('/api/data')[1]['synced']==f0['synced']);T('fresh needs sign-in',U()('/api/fresh')[0]==401)
    T('profile settings kept',dana('/api/state',{'theme':'dark','maxhr':181,'ready':{'d':'x'}})[0]==200 and dana('/api/data')[1]['state']['maxhr']==181 and 'maxhr' not in alex('/api/data')[1]['state'])
    # sleep typed by hand
    ds=today.isoformat();night=lambda who:next(x for x in who('/api/data')[1]['days'] if x['date']==ds);was=night(dana);had=night(alex)
    for h_ in (0.2,21,'7',True,float('1e9')):T('bad sleep '+str(h_),dana('/api/sleep',{'date':ds,'hours':h_})[0]==400)
    T('bad sleep date',dana('/api/sleep',{'date':'2099-01-01','hours':7})[0]==400 and U()('/api/sleep',{'date':ds,'hours':7})[0]==401)
    T('sleep saved',dana('/api/sleep',{'date':ds,'hours':7.5})[0]==200 and night(dana)['sleep']==7.5 and night(dana)['own']==1 and 'deep' not in night(dana) and night(dana).get('steps')==was.get('steps') and night(alex)==had,night(dana))
    dana('/api/import',{'days':[{'date':ds,'sleep':5,'deep':.2,'own':1}]});T('typed night wins over the file',night(dana)['sleep']==7.5 and 'deep' not in night(dana))
    dana('/api/sleep',{'date':ds,'hours':None});T('night removed','sleep' not in night(dana) and 'own' not in night(dana));dana('/api/import',{'days':[{'date':ds,'sleep':5,'deep':.2,'own':1}]});T('file fills it again',night(dana)['sleep']==5 and 'own' not in night(dana));dana('/api/sleep',{'date':ds,'hours':None});T('watch night cannot be removed',night(dana)['sleep']==5)
    # drinks
    now=ds+'T00:00';T('drink saved',dana('/api/drink',{'at':now,'kind':'water','n':250})[0]==200);x=dana('/api/drink',{'at':now,'kind':'alcohol','n':14.2})[1]['id'];dk=dana('/api/data')[1]['intake'];T('drinks listed',[r[1:] for r in dk]==[[now,'water',250],[now,'alcohol',14.2]],dk);T('own drinks only',alex('/api/data')[1]['intake']==[] and 'alcohol' not in json.dumps(alex('/api/export')[1]) and 'g pure alcohol' in json.dumps(dana('/api/export')[1]))
    for b_ in ({'at':now,'kind':'beer','n':5},{'at':now,'kind':'water','n':9e9},{'at':now,'kind':'water','n':True},{'at':'2099-01-01T10:00','kind':'water','n':250},{'at':ds,'kind':'water','n':250},{'at':ds+'T25:00','kind':'water','n':250},{'at':now,'kind':'nicotine','n':1},{'at':now,'kind':'nicotine','n':1,'what':'cigar'},{'at':now,'kind':'nicotine','n':1.5,'what':'vape'},{'at':now,'kind':'nicotine','n':61,'what':'vape'},{'at':now,'kind':'water','n':250,'what':'vape'},{}):T('bad drink '+str(b_),dana('/api/drink',b_)[0]==400)
    alex('/api/drink',{'remove':x});T('cannot remove for others',len(dana('/api/data')[1]['intake'])==2);dana('/api/drink',{'remove':x});T('drink removed',len(dana('/api/data')[1]['intake'])==1);T('drinks need sign-in',U()('/api/drink',{'at':now,'kind':'water','n':250})[0]==401)
    y=dana('/api/drink',{'at':now,'kind':'nicotine','n':2,'what':'pouch'});T('nicotine saved',y[0]==200 and dana('/api/data')[1]['intake'][-1][1:]==[now,'nicotine',2,'pouch'] and any(q.get('product')=='pouch' and q['unit']=='times' for q in dana('/api/export')[1]['drinks']),dana('/api/data')[1]['intake']);dana('/api/drink',{'remove':y[1]['id']})
    # a setting that makes no sense is refused, and leaves the others alone
    was=dana('/api/data')[1]['state'];odd=[{'days':'four'},{'days':0},{'days':99},{'limit':-5},{'theme':'pink'},{'theme':['dark']},{'maxhr':9999},{'height':'<b>'},{'sports':'Run'},{'sports':[1,2]},{'todayOrder':{'a':1}},{'done':{'x':1}},{'done':{'2026-12-01':'yes'}},{'goals':{'steps':'many'}},{'goals':[1]},{'weightGoal':{'kg':5,'from':80,'d':'2026-12-01'}},{'weightGoal':'75'},{'plan':'x'},{'plan':[1]},{'plan':{'a':'x'*130000}},{'goal':'x'*500},{'seen':None},{'quiet':{'k':1}}]
    T('odd settings are refused',[o for o in odd if dana('/api/state',o)[0]!=400]==[],[list(o) for o in odd if dana('/api/state',o)[0]!=400]);T('also together with a good one',dana('/api/state',{'theme':'dark','days':'x'})[0]==400 and dana('/api/data')[1]['state']==was)
    T('good ones are kept',dana('/api/state',{'maxhr':0,'height':0,'weightGoal':None,'plan':None,'quiet':{'k':'a','d':'2026-12-01'},'done':{'2026-12-01':1,'2026-12-02':0},'goals':{'steps':9000,'kmRun':12.5}})[0]==200);T('and an odd first goal',alex('/api/onboard',{'step':'goal','goal':'fit','days':'x'})[0]==400)
    # many saves at once: none may be lost
    import concurrent.futures as F
    names=('todayOrder','todayHide','goalOrder','theme','maxhr','height','limit','days');val=lambda n,i:[n,str(i)] if 'Order' in n or 'Hide' in n else ('dark','light')[i%2] if n=='theme' else i+{'days':1,'limit':30}.get(n,150)
    for i in range(6):
        with F.ThreadPoolExecutor(8) as ex:list(ex.map(lambda n:dana('/api/state',{n:val(n,i)}),names))
        s_=dana('/api/data')[1]['state'];bad=[n for n in names if s_[n]!=val(n,i)];T('parallel saves '+str(i),not bad,bad)
    dana('/api/state',{'todayOrder':[],'todayHide':[],'goalOrder':[],'theme':'','maxhr':181,'height':0,'limit':45,'days':3})
    # weight
    dstr=today.isoformat();old=(today-dt.timedelta(9)).isoformat();T('weight saved',dana('/api/weight',{'date':dstr,'kg':71.26})[0]==200 and dana('/api/data')[1]['weights']==[{'date':dstr,'kg':71.3}],dana('/api/data')[1]['weights']);T('weight private',alex('/api/data')[1]['weights']==[] and '71.3' not in json.dumps(alex('/api/export')[1]));T('weight in export',dana('/api/export')[1]['weights']==[{'date':dstr,'kg':71.3}])
    for b_ in ({'date':dstr,'kg':5},{'date':dstr,'kg':'70'},{'date':dstr,'kg':True},{'date':'2099-01-01','kg':70},{'date':None,'kg':70},{'date':dstr,'kg':1e9}):T('bad weight '+str(b_),dana('/api/weight',b_)[0]==400)
    dana('/api/import',{'weights':[{'date':dstr,'kg':99},{'date':old,'kg':72.04},{'date':old,'kg':-1},{'date':'x','kg':70},7]});T('typed weight wins over the file',dana('/api/data')[1]['weights']==[{'date':old,'kg':72.0},{'date':dstr,'kg':71.3}]);T('weight removed',dana('/api/weight',{'date':old,'kg':None})[0]==200 and len(dana('/api/data')[1]['weights'])==1);T('weight needs sign-in',U()('/api/weight',{'date':dstr,'kg':70})[0]==401)
    dana('/api/state',{'height':170,'weightGoal':{'kg':68,'from':71.3,'d':dstr}});T('never sent to AI by the server',not any('71.3' in json.dumps(q) for q in seen))
    # what reaches the AI does not say who it is
    def sent(who,q):
        k=len(seen);r=ask(who,{'prompt':q})
        for _ in range(60):
            if len(seen)>k:return json.dumps(seen[-1],ensure_ascii=False)
            time.sleep(.05)
        return str(r)
    k9=signup('jose.garcia@example.com','José Garcia-May','josé9'[:0]+'jgm_9',new(1))
    s_=sent(k9,'DATA: '+json.dumps({'day':'Monday','plan':'José plan','note':'I am José Garcia-May, @jgm_9'})+' QUESTION: write to jose.garcia@example.com or +357 99 123 456, see https://fb.com/jgm. GARCIA runs in May, 10 000 steps, 2026-12-25, 0.0021')
    T('name, mail, phone, link removed',not any(x in s_.lower() for x in ('garcia','josé','jos\\u00e9','jgm','example.com','99 123','fb.com')),s_)
    T('data survives',all(x in s_ for x in ('10 000 steps','2026-12-25','0.0021','in May','Monday','QUESTION')),s_)
    T('no id or address goes along',set(seen[-1])=={'model','max_tokens','system','messages','stream'},seen[-1].keys())
    T('weight needs its own yes',k9('/api/coach',{'prompt':'{"bodyWeight":{"nowKg":70}}'})[0]==403 and k9('/api/me')[1]['me']['aiWeight'] is False)
    T('weight allowed',k9('/api/consent',{'aiWeight':True})[1]['me']['aiWeight'] is True and '"nowKg' in sent(k9,'{"bodyWeight":{"nowKg":70}}').replace('\\',''))
    # answers while they are written, and a chat that is remembered
    def job(who,q,**k):
        r=ask(who,{'prompt':'DATA: {} QUESTION: '+q,**k});parts=[]
        for _ in range(200):
            x=who('/api/job/'+r[1]['job'])[1]
            if x['done']:return parts,x
            x.get('text') and parts.append(x['text']);time.sleep(.03)
    slow[0]=.12;pt,x=job(k9,'one',question='How am I?');slow[0]=0;T('answer grows',pt and pt[0]!=x['text'] and x['text'].startswith(pt[0]) and x['text']=='Easy walk today.',(pt,x))
    c=k9('/api/data')[1]['chat'];T('chat kept',[(q['q'],q['a'],q['id']) for q in c]==[('How am I?','Easy walk today.',x['chat'])],c);T('chat in export',k9('/api/export')[1]['coachChat'][0]['question']=='How am I?')
    for how in('error','cut'):
        slow[1]=how;_,x=job(k9,'two '+how,question='broken');T('broken answer '+how,'error' in x and not x.get('text') and len(k9('/api/data')[1]['chat'])==1,x)
        slow[1]=''
    sql('DELETE FROM ai')
    T('plan drafts are no chat',job(k9,'plan')[1].get('chat') is None and len(k9('/api/data')[1]['chat'])==1);T('chat cleared',k9('/api/chat',{'clear':True})[0]==200 and k9('/api/data')[1]['chat']==[])
    T('pattern search has its own yes',k9('/api/me')[1]['me']['aiPatterns'] is False and k9('/api/consent',{'aiPatterns':True})[1]['me']['aiPatterns'] is True)
    T('AI off takes it back',k9('/api/consent',{'ai':False})[1]['me']['aiPatterns'] is False and k9('/api/me')[1]['me']['aiWeight'] is False and k9('/api/consent',{'aiWeight':True})[1]['me']['aiWeight'] is False and k9('/api/consent',{'ai':True})[1]['me']['aiWeight'] is False);T('test person gone',k9('/api/delete',{'confirm':'jgm_9'})[0]==200)
    # nasty input
    r=dana('/api/import',{'days':[{'date':'2026-13-01','steps':5},{'date':today.isoformat(),'steps':True,'hrv':-4,'evil':'<script>'},{'date':'2099-01-01','steps':3},5,None],'acts':[{'id':'x'},{'id':-1,'date':today.isoformat(),'min':5},{'id':5,'date':today.isoformat()+'T01:00:00','min':1e9}]});T('bad import ignored',r==(200,{'ok':True,'saved':0}),r)
    T('huge list refused',dana('/api/import',{'days':[{}]*2001})[0]==400);T('unknown state keys dropped',dana('/api/state',{'owner':True,'days':5})[0]==200 and 'owner' not in dana('/api/data')[1]['state'])
    T('onboard bad step',dana('/api/onboard',{'step':'health_at=1'})[0]==400)
    # headers
    U0=U();U0('/',raw=True);T('headers',U0.h.getheader('X-Frame-Options')=='DENY' and "frame-ancestors 'none'" in U0.h.getheader('Content-Security-Policy'));s,t=U0('/privacy',raw=True);T('privacy',s==200 and b'Alexander Panasenko' in t and b'garmin.com/en-US/privacy' in t)
    # sign out everywhere
    d2=U();time.sleep(31-0) if False else None
    # withdraw consent
    pid=one("select id from person where username='dana'")[0];T('dana has data',files(pid)==[pid]);r=dana('/api/consent',{'health':False});T('withdraw removes the data',files(pid)==[] and r[1]['me']['step']=='consent',r);T('blocked after withdraw',dana('/api/data')[0]==403)
    # places are limited
    cx=new(5);T('fifth person',U()('/api/auth/join',J('p5@example.com',cx))[0]==200);r=U()('/api/auth/join',J('p6@example.com',cx));T('sixth person refused',r[0]==400 and 'full' in r[1]['error'],r);T('places shown',alex('/api/owner')[1]['places']==[5,5]);T('code not used up by the refused one',alex('/api/owner')[1]['codes'][0]['used']==1)
    # a new policy version asks everybody again
    sql("update person set policy='old' where username='alex'");T('policy asked again',alex('/api/me')[1]['me']['step']=='policy' and alex('/api/policy',{})[0]!=200 and alex('/api/policy',{'confirm':True})[1]['me']['step']=='ready')
    # delete
    T('delete needs name',alex('/api/delete',{'confirm':'nope'})[0]==400);T('delete',dana('/api/delete',{'confirm':'@Dana'})[0]==200);dana.c='pf=x'
    T('account rows gone',not one("select 1 from person where username='dana'") and not one("select 1 from session where person=?",pid))
    a0=alex.c;alex('/api/auth/out',{'all':True});T('sign out everywhere',U()('/api/data',Cookie=a0)[0]==401)
    T('server alive',B.p.poll() is None)
finally:
    B.stop()
print('passed',ok[0],'failed',ok[1])
