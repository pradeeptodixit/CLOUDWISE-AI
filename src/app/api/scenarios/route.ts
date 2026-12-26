import { NextRequest, NextResponse } from "next/server";
import { createScenario, listScenarios } from "@/lib/db/repository";
import { MAX_SCENARIO_BODY_BYTES, readJsonWithLimit } from "@/lib/http";
import { createScenarioSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await listScenarios();
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[GET /api/scenarios]", err);
    return NextResponse.json(
      { error: "Failed to list scenarios" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const read = await readJsonWithLimit(req, MAX_SCENARIO_BODY_BYTES);
    if (!read.ok) {
      return read.response;
    }

    const parsed = createScenarioSchema.safeParse(read.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const saved = await createScenario(
      parsed.data.name,
      parsed.data.description,
      parsed.data.workload
    );
    return NextResponse.json(
      { scenario: saved },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[POST /api/scenarios]", err);
    return NextResponse.json(
      { error: "Failed to save scenario" },
      { status: 500 }
    );
  }
}
