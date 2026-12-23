import { durationToSeconds } from './dates.js';
import { calculateTrainingLoad } from './trainingLoad.js';

const SPORTS = ['Running', 'Cycling', 'Swimming', 'Strength Training'];
const MAX_DISTANCE = 100000;

export const isRealDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/** Returns { workout } ready to store, or { error } explaining what to fix. */
export const parseWorkout = ({ date, sport, type, distance, duration, rpe, notes }) => {
  const effort = Number(rpe);
  const isStrength = sport === 'Strength Training';
  const length = isStrength || distance === '' || distance == null ? null : Number(distance);

  if (!SPORTS.includes(sport)) return { error: 'Choose a sport.' };
  if (!isRealDate(date)) return { error: 'Enter a valid date.' };
  if (!durationToSeconds(duration)) return { error: 'Enter how long it took.' };
  if (!Number.isInteger(effort) || effort < 1 || effort > 10) return { error: 'Effort must be from 1 to 10.' };
  if (!isStrength && !(length > 0 && length <= MAX_DISTANCE)) return { error: 'Enter a distance above zero.' };

  return {
    workout: {
      date,
      sport,
      type: type ? String(type).slice(0, 50) : null,
      distance: length,
      duration,
      rpe: effort,
      loadScore: calculateTrainingLoad(sport, length, duration, effort),
      notes: notes ? String(notes) : '',
    },
  };
};
