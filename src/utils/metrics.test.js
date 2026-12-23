import { describe, expect, it } from 'vitest';
import { getRecovery } from './insights';
import { getHallOfFame, getWeekLoadChange, getWeeklyDistance } from './metrics';
import { calculateATL, calculateTrainingLoad } from './calculations';

const today = new Date(2026, 11, 23, 0, 30); // just after midnight, when UTC dates can differ
const day = (offset) => {
  const d = new Date(2026, 11, 23 - offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const run = (offset, loadScore = 100, distance = 10) => ({ date: day(offset), sport: 'Running', distance, loadScore });

describe('getRecovery', () => {
  it('gives no score without workouts', () => expect(getRecovery([], today)).toBeNull());
  it('gives no score before four weeks of history', () => expect(getRecovery([run(10), run(1)], today)).toBeNull());
  it('scores steady training with a rest day', () => {
    const workouts = Array.from({ length: 29 }, (_, i) => run(i)).filter((_, i) => i !== 1);
    expect(getRecovery(workouts, today)).toBe(10);
  });
  it('drops when recent load is far above the usual', () => {
    const usual = Array.from({ length: 22 }, (_, i) => run(i + 7, 50));
    const spike = Array.from({ length: 7 }, (_, i) => run(i, 150));
    expect(getRecovery([...usual, ...spike], today)).toBeLessThan(5);
  });
});

describe('getWeekLoadChange', () => {
  it('compares the last 7 days with the 7 before', () => {
    expect(getWeekLoadChange([run(1, 120), run(8, 100)], today)).toBe(20);
    expect(getWeekLoadChange([run(1, 50), run(8, 100)], today)).toBe(-50);
  });
  it('gives nothing when there is no earlier week', () => expect(getWeekLoadChange([run(1)], today)).toBeNull());
});

it('adds up running and cycling for the last 7 days', () => {
  const workouts = [run(0), run(6), run(7), { date: day(1), sport: 'Swimming', distance: 1500 }];
  expect(getWeeklyDistance(workouts, today)).toBe(20);
});

it('counts today in local time', () => {
  expect(calculateATL([run(0, 70)], today)).toBe(10);
});

it('gives a 1.5 km swim, stored as 1500 m, a real load', () => {
  expect(calculateTrainingLoad('Swimming', 1500, '00:30:00', 5)).toBe(120);
});

it('lists the newest records first', () => {
  const records = {
    Running: { '5K': { value: '00:25:00', date: '2026-01-01' }, '10K': { value: '00:55:00', date: '2026-06-01' } },
    Cycling: { '40K': { value: '01:20:00', date: '2026-03-01' } },
  };
  expect(getHallOfFame(records, 2).map((r) => `${r.sport} ${r.event}`)).toEqual(['Running 10K', 'Cycling 40K']);
});
