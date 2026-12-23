import express from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import config from '../config.js';
import { query } from '../db.js';
import { createAccount } from '../services/accounts.js';
import { finishGoogleSignIn, startGoogleSignIn } from '../services/google.js';
import { readSession, startSession } from '../session.js';

const router = express.Router();

const COOKIE = 'athleteos_google';
const ATTEMPT_MINUTES = 10;
const cookieOptions = { httpOnly: true, secure: config.isProduction, sameSite: 'lax', path: '/api/auth/google' };

router.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false }));
router.use((req, res, next) => (config.google.available ? next() : res.redirect(`${config.frontendUrl}/login?google=failed`)));

/** Returns the signed-in person's row, or null for visitors and the shared demo. */
const getSignedInUser = async (req) => {
  const session = readSession(req);
  if (!session) return null;
  const { rows } = await query(
    "SELECT * FROM users WHERE id = $1 AND token_version = $2 AND status = 'Active' AND NOT is_demo",
    [session.id, session.version]
  );
  return rows[0] ?? null;
};

const readAttempt = (req) => {
  const cookie = (req.headers.cookie ?? '').split('; ').find((part) => part.startsWith(`${COOKIE}=`));
  try {
    return jwt.verify(cookie.slice(COOKIE.length + 1), config.jwtSecret, { algorithms: ['HS256'], audience: COOKIE });
  } catch {
    return null;
  }
};

// Signed-in people connect Google to their account. Everyone else signs in or signs up.
router.get('/', async (req, res) => {
  const user = await getSignedInUser(req);
  const { url, attempt } = startGoogleSignIn();
  const signed = jwt.sign({ ...attempt, userId: user?.id }, config.jwtSecret, {
    algorithm: 'HS256', audience: COOKIE, expiresIn: ATTEMPT_MINUTES * 60,
  });
  res.cookie(COOKIE, signed, { ...cookieOptions, maxAge: ATTEMPT_MINUTES * 60 * 1000 });
  res.redirect(url);
});

router.get('/callback', async (req, res) => {
  const attempt = readAttempt(req);
  res.clearCookie(COOKIE, cookieOptions);
  const stop = (reason) => res.redirect(`${config.frontendUrl}/${attempt?.userId ? 'settings' : 'login'}?google=${reason}`);

  if (!attempt || req.query.state !== attempt.state) return stop('failed');
  if (req.query.error === 'access_denied') return stop('cancelled');
  if (typeof req.query.code !== 'string' || !req.query.code) return stop('failed');

  let google;
  try {
    google = await finishGoogleSignIn(req.query.code, attempt);
  } catch (err) {
    console.error('Google sign-in failed:', err.message);
    return stop('failed');
  }
  if (!google.emailVerified || !google.email) return stop('unverified');

  const { rows: [known] } = await query('SELECT * FROM users WHERE google_sub = $1', [google.sub]);

  if (attempt.userId) {
    const user = await getSignedInUser(req);
    if (user?.id !== attempt.userId) return stop('failed');
    if (known && known.id !== user.id) return stop('already_used');
    await query('UPDATE users SET google_sub = $1 WHERE id = $2', [google.sub, user.id]);
    return stop('connected');
  }

  let user = known;
  if (!user) {
    // Sign-up does not prove who owns an email, so someone else may have made this account. Its password decides.
    const { rowCount } = await query('SELECT 1 FROM users WHERE lower(email) = $1', [google.email]);
    if (rowCount > 0) return stop('use_password');
    user = await createAccount({ email: google.email, googleSub: google.sub, name: google.name });
  }
  if (user.status !== 'Active') return stop('inactive');

  await query('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1', [user.id]);
  startSession(res, user);
  res.redirect(`${config.frontendUrl}/`);
});

export default router;
