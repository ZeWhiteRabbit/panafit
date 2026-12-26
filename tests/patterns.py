"""A year of Sundays for made-up people. The stand-in for the AI is a worst case: it tries every idea there is on the weeks it may see and always
suggests the eight that look best there. So any chance result that survives is the fault of the check, not of a careless AI."""
import where
import sys,random,datetime as dt,collections,itertools,json,statistics as st
sys.dont_write_bytecode=True;import reference as I
T0=dt.date(2026,1,4);KINDS=['running','cycling','walking']
def person(seed,eff):
    r=random.Random(seed);d={};a=[];tired=0;ar=dict(hrv=0,rhr=0,stress=0,sleep=0,steps=0)
    for i in range(371):
        k=T0+dt.timedelta(i)
        for q in ar:ar[q]=.35*ar[q]+r.gauss(0,.94)                       # real days are alike: a good night is often followed by another
        we=k.weekday()>4;sl=min(10,max(4,6.95+.8*ar['sleep']));hard=r.random()<.35;st_=33+6*ar['stress']-eff*7*we
        d[k.isoformat()]=dict(sleep=round(sl,2),hrv=round(50+4*ar['hrv']+eff*((3 if sl>=7 else -3)-4*tired)),rhr=round(51+1.4*ar['rhr']+eff*(1.7 if sl<7 else 0)),stress=round(st_),steps=max(500,round(8000+2300*ar['steps'])),mod=50 if hard else 4,vig=0,act=400,rest=1700,bmax=min(100,round(80+9*r.gauss(0,1))))
        if hard:a.append(dict(date=k.isoformat()+r.choice(['T07:00','T18:30']),type=r.choice(KINDS),min=50,hr=130,km=8))
        tired=hard
    return d,a
def every(D):
    q=lambda k:sorted(x for x in (I.View(D).v(k,n) for n in range(180)) if x is not None);out=[]
    for o in I.MEASURES:
        for on in ([5,6],[0],[4],[6],[1,2,3]):out.append(dict(outcome=o,factor='weekday',on=[I.WEEK[i] for i in on]))
        for sp in('Run','Cycle','Walk'):out+=[dict(outcome=o,factor='sport',sport=sp,lag=l) for l in(0,1)]
        for t in I.PARTS:out+=[dict(outcome=o,factor='time',part=t,lag=l) for l in(0,1)]
        for f in('sleep','hrv','rhr','stress','steps','intensity'):
            v=q(f)
            for p,op,days,l in itertools.product((.3,.5,.7),('above','below'),(1,2),(0,1)):out.append(dict(outcome=o,factor=f,op=op,value=v[int(len(v)*p)],days=days,lag=l))
    return list({json.dumps(s,sort_keys=True):s for s in map(I.spec,out) if s}.values())
def greedy(D):
    seen,V,best=I.seen_by_ai(D),I.View(D),[]
    for sp in every(D):
        h,l=I.sides(V,sp);H,L=V.rows(sp['outcome'],h,l,sp['lag'],180,seen)
        if min(len(H),len(L))>=8:best.append((abs(I.welch([r[2] for r in H],[r[2] for r in L])),json.dumps(sp)))
    out={}
    for t,s in sorted(best,reverse=True):out.setdefault(I.name(json.loads(s)),json.loads(s))
    return list(out.values())[:8]
def year(seed,eff):
    d,a=person(seed,eff);rows=[];tried={};nid=0;log=[];empty=0;active=[]
    for w in range(1,53):
        t=T0+dt.timedelta(7*w);D=I.Data({k:v for k,v in d.items() if k<=t.isoformat()},[x for x in a if x['date'][:10]<=t.isoformat()],t)
        found=I.findings(D);known={j['kind']:j for _,_,j,fb in rows if j.get('spec') and not j.get('gone')}
        found+=[f for f in (I.idea(D,j['spec'],'',fresh=False) for j in known.values()) if f]
        if len(D.d)>=I.START and len(known)<6:
            for sp in greedy(D):
                n=I.name(sp)
                if n in known or w-tried.get(n,-9)<I.AGAIN/7:continue
                f=I.idea(D,sp)
                if f:found.append(f)
                else:tried[n]=w
        up,top=I.settle(found,rows,t);items=I.pick(top);u=dict(up)
        rows=[(i,m,u.get(i,j),fb) for i,m,j,fb in rows if i not in {f['old'] for f in items}]
        for f in items:nid+=1;rows.insert(0,(nid,t.isoformat(),{k:v for k,v in f.items() if k!='old'},None));log.append((w,f))
        empty+=not items;active.append(sum(not j['live'] and not j.get('gone') for _,_,j,_ in rows))
    return log,rows,empty,active
if __name__=='__main__':
    eff,lo,hi=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]);early=likely=ai=n=0;first=[];fp=[];we=[];E=[];rep=[];act=[];kinds=collections.Counter();life=collections.Counter()
    for s in range(lo,hi):
        log,rows,e,ac=year(s,eff);n+=1;E.append(e);act.append(ac[-1])
        pat=[(w,f) for w,f in log if not f['live']];kinds.update(f['kind']+':'+str(f['stage'])+(':'+f['news'] if f['news'] else '') for _,f in pat)
        early+=len({f['kind'] for _,f in pat if f['stage']==1});likely+=len({f['kind'] for _,f in pat if f['stage']>1 and not f.get('spec')});ai+=len({f['kind'] for _,f in pat if f.get('spec')})
        first.append(min([w for w,_ in log] or [99]));fp.append(min([w for w,_ in pat] or [99]));we.append(min([w for w,f in log if f['kind'].startswith('ai_stress_weekday')] or [99]))
        sn=set();o=0
        for w,f in pat:o+=f['kind'] in sn and not f['news'];sn.add(f['kind'])
        rep.append(o/max(1,len(pat)));life.update('gone' if j.get('gone') else 'active' for _,_,j,_ in rows if not j['live'])
    print(json.dumps(dict(effect=eff,people=n,early_kinds=early/n,likely_kinds=likely/n,ai_kinds=ai/n,first=first,first_pattern=fp,weekend_found=we,empty=st.mean(E),repeats=st.mean(rep),active_end=act,life=life)));print(kinds.most_common(40))
