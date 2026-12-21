/**
 * Official ABES Cloud Rate Card & Fixed System Parameters
 * ABES Cloud Hackathon 2026 — Problem Statement 2: CloudWise
 * Created & Engineered by Pradeepto Dixit
 *
 * DO NOT alter these official values without updating the rate-card version.
 */

export const PROJECT_META = {
  name: "CLOUDWISE AI",
  subtitle: "Intelligent Cloud Cost & Architecture Optimisation Platform",
  tagline: "Think Smarter. Scale Better. Spend Wisely.",
  creator: "Pradeepto Dixit",
  rollNo: "2500320100828",
  creatorTitle: "Creator & Engineer of CLOUDWISE AI",
  hackathon: "ABES Cloud Hackathon 2026",
  problemId: "CloudWise / Problem 2",
  problemTitle: "CloudWise: Cloud Service Model and Cost Advisor",
  version: "1.0.0",
  rateCardVersion: "ABES-2026-v1.0",
} as const;

export const SYSTEM_PARAMS = {
  targetUtilisation: 0.7, // 70%
  minInstances: 1,
  scaleUpDelayHours: 1,
  monthlyHours: 720, // 30 days * 24 hours
  daysPerMonth: 30,
  hoursPerDay: 24,
  onPremiseAmortisationMonths: 36,
  reservedDiscountRate: 0.4, // 40% discount
} as const;

export type VmTierKey = "small" | "medium" | "large";

export interface VmTierSpec {
  key: VmTierKey;
  label: string;
  vcpu: number;
  ramGb: number;
  capacityRps: number;
  onDemandRatePerHour: number; // INR/hour
  reservedRatePerHour: number; // 40% discount, billed for 720 hours
}

export const VM_TIERS: Record<VmTierKey, VmTierSpec> = {
  small: {
    key: "small",
    label: "Small IaaS VM",
    vcpu: 2,
    ramGb: 4,
    capacityRps: 100,
    onDemandRatePerHour: 4,
    reservedRatePerHour: 4 * (1 - SYSTEM_PARAMS.reservedDiscountRate), // 2.4
  },
  medium: {
    key: "medium",
    label: "Medium IaaS VM",
    vcpu: 4,
    ramGb: 8,
    capacityRps: 200,
    onDemandRatePerHour: 8,
    reservedRatePerHour: 8 * (1 - SYSTEM_PARAMS.reservedDiscountRate), // 4.8
  },
  large: {
    key: "large",
    label: "Large IaaS VM",
    vcpu: 8,
    ramGb: 16,
    capacityRps: 400,
    onDemandRatePerHour: 16,
    reservedRatePerHour: 16 * (1 - SYSTEM_PARAMS.reservedDiscountRate), // 9.6
  },
};

export const OFFICIAL_RATE_CARD = {
  vmTiers: VM_TIERS,
  paas: {
    label: "PaaS Instance",
    capacityRps: 150,
    ratePerInstanceHour: 6, // INR/instance/hour
  },
  saas: {
    label: "SaaS Subscription",
    ratePerUserMonth: 150, // INR/user/month
    requestCapacity: "Unlimited" as const,
  },
  onPremise: {
    label: "On-Premise Server",
    equivalentVm: "large" as const,
    capacityRps: 400, // Equivalent to 1 Large VM
    upfrontHardwareCost: 240000, // INR 2,40,000
    amortisationMonths: 36,
    monthlyAmortisation: 240000 / 36, // INR 6,666.6667/month
    monthlyUpkeep: 3000, // Power & maintenance
  },
  storage: {
    ratePerGbMonth: 2, // INR/GB-month
  },
  dataTransferOut: {
    ratePerGb: 5, // INR/GB
  },
} as const;

export const SCALE_DOWN_POLICY_DESCRIPTION =
  "Scale-up enforces the official 1-hour provisioning delay (an instance requested at hour H becomes available at hour H+1). Because the official rate card does not specify a scale-down delay, excess instances are released at the next hour boundary when demand decreases (minimum 1 instance maintained). No artificial scale-down delay is invented.";

export const OFFICIAL_RATE_CARD_TABLE = [
  { model: "Small IaaS VM", spec: "2 vCPU, 4 GB RAM, 100 req/s", rate: "₹4/hour" },
  { model: "Medium IaaS VM", spec: "4 vCPU, 8 GB RAM, 200 req/s", rate: "₹8/hour" },
  { model: "Large IaaS VM", spec: "8 vCPU, 16 GB RAM, 400 req/s", rate: "₹16/hour" },
  { model: "Reserved IaaS", spec: "Corresponding VM with 40% discount", rate: "720 hrs billed" },
  { model: "PaaS", spec: "150 req/s per instance", rate: "₹6/instance/hour" },
  { model: "SaaS", spec: "Unlimited request capacity per rate card", rate: "₹150/user/month" },
  { model: "On-premise", spec: "Capacity equiv. to 1 Large VM (400 req/s)", rate: "₹2,40,000 upfront" },
  { model: "On-premise upkeep", spec: "Power and maintenance", rate: "₹3,000/month" },
  { model: "Storage", spec: "Per GB-month", rate: "₹2/GB-month" },
  { model: "Data transfer out", spec: "Per GB outbound", rate: "₹5/GB" },
] as const;
