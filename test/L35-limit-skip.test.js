// L35-limit-skip: limit(n; f) and skip(n; f), in path mode too.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('limit takes the first n outputs and never runs the generator for 0', () => {
  assert.deepEqual(run('[limit(3; .[])]', [11, 22, 33, 44, 55]), [[11, 22, 33]]);
  assert.deepEqual(run('[limit(0; error)]', 'badness'), [[]]);
  assert.deepEqual(run('[limit(1; 1, error)]', 'badness'), [[1]]);
  assert.deepEqual(run('[limit(5,7; range(9))]', null), [[0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 5, 6]]);
  fails('limit(-1; error)', null, "limit doesn't support negative count");
});

test('a fractional limit rounds up, a non-number raises on the first output', () => {
  assert.deepEqual(run('[limit(1.5; range(5))]', null), [[0, 1]]);
  assert.deepEqual(run('[limit(2.9; range(5))]', null), [[0, 1, 2]]);
  assert.deepEqual(run('[limit(0.5; range(3))]', null), [[0]]);
  fails('limit("a"; range(5))', null, 'string ("a") and number (1) cannot be subtracted');
  fails('limit([1]; range(3))', null, 'array ([1]) and number (1) cannot be subtracted');
  fails('limit({}; range(3))', null, 'object ({}) and number (1) cannot be subtracted');
});

// The count is tested with jq's own comparison, not a numeric check: null, the booleans and -0.5 all sort
// below 0, so they raise the negative-count error before the generator runs (jq-1.8.2, verified).
test('the count is tested with jq comparison: null, booleans and -0.5 are negative', () => {
  fails('limit(null; error)', null, "limit doesn't support negative count");
  fails('limit(false; error)', null, "limit doesn't support negative count");
  fails('limit(true; error)', null, "limit doesn't support negative count");
  fails('limit(-0.5; range(3))', null, "limit doesn't support negative count");
  fails('skip(null; error)', null, "skip doesn't support negative count");
  fails('skip(false; error)', null, "skip doesn't support negative count");
  fails('skip(true; error)', null, "skip doesn't support negative count");
  fails('skip(-0.5; range(3))', null, "skip doesn't support negative count");
});

test('skip drops the first n outputs', () => {
  assert.deepEqual(run('[skip(3; .[])]', [1, 2, 3, 4, 5, 6, 7, 8, 9]), [[4, 5, 6, 7, 8, 9]]);
  assert.deepEqual(run('[skip(0,2,3,4; .[])]', [1, 2, 3]), [[1, 2, 3, 3]]);
  assert.deepEqual(run('[skip(3; .[])]', []), [[]]);
  assert.deepEqual(run('[skip(0; .[])]', [1, 2, 3]), [[1, 2, 3]]);
  fails('skip(-1; error)', null, "skip doesn't support negative count");
  fails('skip("a"; range(5))', null, 'string ("a") and number (1) cannot be subtracted');
});

test('in path mode limit and skip keep the pairs they yield', () => {
  assert.deepEqual(run('[path(limit(2; .[]))]', [1, 2]), [[[0], [1]]]);
  assert.deepEqual(run('[path(limit(1; .[]))]', [1, 2]), [[[0]]]);
  assert.deepEqual(run('[path(skip(1; .[]))]', [1, 2, 3]), [[[1], [2]]]);
  assert.deepEqual(run('[path(skip(0; .[]))]', [1, 2]), [[[0], [1]]]);
  fails('[path(limit(2; range(5)))]', null, 'Invalid path expression with result 0');
  fails('[path(limit(1; 1, .a))]', { a: 5 }, 'Invalid path expression with result 1');
});
