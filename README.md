<div align="center">

<img src="docs/assets/hero-banner.svg" alt="Monolith Identity Vault — Zero-Trust Authentication Platform" width="100%" />

<br />
<br />

<p>
  <img src="https://img.shields.io/badge/React-19.3-0d1016?style=flat-square&logo=react&logoColor=d4d8e1&labelColor=141821" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-0d1016?style=flat-square&logo=typescript&logoColor=d4d8e1&labelColor=141821" alt="TypeScript 5.8" />
  <img src="https://img.shields.io/badge/Three.js-0.187-0d1016?style=flat-square&logo=threedotjs&logoColor=c8b89a&labelColor=141821" alt="Three.js" />
  <img src="https://img.shields.io/badge/Express-5.1-0d1016?style=flat-square&logo=express&logoColor=d4d8e1&labelColor=141821" alt="Express 5" />
  <img src="https://img.shields.io/badge/PostgreSQL-Supabase%20%7C%20PGlite-0d1016?style=flat-square&logo=postgresql&logoColor=c8b89a&labelColor=141821" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Security-BCrypt--12%20%C2%B7%20CSRF--HMAC-0d1016?style=flat-square&labelColor=141821&color=c8b89a" alt="Security" />
</p>

<p>
  <strong>A decoupled, production-grade SaaS authentication platform combining a state-reactive Three.js 3D visual gateway with a PostgreSQL-backed Express 5 security API.</strong>
</p>

<p>
  <a href="#project-overview">Overview</a> &middot;
  <a href="#interactive-3d-authentication-experience">3D Experience</a> &middot;
  <a href="#system-architecture">Architecture</a> &middot;
  <a href="#security-implementation">Security</a> &middot;
  <a href="#postgresql-database-schema">Database</a> &middot;
  <a href="#api-endpoint-documentation">API Reference</a> &middot;
  <a href="#local-development-setup">Setup</a> &middot;
  <a href="#production-deployment-guide">Deployment</a>
</p>

</div>

<br />

<img src="docs/assets/section-divider.svg" alt="" width="100%" />

## Project Overview

**Monolith Identity Vault** is a full-stack authentication system designed around strict separation of concerns between presentation and security boundaries:

- **`/frontend`** is a standalone React 19 + TypeScript + Vite single-page application styled with an obsidian-and-brushed-titanium design language. It pairs Framer Motion transitions with a hardware-inspired **Three.js / React Three Fiber** gyroscopic vault sculpture that responds to pointer parallax and authentication state without external HDR or texture dependencies.
- **`/backend`** is a standalone Node.js 22 + TypeScript + Express 5 REST API enforcing BCrypt password hashing, opaque PostgreSQL-stored session tokens delivered in `HttpOnly` cookies, HMAC-SHA256 double-submit CSRF validation, sliding-window rate limiting, per-account brute-force lockout, and single-use expiring email verification and password reset tokens.
- **`/backend/db/migration/`** holds deterministic PostgreSQL DDL migrations targeting Supabase / PostgreSQL 15+ while also running seamlessly in local development via embedded `@electric-sql/pglite`.

---

## Key Features

### Authentication & Account Lifecycle
- **User Registration & Complexity Enforcement**: Full name, normalized email, and strong password validation (minimum 8 characters, uppercase, lowercase, digit, and special character) enforced identically on client and server via Zod.
- **Email Verification Gate**: Accounts require email verification (`email_verified = TRUE`) before login succeeds. Unverified sign-in attempts return `403 EMAIL_NOT_VERIFIED` and offer direct verification resend with a 30-second UI cooldown.
- **Session Persistence ("Remember Me")**: Standard sessions persist for **24 hours**; enabling Remember Me extends persistence to **30 days**, tracked per session in PostgreSQL (`user_sessions.remember_me`).
- **Password Recovery**: Single-use, 30-minute expiring reset tokens (`password_reset_tokens`). Completing a password reset atomically updates the BCrypt hash, clears lockout counters, and **revokes all active sessions** for the user.
- **Session Verification & Logout**: Protected `/authenticated` view queries `GET /api/auth/me` to validate live session state, active session count, and expiry metadata, and `POST /api/auth/logout` revokes the active session server-side.

### Developer & Sandbox Ergonomics
- **Dual PostgreSQL Driver**: Runs against managed **Supabase / PostgreSQL** (`pg`) in production or zero-config embedded **PostgreSQL WASM** (`@electric-sql/pglite`) locally using the exact same SQL migrations.
- **Sandbox Mail Outbox**: When `MAILER_MODE=sandbox` and `ENABLE_DEV_OUTBOX=true` (strictly disabled when `NODE_ENV=production`), the UI renders an unobtrusive `Sandbox Mail` drawer polling `GET /api/auth/dev/outbox` so verification and reset flows can be exercised end-to-end without an SMTP server.

---

<img src="docs/assets/section-divider.svg" alt="" width="100%" />

## Interactive 3D Authentication Experience

> **Note for GitHub Readers:** GitHub Markdown does not execute JavaScript or WebGL inside `README.md`. The interactive Three.js / React Three Fiber scene runs inside the `/frontend` web application; the SVG diagram below illustrates its geometry and state choreography.

<div align="center">
  <img src="docs/assets/vault-showcase.svg" alt="Monolith 3D Gyroscopic Vault Core and State Choreography" width="100%" />
</div>

The 3D stage in `frontend/src/animations/VaultScene.tsx` renders a **Gyroscopic Obsidian & Brushed-Titanium Vault Core** engineered specifically to support—never distract from—form usability:

| Layer / System | Implementation Detail | Source |
| :--- | :--- | :--- |
| **Central Core** | Faceted obsidian icosahedron (`MeshPhysicalMaterial` with `clearcoat: 1.0`, `metalness: 0.88`, `roughness: 0.16`) inside a champagne-gold wireframe lattice | `VaultScene.tsx` |
| **Gimbal Rings** | Three concentric machined rings: champagne-titanium inner bezel (with 4 cardinal locking pins), brushed-platinum middle ring (12 horological ticks), and dark anodized gunmetal outer frame (twin counterweights) | `VaultScene.tsx` |
| **Procedural Lighting** | Zero external HDR fetches; studio `<Environment resolution={256}>` built with directional `<Lightformer>` panels, key/rim/fill point lights, and `<ContactShadows>` | `VaultScene.tsx` |
| **Route & Pointer Parallax** | Smooth `THREE.MathUtils.damp` interpolation tracks cursor coordinates and subtly shifts resting gimbal orientation per auth route (`login`, `register`, `forgot`, `reset`, `verify`, `success`) | `VaultScene.tsx` |
| **State Choreography** | Reacts to `VaultVisualState` (`idle`, `focus`, `loading`, `success`, `error`) managed in `AuthContext` | `useAuth.tsx` |
| **Low-End & A11y Support** | Caps DPR (`1` on `<= 2` CPU cores, max `1.75`), disables heavy shadows and reduces ring segments/particles on low-end devices, honors `prefers-reduced-motion` across R3F and Framer Motion (`MotionConfig reducedMotion="user"`), and wraps `<Canvas>` in a WebGL `ErrorBoundary` with an SVG fallback | `useDeviceTier.ts`, `useReducedMotion.ts`, `App.tsx` |

---

<img src="docs/assets/section-divider.svg" alt="" width="100%" />

## Technology Stack

### Frontend (`/frontend`)
| Category | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **UI Runtime** | React & React DOM | `^19.3.1` | Component tree and state management |
| **Language** | TypeScript | `^5.8.2` | Strict static typing (`noUnusedLocals`, `noUnusedParameters`) |
| **Build Tool** | Vite & `@vitejs/plugin-react` | `^8.0.0` | Dev server with `/api` proxy and production bundling |
| **Styling** | Tailwind CSS & `@tailwindcss/vite` | `^4.3.5` | Utility styling and obsidian metallic surface tokens |
| **3D Engine** | Three.js, `@react-three/fiber`, `@react-three/drei` | `^0.187.0` / `^9.8.2` / `^10.7.9` | Interactive 3D gyroscopic centerpiece and studio lightformers |
| **Motion** | Framer Motion | `^12.0.0` | Page transitions and staggered form field choreography |
| **Routing & Icons** | React Router DOM & Lucide React | `^7.18.7` / `^1.90.0` | Client-side routing across auth pages and crisp iconography |

### Backend (`/backend`)
| Category | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Runtime & HTTP** | Node.js 22, Express | `^5.1.0` | REST API server with async error propagation |
| **Language** | TypeScript (`tsx` / `tsc`) | `^5.8.2` | Strict NodeNext ESM compilation |
| **PostgreSQL Drivers** | `pg` & `@electric-sql/pglite` | `^8.13.3` / `^0.6.3` | Production Supabase/PostgreSQL pool and local embedded PostgreSQL |
| **Cryptography** | `bcryptjs` & Node `node:crypto` | `^3.0.3` | BCrypt-12 password hashing, SHA-256 token hashing, HMAC-SHA256 CSRF |
| **Security Middleware** | `helmet`, `cors`, `cookie-parser`, `express-rate-limit` | `^8.1.0` / `^2.8.6` / `^1.4.7` / `^7.5.0` | Security headers, origin allowlist, cookie parsing, and abuse throttling |
| **Validation & Mail** | `zod` & `nodemailer` | `^3.24.2` / `^6.10.0` | Schema validation and SMTP/sandbox transactional email dispatch |
| **Testing** | Vitest & Supertest | `^3.0.8` / `^7.0.0` | End-to-end API integration test suite |

---

<img src="docs/assets/section-divider.svg" alt="" width="100%" />

## System Architecture

```mermaid
flowchart LR
    Browser["Browser Client<br/>React 19 + R3F + Framer Motion"]

    subgraph Frontend["Frontend Service (:5173)"]
        SPA["Auth Pages &amp; VaultScene"]
        ApiClient["apiClient.ts<br/>credentials: include<br/>X-CSRF-Token auto-retry"]
        ViteProxy["Vite Dev Proxy<br/>/api/* &rarr; :4000 (xfwd)"]
    end

    subgraph Backend["Backend Service (:4000)"]
        SecurityMW["Helmet &middot; CORS &middot; Cookie Parser<br/>Rate Limiter &middot; HMAC CSRF Guard"]
        Validation["Zod Body Validator"]
        AuthSvc["AuthService<br/>BCrypt-12 &middot; Lockout &middot; Transactions"]
        MailerSvc["MailerService<br/>SMTP (Nodemailer) / Sandbox Outbox"]
    end

    subgraph Database["PostgreSQL 15+ / 17"]
        PG["Supabase PostgreSQL (pg)<br/>or Local Embedded PGlite"]
        Tables[("users<br/>user_sessions<br/>email_verification_tokens<br/>password_reset_tokens")]
    end

    Browser --> SPA --> ApiClient --> ViteProxy --> SecurityMW
    SecurityMW --> Validation --> AuthSvc
    AuthSvc --> MailerSvc
    AuthSvc --> PG --> Tables
```

---

## Frontend Architecture

The frontend (`frontend/src/`) isolates 3D rendering, network security mechanics, accessibility hooks, and route views into clean modules:

- **Routing (`App.tsx`)**: Wraps the application in `<MotionConfig reducedMotion="user">` and `<AuthProvider>`, routing `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, and `/authenticated`.
- **CSRF-Aware API Layer (`services/apiClient.ts`, `services/authApi.ts`)**:
  - Acquires an HMAC-signed CSRF token from `GET /api/auth/csrf` and caches it in memory (never `localStorage`).
  - Automatically sends `credentials: 'include'` and attaches `X-CSRF-Token` on all non-`GET` calls.
  - Transparently refreshes the CSRF token and retries once if a `403 CSRF_TOKEN_MISSING` or `CSRF_TOKEN_INVALID` response occurs.
- **Session & Visual State Context (`hooks/useAuth.tsx`)**: Hydrates session state on startup via `GET /api/auth/me`, manages `visualState` (`idle | focus | loading | success | error`) for the 3D canvas, and exposes `refreshSession` and `logout`.
- **Pages (`pages/`)**:
  - `LoginPage.tsx` &mdash; Email/password authentication, password visibility toggle, 30-day `rememberMe` option, inline error handling, and direct navigation to `/verify-email` when `EMAIL_NOT_VERIFIED` is returned.
  - `RegisterPage.tsx` &mdash; Full name, email, password with real-time 5-criteria entropy bar (`PasswordStrength.tsx`), confirm password, and post-registration handoff.
  - `EmailVerificationPage.tsx` &mdash; Automatically consumes `?token=...` on load via `POST /api/auth/verify-email`, plus a rate-limited resend form with a 30-second client cooldown.
  - `ForgotPasswordPage.tsx` &mdash; Dispatches recovery link via `POST /api/auth/forgot-password`.
  - `ResetPasswordPage.tsx` &mdash; Consumes `?token=...` (or pasted token) with password strength validation via `POST /api/auth/reset-password`.
  - `AuthSuccessPage.tsx` &mdash; Protected dashboard displaying verified principal metadata, session ID prefix, persistence mode (`24h Standard` vs `30d Extended`), active session count, expiry timestamp, manual session verification, and sign out.

---

## Backend Architecture

The backend (`backend/src/`) follows a layered Express 5 TypeScript structure:

- **Bootstrap & Lifecycle (`server.ts`, `app.ts`)**: Runs pending SQL migrations at startup, configures `trust proxy` (`1`), disables `x-powered-by`, wires `helmet`, origin-checked `cors` (`credentials: true`), JSON body parsing (`32kb` limit), `cookie-parser`, `/api` health routes, `/api/auth` routes, and graceful `SIGINT`/`SIGTERM` database pool closure.
- **Database Abstraction (`db/client.ts`, `db/migrate.ts`)**: Exposes a uniform `DatabaseAdapter` interface (`query`, `exec`, `transaction`, `close`) implemented by both `PgDatabaseAdapter` (`pg.Pool`) and `PgliteDatabaseAdapter` (`@electric-sql/pglite`), plus an ordered SQL migration runner tracked in `schema_migrations`.
- **Middleware Pipeline (`middleware/`)**:
  - `rateLimiter.ts` &mdash; Per-IP throttling across three tiers.
  - `csrf.ts` &mdash; Issues and validates HMAC-signed double-submit CSRF tokens.
  - `validate.ts` &mdash; Parses payloads with Zod schemas and returns structured `422 VALIDATION_ERROR` field maps.
  - `auth.ts` &mdash; Validates the `monolith_sid` cookie against active, non-revoked rows in `user_sessions`, clears stale cookies, and attaches `req.auth`.
  - `errorHandler.ts` &mdash; Normalizes `AppError`, malformed JSON (`400 INVALID_JSON`), `404 NOT_FOUND`, and unexpected `500` errors into a single JSON envelope.

---

<img src="docs/assets/section-divider.svg" alt="" width="100%" />

## Authentication Workflow

```mermaid
sequenceDiagram
    autonumber
    participant U as Browser (React SPA)
    participant A as Express Auth API
    participant DB as PostgreSQL
    participant M as Mailer (SMTP / Sandbox)

    U->>A: GET /api/auth/csrf
    A-->>U: 200 OK + Set-Cookie monolith_csrf (HttpOnly, HMAC-signed)

    U->>A: POST /api/auth/register (X-CSRF-Token, fullName, email, password)
    A->>DB: TX: INSERT users (BCrypt-12) + email_verification_tokens (SHA-256)
    A->>M: Send verification link (/verify-email?token=...)
    A-->>U: 201 Created (requiresEmailVerification: true)

    U->>A: POST /api/auth/verify-email (X-CSRF-Token, token)
    A->>DB: TX: Mark token used_at = NOW(), users.email_verified = TRUE
    A-->>U: 200 OK

    U->>A: POST /api/auth/login (X-CSRF-Token, email, password, rememberMe)
    A->>DB: Verify BCrypt hash, check lockout, INSERT user_sessions (SHA-256)
    A-->>U: 200 OK + Set-Cookie monolith_sid (HttpOnly, 24h or 30d)

    U->>A: GET /api/auth/me (Cookie: monolith_sid)
    A->>DB: Validate session (revoked_at IS NULL AND expires_at > NOW())
    A-->>U: 200 OK (user, session, activeSessionCount)

    U->>A: POST /api/auth/reset-password (X-CSRF-Token, token, newPassword)
    A->>DB: TX: Consume token, update password_hash, revoke ALL user_sessions
    A-->>U: 200 OK + Clear-Cookie monolith_sid
```

---

## Security Implementation

Every control below is implemented directly in the repository source code:

| Control | Implementation | Source File |
| :--- | :--- | :--- |
| **Password Hashing** | `bcryptjs` with **12 rounds**; unknown-email logins execute a dummy BCrypt compare (`DUMMY_BCRYPT_HASH`) to neutralize timing-based email enumeration | `backend/src/utils/crypto.ts` |
| **Opaque Session Tokens** | 32-byte (`256-bit`) `crypto.randomBytes` base64url tokens; only their `SHA-256` hex digest is stored in `user_sessions.session_token_hash` | `backend/src/services/authService.ts` |
| **HttpOnly Cookie Policy** | `httpOnly: true`, configurable `secure` and `sameSite` (`lax` default), `path: '/'`, `24h` default or `30d` when `rememberMe: true` | `backend/src/utils/cookies.ts` |
| **CSRF Protection** | Signed double-submit pattern: `monolith_csrf` (`HttpOnly`) holds `<nonce>.<hmac_sha256>` and must match `X-CSRF-Token` via `crypto.timingSafeEqual` and verify against `CSRF_HMAC_SECRET` | `backend/src/middleware/csrf.ts` |
| **Account Lockout** | Tracks `failed_login_attempts` per user; locks account for `ACCOUNT_LOCK_MINUTES` (default `15`) after `MAX_FAILED_LOGIN_ATTEMPTS` (default `5`), returning `429 ACCOUNT_TEMPORARILY_LOCKED` | `backend/src/services/authService.ts` |
| **Rate Limiting** | Sliding 15-minute IP windows via `express-rate-limit`: `120` reqs general (`/api/auth/*`), `20` reqs strict (`/register`, `/login`, `/reset-password`, `/verify-email`), `10` reqs email dispatch (`/forgot-password`, `/resend-verification`) | `backend/src/middleware/rateLimiter.ts` |
| **Single-Use Tokens** | Verification (`1440m` / 24h) and reset (`30m`) tokens are stored as `SHA-256` hashes, invalidate prior unused tokens on reissue, and are atomically consumed (`WHERE used_at IS NULL`) inside DB transactions | `backend/src/services/authService.ts` |
| **Session Invalidation** | `POST /api/auth/logout` revokes the current session (`revoked_at = NOW()`); `POST /api/auth/reset-password` revokes **all** active sessions for that user | `backend/src/services/authService.ts` |
| **Enumeration Resistance** | `POST /api/auth/forgot-password` and `POST /api/auth/resend-verification` always return `200 OK` with generic confirmation messages | `backend/src/routes/authRoutes.ts` |
| **HTTP & Payload Hardening** | `helmet()` headers, strict `CORS_ORIGINS` allowlist with `credentials: true`, `express.json({ limit: '32kb' })`, and Zod schema validation | `backend/src/app.ts` |

---

<img src="docs/assets/section-divider.svg" alt="" width="100%" />

## PostgreSQL Database Schema

Defined in `backend/db/migration/V1__init_auth_schema.sql` (and automatically tracked in `schema_migrations` by `backend/src/db/migrate.ts`). Row-Level Security (`ENABLE ROW LEVEL SECURITY`) is enabled on all four tables to block unauthorized PostgREST access when hosted on Supabase.

| Table | Purpose | Key Columns &amp; Constraints | Indexes |
| :--- | :--- | :--- | :--- |
| **`users`** | Core account identities and lockout state | `id` (`UUID PK`), `email` (`VARCHAR(255)`), `full_name` (`VARCHAR(120)`), `password_hash` (`VARCHAR(255)`), `email_verified` (`BOOLEAN`), `email_verified_at`, `failed_login_attempts`, `locked_until`, `last_login_at`, `created_at`, `updated_at` (via `trg_users_updated_at`) | `idx_users_email_lower` (`UNIQUE` on `LOWER(email)`) |
| **`user_sessions`** | Server-side session registry for revocation &amp; persistence | `id` (`UUID PK`), `user_id` (`FK -> users.id ON DELETE CASCADE`), `session_token_hash` (`CHAR(64) UNIQUE`), `remember_me` (`BOOLEAN`), `ip_address`, `user_agent`, `expires_at`, `revoked_at`, `created_at`, `last_seen_at` | `idx_user_sessions_user_id`, `idx_user_sessions_expires_at` |
| **`email_verification_tokens`** | Single-use 24h email verification tokens | `id` (`UUID PK`), `user_id` (`FK -> users.id ON DELETE CASCADE`), `token_hash` (`CHAR(64) UNIQUE`), `expires_at`, `used_at`, `created_at` | `idx_email_verification_tokens_user_id`, `idx_email_verification_tokens_expires_at` |
| **`password_reset_tokens`** | Single-use 30m password recovery tokens | `id` (`UUID PK`), `user_id` (`FK -> users.id ON DELETE CASCADE`), `token_hash` (`CHAR(64) UNIQUE`), `expires_at`, `used_at`, `created_at` | `idx_password_reset_tokens_user_id`, `idx_password_reset_tokens_expires_at` |

---

## API Endpoint Documentation

All endpoints return consistent JSON envelopes (`{ success, message?, data? }` or `{ success: false, error: { code, message, ... } }`). Full request/response payload examples are documented in [`docs/API.md`](docs/API.md).

| Method | Endpoint | CSRF | Auth | Description &amp; Status Codes |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/api/health` | &mdash; | &mdash; | Checks API health and executes `SELECT 1` against active DB (`200`) |
| `GET` | `/api/auth/csrf` | &mdash; | &mdash; | Sets `monolith_csrf` cookie and returns `{ csrfToken }` (`200`) |
| `POST` | `/api/auth/register` | Required | &mdash; | Creates user with BCrypt-12 hash and sends verification token (`201`, `403`, `409`, `422`, `429`) |
| `POST` | `/api/auth/login` | Required | &mdash; | Verifies credentials, lockout, and email status; sets `monolith_sid` (`200`, `401`, `403`, `422`, `429`) |
| `POST` | `/api/auth/logout` | Required | Cookie | Revokes current session in `user_sessions` and clears cookie (`200`, `403`) |
| `GET` | `/api/auth/me` | &mdash; | Required | Returns `{ user, session, activeSessionCount }` and updates `last_seen_at` (`200`, `401`) |
| `POST` | `/api/auth/forgot-password` | Required | &mdash; | Issues 30m single-use reset token if account exists (`200`, `403`, `422`, `429`) |
| `POST` | `/api/auth/reset-password` | Required | &mdash; | Validates token, updates password hash, revokes all active user sessions (`200`, `400`, `403`, `422`, `429`) |
| `POST` | `/api/auth/verify-email` | Required | &mdash; | Consumes single-use verification token and sets `email_verified = TRUE` (`200`, `400`, `403`, `422`, `429`) |
| `POST` | `/api/auth/resend-verification` | Required | &mdash; | Invalidates prior unused tokens and sends fresh verification link (`200`, `403`, `422`, `429`) |
| `GET` | `/api/auth/dev/outbox` | &mdash; | &mdash; | Dev-only sandbox email inspector; mounted **only** when `ENABLE_DEV_OUTBOX=true` and `NODE_ENV !== 'production'` (`200` / `404`) |

---

<img src="docs/assets/section-divider.svg" alt="" width="100%" />

## Project Directory Structure

```text
.
├── .gitignore
├── README.md
├── docs/
│   ├── API.md
│   └── assets/
│       ├── hero-banner.svg
│       ├── section-divider.svg
│       └── vault-showcase.svg
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── db/
│   │   └── migration/
│   │       └── V1__init_auth_schema.sql
│   ├── src/
│   │   ├── app.ts
│   │   ├── server.ts
│   │   ├── config/
│   │   │   └── env.ts
│   │   ├── db/
│   │   │   ├── client.ts
│   │   │   ├── migrate.ts
│   │   │   └── runMigrate.ts
│   │   ├── middleware/
│   │   │   ├── auth.ts
│   │   │   ├── csrf.ts
│   │   │   ├── errorHandler.ts
│   │   │   ├── rateLimiter.ts
│   │   │   └── validate.ts
│   │   ├── routes/
│   │   │   ├── authRoutes.ts
│   │   │   └── healthRoutes.ts
│   │   ├── services/
│   │   │   ├── authService.ts
│   │   │   └── mailerService.ts
│   │   └── utils/
│   │       ├── cookies.ts
│   │       ├── crypto.ts
│   │       ├── errors.ts
│   │       └── validation.ts
│   └── tests/
│       └── auth.test.ts
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── vite-env.d.ts
        ├── animations/
        │   ├── VaultScene.tsx
        │   └── motionVariants.ts
        ├── components/
        │   ├── AlertBanner.tsx
        │   ├── AuthLayout.tsx
        │   ├── BrandMark.tsx
        │   ├── PasswordStrength.tsx
        │   ├── PrimaryButton.tsx
        │   ├── SandboxOutboxDrawer.tsx
        │   └── TextField.tsx
        ├── hooks/
        │   ├── useAuth.tsx
        │   ├── useDeviceTier.ts
        │   └── useReducedMotion.ts
        ├── pages/
        │   ├── AuthSuccessPage.tsx
        │   ├── EmailVerificationPage.tsx
        │   ├── ForgotPasswordPage.tsx
        │   ├── LoginPage.tsx
        │   ├── RegisterPage.tsx
        │   └── ResetPasswordPage.tsx
        ├── services/
        │   ├── apiClient.ts
        │   └── authApi.ts
        └── styles/
            └── index.css
```

---

<img src="docs/assets/section-divider.svg" alt="" width="100%" />

## Installation Requirements

- **Node.js**: `20.x` or `22.x` (built and verified on Node `v22.22.3`)
- **npm**: `10.x` or later
- **Database**:
  - **Production / Staging**: PostgreSQL `15+` or **Supabase** PostgreSQL
  - **Local / Zero-Config**: Embedded `@electric-sql/pglite` (included in `backend/package.json`)
- **Browser**: Modern evergreen browser with WebGL2 / WebGL1 support (automatically degrades to static SVG fallback if WebGL is unavailable)

---

## Local Development Setup

### 1. Start the Backend API

```bash
cd backend
npm install
cp .env.example .env
```

For zero-setup local PostgreSQL (`pglite`) with the Sandbox Mail inspector enabled, configure `backend/.env`:

```env
NODE_ENV=development
PORT=4000
HOST=0.0.0.0
APP_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

DB_DRIVER=pglite
PGLITE_DATA_DIR=.pglite-data

COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
MAILER_MODE=sandbox
ENABLE_DEV_OUTBOX=true
```

Run migrations and start the development server:

```bash
npm run migrate
npm run dev
```

Available scripts in `backend/package.json`:
- `npm run dev` &mdash; Starts `tsx watch src/server.ts` on `http://0.0.0.0:4000`
- `npm run migrate` &mdash; Applies SQL files in `backend/db/migration/`
- `npm run typecheck` &mdash; Runs `tsc --noEmit`
- `npm test` &mdash; Runs Vitest integration tests (`tests/auth.test.ts`)
- `npm run build` &mdash; Compiles TypeScript into `backend/dist/`
- `npm start` &mdash; Runs compiled `dist/server.js`

### 2. Start the Frontend Application

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Available scripts in `frontend/package.json`:
- `npm run dev` &mdash; Starts Vite dev server on `http://0.0.0.0:5173` (proxying `/api` to `http://127.0.0.1:4000`)
- `npm run typecheck` &mdash; Runs `tsc --noEmit`
- `npm run build` &mdash; Typechecks and builds production assets to `frontend/dist/`
- `npm run preview` &mdash; Serves the production build on `http://0.0.0.0:5173`

Open `http://localhost:5173` in your browser. After registering an account, open the **Sandbox Mail** pill in the bottom-right corner to inspect the verification email and click **Open Action Link**.

---

<img src="docs/assets/section-divider.svg" alt="" width="100%" />

## Environment Variable Configuration

### Backend (`backend/.env`)

Validated at startup by `backend/src/config/env.ts`:

| Variable | Default | Required (Prod) | Description |
| :--- | :--- | :---: | :--- |
| `NODE_ENV` | `development` | Yes | `development`, `test`, or `production` |
| `PORT` | `4000` | No | HTTP listening port |
| `HOST` | `0.0.0.0` | No | Bind address |
| `APP_URL` | `http://localhost:5173` | Yes | Fallback frontend base URL for email action links |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Yes | Comma-separated allowed browser origins |
| `DB_DRIVER` | `pglite` | Yes | `postgres` (Supabase/PostgreSQL) or `pglite` (embedded) |
| `DATABASE_URL` | `""` | If `postgres` | PostgreSQL connection string (`postgresql://...`) |
| `DB_SSL` | `true` | No | Enables TLS (`rejectUnauthorized: false`) on `pg.Pool` |
| `PGLITE_DATA_DIR` | `.pglite-data` | No | Directory for persisted local PGlite data (`memory://` for in-memory) |
| `CSRF_HMAC_SECRET` | Ephemeral CSPRNG in dev | Yes (`>=32` chars) | Secret key for HMAC-SHA256 CSRF token signatures |
| `SESSION_COOKIE_NAME` | `monolith_sid` | No | Session cookie name |
| `CSRF_COOKIE_NAME` | `monolith_csrf` | No | CSRF cookie name |
| `COOKIE_SECURE` | `false` | Yes (`true`) | Sets `Secure` attribute on cookies (require `true` over HTTPS) |
| `COOKIE_SAME_SITE` | `lax` | No | `lax`, `strict`, or `none` |
| `SESSION_TTL_HOURS` | `24` | No | Standard session lifetime in hours (`1`&ndash;`720`) |
| `REMEMBER_ME_TTL_DAYS` | `30` | No | Extended session lifetime in days (`1`&ndash;`90`) |
| `MAX_FAILED_LOGIN_ATTEMPTS` | `5` | No | Consecutive failures before temporary lockout (`3`&ndash;`20`) |
| `ACCOUNT_LOCK_MINUTES` | `15` | No | Account lockout duration in minutes (`1`&ndash;`120`) |
| `EMAIL_VERIFICATION_TTL_MINUTES` | `1440` | No | Verification token lifetime in minutes (default 24 hours) |
| `PASSWORD_RESET_TTL_MINUTES` | `30` | No | Reset token lifetime in minutes (default 30 minutes) |
| `MAILER_MODE` | `sandbox` | Yes (`smtp`) | `smtp` (Nodemailer) or `sandbox` (in-memory outbox) |
| `MAILER_FROM` | `Monolith Auth <no-reply@monolith.local>` | Yes | Sender header for outbound emails |
| `SMTP_HOST` | `""` | If `smtp` | SMTP server hostname |
| `SMTP_PORT` | `587` | No | SMTP server port |
| `SMTP_SECURE` | `false` | No | `true` for SMTPS (port `465`), `false` for STARTTLS |
| `SMTP_USER` | `""` | If auth | SMTP username |
| `SMTP_PASS` | `""` | If auth | SMTP password or app-specific token |
| `ENABLE_DEV_OUTBOX` | `false` | Must be `false` | Exposes `/api/auth/dev/outbox` only in non-production |

### Frontend (`frontend/.env`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `""` | Leave empty when using Vite proxy or same-origin rewrites; set to API origin only if calling cross-origin |
| `VITE_API_PROXY_TARGET` | `http://127.0.0.1:4000` | Upstream backend target used by `vite.config.ts` dev proxy |

---

## Supabase PostgreSQL Configuration

1. In your Supabase project dashboard, obtain the PostgreSQL connection string (**Settings &rarr; Database &rarr; Connection string**).
2. Configure `backend/.env`:
   ```env
   DB_DRIVER=postgres
   DATABASE_URL=postgresql://postgres:<DB_PASSWORD>@db.<PROJECT_REF>.supabase.co:5432/postgres
   DB_SSL=true
   ```
   *(If deploying in serverless or IPv4-only environments, use the Supabase Transaction/Session Pooler connection string on port `6543` or `5432` as provided by your Supabase dashboard.)*
3. Apply the schema migration:
   ```bash
   cd backend
   npm run migrate
   ```
4. **Row-Level Security**: `V1__init_auth_schema.sql` enables RLS on `users`, `user_sessions`, `email_verification_tokens`, and `password_reset_tokens` with no public PostgREST policies, ensuring Supabase's `anon` and `authenticated` REST keys cannot query credential or token tables while the backend's `postgres` connection operates normally.

---

## Email / SMTP Configuration

`backend/src/services/mailerService.ts` supports two transport modes:

1. **Sandbox Mode (`MAILER_MODE=sandbox`)**:
   - Stores the last 50 outbound verification and password-reset messages in memory without network calls.
   - Pair with `ENABLE_DEV_OUTBOX=true` (in `development` only) to inspect and trigger links via the UI's **Sandbox Mail** drawer.
2. **Production SMTP Mode (`MAILER_MODE=smtp`)**:
   - Uses `nodemailer` with your configured provider (Resend SMTP, Postmark, SendGrid, AWS SES, etc.):
     ```env
     MAILER_MODE=smtp
     MAILER_FROM="Monolith Auth <auth@yourdomain.com>"
     SMTP_HOST=smtp.yourdomain.com
     SMTP_PORT=587
     SMTP_SECURE=false
     SMTP_USER=your-smtp-user
     SMTP_PASS=your-smtp-password
     ENABLE_DEV_OUTBOX=false
     ```

---

<img src="docs/assets/section-divider.svg" alt="" width="100%" />

## Testing Instructions

### Backend Integration Suite & Typecheck

`backend/tests/auth.test.ts` runs against an isolated in-memory `@electric-sql/pglite` PostgreSQL instance and covers:
1. Rejection of state-changing requests missing CSRF tokens (`403 CSRF_TOKEN_MISSING`).
2. Registration input validation (`422`), BCrypt hashing, and case-insensitive duplicate detection (`409`).
3. Blocking login prior to email verification (`403 EMAIL_NOT_VERIFIED`), verification resend, single-use token enforcement, `HttpOnly` cookie issuance, `rememberMe` session creation, and `GET /api/auth/me`.
4. Account lockout after 5 failed attempts (`429 ACCOUNT_TEMPORARILY_LOCKED`), password reset token consumption, **automatic revocation of existing active sessions**, and logout session invalidation.

```bash
cd backend
npm run typecheck
npm test
```

### Frontend Typecheck & Production Build

```bash
cd frontend
npm run typecheck
npm run build
```

---

## Production Deployment Guide

### 1. Database (Supabase)
- Provision a Supabase PostgreSQL project and execute `backend/db/migration/V1__init_auth_schema.sql` via `npm run migrate` (or Supabase migrations).

### 2. Backend API (Render / Railway / Fly.io / Container)
- **Root Directory**: `backend`
- **Build Command**: `npm ci && npm run build`
- **Start Command**: `npm start`
- **Required Production Environment**:
  - `NODE_ENV=production`
  - `DB_DRIVER=postgres` and `DATABASE_URL=<supabase-uri>` and `DB_SSL=true`
  - `CSRF_HMAC_SECRET=<64-hex-chars>` (`openssl rand -hex 32`)
  - `COOKIE_SECURE=true`
  - `APP_URL` and `CORS_ORIGINS` set to your exact frontend HTTPS origin
  - `MAILER_MODE=smtp` with valid SMTP credentials and `ENABLE_DEV_OUTBOX=false`

### 3. Frontend (Vercel)
- **Root Directory**: `frontend`
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Routing & Cookies**:
  - Add SPA rewrites so `/verify-email` and `/reset-password` resolve to `/index.html`.
  - **Recommended Same-Origin Proxy**: Configure a Vercel rewrite from `/api/:path*` to your deployed backend URL and leave `VITE_API_BASE_URL` empty. This keeps `monolith_sid` and `monolith_csrf` cookies first-party (`SameSite=Lax`).
  - If hosting frontend and API on separate domains without a proxy, set `VITE_API_BASE_URL=https://api.yourdomain.com`, `COOKIE_SAME_SITE=none`, and `COOKIE_SECURE=true`.

---

## Security Considerations

- **Never commit `.env` or `.pglite-data/`**: Both are excluded in `.gitignore`; always rotate `CSRF_HMAC_SECRET`, `DATABASE_URL`, and SMTP credentials if exposed.
- **Production Boot Guardrails**: `backend/src/config/env.ts` refuses to boot in `NODE_ENV=production` if `CSRF_HMAC_SECRET` is under 32 characters or `DATABASE_URL` is empty when `DB_DRIVER=postgres`.
- **Reverse Proxy Trust**: `app.set('trust proxy', 1)` is enabled so `req.ip` rate limiting and `X-Forwarded-*` headers resolve properly behind load balancers; adjust hop count if deploying behind multiple proxies.
- **In-Memory Rate Limiter Scope**: `express-rate-limit` uses default in-memory storage per Node process; horizontal multi-instance scaling should attach a shared store (see Future Roadmap).

---

## Troubleshooting

| Symptom | Likely Cause | Resolution |
| :--- | :--- | :--- |
| **`403 CSRF_TOKEN_MISSING` / `CSRF_TOKEN_INVALID`** | Request sent without `X-CSRF-Token` or cookies blocked across origins | Ensure requests go through the same-origin `/api` proxy (or `credentials: 'include'` with `CORS_ORIGINS` configured) and `GET /api/auth/csrf` has been called |
| **`403 EMAIL_NOT_VERIFIED` on login** | Account registered but verification link not yet consumed | Open **Sandbox Mail** (in dev) or your inbox and complete `/verify-email?token=...`, or use **Resend Verification Email** |
| **`429 ACCOUNT_TEMPORARILY_LOCKED`** | 5 consecutive incorrect password attempts | Wait for `ACCOUNT_LOCK_MINUTES` (default `15`) or complete a password reset via `/forgot-password` |
| **Cookies not persisted in production** | `COOKIE_SECURE=true` over plain HTTP, or cross-origin `SameSite=Lax` mismatch | Serve over HTTPS, and either proxy `/api` on the same origin as the frontend or set `COOKIE_SAME_SITE=none` with `COOKIE_SECURE=true` |
| **`pg` connection / SSL error with Supabase** | Missing `DB_SSL=true` or wrong pooler port | Verify `DATABASE_URL` credentials and set `DB_SSL=true` |
| **3D scene shows static SVG instead of WebGL** | WebGL disabled or hardware context lost | `VaultScene.tsx` intentionally falls back to `StaticVaultFallback` when WebGL is unavailable; check browser hardware acceleration |

---

<img src="docs/assets/section-divider.svg" alt="" width="100%" />

## Future Roadmap

The items below are **planned enhancements** and are **not yet implemented** in the current codebase:

- [ ] **Multi-Factor Authentication (MFA)**: TOTP authenticator apps and WebAuthn / Passkey support
- [ ] **OAuth 2.0 / OIDC Login**: Social and enterprise SSO providers (GitHub, Google)
- [ ] **Active Session Management UI**: View active devices/IPs from `user_sessions` and revoke individual sessions
- [ ] **Security Audit Log**: Persistent `audit_events` PostgreSQL table for login, lockout, and password change telemetry
- [ ] **Distributed Rate Limiting**: Redis-backed store for `express-rate-limit` across horizontally scaled backend replicas

---

## Contribution Guidelines

1. Fork the repository and create a feature branch from `main`.
2. Keep frontend (`/frontend`) and backend (`/backend`) dependencies and concerns strictly separated.
3. Add or update integration tests in `backend/tests/` for any authentication or API changes.
4. Run all verification checks before opening a pull request:
   ```bash
   cd backend && npm run typecheck && npm test
   cd ../frontend && npm run typecheck && npm run build
   ```
5. Ensure no secrets, `.env` files, or local `.pglite-data/` artifacts are staged.

---

## License

No `LICENSE` file is currently present in this repository. All rights are reserved by the repository owner until an explicit open-source or commercial license is added.
