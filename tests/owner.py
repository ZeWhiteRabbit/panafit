"""What the owner can do since 0.13: the AI key and models, invite codes, password resets, onboarding numbers."""
import box
import datetime as dt,io,json,re,threading,time,zipfile
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
GOOD='sk-ant-api03-'+'A1b2'*10;BAD='sk-ant-api03-'+'Zz99'*10;seen=[];down=[0]
class C(BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def out(s,code,o):b=json.dumps(o).encode();s.send_response(code);s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
    def ok(s):
        if down[0]:s.out(down[0],{});return False
        if s.headers['x-api-key']!=GOOD:s.out(401,{'error':{'type':'authentication_error'}});return False
        return True
    def do_GET(s):
        if s.ok():M=lambda i,n,d,**k:{'type':'model','id':i,'display_name':n,'created_at':d,**k};s.out(200,{'data':[M('claude-opus-5-6','Claude Opus 5.6','2026-10-01'),M('claude-nova-9','Claude Nova 9','2026-12-20'),M('claude-sonnet-5-6','Claude Sonnet 5.6','2026-09-01'),M('claude-sonnet-6','Claude Sonnet 6','2026-12-24'),M('claude-haiku-5-5','Claude Haiku 5.5','2026-08-01',lifecycle='active'),M('claude-haiku-4-5-20251001','Claude Haiku 4.5','2025-10-01',lifecycle='deprecated')]})
    def do_POST(s):
        b=json.loads(s.rfile.read(int(s.headers['Content-Length'])));seen.append(b)
        if not s.ok():return
        if b['model']=='claude-opus-5-6':return s.out(404,{})
        if not b.get('stream'):return s.out(200,{'stop_reason':'end_turn','content':[{'type':'text','text':'OK'}],'usage':{'input_tokens':5,'output_tokens':3}})
        s.send_response(200);s.send_header('Content-Type','text/event-stream');s.end_headers()
        for t,k in(('message_start',{'message':{'usage':{'input_tokens':1000}}}),('content_block_delta',{'delta':{'type':'thinking_delta','thinking':'hm'}}),('content_block_delta',{'delta':{'type':'text_delta','text':'Rest.'}}),('message_delta',{'delta':{'stop_reason':'end_turn'},'usage':{'output_tokens':1000}})):s.wfile.write(f"data: {json.dumps({'type':t,**k})}\n\n".encode())
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',9914),C).serve_forever,daemon=True).start()
B=box.Box(8788,CLAUDE_BASE='http://127.0.0.1:9914');sql=B.sql;PW='seven green boats';ok=[0,0]
def T(n,x,i=''):
    ok[not x]+=1
    if not x:print('FAIL',n,str(i)[:500])
def req(path,body=None,ck='',raw=False,ip='1.1.1.1'):
    H={'X-Test-IP':ip,'Cookie':ck,**({} if body is None else {'Origin':B.url,'Content-Type':'application/json'})};c,t,r=B.http('GET' if body is None else 'POST',path,None if body is None else json.dumps(body),H);global cookie;cookie=(r.getheader('Set-Cookie') or '').split(';')[0]
    return r.status,(t if raw else json.loads(t))
def join(n,code,far=9):
    r=req('/api/auth/join',{'email':n+'@example.com','invite':code,'password':PW,'policy':True},ip=n);assert r[0]==200,r;ck=cookie
    for i,(p,x) in enumerate((('/api/profile',{'name':n.title(),'username':n+'_x','day':1,'month':2,'year':1985}),('/api/consent',{'health':True,'ai':True}),('/api/onboard',{'step':'goal'}),('/api/onboard',{'step':'plan'}),('/api/onboard',{'step':'done'}))):
        if i<far:assert req(p,x,ck)[0]==200
    return ck
do=lambda what,**k:req('/api/admin',{'do':what,**k},alex);view=lambda:req('/api/admin',ck=alex)[1];S=lambda d=30:req(f'/api/admin/stats?days={d}',ck=alex)[1]
def ask(ck,**k):
    r=req('/api/coach',{'prompt':'x','question':'q',**k},ck);assert r[0]==202,r
    for _ in range(80):
        x=req('/api/job/'+r[1]['job'],ck=ck)[1]
        if x['done']:return x
        time.sleep(.05)
try:
    alex=join('alex',box.CODE);req('/api/admin/open',{'password':PW},alex);v=view();T('25 places',v['places']==[1,25],v['places']);T('no key',v['ai']['key'] is False and v['ai']['from']=='' and v['ai']['last']=='');T('models need a key',req('/api/admin/models',ck=alex)[0]==400)
    # invite codes
    r=do('code',alias='Swim  club');c=r[1]['codes'][0];T('code with an alias',c['alias']=='Swim club' and c['on'] and c['used']==0,c);T('alias once',do('code',alias='swim CLUB')[0]==400);n=do('code')[1]['codes'][0];T('alias is optional',n['alias']=='')
    ck={x:join(x,c['code'],f) for x,f in(('dana',9),('tom',9),('maya',2),('leo',0),('nina',9),('omar',1),('p7',9))};T('no limit on a code',view()['codes'][1]['used']==7,view()['codes'])
    J=lambda e,x:req('/api/auth/check',{'email':e,'invite':x},ip=e);T('disabled',do('code_on',code=c['code'],value=False)[1]['codes'][1]['on'] is False and J('a@example.com',c['code'])[0]==400);T('enabled again',do('code_on',code=c['code'],value=True)[1]['codes'][1]['on'] and J('a@example.com',c['code'])[0]==200)
    J('a@example.com',c['code']);T('renamed',do('alias',code=c['code'],alias='Swimmers')[1]['codes'][1]['alias']=='Swimmers');T('same name for itself is fine',do('alias',code=c['code'],alias='swimmers')[0]==200);T('unknown code',do('alias',code='AAAA-AAAA',alias='x')[0]==400 and do('code_on',code='AAAA-AAAA',value=True)[0]==400);T('alias does not open the door',J('b@example.com','swimmers')[0]==400)
    m={x['username']:x for x in view()['members']};T('members show their code',m['dana_x']['alias']=='swimmers' and m['dana_x']['code']==c['code'] and m['alex_x']['code']=='',m['dana_x'])
    # key
    T('members never',all(req(*x,ck['dana'])[0]==404 for x in(('/api/admin/models',None),('/api/admin',{'do':'key','key':GOOD,'password':PW}))))
    T('needs the password',do('key',key=GOOD,password='x')[0]==400);T('wrong shape',all(do('key',key=k,password=PW)[0]==400 for k in('hello','sk-ant-','sk-ant-abc\r\nX: y'+'a'*30)));r=do('key',key=BAD,password=PW);T('refused by Anthropic',r[0]==400 and 'does not accept' in r[1]['error'] and sql("select v from secret where k='ai_key'")==[],r)
    down[0]=529;T('Anthropic down',do('key',key=GOOD,password=PW)[0]==400 and not view()['ai']['key']);down[0]=0;r=do('key',key=GOOD,password=PW);T('connected',r[0]==200 and r[1]['ai']['key'] and r[1]['ai']['from']=='page' and r[1]['ai']['last']==GOOD[-4:],r[1].get('ai',r));T('never shown whole',GOOD not in json.dumps(r[1]))
    T('members have the coach',req('/api/me',ck=ck['dana'])[1]['me']['aiReady'])
    # models
    M=req('/api/admin/models',ck=alex)[1]['models'];T('models, light to strong',[x['id'] for x in M]==['claude-haiku-5-5','claude-sonnet-6','claude-sonnet-5-6','claude-opus-5-6'],M);T('prices',M[0]['price']==[.1,.5] and M[1]['price'] is None)
    seen.clear();r=do('model',**{'for':'coach'},model='claude-haiku-5-5');T('tested before it is used',r[0]==200 and seen[0]['model']=='claude-haiku-5-5' and seen[0]['max_tokens']<=300 and r[1]['ai']['models']=={'coach':'claude-haiku-5-5','rest':'claude-sonnet-5-6'},r)
    r=do('model',**{'for':'rest'},model='claude-opus-5-6');T('a model that does not answer is refused',r[0]==400 and 'cannot use' in r[1]['error'] and view()['ai']['models']['rest']=='claude-sonnet-5-6',r);r=do('model',**{'for':'rest'},model='claude-sonnet-6');T('unknown price',r[0]==400 and 'price' in r[1]['error']);T('with a price',do('model',**{'for':'rest'},model='claude-sonnet-6',price=[3,15])[0]==200);T('odd names',all(do('model',**{'for':f},model=x)[0]==400 for f,x in(('coach','gpt'),('coach','claude-x\n'),('all','claude-haiku-5-5'))))
    seen.clear();a=ask(ck['dana']);b=ask(ck['tom'],question='');T('the right model answers',[x['model'] for x in seen]==['claude-haiku-5-5','claude-sonnet-6'] and a['text']=='Rest.',seen);s=S();K={x['k']:x for x in s['ai']['kinds']};T('cost by model',K['coach']['cost']==round((1000*.1+1000*.5)/1e6,4) and K['plan']['cost']==.018 and K['coach']['model']=='claude-haiku-5-5',K)
    # onboarding: dana tom nina p7 finished, maya stopped at the goal, omar at consent, leo at the start
    o=s['onboarding'];T('how far they came',[x['n'] for x in o['steps']]==[7,6,5,4,4,4] and [x['lost'] for x in o['steps']]==[0,1,1,1,0,0],o['steps']);T('by code',o['codes']==[{'t':'swimmers','n':7,'done':4,'active':7}],o['codes']);T('AI permission',o['ai']==[4,4]);T('codes typed',o['right']==1 and o['wrong']>=2,(o['right'],o['wrong']))
    now=int(time.time())
    for u,x in(('dana_x',(600,60,120,30,30)),('tom_x',(1200,60,60,90,30)),('nina_x',(300,60,60,60,30)),('p7_x',(86400*20,60,60,60,30))):
        t0=now-86400*21;t=[t0]
        for d in x:t.append(t[-1]+d)
        sql('update person set created=?,profile_at=?,health_at=?,goal_at=?,plan_at=?,done_at=? where username=?',*t,u)
    sql("update person set created=? where email='leo@example.com'",now-86400*8);o=S()['onboarding'];T('time in the middle',o['steps'][1]['time']==900 or o['steps'][1]['time']>0,o['steps']);print('times',[x['time'] for x in o['steps']],'all',o['time'])
    B.restart()
    import threading;l=[threading.Thread(target=lambda:B.door(tick=1)) for _ in range(3)];[x.start() for x in l];[x.join() for x in l];o=S()['onboarding'];T('an unfinished account is gone, but still counted',view()['places'][0]==7 and o['steps'][0]['n']==7 and o['steps'][1]['n']==6,(view()['places'],o['steps']));T('7 days',S(7)['onboarding']['steps'][0]['n']==2,S(7)['onboarding']['steps'])
    c_=req('/api/admin/stats.csv',ck=alex,raw=True)[1].decode();T('in the file','finished setup' in c_ and 'swimmers: joined' in c_ and 'dana' not in c_,c_)
    # forgotten password
    A=lambda e,ip='9.9.9.9':req('/api/auth/ask',{'email':e},ip=ip);T('same answer for everybody',A('dana@example.com')==A('nobody@example.com')==(200,{'mail':False}));m={x['username']:x for x in view()['members']};T('the owner sees it',m['dana_x']['asked'] and not m['tom_x']['asked']);r=do('resetcode',id=m['dana_x']['id']);T('reset made',r[0]==200 and r[1]['reset'] and not [x for x in r[1]['members'] if x['asked']])
    z=req('/api/auth/reset',{'email':'dana@example.com','code':r[1]['reset'],'password':'nine yellow kites','remember':True});T('new password works',z[0]==200 and req('/api/auth/login',{'email':'dana@example.com','password':'nine yellow kites'})[0]==200 and req('/api/auth/login',{'email':'dana@example.com','password':PW})[0]==400);T('works once',req('/api/auth/reset',{'email':'dana@example.com','code':r[1]['reset'],'password':'another long one'})[0]==400)
    A('tom@example.com');req('/api/auth/login',{'email':'tom@example.com','password':PW});T('remembered it: request gone',not [x for x in view()['members'] if x['asked']]);T('not endless',[A('x@example.com','7.7.7.7')[0] for _ in range(8)][-1]!=200)
    # the key stays out of everything that leaves the server
    z=zipfile.ZipFile(io.BytesIO(req('/api/admin/debug.zip',ck=alex,raw=True)[1]));T('the ZIP is sound',z.testzip() is None and 'about.json' in z.namelist() and json.loads(z.read('about.json'))['version']);every=b''.join(z.read(x) for x in z.namelist())+B.out().encode()+json.dumps(sql('select * from journal')+sql('select * from log')+sql('select * from setting')).encode();T('no names in the debug file',not [w for w in(b'dana',b'example.com',b'swimmers') if w in b''.join(z.read(x) for x in z.namelist())]);T('key nowhere else',GOOD.encode() not in every and GOOD[-6:].encode() not in every);T('not in the log of what was done',GOOD not in json.dumps(view()))
    B.restart(ANTHROPIC_API_KEY='from-cloudflare');T('typed key wins',view()['ai']['from']=='page');T('removed',do('key',key='',password=PW)[1]['ai']['from']=='secret');B.restart(ANTHROPIC_API_KEY=None);T('no coach without a key',not req('/api/me',ck=ck['tom'])[1]['me']['aiReady'])
    req('/api/delete',{'confirm':'tom_x'},ck['tom']);T('left on their own',S()['onboarding']['deleted']==1)
finally:
    B.stop();print('passed',ok[0],'failed',ok[1])
