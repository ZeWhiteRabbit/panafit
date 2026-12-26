"""The Sunday job itself, on the real server code, with a stand-in for Claude: what is sent, what is kept, and what happens when the AI misbehaves."""
import box,reference as I,patterns as P
import os,sys,json,datetime as dt,re,random,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
class C(BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def do_POST(s):
        r=fake(json.loads(s.rfile.read(int(s.headers['Content-Length'])))['messages'][0]['content'])
        if 'error' in r:s.send_response(529);s.end_headers();return
        s.send_response(200);s.send_header('Content-Type','text/event-stream');s.end_headers()
        for t,k in(('message_start',{'message':{'usage':{'input_tokens':9}}}),('content_block_delta',{'delta':{'type':'text_delta','text':r['text']}}),('message_delta',{'delta':{'stop_reason':'end_turn'},'usage':{'output_tokens':9}})):s.wfile.write(f"data: {json.dumps({'type':t,**k})}\n\n".encode())
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',9917),C).serve_forever,daemon=True).start()
B=box.Box(8787,ANTHROPIC_API_KEY='k',CLAUDE_BASE='http://127.0.0.1:9917',AI_PER_PERSON_PER_DAY='9999',AI_TOTAL_PER_DAY='9999');
ok=bad=0
def T(n,c,x=''):
    global ok,bad
    ok+=bool(c);bad+=not c
    if not c:print('FAIL',n,str(x)[:600])
pid='c'*32;now=0
B.sql("INSERT INTO person(id,email,created,seen,name,username,health_at,ai,ai_patterns,profile_at) VALUES(?,?,?,?,?,?,?,1,1,1)",pid,'marta.lopez@x.com',1,1,'Marta Lopez','martal',1)
d,a=P.person(3,1);r=random.Random(1)
class St:
    def get(s,k,o=None):r=B.sql('SELECT v FROM kv WHERE k=?',k,who=pid);return json.loads(r[0][0]) if r else o
    def put(s,k,v):B.sql('INSERT OR REPLACE INTO kv(k,v) VALUES(?,?)',k,json.dumps(v),who=pid)
st=St()
def upto(t):
    m=[['INSERT OR REPLACE INTO day VALUES(?,?)',[k,json.dumps(v)]] for k,v in d.items() if k<=t.isoformat()]
    m+=[['DELETE FROM act',[]]]+[['INSERT INTO act(id,start,j) VALUES(?,?,?)',[i+1,x['date'],json.dumps({**{q:x[q] for q in('type','min','hr','km')},'title':'Marta run in Limassol'})]] for i,x in enumerate(a) if x['date'][:10]<=t.isoformat()]
    m+=[['DELETE FROM intake',[]]]+[['INSERT INTO intake(at,kind,n) VALUES(?,?,?)',[k+'T21:00',('alcohol','water','nicotine')[i%3],14]] for i,k in enumerate(d) if k<=t.isoformat()]+[["INSERT OR REPLACE INTO weight VALUES('2026-01-05',73.5)",[]]]
    B.door(who=pid,many=m)
days_=lambda:{k:json.loads(v) for k,v in B.sql('SELECT d,j FROM day',who=pid)}
sent=[];mode='good';planreply=lambda q:'{"change": null}'
def fake(prompt):
    sent.append(prompt)
    if mode=='down':return {'error':'x'}
    if mode=='junk':return {'text':'Sure! {"ideas":[1,{"outcome":"sleep"},{"outcome":"weight","factor":"alcohol","op":"above","value":1},{"outcome":"stress","factor":"weekday","on":["Someday",7]},{"outcome":"sleep","factor":"steps","op":"above","value":"1; DROP TABLE"}],"items":5}'}
    if '"ideas"' in prompt:
        days=days_()
        T_=max(map(dt.date.fromisoformat,days));D=I.Data(days,[x for x in a if x['date'][:10]<=T_.isoformat()],T_)
        return {'text':json.dumps({'ideas':[{'outcome':'stress','factor':'weekday','on':['Saturday','Sunday'],'lag':0,'tip':'Keep one weekend morning free of plans.'}]+[{**s,'on':[I.WEEK[i] for i in s['on']]} if 'on' in s else s for s in P.greedy(D)][:7]})}
    if prompt.startswith('You are a careful coach who looks'):return {'text':planreply(prompt)}
    F=json.loads(prompt[prompt.index('FINDINGS (data): ')+17:])
    if mode=='cause':return {'text':json.dumps({'summary':'You had 999 workouts.','items':[{'kind':f['kind'],'title':'Short sleep causes trouble','text':f['text'],'tip':f['tip']} for f in F]})}
    return {'text':json.dumps({'summary':'A good week.','items':[{'kind':f['kind'],'title':f['title'],'text':'In your data: '+f['text'],'tip':f['tip']} for f in F]})}
def sunday(w):
    t=P.T0+dt.timedelta(7*w);upto(t);n=len(sent);B.door(sunday=pid,clock=t.isoformat()+'T18:30:00');return t,sent[n:]
seen_=lambda t:json.loads(B.door(data=pid,today=t.isoformat()));cards=lambda t:seen_(t)['insights']
hist=[]
for w in range(1,21):
    t,s=sunday(w);c=cards(t);hist.append((w,[(i['kind'],i['stage'],i['news']) for i in c if i['made']==t.isoformat()]))
    look=[q for q in s if '"ideas"' in q];T(f'week {w} searches only from week 10',bool(look)==(7*w+1>=I.START),(w,len(look)))
    for q in s:T(f'nothing private {w}',not re.search(r'marta|lopez|limassol|alcohol|nicotine|\bwater\b|in_alcohol|73\.5|20\d\d-\d\d',q,re.I),re.search(r'.{60}(marta|lopez|limassol|alcohol|nicotine|\bwater\b|73\.5|20\d\d-\d\d).{30}',q,re.I))
    for q in look:
        ago=[int(l.split(',')[0]) for l in q.split('workouts\n')[-1].splitlines()];wk={((t-dt.timedelta(n)).toordinal()//7)%2 for n in ago};T(f'only every other week {w}',wk=={0} and len(ago)<=91,wk)
for h in hist:print(*h)
one_each=[i['kind'] for i in c if not i['live'] and not i.get('gone')];T('one card a pattern',len(one_each)==len(set(one_each)),one_each)
T('weekend found by AI','ai_stress_weekday' in one_each,one_each);T('no inner fields',not any(k in i for i in c for k in('spec','miss','low','old','score')))
x=next(i for i in c if i['kind']=='ai_stress_weekday');print(x['title'],'|',x['text'],'|',x['short'],'|',x['sure'],'|',x['tip']);T('tip from the AI',x['tip'].startswith('Keep one weekend'))
T('early first, then surer',[s for w,l in hist for k,s,n in l if k=='sleep_rhr'][:2]==[1,2] or [s for w,l in hist for k,s,n in l if k=='sleep_rhr'][0]==1,[(w,l) for w,l in hist])
# not useful: gone from the patterns and it stays away
sid=next(i['id'] for i in c if i['kind']=='sleep_hrv')
B.sql('UPDATE insight SET fb=? WHERE id=?','no',sid,who=pid)
for w in(21,22,23):t,_=sunday(w)
T('not useful stays away',[i['id'] for i in cards(t) if i['kind']=='sleep_hrv']==[sid],[(i['id'],i['fb']) for i in cards(t) if i['kind']=='sleep_hrv'])
# the AI is down, talks nonsense, or claims causes
for w,m in((24,'down'),(25,'junk'),(26,'cause')):
    mode=m;t,s=sunday(w);c=cards(t);T(m+' keeps the patterns',{'ai_stress_weekday','sleep_rhr'}<={i['kind'] for i in c if not i.get('gone')},[i['kind'] for i in c]);T(m+' no causes',not any('causes' in i['title'] for i in c));T(m+' week text','999' not in st.get('week')['text'],st.get('week'))
# the effect stops: the pattern fades, and says so
mode='good'
for k in d:
    if k>'2026-07-12':d[k]['stress']=round(33+r.gauss(0,6))
gone=None
for w in range(28,53):
    t,_=sunday(w);g=[i for i in cards(t) if i['kind']=='ai_stress_weekday' and i.get('gone')]
    if g and not gone:gone=w
print('weekend effect ends in week 27, card says so in week',gone);T('fades',gone,gone)
# the search has its own switch, the plan check comes with the coach
B.sql('UPDATE person SET ai_patterns=0 WHERE id=?',pid)
def grow(k):d.update({(P.T0+dt.timedelta(371+i)).isoformat():P.person(9,1)[0][q] for i,q in enumerate(list(d)[:k])})
grow(100)
ses=lambda day,sp,t,m,l:dict(day=day,sport=sp,title=t,minutes=m,level=l,steps=['go'])
plan=dict(name='Marta plan',summary='',start=(P.T0+dt.timedelta(7*51+1)).isoformat(),weeks=[dict(focus='',sessions=[ses(1,'Run','Tempo with Marta',40,'hard'),ses(3,'Walk','Walk',60,'easy'),ses(5,'Cycle','Ride',90,'hard')]) for _ in range(20)])
save=lambda **k:st.put('state',{**st.get('state',{}),**k});save(plan=plan,around='sore knee')
t,q=sunday(53);T('no search without its switch',not any('"ideas"' in x for x in q));pq=[x for x in q if x.startswith('You are a careful coach who looks')];T('plan looked at once',len(pq)==1,len(pq));T('plan prompt is clean',not re.search('Marta|Tempo|Ride|20\\d\\d-|alcohol|nicotine|73\\.5',pq[0].split('DATA')[1]) and 'sore knee' in pq[0],pq[0].split('DATA')[1][:900]);T('fits',st.get('plan_check')=={'made':t.isoformat(),'week':(t+dt.timedelta(1)).isoformat(),'start':plan['start'],'change':None},st.get('plan_check'))
print(pq[0].split('DATA')[1][:420])
ch=lambda **k:json.dumps({'change':k.pop('c'),**k});W=54
for name,rep,want in [('move',ch(c=dict(kind='move',day='Tuesday',to='Wednesday'),why='You missed Tuesday twice.'),'Move Tempo with Marta from Tuesday to Wednesday'),('taken day',ch(c=dict(kind='move',day='Tuesday',to='Thursday'),why='x'),None),('two hard in a row',ch(c=dict(kind='move',day='Tuesday',to='Friday'),why='x'),None),('shorter',ch(c=dict(kind='minutes',day='Saturday',minutes=60,steps=['60 min easy']),why='A calmer week helps.'),'Shorten Ride on Saturday from 90 to 60 minutes'),('far too long',ch(c=dict(kind='minutes',day='Saturday',minutes=140,steps=['x']),why='x'),None),('easier',ch(c=dict(kind='easier',day='Tuesday',level='easy',steps=['40 min easy']),why='Short sleep causes injuries, 999.'),'Make Tempo with Marta on Tuesday easy'),('harder',ch(c=dict(kind='easier',day='Thursday',level='hard',steps=['x']),why='x'),None),('rest',ch(c=dict(kind='rest',day='Thursday'),why='A free day.'),'Rest on Thursday instead of Walk'),('junk','No JSON here',None),('junk 2','{"change":{"kind":"delete","day":"Tuesday"}}',None)]:
    planreply=lambda q,r=rep:r
    t,_=sunday(W);W+=1;k=st.get('plan_check');c=k['change'];T('plan '+name,k['made']==t.isoformat() and (c and c['text'])==want,k)
    if name=='easier':T('no invented reason',c['why']=='It fits better with how your last weeks went.',c)
    if name=='move':T('reason kept',c['why']=='You missed Tuesday twice.' and c['new']['day']==2 and c['old']['title']=='Tempo with Marta',c)
T('app sees it',seen_(t)['planCheck']['made']==t.isoformat())
# AI switched off: nothing is sent, the app's own patterns go on
B.sql('UPDATE person SET ai=0 WHERE id=?',pid);n=len(sent);was=st.get('plan_check')
for w in(64,65):t,_=sunday(w)
T('AI off sends nothing',len(sent)==n and st.get('plan_check')==was);T('patterns go on',any(i['kind'] in('sleep_hrv','sleep_rhr') and i['checked']==t.isoformat() for i in cards(t)),[(i['kind'],i.get('checked'),i.get('gone'),i.get('stage')) for i in cards(t) if i['kind'].startswith('sleep')])
T('export',b'ai_stress_weekday' in B.door(export=pid).encode())
print('sent',len(sent),'prompts, longest',max(map(len,sent)),'characters');print('passed',ok,'failed',bad)

if os.environ.get('DUMP'):json.dump([x for x in sent if 'FINDINGS' in x],open(os.environ['DUMP'],'w'))
