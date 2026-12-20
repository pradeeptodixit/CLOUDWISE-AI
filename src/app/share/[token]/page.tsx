import Link from "next/link";
import { PROJECT_META } from "@/lib/constants";
import { getScenarioByShareToken } from "@/lib/db/repository";
import { runFullAnalysis } from "@/lib/engine";
import { formatINR, getCostModelLabel, getDeploymentLabel, getServiceModelLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SharedScenarioPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const scenario = await getScenarioByShareToken(token);

  if (!scenario) {
    return (
      <main className="min-h-screen bg-obsidian text-slate-100 flex items-center justify-center p-6">
        <div className="cw-card max-w-md w-full p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-white">Shared Scenario Not Found</h1>
          <p className="text-sm text-slate-400">
            This read-only scenario link is invalid or has been removed.
          </p>
          <Link href="/" className="cw-btn-primary inline-flex">
            Return to CLOUDWISE AI
          </Link>
        </div>
      </main>
    );
  }

  const analysis = runFullAnalysis(scenario.workload);
  const cheapest = analysis.cost.models.find((m) => m.key === analysis.cost.cheapestFeasibleKey)!;

  return (
    <main className="min-h-screen bg-obsidian text-slate-100 py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <span className="cw-badge bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              Read-Only Shared Scenario
            </span>
            <h1 className="text-3xl font-extrabold text-white mt-2">{scenario.name}</h1>
            <p className="text-xs text-slate-400 mt-1">
              {PROJECT_META.name} — Created &amp; Engineered by{" "}
              <strong className="text-slate-200">{PROJECT_META.creator}</strong>
            </p>
          </div>
          <Link href="/" className="cw-btn-primary text-xs">
            Open CLOUDWISE AI Workspace
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="cw-card p-4">
            <p className="text-xs text-slate-400">Recommended Service</p>
            <p className="text-lg font-bold text-cyan-300 mt-1">
              {getServiceModelLabel(analysis.serviceAdvice.recommended)}
            </p>
          </div>
          <div className="cw-card p-4">
            <p className="text-xs text-slate-400">Recommended Deployment</p>
            <p className="text-lg font-bold text-violet-300 mt-1">
              {getDeploymentLabel(analysis.deploymentAdvice.recommended)}
            </p>
          </div>
          <div className="cw-card p-4">
            <p className="text-xs text-slate-400">Cheapest Feasible / mo</p>
            <p className="text-xl font-bold font-mono text-white mt-1">
              {formatINR(cheapest.totalMonthlyCost)}
            </p>
            <p className="text-[11px] text-slate-400">{getCostModelLabel(cheapest.key)}</p>
          </div>
          <div className="cw-card p-4">
            <p className="text-xs text-slate-400">SLA Breaches (1h Delay)</p>
            <p className="text-xl font-bold font-mono text-amber-300 mt-1">
              {analysis.simulation.summary.targetSlaBreachHours} hrs / 24h
            </p>
          </div>
        </div>

        <div className="cw-card p-6 space-y-3">
          <h2 className="text-lg font-bold text-white">Five-Way Cost Breakdown</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left font-mono">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400 uppercase text-[11px]">
                  <th className="py-2 pr-4 font-sans">Model</th>
                  <th className="py-2 px-3 text-right">Compute/Fixed</th>
                  <th className="py-2 px-3 text-right">Storage</th>
                  <th className="py-2 px-3 text-right">Egress</th>
                  <th className="py-2 pl-3 text-right">Monthly Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {analysis.cost.models.map((m) => (
                  <tr key={m.key}>
                    <td className="py-2.5 pr-4 font-sans text-white">{m.name}</td>
                    <td className="py-2.5 px-3 text-right">
                      {formatINR(m.computeCostMonthly + m.amortisationMonthly + m.upkeepMonthly)}
                    </td>
                    <td className="py-2.5 px-3 text-right">{formatINR(m.storageCostMonthly)}</td>
                    <td className="py-2.5 px-3 text-right">{formatINR(m.transferCostMonthly)}</td>
                    <td className="py-2.5 pl-3 text-right font-bold text-cyan-300">
                      {formatINR(m.totalMonthlyCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 text-center">
          Read-only snapshot · Evidence ID: {analysis.evidenceLedger.evidenceId} · Rate Card{" "}
          {analysis.rateCardVersion} · Shared via {PROJECT_META.name} ({PROJECT_META.creator}).
        </p>
      </div>
    </main>
  );
}
