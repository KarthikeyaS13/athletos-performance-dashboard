// Remembers only that someone was signed in here, so the landing page can show at once for everyone else.
// It grants nothing: the server decides who is signed in.
const KEY = 'athleteos_was_signed_in';

export const wasSignedIn = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

export const rememberSignedIn = (signedIn) => {
  try {
    if (signedIn) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Storage can be blocked; the landing page then shows for a moment first
  }
};
