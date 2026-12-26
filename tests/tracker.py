"""A connected Garmin, against a stand-in that answers like Garmin's Personal API: https://developer.garmin.com/gc-developer-program/personal/swagger-docs/"""
import box
import base64,datetime as dt,http.client,json,re,threading,time,urllib.parse as U
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
KEY='gk_made-up_1234567890';T0=dt.date.today();START=T0-dt.timedelta(200);G=dict(key=KEY,mode='',tokens=0,until=86400,steps={},bad=set(),slow=0);calls=[];I=dt.date.fromisoformat
def jwt():
    G['tokens']+=1;e=lambda o:base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=');return e({'alg':'x'})+'.'+e({'exp':int(time.time()+G['until']),'n':G['tokens']})+'.sig'
class H(BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def out(s,code,o=None):
        b=b'' if o is None else o.encode() if isinstance(o,str) else json.dumps(o).encode();s.send_response(code);s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
    def do_POST(s):
        if G['mode']:return s.out(int(G['mode']))
        if s.path!='/personalapitoken-service/personal-api/personal-api-key/token' or s.headers['Authorization']!='ApiKey '+G['key']:return s.out(401,{'error':'x'})
        s.out(200,jwt())
    def do_GET(s):
        u=U.urlsplit(s.path);q=dict(U.parse_qsl(u.query));calls.append(s.path);time.sleep(G['slow'])
        if G['mode']:return s.out(int(G['mode']))
        t=(s.headers['Authorization'] or '').removeprefix('Bearer ')
        if t.count('.')!=2 or t in G['bad']:return s.out(401)
        G['last']=t;m=re.findall(r'\d{4}-\d\d-\d\d',s.path);a,b=I(m[0]),I(m[1]);n=(b-a).days+1;assert n<=31,'range too long';D=[a+dt.timedelta(i) for i in range(n) if START<=a+dt.timedelta(i)<=T0]
        if 'dailysummaries' in u.path:return s.out(200,{'data':[{'calendarDate':str(d),'movement':{'steps':{'value':G['steps'].get(str(d),5000+d.day),'goal':9000}},'calories':{'burnedActive':400,'burnedResting':1700},'heartRate':{'restingValue':52},'intensityMinutes':{'moderate':10,'vigorous':5},'stress':{'avgLevel':-1 if d.day==3 else 30},'bodyBattery':{'latestValue':44,'maxValue':91}} for d in D]})
        if 'dailySleepSummaries' in u.path:return s.out(200,[{'calendarDate':str(d),'sleepTimeSeconds':27000,'deepSleepSeconds':5400} for d in D])
        if '/hrv/daily/' in u.path:return s.out(200,{'hrvSummaries':[{'calendarDate':str(d),'lastNightAvg':50} for d in D]}) if D else s.out(204)
        if '/weight/range/' in u.path:return s.out(200,{'dailyWeightSummaries':[{'summaryDate':str(d),'latestWeight':{'weight':78400.0}} for d in D if d.day%10==0]})
        if 'search/activities' in u.path:
            l=[{'activityId':10**10+d.toordinal(),'activityName':'Limassol Running','startTimeLocal':f'{d} 07:10:05','activityType':{'typeKey':'running'},'duration':1830.5,'distance':5012.3,'averageHR':141.0,'maxHR':166.0,'calories':350.0} for d in reversed(D) if d.weekday() in(1,5)]
            l+=[{**x,'activityId':x['activityId']+5,'parentId':x['activityId']} for x in l[:1]];k=int(q['start']);return s.out(200,l[k:k+int(q['limit'])])
        s.out(404)
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',9931),H).serve_forever,daemon=True).start()
B=box.Box(8815,GARMIN_BASE='http://127.0.0.1:9931');ok=[0,0]
def T(name,cond,info=''):
    ok[not cond]+=1
    if not cond:print('FAIL',name,str(info)[:400])
class P:
    def __init__(s,mail,inv,user,ip):
        s.c='';s.ip=ip;s('/api/auth/join',dict(email=mail,invite=inv,password=box.PW,policy=True,remember=True));s('/api/profile',dict(name=user,username=user,day=1,month=2,year=1985));s('/api/consent',dict(health=True,ai=False));s('/api/onboard',dict(step='goal',goal='fit'));s('/api/onboard',dict(step='plan'));s('/api/onboard',dict(step='done'));s.id=B.sql('select id from person where email=?',mail)[0][0]
    def __call__(s,p,b=None):
        h={'X-Test-IP':s.ip,'Cookie':s.c}
        if b is not None:h.update({'Origin':B.url,'Content-Type':'application/json'})
        c,t,r=B.http('GET' if b is None else 'POST',p,None if b is None else json.dumps(b),h);k=r.getheader('Set-Cookie');s.c=k.split(';')[0] if k else s.c;return c,json.loads(t)
    def link(s):return s('/api/tracker')[1]['link']
    def until(s,f,sec=90):
        for _ in range(sec*4):
            l=s.link()
            if f(l):return l
            time.sleep(.25)
        return l
    def days(s):return {d['date']:d for d in s('/api/data')[1]['days']}
a=P('alex@example.com',box.CODE,'alex','10.1.0.1');a('/api/admin/open',{'password':box.PW});code=a('/api/admin',{'do':'code','alias':'x','label':'x','uses':1})[1];code=(code.get('codes') or [{}])[0].get('code');d=P('dana@example.com',code,'dana','10.1.0.2')
try:
    T('nothing connected',a.link() is None and a('/api/me')[1]['me']['watch'] is False)
    T('members cannot use a personal key',d('/api/tracker',dict(service='garmin',key=KEY))[0]==403 and d.link() is None)
    r=a('/api/tracker',dict(service='garmin',key='gk_wrong-key-123'));T('a wrong key is refused at once',r[0]==400 and 'does not accept' in r[1]['error'] and a.link() is None,r)
    T('nonsense is refused',a('/api/tracker',dict(service='garmin',key='a b'))[0]==400 and a('/api/tracker',dict(service='other',key=KEY))[0]==400)
    G['mode']='503';r=a('/api/tracker',dict(service='garmin',key=KEY));T('Garmin is down while connecting',r[0]==503 and a.link() is None,r);G['mode']=''
    a('/api/sleep',{'date':str(T0),'hours':6})
    r=a('/api/tracker',dict(service='garmin',key='  '+KEY+'\n'));T('connected',r[0]==200 and r[1]['me']['watch'] and r[1]['me']['tracker']=='garmin' and r[1]['link']['service']=='garmin',r)
    l=a.until(lambda l:l['done']);T('the whole history came',l['done'] and not l['bad'] and l['last']>0,l);D=a.days();have=[k for k,v in D.items() if 'steps' in v]
    T('every day since the watch was new',len(have)==201 and min(have)==str(START),(len(have),min(have or ['-'])))
    y=D[str(T0-dt.timedelta(1))];T('a day, in the right units',y.get('sleep')==7.5 and y.get('deep')==.2 and y.get('hrv')==50 and y.get('rhr')==52 and y.get('act')==400 and y.get('battery')==44 and y.get('bmax')==91 and y.get('mod')==10,y)
    T('no stress number is no number',all('stress' not in v for k,v in D.items() if k.endswith('-03')))
    T('a night typed in by hand wins',D[str(T0)].get('sleep')==6 and 'deep' not in D[str(T0)] and D[str(T0)].get('hrv')==50,D[str(T0)])
    x=a('/api/data')[1];T('workouts, each once',len(x['acts'])==sum((START+dt.timedelta(i)).weekday() in(1,5) for i in range(201)) and x['acts'][0]['type']=='running' and x['acts'][0]['km']==5.01 and abs(x['acts'][0]['min']-30.5083)<.01 and x['acts'][0]['date'].endswith('T07:10:05'),(len(x['acts']),x['acts'][:1]))
    T('weights in kilograms',x['weights'] and all(w['kg']==78.4 for w in x['weights']),x['weights'][:2]);T('few requests',len(calls)<80,len(calls))
    a.until(lambda l:not l['busy']);time.sleep(1);n=B.sql('select history_at from person where id=?',a.id);T('the first insights follow',n[0][0] is not None)
    # nothing gives the key away
    everything=json.dumps([a('/api/data')[1],a('/api/export')[1] if a('/api/export')[0]==200 else '',a('/api/admin')[1],a.link()]);st=B.sql('select access,j from link',who=a.id)[0]
    T('the key is encrypted and shown nowhere',KEY not in everything and KEY not in st[0] and KEY not in str(B.sql('select * from journal')) and KEY not in B.out() and base64.b64encode(KEY.encode()).decode()[:12] not in st[0])
    x=a('/api/export')[1];T('the export says which tracker',x.get('tracker')=='garmin' and x.get('dataFrom')==['Garmin'] and 'from' not in x['settings']);T('the app knows whose data it shows',a('/api/data')[1]['from']==['Garmin'] and d('/api/data')[1]['from']==[])
    # later syncs
    s0=a('/api/data')[1]['synced'];age=lambda:B.door(who=a.id,sql="update link set j=json_set(j,'$.last',json_extract(j,'$.last')-4000)");age();time.sleep(1.1);k=len(calls);a('/api/fresh');a.until(lambda l:l['last']>time.time()-60);T('opening the app looks for new data',len(calls)>k);T('nothing new is not called new',a('/api/data')[1]['synced']==s0)
    G['steps'][str(T0)]=12345;G['steps'][str(T0-dt.timedelta(1))]=9999;age();a('/api/tracker',{'sync':True});a.until(lambda l:l['last']>time.time()-60 and not l['busy']);D=a.days();T('corrections arrive',D[str(T0)]['steps']==12345 and D[str(T0-dt.timedelta(1))]['steps']==9999 and D[str(T0)]['sleep']==6,D[str(T0)]);T('and count as new',a('/api/data')[1]['synced']>s0)
    T('asking all the time does nothing',(lambda k:(a('/api/tracker',{'sync':True}),time.sleep(.8),len(calls)==k)[-1])(len(calls)))
    G['bad'].add(G['last']);n=G['tokens'];age();a('/api/fresh');l=a.until(lambda l:l['last']>time.time()-60);T('an old token is replaced',G['tokens']==n+1 and not l['bad'],(n,G['tokens'],l))
    G['mode']='429';age();a('/api/tracker',{'sync':True});l=a.until(lambda l:l['tries']==1);T('too many requests: wait, no alarm',l['tries']==1 and not l['bad'] and l['next']>time.time()+200 and not a('/api/me')[1]['me']['trackerBad'],l);k=len(calls);a('/api/fresh');time.sleep(.8);T('and really wait',len(calls)==k);G['mode']=''
    B.door(who=a.id,sql="update link set j=json_set(j,'$.next',0)");G['key']='gk_new-key-abcdefgh';G['bad'].add(G['last']);a('/api/fresh');l=a.until(lambda l:l['bad']);T('an expired key is said',l['bad'] and a('/api/me')[1]['me']['trackerBad'],l);T('the data stays',len([1 for v in a.days().values() if 'steps' in v])==201)
    k=len(calls);a('/api/fresh');a('/api/tracker',{'sync':True});time.sleep(.8);T('no more tries with a dead key',len(calls)==k)
    a('/api/tracker',dict(service='garmin',key=G['key']));l=a.until(lambda l:l['last']>time.time()-30 and not l['busy']);T('a new key goes on where the old one stopped',l['done'] and not l['bad'] and not a('/api/me')[1]['me']['trackerBad'] and len(calls)-k<12,(l,len(calls)-k))
    # the alarm finishes a history on its own
    B.door(who=a.id,sql="update link set j=json_set(j,'$.done',json('false'),'$.back',?)",args=[str(T0-dt.timedelta(60))]);B.door(who=a.id,sql="delete from day where d<?",args=[str(T0-dt.timedelta(60))]);B.restart();l=a.until(lambda l:l['done'],40);T('a restart does not lose the rest of the history',l['done'] and len([1 for v in a.days().values() if 'steps' in v])==201,l)
    r=a('/api/tracker',{'off':True});T('disconnected',r[1]['link'] is None and not r[1]['me']['watch'] and B.sql('select count(*) from link',who=a.id)[0][0]==0 and len([1 for v in a.days().values() if 'steps' in v])==201,r)
    # permission taken back in the middle of a long history
    G['slow']=.15;a('/api/tracker',dict(service='garmin',key=G['key']));time.sleep(1.2);r=a('/api/consent',{'health':False});T('permission taken back',r[0]==200 and not r[1]['me']['watch'],r);time.sleep(2);T('nothing is written afterwards',B.sql("select count(*) from sqlite_master where name in('day','link')",who=a.id)[0][0]==0 or B.sql('select (select count(*) from day)+(select count(*) from link)',who=a.id)[0][0]==0);G['slow']=0
    j=str(B.sql("select line from journal where line like 'tracker%' or level='ERROR'"));T('the log says what happened, without health data','tracker connected' in j and '12345' not in j and 'TypeError' not in j,j)
finally:
    print('passed',ok[0],'failed',ok[1]);B.stop()
