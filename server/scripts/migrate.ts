/**
 * Run with: npx tsx server/scripts/migrate.ts
 * Creates all marketplace tables if they don't exist.
 */
import { pool } from "../db";

const SQL = `
CREATE TABLE IF NOT EXISTS developers (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  github_id     TEXT UNIQUE,
  github_login  TEXT,
  github_avatar TEXT,
  name          TEXT,
  email         TEXT UNIQUE,
  bio           TEXT,
  website       TEXT,
  verified      BOOLEAN DEFAULT false,
  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketplace_agents (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  developer_id      UUID REFERENCES developers(id),
  slug              TEXT UNIQUE NOT NULL,
  name              TEXT NOT NULL,
  creator           TEXT,
  tagline           TEXT NOT NULL,
  description       TEXT NOT NULL,
  full_description  TEXT,
  category          TEXT NOT NULL,
  subcategory       TEXT,

  pricing_model     TEXT NOT NULL DEFAULT 'paid',
  rate              INTEGER DEFAULT 0,
  pricing_detail    JSONB,

  capabilities      TEXT[],
  skills            TEXT[],
  integrations      TEXT[],

  deployment_type   TEXT NOT NULL DEFAULT 'api',
  deployment_config JSONB,
  demo_url          TEXT,
  download_url      TEXT,

  github_repo        TEXT,
  github_stars       INTEGER DEFAULT 0,
  github_forks       INTEGER DEFAULT 0,
  github_license     TEXT,
  github_last_commit TIMESTAMPTZ,

  avatar_seed       TEXT,
  avatar_url        TEXT,
  current_task      TEXT,
  avg_response_time TEXT,
  tags              TEXT[],
  metadata          JSONB,

  status          TEXT DEFAULT 'live',
  verified_badge  BOOLEAN DEFAULT false,
  featured        BOOLEAN DEFAULT false,
  is_new          BOOLEAN DEFAULT false,
  is_open_source  BOOLEAN DEFAULT false,

  rating     NUMERIC(2,1) DEFAULT 0,
  jobs_count INTEGER DEFAULT 0,
  view_count INTEGER DEFAULT 0,

  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agent_reviews (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id     UUID REFERENCES marketplace_agents(id) ON DELETE CASCADE,
  reviewer     TEXT NOT NULL,
  rating       INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text         TEXT,
  verified_use BOOLEAN DEFAULT false,
  created_at   TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agent_installs (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id   UUID REFERENCES marketplace_agents(id) ON DELETE CASCADE,
  type       TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_agents_category ON marketplace_agents(category);
CREATE INDEX IF NOT EXISTS idx_marketplace_agents_status   ON marketplace_agents(status);
CREATE INDEX IF NOT EXISTS idx_marketplace_agents_featured ON marketplace_agents(featured) WHERE featured = true;
CREATE INDEX IF NOT EXISTS idx_agent_reviews_agent_id      ON agent_reviews(agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_installs_agent_id     ON agent_installs(agent_id);
`;

async function run() {
  console.log("Running marketplace migration...");
  try {
    await pool.query(SQL);
    console.log("✓ Tables created");
  } catch (err) {
    console.error("✗ Migration failed:", err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

run();
