import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import config from './config.js';
import { query } from './db.js';
import { DEFAULT_SETTINGS } from './defaultSettings.js';
import { refuseInDemo, requireAdmin, requireAuth } from './authMiddleware.js';
import authRouter from './routes/auth.js';
import accountRouter from './routes/account.js';
import googleRouter from './routes/google.js';
import stravaRouter from './routes/strava.js';
import { getLeaderboard } from './services/leaderboard.js';
import { getRecords, isRecordEvent, recalculateRecords, saveManualRecord } from './services/personalRecords.js';
import { parseWorkout } from './utils/workoutInput.js';
import { parseFood, parseHydration, parseRace } from './utils/planningInput.js';
import { estimateWorkoutCalories } from './utils/trainingLoad.js';
import { durationToSeconds, formatDate } from './utils/dates.js';

const app = express();
// Rate limits need the visitor's address, which hosting proxies pass on in X-Forwarded-For.
app.set('trust proxy', config.trustProxyHops);

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(compression());
app.use(cors({ origin: config.allowedOrigins, credentials: true }));

app.use('/api/', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again in 15 minutes.' }
}));

// Browsers name the sending site on every change. Refuse any that isn't ours.
app.use('/api/', (req, res, next) => {
  const isChange = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (isChange && req.headers.origin && !config.allowedOrigins.includes(req.headers.origin)) {
    return res.status(403).json({ error: 'This request came from an unrecognised site.' });
  }
  next();
});

app.use(express.json());
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
app.param('id', (req, res, next, id) => {
  // Runs before the login check, so leave signed-out visitors to that check.
  req.hasValidId = UUID_PATTERN.test(id);
  next();
});
const requireValidId = (req, res, next) =>
  req.hasValidId ? next() : res.status(404).json({ error: 'Not found.' });

app.get('/health', async (req, res) => {
  try {
    await query('SELECT 1');
    res.json({
      status: 'ok',
      database: 'connected'
    });
  } catch (err) {
    console.error('Health check failed:', err);
    res.status(500).json({ status: 'error', database: 'disconnected' });
  }
});

app.use('/api/auth/google', googleRouter);
app.use('/api/auth', authRouter);
app.use('/api/strava', stravaRouter);
app.use('/api/account', accountRouter);


// --- WORKOUTS ENDPOINTS ---

const toWorkout = (w) => ({
  id: w.id,
  date: formatDate(w.date),
  sport: w.sport,
  type: w.type,
  distance: w.distance ? Number(w.distance) : 0,
  duration: w.duration,
  rpe: w.rpe,
  loadScore: w.load_score,
  notes: w.notes,
  stravaActivityId: w.strava_activity_id, // null unless it was imported
});

app.get('/api/workouts', requireAuth, async (req, res) => {
  try {
    const workoutsRes = await query(
      'SELECT * FROM workouts WHERE owner_id = $1 ORDER BY date DESC',
      [req.user.id]
    );
    res.json(workoutsRes.rows.map(toWorkout));
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error fetching workouts');
  }
});

app.post('/api/workouts', requireAuth, async (req, res) => {
  const { workout, error } = parseWorkout(req.body);
  if (error) return res.status(400).json({ error });
  const { date, sport, type, distance, duration, rpe, loadScore, notes } = workout;
  try {
    const result = await query(
      `INSERT INTO workouts (owner_id, date, sport, type, distance, duration, rpe, load_score, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [req.user.id, date, sport, type, distance, duration, rpe, loadScore, notes]
    );
    await recalculateRecords(req.user.id);
    res.json(toWorkout(result.rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error adding workout');
  }
});

app.put('/api/workouts/:id', requireAuth, requireValidId, async (req, res) => {
  const { id } = req.params;
  const { workout, error } = parseWorkout(req.body);
  if (error) return res.status(400).json({ error });
  const { date, sport, type, distance, duration, rpe, loadScore, notes } = workout;
  try {
    const check = await query('SELECT id FROM workouts WHERE id = $1 AND owner_id = $2', [id, req.user.id]);
    if (check.rowCount === 0) {
      return res.status(404).send('Workout not found');
    }

    const result = await query(
      `UPDATE workouts
       SET date = $1, sport = $2, type = $3, distance = $4, duration = $5, rpe = $6, load_score = $7, notes = $8
       WHERE id = $9 AND owner_id = $10
       RETURNING *`,
      [date, sport, type, distance, duration, rpe, loadScore, notes, id, req.user.id]
    );
    await recalculateRecords(req.user.id);
    res.json(toWorkout(result.rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error updating workout');
  }
});

app.delete('/api/workouts/:id', requireAuth, requireValidId, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await query('DELETE FROM workouts WHERE id = $1 AND owner_id = $2', [id, req.user.id]);
    if (result.rowCount === 0) {
      return res.status(404).send('Workout not found');
    }
    await recalculateRecords(req.user.id);
    res.send('Workout deleted');
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error deleting workout');
  }
});

// --- NUTRITION & HYDRATION ENDPOINTS ---

app.get('/api/nutrition', requireAuth, async (req, res) => {
  try {
    const entriesRes = await query(
      'SELECT * FROM nutrition_entries WHERE owner_id = $1',
      [req.user.id]
    );
    const hydrationRes = await query(
      'SELECT * FROM hydration WHERE owner_id = $1',
      [req.user.id]
    );

    const data = {};

    entriesRes.rows.forEach(row => {
      const dateStr = formatDate(row.date);
      if (!data[dateStr]) {
        data[dateStr] = { Breakfast: [], Lunch: [], Dinner: [], Snacks: [], hydration: 0 };
      }
      data[dateStr][row.meal].push({
        id: row.item_id,
        name: row.name,
        quantity: Number(row.quantity),
        unit: row.unit,
        calories: row.calories,
        protein: row.protein,
        carbs: row.carbs,
        fat: row.fat
      });
    });

    hydrationRes.rows.forEach(row => {
      const dateStr = formatDate(row.date);
      if (!data[dateStr]) {
        data[dateStr] = { Breakfast: [], Lunch: [], Dinner: [], Snacks: [], hydration: 0 };
      }
      data[dateStr].hydration = row.quantity;
    });

    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error fetching nutrition data');
  }
});

app.post('/api/nutrition', requireAuth, async (req, res) => {
  const { food, error } = parseFood(req.body);
  if (error) return res.status(400).json({ error });
  const { date, meal, item } = food;

  try {
    await query(
      `INSERT INTO nutrition_entries (owner_id, date, meal, item_id, name, quantity, unit, calories, protein, carbs, fat)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [req.user.id, date, meal, item.id, item.name, item.quantity, item.unit, item.calories, item.protein, item.carbs, item.fat]
    );
    res.json({ date, meal, item });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error adding nutrition entry');
  }
});

app.delete('/api/nutrition/:date/:meal/:itemId', requireAuth, async (req, res) => {
  const { date, meal, itemId } = req.params;
  try {
    const result = await query(
      'DELETE FROM nutrition_entries WHERE owner_id = $1 AND date = $2 AND meal = $3 AND item_id = $4',
      [req.user.id, date, meal, itemId]
    );
    if (result.rowCount === 0) {
      return res.status(404).send('Entry not found');
    }
    res.send('Nutrition entry removed');
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error deleting nutrition entry');
  }
});

app.put('/api/nutrition/hydration', requireAuth, async (req, res) => {
  const { hydration, error } = parseHydration(req.body);
  if (error) return res.status(400).json({ error });
  const { date, quantity } = hydration;
  try {
    await query(
      `INSERT INTO hydration (owner_id, date, quantity)
       VALUES ($1, $2, $3)
       ON CONFLICT (owner_id, date) DO UPDATE SET quantity = EXCLUDED.quantity`,
      [req.user.id, date, quantity]
    );
    res.json({ date, quantity });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error updating hydration');
  }
});

// --- RACES ENDPOINTS ---

const toRace = (r) => ({
  id: r.id,
  name: r.name,
  date: formatDate(r.date),
  distance: Number(r.distance),
  type: r.type,
  targetTime: r.target_time,
});

app.get('/api/races', requireAuth, async (req, res) => {
  try {
    const racesRes = await query('SELECT * FROM races WHERE owner_id = $1 ORDER BY date ASC', [req.user.id]);
    res.json(racesRes.rows.map(toRace));
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error fetching races');
  }
});

app.post('/api/races', requireAuth, async (req, res) => {
  const { race, error } = parseRace(req.body);
  if (error) return res.status(400).json({ error });
  const { name, date, distance, type, targetTime } = race;
  try {
    const result = await query(
      `INSERT INTO races (owner_id, name, date, distance, type, target_time)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [req.user.id, name, date, distance, type, targetTime]
    );
    res.json(toRace(result.rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error adding race');
  }
});

app.put('/api/races/:id', requireAuth, requireValidId, async (req, res) => {
  const { id } = req.params;
  const { race, error } = parseRace(req.body);
  if (error) return res.status(400).json({ error });
  const { name, date, distance, type, targetTime } = race;
  try {
    const check = await query('SELECT id FROM races WHERE id = $1 AND owner_id = $2', [id, req.user.id]);
    if (check.rowCount === 0) {
      return res.status(404).send('Race not found');
    }

    const result = await query(
      `UPDATE races
       SET name = $1, date = $2, distance = $3, type = $4, target_time = $5
       WHERE id = $6 AND owner_id = $7
       RETURNING *`,
      [name, date, distance, type, targetTime, id, req.user.id]
    );
    res.json(toRace(result.rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error updating race');
  }
});

app.delete('/api/races/:id', requireAuth, requireValidId, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await query('DELETE FROM races WHERE id = $1 AND owner_id = $2', [id, req.user.id]);
    if (result.rowCount === 0) {
      return res.status(404).send('Race not found');
    }
    res.send('Race deleted');
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error deleting race');
  }
});

// --- PERSONAL RECORDS (PRs) ENDPOINTS ---

app.get('/api/prs', requireAuth, async (req, res) => {
  res.json(await getRecords(req.user.id));
});

app.post('/api/prs', requireAuth, async (req, res) => {
  const { sport, event, value, date, previousValue } = req.body;
  if (!isRecordEvent(sport, event) || !durationToSeconds(value) || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) {
    return res.status(400).json({ error: 'Enter a known event, a time such as 00:25:00 and a date.' });
  }
  await saveManualRecord(req.user.id, { sport, event, value, date, previousValue });
  res.json({ sport, event, value, date, previousValue });
});

// --- SETTINGS ENDPOINTS ---

const parseJsonField = (field) => {
  if (typeof field === 'string') {
    try {
      return JSON.parse(field);
    } catch {
      return field;
    }
  }
  return field;
};

app.get('/api/settings', requireAuth, async (req, res) => {
  try {
    let settingsRes = await query('SELECT * FROM settings WHERE owner_id = $1', [req.user.id]);

    if (settingsRes.rowCount === 0) {
      // Seed default settings row if it somehow does not exist
      await query(
        'INSERT INTO settings (owner_id, profile, targets, equipment, preferences) VALUES ($1, $2, $3, $4, $5)',
        [
          req.user.id,
          DEFAULT_SETTINGS.profile,
          DEFAULT_SETTINGS.targets,
          DEFAULT_SETTINGS.equipment,
          DEFAULT_SETTINGS.preferences
        ]
      );
      settingsRes = await query('SELECT * FROM settings WHERE owner_id = $1', [req.user.id]);
    }

    const s = settingsRes.rows[0];
    res.json({
      profile: parseJsonField(s.profile),
      targets: parseJsonField(s.targets),
      equipment: parseJsonField(s.equipment),
      preferences: parseJsonField(s.preferences)
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error fetching settings');
  }
});

app.put('/api/settings', requireAuth, async (req, res) => {
  const { profile, targets, equipment, preferences } = req.body;
  try {
    const result = await query(
      `UPDATE settings
       SET profile = $1, targets = $2, equipment = $3, preferences = $4
       WHERE owner_id = $5
       RETURNING *`,
      [
        JSON.stringify(profile),
        JSON.stringify(targets),
        JSON.stringify(equipment),
        JSON.stringify(preferences),
        req.user.id
      ]
    );
    const s = result.rows[0];
    res.json({
      profile: parseJsonField(s.profile),
      targets: parseJsonField(s.targets),
      equipment: parseJsonField(s.equipment),
      preferences: parseJsonField(s.preferences)
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error updating settings');
  }
});

app.post('/api/settings/clear-data', requireAuth, async (req, res) => {
  try {
    await query('DELETE FROM workouts WHERE owner_id = $1', [req.user.id]);
    await query('DELETE FROM nutrition_entries WHERE owner_id = $1', [req.user.id]);
    await query('DELETE FROM hydration WHERE owner_id = $1', [req.user.id]);
    await query('DELETE FROM races WHERE owner_id = $1', [req.user.id]);
    await query('DELETE FROM prs WHERE owner_id = $1', [req.user.id]);


    await query(
      'UPDATE settings SET profile = $1, targets = $2, equipment = $3, preferences = $4 WHERE owner_id = $5',
      [DEFAULT_SETTINGS.profile, DEFAULT_SETTINGS.targets, DEFAULT_SETTINGS.equipment, DEFAULT_SETTINGS.preferences, req.user.id]
    );

    res.send('Data cleared');
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error clearing data');
  }
});

// --- EDAMAM PROXY ENDPOINT ---

app.get('/api/nutrition/proxy', requireAuth, refuseInDemo, async (req, res) => {
  const { food, grams } = req.query;
  if (!food || !grams) {
    return res.status(400).send('Missing food or grams parameters');
  }

  const { edamamAppId, edamamAppKey } = config;
  if (!edamamAppId || !edamamAppKey) return res.status(503).json({ error: 'Food lookup is not set up.' });

  try {
    const url = new URL('https://api.edamam.com/api/nutrition-data');
    url.search = new URLSearchParams({ app_id: edamamAppId, app_key: edamamAppKey, ingr: `${Number(grams)}g ${food}` });
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Edamam API response failed: ${response.statusText}`);
    }
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('Edamam proxy error:', err.message);
    res.status(500).send('Error querying Edamam API');
  }
});

// --- ADMIN & LEADERBOARD ENDPOINTS ---

// GET /api/admin/analytics
app.get('/api/admin/analytics', requireAuth, requireAdmin, async (req, res) => {
  try {
    const usersCountRes = await query('SELECT COUNT(*) FROM users WHERE NOT is_demo');
    const activeUsersCountRes = await query("SELECT COUNT(*) FROM users WHERE status = 'Active' AND NOT is_demo");
    const newUsersCountRes = await query("SELECT COUNT(*) FROM users WHERE created_at >= date_trunc('month', CURRENT_DATE) AND NOT is_demo");
    
    const workoutsRes = await query('SELECT sport, distance, duration, rpe, date FROM real_workouts');
    
    let totalRunDist = 0;
    let totalCycDist = 0;
    let totalSwimDist = 0;
    let totalCalories = 0;
    
    workoutsRes.rows.forEach(w => {
      const d = w.distance ? Number(w.distance) : 0;
      if (w.sport === 'Running') totalRunDist += d;
      else if (w.sport === 'Cycling') totalCycDist += d;
      else if (w.sport === 'Swimming') totalSwimDist += d;
      
      totalCalories += estimateWorkoutCalories(w.sport, w.duration, w.rpe);
    });

    const weeklyTrendsRes = await query(`
      SELECT * FROM (
        SELECT date_trunc('week', date) as week, COUNT(*) as count,
               SUM(CASE WHEN sport = 'Swimming' THEN distance / 1000 ELSE distance END) as distance
        FROM real_workouts GROUP BY 1 ORDER BY 1 DESC LIMIT 12
      ) latest ORDER BY week
    `);

    const monthlyTrendsRes = await query(`
      SELECT to_char(start, 'Mon YYYY') as month, count FROM (
        SELECT date_trunc('month', date) as start, COUNT(*) as count
        FROM real_workouts GROUP BY 1 ORDER BY 1 DESC LIMIT 12
      ) latest ORDER BY start
    `);

    const distributionRes = await query(`
      SELECT sport, COUNT(*) as count
      FROM real_workouts
      GROUP BY sport
    `);

    const activeDaysRes = await query(`
      SELECT to_char(date, 'FMDay') as day_name, COUNT(*) as count
      FROM real_workouts
      GROUP BY day_name
      ORDER BY count DESC
    `);

    res.json({
      totalUsers: parseInt(usersCountRes.rows[0].count, 10),
      activeUsers: parseInt(activeUsersCountRes.rows[0].count, 10),
      newUsersThisMonth: parseInt(newUsersCountRes.rows[0].count, 10),
      totalWorkouts: workoutsRes.rowCount,
      totalRunningDistance: Math.round(totalRunDist),
      totalCyclingDistance: Math.round(totalCycDist),
      totalSwimmingDistance: Math.round(totalSwimDist),
      totalCaloriesBurned: totalCalories,
      totalTrainingSessions: workoutsRes.rowCount,
      weeklyActivityTrends: weeklyTrendsRes.rows.map(r => ({
        week: formatDate(r.week),
        count: parseInt(r.count, 10),
        distance: Math.round(r.distance || 0)
      })),
      monthlyActivityTrends: monthlyTrendsRes.rows.map(r => ({
        month: r.month,
        count: parseInt(r.count, 10)
      })),
      workoutDistribution: distributionRes.rows.map(r => ({
        sport: r.sport,
        count: parseInt(r.count, 10)
      })),
      activeDays: activeDaysRes.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error fetching admin analytics');
  }
});

// Shows how proxies report the caller, to check that TRUST_PROXY_HOPS is right
app.get('/api/admin/request-ip', requireAuth, requireAdmin, (req, res) => {
  res.json({ ip: req.ip, forwardedFor: req.headers['x-forwarded-for'] ?? null });
});

// GET /api/admin/users
app.get('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    const usersRes = await query(`
      SELECT u.id, u.email, u.role, u.status, u.created_at, u.last_login,
             COALESCE(s.profile->>'name', '') as name,
             COALESCE(s.profile->>'photo', '') as photo,
             COALESCE(stats.run_dist, 0) as run_distance,
             COALESCE(stats.cycle_dist, 0) as cycle_distance,
             COALESCE(stats.workout_count, 0) as workout_count,
             COALESCE(pr_stats.pr_count, 0) as pr_count
      FROM users u
      LEFT JOIN settings s ON u.id = s.owner_id
      LEFT JOIN (
        SELECT owner_id,
               SUM(CASE WHEN sport = 'Running' THEN distance ELSE 0 END) as run_dist,
               SUM(CASE WHEN sport = 'Cycling' THEN distance ELSE 0 END) as cycle_dist,
               COUNT(*) as workout_count
        FROM real_workouts
        GROUP BY owner_id
      ) stats ON u.id = stats.owner_id
      LEFT JOIN (
        SELECT owner_id, COUNT(*) as pr_count
        FROM prs
        GROUP BY owner_id
      ) pr_stats ON u.id = pr_stats.owner_id
      WHERE NOT u.is_demo
      ORDER BY u.created_at DESC
    `);
    
    const mappedUsers = usersRes.rows.map(u => ({
      id: u.id,
      email: u.email,
      name: u.name || u.email.split('@')[0],
      photo: u.photo,
      role: u.role,
      status: u.status,
      joinDate: formatDate(u.created_at),
      lastLogin: u.last_login ? u.last_login.toISOString() : null,
      runningDistance: Math.round(Number(u.run_distance)),
      cyclingDistance: Math.round(Number(u.cycle_distance)),
      workoutCount: parseInt(u.workout_count, 10),
      prCount: parseInt(u.pr_count, 10)
    }));
    
    res.json(mappedUsers);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error fetching admin users list');
  }
});

const ROLES = ['User', 'Admin'];
const STATUSES = ['Active', 'Inactive'];

// PUT /api/admin/users/:id
app.put('/api/admin/users/:id', requireAuth, requireAdmin, requireValidId, async (req, res) => {
  const { id } = req.params;
  const { role, status } = req.body;
  try {
    if ((role && !ROLES.includes(role)) || (status && !STATUSES.includes(status))) {
      return res.status(400).json({ error: 'Unknown role or status.' });
    }
    if (id === req.user.id && role && role !== 'Admin') {
      return res.status(400).json({ error: 'You cannot remove your own admin access.' });
    }

    const checkRes = await query('SELECT id, role FROM users WHERE id = $1', [id]);
    if (checkRes.rowCount === 0) {
      return res.status(404).send('User not found');
    }

    // Don't allow an admin to deactivate themselves to prevent lockout
    if (id === req.user.id && status && status !== 'Active') {
      return res.status(400).send('You cannot deactivate your own account.');
    }

    if (role && status) {
      await query('UPDATE users SET role = $1, status = $2 WHERE id = $3', [role, status, id]);
    } else if (role) {
      await query('UPDATE users SET role = $1 WHERE id = $2', [role, id]);
    } else if (status) {
      await query('UPDATE users SET status = $1 WHERE id = $2', [status, id]);
    }

    res.send('User updated successfully');
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error updating user');
  }
});

// GET /api/admin/workouts
app.get('/api/admin/workouts', requireAuth, requireAdmin, async (req, res) => {
  try {
    const workoutsRes = await query(`
      SELECT w.*, u.email, COALESCE(s.profile->>'name', '') as name
      FROM real_workouts w
      JOIN users u ON w.owner_id = u.id
      LEFT JOIN settings s ON u.id = s.owner_id
      ORDER BY w.date DESC, w.created_at DESC
      LIMIT 100
    `);
    
    const mapped = workoutsRes.rows.map(w => ({
      id: w.id,
      athlete: w.name || w.email.split('@')[0],
      date: formatDate(w.date),
      sport: w.sport,
      type: w.type,
      distance: w.distance ? Number(w.distance) : 0,
      duration: w.duration,
      rpe: w.rpe,
      loadScore: w.load_score,
      notes: w.notes
    }));
    
    res.json(mapped);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error fetching platform workouts');
  }
});

app.get('/api/leaderboard', requireAuth, async (req, res) => {
  res.json(await getLeaderboard(req.user.id));
});

app.use('/api/', (req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

app.use((err, req, res, _next) => {
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Something went wrong. Please try again.' : 'Invalid request.' });
});

export default app;
