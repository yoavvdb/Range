# Range

Your mobility score, and a 10-minute routine a day to raise it. Mobility tests, daily sessions, Activate and Recover around the movements you train, and Rebuild for pain.

- `build/range.html` is the app source; `python3 build/build.py` builds it (`RANGE_DIST=site` writes the published copy in `site/`).
- `site/` is the installable Range app, published on GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.
- `server/` is the optional multi-user server (accounts, and data on every device). See `server/README.md`.
- `ios-app/` is the native iOS shell.

Workouts don't come into Range: there is no SugarWOD sync and no workout logging. Activate and Recover start by asking what you're training today.

## One-time setup (free)

1. **Pages:** Settings → Pages → Source: **GitHub Actions**. After the next push to `main`, the app is at `https://<your-username>.github.io/<repo-name>/`.
2. **On your phone:** open that address in Safari, then Share → **Add to Home Screen**.
3. **Backup, so updates or a new phone never lose your data (optional):**
   1. Create a fine-grained token on github.com: Settings → Developer settings → Personal access tokens → Fine-grained tokens. Give it only this repository, with Contents: Read and write.
   2. In Range: Settings → Your Data → Advanced → **Set up backup**. Enter the repository (`username/repo`), the token and a passphrase you make up. Save the passphrase somewhere safe.
   3. Range then saves your data, encrypted, to `backup/range-backup.enc` after changes.
   4. On a new phone: set up backup the same way and tap **Restore**.

A public repository is safe: the backup is encrypted with your passphrase.

## Sign in with Apple and Google

The front page has "Continue with Apple" and "Continue with Google". Until a provider is switched on in Supabase, its button says so and email still works. To switch them on (Supabase dashboard → your project):

1. **Authentication → URL Configuration → Redirect URLs:** add your app address (`https://<your-username>.github.io/<repo-name>/`) and `app.range.mobility://auth` (the iOS app comes back through this link).
2. **Google:** in Google Cloud Console → APIs & Services → Credentials, create an OAuth client ID of type *Web application*. Under Authorized redirect URIs add `https://xssgqlosuwsquesqdqif.supabase.co/auth/v1/callback`. Then in Supabase → Authentication → Sign In / Providers → Google, turn it on and paste the client ID and secret.
3. **Apple** (needs a paid Apple Developer account): in developer.apple.com → Certificates, Identifiers & Profiles, create a *Services ID* with Sign in with Apple on. Set its domain to `xssgqlosuwsquesqdqif.supabase.co` and its return URL to `https://xssgqlosuwsquesqdqif.supabase.co/auth/v1/callback`. Create a *Key* with Sign in with Apple. In Supabase → Providers → Apple, turn it on and enter the Services ID, Team ID, Key ID and the key file (Supabase makes the secret from it). Apple makes you renew that secret every 6 months.

## Demo QA

`qa/render-demos.js` renders every exercise demo in 3D, as the app shows it, into contact sheets. `.claude/agents/demo-qa.md` is a Claude Code agent that reviews those sheets the way a coach would watch a demo video. It flags demos that show the wrong exercise, wrong contact points, impossible joints, or a camera angle that hides the key detail.

To run it, open this repo in Claude Code and ask: "Use the demo-qa agent to check all exercise demos." To check only a few, list their ids, for example `h4,a_sots`.
