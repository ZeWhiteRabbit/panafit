"""A member makes an invite on a phone, copies the link, a friend opens it and joins, and the owner sees it."""
import os
from playwright.sync_api import sync_playwright
import box
B=box.Box(8824);U=B.url+'/';PW=box.PW;errs=[];os.makedirs('/tmp/u3',exist_ok=True);n=[0]
def shot(g,k):g.wait_for_timeout(500);n[0]+=1;g.screenshot(path=f'/tmp/u3/{n[0]:02d}-{k}.png',full_page=True)
with sync_playwright() as p:
    b=p.chromium.launch()
    def phone(**k):
        c=b.new_context(viewport=dict(width=390,height=844),permissions=['clipboard-read','clipboard-write'],**k);g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and 'Failed to load' not in m.text and errs.append(m.text));return g
    def join(g,mail,code=None):
        g.click('text=Create account');g.fill('#email',mail);g.fill('#again',mail)
        if code:g.fill('#invite',code)
        g.click('text=Continue');g.fill('#password',PW);g.fill('#password2',PW);g.check('#policy');g.click('button:has-text("Create account")');g.wait_for_selector('#name')
    g=phone();g.goto(U);join(g,box.OWNER,box.CODE);B.sql("update person set name='Alex',username='alex',dob='1985-02-01',profile_at=1,health_at=1,goal_at=1,plan_at=1,done_at=1")
    g.goto(U+'#plan');g.reload();g.wait_for_selector('text=Starter plan');past=g.evaluate("(()=>{const n=(new Date().getDay()+6)%7;return [...document.querySelectorAll('[aria-label^=\"Open \"]')].filter(b=>['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].findIndex(d=>b.getAttribute('aria-label').endsWith(d))<n).length})()");assert past==0,past;shot(g,'starter');g.click('[aria-label="Next week"]');g.wait_for_function("document.querySelectorAll('[aria-label^=\"Open \"]').length>=3")
    g.goto(U+'#settings');g.reload();g.goto(U+'#profile');g.click('text=3 invites left');g.wait_for_selector('text=of 3 invites left');shot(g,'none')
    g.click('text=Create an invite link');g.wait_for_selector('text=Ready to send');shot(g,'one');g.click('text=Copy link');g.wait_for_selector('text=Link copied');link=g.evaluate('navigator.clipboard.readText()');assert link.startswith(U+'#invite-') and len(link.split('-',1)[1])==9,link
    f=phone(color_scheme='dark');f.goto(link);f.wait_for_selector('text=You are invited');shot(f,'friend');f.click('text=Create account');assert f.input_value('#invite')==link.split('-',1)[1];f.go_back();join(f,'dana@example.com')
    g.reload();g.wait_for_selector('text=Used');assert g.locator('text=Ready to send').count()==0;shot(g,'used')
    g.click('text=Create an invite link');g.click('text=Cancel this invite');shot(g,'cancel');g.click('[role=dialog] button:has-text("Cancel the invite")');g.wait_for_selector('text=The invite is cancelled');g.click('text=Create an invite link');g.wait_for_selector('text=Ready to send')
    x=phone();x.goto(link);x.click('text=Create account');x.fill('#email','leo@');x.fill('#again','leo@');x.wait_for_timeout(200);assert x.locator('text=Both are the same').count()==0;x.fill('#email','leo@example.com');x.fill('#again','leo@example.com');x.click('text=Continue');x.wait_for_selector('text=already used');shot(x,'second')
    g.goto(U+'admin');g.fill('#a-pw',PW);g.click('button:text-is("Open")');g.wait_for_selector('text=Overview');g.goto(U+'admin#invites');g.wait_for_selector('text=dana@example.com joined');shot(g,'admin');g.select_option('#i-guests','0');g.wait_for_selector('text=Members cannot invite');g.select_option('#i-guests','5')
    g.goto(U+'admin#members');g.wait_for_selector('td:has-text("Invited by @alex")');b.close()
print('uiinvite errors',errs)
