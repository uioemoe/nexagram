import { supabase } from '../lib/supabase';

const REEL_SELECT = `
  id, user_id, video_url, public_id, thumbnail_url, caption, sound_name,
  duration, width, height, likes_count, comments_count, views_count, created_at,
  author:profiles!reels_user_id_fkey(id, username, full_name, avatar_url, is_verified, is_private)
`;

async function hydrateReels(rows, viewerId) {
  if (!rows?.length) return [];
  const ids = rows.map((r) => r.id);
  let likedSet = new Set();
  let savedSet = new Set();
  let followingSet = new Set();

  if (viewerId) {
    const authorIds = [...new Set(rows.map((r) => r.user_id))];
    const [likesRes, savedRes, followsRes] = await Promise.all([
      supabase.from('likes').select('reel_id').eq('user_id', viewerId).in('reel_id', ids),
      supabase.from('saved_posts').select('reel_id').eq('user_id', viewerId).in('reel_id', ids),
      supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', viewerId)
        .in('following_id', authorIds),
    ]);
    likedSet = new Set((likesRes.data || []).map((r) => r.reel_id));
    savedSet = new Set((savedRes.data || []).map((r) => r.reel_id));
    followingSet = new Set((followsRes.data || []).map((r) => r.following_id));
  }

  return rows.map((r) => ({
    ...r,
    is_liked: likedSet.has(r.id),
    is_saved: savedSet.has(r.id),
    is_following_author: followingSet.has(r.user_id),
  }));
}

export async function getReelsFeed({ viewerId, page = 0, pageSize = 8 }) {
  const from = page * pageSize;
  const to = from + pageSize - 1;
  const { data, error } = await supabase
    .from('reels')
    .select(REEL_SELECT)
    .order('created_at', { ascending: false })
    .range(from, to);
  if (error) throw error;
  const reels = await hydrateReels(data, viewerId);
  return { reels, hasMore: (data || []).length === pageSize };
}

export async function getUserReels(userId, viewerId) {
  const { data, error } = await supabase
    .from('reels')
    .select(REEL_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return hydrateReels(data, viewerId);
}

export async function createReel({ userId, media, caption = '', soundName = 'Original Audio' }) {
  const { data, error } = await supabase
    .from('reels')
    .insert({
      user_id: userId,
      video_url: media.url,
      public_id: media.publicId || null,
      thumbnail_url: media.thumbnailUrl || null,
      caption: caption.trim(),
      sound_name: soundName.trim() || 'Original Audio',
      duration: media.duration || null,
      width: media.width || null,
      height: media.height || null,
    })
    .select(REEL_SELECT)
    .single();
  if (error) throw error;
  return { ...data, is_liked: false, is_saved: false, is_following_author: false };
}

export async function deleteReel(reelId) {
  const { error } = await supabase.from('reels').delete().eq('id', reelId);
  if (error) throw error;
}

export async function toggleReelLike(userId, reelId, currentlyLiked) {
  if (currentlyLiked) {
    const { error } = await supabase
      .from('likes')
      .delete()
      .eq('user_id', userId)
      .eq('reel_id', reelId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase.from('likes').insert({ user_id: userId, reel_id: reelId });
  if (error && error.code !== '23505') throw error;
  return true;
}

export async function toggleReelSave(userId, reelId, currentlySaved) {
  if (currentlySaved) {
    const { error } = await supabase
      .from('saved_posts')
      .delete()
      .eq('user_id', userId)
      .eq('reel_id', reelId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase.from('saved_posts').insert({ user_id: userId, reel_id: reelId });
  if (error && error.code !== '23505') throw error;
  return true;
}

export async function recordReelView(reelId) {
  await supabase.rpc('increment_reel_view', { p_reel_id: reelId });
}
