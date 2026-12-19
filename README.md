# ChainVerify — Frontend

Web client for **ChainVerify**, a tamper-evident supply-chain anti-counterfeit system.
Next.js 16 (App Router) · TypeScript · Tailwind CSS · shadcn/ui · TanStack Query v5

> Backend repo: [`blockchain-api`](https://github.com/Chirantan-Dey/blockchain-api) — FastAPI + MongoDB + Ethereum Sepolia.
> This repo is the UI only. All trust logic lives in the API and on-chain.

---

## Getting started

**Prerequisites:** Node.js 20+, and the backend running (locally or on Render).

```bash
git clone https://github.com/Chirantan-Dey/blockchain-frontend.git
cd blockchain-frontend
npm install
```

Create `.env.local`:

```env
NEXT_PUBLIC_API_URL=https://blockchain-api-pgiv.onrender.com
```

Run:

```bash
npm run dev      # http://localhost:3000
```

> If running the API locally, also add `http://localhost:3000` to the backend's
> CORS origins, or every request will be blocked.

### Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Frontend | Base URL of the FastAPI backend. Inlined at **build time** — changing it requires a redeploy. |

Backend-side variables that affect this UI (set on Render, not here):
`CORS_ORIGINS` (must include the deployed frontend URL) and `FRONTEND_BASE_URL`
(what QR codes encode — must be the deployed frontend URL, not localhost).

---

## What this is

One codebase, **two deliberately different surfaces**:

| Surface | Routes | Audience | Design |
|---|---|---|---|
| **Consumer Verify** | `/verify/[id]` | Anyone scanning a QR on a phone | Light, calm, clinical. One giant verdict. **No login.** |
| **Operator Console** | `/dashboard`, `/products`, … | Manufacturer / Distributor / Retailer / Customer | Dense control-room. Live chain status, mono hashes, custody timeline. |

The contrast is the pitch: *a consumer sees trust; an operator sees proof.*

---

## Live demo

- **Frontend:** `https://blockchain-frontend-ruddy.vercel.app/`
- **API:** `https://blockchain-api-pgiv.onrender.com`
- **API docs:** `https://blockchain-api-pgiv.onrender.com/docs`

> The API runs on Render's free tier. A keep-warm cron pings `/health` every 10 min;
> if it has slept, the first request can take ~50 s.

---

## Architecture

```
┌────────────────────────────┐
│  Next.js 16 (Vercel)       │
│  ┌──────────┐ ┌──────────┐ │
│  │ Operator │ │ Consumer │ │
│  │ Console  │ │ Verify   │ │
│  └────┬─────┘ └────┬─────┘ │
└───────┼────────────┼───────┘
        │ Bearer JWT │ public (no auth)
        ▼            ▼
┌────────────────────────────┐
│  FastAPI (Render)          │
│  auth / products / custody │
│  verify / users            │
└──────┬──────────────┬──────
       ▼              ▼
   MongoDB        Ethereum Sepolia
   (records)      (immutable hash anchors)
```

The database holds mutable records; the blockchain holds immutable SHA-256 anchors.
If someone edits the database, the hashes diverge and `/verify` reports **TAMPERED**.

---

## Features

**Operator Console**
- Register / login with role selection; JWT session persisted across refreshes.
- Create products (manufacturer only) and watch the on-chain anchor flip
  `pending → confirmed` live, with a link to the Sepolia Etherscan transaction.
- Download a scannable QR per product.
- Transfer custody by **username lookup** (no copy-pasting hex IDs).
- One-click **Mark as Received** for incoming shipments.
- Vertical custody timeline with per-event chain confirmation status.

**Consumer Verify (public)**
- Verdict badge: `GENUINE` / `SUSPICIOUS` / `TAMPERED` / `UNKNOWN`.
- Side-by-side **Database Record vs On-Chain Anchor** hash comparison.
- Plain-language explanations for every fraud flag
  (`HASH_MISMATCH`, `PREMATURE_SCAN`, `CLONED_QR`, `IMPOSSIBLE_GEO_JUMP`, `NO_CUSTODY_HISTORY`).
- Live scan-count telemetry.

**Engineering**
- TanStack Query polling that self-terminates once a transaction confirms.
- Authenticated PNG QR fetched as a blob (the endpoint requires a Bearer token,
  so a plain `<img src>` would 401).
- Global 401 handling via a custom event → session cleared → redirect to `/login`.
- Next 16-safe prerendering: client pages wrapped in `<Suspense>`, layout renders
  its shell unconditionally so no route segment is dropped.

---

## Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Landing / value proposition |
| `/login`, `/register` | Public | Auth |
| `/dashboard` | Authenticated | Role-aware overview |
| `/products` | Authenticated | Owner-scoped inventory |
| `/products/new` | Manufacturer | Create + anchor a product |
| `/products/[id]` | Authenticated | Details, QR, transfer, receive, timeline |
| `/profile` | Authenticated | Identity + Party ID |
| `/verify/[id]` | **Public** | Consumer QR verification |

---

## Roles & permissions

Permissions are **ownership-based**, not role-based, except product creation:

| Action | Who |
|---|---|
| Create product | Manufacturer only |
| Ship / transfer | Current owner of the product |
| Confirm receipt | Current owner of the product |
| View a product's details | Any authenticated user |
| Verify via QR | Anyone, no account |

The UI mirrors the API: it never renders an action the backend would reject
(e.g. the "New Product" button is hidden for non-manufacturers, and
`/products/new` redirects them away).

---

## Project structure

```
src/
├── app/
│   ├── page.tsx                  # landing
│   ├── layout.tsx                # providers + toaster
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (app)/
│   │   ├── layout.tsx            # sidebar shell + auth redirect
│   │   ├── dashboard/page.tsx
│   │   ├── profile/page.tsx
│   │   └── products/
│   │       ├── page.tsx
│   │       ├── new/page.tsx
│   │       └── [id]/page.tsx
│   └── verify/[id]/page.tsx      # public consumer page
├── components/
│   ├── ui/                       # shadcn primitives
│   ├── sidebar-nav.tsx
│   ├── transfer-dialog.tsx
│   ├── custody-timeline.tsx
│   ├── verdict-badge.tsx
│   └── hash-compare.tsx
└── lib/
    ├── api.ts                    # typed fetch client + blob QR
    ├── auth-context.tsx          # session + 401 event handling
    ├── query-provider.tsx        # TanStack Query client
    ├── types.ts
    └── utils.ts
```

---

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Serve production build |
| `npm run lint` | ESLint |

---

## License

MIT