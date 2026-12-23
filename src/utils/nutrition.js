import { api } from './api';

// Per 100 g
const COMMON_FOODS = {
  rice: {
    cooked: { calories: 130, protein: 2.5, carbs: 28, fat: 0.3 },
    raw: { calories: 360, protein: 7, carbs: 78, fat: 1 },
  },
  chicken: {
    cooked: { calories: 165, protein: 31, carbs: 0, fat: 3.6 },
    raw: { calories: 120, protein: 21, carbs: 0, fat: 3 },
  },
  egg: {
    cooked: { calories: 155, protein: 13, carbs: 1, fat: 11 },
    raw: { calories: 155, protein: 13, carbs: 1, fat: 11 },
  },
  roti: {
    cooked: { calories: 120, protein: 3, carbs: 20, fat: 3 },
    raw: { calories: 300, protein: 8, carbs: 60, fat: 5 },
  },
};

const roundAll = (values) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, Math.round(value)]));

/** Nutrition for a weight of food, or null when nobody knows. Never guesses. */
export const lookUpFood = async (name, type, grams) => {
  const food = name.trim().toLowerCase();
  const common = COMMON_FOODS[food]?.[type];
  if (common) {
    return roundAll(Object.fromEntries(Object.entries(common).map(([key, per100]) => [key, (per100 * grams) / 100])));
  }

  try {
    const data = await api.get(`/nutrition/proxy?food=${encodeURIComponent(`${food} ${type}`)}&grams=${grams}`);
    if (!(data?.calories > 0)) return null;
    return roundAll({
      calories: data.calories,
      protein: data.totalNutrients?.PROCNT?.quantity || 0,
      carbs: data.totalNutrients?.CHOCDF?.quantity || 0,
      fat: data.totalNutrients?.FAT?.quantity || 0,
    });
  } catch {
    return null;
  }
};
