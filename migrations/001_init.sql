CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','researcher','editor','admin')),
  lang TEXT NOT NULL DEFAULT 'en',
  disabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS folders (
  id SERIAL PRIMARY KEY,
  owner_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS investigations (
  id SERIAL PRIMARY KEY,
  owner_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  folder_id INT REFERENCES folders(id) ON DELETE SET NULL,
  category_id INT REFERENCES categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  input_type TEXT NOT NULL CHECK (input_type IN ('text','url','document','image')),
  original_text TEXT NOT NULL DEFAULT '',
  source_url TEXT,
  upload_id INT,
  lang TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed')),
  assessment TEXT CHECK (assessment IN ('supported','contradicted','mixed','inconclusive')),
  confidence REAL,
  explanation TEXT,
  uncertainty TEXT,
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','link','review','public')),
  share_token TEXT UNIQUE,
  editor_note TEXT,
  editor_assessment TEXT CHECK (editor_assessment IN ('supported','contradicted','mixed','inconclusive')),
  reviewed_by INT REFERENCES users(id),
  published_at TIMESTAMPTZ,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_inv_owner ON investigations(owner_id);
CREATE INDEX IF NOT EXISTS idx_inv_vis ON investigations(visibility);
CREATE TABLE IF NOT EXISTS investigation_members (
  investigation_id INT NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  can_edit BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (investigation_id, user_id)
);
CREATE TABLE IF NOT EXISTS claims (
  id SERIAL PRIMARY KEY,
  investigation_id INT NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
  position INT NOT NULL,
  text TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('factual','opinion','unclear')),
  check_worthy BOOLEAN NOT NULL DEFAULT FALSE,
  assessment TEXT CHECK (assessment IN ('supported','contradicted','mixed','inconclusive')),
  confidence REAL,
  explanation TEXT,
  normalized TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_claims_inv ON claims(investigation_id);
CREATE TABLE IF NOT EXISTS entities (
  id SERIAL PRIMARY KEY,
  investigation_id INT NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
  claim_id INT REFERENCES claims(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('date','person','place','organization','number')),
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sources (
  id SERIAL PRIMARY KEY,
  domain TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'unknown',
  credibility TEXT NOT NULL DEFAULT 'unrated' CHECK (credibility IN ('high','medium','low','unrated')),
  note TEXT,
  rated_by TEXT NOT NULL DEFAULT 'starter-list'
);
CREATE TABLE IF NOT EXISTS evidence (
  id SERIAL PRIMARY KEY,
  investigation_id INT NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
  claim_id INT NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  domain TEXT NOT NULL,
  published_at TEXT,
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  quote TEXT,
  stance TEXT NOT NULL CHECK (stance IN ('supports','challenges','related')),
  stance_method TEXT NOT NULL DEFAULT 'lexical',
  relevance REAL NOT NULL DEFAULT 0,
  rating TEXT,
  reviewer_stance TEXT CHECK (reviewer_stance IN ('supports','challenges','related','irrelevant'))
);
CREATE INDEX IF NOT EXISTS idx_ev_claim ON evidence(claim_id);
CREATE TABLE IF NOT EXISTS timeline_events (
  id SERIAL PRIMARY KEY,
  investigation_id INT NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
  at TEXT NOT NULL,
  kind TEXT NOT NULL,
  label TEXT NOT NULL,
  url TEXT
);
CREATE TABLE IF NOT EXISTS uploads (
  id SERIAL PRIMARY KEY,
  owner_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INT NOT NULL,
  sha256 TEXT NOT NULL,
  data BYTEA NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS jobs (
  id SERIAL PRIMARY KEY,
  kind TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed')),
  attempts INT NOT NULL DEFAULT 0,
  error TEXT,
  run_after TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS http_cache (
  key TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  status INT NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS reports (
  id SERIAL PRIMARY KEY,
  investigation_id INT NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
  reporter_id INT REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS editorial_reviews (
  id SERIAL PRIMARY KEY,
  investigation_id INT NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
  editor_id INT NOT NULL REFERENCES users(id),
  decision TEXT NOT NULL CHECK (decision IN ('approved','rejected','changes_requested')),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS comments (
  id SERIAL PRIMARY KEY,
  investigation_id INT NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INT,
  action TEXT NOT NULL,
  target TEXT,
  detail JSONB,
  ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT NOT NULL,
  window_start BIGINT NOT NULL,
  count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);
