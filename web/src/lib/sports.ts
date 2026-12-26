/** Every sport the app knows: name, group, how trackers call it, and what else it covers. The first match wins, so narrow names come first.
 *  insights.py has the same table: change both together (ptest/sports.py compares them). */
export type Sport = { name: string; group: string; re: RegExp; also?: string }
const S = (name: string, group: string, re: string, also?: string): Sport => ({ name, group, re: new RegExp(re, "i"), also })
export const TABLE: Sport[] = [
  S("Multisport", "On foot and wheels", "triathlon|duathlon|swim_?run|multi_?sport", "triathlon, swimrun"),
  S("Table tennis", "Racket sports", "table_?tennis|ping_?pong"),
  S("Padel", "Racket sports", "padel|paddel|paddle_?ball", "a racket sport"),
  S("Pickleball", "Racket sports", "pickle"),
  S("Badminton", "Racket sports", "badminton"),
  S("Squash", "Racket sports", "squash|racquet", "racquetball"),
  S("Tennis", "Racket sports", "tennis", "platform tennis"),
  S("American football", "Team sports", "american_?football"),
  S("Football", "Team sports", "soccer|football", "soccer"),
  S("Basketball", "Team sports", "basketball"),
  S("Volleyball", "Team sports", "volleyball"),
  S("Handball", "Team sports", "handball"),
  S("Rugby", "Team sports", "rugby"),
  S("Hockey", "Team sports", "hockey", "ice, field"),
  S("Baseball", "Team sports", "baseball|softball", "softball"),
  S("Cricket", "Team sports", "cricket"),
  S("Lacrosse", "Team sports", "lacrosse"),
  S("Golf", "Outdoor", "golf", "disc golf"),
  S("Ultimate", "Team sports", "ultimate", "frisbee"),
  S("Horse riding", "Outdoor", "horse|equest"),
  S("Archery", "Outdoor", "archer"),
  S("Cross-country ski", "Winter", "cross_?country_?((classic|skate)_?)?ski|xc_?(classic|skate|ski)|skate_?ski|nordic_?ski", "classic, skate, indoor"),
  S("Snowshoe", "Winter", "snow_?shoe"),
  S("Ski", "Winter", "(^|_)ski(ing)?(_|$)", "downhill, touring"),
  S("Snowboard", "Winter", "snowboard"),
  S("Ice skate", "Winter", "ice_?skat|^skating"),
  S("Inline skate", "Outdoor", "skat", "inline, roller"),
  S("Surf", "Water", "surf|kite_?board", "windsurf, kitesurf"),
  S("Sail", "Water", "sail"),
  S("Snorkel and dive", "Water", "snorkel|(^|_)div(e|ing)|scuba"),
  S("SUP", "Water", "paddle_?board|stand_?up_?paddl|(^|_)sup(_|$)", "stand-up paddle board"),
  S("Kayak", "Water", "kayak|canoe|paddl", "canoe, other boats with a paddle"),
  S("Row", "Water", "(^|_)row(ing)?(_|$)", "on water, indoor"),
  S("Swim", "Water", "swim|open_?water", "pool, open water"),
  S("Hand cycle", "On foot and wheels", "hand_?cycl", "outdoor, indoor"),
  S("Cycle", "On foot and wheels", "(^|_|bi)cycl(e|ing)?(_|$)|bik(e|ing)|mtb|bmx|(^|_)ride|cyclocross|spinning", "road, gravel, mountain, indoor, e-bike"),
  S("Hike", "On foot and wheels", "hik|ruck|mountaineer", "mountaineering, rucking"),
  S("Walk", "On foot and wheels", "walk", "indoor, with a dog"),
  S("Run", "On foot and wheels", "(^|_)run(ning)?(_|$)|treadmill|obstacle|canicross", "trail, track, treadmill, obstacle"),
  S("Stairs", "Gym", "stair|floor_?climb", "stair stepper, floor climb"),
  S("Climb", "Outdoor", "climb|boulder", "indoor, bouldering"),
  S("HIIT", "Gym", "hiit"),
  S("Elliptical", "Gym", "elliptical"),
  S("Jump rope", "Gym", "jump_?rope"),
  S("Boxing", "Gym", "boxing"),
  S("Martial arts", "Gym", "martial|(^|_)mma|judo|karate"),
  S("Dance", "Gym", "danc"),
  S("Strength", "Gym", "strength|gym|weight", "weights"),
  S("Cardio", "Gym", "cardio|fitness_?equipment", "gym machines, classes"),
  S("Yoga", "Mind and body", "yoga"),
  S("Pilates", "Mind and body", "pilates"),
  S("Mobility", "Mind and body", "mobility|stretch|flexib", "stretching"),
  S("Breathwork", "Mind and body", "breath|meditat", "meditation"),
]
export const GROUPS = ["On foot and wheels", "Water", "Gym", "Mind and body", "Racket sports", "Team sports", "Winter", "Outdoor"]
/** In the order people see them. */
const ORDER = ["Walk", "Run", "Hike", "Cycle", "Hand cycle", "Multisport", "Swim", "SUP", "Kayak", "Row", "Strength", "Cardio", "HIIT", "Football", "Tennis", "Padel", "Ski"]
const rank = (n: string) => { const i = ORDER.indexOf(n); return i < 0 ? 99 : i }
export const SPORTS = GROUPS.flatMap((g) => TABLE.filter((s) => s.group === g).sort((a, b) => rank(a.name) - rank(b.name)).map((s) => s.name))
export const POPULAR = ["Walk", "Run", "Cycle", "Swim", "Hike", "SUP", "Strength", "Yoga"]
export const BASE = ["Walk", "Run", "Swim", "Cycle", "SUP", "Kayak", "Hike"]                    // sports with their own starter sessions
export const DISTANCE = [...BASE, "Row", "Cross-country ski"]
export const about = (name: string) => TABLE.find((s) => s.name === name)
export const sportOf = (type: string) => { const t = type.trim().replace(/[\s-]+/g, "_"); return TABLE.find((s) => s.re.test(t))?.name ?? "Other" }
export const lower = (n: string) => (["HIIT", "SUP", "American football"].includes(n) ? n : n.toLowerCase())
/** Names from before the list was sorted out. */
export const renamed = (n: string) => (n === "Paddle" ? "SUP" : n === "Skate" ? "Inline skate" : n)
/** A planned stretch is also done with yoga or Pilates. */
const SOFT = ["Mobility", "Yoga", "Pilates"]
export const kin = (a: string, b: string) => a === b || (SOFT.includes(a) && SOFT.includes(b))
