import { create } from 'zustand';
import { persist } from 'zustand/middleware';

function applyTheme(theme) {
  if (typeof document === 'undefined') return;
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', isDark);
}

export const useThemeStore = create(
  persist(
    (set, get) => ({
      theme: 'dark',
      setTheme: (theme) => {
        applyTheme(theme);
        set({ theme });
      },
      toggleTheme: () => {
        const current = get().theme;
        const isDark = document.documentElement.classList.contains('dark');
        const next = current === 'system' ? (isDark ? 'light' : 'dark') : isDark ? 'light' : 'dark';
        applyTheme(next);
        set({ theme: next });
      },
      initTheme: () => {
        applyTheme(get().theme);
      },
    }),
    { name: 'nexagram-theme' }
  )
);
