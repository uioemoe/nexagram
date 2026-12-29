import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { updatePost } from '../../services/postService';
import { toast } from '../../store/useToastStore';

export function EditPostModal({ open, onClose, post, onSaved }) {
  const [caption, setCaption] = useState(post?.caption || '');
  const [location, setLocation] = useState(post?.location || '');
  const [hideLikes, setHideLikes] = useState(Boolean(post?.hide_likes));
  const [disableComments, setDisableComments] = useState(Boolean(post?.disable_comments));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && post) {
      setCaption(post.caption || '');
      setLocation(post.location || '');
      setHideLikes(Boolean(post.hide_likes));
      setDisableComments(Boolean(post.disable_comments));
    }
  }, [open, post]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updatePost(post.id, {
        caption,
        location,
        hideLikes,
        disableComments,
      });
      onSaved?.(updated);
      toast.success('Post updated');
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not update post');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit post" maxWidth="max-w-md">
      <form onSubmit={handleSave} className="p-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-zinc-500 mb-1.5">Caption</label>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={4}
            maxLength={2200}
            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40 resize-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-zinc-500 mb-1.5">Location</label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            maxLength={120}
            placeholder="Add location"
            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
          />
        </div>
        <label className="flex items-center justify-between text-sm cursor-pointer">
          <span>Hide like count</span>
          <input
            type="checkbox"
            checked={hideLikes}
            onChange={(e) => setHideLikes(e.target.checked)}
            className="w-4 h-4 accent-fuchsia-500"
          />
        </label>
        <label className="flex items-center justify-between text-sm cursor-pointer">
          <span>Turn off commenting</span>
          <input
            type="checkbox"
            checked={disableComments}
            onChange={(e) => setDisableComments(e.target.checked)}
            className="w-4 h-4 accent-fuchsia-500"
          />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
