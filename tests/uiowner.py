"""Password reset, invites, key and model in a real browser against the real server."""
import box,re
src=open(box.ROOT+'/tests/owner.py').read();a,b=src.split("try:\n",1);exec(a)
from playwright.sync_api import sync_playwright as SP
U=B.url;errs=[]
alex=join('alex',box.CODE);req('/api/admin/open',{'password':PW},alex);code=do('code',alias='Friends')[1]['codes'][0]['code'];who={w:join(w,code) for w in('dana','tom','maya')}
try:
  with SP() as p:
    br=p.chromium.launch()
    def page(ck='',w=390):
        c=br.new_context(viewport=dict(width=w,height=844));g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)))
        if ck:n_,v=ck.split('=',1);c.add_cookies([dict(name=n_,value=v,url=U)])
        return g
    d=page();d.goto(U+'/#login');d.fill('#email','dana@example.com');d.click('text=Forgot your password');d.wait_for_selector('text=Ask for a new password');d.wait_for_timeout(500);d.screenshot(path='/tmp/w1.png');d.click('button:has-text("Ask for a new password")');d.wait_for_selector('text=Your request is in');d.wait_for_timeout(500);d.screenshot(path='/tmp/w2.png')
    a=page(alex);a.goto(U+'/admin');a.click('text=Dana asks for a new password');a.wait_for_selector('table');a.click('tbody button:has-text("Dana")');a.click('button:has-text("Reset password")');a.wait_for_selector('text=Send this link to Dana');link=re.search(r'http\S+#reset-\S+',a.inner_text('[role=status]'))[0];print(link)
    d.goto('about:blank');d.goto(link);d.wait_for_selector('text=Choose a new password');print('code filled',d.input_value('#reset'),'hash',d.evaluate('location.hash'));d.fill('#email','dana@example.com');d.fill('#password','nine yellow kites');d.fill('#password2','nine yellow kite');d.click('button:has-text("Save and log in")');d.wait_for_selector('text=passwords are not the same');d.fill('#password2','nine yellow kites');d.wait_for_timeout(400);d.screenshot(path='/tmp/w3.png');d.click('button:has-text("Save and log in")');d.wait_for_selector('#cards');print('in')
    d.goto(U+'/#set-login');d.click('text=Change my password');d.wait_for_selector('#old');d.fill('#old','nine yellow kites');d.fill('#password','ten purple hats');d.click('button:text-is("Save")');d.wait_for_selector('text=a second time');d.fill('#password2','ten purple hats');d.click('button:text-is("Save")');d.wait_for_selector('text=Your password is changed')
    a.goto(U+'/admin#ai');a.reload();a.click('text=Connect a key');a.fill('#a-key',BAD);a.fill('#a-pw',PW);a.click('button:text-is("Connect")');a.wait_for_selector('text=does not accept');a.fill('#a-key',GOOD);a.click('button:text-is("Connect")');a.wait_for_selector('text=You connected it here');a.wait_for_timeout(400)
    a.click('text=Coach chat');a.click('text=Claude Opus 5.6');a.click('text=Use this model');a.wait_for_selector('text=cannot use that model');a.click('text=Claude Sonnet 6');assert a.locator('button:text-is("Use this model")').is_disabled();a.fill('#a-p0','3');a.fill('#a-p1','15');a.click('text=Use this model');a.wait_for_selector('text=Claude Sonnet 6: $3 read');print('model',view()['ai']['models'])
    a.goto(U+'/admin#stats');a.wait_for_selector('text=How far new people come');print(a.inner_text('main')[:300].replace('\n','|'))
    a.goto(U+'/admin#members');a.wait_for_selector('table');a.click('tbody button:has-text("Tom")');a.wait_for_timeout(300);a.keyboard.press('Escape');a.wait_for_timeout(500);print(errs)
finally:B.stop()
