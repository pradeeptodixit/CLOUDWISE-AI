import { PROJECT_META, SCALE_DOWN_POLICY_DESCRIPTION, SYSTEM_PARAMS } from "../constants";
import type { ExperimentalOptions, FullAnalysisResult, WorkloadInput } from "../types";
import { adviseDeploymentModel, adviseServiceModel } from "./advisorEngine";
import { calculateFiveWayCosts } from "./costEngine";
import {
  assessRisks,
  buildDecisionDNA,
  buildEvidenceLedger,
  calculateEfficiencyScore,
  detectCloudWaste,
  generateInsights,
  runRecommendationStabilityTests,
} from "./intelligenceEngine";
import { runBreakEvenAnalysis, runHybridOptimizer } from "./optimizerEngine";
import { runElasticitySimulation } from "./simulationEngine";

/**
 * Unified Pure Analysis Pipeline
 * Completely decoupled from React/UI/Database so it can run identically in:
 *  - Client UI (instant live preview)
 *  - Next.js REST API (POST /api/estimate)
 *  - Vitest automated test suites
 *  - PDF report generator
 */
export function runFullAnalysis(
  workload: WorkloadInput,
  experimentalOptions: ExperimentalOptions = {}
): FullAnalysisResult {
  const cost = calculateFiveWayCosts(workload, experimentalOptions);
  const serviceAdvice = adviseServiceModel(workload, cost);
  const deploymentAdvice = adviseDeploymentModel(workload, cost);

  // Add "Best Fit" tag to the model matching the recommended service model (lowest feasible in that category)
  const matchingFeasible = cost.models
    .filter((m) => m.serviceCategory === serviceAdvice.recommended && m.feasible)
    .sort((a, b) => a.totalMonthlyCost - b.totalMonthlyCost);
  if (matchingFeasible[0] && !matchingFeasible[0].tags.includes("Best Fit")) {
    matchingFeasible[0].tags.unshift("Best Fit");
  }

  const simulation = runElasticitySimulation(workload, {
    ...experimentalOptions,
    simulationPlatform:
      experimentalOptions.simulationPlatform ??
      (serviceAdvice.recommended === "paas" ? "paas" : "iaas"),
  });

  const hybridOptimizer = runHybridOptimizer(workload, cost, experimentalOptions);
  const breakEven = runBreakEvenAnalysis(workload, cost, simulation, experimentalOptions);
  const decisionDNA = buildDecisionDNA(workload);
  const wasteFindings = detectCloudWaste(workload, cost, simulation, hybridOptimizer);
  const risks = assessRisks(workload, cost, simulation, serviceAdvice);
  const insights = generateInsights(
    workload,
    cost,
    simulation,
    serviceAdvice,
    deploymentAdvice,
    hybridOptimizer,
    breakEven
  );
  const efficiencyScore = calculateEfficiencyScore(cost, simulation, serviceAdvice, risks);
  const stabilityTests = runRecommendationStabilityTests(workload, serviceAdvice, deploymentAdvice);

  const targetUtilPct = Math.round(
    (experimentalOptions.targetUtilisationOverride ?? SYSTEM_PARAMS.targetUtilisation) * 100
  );
  const assumptions = [
    `Official ABES Cloud rate card version ${PROJECT_META.rateCardVersion} used across all five models.`,
    `Monthly duration: ${SYSTEM_PARAMS.monthlyHours} hours (30 days × 24 hours).`,
    `Target utilisation: ${targetUtilPct}%${cost.isExperimentalUtilisation ? " (experimental What-If override — official baseline is 70%)" : " (official fixed parameter)"}.`,
    `Minimum instances: ${SYSTEM_PARAMS.minInstances}; Scale-up delay: ${SYSTEM_PARAMS.scaleUpDelayHours} hour.`,
    SCALE_DOWN_POLICY_DESCRIPTION,
    "Reserved IaaS applies a 40% discount and is billed for all 720 monthly hours regardless of demand.",
    "On-premise amortisation uses ₹2,40,000 / 36 months = ₹6,666.67/month plus ₹3,000/month upkeep (1 Large VM = 400 req/s).",
    "Shared costs (Storage ₹2/GB-month, Data transfer out ₹5/GB) are added once per model without double counting.",
  ];

  const evidenceLedger = buildEvidenceLedger(
    workload,
    cost,
    serviceAdvice,
    deploymentAdvice,
    assumptions
  );

  return {
    workload,
    experimentalOptions,
    generatedAt: new Date().toISOString(),
    rateCardVersion: PROJECT_META.rateCardVersion,
    cost,
    simulation,
    serviceAdvice,
    deploymentAdvice,
    hybridOptimizer,
    breakEven,
    decisionDNA,
    wasteFindings,
    risks,
    insights,
    efficiencyScore,
    stabilityTests,
    evidenceLedger,
    assumptions,
  };
}

export {
  calculateFiveWayCosts,
  runElasticitySimulation,
  adviseServiceModel,
  adviseDeploymentModel,
  runHybridOptimizer,
  runBreakEvenAnalysis,
};
