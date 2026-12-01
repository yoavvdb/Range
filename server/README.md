# Range server

Range for many people. Each person creates an account, and their Range data (tests, sessions, Rebuild, routines) follows them to every device. The server also serves the Range app.

## What it does

- **Accounts:** a username or email, plus a password. Passwords are hashed with scrypt, and sessions use an HttpOnly cookie.
- **Data on every device:** the app saves the person's data to their account and loads it on sign-in.
- **The app:** the server serves the Range app (`../site`). The app detects it is on a Range server and switches to account mode, with a sign-in screen.
- **Privacy controls:** deleting the account deletes everything stored for that person.

Workouts don't come into Range any more. The SugarWOD connectors, the hourly sync and the push reminders that went with them have been removed. On first start, the server drops their old tables and any logins stored in them.

## Run it locally

```
python3 build/build.py                      # builds the app into build/dist (or RANGE_DIST=site for site/)
RANGE_SECURE_COOKIES=0 node --disable-warning=ExperimentalWarning server/src/index.js
# open http://localhost:8080
```

Tests: `cd server && npm test`. There are no dependencies beyond Node 22.13 or later.

## Deploy (Fly.io example)

1. Install flyctl and sign in. Then run `fly launch --copy-config` from the repo root. It uses the `Dockerfile` and `fly.toml`.
2. Create the volume: `fly volumes create range_data --size 1`.
3. Run `fly deploy`, then open `https://<app>.fly.dev`.

Any host that runs a Docker container with a persistent disk works the same way (Render, Railway, a VPS).

## Settings (environment)

| Variable | |
|---|---|
| `PORT` | Default 8080. |
| `RANGE_DB` | SQLite file. Put it on a persistent volume. |
| `RANGE_SITE` | The built app folder. |
| `RANGE_SECURE_COOKIES` | `0` for plain-HTTP local testing. `always` if your HTTPS proxy doesn't send `x-forwarded-proto`. |

## Before opening it to the public

- **Privacy:** you need a privacy policy and terms, a way to contact you, and GDPR basics (export and deletion; deletion is built in).
- **Operations:** back up the database volume.
- **Abuse:** sign-up and login are rate-limited per IP and email. Add email verification and password reset (they need an email service) before inviting strangers.
