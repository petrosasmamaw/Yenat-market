// Single source of truth for store departments (used by the site, the admin and the API).
// `label` = long name shown on product cards; `short` = filter chip name.
export const DEPARTMENTS = [
  { key: 'butchery', label: '100% Grass-Fed Butchery', short: 'Fresh Butchery', amharic: 'ስጋ' },
  { key: 'injera-bakery', label: 'Injera & Bakery', short: 'Injera & Bakery', amharic: 'እንጀራ' },
  { key: 'spices', label: 'Heritage Spices', short: 'Heritage Spices', amharic: 'ቅመማ ቅመም' },
  { key: 'drinks', label: 'Beverages & Drinks', short: 'Beers & Drinks', amharic: 'መጠጦች' },
  { key: 'coffee', label: 'Coffee & Ritual', short: 'Coffee & Ritual', amharic: 'ቡና' },
  { key: 'grains-pantry', label: 'Grains & Pantry', short: 'Grains & Pantry', amharic: '' },
  { key: 'cultural', label: 'Cultural Goods', short: 'Cultural Goods', amharic: '' },
];

export const DEPARTMENT_KEYS = DEPARTMENTS.map((d) => d.key);

export const departmentLabel = (key) => DEPARTMENTS.find((d) => d.key === key)?.label ?? key;
