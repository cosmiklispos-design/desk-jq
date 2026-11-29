// L45-inside: inside(b) is contains(b) with the arguments turned round.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('inside holds when the input is contained in the argument', () => {
  assert.deepEqual(run('inside("foo")', 'foobar'), [false]);
  assert.deepEqual(run('inside("foobar")', 'foo'), [true]);
  assert.deepEqual(run('inside([1,2])', [1]), [true]);
  assert.deepEqual(run('inside([1])', [1, 2]), [false]);
  assert.deepEqual(run('inside({"a":1})', { a: 1, b: 2 }), [false]);
  assert.deepEqual(run('inside({"a":1,"b":2})', { a: 1 }), [true]);
  assert.deepEqual(run('inside(1)', 1), [true]);
  assert.deepEqual(run('inside(2)', 1), [false]);
});

test('inside runs its argument once per output', () => {
  assert.deepEqual(run('[inside("foo", "foobar")]', 'foobar'), [[false, true]]);
  fails('inside(1)', 'a', 'number (1) and string ("a") cannot have their containment checked');
});
