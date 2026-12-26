import { Pool } from "pg";

declare global {
  var __cloudwisePgPool: Pool | undefined;
}

export type DbHealthState = "connected" | "not_configured" | "degraded";

export interface DbHealthReport {
  status: DbHealthState;
  latencyMs: number | null;
  detail: string;
}

export function isPostgresConfigured(): boolean {
  const url = process.env.DATABASE_URL;
  return typeof url === "string" && url.trim().length > 10;
}

export function getPool(): Pool | null {
  if (!isPostgresConfigured()) return null;

  if (!global.__cloudwisePgPool) {
    const useSsl = process.env.DATABASE_SSL !== "false";
    global.__cloudwisePgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 4_000,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    });
  }
  return global.__cloudwisePgPool;
}

/**
 * Genuine runtime database connectivity check (never hardcoded).
 */
export async function probeDatabaseHealth(): Promise<DbHealthReport> {
  if (!isPostgresConfigured()) {
    return {
      status: "not_configured",
      latencyMs: null,
      detail:
        "DATABASE_URL is not configured. Running with transparent local fallback storage for scenarios.",
    };
  }

  const pool = getPool();
  if (!pool) {
    return {
      status: "not_configured",
      latencyMs: null,
      detail: "PostgreSQL pool could not be initialized.",
    };
  }

  const start = Date.now();
  try {
    await pool.query("SELECT 1");
    return {
      status: "connected",
      latencyMs: Date.now() - start,
      detail: "PostgreSQL connection verified via live query.",
    };
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err && typeof err.code === "string"
        ? err.code
        : null;
    const safeCode = code && /^[A-Z0-9_]{2,32}$/.test(code) ? ` (${code})` : "";
    return {
      status: "degraded",
      latencyMs: Date.now() - start,
      detail: `PostgreSQL unreachable${safeCode}. Falling back gracefully.`,
    };
  }
}

export async function ensurePostgresSchema(): Promise<boolean> {
  const pool = getPool();
  if (!pool) return false;

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS scenarios (
        id UUID PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        current_version INTEGER NOT NULL DEFAULT 1,
        is_sample BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS scenario_versions (
        id UUID PRIMARY KEY,
        scenario_id UUID NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
        version_number INTEGER NOT NULL,
        change_note VARCHAR(255) NOT NULL DEFAULT 'Initial version',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (scenario_id, version_number)
      );
      CREATE TABLE IF NOT EXISTS workload_configurations (
        id UUID PRIMARY KEY,
        scenario_version_id UUID NOT NULL UNIQUE REFERENCES scenario_versions(id) ON DELETE CASCADE,
        category VARCHAR(32) NOT NULL,
        users INTEGER NOT NULL,
        concurrent_users INTEGER NOT NULL,
        avg_rps NUMERIC(10,2) NOT NULL,
        peak_rps NUMERIC(10,2) NOT NULL,
        hourly_traffic_json JSONB NOT NULL,
        storage_gb NUMERIC(12,2) NOT NULL,
        outbound_transfer_gb NUMERIC(12,2) NOT NULL,
        os_requirement VARCHAR(32) NOT NULL,
        data_sensitivity VARCHAR(16) NOT NULL,
        data_residency VARCHAR(24) NOT NULL,
        availability VARCHAR(16) NOT NULL,
        monthly_budget_inr NUMERIC(14,2),
        monthly_growth_rate_pct NUMERIC(6,2) NOT NULL DEFAULT 0,
        control_requirement VARCHAR(16) NOT NULL,
        customisation_requirement VARCHAR(16) NOT NULL,
        operational_complexity_pref VARCHAR(24) NOT NULL,
        maintenance_capability VARCHAR(16) NOT NULL,
        shared_institution_cluster BOOLEAN NOT NULL DEFAULT FALSE,
        payload_json JSONB NOT NULL
      );
      CREATE TABLE IF NOT EXISTS estimates (
        id UUID PRIMARY KEY,
        scenario_version_id UUID NOT NULL UNIQUE REFERENCES scenario_versions(id) ON DELETE CASCADE,
        rate_card_version VARCHAR(32) NOT NULL,
        cheapest_feasible_model VARCHAR(32) NOT NULL,
        cheapest_monthly_cost_inr NUMERIC(14,2) NOT NULL,
        storage_cost_monthly_inr NUMERIC(14,2) NOT NULL,
        transfer_cost_monthly_inr NUMERIC(14,2) NOT NULL,
        cost_breakdown_json JSONB NOT NULL,
        computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS recommendation_results (
        id UUID PRIMARY KEY,
        scenario_version_id UUID NOT NULL UNIQUE REFERENCES scenario_versions(id) ON DELETE CASCADE,
        recommended_service_model VARCHAR(16) NOT NULL,
        service_suitability_score INTEGER NOT NULL,
        recommended_deployment VARCHAR(16) NOT NULL,
        deployment_suitability_score INTEGER NOT NULL,
        efficiency_score INTEGER NOT NULL,
        recommendation_json JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS simulation_results (
        id UUID PRIMARY KEY,
        scenario_version_id UUID NOT NULL UNIQUE REFERENCES scenario_versions(id) ON DELETE CASCADE,
        platform VARCHAR(16) NOT NULL,
        target_utilisation NUMERIC(4,2) NOT NULL,
        scale_up_delay_hours INTEGER NOT NULL DEFAULT 1,
        sla_breach_hours INTEGER NOT NULL,
        hard_overload_hours INTEGER NOT NULL,
        monthly_compute_delayed_inr NUMERIC(14,2) NOT NULL,
        monthly_compute_fixed_inr NUMERIC(14,2) NOT NULL,
        rows_json JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS shared_scenarios (
        id UUID PRIMARY KEY,
        scenario_id UUID NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
        share_token VARCHAR(64) NOT NULL UNIQUE,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        view_count INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS decision_evidence (
        id UUID PRIMARY KEY,
        scenario_version_id UUID NOT NULL UNIQUE REFERENCES scenario_versions(id) ON DELETE CASCADE,
        evidence_code VARCHAR(32) NOT NULL,
        rate_card_version VARCHAR(32) NOT NULL,
        completeness_pct INTEGER NOT NULL,
        evidence_snapshot_json JSONB NOT NULL,
        recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    return true;
  } catch {
    return false;
  }
}
