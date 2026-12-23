import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { renderApp } from './test/render';
import { api } from './utils/api';
import { demoBlocked } from './store/slices/uiSlice';

const sample = { id: 'd', email: 'demo@athleteos.invalid', role: 'User', isDemo: true };
const runner = { id: '1', email: 'runner@example.test', role: 'User', isDemo: false };
let me;
let options;

beforeEach(() => {
  localStorage.clear();
  me = null;
  options = { google: false };
  vi.spyOn(api, 'get').mockImplementation((path) => {
    if (path === '/auth/me') return me ? Promise.resolve({ user: me }) : Promise.reject(new Error('Please sign in.'));
    if (path === '/auth/options') return Promise.resolve(options);
    if (path === '/workouts' || path === '/races') return Promise.resolve([]);
    if (path === '/account/sign-in') return Promise.resolve({ hasPassword: true, google: false });
    return Promise.resolve({});
  });
  vi.spyOn(api, 'post').mockImplementation((path) => Promise.resolve(path === '/auth/demo' ? { user: sample } : {}));
});

describe('landing page', () => {
  it('appears at once, without waiting for a sleeping server', async () => {
    api.get.mockImplementation(() => new Promise(() => {}));
    renderApp(<App />);
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /open the live demo/i }).length).toBeGreaterThan(0);
  });

  it('shows real previews that are labelled as sample data', async () => {
    renderApp(<App />);
    const images = await screen.findAllByRole('img', { name: /sample data/i });
    expect(images.length).toBeGreaterThanOrEqual(4);
    for (const image of images) expect(image).toHaveAttribute('width');
  });

  it('makes no claims about users or ratings', async () => {
    const { container } = renderApp(<App />);
    await screen.findByRole('heading', { level: 1 });
    expect(container).not.toHaveTextContent(/trusted by|\d[\d,]*\+? (athletes|users)|★|testimonial/i);
  });
});

describe('demo', () => {
  it('opens with one click, shows a banner and exits to the landing page', async () => {
    renderApp(<App />);
    await userEvent.click((await screen.findAllByRole('button', { name: /open the live demo/i }))[0]);
    expect(api.post).toHaveBeenCalledWith('/auth/demo');
    const banner = await screen.findByRole('region', { name: 'Demo' });
    expect(banner).toHaveTextContent(/sample data/i);
    await userEvent.click(within(banner).getByRole('button', { name: 'Exit demo' }));
    expect((await screen.findAllByRole('button', { name: /open the live demo/i })).length).toBeGreaterThan(0);
    expect(api.post).toHaveBeenCalledWith('/auth/logout');
  });

  it('opens from a shared /demo link and from the sign-in page', async () => {
    const { unmount } = renderApp(<App />, { route: '/demo' });
    expect(await screen.findByRole('region', { name: 'Demo' })).toBeInTheDocument();
    expect(api.post.mock.calls.filter(([path]) => path === '/auth/demo')).toHaveLength(1);
    unmount();
    renderApp(<App />, { route: '/login' });
    await userEvent.click(await screen.findByRole('button', { name: /open the live demo/i }));
    expect(await screen.findByRole('region', { name: 'Demo' })).toBeInTheDocument();
  });

  it('says why a change was refused', async () => {
    me = sample;
    const { store } = renderApp(<App />);
    await screen.findByRole('region', { name: 'Demo' });
    store.dispatch(demoBlocked());
    expect(await screen.findByText(/nothing was changed/i)).toBeInTheDocument();
  });

  it('offers a retry when the server cannot be reached', async () => {
    api.post.mockRejectedValueOnce(new Error('Could not reach the server.'));
    renderApp(<App />, { route: '/demo' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('region', { name: 'Demo' })).toBeInTheDocument();
  });

  it('never shows the banner to someone with a real account', async () => {
    me = runner;
    renderApp(<App />);
    await screen.findByRole('button', { name: /log out/i });
    expect(screen.queryByRole('region', { name: 'Demo' })).not.toBeInTheDocument();
  });
});

describe('Google sign-in', () => {
  it('is hidden until the server has it set up', async () => {
    renderApp(<App />, { route: '/login' });
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/auth/options'));
    expect(screen.queryByRole('link', { name: /google/i })).not.toBeInTheDocument();
  });

  it.each(['/login', '/signup'])('is offered on %s', async (route) => {
    options = { google: true };
    renderApp(<App />, { route });
    expect(await screen.findByRole('link', { name: 'Continue with Google' })).toHaveAttribute('href', '/api/auth/google');
  });

  it.each([
    ['use_password', /already has an account.*password/i],
    ['cancelled', /cancelled/i],
    ['failed', /try again/i],
    ['<script>', /try again/i],
  ])('explains the result "%s"', async (reason, text) => {
    renderApp(<App />, { route: `/login?google=${encodeURIComponent(reason)}` });
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
  });
});

describe('addresses', () => {
  it('sends a signed-out visitor to sign in, then back to the page they wanted', async () => {
    renderApp(<App />, { route: '/settings' });
    await userEvent.type(await screen.findByLabelText('Email address'), runner.email);
    await userEvent.type(screen.getByLabelText('Password'), 'long-password');
    api.post.mockResolvedValue({ user: runner });
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
  });

  it('has a page for addresses that do not exist', async () => {
    me = runner;
    renderApp(<App />, { route: '/no-such-page' });
    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});
