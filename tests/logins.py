"""Polar and Withings, against stand-ins that answer like them: https://www.polar.com/accesslink-api/ and https://developer.withings.com/api-reference"""
import box
import base64,datetime as dt,hashlib,hmac,json,re,threading,time,urllib.parse as U
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
T0=dt.date.today();iso=lambda d:d.isoformat();codes={};calls=[]
class Base(BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def out(s,code,o=None):
        b=b'' if code==204 else json.dumps({} if o is None else o).encode();s.send_response(code);s.send_header('Content-Type','application/json');s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
    def page(s,**more):
        q=dict(U.parse_qsl(U.urlsplit(s.path).query));c=f'c{time.time_ns()}';codes[c]=q;to=lambda **x:q['redirect_uri']+'?'+U.urlencode(dict(state=q['state'],**x))
        b=f'<h1>Made-up login</h1><a id=yes href="{to(code=c)}">Allow</a> <a id=no href="{to(error="access_denied")}">Cancel</a>'.encode();s.send_response(200);s.send_header('Content-Type','text/html');s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
    def text(s):return s.rfile.read(int(s.headers['Content-Length'] or 0)).decode()
    def bearer(s):return (s.headers['Authorization'] or '').removeprefix('Bearer ')
P=dict(users={},tokens={},consent=True,gone=[],mode=0)
class Polar(Base):
    def do_GET(s):
        u=U.urlsplit(s.path);q=dict(U.parse_qsl(u.query))
        if u.path=='/auth':assert q['response_type']=='code' and q['client_id']=='polar-id' and q['scope']=='accesslink.read_all';return s.page()
        if P['mode']:return s.out(P['mode'])
        if s.bearer() not in P['tokens']:return s.out(401)
        calls.append(s.path)
        if u.path=='/v3/users/activities':
            a,b=dt.date.fromisoformat(q['from']),dt.date.fromisoformat(q['to']);assert (b-a).days<28 and (T0-a).days<=365,(a,b);L=[]
            for i in range((b-a).days+1):
                d=a+dt.timedelta(i)
                if (T0-d).days>50 or d>T0:continue
                L.append(dict(start_time=f'{d}T00:00:00',end_time=f'{d}T23:59:59',calories=2400,active_calories=600,steps=8000+d.day,active_duration='PT5H',samples=dict(activity_zones=dict(samples=[dict(zone='SLEEP',timestamp=f'{d}T00:00:00'),dict(zone='LIGHT',timestamp=f'{d}T07:00:00'),dict(zone='MODERATE',timestamp=f'{d}T18:00:00'),dict(zone='VIGOROUS',timestamp=f'{d}T18:25:00'),dict(zone='SEDENTARY',timestamp=f'{d}T18:35:00')]))))
            return s.out(200,L)
        D=[T0-dt.timedelta(i) for i in range(28)]
        if u.path=='/v3/users/sleep':return s.out(200,dict(nights=[dict(date=iso(d),light_sleep=14400,deep_sleep=5040,rem_sleep=5400,unrecognized_sleep_stage=360) for d in D]))
        if u.path=='/v3/users/nightly-recharge':return s.out(200,dict(recharges=[dict(date=iso(d),heart_rate_variability_avg=38,heart_rate_avg=52) for d in D[:20]])) 
        if u.path=='/v3/exercises':return s.out(200,[dict(id='2AC312F',start_time=f'{D[2]}T17:40:02',start_time_utc_offset=120,duration='PT1H2M30S',calories=530,distance=10250.0,heart_rate=dict(average=151,maximum=178),sport='RUNNING',detailed_sport_info='TRAIL_RUNNING'),dict(id='9ZZ',start_time=f'{D[3]}T08:00:00',duration='PT45M',sport='OTHER',detailed_sport_info='PADEL')])
        s.out(404)
    def do_POST(s):
        t=s.text()
        if s.path=='/token':
            f=dict(U.parse_qsl(t))
            if base64.b64decode(s.headers['Authorization'].split()[1]).decode()!='polar-id:polar-secret':return s.out(401,dict(error='invalid_client'))
            c=codes.pop(f['code'],None)
            if not c or c['redirect_uri']!=f['redirect_uri']:return s.out(400,dict(error='invalid_grant'))
            k=f'polar-access-{time.time_ns()}';P['tokens'][k]=4711;return s.out(200,dict(access_token=k,token_type='bearer',expires_in=31535999,x_user_id=4711))
        if s.path=='/v3/users':
            if not P['consent']:return s.out(403)
            m=json.loads(t)['member-id'];new=4711 not in P['users'];P['users'][4711]=m;return s.out(200 if new else 409)
    def do_DELETE(s):u=int(s.path.rsplit('/',1)[1]);P['gone'].append((u,s.bearer()));P['users'].pop(u,None);P['tokens'].pop(s.bearer(),None);s.out(204)
W=dict(refresh={},access=set(),n=0,gone=[],nonce=set(),mode=0,no=set(),scope='user.metrics,user.activity')
sign=lambda *x:hmac.new(b'withings-secret',','.join(x).encode(),hashlib.sha256).hexdigest()
class Withings(Base):
    def do_GET(s):q=dict(U.parse_qsl(U.urlsplit(s.path).query));assert q['client_id']=='withings-id' and q['scope']=='user.metrics,user.activity',q;s.page()
    def st(s,n,body=None):s.out(200,dict(status=n,body=body or {},**({} if not n else dict(error='secret-detail'))))
    def do_POST(s):
        f=dict(U.parse_qsl(s.text()));a=f['action']
        if W['mode']:return s.st(W['mode']) if W['mode']!=503 else s.out(503)
        if a=='getnonce':assert f['signature']==sign('getnonce',f['client_id'],f['timestamp']);n=f'n{time.time_ns()}';W['nonce'].add(n);return s.st(0,dict(nonce=n))
        if a=='revoke':assert f['nonce'] in W['nonce'] and f['signature']==sign('revoke',f['client_id'],f['nonce']);W['gone'].append(f['userid']);W['refresh'].clear();W['access'].clear();return s.st(0)
        if a=='requesttoken':
            if f['client_secret']!='withings-secret':return s.st(342)
            if f['grant_type']=='refresh_token':
                if f['refresh_token'] not in W['refresh']:return s.st(401)
                W['refresh'].pop(f['refresh_token'])                   # stricter than the real one: the old one ends at once
            else:
                c=codes.pop(f['code'],None)
                if not c or c['redirect_uri']!=f['redirect_uri']:return s.st(304)
            W['n']+=1;x,r=f'w-access-{W["n"]}',f'w-refresh-{W["n"]}';W['access'].add(x);W['refresh'][r]=1;return s.st(0,dict(userid=99,access_token=x,refresh_token=r,expires_in=10800,scope=W['scope'],token_type='Bearer'))
        if s.bearer() not in W['access']:return s.st(401)
        calls.append((a,f))
        if a in W['no']:return s.st(277)
        old=T0-dt.timedelta(120);o=int(f.get('offset') or 0);ts=lambda d,h:int(dt.datetime(d.year,d.month,d.day,h,tzinfo=dt.timezone.utc).timestamp());tz='Asia/Nicosia'
        if a!='getmeas':A,B=map(dt.date.fromisoformat,(f['startdateymd'],f['enddateymd']));L=[A+dt.timedelta(i) for i in range((B-A).days+1)];L=[d for d in L if old<=d<=T0]
        def pages(k,l,n=30):s.st(0,{k:l[o:o+n],'more':len(l)>o+n,'offset':o+n if len(l)>o+n else 0})
        if a=='getactivity':return pages('activities',[dict(date=iso(d),timezone=tz,steps=7000+d.day,moderate=1500,intense=600,calories=420.5,totalcalories=2300.5) for d in L])
        if a=='getsummary':return pages('series',[x for d in L for x in(dict(date=iso(d),timezone=tz,data=dict(total_sleep_time=25200,deepsleepduration=5040,rmssd_start_avg=40,rmssd_end_avg=50)),dict(date=iso(d),timezone=tz,data=dict(total_sleep_time=2400,deepsleepduration=0)))])
        if a=='getworkouts':return pages('series',[dict(id=ts(d,1),category=c,timezone=tz,date=iso(d),startdate=ts(d,22),enddate=ts(d,22)+3600,data=dict(calories=300,distance=5012,hr_average=140,hr_max=171)) for d in L if d.day%7==0 for c in[456]])
        if a=='getmeas':
            z=lambda x:dt.date.fromtimestamp(int(f[x]));g=[dict(grpid=1,attrib=k,date=ts(d,5),measures=[dict(type=1,value=v,unit=-3)]) for d in[T0-dt.timedelta(i) for i in range(0,120,10)] for k,v in((0,80500),(1,60000)) if int(f['startdate'])<=ts(d,5)<=int(f['enddate'])]
            return s.st(0,dict(updatetime=1,timezone=tz,measuregrps=g))
for n,h in((9933,Polar),(9934,Withings)):threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',n),h).serve_forever,daemon=True).start()
ENV=dict(POLAR_BASE='http://127.0.0.1:9933',POLAR_ID='polar-id',POLAR_SECRET='polar-secret',WITHINGS_BASE='http://127.0.0.1:9934',WITHINGS_ID='withings-id',WITHINGS_SECRET='withings-secret')
if __name__=='__main__':
    B=box.Box(8829,ANTHROPIC_API_KEY='made-up');ok=[0,0]
    def T(name,cond,info=''):
        ok[not cond]+=1
        if not cond:print('FAIL',name,str(info)[:600])
    M=box.people(B,codes);age=lambda who,s=4000:B.door(who=who.id,sql=f"update link set j=json_set(j,'$.last',json_extract(j,'$.last')-{s},'$.next',0)");day=lambda n:iso(T0-dt.timedelta(n))
    try:
        a=M('alex@example.com',box.CODE,'alex','10.1.0.1');a('/api/admin/open',{'password':box.PW});C2=a('/api/admin',{'do':'code','alias':'x','label':'x','uses':1})[1]['codes'][0]['code'];d=M('dana@example.com',C2,'dana','10.1.0.2');e=M('emil@example.com',C2,'emil','10.1.0.3')
        T('no names at the companies: nothing opens',d('/api/me')[1]['me']['trackers']==[] and all(a('/api/admin',{'do':'login','id':i,'value':True})[0]==400 for i in('polar','withings','google','garmin','x')))
        B.restart(**ENV);a('/api/admin/open',{'password':box.PW});l={x['id']:x for x in a('/api/admin')[1]['settings']['logins']};T('the owner sees which are ready',l['polar']['keys'] and l['withings']['keys'] and not l['google']['keys'] and not l['polar']['on'] and l['withings']['max']==10,l)
        T('only the owner can try them before they are open',a('/api/me')[1]['me']['trackers']==['garmin','polar','withings'] and d('/api/me')[1]['me']['trackers']==[] and d('/api/tracker',dict(service='polar'))[0]==403)
        for i in('polar','withings'):a('/api/admin',{'do':'login','id':i,'value':True})
        T('open',d('/api/me')[1]['me']['trackers']==['polar','withings'],d('/api/me')[1]['me']['trackers'])
        # Polar
        q=d.go('polar');T('the question at Polar',q['client_id']=='polar-id' and q['redirect_uri']==B.url+'/api/tracker/back',q);T('no',d.yes(q,code='',error='access_denied')=='/#tracker-no-denied',d.to)
        T('the way back of one tracker is not good for somebody else',a.yes(d.go('polar'))=='/#tracker-no-late',a.to)
        P['consent']=False;T('Polar wants a yes first',d.yes(d.go('polar'))=='/#tracker-no-account' and d.link() is None and len(P['gone'])==1,d.to);P['consent']=True
        T('connected',d.yes(d.go('polar'))=='/#tracker' and d.link()['service']=='polar',(d.to,d.link()));T('Polar gets a name that says nothing','dana' not in P['users'][4711] and d.id not in P['users'][4711],P['users'])
        l=d.until(lambda l:l['done'] and not l['busy']);X=d.days();y=X[day(3)];T('a day from Polar',l['done'] and y['steps']==8000+(T0-dt.timedelta(3)).day and y['act']==600 and y['rest']==1800 and y['mod']==25 and y['vig']==10 and y['sleep']==7 and y['deep']==.2 and y['hrv']==38 and 'rhr' not in y,(l,y))
        T('days as far as they go',min(k for k,v in X.items() if 'steps' in v)==day(50),min(k for k,v in X.items() if 'steps' in v));x=d('/api/data')[1];w=x['acts'];T('workouts',len(w)==2 and w[0]['type']=='trail_running' and w[0]['title']=='Trail running' and w[0]['km']==10.25 and w[0]['min']==62.5 and w[0]['hr']==151 and w[0]['max']==178 and w[0]['date']==day(2)+'T17:40:02' and w[1]['type']=='padel',w);T('credit',x['from']==['Polar'],x['from'])
        d('/api/consent',dict(health=True,ai=True));T('AI may be used with Polar',d('/api/me')[1]['me']['aiReady'] and not d('/api/me')[1]['me']['aiShut'] and d('/api/data')[1]['coach'])
        P['mode']=429;age(d);d('/api/tracker',{'sync':True});l=d.until(lambda l:l['tries']==1);T('too many questions: wait',l['tries']==1 and not l['bad'],l);P['mode']=0
        P['tokens'].clear();age(d);d('/api/tracker',{'sync':True});l=d.until(lambda l:l['bad']);T('taken back at Polar',l['bad'],l);T('again',d.yes(d.go('polar'))=='/#tracker' and not d.link()['bad'],d.to);d.until(lambda l:l['last'] and not l['busy']);T('no workout twice',len(d('/api/data')[1]['acts'])==2)
        n=len(P['gone']);d('/api/tracker',{'off':True});time.sleep(.5);T('Polar was told',len(P['gone'])==n+1 and d.link() is None and not P['users'],P['gone'])
        # Withings
        calls.clear();T('connected to Withings',e.yes(e.go('withings'))=='/#tracker',e.to);l=e.until(lambda l:l['done'] and not l['busy']);X=e.days();y=X[day(3)];T('a day from Withings',l['done'] and y['steps']==7000+(T0-dt.timedelta(3)).day and y['act']==420.5 and y['rest']==1880 and y['mod']==25 and y['vig']==10 and y['sleep']==7 and y['deep']==.2 and y['hrv']==45,(l,y))
        x=e('/api/data')[1];w=x['acts'];T('workouts at the local time',w and all(i['type']=='padel' and i['date'][11:16] in('00:00','01:00') and i['km']==5.01 and i['min']==60 and i['max']==171 for i in w) and len({i['id'] for i in w})==len(w),w[:2])
        T('my weight, and not what the scale is unsure about',{i['kg'] for i in x['weights']}<={80,80.5} and len(x['weights'])>=12,x['weights'][:4]);T('all pages',len([1 for v in X.values() if 'steps' in v])==121,len([1 for v in X.values() if 'steps' in v]))
        e('/api/consent',dict(health=True,ai=True));m=e('/api/me')[1]['me'];T('no AI with data from Withings, also with consent',m['ai'] and not m['aiReady'] and m['aiShut']=='Withings' and not e('/api/data')[1]['coach'],m)
        j=e('/api/coach',{'prompt':'x','question':'x'})[1].get('job');time.sleep(.6);r=e('/api/job/'+str(j));T('the coach says why','Withings does not allow' in str(r),r)
        T('each refresh was kept',len(W['refresh'])==1,W['refresh']);was=B.sql("select 1") and list(W['refresh'])[0];B.restart();age(e);e('/api/tracker',{'sync':True});l=e.until(lambda l:l['last']>time.time()-60 and not l['busy']);T('the next one works after a restart',not l['bad'] and not l['tries'] and list(W['refresh'])[0]!=was,(l,W['refresh']));B.restart();age(e);e('/api/tracker',{'sync':True});l=e.until(lambda l:l['last']>time.time()-60 and not l['busy']);T('and the one after',not l['bad'] and not l['tries'],l)
        W['access'].clear();age(e);e('/api/tracker',{'sync':True});l=e.until(lambda l:l['last']>time.time()-60 and not l['busy']);T('an old token is replaced',not l['bad'] and not l['tries'],l)
        W['mode']=601;age(e);e('/api/tracker',{'sync':True});l=e.until(lambda l:l['tries']==1);T('too often: wait',l['tries']==1 and not l['bad'],l);W['mode']=0;W['no']={'getsummary'};age(e);e('/api/tracker',{'sync':True});l=e.until(lambda l:l['last']>time.time()-60 and not l['busy']);T('one kind not allowed: the others go on',not l['bad'] and not l['tries'],l);W['no']=set()
        e('/api/tracker',{'off':True});time.sleep(.8);T('Withings was told',W['gone']==['99'] and e.link() is None,W['gone']);T('the data stays, so the AI stays off',not e('/api/me')[1]['me']['aiReady'])
        W['scope']='user.info';T('nothing allowed',e.yes(e.go('withings'))=='/#tracker-no-scope' and e.link() is None,e.to);W['scope']='user.metrics';T('only the weight',e.yes(e.go('withings'))=='/#tracker-no-part',e.to);W['scope']='user.metrics,user.activity'
        for i in range(9):B.sql("insert into person(id,email,created,password,policy,policy_at,watch) values(?,?,1,'x','x',1,'withings')",f'made{i}',f'm{i}@example.com')
        T('Withings allows ten people',d('/api/tracker',dict(service='withings'))[0]==409 and 'places' in str(d('/api/tracker',dict(service='withings'))) and d('/api/tracker',dict(service='polar'))[0]==200 and e('/api/tracker',dict(service='withings'))[0]==200)
        n=len(W['gone']);e('/api/consent',{'health':False});time.sleep(.8);T('health data deleted: Withings was told, and the AI is free again',len(W['gone'])==n+1 and not e('/api/me')[1]['me']['aiShut'],e('/api/me')[1]['me'])
        j=str(B.sql("select level,line from journal"));every=j+B.out()+json.dumps([a('/api/admin')[1],d('/api/export')[1],e('/api/export')[1]]);T('no secret anywhere',not any(x in every for x in('polar-secret','withings-secret','polar-access','w-access','w-refresh','secret-detail')));T('no fault',"'ERROR'" not in j,j[-1500:])
    finally:
        print('passed',ok[0],'failed',ok[1]);B.stop()
