import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Send, Loader2, MessageCircle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Avatar } from '../ui/Avatar';
import { RichText } from '../ui/RichText';
import { VerifiedBadge } from '../ui/VerifiedBadge';
import { getComments, addComment, deleteComment } from '../../services/postService';
import { useAuthStore } from '../../store/useAuthStore';
import { toast } from '../../store/useToastStore';
import { timeAgo } from '../../utils/format';

export function CommentsModal({ open, onClose, postId = null, reelId = null, ownerId = null, onCountChange }) {
  const { user, profile } = useAuthStore();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadComments = useCallback(async () => {
    if (!open || (!postId && !reelId)) return;
    setLoading(true);
    try {
      const data = await getComments({ postId, reelId });
      setComments(data);
    } catch (err) {
      toast.error(err.message || 'Could not load comments');
    } finally {
      setLoading(false);
    }
  }, [open, postId, reelId]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || !text.trim()) return;
    setSubmitting(true);
    try {
      const created = await addComment({
        userId: user.id,
        postId,
        reelId,
        parentId: replyTo?.id || null,
        content: text,
      });
      setComments((prev) => [...prev, created]);
      setText('');
      setReplyTo(null);
      onCountChange?.(1);
    } catch (err) {
      toast.error(err.message || 'Failed to post comment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId) => {
    try {
      await deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      onCountChange?.(-1);
      toast.info('Comment deleted');
    } catch (err) {
      toast.error(err.message || 'Could not delete comment');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Comments" maxWidth="max-w-lg">
      <div className="flex flex-col h-[62vh] max-h-[540px]">
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
            </div>
          ) : comments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center text-zinc-500">
              <MessageCircle className="w-10 h-10 mb-2 opacity-40" />
              <p className="text-sm font-semibold">No comments yet</p>
              <p className="text-xs mt-1">Start the conversation.</p>
            </div>
          ) : (
            comments.map((c) => {
              const canDelete = user && (user.id === c.user_id || user.id === ownerId);
              return (
                <div
                  key={c.id}
                  className={`flex items-start gap-3 group ${c.parent_id ? 'ml-9' : ''}`}
                >
                  <Link to={`/profile/${c.author?.username}`} onClick={onClose}>
                    <Avatar
                      src={c.author?.avatar_url}
                      name={c.author?.full_name || c.author?.username}
                      size="sm"
                    />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm leading-snug">
                      <Link
                        to={`/profile/${c.author?.username}`}
                        onClick={onClose}
                        className="font-semibold hover:underline mr-1.5 inline-flex items-center gap-1"
                      >
                        {c.author?.username}
                        {c.author?.is_verified && <VerifiedBadge className="w-3.5 h-3.5" />}
                      </Link>
                      <RichText text={c.content} />
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-[11px] text-zinc-500 font-medium">
                      <span>{timeAgo(c.created_at)}</span>
                      {user && (
                        <button
                          onClick={() => {
                            setReplyTo(c);
                            setText(`@${c.author?.username} `);
                          }}
                          className="hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
                        >
                          Reply
                        </button>
                      )}
                      {canDelete && (
                        <button
                          onClick={() => handleDelete(c.id)}
                          className="text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {user && (
          <form
            onSubmit={handleSubmit}
            className="border-t border-zinc-200 dark:border-zinc-800 p-3 bg-white dark:bg-zinc-900 shrink-0"
          >
            {replyTo && (
              <div className="flex items-center justify-between text-xs text-zinc-500 px-2 pb-2">
                <span>
                  Replying to <strong>@{replyTo.author?.username}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setReplyTo(null);
                    setText('');
                  }}
                  className="text-fuchsia-500 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <Avatar src={profile?.avatar_url} name={profile?.username} size="sm" />
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Add a comment…"
                maxLength={1000}
                className="flex-1 px-3.5 py-2 rounded-full bg-zinc-100 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
              />
              <button
                type="submit"
                disabled={!text.trim() || submitting}
                className="p-2 rounded-full nexa-gradient text-white disabled:opacity-40 transition-opacity cursor-pointer"
                aria-label="Post comment"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
