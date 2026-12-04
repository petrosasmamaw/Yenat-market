import { DEPARTMENT_KEYS, departmentLabel } from '../../shared/departments.js';
import { HttpError } from './http.js';
import { isOwnAssetUrl } from './cloudinary.js';

/** DB row → the item shape the website components already use. */
export const toItem = (r) => ({
  id: r.id,
  name: r.name,
  amharicName: r.amharic_name,
  department: r.department,
  departmentLabel: departmentLabel(r.department),
  shortDesc: r.short_desc,
  fullDesc: r.full_desc,
  culinaryUse: r.culinary_use,
  origin: r.origin,
  freshStatus: r.fresh_status,
  unitExample: r.unit_example,
  tags: Array.isArray(r.tags) ? r.tags : [],
  image: r.image_url,
  imagePublicId: r.image_public_id || null,
  inStock: r.in_stock,
  bulkAvailable: r.bulk_available,
  isSignature: r.is_signature,
  isActive: r.is_active,
  sortOrder: r.sort_order,
  updatedAt: r.updated_at,
});

const LIMITS = {
  name: [2, 80],
  amharicName: [0, 120],
  shortDesc: [0, 90],
  fullDesc: [0, 1200],
  culinaryUse: [0, 600],
  origin: [0, 200],
  freshStatus: [0, 60],
  unitExample: [0, 120],
};

const str = (v) => (typeof v === 'string' ? v.trim().replace(/\s+\n/g, '\n') : '');

/** Validates + normalizes the admin form. Throws 422 with per-field messages. */
export const validateProduct = (input) => {
  const out = {};
  const fields = {};
  for (const [k, [min, max]] of Object.entries(LIMITS)) {
    const v = str(input[k]);
    if (v.length < min) fields[k] = min <= 1 ? 'Required' : `At least ${min} characters`;
    else if (v.length > max) fields[k] = `Keep it under ${max} characters`;
    out[k] = v;
  }
  if (!out.shortDesc) fields.shortDesc = 'Required — shown on the product card';
  if (!DEPARTMENT_KEYS.includes(input.department)) fields.department = 'Choose a department';
  out.department = input.department;

  const tags = Array.isArray(input.tags) ? input.tags.map(str).filter(Boolean) : [];
  if (tags.length > 8) fields.tags = 'Up to 8 tags';
  if (tags.some((t) => t.length > 30)) fields.tags = 'Each tag under 30 characters';
  out.tags = [...new Set(tags)];

  if (!input.image) fields.image = 'Upload a product photo';
  else if (!isOwnAssetUrl(input.image)) fields.image = 'Image must be uploaded here';
  out.image = input.image || '';
  out.imagePublicId = typeof input.imagePublicId === 'string' ? input.imagePublicId : null;

  for (const k of ['inStock', 'bulkAvailable', 'isSignature', 'isActive']) out[k] = !!input[k];

  if (Object.keys(fields).length) throw new HttpError(422, 'Please fix the highlighted fields.', fields);
  return out;
};

export const slugify = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 50) || 'product';
