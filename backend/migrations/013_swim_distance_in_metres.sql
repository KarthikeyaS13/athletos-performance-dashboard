-- The form asked for swim distance in km while everything else expected metres. Nobody logs a
-- swim of 10 metres or less, so small values must be km. Load is worked out again to match.
UPDATE workouts
SET distance = distance * 1000,
    load_score = ROUND(distance * 1000 / 100 * 8 * rpe / 5.0)
WHERE sport = 'Swimming' AND strava_activity_id IS NULL AND distance > 0 AND distance <= 10;
