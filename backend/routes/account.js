import bcrypt from 'bcryptjs';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../authMiddleware.js';
import { query } from '../db.js';
import { exportAccount } from '../services/account.js';
import { disconnectAthlete } from '../services/stravaSync.js';
import { endSession, readSession } from '../session.js';
import { formatDate } from '../utils/dates.js';

const router = express.Router();
router.use(requireAuth);

const MAX_NAME_LENGTH = 30;
const UNIQUE_VIOLATION = '23505';

const deleteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again in 15 minutes.' },
});

const toPrivacy = (row) => ({ showOnLeaderboard: row.show_on_leaderboard, displayName: row.display_name ?? '' });

const getNameError = (name) => {
  if (!name) return 'Choose the name other athletes will see.';
  if (name.length > MAX_NAME_LENGTH) return `Use at most ${MAX_NAME_LENGTH} characters.`;
  if (name.includes('@')) return 'Choose a name that is not an email address.';
  return null;
};

router.get('/privacy', async (req, res) => {
  const { rows } = await query('SELECT show_on_leaderboard, display_name FROM users WHERE id = $1', [req.user.id]);
  res.json(toPrivacy(rows[0]));
});

router.put('/privacy', async (req, res) => {
  const showOnLeaderboard = req.body.showOnLeaderboard === true;
  const displayName = typeof req.body.displayName === 'string' ? req.body.displayName.trim().replace(/\s+/g, ' ') : '';
  const nameError = showOnLeaderboard || displayName ? getNameError(displayName) : null;
  if (nameError) return res.status(400).json({ error: nameError });

  try {
    const { rows } = await query(
      'UPDATE users SET show_on_leaderboard = $1, display_name = $2 WHERE id = $3 RETURNING show_on_leaderboard, display_name',
      [showOnLeaderboard, displayName || null, req.user.id]
    );
    res.json(toPrivacy(rows[0]));
  } catch (err) {
    if (err.code !== UNIQUE_VIOLATION) throw err;
    res.status(409).json({ error: 'Another athlete already uses this name.' });
  }
});

router.get('/export', async (req, res) => {
  res.attachment(`athleteos-export-${formatDate(new Date())}.json`).json(await exportAccount(req.user.id));
});

router.get('/sign-in', async (req, res) => {
  const { rows: [user] } = await query('SELECT password_hash, google_sub FROM users WHERE id = $1', [req.user.id]);
  res.json({ hasPassword: Boolean(user.password_hash), google: Boolean(user.google_sub) });
});

const FRESH_SECONDS = 10 * 60;
const signedInRecently = (req) => Date.now() / 1000 - readSession(req).iat < FRESH_SECONDS;

// People without a password prove themselves by having just signed in with Google.
// The password is asked for again, so an unlocked computer is not enough to delete someone's account.
router.post('/delete', deleteLimiter, async (req, res) => {
  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  const passwordHash = rows[0].password_hash;
  if (!passwordHash && !signedInRecently(req)) {
    return res.status(400).json({ error: 'For safety, sign out, sign in with Google again, then delete your account.' });
  }
  if (passwordHash && !(await bcrypt.compare(String(req.body.password ?? ''), passwordHash))) {
    return res.status(400).json({ error: 'That password is not correct.' });
  }

  const stravaRevoked = await disconnectAthlete(req.user.id);
  await query('DELETE FROM users WHERE id = $1', [req.user.id]); // all other tables follow
  endSession(res);
  res.json({ deleted: true, stravaRevoked });
});

export default router;
