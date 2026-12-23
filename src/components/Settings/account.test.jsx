import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AccountCard from './AccountCard';
import LeaderboardPrivacy from './LeaderboardPrivacy';
import * as download from '../../utils/download';
import { api } from '../../utils/api';
import { renderApp } from '../../test/render';

const user = { id: '1', email: 'runner@example.test', role: 'User' };

beforeEach(() => vi.restoreAllMocks());

describe('account controls', () => {
  it('downloads all data as a file', async () => {
    const data = { account: { email: user.email }, workouts: [] };
    vi.spyOn(api, 'get').mockResolvedValue(data);
    const save = vi.spyOn(download, 'saveFile').mockImplementation(() => {});
    renderApp(<AccountCard />, { state: { auth: { user } } });
    await userEvent.click(screen.getByRole('button', { name: 'Download my data' }));
    expect(api.get).toHaveBeenCalledWith('/account/export');
    await waitFor(() => expect(save).toHaveBeenCalled());
    const [name, content] = save.mock.calls[0];
    expect(name).toMatch(/^athleteos-export-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(content)).toEqual(data);
  });

  it('deletes the account only after the password is entered, then signs out', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ deleted: true, stravaRevoked: true });
    const { store } = renderApp(<AccountCard />, { state: { auth: { user } } });
    await userEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    const confirm = screen.getByRole('button', { name: 'Delete my account' });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Your password'), 'my-password');
    await userEvent.click(confirm);
    expect(post).toHaveBeenCalledWith('/account/delete', { password: 'my-password' });
    await waitFor(() => expect(store.getState().auth.user).toBeNull());
  });

  it('keeps the window open when the password is wrong', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new Error('That password is not correct.'));
    const { store } = renderApp(<AccountCard />, { state: { auth: { user } } });
    await userEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    await userEvent.type(screen.getByLabelText('Your password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That password is not correct.');
    expect(store.getState().auth.user).toEqual(user);
  });
});

describe('leaderboard privacy', () => {
  it('lets someone leave and keeps their name for later', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ showOnLeaderboard: true, displayName: 'Trail Fox' });
    const put = vi.spyOn(api, 'put').mockImplementation((_, body) => Promise.resolve(body));
    renderApp(<LeaderboardPrivacy />);
    await userEvent.click(await screen.findByRole('button', { name: 'Leave leaderboard' }));
    expect(put).toHaveBeenCalledWith('/account/privacy', { showOnLeaderboard: false, displayName: 'Trail Fox' });
    expect(await screen.findByRole('button', { name: 'Join leaderboard' })).toBeInTheDocument();
  });
});
