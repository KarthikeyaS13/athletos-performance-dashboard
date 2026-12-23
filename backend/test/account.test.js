import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../app.js';
import { query } from '../db.js';
import { createUser, PASSWORD, uniqueIp, workout } from './helpers.js';

afterEach(() => vi.unstubAllGlobals());

const count = async (table, column, user) =>
  Number((await query(`SELECT COUNT(*) FROM ${table} WHERE ${column} = $1`, [user.id])).rows[0].count);
const deleteAccount = (user, password) =>
  request(app).post('/api/account/delete').set(user.auth).set('X-Forwarded-For', uniqueIp()).send({ password });
const connectStrava = (user) =>
  query(
    `INSERT INTO strava_tokens (user_id, access_token, refresh_token, expires_at, athlete_name)
     VALUES ($1, 'secret-access', 'secret-refresh', $2, 'Asha Rao')`,
    [user.id, new Date(Date.now() + 3600 * 1000)]
  );

const addEverything = async (user) => {
  const post = (path, body) => request(app).post(path).set(user.auth).send(body).expect(200);
  await post('/api/workouts', workout({ notes: 'Felt strong' }));
  await post('/api/nutrition', { date: '2026-12-01', meal: 'Lunch', item: { id: 'rice-1', name: 'Rice', quantity: 1, unit: 'serving', calories: 200, protein: 4, carbs: 45, fat: 1 } });
  await request(app).put('/api/nutrition/hydration').set(user.auth).send({ date: '2026-12-01', quantity: 3 }).expect(200);
  await post('/api/races', { name: 'City Half', date: '2027-02-01', distance: 21.1, type: 'Running', targetTime: '01:45:00' });
  await post('/api/prs', { sport: 'Running', event: '10K', value: '00:45:00', date: '2026-10-01' });
};

describe('data export', () => {
  it('returns everything stored about the athlete and nobody else', async () => {
    const [user, other] = [await createUser(), await createUser('other@example.test')];
    await addEverything(user);
    await request(app).post('/api/workouts').set(other.auth).send(workout({ notes: 'Not yours' })).expect(200);

    const res = await request(app).get('/api/account/export').set(user.auth).expect(200);
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="athleteos-export-\d{4}-\d{2}-\d{2}\.json"/);
    expect(res.body.account).toMatchObject({ email: user.email });
    expect(res.body.workouts).toMatchObject([{ date: '2026-12-01', sport: 'Running', distance: 5, notes: 'Felt strong', source: 'manual' }]);
    expect(res.body.meals).toMatchObject([{ date: '2026-12-01', name: 'Rice', calories: 200 }]);
    expect(res.body.hydration).toEqual([{ date: '2026-12-01', glasses: 3 }]);
    expect(res.body.races).toMatchObject([{ name: 'City Half', date: '2027-02-01' }]);
    expect(res.body.personalRecords.Running['10K'].value).toBe('00:45:00');
    expect(res.body.settings.targets.weeklyRunKm).toBe(40);
    expect(res.text).not.toContain('Not yours');
  });

  it('never includes the password hash or Strava keys', async () => {
    const user = await createUser();
    await connectStrava(user);
    const res = await request(app).get('/api/account/export').set(user.auth).expect(200);
    expect(res.body.strava).toEqual({ athleteName: 'Asha Rao' });
    expect(res.text).not.toMatch(/secret-|password|\$2[aby]\$/);
  });
});

describe('account deletion', () => {
  it('needs the current password', async () => {
    const user = await createUser();
    await deleteAccount(user, 'wrong-password').expect(400);
    await deleteAccount(user, undefined).expect(400);
    expect(await count('users', 'id', user)).toBe(1);
  });

  it('deletes every trace, ends all sessions and leaves other people alone', async () => {
    const [user, other] = [await createUser(), await createUser('other@example.test')];
    await addEverything(user);
    await addEverything(other);
    const res = await deleteAccount(user, PASSWORD).expect(200);
    expect(res.headers['set-cookie'][0]).toMatch(/athleteos_session=;/);
    expect(await count('users', 'id', user)).toBe(0);
    for (const table of ['workouts', 'nutrition_entries', 'hydration', 'races', 'prs', 'settings']) {
      expect(await count(table, 'owner_id', user), table).toBe(0);
      expect(await count(table, 'owner_id', other), table).toBeGreaterThan(0);
    }
    await request(app).get('/api/workouts').set(user.auth).expect(401);
  });

  it('removes access at Strava first, and still deletes when Strava cannot be reached', async () => {
    const user = await createUser();
    await connectStrava(user);
    const fetch = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetch);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await deleteAccount(user, PASSWORD).expect(200)).body).toEqual({ deleted: true, stravaRevoked: false });
    expect(fetch).toHaveBeenCalled();
    expect(await count('users', 'id', user)).toBe(0);
  });
});

it('leaves heart rates empty until the athlete enters them', async () => {
  const user = await createUser();
  const { body } = await request(app).get('/api/settings').set(user.auth).expect(200);
  expect(body.profile).toMatchObject({ maxHR: '', restingHR: '' });
});
