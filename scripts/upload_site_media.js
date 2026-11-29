// Uploads every local / third-party media file the site uses to Cloudinary and writes the URL map.
// Credentials are read from the existing upload script (or CLOUDINARY_* env vars).
import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';

const src = fs.readFileSync('./scripts/upload_new_van_and_store.js', 'utf8');
const pick = (k) => process.env[`CLOUDINARY_${k.toUpperCase()}`] || src.match(new RegExp(`${k}: *'([^']+)'`))[1];
cloudinary.config({ cloud_name: pick('cloud_name'), api_key: pick('api_key'), api_secret: pick('api_secret'), secure: true });

const local = [
  ...fs.readdirSync('public/items').filter((f) => f.endsWith('.jpg')).map((f) => `/items/${f}`),
  '/ceremony/butcher-cutting-fresh.jpg', '/ceremony/van-hanging-beef.jpg', '/ceremony/ceremony-video.mp4',
  '/hero-yenat-sign.jpg', '/celebrities/helen_berhe.jpg', '/celebrities/biniyam_shibre.jpg',
];
const unsplash = [
  'photo-1447933601403-0c6688de566e', 'photo-1622483767028-3f66f32aef97',
  'photo-1578916171728-46686eac8d58', 'photo-1596040033229-a9821ebd058d',
];

const map = {};
const up = async (key, file, folder, id) => {
  const video = /\.mp4$/.test(file);
  const r = await cloudinary.uploader.upload(file, {
    folder: `yenat_market/site/${folder}`, public_id: id, overwrite: true,
    resource_type: video ? 'video' : 'image',
  });
  map[key] = r.secure_url;
  console.log(`${r.width}x${r.height}  ${key} -> ${r.secure_url}`);
};

for (const p of local) {
  const [, folder, name] = p.match(/^\/(?:(.+)\/)?([^/]+)\.\w+$/) ? [null, p.split('/').slice(1, -1).join('/') || 'root', p.split('/').pop().replace(/\.\w+$/, '')] : [];
  await up(p, `public${p}`, folder, name);
}
for (const id of unsplash) {
  await up(id, `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1600&q=90`, 'stock', id);
}
fs.writeFileSync('./scripts/site_media_urls.json', JSON.stringify(map, null, 2));
console.log('done', Object.keys(map).length);
