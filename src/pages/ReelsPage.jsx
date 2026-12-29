import { useEffect, useState, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  Volume2,
  VolumeX,
  Music2,
  Play,
  Film,
  Loader2,
  Trash2,
} from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { VerifiedBadge } from '../components/ui/VerifiedBadge';
import { RichText } from '../components/ui/RichText';
import { CommentsModal } from '../components/post/CommentsModal';
import { Button } from '../components/ui/Button';
import {
  getReelsFeed,
  toggleReelLike,
  toggleReelSave,
  recordReelView,
  deleteReel,
} from '../services/reelService';
import { followUser, unfollowUser } from '../services/profileService';
import { optimizeVideoUrl, getVideoThumbnailUrl } from '../lib/cloudinary';
import { useAuthStore } from '../store/useAuthStore';
import { toast } from '../store/useToastStore';
import { formatCount } from '../utils/format';

function ReelItem({ reel, isActive, muted, onToggleMute, onDeleted }) {
  const user = useAuthStore((s) => s.user);
  const videoRef = useRef(null);
  const viewedRef = useRef(false);

  const [paused, setPaused] = useState(false);
  const [liked, setLiked] = useState(Boolean(reel.is_liked));
  const [likesCount, setLikesCount] = useState(reel.likes_count || 0);
  const [saved, setSaved] = useState(Boolean(reel.is_saved));
  const [commentsCount, setCommentsCount] = useState(reel.comments_count || 0);
  const [following, setFollowing] = useState(Boolean(reel.is_following_author));
  const [commentsOpen, setCommentsOpen] = useState(false);

  const isOwner = user?.id === reel.user_id;

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isActive) {
      v.play().then(() => setPaused(false)).catch(() => setPaused(true));
      if (!viewedRef.current) {
        viewedRef.current = true;
        recordReelView(reel.id).catch(() => {});
      }
    } else {
      v.pause();
      v.currentTime = 0;
    }
  }, [isActive, reel.id]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  const handleLike = async () => {
    if (!user) return toast.info('Log in to like reels');
    const next = !liked;
    setLiked(next);
    setLikesCount((c) => Math.max(0, c + (next ? 1 : -1)));
    try {
      await toggleReelLike(user.id, reel.id, !next);
    } catch {
      setLiked(!next);
      setLikesCount((c) => Math.max(0, c + (next ? -1 : 1)));
    }
  };

  const handleSave = async () => {
    if (!user) return toast.info('Log in to save reels');
    const next = !saved;
    setSaved(next);
    try {
      await toggleReelSave(user.id, reel.id, !next);
      toast.success(next ? 'Reel saved' : 'Removed from saved');
    } catch {
      setSaved(!next);
    }
  };

  const handleFollow = async () => {
    if (!user || isOwner) return;
    try {
      if (following) {
        await unfollowUser(user.id, reel.user_id);
        setFollowing(false);
      } else {
        await followUser(user.id, reel.author);
        setFollowing(true);
      }
    } catch (err) {
      toast.error(err.message || 'Could not update follow');
    }
  };

  const handleShare = async () => {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    const url = `${window.location.origin}${base}/reels?id=${reel.id}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Nexagram Reel', url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success('Reel link copied!');
      }
    } catch {
      // ignore cancelled share
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this reel?')) return;
    try {
      await deleteReel(reel.id);
      toast.success('Reel deleted');
      onDeleted?.(reel.id);
    } catch (err) {
      toast.error(err.message || 'Could not delete reel');
    }
  };

  return (
    <div className="relative w-full h-full snap-start flex items-center justify-center bg-black">
      <div className="relative w-full h-full md:w-[430px] md:h-[94vh] md:rounded-3xl overflow-hidden bg-zinc-950 shadow-2xl">
        <video
          ref={videoRef}
          src={optimizeVideoUrl(reel.video_url, { width: 720 })}
          poster={getVideoThumbnailUrl(reel.video_url, reel.thumbnail_url) || undefined}
          muted={muted}
          loop
          playsInline
          preload="metadata"
          onClick={togglePlay}
          className="w-full h-full object-cover cursor-pointer"
        />

        {paused && (
          <div
            onClick={togglePlay}
            className="absolute inset-0 flex items-center justify-center bg-black/25 cursor-pointer"
          >
            <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center text-white">
              <Play className="w-8 h-8 fill-white ml-1" />
            </div>
          </div>
        )}

        {/* Top audio button */}
        <button
          onClick={onToggleMute}
          className="absolute top-5 right-4 w-9 h-9 rounded-full bg-black/45 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer z-10"
          aria-label={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? <VolumeX className="w-4.5 h-4.5" /> : <Volume2 className="w-4.5 h-4.5" />}
        </button>

        {/* Bottom gradient */}
        <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none" />

        {/* Right action column */}
        <div className="absolute right-3 bottom-20 md:bottom-8 flex flex-col items-center gap-5 text-white z-10">
          <button onClick={handleLike} className="flex flex-col items-center gap-1 cursor-pointer">
            <Heart className={`w-7 h-7 drop-shadow ${liked ? 'text-rose-500 fill-rose-500' : ''}`} />
            <span className="text-xs font-bold drop-shadow">{formatCount(likesCount)}</span>
          </button>

          <button
            onClick={() => setCommentsOpen(true)}
            className="flex flex-col items-center gap-1 cursor-pointer"
          >
            <MessageCircle className="w-7 h-7 drop-shadow" />
            <span className="text-xs font-bold drop-shadow">{formatCount(commentsCount)}</span>
          </button>

          <button onClick={handleShare} className="flex flex-col items-center gap-1 cursor-pointer">
            <Send className="w-6 h-6 drop-shadow" />
          </button>

          <button onClick={handleSave} className="flex flex-col items-center gap-1 cursor-pointer">
            <Bookmark className={`w-6 h-6 drop-shadow ${saved ? 'fill-white' : ''}`} />
          </button>

          {isOwner && (
            <button
              onClick={handleDelete}
              className="p-2 rounded-full bg-black/40 hover:bg-rose-500/80 transition-colors cursor-pointer"
              aria-label="Delete reel"
            >
              <Trash2 className="w-4.5 h-4.5" />
            </button>
          )}
        </div>

        {/* Bottom left creator info & caption */}
        <div className="absolute left-4 right-16 bottom-20 md:bottom-8 text-white space-y-2.5 z-10">
          <div className="flex items-center gap-2.5">
            <Link to={`/profile/${reel.author?.username}`}>
              <Avatar
                src={reel.author?.avatar_url}
                name={reel.author?.full_name || reel.author?.username}
                size="sm"
              />
            </Link>
            <Link
              to={`/profile/${reel.author?.username}`}
              className="text-sm font-bold hover:underline flex items-center gap-1"
            >
              {reel.author?.username}
              {reel.author?.is_verified && <VerifiedBadge className="w-3.5 h-3.5" />}
            </Link>
            {!isOwner && (
              <button
                onClick={handleFollow}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  following
                    ? 'border-white/50 bg-white/15'
                    : 'border-white bg-white/10 hover:bg-white hover:text-black'
                }`}
              >
                {following ? 'Following' : 'Follow'}
              </button>
            )}
          </div>

          {reel.caption && (
            <div className="text-sm leading-snug line-clamp-3 drop-shadow">
              <RichText text={reel.caption} className="text-white" />
            </div>
          )}

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-sm text-xs font-medium">
            <Music2 className="w-3.5 h-3.5" />
            <span className="truncate max-w-[200px]">{reel.sound_name || 'Original Audio'}</span>
          </div>
        </div>
      </div>

      <CommentsModal
        open={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        reelId={reel.id}
        ownerId={reel.user_id}
        onCountChange={(delta) => setCommentsCount((c) => Math.max(0, c + delta))}
      />
    </div>
  );
}

export default function ReelsPage() {
  const user = useAuthStore((s) => s.user);
  const [searchParams] = useSearchParams();
  const focusId = searchParams.get('id');

  const [reels, setReels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const containerRef = useRef(null);

  const loadReels = useCallback(async () => {
    setLoading(true);
    try {
      const { reels: data } = await getReelsFeed({ viewerId: user?.id, page: 0, pageSize: 20 });
      if (focusId) {
        const idx = data.findIndex((r) => r.id === focusId);
        if (idx > 0) {
          const [picked] = data.splice(idx, 1);
          data.unshift(picked);
        }
      }
      setReels(data);
    } catch (err) {
      toast.error(err.message || 'Could not load reels');
    } finally {
      setLoading(false);
    }
  }, [user?.id, focusId]);

  useEffect(() => {
    loadReels();
  }, [loadReels]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex) setActiveIndex(idx);
  };

  if (loading) {
    return (
      <div className="h-full bg-black flex items-center justify-center text-white">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="h-full bg-zinc-950 text-white flex flex-col items-center justify-center px-6 text-center gap-4">
        <div className="w-16 h-16 rounded-full border-2 border-zinc-700 flex items-center justify-center text-zinc-400">
          <Film className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold">No Reels yet</h2>
        <p className="text-sm text-zinc-400 max-w-xs">
          Upload a vertical video from Create to launch the Nexagram Reels feed.
        </p>
        <Link to="/create">
          <Button>Upload Reel</Button>
        </Link>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="h-full w-full overflow-y-scroll snap-y snap-mandatory no-scrollbar bg-black"
    >
      {reels.map((reel, idx) => (
        <ReelItem
          key={reel.id}
          reel={reel}
          isActive={idx === activeIndex}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          onDeleted={(id) => setReels((prev) => prev.filter((r) => r.id !== id))}
        />
      ))}
    </div>
  );
}
