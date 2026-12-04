// Every editable image place on the website, grouped by section.
// kind 'single'  → exactly one image (must delete the current one before uploading a new one)
// kind 'gallery' → ordered list of images / videos (add, delete, reorder)
// `defaults` is what the site shows before the database is seeded, or if the API is unreachable.
const CLD = 'https://res.cloudinary.com/dkcanqmko';

export const SITE_SLOTS = [
  {
    key: 'hero.sign',
    section: 'Hero',
    label: 'Store sign',
    where: 'Top of the home page, arched photo next to the logo',
    kind: 'single',
    aspect: '4 / 5',
    defaults: [{ url: `${CLD}/image/upload/v1795984015/yenat_market/site/root/hero-yenat-sign.jpg` }],
  },
  {
    key: 'butchery.gallery',
    section: 'Butchery & Ceremony',
    label: 'Photo & video slider',
    where: 'Butchery section — the sliding gallery (photos and short videos)',
    kind: 'gallery',
    accept: 'image+video',
    aspect: '3 / 4',
    max: 12,
    defaults: [
      {
        url: `${CLD}/image/upload/v1795983967/yenat_market/site/ceremony/butcher-cutting-fresh.jpg`,
        title: 'Cut Fresh to Order at Our Butcher Counter',
        caption: 'Every order is hand-carved in Suite 102 — tibs, kitfo and ceremony portions trimmed to your exact weight by the pound.',
      },
      {
        url: `${CLD}/video/upload/q_auto:good,vc_h264,f_mp4/v1795984005/yenat_market/site/ceremony/ceremony-video.mp4`,
        type: 'video',
        playbackRate: 2,
        title: 'Fresh From Our Butcher Counter',
        caption: 'A quick look inside Yenat Market — fresh grass-fed cuts prepared by hand, sold by the pound.',
      },
      {
        url: `${CLD}/image/upload/v1795983970/yenat_market/site/ceremony/van-hanging-beef.jpg`,
        title: 'Chilled Van Delivery — Whole Grass-Fed Beef Quarters',
        caption: 'Fresh beef quarters hung on rails inside our refrigerated van, delivered cold and clean to your event, church hall or home.',
      },
      {
        url: `${CLD}/image/upload/v1792346485/yenat_market/ceremony/ceremony_roasting_3.jpg`,
        title: 'Golden Charcoal Roasting for Festive Banquets',
        caption: 'Hardwood charcoal-fired ceremonial roasting prepared on-site across Las Vegas for holiday banquets.',
      },
      {
        url: `${CLD}/image/upload/v1794310733/yenat_market/ceremony/ceremony_hanging_cuts.jpg`,
        title: 'Custom Event Carcass & Prime Butchery Preparation',
        caption: 'Freshly hung and aged whole and quarter grass-fed beef and lamb, expertly prepped for weddings, holidays, and large family banquets.',
      },
      {
        url: `${CLD}/image/upload/v1792346481/yenat_market/ceremony/ceremony_roasting_1.jpg`,
        title: 'Ceremonial Whole Carcass Preparation & Butchery',
        caption: 'Pasture-raised whole sheep & goats freshly prepared with traditional butcher mastery for weddings & celebrations.',
      },
    ],
  },
  {
    key: 'butchery.sheep-goat',
    section: 'Butchery & Ceremony',
    label: 'Whole sheep & goat',
    where: 'Butchery section — “Whole & half sheep & goat delivery” card',
    kind: 'single',
    aspect: '2 / 3',
    defaults: [{ url: `${CLD}/image/upload/c_crop,x_0,y_205,w_472,h_717/v1792346478/yenat_market/meat/sheep_goat_house_delivery.jpg` }],
  },
  {
    key: 'delivery.van',
    section: 'Delivery',
    label: 'Delivery van',
    where: 'Delivery section — large van photo',
    kind: 'single',
    aspect: '4 / 3',
    defaults: [{ url: `${CLD}/image/upload/v1792350713/yenat_market/delivery/yenat_real_delivery_van.jpg` }],
  },
  {
    key: 'celebrity.helen-berhe',
    section: 'Celebrity Reviews',
    label: 'Helen Berhe',
    where: 'Celebrity reviews — Helen Berhe portrait',
    kind: 'single',
    aspect: '4 / 5',
    defaults: [{ url: `${CLD}/image/upload/v1795984016/yenat_market/site/celebrities/helen_berhe.jpg` }],
  },
  {
    key: 'celebrity.biniyam-shibre',
    section: 'Celebrity Reviews',
    label: 'Biniyam Shibre',
    where: 'Celebrity reviews — Biniyam Shibre portrait',
    kind: 'single',
    aspect: '4 / 5',
    defaults: [{ url: `${CLD}/image/upload/v1795984017/yenat_market/site/celebrities/biniyam_shibre.jpg` }],
  },
  {
    key: 'store.inside',
    section: 'Celebrity Reviews',
    label: 'Inside the store',
    where: 'Below the celebrity reviews — wide store interior photo',
    kind: 'single',
    aspect: '2 / 1',
    defaults: [{ url: `${CLD}/image/upload/v1792350716/yenat_market/store/inside_yenat_market_store.jpg` }],
  },
];

export const SLOT_KEYS = SITE_SLOTS.map((s) => s.key);
export const getSlotDef = (key) => SITE_SLOTS.find((s) => s.key === key);

/** Slots shaped like the API response: { [key]: [{ id, url, type, title, caption, playbackRate }] } */
export const defaultSlots = () =>
  Object.fromEntries(
    SITE_SLOTS.map((s) => [
      s.key,
      s.defaults.map((d, i) => ({ id: `default-${i}`, type: 'image', title: '', caption: '', playbackRate: 1, ...d })),
    ])
  );
