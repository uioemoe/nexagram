import { create } from 'zustand';
import { supabase } from '../lib/supabase';

let realtimeChannel = null;

export const useRealtimeStore = create((set, get) => ({
  unreadNotifications: 0,
  unreadMessages: 0,
  pendingFollowRequests: 0,
  onlineUserIds: new Set(),

  refreshCounts: async (userId) => {
    if (!userId) {
      set({ unreadNotifications: 0, unreadMessages: 0, pendingFollowRequests: 0 });
      return;
    }

    const [notifRes, reqRes, membersRes] = await Promise.all([
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', userId)
        .eq('is_read', false),
      supabase
        .from('follow_requests')
        .select('id', { count: 'exact', head: true })
        .eq('target_id', userId)
        .eq('status', 'pending'),
      supabase
        .from('conversation_members')
        .select('conversation_id, last_read_at, conversations(last_message_at)')
        .eq('user_id', userId),
    ]);

    let unreadConvCount = 0;
    if (!membersRes.error && membersRes.data) {
      unreadConvCount = membersRes.data.filter((m) => {
        const lastMsg = m.conversations?.last_message_at;
        if (!lastMsg) return false;
        return new Date(lastMsg).getTime() > new Date(m.last_read_at || 0).getTime();
      }).length;
    }

    set({
      unreadNotifications: notifRes.count || 0,
      pendingFollowRequests: reqRes.count || 0,
      unreadMessages: unreadConvCount,
    });
  },

  subscribe: (userId) => {
    if (!userId) return;
    get().unsubscribe();
    get().refreshCounts(userId);

    realtimeChannel = supabase
      .channel(`nexagram-global-${userId}`, {
        config: { presence: { key: userId } },
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        () => get().refreshCounts(userId)
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'follow_requests',
          filter: `target_id=eq.${userId}`,
        },
        () => get().refreshCounts(userId)
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'direct_messages',
        },
        () => get().refreshCounts(userId)
      )
      .on('presence', { event: 'sync' }, () => {
        const state = realtimeChannel.presenceState();
        const ids = new Set(Object.keys(state));
        set({ onlineUserIds: ids });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await realtimeChannel.track({ online_at: new Date().toISOString() });
        }
      });
  },

  unsubscribe: () => {
    if (realtimeChannel) {
      supabase.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }
  },

  decrementNotifications: (by = 1) =>
    set((s) => ({ unreadNotifications: Math.max(0, s.unreadNotifications - by) })),
  clearNotifications: () => set({ unreadNotifications: 0 }),
  setUnreadMessages: (count) => set({ unreadMessages: Math.max(0, count) }),
}));
