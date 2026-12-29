"""In a browser: joining without a code, the waiting list, a kept place, leaving the list, and the owner's pages for places and automatic emails."""
import os,re,time
from playwright.sync_api import sync_playwright
import box
B=box.Box(8830,MAX_PEOPLE='2');U=B.url+'/';PW=box.PW;errs=[];os.makedirs('/tmp/u6',exist_ok=True);n=[0]
def shot(g,k,full=True):g.wait_for_timeout(500);n[0]+=1;g.screenshot(path=f'/tmp/u6/{n[0]:02d}-{k}.png',full_page=full)
mails=lambda:[open(f).read() for f in re.findall(r'(?:Text|text): (\S+\.txt)',B.out())]
def fresh(c,k=1):
    for _ in range(80):
        if len(mails())>=c+k:time.sleep(.3);return ''.join(mails()[c:])
        time.sleep(.1)
    raise SystemExit('no email')
pin=lambda m:re.search(r'^(\d{6})$',m,re.M)[1]
with sync_playwright() as p:
    b=p.chromium.launch()
    def phone(w=390,**k):
        g=b.new_context(viewport=dict(width=w,height=844),**k).new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and 'Failed to load' not in m.text and errs.append(m.text));return g
    def mail(g,m,again=None):g.fill('#email',m);g.fill('#again',again or m)
    def finish(g):g.fill('#password',PW);g.fill('#password2',PW);g.check('#policy');g.click('button:has-text("Create account")');g.wait_for_selector('#name')
    g=phone();g.goto(U);g.click('text=Create account');mail(g,box.OWNER);g.fill('#invite',box.CODE);shot(g,'with-code');g.click('text=Continue');finish(g);B.sql("update person set name='Alex',username='alex',dob='1985-02-01',profile_at=1,health_at=1,goal_at=1,plan_at=1,done_at=1")
    g.goto(U+'admin#emails');g.fill('#a-pw',PW);g.click('button:text-is("Open")');g.wait_for_selector('text=Automatic emails');shot(g,'admin-emails-off');c=len(mails());g.click('button:has-text("Welcome")');g.frame_locator('iframe').locator('text=Hi Dana,').wait_for();shot(g,'admin-preview',False);g.click('text=Send me this one');g.wait_for_selector('text=The test is in your mailbox');assert 'Hi Alex,' in fresh(c);g.keyboard.press('Escape')
    g.click('text=as a test');g.wait_for_selector('text=13 tests are in your mailbox');g.goto(U+'admin#invites');g.wait_for_selector('text=Codes are needed while emails are off');g.goto(U+'admin#overview');g.click('[aria-label="Emails to members"]');g.wait_for_selector('text=Emails are on')
    g.goto(U+'admin#invites');g.wait_for_selector('text=Everybody can join without a code. 1 place is free');shot(g,'admin-places')
    # no code
    d=phone(color_scheme='dark');d.goto(U);shot(d,'welcome');d.click('text=Create account');d.wait_for_selector('#email');assert d.locator('#invite').count()==0;shot(d,'no-code');mail(d,'dana@example.com');c=len(mails());d.click('text=Continue');d.wait_for_selector('#pin');d.fill('#pin',pin(fresh(c)));d.click('button[type=submit]');finish(d)
    # full
    w=phone(320);w.goto(U+'#create');w.wait_for_selector('h1:has-text("The beta is full")');shot(w,'full');mail(w,'ben@example.com');c=len(mails());w.click('button:has-text("Join the waiting list")');w.wait_for_selector('#pin');shot(w,'full-code');w.fill('#pin','000000' if pin(fresh(c))!='000000' else '111111');w.click('button[type=submit]');w.wait_for_selector('text=not right');w.fill('#pin',pin(fresh(c)));w.click('button[type=submit]');w.wait_for_selector('text=You are number');shot(w,'on-list');t=fresh(c,2);off=re.search(r'(http\S+#wait-off-\w+)',t)[1]
    g.reload();g.wait_for_selector('text=ben@example.com');assert g.locator('text=Number 1, since').count()==1;shot(g,'admin-list')
    c=len(mails());g.goto(U+'admin#members');i=B.sql("select id from person where email='dana@example.com'")[0][0];g.evaluate("i=>fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({do:'delete',id:i,confirm:'dana@example.com'})}).then(r=>r.status)",i);link=re.search(r'(http\S+#place-\w+)',fresh(c,2))[1]
    x=phone();x.goto(link);x.wait_for_selector('text=Your place is ready');shot(x,'place');x.click('text=Create account');x.wait_for_selector('text=Use the address that was on the waiting list');mail(x,'max@example.com');x.click('text=Continue');x.wait_for_selector('text=No place is kept for this address');mail(x,'ben@example.com');c=len(mails());x.click('text=Continue');x.wait_for_selector('#pin');x.fill('#pin',pin(fresh(c)));x.click('button[type=submit]');finish(x);assert B.sql('select count(*) from wait')==[(0,)]
    y=phone();y.goto(off);y.wait_for_selector('text=Leave the waiting list?');y.click('button:has-text("Leave the list")');y.wait_for_selector('text=You are off the list');shot(y,'left')
    g.goto(U+'#profile');g.wait_for_selector('text=Your tracker');assert g.locator('text=Invite friends').count()==0
    # closed until Garmin has approved PanaFit: the page says why, people can wait, and everybody gets a place when it opens
    g.goto(U+'admin#overview');g.click('[aria-label="New accounts"]');g.wait_for_selector('text=New accounts are closed');v=phone();v.goto(U+'#create');v.wait_for_selector('h1:has-text("The beta is not open yet")');v.wait_for_selector('text=It opens as soon as Garmin has approved PanaFit');shot(v,'not-open');mail(v,'uli@example.com');c=len(mails());v.click('button:has-text("Join the waiting list")');v.wait_for_selector('#pin');v.fill('#pin',pin(fresh(c)));c=len(mails());v.click('button:has-text("Join the waiting list")');v.wait_for_selector('text=You are on the list');shot(v,'not-open-listed');m=fresh(c);assert 'on the waiting list for the beta' in m and 'full' not in m,m
    b.close()
print('uidoor errors',errs)
