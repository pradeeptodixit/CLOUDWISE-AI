import { NextRequest, NextResponse } from "next/server";
import { getScenarioById } from "@/lib/db/repository";
import { runFullAnalysis } from "@/lib/engine";
import { compareScenariosSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = compareScenariosSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const results = [];
  for (const id of parsed.data.ids) {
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

  return NextResponse.json({ comparisons: results }, { status: 200 });
}
