import { NextRequest, NextResponse } from "next/server";
import { createShareToken } from "@/lib/db/repository";
import { scenarioIdSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const idParse = scenarioIdSchema.safeParse(id);
  if (!idParse.success) {
    return NextResponse.json(
      { error: "Invalid scenario ID format" },
      { status: 400 }
    );
  }

  try {
    const result = await createShareToken(idParse.data);
    if (!result) {
      return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
    }
    return NextResponse.json(
      { token: result.token, sharePath: `/share/${result.token}` },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[POST /api/scenarios/[id]/share]", err);
    return NextResponse.json(
      { error: "Failed to create share link" },
      { status: 500 }
    );
  }
}
