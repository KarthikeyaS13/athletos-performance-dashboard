import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import config from '../config.js';

// https://developers.google.com/identity/openid-connect/openid-connect
const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

const randomValue = () => crypto.randomBytes(32).toString('base64url');

/** Returns Google's sign-in address and the one-time values needed to check the answer. */
export const startGoogleSignIn = () => {
  const attempt = { state: randomValue(), nonce: randomValue(), verifier: randomValue() };
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: config.google.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge: crypto.createHash('sha256').update(attempt.verifier).digest('base64url'),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return { url: url.toString(), attempt };
};

/** Exchanges the one-time code for the person's verified Google identity. Throws when anything does not match. */
export const finishGoogleSignIn = async (code, { nonce, verifier }) => {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({
      code,
      client_id: config.google.clientId,
      client_secret: config.google.clientSecret,
      redirect_uri: config.google.redirectUri,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
  });
  if (!response.ok) throw new Error(`Google answered ${response.status}`);

  // The token comes straight from Google over HTTPS, so its signature needs no separate check.
  const claims = jwt.decode((await response.json()).id_token);
  if (!claims?.sub || !ISSUERS.includes(claims.iss)) throw new Error('unexpected issuer');
  if (claims.aud !== config.google.clientId) throw new Error('token is for another app');
  if (!(claims.exp > Date.now() / 1000)) throw new Error('token has expired');
  if (claims.nonce !== nonce) throw new Error('token does not belong to this attempt');

  return {
    sub: claims.sub,
    email: String(claims.email ?? '').toLowerCase(),
    emailVerified: claims.email_verified === true || claims.email_verified === 'true',
    name: String(claims.name ?? '').slice(0, 100),
  };
};
