// L66-math-binary: pow, atan2, fmin, fmax, fmod, hypot, copysign, fdim, drem, nextafter, nexttoward,
// remainder and fma.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const runRaw = (filter, input) => [...jq(filter, input)];
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('pow follows C99 Annex F, and the round-trip through log2 is exact', () => {
  assert.deepEqual(run('[range(-52;52;1)] as $powers | [$powers[]|pow(2;.)|log2|round] == $powers', null), [true]);
  assert.deepEqual(runRaw('pow(1;nan)', null), [1]);
  assert.deepEqual(runRaw('pow(-1;infinite)', null), [1]);
  assert.deepEqual(runRaw('pow(-1;-infinite)', null), [1]);
  assert.deepEqual(run('pow(2;3)', null), [8]);
  assert.deepEqual(run('pow(0;0)', null), [1]);
  assert.deepEqual(run('pow(4;0.5)', null), [2]);
  assert.deepEqual(runRaw('pow(0;-1)', null), [Infinity]);
  assert.deepEqual(runRaw('pow(-1;0.5)', null), [NaN]);
  fails('pow("a";1)', null, 'string ("a") number required');
  fails('pow(1;"a")', null, 'string ("a") number required');
});

test('atan2 takes y first, then x', () => {
  assert.deepEqual(run('atan2(1;1)', null), [Math.atan2(1, 1)]);
  assert.deepEqual(run('atan2(0;-1)', null), [Math.PI]);
  assert.deepEqual(run('atan2(1;0)', null), [Math.PI / 2]);
  fails('atan2("a";1)', null, 'string ("a") number required');
});

test('fmin and fmax ignore one NaN and give +0 on a tie of zeros', () => {
  assert.deepEqual(runRaw('fmin(-0;0)', null), [0]);
  assert.deepEqual(runRaw('fmin(0;-0)', null), [0]);
  assert.deepEqual(runRaw('fmin(-0;-0)', null), [0]);
  assert.deepEqual(runRaw('fmax(-0;0)', null), [0]);
  assert.deepEqual(runRaw('fmax(0;-0)', null), [0]);
  assert.deepEqual(run('fmin(3;5)', null), [3]);
  assert.deepEqual(run('fmax(3;5)', null), [5]);
  assert.deepEqual(runRaw('fmin(nan;1)', null), [1]);
  assert.deepEqual(runRaw('fmin(1;nan)', null), [1]);
  assert.deepEqual(runRaw('fmax(nan;1)', null), [1]);
  assert.deepEqual(runRaw('fmin(nan;nan)', null), [NaN]);
  fails('fmin("a";1)', null, 'string ("a") number required');
});

test('fmod, hypot, copysign, fdim, drem and remainder', () => {
  assert.deepEqual(run('fmod(5;3)', null), [2]);
  assert.deepEqual(run('fmod(-5;3)', null), [-2]);
  assert.deepEqual(run('fmod(5;-3)', null), [2]);
  assert.deepEqual(runRaw('fmod(5;0)', null), [NaN]);
  assert.deepEqual(run('hypot(3;4)', null), [5]);
  assert.deepEqual(run('copysign(1;-1)', null), [-1]);
  assert.deepEqual(run('copysign(-1;1)', null), [1]);
  assert.deepEqual(run('copysign(1;-0)', null), [1]);
  assert.deepEqual(run('copysign(-1;0)', null), [1]);
  assert.deepEqual(run('fdim(3;2)', null), [1]);
  assert.deepEqual(run('fdim(2;3)', null), [0]);
  assert.deepEqual(run('fdim(2;2)', null), [0]);
  assert.deepEqual(runRaw('fdim(nan;1)', null), [NaN]);
  assert.deepEqual(run('drem(5;3)', null), [-1]);
  assert.deepEqual(run('remainder(5;3)', null), [-1]);
  assert.deepEqual(run('drem(7;3)', null), [1]);
  assert.deepEqual(run('drem(5.5;2)', null), [-0.5]);
  fails('fmod("a";1)', null, 'string ("a") number required');
  fails('hypot(1;"a")', null, 'string ("a") number required');
});

test('nextafter and nexttoward move one double, fma multiplies and adds', () => {
  assert.deepEqual(runRaw('nextafter(1;2)', null), [1.0000000000000002]);
  assert.deepEqual(runRaw('nextafter(1;0)', null), [0.9999999999999999]);
  assert.deepEqual(runRaw('nextafter(0;1)', null), [Number.MIN_VALUE]);
  assert.deepEqual(runRaw('nextafter(0;-1)', null), [-Number.MIN_VALUE]);
  assert.deepEqual(runRaw('nextafter(-0;1)', null), [Number.MIN_VALUE]);
  assert.deepEqual(runRaw('nexttoward(1;2)', null), [1.0000000000000002]);
  assert.deepEqual(runRaw('nextafter(1;1)', null), [1]);
  assert.deepEqual(run('fma(2;3;4)', null), [10]);
  assert.deepEqual(run('fma(0.1;0.2;0.3)', null), [0.1 * 0.2 + 0.3]);
  fails('nextafter("a";1)', null, 'string ("a") number required');
  fails('fma(1;2;"a")', null, 'string ("a") number required');
});
