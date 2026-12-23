import { format, isValid, parseISO } from 'date-fns';

/** 00:24:30 → 24:30, 01:05:00 → 1:05:00 */
export const formatDuration = (duration) => (duration || '').replace(/^0+:(?=\d+:)/, '').replace(/^0(?=\d)/, '');

/** Returns an empty string rather than failing when the date is missing or malformed. */
export const formatDay = (date, pattern = 'MMM d, yyyy') => {
  const parsed = parseISO(date || '');
  return isValid(parsed) ? format(parsed, pattern) : '';
};
