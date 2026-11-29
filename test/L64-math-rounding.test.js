// L64-math-rounding: floor, ceil, round, trunc, rint, nearbyint, fabs, sqrt, cbrt and abs.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const runRaw = (filter, input) => [...jq(filter, input)];
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('floor, ceil and trunc round as their names say', () => {
  assert.deepEqual(run('[.[]|floor]', [-1.1, 1.1, 1.9]), [[-2, 1, 1]]);
  assert.deepEqual(run('[.[]|ceil]', [-1.1, 1.1, 1.9]), [[-1, 2, 2]]);
  assert.deepEqual(run('[.[]|trunc]', [-1.1, 1.1, 1.9]), [[-1, 1, 1]]);
  assert.deepEqual(run('floor', 2.5), [2]);
  assert.deepEqual(run('ceil', 2.5), [3]);
  assert.deepEqual(run('trunc', -2.5), [-2]);
  assert.deepEqual(runRaw('floor', Infinity), [Infinity]);
  assert.deepEqual(runRaw('floor', NaN), [NaN]);
  fails('floor', 'a', 'string ("a") number required');
  fails('ceil', null, 'null (null) number required');
  fails('trunc', true, 'boolean (true) number required');
});

test('round goes half away from zero, rint and nearbyint half to even', () => {
  assert.deepEqual(run('round', 1.5), [2]);
  assert.deepEqual(run('round', -1.5), [-2]);
  assert.deepEqual(run('round', 2.5), [3]);
  assert.deepEqual(run('round', -2.5), [-3]);
  assert.deepEqual(run('round', 1.4), [1]);
  assert.deepEqual(run('round', -1.4), [-1]);
  assert.deepEqual(run('rint', 1.5), [2]);
  assert.deepEqual(run('rint', -1.5), [-2]);
  assert.deepEqual(run('rint', 2.5), [2]);
  assert.deepEqual(run('rint', -2.5), [-2]);
  assert.deepEqual(run('rint', 3.5), [4]);
  assert.deepEqual(run('rint', 0.5), [0]);
  assert.deepEqual(runRaw('rint', -0.5), [-0]);
  assert.deepEqual(run('nearbyint', 2.5), [2]);
  assert.deepEqual(run('nearbyint', 3.5), [4]);
  assert.deepEqual(run('rint', 1.4), [1]);
  assert.deepEqual(run('rint', 1.6), [2]);
  assert.deepEqual(runRaw('round', Infinity), [Infinity]);
  assert.deepEqual(runRaw('round', NaN), [NaN]);
  fails('round', 'a', 'string ("a") number required');
  fails('rint', null, 'null (null) number required');
});

test('fabs, sqrt and cbrt need a number', () => {
  assert.deepEqual(run('map(fabs)', [0, 0, -10, -1.1]), [[0, 0, 10, 1.1]]);
  assert.deepEqual(run('[.[]|sqrt]', [4, 9]), [[2, 3]]);
  assert.deepEqual(run('sqrt', 2), [Math.sqrt(2)]);
  assert.deepEqual(runRaw('sqrt', -1), [NaN]);
  assert.deepEqual(run('cbrt', -8), [-2]);
  assert.deepEqual(run('cbrt', 27), [3]);
  assert.deepEqual(runRaw('fabs', -0), [0]);
  fails('fabs', 'a', 'string ("a") number required');
  fails('sqrt', null, 'null (null) number required');
  fails('cbrt', [], 'array ([]) number required');
});

test('abs keeps -0 and values that do not sort below zero, and negates the rest', () => {
  assert.deepEqual(run('abs', 'abc'), ['abc']);
  assert.deepEqual(run('map(abs)', [0, 0, -10, -1.1]), [[0, 0, 10, 1.1]]);
  assert.deepEqual(runRaw('abs', -0), [-0]);
  assert.deepEqual(run('abs', [1]), [[1]]);
  assert.deepEqual(run('abs', { a: 1 }), [{ a: 1 }]);
  assert.deepEqual(run('abs', -5), [5]);
  fails('abs', null, 'null (null) cannot be negated');
  fails('abs', true, 'boolean (true) cannot be negated');
  fails('abs', false, 'boolean (false) cannot be negated');
});
