import { OFFICIAL_RATE_CARD, SYSTEM_PARAMS, VM_TIERS } from "../constants";
import { formatINR } from "../format";
import type {
  BreakEvenResult,
  ExperimentalOptions,
  FiveWayCostResult,
  HybridOptimizerResult,
  HybridStrategyPoint,
  SimulationResult,
  WorkloadInput,
} from "../types";
import { selectOptimalVmTier } from "./costEngine";

/**
 * Hybrid Reserved + On-Demand IaaS Optimiser
 * Evaluates EVERY reserved baseline count R from 0..peakInstances:
 *   - Reserved instances R are ALWAYS billed for full 720 hours at 40% discount.
 *   - Remaining hourly demand max(0, required[h] - R) is served by On-Demand IaaS.
 */
export function runHybridOptimizer(
  workload: WorkloadInput,
  costResult: FiveWayCostResult,
  options: ExperimentalOptions = {}
): HybridOptimizerResult {
  const multiplier = options.trafficMultiplier ?? 1;
  const targetUtil = options.targetUtilisationOverride ?? SYSTEM_PARAMS.targetUtilisation;
  const traffic = workload.hourlyTraffic.map((v) => Math.max(0, v * multiplier));

  const vmTier = costResult.selectedVmTier;
  const vm = VM_TIERS[vmTier];
  const requiredByHour = traffic.map((rps) =>
    Math.max(SYSTEM_PARAMS.minInstances, Math.ceil(rps / (vm.capacityRps * targetUtil)))
  );
  const peakInstances = Math.max(...requiredByHour, SYSTEM_PARAMS.minInstances);
  const shared = costResult.sharedCosts.totalSharedMonthly;

  const curve: HybridStrategyPoint[] = [];

  for (let r = 0; r <= peakInstances; r++) {
    const reservedMonthlyCost = r * vm.reservedRatePerHour * SYSTEM_PARAMS.monthlyHours;
    let onDemandHoursDaily = 0;
    let usedReservedHoursDaily = 0;
    let overReservedHoursDaily = 0;

    for (let h = 0; h < SYSTEM_PARAMS.hoursPerDay; h++) {
      const req = requiredByHour[h];
      const usedR = Math.min(r, req);
      const od = Math.max(0, req - r);
      const idleR = Math.max(0, r - req);
      usedReservedHoursDaily += usedR;
      onDemandHoursDaily += od;
      overReservedHoursDaily += idleR;
    }

    const onDemandMonthlyCompute =
      onDemandHoursDaily * SYSTEM_PARAMS.daysPerMonth * vm.onDemandRatePerHour;
    const totalMonthlyCompute = reservedMonthlyCost + onDemandMonthlyCompute;
    const avgReservedUtilPct =
      r > 0
        ? Number(((usedReservedHoursDaily / (r * SYSTEM_PARAMS.hoursPerDay)) * 100).toFixed(1))
        : 0;

    curve.push({
      reservedInstances: r,
      reservedMonthlyCost,
      onDemandMonthlyCompute,
      totalMonthlyCompute,
      totalMonthlyWithShared: totalMonthlyCompute + shared,
      avgReservedUtilPct,
      overProvisionedReservedHoursMonthly: overReservedHoursDaily * SYSTEM_PARAMS.daysPerMonth,
    });
  }

  const bestPoint = curve.reduce((min, p) =>
    p.totalMonthlyCompute < min.totalMonthlyCompute ? p : min
  );
  const fullyOD = curve[0];
  const fullyRes = curve[curve.length - 1];

  let bestStrategy: HybridOptimizerResult["bestStrategy"] = "hybrid";
  if (bestPoint.reservedInstances === 0) bestStrategy = "fully_on_demand";
  else if (bestPoint.reservedInstances === peakInstances) bestStrategy = "fully_reserved";

  const savingsVsOnDemand = fullyOD.totalMonthlyCompute - bestPoint.totalMonthlyCompute;
  const savingsVsFullyReserved = fullyRes.totalMonthlyCompute - bestPoint.totalMonthlyCompute;

  const explanation =
    bestStrategy === "hybrid"
      ? `Reserving ${bestPoint.reservedInstances} baseline ${vm.label}${bestPoint.reservedInstances > 1 ? "s" : ""} (billed 720h at ₹${vm.reservedRatePerHour.toFixed(2)}/hr) and bursting up to ${peakInstances - bestPoint.reservedInstances} On-Demand instance${peakInstances - bestPoint.reservedInstances > 1 ? "s" : ""} saves ${formatINR(savingsVsOnDemand)}/month vs pure On-Demand elastic and ${formatINR(savingsVsFullyReserved)}/month vs pure Reserved.`
      : bestStrategy === "fully_reserved"
        ? `Because demand stays consistently high relative to peak, reserving all ${peakInstances} ${vm.label}${peakInstances > 1 ? "s" : ""} for 720 hours yields the lowest compute cost (${formatINR(bestPoint.totalMonthlyCompute)}/month), saving ${formatINR(savingsVsOnDemand)}/month vs On-Demand.`
        : `Pure On-Demand elastic scaling is lowest-cost because the reserved 720-hour commitment exceeds variable demand savings.`;

  return {
    vmTier,
    vmLabel: vm.label,
    vmCapacityRps: vm.capacityRps,
    onDemandRate: vm.onDemandRatePerHour,
    reservedRate: vm.reservedRatePerHour,
    peakInstances,
    optimalReservedInstances: bestPoint.reservedInstances,
    fullyOnDemandMonthlyCompute: fullyOD.totalMonthlyCompute,
    fullyReservedMonthlyCompute: fullyRes.totalMonthlyCompute,
    hybridMonthlyCompute: bestPoint.totalMonthlyCompute,
    hybridTotalMonthly: bestPoint.totalMonthlyWithShared,
    fullyOnDemandTotalMonthly: fullyOD.totalMonthlyWithShared,
    fullyReservedTotalMonthly: fullyRes.totalMonthlyWithShared,
    savingsVsOnDemand,
    savingsVsOnDemandPct:
      fullyOD.totalMonthlyCompute > 0
        ? Number(((savingsVsOnDemand / fullyOD.totalMonthlyCompute) * 100).toFixed(1))
        : null,
    savingsVsFullyReserved,
    savingsVsFullyReservedPct:
      fullyRes.totalMonthlyCompute > 0
        ? Number(((savingsVsFullyReserved / fullyRes.totalMonthlyCompute) * 100).toFixed(1))
        : null,
    bestStrategy,
    curve,
    explanation,
    assumptions: [
      `Reserved instances incur a non-cancellable 720-hour monthly commitment at a 40% discount (₹${vm.reservedRatePerHour.toFixed(2)}/hr).`,
      `On-Demand burst capacity tracks hourly required instances without double-counting shared storage/egress.`,
      "Scale-up delay effects are modeled separately in the 24-hour Elasticity Simulator.",
    ],
  };
}

/**
 * Break-Even & Financial Intelligence Engine
 * Computes:
 *  - On-Demand vs Reserved duty-cycle break-even (432 hours / 60% of 720h)
 *  - Cloud vs On-Premise 36-month cumulative curve (flags >400 req/s limitation)
 *  - IaaS vs PaaS per-req/s hourly cost parity
 *  - SaaS vs IaaS user-count break-even
 *  - 12-month growth forecast
 */
export function runBreakEvenAnalysis(
  workload: WorkloadInput,
  costResult: FiveWayCostResult,
  simulation: SimulationResult,
  options: ExperimentalOptions = {}
): BreakEvenResult {
  const multiplier = options.trafficMultiplier ?? 1;
  const targetUtil = options.targetUtilisationOverride ?? SYSTEM_PARAMS.targetUtilisation;
  const shared = costResult.sharedCosts.totalSharedMonthly;

  const odModel = costResult.models.find((m) => m.key === "on_demand_iaas")!;
  const resModel = costResult.models.find((m) => m.key === "reserved_iaas")!;
  const paasModel = costResult.models.find((m) => m.key === "paas")!;
  const saasModel = costResult.models.find((m) => m.key === "saas")!;
  const onPremModel = costResult.models.find((m) => m.key === "on_premise")!;

  // 1. On-Demand vs Reserved break-even
  const breakEvenHoursPerMonth =
    SYSTEM_PARAMS.monthlyHours * (1 - SYSTEM_PARAMS.reservedDiscountRate); // 432 hours!
  const vm = VM_TIERS[costResult.selectedVmTier];
  const reqByHour = workload.hourlyTraffic.map((rps) =>
    Math.max(SYSTEM_PARAMS.minInstances, Math.ceil((rps * multiplier) / (vm.capacityRps * targetUtil)))
  );
  const currentPeakInstances = Math.max(...reqByHour, 1);
  const currentEffectiveAvgInstances =
    reqByHour.reduce((sum, v) => sum + v, 0) / SYSTEM_PARAMS.hoursPerDay;
  const currentAvgDutyCycleHours =
    (currentEffectiveAvgInstances / currentPeakInstances) * SYSTEM_PARAMS.monthlyHours;
  const reservedWins = currentAvgDutyCycleHours >= breakEvenHoursPerMonth;

  // 2. Cloud vs On-Premise 36-month cumulative curve
  const onPremMonthlyFixed =
    OFFICIAL_RATE_CARD.onPremise.monthlyAmortisation + OFFICIAL_RATE_CARD.onPremise.monthlyUpkeep;
  const exceedsOnPremCapacity = !onPremModel.feasible;

  const cumulativeCurve = Array.from({ length: 37 }, (_, month) => {
    const onPremCumulative =
      month === 0
        ? OFFICIAL_RATE_CARD.onPremise.upfrontHardwareCost
        : OFFICIAL_RATE_CARD.onPremise.upfrontHardwareCost +
          month * (OFFICIAL_RATE_CARD.onPremise.monthlyUpkeep + shared);
    return {
      month,
      onPremCumulative: Math.round(onPremCumulative),
      onDemandIaasCumulative: Math.round(month * odModel.totalMonthlyCost),
      reservedIaasCumulative: Math.round(month * resModel.totalMonthlyCost),
      paasCumulative: Math.round(month * paasModel.totalMonthlyCost),
      saasCumulative: Math.round(month * saasModel.totalMonthlyCost),
    };
  });

  const findCrossMonth = (monthlyCloud: number): number | null => {
    if (exceedsOnPremCapacity) return null;
    const netMonthlyDiff = monthlyCloud - (OFFICIAL_RATE_CARD.onPremise.monthlyUpkeep + shared);
    if (netMonthlyDiff <= 0) return null;
    return Number((OFFICIAL_RATE_CARD.onPremise.upfrontHardwareCost / netMonthlyDiff).toFixed(1));
  };

  const beOD = findCrossMonth(odModel.totalMonthlyCost);
  const beRes = findCrossMonth(resModel.totalMonthlyCost);
  const bePaaS = findCrossMonth(paasModel.totalMonthlyCost);

  // 3. IaaS vs PaaS per req/s/hour
  const iaasCostPerRpsHour = vm.onDemandRatePerHour / vm.capacityRps; // 0.04
  const paasInstanceCostPerRpsHour =
    OFFICIAL_RATE_CARD.paas.ratePerInstanceHour / OFFICIAL_RATE_CARD.paas.capacityRps; // 0.04
  const ratio = paasInstanceCostPerRpsHour / iaasCostPerRpsHour;
  const winner: BreakEvenResult["iaasVsPaaS"]["winner"] =
    Math.abs(ratio - 1) < 0.001 ? "tie" : ratio < 1 ? "paas" : "iaas";

  // 4. SaaS vs IaaS user break-even
  const userBreakEvenCount = Math.ceil(
    odModel.computeCostMonthly / OFFICIAL_RATE_CARD.saas.ratePerUserMonth
  );
  const maxUserAxis = Math.max(workload.users * 1.4, userBreakEvenCount * 2.5, 500);
  const step = Math.max(10, Math.round(maxUserAxis / 10));
  const saasCurve = Array.from({ length: 11 }, (_, idx) => {
    const users = Math.max(10, idx * step);
    return {
      users,
      saasMonthly: Math.round(users * OFFICIAL_RATE_CARD.saas.ratePerUserMonth + shared),
      onDemandIaasMonthly: Math.round(odModel.totalMonthlyCost),
      reservedIaasMonthly: Math.round(resModel.totalMonthlyCost),
      paasMonthly: Math.round(paasModel.totalMonthlyCost),
    };
  });

  // 5. 12-month growth forecast
  const months = 12;
  const g = workload.monthlyGrowthRatePct / 100;
  const growthPoints = Array.from({ length: months + 1 }, (_, month) => {
    const factor = Math.pow(1 + g, month);
    const projectedPeakRps = Number((workload.peakRps * multiplier * factor).toFixed(1));
    const projectedUsers = Math.max(1, Math.round(workload.users * factor));
    const projectedStorage = workload.storageGb * factor;
    const projectedTransfer = workload.outboundTransferGb * factor;
    const projectedShared =
      projectedStorage * OFFICIAL_RATE_CARD.storage.ratePerGbMonth +
      projectedTransfer * OFFICIAL_RATE_CARD.dataTransferOut.ratePerGb;

    const tierInfo = selectOptimalVmTier(projectedPeakRps, targetUtil);
    const chosenVm = tierInfo.options.find((o) => o.tier === tierInfo.selected)!;
    const paasInst = Math.max(
      1,
      Math.ceil(projectedPeakRps / (OFFICIAL_RATE_CARD.paas.capacityRps * targetUtil))
    );

    const onPremiseCost =
      projectedPeakRps > OFFICIAL_RATE_CARD.onPremise.capacityRps
        ? null
        : Math.round(onPremMonthlyFixed + projectedShared);

    return {
      month,
      projectedPeakRps,
      projectedUsers,
      onDemandIaas: Math.round(chosenVm.onDemandMonthlyCompute + projectedShared),
      reservedIaas: Math.round(chosenVm.reservedMonthlyCompute + projectedShared),
      paas: Math.round(
        paasInst * OFFICIAL_RATE_CARD.paas.ratePerInstanceHour * SYSTEM_PARAMS.monthlyHours +
          projectedShared
      ),
      saas: Math.round(
        projectedUsers * OFFICIAL_RATE_CARD.saas.ratePerUserMonth + projectedShared
      ),
      onPremise: onPremiseCost,
    };
  });

  return {
    onDemandVsReserved: {
      discountPct: SYSTEM_PARAMS.reservedDiscountRate * 100,
      breakEvenHoursPerMonth,
      breakEvenUtilisationOfPeakPct: (breakEvenHoursPerMonth / SYSTEM_PARAMS.monthlyHours) * 100,
      monthlyHours: SYSTEM_PARAMS.monthlyHours,
      currentEffectiveAvgInstances: Number(currentEffectiveAvgInstances.toFixed(2)),
      currentPeakInstances,
      currentAvgDutyCycleHours: Number(currentAvgDutyCycleHours.toFixed(1)),
      reservedWins,
      explanation: `With a 40% Reserved discount, full-month Reserved IaaS breaks even at ${breakEvenHoursPerMonth} active hours/month (60% of 720 hours). Your current average demand represents ${currentAvgDutyCycleHours.toFixed(0)} equivalent peak hours/month — ${reservedWins ? "Reserved IaaS saves money over On-Demand." : "On-Demand elastic (or a Hybrid mix) avoids paying for idle hours."}`,
    },
    cloudVsOnPremise: {
      onPremMonthlyFixed,
      onPremCapacityRps: OFFICIAL_RATE_CARD.onPremise.capacityRps,
      exceedsOnPremCapacity,
      onPremLimitation: exceedsOnPremCapacity
        ? `Workload peak (${(workload.peakRps * multiplier).toFixed(1)} req/s) exceeds 1 Large VM equivalent (400 req/s). Additional hardware cost is not defined in the ABES rate card, so break-even cannot be computed without inventing prices.`
        : null,
      cumulativeCurve,
      breakEvenMonthVsOnDemand: beOD,
      breakEvenMonthVsReserved: beRes,
      breakEvenMonthVsPaaS: bePaaS,
      explanation: exceedsOnPremCapacity
        ? "On-premise break-even is indeterminate beyond 400 req/s because the supplied rate card omits multi-server expansion pricing."
        : `Cash break-even against upfront ₹2,40,000 hardware: ${beOD ? `${beOD} months vs On-Demand IaaS` : "On-Demand stays cheaper"}, ${beRes ? `${beRes} months vs Reserved IaaS` : "Reserved stays cheaper"}, ${bePaaS ? `${bePaaS} months vs PaaS` : "PaaS stays cheaper"}.`,
    },
    iaasVsPaaS: {
      paasInstanceCostPerRpsHour,
      iaasCostPerRpsHour,
      winner,
      ratio: Number(ratio.toFixed(2)),
      explanation: `At raw rate-card unit prices, On-Demand IaaS (₹${vm.onDemandRatePerHour}/${vm.capacityRps} req/s = ₹${iaasCostPerRpsHour.toFixed(2)}/req/s/hr) and PaaS (₹6/150 req/s = ₹${paasInstanceCostPerRpsHour.toFixed(2)}/req/s/hr) have identical unit pricing! Actual total cost differences arise from integer rounding (ceiling to whole instances) and whether Reserved IaaS (₹${(iaasCostPerRpsHour * 0.6).toFixed(3)}/req/s/hr) is used.`,
    },
    saasVsIaaSUsers: {
      userBreakEvenCount,
      currentUsers: workload.users,
      saasWinsAtCurrentUsers: saasModel.totalMonthlyCost < odModel.totalMonthlyCost,
      curve: saasCurve,
      explanation: `At ₹150/user/month, SaaS matches fixed On-Demand IaaS compute (${formatINR(odModel.computeCostMonthly)}) at roughly ${userBreakEvenCount} users. Below that threshold SaaS can be cheaper; above it per-user billing grows sharply.`,
    },
    growthForecast: {
      months,
      monthlyGrowthRatePct: workload.monthlyGrowthRatePct,
      points: growthPoints,
      note: "Deterministic compound projection based solely on your configured monthly growth rate — NOT a machine-learning forecast. On-Premise curve stops (null) if projected demand exceeds 400 req/s.",
    },
  };
}
