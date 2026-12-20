import { NextRequest, NextResponse } from "next/server";
import { getScenarioByShareToken } from "@/lib/db/repository";
import { runFullAnalysis } from "@/lib/engine";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const scenario = await getScenarioByShareToken(token);
  if (!scenario) {
    return NextResponse.json(
      { error: "Shared scenario not found or link is inactive" },
      { status: 404 }
    );
  }
  const analysis = runFullAnalysis(scenario.workload);
  return NextResponse.json(
    {
      readOnly: true,
      scenario,
      analysis,
    },
    { status: 200 }
  );
}
