// L60-transpose-combinations: transpose, combinations and combinations(n).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('transpose pads a short row with null and drops empty rows', () => {
  assert.deepEqual(run('transpose', [[1], [2, 3]]), [[[1, 2], [null, 3]]]);
  assert.deepEqual(run('transpose', []), [[]]);
  assert.deepEqual(run('transpose', [[1, 2], [3]]), [[[1, 3], [2, null]]]);
  assert.deepEqual(run('transpose', [[1], null]), [[[1, null]]]);
  assert.deepEqual(run('transpose', [['ab'], ['cd']]), [[['ab', 'cd']]]);
  assert.deepEqual(run('transpose', [[1, 2], []]), [[[1, null], [2, null]]]);
  assert.deepEqual(run('transpose', [[]]), [[]]);
  assert.deepEqual(run('transpose', [[], []]), [[]]);
  assert.deepEqual(run('transpose', [[1, 2, 3]]), [[[1], [2], [3]]]);
  fails('transpose', [[1], 2], 'Cannot index number with number (0)');
  fails('transpose', 5, 'Cannot iterate over number (5)');
  fails('transpose', ['ab'], 'Cannot index string with number (0)');
  fails('transpose', [[1], true], 'boolean (true) has no length');
  fails('transpose', [[1], { a: 1 }], 'Cannot index object with number (0)');
});

test('combinations gives the cartesian product of the rows', () => {
  assert.deepEqual(run('combinations', [[1, 2], [3, 4]]), [[1, 3], [1, 4], [2, 3], [2, 4]]);
  assert.deepEqual(run('combinations', []), [[]]);
  assert.deepEqual(run('combinations', [[]]), []);
  assert.deepEqual(run('combinations', [[1], [], [2]]), []);
  assert.deepEqual(run('combinations', null), [[]]);
  assert.deepEqual(run('combinations', {}), [[]]);
  fails('combinations', 5, 'Cannot index number with number (0)');
  fails('combinations', 'ab', 'Cannot index string with number (0)');
  fails('combinations', true, 'boolean (true) has no length');
  fails('combinations', [1, 2], 'Cannot iterate over number (1)');
  fails('combinations', [[1], 2], 'Cannot iterate over number (2)');
});

test('combinations(n) takes n copies of the input', () => {
  assert.deepEqual(run('combinations(-1)', [1, 2]), [[]]);
  assert.deepEqual(run('combinations(0)', [1, 2]), [[]]);
  assert.deepEqual(run('combinations(1)', [1, 2]), [[1], [2]]);
  assert.equal(run('combinations(2.5)', [1, 2]).length, 8);
  assert.equal(run('combinations(1,2)', [1, 2]).length, 8);
  assert.deepEqual(run('combinations(empty)', [1, 2]), [[]]);
  assert.equal(run('combinations(2,3)', [1, 2]).length, 32);
  fails('combinations("a")', [1, 2], 'Range bounds must be numeric');
});
