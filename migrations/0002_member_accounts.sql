ALTER TABLE calendars ADD COLUMN owner_member_id TEXT;
CREATE INDEX IF NOT EXISTS idx_calendars_owner_member ON calendars(owner_member_id);

ALTER TABLE door_notes ADD COLUMN writer_member_id TEXT;
CREATE INDEX IF NOT EXISTS idx_door_notes_writer_member ON door_notes(writer_member_id);
