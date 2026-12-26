/** The same table as web/src/lib/sports.ts: change both together. The first match wins. */
export const SPORTS: [string, RegExp][] = ([
  ["Multisport", "triathlon|duathlon|swim_?run|multi_?sport"], ["Table tennis", "table_?tennis|ping_?pong"], ["Padel", "padel|paddel|paddle_?ball"], ["Pickleball", "pickle"], ["Badminton", "badminton"],
  ["Squash", "squash|racquet"], ["Tennis", "tennis"], ["American football", "american_?football"], ["Football", "soccer|football"], ["Basketball", "basketball"], ["Volleyball", "volleyball"], ["Handball", "handball"],
  ["Rugby", "rugby"], ["Hockey", "hockey"], ["Baseball", "baseball|softball"], ["Cricket", "cricket"], ["Lacrosse", "lacrosse"], ["Golf", "golf"], ["Ultimate", "ultimate"], ["Horse riding", "horse|equest"], ["Archery", "archer"],
  ["Cross-country ski", "cross_?country_?((classic|skate)_?)?ski|xc_?(classic|skate|ski)|skate_?ski|nordic_?ski"], ["Snowshoe", "snow_?shoe"], ["Ski", "(^|_)ski(ing)?(_|$)"], ["Snowboard", "snowboard"],
  ["Ice skate", "ice_?skat|^skating"], ["Inline skate", "skat"], ["Surf", "surf|kite_?board"], ["Sail", "sail"], ["Snorkel and dive", "snorkel|(^|_)div(e|ing)|scuba"], ["SUP", "paddle_?board|stand_?up_?paddl|(^|_)sup(_|$)"],
  ["Kayak", "kayak|canoe|paddl"], ["Row", "(^|_)row(ing)?(_|$)"], ["Swim", "swim|open_?water"], ["Hand cycle", "hand_?cycl"], ["Cycle", "(^|_|bi)cycl(e|ing)?(_|$)|bik(e|ing)|mtb|bmx|(^|_)ride|cyclocross|spinning"],
  ["Hike", "hik|ruck|mountaineer"], ["Walk", "walk"], ["Run", "(^|_)run(ning)?(_|$)|treadmill|obstacle|canicross"], ["Stairs", "stair|floor_?climb"], ["Climb", "climb|boulder"], ["HIIT", "hiit"], ["Elliptical", "elliptical"],
  ["Jump rope", "jump_?rope"], ["Boxing", "boxing"], ["Martial arts", "martial|(^|_)mma|judo|karate"], ["Dance", "danc"], ["Strength", "strength|gym|weight"], ["Cardio", "cardio|fitness_?equipment"], ["Yoga", "yoga"], ["Pilates", "pilates"],
  ["Mobility", "mobility|stretch|flexib"], ["Breathwork", "breath|meditat"],
] as [string, string][]).map(([n, p]) => [n, new RegExp(p, "i")])
const SOFT = ["Mobility", "Yoga", "Pilates"]
export const VERB: Record<string, string> = { Run: "Running", Swim: "Swimming", Cycle: "Cycling", SUP: "Paddle boarding", Kayak: "Kayaking", Hike: "Hiking", Walk: "Walking", Row: "Rowing", Ski: "Skiing", Climb: "Climbing", "Inline skate": "Inline skating", Surf: "Surfing", Sail: "Sailing", Snowboard: "Snowboarding", "Cross-country ski": "Cross-country skiing", "Ice skate": "Ice skating", Snowshoe: "Snowshoeing", "Hand cycle": "Hand cycling", "Snorkel and dive": "Snorkelling and diving", Stairs: "Stair training", Strength: "Strength training", Cardio: "Cardio training", Mobility: "Mobility work", Elliptical: "Elliptical training", Dance: "Dancing" }
export const sport = (t: string) => { const x = t.trim().replace(/[\s-]+/g, "_"); return SPORTS.find(([, p]) => p.test(x))?.[0] ?? "Other" }
/** A planned stretch is also done with yoga or Pilates. */
export const kin = (a: string, b: string) => a === b || (SOFT.includes(a) && SOFT.includes(b))
export const spoken = (name: string) => { const v = VERB[name] ?? name; return name === "HIIT" || name === "American football" ? v : v.toLowerCase() }
