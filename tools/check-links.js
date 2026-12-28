import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcRoot = path.join(rootDir, 'client/src');

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'public') out.push(...walk(full));
    } else if (/\.(js|jsx|html)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function parseRouterPaths(routerFile) {
  const src = fs.readFileSync(routerFile, 'utf8');
  const routes = new Set();
  for (const m of src.matchAll(/<Route\b[^>]*\bpath\s*=\s*["']([^"']+)["']/g)) {
    if (m[1] !== '*') routes.add(m[1]);
  }
  return routes;
}

function matchesRoute(target, routes) {
  const clean = target.split('?')[0].split('#')[0];
  if (!clean.startsWith('/')) return true;
  if (routes.has(clean)) return true;
  for (const r of routes) {
    if (r.includes(':')) {
      const re = new RegExp('^' + r.replace(/:[^/]+/g, '[^/]+') + '$');
      if (re.test(clean)) return true;
    }
  }
  return false;
}

const publicRoutes = parseRouterPaths(path.join(srcRoot, 'apps/public/router.jsx'));
const adminRoutes = parseRouterPaths(path.join(srcRoot, 'apps/admin/router.jsx'));

const files = walk(srcRoot);
const failures = [];
let linksChecked = 0;

for (const file of files) {
  const rel = path.relative(rootDir, file).replace(/\\/g, '/');
  const isAdmin = rel.includes('apps/admin/');
  const isPublicOrShared = rel.includes('apps/public/') || rel.includes('shared/');
  const isEnvConfig = rel.endsWith('shared/config/env.js');
  const routes = isAdmin ? adminRoutes : publicRoutes;

  const src = fs.readFileSync(file, 'utf8');
  const lines = src.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const ln = idx + 1;

    // 1. Static to="..." / href="..." / navigate('...')
    for (const m of line.matchAll(/\b(?:to|href)\s*=\s*["']([^"']*)["']/g)) {
      const val = m[1].trim();
      linksChecked += 1;
      if (val === '' || val === '#' || /^javascript:/i.test(val) || /example\.com|\[phone\]/i.test(val)) {
        failures.push({ file: `${rel}:${ln}`, issue: `Invalid/placeholder href or to: "${val}"` });
        continue;
      }
      if (/^(https?:|tel:|mailto:|data:)/.test(val)) continue;
      if (rel.endsWith('.html')) continue; // static assets in public/
      if (val.startsWith('/') && !matchesRoute(val, routes)) {
        failures.push({ file: `${rel}:${ln}`, issue: `Broken internal route target: "${val}"` });
      }
    }

    // 2. Dynamic template literals targeting /...
    for (const m of line.matchAll(/\b(?:to|href)\s*=\s*\{\s*`(\/[^`]*)`/g)) {
      const normalized = m[1].replace(/\$\{.*$/g, (expr) => {
        if (expr.includes('?')) return '';
        return 'SAMPLE_ID';
      });
      const val = normalized.split('?')[0].split('#')[0];
      linksChecked += 1;
      if (!matchesRoute(val, routes)) {
        failures.push({ file: `${rel}:${ln}`, issue: `Broken dynamic route target: "${m[1]}"` });
      }
    }

    for (const m of line.matchAll(/\bnavigate\(\s*["'`]([^"'`]*)["'`]/g)) {
      const val = m[1].trim();
      if (!val.startsWith('/')) continue;
      linksChecked += 1;
      const sample = val.split('?')[0].split('#')[0].replace(/\$\{[^}]+\}/g, 'SAMPLE_ID');
      if (!matchesRoute(sample, routes)) {
        failures.push({ file: `${rel}:${ln}`, issue: `Broken navigate() target: "${val}"` });
      }
    }

    // 3. target="_blank" must include rel="noopener noreferrer"
    if (/target\s*=\s*["']_blank["']/.test(line)) {
      const ctx = lines.slice(Math.max(0, idx - 1), idx + 4).join(' ');
      if (!/noopener/.test(ctx)) {
        failures.push({ file: `${rel}:${ln}`, issue: 'target="_blank" missing rel="noopener"' });
      }
    }

    // 4. Public / shared code must not reference admin routes or admin URLs
    if (isPublicOrShared && !isEnvConfig && /\/admin\b|admin\.coimbatorerealestate|VITE_ADMIN_URL/i.test(line)) {
      failures.push({ file: `${rel}:${ln}`, issue: 'Admin route/URL referenced in public/shared code' });
    }
  });

  // 5. <button> tags must declare explicit type=
  for (const m of src.matchAll(/<button\b([^>]*)>/g)) {
    const attrs = m[1];
    if (!/\btype\s*=/.test(attrs)) {
      const ln = src.slice(0, m.index).split(/\r?\n/).length;
      failures.push({ file: `${rel}:${ln}`, issue: '<button> missing explicit type attribute' });
    }
  }
}

console.log(`Checked ${files.length} source files (${linksChecked} link/navigate targets).`);
console.log(`Public routes (${publicRoutes.size}): ${[...publicRoutes].join(', ')}`);
console.log(`Admin routes (${adminRoutes.size}): ${[...adminRoutes].join(', ')}`);

if (failures.length > 0) {
  console.error(`\nFAIL: Found ${failures.length} link/action issue(s):`);
  for (const f of failures) {
    console.error(`  - ${f.file}: ${f.issue}`);
  }
  process.exit(1);
}

console.log('\nPASS: Zero broken routes, missing noopener attributes, placeholders, or admin leaks found.');
