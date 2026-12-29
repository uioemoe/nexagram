import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { Button } from '../components/ui/Button';
import { validateEmail } from '../utils/validation';

export default function ForgotPasswordPage() {
  const { resetPasswordForEmail } = useAuthStore();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const err = validateEmail(email);
    if (err) return setError(err);

    setLoading(true);
    try {
      await resetPasswordForEmail(email.trim());
      setSent(true);
    } catch (e2) {
      setError(e2.message || 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-7 text-center space-y-4 shadow-xl shadow-black/5">
        <div className="w-14 h-14 mx-auto rounded-full bg-sky-100 dark:bg-sky-950/60 flex items-center justify-center text-sky-600 dark:text-sky-400">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-extrabold">Reset link sent</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          If an account exists for <strong>{email}</strong>, check your inbox for a password reset link.
        </p>
        <Link to="/login" className="block pt-2">
          <Button className="w-full">Back to login</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-7 shadow-xl shadow-black/5">
      <div className="mb-6">
        <h2 className="text-2xl font-extrabold tracking-tight">Reset password</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Enter your email and we&apos;ll send you a recovery link.
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="relative">
          <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40 focus:border-fuchsia-500"
          />
        </div>
        <Button type="submit" loading={loading} className="w-full py-3">
          Send reset link
        </Button>
      </form>

      <Link
        to="/login"
        className="mt-6 flex items-center justify-center gap-1.5 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to login
      </Link>
    </div>
  );
}
