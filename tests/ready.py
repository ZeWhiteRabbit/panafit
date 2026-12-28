"""Training readiness, checked against a second, separate calculation of the same rules: with and without body energy, and with signals missing."""
import where
import json,threading,functools,random,shutil,os
from math import floor
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
os.makedirs('/tmp/dm',exist_ok=True);shutil.copy(where.DIST+'/index.html','/tmp/dm/')
class H(SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
S=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='/tmp/dm'));threading.Thread(target=S.serve_forever,daemon=True).start();U=f'http://127.0.0.1:{S.server_port}/#stat-ready'
ME=json.dumps(dict(email='a@b.co',name='Alex',username='a',dob='1985-02-01',age=41,health=True,ai=False,step='ready',history=True));SAMPLE=json.load(open(where.WEB+'/sample.json'));K=SAMPLE['keys']
lim=lambda x:min(1,max(0,x));av=lambda v:sum(v)/len(v) if v else 0;half=lambda x:floor(x+.5)
def case(today={},energy=True,seed=None):
    j=json.loads(json.dumps(SAMPLE));r=random.Random(seed)
    if not energy:
        for d in j['days']:d[K.index('bmax')]=d[K.index('battery')]=None
    if seed is not None:today={**dict(sleep=round(r.uniform(3,9),2),hrv=r.randint(28,66),rhr=r.randint(44,66),bmax=r.randint(15,100) if energy else None),**{k:None for k in('sleep','hrv','rhr','bmax') if r.random()<.2}}
    for k,v in today.items():j['days'][-1][K.index(k)]=v
    return j
def expect(j):
    day=lambda n:dict(zip(K,j['days'][-1-n]));t=day(0);base=lambda k:av([day(i)[k] for i in range(1,28) if day(i)[k] is not None]);has=any(day(i)['bmax'] is not None for i in range(28))
    load=lambda a,b:sum(half(x['min']*min(4,max(.3,((x.get('hr') or 120)-80)/25))) for x in j['acts'] if a<=x['date']<b);old=load(7,35);ratio=load(0,7)/(old/4) if old and any(x['date']>=21 for x in j['acts']) else None
    p={}
    if t['sleep'] is not None:p['Sleep']=(28 if has else 35,lim((t['sleep']-4)/3.5))
    if t['hrv'] is not None:p['HRV']=(26 if has else 30,lim(1-3*(base('hrv')-t['hrv'])/base('hrv')))
    if t['bmax'] is not None:p['Body energy']=(26,lim((t['bmax']-25)/60))
    if t['rhr'] is not None:p['Resting heart rate']=(8 if has else 15,lim(1-(t['rhr']-base('rhr'))/10))
    night=len(p)
    if ratio is not None:p['Recent training']=(12 if has else 20,lim((1.8-ratio)/.7))
    score=half(sum(m*s for m,s in p.values())/sum(m for m,_ in p.values())*100) if night else None
    shown=None if night==1 and score>=75 else score;pts={k:half(m*s) for k,(m,s) in p.items()}
    if shown is not None and len(p)==(5 if has else 4):      # with every signal known, the points add up to the score: the largest rests are rounded up
        pts={k:floor(m*s) for k,(m,s) in p.items()};names=list(p)
        for k in sorted(names,key=lambda k:-(p[k][0]*p[k][1]-pts[k]))[:score-sum(pts.values())]:pts[k]+=1
        assert sum(pts.values())==score
    return {k:(pts[k],m) for k,(m,s) in p.items()},shown
C={'as it is':case(),'a full night':case(dict(sleep=8,hrv=60,rhr=48,bmax=96)),'low energy only':case(dict(sleep=8,hrv=60,rhr=48,bmax=20)),'no energy today':case(dict(bmax=None)),'a tracker without energy':case(energy=False),'only energy, high':case(dict(sleep=None,hrv=None,rhr=None,bmax=95)),'only energy, low':case(dict(sleep=None,hrv=None,rhr=None,bmax=25)),'nothing':case(dict(sleep=None,hrv=None,rhr=None,bmax=None)),**{f'random {i}':case(energy=i%4>0,seed=i) for i in range(24)}}
bad=0;seen={}
with sync_playwright() as p:
    b=p.chromium.launch()
    for name,j in C.items():
        c=b.new_context(viewport=dict(width=390,height=844));g=c.new_page();g.on('pageerror',lambda e:print('ERR',e));g.route('**/sample.json',lambda r,q,j=j:r.fulfill(json=j));g.add_init_script("localStorage['panafit.me']=%s"%json.dumps(ME));g.goto(U);g.wait_for_selector('text=What it means for today')
        got=g.evaluate("Object.fromEntries([...document.querySelectorAll('ul.grid.gap-4\\\\.5 > li')].map(l=>{const m=/(\\d+)\\s*of\\s*(\\d+)\\s*$/.exec(l.innerText.trim());return [l.querySelector('.font-semibold').innerText.trim(),m&&[+m[1],+m[2]]]}).filter(x=>x[1]))");n=g.locator('.absolute.inset-0.grid').first.inner_text().strip();e,en=expect(j)
        ok=got=={k:list(v) for k,v in e.items()} and n==('–' if en is None else str(en));bad+=not ok;seen[name]=n
        if not ok or not name.startswith('random'):print('ok ' if ok else 'BAD',name,n,got,'' if ok else (e,en))
        if name in('as it is','a tracker without energy'):g.wait_for_timeout(500);g.screenshot(path=f'/tmp/ready-{len(name)}.png',full_page=True)
        assert (g.locator('text=Body energy counts with').count()>0)==('without' not in name and not(name.startswith('random') and int(name[7:])%4==0))
        c.close()
for k in('sleep','hrv','bmax'):_,s=expect(case({**dict(sleep=8,hrv=60,rhr=48,bmax=96),k:{'sleep':3,'hrv':20,'bmax':20}[k]}));bad+=not 50<=s<75;print('only',k,'is bad:',s)
print('cases',len(C),'wrong',bad)
