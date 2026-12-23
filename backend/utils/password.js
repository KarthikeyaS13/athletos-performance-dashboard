const MIN_LENGTH = 8;
const MAX_BYTES = 72; // bcrypt ignores everything after this

export const getPasswordError = (password) => {
  if (typeof password !== 'string' || password.length < MIN_LENGTH) {
    return `Password must be at least ${MIN_LENGTH} characters.`;
  }
  if (Buffer.byteLength(password) > MAX_BYTES) return 'Password is too long.';
  return null;
};
