import { memo } from 'react';
import { optimizeImageUrl } from '../../lib/cloudinary';
import { getInitials } from '../../utils/format';

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
  '2xl': 'w-28 h-28 md:w-36 md:h-36 text-3xl',
};

const RING_PAD = {
  xs: 'p-[1.5px]',
  sm: 'p-[2px]',
  md: 'p-[2px]',
  lg: 'p-[2.5px]',
  xl: 'p-[3px]',
  '2xl': 'p-[3px]',
};

export const Avatar = memo(function Avatar({
  src,
  alt = '',
  name = '',
  size = 'md',
  ring = null, // 'unseen' | 'seen' | null
  online = false,
  className = '',
}) {
  const sizeClass = SIZE_MAP[size] || SIZE_MAP.md;
  const optimized = src ? optimizeImageUrl(src, { width: 240, height: 240, crop: 'fill' }) : null;

  const avatarInner = (
    <div
      className={`relative rounded-full overflow-hidden flex items-center justify-center shrink-0 bg-gradient-to-br from-zinc-200 to-zinc-300 dark:from-zinc-800 dark:to-zinc-700 text-zinc-700 dark:text-zinc-200 font-semibold select-none ${sizeClass} ${ring ? 'ring-2 ring-white dark:ring-[#09090b]' : ''}`}
    >
      {optimized ? (
        <img
          src={optimized}
          alt={alt || name}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{getInitials(name || alt)}</span>
      )}
    </div>
  );

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {ring ? (
        <div
          className={`rounded-full ${RING_PAD[size] || 'p-[2px]'} ${
            ring === 'unseen' ? 'story-ring' : 'story-ring-seen'
          }`}
        >
          {avatarInner}
        </div>
      ) : (
        avatarInner
      )}
      {online && (
        <span
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#09090b]"
          aria-label="Online"
        />
      )}
    </div>
  );
});
