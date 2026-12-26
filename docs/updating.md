# PanaFit: updating without losing data

Dec 26, 2026 · @Alexander

An update replaces the program and never touches the data. You start it with one button on GitHub, and you can go back at any time.

```mermaid
flowchart TD
  A[You press Run workflow on GitHub] --> B[All server tests run again]
  B --> C{All passed?}
  C -- no --> D[Nothing changes<br>The old version stays online]
  C -- yes --> E[The version gets its number<br>and moves to the branch live]
  E --> F[Cloudflare builds it<br>and puts it online]
  F --> G[Each database takes its missing steps<br>when it is opened next]
```

## Install a new version

1. Open [Actions > Release](https://github.com/ZeWhiteRabbit/panafit/actions/workflows/release.yml) and select **Run workflow**.
2. After about five minutes, there is a green tick, and Cloudflare starts to build. That takes a few minutes more.
3. On the administration page, open **Versions**. The new number says **Running**.
4. Open Today on your phone and log one glass of water. Look at **System > Errors of the last 7 days**.

Nobody is logged out, and there is no break. An app that is still open says "PanaFit was updated" and offers to reload. The websites are separate: each goes online as soon as its own repository changes.

Update on a day when you have time to watch it, and not on a Sunday evening: the weekly insights are made from 18:00.

## Going back

### The new version has a problem, but the data is fine

This is the normal case, and nothing is lost.

1. In the Cloudflare dashboard, open the Worker **panafit**, then **Deployments**.
2. Choose the version before, and select **Rollback**.

The data stays as it is. That is why a new version may add to the databases, but never remove something the version before still needs.

### The data itself is wrong

1. On the administration page, open **System > Choose a moment**.
2. Pick the minute before it happened, type your password and select **Restore**.

All accounts and health data go back to that minute. Everybody has to log in again. Members who deleted their account or health data since then stay deleted. If it was the wrong minute, select **Undo**.

## What can go wrong, and what prevents it

| Risk | What prevents it |
| --- | --- |
| The update overwrites data | Program and data are separate at Cloudflare. An update cannot reach the data |
| A database change stops half way | Each step happens completely or not at all |
| The new version has a bug | The tests run twice before it goes online. You can go back in a minute |
| Somebody deletes or damages data by mistake | Cloudflare keeps every change of the last 30 days |
| A restore brings back someone who left | A separate database remembers who deleted what, and removes it again |
| The wrong code goes online | Cloudflare watches only the branch `live`, and only the release button moves it |

Restoring was tested on 26 December 2026 with a stand-in, because Cloudflare's 30-day history does not exist on a test computer. Try it once on the real app before the first member joins.

## Your own copy of the data

Cloudflare's history protects against mistakes, but not against losing the Cloudflare account. Turn on two-factor login there, and keep its recovery codes in a safe place. Each member can download their own data in the settings. A copy of all health data on your own computer would be a new risk and is not in the privacy policy, so PanaFit does not offer one.

## Version numbers

| Change | Example | Number |
| --- | --- | --- |
| A small repair | A wrong label | 0.17.0 becomes 0.17.1 |
| Something new | A new card | 0.17.1 becomes 0.18.0 |
| Open to the public |  | 1.0.0 |

The app and the administration page have their own numbers, because members and the owner notice different things. Both go online together, with one release. `CHANGELOG.md` lists what changed in the app, and `CHANGELOG-ADMIN.md` what changed in the administration page. A released version is never changed.

## Rules for whoever changes the program

1. Every change to a database is a new list at the end of `STEPS` in `worker/src/hub.ts` or `worker/src/member.ts`. A step that was released is never changed.
2. Add tables and columns freely. Remove or rename one only a version after the app stopped using it.
3. Name the columns in every INSERT. Otherwise an added column breaks the older version.
4. Never rename or delete a class in `worker/wrangler.jsonc`. That deletes its data.
5. Write what members notice at the top of `web/src/lib/versions.json`, and what only the owner notices at the top of `web/src/lib/admin-versions.json`. Then run `tools/changelog.py`.
6. Release with `tools/release.sh browser`. It runs all tests and sends the code to GitHub, where the owner starts the release.
