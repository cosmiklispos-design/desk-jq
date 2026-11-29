// L38-entries: to_entries and from_entries.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('to_entries gives [{key, value}] pairs, arrays by index', () => {
  assert.deepEqual(run('to_entries', { a: 1, b: 2 }), [[{ key: 'a', value: 1 }, { key: 'b', value: 2 }]]);
  assert.deepEqual(run('to_entries', [10, 20]), [[{ key: 0, value: 10 }, { key: 1, value: 20 }]]);
  assert.deepEqual(run('to_entries', {}), [[]]);
  fails('to_entries', 5, 'number (5) has no keys');
  fails('to_entries', 'ab', 'string ("ab") has no keys');
  fails('to_entries', null, 'null (null) has no keys');
});

test('from_entries reads the key from key, Key, name or Name, the value from value or Value', () => {
  assert.deepEqual(
    run('from_entries', [{ key: 'a', value: 1 }, { Key: 'b', Value: 2 }, { name: 'c', value: 3 }, { Name: 'd', Value: 4 }]),
    [{ a: 1, b: 2, c: 3, d: 4 }],
  );
  assert.deepEqual(run('from_entries', [{ key: 'a' }]), [{ a: null }]);
  assert.deepEqual(run('from_entries', []), [{}]);
  assert.deepEqual(run('from_entries', [{ name: 'a', Value: 9 }, { Name: 'b', value: 8 }]), [{ a: 9, b: 8 }]);
  assert.deepEqual(run('from_entries', [{ key: 'a', value: 1 }, { key: 'a', value: 2 }]), [{ a: 2 }]);
  fails('from_entries', [{ k: 'a', v: 1 }], 'Cannot use null (null) as object key');
  fails('from_entries', [1], 'Cannot index number with string ("key")');
  fails('from_entries', [{ key: 1, value: 2 }], 'Cannot use number (1) as object key');
  fails('from_entries', [{ key: ['a'], value: 2 }], 'Cannot use array (["a"]) as object key');
  fails('from_entries', 'x', 'Cannot iterate over string ("x")');
});
