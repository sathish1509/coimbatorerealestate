import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const clientDir = path.join(rootDir, 'client');
const distPublicDir = path.join(rootDir, 'dist-public');
const distAdminDir = path.join(rootDir, 'dist-admin');

const FORBIDDEN_PUBLIC_STRINGS = [
  'enquiry_admin_data',
  'customer_admin_data',
  'property_private',
  'price_history',
  'internal_notes',
  'admin_update_enquiry',
  'admin_list_customers',
  'admin_anonymise_customer',
  'min_acceptable_price',
  'owner_phone',
  'owner_name',
  'survey_number',
  'commission_terms',
  'Quick edit',
  'AdminDashboard',
  'AdminLoginPage',
  'AdminDashboardPage',
  'AdminPropertiesPage',
  'AdminAddPropertyPage',
  'AdminEnquiriesPage',
  'AdminCustomersPage',
  'AdminVisitsPage',
  'AdminViewsPage',
  'AdminSettingsPage',
  'AdminMfaVerifyPage',
  'AdminSidebar',
  '/admin/login',
  '/admin/dashboard',
  '/admin/properties',
  '/admin/enquiries',
  '/admin/customers',
  '/admin/visits',
  '/admin/views',
  '/admin/settings',
];

function walk(dir, exts) {
  const files = [];
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full, exts));
    else if (!exts || exts.test(entry.name)) files.push(full);
  }
  return files;
}

if (!fs.existsSync(distPublicDir)) {
  console.error(`FAIL: Missing ${distPublicDir}. Run npm run build:public first.`);
  process.exit(1);
}
if (!fs.existsSync(distAdminDir)) {
  console.error(`FAIL: Missing ${distAdminDir}. Run npm run build:admin first.`);
  process.exit(1);
}

const findings = [];
const checkedFiles = [];

// 1. Scan all JS, CSS, HTML, XML, TXT files in dist-public
for (const file of walk(distPublicDir, /\.(js|css|html|xml|txt)$/i)) {
  const rel = path.relative(distPublicDir, file).replace(/\\/g, '/');
  checkedFiles.push(`dist-public/${rel}`);

  // Check chunk filenames for any admin chunk
  if (/admin/i.test(path.basename(file))) {
    findings.push({ file: `dist-public/${rel}`, reason: 'Admin-named chunk/file found in dist-public' });
  }

  const content = fs.readFileSync(file, 'utf8');
  for (const needle of FORBIDDEN_PUBLIC_STRINGS) {
    if (content.includes(needle)) {
      findings.push({ file: `dist-public/${rel}`, reason: `Forbidden string "${needle}"` });
    }
  }
  if (content.includes('apps/admin')) {
    findings.push({ file: `dist-public/${rel}`, reason: 'Reference to apps/admin found in dist-public' });
  }
}

// 2. Verify no source file in src/apps/public or src/shared imports src/apps/admin
for (const srcRoot of ['src/apps/public', 'src/shared']) {
  for (const file of walk(path.join(clientDir, srcRoot), /\.(js|jsx)$/i)) {
    const rel = path.relative(clientDir, file).replace(/\\/g, '/');
    checkedFiles.push(`client/${rel}`);
    const content = fs.readFileSync(file, 'utf8');
    if (/@\/apps\/admin|apps\/admin\//.test(content)) {
      findings.push({ file: `client/${rel}`, reason: 'Imports from src/apps/admin' });
    }
  }
}

console.log(`Checked ${checkedFiles.length} files for public/admin isolation:`);
checkedFiles.forEach((f) => console.log(`  - ${f}`));

if (findings.length > 0) {
  console.error('\nFAIL: Public/admin split violations found:');
  findings.forEach((f) => console.error(`  - ${f.file}: ${f.reason}`));
  process.exit(1);
}

console.log('\nPASS: dist-public contains no admin strings, admin routes, or admin chunks.');

