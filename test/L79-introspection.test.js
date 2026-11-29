// L79-introspection: builtins, have_decnum and have_literal_numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));

test('builtins is jq-1.8.2 own list', () => {
  assert.deepEqual(run('builtins | length > 10', null), [true]);
  assert.deepEqual(run('builtins | length', null), [226]);
  assert.deepEqual(run('builtins | .[0]', null), ['have_literal_numbers/0']);
  assert.deepEqual(run('builtins | .[-1]', null), ['builtins/0']);
  assert.deepEqual(run('"-1" | IN(builtins[] / "/" | .[1])', null), [false]);
  assert.deepEqual(run('all(builtins[] / "/"; .[1] | tonumber >= 0)', null), [true]);
  assert.deepEqual(run('builtins | any(.[:1] == "_")', null), [false]);
  // A few entries the campaign itself implements.
  assert.deepEqual(run('"gmtime/0" | IN(builtins[])', null), [true]);
  assert.deepEqual(run('"INDEX/2" | IN(builtins[])', null), [true]);
  assert.deepEqual(run('"IN/1" | IN(builtins[])', null), [true]);
});

test('have_decnum and have_literal_numbers', () => {
  assert.deepEqual(run('have_decnum', null), [true]);
  assert.deepEqual(run('have_literal_numbers', null), [true]);
});
