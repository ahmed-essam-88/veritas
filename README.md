# VERITAS: claim investigation and fact-checking platform

VERITAS helps people investigate claims. A user submits a text claim, an article URL, a document or an image. VERITAS extracts claims, separates facts from opinions, finds dates, people, places and organisations, searches independent sources, compares the evidence, and writes an explanation with direct source links and dates.

**The core rule:** the result is never "true" or "false" because a model says so. A claim is only marked *supported* or *contradicted* when at least two independent sources point the same way and at least one is not Wikipedia. Anything else is **inconclusive**, and the report says why.

Arabic and English are both supported, including right-to-left layout.

## Features
- Submit text, article URLs, documents (PDF, TXT, MD, HTML) and images (JPG, PNG, WEBP).
- Multi-stage pipeline: claim extraction, fact versus opinion, entity tagging, source search, stance detection, contradiction and missing-context notes, confidence level.
- Result page: original input, extracted statements, supporting and challenging evidence, source credibility, publication dates, short quotations, uncertainty explanation, source comparison table, investigation timeline.
- Image analysis: SHA-256 hash and EXIF metadata. Links to manual reverse-image search.
- Duplicate-claim detection against your investigations and published ones.
- Save, search, organise in research folders, share by secret link, collaborate with other users.
- PDF report export.
- Roles: regular user, researcher (folders, collaborators, evidence review), editor (approves publication), administrator.
- Editors approve every public investigation. Only approved ones appear in the public archive.
- Admin dashboard: users and roles, investigations, source credibility list, categories, reports, audit log, analytics.
- Security: argon2id password hashing, signed httpOnly session cookies, role checks on every route, rate limits, SSRF protection for URL fetching, file type checks by content, audit log, security headers.
- OpenAPI documentation at `/api/docs` and a readable page at `/docs`.

## What is automatic and what is not
- **Stance detection is a keyword and number heuristic**, not understanding. It looks at the sentence in a source that best matches the claim, then checks for denial words, negation and number mismatches. It will be wrong sometimes. Researchers can correct each evidence item and the assessment is recomputed. The page labels every stance as automatic or reviewed.
- Source credibility ratings are a small editable starter list, not an authoritative ranking.
- Images are not interpreted (no OCR, no visual model). Claims come from the caption you provide.
- Scanned PDFs without a text layer cannot be read.
- Arabic text cannot be drawn in the PDF export (the free PDF library does not shape Arabic). The PDF says so; use the web page.
- Every provider that was unavailable during a run is named in the report.

## Quick start (your computer, free)
Requirements: Node.js 20 or newer.

```bash
npm install
cp .env.example .env        # then edit AUTH_SECRET and the admin settings
npm run dev                 # http://localhost:3000
```
With `DATABASE_URL` empty the app uses an embedded PostgreSQL (PGlite) stored in `./data/pgdata`. Migrations run automatically on start.

Create the first admin in one of two ways:
1. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` (10+ characters). The admin exists after the first start.
2. Set `ADMIN_EMAILS=you@example.com` and register with that email. That one registration becomes admin.

### With your own PostgreSQL (Docker Compose)
```bash
echo "AUTH_SECRET=$(openssl rand -hex 32)" > .env
docker compose up --build
```

### Free demo hosting on Vercel
See `docs/DEPLOYMENT.md`. Read `FREE_SERVICES.md` first: Vercel Hobby is non-commercial only and needs an external free Postgres.

## Commands
| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Run the app |
| `npm test` | Unit tests for extraction, stance, verdict rules, SSRF guard and file checks |
| `npm run smoke -- "claim"` | Run the full research pipeline against the live free sources |
| `npm run migrate` | Apply migrations without starting the app |
| `npm run seed` | Create the admin from `ADMIN_EMAIL` and `ADMIN_PASSWORD` |
| `npm run audit:free` | Scan dependencies and source for paid services and list external hosts |
| `npm run backup` / `restore` | JSON backup and restore (see `docs/DEPLOYMENT.md`) |

## Architecture
Next.js 15 (App Router) serves pages and the JSON API from one codebase. PostgreSQL stores everything, including uploads (4 MB limit) so the app runs on hosts without a disk. Research runs as background jobs in a `jobs` table. A poller runs them locally. On Vercel they run right after the request using `after()`. HTTP responses from sources are cached in the database. SQL migrations are in `migrations/`.

```
app/            pages and API routes
components/     UI
lib/nlp/        claim, entity and stance logic
lib/search/     Wikipedia, GDELT, Fact Check, Bing News RSS, cached fetch with SSRF guard
lib/verdict.ts  the rules that decide supported / contradicted / mixed / inconclusive
lib/pipeline.ts the investigation workflow
migrations/     SQL schema and reference data
tests/          unit tests
```

## Limits to know
- The free sources are not exhaustive. Many true claims will come back inconclusive because no independent source was found. That is intended.
- GDELT is rate limited and shared. Under load some runs will list it as unavailable.
- Email verification and notifications are not included, so no email service is needed.
- Payments and subscriptions are not part of VERITAS. Nothing here charges anyone.

## License
MIT. See `LICENSE`.
