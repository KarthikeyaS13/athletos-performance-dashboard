import { describe, expect, it } from 'vitest';
import { loadConfig } from '../config.js';

const env = { JWT_SECRET: 'x'.repeat(48), DATABASE_URL: 'postgresql://localhost/db' };

describe('loadConfig', () => {
  it('refuses to start without a JWT secret', () => {
    expect(() => loadConfig({ ...env, JWT_SECRET: '' })).toThrow(/JWT_SECRET/);
  });

  it('refuses the secret that was published in the source code', () => {
    expect(() => loadConfig({ ...env, JWT_SECRET: 'super_secret_jwt_key_athleteos_2026' })).toThrow(/JWT_SECRET/);
  });

  it('refuses the placeholder from .env.example', () => {
    expect(() => loadConfig({ ...env, JWT_SECRET: 'your_jwt_secret_key_here' })).toThrow(/JWT_SECRET/);
  });

  it('refuses to start without a database URL', () => {
    expect(() => loadConfig({ ...env, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });

  it('treats placeholder Strava settings as not configured', () => {
    const strava = { STRAVA_CLIENT_ID: 'your_strava_client_id', STRAVA_CLIENT_SECRET: 'your_strava_client_secret' };
    expect(loadConfig({ ...env, ...strava }).strava.available).toBe(false);
    expect(loadConfig({ ...env, ...strava, STRAVA_CLIENT_ID: '12345' }).strava.available).toBe(true);
  });

  it('accepts a long random secret', () => {
    expect(loadConfig(env).jwtSecret).toBe(env.JWT_SECRET);
  });
});

it('offers Google sign-in only when both keys are set', () => {
  const base = { JWT_SECRET: 'a-long-private-random-value-1234567890', DATABASE_URL: 'postgresql://localhost/x' };
  expect(loadConfig(base).google.available).toBe(false);
  expect(loadConfig({ ...base, GOOGLE_CLIENT_ID: 'id' }).google.available).toBe(false);
  expect(loadConfig({ ...base, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 's' }).google).toMatchObject({
    available: true, redirectUri: 'http://localhost:5173/api/auth/google/callback',
  });
});

it('builds every return address from the live site address, and accepts changes only from there', () => {
  const site = 'https://athelete-os.vercel.app';
  const config = loadConfig({
    NODE_ENV: 'production', DATABASE_URL: 'postgresql://localhost/x', JWT_SECRET: 'x'.repeat(40), FRONTEND_URL: `${site}/`,
  });
  expect(config.allowedOrigins).toEqual([site]);
  expect(config.google.redirectUri).toBe(`${site}/api/auth/google/callback`);
  expect(config.strava.redirectUri).toBe(`${site}/strava/callback`);
});
