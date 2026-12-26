# CLOUDWISE AI

**Intelligent Cloud Cost & Architecture Optimisation Platform**  
*Think Smarter. Scale Better. Spend Wisely.*

- **Creator & Engineer:** Pradeepto Dixit (Individual Project)
- **Hackathon:** ABES Cloud Hackathon 2026
- **Problem Statement:** Problem Statement 2 — CloudWise: Cloud Service Model and Cost Advisor
- **Rate Card Version:** `ABES-2026-v1.0`

---

## 1. Project Overview

**CLOUDWISE AI** is a full-stack cloud decision-support platform that replaces guesswork and static calculators with an end-to-end analytical workflow: configure a workload, receive explainable service and deployment recommendations, compare all five official ABES Cloud pricing models, simulate 24-hour autoscaling under the mandatory 1-hour scale-up delay, optimise mixed Reserved + On-Demand capacity, evaluate risks and break-even points, save/share/compare scenarios, and export an evidence-backed PDF report.

## 2. Problem Being Solved

Choosing a cloud service model (IaaS, PaaS, SaaS) and deployment model (public, private, hybrid, community) is error-prone when teams ignore hourly traffic elasticity, provisioning delay, storage/egress fees, commitment lock-in, and hardware amortisation. CLOUDWISE AI answers *why* an architecture fits and *exactly how much* every feasible alternative costs using transparent, reproducible calculations.

## 3. Key Features

### Mandatory Features
- **Workload Configuration Studio** with 5 documented presets (College ERP, Food Delivery, E-commerce, Online Learning, General SaaS), each containing exactly 24 hourly RPS values.
- **Cloud Service Model Advisor** (IaaS, PaaS, SaaS) — transparent rule-based weighted decision engine.
- **Deployment Model Advisor** (Public, Private, Hybrid, Community) with trade-offs and interactive SVG diagram.
- **Five-Way Cost Intelligence Engine** comparing On-Demand IaaS, Reserved IaaS (40% discount, 720h billed), PaaS, SaaS, and On-Premise (36-month amortisation + upkeep) plus shared storage and outbound egress.
- **24-Hour Elasticity & Autoscaling Simulator** enforcing 70% target utilisation, minimum 1 instance, and strict 1-hour scale-up delay with 7 visualisations and SLA breach detection.
- **Scenario Persistence & Sharing** via PostgreSQL (with clearly labelled local fallback storage when `DATABASE_URL` is absent) and read-only `/share/[token]` URLs.
- **Side-by-Side Scenario Comparison** (2–3 scenarios with safe percentage deltas).
- **Mandatory REST Endpoints:** `POST /api/estimate` and `GET /health` (live DB probe, no hardcoded health).

### Bonus & Differentiating Features
- **Hybrid Reserved + On-Demand Optimiser** evaluating every reserved baseline from 0 to peak.
- **Break-Even & Financial Intelligence** (432-hour Reserved break-even, 36-month on-premise cumulative curve, SaaS user pivot, IaaS vs PaaS unit parity, 12-month growth forecast).
- **What-If & Counterfactual Scenario Lab** (separate experimental controls without altering official baseline).
- **Cloud Cost Autopsy**, **Cloud Waste Radar**, **SLA Risk Radar**, **Cloud Decision DNA**, **Recommendation Stability Test**, **Budget Guardrail**, **Cloud Efficiency Score**, **Decision Evidence Ledger**, **Judge Mode** (8-step walkthrough), **Calculation Trace**, **Decision Timeline**, and **Multi-Page PDF Report Export**.

## 4. Official ABES Cloud Rate Card & Fixed Parameters

**Fixed Parameters:** Target utilisation = `70%` · Minimum instances = `1` · Scale-up delay = `1 hour` · Monthly duration = `720 hours` · On-premise amortisation = `36 months`.

| Model | Specification | Rate |
|---|---|---:|
| Small IaaS VM | 2 vCPU, 4 GB RAM, 100 req/s | ₹4/hour |
| Medium IaaS VM | 4 vCPU, 8 GB RAM, 200 req/s | ₹8/hour |
| Large IaaS VM | 8 vCPU, 16 GB RAM, 400 req/s | ₹16/hour |
| Reserved IaaS | Corresponding VM with 40% discount | 720 hours billed |
| PaaS | 150 req/s per instance | ₹6/instance/hour |
| SaaS | Unlimited request capacity per rate card | ₹150/user/month |
| On-premise | Capacity equivalent to 1 Large VM (400 req/s) | ₹2,40,000 upfront |
| On-premise upkeep | Power and maintenance | ₹3,000/month |
| Storage | Per GB-month | ₹2/GB-month |
| Data transfer out | Per GB outbound | ₹5/GB |

## 5. Calculation Methodology

- **Shared costs (added once per model):** `Storage = GB × ₹2` + `Transfer = Outbound GB × ₹5`.
- **Required instances:** `max(1, ceil(RPS / (instanceCapacity × 0.70)))`.
- **On-Demand IaaS:** `instances × vmHourlyRate × 720 + shared`. Small/Medium/Large all cost `₹0.04/req/s/hr`; tie-breaks prefer fewest instances to reduce operational overhead.
- **Reserved IaaS:** `instances × (vmHourlyRate × 0.60) × 720 + shared`. Billed for all 720 hours regardless of usage.
- **PaaS:** `instances × ₹6 × 720 + shared` (constant-provisioning estimate); hour-by-hour in simulator.
- **SaaS:** `users × ₹150 + shared` (unlimited request capacity per rate card).
- **On-Premise:** `(₹2,40,000 / 36) + ₹3,000 + shared`. Flagged as infeasible above `400 req/s` because the rate card does not specify additional hardware expansion costs.
- **1-Hour Scale-Up Delay:** Hour 0 initializes at steady-state midnight baseline `max(1, required[0])`. An instance requested at hour `H` becomes available at hour `H+1`, never at hour `H`.
- **Scale-Down Policy (documented, not invented as an official rule):** Excess instances release at the next hour boundary when demand decreases, maintaining at least 1 instance.

## 6. Technical Architecture

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Recharts, Lucide icons, jsPDF 4 + jspdf-autotable 5.
- **Validation & Engines:** Pure TypeScript modules in `src/lib/engine/` (decoupled from React) + Zod 4 schemas.
- **API Layer:** Next.js serverless Route Handlers (`/api/estimate`, `/health`, `/api/scenarios/*`, `/api/share/*`) with shared byte-size guards (`src/lib/http.ts`) and security headers (`next.config.ts`).
- **Persistence:** Production database is **Neon PostgreSQL** via `pg` using parameterized SQL queries, with transparent local JSON fallback (`data/scenarios.local.json`) when `DATABASE_URL` is not configured.
- **Linting & Testing:** ESLint 9 (`eslint-config-next`) and Vitest 5 unit, simulation, advisor, optimiser, PDF, validation, and security hardening tests.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the complete system diagram distinguishing the real hosting infrastructure from the simulated ABES Cloud pricing models.

## 7. Database Design

Normalized 8-table PostgreSQL schema in `db/schema.sql`:
`scenarios`, `scenario_versions`, `workload_configurations`, `estimates`, `recommendation_results`, `simulation_results`, `shared_scenarios`, and `decision_evidence`.

## 8. API Documentation

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Live runtime status, environment, problem ID, version, commit SHA (when available), and live DB connectivity probe |
| `POST` | `/api/estimate` | Validates workload JSON (Zod, 64 KB limit) and returns full 5-way cost, simulation, recommendations, break-even, hybrid optimisation, risks & evidence |
| `GET` | `/api/scenarios` | Lists saved scenarios + active `storageMode` |
| `POST` | `/api/scenarios` | Saves a new scenario snapshot |
| `GET` | `/api/scenarios/:id` | Retrieves a scenario |
| `PATCH` / `PUT` | `/api/scenarios/:id` | Renames or updates a scenario (creates new version) |
| `DELETE` | `/api/scenarios/:id` | Deletes a scenario |
| `POST` | `/api/scenarios/:id/share` | Generates a read-only share token (`/share/:token`) |
| `POST` | `/api/scenarios/compare` | Compares 2–5 scenarios side by side |
| `GET` | `/api/share/:token` | Returns read-only shared scenario + fresh analysis |

## 9. Local Installation & Environment Variables

```bash
npm install
cp .env.example .env.local
# Optional: set DATABASE_URL to your Neon PostgreSQL connection string
npm run dev
```

Environment variables (see `.env.example`, no secrets committed):
- `DATABASE_URL` — optional PostgreSQL connection string (when omitted, app runs cleanly in transparent local fallback mode).
- `DATABASE_SSL` — `"true"` for managed cloud Postgres, `"false"` for local Postgres.
- `APP_VERSION` — optional version string surfaced on `GET /health`.

## 10. Testing & Type Checking

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## 11. Zero-Cost Deployment & Free-Tier Considerations

Designed for zero-cost hosting using approved free tiers:
- **Frontend & Serverless API:** Vercel Hobby free tier (no credit card required for basic hobby use).
- **Database:** Neon PostgreSQL free tier (active production database). Note free-tier auto-suspend/cold-start latencies.
- **No paid AI API required:** All advisors, insights, and explanations run deterministically with zero external billing.

*Note: Submit the deployed frontend URL and health endpoint URL through the official hackathon portal. The production `DATABASE_URL` is configured privately in Vercel environment settings. Never publish or submit database credentials.*

## 12. Scalability Design for 800 Simultaneous Users

- **Stateless API handlers** allow horizontal serverless fan-out without sticky sessions.
- **Client-side pure engine execution** offloads live slider/preset recomputations from backend compute.
- **PostgreSQL connection pooling** (`max: 5` per instance) + indexed queries prevent exhaustion; managed poolers (Neon/Supavisor) handle serverless bursts.
- **Payload guards** (64 KB cap on `POST /api/estimate`) and strict Zod validation protect against malformed or oversized payloads.
- *Disclosure:* This section describes **architectural scalability design**, not a claim of a completed 800-user production load test.

## 13. Security Architecture, Shared Access & Limitations

CLOUDWISE AI is intentionally a **login-free, shared demonstration platform** for hackathon evaluators:
- There are **no** accounts, OAuth flows, sessions, or owner-specific scenario isolation.
- Saved scenarios are **shared demonstration data**, not private records — do not enter confidential information.
- **No real cloud credentials** are required or accepted; cost modeling uses the **fictional ABES Cloud rate card (`ABES-2026-v1.0`)**.
- **Shared links (`/share/[token]` & `GET /api/share/[token]`) are strictly read-only** (only `GET` is implemented; existing token format is preserved).
- **Production database:** Neon PostgreSQL (`DATABASE_URL`), with automatic local fallback when unset.
- **Rate limiting limitation:** An in-memory limiter is intentionally *not* used because Vercel serverless isolates do not share memory; adding a paid store or Neon write-heavy table was avoided to preserve zero-cost operation and availability. Edge/WAF rate limiting (e.g., Vercel Firewall) is recommended if traffic grows beyond evaluation.
- See [docs/SECURITY.md](docs/SECURITY.md) for full details on request body limits (`64 KB` / `8 KB`), UUID validation, HTTP security headers, error sanitization, and inline delete confirmation.

### Analytical Limitations & Assumptions
- All advisors use transparent rule-based weighted scoring — **not** trained machine-learning models.
- On-premise pricing covers capacity up to one Large VM (`400 req/s`); additional hardware expansion is intentionally unpriced rather than invented.
- Scale-down delay is unspecified in the official rate card; CLOUDWISE AI documents immediate release at the next hour boundary (min 1 instance).
- Hourly discrete-step simulation does not capture sub-minute traffic bursts or guarantee production SLAs.
- Risk assessments are educational heuristics, not formal security or compliance certifications.

## 14. Additional Documentation

- Security Architecture & Limitations: `docs/SECURITY.md`
- Architecture Diagram & Hosting vs Simulation Clarity: `docs/ARCHITECTURE.md`
- 2–3 Minute Demo Script & Recording Checklist: `docs/DEMO_SCRIPT.md`
- 55+ Viva Questions & Module Walkthrough: `docs/VIVA_PREP.md`

## 15. AI Tools & Own-Work Declaration

This is an individual hackathon submission by **Pradeepto Dixit**. AI coding assistance was used during development to accelerate scaffolding, UI refinement, documentation drafting, and automated test generation. All official ABES Cloud formulas, requirements, architectural decisions, verification runs, and final code ownership remain the responsibility of **Pradeepto Dixit**, who can explain, modify, and defend the implementation during the viva.