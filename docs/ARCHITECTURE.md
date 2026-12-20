# CLOUDWISE AI — System Architecture

**Creator & Engineer:** Pradeepto Dixit  
**Problem Statement:** ABES Cloud Hackathon 2026 — Problem Statement 2 (CloudWise)

## 1. End-to-End Application Flow

```mermaid
flowchart TD
    U["User / Evaluator Browser"] --> FE["CLOUDWISE AI Frontend (Next.js App Router + React + Tailwind)"]
    FE --> WC["Workload Configuration Studio (Zod Validated + 5 Presets)"]
    WC --> ENG["Pure TypeScript Engine Layer (src/lib/engine/)"]
    WC --> API["Next.js Serverless REST API (/api/estimate, /health, /api/scenarios/*)"]
    API --> ENG
    ENG --> ADV["Advisor Engine (Service + Deployment Weighted Rules)"]
    ENG --> COST["Five-Way Cost Engine (Official ABES-2026-v1.0 Rate Card)"]
    ENG --> SIM["24h Elasticity Simulator (70% Util, Min 1, 1h Delay)"]
    ENG --> OPT["Optimiser & Break-Even (Hybrid Reserved+OD, 36m On-Prem)"]
    ENG --> INT["Intelligence Engine (Cost Autopsy, Waste, Risk, DNA, Ledger)"]
    API --> REPO["Repository Layer (Parameterized SQL + Transparent Local Fallback)"]
    REPO --> PG[("PostgreSQL (Neon / Supabase Free Tier — 8 Tables)")]
    REPO -. "Fallback when DATABASE_URL unset" .-> FS[("Local JSON Store (data/scenarios.local.json)")]
    ENG --> VIZ["Recharts Visualisations & Interactive SVG Architecture"]
    ENG --> PDF["PDF Report Generator (jsPDF + autotable)"]
```

## 2. Crucial Distinction: Real Hosting vs Simulated ABES Cloud

| Layer | What It Actually Is | Purpose |
|---|---|---|
| **Actual App Hosting** | Next.js 15 (Vercel/Node serverless), PostgreSQL (Neon/Supabase free tier or local fallback) | Runs CLOUDWISE AI, serves the UI, REST API, health check, and scenario storage |
| **Simulated ABES Cloud Models** | Pure mathematical models in `src/lib/engine/` using the official rate card | Calculates hypothetical monthly costs for On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise |

Simulated VMs, PaaS clusters, SaaS tenants, and on-premise servers inside the Architecture tab are **analytical models** — they are never misrepresented as live connected cloud accounts.

## 3. Core Code Module Responsibilities

- `src/lib/constants.ts`: Single source of truth for the official ABES Cloud rate card and fixed parameters (`70%`, `min 1`, `1h delay`, `720h`, `36m`).
- `src/lib/validation.ts`: Shared Zod schemas executed identically on client and server.
- `src/lib/engine/costEngine.ts`: Five-way cost math, VM tier selection, shared costs, budget guardrail, cost autopsy, calculation trace.
- `src/lib/engine/simulationEngine.ts`: Discrete 24-hour autoscaling simulation enforcing strict 1-hour scale-up delay and documenting scale-down policy.
- `src/lib/engine/advisorEngine.ts`: Auditable 100-point rule-based weighted scoring for service and deployment models.
- `src/lib/engine/optimizerEngine.ts`: Hybrid Reserved+On-Demand sweep, 432h Reserved break-even, 36-month on-premise cumulative curve, SaaS user pivot, 12-month growth forecast.
- `src/lib/engine/intelligenceEngine.ts`: Decision DNA, Cloud Waste Radar, Risk Matrix, Efficiency Score formula, Stability Tests, Evidence Ledger.
- `src/lib/db/postgres.ts` & `repository.ts`: Safe parameterized `pg` access, live `SELECT 1` health probe, and transparent fallback mode.
