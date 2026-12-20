import type { VmTierKey } from "./constants";

export type AppCategory =
  | "college_erp"
  | "food_delivery"
  | "ecommerce"
  | "elearning"
  | "general_saas"
  | "custom";

export type ServiceModelKey = "iaas" | "paas" | "saas";
export type CostModelKey =
  | "on_demand_iaas"
  | "reserved_iaas"
  | "paas"
  | "saas"
  | "on_premise";
export type DeploymentModelKey = "public" | "private" | "hybrid" | "community";
export type Level3 = "low" | "medium" | "high";
export type OsRequirement = "managed_none" | "standard_linux" | "custom_os_kernel";
export type ResidencyRequirement = "none" | "regional" | "strict_on_soil";
export type AvailabilityTier = "99.0" | "99.5" | "99.9" | "99.99";

export interface WorkloadInput {
  name: string;
  category: AppCategory;
  users: number;
  concurrentUsers: number;
  avgRps: number;
  peakRps: number;
  hourlyTraffic: number[]; // Strictly 24 numeric values (requests/sec)
  storageGb: number;
  outboundTransferGb: number;
  osRequirement: OsRequirement;
  dataSensitivity: Level3;
  dataResidency: ResidencyRequirement;
  availability: AvailabilityTier;
  monthlyBudgetInr: number | null; // Optional budget guardrail
  monthlyGrowthRatePct: number; // % per month for forecast
  controlRequirement: Level3;
  customisationRequirement: Level3;
  operationalComplexityPreference: "minimal" | "balanced" | "full_control";
  maintenanceCapability: Level3;
  sharedInstitutionCluster: boolean; // For community cloud detection
  description: string;
}

export interface ExperimentalOptions {
  targetUtilisationOverride?: number; // Experimental What-If only (0.3–0.95)
  trafficMultiplier?: number; // Experimental What-If / stress test
  simulationPlatform?: "iaas" | "paas";
  simulationVmTier?: VmTierKey;
}

export interface CalculationTraceStep {
  label: string;
  formula: string;
  values: string;
  result: string;
}

export interface ModelCostBreakdown {
  key: CostModelKey;
  name: string;
  shortName: string;
  serviceCategory: ServiceModelKey | "on_premise";
  feasible: boolean;
  feasibilityNote: string | null;
  vmTier?: VmTierKey;
  instanceCount: number;
  capacityRpsPerInstance: number | null;
  totalCapacityRps: number | null;
  hourlyComputeRate: number | null;
  billedHours: number;
  computeCostMonthly: number;
  amortisationMonthly: number;
  upkeepMonthly: number;
  storageCostMonthly: number;
  transferCostMonthly: number;
  totalMonthlyCost: number;
  annualCost: number;
  costPerUserMonthly: number;
  costPerMillionRequests: number | null;
  differenceFromCheapestFeasible: number;
  percentageAboveCheapest: number | null;
  tags: string[]; // e.g., "Cheapest", "Best Fit", "Most Scalable"
  calculationTrace: CalculationTraceStep[];
}

export interface VmTierComparison {
  tier: VmTierKey;
  label: string;
  vcpu: number;
  ramGb: number;
  capacityRps: number;
  requiredInstances: number;
  onDemandMonthlyCompute: number;
  reservedMonthlyCompute: number;
  totalCapacityRps: number;
  peakUtilisationPct: number;
  selected: boolean;
}

export interface FiveWayCostResult {
  models: ModelCostBreakdown[];
  vmTierOptions: VmTierComparison[];
  selectedVmTier: VmTierKey;
  sharedCosts: {
    storageGb: number;
    storageRate: number;
    storageCostMonthly: number;
    outboundTransferGb: number;
    transferRate: number;
    transferCostMonthly: number;
    totalSharedMonthly: number;
  };
  cheapestFeasibleKey: CostModelKey;
  estimatedMonthlyRequests: number;
  targetUtilisationUsed: number;
  isExperimentalUtilisation: boolean;
  budgetGuardrail: {
    budgetInr: number | null;
    status: "no_budget" | "within_budget" | "over_budget" | "partial_feasible";
    recommendedModelMonthlyCost: number | null;
    overrunAmount: number | null;
    feasibleWithinBudget: CostModelKey[];
    explanation: string;
  };
  costAutopsy: {
    modelKey: CostModelKey;
    modelName: string;
    total: number;
    biggestDriver: string;
    segments: { name: string; amount: number; percentage: number }[];
  }[];
}

export interface HourlySimulationRow {
  hour: number;
  label: string; // "00:00" .. "23:00"
  incomingRps: number;
  requiredInstances: number;
  availableInstances: number;
  fixedPeakInstances: number;
  capacityRps: number;
  utilisationPct: number; // capped at 100 for gauge display
  rawUtilisationPct: number; // true demand / capacity %
  excessCapacityRps: number;
  excessInstances: number;
  scalingAction: "HOLD" | "SCALE_UP_REQUESTED" | "SCALE_UP_ARRIVED" | "SCALE_DOWN";
  scalingDelta: number;
  pendingForNextHour: number;
  targetSlaBreach: boolean; // available < required (> target util)
  hardOverload: boolean; // incomingRps > raw capacity (> 100%)
  hourlyCostDelayed: number;
  cumulativeCostDelayed: number;
  hourlyCostFixed: number;
  cumulativeCostFixed: number;
  hourlyCostIdealZeroDelay: number;
  cumulativeCostIdealZeroDelay: number;
}

export interface SimulationResult {
  platform: "iaas" | "paas";
  platformLabel: string;
  vmTier?: VmTierKey;
  instanceCapacityRps: number;
  hourlyRatePerInstance: number;
  targetUtilisation: number;
  minInstances: number;
  scaleUpDelayHours: number;
  scaleDownPolicy: string;
  peakRps: number;
  avgRps: number;
  peakRequiredInstances: number;
  rows: HourlySimulationRow[];
  summary: {
    totalInstanceHoursDelayedDaily: number;
    totalInstanceHoursFixedDaily: number;
    totalInstanceHoursIdealDaily: number;
    monthlyComputeDelayed: number;
    monthlyComputeFixed: number;
    monthlyComputeIdeal: number;
    estimatedSavingsMonthly: number;
    savingsPercentage: number | null;
    overProvisionedInstanceHoursDaily: number;
    avgUtilisationPct: number;
    underProvisionedHours: number;
    targetSlaBreachHours: number;
    hardOverloadHours: number;
    scaleUpEventCount: number;
    scaleDownEventCount: number;
    worstBreachHour: number | null;
    worstOverloadPct: number;
  };
  disclaimer: string;
}

export interface AdvisorScore {
  key: string;
  label: string;
  score: number; // 0..100 normalized
  rawScore: number;
  maxRawScore: number;
  factors: { factor: string; impact: string; points: number }[];
}

export interface ServiceModelAdvice {
  recommended: ServiceModelKey;
  label: string;
  engineType: "Transparent Rule-Based Weighted Decision Engine";
  suitabilityScore: number; // 0..100
  scores: AdvisorScore[];
  reasons: string[];
  advantages: string[];
  disadvantages: string[];
  switchConditions: string[];
  assumptions: string[];
  rejectedAlternatives: { model: ServiceModelKey; reason: string }[];
}

export interface DeploymentModelAdvice {
  recommended: DeploymentModelKey;
  label: string;
  engineType: "Transparent Rule-Based Weighted Decision Engine";
  suitabilityScore: number;
  scores: AdvisorScore[];
  reasons: string[];
  tradeOffs: { model: DeploymentModelKey; label: string; fitSummary: string; pros: string[]; cons: string[] }[];
  assumptions: string[];
}

export interface HybridStrategyPoint {
  reservedInstances: number;
  reservedMonthlyCost: number;
  onDemandMonthlyCompute: number;
  totalMonthlyCompute: number;
  totalMonthlyWithShared: number;
  avgReservedUtilPct: number;
  overProvisionedReservedHoursMonthly: number;
}

export interface HybridOptimizerResult {
  vmTier: VmTierKey;
  vmLabel: string;
  vmCapacityRps: number;
  onDemandRate: number;
  reservedRate: number;
  peakInstances: number;
  optimalReservedInstances: number;
  fullyOnDemandMonthlyCompute: number;
  fullyReservedMonthlyCompute: number;
  hybridMonthlyCompute: number;
  hybridTotalMonthly: number;
  fullyOnDemandTotalMonthly: number;
  fullyReservedTotalMonthly: number;
  savingsVsOnDemand: number;
  savingsVsOnDemandPct: number | null;
  savingsVsFullyReserved: number;
  savingsVsFullyReservedPct: number | null;
  bestStrategy: "hybrid" | "fully_reserved" | "fully_on_demand";
  curve: HybridStrategyPoint[];
  explanation: string;
  assumptions: string[];
}

export interface BreakEvenResult {
  onDemandVsReserved: {
    discountPct: number;
    breakEvenHoursPerMonth: number;
    breakEvenUtilisationOfPeakPct: number;
    monthlyHours: number;
    currentEffectiveAvgInstances: number;
    currentPeakInstances: number;
    currentAvgDutyCycleHours: number;
    reservedWins: boolean;
    explanation: string;
  };
  cloudVsOnPremise: {
    onPremMonthlyFixed: number;
    onPremCapacityRps: number;
    exceedsOnPremCapacity: boolean;
    onPremLimitation: string | null;
    cumulativeCurve: {
      month: number;
      onPremCumulative: number;
      onDemandIaasCumulative: number;
      reservedIaasCumulative: number;
      paasCumulative: number;
      saasCumulative: number;
    }[];
    breakEvenMonthVsOnDemand: number | null;
    breakEvenMonthVsReserved: number | null;
    breakEvenMonthVsPaaS: number | null;
    explanation: string;
  };
  iaasVsPaaS: {
    paasInstanceCostPerRpsHour: number;
    iaasCostPerRpsHour: number;
    winner: "iaas" | "paas" | "tie";
    ratio: number;
    explanation: string;
  };
  saasVsIaaSUsers: {
    userBreakEvenCount: number | null;
    currentUsers: number;
    saasWinsAtCurrentUsers: boolean;
    curve: { users: number; saasMonthly: number; onDemandIaasMonthly: number; reservedIaasMonthly: number; paasMonthly: number }[];
    explanation: string;
  };
  growthForecast: {
    months: number;
    monthlyGrowthRatePct: number;
    points: {
      month: number;
      projectedPeakRps: number;
      projectedUsers: number;
      onDemandIaas: number;
      reservedIaas: number;
      paas: number;
      saas: number;
      onPremise: number | null; // null when > 400 req/s (no rate-card expansion price)
    }[];
    note: string;
  };
}

export interface DecisionDNA {
  axes: {
    metric: string;
    score: number; // 0..100
    description: string;
  }[];
  summary: string;
}

export interface WasteFinding {
  id: string;
  severity: "high" | "medium" | "low";
  category: string;
  title: string;
  detail: string;
  potentialMonthlySavingsInr: number | null;
  evidence: string;
}

export interface RiskItem {
  category: string;
  level: "low" | "medium" | "high";
  score: number; // 1..10
  explanation: string;
  mitigation: string;
}

export interface IntelligenceInsight {
  id: string;
  category: "cost" | "architecture" | "scaling" | "optimization" | "risk" | "stability";
  title: string;
  body: string;
  evidence: string;
  impact: "positive" | "warning" | "info";
}

export interface EfficiencyScore {
  overall: number; // 0..100
  formula: string;
  components: {
    label: string;
    weightPct: number;
    score: number;
    explanation: string;
  }[];
  disclaimer: string;
}

export interface StabilityFlip {
  parameter: string;
  baselineValue: string;
  flippedValue: string;
  fromService: ServiceModelKey;
  toService: ServiceModelKey;
  fromDeployment: DeploymentModelKey;
  toDeployment: DeploymentModelKey;
  impactNote: string;
}

export interface DecisionEvidenceRecord {
  evidenceId: string;
  timestamp: string;
  rateCardVersion: string;
  workloadName: string;
  inputSnapshot: {
    users: number;
    peakRps: number;
    avgRps: number;
    storageGb: number;
    outboundTransferGb: number;
    dataSensitivity: Level3;
    controlRequirement: Level3;
    maintenanceCapability: Level3;
    monthlyBudgetInr: number | null;
  };
  assumptionsUsed: string[];
  recommendedServiceModel: ServiceModelKey;
  recommendedDeploymentModel: DeploymentModelKey;
  cheapestFeasibleModel: CostModelKey;
  evidenceCompletenessPct: number;
  decisionReasons: string[];
}

export interface FullAnalysisResult {
  workload: WorkloadInput;
  experimentalOptions: ExperimentalOptions;
  generatedAt: string;
  rateCardVersion: string;
  cost: FiveWayCostResult;
  simulation: SimulationResult;
  serviceAdvice: ServiceModelAdvice;
  deploymentAdvice: DeploymentModelAdvice;
  hybridOptimizer: HybridOptimizerResult;
  breakEven: BreakEvenResult;
  decisionDNA: DecisionDNA;
  wasteFindings: WasteFinding[];
  risks: RiskItem[];
  insights: IntelligenceInsight[];
  efficiencyScore: EfficiencyScore;
  stabilityTests: StabilityFlip[];
  evidenceLedger: DecisionEvidenceRecord;
  assumptions: string[];
}

export interface SavedScenario {
  id: string;
  name: string;
  description: string;
  workload: WorkloadInput;
  analysisSummary: {
    recommendedServiceModel: ServiceModelKey;
    recommendedDeploymentModel: DeploymentModelKey;
    cheapestFeasibleModel: CostModelKey;
    cheapestMonthlyCost: number;
    recommendedMonthlyCost: number;
    slaBreachHours: number;
    efficiencyScore: number;
  };
  shareToken: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  storageMode: "postgres" | "local_fallback";
}
