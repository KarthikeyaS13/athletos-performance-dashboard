import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import app from '../app.js';
import { createUser } from './helpers.js';

let user;
beforeEach(async () => {
  user = await createUser();
});
const send = (method, path, body) => request(app)[method](`/api${path}`).set(user.auth).send(body);

describe('races', () => {
  const race = (overrides) => ({ name: 'City 10K', date: '2027-03-01', type: '10K', distance: 10, targetTime: '00:45:00', ...overrides });

  it('saves, changes and lists a race', async () => {
    const { body } = await send('post', '/races', race());
    expect(body).toMatchObject(race());
    await send('put', `/races/${body.id}`, race({ name: 'Harbour 10K' }));
    expect((await send('get', '/races')).body).toEqual([{ ...race({ name: 'Harbour 10K' }), id: body.id }]);
  });

  it.each([
    ['no name', { name: ' ' }, /name/i], ['an impossible date', { date: '2027-02-31' }, /date/i], ['no distance', { distance: '' }, /distance/i],
    ['a negative distance', { distance: -1 }, /distance/i], ['a target that is not a time', { targetTime: 'fast' }, /target/i],
  ])('explains what is wrong with %s, when adding and when editing', async (_, overrides, message) => {
    const { body: saved } = await send('post', '/races', race());
    for (const res of [await send('post', '/races', race(overrides)), await send('put', `/races/${saved.id}`, race(overrides))]) {
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(message);
    }
  });
});

describe('nutrition', () => {
  const item = { id: 'a1', name: 'Rice', quantity: 100, unit: 'g', calories: 130, protein: 3, carbs: 28, fat: 0 };
  const entry = (overrides = {}, itemOverrides = {}) => ({ date: '2026-12-01', meal: 'Lunch', item: { ...item, ...itemOverrides }, ...overrides });

  it('saves a meal and removes it', async () => {
    await send('post', '/nutrition', entry());
    expect((await send('get', '/nutrition')).body['2026-12-01'].Lunch).toMatchObject([{ id: 'a1', calories: 130 }]);
    expect((await send('delete', '/nutrition/2026-12-01/Lunch/a1')).status).toBe(200);
    expect((await send('get', '/nutrition')).body['2026-12-01']?.Lunch ?? []).toEqual([]);
  });

  it.each([
    ['an impossible date', entry({ date: 'yesterday' })], ['an unknown meal', entry({ meal: 'Brunch' })], ['no item', { date: '2026-12-01', meal: 'Lunch' }],
    ['no name', entry({}, { name: '' })], ['negative calories', entry({}, { calories: -5 })], ['calories that are not a number', entry({}, { calories: 'lots' })],
  ])('refuses %s', async (_, body) => {
    const res = await send('post', '/nutrition', body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
  });

  it.each([[-1], [1.5], ['x'], [101]])('refuses %s glasses of water', async (quantity) => {
    expect((await send('put', '/nutrition/hydration', { date: '2026-12-01', quantity })).status).toBe(400);
  });

  it('allows water to go back to zero', async () => {
    expect((await send('put', '/nutrition/hydration', { date: '2026-12-01', quantity: 0 })).body).toEqual({ date: '2026-12-01', quantity: 0 });
  });
});
