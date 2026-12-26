"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { runFullAnalysis } from "@/lib/engine";
import { exportCloudWisePdf } from "@/lib/pdf/generateReport";
import { DEFAULT_WORKLOAD } from "@/lib/presets";
import type { ExperimentalOptions, SavedScenario, WorkloadInput } from "@/lib/types";
import AboutAndFooter from "./AboutAndFooter";
import AdvisorPanel from "./AdvisorPanel";
import ArchitectureView from "./ArchitectureView";
import CostEngineView from "./CostEngineView";
import Header, { type NavTab } from "./Header";
import HeroLanding from "./HeroLanding";
import IntelligenceView from "./IntelligenceView";
import JudgeMode from "./JudgeMode";
import OptimizationLab from "./OptimizationLab";
import ScenariosView from "./ScenariosView";
import SimulationView from "./SimulationView";
import WorkloadStudio from "./WorkloadStudio";

export default function AppShell() {
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [workload, setWorkload] = useState<WorkloadInput>(DEFAULT_WORKLOAD);
  const [options, setOptions] = useState<ExperimentalOptions>({});
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [storageMode, setStorageMode] = useState<"postgres" | "local_fallback">("local_fallback");
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);
  const [timelineEvents, setTimelineEvents] = useState<
    { time: string; action: string; detail: string }[]
  >([
    {
      time: new Date().toLocaleTimeString("en-IN"),
      action: "Workspace Initialised",
      detail: `Loaded illustrative preset: ${DEFAULT_WORKLOAD.name}`,
    },
  ]);

  const pushToast = useCallback((msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const addTimeline = useCallback((action: string, detail: string) => {
    setTimelineEvents((prev) => [
      { time: new Date().toLocaleTimeString("en-IN"), action, detail },
      ...prev.slice(0, 19),
    ]);
  }, []);

  const analysis = useMemo(
    () => runFullAnalysis(workload, options),
    [workload, options]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/scenarios", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          scenarios: SavedScenario[];
          storageMode: "postgres" | "local_fallback";
        };
        if (!active) return;
        setScenarios(data.scenarios);
        setStorageMode(data.storageMode);
      })
      .catch(() => {
        // Offline graceful keep
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveCurrent = useCallback(
    async (name: string, description: string) => {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, workload }),
      });
      if (!res.ok) {
        pushToast("Could not save scenario. Check input values.", "err");
        return;
      }
      const data = (await res.json()) as { scenario: SavedScenario };
      setScenarios((prev) => [data.scenario, ...prev]);
      setStorageMode(data.scenario.storageMode);
      addTimeline("Scenario Saved", `${name} (${data.scenario.storageMode})`);
      pushToast(`Saved "${name}" successfully.`);
    },
    [workload, pushToast, addTimeline]
  );

  const handleQuickSaveFromStudio = useCallback(async () => {
    await handleSaveCurrent(`${workload.name}`, workload.description);
  }, [handleSaveCurrent, workload]);

  const handleOpenScenario = useCallback(
    (scenario: SavedScenario) => {
      setWorkload(scenario.workload);
      setOptions({});
      setActiveTab("workload");
      addTimeline("Scenario Loaded", scenario.name);
      pushToast(`Loaded "${scenario.name}".`);
    },
    [addTimeline, pushToast]
  );

  const handleDuplicateScenario = useCallback(
    async (scenario: SavedScenario) => {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${scenario.name} (Copy)`,
          description: scenario.description,
          workload: scenario.workload,
        }),
      });
      if (!res.ok) {
        pushToast("Failed to duplicate scenario.", "err");
        return;
      }
      const data = (await res.json()) as { scenario: SavedScenario };
      setScenarios((prev) => [data.scenario, ...prev]);
      addTimeline("Scenario Duplicated", `${scenario.name} → Copy`);
      pushToast(`Duplicated "${scenario.name}".`);
    },
    [addTimeline, pushToast]
  );

  const handleRenameScenario = useCallback(
    async (id: string, name: string) => {
      const res = await fetch(`/api/scenarios/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) {
        pushToast("Failed to rename scenario.", "err");
        return;
      }
      const data = (await res.json()) as { scenario: SavedScenario };
      setScenarios((prev) => prev.map((s) => (s.id === id ? data.scenario : s)));
      addTimeline("Scenario Renamed", name);
      pushToast(`Renamed to "${name}".`);
    },
    [addTimeline, pushToast]
  );

  const handleDeleteScenario = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/scenarios/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        pushToast("Failed to delete scenario.", "err");
        return;
      }
      setScenarios((prev) => prev.filter((s) => s.id !== id));
      addTimeline("Scenario Deleted", id);
      pushToast("Scenario removed.");
    },
    [addTimeline, pushToast]
  );

  const handleShareScenario = useCallback(
    async (id: string): Promise<string | null> => {
      const res = await fetch(`/api/scenarios/${encodeURIComponent(id)}/share`, {
        method: "POST",
      });
      if (!res.ok) {
        pushToast("Failed to generate share link.", "err");
        return null;
      }
      const data = (await res.json()) as { token: string; sharePath: string };
      setScenarios((prev) =>
        prev.map((s) => (s.id === id ? { ...s, shareToken: data.token } : s))
      );
      addTimeline("Share Link Created", data.sharePath);
      return data.sharePath;
    },
    [addTimeline, pushToast]
  );

  const handleExportPdf = useCallback(() => {
    try {
      exportCloudWisePdf(analysis);
      addTimeline("PDF Report Exported", `${analysis.workload.name} (${analysis.evidenceLedger.evidenceId})`);
      pushToast("PDF report generated and downloaded.");
    } catch {
      pushToast("PDF generation failed in this browser context.", "err");
    }
  }, [analysis, addTimeline, pushToast]);

  const handleSelectTab = useCallback((tab: NavTab) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-obsidian text-slate-100">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onExportPdf={handleExportPdf}
        scenarioName={workload.name}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-3 text-xs font-medium shadow-2xl ${
            toast.type === "ok"
              ? "border-emerald-500/40 bg-navy-900 text-emerald-300"
              : "border-rose-500/40 bg-navy-900 text-rose-300"
          }`}
        >
          {toast.msg}
        </div>
      )}

      <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === "overview" && (
          <HeroLanding
            analysis={analysis}
            scenarios={scenarios}
            storageMode={storageMode}
            onNavigate={handleSelectTab}
            onLoadPreset={(wl) => {
              setWorkload(wl);
              setOptions({});
              addTimeline("Preset Loaded", wl.name);
              pushToast(`Loaded preset "${wl.name}".`);
            }}
            onOpenScenario={handleOpenScenario}
          />
        )}

        {activeTab === "workload" && (
          <WorkloadStudio
            workload={workload}
            onChange={(next) => {
              setWorkload(next);
            }}
            onSaveScenario={handleQuickSaveFromStudio}
            onRunNext={() => {
              addTimeline("Estimate Reviewed", workload.name);
              handleSelectTab("advisor");
            }}
          />
        )}

        {activeTab === "advisor" && <AdvisorPanel analysis={analysis} />}

        {activeTab === "costs" && <CostEngineView analysis={analysis} />}

        {activeTab === "simulation" && (
          <SimulationView
            analysis={analysis}
            options={options}
            onChangeOptions={(next) => {
              setOptions(next);
              addTimeline(
                "Simulation Updated",
                `Platform=${next.simulationPlatform ?? "auto"}, Mult=${next.trafficMultiplier ?? 1}×`
              );
            }}
          />
        )}

        {activeTab === "architecture" && <ArchitectureView analysis={analysis} />}

        {activeTab === "optimize" && (
          <OptimizationLab
            analysis={analysis}
            options={options}
            onChangeOptions={setOptions}
          />
        )}

        {activeTab === "intelligence" && (
          <IntelligenceView analysis={analysis} timelineEvents={timelineEvents} />
        )}

        {activeTab === "scenarios" && (
          <ScenariosView
            scenarios={scenarios}
            storageMode={storageMode}
            onSaveCurrent={handleSaveCurrent}
            onOpenScenario={handleOpenScenario}
            onDuplicateScenario={handleDuplicateScenario}
            onRenameScenario={handleRenameScenario}
            onDeleteScenario={handleDeleteScenario}
            onShareScenario={handleShareScenario}
          />
        )}

        {activeTab === "judge" && (
          <JudgeMode
            analysis={analysis}
            onNavigate={handleSelectTab}
            onExportPdf={handleExportPdf}
          />
        )}
      </main>

      <AboutAndFooter />
    </div>
  );
}
