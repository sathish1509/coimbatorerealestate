import assert from 'node:assert/strict';
import { buildCsvContent, sanitizeCsvCell } from '../client/src/apps/admin/lib/csvExport.js';

// Formula injection vectors must be prefixed with a single quote and quoted
assert.equal(sanitizeCsvCell('=CMD|"/C calc"!A0'), '"\'=CMD|""/C calc""!A0"');
assert.equal(sanitizeCsvCell('+SUM(A1:A2)'), '"\'+SUM(A1:A2)"');
assert.equal(sanitizeCsvCell('-1+1'), '"\'-1+1"');
assert.equal(sanitizeCsvCell('@SUM(1,2)'), '"\'@SUM(1,2)"');
assert.equal(sanitizeCsvCell('\tcmd'), '"\'\tcmd"');
assert.equal(sanitizeCsvCell('\rcmd'), '"\'\rcmd"');

// Phone numbers export as text (both with and without leading '+')
assert.equal(sanitizeCsvCell('+919842200000', { asText: true }), '"\'+919842200000"');
assert.equal(sanitizeCsvCell('9842200000', { asText: true }), '"\'9842200000"');

const csv = buildCsvContent(
  ['Name', 'Phone', 'Tag'],
  [['=Evil', '+919842200000', 'hot'], ['Normal, "User"', '9842200000', 'none']],
  [1]
);

assert.equal(
  csv,
  '"Name","Phone","Tag"\n"\'=Evil","\'+919842200000","hot"\n"Normal, ""User""","\'9842200000","none"'
);

console.log('PASS: CSV formula-injection and phone-text tests passed.');

