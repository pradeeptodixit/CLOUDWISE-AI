import { NextResponse } from "next/server";
import { PROJECT_META } from "@/lib/constants";
import { probeDatabaseHealth } from "@/lib/db/postgres";

export const dynamic = "force-dynamic";

/**
 * Mandatory Health Check Endpoint: GET /health
 * Reports genuine runtime status, environment, problem identifier, version,
 * commit SHA (when provided by the platform), and live PostgreSQL connectivity.
 */
export async function GET() {
  const db = await probeDatabaseHealth();
  const commit =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GIT_COMMIT_SHA ||
    process.env.RENDER_GIT_COMMIT ||
    null;

  const overallStatus = db.status === "degraded" ? "degraded" : "ok";

  return NextResponse.json(
    {
      status: overallStatus,
      service: PROJECT_META.name,
      creator: PROJECT_META.creator,
      roll_no: PROJECT_META.rollNo,
      problem: PROJECT_META.problemId,
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
      version: process.env.APP_VERSION || PROJECT_META.version,
      rateCardVersion: PROJECT_META.rateCardVersion,
      commit: commit ? commit.slice(0, 12) : "unavailable",
      database: {
        status: db.status,
        latencyMs: db.latencyMs,
        detail: db.detail,
      },
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
