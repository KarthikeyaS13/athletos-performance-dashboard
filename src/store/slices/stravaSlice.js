import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../utils/api';
import { fetchPRs } from './prsSlice';
import { fetchWorkouts } from './workoutsSlice';

const refreshTraining = (dispatch) => {
  dispatch(fetchWorkouts());
  dispatch(fetchPRs());
};

export const fetchStravaStatus = createAsyncThunk('strava/fetchStatus', async (_, { rejectWithValue }) => {
  try {
    return await api.get('/strava/status');
  } catch (err) {
    return rejectWithValue(err.message);
  }
});

export const syncStravaActivities = createAsyncThunk('strava/sync', async (_, { dispatch, rejectWithValue }) => {
  try {
    return await api.post('/strava/sync');
  } catch (err) {
    return rejectWithValue(err.message);
  } finally {
    // A sync can add, change or remove workouts, even when it ends the connection
    refreshTraining(dispatch);
    dispatch(fetchStravaStatus());
  }
});

export const connectStrava = createAsyncThunk('strava/connect', async (params, { dispatch, rejectWithValue }) => {
  try {
    const result = await api.post('/strava/connect', params);
    dispatch(syncStravaActivities());
    return result;
  } catch (err) {
    return rejectWithValue(err.message);
  }
});

export const disconnectStrava = createAsyncThunk('strava/disconnect', async (_, { dispatch, rejectWithValue }) => {
  try {
    const result = await api.post('/strava/disconnect');
    refreshTraining(dispatch);
    return result;
  } catch (err) {
    return rejectWithValue(err.message);
  }
});

const initialState = {
  loaded: false,
  available: false, // whether this server has Strava set up
  connected: false,
  athlete: null,
  syncing: false,
};

const stravaSlice = createSlice({
  name: 'strava',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchStravaStatus.fulfilled, (state, action) => {
        Object.assign(state, action.payload, { loaded: true });
      })
      .addCase(fetchStravaStatus.rejected, (state) => {
        state.loaded = true;
      })
      .addCase(syncStravaActivities.pending, (state) => {
        state.syncing = true;
      })
      .addCase(syncStravaActivities.fulfilled, (state) => {
        state.syncing = false;
      })
      .addCase(syncStravaActivities.rejected, (state) => {
        state.syncing = false;
      })
      .addCase(disconnectStrava.fulfilled, (state) => {
        state.connected = false;
        state.athlete = null;
      });
  },
});

export default stravaSlice.reducer;
