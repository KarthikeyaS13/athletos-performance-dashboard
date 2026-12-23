import { describe, expect, it, vi } from 'vitest';
import { lookUpFood } from './nutrition';
import { api } from './api';

describe('lookUpFood', () => {
  it('scales built-in foods by weight', async () => {
    expect(await lookUpFood('Rice', 'cooked', 200)).toEqual({ calories: 260, protein: 5, carbs: 56, fat: 1 });
  });
  it('uses the food database for anything else', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ calories: 52, totalNutrients: { PROCNT: { quantity: 0.3 }, CHOCDF: { quantity: 13.8 }, FAT: { quantity: 0.2 } } });
    expect(await lookUpFood('apple', 'raw', 100)).toEqual({ calories: 52, protein: 0, carbs: 14, fat: 0 });
  });
  it('never invents values for an unknown food', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('down'));
    expect(await lookUpFood('mystery stew', 'cooked', 300)).toBeNull();
    api.get.mockResolvedValue({ calories: 0 });
    expect(await lookUpFood('mystery stew', 'cooked', 300)).toBeNull();
  });
});
