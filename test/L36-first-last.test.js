// L36-first-last: first, last, nth, isempty, in path mode too.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('first, last and nth index the input array', () => {
  assert.deepEqual(run('first', [1, 2]), [1]);
  assert.deepEqual(run('last', [1, 2]), [2]);
  assert.deepEqual(run('first', []), [null]);
  assert.deepEqual(run('last', []), [null]);
  assert.deepEqual(run('nth(0)', [1, 2]), [1]);
  assert.deepEqual(run('nth(5)', [1, 2]), [null]);
  assert.deepEqual(run('nth(-1)', [1, 2]), [2]);
  fails('first', 5, 'Cannot index number with number (0)');
});

test('first(f), last(f) and nth(n; f) read a generator', () => {
  assert.deepEqual(run('[first(range(.)), last(range(.))]', 10), [[0, 9]]);
  assert.deepEqual(run('[first(range(.)), last(range(.))]', 0), [[]]);
  assert.deepEqual(run('first(1,error("foo"))', null), [1]);
  assert.deepEqual(run('[nth(5,7; range(9;0;-1))]', null), [[4, 2]]);
  assert.deepEqual(run('first(.?,.?)', null), [null]);
  fails('nth(-1; range(.))', 10, "nth doesn't support negative indices");
  fails('nth("a"; range(3))', null, 'string ("a") and number (1) cannot be added');
});

test('nth rounds a fractional index up, and each index runs the generator fresh', () => {
  assert.deepEqual(run('nth(1.5; range(3))', null), [2]);
  assert.deepEqual(run('nth(1.2; range(3))', null), [2]);
  assert.deepEqual(run('nth(0.5; range(3))', null), [1]);
  assert.deepEqual(run('[nth(1,0; 10,20)]', null), [[20, 10]]);
  assert.deepEqual(run('[nth(0,1; 10,20,error("x"))]', null), [[10, 20]]);
  assert.deepEqual(run('[nth(0,5,9,10,15; range(.))]', 10), [[0, 5, 9]]);
  fails('nth(5; 0,1,error("x"))', null, 'x');
});

test('isempty answers whether the generator has no output', () => {
  assert.deepEqual(run('isempty(empty)', null), [true]);
  assert.deepEqual(run('isempty(range(3))', null), [false]);
  assert.deepEqual(run('isempty(1,error("foo"))', null), [false]);
});

test('in path mode first and nth keep the pair, last keeps the input path when its output is the input', () => {
  assert.deepEqual(run('[path(first)]', [1, 2]), [[[0]]]);
  assert.deepEqual(run('[path(last)]', [1, 2]), [[[-1]]]);
  assert.deepEqual(run('pick(first)', [1, 2]), [[1]]);
  assert.deepEqual(run('pick(first|first)', [[10, 20], 30]), [[[10]]]);
  assert.deepEqual(run('[path(first(.[]))]', [1, 2]), [[[0]]]);
  assert.deepEqual(run('[path(nth(1; .[]))]', [1, 2]), [[[1]]]);
  assert.deepEqual(run('[path(last(.))]', null), [[[]]]);
  assert.deepEqual(run('[path(last(.a, .b))]', null), [[[]]]);
  assert.deepEqual(run('[path(last(.))]', [1, 2]), [[[]]]);
  assert.deepEqual(run('[path(isempty(.a))]', { a: false }), [[['a']]]);
  assert.deepEqual(run('[path(isempty(empty))]', true), [[[]]]);
  fails('pick(last)', [1, 2], 'Out of bounds negative array index');
  fails('[path(last(.[]))]', [1, 2], 'Invalid path expression with result 2');
  fails('[path(last(.a))]', { a: 5 }, 'Invalid path expression with result 5');
  fails('[path(first(range(3)))]', null, 'Invalid path expression with result 0');
  fails('[path(nth(1; range(3)))]', null, 'Invalid path expression with result 1');
  fails('[path(isempty(empty))]', null, 'Invalid path expression with result true');
  fails('[path(isempty(.a))]', { a: true }, 'Invalid path expression with result false');
});
