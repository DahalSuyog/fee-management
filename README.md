# School Fee Management System

A small full-stack app for a school office. An admin manages students and fee categories, bills students with invoices, records full or partial payments, and sees what has been collected and what is still outstanding.

## Features

- **Admin login** with JWT. Every page and API route except login needs a token.
- **Students**: create, edit, delete, search (name, code or guardian phone), filter by class and status, pagination. Student codes (`STU-0001`) are generated automatically. A student's page shows their invoices, payments and totals.
- **Fee categories** (Tuition, Transport, ...): default amounts, an active / inactive toggle, and protection against deleting a category that is in use.
- **Invoices**: pick a student, add fee items (the amount is prefilled from the category), and see a live total. The server calculates the total and generates numbers like `INV-2026-0001`. The list has a status filter, search and colored status badges.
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
8. **Swagger.** Open http://localhost:4000/api/docs, authorize with the token and call an endpoint.
9. **Tests.** Run `npm test` in `backend/`.

## Tech stack

| Part | Technology |
|---|---|
| Language | TypeScript everywhere |
| Backend | NestJS 12 (ESM), `@nestjs/config`, `@nestjs/swagger` |
| Database | PostgreSQL 16 with Prisma 7 (`@prisma/adapter-pg`), migrations in `backend/prisma/migrations` |
| Auth | `@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`, `bcrypt` |
| Validation | `class-validator` + `class-transformer` |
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

   `npm install` also runs `prisma generate`. Change `JWT_SECRET` and `SEED_ADMIN_PASSWORD` in `.env` before seeding anything that is not a local test.

4. Frontend (runs on port 3000), in a second terminal.

   ```bash
   cd frontend
   npm install
   cp .env.example .env.local
   npm run dev
   ```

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

The seed also loads sample data: 6 fee categories, 20 students (2 of them inactive) and 25 invoices with payments, so there are UNPAID, PARTIAL and PAID invoices to look at. You can run it again at any time: it clears the students, fee categories, invoices and payments first, then reloads them.

## Running tests

```bash
cd backend
npm test
```

- `src/payments/payment.logic.spec.ts` covers the pure payment rules: status for nothing, part and all paid; the balance; zero, negative and more-than-2-decimal amounts rejected; overpayment rejected.
- `src/payments/payments.service.spec.ts` tests the payment service against a mocked Prisma: two partial payments that add up to PAID, a partial payment followed by a rejected overpayment, a payment on a PAID invoice, and an unknown invoice (404).

## Database schema

| Table | What it holds | Relations |
|---|---|---|
| `admins` | Admin users (hashed passwords) | - |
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
                      │ payments │          ┌──────────┐
                      └──────────┘          │  admins  │ (stand-alone)
                                            └──────────┘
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

All routes are under `/api`. Every route except `POST /auth/login` (and the `GET /api` health check) needs `Authorization: Bearer <accessToken>`.

| Method | Route | Description |
|---|---|---|
| POST | `/auth/login` | `{ email, password }` → `{ accessToken, admin }` |
| GET | `/auth/me` | The logged-in admin |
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
| GET | `/invoices/:id` | Invoice with student, items, payments and `balance` |
| POST | `/invoices/:id/payments` | `{ amount, method, reference?, paidAt?, note? }` |
| GET | `/invoices/:id/payments` | Payment history, newest first |
| GET | `/payments` | All payments, paginated, newest first |
| GET | `/dashboard/stats` | Totals, counts by status, 5 latest payments |

Lists that are paginated return `{ data: [...], meta: { page, limit, total, totalPages } }`. Errors always return `{ statusCode, message, error, path, timestamp }`. Validation errors use 400 (with a list of messages), and an invalid UUID in the path is also a 400. A missing record is 404. A conflict, such as a duplicate name or a record still in use, is 409.

## Project structure

```
.
├── docker-compose.yml          PostgreSQL 16 for local development
├── backend/                    NestJS API
│   ├── prisma/
│   │   ├── schema.prisma       Data model
│   │   ├── migrations/         SQL migrations
│   │   └── seed.ts             Admin + sample data (re-runnable)
│   ├── prisma.config.ts        Prisma config: schema, migrations, seed command, DATABASE_URL
│   └── src/
│       ├── main.ts             Bootstrap: /api prefix, CORS, Swagger
│       ├── app.module.ts       Global ValidationPipe, exception filter, JWT guard
│       ├── auth/               Login, JWT strategy, global guard, @Public()
│       ├── common/             Error filter, pagination, money helpers, validators
│       ├── prisma/             PrismaService (global)
│       ├── students/           Students CRUD, search, invoice summary
│       ├── fee-categories/     Fee categories CRUD
│       ├── invoices/           Invoice creation, numbering, list and detail
│       ├── payments/           Payment recording, payment.logic.ts + tests
│       └── dashboard/          Dashboard stats
└── frontend/                   Next.js app
    ├── app/
    │   ├── login/              Login page
    │   └── (app)/              Protected pages: dashboard, students, fee-categories, invoices
    ├── components/             Tables, forms, layout and small UI pieces
    └── lib/
        ├── api.ts              Fetch wrapper (token, errors, 401 → /login)
        ├── auth-context.tsx    Login state and current admin
        ├── use-api.ts          Data loading hook (refreshes after changes)
        └── types.ts            API response types
```

## Environment variables

**backend/.env**

| Variable | Example | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/school_fees?schema=public` | PostgreSQL connection |
| `JWT_SECRET` | `change-me` | Secret used to sign access tokens. Use a long random value |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime (`1h`, `1d`, ...) |
| `PORT` | `4000` | API port |
| `CORS_ORIGIN` | `http://localhost:3000` | The frontend origin allowed to call the API |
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
- **Next.js Cache Components are off.** All pages load their data in the browser with the admin's token, so server-side prerendering and caching bring nothing here. API calls use `cache: 'no-store'`, and the API sends `Cache-Control: no-store`.
- **Invoice numbers** use the year of the issue date (`INV-<year>-0001`) and restart at 0001 each year. They are generated inside the create transaction under a Postgres advisory lock, so two invoices can't get the same number.
- **Student codes** continue from the highest existing code. Deleting the newest student frees its code for the next student.
- **Missing references in a request body** (an unknown `studentId` or `feeCategoryId` on a new invoice) return 404, like a missing id in the path. An inactive student or category returns 400.
- **A payment on a PAID invoice** returns 400, like other rejected payment amounts.
- **Phone numbers** must be 7-15 digits, optionally starting with `+`.
- **Dates** (`issueDate`, `dueDate`, `paidAt`) are calendar dates sent as `YYYY-MM-DD`. `paidAt` defaults to today.
- The class list in the UI is Nursery, LKG, UKG and Grade 1-10. The API accepts any class name.
- The new-invoice form loads up to 100 active students into its student picker, which is enough for this mini system.
- Money is shown as `Rs. 1,500.00` (comma every 3 digits).
