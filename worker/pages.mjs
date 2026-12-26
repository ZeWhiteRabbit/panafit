// Puts the built pages into public/, with the few lines that make them an installable app.
import { createHash } from "node:crypto"
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
const here = new URL("./", import.meta.url), dist = new URL("../web/dist/", here), to = new URL("public/", here), read = (f) => readFileSync(new URL(f, dist), "utf8")
rmSync(to, { recursive: true, force: true }); mkdirSync(to)
const put = (f, text) => writeFileSync(new URL(f, to), text), head = (html, more) => html.replace("<head>", "<head>" + more)
put("index.html", head(read("index.html"), `<script>window.FIT_SERVER=2</script>
<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon-180.png"><link rel="apple-touch-icon" href="/icon-180.png">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="PanaFit"><meta name="robots" content="noindex">`))
put("admin.html", head(read("admin.html"), `<script>window.FIT_SERVER=2</script><link rel="icon" href="/icon-180.png"><meta name="robots" content="noindex">`))      // the page itself is empty; everything on it needs the password
put("privacy.html", read("privacy.html")); put("terms.html", read("terms.html"))
put("404.html", read("terms.html").replace(/<title>.*?<\/title>/, "<title>Not found, PanaFit</title>").replace(/<main>.*<\/main>/s, `<main><h1>There is nothing here</h1><p>The address may be mistyped, or the page has moved.</p><p><a href="/">Open PanaFit</a></p></main>`))
mkdirSync(new URL(".well-known/", to))
put(".well-known/security.txt", `# Found a weakness in PanaFit? Thank you for telling us. How to test and what happens next: see Policy.
Contact: mailto:panafit@panalabs.xyz
Expires: 2027-12-01T00:00:00.000Z
Preferred-Languages: en
Canonical: https://panafit.panalabs.xyz/.well-known/security.txt
Policy: https://www.panalabs.xyz/panafit/security
`)
// Only the scripts that are in these pages may run, each known by its fingerprint. A script that somebody smuggles in does not run.
const scripts = [...new Set(["index.html", "admin.html"].flatMap((f) => [...readFileSync(new URL(f, to), "utf8").matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`)))].join(" ")
for (const n of [180, 512]) copyFileSync(new URL(`icons/icon-${n}.png`, here), new URL(`icon-${n}.png`, to))
put("manifest.webmanifest", JSON.stringify({ name: "PanaFit", short_name: "PanaFit", start_url: "/", display: "standalone", background_color: "#5b3df5", theme_color: "#5b3df5", icons: [180, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" })) }))
put("_headers", `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-site
  Content-Security-Policy: default-src 'self'; script-src ${scripts}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'
/manifest.webmanifest
  Content-Type: application/manifest+json
/.well-known/security.txt
  Content-Type: text/plain; charset=utf-8
`)
console.log("worker/public is ready")
