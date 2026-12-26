"""The open app notices that the server has a newer version, and shows the owner's message."""
import where
import box,json,re,time
from playwright.sync_api import sync_playwright as P
X=box.Box(8793);B=X.url+'/';PW=box.PW;NOW=json.load(open(where.WEB+'/src/lib/versions.json'));V=NOW[0]['version'];OLD=NOW[1]['version']
def before(r):   # the page as it was one version ago
    t=X.http('GET','/')[1].decode();i=t.index('[{version:"'+V+'"');j=t.index('{version:"'+OLD+'"');r.fulfill(body=t[:i+1]+t[j:],content_type='text/html')
try:
  with P() as p:
    b=p.chromium.launch();c=b.new_context(viewport=dict(width=390,height=844));g=c.new_page();g.route(B,before);g.goto(B)
    code=box.CODE
    api="(async([p,b])=>(await fetch(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})).json())"
    for q,o in(('/api/auth/join',dict(email='alex@example.com',invite=code,password=PW,policy=True,remember=True)),('/api/profile',dict(name='Alex',username='alex',day=1,month=2,year=1985)),('/api/consent',dict(health=True,ai=False)),('/api/onboard',dict(step='goal',goal='fit')),('/api/onboard',dict(step='plan')),('/api/onboard',dict(step='done'))):r=g.evaluate(api,[q,o])
    g.reload();g.wait_for_selector('#cards');g.wait_for_timeout(800);print('running',V,'open window',OLD,'banner before',g.locator('text=PanaFit was updated').count())
    g.unroute(B);g.evaluate("document.dispatchEvent(new Event('visibilitychange'))");time.sleep(1);print('after, reloaded or banner:',g.locator('text=PanaFit was updated').count())
    g.evaluate(api,['/api/admin/open',{'password':PW}]);g.evaluate(api,['/api/admin',{'do':'notice','value':'Closed on Sunday from 20:00'}]);g.evaluate("window.dispatchEvent(new Event('x'));document.dispatchEvent(new Event('visibilitychange'))");g.wait_for_timeout(2500);g.locator('button:text-is("Reload")').click() if g.locator('button:text-is("Reload")').count() else None;g.wait_for_timeout(1500);print('note after the update',g.locator('text='+NOW[0]['new'][0][:40]).count(),'version before not shown',g.locator('text='+NOW[1]['new'][0][:40]).count());g.screenshot(path='/tmp/note.png')
    if g.locator('button:text-is("Got it")').count():g.click('button:text-is("Got it")');g.wait_for_timeout(800);g.reload();g.wait_for_selector('#cards');g.wait_for_timeout(800);print('only once',g.locator('text='+NOW[0]['new'][0][:40]).count())
    print('message',g.locator('text=Closed on Sunday from 20:00').count());g.screenshot(path='/tmp/stale.png')
finally:X.stop()
