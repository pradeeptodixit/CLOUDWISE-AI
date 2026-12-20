"use client";

import { ArrowRight, CheckCircle2, FileDown, Sparkles } from "lucide-react";
import { PROJECT_META } from "@/lib/constants";
import { formatINR, getCostModelLabel, getDeploymentLabel } from "@/lib/format";
import type { FullAnalysisResult } from "@/lib/types";
import type { NavTab } from "./Header";

interface JudgeModeProps {
  analysis: FullAnalysisResult;
  onNavigate: (tab: NavTab) => void;
  onExportPdf: () => void;
}

export default function JudgeMode({ analysis, onNavigate, onExportPdf }: JudgeModeProps) {
  const cheapest = analysis.cost.models.find((m) => m.key === analysis.cost.cheapestFeasibleKey)!;

  const steps: {
    num: string;
    title: string;
    tab: NavTab;
    highlight: string;
    talkingPoint: string;
  }[] = [
    {
      num: "01",
      title: "Configure Workload",
      tab: "workload",
      highlight: `${analysis.workload.name} · ${analysis.workload.users.toLocaleString("en-IN")} users · peak ${analysis.workload.peakRps} req/s`,
      talkingPoint:
        "Show the 5 documented workload presets (each with exactly 24 numeric hourly RPS values), inline Zod validation, and disclosed assumptions.",
    },
    {
      num: "02",
      title: "Generate Recommendation",
      tab: "advisor",
      highlight: `${analysis.serviceAdvice.recommended.toUpperCase()} (${analysis.serviceAdvice.suitabilityScore}/100) · ${getDeploymentLabel(analysis.deploymentAdvice.recommended)}`,
      talkingPoint:
        "Walk through the transparent rule-based weighted score matrix, Cloud Decision DNA radar, rejected alternatives, and stability sensitivity test.",
    },
    {
      num: "03",
      title: "Compare Five Cost Models",
      tab: "costs",
      highlight: `Cheapest feasible: ${getCostModelLabel(cheapest.key)} at ${formatINR(cheapest.totalMonthlyCost)}/month`,
      talkingPoint:
        "Verify all 5 ABES models (OD IaaS, Reserved 720h, PaaS, SaaS, On-Prem 36m amort.), shared storage/egress, Cost Autopsy, and expandable calculation trace.",
    },
    {
      num: "04",
      title: "Run 24-Hour Simulation",
      tab: "simulation",
      highlight: `${analysis.simulation.summary.avgUtilisationPct}% avg util · ${formatINR(analysis.simulation.summary.estimatedSavingsMonthly)}/mo savings vs fixed peak`,
      talkingPoint:
        "Show all 7 visualisations: traffic, instances, capacity vs demand, utilisation, scaling events, SLA timeline, and cost accumulation.",
    },
    {
      num: "05",
      title: "Inspect 1-Hour Scaling Delay",
      tab: "simulation",
      highlight: `${analysis.simulation.summary.targetSlaBreachHours} target breach hr(s) · ${analysis.simulation.summary.hardOverloadHours} hard overload hr(s)`,
      talkingPoint:
        "Point directly at a ramp-up hour where an instance requested at hour H is unavailable until H+1, demonstrating the SLA Risk Radar.",
    },
    {
      num: "06",
      title: "Optimise Costs",
      tab: "optimize",
      highlight: `Hybrid: ${analysis.hybridOptimizer.optimalReservedInstances} Reserved + burst saves ${formatINR(analysis.hybridOptimizer.savingsVsOnDemand)}/mo`,
      talkingPoint:
        "Demonstrate the 432h Reserved break-even rule, 36-month on-premise cumulative curve (and >400 req/s limitation disclosure), and What-If sliders.",
    },
    {
      num: "07",
      title: "Save, Share & Compare Scenarios",
      tab: "scenarios",
      highlight: "CRUD persistence + read-only share URLs + side-by-side deltas",
      talkingPoint:
        "Select 2 saved scenarios to show exact rupee & percentage deltas alongside PostgreSQL/local-fallback storage transparency.",
    },
    {
      num: "08",
      title: "Export PDF Report",
      tab: "intelligence",
      highlight: `Evidence ID: ${analysis.evidenceLedger.evidenceId} · Completeness ${analysis.evidenceLedger.evidenceCompletenessPct}%`,
      talkingPoint:
        "Export the multi-page report containing exact calculated figures, 24-hour chart & table, risks, assumptions, and creator attribution.",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Opening Frame with Creator Attribution */}
      <section className="rounded-3xl border border-violet-500/40 bg-gradient-to-br from-navy-900 via-obsidian to-violet-950/30 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <span className="cw-badge bg-violet-500/20 text-violet-200 border border-violet-400/35">
            <Sparkles className="h-3 w-3" />
            Judge Mode · Structured 8-Step Evaluation Flow
          </span>
          <h2 className="text-3xl font-extrabold text-white">
            {PROJECT_META.name} — Live Evaluator Walkthrough
          </h2>
          <p className="text-sm text-cyan-300 font-semibold">
            Created &amp; Engineered by {PROJECT_META.creator} · {PROJECT_META.hackathon} ({PROJECT_META.problemId})
          </p>
        </div>
        <button type="button" onClick={onExportPdf} className="cw-btn-primary px-5 py-3 shrink-0">
          <FileDown className="h-4 w-4" />
          Export Full PDF
        </button>
      </section>

      {/* 8 Steps */}
      <div className="grid gap-4 md:grid-cols-2">
        {steps.map((s) => (
          <div key={s.num} className="cw-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-cyan-400">STEP {s.num}</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-400/80" />
              </div>
              <h3 className="text-lg font-bold text-white">{s.title}</h3>
              <p className="rounded-lg border border-slate-800 bg-navy-950/80 px-3 py-1.5 font-mono text-[11px] text-cyan-200">
                {s.highlight}
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">{s.talkingPoint}</p>
            </div>
            <button
              type="button"
              onClick={() => (s.num === "08" ? onExportPdf() : onNavigate(s.tab))}
              className="cw-btn-secondary w-full text-xs"
            >
              <span>{s.num === "08" ? "Generate Evidence PDF" : `Open ${s.title}`}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Closing Attribution Frame */}
      <section className="cw-card p-6 text-center space-y-2 border-cyan-500/30">
        <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
          Closing Frame · {PROJECT_META.tagline}
        </p>
        <p className="text-xl font-bold text-white">
          {PROJECT_META.name} — {PROJECT_META.creator}
        </p>
        <p className="text-xs text-slate-400 max-w-2xl mx-auto">
          Every figure, score, chart, SLA breach, and recommendation is reproducible from the
          official ABES Cloud rate card ({PROJECT_META.rateCardVersion}) via transparent code and automated tests.
        </p>
      </section>
    </div>
  );
}
