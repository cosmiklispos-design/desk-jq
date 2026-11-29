// L63-finites: isfinite, finites and normals.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

// The raw output, no JSON round-trip: NaN and Infinity must survive, and these tests output no objects.
const run = (filter, input) => [...jq(filter, input)];

test('isfinite is a number that is not infinite, so nan counts as finite', () => {
  assert.deepEqual(run('isfinite', 1), [true]);
  assert.deepEqual(run('isfinite', 0), [true]);
  assert.deepEqual(run('isfinite', NaN), [true]);
  assert.deepEqual(run('isfinite', Infinity), [false]);
  assert.deepEqual(run('isfinite', -Infinity), [false]);
  assert.deepEqual(run('isfinite', 'a'), [false]);
  assert.deepEqual(run('isfinite', null), [false]);
  assert.deepEqual(run('isfinite', true), [false]);
});

test('finites keeps every finite number including nan, normals keeps only normal numbers', () => {
  assert.deepEqual(run('[1,2,infinite,nan,"a",null] | map(finites)', null), [[1, 2, NaN]]);
  assert.deepEqual(run('[1,2,infinite,nan,"a",null] | map(normals)', null), [[1, 2]]);
  assert.deepEqual(run('finites', 5), [5]);
  assert.deepEqual(run('finites', Infinity), []);
  assert.deepEqual(run('finites', NaN), [NaN]);
  assert.deepEqual(run('normals', 5), [5]);
  assert.deepEqual(run('normals', 0), []);
  assert.deepEqual(run('normals', NaN), []);
  assert.deepEqual(run('normals', 5e-324), []);
});
