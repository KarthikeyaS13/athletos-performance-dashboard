import { query, withTransaction } from '../db.js';
import { durationToSeconds, formatDate } from '../utils/dates.js';

// Distances are in km, except swimming, which is in metres.
const EVENTS = {
  Running: { '5K': 5, '10K': 10, 'Half Marathon': 21.0975, Marathon: 42.195 },
  Cycling: { '10K': 10, '40K': 40, '100K': 100 },
  Swimming: { '100m': 100, '400m': 400, '1500m': 1500 },
};
// A watch may read slightly short, and routes often run slightly long.
const SHORTEST = 0.99;
const LONGEST = 1.05;

export const eventFor = (sport, distance) => {
  const km = Number(distance);
  const match = Object.entries(EVENTS[sport] ?? {}).find(
    ([, length]) => km >= length * SHORTEST && km <= length * LONGEST
  );
  return match ? match[0] : null;
};

export const isRecordEvent = (sport, event) => Boolean(EVENTS[sport]?.[event]);

/** Fastest time per event in a list of workouts given in date order. */
export const findRecords = (workouts) => {
  const best = new Map();
  for (const { sport, distance, duration, date } of workouts) {
    const event = eventFor(sport, distance);
    const seconds = durationToSeconds(duration);
    if (!event || !seconds) continue;

    const key = `${sport}|${event}`;
    const current = best.get(key);
    if (!current || seconds < current.seconds) {
      best.set(key, { sport, event, value: duration, date, seconds, previousValue: current?.value ?? null });
    }
  }
  return [...best.values()];
};

const WORKOUTS_SQL = 'SELECT sport, distance, duration, date FROM workouts WHERE owner_id = $1 ORDER BY date, created_at';

/** Refreshes the stored records. If it fails, the earlier records stay and the workout is still saved. */
export const recalculateRecords = async (userId) => {
  try {
    await withTransaction(async (client) => {
      // Only one recalculation per athlete at a time, so an older result can't overwrite a newer one.
      await client.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
      const { rows } = await client.query(WORKOUTS_SQL, [userId]);
      await client.query("DELETE FROM prs WHERE owner_id = $1 AND source = 'workout'", [userId]);
      for (const record of findRecords(rows)) {
        await client.query(
          `INSERT INTO prs (owner_id, sport, event, value, date, previous_value, source)
           VALUES ($1, $2, $3, $4, $5, $6, 'workout')`,
          [userId, record.sport, record.event, record.value, record.date, record.previousValue]
        );
      }
    });
  } catch (err) {
    console.error('Could not recalculate personal records:', err.message);
  }
};

/** Best known time per event, from workouts and hand-entered records together. */
export const getRecords = async (userId) => {
  const [{ rows: workouts }, { rows: manual }] = await Promise.all([
    query(WORKOUTS_SQL, [userId]),
    query("SELECT sport, event, value, date, previous_value FROM prs WHERE owner_id = $1 AND source = 'manual'", [userId]),
  ]);

  const candidates = [
    ...findRecords(workouts),
    ...manual.map((row) => ({ ...row, previousValue: row.previous_value, seconds: durationToSeconds(row.value) })),
  ].sort((a, b) => a.seconds - b.seconds);

  const result = {};
  for (const { sport, event, value, date, previousValue } of candidates) {
    result[sport] ??= {};
    const faster = result[sport][event];
    if (!faster) {
      result[sport][event] = { value, date: formatDate(date), previousValue };
    } else if (date < new Date(faster.date)) {
      faster.previousValue = value; // the record this one beat
    }
  }
  return result;
};

export const saveManualRecord = (userId, { sport, event, value, date, previousValue }) =>
  query(
    `INSERT INTO prs (owner_id, sport, event, value, date, previous_value, source)
     VALUES ($1, $2, $3, $4, $5, $6, 'manual')
     ON CONFLICT (owner_id, sport, event, source) DO UPDATE
     SET value = EXCLUDED.value, date = EXCLUDED.date, previous_value = EXCLUDED.previous_value`,
    [userId, sport, event, value, date, previousValue || null]
  );
