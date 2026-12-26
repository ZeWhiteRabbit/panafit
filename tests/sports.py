"""The app and the server must name workouts the same way, and every activity type must land on the right sport."""
import where
import sys,json,subprocess
import reference as insights
W='''running:Run track_running:Run trail_running:Run treadmill_running:Run street_running:Run indoor_running:Run ultra_run:Run virtual_run:Run obstacle_run:Run canicross:Run
cycling:Cycle road_biking:Cycle mountain_biking:Cycle gravel_cycling:Cycle indoor_cycling:Cycle virtual_ride:Cycle e_bike_fitness:Cycle e_bike_mountain:Cycle bmx:Cycle cyclocross:Cycle recumbent_cycling:Cycle downhill_biking:Cycle track_cycling:Cycle bicycling:Cycle handcycling:Hand_cycle indoor_handcycling:Hand_cycle motorcycling:Other motorcycling_v2:Other motocross:Other
lap_swimming:Swim open_water_swimming:Swim swimming:Swim swimrun:Multisport triathlon:Multisport multi_sport:Multisport duathlon:Multisport
walking:Walk casual_walking:Walk speed_walking:Walk indoor_walking:Walk hiking:Hike rucking:Hike mountaineering:Hike
strength_training:Strength indoor_cardio:Cardio fitness_equipment:Cardio hiit:HIIT elliptical:Elliptical stair_climbing:Stairs floor_climbing:Stairs indoor_climbing:Climb rock_climbing:Climb bouldering:Climb jump_rope:Jump_rope boxing:Boxing mixed_martial_arts:Martial_arts mma:Martial_arts dance:Dance
yoga:Yoga pilates:Pilates mobility:Mobility breathwork:Breathwork meditation:Breathwork
rowing:Row rowing_v2:Row indoor_rowing:Row kayaking:Kayak kayaking_v2:Kayak stand_up_paddleboarding:SUP stand_up_paddleboarding_v2:SUP paddling:Kayak sup:SUP canoeing:Kayak paddle_boarding:SUP paddleball:Padel paddle_tennis:Tennis surfing:Surf surfing_v2:Surf windsurfing:Surf kiteboarding:Surf wind_kite_surfing:Surf sailing:Sail sailing_v2:Sail snorkeling:Snorkel_and_dive apnea_diving:Snorkel_and_dive single_gas_diving:Snorkel_and_dive scuba:Snorkel_and_dive
resort_skiing_snowboarding_ws:Ski resort_skiing:Ski backcountry_skiing:Ski skiing:Ski resort_snowboarding:Snowboard backcountry_snowboarding:Snowboard cross_country_skiing_ws:Cross-country_ski skate_skiing_ws:Cross-country_ski snow_shoe_ws:Snowshoe skating_ws:Ice_skate ice_skating:Ice_skate inline_skating:Inline_skate snowmobiling:Other
tennis:Tennis tennis_v2:Tennis platform_tennis:Tennis table_tennis:Table_tennis padel:Padel paddelball:Padel pickleball:Pickleball badminton:Badminton squash:Squash racquetball:Squash
soccer:Football american_football:American_football basketball:Basketball volleyball:Volleyball rugby:Rugby ice_hockey:Hockey field_hockey:Hockey baseball:Baseball softball:Baseball cricket:Cricket lacrosse:Lacrosse ultimate_disc:Ultimate handball:Handball
golf:Golf disc_golf:Golf horseback_riding:Horse_riding archery:Archery hunting_fishing:Other fishing:Other gaming:Other other:Other Lap~Swimming:Swim Trail~Running:Run Pool~Swim:Swim Stand~Up~Paddleboarding:SUP Open~Water~Swimming:Swim Cross~Country~Classic~Skiing:Cross-country_ski'''.split()
P=[(a.replace('~',' '),b.replace('_',' ')) for a,b in(x.rsplit(':',1) for x in W)]
bad=[(a,b,insights.sport(a)) for a,b in P if insights.sport(a)!=b]
js=subprocess.run(['npx','esbuild','src/lib/sports.ts','--format=esm','--outfile=/tmp/sports.mjs'],cwd=where.WEB,capture_output=True,text=True)
r=subprocess.run(['node','--input-type=module','-e','import {sportOf,SPORTS,TABLE,GROUPS,POPULAR,BASE,DISTANCE} from "/tmp/sports.mjs";console.log(JSON.stringify({n:%s.map(sportOf),S:SPORTS,T:TABLE.map(s=>[s.name,s.re.source]),ok:[...POPULAR,...BASE,...DISTANCE].every(x=>SPORTS.includes(x))}))'%json.dumps([a for a,_ in P])],capture_output=True,text=True)
j=json.loads(r.stdout);print('python wrong',bad);print('js wrong',[(a,b,c) for (a,b),c in zip(P,j['n']) if b!=c]);print('same table',[t[0] for t in j['T']]==[n for n,_ in insights.SPORTS],'all listed',len(j['S']),len(j['T']),j['ok'],len(P),'types')
