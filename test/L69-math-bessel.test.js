// L69-math-bessel: j0, j1, y0, y1 (/0), jn, yn (/2). Its row is in DESIGN.md "Leaves". J0 and J1 are the
// power series, Y0 the log-plus-harmonic series, Y1 the Wronskian (J1*Y0 - 2/(pi x))/J0, and Jn/Yn the
// three-term recurrence from J0/J1 and Y0/Y1. The order of jn/yn truncates toward zero and a negative order
// flips by (-1)^n. The series are accurate to ~1 ulp but not correctly rounded, so most non-integer values
// differ from jq-1.8.2's glibc libm in the last bit; the tests below assert the exact cases (zeros,
// infinities, poles, integer orders) and the error message, and note the last-bit limit. Probed against
// jq 1.8.2, 2026-11-29.

import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const runRaw = (filter, input) => [...jq(filter, input)];
const fails = (filter, input, re) => assert.throws(() => [...jq(filter, input)], re);

test('j0 and j1: zeros, infinities, parity', () => {
  assert.deepEqual(run('j0', 0), [1]);
  assert.deepEqual(run('j1', 0), [0]);
  assert.deepEqual(runRaw('j0', Infinity), [0]);
  assert.deepEqual(runRaw('j0', -Infinity), [0]);
  assert.deepEqual(runRaw('j1', Infinity), [0]);
  assert.deepEqual(runRaw('j1', -Infinity), [-0]);
  assert.equal(Number.isNaN(runRaw('j0', NaN)[0]), true);
  assert.equal(Number.isNaN(runRaw('j1', NaN)[0]), true);
  // J0 is even and J1 is odd.
  assert.deepEqual(run('j0', -1), run('j0', 1));
  assert.deepEqual(run('j1', -1), run('j1', 1).map((v) => -v));
});

test('y0 and y1: poles, infinities, negative x', () => {
  assert.deepEqual(runRaw('y0', 0), [-Infinity]);
  assert.deepEqual(runRaw('y1', 0), [-Infinity]);
  assert.deepEqual(runRaw('y0', Infinity), [0]);
  assert.deepEqual(runRaw('y1', Infinity), [0]);
  assert.equal(Number.isNaN(runRaw('y0', -1)[0]), true);
  assert.equal(Number.isNaN(runRaw('y1', -1)[0]), true);
  assert.equal(Number.isNaN(runRaw('y0', -Infinity)[0]), true);
  assert.equal(Number.isNaN(runRaw('y1', -Infinity)[0]), true);
  assert.equal(Number.isNaN(runRaw('y0', NaN)[0]), true);
  assert.equal(Number.isNaN(runRaw('y1', NaN)[0]), true);
});

test('jn and yn: orders, truncation, negative orders', () => {
  // jn(0; x) is j0(x) and jn(1; x) is j1(x); yn likewise.
  assert.deepEqual(run('jn(0; 0)', null), [1]);
  assert.deepEqual(run('jn(1; 0)', null), [0]);
  assert.deepEqual(runRaw('yn(0; 0)', null), [-Infinity]);
  assert.deepEqual(run('jn(2.5; 1)', null), run('jn(2; 1)', null));
  assert.deepEqual(run('yn(2.5; 1)', null), run('yn(2; 1)', null));
  // A negative order flips by (-1)^n.
  assert.deepEqual(run('jn(-1; 1)', null), run('j1', 1).map((v) => -v));
  assert.deepEqual(run('yn(-1; 1)', null), run('y1', 1).map((v) => -v));
  assert.deepEqual(run('jn(-2; 1)', null), run('jn(2; 1)', null));
});

test('math-bessel: a non-number raises', () => {
  fails('j0', 'a', /string \("a"\) number required/);
  fails('y1', null, /null \(null\) number required/);
  fails('jn("a"; 1)', null, /string \("a"\) number required/);
  fails('jn(1; "a")', null, /string \("a"\) number required/);
  fails('yn(1; true)', null, /boolean \(true\) number required/);
});
