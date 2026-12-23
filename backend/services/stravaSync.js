import { query, withTransaction } from '../db.js';
import { calculateTrainingLoad } from '../utils/trainingLoad.js';
import { recalculateRecords } from './personalRecords.js';
import { StravaError, fetchActivitiesSince, refreshTokens, revokeToken } from './stravaClient.js';

const DAY = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 90;
const REFRESH_MARGIN = 5 * 60 * 1000;
// Strava's activity list has no perceived effort, so imports start in the middle. Athletes can edit it.
const DEFAULT_EFFORT = 5;

const SPORTS = {
  Run: 'Running', TrailRun: 'Running', VirtualRun: 'Running',
  Ride: 'Cycling', GravelRide: 'Cycling', MountainBikeRide: 'Cycling', VirtualRide: 'Cycling',
  Swim: 'Swimming',
  WeightTraining: 'Strength Training', Crossfit: 'Strength Training',
};

const toDuration = (seconds) =>
  [seconds / 3600, (seconds % 3600) / 60, seconds % 60].map((part) => String(Math.floor(part)).padStart(2, '0')).join(':');

const toWorkout = (activity) => {
  const sport = SPORTS[activity.sport_type ?? activity.type];
  if (!sport || !(activity.moving_time > 0)) return null;
  const metres = Number(activity.distance) || 0;
  let distance = null;
  if (sport === 'Swimming') distance = Math.round(metres);
  else if (sport !== 'Strength Training') distance = Number((metres / 1000).toFixed(2));

  return {
    activityId: String(activity.id),
    date: activity.start_date_local.slice(0, 10),
    sport,
    distance,
    duration: toDuration(activity.moving_time),
    notes: activity.name || '',
    elevation: activity.total_elevation_gain ?? null,
    averageHr: activity.average_heartrate ?? null,
  };
};

const deleteStravaData = async (userId) => {
  await withTransaction(async (client) => {
    await client.query('DELETE FROM strava_tokens WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM workouts WHERE owner_id = $1 AND strava_activity_id IS NOT NULL', [userId]);
  });
  await recalculateRecords(userId);
};

const saveTokens = (client, userId, tokens) =>
  client.query(
    'UPDATE strava_tokens SET access_token = $1, refresh_token = $2, expires_at = $3, updated_at = now() WHERE user_id = $4',
    [tokens.access_token, tokens.refresh_token, new Date(tokens.expires_at * 1000), userId]
  );

/** Returns a working access token, or null when there is no connection. */
const getAccessToken = (userId) =>
  // The lock stops two syncs from both spending the same single-use refresh token.
  withTransaction(async (client) => {
    const { rows: [row] } = await client.query('SELECT * FROM strava_tokens WHERE user_id = $1 FOR UPDATE', [userId]);
    if (!row) return null;
    if (row.expires_at.getTime() - Date.now() > REFRESH_MARGIN) return row.access_token;
    const tokens = await refreshTokens(row.refresh_token);
    await saveTokens(client, userId, tokens);
    return tokens.access_token;
  });

export const connectAthlete = async (userId, tokens) => {
  await deleteStravaData(userId); // in case a different Strava account was connected before
  const { athlete = {} } = tokens;
  await query(
    `INSERT INTO strava_tokens (user_id, strava_athlete_id, athlete_name, profile_picture, access_token, refresh_token, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id) DO UPDATE SET
       strava_athlete_id = EXCLUDED.strava_athlete_id, athlete_name = EXCLUDED.athlete_name,
       profile_picture = EXCLUDED.profile_picture, access_token = EXCLUDED.access_token,
       refresh_token = EXCLUDED.refresh_token, expires_at = EXCLUDED.expires_at, last_sync = NULL`,
    [
      userId, athlete.id ? String(athlete.id) : null, [athlete.firstname, athlete.lastname].filter(Boolean).join(' '),
      athlete.profile ?? null, tokens.access_token, tokens.refresh_token, new Date(tokens.expires_at * 1000),
    ]
  );
};

/** Removes the connection and everything imported. Resolves to whether Strava confirmed the removal. */
export const disconnectAthlete = async (userId) => {
  const { rows: [row] } = await query('SELECT refresh_token FROM strava_tokens WHERE user_id = $1', [userId]);
  await deleteStravaData(userId);
  if (!row) return true;
  try {
    await revokeToken(row.refresh_token);
    return true;
  } catch (err) {
    console.error('Strava revoke failed:', err.message);
    return false;
  }
};

/**
 * Brings the last 90 days in line with Strava. Fetching everything again, not only what is new,
 * picks up edits and deletions and renews the seven days Strava lets copies be kept.
 */
export const syncAthlete = async (userId) => {
  const since = new Date(Date.now() - WINDOW_DAYS * DAY);
  let activities;
  try {
    const accessToken = await getAccessToken(userId);
    if (!accessToken) return { connected: false };
    activities = await fetchActivitiesSince(accessToken, since);
  } catch (err) {
    if (err instanceof StravaError && [400, 401].includes(err.status)) {
      await deleteStravaData(userId); // access was removed on Strava's side
      return { connected: false, accessRemoved: true };
    }
    throw err;
  }

  const imported = activities.map(toWorkout).filter(Boolean);
  const importedCount = await withTransaction(async (client) => {
    await client.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
    const { rows: known } = await client.query(
      'SELECT strava_activity_id AS id, rpe FROM workouts WHERE owner_id = $1 AND strava_activity_id IS NOT NULL',
      [userId]
    );
    const effortById = new Map(known.map((row) => [row.id, row.rpe]));

    for (const w of imported) {
      const effort = effortById.get(w.activityId) ?? DEFAULT_EFFORT;
      // Effort, type and notes belong to the athlete, so an update leaves them alone.
      await client.query(
        `INSERT INTO workouts (owner_id, date, sport, distance, duration, rpe, load_score, notes,
                               strava_activity_id, elevation, average_hr, strava_fetched_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now())
         ON CONFLICT (owner_id, strava_activity_id) DO UPDATE SET
           date = EXCLUDED.date, sport = EXCLUDED.sport, distance = EXCLUDED.distance, duration = EXCLUDED.duration,
           load_score = EXCLUDED.load_score, elevation = EXCLUDED.elevation, average_hr = EXCLUDED.average_hr,
           strava_fetched_at = now()`,
        [
          userId, w.date, w.sport, w.distance, w.duration, effort,
          calculateTrainingLoad(w.sport, w.distance, w.duration, effort), w.notes, w.activityId, w.elevation, w.averageHr,
        ]
      );
    }
    await client.query(
      `DELETE FROM workouts WHERE owner_id = $1 AND strava_activity_id IS NOT NULL
         AND date > $2 AND NOT (strava_activity_id = ANY($3))`,
      [userId, since, imported.map((w) => w.activityId)]
    );
    await client.query('UPDATE strava_tokens SET last_sync = now() WHERE user_id = $1', [userId]);
    return imported.filter((w) => !effortById.has(w.activityId)).length;
  });
  await recalculateRecords(userId);

  return { connected: true, importedCount, skippedCount: activities.length - imported.length };
};

/** Strava lets apps keep copies for seven days. Anything not refreshed since then goes. */
export const purgeExpiredStravaData = async () => {
  const { rows } = await query(
    `DELETE FROM workouts
     WHERE strava_activity_id IS NOT NULL AND (strava_fetched_at IS NULL OR strava_fetched_at < now() - interval '7 days')
     RETURNING owner_id`
  );
  for (const userId of new Set(rows.map((row) => row.owner_id))) await recalculateRecords(userId);
};
