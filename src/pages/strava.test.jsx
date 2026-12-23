import { StrictMode } from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StravaCard from '../components/Strava/StravaCard';
import StravaCallback from './StravaCallback';
import { renderApp } from '../test/render';
import { api } from '../utils/api';
import * as navigation from '../utils/navigation';

const connected = { available: true, connected: true, athlete: { name: 'Asha Rao', profilePicture: null, lastSync: null } };
let status;

beforeEach(() => {
  status = { available: true, connected: false, athlete: null };
  vi.spyOn(api, 'get').mockImplementation((path) => Promise.resolve(path === '/strava/status' ? status : []));
});

describe('Strava settings card', () => {
  it('sends the athlete to the address the server built', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({ url: 'https://www.strava.com/oauth/authorize?client_id=12345' });
    const goTo = vi.spyOn(navigation, 'goTo').mockImplementation(() => {});
    renderApp(<StravaCard />);
    await userEvent.click(await screen.findByRole('button', { name: /connect with strava/i }));
    expect(api.post).toHaveBeenCalledWith('/strava/authorize');
    await waitFor(() => expect(goTo).toHaveBeenCalledWith('https://www.strava.com/oauth/authorize?client_id=12345'));
  });

  it('shows no mock or developer wording, even when the server has no Strava settings', async () => {
    status = { available: false, connected: false, athlete: null };
    const { container } = renderApp(<StravaCard />);
    expect(await screen.findByText(/isn't available/i)).toBeInTheDocument();
    expect(container).not.toHaveTextContent(/mock|environment|client.?id|backend/i);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('warns what disconnecting removes before doing it', async () => {
    status = connected;
    vi.spyOn(api, 'post').mockResolvedValue({ connected: false, revoked: true });
    renderApp(<StravaCard />);
    expect(await screen.findByText('Asha Rao')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/imported workouts will be removed/i);
    expect(api.post).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Disconnect Strava' }));
    expect(api.post).toHaveBeenCalledWith('/strava/disconnect');
  });

  it('shows why a sync failed', async () => {
    status = connected;
    vi.spyOn(api, 'post').mockRejectedValue(new Error('Strava is busy right now.'));
    renderApp(<StravaCard />);
    await userEvent.click(await screen.findByRole('button', { name: /sync now/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Strava is busy right now.');
  });
});

describe('returning from Strava', () => {
  it('uses the one-time code only once, even when React mounts twice', async () => {
    status = connected;
    const post = vi.spyOn(api, 'post').mockImplementation((path) =>
      Promise.resolve(path === '/strava/sync' ? { importedCount: 3 } : { connected: true }));
    renderApp(<StrictMode><StravaCallback /></StrictMode>, { route: '/strava/callback?code=abc&state=xyz&scope=read,activity:read_all' });
    expect(await screen.findByText(/strava is connected/i)).toBeInTheDocument();
    const connects = post.mock.calls.filter(([path]) => path === '/strava/connect');
    expect(connects).toEqual([['/strava/connect', { code: 'abc', state: 'xyz', scope: 'read,activity:read_all' }]]);
  });

  it('explains when access was denied', async () => {
    const post = vi.spyOn(api, 'post');
    renderApp(<StravaCallback />, { route: '/strava/callback?error=access_denied' });
    expect(await screen.findByRole('alert')).toHaveTextContent(/did not get permission/i);
    expect(post).not.toHaveBeenCalled();
  });
});
