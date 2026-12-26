"use client";

import { AlertCircle, CheckCircle2, Info, RotateCcw, Save, Sliders } from "lucide-react";
import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SYSTEM_PARAMS } from "@/lib/constants";
import { formatHour, formatINR } from "@/lib/format";
import { recalcTrafficStats, WORKLOAD_PRESETS } from "@/lib/presets";
import type {
  AppCategory,
  AvailabilityTier,
  Level3,
  OsRequirement,
  ResidencyRequirement,
  WorkloadInput,
} from "@/lib/types";
import { workloadSchema } from "@/lib/validation";

interface WorkloadStudioProps {
  workload: WorkloadInput;
  onChange: (next: WorkloadInput) => void;
  onSaveScenario: () => void;
  onRunNext: () => void;
}

export default function WorkloadStudio({
  workload,
  onChange,
  onSaveScenario,
  onRunNext,
}: WorkloadStudioProps) {
  const validation = useMemo(() => workloadSchema.safeParse(workload), [workload]);
  const fieldErrors = useMemo(() => {
    if (validation.success) return [] as string[];
    return validation.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`);
  }, [validation]);

  const activePreset = WORKLOAD_PRESETS.find((p) => p.id === workload.category);

  const chartData = useMemo(
    () => workload.hourlyTraffic.map((rps, hour) => ({ hour: formatHour(hour), rps })),
    [workload.hourlyTraffic]
  );

  const update = <K extends keyof WorkloadInput>(key: K, value: WorkloadInput[K]) => {
    onChange({ ...workload, [key]: value });
  };

  const updateHour = (hour: number, raw: string) => {
    const val = Math.max(0, Number(raw) || 0);
    const nextTraffic = [...workload.hourlyTraffic];
    nextTraffic[hour] = val;
    const stats = recalcTrafficStats(nextTraffic);
    onChange({
      ...workload,
      hourlyTraffic: nextTraffic,
      avgRps: stats.avgRps,
      peakRps: stats.peakRps,
    });
  };

  const scaleTraffic = (factor: number) => {
    const nextTraffic = workload.hourlyTraffic.map((v) =>
      Math.max(1, Math.round(v * factor))
    );
    const stats = recalcTrafficStats(nextTraffic);
    onChange({
      ...workload,
      hourlyTraffic: nextTraffic,
      avgRps: stats.avgRps,
      peakRps: stats.peakRps,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="cw-badge bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 mb-2">
            <Sliders className="h-3 w-3" />
            Module B · Workload Configuration Studio
          </span>
          <h2 className="text-2xl font-bold text-white">Configure Your Workload</h2>
          <p className="text-sm text-slate-400 mt-1">
            Select a documented preset or customize every parameter and hourly traffic value. All calculations update live.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onSaveScenario} className="cw-btn-secondary text-xs">
            <Save className="h-3.5 w-3.5 text-cyan-400" />
            Save Scenario
          </button>
          <button
            type="button"
            onClick={onRunNext}
            disabled={!validation.success}
            className="cw-btn-primary text-xs"
          >
            View Advisor &amp; Costs →
          </button>
        </div>
      </div>

      {/* Presets Row */}
      <div className="cw-card p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-semibold text-white">
            Workload Presets (each with exactly 24 documented hourly RPS values)
          </h3>
          <span className="text-[11px] text-amber-300">Illustrative baseline profiles</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {WORKLOAD_PRESETS.map((preset) => {
            const isSelected = workload.category === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange({ ...preset.workload })}
                className={`text-left rounded-xl border p-3 transition-all ${
                  isSelected
                    ? "border-cyan-400 bg-cyan-500/15"
                    : "border-slate-700/60 bg-navy-950/70 hover:border-blue-400/50"
                }`}
              >
                <p className="text-xs font-bold text-white">{preset.name}</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {preset.workload.users.toLocaleString("en-IN")} usr · peak {preset.workload.peakRps} rps
                </p>
              </button>
            );
          })}
        </div>
        {activePreset && (
          <p className="text-[11px] text-slate-400 flex items-start gap-2 pt-1">
            <Info className="h-3.5 w-3.5 text-cyan-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-200">{activePreset.name} traffic curve:</strong>{" "}
              {activePreset.trafficRationale}
            </span>
          </p>
        )}
      </div>

      {/* Validation Status */}
      {fieldErrors.length > 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-4 text-xs text-rose-200 space-y-1"
        >
          <p className="font-semibold flex items-center gap-2 text-rose-300">
            <AlertCircle className="h-4 w-4" />
            Please resolve {fieldErrors.length} validation issue(s):
          </p>
          <ul className="list-disc list-inside space-y-0.5">
            {fieldErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 px-4 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Workload configuration is valid (24 hourly traffic points verified).
        </div>
      )}

      {/* Main Config Form Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Identity & Scale */}
        <div className="lg:col-span-6 cw-card p-5 space-y-4">
          <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-2">
            Application Profile &amp; Scale
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="wl-name" className="cw-label">
                Application Name
              </label>
              <input
                id="wl-name"
                type="text"
                className="cw-input"
                value={workload.name}
                onChange={(e) => update("name", e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="wl-cat" className="cw-label">
                Application Category
              </label>
              <select
                id="wl-cat"
                className="cw-select"
                value={workload.category}
                onChange={(e) => update("category", e.target.value as AppCategory)}
              >
                <option value="college_erp">College ERP</option>
                <option value="food_delivery">Food Delivery Platform</option>
                <option value="ecommerce">E-commerce Application</option>
                <option value="elearning">Online Learning Platform</option>
                <option value="general_saas">General SaaS Application</option>
                <option value="custom">Custom Workload</option>
              </select>
            </div>

            <div>
              <label htmlFor="wl-avail" className="cw-label">
                Availability Target
              </label>
              <select
                id="wl-avail"
                className="cw-select"
                value={workload.availability}
                onChange={(e) => update("availability", e.target.value as AvailabilityTier)}
              >
                <option value="99.0">99.0% (Standard)</option>
                <option value="99.5">99.5% (Campus/Business)</option>
                <option value="99.9">99.9% (Production High)</option>
                <option value="99.99">99.99% (Mission Critical)</option>
              </select>
            </div>

            <div>
              <label htmlFor="wl-users" className="cw-label">
                Total Registered Users
              </label>
              <input
                id="wl-users"
                type="number"
                min={1}
                className="cw-input font-mono"
                value={workload.users}
                onChange={(e) => {
                  const users = Math.max(1, Number(e.target.value) || 1);
                  update("users", users);
                }}
              />
            </div>

            <div>
              <label htmlFor="wl-conc" className="cw-label">
                Expected Concurrent Users
              </label>
              <input
                id="wl-conc"
                type="number"
                min={0}
                className="cw-input font-mono"
                value={workload.concurrentUsers}
                onChange={(e) => update("concurrentUsers", Math.max(0, Number(e.target.value) || 0))}
              />
            </div>

            <div>
              <label htmlFor="wl-avg-rps" className="cw-label">
                Average RPS (from curve)
              </label>
              <input
                id="wl-avg-rps"
                type="number"
                step="0.1"
                min={0.1}
                className="cw-input font-mono"
                value={workload.avgRps}
                onChange={(e) => update("avgRps", Math.max(0.1, Number(e.target.value) || 0.1))}
              />
            </div>

            <div>
              <label htmlFor="wl-peak-rps" className="cw-label">
                Peak RPS (from curve)
              </label>
              <input
                id="wl-peak-rps"
                type="number"
                step="0.1"
                min={0.1}
                className="cw-input font-mono"
                value={workload.peakRps}
                onChange={(e) => update("peakRps", Math.max(0.1, Number(e.target.value) || 0.1))}
              />
            </div>

            <div>
              <label htmlFor="wl-storage" className="cw-label">
                Monthly Storage (GB · ₹2/GB)
              </label>
              <input
                id="wl-storage"
                type="number"
                min={0}
                className="cw-input font-mono"
                value={workload.storageGb}
                onChange={(e) => update("storageGb", Math.max(0, Number(e.target.value) || 0))}
              />
            </div>

            <div>
              <label htmlFor="wl-egress" className="cw-label">
                Outbound Transfer (GB · ₹5/GB)
              </label>
              <input
                id="wl-egress"
                type="number"
                min={0}
                className="cw-input font-mono"
                value={workload.outboundTransferGb}
                onChange={(e) =>
                  update("outboundTransferGb", Math.max(0, Number(e.target.value) || 0))
                }
              />
            </div>

            <div>
              <label htmlFor="wl-budget" className="cw-label">
                Monthly Budget Guardrail (₹, optional)
              </label>
              <input
                id="wl-budget"
                type="number"
                min={0}
                placeholder="No limit"
                className="cw-input font-mono"
                value={workload.monthlyBudgetInr ?? ""}
                onChange={(e) =>
                  update(
                    "monthlyBudgetInr",
                    e.target.value === "" ? null : Math.max(0, Number(e.target.value) || 0)
                  )
                }
              />
            </div>

            <div>
              <label htmlFor="wl-growth" className="cw-label">
                Expected Monthly Growth (%)
              </label>
              <input
                id="wl-growth"
                type="number"
                min={-50}
                max={200}
                className="cw-input font-mono"
                value={workload.monthlyGrowthRatePct}
                onChange={(e) => update("monthlyGrowthRatePct", Number(e.target.value) || 0)}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="wl-desc" className="cw-label">
                Workload Description
              </label>
              <textarea
                id="wl-desc"
                rows={2}
                className="cw-input"
                value={workload.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="Describe core workflows, compliance needs, or peak events..."
              />
            </div>
          </div>
        </div>

        {/* Governance, Control & Operations */}
        <div className="lg:col-span-6 cw-card p-5 space-y-4">
          <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-2">
            Governance, Control &amp; Operations
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="wl-os" className="cw-label">
                OS / Runtime Requirement
              </label>
              <select
                id="wl-os"
                className="cw-select"
                value={workload.osRequirement}
                onChange={(e) => update("osRequirement", e.target.value as OsRequirement)}
              >
                <option value="managed_none">None (Managed / Turnkey)</option>
                <option value="standard_linux">Standard Linux Runtime</option>
                <option value="custom_os_kernel">Custom OS / Kernel Access</option>
              </select>
            </div>

            <div>
              <label htmlFor="wl-sens" className="cw-label">
                Data Sensitivity
              </label>
              <select
                id="wl-sens"
                className="cw-select"
                value={workload.dataSensitivity}
                onChange={(e) => update("dataSensitivity", e.target.value as Level3)}
              >
                <option value="low">Low (Public/Non-sensitive)</option>
                <option value="medium">Medium (Internal Business)</option>
                <option value="high">High (PII / Payments / Academic)</option>
              </select>
            </div>

            <div>
              <label htmlFor="wl-res" className="cw-label">
                Data Residency Requirement
              </label>
              <select
                id="wl-res"
                className="cw-select"
                value={workload.dataResidency}
                onChange={(e) => update("dataResidency", e.target.value as ResidencyRequirement)}
              >
                <option value="none">None (Flexible Region)</option>
                <option value="regional">Regional Pinning</option>
                <option value="strict_on_soil">Strict On-Soil / Isolated</option>
              </select>
            </div>

            <div>
              <label htmlFor="wl-ctrl" className="cw-label">
                Control Requirement
              </label>
              <select
                id="wl-ctrl"
                className="cw-select"
                value={workload.controlRequirement}
                onChange={(e) => update("controlRequirement", e.target.value as Level3)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High (Full Infra Control)</option>
              </select>
            </div>

            <div>
              <label htmlFor="wl-cust" className="cw-label">
                Customisation Requirement
              </label>
              <select
                id="wl-cust"
                className="cw-select"
                value={workload.customisationRequirement}
                onChange={(e) => update("customisationRequirement", e.target.value as Level3)}
              >
                <option value="low">Low (Standard Workflows)</option>
                <option value="medium">Medium (Configurable App)</option>
                <option value="high">High (Bespoke Logic/Stack)</option>
              </select>
            </div>

            <div>
              <label htmlFor="wl-ops" className="cw-label">
                Operational Complexity Preference
              </label>
              <select
                id="wl-ops"
                className="cw-select"
                value={workload.operationalComplexityPreference}
                onChange={(e) =>
                  update(
                    "operationalComplexityPreference",
                    e.target.value as WorkloadInput["operationalComplexityPreference"]
                  )
                }
              >
                <option value="minimal">Minimal (Zero-Ops Preferred)</option>
                <option value="balanced">Balanced (Managed Runtime)</option>
                <option value="full_control">Full Control (Dedicated DevOps)</option>
              </select>
            </div>

            <div>
              <label htmlFor="wl-maint" className="cw-label">
                Team Maintenance Capability
              </label>
              <select
                id="wl-maint"
                className="cw-select"
                value={workload.maintenanceCapability}
                onChange={(e) => update("maintenanceCapability", e.target.value as Level3)}
              >
                <option value="low">Low (Small / Student Team)</option>
                <option value="medium">Medium (Part-time Ops)</option>
                <option value="high">High (Dedicated SRE/DevOps)</option>
              </select>
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2.5 cursor-pointer rounded-lg border border-slate-700/60 bg-navy-950 px-3 py-2.5 w-full text-xs text-slate-200 hover:border-cyan-400/50">
                <input
                  id="wl-shared-cluster"
                  name="wl-shared-cluster"
                  type="checkbox"
                  checked={workload.sharedInstitutionCluster}
                  onChange={(e) => update("sharedInstitutionCluster", e.target.checked)}
                  className="h-4 w-4 accent-cyan-400"
                />
                <span>Shared Institutional Consortium (Community Cloud)</span>
              </label>
            </div>
          </div>

          {/* Disclosed Calculation Assumptions Summary */}
          <div className="cw-panel p-4 space-y-2 mt-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Active Calculation Assumptions (Pre-Estimate Disclosure)
            </h4>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300 font-mono">
              <span>Target Util: {(SYSTEM_PARAMS.targetUtilisation * 100).toFixed(0)}%</span>
              <span>Min Instances: {SYSTEM_PARAMS.minInstances}</span>
              <span>Scale-up Delay: {SYSTEM_PARAMS.scaleUpDelayHours} hr</span>
              <span>Month Length: {SYSTEM_PARAMS.monthlyHours} hrs</span>
              <span>Storage: {formatINR(workload.storageGb * 2)}/mo</span>
              <span>Egress: {formatINR(workload.outboundTransferGb * 5)}/mo</span>
            </div>
          </div>
        </div>
      </div>

      {/* 24-Hour Traffic Distribution Editor */}
      <div className="cw-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              24-Hour Traffic Distribution (Requests / Second)
            </h3>
            <p className="text-xs text-slate-400">
              Exactly 24 numeric values powering the elasticity simulator, SLA breach detection, and hybrid optimiser.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => scaleTraffic(0.75)} className="cw-btn-secondary py-1 px-2.5 text-[11px]">
              ×0.75
            </button>
            <button type="button" onClick={() => scaleTraffic(1.25)} className="cw-btn-secondary py-1 px-2.5 text-[11px]">
              +25%
            </button>
            <button type="button" onClick={() => scaleTraffic(2)} className="cw-btn-secondary py-1 px-2.5 text-[11px]">
              ×2 Spike
            </button>
            {activePreset && (
              <button
                type="button"
                onClick={() => onChange({ ...activePreset.workload })}
                className="cw-btn-secondary py-1 px-2.5 text-[11px]"
              >
                <RotateCcw className="h-3 w-3" /> Reset Preset
              </button>
            )}
          </div>
        </div>

        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="wlTrafficGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
              <XAxis dataKey="hour" stroke="#64748B" fontSize={10} interval={2} />
              <YAxis stroke="#64748B" fontSize={10} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0B1324",
                  borderColor: "#334155",
                  borderRadius: "10px",
                  fontSize: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="rps"
                name="Incoming req/s"
                stroke="#22D3EE"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#wlTrafficGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-2">
          {workload.hourlyTraffic.map((val, hour) => (
            <div key={hour} className="rounded-lg border border-slate-800 bg-navy-950 p-1.5">
              <label
                htmlFor={`hr-${hour}`}
                className="block text-[10px] font-mono text-slate-400 text-center"
              >
                {formatHour(hour)}
              </label>
              <input
                id={`hr-${hour}`}
                type="number"
                min={0}
                className="w-full bg-transparent text-center font-mono text-xs text-cyan-200 focus:outline-none focus:text-white"
                value={val}
                onChange={(e) => updateHour(hour, e.target.value)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
