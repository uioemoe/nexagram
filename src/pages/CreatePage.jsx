import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ImagePlus,
  Film,
  X,
  MapPin,
  Sparkles,
  Music2,
  EyeOff,
  MessageSquareOff,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { CloudinaryBanner } from '../components/ui/CloudinaryBanner';
import { uploadToCloudinary, validateMediaFile } from '../lib/cloudinary';
import { createPost } from '../services/postService';
import { createReel } from '../services/reelService';
import { useAuthStore } from '../store/useAuthStore';
import { toast } from '../store/useToastStore';
import { extractHashtags } from '../utils/format';

export default function CreatePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const fileInputRef = useRef(null);

  const [tab, setTab] = useState('post'); // 'post' | 'reel'
  const [items, setItems] = useState([]); // { file, previewUrl, altText, mediaType }
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [soundName, setSoundName] = useState('Original Audio');
  const [hideLikes, setHideLikes] = useState(false);
  const [disableComments, setDisableComments] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);

  const detectedTags = extractHashtags(caption);

  const switchTab = (next) => {
    if (uploading) return;
    items.forEach((i) => URL.revokeObjectURL(i.previewUrl));
    setItems([]);
    setTab(next);
  };

  const handleSelectFiles = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    const allowedType = tab === 'reel' ? 'video' : 'any';
    const next = [];
    for (const file of files) {
      const err = validateMediaFile(file, allowedType);
      if (err) {
        toast.error(err);
        continue;
      }
      next.push({
        file,
        previewUrl: URL.createObjectURL(file),
        mediaType: file.type.startsWith('video/') ? 'video' : 'image',
        altText: '',
      });
    }

    if (tab === 'reel') {
      items.forEach((i) => URL.revokeObjectURL(i.previewUrl));
      setItems(next.slice(0, 1));
    } else {
      setItems((prev) => [...prev, ...next].slice(0, 10));
    }
  };

  const removeItem = (idx) => {
    setItems((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const updateAltText = (idx, altText) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, altText } : it)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    if (items.length === 0) {
      toast.error(tab === 'reel' ? 'Select a video for your reel.' : 'Add at least one photo or video.');
      return;
    }

    setUploading(true);
    setProgressPct(0);
    try {
      if (tab === 'reel') {
        setProgressText('Uploading reel video…');
        const uploaded = await uploadToCloudinary(items[0].file, {
          folder: `nexagram/reels/${user.id}`,
          onProgress: (p) => setProgressPct(p),
        });
        setProgressText('Publishing reel…');
        await createReel({
          userId: user.id,
          media: uploaded,
          caption,
          soundName,
        });
        toast.success('Reel published!');
        navigate('/reels');
      } else {
        const uploadedMedia = [];
        for (let i = 0; i < items.length; i += 1) {
          setProgressText(`Uploading media ${i + 1} of ${items.length}…`);
          const uploaded = await uploadToCloudinary(items[i].file, {
            folder: `nexagram/posts/${user.id}`,
            onProgress: (p) => {
              const overall = Math.round(((i + p / 100) / items.length) * 100);
              setProgressPct(overall);
            },
          });
          uploadedMedia.push({ ...uploaded, altText: items[i].altText });
        }
        setProgressText('Saving post…');
        const created = await createPost({
          userId: user.id,
          caption,
          location,
          hideLikes,
          disableComments,
          mediaItems: uploadedMedia,
        });
        toast.success('Post shared!');
        navigate(created ? `/post/${created.id}` : '/');
      }
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
      setProgressText('');
      setProgressPct(0);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Create</h1>
          <p className="text-sm text-zinc-500">Share a photo carousel, video post, or vertical Reel</p>
        </div>
        <div className="inline-flex p-1 rounded-2xl bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => switchTab('post')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              tab === 'post'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-500'
            }`}
          >
            <ImagePlus className="w-4 h-4" />
            Post
          </button>
          <button
            type="button"
            onClick={() => switchTab('reel')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              tab === 'reel'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                : 'text-zinc-500'
            }`}
          >
            <Film className="w-4 h-4" />
            Reel
          </button>
        </div>
      </div>

      <CloudinaryBanner />

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#0f0f13] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-5 shadow-sm"
      >
        {/* Drop / Select Zone */}
        {items.length === 0 ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-64 rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-fuchsia-500 transition-colors flex flex-col items-center justify-center gap-3 text-zinc-500 cursor-pointer"
          >
            <div className="w-14 h-14 rounded-2xl nexa-gradient text-white flex items-center justify-center shadow-md">
              {tab === 'reel' ? <Film className="w-7 h-7" /> : <ImagePlus className="w-7 h-7" />}
            </div>
            <div className="text-center px-4">
              <p className="font-bold text-zinc-900 dark:text-zinc-100">
                {tab === 'reel' ? 'Select a vertical video' : 'Select photos or videos'}
              </p>
              <p className="text-xs mt-1">
                {tab === 'reel'
                  ? 'MP4 / WebM recommended (max 100 MB, 9:16 looks best)'
                  : 'Up to 10 items • JPG, PNG, WebP, MP4, WebM'}
              </p>
            </div>
          </button>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {items.map((item, idx) => (
                <div
                  key={item.previewUrl}
                  className="rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-50 dark:bg-zinc-950"
                >
                  <div className="relative aspect-square bg-black">
                    {item.mediaType === 'video' ? (
                      <video src={item.previewUrl} controls className="w-full h-full object-contain" />
                    ) : (
                      <img src={item.previewUrl} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Remove item"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    {items.length > 1 && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-bold">
                        {idx + 1}/{items.length}
                      </span>
                    )}
                  </div>
                  {tab === 'post' && (
                    <input
                      type="text"
                      value={item.altText}
                      onChange={(e) => updateAltText(idx, e.target.value)}
                      placeholder="Alt text for accessibility (optional)"
                      maxLength={500}
                      className="w-full px-3 py-2 text-xs bg-transparent border-t border-zinc-200 dark:border-zinc-800 focus:outline-none"
                    />
                  )}
                </div>
              ))}
            </div>

            {tab === 'post' && items.length < 10 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                <ImagePlus className="w-4 h-4" />
                Add more ({items.length}/10)
              </Button>
            )}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept={tab === 'reel' ? 'video/*' : 'image/*,video/*'}
          multiple={tab === 'post'}
          onChange={handleSelectFiles}
          className="hidden"
        />

        {/* Caption */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-zinc-500">Caption</label>
            <span className="text-[11px] text-zinc-400">{caption.length}/2200</span>
          </div>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={4}
            maxLength={2200}
            placeholder="Write a caption… use #hashtags and @mentions"
            className="w-full px-4 py-3 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40 resize-none"
          />
          {detectedTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-500 mt-1" />
              {detectedTags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-full bg-fuchsia-50 dark:bg-fuchsia-950/50 text-fuchsia-600 dark:text-fuchsia-300 text-xs font-medium"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Metadata */}
        {tab === 'post' ? (
          <div className="space-y-4">
            <div className="relative">
              <MapPin className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Add location (optional)"
                maxLength={120}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm cursor-pointer">
                <span className="inline-flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                  <EyeOff className="w-4 h-4 text-zinc-400" />
                  Hide like count
                </span>
                <input
                  type="checkbox"
                  checked={hideLikes}
                  onChange={(e) => setHideLikes(e.target.checked)}
                  className="w-4 h-4 accent-fuchsia-500"
                />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm cursor-pointer">
                <span className="inline-flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                  <MessageSquareOff className="w-4 h-4 text-zinc-400" />
                  Turn off comments
                </span>
                <input
                  type="checkbox"
                  checked={disableComments}
                  onChange={(e) => setDisableComments(e.target.checked)}
                  className="w-4 h-4 accent-fuchsia-500"
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="relative">
            <Music2 className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={soundName}
              onChange={(e) => setSoundName(e.target.value)}
              placeholder="Sound or music title"
              maxLength={120}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40"
            />
          </div>
        )}

        {uploading && (
          <div className="space-y-1.5">
            <div className="h-2.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full nexa-gradient transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-xs text-center font-medium text-zinc-500">
              {progressText} {progressPct}%
            </p>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-1">
          <Button variant="secondary" onClick={() => navigate(-1)} disabled={uploading}>
            Cancel
          </Button>
          <Button type="submit" loading={uploading} disabled={items.length === 0}>
            {tab === 'reel' ? 'Publish Reel' : 'Share Post'}
          </Button>
        </div>
      </form>
    </div>
  );
}
