import { NextRequest, NextResponse } from "next/server";
import { createShareToken } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await createShareToken(id);
  if (!result) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }
  return NextResponse.json(
    { token: result.token, sharePath: `/share/${result.token}` },
    { status: 200 }
  );
}
