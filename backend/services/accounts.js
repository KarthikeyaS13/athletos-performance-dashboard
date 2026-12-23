import { withTransaction } from '../db.js';
import { DEFAULT_SETTINGS } from '../defaultSettings.js';

/** Creates a person with their default settings. Either a password or a Google ID lets them back in. */
export const createAccount = ({ email, passwordHash = null, googleSub = null, name = '' }) =>
  withTransaction(async (client) => {
    const { rows: [user] } = await client.query(
      'INSERT INTO users (email, password_hash, google_sub) VALUES ($1, $2, $3) RETURNING *',
      [email, passwordHash, googleSub]
    );
    const { profile, targets, equipment, preferences } = DEFAULT_SETTINGS;
    await client.query(
      'INSERT INTO settings (owner_id, profile, targets, equipment, preferences) VALUES ($1, $2, $3, $4, $5)',
      [user.id, { ...profile, name }, targets, equipment, preferences]
    );
    return user;
  });
