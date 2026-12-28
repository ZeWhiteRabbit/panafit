# PanaFit: deployment guide

Dec 26, 2026 · @Alexander

PanaFit and the websites run at Cloudflare. You set this up once, in about 30 minutes, and most of it works from a phone. After that, new versions arrive with one button on GitHub.

## What you need

- The domain panalabs.xyz in your Cloudflare account
- Three repositories on GitHub: `panafit` (the app), and the private ones `panalabs-website` and `panafit-website`
- An email address for your own account in the app, called the owner address below
- Optional: an Anthropic API key from the Claude Console, with a spend limit, because you pay for everyone's use

**Already done on 26 December 2026:** the first release, the app and both websites online, the Workers Paid plan, email for panalabs.xyz in both directions, the four addresses, and the secret `OWNER_EMAIL`. What is left starts at `OWNER_CODE` under **Your secrets**.

Type keys, codes and passwords only into Cloudflare or the app, never into a chat or a file in a repository. Menu names were checked in Cloudflare's documentation in December 2026. They can change.

## First: are the addresses free?

In the Cloudflare dashboard, open **panalabs.xyz > DNS > Records**.

- **`www` and `panafit`:** if there is already a record with one of these names, for example for your tunnel, delete it or rename it. Cloudflare cannot connect the new address otherwise.

## Part 1: the app

### Make the first release

1. On GitHub, open [Actions > Release](https://github.com/ZeWhiteRabbit/panafit/actions/workflows/release.yml), select **Run workflow** and confirm.
2. Wait about five minutes for the green tick. There is now a branch named `live`. Cloudflare will watch it.

### Connect Cloudflare

1. In the Cloudflare dashboard, open **Compute > Workers & Pages > Create**, and choose to import a repository.
2. Connect your GitHub account. Give Cloudflare access to these three repositories only.
3. Choose `panafit` and set the following. Cloudflare first builds the default branch: change it to `live` afterwards under **Settings > Build**.

| Setting | Value |
| --- | --- |
| Name | `panafit` |
| Production branch | `live` |
| Preview builds | Off |
| Build command | Leave empty |
| Deploy command | `npx wrangler deploy` |
| Path, under Advanced settings | `worker` |

4. Select **Deploy**. The first time takes a few minutes. It also connects panafit.panalabs.xyz.

### Your secrets

In the Worker `panafit`, open **Settings > Variables and Secrets** and add, each with the type **Secret**:

| Name | Value |
| --- | --- |
| `OWNER_EMAIL` | The owner address |
| `OWNER_CODE` | 8 letters and digits that you make up, for example in the form ABCD-2345. It works once |

### Your account

1. Open https://panafit.panalabs.xyz on your phone and select **Create account**.
2. Use the owner address, and `OWNER_CODE` as the invite code.
3. Go through the setup, then open **Settings > Administration**.
4. Under **System**, check that it says **Data is kept in: The EU**. If it does not, stop and do not invite anyone.

Forgot your password later? Set a new `OWNER_CODE` in Cloudflare, then use it as the reset code on the login page.

## Part 2: the websites

1. Create another Worker from a repository, as above. Choose `panalabs-website` and set the following. When it is online, do the same with `panafit-website`: it answers everything under www.panalabs.xyz/panafit.

| Setting | Value |
| --- | --- |
| Name | `panalabs-website`, then `panafit-website` |
| Production branch | `main` |
| Build command | Leave empty |
| Deploy command | `npx wrangler deploy` |
| Preview builds | Off |

2. Wait a minute or two after the build, because Cloudflare needs to spread a new address. Then open https://www.panalabs.xyz and https://www.panalabs.xyz/panafit on your phone.
3. So that panalabs.xyz without www works too: open **panalabs.xyz > Rules > Overview**, choose the template **Redirect from root to WWW**, and deploy it. If it offers to create a DNS record, accept.

## Part 3: email

### Receive: four addresses, free

Do this only if the domain does not receive email somewhere else. It would cut off that mailbox.

1. Open **Compute > Email Service > Email Routing** and choose panalabs.xyz. Cloudflare adds the DNS records it needs.
2. Under **Destination addresses**, add the mailbox where you want to read everything, and click the link in the email you get.
3. Create four addresses that forward to it:

| Address | For |
| --- | --- |
| `contact@panalabs.xyz` | PanaLabs, ideas for apps |
| `panafit@panalabs.xyz` | Privacy and everything else. Also the sender of the app's emails |
| `panafit-info@panalabs.xyz` | Questions before somebody joins |
| `panafit-support@panalabs.xyz` | Help with the app |

4. Send a test to each one from another account. When you answer, your own address is the sender, not the one above.

### Send: codes and new passwords, 5 dollars a month

Cloudflare sends emails to members only with the **Workers Paid** plan, which starts at 5 dollars a month and includes 3,000 emails. Without it, the app works too, but only people with an invite code from you can join, and you send a link to those who forget their password. With emails on, everybody can join without a code until the 25 places are taken. After that there is a waiting list.

1. Under **Workers & Pages > Plans**, choose Workers Paid.
2. Open **Compute > Email Service > Email Sending > Onboard Domain** and choose panalabs.xyz.
3. In the app, open **Administration > Emails** and press **Send me all 13 as a test**. Look at them in your mailbox, also in the spam folder.
4. Open **Administration > Overview** and switch on **Emails to members**. From then on, everybody can join.

## Part 4: Trackers with a login (optional)

The beta is only for people with a Garmin, so skip this part. The other trackers are built, and members see one only after you open it.

Each company gives PanaFit its own name and password, once and for free. The redirect address is always the same: `https://panafit.panalabs.xyz/api/tracker/back`

### Fitbit and Galaxy

Both connect through Google Health. This needs a free project at Google, once. It takes about 15 minutes and works best on a computer.

1. Open console.cloud.google.com, log in, and create a project with the name PanaFit.
2. Search for **Google Health API** and press **Enable**.
3. Open **Google Auth Platform**. Under **Branding**, enter the name PanaFit, your support address, the home page `https://www.panalabs.xyz/panafit`, the privacy policy `https://panafit.panalabs.xyz/privacy`, the terms `https://panafit.panalabs.xyz/terms`, and the domain `panalabs.xyz`.
4. Under **Audience**, choose **External**. Then press **Publish app**, so that the status is "In production". In "Testing", every connection ends after 7 days.
5. Under **Data Access**, add three scopes of the Google Health API, all ending in `.readonly`: activity_and_fitness, health_metrics_and_measurements and sleep.
6. Under **Clients**, create a client of the type **Web application**. Add this redirect address exactly: `https://panafit.panalabs.xyz/api/tracker/back`
7. In Cloudflare, open the Worker panafit, **Settings**, **Variables and Secrets**. Add the client ID as the secret `GOOGLE_ID` and the client secret as `GOOGLE_SECRET`. Never put them into a chat or on GitHub.

Google shows members a warning that it has not checked this app. That is normal for a small beta, and up to 100 people can connect this way. For more, Google wants a review and a yearly security check that costs money.

### Polar

1. Open admin.polaraccesslink.com and log in with your Polar account. A free one is enough.
2. Create a client. Enter the name PanaFit, the website `https://www.panalabs.xyz/panafit` and the redirect address.
3. In Cloudflare, add the client ID as the secret `POLAR_ID` and the client secret as `POLAR_SECRET`.

### Withings

1. Open developer.withings.com/dashboard and log in with your Withings account.
2. Create an application for the **Public API**, with the name PanaFit and the redirect address as callback.
3. In Cloudflare, add the client ID as the secret `WITHINGS_ID` and the client secret as `WITHINGS_SECRET`.

Withings allows 10 people before it reviews an app, and PanaFit stops at 10 by itself. Withings also forbids that its data goes to an AI, so the coach is off for these members. Withings accounts made after 12 October 2026 need a paid Withings+ plan to share their data.

### Try it, then open it

With the secrets in place, you see the tracker in the app, and members do not. Connect a real watch first. Then switch the tracker on for everybody: **Administration > Overview**.

### Oura and WHOOP

Both offer a login, and PanaFit does not use it. Oura wants deleted data to be gone within 72 hours, and Cloudflare's backups keep it for up to 30 days. WHOOP allows no lasting copy of the data. Write to them first if you want to add them.

## Before you switch emails on

From that moment, everybody can join.

- [ ] The System page says that data is kept in the EU
- [ ] You logged a glass of water, closed the app, and it is still there
- [ ] You brought the data back once: **System > Choose a moment**, then **Undo**
- [ ] A second, made-up account cannot see yours, and you deleted it again
- [ ] The privacy policy is right, and a lawyer has read it
- [ ] All four email addresses arrive
- [ ] The Anthropic key has a spend limit

## If something does not work

| What you see | What to do |
| --- | --- |
| The build at Cloudflare fails | Open **Deployments** and read the last lines. Usually a setting above is different |
| It says that the domain is already in use | There is still an old DNS record named `www` or `panafit`. Delete it and deploy again |
| "That invite code is not valid" with your own code | `OWNER_EMAIL` or `OWNER_CODE` is missing or typed differently. Each code works once: set a new one |
| "Something went wrong on our side" | Administration > System > Errors. Download the debug log and pass it on: it holds no names and no health data |
| The app stops in the evening | Only on the free plan: a daily limit is reached. It continues at midnight UTC |
| Emails do not arrive | Administration > Overview shows why the last one failed |

## What it costs

| Part | Price |
| --- | --- |
| Workers Paid: website, app, databases and 3,000 emails a month | From 5 dollars a month. 25 people should stay far below what is included |
| Emails that arrive | Free |
| AI | What Anthropic charges for your key. The Statistics page shows it |
