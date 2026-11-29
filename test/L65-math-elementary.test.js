// L65-math-elementary: exp, log and trigonometric families.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const runRaw = (filter, input) => [...jq(filter, input)];
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('atan times four is pi, and cos and sin trace the quarter circle', () => {
  assert.deepEqual(run('atan * 4 * 1000000|floor / 1000000', 1), [3.141592]);
  assert.deepEqual(run('[(3.141592 / 2) * (range(0;20) / 20)|cos * 1000000|floor / 1000000]', null), [[
    1, 0.996917, 0.987688, 0.972369, 0.951056, 0.923879, 0.891006, 0.85264, 0.809017, 0.760406, 0.707106,
    0.649448, 0.587785, 0.522498, 0.45399, 0.382683, 0.309017, 0.233445, 0.156434, 0.078459,
  ]]);
  assert.deepEqual(run('[(3.141592 / 2) * (range(0;20) / 20)|sin * 1000000|floor / 1000000]', null), [[
    0, 0.078459, 0.156434, 0.233445, 0.309016, 0.382683, 0.45399, 0.522498, 0.587785, 0.649447, 0.707106,
    0.760405, 0.809016, 0.85264, 0.891006, 0.923879, 0.951056, 0.972369, 0.987688, 0.996917,
  ]]);
});

test('the exponential and logarithmic families agree with Math', () => {
  assert.deepEqual(run('exp', 1), [Math.exp(1)]);
  assert.deepEqual(run('exp2', 10), [1024]);
  assert.deepEqual(run('exp10', 3), [1000]);
  assert.deepEqual(run('expm1', 1), [Math.expm1(1)]);
  assert.deepEqual(run('log', Math.E), [1]);
  assert.deepEqual(run('log2', 8), [3]);
  assert.deepEqual(run('log10', 100), [2]);
  assert.deepEqual(run('log1p', 1), [Math.log1p(1)]);
  assert.deepEqual(run('sin', 0), [0]);
  assert.deepEqual(run('cos', 0), [1]);
  assert.deepEqual(run('tan', 0), [0]);
  assert.deepEqual(run('asin', 1), [Math.asin(1)]);
  assert.deepEqual(run('acos', 1), [0]);
  assert.deepEqual(run('atan', 1), [Math.atan(1)]);
  assert.deepEqual(run('sinh', 0), [0]);
  assert.deepEqual(run('cosh', 0), [1]);
  assert.deepEqual(run('tanh', 0), [0]);
  assert.deepEqual(run('asinh', 0), [0]);
  assert.deepEqual(run('acosh', 1), [0]);
  assert.deepEqual(run('atanh', 0), [0]);
  assert.deepEqual(runRaw('log', -1), [NaN]);
  assert.deepEqual(runRaw('log', 0), [-Infinity]);
  assert.deepEqual(runRaw('exp', 1000), [Infinity]);
  fails('exp', 'a', 'string ("a") number required');
  fails('sin', null, 'null (null) number required');
  fails('log', [], 'array ([]) number required');
});
