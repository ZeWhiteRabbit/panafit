import where
import json,threading,functools,shutil,re
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
shutil.copy(where.DIST+'/index.html','/tmp/dm/')
class H(SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',8797),functools.partial(H,directory='/tmp/dm')).serve_forever,daemon=True).start()
ME=dict(email='alex@example.com',name='Alex Panasenko',username='alexp',dob='1985-02-01',age=41,health=True,ai=True,aiWeight=False,aiReady=True,step='ready',watch=False,history=True,owner=True);U='http://127.0.0.1:8797/'
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page(viewport=dict(width=390,height=844));g.on('pageerror',lambda e:print('ERR',e))
    g.add_init_script("window.__p=[];window.claude={use:async()=>async(q)=>{window.__p.push(q);return {text:'ok'}}};if(!localStorage['panafit.me']){localStorage['panafit.me']=%s;localStorage['fit.height']='180';localStorage['fit.goals']=JSON.stringify({int:150,water:2500});localStorage['fit.weightGoal']=JSON.stringify({kg:76,from:82,d:'2026-01-02'})}"%json.dumps(json.dumps(ME)))
    def coach():
        g.goto(U+'#coach');g.wait_for_selector('#ask');n=g.evaluate('__p.length');g.fill('#ask','How am I doing?');g.click('text=Send');g.wait_for_function(f'__p.length>{n}');return g.evaluate('__p.at(-1)')
    def plan():
        g.goto(U+'#build');g.wait_for_selector('#want');n=g.evaluate('__p.length');g.fill('#want','Swim 2 km');g.click('text=Write my draft');g.wait_for_function(f'__p.length>{n}');return g.evaluate('__p.at(-1)')
    a,c=coach(),plan();bad=lambda t:[x for x in ('Alex','alexp','example.com','"age"','41','height','180','1985','bodyWeight','"date"','Limassol','alcohol','affeine','Water','icotine','igarette','ealth Score','healthScore') if x in t]
    print('off',bad(a),bad(c))
    g.goto(U+'#weight');g.wait_for_selector('text=not sent to the AI coach');g.goto(U+'#set-coach');g.click('[aria-label="Let the coach use my weight goal"]');g.wait_for_timeout(500);g.locator('text=Use AI for coaching').scroll_into_view_if_needed();g.screenshot(path='/tmp/an1.png')
    g.goto(U+'#weight');g.wait_for_selector('text=uses it without your name')
    a,c=coach(),plan();print('on',bad(a),bad(c),re.search(r'"bodyWeight":\{[^}]*\}',a)[0],re.search(r'"bodyWeight":\{[^}]*\}',c)[0],"do not support further loss" in a)
    print(a[a.index('DATA:'):][:1500])
    g.goto(U+'#set-coach');g.click('[aria-label="Use AI for coaching"]');g.wait_for_timeout(500);print('switch hidden when AI off',g.locator('text=Let the coach use my weight goal').count()==0)
