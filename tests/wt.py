import where
import json,threading,functools,shutil
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from PIL import Image
shutil.copy(where.DIST+'/index.html','/tmp/dm/')
class H(SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',8797),functools.partial(H,directory='/tmp/dm')).serve_forever,daemon=True).start()
ME=dict(email='alex@example.com',name='Alex',username='alex',dob='1985-02-01',age=41,health=True,ai=True,aiReady=True,step='ready',watch=False,history=True,owner=True);U='http://127.0.0.1:8797/'
errs=[];out=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    def page(w=390,s='light',extra={}):
        g=b.new_context(viewport=dict(width=w,height=844),color_scheme=s).new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.on('request',lambda r:'/api/' in r.url and errs.append(r.url));g.add_init_script("if(!localStorage['panafit.me']){localStorage['panafit.me']=%s;for(const [k,v] of Object.entries(%s))localStorage['fit.'+k]=JSON.stringify(v)}"%(json.dumps(json.dumps(ME)),json.dumps(extra)));return g
    def shot(g,n):
        g.wait_for_timeout(500);x=g.evaluate('[document.documentElement.scrollWidth,innerWidth]');x[0]>x[1] and errs.append(f'wide {n} {x}');f=f'/tmp/w-{n}.png';g.screenshot(path=f,full_page=True);out.append(f)
    g=page();g.goto(U+'#goals');g.wait_for_selector('text=Weight');g.click('a[href="#weight"]');g.wait_for_selector('text=Your BMI');shot(g,'nohi');g.fill('#height','180');g.click('button:text-is("Save")');g.wait_for_selector('text=In the healthy range');g.click('text=Set a goal')
    g.fill('#g-kg','55');g.click('text=Save goal');g.wait_for_selector('text=below the healthy range');g.wait_for_timeout(400);g.screenshot(path='/tmp/w-low.png');out.append('/tmp/w-low.png');g.fill('#g-kg','76');g.click('text=Save goal');g.wait_for_selector('text=kg to your goal');g.click('text=Log today');g.fill('#w-kg','78');g.fill('#w-day',str(__import__('datetime').date.today()+__import__('datetime').timedelta(2)));g.click('[role=dialog] button:has-text("Save")');g.wait_for_selector('text=That day is still to come');g.fill('#w-day',str(__import__('datetime').date.today()));g.fill('#w-kg','77,8');g.click('button:text-is("Save")');g.wait_for_selector('text=Today');shot(g,'full')
    print(g.inner_text('body')[:700]);g.click('li button >> nth=0');g.click('text=Remove this entry');g.wait_for_timeout(400);g.reload();g.wait_for_selector('text=Goal: 76.0');g.goto(U+'#goals');shot(g,'goals');g.goto(U+'#set-body');assert g.input_value('#height')=='180'
    from datetime import date,timedelta as D
    W=lambda f:[dict(date=(date.today()-D(28-i*4)).isoformat(),kg=round(f(i),1)) for i in range(8)]
    g=page(360,'dark',dict(height=180,weights=W(lambda i:95-i*.9),weightGoal=dict(kg=85,**{'from':95,'d':'2026-11-20'})));g.goto(U+'#weight');g.wait_for_selector('text=which is fast');shot(g,'fast')
    g=page(320,'light',dict(height=165,weights=W(lambda i:48-i*.02)));g.goto(U+'#weight');g.wait_for_selector('text=Below the healthy range');shot(g,'under')
    g=page(390,'light',dict(weights=[]));g.goto(U+'#weight');g.wait_for_selector('text=Add your first weight');shot(g,'empty')
print('errors',errs)
im=[Image.open(f).convert('RGB') for f in out];s=Image.new('RGB',(sum(i.width+10 for i in im),max(i.height for i in im)),'#888');x=0
for i in im:s.paste(i,(x,0));x+=i.width+10
s.save('/tmp/w1.png')
