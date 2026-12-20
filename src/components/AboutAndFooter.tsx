"use client";

import { Cpu, ShieldCheck, UserCheck } from "lucide-react";
import { OFFICIAL_RATE_CARD_TABLE, PROJECT_META } from "@/lib/constants";

/**
 * About / Project Identity section & Clean Footer.
 * Strictly NO GitHub links, repository links, Live Demo links, or Project Links sections.
 */
export default function AboutAndFooter() {
  return (
    <footer className="mt-16 border-t border-slate-800/80 bg-navy-950/80">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-10 space-y-8">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* About Individual Project */}
          <div className="lg:col-span-5 cw-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold uppercase tracking-wider">
              <UserCheck className="h-4 w-4" />
              About &amp; Project Identity
            </div>
            <h3 className="text-lg font-bold text-white">{PROJECT_META.name}</h3>
            <p className="text-xs leading-relaxed text-slate-300">
              <strong>{PROJECT_META.name}</strong> is an individual project conceptualised, designed,
              and engineered by <strong>{PROJECT_META.creator}</strong> for{" "}
              <strong>{PROJECT_META.hackathon}</strong> —{" "}
              <em>{PROJECT_META.problemTitle}</em>. All financial outputs derive strictly from the
              official ABES Cloud rate card and disclosed workload assumptions.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
              <span className="cw-badge bg-blue-500/15 text-blue-300 border border-blue-500/30">
                Individual Engineering Project
              </span>
              <span className="cw-badge bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                Rate Card {PROJECT_META.rateCardVersion}
              </span>
              <span className="cw-badge bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Zero-Cost Stack
              </span>
            </div>
          </div>

          {/* Product Information / Official Rate Card Reference */}
          <div className="lg:col-span-7 cw-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold uppercase tracking-wider">
                <Cpu className="h-4 w-4" />
                Official ABES Cloud Rate Card Reference
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                70% util · min 1 · 1h delay · 720h/mo
              </span>
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2 text-[11px]">
              {OFFICIAL_RATE_CARD_TABLE.map((row) => (
                <div
                  key={row.model}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-obsidian/60 px-2.5 py-1.5"
                >
                  <span className="text-slate-300 truncate">
                    <strong className="text-slate-100">{row.model}</strong> · {row.spec}
                  </span>
                  <span className="font-mono text-cyan-300 shrink-0">{row.rate}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Concise Ownership Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <span>
              <strong className="text-slate-100">{PROJECT_META.name}</strong> — Created &amp;
              Engineered by <strong className="text-slate-100">{PROJECT_META.creator}</strong>
            </span>
          </div>
          <p className="text-[11px] text-slate-500 text-center sm:text-right">
            {PROJECT_META.tagline} · Built for {PROJECT_META.hackathon} ({PROJECT_META.problemId}).
            Calculations are analytical estimates, not live cloud billing or SLA guarantees.
          </p>
        </div>
      </div>
    </footer>
  );
}
