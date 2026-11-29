// L31-update-ops: arithmetic update-assignment `+=`, `-=`, `*=`, `/=`, `%=` and `//=`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('each operator updates every path', () => {
  assert.deepEqual(run('.[] += 2, .[] *= 2, .[] -= 2, .[] /= 2, .[] %=2', [1, 3, 5]), [
    [3, 5, 7],
    [2, 6, 10],
    [-1, 1, 3],
    [0.5, 1.5, 2.5],
    [1, 1, 1],
  ]);
  assert.deepEqual(run('.foo += .foo', { foo: 2 }), [{ foo: 4 }]);
  assert.deepEqual(run('.[] += .[0]', [1, 2, 3]), [[2, 3, 4]]);
});

test('//= keeps a truthy value and replaces false or null', () => {
  assert.deepEqual(run('.[] //= .[0]', ['hello', true, false, [false], null]), [['hello', true, 'hello', [false], 'hello']]);
});

test('the right side is evaluated on the input, one result per output', () => {
  assert.deepEqual(run('.a += (1,2)', { a: 10 }), [{ a: 11 }, { a: 12 }]);
  assert.deepEqual(run('.a += empty', { a: 10 }), []);
});

test('updates run in path order, on the evolving copy', () => {
  assert.deepEqual(run('(.a, .a) += 1', { a: 1 }), [{ a: 3 }]);
  assert.deepEqual(run('(.a.b, .a) |= 1', { a: { b: 2 } }), [{ a: 1 }]);
  fails('(.a.b, .a) += 1', { a: { b: 2 } }, 'object ({"b":3}) and number (1) cannot be added');
  fails('(.a, .a.b) += 1', { a: { b: 2 } }, 'object ({"b":2}) and number (1) cannot be added');
});
