"use client";

import { Info, Network, Shield } from "lucide-react";
import { useState } from "react";
import { PROJECT_META } from "@/lib/constants";
import { formatINR, getDeploymentLabel, getServiceModelLabel } from "@/lib/format";
import type { DeploymentModelKey, FullAnalysisResult, ServiceModelKey } from "@/lib/types";

interface ArchitectureViewProps {
  analysis: FullAnalysisResult;
}

export default function ArchitectureView({ analysis }: ArchitectureViewProps) {
  const [selectedService, setSelectedService] = useState<ServiceModelKey>(
    analysis.serviceAdvice.recommended
  );
  const [selectedDeploy, setSelectedDeploy] = useState<DeploymentModelKey>(
    analysis.deploymentAdvice.recommended
  );

  const boundaryLabel =
    selectedDeploy === "public"
      ? "Public Multi-Tenant Cloud Boundary"
      : selectedDeploy === "private"
        ? "Dedicated Private Infrastructure Boundary"
        : selectedDeploy === "hybrid"
          ? "Hybrid Boundary (Private Core + Public Burst)"
          : "Shared Institutional Community Cloud Boundary";

  const boundaryStroke =
    selectedDeploy === "public"
      ? "#3B82F6"
      : selectedDeploy === "private"
        ? "#8B5CF6"
        : selectedDeploy === "hybrid"
          ? "#22D3EE"
          : "#10B981";

  const computeDetail =
    selectedService === "iaas"
      ? `${analysis.cost.selectedVmTier.toUpperCase()} VM Cluster (${analysis.cost.models.find((m) => m.key === "on_demand_iaas")?.instanceCount ?? 1} inst)`
      : selectedService === "paas"
        ? `Managed PaaS (${analysis.cost.models.find((m) => m.key === "paas")?.instanceCount ?? 1} × 150 rps)`
        : "Vendor-Managed SaaS Tier (Unlimited RPS)";

  const responsibility =
    selectedService === "iaas"
      ? "You manage: OS, runtime, middleware, scaling rules, app & data. Provider manages: hardware & virtualisation."
      : selectedService === "paas"
        ? "You manage: application code & data. Provider manages: OS, runtime, patching, hardware & virtualisation."
        : "You manage: user access & configuration. Provider manages: entire software stack and infrastructure.";

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="cw-badge bg-blue-500/15 text-blue-300 border border-blue-500/30 mb-2">
            <Network className="h-3 w-3" />
            Module G · Cloud Architecture Visual Designer
          </span>
          <h2 className="text-2xl font-bold text-white">Interactive Reference Architecture</h2>
          <p className="text-sm text-slate-400 mt-1">
            Switch between service and deployment models to inspect trust boundaries, layers, and responsibility shifts.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-lg border border-slate-700/70 bg-navy-950 p-1 text-xs">
            {(["iaas", "paas", "saas"] as ServiceModelKey[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedService(m)}
                className={`rounded-md px-3 py-1 font-medium uppercase ${
                  selectedService === m
                    ? "bg-cyan-500/20 text-cyan-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-lg border border-slate-700/70 bg-navy-950 p-1 text-xs">
            {(["public", "private", "hybrid", "community"] as DeploymentModelKey[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDeploy(d)}
                className={`rounded-md px-2.5 py-1 font-medium capitalize ${
                  selectedDeploy === d
                    ? "bg-violet-500/25 text-violet-200"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive SVG Diagram */}
      <div className="cw-card p-4 sm:p-6 overflow-x-auto">
        <svg
          viewBox="0 0 1000 430"
          className="w-full min-w-[740px] h-auto"
          role="img"
          aria-label={`Simulated ${selectedService.toUpperCase()} ${selectedDeploy} cloud architecture diagram`}
        >
          <defs>
            <marker id="cwArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="#22D3EE" />
            </marker>
            <linearGradient id="cwNodeBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#101B33" />
              <stop offset="100%" stopColor="#0B1324" />
            </linearGradient>
          </defs>

          {/* Outer Security Boundary */}
          <rect
            x="230"
            y="24"
            width="745"
            height="350"
            rx="18"
            fill="rgba(11,19,36,0.55)"
            stroke={boundaryStroke}
            strokeWidth="2"
            strokeDasharray={selectedDeploy === "hybrid" ? "10 5" : undefined}
          />
          <text x="252" y="50" fill={boundaryStroke} fontSize="13" fontWeight="700">
            {boundaryLabel}
          </text>
          <text x="955" y="50" textAnchor="end" fill="#64748B" fontSize="11">
            Simulated Target Architecture (not live infra)
          </text>

          {/* Users Node */}
          <rect x="20" y="135" width="145" height="90" rx="14" fill="url(#cwNodeBg)" stroke="#334155" strokeWidth="1.5" />
          <text x="92" y="168" textAnchor="middle" fill="#F8FAFC" fontSize="13" fontWeight="700">Users / Clients</text>
          <text x="92" y="188" textAnchor="middle" fill="#22D3EE" fontSize="11" fontFamily="monospace">
            {analysis.workload.users.toLocaleString("en-IN")} total
          </text>
          <text x="92" y="206" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
            peak {analysis.workload.peakRps} req/s
          </text>

          {/* Edge / Entry Point */}
          <rect x="260" y="135" width="140" height="90" rx="14" fill="url(#cwNodeBg)" stroke="#3B82F6" strokeWidth="1.5" />
          <text x="330" y="166" textAnchor="middle" fill="#FFFFFF" fontSize="12.5" fontWeight="700">Entry Gateway</text>
          <text x="330" y="186" textAnchor="middle" fill="#93C5FD" fontSize="10.5">TLS / WAF / LB</text>
          <text x="330" y="204" textAnchor="middle" fill="#94A3B8" fontSize="10">Rate Limiting</text>

          {/* Compute Layer */}
          <rect x="440" y="95" width="195" height="170" rx="14" fill="url(#cwNodeBg)" stroke="#22D3EE" strokeWidth="2" />
          <text x="537" y="124" textAnchor="middle" fill="#22D3EE" fontSize="11" fontWeight="700" letterSpacing="1">
            COMPUTE · {selectedService.toUpperCase()}
          </text>
          <text x="537" y="148" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700">
            {computeDetail}
          </text>
          <rect x="462" y="164" width="150" height="36" rx="8" fill="#070D19" stroke="#334155" />
          <text x="537" y="186" textAnchor="middle" fill="#CBD5E1" fontSize="10.5">
            {selectedService === "iaas" ? "OS + Runtime + App Code" : selectedService === "paas" ? "App Code + Containers" : "Multi-Tenant SaaS App"}
          </text>
          <rect x="462" y="210" width="150" height="36" rx="8" fill="#070D19" stroke="#334155" />
          <text x="537" y="232" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
            70% target · 1h scale delay
          </text>

          {/* Hybrid Core divider hint */}
          {selectedDeploy === "hybrid" && (
            <rect x="665" y="75" width="285" height="215" rx="12" fill="rgba(139,92,246,0.08)" stroke="#8B5CF6" strokeDasharray="6 4" />
          )}

          {/* Database */}
          <rect x="685" y="95" width="245" height="72" rx="12" fill="url(#cwNodeBg)" stroke="#8B5CF6" strokeWidth="1.5" />
          <text x="807" y="122" textAnchor="middle" fill="#DDD6FE" fontSize="12" fontWeight="700">
            {selectedDeploy === "hybrid" ? "Private Database Tier" : "Application Database"}
          </text>
          <text x="807" y="142" textAnchor="middle" fill="#94A3B8" fontSize="10.5">
            Sensitivity: {analysis.workload.dataSensitivity.toUpperCase()} · Residency: {analysis.workload.dataResidency}
          </text>

          {/* Storage */}
          <rect x="685" y="186" width="245" height="72" rx="12" fill="url(#cwNodeBg)" stroke="#10B981" strokeWidth="1.5" />
          <text x="807" y="213" textAnchor="middle" fill="#A7F3D0" fontSize="12" fontWeight="700">Object &amp; File Storage</text>
          <text x="807" y="233" textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
            {analysis.workload.storageGb} GB · {formatINR(analysis.cost.sharedCosts.storageCostMonthly)}/mo
          </text>

          {/* Monitoring & Security Row */}
          <rect x="260" y="295" width="375" height="58" rx="12" fill="#070D19" stroke="#334155" strokeWidth="1.2" />
          <text x="447" y="320" textAnchor="middle" fill="#E2E8F0" fontSize="11.5" fontWeight="700">
            Observability, Autoscaling &amp; Alerting
          </text>
          <text x="447" y="338" textAnchor="middle" fill="#94A3B8" fontSize="10">
            Metrics · Cost Budgets · SLA Breach Alarms · Logs
          </text>

          {/* Network Egress Node */}
          <rect x="685" y="295" width="245" height="58" rx="12" fill="#070D19" stroke="#F59E0B" strokeWidth="1.2" />
          <text x="807" y="320" textAnchor="middle" fill="#FDE68A" fontSize="11.5" fontWeight="700">
            Outbound Network Egress
          </text>
          <text x="807" y="338" textAnchor="middle" fill="#CBD5E1" fontSize="10" fontFamily="monospace">
            {analysis.workload.outboundTransferGb} GB · {formatINR(analysis.cost.sharedCosts.transferCostMonthly)}/mo
          </text>

          {/* Arrows */}
          <line x1="165" y1="180" x2="256" y2="180" stroke="#22D3EE" strokeWidth="2" markerEnd="url(#cwArrow)" />
          <line x1="400" y1="180" x2="436" y2="180" stroke="#22D3EE" strokeWidth="2" markerEnd="url(#cwArrow)" />
          <line x1="635" y1="142" x2="681" y2="132" stroke="#22D3EE" strokeWidth="2" markerEnd="url(#cwArrow)" />
          <line x1="635" y1="212" x2="681" y2="220" stroke="#22D3EE" strokeWidth="2" markerEnd="url(#cwArrow)" />
          <line x1="537" y1="265" x2="537" y2="291" stroke="#64748B" strokeWidth="1.5" strokeDasharray="4 4" />
          <line x1="807" y1="258" x2="807" y2="291" stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="4 4" />

          {/* Diagram attribution (Required!) */}
          <text x="20" y="405" fill="#94A3B8" fontSize="11" fontWeight="600">
            {PROJECT_META.name} — Created &amp; Engineered by {PROJECT_META.creator}
          </text>
          <text x="975" y="405" textAnchor="end" fill="#64748B" fontSize="10.5">
            {PROJECT_META.hackathon} · {PROJECT_META.problemId} · Rate Card {PROJECT_META.rateCardVersion}
          </text>
        </svg>
      </div>

      {/* Explanation Panels */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="cw-card p-5 space-y-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Shield className="h-4 w-4 text-cyan-400" />
            Shared Responsibility — {getServiceModelLabel(selectedService)}
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">{responsibility}</p>
          <p className="text-[11px] text-slate-400">
            Recommended pairing for this workload:{" "}
            <strong className="text-cyan-300">{analysis.serviceAdvice.recommended.toUpperCase()}</strong>{" "}
            on <strong className="text-violet-300">{getDeploymentLabel(analysis.deploymentAdvice.recommended)}</strong>.
          </p>
        </div>

        <div className="cw-card p-5 space-y-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Info className="h-4 w-4 text-amber-400" />
            Simulated ABES Models vs Real App Hosting
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            The diagram above illustrates the <strong>simulated target architecture</strong> evaluated
            against the official ABES Cloud rate card. It is intentionally distinct from{" "}
            <strong>CLOUDWISE AI&apos;s own zero-cost hosting stack</strong> (Next.js App Router,
            serverless REST API routes, and PostgreSQL with local fallback).
          </p>
        </div>
      </div>
    </div>
  );
}
