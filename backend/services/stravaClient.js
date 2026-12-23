import config from '../config.js';

const OAUTH_URL = 'https://www.strava.com/oauth';
const PAGE_SIZE = 200;
const MAX_PAGES = 20;

export class StravaError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const send = async (url, options) => {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
  } catch (err) {
    throw new StravaError(`Could not reach Strava: ${err.message}`, 0);
  }
  if (!response.ok) throw new StravaError(`Strava returned ${response.status}`, response.status);
  return response;
};

const requestToken = async (params) => {
  const response = await send(`${OAUTH_URL}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: config.strava.clientId, client_secret: config.strava.clientSecret, ...params }),
  });
  return response.json();
};

export const buildAuthorizeUrl = (state) => {
  const url = new URL(`${OAUTH_URL}/authorize`);
  url.search = new URLSearchParams({
    client_id: config.strava.clientId,
    redirect_uri: config.strava.redirectUri,
    response_type: 'code',
    approval_prompt: 'auto',
    scope: 'read,activity:read_all',
    state,
  });
  return url.toString();
};

export const exchangeCode = (code) => requestToken({ code, grant_type: 'authorization_code' });
export const refreshTokens = (refreshToken) => requestToken({ refresh_token: refreshToken, grant_type: 'refresh_token' });

/** Ends the app's access. Revoking either token also ends the other. */
export const revokeToken = (token) =>
  send(`${OAUTH_URL}/revoke`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.strava.clientId}:${config.strava.clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ token }),
  });

export const fetchActivitiesSince = async (accessToken, since) => {
  const activities = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const params = new URLSearchParams({ after: Math.floor(since.getTime() / 1000), per_page: PAGE_SIZE, page });
    const response = await send(`${config.strava.apiUrl}/athlete/activities?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const batch = await response.json();
    activities.push(...batch);
    if (batch.length < PAGE_SIZE) return activities;
  }
  throw new StravaError('Too many activities to import at once', 0);
};
