import { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  Send,
  Image as ImageIcon,
  Search,
  SquarePen,
  ArrowLeft,
  Trash2,
  Check,
  CheckCheck,
  Loader2,
  MessageCircle,
} from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { VerifiedBadge } from '../components/ui/VerifiedBadge';
import {
  getConversations,
  getMessages,
  sendMessage,
  deleteMessage,
  markConversationRead,
  getOrCreateDmConversation,
} from '../services/messageService';
import { searchUsers } from '../services/searchService';
import { uploadToCloudinary, optimizeImageUrl, optimizeVideoUrl } from '../lib/cloudinary';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { useRealtimeStore } from '../store/useRealtimeStore';
import { useDebounce } from '../hooks/useDebounce';
import { toast } from '../store/useToastStore';
import { formatMessageTime, isUserOnline, timeAgo } from '../utils/format';

export default function MessagesPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user, profile } = useAuthStore();
  const { onlineUserIds, refreshCounts } = useRealtimeStore();

  const [conversations, setConversations] = useState([]);
  const [convSearch, setConvSearch] = useState('');
  const [loadingConvs, setLoadingConvs] = useState(true);

  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [typingUser, setTypingUser] = useState(null);

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const debouncedUserQuery = useDebounce(userQuery, 250);
  const [foundUsers, setFoundUsers] = useState([]);

  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);
  const typingChannelRef = useRef(null);
  const lastTypingEmitRef = useRef(0);

  const activeConv = conversations.find((c) => c.id === conversationId) || null;
  const otherUser = activeConv?.other_user || null;

  const loadConversations = useCallback(async () => {
    if (!user?.id) return;
    try {
      const list = await getConversations(user.id);
      setConversations(list);
    } catch (err) {
      toast.error(err.message || 'Could not load conversations');
    } finally {
      setLoadingConvs(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Search users for new DM modal
  useEffect(() => {
    if (!newChatOpen || !debouncedUserQuery.trim()) {
      setFoundUsers([]);
      return;
    }
    searchUsers(debouncedUserQuery)
      .then((res) => setFoundUsers(res.filter((u) => u.id !== user?.id)))
      .catch(() => setFoundUsers([]));
  }, [debouncedUserQuery, newChatOpen, user?.id]);

  // Load messages + subscribe to Realtime inserts, updates & typing broadcast
  useEffect(() => {
    if (!conversationId || !user?.id) {
      setMessages([]);
      return undefined;
    }

    let cancelled = false;
    setLoadingMsgs(true);
    setTypingUser(null);

    getMessages(conversationId)
      .then((data) => {
        if (!cancelled) {
          setMessages(data);
          markConversationRead(conversationId, user.id)
            .then(() => refreshCounts(user.id))
            .catch(() => {});
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMsgs(false);
      });

    const channel = supabase
      .channel(`dm-${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'direct_messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const incoming = payload.new;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
          if (incoming.sender_id !== user.id) {
            markConversationRead(conversationId, user.id).catch(() => {});
          }
          loadConversations();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'direct_messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === payload.new.id ? payload.new : m))
          );
        }
      )
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload.userId !== user.id) {
          setTypingUser(payload.username);
          setTimeout(() => setTypingUser(null), 2500);
        }
      })
      .subscribe();

    typingChannelRef.current = channel;

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
      typingChannelRef.current = null;
    };
  }, [conversationId, user?.id, loadConversations, refreshCounts]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typingUser]);

  const emitTyping = () => {
    const now = Date.now();
    if (now - lastTypingEmitRef.current < 1500) return;
    lastTypingEmitRef.current = now;
    typingChannelRef.current?.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId: user?.id, username: profile?.username || 'Someone' },
    });
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !conversationId || !user) return;
    const draft = text;
    setText('');
    setSending(true);
    try {
      const msg = await sendMessage({
        conversationId,
        senderId: user.id,
        content: draft,
      });
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      loadConversations();
    } catch (err) {
      setText(draft);
      toast.error(err.message || 'Could not send message');
    } finally {
      setSending(false);
    }
  };

  const handleMediaUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !conversationId || !user) return;
    setSending(true);
    try {
      const media = await uploadToCloudinary(file, {
        folder: `nexagram/messages/${conversationId}`,
      });
      const msg = await sendMessage({
        conversationId,
        senderId: user.id,
        media,
      });
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      loadConversations();
    } catch (err) {
      toast.error(err.message || 'Could not upload media');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMsg = async (msgId) => {
    try {
      await deleteMessage(msgId);
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, is_deleted: true, content: '', media_url: null } : m))
      );
    } catch (err) {
      toast.error(err.message || 'Could not delete message');
    }
  };

  const startChatWith = async (targetUser) => {
    try {
      const id = await getOrCreateDmConversation(targetUser.id);
      setNewChatOpen(false);
      setUserQuery('');
      await loadConversations();
      navigate(`/messages/${id}`);
    } catch (err) {
      toast.error(err.message || 'Could not start chat');
    }
  };

  const filteredConvs = conversations.filter((c) => {
    const q = convSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.other_user?.username?.toLowerCase().includes(q) ||
      c.other_user?.full_name?.toLowerCase().includes(q) ||
      c.name?.toLowerCase().includes(q)
    );
  });

  const isOtherOnline = otherUser
    ? onlineUserIds.has(otherUser.id) || isUserOnline(otherUser.last_seen_at)
    : false;
  const otherLastReadMs = activeConv?.other_member?.last_read_at
    ? new Date(activeConv.other_member.last_read_at).getTime()
    : 0;

  return (
    <div className="h-full flex bg-white dark:bg-[#09090b] overflow-hidden">
      {/* Conversations list */}
      <div
        className={`w-full md:w-80 lg:w-96 border-r border-zinc-200 dark:border-zinc-800 flex flex-col shrink-0 ${
          conversationId ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-extrabold">{profile?.username || 'Messages'}</h1>
            <button
              onClick={() => setNewChatOpen(true)}
              className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              title="New message"
            >
              <SquarePen className="w-5 h-5" />
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={convSearch}
              onChange={(e) => setConvSearch(e.target.value)}
              placeholder="Search conversations…"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loadingConvs ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
            </div>
          ) : filteredConvs.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500 space-y-3">
              <MessageCircle className="w-10 h-10 mx-auto opacity-40" />
              <p>No conversations yet.</p>
              <button
                onClick={() => setNewChatOpen(true)}
                className="text-fuchsia-500 font-bold hover:underline cursor-pointer"
              >
                Start a chat
              </button>
            </div>
          ) : (
            filteredConvs.map((c) => {
              const u = c.other_user;
              const online = u && (onlineUserIds.has(u.id) || isUserOnline(u.last_seen_at));
              const active = c.id === conversationId;
              return (
                <button
                  key={c.id}
                  onClick={() => navigate(`/messages/${c.id}`)}
                  className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-zinc-100 dark:bg-zinc-800/80'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-900'
                  }`}
                >
                  <Avatar
                    src={u?.avatar_url}
                    name={u?.full_name || u?.username || 'Chat'}
                    size="md"
                    online={online}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className={`text-sm truncate ${c.has_unread ? 'font-extrabold' : 'font-semibold'}`}>
                        {u?.username || c.name || 'Conversation'}
                      </p>
                      <span className="text-[11px] text-zinc-400 shrink-0">
                        {timeAgo(c.last_message_at)}
                      </span>
                    </div>
                    <p
                      className={`text-xs truncate mt-0.5 ${
                        c.has_unread ? 'text-zinc-900 dark:text-zinc-100 font-semibold' : 'text-zinc-500'
                      }`}
                    >
                      {c.last_message_preview || 'Say hello!'}
                    </p>
                  </div>
                  {c.has_unread && <span className="w-2.5 h-2.5 rounded-full bg-sky-500 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active chat pane */}
      <div className={`flex-1 flex flex-col min-w-0 ${!conversationId ? 'hidden md:flex' : 'flex'}`}>
        {!conversationId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3 text-zinc-500">
            <div className="w-20 h-20 rounded-full border-2 border-zinc-200 dark:border-zinc-800 flex items-center justify-center">
              <MessageCircle className="w-9 h-9" />
            </div>
            <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Your messages</h2>
            <p className="text-sm max-w-xs">
              Send real-time text, photo, and video messages privately to anyone on Nexagram.
            </p>
            <button
              onClick={() => setNewChatOpen(true)}
              className="px-5 py-2.5 rounded-xl nexa-gradient text-white text-sm font-bold cursor-pointer"
            >
              Send message
            </button>
          </div>
        ) : (
          <>
            {/* Chat header */}
            <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-3 shrink-0">
              <button
                onClick={() => navigate('/messages')}
                className="md:hidden p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              {otherUser && (
                <Link to={`/profile/${otherUser.username}`} className="flex items-center gap-3 min-w-0">
                  <Avatar
                    src={otherUser.avatar_url}
                    name={otherUser.full_name || otherUser.username}
                    size="sm"
                    online={isOtherOnline}
                  />
                  <div className="min-w-0 leading-tight">
                    <p className="text-sm font-bold flex items-center gap-1 truncate">
                      {otherUser.username}
                      {otherUser.is_verified && <VerifiedBadge className="w-3.5 h-3.5" />}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {typingUser ? (
                        <span className="text-fuchsia-500 font-semibold">typing…</span>
                      ) : isOtherOnline ? (
                        'Active now'
                      ) : otherUser.last_seen_at ? (
                        `Active ${timeAgo(otherUser.last_seen_at, { addSuffix: true })}`
                      ) : (
                        'Offline'
                      )}
                    </p>
                  </div>
                </Link>
              )}
            </div>

            {/* Messages list */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {loadingMsgs ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
                </div>
              ) : messages.length === 0 ? (
                <p className="text-center text-sm text-zinc-400 py-10">
                  No messages yet. Say hello!
                </p>
              ) : (
                messages.map((m) => {
                  const mine = m.sender_id === user?.id;
                  const seenByOther = mine && otherLastReadMs >= new Date(m.created_at).getTime();
                  return (
                    <div
                      key={m.id}
                      className={`flex items-end gap-2 group ${mine ? 'justify-end' : 'justify-start'}`}
                    >
                      {mine && !m.is_deleted && (
                        <button
                          onClick={() => handleDeleteMsg(m.id)}
                          className="p-1 text-zinc-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title="Delete message"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <div className={`max-w-[75%] space-y-1 ${mine ? 'items-end' : 'items-start'} flex flex-col`}>
                        <div
                          className={`rounded-2xl overflow-hidden text-sm ${
                            m.is_deleted
                              ? 'px-3.5 py-2 border border-dashed border-zinc-300 dark:border-zinc-700 text-zinc-400 italic'
                              : mine
                              ? 'nexa-gradient text-white rounded-br-sm'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-bl-sm'
                          }`}
                        >
                          {m.is_deleted ? (
                            'Message deleted'
                          ) : (
                            <>
                              {m.media_type === 'story_reply' && (
                                <p className="px-3.5 pt-2 text-[10px] uppercase tracking-wider opacity-80 font-bold">
                                  Replied to story
                                </p>
                              )}
                              {m.media_url && m.media_type === 'image' && (
                                <img
                                  src={optimizeImageUrl(m.media_url, { width: 640 })}
                                  alt="Attachment"
                                  loading="lazy"
                                  className="max-h-72 object-cover"
                                />
                              )}
                              {m.media_url && m.media_type === 'video' && (
                                <video
                                  src={optimizeVideoUrl(m.media_url, { width: 640 })}
                                  controls
                                  className="max-h-72"
                                />
                              )}
                              {m.content && (
                                <p className="px-3.5 py-2 whitespace-pre-wrap break-words">{m.content}</p>
                              )}
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-zinc-400 px-1">
                          <span>{formatMessageTime(m.created_at)}</span>
                          {mine && !m.is_deleted && (
                            seenByOther ? (
                              <CheckCheck className="w-3 h-3 text-sky-500" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2 shrink-0"
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending}
                className="p-2.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
                title="Send image or video"
              >
                <ImageIcon className="w-5 h-5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleMediaUpload}
                className="hidden"
              />
              <input
                type="text"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  emitTyping();
                }}
                placeholder="Message…"
                maxLength={2000}
                className="flex-1 px-4 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
              />
              <button
                type="submit"
                disabled={!text.trim() || sending}
                className="p-2.5 rounded-full nexa-gradient text-white disabled:opacity-40 cursor-pointer"
                aria-label="Send message"
              >
                {sending ? <Loader2 className="w-4.5 h-4.5 animate-spin" /> : <Send className="w-4.5 h-4.5" />}
              </button>
            </form>
          </>
        )}
      </div>

      {/* New Chat Modal */}
      <Modal open={newChatOpen} onClose={() => setNewChatOpen(false)} title="New message" maxWidth="max-w-sm">
        <div className="p-4 space-y-3">
          <input
            type="text"
            autoFocus
            value={userQuery}
            onChange={(e) => setUserQuery(e.target.value)}
            placeholder="Search username or name…"
            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
          />
          <div className="space-y-1 max-h-72 overflow-y-auto">
            {foundUsers.length === 0 ? (
              <p className="text-xs text-center text-zinc-500 py-8">
                {userQuery.trim() ? 'No users found' : 'Type a username to start chatting'}
              </p>
            ) : (
              foundUsers.map((u) => (
                <button
                  key={u.id}
                  onClick={() => startChatWith(u)}
                  className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left cursor-pointer"
                >
                  <Avatar src={u.avatar_url} name={u.full_name || u.username} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{u.username}</p>
                    <p className="text-xs text-zinc-500 truncate">{u.full_name}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
