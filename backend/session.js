import jwt from 'jsonwebtoken';
import config from './config.js';

const COOKIE_NAME = 'athleteos_session';
const LIFETIME_SECONDS = 7 * 24 * 60 * 60;

const cookieOptions = {
  httpOnly: true, // scripts on the page cannot read it
  secure: config.isProduction,
  sameSite: 'lax',
  path: '/api',
};

export const startSession = (res, user, lifetimeSeconds = LIFETIME_SECONDS) => {
  const token = jwt.sign({ id: user.id, version: user.token_version }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: lifetimeSeconds,
  });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: lifetimeSeconds * 1000 });
};

export const endSession = (res) => res.clearCookie(COOKIE_NAME, cookieOptions);

/** Returns the signed session contents, or null when there is no valid session. */
export const readSession = (req) => {
  const token = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1);
  if (!token) return null;

  try {
    return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
};
