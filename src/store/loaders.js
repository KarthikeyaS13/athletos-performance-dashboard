import { fetchNutritionData } from './slices/nutritionSlice';
import { fetchPRs } from './slices/prsSlice';
import { fetchRaces } from './slices/racesSlice';
import { fetchSettings } from './slices/settingsSlice';
import { fetchWorkouts } from './slices/workoutsSlice';

/** How to fetch each part of the store that comes from the server. */
export const LOADERS = {
  workouts: fetchWorkouts,
  nutrition: fetchNutritionData,
  races: fetchRaces,
  prs: fetchPRs,
  settings: fetchSettings,
};
