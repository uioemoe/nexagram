import { formatDistanceToNowStrict, format, isToday, isYesterday } from 'date-fns';

export function formatCount(num = 0) {
  const n = Number(num) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1)}K`;
  return String(n);
}

export function timeAgo(dateInput, { addSuffix = false } = {}) {
  if (!dateInput) return '';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';
  const distance = formatDistanceToNowStrict(date, { addSuffix });
  if (addSuffix) return distance;
  return distance
    .replace(' seconds', 's')
    .replace(' second', 's')
    .replace(' minutes', 'm')
    .replace(' minute', 'm')
    .replace(' hours', 'h')
    .replace(' hour', 'h')
    .replace(' days', 'd')
    .replace(' day', 'd')
    .replace(' months', 'mo')
    .replace(' month', 'mo')
    .replace(' years', 'y')
    .replace(' year', 'y');
}

export function formatMessageTime(dateInput) {
  if (!dateInput) return '';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';
  if (isToday(date)) return format(date, 'p');
  if (isYesterday(date)) return `Yesterday ${format(date, 'p')}`;
  return format(date, 'MMM d, p');
}

export function extractHashtags(text = '') {
  const matches = text.match(/#([a-zA-Z0-9_]{1,60})/g) || [];
  return [...new Set(matches.map((tag) => tag.slice(1).toLowerCase()))];
}

export function extractMentions(text = '') {
  const matches = text.match(/@([a-zA-Z0-9._]{3,30})/g) || [];
  return [...new Set(matches.map((m) => m.slice(1).toLowerCase()))];
}

export function isUserOnline(lastSeenAt) {
  if (!lastSeenAt) return false;
  const diffMs = Date.now() - new Date(lastSeenAt).getTime();
  return diffMs < 5 * 60 * 1000; // 5 minutes
}

export function getInitials(name = '') {
  const clean = name.trim();
  if (!clean) return 'N';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
