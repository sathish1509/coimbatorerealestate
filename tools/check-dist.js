import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDirs = [
  { name: 'dist-public', dir: path.resolve(__dirname, '../client/dist-public') },
  { name: 'dist-admin', dir: path.resolve(__dirname, '../client/dist-admin') },
];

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

const hits = [];
for (const { name, dir } of distDirs) {
  if (!fs.existsSync(dir)) {
    console.error(`Missing build output at ${dir}. Run npm run build:all first.`);
    process.exit(1);
  }
  for (const file of walk(dir)) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = `${name}/${path.relative(dir, file)}`;
    for (const needle of FORBIDDEN) {
      if (content.includes(needle)) {
        hits.push({ file: rel, needle });
      }
    }
  }
}

if (hits.length > 0) {
  console.error('FAIL: Forbidden strings found in build output:');
  hits.forEach((h) => console.error(`  - ${h.file}: "${h.needle}"`));
  process.exit(1);
}

console.log('PASS: No secrets, dummy admin credentials, or Demo mode banner found in dist-public or dist-admin.');
