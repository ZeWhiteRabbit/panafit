"""The Health Score, checked against a second, separate calculation of the same rules."""
import json,threading,functools,datetime as dt,re,random
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
class H(SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
S=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='/tmp/dm'));threading.Thread(target=S.serve_forever,daemon=True).start();U=f'http://127.0.0.1:{S.server_port}/#stat-health'
ME=json.dumps(dict(email='a@b.co',name='Alex',username='a',dob='1985-02-01',age=41,health=True,ai=False,step='ready',history=True));T=dt.date.today()
j=json.load(open('/tmp/dm/sample.json'));K=j['keys'];day=lambda n:dict(zip(K,j['days'][-1-n]));av=lambda v:sum(v)/len(v)
W=dict(Sleep=20,**{'Intensity minutes':20},Steps=10,HRV=8,**{'Resting heart rate':7},Stress=5,Nicotine=15,Alcohol=8,Caffeine=4,Water=3)
def expect(dr,goal=10000):
    r={};z=[day(i)['sleep'] for i in range(7) if day(i).get('sleep') is not None];h=av(z);r['Sleep']=0 if h<4 else 20 if h<5 else 40 if h<6 else 70 if h<7 else 100 if h<9 else 90 if h<10 else 40
    w=[day(i) for i in range(1,8)];m=round(av([(x.get('mod')or 0)+2*(x.get('vig')or 0) for x in w])*7);r['Intensity minutes']=0 if m<1 else 20 if m<30 else 40 if m<60 else 60 if m<90 else 80 if m<120 else 90 if m<150 else 100
    r['Steps']=min(100,av([x['steps'] for x in w if x['steps'] is not None])/goal*100)
    b=lambda k:av([day(i)[k] for i in range(8,36) if day(i)[k] is not None]);n=lambda k:av([x[k] for x in w if x[k] is not None])
    r['HRV']=100-max(0,(b('hrv')-n('hrv'))/b('hrv')-.03)*300;r['Resting heart rate']=100-max(0,n('rhr')-b('rhr')-1)*10;r['Stress']=100-max(0,n('stress')-b('stress')-2)*5
    D={};ever=set()
    for x in dr:
        a=(T-dt.date.fromisoformat(x['at'][:10])).days
        if a>=1:ever.add(x['kind'])
        if 1<=a<=7:D.setdefault(a,[]).append(x)
    s=lambda L,k,f=lambda x:True:sum(x['n'] for x in L if x['kind']==k and f(x))
    if len(D)>=3:
        if 'nicotine' in ever:r['Nicotine']=av([min([100]+[dict(cigarette=0,vape=25,heated=25,pouch=50,gum=100)[x['what']] for x in L if x['kind']=='nicotine']) for L in D.values()])
        if 'caffeine' in ever:r['Caffeine']=av([min(100 if s(L,'caffeine')<=400 else 50 if s(L,'caffeine')<=600 else 0,70 if s(L,'caffeine',lambda x:x['at'][11:]>='17:00')>=100 else 100) for L in D.values()])
    g=sum(s(L,'alcohol') for L in D.values())
    if 'alcohol' in ever and (len(D)>=3 or g):r['Alcohol']=100 if g==0 else 80 if g<=100 else 50 if g<=200 else 25 if g<=350 else 0
    wa=[s(L,'water') for L in D.values() if s(L,'water')]
    if len(wa)>=3:r['Water']=av([100 if q>=1600 else 80 if q>=1200 else 50 if q>=800 else 25 if q>=400 else 0 for q in wa])
    r={k:int(min(100,max(0,v))+.5) for k,v in r.items()};return r,int(sum(W[k]*v for k,v in r.items())/sum(W[k] for k in r)+.5)
def D(n,t,k,q,what=None):return {'id':random.randrange(10**9),'at':f'{T-dt.timedelta(n)}T{t}','kind':k,'n':q,**({'what':what} if what else {})}
R=random.Random(5)
def rnd():
    o=[]
    for n in range(1,12):
        if R.random()<.75:
            for _ in range(R.randint(0,9)):o.append(D(n,'10:00','water',R.choice([250,500])))
            for _ in range(R.randint(0,7)):o.append(D(n,R.choice(['08:00','16:59','17:00','21:00']),'caffeine',R.choice([63,96])))
            if R.random()<.4:o.append(D(n,'20:00','alcohol',R.choice([14,60,120])))
            if R.random()<.4:o.append(D(n,'20:00','nicotine',R.randint(1,9),R.choice(['cigarette','vape','heated','pouch','gum'])))
    return o
C={'nothing logged':[], 'smokes daily':[D(n,'09:00','nicotine',9,'cigarette') for n in range(1,10)],'gum only':[D(n,'09:00','nicotine',4,'gum') for n in range(1,10)],'one big night, nothing else':[D(2,'22:00','alcohol',120)],'only today':[D(0,'00:01','water',500),D(0,'00:01','nicotine',1,'cigarette')],'stopped':[D(20,'09:00','nicotine',3,'vape')]+[D(n,'09:00','water',500) for n in range(1,8)],**{f'random {i}':rnd() for i in range(25)}}
bad=0
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,dr in C.items():
        c=b.new_context(viewport=dict(width=390,height=844));g=c.new_page();g.on('pageerror',lambda e:print('ERR',e));g.add_init_script("localStorage['panafit.me']=%s;localStorage['fit.drinks']=%s"%(json.dumps(ME),json.dumps(json.dumps(sorted(dr,key=lambda x:x['at'])))));g.goto(U);g.wait_for_selector('h1')
        got=g.evaluate("Object.fromEntries([...document.querySelectorAll('li')].map(l=>{const s=l.querySelectorAll('.font-semibold');return [s[0].innerText.trim(),s[1]?parseInt(s[1].innerText):null]}).filter(x=>x[1]!=null))");n=int(g.locator('.absolute.inset-0.grid').first.inner_text());e,en=expect(dr)
        ok=got.keys()==e.keys() and all(abs(got[k]-e[k])<=1 for k in e) and abs(n-en)<=1;bad+=not ok
        if not ok or not name.startswith('random'):print('ok ' if ok else 'BAD',name,n,en,{k:v for k,v in got.items() if k in('Nicotine','Alcohol','Caffeine','Water')},'' if ok else e)
        c.close()
    # the row moves sideways and the page itself does not
    c=b.new_context(viewport=dict(width=390,height=844));g=c.new_page();g.add_init_script("localStorage['panafit.me']=%s;localStorage['fit.todayHide']='[]'"%json.dumps(ME));g.goto(U.replace('stat-health','today'));g.wait_for_selector('.side')
    f=lambda:g.evaluate("(()=>{const e=document.querySelector('.side');return [e.scrollWidth>e.clientWidth,e.scrollLeft,document.documentElement.scrollWidth]})()");x=f();q=g.locator('.side').bounding_box();g.mouse.move(q['x']+100,q['y']+40);g.mouse.wheel(400,0);g.wait_for_timeout(600);y=f();print('row',x,y);g.screenshot(path='/tmp/row.png');assert x[0] and y[1]>100 and y[2]==390;g.click('[aria-label="Add nicotine"]');g.click('[role=dialog] >> text=Pouch');g.wait_for_selector('#cards >> text=/1\\s*time$/');print('rhr is no link',g.goto(U.split('#')[0]+'?x#stat-health') and g.locator('li a:has-text("Resting")').count()==0)
print('cases',len(C),'wrong',bad)
