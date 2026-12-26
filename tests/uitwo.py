"""The second login step on a phone: switch it on, log in with a code and with a recovery code, switch it off. No script but ours may run."""
import base64,hashlib,hmac,os,struct,time
from playwright.sync_api import sync_playwright
import box
B=box.Box(8818);U=B.url+'/';PW=box.PW;errs=[];os.makedirs('/tmp/u2',exist_ok=True)
def totp(s,shift=0):h=hmac.new(base64.b32decode(s),struct.pack('>Q',int(time.time())//30+shift),hashlib.sha1).digest();o=h[19]&15;return f'{(struct.unpack(">I",h[o:o+4])[0]&0x7fffffff)%10**6:06d}'
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page(viewport=dict(width=390,height=844));g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and 'Failed to load' not in m.text and errs.append(m.text))
    n=[0]
    def shot(k):g.wait_for_timeout(500);n[0]+=1;g.screenshot(path=f'/tmp/u2/{n[0]:02d}-{k}.png')
    g.goto(U);g.click('text=Create account');g.fill('#email',box.OWNER);g.fill('#again',box.OWNER);g.fill('#invite',box.CODE);g.click('text=Continue');g.fill('#password',PW);g.fill('#password2',PW);g.click('text=Read the terms of use');g.wait_for_selector('text=Not medical advice');shot('terms');g.click('button:has-text("Close")');g.wait_for_timeout(500);g.check('#policy');shot('accept');g.click('button:has-text("Create account")');g.wait_for_selector('#name')
    B.sql("update person set name='Alex',username='alex',dob='1985-02-01',profile_at=1,health_at=1,goal_at=1,plan_at=1,done_at=1")
    g.goto(U+'#set-login');g.reload();g.click('text=Switch it on');g.fill('#two-pw',PW);shot('password');g.click('text=Continue');g.wait_for_selector('#two-key');s=g.inner_text('#two-key').replace(' ','');shot('key');assert g.get_attribute('a:has-text("Open my authenticator app")','href').startswith('otpauth://')
    g.fill('#two-code','000001');g.click('[role=dialog] button:has-text("Switch it on")');g.wait_for_selector('[role=alert]');shot('wrong');g.fill('#two-code',totp(s));g.click('[role=dialog] button:has-text("Switch it on")');g.wait_for_selector('text=recovery codes');codes=g.locator('[role=dialog] li').all_inner_texts();shot('codes');g.click('text=I saved them');g.wait_for_selector('text=8 recovery codes left');shot('on')
    def out():g.goto(U+'#set-login');g.click('text=Sign out on all devices');g.wait_for_selector('text=Private beta')
    def pw():g.goto(U+'#login');g.fill('#email',box.OWNER);g.fill('#password',PW);g.click('button:has-text("Log in")');g.wait_for_selector('#code2')
    out();pw();shot('second');g.fill('#code2','12');g.click('button:has-text("Log in")');g.wait_for_selector('[role=alert]');g.fill('#code2',totp(s,1));g.click('button:has-text("Log in")');g.wait_for_selector('#cards')
    g.goto(U+'admin');g.fill('#a-pw',PW);g.click('button:text-is("Open")');g.wait_for_selector('text=Overview');assert g.locator('text=has no second step').count()==0;g.goto(U)
    out();pw();g.fill('#code2',codes[0]);g.click('button:has-text("Log in")');g.wait_for_selector('#cards');g.goto(U+'#set-login');g.wait_for_selector('text=7 recovery codes left')
    g.click('text=Change or switch off');g.fill('#two-pw',PW);g.click('button:has-text("Switch it off")');g.wait_for_selector('text=The second step is off');shot('off');g.click('text=Done');g.wait_for_selector('button:has-text("Switch it on")')
    g.goto(U+'admin');g.fill('#a-pw',PW);g.click('button:text-is("Open")');g.wait_for_selector('text=has no second step');shot('admin');g.goto(U+'#coach');g.wait_for_selector('text=The coach is an AI');shot('coach');g.goto(U+'privacy');shot('privacy');g.goto(U+'nothing');shot('404')
    # a script that somebody smuggled in does not run
    g.goto(U);g.evaluate("()=>{const s=document.createElement('script');s.textContent='window.bad=1';document.head.append(s);const i=document.createElement('img');i.src='x';i.setAttribute('onerror','window.bad=2');document.body.append(i)}");g.wait_for_timeout(500);assert g.evaluate('window.bad')is None
errs=[e for e in errs if 'Content Security Policy' not in e or 'bad' not in e and 'inline' not in e];print('uitwo','errors',errs)
if errs:print('FAIL')
