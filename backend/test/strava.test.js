import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../app.js';
import { query } from '../db.js';
import { purgeExpiredStravaData } from '../services/stravaSync.js';
import { createUser, workout } from './helpers.js';

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n) => new Date(Date.now() - n * DAY).toISOString();
const activity = (id, overrides = {}) => ({
  id, name: `Activity ${id}`, sport_type: 'Run', distance: 5020, moving_time: 1500,
  start_date_local: daysAgo(2), total_elevation_gain: 12, ...overrides,
});

// Stands in for Strava's servers. Tests change `strava` to act out different situations.
let strava;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  strava = { activities: [], grantedScope: 'read,activity:read_all', calls: [], refresh: 'ok', revokeStatus: 200, expiresIn: 21600 };
  vi.stubGlobal('fetch', async (input, options = {}) => {
    const url = new URL(input);
    const body = options.body ? Object.fromEntries(options.body instanceof URLSearchParams ? options.body : Object.entries(JSON.parse(options.body))) : {};
    strava.calls.push({ path: url.pathname, query: Object.fromEntries(url.searchParams), body, headers: options.headers ?? {} });
    const expires_at = Math.floor(Date.now() / 1000) + strava.expiresIn;

    if (url.pathname === '/oauth/token' && body.grant_type === 'authorization_code') {
      if (body.code !== 'good-code') return json({ message: 'Bad Request' }, 400);
      return json({ access_token: 'access-1', refresh_token: 'refresh-1', expires_at, scope: strava.grantedScope, athlete: { id: 77, firstname: 'Asha', lastname: 'Rao' } });
    }
    if (url.pathname === '/oauth/token') {
      return strava.refresh === 'ok' ? json({ access_token: 'access-2', refresh_token: 'refresh-2', expires_at: expires_at + 21600 }) : json({}, 400);
    }
    if (url.pathname === '/oauth/revoke') return new Response(null, { status: strava.revokeStatus });
    if (url.pathname.endsWith('/athlete/activities')) {
      const page = Number(url.searchParams.get('page'));
      const size = Number(url.searchParams.get('per_page'));
      return json(strava.activities.slice((page - 1) * size, page * size));
    }
    throw new Error(`Unexpected request to ${url}`);
  });
});

const post = (user, path, body = {}) => request(app).post(`/api/strava${path}`).set(user.auth).send(body);
const startConnect = async (user) => new URL((await post(user, '/authorize')).body.url);
const connect = async (user) => {
  const url = await startConnect(user);
  return post(user, '/connect', { code: 'good-code', state: url.searchParams.get('state') });
};
const workouts = async (user) => (await request(app).get('/api/workouts').set(user.auth)).body;
const callsTo = (path) => strava.calls.filter((c) => c.path.endsWith(path));

describe('connecting', () => {
  it('sends people to Strava with the real client ID, our callback and a one-time state', async () => {
    const url = await startConnect(await createUser());
    expect(url.origin + url.pathname).toBe('https://www.strava.com/oauth/authorize');
    expect(url.searchParams.get('client_id')).toBe('12345');
    expect(url.searchParams.get('redirect_uri')).toBe('https://app.example.test/strava/callback');
    expect(url.searchParams.get('scope')).toBe('read,activity:read_all');
    expect(url.searchParams.get('state').length).toBeGreaterThan(30);
  });

  it('connects with a valid state, once', async () => {
    const user = await createUser();
    const state = (await startConnect(user)).searchParams.get('state');
    expect((await post(user, '/connect', { code: 'good-code', state })).status).toBe(200);
    expect((await post(user, '/connect', { code: 'good-code', state })).status).toBe(400);
    const { body } = await request(app).get('/api/strava/status').set(user.auth);
    expect(body).toMatchObject({ available: true, connected: true, athlete: { name: 'Asha Rao' } });
    expect(JSON.stringify(body)).not.toMatch(/access-1|refresh-1/);
  });

  it('refuses a missing, foreign or expired state before contacting Strava', async () => {
    const [user, other] = [await createUser('a@example.test'), await createUser('b@example.test')];
    const state = (await startConnect(other)).searchParams.get('state');
    expect((await post(user, '/connect', { code: 'good-code' })).status).toBe(400);
    expect((await post(user, '/connect', { code: 'good-code', state })).status).toBe(400);
    const own = (await startConnect(user)).searchParams.get('state');
    await query("UPDATE strava_oauth_states SET expires_at = now() - interval '1 second'");
    expect((await post(user, '/connect', { code: 'good-code', state: own })).status).toBe(400);
    expect(callsTo('/oauth/token')).toHaveLength(0);
  });

  it('rejects the old mock code', async () => {
    const user = await createUser();
    const state = (await startConnect(user)).searchParams.get('state');
    expect((await post(user, '/connect', { code: 'mock_code', state })).status).toBe(502);
    expect((await query('SELECT 1 FROM strava_tokens')).rowCount).toBe(0);
  });

  it('explains when activity access was unticked, and hands the access back', async () => {
    strava.grantedScope = 'read';
    const res = await connect(await createUser());
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/activities/i);
    expect(callsTo('/oauth/revoke')).toHaveLength(1);
    expect((await query('SELECT 1 FROM strava_tokens')).rowCount).toBe(0);
  });
});

describe('syncing', () => {
  it('imports every page of activities', async () => {
    const user = await createUser();
    await connect(user);
    strava.activities = Array.from({ length: 430 }, (_, i) => activity(i + 1));
    expect((await post(user, '/sync')).body.importedCount).toBe(430);
    expect(await workouts(user)).toHaveLength(430);
  });

  it('maps sports honestly and skips ones the app does not track', async () => {
    const user = await createUser();
    await connect(user);
    strava.activities = [
      activity(1, { sport_type: 'TrailRun' }), activity(2, { sport_type: 'Swim', distance: 1500 }),
      activity(3, { sport_type: 'GravelRide', distance: 40000 }), activity(4, { sport_type: 'WeightTraining', distance: 0 }),
      activity(5, { sport_type: 'Walk' }), activity(6, { sport_type: 'Yoga' }),
    ];
    const res = await post(user, '/sync');
    expect(res.body).toMatchObject({ importedCount: 4, skippedCount: 2 });
    expect((await workouts(user)).map((w) => [w.sport, w.distance]).sort()).toEqual([
      ['Cycling', 40], ['Running', 5.02], ['Strength Training', 0], ['Swimming', 1500],
    ]);
  });

  it('updates changed activities, removes deleted ones and keeps the athlete\'s own effort', async () => {
    const user = await createUser();
    await connect(user);
    strava.activities = [activity(1), activity(2)];
    await post(user, '/sync');
    const first = (await workouts(user)).find((w) => w.notes === 'Activity 1');
    await request(app).put(`/api/workouts/${first.id}`).set(user.auth).send({ ...first, rpe: 10 });

    strava.activities = [activity(1, { distance: 10000, moving_time: 3000 })];
    await post(user, '/sync');
    const after = await workouts(user);
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ id: first.id, distance: 10, rpe: 10, loadScore: 200 });
  });

  it('never touches workouts logged by hand', async () => {
    const user = await createUser();
    await connect(user);
    await request(app).post('/api/workouts').set(user.auth).send(workout({ date: daysAgo(1).slice(0, 10) }));
    await post(user, '/sync');
    expect(await workouts(user)).toHaveLength(1);
  });

  it('counts imported times as records', async () => {
    const user = await createUser();
    await connect(user);
    strava.activities = [activity(1)];
    await post(user, '/sync');
    expect((await request(app).get('/api/prs').set(user.auth)).body.Running['5K'].value).toBe('00:25:00');
  });

  it('renews an expired token and stores the new pair', async () => {
    strava.expiresIn = -10;
    const user = await createUser();
    await connect(user);
    expect((await post(user, '/sync')).status).toBe(200);
    expect(callsTo('/athlete/activities')[0].headers.Authorization).toBe('Bearer access-2');
    const { rows } = await query('SELECT access_token, refresh_token FROM strava_tokens');
    expect(rows).toEqual([{ access_token: 'access-2', refresh_token: 'refresh-2' }]);
  });

  it('disconnects cleanly when the athlete removed access on Strava', async () => {
    const user = await createUser();
    await connect(user);
    strava.activities = [activity(1)];
    await post(user, '/sync');
    await query("UPDATE strava_tokens SET expires_at = now() - interval '1 hour'");
    strava.refresh = 'denied';
    const res = await post(user, '/sync');
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/connect strava again/i);
    expect(await workouts(user)).toEqual([]);
  });

  it('lets two accounts import the same activity', async () => {
    const [a, b] = [await createUser('a@example.test'), await createUser('b@example.test')];
    strava.activities = [activity(1)];
    for (const user of [a, b]) {
      await connect(user);
      expect((await post(user, '/sync')).body.importedCount).toBe(1);
    }
  });
});

describe('disconnecting', () => {
  it('revokes access and deletes Strava data but keeps manual workouts', async () => {
    const user = await createUser();
    await connect(user);
    strava.activities = [activity(1)];
    await post(user, '/sync');
    await request(app).post('/api/workouts').set(user.auth).send(workout({ duration: '00:30:00' }));

    expect((await post(user, '/disconnect')).body).toMatchObject({ revoked: true });
    const [revoke] = callsTo('/oauth/revoke');
    expect(revoke.body.token).toBe('refresh-1');
    expect(revoke.headers.Authorization).toBe(`Basic ${Buffer.from('12345:strava-secret').toString('base64')}`);
    expect(await workouts(user)).toHaveLength(1);
    expect((await request(app).get('/api/prs').set(user.auth)).body.Running['5K'].value).toBe('00:30:00');
    expect((await query('SELECT 1 FROM strava_tokens')).rowCount).toBe(0);
  });

  it('still deletes our copy if Strava cannot be reached, and says so', async () => {
    const user = await createUser();
    await connect(user);
    strava.revokeStatus = 503;
    expect((await post(user, '/disconnect')).body.revoked).toBe(false);
    expect((await query('SELECT 1 FROM strava_tokens')).rowCount).toBe(0);
  });
});

it('deletes Strava data that has not been refreshed for seven days', async () => {
  const user = await createUser();
  await connect(user);
  strava.activities = [activity(1), activity(2)];
  await post(user, '/sync');
  await request(app).post('/api/workouts').set(user.auth).send(workout());
  await query("UPDATE workouts SET strava_fetched_at = now() - interval '7 days 1 minute' WHERE notes = 'Activity 1'");
  await purgeExpiredStravaData();
  expect((await workouts(user)).map((w) => w.notes).sort()).toEqual(['', 'Activity 2']);
});
