# PanaFit admin: changelog

Written by `tools/changelog.py` from `web/src/lib/admin-versions.json`. Change that file, not this one.

## 1.3.0 · 2026-12-27
**Write to your members**

- A new page, Emails: write to every member, to those who want news, or to one member, in the look of PanaFit
- See the finished email while you type, and send yourself a test first
- Start from a ready text: a break for an update, or what is new in the newest version
- A list of what you sent and to how many, without names
- Trackers with a login: a switch for Fitbit and Galaxy, for Polar and for Withings, with how many people use each. A switch works when the keys of that company are in Cloudflare

## 1.2.1 · 2026-12-26
**Exact numbers**

- Somebody who never finished signing up is counted once in the statistics, also when a clean-up is repeated

## 1.2.0 · 2026-12-26
**Members invite members**

- Choose how many people each member can invite, from none to 10. You find it under Invites
- See which member invited whom, in the list under Invites and in the members table
- The statistics count everybody who came through a member in one line

## 1.1.0 · 2026-12-26
**A second step for the owner**

- AI works only for you until you say that the data protection commissioner was told, because health data then leaves the EU
- The Overview page reminds you to protect your own login with a second step
- Switch off the second login step of a member who lost their phone, after you made sure that it is really them
- The Overview page says when an account was not used for two years
- Only the scripts of PanaFit itself can run in its pages, and unknown addresses show a proper page

## 1.0.0 · 2026-12-26
**A version of its own**

- Connect your own Garmin: it syncs by itself every hour. You find it in the app under Settings, Trackers and health services. Members follow as soon as the services allow it
- The app and this administration page have their own version numbers and their own lists of changes
- The Versions page shows both, and what ran on the server
- Members only hear about changes that they can notice
- After an update, this page tells you once what is new
