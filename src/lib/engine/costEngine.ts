import {
  OFFICIAL_RATE_CARD,
  SYSTEM_PARAMS,
  VM_TIERS,
  type VmTierKey,
} from "../constants";
import { formatINR } from "../format";
import type {
  CalculationTraceStep,
  CostModelKey,
  ExperimentalOptions,
  FiveWayCostResult,
  ModelCostBreakdown,
  VmTierComparison,
  WorkloadInput,
} from "../types";

export function selectOptimalVmTier(
  peakRps: number,
  targetUtilisation: number
): { selected: VmTierKey; options: VmTierComparison[] } {
  const keys: VmTierKey[] = ["small", "medium", "large"];
  const options: VmTierComparison[] = keys.map((tier) => {
    const spec = VM_TIERS[tier];
    const requiredInstances = Math.max(
      SYSTEM_PARAMS.minInstances,
      Math.ceil(peakRps / (spec.capacityRps * targetUtilisation))
    );
    const totalCapacityRps = requiredInstances * spec.capacityRps;
    return {
      tier,
      label: spec.label,
      vcpu: spec.vcpu,
      ramGb: spec.ramGb,
      capacityRps: spec.capacityRps,
      requiredInstances,
      onDemandMonthlyCompute:
        requiredInstances * spec.onDemandRatePerHour * SYSTEM_PARAMS.monthlyHours,
      reservedMonthlyCompute:
        requiredInstances * spec.reservedRatePerHour * SYSTEM_PARAMS.monthlyHours,
      totalCapacityRps,
      peakUtilisationPct: Number(((peakRps / totalCapacityRps) * 100).toFixed(1)),
      selected: false,
    };
  });

  // Choose lowest monthly compute; tie-break by fewest instances (lower ops overhead), then smallest VM tier
  const sorted = [...options].sort((a, b) => {
    if (Math.abs(a.onDemandMonthlyCompute - b.onDemandMonthlyCompute) > 0.01) {
      return a.onDemandMonthlyCompute - b.onDemandMonthlyCompute;
    }
    if (a.requiredInstances !== b.requiredInstances) {
      return a.requiredInstances - b.requiredInstances;
    }
    return a.capacityRps - b.capacityRps;
  });

  const selected = sorted[0].tier;
  for (const opt of options) {
    opt.selected = opt.tier === selected;
  }
  return { selected, options };
}

export function calculateFiveWayCosts(
  workload: WorkloadInput,
  options: ExperimentalOptions = {}
): FiveWayCostResult {
  const multiplier = options.trafficMultiplier ?? 1;
  const targetUtil = options.targetUtilisationOverride ?? SYSTEM_PARAMS.targetUtilisation;
  const isExperimentalUtilisation =
    options.targetUtilisationOverride !== undefined &&
    Math.abs(options.targetUtilisationOverride - SYSTEM_PARAMS.targetUtilisation) > 0.0001;

  const effectivePeakRps = Math.max(0.1, workload.peakRps * multiplier);
  const effectiveAvgRps = Math.max(
    0.1,
    (workload.hourlyTraffic.reduce((a, b) => a + b, 0) / 24) * multiplier
  );
  const secondsPerMonth = SYSTEM_PARAMS.monthlyHours * 3600;
  const estimatedMonthlyRequests = effectiveAvgRps * secondsPerMonth;
  const millionRequests = estimatedMonthlyRequests / 1_000_000;

  // Shared costs (identical across all 5 models — zero double counting)
  const storageCostMonthly = workload.storageGb * OFFICIAL_RATE_CARD.storage.ratePerGbMonth;
  const transferCostMonthly =
    workload.outboundTransferGb * OFFICIAL_RATE_CARD.dataTransferOut.ratePerGb;
  const totalSharedMonthly = storageCostMonthly + transferCostMonthly;

  const { selected: autoVmTier, options: vmTierOptions } = selectOptimalVmTier(
    effectivePeakRps,
    targetUtil
  );
  const chosenTier: VmTierKey = options.simulationVmTier ?? autoVmTier;
  const chosenVm = VM_TIERS[chosenTier];
  const vmInstances = Math.max(
    SYSTEM_PARAMS.minInstances,
    Math.ceil(effectivePeakRps / (chosenVm.capacityRps * targetUtil))
  );

  // Update selected flag if user overrode tier
  for (const opt of vmTierOptions) {
    opt.selected = opt.tier === chosenTier;
  }

  // 1. On-demand IaaS
  const onDemandCompute = vmInstances * chosenVm.onDemandRatePerHour * SYSTEM_PARAMS.monthlyHours;
  const onDemandTotal = onDemandCompute + totalSharedMonthly;
  const onDemandTrace: CalculationTraceStep[] = [
    {
      label: "Required VM instances",
      formula: "max(1, ceil(peakRps / (vmCapacity × targetUtil)))",
      values: `max(1, ceil(${effectivePeakRps.toFixed(1)} / (${chosenVm.capacityRps} × ${targetUtil.toFixed(2)})))`,
      result: `${vmInstances} × ${chosenVm.label}`,
    },
    {
      label: "Monthly compute cost",
      formula: "instances × hourlyRate × 720 hours",
      values: `${vmInstances} × ₹${chosenVm.onDemandRatePerHour} × ${SYSTEM_PARAMS.monthlyHours}`,
      result: formatINR(onDemandCompute, true),
    },
    {
      label: "Shared storage & egress",
      formula: "(storageGB × ₹2) + (outboundGB × ₹5)",
      values: `(${workload.storageGb} × ₹2) + (${workload.outboundTransferGb} × ₹5)`,
      result: formatINR(totalSharedMonthly, true),
    },
    {
      label: "Total monthly cost",
      formula: "compute + storage + dataTransfer",
      values: `${formatINR(onDemandCompute)} + ${formatINR(storageCostMonthly)} + ${formatINR(transferCostMonthly)}`,
      result: formatINR(onDemandTotal, true),
    },
  ];

  // 2. Reserved IaaS (40% discount, ALL 720 hours billed)
  const reservedRate = chosenVm.reservedRatePerHour;
  const reservedCompute = vmInstances * reservedRate * SYSTEM_PARAMS.monthlyHours;
  const reservedTotal = reservedCompute + totalSharedMonthly;
  const reservedTrace: CalculationTraceStep[] = [
    {
      label: "Discounted hourly rate",
      formula: "onDemandRate × (1 − 0.40)",
      values: `₹${chosenVm.onDemandRatePerHour} × 0.60`,
      result: `₹${reservedRate.toFixed(2)}/hour`,
    },
    {
      label: "Mandatory 720-hour commitment",
      formula: "instances × reservedRate × 720 hours",
      values: `${vmInstances} × ₹${reservedRate.toFixed(2)} × ${SYSTEM_PARAMS.monthlyHours}`,
      result: formatINR(reservedCompute, true),
    },
    {
      label: "Shared storage & egress",
      formula: "(storageGB × ₹2) + (outboundGB × ₹5)",
      values: `${formatINR(storageCostMonthly)} + ${formatINR(transferCostMonthly)}`,
      result: formatINR(totalSharedMonthly, true),
    },
    {
      label: "Total monthly cost",
      formula: "reservedCompute + storage + dataTransfer",
      values: `${formatINR(reservedCompute)} + ${formatINR(totalSharedMonthly)}`,
      result: formatINR(reservedTotal, true),
    },
  ];

  // 3. PaaS (150 req/s per instance, ₹6/instance/hour, 720h constant provisioning)
  const paasInstances = Math.max(
    SYSTEM_PARAMS.minInstances,
    Math.ceil(effectivePeakRps / (OFFICIAL_RATE_CARD.paas.capacityRps * targetUtil))
  );
  const paasCompute =
    paasInstances * OFFICIAL_RATE_CARD.paas.ratePerInstanceHour * SYSTEM_PARAMS.monthlyHours;
  const paasTotal = paasCompute + totalSharedMonthly;
  const paasTrace: CalculationTraceStep[] = [
    {
      label: "Required PaaS instances",
      formula: "max(1, ceil(peakRps / (150 × targetUtil)))",
      values: `max(1, ceil(${effectivePeakRps.toFixed(1)} / (150 × ${targetUtil.toFixed(2)})))`,
      result: `${paasInstances} instance${paasInstances > 1 ? "s" : ""}`,
    },
    {
      label: "Monthly compute (720h constant)",
      formula: "instances × ₹6/hr × 720 hours",
      values: `${paasInstances} × ₹6 × ${SYSTEM_PARAMS.monthlyHours}`,
      result: formatINR(paasCompute, true),
    },
    {
      label: "Shared storage & egress",
      formula: "(storageGB × ₹2) + (outboundGB × ₹5)",
      values: `${formatINR(storageCostMonthly)} + ${formatINR(transferCostMonthly)}`,
      result: formatINR(totalSharedMonthly, true),
    },
    {
      label: "Total monthly cost",
      formula: "paasCompute + storage + dataTransfer",
      values: `${formatINR(paasCompute)} + ${formatINR(totalSharedMonthly)}`,
      result: formatINR(paasTotal, true),
    },
  ];

  // 4. SaaS (₹150/user/month, unlimited request capacity per rate card)
  const saasCompute = workload.users * OFFICIAL_RATE_CARD.saas.ratePerUserMonth;
  const saasTotal = saasCompute + totalSharedMonthly;
  const saasTrace: CalculationTraceStep[] = [
    {
      label: "Per-user subscription cost",
      formula: "users × ₹150/user/month",
      values: `${workload.users.toLocaleString("en-IN")} × ₹150`,
      result: formatINR(saasCompute, true),
    },
    {
      label: "Request capacity rule",
      formula: "Official rate card specification",
      values: "Unlimited request capacity (no cap invented)",
      result: "No scaling instance limit",
    },
    {
      label: "Shared storage & egress",
      formula: "(storageGB × ₹2) + (outboundGB × ₹5)",
      values: `${formatINR(storageCostMonthly)} + ${formatINR(transferCostMonthly)}`,
      result: formatINR(totalSharedMonthly, true),
    },
    {
      label: "Total monthly cost",
      formula: "subscription + storage + dataTransfer",
      values: `${formatINR(saasCompute)} + ${formatINR(totalSharedMonthly)}`,
      result: formatINR(saasTotal, true),
    },
  ];

  // 5. On-Premise (₹2,40,000 / 36 months + ₹3,000 upkeep + shared; 1 Large VM equiv = 400 req/s)
  const onPremAmort = OFFICIAL_RATE_CARD.onPremise.monthlyAmortisation; // 6666.6667
  const onPremUpkeep = OFFICIAL_RATE_CARD.onPremise.monthlyUpkeep; // 3000
  const onPremTotal = onPremAmort + onPremUpkeep + totalSharedMonthly;
  const onPremCapacity = OFFICIAL_RATE_CARD.onPremise.capacityRps;
  const onPremTargetSafe = onPremCapacity * targetUtil;
  const exceedsHardCapacity = effectivePeakRps > onPremCapacity;
  const exceedsTargetCapacity = effectivePeakRps > onPremTargetSafe && !exceedsHardCapacity;

  const onPremFeasibilityNote = exceedsHardCapacity
    ? `Peak demand (${effectivePeakRps.toFixed(1)} req/s) exceeds one Large VM equivalent (${onPremCapacity} req/s). The supplied ABES Cloud rate card does not define the cost of additional on-premise hardware; no expansion price has been invented.`
    : exceedsTargetCapacity
      ? `Peak demand (${effectivePeakRps.toFixed(1)} req/s) fits within raw 400 req/s capacity but exceeds the ${(targetUtil * 100).toFixed(0)}% target utilisation threshold (${onPremTargetSafe.toFixed(0)} req/s), creating headroom risk.`
      : null;

  const onPremTrace: CalculationTraceStep[] = [
    {
      label: "Monthly hardware amortisation",
      formula: "₹2,40,000 / 36 months",
      values: "240000 / 36",
      result: formatINR(onPremAmort, true),
    },
    {
      label: "Power & maintenance upkeep",
      formula: "Fixed monthly upkeep from rate card",
      values: "₹3,000/month",
      result: formatINR(onPremUpkeep, true),
    },
    {
      label: "Shared storage & egress",
      formula: "(storageGB × ₹2) + (outboundGB × ₹5)",
      values: `${formatINR(storageCostMonthly)} + ${formatINR(transferCostMonthly)}`,
      result: formatINR(totalSharedMonthly, true),
    },
    {
      label: "Total monthly cost",
      formula: "amortisation + upkeep + storage + dataTransfer",
      values: `${formatINR(onPremAmort, true)} + ₹3,000 + ${formatINR(totalSharedMonthly)}`,
      result: formatINR(onPremTotal, true),
    },
  ];

  const rawModels: Omit<
    ModelCostBreakdown,
    "differenceFromCheapestFeasible" | "percentageAboveCheapest"
  >[] = [
    {
      key: "on_demand_iaas",
      name: "On-Demand IaaS",
      shortName: "OD IaaS",
      serviceCategory: "iaas",
      feasible: true,
      feasibilityNote: null,
      vmTier: chosenTier,
      instanceCount: vmInstances,
      capacityRpsPerInstance: chosenVm.capacityRps,
      totalCapacityRps: vmInstances * chosenVm.capacityRps,
      hourlyComputeRate: vmInstances * chosenVm.onDemandRatePerHour,
      billedHours: SYSTEM_PARAMS.monthlyHours,
      computeCostMonthly: onDemandCompute,
      amortisationMonthly: 0,
      upkeepMonthly: 0,
      storageCostMonthly,
      transferCostMonthly,
      totalMonthlyCost: onDemandTotal,
      annualCost: onDemandTotal * 12,
      costPerUserMonthly: onDemandTotal / workload.users,
      costPerMillionRequests: millionRequests > 0 ? onDemandTotal / millionRequests : null,
      tags: ["Highest Control", "Elastic Pay-as-you-go"],
      calculationTrace: onDemandTrace,
    },
    {
      key: "reserved_iaas",
      name: "Reserved IaaS (40% off)",
      shortName: "Res. IaaS",
      serviceCategory: "iaas",
      feasible: true,
      feasibilityNote:
        "Requires a 720-hour/month billing commitment even when workload demand drops below reserved capacity.",
      vmTier: chosenTier,
      instanceCount: vmInstances,
      capacityRpsPerInstance: chosenVm.capacityRps,
      totalCapacityRps: vmInstances * chosenVm.capacityRps,
      hourlyComputeRate: vmInstances * reservedRate,
      billedHours: SYSTEM_PARAMS.monthlyHours,
      computeCostMonthly: reservedCompute,
      amortisationMonthly: 0,
      upkeepMonthly: 0,
      storageCostMonthly,
      transferCostMonthly,
      totalMonthlyCost: reservedTotal,
      annualCost: reservedTotal * 12,
      costPerUserMonthly: reservedTotal / workload.users,
      costPerMillionRequests: millionRequests > 0 ? reservedTotal / millionRequests : null,
      tags: ["Highest Control", "40% Discount"],
      calculationTrace: reservedTrace,
    },
    {
      key: "paas",
      name: "PaaS (Managed Platform)",
      shortName: "PaaS",
      serviceCategory: "paas",
      feasible: true,
      feasibilityNote: null,
      instanceCount: paasInstances,
      capacityRpsPerInstance: OFFICIAL_RATE_CARD.paas.capacityRps,
      totalCapacityRps: paasInstances * OFFICIAL_RATE_CARD.paas.capacityRps,
      hourlyComputeRate: paasInstances * OFFICIAL_RATE_CARD.paas.ratePerInstanceHour,
      billedHours: SYSTEM_PARAMS.monthlyHours,
      computeCostMonthly: paasCompute,
      amortisationMonthly: 0,
      upkeepMonthly: 0,
      storageCostMonthly,
      transferCostMonthly,
      totalMonthlyCost: paasTotal,
      annualCost: paasTotal * 12,
      costPerUserMonthly: paasTotal / workload.users,
      costPerMillionRequests: millionRequests > 0 ? paasTotal / millionRequests : null,
      tags: ["Most Scalable", "Managed Runtime"],
      calculationTrace: paasTrace,
    },
    {
      key: "saas",
      name: "SaaS (Per-User)",
      shortName: "SaaS",
      serviceCategory: "saas",
      feasible: true,
      feasibilityNote:
        "Unlimited request capacity per official rate card; cost scales strictly with registered user count.",
      instanceCount: 1,
      capacityRpsPerInstance: null,
      totalCapacityRps: null,
      hourlyComputeRate: null,
      billedHours: SYSTEM_PARAMS.monthlyHours,
      computeCostMonthly: saasCompute,
      amortisationMonthly: 0,
      upkeepMonthly: 0,
      storageCostMonthly,
      transferCostMonthly,
      totalMonthlyCost: saasTotal,
      annualCost: saasTotal * 12,
      costPerUserMonthly: saasTotal / workload.users,
      costPerMillionRequests: millionRequests > 0 ? saasTotal / millionRequests : null,
      tags: ["Lowest Ops Burden", "Unlimited RPS"],
      calculationTrace: saasTrace,
    },
    {
      key: "on_premise",
      name: "On-Premise Server",
      shortName: "On-Prem",
      serviceCategory: "on_premise",
      feasible: !exceedsHardCapacity,
      feasibilityNote: onPremFeasibilityNote,
      instanceCount: 1,
      capacityRpsPerInstance: onPremCapacity,
      totalCapacityRps: onPremCapacity,
      hourlyComputeRate: null,
      billedHours: SYSTEM_PARAMS.monthlyHours,
      computeCostMonthly: 0,
      amortisationMonthly: onPremAmort,
      upkeepMonthly: onPremUpkeep,
      storageCostMonthly,
      transferCostMonthly,
      totalMonthlyCost: onPremTotal,
      annualCost: onPremTotal * 12,
      costPerUserMonthly: onPremTotal / workload.users,
      costPerMillionRequests: millionRequests > 0 ? onPremTotal / millionRequests : null,
      tags: exceedsHardCapacity ? ["Exceeds Capacity"] : ["Fixed CapEx", "Full Ownership"],
      calculationTrace: onPremTrace,
    },
  ];

  // Determine cheapest FEASIBLE alternative
  const feasibleModels = rawModels.filter((m) => m.feasible);
  const cheapestFeasible = feasibleModels.reduce((min, m) =>
    m.totalMonthlyCost < min.totalMonthlyCost ? m : min
  );

  const models: ModelCostBreakdown[] = rawModels.map((m) => {
    const diff = m.totalMonthlyCost - cheapestFeasible.totalMonthlyCost;
    const pct =
      cheapestFeasible.totalMonthlyCost > 0
        ? (diff / cheapestFeasible.totalMonthlyCost) * 100
        : null;
    const tags = [...m.tags];
    if (m.key === cheapestFeasible.key && m.feasible) {
      tags.unshift("Cheapest Feasible");
    }
    return {
      ...m,
      differenceFromCheapestFeasible: diff,
      percentageAboveCheapest: pct,
      tags,
    };
  });

  // Budget Guardrail
  const budget = workload.monthlyBudgetInr;
  let budgetGuardrail: FiveWayCostResult["budgetGuardrail"];
  if (budget === null || budget <= 0) {
    budgetGuardrail = {
      budgetInr: null,
      status: "no_budget",
      recommendedModelMonthlyCost: null,
      overrunAmount: null,
      feasibleWithinBudget: feasibleModels.map((m) => m.key),
      explanation: "No monthly budget ceiling configured. Add a budget to activate overrun alerts.",
    };
  } else {
    const within = feasibleModels.filter((m) => m.totalMonthlyCost <= budget).map((m) => m.key);
    const minCost = cheapestFeasible.totalMonthlyCost;
    if (within.length === feasibleModels.length) {
      budgetGuardrail = {
        budgetInr: budget,
        status: "within_budget",
        recommendedModelMonthlyCost: minCost,
        overrunAmount: 0,
        feasibleWithinBudget: within,
        explanation: `All ${feasibleModels.length} feasible pricing models fit comfortably within the ${formatINR(budget)}/month budget.`,
      };
    } else if (within.length > 0) {
      budgetGuardrail = {
        budgetInr: budget,
        status: "partial_feasible",
        recommendedModelMonthlyCost: minCost,
        overrunAmount: 0,
        feasibleWithinBudget: within,
        explanation: `${within.length} of ${feasibleModels.length} feasible models stay within ${formatINR(budget)}/month. Lowest feasible option is ${cheapestFeasible.name} at ${formatINR(minCost)}/month.`,
      };
    } else {
      budgetGuardrail = {
        budgetInr: budget,
        status: "over_budget",
        recommendedModelMonthlyCost: minCost,
        overrunAmount: minCost - budget,
        feasibleWithinBudget: [],
        explanation: `No feasible model fits inside ${formatINR(budget)}/month. Even the cheapest feasible option (${cheapestFeasible.name}) exceeds budget by ${formatINR(minCost - budget)}/month.`,
      };
    }
  }

  // Cost Autopsy
  const costAutopsy = models.map((m) => {
    const rawSegments = [
      {
        name:
          m.key === "reserved_iaas"
            ? "Reserved Commitment (720h)"
            : m.key === "saas"
              ? "Per-User Subscription"
              : "Compute",
        amount: m.computeCostMonthly,
      },
      { name: "Hardware Amortisation (36m)", amount: m.amortisationMonthly },
      { name: "Power & Maintenance Upkeep", amount: m.upkeepMonthly },
      { name: "Storage (₹2/GB)", amount: m.storageCostMonthly },
      { name: "Data Transfer Out (₹5/GB)", amount: m.transferCostMonthly },
    ].filter((s) => s.amount > 0);

    const segments = rawSegments.map((s) => ({
      ...s,
      percentage: m.totalMonthlyCost > 0 ? Number(((s.amount / m.totalMonthlyCost) * 100).toFixed(1)) : 0,
    }));
    const biggest = segments.reduce((max, s) => (s.amount > max.amount ? s : max), segments[0]);
    return {
      modelKey: m.key,
      modelName: m.name,
      total: m.totalMonthlyCost,
      biggestDriver: biggest ? `${biggest.name} (${biggest.percentage}%)` : "None",
      segments,
    };
  });

  return {
    models,
    vmTierOptions,
    selectedVmTier: chosenTier,
    sharedCosts: {
      storageGb: workload.storageGb,
      storageRate: OFFICIAL_RATE_CARD.storage.ratePerGbMonth,
      storageCostMonthly,
      outboundTransferGb: workload.outboundTransferGb,
      transferRate: OFFICIAL_RATE_CARD.dataTransferOut.ratePerGb,
      transferCostMonthly,
      totalSharedMonthly,
    },
    cheapestFeasibleKey: cheapestFeasible.key,
    estimatedMonthlyRequests,
    targetUtilisationUsed: targetUtil,
    isExperimentalUtilisation,
    budgetGuardrail,
    costAutopsy,
  };
}
