"""The insights of the app (TypeScript) against the second version (Python), on the same made-up people: every card, idea, prompt and plan change must be the same."""
import sys,json,datetime as dt,subprocess,random,re,tempfile,os
sys.dont_write_bytecode=True
import patterns as P,reference as I
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));TMP=tempfile.mkdtemp()
cases=[]
for seed in range(40):
    eff=[0,1,.5,1.6][seed%4];d,a=P.person(seed,eff);r=random.Random(seed)
    for i,k in enumerate(d):
        if i%3==0:d[k].update(logged=1,alc=14 if i%2 else 0,caf=90,late=60 if i%4==0 else 0)
        if r.random()<.06:d[k].pop('sleep')
        if r.random()<.04:d[k].pop('hrv')
    for q in a:q['type']=r.choice(['running','cycling','walking','lap_swimming','yoga','strength_training']);q['min']=r.choice([20,35,50,75]);q['km']=round(q['min']*r.uniform(.1,.2),2);q['hr']=r.choice([110,125,140,155])
    for w in (6,11,20,33,52):
        t=P.T0+dt.timedelta(7*w-r.randrange(3));days={k:v for k,v in d.items() if k<=t.isoformat()};acts=[x for x in a if x['date'][:10]<=t.isoformat()]
        start=t-dt.timedelta(t.weekday()+7*r.randrange(1,5));plan=dict(start=start.isoformat(),weeks=[dict(sessions=[dict(day=dd,sport=r.choice(['Run','Cycle','Mobility','Swim']),title=f'S{dd}',minutes=r.choice([20,30,45]),level=r.choice(['easy','moderate','hard']),steps=['x 5 min','y']) for dd in sorted(r.sample(range(7),3))]) for _ in range(5)])
        marks={(start+dt.timedelta(r.randrange(30))).isoformat():r.random()<.6 for _ in range(6)}
        D=I.Data(days,acts,t);specs=[json.loads(x) for x in {json.dumps(s,sort_keys=True) for s in r.sample(P.every(D),60)}]
        F=I.findings(D,plan,marks);wk=I.week(D,plan,marks);ids=[I.idea(D,s,'Keep 1 calm morning',fresh=f) for s in specs for f in(True,False)]
        cards=[(i,(t-dt.timedelta(7*(1+i%5))).isoformat(),{**f,'best':r.choice([1,2,3]),'miss':r.choice([0,1,2])},r.choice([None,None,'no','yes'])) for i,f in enumerate([x for x in I.findings(I.Data({k:v for k,v in days.items() if k<=(t-dt.timedelta(21)).isoformat()},[x for x in acts if x['date'][:10]<=(t-dt.timedelta(21)).isoformat()],t-dt.timedelta(21)))])]
        U,N=I.settle(F,cards,t);past=I.plan_history(D,plan,marks);n=(t-dt.timedelta(t.weekday())+dt.timedelta(7)-start).days//7;coming=plan['weeks'][n]['sessions'] if 0<=n<5 else []
        A=[json.dumps({'change':c,'why':'You missed 2 of them.'}) for c in ({'kind':'move','day':I.WEEK[coming[0]['day']],'to':'Sunday'},{'kind':'minutes','day':I.WEEK[coming[0]['day']],'minutes':17,'steps':['a']},{'kind':'easier','day':I.WEEK[coming[1]['day']],'level':'easy','steps':['q']},{'kind':'rest','day':I.WEEK[coming[2]['day']]},None)] if coming else []
        cases.append(dict(inp=dict(days=days,acts=acts,today=t.isoformat(),plan=plan,marks=marks,specs=specs,cards=cards,answers=A,coming=coming),
            out=dict(F=F,wk=wk,ids=ids,U=U,N=N,P=I.pick(N),past=past,prompt=I.prompt(*wk,N),search=I.search_prompt(D,[f['title'] for f in F]),pp=I.plan_prompt(D,past,coming,{'planAround':'knee é'}),ch=[I.plan_change(x,coming) for x in A],names=[I.name(s) for s in specs])))
json.dump([c['inp'] for c in cases],open(TMP+'/in.json','w'))
open(TMP+'/run.ts','w').write('''import * as I from "/home/claude/panafit/worker/src/insights";import {day} from "/home/claude/panafit/worker/src/num";import fs from "node:fs";
const out=JSON.parse(fs.readFileSync(process.argv[2]+"/in.json","utf8")).map((c:any)=>{const t=day(c.today),D=new I.Data(c.days,c.acts,t),F=I.findings(D,c.plan,c.marks),wk=I.week(D,c.plan,c.marks),cards=c.cards.map(([id,made,j,fb]:any)=>({id,made,j,fb})),[U,N]=I.settle(F,cards,t),past=I.planHistory(D,c.plan,c.marks);
return{F,wk,ids:c.specs.flatMap((s:any)=>[true,false].map(f=>I.idea(D,s,"Keep 1 calm morning",f))),U,N,P:I.pick(N),past,prompt:I.prompt(wk[0],wk[1],N),search:I.searchPrompt(D,F.map(f=>f.title)),pp:I.planPrompt(D,past,c.coming,{planAround:"knee é"}),ch:c.answers.map((x:string)=>I.planChange(x,c.coming)),names:c.specs.map(I.name)}});fs.writeFileSync(process.argv[2]+"/out.json",JSON.stringify(out))'''.replace('/home/claude/panafit',ROOT))
subprocess.run([ROOT+'/worker/node_modules/.bin/esbuild',TMP+'/run.ts','--bundle','--platform=node','--format=esm','--outfile='+TMP+'/run.mjs','--log-level=error'],check=True);subprocess.run(['node',TMP+'/run.mjs',TMP],check=True)
def norm(x):
    if isinstance(x,dict):return {k:norm(v) for k,v in x.items()}
    if isinstance(x,(list,tuple)):return [norm(v) for v in x]
    if isinstance(x,bool) or x is None:return x
    if isinstance(x,float):return round(x,6)+0
    if isinstance(x,int):return x
    x=re.sub(r'(?<=\d)\.0(?!\d)','',x);x=re.sub(r'([:,]) ',r'\1',x);return re.sub(r'\\u([0-9a-f]{4})',lambda m:chr(int(m[1],16)),x)
new=json.load(open(TMP+'/out.json'));bad=0;n=0;cnt=0
for c,o in zip(cases,new):
    for k,v in c['out'].items():
        n+=1;a,b=norm(json.loads(json.dumps(v))),norm(o[k]);cnt+=len(v) if k in('F','N') else sum(q is not None for q in v) if k=='ids' else 0
        if a!=b:
            bad+=1
            if bad<9:
                if isinstance(a,list):
                    for x,y in zip(a,b):
                        if x!=y:
                            print(k,'\n PY',str(x)[:700],'\n TS',str(y)[:700]);break
                    else:print(k,len(a),len(b))
                else:
                    i=next((i for i,(x,y) in enumerate(zip(a,b)) if x!=y),0);print(k,'\n PY',a[max(0,i-80):i+120],'\n TS',b[max(0,i-80):i+120])
print('passed',n-bad,'failed',bad,'| cards and ideas',cnt)
