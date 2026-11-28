# Deployment, backup and restore

## Environment variables
See `.env.example`. Required: `AUTH_SECRET` (long random), `APP_URL`. Optional: `DATABASE_URL`, `ADMIN_EMAIL`+`ADMIN_PASSWORD`, `ADMIN_EMAILS`, `FACTCHECK_API_KEY`, `ENABLE_BING_NEWS_RSS`.

In production the app refuses to start sessions without a real `AUTH_SECRET`.

## Admin account
- `ADMIN_EMAILS=a@x.com,b@y.com`: each address becomes admin when it registers. Register right after deploying, because anyone who registers that address first gets the role.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: creates one admin at startup if no admin exists. Remove the password variable afterwards.
- Admins can change any user's role in Admin > Users.

## Self-hosted
`docker compose up --build` runs PostgreSQL and the app. Put a reverse proxy with HTTPS (Caddy, nginx) in front and set `APP_URL` to the https address so cookies are marked secure.

## Vercel (free Hobby plan, non-commercial use only)
1. Create a free PostgreSQL database that needs no card, for example Neon's free plan. Copy its connection string.
2. Import the GitHub repository in Vercel. Framework: Next.js.
3. Add environment variables: `DATABASE_URL`, `AUTH_SECRET`, `APP_URL` (the Vercel URL), `ADMIN_EMAILS`, and optionally `ENABLE_BING_NEWS_RSS=1`.
4. Deploy. Migrations run on the first request.

Without `DATABASE_URL` the app would use a temporary in-memory-like disk that Vercel erases, so always set it on Vercel.

## Backup and restore
```bash
npm run backup -- backup.json                # writes every table, uploads included
npm run restore -- backup.json               # into an empty database
FORCE=1 npm run restore -- backup.json       # replaces existing data
```
With your own PostgreSQL you can also use `pg_dump` and `psql`.

## Security notes
- Rate limits: logins, registrations, investigations, reports.
- URL submissions are checked against private network ranges, including after redirects.
- Uploaded files are identified by content, stored in the database and served with `nosniff` and a sandbox CSP.
- Published investigations are locked from evidence edits, except by editors.
