import { AlertTriangle } from 'lucide-react';
import { isCloudinaryConfigured } from '../../lib/cloudinary';

export function CloudinaryBanner({ className = '' }) {
  if (isCloudinaryConfigured) return null;
  return (
    <div
      className={`flex items-start gap-3 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs ${className}`}
    >
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
      <div className="space-y-1">
        <p className="font-semibold">Cloudinary upload preset not configured</p>
        <p className="opacity-90 leading-relaxed">
          To upload images and videos directly to Cloudinary, add{' '}
          <code className="px-1 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 font-mono">
            VITE_CLOUDINARY_CLOUD_NAME
          </code>{' '}
          and{' '}
          <code className="px-1 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 font-mono">
            VITE_CLOUDINARY_UPLOAD_PRESET
          </code>{' '}
          to your <code className="font-mono">.env</code> file (unsigned preset only).
        </p>
      </div>
    </div>
  );
}
