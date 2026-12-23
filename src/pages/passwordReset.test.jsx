import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { renderApp } from '../test/render';
import { api } from '../utils/api';

const user = userEvent.setup();

beforeEach(() => {
  vi.spyOn(api, 'get').mockRejectedValue(new Error('Unauthorized'));
});

describe('forgot password', () => {
  it('asks only for an email and shows the same message for everyone', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ message: 'ok' });
    renderApp(<App />, { route: '/login' });

    await user.click(await screen.findByRole('link', { name: /forgot password/i }));
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/email/i), 'runner@example.test');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/if that email has an account/i);
    expect(post).toHaveBeenCalledWith('/auth/forgot-password', { email: 'runner@example.test' });
  });
});

describe('reset link page', () => {
  const fill = async (password, confirm = password) => {
    await user.type(await screen.findByLabelText('New password'), password);
    await user.type(screen.getByLabelText('Confirm new password'), confirm);
    await user.click(screen.getByRole('button', { name: /change password/i }));
  };

  it('sends the token from the link with the new password', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ message: 'ok' });
    renderApp(<App />, { route: '/reset-password#token=abc123' });
    await fill('a-new-password');
    expect(await screen.findByRole('status')).toHaveTextContent(/password changed/i);
    expect(post).toHaveBeenCalledWith('/auth/reset-password', { token: 'abc123', newPassword: 'a-new-password' });
  });

  it('shows the server error for an expired link', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new Error('This reset link is invalid or has expired.'));
    renderApp(<App />, { route: '/reset-password#token=old' });
    await fill('a-new-password');
    expect(await screen.findByRole('alert')).toHaveTextContent(/expired/i);
  });

  it('catches mismatched passwords before sending', async () => {
    const post = vi.spyOn(api, 'post');
    renderApp(<App />, { route: '/reset-password#token=abc' });
    await fill('a-new-password', 'different-one');
    expect(await screen.findByRole('alert')).toHaveTextContent(/match/i);
    expect(post).not.toHaveBeenCalled();
  });

  it('explains a link without a token', async () => {
    renderApp(<App />, { route: '/reset-password' });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/invalid/i));
  });
});
