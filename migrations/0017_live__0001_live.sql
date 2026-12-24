CREATE TABLE live_sources (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  data TEXT NOT NULL CHECK (json_valid(data)),
  version INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  created_by TEXT NOT NULL CHECK (json_valid(created_by)),
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL CHECK (json_valid(updated_by)),
  deleted_at TEXT
);

-- Where each source is and how to sign in. It is apart from the source's record because these are
-- secrets, which must not reach history, exports or agents.
CREATE TABLE live_secrets (
  record_id TEXT PRIMARY KEY,
  address TEXT NOT NULL,
  sign_in TEXT NOT NULL CHECK (json_valid(sign_in)),
  -- The path of each reading, by its id. Those taken away stay, so that undo works.
  paths TEXT NOT NULL CHECK (json_valid(paths))
);

-- The last reply to each reading. It is only a copy.
CREATE TABLE live_replies (
  reading_id TEXT PRIMARY KEY,
  record_id TEXT NOT NULL,
  body TEXT,
  -- When the body was read, and when the deck last tried.
  read_at TEXT,
  checked_at TEXT NOT NULL,
  error TEXT
);
CREATE INDEX live_replies_source ON live_replies (record_id);

-- Values kept over time, for charts of services that only say what is true now.
CREATE TABLE live_samples (
  reading_id TEXT NOT NULL,
  path TEXT NOT NULL,
  at TEXT NOT NULL,
  record_id TEXT NOT NULL,
  value REAL NOT NULL,
  PRIMARY KEY (reading_id, path, at)
) WITHOUT ROWID;
CREATE INDEX live_samples_source ON live_samples (record_id);
CREATE INDEX live_samples_age ON live_samples (at);
