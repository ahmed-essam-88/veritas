# Free services and licensing

VERITAS needs no paid service and no bank card. Everything below is free to use.

## Code dependencies (all open source)
Next.js, React, Tailwind CSS, lucide-react (MIT/ISC), PGlite (embedded PostgreSQL, Apache-2.0), node-postgres, argon2, jose, zod, cheerio, pdfkit, exifr, unpdf, vitest. Run `npm run audit:free` to check for paid or tracking packages.

## Evidence sources (queried at runtime)
| Source | Cost | Key / card | Notes |
|---|---|---|---|
| Wikipedia API | free | none | Community-edited. Used to find leads. It cannot decide a result alone. |
| GDELT DOC 2.0 API | free | none | Rate limited (about 1 request per 5 s, shared by all users). A 429 is shown as "unavailable". |
| Google Fact Check Tools API | free | free API key, no billing | Optional. Disabled until `FACTCHECK_API_KEY` is set. |
| Bing News RSS | free | none | Optional (`ENABLE_BING_NEWS_RSS=1`). Microsoft's feed terms allow personal, non-commercial use only. Do not enable for a commercial deployment. |

Not included, because no free option exists: reverse-image-search APIs (TinEye and Google Lens have no free API; the report links to their websites for manual search), image content analysis / OCR, and AI text models. VERITAS does not use an AI model to decide truth.

## Hosting
| Option | Cost | What works |
|---|---|---|
| Your own computer or server (`npm run dev`, or Docker Compose) | free | Everything, including embedded Postgres or your own PostgreSQL |
| Vercel Hobby plan | free, no card | Everything, but needs an external Postgres (`DATABASE_URL`) because Vercel has no persistent disk. Vercel Hobby is for **non-commercial, personal use only** (Vercel Terms). A commercial deployment needs a different host or Vercel's paid plan. |
| Neon Postgres (free plan) | free, no card | 0.5 GB storage, scales to zero, first query after idle is slower |

Vercel limits to know: serverless functions run at most 60 s here, so investigations that check many claims may stop early. They are then marked "not checked" and can be re-run. Uploads are stored in the database (4 MB limit each), so free database storage fills faster if people upload a lot.

## Email
No email service is required. Email verification and notifications are not part of this version.
