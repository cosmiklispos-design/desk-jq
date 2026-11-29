// L32-recurse: `..`, recurse, recurse(f) and recurse(f; cond), in value and path mode.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));

test('`..` and recurse descend pre-order, scalars yielding only themselves', () => {
  assert.deepEqual(run('[..]', [1, [[2]], { a: [1] }]), [[[1, [[2]], { a: [1] }], 1, [[2]], [2], 2, { a: [1] }, [1], 1]]);
  assert.deepEqual(run('[recurse]', [1, [[2]], { a: [1] }]), [[[1, [[2]], { a: [1] }], 1, [[2]], [2], 2, { a: [1] }, [1], 1]]);
  assert.deepEqual(run('[..]', 5), [[5]]);
  assert.deepEqual(run('[recurse]', 5), [[5]]);
  assert.deepEqual(run('[..]', null), [[null]]);
  assert.deepEqual(run('[.. | numbers]', { a: [1, 2] }), [[1, 2]]);
  assert.deepEqual(run('[recurse(.[]?)]', [1, [2]]), [[[1, [2]], 1, [2], 2]]);
});

test('recurse(f) recurses on every output of f, with no null filter', () => {
  assert.deepEqual(run('[recurse(.+1; .<3)]', 1), [[1, 2]]);
  assert.deepEqual(run('[recurse(if .<3 then .+1 else empty end)]', 1), [[1, 2, 3]]);
  assert.deepEqual(run('[recurse(empty)]', 1), [[1]]);
  assert.deepEqual(run('[recurse(.[]?)]', { a: 1 }), [[{ a: 1 }, 1]]);
});

test('recurse in path mode yields every descendant path, pre-order', () => {
  assert.deepEqual(run('[path(..)]', { a: { b: 1 } }), [[[], ['a'], ['a', 'b']]]);
  assert.deepEqual(run('[path(recurse)]', [1, [2]]), [[[], [0], [1], [1, 0]]]);
  assert.deepEqual(run('[path(recurse(.[]?))]', [1, [2]]), [[[], [0], [1], [1, 0]]]);
  assert.deepEqual(run('[path(recurse(.[]?; type=="array"))]', [1, [2]]), [[[], [1]]]);
  assert.deepEqual(run('[path(recurse(.[]?; type=="number"))]', [1, [2]]), [[[], [0]]]);
});

test('an update through `..` reaches every descendant', () => {
  assert.deepEqual(
    run('(.. | select(type == "object" and has("b") and (.b | type) == "array")|.b) |=.[0]', { a: { b: [1, { b: 3 }] } }),
    [{ a: { b: 1 } }],
  );
  assert.deepEqual(run('.. |= if type=="number" then .+1 else . end', [1, [2]]), [[2, [3]]]);
});
