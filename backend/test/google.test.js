import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../app.js';
import { query } from '../db.js';
import { createUser, PASSWORD, uniqueIp } from './helpers.js';

const APP = 'https://app.example.test';
const now = () => Math.floor(Date.now() / 1000);

// Stands in for Google's token endpoint. `claims` changes what the ID token says.
let claims;
let calls;
let tokenStatus;
beforeEach(() => {
  [claims, calls, tokenStatus] = [{}, [], 200];
  vi.stubGlobal('fetch', async (url, options) => {
    const body = Object.fromEntries(options.body);
    calls.push({ url: String(url), body });
    const idToken = jwt.sign(
      { iss: 'https://accounts.google.com', aud: 'google-client', sub: 'google-1', email: 'Asha@gmail.com', email_verified: true, name: 'Asha', nonce: calls.nonce, iat: now(), exp: now() + 600, ...claims },
      'signed-by-google'
    );
    return new Response(JSON.stringify({ id_token: idToken }), { status: tokenStatus });
  });
});

const cookieOf = (res, name) => res.headers['set-cookie']?.find((c) => c.startsWith(`${name}=`))?.split(';')[0];
const start = async (user) => {
  const req = request(app).get('/api/auth/google').set('X-Forwarded-For', uniqueIp());
  const res = await (user ? req.set(user.auth) : req).expect(302);
  const url = new URL(res.headers.location);
  calls.nonce = url.searchParams.get('nonce');
  return { url, state: url.searchParams.get('state'), cookie: cookieOf(res, 'athleteos_google') };
};
const finish = ({ state, cookie }, { user, params = {} } = {}) =>
  request(app).get('/api/auth/google/callback').query({ code: 'good-code', state, ...params })
    .set('X-Forwarded-For', uniqueIp()).set('Cookie', [cookie, user?.auth.Cookie].filter(Boolean).join('; '));
const signIn = async (options) => finish(await start(), options);
const problemOf = (res) => new URL(res.headers.location).searchParams.get('google');
const me = async (res) => (await request(app).get('/api/auth/me').set('Cookie', cookieOf(res, 'athleteos_session') ?? '')).body.user;

describe('starting Google sign-in', () => {
  it('sends people to Google with a one-time state, nonce and PKCE challenge', async () => {
    const { url, cookie } = await start();
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'google-client', response_type: 'code', scope: 'openid email profile',
      redirect_uri: `${APP}/api/auth/google/callback`, code_challenge_method: 'S256', prompt: 'select_account',
    });
    expect(url.searchParams.get('state').length).toBeGreaterThan(30);
    expect(cookie).toBeTruthy();
  });

  it('tells the page that the button can be shown', async () => {
    expect((await request(app).get('/api/auth/options').expect(200)).body).toEqual({ google: true });
  });
});

describe('a new person', () => {
  it('gets an account with a session and no password', async () => {
    const res = await signIn();
    expect(res.headers.location).toBe(`${APP}/`);
    expect(await me(res)).toMatchObject({ email: 'asha@gmail.com', isDemo: false });
    const { rows } = await query('SELECT password_hash, google_sub FROM users');
    expect(rows).toEqual([{ password_hash: null, google_sub: 'google-1' }]);
    expect(calls[0].body).toMatchObject({ code: 'good-code', client_secret: 'google-secret', grant_type: 'authorization_code' });
    expect(calls[0].body.code_verifier.length).toBeGreaterThan(42);
  });

  it('returns to the same account next time, even after changing the Google email', async () => {
    const first = await me(await signIn());
    claims = { email: 'new-address@gmail.com' };
    expect((await me(await signIn())).id).toBe(first.id);
  });

  it('cannot be signed in to with any password', async () => {
    await signIn();
    const res = await request(app).post('/api/auth/login').set('X-Forwarded-For', uniqueIp()).send({ email: 'asha@gmail.com', password: 'no-such-user' });
    expect(res.status).toBe(400);
  });
});

describe('an email that already has a password account', () => {
  it('is not taken over: the person must prove they own it first', async () => {
    await createUser('asha@gmail.com');
    const res = await signIn();
    expect(problemOf(res)).toBe('use_password');
    expect(cookieOf(res, 'athleteos_session')).toBeUndefined();
    expect((await query('SELECT google_sub FROM users')).rows).toEqual([{ google_sub: null }]);
  });

  it('can add Google while signed in, and then use either', async () => {
    const user = await createUser('runner@example.test');
    const res = await finish(await start(user), { user });
    expect(res.headers.location).toBe(`${APP}/settings?google=connected`);
    expect((await me(await signIn())).id).toBe(user.id);
    await request(app).post('/api/auth/login').set('X-Forwarded-For', uniqueIp()).send({ email: user.email, password: PASSWORD }).expect(200);
  });

  it('cannot add a Google account that someone else uses', async () => {
    await signIn();
    const user = await createUser('runner@example.test');
    expect(problemOf(await finish(await start(user), { user }))).toBe('already_used');
  });

  it('does not connect when the session changed on the way', async () => {
    const [user, other] = [await createUser('a@example.test'), await createUser('b@example.test')];
    expect(problemOf(await finish(await start(user), { user: other }))).toBe('failed');
  });
});

describe('unsafe or failed returns are refused', () => {
  it.each([
    ['another state', { params: { state: 'forged' } }],
    ['no code', { params: { code: '' } }],
  ])('%s', async (_, options) => {
    const res = await signIn(options);
    expect(problemOf(res)).toBe('failed');
    expect(calls).toHaveLength(0);
  });

  it('a missing cookie, as when someone is tricked into opening a link', async () => {
    const { state } = await start();
    expect(problemOf(await finish({ state, cookie: '' }))).toBe('failed');
  });

  it.each([
    ['a token for another app', { aud: 'other-client' }],
    ['a token from another issuer', { iss: 'https://evil.example' }],
    ['an expired token', { exp: 1 }],
    ['a replayed token', { nonce: 'old' }],
  ])('%s', async (_, changed) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    claims = changed;
    expect(problemOf(await signIn())).toBe('failed');
    expect((await query('SELECT 1 FROM users')).rowCount).toBe(0);
  });

  it('an unverified email', async () => {
    claims = { email_verified: false };
    expect(problemOf(await signIn())).toBe('unverified');
  });

  it('a cancelled sign-in', async () => {
    expect(problemOf(await signIn({ params: { error: 'access_denied', code: '' } }))).toBe('cancelled');
  });

  it('an error from Google', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    tokenStatus = 400;
    expect(problemOf(await signIn())).toBe('failed');
  });

  it('a deactivated account', async () => {
    await signIn();
    await query("UPDATE users SET status = 'Inactive'");
    const res = await signIn();
    expect(problemOf(res)).toBe('inactive');
    expect(cookieOf(res, 'athleteos_session')).toBeUndefined();
  });
});

describe('managing a Google-only account', () => {
  const account = async () => {
    const res = await signIn();
    return { Cookie: cookieOf(res, 'athleteos_session') };
  };
  const remove = (auth) => request(app).post('/api/account/delete').set(auth).set('X-Forwarded-For', uniqueIp()).send({});

  it('can be deleted right after signing in', async () => {
    const auth = await account();
    expect((await request(app).get('/api/account/sign-in').set(auth)).body).toEqual({ hasPassword: false, google: true });
    await remove(auth).expect(200);
    expect((await query('SELECT 1 FROM users')).rowCount).toBe(0);
  });

  it('asks for a fresh sign-in when the session is older than ten minutes', async () => {
    const auth = await account();
    const session = jwt.decode(auth.Cookie.split('=')[1]);
    const old = jwt.sign({ ...session, iat: now() - 11 * 60 }, process.env.JWT_SECRET);
    expect((await remove({ Cookie: `athleteos_session=${old}` }).expect(400)).body.error).toMatch(/sign in with google again/i);
  });
});
