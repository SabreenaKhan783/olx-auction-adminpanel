# OLX Auction - Admin Panel

Administration panel for the OLX Auction platform. Built with Next.js (App Router), Tailwind CSS, JavaScript, Zustand, and Axios.

## What it is

A read-only admin dashboard for the OLX Auction marketplace. Provides an overview of listings, bids, payments, winners, and inspector accounts. The only write action is assigning or reassigning the Inspection Officer to a listing.

**Admins never place bids, change bids, prices, winners, or payment amounts.** The winner is decided by the system (highest bidder).

## How it connects to the backend

- The admin panel runs on port **3001** and talks to the shared backend at `http://localhost:5000/api`.
- Authentication uses an **httpOnly cookie** named `token` set by the backend on login. The token is never stored in localStorage.
- Every API call goes through a shared Axios instance with `withCredentials: true`.
- The backend protects admin routes with `requireAuth` + `role('admin')` middleware. Frontend guards are only for UX.

## Environment variables (names only, no secrets)

Copy `.env.example` to `.env.local` and fill in the values:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend API base URL, e.g. `http://localhost:5000/api` |

The backend `.env` must have `CLIENT_URL` set to a comma-separated list that includes `http://localhost:3000` and `http://localhost:3001` so CORS allows both apps. Example: `CLIENT_URL=http://localhost:3000,http://localhost:3001`. **Do not commit real secrets.**

## Ports

| App | Port |
|---|---|
| Backend (Express + MongoDB) | 5000 |
| User website (Next.js) | 3000 |
| Admin panel (Next.js) | 3001 |

## How to run all three apps

### 1. Backend
```bash
cd olx-auction/server
npm start
```
The server reads `CLIENT_URL` from its `.env`. Make sure it lists both `http://localhost:3000` and `http://localhost:3001`. Restart the server after changing this value.

### 2. User website
```bash
cd olx-auction/client
npm run dev
```
Runs on `http://localhost:3000`.

### 3. Admin panel
```bash
cd adminpanel
npm run dev
```
Runs on `http://localhost:3001`. Use `npm run build && npm run start` for production mode.

## How to create the admin account

The backend exposes a dedicated admin-account creation endpoint:
`POST /api/auth/admin`

The body needs `name`, `email`, `phone`, and `password` (minimum 8 characters). The first admin can be created without a special key; after that, further admin creation requires the `ADMIN_SETUP_KEY` from the server's `.env`.

Do not store or print the admin password anywhere. Use the existing seed script in the server (if present) or call the `/api/auth/admin` endpoint directly.

Example registration of the first admin:
```bash
curl -X POST http://localhost:5000/api/auth/admin \
  -H "Content-Type: application/json" \
  -d '{"name":"Admin","email":"admin@example.com","phone":"03001234567","password":"a-strong-password"}'
```

The response sets an httpOnly token cookie; sign in at `http://localhost:3001/login` with those credentials.

## API endpoints used by this panel

All admin endpoints require an authenticated admin session.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/health | API status check |
| GET | /api/auth/me | Restore session on load |
| POST | /api/auth/login | Admin login |
| POST | /api/auth/logout | Sign out |
| GET | /api/admin/stats | Dashboard statistics |
| GET | /api/admin/assignments | Listings with inspection info |
| GET | /api/admin/inspectors | Inspector accounts and workload |
| GET | /api/admin/bids | All bids with real bidder identities |
| GET | /api/admin/listings/:id/bids | Bids for a single listing |
| GET | /api/admin/winners | Sold/ended listings with winner and payment status |
| PATCH | /api/admin/listings/:id/inspection | Assign/reassign inspector (only write action) |
| GET | /api/payments/admin | All payments and summary |

## Project structure

```
adminpanel/
  app/
    (panel)/          # Protected routes, wrapped with auth guard layout
      layout.js       # Sidebar + top bar shell (responsive drawer on mobile)
      page.js         # Dashboard
      listings/       # Listings & Inspection assignment
      bids/           # Bids table
        [listingId]/  # Single listing bid history
      payments/       # Payments table with CSV export
      winners/        # Winners list
      inspector/      # Inspector accounts
    (auth)/login/     # Admin login page (route group, URL is /login)
    layout.js         # Root layout with AuthProvider
    globals.css       # Brand styles
  components/
    layout/           # PageHeader
    providers/        # AuthProvider
    ui/               # StatCard, StatusBadge, EmptyState, ErrorState,
                      # Modal, Toast, Pagination, Skeleton
  lib/
    api.js            # Axios instance
    utils.js          # formatCurrency, formatDate (Asia/Karachi)
  store/
    authStore.js      # Zustand auth state
```

## Stage 4 backend additions (files changed in olx-auction/server)

- `server/src/routes/adminRoutes.js` — Added three new read-only endpoints behind `requireAuth` + `role('admin')`:
  - `GET /api/admin/stats` — counts by listing status, totals of paid/commission/seller payout, mismatch count, bids per day and commission per day for the last 14 days.
  - `GET /api/admin/listings/:id/bids` — all bids of one listing in time order with bidder name and email, plus listing summary and winner (when sold).
  - `GET /api/admin/winners?page=&limit=` — sold/ended listings with winner, winning bid, bid count, and payment status.
- `server/.env` — `CLIENT_URL` updated to include `http://localhost:3001` alongside `http://localhost:3000`.

These endpoints do not change bids, payments, prices, winners, or users. Existing endpoint response shapes are unchanged.

## Out of scope

User or listing approval screens, disputes, promotions, refunds, changing the commission rate, editing bids or payments, buyer/seller/inspector features, a second backend, real-time sockets, email.
