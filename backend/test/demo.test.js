import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import { query } from '../db.js';
import { formatDate } from '../utils/dates.js';
import { createAdmin, createUser, uniqueIp, workout } from './helpers.js';

const DAY = 24 * 60 * 60 * 1000;
const startDemo = async () => {
  const res = await request(app).post('/api/auth/demo').set('X-Forwarded-For', uniqueIp()).expect(200);
  return { ...res.body.user, cookie: res.headers['set-cookie'][0], auth: { Cookie: res.headers['set-cookie'][0].split(';')[0] } };
};
const get = async (visitor, path) => (await request(app).get(`/api${path}`).set(visitor.auth).expect(200)).body;

describe('demo entry', () => {
  it('opens without an account and says it is a demo', async () => {
    const demo = await startDemo();
    expect(demo).toMatchObject({ role: 'User', isDemo: true });
    expect(demo.cookie).toMatch(/HttpOnly/);
    expect(demo.cookie).toMatch(/Max-Age=7200/);
    expect((await get(demo, '/auth/me')).user.isDemo).toBe(true);
  });

  it('ordinary accounts are never marked as a demo', async () => {
    expect((await get(await createUser(), '/auth/me')).user.isDemo).toBe(false);
  });

  it('shares one sample athlete between visitors, even when they arrive together', async () => {
    const visitors = await Promise.all([startDemo(), startDemo(), startDemo()]);
    expect(new Set(visitors.map((v) => v.id)).size).toBe(1);
    const { rows } = await query("SELECT COUNT(*)::int AS n FROM users WHERE email = 'demo@athleteos.invalid'");
    expect(rows[0].n).toBe(1);
  });

  it('cannot be entered with a password or a reset email', async () => {
    await startDemo();
    for (const password of ['', 'demo', 'no-such-user']) {
      const res = await request(app).post('/api/auth/login').set('X-Forwarded-For', uniqueIp()).send({ email: 'demo@athleteos.invalid', password });
      expect(res.status).toBe(400);
    }
  });
});

describe('sample data', () => {
  it('covers about six months, ends today or yesterday and includes every sport', async () => {
    const workouts = await get(await startDemo(), '/workouts');
    const dates = workouts.map((w) => w.date).sort();
    expect(workouts.length).toBeGreaterThan(100);
    expect(dates.at(-1) <= formatDate(new Date())).toBe(true);
    expect(dates.at(-1) >= formatDate(new Date(Date.now() - 2 * DAY))).toBe(true);
    expect((Date.parse(dates.at(-1)) - Date.parse(dates[0])) / DAY).toBeGreaterThan(170);
    expect(new Set(workouts.map((w) => w.sport)).size).toBe(4);
  });

  it('fills every page', async () => {
    const demo = await startDemo();
    const [races, records, nutrition, settings] = await Promise.all([
      get(demo, '/races'), get(demo, '/prs'), get(demo, '/nutrition'), get(demo, '/settings'),
    ]);
    const today = formatDate(new Date());
    expect(races.some((r) => r.date > today)).toBe(true);
    expect(races.some((r) => r.date < today)).toBe(true);
    expect(Object.keys(records)).toEqual(expect.arrayContaining(['Running', 'Cycling', 'Swimming']));
    expect(nutrition[today].Breakfast.length).toBeGreaterThan(0);
    expect(settings.profile.name).toMatch(/sample/i);
  });

  it('is renewed when the day has changed', async () => {
    const demo = await startDemo();
    await query("UPDATE users SET demo_seeded_on = demo_seeded_on - 3 WHERE is_demo");
    await query('DELETE FROM workouts WHERE owner_id = $1', [demo.id]);
    expect((await get(await startDemo(), '/workouts')).length).toBeGreaterThan(100);
  });
});

describe('a demo visitor cannot change anything', () => {
  it.each([
    ['post', '/workouts'], ['put', '/settings'], ['post', '/settings/clear-data'], ['post', '/prs'], ['post', '/races'],
    ['post', '/nutrition'], ['put', '/nutrition/hydration'], ['put', '/account/privacy'], ['post', '/account/delete'],
    ['post', '/strava/authorize'], ['delete', '/workouts/3f2b1c1e-0000-4000-8000-000000000000'],
  ])('%s %s is refused', async (method, path) => {
    const demo = await startDemo();
    const res = await request(app)[method](`/api${path}`).set(demo.auth).send(workout());
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ demo: true, error: expect.stringMatching(/demo/i) });
  });

  it('cannot use up the food lookup quota', async () => {
    const demo = await startDemo();
    await request(app).get('/api/nutrition/proxy?food=rice&grams=100').set(demo.auth).expect(403);
  });

  it('can leave', async () => {
    const demo = await startDemo();
    await request(app).post('/api/auth/logout').set(demo.auth).expect(204);
  });
});

describe('sample data stays apart from real people', () => {
  it('on the leaderboard, in both directions', async () => {
    const real = await createUser();
    await request(app).post('/api/workouts').set(real.auth).send(workout()).expect(200);
    await request(app).put('/api/account/privacy').set(real.auth).send({ showOnLeaderboard: true, displayName: 'Real Person' }).expect(200);
    const demo = await startDemo();

    expect((await get(real, '/leaderboard')).rankings.running.map((a) => a.athlete)).toEqual(['Real Person']);
    const sample = (await get(demo, '/leaderboard')).rankings.running;
    expect(sample.length).toBeGreaterThan(3);
    expect(sample.every((a) => a.athlete.startsWith('Sample'))).toBe(true);
  });

  it('in the admin figures', async () => {
    await startDemo();
    const admin = await createAdmin();
    expect(await get(admin, '/admin/analytics')).toMatchObject({ totalUsers: 1, totalWorkouts: 0, workoutDistribution: [], activeDays: [] });
    expect(await get(admin, '/admin/users')).toHaveLength(1);
    expect(await get(admin, '/admin/workouts')).toEqual([]);
  });
});
