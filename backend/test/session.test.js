import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import { query } from '../db.js';
import { createUser, PASSWORD, uniqueIp } from './helpers.js';

const login = (email, password = PASSWORD, ip = uniqueIp()) =>
  request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email, password });

describe('session cookie', () => {
  it('is hidden from scripts, limited to the API and lasts seven days', async () => {
    const { email } = await createUser();
    const res = await login(email);
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\/api/);
    expect(cookie).toMatch(/Max-Age=604800/);
    expect(res.body).not.toHaveProperty('token');
  });

  it('is cleared at logout', async () => {
    const user = await createUser();
    const res = await request(app).post('/api/auth/logout').set(user.auth);
    expect(res.status).toBe(204);
    expect(res.headers['set-cookie'][0]).toMatch(/Expires=Thu, 01 Jan 1970/);
  });
});

describe('cross-site requests', () => {
  it('refuses changes sent from another site, including other vercel.app sites', async () => {
    const user = await createUser();
    for (const origin of ['https://evil.example', 'https://evil.vercel.app', 'null']) {
      const res = await request(app).post('/api/settings/clear-data').set(user.auth).set('Origin', origin);
      expect(res.status, origin).toBe(403);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    }
  });

  it('accepts changes from the app itself', async () => {
    const user = await createUser();
    const res = await request(app).post('/api/settings/clear-data').set(user.auth).set('Origin', 'https://app.example.test');
    expect(res.status).toBe(200);
  });
});

describe('signing in', () => {
  it('ignores letter case and spaces in the email', async () => {
    await createUser('Runner@Example.test');
    expect((await login(' runner@example.TEST ')).status).toBe(200);
  });

  it('refuses a second account that differs only by letter case', async () => {
    await createUser('runner@example.test');
    const res = await request(app).post('/api/auth/signup').set('X-Forwarded-For', uniqueIp())
      .send({ email: 'RUNNER@example.test', password: PASSWORD });
    expect(res.status).toBe(400);
  });

  it('still lets in an older account stored with capitals', async () => {
    const user = await createUser('runner@example.test');
    await query("UPDATE users SET email = 'Runner@Example.test' WHERE id = $1", [user.id]);
    expect((await login('Runner@Example.test')).status).toBe(200);
  });

  it('blocks repeated wrong passwords for one account but not other people on the same network', async () => {
    const [a, b] = [await createUser('a@example.test'), await createUser('b@example.test')];
    const ip = uniqueIp();
    for (let i = 0; i < 10; i++) expect((await login(a.email, 'wrong-password', ip)).status).toBe(400);
    expect((await login(a.email, PASSWORD, ip)).status).toBe(429);
    expect((await login(b.email, PASSWORD, ip)).status).toBe(200);
  });

  it('does not let a deactivated account sign in', async () => {
    const user = await createUser();
    await query("UPDATE users SET status = 'Inactive' WHERE id = $1", [user.id]);
    const res = await login(user.email);
    expect(res.status).toBe(403);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('rejects weak passwords and invalid emails at signup', async () => {
    const signup = (body) => request(app).post('/api/auth/signup').set('X-Forwarded-For', uniqueIp()).send(body);
    expect((await signup({ email: 'x@example.test', password: 'short' })).status).toBe(400);
    expect((await signup({ email: 'not-an-email', password: PASSWORD })).status).toBe(400);
    expect((await signup({ email: ['x@example.test'], password: PASSWORD })).status).toBe(400);
    expect((await signup(undefined)).status).toBe(400);
  });
});

it('answers a visitor without a session plainly, since being signed out is not an error', async () => {
  const res = await request(app).get('/api/auth/me');
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ user: null });
});
