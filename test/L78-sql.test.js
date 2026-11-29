// L78-sql: INDEX, IN and JOIN.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jq } from '../src/index.js';

const run = (filter, input) => JSON.parse(JSON.stringify([...jq(filter, input)]));

test('INDEX builds an object keyed by the string of the index expression', () => {
  assert.deepEqual(run('INDEX(.[0])', [[1, 'a'], [2, 'b'], [1, 'c']]), [{ 1: [1, 'c'], 2: [2, 'b'] }]);
  assert.deepEqual(run('INDEX(range(3); . * 10)', null), [{ 0: 0, 10: 1, 20: 2 }]);
  // Later rows overwrite earlier ones with the same key.
  assert.deepEqual(run('INDEX(.[]; .)', ['a', 'b', 'a']), [{ a: 'a', b: 'b' }]);
});

test('IN answers whether a value is in a stream', () => {
  assert.deepEqual(run('range(5;10) | IN(range(10))', null), [true, true, true, true, true]);
  assert.deepEqual(run('range(5;13) | IN(range(0;10;3))', null), [false, true, false, false, true, false, false, false]);
  assert.deepEqual(run('range(10;12) | IN(range(10))', null), [false, false]);
  assert.deepEqual(run('IN(range(10;20); range(10))', null), [false]);
  assert.deepEqual(run('IN(range(5;20); range(10))', null), [true]);
  assert.deepEqual(run('IN(1,2,3)', 2), [true]);
  assert.deepEqual(run('IN(1,2,3)', 4), [false]);
  // IN({}, []) is IN/1 with the comma stream {}, []: true iff the input is {} or [].
  assert.deepEqual(run('IN({}, [])', []), [true]);
  assert.deepEqual(run('IN({}, [])', {}), [true]);
  assert.deepEqual(run('IN({}, [])', 1), [false]);
});

test('JOIN pairs each value with the index row for its key', () => {
  assert.deepEqual(
    run('JOIN({"0":[0,"abc"],"1":[1,"bcd"],"2":[2,"def"],"3":[3,"efg"],"4":[4,"fgh"]}; .[0]|tostring)', [[5, 'foo'], [3, 'bar'], [1, 'foobar']]),
    [[[[5, 'foo'], null], [[3, 'bar'], [3, 'efg']], [[1, 'foobar'], [1, 'bcd']]]],
  );
  assert.deepEqual(run('JOIN({"a":1}; .)', ['a', 'b']), [[['a', 1], ['b', null]]]);
  assert.deepEqual(run('JOIN({"a":1}; range(2); tostring)', null), [[0, null], [1, null]]);
});
