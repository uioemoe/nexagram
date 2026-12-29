import { useEffect, useState, useCallback } from 'react';
import { X, ChevronLeft, ChevronRight, Eye, Trash2, Send } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { optimizeImageUrl, optimizeVideoUrl } from '../../lib/cloudinary';
import { markStoryViewed, getStoryViewers, deleteStory } from '../../services/storyService';
import { getOrCreateDmConversation, sendMessage } from '../../services/messageService';
import { useAuthStore } from '../../store/useAuthStore';
import { toast } from '../../store/useToastStore';
import { timeAgo } from '../../utils/format';

const REACTIONS = ['❤️', '🔥', '😂', '😮', '👏', '😍'];

export function StoryViewerModal({ groups, initialGroupIndex = 0, onClose, onDeleted }) {
  const user = useAuthStore((s) => s.user);
  const [groupIdx, setGroupIdx] = useState(initialGroupIndex);
  const [storyIdx, setStoryIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [viewers, setViewers] = useState([]);

  const group = groups[groupIdx];
  const story = group?.stories?.[storyIdx];
  const isOwner = user?.id === story?.user_id;

  const goNext = useCallback(() => {
    if (!group) return;
    if (storyIdx < group.stories.length - 1) {
      setStoryIdx((i) => i + 1);
    } else if (groupIdx < groups.length - 1) {
      setGroupIdx((g) => g + 1);
      setStoryIdx(0);
    } else {
      onClose();
    }
  }, [group, storyIdx, groupIdx, groups.length, onClose]);

  const goPrev = useCallback(() => {
    if (storyIdx > 0) {
      setStoryIdx((i) => i - 1);
    } else if (groupIdx > 0) {
      const prevGroup = groups[groupIdx - 1];
      setGroupIdx((g) => g - 1);
      setStoryIdx(Math.max(0, prevGroup.stories.length - 1));
    }
  }, [storyIdx, groupIdx, groups]);

  useEffect(() => {
    if (!story || !user) return;
    markStoryViewed(story.id, user.id).catch(() => {});
  }, [story, user]);

  // Auto-advance timer for image stories
  useEffect(() => {
    if (!story || paused || viewersOpen || story.media_type === 'video') return undefined;
    const timer = setTimeout(goNext, 5500);
    return () => clearTimeout(timer);
  }, [story, paused, viewersOpen, goNext]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, goNext, goPrev]);

  if (!group || !story) return null;

  const handleReact = async (emoji) => {
    if (!user || isOwner) return;
    try {
      await markStoryViewed(story.id, user.id, emoji);
      toast.success(`Reacted ${emoji}`);
    } catch {
      toast.error('Could not send reaction');
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !user || isOwner) return;
    setSending(true);
    try {
      const convId = await getOrCreateDmConversation(story.user_id);
      await sendMessage({
        conversationId: convId,
        senderId: user.id,
        content: replyText.trim(),
        mediaType: 'story_reply',
        sharedStoryId: story.id,
      });
      setReplyText('');
      toast.success('Reply sent!');
    } catch (err) {
      toast.error(err.message || 'Could not send reply');
    } finally {
      setSending(false);
    }
  };

  const handleOpenViewers = async () => {
    setViewersOpen(true);
    setPaused(true);
    try {
      const list = await getStoryViewers(story.id);
      setViewers(list);
    } catch {
      setViewers([]);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this story?')) return;
    try {
      await deleteStory(story.id);
      toast.success('Story deleted');
      onDeleted?.();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not delete story');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center animate-fade-in">
      {/* Prev button */}
      <button
        onClick={goPrev}
        disabled={groupIdx === 0 && storyIdx === 0}
        className="hidden sm:flex absolute left-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center disabled:opacity-20 cursor-pointer"
        aria-label="Previous story"
      >
        <ChevronLeft className="w-6 h-6" />
      </button>

      {/* Story Frame */}
      <div
        className="relative w-full h-full sm:w-[400px] sm:h-[88vh] sm:rounded-3xl overflow-hidden bg-zinc-950 flex flex-col justify-between shadow-2xl"
        onMouseDown={() => setPaused(true)}
        onMouseUp={() => setPaused(false)}
      >
        {/* Media */}
        <div className="absolute inset-0">
          {story.media_type === 'video' ? (
            <video
              key={story.id}
              src={optimizeVideoUrl(story.media_url, { width: 720 })}
              autoPlay
              playsInline
              onEnded={goNext}
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              key={story.id}
              src={optimizeImageUrl(story.media_url, { width: 1080 })}
              alt={story.caption || 'Story'}
              className="w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
        </div>

        {/* Left/Right tap zones */}
        <div className="absolute inset-y-20 left-0 w-1/3 z-10" onClick={goPrev} />
        <div className="absolute inset-y-20 right-0 w-1/3 z-10" onClick={goNext} />

        {/* Header & Progress */}
        <div className="relative z-20 p-3.5 space-y-3">
          <div className="flex gap-1">
            {group.stories.map((s, idx) => (
              <div key={s.id} className="flex-1 h-0.5 rounded-full bg-white/30 overflow-hidden">
                <div
                  className="h-full bg-white rounded-full"
                  style={{
                    width: idx < storyIdx ? '100%' : idx === storyIdx ? undefined : '0%',
                    animation:
                      idx === storyIdx && story.media_type !== 'video' && !paused && !viewersOpen
                        ? 'story-progress 5.5s linear forwards'
                        : undefined,
                  }}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-white">
            <div className="flex items-center gap-2.5">
              <Avatar src={group.user.avatar_url} name={group.user.username} size="sm" />
              <div>
                <p className="text-sm font-bold leading-none">{group.user.username}</p>
                <p className="text-[11px] text-white/75 mt-0.5">{timeAgo(story.created_at)}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {isOwner && (
                <button
                  onClick={handleDelete}
                  className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
                  aria-label="Delete story"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={onClose}
                className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
                aria-label="Close stories"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer: Caption + Reply / Viewers */}
        <div className="relative z-20 p-4 space-y-3">
          {story.caption && (
            <p className="text-sm text-white text-center drop-shadow font-medium">
              {story.caption}
            </p>
          )}

          {isOwner ? (
            <button
              onClick={handleOpenViewers}
              className="w-full py-2.5 rounded-full bg-white/15 backdrop-blur-md text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-white/25 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              {story.views_count || 0} views
            </button>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-center gap-2">
                {REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => handleReact(emoji)}
                    className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 hover:scale-110 transition-all text-lg flex items-center justify-center cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <form onSubmit={handleReply} className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onFocus={() => setPaused(true)}
                  onBlur={() => setPaused(false)}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply to ${group.user.username}…`}
                  className="flex-1 px-4 py-2.5 rounded-full bg-black/40 border border-white/30 text-white placeholder:text-white/60 text-sm focus:outline-none focus:border-white"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim() || sending}
                  className="w-10 h-10 rounded-full nexa-gradient text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  aria-label="Send reply"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Viewers drawer for story owner */}
        {viewersOpen && (
          <div className="absolute inset-x-0 bottom-0 z-30 bg-zinc-900 text-white rounded-t-3xl max-h-[60%] flex flex-col animate-slide-up">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800">
              <span className="font-bold text-sm">Viewers ({viewers.length})</span>
              <button
                onClick={() => {
                  setViewersOpen(false);
                  setPaused(false);
                }}
                className="p-1 rounded-full hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 space-y-3">
              {viewers.length === 0 ? (
                <p className="text-center text-sm text-zinc-400 py-6">No views yet</p>
              ) : (
                viewers.map((v) => (
                  <div key={v.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar src={v.viewer?.avatar_url} name={v.viewer?.username} size="sm" />
                      <div>
                        <p className="text-sm font-semibold">{v.viewer?.username}</p>
                        <p className="text-[11px] text-zinc-400">{timeAgo(v.viewed_at, { addSuffix: true })}</p>
                      </div>
                    </div>
                    {v.reaction && <span className="text-xl">{v.reaction}</span>}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Next button */}
      <button
        onClick={goNext}
        className="hidden sm:flex absolute right-6 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center cursor-pointer"
        aria-label="Next story"
      >
        <ChevronRight className="w-6 h-6" />
      </button>
    </div>
  );
}
