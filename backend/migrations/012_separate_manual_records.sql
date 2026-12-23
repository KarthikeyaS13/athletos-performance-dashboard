-- Records come from two places: worked out from workouts, or typed in by the athlete.
-- Keeping them apart means recalculating one can never remove the other.
ALTER TABLE prs ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'workout';
ALTER TABLE prs DROP CONSTRAINT IF EXISTS prs_pkey;
ALTER TABLE prs ADD PRIMARY KEY (owner_id, sport, event, source);
