import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function runStep(label, cmd, args) {
  console.log(`\n--- ${label} ---`);
  const res = spawnSync(cmd, args, { cwd: repoRoot, stdio: 'inherit', shell: true });
  return res.status === 0;
}

const envOk = runStep('1. Check Environment Variables', 'node', ['tools/check-env.js']);

const clientEnvPath = path.resolve(repoRoot, 'client/.env');
const toolsEnvPath = path.resolve(repoRoot, 'tools/.env');
const dummyMarkers = [
  'YOUR_PROJECT_REF',
  '[YOUR-DATABASE-PASSWORD]',
  'your-supabase-anon',
  'your-service-role-key',
  'your-site.pages.dev',
  'admin-your-site.pages.dev',
  '1x00000000000000000000AA',
];

const stillDummy = [];
for (const [label, fp] of [
  ['client/.env', clientEnvPath],
  ['tools/.env', toolsEnvPath],
]) {
  if (!fs.existsSync(fp)) {
    stillDummy.push(`${label} (missing file)`);
    continue;
  }
  const content = fs.readFileSync(fp, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (trimmed === 'VITE_APP_MODE=mock' || dummyMarkers.some((m) => trimmed.includes(m))) {
      stillDummy.push(`${label}: ${trimmed.split('=')[0]}`);
    }
  }
}

const buildOk = runStep('2. Production Build Gate (Public + Admin)', 'npm', ['run', 'build:all']);
const distOk = buildOk
  ? runStep('3. Check Both Dist Bundles for Secrets/Demo Code', 'node', ['tools/check-dist.js'])
  : false;
const splitOk = buildOk
  ? runStep('4. Check Public/Admin Split Isolation', 'node', ['tools/check-split.js'])
  : false;
const linksOk = runStep('5. Check Internal & External Links', 'node', ['tools/check-links.js']);
const mfaOk = runStep('6. Check Admin TOTP MFA Enrollment', 'node', ['tools/check-admin-mfa.js']);

const ready = envOk && stillDummy.length === 0 && buildOk && distOk && splitOk && linksOk && mfaOk;

console.log('\n==============================');
console.log(`PREFLIGHT STATUS: ${ready ? 'READY' : 'NOT READY'}`);
if (stillDummy.length > 0) {
  console.log('Still dummy or mock:');
  stillDummy.forEach((item) => console.log(`  - ${item}`));
}
if (!buildOk) console.log('  - Production build gate failed');
if (buildOk && !distOk) console.log('  - Dist security check failed');
if (buildOk && !splitOk) console.log('  - Public/admin split isolation check failed');
if (!linksOk) console.log('  - Link integrity check failed');
if (!mfaOk) console.log('  - Admin TOTP MFA is not enrolled');
console.log('==============================');

process.exit(ready ? 0 : 1);
