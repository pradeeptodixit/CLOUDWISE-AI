# CLOUDWISE AI — Security Architecture & Operational Limitations

**Project Owner:** Pradeepto Dixit
**Problem Statement:** ABES Cloud Hackathon 2026 — Problem Statement 2 (CloudWise)

## 1. Intentional Architecture: Login-Free Shared Demonstration Platform

CLOUDWISE AI is intentionally built as a **login-free, shared evaluation platform** for hackathon judges and reviewers:

- There are **no** user accounts, passwords, OAuth flows, sessions, or owner-specific scenario isolation.
- All saved scenarios are **shared demonstration data**, not private or confidential records.
- Users do **not** enter real cloud provider credentials, API keys, or billing accounts.
- All pricing simulations use the **fictional official ABES Cloud rate card (`ABES-2026-v1.0`)**.
- Actual production persistence uses **Neon PostgreSQL** via `DATABASE_URL` (with a clearly labelled local JSON fallback `data/scenarios.local.json` when `DATABASE_URL` is unset).

## 2. Implemented Security Controls

| Control | Implementation | Verification |
|---|---|---|
| **Request body size limits** | Shared `readJsonWithLimit()` helper (`src/lib/http.ts`) performs early `Content-Length` rejection when available, then reads the body incrementally via `req.body.getReader()`, tracking cumulative bytes against the configured limit and immediately cancelling the stream when exceeded: `64 KB` for `/api/estimate`, `POST /api/scenarios`, `PATCH/PUT /api/scenarios/[id]`; `8 KB` for `POST /api/scenarios/compare`. | Automated tests (`413 Payload Too Large`, incl. no/misleading `Content-Length`, exact boundary, and multibyte UTF-8 stream tests) |
| **Malformed JSON & strict UTF-8 handling** | After bounded streaming completes, bytes are decoded strictly with `TextDecoder("utf-8", { fatal: true })`. Invalid UTF-8, empty, whitespace-only, malformed JSON, and unreadable streams return controlled `400` responses without exposing decoder or stream exceptions. | Automated tests (incl. invalid UTF-8 and split multibyte character tests) |
| **Scenario ID validation** | `scenarioIdSchema` (`src/lib/validation.ts`) enforces strict UUID format (or built-in `sample-*` fallback IDs) on `GET/PATCH/PUT/DELETE /api/scenarios/[id]`, `POST /api/scenarios/[id]/share`, and `POST /api/scenarios/compare`. Invalid IDs return controlled `400` without hitting PostgreSQL. | Automated tests |
| **Share token & read-only enforcement** | Existing `base64url` share-token format (`^[A-Za-z0-9_-]{8,64}$`) is preserved unchanged. `/api/share/[token]` exports **only `GET`** (mutating methods are rejected by Next.js with `405`). Invalid tokens return `400`; unknown valid tokens return `404`. `/share/[token]` pages include `X-Robots-Tag: noindex, nofollow`. | Automated tests |
| **Input validation** | Shared Zod v4 schemas validate workload ranges, `peakRps >= avgRps`, `concurrentUsers <= users`, and exactly 24 hourly traffic points on both client and server. | Automated tests |
| **Parameterized SQL & error hygiene** | All PostgreSQL queries use `$1, $2, ...` placeholders. API `500` responses log errors server-side and return generic messages; `GET /health` sanitizes database failure messages to avoid leaking connection details or credentials. | Code review & tests |
| **Accidental delete safeguard** | Clicking the delete button in `ScenariosView.tsx` opens an inline `Delete? [Confirm] [Cancel]` confirmation before issuing `DELETE /api/scenarios/[id]`. | UI code inspection |
| **HTTP security headers** | Configured globally in `next.config.ts`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, `X-DNS-Prefetch-Control`, and a conservative `Content-Security-Policy` (no `'unsafe-eval'` in production; `frame-ancestors 'none'`). `poweredByHeader: false`. | Verified via local `next start` smoke test only (not yet verified on deployed production URL) |
| **Cache control** | API responses return `Cache-Control: no-store`. | Verified via local `next start` smoke test only (not yet verified on deployed production URL) |
| **Dependency hygiene** | `npm audit` reported `0 vulnerabilities` after targeted upgrades (`next@16.5.3`, `zod@4.6.7`, `jspdf@4.2.1`, `jspdf-autotable@5.0.9`, `vitest@5.1.2`, `vite@8.4.4`). | Verified by `npm audit` |

## 3. Rate Limiting Investigation & Remaining Limitations

### Why an in-memory rate limiter is NOT implemented
On **Vercel serverless deployments**, each concurrent or cold-started function instance maintains isolated memory. An in-memory `Map` rate limiter would reset on cold starts and fail to synchronize across instances, creating a false sense of protection while adding complexity.

### Why a PostgreSQL-backed limiter is NOT added by default
A shared rate-limit table in **Neon PostgreSQL** would add extra write queries on every API request, increase free-tier compute/row consumption, and risk availability issues during bursty evaluator traffic.

### Recommended future mitigation (requires external config)
- Configure edge-level rate limiting at the hosting/CDN layer (e.g., Vercel Firewall / WAF rules or Cloudflare proxy) **or** a free-tier distributed key-value store (e.g., Upstash Redis) if public traffic grows beyond hackathon evaluation.

### Other acknowledged limitations
1. **Shared write access:** Because the platform is intentionally login-free, any evaluator can create, rename, edit, or delete shared demonstration scenarios (mitigated in the UI by inline delete confirmation).
2. **Share link view counter:** Loading a valid `/share/[token]` page increments `shared_scenarios.view_count` in PostgreSQL; it never modifies scenario configuration, cost estimates, or versions.
3. **CSP `'unsafe-inline'`:** Retained for Next.js App Router hydration scripts and inline styles used by Tailwind/Recharts. Nonce-based CSP would require middleware and per-request rendering overhead.
4. **Data sensitivity warning:** Users should never enter real confidential production secrets or personal data into shared demonstration scenarios.
