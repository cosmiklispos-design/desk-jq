// L48-convert: tostring, tojson, tonumber, toboolean.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('tostring and tojson write the value as text', () => {
  assert.deepEqual(run('tostring', 'abc'), ['abc']);
  assert.deepEqual(run('tostring', [1, 2]), ['[1,2]']);
  assert.deepEqual(run('tostring', 5), ['5']);
  assert.deepEqual(run('tojson', { a: 1 }), ['{"a":1}']);
  assert.deepEqual(run('tojson', 'a"b'), ['"a\\"b"']);
});

test('tonumber reads a number string, no surrounding whitespace, with a leading sign', () => {
  assert.deepEqual(run('tonumber', 21), [21]);
  assert.deepEqual(run('tonumber', '10'), [10]);
  assert.deepEqual(run('tonumber', '6.7'), [6.7]);
  assert.deepEqual(run('tonumber', '.89'), [0.89]);
  assert.deepEqual(run('tonumber', '-876'), [-876]);
  assert.deepEqual(run('tonumber', '+5.43'), [5.43]);
  assert.deepEqual(run('tonumber', '1e3'), [1000]);
  assert.deepEqual(run('1 + tonumber + ("10" | tonumber)', 4), [15]);
  assert.deepEqual(run('.[] |= try tonumber', ['1', '2a', '3', ' 4', '5 ', '6.7', '.89', '-876', '+5.43', 21]), [[1, 3, 6.7, 0.89, -876, 5.43, 21]]);
  fails('tonumber', '2a', 'string ("2a") cannot be parsed as a number');
  fails('tonumber', ' 4', 'string (" 4") cannot be parsed as a number');
  fails('tonumber', '5 ', 'string ("5 ") cannot be parsed as a number');
  fails('tonumber', '123\u0000456', 'string ("123\\u0000456") cannot be parsed as a number');
  fails('tonumber', true, 'boolean (true) cannot be parsed as a number');
  fails('tonumber', null, 'null (null) cannot be parsed as a number');
  fails('tonumber', [1], 'array ([1]) cannot be parsed as a number');
});

// jq's strtod clamps an infinite result to DBL_MAX; nan reads as NaN, which JSON prints as null.
test('tonumber clamps inf to DBL_MAX and reads nan', () => {
  assert.deepEqual(run('tonumber', 'inf'), [Number.MAX_VALUE]);
  assert.deepEqual(run('tonumber', 'Infinity'), [Number.MAX_VALUE]);
  assert.deepEqual(run('tonumber', '-inf'), [-Number.MAX_VALUE]);
  assert.deepEqual(run('tonumber', 'nan'), [null]);
  assert.deepEqual(run('tonumber', 'NaN'), [null]);
});

test('toboolean reads exactly "true" and "false"', () => {
  assert.deepEqual(run('map(toboolean)', ['false', 'true', false, true]), [[false, true, false, true]]);
  assert.deepEqual(run('toboolean', true), [true]);
  assert.deepEqual(run('toboolean', false), [false]);
  fails('toboolean', 'tru', 'string ("tru") cannot be parsed as a boolean');
  fails('toboolean', 'truee', 'string ("truee") cannot be parsed as a boolean');
  fails('toboolean', 'fals', 'string ("fals") cannot be parsed as a boolean');
  fails('toboolean', 'true\u0000x', 'string ("true\\u0000x") cannot be parsed as a boolean');
  fails('toboolean', 'false\u0000', 'string ("false\\u0000") cannot be parsed as a boolean');
  fails('toboolean', null, 'null (null) cannot be parsed as a boolean');
  fails('toboolean', 0, 'number (0) cannot be parsed as a boolean');
  fails('toboolean', [], 'array ([]) cannot be parsed as a boolean');
  fails('toboolean', {}, 'object ({}) cannot be parsed as a boolean');
});
