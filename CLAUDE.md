# Working on PanaFit
Read `README.md` and `docs/technical-documentation.md` first. These rules hold for every change, whoever makes it.

## Everything goes to GitHub
- This repository is the source of truth for the app. Start with `git pull`, and finish with a commit and a push. Nothing stays only on a computer or in a chat.
- The repository is meant to be public. The websites (www.panalabs.xyz and /panafit) are not part of it: they live in the private repositories `panalabs-website` and `panafit-website`. Nothing from there comes here.
- Commit messages say what changed for people, in one plain sentence.

## Every version has a number and a changelog
- The app and the administration page have their own numbers. What members notice goes to the top of `web/src/lib/versions.json`, and what only the owner notices to the top of `web/src/lib/admin-versions.json`. The update windows, the News page, the Versions page, `CHANGELOG.md` and `CHANGELOG-ADMIN.md` all come from them. Both go online together.
- Middle number up for something new, last number up for a repair. Then run `tools/changelog.py`. Never edit the changelogs by hand.
- `tools/release.sh browser` tests and pushes. The owner then starts **Actions > Release** on GitHub, which tests again, sets the tags `vX.Y.Z` and `admin-vX.Y.Z` and moves the branch `live`. Cloudflare puts `live` online. Only the owner releases, and nobody pushes to `live`.
- A released version is never changed. A mistake is repaired with the next number.
- What is planned or done goes into `docs/progress.json`. Then run `tools/progress.py`, which writes `ROADMAP.md`.

## No data is ever lost
- A change to a database is a new list at the end of `STEPS` in `worker/src/hub.ts` or `worker/src/member.ts`. A released step is never edited.
- Older versions must be able to run on the changed tables, because a rollback in Cloudflare changes only the code: add columns and tables, and remove them only a version after the code stopped using them.
- The Content Security Policy in `worker/pages.mjs` allows only the scripts it finds in the built pages, by their fingerprint. Nothing at Cloudflare may change the pages on the way: email obfuscation, Rocket Loader, automatic HTTPS rewrites and Web Analytics stay off for panalabs.xyz.
- Durable Object classes are never renamed or deleted in `worker/wrangler.jsonc`: that deletes their data.

## Never in this repository
Keys, tokens, passwords, real tracker exports, debug files, real people. `tools/secrets.sh` looks for the usual ones. If a key ever gets in, replace the key; removing the commit is not enough.

## Privacy promises that code must keep
- Members see only their own data. The owner sees accounts, never health data. Health data is only in `Member`, never in `Hub`.
- Everything is stored in the EU: `JURISDICTION` stays `eu`.
- What goes to Anthropic never identifies a person. Drinks, nicotine and the Health Score are never sent.
- Health consent and AI consent are separate, and nothing is ticked beforehand.
- An unconfirmed email address never gets a link for a new password, or an email of the owner: it could belong to a stranger.
- News by email goes only to members who asked for it, and every such email can be stopped with a click. Emails hold no pictures and nothing that reports back.
- A change to what is stored or sent changes `web/src/privacy.html` and `POLICY` in `worker/src/env.ts`, and also `trust.py` in `panafit-website` and the data protection file (a private Claude document of the owner).
- The privacy policy and the terms speak as PanaFit: "we". The owner's name stands there once, because the GDPR asks who is responsible.
- Data from a service that forbids AI (Withings) is never sent to Anthropic, whatever the member chose. `ai` in `LOGINS` and `person.ai_shut` decide that.
- AI for other members stays off until the owner says on the administration page that the commissioner in Cyprus was told about the transfer (Law 125(I)/2018, section 17). `aiFor` in `worker/src/hub.ts` decides that.

## Words
PanaFit works with health data in general. Brand names of trackers appear where somebody picks their own, and all are treated alike. The one exception is the line "With data from …" (`From` in `web/src/components/head.tsx`): services like Garmin require it below the title of every page that shows their data or something made from it. Never remove it.

The names are written PanaLabs and PanaFit, in one word with two capitals. Later apps follow the pattern: PanaTravel, PanaFinance. Addresses, repositories and code stay in small letters.

## Documents
`docs/` holds copies of the guides that also exist as Claude documents. Change both together.
