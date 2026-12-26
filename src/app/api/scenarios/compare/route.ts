import { NextRequest, NextResponse } from "next/server";
import { getScenarioById } from "@/lib/db/repository";
import { runFullAnalysis } from "@/lib/engine";
import { MAX_COMPARE_BODY_BYTES, readJsonWithLimit } from "@/lib/http";
import { compareScenariosSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const read = await readJsonWithLimit(req, MAX_COMPARE_BODY_BYTES);
  if (!read.ok) {
    return read.response;
  }

  const parsed = compareScenariosSchema.safeParse(read.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const uniqueIds = Array.from(new Set(parsed.data.ids));
    const results = [];
    for (const id of uniqueIds) {
      const scenario = await getScenarioById(id);
      if (scenario) {
        results.push({
          scenario,
          analysis: runFullAnalysis(scenario.workload),
        });
      }
    }

    if (results.length < 2) {
      return NextResponse.json(
        { error: "At least 2 valid scenarios are required for comparison." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { comparisons: results },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[POST /api/scenarios/compare]", err);
    return NextResponse.json(
      { error: "Failed to compare scenarios" },
      { status: 500 }
    );
  }
}
