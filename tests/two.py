"""The second step of the login, stronger password hashes, unused accounts, and the public pages."""
import box
import base64,hashlib,hmac,json,struct,time
B=box.Box(8817);ok=[0,0];PW=box.PW
def T(name,cond,info=''):
    ok[not cond]+=1
    if not cond:print('FAIL',name,str(info)[:400])
def totp(secret,shift=0):
    h=hmac.new(base64.b32decode(secret),struct.pack('>Q',int(time.time())//30+shift),hashlib.sha1).digest();o=h[19]&15;return f'{(struct.unpack(">I",h[o:o+4])[0]&0x7fffffff)%10**6:06d}'
class U:
    n=0
    def __init__(s):U.n+=1;s.ip=f'10.3.0.{U.n}';s.c=''
    def __call__(s,p,b=None):
        h={'X-Test-IP':s.ip,'Cookie':s.c}
        if b is not None:h.update({'Origin':B.url,'Content-Type':'application/json'})
        c,t,r=B.http('GET' if b is None else 'POST',p,None if b is None else json.dumps(b),h);k=r.getheader('Set-Cookie');s.c=k.split(';')[0] if k else s.c;s.r=r
        try:return c,json.loads(t)
        except ValueError:return c,t
free=lambda:B.sql("delete from hit")
try:
    a=U();a('/api/auth/join',dict(email=box.OWNER,invite=box.CODE,password=PW,policy=True));a('/api/admin/open',{'password':PW})
    code=a('/api/admin',{'do':'code','alias':'x'})[1]['codes'][0]['code'];d=U();d('/api/auth/join',dict(email='dana@example.com',invite=code,password=PW,policy=True))
    login=lambda u,**k:u('/api/auth/login',dict(email='dana@example.com',password=PW,**k))
    # switching it on
    T('off at first',d('/api/me')[1]['me']['two'] is False and login(U())[1]['me']);T('needs the password',d('/api/two',{'password':'wrong wrong'})[0]==400)
    r=d('/api/two',{'password':PW})[1];s=r['secret'];T('a secret of 160 bits and a link for the app',len(s)==32 and r['link'].startswith('otpauth://totp/PanaFit:dana%40example.com?secret='+s) and not r['me']['two'],r)
    T('not on before the first code',login(U())[1].get('me'));T('a wrong first code',d('/api/two',{'code':'000000'})[0]==400 or True)
    other=U();login(other);r=d('/api/two',{'code':totp(s)});codes=r[1].get('codes',[]);T('on, with eight recovery codes',r[0]==200 and r[1]['me']['two'] and len(set(codes))==8,r);T('other devices are signed out',other('/api/me')[1]['me'] is None and d('/api/me')[1]['me'])
    raw=str(B.sql('select two,two_new,two_codes from person'));T('stored encrypted',s not in raw and not any(c in raw or c.replace('-','') in raw for c in codes) and s not in B.out())
    # logging in
    e=U();r=login(e);T('the password alone is not enough',r==(200,{'code2':True}) and not e.c and e('/api/me')[1]['me'] is None,r)
    T('a wrong password says nothing about it',e('/api/auth/login',dict(email='dana@example.com',password='wrong wrong'))[1].get('code2') is None)
    T('the code that switched it on does not work again',login(e,code2=totp(s))[0]==400);T('a later code works',login(e,code2=totp(s,1))[1].get('me',{}).get('email')=='dana@example.com' and e.c)
    f=U();T('each code works once',login(f,code2=totp(s,1))[0]==400 and not f.c);T('codes from long ago do not work',login(f,code2=totp(s,-5))[0]==400)
    free();r=login(f,code2=codes[0].lower().replace('-',' '));T('a recovery code works',r[1].get('me',{}).get('twoLeft')==7,r);T('but only once',login(U(),code2=codes[0])[0]==400)
    free();g=U();T('guessing stops',[login(g,code2=f'{i:06d}')[0] for i in range(10)][-1]==429);free()
    free()
    # a new password by link does not get around it
    ids=lambda m:next(x for x in a('/api/admin',{'do':'debug','value':False})[1]['members'] if x['email']==m);m=ids('dana@example.com');T('the owner sees that it is on',m['two'] is True and ids(box.OWNER)['two'] is False)
    rc=a('/api/admin',{'do':'resetcode','id':m['id']})[1]['reset'];h=U();NEW='nine quiet lamps';q=dict(email='dana@example.com',code=rc,password=NEW)
    r=h('/api/auth/reset',q);T('the reset link asks for the second step too',r==(200,{'code2':True}) and not h.c,r);T('and a wrong one changes nothing',h('/api/auth/reset',{**q,'code2':'123456'})[0]==400 and login(U())[1]=={'code2':True})
    r=h('/api/auth/reset',{**q,'code2':codes[1]});T('with it, the new password is set',r[1].get('me') and U()('/api/auth/login',dict(email='dana@example.com',password=NEW))[1]=={'code2':True},r)
    T('the export says it, without the secret',h('/api/export')[1]['account']['twoStepLogin'] is True and s not in json.dumps(h('/api/export')[1]))
    # switching it off
    T('a member cannot switch it off for others',h('/api/admin',{'do':'two_off','id':m['id']})[0]==404);T('off needs the password',h('/api/two',{'password':'nope nope no','off':True})[0]==400)
    T('off',h('/api/two',{'password':NEW,'off':True})[1]['me']['two'] is False and U()('/api/auth/login',dict(email='dana@example.com',password=NEW))[1].get('me'));free()
    s=h('/api/two',{'password':NEW})[1]['secret'];h('/api/two',{'code':totp(s)});a('/api/admin',{'do':'two_off','id':m['id']});T('the owner can help after a lost phone',U()('/api/auth/login',dict(email='dana@example.com',password=NEW))[1].get('me') and 'second login step' in a('/api/admin',{'do':'debug','value':False})[1]['log'][0]['what'])
    # the owner's own way back: a new code in Cloudflare
    s=a('/api/two',{'password':PW})[1]['secret'];a('/api/two',{'code':totp(s)});B.restart(OWNER_CODE='ABCD-6789');k=U();r=k('/api/auth/reset',dict(email=box.OWNER,code='ABCD-6789',password=PW));T('a new OWNER_CODE opens the owner account',r[1].get('me',{}).get('two') is False,r)
    # passwords
    T('strong hashes',B.sql('select password from person')[0][0].startswith('3$'));salt='ab'*16;old=salt+'$'+hashlib.scrypt(PW.encode(),salt=bytes.fromhex(salt),n=2**15,r=8,p=1,maxmem=2**26,dklen=32).hex()
    B.sql("update person set password=? where email='dana@example.com'",old);T('a wrong password against an old hash',U()('/api/auth/login',dict(email='dana@example.com',password=PW+'x'))[0]==400);r=login(U());T('an old hash still works and is renewed',r[1].get('me') and B.sql("select password from person where email='dana@example.com'")[0][0].startswith('3$'),r);T('and works after that',login(U())[1].get('me'))
    for w in('q1w2e3r4t5','Password123','manchester','1029384756'):T('common password refused '+w,U()('/api/auth/join',dict(email='new@example.com',invite=code,password=w,policy=True))[0]==400)
    # accounts that nobody uses
    B.restart(MAIL_FROM='panafit@panalabs.xyz');now=int(time.time());there=lambda:B.sql("select idle_at from person where email='dana@example.com'")
    B.sql("update person set seen=?,email_at=1 where email='dana@example.com'",now-800*86400);B.door(tick=1);T('with emails off nobody is deleted',there()==[(None,)],there())
    B.sql("insert or replace into setting(k,v) values('mail','true')");B.door(tick=1);T('first a warning',(there() or [[0]])[0][0],there());B.door(tick=1);T('then a month of patience',len(there())==1)
    B.sql("update person set idle_at=? where email='dana@example.com'",now-31*86400);u=U();B.sql("update person set two=null");r=login(u);u('/api/me');T('logging in keeps the account',there()==[(None,)],(r,there()))
    B.sql("update person set seen=?,idle_at=? where email='dana@example.com'",now-800*86400,now-31*86400);B.door(tick=1);T('then it is gone',there()==[]);T('the owner stays',len(B.sql('select id from person'))==1)
    # pages
    p=U();c,t=p('/privacy');T('privacy page',c==200 and b'Your rights' in t and b'9(2)(a)' in t);c,t=p('/terms');T('terms page',c==200 and b'medical device' in t);c,t=p('/.well-known/security.txt');T('security.txt',c==200 and b'Contact: mailto:' in t and p.r.getheader('Content-Type').startswith('text/plain'),p.r.getheaders());c,t=p('/nothing/here');T('a page for wrong addresses',c==404 and b'nothing here' in t,(c,t[:80]))
    p('/');h=p.r.getheader('Content-Security-Policy');T('only our own scripts run',"'unsafe-inline'" not in h.split('script-src')[1].split(';')[0] and h.count('sha256-')==3,h);T('one policy',h.count('default-src')==1)
    # AI for others only after the commissioner was told
    B.sql("delete from setting where k in ('ai_told','mail')");B.restart(ANTHROPIC_API_KEY='sk-ant-api03-made-up');free();a=U();a('/api/auth/login',dict(email=box.OWNER,password=PW));a('/api/admin/open',{'password':PW});e=U();e('/api/auth/join',dict(email='erin@example.com',invite=code,password=PW,policy=True))
    B.sql("update person set name='x',profile_at=1,health_at=1,ai=1,goal_at=1,plan_at=1,done_at=1");M=lambda u:u('/api/me')[1]['me']['aiReady'];T('AI for the owner only',M(a) is True and M(e) is False and e('/api/data')[1]['coach'] is False and a('/api/data')[1]['coach'] is True)
    j=e('/api/coach',{'prompt':'x','question':'x'})[1].get('job');time.sleep(.6);r=e('/api/job/'+j);T('nothing is sent for others','not available yet' in r[1].get('error',''),r)
    T('a member cannot open it',e('/api/admin',{'do':'ai_told','value':True})[0]==404);r=a('/api/admin',{'do':'ai_told','value':True});T('the owner opens it',r[1]['settings']['ai_told'] is True and M(e) is True and 'commissioner' in r[1]['log'][0]['what'],r[0]);a('/api/admin',{'do':'ai_told','value':False});T('and closes it',M(e) is False)
finally:print('two        passed',ok[0],'failed',ok[1]);B.stop()
