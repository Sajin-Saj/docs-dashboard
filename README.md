# LedgerLens (docs-dashboard)

> **A Next.js dashboard for invoice extraction review and cited document Q&A — with a zero-setup public demo built in.**

[![CI](https://github.com/Sajin-Saj/docs-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/Sajin-Saj/docs-dashboard/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black.svg)](https://nextjs.org)

LedgerLens is the web app that ties the two backend projects together: upload an invoice and follow its live
job status, review the extracted JSON side by side with the original document (flagged fields highlighted,
totals re-checked as you type), and chat with policy documents through streamed answers whose `[n]` citations
open the exact source passage.

It runs in two modes:

| Mode | When | Backend needed | Behaviour |
|---|---|---|---|
| **Public demo** (default) | `NEXT_PUBLIC_DEMO_MODE` is unset or `"true"` | **None** | Prefilled demo login, one sample invoice (same data as `invoice-extract-api`'s synthetic set), simulated upload/polling, built-in demo chat with four sample policy documents. Every screen is clearly labelled "Demo · sample data". |
| **Live** | `NEXT_PUBLIC_DEMO_MODE=false` at build time + server env | `invoice-extract-api` (project 1) and `askdocs-rag` (project 2) | Next.js route handlers act as a thin Node BFF: login, multipart upload, status polling, review, file proxy and SSE chat proxy. The browser never sees the JWT (httpOnly cookie). |

![Landing page](docs/screenshots/01-landing.png)

---

## What is in the app

| Route | What it does |
|---|---|
| `/` | Landing page with the value proposition and "Try the public demo" call to action |
| `/login` | Email/password login. Demo credentials are prefilled (`demo@ledgerlens.app` / `demo1234`); live mode forwards credentials to the invoice API and stores the JWT in an httpOnly cookie |
| `/dashboard` | Stats (needs review, reviewed, average OCR confidence) and the invoice list; quick links to upload and chat |
| `/upload` | Drag-and-drop upload (PDF, PNG, JPEG, TIFF, WebP ≤ 10 MB) with a **live job timeline**: queued → OCR → LLM extraction → validation → done, progress bar, failure state, auto-open review when finished |
| `/invoices/[id]` | **Side-by-side review**: source document on the left; editable vendor/invoice fields, line items, totals and reviewer note on the right. Flagged fields are highlighted in amber; validation checks update live; saving stores the corrected extraction and marks the invoice `reviewed` |
| `/chat` | Chat panel with streamed answers, a **Sources** sidebar, clickable `[n]` citation buttons that select the exact cited passage, suggested questions, refusal handling, error states and "Clear chat" |
| `/api/*` | Live-mode BFF only: `auth/login`, `auth/logout`, `invoices`, `invoices/[id]`, `invoices/[id]/review`, `invoices/[id]/file`, `chat` (SSE pipe) |

Auth is enforced in the `(app)` route group's server layout: any request to `/dashboard`, `/upload`,
`/invoices/*` or `/chat` without an `ll_session` cookie is redirected to `/login`.

### Screenshots (captured by the automated browser test)

| Dashboard | Upload — live job status |
|---|---|
| ![Dashboard](docs/screenshots/02-dashboard.png) | ![Upload processing](docs/screenshots/03b-upload-processing.png) |

| Side-by-side review — flagged field | Editing triggers live validation |
|---|---|
| ![Review flagged](docs/screenshots/04-review-flagged.png) | ![Live validation](docs/screenshots/05-review-editing-validation.png) |

| Streamed answer with citations | Clicking `[1]` opens the cited source |
|---|---|
| ![Chat answer](docs/screenshots/08-chat-answer.png) | ![Chat source](docs/screenshots/09-chat-source.png) |

| Refusal when the answer is not in the documents | Saved review |
|---|---|
| ![Chat refusal](docs/screenshots/10-chat-refusal.png) | ![Saved review](docs/screenshots/06-review-saved.png) |

Every screenshot in `docs/screenshots/` is produced by `npm run e2e` against a real headless Chrome.

---

## Architecture

```text
┌──────────────────────────── Browser (React client components) ────────────────────────────┐
│  /            /login            /dashboard        /upload        /invoices/[id]     /chat   │
│  landing      demo creds        list + stats      job poller    side-by-side       SSE +  │
│               or POST login                       (1.2s live)   editor + checks   sources  │
│                                                                                              │
│  lib/invoices.ts + lib/chat.ts  ── isDemoMode() ──►  demo: sample data + simulated stream   │
│                                                    └►  live: fetch("/api/…")                 │
└──────────────────────────────────────────────────────────────────────────────────────────┘
                         │ live mode only (Next.js route handlers, Node runtime)
                         ▼
┌──────────────────────── Next.js BFF (app/api/*) ────────────────────────┐
│ /api/auth/login  → POST invoice-api /api/v1/auth/token → httpOnly cookie │
│ /api/invoices    → forward multipart + Bearer token (from cookie)       │
│ /api/invoices/[id] → status proxy · …/review → review proxy              │
│ /api/invoices/[id]/file → stream original (presigned URL followed)       │
│ /api/chat        → pipe askdocs-rag POST /api/v1/ask SSE (text/event-    │
│                    stream) straight through, no buffering               │
└───────────────┬──────────────────────────────────────────┬──────────────┘
                ▼                                          ▼
   invoice-extract-api :8010                      askdocs-rag :8011
   FastAPI · Celery · Redis · PostgreSQL          FastAPI · pgvector · cross-encoder
   S3 storage · Tesseract · LLM validation       SSE: sources → token* → done (+refusals)
```

**Why a BFF instead of calling the services directly from the browser?** It keeps the JWT in an httpOnly
cookie (no token in localStorage), avoids CORS configuration on both backends, lets the Next.js server handle
SSE piping without buffering, and means the browser only ever talks to one origin.

**Why a full demo mode?** A recruiter should be able to open one link and use the whole product flow without
running Docker, signing up or paying for an LLM call. The demo is not a set of static images: upload really
polls a simulated job, the editor really validates arithmetic and re-renders the checks, and the chat really
streams tokens and citations from a deterministic extractive answerer over the four sample documents.

---

## Quickstart

### 1. Public demo — no backend, no keys

```bash
npm install
npm run build
npm run start        # http://localhost:3000  (default: demo mode)
```

Sign in with the prefilled credentials (`demo@ledgerlens.app` / `demo1234`) or click **Try the public demo**.
Then: **Upload → Use sample invoice → watch the job → review the flagged tax field → save → Ask documents →
click a suggested question → click `[1]`**.

### 2. Run the automated browser test (optional)

Requires Chrome/Edge installed (the script uses `playwright-core` with the system browser; no browser download).

```bash
npm run start        # in one terminal (demo build)
npm run e2e          # in another: 24 checks + screenshots in docs/screenshots/
```

### 3. Live mode against projects 1 and 2

Start the backends first:

```bash
# project 1 (invoice-extract-api): API on :8010
cd ../invoice-extract-api && docker compose up -d --build
# project 2 (askdocs-rag): API on :8011, then seed the 4 sample policy PDFs
cd ../askdocs-rag && docker compose up -d --build && docker compose exec api python -m scripts.seed --reset
```

Then build the dashboard with live mode enabled and point it at both APIs:

```bash
cp .env.example .env.local
# .env.local:
#   NEXT_PUBLIC_DEMO_MODE=false
#   INVOICE_API_URL=http://localhost:8010
#   ASKDOCS_URL=http://localhost:8011
npm run build && npm run start      # http://localhost:3000  (NEXT_PUBLIC_* is inlined at build time)
```

Create a dashboard account through the invoice API's register endpoint (or use the Swagger UI at
`http://localhost:8010/docs`):

```bash
curl -X POST http://localhost:8010/api/v1/auth/register -H "Content-Type: application/json" \
  -d '{"email":"you@example.com","password":"supersecret123"}'
```

Sign in on `/login` with those credentials. Everything now reads and writes real data: uploads go to the Celery
worker, reviews call `POST /api/v1/invoices/{id}/review`, files stream through the BFF, and chat pipes
`askdocs-rag`'s SSE stream.

### 4. Docker

```bash
docker compose up --build -d      # app on http://localhost:3000 (demo mode by default)
# for live mode: set NEXT_PUBLIC_DEMO_MODE=false, INVOICE_API_URL, ASKDOCS_URL in .env and rebuild
```

### 5. Publish a public demo link (recommended for the CV)

Import this repository into **Vercel** (or any Next.js host) and deploy with **no environment variables**: the
default build is demo mode, so the deployed URL is a working public demo with sample data only. If you also
want a live deployment, create a second Vercel project with the three env vars above and point them at hosted
instances of projects 1 and 2.

---

## Configuration (`.env.example`)

| Variable | Scope | Default | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_DEMO_MODE` | build-time (public) | `true` | `"false"` enables live mode in the browser bundle |
| `INVOICE_API_URL` | server-only | — | Base URL of invoice-extract-api (live mode) |
| `ASKDOCS_URL` | server-only | — | Base URL of askdocs-rag (live mode) |
| `COOKIE_SECURE` | server-only | `false` | Set `"true"` behind HTTPS so the session cookie is `Secure` |

No secrets are shipped to the browser: `INVOICE_API_URL`/`ASKDOCS_URL` are not `NEXT_PUBLIC_`; the JWT lives in
an httpOnly cookie set by the login route and is only readable server-side. `.env*` files are git-ignored and
`.env.example` contains placeholders only.

---

## Tech stack and why

| Layer | Technology | Why |
|---|---|---|
| Framework | **Next.js 16** (App Router, React 19, Server Components) | Server layout checks cookies and guards routes; client components handle editing/streaming; route handlers give a same-origin Node BFF without a separate server |
| Language | **TypeScript** (strict) | Shared types (`lib/types.ts`) for extraction records, validation checks and chat SSE events; `tsc --noEmit` in CI |
| Styling | Hand-written CSS design system in `app/globals.css` | No UI kit or Tailwind runtime needed; small bundle, full control over the responsive review/chat layouts, easy to audit |
| Client data layer | `lib/invoices.ts`, `lib/chat.ts`, `lib/validation.ts` | One interface for demo and live modes; deterministic demo answerer; SSE parser; client-side mirror of the backend's arithmetic checks |
| Icons | Inline SVG components (`components/Icons.tsx`) | No icon dependency |
| Tests | **Vitest** (unit) + **playwright-core** driving system Chrome (E2E) | 25 fast unit tests on pure logic; 24 browser checks covering login, upload, review, validation, save, chat, citations, refusal and sign-out |
| Delivery | Docker (multi-stage), docker-compose, GitHub Actions | CI runs typecheck + unit tests + production build + the browser E2E test |

---

## Results (measured 2026-12-25)

| Check | Result |
|---|---|
| `npm run typecheck` | Passes (TypeScript strict, no errors) |
| `npm run build` | Production build succeeds; 8 routes (6 dynamic app pages + API routes) |
| `npm test` (Vitest) | **25 / 25 passed** in ~1.1 s — formatting, invoice checks, demo answerer, SSE parsing, demo job state machine |
| `npm run e2e` (headless Chrome, demo build) | **24 / 24 checks passed**; no uncaught page errors; 11 screenshots written to `docs/screenshots/` |
| Demo upload timeline | queued → processing → needs_review in ~2.6 s simulated; auto-navigates to review at ~3.8 s |
| Review flow (demo) | 1 flagged field (`tax`); setting tax to 9000 immediately flags total ("Totals do not add up"); Reset restores; Save shows toast + "Reviewed by a human" + audit note kept |
| Chat (demo) | Hotel-limit question streams the correct sentence, 1 citation, "Grounded", `[1]` click selects *Expense and Travel Policy 2026, p. 2* with the cited snippet; stock-option question returns "Not found in the provided documents" with no citation links |
| **Live mode smoke** (Next BFF → projects 1 & 2) | BFF login `200` with `ll_session` + `ll_email` cookies; list `200`; upload `202`; poll → `completed` (vendor "Northwind Traders Pvt Ltd", total 18,687.91); original PDF proxied (`200`, 2,258 bytes); review `200` `reviewed`; chat SSE streamed **18 token events** and a grounded answer — *"The hotel limit is $180 per night for international travel. [1]"* with citation *Expense and Travel Policy 2026, p. 2* |
| Auth guard | After sign-out, `/dashboard` redirects to `/login`; wrong demo password shows an inline error |

The live-mode smoke used an earlier live build on port 3001; the default build in this repository is demo mode.

---

## Project structure

```text
docs-dashboard/
├── app/
│   ├── layout.tsx, globals.css
│   ├── page.tsx                 # landing
│   ├── login/page.tsx           # demo or live sign-in
│   ├── (app)/
│   │   ├── layout.tsx           # cookie guard + AppShell
│   │   ├── dashboard/page.tsx
│   │   ├── upload/page.tsx      # dropzone + live job timeline
│   │   ├── invoices/[id]/page.tsx  # side-by-side review
│   │   └── chat/page.tsx        # streamed answers + sources sidebar
│   └── api/                     # live-mode BFF (auth, invoices, file, review, chat SSE)
├── components/                  # AppShell, StatusBadge, Icons
├── lib/
│   ├── types.ts                 # shared TS types
│   ├── format.ts                # currency/date/bytes formatting, editable-form conversion, flags
│   ├── validation.ts            # client-side mirror of backend arithmetic checks
│   ├── demo-data.ts             # sample invoice, validation report, 12 sample doc pages, suggestions
│   ├── chat.ts                  # demo answerer + SSE parser + unified streamChat
│   ├── invoices.ts              # unified demo/live invoice client
│   └── bff.ts                   # server-only helpers for route handlers
├── public/demo/invoice_0000.png # rendered sample invoice (same data as invoice-extract-api)
├── tests/                       # 4 Vitest files, 25 tests
├── scripts/e2e-demo.mjs         # headless Chrome E2E + screenshots
├── docs/screenshots/            # generated by the E2E script
├── Dockerfile, docker-compose.yml, .env.example
└── .github/workflows/ci.yml
```

---

## Design choices, trade-offs and limits

- **Demo and live share one UI and one client interface.** `isDemoMode()` is the only branch; components never
  contain fake-data code paths. Trade-off: the demo logic ships in the client bundle (a few KB of sample data).
- **`NEXT_PUBLIC_DEMO_MODE` is build-time.** Flipping modes needs a rebuild; that is fine for a demo deploy and
  avoids exposing a runtime switch that could confuse reviewers.
- **Client-side validation is a mirror, not the authority.** The backend's validation report is stored when the
  review is saved; the client mirror exists only so reviewers get instant feedback. The two algorithms are kept
  in sync by description, not shared code (one is Python, one TypeScript) — a shared JSON schema/test vectors
  would be the next step.
- **In-memory demo review state.** Saved demo reviews live in `sessionStorage` for that browser tab; refreshing
  the dashboard shows the sample invoice as `needs_review` again. This is intentional for a stateless public demo.
- **Demo chat is extractive, not an LLM.** It ranks the 12 sample pages by content-token overlap (> 60%), picks
  the best sentence and cites `[1]`; otherwise it refuses. It is calibrated for the suggested questions and
  clearly labelled as a demo — the live mode uses `askdocs-rag` with its cross-encoder and streaming LLM.
- **No streaming abort UI.** The demo/Live chat supports an `AbortSignal` internally (used on unmount and Clear
  chat), but there is no visible "Stop generating" button yet.
- **File previews:** images render directly; PDFs in live mode use an `<iframe>` to the BFF file route. Office
  documents are not supported (the extraction API accepts PDF/images only).
- **Auth scope:** live mode has login/logout and route protection, but no signup page (create accounts via the
  invoice API), no password reset, and no per-user UI beyond what the invoice API enforces. Demo mode is
  intentionally open with published credentials.

---

## Licence

MIT — see [LICENSE](LICENSE). Demo data, documents and the sample invoice are synthetic; no employer or client
code or data is included.
