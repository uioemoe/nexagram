import { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { submitReport } from '../../services/moderationService';
import { useAuthStore } from '../../store/useAuthStore';
import { toast } from '../../store/useToastStore';

const REASONS = [
  'Spam or misleading',
  'Harassment or bullying',
  'Hate speech or symbols',
  'Nudity or inappropriate content',
  'Violence or dangerous content',
  'Scam or impersonation',
  'Intellectual property violation',
  'Other',
];

export function ReportModal({ open, onClose, target }) {
  const user = useAuthStore((s) => s.user);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || !target) return;
    setSubmitting(true);
    try {
      await submitReport({
        reporterId: user.id,
        reportedUserId: target.userId || null,
        postId: target.postId || null,
        reelId: target.reelId || null,
        commentId: target.commentId || null,
        reason,
        details,
      });
      toast.success('Report submitted. Thank you for keeping Nexagram safe.');
      setDetails('');
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not submit report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Report" maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Select the reason that best describes why you&apos;re reporting this {target?.label || 'content'}.
        </p>
        <div className="space-y-1.5">
          {REASONS.map((r) => (
            <label
              key={r}
              className={`flex items-center gap-3 p-3 rounded-xl border text-sm cursor-pointer transition-colors ${
                reason === r
                  ? 'border-fuchsia-500 bg-fuchsia-50/60 dark:bg-fuchsia-950/30 font-medium'
                  : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
              }`}
            >
              <input
                type="radio"
                name="report-reason"
                value={r}
                checked={reason === r}
                onChange={() => setReason(r)}
                className="accent-fuchsia-500"
              />
              {r}
            </label>
          ))}
        </div>
        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Additional details (optional)"
          rows={3}
          maxLength={1000}
          className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40 resize-none"
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={submitting}>
            Submit report
          </Button>
        </div>
      </form>
    </Modal>
  );
}
