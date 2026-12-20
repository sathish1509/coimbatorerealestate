import assert from 'node:assert/strict';
import { buildBrandLogoPath, buildPropertyPhotoPaths } from '../client/src/apps/admin/lib/storagePaths.js';

const propUuid = '11111111-2222-3333-4444-555555555555';
const forbiddenTerms = ['saravanampatti', '5-cent-residential', 'secret-plot', 'my-original-photo'];

const a = buildPropertyPhotoPaths(propUuid, 'webp');
const b = buildPropertyPhotoPaths(propUuid, 'webp');

assert.notEqual(a.fullPath, b.fullPath, 'Two uploads must produce different full paths');
assert.notEqual(a.thumbPath, b.thumbPath, 'Two uploads must produce different thumb paths');

const propPathRegex = /^lands\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i;
const thumbPathRegex = /^thumbs\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/i;
assert.match(a.fullPath, propPathRegex);
assert.match(a.thumbPath, thumbPathRegex);

for (const term of forbiddenTerms) {
  assert.equal(a.fullPath.toLowerCase().includes(term), false, `Path leaked ${term}`);
  assert.equal(a.thumbPath.toLowerCase().includes(term), false, `Thumb path leaked ${term}`);
}

const logoA = buildBrandLogoPath('png');
const logoB = buildBrandLogoPath('png');
assert.notEqual(logoA, logoB, 'Two logo uploads must produce different paths');
assert.match(logoA, /^logo-[0-9a-f-]{36}\.png$/i);

console.log('PASS: UUID storage path builder tests passed.');
console.log('  Sample fullPath :', a.fullPath);
console.log('  Sample thumbPath:', a.thumbPath);
console.log('  Sample logoPath :', logoA);

