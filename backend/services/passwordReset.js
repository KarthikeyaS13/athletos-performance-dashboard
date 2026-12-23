import crypto from 'node:crypto';
import config from '../config.js';
import { query, withTransaction } from '../db.js';
import { sendMail } from './mailer.js';

const MAX_EMAILS_PER_HOUR = 3;
const LIFETIME_MINUTES = 30;

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export const requestPasswordReset = async (email) => {
  const { rows: users } = await query('SELECT id, email FROM users WHERE lower(email) = lower($1) AND NOT is_demo', [email]);

  for (const user of users) {
    const { rows: [recent] } = await query(
      `SELECT COUNT(*)::int AS count FROM password_reset_tokens
       WHERE user_id = $1 AND created_at > now() - interval '1 hour'`,
      [user.id]
    );
    if (recent.count >= MAX_EMAILS_PER_HOUR) continue;

    const token = crypto.randomBytes(32).toString('base64url');
    await query(
      `INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)
       VALUES ($1, $2, now() + make_interval(mins => $3))`,
      [hashToken(token), user.id, LIFETIME_MINUTES]
    );
    // The token sits after "#" so browsers never send it to servers or other sites.
    await sendMail({
      to: user.email,
      subject: 'Reset your AthleteOS password',
      text:
        `Someone asked to reset the password for your AthleteOS account.\n\n` +
        `Choose a new password here:\n${config.frontendUrl}/reset-password#token=${token}\n\n` +
        `The link works once and expires in ${LIFETIME_MINUTES} minutes. ` +
        `If this wasn't you, ignore this email and your password stays the same.`,
    });
  }
};

/** Returns false when the token is unknown, expired or already used. */
export const consumePasswordReset = (token, passwordHash) =>
  withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE password_reset_tokens SET used_at = now()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
       RETURNING user_id`,
      [hashToken(token)]
    );
    if (rows.length === 0) return false;

    const userId = rows[0].user_id;
    await client.query(
      'UPDATE users SET password_hash = $1, token_version = token_version + 1 WHERE id = $2',
      [passwordHash, userId]
    );
    await client.query(
      'UPDATE password_reset_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL',
      [userId]
    );
    return true;
  });
