"use client";

import { CheckCircle2, Info, Layers, ShieldAlert, Sparkles } from "lucide-react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { FullAnalysisResult } from "@/lib/types";

interface AdvisorPanelProps {
  analysis: FullAnalysisResult;
}

export default function AdvisorPanel({ analysis }: AdvisorPanelProps) {
  const { serviceAdvice, deploymentAdvice, decisionDNA, stabilityTests } = analysis;

  return (
    <div className="space-y-6">
      <div>
        <span className="cw-badge bg-violet-500/15 text-violet-300 border border-violet-500/30 mb-2">
          <Layers className="h-3 w-3" />
          Modules C &amp; D · Rule-Based Service &amp; Deployment Advisors
        </span>
        <h2 className="text-2xl font-bold text-white">Cloud Service &amp; Deployment Model Advisor</h2>
        <p className="text-sm text-slate-400 mt-1">
          Transparent weighted decision engine — every score traces directly to your inputs. Not a black-box ML claim.
        </p>
      </div>

      {/* Primary Recommendations */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Service Model Recommendation */}
        <section className="cw-card p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-cyan-300">
                Recommended Service Model
              </p>
              <h3 className="text-2xl font-extrabold text-white mt-1">{serviceAdvice.label}</h3>
              <p className="text-[11px] text-slate-400 mt-1">{serviceAdvice.engineType}</p>
            </div>
            <div className="text-center rounded-2xl border border-cyan-400/40 bg-cyan-500/10 px-4 py-2 shrink-0">
              <p className="text-2xl font-bold font-mono text-cyan-300">
                {serviceAdvice.suitabilityScore}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-slate-300">/ 100 Fit</p>
            </div>
          </div>

          {/* Score Bars */}
          <div className="space-y-2.5">
            {serviceAdvice.scores.map((sc) => {
              const isWinner = sc.key === serviceAdvice.recommended;
              return (
                <div key={sc.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={isWinner ? "font-bold text-cyan-300" : "text-slate-300"}>
                      {sc.label}
                    </span>
                    <span className="font-mono text-slate-200">{sc.score}/100</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-navy-950 border border-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isWinner
                          ? "bg-gradient-to-r from-blue-500 to-cyan-400"
                          : "bg-slate-600/80"
                      }`}
                      style={{ width: `${sc.score}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Why this recommendation? */}
          <div className="cw-panel p-4 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              Why This Recommendation?
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {serviceAdvice.reasons.map((r) => (
                <li key={r} className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3 space-y-1.5">
              <p className="font-semibold text-emerald-300">Advantages</p>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                {serviceAdvice.advantages.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 p-3 space-y-1.5">
              <p className="font-semibold text-amber-300">Disadvantages / Trade-offs</p>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                {serviceAdvice.disadvantages.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-semibold text-slate-200">Rejected Alternatives</p>
            {serviceAdvice.rejectedAlternatives.map((alt) => (
              <div
                key={alt.model}
                className="rounded-lg border border-slate-800 bg-obsidian/60 px-3 py-2 text-slate-400"
              >
                <strong className="text-slate-200 uppercase">{alt.model}:</strong> {alt.reason}
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-3 text-[11px] text-slate-400">
            <strong className="text-slate-300">When another model fits better:</strong>{" "}
            {serviceAdvice.switchConditions.join(" ")}
          </div>
        </section>

        {/* Deployment Model Recommendation */}
        <section className="cw-card p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-violet-300">
                Recommended Deployment Model
              </p>
              <h3 className="text-2xl font-extrabold text-white mt-1">{deploymentAdvice.label}</h3>
              <p className="text-[11px] text-slate-400 mt-1">{deploymentAdvice.engineType}</p>
            </div>
            <div className="text-center rounded-2xl border border-violet-400/40 bg-violet-500/10 px-4 py-2 shrink-0">
              <p className="text-2xl font-bold font-mono text-violet-300">
                {deploymentAdvice.suitabilityScore}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-slate-300">/ 100 Fit</p>
            </div>
          </div>

          <div className="space-y-2.5">
            {deploymentAdvice.scores.map((sc) => {
              const isWinner = sc.key === deploymentAdvice.recommended;
              return (
                <div key={sc.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={isWinner ? "font-bold text-violet-300" : "text-slate-300"}>
                      {sc.label}
                    </span>
                    <span className="font-mono text-slate-200">{sc.score}/100</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-navy-950 border border-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isWinner
                          ? "bg-gradient-to-r from-violet-500 to-cyan-400"
                          : "bg-slate-600/80"
                      }`}
                      style={{ width: `${sc.score}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="cw-panel p-4 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">
              Deployment Rationale
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {deploymentAdvice.reasons.map((r) => (
                <li key={r} className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-violet-400 shrink-0 mt-0.5" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {deploymentAdvice.tradeOffs.map((t) => {
              const active = t.model === deploymentAdvice.recommended;
              return (
                <div
                  key={t.model}
                  className={`rounded-xl border p-3 text-[11px] space-y-1 ${
                    active
                      ? "border-violet-400/50 bg-violet-500/10"
                      : "border-slate-800 bg-obsidian/50"
                  }`}
                >
                  <p className="font-bold text-white flex items-center justify-between">
                    {t.label}
                    {active && <span className="text-[10px] text-violet-300">Selected</span>}
                  </p>
                  <p className="text-slate-400">{t.fitSummary}</p>
                  <p className="text-emerald-300/90">+ {t.pros[0]}</p>
                  <p className="text-amber-300/90">− {t.cons[0]}</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Cloud Decision DNA + Factor Weight Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 cw-card p-6 space-y-3">
          <div>
            <h3 className="text-base font-bold text-white">Cloud Decision DNA</h3>
            <p className="text-xs text-slate-400">
              Six-axis workload signature driving the recommendation engine.
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={decisionDNA.axes}>
                <PolarGrid stroke="#1E293B" />
                <PolarAngleAxis dataKey="metric" stroke="#94A3B8" fontSize={11} />
                <PolarRadiusAxis domain={[0, 100]} stroke="#334155" fontSize={9} />
                <Radar
                  name="Workload DNA"
                  dataKey="score"
                  stroke="#22D3EE"
                  fill="#22D3EE"
                  fillOpacity={0.25}
                  strokeWidth={2}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0B1324",
                    borderColor: "#334155",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{decisionDNA.summary}</p>
        </div>

        {/* Transparent Factor Table */}
        <div className="lg:col-span-7 cw-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-base font-bold text-white">Weighted Factor Audit Matrix</h3>
              <p className="text-xs text-slate-400">
                Exact rule points assigned to IaaS, PaaS, and SaaS (total possible = 100 pts).
              </p>
            </div>
            <span className="cw-badge bg-slate-800 text-slate-300">
              <Info className="h-3 w-3" /> 100% Auditable
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-3">Factor</th>
                  <th className="py-2 px-2 text-right">IaaS</th>
                  <th className="py-2 px-2 text-right">PaaS</th>
                  <th className="py-2 px-2 text-right">SaaS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(serviceAdvice.scores.find((s) => s.key === "iaas")?.factors ?? []).map((_, idx) => {
                  const iaasF = serviceAdvice.scores.find((s) => s.key === "iaas")!.factors[idx];
                  const paasF = serviceAdvice.scores.find((s) => s.key === "paas")!.factors[idx];
                  const saasF = serviceAdvice.scores.find((s) => s.key === "saas")!.factors[idx];
                  return (
                    <tr key={iaasF.factor} className="hover:bg-navy-800/40">
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-slate-200">{iaasF.factor}</p>
                        <p className="text-[11px] text-slate-500">{iaasF.impact}</p>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-cyan-300">+{iaasF.points}</td>
                      <td className="py-2.5 px-2 text-right font-mono text-blue-300">+{paasF.points}</td>
                      <td className="py-2.5 px-2 text-right font-mono text-violet-300">+{saasF.points}</td>
                    </tr>
                  );
                })}
                <tr className="bg-navy-950/70 font-bold">
                  <td className="py-2.5 pr-3 text-white">Total Normalized Fit Score</td>
                  <td className="py-2.5 px-2 text-right font-mono text-cyan-300">
                    {serviceAdvice.scores.find((s) => s.key === "iaas")?.score}/100
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-blue-300">
                    {serviceAdvice.scores.find((s) => s.key === "paas")?.score}/100
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-violet-300">
                    {serviceAdvice.scores.find((s) => s.key === "saas")?.score}/100
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recommendation Stability Test */}
      <div className="cw-card p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            Recommendation Stability Test (One-Parameter Sensitivity)
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Shows exactly which input changes would flip your recommended service or deployment model.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {stabilityTests.map((t) => {
            const flipped = t.fromService !== t.toService || t.fromDeployment !== t.toDeployment;
            return (
              <div
                key={t.parameter}
                className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                  flipped
                    ? "border-amber-500/40 bg-amber-950/20"
                    : "border-slate-800 bg-navy-950/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-white">{t.parameter}</p>
                  <span
                    className={`cw-badge ${
                      flipped
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {flipped ? "Flips" : "Stable"}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-400">
                  {t.baselineValue} → {t.flippedValue}
                </p>
                <p className="text-[11px] text-slate-300">{t.impactNote}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
