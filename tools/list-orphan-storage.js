import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL || '';
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_ROLE_KEY = process.env.SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function isDummy(val) {
  return (
    !val ||
    val.includes('YOUR_PROJECT_REF') ||
    val.includes('[YOUR-DATABASE-PASSWORD]') ||
    val.includes('your-service-role-key') ||
    val.includes('placeholder') ||
    val.includes('dummy')
  );
}

async function listBucketFiles(bucket, prefix = '') {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${bucket}`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prefix, limit: 1000, offset: 0 }),
  });
  if (!res.ok) {
    throw new Error(`Storage list failed for ${bucket}/${prefix}: ${await res.text()}`);
  }
  const items = await res.json();
  const files = [];
  for (const item of items) {
    if (item.id === null) {
      const sub = await listBucketFiles(bucket, prefix ? `${prefix}/${item.name}` : item.name);
      files.push(...sub);
    } else {
      files.push(prefix ? `${prefix}/${item.name}` : item.name);
    }
  }
  return files;
}

async function main() {
  if (isDummy(DATABASE_URL) || isDummy(SUPABASE_URL) || isDummy(SERVICE_ROLE_KEY)) {
    console.error('Refusing to run: set real DATABASE_URL, SUPABASE_URL, and SUPABASE_SERVICE_ROLE_KEY in tools/.env');
    process.exit(1);
  }

  const pool = new pg.Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  try {
    const { rows: imgRows } = await pool.query('select image_url, thumb_url from public.property_images');
    const { rows: settingsRows } = await pool.query('select logo_url, about_photo_url from public.business_settings');

    const referencedPhotoPaths = new Set();
    for (const row of imgRows) {
      for (const val of [row.image_url, row.thumb_url]) {
        if (!val) continue;
        const marker = '/storage/v1/object/public/property-photos/';
        const idx = val.indexOf(marker);
        referencedPhotoPaths.add(idx !== -1 ? val.slice(idx + marker.length) : val.replace(/^\/+/, ''));
      }
    }

    const referencedBrandPaths = new Set();
    for (const row of settingsRows) {
      for (const val of [row.logo_url, row.about_photo_url]) {
        if (!val) continue;
        const marker = '/storage/v1/object/public/brand/';
        const idx = val.indexOf(marker);
        if (idx !== -1) referencedBrandPaths.add(val.slice(idx + marker.length));
        else if (!val.startsWith('http') && !val.startsWith('/')) referencedBrandPaths.add(val);
      }
    }

    const photoFiles = await listBucketFiles('property-photos');
    const brandFiles = await listBucketFiles('brand');

    const orphanPhotos = photoFiles.filter((f) => !referencedPhotoPaths.has(f));
    const orphanBrand = brandFiles.filter((f) => !referencedBrandPaths.has(f));

    console.log(`Orphan files in property-photos (${orphanPhotos.length}):`);
    orphanPhotos.forEach((f) => console.log(`  - ${f}`));
    console.log(`Orphan files in brand (${orphanBrand.length}):`);
    orphanBrand.forEach((f) => console.log(`  - ${f}`));
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('list-orphan-storage failed:', err);
  process.exit(1);
});

