"use client";

import {
  Copy,
  Database,
  FolderKanban,
  GitCompareArrows,
  Pencil,
  Save,
  Share2,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { runFullAnalysis } from "@/lib/engine";
import { formatINR, formatPercent, getCostModelLabel, safePercentDelta } from "@/lib/format";
import type { SavedScenario } from "@/lib/types";

interface ScenariosViewProps {
  scenarios: SavedScenario[];
  storageMode: "postgres" | "local_fallback";
  onSaveCurrent: (name: string, description: string) => Promise<void>;
  onOpenScenario: (scenario: SavedScenario) => void;
  onDuplicateScenario: (scenario: SavedScenario) => Promise<void>;
  onRenameScenario: (id: string, name: string) => Promise<void>;
  onDeleteScenario: (id: string) => Promise<void>;
  onShareScenario: (id: string) => Promise<string | null>;
}

export default function ScenariosView({
  scenarios,
  storageMode,
  onSaveCurrent,
  onOpenScenario,
  onDuplicateScenario,
  onRenameScenario,
  onDeleteScenario,
  onShareScenario,
}: ScenariosViewProps) {
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [saving, setSaving] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const comparedAnalyses = useMemo(() => {
    const selected = scenarios.filter((s) => compareIds.includes(s.id));
    if (selected.length < 2) return [];
    return selected.map((sc) => ({
      scenario: sc,
      analysis: runFullAnalysis(sc.workload),
    }));
  }, [scenarios, compareIds]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) return;
    setSaving(true);
    try {
      await onSaveCurrent(newName.trim(), newDesc.trim());
      setNewName("");
      setNewDesc("");
    } finally {
      setSaving(false);
    }
  };

  const handleShare = async (id: string) => {
    const sharePath = await onShareScenario(id);
    if (sharePath) {
      const fullUrl =
        typeof window !== "undefined" ? `${window.location.origin}${sharePath}` : sharePath;
      try {
        await navigator.clipboard.writeText(fullUrl);
        setShareMsg(`Shareable read-only link copied: ${fullUrl}`);
      } catch {
        setShareMsg(`Shareable read-only link created: ${fullUrl}`);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="cw-badge bg-blue-500/15 text-blue-300 border border-blue-500/30 mb-2">
            <FolderKanban className="h-3 w-3" />
            Modules H &amp; I · Scenario Persistence &amp; Comparison
          </span>
          <h2 className="text-2xl font-bold text-white">Saved Scenarios &amp; Side-by-Side Comparison</h2>
          <p className="text-sm text-slate-400 mt-1">
            Save, duplicate, rename, delete, share read-only scenario URLs, and compare 2–3 scenarios side by side.
          </p>
        </div>

        <span
          className={`cw-badge border ${
            storageMode === "postgres"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-amber-500/40 bg-amber-500/10 text-amber-300"
          }`}
        >
          <Database className="h-3.5 w-3.5" />
          {storageMode === "postgres"
            ? "PostgreSQL Persistence Active"
            : "Local Fallback Storage (DATABASE_URL unset)"}
        </span>
      </div>

      {/* Save Current Scenario Form */}
      <form onSubmit={handleSave} className="cw-card p-5 grid gap-3 sm:grid-cols-12 items-end">
        <div className="sm:col-span-4">
          <label htmlFor="sc-name" className="cw-label">
            Scenario Name
          </label>
          <input
            id="sc-name"
            type="text"
            required
            minLength={2}
            placeholder="e.g., Campus ERP Peak Exam Week"
            className="cw-input"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
        </div>
        <div className="sm:col-span-5">
          <label htmlFor="sc-desc" className="cw-label">
            Notes (optional)
          </label>
          <input
            id="sc-desc"
            type="text"
            placeholder="Key assumptions or change rationale..."
            className="cw-input"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
        </div>
        <div className="sm:col-span-3">
          <button type="submit" disabled={saving || newName.trim().length < 2} className="cw-btn-primary w-full">
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Active Workload"}
          </button>
        </div>
      </form>

      {shareMsg && (
        <div className="rounded-xl border border-cyan-400/40 bg-cyan-950/30 px-4 py-3 text-xs text-cyan-200 flex items-center justify-between gap-2">
          <span className="truncate">{shareMsg}</span>
          <button type="button" onClick={() => setShareMsg(null)} className="text-slate-400 hover:text-white shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* Scenario Cards */}
      {scenarios.length === 0 ? (
        <div className="cw-card p-10 text-center space-y-2">
          <p className="text-base font-bold text-white">No saved scenarios yet</p>
          <p className="text-xs text-slate-400">
            Enter a name above to save your active workload configuration and unlock sharing and comparison.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {scenarios.map((sc) => {
            const isComparing = compareIds.includes(sc.id);
            const isEditing = editingId === sc.id;
            return (
              <div
                key={sc.id}
                className={`cw-card p-4 space-y-3 border ${
                  isComparing ? "border-cyan-400/70 bg-cyan-950/15" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex gap-1.5">
                        <input
                          id={`sc-rename-${sc.id}`}
                          name={`sc-rename-${sc.id}`}
                          type="text"
                          className="cw-input py-1 text-xs"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (editValue.trim().length >= 2) {
                              await onRenameScenario(sc.id, editValue.trim());
                            }
                            setEditingId(null);
                          }}
                          className="cw-btn-primary py-1 px-2 text-[11px]"
                        >
                          OK
                        </button>
                      </div>
                    ) : (
                      <h3 className="text-sm font-bold text-white truncate">{sc.name}</h3>
                    )}
                    <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                      {sc.description || sc.workload.description || "No notes"}
                    </p>
                  </div>
                  <label className="flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer shrink-0">
                    <input
                      id={`sc-compare-${sc.id}`}
                      name={`sc-compare-${sc.id}`}
                      type="checkbox"
                      checked={isComparing}
                      onChange={() => toggleCompare(sc.id)}
                      className="accent-cyan-400"
                    />
                    Compare
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="cw-panel p-2">
                    <span className="text-slate-400 block text-[10px]">Cheapest/mo</span>
                    <span className="text-cyan-300 font-bold">
                      {formatINR(sc.analysisSummary.cheapestMonthlyCost)}
                    </span>
                  </div>
                  <div className="cw-panel p-2">
                    <span className="text-slate-400 block text-[10px]">Advisor Fit</span>
                    <span className="text-white uppercase font-bold">
                      {sc.analysisSummary.recommendedServiceModel} / {sc.analysisSummary.recommendedDeploymentModel}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                  <span>
                    v{sc.version} · {sc.analysisSummary.slaBreachHours} breach hr(s) · Score {sc.analysisSummary.efficiencyScore}
                  </span>
                  <span className={sc.storageMode === "postgres" ? "text-emerald-400" : "text-amber-400"}>
                    {sc.storageMode === "postgres" ? "PG" : "Local"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800">
                  <button type="button" onClick={() => onOpenScenario(sc)} className="cw-btn-primary py-1 px-2.5 text-[11px]">
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(sc.id);
                      setEditValue(sc.name);
                    }}
                    className="cw-btn-secondary py-1 px-2 text-[11px]"
                    title="Rename scenario"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateScenario(sc)}
                    className="cw-btn-secondary py-1 px-2 text-[11px]"
                    title="Duplicate scenario"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShare(sc.id)}
                    className="cw-btn-secondary py-1 px-2 text-[11px]"
                    title="Create read-only share link"
                  >
                    <Share2 className="h-3 w-3 text-cyan-400" />
                  </button>
                  {confirmDeleteId === sc.id ? (
                    <div
                      className="flex items-center gap-1.5 ml-auto"
                      role="group"
                      aria-label={`Confirm deleting ${sc.name}`}
                    >
                      <span className="text-[11px] font-medium text-rose-300">Delete?</span>
                      <button
                        type="button"
                        disabled={deletingId === sc.id}
                        onClick={async () => {
                          setDeletingId(sc.id);
                          try {
                            await onDeleteScenario(sc.id);
                          } finally {
                            setDeletingId(null);
                            setConfirmDeleteId(null);
                          }
                        }}
                        className="rounded-lg border border-rose-500/70 bg-rose-600/80 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                      >
                        {deletingId === sc.id ? "Deleting..." : "Confirm"}
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === sc.id}
                        onClick={() => setConfirmDeleteId(null)}
                        className="cw-btn-secondary py-1 px-2 text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(sc.id)}
                      className="cw-btn-secondary py-1 px-2 text-[11px] hover:border-rose-500/60 hover:text-rose-300 ml-auto"
                      title="Delete scenario"
                      aria-label={`Delete scenario ${sc.name}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Side-by-Side Comparison Matrix */}
      <section className="cw-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <GitCompareArrows className="h-4 w-4 text-cyan-400" />
              Side-by-Side Scenario Comparison ({comparedAnalyses.length} selected)
            </h3>
            <p className="text-xs text-slate-400">
              Check &ldquo;Compare&rdquo; on 2 or 3 saved scenarios above to inspect cost, scaling, and recommendation deltas.
            </p>
          </div>
          {compareIds.length > 0 && (
            <button type="button" onClick={() => setCompareIds([])} className="cw-btn-secondary py-1 px-2.5 text-[11px]">
              Clear Selection
            </button>
          )}
        </div>

        {comparedAnalyses.length < 2 ? (
          <p className="text-xs text-slate-400 py-4">
            Select at least 2 scenarios to generate the side-by-side comparison matrix.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-700 text-[11px] uppercase text-slate-400">
                  <th className="py-2 pr-4">Metric</th>
                  {comparedAnalyses.map(({ scenario }) => (
                    <th key={scenario.id} className="py-2 px-3 text-right text-cyan-300">
                      {scenario.name}
                    </th>
                  ))}
                  {comparedAnalyses.length === 2 && (
                    <th className="py-2 pl-3 text-right">Delta (B vs A)</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono">
                {[
                  {
                    label: "Users",
                    values: comparedAnalyses.map((c) => c.analysis.workload.users),
                    fmt: (v: number) => v.toLocaleString("en-IN"),
                  },
                  {
                    label: "Peak RPS",
                    values: comparedAnalyses.map((c) => c.analysis.workload.peakRps),
                    fmt: (v: number) => `${v} req/s`,
                  },
                  {
                    label: "Storage / Egress",
                    textOnly: comparedAnalyses.map(
                      (c) => `${c.analysis.workload.storageGb} / ${c.analysis.workload.outboundTransferGb} GB`
                    ),
                  },
                  {
                    label: "Recommended Model",
                    textOnly: comparedAnalyses.map(
                      (c) =>
                        `${c.analysis.serviceAdvice.recommended.toUpperCase()} / ${c.analysis.deploymentAdvice.recommended}`
                    ),
                  },
                  {
                    label: "Cheapest Feasible",
                    textOnly: comparedAnalyses.map((c) =>
                      getCostModelLabel(c.analysis.cost.cheapestFeasibleKey)
                    ),
                  },
                  {
                    label: "On-Demand IaaS / mo",
                    values: comparedAnalyses.map(
                      (c) => c.analysis.cost.models.find((m) => m.key === "on_demand_iaas")!.totalMonthlyCost
                    ),
                    fmt: (v: number) => formatINR(v),
                  },
                  {
                    label: "Reserved IaaS / mo",
                    values: comparedAnalyses.map(
                      (c) => c.analysis.cost.models.find((m) => m.key === "reserved_iaas")!.totalMonthlyCost
                    ),
                    fmt: (v: number) => formatINR(v),
                  },
                  {
                    label: "PaaS / mo",
                    values: comparedAnalyses.map(
                      (c) => c.analysis.cost.models.find((m) => m.key === "paas")!.totalMonthlyCost
                    ),
                    fmt: (v: number) => formatINR(v),
                  },
                  {
                    label: "SaaS / mo",
                    values: comparedAnalyses.map(
                      (c) => c.analysis.cost.models.find((m) => m.key === "saas")!.totalMonthlyCost
                    ),
                    fmt: (v: number) => formatINR(v),
                  },
                  {
                    label: "On-Premise / mo",
                    values: comparedAnalyses.map(
                      (c) => c.analysis.cost.models.find((m) => m.key === "on_premise")!.totalMonthlyCost
                    ),
                    fmt: (v: number) => formatINR(v),
                  },
                  {
                    label: "Peak Instances",
                    values: comparedAnalyses.map((c) => c.analysis.simulation.peakRequiredInstances),
                    fmt: (v: number) => String(v),
                  },
                  {
                    label: "SLA Breach Hours",
                    values: comparedAnalyses.map(
                      (c) => c.analysis.simulation.summary.targetSlaBreachHours
                    ),
                    fmt: (v: number) => `${v} hrs`,
                  },
                  {
                    label: "Hybrid Savings / mo",
                    values: comparedAnalyses.map((c) => c.analysis.hybridOptimizer.savingsVsOnDemand),
                    fmt: (v: number) => formatINR(v),
                  },
                  {
                    label: "Efficiency Score",
                    values: comparedAnalyses.map((c) => c.analysis.efficiencyScore.overall),
                    fmt: (v: number) => `${v}/100`,
                  },
                ].map((row) => {
                  let deltaText = "—";
                  if (comparedAnalyses.length === 2 && row.values) {
                    const a = row.values[0];
                    const b = row.values[1];
                    const pct = safePercentDelta(b, a);
                    deltaText = `${b - a >= 0 ? "+" : ""}${Math.round(b - a)} (${formatPercent(pct, 1, true)})`;
                  }
                  return (
                    <tr key={row.label} className="hover:bg-navy-800/30">
                      <td className="py-2 pr-4 font-sans text-slate-300">{row.label}</td>
                      {row.textOnly
                        ? row.textOnly.map((txt, i) => (
                            <td key={i} className="py-2 px-3 text-right text-slate-200">
                              {txt}
                            </td>
                          ))
                        : row.values!.map((val, i) => (
                            <td key={i} className="py-2 px-3 text-right text-slate-200 tabular-nums">
                              {row.fmt!(val)}
                            </td>
                          ))}
                      {comparedAnalyses.length === 2 && (
                        <td className="py-2 pl-3 text-right text-amber-300">{deltaText}</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
