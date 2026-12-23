import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../app.js';
import { query } from '../db.js';
import { createUser, PASSWORD, uniqueIp } from './helpers.js';

const NEW_PASSWORD = 'a-brand-new-password';
let outbox;
let ip;

beforeEach(() => {
  outbox = [];
  ip = uniqueIp();
  vi.stubGlobal('fetch', async (url, options) => {
    outbox.push({ url, ...JSON.parse(options.body) });
    return new Response('{}', { status: 200 });
  });
});

const forgot = (email, from = ip) =>
  request(app).post('/api/auth/forgot-password').set('X-Forwarded-For', from).send({ email });
const reset = (token, newPassword = NEW_PASSWORD) =>
  request(app).post('/api/auth/reset-password').set('X-Forwarded-For', ip).send({ token, newPassword });
const login = (email, password) =>
  request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email, password });
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

const requestToken = async (email) => {
  const before = outbox.length;
  await forgot(email);
  await vi.waitFor(() => expect(outbox.length).toBe(before + 1));
  return outbox.at(-1).text.match(/#token=([\w-]+)/)[1];
};

describe('requesting a reset', () => {
  it('no longer lets anyone set a password with only an email', async () => {
    const user = await createUser();
    const res = await request(app).post('/api/auth/reset-password').set('X-Forwarded-For', ip)
      .send({ email: user.email, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect((await login(user.email, PASSWORD)).status).toBe(200);
  });

  it('gives the same reply for known and unknown emails', async () => {
    const user = await createUser();
    const known = await forgot(user.email);
    const unknown = await forgot('nobody@example.test');
    expect(known.status).toBe(202);
    expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
    await vi.waitFor(() => expect(outbox).toHaveLength(1));
    await settle();
    expect(outbox.map((m) => m.to)).toEqual([user.email]);
  });

  it('links to the app and stores only a hash of the token', async () => {
    const user = await createUser();
    const token = await requestToken(user.email);
    expect(outbox[0].text).toContain(`https://app.example.test/reset-password#token=${token}`);
    const { rows } = await query('SELECT * FROM password_reset_tokens');
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(token);
  });

  it('sends at most three emails an hour to one account, without revealing it', async () => {
    const user = await createUser();
    for (let i = 0; i < 5; i++) {
      expect((await forgot(user.email, uniqueIp())).status).toBe(202);
      await settle();
    }
    expect(outbox).toHaveLength(3);
  });

  it('limits requests from one IP address', async () => {
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await forgot(`user${i}@example.test`)).status);
    expect(statuses.slice(0, 10).every((s) => s === 202)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});

describe('using a reset link', () => {
  it('changes the password and signs out existing sessions', async () => {
    const user = await createUser();
    const token = await requestToken(user.email);

    expect((await reset(token)).status).toBe(200);

    expect((await login(user.email, PASSWORD)).status).toBe(400);
    expect((await login(user.email, NEW_PASSWORD)).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(user.auth)).status).toBe(401);
  });

  it('works only once, even for simultaneous requests', async () => {
    const user = await createUser();
    const token = await requestToken(user.email);
    const results = await Promise.all([reset(token, 'first-password-1'), reset(token, 'second-password-2')]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    expect((await reset(token)).status).toBe(400);
  });

  it('cancels older links once the password changes', async () => {
    const user = await createUser();
    const older = await requestToken(user.email);
    const newer = await requestToken(user.email);
    expect((await reset(newer)).status).toBe(200);
    expect((await reset(older)).status).toBe(400);
  });

  it('expires after 30 minutes', async () => {
    const user = await createUser();
    const token = await requestToken(user.email);
    const { rows } = await query('SELECT expires_at - created_at AS life FROM password_reset_tokens');
    expect(rows[0].life.minutes).toBe(30);
    await query("UPDATE password_reset_tokens SET expires_at = now() - interval '1 second'");
    expect((await reset(token)).status).toBe(400);
  });

  it('rejects altered and malformed tokens', async () => {
    const user = await createUser();
    const token = await requestToken(user.email);
    expect((await reset(`${token.slice(0, -2)}zz`)).status).toBe(400);
    expect((await reset({ $ne: '' })).status).toBe(400);
  });

  it('rejects a weak password without using up the link', async () => {
    const user = await createUser();
    const token = await requestToken(user.email);
    expect((await reset(token, 'short')).status).toBe(400);
    expect((await reset(token)).status).toBe(200);
  });
});
