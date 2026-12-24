import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { runFullAnalysis } from "../engine";
import { WORKLOAD_PRESETS } from "../presets";
import type { FullAnalysisResult, SavedScenario, WorkloadInput } from "../types";
import { ensurePostgresSchema, getPool, isPostgresConfigured } from "./postgres";

const LOCAL_DIR = path.join(process.cwd(), "data");
const LOCAL_FILE = path.join(LOCAL_DIR, "scenarios.local.json");

function buildSummary(analysis: FullAnalysisResult): SavedScenario["analysisSummary"] {
  const cheapest = analysis.cost.models.find((m) => m.key === analysis.cost.cheapestFeasibleKey)!;
  const recommended =
    analysis.cost.models.find(
      (m) => m.serviceCategory === analysis.serviceAdvice.recommended && m.feasible
    ) ?? cheapest;

  return {
    recommendedServiceModel: analysis.serviceAdvice.recommended,
    recommendedDeploymentModel: analysis.deploymentAdvice.recommended,
    cheapestFeasibleModel: analysis.cost.cheapestFeasibleKey,
    cheapestMonthlyCost: Math.round(cheapest.totalMonthlyCost),
    recommendedMonthlyCost: Math.round(recommended.totalMonthlyCost),
    slaBreachHours: analysis.simulation.summary.targetSlaBreachHours,
    efficiencyScore: analysis.efficiencyScore.overall,
  };
}

function createSampleScenarios(): SavedScenario[] {
  const now = new Date().toISOString();
  const picks = [WORKLOAD_PRESETS[0], WORKLOAD_PRESETS[1], WORKLOAD_PRESETS[4]];
  return picks.map((preset, idx) => {
    const analysis = runFullAnalysis(preset.workload);
    return {
      id: `sample-${preset.id}`,
      name: `[Sample] ${preset.name}`,
      description: preset.workload.description,
      workload: preset.workload,
      analysisSummary: buildSummary(analysis),
      shareToken: null,
      createdAt: new Date(Date.now() - (3 - idx) * 3600_000).toISOString(),
      updatedAt: now,
      version: 1,
      storageMode: "local_fallback",
    };
  });
}

async function readLocalStore(): Promise<SavedScenario[]> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as SavedScenario[];
    return [];
  } catch {
    const samples = createSampleScenarios();
    await writeLocalStore(samples);
    return samples;
  }
}

async function writeLocalStore(items: SavedScenario[]): Promise<void> {
  try {
    await fs.mkdir(LOCAL_DIR, { recursive: true });
    await fs.writeFile(LOCAL_FILE, JSON.stringify(items, null, 2), "utf8");
  } catch {
    // On read-only serverless filesystems without DATABASE_URL, ignore write failure gracefully
  }
}

function mapPgRow(row: Record<string, unknown>): SavedScenario {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ""),
    workload: row.payload_json as WorkloadInput,
    analysisSummary: row.summary_json as SavedScenario["analysisSummary"],
    shareToken: row.share_token ? String(row.share_token) : null,
    createdAt: new Date(row.created_at as string).toISOString(),
    updatedAt: new Date(row.updated_at as string).toISOString(),
    version: Number(row.current_version ?? 1),
    storageMode: "postgres",
  };
}

export async function listScenarios(): Promise<{
  scenarios: SavedScenario[];
  storageMode: "postgres" | "local_fallback";
}> {
  if (isPostgresConfigured()) {
    const pool = getPool();
    if (pool) {
      try {
        await ensurePostgresSchema();
        const res = await pool.query(`
          SELECT s.id, s.name, s.description, s.current_version, s.created_at, s.updated_at,
                 wc.payload_json,
                 jsonb_build_object(
                   'recommendedServiceModel', rr.recommended_service_model,
                   'recommendedDeploymentModel', rr.recommended_deployment,
                   'cheapestFeasibleModel', e.cheapest_feasible_model,
                   'cheapestMonthlyCost', e.cheapest_monthly_cost_inr,
                   'recommendedMonthlyCost', e.cheapest_monthly_cost_inr,
                   'slaBreachHours', sr.sla_breach_hours,
                   'efficiencyScore', rr.efficiency_score
                 ) AS summary_json,
                 (SELECT ss.share_token FROM shared_scenarios ss WHERE ss.scenario_id = s.id AND ss.is_active = TRUE ORDER BY ss.created_at DESC LIMIT 1) AS share_token
          FROM scenarios s
          JOIN scenario_versions sv ON sv.scenario_id = s.id AND sv.version_number = s.current_version
          JOIN workload_configurations wc ON wc.scenario_version_id = sv.id
          JOIN estimates e ON e.scenario_version_id = sv.id
          JOIN recommendation_results rr ON rr.scenario_version_id = sv.id
          JOIN simulation_results sr ON sr.scenario_version_id = sv.id
          ORDER BY s.updated_at DESC
          LIMIT 50
        `);
        return { scenarios: res.rows.map(mapPgRow), storageMode: "postgres" };
      } catch {
        // Fall back transparently
      }
    }
  }
  const local = await readLocalStore();
  return {
    scenarios: [...local].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    storageMode: "local_fallback",
  };
}

export async function getScenarioById(id: string): Promise<SavedScenario | null> {
  if (isPostgresConfigured()) {
    const pool = getPool();
    if (pool && /^[0-9a-f-]{36}$/i.test(id)) {
      try {
        await ensurePostgresSchema();
        const res = await pool.query(
          `
          SELECT s.id, s.name, s.description, s.current_version, s.created_at, s.updated_at,
                 wc.payload_json,
                 jsonb_build_object(
                   'recommendedServiceModel', rr.recommended_service_model,
                   'recommendedDeploymentModel', rr.recommended_deployment,
                   'cheapestFeasibleModel', e.cheapest_feasible_model,
                   'cheapestMonthlyCost', e.cheapest_monthly_cost_inr,
                   'recommendedMonthlyCost', e.cheapest_monthly_cost_inr,
                   'slaBreachHours', sr.sla_breach_hours,
                   'efficiencyScore', rr.efficiency_score
                 ) AS summary_json,
                 (SELECT ss.share_token FROM shared_scenarios ss WHERE ss.scenario_id = s.id AND ss.is_active = TRUE ORDER BY ss.created_at DESC LIMIT 1) AS share_token
          FROM scenarios s
          JOIN scenario_versions sv ON sv.scenario_id = s.id AND sv.version_number = s.current_version
          JOIN workload_configurations wc ON wc.scenario_version_id = sv.id
          JOIN estimates e ON e.scenario_version_id = sv.id
          JOIN recommendation_results rr ON rr.scenario_version_id = sv.id
          JOIN simulation_results sr ON sr.scenario_version_id = sv.id
          WHERE s.id = $1
          `,
          [id]
        );
        if (res.rows[0]) return mapPgRow(res.rows[0]);
      } catch {
        // Fallback
      }
    }
  }
  const local = await readLocalStore();
  return local.find((s) => s.id === id) ?? null;
}

export async function createScenario(
  name: string,
  description: string,
  workload: WorkloadInput
): Promise<SavedScenario> {
  const analysis = runFullAnalysis(workload);
  const summary = buildSummary(analysis);
  const now = new Date().toISOString();
  const scenarioId = crypto.randomUUID();

  if (isPostgresConfigured()) {
    const pool = getPool();
    if (pool) {
      const client = await pool.connect().catch(() => null);
      if (client) {
        try {
          await ensurePostgresSchema();
          await client.query("BEGIN");
          const versionId = crypto.randomUUID();
          await client.query(
            `INSERT INTO scenarios (id, name, description, current_version, is_sample, created_at, updated_at)
             VALUES ($1, $2, $3, 1, FALSE, $4, $4)`,
            [scenarioId, name, description, now]
          );
          await client.query(
            `INSERT INTO scenario_versions (id, scenario_id, version_number, change_note, created_at)
             VALUES ($1, $2, 1, 'Initial saved scenario', $3)`,
            [versionId, scenarioId, now]
          );
          await client.query(
            `INSERT INTO workload_configurations (
              id, scenario_version_id, category, users, concurrent_users, avg_rps, peak_rps,
              hourly_traffic_json, storage_gb, outbound_transfer_gb, os_requirement,
              data_sensitivity, data_residency, availability, monthly_budget_inr,
              monthly_growth_rate_pct, control_requirement, customisation_requirement,
              operational_complexity_pref, maintenance_capability, shared_institution_cluster, payload_json
            ) VALUES (
              $1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22::jsonb
            )`,
            [
              crypto.randomUUID(),
              versionId,
              workload.category,
              workload.users,
              workload.concurrentUsers,
              workload.avgRps,
              workload.peakRps,
              JSON.stringify(workload.hourlyTraffic),
              workload.storageGb,
              workload.outboundTransferGb,
              workload.osRequirement,
              workload.dataSensitivity,
              workload.dataResidency,
              workload.availability,
              workload.monthlyBudgetInr,
              workload.monthlyGrowthRatePct,
              workload.controlRequirement,
              workload.customisationRequirement,
              workload.operationalComplexityPreference,
              workload.maintenanceCapability,
              workload.sharedInstitutionCluster,
              JSON.stringify(workload),
            ]
          );
          await client.query(
            `INSERT INTO estimates (
              id, scenario_version_id, rate_card_version, cheapest_feasible_model,
              cheapest_monthly_cost_inr, storage_cost_monthly_inr, transfer_cost_monthly_inr, cost_breakdown_json
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
            [
              crypto.randomUUID(),
              versionId,
              analysis.rateCardVersion,
              summary.cheapestFeasibleModel,
              summary.cheapestMonthlyCost,
              analysis.cost.sharedCosts.storageCostMonthly,
              analysis.cost.sharedCosts.transferCostMonthly,
              JSON.stringify(analysis.cost.models),
            ]
          );
          await client.query(
            `INSERT INTO recommendation_results (
              id, scenario_version_id, recommended_service_model, service_suitability_score,
              recommended_deployment, deployment_suitability_score, efficiency_score, recommendation_json
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
            [
              crypto.randomUUID(),
              versionId,
              analysis.serviceAdvice.recommended,
              analysis.serviceAdvice.suitabilityScore,
              analysis.deploymentAdvice.recommended,
              analysis.deploymentAdvice.suitabilityScore,
              analysis.efficiencyScore.overall,
              JSON.stringify({
                service: analysis.serviceAdvice,
                deployment: analysis.deploymentAdvice,
              }),
            ]
          );
          await client.query(
            `INSERT INTO simulation_results (
              id, scenario_version_id, platform, target_utilisation, scale_up_delay_hours,
              sla_breach_hours, hard_overload_hours, monthly_compute_delayed_inr,
              monthly_compute_fixed_inr, rows_json
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,
            [
              crypto.randomUUID(),
              versionId,
              analysis.simulation.platform,
              analysis.simulation.targetUtilisation,
              analysis.simulation.scaleUpDelayHours,
              analysis.simulation.summary.targetSlaBreachHours,
              analysis.simulation.summary.hardOverloadHours,
              analysis.simulation.summary.monthlyComputeDelayed,
              analysis.simulation.summary.monthlyComputeFixed,
              JSON.stringify(analysis.simulation.rows),
            ]
          );





          await client.query(
            `INSERT INTO decision_evidence (
              id, scenario_version_id, evidence_code, rate_card_version,
              completeness_pct, evidence_snapshot_json
            ) VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
            [
              crypto.randomUUID(),
              versionId,
              analysis.evidenceLedger.evidenceId,
              analysis.evidenceLedger.rateCardVersion,
              analysis.evidenceLedger.evidenceCompletenessPct,
              JSON.stringify(analysis.evidenceLedger),
            ]
          );
          await client.query("COMMIT");
          return {
            id: scenarioId,
            name,
            description,
            workload,
            analysisSummary: summary,
            shareToken: null,
            createdAt: now,
            updatedAt: now,
            version: 1,
            storageMode: "postgres",
          };
        } catch {
          await client.query("ROLLBACK").catch(() => undefined);
        } finally {
          client.release();
        }
      }
    }
  }

  const saved: SavedScenario = {
    id: scenarioId,
    name,
    description,
    workload,
    analysisSummary: summary,
    shareToken: null,
    createdAt: now,
    updatedAt: now,
    version: 1,
    storageMode: "local_fallback",
  };
  const local = await readLocalStore();
  local.unshift(saved);
  await writeLocalStore(local.slice(0, 100));
  return saved;
}

export async function updateScenario(
  id: string,
  patch: { name?: string; description?: string; workload?: WorkloadInput }
): Promise<SavedScenario | null> {
  const existing = await getScenarioById(id);
  if (!existing) return null;

  const nextName = patch.name ?? existing.name;
  const nextDesc = patch.description ?? existing.description;
  const nextWorkload = patch.workload ?? existing.workload;
  const analysis = runFullAnalysis(nextWorkload);
  const summary = buildSummary(analysis);
  const now = new Date().toISOString();
  const nextVersion = existing.version + 1;

  if (existing.storageMode === "postgres" && isPostgresConfigured()) {
    const pool = getPool();
    if (pool) {
      const client = await pool.connect().catch(() => null);
      if (client) {
        try {
          await client.query("BEGIN");
          const versionId = crypto.randomUUID();
          await client.query(
            `UPDATE scenarios SET name = $2, description = $3, current_version = $4, updated_at = $5 WHERE id = $1`,
            [id, nextName, nextDesc, nextVersion, now]
          );
          await client.query(
            `INSERT INTO scenario_versions (id, scenario_id, version_number, change_note, created_at)
             VALUES ($1,$2,$3,'Scenario updated',$4)`,
            [versionId, id, nextVersion, now]
          );
          await client.query(
            `INSERT INTO workload_configurations (
              id, scenario_version_id, category, users, concurrent_users, avg_rps, peak_rps,
              hourly_traffic_json, storage_gb, outbound_transfer_gb, os_requirement,
              data_sensitivity, data_residency, availability, monthly_budget_inr,
              monthly_growth_rate_pct, control_requirement, customisation_requirement,
              operational_complexity_pref, maintenance_capability, shared_institution_cluster, payload_json
            ) VALUES (
              $1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22::jsonb
            )`,
            [
              crypto.randomUUID(),
              versionId,
              nextWorkload.category,
              nextWorkload.users,
              nextWorkload.concurrentUsers,
              nextWorkload.avgRps,
              nextWorkload.peakRps,
              JSON.stringify(nextWorkload.hourlyTraffic),
              nextWorkload.storageGb,
              nextWorkload.outboundTransferGb,
              nextWorkload.osRequirement,
              nextWorkload.dataSensitivity,
              nextWorkload.dataResidency,
              nextWorkload.availability,
              nextWorkload.monthlyBudgetInr,
              nextWorkload.monthlyGrowthRatePct,
              nextWorkload.controlRequirement,
              nextWorkload.customisationRequirement,
              nextWorkload.operationalComplexityPreference,
              nextWorkload.maintenanceCapability,
              nextWorkload.sharedInstitutionCluster,
              JSON.stringify(nextWorkload),
            ]
          );
          await client.query(
            `INSERT INTO estimates (
              id, scenario_version_id, rate_card_version, cheapest_feasible_model,
              cheapest_monthly_cost_inr, storage_cost_monthly_inr, transfer_cost_monthly_inr, cost_breakdown_json
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
            [
              crypto.randomUUID(),
              versionId,
              analysis.rateCardVersion,
              summary.cheapestFeasibleModel,
              summary.cheapestMonthlyCost,
              analysis.cost.sharedCosts.storageCostMonthly,
              analysis.cost.sharedCosts.transferCostMonthly,
              JSON.stringify(analysis.cost.models),
            ]
          );
          await client.query(
            `INSERT INTO recommendation_results (
              id, scenario_version_id, recommended_service_model, service_suitability_score,
              recommended_deployment, deployment_suitability_score, efficiency_score, recommendation_json
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
            [
              crypto.randomUUID(),
              versionId,
              analysis.serviceAdvice.recommended,
              analysis.serviceAdvice.suitabilityScore,
              analysis.deploymentAdvice.recommended,
              analysis.deploymentAdvice.suitabilityScore,
              analysis.efficiencyScore.overall,
              JSON.stringify({
                service: analysis.serviceAdvice,
                deployment: analysis.deploymentAdvice,
              }),
            ]
          );

          await client.query(
            `INSERT INTO simulation_results (
              id, scenario_version_id, platform, target_utilisation, scale_up_delay_hours,
              sla_breach_hours, hard_overload_hours, monthly_compute_delayed_inr,
              monthly_compute_fixed_inr, rows_json
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,
            [
              crypto.randomUUID(),
              versionId,
              analysis.simulation.platform,
              analysis.simulation.targetUtilisation,
              analysis.simulation.scaleUpDelayHours,
              analysis.simulation.summary.targetSlaBreachHours,
              analysis.simulation.summary.hardOverloadHours,
              analysis.simulation.summary.monthlyComputeDelayed,
              analysis.simulation.summary.monthlyComputeFixed,
              JSON.stringify(analysis.simulation.rows),
            ]
          );

          await client.query(
            `INSERT INTO decision_evidence (
              id, scenario_version_id, evidence_code, rate_card_version,
              completeness_pct, evidence_snapshot_json
            ) VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
            [
              crypto.randomUUID(),
              versionId,
              analysis.evidenceLedger.evidenceId,
              analysis.evidenceLedger.rateCardVersion,
              analysis.evidenceLedger.evidenceCompletenessPct,
              JSON.stringify(analysis.evidenceLedger),
            ]
          );
          await client.query("COMMIT");
          return {
            ...existing,
            name: nextName,
            description: nextDesc,
            workload: nextWorkload,
            analysisSummary: summary,
            updatedAt: now,
            version: nextVersion,
          };
        } catch {
          await client.query("ROLLBACK").catch(() => undefined);
        } finally {
          client.release();
        }
      }
    }
  }

  const local = await readLocalStore();
  const idx = local.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  const updated: SavedScenario = {
    ...local[idx],
    name: nextName,
    description: nextDesc,
    workload: nextWorkload,
    analysisSummary: summary,
    updatedAt: now,
    version: nextVersion,
  };
  local[idx] = updated;
  await writeLocalStore(local);
  return updated;
}

export async function deleteScenario(id: string): Promise<boolean> {
  if (isPostgresConfigured() && /^[0-9a-f-]{36}$/i.test(id)) {
    const pool = getPool();
    if (pool) {
      try {
        const res = await pool.query(`DELETE FROM scenarios WHERE id = $1`, [id]);
        if ((res.rowCount ?? 0) > 0) return true;
      } catch {
        // Fallback
      }
    }
  }
  const local = await readLocalStore();
  const filtered = local.filter((s) => s.id !== id);
  if (filtered.length === local.length) return false;
  await writeLocalStore(filtered);
  return true;
}

export async function createShareToken(id: string): Promise<{ token: string } | null> {
  const existing = await getScenarioById(id);
  if (!existing) return null;
  if (existing.shareToken) return { token: existing.shareToken };

  const token = crypto.randomBytes(12).toString("base64url");

  if (existing.storageMode === "postgres" && isPostgresConfigured()) {
    const pool = getPool();
    if (pool) {
      try {
        await pool.query(
          `INSERT INTO shared_scenarios (id, scenario_id, share_token, is_active) VALUES ($1,$2,$3,TRUE)`,
          [crypto.randomUUID(), id, token]
        );
        return { token };
      } catch {
        // Fallback
      }
    }
  }

  const local = await readLocalStore();
  const idx = local.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  local[idx].shareToken = token;
  await writeLocalStore(local);
  return { token };
}

export async function getScenarioByShareToken(token: string): Promise<SavedScenario | null> {
  const safeToken = token.trim();
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(safeToken)) return null;

  if (isPostgresConfigured()) {
    const pool = getPool();
    if (pool) {
      try {
        const res = await pool.query(
          `SELECT scenario_id FROM shared_scenarios WHERE share_token = $1 AND is_active = TRUE LIMIT 1`,
          [safeToken]
        );
        if (res.rows[0]?.scenario_id) {
          await pool.query(
            `UPDATE shared_scenarios SET view_count = view_count + 1 WHERE share_token = $1`,
            [safeToken]
          );
          return await getScenarioById(String(res.rows[0].scenario_id));
        }
      } catch {
        // Fallback
      }
    }
  }

  const local = await readLocalStore();
  return local.find((s) => s.shareToken === safeToken) ?? null;
}
