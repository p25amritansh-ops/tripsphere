# Deployment guide

GitHub Pages can't run this app, because it needs a server. Keep the code on GitHub and let Vercel deploy from it.

## 1. Put the code on GitHub

Create an empty repository on github.com, then:

```bash
git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
git push -u origin main
```

GitHub Actions runs lint, type checks, tests and a build on every push.

## 2. Create the database

Create a Supabase project in Mumbai (or use any Postgres). Copy the transaction pooler address (port 6543) and the direct or session address (port 5432). Add `?sslmode=require` to the end of each, because the connection isn't encrypted without it. Put them in `.env.local` as `DATABASE_URL` and `DATABASE_URL_DIRECT`, then run:

```bash
node --env-file=.env.local --import tsx scripts/migrate.ts
```

Run this again whenever `drizzle/` has a new file. Migrations aren't applied automatically on deployment.

## 3. Deploy on Vercel

Import the repository at vercel.com and add these variables for Production:

- `DATABASE_URL`
- `BETTER_AUTH_SECRET`, from `openssl rand -hex 32`
- `DATA_ENCRYPTION_KEY`, from the same command with a new value
- `BETTER_AUTH_URL`, the site's address
- `NEXT_PUBLIC_SUPPORT_EMAIL`, shown in the privacy policy

Preview deployments need their own database and address, or logging in on them won't work. `vercel.json` runs the server in Mumbai. Check Vercel's plan terms: its free plan is for non-commercial use.

## 4. Turn on email

Verify your domain in Resend. Add `RESEND_API_KEY`, `EMAIL_FROM` and `CRON_SECRET` in Vercel. In GitHub, add a repository variable `APP_URL` and a secret `CRON_SECRET` with the same value. The reminders workflow then runs every hour. Until email works, "Forgot password" is hidden.

## 5. Check it

1. Open `/api/health`. It should show `"ok":true`.
2. Register, plan a trip, save it, add a booking, open the share link in a private window.
3. Reset your password by email.
4. Run the "Send trip reminders" workflow by hand.

## Before charging money or showing ads

Replace the free services limited to light or non-commercial use: Open-Meteo (`OPEN_METEO_API_KEY`), OSRM (`OSRM_URL`), Overpass (`OVERPASS_URL`).

To undo a bad release, use Instant Rollback in Vercel. Database migrations aren't undone by it.
