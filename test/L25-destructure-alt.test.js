// L25-destructure-alt: destructuring alternatives `?//`, the next pattern tried when one fails or its body errors,
// every pattern's variables bound.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => [...jq(filter, input)];
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('a match that raises retries the next alternative', () => {
  assert.deepEqual(run('. as [$a] ?// $a | $a', 5), [5]);
  assert.deepEqual(run('. as [$a] ?// $a | $a', [7]), [7]);
  fails('. as [$a] ?// [$b] | $b', 5, 'Cannot index number with number (0)');
});

test('every variable of every alternative is bound, null where it does not bind it', () => {
  assert.deepEqual(run('. as {a: $x} ?// {b: $y} | [$x, $y]', { a: 1 }), [[1, null]]);
  assert.deepEqual(run('. as {a: $x} ?// {b: $y} | [$x, $y]', { b: 2 }), [[null, null]]);
  assert.deepEqual(run('. as [$a] ?// [$b] | [$a, $b]', [3]), [[3, null]]);
  assert.deepEqual(run('. as $a ?// [$b] | [$a, $b]', [9]), [[[9], null]]);
});

test('an error in the body retries the next alternative', () => {
  assert.deepEqual(run('. as [$a] ?// $a | if $a == 1 then error("boom") else $a end', [1]), [[1]]);
  assert.deepEqual(run('. as {a: $x} ?// {b: $y} | $x + 1', { a: 's' }), [1]);
  fails('. as [$a] ?// $a | error("boom")', [1], 'boom');
});

test('outputs already produced stand when a later alternative is tried', () => {
  const out = [];
  let caught = null;
  try {
    for (const value of jq('. as [$a] ?// $a | $a, error("boom")', [1])) out.push(value);
  } catch (err) {
    caught = err;
  }
  assert.deepEqual(out, [1, [1]]);
  assert.equal(caught.name, 'JqError');
  assert.equal(caught.value, 'boom');
});
