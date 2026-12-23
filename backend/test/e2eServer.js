import pg from 'pg';

// Starts the server on a new, empty database for the browser tests.
const adminUrl = process.env.TEST_DATABASE_URL || 'postgresql://athleteos_test:test@localhost:5432/postgres';
const testUrl = new URL(adminUrl);
testUrl.pathname = '/athleteos_e2e';

const admin = new pg.Client({ connectionString: adminUrl });
await admin.connect();
await admin.query('DROP DATABASE IF EXISTS athleteos_e2e WITH (FORCE)');
await admin.query('CREATE DATABASE athleteos_e2e');
await admin.end();

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testUrl.toString();
process.env.JWT_SECRET = 'test-only-secret-that-is-long-enough-1234567890';
await import('../index.js');
