import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import { query } from '../db.js';
import { createUser, workout } from './helpers.js';

const log = (user, overrides) => request(app).post('/api/workouts').set(user.auth).send(workout(overrides)).expect(200);
const setPrivacy = (user, body) => request(app).put('/api/account/privacy').set(user.auth).send(body);
const join = (user, displayName) => setPrivacy(user, { showOnLeaderboard: true, displayName }).expect(200);
const board = async (user) => (await request(app).get('/api/leaderboard').set(user.auth).expect(200)).body;

describe('leaderboard privacy', () => {
  it('leaves everyone out until they choose to join', async () => {
    const user = await createUser();
    await log(user);
    expect((await request(app).get('/api/account/privacy').set(user.auth)).body).toEqual({ showOnLeaderboard: false, displayName: '' });
    const { participating, rankings } = await board(user);
    expect(participating).toBe(false);
    expect(Object.values(rankings).flat()).toEqual([]);
  });

  it('shows the chosen name and never the email, account id, profile name or photo', async () => {
    const [user, viewer] = [await createUser('private.person@example.test'), await createUser('viewer@example.test')];
    await request(app).put('/api/settings').set(user.auth)
      .send({ profile: { name: 'Legal Name', photo: 'https://img.test/me.png' }, targets: {}, equipment: {}, preferences: {} }).expect(200);
    await log(user);
    await join(user, 'Trail Fox');
    const body = await board(viewer);
    expect(body.rankings.running).toMatchObject([{ athlete: 'Trail Fox', isYou: false, rank: 1, runningKm: 5 }]);
    expect(JSON.stringify(body)).not.toMatch(new RegExp(`private\\.person|Legal Name|img\\.test|${user.id}`));
    expect((await board(user)).rankings.running[0].isYou).toBe(true);
  });

  it('removes someone as soon as they leave', async () => {
    const user = await createUser();
    await log(user);
    await join(user, 'Trail Fox');
    await setPrivacy(user, { showOnLeaderboard: false, displayName: 'Trail Fox' }).expect(200);
    expect((await board(user)).rankings.running).toEqual([]);
  });

  it.each([
    ['an empty name', '   '],
    ['an email address', 'me@example.test'],
    ['a very long name', 'x'.repeat(31)],
    ['a name that is not text', { a: 1 }],
  ])('refuses %s', async (_, displayName) => {
    const user = await createUser();
    await setPrivacy(user, { showOnLeaderboard: true, displayName }).expect(400);
  });

  it('refuses a name someone else is using, whatever the capitals', async () => {
    await join(await createUser('a@example.test'), 'Trail Fox');
    await setPrivacy(await createUser('b@example.test'), { showOnLeaderboard: true, displayName: 'trail fox' }).expect(409);
  });
});

describe('leaderboard rankings', () => {
  it('gives equal totals the same rank and skips the next one', async () => {
    const users = [];
    for (const [name, distance] of [['One', 10], ['Two', 10], ['Three', 5]]) {
      const user = await createUser(`${name}@example.test`);
      await log(user, { distance });
      await join(user, name);
      users.push(user);
    }
    expect((await board(users[0])).rankings.running.map((r) => [r.athlete, r.rank])).toEqual([['One', 1], ['Two', 1], ['Three', 3]]);
  });

  it('leaves out athletes with nothing to rank and suspended accounts', async () => {
    const [idle, suspended, viewer] = [await createUser('i@example.test'), await createUser('s@example.test'), await createUser('v@example.test')];
    await join(idle, 'Idle');
    await log(suspended);
    await join(suspended, 'Suspended');
    await query("UPDATE users SET status = 'Suspended' WHERE id = $1", [suspended.id]);
    expect(Object.values((await board(viewer)).rankings).flat()).toEqual([]);
  });

  it('never uses workouts imported from Strava', async () => {
    const user = await createUser();
    await log(user, { date: '2026-12-01', distance: 5 });
    await log(user, { date: '2026-12-02', distance: 10 });
    await query("UPDATE workouts SET strava_activity_id = '99' WHERE owner_id = $1 AND distance = 10", [user.id]);
    await join(user, 'Trail Fox');
    const { rankings } = await board(user);
    expect(rankings.running[0]).toMatchObject({ runningKm: 5, runningSessions: 1 });
    expect(rankings.consistency[0].streak).toBe(1);
    expect(rankings.overall[0].score).toBe(5 * 2 + 15 + 10 + 20); // distance, streak, one session, one 5K record
  });

  it('counts a streak across a clock change', async () => {
    const user = await createUser();
    for (const date of ['2026-03-28', '2026-03-29', '2026-03-30', '2026-04-05']) await log(user, { date });
    await join(user, 'Trail Fox');
    expect((await board(user)).rankings.consistency[0].streak).toBe(3);
  });
});
