# KHEVCRAFT Security & Secrets Guide

This repository is configured with multiple layers of protection so passwords and API keys never leak to GitHub or client-side browser code.

## Golden Rules When Adding Future API Keys

1. **Always put real secrets in `.env.local`** (for local dev) or **Vercel → Project Settings → Environment Variables** (for production).
   - `.env.local` is ignored by `.gitignore` and blocked by the Git pre-commit secret guard.
   - Only `.env.example` (with fake placeholder values) is committed to Git.
2. **NEVER prefix a private API key or password with `NEXT_PUBLIC_`.**
   - In Next.js, anything starting with `NEXT_PUBLIC_` is compiled directly into public browser JavaScript where anyone can read it.
   - Private keys (like `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, OpenAI/Stripe secret keys) must stay server-only and be read through [`src/lib/env.ts`](src/lib/env.ts).
3. **Keep server-only secrets inside `src/lib/env.ts` and API routes / Server Components.**
   - `src/lib/env.ts`, `src/lib/auth.ts`, and `src/lib/portfolio-store.ts` import `server-only`, which makes Next.js fail the build immediately if any Client Component accidentally imports them.

## Changing Your Admin Password

Run the built-in salted `scrypt` password generator:

```bash
npm run hash-password
```

Paste the generated `ADMIN_PASSWORD_HASH` and `ADMIN_SESSION_SECRET` lines into `.env.local` (and into your hosting dashboard's Environment Variables when deployed), then restart the server. Your plaintext password is never stored on disk.

## Automatic Secret Scanning

- Every `git commit` automatically runs `.githooks/pre-commit` → `scripts/secret-scan.mjs`, blocking `.env` files, private keys, API tokens, and `NEXT_PUBLIC_*SECRET*` leaks before they can enter Git history.
- Run a full repository scan anytime with:

```bash
npm run check-secrets
```

## Built-In Runtime Protections

- **Salted `scrypt` password verification** + timing-safe comparison (`crypto.timingSafeEqual`).
- **HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax`, `Secure`-in-production session cookies**.
- **Brute-force rate limiting** on `/api/admin/login` (5 failed tries → 10-minute cooldown).
- **Same-origin CSRF validation** on all mutating `/api/admin/*` endpoints.
- **Image upload magic-byte & active-script validation** plus sandboxed CSP (`Content-Security-Policy: default-src 'none'; sandbox`) on served uploads.
- **Global HTTP security headers** (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and `X-Robots-Tag: noindex, nofollow` on `/admin`).
