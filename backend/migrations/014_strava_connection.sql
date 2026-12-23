-- Remove what the old "mock Strava" button created.
DELETE FROM workouts WHERE strava_activity_id LIKE 'mock\_%';
DELETE FROM strava_tokens WHERE access_token = 'mock_access_token';

-- One-time values that tie a trip to Strava to the person who started it.
CREATE TABLE IF NOT EXISTS strava_oauth_states (
  state_hash CHAR(64) PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Two people may share an activity, or one person may have two accounts.
ALTER TABLE workouts DROP CONSTRAINT IF EXISTS workouts_strava_activity_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS workouts_owner_strava_activity_idx ON workouts (owner_id, strava_activity_id);

-- Strava allows copies to be kept for seven days, so remember when each was last fetched.
ALTER TABLE workouts ADD COLUMN IF NOT EXISTS strava_fetched_at TIMESTAMP WITH TIME ZONE;
UPDATE workouts SET strava_fetched_at = created_at WHERE strava_activity_id IS NOT NULL;

-- Routes were stored but never used. They reveal where people live and train.
ALTER TABLE workouts DROP COLUMN IF EXISTS gps_polyline;

-- Imported workouts count toward records by themselves, so nothing waits for approval.
DROP TABLE IF EXISTS pending_pr_suggestions;
