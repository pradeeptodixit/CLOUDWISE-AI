import { NextRequest, NextResponse } from "next/server";
import { runFullAnalysis } from "@/lib/engine";
import { estimateRequestSchema, workloadSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 64 * 1024; // 64 KB safety limit

/**
 * Mandatory Cost & Recommendation Endpoint: POST /api/estimate
 * Accepts either { workload, options? } or a raw workload object directly.
 */
export async function POST(req: NextRequest) {
  try {
    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Payload too large", maxBytes: MAX_BODY_BYTES },
        { status: 413 }
      );
    }

    const rawText = await req.text();
    if (rawText.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Payload too large", maxBytes: MAX_BODY_BYTES },
        { status: 413 }
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }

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
    return NextResponse.json(analysis, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected estimation error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
