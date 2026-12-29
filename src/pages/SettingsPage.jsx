import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Lock,
  Bell,
  Palette,
  Ban,
  LogOut,
  Trash2,
  Camera,
  Shield,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { CloudinaryBanner } from '../components/ui/CloudinaryBanner';
import { updateProfile, deleteMyAccount } from '../services/profileService';
import { getBlockedUsers, unblockUser } from '../services/moderationService';
import { uploadToCloudinary } from '../lib/cloudinary';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { toast } from '../store/useToastStore';
import { validateUsername, validatePassword } from '../utils/validation';

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user, profile, setProfile, updatePassword, signOut } = useAuthStore();
  const { theme, setTheme } = useThemeStore();
  const avatarInputRef = useRef(null);

  const [section, setSection] = useState('profile');
  const [username, setUsername] = useState(profile?.username || '');
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [website, setWebsite] = useState(profile?.website || '');
  const [isPrivate, setIsPrivate] = useState(Boolean(profile?.is_private));
  const [notifPrefs, setNotifPrefs] = useState(
    profile?.notification_prefs || {
      likes: true,
      comments: true,
      follows: true,
      messages: true,
      stories: true,
      mentions: true,
    }
  );
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const [blocked, setBlocked] = useState([]);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username || '');
      setFullName(profile.full_name || '');
      setBio(profile.bio || '');
      setWebsite(profile.website || '');
      setIsPrivate(Boolean(profile.is_private));
      if (profile.notification_prefs) setNotifPrefs(profile.notification_prefs);
    }
  }, [profile]);

  useEffect(() => {
    if (section === 'blocked' && user?.id) {
      getBlockedUsers(user.id).then(setBlocked).catch(() => {});
    }
  }, [section, user?.id]);

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setUploadingAvatar(true);
    try {
      const media = await uploadToCloudinary(file, { folder: `nexagram/avatars/${user.id}` });
      const updated = await updateProfile(user.id, {
        avatar_url: media.url,
        avatar_public_id: media.publicId,
      });
      setProfile(updated);
      toast.success('Profile photo updated');
    } catch (err) {
      toast.error(err.message || 'Could not upload avatar');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const err = validateUsername(username);
    if (err) return toast.error(err);
    setSaving(true);
    try {
      const updated = await updateProfile(user.id, {
        username,
        full_name: fullName.trim(),
        bio: bio.trim(),
        website: website.trim(),
      });
      setProfile(updated);
      toast.success('Profile saved');
    } catch (e2) {
      toast.error(e2.message || 'Could not save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePrivate = async () => {
    const next = !isPrivate;
    setIsPrivate(next);
    try {
      const updated = await updateProfile(user.id, { is_private: next });
      setProfile(updated);
      toast.success(next ? 'Account set to private' : 'Account set to public');
    } catch (err) {
      setIsPrivate(!next);
      toast.error(err.message || 'Failed');
    }
  };

  const handleTogglePref = async (key) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    try {
      const updated = await updateProfile(user.id, { notification_prefs: next });
      setProfile(updated);
    } catch {
      setNotifPrefs(notifPrefs);
    }
  };

  const handleThemeChange = async (nextTheme) => {
    setTheme(nextTheme);
    if (user?.id) {
      updateProfile(user.id, { theme_preference: nextTheme })
        .then(setProfile)
        .catch(() => {});
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const err = validatePassword(newPassword);
    if (err) return toast.error(err);
    if (newPassword !== confirmPassword) return toast.error('Passwords do not match');
    setChangingPass(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated');
    } catch (e2) {
      toast.error(e2.message || 'Could not change password');
    } finally {
      setChangingPass(false);
    }
  };

  const handleUnblock = async (blockedId) => {
    try {
      await unblockUser(user.id, blockedId);
      setBlocked((prev) => prev.filter((b) => b.id !== blockedId));
      toast.success('User unblocked');
    } catch (err) {
      toast.error(err.message || 'Failed to unblock');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== 'DELETE') return toast.error('Type DELETE to confirm');
    setDeleting(true);
    try {
      await deleteMyAccount();
      await signOut();
      toast.info('Your account has been permanently deleted.');
      navigate('/signup', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Could not delete account');
    } finally {
      setDeleting(false);
    }
  };

  const nav = [
    { id: 'profile', label: 'Edit Profile', icon: User },
    { id: 'privacy', label: 'Privacy', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'blocked', label: 'Blocked', icon: Ban },
    { id: 'account', label: 'Security & Account', icon: Shield },
  ];

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6">
      <h1 className="text-2xl font-extrabold tracking-tight mb-6">Settings</h1>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Menu */}
        <aside className="md:w-56 shrink-0 flex md:flex-col gap-1 overflow-x-auto no-scrollbar pb-2 md:pb-0">
          {nav.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setSection(id)}
              className={`shrink-0 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                section === id
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </aside>

        {/* Panel */}
        <div className="flex-1 bg-white dark:bg-[#0f0f13] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 space-y-6">
          {section === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <CloudinaryBanner />
              <div className="flex items-center gap-4">
                <div className="relative">
                  <Avatar src={profile?.avatar_url} name={fullName || username} size="xl" />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="absolute bottom-0 right-0 w-8 h-8 rounded-full nexa-gradient text-white flex items-center justify-center ring-2 ring-white dark:ring-[#0f0f13] cursor-pointer"
                    title="Change photo"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                </div>
                <div>
                  <p className="font-bold">{profile?.username}</p>
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="text-xs font-bold text-sky-500 hover:underline cursor-pointer"
                  >
                    {uploadingAvatar ? 'Uploading…' : 'Change profile photo'}
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-500 mb-1">Username</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-500 mb-1">Full name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-500 mb-1">Bio</label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={3}
                  maxLength={300}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-500 mb-1">Website</label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://yoursite.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
                />
              </div>

              <Button type="submit" loading={saving}>
                Save changes
              </Button>
            </form>
          )}

          {section === 'privacy' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold">Privacy settings</h2>
              <label className="flex items-start justify-between gap-4 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 cursor-pointer">
                <div>
                  <p className="font-bold text-sm">Private account</p>
                  <p className="text-xs text-zinc-500 mt-1">
                    When your account is private, only people you approve can see your posts,
                    reels, and followers list.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={handleTogglePrivate}
                  className="w-5 h-5 mt-1 accent-fuchsia-500 shrink-0"
                />
              </label>
            </div>
          )}

          {section === 'notifications' && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold mb-2">Notification preferences</h2>
              {[
                ['likes', 'Likes on your posts and reels'],
                ['comments', 'Comments and replies'],
                ['follows', 'New followers and follow requests'],
                ['messages', 'Direct messages'],
                ['stories', 'Story replies and reactions'],
                ['mentions', 'Mentions and photo tags'],
              ].map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 cursor-pointer text-sm"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(notifPrefs[key])}
                    onChange={() => handleTogglePref(key)}
                    className="w-4 h-4 accent-fuchsia-500"
                  />
                </label>
              ))}
            </div>
          )}

          {section === 'appearance' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold">Theme</h2>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                  { id: 'system', label: 'System', icon: Monitor },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => handleThemeChange(id)}
                    className={`p-4 rounded-2xl border flex flex-col items-center gap-2 text-sm font-semibold transition-all cursor-pointer ${
                      theme === id
                        ? 'border-fuchsia-500 bg-fuchsia-50 dark:bg-fuchsia-950/30 text-fuchsia-600 dark:text-fuchsia-300'
                        : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {section === 'blocked' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold">Blocked accounts</h2>
              {blocked.length === 0 ? (
                <p className="text-sm text-zinc-500">You haven&apos;t blocked anyone.</p>
              ) : (
                <div className="space-y-2.5">
                  {blocked.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar src={b.avatar_url} name={b.username} size="sm" />
                        <div>
                          <p className="text-sm font-bold">{b.username}</p>
                          <p className="text-xs text-zinc-500">{b.full_name}</p>
                        </div>
                      </div>
                      <Button variant="secondary" size="xs" onClick={() => handleUnblock(b.id)}>
                        Unblock
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'account' && (
            <div className="space-y-8">
              <form onSubmit={handleChangePassword} className="space-y-4">
                <h2 className="text-lg font-bold">Change password</h2>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
                />
                <Button type="submit" loading={changingPass}>
                  Update password
                </Button>
              </form>

              <div className="border-t border-zinc-200 dark:border-zinc-800 pt-6 flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm">Log out</p>
                  <p className="text-xs text-zinc-500">Signed in as {user?.email}</p>
                </div>
                <Button variant="outline" onClick={() => signOut().then(() => navigate('/login'))}>
                  <LogOut className="w-4 h-4" />
                  Log out
                </Button>
              </div>

              <div className="border-t border-rose-200 dark:border-rose-900/60 pt-6 space-y-3">
                <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400">Danger zone</h3>
                <p className="text-xs text-zinc-500">
                  Permanently delete your Nexagram account and all posts, reels, stories, and messages.
                  Type <strong>DELETE</strong> to confirm.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder="Type DELETE"
                    className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-rose-300 dark:border-rose-900 text-sm"
                  />
                  <Button
                    variant="danger"
                    loading={deleting}
                    disabled={deleteConfirm !== 'DELETE'}
                    onClick={handleDeleteAccount}
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete account
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
