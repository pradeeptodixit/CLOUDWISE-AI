"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { PROJECT_META } from "../constants";
import { formatINR, formatPercent, getCostModelLabel, getDeploymentLabel, getServiceModelLabel } from "../format";
import type { FullAnalysisResult } from "../types";

/**
 * Generates a comprehensive, evidence-backed 17-section PDF report.
 * Every figure is read live from the actual calculation engine result.
 */
export function exportCloudWisePdf(analysis: FullAnalysisResult): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  let y = 18;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
  };

  const addSectionTitle = (num: string, title: string) => {
    ensureSpace(14);
    doc.setFillColor(16, 27, 51);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 7.5, 1.5, 1.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(34, 211, 238);
    doc.text(`${num}. ${title}`, margin + 3, y + 5.2);
    y += 11;
    doc.setTextColor(30, 41, 59);
  };

  const addBody = (text: string, size = 8.8) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(text, pageWidth - margin * 2);
    ensureSpace(lines.length * 4.2 + 2);
    doc.text(lines, margin, y);
    y += lines.length * 4.2 + 2;
  };

  // Cover / Banner (Section 1 & 2)
  doc.setFillColor(7, 13, 25);
  doc.rect(0, 0, pageWidth, 48, "F");
  doc.setFillColor(34, 211, 238);
  doc.rect(0, 48, pageWidth, 1.2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text("CLOUDWISE AI", margin, 17);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text(PROJECT_META.subtitle, margin, 24);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(9);
  doc.setTextColor(34, 211, 238);
  doc.text(PROJECT_META.tagline, margin, 30);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(`Created & Engineered by ${PROJECT_META.creator}`, margin, 39);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `${PROJECT_META.hackathon} | ${PROJECT_META.problemId} | Rate Card: ${PROJECT_META.rateCardVersion} | Generated: ${new Date(analysis.generatedAt).toLocaleString("en-IN")}`,
    margin,
    44
  );

  y = 56;

  // Section 3: Workload Overview
  addSectionTitle("1", "Workload Overview & Input Assumptions");
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [16, 27, 51], fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    head: [["Parameter", "Configured Value", "Parameter", "Configured Value"]],
    body: [
      ["Application Name", analysis.workload.name, "Category", analysis.workload.category.replace("_", " ")],
      ["Registered Users", analysis.workload.users.toLocaleString("en-IN"), "Concurrent Users", analysis.workload.concurrentUsers.toLocaleString("en-IN")],
      ["Average RPS", `${analysis.workload.avgRps} req/s`, "Peak RPS", `${analysis.workload.peakRps} req/s`],
      ["Storage", `${analysis.workload.storageGb} GB`, "Outbound Transfer", `${analysis.workload.outboundTransferGb} GB`],
      ["OS Requirement", analysis.workload.osRequirement, "Data Sensitivity", analysis.workload.dataSensitivity],
      ["Data Residency", analysis.workload.dataResidency, "Availability Target", `${analysis.workload.availability}%`],
      ["Control Need", analysis.workload.controlRequirement, "Maintenance Cap.", analysis.workload.maintenanceCapability],
      ["Monthly Budget", analysis.workload.monthlyBudgetInr ? formatINR(analysis.workload.monthlyBudgetInr) : "Not set", "Growth Rate", `${analysis.workload.monthlyGrowthRatePct}%/month`],
    ],
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // Section 4 & 5: Recommended Service & Deployment Models
  addSectionTitle("2", "Service & Deployment Model Recommendations");
  addBody(
    `Recommended Service Model: ${getServiceModelLabel(analysis.serviceAdvice.recommended)} — Suitability Score: ${analysis.serviceAdvice.suitabilityScore}/100 (${analysis.serviceAdvice.engineType}).`
  );
  addBody(
    `Recommended Deployment Model: ${getDeploymentLabel(analysis.deploymentAdvice.recommended)} — Suitability Score: ${analysis.deploymentAdvice.suitabilityScore}/100.`
  );
  addBody(`CLOUDWISE Efficiency Score: ${analysis.efficiencyScore.overall}/100 (${analysis.efficiencyScore.formula}).`);
  autoTable(doc, {
    startY: y,
    theme: "striped",
    headStyles: { fillColor: [30, 58, 138], fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
    head: [["Key Decision Reasoning"]],
    body: [
      ...analysis.serviceAdvice.reasons.map((r) => [`[Service] ${r}`]),
      ...analysis.deploymentAdvice.reasons.slice(0, 2).map((r) => [`[Deployment] ${r}`]),
    ],
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // Section 6: Five-Way Cost Comparison
  addSectionTitle("3", "Five-Way ABES Cloud Cost Comparison (720 Hours/Month)");
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [16, 27, 51], fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5 },
    head: [["Model", "Instances", "Compute/Fixed", "Storage", "Egress", "Monthly Total", "Annual Cost", "Per User", "Feasible"]],
    body: analysis.cost.models.map((m) => [
      m.name,
      m.key === "saas" ? "Unlimited" : `${m.instanceCount}${m.vmTier ? ` (${m.vmTier})` : ""}`,
      formatINR(m.computeCostMonthly + m.amortisationMonthly + m.upkeepMonthly, false),
      formatINR(m.storageCostMonthly, false),
      formatINR(m.transferCostMonthly, false),
      formatINR(m.totalMonthlyCost, false),
      formatINR(m.annualCost, false),
      formatINR(m.costPerUserMonthly, true),
      m.feasible ? "Yes" : "No (>400 req/s)",
    ]),
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  addBody(
    `Cheapest Feasible Alternative: ${getCostModelLabel(analysis.cost.cheapestFeasibleKey)}. Budget Guardrail: ${analysis.cost.budgetGuardrail.explanation}`
  );

  // Calculation Trace for cheapest feasible
  addSectionTitle("4", "Calculation Verification Trace (Cheapest Feasible & On-Premise)");
  const traceModels = analysis.cost.models.filter(
    (m) => m.key === analysis.cost.cheapestFeasibleKey || m.key === "on_premise"
  );
  autoTable(doc, {
    startY: y,
    theme: "striped",
    headStyles: { fillColor: [16, 27, 51], fontSize: 7.5 },
    bodyStyles: { fontSize: 7.2 },
    head: [["Model", "Step", "Formula", "Substituted Values", "Result"]],
    body: traceModels.flatMap((m) =>
      m.calculationTrace.map((t) => [m.shortName, t.label, t.formula, t.values, t.result])
    ),
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // Section 5: 24-Hour Elasticity Simulation
  doc.addPage();
  y = 18;
  addSectionTitle("5", "24-Hour Elasticity & 1-Hour Scale-Up Delay Simulation");
  addBody(
    `Platform: ${analysis.simulation.platformLabel} | Target Utilisation: ${(analysis.simulation.targetUtilisation * 100).toFixed(0)}% | Min Instances: ${analysis.simulation.minInstances} | Scale-up Delay: ${analysis.simulation.scaleUpDelayHours} hr`
  );
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [16, 27, 51], fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5 },
    head: [["Summary Metric", "Value", "Summary Metric", "Value"]],
    body: [
      ["Delayed Elastic Monthly Compute", formatINR(analysis.simulation.summary.monthlyComputeDelayed), "Fixed Peak Monthly Compute", formatINR(analysis.simulation.summary.monthlyComputeFixed)],
      ["Estimated Monthly Savings", `${formatINR(analysis.simulation.summary.estimatedSavingsMonthly)} (${formatPercent(analysis.simulation.summary.savingsPercentage)})`, "Avg Utilisation", `${analysis.simulation.summary.avgUtilisationPct}%`],
      ["Target SLA Breach Hours (>70%)", `${analysis.simulation.summary.targetSlaBreachHours} hrs`, "Hard Overload Hours (>100%)", `${analysis.simulation.summary.hardOverloadHours} hrs`],
      ["Scale-Up Events", `${analysis.simulation.summary.scaleUpEventCount}`, "Scale-Down Events", `${analysis.simulation.summary.scaleDownEventCount}`],
    ],
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

  // Simple drawn bar visualization for 24h Traffic & Breach Hours
  ensureSpace(36);
  const chartH = 26;
  const chartW = pageWidth - margin * 2;
  const barW = chartW / 24 - 1;
  const maxRps = Math.max(...analysis.simulation.rows.map((r) => r.incomingRps), 1);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, chartW, chartH);
  analysis.simulation.rows.forEach((row, i) => {
    const h = Math.max(1.5, (row.incomingRps / maxRps) * (chartH - 5));
    const bx = margin + i * (chartW / 24) + 0.5;
    const by = y + chartH - h - 1;
    if (row.hardOverload) doc.setFillColor(244, 63, 94);
    else if (row.targetSlaBreach) doc.setFillColor(245, 158, 11);
    else doc.setFillColor(59, 130, 246);
    doc.rect(bx, by, barW, h, "F");
  });
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text("24-Hour Traffic Bar Chart (Blue = Healthy | Amber = >70% Target Breach | Rose = >100% Hard Overload)", margin, y + chartH + 4);
  y += chartH + 8;

  // 24-row simulation table
  autoTable(doc, {
    startY: y,
    theme: "striped",
    headStyles: { fillColor: [16, 27, 51], fontSize: 6.5 },
    bodyStyles: { fontSize: 6.3, cellPadding: 1.2 },
    head: [["Hr", "Req/s", "Req Inst", "Avail Inst", "Cap (rps)", "Util %", "Action", "SLA Status", "Hr Cost"]],
    body: analysis.simulation.rows.map((r) => [
      r.label,
      r.incomingRps.toFixed(0),
      String(r.requiredInstances),
      String(r.availableInstances),
      String(r.capacityRps),
      `${r.rawUtilisationPct.toFixed(0)}%`,
      r.scalingAction.replace(/_/g, " "),
      r.hardOverload ? "HARD OVERLOAD" : r.targetSlaBreach ? "TARGET BREACH" : "OK",
      formatINR(r.hourlyCostDelayed, false),
    ]),
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // Section 6: Break-Even & Hybrid Optimiser
  addSectionTitle("6", "Break-Even Analysis & Hybrid Reserved + On-Demand Optimiser");
  addBody(analysis.hybridOptimizer.explanation);
  addBody(analysis.breakEven.onDemandVsReserved.explanation);
  addBody(analysis.breakEven.cloudVsOnPremise.explanation);
  addBody(analysis.breakEven.saasVsIaaSUsers.explanation);

  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [16, 27, 51], fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5 },
    head: [["Strategy", "Compute/Month", "Total w/ Shared", "Savings vs On-Demand"]],
    body: [
      ["Pure On-Demand Elastic", formatINR(analysis.hybridOptimizer.fullyOnDemandMonthlyCompute), formatINR(analysis.hybridOptimizer.fullyOnDemandTotalMonthly), "—"],
      ["Pure Reserved (720h)", formatINR(analysis.hybridOptimizer.fullyReservedMonthlyCompute), formatINR(analysis.hybridOptimizer.fullyReservedTotalMonthly), formatINR(analysis.hybridOptimizer.fullyOnDemandMonthlyCompute - analysis.hybridOptimizer.fullyReservedMonthlyCompute)],
      [`Optimal Hybrid (${analysis.hybridOptimizer.optimalReservedInstances} Reserved)`, formatINR(analysis.hybridOptimizer.hybridMonthlyCompute), formatINR(analysis.hybridOptimizer.hybridTotalMonthly), `${formatINR(analysis.hybridOptimizer.savingsVsOnDemand)} (${formatPercent(analysis.hybridOptimizer.savingsVsOnDemandPct)})`],
    ],
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // Section 7: Architecture Overview
  addSectionTitle("7", "Logical Architecture Summary");
  addBody(
    `Users -> Edge Entry Point -> ${getServiceModelLabel(analysis.serviceAdvice.recommended)} Compute Layer (${getDeploymentLabel(analysis.deploymentAdvice.recommended)}) -> Managed/App Services -> Storage (${analysis.workload.storageGb} GB) & Database -> Egress Network (${analysis.workload.outboundTransferGb} GB) + Monitoring & Security Boundaries. Note: Simulated ABES Cloud infrastructure is distinct from the application's own hosting stack.`
  );

  // Section 8: Risk Assessment
  addSectionTitle("8", "Risk & Resilience Assessment");
  autoTable(doc, {
    startY: y,
    theme: "striped",
    headStyles: { fillColor: [16, 27, 51], fontSize: 7.5 },
    bodyStyles: { fontSize: 7.2 },
    head: [["Risk Area", "Level", "Score", "Explanation", "Recommended Mitigation"]],
    body: analysis.risks.map((r) => [r.category, r.level.toUpperCase(), `${r.score}/10`, r.explanation, r.mitigation]),
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // Section 9: Key Recommendations & Assumptions
  addSectionTitle("9", "Key Insights, Assumptions & Limitations");
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [16, 27, 51], fontSize: 7.5 },
    bodyStyles: { fontSize: 7.3 },
    head: [["Insight", "Evidence Trace"]],
    body: analysis.insights.map((ins) => [`${ins.title}: ${ins.body}`, ins.evidence]),
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

  addBody("Assumptions & Methodological Limits:", 8.5);
  analysis.assumptions.forEach((a) => addBody(`• ${a}`, 7.6));
  addBody(`Evidence Ledger ID: ${analysis.evidenceLedger.evidenceId} | Completeness: ${analysis.evidenceLedger.evidenceCompletenessPct}% | Rate Card: ${analysis.rateCardVersion}`, 7.5);

  // Footers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `CLOUDWISE AI — Created & Engineered by Pradeepto Dixit | ABES Cloud Hackathon 2026 (Problem 2)`,
      margin,
      pageHeight - 7
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin - 18, pageHeight - 7);
  }

  const safeName = analysis.workload.name.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 32);
  doc.save(`CLOUDWISE_AI_Report_${safeName}.pdf`);
}
