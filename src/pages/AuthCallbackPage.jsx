import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/useAuthStore';

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const ensureProfile = useAuthStore((s) => s.ensureProfile);

  useEffect(() => {
    let active = true;
    async function finishAuth() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;
      if (session?.user) {
        await ensureProfile(session.user);
        navigate('/', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
    const timer = setTimeout(finishAuth, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [navigate, ensureProfile]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-white dark:bg-[#09090b]">
      <Loader2 className="w-7 h-7 animate-spin text-fuchsia-500" />
      <p className="text-sm text-zinc-500 font-medium">Completing sign-in…</p>
    </div>
  );
}
