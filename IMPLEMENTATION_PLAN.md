# Pocketbook — Implementation Plan

Source: `UI Details.figcraft` (read-only). Product: personal finance dashboard that visualises transactions imported from a tracking app (CSV / Excel). Currency MYR (RM). Desktop 1440 px, mobile 390 px.

## 1. What the design contains

### Screens (10 frames → 5 routes)

| Route | Frames in design | Key parts |
|---|---|---|
| `/` Dashboard | Overview, Empty | 4 KPI stat cards, Cash flow bar chart (income vs expense per month), Spending-by-category donut, Recent transactions, Weekly spending (12 weeks), Week/Month toggle, empty state with 3 steps |
| `/transactions` | Transactions, Details | Summary (income / expenses / net + % saved), search + filter, table (date, description, category, account, amount), pagination, side drawer (edit category, account, date, note, "Leave out of reports", source file + row) |
| `/categories` | Categories, Edit budget | 6 budget cards (spent / budget / % / 6-month avg), monthly-by-category table (Jul–Dec + average + total), edit dialog (name, colour, monthly budget, rollover, warn at 90%) |
| `/import` | Import, Error (missing column), Success | 3-step wizard: upload (.csv/.xlsx, 10 MB) → column mapping (date, description, amount, category, income/expense, account) → preview with duplicate count; error banner; success stats (new, duplicates skipped, auto-categorised); import history |
| `/settings` | Settings | Currency, week start, date format, theme (light/dark/system), duplicate rule, auto-categorise, ignore transfers, export data, delete all data |

Shared layout: left sidebar (brand, 5 nav items, "Last import" status), top bar (title, subtitle, actions).

### Design system (from the file)

- **Colours:** Theme variables with Light + Dark modes — Background, Surface, Surface raised, Text, Text muted, Border, Primary `#514DE2`, Primary hover, On primary, Focus, Accent `#007A6D`, Success/Income `#16A34A`, Warning `#F59E0B`, Danger/Expense `#E11D48`, Info `#3B82F6`.
- **Type:** Inter (Regular, Bold) for text; JetBrains Mono for all amounts. Styles: Display 35, H1 29, H2 24, H3 20, Body large 17, Body 14, Body small, Caption, Label, Code.
- **Sizes:** spacing 8/16/24/32/40/48/64/80/96/128; radius 4/8/12/full; border 1 px (focus 2 px); icons 20 px, stroke 1.5.
- **Icons (16):** dashboard, transactions, categories, upload, settings, calendar, trending up/down, wallet, percent, search, bell, chevron down, arrow up-right/down-right, check circle. All match Lucide.
- **Accessibility:** WCAG AA, touch targets ≥ 44 px.


### Change from the design

The Settings screen says data is *"stored on this device"*. This plan stores data in a cloud Postgres database (Neon) behind a login instead, so the data follows you across devices. Update that copy to e.g. *"2,184 transactions from 4 imports, saved to your account."*

## 2. Stack

Goal: learn React and full-stack TypeScript (the developer already knows Laravel).

| Concern | Choice | Why |
|---|---|---|
| Language | **TypeScript** | One language for browser and server; type safety for money, dates and parsed rows |
| Framework | **Next.js (App Router) + React 19** | React UI and server code in one project and one deploy |
| Server logic | Server Components, Server Actions, Route Handlers | Read data on the server, handle forms and imports without a separate API |
| Validation | **Zod** | Validate every input on the server (like Laravel Form Requests) |
| Database | **Neon Postgres** (free tier, Singapore region) | Real SQL: `GROUP BY` for monthly/weekly/category totals, unique index for duplicates |
| ORM + migrations | **Drizzle ORM + drizzle-kit** | Typed SQL-like queries, migration files |
| DB driver | `pg` (node-postgres) + `attachDatabasePool` | Same driver for local Postgres (Laragon) and Neon; supports real transactions |
| Auth | **Better Auth** (email + password) | Self-hosted in the app, stores users in the same Postgres |
| Styling | **Tailwind CSS v4** + CSS variables | Map Theme variables 1:1 to CSS vars; dark mode via `class="dark"` |
| UI primitives | **shadcn/ui** (Radix) | Accessible dialog, sheet (drawer), select, switch, toggle group, table |
| Theme switch | next-themes | Light / dark / system, no flash on load |
| Icons | **lucide-react** | Same icon set as the design |
| Charts | **Recharts** | Bar chart, donut, weekly bars |
| Tables | TanStack Table | Sorting, filtering, pagination |
| CSV / Excel parsing | **PapaParse**, **SheetJS** (install from `cdn.sheetjs.com`) | Parse in the browser, see section 6 |
| Dates | date-fns | Week start setting, formats, ISO weeks (W39–W50) |
| Fonts | `next/font` (Inter, JetBrains Mono) | Self-hosted, no layout shift |
| Testing | Vitest + Testing Library | Parser, dedupe, money and totals logic |

Money rule: store amounts as **integer sen** in a `bigint` column (RM 186.40 → `18640`). Format with `Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' })`. Never use floats for money.

### Laravel → Next.js map (for learning)

| Laravel | Next.js stack |
|---|---|
| `routes/web.php` | Folders in `app/` (`app/transactions/page.tsx` = `/transactions`) |
| Blade / Inertia pages | React Server Components (`page.tsx`) |
| Layouts (`@extends`) | `layout.tsx` |
| Controller `store()` / `update()` | Server Action (`'use server'` function) |
| API controller | Route Handler (`app/api/.../route.ts`) |
| Form Request validation | Zod schema |
| Eloquent model | Drizzle table schema + queries |
| `php artisan migrate` | `npx drizzle-kit migrate` |
| Middleware `auth` | `proxy.ts` (called `middleware.ts` before Next.js 16) + session check in each action |
| Breeze / Fortify | Better Auth |
| `.env` | `.env.local` locally, Environment Variables on Vercel |
| Seeders | `scripts/seed.ts` |

## 3. Data model (Postgres / Drizzle)

```ts
user, session, account, verification   // created by Better Auth

transactions: id, userId, date (date), description, amountSen (bigint, signed),
              type ('income'|'expense'), categoryId, account, note,
              excluded (bool), importId, sourceRow, hash, createdAt
categories:   id, userId, name, colour, budgetSen (bigint), rollover (bool), alertAt90 (bool)
imports:      id, userId, fileName, importedAt, rowCount, newCount,
              duplicateCount, autoCategorisedCount
settings:     userId (PK), currency, weekStartsOn, dateFormat, theme,
              duplicateRule, autoCategorise, ignoreTransfers
```

- Every table has `userId`; every query filters by the logged-in user's id.
- Indexes: `transactions (userId, date)`, `(userId, categoryId)`, **unique `(userId, hash)`** for duplicates. Hash = date + amount + description (the design's rule).
- Import inserts use `ON CONFLICT DO NOTHING` inside one database transaction, so a failed import leaves no partial data and the skipped count is exact.

## 4. Project structure

```
app/
  (auth)/login, (auth)/register
  (app)/layout.tsx            sidebar + top bar, requires login
  (app)/page.tsx              dashboard
  (app)/transactions/  categories/  import/  settings/
  api/auth/[...all]/route.ts  Better Auth handler
components/ui/                shadcn primitives
components/                   StatCard, CategoryCard, AmountText, CategoryChip, charts/
db/
  schema.ts                   Drizzle tables
  index.ts                    Neon connection
  queries/                    totals by month / week / category
lib/                          money.ts, dates.ts, parse.ts, dedupe.ts, categorise.ts, auth.ts
drizzle/                      generated migrations
styles/globals.css            Theme variables (light + dark)
```

## 5. Build phases

1. **Setup** — `create-next-app` (TypeScript, Tailwind, App Router), shadcn, fonts, Theme variables in `globals.css`, light/dark switch, sidebar + top bar layout. Connect Neon, first Drizzle migration. Deploy an empty app to Vercel on day one.
2. **Auth** — Better Auth email + password, login/register pages, protect the `(app)` routes, create default categories for a new user.
3. **Import** — browser-side CSV/XLSX parse, auto column matching, missing-column error, preview, Server Action that saves rows with dedupe, success screen, import history. Unit tests for parse, money and dedupe.
4. **Transactions** — summary cards, searchable/paginated table (server-side), details drawer with edit and "leave out of reports".
5. **Dashboard** — KPI cards with "vs last month", cash-flow chart, category donut, recent list, weekly chart, Week/Month toggle, empty state.
6. **Categories + budgets** — budget cards, monthly table with averages, edit dialog (budget, rollover, 90% alert).
7. **Settings + polish** — preferences, export (CSV), delete all data with confirm, mobile 390 layout, WCAG AA check (keyboard, contrast, focus rings).

## 6. Import flow (important detail)

Vercel limits a request body to **4.5 MB**, but the design allows files up to 10 MB. So:

1. Parse the file **in the browser** (PapaParse / SheetJS).
2. User matches columns in the UI.
3. Send only the mapped rows to a Server Action in batches (e.g. 1,000 rows each).
4. Server validates every row with Zod again: never trust browser data.

## 7. Publishing (cost: RM 0)

| Service | Plan | Notes |
|---|---|---|
| **Vercel** | Hobby (free) | Personal, non-commercial use only. Auto-deploy from GitHub, preview URL for every branch |
| **Neon** | Free tier | Create it from the Vercel Marketplace (Neon integration) so `DATABASE_URL` is set for you. Pick the Singapore region |
| Custom domain | Optional, ~RM 40–60 / year | Vercel URL `*.vercel.app` is free |

Steps:

1. Push the project to GitHub.
2. Import the repo in Vercel.
3. Add Neon from the Vercel Marketplace (Singapore region).
4. Set the Vercel function region to Singapore (`sin1`) so the app sits next to the database.
5. Add the environment variables `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`.
6. Run `npx drizzle-kit migrate` against the production database.

After that, every push to `main` deploys to production.

## 8. Later (only if needed)

- Mobile app sharing the same data: add Route Handlers as a JSON API.
- Google login: Better Auth social provider.
- Direct bank import: not in the design; skip.

## 9. Risks

- **Secrets:** `DATABASE_URL` and `BETTER_AUTH_SECRET` stay server-side only. Never prefix them with `NEXT_PUBLIC_`, never commit `.env.local`.
- **Data isolation:** a missing `userId` filter would leak data between users. Put all queries in `db/queries/` and always pass the session user's id.
- **Neon free tier sleeps when idle:** the first request after a pause is slower (cold start). Fine for personal use. Check the current free-tier storage and compute limits before relying on it.
- **Vercel Hobby is non-commercial.** If the app ever charges users, move to Vercel Pro.
- **Tracker exports vary** (date formats, signed amount vs separate debit/credit columns). Mitigation: column-mapping step plus parser tests with real sample files.
- **Placeholder copy in the design:** nav items all say "Dashboard" and buttons say "Button". Final labels must be decided at build time.
