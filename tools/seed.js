import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedPath = path.resolve(__dirname, '../supabase/seed.sql');

function extractDbRef(databaseUrl) {
  const direct = String(databaseUrl || '').match(/db\.([a-z0-9]+)\.supabase\.co/i);
  if (direct) return direct[1];
  const pooler = String(databaseUrl || '').match(/postgres\.([a-z0-9]+)[:@]/i);
  if (pooler) return pooler[1];
  return '';
}

function extractApiRef(supabaseUrl) {
  const m = String(supabaseUrl || '').match(/^https:\/\/([a-z0-9]+)\.supabase\.co/i);
  return m ? m[1] : '';
}

function looksLikeProduction(databaseUrl) {
  const envName = (process.env.NODE_ENV || process.env.APP_ENV || '').toLowerCase();
  if (envName === 'production' || envName === 'prod') return true;
  if (/prod/i.test(databaseUrl)) return true;
  return false;
}

async function runSeed() {
  const databaseUrl = process.env.DATABASE_URL || '';
  const supabaseUrl = process.env.SUPABASE_URL || '';
  if (!databaseUrl || databaseUrl.includes('[YOUR-DATABASE-PASSWORD]')) {
    console.error('Missing real DATABASE_URL in tools/.env');
    process.exit(1);
  }

  if (process.env.ALLOW_SEED !== 'true') {
    console.error('Refusing to seed: ALLOW_SEED=true is required.');
    process.exit(1);
  }

  const dbRef = extractDbRef(databaseUrl);
  const apiRef = extractApiRef(supabaseUrl);
  const seedRef = (process.env.SEED_PROJECT_REF || '').trim();

  if (!dbRef || !apiRef) {
    console.error(
      `Refusing to seed: could not determine Supabase project ref from DATABASE_URL ("${dbRef || 'unknown'}") and SUPABASE_URL ("${apiRef || 'unknown'}").`
    );
    process.exit(1);
  }

  if (dbRef !== apiRef) {
    console.error(
      `Refusing to seed: DATABASE_URL project ref ("${dbRef}") does not match SUPABASE_URL project ref ("${apiRef}").`
    );
    process.exit(1);
  }

  if (!seedRef || seedRef === 'YOUR_TEST_PROJECT_REF' || seedRef !== dbRef) {
    console.error(
      `Refusing to seed: SEED_PROJECT_REF ("${seedRef || 'unset'}") must match the target TEST project ref ("${dbRef}").`
    );
    process.exit(1);
  }

  if (looksLikeProduction(databaseUrl)) {
    console.error('Refusing to seed: database environment looks like production.');
    process.exit(1);
  }

  const sql = await fs.readFile(seedPath, 'utf8');
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
  });

  try {
    console.log(`Running supabase/seed.sql against test project ${seedRef}...`);
    await pool.query(sql);
    console.log('Seed completed.');
  } finally {
    await pool.end();
  }
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
