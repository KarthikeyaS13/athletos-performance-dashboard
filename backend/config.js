import dotenv from 'dotenv';

const MIN_SECRET_LENGTH = 32;
// Values that have appeared in this repository. They are public, so they can never be used.
const PUBLISHED_SECRETS = ['super_secret_jwt_key_athleteos_2026', 'your_jwt_secret_key_here'];

const DEV_FRONTEND_URL = 'http://localhost:5173';

export const loadConfig = (env) => {
  const jwtSecret = env.JWT_SECRET || '';
  if (jwtSecret.length < MIN_SECRET_LENGTH || PUBLISHED_SECRETS.includes(jwtSecret)) {
    throw new Error(
      `JWT_SECRET must be a private random value of at least ${MIN_SECRET_LENGTH} characters. ` +
      'Generate one with: openssl rand -hex 32'
    );
  }
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required.');
  }

  const isProduction = env.NODE_ENV === 'production';
  if (isProduction && !env.FRONTEND_URL) {
    throw new Error('FRONTEND_URL is required in production. Password reset links point to it.');
  }

  const frontendUrl = (env.FRONTEND_URL || DEV_FRONTEND_URL).replace(/\/+$/, '');
  const extraOrigins = (env.ADDITIONAL_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean);

  return {
    jwtSecret,
    databaseUrl: env.DATABASE_URL,
    isProduction,
    port: env.PORT || 3000,
    frontendUrl,
    // The only sites whose pages may call this API.
    allowedOrigins: [frontendUrl, ...extraOrigins, ...(isProduction ? [] : [DEV_FRONTEND_URL])],
    databaseSsl: isProduction && { rejectUnauthorized: env.DATABASE_SSL_VERIFY !== 'false' },
    trustProxyHops: Number(env.TRUST_PROXY_HOPS ?? 1),
    strava: {
      available: /^\d+$/.test(env.STRAVA_CLIENT_ID ?? '') && Boolean(env.STRAVA_CLIENT_SECRET),
      clientId: env.STRAVA_CLIENT_ID,
      clientSecret: env.STRAVA_CLIENT_SECRET,
      redirectUri: env.STRAVA_REDIRECT_URI || `${frontendUrl}/strava/callback`,
      // Strava moves its API to a new address by June 1, 2027. Change this setting when it does.
      apiUrl: env.STRAVA_API_URL || 'https://www.strava.com/api/v3',
    },
    google: {
      available: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      redirectUri: `${frontendUrl}/api/auth/google/callback`,
    },
    edamamAppId: env.EDAMAM_APP_ID,
    edamamAppKey: env.EDAMAM_APP_KEY,
    resendApiKey: env.RESEND_API_KEY,
    mailFrom: env.MAIL_FROM,
  };
};

// Tests bring their own settings and must never pick up a real database or key.
if (process.env.NODE_ENV !== 'test') dotenv.config({ quiet: true });

export default loadConfig(process.env);
