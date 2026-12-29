# Nexagram

A full-stack Instagram-style social media application built with **React**, **Vite**, **Tailwind CSS**, **Supabase** (PostgreSQL, Auth, Realtime, RLS), and **Cloudinary** (unsigned image/video uploads & optimized delivery).

## Features

- **Authentication**: Email/password signup & login, email verification, forgot/reset password, Google OAuth, persistent sessions, protected routes, auto-created profiles.
- **Profiles**: Avatar upload, bio, website, followers/following lists, private/public account toggle, follow requests, posts/reels/tagged/saved tabs, block & report.
- **Home Feed**: For You & Following tabs, Story bar, multi-image/video Swiper carousels, double-tap like with heart burst, comments & nested replies, bookmarks, share links, infinite scroll, edit/delete posts.
- **Stories**: Photo & video stories with 24-hour expiration, full-screen viewer with progress bars, keyboard/tap navigation, emoji reactions, DM replies, viewer list for owners, audience settings.
- **Reels**: Full-screen vertical snap-scroll video feed, autoplay on active reel, pause/play, mute toggle, likes, comments, saves, shares, follow creator, view counts, Cloudinary video optimization.
- **Explore & Search**: Debounced search for accounts, hashtags, and posts; trending hashtags; recent searches; suggested accounts; Top Posts & Reels grid.
- **Real-time Direct Messages**: Supabase Realtime message sync, typing indicators (Broadcast), online status (Presence), read receipts, photo/video messages, message deletion, conversation search.
- **Notifications**: Live notifications for likes, comments, follows, follow requests (with inline confirm/decline), mentions/tags, story replies/reactions, and messages.
- **Settings & Security**: Edit profile, privacy toggle, notification prefs, light/dark/system theme, blocked users, change password, logout, permanent account deletion.

## Environment Variables

Copy `.env.example` to `.env` and fill in your credentials (never commit `.env` or add private API secrets):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
VITE_CLOUDINARY_CLOUD_NAME=your_cloud_name
VITE_CLOUDINARY_UPLOAD_PRESET=your_unsigned_preset
VITE_BASE_PATH=/
```

### Cloudinary Unsigned Upload Preset

1. Create a free account at [Cloudinary](https://cloudinary.com).
2. Go to **Settings → Upload → Upload presets → Add upload preset**.
3. Set **Signing Mode** to **Unsigned**.
4. Note your **Cloud name** and **Preset name** and add them to `.env` (and GitHub repository secrets).

### Supabase Auth Redirect URLs

In Supabase Dashboard → **Authentication → URL Configuration**, add:
- Local dev: `http://localhost:5173/auth/callback` and `http://localhost:5173/reset-password`
- Production (GitHub Pages): `https://<your-username>.github.io/<repo-name>/auth/callback` and `https://<your-username>.github.io/<repo-name>/reset-password`

To enable Google Sign-In, configure the Google provider under **Authentication → Providers**.

## Local Development

```bash
npm install
npm run dev
```

## Production Build & GitHub Pages Deployment

1. Push this repo to GitHub with branch `main`.
2. In your GitHub repo go to **Settings → Secrets and variables → Actions** and add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `VITE_CLOUDINARY_CLOUD_NAME`
   - `VITE_CLOUDINARY_UPLOAD_PRESET`
3. Go to **Settings → Pages → Build and deployment** and set Source to **GitHub Actions**.
4. Push to `main` — `.github/workflows/deploy.yml` builds with `VITE_BASE_PATH=/<repo-name>/` and publishes automatically.
5. `public/404.html` + `index.html` handle SPA deep-link redirects on GitHub Pages without colliding with Supabase `#access_token=` auth callbacks.

## Video Compression Tips for Low-End Devices

- Export videos as **MP4 (H.264 / AAC)** at **720p or 1080p** (30 fps, ~2–4 Mbps bitrate).
- Cloudinary delivery automatically applies `f_auto,q_auto:eco` transformations for smooth playback.
