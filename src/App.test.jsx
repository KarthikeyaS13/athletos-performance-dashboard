import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { renderApp } from './test/render';
import { api } from './utils/api';
import { sessionEnded } from './store/slices/authSlice';

const runner = { id: '1', email: 'runner@example.test', role: 'User', status: 'Active' };
const emptyApi = (path) => {
  if (path === '/auth/me') return Promise.resolve({ user: runner });
  if (path === '/strava/status') return Promise.resolve({ connected: false });
  if (path === '/workouts' || path === '/races') return Promise.resolve([]);
  return Promise.resolve({});
};

beforeEach(() => {
  vi.spyOn(api, 'get').mockImplementation(emptyApi);
  vi.spyOn(api, 'post').mockResolvedValue({});
});

describe('sessions', () => {
  it('restores a session from the cookie without storing a token', async () => {
    localStorage.setItem('athletos_token', 'left-over-token');
    renderApp(<App />);
    expect(await screen.findByRole('button', { name: /log ?out/i })).toBeInTheDocument();
    expect(localStorage.getItem('athletos_token')).toBeNull();
  });

  it('clears the previous person\'s data at logout', async () => {
    const { store } = renderApp(<App />, {
      state: { settings: { profile: { name: 'Previous Person' } }, workouts: { data: [{ id: 'w1', date: '2026-01-01' }] } },
    });
    await userEvent.click(await screen.findByRole('button', { name: /log ?out/i }));

    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/logout');
    expect(store.getState().workouts.data).toEqual([]);
    expect(store.getState().settings.profile.name).toBe('');
  });

  it('returns to sign in when the session ends', async () => {
    const { store } = renderApp(<App />);
    await screen.findByRole('button', { name: /log ?out/i });
    store.dispatch(sessionEnded());
    await waitFor(() => expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument());
  });
});

describe('when the server cannot be reached', () => {
  const unreachable = () => Object.assign(new Error('Could not reach the server.'), { unreachable: true });

  it('tells someone who was signed in, instead of showing them signed out, and can try again', async () => {
    localStorage.setItem('athleteos_was_signed_in', '1');
    api.get.mockImplementation(() => Promise.reject(unreachable()));
    renderApp(<App />, { route: '/analytics' });
    expect(await screen.findByRole('heading', { name: /can't reach athleteos/i })).toBeInTheDocument();
    expect(localStorage.getItem('athleteos_was_signed_in')).toBe('1');

    api.get.mockImplementation(emptyApi);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Analytics' })).toBeInTheDocument();
  });

  it('still shows the landing page to visitors', async () => {
    api.get.mockImplementation(() => Promise.reject(unreachable()));
    renderApp(<App />);
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });
});
