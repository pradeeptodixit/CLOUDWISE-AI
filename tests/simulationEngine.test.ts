import { describe, expect, it } from "vitest";
import { runElasticitySimulation } from "@/lib/engine/simulationEngine";
import { WORKLOAD_PRESETS } from "@/lib/presets";
import type { WorkloadInput } from "@/lib/types";

const makeWorkload = (hourlyTraffic: number[], overrides: Partial<WorkloadInput> = {}): WorkloadInput => ({
  ...WORKLOAD_PRESETS[0].workload,
  hourlyTraffic,
  avgRps: Math.max(0.1, hourlyTraffic.reduce((a, b) => a + b, 0) / 24),
  peakRps: Math.max(0.1, ...hourlyTraffic),
  ...overrides,
});

describe("24-Hour Elasticity & Autoscaling Simulator", () => {
  it("throws if hourlyTraffic does not have exactly 24 values", () => {
    expect(() =>
      runElasticitySimulation({
        ...WORKLOAD_PRESETS[0].workload,
        hourlyTraffic: [10, 20, 30],
      })
    ).toThrow("exactly 24");
  });

  it("enforces minimum of 1 instance even when traffic is 0 req/s all day", () => {
    const sim = runElasticitySimulation(makeWorkload(Array(24).fill(0)));
    expect(sim.rows).toHaveLength(24);
    expect(sim.rows.every((r) => r.requiredInstances === 1)).toBe(true);
    expect(sim.rows.every((r) => r.availableInstances === 1)).toBe(true);
    expect(sim.summary.targetSlaBreachHours).toBe(0);
  });

  it("strictly enforces the 1-hour scale-up delay (requested at H -> available at H+1)", () => {
    // Low traffic (10 rps) -> sudden spike (260 rps) at hour 5 -> stays high -> drops at hour 9
    const traffic = Array(24).fill(10);
    traffic[5] = 260;
    traffic[6] = 260;
    traffic[7] = 260;
    traffic[8] = 260;

    const sim = runElasticitySimulation(makeWorkload(traffic), {
      simulationPlatform: "iaas",
      simulationVmTier: "small", // 100 rps @ 70% = 70 rps/inst -> need ceil(260/70) = 4 inst
    });

    const h4 = sim.rows[4];
    const h5 = sim.rows[5];
    const h6 = sim.rows[6];
    const h9 = sim.rows[9];

    expect(h4.availableInstances).toBe(1);
    expect(h4.requiredInstances).toBe(1);

    // At hour 5: demand spikes! Available MUST STILL BE 1 (not instant!)
    expect(h5.requiredInstances).toBe(4);
    expect(h5.availableInstances).toBe(1);
    expect(h5.targetSlaBreach).toBe(true);
    expect(h5.hardOverload).toBe(true); // 260 > 100 raw capacity
    expect(h5.scalingAction).toBe("SCALE_UP_REQUESTED");
    expect(h5.scalingDelta).toBe(3);

    // At hour 6: newly requested instances arrive!
    expect(h6.availableInstances).toBe(4);
    expect(h6.targetSlaBreach).toBe(false);
    expect(h6.hardOverload).toBe(false);

    // At hour 9: demand drops back to 10 -> scale down requested for hour 10
    expect(h9.requiredInstances).toBe(1);
    expect(h9.availableInstances).toBe(4);
    expect(h9.scalingAction).toBe("SCALE_DOWN");
    expect(sim.rows[10].availableInstances).toBe(1);
  });

  it("models PaaS 150 req/s instances accurately across 24 hours", () => {
    const traffic = Array(24).fill(50);
    traffic[12] = 300; // ceil(300 / (150 * 0.7)) = ceil(300 / 105) = 3
    const sim = runElasticitySimulation(makeWorkload(traffic), {
      simulationPlatform: "paas",
    });
    expect(sim.platform).toBe("paas");
    expect(sim.instanceCapacityRps).toBe(150);
    expect(sim.hourlyRatePerInstance).toBe(6);
    expect(sim.rows[12].requiredInstances).toBe(3);
    expect(sim.rows[12].availableInstances).toBe(1); // 1h delay!
    expect(sim.rows[13].availableInstances).toBe(3); // arrived!
  });

  it("calculates elastic savings versus fixed peak provisioning", () => {
    const foodDelivery = WORKLOAD_PRESETS.find((p) => p.id === "food_delivery")!.workload;
    const sim = runElasticitySimulation(foodDelivery);
    expect(sim.summary.monthlyComputeFixed).toBeGreaterThan(sim.summary.monthlyComputeDelayed);
    expect(sim.summary.estimatedSavingsMonthly).toBeGreaterThan(0);
    expect(sim.summary.savingsPercentage).toBeGreaterThan(0);
    expect(sim.summary.scaleUpEventCount).toBeGreaterThan(0);
    expect(sim.summary.scaleDownEventCount).toBeGreaterThan(0);
  });

  it("all 5 built-in presets contain strictly 24 non-negative numeric values", () => {
    for (const preset of WORKLOAD_PRESETS) {
      expect(preset.workload.hourlyTraffic).toHaveLength(24);
      expect(preset.workload.hourlyTraffic.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
      const sim = runElasticitySimulation(preset.workload);
      expect(sim.rows).toHaveLength(24);
    }
  });
});
