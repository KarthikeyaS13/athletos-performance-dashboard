import { describe, expect, it } from 'vitest';
import { calculatePace, calculateTrainingLoad } from './calculations';

describe('calculateTrainingLoad', () => {
  it('scales running distance by effort', () => {
    expect(calculateTrainingLoad('Running', 10, '00:50:00', 5)).toBe(100);
    expect(calculateTrainingLoad('Running', 10, '00:50:00', 10)).toBe(200);
  });

  it('uses duration for strength training', () => {
    expect(calculateTrainingLoad('Strength Training', 0, '01:00:00', 5)).toBe(90);
  });
});

describe('calculatePace', () => {
  it('returns minutes and seconds per km', () => {
    expect(calculatePace(10, '00:50:30')).toBe('05:03');
  });
});
