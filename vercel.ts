import type { VercelConfig } from '@vercel/config/v1';

// The browser only ever talks to this site. Vercel passes /api calls on to the backend,
// which keeps the session cookie first-party.
const backendApi = 'https://athletos-performance-dashboard.onrender.com/api';

export const config: VercelConfig = {
  headers: [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
      ],
    },
    // File names in /assets change with their content
    { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  ],
  rewrites: [
    { source: '/api/:path*', destination: `${backendApi}/:path*` },
    { source: '/((?!assets/|.*\\.[a-zA-Z0-9]+$).*)', destination: '/index.html' },
  ],
};
