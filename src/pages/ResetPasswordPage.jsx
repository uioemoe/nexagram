import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { Button } from '../components/ui/Button';
import { toast } from '../store/useToastStore';
import { validatePassword } from '../utils/validation';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { updatePassword } = useAuthStore();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const err = validatePassword(password);
    if (err) return setError(err);
    if (password !== confirm) return setError('Passwords do not match.');

    setLoading(true);
    try {
      await updatePassword(password);
      toast.success('Password updated successfully!');
      navigate('/', { replace: true });
    } catch (e2) {
      setError(e2.message || 'Could not update password. Try requesting a new reset link.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-7 shadow-xl shadow-black/5">
      <h2 className="text-2xl font-extrabold tracking-tight mb-1">Choose new password</h2>
      <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6">
        Must be at least 8 characters long.
      </p>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="relative">
          <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
          />
        </div>
        <div className="relative">
          <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Confirm new password"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
          />
        </div>
        <Button type="submit" loading={loading} className="w-full py-3">
          Update password
        </Button>
      </form>
    </div>
  );
}
