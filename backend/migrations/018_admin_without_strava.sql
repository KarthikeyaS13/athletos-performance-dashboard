-- Strava only allows its data to be shown to the athlete it belongs to, so admin pages leave it out.
CREATE OR REPLACE VIEW real_workouts AS
SELECT w.id, w.owner_id, w.date, w.sport, w.type, w.distance, w.duration, w.rpe, w.load_score, w.notes, w.created_at
FROM workouts w JOIN users u ON u.id = w.owner_id WHERE NOT u.is_demo AND w.strava_activity_id IS NULL;
