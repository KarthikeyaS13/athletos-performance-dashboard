import type { VercelConfig } from '@vercel/config/v1';

// The browser only ever talks to this site. Vercel passes /api calls on to the backend,
// which keeps the session cookie first-party. VITE_API_URL is the older name for this setting.
const backendApi = (process.env.BACKEND_API_URL ?? process.env.VITE_API_URL)?.replace(/\/+$/, '');
if (!backendApi) {
  throw new Error('Set BACKEND_API_URL to the backend address, for example https://my-backend.onrender.com/api');
}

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
