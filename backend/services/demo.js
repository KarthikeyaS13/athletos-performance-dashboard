import { withTransaction } from '../db.js';
import { DEFAULT_SETTINGS } from '../defaultSettings.js';
import { formatDate } from '../utils/dates.js';
import { buildDemoData, DEMO_ATHLETE } from './demoData.js';

const SEED_LOCK = 7012026; // any fixed number; keeps two visitors from seeding at once

const COLUMNS = {
  workouts: 'date date, sport text, type text, distance numeric, duration text, rpe int, load_score int, notes text',
  nutrition_entries:
    'date date, meal text, item_id text, name text, quantity numeric, unit text, calories int, protein int, carbs int, fat int',
  hydration: 'date date, quantity int',
  races: 'name text, date date, distance numeric, type text, target_time text',
};

const replaceRows = async (client, table, ownerId, rows) => {
  const names = COLUMNS[table].split(', ').map((column) => column.split(' ')[0]).join(', ');
  await client.query(`DELETE FROM ${table} WHERE owner_id = $1`, [ownerId]);
  await client.query(
    `INSERT INTO ${table} (owner_id, ${names}) SELECT $1, ${names} FROM jsonb_to_recordset($2::jsonb) AS row(${COLUMNS[table]})`,
    [ownerId, JSON.stringify(rows)]
  );
};

const upsertAthlete = async (client, email, name, seededOn) => {
  const { rows } = await client.query(
    `INSERT INTO users (email, password_hash, is_demo, show_on_leaderboard, display_name, demo_seeded_on)
     VALUES ($1, NULL, TRUE, TRUE, $2, $3)
     ON CONFLICT (email) DO UPDATE SET display_name = $2, demo_seeded_on = $3 WHERE users.is_demo
     RETURNING *`,
    [email, name, seededOn]
  );
  if (!rows[0]) throw new Error(`${email} belongs to a real account, so the demo cannot use it.`);
  return rows[0];
};

/** Returns the shared sample athlete, renewing the sample data once a day so its dates stay current. */
export const getDemoAthlete = () =>
  withTransaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [SEED_LOCK]);
    const now = new Date();
    const today = formatDate(now);
    const { rows: [current] } = await client.query(
      'SELECT * FROM users WHERE email = $1 AND is_demo AND demo_seeded_on = $2', [DEMO_ATHLETE.email, today]
    );
    if (current) return current;

    const data = buildDemoData(now);
    const athlete = await upsertAthlete(client, DEMO_ATHLETE.email, DEMO_ATHLETE.name, today);
    await replaceRows(client, 'workouts', athlete.id, data.workouts);
    await replaceRows(client, 'nutrition_entries', athlete.id, data.meals);
    await replaceRows(client, 'hydration', athlete.id, data.hydration);
    await replaceRows(client, 'races', athlete.id, data.races);
    const { profile, targets } = data.settings;
    const { equipment, preferences } = DEFAULT_SETTINGS;
    await client.query(
      `INSERT INTO settings (owner_id, profile, targets, equipment, preferences) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (owner_id) DO UPDATE SET profile = $2, targets = $3, equipment = $4, preferences = $5`,
      [athlete.id, profile, targets, equipment, preferences]
    );
    for (const { email, name, workouts } of data.otherAthletes) {
      const { id } = await upsertAthlete(client, email, name, today);
      await replaceRows(client, 'workouts', id, workouts);
    }
    return athlete;
  });
