ALTER TABLE calendars ADD COLUMN is_golden INTEGER NOT NULL DEFAULT 0;
ALTER TABLE calendars ADD COLUMN golden_gifted_by TEXT;
ALTER TABLE calendars ADD COLUMN deleted_at TEXT;
ALTER TABLE calendars ADD COLUMN updated_at TEXT;

ALTER TABLE door_notes ADD COLUMN is_anonymous INTEGER NOT NULL DEFAULT 0;
ALTER TABLE door_notes ADD COLUMN door_style TEXT NOT NULL DEFAULT 'classic';
ALTER TABLE door_notes ADD COLUMN photo_data TEXT;
ALTER TABLE door_notes ADD COLUMN credit_unlock_key TEXT;

CREATE TABLE IF NOT EXISTS door_shared_notes (
  id TEXT PRIMARY KEY,
  calendar_id TEXT NOT NULL REFERENCES calendars(id) ON DELETE CASCADE,
  day INTEGER NOT NULL CHECK(day BETWEEN 1 AND 24),
  sender_name TEXT NOT NULL,
  is_anonymous INTEGER NOT NULL DEFAULT 0,
  message TEXT NOT NULL,
  door_style TEXT NOT NULL DEFAULT 'gold',
  photo_data TEXT,
  writer_token_hash TEXT,
  writer_member_id TEXT,
  silhouette_index INTEGER NOT NULL DEFAULT 0,
  credit_unlock_key TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_door_shared_notes_cal_day
  ON door_shared_notes(calendar_id, day);

CREATE TABLE IF NOT EXISTS door_peeks (
  id TEXT PRIMARY KEY,
  calendar_id TEXT NOT NULL REFERENCES calendars(id) ON DELETE CASCADE,
  day INTEGER NOT NULL CHECK(day BETWEEN 1 AND 24),
  member_id TEXT NOT NULL,
  credit_unlock_key TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(calendar_id, day, member_id)
);
