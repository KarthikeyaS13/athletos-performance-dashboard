import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import { query } from '../db.js';
import { eventFor } from '../services/personalRecords.js';
import { createUser, workout } from './helpers.js';

const log = (user, overrides) => request(app).post('/api/workouts').set(user.auth).send(workout(overrides));
const records = async (user) => (await request(app).get('/api/prs').set(user.auth)).body;

describe('eventFor', () => {
  it.each([
    ['Running', 5, '5K'], ['Running', 5.05, '5K'], ['Running', 10, '10K'], ['Running', 21.1, 'Half Marathon'],
    ['Running', 42.2, 'Marathon'], ['Cycling', 40, '40K'], ['Cycling', 100.4, '100K'], ['Swimming', 1500, '1500m'],
  ])('%s over %s is a %s', (sport, distance, event) => expect(eventFor(sport, distance)).toBe(event));

  it.each([['Running', 4.7], ['Running', 41], ['Running', 6], ['Running', null], ['Strength Training', 5]])(
    '%s over %s is no record distance', (sport, distance) => expect(eventFor(sport, distance)).toBeNull());
});

describe('personal records', () => {
  it('are empty for a new account', async () => {
    expect(await records(await createUser())).toEqual({});
  });

  it('keep the fastest time and the one it beat', async () => {
    const user = await createUser();
    await log(user, { date: '2026-11-01', duration: '00:26:00' });
    await log(user, { date: '2026-11-10', duration: '00:24:30' });
    await log(user, { date: '2026-11-20', duration: '00:25:00' });
    expect(await records(user)).toEqual({
      Running: { '5K': { value: '00:24:30', date: '2026-11-10', previousValue: '00:26:00' } },
    });
  });

  it('follow edits and deletions', async () => {
    const user = await createUser();
    const { body } = await log(user, { duration: '00:20:00' });
    await log(user, { date: '2026-11-01', duration: '00:27:00' });
    await request(app).delete(`/api/workouts/${body.id}`).set(user.auth);
    expect((await records(user)).Running['5K'].value).toBe('00:27:00');
  });

  it('ignore workouts without a real time', async () => {
    const user = await createUser();
    await query(
      "INSERT INTO workouts (owner_id, date, sport, distance, duration, rpe, load_score) VALUES ($1, '2026-01-01', 'Running', 5, '00:00:00', 5, 50)",
      [user.id]
    );
    expect(await records(user)).toEqual({});
  });

  it('keep hand-entered records when workouts change', async () => {
    const user = await createUser();
    const manual = { sport: 'Running', event: '5K', value: '00:21:00', date: '2024-05-01', previousValue: null };
    expect((await request(app).post('/api/prs').set(user.auth).send(manual)).status).toBe(200);
    await log(user, { duration: '00:25:00' });
    expect((await records(user)).Running['5K'].value).toBe('00:21:00');

    await log(user, { date: '2026-12-10', duration: '00:20:30' });
    expect((await records(user)).Running['5K']).toEqual({ value: '00:20:30', date: '2026-12-10', previousValue: '00:21:00' });
  });

  it('survive a failed recalculation', async () => {
    const user = await createUser();
    await log(user, { duration: '00:25:00' });
    await query("ALTER TABLE prs ADD CONSTRAINT break_it CHECK (value <> '00:19:00')");
    try {
      expect((await log(user, { date: '2026-12-02', duration: '00:19:00' })).status).toBe(200);
      const { rows } = await query('SELECT value FROM prs WHERE owner_id = $1', [user.id]);
      expect(rows).toEqual([{ value: '00:25:00' }]);
    } finally {
      await query('ALTER TABLE prs DROP CONSTRAINT break_it');
    }
  });

  it('stay correct when workouts are saved at the same time', async () => {
    const user = await createUser();
    await Promise.all(['00:25:00', '00:24:00', '00:23:00', '00:22:00'].map((duration, i) => log(user, { date: `2026-12-0${i + 1}`, duration })));
    const { rows } = await query('SELECT value FROM prs WHERE owner_id = $1', [user.id]);
    expect(rows).toEqual([{ value: '00:22:00' }]);
  });

  it('rejects incomplete hand-entered records', async () => {
    const user = await createUser();
    expect((await request(app).post('/api/prs').set(user.auth).send({ sport: 'Running', event: '5K', value: 'fast' })).status).toBe(400);
  });
});
