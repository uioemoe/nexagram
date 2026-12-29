import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuthStore();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-white dark:bg-[#09090b] gap-4">
        <div className="w-12 h-12 rounded-2xl nexa-gradient flex items-center justify-center shadow-lg animate-pulse">
          <svg viewBox="0 0 64 64" className="w-7 h-7" fill="none">
            <rect x="12" y="12" width="40" height="40" rx="12" stroke="white" strokeWidth="5" />
            <circle cx="32" cy="32" r="9" stroke="white" strokeWidth="5" />
            <circle cx="44" cy="20" r="3" fill="white" />
          </svg>
        </div>
        <span className="text-sm font-medium text-zinc-500">Loading Nexagram…</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
