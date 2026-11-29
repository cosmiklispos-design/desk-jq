// L34-range: range/1/2/3.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('range counts up, down and by steps, and a step of 0 gives none', () => {
  assert.deepEqual(run('[range(5)]', null), [[0, 1, 2, 3, 4]]);
  assert.deepEqual(run('[range(0;10;3)]', null), [[0, 3, 6, 9]]);
  assert.deepEqual(run('[range(0;-5;-1)]', null), [[0, -1, -2, -3, -4]]);
  assert.deepEqual(run('[range(0;10;-1)]', null), [[]]);
  assert.deepEqual(run('[range(3;0)]', null), [[]]);
  assert.deepEqual(run('[range(0;10;0)]', null), [[]]);
  assert.deepEqual(run('[range(0;3;0.5)]', null), [[0, 0.5, 1, 1.5, 2, 2.5]]);
  assert.deepEqual(run('[range(0.5;2)]', null), [[0.5, 1.5]]);
});

test('the arguments cross, the first fastest', () => {
  assert.deepEqual(run('[range(0,1;3,4)]', null), [[0, 1, 2, 0, 1, 2, 3, 1, 2, 1, 2, 3]]);
  assert.deepEqual(run('[range(3,5)]', null), [[0, 1, 2, 0, 1, 2, 3, 4]]);
});

test('a non-number bound raises', () => {
  fails('range("a";10)', null, 'Range bounds must be numeric');
  fails('range(0;"b")', null, 'Range bounds must be numeric');
  fails('range(0;10;"c")', null, 'Range bounds must be numeric');
  fails('range(null)', null, 'Range bounds must be numeric');
});
