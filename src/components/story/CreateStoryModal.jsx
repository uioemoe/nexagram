import { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { CloudinaryBanner } from '../ui/CloudinaryBanner';
import { uploadToCloudinary, validateMediaFile } from '../../lib/cloudinary';
import { createStory } from '../../services/storyService';
import { useAuthStore } from '../../store/useAuthStore';
import { toast } from '../../store/useToastStore';

export function CreateStoryModal({ open, onClose, onCreated }) {
  const user = useAuthStore((s) => s.user);
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [audience, setAudience] = useState('public');
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl('');
    setCaption('');
    setAudience('public');
    setProgress(0);
  };

  const handleClose = () => {
    if (uploading) return;
    reset();
    onClose();
  };

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const err = validateMediaFile(f, 'any');
    if (err) {
      toast.error(err);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  };

  const handlePublish = async () => {
    if (!file || !user) return;
    setUploading(true);
    try {
      const media = await uploadToCloudinary(file, {
        folder: `nexagram/stories/${user.id}`,
        onProgress: setProgress,
      });
      await createStory({ userId: user.id, media, caption, audience });
      toast.success('Story published (expires in 24h)');
      onCreated?.();
      reset();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not publish story');
    } finally {
      setUploading(false);
    }
  };

  const isVideo = file?.type.startsWith('video/');

  return (
    <Modal open={open} onClose={handleClose} title="Add to your story" maxWidth="max-w-md">
      <div className="p-5 space-y-4">
        <CloudinaryBanner />

        {!file ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="w-full h-72 rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-fuchsia-500 flex flex-col items-center justify-center gap-3 text-zinc-500 transition-colors cursor-pointer"
          >
            <div className="w-12 h-12 rounded-2xl nexa-gradient text-white flex items-center justify-center">
              <Upload className="w-6 h-6" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                Upload photo or video
              </p>
              <p className="text-xs mt-0.5">Stories disappear after 24 hours</p>
            </div>
          </button>
        ) : (
          <div className="relative rounded-2xl overflow-hidden bg-black aspect-[9/14] max-h-80 mx-auto">
            {isVideo ? (
              <video src={previewUrl} controls className="w-full h-full object-contain" />
            ) : (
              <img src={previewUrl} alt="Story preview" className="w-full h-full object-cover" />
            )}
            <button
              onClick={reset}
              disabled={uploading}
              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
              aria-label="Remove media"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/*,video/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <input
          type="text"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Add a caption (optional)"
          maxLength={300}
          className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
        />

        <div className="flex items-center justify-between gap-3">
          <label className="text-xs font-semibold text-zinc-500">Audience</label>
          <select
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold focus:outline-none"
          >
            <option value="public">Public (account rules apply)</option>
            <option value="followers">Followers only</option>
            <option value="close_friends">Close friends</option>
          </select>
        </div>

        {uploading && (
          <div className="space-y-1">
            <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div className="h-full nexa-gradient transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-xs text-center text-zinc-500">Uploading… {progress}%</p>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={handleClose} disabled={uploading}>
            Cancel
          </Button>
          <Button onClick={handlePublish} disabled={!file} loading={uploading}>
            Share story
          </Button>
        </div>
      </div>
    </Modal>
  );
}
