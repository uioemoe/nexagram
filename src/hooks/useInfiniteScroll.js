import { useEffect, useRef } from 'react';

/**
 * Triggers `onLoadMore` when the sentinel element scrolls close to the viewport.
 */
export function useInfiniteScroll({ hasMore, loading, onLoadMore, rootMargin = '320px' }) {
  const sentinelRef = useRef(null);

  useEffect(() => {
    if (!hasMore || loading) return undefined;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading, onLoadMore, rootMargin]);

  return sentinelRef;
}
