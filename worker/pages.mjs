// Puts the built pages into public/, with the few lines that make them an installable app.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
const here = new URL("./", import.meta.url), dist = new URL("../web/dist/", here), to = new URL("public/", here), read = (f) => readFileSync(new URL(f, dist), "utf8")
rmSync(to, { recursive: true, force: true }); mkdirSync(to)
const put = (f, text) => writeFileSync(new URL(f, to), text), head = (html, more) => html.replace("<head>", "<head>" + more)
put("index.html", head(read("index.html"), `<script>window.FIT_SERVER=2</script>
<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon-180.png"><link rel="apple-touch-icon" href="/icon-180.png">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="PanaFit"><meta name="robots" content="noindex">`))
put("admin.html", head(read("admin.html"), `<script>window.FIT_SERVER=2</script><link rel="icon" href="/icon-180.png"><meta name="robots" content="noindex">`))      // the page itself is empty; everything on it needs the password
put("privacy.html", read("privacy.html"))
for (const n of [180, 512]) copyFileSync(new URL(`icons/icon-${n}.png`, here), new URL(`icon-${n}.png`, to))
put("manifest.webmanifest", JSON.stringify({ name: "PanaFit", short_name: "PanaFit", start_url: "/", display: "standalone", background_color: "#5b3df5", theme_color: "#5b3df5", icons: [180, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" })) }))
put("_headers", `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Strict-Transport-Security: max-age=31536000
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'
/manifest.webmanifest
  Content-Type: application/manifest+json
/icon-*
  Cross-Origin-Resource-Policy: cross-origin
`)
console.log("worker/public is ready")
