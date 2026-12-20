"use client";

import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  ClipboardList,
  Info,
  Radar,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import type { FullAnalysisResult } from "@/lib/types";

interface IntelligenceViewProps {
  analysis: FullAnalysisResult;
  timelineEvents: { time: string; action: string; detail: string }[];
}

export default function IntelligenceView({ analysis, timelineEvents }: IntelligenceViewProps) {
  const { insights, wasteFindings, risks, efficiencyScore, evidenceLedger } = analysis;

  return (
    <div className="space-y-6">
      <div>
        <span className="cw-badge bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 mb-2">
          <Brain className="h-3 w-3" />
          Modules L &amp; N · CloudWise Intelligence Centre
        </span>
        <h2 className="text-2xl font-bold text-white">CloudWise Intelligence Centre</h2>
        <p className="text-sm text-slate-400 mt-1">
          Every insight, waste finding, and risk score traces directly to verified formulas and your configured inputs — zero fabricated AI claims.
        </p>
      </div>

      {/* Efficiency Score Banner */}
      <section className="cw-card p-6 grid gap-6 lg:grid-cols-12 items-center">
        <div className="lg:col-span-4 flex items-center gap-4">
          <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-4 border-cyan-400/70 bg-cyan-500/10">
            <span className="text-3xl font-extrabold font-mono text-white">
              {efficiencyScore.overall}
            </span>
            <span className="text-[10px] uppercase tracking-widest text-cyan-300">/ 100</span>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Cloud Efficiency Score
            </p>
            <p className="text-[11px] font-mono text-slate-300 mt-1">{efficiencyScore.formula}</p>
            <p className="text-[10px] text-slate-500 mt-1">{efficiencyScore.disclaimer}</p>
          </div>
        </div>

        <div className="lg:col-span-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {efficiencyScore.components.map((c) => (
            <div key={c.label} className="cw-panel p-3 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">{c.label}</span>
                <span className="font-mono text-slate-500">{c.weightPct}%</span>
              </div>
              <p className="text-xl font-bold font-mono text-white">{c.score}/100</p>
              <p className="text-[10px] text-slate-400 leading-snug">{c.explanation}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Evidence-Backed Insights */}
      <section className="space-y-3">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          Calculation-Backed Insights
        </h3>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {insights.map((ins) => (
            <article
              key={ins.id}
              className={`cw-card p-4 space-y-2 border ${
                ins.impact === "positive"
                  ? "border-emerald-500/30"
                  : ins.impact === "warning"
                    ? "border-amber-500/35"
                    : "border-slate-700/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="cw-badge bg-slate-800 text-slate-300 uppercase text-[10px]">
                  {ins.category}
                </span>
                {ins.impact === "positive" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : ins.impact === "warning" ? (
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                ) : (
                  <Info className="h-4 w-4 text-cyan-400" />
                )}
              </div>
              <h4 className="text-sm font-bold text-white">{ins.title}</h4>
              <p className="text-xs text-slate-300 leading-relaxed">{ins.body}</p>
              <p className="text-[10px] font-mono text-cyan-300/90 border-t border-slate-800 pt-2">
                Trace: {ins.evidence}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Cloud Waste Radar */}
      <section className="cw-card p-6 space-y-4">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Radar className="h-4 w-4 text-amber-400" />
            Cloud Waste Radar
          </h3>
          <p className="text-xs text-slate-400">
            Detects excess provisioned capacity, low utilisation, unoptimised commitments, and cost-model mismatches.
          </p>
        </div>
        {wasteFindings.length === 0 ? (
          <p className="text-xs text-emerald-300">
            No major waste patterns detected for this workload profile.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {wasteFindings.map((w) => (
              <div
                key={w.id}
                className={`rounded-xl border p-4 space-y-1.5 ${
                  w.severity === "high"
                    ? "border-rose-500/40 bg-rose-950/20"
                    : "border-amber-500/35 bg-amber-950/15"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="cw-badge bg-slate-900/80 text-slate-200">{w.category}</span>
                  {w.potentialMonthlySavingsInr !== null && (
                    <span className="text-xs font-mono font-bold text-emerald-300">
                      Save ~{formatINR(w.potentialMonthlySavingsInr)}/mo
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-white">{w.title}</p>
                <p className="text-xs text-slate-300">{w.detail}</p>
                <p className="text-[10px] font-mono text-slate-400">Evidence: {w.evidence}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Risk & Resilience Assessment */}
      <section className="cw-card p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              Risk &amp; Resilience Assessment
            </h3>
            <p className="text-xs text-slate-400">
              Transparent rule-based evaluation — does not claim formal security or compliance certification.
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {risks.map((r) => (
            <div key={r.category} className="cw-panel p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{r.category}</span>
                <span
                  className={`cw-badge uppercase font-mono ${
                    r.level === "high"
                      ? "bg-rose-500/20 text-rose-300"
                      : r.level === "medium"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {r.level} · {r.score}/10
                </span>
              </div>
              <p className="text-xs text-slate-300">{r.explanation}</p>
              <p className="text-[11px] text-cyan-300/90">
                <strong>Mitigation:</strong> {r.mitigation}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Decision Evidence Ledger + Timeline */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 cw-card p-5 space-y-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-violet-400" />
            Decision Evidence Ledger (Audit Snapshot)
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 text-xs font-mono">
            <div className="cw-panel p-2.5">
              <span className="text-slate-400 block text-[10px]">Evidence ID</span>
              <span className="text-violet-300 font-bold">{evidenceLedger.evidenceId}</span>
            </div>
            <div className="cw-panel p-2.5">
              <span className="text-slate-400 block text-[10px]">Rate Card Version</span>
              <span className="text-cyan-300 font-bold">{evidenceLedger.rateCardVersion}</span>
            </div>
            <div className="cw-panel p-2.5">
              <span className="text-slate-400 block text-[10px]">Input Completeness</span>
              <span className="text-emerald-300 font-bold">{evidenceLedger.evidenceCompletenessPct}%</span>
            </div>
            <div className="cw-panel p-2.5">
              <span className="text-slate-400 block text-[10px]">Timestamp</span>
              <span className="text-slate-200">{new Date(evidenceLedger.timestamp).toLocaleString("en-IN")}</span>
            </div>
          </div>
          <ul className="text-[11px] text-slate-400 space-y-1 list-disc list-inside pt-1">
            {evidenceLedger.decisionReasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-5 cw-card p-5 space-y-3">
          <h3 className="text-base font-bold text-white">CloudWise Decision Timeline</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {timelineEvents.map((ev, i) => (
              <div key={`${ev.time}-${i}`} className="cw-panel p-2.5 text-xs">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span className="text-cyan-300 font-semibold">{ev.action}</span>
                  <span>{ev.time}</span>
                </div>
                <p className="text-slate-300 mt-0.5 text-[11px]">{ev.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
