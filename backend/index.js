import app from './app.js';
import config from './config.js';
import runMigrations from './migrate.js';
import { purgeExpiredStravaData } from './services/stravaSync.js';

const HOUR = 60 * 60 * 1000;
const purge = () => purgeExpiredStravaData().catch((err) => console.error('Strava clean-up failed:', err));

try {
  await runMigrations();
  await purge();
  setInterval(purge, HOUR).unref();
  app.listen(config.port, (err) => {
    if (err) throw err; // for example, the port is already in use
    console.log(`Server is running on port ${config.port}`);
  });
} catch (err) {
  console.error('Failed to run migrations or start server:', err);
  process.exit(1);
}
