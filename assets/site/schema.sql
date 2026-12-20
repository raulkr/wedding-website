CREATE TABLE IF NOT EXISTS rsvps (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  name       TEXT NOT NULL,
  phone      TEXT,
  side       TEXT NOT NULL CHECK (side IN ('a', 'b')),
  attending  INTEGER NOT NULL CHECK (attending IN (0, 1)),
  guests     INTEGER NOT NULL CHECK (guests BETWEEN 0 AND 30),
  events     TEXT NOT NULL, -- JSON array of stable event IDs
  invited_as TEXT,
  message    TEXT,
  is_public  INTEGER NOT NULL DEFAULT 0,
  hidden     INTEGER NOT NULL DEFAULT 0,
  ip_hash    TEXT
);

CREATE INDEX IF NOT EXISTS idx_rsvps_ip_time ON rsvps (ip_hash, created_at);
