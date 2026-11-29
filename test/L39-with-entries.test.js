// L39-with-entries: with_entries(f) is to_entries | map(f) | from_entries.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));

test('with_entries maps each entry and rebuilds the object', () => {
  assert.deepEqual(run('with_entries(.key |= "KEY_" + .)', { a: 1, b: 2 }), [{ KEY_a: 1, KEY_b: 2 }]);
  assert.deepEqual(run('with_entries(.value |= . + 1)', { a: 1, b: 2 }), [{ a: 2, b: 3 }]);
  assert.deepEqual(run('with_entries(select(.key != "a"))', { a: 1, b: 2 }), [{ b: 2 }]);
  assert.deepEqual(run('with_entries(., .)', { a: 1 }), [{ a: 1 }]);
  assert.deepEqual(run('with_entries(empty)', { a: 1 }), [{}]);
});
