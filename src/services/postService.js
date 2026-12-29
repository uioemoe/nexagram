import { supabase } from '../lib/supabase';
import { extractHashtags, extractMentions } from '../utils/format';

const POST_SELECT = `
  id, user_id, caption, location, hide_likes, disable_comments,
  likes_count, comments_count, created_at, updated_at,
  author:profiles!posts_user_id_fkey(id, username, full_name, avatar_url, is_verified, is_private),
  media:post_media(id, media_url, public_id, media_type, thumbnail_url, alt_text, width, height, duration, sort_order)
`;

async function hydratePosts(rows, viewerId) {
  if (!rows || rows.length === 0) return [];
  const postIds = rows.map((p) => p.id);

  let likedSet = new Set();
  let savedSet = new Set();
  if (viewerId) {
    const [likesRes, savedRes] = await Promise.all([
      supabase.from('likes').select('post_id').eq('user_id', viewerId).in('post_id', postIds),
      supabase.from('saved_posts').select('post_id').eq('user_id', viewerId).in('post_id', postIds),
    ]);
    likedSet = new Set((likesRes.data || []).map((r) => r.post_id));
    savedSet = new Set((savedRes.data || []).map((r) => r.post_id));
  }

  return rows.map((post) => ({
    ...post,
    media: [...(post.media || [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    is_liked: likedSet.has(post.id),
    is_saved: savedSet.has(post.id),
  }));
}

export async function getHomeFeed({ viewerId, page = 0, pageSize = 8, mode = 'all' }) {
  const from = page * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('posts')
    .select(POST_SELECT)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (mode === 'following' && viewerId) {
    const { data: follows } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', viewerId);
    const ids = [viewerId, ...(follows || []).map((f) => f.following_id)];
    query = query.in('user_id', ids);
  }

  const { data, error } = await query;
  if (error) throw error;
  const posts = await hydratePosts(data, viewerId);
  return { posts, hasMore: (data || []).length === pageSize };
}

export async function getExplorePosts({ viewerId, page = 0, pageSize = 18 }) {
  const from = page * pageSize;
  const to = from + pageSize - 1;
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .order('likes_count', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);
  if (error) throw error;
  const posts = await hydratePosts(data, viewerId);
  return { posts, hasMore: (data || []).length === pageSize };
}

export async function getPostById(postId, viewerId) {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('id', postId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [hydrated] = await hydratePosts([data], viewerId);
  return hydrated;
}

export async function getUserPosts(userId, viewerId) {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return hydratePosts(data, viewerId);
}

export async function getSavedPosts(userId) {
  const { data, error } = await supabase
    .from('saved_posts')
    .select(`post_id, posts(${POST_SELECT})`)
    .eq('user_id', userId)
    .not('post_id', 'is', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const rows = (data || []).map((r) => r.posts).filter(Boolean);
  return hydratePosts(rows, userId);
}

export async function getTaggedPosts(userId, viewerId) {
  const { data, error } = await supabase
    .from('post_tags')
    .select(`posts(${POST_SELECT})`)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const rows = (data || []).map((r) => r.posts).filter(Boolean);
  return hydratePosts(rows, viewerId);
}

export async function getPostsByHashtag(tag, viewerId) {
  const clean = tag.toLowerCase().replace(/^#/, '');
  const { data: tagRow } = await supabase
    .from('hashtags')
    .select('id')
    .eq('name', clean)
    .maybeSingle();
  if (!tagRow) return [];

  const { data, error } = await supabase
    .from('post_hashtags')
    .select(`posts(${POST_SELECT})`)
    .eq('hashtag_id', tagRow.id)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw error;
  const rows = (data || []).map((r) => r.posts).filter(Boolean);
  return hydratePosts(rows, viewerId);
}

export async function createPost({
  userId,
  caption = '',
  location = '',
  hideLikes = false,
  disableComments = false,
  mediaItems = [],
}) {
  if (mediaItems.length === 0) {
    throw new Error('Add at least one photo or video.');
  }

  const { data: post, error: postError } = await supabase
    .from('posts')
    .insert({
      user_id: userId,
      caption: caption.trim(),
      location: location.trim(),
      hide_likes: hideLikes,
      disable_comments: disableComments,
    })
    .select()
    .single();
  if (postError) throw postError;

  const mediaRows = mediaItems.map((m, idx) => ({
    post_id: post.id,
    media_url: m.url,
    public_id: m.publicId || null,
    media_type: m.mediaType,
    thumbnail_url: m.thumbnailUrl || null,
    alt_text: (m.altText || '').trim(),
    width: m.width || null,
    height: m.height || null,
    duration: m.duration || null,
    sort_order: idx,
  }));

  const { error: mediaError } = await supabase.from('post_media').insert(mediaRows);
  if (mediaError) {
    await supabase.from('posts').delete().eq('id', post.id);
    throw mediaError;
  }

  const hashtags = extractHashtags(caption);
  if (hashtags.length > 0) {
    await supabase.rpc('sync_post_hashtags', {
      p_post_id: post.id,
      p_hashtags: hashtags,
    });
  }

  // Link @mentioned users in post_tags for Tagged tab & notifications
  const mentions = extractMentions(caption);
  if (mentions.length > 0) {
    const { data: mentionedProfiles } = await supabase
      .from('profiles')
      .select('id')
      .in('username', mentions);
    if (mentionedProfiles?.length) {
      await supabase
        .from('post_tags')
        .insert(mentionedProfiles.map((p) => ({ post_id: post.id, user_id: p.id })))
        .then(() => {});
    }
  }

  return getPostById(post.id, userId);
}

export async function updatePost(postId, { caption, location, hideLikes, disableComments }) {
  const { data, error } = await supabase
    .from('posts')
    .update({
      caption: caption.trim(),
      location: location.trim(),
      hide_likes: hideLikes,
      disable_comments: disableComments,
    })
    .eq('id', postId)
    .select()
    .single();
  if (error) throw error;

  const hashtags = extractHashtags(caption);
  await supabase.rpc('sync_post_hashtags', {
    p_post_id: postId,
    p_hashtags: hashtags,
  });
  return data;
}

export async function deletePost(postId) {
  const { error } = await supabase.from('posts').delete().eq('id', postId);
  if (error) throw error;
}

export async function togglePostLike(userId, postId, currentlyLiked) {
  if (currentlyLiked) {
    const { error } = await supabase
      .from('likes')
      .delete()
      .eq('user_id', userId)
      .eq('post_id', postId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase.from('likes').insert({ user_id: userId, post_id: postId });
  if (error && error.code !== '23505') throw error;
  return true;
}

export async function togglePostSave(userId, postId, currentlySaved) {
  if (currentlySaved) {
    const { error } = await supabase
      .from('saved_posts')
      .delete()
      .eq('user_id', userId)
      .eq('post_id', postId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase
    .from('saved_posts')
    .insert({ user_id: userId, post_id: postId });
  if (error && error.code !== '23505') throw error;
  return true;
}

export async function getComments({ postId, reelId }) {
  let query = supabase
    .from('comments')
    .select(
      'id, user_id, post_id, reel_id, parent_id, content, likes_count, created_at, author:profiles!comments_user_id_fkey(id, username, full_name, avatar_url, is_verified)'
    )
    .order('created_at', { ascending: true });

  if (postId) query = query.eq('post_id', postId);
  else if (reelId) query = query.eq('reel_id', reelId);
  else return [];

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function addComment({ userId, postId = null, reelId = null, parentId = null, content }) {
  const { data, error } = await supabase
    .from('comments')
    .insert({
      user_id: userId,
      post_id: postId,
      reel_id: reelId,
      parent_id: parentId,
      content: content.trim(),
    })
    .select(
      'id, user_id, post_id, reel_id, parent_id, content, likes_count, created_at, author:profiles!comments_user_id_fkey(id, username, full_name, avatar_url, is_verified)'
    )
    .single();
  if (error) throw error;
  return data;
}

export async function deleteComment(commentId) {
  const { error } = await supabase.from('comments').delete().eq('id', commentId);
  if (error) throw error;
}
