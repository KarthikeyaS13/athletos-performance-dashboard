import { query } from '../db.js';
import { formatDate } from '../utils/dates.js';
import { getRecords } from './personalRecords.js';

/** Everything stored about one athlete, without passwords or access keys. */
export const exportAccount = async (userId) => {
  const rowsOf = async (sql) => (await query(sql, [userId])).rows;
  const [[account], [settings], workouts, meals, hydration, races, personalRecords, [strava]] = await Promise.all([
    rowsOf('SELECT email, created_at, show_on_leaderboard, display_name FROM users WHERE id = $1'),
    rowsOf('SELECT profile, targets, equipment, preferences FROM settings WHERE owner_id = $1'),
    rowsOf('SELECT * FROM workouts WHERE owner_id = $1 ORDER BY date, created_at'),
    rowsOf('SELECT * FROM nutrition_entries WHERE owner_id = $1 ORDER BY date, created_at'),
    rowsOf('SELECT date, quantity FROM hydration WHERE owner_id = $1 ORDER BY date'),
    rowsOf('SELECT * FROM races WHERE owner_id = $1 ORDER BY date'),
    getRecords(userId),
    rowsOf('SELECT athlete_name FROM strava_tokens WHERE user_id = $1'),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    account: {
      email: account.email,
      createdAt: account.created_at,
      showOnLeaderboard: account.show_on_leaderboard,
      displayName: account.display_name ?? '',
    },
    settings: settings ?? null,
    workouts: workouts.map((w) => ({
      date: formatDate(w.date), sport: w.sport, type: w.type, distance: w.distance === null ? null : Number(w.distance),
      distanceUnit: w.sport === 'Swimming' ? 'm' : 'km', duration: w.duration, effort: w.rpe, load: w.load_score,
      notes: w.notes ?? '', source: w.strava_activity_id ? 'strava' : 'manual',
    })),
    meals: meals.map((m) => ({
      date: formatDate(m.date), meal: m.meal, name: m.name, quantity: Number(m.quantity), unit: m.unit,
      calories: m.calories, protein: m.protein, carbs: m.carbs, fat: m.fat,
    })),
    hydration: hydration.map((h) => ({ date: formatDate(h.date), glasses: h.quantity })),
    races: races.map((r) => ({
      name: r.name, date: formatDate(r.date), distance: Number(r.distance), type: r.type, targetTime: r.target_time,
    })),
    personalRecords,
    strava: strava ? { athleteName: strava.athlete_name } : null,
  };
};
