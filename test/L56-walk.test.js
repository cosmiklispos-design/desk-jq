// L56-walk: walk.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));
const fails = (filter, input, value) => assert.throws(() => run(filter, input), (e) => e.name === 'JqError' && e.value === value);

test('walk walks bottom-up and applies f to every node', () => {
  assert.deepEqual(run('walk(.)', { x: 0 }), [{ x: 0 }]);
  assert.deepEqual(run('walk(1)', { x: 0 }), [1]);
  assert.deepEqual(run('[walk(.,1)]', { x: 0 }), [[{ x: 0 }, 1]]);
  assert.deepEqual(run('walk(if type=="number" then .+1 else . end)', { a: 1, b: [2] }), [{ a: 2, b: [3] }]);
});

test('walk deletes an object key whose f has no output, and keeps every array output', () => {
  assert.deepEqual(run('walk(if type=="number" then empty else . end)', { a: 1, b: 2 }), [{}]);
  assert.deepEqual(run('walk(if type=="array" then empty else . end)', { a: [1, 2], b: 3 }), [{ b: 3 }]);
  assert.deepEqual(run('walk(if type=="number" then empty else . end)', [1, 2]), [[]]);
  assert.deepEqual(run('walk(if type=="number" then (., .+10) else . end)', [1]), [[1, 11]]);
  assert.deepEqual(run('walk(if type=="number" then .+1 else . end)', null), [null]);
});

test('walk errors when f errors, at the node where it errors', () => {
  fails('walk(.+1)', [1, [2]], 'array ([3]) and number (1) cannot be added');
});
