"use client";

import { Activity, AlertTriangle, CheckCircle2, Clock, Info, TrendingDown } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatINR, formatPercent } from "@/lib/format";
import type { ExperimentalOptions, FullAnalysisResult } from "@/lib/types";

interface SimulationViewProps {
  analysis: FullAnalysisResult;
  options: ExperimentalOptions;
  onChangeOptions: (next: ExperimentalOptions) => void;
}

export default function SimulationView({
  analysis,
  options,
  onChangeOptions,
}: SimulationViewProps) {
  const { simulation } = analysis;
  const rows = simulation.rows;
  const breachRows = rows.filter((r) => r.targetSlaBreach);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="cw-badge bg-amber-500/15 text-amber-300 border border-amber-500/30 mb-2">
            <Activity className="h-3 w-3" />
            Module F · 24-Hour Elasticity &amp; Autoscaling Simulator
          </span>
          <h2 className="text-2xl font-bold text-white">24-Hour Scaling &amp; 1-Hour Delay Simulator</h2>
          <p className="text-sm text-slate-400 mt-1">
            Official constraints enforced: <strong>{(simulation.targetUtilisation * 100).toFixed(0)}% target util</strong> ·{" "}
            <strong>min {simulation.minInstances} instance</strong> ·{" "}
            <strong>{simulation.scaleUpDelayHours}-hour scale-up delay</strong>.
          </p>
        </div>

        {/* Simulation Platform & What-If Multiplier Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-700/70 bg-navy-950 p-1 text-xs">
            <button
              type="button"
              onClick={() => onChangeOptions({ ...options, simulationPlatform: "iaas" })}
              className={`rounded-md px-3 py-1 font-medium transition-colors ${
                simulation.platform === "iaas"
                  ? "bg-cyan-500/20 text-cyan-300"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              IaaS VM
            </button>
            <button
              type="button"
              onClick={() => onChangeOptions({ ...options, simulationPlatform: "paas" })}
              className={`rounded-md px-3 py-1 font-medium transition-colors ${
                simulation.platform === "paas"
                  ? "bg-cyan-500/20 text-cyan-300"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              PaaS (150 rps)
            </button>
          </div>

          <select
            id="sim-traffic-multiplier"
            name="sim-traffic-multiplier"
            aria-label="Traffic multiplier for simulation"
            className="cw-select w-auto py-1.5 text-xs"
            value={options.trafficMultiplier ?? 1}
            onChange={(e) =>
              onChangeOptions({ ...options, trafficMultiplier: Number(e.target.value) })
            }
          >
            <option value={1}>Baseline Traffic (1.0×)</option>
            <option value={1.25}>Growth Test (+25%)</option>
            <option value={1.5}>Surge Test (1.5×)</option>
            <option value={2}>Stress Test (2.0×)</option>
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="cw-card p-4">
          <p className="text-[11px] text-slate-400">Delayed Elastic Compute</p>
          <p className="text-xl font-bold font-mono text-cyan-300 mt-1 tabular-nums">
            {formatINR(simulation.summary.monthlyComputeDelayed)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            {simulation.summary.totalInstanceHoursDelayedDaily} inst-hr/day (×30)
          </p>
        </div>

        <div className="cw-card p-4">
          <p className="text-[11px] text-slate-400">Fixed Peak Compute</p>
          <p className="text-xl font-bold font-mono text-slate-200 mt-1 tabular-nums">
            {formatINR(simulation.summary.monthlyComputeFixed)}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            {simulation.peakRequiredInstances} inst held 24×7
          </p>
        </div>

        <div className="cw-card p-4">
          <p className="text-[11px] text-slate-400 flex items-center gap-1">
            <TrendingDown className="h-3 w-3 text-emerald-400" />
            Estimated Savings
          </p>
          <p className="text-xl font-bold font-mono text-emerald-300 mt-1 tabular-nums">
            {formatINR(simulation.summary.estimatedSavingsMonthly)}
          </p>
          <p className="text-[10px] text-emerald-300/80 mt-0.5">
            {formatPercent(simulation.summary.savingsPercentage)} vs fixed peak
          </p>
        </div>

        <div className="cw-card p-4">
          <p className="text-[11px] text-slate-400">Target SLA Breaches (&gt;70%)</p>
          <p
            className={`text-xl font-bold font-mono mt-1 ${
              simulation.summary.targetSlaBreachHours > 0 ? "text-amber-300" : "text-emerald-300"
            }`}
          >
            {simulation.summary.targetSlaBreachHours} hrs
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            {simulation.summary.hardOverloadHours} hard overload (&gt;100%)
          </p>
        </div>

        <div className="cw-card p-4">
          <p className="text-[11px] text-slate-400">Avg Utilisation</p>
          <p className="text-xl font-bold font-mono text-white mt-1">
            {simulation.summary.avgUtilisationPct}%
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            ↑ {simulation.summary.scaleUpEventCount} scale-up · ↓ {simulation.summary.scaleDownEventCount} down
          </p>
        </div>
      </div>

      {/* SLA Risk Radar */}
      <div
        className={`rounded-2xl border p-4 flex items-start gap-3 text-xs ${
          breachRows.length > 0
            ? "border-amber-500/40 bg-amber-950/20"
            : "border-emerald-500/35 bg-emerald-950/20"
        }`}
      >
        {breachRows.length > 0 ? (
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
        )}
        <div className="space-y-1">
          <p className="font-bold text-white">
            SLA Risk Radar — {breachRows.length > 0 ? `${breachRows.length} vulnerable hour(s) detected` : "No 1-hour lag breaches detected"}
          </p>
          <p className="text-slate-300">
            {breachRows.length > 0
              ? `Delayed provisioning cannot keep up at: ${breachRows
                  .map((r) => `${r.label} (${r.rawUtilisationPct.toFixed(0)}% util${r.hardOverload ? ", HARD OVERLOAD" : ""})`)
                  .join(", ")}. Pre-warming 1 hour before spikes eliminates these breaches.`
              : "Every hour stays within target capacity using the simulated 1-hour scale-up policy."}
          </p>
        </div>
      </div>

      {/* Charts Grid (All 7 visualisations!) */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Traffic Curve */}
        <div className="cw-card p-5 space-y-2">
          <h3 className="text-sm font-bold text-white">1. 24-Hour Traffic Curve (req/s)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rows}>
                <defs>
                  <linearGradient id="simTraffic" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.5} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="label" stroke="#64748B" fontSize={10} interval={2} />
                <YAxis stroke="#64748B" fontSize={10} />
                <Tooltip contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", fontSize: "11px" }} />
                <Area type="monotone" dataKey="incomingRps" name="Incoming req/s" stroke="#3B82F6" fill="url(#simTraffic)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Required vs Available vs Fixed Instances */}
        <div className="cw-card p-5 space-y-2">
          <h3 className="text-sm font-bold text-white">2. Required vs Available Instances (1h Delay)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="label" stroke="#64748B" fontSize={10} interval={2} />
                <YAxis stroke="#64748B" fontSize={10} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", fontSize: "11px" }} />
                <Legend wrapperStyle={{ fontSize: "10px" }} />
                <Line type="stepAfter" dataKey="requiredInstances" name="Required" stroke="#F59E0B" strokeWidth={2} dot={false} />
                <Line type="stepAfter" dataKey="availableInstances" name="Available (1h delay)" stroke="#22D3EE" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="fixedPeakInstances" name="Fixed Peak" stroke="#64748B" strokeDasharray="4 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Capacity vs Demand */}
        <div className="cw-card p-5 space-y-2">
          <h3 className="text-sm font-bold text-white">3. Provisioned Capacity vs Demand (req/s)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={rows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="label" stroke="#64748B" fontSize={10} interval={2} />
                <YAxis stroke="#64748B" fontSize={10} />
                <Tooltip contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", fontSize: "11px" }} />
                <Legend wrapperStyle={{ fontSize: "10px" }} />
                <Area type="stepAfter" dataKey="capacityRps" name="Raw Capacity" stroke="#10B981" fill="#10B981" fillOpacity={0.14} />
                <Line type="monotone" dataKey="incomingRps" name="Incoming Demand" stroke="#F43F5E" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Utilisation Chart */}
        <div className="cw-card p-5 space-y-2">
          <h3 className="text-sm font-bold text-white">4. Raw Utilisation % (70% Target Line)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="label" stroke="#64748B" fontSize={10} interval={2} />
                <YAxis stroke="#64748B" fontSize={10} />
                <Tooltip formatter={(v: number) => `${v}%`} contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", fontSize: "11px" }} />
                <ReferenceLine y={simulation.targetUtilisation * 100} stroke="#F59E0B" strokeDasharray="4 4" label={{ value: "70%", fill: "#F59E0B", fontSize: 10 }} />
                <ReferenceLine y={100} stroke="#F43F5E" strokeDasharray="3 3" />
                <Bar dataKey="rawUtilisationPct" name="Raw Utilisation %" radius={[4, 4, 0, 0]}>
                  {rows.map((r) => (
                    <Cell
                      key={r.hour}
                      fill={r.hardOverload ? "#F43F5E" : r.targetSlaBreach ? "#F59E0B" : "#22D3EE"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 5. Scaling Event Timeline & 6. SLA Breach Timeline */}
      <div className="cw-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Clock className="h-4 w-4 text-cyan-400" />
            5. Scaling Event &amp; 6. SLA Breach Timeline (Hours 00:00 – 23:00)
          </h3>
          <div className="flex flex-wrap gap-3 text-[10px]">
            <span className="flex items-center gap-1 text-emerald-300"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/70" />Healthy</span>
            <span className="flex items-center gap-1 text-amber-300"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500/80" />Target Breach (&gt;70%)</span>
            <span className="flex items-center gap-1 text-rose-300"><span className="h-2.5 w-2.5 rounded-sm bg-rose-500/90" />Hard Overload (&gt;100%)</span>
            <span className="flex items-center gap-1 text-cyan-300"><span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />Scale-Up Req</span>
          </div>
        </div>
        <div className="grid grid-cols-6 sm:grid-cols-12 lg:grid-cols-24 gap-1.5">
          {rows.map((r) => (
            <div
              key={r.hour}
              title={`${r.label}: ${r.incomingRps} req/s · Avail ${r.availableInstances}/${r.requiredInstances} · ${r.scalingAction}`}
              className={`rounded-lg border p-1.5 text-center text-[10px] font-mono ${
                r.hardOverload
                  ? "border-rose-500 bg-rose-500/25 text-rose-200"
                  : r.targetSlaBreach
                    ? "border-amber-500 bg-amber-500/20 text-amber-200"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              }`}
            >
              <div>{r.hour.toString().padStart(2, "0")}</div>
              <div className="text-[9px] font-bold mt-0.5">
                {r.scalingAction === "SCALE_UP_REQUESTED"
                  ? `+${r.scalingDelta}↑`
                  : r.scalingAction === "SCALE_DOWN"
                    ? `${r.scalingDelta}↓`
                    : r.scalingAction === "SCALE_UP_ARRIVED"
                      ? "●"
                      : "·"}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 7. Cumulative Cost Accumulation Chart */}
      <div className="cw-card p-5 space-y-2">
        <h3 className="text-sm font-bold text-white">
          7. Cumulative Daily Compute Cost Accumulation (Delayed vs Fixed Peak vs Ideal Zero-Delay)
        </h3>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
              <XAxis dataKey="label" stroke="#64748B" fontSize={10} interval={2} />
              <YAxis stroke="#64748B" fontSize={10} tickFormatter={(v) => `₹${v}`} />
              <Tooltip formatter={(v: number) => formatINR(v)} contentStyle={{ backgroundColor: "#0B1324", borderColor: "#334155", fontSize: "11px" }} />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Line type="monotone" dataKey="cumulativeCostFixed" name="Fixed Peak" stroke="#64748B" strokeDasharray="5 5" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="cumulativeCostDelayed" name="Elastic (1h Scale-Up Delay)" stroke="#22D3EE" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="cumulativeCostIdealZeroDelay" name="Ideal Zero-Delay (theoretical)" stroke="#8B5CF6" strokeWidth={1.8} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Policy Disclosure */}
      <div className="cw-panel p-4 text-[11px] text-slate-400 space-y-1.5">
        <p className="flex items-start gap-2">
          <Info className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-slate-200">Scale-Down Policy &amp; Disclaimer:</strong>{" "}
            {simulation.scaleDownPolicy} {simulation.disclaimer}
          </span>
        </p>
      </div>

      {/* Detailed 24-Hour Table */}
      <div className="cw-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">Hourly Simulation Audit Table ({simulation.platformLabel})</h3>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-xs font-mono text-left whitespace-nowrap">
            <thead className="sticky top-0 bg-navy-900 border-b border-slate-700 text-[10px] uppercase text-slate-400">
              <tr>
                <th className="py-2 pr-3">Hour</th>
                <th className="py-2 px-2 text-right">RPS</th>
                <th className="py-2 px-2 text-right">Req Inst</th>
                <th className="py-2 px-2 text-right">Avail Inst</th>
                <th className="py-2 px-2 text-right">Capacity</th>
                <th className="py-2 px-2 text-right">Raw Util %</th>
                <th className="py-2 px-2 text-right">Excess RPS</th>
                <th className="py-2 px-3">Scaling Event</th>
                <th className="py-2 px-3">SLA Status</th>
                <th className="py-2 pl-2 text-right">Hr Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((r) => (
                <tr key={r.hour} className={r.hardOverload ? "bg-rose-950/20" : r.targetSlaBreach ? "bg-amber-950/15" : "hover:bg-navy-800/30"}>
                  <td className="py-1.5 pr-3 text-slate-200">{r.label}</td>
                  <td className="py-1.5 px-2 text-right text-cyan-300">{r.incomingRps.toFixed(1)}</td>
                  <td className="py-1.5 px-2 text-right">{r.requiredInstances}</td>
                  <td className="py-1.5 px-2 text-right font-bold text-white">{r.availableInstances}</td>
                  <td className="py-1.5 px-2 text-right text-slate-400">{r.capacityRps}</td>
                  <td className="py-1.5 px-2 text-right">{r.rawUtilisationPct.toFixed(1)}%</td>
                  <td className="py-1.5 px-2 text-right text-slate-400">{r.excessCapacityRps.toFixed(0)}</td>
                  <td className="py-1.5 px-3 font-sans text-[11px] text-slate-300">
                    {r.scalingAction === "SCALE_UP_REQUESTED"
                      ? `Scale-up +${r.scalingDelta} (ready ${((r.hour + 1) % 24).toString().padStart(2, "0")}:00)`
                      : r.scalingAction === "SCALE_DOWN"
                        ? `Scale-down ${r.scalingDelta}`
                        : r.scalingAction === "SCALE_UP_ARRIVED"
                          ? "Added capacity live"
                          : "Hold"}
                  </td>
                  <td className="py-1.5 px-3 font-sans">
                    {r.hardOverload ? (
                      <span className="cw-badge bg-rose-500/20 text-rose-300">Hard Overload</span>
                    ) : r.targetSlaBreach ? (
                      <span className="cw-badge bg-amber-500/20 text-amber-300">Breach (&gt;70%)</span>
                    ) : (
                      <span className="cw-badge bg-emerald-500/15 text-emerald-300">OK</span>
                    )}
                  </td>
                  <td className="py-1.5 pl-2 text-right text-slate-200">{formatINR(r.hourlyCostDelayed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
