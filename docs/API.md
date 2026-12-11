# Monolith Identity Vault — REST API Documentation

Base URL (development via Vite proxy): `/api`  
Content-Type: `application/json`  
Authentication: `HttpOnly` session cookie (`monolith_sid`)  
CSRF Protection: Signed `HttpOnly` cookie (`monolith_csrf`) paired with `X-CSRF-Token` request header on all non-GET requests.

---

## Error Envelope

All errors follow a consistent JSON structure:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable explanation.",
    "fieldErrors": {
      "email": ["Please enter a valid email address."]
    }
  }
}
```

---

## Endpoints

### 1. Health Check
`GET /api/health`

Verifies backend availability and active PostgreSQL database connectivity.

- **200 OK**
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "database": "pglite",
    "timestamp": "2026-12-11T09:00:00.000Z"
  }
}
```

---

### 2. Initialize CSRF Token
`GET /api/auth/csrf`

Sets the signed `HttpOnly` CSRF cookie and returns the token to attach via `X-CSRF-Token` on all mutating calls.

- **200 OK**
```json
{
  "success": true,
  "data": {
    "csrfToken": "<nonce>.<hmac-sha256>"
  }
}
```

---

### 3. Register User
`POST /api/auth/register`

Creates a new user account with BCrypt-12 password hashing and dispatches a single-use 24-hour email verification link.

- **Headers**: `X-CSRF-Token: <csrfToken>`
- **Request Body**:
```json
{
  "fullName": "Elena Vance",
  "email": "elena@company.com",
  "password": "StrongPassword#2026"
}
```
- **Responses**:
  - `201 Created`: Account created; `requiresEmailVerification: true`.
  - `403 Forbidden`: `CSRF_TOKEN_MISSING` / `CSRF_TOKEN_INVALID`.
  - `409 Conflict`: `EMAIL_ALREADY_EXISTS`.
  - `422 Unprocessable Entity`: `VALIDATION_ERROR` (with `fieldErrors`).
  - `429 Too Many Requests`: `RATE_LIMIT_EXCEEDED`.

---

### 4. Login
`POST /api/auth/login`

Authenticates credentials, enforces per-account lockout (`5` failures -> `15m` lock), verifies email confirmation status, creates a `user_sessions` record, and sets the `HttpOnly` session cookie.

- **Headers**: `X-CSRF-Token: <csrfToken>`
- **Request Body**:
```json
{
  "email": "elena@company.com",
  "password": "StrongPassword#2026",
  "rememberMe": true
}
```
- **Responses**:
  - `200 OK`: Sets `monolith_sid` (`HttpOnly`, `SameSite=Lax`, 24h or 30d if `rememberMe: true`) and returns `{ user, session }`.
  - `401 Unauthorized`: `INVALID_CREDENTIALS`.
  - `403 Forbidden`: `EMAIL_NOT_VERIFIED` or CSRF error.
  - `422 Unprocessable Entity`: `VALIDATION_ERROR`.
  - `429 Too Many Requests`: `ACCOUNT_TEMPORARILY_LOCKED` or `RATE_LIMIT_EXCEEDED`.

---

### 5. Current Authenticated User & Session
`GET /api/auth/me`

Validates the `HttpOnly` session cookie against `user_sessions` (checking `revoked_at IS NULL` and `expires_at > NOW()`), updates `last_seen_at`, and returns user and session metadata.

- **Responses**:
  - `200 OK`:
  ```json
  {
    "success": true,
    "data": {
      "user": {
        "id": "uuid",
        "email": "elena@company.com",
        "fullName": "Elena Vance",
        "emailVerified": true,
        "emailVerifiedAt": "2026-12-11T09:05:00.000Z",
        "lastLoginAt": "2026-12-11T09:06:00.000Z",
        "createdAt": "2026-12-11T09:00:00.000Z"
      },
      "session": {
        "id": "uuid",
        "rememberMe": true,
        "expiresAt": "2027-01-10T09:06:00.000Z",
        "createdAt": "2026-12-11T09:06:00.000Z",
        "lastSeenAt": "2026-12-11T09:07:00.000Z"
      },
      "activeSessionCount": 1
    }
  }
  ```
  - `401 Unauthorized`: `UNAUTHENTICATED` or `SESSION_EXPIRED`.

---

### 6. Logout
`POST /api/auth/logout`

Revokes the current session in `user_sessions` (`revoked_at = NOW()`) and clears the `monolith_sid` cookie.

- **Headers**: `X-CSRF-Token: <csrfToken>`
- **200 OK**: `{ "success": true, "message": "Signed out successfully." }`

---

### 7. Forgot Password
`POST /api/auth/forgot-password`

Issues a single-use 30-minute reset token if the email exists. Always returns `200 OK` to prevent email enumeration.

- **Headers**: `X-CSRF-Token: <csrfToken>`
- **Request Body**: `{ "email": "elena@company.com" }`
- **200 OK**: `{ "success": true, "message": "If an account exists for that email address, a password reset link has been sent." }`

---

### 8. Reset Password
`POST /api/auth/reset-password`

Consumes the single-use reset token inside a transaction, updates the BCrypt password hash, resets account lock state, and revokes all active sessions for that user.

- **Headers**: `X-CSRF-Token: <csrfToken>`
- **Request Body**:
```json
{
  "token": "<raw-reset-token>",
  "newPassword": "UpdatedPassword#2026"
}
```
- **Responses**:
  - `200 OK`: Password updated and active sessions revoked.
  - `400 Bad Request`: `INVALID_RESET_TOKEN`, `RESET_TOKEN_USED`, or `RESET_TOKEN_EXPIRED`.
  - `422 Unprocessable Entity`: `VALIDATION_ERROR`.

---

### 9. Verify Email
`POST /api/auth/verify-email`

Consumes the single-use verification token inside a transaction and marks `email_verified = TRUE`.

- **Headers**: `X-CSRF-Token: <csrfToken>`
- **Request Body**: `{ "token": "<raw-verification-token>" }`
- **Responses**:
  - `200 OK`: `{ "success": true, "message": "...", "data": { "email": "elena@company.com", "emailVerified": true } }`
  - `400 Bad Request`: `INVALID_VERIFICATION_TOKEN`, `VERIFICATION_TOKEN_USED`, or `VERIFICATION_TOKEN_EXPIRED`.

---

### 10. Resend Verification Email
`POST /api/auth/resend-verification`

Invalidates prior unused verification tokens and sends a fresh token if an unverified account exists. Always returns `200 OK` to prevent account enumeration.

- **Headers**: `X-CSRF-Token: <csrfToken>`
- **Request Body**: `{ "email": "elena@company.com" }`
- **200 OK**: `{ "success": true, "message": "If an unverified account exists for that email address, a new verification link has been sent." }`
