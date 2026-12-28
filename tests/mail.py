"""Emails: a code that confirms an address, and a new password without the owner's help. Cloudflare's own stand-in writes the emails to files."""
import box
import json,re,time
B=box.Box(8791);sql=B.sql;PW=box.PW;ok=bad=0;cookie=''
def T(n,x,info=''):
    global ok,bad
    if x:ok+=1
    else:bad+=1;print('FAIL',n,str(info)[:500])
def req(path,body=None,ck='',ip='9.9.9.9'):
    global cookie
    H={'X-Test-IP':ip,'Cookie':ck,**({} if body is None else {'Origin':B.url,'Content-Type':'application/json'})};c,t,r=B.http('GET' if body is None else 'POST',path,None if body is None else json.dumps(body),H);cookie=(r.getheader('Set-Cookie') or '').split(';')[0]
    return c,json.loads(t)
def mails():
    out=[]
    for f in re.findall(r'(?:Text|text): (\S+\.txt)',B.out()):out.append(open(f).read())
    return out
def count():time.sleep(.7);return len(mails())
def fresh(n,wait=5):
    end=time.time()+wait
    while time.time()<end:
        m=mails()
        if len(m)>n:return m[-1]
        time.sleep(.1)
    return ''
req('/api/auth/join',dict(email=box.OWNER,invite=box.CODE,password=PW,policy=True,remember=True));alex=cookie;req('/api/admin/open',{'password':PW},alex);do=lambda d,**k:req('/api/admin',{'do':d,**k},alex)
code=do('code',alias='x')[1]['codes'][0]['code'];J=lambda who,**k:dict(email=who+'@example.com',invite=code,password=PW,policy=True,remember=True,**k)
# off: as before
T('no code without emails',req('/api/auth/check',J('old'))==(200,{'ok':True}));T('joins',req('/api/auth/join',J('old'))[0]==200);old=cookie;T('nothing sent',mails()==[]);T('app knows',req('/api/me',ck=old)[1]['me']['mail'] is False)
T('the owner helps',req('/api/auth/ask',{'email':'old@example.com'})==(200,{'mail':False}) and req('/api/admin',ck=alex)[1]['members'][1]['asked'])
# on: the owner gets a test email first
r=do('mail',value=True);T('switch',r[0]==200 and r[1]['settings']['mail'],r);T('test email',fresh(0) and len(mails())==1);print(mails()[-1])
r=req('/api/auth/check',J('dana'));T('a code is sent',r==(200,{'pin':True}),r);m=fresh(1);pin=re.search(r'\b(\d{6})\b',m)[1];T('no name or link',"http" not in m and 'dana' not in m,m)
T('not without the code',req('/api/auth/join',J('dana'))[0]==400);T('wrong code',req('/api/auth/pin',J('dana',pin='%06d'%((int(pin)+1)%10**6)))[0]==400);T('right code',req('/api/auth/pin',J('dana',pin=pin))[0]==200)
T('joins with it',req('/api/auth/join',J('dana',pin=pin))[0]==200);dana=cookie;me=req('/api/me',ck=dana)[1]['me'];T('confirmed',me['emailOk'] and me['mail'],me);T('code is gone',sql('select count(*) from pin')[0][0]==0)
T('code of another address',req('/api/auth/check',J('tom'),ip='1')[0]==200);p=re.search(r'\b(\d{6})\b',fresh(2))[1];T('does not fit',req('/api/auth/pin',J('leo',pin=p),ip='1')[0]==400)
for i in range(5):r=req('/api/auth/pin',J('tom',pin='%06d'%((int(p)+1+i)%10**6)),ip='1')
T('five tries',r[0]==400);T('then the right one is dead too',req('/api/auth/pin',J('tom',pin=p),ip='1')[0]==400)
for i in range(4):req('/api/auth/check',J('tom'),ip='1')
T('five codes an hour',req('/api/auth/check',J('tom'),ip='1')[0]==429)
# a new password without the owner
n=count();r=req('/api/auth/ask',{'email':'dana@example.com'},ip='2');T('answer',r==(200,{'mail':True}),r);m=fresh(n);link=re.search(r'(http\S+)/#reset-(\S+)',m);T('link',link and link[1]==B.url,m)
n=count();T('same answer for a stranger',req('/api/auth/ask',{'email':'nobody@example.com'},ip='2')==(200,{'mail':True}));req('/api/auth/ask',{'email':'old@example.com'},ip='2');time.sleep(1);T('nothing sent to unconfirmed addresses',len(mails())==n)
T('that one goes to the owner',[x['asked'] is not None for x in req('/api/admin',ck=alex)[1]['members'] if x['email'].startswith(('old','dana'))]==[True,False])
r=req('/api/auth/reset',dict(email='dana@example.com',code=link[2],password='nine red kites',remember=True),ip='3');T('new password',r[0]==200,r);dana2=cookie;T('old devices are out',req('/api/me',ck=dana)[1]['me'] is None);T('once only',req('/api/auth/reset',dict(email='dana@example.com',code=link[2],password='ten red kites'),ip='3')[0]==400)
n=count();req('/api/auth/ask',{'email':'dana@example.com'},ip='4');m=fresh(n);n=count();sql('update reset set expires=1');T('expires',req('/api/auth/reset',dict(email='dana@example.com',code=re.search(r'#reset-(\S+)',m)[1],password='ten red kites'),ip='4')[0]==400)
# confirming later
T('send',req('/api/email',{},old,ip='5')[0]==200);p=re.search(r'\b(\d{6})\b',fresh(n))[1];T('wrong',req('/api/email',{'pin':'0'},old)[0]==400);r=req('/api/email',{'pin':p},old);T('confirmed later',r[0]==200 and r[1]['me']['emailOk'],r);T('not twice',req('/api/email',{},old)[0]!=200);T('needs a login',req('/api/email',{})[0]==401)
# nothing private in the logs
j=json.dumps(sql('select line from journal')+sql('select what from log'));T('log',not [w for w in('dana','example.com',pin,link[2],p) if w in j])
T('off again',do('mail',value=False)[1]['settings']['mail'] is False and req('/api/auth/check',J('eva'),ip='6')==(200,{'ok':True}))
B.stop();print('passed',ok,'failed',bad)
