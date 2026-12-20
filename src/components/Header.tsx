"use client";

import {
  Activity,
  BarChart3,
  Brain,
  Compass,
  FileDown,
  FolderKanban,
  Gauge,
  Layers,
  Menu,
  Network,
  Scale,
  Sliders,
  Sparkles,
  X,
} from "lucide-react";
import { useState } from "react";
import { PROJECT_META } from "@/lib/constants";

export type NavTab =
  | "overview"
  | "workload"
  | "advisor"
  | "costs"
  | "simulation"
  | "architecture"
  | "optimize"
  | "intelligence"
  | "scenarios"
  | "judge";

interface HeaderProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onExportPdf: () => void;
  scenarioName: string;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Overview", icon: Compass },
  { id: "workload", label: "Workload", icon: Sliders },
  { id: "advisor", label: "Advisor", icon: Layers },
  { id: "costs", label: "Costs", icon: BarChart3 },
  { id: "simulation", label: "Simulation", icon: Activity },
  { id: "architecture", label: "Architecture", icon: Network },
  { id: "optimize", label: "Optimise", icon: Scale },
  { id: "intelligence", label: "Intelligence", icon: Brain },
  { id: "scenarios", label: "Scenarios", icon: FolderKanban },
  { id: "judge", label: "Judge Mode", icon: Sparkles },
];

export default function Header({ activeTab, onSelectTab, onExportPdf, scenarioName }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-obsidian/90 backdrop-blur-xl">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Brand + Creator Identity */}
          <button
            type="button"
            onClick={() => onSelectTab("overview")}
            className="flex items-center gap-3 text-left group shrink-0"
            aria-label="Go to CLOUDWISE AI overview"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-cyan-500 to-violet-600 shadow-md shadow-cyan-950/60 ring-1 ring-white/15">
              <Gauge className="h-5 w-5 text-white" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-white">
                  CLOUDWISE <span className="text-cyan-400">AI</span>
                </span>
                <span className="hidden sm:inline-flex items-center rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-cyan-300 uppercase">
                  ABES 2026
                </span>
              </div>
              <p className="text-[11px] text-slate-400 group-hover:text-slate-300 transition-colors">
                By <span className="font-semibold text-slate-200">{PROJECT_META.creator}</span>
              </p>
            </div>
          </button>

          {/* Right actions (NO GitHub / Repo / Live Demo / Links!) */}
          <div className="flex items-center gap-2.5">
            <div className="hidden md:flex items-center gap-2 rounded-full border border-slate-700/60 bg-navy-900/90 px-3 py-1.5 text-xs text-slate-300 max-w-[230px]">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
              <span className="truncate" title={scenarioName}>
                {scenarioName}
              </span>
            </div>

            <button
              type="button"
              onClick={onExportPdf}
              className="hidden sm:inline-flex cw-btn-secondary py-1.5 px-3 text-xs"
              aria-label="Export PDF report"
            >
              <FileDown className="h-3.5 w-3.5 text-cyan-400" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center rounded-lg border border-slate-700/70 bg-navy-900 p-2 text-slate-300 hover:text-white"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Desktop Nav Strip */}
        <nav
          aria-label="Primary sections"
          className="hidden lg:flex items-center gap-1 pb-2 overflow-x-auto"
        >
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all ${
                  active
                    ? "bg-gradient-to-r from-blue-600/25 to-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40"
                    : "text-slate-400 hover:text-slate-100 hover:bg-navy-800/80"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden grid grid-cols-2 gap-1.5 pb-4 pt-2 border-t border-slate-800/80"
          >
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onSelectTab(id);
                    setMobileOpen(false);
                  }}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                    active
                      ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/40"
                      : "text-slate-300 bg-navy-900/60 hover:bg-navy-800"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                onExportPdf();
                setMobileOpen(false);
              }}
              className="col-span-2 mt-1 cw-btn-primary py-2 text-xs"
            >
              <FileDown className="h-3.5 w-3.5" />
              Export PDF Report
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
