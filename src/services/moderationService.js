import { supabase } from '../lib/supabase';

export async function getBlockedUsers(userId) {
  const { data, error } = await supabase
    .from('blocks')
    .select(
      'blocked_id, created_at, profile:profiles!blocks_blocked_id_fkey(id, username, full_name, avatar_url, is_verified)'
    )
    .eq('blocker_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((r) => ({ ...r.profile, blocked_at: r.created_at })).filter((p) => p.id);
}

export async function blockUser(blockerId, blockedId) {
  const { error } = await supabase.from('blocks').insert({
    blocker_id: blockerId,
    blocked_id: blockedId,
  });
  if (error && error.code !== '23505') throw error;
  // Also remove any follow relationships between the two users
  await Promise.all([
    supabase.from('follows').delete().eq('follower_id', blockerId).eq('following_id', blockedId),
    supabase.from('follows').delete().eq('follower_id', blockedId).eq('following_id', blockerId),
  ]);
}

export async function unblockUser(blockerId, blockedId) {
  const { error } = await supabase
    .from('blocks')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  if (error) throw error;
}

export async function submitReport({
  reporterId,
  reportedUserId = null,
  postId = null,
  reelId = null,
  commentId = null,
  reason,
  details = '',
}) {
  const { error } = await supabase.from('reports').insert({
    reporter_id: reporterId,
    reported_user_id: reportedUserId,
    post_id: postId,
    reel_id: reelId,
    comment_id: commentId,
    reason,
    details: details.trim(),
  });
  if (error) throw error;
}
