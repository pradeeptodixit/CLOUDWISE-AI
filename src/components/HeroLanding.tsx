"use client";

import {
  Activity,
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  Cpu,
  Database,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Zap,
} from "lucide-react";
import { PROJECT_META } from "@/lib/constants";
import { formatINR, getCostModelLabel, getDeploymentLabel } from "@/lib/format";
import { WORKLOAD_PRESETS } from "@/lib/presets";
import type { FullAnalysisResult, SavedScenario, WorkloadInput } from "@/lib/types";
import type { NavTab } from "./Header";

interface HeroLandingProps {
  analysis: FullAnalysisResult;
  scenarios: SavedScenario[];
  storageMode: "postgres" | "local_fallback";
  onNavigate: (tab: NavTab) => void;
  onLoadPreset: (workload: WorkloadInput) => void;
  onOpenScenario: (scenario: SavedScenario) => void;
}

export default function HeroLanding({
  analysis,
  scenarios,
  storageMode,
  onNavigate,
  onLoadPreset,
  onOpenScenario,
}: HeroLandingProps) {
  const cheapest = analysis.cost.models.find((m) => m.key === analysis.cost.cheapestFeasibleKey)!;
  const maxSavings = Math.max(
    0,
    analysis.simulation.summary.estimatedSavingsMonthly,
    analysis.hybridOptimizer.savingsVsOnDemand
  );

  return (
    <div className="space-y-8">
      {/* Executive Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-700/50 bg-gradient-to-br from-navy-900 via-navy-950 to-obsidian p-6 sm:p-10 lg:p-12">
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-40" />
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-violet-500/10 blur-3xl" />

        <div className="relative z-10 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex flex-wrap items-center gap-2">
              <span className="cw-badge border border-cyan-400/35 bg-cyan-500/10 text-cyan-300">
                <Sparkles className="h-3 w-3" />
                {PROJECT_META.hackathon} · {PROJECT_META.problemId}
              </span>
              <span className="cw-badge border border-slate-700 bg-navy-900/90 text-slate-300">
                Rate Card {PROJECT_META.rateCardVersion}
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white">
                CLOUDWISE{" "}
                <span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-violet-400 bg-clip-text text-transparent">
                  AI
                </span>
              </h1>
              <p className="text-lg sm:text-xl font-medium text-slate-200">
                {PROJECT_META.subtitle}
              </p>
            </div>

            {/* Prominent Creator Attribution */}
            <div className="inline-flex items-center gap-3 rounded-2xl border border-blue-500/35 bg-gradient-to-r from-blue-950/70 via-navy-900/90 to-violet-950/50 px-4 py-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-sm font-bold text-white shadow">
                PD
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-cyan-300/90 font-semibold">
                  Created &amp; Engineered by
                </p>
                <p className="text-base font-bold tracking-wide text-white">
                  {PROJECT_META.creator}
                </p>
              </div>
            </div>

            <p className="text-sm font-medium tracking-wide text-cyan-300/90">
              {PROJECT_META.tagline}
            </p>

            <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
              Go beyond static calculators. Configure a workload, receive transparent rule-based
              service &amp; deployment recommendations, compare all five official ABES Cloud cost
              models, simulate 24-hour autoscaling with the mandatory 1-hour provisioning delay,
              optimise hybrid reserved capacity, and export an evidence-backed PDF report.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("workload")}
                className="cw-btn-primary px-5 py-3"
              >
                <span>Start Workload Analysis</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("judge")}
                className="cw-btn-secondary px-5 py-3"
              >
                <Sparkles className="h-4 w-4 text-violet-400" />
                <span>Launch Judge Mode</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("costs")}
                className="cw-btn-secondary px-4 py-3"
              >
                <BarChart3 className="h-4 w-4 text-cyan-400" />
                <span>Compare 5 Models</span>
              </button>
            </div>
          </div>

          {/* Right Live Illustrative Sample Analysis Panel */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-700/60 bg-navy-950/90 p-5 shadow-2xl shadow-black/40 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                    Illustrative Sample Analysis
                  </span>
                  <h2 className="text-base font-bold text-white mt-0.5 truncate">
                    {analysis.workload.name}
                  </h2>
                </div>
                <span className="cw-badge bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Score {analysis.efficiencyScore.overall}/100
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="cw-panel p-3">
                  <p className="text-[11px] text-slate-400">Recommended Model</p>
                  <p className="text-lg font-bold text-cyan-300 uppercase mt-0.5">
                    {analysis.serviceAdvice.recommended}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {getDeploymentLabel(analysis.deploymentAdvice.recommended)}
                  </p>
                </div>
                <div className="cw-panel p-3">
                  <p className="text-[11px] text-slate-400">Cheapest Feasible</p>
                  <p className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
                    {formatINR(cheapest.totalMonthlyCost)}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {getCostModelLabel(cheapest.key)} / mo
                  </p>
                </div>
                <div className="cw-panel p-3">
                  <p className="text-[11px] text-slate-400">1h Delay SLA Breaches</p>
                  <p
                    className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                      analysis.simulation.summary.targetSlaBreachHours > 0
                        ? "text-amber-300"
                        : "text-emerald-300"
                    }`}
                  >
                    {analysis.simulation.summary.targetSlaBreachHours} hrs / 24h
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {analysis.simulation.summary.hardOverloadHours} hard overload
                  </p>
                </div>
                <div className="cw-panel p-3">
                  <p className="text-[11px] text-slate-400">Optimisation Potential</p>
                  <p className="text-lg font-bold text-emerald-300 font-mono tabular-nums mt-0.5">
                    {formatINR(maxSavings)}
                  </p>
                  <p className="text-[11px] text-slate-400">est. monthly savings</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800 pt-3">
                <span>
                  {analysis.workload.users.toLocaleString("en-IN")} users · peak {analysis.workload.peakRps} req/s
                </span>
                <span className="font-mono text-slate-300">720h · 70% util</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Executive Dashboard KPI Strip */}
      <section aria-label="Workspace summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="cw-card p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Saved Scenarios</span>
            <Database className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white font-mono tabular-nums">
            {scenarios.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Storage:{" "}
            <span className={storageMode === "postgres" ? "text-emerald-300" : "text-amber-300"}>
              {storageMode === "postgres" ? "PostgreSQL Connected" : "Local Fallback Storage"}
            </span>
          </p>
        </div>

        <div className="cw-card p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Active Workload</span>
            <Cpu className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-2 text-base font-bold text-white truncate">{analysis.workload.name}</p>
          <p className="mt-1 text-[11px] text-slate-400">
            {analysis.workload.storageGb} GB storage · {analysis.workload.outboundTransferGb} GB egress
          </p>
        </div>

        <div className="cw-card p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Hybrid Optimiser Savings</span>
            <TrendingDown className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-300 font-mono tabular-nums">
            {formatINR(analysis.hybridOptimizer.savingsVsOnDemand)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {analysis.hybridOptimizer.optimalReservedInstances} Reserved +{" "}
            {analysis.hybridOptimizer.peakInstances -
              analysis.hybridOptimizer.optimalReservedInstances}{" "}
            On-Demand burst
          </p>
        </div>

        <div className="cw-card p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Evidence Ledger ID</span>
            <ShieldCheck className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-2 text-xl font-bold text-violet-300 font-mono">
            {analysis.evidenceLedger.evidenceId}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Input completeness: {analysis.evidenceLedger.evidenceCompletenessPct}%
          </p>
        </div>
      </section>

      {/* Demo Scenario Gallery (clearly labelled illustrative presets) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">Illustrative Demo Scenario Gallery</h2>
            <p className="text-xs text-slate-400">
              Click any sample workload below to immediately load its documented 24-hour traffic curve and re-run the entire engine.
            </p>
          </div>
          <span className="cw-badge border border-amber-400/30 bg-amber-500/10 text-amber-300">
            Sample Data — Not Live Production Metrics
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {WORKLOAD_PRESETS.map((preset) => {
            const active = analysis.workload.category === preset.id && analysis.workload.name === preset.workload.name;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onLoadPreset(preset.workload)}
                className={`text-left rounded-2xl border p-4 transition-all ${
                  active
                    ? "border-cyan-400/60 bg-cyan-500/10 shadow-lg shadow-cyan-950/30"
                    : "border-slate-700/50 bg-navy-900/70 hover:border-blue-400/50 hover:bg-navy-800/80"
                }`}
              >
                <p className="text-sm font-bold text-white">{preset.name}</p>
                <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{preset.tagline}</p>
                <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-slate-300">
                  <span>{preset.workload.users.toLocaleString("en-IN")} usr</span>
                  <span className="text-cyan-300">{preset.workload.peakRps} rps</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Cloud Decision Workflow & Key Differentiators */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 cw-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">End-to-End Cloud Decision Workflow</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { step: "01", title: "Configure Workload", desc: "Model users, 24-hour RPS curve, storage, egress, residency & budget.", icon: Zap, tab: "workload" as NavTab },
              { step: "02", title: "Explainable Advisors", desc: "Transparent weighted scoring across IaaS, PaaS, SaaS & 4 deployment models.", icon: Layers, tab: "advisor" as NavTab },
              { step: "03", title: "5-Way Cost Engine", desc: "Exact ABES rate-card math with shared costs & line-by-line calculation trace.", icon: BarChart3, tab: "costs" as NavTab },
              { step: "04", title: "24h Delay Simulator", desc: "Strict 1-hour scale-up lag modeling, SLA breaches & 7 interactive charts.", icon: Activity, tab: "simulation" as NavTab },
              { step: "05", title: "Break-Even & Hybrid", desc: "432h reserved break-even, 36m on-prem curve & mixed strategy optimiser.", icon: TrendingDown, tab: "optimize" as NavTab },
              { step: "06", title: "Intelligence & PDF", desc: "Cost Autopsy, Waste Radar, Risk Matrix, Stability Test & PDF export.", icon: Brain, tab: "intelligence" as NavTab },
            ].map(({ step, title, desc, icon: Icon, tab }) => (
              <button
                key={step}
                type="button"
                onClick={() => onNavigate(tab)}
                className="text-left cw-panel p-3.5 hover:border-cyan-400/50 transition-colors group"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-cyan-400">{step}</span>
                  <Icon className="h-4 w-4 text-slate-400 group-hover:text-cyan-300 transition-colors" />
                </div>
                <p className="mt-1.5 text-sm font-semibold text-white">{title}</p>
                <p className="mt-0.5 text-xs text-slate-400">{desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Recent Scenario Activity */}
        <div className="lg:col-span-5 cw-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Recent Scenarios</h2>
            <button
              type="button"
              onClick={() => onNavigate("scenarios")}
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              Manage all →
            </button>
          </div>
          <div className="space-y-2.5">
            {scenarios.slice(0, 4).map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => onOpenScenario(sc)}
                className="w-full text-left cw-panel p-3 hover:border-blue-400/50 transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{sc.name}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {sc.analysisSummary.recommendedServiceModel.toUpperCase()} ·{" "}
                    {sc.analysisSummary.recommendedDeploymentModel} ·{" "}
                    {sc.analysisSummary.slaBreachHours} breach hr(s)
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-cyan-300 font-mono tabular-nums">
                    {formatINR(sc.analysisSummary.cheapestMonthlyCost)}
                  </p>
                  <p className="text-[10px] text-slate-500">v{sc.version}</p>
                </div>
              </button>
            ))}
            {scenarios.length === 0 && (
              <p className="text-xs text-slate-400 py-6 text-center">
                No saved scenarios yet. Configure a workload and click Save Scenario.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-700/50 bg-navy-950/60 p-3 text-[11px] text-slate-400 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Official ABES parameters locked in baseline mode: <strong>70% target utilisation</strong>,{" "}
              <strong>minimum 1 instance</strong>, <strong>1-hour scale-up delay</strong>,{" "}
              <strong>720 hrs/month</strong>, <strong>36-month amortisation</strong>.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
