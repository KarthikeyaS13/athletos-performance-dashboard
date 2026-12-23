// A normal link, not a script: the server starts the sign-in, so no Google code runs on our pages.
export const GoogleButton = ({ children = 'Continue with Google' }) => (
  <a
    href="/api/auth/google"
    className="flex w-full min-h-11 items-center justify-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 font-semibold text-ink transition-colors hover:bg-raised"
  >
    <img src="/google-g.svg" alt="" width="18" height="18" />
    {children}
  </a>
);
