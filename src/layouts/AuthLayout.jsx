import { Outlet } from 'react-router-dom';
import { Sun, Moon } from 'lucide-react';
import { useThemeStore } from '../store/useThemeStore';

export function AuthLayout() {
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-zinc-50 dark:bg-[#09090b] transition-colors">
      {/* Brand showcase panel (desktop) */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden items-center justify-center p-12 nexa-gradient text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.22),transparent_45%),radial-gradient(circle_at_80%_80%,rgba(0,0,0,0.25),transparent_50%)]" />
        <div className="relative max-w-md space-y-6">
          <div className="inline-flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30">
              <svg viewBox="0 0 64 64" className="w-7 h-7" fill="none">
                <rect x="12" y="12" width="40" height="40" rx="12" stroke="white" strokeWidth="5" />
                <circle cx="32" cy="32" r="9" stroke="white" strokeWidth="5" />
                <circle cx="44" cy="20" r="3" fill="white" />
              </svg>
            </div>
            <span className="text-3xl font-extrabold tracking-tight font-[var(--font-display)]">
              Nexagram
            </span>
          </div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Share every moment, reel, and story in real time.
          </h1>
          <p className="text-white/85 text-base leading-relaxed">
            Connect with creators, share multi-photo carousels, discover trending hashtags,
            and chat instantly with end-to-end Supabase security.
          </p>
          <div className="grid grid-cols-3 gap-3 pt-4">
            <div className="rounded-2xl bg-white/15 backdrop-blur-md p-3.5 border border-white/20">
              <p className="text-lg font-bold">24h</p>
              <p className="text-xs text-white/80">Stories</p>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-md p-3.5 border border-white/20">
              <p className="text-lg font-bold">HD</p>
              <p className="text-xs text-white/80">Reels</p>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-md p-3.5 border border-white/20">
              <p className="text-lg font-bold">Live</p>
              <p className="text-xs text-white/80">Messages</p>
            </div>
          </div>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10 relative">
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="absolute top-5 right-5 p-2.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <Sun className="w-4 h-4 hidden dark:block" />
          <Moon className="w-4 h-4 block dark:hidden" />
        </button>

        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center justify-center gap-2.5 mb-8">
            <div className="w-10 h-10 rounded-xl nexa-gradient flex items-center justify-center shadow-md">
              <svg viewBox="0 0 64 64" className="w-6 h-6" fill="none">
                <rect x="12" y="12" width="40" height="40" rx="12" stroke="white" strokeWidth="5" />
                <circle cx="32" cy="32" r="9" stroke="white" strokeWidth="5" />
                <circle cx="44" cy="20" r="3" fill="white" />
              </svg>
            </div>
            <span className="text-2xl font-extrabold nexa-gradient-text tracking-tight">
              Nexagram
            </span>
          </div>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
