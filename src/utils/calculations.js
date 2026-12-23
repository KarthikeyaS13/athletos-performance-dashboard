import { format, subDays } from 'date-fns';

export const FATIGUE_DAYS = 7;
export const FITNESS_DAYS = 28;

/** A date as YYYY-MM-DD in the athlete's own time zone, matching how workouts are stored. */
export const toDay = (date) => format(date, 'yyyy-MM-dd');

const parseDuration = (duration) => {
  const parts = (duration || '').split(':').map(Number);
  if (parts.length < 2 || parts.length > 3 || parts.some(Number.isNaN)) return 0;
  return parts.reduce((total, part) => total * 60 + part, 0); // seconds
};

/**
 * Previews the load the server will store; keep in step with backend/utils/trainingLoad.js.
 * Distance is in km, except swimming, which is in metres. Effort (RPE) runs from 1 to 10.
 */
export const calculateTrainingLoad = (sport, distance, duration, rpe) => {
  const effort = rpe / 5;
  switch (sport) {
    case 'Running':
      return Math.round(distance * 10 * effort);
    case 'Cycling':
      return Math.round(distance * 6 * effort);
    case 'Swimming':
      return Math.round((distance / 100) * 8 * effort);
    case 'Strength Training':
      return Math.round((parseDuration(duration) / 60) * 1.5 * effort);
    default:
      return 0;
  }
};

/** The same formulas in words, for people. */
export const LOAD_FORMULAS = {
  Running: 'Distance in km × 10 × effort ÷ 5',
  Cycling: 'Distance in km × 6 × effort ÷ 5',
  Swimming: 'Distance in metres ÷ 100 × 8 × effort ÷ 5',
  'Strength Training': 'Minutes × 1.5 × effort ÷ 5',
};

export const calculatePace = (distanceKm, duration) => {
  const seconds = parseDuration(duration);
  if (!(distanceKm > 0) || !seconds) return '00:00';
  const pace = seconds / distanceKm;
  return [pace / 60, pace % 60].map((part) => String(Math.floor(part)).padStart(2, '0')).join(':');
};

/** Workouts from the `days` days ending on `endDate`, both included. */
export const inLastDays = (workouts, endDate, days) => {
  const first = toDay(subDays(endDate, days - 1));
  const last = toDay(endDate);
  return workouts.filter((w) => w.date >= first && w.date <= last);
};

export const sumLoad = (workouts) => workouts.reduce((total, w) => total + (w.loadScore || 0), 0);

/** Fatigue: average daily load over the last 7 days. */
export const calculateATL = (workouts, date) => sumLoad(inLastDays(workouts, date, FATIGUE_DAYS)) / FATIGUE_DAYS;

/** Fitness: average daily load over the last 28 days. */
export const calculateCTL = (workouts, date) => sumLoad(inLastDays(workouts, date, FITNESS_DAYS)) / FITNESS_DAYS;
