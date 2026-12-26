import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { POST as estimatePost } from "@/app/api/estimate/route";
import { GET as healthGet } from "@/app/health/route";
import { WORKLOAD_PRESETS } from "@/lib/presets";
import { compareScenariosSchema, workloadSchema } from "@/lib/validation";

describe("Validation & API Endpoint Tests", () => {
  it("accepts all 5 built-in workload presets under Zod schema", () => {
    for (const preset of WORKLOAD_PRESETS) {
      const parsed = workloadSchema.safeParse(preset.workload);
      expect(parsed.success).toBe(true);
    }
  });

  it("rejects invalid hourly traffic length (<24 or >24)", () => {
    const bad = {
      ...WORKLOAD_PRESETS[0].workload,
      hourlyTraffic: [10, 20, 30],
    };
    expect(workloadSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects peakRps lower than avgRps and negative storage", () => {
    const bad = {
      ...WORKLOAD_PRESETS[0].workload,
      avgRps: 200,
      peakRps: 50,
      storageGb: -10,
    };
    expect(workloadSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects compare requests with fewer than 2 scenario ids", () => {
    expect(
      compareScenariosSchema.safeParse({ ids: ["sample-college_erp"] }).success,
    ).toBe(false);
    expect(compareScenariosSchema.safeParse({ ids: ["a", "b"] }).success).toBe(
      false,
    );
    expect(
      compareScenariosSchema.safeParse({
        ids: ["sample-college_erp", "sample-food_delivery"],
      }).success,
    ).toBe(true);
  });

  it("rejects invalid experimental options", async () => {
    const invalidOptions = [
      { targetUtilisationOverride: 0.1 },
      { targetUtilisationOverride: 1.2 },
      { trafficMultiplier: 0 },
      { trafficMultiplier: 11 },
      { simulationPlatform: "invalid" },
      { simulationVmTier: "ultra" },
    ];

    for (const options of invalidOptions) {
      const req = new NextRequest("http://localhost:3000/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workload: WORKLOAD_PRESETS[0].workload,
          options,
        }),
      });

      const res = await estimatePost(req);
      expect(res.status).toBe(400);
    }
  });

  it("POST /api/estimate returns complete structured JSON for valid workload", async () => {
    const req = new NextRequest("http://localhost:3000/api/estimate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workload: WORKLOAD_PRESETS[0].workload }),
    });
    const res = await estimatePost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.cost.models).toHaveLength(5);
    expect(data.simulation.rows).toHaveLength(24);
    expect(data.serviceAdvice.recommended).toBeTruthy();
    expect(data.deploymentAdvice.recommended).toBeTruthy();
    expect(data.rateCardVersion).toBe("ABES-2026-v1.0");
  });

  it("POST /api/estimate returns 400 on malformed JSON or validation errors", async () => {
    const badJson = new NextRequest("http://localhost:3000/api/estimate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });
    expect((await estimatePost(badJson)).status).toBe(400);

    const invalid = new NextRequest("http://localhost:3000/api/estimate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workload: { name: "x" } }),
    });
    expect((await estimatePost(invalid)).status).toBe(400);
  });

  it("GET /health returns real runtime metadata and honest database state", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.service).toBe("CLOUDWISE AI");
    expect(data.creator).toBe("Pradeepto Dixit");
    expect(data.problem).toBe("CloudWise / Problem 2");
    expect(data.roll_no).toBe("2500320100828");
    expect(typeof data.commit).toBe("string");
    expect(data.commit.length).toBeGreaterThan(0);
    expect(["connected", "not_configured", "degraded"]).toContain(
      data.database.status,
    );
    expect(typeof data.timestamp).toBe("string");
  });
});
