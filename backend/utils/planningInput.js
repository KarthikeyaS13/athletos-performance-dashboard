import { durationToSeconds } from './dates.js';
import { isRealDate } from './workoutInput.js';

const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const MAX_AMOUNT = 100000;
const MAX_GLASSES = 100;

const text = (value, length) => (typeof value === 'string' ? value.trim().slice(0, length) : '');
const amount = (value) => {
  const number = value === '' || value == null ? NaN : Number(value);
  return number >= 0 && number <= MAX_AMOUNT ? number : null;
};

/** Each parser returns what to store, or { error } explaining what to fix. */
export const parseRace = ({ name, date, distance, type, targetTime }) => {
  const race = { name: text(name, 255), date, distance: amount(distance), type: text(type, 50) || 'Other', targetTime: text(targetTime, 50) };
  if (!race.name) return { error: 'Enter a race name.' };
  if (!isRealDate(date)) return { error: 'Enter a valid date.' };
  if (!race.distance) return { error: 'Enter a distance above zero.' };
  if (!durationToSeconds(race.targetTime)) return { error: 'Enter the target time as hours, minutes and seconds, such as 1:45:00.' };
  return { race };
};

export const parseFood = ({ date, meal, item }) => {
  if (!isRealDate(date)) return { error: 'Enter a valid date.' };
  if (!MEALS.includes(meal)) return { error: 'Choose a meal.' };
  const id = text(item?.id, 50);
  const name = text(item?.name, 255);
  if (!id || !name) return { error: 'Enter a food name.' };
  const amounts = Object.fromEntries(['quantity', 'calories', 'protein', 'carbs', 'fat'].map((key) => [key, amount(item[key])]));
  if (Object.values(amounts).includes(null)) return { error: 'Amounts must be numbers of zero or more.' };
  for (const key of ['calories', 'protein', 'carbs', 'fat']) amounts[key] = Math.round(amounts[key]);
  return { food: { date, meal, item: { id, name, unit: text(item.unit, 50) || 'g', ...amounts } } };
};

export const parseHydration = ({ date, quantity }) => {
  if (!isRealDate(date)) return { error: 'Enter a valid date.' };
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_GLASSES) return { error: 'Enter a whole number of glasses.' };
  return { hydration: { date, quantity } };
};
