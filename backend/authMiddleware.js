import { query } from './db.js';
import { readSession } from './session.js';

const refuseDemo = (res) =>
  res.status(403).json({ demo: true, error: 'This is a read-only demo, so nothing was changed. Create a free account to use this.' });

export const requireAuth = async (req, res, next) => {
  const session = readSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Please sign in.' });
  }

  // Role and status come from the database, so changes apply at once.
  const { rows } = await query('SELECT id, email, role, status, token_version, is_demo FROM users WHERE id = $1', [session.id]);
  const user = rows[0];
  if (!user || user.token_version !== session.version) {
    return res.status(401).json({ error: 'Your session has ended. Please sign in again.' });
  }
  if (user.status !== 'Active') {
    return res.status(403).json({ error: 'This account has been deactivated.' });
  }

  req.user = { id: user.id, email: user.email, role: user.role, status: user.status, isDemo: user.is_demo };
  // Every visitor shares the demo, so it is read-only here and not just in the page.
  if (user.is_demo && !['GET', 'HEAD'].includes(req.method)) return refuseDemo(res);
  next();
};

/** For reads that cost something, such as calls to a paid service. */
export const refuseInDemo = (req, res, next) => (req.user.isDemo ? refuseDemo(res) : next());

export const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'Admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
};
