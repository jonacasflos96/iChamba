# iChamba

iChamba connects people who need small home repairs with local technicians: public profiles, clear starting prices, quote requests, bookings, messages and reviews.

This copy runs outside Replit, on free services:

- **Website + API:** one Node.js web service on [Render](https://render.com) (free plan, `render.yaml`).
- **Database:** [Neon](https://neon.tech) Postgres (free plan). Profile photos are stored in the database too.
- **Sign-in:** email and password (no external login provider).
- **Demo data:** the 55 demo technicians, reviews and testimonials load automatically on first start. Their photos live in `artifacts/api-server/demo-assets/`.

## Settings (environment variables)

| Name | What it is |
| --- | --- |
| `DATABASE_URL` | Neon connection string |
| `ADMIN_EMAILS` | Email(s) allowed to open `/admin`, comma-separated |

## Run it on your computer

Needs Node.js 22+, pnpm and a Postgres database.

```bash
pnpm install
export DATABASE_URL=postgres://...      # your database
pnpm --filter @workspace/db run push    # create the tables
pnpm --filter @workspace/ichamba run build
pnpm --filter @workspace/api-server run build
PORT=8080 ADMIN_EMAILS=you@example.com node artifacts/api-server/dist/index.mjs
```

Then open http://localhost:8080.

For live editing of the website, run the API as above and, in another terminal, `pnpm --filter @workspace/ichamba run dev` (it forwards `/api` to port 8080).

## Where things live

- `lib/api-spec/openapi.yaml`: API contract. After editing it run `pnpm --filter @workspace/api-spec run codegen`.
- `lib/db/src/schema/`: database tables.
- `artifacts/api-server/src/routes/`: API routes.
- `artifacts/ichamba/src/`: the website (React + Vite).
