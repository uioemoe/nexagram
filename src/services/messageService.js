import { supabase } from '../lib/supabase';

export async function getOrCreateDmConversation(otherUserId) {
  const { data, error } = await supabase.rpc('get_or_create_dm_conversation', {
    other_user_id: otherUserId,
  });
  if (error) throw error;
  return data;
}

export async function getConversations(userId) {
  const { data: memberships, error } = await supabase
    .from('conversation_members')
    .select(
      'conversation_id, last_read_at, muted, conversation:conversations(id, is_group, name, avatar_url, last_message_at, last_message_preview)'
    )
    .eq('user_id', userId);

  if (error) throw error;
  if (!memberships?.length) return [];

  const convIds = memberships.map((m) => m.conversation_id);
  const { data: allMembers, error: memErr } = await supabase
    .from('conversation_members')
    .select(
      'conversation_id, user_id, last_read_at, profile:profiles!conversation_members_user_id_fkey(id, username, full_name, avatar_url, is_verified, last_seen_at)'
    )
    .in('conversation_id', convIds);

  if (memErr) throw memErr;

  const membersByConv = new Map();
  for (const m of allMembers || []) {
    if (!membersByConv.has(m.conversation_id)) membersByConv.set(m.conversation_id, []);
    membersByConv.get(m.conversation_id).push(m);
  }

  return memberships
    .filter((m) => m.conversation)
    .map((m) => {
      const members = membersByConv.get(m.conversation_id) || [];
      const otherMember = members.find((x) => x.user_id !== userId) || null;
      const lastMsgTime = m.conversation.last_message_at
        ? new Date(m.conversation.last_message_at).getTime()
        : 0;
      const readTime = m.last_read_at ? new Date(m.last_read_at).getTime() : 0;
      return {
        ...m.conversation,
        my_last_read_at: m.last_read_at,
        other_member: otherMember,
        other_user: otherMember?.profile || null,
        has_unread: Boolean(m.conversation.last_message_preview) && lastMsgTime > readTime,
        members,
      };
    })
    .sort((a, b) => (b.last_message_at || '').localeCompare(a.last_message_at || ''));
}

export async function getMessages(conversationId, limit = 60) {
  const { data, error } = await supabase
    .from('direct_messages')
    .select(
      'id, conversation_id, sender_id, content, media_url, media_public_id, media_type, shared_post_id, shared_reel_id, shared_story_id, is_deleted, created_at'
    )
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function sendMessage({
  conversationId,
  senderId,
  content = '',
  media = null,
  mediaType = 'text',
  sharedPostId = null,
  sharedReelId = null,
  sharedStoryId = null,
}) {
  const { data, error } = await supabase
    .from('direct_messages')
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      content: content.trim(),
      media_url: media?.url || null,
      media_public_id: media?.publicId || null,
      media_type: media ? media.mediaType : mediaType,
      shared_post_id: sharedPostId,
      shared_reel_id: sharedReelId,
      shared_story_id: sharedStoryId,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteMessage(messageId) {
  const { error } = await supabase
    .from('direct_messages')
    .update({ is_deleted: true, content: '', media_url: null })
    .eq('id', messageId);
  if (error) throw error;
}

export async function markConversationRead(conversationId, userId) {
  await supabase
    .from('conversation_members')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);
}
