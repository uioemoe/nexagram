/**
 * Cloudinary unsigned upload & delivery helper.
 * SECURITY: Only uses public cloud name + unsigned upload preset. Never put API secrets here.
 */

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim() || '';
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim() || '';

export const isCloudinaryConfigured = Boolean(CLOUD_NAME && UPLOAD_PRESET);

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB (matches Cloudinary Free plan limit)
const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB (matches Cloudinary Free plan limit)
const ALLOWED_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'avif']);
const ALLOWED_VIDEO_EXTS = new Set(['mp4', 'webm', 'mov']);

function getFileExtension(name = '') {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
}

export function validateMediaFile(file, allowedType = 'any') {
  if (!file) return 'No file selected.';
  const isImage = file.type.startsWith('image/');
  const isVideo = file.type.startsWith('video/');
  const ext = getFileExtension(file.name);

  if (allowedType === 'image' && !isImage) {
    return 'Please select an image file (JPG, PNG, WebP, GIF).';
  }
  if (allowedType === 'video' && !isVideo) {
    return 'Please select a video file (MP4, WebM, MOV).';
  }
  if (!isImage && !isVideo) {
    return 'Unsupported file type. Please choose an image or video.';
  }
  if (isImage && ext && !ALLOWED_IMAGE_EXTS.has(ext)) {
    return `Image format ".${ext}" is not allowed. Use JPG, PNG, WebP, GIF, AVIF, or HEIC.`;
  }
  if (isVideo && ext && !ALLOWED_VIDEO_EXTS.has(ext)) {
    return `Video format ".${ext}" is not allowed. Use MP4, WebM, or MOV.`;
  }
  if (isImage && file.size > MAX_IMAGE_SIZE_BYTES) {
    return 'Image exceeds 10 MB limit. Please compress or choose a smaller file.';
  }
  if (isVideo && file.size > MAX_VIDEO_SIZE_BYTES) {
    return 'Video exceeds 100 MB limit. Compress to 720p/1080p MP4 (H.264) for faster uploads.';
  }
  return null;
}

/**
 * Upload a file directly to Cloudinary using an unsigned upload preset.
 * Reports progress (0..100) via optional onProgress callback.
 */
export function uploadToCloudinary(file, { folder = 'nexagram', onProgress } = {}) {
  return new Promise((resolve, reject) => {
    if (!isCloudinaryConfigured) {
      reject(
        new Error(
          'Cloudinary is not configured yet. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET in your .env file.'
        )
      );
      return;
    }

    const validationError = validateMediaFile(file);
    if (validationError) {
      reject(new Error(validationError));
      return;
    }

    const resourceType = file.type.startsWith('video/') ? 'video' : 'image';
    const url = `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUD_NAME)}/${resourceType}/upload`;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', UPLOAD_PRESET);
    // For dynamic folder mode accounts, asset_folder controls Media Library placement.
    // The preset value wins for unsigned uploads if configured on the preset.
    if (folder) {
      formData.append('asset_folder', folder);
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          const isVideo = data.resource_type === 'video';
          const thumbnailUrl = isVideo ? getVideoThumbnailUrl(data.secure_url) : null;
          resolve({
            url: data.secure_url,
            publicId: data.public_id,
            mediaType: isVideo ? 'video' : 'image',
            width: data.width || null,
            height: data.height || null,
            duration: data.duration || null,
            thumbnailUrl,
            bytes: data.bytes || null,
            format: data.format || null,
          });
        } catch {
          reject(new Error('Invalid response from Cloudinary.'));
        }
      } else {
        let message = `Upload failed (HTTP ${xhr.status}).`;
        try {
          const err = JSON.parse(xhr.responseText);
          if (err?.error?.message) message = err.error.message;
        } catch {
          // ignore JSON parse error
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading media.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));
    xhr.send(formData);
  });
}

/**
 * Optimize a Cloudinary image URL with explicit crop mode and f_auto/q_auto as final components.
 * Non-Cloudinary URLs are returned unchanged.
 */
export function optimizeImageUrl(url, { width = 960, height, crop = 'limit', gravity } = {}) {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return url;
  }
  const resizeParts = [`c_${crop}`];
  const smartGravity =
    gravity || (crop === 'fill' || crop === 'thumb' || crop === 'auto' ? 'auto' : null);
  if (smartGravity) resizeParts.push(`g_${smartGravity}`);
  if (width) resizeParts.push(`w_${width}`);
  if (height) resizeParts.push(`h_${height}`);
  return url.replace('/image/upload/', `/image/upload/${resizeParts.join(',')}/f_auto/q_auto/`);
}

/**
 * Optimize a Cloudinary video URL for smooth mobile playback & Reels.
 * Uses vc_auto and f_auto:video so video URLs never silently return an image thumbnail.
 */
export function optimizeVideoUrl(url, { width = 720 } = {}) {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/video/upload/')) {
    return url;
  }
  return url.replace(
    '/video/upload/',
    `/video/upload/c_scale,w_${width}/vc_auto/f_auto:video/q_auto:eco/`
  );
}

/**
 * Derive a lightweight JPG poster thumbnail from a Cloudinary video URL.
 */
export function getVideoThumbnailUrl(url, fallbackThumbnail = null) {
  if (fallbackThumbnail) return fallbackThumbnail;
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/video/upload/')) {
    return null;
  }
  return url
    .replace('/video/upload/', '/video/upload/so_1/c_limit,w_720/f_jpg/q_auto/')
    .replace(/\.(mp4|mov|webm|mkv|avi)(\?.*)?$/i, '.jpg');
}
