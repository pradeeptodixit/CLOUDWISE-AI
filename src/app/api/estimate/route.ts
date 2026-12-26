import { NextRequest, NextResponse } from "next/server";
import { runFullAnalysis } from "@/lib/engine";
import { MAX_ESTIMATE_BODY_BYTES, readJsonWithLimit } from "@/lib/http";
import { estimateRequestSchema, workloadSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Mandatory Cost & Recommendation Endpoint: POST /api/estimate
 * Accepts either { workload, options? } or a raw workload object directly.
 */
export async function POST(req: NextRequest) {
  try {
    const read = await readJsonWithLimit(req, MAX_ESTIMATE_BODY_BYTES);
    if (!read.ok) {
      return read.response;
    }

    const body = read.data;
    const wrappedParse = estimateRequestSchema.safeParse(body);
    let workload;
    let options;

    if (wrappedParse.success) {
      workload = wrappedParse.data.workload;
      options = wrappedParse.data.options;
    } else {
      const directParse = workloadSchema.safeParse(body);
      if (!directParse.success) {
        return NextResponse.json(
          {
            error: "Validation failed",
            details: wrappedParse.error.flatten(),
          },
          { status: 400 }
        );
      }
      workload = directParse.data;
      options = undefined;
    }

    const analysis = runFullAnalysis(workload, options);
    return NextResponse.json(analysis, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[POST /api/estimate]", err);
    return NextResponse.json({ error: "Unexpected estimation error" }, { status: 500 });
  }
}
