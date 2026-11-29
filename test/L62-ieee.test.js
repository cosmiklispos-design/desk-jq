// L62-ieee: infinite, nan, isinfinite, isnan and isnormal.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

// The raw output, no JSON round-trip: NaN and Infinity must survive, and these tests output no objects.
const run = (filter, input) => [...jq(filter, input)];

test('infinite and nan are the values, and the predicates never raise on a non-number', () => {
  assert.deepEqual(run('infinite', null), [Infinity]);
  assert.deepEqual(run('nan', null), [NaN]);
  assert.deepEqual(run('isinfinite', Infinity), [true]);
  assert.deepEqual(run('isinfinite', -Infinity), [true]);
  assert.deepEqual(run('isinfinite', 1), [false]);
  assert.deepEqual(run('isinfinite', NaN), [false]);
  assert.deepEqual(run('isinfinite', 'a'), [false]);
  assert.deepEqual(run('isinfinite', null), [false]);
  assert.deepEqual(run('isnan', NaN), [true]);
  assert.deepEqual(run('isnan', 1), [false]);
  assert.deepEqual(run('isnan', 'a'), [false]);
  assert.deepEqual(run('isnan', null), [false]);
  assert.deepEqual(run('isnan', Infinity), [false]);
  assert.deepEqual(run('isnormal', 1), [true]);
  assert.deepEqual(run('isnormal', -1.5), [true]);
  assert.deepEqual(run('isnormal', 0), [false]);
  assert.deepEqual(run('isnormal', -0), [false]);
  assert.deepEqual(run('isnormal', 5e-324), [false]);
  assert.deepEqual(run('isnormal', 1e-308), [false]);
  assert.deepEqual(run('isnormal', 2.2250738585072014e-308), [true]);
  assert.deepEqual(run('isnormal', NaN), [false]);
  assert.deepEqual(run('isnormal', Infinity), [false]);
  assert.deepEqual(run('isnormal', 'a'), [false]);
  assert.deepEqual(run('isnormal', null), [false]);
});

test('the IEEE examples: modulo, multiplication, has, del and slices with nan and infinite', () => {
  assert.deepEqual(run('[(infinite, -infinite) % (1, -1, infinite)]', null), [[0, 0, 0, 0, 0, -1]]);
  assert.deepEqual(run('[nan % 1, 1 % nan | isnan]', null), [[true, true]]);
  assert.deepEqual(run('del(.[nan])', [1, 2, 3]), [[1, 2, 3]]);
  assert.deepEqual(run('del(.[nan,nan])', [1, 2, 3]), [[1, 2, 3]]);
  assert.deepEqual(run('[. * (nan,-nan)]', 'abc'), [[null, null]]);
  assert.deepEqual(run('has(nan)', [0, 1, 2]), [false]);
  assert.deepEqual(run('fromjson | isnan', 'nan'), [true]);
  assert.deepEqual(run('[range(3)] | .[nan:1]', null), [[0]]);
  assert.deepEqual(run('[range(3)] | .[1:nan]', null), [[1, 2]]);
  assert.deepEqual(run('[range(3)] | .[nan]', null), [null]);
});
