import { describe, expect, it } from "vitest";
import { OFFICIAL_RATE_CARD, SYSTEM_PARAMS, VM_TIERS } from "@/lib/constants";
import { calculateFiveWayCosts, selectOptimalVmTier } from "@/lib/engine/costEngine";
import { WORKLOAD_PRESETS } from "@/lib/presets";
import type { WorkloadInput } from "@/lib/types";

const baseWorkload = (overrides: Partial<WorkloadInput> = {}): WorkloadInput => ({
  ...WORKLOAD_PRESETS[0].workload,
  ...overrides,
});

describe("Five-Way Cloud Cost Engine — Official ABES Cloud Rate Card", () => {
  it("preserves exact official fixed parameters and rate card constants", () => {
    expect(SYSTEM_PARAMS.targetUtilisation).toBe(0.7);
    expect(SYSTEM_PARAMS.minInstances).toBe(1);
    expect(SYSTEM_PARAMS.scaleUpDelayHours).toBe(1);
    expect(SYSTEM_PARAMS.monthlyHours).toBe(720);
    expect(SYSTEM_PARAMS.onPremiseAmortisationMonths).toBe(36);
    expect(SYSTEM_PARAMS.reservedDiscountRate).toBe(0.4);

    expect(VM_TIERS.small.capacityRps).toBe(100);
    expect(VM_TIERS.small.onDemandRatePerHour).toBe(4);
    expect(VM_TIERS.medium.capacityRps).toBe(200);
    expect(VM_TIERS.medium.onDemandRatePerHour).toBe(8);
    expect(VM_TIERS.large.capacityRps).toBe(400);
    expect(VM_TIERS.large.onDemandRatePerHour).toBe(16);

    expect(OFFICIAL_RATE_CARD.paas.capacityRps).toBe(150);
    expect(OFFICIAL_RATE_CARD.paas.ratePerInstanceHour).toBe(6);
    expect(OFFICIAL_RATE_CARD.saas.ratePerUserMonth).toBe(150);
    expect(OFFICIAL_RATE_CARD.onPremise.upfrontHardwareCost).toBe(240000);
    expect(OFFICIAL_RATE_CARD.onPremise.monthlyUpkeep).toBe(3000);
    expect(OFFICIAL_RATE_CARD.storage.ratePerGbMonth).toBe(2);
    expect(OFFICIAL_RATE_CARD.dataTransferOut.ratePerGb).toBe(5);
  });

  it("includes all five official pricing alternatives in every calculation", () => {
    const res = calculateFiveWayCosts(baseWorkload());
    const keys = res.models.map((m) => m.key);
    expect(keys).toEqual([
      "on_demand_iaas",
      "reserved_iaas",
      "paas",
      "saas",
      "on_premise",
    ]);
  });

  it("calculates Small VM tier accurately at boundary 70 req/s (100 * 0.70)", () => {
    const sel = selectOptimalVmTier(70, 0.7);
    expect(sel.selected).toBe("small");
    const small = sel.options.find((o) => o.tier === "small")!;
    expect(small.requiredInstances).toBe(1);
    expect(small.onDemandMonthlyCompute).toBe(4 * 720); // ₹2,880
    expect(small.reservedMonthlyCompute).toBeCloseTo(2.4 * 720, 2); // ₹1,728
  });

  it("scales up from Small to Medium at 71 req/s (exceeds 70% of 100)", () => {
    const sel = selectOptimalVmTier(71, 0.7);
    expect(sel.selected).toBe("medium");
    const med = sel.options.find((o) => o.tier === "medium")!;
    expect(med.requiredInstances).toBe(1);
    expect(med.onDemandMonthlyCompute).toBe(8 * 720); // ₹5,760
  });

  it("selects Large VM tier accurately for 280 req/s (400 * 0.70)", () => {
    const sel = selectOptimalVmTier(280, 0.7);
    expect(sel.selected).toBe("large");
    const large = sel.options.find((o) => o.tier === "large")!;
    expect(large.requiredInstances).toBe(1);
    expect(large.onDemandMonthlyCompute).toBe(16 * 720); // ₹11,520
    expect(large.reservedMonthlyCompute).toBeCloseTo(9.6 * 720, 2); // ₹6,912
  });

  it("calculates Reserved IaaS with exact 40% discount billed for full 720 hours", () => {
    const wl = baseWorkload({ peakRps: 200, avgRps: 50, storageGb: 0, outboundTransferGb: 0 });
    const res = calculateFiveWayCosts(wl);
    const od = res.models.find((m) => m.key === "on_demand_iaas")!;
    const reserved = res.models.find((m) => m.key === "reserved_iaas")!;
    expect(reserved.billedHours).toBe(720);
    expect(reserved.computeCostMonthly).toBeCloseTo(od.computeCostMonthly * 0.6, 2);
  });

  it("calculates PaaS instances accurately using 150 req/s * 0.70 = 105 req/s effective", () => {
    const wl = baseWorkload({ peakRps: 211, storageGb: 100, outboundTransferGb: 50 });
    const res = calculateFiveWayCosts(wl);
    const paas = res.models.find((m) => m.key === "paas")!;
    // ceil(211 / 105) = 3 instances
    expect(paas.instanceCount).toBe(3);
    expect(paas.computeCostMonthly).toBe(3 * 6 * 720); // ₹12,960
    expect(paas.storageCostMonthly).toBe(200);
    expect(paas.transferCostMonthly).toBe(250);
    expect(paas.totalMonthlyCost).toBe(12960 + 450);
  });

  it("calculates SaaS cost strictly per user with unlimited request capacity", () => {
    const wl = baseWorkload({ users: 120, concurrentUsers: 50, peakRps: 900, storageGb: 10, outboundTransferGb: 20 });
    const res = calculateFiveWayCosts(wl);
    const saas = res.models.find((m) => m.key === "saas")!;
    expect(saas.feasible).toBe(true);
    expect(saas.capacityRpsPerInstance).toBeNull();
    expect(saas.computeCostMonthly).toBe(120 * 150); // ₹18,000
    expect(saas.totalMonthlyCost).toBe(18000 + 20 + 100); // ₹18,120
  });

  it("calculates on-premise 36-month amortisation + upkeep + shared costs and flags >400 req/s", () => {
    const within = calculateFiveWayCosts(
      baseWorkload({ peakRps: 250, storageGb: 500, outboundTransferGb: 200 })
    );
    const opWithin = within.models.find((m) => m.key === "on_premise")!;
    expect(opWithin.feasible).toBe(true);
    expect(opWithin.amortisationMonthly).toBeCloseTo(240000 / 36, 4); // ₹6,666.6667
    expect(opWithin.upkeepMonthly).toBe(3000);
    expect(opWithin.storageCostMonthly).toBe(1000);
    expect(opWithin.transferCostMonthly).toBe(1000);
    expect(opWithin.totalMonthlyCost).toBeCloseTo(240000 / 36 + 3000 + 2000, 4);

    const over = calculateFiveWayCosts(baseWorkload({ peakRps: 450 }));
    const opOver = over.models.find((m) => m.key === "on_premise")!;
    expect(opOver.feasible).toBe(false);
    expect(opOver.feasibilityNote).toContain("does not define the cost of additional on-premise hardware");
  });

  it("handles zero storage and zero transfer cleanly without double counting", () => {
    const res = calculateFiveWayCosts(
      baseWorkload({ storageGb: 0, outboundTransferGb: 0, users: 10, peakRps: 50 })
    );
    expect(res.sharedCosts.totalSharedMonthly).toBe(0);
    for (const m of res.models) {
      expect(m.storageCostMonthly).toBe(0);
      expect(m.transferCostMonthly).toBe(0);
    }
  });

  it("evaluates budget guardrail states accurately", () => {
    const over = calculateFiveWayCosts(baseWorkload({ monthlyBudgetInr: 100 }));
    expect(over.budgetGuardrail.status).toBe("over_budget");
    expect(over.budgetGuardrail.overrunAmount).toBeGreaterThan(0);

    const within = calculateFiveWayCosts(
      baseWorkload({ users: 10, peakRps: 50, monthlyBudgetInr: 500000 })
    );
    expect(within.budgetGuardrail.status).toBe("within_budget");
  });
});
