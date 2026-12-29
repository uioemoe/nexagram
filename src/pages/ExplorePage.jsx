import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Hash,
  X,
  TrendingUp,
  Layers,
  Play,
  Heart,
  Clock,
  Loader2,
  Compass,
} from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { VerifiedBadge } from '../components/ui/VerifiedBadge';
import { GridSkeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { useDebounce } from '../hooks/useDebounce';
import {
  searchUsers,
  searchHashtags,
  searchPostsByCaption,
  getTrendingHashtags,
  getRecentSearches,
  saveRecentSearch,
  deleteRecentSearch,
  clearRecentSearches,
} from '../services/searchService';
import { getExplorePosts, getPostsByHashtag } from '../services/postService';
import { getReelsFeed } from '../services/reelService';
import { getSuggestedProfiles } from '../services/profileService';
import { optimizeImageUrl, getVideoThumbnailUrl } from '../lib/cloudinary';
import { useAuthStore } from '../store/useAuthStore';
import { formatCount } from '../utils/format';

export default function ExplorePage() {
  const user = useAuthStore((s) => s.user);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTag = searchParams.get('tag') || '';

  const [query, setQuery] = useState(activeTag ? `#${activeTag}` : '');
  const debouncedQuery = useDebounce(query, 300);

  const [searching, setSearching] = useState(false);
  const [userResults, setUserResults] = useState([]);
  const [tagResults, setTagResults] = useState([]);
  const [postResults, setPostResults] = useState([]);

  const [trending, setTrending] = useState([]);
  const [recent, setRecent] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [exploreTab, setExploreTab] = useState('posts'); // 'posts' | 'reels'
  const [explorePosts, setExplorePosts] = useState([]);
  const [exploreReels, setExploreReels] = useState([]);
  const [loadingExplore, setLoadingExplore] = useState(true);

  useEffect(() => {
    getTrendingHashtags(10).then(setTrending).catch(() => {});
    getSuggestedProfiles(user?.id, 6).then(setSuggested).catch(() => {});
    if (user?.id) {
      getRecentSearches(user.id).then(setRecent).catch(() => {});
    }
  }, [user?.id]);

  const loadExplore = useCallback(async () => {
    setLoadingExplore(true);
    try {
      if (activeTag) {
        const posts = await getPostsByHashtag(activeTag, user?.id);
        setExplorePosts(posts);
        setExploreTab('posts');
      } else if (exploreTab === 'reels') {
        const { reels } = await getReelsFeed({ viewerId: user?.id, page: 0, pageSize: 18 });
        setExploreReels(reels);
      } else {
        const { posts } = await getExplorePosts({ viewerId: user?.id, page: 0, pageSize: 24 });
        setExplorePosts(posts);
      }
    } finally {
      setLoadingExplore(false);
    }
  }, [activeTag, exploreTab, user?.id]);

  useEffect(() => {
    loadExplore();
  }, [loadExplore]);

  // Run debounced search
  useEffect(() => {
    const q = debouncedQuery.trim();
    if (!q || (activeTag && q === `#${activeTag}`)) {
      setUserResults([]);
      setTagResults([]);
      setPostResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    Promise.all([searchUsers(q), searchHashtags(q), searchPostsByCaption(q)])
      .then(([users, tags, posts]) => {
        if (cancelled) return;
        setUserResults(users);
        setTagResults(tags);
        setPostResults(posts);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, activeTag]);

  const handleSelectUser = (u) => {
    if (user?.id) {
      saveRecentSearch({ userId: user.id, query: u.username, searchedUserId: u.id }).catch(() => {});
    }
  };

  const handleSelectTag = (tagName) => {
    setQuery(`#${tagName}`);
    setSearchParams({ tag: tagName });
    if (user?.id) {
      saveRecentSearch({ userId: user.id, query: `#${tagName}`, hashtag: tagName }).catch(() => {});
    }
  };

  const clearSearch = () => {
    setQuery('');
    setSearchParams({});
  };

  const isSearchMode = Boolean(query.trim()) && !(activeTag && query.trim() === `#${activeTag}`);

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 md:py-6 space-y-6">
      {/* Search Bar */}
      <div className="relative">
        <Search className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (activeTag) setSearchParams({});
          }}
          placeholder="Search users, #hashtags, or posts…"
          className="w-full pl-12 pr-10 py-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40 shadow-sm"
        />
        {query && (
          <button
            onClick={clearSearch}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Live Search Results */}
      {isSearchMode ? (
        <div className="space-y-6">
          {searching ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
            </div>
          ) : (
            <>
              {userResults.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">Accounts</h2>
                  <div className="bg-white dark:bg-[#0f0f13] border border-zinc-200 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800/80">
                    {userResults.map((u) => (
                      <Link
                        key={u.id}
                        to={`/profile/${u.username}`}
                        onClick={() => handleSelectUser(u)}
                        className="flex items-center gap-3 p-3.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
                      >
                        <Avatar src={u.avatar_url} name={u.full_name || u.username} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-bold flex items-center gap-1">
                            {u.username}
                            {u.is_verified && <VerifiedBadge className="w-3.5 h-3.5" />}
                          </p>
                          <p className="text-xs text-zinc-500 truncate">
                            {u.full_name || `${formatCount(u.followers_count)} followers`}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {tagResults.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">Hashtags</h2>
                  <div className="flex flex-wrap gap-2">
                    {tagResults.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => handleSelectTag(t.name)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-fuchsia-500 text-sm font-semibold cursor-pointer"
                      >
                        <Hash className="w-3.5 h-3.5 text-fuchsia-500" />
                        {t.name}
                        <span className="text-xs text-zinc-400 font-normal">
                          {formatCount(t.posts_count)}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {postResults.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">Posts</h2>
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                    {postResults.map((p) => {
                      const first = p.media?.[0];
                      const src =
                        first?.media_type === 'video'
                          ? getVideoThumbnailUrl(first.media_url, first.thumbnail_url)
                          : optimizeImageUrl(first?.media_url, { width: 480, height: 480, crop: 'fill' });
                      return (
                        <Link
                          key={p.id}
                          to={`/post/${p.id}`}
                          className="relative aspect-square rounded-lg sm:rounded-xl overflow-hidden bg-zinc-200 dark:bg-zinc-900"
                        >
                          {src && <img src={src} alt={p.caption || 'Post'} loading="lazy" className="w-full h-full object-cover" />}
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}

              {userResults.length === 0 && tagResults.length === 0 && postResults.length === 0 && (
                <EmptyState
                  icon={Search}
                  title="No results found"
                  description={`We couldn't find anything matching "${query}".`}
                />
              )}
            </>
          )}
        </div>
      ) : (
        <>
          {/* Recent Searches */}
          {!activeTag && recent.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Recent
                </h2>
                <button
                  onClick={async () => {
                    await clearRecentSearches(user.id);
                    setRecent([]);
                  }}
                  className="text-xs font-semibold text-sky-500 hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recent.map((r) => (
                  <div
                    key={r.id}
                    className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium"
                  >
                    {r.user ? (
                      <Link to={`/profile/${r.user.username}`} className="hover:underline">
                        @{r.user.username}
                      </Link>
                    ) : r.hashtag ? (
                      <button onClick={() => handleSelectTag(r.hashtag)} className="hover:underline cursor-pointer">
                        #{r.hashtag}
                      </button>
                    ) : (
                      <span>{r.query}</span>
                    )}
                    <button
                      onClick={async () => {
                        await deleteRecentSearch(r.id);
                        setRecent((prev) => prev.filter((x) => x.id !== r.id));
                      }}
                      className="p-0.5 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Trending Hashtags */}
          {trending.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 inline-flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-fuchsia-500" />
                Trending hashtags
              </h2>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {trending.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => handleSelectTag(t.name)}
                    className={`shrink-0 px-3.5 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                      activeTag === t.name
                        ? 'nexa-gradient text-white border-transparent'
                        : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-fuchsia-500'
                    }`}
                  >
                    #{t.name}
                    <span className="ml-1.5 opacity-70 font-normal">
                      {formatCount(t.posts_count)}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Suggested Accounts strip */}
          {!activeTag && suggested.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Suggested accounts
              </h2>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {suggested.map((s) => (
                  <Link
                    key={s.id}
                    to={`/profile/${s.username}`}
                    className="shrink-0 w-36 p-3.5 rounded-2xl bg-white dark:bg-[#0f0f13] border border-zinc-200 dark:border-zinc-800 flex flex-col items-center text-center gap-2 hover:border-fuchsia-500/50 transition-colors"
                  >
                    <Avatar src={s.avatar_url} name={s.full_name || s.username} size="lg" />
                    <div className="w-full min-w-0">
                      <p className="text-xs font-bold truncate">{s.username}</p>
                      <p className="text-[11px] text-zinc-500 truncate">{s.full_name || 'Creator'}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Active Hashtag header or Explore tabs */}
          <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2.5">
            {activeTag ? (
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold">#{activeTag}</span>
                <button
                  onClick={clearSearch}
                  className="text-xs font-semibold text-sky-500 hover:underline cursor-pointer"
                >
                  Clear filter
                </button>
              </div>
            ) : (
              <div className="flex gap-5">
                <button
                  onClick={() => setExploreTab('posts')}
                  className={`text-sm font-bold pb-1 border-b-2 transition-colors cursor-pointer ${
                    exploreTab === 'posts'
                      ? 'border-zinc-900 dark:border-white text-zinc-900 dark:text-white'
                      : 'border-transparent text-zinc-400'
                  }`}
                >
                  Top Posts
                </button>
                <button
                  onClick={() => setExploreTab('reels')}
                  className={`text-sm font-bold pb-1 border-b-2 transition-colors cursor-pointer ${
                    exploreTab === 'reels'
                      ? 'border-zinc-900 dark:border-white text-zinc-900 dark:text-white'
                      : 'border-transparent text-zinc-400'
                  }`}
                >
                  Reels
                </button>
              </div>
            )}
          </div>

          {/* Grid */}
          {loadingExplore ? (
            <GridSkeleton count={9} />
          ) : exploreTab === 'reels' ? (
            exploreReels.length === 0 ? (
              <EmptyState icon={Play} title="No reels yet" description="Be the first to upload a vertical Reel!" />
            ) : (
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                {exploreReels.map((r) => {
                  const thumb = getVideoThumbnailUrl(r.video_url, r.thumbnail_url);
                  return (
                    <Link
                      key={r.id}
                      to={`/reels?id=${r.id}`}
                      className="relative aspect-[9/14] rounded-xl overflow-hidden bg-zinc-900 group"
                    >
                      {thumb && (
                        <img
                          src={thumb}
                          alt={r.caption || 'Reel'}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute bottom-2 left-2 flex items-center gap-1 text-white text-xs font-bold drop-shadow">
                        <Play className="w-3.5 h-3.5 fill-white" />
                        {formatCount(r.views_count)}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )
          ) : explorePosts.length === 0 ? (
            <EmptyState
              icon={Compass}
              title={activeTag ? `No posts with #${activeTag}` : 'Nothing to explore yet'}
              description="Share posts with hashtags to populate Explore!"
            />
          ) : (
            <div className="grid grid-cols-3 gap-1 sm:gap-2.5">
              {explorePosts.map((p) => {
                const first = p.media?.[0];
                const src =
                  first?.media_type === 'video'
                    ? getVideoThumbnailUrl(first.media_url, first.thumbnail_url)
                    : optimizeImageUrl(first?.media_url, { width: 540, height: 540, crop: 'fill' });
                return (
                  <Link
                    key={p.id}
                    to={`/post/${p.id}`}
                    className="relative aspect-square rounded-md sm:rounded-xl overflow-hidden bg-zinc-200 dark:bg-zinc-900 group"
                  >
                    {src && (
                      <img
                        src={src}
                        alt={p.caption || 'Explore post'}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    {p.media?.length > 1 && (
                      <Layers className="w-4 h-4 text-white drop-shadow absolute top-2 right-2" />
                    )}
                    {first?.media_type === 'video' && (
                      <Play className="w-4 h-4 text-white fill-white drop-shadow absolute top-2 right-2" />
                    )}
                    <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-sm font-bold">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-4 h-4 fill-white" />
                        {formatCount(p.likes_count)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
