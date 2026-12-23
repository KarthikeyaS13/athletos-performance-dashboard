import pg from 'pg';
import { afterAll, beforeAll, beforeEach } from 'vitest';

// Every test worker gets its own throwaway database, so files can run in parallel.
const adminUrl = process.env.TEST_DATABASE_URL || 'postgresql://athleteos_test:test@localhost:5432/postgres';
const dbName = `athleteos_test_${process.env.VITEST_POOL_ID || '1'}`;
const testUrl = new URL(adminUrl);
testUrl.pathname = `/${dbName}`;

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testUrl.toString();
process.env.JWT_SECRET = 'test-only-secret-that-is-long-enough-1234567890';
process.env.FRONTEND_URL = 'https://app.example.test';
process.env.STRAVA_CLIENT_ID = '12345';
process.env.STRAVA_CLIENT_SECRET = 'strava-secret';
process.env.GOOGLE_CLIENT_ID = 'google-client';
process.env.GOOGLE_CLIENT_SECRET = 'google-secret';
process.env.RESEND_API_KEY = 'test-key';
process.env.MAIL_FROM = 'AthleteOS <no-reply@example.test>';

let pool;

beforeAll(async () => {
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${dbName}`);
  await admin.end();
  pool = (await import('../db.js')).default;
  const { default: runMigrations } = await import('../migrate.js');
  await runMigrations({ log: () => {} });
});

beforeEach(async () => {
  await pool.query('TRUNCATE users CASCADE');
});

afterAll(async () => {
  await pool.end();
});
