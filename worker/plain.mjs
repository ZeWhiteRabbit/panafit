// Writes src/plain.ts: words that belong to the prompts and the data, not to a person. A member called May still gets a plan for May.
import { readFileSync, writeFileSync } from "node:fs"
const more = `age april august bike body coach cycle date day days december easy february friday goal goals group hard hike hill january july june long march may mobility moderate monday name november october paddle plan question ride run
saturday september session sport steps strength sunday swim team test thursday today tuesday user walk wednesday week weight wants you your`
// only what stands between quotation marks, not the code around it: "mark" and "max" are also names
const texts = (code) => (code.replace(/\/\/ .*|\/\*[^]*?\*\//g, "").match(/"[^"\n]*"|`[^`]*`/g) ?? []).join(" ").replace(/\$\{[^}]*\}/g, " ")
const words = new Set([...["insights", "sports"].flatMap((f) => texts(readFileSync(new URL(`src/${f}.ts`, import.meta.url), "utf8")).toLowerCase().match(/[a-z]{2,}/g)), ...more.split(/\s+/)])
const text = `// Written by plain.mjs. Do not change it by hand.\nexport const PLAIN = "${[...words].sort().join(" ")}"\n`, to = new URL("src/plain.ts", import.meta.url)
if (process.argv[2] === "--check") { if (readFileSync(to, "utf8") !== text) { console.error("worker/src/plain.ts is out of date. Run: node worker/plain.mjs"); process.exit(1) } } else writeFileSync(to, text)
