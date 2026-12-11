# Monolith Identity Vault — Full-Stack 3D Authentication System

A production-quality, minimal obsidian SaaS authentication platform featuring an interactive **Three.js / React Three Fiber** 3D gyroscopic vault centerpiece, **Framer Motion** choreography, and a completely separate **Node.js + TypeScript + PostgreSQL** authentication API.

---

## Architecture & Project Structure

```text
/
├── frontend/                   # Standalone React 19 + TypeScript + Vite + R3F SPA
│   ├── src/
│   │   ├── animations/         # Three.js / React Three Fiber 3D scene & Framer Motion variants
│   │   ├── components/         # Reusable obsidian UI primitives & Sandbox Mail Inspector
│   │   ├── hooks/              # Auth context, reduced-motion, and device capability hooks
│   │   ├── pages/              # Login, Register, Forgot Password, Reset Password, Verify Email, Authenticated
│   │   ├── services/           # Typed fetch client with automatic CSRF token handling
│   │   └── styles/             # Tailwind CSS v4 + obsidian metallic surface tokens
│   ├── .env.example
│   ├── package.json
│   └── vite.config.ts
│
├── backend/                    # Standalone Express 5 + TypeScript + PostgreSQL REST API
│   ├── db/
│   │   └── migration/
│   │       └── V1__init_auth_schema.sql
│   ├── src/
│   │   ├── config/             # Zod-validated environment configuration
│   │   ├── db/                 # Unified PostgreSQL adapter (pg / Supabase + PGlite fallback) & migration runner
│   │   ├── middleware/         # Session auth, double-submit HMAC CSRF, rate limiting, Zod validation, errors
│   │   ├── routes/             # /api/health and /api/auth/* routes
│   │   ├── services/           # Auth business logic & Nodemailer/Sandbox mailer
│   │   ├── utils/              # BCrypt, SHA-256, HMAC, CSPRNG tokens, cookie builders, Zod schemas
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/                  # Vitest + Supertest integration test suite
│   ├── .env.example
│   └── package.json
│
└── docs/
    └── API.md                  # Full REST API specification
```

---

## Security & Authentication Highlights

- **BCrypt Password Hashing**: Cost factor 12 with timing-attack mitigation (constant-time dummy compare for unknown emails).
- **PostgreSQL Session Store (`user_sessions`)**: Opaque 256-bit CSPRNG session tokens; only `SHA-256` hashes are stored in PostgreSQL.
- **HttpOnly Cookies**: `HttpOnly`, `SameSite=Lax`, configurable `Secure`, `24h` standard TTL or `30d` when **Remember Me** is checked.
- **HMAC-Signed Double-Submit CSRF Protection**: Every mutation (`POST`/`PUT`/`PATCH`/`DELETE`) validates an `HttpOnly` signed CSRF cookie against the `X-CSRF-Token` header via `crypto.timingSafeEqual`.
- **Single-Use Expiring Tokens**: Email verification (`24h`) and password reset (`30m`) tokens are stored as `SHA-256` hashes and atomically marked `used_at` in PostgreSQL transactions.
- **Session Revocation on Password Reset**: Completing a password reset revokes all active sessions for that user.
- **Brute-Force & Abuse Protection**: Sliding-window per-IP rate limiters (`express-rate-limit`) plus per-account lockout (`5` consecutive failed attempts locks for `15` minutes).
- **Row-Level Security (RLS)**: Enabled on all 4 PostgreSQL tables (`users`, `user_sessions`, `email_verification_tokens`, `password_reset_tokens`) to prevent accidental PostgREST exposure on Supabase.

---

## 3D Experience & Accessibility

- **Interactive Gyroscopic Vault Core**: Faceted obsidian core (`MeshPhysicalMaterial` with clearcoat) inside 3 concentric brushed-titanium, platinum, and gunmetal gimbal rings with procedural studio `Lightformer` reflections (zero external HDR network fetches).
- **State-Reactive Motion**: Smoothly responds to pointer parallax, page transitions, input focus, submission loading, authentication success (concentric lock), and error recoil.
- **Accessibility & Performance**:
  - Honors `prefers-reduced-motion` across both Three.js animations and Framer Motion (`MotionConfig reducedMotion="user"`).
  - Adaptive DPR and geometry tessellation for low-end devices (`useDeviceTier`), plus a WebGL error boundary with a static vector fallback.

---

## Setup & Installation

### 1. Prerequisites
- Node.js `>= 20` (tested on Node `22`)
- PostgreSQL `15+` (or Supabase PostgreSQL, or embedded `pglite` for local development)

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env`:
- For **Supabase / PostgreSQL**:
  ```env
  DB_DRIVER=postgres
  DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT_REF.supabase.co:5432/postgres
  DB_SSL=true
  ```
- For **zero-setup local PostgreSQL (embedded PGlite)**:
  ```env
  DB_DRIVER=pglite
  PGLITE_DATA_DIR=.pglite-data
  ENABLE_DEV_OUTBOX=true
  ```

Run migrations and start the backend:

```bash
npm run migrate
npm run dev
```

Run backend integration tests and typecheck:

```bash
npm run typecheck
npm test
```

### 3. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:4000` so cookies and CSRF protection operate seamlessly on the same origin.

> **Testing Emails in Local / Sandbox Mode**: When `MAILER_MODE=sandbox` and `ENABLE_DEV_OUTBOX=true` (non-production only), a **Sandbox Mail** button appears in the bottom-right corner of the UI so you can inspect verification and password-reset emails and click their single-use action links directly.

---

## Deployment Instructions

### Database (Supabase PostgreSQL)
1. Create or select your Supabase project.
2. Apply `backend/db/migration/V1__init_auth_schema.sql` via `npm run migrate` (with `DB_DRIVER=postgres` and `DATABASE_URL` set) or the Supabase SQL Editor / MCP migration tool.
3. Keep RLS enabled on all four tables so Supabase anon/authenticated PostgREST keys cannot read credential or token tables.

### Backend API (Render / Railway / Fly.io / Docker)
1. Deploy `/backend` with `npm ci && npm run build`, start command `npm start`.
2. Set production environment variables:
   - `NODE_ENV=production`
   - `DB_DRIVER=postgres`
   - `DATABASE_URL=<supabase-postgres-connection-string>`
   - `DB_SSL=true`
   - `CSRF_HMAC_SECRET=<64-char-random-hex>` (`openssl rand -hex 32`)
   - `APP_URL=https://your-frontend-domain.vercel.app`
   - `CORS_ORIGINS=https://your-frontend-domain.vercel.app`
   - `COOKIE_SECURE=true`
   - `COOKIE_SAME_SITE=none` (if frontend and API are on different domains) or `lax` (if sharing a parent domain / reverse proxy)
   - `MAILER_MODE=smtp` with `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAILER_FROM`
   - `ENABLE_DEV_OUTBOX=false`

### Frontend (Vercel)
1. Connect the repository in Vercel with **Root Directory** set to `frontend`.
2. Build Command: `npm run build` · Output Directory: `dist`.
3. Set `VITE_API_BASE_URL=https://your-backend-api-domain.com` (or configure a Vercel rewrite from `/api/:path*` to your backend so cookies remain same-origin!).
4. Add a `vercel.json` SPA rewrite if deep-linking `/verify-email` or `/reset-password`:
   ```json
   {
     "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
   }
   ```

---

## API Documentation

See [docs/API.md](./docs/API.md) for full endpoint specifications, payloads, HTTP status codes, and security headers.
