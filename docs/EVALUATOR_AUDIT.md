# CLOUDWISE AI — Evaluator-Style Quality Gate Audit

**Creator & Engineer:** Pradeepto Dixit  
**Problem Statement:** ABES Cloud Hackathon 2026 — Problem Statement 2 (CloudWise)  
**Rate Card Version:** `ABES-2026-v1.0`

| # | Requirement | Status | Evidence | Verification Performed | Result | Remaining Action |
|---|---|---|---|---|---|---|
| 1 | Correct problem selected (`CloudWise / Problem 2`) | Complete | `src/lib/constants.ts`, `GET /health`, UI header/hero/footer | Live `GET /health` & HTML audit | PASS | None |
| 2 | Creator attribution (`Pradeepto Dixit`) prominent | Complete | Header, Hero, Judge Mode, Architecture SVG, About, Footer, PDF | HTML audit (`Contains Pradeepto Dixit: True`) | PASS | None |
| 3 | Zero GitHub / Live Demo / Project Links on public UI | Complete | `src/components/*`, `src/app/*` | Static regex + live HTML audit | PASS | None |
| 4 | Exact official rate card & fixed parameters | Complete | `src/lib/constants.ts` | `tests/costEngine.test.ts` (11/11) | PASS | None |
| 5 | All 5 cloud models + shared costs (no double counting) | Complete | `src/lib/engine/costEngine.ts` | Unit tests + `POST /api/estimate` (`Shared=6050`) | PASS | None |
| 6 | Reserved IaaS 40% discount billed full 720h | Complete | `costEngine.ts`, `optimizerEngine.ts` | Unit tests | PASS | None |
| 7 | On-premise 36-month amortisation + >400 req/s flag | Complete | `costEngine.ts`, `optimizerEngine.ts` | Unit tests (feasible + infeasible) | PASS | None |
| 8 | 24-hour simulation + min 1 + 70% + strict 1h delay | Complete | `src/lib/engine/simulationEngine.ts` | `tests/simulationEngine.test.ts` (6/6) | PASS | None |
| 9 | SLA breach & hard overload detection | Complete | `simulationEngine.ts`, `SimulationView.tsx` | Live smoke test (`2 breach hrs` ERP) | PASS | None |
| 10 | Explainable Service & Deployment Advisors | Complete | `src/lib/engine/advisorEngine.ts` | `tests/advisorAndOptimizer.test.ts` (7/7) | PASS | None |
| 11 | Hybrid Reserved+OD Optimiser & Break-Even | Complete | `src/lib/engine/optimizerEngine.ts` | Optimality tests across all 5 presets | PASS | None |
| 12 | Scenario CRUD + Read-Only Share URL + Compare | Complete | `src/lib/db/repository.ts`, `/api/scenarios/*`, `/share/[token]` | Live CRUD + share + compare + delete | PASS | Connect real `DATABASE_URL` |
| 13 | Mandatory `POST /api/estimate` & `GET /health` | Complete | `src/app/api/estimate/route.ts`, `src/app/health/route.ts` | Vitest + live HTTP 200 probes | PASS | None |
| 14 | PDF Export with live engine values & creator credit | Complete | `src/lib/pdf/generateReport.ts` | TypeScript + production bundle verified | PASS (manual download check recommended) | Confirm downloaded PDF visually in browser |
| 15 | Production Next.js build & TypeScript check | Complete | `next build`, `tsc --noEmit` | Executed cleanly (exit code 0) | PASS | None |
| 16 | Automated test suite (Vitest) | Complete | `tests/*.test.ts` | 4/4 files, 31/31 tests passing | PASS | None |
| 17 | Security hygiene (no secrets, Zod, parameterized SQL) | Complete | `validation.ts`, `postgres.ts`, `.env.example` | Code review + 64KB cap + SQL params | PASS | Rotate/set env vars in host |
| 18 | Documentation, Architecture, Demo Script, 55 Viva Q&As | Complete | `README.md`, `docs/*.md` | Created and checked | PASS | Record video & rehearse viva |
| 19 | Hosted Cloud Deployment (Vercel) | Pending Creator | Config ready (`next.config.ts`, `db/schema.sql`) | Not deployed from local sandbox | PENDING | Deploy free-tier Vercel + Neon/Supabase |
| 20 | Hosted PostgreSQL Verification | Pending Creator | `db/schema.sql`, `postgres.ts` ready | Local fallback verified; DB honest `not_configured` | PENDING | Add `DATABASE_URL` & run `db/schema.sql` |
| 21 | Dependency security audit (`npm audit`) | Complete | `package.json`, `package-lock.json` | `npm audit` after targeted upgrades (`next@16.5.3`, `vitest@5.1.2`, `vite@8.4.4`, `jspdf@4.2.1`, `jspdf-autotable@5.0.9`, `zod@4.6.7`) | PASS (`0 vulnerabilities`, down from 13) | Keep deps updated before public deploy |
