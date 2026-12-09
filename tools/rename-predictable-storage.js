import dotenv from 'dotenv';
import pg from 'pg';
import { buildPropertyPhotoPaths } from '../client/src/lib/storagePaths.js';

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL || '';
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const BUCKET = 'property-photos';
const UUID_PATH_RE = /^(lands|thumbs)\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]+$/i;

function isDummy(val) {
  return !val || val.includes('YOUR_PROJECT_REF') || val.includes('[YOUR-DATABASE-PASSWORD]') || val.includes('your-service-role-key');
}

async function moveObject(fromPath, toPath) {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/move`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ bucketId: BUCKET, sourceKey: fromPath, destinationKey: toPath }),
  });
  if (!res.ok) {
    throw new Error(`Failed to move ${fromPath} -> ${toPath}: ${await res.text()}`);
  }
}

async function main() {
  if (isDummy(DATABASE_URL) || isDummy(SUPABASE_URL) || isDummy(SERVICE_ROLE_KEY)) {
    console.error('Refusing to run: set real DATABASE_URL, SUPABASE_URL, and SUPABASE_SERVICE_ROLE_KEY in tools/.env');
    process.exit(1);
  }

  const pool = new pg.Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });
  try {
    const { rows } = await pool.query('select id, property_id, image_url, thumb_url from public.property_images');
    let renamed = 0;

    for (const row of rows) {
      if (UUID_PATH_RE.test(row.image_url) && UUID_PATH_RE.test(row.thumb_url)) continue;
      const ext = (row.image_url.split('.').pop() || 'jpg').split('?')[0];
      const { fullPath, thumbPath } = buildPropertyPhotoPaths(row.property_id, ext);
      await moveObject(row.image_url, fullPath);
      if (row.thumb_url && row.thumb_url !== row.image_url) {
        await moveObject(row.thumb_url, thumbPath);
      }
      await pool.query(
        'update public.property_images set image_url = $1, thumb_url = $2 where id = $3',
        [fullPath, row.thumb_url ? thumbPath : fullPath, row.id]
      );
      renamed += 1;
      console.log(`Renamed image row ${row.id} -> ${fullPath}`);
    }
    console.log(`Done. Renamed ${renamed} predictable photo row(s).`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

