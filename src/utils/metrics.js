import { subDays } from 'date-fns';
import { inLastDays, sumLoad } from './calculations';

/** Percent change in load between the last 7 days and the 7 before, or null with nothing to compare. */
export const getWeekLoadChange = (workouts, today) => {
  const previous = sumLoad(inLastDays(workouts, subDays(today, 7), 7));
  if (!previous) return null;
  return Math.round((sumLoad(inLastDays(workouts, today, 7)) / previous - 1) * 100);
};

/** Running and cycling distance over the last 7 days, in km. */
export const getWeeklyDistance = (workouts, today) =>
  inLastDays(workouts, today, 7)
    .filter((w) => w.sport === 'Running' || w.sport === 'Cycling')
    .reduce((total, w) => total + (Number(w.distance) || 0), 0);

/** The most recently set records. */
export const getHallOfFame = (records, limit) =>
  Object.entries(records)
    .flatMap(([sport, events]) => Object.entries(events).map(([event, record]) => ({ sport, event, ...record })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
