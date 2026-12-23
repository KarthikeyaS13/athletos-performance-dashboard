-- Demo accounts hold sample data only. Nobody can sign in to them with a password.
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS demo_seeded_on DATE;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

-- A sample name must never stop a real person from using it.
DROP INDEX IF EXISTS users_display_name_idx;
CREATE UNIQUE INDEX users_display_name_idx ON users (lower(display_name)) WHERE NOT is_demo;

-- What the admin pages count: everything except sample data.
CREATE OR REPLACE VIEW real_workouts AS
SELECT w.id, w.owner_id, w.date, w.sport, w.type, w.distance, w.duration, w.rpe, w.load_score, w.notes, w.created_at
FROM workouts w JOIN users u ON u.id = w.owner_id WHERE NOT u.is_demo;
