CREATE TABLE IF NOT EXISTS calendars (
  id TEXT PRIMARY KEY,
  share_id TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  year INTEGER NOT NULL,
  timezone TEXT NOT NULL,
  theme TEXT NOT NULL,
  template_slug TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  recovery_hash TEXT NOT NULL,
  recovery_salt TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS door_notes (
  id TEXT PRIMARY KEY,
  calendar_id TEXT NOT NULL REFERENCES calendars(id) ON DELETE CASCADE,
  day INTEGER NOT NULL CHECK(day BETWEEN 1 AND 24),
  sender_name TEXT NOT NULL,
  message TEXT NOT NULL,
  writer_token_hash TEXT,
  silhouette_index INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(calendar_id, day)
);

CREATE TABLE IF NOT EXISTS owner_sessions (
  id TEXT PRIMARY KEY,
  calendar_id TEXT NOT NULL REFERENCES calendars(id) ON DELETE CASCADE,
  session_token_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  UNIQUE(calendar_id, session_token_hash)
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS funnel_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_name TEXT NOT NULL,
  props_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_calendars_share_id ON calendars(share_id);
CREATE INDEX IF NOT EXISTS idx_door_notes_calendar ON door_notes(calendar_id);
CREATE INDEX IF NOT EXISTS idx_door_notes_writer ON door_notes(calendar_id, writer_token_hash);
CREATE INDEX IF NOT EXISTS idx_owner_sessions_token ON owner_sessions(session_token_hash);
