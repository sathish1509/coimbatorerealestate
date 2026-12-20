import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const RULES = [
  {
    file: 'client/src/shared/services/propertyViewService.js',
    forbidden: [/\b60\s*\*\s*60\s*\*\s*1000\b/],
  },
  {
    file: 'client/src/apps/admin/AdminProviders.jsx',
    forbidden: [/\b30\s*\*\s*60\s*\*\s*1000\b/, /\b12\s*\*\s*60\s*\*\s*60\s*\*\s*1000\b/],
  },
  {
    file: 'client/src/apps/admin/components/QuickEditSheet.jsx',
    forbidden: [/>\s*0\.3\b/],
  },
  {
    file: 'client/src/shared/lib/validators.js',
    forbidden: [/wait 60 seconds/i],
  },
  {
    file: 'client/src/shared/features/customers/components/OtpVerificationStep.jsx',
    forbidden: [/useState\(\s*60\s*\)/, /setCountdown\(\s*60\s*\)/],
  },
  {
    file: 'client/src/shared/features/customers/pages/LoginPage.jsx',
    forbidden: [/setCooldown\(\s*60\s*\)/],
  },
  {
    file: 'client/src/shared/features/customers/pages/SignupPage.jsx',
    forbidden: [/setCooldown\(\s*60\s*\)/],
  },
  {
    file: 'tools/cleanup-views.js',
    forbidden: [/older than 18 months/i],
  },
];

const failures = [];
for (const rule of RULES) {
  const fullPath = path.join(repoRoot, rule.file);
  const content = fs.readFileSync(fullPath, 'utf8');
  for (const rx of rule.forbidden) {
    if (rx.test(content)) {
      failures.push(`${rule.file} matched forbidden literal ${rx}`);
    }
  }
}

assert.equal(failures.length, 0, `Hardcoded timing literals found:\n  - ${failures.join('\n  - ')}`);
console.log(`PASS: Verified ${RULES.length} timing-governed files contain no hardcoded timing literals.`);

