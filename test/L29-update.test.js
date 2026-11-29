// L29-update: update-assignment `|=` and the builtin map_values(f).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('map_values updates every value', () => {
  assert.deepEqual(run('map_values(.+1)', [0, 1, 2]), [[1, 2, 3]]);
  assert.deepEqual(run('map_values(.+1)', { a: 1 }), [{ a: 2 }]);
  fails('map_values(.+1)', 5, 'Cannot iterate over number (5)');
  fails('map_values(.+1)', null, 'Cannot iterate over null (null)');
});

test('|= sets each path to the first output of the update', () => {
  assert.deepEqual(run('.foo |= .+1', { foo: 42 }), [{ foo: 43 }]);
  assert.deepEqual(run('.[0].a |= {"old":., "new":(.+1)}', [{ a: 1, b: 2 }]), [[{ a: { old: 1, new: 2 }, b: 2 }]]);
  assert.deepEqual(run('.a |= (1, 2)', { a: 0 }), [{ a: 1 }]);
  assert.deepEqual(run('. |= try . catch .', 1), [1]);
  assert.deepEqual(run('. |= try 2', 1), [2]);
  assert.deepEqual(run('. |= try 2 catch 3', 1), [2]);
});

test('an empty update deletes the path, every such path together at the end', () => {
  assert.deepEqual(run('.a |= empty', { a: 0, b: 1 }), [{ b: 1 }]);
  assert.deepEqual(run('(.[] | select(. >= 2)) |= empty', [1, 5, 3, 0, 7]), [[1, 0]]);
  assert.deepEqual(run('.[] |= select(. % 2 == 0)', [0, 1, 2, 3, 4, 5]), [[0, 2, 4]]);
  assert.deepEqual(run('.foo[1,4,2,3] |= empty', { foo: [0, 1, 2, 3, 4, 5] }), [{ foo: [0, 5] }]);
});

test('updates run in path order, on the evolving copy', () => {
  assert.deepEqual(run('(.a, .a) |= .+1', { a: 1 }), [{ a: 3 }]);
  assert.deepEqual(run('(.a.b, .a) |= 1', { a: { b: 2 } }), [{ a: 1 }]);
  fails('(.a, .a.b) |= 1', { a: { b: 2 } }, 'Cannot index number with string ("b")');
  fails('(.a, .a.b) |= .+1', { a: { b: 10 } }, 'object ({"b":10}) and number (1) cannot be added');
});

test('a non-path on the left raises', () => {
  fails('(.a, 1) |= .+1', { a: 1 }, 'Invalid path expression with result 1');
  fails('(map(select(.a == 1))[].a) |= .+1', [{ a: 0 }, { a: 1 }], 'Invalid path expression near attempt to iterate through [{"a":1}]');
});

test('the update runs inside a def on its argument', () => {
  assert.deepEqual(run('def inc(x): x |= .+1; inc(.[].a)', [{ a: 1, b: 2 }, { a: 2, b: 4 }, { a: 7, b: 8 }]), [[{ a: 2, b: 2 }, { a: 3, b: 4 }, { a: 8, b: 8 }]]);
});
