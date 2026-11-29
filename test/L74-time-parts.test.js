// L74-time-parts: gmtime and mktime, broken-down time in UTC.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const runRaw = (filter, input) => [...jq(filter, input)];
const fails = (filter, input) => {
  try { [...jq(filter, input)]; return null; } catch (e) { return e.message; }
};

test('gmtime breaks epoch seconds into UTC fields', () => {
  assert.deepEqual(run('gmtime', 1425599507), [[2015, 2, 5, 23, 51, 47, 4, 63]]);
  assert.deepEqual(run('gmtime', 0), [[1970, 0, 1, 0, 0, 0, 4, 0]]);
  assert.deepEqual(run('gmtime', -1), [[1969, 11, 31, 23, 59, 59, 3, 364]]);
  assert.deepEqual(run('gmtime', 1726876800), [[2024, 8, 21, 0, 0, 0, 6, 264]]);
  // The fractional part is added to the seconds field.
  assert.deepEqual(runRaw('gmtime', 1425599507.25)[0][5], 47.25);
  assert.deepEqual(run('gmtime', -0.5), [[1970, 0, 1, 0, 0, 0.5, 4, 0]]);
  assert.deepEqual(run('gmtime', -1.5), [[1969, 11, 31, 23, 59, 59.5, 3, 364]]);
});

test('gmtime requires a number', () => {
  assert.equal(fails('gmtime', 'a'), 'gmtime() requires numeric inputs');
  assert.equal(fails('gmtime', null), 'gmtime() requires numeric inputs');
});

test('mktime converts broken-down UTC time to epoch seconds', () => {
  assert.deepEqual(run('mktime', [2024, 8, 21]), [1726876800]);
  assert.deepEqual(run('mktime', [2015, 2, 5, 23, 51, 47, 4, 63]), [1425599507]);
  assert.deepEqual(run('mktime', [1970, 0, 1]), [0]);
  // Out-of-range fields normalise.
  assert.deepEqual(run('mktime', [2024, 13, 1]), [1738368000]);
  assert.deepEqual(run('mktime', [2024, 0, 32]), [1706745600]);
  assert.deepEqual(run('mktime', [2024]), [1703980800]);
  assert.deepEqual(run('mktime', [0, 0, 1]), [-62167219200]);
  assert.deepEqual(run('mktime', [0, 0, 0]), [-62167305600]);
  // An empty array is the C zeroed struct, so its year is 1900.
  assert.deepEqual(run('mktime', []), [-2209075200]);
  // Fractional fields truncate.
  assert.deepEqual(run('mktime', [2015, 2, 5, 23, 51, 47.9, 4, 63]), [1425599507]);
});

test('mktime errors', () => {
  assert.equal(fails('mktime', null), 'mktime requires array inputs');
  assert.equal(fails('mktime', 'a'), 'mktime requires array inputs');
  assert.deepEqual(run('try mktime catch .', ['a', 1, 2, 3, 4, 5, 6, 7]), ['mktime requires parsed datetime inputs']);
  assert.equal(fails('mktime', [2024, 0, 1, 0, 0, 0, 'a', 0]), 'mktime requires parsed datetime inputs');
  assert.equal(fails('mktime', [2024, 0, 1, 0, 0, 0, 0, 'a']), 'mktime requires parsed datetime inputs');
  // The instants -1 and -2 are errors, as jq reports them.
  assert.equal(fails('mktime', [1969, 11, 31, 23, 59, 59]), 'invalid gmtime representation');
  assert.equal(fails('mktime', [1969, 11, 31, 23, 59, 58]), 'mktime not supported on this platform');
});

test('gmtime and mktime round-trip', () => {
  for (const t of [0, 1, 1425599507, 1726876800, 1704067200, -62167219200]) {
    assert.deepEqual(run('gmtime | mktime', t), [t]);
  }
});
