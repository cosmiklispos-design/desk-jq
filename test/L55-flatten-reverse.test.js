// L55-flatten-reverse: flatten, flatten(depth) and reverse.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('flatten flattens fully by default and to a depth when given one', () => {
  assert.deepEqual(run('flatten(3,2,1)', [0, [1], [[2]], [[[3]]]]), [[0, 1, 2, 3], [0, 1, 2, [3]], [0, 1, [2], [[3]]]]);
  assert.deepEqual(run('flatten', [0, [1], [[2]], [[[3]]]]), [[0, 1, 2, 3]]);
  assert.deepEqual(run('flatten(0)', [0, [1], [[2]], [[[3]]]]), [[0, [1], [[2]], [[[3]]]]]);
  assert.deepEqual(run('flatten(2)', [0, [1], [[2]], [[[3]]]]), [[0, 1, 2, [3]]]);
  assert.deepEqual(run('flatten(2)', [0, [1, [2]], [1, [[3], 2]]]), [[0, 1, 2, 1, [3], 2]]);
  assert.deepEqual(run('flatten', { a: [1] }), [[1]]);
  assert.deepEqual(run('flatten', []), [[]]);
  fails('flatten', 5, 'Cannot iterate over number (5)');
  fails('flatten', 'ab', 'Cannot iterate over string ("ab")');
  fails('flatten(-1)', [0], 'flatten depth must not be negative');
  fails('flatten(null)', [[1]], 'flatten depth must not be negative');
  fails('flatten(true)', [[1]], 'flatten depth must not be negative');
  fails('flatten("a")', [[1]], 'string ("a") and number (1) cannot be subtracted');
});

test('a fractional flatten depth never reaches zero, so it flattens fully', () => {
  assert.deepEqual(run('flatten(1.5)', [[1]]), [[1]]);
  assert.deepEqual(run('flatten(0.5)', [[1]]), [[1]]);
  assert.deepEqual(run('flatten(1.5)', [[[1]]]), [[1]]);
  assert.deepEqual(run('flatten(0.5)', [[[1]]]), [[1]]);
  assert.deepEqual(run('flatten(2.9)', [[[[1]]]]), [[1]]);
  assert.deepEqual(run('flatten("a")', [1]), [[1]]);
});

test('reverse reverses an array and raises the length and index errors otherwise', () => {
  assert.deepEqual(run('reverse', [0, 1, 2]), [[2, 1, 0]]);
  assert.deepEqual(run('reverse', []), [[]]);
  assert.deepEqual(run('reverse', null), [[]]);
  assert.deepEqual(run('reverse', [[1, 2], [3]]), [[[3], [1, 2]]]);
  fails('reverse', 'abc', 'Cannot index string with number (2)');
  fails('reverse', 5, 'Cannot index number with number (4)');
  fails('reverse', { a: 1 }, 'Cannot index object with number (0)');
  fails('reverse', true, 'boolean (true) has no length');
});

test('reverse has no paths entry: an update through it is no path', () => {
  fails('(def x: reverse; x=10)', [0, 1, 2], 'Invalid path expression with result [2,1,0]');
});
