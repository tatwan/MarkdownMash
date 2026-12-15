const assert = require('node:assert/strict');
const { formatCsvTime } = require('./csv-format');

assert.equal(formatCsvTime(new Date('2026-12-15T12:47:27.934Z')), '2026-12-15 12:47:27');
// Always UTC, whatever offset the value arrives with.
assert.equal(formatCsvTime('2026-12-15T15:47:27+03:00'), '2026-12-15 12:47:27');
for (const empty of [null, undefined, '', 'not a date']) assert.equal(formatCsvTime(empty), '');

console.log('csv-format tests passed');
