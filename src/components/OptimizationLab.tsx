"use client";

import { AlertTriangle, FlaskConical, Scale, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SYSTEM_PARAMS } from "@/lib/constants";
import { runFullAnalysis } from "@/lib/engine";
import { formatINR, formatPercent } from "@/lib/format";
import type { ExperimentalOptions, FullAnalysisResult } from "@/lib/types";
import { useMemo, useState } from "react";

interface OptimizationLabProps {
  analysis: FullAnalysisResult;
  options: ExperimentalOptions;
  onChangeOptions: (next: ExperimentalOptions) => void;
}

export default function OptimizationLab({
  analysis,
  options,
  onChangeOptions,
}: OptimizationLabProps) {
  const { hybridOptimizer, breakEven, workload } = analysis;

  // What-If & Counterfactual Lab local sliders
  const [wiTrafficMult, setWiTrafficMult] = useState(1.25);
  const [wiUserMult, setWiUserMult] = useState(1);
  const [wiStorageMult, setWiStorageMult] = useState(1);
  const [wiEgressMult, setWiEgressMult] = useState(1);
  const [wiUtil, setWiUtil] = useState(0.7);
  const [wiStrictResidency, setWiStrictResidency] = useState(
    workload.dataResidency === "strict_on_soil"
  );

  const baselineAnalysis = useMemo(() => runFullAnalysis(workload, {}), [workload]);

  const whatIfAnalysis = useMemo(() => {
    const mutatedWorkload = {
      ...workload,
      users: Math.max(1, Math.round(workload.users * wiUserMult)),
      concurrentUsers: Math.min(
        Math.max(1, Math.round(workload.users * wiUserMult)),
        Math.round(workload.concurrentUsers * wiUserMult)
      ),
      peakRps: Number((workload.peakRps * wiTrafficMult).toFixed(1)),
      avgRps: Number((workload.avgRps * wiTrafficMult).toFixed(1)),
      storageGb: Math.round(workload.storageGb * wiStorageMult),
      outboundTransferGb: Math.round(workload.outboundTransferGb * wiEgressMult),
      dataResidency: wiStrictResidency ? ("strict_on_soil" as const) : workload.dataResidency,
      dataSensitivity: wiStrictResidency ? ("high" as const) : workload.dataSensitivity,
    };
    return runFullAnalysis(mutatedWorkload, {
      trafficMultiplier: wiTrafficMult,
      targetUtilisationOverride: wiUtil,
    });
  }, [workload, wiTrafficMult, wiUserMult, wiStorageMult, wiEgressMult, wiUtil, wiStrictResidency]);

  const baseCheapest = baselineAnalysis.cost.models.find(
    (m) => m.key === baselineAnalysis.cost.cheapestFeasibleKey
  )!;
  const wiCheapest = whatIfAnalysis.cost.models.find(
    (m) => m.key === whatIfAnalysis.cost.cheapestFeasibleKey
  )!;

  return (
    <div className="space-y-6">
      <div>
        <span className="cw-badge bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 mb-2">
          <Scale className="h-3 w-3" />
          Modules J, K &amp; M · Break-Even, Hybrid Optimiser &amp; What-If Lab
        </span>
        <h2 className="text-2xl font-bold text-white">Financial Optimisation &amp; Counterfactual Lab</h2>
        <p className="text-sm text-slate-400 mt-1">
          Evaluate mixed Reserved + On-Demand IaaS strategies, 36-month on-premise break-even, compound growth, and experimental What-If stress tests.
        </p>
      </div>

      {/* Module K: Hybrid Reserved + On-Demand Optimiser */}
      <section className="cw-card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-white">Hybrid Reserved + On-Demand IaaS Optimiser</h3>
            <p className="text-xs text-slate-400 mt-1">
              Tests every baseline Reserved count from 0 to {hybridOptimizer.peakInstances} ({hybridOptimizer.vmLabel}, billed full 720h at 40% discount) plus hourly On-Demand burst.
            </p>
          </div>
          <span className="cw-badge bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
            Best: {hybridOptimizer.bestStrategy.replace(/_/g, " ").toUpperCase()}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="cw-panel p-3.5">
            <p className="text-[11px] text-slate-400">Optimal Reserved Base</p>
            <p className="text-2xl font-bold font-mono text-cyan-300 mt-0.5">
              {hybridOptimizer.optimalReservedInstances}
              <span className="text-xs text-slate-400 font-normal"> / {hybridOptimizer.peakInstances} peak</span>
            </p>
          </div>
          <div className="cw-panel p-3.5">
            <p className="text-[11px] text-slate-400">Pure On-Demand Compute</p>
            <p className="text-lg font-bold font-mono text-slate-200 mt-0.5">
              {formatINR(hybridOptimizer.fullyOnDemandMonthlyCompute)}
            </p>
          </div>
          <div className="cw-panel p-3.5">
            <p className="text-[11px] text-slate-400">Pure Reserved (720h)</p>
            <p className="text-lg font-bold font-mono text-slate-200 mt-0.5">
              {formatINR(hybridOptimizer.fullyReservedMonthlyCompute)}
            </p>
          </div>
          <div className="cw-panel p-3.5 border-emerald-500/40 bg-emerald-950/20">
            <p className="text-[11px] text-emerald-300">Hybrid Optimal Compute</p>
            <p className="text-lg font-bold font-mono text-emerald-300 mt-0.5">
              {formatINR(hybridOptimizer.hybridMonthlyCompute)}
            </p>
            <p className="text-[10px] text-emerald-200/80">
              Saves {formatINR(hybridOptimizer.savingsVsOnDemand)} ({formatPercent(hybridOptimizer.savingsVsOnDemandPct)}) vs OD
            </p>
          </div>
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={hybridOptimizer.curve}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
              <XAxis
                dataKey="reservedInstances"
                stroke="#94A3B8"
                fontSize={11}
                tickFormatter={(v) => `${v} Res`}
              />
              <YAxis
                stroke="#94A3B8"
                fontSize={11}
                tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                formatter={(v: number) => formatINR(v)}
                contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", fontSize: "11px" }}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar dataKey="reservedMonthlyCost" name="Reserved 720h Base" stackId="h" fill="#22D3EE" />
              <Bar dataKey="onDemandMonthlyCompute" name="On-Demand Burst" stackId="h" fill="#3B82F6" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">{hybridOptimizer.explanation}</p>
      </section>

      {/* Module J: Break-Even Analysis */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Cloud vs On-Premise 36-Month Cumulative */}
        <section className="cw-card p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white">Cloud vs On-Premise (36-Month Cumulative)</h3>
              <p className="text-xs text-slate-400">
                Includes ₹2,40,000 upfront hardware + ₹3,000/mo upkeep + shared storage/egress.
              </p>
            </div>
          </div>

          {breakEven.cloudVsOnPremise.exceedsOnPremCapacity && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 p-3 text-[11px] text-rose-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{breakEven.cloudVsOnPremise.onPremLimitation}</span>
            </div>
          )}

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={breakEven.cloudVsOnPremise.cumulativeCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="month" stroke="#94A3B8" fontSize={10} tickFormatter={(m) => `M${m}`} />
                <YAxis stroke="#94A3B8" fontSize={10} tickFormatter={(v) => `₹${(v / 100000).toFixed(1)}L`} />
                <Tooltip formatter={(v: number) => formatINR(v)} contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", fontSize: "11px" }} />
                <Legend wrapperStyle={{ fontSize: "10px" }} />
                <Line type="monotone" dataKey="onPremCumulative" name="On-Premise (CapEx+Upkeep)" stroke="#F59E0B" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="onDemandIaasCumulative" name="On-Demand IaaS" stroke="#3B82F6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="reservedIaasCumulative" name="Reserved IaaS" stroke="#10B981" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="paasCumulative" name="PaaS" stroke="#8B5CF6" strokeWidth={1.8} strokeDasharray="4 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <p className="text-xs text-slate-300">{breakEven.cloudVsOnPremise.explanation}</p>
        </section>

        {/* SaaS vs IaaS User Break-Even */}
        <section className="cw-card p-5 space-y-3">
          <div>
            <h3 className="text-base font-bold text-white">SaaS vs IaaS / PaaS User Break-Even</h3>
            <p className="text-xs text-slate-400">
              Cross-over user count where ₹150/user/month matches fixed compute cost.
            </p>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={breakEven.saasVsIaaSUsers.curve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="users" stroke="#94A3B8" fontSize={10} />
                <YAxis stroke="#94A3B8" fontSize={10} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => formatINR(v)} contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", fontSize: "11px" }} />
                <Legend wrapperStyle={{ fontSize: "10px" }} />
                {breakEven.saasVsIaaSUsers.userBreakEvenCount && (
                  <ReferenceLine
                    x={breakEven.saasVsIaaSUsers.userBreakEvenCount}
                    stroke="#22D3EE"
                    strokeDasharray="4 4"
                    label={{ value: "Pivot", fill: "#22D3EE", fontSize: 10 }}
                  />
                )}
                <Line type="monotone" dataKey="saasMonthly" name="SaaS (₹150/usr)" stroke="#F43F5E" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="onDemandIaasMonthly" name="On-Demand IaaS" stroke="#3B82F6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="reservedIaasMonthly" name="Reserved IaaS" stroke="#10B981" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <p className="text-xs text-slate-300">{breakEven.saasVsIaaSUsers.explanation}</p>
        </section>
      </div>

      {/* Reserved Duty-Cycle & IaaS vs PaaS Summary Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="cw-card p-5 space-y-2">
          <h3 className="text-sm font-bold text-white">On-Demand vs Reserved Duty-Cycle Break-Even</h3>
          <p className="text-xs text-slate-300">{breakEven.onDemandVsReserved.explanation}</p>
          <div className="mt-2 h-3 w-full rounded-full bg-obsidian border border-slate-800 relative overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-cyan-400"
              style={{
                width: `${Math.min(100, (breakEven.onDemandVsReserved.currentAvgDutyCycleHours / 720) * 100)}%`,
              }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-amber-400"
              style={{ left: "60%" }}
              title="Break-even threshold: 432h / 720h (60%)"
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono text-slate-400">
            <span>0h</span>
            <span className="text-amber-300">Break-even: 432h (60%)</span>
            <span>720h</span>
          </div>
        </div>

        <div className="cw-card p-5 space-y-2">
          <h3 className="text-sm font-bold text-white">IaaS vs PaaS Unit Rate Parity</h3>
          <p className="text-xs text-slate-300">{breakEven.iaasVsPaaS.explanation}</p>
          <div className="grid grid-cols-2 gap-3 pt-1 font-mono text-xs">
            <div className="cw-panel p-2.5">
              <span className="text-slate-400 block text-[10px]">IaaS OD Unit Rate</span>
              <span className="text-cyan-300 font-bold">₹{breakEven.iaasVsPaaS.iaasCostPerRpsHour.toFixed(3)} / req/s·hr</span>
            </div>
            <div className="cw-panel p-2.5">
              <span className="text-slate-400 block text-[10px]">PaaS Unit Rate</span>
              <span className="text-violet-300 font-bold">₹{breakEven.iaasVsPaaS.paasInstanceCostPerRpsHour.toFixed(3)} / req/s·hr</span>
            </div>
          </div>
        </div>
      </div>

      {/* 12-Month Growth Forecast */}
      <section className="cw-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-cyan-400" />
              12-Month Compound Growth Cost Forecast ({breakEven.growthForecast.monthlyGrowthRatePct}%/month)
            </h3>
            <p className="text-xs text-slate-400">{breakEven.growthForecast.note}</p>
          </div>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={breakEven.growthForecast.points}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
              <XAxis dataKey="month" stroke="#94A3B8" fontSize={10} tickFormatter={(m) => `M+${m}`} />
              <YAxis stroke="#94A3B8" fontSize={10} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => formatINR(v)} contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", fontSize: "11px" }} />
              <Legend wrapperStyle={{ fontSize: "10px" }} />
              <Line type="monotone" dataKey="onDemandIaas" name="OD IaaS" stroke="#3B82F6" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="reservedIaas" name="Reserved IaaS" stroke="#10B981" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="paas" name="PaaS" stroke="#8B5CF6" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="onPremise" name="On-Premise (≤400 rps)" stroke="#F59E0B" strokeWidth={2} strokeDasharray="4 4" connectNulls={false} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Module M: What-If & Counterfactual Scenario Lab */}
      <section className="cw-card p-6 space-y-5 border-cyan-500/30">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="cw-badge bg-amber-500/15 text-amber-300 border border-amber-500/30 mb-1.5">
              <FlaskConical className="h-3 w-3" />
              Experimental What-If Sandbox (Does NOT mutate official baseline)
            </span>
            <h3 className="text-lg font-bold text-white">What-If &amp; Counterfactual Scenario Lab</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setWiTrafficMult(1);
                setWiUserMult(1);
                setWiStorageMult(1);
                setWiEgressMult(1);
                setWiUtil(SYSTEM_PARAMS.targetUtilisation);
                setWiStrictResidency(workload.dataResidency === "strict_on_soil");
              }}
              className="cw-btn-secondary py-1 px-2.5 text-[11px]"
            >
              Reset Baseline
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeOptions({
                  ...options,
                  trafficMultiplier: wiTrafficMult,
                  targetUtilisationOverride: wiUtil,
                })
              }
              className="cw-btn-primary py-1.5 px-3 text-[11px]"
            >
              Apply Stress Multiplier to Simulator
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          <label className="cw-panel p-3 space-y-1.5 block">
            <span className="flex justify-between text-slate-300">
              <span>Traffic Multiplier</span>
              <strong className="font-mono text-cyan-300">{wiTrafficMult.toFixed(2)}×</strong>
            </span>
            <input id="wi-traffic-mult" name="wi-traffic-mult" type="range" min={0.5} max={3} step={0.25} value={wiTrafficMult} onChange={(e) => setWiTrafficMult(Number(e.target.value))} className="w-full accent-cyan-400" />
          </label>

          <label className="cw-panel p-3 space-y-1.5 block">
            <span className="flex justify-between text-slate-300">
              <span>User Count Multiplier</span>
              <strong className="font-mono text-cyan-300">{wiUserMult.toFixed(2)}×</strong>
            </span>
            <input id="wi-user-mult" name="wi-user-mult" type="range" min={0.1} max={3} step={0.1} value={wiUserMult} onChange={(e) => setWiUserMult(Number(e.target.value))} className="w-full accent-cyan-400" />
          </label>

          <label className="cw-panel p-3 space-y-1.5 block">
            <span className="flex justify-between text-slate-300">
              <span>Storage Multiplier</span>
              <strong className="font-mono text-cyan-300">{wiStorageMult.toFixed(2)}×</strong>
            </span>
            <input id="wi-storage-mult" name="wi-storage-mult" type="range" min={0.5} max={4} step={0.25} value={wiStorageMult} onChange={(e) => setWiStorageMult(Number(e.target.value))} className="w-full accent-cyan-400" />
          </label>

          <label className="cw-panel p-3 space-y-1.5 block">
            <span className="flex justify-between text-slate-300">
              <span>Egress Multiplier</span>
              <strong className="font-mono text-cyan-300">{wiEgressMult.toFixed(2)}×</strong>
            </span>
            <input id="wi-egress-mult" name="wi-egress-mult" type="range" min={0.5} max={4} step={0.25} value={wiEgressMult} onChange={(e) => setWiEgressMult(Number(e.target.value))} className="w-full accent-cyan-400" />
          </label>

          <label className="cw-panel p-3 space-y-1.5 block">
            <span className="flex justify-between text-slate-300">
              <span>Experimental Target Util</span>
              <strong className="font-mono text-amber-300">{Math.round(wiUtil * 100)}%</strong>
            </span>
            <input id="wi-target-util" name="wi-target-util" type="range" min={0.4} max={0.95} step={0.05} value={wiUtil} onChange={(e) => setWiUtil(Number(e.target.value))} className="w-full accent-amber-400" />
          </label>

          <label className="cw-panel p-3 flex items-center gap-2.5 cursor-pointer text-slate-200">
            <input id="wi-strict-residency" name="wi-strict-residency" type="checkbox" checked={wiStrictResidency} onChange={(e) => setWiStrictResidency(e.target.checked)} className="h-4 w-4 accent-violet-400" />
            <span>Force Strict On-Soil Data Residency</span>
          </label>
        </div>

        {/* Baseline vs Counterfactual Impact Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                <th className="py-2 pr-3">Metric</th>
                <th className="py-2 px-3 text-right">Official Baseline</th>
                <th className="py-2 px-3 text-right">What-If Counterfactual</th>
                <th className="py-2 pl-3 text-right">Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono">
              <tr>
                <td className="py-2 pr-3 font-sans text-slate-300">Cheapest Feasible Monthly Cost</td>
                <td className="py-2 px-3 text-right">{formatINR(baseCheapest.totalMonthlyCost)}</td>
                <td className="py-2 px-3 text-right text-cyan-300 font-bold">{formatINR(wiCheapest.totalMonthlyCost)}</td>
                <td className="py-2 pl-3 text-right text-amber-300">
                  {formatINR(wiCheapest.totalMonthlyCost - baseCheapest.totalMonthlyCost)} (
                  {formatPercent(
                    baseCheapest.totalMonthlyCost > 0
                      ? ((wiCheapest.totalMonthlyCost - baseCheapest.totalMonthlyCost) / baseCheapest.totalMonthlyCost) * 100
                      : null,
                    1,
                    true
                  )}
                  )
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-sans text-slate-300">Recommended Service / Deployment</td>
                <td className="py-2 px-3 text-right uppercase">
                  {baselineAnalysis.serviceAdvice.recommended} / {baselineAnalysis.deploymentAdvice.recommended}
                </td>
                <td className="py-2 px-3 text-right uppercase text-violet-300 font-bold">
                  {whatIfAnalysis.serviceAdvice.recommended} / {whatIfAnalysis.deploymentAdvice.recommended}
                </td>
                <td className="py-2 pl-3 text-right font-sans text-slate-400">
                  {baselineAnalysis.serviceAdvice.recommended !== whatIfAnalysis.serviceAdvice.recommended ||
                  baselineAnalysis.deploymentAdvice.recommended !== whatIfAnalysis.deploymentAdvice.recommended
                    ? "Recommendation flipped"
                    : "Unchanged"}
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-sans text-slate-300">Peak Instances Required</td>
                <td className="py-2 px-3 text-right">{baselineAnalysis.simulation.peakRequiredInstances}</td>
                <td className="py-2 px-3 text-right text-cyan-300 font-bold">{whatIfAnalysis.simulation.peakRequiredInstances}</td>
                <td className="py-2 pl-3 text-right">
                  {whatIfAnalysis.simulation.peakRequiredInstances - baselineAnalysis.simulation.peakRequiredInstances >= 0 ? "+" : ""}
                  {whatIfAnalysis.simulation.peakRequiredInstances - baselineAnalysis.simulation.peakRequiredInstances}
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-3 font-sans text-slate-300">SLA Breach Hours (&gt;target util)</td>
                <td className="py-2 px-3 text-right">{baselineAnalysis.simulation.summary.targetSlaBreachHours} hrs</td>
                <td className="py-2 px-3 text-right text-amber-300 font-bold">{whatIfAnalysis.simulation.summary.targetSlaBreachHours} hrs</td>
                <td className="py-2 pl-3 text-right">
                  {whatIfAnalysis.simulation.summary.targetSlaBreachHours - baselineAnalysis.simulation.summary.targetSlaBreachHours >= 0 ? "+" : ""}
                  {whatIfAnalysis.simulation.summary.targetSlaBreachHours - baselineAnalysis.simulation.summary.targetSlaBreachHours} hrs
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
