"""The owner writes to members in a browser, a member asks for news, and stops it from the email."""
import os,re,time
from playwright.sync_api import sync_playwright
import box
B=box.Box(8827);U=B.url+'/';PW=box.PW;errs=[];os.makedirs('/tmp/u4',exist_ok=True);n=[0]
def shot(g,k,full=True):g.wait_for_timeout(500);n[0]+=1;g.screenshot(path=f'/tmp/u4/{n[0]:02d}-{k}.png',full_page=full)
mails=lambda k='(?:Text|text)':[open(f).read() for f in re.findall(k+r': (\S+)',B.out())]
def fresh(c):
    for _ in range(80):
        if len(mails())>c:time.sleep(.3);return mails()[-1]
        time.sleep(.1)
    raise SystemExit('no email')
with sync_playwright() as p:
    b=p.chromium.launch()
    def phone(w=390,**k):
        g=b.new_context(viewport=dict(width=w,height=844),**k).new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and 'Failed to load' not in m.text and errs.append(m.text));return g
    def join(g,mail,code,news=False):
        g.click('text=Create account');g.fill('#email',mail);g.fill('#again',mail);g.fill('#invite',code);c=len(mails());g.click('text=Continue');g.wait_for_selector('#pin,#password')
        if g.locator('#pin').count():g.fill('#pin',re.search(r'\b(\d{6})\b',fresh(c))[1]);g.click('button[type=submit]')
        g.fill('#password',PW);g.fill('#password2',PW);g.check('#policy')
        if news:assert not g.locator('label:has-text("Send me news") input').is_checked();shot(g,'join');g.check('label:has-text("Send me news") input')
        g.click('button:has-text("Create account")');g.wait_for_selector('#name')
    g=phone();g.goto(U);join(g,box.OWNER,box.CODE);B.sql("update person set name='Alex',username='alex',dob='1985-02-01',profile_at=1,health_at=1,goal_at=1,plan_at=1,done_at=1")
    g.goto(U+'admin#emails');g.fill('#a-pw',PW);g.click('button:text-is("Open")');g.wait_for_selector('text=Emails are off');g.goto(U+'admin#overview');g.click('[aria-label="Emails to members"]');g.wait_for_selector('text=Emails are on')
    g.goto(U+'admin#invites');g.click('text=Create code');g.wait_for_selector('text=0 joined');code=B.sql('select code from invite_code')[0][0]
    d=phone(color_scheme='dark');d.goto(U);join(d,'dana@example.com',code,news=True);B.sql("update person set name='Dana Smith',username='dana',dob='1985-02-01',profile_at=1,health_at=1,goal_at=1,plan_at=1,done_at=1 where email='dana@example.com'")
    g.goto(U+'admin#emails');g.reload();g.wait_for_selector('text=To every member (1 now)');shot(g,'empty');g.click('button:has-text("Send to 1")');g.wait_for_selector('text=Write a subject');g.click('text=What is new');g.wait_for_selector('text=To members who asked for news (1 now)');f=g.frame_locator('iframe');f.locator('text=Hi Dana,').wait_for();f.locator('a:has-text("Stop these emails")').wait_for();g.fill('#l-link','https://panafit.panalabs.xyz/');g.locator('iframe').scroll_into_view_if_needed();shot(g,'news',False)
    c=len(mails());g.click('text=Send me a test');g.wait_for_selector('text=The test is in your mailbox');assert fresh(c).startswith('Hi Alex,')
    c=len(mails());g.click('button:has-text("Send to 1")');shot(g,'sure',False);g.click('text=Send it now');g.wait_for_selector('text=Sent to 1 member');shot(g,'sent');t=fresh(c);link=re.search(r'Stop these emails: (\S+)',t)[1];open('/tmp/u4/news.html','w').write(mails('(?:HTML|Html|html)')[-1])
    w=phone(1100);w.goto(U);w.goto('file:///tmp/u4/news.html');shot(w,'email-wide');m=phone();m.goto('file:///tmp/u4/news.html');shot(m,'email-phone')
    d.goto(U+'#profile');d.reload();d.click('text=Important ones and news');d.wait_for_selector('text=News about PanaFit');shot(d,'settings')
    x=phone();x.goto(link);x.wait_for_selector('text=Stop news from PanaFit?');shot(x,'stop');x.click('text=Stop the news');x.wait_for_selector('text=You get no more news');assert B.sql("select count(*) from person where news_at is not null")==[(0,)]
    d.reload();assert d.locator('[role=switch][aria-label="News about PanaFit"]').get_attribute('aria-checked')=='false'
    g.goto(U+'admin#members');g.click('text=dana@example.com') if g.locator('text=dana@example.com').count() else g.click('text=@dana');g.click('text=Write an email');g.wait_for_selector('#l-id');assert g.locator('#l-id').input_value();g.fill('#l-subject','Your question');g.fill('#l-text','Thank you for your message. I looked at it.');c=len(mails());g.click('button:text-is("Send")');g.click('text=Send it now');g.wait_for_selector('text=Sent to 1 member');assert fresh(c).startswith('Hi Dana,');b.close()
print('uiletter errors',errs)
