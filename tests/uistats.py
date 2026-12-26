"""A member's phone and the owner's page against the real server."""
import box,re
src=open(box.ROOT+'/tests/stats.py').read();a,b=src.split("try:\n",1);exec(a)
from playwright.sync_api import sync_playwright as SP
U=B.url;errs=[]
alex=join('alex',box.CODE);req('/api/admin/open',{'password':PW},alex);code=req('/api/admin',{'do':'code','uses':8},alex)[1]['codes'][0]['code'];who={w:join(w,code) for w in('dana','tom','maya')}
for w in who:
    for x in('goal','plan','done'):req('/api/onboard',{'step':x},who[w])
for x in('goal','plan','done'):req('/api/onboard',{'step':x},alex)
try:
  with SP() as p:
    b=p.chromium.launch()
    def page(ck):
        c=b.new_context(viewport=dict(width=390,height=844),accept_downloads=True);n_,v=ck.split('=',1);c.add_cookies([dict(name=n_,value=v,url=U)]);g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));return g
    g=page(who['dana']);g.goto(U+'/#today');g.wait_for_selector('#cards')
    for h in('coach','plan','stat-water','stat-ready','set-body','goals-edit','stat-hrv','today'):g.goto(U+'/#'+h);g.wait_for_timeout(250)
    g.evaluate("Object.defineProperty(document,'hidden',{get:()=>true});document.dispatchEvent(new Event('visibilitychange'))");g.wait_for_timeout(500);print({x['k']:x['n'] for x in S()['screens']})
    a=page(alex);a.goto(U+'/#today');a.wait_for_selector('#cards');a.evaluate("Object.defineProperty(document,'hidden',{get:()=>true});document.dispatchEvent(new Event('visibilitychange'))");a.wait_for_timeout(300)
    a.goto(U+'/admin#stats');a.wait_for_selector('text=How far new people come');a.screenshot(path='/tmp/s1.png',full_page=True)
    a.click('button:text-is("Usage")');a.wait_for_selector('text=What gets used');print(a.inner_text('main').split('What gets used')[1][:160].replace('\n','|'));a.click('button:text-is("AI")');a.click('button:text-is("Server")');a.wait_for_selector('text=Requests');a.click('button:text-is("90 days")');a.wait_for_timeout(400)
    with a.expect_download() as d:a.click('text=Download these numbers')
    print(d.value.suggested_filename,open(d.value.path()).read()[:120]);a.click('nav >> text=Members');a.click('tbody button:has-text("Dana")');a.wait_for_selector('text=1 of the last 30 days');print('errors',errs)
finally:B.stop()
