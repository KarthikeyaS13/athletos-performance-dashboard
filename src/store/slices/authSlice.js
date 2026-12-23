import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api } from '../../utils/api';

const authThunk = (type, request) =>
  createAsyncThunk(type, async (arg, { rejectWithValue }) => {
    try {
      return await request(arg);
    } catch (err) {
      return rejectWithValue(err.message);
    }
  });

export const signup = authThunk('auth/signup', (credentials) => api.post('/auth/signup', credentials));
export const login = authThunk('auth/login', (credentials) => api.post('/auth/login', credentials));
export const enterDemo = authThunk('auth/enterDemo', () => api.post('/auth/demo'));
export const loadUser = createAsyncThunk('auth/loadUser', async (_, { rejectWithValue }) => {
  try {
    return await api.get('/auth/me');
  } catch (err) {
    return rejectWithValue({ unreachable: Boolean(err.unreachable) });
  }
});
export const logout = authThunk('auth/logout', () => api.post('/auth/logout'));
export const requestPasswordReset = authThunk('auth/requestPasswordReset', (email) =>
  api.post('/auth/forgot-password', { email })
);

const initialState = {
  user: null,
  loading: false,
  initialized: false, // true once we know whether someone is signed in
  unreachable: false, // true when the server could not say whether someone is signed in
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    // The store clears everything else when this or logout runs; see store/index.js
    sessionEnded: (state) => {
      state.user = null;
      state.initialized = true;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadUser.fulfilled, (state, action) => {
        state.unreachable = false;
        state.user = action.payload.user;
        state.initialized = true;
      })
      .addCase(loadUser.rejected, (state, action) => {
        state.unreachable = action.payload.unreachable;
        state.user = null;
        state.initialized = true;
      })
      .addCase(enterDemo.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.initialized = true;
      })
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.initialized = true;
      })
      .addCase(logout.rejected, (state) => {
        state.error = 'Could not log out. Please try again.';
      });

    for (const thunk of [signup, login, requestPasswordReset]) {
      builder
        .addCase(thunk.pending, (state) => {
          state.loading = true;
          state.error = null;
        })
        .addCase(thunk.fulfilled, (state, action) => {
          state.loading = false;
          if (action.payload?.user) state.user = action.payload.user;
        })
        .addCase(thunk.rejected, (state, action) => {
          state.loading = false;
          state.error = action.payload;
        });
    }
  },
});

export const { sessionEnded, clearError } = authSlice.actions;
export default authSlice.reducer;
