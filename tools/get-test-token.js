import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolsEnvPath = path.resolve(__dirname, './.env');

function extractApiRef(supabaseUrl) {
  const m = String(supabaseUrl || '').match(/^https:\/\/([a-z0-9]+)\.supabase\.co/i);
  return m ? m[1] : '';
}

function upsertEnvVar(filePath, key, value) {
  const raw = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
  const lines = raw ? raw.split(/\r?\n/) : [];
  let found = false;
  const updated = lines.map((line) => {
    if (line.startsWith(`${key}=`)) {
      found = true;
      return `${key}=${value}`;
    }
    return line;
  });
  if (!found) updated.push(`${key}=${value}`);
  fs.writeFileSync(filePath, `${updated.join('\n').replace(/\n+$/, '')}\n`, 'utf8');
}

export async function fetchTestCustomerToken({
  phone = process.env.TEST_CUSTOMER_PHONE,
  otp = process.env.TEST_CUSTOMER_OTP,
  saveToEnv = false,
} = {}) {
  const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const anonKey = process.env.SUPABASE_ANON_KEY || '';
  const seedRef = (process.env.SEED_PROJECT_REF || '').trim();
  const apiRef = extractApiRef(supabaseUrl);

  if (!apiRef || !seedRef || seedRef === 'YOUR_TEST_PROJECT_REF' || apiRef !== seedRef) {
    throw new Error(
      'Refusing to fetch test token: SUPABASE_URL project ref must match SEED_PROJECT_REF.'
    );
  }
  if (!anonKey || anonKey.includes('your-supabase-anon')) {
    throw new Error('Missing real SUPABASE_ANON_KEY in tools/.env.');
  }
  if (!phone || !otp) {
    throw new Error('Missing TEST_CUSTOMER_PHONE or TEST_CUSTOMER_OTP in tools/.env.');
  }

  const headers = {
    apikey: anonKey,
    'Content-Type': 'application/json',
  };

  const otpRes = await fetch(`${supabaseUrl}/auth/v1/otp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ phone }),
  });
  if (!otpRes.ok) {
    throw new Error(`OTP request failed with HTTP ${otpRes.status}`);
  }

  const verifyRes = await fetch(`${supabaseUrl}/auth/v1/verify`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ phone, token: otp, type: 'sms' }),
  });
  if (!verifyRes.ok) {
    throw new Error(`OTP verify failed with HTTP ${verifyRes.status}`);
  }

  const data = await verifyRes.json();
  if (!data?.access_token) {
    throw new Error('OTP verify succeeded but no access_token was returned.');
  }

  if (saveToEnv) {
    upsertEnvVar(toolsEnvPath, 'CUSTOMER_ACCESS_TOKEN', data.access_token);
  }
  return data.access_token;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  fetchTestCustomerToken({ saveToEnv: true })
    .then(() => {
      console.log('Saved CUSTOMER_ACCESS_TOKEN to tools/.env.');
    })
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
}

