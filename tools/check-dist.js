import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../client/dist');

const FORBIDDEN = [
  'admin@example.com',
  'admin123',
  'Demo mode active',
  'service_role',
  'SERVICE_ROLE',
  'DATABASE_URL',
  '1x00000000000000000000AA',
];

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (/\.(js|css|html)$/i.test(entry.name)) files.push(full);
  }
  return files;
}

if (!fs.existsSync(distDir)) {
  console.error(`Missing build output at ${distDir}. Run npm run build first.`);
  process.exit(1);
}

const hits = [];
for (const file of walk(distDir)) {
  const content = fs.readFileSync(file, 'utf8');
  const rel = path.relative(distDir, file);
  for (const needle of FORBIDDEN) {
    if (content.includes(needle)) {
      hits.push({ file: rel, needle });
    }
  }
  const isAdminChunk = /(?:^|\\|\/)admin[A-Za-z]+-/i.test(rel);
  if (!isAdminChunk && rel.endsWith('.js')) {
    for (const adminOnly of ['customer_admin_data', 'admin_anonymise_customer', 'admin_list_customers']) {
      if (content.includes(adminOnly)) {
        hits.push({ file: rel, needle: `admin-only:${adminOnly}` });
      }
    }
  }
}

if (hits.length > 0) {
  console.error('FAIL: Forbidden strings found in client/dist:');
  hits.forEach((h) => console.error(`  - ${h.file}: "${h.needle}"`));
  process.exit(1);
}

console.log('PASS: No secrets, dummy admin credentials, or Demo mode banner found in client/dist.');

