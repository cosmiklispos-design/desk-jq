// L44-contains: contains(b), substring on strings and recursive on arrays and objects.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('contains on strings is a substring search, NUL included', () => {
  assert.deepEqual(run('[contains("", "a", "ab", "c", "d", "cd", "b\\u0000", "ab\\u0000", "b\\u0000c", "b\\u0000cd")]', 'ab\u0000cd'), [[true, true, true, true, true, true, true, true, true, true]]);
  assert.deepEqual(run('[contains("@", "\\u0000@", "\\u0000what")]', 'ab\u0000cd'), [[false, false, false]]);
  assert.deepEqual(run('contains("foo", "bar")', 'foobar'), [true, true]);
});

test('contains on numbers, booleans and null is equality', () => {
  assert.deepEqual(run('contains(1)', 1), [true]);
  assert.deepEqual(run('contains(2)', 1), [false]);
  assert.deepEqual(run('contains(null)', null), [true]);
  assert.deepEqual(run('contains(true)', true), [true]);
  assert.deepEqual(run('contains(false)', true), [false]);
});

test('contains on arrays is order-free and recursive', () => {
  assert.deepEqual(run('contains([1,2])', [1, 2, 3]), [true]);
  assert.deepEqual(run('contains([3,1])', [1, 2, 3]), [true]);
  assert.deepEqual(run('contains([4])', [1, 2, 3]), [false]);
  assert.deepEqual(run('contains([1,4])', [1, 2, 3]), [false]);
  assert.deepEqual(run('contains([])', [1]), [true]);
  assert.deepEqual(run('contains([2,1])', [1, 2, 3]), [true]);
  assert.deepEqual(run('contains([[1]])', [[1, 2]]), [true]);
  assert.deepEqual(run('contains(["baz","bar"])', ['foobar', 'foobaz']), [true]);
  assert.deepEqual(run('contains(["foo"])', ['foobar', 'foobaz']), [true]);
});

test('contains on objects checks every key and recurses into the values', () => {
  assert.deepEqual(run('contains({})', { a: 1 }), [true]);
  assert.deepEqual(run('contains({"a":{}})', { a: { b: 1 } }), [true]);
  assert.deepEqual(run('contains({"a":2})', { a: 1 }), [false]);
  assert.deepEqual(run('contains({"a":1,"b":2})', { a: 1 }), [false]);
});

test('contains of different kinds raises, haystack first', () => {
  fails('contains(1)', 'a', 'string ("a") and number (1) cannot have their containment checked');
  fails('contains("a")', 1, 'number (1) and string ("a") cannot have their containment checked');
  fails('contains(null)', 1, 'number (1) and null (null) cannot have their containment checked');
});
