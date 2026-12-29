import { supabase } from '../lib/supabase';

export async function getNotifications(userId, limit = 50) {
  const { data, error } = await supabase
    .from('notifications')
    .select(`
      id, recipient_id, actor_id, type, post_id, reel_id, comment_id, story_id, conversation_id,
      message, is_read, created_at,
      actor:profiles!notifications_actor_id_fkey(id, username, full_name, avatar_url, is_verified),
      post:posts!notifications_post_id_fkey(id, media:post_media(media_url, media_type, thumbnail_url, sort_order))
    `)
    .eq('recipient_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function markNotificationRead(id) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', id);
  if (error) throw error;
}

export async function markAllNotificationsRead(userId) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('recipient_id', userId)
    .eq('is_read', false);
  if (error) throw error;
}

export async function deleteNotification(id) {
  const { error } = await supabase.from('notifications').delete().eq('id', id);
  if (error) throw error;
}
