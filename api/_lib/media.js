export const toMedia = (m) => ({
  id: m.id,
  slot: m.slot,
  url: m.url,
  publicId: m.public_id || null,
  type: m.media_type,
  title: m.title,
  caption: m.caption,
  playbackRate: m.playback_rate,
});
