// L30-assign: plain assignment `a = b`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('assignment sets, extends and creates', () => {
  assert.deepEqual(run('.message = "goodbye"', { message: 'hello' }), [{ message: 'goodbye' }]);
  assert.deepEqual(run('.foo = .bar', { bar: 42 }), [{ foo: 42, bar: 42 }]);
  assert.deepEqual(run('.[2][3] = 1', [4]), [[4, null, [null, null, null, 1]]]);
  assert.deepEqual(run('.foo[2].bar = 1', { foo: [11], bar: 42 }), [{ foo: [11, null, { bar: 1 }], bar: 42 }]);
  assert.deepEqual(run('.[-1] = 5', [0, 1, 2]), [[0, 1, 5]]);
  assert.deepEqual(run('.[-2] = 5', [0, 1, 2]), [[0, 5, 2]]);
  assert.deepEqual(run('(.a as $x | .b) = "b"', { a: null, b: null }), [{ a: null, b: 'b' }]);
});

test('a slice assignment splices', () => {
  assert.deepEqual(run('.[2:4] = ([], ["a","b"], ["a","b","c"])', [0, 1, 2, 3, 4, 5, 6, 7]), [
    [0, 1, 4, 5, 6, 7],
    [0, 1, 'a', 'b', 4, 5, 6, 7],
    [0, 1, 'a', 'b', 'c', 4, 5, 6, 7],
  ]);
});

test('one result per output of the right side, every path set to it', () => {
  assert.deepEqual(run('.a = (1,2)', {}), [{ a: 1 }, { a: 2 }]);
  assert.deepEqual(run('(.a, .b) = (1,2)', {}), [{ a: 1, b: 1 }, { a: 2, b: 2 }]);
  assert.deepEqual(run('def x: .[1,2]; x=10', [0, 1, 2]), [[0, 10, 10]]);
});

test('assignment errors', () => {
  fails('.foo[-1] = 0', null, 'Out of bounds negative array index');
  fails('.foo[-2] = 0', null, 'Out of bounds negative array index');
  fails('.[999999999] = 0', null, 'Array index too large');
  fails('("foobar" | .[1.5:3.5] = "xyz")', null, 'Cannot update string slices');
  fails('(.a, 1) = 2', { a: 1 }, 'Invalid path expression with result 1');
  fails('(.a, .a.b) = 1', { a: { b: 2 } }, 'Cannot index number with string ("b")');
  fails('(map(select(.a == 1))[].b) = 10', [{ a: 0 }, { a: 1 }], 'Invalid path expression near attempt to iterate through [{"a":1}]');
});

test('an error in the assignment is swallowed by ?', () => {
  assert.deepEqual(run('(.[{}] = 0)?', null), []);
});
