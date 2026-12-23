import { subDays } from 'date-fns';
import { describe, expect, it } from 'vitest';
import { toDay } from './calculations';
import { getInsights, whyNoInsights } from './insights';

const today = new Date(2026, 11, 23);
const on = (daysAgo, extra = {}) => ({ id: `w${daysAgo}`, date: toDay(subDays(today, daysAgo)), sport: 'Running', rpe: 5, loadScore: 70, ...extra });
const every = (step, days = 40, extra) => Array.from({ length: Math.ceil(days / step) }, (_, i) => on(i * step, extra?.(i)));
const find = (workouts, id) => getInsights(workouts, today).find((insight) => insight.id === id);

describe('when there is nothing honest to say', () => {
  it('waits for four weeks of workouts', () => {
    expect(whyNoInsights([on(0), on(10)], today)).toBe('history');
    expect(getInsights([on(0), on(10)], today)).toEqual([]);
  });

  it('gives none while workouts from Strava are part of the last four weeks', () => {
    const workouts = [...every(2), on(5, { stravaActivityId: '42' })];
    expect(whyNoInsights(workouts, today)).toBe('strava');
    expect(getInsights(workouts, today)).toEqual([]);
  });

  it('is not held back by older imports', () => {
    expect(whyNoInsights([...every(2), on(60, { stravaActivityId: '42' })], today)).toBeNull();
  });
});

it('shows its numbers, method, confidence and limits for every insight', () => {
  const insights = getInsights(every(2), today);
  expect(insights.length).toBeGreaterThanOrEqual(3);
  for (const { finding, evidence, method, confidence, limits } of insights) {
    expect(finding).toBeTruthy();
    expect(evidence.length).toBeGreaterThan(0);
    for (const { label, value } of evidence) expect(`${label}${value}`).not.toMatch(/undefined|NaN/);
    expect(method).toBeTruthy();
    expect(limits).toBeTruthy();
    expect(['Low', 'Medium', 'High']).toContain(confidence.level);
    expect(confidence.reason).toMatch(/\d/);
  }
});

describe('load', () => {
  it('says how much more than usual the last week was', () => {
    // 28 days at 70, except the last 7 at 140: 140 a day against 87.5
    const workouts = every(1, 40, (i) => ({ loadScore: i < 7 ? 140 : 70 }));
    const insight = find(workouts, 'load');
    expect(insight.finding).toMatch(/60% more/);
    expect(insight.evidence).toContainEqual({ label: 'Last 7 days', value: '140 load a day' });
    expect(insight.evidence).toContainEqual({ label: 'Last 28 days', value: '88 load a day' });
    expect(insight.evidence).toContainEqual({ label: 'Recovery', value: '4.8 out of 10' });
  });

  it('is less confident with few workouts', () => {
    expect(find(every(9), 'load').confidence.level).toBe('Low');
    expect(find(every(2), 'load').confidence.level).toBe('Medium');
  });
});

describe('rest', () => {
  it('counts training days in a row, up to today or yesterday', () => {
    expect(find([on(1), on(2), on(3), on(4), on(5), on(30)], 'rest').finding).toMatch(/5 days in a row/);
    expect(find([on(2), on(3), on(30)], 'rest').finding).toMatch(/2 days since/);
  });
});

describe('effort', () => {
  it('counts hard sessions', () => {
    const insight = find(every(2, 40, (i) => ({ rpe: i % 2 ? 8 : 4 })), 'effort');
    expect(insight.finding).toMatch(/7 of your last 14 workouts were hard/);
  });

  it('says nothing about a handful of workouts', () => {
    expect(find(every(9), 'effort')).toBeUndefined();
  });
});
