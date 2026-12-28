"""Joining without a code: the places, the waiting list, and the emails that go out by themselves."""
import box
import json,re,time
B=box.Box(8829,MAX_PEOPLE='4');ok=[0,0];PW=box.PW;sql=B.sql
def T(name,cond,info=''):
    ok[not cond]+=1
    if not cond:print('FAIL',name,str(info)[:500])
class U:
    n=0
    def __init__(s):U.n+=1;s.ip=f'10.9.0.{U.n}';s.c=''
    def __call__(s,p,b=None):
        h={'X-Test-IP':s.ip,'Cookie':s.c}
        if b is not None:h.update({'Origin':B.url,'Content-Type':'application/json'})
        c,t,r=B.http('GET' if b is None else 'POST',p,None if b is None else json.dumps(b),h);k=r.getheader('Set-Cookie');s.c=k.split(';')[0] if k else s.c
        try:return c,json.loads(t)
        except ValueError:return c,t
mails=lambda:[open(f).read() for f in re.findall(r'(?:Text|text): (\S+\.txt)',B.out())]
subjects=lambda:re.findall(r'^\s*Subject: (.*)$',B.out(),re.M)
def after(n,k=1):
    end=time.time()+6
    while time.time()<end and len(mails())<n+k:time.sleep(.1)
    time.sleep(.4);return mails()[n:]
pin=lambda m:re.search(r'^(\d{6})$',m,re.M)[1]
mail=lambda who:who+'@example.com'
def join(who,**k):
    u=U();n=len(mails());r=u('/api/auth/check',dict(email=mail(who),**k))
    if r[0]!=200:return r
    p=pin(after(n)[0]);r=u('/api/auth/join',dict(email=mail(who),pin=p,password=PW,policy=True,remember=True,**k));return u if r[0]==200 else r
def setup(u,who):u('/api/profile',dict(name=who.title()+' Smith',username=who,day=1,month=2,year=1985));u('/api/consent',dict(health=True,ai=False));return [u('/api/onboard',dict(step=x)) for x in('goal','plan','done')][-1]
door=lambda:U()('/api/door')[1]
free=lambda:sql('delete from hit')
try:
    T('without emails a code is needed',door()=={'door':'code','list':False,'places':4} and U()('/api/auth/check',{'email':mail('dana')})[0]==400);T('and there is no list',U()('/api/auth/wait',{'email':mail('dana')})[0]==400)
    a=U();a('/api/auth/join',dict(email=box.OWNER,invite=box.CODE,password=PW,policy=True,remember=True));a('/api/admin/open',{'password':PW});do=lambda d,**k:a('/api/admin',{'do':d,**k})
    n=len(mails());r=do('system',id='welcome');T('a test before emails are on',r[0]==200 and r[1]['mailed']['sent']==1 and 'Welcome' not in door().values(),r);T('it arrived',len(after(n))==1)
    n=len(mails());r=do('system',id='all');every=after(n,13);T('all of them',r[1]['mailed']['sent']==len(every)==13,(r[1].get('mailed'),len(every)));T('no odd words',not [m for m in every if re.search(r'undefined|null|NaN|\$\{',m)]);T('unknown one',do('system',id='x')[0]==400)
    T('switch on',do('mail',value=True)[1]['door']=='open' and door()=={'door':'open','list':True,'places':4});after(n+13)
    # joining without a code
    n=len(mails());d=join('dana');T('no code needed',isinstance(d,U),d);T('no invites any more',d('/api/me')[1]['me']['invites'] is None);n=len(mails());r=setup(d,'dana');w=after(n);T('one welcome',r[0]==200 and len(w)==1 and w[0].startswith('Hi Dana,') and 'Your account is ready' in w[0] and 'approved PanaFit' in w[0],w)
    n=len(mails());d('/api/consent',{'health':False});setup(d,'dana');time.sleep(1);T('welcome only once',len(mails())==n)
    T('a wrong code does not matter',isinstance(join('tom',invite='ABCD-EFGH'),U))
    # nobody learns who has an account
    n=len(mails());x=U();y=U();r1=x('/api/auth/check',{'email':mail('dana')});k=after(n)[0];r2=y('/api/auth/check',{'email':mail('zoe')});T('the same answer',r1==r2==(200,{'pin':True}),(r1,r2));T('the mailbox learns it',k.count('there is one already')==1 and not re.search(r'^\d{6}$',k,re.M),k)
    r1=x('/api/auth/pin',{'email':mail('dana'),'pin':'000000'});r2=y('/api/auth/pin',{'email':mail('zoe'),'pin':'000000'});T('the same for a wrong code',r1==r2 and r1[0]==400,(r1,r2))
    # the last place, and full
    n=len(mails());z=U();z('/api/auth/check',{'email':mail('eva')});ep=pin(after(n)[0]);l=join('leo');T('the last place',isinstance(l,U) and door()['door']=='full',l);r=z('/api/auth/join',dict(email=mail('eva'),pin=ep,password=PW,policy=True));T('taken in between',r[0]==409 and 'waiting list' in r[1]['error'] and sql('select count(*) from person')==[(4,)],r)
    T('full',U()('/api/auth/check',{'email':mail('ben')})[0]==409)
    def wait(who):
        u=U();n=len(mails());r=u('/api/auth/wait',{'email':mail(who)});m=after(n);r=u('/api/auth/wait',{'email':mail(who),'pin':pin(m[0])});return r,after(n+1)
    r,m=wait('ben');T('on the list',r==(200,{'ok':True,'line':1}) and 'on the waiting list' in m[0],(r,m));off=re.search(r'#wait-off-([0-9a-f]{40})',m[0])[1];r,m=wait('ida');T('second',r[1].get('line')==2);offi=re.search(r'#wait-off-([0-9a-f]{40})',m[0])[1]
    n=len(mails());r1=U()('/api/auth/wait',{'email':mail('ben')});r2=U()('/api/auth/wait',{'email':mail('dana')});m=after(n,2);T('no hint on the list either',r1==r2==(200,{'pin':True}) and len(m)==2 and not re.search(r'^\d{6}$',''.join(m),re.M),m);T('wrong code',U()('/api/auth/wait',{'email':mail('kim'),'pin':'123456'})[0]==400 and sql('select count(*) from wait')==[(2,)])
    v=do('debug',value=False)[1];T('the owner sees it',[x['email'] for x in v['waiting']]==[mail('ben'),mail('ida')] and v['door']=='full',v['waiting'])
    # a place gets free
    n=len(mails());l('/api/delete',{'confirm':mail('leo')});m=after(n,2);T('goodbye, and an offer to the first',len(m)==2 and any('were deleted' in x for x in m) and sum('it is yours' in x for x in m)==1,m);p=re.search(r'#place-([0-9a-f]{40})',''.join(m))[1]
    T('it is kept',door()['door']=='full' and U()('/api/auth/check',{'email':mail('max')})[0]==409);T('not for others',U()('/api/auth/check',{'email':mail('max'),'place':p})[0]==409 and U()('/api/auth/check',{'email':mail('ida'),'place':p})[0]==409);T('not without the link',U()('/api/auth/check',{'email':mail('ben')})[0]==409)
    b=join('ben',place=p);T('the first joins',isinstance(b,U) and [x[0] for x in sql('select email from wait')]==[mail('ida')],b)
    # a place that nobody takes, and leaving the list
    r,m=wait('kim');n=len(mails());ids=lambda m:next(q['id'] for q in do('debug',value=False)[1]['members'] if q['email']==m);do('delete',id=ids(mail('ben')),confirm=mail('ben'));m=after(n,2);T('ida is next',sum('it is yours' in x for x in m)==1 and [bool(x[1]) for x in sql('select email,until from wait order by at')]==[True,False],m)
    n=len(mails());sql('update wait set until=? where until is not null',int(time.time())-5);B.door(tick=1);m=after(n);T('a week later it goes on',len(m)==1 and [(x[0],bool(x[1])) for x in sql('select email,until from wait')]==[(mail('kim'),True)],(m,sql('select * from wait')))
    koff=re.search(r'#wait-off-([0-9a-f]{40})',m[0])[1];T('an odd link',U()('/api/wait-off',{'t':'x'})[0]==400);T('leaving',U()('/api/wait-off',{'t':koff})[0]==200 and sql('select count(*) from wait')==[(0,)] and door()['door']=='open')
    # closed by the owner
    do('join_off',value=True);T('closed, with a list',door()=={'door':'off','list':True,'places':4} and U()('/api/auth/check',{'email':mail('ute')})[0]==409);r,m=wait('ute');n=len(mails());T('a list while closed',r[1].get('line')==1 and sql('select until from wait')==[(None,)]);do('join_off',value=False);T('opening offers the place',len(after(n))==1 and sql('select until is not null from wait')==[(1,)]);T('the owner takes somebody off',do('wait_drop',email=mail('ute'))[0]==200 and do('wait_drop',email=mail('ute'))[0]==400 and d('/api/admin',{'do':'wait_drop','email':'x'})[0]==404)
    # every day
    free();n=len(mails());T('password',d('/api/password',{'old':PW,'new':'nine red kites'})[0]==200);T('is told',['was changed just now' in x for x in after(n)]==[True]);n=len(mails());d('/api/password',{'old':'wrong','new':'nine red kites'});time.sleep(.8);T('not for a wrong try',len(mails())==n)
    n=len(mails());g=sql("select id from person where email=?",mail('tom'))[0][0];sql("update person set two='x' where id=?",g);do('two_off',id=g);T('second step off',['needs only your password' in x for x in after(n)]==[True])
    sql("update person set created=?,seen=? where id=?",int(time.time())-90000,int(time.time())-90000,g);n=len(mails());B.door(tick=1);m=after(n);T('one reminder',len(m)==1 and 'setup is not finished' in m[0] and 'week after' in m[0],m);n=len(mails());B.door(tick=1);time.sleep(1);T('only one',len(mails())==n)
    sql("update person set email_at=null where id=?",g);n=len(mails());do('two_off',id=g);sql("update person set two='x' where id=?",g);do('two_off',id=g);time.sleep(1);T('nothing to an unconfirmed address',len(mails())==n)
    T('nobody in the debug log',not [w for w in('dana','ben@','ida','kim@',p,off) if w in str(sql('select line from journal')+sql('select what from log'))])
finally:print('door       passed',ok[0],'failed',ok[1]);B.stop()
