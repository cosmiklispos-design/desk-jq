// L46-indices: indices(i), code point offsets on strings, positions on arrays.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('indices on arrays finds element and subarray positions, overlapping', () => {
  assert.deepEqual(run('indices(1)', [0, 1, 1, 2, 3, 4, 1, 5]), [[1, 2, 6]]);
  assert.deepEqual(run('indices([1,2])', [0, 1, 2, 3, 1, 4, 2, 5, 1, 2, 6, 7]), [[1, 8]]);
  assert.deepEqual(run('indices([1,2])', [1]), [[]]);
  assert.deepEqual(run('indices([1,1])', [1, 1, 1]), [[0, 1]]);
  assert.deepEqual(run('indices(9)', [1, 2, 3]), [[]]);
  assert.deepEqual(run('indices(1.0)', [1]), [[0]]);
  assert.deepEqual(run('indices({"a":1})', [{ a: 1 }, { a: 2 }]), [[0]]);
  assert.deepEqual(run('indices([])', [1, 2]), [[]]);
  assert.deepEqual(run('indices([1,2])', [[1, 2], [3]]), [[]]);
});

test('indices on strings gives code point offsets, overlapping', () => {
  assert.deepEqual(run('indices(", ")', 'a,b, cd,e, fgh, ijkl'), [[3, 9, 14]]);
  assert.deepEqual(run('indices("o")', '🇬🇧oo'), [[2, 3]]);
  assert.deepEqual(run('indices("o")', 'ƒoo'), [[1, 2]]);
  assert.deepEqual(run('indices("aa")', 'aaaa'), [[0, 1, 2]]);
  assert.deepEqual(run('indices("aba")', 'xababababax'), [[1, 3, 5, 7]]);
  assert.deepEqual(run('indices("")', 'ab'), [[]]);
  assert.deepEqual(run('indices("")', ''), [[]]);
});

test('indices on anything else is a plain index', () => {
  assert.deepEqual(run('indices("a")', { a: 1 }), [1]);
  assert.deepEqual(run('indices("b")', { a: 1 }), [null]);
  assert.deepEqual(run('indices(1)', null), [null]);
  assert.deepEqual(run('indices("a")', null), [null]);
  fails('indices(1)', 'ab', 'Cannot index string with number (1)');
  fails('indices("a")', 5, 'Cannot index number with string ("a")');
  fails('indices(1)', true, 'Cannot index boolean with number (1)');
  fails('indices("a")', true, 'Cannot index boolean with string ("a")');
  fails('indices([1])', 'ab', 'Cannot index string with array ([1])');
  fails('indices({})', 'ab', 'Array/string slice indices must be integers');
  fails('indices(null)', 'ab', 'Cannot index string with null (null)');
  fails('indices(true)', 'ab', 'Cannot index string with boolean (true)');
});
