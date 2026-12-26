import { z } from "zod";

export const workloadSchema = z
  .object({
    name: z.string().trim().min(2, "Application name must be at least 2 characters").max(80),
    category: z.enum([
      "college_erp",
      "food_delivery",
      "ecommerce",
      "elearning",
      "general_saas",
      "custom",
    ]),
    users: z.number().finite().int().min(1, "Users must be at least 1").max(10_000_000),
    concurrentUsers: z.number().finite().int().min(0).max(10_000_000),
    avgRps: z.number().finite().min(0.1, "Average RPS must be positive").max(100_000),
    peakRps: z.number().finite().min(0.1, "Peak RPS must be positive").max(200_000),
    hourlyTraffic: z
      .array(z.number().finite().min(0, "Traffic cannot be negative").max(200_000))
      .length(24, "Hourly traffic must contain exactly 24 numeric values"),
    storageGb: z.number().finite().min(0, "Storage cannot be negative").max(1_000_000),
    outboundTransferGb: z.number().finite().min(0, "Data transfer cannot be negative").max(1_000_000),
    osRequirement: z.enum(["managed_none", "standard_linux", "custom_os_kernel"]),
    dataSensitivity: z.enum(["low", "medium", "high"]),
    dataResidency: z.enum(["none", "regional", "strict_on_soil"]),
    availability: z.enum(["99.0", "99.5", "99.9", "99.99"]),
    monthlyBudgetInr: z
      .number()
      .finite()
      .min(0, "Budget cannot be negative")
      .max(100_000_000)
      .nullable(),
    monthlyGrowthRatePct: z.number().finite().min(-50).max(200),
    controlRequirement: z.enum(["low", "medium", "high"]),
    customisationRequirement: z.enum(["low", "medium", "high"]),
    operationalComplexityPreference: z.enum(["minimal", "balanced", "full_control"]),
    maintenanceCapability: z.enum(["low", "medium", "high"]),
    sharedInstitutionCluster: z.boolean().default(false),
    description: z.string().max(600).default(""),
  })
  .superRefine((data, ctx) => {
    if (data.peakRps < data.avgRps) {
      ctx.addIssue({
        code: "custom",
        path: ["peakRps"],
        message: "Peak RPS cannot be lower than average RPS",
      });
    }
    if (data.concurrentUsers > data.users) {
      ctx.addIssue({
        code: "custom",
        path: ["concurrentUsers"],
        message: "Concurrent users cannot exceed total users",
      });
    }
  });

export const experimentalOptionsSchema = z
  .object({
    targetUtilisationOverride: z.number().finite().min(0.3).max(0.95).optional(),
    trafficMultiplier: z.number().finite().min(0.1).max(10).optional(),
    simulationPlatform: z.enum(["iaas", "paas"]).optional(),
    simulationVmTier: z.enum(["small", "medium", "large"]).optional(),
  })
  .optional();

export const estimateRequestSchema = z.object({
  workload: workloadSchema,
  options: experimentalOptionsSchema,
});

export const createScenarioSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().max(600).default(""),
  workload: workloadSchema,
});

export const updateScenarioSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().max(600).optional(),
  workload: workloadSchema.optional(),
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAMPLE_ID_REGEX = /^sample-[a-z0-9_-]{2,40}$/i;
export const SHARE_TOKEN_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

export const scenarioIdSchema = z
  .string()
  .trim()
  .min(1, "Scenario ID is required")
  .max(64, "Scenario ID is too long")
  .refine((val) => UUID_REGEX.test(val) || SAMPLE_ID_REGEX.test(val), {
    message: "Invalid scenario ID format",
  });

export const shareTokenSchema = z
  .string()
  .trim()
  .min(8, "Invalid share token format")
  .max(64, "Invalid share token format")
  .regex(SHARE_TOKEN_REGEX, "Invalid share token format");

export const compareScenariosSchema = z.object({
  ids: z
    .array(scenarioIdSchema)
    .min(2, "Select at least 2 scenarios to compare")
    .max(5, "Compare at most 5 scenarios at once"),
});
