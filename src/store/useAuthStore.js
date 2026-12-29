import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { useThemeStore } from './useThemeStore';

let heartbeatTimer = null;
let authSubscription = null;

function getRedirectUrl(path = '/auth/callback') {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  return `${window.location.origin}${base}${path}`;
}

export const useAuthStore = create((set, get) => ({
  session: null,
  user: null,
  profile: null,
  loading: true,
  initialized: false,

  fetchProfile: async (userId) => {
    if (!userId) {
      set({ profile: null });
      return null;
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Failed to fetch profile:', error.message);
      return null;
    }
    if (data) {
      set({ profile: data });
      if (data.theme_preference) {
        useThemeStore.getState().setTheme(data.theme_preference);
      }
    }
    return data;
  },

  ensureProfile: async (authUser) => {
    if (!authUser) return null;
    let profile = await get().fetchProfile(authUser.id);
    if (profile) return profile;

    // Fallback in case trigger hadn't completed yet
    const emailPrefix = (authUser.email || 'user').split('@')[0].toLowerCase().replace(/[^a-z0-9._]/g, '');
    const fallbackUsername =
      (emailPrefix.length >= 3 ? emailPrefix.slice(0, 20) : 'user') +
      authUser.id.replace(/-/g, '').slice(0, 6);

    const { data, error } = await supabase
      .from('profiles')
      .insert({
        id: authUser.id,
        username: fallbackUsername,
        full_name: authUser.user_metadata?.full_name || authUser.user_metadata?.name || '',
        avatar_url: authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || null,
      })
      .select()
      .single();

    if (!error && data) {
      set({ profile: data });
      return data;
    }
    return get().fetchProfile(authUser.id);
  },

  startHeartbeat: (userId) => {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    const ping = () => {
      if (!userId || document.visibilityState !== 'visible') return;
      supabase
        .from('profiles')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('id', userId)
        .then(() => {});
    };
    ping();
    heartbeatTimer = setInterval(ping, 2 * 60 * 1000);
  },

  stopHeartbeat: () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  },

  initialize: async () => {
    if (get().initialized) return;
    set({ initialized: true, loading: true });

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      set({ session, user: session?.user ?? null });
      if (session?.user) {
        await get().ensureProfile(session.user);
        get().startHeartbeat(session.user.id);
      }
    } catch (err) {
      console.error('Auth initialization error:', err);
    } finally {
      set({ loading: false });
    }

    if (authSubscription) authSubscription.unsubscribe();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      set({ session, user: session?.user ?? null });
      if (session?.user) {
        if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED') {
          await get().ensureProfile(session.user);
          get().startHeartbeat(session.user.id);
        }
      } else {
        set({ profile: null });
        get().stopHeartbeat();
      }
    });
    authSubscription = subscription;
  },

  signIn: async ({ email, password }) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data.user) {
      await get().ensureProfile(data.user);
      get().startHeartbeat(data.user.id);
    }
    return data;
  },

  signUp: async ({ email, password, username, fullName }) => {
    const cleanUsername = username.trim().toLowerCase();
    // Check username availability first for a friendly message
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', cleanUsername)
      .maybeSingle();
    if (existing) {
      throw new Error('That username is already taken. Try another one.');
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: getRedirectUrl('/auth/callback'),
        data: {
          username: cleanUsername,
          full_name: fullName.trim(),
        },
      },
    });
    if (error) throw error;
    if (data.session?.user) {
      await get().ensureProfile(data.session.user);
    }
    return data;
  },

  signInWithGoogle: async () => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getRedirectUrl('/auth/callback'),
      },
    });
    if (error) throw error;
    return data;
  },

  signOut: async () => {
    get().stopHeartbeat();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    set({ session: null, user: null, profile: null });
  },

  resetPasswordForEmail: async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getRedirectUrl('/reset-password'),
    });
    if (error) throw error;
  },

  updatePassword: async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  },

  setProfile: (profile) => set({ profile }),
}));
