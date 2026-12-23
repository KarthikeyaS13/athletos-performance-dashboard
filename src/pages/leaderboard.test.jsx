import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Leaderboard from './Leaderboard';
import { renderApp } from '../test/render';
import { api } from '../utils/api';

const athlete = (name, rank, overrides = {}) => ({
  athlete: name, isYou: false, rank, runningKm: 10, runningSessions: 1, cyclingKm: 0, cyclingRides: 0,
  totalCalories: 100, streak: 1, workoutHours: 1, score: 45, ...overrides,
});
const empty = { overall: [], running: [], cycling: [], calories: [], consistency: [], workoutTime: [] };
let board;
let privacy;

beforeEach(() => {
  board = { participating: false, rankings: empty };
  privacy = { showOnLeaderboard: false, displayName: '' };
  vi.spyOn(api, 'get').mockImplementation((path) => Promise.resolve(path === '/leaderboard' ? board : privacy));
});

describe('leaderboard', () => {
  it('tells visitors they are hidden and lets them join with a chosen name', async () => {
    const put = vi.spyOn(api, 'put').mockImplementation((_, body) => {
      board = { participating: true, rankings: { ...empty, overall: [athlete('Trail Fox', 1, { isYou: true })] } };
      return Promise.resolve(body);
    });
    renderApp(<Leaderboard />);
    expect(await screen.findByText(/you are not on the leaderboard/i)).toBeInTheDocument();
    await userEvent.type(await screen.findByLabelText(/display name/i), 'Trail Fox');
    await userEvent.click(screen.getByRole('button', { name: 'Join leaderboard' }));
    expect(put).toHaveBeenCalledWith('/account/privacy', { showOnLeaderboard: true, displayName: 'Trail Fox' });
    expect(await screen.findByRole('row', { name: /trail fox.*you/i })).toBeInTheDocument();
  });

  it('shows why a name was refused', async () => {
    vi.spyOn(api, 'put').mockRejectedValue(new Error('Another athlete already uses this name.'));
    renderApp(<Leaderboard />);
    await userEvent.type(await screen.findByLabelText(/display name/i), 'Trail Fox');
    await userEvent.click(screen.getByRole('button', { name: 'Join leaderboard' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Another athlete already uses this name.');
  });

  it('shows shared ranks as the server gives them', async () => {
    board = { participating: true, rankings: { ...empty, overall: [athlete('One', 1), athlete('Two', 1), athlete('Three', 3)] } };
    renderApp(<Leaderboard />);
    const rows = (await screen.findAllByRole('row')).slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell')[0].textContent)).toEqual(['1', '1', '3']);
  });

  it('shows an error with a way to retry', async () => {
    api.get.mockRejectedValueOnce(new Error('Could not reach the server.'));
    renderApp(<Leaderboard />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});
