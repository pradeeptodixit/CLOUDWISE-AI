import { NextRequest, NextResponse } from "next/server";
import { deleteScenario, getScenarioById, updateScenario } from "@/lib/db/repository";
import { MAX_SCENARIO_BODY_BYTES, readJsonWithLimit } from "@/lib/http";
import { scenarioIdSchema, updateScenarioSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

function parseScenarioId(rawId: string) {
  return scenarioIdSchema.safeParse(rawId);
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const idParse = parseScenarioId(id);
  if (!idParse.success) {
    return NextResponse.json(
      { error: "Invalid scenario ID format" },
      { status: 400 }
    );
  }

  try {
    const scenario = await getScenarioById(idParse.data);
    if (!scenario) {
      return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
    }
    return NextResponse.json(
      { scenario },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[GET /api/scenarios/[id]]", err);
    return NextResponse.json({ error: "Failed to retrieve scenario" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const idParse = parseScenarioId(id);
  if (!idParse.success) {
    return NextResponse.json(
      { error: "Invalid scenario ID format" },
      { status: 400 }
    );
  }

  const read = await readJsonWithLimit(req, MAX_SCENARIO_BODY_BYTES);
  if (!read.ok) {
    return read.response;
  }

  const parsed = updateScenarioSchema.safeParse(read.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const updated = await updateScenario(idParse.data, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
    }
    return NextResponse.json(
      { scenario: updated },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[PATCH /api/scenarios/[id]]", err);
    return NextResponse.json({ error: "Failed to update scenario" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return PATCH(req, context);
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const idParse = parseScenarioId(id);
  if (!idParse.success) {
    return NextResponse.json(
      { error: "Invalid scenario ID format" },
      { status: 400 }
    );
  }

  try {
    const deleted = await deleteScenario(idParse.data);
    if (!deleted) {
      return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
    }
    return NextResponse.json(
      { deleted: true, id: idParse.data },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[DELETE /api/scenarios/[id]]", err);
    return NextResponse.json({ error: "Failed to delete scenario" }, { status: 500 });
  }
}
