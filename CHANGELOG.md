# PanaFit: changelog

Written by `tools/changelog.py` from `web/src/lib/versions.json`. Change that file, not this one.

## 0.22.1 · 2026-12-29
**The beta opens after Garmin's approval**

- While new accounts are closed, the page for new people says why: the beta opens as soon as Garmin has approved PanaFit. They can join the waiting list
- The email from the waiting list no longer says that the beta is full, because it may not be open yet

## 0.22.0 · 2026-12-28
**Open to everybody, 25 places**

- No invite code any more: anybody can join until the 25 places are taken
- After that there is a waiting list. When a place is free, the first person on it gets an email and has a week to join
- The beta is for people with a Garmin. It can connect for everybody as soon as Garmin has approved PanaFit
- A welcome email with three things to start with, and one reminder if the setup was not finished
- An email when your password or your second login step changes, so you notice if it was somebody else
- An email when your tracker needs a new login, and when an account was deleted. None of these emails holds health data
- The privacy policy and the terms describe all this, so you confirm them once more

## 0.21.1 · 2026-12-28
**Small repairs**

- Training readiness: the points of the signals now always add up to the score
- Typing in a night: 7.5 hours is saved as 7h 30m. Before, the half hour was lost
- Charts of weight, HRV and stress have evenly spaced numbers at the side
- Workouts no longer shows an empty chart before your first workout
- Cards that are switched off are easier to read in the list for Today

## 0.21.0 · 2026-12-27
**Choose your tracker**

- Connect your tracker: choose Galaxy, Garmin, Fitbit, Polar or Withings. Each one opens as soon as it is tested
- You connect with a login at your tracker's company, so you never type a key
- With Withings the AI stays off, because Withings does not allow its data to go to an AI
- News about PanaFit by email, if you want it: Settings, Emails. It is off until you switch it on, and each email has a link to stop
- All emails have a new look, with the colors of the app
- The privacy policy says how trackers connect and which emails you get, so you confirm it once more

## 0.20.0 · 2026-12-26
**Readiness knows your energy**

- Training readiness now counts your body energy, if your tracker knows it. It gives up to 26 of the 100 points, as many as HRV. The other signals give a little less, because body energy already holds part of them
- Without body energy, readiness is worked out as before
- The starter plan no longer shows sessions from before you joined
- A mistyped email address no longer gets a tick when you create an account
- A weight on a day that is still to come gets a clear message
- Questions about the app now go to panafit-support@panalabs.xyz

## 0.19.0 · 2026-12-26
**Bring a friend**

- Invite friends to the beta: Settings, Invite friends. You get 3 personal links, each for one person and 14 days
- If nobody uses a link, you get the invite back. You can also cancel it
- The welcome page says when an invite is filled in
- The privacy policy and the terms say how invites work, so you confirm them once more

## 0.18.0 · 2026-12-26
**Safer login, clearer rules**

- A second login step with an authenticator app, in the settings under Password and devices. We recommend it
- PanaFit now has terms of use. You accept them once, together with the new privacy policy
- The privacy policy names your rights, the legal grounds, how long data is kept, and who helps us run the app
- Very common passwords are refused, and passwords are stored with stronger protection
- The coach says clearly that it is an AI, and the permission for AI says that the data goes to the USA
- An account that nobody used for two years is deleted, a month after a warning by email

## 0.17.0 · 2026-12-26
**Fair numbers**

- One good night is no longer enough for a high training readiness. One bad night is still enough to slow you down
- Correct a night you typed in, and your readiness follows
- A session you mark as done counts toward your workout goal, and shows up under Workouts
- The app says plainly that members cannot connect trackers yet, and what you can add yourself until then
- Pages with data from a tracker name the service it comes from
- The privacy policy says how tracker data is used and how access to it is stored, so you confirm it once more
- The name is now written PanaFit

## 0.16.0 · 2026-12-26
**A new home**

### For members
- Your data is stored in the EU, in a database of its own. The privacy policy says how, so you confirm it once more
- Training readiness and Health Score sit side by side on Today
- Forgot your password? A link by email lets you choose a new one yourself
- New accounts confirm their email address with a code

### For the owner
- No server at home any more: PanaFit runs at Cloudflare
- Bring all data back to any minute of the last 30 days, and undo it
- Emails to members have a switch on the Overview page. They need Cloudflare's paid plan
- A new version goes live when you start its release on GitHub
- The System page shows errors of the last 7 days and where the data is kept

## 0.15.0 · 2026-12-26
**Open source**

### For members
- PanaFit is open source: you find the link to its code at the end of the settings
- All trackers and health services are listed the same way, with what comes next
- Body energy is the new name of the card that shows how charged you are

### For the owner
- Updates from GitHub work without a token once the repository is public
- The privacy policy says that the project works without profit

## 0.14.0 · 2026-12-26
**Updates from GitHub**

### For the owner
- New versions from GitHub show up by themselves on the Versions page, and you install them with your update key
- Every download is checked against its fingerprint on GitHub
- The code, the changelog and every finished version are on GitHub

## 0.13.0 · 2026-12-26
**Ready for 25 people**

### For members
- After an update you see a short note like this one, once
- You type a new password twice, so a typing mistake cannot lock you out
- Forgot your password? Ask for a new one on the login page

### For the owner
- Room for 25 accounts
- Connect your Anthropic key and choose the model for the coach on the AI page
- Members as a table with search, filters and sorting
- Reset a password with a link you send
- Invite codes without a limit: enable, disable and name them
- Onboarding and usage statistics with percentages

### Change on the server
Set MAX_PEOPLE to 25 in the app's YAML, if it still says 10.

## 0.12.0 · 2026-12-26
**Statistics**

### For members
- The privacy policy says which use of the app is counted, and that health data is never part of it

### For the owner
- A Statistics page: active members, what gets used, AI answers and cost, and how the server is doing
- Totals never show what one member does, and your own use is left out
- Download the numbers as a spreadsheet file

## 0.11.0 · 2026-12-25
**Quicker repairs**

### For members
- Faults in the app are noted without your name or health data, so they can be repaired sooner

### For the owner
- Install new versions from the administration page
- A debug log for 14 days, and one ZIP file with everything needed to find a fault
- A new version that does not start goes back by itself

## 0.10.0 · 2026-12-25
**Safer updates**

### For members
- A page with every version and what is new in it
- A short message appears when the app was updated
- A backup of all data is made every day and before every update

### For the owner
- New administration page at /admin
- Automatic backups, numbered database steps and a way back
- Database: accounts step 2, health files step 1

## 0.9.1 · 2026-12-25
**Training readiness**

- Training readiness is the first card on Today, with its own page
- Today has fewer titles

## 0.9.0 · 2026-12-25
**First version for the closed beta**

### For members
- Today, workouts, goals, the coach and training plans
- Weekly insights and the Health Score
- Trackers for water, caffeine, alcohol and nicotine
- Your own order of cards and goals

### For the owner
- Accounts with invite codes, and one data file for each member
