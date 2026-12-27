import where
import os,sys,threading,functools
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
import shutil;os.makedirs('/tmp/dm',exist_ok=True);shutil.copy(where.DIST+'/index.html','/tmp/dm/');shutil.copy(where.WEB+'/sample.json','/tmp/dm/')
class H(SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',8797),functools.partial(H,directory='/tmp/dm')).serve_forever,daemon=True).start();errs=[]
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page(viewport=dict(width=390,height=844));g.on('pageerror',lambda e:errs.append(str(e)));g.on('request',lambda r:'/api/' in r.url and errs.append('REQUEST '+r.url))
    g.goto('http://127.0.0.1:8797/');g.click('text=Create account');g.fill('#email','a@b.co');g.fill('#again','a@b.co');g.fill('#invite','abcd2345');g.click('text=Continue');g.wait_for_selector('#pin');g.wait_for_timeout(500);g.screenshot(path='/tmp/dm/pin.png');g.fill('#pin','123456');g.click('button:text-is("Continue")');g.fill('#password','seven green boats');g.fill('#password2','seven green boats');g.check('#policy');g.click('button:has-text("Create account")');g.wait_for_selector('#name');g.fill('#name','Alex');g.fill('#day','1');g.fill('#month','2');g.fill('#year','1985');g.fill('#username','alex');g.click('text=Continue');g.wait_for_selector('text=your choice');g.click('text=Store and analyse');g.click('text=Use AI');g.click('text=Continue');g.fill('#b-cm','180');g.fill('#b-kg','85');g.click('text=Continue');g.click('text=Recover and sleep');g.click('text=Continue');g.click('text=Walk');g.click('text=Continue');g.wait_for_selector('text=first week');print(g.inner_text('body')[:300]);g.click('text=Looks good');g.wait_for_selector('text=Watches and bands');g.click('text=Open the app');g.wait_for_selector('#cards');g.screenshot(path='/tmp/dm/2.png',full_page=True)
    g.reload();g.wait_for_selector('#cards');g.goto('http://127.0.0.1:8797/#profile');g.wait_for_selector('text=Administration');g.click('text=What');g.wait_for_selector('text=You have version');g.screenshot(path='/tmp/dm/3.png',full_page=True)
    g.goto('http://127.0.0.1:8797/#set-privacy');g.click('text=Delete my account');g.fill('#confirm','alex');g.locator('[role=dialog] >> button:has-text("Delete my account")').click();g.wait_for_selector('text=Private beta');print('back to welcome',g.evaluate('localStorage.length'))
print('errors',errs)
