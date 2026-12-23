import fs from 'node:fs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import { query } from '../db.js';
import { createUser, workout } from './helpers.js';

const save = (user, overrides) => request(app).post('/api/workouts').set(user.auth).send(workout(overrides));

describe('saving workouts', () => {
  it('works out the load itself instead of trusting the request', async () => {
    const user = await createUser();
    expect((await save(user, { distance: 10, rpe: 5, loadScore: 99999 })).body.loadScore).toBe(100);
    expect((await save(user, { sport: 'Swimming', distance: 1500, loadScore: 0 })).body.loadScore).toBe(120);
    expect((await save(user, { sport: 'Strength Training', distance: '', duration: '01:00:00' })).body.loadScore).toBe(90);
  });

  it.each([
    ['an unknown sport', { sport: 'Chess' }], ['a missing date', { date: '' }], ['an impossible date', { date: '2026-02-31' }],
    ['no duration', { duration: '00:00:00' }], ['effort above 10', { rpe: 11 }], ['a negative distance', { distance: -5 }],
    ['a run without distance', { distance: '' }],
  ])('rejects %s', async (_, overrides) => {
    expect((await save(await createUser(), overrides)).status).toBe(400);
  });
});

it('converts old swims typed in km to metres and corrects their load', async () => {
  const user = await createUser();
  await query(
    `INSERT INTO workouts (owner_id, date, sport, distance, duration, rpe, load_score) VALUES
     ($1, '2026-01-01', 'Swimming', 1.5, '00:30:00', 5, 0),
     ($1, '2026-01-02', 'Swimming', 1500, '00:30:00', 5, 120),
     ($1, '2026-01-03', 'Running', 1.5, '00:10:00', 5, 15)`, [user.id]);
  await query(fs.readFileSync(new URL('../migrations/013_swim_distance_in_metres.sql', import.meta.url), 'utf8'));
  const { rows } = await query('SELECT distance::float, load_score FROM workouts ORDER BY date');
  expect(rows).toEqual([
    { distance: 1500, load_score: 120 }, { distance: 1500, load_score: 120 }, { distance: 1.5, load_score: 15 },
  ]);
});

it('says which workouts came from Strava, so nothing else has to guess', async () => {
  const user = await createUser();
  await save(user);
  await query(
    `INSERT INTO workouts (owner_id, date, sport, distance, duration, rpe, load_score, strava_activity_id)
     VALUES ($1, '2026-12-02', 'Running', 8, '00:40:00', 5, 80, 4242)`, [user.id]);
  const { body } = await request(app).get('/api/workouts').set(user.auth);
  expect(body.map((w) => w.stravaActivityId)).toEqual(['4242', null]);
});
