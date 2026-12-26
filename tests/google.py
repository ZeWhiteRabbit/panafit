"""Fitbit and Galaxy, against a stand-in that answers like Google: https://developers.google.com/health/reference/rest"""
import box
import base64,datetime as dt,hashlib,json,re,threading,time,urllib.parse as U
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
S='https://www.googleapis.com/auth/googlehealth.';ALL=[S+x+'.readonly' for x in('activity_and_fitness','health_metrics_and_measurements','sleep')]
T0=dt.date.today();START=T0-dt.timedelta(100);G=dict(mode='',scope=ALL,no=set(),n=0,linked=True,secret='shh-made-up');codes={};fresh={};revoked=[];calls=[];bad=set()
D=lambda d:dict(year=d.year,month=d.month,day=d.day);C=lambda d,h=0,m=0:dict(date=D(d),time=dict(hours=h,minutes=m) if h or m else {})
class H(BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def out(s,code,o=None):
        b=json.dumps(o or {}).encode();s.send_response(code);s.send_header('Content-Type','application/json');s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
    def no(s,code,why):s.out(code,dict(error=dict(code=code,status=why,message='secret-detail')))
    def do_POST(s):
        t=s.rfile.read(int(s.headers['Content-Length'] or 0)).decode()
        if G['mode']:return s.no(int(G['mode']),'UNAVAILABLE')
        if s.path=='/token':
            f=dict(U.parse_qsl(t))
            if f.get('client_id')!='id-made-up' or f.get('client_secret')!=G['secret']:return s.out(401,dict(error='invalid_client'))
            if f['grant_type']=='refresh_token':
                if f['refresh_token'] not in fresh:return s.out(400,dict(error='invalid_grant'))
            else:
                c=codes.pop(f['code'],None)
                if not c or c['redirect_uri']!=f['redirect_uri'] or base64.urlsafe_b64encode(hashlib.sha256(f['code_verifier'].encode()).digest()).decode().rstrip('=')!=c['code_challenge']:return s.out(400,dict(error='invalid_grant'))
            G['n']+=1;a=f'ya29.{G["n"]}';o=dict(access_token=a,expires_in=3599,token_type='Bearer');r=f.get('refresh_token')
            if not r:r=o['refresh_token']=f'1//made-up-refresh-{G["n"]}';o['scope']=' '.join(G['scope'])
            fresh.setdefault(r,set()).add(a);return s.out(200,o)
        if s.path=='/revoke':r=dict(U.parse_qsl(t))['token'];revoked.append(r);fresh.pop(r,None);return s.out(200)
        s.api(json.loads(t))
    def do_GET(s):
        if G['mode']:return s.no(int(G['mode']),'UNAVAILABLE')
        if s.path.startswith('/auth?'):                              # the page where somebody says yes or no
            q=dict(U.parse_qsl(U.urlsplit(s.path).query));c=f'4/page-{time.time()}';codes[c]=q;to=lambda **x:q['redirect_uri']+'?'+U.urlencode(dict(state=q['state'],**x))
            b=f'<h1>Made-up Google</h1><a id=yes href="{to(code=c)}">Allow</a> <a id=no href="{to(error="access_denied")}">Cancel</a>'.encode();s.send_response(200);s.send_header('Content-Type','text/html');s.send_header('Content-Length',str(len(b)));s.end_headers();return s.wfile.write(b)
        s.api(None)
    def api(s,j):
        u=U.urlsplit(s.path);q=dict(U.parse_qsl(u.query));m=re.fullmatch(r'/v4/users/me/dataTypes/([a-z-]+)/dataPoints:(\w+)',u.path);k,how=m.groups();a=(s.headers['Authorization'] or '').removeprefix('Bearer ')
        if a in bad or not any(a in x for x in fresh.values()):return s.no(401,'UNAUTHENTICATED')
        if not G['linked']:return s.no(403,'PERMISSION_DENIED')
        if k in G['no']:return s.no(403,'PERMISSION_DENIED')
        calls.append((k,how,j or q))
        if how=='dailyRollUp':
            assert s.command=='POST';f=lambda c:dt.date(**c['date']);A,B=f(j['range']['start']),f(j['range']['end']);assert (B-A).days<=14,'range too long'
        else:
            field,A,B=re.fullmatch(r'([a-z_.]+) >= "(\d{4}-\d\d-\d\d)" AND \1 < "(\d{4}-\d\d-\d\d)"',q['filter']).groups();A,B=dt.date.fromisoformat(A),dt.date.fromisoformat(B)
            assert field=={'daily-resting-heart-rate':'daily_resting_heart_rate.date','daily-heart-rate-variability':'daily_heart_rate_variability.date','sleep':'sleep.interval.civil_end_time','weight':'weight.sample_time.civil_time','exercise':'exercise.interval.civil_start_time'}[k],field
        fam=(j or q).get('dataSourceFamily','').rsplit('/',1)[-1];L=[A+dt.timedelta(i) for i in range((B-A).days) if START<=A+dt.timedelta(i)<=T0];galaxy=fam=='all-sources'
        roll=lambda name,v:s.out(200,dict(rollupDataPoints=[{'civilStartTime':C(d),'civilEndTime':C(d+dt.timedelta(1)),**({name:v(d)} if d.day!=5 else {})} for d in L]))
        rec=lambda l,size:s.out(200,dict(dataPoints=l[int(q.get('pageToken') or 0):][:size],**({'nextPageToken':str(int(q.get('pageToken') or 0)+size)} if len(l)>int(q.get('pageToken') or 0)+size else {})))
        if k=='steps':return roll('steps',lambda d:dict(countSum=str(6000+d.day)))
        if k=='active-minutes':return roll('activeMinutes',lambda d:dict(activeMinutesRollupByActivityLevel=[dict(activityLevel='LIGHT',activeMinutesSum='90'),dict(activityLevel='MODERATE',activeMinutesSum='20'),dict(activityLevel='VIGOROUS',activeMinutesSum='7')]))
        if k=='active-energy-burned':return roll('activeEnergyBurned',lambda d:dict(kcalSum=450.5))
        if k=='total-calories':return roll('totalCalories',lambda d:dict(kcalSum=2200.5))
        if k=='daily-resting-heart-rate':return rec([] if galaxy else [dict(dailyRestingHeartRate=dict(date=D(d),beatsPerMinute='54')) for d in L],1440)
        if k=='daily-heart-rate-variability':return rec([] if galaxy else [dict(dailyHeartRateVariability=dict(date=D(d),averageHeartRateVariabilityMilliseconds=0 if d.day==7 else 41.25)) for d in L],1440)
        if k=='weight':return rec([dict(weight=dict(weightGrams=81250,sampleTime=dict(civilTime=C(d,7,5),physicalTime='x'))) for d in L if d.day%10==0],1440)
        iso=lambda d,h,mi=0:f'{d}T{h:02}:{mi:02}:00Z'
        if k=='sleep':
            assert q['pageSize']=='25';l=[]
            for d in L:
                n=lambda a,z,m,**x:dict(sleep=dict(type=x.get('type','STAGES'),interval=dict(startTime=iso(d,a),endTime=iso(d,z),civilStartTime=C(d,a),civilEndTime=C(d,z)),metadata=dict(mainSleep=x.get('main',False),nap=x.get('nap',False)),summary=dict(minutesAsleep=str(m),stagesSummary=[dict(type='LIGHT',minutes='200'),dict(type='DEEP',minutes='84')])))
                l+=[n(14,15,55,nap=True,type='CLASSIC'),n(0,7,420,main=True),n(9,10,430)]
            return rec(l,25)
        if k=='exercise':
            assert q['pageSize']=='25';l=[dict(dataPointName=f'users/1/dataTypes/exercise/dataPoints/made-{d}-{i}',exercise=dict(exerciseType=['RUNNING','BIKING','STRENGTH_TRAINING'][i],displayName=['Running','Biking','Strength training'][i],activeDuration='1830.5s' if i==0 else None,interval=dict(startTime=iso(d,6+i),endTime=iso(d,7+i),civilStartTime=C(d,8+i,10),civilEndTime=C(d,9+i,10)),metricsSummary=dict(averageHeartRateBeatsPerMinute='141',distanceMillimeters=5012300 if i<2 else None,caloriesKcal=350.4))) for d in L for i in range(3)]
            return rec(l,25)
        s.no(404,'NOT_FOUND')
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',9932),H).serve_forever,daemon=True).start()
ENV=dict(GOOGLE_BASE='http://127.0.0.1:9932',GOOGLE_ID='id-made-up',GOOGLE_SECRET=G['secret'])
if __name__=='__main__':
    B=box.Box(8817);ok=[0,0]
    def T(name,cond,info=''):
        ok[not cond]+=1
        if not cond:print('FAIL',name,str(info)[:500])
    class P:
        def __init__(s,mail,inv,user,ip):
            s.c='';s.ip=ip;s('/api/auth/join',dict(email=mail,invite=inv,password=box.PW,policy=True,remember=True));s('/api/profile',dict(name=user,username=user,day=1,month=2,year=1985));s('/api/consent',dict(health=True,ai=False));s('/api/onboard',dict(step='goal',weight=80,height=180));s('/api/onboard',dict(step='plan'));s('/api/onboard',dict(step='done'));s.id=B.sql('select id from person where email=?',mail)[0][0]
        def __call__(s,p,b=None):
            h={'X-Test-IP':s.ip,'Cookie':s.c}
            if b is not None:h.update({'Origin':B.url,'Content-Type':'application/json'})
            c,t,r=B.http('GET' if b is None else 'POST',p,None if b is None else json.dumps(b),h);k=r.getheader('Set-Cookie');s.c=k.split(';')[0] if k else s.c;s.to=r.getheader('Location');return c,json.loads(t) if t else {}
        def link(s):return s('/api/tracker')[1]['link']
        def until(s,f,sec=60):
            for _ in range(sec*4):
                l=s.link()
                if l and f(l):return l
                time.sleep(.25)
            return l
        def days(s):return {d['date']:d for d in s('/api/data')[1]['days']}
        def go(s,brand):r=s('/api/tracker',dict(service=brand));return dict(U.parse_qsl(U.urlsplit(r[1]['go']).query)) if 'go' in r[1] else r
        def yes(s,q,**x):c=f'4/made-{len(codes)}-{time.time()}';codes[c]=q;s('/api/tracker/back?'+U.urlencode({**dict(state=q['state'],code=c,scope='x'),**x}));return s.to
    try:
        a=P('alex@example.com',box.CODE,'alex','10.1.0.1');a('/api/admin/open',{'password':box.PW});C2=a('/api/admin',{'do':'code','alias':'x','label':'x','uses':1})[1]['codes'][0]['code'];d=P('dana@example.com',C2,'dana','10.1.0.2')
        T('nothing is open without the names at Google',d('/api/me')[1]['me']['trackers']==[] and a('/api/me')[1]['me']['trackers']==['garmin'] and d('/api/tracker',dict(service='fitbit'))[0]==403 and a('/api/admin',{'do':'google','value':True})[0]==400)
        B.restart(**ENV);a('/api/admin/open',{'password':box.PW});T('and not before the owner says so',d('/api/me')[1]['me']['trackers']==[] and d('/api/tracker',dict(service='fitbit'))[0]==403 and a('/api/admin')[1]['settings']['googleKeys'] is True)
        r=a('/api/admin',{'do':'google','value':True});T('the owner opens it',r[0]==200 and d('/api/me')[1]['me']['trackers']==['fitbit','galaxy'],r)
        q=d.go('fitbit');T('the question at Google',q['client_id']=='id-made-up' and q['scope'].split()==ALL and q['access_type']=='offline' and q['redirect_uri']==B.url+'/api/tracker/back' and q['code_challenge_method']=='S256' and q['prompt']=='consent',q);T('it asks for reading only',all(x.endswith('.readonly') for x in q['scope'].split()))
        T('the address says nothing about the person',d.id not in base64.urlsafe_b64decode(q['state']+'==').decode('latin1') and G['secret'] not in str(q))
        T('no',d.yes(q,code='',error='access_denied')=='/#tracker-no-denied' and d.link() is None,d.to);T('somebody else cannot use the way back',a.yes(q)=='/#tracker-no-late' and a.link() is None,a.to);T('a made-up way back',d.yes({**q,'state':'AAAA'})=='/#tracker-no-late',d.to)
        x=P.__new__(P);x.c='';x.ip='10.1.0.9';T('not logged in',x.yes(q)=='/#tracker-no-login',x.to);T('a wrong code',(d('/api/tracker/back?'+U.urlencode(dict(state=q['state'],code='4/nope'))),d.to)[1]=='/#tracker-no-down' and d.link() is None,d.to)
        G['scope']=ALL[1:];T('activity not allowed',d.yes(d.go('fitbit'))=='/#tracker-no-scope' and d.link() is None and len(revoked)==1,(d.to,revoked));G['scope']=ALL
        G['linked']=False;T('an account without Google Health',d.yes(d.go('fitbit'))=='/#tracker-no-account' and d.link() is None and len(revoked)==2,d.to);G['linked']=True
        d('/api/sleep',{'date':str(T0),'hours':6});calls.clear()
        T('connected',d.yes(d.go('fitbit'))=='/#tracker' and d.link()['service']=='fitbit' and d('/api/me')[1]['me']['tracker']=='fitbit',(d.to,d.link()));l=d.until(lambda l:l['done'] and not l['busy']);T('the whole history came',l['done'] and not l['bad'],l)
        X=d.days();have=[k for k,v in X.items() if 'steps' in v];y=X[str(T0-dt.timedelta(1))] if (T0-dt.timedelta(1)).day not in(5,7) else X[str(T0-dt.timedelta(3))]
        T('every day since the watch was new',min(have)==str(START) and len(have)==101-sum((START+dt.timedelta(i)).day==5 for i in range(101)),(len(have),min(have)));T('a day, in the right units',y.get('mod')==20 and y.get('vig')==7 and y.get('act')==450.5 and y.get('rest')==1750 and y.get('rhr')==54 and y.get('hrv')==41.25 and y.get('sleep')==7 and y.get('deep')==.2,y)
        T('a day not worn is no zero',all('steps' not in v for k,v in X.items() if k.endswith('-05')));T('no HRV is no HRV',all('hrv' not in v for k,v in X.items() if k.endswith('-07')));T('a night typed in by hand wins',X[str(T0)]['sleep']==6 and 'deep' not in X[str(T0)],X[str(T0)])
        x=d('/api/data')[1];w=x['acts'][0];T('workouts, all pages, each once',len(x['acts'])==303 and len({i['id'] for i in x['acts']})==303,len(x['acts']));w=[i for i in x['acts'] if i['type']=='running'][0];T('a workout',w['km']==5.01 and abs(w['min']-30.5083)<.01 and w['hr']==141 and w['cal']==350 and w['date'].endswith('T08:10:00') and w['title']=='Running',w)
        T('weights',x['weights'] and x['weights'][0]['kg'] in(80,81.2,81.3) and any(k['kg'] in(81.2,81.3) for k in x['weights']),x['weights'][:3]);T('it names whose data it is',x['from']==['Fitbit'],x['from']);T('only the watch, but weights from the scale too',{c[2]['dataSourceFamily'].split('/')[-1] for c in calls if c[0]=='steps' and 'dataSourceFamily' in c[2]}=={'google-wearables'} and {c[2]['dataSourceFamily'].split('/')[-1] for c in calls if c[0]=='weight'}=={'google-sources'})
        tok=list(fresh)[-1];st=B.sql('select access,j from link',who=d.id)[0];every=json.dumps([d('/api/data')[1],d('/api/export')[1],a('/api/admin')[1],d.link()]);T('the access is encrypted and shown nowhere',tok not in every and tok not in st[0] and tok not in str(B.sql('select * from journal')) and tok not in B.out() and G['secret'] not in every+str(B.sql('select * from journal')))
        # later syncs
        age=lambda:B.door(who=d.id,sql="update link set j=json_set(j,'$.last',json_extract(j,'$.last')-4000)");calls.clear();age();d('/api/tracker',{'sync':True});d.until(lambda l:l['last']>time.time()-60 and not l['busy']);T('an hour later: few questions',0<len(calls)<16,len(calls))
        for v in fresh.values():bad.update(v)
        age();d('/api/fresh');l=d.until(lambda l:l['last']>time.time()-60);T('an old token is replaced',not l['bad'] and l['last']>time.time()-60,l)
        G['mode']='503';age();d('/api/tracker',{'sync':True});l=d.until(lambda l:l['tries']==1);T('Google is down: wait, no alarm',l['tries']==1 and not l['bad'],l);G['mode']=''
        B.door(who=d.id,sql="update link set j=json_set(j,'$.next',0)");k=len(d.days());G['no']={'sleep','daily-heart-rate-variability'};age();d('/api/tracker',{'sync':True});l=d.until(lambda l:l['last']>time.time()-60 and not l['busy']);T('some kinds not allowed: the others go on',not l['bad'] and l['tries']==0,l);G['no']=set()
        fresh.clear();B.restart();age();d('/api/fresh');l=d.until(lambda l:l['bad']);T('access taken back at Google is said',l['bad'] and d('/api/me')[1]['me']['trackerBad'],l);T('the data stays',len([1 for v in d.days().values() if 'steps' in v])==len(have))
        G['scope']=ALL[:2];T('connected again, without sleep',d.yes(d.go('fitbit'))=='/#tracker-no-part' and not d.link()['bad'],d.to);G['scope']=ALL;d.until(lambda l:l['done'] and not l['busy'])
        n=len(revoked);tok=list(fresh)[-1];r=d('/api/tracker',{'off':True});time.sleep(.5);T('disconnected, and Google was told',r[1]['link'] is None and revoked[n:]==[tok] and not r[1]['me']['watch'],revoked[n:])
        # Galaxy: the same way, all sources, and Samsung sends no HRV and no resting heart rate
        B.door(who=d.id,sql='delete from day');calls.clear();d.yes(d.go('galaxy'));l=d.until(lambda l:l['done'] and not l['busy']);X=d.days();T('a Galaxy Watch',l['service']=='galaxy' and X[str(T0-dt.timedelta(3))].get('sleep')==7 and not any('hrv' in v or 'rhr' in v for v in X.values()) and d('/api/data')[1]['from']==['Fitbit','Samsung Health'],(l,d('/api/data')[1]['from']));T('from all sources',{c[2]['dataSourceFamily'].split('/')[-1] for c in calls if 'dataSourceFamily' in c[2]}=={'all-sources'})
        a('/api/admin',{'do':'google','value':False});age();d('/api/tracker',{'sync':True});l=d.until(lambda l:l['last']>time.time()-60);T('closed: those connected go on, nobody new',l['last']>time.time()-60 and d('/api/tracker',dict(service='fitbit'))[0]==403);a('/api/admin',{'do':'google','value':True})
        q=d.go('fitbit');n=len(revoked);d('/api/consent',{'health':False});time.sleep(.5);T('permission taken back: Google was told',len(revoked)==n+1);T('and the way back is closed',d.yes(q).startswith('/#watch-no-') or d.to.startswith('/#tracker-no-'),d.to)
        d('/api/consent',dict(health=True,ai=False));d.yes(d.go('fitbit'));n=len(revoked);r=d('/api/delete',{'confirm':'dana'});time.sleep(.6);T('account deleted: Google was told',r[0]==200 and len(revoked)==n+1,(r,len(revoked)-n))
        j=str(B.sql("select level,line from journal where line like 'tracker%' or level='ERROR'"));T('the log says what happened, without details','account 403 PERMISSION_DENIED' in j and 'secret-detail' not in j and "'ERROR'" not in j and 'TypeError' not in j,j)
        G['secret']='changed';q=a.go('fitbit');T('a wrong password of ours is a fault, not the member\'s',a.yes(q)=='/#tracker-no-down',a.to)
    finally:
        print('passed',ok[0],'failed',ok[1]);B.stop()
