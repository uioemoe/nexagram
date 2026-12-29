import { supabase } from '../lib/supabase';

export async function searchUsers(query, limit = 15) {
  const q = query.trim().replace(/^@/, '');
  if (!q) return [];
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, full_name, avatar_url, is_verified, is_private, followers_count')
    .or(`username.ilike.%${q}%,full_name.ilike.%${q}%`)
    .order('followers_count', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function searchHashtags(query, limit = 12) {
  const q = query.trim().replace(/^#/, '').toLowerCase();
  if (!q) return [];
  const { data, error } = await supabase
    .from('hashtags')
    .select('id, name, posts_count')
    .ilike('name', `%${q}%`)
    .order('posts_count', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function searchPostsByCaption(query, limit = 18) {
  const q = query.trim();
  if (!q) return [];
  const { data, error } = await supabase
    .from('posts')
    .select(
      'id, caption, likes_count, comments_count, created_at, author:profiles!posts_user_id_fkey(id, username, avatar_url, is_verified), media:post_media(id, media_url, media_type, thumbnail_url, sort_order)'
    )
    .ilike('caption', `%${q}%`)
    .order('likes_count', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function getTrendingHashtags(limit = 10) {
  const { data, error } = await supabase
    .from('hashtags')
    .select('id, name, posts_count')
    .gt('posts_count', 0)
    .order('posts_count', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function getRecentSearches(userId, limit = 8) {
  if (!userId) return [];
  const { data, error } = await supabase
    .from('recent_searches')
    .select(
      'id, query, hashtag, created_at, user:profiles!recent_searches_searched_user_id_fkey(id, username, full_name, avatar_url, is_verified)'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function saveRecentSearch({ userId, query = '', searchedUserId = null, hashtag = null }) {
  if (!userId) return;
  await supabase.from('recent_searches').insert({
    user_id: userId,
    query: query.trim(),
    searched_user_id: searchedUserId,
    hashtag,
  });
}

export async function deleteRecentSearch(id) {
  await supabase.from('recent_searches').delete().eq('id', id);
}

export async function clearRecentSearches(userId) {
  await supabase.from('recent_searches').delete().eq('user_id', userId);
}
