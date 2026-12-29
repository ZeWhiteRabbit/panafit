# PanaFit

Train hard on the right days. PanaFit is a calm web app that turns the health data of your tracker into one clear line a day: push, go easy or rest.

- **Free and open source**, without ads or subscriptions. Nobody makes a profit with it.
- **Private.** Each member has a separate database in the EU. AI is off until you turn it on, and it never gets your name.
- **Early.** A free beta with 25 places, for people with a Garmin. It opens as soon as Garmin has approved PanaFit, and until then there is a waiting list. Samsung, Suunto, Fitbit and Apple are planned next, without a date yet.

[About PanaFit](https://www.panalabs.xyz/panafit/) · [Join the waiting list](https://panafit.panalabs.xyz/#create) · [What is new](CHANGELOG.md) · [Take part](CONTRIBUTING.md)

## Try it on your computer
You need Node 22 or newer. Nothing leaves your computer, and all people and numbers are made up.

```bash
git clone https://github.com/ZeWhiteRabbit/panafit && cd panafit
tools/build.sh                 # gets the packages and builds everything
cd web && npm run dev          # the app as a preview with sample data
```

With real accounts and a real database, in Cloudflare's own runtime:

```bash
cd worker
printf 'OWNER_EMAIL=you@example.com\nOWNER_CODE=ABCD-2345\nBASE_URL=http://localhost:8787\nINSECURE_COOKIES=1\nJURISDICTION=\n' > .dev.vars
npm run dev                    # http://localhost:8787, create the owner's account with that email and code
```

## What is where

| Folder | What is in it |
|---|---|
| `web/` | The app and the administration page: React 19, TypeScript, Vite, Tailwind 4 |
| `worker/` | The server: one Cloudflare Worker and three kinds of small databases |
| `design/` | The screens as design boards |
| `tests/` | Server tests and browser tests, all with made-up people |
| `docs/` | [Technical documentation](docs/technical-documentation.md), [deployment guide](docs/deployment-guide.md), [updates](docs/updating.md) |
| `tools/` | Build, test and release scripts |

## Tests
```bash
tools/test.sh           # server tests, about two minutes. Needs Python 3.11 or newer
tools/test.sh browser   # and the whole app in Chromium (pip install playwright pillow; playwright install chromium)
```

## Run your own
Follow the [deployment guide](docs/deployment-guide.md). You need a Cloudflare account and a domain. You are then responsible for the data of your members, so write your own privacy policy, and let `SOURCE` in `web/src/lib/links.ts` lead to your own code.

## Licence and names
The code is under the [GNU Affero General Public License 3.0](LICENSE): if others use your changed version, also over the internet, they must be able to get its source. Work of others is listed in [THIRD_PARTY.md](THIRD_PARTY.md). The names PanaFit and PanaLabs and the logo are not part of the licence, so please give your own version another name.

PanaFit gives training guidance, not medical advice. It is a personal project of Alexander Panasenko (PanaLabs), independent of the makers of trackers and health services. Names of products belong to their owners.
