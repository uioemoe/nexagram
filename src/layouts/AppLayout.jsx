import { Outlet, NavLink, Link, useLocation } from 'react-router-dom';
import {
  Home,
  Search,
  Film,
  MessageCircle,
  Heart,
  PlusSquare,
  Settings,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { useRealtimeStore } from '../store/useRealtimeStore';
import { Avatar } from '../components/ui/Avatar';
import { toast } from '../store/useToastStore';

function BrandMark({ compact = false }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 group px-2 py-1">
      <div className="w-9 h-9 rounded-xl nexa-gradient flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform shrink-0">
        <svg viewBox="0 0 64 64" className="w-5 h-5" fill="none">
          <rect x="12" y="12" width="40" height="40" rx="12" stroke="white" strokeWidth="5" />
          <circle cx="32" cy="32" r="9" stroke="white" strokeWidth="5" />
          <circle cx="44" cy="20" r="3" fill="white" />
        </svg>
      </div>
      {!compact && (
        <span className="text-xl font-extrabold tracking-tight nexa-gradient-text hidden xl:inline">
          Nexagram
        </span>
      )}
    </Link>
  );
}

export function AppLayout() {
  const { profile, signOut } = useAuthStore();
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const { unreadNotifications, unreadMessages } = useRealtimeStore();
  const location = useLocation();
  const isReelsPage = location.pathname.startsWith('/reels');
  const isMessagesPage = location.pathname.startsWith('/messages');

  const navItems = [
    { to: '/', label: 'Home', icon: Home, exact: true },
    { to: '/explore', label: 'Explore', icon: Search },
    { to: '/reels', label: 'Reels', icon: Film },
    { to: '/messages', label: 'Messages', icon: MessageCircle, badge: unreadMessages },
    { to: '/notifications', label: 'Notifications', icon: Heart, badge: unreadNotifications },
    { to: '/create', label: 'Create', icon: PlusSquare },
  ];

  const handleLogout = async () => {
    try {
      await signOut();
      toast.success('Signed out');
    } catch (err) {
      toast.error(err.message || 'Could not sign out');
    }
  };

  return (
    <div className="min-h-screen flex bg-zinc-50/70 dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100">
      {/* Desktop & Tablet Sidebar */}
      <aside className="hidden md:flex flex-col fixed top-0 left-0 h-screen w-[76px] xl:w-[244px] bg-white dark:bg-[#0c0c10] border-r border-zinc-200/80 dark:border-zinc-800/80 px-3 py-5 z-30 justify-between">
        <div className="space-y-6">
          <BrandMark />

          <nav className="space-y-1">
            {navItems.map(({ to, label, icon: Icon, exact, badge }) => (
              <NavLink
                key={to}
                to={to}
                end={exact}
                className={({ isActive }) =>
                  `relative flex items-center gap-3.5 px-3 py-3 rounded-2xl transition-all duration-150 group ${
                    isActive
                      ? 'bg-zinc-100 dark:bg-zinc-800/90 text-zinc-900 dark:text-white font-bold'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100 font-medium'
                  }`
                }
              >
                <div className="relative">
                  <Icon className="w-[23px] h-[23px] group-hover:scale-105 transition-transform" />
                  {badge > 0 && (
                    <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#0c0c10]">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </div>
                <span className="hidden xl:inline text-[15px]">{label}</span>
              </NavLink>
            ))}

            <NavLink
              to={profile ? `/profile/${profile.username}` : '/settings'}
              className={({ isActive }) =>
                `flex items-center gap-3.5 px-3 py-3 rounded-2xl transition-all duration-150 ${
                  isActive
                    ? 'bg-zinc-100 dark:bg-zinc-800/90 text-zinc-900 dark:text-white font-bold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50 font-medium'
                }`
              }
            >
              <Avatar src={profile?.avatar_url} name={profile?.full_name || profile?.username} size="xs" />
              <span className="hidden xl:inline text-[15px] truncate">
                {profile?.username || 'Profile'}
              </span>
            </NavLink>
          </nav>
        </div>

        <div className="space-y-1 pt-4 border-t border-zinc-200/70 dark:border-zinc-800/70">
          <button
            onClick={toggleTheme}
            className="w-full flex items-center gap-3.5 px-3 py-2.5 rounded-2xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
          >
            <Sun className="w-5 h-5 hidden dark:block shrink-0" />
            <Moon className="w-5 h-5 block dark:hidden shrink-0" />
            <span className="hidden xl:inline text-sm font-medium">Theme</span>
          </button>

          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex items-center gap-3.5 px-3 py-2.5 rounded-2xl transition-colors ${
                isActive
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
              }`
            }
          >
            <Settings className="w-5 h-5 shrink-0" />
            <span className="hidden xl:inline text-sm font-medium">Settings</span>
          </NavLink>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3.5 px-3 py-2.5 rounded-2xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span className="hidden xl:inline text-sm font-medium">Log out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      {!isReelsPage && !isMessagesPage && (
        <header className="md:hidden fixed top-0 left-0 right-0 h-14 bg-white/90 dark:bg-[#0c0c10]/90 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80 px-3 flex items-center justify-between z-30">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg nexa-gradient flex items-center justify-center">
              <svg viewBox="0 0 64 64" className="w-4.5 h-4.5" fill="none">
                <rect x="12" y="12" width="40" height="40" rx="12" stroke="white" strokeWidth="5" />
                <circle cx="32" cy="32" r="9" stroke="white" strokeWidth="5" />
                <circle cx="44" cy="20" r="3" fill="white" />
              </svg>
            </div>
            <span className="text-lg font-extrabold nexa-gradient-text tracking-tight">
              Nexagram
            </span>
          </Link>

          <div className="flex items-center gap-1">
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-full text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Sun className="w-5 h-5 hidden dark:block" />
              <Moon className="w-5 h-5 block dark:hidden" />
            </button>
            <Link
              to="/notifications"
              className="relative p-2 rounded-full text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Heart className="w-5.5 h-5.5" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#0c0c10]" />
              )}
            </Link>
            <Link
              to="/messages"
              className="relative p-2 rounded-full text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <MessageCircle className="w-5.5 h-5.5" />
              {unreadMessages > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#0c0c10]">
                  {unreadMessages > 9 ? '9+' : unreadMessages}
                </span>
              )}
            </Link>
          </div>
        </header>
      )}

      {/* Main content area */}
      <main
        className={`flex-1 md:ml-[76px] xl:ml-[244px] min-w-0 ${
          isReelsPage
            ? 'h-screen overflow-hidden'
            : isMessagesPage
            ? 'h-screen md:h-screen pb-14 md:pb-0'
            : 'pt-14 md:pt-0 pb-20 md:pb-8'
        }`}
      >
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-[#0c0c10]/95 backdrop-blur-md border-t border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-around px-2 pt-2 pb-safe z-30">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `p-2 rounded-xl transition-colors ${
              isActive ? 'text-zinc-900 dark:text-white' : 'text-zinc-500 dark:text-zinc-400'
            }`
          }
          aria-label="Home"
        >
          <Home className="w-6 h-6" />
        </NavLink>
        <NavLink
          to="/explore"
          className={({ isActive }) =>
            `p-2 rounded-xl transition-colors ${
              isActive ? 'text-zinc-900 dark:text-white' : 'text-zinc-500 dark:text-zinc-400'
            }`
          }
          aria-label="Explore"
        >
          <Search className="w-6 h-6" />
        </NavLink>
        <NavLink
          to="/create"
          className={({ isActive }) =>
            `p-2 rounded-xl transition-colors ${
              isActive ? 'text-fuchsia-500' : 'text-zinc-600 dark:text-zinc-300'
            }`
          }
          aria-label="Create"
        >
          <PlusSquare className="w-6 h-6" />
        </NavLink>
        <NavLink
          to="/reels"
          className={({ isActive }) =>
            `p-2 rounded-xl transition-colors ${
              isActive ? 'text-zinc-900 dark:text-white' : 'text-zinc-500 dark:text-zinc-400'
            }`
          }
          aria-label="Reels"
        >
          <Film className="w-6 h-6" />
        </NavLink>
        <NavLink
          to={profile ? `/profile/${profile.username}` : '/settings'}
          className={({ isActive }) =>
            `p-1 rounded-full transition-all ${
              isActive ? 'ring-2 ring-zinc-900 dark:ring-white' : ''
            }`
          }
          aria-label="Profile"
        >
          <Avatar src={profile?.avatar_url} name={profile?.full_name || profile?.username} size="xs" />
        </NavLink>
      </nav>
    </div>
  );
}
