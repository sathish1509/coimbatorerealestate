import dotenv from 'dotenv';
import pg from 'pg';
import { VIEW_RETENTION_MONTHS } from '../client/src/shared/config/timing.js';

dotenv.config();

async function main() {
  const databaseUrl = process.env.DATABASE_URL || '';
  if (!databaseUrl || databaseUrl.includes('[YOUR-DATABASE-PASSWORD]')) {
    console.error('Missing real DATABASE_URL in tools/.env');
    process.exit(1);
  }
  const pool = new pg.Pool({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
  try {
    const { rows } = await pool.query('select public.cleanup_old_property_views() as deleted');
    console.log(`Deleted ${rows[0]?.deleted ?? 0} property_views older than ${VIEW_RETENTION_MONTHS} months.`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

