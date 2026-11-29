// L77-streams: tostream, fromstream and truncate_stream.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));

test('tostream emits [path, value] pairs for leaves and end markers for containers', () => {
  assert.deepEqual(run('tostream', { a: [1, 2], b: 3 }), [
    [['a', 0], 1],
    [['a', 1], 2],
    [['a', 1]],
    [['b'], 3],
    [['b']],
  ]);
  assert.deepEqual(run('tostream', 5), [[[], 5]]);
  assert.deepEqual(run('tostream', []), [[[], []]]);
});

test('fromstream rebuilds a value from [path, value] pairs', () => {
  assert.deepEqual(run('fromstream(tostream)', { a: [1, 2], b: 3 }), [{ a: [1, 2], b: 3 }]);
  assert.deepEqual(run('fromstream(tostream)', 5), [5]);
  assert.deepEqual(run('[[["a"], 1], [["a"]]] | fromstream(.[])', null), [{ a: 1 }]);
});

test('truncate_stream drops the first n path elements', () => {
  assert.deepEqual(run('. as $x | 1 | truncate_stream($x | tostream)', { a: [1, 2] }), [
    [[0], 1],
    [[1], 2],
    [[1]],
  ]);
  assert.deepEqual(run('. as $x | 0 | truncate_stream($x | tostream)', { a: 1 }), [
    [['a'], 1],
    [['a']],
  ]);
});
