import json,zipfile,random,datetime as dt,sys
random.seed(4);T=dt.date.today()-dt.timedelta(int(sys.argv[2]) if len(sys.argv)>2 else 0);N=420
days=[T-dt.timedelta(i) for i in range(N)][::-1];ms=lambda d,h:int(dt.datetime(d.year,d.month,d.day,h,tzinfo=dt.timezone.utc).timestamp()*1000)
u=[];s=[];h=[];a=[]
for i,d in enumerate(days):
    k=d.isoformat();late=random.random()<.4
    u.append(dict(calendarDate=k,totalSteps=random.randint(5000,14000),totalKilocalories=2400.0,activeKilocalories=520.0,bmrKilocalories=1880.0,restingHeartRate=52+(3 if late else 0),moderateIntensityMinutes=18,vigorousIntensityMinutes=9,allDayStress=dict(aggregatorList=[dict(type='AWAKE',averageStressLevel=44),dict(type='TOTAL',averageStressLevel=33)]),bodyBattery=dict(bodyBatteryStatList=[dict(bodyBatteryStatType='HIGHEST',statsValue=88),dict(bodyBatteryStatType='LOWEST',statsValue=22)])))
    sl=random.gauss(5.9 if late else 7.3,.4)*3600;s.append(dict(calendarDate=k,sleepStartTimestampGMT='x',deepSleepSeconds=int(sl*.18),lightSleepSeconds=int(sl*.6),remSleepSeconds=int(sl*.22),sleepScores=dict(overallScore=80)))
    h.append(dict(calendarDate=k,metrics=[dict(type='HR',value=55.0),dict(type='HRV',value=round(random.gauss(44 if late else 55,3)))]))
    if i%3==0:
        t=['walking','lap_swimming','cycling'][i//3%3];m,km,c=dict(walking=(60,5.5,260),lap_swimming=(35,1.5,300),cycling=(70,25,520))[t]
        a.append(dict(activityId=20000000000+i,name='Limassol '+t,activityType=t,startTimeLocal=ms(d,7),beginTimestamp=ms(d,5),duration=m*60000.0,distance=km*1e5,calories=c*4.184,avgHr=128.0,maxHr=150.0))
u.insert(3,{'retro':False})
z=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED);w=lambda n,j:z.writestr(n,json.dumps(j))
w('DI_CONNECT/DI-Connect-Aggregator/UDSFile_1.json',u[:200]);w('DI_CONNECT/DI-Connect-Aggregator/UDSFile_2.json',u[200:]);w('DI_CONNECT/DI-Connect-Wellness/1_sleepData.json',s);w('DI_CONNECT/DI-Connect-Wellness/1_healthStatusData.json',h);w('DI_CONNECT/DI-Connect-Fitness/a_0_summarizedActivities.json',[dict(summarizedActivitiesExport=a)])
w('DI_CONNECT/DI-Connect-Wellness/1_userBioMetrics.json',[dict(metaData=dict(calendarDate=days[-1-i*7].isoformat()+'T07:00:00.0'),weight=dict(weight=78000.0+i*150,timestampGMT='x')) for i in range(20)]+[dict(calendarDate=days[5].isoformat(),weight=80500),dict(calendarDate=days[6].isoformat(),vo2MaxRunning=48)])
z.writestr('DI_CONNECT/DI-Connect-User/social-profile.json','{"private":1}');z.writestr('DI_CONNECT/DI-Connect-Wellness/bad_sleepData.json','{oops')
z.close()
