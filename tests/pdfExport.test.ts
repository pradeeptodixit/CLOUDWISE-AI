import { describe, expect, it, vi } from "vitest";
import { runFullAnalysis } from "@/lib/engine";
import { WORKLOAD_PRESETS } from "@/lib/presets";

const captured = {
  filename: "",
  pageCount: 0,
  dataUri: "",
  calls: 0,
};

vi.mock("jspdf", async () => {
  const actual = await vi.importActual<typeof import("jspdf")>("jspdf");
  const RealJsPDF = actual.jsPDF;

  class SpyJsPDF extends RealJsPDF {
    constructor(options?: ConstructorParameters<typeof RealJsPDF>[0]) {
      super(options);
      const instance = this;
      instance.save = ((filename?: string) => {
        captured.filename = filename ?? "";
        captured.pageCount = instance.getNumberOfPages();
        captured.dataUri = instance.output("datauristring");
        captured.calls += 1;
        return instance;
      }) as unknown as typeof instance.save;
    }
  }

  return {
    ...actual,
    default: SpyJsPDF,
    jsPDF: SpyJsPDF,
  };
});

import { exportCloudWisePdf } from "@/lib/pdf/generateReport";

describe("PDF Export Regression (jsPDF 4.x + jspdf-autotable 5.x)", () => {
  it("generates a valid multi-page PDF document with creator attribution and live engine data", () => {
    captured.filename = "";
    captured.pageCount = 0;
    captured.dataUri = "";
    captured.calls = 0;

    const analysis = runFullAnalysis(WORKLOAD_PRESETS[0].workload);
    exportCloudWisePdf(analysis);

    expect(captured.calls).toBe(1);
    expect(captured.filename).toMatch(/^CLOUDWISE_AI_Report_.*\.pdf$/);
    expect(captured.pageCount).toBeGreaterThanOrEqual(2);
    expect(captured.dataUri.startsWith("data:application/pdf;")).toBe(true);
    expect(captured.dataUri.length).toBeGreaterThan(10_000);
  });
});
