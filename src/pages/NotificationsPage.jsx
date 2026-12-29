import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  UserPlus,
  Bell,
  Check,
  X,
  CheckCheck,
  Loader2,
  Send,
  AtSign,
} from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';
import { getPendingFollowRequests, respondToFollowRequest } from '../services/profileService';
import { optimizeImageUrl } from '../lib/cloudinary';
import { useAuthStore } from '../store/useAuthStore';
import { useRealtimeStore } from '../store/useRealtimeStore';
import { toast } from '../store/useToastStore';
import { timeAgo } from '../utils/format';

const TYPE_META = {
  like: { icon: Heart, color: 'text-rose-500' },
  comment: { icon: MessageCircle, color: 'text-sky-500' },
  follow: { icon: UserPlus, color: 'text-fuchsia-500' },
  follow_request: { icon: UserPlus, color: 'text-amber-500' },
  follow_accepted: { icon: Check, color: 'text-emerald-500' },
  mention: { icon: AtSign, color: 'text-indigo-500' },
  tag: { icon: AtSign, color: 'text-indigo-500' },
  story_reply: { icon: Send, color: 'text-pink-500' },
  story_reaction: { icon: Heart, color: 'text-rose-500' },
  message: { icon: Send, color: 'text-sky-500' },
};

export default function NotificationsPage() {
  const user = useAuthStore((s) => s.user);
  const { clearNotifications, refreshCounts } = useRealtimeStore();

  const [notifications, setNotifications] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [notifs, reqs] = await Promise.all([
        getNotifications(user.id),
        getPendingFollowRequests(user.id),
      ]);
      setNotifications(notifs);
      setRequests(reqs);
    } catch (err) {
      toast.error(err.message || 'Could not load notifications');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkAllRead = async () => {
    if (!user) return;
    try {
      await markAllNotificationsRead(user.id);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      clearNotifications();
      toast.success('All marked as read');
    } catch (err) {
      toast.error(err.message || 'Failed');
    }
  };

  const handleRespondRequest = async (reqId, accept) => {
    try {
      await respondToFollowRequest(reqId, accept);
      setRequests((prev) => prev.filter((r) => r.id !== reqId));
      refreshCounts(user.id);
      toast.success(accept ? 'Follow request accepted' : 'Request removed');
    } catch (err) {
      toast.error(err.message || 'Could not update request');
    }
  };

  const getNotificationLink = (n) => {
    if (n.conversation_id) return `/messages/${n.conversation_id}`;
    if (n.post_id) return `/post/${n.post_id}`;
    if (n.reel_id) return `/reels?id=${n.reel_id}`;
    if (n.actor?.username) return `/profile/${n.actor.username}`;
    return '/notifications';
  };

  return (
    <div className="max-w-2xl mx-auto px-3 sm:px-6 py-5 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">Notifications</h1>
        {notifications.some((n) => !n.is_read) && (
          <Button variant="ghost" size="sm" onClick={handleMarkAllRead}>
            <CheckCheck className="w-4 h-4" />
            Mark all read
          </Button>
        )}
      </div>

      {/* Follow Requests */}
      {requests.length > 0 && (
        <section className="bg-white dark:bg-[#0f0f13] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            Follow requests ({requests.length})
          </h2>
          {requests.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3">
              <Link to={`/profile/${r.requester?.username}`} className="flex items-center gap-3 min-w-0">
                <Avatar src={r.requester?.avatar_url} name={r.requester?.username} size="md" />
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{r.requester?.username}</p>
                  <p className="text-xs text-zinc-500 truncate">{r.requester?.full_name}</p>
                </div>
              </Link>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="xs" variant="accent" onClick={() => handleRespondRequest(r.id, true)}>
                  <Check className="w-3.5 h-3.5" />
                  Confirm
                </Button>
                <Button size="xs" variant="secondary" onClick={() => handleRespondRequest(r.id, false)}>
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Activity list */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white dark:bg-[#0f0f13] border border-zinc-200 dark:border-zinc-800 rounded-2xl">
          <EmptyState
            icon={Bell}
            title="You're all caught up"
            description="Likes, comments, follows, mentions, story replies, and messages will appear here live."
          />
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0f0f13] border border-zinc-200 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800/80 overflow-hidden">
          {notifications.map((n) => {
            const meta = TYPE_META[n.type] || TYPE_META.like;
            const Icon = meta.icon;
            const firstPostMedia = n.post?.media?.[0];
            return (
              <Link
                key={n.id}
                to={getNotificationLink(n)}
                onClick={() => {
                  if (!n.is_read) {
                    markNotificationRead(n.id).catch(() => {});
                    setNotifications((prev) =>
                      prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x))
                    );
                    refreshCounts(user.id);
                  }
                }}
                className={`flex items-center gap-3 p-4 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900 ${
                  !n.is_read ? 'bg-fuchsia-50/40 dark:bg-fuchsia-950/15' : ''
                }`}
              >
                <div className="relative">
                  <Avatar src={n.actor?.avatar_url} name={n.actor?.username} size="md" />
                  <span
                    className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-zinc-900 flex items-center justify-center shadow ${meta.color}`}
                  >
                    <Icon className="w-3 h-3" />
                  </span>
                </div>
                <div className="flex-1 min-w-0 text-sm">
                  <p className="leading-snug">
                    <span className="font-bold mr-1">{n.actor?.username || 'Someone'}</span>
                    <span className="text-zinc-600 dark:text-zinc-300">{n.message}</span>
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">{timeAgo(n.created_at, { addSuffix: true })}</p>
                </div>
                {firstPostMedia?.media_url && (
                  <img
                    src={optimizeImageUrl(firstPostMedia.media_url, { width: 120, height: 120, crop: 'fill' })}
                    alt=""
                    className="w-11 h-11 rounded-lg object-cover shrink-0"
                  />
                )}
                {!n.is_read && <span className="w-2 h-2 rounded-full bg-fuchsia-500 shrink-0" />}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
