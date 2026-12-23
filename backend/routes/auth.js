import bcrypt from 'bcryptjs';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../authMiddleware.js';
import config from '../config.js';
import { query } from '../db.js';
import { createAccount } from '../services/accounts.js';
import { getDemoAthlete } from '../services/demo.js';
import { consumePasswordReset, requestPasswordReset } from '../services/passwordReset.js';
import { endSession, startSession, readSession } from '../session.js';
import { getPasswordError } from '../utils/password.js';

const router = express.Router();

const HASH_ROUNDS = 10;
// Compared against when an email is unknown, so both cases take the same time.
const UNKNOWN_USER_HASH = bcrypt.hashSync('no-such-user', HASH_ROUNDS);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INVALID_LINK = 'This reset link is invalid or has expired. Please request a new one.';

const cleanEmail = (email) => (typeof email === 'string' ? email.trim() : '');

const limitTo = (max, options = {}) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Please try again in 15 minutes.' },
    ...options,
  });

// Counted per account and address, so one person's mistakes don't lock out others on the same network.
const loginLimiter = limitTo(10, {
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${req.ip}|${cleanEmail(req.body.email).toLowerCase()}`,
});
const signupLimiter = limitTo(10);
const forgotLimiter = limitTo(10);
const resetLimiter = limitTo(10);
const demoLimiter = limitTo(60);
const DEMO_SECONDS = 2 * 60 * 60;
const RESERVED_DOMAIN = '@athleteos.invalid'; // sample accounts

const publicUser = ({ id, email, role, status, is_demo: isDemo }) => ({ id, email, role, status, isDemo });

// What the sign-in page can offer on this server.
router.get('/options', (req, res) => {
  res.json({ google: config.google.available });
});

router.post('/signup', signupLimiter, async (req, res) => {
  const email = cleanEmail(req.body.email).toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 255 || email.endsWith(RESERVED_DOMAIN)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  const passwordError = getPasswordError(req.body.password);
  if (passwordError) return res.status(400).json({ error: passwordError });

  const existing = await query('SELECT 1 FROM users WHERE lower(email) = $1', [email]);
  if (existing.rowCount > 0) {
    return res.status(400).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = await bcrypt.hash(req.body.password, HASH_ROUNDS);
  const user = await createAccount({ email, passwordHash });

  startSession(res, user);
  res.json({ user: publicUser(user) });
});

router.post('/login', loginLimiter, async (req, res) => {
  const email = cleanEmail(req.body.email);
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  // Older accounts may differ only by letter case, so an exact match wins.
  const { rows } = await query(
    'SELECT * FROM users WHERE lower(email) = lower($1) ORDER BY (email = $1) DESC LIMIT 1',
    [email]
  );
  const user = rows[0];
  const matches = await bcrypt.compare(password, user?.password_hash ?? UNKNOWN_USER_HASH);
  if (!user?.password_hash || !matches) {
    return res.status(400).json({ error: 'Invalid email or password.' });
  }
  if (user.status !== 'Active') {
    return res.status(403).json({ error: 'This account has been deactivated.' });
  }

  await query('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1', [user.id]);
  startSession(res, user);
  res.json({ user: publicUser(user) });
});

// One click, no account: opens the shared sample athlete.
router.post('/demo', demoLimiter, async (req, res) => {
  const athlete = await getDemoAthlete();
  startSession(res, athlete, DEMO_SECONDS);
  res.json({ user: publicUser(athlete) });
});

router.post('/logout', (req, res) => {
  endSession(res);
  res.status(204).end();
});

router.post('/forgot-password', forgotLimiter, (req, res) => {
  const email = cleanEmail(req.body.email);
  if (!email) return res.status(400).json({ error: 'Email is required.' });

  // Reply before doing the work, so neither the reply nor its timing reveals whether the account exists.
  res.status(202).json({ message: 'If that email has an account, a reset link is on its way.' });
  requestPasswordReset(email).catch((err) => console.error('Password reset email failed:', err.message));
});

router.post('/reset-password', resetLimiter, async (req, res) => {
  const { token, newPassword } = req.body;
  if (typeof token !== 'string' || !token) {
    return res.status(400).json({ error: INVALID_LINK });
  }
  const passwordError = getPasswordError(newPassword);
  if (passwordError) return res.status(400).json({ error: passwordError });

  const passwordHash = await bcrypt.hash(newPassword, HASH_ROUNDS);
  if (!(await consumePasswordReset(token, passwordHash))) {
    return res.status(400).json({ error: INVALID_LINK });
  }
  res.json({ message: 'Password changed. You can now sign in.' });
});

const answerVisitors = (req, res, next) => (readSession(req) ? next() : res.json({ user: null }));

router.get('/me', answerVisitors, requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
