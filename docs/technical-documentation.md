# PanaFit: technical documentation

For people who want to understand, change or run PanaFit. It describes version 0.21.0.

## Overview

PanaFit is one web app, one Worker and many small databases. There is no server to look after.

```mermaid
flowchart LR
  P[Phone or computer] -->|pages| S[Static files]
  P -->|/api| W[Worker]
  W --> H[(Hub: accounts,<br>sessions, statistics)]
  H --> M[(Member: one database<br>for each person)]
  H --> K[(Keeper: what a restore<br>must not undo)]
  H -->|only with consent,<br>without a name| A[Anthropic]
  H -->|codes and links| E[Cloudflare Email]
```

| Part | Made with | Where |
|---|---|---|
| App and administration page | React 19, TypeScript, Vite 7, Tailwind 4. Each page is one file with everything inside | `web/` |
| Server | A Cloudflare Worker in TypeScript, without any package at run time | `worker/src/` |
| Data | Durable Objects with SQLite, all bound to the EU | `worker/src/hub.ts`, `member.ts`, `keeper.ts` |

**Why Durable Objects?** Each member's health data is in a database of its own. A mistake in a query can then never show one person the data of another, and deleting an account deletes a whole database.

## The three kinds of databases

| Name | How many | What is in it |
|---|---|---|
| Hub | One | Accounts, sessions, invite codes, codes for emails and resets, settings, the Anthropic key if it was typed in the app, counts of use, the owner's log and the debug log. **No health data** |
| Member | One for each person | Days, workouts, weights, drinks, insights, plan, goals and the chat with the coach |
| Keeper | One | Who deleted their account or health data in the last 31 days, and how to undo a restore |

Every request goes to the Hub. It checks the session, the consent and the limits, and only then opens the database of that same person. The Worker in front does nothing but pass `/api` on.

### Tables of a member

| Table | One row is | Columns |
|---|---|---|
| `day` | A day | `d` the date, `j` its values as JSON |
| `act` | A workout | `id`, `start`, `j` |
| `weight` | A day | `d`, `kg` |
| `intake` | A drink, or nicotine | `at`, `kind` (water, caffeine, alcohol, nicotine), `n` the amount, `what` |
| `insight` | An insight | `made`, `kind`, `j`, `fb` the person's answer |
| `chat` | A question to the coach | `at`, `q`, `a` |
| `kv` | A setting | `state` (goals, plan, order of cards and so on) and the notes of the weekly job |

### Values of a day
All are optional. A value outside its range is dropped.

| Key | Meaning | Range |
|---|---|---|
| `sleep` | Hours asleep | 0 to 24 |
| `deep` | Part of it that was deep sleep | 0 to 1 |
| `hrv` | Heart rate variability at night, ms | 1 to 400 |
| `rhr` | Resting heart rate | 20 to 200 |
| `stress` | Average stress | 0 to 100 |
| `steps` | Steps | 0 to 200,000 |
| `act`, `rest` | Calories burned by moving, and at rest | 0 to 20,000 and 0 to 6,000 |
| `mod`, `vig` | Moderate and vigorous minutes | 0 to 1,440 |
| `battery`, `bmax` | Body energy in the evening, and its highest value | 0 to 100 |

A workout has `type`, `title`, `date`, `min`, `hr`, `max`, `km` and `cal`. The types are in `web/src/lib/sports.ts`.

### Changing a table
Each database keeps the number of its last step in the table `step`. When it is opened, missing steps run, each completely or not at all. Add a new list to `STEPS`, and never change one that was released.

## Add a health data source

This is the best place to start. A source turns something foreign into the days, workouts and weights above. Nothing else in the app has to know about it.

**A file that people download from their service**

1. Create `web/src/lib/sources/your-service.ts` with a function `read(files: File[])` that returns `{ days, acts, weights }`. It runs in the browser, so the file itself is never uploaded.
2. Add it to `EXPORTS` in `web/src/lib/sources/index.ts`, with the name, the page where people get the file, and the way there.
3. Write a test with a made-up file. `tests/zipmk.py` makes one, and `tests/ui.py` imports it.

`garmin-export.ts` and `activity-csv.ts` are the examples.

**A connection that brings new data by itself**

The first one works: the owner's own Garmin, in `worker/src/trackers.ts`. It uses Garmin's Personal API and a key that Garmin gives everybody for their own data. Garmin allows that key only for one's own use, so the Hub accepts it from the owner and refuses it from members. Whoever runs their own copy can use their own key there.

**Trackers with a login** are in `LOGINS` in `worker/src/trackers.ts`: Fitbit and Galaxy (Google Health API), Polar (AccessLink) and Withings (Public API). To add one, write how to ask, take, leave and read, and give it a group in `GROUPS`. The page, the switch and the way back need no change, except for the words in `HOW` in `web/src/screens/setup.tsx`.

1. `POST /api/tracker` with `{"service":"fitbit"}` or `"galaxy"` returns the address of the login (`go`). It asks for reading only, at Google with PKCE. The `state` is encrypted, names the person, and is valid for 15 minutes.
2. The company sends the person to `/api/tracker/back`. Only the person who left may come back. The Hub gets a lasting access, encrypts it and starts the first sync. Any problem ends on `#tracker-no-…`, where the app says it in plain words.
3. The access goes back to the company when somebody disconnects, takes back their permission or deletes their account.

Each group needs two secrets in Cloudflare, for example `POLAR_ID` and `POLAR_SECRET`, and its switch on the administration page.

- **Fitbit and Galaxy** share one connection, the Google Health API (`google()` in `worker/src/trackers.ts`). Fitbit and Pixel Watch keep their data at Google. Samsung offers no address on the internet: a Galaxy Watch reaches PanaFit when its owner lets Samsung Health share with the Google Health app through Health Connect. Samsung does not pass on HRV and resting heart rate this way.
- **Polar** gives one year of days, and the last 28 days of nights and workouts. The access lasts until it is taken back.
- **Withings** gives a new lasting access at every refresh, so the Member returns it and the Hub stores it (`rekey`). Withings forbids that its data goes to an AI. `person.ai_shut` holds the name of such a service, and `aiFor` in `worker/src/hub.ts` then refuses everything. It is empty again when the health data is deleted. Withings allows 10 people before a review, and the Hub stops there.

For Google, the status has to be "In production", because access given in "Testing" ends after 7 days. Up to 100 people can connect without a review by Google.

1. The Hub encrypts the access (AES-256-GCM, with a key made from its own secret) and hands it to the member's database, table `link`. Neither database is enough to read it.
2. `Member.sync` reads the last week once an hour, and when somebody opens the app. The first time it also loads the history, newest first, up to three empty months.
3. A service returns the same `days`, `acts` and `weights` as a file, and `Member.import` stores them. What somebody typed in wins over the tracker.
4. When the service refuses the access, the app asks for a new one. When the service has a problem, the pauses get longer, up to six hours.
5. Disconnecting deletes the access and keeps the data. Taking back consent or deleting the account deletes both.

For members, a service needs OAuth 2.0 with PKCE: they allow it on the page of the service, and PanaFit never sees a password. Add a `Service` to `trackers.ts`, and check its terms first. Many ask for an approval, and some forbid publishing their documentation.

**Naming the source.** Garmin's API brand guidelines ask for its name below the title of every page that shows its data or something made from it, and in exports. `From` in `web/src/components/head.tsx` does that, and the download has the field `dataFrom`.

Names of services appear only where a member picks one, and all are treated alike.

## How the numbers are made

| Number | How | Where |
|---|---|---|
| Training readiness | Sleep 28 points, HRV 26, body energy 26, resting heart rate 8, recent training 12. Body energy is the highest level of the day: 85 gives all points, 25 or less none. It already holds part of the other signals, so they give less. Without body energy in the last 28 days: sleep 35, HRV 30, resting heart rate 15, recent training 20. HRV and heart rate count against your own last 28 days. One known signal of the night is not enough for "train hard". From 75: train hard. From 50: go easy. Below: rest | `web/src/lib/store.ts` |
| Health Score | The last 7 days of sleep, movement, heart, stress and, if you log them, drinks and nicotine | `web/src/lib/health.ts` |
| Insights | Every Sunday from 18:00: groups of days are compared (for example nights after alcohol with other nights). Each finding must hold in enough days, be large enough, and hold again later | `worker/src/insights.ts` |

Insights pass from *early sign* over *likely* to *solid*, and they are dropped when they stop being true. All sums are made by the code. The AI only suggests what to compare, and every suggestion goes through the same check.

`tests/reference.py` is a second, separate version of the same rules in Python. `tests/same.py` compares both on made-up people: if you change a rule, change it in both.

## The AI

AI needs three yeses: a key from the owner, the owner's switch, and the consent of the member.

| What | When | What it gets |
|---|---|---|
| Coach | When a member asks | The question, the plan, 14 days of values, averages of a year, the age group |
| Plan | When a member asks for one | Sports, goal, free days, averages |
| Wording of insights | Sundays | The findings, as numbers |
| Search for patterns | Sundays, only with a second consent | Half of the daily values of six months, without dates |
| Check of the plan | Sundays | The plan and how the week went |

Before anything leaves, `anonymous()` in `worker/src/ai.ts` takes out names, usernames, email addresses, phone numbers and links, also from what the person typed. Weight needs a consent of its own. Drinks, nicotine and the Health Score are never sent. The answer is read as a stream, and the app asks for the text so far twice a second.

**Who can use it:** the owner, as soon as there is a key. For every other member AI stays off until the owner says on the administration page that the data protection commissioner in Cyprus was told (Law 125(I)/2018, section 17), because health data then leaves the EU. `aiFor` in `worker/src/hub.ts` decides that for the coach, plans and Sunday insights.

Limits: 15 answers a day for each member and 300 for everybody together (`worker/wrangler.jsonc`).

## Security and privacy

- **Passwords** are stored with scrypt (N 2^15, r 8, p 3) and a salt of their own. Hashes from before 0.18.0 are renewed at the next login. Going back to 0.17.0 would lock out everybody whose hash was renewed. Very common passwords are refused. A login takes equally long for an address that does not exist.
- **The second step** is a code from an authenticator app (RFC 6238), in `worker/src/two.ts`. Its secret is encrypted, each code works once, and there are 8 recovery codes. A link for a new password does not get around it. The owner can switch it off for a member who lost their phone, and a new `OWNER_CODE` does that for the owner.
- **Joining.** With emails on, nobody needs a code: `door()` in `worker/src/hub.ts` says whether a place is free. The places are `MAX_PEOPLE` minus accounts minus everybody on the waiting list. Each address is confirmed with a code. The page answers the same for an address that has an account already, and only its mailbox learns that. All sign-ups together are limited to 200 emails a day.
- **Waiting list.** The table `wait` holds confirmed addresses. When a place is free, `offer()` keeps it for the first person for 7 days and sends a link that works only with that address. A place that nobody takes goes to the next person, and that address is deleted. Everybody can leave with a link in the email.
- **Invites**, while emails are off. A code of the owner works for any number of people until it is disabled. A member gets personal links (3, or the number the owner sets), each for one person and 14 days. They are in the same table, `invite_code`, with the member in `maker`. A link stops working when it is used, when its maker is paused or leaves, and when the owner sets the number to none. Members never enter the address of a friend, and they see only that a link was used, not by whom.
- **Unused accounts** are deleted after two years, a month after a warning. That happens only while emails are on.
- **Sessions** are random tokens in a cookie that scripts cannot read (`__Host-`, `HttpOnly`, `Secure`, `SameSite=Lax`). Only a keyed hash is stored.
- **Requests that change something** must come from the app's own address and be JSON.
- **Limits** on logins, codes and passwords are kept in the database, so they hold after a restart.
- **Automatic emails** are all in `web/src/lib/system.ts`: 13 of them, for joining and for every day. The administration page lists them, shows them and sends them to the owner as a test. They hold no health data and name no tracker that somebody connected. The welcome and the reminder go out once (`hello_at`, `nudge_at`).
- **Emails** are off until the owner switches them on. Then a new address is confirmed with 6 digits (30 minutes, 5 tries). A link for a new password works once, for one hour, and is sent only to confirmed addresses. For others, the owner helps.
- **Emails of the owner** go to every member with a confirmed address (what they have to know), only to those who asked for news, or to one member. The look is in `web/src/lib/letter.ts`, used by the server and by the preview. News can be stopped with a link in the email, without a login, and with one click in mail apps (RFC 8058). The table `letter` keeps the text and how many got it, never who. An answer that got lost does not send anything twice.
- **The owner** needs the password again for the administration page, which locks after an hour. There is no way in it to see health data. Whoever has the owner's Cloudflare account could open the databases, and the privacy policy says so.
- **The debug log** never holds names, addresses, codes, internet addresses, health values or what somebody typed. A member is a short code. It is deleted after 14 days.
- **Deleting** an account or taking back consent deletes the database at once. Cloudflare can restore it for 30 days. Keeper remembers the deletion, so a restore does not bring it back.
- **The pages** load nothing from other companies. The rules for the browser are in `worker/pages.mjs`. Only the scripts in the built pages may run, each known by its fingerprint.

- **Access to a tracker** is encrypted by the Hub and stored with the member, never shown again, and never written to the log or the download.
- **A breach** is reported to the data protection commissioner within 72 hours, as the GDPR asks, and to a connected service within the time its contract sets. For Garmin's developer program that is 24 hours.

Found a weakness? See `SECURITY.md`.

## The API

All answers are JSON. Errors are `{ "error": "a sentence for the person" }`. There is no public API: the only client is the app.

| Path | What it does |
|---|---|
| `POST /api/two` | The second login step: on, first code, off |
| `POST /api/auth/check`, `pin`, `join`, `login`, `ask`, `reset`, `out` | Join, log in, new password, log out |
| `GET /api/me` | Who is signed in, and the next step of the setup |
| `POST /api/profile`, `consent`, `onboard`, `policy`, `email`, `password`, `delete` | The account |
| `GET /api/data`, `fresh`, `export` | Everything the app shows, whether there is something new, and the download |
| `POST /api/state`, `weight`, `sleep`, `drink`, `insight`, `import`, `used` | What a member adds or changes |
| `POST /api/coach`, `chat`, `GET /api/job/<id>` | The coach, and its answer while it is written |
| `/api/admin`, `/api/admin/...` | The administration page, for the owner only |
| `GET`, `POST /api/tracker` | The connected tracker: connect, sync now, disconnect |
| `GET /api/door`, `POST /api/auth/wait`, `/api/wait-off` | Whether a place is free, joining the waiting list, leaving it |
| `POST /api/news`, `/api/news-off` | News by email: on or off in the app, and off from an email |
| `GET`, `POST /api/invites` | The personal invites of a member: list, make, cancel |
| `POST /api/oops` | A fault on somebody's phone, without what was on the screen |
| `GET /health` | `{ ok, version, admin }`: the numbers of the app and of the administration page |

## Settings

In `worker/wrangler.jsonc`:

| Name | Meaning |
|---|---|
| `BASE_URL` | The address of the app. Requests from elsewhere are refused |
| `TZ` | The clock for "today" and for Sundays |
| `MAX_PEOPLE` | Number of accounts |
| `AI_PER_PERSON_PER_DAY`, `AI_TOTAL_PER_DAY` | Limits for the AI |
| `INSIGHTS_HOUR` | When the insights are made on Sundays |
| `CLAUDE_MODEL` | The model until the owner picks another one |
| `JURISDICTION` | `eu`. Never change it on a running app: it would open new, empty databases |
| `MAIL_FROM`, `MAIL_HELP` | Sender of emails, and the address for help |

Secrets are typed in the Cloudflare dashboard: `OWNER_EMAIL`, `OWNER_CODE` (8 letters or digits, works once) and, if you like, `ANTHROPIC_API_KEY`, and the names and passwords for trackers with a login (`GOOGLE_`, `POLAR_` and `WITHINGS_`, each with `ID` and `SECRET`).

## Tests

`tests/box.py` starts the real Worker in Cloudflare's runtime on your computer. `worker/test/entry.ts` adds a side door for the tests, for example to look into a database or to pretend that it is Sunday. It is never deployed.

| Test | What it checks |
|---|---|
| `api.py` | Accounts, consent, limits, that nobody sees another member's data |
| `two.py`, `uitwo.py` | The second login step, password hashes, unused accounts, public pages |
| `door.py`, `uidoor.py` | Joining without a code, the waiting list and the automatic emails |
| `mail.py` | Codes and links by email |
| `stats.py` | Statistics, the debug log, going back in time |
| `owner.py` | The administration page, the key and the models |
| `tracker.py` | A connected tracker, against a stand-in for Garmin |
| `google.py` | Fitbit and Galaxy, against a stand-in for Google |
| `logins.py` | Polar and Withings, against stand-ins |
| `weekly.py`, `same.py` | A year of Sundays, and both versions of the insights |
| `health.py`, `drinks.py`, `sports.py` | Scores, drinks and sports |
| `demo.py`, `ui.py`, `ui*.py`, `wt.py`, `stale.py`, `anon.py` | The app in a browser |

What tests on a computer cannot show: the EU binding, the limits of a Cloudflare plan and a real restore. Those are checked on the real server after the first release.

## Cloudflare's plans

panafit.panalabs.xyz runs on the Workers Paid plan, mainly because emails to members need it. A copy without emails also runs on the free plan. On 26 December 2026, that one allows 100,000 requests a day, 100,000 written rows a day and 5 GB of data. A member needs a few hundred requests a day. When a limit is reached, the app stops until midnight UTC and no data is lost. Check [Cloudflare's current limits](https://developers.cloudflare.com/durable-objects/platform/limits/).
