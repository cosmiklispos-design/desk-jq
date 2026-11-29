// L61-bsearch: bsearch.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('bsearch returns the index or the negative insertion point', () => {
  assert.deepEqual(run('bsearch(0,1,2,3,4)', [1, 2, 3]), [-1, 0, 1, 2, -4]);
  assert.deepEqual(run('bsearch(2)', [1, 2, 2, 3]), [2]);
  assert.deepEqual(run('bsearch(2)', [1, 2, 2, 2, 3]), [2]);
  assert.deepEqual(run('bsearch(2)', [2, 2, 2]), [1]);
  assert.deepEqual(run('bsearch(1)', [1, 1, 1]), [1]);
  assert.deepEqual(run('bsearch(3)', [1, 2, 3, 3, 3]), [2]);
  assert.deepEqual(run('bsearch(4)', [1, 2, 2, 3, 4, 4, 5]), [5]);
  assert.deepEqual(run('bsearch(2)', [3, 1, 2]), [2]);
  assert.deepEqual(run('bsearch("b")', ['a', 'b', 'c']), [1]);
  assert.deepEqual(run('bsearch(1)', []), [-1]);
  assert.deepEqual(run('bsearch(null)', [null, 1]), [0]);
  assert.deepEqual(run('bsearch(1,2)', [1, 2]), [0, 1]);
  fails('bsearch(0)', 'aa', 'string ("aa") cannot be searched from');
  fails('bsearch(0)', 5, 'number (5) cannot be searched from');
  fails('bsearch(0)', null, 'null (null) cannot be searched from');
});
