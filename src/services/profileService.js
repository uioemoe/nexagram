import { supabase } from '../lib/supabase';
import { normalizeWebsiteUrl } from '../utils/validation';

export async function getProfileByUsername(username) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username.trim().toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getProfileById(id) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(userId, updates) {
  const payload = { ...updates };
  if (payload.username !== undefined) {
    payload.username = payload.username.trim().toLowerCase();
  }
  if (payload.website !== undefined) {
    payload.website = normalizeWebsiteUrl(payload.website);
  }
  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getFollowStatus(viewerId, targetProfile) {
  if (!viewerId || !targetProfile || viewerId === targetProfile.id) {
    return { isFollowing: false, isRequested: false, followsMe: false };
  }
  const [followingRes, reqRes, followsMeRes] = await Promise.all([
    supabase
      .from('follows')
      .select('follower_id')
      .eq('follower_id', viewerId)
      .eq('following_id', targetProfile.id)
      .maybeSingle(),
    supabase
      .from('follow_requests')
      .select('id, status')
      .eq('requester_id', viewerId)
      .eq('target_id', targetProfile.id)
      .eq('status', 'pending')
      .maybeSingle(),
    supabase
      .from('follows')
      .select('follower_id')
      .eq('follower_id', targetProfile.id)
      .eq('following_id', viewerId)
      .maybeSingle(),
  ]);
  return {
    isFollowing: Boolean(followingRes.data),
    isRequested: Boolean(reqRes.data),
    followsMe: Boolean(followsMeRes.data),
  };
}

export async function followUser(followerId, targetProfile) {
  if (targetProfile.is_private) {
    const { error } = await supabase.from('follow_requests').upsert(
      {
        requester_id: followerId,
        target_id: targetProfile.id,
        status: 'pending',
      },
      { onConflict: 'requester_id,target_id' }
    );
    if (error) throw error;
    return { status: 'requested' };
  }
  const { error } = await supabase.from('follows').insert({
    follower_id: followerId,
    following_id: targetProfile.id,
  });
  if (error && error.code !== '23505') throw error;
  return { status: 'following' };
}

export async function unfollowUser(followerId, targetId) {
  await Promise.all([
    supabase
      .from('follows')
      .delete()
      .eq('follower_id', followerId)
      .eq('following_id', targetId),
    supabase
      .from('follow_requests')
      .delete()
      .eq('requester_id', followerId)
      .eq('target_id', targetId),
  ]);
}

export async function getFollowers(userId, limit = 50) {
  const { data, error } = await supabase
    .from('follows')
    .select('created_at, profile:profiles!follows_follower_id_fkey(id, username, full_name, avatar_url, is_verified, is_private)')
    .eq('following_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []).map((row) => row.profile).filter(Boolean);
}

export async function getFollowing(userId, limit = 50) {
  const { data, error } = await supabase
    .from('follows')
    .select('created_at, profile:profiles!follows_following_id_fkey(id, username, full_name, avatar_url, is_verified, is_private)')
    .eq('follower_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []).map((row) => row.profile).filter(Boolean);
}

export async function getSuggestedProfiles(viewerId, limit = 6) {
  let excludeIds = viewerId ? [viewerId] : [];
  if (viewerId) {
    const { data: following } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', viewerId);
    excludeIds = [...excludeIds, ...(following || []).map((r) => r.following_id)];
  }
  let query = supabase
    .from('profiles')
    .select('id, username, full_name, avatar_url, is_verified, is_private, followers_count, posts_count')
    .order('followers_count', { ascending: false })
    .limit(limit + excludeIds.length);

  const { data, error } = await query;
  if (error) throw error;
  const excludeSet = new Set(excludeIds);
  return (data || []).filter((p) => !excludeSet.has(p.id)).slice(0, limit);
}

export async function getPendingFollowRequests(userId) {
  const { data, error } = await supabase
    .from('follow_requests')
    .select('id, created_at, requester:profiles!follow_requests_requester_id_fkey(id, username, full_name, avatar_url, is_verified)')
    .eq('target_id', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function respondToFollowRequest(requestId, accept) {
  const { error } = await supabase.rpc('respond_follow_request', {
    p_request_id: requestId,
    p_accept: accept,
  });
  if (error) throw error;
}

export async function deleteMyAccount() {
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
}
