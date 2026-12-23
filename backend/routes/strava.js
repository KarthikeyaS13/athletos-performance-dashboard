import crypto from 'node:crypto';
import express from 'express';
import { requireAuth } from '../authMiddleware.js';
import config from '../config.js';
import { query } from '../db.js';
import { StravaError, buildAuthorizeUrl, exchangeCode, revokeToken } from '../services/stravaClient.js';
import { connectAthlete, disconnectAthlete, syncAthlete } from '../services/stravaSync.js';

const router = express.Router();
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');

const handleStravaErrors = (handler) => async (req, res) => {
  try {
    await handler(req, res);
  } catch (err) {
    if (!(err instanceof StravaError)) throw err;
    console.error(err.message);
    res.status(502).json({
      error: err.status === 429 ? 'Strava is busy right now. Please try again in 15 minutes.' : 'Strava did not respond as expected. Please try again.',
    });
  }
};

const requireStrava = (req, res, next) =>
  config.strava.available ? next() : res.status(503).json({ error: 'Strava is not available right now.' });

router.get('/status', requireAuth, async (req, res) => {
  const { rows: [row] } = await query(
    'SELECT athlete_name, profile_picture, last_sync FROM strava_tokens WHERE user_id = $1',
    [req.user.id]
  );
  res.json({
    available: config.strava.available,
    connected: Boolean(row),
    athlete: row ? { name: row.athlete_name, profilePicture: row.profile_picture, lastSync: row.last_sync } : null,
  });
});

router.post('/authorize', requireAuth, requireStrava, async (req, res) => {
  const state = crypto.randomBytes(32).toString('base64url');
  await query('DELETE FROM strava_oauth_states WHERE expires_at < now()');
  await query(
    "INSERT INTO strava_oauth_states (state_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '10 minutes')",
    [hash(state), req.user.id]
  );
  res.json({ url: buildAuthorizeUrl(state) });
});

router.post('/connect', requireAuth, requireStrava, handleStravaErrors(async (req, res) => {
  const { code, state } = req.body;
  const { rowCount } = await query(
    'DELETE FROM strava_oauth_states WHERE state_hash = $1 AND user_id = $2 AND expires_at > now()',
    [hash(String(state ?? '')), req.user.id]
  );
  if (!rowCount || typeof code !== 'string') {
    return res.status(400).json({ error: 'This Strava link has expired. Please start again from Settings.' });
  }

  const tokens = await exchangeCode(code);
  const scopes = (tokens.scope ?? String(req.body.scope ?? '')).split(/[\s,]+/);
  if (!scopes.includes('activity:read') && !scopes.includes('activity:read_all')) {
    await revokeToken(tokens.refresh_token).catch((err) => console.error('Strava revoke failed:', err.message));
    return res.status(400).json({
      error: 'AthleteOS needs permission to view your activities. Connect again and leave that box ticked.',
    });
  }
  await connectAthlete(req.user.id, tokens);
  res.json({ connected: true });
}));

router.post('/disconnect', requireAuth, async (req, res) => {
  res.json({ connected: false, revoked: await disconnectAthlete(req.user.id) });
});

router.post('/sync', requireAuth, requireStrava, handleStravaErrors(async (req, res) => {
  const result = await syncAthlete(req.user.id);
  if (!result.connected) {
    return res.status(409).json({
      error: result.accessRemoved
        ? 'Strava access has ended, so imported workouts were removed. Connect Strava again to bring them back.'
        : 'Strava is not connected.',
    });
  }
  res.json(result);
}));

export default router;
