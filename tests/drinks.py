"""Synthetic people: a real effect of alcohol and late caffeine is found, no effect is not, and nothing about drinks reaches the AI prompt."""
import where
import sys,random,datetime as dt,json
import reference as insights
T=dt.date(2026,12,25)
def person(seed,eff):
    r=random.Random(seed);days={};alc=late=0
    for n in range(200,-1,-1):
        d={'hrv':r.gauss(52,4)-eff*7*alc,'sleep':r.gauss(7.3,.6)-eff*.8*late-eff*.7*alc,'rhr':r.gauss(50,1.5),'stress':r.gauss(35,5),'steps':8000}
        alc=r.random()<.28;late=r.random()<.35
        if r.random()<.9:d.update(logged=1,alc=14*alc,caf=95+63*late,late=63*late)
        else:pass
        days[(T-dt.timedelta(n)).isoformat()]=d
    return insights.Data(days,[],T)
hit=lambda e:[sorted(f['kind'] for f in insights.findings(person(s,e)) if insights.private(f)) for s in range(40)]
a,b=hit(1),hit(0);print('found with effect',{k:sum(k in x for x in a) for k in('in_alcohol_hrv','in_alcohol_sleep','in_caffeine_sleep')},'of 40; false alarms',sum(map(bool,b)),'of 40')
D=person(1,1);f=insights.findings(D);[print(' ',x['title'],'|',x['text'],'|',x['tip'],'|',x['based']) for x in f if insights.private(x)]
p=insights.prompt(*insights.week(D),insights.settle(f,[],T)[1]);print('prompt clean',not any(w in p.lower() for w in('alcohol','caffeine','in_')))
