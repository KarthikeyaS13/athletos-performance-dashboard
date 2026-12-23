import { combineReducers, configureStore } from '@reduxjs/toolkit';
import workoutsReducer from './slices/workoutsSlice';
import nutritionReducer from './slices/nutritionSlice';
import racesReducer from './slices/racesSlice';
import prsReducer from './slices/prsSlice';
import settingsReducer from './slices/settingsSlice';
import uiReducer, { demoBlocked } from './slices/uiSlice';
import authReducer, { logout, sessionEnded } from './slices/authSlice';
import { setDemoHandler, setUnauthorizedHandler } from '../utils/api';
import adminReducer from './slices/adminSlice';
import leaderboardReducer from './slices/leaderboardSlice';
import stravaReducer from './slices/stravaSlice';

const appReducer = combineReducers({
  auth: authReducer,
  workouts: workoutsReducer,
  nutrition: nutritionReducer,
  races: racesReducer,
  prs: prsReducer,
  settings: settingsReducer,
  ui: uiReducer,
  admin: adminReducer,
  leaderboard: leaderboardReducer,
  strava: stravaReducer,
});

// Leaving a session drops everything that belonged to that person. Display choices stay.
export const rootReducer = (state, action) => {
  if (state && (logout.fulfilled.match(action) || sessionEnded.match(action))) {
    return appReducer({ ui: { ...state.ui, demoBlocked: false } }, action);
  }
  return appReducer(state, action);
};

export const store = configureStore({ reducer: rootReducer });

setUnauthorizedHandler(() => store.dispatch(sessionEnded()));
setDemoHandler(() => store.dispatch(demoBlocked()));
