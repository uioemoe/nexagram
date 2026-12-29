import { BadgeCheck } from 'lucide-react';

export function VerifiedBadge({ className = 'w-4 h-4' }) {
  return (
    <BadgeCheck
      className={`inline-block text-sky-500 shrink-0 ${className}`}
      aria-label="Verified"
    />
  );
}
