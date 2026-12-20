"use client";

import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatINR, formatPercent } from "@/lib/format";
import type { CostModelKey, FullAnalysisResult } from "@/lib/types";

interface CostEngineViewProps {
  analysis: FullAnalysisResult;
}

export default function CostEngineView({ analysis }: CostEngineViewProps) {
  const { cost } = analysis;
  const [expandedTrace, setExpandedTrace] = useState<CostModelKey | null>(
    cost.cheapestFeasibleKey
  );

  const chartData = cost.models.map((m) => ({
    name: m.shortName,
    ComputeOrFixed: Math.round(m.computeCostMonthly + m.amortisationMonthly + m.upkeepMonthly),
    Storage: Math.round(m.storageCostMonthly),
    DataTransfer: Math.round(m.transferCostMonthly),
    feasible: m.feasible,
  }));

  const sortedRanking = [...cost.models].sort((a, b) => {
    if (a.feasible !== b.feasible) return a.feasible ? -1 : 1;
    return a.totalMonthlyCost - b.totalMonthlyCost;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="cw-badge bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 mb-2">
            <BarChart3 className="h-3 w-3" />
            Module E · Five-Way Cloud Cost Intelligence Engine
          </span>
          <h2 className="text-2xl font-bold text-white">Five-Model Cost Comparison</h2>
          <p className="text-sm text-slate-400 mt-1">
            Official ABES Cloud rate card · 720 hrs/month ·{" "}
            {(cost.targetUtilisationUsed * 100).toFixed(0)}% target utilisation
            {cost.isExperimentalUtilisation ? " (Experimental Override)" : ""} · Shared storage &amp; egress counted once per model.
          </p>
        </div>

        <div className="cw-panel px-4 py-2 text-xs font-mono text-slate-300 flex items-center gap-4">
          <span>
            Storage: <strong className="text-cyan-300">{formatINR(cost.sharedCosts.storageCostMonthly)}</strong>
          </span>
          <span>
            Egress: <strong className="text-violet-300">{formatINR(cost.sharedCosts.transferCostMonthly)}</strong>
          </span>
          <span>
            Shared Total: <strong className="text-white">{formatINR(cost.sharedCosts.totalSharedMonthly)}</strong>
          </span>
        </div>
      </div>

      {/* Budget Guardrail Banner */}
      <div
        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          cost.budgetGuardrail.status === "over_budget"
            ? "border-rose-500/40 bg-rose-950/30"
            : cost.budgetGuardrail.status === "partial_feasible"
              ? "border-amber-500/40 bg-amber-950/25"
              : cost.budgetGuardrail.status === "within_budget"
                ? "border-emerald-500/35 bg-emerald-950/25"
                : "border-slate-700/50 bg-navy-900/70"
        }`}
      >
        <div className="flex items-start gap-3">
          {cost.budgetGuardrail.status === "within_budget" ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : cost.budgetGuardrail.status === "no_budget" ? (
            <Wallet className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                cost.budgetGuardrail.status === "over_budget" ? "text-rose-400" : "text-amber-400"
              }`}
            />
          )}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white">
              Budget Guardrail ·{" "}
              {cost.budgetGuardrail.budgetInr
                ? formatINR(cost.budgetGuardrail.budgetInr) + "/month"
                : "Unset"}
            </p>
            <p className="text-xs text-slate-300 mt-0.5">{cost.budgetGuardrail.explanation}</p>
          </div>
        </div>
        {cost.budgetGuardrail.overrunAmount !== null && cost.budgetGuardrail.overrunAmount > 0 && (
          <span className="cw-badge bg-rose-500/20 text-rose-200 font-mono shrink-0">
            Overrun: +{formatINR(cost.budgetGuardrail.overrunAmount)}/mo
          </span>
        )}
      </div>

      {/* Stacked Cost Breakdown Chart + Ranking */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 cw-card p-5 space-y-3">
          <div>
            <h3 className="text-base font-bold text-white">
              Monthly Cost Breakdown (Compute / Fixed + Storage + Data Transfer)
            </h3>
            <p className="text-xs text-slate-400">
              All five official pricing alternatives displayed side by side in INR (₹/month).
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={11}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  formatter={(value: number) => formatINR(value)}
                  contentStyle={{
                    backgroundColor: "#0B1324",
                    borderColor: "#334155",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  dataKey="ComputeOrFixed"
                  name="Compute / Subscription / Amort.+Upkeep"
                  stackId="a"
                  fill="#3B82F6"
                  radius={[0, 0, 0, 0]}
                />
                <Bar dataKey="Storage" name="Storage (₹2/GB)" stackId="a" fill="#22D3EE" />
                <Bar
                  dataKey="DataTransfer"
                  name="Data Transfer (₹5/GB)"
                  stackId="a"
                  fill="#8B5CF6"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Ranking */}
        <div className="lg:col-span-4 cw-card p-5 space-y-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-cyan-400" />
            Feasibility &amp; Cost Ranking
          </h3>
          <div className="space-y-2.5">
            {sortedRanking.map((m, idx) => (
              <div
                key={m.key}
                className={`rounded-xl border p-3 ${
                  !m.feasible
                    ? "border-rose-500/35 bg-rose-950/20"
                    : idx === 0
                      ? "border-emerald-500/40 bg-emerald-950/20"
                      : "border-slate-800 bg-navy-950/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono text-slate-400 mr-1.5">
                      #{idx + 1}
                    </span>
                    <span className="text-sm font-bold text-white">{m.shortName}</span>
                  </div>
                  <span className="font-mono font-bold text-sm text-cyan-300 tabular-nums">
                    {formatINR(m.totalMonthlyCost)}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {m.tags.slice(0, 2).map((tag) => (
                    <span
                      key={tag}
                      className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                        tag === "Cheapest Feasible"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : tag === "Best Fit"
                            ? "bg-cyan-500/20 text-cyan-300"
                            : tag === "Exceeds Capacity"
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {tag}
                    </span>
                  ))}
                  {m.differenceFromCheapestFeasible > 0 && (
                    <span className="text-[10px] font-mono text-slate-400 ml-auto">
                      +{formatINR(m.differenceFromCheapestFeasible)} (
                      {formatPercent(m.percentageAboveCheapest)})
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Full Side-by-Side Comparison Table */}
      <div className="cw-card p-5 space-y-4">
        <h3 className="text-base font-bold text-white">Detailed Five-Way Comparison Table</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-700 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-4">Model</th>
                <th className="py-2.5 px-3 text-right">Instances</th>
                <th className="py-2.5 px-3 text-right">Compute / Fixed</th>
                <th className="py-2.5 px-3 text-right">Storage</th>
                <th className="py-2.5 px-3 text-right">Egress</th>
                <th className="py-2.5 px-3 text-right">Monthly Total</th>
                <th className="py-2.5 px-3 text-right">Annual</th>
                <th className="py-2.5 px-3 text-right">₹ / User / Mo</th>
                <th className="py-2.5 px-3 text-right">₹ / 1M Req</th>
                <th className="py-2.5 pl-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono">
              {cost.models.map((m) => (
                <tr key={m.key} className="hover:bg-navy-800/40">
                  <td className="py-3 pr-4 font-sans">
                    <p className="font-semibold text-white">{m.name}</p>
                    {m.feasibilityNote && (
                      <p className="text-[10px] text-amber-300/90 max-w-[260px] whitespace-normal mt-0.5">
                        {m.feasibilityNote}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-300">
                    {m.key === "saas"
                      ? "Unlimited"
                      : `${m.instanceCount}${m.vmTier ? ` (${m.vmTier})` : ""}`}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-200 tabular-nums">
                    {formatINR(m.computeCostMonthly + m.amortisationMonthly + m.upkeepMonthly)}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-300 tabular-nums">
                    {formatINR(m.storageCostMonthly)}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-300 tabular-nums">
                    {formatINR(m.transferCostMonthly)}
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-cyan-300 tabular-nums">
                    {formatINR(m.totalMonthlyCost)}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-300 tabular-nums">
                    {formatINR(m.annualCost)}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-300 tabular-nums">
                    {formatINR(m.costPerUserMonthly, true)}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-300 tabular-nums">
                    {m.costPerMillionRequests !== null ? formatINR(m.costPerMillionRequests, true) : "—"}
                  </td>
                  <td className="py-3 pl-3 font-sans">
                    {m.feasible ? (
                      <span className="cw-badge bg-emerald-500/15 text-emerald-300">Feasible</span>
                    ) : (
                      <span className="cw-badge bg-rose-500/20 text-rose-300">Cap Exceeded</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* IaaS VM Tier Comparison + Cloud Cost Autopsy */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 cw-card p-5 space-y-3">
          <h3 className="text-base font-bold text-white">IaaS VM Tier Sizing Matrix</h3>
          <p className="text-xs text-slate-400">
            All three VM sizes share ₹0.04/req/s/hr. Selector picks lowest compute, breaking ties by fewest instances.
          </p>
          <div className="space-y-2.5">
            {cost.vmTierOptions.map((vm) => (
              <div
                key={vm.tier}
                className={`rounded-xl border p-3.5 text-xs ${
                  vm.selected
                    ? "border-cyan-400/55 bg-cyan-500/10"
                    : "border-slate-800 bg-navy-950/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="font-bold text-white">
                    {vm.label}{" "}
                    <span className="font-normal text-slate-400">
                      ({vm.vcpu} vCPU · {vm.ramGb} GB · {vm.capacityRps} rps)
                    </span>
                  </p>
                  {vm.selected && (
                    <span className="cw-badge bg-cyan-500/20 text-cyan-300">Selected</span>
                  )}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-[11px]">
                  <div>
                    <span className="text-slate-400 block">Instances</span>
                    <span className="text-white font-semibold">{vm.requiredInstances}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">OD Compute</span>
                    <span className="text-blue-300">{formatINR(vm.onDemandMonthlyCompute)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Res. (40% off)</span>
                    <span className="text-emerald-300">{formatINR(vm.reservedMonthlyCompute)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Cloud Cost Autopsy */}
        <div className="lg:col-span-7 cw-card p-5 space-y-3">
          <h3 className="text-base font-bold text-white">Cloud Cost Autopsy</h3>
          <p className="text-xs text-slate-400">
            Exact rupee dissection identifying the #1 cost driver for each alternative.
          </p>
          <div className="space-y-3">
            {cost.costAutopsy.map((a) => (
              <div key={a.modelKey} className="cw-panel p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-white">{a.modelName}</span>
                  <span className="text-[11px] text-amber-300">
                    Biggest driver: <strong>{a.biggestDriver}</strong>
                  </span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-obsidian">
                  {a.segments.map((seg, i) => {
                    const colors = [
                      "bg-blue-500",
                      "bg-cyan-400",
                      "bg-violet-500",
                      "bg-emerald-400",
                      "bg-amber-400",
                    ];
                    return (
                      <div
                        key={seg.name}
                        className={`${colors[i % colors.length]} h-full`}
                        style={{ width: `${Math.max(seg.percentage, 1)}%` }}
                        title={`${seg.name}: ${formatINR(seg.amount)} (${seg.percentage}%)`}
                      />
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-mono text-slate-400">
                  {a.segments.map((seg) => (
                    <span key={seg.name}>
                      {seg.name}: <span className="text-slate-200">{formatINR(seg.amount)}</span> ({seg.percentage}%)
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Expandable Calculation Trace */}
      <div className="cw-card p-5 space-y-3">
        <div>
          <h3 className="text-base font-bold text-white">Calculation Trace (Evaluator Verification)</h3>
          <p className="text-xs text-slate-400">
            Expand any pricing model to verify the exact formula and substituted numbers used by the engine.
          </p>
        </div>
        <div className="space-y-2">
          {cost.models.map((m) => {
            const isOpen = expandedTrace === m.key;
            return (
              <div key={m.key} className="rounded-xl border border-slate-800 bg-navy-950/70 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedTrace(isOpen ? null : m.key)}
                  className="w-full flex items-center justify-between px-4 py-3 text-left text-xs hover:bg-navy-800/50 transition-colors"
                >
                  <span className="font-semibold text-white">
                    {m.name} — <span className="font-mono text-cyan-300">{formatINR(m.totalMonthlyCost, true)}/month</span>
                  </span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  )}
                </button>
                {isOpen && (
                  <div className="border-t border-slate-800 px-4 py-3 space-y-2 bg-obsidian/50">
                    {m.calculationTrace.map((step) => (
                      <div
                        key={step.label}
                        className="grid gap-1 sm:grid-cols-12 text-[11px] items-center border-b border-slate-800/60 pb-2 last:border-0 last:pb-0"
                      >
                        <span className="sm:col-span-3 font-medium text-slate-200">{step.label}</span>
                        <span className="sm:col-span-4 font-mono text-slate-400">{step.formula}</span>
                        <span className="sm:col-span-3 font-mono text-blue-300">{step.values}</span>
                        <span className="sm:col-span-2 font-mono font-bold text-cyan-300 sm:text-right">
                          {step.result}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
