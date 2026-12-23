import { durationToSeconds } from './dates.js';

/** Distance is in km, except swimming, which is in metres. Effort (RPE) runs from 1 to 10. */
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
      return Math.round((durationToSeconds(duration) / 60) * 1.5 * effort);
    default:
      return 0;
  }
};

const CALORIES_PER_MINUTE = { Running: 11, Cycling: 8, Swimming: 9, 'Strength Training': 6 };

/** A rough estimate at average body weight, scaled by effort. */
export const estimateWorkoutCalories = (sport, duration, rpe) => {
  const minutes = durationToSeconds(duration) / 60;
  return Math.round(minutes * (CALORIES_PER_MINUTE[sport] ?? 8) * (rpe ? rpe / 6 : 1));
};
