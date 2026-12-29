export const USERNAME_REGEX = /^[a-z0-9._]{3,30}$/;

export function validateUsername(value) {
  const v = (value || '').trim().toLowerCase();
  if (!v) return 'Username is required.';
  if (v.length < 3 || v.length > 30) return 'Username must be 3–30 characters.';
  if (!USERNAME_REGEX.test(v)) {
    return 'Use only lowercase letters, numbers, dots, and underscores.';
  }
  return null;
}

export function validateEmail(value) {
  const v = (value || '').trim();
  if (!v) return 'Email is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid email address.';
  return null;
}

export function validatePassword(value) {
  if (!value) return 'Password is required.';
  if (value.length < 8) return 'Password must be at least 8 characters.';
  return null;
}

export function normalizeWebsiteUrl(raw = '') {
  const v = raw.trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  return `https://${v}`;
}
