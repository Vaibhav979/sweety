# Sweety

A personal blood glucose tracker with private readings and daily, month-to-date and previous-month reports.

**Live demo:** [sweety-azure.vercel.app](https://sweety-azure.vercel.app) · Evaluation only; use fictional account details and sample readings.

**Stack:** React, TypeScript, Express 5, Prisma and PostgreSQL.

## Features

- Signup/login with bcrypt, JWT access tokens and rotating refresh cookies.
- Private readings CRUD: four daily slots, value/date validation and duplicate prevention.
- Daily, month-to-date and previous-month reports with min/max/average/count and empty states.
- Responsive dashboard, repeatable demo seed and 40 backend integration tests.

## Local setup

Requires Node.js 22+ and PostgreSQL (or Docker).

```bash
docker compose up -d db
cd server
npm ci
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Set `REFRESH_TOKEN_SECRET` in `server/.env` to the generated value. Compose exposes PostgreSQL on host port 5433; the example database URL matches. Change it if using your own PostgreSQL instance.

```bash
npm run keys
npm run db:generate
npm run db:migrate
npm run seed
npm run dev
```

In another terminal, from the project root:

```bash
cd client
npm ci
npm run dev
```

Open http://localhost:5173. The API runs on port 5000; Vite proxies API requests.

**Local demo:** `demo@example.test` / `LocalDemo123!`. The seed is repeatable and creates fictional readings for all three reports.

## API

All readings and reports require a patient's Bearer access token.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | /api/auth/register, /login, /refresh, /logout | Authentication |
| GET | /api/auth/me | Current user |
| POST, GET | /api/readings | Create or list readings |
| GET, PATCH, DELETE | /api/readings/:id | Read, update or delete an owned reading |
| GET | /api/reports/daily | Selected day |
| GET | /api/reports/month-to-date | Month start through selected day |
| GET | /api/reports/monthly | Whole previous month |

Readings use a date (`YYYY-MM-DD`), one of four meal-time slots and an integer value from 40–600 mg/dL. Reports require `?date=YYYY-MM-DD`; listing readings accepts it optionally. Dates cannot be in the future.

## Tests

Create a separate PostgreSQL database ending in `_test`. Use its URL as `DATABASE_URL` in the server shell, then run:

```bash
npm run db:migrate
npm test
npm run build
```

The 40 backend tests cover authentication, validation, ownership, CRUD and reports. The deployed application was also verified through its public API and a browser (registration, reading entry, report updates and session restoration). Build the frontend with `cd client && npm run build` from the repository root.

## Notes

- Calendar dates are interpreted in UTC. Empty reports return null statistics and a count of zero.
- Reading and report queries are scoped to the authenticated patient. The composite unique key enforces one reading per slot per day; a database CHECK enforces the glucose range.
- The backend is a modular monolith. Authentication is adapted from the existing [Auth Service](https://github.com/Vaibhav979/Auth-Service); AI assistance was used for implementation and tests.
- Required features are implemented. Optional future improvements: pagination, charts, full-app Docker Compose, frontend form tests, Redis caching, BullMQ reminders and doctor access.
- Demo credentials are for local use only. Never commit environment files, private keys or real patient data.

## Vercel demo deployment

```text
React/Vite → /api/* → Vercel Node.js function (Express) → Prisma → Neon PostgreSQL
```

The frontend and API share one HTTPS origin. Express and Neon run in Singapore; both hosting plans are free. GitHub `main` triggers production deployment. Production builds generate Prisma Client and apply migrations via the direct database URL.

Configure `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `REFRESH_TOKEN_SECRET` and base64 RSA keys `JWT_PRIVATE_KEY_B64` / `JWT_PUBLIC_KEY_B64` in Vercel. Set `VITE_PUBLIC_DEMO=true` for a public evaluation demo. Do not use real health data. Local setup remains unchanged.
