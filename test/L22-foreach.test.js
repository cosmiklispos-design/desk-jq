// L22-foreach: `foreach SOURCE as $x (INIT; UPDATE)` and its three-argument form, and jq's message for an error
// raised inside the loop.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => [...jq(filter, input)];
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('emits the intermediate states, and extract', () => {
  assert.deepEqual(run('[foreach .[] as $x (0; . + $x)]', [1, 2, 3]), [[1, 3, 6]]);
  assert.deepEqual(run('[foreach .[] as $x (0; . + $x; . * 10)]', [1, 2, 3]), [[10, 30, 60]]);
  assert.deepEqual(run('[foreach .[] as $x (0; . + $x; $x)]', [1, 2]), [[1, 2]]);
  assert.deepEqual(run('[foreach .[] as $x (0; . + $x; [. , $x])]', [1, 2]), [[[1, 1], [3, 2]]]);
  assert.deepEqual(run('[foreach .[] / .[] as $i (0; . + $i)]', [1, 2]), [[1, 3, 3.5, 4.5]]);
  assert.deepEqual(run('[foreach .[] as $x (0; . + $x) as $x | $x]', [1, 2, 3]), [[1, 3, 6]]);
});

test('each update output is emitted, the last becomes the state', () => {
  assert.deepEqual(run('[foreach .[] as $x (0; ., . + $x)]', [1, 2]), [[0, 1, 1, 3]]);
  assert.deepEqual(run('[foreach .[] as $x (0; ., . + $x; .)]', [1, 2]), [[0, 1, 1, 3]]);
});

test('an update with no output leaves the next state null', () => {
  assert.deepEqual(run('[foreach .[] as $x (0; if $x == 1 then empty else . + $x end)]', [1, 2]), [[2]]);
  assert.deepEqual(run('[foreach .[] as $x (0; if $x == 1 then empty else . + $x end; .)]', [1, 2]), [[2]]);
});

test('each init output runs the source on the input again', () => {
  assert.deepEqual(run('[foreach .[] as $x (0, 1; . + $x)]', [1, 2]), [[1, 3, 2, 4]]);
  assert.deepEqual(run('[foreach .[] as $x ((0, 10); . + $x)]', [1, 2]), [[1, 3, 11, 13]]);
  assert.deepEqual(run('[foreach empty as $x ((0, 10); . + $x)]', [1, 2]), [[]]);
});

test('errors propagate', () => {
  fails('[foreach .[] as $x (0; error("boom"))]', [1, 2], 'boom');
  // `error` with a non-string input raises the input itself as the error value.
  assert.throws(() => run('[foreach .[] as $x (0; . + $x; error)]', [1, 2]), (e) => e.name === 'JqError' && e.value === 1);
});

test('an init may bind its own variables', () => {
  assert.deepEqual(run('[ foreach .[] as $try (1 as $catch | $catch - 1; . + $try; .) ]', [10, 9, 8, 7]), [[10, 19, 27, 34]]);
});
