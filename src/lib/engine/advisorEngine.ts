import { getDeploymentLabel, getServiceModelLabel } from "../format";
import type {
  AdvisorScore,
  DeploymentModelAdvice,
  DeploymentModelKey,
  FiveWayCostResult,
  ServiceModelAdvice,
  ServiceModelKey,
  WorkloadInput,
} from "../types";

/**
 * Transparent Rule-Based Weighted Decision Engines
 * NOT an opaque or claimed ML model — every score is explicitly decomposed
 * into human-auditable factors and weights.
 */

export function adviseServiceModel(
  workload: WorkloadInput,
  costResult: FiveWayCostResult
): ServiceModelAdvice {
  const iaasFactors: AdvisorScore["factors"] = [];
  const paasFactors: AdvisorScore["factors"] = [];
  const saasFactors: AdvisorScore["factors"] = [];

  const maxRaw = 100;

  // 1. OS & Runtime Requirements (weight: 22)
  if (workload.osRequirement === "custom_os_kernel") {
    iaasFactors.push({ factor: "OS requirement", impact: "Custom OS/kernel needs VM root access", points: 22 });
    paasFactors.push({ factor: "OS requirement", impact: "Managed runtime restricts kernel changes", points: 3 });
    saasFactors.push({ factor: "OS requirement", impact: "No OS access exposed", points: 0 });
  } else if (workload.osRequirement === "standard_linux") {
    iaasFactors.push({ factor: "OS requirement", impact: "Standard Linux fits VM or container", points: 14 });
    paasFactors.push({ factor: "OS requirement", impact: "Standard runtime supported natively", points: 18 });
    saasFactors.push({ factor: "OS requirement", impact: "Turnkey software may lack stack flexibility", points: 6 });
  } else {
    iaasFactors.push({ factor: "OS requirement", impact: "No OS need — managing VMs adds overhead", points: 4 });
    paasFactors.push({ factor: "OS requirement", impact: "Managed platform handles OS patching", points: 16 });
    saasFactors.push({ factor: "OS requirement", impact: "Zero OS/runtime administration needed", points: 22 });
  }

  // 2. Control & Customisation (weight: 20)
  const ctrlScore = workload.controlRequirement === "high" ? 20 : workload.controlRequirement === "medium" ? 12 : 4;
  iaasFactors.push({
    factor: "Control requirement",
    impact: `${workload.controlRequirement} control demand`,
    points: ctrlScore,
  });
  paasFactors.push({
    factor: "Control requirement",
    impact: `${workload.controlRequirement} control demand (app-layer control)`,
    points: workload.controlRequirement === "medium" ? 17 : workload.controlRequirement === "low" ? 14 : 9,
  });
  saasFactors.push({
    factor: "Control requirement",
    impact: `${workload.controlRequirement} control demand (vendor-managed)`,
    points: workload.controlRequirement === "low" ? 19 : workload.controlRequirement === "medium" ? 9 : 2,
  });

  // 3. Maintenance Capability & Ops Complexity Preference (weight: 20)
  if (workload.maintenanceCapability === "high" && workload.operationalComplexityPreference === "full_control") {
    iaasFactors.push({ factor: "Ops capability", impact: "Strong team prefers full infra control", points: 20 });
    paasFactors.push({ factor: "Ops capability", impact: "Team can handle more than PaaS exposes", points: 12 });
    saasFactors.push({ factor: "Ops capability", impact: "Under-utilises engineering team", points: 4 });
  } else if (workload.maintenanceCapability === "low" || workload.operationalComplexityPreference === "minimal") {
    iaasFactors.push({ factor: "Ops capability", impact: "VM patching/scaling burden too high", points: 4 });
    paasFactors.push({ factor: "Ops capability", impact: "Managed platform lowers ops load", points: 15 });
    saasFactors.push({ factor: "Ops capability", impact: "Zero-ops fits minimal team capacity", points: 20 });
  } else {
    iaasFactors.push({ factor: "Ops capability", impact: "Moderate ops capacity available", points: 11 });
    paasFactors.push({ factor: "Ops capability", impact: "Balanced velocity & control", points: 19 });
    saasFactors.push({ factor: "Ops capability", impact: "Minimal ops but less customisability", points: 12 });
  }

  // 4. Customisation & Workload Type (weight: 16)
  const customMap = { high: { i: 15, p: 16, s: 2 }, medium: { i: 11, p: 15, s: 10 }, low: { i: 6, p: 10, s: 16 } };
  const cm = customMap[workload.customisationRequirement];
  iaasFactors.push({ factor: "Customisation need", impact: `${workload.customisationRequirement} custom logic`, points: cm.i });
  paasFactors.push({ factor: "Customisation need", impact: `${workload.customisationRequirement} custom logic`, points: cm.p });
  saasFactors.push({ factor: "Customisation need", impact: `${workload.customisationRequirement} custom logic`, points: cm.s });

  // 5. Relative Cost Efficiency (weight: 14)
  const odIaas = costResult.models.find((m) => m.key === "on_demand_iaas")!;
  const resIaas = costResult.models.find((m) => m.key === "reserved_iaas")!;
  const paas = costResult.models.find((m) => m.key === "paas")!;
  const saas = costResult.models.find((m) => m.key === "saas")!;

  const bestIaasCost = Math.min(odIaas.totalMonthlyCost, resIaas.totalMonthlyCost);
  const minCloudCost = Math.min(bestIaasCost, paas.totalMonthlyCost, saas.totalMonthlyCost);

  const scoreCost = (c: number) => {
    if (c <= 0) return 14;
    const ratio = minCloudCost / c; // 1.0 when cheapest, lower when pricier
    return Math.round(ratio * 14);
  };
  iaasFactors.push({ factor: "Cost efficiency", impact: "Best IaaS (OD/Reserved) vs cheapest cloud", points: scoreCost(bestIaasCost) });
  paasFactors.push({ factor: "Cost efficiency", impact: "PaaS monthly total vs cheapest cloud", points: scoreCost(paas.totalMonthlyCost) });
  saasFactors.push({ factor: "Cost efficiency", impact: "SaaS per-user total vs cheapest cloud", points: scoreCost(saas.totalMonthlyCost) });

  // 6. Scalability & Elasticity Profile (weight: 8)
  const avgTraffic = workload.hourlyTraffic.reduce((a, b) => a + b, 0) / 24;
  const burstRatio = avgTraffic > 0 ? workload.peakRps / avgTraffic : 1;
  if (burstRatio >= 2.2) {
    iaasFactors.push({ factor: "Traffic burstiness", impact: `High peak/avg ratio (${burstRatio.toFixed(1)}×)`, points: 6 });
    paasFactors.push({ factor: "Traffic burstiness", impact: `Managed autoscaling handles ${burstRatio.toFixed(1)}× bursts`, points: 8 });
    saasFactors.push({ factor: "Traffic burstiness", impact: "Unlimited RPS per rate card absorbs bursts", points: 7 });
  } else {
    iaasFactors.push({ factor: "Traffic burstiness", impact: `Steady profile (${burstRatio.toFixed(1)}×) suits reserved VMs`, points: 8 });
    paasFactors.push({ factor: "Traffic burstiness", impact: `Predictable profile (${burstRatio.toFixed(1)}×)`, points: 7 });
    saasFactors.push({ factor: "Traffic burstiness", impact: `Predictable profile (${burstRatio.toFixed(1)}×)`, points: 6 });
  }

  const buildScore = (key: ServiceModelKey, factors: AdvisorScore["factors"]): AdvisorScore => {
    const rawScore = factors.reduce((s, f) => s + f.points, 0);
    return {
      key,
      label: getServiceModelLabel(key),
      rawScore,
      maxRawScore: maxRaw,
      score: Math.min(100, Math.round((rawScore / maxRaw) * 100)),
      factors,
    };
  };

  const scores = [
    buildScore("iaas", iaasFactors),
    buildScore("paas", paasFactors),
    buildScore("saas", saasFactors),
  ].sort((a, b) => b.score - a.score);

  const winner = scores[0];
  const recommended = winner.key as ServiceModelKey;

  const modelMeta: Record<
    ServiceModelKey,
    {
      advantages: string[];
      disadvantages: string[];
      switchConditions: string[];
    }
  > = {
    iaas: {
      advantages: [
        "Full OS, networking, runtime, and kernel-level control.",
        "Eligible for Reserved IaaS 40% discount on steady baseline load.",
        "Straightforward migration path for legacy or custom-tuned workloads.",
      ],
      disadvantages: [
        "Team remains responsible for OS patching, security hardening, and scaling configs.",
        "Scale-up incurs the 1-hour provisioning delay simulated by ABES Cloud.",
        "Higher operational complexity if maintenance capability drops.",
      ],
      switchConditions: [
        "Switch to PaaS if ops bandwidth drops or custom OS access is no longer needed.",
        "Switch to SaaS if user count shrinks sharply (making ₹150/user/month cheaper than compute).",
      ],
    },
    paas: {
      advantages: [
        "Zero OS patching or VM cluster upkeep — accelerates feature delivery.",
        "Predictable per-instance pricing (₹6/instance/hour for 150 req/s).",
        "Ideal balance of custom application code and managed infrastructure.",
      ],
      disadvantages: [
        "No access to custom kernel modules or arbitrary OS-level tuning.",
        "Per-request-second hourly rate (₹0.04/req/s/h) matches IaaS, so no Reserved 40% discount applies in the ABES rate card.",
        "Potential runtime lock-in to platform abstractions.",
      ],
      switchConditions: [
        "Switch to Reserved IaaS if traffic becomes steady enough for the 40% Reserved discount to dominate savings.",
        "Switch to SaaS for low-user-count, non-differentiated internal apps.",
      ],
    },
    saas: {
      advantages: [
        "Lowest operational burden — vendor handles uptime, patching, and scaling.",
        "Unlimited request capacity under the official ABES Cloud rate card.",
        "Fastest time to value with predictable per-user monthly billing.",
      ],
      disadvantages: [
        "Cost scales linearly with users (₹150/user/month) — expensive at campus/consumer scale.",
        "Minimal customisation and no OS/infrastructure control.",
        "Highest vendor dependency and potential data-residency trade-offs.",
      ],
      switchConditions: [
        "Switch to PaaS or IaaS once user count grows enough that per-user fees exceed compute costs.",
        "Switch to IaaS/Private Cloud if custom logic or strict on-soil data residency becomes mandatory.",
      ],
    },
  };

  const reasons = [
    `${winner.label} achieved the highest weighted fit score (${winner.score}/100) across OS needs, control, ops capability, customisation, cost efficiency, and traffic burstiness.`,
    ...winner.factors
      .sort((a, b) => b.points - a.points)
      .slice(0, 3)
      .map((f) => `${f.factor}: ${f.impact} (+${f.points} pts).`),
  ];

  const rejectedAlternatives = scores.slice(1).map((alt) => {
    const weakest = [...alt.factors].sort((a, b) => a.points - b.points)[0];
    return {
      model: alt.key as ServiceModelKey,
      reason: `Scored ${alt.score}/100 (${winner.score - alt.score} pts behind ${recommended.toUpperCase()}). Primary gap: ${weakest.factor} — ${weakest.impact}.`,
    };
  });

  return {
    recommended,
    label: getServiceModelLabel(recommended),
    engineType: "Transparent Rule-Based Weighted Decision Engine",
    suitabilityScore: winner.score,
    scores,
    reasons,
    advantages: modelMeta[recommended].advantages,
    disadvantages: modelMeta[recommended].disadvantages,
    switchConditions: modelMeta[recommended].switchConditions,
    assumptions: [
      "Scores use transparent deterministic weights summing to 100 points — not a trained ML model.",
      "Cost efficiency compares total monthly costs including shared storage (₹2/GB) and outbound transfer (₹5/GB).",
      "SaaS request capacity is treated as unlimited per the official ABES Cloud rate card.",
    ],
    rejectedAlternatives,
  };
}

export function adviseDeploymentModel(
  workload: WorkloadInput,
  costResult: FiveWayCostResult
): DeploymentModelAdvice {
  const maxRaw = 100;
  const pub: AdvisorScore["factors"] = [];
  const priv: AdvisorScore["factors"] = [];
  const hyb: AdvisorScore["factors"] = [];
  const comm: AdvisorScore["factors"] = [];

  // 1. Data Sensitivity & Residency (weight: 30)
  if (workload.dataSensitivity === "high" || workload.dataResidency === "strict_on_soil") {
    pub.push({ factor: "Sensitivity & residency", impact: "Multi-tenant public cloud adds compliance review", points: 8 });
    priv.push({ factor: "Sensitivity & residency", impact: "Dedicated isolation fits strict data protection", points: 28 });
    hyb.push({ factor: "Sensitivity & residency", impact: "Sensitive data stays private while web tier bursts publicly", points: workload.sharedInstitutionCluster ? 23 : 26 });
    comm.push({
      factor: "Sensitivity & residency",
      impact: workload.sharedInstitutionCluster
        ? "Shared institutional governance aligns strongly with sector rules"
        : "Limited benefit without shared institutional peers",
      points: workload.sharedInstitutionCluster ? 29 : 10,
    });
  } else if (workload.dataSensitivity === "medium" || workload.dataResidency === "regional") {
    pub.push({ factor: "Sensitivity & residency", impact: "Regional public cloud regions meet moderate needs", points: 22 });
    priv.push({ factor: "Sensitivity & residency", impact: "Dedicated infra is viable but pricier", points: 18 });
    hyb.push({ factor: "Sensitivity & residency", impact: "Balanced separation of data & front-end", points: workload.sharedInstitutionCluster ? 20 : 23 });
    comm.push({ factor: "Sensitivity & residency", impact: "Viable for peer institutions", points: workload.sharedInstitutionCluster ? 27 : 12 });
  } else {
    pub.push({ factor: "Sensitivity & residency", impact: "Low sensitivity maximises public cloud efficiency", points: 30 });
    priv.push({ factor: "Sensitivity & residency", impact: "Private cloud isolation is unnecessary overhead", points: 8 });
    hyb.push({ factor: "Sensitivity & residency", impact: "Hybrid complexity not justified", points: 12 });
    comm.push({ factor: "Sensitivity & residency", impact: "Community coordination unnecessary", points: 8 });
  }

  // 2. Shared Institution / Sector Governance (weight: 20)
  if (workload.sharedInstitutionCluster) {
    pub.push({ factor: "Institutional sharing", impact: "Standard tenancy misses consortium benefits", points: 8 });
    priv.push({ factor: "Institutional sharing", impact: "Isolated silo raises per-institution cost", points: 9 });
    hyb.push({ factor: "Institutional sharing", impact: "Can bridge consortium core with public burst", points: 10 });
    comm.push({ factor: "Institutional sharing", impact: "Strong fit for shared campus/sector community cloud", points: 20 });
  } else {
    pub.push({ factor: "Institutional sharing", impact: "No consortium requirement", points: 18 });
    priv.push({ factor: "Institutional sharing", impact: "Single-org dedicated ownership", points: 14 });
    hyb.push({ factor: "Institutional sharing", impact: "Single-org mixed control", points: 15 });
    comm.push({ factor: "Institutional sharing", impact: "No shared peer group specified", points: 4 });
  }

  // 3. Scalability & Traffic Burstiness (weight: 20)
  const avg = workload.hourlyTraffic.reduce((a, b) => a + b, 0) / 24;
  const burst = avg > 0 ? workload.peakRps / avg : 1;
  if (burst >= 2.0) {
    pub.push({ factor: "Elastic burstiness", impact: `High burst (${burst.toFixed(1)}×) suits elastic public pool`, points: 20 });
    priv.push({ factor: "Elastic burstiness", impact: "Fixed private capacity wastes headroom off-peak", points: 7 });
    hyb.push({ factor: "Elastic burstiness", impact: "Burst peak traffic onto public cloud safely", points: 19 });
    comm.push({ factor: "Elastic burstiness", impact: "Pooled elasticity across member institutions", points: workload.sharedInstitutionCluster ? 16 : 11 });
  } else {
    pub.push({ factor: "Elastic burstiness", impact: `Moderate variation (${burst.toFixed(1)}×)`, points: 16 });
    priv.push({ factor: "Elastic burstiness", impact: `Predictable demand (${burst.toFixed(1)}×) uses dedicated assets well`, points: 17 });
    hyb.push({ factor: "Elastic burstiness", impact: "Balanced elasticity and fixed core", points: 16 });
    comm.push({ factor: "Elastic burstiness", impact: "Predictable shared utilisation", points: 14 });
  }

  // 4. Operational Complexity & Control (weight: 15)
  if (workload.controlRequirement === "high" && workload.maintenanceCapability === "high") {
    pub.push({ factor: "Control & ops", impact: "Shared hypervisor/hardware", points: 8 });
    priv.push({ factor: "Control & ops", impact: "Full dedicated stack matches high capability", points: 15 });
    hyb.push({ factor: "Control & ops", impact: "Strong fit for dual-plane control", points: 14 });
    comm.push({ factor: "Control & ops", impact: "Shared governance limits solo control", points: 9 });
  } else if (workload.operationalComplexityPreference === "minimal" || workload.maintenanceCapability === "low") {
    pub.push({ factor: "Control & ops", impact: "Simplest single-plane operations", points: 15 });
    priv.push({ factor: "Control & ops", impact: "High maintenance burden for small team", points: 4 });
    hyb.push({ factor: "Control & ops", impact: "Cross-environment networking adds ops effort", points: 6 });
    comm.push({ factor: "Control & ops", impact: "Requires consortium coordination", points: 7 });
  } else {
    pub.push({ factor: "Control & ops", impact: "Low management friction", points: 13 });
    priv.push({ factor: "Control & ops", impact: "Moderate dedicated management", points: 10 });
    hyb.push({ factor: "Control & ops", impact: "Manageable split-plane architecture", points: workload.sharedInstitutionCluster ? 11 : 13 });
    comm.push({ factor: "Control & ops", impact: "Shared governance streamlines campus ops", points: workload.sharedInstitutionCluster ? 14 : 12 });
  }

  // 5. Cost & On-Premise Feasibility (weight: 15)
  const onPrem = costResult.models.find((m) => m.key === "on_premise")!;
  if (onPrem.feasible && onPrem.key === costResult.cheapestFeasibleKey) {
    pub.push({ factor: "Economic signal", impact: "Cloud OpEx avoids upfront CapEx", points: 10 });
    priv.push({ factor: "Economic signal", impact: "Dedicated on-prem/private is cheapest feasible", points: 15 });
    hyb.push({ factor: "Economic signal", impact: "Hybrid retains low-cost core with burst", points: 13 });
    comm.push({ factor: "Economic signal", impact: "Shared infra splits upfront CapEx", points: workload.sharedInstitutionCluster ? 14 : 12 });
  } else {
    pub.push({ factor: "Economic signal", impact: "Cloud scale avoids unpriced hardware expansion", points: 15 });
    priv.push({ factor: "Economic signal", impact: onPrem.feasible ? "Higher total cost/commitment" : "Exceeds 1 Large VM on-prem limit", points: 6 });
    hyb.push({ factor: "Economic signal", impact: "Balances fixed core & elastic burst cost", points: 13 });
    comm.push({ factor: "Economic signal", impact: "Shared cost savings across peers", points: workload.sharedInstitutionCluster ? 14 : 11 });
  }

  const wrap = (key: DeploymentModelKey, factors: AdvisorScore["factors"]): AdvisorScore => {
    const rawScore = factors.reduce((s, f) => s + f.points, 0);
    return {
      key,
      label: getDeploymentLabel(key),
      rawScore,
      maxRawScore: maxRaw,
      score: Math.min(100, Math.round((rawScore / maxRaw) * 100)),
      factors,
    };
  };

  const scores = [
    wrap("public", pub),
    wrap("private", priv),
    wrap("hybrid", hyb),
    wrap("community", comm),
  ].sort((a, b) => b.score - a.score);

  const winner = scores[0];
  const recommended = winner.key as DeploymentModelKey;

  const tradeOffs: DeploymentModelAdvice["tradeOffs"] = [
    {
      model: "public",
      label: "Public Cloud",
      fitSummary: "Fastest elasticity, zero CapEx, lowest operational setup.",
      pros: ["Instant elastic pool", "Zero upfront hardware cost", "Rich managed services"],
      cons: ["Shared underlying hardware", "Strict residency needs careful region selection"],
    },
    {
      model: "private",
      label: "Private Cloud",
      fitSummary: "Maximum isolation and custom governance for sensitive steady loads.",
      pros: ["Dedicated resources", "Strongest compliance isolation", "Predictable ownership"],
      cons: ["Upfront CapEx (₹2,40,000/unit ref)", "Limited burst headroom without extra hardware"],
    },
    {
      model: "hybrid",
      label: "Hybrid Cloud",
      fitSummary: "Keep sensitive core data private while bursting stateless load to public cloud.",
      pros: ["Data sovereignty + elasticity", "Smooth phased migration", "Resilient DR posture"],
      cons: ["Higher networking & IAM complexity", "Dual monitoring surface"],
    },
    {
      model: "community",
      label: "Community Cloud",
      fitSummary: "Shared governance tailored for peer institutions (e.g., universities/hospitals).",
      pros: ["Shared CapEx & compliance", "Sector-specific policies", "Peer trust boundary"],
      cons: ["Coordination overhead", "Less solo control than dedicated private cloud"],
    },
  ];

  return {
    recommended,
    label: getDeploymentLabel(recommended),
    engineType: "Transparent Rule-Based Weighted Decision Engine",
    suitabilityScore: winner.score,
    scores,
    reasons: [
      `${winner.label} scored highest (${winner.score}/100) across sensitivity/residency, institutional sharing, burstiness, control, and cost feasibility.`,
      ...winner.factors
        .sort((a, b) => b.points - a.points)
        .slice(0, 3)
        .map((f) => `${f.factor}: ${f.impact} (+${f.points} pts).`),
    ],
    tradeOffs,
    assumptions: [
      "Deployment suitability is evaluated using explicit rule-based weights totalling 100 points.",
      "Where workloads exceed 400 req/s (1 Large VM equivalent), on-premise capacity is flagged as unconstrained only by undefined hardware expansion.",
    ],
  };
}
