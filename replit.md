# iChamba

iChamba connects people in Mexico who need small home repairs with local technicians, using public verified profiles, clear MXN starting prices, and quote requests.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (the managed workflow supplies `PORT`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` for Postgres and `REPL_ID` for Replit OIDC sign-in

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for API routes and schemas
- `lib/db/src/schema/` — PostgreSQL table definitions
- `artifacts/api-server/src/routes/` — technician, quote-request, and admin API routes
- `artifacts/ichamba/src/App.tsx` and `src/Admin.tsx` — public pages and `/admin`
- `artifacts/ichamba/src/AdminOverview.tsx` — admin metrics, trade chart, and CSV exports
- `artifacts/ichamba/src/index.css` — shared styles and responsive layout

## Architecture decisions

- API client and validation code are generated from the OpenAPI contract; regenerate after contract edits.
- New technician profiles start as `Pending`; only `Verified` profiles appear in the public directory.
- Quote requests are stored separately and linked to technicians; new requests start as `New`.
- Each quote request gets a one-time private rating link; ratings are accepted only after the request is `Completed`.
- New technician profiles and quote requests store the signed-in Replit user ID as owner/client; never accept these IDs from form input.
- Ratings require both the request token and the signed-in account that created the request.

## Product

- Technicians register profiles with their trade, service area, WhatsApp number, experience, starting price, and description.
- Customers browse verified profiles and submit a quote request with their area, repair details, and preferred date.
- The directory shows average ratings, completed-job counts, and up to three recent comments; customers can filter by trade/area and sort by rating or starting price.
- `/admin` provides a technician status board and a quote-request status list.
- `/admin` also shows counts by status, the average customer rating, verified technicians by trade, and downloadable technician/request CSVs.
- `/admin` and its API require Replit Auth and are restricted to the Replit username `jonathanfloresc`.
- The public directory stays readable without sign-in. Client WhatsApp numbers are returned only in that client's requests after a request is `Accepted`.

## User preferences

- Keep all user-facing app text—including navigation, forms, buttons, placeholders, validation errors, and confirmation screens—in English. Display prices in MXN.
- Use a light, white interface with deep navy and orange accents; prioritize mobile use.
- Preserve the supplied iChamba logo as-is, including its green leaf-shaped letter; do not recolor it during theme updates.
- Use Replit Auth for technician registration, quote requests, ratings, and `/admin`; visitors can browse the directory without signing in.

## Gotchas

- Keep all `/admin` API routes behind the username allowlist; the technician export contains WhatsApp numbers.
- Private rating links act as bearer access; the database stores only a hash of each token. Do not log or share the token.
- Never include `whatsappPhone` in public technician responses or quote-request responses; only return it from the signed-in client's accepted-request view.
- `pnpm --filter @workspace/db run push` changes the development database only.
- Run API code generation after editing the OpenAPI contract.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
