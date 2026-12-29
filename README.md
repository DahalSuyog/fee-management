# School Fee Management System

A small full-stack app for a school office. An admin manages students and fee categories, bills students with invoices, records full or partial payments, and sees what has been collected and what is still outstanding.

## Features

- **Admin login** with Better Auth. Sessions are stored in the database and sent as an HTTP-only cookie. Every page and API route except login needs a session, and public sign-up is disabled.
- **Google sign-in** (optional). A logged-in admin connects their Gmail on the Account page, and can then use "Sign in with Google". Google accounts that no admin has connected are rejected.
- **Students**: create, edit, delete, search (name, code or guardian phone), filter by class and status, pagination. Student codes (`STU-0001`) are generated automatically. A student's page shows their invoices, payments and totals.
- **Fee categories** (Tuition, Transport, ...): default amounts, an active / inactive toggle, and protection against deleting a category that is in use.
- **Invoices**: pick a student, add fee items (the amount is prefilled from the category), and see a live total. The server calculates the total and generates numbers like `INV-2026-0001`. The list has a status filter, search and colored status badges.
- **Invoice reports**: download the invoices as Excel (SheetJS) or PDF (pdfme by default) from the Invoices page. A report has every invoice that matches the current search and status filter, not just the page on screen, plus the totals.
- **Payments**: record full or partial payments in cash, bank transfer, cheque or online. Overpayment is blocked, and the invoice status moves UNPAID → PARTIAL → PAID on its own. Every invoice has its full payment history.
- **Dashboard**: total students, invoiced, collected and outstanding amounts, invoice counts by status, and the latest payments. It refreshes as soon as a payment is recorded, even in another tab.
- **API docs** with Swagger at `/api/docs`.

## Demo

Video walkthrough: DEMO_VIDEO_LINK_HERE

Log in with the seeded admin: **admin@school.com** with the password set in `SEED_ADMIN_PASSWORD` (`change-me` in `.env.example`).

What the demo shows:

1. **Login.** A wrong password shows an error, then a successful login opens the dashboard.
2. **Dashboard.** The four totals, the invoice counts by status and the latest payments, all from the seed data.
3. **Students.** Search by name or phone, filter by class, page through the list, then add a new student and see the generated `STU-` code.
4. **Fee categories.** Edit a default amount, switch a category off and on, and try to delete one that is used on invoices (409 message).
5. **New invoice.** Pick the new student and add Tuition and Transport (the amounts fill in). The total updates live. Remove an item and create the invoice (status UNPAID).
6. **Payments.** Record a partial payment (status PARTIAL). Try to pay more than the balance and get blocked, then pay the rest (status PAID, payment form hidden).
7. **Dashboard again.** The collected and outstanding totals have already changed.
8. **Swagger.** Open http://localhost:4000/api/docs, in the browser where you are logged in to the app, and call an endpoint. The session cookie is sent automatically.
9. **Tests.** Run `npm test` in `backend/`.

## Tech stack

| Part | Technology |
|---|---|
| Language | TypeScript everywhere |
| Backend | NestJS 12 (ESM), `@nestjs/config`, `@nestjs/swagger` |
| Database | PostgreSQL 16 with Prisma 7 (`@prisma/adapter-pg`), migrations in `backend/prisma/migrations` |
| Auth | Better Auth (email and password, Google, Prisma adapter), `bcrypt` |
| Validation | `class-validator` + `class-transformer` |
| Reports | SheetJS (`xlsx`) for Excel, `pdfme` for PDF, both generated on the backend. The PDF layout is made in a drag-and-drop designer |
| Tests | Vitest (the test runner NestJS 12 ships with) |
| Frontend | Next.js 16 (App Router) + Tailwind CSS 4, no other UI library |

## Prerequisites

- Node.js 20 or newer, and npm
- Docker (for the bundled PostgreSQL), or a local PostgreSQL 16

## Setup

1. Clone the repository.

   ```bash
   git clone <repo-url> fee-management
   cd fee-management
   ```

2. Start PostgreSQL.

   ```bash
   docker compose up -d
   ```

   This runs Postgres 16 on port 5432 with user/password `postgres`/`postgres` and a `school_fees` database. If you use your own PostgreSQL instead, create a database and point `DATABASE_URL` at it in step 3. If port 5432 is already taken on your machine, change the port in `docker-compose.yml` and in `DATABASE_URL`.

3. Backend (runs on port 4000).

   ```bash
   cd backend
   npm install
   cp .env.example .env
   npx prisma migrate deploy
   npx prisma db seed
   npm run start:dev
   ```

   `npm install` also runs `prisma generate`. Set `BETTER_AUTH_SECRET` in `.env` to a random value (`openssl rand -base64 32`), and change `SEED_ADMIN_PASSWORD` before seeding anything that is not a local test.

4. Frontend (runs on port 3000), in a second terminal.

   ```bash
   cd frontend
   npm install
   cp .env.example .env.local
   npm run dev
   ```

## Google sign-in (optional)

Without these steps the app works with passwords only.

1. In the [Google Cloud Console](https://console.cloud.google.com/), create a project and set up the OAuth consent screen (Google Auth Platform). While the app is in testing, add each admin's Gmail as a test user.
2. Create an OAuth client of type **Web application** with this authorized redirect URI:

   ```
   http://localhost:4000/api/auth/callback/google
   ```

   In production, use `<BETTER_AUTH_URL>/api/auth/callback/google`.
3. Put the client ID and secret in `backend/.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and restart the backend.
4. Log in with the password, open **Account** and click **Connect Google**. From then on, "Sign in with Google" works for that Gmail.

## URLs

| What | URL |
|---|---|
| App | http://localhost:3000 |
| API | http://localhost:4000/api |
| Swagger docs | http://localhost:4000/api/docs |

## Default login

The seed creates one admin from the values in `backend/.env`:

- Email: `SEED_ADMIN_EMAIL` (default `admin@school.com`)
- Password: `SEED_ADMIN_PASSWORD` (default `change-me`)

The seed also loads sample data: 6 fee categories, 20 students (2 of them inactive) and 25 invoices with payments, so there are UNPAID, PARTIAL and PAID invoices to look at. You can run it again at any time: it clears the students, fee categories, invoices and payments first, then reloads them. It also recreates the admin, which logs that admin out.

## Report designer

The layout of the PDF report is edited in the browser, by dragging elements on the page. It is a tool for developers: it runs only on your computer and is not part of the app.

```bash
cd backend
npm run designer
```

This opens http://127.0.0.1:5180. It needs neither the API nor the database.

- **Add** an element by dragging it from the left bar onto the page. **Double-click** a text or a table cell to change it.
- **Placeholders** such as `{studentName}` print the real data. Click one at the top to copy it, then paste it into a text or a cell.
- **The `invoices` table** has one row, which is repeated for every invoice. Its columns can be removed, reordered and combined, but keep the name `invoices`: it links the table to the data.
- **Header and footer** (second list at the top) edits what repeats on every page, such as the page number.
- **Preview PDF** shows sample data drawn by the same code as the real report. Use 60 rows to check the page breaks.
- **Save** writes `backend/assets/reports/invoice-report.json`. The next download uses it, without a restart. Commit the file to keep the change.

To print a new value, add it to `invoicePdfData` in `src/invoices/report/invoice-report.pdf.ts`. To add a report, create its layout file in `assets/reports/` and add it to `tools/report-designer/samples.ts`. The page size and margins are in `basePdf` in the layout file, in millimetres.

## Benchmark invoice PDFs

Run from `backend/` with `DATABASE_URL` configured for a local test database containing the dummy invoices numbered `PDFT-00000` through `PDFT-99999`. The benchmark reads existing records and prints results to the terminal by default. It does not seed the database or require a running API.

```bash
cd backend
npm run benchmark:pdf -- 100
npm run benchmark:pdf -- 100 --repeat
npm run benchmark:pdf -- 1000 --save
npm run benchmark:pdf -- 1000 --save-all
npm run benchmark:pdf -- 10000
npm run benchmark:pdf -- 100000
```

Start small. The largest runs can consume gigabytes of memory and may exceed the Node heap limit. Each size uses the normal invoice search with the corresponding prefix (`PDFT-000`, `PDFT-00`, `PDFT-0`, or `PDFT-`). A count mismatch stops the run before rendering. Search time depends on the entire database, even for a small result.

By default the tool runs once. Add `--repeat` for one initial run followed by five more runs and their per-metric medians. Excluding the initial run reduces the influence of startup costs such as loading fonts.

- `--save` writes a timestamped JSON report to `backend/benchmark-output/reports/` with the invoice count, search prefix, start time, and every run’s metrics.
- `--save-all` also writes the final run’s PDF to `backend/benchmark-output/pdfs/`. The JSON identifies the matching filename and run number.
- Either save option works with `--repeat`. The JSON then includes all six runs and the median of runs 2–6 for each metric.

Files are written after timing ends. The tool creates the output directories as needed and prints the saved paths. Git ignores these local files.

| Metric | Meaning |
| --- | --- |
| `databaseMs` | Elapsed time through the filtered Prisma query, including fetching students |
| `preparationMs` | Invoice mapping, balances and totals |
| `pdfMs` | PDF formatting, layout loading, rendering and buffer creation |
| `totalMs` | Elapsed time from service call to finished buffer, excluding HTTP and file transfer |
| `cpuMs` | Node process user and system CPU time during the call, excluding PostgreSQL. Parallel threads can make this exceed elapsed time |
| `processPeakMiB` | Peak resident memory of the whole benchmark process up to completion of the buffer, including startup and earlier runs. Each engine has its own process |
| `pdfBytes`, `pages` | File size and page count. Page counting runs after timing ends |

### Optional Gotenberg experiment

The default remains `PDF_ENGINE=pdfme`. Only the backend can select an engine. The authenticated download endpoint, filename, filters, XLSX, preview and designer are unchanged. Gotenberg has a separate [HTML template and stylesheet](backend/assets/reports/gotenberg). Review both layouts after changing columns or formatting. A failed conversion returns an error without retrying with another engine.

From the repository root, run `docker compose up -d gotenberg` and check `curl -fsS http://127.0.0.1:3001/health`. Ordinary Compose startup skips this profile. For a host-run backend use `GOTENBERG_URL=http://127.0.0.1:3001` and `GOTENBERG_TIMEOUT_MS=65000`. Run `PDF_ENGINE=gotenberg npm run start:dev` from `backend/` to test downloads manually. Stop the optional service with `docker compose stop gotenberg` from the root.

For the comparison use Linux, Node 24, installed backend dependencies, Poppler (`pdftotext`), and an existing local test database. Use Docker Compose and readable cgroup v2 counters for container accounting. With native PostgreSQL the default group is `/sys/fs/cgroup/system.slice/system-postgresql.slice`. Override with `BENCH_PG_CGROUP` if needed. Check the recorded group belongs to the configured database. Only the driver runs Docker inspection commands.

```bash
cd backend
npm run benchmark:pdf -- 100 --engine both --save-all
npm run benchmark:pdf -- 1000 --engine both --repeat --save
npm run benchmark:pdf -- 1000 --engine both --renderer --save
npm run benchmark:pdf -- 1000 --engine both --concurrency 2
npm run benchmark:pdf:load -- 1000 --engine both --concurrency 5 --repeat --save
node tools/pdf/check-layout.mjs
```

The CLI flag overrides the configured engine. Each round runs 1–10 simultaneous requests per engine. The driver compiles Nest with decorator metadata before starting isolated workers. `--renderer` reuses one ordered report in memory. The service and HTTP modes requery and verify the same fixture before rendering. Keep the database unchanged throughout. For load tests set `BENCH_EMAIL` and `BENCH_PASSWORD` in the ignored local environment or use the existing test-only `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. Better Auth must be configured locally. The driver starts loopback servers on free ports, signs in, validates ordinary reads, signs out and shuts them down. Do not use production credentials. The layout check uses synthetic fixtures after the build and writes local PDFs.

JSON includes raw requests and samples, wall time, combined CPU per validated report, memory in MiB, and differences relative to pdfme. A failed batch exits nonzero. Avoid stress runs on a busy PC. The preflight checks available memory and the sampler stops workers under memory pressure. See [measurements, limitations and reproduction commands](ideas/gotenberg-pdfme-benchmark-results.md).

## Running tests

```bash
cd backend
npm test
```

- `src/payments/payment.logic.spec.ts` covers the pure payment rules: status for nothing, part and all paid; the balance; zero, negative and more-than-2-decimal amounts rejected; overpayment rejected.
- `src/invoices/report/invoice-report.spec.ts` covers the reports: totals, the Excel cells (numbers, dates, text that looks like a formula), PDF output, and the download route with its filters.
- `src/common/reports/fill-template.spec.ts` covers how the report data is put into a PDF layout.
- `src/auth/auth.spec.ts` runs Better Auth on an in-memory database with a fake Google: unknown Google accounts are rejected, and connecting, signing in and disconnecting work.
- `src/payments/payments.service.spec.ts` tests the payment service against a mocked Prisma: two partial payments that add up to PAID, a partial payment followed by a rejected overpayment, a payment on a PAID invoice, and an unknown invoice (404).

## Database schema

| Table | What it holds | Relations |
|---|---|---|
| `users` | People who can log in. Every user is an admin | has many accounts and sessions |
| `accounts` | How a user logs in: the hashed password for email login, or a connected Google account and its email | belongs to a user |
| `sessions` | Active logins: token, expiry, IP address, user agent | belongs to a user |
| `verifications` | Short-lived codes used by Better Auth, such as the state of a Google redirect | - |
| `students` | Students and guardian contact details, ACTIVE / INACTIVE | has many invoices |
| `fee_categories` | Fee types with a default amount, active flag | used by many invoice items |
| `invoices` | One bill for one student: number, dates, total, paid, status | belongs to a student; has many items and payments |
| `invoice_items` | Lines on an invoice: fee category, description, amount | belongs to an invoice and a fee category |
| `payments` | Money received against an invoice: amount, method, reference, date | belongs to an invoice |

Every money column is `DECIMAL(12, 2)`. Foreign keys and `invoices.status` are indexed.

```
┌──────────┐ 1      * ┌──────────┐ 1      * ┌───────────────┐ *      1 ┌───────────────┐
│ students │──────────│ invoices │──────────│ invoice_items │──────────│ fee_categories│
└──────────┘          └──────────┘          └───────────────┘          └───────────────┘
                           │ 1
                           │
                           │ *
                      ┌──────────┐
                      │ payments │
                      └──────────┘

┌──────────┐ *      1 ┌──────────┐ 1      * ┌──────────┐
│ accounts │──────────│  users   │──────────│ sessions │
└──────────┘          └──────────┘          └──────────┘
```

## Payment and balance rules

- **Balance** = `totalAmount - paidAmount`. Every invoice response includes it as `balance`.
- An invoice's **total** is always the sum of its items, calculated on the server. An item without an amount uses its category's default. Every item must be greater than 0.
- New invoices need an **active** student and **active** fee categories, at least one item, and a due date on or after the issue date.
- A **payment** must be greater than 0, have at most 2 decimals, and be no more than the current balance. Overpaying returns 400 with a message. Payments on a PAID invoice are rejected.
- **Status**: paid = 0 → UNPAID, 0 < paid < total → PARTIAL, paid = total → PAID.
- A payment is saved in **one transaction**. The invoice row is locked and read again, the amount is checked, the payment is created, and `paidAmount` and `status` are updated. Two payments at the same moment can't overpay an invoice together.
- Money is added with Prisma `Decimal`, never JavaScript floats, and is sent to the client as strings with 2 decimals (`"1500.00"`).
- A student with invoices can't be deleted (409): set them INACTIVE instead. A fee category used on an invoice can't be deleted (409): deactivate it instead.

## API endpoints

All routes are under `/api`. Every route except `/auth/*` and the `GET /api` health check needs the session cookie, which is set when you log in. Browser requests from another origin must use `credentials: "include"`.

The `/auth/*` routes are handled by Better Auth, so they are not listed in Swagger. The app uses these:

| Method | Route | Description |
|---|---|---|
| POST | `/auth/sign-in/email` | `{ email, password }` → sets the session cookie and returns the user |
| GET | `/auth/get-session` | The current session and user, or `null` when logged out |
| POST | `/auth/sign-out` | Deletes the session and clears the cookie |
| POST | `/auth/sign-in/social` | `{ provider: "google" }` → returns the Google URL to open |
| POST | `/auth/link-social` | The same, but connects Google to the logged-in admin |
| GET | `/auth/callback/google` | Google redirects here |
| GET | `/auth/list-accounts` | The admin's sign-in methods |
| POST | `/auth/unlink-account` | `{ accountId }` → disconnects one (needs a login from the last 24 hours) |

All other routes:

| Method | Route | Description |
|---|---|---|
| GET | `/students` | `?search=&className=&status=&page=1&limit=10` |
| GET | `/students/:id` | Student with `invoiceSummary` (total invoiced, paid, balance) |
| POST | `/students` | Create (the student code is generated) |
| PATCH | `/students/:id` | Update |
| DELETE | `/students/:id` | Delete (409 if the student has invoices) |
| GET | `/students/:id/invoices` | The student's invoices |
| GET | `/students/:id/payments` | The student's payments |
| GET | `/fee-categories` | List, `?active=true` for active only |
| POST | `/fee-categories` | Create |
| GET | `/fee-categories/:id` | Get one |
| PATCH | `/fee-categories/:id` | Update (including `isActive`) |
| DELETE | `/fee-categories/:id` | Delete (409 if used on an invoice) |
| POST | `/invoices` | `{ studentId, issueDate, dueDate, notes?, items: [{ feeCategoryId, description?, amount? }] }` |
| GET | `/invoices` | `?status=&studentId=&search=&page=&limit=`, newest first |
| GET | `/invoices/report` | `?format=xlsx\|pdf&status=&search=`, a file with every matching invoice and the totals |
| GET | `/invoices/:id` | Invoice with student, items, payments and `balance` |
| POST | `/invoices/:id/payments` | `{ amount, method, reference?, paidAt?, note? }` |
| GET | `/invoices/:id/payments` | Payment history, newest first |
| GET | `/payments` | All payments, paginated, newest first |
| GET | `/dashboard/stats` | Totals, counts by status, 5 latest payments |

Lists that are paginated return `{ data: [...], meta: { page, limit, total, totalPages } }`. Errors return `{ statusCode, message, error, path, timestamp }`, except on `/auth/*`, where Better Auth returns `{ message, code }`. Validation errors use 400 (with a list of messages), and an invalid UUID in the path is also a 400. A missing record is 404. A conflict, such as a duplicate name or a record still in use, is 409.

## Project structure

```
.
├── docker-compose.yml          PostgreSQL 16 for local development
├── backend/                    NestJS API
│   ├── prisma/
│   │   ├── schema.prisma       Data model
│   │   ├── migrations/         SQL migrations
│   │   └── seed.ts             Admin + sample data (re-runnable)
│   ├── assets/fonts/           Mukta font (English and Nepali) for the PDF reports
│   ├── assets/reports/         PDF layouts, made with the report designer
│   ├── tools/report-designer/  Drag-and-drop designer for the PDF layouts (developers only)
│   ├── vendor/                 SheetJS package (see Notes)
│   ├── prisma.config.ts        Prisma config: schema, migrations, seed command, DATABASE_URL
│   └── src/
│       ├── main.ts             Bootstrap: /api prefix, CORS, Better Auth handler, Swagger
│       ├── app.module.ts       Global ValidationPipe, exception filter, session guard
│       ├── auth/               Better Auth config, global session guard, @Public()
│       ├── common/             Error filter, pagination, money helpers, validators, PDF rendering
│       ├── prisma/             PrismaService (global)
│       ├── students/           Students CRUD, search, invoice summary
│       ├── fee-categories/     Fee categories CRUD
│       ├── invoices/           Invoice creation, numbering, list and detail
│       │   └── report/         Excel and PDF report builders + tests
│       ├── payments/           Payment recording, payment.logic.ts + tests
│       └── dashboard/          Dashboard stats
└── frontend/                   Next.js app
    ├── app/
    │   ├── login/              Login page
    │   └── (app)/              Protected pages: dashboard, students, fee-categories, invoices, account
    ├── components/             Tables, forms, layout and small UI pieces
    └── lib/
        ├── api.ts              Fetch wrapper (session cookie, errors, 401 → /login)
        ├── auth-client.ts      Better Auth client
        ├── auth-context.tsx    Login state and current admin
        ├── google-account.ts   Google sign-in, connect and disconnect
        ├── use-api.ts          Data loading hook (refreshes after changes)
        └── types.ts            API response types
```

## Environment variables

**backend/.env**

| Variable | Example | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/school_fees?schema=public` | PostgreSQL connection |
| `BETTER_AUTH_SECRET` | output of `openssl rand -base64 32` | Secret used to sign session cookies. Use a long random value |
| `BETTER_AUTH_URL` | `http://localhost:4000` | Public URL of the API, without `/api` |
| `GOOGLE_CLIENT_ID` | from Google Cloud | Optional. Turns on Google sign-in together with the secret |
| `GOOGLE_CLIENT_SECRET` | from Google Cloud | Optional |
| `PORT` | `4000` | API port |
| `CORS_ORIGIN` | `http://localhost:3000` | The frontend origin allowed to log in and call the API |
| `SEED_ADMIN_EMAIL` | `admin@school.com` | Admin created by the seed |
| `SEED_ADMIN_PASSWORD` | `change-me` | That admin's password (stored hashed) |

**frontend/.env.local**

| Variable | Example | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api` | Base URL of the API |

## Notes and decisions

Where the brief left room for choice, I picked the simplest reasonable option:

- **Vitest instead of Jest.** NestJS 12 (the latest) creates ESM projects that use Vitest by default. The spec files and `npm test` work the same way.
- **Prisma 7.** Prisma 7 reads the database URL and the seed command from `backend/prisma.config.ts` instead of `schema.prisma` and the `prisma.seed` key in `package.json`, and it connects through the `@prisma/adapter-pg` driver adapter. The generated client goes to `backend/src/generated/prisma` (git-ignored, created by `npm install`).
- **Next.js Cache Components are off.** All pages load their data in the browser with the admin's session cookie, so server-side prerendering and caching bring nothing here. API calls use `cache: 'no-store'`, and the API sends `Cache-Control: no-store`.
- **Sessions** last 1 day and are extended while the admin is active. They are stored in the database, so logging out ends the session immediately.
- **No public sign-up.** Every user is an admin, so `disableSignUp` is on and the admin is created by the seed.
- **Google must be connected first.** Sign-up through Google is off, and so is automatic linking by matching email. The connected Gmail may differ from the admin's email. The Google tokens are not used after sign-in, and the access token is stored encrypted.
- **Deploying.** The session cookie is `SameSite=Lax`, so the frontend and API must share a parent domain (for example `app.school.com` and `api.school.com`).
- **Invoice numbers** use the year of the issue date (`INV-<year>-0001`) and restart at 0001 each year. They are generated inside the create transaction under a Postgres advisory lock, so two invoices can't get the same number.
- **SheetJS is installed from `backend/vendor/`.** The `xlsx` package on npm stopped at 0.18.5, and newer versions are only published on cdn.sheetjs.com. npm 12 blocks installs from a URL by default, so the official 0.20.3 file is committed, which is one of the ways SheetJS recommends.
- **Nepali text in PDF reports** uses Mukta from `backend/assets/fonts/` (SIL Open Font License). pdfme uses one font per text, so the font needs both English and Nepali letters. Deployments need the `assets/` folder next to `dist/`.
- **The backend fills in the report data, not pdfme.** pdfme evaluates the values it is given: `1500.00` becomes 1500, and a search for `{1+1}` becomes 2. `common/reports/fill-template.ts` puts the values in as plain text instead.
- **Student codes** continue from the highest existing code. Deleting the newest student frees its code for the next student.
- **Missing references in a request body** (an unknown `studentId` or `feeCategoryId` on a new invoice) return 404, like a missing id in the path. An inactive student or category returns 400.
- **A payment on a PAID invoice** returns 400, like other rejected payment amounts.
- **Phone numbers** must be 7-15 digits, optionally starting with `+`.
- **Dates** (`issueDate`, `dueDate`, `paidAt`) are calendar dates sent as `YYYY-MM-DD`. `paidAt` defaults to today.
- The class list in the UI is Nursery, LKG, UKG and Grade 1-10. The API accepts any class name.
- The new-invoice form loads up to 100 active students into its student picker, which is enough for this mini system.
- Money is shown as `Rs. 1,500.00` (comma every 3 digits).
