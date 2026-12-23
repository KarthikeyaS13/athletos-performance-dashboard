import pool, { query } from '../db.js';

const email = process.argv[2];
if (!email) {
  console.error('Usage: npm run make-admin -- person@example.com');
  process.exit(1);
}

const { rowCount } = await query("UPDATE users SET role = 'Admin' WHERE lower(email) = lower($1)", [email]);
console.log(rowCount ? `${email} is now an admin.` : `No account found for ${email}.`);
await pool.end();
process.exitCode = rowCount ? 0 : 1;
