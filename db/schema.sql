-- ============================================================================
-- CLOUDWISE AI — PostgreSQL Database Schema
-- ABES Cloud Hackathon 2026 | Problem Statement 2: CloudWise
-- Created & Engineered by Pradeepto Dixit
-- Compatible with free-tier PostgreSQL (Neon / Supabase / local PostgreSQL)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Core scenarios table
CREATE TABLE IF NOT EXISTS scenarios (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(100) NOT NULL CHECK (char_length(trim(name)) >= 2),
    description     TEXT NOT NULL DEFAULT '',
    current_version INTEGER NOT NULL DEFAULT 1 CHECK (current_version >= 1),
    is_sample       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Immutable version snapshots per scenario
CREATE TABLE IF NOT EXISTS scenario_versions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_id     UUID NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
    version_number  INTEGER NOT NULL CHECK (version_number >= 1),
    change_note     VARCHAR(255) NOT NULL DEFAULT 'Initial version',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (scenario_id, version_number)
);

-- 3. Detailed workload inputs per version
CREATE TABLE IF NOT EXISTS workload_configurations (
    id                               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_version_id              UUID NOT NULL UNIQUE REFERENCES scenario_versions(id) ON DELETE CASCADE,
    category                         VARCHAR(32) NOT NULL,
    users                            INTEGER NOT NULL CHECK (users >= 1),
    concurrent_users                 INTEGER NOT NULL CHECK (concurrent_users >= 0),
    avg_rps                          NUMERIC(10, 2) NOT NULL CHECK (avg_rps > 0),
    peak_rps                         NUMERIC(10, 2) NOT NULL CHECK (peak_rps >= avg_rps),
    hourly_traffic_json              JSONB NOT NULL CHECK (jsonb_array_length(hourly_traffic_json) = 24),
    storage_gb                       NUMERIC(12, 2) NOT NULL CHECK (storage_gb >= 0),
    outbound_transfer_gb             NUMERIC(12, 2) NOT NULL CHECK (outbound_transfer_gb >= 0),
    os_requirement                   VARCHAR(32) NOT NULL,
    data_sensitivity                 VARCHAR(16) NOT NULL,
    data_residency                   VARCHAR(24) NOT NULL,
    availability                     VARCHAR(16) NOT NULL,
    monthly_budget_inr               NUMERIC(14, 2),
    monthly_growth_rate_pct          NUMERIC(6, 2) NOT NULL DEFAULT 0,
    control_requirement              VARCHAR(16) NOT NULL,
    customisation_requirement        VARCHAR(16) NOT NULL,
    operational_complexity_pref      VARCHAR(24) NOT NULL,
    maintenance_capability           VARCHAR(16) NOT NULL,
    shared_institution_cluster       BOOLEAN NOT NULL DEFAULT FALSE,
    payload_json                     JSONB NOT NULL
);

-- 4. Five-way cost estimates
CREATE TABLE IF NOT EXISTS estimates (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_version_id         UUID NOT NULL UNIQUE REFERENCES scenario_versions(id) ON DELETE CASCADE,
    rate_card_version           VARCHAR(32) NOT NULL,
    cheapest_feasible_model     VARCHAR(32) NOT NULL,
    cheapest_monthly_cost_inr   NUMERIC(14, 2) NOT NULL,
    storage_cost_monthly_inr    NUMERIC(14, 2) NOT NULL,
    transfer_cost_monthly_inr   NUMERIC(14, 2) NOT NULL,
    cost_breakdown_json         JSONB NOT NULL,
    computed_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Service & deployment model recommendations
CREATE TABLE IF NOT EXISTS recommendation_results (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_version_id         UUID NOT NULL UNIQUE REFERENCES scenario_versions(id) ON DELETE CASCADE,
    recommended_service_model   VARCHAR(16) NOT NULL CHECK (recommended_service_model IN ('iaas', 'paas', 'saas')),
    service_suitability_score   INTEGER NOT NULL CHECK (service_suitability_score BETWEEN 0 AND 100),
    recommended_deployment      VARCHAR(16) NOT NULL CHECK (recommended_deployment IN ('public', 'private', 'hybrid', 'community')),
    deployment_suitability_score INTEGER NOT NULL CHECK (deployment_suitability_score BETWEEN 0 AND 100),
    efficiency_score            INTEGER NOT NULL CHECK (efficiency_score BETWEEN 0 AND 100),
    recommendation_json         JSONB NOT NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. 24-hour elasticity simulation outputs
CREATE TABLE IF NOT EXISTS simulation_results (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_version_id         UUID NOT NULL UNIQUE REFERENCES scenario_versions(id) ON DELETE CASCADE,
    platform                    VARCHAR(16) NOT NULL CHECK (platform IN ('iaas', 'paas')),
    target_utilisation          NUMERIC(4, 2) NOT NULL,
    scale_up_delay_hours        INTEGER NOT NULL DEFAULT 1,
    sla_breach_hours            INTEGER NOT NULL CHECK (sla_breach_hours BETWEEN 0 AND 24),
    hard_overload_hours         INTEGER NOT NULL CHECK (hard_overload_hours BETWEEN 0 AND 24),
    monthly_compute_delayed_inr NUMERIC(14, 2) NOT NULL,
    monthly_compute_fixed_inr   NUMERIC(14, 2) NOT NULL,
    rows_json                   JSONB NOT NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Read-only shareable scenario tokens
CREATE TABLE IF NOT EXISTS shared_scenarios (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_id     UUID NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
    share_token     VARCHAR(64) NOT NULL UNIQUE,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    view_count      INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ
);

-- 8. Auditable Decision Evidence Ledger
CREATE TABLE IF NOT EXISTS decision_evidence (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_version_id         UUID NOT NULL UNIQUE REFERENCES scenario_versions(id) ON DELETE CASCADE,
    evidence_code               VARCHAR(32) NOT NULL,
    rate_card_version           VARCHAR(32) NOT NULL,
    completeness_pct            INTEGER NOT NULL CHECK (completeness_pct BETWEEN 0 AND 100),
    evidence_snapshot_json      JSONB NOT NULL,
    recorded_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_scenarios_updated_at ON scenarios (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_scenario_versions_scenario ON scenario_versions (scenario_id, version_number DESC);
CREATE INDEX IF NOT EXISTS idx_shared_scenarios_token ON shared_scenarios (share_token) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_estimates_rate_card ON estimates (rate_card_version);
