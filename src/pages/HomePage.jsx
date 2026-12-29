import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Sparkles, Loader2, RefreshCw } from 'lucide-react';
import { StoryBar } from '../components/story/StoryBar';
import { PostCard } from '../components/post/PostCard';
import { PostCardSkeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { Avatar } from '../components/ui/Avatar';
import { VerifiedBadge } from '../components/ui/VerifiedBadge';
import { Button } from '../components/ui/Button';
import { getHomeFeed } from '../services/postService';
import { getSuggestedProfiles, followUser } from '../services/profileService';
import { useAuthStore } from '../store/useAuthStore';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { toast } from '../store/useToastStore';

const PAGE_SIZE = 8;

export default function HomePage() {
  const { user, profile } = useAuthStore();
  const [mode, setMode] = useState('all'); // 'all' | 'following'
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [followedMap, setFollowedMap] = useState({});

  const fetchFeed = useCallback(
    async (nextPage = 0, replace = false) => {
      if (replace) setLoading(true);
      else setLoadingMore(true);

      try {
        const res = await getHomeFeed({
          viewerId: user?.id,
          page: nextPage,
          pageSize: PAGE_SIZE,
          mode,
        });
        setPosts((prev) => (replace ? res.posts : [...prev, ...res.posts]));
        setHasMore(res.hasMore);
        setPage(nextPage);
      } catch (err) {
        toast.error(err.message || 'Could not load feed');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [user?.id, mode]
  );

  useEffect(() => {
    fetchFeed(0, true);
  }, [fetchFeed]);

  useEffect(() => {
    getSuggestedProfiles(user?.id, 5)
      .then(setSuggestions)
      .catch(() => {});
  }, [user?.id]);

  const sentinelRef = useInfiniteScroll({
    hasMore,
    loading: loading || loadingMore,
    onLoadMore: () => fetchFeed(page + 1, false),
  });

  const handleFollowSuggestion = async (target) => {
    if (!user) return;
    try {
      const res = await followUser(user.id, target);
      setFollowedMap((m) => ({ ...m, [target.id]: res.status }));
      toast.success(
        res.status === 'requested' ? `Requested @${target.username}` : `Following @${target.username}`
      );
    } catch (err) {
      toast.error(err.message || 'Could not follow user');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 md:py-6 flex gap-8 justify-center">
      {/* Main Feed Column */}
      <div className="w-full max-w-[580px] space-y-4">
        <StoryBar />

        {/* Feed mode tabs */}
        <div className="flex items-center justify-between px-1">
          <div className="inline-flex p-1 rounded-2xl bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800">
            <button
              onClick={() => setMode('all')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === 'all'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              For you
            </button>
            <button
              onClick={() => setMode('following')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mode === 'following'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              Following
            </button>
          </div>

          <button
            onClick={() => fetchFeed(0, true)}
            className="p-2 rounded-full text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            title="Refresh feed"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Feed Content */}
        {loading ? (
          <div className="space-y-4">
            <PostCardSkeleton />
            <PostCardSkeleton />
          </div>
        ) : posts.length === 0 ? (
          <div className="bg-white dark:bg-[#0f0f13] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl">
            <EmptyState
              icon={mode === 'following' ? Sparkles : Camera}
              title={mode === 'following' ? 'No posts from followed users yet' : 'Your feed is quiet'}
              description={
                mode === 'following'
                  ? 'Follow creators or switch to For you to discover fresh posts.'
                  : 'Be the first to share a photo or video with the Nexagram community!'
              }
              action={
                <div className="flex gap-2">
                  <Link to="/create">
                    <Button>Create post</Button>
                  </Link>
                  <Link to="/explore">
                    <Button variant="secondary">Explore</Button>
                  </Link>
                </div>
              }
            />
          </div>
        ) : (
          <div className="space-y-5">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onUpdate={(updated) =>
                  setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                }
                onDelete={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
              />
            ))}

            <div ref={sentinelRef} className="py-4 flex justify-center">
              {loadingMore && <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />}
              {!hasMore && posts.length > 0 && (
                <p className="text-xs font-medium text-zinc-400">You&apos;re all caught up!</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Desktop Right Rail: Current User + Suggested Accounts */}
      <aside className="hidden lg:block w-[300px] shrink-0 space-y-6 pt-2 sticky top-6 self-start">
        {profile && (
          <Link
            to={`/profile/${profile.username}`}
            className="flex items-center justify-between gap-3 group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Avatar src={profile.avatar_url} name={profile.full_name || profile.username} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-bold truncate group-hover:underline">{profile.username}</p>
                <p className="text-xs text-zinc-500 truncate">{profile.full_name || 'Nexagram member'}</p>
              </div>
            </div>
            <span className="text-xs font-bold text-sky-500 shrink-0">View</span>
          </Link>
        )}

        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              Suggested for you
            </h3>
            <Link to="/explore" className="text-xs font-semibold hover:underline">
              See all
            </Link>
          </div>

          {suggestions.length === 0 ? (
            <p className="text-xs text-zinc-500">More accounts will appear as Nexagram grows.</p>
          ) : (
            <div className="space-y-3">
              {suggestions.map((s) => {
                const status = followedMap[s.id];
                return (
                  <div key={s.id} className="flex items-center justify-between gap-3">
                    <Link
                      to={`/profile/${s.username}`}
                      className="flex items-center gap-2.5 min-w-0 group"
                    >
                      <Avatar src={s.avatar_url} name={s.full_name || s.username} size="sm" />
                      <div className="min-w-0 leading-tight">
                        <p className="text-sm font-semibold truncate inline-flex items-center gap-1 group-hover:underline">
                          {s.username}
                          {s.is_verified && <VerifiedBadge className="w-3.5 h-3.5" />}
                        </p>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {s.full_name || `${s.followers_count || 0} followers`}
                        </p>
                      </div>
                    </Link>
                    {status ? (
                      <span className="text-xs font-semibold text-zinc-400 shrink-0">
                        {status === 'requested' ? 'Requested' : 'Following'}
                      </span>
                    ) : (
                      <button
                        onClick={() => handleFollowSuggestion(s)}
                        className="text-xs font-bold text-sky-500 hover:text-sky-600 shrink-0 cursor-pointer"
                      >
                        Follow
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <p className="text-[11px] text-zinc-400 leading-relaxed pt-2">
          Nexagram • Built with React, Vite, Supabase &amp; Cloudinary
        </p>
      </aside>
    </div>
  );
}
