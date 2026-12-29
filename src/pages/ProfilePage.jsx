import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Grid3X3,
  Film,
  Bookmark,
  UserCheck,
  Lock,
  Settings,
  MoreHorizontal,
  Flag,
  Ban,
  MessageCircle,
  ExternalLink,
  Layers,
  Play,
  Heart,
  Loader2,
} from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { VerifiedBadge } from '../components/ui/VerifiedBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { GridSkeleton } from '../components/ui/Skeleton';
import { ReportModal } from '../components/post/ReportModal';
import {
  getProfileByUsername,
  getFollowStatus,
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
} from '../services/profileService';
import { getUserPosts, getSavedPosts, getTaggedPosts } from '../services/postService';
import { getUserReels } from '../services/reelService';
import { blockUser } from '../services/moderationService';
import { getOrCreateDmConversation } from '../services/messageService';
import { optimizeImageUrl, getVideoThumbnailUrl } from '../lib/cloudinary';
import { useAuthStore } from '../store/useAuthStore';
import { toast } from '../store/useToastStore';
import { formatCount } from '../utils/format';

export default function ProfilePage() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user, profile: myProfile } = useAuthStore();

  const [target, setTarget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [followStatus, setFollowStatus] = useState({ isFollowing: false, isRequested: false });
  const [followLoading, setFollowLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('posts'); // 'posts' | 'reels' | 'tagged' | 'saved'
  const [tabItems, setTabItems] = useState([]);
  const [tabLoading, setTabLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [listModal, setListModal] = useState(null); // 'followers' | 'following' | null
  const [listUsers, setListUsers] = useState([]);
  const [listLoading, setListLoading] = useState(false);

  const isMe = Boolean(user && target && user.id === target.id);
  const canViewContent =
    Boolean(target) && (isMe || !target.is_private || followStatus.isFollowing);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const p = await getProfileByUsername(username);
      setTarget(p);
      if (p && user && p.id !== user.id) {
        const fs = await getFollowStatus(user.id, p);
        setFollowStatus(fs);
      } else {
        setFollowStatus({ isFollowing: false, isRequested: false });
      }
    } catch (err) {
      toast.error(err.message || 'Could not load profile');
      setTarget(null);
    } finally {
      setLoading(false);
    }
  }, [username, user]);

  useEffect(() => {
    setActiveTab('posts');
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (!target || !canViewContent) {
      setTabItems([]);
      return;
    }
    setTabLoading(true);
    let promise;
    if (activeTab === 'posts') promise = getUserPosts(target.id, user?.id);
    else if (activeTab === 'reels') promise = getUserReels(target.id, user?.id);
    else if (activeTab === 'tagged') promise = getTaggedPosts(target.id, user?.id);
    else if (activeTab === 'saved' && isMe) promise = getSavedPosts(target.id);
    else promise = Promise.resolve([]);

    promise
      .then(setTabItems)
      .catch(() => setTabItems([]))
      .finally(() => setTabLoading(false));
  }, [target, activeTab, canViewContent, user?.id, isMe]);

  const handleFollowToggle = async () => {
    if (!user || !target) return;
    setFollowLoading(true);
    try {
      if (followStatus.isFollowing || followStatus.isRequested) {
        await unfollowUser(user.id, target.id);
        setTarget((t) => ({
          ...t,
          followers_count: followStatus.isFollowing
            ? Math.max(0, (t.followers_count || 0) - 1)
            : t.followers_count,
        }));
        setFollowStatus({ isFollowing: false, isRequested: false });
      } else {
        const res = await followUser(user.id, target);
        if (res.status === 'following') {
          setFollowStatus({ isFollowing: true, isRequested: false });
          setTarget((t) => ({ ...t, followers_count: (t.followers_count || 0) + 1 }));
        } else {
          setFollowStatus({ isFollowing: false, isRequested: true });
          toast.info('Follow request sent');
        }
      }
    } catch (err) {
      toast.error(err.message || 'Action failed');
    } finally {
      setFollowLoading(false);
    }
  };

  const handleMessage = async () => {
    if (!user || !target) return;
    try {
      const convId = await getOrCreateDmConversation(target.id);
      navigate(`/messages/${convId}`);
    } catch (err) {
      toast.error(err.message || 'Could not start conversation');
    }
  };

  const handleBlock = async () => {
    setMenuOpen(false);
    if (!user || !target) return;
    if (!window.confirm(`Block @${target.username}? They will no longer be able to see your profile or message you.`)) {
      return;
    }
    try {
      await blockUser(user.id, target.id);
      toast.success(`Blocked @${target.username}`);
      navigate('/');
    } catch (err) {
      toast.error(err.message || 'Could not block user');
    }
  };

  const openList = async (type) => {
    if (!target || !canViewContent) return;
    setListModal(type);
    setListLoading(true);
    try {
      const data = type === 'followers' ? await getFollowers(target.id) : await getFollowing(target.id);
      setListUsers(data);
    } catch {
      setListUsers([]);
    } finally {
      setListLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-7 h-7 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (!target) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <EmptyState
          title="User not found"
          description="This profile doesn't exist or is unavailable."
          action={<Button onClick={() => navigate('/')}>Go home</Button>}
        />
      </div>
    );
  }

  const tabs = [
    { id: 'posts', label: 'Posts', icon: Grid3X3 },
    { id: 'reels', label: 'Reels', icon: Film },
    { id: 'tagged', label: 'Tagged', icon: UserCheck },
    ...(isMe ? [{ id: 'saved', label: 'Saved', icon: Bookmark }] : []),
  ];

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6 space-y-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-10">
        <Avatar
          src={target.avatar_url}
          name={target.full_name || target.username}
          size="2xl"
        />

        <div className="flex-1 text-center sm:text-left space-y-4 w-full min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-1.5">
              {target.username}
              {target.is_verified && <VerifiedBadge className="w-5 h-5" />}
              {target.is_private && <Lock className="w-4 h-4 text-zinc-400" />}
            </h1>

            {isMe ? (
              <Link to="/settings">
                <Button variant="secondary" size="sm">
                  <Settings className="w-4 h-4" />
                  Edit profile
                </Button>
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={followStatus.isFollowing || followStatus.isRequested ? 'secondary' : 'accent'}
                  loading={followLoading}
                  onClick={handleFollowToggle}
                >
                  {followStatus.isFollowing
                    ? 'Following'
                    : followStatus.isRequested
                    ? 'Requested'
                    : 'Follow'}
                </Button>
                <Button variant="secondary" size="sm" onClick={handleMessage}>
                  <MessageCircle className="w-4 h-4" />
                  Message
                </Button>
                <div className="relative">
                  <button
                    onClick={() => setMenuOpen((v) => !v)}
                    className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    aria-label="More options"
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                  {menuOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                      <div className="absolute right-0 mt-1 w-40 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl py-1.5 z-20 text-sm">
                        <button
                          onClick={handleBlock}
                          className="w-full px-3.5 py-2 flex items-center gap-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Ban className="w-4 h-4" />
                          Block user
                        </button>
                        <button
                          onClick={() => {
                            setMenuOpen(false);
                            setReportOpen(true);
                          }}
                          className="w-full px-3.5 py-2 flex items-center gap-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Flag className="w-4 h-4" />
                          Report
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Stats */}
          <div className="flex items-center justify-center sm:justify-start gap-7 text-sm">
            <div>
              <span className="font-bold">{formatCount(target.posts_count)}</span>{' '}
              <span className="text-zinc-500">posts</span>
            </div>
            <button
              onClick={() => openList('followers')}
              className="hover:opacity-75 cursor-pointer"
            >
              <span className="font-bold">{formatCount(target.followers_count)}</span>{' '}
              <span className="text-zinc-500">followers</span>
            </button>
            <button
              onClick={() => openList('following')}
              className="hover:opacity-75 cursor-pointer"
            >
              <span className="font-bold">{formatCount(target.following_count)}</span>{' '}
              <span className="text-zinc-500">following</span>
            </button>
          </div>

          {/* Bio & Website */}
          <div className="space-y-1 text-sm">
            {target.full_name && <p className="font-bold">{target.full_name}</p>}
            {target.bio && (
              <p className="text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">{target.bio}</p>
            )}
            {target.website && (
              <a
                href={target.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-semibold hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {target.website.replace(/^https?:\/\//, '')}
              </a>
            )}
          </div>
        </div>
      </header>

      {/* Private Account Gate or Tabs */}
      {!canViewContent ? (
        <div className="border-t border-zinc-200 dark:border-zinc-800 pt-10">
          <EmptyState
            icon={Lock}
            title="This account is private"
            description="Follow this account to see their photos, videos, and reels."
          />
        </div>
      ) : (
        <div className="border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-center gap-6 sm:gap-10 -mt-px">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 py-3.5 border-t-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  activeTab === id
                    ? 'border-zinc-900 dark:border-white text-zinc-900 dark:text-white'
                    : 'border-transparent text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          <div className="pt-2">
            {tabLoading ? (
              <GridSkeleton count={6} />
            ) : tabItems.length === 0 ? (
              <EmptyState
                icon={activeTab === 'reels' ? Film : activeTab === 'saved' ? Bookmark : Grid3X3}
                title={`No ${activeTab} yet`}
                description={
                  isMe && activeTab === 'posts'
                    ? 'Share your first photo or video to start building your grid.'
                    : undefined
                }
                action={
                  isMe && activeTab === 'posts' ? (
                    <Link to="/create">
                      <Button>Create post</Button>
                    </Link>
                  ) : undefined
                }
              />
            ) : activeTab === 'reels' ? (
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                {tabItems.map((reel) => {
                  const thumb = getVideoThumbnailUrl(reel.video_url, reel.thumbnail_url);
                  return (
                    <Link
                      key={reel.id}
                      to={`/reels?id=${reel.id}`}
                      className="relative aspect-[9/14] rounded-xl overflow-hidden bg-zinc-900 group"
                    >
                      {thumb && (
                        <img
                          src={thumb}
                          alt={reel.caption || 'Reel'}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute bottom-2 left-2 flex items-center gap-1 text-white text-xs font-bold drop-shadow">
                        <Play className="w-3.5 h-3.5 fill-white" />
                        {formatCount(reel.views_count)}
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1 sm:gap-2.5">
                {tabItems.map((post) => {
                  const first = post.media?.[0];
                  const imgSrc =
                    first?.media_type === 'video'
                      ? getVideoThumbnailUrl(first.media_url, first.thumbnail_url)
                      : optimizeImageUrl(first?.media_url, { width: 540, height: 540, crop: 'fill' });
                  return (
                    <Link
                      key={post.id}
                      to={`/post/${post.id}`}
                      className="relative aspect-square rounded-md sm:rounded-xl overflow-hidden bg-zinc-200 dark:bg-zinc-900 group"
                    >
                      {imgSrc && (
                        <img
                          src={imgSrc}
                          alt={post.caption || 'Post'}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      {post.media?.length > 1 && (
                        <Layers className="w-4 h-4 text-white drop-shadow absolute top-2 right-2" />
                      )}
                      {first?.media_type === 'video' && (
                        <Play className="w-4 h-4 text-white fill-white drop-shadow absolute top-2 right-2" />
                      )}
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white font-bold text-sm">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-4 h-4 fill-white" />
                          {formatCount(post.likes_count)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageCircle className="w-4 h-4 fill-white" />
                          {formatCount(post.comments_count)}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Followers / Following Modal */}
      <Modal
        open={Boolean(listModal)}
        onClose={() => setListModal(null)}
        title={listModal === 'followers' ? 'Followers' : 'Following'}
        maxWidth="max-w-sm"
      >
        <div className="p-4 space-y-3 min-h-[200px]">
          {listLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
            </div>
          ) : listUsers.length === 0 ? (
            <p className="text-sm text-center text-zinc-500 py-10">No users yet</p>
          ) : (
            listUsers.map((u) => (
              <Link
                key={u.id}
                to={`/profile/${u.username}`}
                onClick={() => setListModal(null)}
                className="flex items-center gap-3 p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Avatar src={u.avatar_url} name={u.full_name || u.username} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate flex items-center gap-1">
                    {u.username}
                    {u.is_verified && <VerifiedBadge className="w-3.5 h-3.5" />}
                  </p>
                  <p className="text-xs text-zinc-500 truncate">{u.full_name}</p>
                </div>
              </Link>
            ))
          )}
        </div>
      </Modal>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        target={{ label: 'account', userId: target.id }}
      />
    </div>
  );
}
