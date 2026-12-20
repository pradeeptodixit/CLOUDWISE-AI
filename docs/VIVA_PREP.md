# CLOUDWISE AI — Viva & Evaluator Preparation Guide

**Creator:** Pradeepto Dixit | **Problem:** ABES Cloud Hackathon 2026 — Problem 2 (CloudWise)

---

## Part 1: 55 Technical Viva Questions & Concise Answers

### Cloud Computing & Service Models
1. **What is IaaS?** Infrastructure as a Service provides virtualised compute, storage, and networking; the user manages OS, runtime, middleware, and app code.
2. **What is PaaS?** Platform as a Service abstracts the OS and runtime so developers deploy application code while the provider handles patching and base scaling.
3. **What is SaaS?** Software as a Service delivers a complete vendor-managed application accessed via browser/API, typically billed per user.
4. **What is the Shared Responsibility Model?** Security and ops responsibilities shift toward the provider as you move from On-Premise → IaaS → PaaS → SaaS.
5. **Why can't SaaS always win on cost?** At ₹150/user/month, SaaS scales linearly with users; at 4,500 users that's ₹6,75,000/month, far exceeding VM compute.
6. **Why does SaaS win for small teams?** Low user counts plus minimal maintenance capability make zero-ops SaaS cheaper overall when engineering time matters.
7. **When does PaaS beat IaaS in practice?** When a team lacks dedicated SREs for OS patching and does not require custom kernel access.
8. **Why do IaaS OD and PaaS share the same raw unit price in the ABES rate card?** Small/Med/Large VMs cost ₹4/100, ₹8/200, ₹16/400 = `₹0.04/req/s·hr`. PaaS costs ₹6/150 = `₹0.04/req/s·hr`. Differences stem from instance rounding (ceiling) and Reserved IaaS 40% discounts.
9. **What is the difference between Public and Private Cloud?** Public is multi-tenant and elastic with zero CapEx; Private offers dedicated hardware/isolation with higher upfront cost.
10. **What is Hybrid Cloud?** Combining private infrastructure (for sensitive core data) with public cloud (for elastic burst capacity).
11. **What is Community Cloud?** Shared infrastructure governed jointly by peer organisations with similar compliance needs (e.g., colleges or hospitals).
12. **How does virtualisation enable cloud computing?** A hypervisor abstracts physical CPU/RAM/disk into isolated VMs so multiple workloads share hardware efficiently.
13. **What is the difference between Scalability and Elasticity?** Scalability is the ability to handle growth (vertical/horizontal); elasticity is automatically expanding *and contracting* with real-time demand.
14. **Vertical vs Horizontal scaling?** Vertical upgrades one machine (bigger VM); horizontal adds/removes instances behind a load balancer.

### Official ABES Rate Card & Math
15. **What are the fixed official parameters?** 70% target utilisation, minimum 1 instance, 1-hour scale-up delay, 720 hours/month, 36-month on-premise amortisation.
16. **Why is 720 hours used for a month?** Standard cloud billing convention: `30 days × 24 hours = 720 hours`.
17. **Write the required-instance formula.** `max(1, ceil(RPS / (instanceCapacity × 0.70)))`.
18. **How many Small VMs (100 req/s) are needed for 71 req/s?** Effective capacity = `100 × 0.70 = 70 req/s`. `ceil(71/70) = 2` Small VMs (₹8/hr), same price as 1 Medium VM (₹8/hr) — our engine picks 1 Medium for lower ops overhead.
19. **How many PaaS instances for 211 req/s?** Effective = `150 × 0.70 = 105 req/s`. `ceil(211/105) = 3` instances × ₹6/hr × 720h = ₹12,960/month compute.
20. **How is Reserved IaaS billed?** 40% off the corresponding VM hourly rate (`× 0.60`), billed for ALL 720 hours regardless of usage.
21. **What is the exact duty-cycle break-even for Reserved IaaS?** `720 × (1 - 0.40) = 432 hours/month` (60% utilisation of peak).
22. **How is On-Premise amortised monthly?** `₹2,40,000 / 36 = ₹6,666.67/month`, plus `₹3,000/month` upkeep, plus shared storage and egress.
23. **Why do you flag On-Premise as infeasible above 400 req/s?** One server equals 1 Large VM (400 req/s). The rate card gives no multi-server expansion price, so inventing one would violate integrity.
24. **How are shared costs handled without double counting?** Storage (`GB × ₹2`) and outbound transfer (`GB × ₹5`) are computed once and added cleanly to each of the five models.
25. **Why divide by 1,000,000 for cost per million requests?** Normalizes monthly bills against `avgRps × 720 × 3600` estimated requests for unit-economic comparison.

### Elasticity Simulation & SLA
26. **How does the 1-hour scale-up delay work in code?** At hour `H`, `available` reflects actions queued at `H-1`. If `required > available`, we log `SCALE_UP_REQUESTED` and set `nextAvailable = required` — it only arrives at hour `H+1`.
27. **What happens during the lag hour?** Demand exceeds target 70% capacity (`targetSlaBreach = true`), and if `incomingRps > available × capacity`, it causes `hardOverload = true`.
28. **How is scale-down handled?** The official rate card does not specify a scale-down delay, so we explicitly document immediate release at the next hour boundary (keeping min 1 instance) without inventing an official rule.
29. **What is an SLA?** Service Level Agreement — a formal commitment on uptime, latency, or availability. Our simulator highlights *risk hours*, not guaranteed real-world SLAs.
30. **Why is average utilisation misleading?** High peak bursts with low overnight traffic produce low average utilisation (~30–40%) while still risking SLA breaches during sharp ramps.
31. **How can a team eliminate 1-hour lag SLA breaches?** Predictive pre-warming: request instances 1 hour before predictable surges (e.g., 08:00 before 09:00 campus logins).
32. **Why compare Fixed Peak vs Delayed Elastic vs Ideal Zero-Delay?** Fixed Peak quantifies waste, Delayed Elastic models reality under ABES rules, and Zero-Delay shows the theoretical ceiling.

### Optimisation, Hybrid & Intelligence
33. **What does the Hybrid Optimiser do?** Evaluates every Reserved instance count `R = 0..peakInstances`, paying 720h Reserved for `R` plus hourly On-Demand for `max(0, required[h] - R)`.
34. **Can Reserved instances be cancelled mid-month in your model?** No — the optimiser explicitly enforces full 720-hour billing commitment.
35. **Is your recommendation engine "AI" or ML?** No — it is a transparent, deterministic **Rule-Based Weighted Decision Engine** (100 points total). Every point is auditable in the UI.
36. **What is Cloud Decision DNA?** A 6-axis radar summarising scalability, cost sensitivity, control, ops willingness, data sensitivity, and predictability.
37. **What is the Recommendation Stability Test?** One-parameter-at-a-time sensitivity probing to reveal which input changes flip the recommended service or deployment model.
38. **What is the Decision Evidence Ledger?** An immutable-style snapshot recording input parameters, rate-card version, completeness %, assumptions, and timestamp per recommendation.
39. **How is the Efficiency Score calculated?** `0.30×CostEfficiency + 0.25×CapacityFit + 0.25×ArchitectureFit + 0.20×RiskResilience`.
40. **What does the Cloud Waste Radar detect?** Excess off-peak fixed capacity, unoptimised pure On-Demand baselines, low utilisation, expensive SaaS scaling, and dominant egress costs.

### Architecture, Backend, Database & Security
41. **Why separate `src/lib/engine/` from React components?** Pure functions are reusable across UI, REST API (`POST /api/estimate`), PDF export, and Vitest unit tests with zero UI coupling.
42. **What does `POST /api/estimate` validate?** Payload size (64 KB cap), JSON parsing, Zod schema (types, bounds, `peakRps >= avgRps`, `concurrentUsers <= users`, exactly 24 traffic hours).
43. **What does `GET /health` check?** Runs a live `SELECT 1` query against PostgreSQL when `DATABASE_URL` is set and honestly reports `connected`, `not_configured`, or `degraded` — never hardcoded.
44. **Why use parameterized SQL queries (`$1, $2`)?** Prevents SQL injection attacks by separating query structure from user input.
45. **How does the local fallback work?** When `DATABASE_URL` is absent or unreachable, `repository.ts` uses `data/scenarios.local.json` and explicitly tags scenarios `storageMode: "local_fallback"`.
46. **How are shareable URLs secured?** Cryptographically random `base64url` tokens via `crypto.randomBytes(12)` validated via regex; shared pages render read-only with no internal DB identifiers leaked.
47. **Where are database secrets stored?** Server-side environment variables only (`DATABASE_URL`, never prefixed with `NEXT_PUBLIC_`). `.env.example` contains placeholders only.
48. **Why use Next.js App Router + serverless API?** Zero-cost deployment on Vercel, unified TypeScript codebase, automatic HTTPS, and stateless horizontal scaling.
49. **How is your app designed for 800 simultaneous users?** Stateless API handlers, client-side pure-engine recomputation, bounded PG pool (`max: 5`), indexed SQL, and 64 KB payload caps.
50. **Have you proven 800 concurrent users in production?** No — that is an architectural scalability design, clearly distinguished from measured benchmarks.
51. **What is the biggest cost driver for video-heavy e-learning apps?** Outbound data transfer at ₹5/GB — shared across every pricing model, so compression/caching lowers all totals.
52. **Why does Zod run on both client and server?** Client validation gives instant UX feedback; server validation guarantees untrusted API callers cannot bypass constraints.
53. **What testing framework did you use?** Vitest covering rate-card constants, boundary sizing, 720h Reserved billing, 36m amortisation, strict 1h delay, advisors, hybrid optimality, Zod, and API route handlers.
54. **Why keep GitHub/Live Demo links off the public website?** Per project branding constraints, public UI stays focused on the product while repo/deployment details are submitted privately through the official hackathon portal.
55. **What is a key limitation of CLOUDWISE AI?** Discrete hourly steps miss sub-minute spikes, on-premise expansion beyond 400 req/s is unpriced, and recommendations are heuristic rather than trained ML.

---

## Part 2: Module Walkthrough Map

- **Constants:** `src/lib/constants.ts` — official rate card & fixed parameters.
- **Validation:** `src/lib/validation.ts` — Zod schemas.
- **Cost Engine:** `src/lib/engine/costEngine.ts` — 5-way pricing & trace.
- **Simulator:** `src/lib/engine/simulationEngine.ts` — 24h loop w/ 1h delay.
- **Advisors:** `src/lib/engine/advisorEngine.ts` — 100-pt weighted scoring.
- **Optimiser:** `src/lib/engine/optimizerEngine.ts` — hybrid sweep & break-even.
- **API:** `src/app/api/estimate/route.ts` and `src/app/health/route.ts`.
- **Database:** `db/schema.sql`, `src/lib/db/postgres.ts`, `src/lib/db/repository.ts`.

---

## Part 3: Practice Live-Change Exercise (Viva Ready)

**Prompt an evaluator might ask:** *"What if the Reserved IaaS discount changes from 40% to 30%?"*
1. Open `src/lib/constants.ts` → change `reservedDiscountRate: 0.4` to `0.3`.
2. Notice `VM_TIERS.*.reservedRatePerHour` derives automatically from `SYSTEM_PARAMS.reservedDiscountRate`.
3. In `optimizerEngine.ts`, the Reserved break-even automatically recalculates from `720 × 0.60 = 432h` to `720 × 0.70 = 504h`.
4. Run `npm test` to observe the exact test assertions flagging the change, proving the test suite genuinely guards official constants!
