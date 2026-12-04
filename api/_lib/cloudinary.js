import { waitUntil } from '@vercel/functions';
import { v2 as cloudinary } from 'cloudinary';

// Everything the admin uploads lives under this folder. We only ever delete assets inside it,
// so the original site assets on Cloudinary are never removed by accident.
export const ADMIN_FOLDER = 'yenat_market/admin';

let configured = false;
const cfg = () => {
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
};

export const cloudName = () => process.env.CLOUDINARY_CLOUD_NAME;

/** Allowed asset URLs: only from our own Cloudinary account. */
export const isOwnAssetUrl = (url) =>
  typeof url === 'string' && url.startsWith(`https://res.cloudinary.com/${cloudName()}/`) && url.length < 600;

/** Signed params so the browser can upload straight to Cloudinary (no secret leaves the server). */
export const signUpload = (subfolder) => {
  const c = cfg();
  const timestamp = Math.round(Date.now() / 1000);
  const folder = `${ADMIN_FOLDER}/${subfolder}`;
  const signature = c.utils.api_sign_request({ timestamp, folder }, process.env.CLOUDINARY_API_SECRET);
  return { timestamp, folder, signature, apiKey: process.env.CLOUDINARY_API_KEY, cloudName: cloudName() };
};

export const isAdminAsset = (publicId) => typeof publicId === 'string' && publicId.startsWith(`${ADMIN_FOLDER}/`);

/** Best-effort delete; never throws (a leftover file is better than a failed save). */
export const destroyAsset = async (publicId, type = 'image') => {
  if (!isAdminAsset(publicId)) return;
  try {
    await cfg().uploader.destroy(publicId, { resource_type: type === 'video' ? 'video' : 'image', invalidate: true });
  } catch (e) {
    console.warn('Cloudinary delete failed', publicId, e?.message);
  }
};

/** Delete a file after the response is sent (the admin doesn't wait for Cloudinary). */
export const destroyLater = (publicId, type = 'image') => {
  if (!isAdminAsset(publicId)) return;
  const job = destroyAsset(publicId, type); // never rejects
  try {
    waitUntil(job); // keeps the Vercel function alive until it finishes; no-op elsewhere
  } catch {
    /* local dev: the promise simply runs on */
  }
};
