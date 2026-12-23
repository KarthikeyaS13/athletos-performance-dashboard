import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import { query } from '../db.js';
import accountRouter from '../routes/account.js';
import authRouter from '../routes/auth.js';
import stravaRouter from '../routes/strava.js';
import { createAdmin, createUser, workout } from './helpers.js';

const MOUNTS = new Map([[authRouter, '/api/auth'], [stravaRouter, '/api/strava'], [accountRouter, '/api/account']]);
const PUBLIC = [
  'GET /api/auth/options', 'GET /api/auth/me',
  'POST /api/auth/signup', 'POST /api/auth/login', 'POST /api/auth/logout',
  'POST /api/auth/demo', 'POST /api/auth/forgot-password', 'POST /api/auth/reset-password',
];

const listRoutes = (stack, prefix = '') =>
  stack.flatMap((layer) => {
    if (layer.route) return Object.keys(layer.route.methods).map((m) => `${m.toUpperCase()} ${prefix}${layer.route.path}`);
    return MOUNTS.has(layer.handle) ? listRoutes(layer.handle.stack, MOUNTS.get(layer.handle)) : [];
  });

describe('every private route', () => {
  const routes = listRoutes(app.router.stack).filter((r) => r.includes('/api/') && !PUBLIC.includes(r));

  it('is covered by this test', () => expect(routes.length).toBeGreaterThan(25));

  it.each(routes)('%s needs a session', async (route) => {
    const [method, path] = route.split(' ');
    const res = await request(app)[method.toLowerCase()](path.replace(/:\w+/g, 'x'));
    expect(res.status).toBe(401);
  });
});

describe('one user cannot touch another user\'s data', () => {
  it('workouts', async () => {
    const [owner, other] = [await createUser('a@example.test'), await createUser('b@example.test')];
    const { body } = await request(app).post('/api/workouts').set(owner.auth).send(workout());

    expect((await request(app).get('/api/workouts').set(other.auth)).body).toEqual([]);
    expect((await request(app).put(`/api/workouts/${body.id}`).set(other.auth).send(workout({ distance: 99 }))).status).toBe(404);
    expect((await request(app).delete(`/api/workouts/${body.id}`).set(other.auth)).status).toBe(404);
    expect((await request(app).get('/api/workouts').set(owner.auth)).body[0].distance).toBe(5);
  });

  it('races', async () => {
    const [owner, other] = [await createUser('a@example.test'), await createUser('b@example.test')];
    const race = { name: 'City 10K', date: '2027-03-01', distance: 10, type: 'Running', targetTime: '00:45:00' };
    const { body } = await request(app).post('/api/races').set(owner.auth).send(race);

    expect((await request(app).get('/api/races').set(other.auth)).body).toEqual([]);
    expect((await request(app).put(`/api/races/${body.id}`).set(other.auth).send({ ...race, name: 'Mine' })).status).toBe(404);
    expect((await request(app).delete(`/api/races/${body.id}`).set(other.auth)).status).toBe(404);
  });

  it('meals', async () => {
    const [owner, other] = [await createUser('a@example.test'), await createUser('b@example.test')];
    const item = { id: 'oats', name: 'Oats', quantity: 100, unit: 'g', calories: 389, protein: 17, carbs: 66, fat: 7 };
    await request(app).post('/api/nutrition').set(owner.auth).send({ date: '2026-12-01', meal: 'Breakfast', item });

    expect((await request(app).get('/api/nutrition').set(other.auth)).body).toEqual({});
    expect((await request(app).delete('/api/nutrition/2026-12-01/Breakfast/oats').set(other.auth)).status).toBe(404);
  });
});

it('treats a malformed id as not found', async () => {
  const user = await createUser();
  expect((await request(app).delete('/api/workouts/not-a-uuid').set(user.auth)).status).toBe(404);
});

it('shows admins which visitor address the rate limits see', async () => {
  const admin = await createAdmin();
  const res = await request(app).get('/api/admin/request-ip').set(admin.auth).set('X-Forwarded-For', '203.0.113.7');
  expect(res.body).toEqual({ ip: '203.0.113.7', forwardedFor: '203.0.113.7' });
});

describe('admin changes', () => {
  it('accepts only known roles and statuses', async () => {
    const [admin, user] = [await createAdmin(), await createUser()];
    const put = (body) => request(app).put(`/api/admin/users/${user.id}`).set(admin.auth).send(body);
    expect((await put({ role: 'Superuser' })).status).toBe(400);
    expect((await put({ status: 'Banana' })).status).toBe(400);
    expect((await put({ status: 'Inactive' })).status).toBe(200);
  });

  it('stops admins from removing their own access', async () => {
    const admin = await createAdmin();
    expect((await request(app).put(`/api/admin/users/${admin.id}`).set(admin.auth).send({ role: 'User' })).status).toBe(400);
    const { rows } = await query('SELECT role FROM users WHERE id = $1', [admin.id]);
    expect(rows[0].role).toBe('Admin');
  });
});
