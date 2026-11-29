// L68-math-gamma: gamma, lgamma, tgamma, lgamma_r, erf, erfc. Its row is in DESIGN.md "Leaves". `gamma` is
// `lgamma`; `lgamma_r` gives [lgamma(x), sign]. The Lanczos lgamma and the Taylor/asymptotic erf/erfc are
// accurate to ~15 digits but not correctly rounded, so most non-integer values differ from jq-1.8.2's glibc
// libm in the last bit; the tests below assert the exact cases (poles, infinities, integers, and the erf/erfc
// values that match) and the error message, and note the last-bit limit. Probed against jq 1.8.2, 2026-11-29.

import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const runRaw = (filter, input) => [...jq(filter, input)];
const fails = (filter, input, re) => assert.throws(() => [...jq(filter, input)], re);

test('gamma and lgamma: poles, infinities, integers', () => {
  // A pole or an infinity is +Infinity (runRaw: the JSON helper turns Infinity into null).
  assert.deepEqual(runRaw('gamma', 0), [Infinity]);
  assert.deepEqual(runRaw('gamma', -1), [Infinity]);
  assert.deepEqual(runRaw('gamma', -2), [Infinity]);
  assert.deepEqual(runRaw('gamma', Infinity), [Infinity]);
  assert.deepEqual(runRaw('gamma', -Infinity), [Infinity]);
  assert.deepEqual(runRaw('lgamma', 0), [Infinity]);
  assert.equal(Number.isNaN(runRaw('gamma', NaN)[0]), true);
  assert.equal(Number.isNaN(runRaw('lgamma', NaN)[0]), true);
  // lgamma(1) and lgamma(2) are exactly 0 (log 1).
  assert.deepEqual(run('lgamma', 1), [0]);
  assert.deepEqual(run('lgamma', 2), [0]);
  assert.deepEqual(run('gamma', 1), [0]);
  assert.deepEqual(run('gamma', 2), [0]);
});

test('tgamma: the Gamma function, integers exact', () => {
  assert.deepEqual(runRaw('tgamma', 0), [Infinity]);
  assert.deepEqual(runRaw('tgamma', -0), [-Infinity]);
  assert.equal(Number.isNaN(runRaw('tgamma', -1)[0]), true);
  assert.equal(Number.isNaN(runRaw('tgamma', -2)[0]), true);
  assert.equal(Number.isNaN(runRaw('tgamma', -Infinity)[0]), true);
  assert.equal(Number.isNaN(runRaw('tgamma', NaN)[0]), true);
  assert.deepEqual(runRaw('tgamma', Infinity), [Infinity]);
  assert.deepEqual(runRaw('tgamma', 172), [Infinity]);
  // Positive integers are (x-1)! by an exact loop.
  assert.deepEqual(run('tgamma', 1), [1]);
  assert.deepEqual(run('tgamma', 2), [1]);
  assert.deepEqual(run('tgamma', 3), [2]);
  assert.deepEqual(run('tgamma', 5), [24]);
  assert.deepEqual(run('tgamma', 10), [362880]);
});

test('lgamma_r: [value, sign]', () => {
  assert.deepEqual(run('lgamma_r', 1), [[0, 1]]);
  assert.deepEqual(run('lgamma_r', 2), [[0, 1]]);
  assert.deepEqual(runRaw('lgamma_r', 0), [[Infinity, 1]]);
  assert.deepEqual(runRaw('lgamma_r', -1), [[Infinity, 1]]);
  // The sign is -1 where Gamma is negative; the value is the lgamma approximation.
  assert.equal(run('lgamma_r', -0.5)[0][1], -1);
  assert.equal(run('lgamma_r', -1.5)[0][1], 1);
  assert.equal(run('lgamma_r', -2.5)[0][1], -1);
});

test('erf and erfc: exact values and infinities', () => {
  assert.deepEqual(run('erf', 0), [0]);
  assert.deepEqual(run('erfc', 0), [1]);
  assert.deepEqual(run('erf', 0.5), [0.5204998778130465]);
  assert.deepEqual(run('erfc', 0.5), [0.4795001221869535]);
  assert.deepEqual(runRaw('erf', Infinity), [1]);
  assert.deepEqual(runRaw('erf', -Infinity), [-1]);
  assert.deepEqual(runRaw('erfc', Infinity), [0]);
  assert.deepEqual(runRaw('erfc', -Infinity), [2]);
  assert.equal(Number.isNaN(runRaw('erf', NaN)[0]), true);
  assert.equal(Number.isNaN(runRaw('erfc', NaN)[0]), true);
  // Oddness and the complement.
  assert.deepEqual(run('erf', -0.5), [-0.5204998778130465]);
  assert.deepEqual(run('erfc', -0.5), [1.5204998778130465]);
});

test('math-gamma: a non-number raises', () => {
  fails('gamma', 'a', /string \("a"\) number required/);
  fails('tgamma', null, /null \(null\) number required/);
  fails('erf', true, /boolean \(true\) number required/);
  fails('lgamma_r', [1], /array \(\[1\]\) number required/);
});
