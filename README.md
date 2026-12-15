# Personal Finance Tracker

[![CI](https://github.com/hongchengmao-hub/personal-finance-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/hongchengmao-hub/personal-finance-tracker/actions/workflows/ci.yml)

Full-stack app for tracking expenses and income, budgets, recurring bills, spending insights, and an AI assistant.

**Live demo:** https://d1zc2uuv2xaa8f.cloudfront.net (click "Try the demo", no sign-up needed)

**Stack:** React + TypeScript · Node.js + Express + TypeScript · PostgreSQL + Prisma · Zod · AWS

> Status: backend API complete (milestones 1–10); React app with login and register (M11); pages for transactions, categories, budgets and recurring bills (M12–M13); a dashboard with charts (M14); an AI assistant (Gemini) with a chat panel that asks before changing anything (M15–M16); a "Try the demo" button with 12 months of sample data (M17); CI with end-to-end tests (M18); and an AWS deployment (M19). Next: polish.

## Prerequisites

- Node.js 22.12 or newer
- Docker Desktop (for the local PostgreSQL database)

## Getting started

```bash
# 1. Start PostgreSQL (from the project root)
docker compose up -d

# 2. Install backend dependencies
cd server
npm install

# 3. Create your local env file, then set JWT_SECRET in it to a long random string:
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
#    Also set GEMINI_API_KEY (free key from https://aistudio.google.com) and GEMINI_MODEL.

# 4. Create the database tables and load starter data
npm run db:migrate          # applies migrations in prisma/migrations
npm run db:seed             # demo account with 12 months of sample data

# 5. Run the API in watch mode
npm run dev

# 6. In a second terminal, run the React app
cd client
npm install
npm run dev                 # http://localhost:5173
```

The Vite dev server forwards `/api` and `/health` to the API on port 4000, so the browser sees one
origin and the login cookie just works.

Check it: open <http://localhost:4000/health>, which should return `{"status":"ok","database":"up", ...}`.
If Postgres is not running it returns HTTP 503 with `"database":"down"`.

Interactive API docs (Swagger UI) are at <http://localhost:4000/api/docs>. Register or log in there
first; the browser then sends the login cookie with every "Try it out" request.

## API

Amounts are integer cents (`1250` = $12.50). Dates are `YYYY-MM-DD`, months are `YYYY-MM`.
Every endpoint except health, register, login and logout needs the login cookie, and only ever
reads or changes the logged-in user's own data. Another user's record returns 404.

| Area         | Endpoints                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------- |
| Health       | `GET /health`                                                                                                 |
| Auth         | `POST /api/auth/register`, `/login`, `/demo`, `/logout`; `GET /api/auth/me`                                   |
| Categories   | `GET`, `POST /api/categories`; `PATCH`, `DELETE /api/categories/:id`                                          |
| Transactions | `GET /api/transactions?page=&limit=&from=&to=&categoryId=&type=&sort=`; `POST`; `GET`, `PATCH`, `DELETE /:id` |
| Budgets      | `GET /api/budgets`; `GET /api/budgets/status?month=`; `PUT`, `DELETE /api/budgets/:categoryId`                |
| Recurring    | `GET`, `POST /api/recurring`; `POST /api/recurring/generate`; `PATCH`, `DELETE /api/recurring/:id`            |
| Insights     | `GET /api/insights/summary?month=`, `/by-category?month=&type=`, `/trend?months=&endMonth=`                   |
| AI chat      | `POST /api/chat` (send the conversation), `POST /api/chat/confirm` (save a proposed change)                   |
| Docs         | `GET /api/docs` (Swagger UI), `GET /api/docs/openapi.json`                                                    |

Errors always have the same shape: `{ "error": { "code": "NOT_FOUND", "message": "...", "details"?: [...] } }`.

**Authentication.** Passwords are hashed with bcrypt. Register and login set a JWT in an
`httpOnly` cookie named `token` (valid for 1 day), which the browser sends with every request.

**Recurring transactions.** The frontend calls `POST /api/recurring/generate` when the app loads.
It creates a transaction for every due occurrence and is safe to call any number of times.

**AI assistant.** `POST /api/chat` sends the conversation to Google Gemini (free tier) with a set
of tools. Read tools (monthly summary, spending by category, budgets, categories, recent
transactions) call the same services as the REST API, scoped to the logged-in user. Write tools
only return a `pendingAction`; nothing is saved until the user confirms it with
`POST /api/chat/confirm`. Each user gets 20 messages a day (5 for the demo account). The API key
stays on the server, and tests use a fake model, so they never call Google.

**Demo account.** "Try the demo" calls `POST /api/auth/demo`, which logs the visitor in to one
shared demo account. Because visitors (and the assistant) can change its data, each call first
resets it: in one database transaction it deletes the account's data and rebuilds 12 months of
income, spending, budgets and recurring bills, dated so the last month ends today. A Postgres
advisory lock makes two resets at the same moment run one after the other. The demo's AI usage is
not reset, so the daily cap still holds, and the endpoint is limited to 10 calls per 15 minutes per IP.

**Hardening.** Security headers (Helmet), CORS limited to `CLIENT_ORIGIN`, rate limits (600
requests per 15 minutes per IP, and 10 failed logins or sign-ups per 15 minutes), and one JSON log
line per request (pino) with a request id that is also returned in the `X-Request-Id` header.

## Tests

Tests use a separate database, `finance_tracker_test`, created by `docker/postgres/init.sql` the first
time the container starts. Set `DATABASE_URL_TEST` in `server/.env` (see `.env.example`), then run
`npm test` in `server/`. The test run applies migrations to the test database first, and tests wipe
its tables between runs, so your development data is never touched.

The client has component tests (`npm test` in `client/`, with a fake API) and end-to-end tests
(`npm run test:e2e`). The end-to-end tests use Playwright to drive a real Chromium browser through
sign-up, login, adding a transaction and the demo. Playwright starts its own API (port 4100) and
production build of the app (port 5180) against a separate `finance_tracker_e2e` database, so it can
run while `npm run dev` is running. Install the browser once with `npx playwright install chromium`.

**CI.** GitHub Actions (`.github/workflows/ci.yml`) runs on every push to `main` and every pull
request: type check, lint, format check, tests and build for the server (against a Postgres service
container) and for the client, then the end-to-end tests once both pass. If an end-to-end test fails,
the Playwright report with traces is saved on the run page.

## Deployment (AWS)

```
Browser --HTTPS--> CloudFront --+-- /api/*  --> EC2 t3.micro (API container) --> RDS Postgres 17
                                +-- other   --> S3 (React build)
```

All AWS resources are defined in one CloudFormation template, `infra/template.yml`, so the setup is
versioned in git and can be removed with one `delete-stack`.

- **One domain.** CloudFront serves the React app from a private S3 bucket and forwards `/api/*` to the
  API, so the login cookie is first-party and the browser needs no CORS.
- **Locked down.** The API server accepts traffic only from CloudFront's addresses, the database only
  from the API server, and there is no SSH: commands reach the server through AWS Systems Manager. The
  server's IAM role can only pull this app's images, read this app's parameters and write its logs.
- **Secrets** (database password, JWT secret, Gemini key) are encrypted SSM parameters. The template and
  the server read them by name; they never appear in git, the template or the console.
- **Deploys** build the API image (tagged with the git commit), push it to ECR, and run
  `infra/run-api.sh` on the server: migrations first, then the new container, then a health check.
  The React build goes to S3, with long caching for hashed files and none for `index.html`.
- **Monitoring.** API logs go to CloudWatch (14 days). A CloudWatch alarm and a monthly budget send email
  alerts.

```bash
# needs the AWS CLI logged in (profile "finance-tracker", region us-east-2) and Docker
./infra/setup-secrets.sh                                  # once: store secrets in SSM
ALERT_EMAIL=you@example.com ./infra/deploy-stack.sh       # create/update the AWS resources
./infra/deploy-app.sh                                     # ship the code (or: api | web)
```

## Backend scripts (`server/`)

| Script                        | What it does                                  |
| ----------------------------- | --------------------------------------------- |
| `npm run dev`                 | Start the API with auto-reload (tsx)          |
| `npm run build` / `npm start` | Compile to `dist/` and run the compiled build |
| `npm run typecheck`           | TypeScript type check without emitting files  |
| `npm run lint`                | ESLint                                        |
| `npm test`                    | Run all tests once (`test:watch` to re-run)   |
| `npm run format`              | Prettier (`format:check` to only check)       |
| `npm run db:migrate`          | Create and apply Prisma migrations            |
| `npm run db:studio`           | Open Prisma Studio to browse the database     |

## Frontend scripts (`client/`)

| Script              | What it does                                        |
| ------------------- | --------------------------------------------------- |
| `npm run dev`       | Start the Vite dev server on port 5173              |
| `npm run build`     | Type check, then build to `dist/`                   |
| `npm run typecheck` | TypeScript type check                               |
| `npm run lint`      | ESLint                                              |
| `npm test`          | Component and unit tests (Vitest + Testing Library) |
| `npm run test:e2e`  | End-to-end tests in a real browser (Playwright)     |
| `npm run format`    | Prettier (`format:check` to only check)             |

## Project structure

```
finance-tracker/
├── server/            # Express API
│   ├── prisma/        # schema.prisma, migrations/, seed.ts
│   ├── prisma.config.ts
│   ├── vitest.config.ts
│   ├── tests/         # unit/ and integration/ (Vitest + Supertest)
│   └── src/
│       ├── app.ts     # builds the Express app (imported by tests)
│       ├── ai/        # Gemini client, AI tools, system prompt
│       ├── server.ts  # starts the HTTP server
│       ├── config/    # validated environment variables
│       ├── constants/ # default categories
│       ├── demo/      # builds the demo account's 12 months of data
│       ├── lib/       # shared Prisma client and logger
│       ├── generated/ # Prisma client code (generated, not committed)
│       ├── routes/    # URL -> middleware -> controller
│       ├── controllers/ # HTTP in and out (req, res, cookies)
│       ├── services/  # business logic and database queries
│       ├── schemas/   # Zod schemas for request input
│       ├── middleware/ # auth, validation, rate limits, logging, errors
│       ├── docs/      # OpenAPI document
│       └── utils/     # AppError, dates, pagination, JWT, cookies
├── client/            # React app (Vite + Tailwind)
│   ├── e2e/           # Playwright end-to-end tests
│   ├── playwright.config.ts
│   └── src/
│       ├── api/       # fetch wrapper and typed API calls
│       ├── features/  # pages and hooks per feature (auth, transactions, budgets, dashboard, chat...)
│       ├── components/ # buttons, fields, layout
│       ├── pages/     # dashboard and placeholder pages
│       ├── lib/       # query client, form error helper
│       ├── routes.tsx # every route in one place
│       └── index.css  # Tailwind + design tokens (colors, font)
├── .github/workflows/ # CI pipeline
├── infra/             # CloudFormation template and deploy scripts (AWS)
├── docker/            # Postgres init script
└── docker-compose.yml
```
