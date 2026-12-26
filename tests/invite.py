"""Members invite members: personal links, once each, with a number and a switch for the owner."""
import box
import json,time
B=box.Box(8823);ok=[0,0];PW=box.PW
def T(name,cond,info=''):
    ok[not cond]+=1
    if not cond:print('FAIL',name,str(info)[:400])
class U:
    n=0
    def __init__(s):U.n+=1;s.ip=f'10.4.0.{U.n}';s.c=''
    def __call__(s,p,b=None):
        h={'X-Test-IP':s.ip,'Cookie':s.c}
        if b is not None:h.update({'Origin':B.url,'Content-Type':'application/json'})
        c,t,r=B.http('GET' if b is None else 'POST',p,None if b is None else json.dumps(b),h);k=r.getheader('Set-Cookie');s.c=k.split(';')[0] if k else s.c
        try:return c,json.loads(t)
        except ValueError:return c,t
def join(name,code,full=True):
    u=U();r=u('/api/auth/join',dict(email=name+'@example.com',invite=code,password=PW,policy=True))
    if r[0]!=200:return r
    if full:u('/api/profile',dict(name=name.title(),username=name,day=1,month=2,year=1985));u('/api/consent',dict(health=True,ai=False));[u('/api/onboard',dict(step=x)) for x in('goal','plan','done')]
    return u
free=lambda:B.sql('delete from hit')
try:
    a=join('alex',box.CODE);a('/api/admin/open',{'password':PW});do=lambda d,**k:a('/api/admin',{'do':d,**k})
    code=do('code',alias='Club')[1]['codes'][0]['code'];d=join('dana',code);n=join('nina',code,False)
    T('not signed in',U()('/api/invites')[0]==401 and U()('/api/invites',{'make':True})[0]==401);T('only after the setup',n('/api/invites',{'make':True})[0]==403)
    r=d('/api/invites')[1];T('three at first',(r['most'],r['left'],r['closed'],r['list'])==(3,3,'',[]) and d('/api/me')[1]['me']['invites']==3,r)
    r=d('/api/invites',{'make':True});c=r[1]['list'][0]['code'];T('a link',r[0]==200 and len(c)==9 and r[1]['left']==2 and r[1]['me']['invites']==2 and abs(r[1]['list'][0]['until']-time.time()-14*86400)<20,r)
    T('the check accepts it, also small letters',U()('/api/auth/check',{'email':'tom@example.com','invite':c.lower().replace('-','')})[0]==200)
    v=do('debug',value=False)[1];T('apart from the codes of the owner',[x['code'] for x in v['codes']]==[code] and [(g['by'],g['used'],g['who']) for g in v['guests']]==[('@dana',False,'')] and c not in json.dumps(v),v['guests'])
    T('the owner cannot change it as a code',do('alias',code=c,alias='x')[0]==400 and do('code_on',code=c,value=True)[0]==400)
    t=join('tom',c);T('somebody joins with it',isinstance(t,U),t);r=join('leo',c);T('only one person',r[0]==400 and 'already used' in r[1]['error'],r)
    r=d('/api/invites')[1];T('used, without saying by whom',r['left']==2 and r['list']==[{'used':True,'made':r['list'][0]['made']}] and 'tom' not in json.dumps(r).lower(),r)
    v=do('debug',value=False)[1];g=v['guests'][0];T('the owner sees who',(g['by'],g['used'],g['who'])==('@dana',True,'@tom') and next(m for m in v['members'] if m['username']=='tom')['alias']=='Invited by @dana',g)
    s=a('/api/admin/stats?days=30')[1]['onboarding']['codes'];T('one line in the statistics',{(x['t'],x['n']) for x in s}=={('Club',2),('Invited by members',1)},s)
    # the number
    d('/api/invites',{'make':True});r=d('/api/invites',{'make':True})[1];T('all out',r['left']==0 and d('/api/invites',{'make':True})[0]==400,r);o=[x['code'] for x in r['list'] if 'code' in x]
    T('others cannot cancel it',t('/api/invites',{'drop':o[0]})[0]==400 and t('/api/invites')[1]['list']==[]);T('cancel gives it back',d('/api/invites',{'drop':o[0]})[1]['left']==1 and U()('/api/auth/check',{'email':'leo@example.com','invite':o[0]})[0]==400)
    T('a used one cannot be cancelled',d('/api/invites',{'drop':c})[0]==400)
    B.sql('update invite_code set expires=? where code=?',int(time.time())-5,o[1]);r=d('/api/invites')[1];T('an old one ends and comes back',r['left']==2 and U()('/api/auth/check',{'email':'leo@example.com','invite':o[1]})[0]==400,r)
    B.door(tick=1);T('and is deleted',B.sql('select count(*) from invite_code where code=?',o[1])==[(0,)])
    T('a silly number is refused',[do('guests',value=x)[0] for x in(-1,11,'3',1.5,None)]==[400]*5);T('members cannot set it',d('/api/admin',{'do':'guests','value':9})[0]==404)
    T('more for everybody',do('guests',value=5)[1]['settings']['guests']==5 and d('/api/invites')[1]['left']==4);free()
    x=d('/api/invites',{'make':True})[1]['list'][0]['code'];chk=lambda q:U()('/api/auth/check',{'email':'leo@example.com','invite':q})[0]
    T('none: open links stop, the page stays for who used one',do('guests',value=0)[0]==200 and chk(x)==400 and d('/api/invites',{'make':True})[0]==400 and d('/api/me')[1]['me']['invites']==0 and t('/api/me')[1]['me']['invites'] is None);do('guests',value=3);T('and work again',chk(x)==200)
    do('join_off',value=True);T('closed',d('/api/invites')[1]['closed']=='off' and d('/api/invites',{'make':True})[0]==400 and chk(x)==400);do('join_off',value=False)
    # people who pause or leave
    ids=lambda m:next(q['id'] for q in do('debug',value=False)[1]['members'] if q['username']==m);do('pause',id=ids('dana'));T('paused: the links wait',chk(x)==400);do('resume',id=ids('dana'));T('and come back',chk(x)==200)
    e=d.__class__();e('/api/auth/login',dict(email='dana@example.com',password=PW));r=e('/api/export')[1]['account'];T('in the download, without names',[q['used'] for q in r['invitesMade']].count(True)==1 and 'tom' not in json.dumps(r),r.get('invitesMade'))
    T('nothing in the debug log',c not in B.out() and x not in B.out() and x not in str(B.sql('select line from journal')))
    e('/api/delete',{'confirm':'dana'});v=do('debug',value=False)[1];T('gone: open links end and the name goes',chk(x)==400 and [(g['by'],g['who']) for g in v['guests']]==[('a former member','@tom')] and 'dana' not in str(B.sql('select * from invite_code')),v['guests']);T('the friend stays',t('/api/me')[1]['me']['name']=='Tom')
    free();r=t('/api/invites',{'make':True})[1]['list'][0]['code'];B.restart(MAX_PEOPLE='3');a=U();a('/api/auth/login',dict(email=box.OWNER,password=PW));t=U();t('/api/auth/login',dict(email='tom@example.com',password=PW));T('full',t('/api/invites')[1]['closed']=='full' and t('/api/invites',{'make':True})[0]==400 and 'full' in U()('/api/auth/check',{'email':'leo@example.com','invite':r})[1]['error'])
finally:print('invite     passed',ok[0],'failed',ok[1]);B.stop()
