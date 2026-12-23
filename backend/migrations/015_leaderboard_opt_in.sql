-- Nobody appears on the leaderboard until they join and choose the name shown there.
ALTER TABLE users ADD COLUMN IF NOT EXISTS show_on_leaderboard BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name VARCHAR(30);
CREATE UNIQUE INDEX IF NOT EXISTS users_display_name_idx ON users (lower(display_name));
