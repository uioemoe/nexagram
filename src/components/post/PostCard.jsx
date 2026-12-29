import { useState, useRef, memo } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  MoreHorizontal,
  Trash2,
  Edit3,
  Flag,
  Link2,
  Volume2,
  VolumeX,
  Play,
  MapPin,
} from 'lucide-react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/navigation';

import { Avatar } from '../ui/Avatar';
import { VerifiedBadge } from '../ui/VerifiedBadge';
import { RichText } from '../ui/RichText';
import { CommentsModal } from './CommentsModal';
import { ReportModal } from './ReportModal';
import { EditPostModal } from './EditPostModal';
import { optimizeImageUrl, optimizeVideoUrl, getVideoThumbnailUrl } from '../../lib/cloudinary';
import { togglePostLike, togglePostSave, deletePost } from '../../services/postService';
import { useAuthStore } from '../../store/useAuthStore';
import { toast } from '../../store/useToastStore';
import { formatCount, timeAgo } from '../../utils/format';

export const PostCard = memo(function PostCard({ post, onUpdate, onDelete }) {
  const user = useAuthStore((s) => s.user);
  const isOwner = user?.id === post.user_id;

  const [liked, setLiked] = useState(Boolean(post.is_liked));
  const [likesCount, setLikesCount] = useState(post.likes_count || 0);
  const [saved, setSaved] = useState(Boolean(post.is_saved));
  const [commentsCount, setCommentsCount] = useState(post.comments_count || 0);
  const [likeAnimating, setLikeAnimating] = useState(false);
  const [burstVisible, setBurstVisible] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const lastTapRef = useRef(0);
  const videoRef = useRef(null);

  const handleToggleLike = async (forceLike = false) => {
    if (!user) {
      toast.info('Log in to like posts');
      return;
    }
    if (forceLike && liked) {
      setBurstVisible(true);
      setTimeout(() => setBurstVisible(false), 850);
      return;
    }

    const nextLiked = forceLike ? true : !liked;
    setLiked(nextLiked);
    setLikesCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));
    setLikeAnimating(true);
    setTimeout(() => setLikeAnimating(false), 380);
    if (forceLike) {
      setBurstVisible(true);
      setTimeout(() => setBurstVisible(false), 850);
    }

    try {
      await togglePostLike(user.id, post.id, !nextLiked);
    } catch (err) {
      setLiked(!nextLiked);
      setLikesCount((c) => Math.max(0, c + (nextLiked ? -1 : 1)));
      toast.error(err.message || 'Could not update like');
    }
  };

  const handleMediaClick = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      handleToggleLike(true);
    }
    lastTapRef.current = now;
  };

  const handleToggleSave = async () => {
    if (!user) {
      toast.info('Log in to save posts');
      return;
    }
    const next = !saved;
    setSaved(next);
    try {
      await togglePostSave(user.id, post.id, !next);
      toast.success(next ? 'Saved to bookmarks' : 'Removed from saved');
    } catch (err) {
      setSaved(!next);
      toast.error(err.message || 'Could not update bookmark');
    }
  };

  const handleShare = async () => {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    const shareUrl = `${window.location.origin}${base}/post/${post.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Post by @${post.author?.username} on Nexagram`,
          text: post.caption || '',
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Post link copied!');
    } catch {
      toast.info(shareUrl);
    }
  };

  const handleDelete = async () => {
    setMenuOpen(false);
    if (!window.confirm('Delete this post permanently?')) return;
    try {
      await deletePost(post.id);
      toast.success('Post deleted');
      onDelete?.(post.id);
    } catch (err) {
      toast.error(err.message || 'Could not delete post');
    }
  };

  const toggleVideoPlay = () => {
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

  const renderMediaItem = (item) => {
    if (item.media_type === 'video') {
      const poster = getVideoThumbnailUrl(item.media_url, item.thumbnail_url);
      return (
        <div className="relative w-full aspect-[4/5] bg-black flex items-center justify-center">
          <video
            ref={videoRef}
            src={optimizeVideoUrl(item.media_url, { width: 960 })}
            poster={poster || undefined}
            muted={muted}
            loop
            playsInline
            preload="metadata"
            onClick={toggleVideoPlay}
            className="w-full h-full object-contain cursor-pointer"
          />
          {paused && (
            <button
              onClick={toggleVideoPlay}
              className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white"
              aria-label="Play video"
            >
              <Play className="w-7 h-7 fill-white ml-0.5" />
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMuted((m) => !m);
            }}
            className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm text-white flex items-center justify-center cursor-pointer"
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      );
    }

    return (
      <div className="w-full aspect-square bg-zinc-100 dark:bg-zinc-900 overflow-hidden select-none">
        <img
          src={optimizeImageUrl(item.media_url, { width: 1080 })}
          alt={item.alt_text || post.caption || `Post by ${post.author?.username}`}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
          draggable={false}
        />
      </div>
    );
  };

  const media = post.media || [];

  return (
    <>
      <article className="bg-white dark:bg-[#0f0f13] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden shadow-sm">
        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to={`/profile/${post.author?.username}`}>
              <Avatar
                src={post.author?.avatar_url}
                name={post.author?.full_name || post.author?.username}
                size="sm"
              />
            </Link>
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1">
                <Link
                  to={`/profile/${post.author?.username}`}
                  className="text-sm font-semibold hover:underline truncate"
                >
                  {post.author?.username}
                </Link>
                {post.author?.is_verified && <VerifiedBadge className="w-3.5 h-3.5" />}
                <span className="text-xs text-zinc-400">•</span>
                <Link
                  to={`/post/${post.id}`}
                  className="text-xs text-zinc-400 hover:underline shrink-0"
                >
                  {timeAgo(post.created_at)}
                </Link>
              </div>
              {post.location && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate flex items-center gap-0.5 mt-0.5">
                  <MapPin className="w-3 h-3 shrink-0" />
                  {post.location}
                </p>
              )}
            </div>
          </div>

          <div className="relative">
            <button
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="More options"
              className="p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 mt-1 w-44 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl py-1.5 z-20 text-sm animate-fade-in">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      handleShare();
                    }}
                    className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <Link2 className="w-4 h-4" />
                    Copy link
                  </button>
                  {isOwner ? (
                    <>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          setEditOpen(true);
                        }}
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                        Edit post
                      </button>
                      <button
                        onClick={handleDelete}
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        setReportOpen(true);
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Flag className="w-4 h-4" />
                      Report
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Media (Single or Swiper Carousel) */}
        <div className="relative" onClick={handleMediaClick}>
          {media.length > 1 ? (
            <Swiper
              modules={[Pagination, Navigation]}
              pagination={{ clickable: true }}
              navigation
              className="nexagram-swiper"
            >
              {media.map((item) => (
                <SwiperSlide key={item.id}>{renderMediaItem(item)}</SwiperSlide>
              ))}
            </Swiper>
          ) : media.length === 1 ? (
            renderMediaItem(media[0])
          ) : null}

          {burstVisible && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
              <Heart className="w-24 h-24 text-white fill-white drop-shadow-2xl animate-heart-burst" />
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="px-3.5 pt-3 pb-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <button
                onClick={() => handleToggleLike(false)}
                aria-label={liked ? 'Unlike' : 'Like'}
                className={`cursor-pointer transition-transform ${likeAnimating ? 'animate-like-pop' : ''}`}
              >
                <Heart
                  className={`w-6 h-6 transition-colors ${
                    liked
                      ? 'text-rose-500 fill-rose-500'
                      : 'text-zinc-800 dark:text-zinc-100 hover:text-zinc-500'
                  }`}
                />
              </button>
              {!post.disable_comments && (
                <button
                  onClick={() => setCommentsOpen(true)}
                  aria-label="Comments"
                  className="text-zinc-800 dark:text-zinc-100 hover:text-zinc-500 cursor-pointer"
                >
                  <MessageCircle className="w-6 h-6" />
                </button>
              )}
              <button
                onClick={handleShare}
                aria-label="Share"
                className="text-zinc-800 dark:text-zinc-100 hover:text-zinc-500 cursor-pointer"
              >
                <Send className="w-[22px] h-[22px]" />
              </button>
            </div>
            <button
              onClick={handleToggleSave}
              aria-label={saved ? 'Unsave' : 'Save'}
              className="cursor-pointer"
            >
              <Bookmark
                className={`w-6 h-6 transition-colors ${
                  saved
                    ? 'text-zinc-900 dark:text-white fill-current'
                    : 'text-zinc-800 dark:text-zinc-100 hover:text-zinc-500'
                }`}
              />
            </button>
          </div>

          {!post.hide_likes && (
            <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {formatCount(likesCount)} {likesCount === 1 ? 'like' : 'likes'}
            </p>
          )}

          {post.caption && (
            <div className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
              <Link
                to={`/profile/${post.author?.username}`}
                className="font-bold mr-1.5 hover:underline"
              >
                {post.author?.username}
              </Link>
              <RichText text={post.caption} />
            </div>
          )}

          {!post.disable_comments && commentsCount > 0 && (
            <button
              onClick={() => setCommentsOpen(true)}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
            >
              View all {formatCount(commentsCount)} {commentsCount === 1 ? 'comment' : 'comments'}
            </button>
          )}
        </div>
      </article>

      <CommentsModal
        open={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        postId={post.id}
        ownerId={post.user_id}
        onCountChange={(delta) => setCommentsCount((c) => Math.max(0, c + delta))}
      />

      <EditPostModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        post={post}
        onSaved={(updated) => {
          onUpdate?.({ ...post, ...updated });
        }}
      />

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        target={{ label: 'post', postId: post.id, userId: post.user_id }}
      />
    </>
  );
});
