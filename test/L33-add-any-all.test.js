// L33-add-any-all: add, add(f), any, all (each 0/1/2).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('add folds with +, starting at null', () => {
  assert.deepEqual(run('add', []), [null]);
  assert.deepEqual(run('add', [1, 2, 3]), [6]);
  assert.deepEqual(run('add', ['a', 'b', 'c']), ['abc']);
  assert.deepEqual(run('add', [[3], [4, 5], [6]]), [[3, 4, 5, 6]]);
  assert.deepEqual(run('add', [{ a: 1 }, { b: 2 }, { a: 3 }]), [{ a: 3, b: 2 }]);
  assert.deepEqual(run('add', { a: 1, b: 2 }), [3]);
  assert.deepEqual(run('add', [null, 1]), [1]);
  fails('add', 5, 'Cannot iterate over number (5)');
  fails('add', null, 'Cannot iterate over null (null)');
  fails('add', 'a', 'Cannot iterate over string ("a")');
});

test('add(f) collects the filter and adds', () => {
  assert.deepEqual(run('add(range(range(10)))', null), [120]);
  assert.deepEqual(run('add(empty)', null), [null]);
  assert.deepEqual(run('add(10,range(10))', null), [55]);
  assert.deepEqual(run('add(null)', null), [null]);
  assert.deepEqual(run('.sum = add(.arr[])', { arr: [] }), [{ arr: [], sum: null }]);
});

test('any and all over the input', () => {
  assert.deepEqual(run('[any,all]', []), [[false, true]]);
  assert.deepEqual(run('[any,all]', [true]), [[true, true]]);
  assert.deepEqual(run('[any,all]', [false]), [[false, false]]);
  assert.deepEqual(run('[any,all]', [true, false]), [[true, false]]);
  assert.deepEqual(run('[any,all]', [null, null, true]), [[true, false]]);
  assert.deepEqual(run('any', { a: true }), [true]);
  assert.deepEqual(run('all', { a: false }), [false]);
  fails('any', null, 'Cannot iterate over null (null)');
  fails('all', 5, 'Cannot iterate over number (5)');
});

test('any(f) and all(f) test each element', () => {
  assert.deepEqual(run('any(not)', []), [false]);
  assert.deepEqual(run('any(not)', [false]), [true]);
  assert.deepEqual(run('all(not)', []), [true]);
  assert.deepEqual(run('all(not)', [false]), [true]);
  assert.deepEqual(run('any(. > 2)', [1, 2, 3]), [true]);
  assert.deepEqual(run('all(. > 2)', [1, 2, 3]), [false]);
  fails('any(not)', null, 'Cannot iterate over null (null)');
});

test('any(g; f) and all(g; f) short-circuit', () => {
  assert.deepEqual(run('any(true, error; .)', 'badness'), [true]);
  assert.deepEqual(run('all(false, error; .)', 'badness'), [false]);
  assert.deepEqual(run('. as $dot|any($dot[];not)', [1, 2, 3, 4, true, false]), [true]);
  assert.deepEqual(run('. as $dot|any($dot[];not)', [1, 2, 3, 4, true]), [false]);
  assert.deepEqual(run('. as $dot|all($dot[];.)', [1, 2, 3, 4, true]), [true]);
  assert.deepEqual(run('. as $dot|all($dot[];.)', [1, 2, 3, 4, true, false]), [false]);
});
