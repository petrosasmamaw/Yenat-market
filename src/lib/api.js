// Tiny fetch wrapper for our /api functions. Cookies carry the admin session (httpOnly).
export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields || {};
  }
}

export const api = async (path, { method = 'GET', body } = {}) => {
  let res;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      credentials: 'same-origin',
      headers: method !== 'GET' ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'No connection. Check your internet and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // session expired while working → admin shell sends the user back to sign in
    if (res.status === 401 && !path.startsWith('auth')) window.dispatchEvent(new Event('ym:unauthorized'));
    throw new ApiError(res.status, data.error || 'Something went wrong.', data.fields);
  }
  return data;
};

const MAX = { image: 10 * 1024 * 1024, video: 100 * 1024 * 1024 };

/**
 * Upload a file straight to Cloudinary using a short-lived signature from our server.
 * Returns { url, publicId, type }. `onProgress` gets 0..1.
 */
export const uploadToCloudinary = async (file, { target, allowVideo = false, onProgress } = {}) => {
  const type = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : null;
  if (!type || (type === 'video' && !allowVideo)) {
    throw new ApiError(400, allowVideo ? 'Choose a photo or a video file.' : 'Choose a photo (JPG, PNG or WebP).');
  }
  if (file.size > MAX[type]) throw new ApiError(400, `File is too large — max ${MAX[type] / 1024 / 1024} MB.`);

  const sig = await api('upload', { method: 'POST', body: { action: 'sign', target } });
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', sig.timestamp);
  form.append('folder', sig.folder);
  form.append('signature', sig.signature);

  const result = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${sig.cloudName}/${type}/upload`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      const data = JSON.parse(xhr.responseText || '{}');
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new ApiError(xhr.status, data.error?.message || 'Upload failed.'));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Upload failed — check your connection.'));
    xhr.send(form);
  });

  let url = result.secure_url;
  // videos: serve a web-friendly mp4 (same as the existing slider video)
  if (type === 'video') url = url.replace('/video/upload/', '/video/upload/q_auto:good,vc_h264,f_mp4/').replace(/\.\w+$/, '.mp4');
  return { url, publicId: result.public_id, type };
};

/** Remove an uploaded file that was never saved (e.g. form cancelled). Fire-and-forget. */
export const discardUpload = (publicId, type = 'image') =>
  publicId && api('upload', { method: 'POST', body: { action: 'discard', publicId, type } }).catch(() => {});
