"""What the owner writes to members: who gets it, what stands in it, how news stops, and that nobody gets anything twice."""
import box
import json,re,time
B=box.Box(8826);PW=box.PW;ok=[0,0]
def T(name,cond,info=''):
    ok[not cond]+=1
    if not cond:print('FAIL',name,str(info)[:500])
class U:
    n=0
    def __init__(s):U.n+=1;s.ip=f'10.5.0.{U.n}';s.c=''
    def __call__(s,p,b=None):
        h={'X-Test-IP':s.ip,'Cookie':s.c}
        if b is not None:h.update({'Origin':B.url,'Content-Type':'application/json'})
        c,t,r=B.http('GET' if b is None else 'POST',p,None if b is None else json.dumps(b),h);k=r.getheader('Set-Cookie');s.c=k.split(';')[0] if k else s.c
        try:return c,json.loads(t)
        except ValueError:return c,t
def files(kind):return [open(f).read() for f in re.findall(kind+r': (\S+)',B.out())]
def settled():
    n=-1
    while n!=len(files('(?:Text|text)')):n=len(files('(?:Text|text)'));time.sleep(.5)
    return n
N=[0]
def M(**k):N[0]+=1;return {**dict(kind='note',subject='A short break',text='On Sunday we are closed.\n\n- one\n- two <b>&\nSee https://example.com/a?b=1&c=2.',label='',link='',key=f'key-{N[0]:08d}'),**k}
try:
    a=U();a('/api/auth/join',dict(email=box.OWNER,invite=box.CODE,password=PW,policy=True));a('/api/admin/open',{'password':PW});do=lambda d,**k:a('/api/admin',{'do':d,**k});code=do('code',alias='x')[1]['codes'][0]['code']
    who={}
    for n in('dana','tom','maya','leo','nina'):who[n]=U();who[n]('/api/auth/join',dict(email=n+'@example.com',invite=code,password=PW,policy=True,**({'news':True} if n=='dana' else {'news':'yes'} if n=='tom' else {})))
    for n in who:B.sql('update person set name=?,username=? where email=?',n.title()+' Smith',n,n+'@example.com')
    me=lambda n:who[n]('/api/me')[1]['me'];T('news only for a clear yes',[me(n)['news'] for n in who]==[True,False,False,False,False],[me(n)['news'] for n in who])
    T('not while emails are off',do('letter',**M())[0]==400);do('mail',value=True);base=settled()
    T('nobody confirmed yet',do('letter',**M())[0]==400 and settled()==base);B.sql("update person set email_at=1 where username in ('dana','tom','maya')");ids={m['username']:m['id'] for m in a('/api/admin')[1]['members']};do('pause',id=ids['maya'])
    T('who can get what',a('/api/admin')[1]['readers']=={'note':2,'news':1},a('/api/admin')[1]['readers'])
    T('members cannot send',who['dana']('/api/admin',{'do':'letter',**M()})[0]==404)
    for k in(dict(subject=''),dict(subject='x'*121),dict(text='short'),dict(text='x'*5001),dict(label='Open'),dict(link='https://a.b'),dict(label='Open',link='javascript:alert(1)'),dict(label='Open',link='http://a.b'),dict(kind='all'),dict(key='')):T('refused '+str(k)[:30],do('letter',**M(**k))[0]==400)
    T('and nothing went out',settled()==base)
    r=do('letter',**M(test=True));n=settled();t=files('(?:Text|text)')[-1];T('a test only to the owner',r[0]==200 and n==base+1 and r[1]['letters']==[] and t.startswith('Hi') and B.out().count('[Test] A short break')>=1,r)
    m=M();r=do('letter',**m);n2=settled();T('to every confirmed member',r[1]['mailed']=={'sent':2,'failed':0} and n2==n+2 and [x['sent'] for x in r[1]['letters']]==[2],r[1].get('mailed'))
    T('asked twice, sent once',do('letter',**m)[1]['mailed']=={'sent':2,'failed':0} and settled()==n2)
    x=files('(?:Text|text)')[-2:];T('with the first name, and nobody else',{y.split('\n')[0] for y in x}=={'Hi Dana,','Hi Tom,'} and all('example.com' not in y.replace('https://example.com/a','') for y in x),x);T('no stop link in what they must know',all('news-off' not in y for y in x))
    h=files('(?:HTML|Html|html)')[-1];T('safe and in the look of the app','two &lt;b&gt;&amp;' in h and '<li' in h and 'href="https://example.com/a?b=1&amp;c=2"' in h and 'c=2</a>.' in h and '#5b3df5' in h and '<img' not in h and '<script' not in h,h[-1500:])
    r=do('letter',**M(kind='news',subject='New version',label='Open PanaFit',link='https://panafit.panalabs.xyz/'));settled();t=files('(?:Text|text)')[-1];c=re.search(r'#news-off-([0-9a-f]{40})',t);T('news to those who asked',r[1]['mailed']=={'sent':1,'failed':0} and t.startswith('Hi Dana,') and c and 'Open PanaFit: https://panafit.panalabs.xyz/' in t,t)
    # stopping: from the page, and as a mail app does it, without our origin and without a login
    c=c[1];post=lambda q,b='List-Unsubscribe=One-Click':B.http('POST','/api/news-off?t='+q,b,{'X-Test-IP':'7.7.7.7','Content-Type':'application/x-www-form-urlencoded'})[0]
    T('a wrong code does nothing',post('0'*40)==200 and me('dana')['news'] is True and post('x')==400);r=B.http('GET','/api/news-off?t='+c,None,{'X-Test-IP':'7.7.7.7'});T('opening it asks first',r[0]==302 and r[2].getheader('Location')=='/#news-off-'+c and me('dana')['news'] is True)
    T('one click stops it',post(c)==200 and me('dana')['news'] is False and do('letter',**M(kind='news'))[0]==400);T('it opens nothing else',B.http('POST','/api/news-off?t='+c,'x',{'X-Test-IP':'7.7.7.7'})[1]==b'{"ok":true}')
    T('on again in the app',who['dana']('/api/news',{'on':True})[1]['me']['news'] is True and who['dana']('/api/news',{'on':'x'})[0]!=200 and U()('/api/news',{'on':True})[0]==401)
    n=settled();r=do('letter',**M(kind='one',id=ids['tom']));T('to one member',r[1]['mailed']['sent']==1 and settled()==n+1 and files('(?:Text|text)')[-1].startswith('Hi Tom,') and r[1]['log'][0]=={**r[1]['log'][0],'what':'Wrote an email to','who':'@tom'},r[1]['log'][:1]);T('not to a stranger or a paused one',do('letter',**M(kind='one',id=ids['leo']))[0]==400 and do('letter',**M(kind='one',id=ids['maya']))[0]==400 and do('letter',**M(kind='one',id=ids['alex'] if 'alex' in ids else 'x'))[0]==400)
    kept=str(B.sql('select * from letter')).lower();T('no list of names is kept',not any(k in kept for k in('dana','tom','maya','@example')))
    T('in the download',who['dana']('/api/export')[1]['account']['newsByEmail']>1);T('no address in the log','@example.com' not in str(B.sql('select line from journal')))
    for _ in range(12):r=do('letter',**M(kind='one',id=ids['tom']))
    T('not without end',r[0]==429,r)
finally:print('letter     passed',ok[0],'failed',ok[1]);B.stop()
