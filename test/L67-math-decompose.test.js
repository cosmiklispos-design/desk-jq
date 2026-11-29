// L67-math-decompose: frexp, modf, ldexp, scalb, scalbln, logb and significand.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const runRaw = (filter, input) => [...jq(filter, input)];
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('frexp splits a value into mantissa in [0.5, 1) and exponent', () => {
  assert.deepEqual(run('frexp', 8), [[0.5, 4]]);
  assert.deepEqual(run('frexp', 1), [[0.5, 1]]);
  assert.deepEqual(run('frexp', 3), [[0.75, 2]]);
  assert.deepEqual(run('frexp', 0.5), [[0.5, 0]]);
  assert.deepEqual(run('frexp', 0), [[0, 0]]);
  assert.deepEqual(runRaw('frexp', -0), [[-0, 0]]);
  assert.deepEqual(runRaw('frexp', -8), [[-0.5, 4]]);
  assert.deepEqual(runRaw('frexp', Infinity), [[Infinity, 0]]);
  assert.deepEqual(runRaw('frexp', -Infinity), [[-Infinity, 0]]);
  assert.deepEqual(runRaw('frexp', NaN), [[NaN, 0]]);
  assert.deepEqual(run('frexp', 5e-324), [[0.5, -1073]]);
  assert.deepEqual(run('frexp', 1e-308), [[0.8988465674311579, -1023]]);
  fails('frexp', 'a', 'string ("a") number required');
});

test('modf splits a value into fraction and integer', () => {
  assert.deepEqual(run('modf', 1.5), [[0.5, 1]]);
  assert.deepEqual(run('modf', -1.5), [[-0.5, -1]]);
  assert.deepEqual(run('modf', 0.5), [[0.5, 0]]);
  assert.deepEqual(runRaw('modf', -0.5), [[-0.5, -0]]);
  assert.deepEqual(run('modf', 0), [[0, 0]]);
  assert.deepEqual(runRaw('modf', -0), [[-0, -0]]);
  assert.deepEqual(runRaw('modf', Infinity), [[0, Infinity]]);
  assert.deepEqual(runRaw('modf', -Infinity), [[-0, -Infinity]]);
  assert.deepEqual(runRaw('modf', NaN), [[NaN, NaN]]);
  fails('modf', 'a', 'string ("a") number required');
});

test('ldexp, scalb and scalbln scale by a power of two', () => {
  assert.deepEqual(run('ldexp(3;2)', null), [12]);
  assert.deepEqual(run('ldexp(1.5;-1)', null), [0.75]);
  assert.deepEqual(run('ldexp(1.5;1.9)', null), [3]);
  assert.deepEqual(run('ldexp(1.5;-1.9)', null), [0.75]);
  assert.deepEqual(run('scalb(3;2)', null), [12]);
  assert.deepEqual(runRaw('scalb(3;2.5)', null), [NaN]);
  assert.deepEqual(runRaw('scalb(3;nan)', null), [NaN]);
  assert.deepEqual(run('scalbln(3;2)', null), [12]);
  assert.deepEqual(run('scalbln(1.5;-1.9)', null), [0.75]);
  assert.deepEqual(runRaw('ldexp(0;100)', null), [0]);
  assert.deepEqual(runRaw('ldexp(1;1024)', null), [Infinity]);
  assert.deepEqual(runRaw('ldexp(nan;2)', null), [NaN]);
  fails('ldexp("a";2)', null, 'string ("a") number required');
  fails('ldexp(1;"a")', null, 'string ("a") number required');
});

test('logb is the exponent and significand the mantissa doubled', () => {
  assert.deepEqual(run('logb', 1), [0]);
  assert.deepEqual(run('logb', 2), [1]);
  assert.deepEqual(run('logb', 0.5), [-1]);
  assert.deepEqual(run('logb', 8), [3]);
  assert.deepEqual(run('logb', 5e-324), [-1074]);
  assert.deepEqual(run('logb', 1e-308), [-1024]);
  assert.deepEqual(runRaw('logb', 0), [-Infinity]);
  assert.deepEqual(runRaw('logb', Infinity), [Infinity]);
  assert.deepEqual(runRaw('logb', -Infinity), [Infinity]);
  assert.deepEqual(runRaw('logb', NaN), [NaN]);
  assert.deepEqual(run('significand', 0), [0]);
  assert.deepEqual(run('significand', 1), [1]);
  assert.deepEqual(run('significand', 3), [1.5]);
  assert.deepEqual(run('significand', 8), [1]);
  assert.deepEqual(run('significand', 0.5), [1]);
  assert.deepEqual(runRaw('significand', -3), [-1.5]);
  assert.deepEqual(runRaw('significand', Infinity), [Infinity]);
  assert.deepEqual(runRaw('significand', NaN), [NaN]);
  fails('logb', 'a', 'string ("a") number required');
  fails('significand', null, 'null (null) number required');
});
