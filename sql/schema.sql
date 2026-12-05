-- XANOUAR KEYAUTH SQL — PostgreSQL schema and idempotent migration.
-- Run from the repository root with a trusted migration connection or in the database SQL editor.

CREATE TABLE IF NOT EXISTS projects (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  public_key VARCHAR(96) NOT NULL UNIQUE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  announcement TEXT NOT NULL DEFAULT '',
  latest_version VARCHAR(50) NOT NULL DEFAULT '1.0.0',
  update_url TEXT NOT NULL DEFAULT '',
  auto_expire_days INTEGER NOT NULL DEFAULT 60 CHECK (auto_expire_days >= 0),
  expires_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS license_keys (
  id BIGSERIAL PRIMARY KEY,
  key_code VARCHAR(128) NOT NULL UNIQUE,
  hwid VARCHAR(255) DEFAULT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'revoked', 'expired', 'banned')),
  expires_at TIMESTAMPTZ DEFAULT NULL,
  max_devices INTEGER NOT NULL DEFAULT 1 CHECK (max_devices >= 1),
  note TEXT NOT NULL DEFAULT '',
  last_ip VARCHAR(64) DEFAULT NULL,
  last_seen_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_logs (
  id BIGSERIAL PRIMARY KEY,
  key_code VARCHAR(128) NOT NULL,
  hwid VARCHAR(255) DEFAULT NULL,
  action VARCHAR(64) NOT NULL,
  success BOOLEAN NOT NULL DEFAULT FALSE,
  reason TEXT NOT NULL DEFAULT '',
  ip_address VARCHAR(64) DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE license_keys
  ADD COLUMN IF NOT EXISTS project_id BIGINT REFERENCES projects(id) ON DELETE SET NULL;
ALTER TABLE auth_logs
  ADD COLUMN IF NOT EXISTS project_id BIGINT REFERENCES projects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS country_code VARCHAR(2) DEFAULT NULL;

CREATE TABLE IF NOT EXISTS api_rate_limits (
  bucket_key CHAR(64) PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 1 CHECK (request_count >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS panel_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  locked BOOLEAN NOT NULL DEFAULT FALSE,
  lock_reason TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO panel_settings (id, locked, lock_reason)
VALUES (1, FALSE, '')
ON CONFLICT (id) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_projects_enabled ON projects (enabled);
CREATE INDEX IF NOT EXISTS idx_projects_deleted_at ON projects (deleted_at);
CREATE INDEX IF NOT EXISTS idx_projects_expires_at ON projects (expires_at);
CREATE INDEX IF NOT EXISTS idx_license_keys_status ON license_keys (status);
CREATE INDEX IF NOT EXISTS idx_license_keys_expires_at ON license_keys (expires_at);
CREATE INDEX IF NOT EXISTS idx_license_keys_project_id ON license_keys (project_id);
CREATE INDEX IF NOT EXISTS idx_auth_logs_key_code ON auth_logs (key_code);
CREATE INDEX IF NOT EXISTS idx_auth_logs_created_at ON auth_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_logs_project_id ON auth_logs (project_id);
CREATE INDEX IF NOT EXISTS idx_auth_logs_country_created_at ON auth_logs (country_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_api_rate_limits_updated_at ON api_rate_limits (updated_at);

CREATE OR REPLACE FUNCTION set_updated_at_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_projects_updated_at ON projects;
CREATE TRIGGER trg_projects_updated_at
BEFORE UPDATE ON projects
FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_license_keys_updated_at ON license_keys;
CREATE TRIGGER trg_license_keys_updated_at
BEFORE UPDATE ON license_keys
FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_panel_settings_updated_at ON panel_settings;
CREATE TRIGGER trg_panel_settings_updated_at
BEFORE UPDATE ON panel_settings
FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();
