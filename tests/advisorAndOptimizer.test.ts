import { describe, expect, it } from "vitest";
import { runFullAnalysis } from "@/lib/engine";
import { WORKLOAD_PRESETS } from "@/lib/presets";

describe("Advisors, Optimisers, Break-Even & Intelligence Engines", () => {
  it("recommends SaaS for compact low-ops General SaaS workload", () => {
    const saasPreset = WORKLOAD_PRESETS.find((p) => p.id === "general_saas")!.workload;
    const analysis = runFullAnalysis(saasPreset);
    expect(analysis.serviceAdvice.recommended).toBe("saas");
    expect(analysis.deploymentAdvice.recommended).toBe("public");
  });

  it("recommends IaaS for high-control custom-kernel E-commerce workload", () => {
    const ecom = WORKLOAD_PRESETS.find((p) => p.id === "ecommerce")!.workload;
    const analysis = runFullAnalysis(ecom);
    expect(analysis.serviceAdvice.recommended).toBe("iaas");
    expect(["private", "hybrid"]).toContain(analysis.deploymentAdvice.recommended);
  });

  it("recommends Community Cloud when shared institutional cluster is enabled with high sensitivity", () => {
    const erp = WORKLOAD_PRESETS.find((p) => p.id === "college_erp")!.workload;
    const analysis = runFullAnalysis(erp);
    expect(analysis.deploymentAdvice.recommended).toBe("community");
  });

  it("computes exact 432-hour break-even for 40% Reserved IaaS discount", () => {
    const analysis = runFullAnalysis(WORKLOAD_PRESETS[0].workload);
    expect(analysis.breakEven.onDemandVsReserved.breakEvenHoursPerMonth).toBe(432);
    expect(analysis.breakEven.onDemandVsReserved.breakEvenUtilisationOfPeakPct).toBeCloseTo(60, 1);
  });

  it("flags on-premise break-even as indeterminate when peak exceeds 400 req/s", () => {
    const highLoad = {
      ...WORKLOAD_PRESETS[1].workload,
      peakRps: 500,
      hourlyTraffic: WORKLOAD_PRESETS[1].workload.hourlyTraffic.map((v) => v * 1.5),
    };
    const analysis = runFullAnalysis(highLoad);
    expect(analysis.breakEven.cloudVsOnPremise.exceedsOnPremCapacity).toBe(true);
    expect(analysis.breakEven.cloudVsOnPremise.breakEvenMonthVsOnDemand).toBeNull();
    expect(analysis.breakEven.cloudVsOnPremise.onPremLimitation).toContain("400 req/s");
  });

  it("hybrid optimiser never returns a cost higher than pure on-demand or pure reserved", () => {
    for (const preset of WORKLOAD_PRESETS) {
      const analysis = runFullAnalysis(preset.workload);
      const opt = analysis.hybridOptimizer;
      expect(opt.hybridMonthlyCompute).toBeLessThanOrEqual(opt.fullyOnDemandMonthlyCompute + 0.01);
      expect(opt.hybridMonthlyCompute).toBeLessThanOrEqual(opt.fullyReservedMonthlyCompute + 0.01);
      expect(opt.optimalReservedInstances).toBeGreaterThanOrEqual(0);
      expect(opt.optimalReservedInstances).toBeLessThanOrEqual(opt.peakInstances);
    }
  });

  it("produces complete Decision DNA, Risk Matrix, Insights, Efficiency Score & Evidence Ledger", () => {
    const analysis = runFullAnalysis(WORKLOAD_PRESETS[0].workload);
    expect(analysis.decisionDNA.axes).toHaveLength(6);
    expect(analysis.risks.length).toBeGreaterThanOrEqual(6);
    expect(analysis.insights.length).toBeGreaterThanOrEqual(5);
    expect(analysis.efficiencyScore.overall).toBeGreaterThanOrEqual(0);
    expect(analysis.efficiencyScore.overall).toBeLessThanOrEqual(100);
    expect(analysis.evidenceLedger.evidenceId).toMatch(/^CW-/);
    expect(analysis.stabilityTests.length).toBeGreaterThanOrEqual(5);
  });
});
