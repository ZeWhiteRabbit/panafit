"""The statistics: right numbers, nobody recognisable, only for the owner."""
import box
import datetime as dt,json,re,threading,time
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
fail=[0]
class C(BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def do_POST(s):
        b=json.loads(s.rfile.read(int(s.headers['Content-Length'])))
        if fail[0]:s.send_response(529);s.end_headers();return
        s.send_response(200);s.send_header('Content-Type','text/event-stream');s.end_headers()
        for t,k in(('message_start',{'message':{'usage':{'input_tokens':3000}}}),('content_block_delta',{'delta':{'type':'text_delta','text':'Rest.'}}),('message_delta',{'delta':{'stop_reason':'end_turn'},'usage':{'output_tokens':500}})):s.wfile.write(f"data: {json.dumps({'type':t,**k})}\n\n".encode())
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',9913),C).serve_forever,daemon=True).start()
B=box.Box(8789,ANTHROPIC_API_KEY='k',CLAUDE_BASE='http://127.0.0.1:9913');sql=B.sql;PW='seven green boats';ok=[0,0]
def T(n,x,i=''):
    ok[not x]+=1
    if not x:print('FAIL',n,str(i)[:500])
def req(path,body=None,ck='',raw=False,ip='1.1.1.1'):
    H={'X-Test-IP':ip,'Cookie':ck,**({} if body is None else {'Origin':B.url,'Content-Type':'application/json'})};c,t,r=B.http('GET' if body is None else 'POST',path,None if body is None else json.dumps(body),H);global cookie;cookie=(r.getheader('Set-Cookie') or '').split(';')[0]
    return r.status,(t.decode() if raw else json.loads(t))
def join(n,code):
    assert req('/api/auth/join',{'email':n+'@example.com','invite':code,'password':PW,'policy':True,'remember':True},ip=n)[0]==200;ck=cookie
    for p,x in(('/api/profile',{'name':n.title(),'username':n+'_x','day':1,'month':2,'year':1985}),('/api/consent',{'health':True,'ai':True})):assert req(p,x,ck)[0]==200
    return ck
S=lambda d=30:req(f'/api/admin/stats?days={d}',ck=alex)[1];n=lambda l,k:next((x['n'] for x in l if x['k']==k),0);day=lambda k:(dt.date.today()-dt.timedelta(k)).isoformat()
try:
    alex=join('alex',box.CODE);T('locked first',req('/api/admin/stats',ck=alex)[0]==423);req('/api/admin/open',{'password':PW},alex);code=req('/api/admin',{'do':'code','uses':8},alex)[1]['codes'][0]['code']
    who={w:join(w,code) for w in('dana','tom')};T('members never',all(req('/api/admin/stats'+x,ck=who['dana'])[0]==404 for x in('','.csv')) and req('/api/admin/stats')[0]==401)
    used=lambda w,**k:req('/api/used',{'screens':k},who.get(w,alex))
    used('alex',today=50);used('dana',today=5,habits=2);used('tom',today=1);s=S();T('two members: totals hidden',not s['enough'] and s['screens']==[] and s['did']==[] and s['hours']==[] and s['rated'] is None and s['members']['active']==2,s)
    c=req('/api/admin/stats.csv',ck=alex,raw=True)[1];T('and in the file',',habits,' not in c and ',today,' not in c and 'active members' in c,c)
    who['maya']=join('maya',code);T('bad names and numbers',used('maya',today=2,evil=5,__proto__=3,coach='7',plan=-1,goals=True,sleep=10**9)[0]==200 and req('/api/used',{'screens':[1]},who['maya'])[0]==404);s=S()
    T('three members: totals shown',s['enough'] and n(s['screens'],'today')==8 and n(s['screens'],'habits')==2 and {x['k'] for x in s['screens']}=={'today','habits'},s['screens']);T('owner left out',s['members']['all']==3 and s['members']['active']==3 and s['active'][-1]['n']==3,s['members'])
    d=who['dana'];t=day(0);req('/api/weight',{'date':t,'kg':71.5},d);req('/api/sleep',{'date':t,'hours':7},d);req('/api/state',{'goalOrder':['a']},d);req('/api/state',{'todayOrder':[]},d);req('/api/state',{'theme':'dark'},d);req('/api/state',{'planAnswer':'x'},d);req('/api/state',{'planAnswer':'x','plan':{'a':1},'planPrev':None},d);req('/api/state',{'plan':{'a':1},'draft':None},d)
    r=req('/api/drink',{'at':t+'T08:00','kind':'nicotine','n':1,'what':'vape'},d);T('drink',r[0]==200,r);req('/api/drink',{'remove':r[1]['id']},d)
    def ask(ck,**k):
        r=req('/api/coach',{'prompt':'x','question':'q',**k},ck)
        for _ in range(60):
            x=req('/api/job/'+r[1]['job'],ck=ck)[1]
            if x['done']:return x
            time.sleep(.05)
    ask(d);ask(who['tom'],question='');ask(alex);fail[0]=1;ask(d);fail[0]=0;s=S();D={x['k']:x['n'] for x in s['did']}
    T('what was done',D=={'weight':1,'sleep':1,'goals':1,'layout':1,'plan':1,'habit':1,'question':2,'newplan':1},D);T('plan answers',s['changes']==[1,1],s['changes']);T('nothing about which drink','nicotine' not in json.dumps(s) and 'vape' not in json.dumps(s))
    a=s['ai'];T('AI answers',a['n']==4 and a['failed']==1 and a['people']==3,a);co=[x for x in a['kinds'] if x['k']=='coach'][0];T('tokens and cost',co['in']==6000 and co['out']==1000 and co['cost']==round((6000*2+1000*10)/1e6,4) and a['cost']==round((9000*2+1500*10)/1e6,4),a)
    r=req('/api/admin',{'do':'model','for':'coach','model':'claude-sonnet-5-6','price':[4,20]},alex);ask(who['tom']);T('a new price counts from now on',r[0]==200 and S()['ai']['cost']==round((9000*2+1500*10+3000*4+500*20)/1e6,4),(r,S()['ai']));T('bad price',all(req('/api/admin',{'do':'model','for':'coach','model':'claude-sonnet-5-6','price':x},alex)[0]==400 for x in([-1,1],['2',1],[True,1],5,[1],[1e9,1])))
    sql("insert into insight(id,made,kind,j) values(1,?,'x','{}')",t,who=sql("select id from person where username='dana_x'")[0][0])
    for fb in('yes','no',None,'yes'):req('/api/insight',{'id':1,'fb':fb},d)
    T('an insight is counted when it gets its first answer',S()['rated'][0]>=1 and S()['rated'][1]==0,S()['rated'])
    T('counts survive a restart',(B.restart(),n(S()['screens'],'today'))[-1]==8)
    # a longer past, written by hand
    q=lambda x,*a:sql(x,*a);ids=dict(sql('select username,id from person'));now=int(time.time())
    for w,j,ds in(('dana_x',60,range(0,60,2)),('tom_x',40,(39,38,31,30,20)),('maya_x',3,(0,1,2))):
        q('update person set created=? where id=?',now-j*86400,ids[w]);[q('insert or ignore into active(day,person) values(?,?)',day(x),ids[w]) for x in ds]
    q('delete from active where person=? and day=?',ids['tom_x'],day(0));q("insert into total(day,what,n) values(?,'open:today',40)",day(35));q("insert into total(day,what,n) values(?,'open:today',7)",day(400));q("insert into active values(?,?)",day(100),ids['dana_x']);q("insert into active values(?,'gone')",day(1))
    s=S();T('30 days',s['members']['active']==3 and s['members']['was']==2 and s['members']['new']==1 and len(s['active'])==30,s['members']);T('no comparison with two members',s['screens'][0]['was'] is None);T('7 days',S(7)['members']['active']==2 and not S(7)['enough'] and len(S(7)['active'])==7,S(7)['members'])
    T('who came back',[(x['n'],x['of']) for x in s['back']]==[(2,2),(2,2),(1,2),(1,2)],s['back']);print('back',s['back'],'days a week',s['members']['week']);s=S(90);T('90 days in weeks',len(s['active'])==13 and s['members']['was'] is None and s['ai']['was'] is None and n(s['screens'],'today')==48,(len(s['active']),s['screens']));T('weeks touch',all((dt.date.fromisoformat(b['d'])-dt.date.fromisoformat(a['to'])).days==1 for a,b in zip(s['active'],s['active'][1:])) and s['active'][-1]['to']==t)
    T('odd period',S('9999; drop')['days']==30 if False else req('/api/admin/stats?days=999',ck=alex)[1]['days']==30);T('member sheet',[m['here'] for m in req('/api/admin',ck=alex)[1]['members'] if m['username']=='dana_x']==[15])
    B.door(tick=1);T('old rows go',q("select count(*) from active where day<? or person='gone'",day(90))[0][0]==0 and q('select count(*) from total where day<?',day(365))[0][0]==0);T('size is measured',S()['size'][-1]['n']>5e4,S()['size'])
    e=req('/api/export',ck=d)[1]['account'];T('members get their days',len(e['daysUsed'])==30,e);c=req('/api/admin/stats.csv?days=90',ck=alex,raw=True)[1];T('file',c.startswith('group,from,to,what,number') and 'opened' in c and not [w for w in('dana','Dana','tom_x','@') if w in c],c[:300])
    # back in time: what somebody deleted since then stays deleted
    kg=lambda ck:[x['kg'] for x in req('/api/data',ck=ck)[1]['weights']];tom,maya=who['tom'],who['maya'];req('/api/weight',{'date':t,'kg':80.5},tom);req('/api/weight',{'date':t,'kg':60.5},maya)
    B.door(snap=list(ids[w] for w in('dana_x','tom_x','maya_x','alex_x')));at=int(time.time())-120;R=lambda **k:req('/api/admin',{'do':'restore',**k},alex)
    T('restore needs the password',R(at=at,password='no')[0]==400);T('not before the last 30 days',R(at=at-31*86400,password=PW)[0]==400 and R(at=at+9999,password=PW)[0]==400 and R(at='x',password=PW)[0]==400)
    req('/api/weight',{'date':t,'kg':99},tom);late=join('late',code);req('/api/weight',{'date':t,'kg':55},late);lid=sql("select id from person where username='late_x'")[0][0]
    req('/api/delete',{'confirm':'dana_x'},d);req('/api/consent',{'health':False},maya);T('deleted with the account',q('select count(*) from active where person=?',ids['dana_x'])[0][0]==0 and S(90)['members']['all']==3)
    r=R(at=at,password=PW);T('restoring',r==(200,r[1]) and r[1].get('restarting') is True,r);time.sleep(1.5);names={x[0] for x in sql('select username from person')}
    T('stays deleted after a restore',names=={'alex_x','tom_x','maya_x'},names);T('everybody logs in again',req('/api/admin',ck=alex)[0]==401)
    def again(w):req('/api/auth/login',{'email':w+'@example.com','password':PW},ip='new'+w);return cookie
    tom,maya,alex=again('tom'),again('maya'),again('alex');T('health data is back',kg(tom)==[80.5],kg(tom));T('withdrawn stays withdrawn',req('/api/me',ck=maya)[1]['me']['step']=='consent' and sql('select count(*) from weight',who=ids['maya_x'])==[(0,)] if sql("select count(*) from sqlite_master where name='weight'",who=ids['maya_x'])[0][0] else req('/api/me',ck=maya)[1]['me']['step']=='consent')
    T('who joined later is gone, data too',lid not in {x[0] for x in sql('select id from person')} and sql("select count(*) from sqlite_master where name='weight'",who=lid)[0][0]==0)
    req('/api/admin/open',{'password':PW},alex);v=req('/api/admin',ck=alex)[1];T('it is in the log',any(x['what'].startswith('Restored all data to') for x in v['log']) and v['restore']['undo'],(v['log'][:3],v['restore']))
    r=req('/api/admin',{'do':'undo','password':PW},alex);T('undo',r[0]==200,r);time.sleep(1.5);tom=again('tom');T('and back again',kg(tom)==[99],kg(tom))
    alex=again('alex');req('/api/admin/open',{'password':PW},alex)
    # Sunday: no names, days counted, and one good look at the log
    z=req('/api/admin/log',ck=alex)[1]['lines'];T('debug log',any('restored' in x for x in z) and not [w for w in('dana','tom_x','@example','80.5') if w in ' '.join(z)],z[-5:])
finally:
    B.stop();print('passed',ok[0],'failed',ok[1])
