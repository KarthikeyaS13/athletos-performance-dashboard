import request from 'supertest';
import app from '../app.js';
import { query } from '../db.js';

export const PASSWORD = 'correct-horse-battery';

export const createUser = async (email = 'runner@example.test') => {
  const res = await request(app).post('/api/auth/signup').set('X-Forwarded-For', uniqueIp()).send({ email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`signup failed: ${res.status} ${res.text}`);
  return { id: res.body.user.id, email, auth: { Cookie: res.headers['set-cookie']?.[0].split(';')[0] } };
};

export const createAdmin = async (email = 'admin@example.test') => {
  const user = await createUser(email);
  await query("UPDATE users SET role = 'Admin' WHERE id = $1", [user.id]);
  return user;
};

export const workout = (overrides = {}) => ({
  date: '2026-12-01', sport: 'Running', type: 'Base', distance: 5, duration: '00:25:00', rpe: 5, loadScore: 50, notes: '',
  ...overrides,
});

let ipCounter = 0;
// Rate limits are per IP address, so each caller can ask for a fresh one.
export const uniqueIp = () => `10.${process.pid % 250}.${Math.floor(ipCounter / 250)}.${(ipCounter++ % 250) + 1}`;
