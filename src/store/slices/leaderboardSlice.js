import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../utils/api';

export const fetchLeaderboard = createAsyncThunk('leaderboard/fetch', async (_, { rejectWithValue }) => {
  try {
    return await api.get('/leaderboard');
  } catch (err) {
    return rejectWithValue(err.message);
  }
});

const initialState = { rankings: null, participating: false, error: null };

const leaderboardSlice = createSlice({
  name: 'leaderboard',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchLeaderboard.fulfilled, (state, action) => ({ ...action.payload, error: null }))
      .addCase(fetchLeaderboard.rejected, (state, action) => {
        state.error = action.payload;
      });
  },
});

export default leaderboardSlice.reducer;
