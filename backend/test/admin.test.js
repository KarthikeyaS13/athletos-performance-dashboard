import request from 'supertest';
import { expect, it } from 'vitest';
import app from '../app.js';
import { query } from '../db.js';
import { createAdmin, createUser, workout } from './helpers.js';

it('returns admin analytics once workouts exist', async () => {
  const admin = await createAdmin();
  await request(app).post('/api/workouts').set(admin.auth).send(workout());

  const res = await request(app).get('/api/admin/analytics').set(admin.auth);

  expect(res.status).toBe(200);
  expect(res.body.monthlyActivityTrends).toEqual([{ month: 'Dec 2026', count: 1 }]);
});

it('refuses admin analytics to ordinary users', async () => {
  const user = await createUser();
  const res = await request(app).get('/api/admin/analytics').set(user.auth);
  expect(res.status).toBe(403);
});

it('never shows admins workouts imported from Strava', async () => {
  const admin = await createAdmin();
  const user = await createUser();
  await request(app).post('/api/workouts').set(user.auth).send(workout({ distance: 5 }));
  await query(
    `INSERT INTO workouts (owner_id, date, sport, distance, duration, rpe, load_score, strava_activity_id)
     VALUES ($1, '2026-12-02', 'Running', 30, '02:40:00', 5, 300, 4242)`, [user.id]);

  const get = async (path) => (await request(app).get(`/api/admin/${path}`).set(admin.auth)).body;
  expect((await get('workouts')).map((w) => w.distance)).toEqual([5]);
  expect((await get('analytics')).monthlyActivityTrends).toEqual([{ month: 'Dec 2026', count: 1 }]);
  expect((await get('users')).find((u) => u.id === user.id)).toMatchObject({ runningDistance: 5, workoutCount: 1 });
});
