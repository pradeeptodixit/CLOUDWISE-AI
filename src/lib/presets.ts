import type { AppCategory, WorkloadInput } from "./types";

export interface WorkloadPreset {
  id: Exclude<AppCategory, "custom">;
  name: string;
  tagline: string;
  trafficRationale: string;
  workload: WorkloadInput;
}

/**
 * 5 Professionally Documented Workload Presets
 * Every preset includes EXACTLY 24 hourly RPS values (00:00 through 23:00).
 * These are illustrative sample workloads designed to demonstrate ABES CloudWise decision logic.
 */
export const WORKLOAD_PRESETS: WorkloadPreset[] = [
  {
    id: "college_erp",
    name: "College ERP",
    tagline: "Campus academic portal, attendance, exams & fee payments",
    trafficRationale:
      "Low overnight usage (8–18 req/s), sharp morning login spike at 09:00–11:00 (115–155 req/s) for attendance & timetables, steady afternoon lab traffic, and a modest evening portal check before dipping after 22:00.",
    workload: {
      name: "ABES Campus ERP Portal",
      category: "college_erp",
      users: 4500,
      concurrentUsers: 650,
      avgRps: 63.75,
      peakRps: 155,
      hourlyTraffic: [
        10, 8, 8, 9, 12, 18, 32, 65, 115, 155, 142, 128, 96, 118, 134, 120, 92, 68, 52, 46, 38,
        28, 20, 14,
      ],
      storageGb: 650,
      outboundTransferGb: 950,
      osRequirement: "standard_linux",
      dataSensitivity: "high",
      dataResidency: "regional",
      availability: "99.5",
      monthlyBudgetInr: 35000,
      monthlyGrowthRatePct: 5,
      controlRequirement: "medium",
      customisationRequirement: "high",
      operationalComplexityPreference: "balanced",
      maintenanceCapability: "medium",
      sharedInstitutionCluster: true,
      description:
        "Illustrative university ERP handling student records, attendance, examination schedules, grades, and semester fee workflows across academic departments.",
    },
  },
  {
    id: "food_delivery",
    name: "Food Delivery Platform",
    tagline: "Hyper-spiky lunch & dinner ordering marketplace",
    trafficRationale:
      "Classic twin-peak curve: very quiet 02:00–07:00 (15–30 req/s), sharp lunch surge 12:00–14:00 (210–265 req/s), afternoon lull, and intense dinner peak 19:00–22:00 (290–360 req/s) — ideal for stressing the 1-hour scale-up delay.",
    workload: {
      name: "QuickBite Food Delivery",
      category: "food_delivery",
      users: 12000,
      concurrentUsers: 2100,
      avgRps: 118.1,
      peakRps: 360,
      hourlyTraffic: [
        48, 28, 18, 15, 14, 16, 26, 45, 72, 92, 120, 210, 265, 225, 125, 88, 102, 158, 290, 360,
        325, 240, 142, 82,
      ],
      storageGb: 1200,
      outboundTransferGb: 2400,
      osRequirement: "standard_linux",
      dataSensitivity: "medium",
      dataResidency: "regional",
      availability: "99.9",
      monthlyBudgetInr: 55000,
      monthlyGrowthRatePct: 12,
      controlRequirement: "medium",
      customisationRequirement: "high",
      operationalComplexityPreference: "minimal",
      maintenanceCapability: "medium",
      sharedInstitutionCluster: false,
      description:
        "Illustrative real-time ordering, restaurant discovery, and delivery tracking platform with strong meal-time traffic bursts and high outbound API traffic.",
    },
  },
  {
    id: "ecommerce",
    name: "E-commerce Application",
    tagline: "Catalog browsing, checkout & promotional flash sales",
    trafficRationale:
      "Steady daytime shopping traffic (95–185 req/s) escalating into an evening mobile shopping peak (240–310 req/s at 20:00–21:00) with sustained cart and payment API loads.",
    workload: {
      name: "ShopGrid Retail Storefront",
      category: "ecommerce",
      users: 8500,
      concurrentUsers: 1400,
      avgRps: 124.2,
      peakRps: 310,
      hourlyTraffic: [
        52, 34, 24, 20, 22, 30, 48, 78, 112, 145, 168, 175, 162, 170, 182, 185, 196, 218, 248,
        295, 310, 250, 165, 96,
      ],
      storageGb: 1800,
      outboundTransferGb: 3200,
      osRequirement: "custom_os_kernel",
      dataSensitivity: "high",
      dataResidency: "strict_on_soil",
      availability: "99.99",
      monthlyBudgetInr: 75000,
      monthlyGrowthRatePct: 10,
      controlRequirement: "high",
      customisationRequirement: "high",
      operationalComplexityPreference: "full_control",
      maintenanceCapability: "high",
      sharedInstitutionCluster: false,
      description:
        "Illustrative multi-category retail storefront with strict payment data protection, custom caching/kernel tuning, high availability, and heavy image/asset egress.",
    },
  },
  {
    id: "elearning",
    name: "Online Learning Platform",
    tagline: "LMS courses, recorded lectures, quizzes & live doubt sessions",
    trafficRationale:
      "Modest daytime study load (45–95 req/s), strong post-college/work study peak from 17:00–22:00 (140–220 req/s), and significant video/content outbound transfer.",
    workload: {
      name: "LearnFlow LMS Platform",
      category: "elearning",
      users: 6000,
      concurrentUsers: 900,
      avgRps: 90.0,
      peakRps: 220,
      hourlyTraffic: [
        36, 22, 16, 14, 15, 20, 34, 52, 68, 82, 90, 95, 84, 78, 86, 108, 140, 178, 205, 220, 212,
        175, 118, 68,
      ],
      storageGb: 2500,
      outboundTransferGb: 4200,
      osRequirement: "managed_none",
      dataSensitivity: "medium",
      dataResidency: "none",
      availability: "99.5",
      monthlyBudgetInr: 45000,
      monthlyGrowthRatePct: 8,
      controlRequirement: "low",
      customisationRequirement: "medium",
      operationalComplexityPreference: "minimal",
      maintenanceCapability: "low",
      sharedInstitutionCluster: false,
      description:
        "Illustrative online course and quiz platform focused on low operations overhead, high content storage, and heavy outbound bandwidth for video lectures.",
    },
  },
  {
    id: "general_saas",
    name: "General SaaS Application",
    tagline: "Small B2B team collaboration & workflow automation suite",
    trafficRationale:
      "Low predictable office-hours load (10–62 req/s) for a compact team where turn-key SaaS or a single Small VM avoids unnecessary infrastructure engineering.",
    workload: {
      name: "TeamDesk Workspace",
      category: "general_saas",
      users: 80,
      concurrentUsers: 32,
      avgRps: 26.8,
      peakRps: 62,
      hourlyTraffic: [
        8, 6, 5, 5, 6, 8, 12, 22, 38, 55, 62, 58, 42, 50, 56, 52, 44, 30, 18, 14, 12, 11, 10, 9,
      ],
      storageGb: 250,
      outboundTransferGb: 180,
      osRequirement: "managed_none",
      dataSensitivity: "low",
      dataResidency: "none",
      availability: "99.5",
      monthlyBudgetInr: 20000,
      monthlyGrowthRatePct: 6,
      controlRequirement: "low",
      customisationRequirement: "low",
      operationalComplexityPreference: "minimal",
      maintenanceCapability: "low",
      sharedInstitutionCluster: false,
      description:
        "Illustrative compact business collaboration tool with low user count, minimal customisation, and zero DevOps team — demonstrating where SaaS excels.",
    },
  },
];

export const DEFAULT_WORKLOAD: WorkloadInput = WORKLOAD_PRESETS[0].workload;

export function getPresetById(id: string): WorkloadPreset | undefined {
  return WORKLOAD_PRESETS.find((p) => p.id === id);
}

export function recalcTrafficStats(hourlyTraffic: number[]): { avgRps: number; peakRps: number } {
  if (!hourlyTraffic.length) return { avgRps: 1, peakRps: 1 };
  const sum = hourlyTraffic.reduce((a, b) => a + b, 0);
  const max = Math.max(...hourlyTraffic);
  return {
    avgRps: Math.max(0.1, Number((sum / hourlyTraffic.length).toFixed(2))),
    peakRps: Math.max(0.1, Number(max.toFixed(2))),
  };
}
