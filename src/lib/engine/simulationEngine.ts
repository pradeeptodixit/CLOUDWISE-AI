import {
  OFFICIAL_RATE_CARD,
  SCALE_DOWN_POLICY_DESCRIPTION,
  SYSTEM_PARAMS,
  VM_TIERS,
  type VmTierKey,
} from "../constants";
import { formatHour } from "../format";
import type {
  ExperimentalOptions,
  HourlySimulationRow,
  SimulationResult,
  WorkloadInput,
} from "../types";
import { selectOptimalVmTier } from "./costEngine";

/**
 * 24-Hour Elasticity & Autoscaling Simulator
 * Strictly enforces:
 *   - Exactly 24 hourly traffic values (00:00..23:00)
 *   - Target utilisation: 70% (official)
 *   - Minimum instances: 1 (official)
 *   - Scale-up delay: 1 hour (instance requested at hour H becomes available at hour H+1)
 */
export function runElasticitySimulation(
  workload: WorkloadInput,
  options: ExperimentalOptions = {}
): SimulationResult {
  if (workload.hourlyTraffic.length !== SYSTEM_PARAMS.hoursPerDay) {
    throw new Error("Hourly traffic profile must contain exactly 24 numeric values.");
  }

  const targetUtil = options.targetUtilisationOverride ?? SYSTEM_PARAMS.targetUtilisation;
  const multiplier = options.trafficMultiplier ?? 1;
  const traffic = workload.hourlyTraffic.map((v) => Math.max(0, v * multiplier));

  const peakRps = Math.max(...traffic, 0.1);
  const avgRps = traffic.reduce((sum, v) => sum + v, 0) / SYSTEM_PARAMS.hoursPerDay;

  const platform: "iaas" | "paas" = options.simulationPlatform ?? "iaas";
  let instanceCapacityRps: number;
  let hourlyRatePerInstance: number;
  let platformLabel: string;
  let vmTier: VmTierKey | undefined;

  if (platform === "paas") {
    instanceCapacityRps = OFFICIAL_RATE_CARD.paas.capacityRps;
    hourlyRatePerInstance = OFFICIAL_RATE_CARD.paas.ratePerInstanceHour;
    platformLabel = "PaaS Instance (150 req/s, ₹6/hr)";
  } else {
    const autoTier = selectOptimalVmTier(peakRps, targetUtil).selected;
    vmTier = options.simulationVmTier ?? autoTier;
    const spec = VM_TIERS[vmTier];
    instanceCapacityRps = spec.capacityRps;
    hourlyRatePerInstance = spec.onDemandRatePerHour;
    platformLabel = `${spec.label} (${spec.capacityRps} req/s, ₹${spec.onDemandRatePerHour}/hr)`;
  }

  const calcRequired = (rps: number) =>
    Math.max(
      SYSTEM_PARAMS.minInstances,
      Math.ceil(rps / (instanceCapacityRps * targetUtil))
    );

  const requiredByHour = traffic.map(calcRequired);
  const peakRequiredInstances = Math.max(...requiredByHour, SYSTEM_PARAMS.minInstances);

  // Initialize hour 0 at steady-state midnight baseline (documented explicitly)
  let currentAvailable = Math.max(SYSTEM_PARAMS.minInstances, requiredByHour[0]);
  let pendingArrivalFlag = false;

  let cumulativeCostDelayed = 0;
  let cumulativeCostFixed = 0;
  let cumulativeCostIdeal = 0;

  let totalInstanceHoursDelayedDaily = 0;
  let totalInstanceHoursFixedDaily = 0;
  let totalInstanceHoursIdealDaily = 0;
  let overProvisionedInstanceHoursDaily = 0;
  let utilisationSum = 0;
  let underProvisionedHours = 0;
  let targetSlaBreachHours = 0;
  let hardOverloadHours = 0;
  let scaleUpEventCount = 0;
  let scaleDownEventCount = 0;
  let worstBreachHour: number | null = null;
  let worstOverloadPct = 0;

  const rows: HourlySimulationRow[] = [];

  for (let hour = 0; hour < SYSTEM_PARAMS.hoursPerDay; hour++) {
    const incomingRps = Number(traffic[hour].toFixed(2));
    const required = requiredByHour[hour];
    const available = currentAvailable;
    const capacityRps = available * instanceCapacityRps;

    const rawUtilisationPct = capacityRps > 0 ? (incomingRps / capacityRps) * 100 : 0;
    const utilisationPct = Math.min(100, rawUtilisationPct);
    const excessCapacityRps = Math.max(0, capacityRps - incomingRps);
    const excessInstances = Math.max(0, available - required);

    const targetSlaBreach = available < required;
    const hardOverload = incomingRps > capacityRps;

    if (targetSlaBreach) {
      underProvisionedHours++;
      targetSlaBreachHours++;
      if (rawUtilisationPct > worstOverloadPct) {
        worstOverloadPct = Number(rawUtilisationPct.toFixed(1));
        worstBreachHour = hour;
      }
    }
    if (hardOverload) {
      hardOverloadHours++;
    }

    // Decide scaling action for hour H+1 (strict 1-hour scale-up delay!)
    let scalingAction: HourlySimulationRow["scalingAction"] = pendingArrivalFlag
      ? "SCALE_UP_ARRIVED"
      : "HOLD";
    let scalingDelta = 0;
    let nextAvailable = available;

    if (required > available) {
      scalingAction = "SCALE_UP_REQUESTED";
      scalingDelta = required - available;
      nextAvailable = required; // Becomes available ONLY at hour H+1!
      scaleUpEventCount++;
      pendingArrivalFlag = true;
    } else if (required < available) {
      scalingAction = "SCALE_DOWN";
      scalingDelta = required - available; // negative
      nextAvailable = required; // Documented immediate scale-down policy at next boundary
      scaleDownEventCount++;
      pendingArrivalFlag = false;
    } else {
      pendingArrivalFlag = false;
    }

    const hourlyCostDelayed = available * hourlyRatePerInstance;
    const hourlyCostFixed = peakRequiredInstances * hourlyRatePerInstance;
    const hourlyCostIdealZeroDelay = required * hourlyRatePerInstance;

    cumulativeCostDelayed += hourlyCostDelayed;
    cumulativeCostFixed += hourlyCostFixed;
    cumulativeCostIdeal += hourlyCostIdealZeroDelay;

    totalInstanceHoursDelayedDaily += available;
    totalInstanceHoursFixedDaily += peakRequiredInstances;
    totalInstanceHoursIdealDaily += required;
    overProvisionedInstanceHoursDaily += excessInstances;
    utilisationSum += utilisationPct;

    rows.push({
      hour,
      label: formatHour(hour),
      incomingRps,
      requiredInstances: required,
      availableInstances: available,
      fixedPeakInstances: peakRequiredInstances,
      capacityRps,
      utilisationPct: Number(utilisationPct.toFixed(1)),
      rawUtilisationPct: Number(rawUtilisationPct.toFixed(1)),
      excessCapacityRps: Number(excessCapacityRps.toFixed(1)),
      excessInstances,
      scalingAction,
      scalingDelta,
      pendingForNextHour: nextAvailable,
      targetSlaBreach,
      hardOverload,
      hourlyCostDelayed,
      cumulativeCostDelayed,
      hourlyCostFixed,
      cumulativeCostFixed,
      hourlyCostIdealZeroDelay,
      cumulativeCostIdealZeroDelay: cumulativeCostIdeal,
    });

    currentAvailable = nextAvailable;
  }

  const days = SYSTEM_PARAMS.daysPerMonth; // 30 days => 720 hours
  const monthlyComputeDelayed = cumulativeCostDelayed * days;
  const monthlyComputeFixed = cumulativeCostFixed * days;
  const monthlyComputeIdeal = cumulativeCostIdeal * days;
  const estimatedSavingsMonthly = monthlyComputeFixed - monthlyComputeDelayed;
  const savingsPercentage =
    monthlyComputeFixed > 0
      ? Number(((estimatedSavingsMonthly / monthlyComputeFixed) * 100).toFixed(1))
      : null;

  return {
    platform,
    platformLabel,
    vmTier,
    instanceCapacityRps,
    hourlyRatePerInstance,
    targetUtilisation: targetUtil,
    minInstances: SYSTEM_PARAMS.minInstances,
    scaleUpDelayHours: SYSTEM_PARAMS.scaleUpDelayHours,
    scaleDownPolicy: SCALE_DOWN_POLICY_DESCRIPTION,
    peakRps: Number(peakRps.toFixed(1)),
    avgRps: Number(avgRps.toFixed(1)),
    peakRequiredInstances,
    rows,
    summary: {
      totalInstanceHoursDelayedDaily,
      totalInstanceHoursFixedDaily,
      totalInstanceHoursIdealDaily,
      monthlyComputeDelayed,
      monthlyComputeFixed,
      monthlyComputeIdeal,
      estimatedSavingsMonthly,
      savingsPercentage,
      overProvisionedInstanceHoursDaily,
      avgUtilisationPct: Number((utilisationSum / SYSTEM_PARAMS.hoursPerDay).toFixed(1)),
      underProvisionedHours,
      targetSlaBreachHours,
      hardOverloadHours,
      scaleUpEventCount,
      scaleDownEventCount,
      worstBreachHour,
      worstOverloadPct,
    },
    disclaimer:
      "Simulation results reflect hourly discrete-step modeling under the ABES Cloud fixed parameters (70% target utilisation, minimum 1 instance, 1-hour scale-up delay). Real-world traffic exhibits sub-minute bursts and does not guarantee a production SLA.",
  };
}
