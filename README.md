# Sweety — foundation

Starter for a personal blood-glucose tracker. This is **not yet the finished assignment**. The authentication backend is adapted from Vaibhav Singh Khati's existing [Auth Service](https://github.com/Vaibhav979/Auth-Service) (source commit 21f6e8b). It reuses bcrypt password hashing, JWT signing/verification, persistent sessions and role middleware; email verification/reset flows and admin listing were intentionally omitted because the required app has simple signup/login and private patient data.

## Stack
React + TypeScript + Vite, Express + TypeScript, PostgreSQL + Prisma. One API, not microservices.

## Local setup
Requires Node.js 22 or newer and PostgreSQL; Docker Compose is an optional local DB shortcut.

1. In the repository root, run `docker compose up -d db`, or create a local PostgreSQL database yourself.
2. In `server/`, run `npm ci`, copy `.env.example` to `.env`, and set DATABASE_URL for your local database. Generate a unique refresh secret using `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` and replace the example value.
3. In `server/`: `npm run keys`, `npm run db:generate`, `npm run db:migrate`, then `npm run dev`. The API starts at http://localhost:5000. Optional `npm run seed` creates a local demo account; no readings yet.
4. In a second terminal, enter `client/` and run `npm ci && npm run dev`. Open the Vite URL (typically http://localhost:5173). Vite proxies /api to the API.
5. Run `npm run build` inside both folders. To run backend tests, use a separate disposable PostgreSQL database named with a **_test** suffix; run `npm run db:migrate` against it. With DATABASE_URL pointing to that test database and the usual local keys/refresh secret available, use `npm test` in server.

Never commit .env files, private keys, real patient data or credentials. Local Compose password and demo account are for local development only.

## Readings schema and migrations
`GlucoseReading` stores a calendar date (PostgreSQL DATE), one of four enum slots, and an integer mg/dL value. The composite unique constraint prevents duplicate slots per user per day (and thereby more than four readings). The migration adds a PostgreSQL CHECK for 40–600 mg/dL. The create-reading endpoint validates required/whole-number values and future dates, with clear Zod field errors.

Use `npm run db:migrate` on a fresh database to apply both migrations. For an existing local database created using the older `db:push` setup, first back it up and verify it exactly matches the original User/Session schema and has no migration history; then from `server/` run `npx prisma migrate resolve --applied 20261231000100_auth_baseline --schema schema.prisma` before `npm run db:migrate`. Do not reset a database containing data. Use migrations rather than `db push` so the custom SQL constraint is applied.

## Authentication contract
- POST /api/auth/register: name, email, password; server hashes password and returns safe profile.
- POST /api/auth/login: access JWT (15 minutes) in JSON, rotating refresh token (7 days) in HTTP-only cookie; hash stored in PostgreSQL.
- POST /api/auth/refresh: transaction consumes old session and issues a new one; frontend keeps JWT in memory and refreshes on reload or 401.
- GET /api/auth/me: Bearer JWT + user role middleware; returns only safe current-user data.
- POST /api/auth/logout: revokes refresh session and clears cookie. Existing short-lived access JWT expires naturally.

## Readings API

`POST /api/readings` requires a patient Bearer access JWT. Send JSON:

```json
{"date":"2026-10-15","slot":"AFTER_LUNCH","value":120}
```

The date must be a real calendar date in YYYY-MM-DD format, not later than today's UTC date (a documented timezone assumption for this MVP). Values must be integer JSON numbers between 40 and 600. Valid slots: MORNING_FASTING, AFTER_BREAKFAST, AFTER_LUNCH, AFTER_DINNER. Owner identity comes exclusively from the verified JWT; extra request fields are rejected. Returns 200 with a message and the stored reading. Duplicate slots return 409 via the database unique constraint; invalid inputs return 400 with field errors; unauthenticated requests return 401 and non-patient roles return 403. Express 5 forwards rejected async controllers to the shared error handler.

Other readings endpoints (same patient Bearer JWT):
- GET /api/readings: returns 200 with a data array ordered by date descending and slot ascending. Optional `?date=YYYY-MM-DD` filters one date. Empty results return an empty array.
- GET /api/readings/:id: returns 200 with the owned reading.
- PATCH /api/readings/:id: accepts a non-empty subset of date, slot and value, returns 200 with the updated reading. Reuses create validation and rejects unknown fields.
- DELETE /api/readings/:id: returns 204 with no body.

Invalid UUIDs or query/body values return 400; missing or other-user readings return the same 404. Each Prisma query includes the authenticated userId, and a conflicting update returns 409.

## Reports API

All reports require a patient Bearer JWT and a required non-future `date=YYYY-MM-DD` query parameter. Report dates use UTC calendar days.

- GET /api/reports/daily?date=2026-10-15: selected day, with slot-ordered readings.
- GET /api/reports/month-to-date?date=2026-10-15: October 1–15 inclusive.
- GET /api/reports/monthly?date=2026-10-15: September 1–30 inclusive (whole previous month).

All return HTTP 200 with `message` and `data: {from,to,highest,lowest,average,count}`. Daily also includes `readings`. Averages are rounded to one decimal; display with one decimal in the client. Empty ranges have count 0 and null statistics; daily readings is an empty array. No separate reports table is needed: all queries filter by authenticated userId and date, and reflect changes to readings immediately.

## Next implementation milestones
- Build reading forms, lists and report UI; add validation, ownership and report tests.
- Complete demo seed with fictional readings, screenshots and README notes; review and make repository public before submitting.

## Notes
This repository contains an adapted authentication foundation and project scaffold, not the complete assessment. AI assistance was used to adapt the starter, implement the readings and reports APIs, and write and run integration tests; the applicant should review and understand the implementation before submission. The production deployment should use HTTPS, its own secrets and safe database configuration; access-token revocation before expiry and stronger monitoring are future improvements.
