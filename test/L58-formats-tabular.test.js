// L58-formats-tabular: @csv, @tsv and @sh.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('@csv quotes every string and writes the rest bare', () => {
  assert.deepEqual(run('@csv', [1, 'a,b', 'q"x', true, null, 1.5]), ['1,"a,b","q""x",true,,1.5']);
  assert.deepEqual(run('@csv', ['a\tb', 'a\nb', 'a\rb', 'a\\b', '']), ['"a\tb","a\nb","a\rb","a\\b",""']);
  assert.deepEqual(run('@csv', []), ['']);
  fails('@csv', 'not array', 'string ("not array") cannot be csv-formatted, only array');
  fails('@csv', [[1]], 'array ([1]) is not valid in a csv row');
  fails('@csv', [{ a: 1 }], 'object ({"a":1}) is not valid in a csv row');
});

test('@tsv joins with tabs and escapes the tab characters', () => {
  assert.deepEqual(run('@tsv', [1, 'a\tb', 'q"x', true, null]), ['1\ta\\tb\tq"x\ttrue\t']);
  assert.deepEqual(run('@tsv', ['a\nb', 'a\rb', 'a\\b']), ['a\\nb\ta\\rb\ta\\\\b']);
  assert.deepEqual(run('@tsv', []), ['']);
  fails('@tsv', 5, 'number (5) cannot be tsv-formatted, only array');
  fails('@tsv', [[1]], 'array ([1]) is not valid in a tsv row');
});

test('@sh single-quotes strings and writes scalars bare', () => {
  assert.deepEqual(run('@sh', 'a b'), ["'a b'"]);
  assert.deepEqual(run('@sh', "a'b"), ["'a'\\''b'"]);
  assert.deepEqual(run('@sh', 'a\\b'), ["'a\\b'"]);
  assert.deepEqual(run('@sh', 'a\nb'), ["'a\nb'"]);
  assert.deepEqual(run('@sh', 'a\tb'), ["'a\tb'"]);
  assert.deepEqual(run('@sh', 'a\u0000b'), ["'a\\0b'"]);
  assert.deepEqual(run('@sh', ['a', 1, true, null]), ["'a' 1 true null"]);
  assert.deepEqual(run('@sh', 5), ['5']);
  assert.deepEqual(run('@sh', []), ['']);
  fails('@sh', [[1]], 'array ([1]) can not be escaped for shell');
  fails('@sh', { a: 1 }, 'object ({"a":1}) can not be escaped for shell');
});
