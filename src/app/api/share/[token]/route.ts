import { NextRequest, NextResponse } from "next/server";
import { getScenarioByShareToken } from "@/lib/db/repository";
import { runFullAnalysis } from "@/lib/engine";
import { shareTokenSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const tokenParse = shareTokenSchema.safeParse(token);
  if (!tokenParse.success) {
    return NextResponse.json(
      { error: "Invalid share token format" },
      { status: 400 }
    );
  }

  try {
    const scenario = await getScenarioByShareToken(tokenParse.data);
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
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/share/[token]]", err);
    return NextResponse.json(
      { error: "Failed to load shared scenario" },
      { status: 500 }
    );
  }
}
