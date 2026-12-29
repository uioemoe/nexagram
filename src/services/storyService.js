import { supabase } from '../lib/supabase';

export async function getActiveStoryGroups(viewerId) {
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from('stories')
    .select(
      'id, user_id, media_url, public_id, media_type, thumbnail_url, caption, audience, views_count, expires_at, created_at, author:profiles!stories_user_id_fkey(id, username, full_name, avatar_url, is_verified)'
    )
    .gt('expires_at', nowIso)
    .order('created_at', { ascending: true });

  if (error) throw error;
  if (!data?.length) return [];

  let seenSet = new Set();
  if (viewerId) {
    const storyIds = data.map((s) => s.id);
    const { data: views } = await supabase
      .from('story_views')
      .select('story_id')
      .eq('viewer_id', viewerId)
      .in('story_id', storyIds);
    seenSet = new Set((views || []).map((v) => v.story_id));
  }

  const groupMap = new Map();
  for (const story of data) {
    if (!story.author) continue;
    const isSeen = seenSet.has(story.id);
    if (!groupMap.has(story.user_id)) {
      groupMap.set(story.user_id, {
        user: story.author,
        stories: [],
        hasUnseen: false,
        latestAt: story.created_at,
      });
    }
    const group = groupMap.get(story.user_id);
    group.stories.push({ ...story, is_seen: isSeen });
    if (!isSeen) group.hasUnseen = true;
    if (story.created_at > group.latestAt) group.latestAt = story.created_at;
  }

  const groups = Array.from(groupMap.values());
  // Current user first, then unseen groups, then latest
  groups.sort((a, b) => {
    if (a.user.id === viewerId) return -1;
    if (b.user.id === viewerId) return 1;
    if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
    return b.latestAt.localeCompare(a.latestAt);
  });
  return groups;
}

export async function createStory({ userId, media, caption = '', audience = 'public' }) {
  const { data, error } = await supabase
    .from('stories')
    .insert({
      user_id: userId,
      media_url: media.url,
      public_id: media.publicId || null,
      media_type: media.mediaType,
      thumbnail_url: media.thumbnailUrl || null,
      caption: caption.trim(),
      audience,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteStory(storyId) {
  const { error } = await supabase.from('stories').delete().eq('id', storyId);
  if (error) throw error;
}

export async function markStoryViewed(storyId, viewerId, reaction = undefined) {
  if (!viewerId) return;
  const payload = { story_id: storyId, viewer_id: viewerId };
  if (reaction !== undefined) payload.reaction = reaction;
  await supabase
    .from('story_views')
    .upsert(payload, { onConflict: 'story_id,viewer_id' });
}

export async function getStoryViewers(storyId) {
  const { data, error } = await supabase
    .from('story_views')
    .select('id, reaction, viewed_at, viewer:profiles!story_views_viewer_id_fkey(id, username, full_name, avatar_url, is_verified)')
    .eq('story_id', storyId)
    .order('viewed_at', { ascending: false });
  if (error) throw error;
  return data || [];
}
