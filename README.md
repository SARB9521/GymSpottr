# GymSpottr

Full-stack gym management & live crowd tracking platform with a high-contrast Red & Black athletic UI.

---

## Live Links

- **Frontend (Vercel):** https://sarb-gymspottr.vercel.app *(update once deployed on Vercel)*
- **Backend API (Render):** https://sarb-gymspottr-api.onrender.com *(update once deployed on Render)*

---

## Key Features

- **Live Floor Occupancy & 240° RPM Crowd Gauge** — Real-time occupancy tracking with automatic 3-hour checkout for forgotten sessions (`node-cron` + real-time live query exclusion) and daily midnight reset (`23:59` `Asia/Kolkata`).
- **Dynamic Peak-Hour Traffic Chart** — 30-day hourly aggregation respecting owner-configured continuous or split-shift timings and closed weekdays.
- **Master QR Check-In & 6-Day Streak Calendar** — Deep-linked reception QR check-in/out (`/scan?code=...`), webcam + manual code entry, and Mon–Sat streak tracking with Sunday protected as Rest Day.
- **Owner-Controlled Membership Plans** — Monthly, Quarterly, and Yearly plans in ₹ (INR), chained renewal checkout (`UPI`, `CARD`, `CASH`), freeze protection, PDF receipt export (`jsPDF`), and paginated member billing ledger.
- **Equipment Catalog & AI Complaint Triage** — Client-side compressed photo uploads, auto-matched machine thumbnails, duplicate complaint merging, and Gemini-powered severity & priority scoring (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `1–100`) with deterministic keyword fallback.
- **AI Fitness Coach & Compact BMI Calculator** — Strictly scoped workout & Indian nutrition chat in clean plain text paired with an inline BMI calculator and one-click plan prefill.
- **Role-Based Auth & Validation** — JWT authentication (`MEMBER` / `OWNER` portals), segmented role-checked login/register tabs, password visibility toggle, and strict Indian mobile validation (`+91` + 10 digits `/^[6-9]\d{9}$/`).

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS v4, Axios, React Router (`React.lazy` code-splitting), Lucide React, `html5-qrcode`, `qrcode.react`, `jspdf`
- **Backend:** Node.js, Express, TypeScript, Prisma ORM, `node-cron`, `compression`, `bcryptjs`, `jsonwebtoken`
- **Database:** PostgreSQL (Supabase)
- **AI:** Google Gemini API (`gemini-2.5-flash` via `@google/genai`)

---

## Project Structure

```text
gymspottr/
├── client/
│   ├── public/                 # Static imagery (logo, hero, weights, bicep pose, equipment/) & manifest
│   ├── src/
│   │   ├── components/         # BrandLogo, CircularCrowdGauge, PeakHoursChart, TrainingStreakCard, Skeleton, ConfirmDialog, etc.
│   │   ├── context/            # AuthContext (JWT session, role verification)
│   │   ├── lib/                # Axios API client, badges, equipment image matching, INR formatting, image compression, PDF receipts
│   │   ├── pages/              # Public pages, Login/Register, ScanRedirectPage, MemberDashboard, OwnerDashboard
│   │   └── types/              # Shared TypeScript interfaces
│   ├── .env.example
│   ├── vercel.json             # SPA rewrite rule for React Router
│   └── package.json
└── server/
    ├── prisma/
    │   └── schema.prisma       # PostgreSQL models & indexes (Gym, User, MembershipPlan, Subscription, AttendanceLog, Equipment, Complaint, ComplaintUpvote)
    ├── src/
    │   ├── jobs/               # attendanceCleanup.ts (10-min >3h auto-checkout & 23:59 IST daily reset)
    │   ├── lib/                # prisma client, Gemini AI triage/coach service, gymTimingsCache, utils
    │   ├── middleware/         # JWT authenticate & requireOwner guards
    │   ├── routes/             # auth, attendance, memberships, facility, gym, ai endpoints
    │   ├── scripts/            # auditDuplicates.ts (read-only DB duplicacy check)
    │   └── index.ts            # Express server entry + compression + scheduled cron jobs
    ├── .env.example
    ├── prisma.config.ts
    └── package.json
```

---

## Local Setup Instructions

### 1. Clone & Configure Environment Variables

```bash
git clone https://github.com/SARB9521/GymSpottr.git
cd GymSpottr
```

Create environment files from the examples (never commit real `.env` files):

```bash
# Backend env
cp server/.env.example server/.env

# Frontend env
cp client/.env.example client/.env
```

Fill in `server/.env`:
- `PORT=5000`
- `JWT_SECRET=<your_jwt_secret>`
- `DATABASE_URL=<your_supabase_postgresql_connection_string>`
- `GEMINI_API_KEY=<your_google_gemini_api_key>` *(optional; deterministic fallbacks work offline if omitted)*

Fill in `client/.env`:
- `VITE_API_URL=http://localhost:5000/api`

### 2. Backend Setup (`server/`)

```bash
cd server
npm install
npx prisma generate
npx prisma db push
npm run dev
```

The Express API runs at `http://localhost:5000` (`GET /api/health`).

### 3. Frontend Setup (`client/`)

Open a second terminal:

```bash
cd client
npm install
npm run dev
```

The Vite dev server runs at `http://localhost:5173`.

---

## Deployment Notes

### Frontend (Vercel)
- **Root Directory:** `client`
- **Build Command:** `npm run build` (`tsc -b && vite build`)
- **Output Directory:** `dist`
- **SPA Routing:** Configured in `client/vercel.json` (`/(.*) -> /index.html`) so deep links like `/member`, `/owner`, and `/scan` resolve cleanly.
- **Environment Variable:** Set `VITE_API_URL` to your deployed backend URL (e.g., `https://sarb-gymspottr-api.onrender.com/api`).

### Backend (Render)
- **Root Directory:** `server`
- **Build Command:** `npm install && npx prisma generate && npm run build`
- **Start Command:** `npm start` (`node dist/index.js`)
- **Required Environment Variables:** `PORT`, `JWT_SECRET`, `DATABASE_URL`, `GEMINI_API_KEY`

---

## Author

Designed & Built by **Sarbjeet Singh** · Chandigarh, India · [GitHub Repository](https://github.com/SARB9521/GymSpottr)
