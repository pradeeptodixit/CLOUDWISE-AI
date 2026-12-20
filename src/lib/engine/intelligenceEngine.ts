import { PROJECT_META } from "../constants";
import { formatINR, getCostModelLabel, getDeploymentLabel, getServiceModelLabel } from "../format";
import type {
  BreakEvenResult,
  DecisionDNA,
  DecisionEvidenceRecord,
  DeploymentModelAdvice,
  EfficiencyScore,
  FiveWayCostResult,
  HybridOptimizerResult,
  IntelligenceInsight,
  RiskItem,
  ServiceModelAdvice,
  SimulationResult,
  StabilityFlip,
  WasteFinding,
  WorkloadInput,
} from "../types";
import { adviseDeploymentModel, adviseServiceModel } from "./advisorEngine";
import { calculateFiveWayCosts } from "./costEngine";

export function buildDecisionDNA(workload: WorkloadInput): DecisionDNA {
  const avg = workload.hourlyTraffic.reduce((a, b) => a + b, 0) / 24;
  const burstRatio = avg > 0 ? workload.peakRps / avg : 1;

  const scalability = Math.min(100, Math.round(30 + burstRatio * 20));
  const predictability = Math.max(15, Math.min(100, Math.round(115 - burstRatio * 22)));

  const levelMap = { low: 25, medium: 60, high: 95 };
  const control = levelMap[workload.controlRequirement];
  const dataSensitivity = levelMap[workload.dataSensitivity];
  const managementEffort =
    workload.operationalComplexityPreference === "full_control"
      ? 90
      : workload.operationalComplexityPreference === "balanced"
        ? 55
        : 20;

  let costSensitivity = 65;
  if (workload.monthlyBudgetInr !== null && workload.monthlyBudgetInr > 0) {
    costSensitivity = Math.min(100, Math.max(35, Math.round(100 - workload.monthlyBudgetInr / 2000)));
  }

  return {
    axes: [
      { metric: "Scalability", score: scalability, description: `Peak/avg traffic ratio ${burstRatio.toFixed(2)}×` },
      { metric: "Cost Sensitivity", score: costSensitivity, description: workload.monthlyBudgetInr ? `Budget ceiling ${formatINR(workload.monthlyBudgetInr)}` : "No explicit budget cap" },
      { metric: "Control", score: control, description: `${workload.controlRequirement} infrastructure control need` },
      { metric: "Ops Willingness", score: managementEffort, description: `Preference: ${workload.operationalComplexityPreference.replace("_", " ")}` },
      { metric: "Data Sensitivity", score: dataSensitivity, description: `${workload.dataSensitivity} sensitivity / ${workload.dataResidency} residency` },
      { metric: "Predictability", score: predictability, description: burstRatio > 2.2 ? "Highly bursty load" : "Moderately steady load" },
    ],
    summary: `Workload profile emphasizes ${dataSensitivity >= 80 ? "strict data governance" : "agile delivery"}, ${burstRatio >= 2.2 ? "elastic burst scaling" : "steady baseline efficiency"}, and ${managementEffort <= 30 ? "low operations overhead" : managementEffort >= 80 ? "hands-on engineering control" : "balanced managed control"}.`,
  };
}

export function detectCloudWaste(
  workload: WorkloadInput,
  cost: FiveWayCostResult,
  simulation: SimulationResult,
  hybrid: HybridOptimizerResult
): WasteFinding[] {
  const findings: WasteFinding[] = [];

  // 1. Fixed peak vs elastic over-provisioning
  if (simulation.summary.estimatedSavingsMonthly > 500) {
    findings.push({
      id: "waste-fixed-peak",
      severity: simulation.summary.estimatedSavingsMonthly > 8000 ? "high" : "medium",
      category: "Over-Provisioning",
      title: "Fixed peak provisioning leaves idle capacity off-peak",
      detail: `Holding ${simulation.peakRequiredInstances} instances 24×7 wastes ${simulation.summary.overProvisionedInstanceHoursDaily.toFixed(0)} instance-hours/day compared to elastic scaling (${simulation.summary.avgUtilisationPct}% average utilisation).`,
      potentialMonthlySavingsInr: Math.round(simulation.summary.estimatedSavingsMonthly),
      evidence: `Fixed peak ${formatINR(simulation.summary.monthlyComputeFixed)}/mo vs elastic delayed ${formatINR(simulation.summary.monthlyComputeDelayed)}/mo`,
    });
  }

  // 2. Pure On-Demand vs Hybrid Reserved optimisation
  if (hybrid.savingsVsOnDemand > 300) {
    findings.push({
      id: "waste-no-reserved",
      severity: hybrid.savingsVsOnDemand > 5000 ? "high" : "medium",
      category: "Unoptimised Commitment",
      title: `Baseline demand lacks Reserved IaaS commitment (${hybrid.optimalReservedInstances} instance${hybrid.optimalReservedInstances > 1 ? "s" : ""})`,
      detail: hybrid.explanation,
      potentialMonthlySavingsInr: Math.round(hybrid.savingsVsOnDemand),
      evidence: `Hybrid ${formatINR(hybrid.hybridMonthlyCompute)}/mo vs pure OD ${formatINR(hybrid.fullyOnDemandMonthlyCompute)}/mo`,
    });
  }

  // 3. Low average utilisation
  if (simulation.summary.avgUtilisationPct < 35) {
    findings.push({
      id: "waste-low-util",
      severity: "medium",
      category: "Low Utilisation",
      title: `Average simulated utilisation is only ${simulation.summary.avgUtilisationPct}%`,
      detail: "Traffic dips sharply outside peak hours. Consider keeping minimum baseline instances small and shifting non-urgent batch jobs into off-peak hours.",
      potentialMonthlySavingsInr: null,
      evidence: `Mean load ${simulation.avgRps} req/s vs peak ${simulation.peakRps} req/s`,
    });
  }

  // 4. Expensive SaaS scaling warning
  const saas = cost.models.find((m) => m.key === "saas")!;
  const cheapest = cost.models.find((m) => m.key === cost.cheapestFeasibleKey)!;
  if (saas.totalMonthlyCost > cheapest.totalMonthlyCost * 2.5) {
    findings.push({
      id: "waste-saas-scale",
      severity: "high",
      category: "Model Mismatch",
      title: `SaaS costs ${(saas.totalMonthlyCost / cheapest.totalMonthlyCost).toFixed(1)}× more than ${cheapest.shortName}`,
      detail: `At ${workload.users.toLocaleString("en-IN")} users, ₹150/user/month drives SaaS to ${formatINR(saas.totalMonthlyCost)}/month. Compute-based IaaS or PaaS scales far more economically here.`,
      potentialMonthlySavingsInr: Math.round(saas.totalMonthlyCost - cheapest.totalMonthlyCost),
      evidence: `SaaS ${formatINR(saas.totalMonthlyCost)} vs ${cheapest.name} ${formatINR(cheapest.totalMonthlyCost)}`,
    });
  }

  // 5. Egress-heavy warning
  const transferShare =
    cheapest.totalMonthlyCost > 0
      ? (cost.sharedCosts.transferCostMonthly / cheapest.totalMonthlyCost) * 100
      : 0;
  if (transferShare >= 35) {
    findings.push({
      id: "waste-egress",
      severity: "medium",
      category: "Bandwidth Cost Driver",
      title: `Outbound data transfer consumes ${transferShare.toFixed(1)}% of lowest monthly total`,
      detail: `At ₹5/GB, ${workload.outboundTransferGb} GB egress adds ${formatINR(cost.sharedCosts.transferCostMonthly)}/month across EVERY pricing model. Image compression, response caching, or reducing payload size lowers cost universally.`,
      potentialMonthlySavingsInr: null,
      evidence: `${workload.outboundTransferGb} GB × ₹5/GB = ${formatINR(cost.sharedCosts.transferCostMonthly)}/mo`,
    });
  }

  return findings;
}

export function assessRisks(
  workload: WorkloadInput,
  cost: FiveWayCostResult,
  simulation: SimulationResult,
  serviceAdvice: ServiceModelAdvice
): RiskItem[] {
  const onPrem = cost.models.find((m) => m.key === "on_premise")!;
  const breachHours = simulation.summary.targetSlaBreachHours;
  const hardOverload = simulation.summary.hardOverloadHours;

  return [
    {
      category: "Scaling Delay & SLA Risk",
      level: hardOverload > 0 ? "high" : breachHours > 2 ? "high" : breachHours > 0 ? "medium" : "low",
      score: Math.min(10, Math.max(1, hardOverload * 2 + breachHours + 1)),
      explanation:
        breachHours > 0
          ? `${breachHours} hour${breachHours > 1 ? "s" : ""} breach the ${(simulation.targetUtilisation * 100).toFixed(0)}% target utilisation threshold due to the official 1-hour scale-up delay (${hardOverload} hour${hardOverload !== 1 ? "s" : ""} exceed 100% raw capacity).`
          : "All 24 simulated hours stay within target capacity with no scale-up lag breaches.",
      mitigation: "Pre-warm capacity 1 hour ahead of predictable peaks (e.g., scheduled morning logins or lunch/dinner rushes) using baseline reserved instances.",
    },
    {
      category: "Capacity Headroom Risk",
      level: !onPrem.feasible ? "high" : workload.monthlyGrowthRatePct >= 12 ? "medium" : "low",
      score: !onPrem.feasible ? 8 : workload.monthlyGrowthRatePct >= 12 ? 6 : 3,
      explanation: !onPrem.feasible
        ? "On-premise reference hardware (400 req/s) cannot cover peak demand without undefined expansion."
        : `Projected growth rate of ${workload.monthlyGrowthRatePct}%/month tests capacity headroom within 12 months.`,
      mitigation: "Use elastic cloud tiers (IaaS/PaaS) and re-evaluate instance sizing quarterly against actual peak growth.",
    },
    {
      category: "Cost Overrun Risk",
      level:
        cost.budgetGuardrail.status === "over_budget"
          ? "high"
          : cost.budgetGuardrail.status === "partial_feasible"
            ? "medium"
            : "low",
      score:
        cost.budgetGuardrail.status === "over_budget"
          ? 9
          : cost.budgetGuardrail.status === "partial_feasible"
            ? 5
            : 2,
      explanation: cost.budgetGuardrail.explanation,
      mitigation: "Apply Hybrid Reserved+On-Demand commitments and set automated budget threshold alerts.",
    },
    {
      category: "Vendor Dependency",
      level: serviceAdvice.recommended === "saas" ? "high" : serviceAdvice.recommended === "paas" ? "medium" : "low",
      score: serviceAdvice.recommended === "saas" ? 8 : serviceAdvice.recommended === "paas" ? 5 : 3,
      explanation: `${serviceAdvice.recommended.toUpperCase()} trades portability for reduced operations burden.`,
      mitigation: "Containerise workloads, export data on open schemas, and document exit procedures.",
    },
    {
      category: "Data Sensitivity & Residency",
      level: workload.dataSensitivity === "high" || workload.dataResidency === "strict_on_soil" ? "high" : workload.dataSensitivity === "medium" ? "medium" : "low",
      score: workload.dataSensitivity === "high" ? 8 : workload.dataSensitivity === "medium" ? 5 : 2,
      explanation: `Workload carries ${workload.dataSensitivity} data sensitivity with ${workload.dataResidency.replace("_", " ")} residency constraint.`,
      mitigation: "Enforce encryption in transit/at rest, regional storage pinning, and strict RBAC. (Note: rule-based guidance, not formal compliance certification.)",
    },
    {
      category: "Operational & Management Burden",
      level:
        serviceAdvice.recommended === "iaas" && workload.maintenanceCapability === "low"
          ? "high"
          : serviceAdvice.recommended === "iaas"
            ? "medium"
            : "low",
      score:
        serviceAdvice.recommended === "iaas" && workload.maintenanceCapability === "low"
          ? 8
          : serviceAdvice.recommended === "iaas"
            ? 5
            : 2,
      explanation: `Recommended ${serviceAdvice.recommended.toUpperCase()} paired with ${workload.maintenanceCapability} team maintenance capability.`,
      mitigation: "Automate OS patching, infrastructure-as-code templates, and health monitoring.",
    },
  ];
}

export function generateInsights(
  workload: WorkloadInput,
  cost: FiveWayCostResult,
  simulation: SimulationResult,
  serviceAdvice: ServiceModelAdvice,
  deploymentAdvice: DeploymentModelAdvice,
  hybrid: HybridOptimizerResult,
  breakEven: BreakEvenResult
): IntelligenceInsight[] {
  const cheapest = cost.models.find((m) => m.key === cost.cheapestFeasibleKey)!;
  const od = cost.models.find((m) => m.key === "on_demand_iaas")!;
  const res = cost.models.find((m) => m.key === "reserved_iaas")!;
  const saas = cost.models.find((m) => m.key === "saas")!;
  const autopsyTop = cost.costAutopsy.find((a) => a.modelKey === cheapest.key);

  const insights: IntelligenceInsight[] = [
    {
      id: "ins-rec",
      category: "architecture",
      title: `${serviceAdvice.recommended.toUpperCase()} on ${deploymentAdvice.label} best matches your workload`,
      body: serviceAdvice.reasons[0],
      evidence: `Service score ${serviceAdvice.suitabilityScore}/100 · Deployment score ${deploymentAdvice.suitabilityScore}/100`,
      impact: "positive",
    },
    {
      id: "ins-cheapest",
      category: "cost",
      title: `${cheapest.name} is the lowest feasible monthly option (${formatINR(cheapest.totalMonthlyCost)})`,
      body: `Annualised cost is ${formatINR(cheapest.annualCost)} (${formatINR(cheapest.costPerUserMonthly, true)}/user/month).${autopsyTop ? ` Biggest cost driver: ${autopsyTop.biggestDriver}.` : ""}`,
      evidence: `Shared storage + egress = ${formatINR(cost.sharedCosts.totalSharedMonthly)}/month`,
      impact: "info",
    },
    {
      id: "ins-reserved-be",
      category: "optimization",
      title: breakEven.onDemandVsReserved.reservedWins
        ? "Reserved commitment beats pure On-Demand"
        : "Pure Reserved locks in idle capacity",
      body: breakEven.onDemandVsReserved.explanation,
      evidence: `Break-even = 432 hrs/mo (60% of 720h) · Current OD=${formatINR(od.computeCostMonthly)}, Res=${formatINR(res.computeCostMonthly)}`,
      impact: breakEven.onDemandVsReserved.reservedWins ? "positive" : "warning",
    },
    {
      id: "ins-hybrid",
      category: "optimization",
      title: `Hybrid strategy saves ${formatINR(hybrid.savingsVsOnDemand)}/month vs pure On-Demand`,
      body: hybrid.explanation,
      evidence: `Optimal baseline = ${hybrid.optimalReservedInstances} reserved + ${hybrid.peakInstances - hybrid.optimalReservedInstances} burst`,
      impact: hybrid.savingsVsOnDemand > 0 ? "positive" : "info",
    },
    {
      id: "ins-scaling",
      category: "scaling",
      title:
        simulation.summary.targetSlaBreachHours > 0
          ? `${simulation.summary.targetSlaBreachHours} hour(s) show 1-hour scale-up delay risk`
          : "Traffic ramp fits cleanly inside 1-hour scale-up policy",
      body:
        simulation.summary.targetSlaBreachHours > 0
          ? `Worst lag occurs at hour ${simulation.summary.worstBreachHour}:00 (${simulation.summary.worstOverloadPct}% raw utilisation). ${simulation.summary.hardOverloadHours} hour(s) exceed 100% raw capacity.`
          : "No simulated hour experiences insufficient instances under the 70% target utilisation threshold.",
      evidence: `${simulation.summary.scaleUpEventCount} scale-up and ${simulation.summary.scaleDownEventCount} scale-down events simulated`,
      impact: simulation.summary.targetSlaBreachHours > 0 ? "warning" : "positive",
    },
    {
      id: "ins-saas-pivot",
      category: "stability",
      title: `SaaS vs IaaS cost pivot sits near ${breakEven.saasVsIaaSUsers.userBreakEvenCount} users`,
      body: breakEven.saasVsIaaSUsers.explanation,
      evidence: `Current users = ${workload.users.toLocaleString("en-IN")} · SaaS = ${formatINR(saas.totalMonthlyCost)}/mo`,
      impact: "info",
    },
  ];

  return insights;
}

export function calculateEfficiencyScore(
  cost: FiveWayCostResult,
  simulation: SimulationResult,
  serviceAdvice: ServiceModelAdvice,
  risks: RiskItem[]
): EfficiencyScore {
  const cheapest = cost.models.find((m) => m.key === cost.cheapestFeasibleKey)!;
  const recModel =
    cost.models.find((m) => m.serviceCategory === serviceAdvice.recommended && m.feasible) ?? cheapest;

  const costEff = Math.min(
    100,
    Math.round((cheapest.totalMonthlyCost / Math.max(1, recModel.totalMonthlyCost)) * 100)
  );
  const capacityFit = Math.max(
    15,
    Math.min(100, Math.round(simulation.summary.avgUtilisationPct * 1.15 + 20))
  );
  const opsFit = serviceAdvice.suitabilityScore;
  const avgRisk = risks.reduce((s, r) => s + r.score, 0) / Math.max(1, risks.length);
  const riskScore = Math.max(0, Math.min(100, Math.round((10 - avgRisk) * 10)));

  const overall = Math.round(
    costEff * 0.3 + capacityFit * 0.25 + opsFit * 0.25 + riskScore * 0.2
  );

  return {
    overall,
    formula: "0.30 × CostEfficiency + 0.25 × CapacityFit + 0.25 × ArchitectureFit + 0.20 × RiskResilience",
    components: [
      {
        label: "Cost Efficiency",
        weightPct: 30,
        score: costEff,
        explanation: `Ratio of cheapest feasible (${formatINR(cheapest.totalMonthlyCost)}) to recommended (${formatINR(recModel.totalMonthlyCost)}).`,
      },
      {
        label: "Capacity Fit",
        weightPct: 25,
        score: capacityFit,
        explanation: `Derived from ${simulation.summary.avgUtilisationPct}% average simulated utilisation.`,
      },
      {
        label: "Architecture Fit",
        weightPct: 25,
        score: opsFit,
        explanation: `${serviceAdvice.label} rule-based suitability score.`,
      },
      {
        label: "Risk Resilience",
        weightPct: 20,
        score: riskScore,
        explanation: `Inverted average risk score (${avgRisk.toFixed(1)}/10 across 6 risk categories).`,
      },
    ],
    disclaimer:
      "CLOUDWISE Efficiency Score is an internal transparent heuristic for scenario comparison — NOT an industry-standard benchmark.",
  };
}

export function runRecommendationStabilityTests(
  workload: WorkloadInput,
  baseService: ServiceModelAdvice,
  baseDeploy: DeploymentModelAdvice
): StabilityFlip[] {
  const probes: { label: string; baseline: string; flipped: string; patch: Partial<WorkloadInput> }[] = [
    {
      label: "OS Requirement → Custom Kernel",
      baseline: workload.osRequirement,
      flipped: "custom_os_kernel",
      patch: { osRequirement: "custom_os_kernel" },
    },
    {
      label: "OS Requirement → Managed (None)",
      baseline: workload.osRequirement,
      flipped: "managed_none",
      patch: { osRequirement: "managed_none" },
    },
    {
      label: "Control Need → High",
      baseline: workload.controlRequirement,
      flipped: "high",
      patch: { controlRequirement: "high", maintenanceCapability: "high", operationalComplexityPreference: "full_control" },
    },
    {
      label: "Maintenance Team → Low / Minimal Ops",
      baseline: workload.maintenanceCapability,
      flipped: "low",
      patch: { maintenanceCapability: "low", operationalComplexityPreference: "minimal", controlRequirement: "low" },
    },
    {
      label: "User Count → 50 users (small team)",
      baseline: String(workload.users),
      flipped: "50",
      patch: { users: 50, concurrentUsers: Math.min(20, 50) },
    },
    {
      label: "Data Sensitivity → High + Strict On-Soil",
      baseline: `${workload.dataSensitivity} / ${workload.dataResidency}`,
      flipped: "high / strict_on_soil",
      patch: { dataSensitivity: "high", dataResidency: "strict_on_soil" },
    },
    {
      label: "Shared Institution Cluster → Toggle",
      baseline: workload.sharedInstitutionCluster ? "Yes" : "No",
      flipped: workload.sharedInstitutionCluster ? "No" : "Yes",
      patch: { sharedInstitutionCluster: !workload.sharedInstitutionCluster },
    },
  ];

  const flips: StabilityFlip[] = [];

  for (const probe of probes) {
    const mutated: WorkloadInput = { ...workload, ...probe.patch };
    const mutCost = calculateFiveWayCosts(mutated);
    const mutService = adviseServiceModel(mutated, mutCost);
    const mutDeploy = adviseDeploymentModel(mutated, mutCost);
    const changed =
      mutService.recommended !== baseService.recommended ||
      mutDeploy.recommended !== baseDeploy.recommended;

    flips.push({
      parameter: probe.label,
      baselineValue: probe.baseline,
      flippedValue: probe.flipped,
      fromService: baseService.recommended,
      toService: mutService.recommended,
      fromDeployment: baseDeploy.recommended,
      toDeployment: mutDeploy.recommended,
      impactNote: changed
        ? `Recommendation flips: ${baseService.recommended.toUpperCase()}/${baseDeploy.recommended} → ${mutService.recommended.toUpperCase()}/${mutDeploy.recommended}.`
        : "Recommendation remains stable under this change.",
    });
  }

  return flips;
}

export function buildEvidenceLedger(
  workload: WorkloadInput,
  cost: FiveWayCostResult,
  serviceAdvice: ServiceModelAdvice,
  deploymentAdvice: DeploymentModelAdvice,
  assumptions: string[]
): DecisionEvidenceRecord {
  // Completeness score reflects how richly the user configured inputs (not invented AI certainty)
  let checks = 0;
  if (workload.name.trim().length > 2) checks++;
  if (workload.description.trim().length > 10) checks++;
  if (workload.monthlyBudgetInr !== null && workload.monthlyBudgetInr > 0) checks++;
  if (workload.hourlyTraffic.length === 24) checks++;
  if (workload.storageGb > 0) checks++;
  if (workload.outboundTransferGb > 0) checks++;
  if (workload.concurrentUsers > 0) checks++;
  const completenessPct = Math.round((checks / 7) * 100);

  const hashBase = `${workload.name}-${workload.users}-${workload.peakRps}-${workload.storageGb}`;
  let hash = 0;
  for (let i = 0; i < hashBase.length; i++) {
    hash = (hash * 31 + hashBase.charCodeAt(i)) >>> 0;
  }

  return {
    evidenceId: `CW-${hash.toString(16).toUpperCase().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    rateCardVersion: PROJECT_META.rateCardVersion,
    workloadName: workload.name,
    inputSnapshot: {
      users: workload.users,
      peakRps: workload.peakRps,
      avgRps: workload.avgRps,
      storageGb: workload.storageGb,
      outboundTransferGb: workload.outboundTransferGb,
      dataSensitivity: workload.dataSensitivity,
      controlRequirement: workload.controlRequirement,
      maintenanceCapability: workload.maintenanceCapability,
      monthlyBudgetInr: workload.monthlyBudgetInr,
    },
    assumptionsUsed: assumptions,
    recommendedServiceModel: serviceAdvice.recommended,
    recommendedDeploymentModel: deploymentAdvice.recommended,
    cheapestFeasibleModel: cost.cheapestFeasibleKey,
    evidenceCompletenessPct: completenessPct,
    decisionReasons: [
      `${getServiceModelLabel(serviceAdvice.recommended)} (${serviceAdvice.suitabilityScore}/100)`,
      `${getDeploymentLabel(deploymentAdvice.recommended)} (${deploymentAdvice.suitabilityScore}/100)`,
      `Cheapest feasible: ${getCostModelLabel(cost.cheapestFeasibleKey)}`,
    ],
  };
}
