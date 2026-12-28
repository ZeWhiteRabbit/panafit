"""Somebody chooses their tracker and connects it, in a browser, with a made-up Google."""
import os,time
from playwright.sync_api import sync_playwright
import box,google,logins
B=box.Box(8828,**google.ENV,**logins.ENV);U=B.url+'/';errs=[];os.makedirs('/tmp/u5',exist_ok=True);n=[0]
def shot(g,k,full=True):g.wait_for_timeout(500);n[0]+=1;g.screenshot(path=f'/tmp/u5/{n[0]:02d}-{k}.png',full_page=full)
DONE="name='%s',username='%s',dob='1985-02-01',profile_at=1,health_at=1,goal_at=1,plan_at=1"
with sync_playwright() as p:
    b=p.chromium.launch()
    def phone(w=390,**k):
        g=b.new_context(viewport=dict(width=w,height=844),**k).new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:m.type=='error' and 'Failed to load' not in m.text and errs.append(m.text));return g
    def join(g,mail,code):
        g.goto(U);g.click('text=Create account');g.fill('#email',mail);g.fill('#again',mail);g.fill('#invite',code);g.click('text=Continue');g.fill('#password',box.PW);g.fill('#password2',box.PW);g.check('#policy');g.click('button:has-text("Create account")');g.wait_for_selector('#name')
    g=phone();join(g,box.OWNER,box.CODE);B.sql("update person set done_at=1,"+DONE%('Alex','alex'))
    g.goto(U+'#tracker');g.reload();g.wait_for_selector('button:has-text("Garmin")');assert g.locator('ul[aria-label=Trackers] button').count()==5 and g.locator('text=Waits for approval').count()==0;shot(g,'closed');g.click('button:has-text("Garmin")');g.wait_for_selector('#tracker-key');shot(g,'garmin')
    g.goto(U+'admin#invites');g.fill('#a-pw',box.PW);g.click('button:text-is("Open")');g.click('text=Create code');g.wait_for_selector('text=0 joined');code=B.sql('select code from invite_code')[0][0]
    g.goto(U+'admin#overview');g.click('[aria-label="Fitbit and Galaxy"]');g.wait_for_selector('text=Open for everybody');shot(g,'admin')
    for i in('Polar','Withings'):g.click(f'[aria-label="{i}"]');g.wait_for_selector(f'text={i}: open')
    # during the setup
    d=phone(color_scheme='dark');join(d,'dana@example.com',code);B.sql("update person set "+DONE%('Dana','dana')+" where email='dana@example.com'")
    d.reload();d.wait_for_selector('h1:has-text("Connect your tracker")');shot(d,'setup');d.click('button:has-text("Galaxy")');d.wait_for_selector('text=free Google Health app, so');shot(d,'galaxy')
    d.click('button:has-text("Fitbit")');d.wait_for_selector('h2:has-text("Fitbit or Pixel Watch")');shot(d,'fitbit');d.click('text=Log in with Google');d.click('#no');d.wait_for_selector('text=you said no');assert d.url.endswith('#watch'),d.url;shot(d,'no')
    google.G['scope']=google.ALL[:2];d.click('button:has-text("Fitbit")');d.click('text=Log in with Google');d.click('#yes');d.wait_for_selector('text=not everything was allowed');d.wait_for_selector('text=Fitbit is connected');shot(d,'part');google.G['scope']=google.ALL
    d.click('button:has-text("Open the app")');d.wait_for_selector('#cards');d.wait_for_timeout(1500);d.goto(U+'#tracker');d.wait_for_selector('text=Last checked',timeout=60000);shot(d,'connected')
    d.goto(U+'#today');d.reload();d.wait_for_selector('text=With data from Fitbit');shot(d,'today');d.goto(U+'#settings');d.goto(U+'#profile');d.wait_for_selector('text=Fitbit is connected')
    google.fresh.clear();B.restart();B.door(who=B.sql("select id from person where username='dana'")[0][0],sql="update link set j=json_set(j,'$.last',json_extract(j,'$.last')-4000)");d.goto(U+'#tracker');d.reload();d.wait_for_selector('text=/Sync now|no longer lets PanaFit read/');d.wait_for_timeout(1500);d.locator('text=Sync now').count() and d.click('text=Sync now');d.wait_for_selector('text=no longer lets PanaFit read',timeout=30000);shot(d,'again');assert d.locator('text=Log in with Google').count()==1
    d.click('text=Log in with Google');d.click('#yes');d.wait_for_selector('text=Fitbit is connected');d.click('text=Disconnect');d.wait_for_selector('text=gives its access back to Google');shot(d,'off');d.click('button:text-is("Disconnect")');d.wait_for_selector('button:has-text("Galaxy")')
    d.click('button:has-text("Polar")');d.wait_for_selector('text=Polar Flow app');shot(d,'polar');d.click('text=Log in with Polar');d.click('#yes');d.wait_for_selector('text=Polar is connected');d.click('text=Disconnect');d.click('button:text-is("Disconnect")')
    d.wait_for_selector('button:has-text("Withings")');d.click('button:has-text("Withings")');d.wait_for_selector('text=does not allow its data to go to an AI');shot(d,'withings');d.click('text=Log in with Withings');d.click('#yes');d.wait_for_selector('text=Withings is connected');d.goto(U+'#set-coach');d.wait_for_selector('text=nothing is sent, whatever');shot(d,'ai-shut');d.goto(U+'#coach');d.reload();d.wait_for_selector('text=coach is off for you');shot(d,'coach')
    x=phone();x.goto(U+'#tracker-no-login');x.wait_for_selector('text=Create account')

print('uitracker errors',errs);B.stop()
